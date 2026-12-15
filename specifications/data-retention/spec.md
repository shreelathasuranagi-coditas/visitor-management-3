# Data Retention — Module Specification

> Part of the Visitor & Interview Candidate Tracking System. Derived from `requirement.md` v1.0.

## 1. Purpose

This module owns the privacy lifecycle of candidate data. A candidate is an external person who passes through the gate once; the company has a security reason to hold their photograph and personal details for a limited period, and no reason to hold them forever. The module therefore enforces a hard 90-day limit on candidate photographs and personal details, converts the visit into an anonymised record that is kept indefinitely for reporting, and makes every purge visible in the audit trail (FR-10, D-7).

It also carries the two standing privacy constraints that apply outside purge time: full ID numbers are never captured or stored (FR-10.4, BR-9), and photographs live in access-controlled storage reachable only by authorised, authenticated users (FR-10.5). It is the module that defines the consent notice shown at the gate (FR-10.3), although the notice is rendered by `check-in`.

## 2. Requirement coverage

| ID | What this module does for it |
|---|---|
| FR-10.1 | Defines and executes the permanent purge of candidate photographs and personal details 90 days after the visit date. |
| FR-10.2 | Defines the anonymised visit record retained indefinitely, and exactly which fields survive. |
| FR-10.3 | Defines the consent / privacy notice content and the guard confirmation shown at check-in. |
| FR-10.4 | Enforces that full ID proof numbers are never captured or stored — last 4 digits only. |
| FR-10.5 | Requires photographs in access-controlled storage, served only to permitted authenticated users, never via a public or guessable URL. |
| FR-10.6 | Writes a *record purged* audit event for every purge, scheduled or early. |
| FR-10.7 | Provides the Admin-triggered early purge of a specific candidate's data, itself audited. |
| BR-9 | Business-rule statement that full ID numbers are never stored. |
| BR-10 | Business-rule statement of the 90-day purge of personal data and photographs. |
| D-7 | Implements the confirmed decision: auto-purge after 90 days, anonymised visit log retained. |
| AC-13 | A visit older than 90 days retains no candidate name, contact details, ID digits or photograph; the anonymised record and the purge audit event remain. |
| O-1 | Stack undecided — no storage or job technology is named here. |
| O-2 | Hosting undecided — affects where photographs physically live and how the purge job runs. |

## 3. Roles and permissions

| Capability | Interviewer | Security | Admin |
|---|:--:|:--:|:--:|
| Trigger an early purge for a deletion request | ✘ | ✘ | ✔ |
| View a photograph | ✔ (own visits only) | ✔ (today's and historical visits) | ✔ (all) |
| Prevent, delay or reverse a scheduled purge | ✘ | ✘ | ✘ |
| View purge events in the audit trail | ✘ | ✘ | ✔ |

The scheduled purge has no human actor — it runs unattended and cannot be opted out of by any role (FR-10.1, BR-10). Only an Admin may bring a purge forward (FR-10.7). Photograph visibility follows the visit visibility rules already defined in §3: an interviewer sees only their own visits (FR-1.4, NFR-3.3), Security and Admin see all (FR-9.1); this module adds that the image is never served to an unauthenticated or unpermitted requester (FR-10.5).

## 4. Functional behaviour

**Scheduled purge.** A scheduled job permanently purges candidate photographs and personal details 90 days after the visit date (FR-10.1, BR-10, D-7). The job is run by `scheduler`; this module owns what the purge does. Eligibility is determined by the interview date of the visit, not by the check-in time or the record's creation time, and it applies regardless of the visit's final state — an unattended `NO_SHOW` or `CANCELLED` visit carries personal data too and is purged on the same clock. Purging is permanent: the data is destroyed, not hidden, and cannot be restored by any role (FR-10.1).

**Anonymisation.** After purge the visit record remains and is retained indefinitely for reporting; the candidate becomes non-identifiable (FR-10.2). The surviving and removed field sets are listed in §5. The visit is marked with its purged flag (§7) so that interfaces can render the record as anonymised rather than appearing to have lost data, and so a second purge pass does no work.

**Early purge on request.** An Admin can trigger an early purge of a specific candidate's data to support a data-deletion request (FR-10.7). An early purge performs exactly the same field removal and anonymisation as the scheduled purge — it only changes the timing — and is written to the audit trail with the acting Admin recorded (FR-10.6, FR-10.7). Because the action is irreversible it requires an explicit confirmation step (NFR-4.5).

**Purge auditing.** Every purge, scheduled or Admin-triggered, writes a *record purged* event to the audit trail (FR-10.6, FR-9.3). The event records the event type, the server timestamp, and the acting party — the Admin for an early purge, the system job for the scheduled one — together with the visit reference. The event must not restate any of the data it destroyed, otherwise the purge would be defeated by its own audit entry (FR-10.2). Audit events themselves are never purged and never editable (FR-9.4, NFR-5.1).

**Consent notice at check-in.** At check-in the screen displays a consent / privacy notice explaining that a photograph is being taken for security purposes and will be retained for 90 days; the guard confirms that the candidate has been shown it before the check-in can be completed (FR-10.3). This module owns the notice content and the retention statement it makes; `check-in` renders it and records the guard's confirmation as part of the check-in action. The exact wording is **not settled** — O-4 reserves it for internal legal / HR sign-off, so this spec fixes the notice's purpose and placement but not its text.

**Never storing full ID numbers.** The system captures only the last 4 digits of a candidate's ID proof, at registration and anywhere else (FR-10.4, BR-9, D-3). There is no field, input, import path or export column anywhere in the system capable of holding a full ID number, so there is nothing for a purge to remove beyond the four digits themselves. Those four digits are classed as personal detail and are purged at 90 days (FR-10.1).

**Photograph storage and access.** Photographs are held in access-controlled storage; the visit record holds only a reference, never the image bytes (§7). An image is served only to an authenticated user with permission to view that visit, and never through a public or guessable URL (FR-10.5). Operationally this is owned by `photo-storage`; this module sets the retention and access policy it must satisfy, and requires that the purge removes the stored image itself, not merely the reference on the visit. Photographs are excluded from the CSV export (FR-9.5).

## 5. Data touched

Per FR-10.1 and FR-10.2, applied to the `Visit` entity of §7.

**Purged at 90 days (permanently removed):**

| Field | Source requirement |
|---|---|
| Photograph (the stored image itself, plus the photo reference on the visit) | FR-10.1, FR-10.5 |
| Candidate full name | FR-10.1 |
| Candidate mobile number | FR-10.1 |
| Candidate email address | FR-10.1 |
| ID proof type | FR-10.1 |
| ID proof last 4 digits | FR-10.1, FR-10.4 |

**Retained indefinitely (the anonymised visit record, FR-10.2):**

| Field | Source requirement |
|---|---|
| Visit ID | FR-10.2 |
| Interview date | FR-10.2 |
| Scheduled times — scheduled start, expected duration, expected end time, effective end time | FR-10.2 ("scheduled times") |
| Actual times — actual check-in time, actual check-out time | FR-10.2 ("actual times") |
| Extensions used | FR-10.2 |
| Final state | FR-10.2 |
| Interviewer | FR-10.2 |
| Interview location | FR-10.2 |

**Also written by this module:** the `Visit` purged flag (§7) and the record's updated-at timestamp.

**Not written, but read:** the `VisitAuditEvent` append path (to record the purge) and the `User` record of the acting Admin for an early purge.

**Fields whose treatment requirement.md does not state.** Several `Visit` attributes in §7 appear in neither the FR-10.1 removal list nor the FR-10.2 retention list: position applied for, checked in by, checked out by, overstay flagged at, overstay acknowledged by, created at and updated at. None of them is one of the personal details FR-10.1 enumerates, and none identifies the candidate, but the requirement does not say explicitly that they survive. **This is unresolved in v1.0 and must be confirmed before build rather than decided here.**

## 6. Rules and constraints

- Candidate personal data and photographs are purged 90 days after the visit date (FR-10.1, BR-10, D-7). The clock runs from the interview date.
- The purge is permanent and irreversible; no role, including Admin, can prevent, delay or undo it (FR-10.1).
- After purge the anonymised visit record is retained indefinitely and the candidate is non-identifiable (FR-10.2).
- Full ID proof numbers are never captured or stored anywhere — last 4 digits only (FR-10.4, BR-9).
- The check-in consent notice must state that a photograph is being taken for security purposes and retained for 90 days, and the guard must confirm the candidate has been shown it (FR-10.3). Its exact wording is open (O-4).
- Photographs are stored in access-controlled storage, served only to authenticated users permitted to view that visit, never via a public or guessable URL (FR-10.5).
- Every purge is written to the audit trail (FR-10.6), and the purge event carries no candidate-identifying data (FR-10.2).
- An Admin-triggered early purge is identical in effect to the scheduled purge and is audited with the acting Admin (FR-10.7, FR-10.6).
- Purging removes the image from storage as well as the reference on the visit record (FR-10.1, §7).
- Audit events are never purged and never deleted (FR-9.4, BR-11, NFR-5.1).
- Purge timing is evaluated against UTC-stored timestamps and presented in local site time (NFR-5.2, A5).
- Where the purge job physically runs and where images physically live both depend on the undecided hosting environment (O-2) and stack (O-1); neither is settled here.

## 7. Dependencies on other modules

- `scheduler` — runs the recurring 90-day purge job; this module supplies the eligibility rule and the purge action.
- `audit-trail` — receives the *record purged* event for every purge (FR-10.6).
- `photo-storage` — holds the images and enforces access-controlled, non-guessable serving (FR-10.5); deletes the image on purge.
- `visits` — owns the `Visit` entity whose fields are removed or retained.
- `registration` — the capture point that must never offer a full ID number field (FR-10.4, BR-9).
- `check-in` — renders the consent notice and records the guard's confirmation (FR-10.3).
- `visit-log` — must render purged visits as anonymised records without implying data loss (FR-10.2).
- `export` — CSV excludes photographs and ID digits, and must tolerate purged visits (FR-9.5).
- `auth` — authenticates and authorises the Admin performing an early purge, and gates photograph access.
- `users` — supplies the Admin identity recorded on an early purge.

## 8. Acceptance criteria

Restated from §9:

- **AC-13** — A visit dated more than 90 days ago has no candidate name, contact details, ID digits or photograph; the anonymised timing record remains and the purge is recorded in the audit trail.
- **AC-12** (partial, shared with `export`) — An exported CSV contains visit and timing data and no photographs or ID digits.

Derived from the requirements this module covers:

1. A visit whose interview date is 90 days in the past has its photograph, candidate name, mobile, email, ID proof type and ID last 4 digits permanently removed (FR-10.1).
2. The same visit still returns its visit ID, date, scheduled and actual times, extensions used, final state, interviewer and location (FR-10.2).
3. The stored image for a purged visit is no longer retrievable from storage, not merely unreferenced (FR-10.1, FR-10.5).
4. Purge applies to visits in every final state, including `NO_SHOW` and `CANCELLED`, on the same 90-day clock (FR-10.1).
5. A purged visit is purged only once; a later run leaves it unchanged (FR-10.1).
6. An Admin triggers an early purge on a named visit; the same fields are removed immediately and an audit event records the acting Admin (FR-10.7, FR-10.6).
7. A non-Admin attempting an early purge by any route is denied server-side (§3, NFR-3.2).
8. The check-in screen cannot be completed without the guard confirming the candidate was shown the consent notice stating the photograph's security purpose and 90-day retention (FR-10.3).
9. No interface, request payload or stored field anywhere accepts or holds more than 4 ID digits (FR-10.4, BR-9).
10. A photograph request from an unauthenticated user, or from an interviewer who does not own the visit, is refused; no URL for the image works without authorisation (FR-10.5, NFR-3.3).
11. Every purge produces exactly one audit event, and that event contains no candidate name, contact detail or ID digits (FR-10.6, FR-10.2).
