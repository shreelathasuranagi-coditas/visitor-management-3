"""Admin-only retention summary and CSV export (FR-9.5, FR-10, T-10.7-T-10.10)."""

from datetime import date as date_type, timedelta

from fastapi import APIRouter, Depends, Query
from fastapi.responses import Response
from sqlalchemy import select
from sqlalchemy.orm import Session as DBSession

import clock
import config
import deps
from models import Role, User, Visit
from schemas import RetentionSummaryOut
from services import export, retention

router = APIRouter()

_require_admin = deps.require_role(Role.ADMIN)


@router.get("/api/admin/retention", response_model=RetentionSummaryOut)
def retention_summary(
    db: DBSession = Depends(deps.db_session),
    _: User = Depends(_require_admin),
) -> RetentionSummaryOut:
    purged_count = len(
        db.execute(select(Visit).where(Visit.is_purged.is_(True))).scalars().all()
    )
    eligible_count = len(retention.eligible_visits(db))

    now = clock.now()
    next_run = clock.site_local_combine(clock.site_today(), config.PURGE_RUN_HOUR, 0)
    if next_run <= now:
        next_run = clock.site_local_combine(
            clock.site_today() + timedelta(days=1), config.PURGE_RUN_HOUR, 0
        )

    return RetentionSummaryOut(
        purged_count=purged_count,
        next_run_at=next_run.isoformat(),
        eligible_count=eligible_count,
    )


@router.get("/api/export/visits.csv")
def export_visits_csv(
    from_: date_type | None = Query(default=None, alias="from"),
    to: date_type | None = Query(default=None),
    state: list[str] | None = Query(default=None),
    interviewer_id: int | None = Query(default=None),
    q: str | None = Query(default=None),
    db: DBSession = Depends(deps.db_session),
    admin: User = Depends(_require_admin),
) -> Response:
    csv_text = export.build_csv(
        db,
        admin,
        date_from=from_,
        date_to=to,
        states=state,
        interviewer_id=interviewer_id,
        q=q,
    )
    return Response(
        content=csv_text,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=visits.csv"},
    )
