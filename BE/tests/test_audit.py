"""T-14.12: the audit trail — FR-9.3 (eleven event types, correct fields),
FR-9.4/BR-11/NFR-5.1 (append-only, enforced at the data layer).
"""

import pytest
from sqlalchemy import select, text
from sqlalchemy.exc import IntegrityError

from domain.states import VisitState
from domain.transitions import apply_transition
from models import AuditEventType, VisitAuditEvent
from services.check_out import check_out
from services.extensions import extend
from tests._domain_helpers import check_in_directly, make_visit


def test_full_lifecycle_emits_exact_expected_sequence(db, users):
    visit = make_visit(db, users["interviewer"])
    visit = check_in_directly(db, visit, users["security"])
    visit = apply_transition(db, visit, VisitState.OVERDUE, actor=None).visit
    visit = extend(db, visit, users["interviewer"])
    visit = check_out(db, visit, users["security"])

    events = (
        db.execute(
            select(VisitAuditEvent)
            .where(VisitAuditEvent.visit_id == visit.id)
            .order_by(VisitAuditEvent.id)
        )
        .scalars()
        .all()
    )

    expected = [
        (AuditEventType.REGISTRATION_CREATED, None, "EXPECTED", users["interviewer"], "INTERVIEWER"),
        (AuditEventType.CHECKED_IN, "EXPECTED", "CHECKED_IN", users["security"], "SECURITY"),
        (AuditEventType.MARKED_OVERDUE, "CHECKED_IN", "OVERDUE", None, None),
        (AuditEventType.EXTENSION_GRANTED, "OVERDUE", "EXTENDED", users["interviewer"], "INTERVIEWER"),
        (AuditEventType.CHECKED_OUT, "EXTENDED", "CHECKED_OUT", users["security"], "SECURITY"),
    ]
    assert len(events) == len(expected)

    for event, (event_type, from_state, to_state, actor, role) in zip(events, expected):
        assert event.event_type == event_type
        assert event.from_state == from_state
        assert event.to_state == to_state
        assert event.actor_id == (actor.id if actor else None)
        assert event.actor_role == role
        assert event.event_at is not None
        assert event.event_at.tzinfo is not None  # UTC, not naive


def test_audit_table_rejects_direct_update(db, users):
    visit = make_visit(db, users["interviewer"])
    event = db.execute(
        select(VisitAuditEvent).where(VisitAuditEvent.visit_id == visit.id)
    ).scalar_one()

    with pytest.raises(IntegrityError):
        db.execute(
            text("UPDATE visit_audit_events SET event_type = 'X' WHERE id = :id"),
            {"id": event.id},
        )
    db.rollback()

    # Unchanged.
    reread = db.execute(
        select(VisitAuditEvent).where(VisitAuditEvent.id == event.id)
    ).scalar_one()
    assert reread.event_type == AuditEventType.REGISTRATION_CREATED


def test_audit_table_rejects_direct_delete(db, users):
    visit = make_visit(db, users["interviewer"])
    event = db.execute(
        select(VisitAuditEvent).where(VisitAuditEvent.visit_id == visit.id)
    ).scalar_one()

    with pytest.raises(IntegrityError):
        db.execute(text("DELETE FROM visit_audit_events WHERE id = :id"), {"id": event.id})
    db.rollback()

    count = len(
        db.execute(
            select(VisitAuditEvent).where(VisitAuditEvent.id == event.id)
        ).scalars().all()
    )
    assert count == 1


def test_exactly_eleven_event_types():
    assert len(list(AuditEventType)) == 11
    assert {e.value for e in AuditEventType} == {
        "REGISTRATION_CREATED",
        "REGISTRATION_EDITED",
        "REGISTRATION_CANCELLED",
        "CHECKED_IN",
        "EXTENSION_GRANTED",
        "MARKED_OVERDUE",
        "MARKED_OVERSTAY",
        "OVERSTAY_ACKNOWLEDGED",
        "CHECKED_OUT",
        "MARKED_NO_SHOW",
        "RECORD_PURGED",
    }
