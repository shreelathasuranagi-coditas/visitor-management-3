"""The only insert path for `VisitAuditEvent` (T-3.6, FR-9.3, NFR-5.1, BR-11).

No update or delete path exists here or anywhere above it — the database
itself refuses both (see `db.install_append_only_triggers`).
"""

from sqlalchemy.orm import Session as DBSession

import clock
from models import AuditEventType, Role, User, Visit, VisitAuditEvent


def append_event(
    db: DBSession,
    visit: Visit,
    event_type: AuditEventType,
    *,
    from_state: str | None,
    to_state: str | None,
    actor: User | None,
    detail: str | None = None,
) -> VisitAuditEvent:
    """Insert one audit row. `actor=None` means a system job acted."""
    event = VisitAuditEvent(
        visit_id=visit.id,
        event_type=event_type,
        from_state=from_state,
        to_state=to_state,
        actor_id=actor.id if actor else None,
        # Snapshotted now, never resolved live later (FR-9.4).
        actor_role=Role(actor.role) if actor else None,
        event_at=clock.now(),
        detail=detail,
    )
    db.add(event)
    db.flush()
    return event
