"""Shared helpers for the domain/service-level test modules (not a conftest fixture file)."""

from datetime import timedelta

import clock
from domain.states import VisitState
from domain.transitions import apply_transition
from schemas import VisitWriteRequest
from services.registration import create_visit


def make_visit(db, interviewer, *, start_offset_minutes=0, duration_minutes=15, **overrides):
    """Register a visit starting `start_offset_minutes` from `clock.now()`.

    `create_visit` rejects a past `interview_date`, so this reads "now" (real
    or frozen) at call time — freeze the clock first if you need a specific
    reference instant.
    """
    local_start = clock.to_site_local(clock.now()) + timedelta(minutes=start_offset_minutes)
    data = VisitWriteRequest(
        candidate_name=overrides.pop("candidate_name", "Test Candidate"),
        candidate_mobile=overrides.pop("candidate_mobile", "9876543210"),
        candidate_email=overrides.pop("candidate_email", "candidate@example.com"),
        id_proof_type=overrides.pop("id_proof_type", "Aadhaar"),
        id_proof_last4=overrides.pop("id_proof_last4", "1234"),
        position_applied_for=overrides.pop("position_applied_for", "Engineer"),
        interview_date=overrides.pop("interview_date", local_start.date()),
        scheduled_start_time=overrides.pop(
            "scheduled_start_time", f"{local_start.hour:02d}:{local_start.minute:02d}"
        ),
        expected_duration_minutes=overrides.pop("expected_duration_minutes", duration_minutes),
        interview_location=overrides.pop("interview_location", "Room 1"),
        **overrides,
    )
    return create_visit(db, data, interviewer)


def check_in_directly(db, visit, security_user):
    """Put a visit into CHECKED_IN without the photo/consent machinery (that's HTTP-layer)."""
    result = apply_transition(db, visit, VisitState.CHECKED_IN, security_user)
    result.visit.actual_check_in_time = clock.now()
    result.visit.checked_in_by_id = security_user.id
    db.commit()
    db.refresh(result.visit)
    return result.visit
