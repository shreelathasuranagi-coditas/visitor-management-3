/**
 * The shapes the API serves, per `plan/00-foundations.md` §4 (data model) and the per-feature plans in `plan/` (API surface).
 *
 * These are the contract. Nothing here is mocked: the backend is built against
 * the same plan, and `lib/api.ts` is the only thing that speaks to it.
 *
 * Note what is deliberately absent: there is no full ID number field anywhere
 * in this file, because no such field exists in the system (BR-9, FR-10.4).
 */

export type Role = 'INTERVIEWER' | 'SECURITY' | 'ADMIN'

/** The eight states of requirement.md §4.1. */
export type VisitState =
  | 'EXPECTED'
  | 'CHECKED_IN'
  | 'EXTENDED'
  | 'OVERDUE'
  | 'OVERSTAY'
  | 'CHECKED_OUT'
  | 'NO_SHOW'
  | 'CANCELLED'

/** On premises — the Inside group (FR-2.1). */
export const ON_PREMISES_STATES: readonly VisitState[] = [
  'CHECKED_IN',
  'OVERDUE',
  'EXTENDED',
  'OVERSTAY',
]

/** Terminal — the Completed group. Nothing moves out of these (§4.2). */
export const TERMINAL_STATES: readonly VisitState[] = [
  'CHECKED_OUT',
  'CANCELLED',
  'NO_SHOW',
]

export const ID_PROOF_TYPES = [
  'Aadhaar',
  'PAN',
  'Passport',
  'Driving Licence',
  'Voter ID',
  'Other',
] as const

export type IdProofType = (typeof ID_PROOF_TYPES)[number]

export interface User {
  id: number
  full_name: string
  email: string
  role: Role
  is_active: boolean
  created_at: string
}

/** `GET /api/auth/me` — the minimum the shell needs. */
export interface CurrentUser {
  id: number
  full_name: string
  email: string
  role: Role
}

/**
 * `GET /api/config` — every tunable the UI renders rather than hard-codes.
 * The consent notice in particular is configuration (D-13): revising the
 * wording must never require a code change.
 */
export interface AppConfig {
  site_timezone: string
  consent_notice: string
  grace_minutes: number
  extension_minutes: number
  max_extensions: number
  poll_interval_seconds: number
  end_of_day_label: string
}

/** A visit as the log, dashboard and drawer all receive it. */
export interface Visit {
  id: number
  /** Null once purged — a purge, not missing data (FR-10.2). */
  candidate_name: string | null
  candidate_mobile: string | null
  candidate_email: string | null
  id_proof_type: IdProofType | null
  /** Four characters at most. There is no full-number counterpart. */
  id_proof_last4: string | null
  position_applied_for: string | null
  interview_date: string
  scheduled_start_time: string
  expected_duration_minutes: number
  expected_end_time: string
  /** Moves with every granted extension; the countdown reads against this. */
  effective_end_time: string
  interview_location: string
  interviewer_id: number
  interviewer_name: string
  state: VisitState
  extensions_used: number
  actual_check_in_time: string | null
  checked_in_by_name: string | null
  /** Opaque — never a URL. Photos come from the authorised photo route only. */
  photo_ref: string | null
  has_photo: boolean
  actual_check_out_time: string | null
  checked_out_by_name: string | null
  overstay_flagged_at: string | null
  overstay_acknowledged_by_name: string | null
  overstay_acknowledged_at: string | null
  is_purged: boolean
  created_at: string
}

export interface DashboardStats {
  inside: number
  expected: number
  overstays: number
}

/**
 * Grouping, ordering and pinning are all computed server-side so every client
 * agrees (plan §5, FR-2.1, FR-2.3, FR-2.4). The UI renders what it is given.
 */
export interface Dashboard {
  date: string
  stats: DashboardStats
  expected: Visit[]
  inside: Visit[]
  completed: Visit[]
}

/** `GET /api/visits/{id}/check-in-context` — FR-3.2, FR-3.7, FR-10.3. */
export interface CheckInContext {
  visit_id: number
  candidate_name: string
  position_applied_for: string
  id_proof_type: IdProofType
  id_proof_last4: string
  interviewer_name: string
  interview_location: string
  scheduled_start_time: string
  expected_end_time: string
  state: VisitState
  /** Re-checked at confirmation too — this is only the screen-entry answer. */
  window_open: boolean
  /** Why it is shut, in words the guard can act on. Null when open. */
  window_closed_reason: string | null
  /** When it opens, so the message can name the time (AC-4). */
  window_opens_at: string | null
  consent_notice: string
}

export type NotificationType = 'OVERDUE' | 'FINAL_OVERSTAY'

export interface AppNotification {
  id: number
  visit_id: number
  type: NotificationType
  message: string
  candidate_name: string | null
  scheduled_start_time: string
  expected_end_time: string
  effective_end_time: string
  interview_location: string
  minutes_overdue: number
  extensions_used: number
  is_read: boolean
  created_at: string
}

export interface NotificationFeed {
  unread_count: number
  items: AppNotification[]
}

/** The eleven audited event types of FR-9.3, and no twelfth. */
export type AuditEventType =
  | 'REGISTRATION_CREATED'
  | 'REGISTRATION_EDITED'
  | 'REGISTRATION_CANCELLED'
  | 'CHECKED_IN'
  | 'EXTENSION_GRANTED'
  | 'MARKED_OVERDUE'
  | 'MARKED_OVERSTAY'
  | 'OVERSTAY_ACKNOWLEDGED'
  | 'CHECKED_OUT'
  | 'MARKED_NO_SHOW'
  | 'RECORD_PURGED'

export interface AuditEvent {
  id: number
  visit_id: number
  event_type: AuditEventType
  from_state: VisitState | null
  to_state: VisitState | null
  /** Null means a system job acted — no human did (plan §3). */
  actor_name: string | null
  /** Snapshotted at the time, never resolved live (users §4, FR-9.4). */
  actor_role: Role | null
  event_at: string
  detail: string | null
}

export interface Paged<T> {
  items: T[]
  total: number
  page: number
  page_size: number
}

export interface VisitLogFilters {
  from?: string
  to?: string
  state?: VisitState[]
  interviewer_id?: number
  q?: string
  page?: number
  page_size?: number
}

export interface DuplicateMatch {
  visit_id: number
  candidate_name: string
  interview_date: string
  scheduled_start_time: string
  interview_location: string
  matched_on: 'mobile' | 'email'
}

export interface RetentionSummary {
  purged_count: number
  next_run_at: string
  eligible_count: number
}

/** The body `POST /api/visits` and `PATCH /api/visits/{id}` accept. */
export interface VisitWrite {
  candidate_name: string
  candidate_mobile: string
  candidate_email: string
  id_proof_type: IdProofType
  id_proof_last4: string
  position_applied_for: string
  interview_date: string
  scheduled_start_time: string
  expected_duration_minutes: number
  interview_location: string
  /** Admin only; the server fills it from the session for an interviewer. */
  interviewer_id?: number
}
