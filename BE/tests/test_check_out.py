"""Check-out: source-state restrictions and AC-9 (overstay resolution, full audit sequence)."""

from datetime import datetime, timedelta, timezone

import clock
from jobs.scheduler import run_overstay_sweep
from tests.conftest import jpeg_bytes, login

NOW = datetime(2027, 4, 5, 5, 0, 0, tzinfo=timezone.utc)


def _register(client, offset_minutes=10, duration=15):
    target = NOW + timedelta(minutes=offset_minutes)
    local = clock.to_site_local(target)
    r = client.post(
        "/api/visits",
        json={
            "candidate_name": "Checkout Test",
            "candidate_mobile": "9876500002",
            "candidate_email": "checkout@example.com",
            "id_proof_type": "Aadhaar",
            "id_proof_last4": "4321",
            "position_applied_for": "Tester",
            "interview_date": local.date().isoformat(),
            "scheduled_start_time": f"{local.hour:02d}:{local.minute:02d}",
            "expected_duration_minutes": duration,
            "interview_location": "Room 7",
        },
    )
    assert r.status_code == 200, r.text
    return r.json()["id"]


def test_check_out_refused_from_non_on_premises_states(client, users):
    clock.freeze(NOW)
    login(client, users["interviewer"].email)
    expected_visit = _register(client)
    cancelled_visit = _register(client)
    r = client.post(f"/api/visits/{cancelled_visit}/cancel")
    assert r.status_code == 200
    client.post("/api/auth/sign-out")

    login(client, users["security"].email)
    r = client.post(f"/api/visits/{expected_visit}/check-out", json={"confirm": True})
    assert r.status_code == 409
    r = client.post(f"/api/visits/{cancelled_visit}/check-out", json={"confirm": True})
    assert r.status_code == 409


def test_check_out_succeeds_from_checked_in(client, users):
    clock.freeze(NOW)
    login(client, users["interviewer"].email)
    visit_id = _register(client)
    client.post("/api/auth/sign-out")

    login(client, users["security"].email)
    r = client.post(
        f"/api/visits/{visit_id}/check-in",
        files={"photo": ("c.jpg", jpeg_bytes(), "image/jpeg")},
        data={"consent_shown": "true"},
    )
    assert r.status_code == 200

    r = client.post(f"/api/visits/{visit_id}/check-out", json={"confirm": True})
    assert r.status_code == 200
    assert r.json()["state"] == "CHECKED_OUT"

    # Terminal — a second check-out is refused.
    r = client.post(f"/api/visits/{visit_id}/check-out", json={"confirm": True})
    assert r.status_code == 409


def test_interviewer_cannot_check_out(client, users):
    clock.freeze(NOW)
    login(client, users["interviewer"].email)
    visit_id = _register(client)
    r = client.post(f"/api/visits/{visit_id}/check-out", json={"confirm": True})
    assert r.status_code == 403


def test_overstay_check_out_clears_alert_with_full_audit_sequence(client, users):
    """AC-9: check-out from OVERSTAY clears the alert; the trail shows the whole story."""
    clock.freeze(NOW)
    login(client, users["interviewer"].email)
    visit_id = _register(client, offset_minutes=5, duration=15)
    client.post("/api/auth/sign-out")

    login(client, users["security"].email)
    r = client.post(
        f"/api/visits/{visit_id}/check-in",
        files={"photo": ("c.jpg", jpeg_bytes(), "image/jpeg")},
        data={"consent_shown": "true"},
    )
    assert r.status_code == 200
    expected_end = datetime.fromisoformat(r.json()["expected_end_time"])
    client.post("/api/auth/sign-out")

    # 1st overdue.
    clock.freeze(expected_end + timedelta(minutes=1))
    run_overstay_sweep()

    login(client, users["interviewer"].email)
    r = client.post(f"/api/visits/{visit_id}/extend")
    assert r.status_code == 200, r.text
    assert r.json()["extensions_used"] == 1
    client.post("/api/auth/sign-out")

    # 2nd overdue.
    clock.advance(timedelta(minutes=20))
    run_overstay_sweep()

    login(client, users["interviewer"].email)
    r = client.post(f"/api/visits/{visit_id}/extend")
    assert r.status_code == 200, r.text
    assert r.json()["extensions_used"] == 2
    client.post("/api/auth/sign-out")

    # Both extensions exhausted — next sweep flags OVERSTAY.
    clock.advance(timedelta(minutes=20))
    run_overstay_sweep()

    login(client, users["security"].email)
    r = client.get(f"/api/gate/dashboard?date={clock.site_today().isoformat()}")
    inside = {v["id"]: v for v in r.json()["inside"]}
    assert inside[visit_id]["state"] == "OVERSTAY"
    assert r.json()["inside"][0]["id"] == visit_id  # pinned first

    r = client.post(f"/api/visits/{visit_id}/check-out", json={"confirm": True})
    assert r.status_code == 200
    assert r.json()["state"] == "CHECKED_OUT"

    # The alert is gone from the dashboard now.
    r = client.get(f"/api/gate/dashboard?date={clock.site_today().isoformat()}")
    assert r.json()["stats"]["overstays"] == 0
    client.post("/api/auth/sign-out")

    login(client, users["admin"].email)
    r = client.get(f"/api/visits/{visit_id}/audit")
    assert r.status_code == 200
    sequence = [e["event_type"] for e in r.json()]
    assert sequence == [
        "REGISTRATION_CREATED",
        "CHECKED_IN",
        "MARKED_OVERDUE",
        "EXTENSION_GRANTED",
        "MARKED_OVERDUE",
        "EXTENSION_GRANTED",
        "MARKED_OVERSTAY",
        "CHECKED_OUT",
    ]
