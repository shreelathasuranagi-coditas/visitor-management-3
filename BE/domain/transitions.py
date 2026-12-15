"""The single choke point that writes `Visit.state` (T-3.2, requirement.md §4.2).

No service module assigns `visit.state` directly. Every lifecycle change goes
through `apply_transition`, which — in one DB transaction — validates the move
is legal, validates the actor may cause it, re-reads the row under a
serializing lock so two concurrent requests cannot both succeed, sets
server-side timestamps, and appends exactly one audit event.

A rejected transition has zero side effects: no state change, no timestamp, no
notification, no audit row (T-3.4).
"""

from collections.abc import Callable
from dataclasses import dataclass

from sqlalchemy import select
from sqlalchemy.orm import Session as DBSession

import clock
from domain.audit import append_event
from domain.states import TERMINAL_STATES, VisitState
from models import AuditEventType, Role, User, Visit


class IllegalTransition(Exception):
    """Raised when a move is not permitted — by state, by role, or by precondition."""


# Legal moves, verbatim from requirement.md §4.2 (excluding creation, which the
# registration service performs directly).
LEGAL_TRANSITIONS: dict[VisitState, frozenset[VisitState]] = {
    VisitState.EXPECTED: frozenset(
        {VisitState.CHECKED_IN, VisitState.CANCELLED, VisitState.NO_SHOW}
    ),
    VisitState.CHECKED_IN: frozenset({VisitState.OVERDUE, VisitState.CHECKED_OUT}),
    # EXTENDED can reach OVERSTAY directly when the *second* extension's time
    # elapses with none left — requirement.md FR-7.1 describes this branch as
    # "effective end time passes with both extensions used → OVERSTAY",
    # without requiring a visible intermediate OVERDUE row.
    VisitState.EXTENDED: frozenset(
        {VisitState.OVERDUE, VisitState.OVERSTAY, VisitState.CHECKED_OUT}
    ),
    VisitState.OVERDUE: frozenset(
        {VisitState.EXTENDED, VisitState.OVERSTAY, VisitState.CHECKED_OUT}
    ),
    VisitState.OVERSTAY: frozenset({VisitState.CHECKED_OUT}),
}

# Which event type each destination state emits. 1:1 in this system.
EVENT_FOR_STATE: dict[VisitState, AuditEventType] = {
    VisitState.CHECKED_IN: AuditEventType.CHECKED_IN,
    VisitState.CANCELLED: AuditEventType.REGISTRATION_CANCELLED,
    VisitState.NO_SHOW: AuditEventType.MARKED_NO_SHOW,
    VisitState.OVERDUE: AuditEventType.MARKED_OVERDUE,
    VisitState.EXTENDED: AuditEventType.EXTENSION_GRANTED,
    VisitState.OVERSTAY: AuditEventType.MARKED_OVERSTAY,
    VisitState.CHECKED_OUT: AuditEventType.CHECKED_OUT,
}

# Who may cause a move to this state. `None` means system-only (actor must be
# absent — a scheduled job, never a person).
ALLOWED_ACTORS: dict[VisitState, frozenset[Role] | None] = {
    VisitState.CHECKED_IN: frozenset({Role.SECURITY, Role.ADMIN}),
    VisitState.CANCELLED: frozenset({Role.INTERVIEWER, Role.ADMIN}),
    VisitState.NO_SHOW: None,
    VisitState.OVERDUE: None,
    VisitState.EXTENDED: frozenset({Role.INTERVIEWER, Role.ADMIN}),
    VisitState.OVERSTAY: None,
    VisitState.CHECKED_OUT: frozenset({Role.SECURITY, Role.ADMIN}),
}


@dataclass
class TransitionResult:
    visit: Visit
    event_type: AuditEventType


def _lock_visit(db: DBSession, visit_id: int) -> Visit:
    """Re-read the row inside the current (BEGIN IMMEDIATE) transaction.

    SQLite has no row-level `SELECT ... FOR UPDATE`; the engine is configured
    (see `db.py`) so every transaction opens with `BEGIN IMMEDIATE`, which
    serializes writers at the database level. Re-reading here, rather than
    trusting the caller's in-memory object, is what makes that serialization
    binding: the second of two concurrent callers sees the first one's result.
    """
    db.flush()
    visit = db.execute(
        select(Visit).where(Visit.id == visit_id).with_for_update()
    ).scalar_one_or_none()
    if visit is None:
        raise IllegalTransition("Visit not found.")
    return visit


def apply_transition(
    db: DBSession,
    visit: Visit,
    to_state: VisitState,
    actor: User | None,
    *,
    detail: str | None = None,
    precondition: Callable[[Visit], tuple[bool, str]] | None = None,
) -> TransitionResult:
    """Validate and perform one state transition. Raises `IllegalTransition` on any failure.

    `precondition`, when given, is evaluated against the freshly **locked**
    row — never the caller's possibly-stale in-memory object — so a
    transition-specific guard (the extension cap, in particular) is checked
    under the same serializing lock as everything else here (T-3.5, T-7.10).
    """
    locked = _lock_visit(db, visit.id)
    from_state = VisitState(locked.state)

    if from_state in TERMINAL_STATES:
        raise IllegalTransition(f"This visit is {from_state.value.lower()} and cannot be changed.")

    legal = LEGAL_TRANSITIONS.get(from_state, frozenset())
    if to_state not in legal:
        raise IllegalTransition(
            f"Cannot move from {from_state.value} to {to_state.value}."
        )

    allowed_roles = ALLOWED_ACTORS.get(to_state)
    if allowed_roles is None:
        if actor is not None:
            raise IllegalTransition("Only the system may perform this action.")
    else:
        if actor is None or Role(actor.role) not in allowed_roles:
            raise IllegalTransition("You are not permitted to perform this action.")

    if precondition is not None:
        ok, message = precondition(locked)
        if not ok:
            raise IllegalTransition(message)

    now = clock.now()
    locked.state = to_state
    locked.updated_at = now

    event_type = EVENT_FOR_STATE[to_state]
    append_event(
        db,
        locked,
        event_type,
        from_state=from_state.value,
        to_state=to_state.value,
        actor=actor,
        detail=detail,
    )

    return TransitionResult(visit=locked, event_type=event_type)
