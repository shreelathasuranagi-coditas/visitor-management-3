"""AC-10: an interviewer cannot reach another interviewer's visit by direct ID, on any route.

`deps.load_visit_for_user` must answer 404, never 403 — a 403 would itself
reveal that the record exists (NFR-3.3).
"""

import clock
from tests.conftest import jpeg_bytes, login


def _register(client, interview_date=None):
    r = client.post(
        "/api/visits",
        json={
            "candidate_name": "Owned By Ivy",
            "candidate_mobile": "9876500001",
            "candidate_email": "ivy-candidate@example.com",
            "id_proof_type": "PAN",
            "id_proof_last4": "9999",
            "position_applied_for": "QA Engineer",
            "interview_date": (interview_date or clock.site_today()).isoformat(),
            "scheduled_start_time": "09:00",
            "expected_duration_minutes": 30,
            "interview_location": "Room 5",
        },
    )
    assert r.status_code == 200, r.text
    return r.json()["id"]


def test_another_interviewer_gets_404_everywhere(client, users):
    login(client, users["interviewer"].email)
    visit_id = _register(client)
    client.post("/api/auth/sign-out")

    login(client, users["interviewer2"].email)

    r = client.get(f"/api/visits/{visit_id}")
    assert r.status_code == 404
    assert "Owned By Ivy" not in r.text

    r = client.patch(f"/api/visits/{visit_id}", json={"candidate_name": "Hijacked"})
    assert r.status_code == 404

    r = client.post(f"/api/visits/{visit_id}/cancel")
    assert r.status_code == 404

    r = client.post(f"/api/visits/{visit_id}/extend")
    assert r.status_code == 404

    r = client.get(f"/api/visits/{visit_id}/photo")
    assert r.status_code == 404


def test_owning_interviewer_can_reach_the_same_routes(client, users):
    """Control: the 404s above are about ownership, not something else broken."""
    login(client, users["interviewer"].email)
    visit_id = _register(client)

    r = client.get(f"/api/visits/{visit_id}")
    assert r.status_code == 200
    assert r.json()["candidate_name"] == "Owned By Ivy"

    r = client.patch(f"/api/visits/{visit_id}", json={"position_applied_for": "Senior QA"})
    assert r.status_code == 200
    assert r.json()["position_applied_for"] == "Senior QA"

    r = client.post(f"/api/visits/{visit_id}/cancel")
    assert r.status_code == 200
    assert r.json()["state"] == "CANCELLED"


def test_admin_can_reach_any_interviewers_visit(client, users):
    login(client, users["interviewer"].email)
    visit_id = _register(client)
    client.post("/api/auth/sign-out")

    login(client, users["admin"].email)
    r = client.get(f"/api/visits/{visit_id}")
    assert r.status_code == 200
    assert r.json()["candidate_name"] == "Owned By Ivy"

    r = client.get(f"/api/visits/{visit_id}/audit")
    assert r.status_code == 200
