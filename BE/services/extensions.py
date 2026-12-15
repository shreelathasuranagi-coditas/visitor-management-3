"""Time extension (FR-6, B7, T-7.8-T-7.11)."""

from datetime import timedelta

from sqlalchemy.orm import Session as DBSession

import config
from domain.states import VisitState
from domain.transitions import IllegalTransition, apply_transition
from models import User, Visit
from services.notifications import mark_all_read_for_visit


class ExtensionError(Exception):
    pass


def extend(db: DBSession, visit: Visit, actor: User) -> Visit:
    try:
        result = apply_transition(
            db,
            visit,
            VisitState.EXTENDED,
            actor,
            precondition=lambda v: (
                v.extensions_used < config.MAX_EXTENSIONS,
                "No extensions remain for this visit.",
            ),
        )
    except IllegalTransition as exc:
        raise ExtensionError(str(exc)) from exc

    locked = result.visit
    locked.extensions_used += 1
    locked.effective_end_time = locked.effective_end_time + timedelta(
        minutes=config.EXTENSION_MINUTES
    )
    db.flush()

    # The prompting OVERDUE notification is cleared (FR-6.5).
    mark_all_read_for_visit(db, locked.id)

    db.commit()
    db.refresh(locked)
    return locked
