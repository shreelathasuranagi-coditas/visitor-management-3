# Check-out — Test Cases

> Derived from `specifications/check-out/spec.md` and `requirement.md` v1.0.
> No implementation exists yet (O-1 open), so cases are written against stated behaviour
> and contracts only.

## Conventions

- **Type** — Positive, Negative, Boundary, Security, or Open (blocked on an undecided item).
- **Traces** — the source id in `requirement.md`, or the spec's §8 derived criteria.
- **On-premises states** — `CHECKED_IN`, `OVERDUE`, `EXTENDED`, `OVERSTAY`.

## Global preconditions

- Active accounts: security S1, admin A1, interviewers I1 (owner of V1) and I2.
- Visits are available in each of the four on-premises states.

---

## 1. Initiating check-out

### TC-COUT-001 — Check-out is initiated from the Inside list
**Type:** Positive · **Traces:** FR-4.1, FR-2.3, §8 derived

**Steps**
1. As S1, open the gate dashboard and locate a `CHECKED_IN` visitor in the Inside list.

**Expected result**
- A check-out action is offered on that row.

### TC-COUT-002 — The row carries enough detail to identify the departing person
**Type:** Positive · **Traces:** FR-2.2

**Steps**
1. Inspect an Inside row before checking out.

**Expected result**
- The row shows candidate name, photo thumbnail, interviewer, location, scheduled times
  and current state.

### TC-COUT-003 — No check-out action is offered on non-on-premises rows
**Type:** Negative · **Traces:** §4 (Initiation)

**Steps**
1. View rows in `EXPECTED`, `CHECKED_OUT`, `CANCELLED` and `NO_SHOW`.

**Expected result**
- None offers a check-out action.

---

## 2. Confirmation (FR-4.2 / NFR-4.5)

### TC-COUT-004 — Check-out is never applied on a single tap
**Type:** Negative · **Traces:** FR-4.2, NFR-4.5, §8 derived

**Steps**
1. As S1, tap check-out on an Inside row and go no further.

**Expected result**
- An explicit confirmation step appears; the visit is not yet checked out.

### TC-COUT-005 — The confirmation names the candidate being checked out
**Type:** Positive · **Traces:** FR-4.2, §4 (Confirmation)

**Steps**
1. Trigger the confirmation.

**Expected result**
- It names the candidate, so a mis-tap on a neighbouring row is visible before it is committed.

### TC-COUT-006 — Dismissing the confirmation leaves the visit untouched
**Type:** Negative · **Traces:** FR-4.2, NFR-4.5, §8 derived

**Steps**
1. Trigger the confirmation and dismiss it.
2. Inspect the visit and the audit trail.

**Expected result**
- State unchanged, no `actual_check_out_time`, no `checked out by`, no audit event written.

---

## 3. Eligible and ineligible states

### TC-COUT-007 — Check-out succeeds from CHECKED_IN
**Type:** Positive · **Traces:** FR-4.4, §8 derived

**Steps**
1. As S1, check out a `CHECKED_IN` visit and confirm.

**Expected result**
- State becomes `CHECKED_OUT`.

### TC-COUT-008 — Check-out succeeds from OVERDUE
**Type:** Positive · **Traces:** FR-4.4, §8 derived

**Steps**
1. Check out an `OVERDUE` visit.

**Expected result**
- State becomes `CHECKED_OUT`; no further overdue escalation occurs.

### TC-COUT-009 — Check-out succeeds from EXTENDED
**Type:** Positive · **Traces:** FR-4.4, §8 derived

**Steps**
1. Check out an `EXTENDED` visit.

**Expected result**
- State becomes `CHECKED_OUT`; no further extension is possible afterwards.

### TC-COUT-010 — Check-out succeeds from OVERSTAY
**Type:** Positive · **Traces:** FR-4.4, BR-7, §4.2 rules, §8 derived

**Steps**
1. Check out an `OVERSTAY` visit.

**Expected result**
- State becomes `CHECKED_OUT`. Check-out from `OVERSTAY` is explicitly allowed and is the
  required route out of an escalation.

### TC-COUT-011 — Check-out against EXPECTED is rejected
**Type:** Negative · **Traces:** §4.2, NFR-3.2, §8 derived

**Steps**
1. Send a check-out request for an `EXPECTED` visit.

**Expected result**
- Rejected server-side with a clear message; `EXPECTED` is not an on-premises state.

### TC-COUT-012 — Check-out against CANCELLED, NO_SHOW or an already CHECKED_OUT visit is rejected
**Type:** Negative · **Traces:** §4.2, NFR-3.2, §8 derived

**Steps**
1. Send a check-out request for each of a `CANCELLED`, a `NO_SHOW` and a `CHECKED_OUT` visit.

**Expected result**
- All three rejected server-side; these are terminal states and no visit changes.

### TC-COUT-013 — A checked-out visit cannot be reopened by any role
**Type:** Negative · **Traces:** §4.2, §8 derived

**Steps**
1. As S1, then A1, attempt to reopen or re-enter a `CHECKED_OUT` visit into any
   on-premises state.

**Expected result**
- Refused for both roles, Admin included. Returning the same candidate requires a
  new registration.

---

## 4. Applying check-out (FR-4.3)

### TC-COUT-014 — Confirmed check-out records time, acting user and state
**Type:** Positive · **Traces:** FR-4.3, NFR-3.4, §8 derived

**Steps**
1. As S1, confirm a check-out.

**Expected result**
- `actual_check_out_time` is server time; `checked out by` is S1; state is `CHECKED_OUT`;
  `updated at` is advanced.

### TC-COUT-015 — actual_check_out_time cannot be supplied by the client
**Type:** Security · **Traces:** FR-4.3, NFR-3.4

**Steps**
1. Submit a check-out carrying a client-supplied departure time, and separately with the
   device clock set well off true time.

**Expected result**
- Both ignored; the stored time is server time. Departure times cannot be manipulated.

### TC-COUT-016 — Applying check-out is atomic
**Type:** Boundary · **Traces:** §4 (Applying check-out)

**Steps**
1. Interrupt the confirmation mid-way.

**Expected result**
- Either all of (time, acting user, state) are written or none are. No partially
  checked-out visit remains.

### TC-COUT-017 — Check-out writes exactly one immutable audit event
**Type:** Positive · **Traces:** FR-9.3, FR-9.4, BR-11, §8 derived

**Steps**
1. Confirm a check-out.
2. As A1, read the audit trail; then attempt to edit and to delete the event.

**Expected result**
- Exactly one *checked out* event with event type, before / after state, acting user,
  actor role and server timestamp.
- Both the edit and the delete are refused, including for Admin.

### TC-COUT-018 — Times are stored in UTC and shown in local site time
**Type:** Positive · **Traces:** NFR-5.2, A5

**Steps**
1. Inspect the stored `actual_check_out_time`, then view the visit as S1, I1 and A1.

**Expected result**
- Stored in UTC; all roles see the same local site time.

### TC-COUT-019 — Total time on premises is derived, not separately stored
**Type:** Positive · **Traces:** FR-9.2, §5

**Steps**
1. Check out a visit and view it in the visit log.

**Expected result**
- Total time on premises is shown, derived from the recorded check-in and check-out times.
  This module stores no separate duration field.

---

## 5. Effect on dashboard, escalation and notifications

### TC-COUT-020 — The row leaves Inside and appears under Completed
**Type:** Positive · **Traces:** FR-2.1, FR-2.3, §8 derived

**Steps**
1. Check a visitor out and observe the dashboard.

**Expected result**
- The row disappears from the Inside list and appears in the Completed group.

### TC-COUT-021 — Checking out an OVERSTAY clears the red alert and closes the escalation
**Type:** Positive · **Traces:** **AC-9**, FR-4.5, BR-7, §8 derived

**Preconditions:** An `OVERSTAY` visit is pinned in red at the top of the Inside list.

**Steps**
1. As S1, check it out.

**Expected result**
- The red alert clears and the visit is no longer pinned.
- State is `CHECKED_OUT`.
- The escalation is recorded as resolved in the audit trail.

### TC-COUT-022 — The full sequence is visible in the audit trail after an overstay check-out
**Type:** Positive · **Traces:** **AC-9**, FR-9.3

**Preconditions:** A visit has been through check-in, two extensions, overdue, overstay
and an acknowledgement.

**Steps**
1. Check it out.
2. As A1, read its audit trail.

**Expected result**
- The full sequence is present in order: checked in, each extension granted, marked
  overdue, marked overstay, the acknowledgement, and finally checked out.

### TC-COUT-023 — Acknowledgement alone does not clear the alert
**Type:** Negative · **Traces:** BR-7, FR-7.3, FR-7.4, §8 derived

**Steps**
1. As S1, acknowledge an `OVERSTAY` alert without checking the visitor out.
2. Observe the dashboard.

**Expected result**
- The alert remains active and the visit stays pinned in red. Only check-out clears it.

### TC-COUT-024 — Check-out stops further overdue and overstay evaluation
**Type:** Positive · **Traces:** FR-5.1, §4 (Terminal state)

**Steps**
1. Check out an `OVERDUE` visit.
2. Let the scheduled evaluation run several times.

**Expected result**
- No further transitions occur; the visit stays `CHECKED_OUT` and is never re-flagged.

### TC-COUT-025 — Check-out resolves the interviewer's outstanding notification
**Type:** Positive · **Traces:** FR-5.4, §4 (Closing an overstay)

**Preconditions:** I1 has an unread overdue notification for the visit.

**Steps**
1. Check the visit out.
2. As I1, view the notification area.

**Expected result**
- The notification no longer persists as an outstanding item; it persisted only until
  the visit was checked out.

---

## 6. Authorisation

### TC-COUT-026 — An interviewer cannot check anyone out, including their own candidate
**Type:** Security · **Traces:** BR-6, NFR-3.2, NFR-3.3, §8 derived

**Steps**
1. As I1, attempt to check out V1 (which I1 registered), through the interface and by a
   direct request.

**Expected result**
- Denied by the server on both paths, whoever registered the visit. The visit is unchanged.

### TC-COUT-027 — An interviewer cannot check out another interviewer's visit
**Type:** Security · **Traces:** **AC-10**, NFR-3.3

**Steps**
1. As I1, attempt a check-out on I2's on-premises visit by direct identifier.

**Expected result**
- Denied by the server; no candidate detail is returned.

### TC-COUT-028 — Security may check out any visitor on premises
**Type:** Positive · **Traces:** §3, BR-6

**Steps**
1. As S1, check out visits registered by I1 and by I2.

**Expected result**
- Both succeed; Security is not scoped to a single interviewer.

### TC-COUT-029 — Admin may check out any visit
**Type:** Positive · **Traces:** §3, BR-6

**Steps**
1. As A1, check out an on-premises visit.

**Expected result**
- Succeeds, recording A1 as `checked out by` with actor role `ADMIN`.

---

## 7. Exit mechanism and gate resilience

### TC-COUT-030 — There is no self-service or automated exit detection
**Type:** Negative · **Traces:** D-1, §11, §6

**Steps**
1. Search the system for any candidate-driven or automatic exit path (QR self check-out,
   turnstile, timer-based auto-close).

**Expected result**
- None exists. Exit is recorded only by a security check-out at the gate; QR self
  check-out is explicitly future scope.

### TC-COUT-031 — A visit is never auto-checked-out by the passage of time
**Type:** Negative · **Traces:** D-1, §4.2

**Steps**
1. Leave an `OVERSTAY` visit unattended well past its effective end time.

**Expected result**
- It remains `OVERSTAY` and on premises. Time alone never produces `CHECKED_OUT`.

### TC-COUT-032 — The flow works on a phone or tablet browser at the gate
**Type:** Positive · **Traces:** NFR-1.2

**Steps**
1. Perform a check-out on a phone in portrait orientation.

**Expected result**
- The Inside list, the confirmation and the result are all usable at that size.

### TC-COUT-033 — States and alerts are distinguishable without colour
**Type:** Positive · **Traces:** NFR-4.4

**Steps**
1. View the Inside list, including an `OVERSTAY` row, in greyscale.

**Expected result**
- Each state is identifiable by icon plus plain-language text, not colour alone.

### TC-COUT-034 — An unreachable system does not block departure
**Type:** Negative · **Traces:** NFR-4.1, NFR-4.2

**Steps**
1. Make the system unreachable and attempt a check-out.

**Expected result**
- The failure is evident so the guard can fall back to the documented manual paper
  register. No visit is left partially checked out.

---

## Traceability

| Source | Covered by |
|---|---|
| AC-9 | TC-COUT-021, 022 |
| AC-10 | TC-COUT-027 |
| FR-4.1 | TC-COUT-001 |
| FR-4.2 / NFR-4.5 | TC-COUT-004, 005, 006 |
| FR-4.3 / NFR-3.4 | TC-COUT-014, 015, 016 |
| FR-4.4 | TC-COUT-007, 008, 009, 010 |
| FR-4.5 / BR-7 | TC-COUT-021, 023 |
| FR-2.1 / FR-2.2 / FR-2.3 | TC-COUT-002, 020 |
| FR-5.1 | TC-COUT-024 |
| FR-5.4 | TC-COUT-025 |
| FR-7.3 / FR-7.4 | TC-COUT-023 |
| FR-9.2 | TC-COUT-019 |
| FR-9.3 / FR-9.4 / BR-11 | TC-COUT-017, 022 |
| BR-6 | TC-COUT-026, 028, 029 |
| NFR-3.2 / NFR-3.3 | TC-COUT-011, 012, 026, 027 |
| NFR-5.2 | TC-COUT-018 |
| NFR-1.2 / NFR-4.4 | TC-COUT-032, 033 |
| NFR-4.1 / NFR-4.2 | TC-COUT-034 |
| §4.2 (terminal, eligible states) | TC-COUT-011, 012, 013 |
| D-1 / §11 | TC-COUT-030, 031 |
