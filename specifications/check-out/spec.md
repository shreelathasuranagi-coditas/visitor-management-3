# Check-Out — Module Specification

> Part of the Visitor & Interview Candidate Tracking System. Derived from `requirement.md` v1.0.

## 1. Purpose

Check-out is how the system learns that a visitor has left the premises (D-1). A security guard, working from the Inside list at the gate, confirms that a named visitor is leaving; the visit moves to the terminal state `CHECKED_OUT`, the departure time and acting guard are recorded, and the visitor disappears from the "who is in the building right now" view. Check-out is also the only action that closes an overstay escalation (BR-7). The module therefore carries the success criterion that no visit remains open at end of day without an explicit check-out or a logged overstay (§1.3).

## 2. Requirement coverage

| ID | What this module does for it |
|---|---|
| FR-4.1 | Security performs check-out from the Inside list when the visitor leaves. |
| FR-4.2 | Requires an explicit confirmation step before check-out is applied. |
| FR-4.3 | Records `actual_check_out_time` (server time), the acting security user, and sets the state to `CHECKED_OUT`. |
| FR-4.4 | Allows check-out from `CHECKED_IN`, `OVERDUE`, `EXTENDED` and `OVERSTAY`. |
| FR-4.5 | Clears the red overstay alert, closes the escalation, and records the resolution in the audit trail. |
| BR-6 | Only Security (or Admin) may check a visitor out; Interviewers may not. |
| BR-7 | An overstay alert can only be cleared by checking the visitor out. |
| NFR-4.5 | Check-out, being irreversible, requires confirmation. |
| AC-9 | Checking out an overstay visitor clears the red alert, sets `CHECKED_OUT`, and leaves the full sequence visible in the audit trail. |
| §4.2 | Implements the check-out transitions and the terminal nature of `CHECKED_OUT`. |
| §7 | Writes the check-out fields of the Visit record (state, check-out time, checked out by). |
| D-1 | Security marking check-out at the gate is the mechanism by which exit is recorded. |

## 3. Roles and permissions

- **Security** — may check out any visitor currently on premises (§3, BR-6).
- **Admin** — may check out any visit (§3, BR-6).
- **Interviewer** — may not check anyone out, through the interface or any direct request path (§3, BR-6, NFR-3.2, NFR-3.3).

Authorisation is enforced server-side on every request, never by hiding UI alone (NFR-3.2). An Interviewer must also not be able to act on another interviewer's visit by any path (NFR-3.3, AC-10).

## 4. Functional behaviour

**Initiation.** The guard works from the Inside list of the security dashboard, which is the authoritative view of who is on premises (FR-4.1, FR-2.3). Each row carries the candidate name, photo thumbnail, interviewer, location, scheduled times and current state, so the guard can identify the departing person before acting (FR-2.2). A check-out action is offered on rows in an on-premises state and on no other row.

**Eligible states.** Check-out is permitted from `CHECKED_IN`, `OVERDUE`, `EXTENDED` and `OVERSTAY` (FR-4.4, §4.2) — that is, from every on-premises state, explicitly including `OVERSTAY` (§4.2 rules). A check-out request against a visit in `EXPECTED`, `CANCELLED`, `NO_SHOW` or `CHECKED_OUT` is rejected server-side with a clear message; these are not on-premises states, and `CHECKED_OUT`, `CANCELLED` and `NO_SHOW` are terminal (§4.2).

**Confirmation.** Check-out requires an explicit confirmation step to prevent accidental taps on a touch device at the gate (FR-4.2, NFR-4.5). The confirmation names the candidate being checked out, so a mis-tap on a neighbouring row is visible before it is committed. Only the confirming action applies the change; dismissing it leaves the visit untouched.

**Applying check-out.** On confirmation the system, as one atomic action: records `actual_check_out_time` from server time, never a client-supplied time (FR-4.3, NFR-3.4); records the acting security user as `checked out by` (FR-4.3); and sets the state to `CHECKED_OUT` (FR-4.3). A `checked out` audit event is written with event type, before / after state, acting user and role, and server timestamp (FR-9.3).

**Terminal state.** `CHECKED_OUT` is terminal: the visit cannot be reopened, and a candidate returning to the premises requires a new registration (§4.2 rules). The row leaves the Inside list and appears under Completed on the dashboard (FR-2.1), and the visit is no longer evaluated for overdue or overstay transitions (FR-5.1 applies to on-premises visits only).

**Closing an overstay.** When the visit being checked out is in `OVERSTAY`, check-out additionally clears the red alert from the security dashboard and closes the escalation, with the resolution recorded in the audit trail (FR-4.5, AC-9). This is the only way the alert can be cleared: a security acknowledgement records that someone is acting on it but does not end the alert state (FR-7.4, FR-7.3, BR-7). After check-out, the audit trail shows the full sequence — check-in, each extension granted, marked overdue, marked overstay, any acknowledgement, and finally checked out (FR-9.3, AC-9). Checking out a visit in `OVERDUE` or `EXTENDED` likewise stops further overdue escalation and clears any related interviewer notification, which persists only until the visit is checked out or acted upon (FR-5.4).

**Gate usability.** The flow runs on a phone or tablet browser at the gate (NFR-1.2), in plain language with states distinguishable by more than colour alone (NFR-4.4). If the system is unreachable the gate falls back to the documented manual paper register rather than blocking departure (NFR-4.1, NFR-4.2).

## 5. Data touched

Reads, from the Visit record: candidate name, photo reference, interviewer, interview location, state, scheduled and effective end times, overstay flagged at.

Writes, to the Visit record: state (`CHECKED_IN` | `OVERDUE` | `EXTENDED` | `OVERSTAY` → `CHECKED_OUT`), actual check-out time, checked out by, updated at.

Writes, append-only: one `checked out` VisitAuditEvent carrying event type, from / to state, actor and actor role, server timestamp and detail, including the resolution of the escalation where the prior state was `OVERSTAY` (FR-4.5, FR-9.3, NFR-5.1).

Total time on premises is derived from the recorded check-in and check-out times for the visit log (FR-9.2); it is not separately stored by this module. All times are stored in UTC and displayed in local site time (NFR-5.2, A5).

## 6. Rules and constraints

- Check-out is permitted only from `CHECKED_IN`, `OVERDUE`, `EXTENDED` or `OVERSTAY` (FR-4.4, §4.2).
- Check-out from `OVERSTAY` is explicitly allowed and is the required route out of an escalation (§4.2, BR-7).
- `CHECKED_OUT` is terminal; a checked-out visit cannot be reopened, and a returning candidate needs a new registration (§4.2).
- An explicit confirmation step is mandatory because the action is irreversible (FR-4.2, NFR-4.5).
- Only Security or Admin may check out; Interviewers may not, on any request path (BR-6, NFR-3.2, NFR-3.3).
- `actual_check_out_time` is set by the server and never accepted from the client, so departure times cannot be manipulated (FR-4.3, NFR-3.4).
- An overstay alert can be cleared only by check-out; acknowledgement does not clear it (BR-7, FR-7.3, FR-7.4).
- The check-out audit event is immutable and cannot be edited or deleted by any role, including Admin (BR-11, FR-9.4).
- The system has no self-service or automated exit detection; exit is recorded only by a security check-out at the gate (D-1), and QR-code self check-out is explicitly future scope (§11).
- The technology stack is undecided (O-1); this specification states behaviour and contracts only.

## 7. Dependencies on other modules

- **auth** — authenticates the guard and supplies the role used for server-side authorisation of every check-out request.
- **security-dashboard** — provides the Inside list the action is initiated from, and reflects the row moving to Completed and the red alert clearing.
- **visits** — owns the Visit record and the state machine; this module requests the transition to the terminal `CHECKED_OUT` state.
- **check-in** — establishes the on-premises state and the check-in time this module closes against.
- **overstay** — raises the escalation that check-out closes; stops evaluating the visit once it is checked out.
- **extensions** — a visit in `EXTENDED` may be checked out directly; no further extension is possible afterwards.
- **notifications** — overdue and final-overstay notifications persist until the visit is checked out (FR-5.4), so check-out resolves them.
- **audit-trail** — records the immutable `checked out` event and holds the full sequence reviewed after an overstay.
- **visit-log** — displays actual check-out time and total time on premises for completed visits.
- **data-retention** — purges candidate details and the photograph 90 days after the visit date; the anonymised timing record, including check-out time, is retained.

## 8. Acceptance criteria

Restated from §9:

- **AC-9** Security checks the overstay visitor out; the red alert clears, the state becomes `CHECKED_OUT`, and the full sequence is visible in the audit trail.

Derived from the requirements this module covers:

- A check-out action is available on rows of the Inside list and is initiated from there (FR-4.1).
- Check-out is never applied on a single tap: an explicit confirmation naming the candidate must be accepted first, and dismissing it leaves the visit unchanged (FR-4.2, NFR-4.5).
- A confirmed check-out records `actual_check_out_time` as server time and the acting security user, and sets the state to `CHECKED_OUT` (FR-4.3, NFR-3.4).
- Check-out succeeds from each of `CHECKED_IN`, `OVERDUE`, `EXTENDED` and `OVERSTAY` (FR-4.4).
- A check-out request against a visit in `EXPECTED`, `CANCELLED`, `NO_SHOW` or already `CHECKED_OUT` is rejected server-side (§4.2, NFR-3.2).
- A checked-out visit cannot be reopened by any role; returning the same candidate requires a new registration (§4.2).
- Checking out an `OVERSTAY` visit removes it from the pinned red alerts on the security dashboard and the escalation is recorded as resolved in the audit trail (FR-4.5, BR-7).
- A security acknowledgement of an overstay alert, without check-out, leaves the alert active (BR-7, FR-7.4).
- An Interviewer's attempt to check a visitor out is denied by the server, whoever registered the visit (BR-6, NFR-3.2, NFR-3.3).
- After check-out, the visit no longer appears in the Inside list and appears under Completed (FR-2.1, FR-2.3).
- A completed check-out produces exactly one immutable `checked out` audit event with acting user, role, server timestamp and the before / after state (FR-9.3, FR-9.4).
