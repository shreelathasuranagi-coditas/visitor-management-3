# No-Show — Module Specification

> Part of the Visitor & Interview Candidate Tracking System. Derived from `requirement.md` v1.0.

## 1. Purpose

A registration that is never used is as much a loose end as a visitor who never leaves. If a candidate is registered for a date and simply does not arrive, the visit would otherwise sit in `EXPECTED` forever, polluting the gate's expected list and leaving the day's record open. One of the success criteria (§1.3) is that no visit remains in an open state at end of day without an explicit check-out or a logged overstay; this module closes the other open case — arrival that never happened.

Its job is narrow: once the day is over, every visit still in `EXPECTED` on a past date becomes `NO_SHOW`, a terminal state, silently and with no notification (FR-8.1, FR-8.2). The resulting records remain visible in visit history so an interviewer or Admin can see that the candidate did not turn up.

## 2. Requirement coverage

| ID | What this module does for it |
|---|---|
| FR-8.1 | Defines the end-of-day transition of any visit still in `EXPECTED` on a past date to `NO_SHOW`. |
| FR-8.2 | Makes no-shows visible in the interviewer's and Admin's visit history, and sends no notification. |
| §4 (`NO_SHOW` state) | Owns the state's meaning, its single entry transition from `EXPECTED`, and its terminal nature. |
| AC-11 | A registration never checked in is automatically marked `NO_SHOW` after end of day. |
| O-5 | Flags that whether "end of day" is a fixed clock time or configurable per site is undecided; this spec does not decide it. |
| O-1 | Stack undecided — behaviour and contracts only. |

## 3. Roles and permissions

| Capability | Interviewer | Security | Admin |
|---|:--:|:--:|:--:|
| Mark a visit `NO_SHOW` manually | ✘ | ✘ | ✘ |
| View own no-show visits | ✔ (own only) | ✔ (all, in the Completed group) | ✔ (all) |
| Reopen or reverse a `NO_SHOW` | ✘ | ✘ | ✘ |

There is no manual no-show action for any role. The transition is made only by the scheduled end-of-day process (FR-8.1); the alternative path for a registration that is called off before the date is cancellation by the interviewer or Admin while the visit is still `EXPECTED` (§4, FR-1.3), which is a different state and a different module. Viewing follows the standard visibility rules: interviewers see only their own visits, Security and Admin see all (FR-1.4, FR-9.1, §3).

## 4. Functional behaviour

**The end-of-day sweep.** A scheduled end-of-day process selects every visit that is still in state `EXPECTED` whose interview date is in the past, and moves each one to `NO_SHOW` (FR-8.1). The job is run by `scheduler`; this module owns the selection rule and the transition. The state change is server-side and server-timestamped (NFR-3.4), and is written to the audit trail as a *marked no-show* event with the before state `EXPECTED`, the after state `NO_SHOW`, and the system job as the acting party (FR-9.3).

**No notification.** Nothing is sent to anyone. The interviewer receives no in-app notification, Security receives no dashboard alert, and no `Notification` record is created (FR-8.2). This is deliberate: a no-show is an absence of risk, unlike an overstay. The only trace is the state change, the audit event, and the row in visit history.

**Visibility after the sweep.** No-shows appear in the interviewer's and the Admin's visit history (FR-8.2) through `visit-log`, which shows final state per visit (FR-9.2) and can be filtered by state (FR-9.1). On the security gate dashboard, a no-show falls into the **Completed** group alongside checked-out and cancelled visits (FR-2.1) — it is no longer expected and was never inside, so it must disappear from the Expected list once the sweep has run.

**Terminal state.** `NO_SHOW` is terminal (§4.2). Once set, a visit can never be checked in, cancelled, extended, reopened or returned to `EXPECTED` by any role, including Admin. A candidate who later arrives on another day needs a new registration, exactly as for a checked-out visit (§4.2). Check-in is in any case only possible against an `EXPECTED` visit (FR-3.8), so the terminal rule and the check-in guard reinforce each other.

**Relationship to the check-in grace window.** Check-in is permitted from 60 minutes before the scheduled start until end of day on the interview date (FR-3.7, BR-3). The no-show sweep therefore must not run before that window closes, or it would mark visits absent while they could still legitimately arrive. Both the closing edge of the check-in window and the trigger point of this job are governed by the same "end of day" definition, which is why they must resolve to the same value.

**"End of day" is undecided (O-5).** Requirement.md does not state whether end of day is a fixed clock time or configurable per site; O-5 lists this as an open item precisely because it affects both the no-show job and the check-in window. This spec therefore fixes the behaviour — a visit still `EXPECTED` after the day's close becomes `NO_SHOW` — but deliberately does **not** fix the time. Until O-5 is decided, the end-of-day boundary must be treated as a single named value resolved outside this module and consumed identically by `no-show`, `scheduler` and `check-in`; whether that value is one site-wide constant or a per-site setting is not decided here.

**Late or missed runs.** Because selection is "still `EXPECTED` on a past date" rather than "registered for yesterday" (FR-8.1), a run that is missed or delayed still catches everything outstanding when it next executes; no visit is skipped permanently. All date and time comparisons use UTC-stored values rendered in local site time (NFR-5.2, A5).

## 5. Data touched

**Written on the `Visit` record (§7):** state (`EXPECTED` → `NO_SHOW`) and updated at. No other field is touched — scheduled times, interviewer, location, candidate details and extensions used are left exactly as registered, and no check-in, check-out, photo or overstay attribute is set, because none of those events occurred.

**Read on the `Visit` record:** state and interview date, for selection.

**Appended:** one `VisitAuditEvent` (§7) per transition — event type *marked no-show*, from state `EXPECTED`, to state `NO_SHOW`, server timestamp, acting party, via `audit-trail` (FR-9.3).

**Never written:** the `Notification` entity (FR-8.2), the `User` entity, and any photograph.

Candidate personal data on a no-show visit is still subject to the 90-day purge, since purge eligibility is driven by the interview date and not by the visit's outcome (FR-10.1).

## 6. Rules and constraints

- Only a visit in `EXPECTED` on a past date is eligible; any visit that reached `CHECKED_IN`, `CHECKED_OUT`, `CANCELLED` or any other state is never touched (FR-8.1, §4.2).
- The transition is made exclusively by the scheduled process — there is no manual no-show action for any role (FR-8.1).
- No notification of any kind is produced (FR-8.2, FR-5.5).
- `NO_SHOW` is terminal; it cannot be reversed, reopened or transitioned out of by any role including Admin (§4.2).
- A returning candidate requires a new registration (§4.2).
- Every transition is recorded in the append-only audit trail and that record cannot later be edited or deleted (FR-9.3, FR-9.4, BR-11, NFR-5.1).
- The sweep must not run before the check-in grace window closes at end of day on the interview date (FR-3.7, BR-3).
- Timestamps are server-set and stored in UTC, displayed in local site time (NFR-3.4, NFR-5.2, A5).
- The definition of "end of day" — fixed clock time versus configurable per site — is **open (O-5)** and is not decided by this specification.
- The technology stack is undecided (O-1); this spec names no implementation.

## 7. Dependencies on other modules

- `scheduler` — runs the end-of-day job that invokes this module; owns timing, retries and missed-run behaviour.
- `visits` — owns the `Visit` entity and the state machine; this module performs one transition within it.
- `audit-trail` — receives the *marked no-show* event.
- `check-in` — shares the end-of-day boundary as the close of the grace window (FR-3.7); after the sweep, a no-show visit can no longer be checked in.
- `security-dashboard` — moves no-show visits out of Expected and into the Completed group (FR-2.1).
- `visit-log` — surfaces no-shows in interviewer and Admin history, filterable by state (FR-8.2, FR-9.1).
- `notifications` — explicitly not invoked; no notification is raised for a no-show (FR-8.2).
- `registration` — the cancellation path for a call-off before the date, which is a different outcome from a no-show (FR-1.3).
- `data-retention` — purges candidate data on no-show visits on the same 90-day clock (FR-10.1).

## 8. Acceptance criteria

Restated from §9:

- **AC-11** — A registration never checked in is automatically marked `NO_SHOW` after end of day.

Derived from the requirements this module covers:

1. A visit left in `EXPECTED` on a past date is in state `NO_SHOW` after the end-of-day process has run (FR-8.1).
2. A visit that was checked in, checked out or cancelled is unaffected by the process (FR-8.1, §4.2).
3. No `Notification` record is created and no in-app notification appears for any role when a visit becomes a no-show (FR-8.2).
4. The no-show appears in the registering interviewer's history and in the Admin's history, and is filterable by state (FR-8.2, FR-9.1).
5. The no-show no longer appears in the gate dashboard's Expected group and appears under Completed (FR-2.1).
6. Attempting to check in, cancel, extend or otherwise transition a `NO_SHOW` visit is refused server-side for every role, including Admin (§4.2, FR-3.8, NFR-3.2).
7. Each transition writes exactly one *marked no-show* audit event showing `EXPECTED` → `NO_SHOW` with a server timestamp (FR-9.3).
8. A visit still within the check-in grace window on its interview date is not marked `NO_SHOW` (FR-3.7, BR-3).
9. If a run is missed, the next run still marks the outstanding past-dated `EXPECTED` visits (FR-8.1).
10. Once O-5 is settled, the boundary used by this job and the boundary closing the check-in window resolve to the same value; until then no fixed time is assumed (O-5, FR-3.7).
