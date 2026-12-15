"""Check-in context and confirmation (FR-3, B5, T-5.4-T-5.8)."""

from dataclasses import dataclass
from datetime import timedelta

from fastapi import UploadFile
from sqlalchemy.orm import Session as DBSession

import clock
import config
from domain.states import VisitState
from domain.transitions import IllegalTransition, apply_transition
from models import User, Visit
from services.photos import PhotoError, delete_photo, store_photo


@dataclass
class WindowStatus:
    open: bool
    opens_at: str | None
    closed_reason: str | None


def check_in_window(visit: Visit) -> WindowStatus:
    """Re-checkable at any moment — screen entry and the instant of confirmation alike."""
    grace_start = visit.scheduled_start_time - timedelta(minutes=config.GRACE_MINUTES)
    day_end = clock.end_of_day(visit.interview_date)
    now = clock.now()

    if now < grace_start:
        return WindowStatus(open=False, opens_at=grace_start.isoformat(), closed_reason=None)
    if now > day_end:
        return WindowStatus(
            open=False, opens_at=None, closed_reason="Check-in is closed for this date."
        )
    return WindowStatus(open=True, opens_at=None, closed_reason=None)


class CheckInError(Exception):
    pass


async def confirm_check_in(
    db: DBSession,
    visit: Visit,
    actor: User,
    photo: UploadFile,
    consent_shown: bool,
) -> Visit:
    if VisitState(visit.state) != VisitState.EXPECTED:
        raise CheckInError("This visitor is not expected, or has already been checked in.")

    window = check_in_window(visit)
    if not window.open:
        raise CheckInError(
            window.closed_reason
            or "Check-in isn't open yet for this visit."
        )

    if not consent_shown:
        raise CheckInError("The candidate must be shown the privacy notice.")

    try:
        ref = await store_photo(photo)
    except PhotoError as exc:
        raise CheckInError(str(exc)) from exc

    try:
        result = apply_transition(db, visit, VisitState.CHECKED_IN, actor)
    except IllegalTransition as exc:
        # No orphaned image: the visit stays EXPECTED exactly as it was.
        delete_photo(ref)
        raise CheckInError(str(exc)) from exc

    now = clock.now()
    result.visit.photo_ref = ref
    result.visit.actual_check_in_time = now
    result.visit.checked_in_by_id = actor.id
    db.flush()
    db.commit()
    db.refresh(result.visit)
    return result.visit
