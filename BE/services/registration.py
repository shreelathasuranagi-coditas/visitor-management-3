"""Candidate registration (FR-1, B4, T-4.x)."""

from datetime import datetime, timedelta

from sqlalchemy import or_, select
from sqlalchemy.orm import Session as DBSession

import clock
from domain.audit import append_event
from domain.states import VisitState
from domain.transitions import apply_transition
from models import AuditEventType, Role, User, Visit
from schemas import VisitPatchRequest, VisitWriteRequest
from services.validation import ValidationError, normalise_email, normalise_mobile

ID_PROOF_TYPES = {"Aadhaar", "PAN", "Passport", "Driving Licence", "Voter ID", "Other"}


def _parse_start_time(interview_date, hhmm: str) -> datetime:
    try:
        hour, minute = (int(part) for part in hhmm.split(":"))
    except (ValueError, AttributeError) as exc:
        raise ValidationError("Enter a valid start time.") from exc
    return clock.site_local_combine(interview_date, hour, minute)


def _validate_common(data: VisitWriteRequest) -> None:
    if not data.candidate_name.strip():
        raise ValidationError("Enter the candidate's full name.")
    if data.id_proof_type not in ID_PROOF_TYPES:
        raise ValidationError("Choose a valid ID proof type.")
    if len(data.id_proof_last4) != 4:
        raise ValidationError("Enter exactly the last 4 digits of the ID.")
    if not data.position_applied_for.strip():
        raise ValidationError("Enter the position applied for.")
    if not data.interview_location.strip():
        raise ValidationError("Enter the interview location.")
    if data.expected_duration_minutes <= 0:
        raise ValidationError("Enter a positive duration.")
    if data.interview_date < clock.site_today():
        raise ValidationError("Interview date cannot be in the past.")


def create_visit(db: DBSession, data: VisitWriteRequest, actor: User) -> Visit:
    _validate_common(data)
    mobile = normalise_mobile(data.candidate_mobile)
    email = normalise_email(data.candidate_email)

    interviewer_id = actor.id
    if Role(actor.role) == Role.ADMIN and data.interviewer_id:
        interviewer_id = data.interviewer_id

    start = _parse_start_time(data.interview_date, data.scheduled_start_time)
    end = start + timedelta(minutes=data.expected_duration_minutes)
    now = clock.now()

    visit = Visit(
        candidate_name=data.candidate_name.strip(),
        candidate_mobile=mobile,
        candidate_email=email,
        id_proof_type=data.id_proof_type,
        id_proof_last4=data.id_proof_last4,
        position_applied_for=data.position_applied_for.strip(),
        interview_date=data.interview_date,
        scheduled_start_time=start,
        expected_duration_minutes=data.expected_duration_minutes,
        expected_end_time=end,
        effective_end_time=end,
        interview_location=data.interview_location.strip(),
        interviewer_id=interviewer_id,
        state=VisitState.EXPECTED,
        extensions_used=0,
        is_purged=False,
        created_at=now,
        updated_at=now,
    )
    db.add(visit)
    db.flush()

    append_event(
        db,
        visit,
        AuditEventType.REGISTRATION_CREATED,
        from_state=None,
        to_state=VisitState.EXPECTED.value,
        actor=actor,
    )
    db.commit()
    db.refresh(visit)
    return visit


def update_visit(db: DBSession, visit: Visit, data: VisitPatchRequest, actor: User) -> Visit:
    if VisitState(visit.state) != VisitState.EXPECTED:
        raise ValidationError("Registration details can no longer be changed.")

    changed: list[str] = []

    if data.candidate_name is not None and data.candidate_name.strip():
        visit.candidate_name = data.candidate_name.strip()
        changed.append("candidate_name")
    if data.candidate_mobile is not None:
        visit.candidate_mobile = normalise_mobile(data.candidate_mobile)
        changed.append("candidate_mobile")
    if data.candidate_email is not None:
        visit.candidate_email = normalise_email(data.candidate_email)
        changed.append("candidate_email")
    if data.id_proof_type is not None:
        if data.id_proof_type not in ID_PROOF_TYPES:
            raise ValidationError("Choose a valid ID proof type.")
        visit.id_proof_type = data.id_proof_type
        changed.append("id_proof_type")
    if data.id_proof_last4 is not None:
        if len(data.id_proof_last4) != 4:
            raise ValidationError("Enter exactly the last 4 digits of the ID.")
        visit.id_proof_last4 = data.id_proof_last4
        changed.append("id_proof_last4")
    if data.position_applied_for is not None and data.position_applied_for.strip():
        visit.position_applied_for = data.position_applied_for.strip()
        changed.append("position_applied_for")
    if data.interview_location is not None and data.interview_location.strip():
        visit.interview_location = data.interview_location.strip()
        changed.append("interview_location")
    if data.interviewer_id is not None and Role(actor.role) == Role.ADMIN:
        visit.interviewer_id = data.interviewer_id
        changed.append("interviewer_id")

    recompute = False
    interview_date = visit.interview_date
    if data.interview_date is not None:
        if data.interview_date < clock.site_today():
            raise ValidationError("Interview date cannot be in the past.")
        interview_date = data.interview_date
        visit.interview_date = data.interview_date
        changed.append("interview_date")
        recompute = True

    hhmm = None
    if data.scheduled_start_time is not None:
        hhmm = data.scheduled_start_time
        recompute = True
        changed.append("scheduled_start_time")

    duration = visit.expected_duration_minutes
    if data.expected_duration_minutes is not None:
        if data.expected_duration_minutes <= 0:
            raise ValidationError("Enter a positive duration.")
        duration = data.expected_duration_minutes
        visit.expected_duration_minutes = duration
        changed.append("expected_duration_minutes")
        recompute = True

    if recompute:
        if hhmm is None:
            # Re-derive HH:MM from the existing start time in site-local terms.
            local = clock.to_site_local(visit.scheduled_start_time)
            hhmm = f"{local.hour:02d}:{local.minute:02d}"
        start = _parse_start_time(interview_date, hhmm)
        visit.scheduled_start_time = start
        visit.expected_end_time = start + timedelta(minutes=duration)
        # Editing while EXPECTED resets any (none yet possible) granted time.
        visit.effective_end_time = visit.expected_end_time

    visit.updated_at = clock.now()
    db.flush()

    if changed:
        append_event(
            db,
            visit,
            AuditEventType.REGISTRATION_EDITED,
            from_state=VisitState.EXPECTED.value,
            to_state=VisitState.EXPECTED.value,
            actor=actor,
            detail=f"Changed: {', '.join(changed)}",
        )
    db.commit()
    db.refresh(visit)
    return visit


def cancel_visit(db: DBSession, visit: Visit, actor: User) -> Visit:
    result = apply_transition(db, visit, VisitState.CANCELLED, actor)
    db.commit()
    db.refresh(result.visit)
    return result.visit


def duplicate_check(
    db: DBSession, mobile: str | None, email: str | None, interview_date
) -> list[dict]:
    """Advisory only (FR-1.5) — never blocks registration."""
    if not interview_date or (not mobile and not email):
        return []

    norm_mobile: str | None = None
    norm_email: str | None = None
    match_clauses = []
    if mobile:
        try:
            norm_mobile = normalise_mobile(mobile)
            match_clauses.append(Visit.candidate_mobile == norm_mobile)
        except ValidationError:
            pass
    if email:
        try:
            norm_email = normalise_email(email)
            match_clauses.append(Visit.candidate_email == norm_email)
        except ValidationError:
            pass
    if not match_clauses:
        return []

    active_states = [
        VisitState.EXPECTED,
        VisitState.CHECKED_IN,
        VisitState.OVERDUE,
        VisitState.EXTENDED,
        VisitState.OVERSTAY,
    ]
    rows = db.execute(
        select(Visit).where(
            Visit.interview_date == interview_date,
            Visit.state.in_([s.value for s in active_states]),
            or_(*match_clauses),
        )
    ).scalars().all()

    results = []
    for visit in rows:
        matched_on = "mobile" if visit.candidate_mobile == norm_mobile else "email"
        results.append(
            {
                "visit_id": visit.id,
                "candidate_name": visit.candidate_name or "",
                "interview_date": visit.interview_date.isoformat(),
                "scheduled_start_time": visit.scheduled_start_time.isoformat(),
                "interview_location": visit.interview_location,
                "matched_on": matched_on,
            }
        )
    return results
