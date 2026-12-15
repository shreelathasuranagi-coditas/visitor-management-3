"""Security gate dashboard: grouping, OVERSTAY pinning, search, and per-role scope (AC-1, T-14.14)."""

from datetime import datetime, timedelta, timezone

import clock
from jobs.scheduler import run_overstay_sweep
from tests.conftest import jpeg_bytes, login

NOW = datetime(2027, 5, 1, 4, 0, 0, tzinfo=timezone.utc)


def _register(client, name, mobile, offset_minutes=10, duration=15):
    target = NOW + timedelta(minutes=offset_minutes)
    local = clock.to_site_local(target)
    r = client.post(
        "/api/visits",
        json={
            "candidate_name": name,
            "candidate_mobile": mobile,
            "candidate_email": f"{name.lower().replace(' ', '.')}@example.com",
            "id_proof_type": "Aadhaar",
            "id_proof_last4": "1111",
            "position_applied_for": "Engineer",
            "interview_date": local.date().isoformat(),
            "scheduled_start_time": f"{local.hour:02d}:{local.minute:02d}",
            "expected_duration_minutes": duration,
            "interview_location": "Room 4",
        },
    )
    assert r.status_code == 200, r.text
    return r.json()["id"]


def _check_in(client, users, visit_id):
    login(client, users["security"].email)
    r = client.post(
        f"/api/visits/{visit_id}/check-in",
        files={"photo": ("c.jpg", jpeg_bytes(), "image/jpeg")},
        data={"consent_shown": "true"},
    )
    assert r.status_code == 200, r.text
    client.post("/api/auth/sign-out")
    return r.json()


def test_new_registration_appears_in_expected_immediately(client, users):
    """AC-1."""
    clock.freeze(NOW)
    login(client, users["interviewer"].email)
    visit_id = _register(client, "Asha Patel", "9876500010")
    client.post("/api/auth/sign-out")

    login(client, users["security"].email)
    r = client.get(f"/api/gate/dashboard?date={clock.site_today().isoformat()}")
    assert r.status_code == 200
    ids = [v["id"] for v in r.json()["expected"]]
    assert visit_id in ids


def test_grouping_moves_with_check_in_and_check_out(client, users):
    clock.freeze(NOW)
    login(client, users["interviewer"].email)
    visit_id = _register(client, "Ben Fox", "9876500011")
    client.post("/api/auth/sign-out")

    login(client, users["security"].email)
    date_q = f"?date={clock.site_today().isoformat()}"

    r = client.get(f"/api/gate/dashboard{date_q}")
    assert visit_id in [v["id"] for v in r.json()["expected"]]

    client.post(
        f"/api/visits/{visit_id}/check-in",
        files={"photo": ("c.jpg", jpeg_bytes(), "image/jpeg")},
        data={"consent_shown": "true"},
    )
    r = client.get(f"/api/gate/dashboard{date_q}")
    assert visit_id in [v["id"] for v in r.json()["inside"]]
    assert visit_id not in [v["id"] for v in r.json()["expected"]]

    client.post(f"/api/visits/{visit_id}/check-out", json={"confirm": True})
    r = client.get(f"/api/gate/dashboard{date_q}")
    assert visit_id in [v["id"] for v in r.json()["completed"]]
    assert visit_id not in [v["id"] for v in r.json()["inside"]]


def test_overstay_is_pinned_first(client, users):
    clock.freeze(NOW)
    login(client, users["interviewer"].email)
    plain_visit = _register(client, "Plain Inside", "9876500012", offset_minutes=5, duration=60)
    overstay_visit = _register(client, "Overstay Person", "9876500013", offset_minutes=5, duration=15)
    client.post("/api/auth/sign-out")

    plain_in = _check_in(client, users, plain_visit)
    over_in = _check_in(client, users, overstay_visit)

    expected_end = datetime.fromisoformat(over_in["expected_end_time"])
    clock.freeze(expected_end + timedelta(minutes=1))
    run_overstay_sweep()

    login(client, users["interviewer"].email)
    client.post(f"/api/visits/{overstay_visit}/extend")  # 1/2
    clock.advance(timedelta(minutes=16))
    run_overstay_sweep()
    client.post(f"/api/visits/{overstay_visit}/extend")  # 2/2
    clock.advance(timedelta(minutes=16))
    run_overstay_sweep()
    client.post("/api/auth/sign-out")

    login(client, users["security"].email)
    r = client.get(f"/api/gate/dashboard?date={clock.site_today().isoformat()}")
    inside = r.json()["inside"]
    assert inside[0]["id"] == overstay_visit
    assert inside[0]["state"] == "OVERSTAY"
    assert plain_visit in [v["id"] for v in inside]


def test_search_narrows_within_groups(client, users):
    clock.freeze(NOW)
    login(client, users["interviewer"].email)
    _register(client, "Zara Khan", "9876500020")
    _register(client, "Omar Yusuf", "9876500021")
    client.post("/api/auth/sign-out")

    login(client, users["security"].email)
    date_q = f"date={clock.site_today().isoformat()}"
    r = client.get(f"/api/gate/dashboard?{date_q}&q=zara")
    names = [v["candidate_name"] for v in r.json()["expected"]]
    assert any("Zara" in n for n in names)
    assert all("Omar" not in n for n in names)


def test_interviewer_dashboard_scoped_to_own_visits(client, users):
    clock.freeze(NOW)
    login(client, users["interviewer"].email)
    v1 = _register(client, "Owned By One", "9876500030")
    client.post("/api/auth/sign-out")

    login(client, users["interviewer2"].email)
    v2 = _register(client, "Owned By Two", "9876500031")
    r = client.get(f"/api/gate/dashboard?date={clock.site_today().isoformat()}")
    ids = [v["id"] for v in r.json()["expected"]]
    assert v2 in ids
    assert v1 not in ids
    client.post("/api/auth/sign-out")

    login(client, users["security"].email)
    r = client.get(f"/api/gate/dashboard?date={clock.site_today().isoformat()}")
    ids = [v["id"] for v in r.json()["expected"]]
    assert v1 in ids and v2 in ids
