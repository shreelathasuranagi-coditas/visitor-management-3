# Overstay — Module Specification

> Part of the Visitor & Interview Candidate Tracking System. Derived from `requirement.md` v1.0.

## 1. Purpose

The Overstay module is the system's time-keeper for visitors who are physically on the premises. It continuously compares every on-premises visit against its **effective end time** and, when that moment passes without a check-out, moves the visit into the escalation path: first `OVERDUE` (amber, interviewer still has options), and ultimately `OVERSTAY` (red, security must act). It exists to satisfy the primary goal of eliminating unaccounted-for visitors (§1.1) and the success criterion that no visit ends the day open without an explicit check-out or a logged overstay (§1.3).

This module owns the *detection* and the *escalation state*. It does not own the extension action (see `extensions`), the delivery of notifications (see `notifications`), or the rendering of the dashboard (see `security-dashboard`).

## 2. Requirement coverage

| ID | What this module does for it |
|---|---|
| FR-5.1 | Continuously evaluates every on-premises visit against its current effective end time (`expected_end_time` plus granted extensions). |
| FR-5.2 | Transitions a visit to `OVERDUE` when its effective end time passes with the visitor still inside, and triggers the interviewer notification. |
| FR-5.6 | Marks `OVERDUE` visits for amber flagging on the security dashboard, visually distinct from red `OVERSTAY`. |
| FR-7.1 | Transitions a visit to `OVERSTAY` when the effective end time passes, the visitor is still inside, and both extensions are used. |
| FR-7.2 | On entry to `OVERSTAY`: pins the visit to the top of the dashboard in red with a persistent alert, triggers the final interviewer notification, and permanently disables extension. |
| FR-7.3 | Keeps the `OVERSTAY` alert active until the visitor is checked out. |
| FR-7.4 | Supports a security acknowledgement that records action-taken without clearing the alert state. |
| BR-7 | Enforces that an overstay alert can be cleared only by check-out. |
| NFR-2.3 | Detection must fire within 1 minute of the effective end time elapsing. |
| AC-5 | End time passes → within one minute the interviewer is notified and the dashboard row turns amber. |
| AC-8 | Second extension expires with the candidate inside → `OVERSTAY`, pinned in red, final notification sent. |
| AC-9 | Check-out of an overstay visit clears the red alert, state becomes `CHECKED_OUT`, full sequence visible in the audit trail. |
| §4 | Implements the `CHECKED_IN → OVERDUE`, `EXTENDED → OVERDUE` and `→ OVERSTAY` transitions of the visit lifecycle. |
| O-1 | Stack for the evaluation mechanism is undecided; this spec describes behaviour only. |

## 3. Roles and permissions

| Action | Interviewer | Security | Admin |
|---|:--:|:--:|:--:|
| Trigger overdue / overstay transition | — system-initiated, no human actor — |||
| See amber `OVERDUE` flag | ✔ (own visits) | ✔ (all) | ✔ (all) |
| See pinned red `OVERSTAY` alert | ✔ (own visits, via notification) | ✔ (dashboard) | ✔ (dashboard) |
| Acknowledge an overstay alert (FR-7.4) | ✘ | ✔ | ✔ |
| Clear an overstay alert | only by performing check-out — Security or Admin (BR-7, FR-4.4) |||

Interviewers never see or act on another interviewer's visits (FR-1.4, NFR-3.3); all of the above is enforced server-side (NFR-3.2).

## 4. Functional behaviour

**Effective end time.** The quantity this module evaluates is `effective_end_time = expected_end_time + (15 minutes × extensions_used)`, where `expected_end_time = scheduled_start_time + expected_duration` (FR-1.2). Each granted extension adds exactly 15 minutes to the current effective end time (FR-6.2), so the effective end time is a moving target that this module must re-read, never cache, at each evaluation.

**Continuous evaluation (FR-5.1).** The system repeatedly evaluates all visits in an on-premises state — `CHECKED_IN`, `OVERDUE`, `EXTENDED` — against the current server clock. Visits in `EXPECTED`, `CHECKED_OUT`, `CANCELLED`, `NO_SHOW` and already-`OVERSTAY` states are out of scope for a new transition. All timestamps used in the comparison are server-set (NFR-3.4) and stored in UTC, displayed in local site time (NFR-5.2). The evaluation must detect an elapsed effective end time within 1 minute of it passing (NFR-2.3), which bounds how far apart two evaluations of the same visit may be. The mechanism that drives this repetition belongs to `scheduler`; its implementation depends on the undecided stack and hosting choices (O-1, O-2).

**The branch — OVERDUE vs OVERSTAY.** When a visit's effective end time has passed and no check-out has been recorded, exactly one of two transitions occurs, decided solely by the stored extension count:

- `extensions_used < 2` (one or both extensions still available) → the visit becomes `OVERDUE` (FR-5.2) and an in-app notification of type `OVERDUE` is raised to the registering interviewer (handed to `notifications`). The visit is flagged amber on the security dashboard (FR-5.6).
- `extensions_used = 2` (both extensions consumed) → the visit becomes `OVERSTAY` (FR-7.1): no further time can be granted, so the matter escalates to security rather than back to the interviewer.

Because an extension moves the visit to `EXTENDED` and pushes the effective end time out by 15 minutes (FR-6.5), a visit can cycle `OVERDUE → EXTENDED → OVERDUE` at most twice before the second expiry finds `extensions_used = 2` and lands on `OVERSTAY` (§4.2).

**Entering OVERSTAY (FR-7.2).** Three things happen together on this transition:
1. The visit is pinned to the top of the security dashboard's Inside list, highlighted in red, with an explicit label and the elapsed overdue duration (FR-2.4), carrying a persistent alert that security must acknowledge.
2. A final in-app notification (type `FINAL_OVERSTAY`) is raised to the registering interviewer stating that no extensions remain and security has been alerted (handed to `notifications`).
3. The extend action is permanently disabled for that visit (enforced by `extensions`, server-side).

The moment of escalation is recorded on the visit as `overstay_flagged_at` (§7).

**Persistent alert and acknowledgement (FR-7.3, FR-7.4).** The alert remains active on the security dashboard for as long as the visit is in `OVERSTAY`. Security may acknowledge it, which records who is acting on it (`overstay_acknowledged_by`, §7) and is written to the audit trail as *overstay acknowledged* (FR-9.3). Acknowledgement explicitly does **not** end the alert state, change the visit state, or unpin the row; it only signals that someone has taken ownership. The alert ends only when the visitor is checked out (BR-7, FR-4.5) — there is no dismiss, snooze or manual-clear path for any role. Alerts and state labels must be distinguishable by more than colour alone, pairing icon and text with the amber/red treatment (NFR-4.4).

**Audit.** Every transition this module makes is recorded immutably with event type, server timestamp, acting user and role, and before/after state (FR-9.3). For system-initiated transitions the actor is the system rather than a human. The audited events owned here are *marked overdue*, *marked overstay* and *overstay acknowledged*; *checked out* is recorded by `check-out`, and the resolution of the escalation is recorded there (FR-4.5).

## 5. Data touched

From the **Visit** entity (§7), read: `state`, `expected_end_time`, `effective_end_time`, `extensions_used`, `actual_check_out_time`, `interviewer`. Written: `state`, `overstay_flagged_at`, `overstay_acknowledged_by`, `updated_at`.

Creates **VisitAuditEvent** records (append-only, NFR-5.1) for *marked overdue*, *marked overstay* and *overstay acknowledged*.

Causes **Notification** records of type `OVERDUE` and `FINAL_OVERSTAY` to be created, via `notifications`; this module does not write them directly.

Reads nothing from candidate personal data beyond what the dashboard and notification need to identify the visit; anonymised post-purge visits (FR-10.2) retain state and timing only and are never in an on-premises state, so they are never evaluated.

## 6. Rules and constraints

- An overstay alert can be cleared only by checking the visitor out (BR-7); acknowledgement never clears it (FR-7.4), and no role — including Admin — may dismiss it.
- `OVERSTAY` is reached only when the effective end time has elapsed **and** the visitor is still on premises **and** `extensions_used = 2` (FR-7.1). Any earlier expiry with extensions remaining yields `OVERDUE`, not `OVERSTAY` (FR-5.2).
- The effective end time is `expected_end_time` plus granted extensions (FR-5.1); it must be re-evaluated against the stored extension count, since an extension can land between two evaluations.
- Detection must occur within 1 minute of the effective end time elapsing (NFR-2.3); the resulting dashboard change must be visible within 30 seconds of the state change (NFR-2.2, FR-2.6).
- All times are server-set and never accepted from a client (NFR-3.4); times are stored in UTC and displayed in local site time (NFR-5.2).
- Check-out remains permitted from `OVERSTAY` (FR-4.4, §4.2) — escalation must never block the exit path.
- `OVERDUE` must be visually distinct from `OVERSTAY`: amber versus red, with label and icon, not colour alone (FR-5.6, FR-2.4, NFR-4.4).
- All of the above is enforced server-side; hiding the acknowledge or check-out control in the interface is not sufficient (NFR-3.2).
- Audit entries for these transitions can never be edited or deleted by any role (FR-9.4, BR-11).
- The frequency and mechanism of evaluation, and whether evaluation is scheduled or event-driven, depend on the undecided technology stack and hosting environment (O-1, O-2) and are deliberately left open here; only the 1-minute bound is fixed.

## 7. Dependencies on other modules

- `scheduler` — drives the repeated evaluation that FR-5.1 requires, within the NFR-2.3 bound.
- `visits` — owns the Visit record, its state field and the lifecycle transition rules (§4).
- `extensions` — supplies and increments `extensions_used`, and must be permanently disabled once this module sets `OVERSTAY` (FR-7.2).
- `notifications` — delivers the `OVERDUE` (FR-5.2) and `FINAL_OVERSTAY` (FR-7.2) in-app notifications.
- `security-dashboard` — renders the amber `OVERDUE` flag (FR-5.6), the pinned red `OVERSTAY` row (FR-2.4) and the persistent alert with its acknowledge control (FR-7.4).
- `check-out` — the only path that ends the alert (BR-7, FR-4.5), and the source of the terminal `CHECKED_OUT` state.
- `check-in` — supplies the entry into `CHECKED_IN`, the first state this module evaluates.
- `audit-trail` — records *marked overdue*, *marked overstay* and *overstay acknowledged* immutably (FR-9.3).
- `auth` — supplies the acting user and role for acknowledgement and the server-side authorisation of it (NFR-3.2).
- `visit-log` — surfaces the resulting final states and extension counts in history (FR-9.2).

## 8. Acceptance criteria

Restated from §9:

- **AC-5** A visit's expected end time passes with the candidate still inside; within one minute the interviewer sees an in-app notification and the row turns amber on the security dashboard.
- **AC-8** The second extension expires with the candidate still inside; the visit becomes `OVERSTAY`, is pinned in red at the top of the security dashboard, and the interviewer receives a final notification.
- **AC-9** Security checks the overstay visitor out; the red alert clears, the state becomes `CHECKED_OUT`, and the full sequence is visible in the audit trail.

Derived from the covered requirements:

- A `CHECKED_IN` visit whose effective end time passes with `extensions_used = 0` or `1` becomes `OVERDUE`, never `OVERSTAY` (FR-5.2, FR-7.1).
- An `EXTENDED` visit whose extended effective end time passes with `extensions_used = 2` becomes `OVERSTAY` on that same expiry (FR-7.1, §4.2).
- A visit reaches `OVERSTAY` only after at most two `OVERDUE → EXTENDED → OVERDUE` cycles (§4.2).
- `OVERDUE` renders amber and `OVERSTAY` red, each with a text label and icon so the two are distinguishable without colour (FR-5.6, FR-2.4, NFR-4.4).
- An `OVERSTAY` row remains pinned at the top of the Inside list with its elapsed overdue duration shown, for as long as the visit stays in that state (FR-2.4, FR-7.3).
- Security acknowledging an overstay alert writes an *overstay acknowledged* audit entry with timestamp and acting user, and leaves the state `OVERSTAY`, the row pinned and the alert active (FR-7.4, BR-7, FR-9.3).
- No action other than check-out clears the alert; an attempt by any role to dismiss it, including via a direct server request, is refused (BR-7, NFR-3.2).
- Once `OVERSTAY` is set, any extension attempt is refused server-side (FR-7.2).
- A visit checked out before its effective end time elapses never enters `OVERDUE` or `OVERSTAY` (FR-5.2, FR-7.1).
- The elapsed time between the effective end time and the recorded transition timestamp does not exceed 1 minute (NFR-2.3).
- *Marked overdue* and *marked overstay* audit entries exist with before/after states and server timestamps, and cannot be edited or deleted by Admin (FR-9.3, FR-9.4, BR-11).
