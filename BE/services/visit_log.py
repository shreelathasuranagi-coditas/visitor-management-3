"""The historical visit log (FR-9.1, FR-9.2, B10, T-10.5).

Filters compose conjunctively; the interviewer's scope is forced here and no
filter parameter can widen it (NFR-3.3).
"""

from datetime import date as date_type

from sqlalchemy import func, select
from sqlalchemy.orm import Session as DBSession

from models import Role, User, Visit


def query_visits(
    db: DBSession,
    user: User,
    *,
    date_from: date_type | None,
    date_to: date_type | None,
    states: list[str] | None,
    interviewer_id: int | None,
    q: str | None,
    page: int,
    page_size: int,
) -> tuple[list[Visit], int]:
    query = select(Visit)

    if Role(user.role) == Role.INTERVIEWER:
        query = query.where(Visit.interviewer_id == user.id)
    elif interviewer_id:
        query = query.where(Visit.interviewer_id == interviewer_id)

    if date_from:
        query = query.where(Visit.interview_date >= date_from)
    if date_to:
        query = query.where(Visit.interview_date <= date_to)
    if states:
        query = query.where(Visit.state.in_(states))
    if q:
        needle = f"%{q.strip()}%"
        query = query.where(
            (Visit.candidate_name.ilike(needle)) | (Visit.candidate_mobile.ilike(needle))
        )

    total = db.execute(select(func.count()).select_from(query.subquery())).scalar_one()

    query = (
        query.order_by(Visit.interview_date.desc(), Visit.scheduled_start_time.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    items = db.execute(query).scalars().all()
    return items, total
