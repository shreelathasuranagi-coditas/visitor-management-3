# Visitor & Interview Candidate Tracking System — Requirements

**Version:** 1.0 (Draft for review)
**Date:** 2026-12-15
**Status:** Requirements baseline — no implementation started
**Author:** Business Analysis, derived from stakeholder clarification session

---

## 1. Purpose

The company receives a high volume of external interview candidates each day, who move through the premises alongside regular employees. Today there is no reliable way to know **who is inside the building, why they are there, and whether they have left.** This creates an intruder risk: an unauthorised person can enter by claiming to be a candidate, and nobody notices when a visitor fails to leave.

This system provides a controlled, auditable path for every interview candidate: **pre-registered by an interviewer → verified and photographed at the gate → tracked while inside → checked out, or escalated as an overstay.**

### 1.1 Primary goal
Prevent unauthorised entry and eliminate unaccounted-for visitors on the premises.

### 1.2 Secondary goals
- Give the gate security team a single, trustworthy list of who is expected today.
- Give interviewers visibility and control over their own candidates' visits.
- Produce a defensible audit trail of who was in the building and when.

### 1.3 Success criteria
- 100% of interview candidates entering the building have a pre-registration record.
- Every check-in has a photograph captured at the gate.
- No visit remains in an open state at end of day without an explicit check-out or a logged overstay.
- Security can answer "who was in the building on <date>" in under one minute.

---

## 2. Scope

### 2.1 In scope (v1)
- Interviewer pre-registration of candidates for a given date and time.
- Security gate dashboard of expected visitors for the current day.
- Photo capture at the gate and check-in.
- Check-out at the gate by security.
- Automatic overstay detection after the scheduled end time.
- In-app notification to the interviewer with a 15-minute extension, limited to two uses.
- Overstay escalation to the security dashboard.
- Role-based access for Interviewer, Security and Admin.
- Visit log, audit trail and CSV export.
- Automatic purge of candidate personal data after 90 days.

### 2.2 Out of scope (v1)
- Native mobile applications (responsive web only).
- Badge printing, QR codes, turnstiles, or any physical access-control integration.
- Facial recognition or automated identity matching against the uploaded photo.
- SMS, WhatsApp, email, Slack or Teams notifications.
- Tracking of regular employees (the system tracks external visitors only).
- Non-interview visitor types (vendors, clients, deliveries) — see Section 11, Future Scope.
- Walk-in registration by security without prior interviewer registration.
- Multi-day or multi-round candidate journeys as a single linked record.
- Integration with ATS, HRMS or calendar systems.
- Analytics dashboards and charts.

### 2.3 Key assumptions
- **A1.** Every candidate is registered by an interviewer **before** arriving. There is no path into the building through this system without prior registration.
- **A2.** The gate has reliable network connectivity and at least one camera-equipped device (phone or tablet). Offline operation is not supported in v1.
- **A3.** Security staff are on duty whenever the gate is open and will perform both check-in and check-out actions.
- **A4.** One physical gate / entry point is in scope for v1.
- **A5.** All users operate in a single time zone; all times are local site time.
- **A6.** Interviewers are employees with company email addresses.

---

## 3. User roles and permissions

| Capability | Interviewer | Security | Admin |
|---|:--:|:--:|:--:|
| Register a candidate | ✔ (own only) | ✘ | ✔ (any) |
| Edit / cancel / reschedule a registration | ✔ (own, pre-check-in) | ✘ | ✔ (any) |
| View today's expected visitor list | ✔ (own only) | ✔ (all) | ✔ (all) |
| Capture photo and check a visitor in | ✘ | ✔ | ✔ |
| Check a visitor out | ✘ | ✔ | ✔ |
| Receive overstay notification | ✔ (own) | ✔ (dashboard) | ✔ (dashboard) |
| Extend visit by 15 minutes | ✔ (own, max 2) | ✘ | ✔ |
| View historical visit log | ✔ (own only) | ✔ (all) | ✔ (all) |
| Export visit log to CSV | ✘ | ✘ | ✔ |
| Manage user accounts and roles | ✘ | ✘ | ✔ |
| View audit trail | ✘ | ✘ | ✔ |

### 3.1 Authentication
- Email and password authentication with role-based authorisation.
- Admin creates and manages all accounts (Interviewer, Security, Admin).
- Passwords stored using a modern one-way hash; minimum length and complexity enforced.
- Session expires after a period of inactivity; the Security gate session may use a longer timeout to avoid repeated logins during a shift (configurable — see O-3).
- Failed-login throttling to resist brute force.

---

## 4. Visit lifecycle

### 4.1 States

| State | Meaning | Entered when |
|---|---|---|
| `EXPECTED` | Registered, not yet arrived | Interviewer submits registration |
| `CHECKED_IN` | On premises, interview in progress | Security captures photo and checks in |
| `OVERDUE` | Past effective end time, still inside | Effective end time elapses while on premises |
| `EXTENDED` | Overdue, interviewer granted extra time | Interviewer uses an extension |
| `OVERSTAY` | Past all granted time, still inside, no extensions left | Effective end time elapses with 2 extensions used |
| `CHECKED_OUT` | Left the premises | Security performs check-out |
| `NO_SHOW` | Never arrived | End-of-day job runs and visit is still `EXPECTED` |
| `CANCELLED` | Called off before arrival | Interviewer or Admin cancels while `EXPECTED` |

### 4.2 State transitions

```
EXPECTED  ──check-in──────────────>  CHECKED_IN  ──end time passes──>  OVERDUE
EXPECTED  ──cancel────────────────>  CANCELLED
EXPECTED  ──end-of-day job────────>  NO_SHOW

OVERDUE   ──extend (if left)──────>  EXTENDED  ──extended end passes──>  OVERDUE
OVERDUE   ──extended end passes, 0 extensions left──>  OVERSTAY

CHECKED_IN | OVERDUE | EXTENDED | OVERSTAY  ──check-out──>  CHECKED_OUT
```

**Rules:**
- `CHECKED_OUT` is terminal. A checked-out visit cannot be reopened; a returning candidate requires a new registration.
- `CANCELLED` and `NO_SHOW` are terminal.
- Check-out is permitted from any on-premises state, including `OVERSTAY`.
- A visit can cycle `OVERDUE → EXTENDED → OVERDUE` at most twice before reaching `OVERSTAY`.

---

## 5. Functional requirements

### FR-1 — Candidate registration (Interviewer)

**FR-1.1** An interviewer can register a candidate for an interview, capturing:

| Field | Required | Notes |
|---|:--:|---|
| Candidate full name | ✔ | |
| Mobile number | ✔ | Validated format |
| Email address | ✔ | Validated format |
| ID proof type | ✔ | Dropdown: Aadhaar / PAN / Passport / Driving Licence / Voter ID / Other |
| ID proof — last 4 digits | ✔ | **Last 4 digits only.** Full ID numbers are never stored |
| Interview date | ✔ | Today or a future date; past dates rejected |
| Scheduled start time | ✔ | |
| Expected duration (minutes) | ✔ | Determines the expected end time |
| Position / role applied for | ✔ | |
| Interview location / room | ✔ | |
| Interviewer | ✔ | Auto-filled from the logged-in user; Admin may select another |

**FR-1.2** On submission the system creates a visit in state `EXPECTED` and computes `expected_end_time = scheduled_start_time + expected_duration`.

**FR-1.3** The interviewer can edit, reschedule or cancel a registration **only while it is `EXPECTED`.** Once checked in, details become read-only (the audit trail preserves any prior edits).

**FR-1.4** An interviewer sees only their own registrations. Admin sees all.

**FR-1.5** The system warns (but does not block) if the same candidate mobile number or email already has an active registration for the same date, to catch accidental duplicates.

---

### FR-2 — Security gate dashboard

**FR-2.1** On login, Security lands on a dashboard showing **today's visitors**, grouped into:
- **Expected** — registered, not yet arrived, sorted by scheduled start time.
- **Inside** — currently checked in, including overdue and overstay.
- **Completed** — checked out, cancelled, or no-show.

**FR-2.2** Each row shows: candidate name, photo thumbnail (once captured), interviewer name, interview location, scheduled start and expected end time, current state, and time remaining or time overdue.

**FR-2.3** The **Inside** list is the authoritative "who is in the building right now" view and is visually prioritised.

**FR-2.4** `OVERSTAY` visits are pinned to the top of the Inside list and highlighted in red with an explicit label and the elapsed overdue duration.

**FR-2.5** Security can search today's list by candidate name or mobile number.

**FR-2.6** The dashboard refreshes automatically (near real-time) without a manual page reload, so state changes and new registrations appear without guard intervention.

---

### FR-3 — Check-in with photo capture (Security)

**FR-3.1** Security selects an `EXPECTED` visitor from the dashboard to begin check-in.

**FR-3.2** The check-in screen shows the registered details (name, ID proof type and last 4 digits, interviewer, location) so the guard can verify them against the person and their physical ID.

**FR-3.3** Security captures a photograph of the person using the device camera directly in the browser. Uploading a pre-existing image file is **not** permitted — the photo must be taken live at the gate.

**FR-3.4** The guard can retake the photo before confirming.

**FR-3.5** Confirming check-in:
- Stores the photograph against the visit.
- Sets the state to `CHECKED_IN`.
- Records `actual_check_in_time` (server time) and the acting security user.

**FR-3.6** A photograph is **mandatory**. Check-in cannot be completed without one.

**FR-3.7** **Grace window:** check-in is allowed from 60 minutes before the scheduled start time until end of day on the interview date. Attempting to check in outside this window is blocked with a clear message.

**FR-3.8** Check-in is only possible against an `EXPECTED` visit. There is no path to check in a person who was never registered.

---

### FR-4 — Check-out (Security)

**FR-4.1** Security performs check-out from the **Inside** list when the visitor leaves the premises.

**FR-4.2** Check-out requires an explicit confirmation step to prevent accidental taps.

**FR-4.3** Check-out records `actual_check_out_time` (server time), the acting security user, and sets the state to `CHECKED_OUT`.

**FR-4.4** Check-out is permitted from `CHECKED_IN`, `OVERDUE`, `EXTENDED` and `OVERSTAY`.

**FR-4.5** Checking out an `OVERSTAY` visit clears the red alert from the dashboard and closes the escalation, with the resolution recorded in the audit trail.

---

### FR-5 — Overstay detection and interviewer notification

**FR-5.1** The system continuously evaluates on-premises visits against their current effective end time (`expected_end_time` plus any granted extensions).

**FR-5.2** When a visit's effective end time passes and the visitor has not been checked out, the state becomes `OVERDUE` and an **in-app notification is raised to the registering interviewer.**

**FR-5.3** The interviewer's notification shows the candidate name, scheduled times, how long they are overdue, extensions used so far, and the available actions.

**FR-5.4** Notifications appear as an unread badge / bell in the interviewer's portal and persist until acted upon or until the visit is checked out. Unread notifications survive logout and re-login.

**FR-5.5** Notification delivery is **in-app only.** No email, SMS or chat notification in v1.

**FR-5.6** `OVERDUE` visits are also visually flagged on the security dashboard (amber), distinct from `OVERSTAY` (red).

---

### FR-6 — Time extension (Interviewer)

**FR-6.1** From the overstay notification, the interviewer can extend the visit by **15 minutes.**

**FR-6.2** Each extension adds exactly 15 minutes to the current effective end time. The duration is fixed and not editable.

**FR-6.3** **A visit may be extended a maximum of two times** (30 minutes of additional time in total). The extension count is stored per visit.

**FR-6.4** Once two extensions are used, the extend action is disabled and the interface explains that no extensions remain.

**FR-6.5** Extending moves the visit to `EXTENDED` and clears the current notification. If the new effective end time also passes without check-out, FR-5 repeats.

**FR-6.6** Only the registering interviewer (or an Admin) may extend a visit. Security cannot extend.

**FR-6.7** Each extension is recorded in the audit trail with timestamp and acting user.

---

### FR-7 — Overstay escalation

**FR-7.1** When a visit's effective end time passes, the visitor is still inside, and **both extensions have been used**, the visit moves to `OVERSTAY`.

**FR-7.2** On entering `OVERSTAY`:
- The visit is pinned to the top of the security dashboard, highlighted in red, with a persistent alert that security must acknowledge.
- The interviewer receives a final in-app notification stating that no extensions remain and security has been alerted.
- The extend action is permanently disabled for that visit.

**FR-7.3** The `OVERSTAY` alert remains active on the security dashboard until the visitor is checked out.

**FR-7.4** Security can acknowledge the alert (recording that they are acting on it) without ending the alert state; only check-out closes it.

---

### FR-8 — No-show handling

**FR-8.1** A scheduled end-of-day process moves any visit still in `EXPECTED` on a past date to `NO_SHOW`.

**FR-8.2** No-shows appear in the interviewer's and Admin's visit history. No notification is sent.

---

### FR-9 — Visit log, audit trail and export

**FR-9.1** Admin and Security can view a historical visit log, filterable by date range, state and interviewer, and searchable by candidate name or mobile number. Interviewers see only their own.

**FR-9.2** The log displays, per visit: candidate name, photo, interviewer, scheduled start and end, actual check-in and check-out times, extensions used, final state, and total time on premises.

**FR-9.3** **Audit trail.** Every state change is recorded immutably with: event type, timestamp (server time), acting user and their role, and the before / after state. Audited events are: registration created, registration edited, registration cancelled, checked in, extension granted, marked overdue, marked overstay, overstay acknowledged, checked out, marked no-show, record purged.

**FR-9.4** Audit entries can never be edited or deleted by any role, including Admin.

**FR-9.5** Admin can export the filtered visit log to CSV. The export contains visit and timing data and **does not include photographs or ID proof digits.**

**FR-9.6** Admin can view the full audit trail for a selected visit.

---

### FR-10 — Data retention and privacy

**FR-10.1** Candidate photographs and personal details (name, mobile, email, ID proof type and digits) are **automatically and permanently purged 90 days after the visit date,** by a scheduled job.

**FR-10.2** After purge, an **anonymised visit record is retained indefinitely** for reporting: visit ID, date, scheduled and actual times, extensions used, final state, interviewer, and location. The candidate becomes non-identifiable.

**FR-10.3** At check-in, the screen displays a consent / privacy notice explaining that a photograph is being taken for security purposes and will be retained for 90 days. The guard confirms the candidate has been shown this notice.

**FR-10.4** Full ID proof numbers are **never** captured or stored — last 4 digits only.

**FR-10.5** Photographs are stored in access-controlled storage, served only to authenticated users with permission to view that visit, and never exposed via a public or guessable URL.

**FR-10.6** Purge events are written to the audit trail.

**FR-10.7** Admin can trigger an early purge of a specific candidate's data on request (to support a data-deletion request), with the action audited.

---

## 6. Non-functional requirements

### NFR-1 — Platform
- **NFR-1.1** Responsive web application serving all three roles from a single codebase.
- **NFR-1.2** Fully usable on a mobile phone or tablet browser at the gate, including portrait orientation and one-handed operation for the check-in flow.
- **NFR-1.3** Photo capture uses the device camera through the browser; the app must degrade with a clear, actionable error if camera permission is denied or unavailable.
- **NFR-1.4** Supported browsers: current and previous major versions of Chrome, Edge and Safari.

### NFR-2 — Performance
- **NFR-2.1** Security dashboard initial load under 3 seconds on an office network.
- **NFR-2.2** Dashboard state updates visible within 30 seconds of a change.
- **NFR-2.3** Overstay detection fires within 1 minute of the effective end time elapsing.
- **NFR-2.4** Photo capture to confirmed check-in completes within 10 seconds.
- **NFR-2.5** The system supports at least 100 registrations and 50 concurrent on-premises visitors per day, with 20 concurrent users.

### NFR-3 — Security
- **NFR-3.1** All traffic over HTTPS.
- **NFR-3.2** Role-based authorisation enforced server-side on every request — never by hiding UI alone.
- **NFR-3.3** Interviewers cannot read or act on another interviewer's visits via any API path.
- **NFR-3.4** All timestamps are set by the server, never accepted from the client, so extension and check-out times cannot be manipulated.
- **NFR-3.5** The extension cap of two is enforced server-side.
- **NFR-3.6** Uploaded images are validated for type and size and stripped of EXIF metadata.
- **NFR-3.7** Protection against the common web vulnerability classes (injection, XSS, CSRF, insecure direct object reference).

### NFR-4 — Reliability and usability
- **NFR-4.1** Target availability 99% during business hours; the gate must not be blocked by the app.
- **NFR-4.2** If the system is unreachable, security falls back to a manual paper register; the operational fallback procedure is documented outside the app.
- **NFR-4.3** The security check-in flow must be completable in under 60 seconds by a guard with no technical training.
- **NFR-4.4** All state labels and alerts use plain, unambiguous language and are distinguishable by more than colour alone (icon plus text), for accessibility.
- **NFR-4.5** Destructive or irreversible actions (check-out, cancel) require confirmation.

### NFR-5 — Auditability
- **NFR-5.1** The audit trail is append-only at the data layer.
- **NFR-5.2** All times stored in UTC and displayed in local site time.

---

## 7. Data model (conceptual)

**User** — id, full name, email, password hash, role (`INTERVIEWER` | `SECURITY` | `ADMIN`), active flag, created at.

**Visit** — id, candidate name, candidate mobile, candidate email, ID proof type, ID proof last 4, position applied for, interview date, scheduled start time, expected duration, expected end time, effective end time, interview location, interviewer (→ User), state, extensions used (0–2), actual check-in time, checked in by (→ User), photo reference, actual check-out time, checked out by (→ User), overstay flagged at, overstay acknowledged by, purged flag, created at, updated at.

**VisitAuditEvent** — id, visit (→ Visit), event type, from state, to state, actor (→ User), actor role, event timestamp, detail / notes. Append-only.

**Notification** — id, recipient (→ User), visit (→ Visit), type (`OVERDUE` | `FINAL_OVERSTAY`), message, read flag, created at, read at.

> Implementation note: the photograph is stored in access-controlled object / file storage; the Visit record holds only a reference, never the image bytes.

---

## 8. Key business rules

- **BR-1** No person may be checked in without a prior registration by an interviewer.
- **BR-2** A photograph captured live at the gate is mandatory for every check-in.
- **BR-3** Check-in is allowed from 60 minutes before the scheduled start until end of day on the interview date.
- **BR-4** Each extension is exactly 15 minutes; maximum two per visit; enforced server-side.
- **BR-5** Only the registering interviewer (or Admin) may extend; security may not.
- **BR-6** Only security (or Admin) may check in or check out; interviewers may not.
- **BR-7** An overstay alert can only be cleared by checking the visitor out.
- **BR-8** Registration details become immutable once the visit is checked in.
- **BR-9** Full ID numbers are never stored — last 4 digits only.
- **BR-10** Candidate personal data and photographs are purged 90 days after the visit date.
- **BR-11** Audit records are never editable or deletable by any role.

---

## 9. Acceptance criteria (representative)

- **AC-1** An interviewer registers a candidate for today; the candidate appears in the security **Expected** list within 30 seconds.
- **AC-2** Security attempts to check in without taking a photo; the system blocks it and states that a photograph is required.
- **AC-3** Security takes a photo and confirms; the visit moves to **Inside**, the photo is visible on the row, and the check-in time and acting guard are recorded.
- **AC-4** Security attempts check-in 90 minutes before the scheduled start; the system blocks it and explains the 60-minute grace window.
- **AC-5** A visit's expected end time passes with the candidate still inside; within one minute the interviewer sees an in-app notification and the row turns amber on the security dashboard.
- **AC-6** The interviewer extends by 15 minutes; the effective end time increases by exactly 15 minutes, the notification clears, and the extension count reads 1.
- **AC-7** After a second extension, the extend action is disabled and the interface states that no extensions remain.
- **AC-8** The second extension expires with the candidate still inside; the visit becomes **OVERSTAY**, is pinned in red at the top of the security dashboard, and the interviewer receives a final notification.
- **AC-9** Security checks the overstay visitor out; the red alert clears, the state becomes **CHECKED_OUT**, and the full sequence is visible in the audit trail.
- **AC-10** An interviewer attempts to view or extend another interviewer's visit by direct URL and is denied by the server.
- **AC-11** A registration never checked in is automatically marked **NO_SHOW** after end of day.
- **AC-12** An Admin filters the visit log by date range and exports CSV; the file contains visit and timing data and no photographs or ID digits.
- **AC-13** A visit dated more than 90 days ago has no candidate name, contact details, ID digits or photograph; the anonymised timing record remains and the purge is recorded in the audit trail.

---

## 10. Open items for decision before build

| # | Item | Notes |
|---|---|---|
| O-1 | Technology stack (frontend framework, backend, database, image storage) | Not yet decided. Constraint: responsive web, single codebase, server-enforced authorisation |
| O-2 | Hosting environment (cloud provider / on-premises) | Affects image storage and scheduled-job design |
| O-3 | Session timeout values for the gate device vs office users | Suggested: longer for gate to avoid shift-time re-logins |
| O-4 | Exact wording of the candidate privacy / consent notice shown at check-in | Requires internal legal / HR sign-off |
| O-5 | Whether "end of day" is a fixed clock time or configurable per site | Affects the no-show job and the check-in window |
| O-6 | Initial Admin account provisioning method | Seed script vs manual setup |
| O-7 | Branding, visual design and any design-system constraints | None supplied |

---

## 11. Future scope (explicitly deferred)

- Additional visitor types: vendors, clients, deliveries, contractors.
- Badge printing and QR-code self check-out at the gate.
- Facial recognition matching the gate photo against the ID document.
- Email, SMS, WhatsApp, Slack or Teams notification channels.
- Native mobile app for security with offline check-in queuing.
- Multiple gates, buildings or site locations.
- Integration with the ATS / HRMS so interview schedules flow in automatically.
- Candidate self-service pre-registration via an emailed link.
- Analytics dashboard: visits per day, overstay rate, average visit duration.
- Blacklist / watchlist of persons denied entry.
- Employee tracking and tailgating detection.

---

## 12. Decision record

Decisions confirmed with the stakeholder on 2026-12-15:

| # | Question | Decision |
|---|---|---|
| D-1 | How does the system learn a candidate has exited? | Security marks check-out at the gate |
| D-2 | User roles and login | Interviewer, Security, Admin; email + password, role-based access |
| D-3 | Registration fields | Full set including ID proof type and last 4 digits only |
| D-4 | Overstay notification channel | **In-app only** (no email / SMS / chat in v1) |
| D-5 | Behaviour after both extensions are used | Flag as OVERSTAY and alert security on their dashboard |
| D-6 | Platform / form factor | Responsive web app; browser camera for photo capture |
| D-7 | Photo and personal data retention | Auto-purge after 90 days; anonymised visit log retained |
| D-8 | Scheduling edge cases | 60-minute grace window, auto no-show, reschedule / cancel while EXPECTED only |
| D-9 | Reporting in v1 | Visit log + immutable audit trail + CSV export (no analytics dashboard) |
