"""Turns ORM rows into the wire shapes `schemas.py` / `types.ts` define.

Kept in one place so every router renders a `Visit` identically.
"""

from datetime import date, datetime

from models import Visit
from schemas import VisitOut


def _iso(value: datetime | None) -> str | None:
    if value is None:
        return None
    return value.isoformat()


def _iso_date(value: date) -> str:
    return value.isoformat()


def visit_to_out(visit: Visit) -> VisitOut:
    return VisitOut(
        id=visit.id,
        candidate_name=visit.candidate_name,
        candidate_mobile=visit.candidate_mobile,
        candidate_email=visit.candidate_email,
        id_proof_type=visit.id_proof_type,
        id_proof_last4=visit.id_proof_last4,
        position_applied_for=visit.position_applied_for,
        interview_date=_iso_date(visit.interview_date),
        scheduled_start_time=_iso(visit.scheduled_start_time),
        expected_duration_minutes=visit.expected_duration_minutes,
        expected_end_time=_iso(visit.expected_end_time),
        effective_end_time=_iso(visit.effective_end_time),
        interview_location=visit.interview_location,
        interviewer_id=visit.interviewer_id,
        interviewer_name=visit.interviewer.full_name if visit.interviewer else "",
        state=visit.state,
        extensions_used=visit.extensions_used,
        actual_check_in_time=_iso(visit.actual_check_in_time),
        checked_in_by_name=visit.checked_in_by.full_name if visit.checked_in_by else None,
        photo_ref=visit.photo_ref,
        has_photo=visit.photo_ref is not None,
        actual_check_out_time=_iso(visit.actual_check_out_time),
        checked_out_by_name=visit.checked_out_by.full_name if visit.checked_out_by else None,
        overstay_flagged_at=_iso(visit.overstay_flagged_at),
        overstay_acknowledged_by_name=(
            visit.overstay_acknowledged_by.full_name if visit.overstay_acknowledged_by else None
        ),
        overstay_acknowledged_at=_iso(visit.overstay_acknowledged_at),
        is_purged=visit.is_purged,
        created_at=_iso(visit.created_at),
    )
