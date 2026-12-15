# Extensions — Module Specification

> Part of the Visitor & Interview Candidate Tracking System. Derived from `requirement.md` v1.0.

## 1. Purpose

The Extensions module gives the registering interviewer a single, bounded way to buy more time for a candidate who is still inside past their end time: a fixed 15-minute extension, usable at most twice per visit. It is the pressure-release valve that keeps a legitimate over-running interview from being escalated as a security incident, while guaranteeing that the valve closes after 30 extra minutes so that a genuine overstay always surfaces (§2.1, D-5).

This module owns the extend action, the extension count, and the recalculation of the effective end time. It does not own overdue/overstay detection (see `overstay`) or notification delivery (see `notifications`).

## 2. Requirement coverage

| ID | What this module does for it |
|---|---|
| FR-6.1 | Offers the extend-by-15-minutes action from the overstay notification. |
| FR-6.2 | Adds exactly 15 minutes to the current effective end time; duration fixed, not editable. |
| FR-6.3 | Caps extensions at two per visit (30 extra minutes) and stores the count per visit. |
| FR-6.4 | Disables the extend action and explains that no extensions remain once two are used. |
| FR-6.5 | Moves the visit to `EXTENDED` and clears the current notification; a further expiry re-enters the FR-5 flow. |
| FR-6.6 | Restricts extending to the registering interviewer or an Admin; Security cannot extend. |
| FR-6.7 | Records every extension in the audit trail with timestamp and acting user. |
| BR-4 | Each extension exactly 15 minutes, maximum two per visit, enforced server-side. |
| BR-5 | Only the registering interviewer (or Admin) may extend; security may not. |
| NFR-3.5 | The cap of two is enforced server-side, not by the interface alone. |
| NFR-3.4 | The new effective end time is computed from server time values; no client-supplied timestamp is accepted. |
| AC-6 | One extension increases the effective end time by exactly 15 minutes, clears the notification, count reads 1. |
| AC-7 | After a second extension the extend action is disabled with an explanatory message. |
| §4 | Implements the `OVERDUE → EXTENDED` transition and the bounded `OVERDUE → EXTENDED → OVERDUE` cycle (max twice). |
| O-1 | Stack for enforcement and concurrency control is undecided; behaviour only is specified. |

## 3. Roles and permissions

| Action | Interviewer | Security | Admin |
|---|:--:|:--:|:--:|
| Extend a visit by 15 minutes | ✔ (own registrations only, max 2) | ✘ | ✔ (any visit, max 2) |
| See remaining extension count | ✔ (own) | ✔ (via dashboard state) | ✔ |
| Change the extension length or the cap | ✘ | ✘ | ✘ |

Only the interviewer named on the visit's `interviewer` field may extend it (FR-6.6, BR-5). Admin may extend any visit (§3). Security has no extend capability under any circumstance. Authorisation is enforced on every server request, never by hiding the control (NFR-3.2), and an interviewer cannot reach another interviewer's visit by any path (NFR-3.3, AC-10).

## 4. Functional behaviour

**Where the action appears (FR-6.1).** The extend action is presented in the interviewer's portal on the in-app overdue notification, which shows the candidate name, scheduled times, how long they are overdue, extensions used so far, and the available actions (FR-5.3). Admins reach the same action through the visit record.

**What an extension does (FR-6.2).** A granted extension adds exactly 15 minutes to the visit's *current* effective end time — that is, the new effective end time is the previous effective end time plus 15 minutes, which for a second extension is `expected_end_time + 30 minutes`. The duration is fixed by the system and not editable by any role; there is no field for the interviewer to type a number into, and no request value that can change the increment (BR-4). The new value is computed server-side from stored values and server time; no timestamp or duration from the client is trusted (NFR-3.4).

**The cap (FR-6.3, FR-6.4).** `extensions_used` is stored on the visit, constrained to 0–2 (§7). Each successful extension increments it by one. Once it reaches 2, the total additional time is 30 minutes and the extend action is disabled, with the interface stating plainly that no extensions remain (FR-6.4) in unambiguous language (NFR-4.4). A third attempt must be refused by the server even if a stale or tampered interface still offers it (FR-6.3, BR-4, NFR-3.5). Concurrent attempts on the same visit must not be able to push the count past 2; the serialisation mechanism depends on the undecided data layer (O-1) and is left open.

**State effects (FR-6.5, §4).** A successful extension moves the visit from `OVERDUE` to `EXTENDED` and clears the notification that prompted it (handed to `notifications`, which marks it read/resolved). The visit is now on premises with a later effective end time. If that new effective end time also passes without check-out, FR-5 repeats: `overstay` re-evaluates the visit and — because one extension remains — returns it to `OVERDUE` with a fresh notification. This yields the bounded cycle `OVERDUE → EXTENDED → OVERDUE`, which may occur at most twice (§4.2). On the second expiry the visit has `extensions_used = 2`, so detection lands on `OVERSTAY` instead, and the extend action is permanently disabled for that visit (FR-7.2).

**Which states can be extended.** Extension is the response to a visit that has run past its effective end time, so the action is offered from `OVERDUE` (FR-6.1, §4.2). It is not available for visits that are not yet overdue, for terminal states (`CHECKED_OUT`, `CANCELLED`, `NO_SHOW`), or for `OVERSTAY`, where it is permanently disabled (FR-7.2).

**Audit (FR-6.7).** Each granted extension writes an *extension granted* entry to the append-only audit trail with event type, server timestamp, acting user and their role, and the before/after state (FR-9.3, NFR-5.1). These entries can never be edited or deleted, including by Admin (FR-9.4, BR-11). Extensions used also appear in the visit log per visit (FR-9.2) and in the CSV export (FR-9.5).

**Visibility to security.** Security does not act on extensions but sees the consequence: an extended visit's row shows the updated effective end time and time remaining, and leaves the amber overdue flag until the new end time elapses (FR-2.2, FR-2.6).

## 5. Data touched

From the **Visit** entity (§7), read: `state`, `interviewer`, `expected_end_time`, `effective_end_time`, `extensions_used`. Written: `effective_end_time` (previous value + 15 minutes), `extensions_used` (incremented, bounded 0–2), `state` (set to `EXTENDED`), `updated_at`.

Creates a **VisitAuditEvent** of type *extension granted*, with from-state, to-state, actor and actor role (FR-9.3).

Causes the current **Notification** for that visit to be cleared/marked as acted upon, via `notifications` (FR-6.5).

No candidate personal data is modified. No field other than those listed is touched — registration details are immutable after check-in (BR-8, FR-1.3).

## 6. Rules and constraints

- Each extension is exactly 15 minutes; the maximum is two per visit; both facts are enforced server-side (BR-4, FR-6.2, FR-6.3, NFR-3.5).
- Only the registering interviewer or an Admin may extend; Security may never extend (BR-5, FR-6.6), and this is checked on the server for every request (NFR-3.2, NFR-3.3).
- The effective end time after `n` extensions is `expected_end_time + (15 × n)` minutes, `n ∈ {0,1,2}` (FR-6.2, FR-5.1).
- All timestamps are server-set; extension times cannot be manipulated by the client (NFR-3.4), and are stored in UTC and displayed in local site time (NFR-5.2).
- Once `extensions_used = 2`, the action is disabled and the interface must explain why (FR-6.4); once the visit is `OVERSTAY`, the action is permanently disabled (FR-7.2).
- A visit may cycle `OVERDUE → EXTENDED → OVERDUE` at most twice before reaching `OVERSTAY` (§4.2).
- Extending does not and cannot clear an overstay alert; only check-out does (BR-7).
- Every extension is auditable and the audit entry is immutable (FR-6.7, FR-9.3, FR-9.4, BR-11).
- A visit in a terminal state, or not currently overdue, offers no extend action; a request against one is refused server-side (§4.2, NFR-3.2).
- The mechanism preventing two simultaneous extend requests from both succeeding at the cap boundary depends on the undecided technology stack (O-1) and is deliberately not specified here; only the invariant `extensions_used ≤ 2` is fixed.

## 7. Dependencies on other modules

- `notifications` — hosts the extend action on the overdue notification (FR-6.1) and clears that notification when an extension is granted (FR-6.5).
- `overstay` — detects the expiry that makes a visit extendable, consumes the updated effective end time and extension count, and decides `OVERDUE` versus `OVERSTAY` (FR-5.1, FR-7.1).
- `visits` — owns the Visit record, the `extensions_used` and `effective_end_time` fields, and the lifecycle transition into `EXTENDED` (§4).
- `auth` — authenticates the actor and supplies the role used to enforce BR-5 and NFR-3.3.
- `audit-trail` — records each *extension granted* event immutably (FR-6.7, FR-9.3).
- `security-dashboard` — reflects the new effective end time and time remaining on the Inside list (FR-2.2, FR-2.6).
- `check-out` — may terminate the visit at any point, ending the extension path (FR-4.4).
- `registration` — establishes the registering interviewer and `expected_end_time` that extensions are measured from (FR-1.2).
- `visit-log` and `export` — surface the extension count in history and in CSV (FR-9.2, FR-9.5).

## 8. Acceptance criteria

Restated from §9:

- **AC-6** The interviewer extends by 15 minutes; the effective end time increases by exactly 15 minutes, the notification clears, and the extension count reads 1.
- **AC-7** After a second extension, the extend action is disabled and the interface states that no extensions remain.

Derived from the covered requirements:

- The extend action is reachable from the interviewer's overdue notification and grants exactly 15 minutes with no option to vary the amount (FR-6.1, FR-6.2).
- A second extension sets the effective end time to `expected_end_time + 30 minutes` and `extensions_used` to 2 (FR-6.2, FR-6.3).
- A third extension request submitted directly to the server, bypassing the disabled control, is refused and leaves `extensions_used` at 2 and the effective end time unchanged (FR-6.3, BR-4, NFR-3.5).
- A Security user's extend request is refused regardless of visit state (FR-6.6, BR-5).
- An interviewer's extend request against another interviewer's visit is refused by the server (FR-6.6, NFR-3.3, AC-10).
- An Admin can extend any visit, subject to the same two-extension cap (§3, BR-4).
- A successful extension sets the state to `EXTENDED` and the prompting notification is no longer unread for the interviewer (FR-6.5).
- When the extended effective end time passes with the candidate still inside and one extension remaining, the visit returns to `OVERDUE` with a new notification (FR-6.5, §4.2).
- When the extended effective end time passes with both extensions used, the visit becomes `OVERSTAY` and the extend action is permanently unavailable, including to Admin (FR-7.1, FR-7.2).
- A client-supplied timestamp or duration in an extend request is ignored; the stored effective end time reflects server-computed values only (NFR-3.4).
- Each granted extension produces an *extension granted* audit entry with server timestamp, acting user and role, that no role can edit or delete (FR-6.7, FR-9.3, FR-9.4).
