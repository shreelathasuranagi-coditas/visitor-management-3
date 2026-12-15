"""Pydantic request/response models — the wire shapes FE/src/lib/types.ts expects.

Field names here are the contract; they are not renamed to match Python
convention where the frontend already fixes a name (e.g. `candidate_name`).
"""

from datetime import date, datetime

from pydantic import BaseModel, ConfigDict

from models import AuditEventType, NotificationType, Role
from domain.states import VisitState

ID_PROOF_TYPES = ["Aadhaar", "PAN", "Passport", "Driving Licence", "Voter ID", "Other"]


# ------------------------------------------------------------------- auth ---

class SignInRequest(BaseModel):
    email: str
    password: str


class CurrentUserOut(BaseModel):
    id: int
    full_name: str
    email: str
    role: Role


class AppConfigOut(BaseModel):
    site_timezone: str
    consent_notice: str
    grace_minutes: int
    extension_minutes: int
    max_extensions: int
    poll_interval_seconds: int
    end_of_day_label: str


# ------------------------------------------------------------------ users ---

class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    full_name: str
    email: str
    role: Role
    is_active: bool
    created_at: datetime


class UserCreateRequest(BaseModel):
    full_name: str
    email: str
    role: Role
    password: str


class UserPatchRequest(BaseModel):
    full_name: str | None = None
    email: str | None = None
    role: Role | None = None


class SetPasswordRequest(BaseModel):
    password: str


# ----------------------------------------------------------------- visits ---

class VisitWriteRequest(BaseModel):
    candidate_name: str
    candidate_mobile: str
    candidate_email: str
    id_proof_type: str
    id_proof_last4: str
    position_applied_for: str
    interview_date: date
    # "HH:MM", as the <input type=time> sends it — combined server-side with
    # interview_date in site-local time (never accepted as a full datetime).
    scheduled_start_time: str
    expected_duration_minutes: int
    interview_location: str
    interviewer_id: int | None = None


class VisitPatchRequest(BaseModel):
    candidate_name: str | None = None
    candidate_mobile: str | None = None
    candidate_email: str | None = None
    id_proof_type: str | None = None
    id_proof_last4: str | None = None
    position_applied_for: str | None = None
    interview_date: date | None = None
    scheduled_start_time: str | None = None
    expected_duration_minutes: int | None = None
    interview_location: str | None = None
    interviewer_id: int | None = None


class VisitOut(BaseModel):
    id: int
    candidate_name: str | None
    candidate_mobile: str | None
    candidate_email: str | None
    id_proof_type: str | None
    id_proof_last4: str | None
    position_applied_for: str | None
    interview_date: str
    scheduled_start_time: str
    expected_duration_minutes: int
    expected_end_time: str
    effective_end_time: str
    interview_location: str
    interviewer_id: int
    interviewer_name: str
    state: VisitState
    extensions_used: int
    actual_check_in_time: str | None
    checked_in_by_name: str | None
    photo_ref: str | None
    has_photo: bool
    actual_check_out_time: str | None
    checked_out_by_name: str | None
    overstay_flagged_at: str | None
    overstay_acknowledged_by_name: str | None
    overstay_acknowledged_at: str | None
    is_purged: bool
    created_at: str


class DuplicateMatchOut(BaseModel):
    visit_id: int
    candidate_name: str
    interview_date: str
    scheduled_start_time: str
    interview_location: str
    matched_on: str


class DuplicateCheckResponse(BaseModel):
    matches: list[DuplicateMatchOut]


class PagedVisits(BaseModel):
    items: list[VisitOut]
    total: int
    page: int
    page_size: int


class PurgeRequest(BaseModel):
    confirm_name: str


# ------------------------------------------------------------------- gate ---

class DashboardStatsOut(BaseModel):
    inside: int
    expected: int
    overstays: int


class DashboardOut(BaseModel):
    date: str
    stats: DashboardStatsOut
    expected: list[VisitOut]
    inside: list[VisitOut]
    completed: list[VisitOut]


class CheckInContextOut(BaseModel):
    visit_id: int
    candidate_name: str
    position_applied_for: str
    id_proof_type: str
    id_proof_last4: str
    interviewer_name: str
    interview_location: str
    scheduled_start_time: str
    expected_end_time: str
    state: VisitState
    window_open: bool
    window_closed_reason: str | None
    window_opens_at: str | None
    consent_notice: str


class CheckOutRequest(BaseModel):
    confirm: bool = True


# ------------------------------------------------------------ notifications ---

class NotificationOut(BaseModel):
    id: int
    visit_id: int
    type: NotificationType
    message: str
    candidate_name: str | None
    scheduled_start_time: str
    expected_end_time: str
    effective_end_time: str
    interview_location: str
    minutes_overdue: int
    extensions_used: int
    is_read: bool
    created_at: str


class NotificationFeedOut(BaseModel):
    unread_count: int
    items: list[NotificationOut]


# ----------------------------------------------------------------- audit ---

class AuditEventOut(BaseModel):
    id: int
    visit_id: int
    event_type: AuditEventType
    from_state: VisitState | None
    to_state: VisitState | None
    actor_name: str | None
    actor_role: Role | None
    event_at: str
    detail: str | None


# -------------------------------------------------------------- retention ---

class RetentionSummaryOut(BaseModel):
    purged_count: int
    next_run_at: str
    eligible_count: int
