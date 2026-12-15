"""The data model (requirement.md §7, plan/plan.md §3, T-1.3/T-1.4).

Replaces the placeholder `Visitor`. Four entities from §7, plus three
operational tables (`Session`, `JobRun`, `ExportLog`).

There is no field anywhere capable of holding a full ID number (BR-9) — only
`id_proof_last4`, a 4-character string.
"""

from datetime import date, datetime
from enum import StrEnum

from sqlalchemy import (
    Boolean,
    Date,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from db import Base, UTCDateTime
from domain.states import VisitState


class Role(StrEnum):
    INTERVIEWER = "INTERVIEWER"
    SECURITY = "SECURITY"
    ADMIN = "ADMIN"


class NotificationType(StrEnum):
    OVERDUE = "OVERDUE"
    FINAL_OVERSTAY = "FINAL_OVERSTAY"


class AuditEventType(StrEnum):
    REGISTRATION_CREATED = "REGISTRATION_CREATED"
    REGISTRATION_EDITED = "REGISTRATION_EDITED"
    REGISTRATION_CANCELLED = "REGISTRATION_CANCELLED"
    CHECKED_IN = "CHECKED_IN"
    EXTENSION_GRANTED = "EXTENSION_GRANTED"
    MARKED_OVERDUE = "MARKED_OVERDUE"
    MARKED_OVERSTAY = "MARKED_OVERSTAY"
    OVERSTAY_ACKNOWLEDGED = "OVERSTAY_ACKNOWLEDGED"
    CHECKED_OUT = "CHECKED_OUT"
    MARKED_NO_SHOW = "MARKED_NO_SHOW"
    RECORD_PURGED = "RECORD_PURGED"


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    full_name: Mapped[str] = mapped_column(String(200))
    email: Mapped[str] = mapped_column(String(254), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(300))
    role: Mapped[Role] = mapped_column(String(20))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime())


class Visit(Base):
    __tablename__ = "visits"
    __table_args__ = (
        Index("ix_visits_date_state", "interview_date", "state"),
        Index("ix_visits_interviewer_date", "interviewer_id", "interview_date"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)

    # Candidate detail — nulled at purge (FR-10.1, D-20).
    candidate_name: Mapped[str | None] = mapped_column(String(200))
    candidate_mobile: Mapped[str | None] = mapped_column(String(20))
    candidate_email: Mapped[str | None] = mapped_column(String(254))
    id_proof_type: Mapped[str | None] = mapped_column(String(30))
    id_proof_last4: Mapped[str | None] = mapped_column(String(4))
    position_applied_for: Mapped[str | None] = mapped_column(String(200))

    interview_date: Mapped[date] = mapped_column(Date)
    scheduled_start_time: Mapped[datetime] = mapped_column(UTCDateTime())
    expected_duration_minutes: Mapped[int] = mapped_column(Integer)
    expected_end_time: Mapped[datetime] = mapped_column(UTCDateTime())
    effective_end_time: Mapped[datetime] = mapped_column(UTCDateTime())
    interview_location: Mapped[str] = mapped_column(String(200))

    interviewer_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    interviewer: Mapped["User"] = relationship(foreign_keys=[interviewer_id])

    state: Mapped[VisitState] = mapped_column(String(20), default=VisitState.EXPECTED)
    extensions_used: Mapped[int] = mapped_column(Integer, default=0)

    actual_check_in_time: Mapped[datetime | None] = mapped_column(UTCDateTime())
    checked_in_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    checked_in_by: Mapped["User | None"] = relationship(foreign_keys=[checked_in_by_id])

    photo_ref: Mapped[str | None] = mapped_column(String(80))

    actual_check_out_time: Mapped[datetime | None] = mapped_column(UTCDateTime())
    checked_out_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    checked_out_by: Mapped["User | None"] = relationship(foreign_keys=[checked_out_by_id])

    overstay_flagged_at: Mapped[datetime | None] = mapped_column(UTCDateTime())
    overstay_acknowledged_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    overstay_acknowledged_by: Mapped["User | None"] = relationship(
        foreign_keys=[overstay_acknowledged_by_id]
    )
    overstay_acknowledged_at: Mapped[datetime | None] = mapped_column(UTCDateTime())

    is_purged: Mapped[bool] = mapped_column(Boolean, default=False)

    created_at: Mapped[datetime] = mapped_column(UTCDateTime())
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime())


class VisitAuditEvent(Base):
    __tablename__ = "visit_audit_events"

    id: Mapped[int] = mapped_column(primary_key=True)
    visit_id: Mapped[int] = mapped_column(ForeignKey("visits.id"), index=True)
    event_type: Mapped[AuditEventType] = mapped_column(String(30))
    from_state: Mapped[VisitState | None] = mapped_column(String(20))
    to_state: Mapped[VisitState | None] = mapped_column(String(20))
    # Null actor = a system job acted (plan §3).
    actor_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    # Snapshotted at the time, never resolved live (FR-9.4, users §4).
    actor_role: Mapped[Role | None] = mapped_column(String(20))
    event_at: Mapped[datetime] = mapped_column(UTCDateTime())
    detail: Mapped[str | None] = mapped_column(Text)


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(primary_key=True)
    recipient_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    visit_id: Mapped[int] = mapped_column(ForeignKey("visits.id"))
    type: Mapped[NotificationType] = mapped_column(String(20))
    message: Mapped[str] = mapped_column(Text)
    is_read: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime())
    read_at: Mapped[datetime | None] = mapped_column(UTCDateTime())


class Session(Base):
    """Server-side session: a token the HttpOnly cookie carries (§3.1)."""

    __tablename__ = "sessions"

    token: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime())
    last_activity_at: Mapped[datetime] = mapped_column(UTCDateTime())


class JobRun(Base):
    """Single-execution guard for the in-process scheduler (D-11)."""

    __tablename__ = "job_runs"

    job_name: Mapped[str] = mapped_column(String(50), primary_key=True)
    started_at: Mapped[datetime | None] = mapped_column(UTCDateTime())
    finished_at: Mapped[datetime | None] = mapped_column(UTCDateTime())
    last_success_at: Mapped[datetime | None] = mapped_column(UTCDateTime())


class ExportLog(Base):
    """Append-only record of every CSV export (D-19, S-3) — not the visit audit trail."""

    __tablename__ = "export_logs"

    id: Mapped[int] = mapped_column(primary_key=True)
    actor_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    exported_at: Mapped[datetime] = mapped_column(UTCDateTime())
    filters_json: Mapped[str] = mapped_column(Text)
    row_count: Mapped[int] = mapped_column(Integer)


class LoginFailure(Base):
    """Failed sign-in attempts, for throttling (§3.1). Pruned by age, not retention policy."""

    __tablename__ = "login_failures"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(254), index=True)
    attempted_at: Mapped[datetime] = mapped_column(UTCDateTime())
