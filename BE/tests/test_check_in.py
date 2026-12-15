"""Check-in: AC-2 (no photo blocked), AC-3 (success), AC-4 (grace window) (T-14.6)."""

from datetime import datetime, timedelta, timezone

import clock
from tests.conftest import jpeg_bytes, login

NOW = datetime(2027, 3, 10, 6, 0, 0, tzinfo=timezone.utc)  # 11:30 IST — clear of midnight edges


def _register_offset_minutes(client, offset_minutes: int) -> int:
    """Register a visit whose scheduled_start_time is `offset_minutes` from the frozen NOW."""
    target = NOW + timedelta(minutes=offset_minutes)
    local = clock.to_site_local(target)
    r = client.post(
        "/api/visits",
        json={
            "candidate_name": "Window Test",
            "candidate_mobile": "9876543211",
            "candidate_email": "window@example.com",
            "id_proof_type": "Aadhaar",
            "id_proof_last4": "5678",
            "position_applied_for": "Analyst",
            "interview_date": local.date().isoformat(),
            "scheduled_start_time": f"{local.hour:02d}:{local.minute:02d}",
            "expected_duration_minutes": 20,
            "interview_location": "Room 3",
        },
    )
    assert r.status_code == 200, r.text
    return r.json()["id"]


def test_check_in_without_photo_field_is_rejected(client, users):
    clock.freeze(NOW)
    login(client, users["interviewer"].email)
    visit_id = _register_offset_minutes(client, 10)
    client.post("/api/auth/sign-out")

    login(client, users["security"].email)
    r = client.post(f"/api/visits/{visit_id}/check-in", data={"consent_shown": "true"})
    assert r.status_code == 422  # AC-2: no server-accepted path without a photo


def test_successful_check_in_records_time_actor_and_photo(client, users):
    clock.freeze(NOW)
    login(client, users["interviewer"].email)
    visit_id = _register_offset_minutes(client, 10)
    client.post("/api/auth/sign-out")

    login(client, users["security"].email)
    r = client.post(
        f"/api/visits/{visit_id}/check-in",
        files={"photo": ("c.jpg", jpeg_bytes(), "image/jpeg")},
        data={"consent_shown": "true"},
    )
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["state"] == "CHECKED_IN"
    assert body["actual_check_in_time"] is not None
    assert body["checked_in_by_name"] == users["security"].full_name
    assert body["has_photo"] is True

    photo = client.get(f"/api/visits/{visit_id}/photo?size=thumb")
    assert photo.status_code == 200
    assert photo.headers["content-type"] == "image/jpeg"
    assert len(photo.content) > 0


def test_ninety_minutes_early_is_blocked_with_window_explained(client, users):
    clock.freeze(NOW)
    login(client, users["interviewer"].email)
    visit_id = _register_offset_minutes(client, 90)
    client.post("/api/auth/sign-out")

    login(client, users["security"].email)
    ctx = client.get(f"/api/visits/{visit_id}/check-in-context")
    assert ctx.status_code == 200
    assert ctx.json()["window_open"] is False
    assert ctx.json()["window_opens_at"] is not None

    r = client.post(
        f"/api/visits/{visit_id}/check-in",
        files={"photo": ("c.jpg", jpeg_bytes(), "image/jpeg")},
        data={"consent_shown": "true"},
    )
    assert r.status_code == 400
    assert r.json()["detail"]  # a real explanatory message, not empty


def test_exactly_sixty_minutes_early_is_open(client, users):
    """The grace window boundary: scheduled_start - 60min == now must be open."""
    clock.freeze(NOW)
    login(client, users["interviewer"].email)
    visit_id = _register_offset_minutes(client, 60)
    client.post("/api/auth/sign-out")

    login(client, users["security"].email)
    ctx = client.get(f"/api/visits/{visit_id}/check-in-context")
    assert ctx.status_code == 200
    assert ctx.json()["window_open"] is True


def test_check_in_requires_security_or_admin_role(client, users):
    clock.freeze(NOW)
    login(client, users["interviewer"].email)
    visit_id = _register_offset_minutes(client, 10)

    r = client.get(f"/api/visits/{visit_id}/check-in-context")
    assert r.status_code == 403
    r = client.post(
        f"/api/visits/{visit_id}/check-in",
        files={"photo": ("c.jpg", jpeg_bytes(), "image/jpeg")},
        data={"consent_shown": "true"},
    )
    assert r.status_code == 403


def test_no_consent_is_blocked(client, users):
    clock.freeze(NOW)
    login(client, users["interviewer"].email)
    visit_id = _register_offset_minutes(client, 10)
    client.post("/api/auth/sign-out")

    login(client, users["security"].email)
    r = client.post(
        f"/api/visits/{visit_id}/check-in",
        files={"photo": ("c.jpg", jpeg_bytes(), "image/jpeg")},
        data={"consent_shown": "false"},
    )
    assert r.status_code == 400


def test_checking_in_a_non_expected_visit_is_blocked(client, users):
    clock.freeze(NOW)
    login(client, users["interviewer"].email)
    visit_id = _register_offset_minutes(client, 10)
    client.post("/api/auth/sign-out")

    login(client, users["security"].email)
    r = client.post(
        f"/api/visits/{visit_id}/check-in",
        files={"photo": ("c.jpg", jpeg_bytes(), "image/jpeg")},
        data={"consent_shown": "true"},
    )
    assert r.status_code == 200

    # Already CHECKED_IN — a second attempt is refused.
    r = client.post(
        f"/api/visits/{visit_id}/check-in",
        files={"photo": ("c2.jpg", jpeg_bytes(), "image/jpeg")},
        data={"consent_shown": "true"},
    )
    assert r.status_code == 400
