# Time extension — Test Cases

> Derived from `specifications/extensions/spec.md` and `requirement.md` v1.0.
> No implementation exists yet (O-1 open), so cases are written against stated behaviour
> and contracts only.

## Conventions

- **Type** — Positive, Negative, Boundary, Security, or Open (blocked on an undecided item).
- **Traces** — the source id in `requirement.md`, or the spec's §8 derived criteria.
- Invariant under test throughout: `effective_end_time = expected_end_time + (15 × extensions_used)`,
  with `extensions_used ∈ {0, 1, 2}`.

## Global preconditions

- Active accounts: interviewers I1 (owner of V1) and I2 (owner of V2), security S1, admin A1.
- V1 is `CHECKED_IN` with `expected_end_time` 10:45 and `extensions_used` = 0.

---

## 1. Granting the first extension

### TC-EXT-001 — The extend action is reachable from the overdue notification
**Type:** Positive · **Traces:** FR-6.1, FR-5.3, §8 derived

**Preconditions:** V1 is `OVERDUE` and I1 has the in-app overdue notification.

**Steps**
1. As I1, open the notification.

**Expected result**
- The notification shows candidate name, scheduled times, how long they are overdue,
  extensions used so far, and the extend action.

### TC-EXT-002 — One extension adds exactly 15 minutes and the count reads 1
**Type:** Positive · **Traces:** **AC-6**, FR-6.2, FR-6.3

**Preconditions:** V1 is `OVERDUE`, `effective_end_time` 10:45, `extensions_used` 0.

**Steps**
1. As I1, grant an extension.

**Expected result**
- `effective_end_time` becomes 11:00 — exactly 15 minutes more.
- `extensions_used` reads 1.
- The visit moves to `EXTENDED`.
- The prompting notification is cleared.

### TC-EXT-003 — The notification clears and is no longer unread after extending
**Type:** Positive · **Traces:** **AC-6**, FR-6.5, §8 derived

**Steps**
1. As I1, extend from the overdue notification.
2. View the notification bell / badge.

**Expected result**
- The prompting notification is marked acted upon and is no longer unread.

### TC-EXT-004 — The 15-minute amount cannot be varied by the interface
**Type:** Negative · **Traces:** FR-6.2, BR-4, §8 derived

**Steps**
1. Inspect the extend action for any editable duration input.

**Expected result**
- No field exists to type or select a duration. The amount is fixed by the system.

### TC-EXT-005 — A client-supplied duration is ignored
**Type:** Security · **Traces:** FR-6.2, BR-4, NFR-3.4, §8 derived

**Steps**
1. Submit an extend request carrying a duration of 60 minutes.

**Expected result**
- Exactly 15 minutes is added; the supplied value has no effect.

### TC-EXT-006 — A client-supplied timestamp is ignored
**Type:** Security · **Traces:** NFR-3.4, §8 derived

**Steps**
1. Submit an extend request carrying a client-supplied effective end time, and separately
   with the device clock set well off true time.

**Expected result**
- The stored effective end time reflects server-computed values only.

---

## 2. The second extension and the cap

### TC-EXT-007 — A second extension sets the end time to expected + 30 and the count to 2
**Type:** Positive · **Traces:** FR-6.2, FR-6.3, §8 derived

**Preconditions:** V1 has 1 extension used (`effective_end_time` 11:00) and has returned
to `OVERDUE`.

**Steps**
1. As I1, grant a second extension.

**Expected result**
- `effective_end_time` becomes 11:15 — `expected_end_time + 30 minutes`.
- `extensions_used` reads 2.
- The visit moves to `EXTENDED`.

### TC-EXT-008 — After two extensions the action is disabled with an explanation
**Type:** Boundary · **Traces:** **AC-7**, FR-6.4, NFR-4.4

**Preconditions:** V1 has `extensions_used` = 2.

**Steps**
1. As I1, view the visit and its notification.

**Expected result**
- The extend action is disabled.
- The interface states plainly, in unambiguous language, that no extensions remain —
  distinguishable by more than colour alone.

### TC-EXT-009 — A third extension is refused server-side even when the control is bypassed
**Type:** Security · **Traces:** FR-6.3, BR-4, NFR-3.5, §8 derived

**Preconditions:** `extensions_used` = 2.

**Steps**
1. Submit a third extend request directly to the server, bypassing the disabled control
   (as from a stale or tampered interface).

**Expected result**
- Refused. `extensions_used` stays at 2 and `effective_end_time` is unchanged.
  The cap is not enforced by the interface alone.

### TC-EXT-010 — extensions_used never exceeds 2 under concurrent requests
**Type:** Boundary · **Traces:** FR-6.3, NFR-3.5, §6

**Preconditions:** V1 is `OVERDUE` with `extensions_used` = 1.

**Steps**
1. Submit two extend requests simultaneously.

**Expected result**
- `extensions_used` ends at 2, never 3, and `effective_end_time` advances by at most
  15 minutes beyond its prior value.
- *The serialisation mechanism depends on the undecided data layer (O-1); only the
  invariant `extensions_used ≤ 2` is asserted.*

### TC-EXT-011 — The cap cannot be raised by any role
**Type:** Security · **Traces:** §3, BR-4

**Steps**
1. As I1, S1 and A1 in turn, look for any way to change the extension length or the cap.

**Expected result**
- No role has that capability; the matrix grants it to nobody.

### TC-EXT-012 — Admin is subject to the same two-extension cap
**Type:** Boundary · **Traces:** §3, BR-4, §8 derived

**Preconditions:** V1 has `extensions_used` = 2.

**Steps**
1. As A1, attempt an extension.

**Expected result**
- Refused. Admin may extend any visit, but under the same cap.

---

## 3. The bounded OVERDUE → EXTENDED → OVERDUE cycle

### TC-EXT-013 — The extended end time passing with one extension left returns the visit to OVERDUE
**Type:** Positive · **Traces:** FR-6.5, §4.2, §8 derived

**Preconditions:** V1 is `EXTENDED` with `extensions_used` = 1; its new effective end
time passes with no check-out.

**Steps**
1. Let the scheduled evaluation run.

**Expected result**
- State returns to `OVERDUE`.
- A fresh overdue notification is raised to I1.
- `extensions_used` remains 1.

### TC-EXT-014 — The extended end time passing with both extensions used produces OVERSTAY
**Type:** Positive · **Traces:** FR-7.1, FR-7.2, §8 derived

**Preconditions:** V1 is `EXTENDED` with `extensions_used` = 2; its effective end time passes.

**Steps**
1. Let the scheduled evaluation run.

**Expected result**
- State becomes `OVERSTAY`, not `OVERDUE`.
- The extend action is permanently unavailable for that visit, including to Admin.

### TC-EXT-015 — The cycle occurs at most twice
**Type:** Boundary · **Traces:** §4.2, FR-6.3

**Steps**
1. Drive V1 through the full sequence: `OVERDUE` → extend → `EXTENDED` → elapse →
   `OVERDUE` → extend → `EXTENDED` → elapse.

**Expected result**
- Exactly two cycles occur, then `OVERSTAY`. A third cycle is never reachable.

### TC-EXT-016 — Extending never clears an overstay alert
**Type:** Negative · **Traces:** BR-7, FR-7.2, §6

**Preconditions:** V1 is `OVERSTAY`.

**Steps**
1. As I1 and then A1, attempt to extend.

**Expected result**
- Refused for both. The alert remains active; only check-out clears it.

---

## 4. Eligible states

### TC-EXT-017 — Extension is offered only from OVERDUE
**Type:** Negative · **Traces:** FR-6.1, §4.2, §6

**Steps**
1. As I1, view visits in `EXPECTED`, `CHECKED_IN` and `EXTENDED`.

**Expected result**
- No extend action is offered on any of them.

### TC-EXT-018 — An extend request against a not-yet-overdue visit is refused server-side
**Type:** Negative · **Traces:** §4.2, NFR-3.2, §6

**Steps**
1. Submit an extend request for a `CHECKED_IN` visit whose effective end time has not passed.

**Expected result**
- Refused; `extensions_used` and `effective_end_time` unchanged.

### TC-EXT-019 — An extend request against a terminal state is refused
**Type:** Negative · **Traces:** §4.2, §6

**Steps**
1. Submit an extend request for a `CHECKED_OUT`, a `CANCELLED` and a `NO_SHOW` visit.

**Expected result**
- All three refused; no visit changes.

### TC-EXT-020 — A checked-out visit ends the extension path
**Type:** Negative · **Traces:** FR-4.4, §7

**Preconditions:** V1 was `EXTENDED` and has since been checked out.

**Steps**
1. As I1, attempt to extend.

**Expected result**
- Refused. Check-out may terminate the visit at any point, ending the extension path.

---

## 5. Authorisation

### TC-EXT-021 — Security cannot extend, in any visit state
**Type:** Security · **Traces:** FR-6.6, BR-5, §8 derived

**Steps**
1. As S1, attempt an extension on visits in `OVERDUE`, `EXTENDED` and `CHECKED_IN`.

**Expected result**
- All refused server-side regardless of state; extension counts unchanged.
- No extend control is offered to Security anywhere.

### TC-EXT-022 — Only the registering interviewer may extend their own visit
**Type:** Positive · **Traces:** FR-6.6, BR-5

**Steps**
1. As I1, extend V1 (registered by I1) while `OVERDUE`.

**Expected result**
- Succeeds; the audit entry records I1 as the acting user.

### TC-EXT-023 — An interviewer cannot extend another interviewer's visit
**Type:** Security · **Traces:** **AC-10**, FR-6.6, NFR-3.3, §8 derived

**Preconditions:** V2 (registered by I2) is `OVERDUE`.

**Steps**
1. As I1, submit an extend request for V2, including by direct identifier.

**Expected result**
- Refused by the server. V2's `effective_end_time` and `extensions_used` are unchanged,
  and no candidate detail of V2 is returned.

### TC-EXT-024 — Admin can extend any visit
**Type:** Positive · **Traces:** §3, §8 derived

**Steps**
1. As A1, extend V2 (registered by I2) while `OVERDUE`.

**Expected result**
- Succeeds, subject to the two-extension cap; the audit entry records A1 with actor
  role `ADMIN`.

### TC-EXT-025 — Authorisation is checked on the server, not by hiding the control
**Type:** Security · **Traces:** NFR-3.2, NFR-3.3

**Steps**
1. As S1, and separately as I1 against V2, submit extend requests directly rather than
   through the interface.

**Expected result**
- Both refused server-side on every request path.

---

## 6. Audit, visibility and data scope

### TC-EXT-026 — Each extension writes one immutable audit entry
**Type:** Positive · **Traces:** FR-6.7, FR-9.3, FR-9.4, BR-11, §8 derived

**Steps**
1. Grant two extensions on V1.
2. As A1, read the audit trail, then attempt to edit and delete the entries.

**Expected result**
- Two *extension granted* entries, each with event type, server timestamp, acting user,
  actor role, and before / after state.
- The edit and delete attempts are refused, including for Admin.

### TC-EXT-027 — A refused extension writes no audit entry
**Type:** Negative · **Traces:** FR-9.3

**Steps**
1. Attempt a third extension, a Security extension and a cross-interviewer extension.
2. Read the audit trail.

**Expected result**
- No audit entries were written for any of the refused attempts.

### TC-EXT-028 — Extension count appears in the visit log and the CSV export
**Type:** Positive · **Traces:** FR-9.2, FR-9.5

**Steps**
1. Extend V1 twice, then view it in the visit log and export the log as A1.

**Expected result**
- Extensions used shows 2 in both the visit log row and the CSV.

### TC-EXT-029 — Security sees the consequence of an extension on the Inside list
**Type:** Positive · **Traces:** FR-2.2, FR-2.6, §4 (Visibility to security)

**Steps**
1. With S1 viewing the dashboard without reloading, have I1 extend V1.

**Expected result**
- The row shows the updated effective end time and recalculated time remaining.
- The amber overdue flag clears until the new end time elapses.

### TC-EXT-030 — Remaining extension count is visible to the roles that may see it
**Type:** Positive · **Traces:** §3

**Steps**
1. View V1 as I1 (owner), as S1 via the dashboard state, and as A1.

**Expected result**
- All three can see the extension count or its consequence; I1 sees it only for
  their own visits.

### TC-EXT-031 — An extension touches no field beyond its own scope
**Type:** Positive · **Traces:** §5, BR-8, FR-1.3

**Steps**
1. Record all Visit fields, grant an extension, and compare.

**Expected result**
- Only `effective_end_time`, `extensions_used`, `state` and `updated_at` change.
- No candidate personal data is modified; registration details remain immutable.

### TC-EXT-032 — Extension times are stored in UTC and displayed in local site time
**Type:** Positive · **Traces:** NFR-3.4, NFR-5.2

**Steps**
1. Grant an extension; inspect the stored `effective_end_time` and view it as each role.

**Expected result**
- Stored in UTC; all roles see the same local site time.

---

## Traceability

| Source | Covered by |
|---|---|
| AC-6 | TC-EXT-002, 003 |
| AC-7 | TC-EXT-008 |
| AC-10 | TC-EXT-023 |
| FR-6.1 | TC-EXT-001, 017 |
| FR-6.2 / BR-4 | TC-EXT-002, 004, 005, 007 |
| FR-6.3 / NFR-3.5 | TC-EXT-007, 009, 010, 015 |
| FR-6.4 / NFR-4.4 | TC-EXT-008 |
| FR-6.5 | TC-EXT-002, 003, 013 |
| FR-6.6 / BR-5 | TC-EXT-021, 022, 023, 024 |
| FR-6.7 | TC-EXT-026, 027 |
| FR-7.1 / FR-7.2 | TC-EXT-014, 016 |
| FR-2.2 / FR-2.6 | TC-EXT-029 |
| FR-9.2 / FR-9.5 | TC-EXT-028 |
| FR-9.3 / FR-9.4 / BR-11 | TC-EXT-026, 027 |
| BR-7 | TC-EXT-016 |
| BR-8 / FR-1.3 | TC-EXT-031 |
| NFR-3.2 / NFR-3.3 | TC-EXT-023, 025 |
| NFR-3.4 / NFR-5.2 | TC-EXT-005, 006, 032 |
| §3 (role matrix) | TC-EXT-011, 012, 024, 030 |
| §4.2 (bounded cycle, eligible states) | TC-EXT-013, 015, 017, 018, 019, 020 |
| O-1 (open: concurrency mechanism) | TC-EXT-010 |
