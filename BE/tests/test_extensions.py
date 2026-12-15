"""T-14.7: time extension. AC-6 (+15 exactly), AC-7 (disabled at 2),
BR-4/BR-5 (server-enforced cap, interviewer/admin only), and T-7.10's
concurrency requirement (two simultaneous extends on a visit at 1 produce
exactly one success and one refusal).
"""

from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

import pytest

import clock
import config
from db import SessionLocal
from domain.states import VisitState
from domain.transitions import apply_transition
from models import User, Visit
from services.extensions import ExtensionError, extend
from services.overstay import evaluate
from tests._domain_helpers import check_in_directly, make_visit


def to_overdue(db, visit):
    clock.freeze(visit.effective_end_time + timedelta(minutes=1))
    evaluate(db, [visit])
    db.refresh(visit)
    assert visit.state == VisitState.OVERDUE
    return visit


def test_extend_adds_exactly_fifteen_minutes(db, users):
    visit = make_visit(db, users["interviewer"], duration_minutes=10)
    visit = check_in_directly(db, visit, users["security"])
    original_expected_end = visit.expected_end_time
    to_overdue(db, visit)

    visit = extend(db, visit, users["interviewer"])

    assert visit.state == VisitState.EXTENDED
    assert visit.extensions_used == 1
    assert visit.effective_end_time == original_expected_end + timedelta(
        minutes=config.EXTENSION_MINUTES
    )


def test_second_extend_reaches_the_cap(db, users):
    visit = make_visit(db, users["interviewer"], duration_minutes=10)
    visit = check_in_directly(db, visit, users["security"])
    to_overdue(db, visit)
    visit = extend(db, visit, users["interviewer"])

    clock.advance(timedelta(minutes=config.EXTENSION_MINUTES + 1))
    evaluate(db, [visit])
    db.refresh(visit)
    assert visit.state == VisitState.OVERDUE

    visit = extend(db, visit, users["interviewer"])
    assert visit.extensions_used == 2
    assert visit.state == VisitState.EXTENDED


def test_third_extend_refused_and_count_stays_at_two(db, users):
    """AC-7: once two are used, the extend action is permanently disabled."""
    visit = make_visit(db, users["interviewer"], duration_minutes=10)
    visit = check_in_directly(db, visit, users["security"])
    to_overdue(db, visit)
    visit = extend(db, visit, users["interviewer"])
    clock.advance(timedelta(minutes=config.EXTENSION_MINUTES + 1))
    evaluate(db, [visit])
    db.refresh(visit)
    visit = extend(db, visit, users["interviewer"])
    assert visit.extensions_used == 2

    # Whatever state the third attempt finds it in (still EXTENDED, or OVERDUE,
    # or already swept to OVERSTAY), the cap refuses it either way.
    with pytest.raises(ExtensionError):
        extend(db, visit, users["interviewer"])
    db.refresh(visit)
    assert visit.extensions_used == 2

    clock.advance(timedelta(minutes=config.EXTENSION_MINUTES + 1))
    evaluate(db, [visit])
    db.refresh(visit)
    with pytest.raises(ExtensionError):
        extend(db, visit, users["interviewer"])
    db.refresh(visit)
    assert visit.extensions_used == 2


def test_security_cannot_extend(db, users):
    """BR-5: Security never, regardless of state."""
    visit = make_visit(db, users["interviewer"], duration_minutes=10)
    visit = check_in_directly(db, visit, users["security"])
    to_overdue(db, visit)

    with pytest.raises(ExtensionError):
        extend(db, visit, users["security"])
    db.refresh(visit)
    assert visit.state == VisitState.OVERDUE
    assert visit.extensions_used == 0


def test_concurrent_extend_cannot_exceed_two(db, users):
    """T-7.10's literal done-when: at extensions_used == 1, two simultaneous
    extends produce one success and one refusal, never 3 and never stuck at 1.
    """
    visit = make_visit(db, users["interviewer"], duration_minutes=10)
    visit = check_in_directly(db, visit, users["security"])
    to_overdue(db, visit)
    visit = extend(db, visit, users["interviewer"])
    clock.advance(timedelta(minutes=config.EXTENSION_MINUTES + 1))
    evaluate(db, [visit])
    db.refresh(visit)
    assert visit.state == VisitState.OVERDUE
    assert visit.extensions_used == 1

    visit_id = visit.id
    interviewer_id = users["interviewer"].id

    def attempt():
        with SessionLocal() as s:
            v = s.get(Visit, visit_id)
            actor = s.get(User, interviewer_id)
            try:
                extend(s, v, actor)
                return "ok"
            except ExtensionError:
                s.rollback()
                return "refused"

    # Close the fixture's own idle session first — see test_transitions.py's
    # concurrency test for why a lingering idle connection can otherwise
    # starve the two worker connections' BEGIN IMMEDIATE.
    db.close()

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(lambda _: attempt(), range(2)))

    assert sorted(results) == ["ok", "refused"]
    visit = db.get(Visit, visit_id)
    assert visit.extensions_used == 2
