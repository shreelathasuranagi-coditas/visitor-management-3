"""The security gate dashboard (FR-2, B10, T-10.1-T-10.4).

Grouping, ordering and pinning are computed here, server-side, so every
client agrees about who is inside (FR-2.3, FR-2.4).
"""

from datetime import date as date_type

from sqlalchemy import select
from sqlalchemy.orm import Session as DBSession

import clock
from domain.states import ON_PREMISES_STATES, VisitState
from models import Role, User, Visit


def _scope(db: DBSession, user: User, on_date: date_type, q: str | None):
    query = select(Visit).where(Visit.interview_date == on_date)
    if Role(user.role) == Role.INTERVIEWER:
        query = query.where(Visit.interviewer_id == user.id)
    if q:
        needle = f"%{q.strip()}%"
        query = query.where(
            (Visit.candidate_name.ilike(needle)) | (Visit.candidate_mobile.ilike(needle))
        )
    return db.execute(query).scalars().all()


def _overdue_minutes(visit: Visit, now) -> float:
    return (now - visit.effective_end_time).total_seconds()


def build_dashboard(db: DBSession, user: User, on_date: date_type | None, q: str | None) -> dict:
    on_date = on_date or clock.site_today()
    visits = _scope(db, user, on_date, q)
    now = clock.now()

    expected = sorted(
        (v for v in visits if VisitState(v.state) == VisitState.EXPECTED),
        key=lambda v: v.scheduled_start_time,
    )

    inside_all = [v for v in visits if VisitState(v.state) in ON_PREMISES_STATES]

    def inside_key(v: Visit):
        state = VisitState(v.state)
        if state == VisitState.OVERSTAY:
            # Pinned first; most overdue of the pinned group first too.
            return (0, -_overdue_minutes(v, now))
        if state in (VisitState.OVERDUE, VisitState.EXTENDED):
            return (1, -_overdue_minutes(v, now))
        # CHECKED_IN: ascending effective end time (soonest due first).
        return (2, v.effective_end_time.timestamp())

    inside = sorted(inside_all, key=inside_key)

    completed = sorted(
        (
            v
            for v in visits
            if VisitState(v.state) in (VisitState.CHECKED_OUT, VisitState.CANCELLED, VisitState.NO_SHOW)
        ),
        key=lambda v: v.updated_at,
        reverse=True,
    )

    overstays = sum(1 for v in inside_all if VisitState(v.state) == VisitState.OVERSTAY)

    return {
        "date": on_date,
        "stats": {
            "inside": len(inside_all),
            "expected": len(expected),
            "overstays": overstays,
        },
        "expected": expected,
        "inside": inside,
        "completed": completed,
    }
