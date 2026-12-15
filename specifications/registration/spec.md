# Registration — Module Specification

> Part of the Visitor & Interview Candidate Tracking System. Derived from `requirement.md` v1.0.

## 1. Purpose

The registration module is the single entry path into the system. It lets an interviewer pre-register an external interview candidate for a specific date, time and location, and it creates the `Visit` record that every downstream module (check-in, visits, overstay, visit-log) acts upon. Because assumption A1 states there is no way into the building through this system without prior registration, this module is the enforcement point for "no record, no entry" (BR-1). It also owns the privacy constraint that only the last 4 digits of a candidate's ID proof are ever captured (BR-9, FR-10.4), and the rule that a registration stops being editable the moment the candidate is checked in (BR-8).

## 2. Requirement coverage

| ID | What this module does for it |
|---|---|
| FR-1.1 | Captures the full candidate registration field set (see §5) with required/optional and validation rules. |
| FR-1.2 | On submit, creates a visit in state `EXPECTED` and computes `expected_end_time = scheduled_start_time + expected_duration`. |
| FR-1.3 | Allows edit, reschedule and cancel only while the visit is `EXPECTED`; details become read-only afterwards. |
| FR-1.4 | Scopes registration visibility so an interviewer sees only their own; Admin sees all. |
| FR-1.5 | Warns (without blocking) on a duplicate active registration for the same mobile or email on the same date. |
| FR-10.4 | Guarantees full ID proof numbers are never captured or stored — last 4 digits only. |
| BR-8 | Makes registration details immutable once the visit is checked in. |
| BR-9 | Stores last 4 ID digits only; no field exists for a full ID number. |
| §3 (Interviewer row) | Register own candidates, edit/cancel/reschedule own pre-check-in, view own expected list. |
| §3 (Admin row) | Register for any interviewer, edit/cancel/reschedule any registration, view all. |
| §7 (Visit) | Populates the registration-owned attributes of the `Visit` entity. |
| AC-1 | A candidate registered for today appears in the security **Expected** list within 30 seconds. |
| D-3 | Implements the agreed registration field set including ID proof type and last 4 digits only. |
| O-1 | Stack undecided — this spec defines behaviour and contracts only, no technology choices. |

## 3. Roles and permissions

| Capability | Interviewer | Security | Admin |
|---|:--:|:--:|:--:|
| Register a candidate | ✔ (own only) | ✘ | ✔ (any interviewer) |
| Edit / cancel / reschedule a registration | ✔ (own, pre-check-in) | ✘ | ✔ (any) |
| View registrations / today's expected list | ✔ (own only) | ✔ (all, read-only via the gate dashboard) | ✔ (all) |

Security has no registration-authoring rights at all; walk-in registration by security is explicitly out of scope (§2.2). Every one of these checks is enforced server-side on each request, not by hiding interface elements (NFR-3.2), and an interviewer must not be able to read or act on another interviewer's registration through any path (NFR-3.3, AC-10) — those controls are owned by `auth`.

## 4. Functional behaviour

**Creating a registration.** An authenticated interviewer submits the field set in §5 (FR-1.1). The interviewer field is auto-filled from the logged-in user; an Admin may instead select any interviewer as the owner of the visit (FR-1.1, §3). Mobile number and email are validated for format, ID proof type is chosen from the fixed list (Aadhaar / PAN / Passport / Driving Licence / Voter ID / Other), and the interview date must be today or a future date — past dates are rejected (FR-1.1).

**On submission** the system creates a `Visit` in state `EXPECTED` and computes `expected_end_time` as scheduled start plus expected duration (FR-1.2). The newly created visit is immediately visible on the security gate dashboard's Expected list; AC-1 requires it to appear within 30 seconds, which the `check-in` dashboard's near-real-time refresh satisfies (FR-2.6, NFR-2.2). Creation is written to the audit trail as a *registration created* event (FR-9.3).

**Duplicate warning.** If the same candidate mobile number or email already has an active registration on the same interview date, the system shows a warning so the interviewer can catch an accidental duplicate. The warning is advisory only — the interviewer may confirm and proceed (FR-1.5).

**Editing and rescheduling.** While the visit is `EXPECTED`, the owning interviewer (or an Admin) may edit any field, including rescheduling the date, start time or duration; changing start time or duration recomputes `expected_end_time` (FR-1.2, FR-1.3). Each edit is recorded as a *registration edited* audit event capturing the acting user and their role, so prior values remain visible even though the current record is overwritten (FR-1.3, FR-9.3).

**Cancelling.** While the visit is `EXPECTED`, the owning interviewer or an Admin may cancel it, moving the visit to the terminal `CANCELLED` state (§4, FR-1.3). Cancellation is irreversible and therefore requires an explicit confirmation step (NFR-4.5) and is written to the audit trail as *registration cancelled* (FR-9.3).

**Immutability after check-in.** Once `check-in` moves the visit out of `EXPECTED`, registration details become read-only for every role, including Admin (FR-1.3, BR-8). Edit, reschedule and cancel actions must be refused server-side, not merely hidden. A candidate who returns needs a brand new registration, because `CHECKED_OUT` is terminal (§4.2).

**Visibility.** An interviewer's registration lists — upcoming, today's and historical — contain only visits where they are the registering interviewer (FR-1.4). Admin sees all registrations (FR-1.4, §3).

**ID handling.** The interface offers no field capable of holding a full ID number; only the last 4 digits are requested, accepted and persisted (FR-1.1, FR-10.4, BR-9). These digits are shown to the guard at check-in for verification (FR-3.2) and are excluded from CSV export (FR-9.5) and purged at 90 days (FR-10.1) — both handled by `export` and `data-retention` respectively.

## 5. Data touched

This module creates and maintains the registration-owned attributes of the `Visit` entity (§7): candidate name, candidate mobile, candidate email, ID proof type, ID proof last 4, position applied for, interview date, scheduled start time, expected duration, expected end time, effective end time (initialised to expected end time), interview location, interviewer reference, state (initialised to `EXPECTED`), extensions used (initialised to 0), created at and updated at. It never writes check-in, check-out, photo, overstay or purge attributes.

The FR-1.1 field table, reproduced in full:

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

It also emits `VisitAuditEvent` records (registration created / edited / cancelled) through `audit-trail`, and reads `User` records to resolve the interviewer.

## 6. Rules and constraints

- Every field in §5 is mandatory; a submission missing any of them is rejected (FR-1.1).
- Mobile number and email must pass format validation (FR-1.1). The exact format rules are not specified in requirement.md and must be confirmed before build.
- Interview date must be today or later; past dates are rejected (FR-1.1).
- `expected_end_time` is always derived, never entered directly (FR-1.2).
- Full ID proof numbers are never captured or stored, in any field, log or export (FR-10.4, BR-9).
- Edit, reschedule and cancel are permitted only in state `EXPECTED` (FR-1.3); after check-in the record is immutable for all roles (BR-8).
- An interviewer may act only on their own registrations; Admin may act on any (FR-1.4, §3, NFR-3.3).
- Security may never create or amend a registration (§3); there is no walk-in path (§2.2, BR-1).
- A duplicate mobile/email on the same date produces a warning, never a block (FR-1.5).
- Cancellation is irreversible and must be confirmed (NFR-4.5); `CANCELLED` is terminal (§4.2).
- All registration mutations are audited with event type, server timestamp, acting user and role, and before/after state (FR-9.3), and audit entries are never editable (FR-9.4, BR-11).
- All timestamps are server-set, never accepted from the client (NFR-3.4), and stored in UTC, displayed in local site time (NFR-5.2).
- **Open:** the technology stack is undecided (O-1) — this specification names no language, framework, datastore or storage service.
- **Open:** whether "end of day" is a fixed clock time or configurable per site (O-5) affects how far ahead a same-day registration may be made useful to `check-in`; this is not decided here.

## 7. Dependencies on other modules

- **auth** — authenticates the user, supplies the acting identity and role, and enforces ownership scoping on every registration request.
- **visits** — owns the visit state machine; registration is the only creator of a visit and sets its initial `EXPECTED` state, and must defer to `visits` for the legality of the `EXPECTED → CANCELLED` transition.
- **audit-trail** — receives registration created / edited / cancelled events.
- **users** — provides the interviewer records that a registration is assigned to, including the Admin's ability to select another interviewer.
- **check-in** — consumes `EXPECTED` registrations, displays the registered details and ID last 4 for gate verification, and by checking in triggers this module's immutability rule.
- **no-show** — consumes registrations that remain `EXPECTED` past their date.
- **visit-log** — presents registrations and their outcomes in historical views, scoped by the same ownership rules.
- **data-retention** — purges the candidate personal fields this module captures, 90 days after the visit date.
- **export** — excludes the ID proof digits captured here from CSV output.
- **scheduler** — not used by this module directly; registration creates no timed work of its own.

## 8. Acceptance criteria

Restated from §9:

- **AC-1** — An interviewer registers a candidate for today; the candidate appears in the security **Expected** list within 30 seconds.
- **AC-10** (partial, as it applies to registrations) — An interviewer attempting to view or act on another interviewer's visit by direct URL is denied by the server.

Derived from the FRs this module covers:

1. Submitting the complete field set creates a visit in state `EXPECTED` and nothing else; no other state is reachable from registration (FR-1.2).
2. A registration with scheduled start 10:00 and expected duration 45 minutes has `expected_end_time` of 10:45; changing the duration to 60 while still `EXPECTED` recomputes it to 11:00 (FR-1.2, FR-1.3).
3. A registration submitted with an interview date earlier than today is rejected with a clear message (FR-1.1).
4. A submission missing any required field, or with a malformed mobile number or email, is rejected (FR-1.1).
5. The interface offers no input for a full ID number, and a stored registration contains at most 4 ID digits (FR-10.4, BR-9).
6. Registering a candidate whose mobile number already has an active registration on the same date shows a duplicate warning, and confirming it still creates the registration (FR-1.5).
7. An interviewer editing their own `EXPECTED` registration succeeds; the same edit attempted after the visit is checked in is refused server-side for both the interviewer and an Admin (FR-1.3, BR-8).
8. Cancelling an `EXPECTED` registration requires confirmation and moves it to `CANCELLED`; cancelling a checked-in visit is refused (FR-1.3, NFR-4.5).
9. An interviewer's registration list contains only their own records; an Admin's contains all (FR-1.4).
10. A security user has no route — interface or server — to create, edit or cancel a registration (§3).
11. Create, edit and cancel each produce exactly one audit event recording event type, server timestamp, acting user and role, and before/after state (FR-9.3).
