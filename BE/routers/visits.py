"""Registration, the visit log, audit view, and early purge (FR-1, FR-9, FR-10.7)."""

from datetime import date as date_type

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session as DBSession

import deps
from domain.transitions import IllegalTransition
from models import Role, User, VisitAuditEvent
from schemas import (
    AuditEventOut,
    DuplicateCheckResponse,
    DuplicateMatchOut,
    PagedVisits,
    PurgeRequest,
    VisitOut,
    VisitPatchRequest,
    VisitWriteRequest,
)
from services import registration, retention, visit_log
from services.extensions import ExtensionError, extend
from services.serialize import visit_to_out
from services.validation import ValidationError

router = APIRouter()

_require_interviewer_or_admin = deps.require_role(Role.INTERVIEWER, Role.ADMIN)
_require_admin = deps.require_role(Role.ADMIN)


# --- Static/collection routes first, so FastAPI never mistakes a literal
# path segment ("duplicate-check") for a `{visit_id}` path parameter. -------


@router.get("/api/visits/duplicate-check", response_model=DuplicateCheckResponse)
def duplicate_check(
    mobile: str | None = Query(default=None),
    email: str | None = Query(default=None),
    date: date_type | None = Query(default=None),
    db: DBSession = Depends(deps.db_session),
    _: User = Depends(deps.current_user),
) -> DuplicateCheckResponse:
    matches = registration.duplicate_check(db, mobile, email, date)
    return DuplicateCheckResponse(matches=[DuplicateMatchOut(**m) for m in matches])


@router.get("/api/visits", response_model=PagedVisits)
def list_visits(
    from_: date_type | None = Query(default=None, alias="from"),
    to: date_type | None = Query(default=None),
    state: list[str] | None = Query(default=None),
    interviewer_id: int | None = Query(default=None),
    q: str | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=200),
    db: DBSession = Depends(deps.db_session),
    user: User = Depends(deps.current_user),
) -> PagedVisits:
    items, total = visit_log.query_visits(
        db,
        user,
        date_from=from_,
        date_to=to,
        states=state,
        interviewer_id=interviewer_id,
        q=q,
        page=page,
        page_size=page_size,
    )
    return PagedVisits(
        items=[visit_to_out(v) for v in items], total=total, page=page, page_size=page_size
    )


@router.post("/api/visits", response_model=VisitOut)
def create_visit(
    body: VisitWriteRequest,
    db: DBSession = Depends(deps.db_session),
    actor: User = Depends(_require_interviewer_or_admin),
) -> VisitOut:
    try:
        visit = registration.create_visit(db, body, actor)
    except ValidationError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc
    return visit_to_out(visit)


# --- `{visit_id}` routes. -----------------------------------------------


@router.get("/api/visits/{visit_id}", response_model=VisitOut)
def get_visit(
    visit_id: int,
    db: DBSession = Depends(deps.db_session),
    user: User = Depends(deps.current_user),
) -> VisitOut:
    visit = deps.load_visit_for_user(visit_id, db, user)
    return visit_to_out(visit)


@router.patch("/api/visits/{visit_id}", response_model=VisitOut)
def update_visit(
    visit_id: int,
    body: VisitPatchRequest,
    db: DBSession = Depends(deps.db_session),
    actor: User = Depends(_require_interviewer_or_admin),
) -> VisitOut:
    visit = deps.load_visit_for_user(visit_id, db, actor)
    try:
        visit = registration.update_visit(db, visit, body, actor)
    except ValidationError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc
    return visit_to_out(visit)


@router.post("/api/visits/{visit_id}/cancel", response_model=VisitOut)
def cancel_visit(
    visit_id: int,
    db: DBSession = Depends(deps.db_session),
    actor: User = Depends(_require_interviewer_or_admin),
) -> VisitOut:
    visit = deps.load_visit_for_user(visit_id, db, actor)
    try:
        visit = registration.cancel_visit(db, visit, actor)
    except IllegalTransition as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, str(exc)) from exc
    return visit_to_out(visit)


@router.post("/api/visits/{visit_id}/extend", response_model=VisitOut)
def extend_visit(
    visit_id: int,
    db: DBSession = Depends(deps.db_session),
    actor: User = Depends(_require_interviewer_or_admin),
) -> VisitOut:
    visit = deps.load_visit_for_user(visit_id, db, actor)
    try:
        visit = extend(db, visit, actor)
    except ExtensionError as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, str(exc)) from exc
    return visit_to_out(visit)


@router.get("/api/visits/{visit_id}/audit", response_model=list[AuditEventOut])
def get_audit(
    visit_id: int,
    db: DBSession = Depends(deps.db_session),
    admin: User = Depends(_require_admin),
) -> list[AuditEventOut]:
    visit = deps.load_visit_for_user(visit_id, db, admin)
    events = (
        db.execute(
            select(VisitAuditEvent)
            .where(VisitAuditEvent.visit_id == visit.id)
            .order_by(VisitAuditEvent.event_at.asc())
        )
        .scalars()
        .all()
    )
    out: list[AuditEventOut] = []
    for e in events:
        actor_user = db.get(User, e.actor_id) if e.actor_id else None
        out.append(
            AuditEventOut(
                id=e.id,
                visit_id=e.visit_id,
                event_type=e.event_type,
                from_state=e.from_state,
                to_state=e.to_state,
                actor_name=actor_user.full_name if actor_user else None,
                actor_role=e.actor_role,
                event_at=e.event_at.isoformat(),
                detail=e.detail,
            )
        )
    return out


@router.post("/api/visits/{visit_id}/purge", response_model=VisitOut)
def purge_visit(
    visit_id: int,
    body: PurgeRequest,
    db: DBSession = Depends(deps.db_session),
    admin: User = Depends(_require_admin),
) -> VisitOut:
    visit = deps.load_visit_for_user(visit_id, db, admin)
    try:
        visit = retention.early_purge(db, visit, admin, body.confirm_name)
    except retention.RetentionError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc
    return visit_to_out(visit)
