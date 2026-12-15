"""T-14.2: the state machine. Every legal move succeeds, every illegal move is
refused with zero side effects, terminal states are terminal, and two
concurrent transitions on the same visit cannot both succeed.
"""

from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta

import pytest
from sqlalchemy import select

import clock
from db import SessionLocal
from domain.states import TERMINAL_STATES, VisitState
from domain.transitions import IllegalTransition, apply_transition
from models import Visit, VisitAuditEvent
from services.extensions import extend
from services.overstay import evaluate
from tests._domain_helpers import check_in_directly, make_visit


def audit_count(db, visit_id):
    return len(
        db.execute(select(VisitAuditEvent).where(VisitAuditEvent.visit_id == visit_id))
        .scalars()
        .all()
    )


def to_overdue(db, visit):
    """CHECKED_IN or EXTENDED -> OVERDUE, by actually letting time elapse and sweeping."""
    clock.freeze(visit.effective_end_time + timedelta(minutes=1))
    evaluate(db, [visit])
    db.refresh(visit)
    assert visit.state == VisitState.OVERDUE
    return visit


def to_extended_twice(db, visit, interviewer):
    """Drive a CHECKED_IN visit to EXTENDED with extensions_used == 2."""
    to_overdue(db, visit)
    v = extend(db, visit, interviewer)
    clock.advance(timedelta(minutes=config_extension_minutes() + 1))
    evaluate(db, [v])
    db.refresh(v)
    assert v.state == VisitState.OVERDUE
    v = extend(db, v, interviewer)
    assert v.extensions_used == 2
    return v


def config_extension_minutes():
    import config

    return config.EXTENSION_MINUTES


# --------------------------------------------------------------- legal moves ---


def test_expected_to_checked_in(db, users):
    visit = make_visit(db, users["interviewer"])
    result = apply_transition(db, visit, VisitState.CHECKED_IN, users["security"])
    assert result.visit.state == VisitState.CHECKED_IN


def test_expected_to_cancelled(db, users):
    visit = make_visit(db, users["interviewer"])
    result = apply_transition(db, visit, VisitState.CANCELLED, users["interviewer"])
    assert result.visit.state == VisitState.CANCELLED


def test_expected_to_no_show_system_only(db, users):
    visit = make_visit(db, users["interviewer"])
    result = apply_transition(db, visit, VisitState.NO_SHOW, actor=None)
    assert result.visit.state == VisitState.NO_SHOW


def test_checked_in_to_overdue_system_only(db, users):
    visit = make_visit(db, users["interviewer"])
    visit = check_in_directly(db, visit, users["security"])
    result = apply_transition(db, visit, VisitState.OVERDUE, actor=None)
    assert result.visit.state == VisitState.OVERDUE


def test_checked_in_to_checked_out(db, users):
    visit = make_visit(db, users["interviewer"])
    visit = check_in_directly(db, visit, users["security"])
    result = apply_transition(db, visit, VisitState.CHECKED_OUT, users["security"])
    assert result.visit.state == VisitState.CHECKED_OUT


def test_overdue_to_extended(db, users):
    visit = make_visit(db, users["interviewer"])
    visit = check_in_directly(db, visit, users["security"])
    to_overdue(db, visit)
    result = apply_transition(db, visit, VisitState.EXTENDED, users["interviewer"])
    assert result.visit.state == VisitState.EXTENDED


def test_overdue_to_overstay_system_only(db, users):
    """Exercises the OVERDUE -> OVERSTAY edge directly (table-level), independent
    of overstay.evaluate()'s own policy of sometimes skipping straight from
    EXTENDED to OVERSTAY — that business-policy behaviour is covered by
    test_extended_to_overstay_directly and by test_overstay.py."""
    visit = make_visit(db, users["interviewer"])
    visit = check_in_directly(db, visit, users["security"])
    to_overdue(db, visit)
    visit = apply_transition(db, visit, VisitState.EXTENDED, users["interviewer"]).visit
    # Force back to OVERDUE directly (bypassing evaluate()'s extensions_used
    # shortcut) so this test proves the state-machine edge in isolation.
    visit = apply_transition(db, visit, VisitState.OVERDUE, actor=None).visit
    result = apply_transition(db, visit, VisitState.OVERSTAY, actor=None)
    assert result.visit.state == VisitState.OVERSTAY


def test_overdue_to_checked_out(db, users):
    visit = make_visit(db, users["interviewer"])
    visit = check_in_directly(db, visit, users["security"])
    to_overdue(db, visit)
    result = apply_transition(db, visit, VisitState.CHECKED_OUT, users["security"])
    assert result.visit.state == VisitState.CHECKED_OUT


def test_extended_to_overdue(db, users):
    visit = make_visit(db, users["interviewer"])
    visit = check_in_directly(db, visit, users["security"])
    to_overdue(db, visit)
    visit = apply_transition(db, visit, VisitState.EXTENDED, users["interviewer"]).visit
    clock.advance(timedelta(minutes=config_extension_minutes() + 1))
    result = apply_transition(db, visit, VisitState.OVERDUE, actor=None)
    assert result.visit.state == VisitState.OVERDUE


def test_extended_to_overstay_directly(db, users):
    """FR-7.1: both extensions used + effective end time passes -> OVERSTAY from EXTENDED."""
    visit = make_visit(db, users["interviewer"])
    visit = check_in_directly(db, visit, users["security"])
    to_overdue(db, visit)
    visit = extend(db, visit, users["interviewer"])
    clock.advance(timedelta(minutes=config_extension_minutes() + 1))
    visit = apply_transition(db, visit, VisitState.OVERDUE, actor=None).visit
    visit = extend(db, visit, users["interviewer"])
    assert visit.extensions_used == 2
    clock.advance(timedelta(minutes=config_extension_minutes() + 1))
    result = apply_transition(db, visit, VisitState.OVERSTAY, actor=None)
    assert result.visit.state == VisitState.OVERSTAY


def test_extended_to_checked_out(db, users):
    visit = make_visit(db, users["interviewer"])
    visit = check_in_directly(db, visit, users["security"])
    to_overdue(db, visit)
    visit = apply_transition(db, visit, VisitState.EXTENDED, users["interviewer"]).visit
    result = apply_transition(db, visit, VisitState.CHECKED_OUT, users["security"])
    assert result.visit.state == VisitState.CHECKED_OUT


def test_overstay_to_checked_out(db, users):
    visit = make_visit(db, users["interviewer"])
    visit = check_in_directly(db, visit, users["security"])
    visit = to_extended_twice(db, visit, users["interviewer"])
    clock.advance(timedelta(minutes=config_extension_minutes() + 1))
    evaluate(db, [visit])
    db.refresh(visit)
    assert visit.state == VisitState.OVERSTAY
    result = apply_transition(db, visit, VisitState.CHECKED_OUT, users["security"])
    assert result.visit.state == VisitState.CHECKED_OUT


# -------------------------------------------------------- illegal moves / roles ---


@pytest.mark.parametrize(
    "to_state",
    [VisitState.OVERDUE, VisitState.EXTENDED, VisitState.OVERSTAY, VisitState.CHECKED_OUT],
)
def test_expected_cannot_skip_to(db, users, to_state):
    visit = make_visit(db, users["interviewer"])
    before_state = visit.state
    before_count = audit_count(db, visit.id)
    with pytest.raises(IllegalTransition):
        apply_transition(db, visit, to_state, actor=None)
    db.refresh(visit)
    assert visit.state == before_state
    assert audit_count(db, visit.id) == before_count


def test_security_cannot_cancel(db, users):
    visit = make_visit(db, users["interviewer"])
    with pytest.raises(IllegalTransition):
        apply_transition(db, visit, VisitState.CANCELLED, users["security"])
    db.refresh(visit)
    assert visit.state == VisitState.EXPECTED


def test_interviewer_cannot_check_in(db, users):
    visit = make_visit(db, users["interviewer"])
    with pytest.raises(IllegalTransition):
        apply_transition(db, visit, VisitState.CHECKED_IN, users["interviewer"])
    db.refresh(visit)
    assert visit.state == VisitState.EXPECTED


@pytest.mark.parametrize("to_state", [VisitState.NO_SHOW, VisitState.OVERDUE, VisitState.OVERSTAY])
def test_system_only_transitions_reject_human_actor(db, users, to_state):
    visit = make_visit(db, users["interviewer"])
    if to_state in (VisitState.OVERDUE, VisitState.OVERSTAY):
        visit = check_in_directly(db, visit, users["security"])
        if to_state == VisitState.OVERSTAY:
            visit = to_extended_twice(db, visit, users["interviewer"])
            clock.advance(timedelta(minutes=config_extension_minutes() + 1))
    with pytest.raises(IllegalTransition):
        apply_transition(db, visit, to_state, users["admin"])


@pytest.mark.parametrize(
    "build_terminal",
    ["cancelled", "no_show", "checked_out"],
)
def test_terminal_states_reject_every_further_move(db, users, build_terminal):
    visit = make_visit(db, users["interviewer"])
    if build_terminal == "cancelled":
        visit = apply_transition(db, visit, VisitState.CANCELLED, users["interviewer"]).visit
    elif build_terminal == "no_show":
        visit = apply_transition(db, visit, VisitState.NO_SHOW, actor=None).visit
    else:
        visit = check_in_directly(db, visit, users["security"])
        visit = apply_transition(db, visit, VisitState.CHECKED_OUT, users["security"]).visit

    assert VisitState(visit.state) in TERMINAL_STATES
    before_count = audit_count(db, visit.id)

    for to_state, actor in [
        (VisitState.CHECKED_IN, users["security"]),
        (VisitState.CANCELLED, users["admin"]),  # even Admin
        (VisitState.CHECKED_OUT, users["admin"]),
    ]:
        with pytest.raises(IllegalTransition):
            apply_transition(db, visit, to_state, actor)
        db.refresh(visit)

    assert audit_count(db, visit.id) == before_count


# ------------------------------------------------------------------ concurrency ---


def test_concurrent_checkout_exactly_one_wins(db, users):
    visit = make_visit(db, users["interviewer"])
    visit = check_in_directly(db, visit, users["security"])
    visit_id = visit.id
    security_id = users["security"].id

    def attempt():
        from models import User

        with SessionLocal() as s:
            v = s.get(Visit, visit_id)
            actor = s.get(User, security_id)
            try:
                apply_transition(s, v, VisitState.CHECKED_OUT, actor)
                s.commit()
                return "ok"
            except IllegalTransition:
                s.rollback()
                return "refused"

    # Close the fixture's own idle session first: on this SQLite setup, a
    # connection just sitting checked-out-but-idle (even post-commit) can
    # starve other connections' BEGIN IMMEDIATE for the full busy_timeout.
    # The two worker sessions below are what's actually under test.
    db.close()

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(lambda _: attempt(), range(2)))

    assert sorted(results) == ["ok", "refused"]
    visit = db.get(Visit, visit_id)
    assert visit.state == VisitState.CHECKED_OUT
    assert audit_count(db, visit_id) == 3  # created, checked in, checked out (once)
