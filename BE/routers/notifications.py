"""The interviewer's bell: in-app notifications only (FR-5.4, FR-5.5, D-4)."""

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session as DBSession

import clock
import deps
from models import User, Visit
from schemas import NotificationFeedOut, NotificationOut
from services import notifications

router = APIRouter()


@router.get("/api/notifications", response_model=NotificationFeedOut)
def list_notifications(
    db: DBSession = Depends(deps.db_session),
    user: User = Depends(deps.current_user),
) -> NotificationFeedOut:
    items = notifications.list_for_user(db, user)
    now = clock.now()

    out: list[NotificationOut] = []
    for n in items:
        visit = db.get(Visit, n.visit_id)
        if visit is None:
            continue
        minutes_overdue = max(0, round((now - visit.effective_end_time).total_seconds() / 60))
        out.append(
            NotificationOut(
                id=n.id,
                visit_id=n.visit_id,
                type=n.type,
                message=n.message,
                candidate_name=visit.candidate_name,
                scheduled_start_time=visit.scheduled_start_time.isoformat(),
                expected_end_time=visit.expected_end_time.isoformat(),
                effective_end_time=visit.effective_end_time.isoformat(),
                interview_location=visit.interview_location,
                minutes_overdue=minutes_overdue,
                extensions_used=visit.extensions_used,
                is_read=n.is_read,
                created_at=n.created_at.isoformat(),
            )
        )

    return NotificationFeedOut(unread_count=notifications.unread_count(db, user), items=out)


@router.post("/api/notifications/{notification_id}/read", status_code=status.HTTP_204_NO_CONTENT)
def mark_read(
    notification_id: int,
    db: DBSession = Depends(deps.db_session),
    user: User = Depends(deps.current_user),
) -> None:
    notifications.mark_read(db, notification_id, user)
    db.commit()


@router.post("/api/notifications/read-all", status_code=status.HTTP_204_NO_CONTENT)
def mark_all_read(
    db: DBSession = Depends(deps.db_session),
    user: User = Depends(deps.current_user),
) -> None:
    notifications.mark_all_read(db, user)
    db.commit()
