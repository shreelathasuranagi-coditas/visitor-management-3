# Task Breakdown — Visitor & Interview Candidate Tracking System

**Version:** 1.0
**Date:** 2026-12-15
**Status:** Ready to build — every task traces to a decided requirement
**Derived from:** `requirement.md` v1.1, the 17 module specifications in `specifications/`, the
Gatehouse design system in `design/`, and the per-feature build plans in `plan/`.

---

## How to use this document

- The build plans in `plan/` say **how** the system is shaped — `plan/00-foundations.md` holds the
  architecture, data model and the two invariants, and one plan per feature covers the rest.
  **This document says what to do, in what order, and when each item is done.** It expands those
  plans into checkable tasks; it does not restate the design decisions behind them.
- Every task carries a **Traces** column naming the requirement identifiers it satisfies
  (`FR-x`, `NFR-x`, `BR-x`, `AC-x`, `D-x`) and the owning module spec under `specifications/`.
  Nothing here exists without a requirement behind it.
- A task is **done** only when its *Done when* condition holds — not when the code is written.
- Section 10 is the coverage matrix: every FR, BR and AC mapped to the tasks that deliver it. Use
  it to confirm nothing has been dropped.

**Legend** — `[ ]` not started · `[~]` in progress · `[x]` done.

---

## 0. Status summary

| Phase | Scope | Tasks | Gate | Status |
|---|---|---|---|:--:|
| 1 | Foundations, auth, state machine, audit | T-1.1 … T-3.6 | Transition and audit tests green | [ ] |
| 2 | Registration, photo storage, check-in, check-out | T-4.1 … T-6.5 | Happy path works end to end over HTTP | [ ] |
| 3 | Overstay, extensions, notifications, scheduler, retention | T-7.1 … T-9.5 | Time-travel tests green | [ ] |
| 4 | Dashboard, visit log, audit read, export | T-10.1 … T-10.6 | Export and dashboard tests green | [ ] |
| 5 | Frontend foundation and component library | T-11.1 … T-12.3 | Styleguide renders in both themes and densities | [ ] |
| 6 | The eleven screens | T-13.1 … T-13.11 | Full walkthrough passes | [ ] |
| 7 | Test suite, verification, documentation | T-14.1 … T-16.4 | All 13 acceptance criteria demonstrated | [ ] |

---

# Phase 1 — Foundations

## 1. Configuration, clock and data model

> Spec: `specifications/visits/`, `specifications/audit-trail/` · Plan: §1, §3, B1

| # | Task | Traces | Done when |
|---|---|---|---|
| T-1.1 | [ ] Create `BE/config.py` holding every tunable as a named value: `SITE_TZ` (`Asia/Kolkata`), `END_OF_DAY` (`23:59:59` site-local), `GRACE_MINUTES=60`, `EXTENSION_MINUTES=15`, `MAX_EXTENSIONS=2`, `RETENTION_DAYS=90`, office/gate session timeouts (30 min / 12 h), photo type and size limits, `CONSENT_NOTICE`. | D-12, D-13, D-14, BR-3, BR-4, BR-10, §3.1 | Each value is read from one place; no literal duration appears in any service module. |
| T-1.2 | [ ] Create `BE/clock.py` exposing a single `now()`. No module calls `datetime.utcnow()` inline. | NFR-3.4, NFR-5.2 | A grep for `utcnow`/`datetime.now` outside `clock.py` returns nothing; tests can freeze and advance time. |
| T-1.3 | [ ] Replace the placeholder `Visitor` in `BE/models.py` with `User`, `Visit`, `VisitAuditEvent`, `Notification`. | §7, D-2, D-3 | Models match `requirement.md` §7 field-for-field; `Visit` carries no field capable of holding a full ID number (BR-9). |
| T-1.4 | [ ] Add the three operational tables: `Session`, `JobRun`, `ExportLog`. | D-11, D-19, §3.1 | `ExportLog` holds actor, server timestamp, filters and row count; `JobRun` is keyed by job name. |
| T-1.5 | [ ] Store all timestamps in UTC; add indexes `(interview_date, state)` and `(interviewer_id, interview_date)`. | NFR-5.2, NFR-2.1, NFR-2.5 | No naive local-time column exists; the dashboard query uses the index. |
| T-1.6 | [ ] Install the append-only triggers on `visit_audit_events` (`BEFORE UPDATE` / `BEFORE DELETE` → `RAISE(ABORT)`), created alongside `create_all()`. | FR-9.4, NFR-5.1, BR-11 | A direct SQL `UPDATE` or `DELETE` against an audit row is refused by the database, not only by the service layer. |
| T-1.7 | [ ] Write `BE/seed.py` — idempotent, creates the first Admin account plus optional demo accounts. | D-15, O-6 | Running it twice produces one Admin and no error. |
| T-1.8 | [ ] Add `argon2-cffi`, `Pillow`, `python-multipart`, `pytest`, `httpx` to `BE/requirements.txt`. | D-10 | A clean `pip install -r requirements.txt` succeeds and `/api/health` still responds. |

## 2. Authentication, authorisation and user management

> Spec: `specifications/auth/`, `specifications/users/` · Plan: B2

| # | Task | Traces | Done when |
|---|---|---|---|
| T-2.1 | [ ] `BE/security.py` — argon2 password hashing, minimum length and complexity enforced at set-time, never storing or logging a recoverable password. | §3.1, D-2 | A password below the policy is refused at creation; no plaintext appears in logs. |
| T-2.2 | [ ] Server-side sessions: create, validate, touch `last_activity_at`, invalidate on sign-out. Inactivity timeout resolved **per role** from config. | §3.1, D-12 | A Security session survives a simulated 6-hour idle; an Interviewer session does not. |
| T-2.3 | [ ] Failed-login throttling (progressive slow-down / temporary refusal per email + source). | §3.1 | Repeated failures are refused; the limit is configurable. |
| T-2.4 | [ ] Identical, non-revealing failure message for wrong password, unknown email and inactive account. | auth §4 | The three cases are indistinguishable from the response. |
| T-2.5 | [ ] `POST /api/auth/sign-in`, `POST /api/auth/sign-out`, `GET /api/auth/me`. HttpOnly, SameSite cookie. | §3.1, NFR-3.1, NFR-3.7 | All three roles sign in and out; sign-out invalidates immediately. |
| T-2.6 | [ ] `GET /api/config` serving `CONSENT_NOTICE`, site timezone, grace window, extension minutes, max extensions, poll interval. | FR-10.3, D-13 | Revising the consent wording needs no code change. |
| T-2.7 | [ ] `BE/deps.py` — `current_user`, `require_role(...)`, `load_visit_for_user(...)`. Ownership scoping is forced server-side and returns **404, not 403**, for another interviewer's visit. | NFR-3.2, NFR-3.3, FR-1.4, FR-9.1, AC-10 | An interviewer requesting another's visit by direct ID gets 404 on every route. |
| T-2.8 | [ ] Admin-only user routes: list/search, create, edit name and email, change role, set password, deactivate, activate. Self-deactivation refused. | §3, §3.1, users §4 | Every `/api/users` route refuses non-Admins; accounts are deactivated, never deleted. |
| T-2.9 | [ ] A role change affects future authorisation only — it never rewrites `actor_role` on past audit rows and never reassigns existing registrations. | FR-9.4, users §4 | Re-roling an interviewer leaves their `EXPECTED` visits and audit history untouched. |
| T-2.10 | [ ] Enforce the §3 capability matrix on every route: Security may not extend (BR-5); Interviewers may not check in or out (BR-6); export and audit reads are Admin only. | FR-6.6, BR-5, BR-6, FR-9.5, FR-9.6, NFR-3.2 | Each forbidden combination is refused server-side with no side effect. |
| T-2.11 | [ ] Apply the common web-vulnerability defences: HTTPS-only serving, CSRF protection, input escaping, and IDOR closed by re-authorising every identifier in a request. | NFR-3.1, NFR-3.7 | Possession of an identifier grants nothing without authorisation. |

## 3. The visit state machine and audit trail *(do not rush this)*

> Spec: `specifications/visits/`, `specifications/audit-trail/` · Plan: §4, B3

| # | Task | Traces | Done when |
|---|---|---|---|
| T-3.1 | [ ] `domain/states.py` — the eight-state enum, the on-premises group (`CHECKED_IN`, `OVERDUE`, `EXTENDED`, `OVERSTAY`) and the terminal set (`CHECKED_OUT`, `CANCELLED`, `NO_SHOW`). | §4.1, §4.2, visits §4.3 | The three groupings are defined once and imported everywhere. |
| T-3.2 | [ ] `domain/transitions.py::apply_transition(...)` as the **only** writer of `Visit.state`. Validates, in order: visit exists → actor may act → move is legal from current state → transition-specific precondition holds. | §4.2, visits §4.6, NFR-3.2 | No service module assigns `visit.state` directly anywhere in the codebase. |
| T-3.3 | [ ] Terminal states are terminal for every role including Admin; a checked-out visit can never be reopened. | §4.2 rules, visits §4.3 | Every attempted move out of a terminal state is refused. |
| T-3.4 | [ ] A rejected transition has **zero side effects** — no state change, no timestamp, no notification, no audit row. | visits §4.6 | A refused request leaves the row and the audit table byte-identical. |
| T-3.5 | [ ] Concurrency guard: re-read the row under `BEGIN IMMEDIATE` so two simultaneous requests cannot both succeed — exactly one wins, the other is rejected as illegal from the resulting state. | visits §4.6, NFR-3.5 | A simultaneous check-out and scheduled `→ OVERSTAY` yields one legal outcome. |
| T-3.6 | [ ] `domain/audit.py::append_event()` as the only insert path for `VisitAuditEvent`, snapshotting `actor_role` and allowing a null actor for system jobs. Exactly one event per accepted transition, carrying event type, server timestamp, actor, actor role and before/after state. | FR-9.3, NFR-5.1, BR-11 | All eleven event types are emitted from their owning modules and no twelfth type exists. |

---

# Phase 2 — Registration and the gate

## 4. Candidate registration

> Spec: `specifications/registration/` · Plan: B4

| # | Task | Traces | Done when |
|---|---|---|---|
| T-4.1 | [ ] `POST /api/visits` capturing the full FR-1.1 field set. Interviewer auto-filled from the signed-in user; Admin may select another interviewer. | FR-1.1, D-3, §3 | All eleven fields are required; the ID proof dropdown holds exactly the six listed types. |
| T-4.2 | [ ] Server-side validation: interview date today-or-future (past rejected); mobile normalised to digits with an optional leading `+`, 10–15 digits after normalisation; email single `@`, non-empty local part, dotted domain with a 2+ character final label, ≤254 characters, stored lower-cased and not domain-restricted. | FR-1.1, D-17, S-1 | Each boundary case is covered by a test; normalised values are what get stored. |
| T-4.3 | [ ] Create in state `EXPECTED`, deriving `expected_end_time = scheduled_start_time + expected_duration` server-side and initialising `effective_end_time` to the same value. Neither is accepted from the client. | FR-1.2, visits §4.5, NFR-3.4 | A client-supplied end time is ignored. |
| T-4.4 | [ ] Capture only the last 4 ID digits — no field, input or import path anywhere can hold a full ID number. | FR-10.4, BR-9, D-3 | A codebase search finds no full-ID field in model, schema, form or export. |
| T-4.5 | [ ] `GET /api/visits/duplicate-check` — warns when the same mobile or email has an active registration on the same date. Advisory only; it never blocks submission. | FR-1.5 | The interviewer can confirm through the warning and the visit is created. |
| T-4.6 | [ ] `PATCH /api/visits/{id}` and `POST /api/visits/{id}/cancel` — permitted **only** while `EXPECTED`, for the owning interviewer or an Admin. Editing start time or duration recomputes `expected_end_time` and resets `effective_end_time`. | FR-1.3, §4.2 | Both are refused server-side for every role once the visit leaves `EXPECTED` (BR-8). |
| T-4.7 | [ ] Emit `registration created`, `registration edited` (recording which fields changed) and `registration cancelled` audit events. | FR-9.3, FR-1.3 | Prior values remain reconstructable from the trail after an edit. |
| T-4.8 | [ ] Scope registration reads: an interviewer sees only their own; Admin sees all. | FR-1.4, NFR-3.3 | Enforced by `load_visit_for_user`, not by filtering in the UI. |

## 5. Photo storage and check-in

> Spec: `specifications/photo-storage/`, `specifications/check-in/` · Plan: B5

| # | Task | Traces | Done when |
|---|---|---|---|
| T-5.1 | [ ] `services/photos.py` — validate type (JPEG/PNG) and size (≤5 MB) **server-side**, strip all EXIF by re-encoding through Pillow, write to `BE/photo_store/<uuid>.jpg`, return an opaque reference. | NFR-3.6, FR-3.5, photo-storage §4 | A photo with EXIF loses it; an oversized or wrong-type image is refused with a clear message. |
| T-5.2 | [ ] Generate a thumbnail for dashboard rows, destroyed alongside the full image at purge. | FR-2.2, FR-10.1 | No derived copy survives a purge. |
| T-5.3 | [ ] `GET /api/visits/{id}/photo?size=thumb\|full` — authorises per request and streams bytes. The store is **never** statically mounted and the reference is never a URL. | FR-10.5, NFR-3.3, NFR-3.7, AC-10 | Possession of a reference alone retrieves nothing; another interviewer's photo request is denied. |
| T-5.4 | [ ] `GET /api/visits/{id}/check-in-context` — returns the verification fields (name, ID proof type and last 4, interviewer, location), the consent notice text, and whether the window is open with the reason if not. | FR-3.2, FR-10.3 | Only the last 4 ID digits are ever returned. |
| T-5.5 | [ ] `POST /api/visits/{id}/check-in` enforcing, **in order**: state is `EXPECTED`; grace window open; `consent_shown` true; photograph present. The window is re-checked at the moment of confirmation, not only on screen entry. | FR-3.6, FR-3.7, FR-3.8, BR-1, BR-2, BR-3, AC-2, AC-4 | A check-in that becomes invalid mid-flow is still rejected; an attempt at exactly −60 minutes is allowed. |
| T-5.6 | [ ] On valid confirmation, one atomic action: store the photo, set `CHECKED_IN`, record `actual_check_in_time` from server time, record `checked_in_by`, append the `checked in` audit event. | FR-3.5, AC-3, NFR-3.4, FR-9.3 | Partial failure leaves the visit `EXPECTED` with no orphaned image. |
| T-5.7 | [ ] No upload path exists anywhere — not hidden, not disabled, not server-accepted. A request carrying an image that did not come from live capture is refused. | FR-3.3, BR-2, photo-storage §4 | There is no `<input type="file">` in the codebase and no server route accepting one. |
| T-5.8 | [ ] Registration details become read-only once the visit leaves `EXPECTED`. | BR-8, FR-1.3 | Refused server-side for Admin too. |

## 6. Check-out

> Spec: `specifications/check-out/` · Plan: B6

| # | Task | Traces | Done when |
|---|---|---|---|
| T-6.1 | [ ] `POST /api/visits/{id}/check-out` permitted from `CHECKED_IN`, `OVERDUE`, `EXTENDED` and `OVERSTAY`, and from no other state. | FR-4.1, FR-4.4, §4.2 | `EXPECTED`, `CANCELLED`, `NO_SHOW` and `CHECKED_OUT` are each refused with a clear message. |
| T-6.2 | [ ] Require an explicit confirmation step that names the candidate, to prevent accidental taps at the gate. | FR-4.2, NFR-4.5 | Dismissing the confirmation leaves the visit untouched. |
| T-6.3 | [ ] Record `actual_check_out_time` (server time), `checked_out_by`, set `CHECKED_OUT`, append the `checked out` audit event. | FR-4.3, NFR-3.4, FR-9.3 | No client-supplied timestamp is accepted. |
| T-6.4 | [ ] Checking out an `OVERSTAY` visit clears the red alert, closes the escalation, and records the resolution in the audit `detail`. | FR-4.5, FR-7.3, BR-7, AC-9 | The red alert disappears from the dashboard only via this path. |
| T-6.5 | [ ] Check-out marks any outstanding notification for that visit read, including a `FINAL_OVERSTAY`. | FR-5.4, notifications §4 | The interviewer's bell clears for that visit. |

---

# Phase 3 — Time, escalation and retention

## 7. Overstay, extensions and notifications

> Spec: `specifications/overstay/`, `specifications/extensions/`, `specifications/notifications/` · Plan: B7

| # | Task | Traces | Done when |
|---|---|---|---|
| T-7.1 | [ ] `services/overstay.py::evaluate(visits)` — re-reads `effective_end_time` (never caches it) for every on-premises visit and branches solely on `extensions_used`: `< 2` → `OVERDUE`; `== 2` → `OVERSTAY` with `overstay_flagged_at` set. | FR-5.1, FR-5.2, FR-7.1, overstay §4 | Visits in `EXPECTED`, terminal states and already-`OVERSTAY` are out of scope. |
| T-7.2 | [ ] Make evaluation **idempotent**: a visit already `OVERDUE` for the same end time is not re-flagged and raises no second notification. | FR-5.2, FR-9.3, scheduler §4.4 | Re-running the sweep writes no duplicate audit event. |
| T-7.3 | [ ] Raise an `OVERDUE` notification to the registering interviewer on `→ OVERDUE`, carrying candidate name, scheduled times, how long overdue, extensions used, and the available actions. | FR-5.2, FR-5.3 | Times render in local site time. |
| T-7.4 | [ ] Raise a `FINAL_OVERSTAY` notification on `→ OVERSTAY` stating that no extensions remain and security has been alerted. It carries no extend action. | FR-7.2, notifications §4 | The notification type enumeration is exactly these two. |
| T-7.5 | [ ] Notifications are **in-app only** — no email, SMS or chat channel is implemented or configured. | FR-5.5, D-4, §2.2 | No outbound messaging dependency exists in `BE/requirements.txt`. |
| T-7.6 | [ ] `GET /api/notifications`, `POST /api/notifications/{id}/read`, `POST /api/notifications/read-all`. Unread notifications are stored server-side against the recipient and survive logout and re-login. | FR-5.4 | Signing out and back in still shows the unread badge. |
| T-7.7 | [ ] No notification is created for a no-show, registration, check-in, cancellation, extension grant, check-out or purge. | FR-8.2, notifications §4 | The no-show job creates zero `Notification` rows. |
| T-7.8 | [ ] `POST /api/visits/{id}/extend` — no request body: the 15-minute increment is fixed server-side and is not a parameter. Permitted from `OVERDUE` only, by the registering interviewer or an Admin; Security is always refused. | FR-6.1, FR-6.2, FR-6.6, BR-4, BR-5 | No request value can change the increment. |
| T-7.9 | [ ] Each extension adds exactly 15 minutes to the **current** effective end time, increments `extensions_used`, and moves the visit to `EXTENDED`, clearing the prompting notification. | FR-6.2, FR-6.5, AC-6 | A second extension yields `expected_end_time + 30 minutes` exactly. |
| T-7.10 | [ ] Enforce the cap of two **server-side**, under the same row lock, so concurrent requests cannot push the count past 2. A third attempt is refused even if a stale interface still offers it. | FR-6.3, FR-6.4, NFR-3.5, BR-4, AC-7 | Two simultaneous extend requests on a visit at 1 produce one success and one refusal. |
| T-7.11 | [ ] Extension is permanently disabled once the visit is `OVERSTAY`, and unavailable for not-yet-overdue and terminal visits. | FR-7.2, extensions §4 | Refused server-side, not merely hidden. |
| T-7.12 | [ ] `POST /api/visits/{id}/acknowledge-overstay` records `overstay_acknowledged_by` and writes an `overstay acknowledged` event — and does **not** clear the alert, change the state or unpin the row. | FR-7.4, FR-7.3, BR-7 | There is no dismiss, snooze or manual-clear path for any role. |
| T-7.13 | [ ] Emit `extension granted`, `marked overdue`, `marked overstay` and `overstay acknowledged` audit events with timestamp, acting user (or system) and role. | FR-6.7, FR-9.3 | The extension history of a visit is reconstructable from the trail alone. |

## 8. Scheduler

> Spec: `specifications/scheduler/`, `specifications/no-show/` · Plan: B8

| # | Task | Traces | Done when |
|---|---|---|---|
| T-8.1 | [ ] `jobs/scheduler.py` — an in-process asyncio loop started from the FastAPI `lifespan`. | D-11, O-2 | Starting the app starts the jobs; no separate deployment unit. |
| T-8.2 | [ ] Overstay sweep every **20 seconds**, handing `overstay.evaluate()` all on-premises visits. The cadence leaves margin inside the 1-minute detection bound for the run's own duration. | NFR-2.3, AC-5, scheduler §4.1 | Detection fires within one minute of the effective end time elapsing. |
| T-8.3 | [ ] No-show job every 5 minutes, acting only past `END_OF_DAY`, selecting on "still `EXPECTED` on a **past** date" so a missed run is self-healing. | FR-8.1, D-14, no-show §4 | A visit left `EXPECTED` on a past date is caught by the next run whenever it happens. |
| T-8.4 | [ ] `EXPECTED → NO_SHOW` writes a `marked no-show` audit event with the system as actor, and raises no notification to anyone. | FR-8.1, FR-8.2, FR-9.3, AC-11 | Zero `Notification` rows are created by the sweep. |
| T-8.5 | [ ] Purge job daily at **03:00 site-local**, outside gate hours. | FR-10.1, NFR-4.1, scheduler §4.3 | It does not compete with interactive gate load. |
| T-8.6 | [ ] Single-execution guard: each job acquires its `JobRun` row first; a job already running is skipped. | scheduler §4.4, D-11 | Two overlapping runs cannot both act on the same visit. |
| T-8.7 | [ ] An exception in any job is logged and swallowed — a failing job never blocks the gate. Every job re-derives its work set from current record state rather than from a queue. | NFR-4.1, scheduler §4.4 | A deliberately failing job leaves check-in and check-out working. |
| T-8.8 | [ ] The check-in grace window and the no-show trigger both read the single `END_OF_DAY` config value — they can never disagree. | FR-3.7, FR-8.1, BR-3, D-14 | One value, two readers, verified by test. |

## 9. Data retention and privacy

> Spec: `specifications/data-retention/` · Plan: B9

| # | Task | Traces | Done when |
|---|---|---|---|
| T-9.1 | [ ] `services/retention.py::purge(visit, actor)` — null `candidate_name`, `candidate_mobile`, `candidate_email`, `id_proof_type`, `id_proof_last4`, `position_applied_for`; delete the image and its thumbnail; clear `photo_ref`; set `is_purged`. | FR-10.1, BR-10, D-20, S-4 | No dangling photo reference remains and the files are gone from disk. |
| T-9.2 | [ ] Retain the anonymised record indefinitely: visit ID, date, scheduled and actual times, extensions used, final state, interviewer and location — plus `checked_in_by`, `checked_out_by`, `overstay_acknowledged_by` and `created_at` (staff and operational data, not candidate data). | FR-10.2, D-20 | AC-13 passes: the timing record survives intact and the candidate is non-identifiable. |
| T-9.3 | [ ] Eligibility is by **interview date ≤ today − 90 days**, regardless of final state — `NO_SHOW` and `CANCELLED` visits carry personal data too. Already-purged visits are skipped so a re-run writes no second event. | FR-10.1, data-retention §4 | Re-running the purge is harmless and silent. |
| T-9.4 | [ ] Write a `record purged` audit event carrying **no destroyed data** — it references the visit and the acting party only. | FR-10.6, FR-9.3, FR-10.2 | The audit row cannot be used to reconstruct the purged candidate. |
| T-9.5 | [ ] `POST /api/visits/{id}/purge` — Admin-only early purge for a data-deletion request, requiring `confirm_name` to match the candidate name exactly. Same function, same field removal; only the timing differs. | FR-10.7, NFR-4.5 | A mismatched confirmation name refuses the purge. |

---

# Phase 4 — Read surfaces

## 10. Dashboard, visit log, audit view and export

> Spec: `specifications/security-dashboard/`, `specifications/visit-log/`, `specifications/audit-trail/`, `specifications/export/` · Plan: B10

| # | Task | Traces | Done when |
|---|---|---|---|
| T-10.1 | [ ] `GET /api/gate/dashboard` grouping today's visits **server-side** into Expected (`EXPECTED`), Inside (`CHECKED_IN`, `OVERDUE`, `EXTENDED`, `OVERSTAY`) and Completed (`CHECKED_OUT`, `CANCELLED`, `NO_SHOW`), so every client agrees. | FR-2.1, FR-2.3, security-dashboard §4.1 | Every state maps to exactly one group and a transition moves the row with no guard action. |
| T-10.2 | [ ] Ordering: `OVERSTAY` pinned above all other Inside rows; then `OVERDUE`/`EXTENDED` by descending overdue time; then `CHECKED_IN` by ascending effective end time. Expected ascends by scheduled start; Completed is most recent first. | FR-2.4, FR-2.1, security-dashboard §4.2 | The next visit to become overdue sits nearest the top of the unpinned block. |
| T-10.3 | [ ] Row payload: candidate name, photo thumbnail (once captured, absent for `EXPECTED` and purged), interviewer, location, scheduled start, expected end, current state, and time remaining or overdue counted against the **effective** end time. | FR-2.2, FR-5.1 | Time remaining already reflects granted extensions. |
| T-10.4 | [ ] Dashboard search by candidate name or mobile, scoped to today and to the caller's permitted set. It narrows the three groups rather than flattening them. | FR-2.5, security-dashboard §4.5 | Grouping and pinning stay meaningful under search. |
| T-10.5 | [ ] `GET /api/visits` visit log — filters by date range, state and interviewer combine conjunctively, with search by candidate name or mobile composing on top. The interviewer scope is forced server-side and no filter can widen it. Columns per FR-9.2, with total time on premises derived and left **empty** where either timestamp is absent. | FR-9.1, FR-9.2, NFR-3.3, visit-log §4 | Purged rows remain reachable by date/state/interviewer and render as anonymised, not as missing data. |
| T-10.6 | [ ] `GET /api/visits/{id}/audit` — Admin only, chronological oldest-first, each event showing type, local-site-time timestamp, acting user and role, and before/after state. No update or delete path exists at any layer. | FR-9.3, FR-9.6, FR-9.4, BR-11 | An Admin attempting to modify an entry by any route is refused. |
| T-10.7 | [ ] `GET /api/export/visits.csv` — Admin only, serialising **exactly** the active filtered and searched set in the log's order, streamed as `text/csv`, times in local site time, header-only when nothing matches. | FR-9.5, AC-12, export §4.1, §4.2 | The export never silently widens to all visits nor narrows to the visible page. |
| T-10.8 | [ ] Exactly the **14 columns** of `specifications/export/spec.md` §5.1. No photographs, no photo reference, no link or path to imagery, no ID proof digits, and no candidate mobile or email. | FR-9.5, D-18, S-2, export §4.3 | A column-count assertion and a content assertion both pass. |
| T-10.9 | [ ] Purged visits are **included** when the filters select them, with identifying columns blank — a blank name is a purge, not an error. The export never un-purges, infers identity, or triggers a purge of its own. | FR-10.2, export §4.4, AC-13 | An export spanning the 90-day boundary mixes identified and anonymised rows correctly. |
| T-10.10 | [ ] Every export writes one `ExportLog` row — acting Admin, server timestamp, filters applied, row count — in the same transaction that produces the file. It is Admin-readable and never editable, and does **not** appear in the visit audit trail. | D-19, S-3, FR-9.3 | FR-9.3's eleven event types stay closed and unchanged. |

---

# Phase 5 — Frontend foundation

## 11. Application shell

> Design: `design/tokens.css`, `design/design-system.md`, `design/screens/00-screen-inventory.md` · Plan: F1

| # | Task | Traces | Done when |
|---|---|---|---|
| T-11.1 | [ ] `npm i react-router-dom`. Copy `design/tokens.css` → `FE/src/styles/tokens.css`, imported once in `main.tsx`. | D-16, NFR-1.1 | Tokens load globally. |
| T-11.2 | [ ] Build every component against the **semantic** token layer (`--surface-*`, `--state-*`, `--text-*`) — never the `--p-*` primitives, never raw hex. | D-16 | A grep for `#` colour literals in component CSS returns nothing. |
| T-11.3 | [ ] `lib/theme.ts` — toggles `data-theme` and `data-density`, persisted in `localStorage`; absent an explicit choice, follows `prefers-color-scheme` and auto-selects gate density on `pointer: coarse`. | NFR-1.2, D-16 | Both themes and both densities render correctly. |
| T-11.4 | [ ] `lib/api.ts` — typed fetch wrapper, credentials included, 401 → redirect to `/sign-in`. | §3.1, NFR-3.2 | An expired session returns the user to sign-in with in-progress work discarded. |
| T-11.5 | [ ] `lib/auth.tsx` — context from `GET /api/auth/me` and a `<RequireRole>` guard, understood as a usability aid on top of server enforcement, never as the control. | NFR-3.2 | Removing the guard changes nothing about what the server permits. |
| T-11.6 | [ ] `lib/poll.ts` — `usePolling(fn, 10_000)`, paused when the tab is hidden, replacing data **without** moving focus, resetting scroll position, or clearing in-progress search text. | FR-2.6, NFR-2.2, AC-1, D-10, security-dashboard §4.6 | A change is visible within 30 seconds and the guard's place on the page is preserved. |
| T-11.7 | [ ] Router with the exact routes from `design/screens/00-screen-inventory.md`, landing by role: Interviewer `/`, Security `/gate`, Admin `/gate`. | FR-2.1, screen inventory §2 | Each role lands where the inventory says. |
| T-11.8 | [ ] `lib/time.ts` — render every stored UTC timestamp in local site time. | NFR-5.2, A5 | No raw UTC string reaches the screen. |

## 12. Component library

> Design: `design/components.md` · Plan: F2

| # | Task | Traces | Done when |
|---|---|---|---|
| T-12.1 | [ ] Build the inventory: Button, Input/Select, StateBadge, VisitorRow, GroupSection, DataTable, DetailDrawer, Timeline, StatStrip, CountdownMeter, ExtensionControl, CameraCaptureSheet, ConsentBlock, OverstayBanner, NotificationBell, ConfirmDialog, InlineAlert, Toast, EmptyState, Skeleton, AppHeader, Navigation. | D-16, NFR-1.1 | A styleguide page renders every component in both themes and densities. |
| T-12.2 | [ ] Accessibility commitments baked into the primitives: every state is colour **+ icon + plain word**; amber and red are reserved exclusively for `OVERDUE`/`OVERSTAY`/danger; visible `:focus-visible` ring everywhere; 40 px touch targets at office density, 56 px at gate. | NFR-4.4, NFR-1.2, NFR-4.3 | The UI is fully readable with colour perception removed. |
| T-12.3 | [ ] `ConfirmDialog` names the subject ("Check out **Priya Nair**?"), starts focus on Cancel, and disables Enter-to-confirm. Terminal and read-only states render **no controls at all** rather than disabled ones. | NFR-4.5, FR-4.2, BR-8 | A mis-tap on a neighbouring row is visible before it commits. |

---

# Phase 6 — Screens

## 13. The eleven screens, in dependency order

> Design: `design/screens/01…11` · Plan: F3

| # | Task | Screen | Traces | Done when |
|---|---|---|---|---|
| T-13.1 | [ ] Sign in | `01` `/sign-in` | §3.1, D-2 | All three roles sign in; the failure message is identical in all three failure cases. |
| T-13.2 | [ ] Security gate dashboard | `05` `/gate` | FR-2.1–FR-2.6, FR-7.3 | Three groups, Inside first and never collapsed, `OVERSTAY` pinned red with elapsed duration, amber `OVERDUE`, live search, 10-second refresh. |
| T-13.3 | [ ] Check-in flow | `06` `/gate/check-in/:id` | FR-3.1–FR-3.8, FR-10.3, NFR-1.3 | See T-13.4; completable in under 60 seconds one-handed in portrait. |
| T-13.4 | [ ] Camera capture: `getUserMedia({ video: { facingMode: 'environment' } })` → `<video>` preview → `<canvas>.toBlob()` → multipart POST. **No `<input type="file">` anywhere** — not hidden, not disabled. A denied or absent camera shows an explicit error panel with no bypass, no placeholder and no fallback; check-in simply cannot proceed. | `06` | FR-3.3, FR-3.4, BR-2, NFR-1.3, NFR-2.4 | Retake works any number of times; only the image present at confirmation is stored. |
| T-13.5 | [ ] Check-out confirmation overlay | `07` overlay on `/gate` | FR-4.1–FR-4.5, NFR-4.5 | Naming confirmation; `OVERSTAY` check-out visibly clears the red alert. |
| T-13.6 | [ ] Interviewer home — today & my candidates | `02` `/` | FR-1.4, §3 | Shows only the signed-in interviewer's visits. |
| T-13.7 | [ ] Register a candidate (create / edit) | `03` `/register`, `/visits/:id/edit` | FR-1.1–FR-1.5, BR-8, BR-9 | Duplicate warning is advisory; edit is unreachable and refused once checked in; no full-ID field exists. |
| T-13.8 | [ ] Notifications panel + extension | `04` overlay | FR-5.2–FR-5.5, FR-6.1–FR-6.4 | Unread badge with `aria-live="polite"`; extend shows the fixed 15 minutes with no editable field; at two used, the control states that no extensions remain. |
| T-13.9 | [ ] Visit log | `08` `/log` | FR-9.1, FR-9.2 | Filters compose; purged rows read as anonymised; interviewers see only their own. |
| T-13.10 | [ ] Visit detail drawer + audit timeline | `09` overlay on `/gate`, `/log` | FR-9.2, FR-9.3, FR-9.6 | The audit timeline is Admin-only and reads the visit's life top to bottom. |
| T-13.11 | [ ] Admin users, export and retention | `10` `/admin/users`, `11` `/log` + `/admin/retention` | §3, §3.1, FR-9.5, FR-10.1, FR-10.7 | Early purge requires typing the candidate's name exactly. |
| T-13.12 | [ ] Overstay banner carries **no dismiss or snooze affordance** — the design must not even suggest one exists. `aria-live="assertive"` on a new overstay; `polite` on the Inside count and notification badge. | `05` | BR-7, FR-7.3, NFR-4.4 | There is no clear path in the UI other than check-out. |
| T-13.13 | [ ] Every screen usable at 200 % zoom / 320 px wide with no horizontal page scroll, on Chrome, Edge and Safari (current and previous major versions). | all | NFR-1.2, NFR-1.4 | Verified at both breakpoints in all three browsers. |

---

# Phase 7 — Verification

## 14. Automated test suite

> Spec: the `test-cases.md` beside each of the 17 module specs · Plan: §8

| # | Task | Traces | Done when |
|---|---|---|---|
| T-14.1 | [ ] `BE/tests/` package with fixtures: a fresh in-memory DB, one seeded user per role, and a `freeze_time` fixture patching `clock.now` — time travel is what makes the overstay, extension and purge paths testable. | plan §8 | `pytest` collects and runs green against an empty DB. |
| T-14.2 | [ ] `test_transitions.py` — every legal move; every illegal move refused with no side effect; terminal states; concurrent-transition race. | §4.2, visits §4.6 | All four classes covered. |
| T-14.3 | [ ] `test_auth.py` — role matrix on every route; identical failure message; throttling; gate vs office timeout; an expired session cannot complete a check-in. | §3, §3.1, D-12 | Each row of the §3 matrix is asserted. |
| T-14.4 | [ ] `test_ownership.py` — **AC-10**: an interviewer reads, edits and extends another's visit by direct ID on every route and gets 404. | AC-10, NFR-3.3 | No route leaks the existence of another interviewer's candidate. |
| T-14.5 | [ ] `test_registration.py` — required fields, past date, duplicate warning never blocks, immutability after check-in; mobile normalisation and the 10–15 digit bound; email shape, 254-character cap and lower-casing. | FR-1.1–FR-1.5, BR-8, D-17 | Every validation boundary is asserted. |
| T-14.6 | [ ] `test_check_in.py` — **AC-2** no photo blocked · **AC-4** 90-minutes-early blocked with the window explained · boundary at exactly −60 minutes allowed · **AC-3** success records time and actor · non-`EXPECTED` refused · EXIF stripped · no upload path. | AC-2, AC-3, AC-4, FR-3.x, BR-2, BR-3 | All seven cases green. |
| T-14.7 | [ ] `test_extensions.py` — **AC-6** +15 exactly · **AC-7** disabled at 2 · third attempt refused server-side · Security refused · concurrent extends cannot exceed 2. | AC-6, AC-7, FR-6.x, BR-4, BR-5, NFR-3.5 | The concurrency case is asserted, not assumed. |
| T-14.8 | [ ] `test_overstay.py` — **AC-5** `OVERDUE` within 1 minute · **AC-8** `OVERSTAY` plus final notification · idempotent re-runs · acknowledge does not clear. | AC-5, AC-8, FR-5.x, FR-7.x | Re-running the sweep produces no duplicates. |
| T-14.9 | [ ] `test_check_out.py` — **AC-9** from `OVERSTAY` clears the alert with the full sequence in the audit trail · all four source states · terminal states refused. | AC-9, FR-4.x, BR-7 | The trail reads check-in → extensions → overdue → overstay → acknowledge → checked out. |
| T-14.10 | [ ] `test_jobs.py` — **AC-11** no-show after end of day · self-healing after a missed run · purge idempotence · single-execution guard. | AC-11, FR-8.1, D-11, D-14 | A simulated missed run loses no work. |
| T-14.11 | [ ] `test_retention.py` — **AC-13** fields nulled (including `position_applied_for`), image file gone, anonymised record intact, staff-reference fields retained, purge event present carrying no destroyed data · early purge. | AC-13, FR-10.x, D-20 | Both the scheduled and the Admin path are covered. |
| T-14.12 | [ ] `test_audit.py` — all eleven event types emitted; direct `UPDATE`/`DELETE` rejected by the trigger. | FR-9.3, FR-9.4, BR-11, NFR-5.1 | Immutability is proven at the data layer, not by convention. |
| T-14.13 | [ ] `test_export.py` — **AC-12** exactly 14 columns · no photo, no ID digits, no credentials, no candidate mobile or email · purged rows blank-but-present · header-only on empty · scope equals active filters · one `ExportLog` row per export. | AC-12, FR-9.5, D-18, D-19 | Column count and content are both asserted. |
| T-14.14 | [ ] `test_dashboard.py` — **AC-1** a new registration appears in Expected · grouping · `OVERSTAY` pinning · ordering · search scope. | AC-1, FR-2.x | All five asserted. |
| T-14.15 | [ ] Walk each module's `test-cases.md` and confirm every listed case is either automated above or covered by the manual walkthrough in §15. Record any case deliberately not automated and why. | all 17 module specs | No test case is silently dropped. |

## 15. Manual and non-functional verification

> Plan: §9

| # | Task | Traces | Done when |
|---|---|---|---|
| T-15.1 | [ ] Run the end-to-end walkthrough from `plan/00-foundations.md` §9 — twelve steps exercising **AC-1 through AC-13** in order, across three sign-ins in one browser. | AC-1…AC-13 | Every step observed and recorded. |
| T-15.2 | [ ] Visual check: open `design/mockups/index.html` beside the running app and compare each of the eleven screens in both themes and both densities. | D-16 | Each screen matches its mockup. |
| T-15.3 | [ ] Throttle to Slow 3G and confirm the gate dashboard still loads under 3 seconds. | NFR-2.1 | Measured, not estimated. |
| T-15.4 | [ ] Run the check-in flow one-handed in portrait on a phone viewport, timed, by someone following only the on-screen labels. | NFR-1.2, NFR-4.3 | Completed in under 60 seconds. |
| T-15.5 | [ ] Confirm dashboard state updates are visible within 30 seconds of a change, and overstay detection fires within 1 minute of the effective end time. | NFR-2.2, NFR-2.3 | Both measured against a wall clock. |
| T-15.6 | [ ] Load check against the NFR-2.5 envelope: 100 registrations, 50 concurrent on-premises visitors, 20 concurrent users. | NFR-2.5, D-21, S-5 | The single node holds the envelope. |
| T-15.7 | [ ] Security pass: confirm HTTPS-only serving, server-side role enforcement on every route, no client-supplied timestamps accepted, EXIF stripped, and the injection / XSS / CSRF / IDOR defences in place. | NFR-3.1–NFR-3.7 | Each item checked against a live request, not against the code alone. |
| T-15.8 | [ ] Accessibility pass: every state readable without colour, focus ring visible throughout, `aria-live` regions announcing correctly, 200 % zoom and 320 px width clean. | NFR-4.4, NFR-1.2 | Verified with colour perception simulated off. |

## 16. Operational readiness and documentation

> Plan: §11 · Requirement: §10, §12

| # | Task | Traces | Done when |
|---|---|---|---|
| T-16.1 | [ ] Update `README.md` with: setup and seed steps, how to reset the database (`Base.metadata.create_all()`, delete `BE/app.db`), why there is no migration tooling yet, and the run/test commands. | D-15, plan §3 | A new developer can go from clone to running app from the README alone. |
| T-16.2 | [ ] Record the limits of record in the README, plainly, so a future reader knows they were chosen rather than overlooked: the consent notice is **adopted, not legally approved**; the 10–15 digit mobile bound is a judgement under "validated format"; the export is deliberately thin; exports are logged outside the audit trail; `position_applied_for` is purged, so visits older than 90 days cannot be reported on by role applied for; one node, one gate. | D-13, D-17, D-18, D-19, D-20, D-21, plan §11 | All six are stated in the README. |
| T-16.3 | [ ] Put the adopted consent notice (`requirement.md` §10.1) in front of legal / HR before go-live. It is held as configuration, so a revision needs no code change. | FR-10.3, D-13 | Reviewed and either confirmed or revised in config. |
| T-16.4 | [ ] Document the operational fallback — if the system is unreachable, security falls back to the manual paper register. This lives **outside** the app. | NFR-4.1, NFR-4.2 | The procedure exists as a document the gate can reach without the app. |
| T-16.5 | [ ] Confirm the out-of-scope list has not crept in: no native app, no badge/QR/turnstile, no facial recognition, no SMS/email/chat, no employee tracking, no non-interview visitor types, no walk-in registration, no ATS/HRMS integration, no analytics dashboard. | §2.2, §11 | A review of the shipped surface finds none of the nine. |

---

## 17. Coverage matrix

Every functional requirement, business rule and acceptance criterion, mapped to the tasks that
deliver it. A requirement with no task against it is a gap.

### 17.1 Functional requirements

| FR | Tasks |
|---|---|
| FR-1.1 Registration fields | T-4.1, T-4.2, T-4.4, T-13.7 |
| FR-1.2 Create `EXPECTED`, derive end time | T-4.3 |
| FR-1.3 Edit / reschedule / cancel while `EXPECTED` | T-4.6, T-4.7, T-5.8, T-13.7 |
| FR-1.4 Interviewer sees own only | T-2.7, T-4.8, T-13.6 |
| FR-1.5 Duplicate warning, non-blocking | T-4.5, T-13.7 |
| FR-2.1 Three groups, today | T-10.1, T-13.2 |
| FR-2.2 Row contents | T-10.3, T-5.2 |
| FR-2.3 Inside is authoritative, prioritised | T-10.1, T-13.2 |
| FR-2.4 `OVERSTAY` pinned red | T-10.2, T-13.2, T-13.12 |
| FR-2.5 Search today | T-10.4 |
| FR-2.6 Automatic refresh | T-11.6, T-13.2 |
| FR-3.1 Select an expected visitor | T-13.2, T-13.3 |
| FR-3.2 Verification details shown | T-5.4, T-13.3 |
| FR-3.3 Live camera capture only | T-5.7, T-13.4 |
| FR-3.4 Retake | T-13.4 |
| FR-3.5 Confirm records photo, state, time, actor | T-5.6 |
| FR-3.6 Photograph mandatory | T-5.5 |
| FR-3.7 Grace window | T-5.5, T-8.8 |
| FR-3.8 `EXPECTED` only | T-5.5 |
| FR-4.1 Check-out from Inside | T-6.1, T-13.5 |
| FR-4.2 Explicit confirmation | T-6.2, T-12.3 |
| FR-4.3 Records time, actor, state | T-6.3 |
| FR-4.4 Permitted from four states | T-6.1 |
| FR-4.5 Clears the overstay alert | T-6.4 |
| FR-5.1 Continuous evaluation | T-7.1, T-8.2 |
| FR-5.2 `OVERDUE` + interviewer notification | T-7.1, T-7.3 |
| FR-5.3 Notification content | T-7.3 |
| FR-5.4 Badge, persistence across sessions | T-7.6, T-6.5, T-13.8 |
| FR-5.5 In-app only | T-7.5 |
| FR-5.6 Amber on the dashboard | T-10.3, T-13.2 |
| FR-6.1 Extend from the notification | T-7.8, T-13.8 |
| FR-6.2 Exactly 15 minutes, fixed | T-7.8, T-7.9 |
| FR-6.3 Maximum two | T-7.10 |
| FR-6.4 Disabled at two, explained | T-7.10, T-13.8 |
| FR-6.5 `→ EXTENDED`, clears notification | T-7.9 |
| FR-6.6 Interviewer or Admin only | T-7.8, T-2.10 |
| FR-6.7 Audited | T-7.13 |
| FR-7.1 `→ OVERSTAY` at two used | T-7.1 |
| FR-7.2 Pin, final notification, extend disabled | T-7.1, T-7.4, T-7.11, T-13.12 |
| FR-7.3 Alert persists until check-out | T-7.12, T-6.4, T-13.12 |
| FR-7.4 Acknowledge without clearing | T-7.12 |
| FR-8.1 End-of-day no-show sweep | T-8.3, T-8.4 |
| FR-8.2 Visible in history, no notification | T-7.7, T-8.4, T-10.5 |
| FR-9.1 Visit log filters and search | T-10.5 |
| FR-9.2 Log columns | T-10.5 |
| FR-9.3 Audit trail, eleven event types | T-3.6, T-4.7, T-5.6, T-6.3, T-7.13, T-8.4, T-9.4 |
| FR-9.4 Never editable or deletable | T-1.6, T-10.6 |
| FR-9.5 CSV export | T-10.7, T-10.8 |
| FR-9.6 Admin views a visit's audit trail | T-10.6, T-13.10 |
| FR-10.1 90-day purge | T-9.1, T-9.3, T-8.5 |
| FR-10.2 Anonymised record retained | T-9.2 |
| FR-10.3 Consent notice at check-in | T-2.6, T-5.4, T-5.5 |
| FR-10.4 Last 4 digits only | T-4.4 |
| FR-10.5 Access-controlled photographs | T-5.3 |
| FR-10.6 Purge audited | T-9.4 |
| FR-10.7 Admin early purge | T-9.5, T-13.11 |

### 17.2 Business rules

| BR | Tasks |
|---|---|
| BR-1 No entry without registration | T-5.5, T-5.7 |
| BR-2 Live photograph mandatory | T-5.5, T-5.7, T-13.4 |
| BR-3 60-minute grace window to end of day | T-5.5, T-8.8 |
| BR-4 15 minutes, max two, server-enforced | T-7.8, T-7.10 |
| BR-5 Only interviewer or Admin may extend | T-7.8, T-2.10 |
| BR-6 Only Security or Admin may check in / out | T-2.10 |
| BR-7 Only check-out clears an overstay alert | T-6.4, T-7.12, T-13.12 |
| BR-8 Registration immutable after check-in | T-4.6, T-5.8 |
| BR-9 Last 4 ID digits only | T-4.4, T-1.3 |
| BR-10 Purge at 90 days | T-9.1, T-9.3 |
| BR-11 Audit never editable or deletable | T-1.6, T-3.6, T-10.6 |

### 17.3 Acceptance criteria

| AC | Tasks |
|---|---|
| AC-1 Appears in Expected within 30 s | T-4.3, T-11.6, T-14.14, T-15.1 |
| AC-2 No photo blocked | T-5.5, T-14.6 |
| AC-3 Photo confirms, moves Inside | T-5.6, T-14.6 |
| AC-4 90 minutes early blocked | T-5.5, T-14.6 |
| AC-5 Overdue within one minute | T-8.2, T-7.3, T-14.8 |
| AC-6 Extension adds exactly 15 minutes | T-7.9, T-14.7 |
| AC-7 Disabled after two | T-7.10, T-13.8, T-14.7 |
| AC-8 `OVERSTAY` pinned, final notification | T-7.1, T-7.4, T-14.8 |
| AC-9 Check-out clears the alert, trail complete | T-6.4, T-14.9 |
| AC-10 Cross-interviewer access denied | T-2.7, T-5.3, T-14.4 |
| AC-11 Automatic `NO_SHOW` | T-8.3, T-8.4, T-14.10 |
| AC-12 Filtered CSV export | T-10.7, T-10.8, T-14.13 |
| AC-13 Purged after 90 days | T-9.1, T-9.2, T-14.11 |

---

## 18. Notes on sequencing

- **Phase 1 is the one not to rush.** `domain/transitions.py` and `domain/audit.py` are where the
  requirement's guarantees actually live — every rule in `requirement.md` §8 either passes through
  that choke point or is enforced in `deps.py`. Get those right and the remaining modules are
  mostly data plumbing against them.
- **Camera capture (T-13.4) is the one genuinely tricky frontend piece.** It needs HTTPS or
  `localhost`; `localhost:5173` qualifies, so development works unchanged.
- **Nothing in this document is an open question.** All seven O-items and all five S-items are
  decided in `requirement.md` §10 and restated in implementation terms in `plan/00-foundations.md` §2. The
  module specs still carry their original `O-x` markers as provenance — those record what each
  spec deliberately declined to decide, and now resolve to a decided value.
