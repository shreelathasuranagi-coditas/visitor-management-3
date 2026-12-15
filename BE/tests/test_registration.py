"""Registration validation, normalisation, duplicate warning, and post-check-in immutability.

FR-1.1-1.5, BR-8, D-17 (T-14.5).
"""

from datetime import timedelta

import clock
from tests.conftest import jpeg_bytes, login

VALID = {
    "candidate_name": "Rohit Sharma",
    "candidate_mobile": "9876543210",
    "candidate_email": "rohit@example.com",
    "id_proof_type": "Aadhaar",
    "id_proof_last4": "1234",
    "position_applied_for": "Engineer",
    "interview_date": None,  # filled in per-test
    "scheduled_start_time": "14:00",
    "expected_duration_minutes": 30,
    "interview_location": "Room 1",
}


def _body(**overrides):
    body = {**VALID, "interview_date": clock.site_today().isoformat()}
    body.update(overrides)
    return body


def test_missing_required_field_is_422(client, users):
    login(client, users["interviewer"].email)
    body = _body()
    del body["candidate_name"]
    r = client.post("/api/visits", json=body)
    assert r.status_code == 422


def test_past_date_is_rejected(client, users):
    login(client, users["interviewer"].email)
    yesterday = (clock.site_today() - timedelta(days=1)).isoformat()
    r = client.post("/api/visits", json=_body(interview_date=yesterday))
    assert r.status_code == 400


def test_today_is_accepted(client, users):
    login(client, users["interviewer"].email)
    r = client.post("/api/visits", json=_body())
    assert r.status_code == 200


def test_mobile_is_normalised(client, users):
    login(client, users["interviewer"].email)
    r = client.post("/api/visits", json=_body(candidate_mobile="+91 98765-43210"))
    assert r.status_code == 200
    assert r.json()["candidate_mobile"] == "+919876543210"


def test_mobile_too_short_or_too_long_rejected(client, users):
    login(client, users["interviewer"].email)
    r = client.post("/api/visits", json=_body(candidate_mobile="12345"))
    assert r.status_code == 400
    r = client.post("/api/visits", json=_body(candidate_mobile="1" * 16))
    assert r.status_code == 400


def test_email_is_lowercased(client, users):
    login(client, users["interviewer"].email)
    r = client.post("/api/visits", json=_body(candidate_email="RoHit@EXAMPLE.com"))
    assert r.status_code == 200
    assert r.json()["candidate_email"] == "rohit@example.com"


def test_malformed_email_rejected(client, users):
    login(client, users["interviewer"].email)
    for bad in ["no-at-sign.example.com", "a@b", "a@b.c"]:
        r = client.post("/api/visits", json=_body(candidate_email=bad))
        assert r.status_code == 400, bad


def test_email_length_boundary(client, users):
    login(client, users["interviewer"].email)
    # 254 total: local part + "@" + domain, final label 2+ chars.
    local_254 = "a" * (254 - len("@example.com"))
    ok = f"{local_254}@example.com"
    assert len(ok) == 254
    r = client.post("/api/visits", json=_body(candidate_email=ok))
    assert r.status_code == 200

    local_255 = "a" * (255 - len("@example.com"))
    too_long = f"{local_255}@example.com"
    assert len(too_long) == 255
    r = client.post("/api/visits", json=_body(candidate_email=too_long))
    assert r.status_code == 400


def test_duplicate_check_warns_but_never_blocks(client, users):
    login(client, users["interviewer"].email)
    r = client.post("/api/visits", json=_body())
    assert r.status_code == 200

    r = client.get(
        "/api/visits/duplicate-check",
        params={
            "mobile": VALID["candidate_mobile"],
            "email": VALID["candidate_email"],
            "date": clock.site_today().isoformat(),
        },
    )
    assert r.status_code == 200
    assert len(r.json()["matches"]) >= 1

    # Registering again anyway still succeeds — advisory only (FR-1.5).
    r = client.post("/api/visits", json=_body())
    assert r.status_code == 200


def test_admin_can_set_interviewer_id_non_admin_cannot(client, users):
    login(client, users["admin"].email)
    r = client.post(
        "/api/visits", json=_body(interviewer_id=users["interviewer2"].id)
    )
    assert r.status_code == 200
    assert r.json()["interviewer_id"] == users["interviewer2"].id
    client.post("/api/auth/sign-out")

    login(client, users["interviewer"].email)
    r = client.post(
        "/api/visits", json=_body(interviewer_id=users["interviewer2"].id)
    )
    assert r.status_code == 200
    # The field is ignored for a non-Admin — ownership is forced to the caller.
    assert r.json()["interviewer_id"] == users["interviewer"].id


def _check_in(client, users, visit_id):
    login(client, users["security"].email)
    r = client.post(
        f"/api/visits/{visit_id}/check-in",
        files={"photo": ("c.jpg", jpeg_bytes(), "image/jpeg")},
        data={"consent_shown": "true"},
    )
    assert r.status_code == 200, r.text
    client.post("/api/auth/sign-out")


def test_registration_is_immutable_once_checked_in_for_every_role(client, users):
    login(client, users["interviewer"].email)
    r = client.post("/api/visits", json=_body())
    visit_id = r.json()["id"]
    client.post("/api/auth/sign-out")

    _check_in(client, users, visit_id)

    login(client, users["interviewer"].email)
    r = client.patch(f"/api/visits/{visit_id}", json={"candidate_name": "Changed"})
    assert r.status_code == 400
    r = client.post(f"/api/visits/{visit_id}/cancel")
    assert r.status_code == 409
    client.post("/api/auth/sign-out")

    login(client, users["admin"].email)
    r = client.patch(f"/api/visits/{visit_id}", json={"candidate_name": "Changed"})
    assert r.status_code == 400
    r = client.post(f"/api/visits/{visit_id}/cancel")
    assert r.status_code == 409
