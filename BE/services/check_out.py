"""Check-out (FR-4, B6, T-6.1-T-6.5)."""

from sqlalchemy.orm import Session as DBSession

import clock
from domain.audit import append_event
from domain.states import VisitState
from domain.transitions import IllegalTransition, apply_transition
from models import AuditEventType, User, Visit
from services.notifications import mark_all_read_for_visit


class CheckOutError(Exception):
    pass


def check_out(db: DBSession, visit: Visit, actor: User) -> Visit:
    was_overstay = VisitState(visit.state) == VisitState.OVERSTAY
    detail = "Overstay escalation resolved by check-out." if was_overstay else None

    try:
        result = apply_transition(
            db, visit, VisitState.CHECKED_OUT, actor, detail=detail
        )
    except IllegalTransition as exc:
        raise CheckOutError(str(exc)) from exc

    result.visit.actual_check_out_time = clock.now()
    result.visit.checked_out_by_id = actor.id
    db.flush()

    # Any outstanding alert for this visit — overdue or final-overstay — clears.
    mark_all_read_for_visit(db, result.visit.id)

    db.commit()
    db.refresh(result.visit)
    return result.visit


def acknowledge_overstay(db: DBSession, visit: Visit, actor: User) -> Visit:
    """Records who is acting. Does NOT clear the alert — only check-out does (BR-7)."""
    if VisitState(visit.state) != VisitState.OVERSTAY:
        raise CheckOutError("This visit is not in overstay.")

    visit.overstay_acknowledged_by_id = actor.id
    visit.overstay_acknowledged_at = clock.now()
    visit.updated_at = clock.now()
    db.flush()

    append_event(
        db,
        visit,
        AuditEventType.OVERSTAY_ACKNOWLEDGED,
        from_state=VisitState.OVERSTAY.value,
        to_state=VisitState.OVERSTAY.value,
        actor=actor,
    )
    db.commit()
    db.refresh(visit)
    return visit
