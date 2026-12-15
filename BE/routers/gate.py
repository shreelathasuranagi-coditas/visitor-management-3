"""The security gate: dashboard, check-in, check-out, overstay acknowledgement, photo (FR-2-FR-4, FR-7, FR-10.5)."""

from datetime import date as date_type

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import Response
from sqlalchemy.orm import Session as DBSession

import config
import deps
from models import Role, User, Visit
from schemas import (
    CheckInContextOut,
    CheckOutRequest,
    DashboardOut,
    DashboardStatsOut,
    VisitOut,
)
from services import check_in, check_out, dashboard, photos
from services.check_in import CheckInError
from services.check_out import CheckOutError
from services.serialize import visit_to_out

router = APIRouter()

_require_gate = deps.require_role(Role.SECURITY, Role.ADMIN)


@router.get("/api/gate/dashboard", response_model=DashboardOut)
def get_dashboard(
    date: date_type | None = Query(default=None),
    q: str | None = Query(default=None),
    db: DBSession = Depends(deps.db_session),
    user: User = Depends(deps.current_user),
) -> DashboardOut:
    result = dashboard.build_dashboard(db, user, date, q)
    return DashboardOut(
        date=result["date"].isoformat(),
        stats=DashboardStatsOut(**result["stats"]),
        expected=[visit_to_out(v) for v in result["expected"]],
        inside=[visit_to_out(v) for v in result["inside"]],
        completed=[visit_to_out(v) for v in result["completed"]],
    )


@router.get("/api/visits/{visit_id}/check-in-context", response_model=CheckInContextOut)
def get_check_in_context(
    visit_id: int,
    db: DBSession = Depends(deps.db_session),
    _: User = Depends(_require_gate),
) -> CheckInContextOut:
    visit = db.get(Visit, visit_id)
    if visit is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Visit not found.")

    window = check_in.check_in_window(visit)
    return CheckInContextOut(
        visit_id=visit.id,
        candidate_name=visit.candidate_name or "",
        position_applied_for=visit.position_applied_for or "",
        id_proof_type=visit.id_proof_type or "",
        id_proof_last4=visit.id_proof_last4 or "",
        interviewer_name=visit.interviewer.full_name if visit.interviewer else "",
        interview_location=visit.interview_location,
        scheduled_start_time=visit.scheduled_start_time.isoformat(),
        expected_end_time=visit.expected_end_time.isoformat(),
        state=visit.state,
        window_open=window.open,
        window_closed_reason=window.closed_reason,
        window_opens_at=window.opens_at,
        consent_notice=config.CONSENT_NOTICE,
    )


@router.post("/api/visits/{visit_id}/check-in", response_model=VisitOut)
async def confirm_check_in(
    visit_id: int,
    photo: UploadFile = File(...),
    consent_shown: bool = Form(...),
    db: DBSession = Depends(deps.db_session),
    actor: User = Depends(_require_gate),
) -> VisitOut:
    visit = db.get(Visit, visit_id)
    if visit is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Visit not found.")
    try:
        visit = await check_in.confirm_check_in(db, visit, actor, photo, consent_shown)
    except CheckInError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc
    return visit_to_out(visit)


@router.post("/api/visits/{visit_id}/check-out", response_model=VisitOut)
def confirm_check_out(
    visit_id: int,
    body: CheckOutRequest,
    db: DBSession = Depends(deps.db_session),
    actor: User = Depends(_require_gate),
) -> VisitOut:
    visit = db.get(Visit, visit_id)
    if visit is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Visit not found.")
    try:
        visit = check_out.check_out(db, visit, actor)
    except CheckOutError as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, str(exc)) from exc
    return visit_to_out(visit)


@router.post("/api/visits/{visit_id}/acknowledge-overstay", response_model=VisitOut)
def acknowledge_overstay(
    visit_id: int,
    db: DBSession = Depends(deps.db_session),
    actor: User = Depends(_require_gate),
) -> VisitOut:
    visit = db.get(Visit, visit_id)
    if visit is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Visit not found.")
    try:
        visit = check_out.acknowledge_overstay(db, visit, actor)
    except CheckOutError as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc
    return visit_to_out(visit)


@router.get("/api/visits/{visit_id}/photo")
def get_photo(
    visit_id: int,
    size: str = Query(default="thumb"),
    db: DBSession = Depends(deps.db_session),
    user: User = Depends(deps.current_user),
) -> Response:
    if size not in ("thumb", "full"):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "size must be 'thumb' or 'full'.")
    visit = deps.load_visit_for_user(visit_id, db, user)
    if visit.photo_ref is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No photo for this visit.")
    data = photos.read_photo(visit.photo_ref, size)
    if data is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Photo not found.")
    return Response(content=data, media_type="image/jpeg")
