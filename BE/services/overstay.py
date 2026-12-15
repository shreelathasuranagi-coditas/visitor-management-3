"""Overstay detection (FR-5, FR-7, B7, T-7.1/T-7.2).

`evaluate()` is idempotent: a visit already `OVERDUE` for the same effective
end time is not re-flagged and raises no second notification. It is the only
place the scheduler's overstay sweep calls into.
"""

from sqlalchemy.orm import Session as DBSession

import clock
import config
from domain.states import VisitState
from domain.transitions import IllegalTransition, apply_transition
from models import Visit
from services.notifications import raise_final_overstay, raise_overdue

_ACTIONABLE = {VisitState.CHECKED_IN, VisitState.EXTENDED, VisitState.OVERDUE}


def evaluate(db: DBSession, visits: list[Visit]) -> None:
    now = clock.now()
    for visit in visits:
        state = VisitState(visit.state)
        if state not in _ACTIONABLE:
            continue
        if visit.effective_end_time > now:
            continue

        try:
            if visit.extensions_used >= config.MAX_EXTENSIONS:
                result = apply_transition(
                    db,
                    visit,
                    VisitState.OVERSTAY,
                    actor=None,
                    precondition=lambda v, _now=now: (
                        v.effective_end_time <= _now and v.extensions_used >= config.MAX_EXTENSIONS,
                        "No longer applicable.",
                    ),
                )
                result.visit.overstay_flagged_at = now
                db.flush()
                raise_final_overstay(db, result.visit)
            else:
                if state == VisitState.OVERDUE:
                    # Already flagged for this effective end time — idempotent, no-op.
                    continue
                result = apply_transition(
                    db,
                    visit,
                    VisitState.OVERDUE,
                    actor=None,
                    precondition=lambda v, _now=now: (v.effective_end_time <= _now, "No longer applicable."),
                )
                raise_overdue(db, result.visit)
        except IllegalTransition:
            # Overtaken by a concurrent action (e.g. an extension just granted,
            # or a check-out) between the query and the lock. Skip it; the
            # next sweep re-evaluates current state from scratch.
            continue

    db.commit()
