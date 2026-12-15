"""In-app notifications only (FR-5.4, FR-5.5, D-4, B7, T-7.3-T-7.7)."""

from sqlalchemy import select, update
from sqlalchemy.orm import Session as DBSession

import clock
from models import Notification, NotificationType, User, Visit


def _message_for(visit: Visit, notif_type: NotificationType) -> str:
    name = visit.candidate_name or "The candidate"
    if notif_type == NotificationType.FINAL_OVERSTAY:
        return (
            f"{name} has used both extensions and is still on premises. "
            "Security has been alerted."
        )
    return f"{name} is still on premises past the scheduled end time."


def raise_overdue(db: DBSession, visit: Visit) -> Notification:
    notif = Notification(
        recipient_id=visit.interviewer_id,
        visit_id=visit.id,
        type=NotificationType.OVERDUE,
        message=_message_for(visit, NotificationType.OVERDUE),
        is_read=False,
        created_at=clock.now(),
    )
    db.add(notif)
    db.flush()
    return notif


def raise_final_overstay(db: DBSession, visit: Visit) -> Notification:
    notif = Notification(
        recipient_id=visit.interviewer_id,
        visit_id=visit.id,
        type=NotificationType.FINAL_OVERSTAY,
        message=_message_for(visit, NotificationType.FINAL_OVERSTAY),
        is_read=False,
        created_at=clock.now(),
    )
    db.add(notif)
    db.flush()
    return notif


def mark_all_read_for_visit(db: DBSession, visit_id: int) -> None:
    """Checking out (or an OVERSTAY resolving) clears the bell for that visit (FR-5.4, T-6.5)."""
    now = clock.now()
    db.execute(
        update(Notification)
        .where(Notification.visit_id == visit_id, Notification.is_read.is_(False))
        .values(is_read=True, read_at=now)
    )
    db.flush()


def mark_read(db: DBSession, notification_id: int, user: User) -> None:
    notif = db.get(Notification, notification_id)
    if notif is None or notif.recipient_id != user.id:
        return
    notif.is_read = True
    notif.read_at = clock.now()
    db.flush()


def mark_all_read(db: DBSession, user: User) -> None:
    now = clock.now()
    db.execute(
        update(Notification)
        .where(Notification.recipient_id == user.id, Notification.is_read.is_(False))
        .values(is_read=True, read_at=now)
    )
    db.flush()


def list_for_user(db: DBSession, user: User) -> list[Notification]:
    return (
        db.execute(
            select(Notification)
            .where(Notification.recipient_id == user.id)
            .order_by(Notification.created_at.desc())
        )
        .scalars()
        .all()
    )


def unread_count(db: DBSession, user: User) -> int:
    return len(
        db.execute(
            select(Notification).where(
                Notification.recipient_id == user.id, Notification.is_read.is_(False)
            )
        )
        .scalars()
        .all()
    )
