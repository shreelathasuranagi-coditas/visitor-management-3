"""Data retention and privacy (FR-10, B9, T-9.1-T-9.5).

`purge()` serves both the scheduled job and the Admin early-purge route —
same function, same fields removed; only the timing and the `confirm_name`
check differ.
"""

from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session as DBSession

import clock
import config
from domain.audit import append_event
from models import AuditEventType, User, Visit
from services.photos import delete_photo


class RetentionError(Exception):
    pass


def eligible_visits(db: DBSession) -> list[Visit]:
    cutoff = clock.site_today() - timedelta(days=config.RETENTION_DAYS)
    return (
        db.execute(
            select(Visit).where(Visit.interview_date <= cutoff, Visit.is_purged.is_(False))
        )
        .scalars()
        .all()
    )


def purge(db: DBSession, visit: Visit, actor: User | None) -> Visit:
    """Null candidate detail, delete images, retain the anonymised operational record.

    Idempotent: an already-purged visit is skipped and writes no second event.
    """
    if visit.is_purged:
        return visit

    if visit.photo_ref:
        delete_photo(visit.photo_ref)

    visit.candidate_name = None
    visit.candidate_mobile = None
    visit.candidate_email = None
    visit.id_proof_type = None
    visit.id_proof_last4 = None
    visit.position_applied_for = None  # candidate detail, purged per D-20/S-4
    visit.photo_ref = None
    visit.is_purged = True
    visit.updated_at = clock.now()
    db.flush()

    # Carries no destroyed data — it would defeat the purge it records.
    append_event(
        db,
        visit,
        AuditEventType.RECORD_PURGED,
        from_state=visit.state,
        to_state=visit.state,
        actor=actor,
    )
    db.commit()
    db.refresh(visit)
    return visit


def early_purge(db: DBSession, visit: Visit, actor: User, confirm_name: str) -> Visit:
    if visit.is_purged:
        raise RetentionError("This visit has already been purged.")
    if (visit.candidate_name or "").strip() != confirm_name.strip():
        raise RetentionError("The name you typed doesn't match this visit's candidate name.")
    return purge(db, visit, actor)
