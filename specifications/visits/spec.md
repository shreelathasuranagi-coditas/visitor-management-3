# Visits — Module Specification

> Part of the Visitor & Interview Candidate Tracking System. Derived from `requirement.md` v1.0.

## 1. Purpose

The visits module owns the `Visit` entity and its lifecycle state machine. It is the core of the system: every other module either creates a visit, requests a transition on one, or reads its state. It defines the eight legal states, the only legal transitions between them, which states are terminal, and which actor may cause each move. It is also the authority on visit timing — `expected_end_time`, `effective_end_time`, extensions used, and the actual check-in and check-out timestamps — all of which are set by the server and stored in UTC.

No module may change a visit's state directly. Each requests a transition here, and this module accepts it only if the transition is legal from the current state and the requesting role is permitted. This single choke point is what makes the audit trail (FR-9.3) a complete and trustworthy record.

## 2. Requirement coverage

| ID | What this module does for it |
|---|---|
| §4.1 | Defines the eight visit states and the condition under which each is entered. |
| §4.2 | Implements the state-transition diagram as the only legal set of moves. |
| §4 (Rules) | Enforces terminal states, check-out from any on-premises state, and the at-most-two `OVERDUE → EXTENDED → OVERDUE` cycles. |
| §7 (Visit entity) | Owns the `Visit` record: identity, candidate and scheduling attributes, state, extension count, timing and actor references. |
| NFR-3.4 | Sets every timestamp server-side; client-supplied times are never accepted. |
| NFR-5.2 | Stores all times in UTC; presents them in local site time. |
| NFR-3.5 | Holds and enforces the extension cap of two, server-side. |
| FR-1.2 | Accepts visit creation in `EXPECTED` with a computed expected end time. |
| FR-3.5 | Applies the check-in transition, storing actual check-in time and acting security user. |
| FR-4.3 / FR-4.4 | Applies the check-out transition from any on-premises state and records the check-out time and actor. |
| FR-5.1 / FR-5.2 | Exposes effective end time for continuous evaluation and applies the `→ OVERDUE` transition. |
| FR-6.2 / FR-6.3 / FR-6.5 | Adds exactly 15 minutes per extension, caps at two, and applies the `→ EXTENDED` transition. |
| FR-7.1 | Applies the `→ OVERSTAY` transition when effective end time passes with both extensions used. |
| FR-8.1 | Applies the `EXPECTED → NO_SHOW` transition driven by the end-of-day job. |
| FR-9.3 | Emits an audit event for every state change, with before/after state, actor and role. |
| D-5 | Reflects the decision that exhausting both extensions results in `OVERSTAY`. |
| D-8 | Restricts reschedule and cancel to `EXPECTED`, and supports automatic no-show. |
| O-1 | Stack undecided — behaviour and contracts only, no technology named. |
| O-5 | "End of day" definition is undecided and is left as an input to the no-show and grace-window rules. |

## 3. Roles and permissions

This module exposes no screens of its own; it authorises transition requests arriving from other modules. Per §3:

| Transition request | Interviewer | Security | Admin |
|---|:--:|:--:|:--:|
| Create visit (`EXPECTED`) | ✔ (own only) | ✘ | ✔ (any) |
| Cancel (`EXPECTED → CANCELLED`) | ✔ (own, pre-check-in) | ✘ | ✔ (any) |
| Check in (`EXPECTED → CHECKED_IN`) | ✘ | ✔ | ✔ |
| Check out (`→ CHECKED_OUT`) | ✘ | ✔ | ✔ |
| Extend (`OVERDUE → EXTENDED`) | ✔ (own, max 2) | ✘ | ✔ |
| Read a visit | ✔ (own only) | ✔ (all) | ✔ (all) |

The `→ OVERDUE`, `→ OVERSTAY` and `→ NO_SHOW` transitions have no human actor; they are system-initiated and recorded against the system rather than a user (FR-5.2, FR-7.1, FR-8.1). Role checks are enforced server-side on every request (NFR-3.2), and an interviewer must never be able to read or act on another interviewer's visit by any path (NFR-3.3, AC-10).

## 4. Functional behaviour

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

### 4.3 Terminal states

`CHECKED_OUT`, `CANCELLED` and `NO_SHOW` are terminal (§4.2 Rules). No transition leaves any of them. A checked-out visit can never be reopened; a candidate returning to the premises requires a brand new registration. The remaining five states — `EXPECTED`, `CHECKED_IN`, `OVERDUE`, `EXTENDED`, `OVERSTAY` — are non-terminal, and of those, `CHECKED_IN`, `OVERDUE`, `EXTENDED` and `OVERSTAY` are the *on-premises* states that make up the dashboard's authoritative "Inside" list (FR-2.1, FR-2.3).

### 4.4 Which module triggers each transition

| Transition | Triggering module | Trigger |
|---|---|---|
| (create) `→ EXPECTED` | registration | Interviewer or Admin submits a registration (FR-1.2) |
| `EXPECTED → CANCELLED` | registration | Interviewer or Admin cancels while `EXPECTED` (FR-1.3) |
| `EXPECTED → NO_SHOW` | no-show (run by scheduler) | End-of-day job finds the visit still `EXPECTED` on a past date (FR-8.1) |
| `EXPECTED → CHECKED_IN` | check-in | Security confirms check-in with a live photo (FR-3.5) |
| `CHECKED_IN → OVERDUE` | overstay (run by scheduler) | Effective end time elapses while on premises (FR-5.2) |
| `OVERDUE → EXTENDED` | extensions | Interviewer or Admin grants a 15-minute extension (FR-6.5) |
| `EXTENDED → OVERDUE` | overstay (run by scheduler) | New effective end time elapses with extensions remaining (FR-6.5, FR-5.2) |
| `OVERDUE → OVERSTAY` | overstay (run by scheduler) | Effective end time elapses with both extensions used (FR-7.1) |
| `CHECKED_IN \| OVERDUE \| EXTENDED \| OVERSTAY → CHECKED_OUT` | check-out | Security or Admin confirms check-out (FR-4.3, FR-4.4) |

### 4.5 Timing

On creation, `expected_end_time = scheduled_start_time + expected_duration` and `effective_end_time` is initialised to the same value (FR-1.2). Each granted extension adds exactly 15 minutes to the current `effective_end_time` and increments `extensions used` (FR-6.2, FR-6.3). `effective_end_time` is therefore always `expected_end_time` plus 15 minutes per extension used, and is the single value the overstay evaluation compares against (FR-5.1).

`actual_check_in_time` and `actual_check_out_time` are recorded by the server at the moment the respective transition is applied, together with the acting user (FR-3.5, FR-4.3). `overstay_flagged_at` is set when the visit enters `OVERSTAY` (§7). No timestamp — extension time, check-in time or check-out time — is ever accepted from the client, so they cannot be manipulated (NFR-3.4). All times are stored in UTC and rendered in local site time for every role (NFR-5.2, A5).

### 4.6 Transition handling

Every transition request names the visit, the intended target state, and the acting user and role. This module validates in order: the visit exists; the requester is permitted to read and act on it; the transition is legal from the current state per §4.2; and any transition-specific precondition holds (an extension requires fewer than two used; a check-in requires state `EXPECTED`). An illegal or unauthorised request is rejected without side effects and without altering the visit. An accepted transition writes the new state, the associated timestamps and actor references, bumps `updated at`, and emits exactly one audit event carrying event type, server timestamp, actor, actor role, and before/after state (FR-9.3).

Transitions are applied so that two concurrent requests on the same visit cannot both succeed — for example, a check-out arriving at the same instant as the scheduled `→ OVERSTAY` evaluation must result in one legal outcome, with the loser rejected as no longer legal from the (now changed) current state.

## 5. Data touched

This module owns the **Visit** entity in full (§7): id, candidate name, candidate mobile, candidate email, ID proof type, ID proof last 4, position applied for, interview date, scheduled start time, expected duration, expected end time, effective end time, interview location, interviewer (→ User), state, extensions used (0–2), actual check-in time, checked in by (→ User), photo reference, actual check-out time, checked out by (→ User), overstay flagged at, overstay acknowledged by, purged flag, created at, updated at.

Candidate-identifying attributes (name, mobile, email, ID proof type and digits, photo reference) are written by `registration` and `check-in` and cleared by `data-retention` at 90 days; this module must tolerate a visit whose `purged flag` is set and whose identifying fields are empty, while its timing, state and interviewer attributes remain intact (FR-10.2).

The photograph itself is never held in the `Visit` record — only a reference to access-controlled storage (§7 implementation note, FR-10.5).

This module writes **VisitAuditEvent** records (append-only, §7, NFR-5.1) for each state change and reads **User** records to resolve interviewer, checked-in-by, checked-out-by and overstay-acknowledged-by references.

## 6. Rules and constraints

- Only the eight states in §4.1 exist; no other value is valid for a visit's state.
- Only the transitions in §4.2 are legal; everything else is rejected (§4.2 Rules).
- `CHECKED_OUT`, `CANCELLED` and `NO_SHOW` are terminal; a checked-out visit cannot be reopened and a returning candidate needs a new registration (§4.2 Rules).
- Check-out is permitted from every on-premises state, including `OVERSTAY` (FR-4.4, §4.2 Rules), and is the only way to clear an overstay alert (BR-7).
- A visit may cycle `OVERDUE → EXTENDED → OVERDUE` at most twice before reaching `OVERSTAY` (§4.2 Rules, FR-6.3).
- Each extension is exactly 15 minutes and the cap of two is enforced server-side, never by the interface alone (FR-6.2, BR-4, NFR-3.5).
- Check-in is only possible against an `EXPECTED` visit; there is no path to check in an unregistered person (FR-3.8, BR-1).
- Registration attributes become immutable once the visit leaves `EXPECTED` by check-in (BR-8); cancel and reschedule are legal only while `EXPECTED` (FR-1.3, D-8).
- Only security or Admin may cause check-in and check-out; only the registering interviewer or Admin may cause an extension (BR-5, BR-6).
- All timestamps are server-set and never accepted from the client (NFR-3.4); all are stored in UTC and displayed in local site time (NFR-5.2).
- Every state change produces exactly one immutable audit event; audit entries are never editable or deletable by any role (FR-9.3, FR-9.4, BR-11, NFR-5.1).
- Role checks are enforced server-side on every request, and cross-interviewer access is refused on every path (NFR-3.2, NFR-3.3).
- **Open:** the technology stack, including the datastore and how concurrency control is achieved, is undecided (O-1) — this specification names none.
- **Open:** whether "end of day" is a fixed clock time or configurable per site (O-5) is undecided; it is an input to the `EXPECTED → NO_SHOW` transition and to the check-in window, and is not settled here.
- **Open:** hosting environment and therefore scheduled-job design (O-2) is undecided; this module only requires that some scheduled evaluation drives the time-based transitions.

## 7. Dependencies on other modules

- **registration** — creates visits in `EXPECTED`, owns the registration attributes, and requests the `EXPECTED → CANCELLED` transition.
- **check-in** — requests `EXPECTED → CHECKED_IN`, supplying the photo reference and the acting security user.
- **check-out** — requests the transition to `CHECKED_OUT` from any on-premises state.
- **overstay** — evaluates `effective_end_time` and requests `→ OVERDUE` and `→ OVERSTAY`; also records overstay acknowledgement.
- **extensions** — requests `OVERDUE → EXTENDED`, against this module's 15-minute increment and two-extension cap.
- **no-show** — requests `EXPECTED → NO_SHOW` for past-dated unarrived visits.
- **scheduler** — runs the periodic work that drives `overstay` and `no-show`; this module performs no timing of its own.
- **audit-trail** — receives one append-only event per state change and is the system of record for the lifecycle history.
- **auth** — authenticates the requester and supplies the identity and role used in every transition authorisation.
- **users** — resolves the interviewer, checked-in-by, checked-out-by and acknowledging users referenced by a visit.
- **notifications** — raises interviewer notifications off the `→ OVERDUE` and `→ OVERSTAY` transitions.
- **security-dashboard** — reads current state to render the Expected / Inside / Completed groupings and the amber and red flags.
- **visit-log** — reads visit state and timing for historical views.
- **export** — reads visit and timing data for CSV, excluding photographs and ID digits.
- **data-retention** — clears the candidate-identifying attributes of a visit at 90 days, leaving state and timing intact.
- **photo-storage** — holds the image that the visit's photo reference points to.

## 8. Acceptance criteria

Restated from §9, as they apply to the lifecycle this module owns:

- **AC-3** — Security takes a photo and confirms; the visit moves to **Inside** (`CHECKED_IN`), and the check-in time and acting guard are recorded.
- **AC-5** — A visit's expected end time passes with the candidate still inside; within one minute the visit is `OVERDUE` and flagged amber.
- **AC-6** — The interviewer extends by 15 minutes; the effective end time increases by exactly 15 minutes and the extension count reads 1.
- **AC-7** — After a second extension, the extend action is disabled and the interface states that no extensions remain.
- **AC-8** — The second extension expires with the candidate still inside; the visit becomes `OVERSTAY`.
- **AC-9** — Security checks the overstay visitor out; the state becomes `CHECKED_OUT` and the full sequence is visible in the audit trail.
- **AC-10** — An interviewer attempting to view or extend another interviewer's visit by direct URL is denied by the server.
- **AC-11** — A registration never checked in is automatically marked `NO_SHOW` after end of day.
- **AC-13** — A purged visit retains its anonymised timing and state record.

Derived from the requirements this module covers:

1. A newly created visit is in `EXPECTED`, with `extensions used` of 0 and `effective_end_time` equal to `expected_end_time` (FR-1.2, §7).
2. Every transition in §4.2 succeeds from its listed source state; every transition not listed is rejected without changing the visit (§4.2).
3. A transition request against a visit in `CHECKED_OUT`, `CANCELLED` or `NO_SHOW` is rejected, for every role including Admin (§4.2 Rules).
4. Check-out succeeds from each of `CHECKED_IN`, `OVERDUE`, `EXTENDED` and `OVERSTAY` (FR-4.4).
5. A third extension request is rejected server-side even when the interface is bypassed (FR-6.3, NFR-3.5, BR-4).
6. A visit reaches `OVERSTAY` only after two extensions have been used and the resulting effective end time has passed (FR-7.1, §4.2 Rules).
7. A check-in request against a visit not in `EXPECTED` is rejected (FR-3.8).
8. A client-supplied timestamp accompanying any transition request is ignored; the stored time matches server time (NFR-3.4).
9. Stored times are UTC and the same visit renders in local site time for all three roles (NFR-5.2).
10. Each successful transition writes exactly one audit event recording event type, server timestamp, actor, actor role and before/after state; each rejected transition writes none (FR-9.3).
11. An extension request from a security user, or a check-in request from an interviewer, is rejected server-side (BR-5, BR-6).
12. Two concurrent transition requests on the same visit yield exactly one applied transition, with the other rejected as illegal from the resulting state.
