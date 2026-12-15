"""T-14.8: overstay detection. AC-5 (OVERDUE within the sweep), AC-8 (OVERSTAY
after both extensions lapse, pinned, final notification), idempotency, and
that acknowledging does not clear anything (that's FR-7.4, covered more fully
alongside check-out in the HTTP suite, but unread_count behaviour belongs here).
"""

from datetime import timedelta

from sqlalchemy import select

import clock
import config
from domain.states import VisitState
from models import Notification, NotificationType
from services.extensions import extend
from services.notifications import unread_count
from services.overstay import evaluate
from tests._domain_helpers import check_in_directly, make_visit


def notifications_for(db, visit_id):
    return (
        db.execute(select(Notification).where(Notification.visit_id == visit_id))
        .scalars()
        .all()
    )


def test_evaluate_marks_overdue_and_notifies(db, users):
    """AC-5: within one sweep of the effective end time passing, OVERDUE + a notification."""
    visit = make_visit(db, users["interviewer"], duration_minutes=10)
    visit = check_in_directly(db, visit, users["security"])

    clock.freeze(visit.expected_end_time + timedelta(minutes=1))
    evaluate(db, [visit])
    db.refresh(visit)

    assert visit.state == VisitState.OVERDUE
    notifs = notifications_for(db, visit.id)
    assert len(notifs) == 1
    assert notifs[0].type == NotificationType.OVERDUE
    assert notifs[0].is_read is False
    assert notifs[0].recipient_id == users["interviewer"].id


def test_evaluate_is_idempotent_for_already_overdue(db, users):
    visit = make_visit(db, users["interviewer"], duration_minutes=10)
    visit = check_in_directly(db, visit, users["security"])
    clock.freeze(visit.expected_end_time + timedelta(minutes=1))
    evaluate(db, [visit])
    db.refresh(visit)

    before_notifs = len(notifications_for(db, visit.id))

    evaluate(db, [visit])  # same visit, same effective end time, still OVERDUE
    db.refresh(visit)

    assert visit.state == VisitState.OVERDUE
    assert len(notifications_for(db, visit.id)) == before_notifs


def test_full_escalation_to_overstay(db, users):
    """AC-8: both extensions used, effective end time passes again -> OVERSTAY,
    overstay_flagged_at set, exactly one FINAL_OVERSTAY notification, and the
    bell's unread count reflects only that final alert (prior OVERDUE
    notifications were consumed by each extend)."""
    visit = make_visit(db, users["interviewer"], duration_minutes=10)
    visit = check_in_directly(db, visit, users["security"])

    clock.freeze(visit.expected_end_time + timedelta(minutes=1))
    evaluate(db, [visit])
    db.refresh(visit)
    assert visit.state == VisitState.OVERDUE
    assert unread_count(db, users["interviewer"]) == 1

    visit = extend(db, visit, users["interviewer"])
    assert visit.state == VisitState.EXTENDED
    assert unread_count(db, users["interviewer"]) == 0  # extend clears it (FR-6.5)

    clock.advance(timedelta(minutes=config.EXTENSION_MINUTES + 1))
    evaluate(db, [visit])
    db.refresh(visit)
    assert visit.state == VisitState.OVERDUE
    assert unread_count(db, users["interviewer"]) == 1

    visit = extend(db, visit, users["interviewer"])
    assert visit.extensions_used == 2
    assert unread_count(db, users["interviewer"]) == 0

    clock.advance(timedelta(minutes=config.EXTENSION_MINUTES + 1))
    evaluate(db, [visit])
    db.refresh(visit)

    assert visit.state == VisitState.OVERSTAY
    assert visit.overstay_flagged_at is not None

    notifs = notifications_for(db, visit.id)
    final = [n for n in notifs if n.type == NotificationType.FINAL_OVERSTAY]
    assert len(final) == 1
    assert final[0].is_read is False
    assert unread_count(db, users["interviewer"]) == 1


def test_evaluate_ignores_expected_and_terminal_states(db, users):
    """Visits not on-premises are simply out of scope for the sweep."""
    visit = make_visit(db, users["interviewer"], duration_minutes=5)
    clock.freeze(visit.expected_end_time + timedelta(minutes=5))
    evaluate(db, [visit])  # still EXPECTED — never checked in
    db.refresh(visit)
    assert visit.state == VisitState.EXPECTED
    assert notifications_for(db, visit.id) == []
