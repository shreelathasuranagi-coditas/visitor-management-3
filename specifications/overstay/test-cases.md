# Overstay detection and escalation — Test Cases

> Derived from `specifications/overstay/spec.md` and `requirement.md` v1.0.
> No implementation exists yet (O-1, O-2 open), so cases are written against stated
> behaviour and contracts only.

## Conventions

- **Type** — Positive, Negative, Boundary, Security, or Open (blocked on an undecided item).
- **Traces** — the source id in `requirement.md`, or the spec's §8 derived criteria.
- The evaluated quantity is `effective_end_time = expected_end_time + (15 × extensions_used)`.
- The `→ OVERDUE`, `→ OVERSTAY` and `→ NO_SHOW` transitions are system-initiated and
  carry no human actor.

## Global preconditions

- Active accounts: interviewers I1 (owner of V1) and I2, security S1, admin A1.
- V1 has `expected_end_time` 10:45 and is in an on-premises state unless stated otherwise.
- The repeated evaluation driven by `scheduler` is running.

---

## 1. The OVERDUE / OVERSTAY branch

### TC-OVS-001 — Effective end time passing with 0 extensions produces OVERDUE
**Type:** Positive · **Traces:** **AC-5**, FR-5.2, FR-7.1, §8 derived

**Preconditions:** V1 is `CHECKED_IN`, `extensions_used` = 0, no check-out recorded.

**Steps**
1. Let server time pass 10:45 and the evaluation run.

**Expected result**
- State becomes `OVERDUE`, never `OVERSTAY`.
- An in-app notification of type `OVERDUE` is raised to I1.
- The dashboard row turns amber.

### TC-OVS-002 — Effective end time passing with 1 extension produces OVERDUE
**Type:** Positive · **Traces:** FR-5.2, FR-7.1, §8 derived

**Preconditions:** V1 is `EXTENDED`, `extensions_used` = 1, `effective_end_time` 11:00.

**Steps**
1. Let server time pass 11:00 and the evaluation run.

**Expected result**
- State returns to `OVERDUE` with a fresh `OVERDUE` notification. Not `OVERSTAY`.

### TC-OVS-003 — Effective end time passing with 2 extensions produces OVERSTAY
**Type:** Positive · **Traces:** **AC-8**, FR-7.1, §8 derived

**Preconditions:** V1 is `EXTENDED`, `extensions_used` = 2, `effective_end_time` 11:15.

**Steps**
1. Let server time pass 11:15 and the evaluation run.

**Expected result**
- State becomes `OVERSTAY` on that same expiry.

### TC-OVS-004 — The branch is decided solely by the stored extension count
**Type:** Boundary · **Traces:** FR-5.2, FR-7.1, §4 (The branch)

**Steps**
1. Prepare two on-premises visits with identical timings, one at `extensions_used` = 1
   and one at 2.
2. Let both effective end times elapse.

**Expected result**
- The first becomes `OVERDUE`, the second `OVERSTAY`. Nothing other than the extension
  count differentiates them.

### TC-OVS-005 — OVERSTAY requires the visitor to still be on premises
**Type:** Negative · **Traces:** FR-7.1, §8 derived

**Preconditions:** V1 has `extensions_used` = 2 and was checked out before 11:15.

**Steps**
1. Let server time pass 11:15 and the evaluation run.

**Expected result**
- The visit stays `CHECKED_OUT`. It never enters `OVERDUE` or `OVERSTAY`.

### TC-OVS-006 — A visit checked out before its end time never becomes overdue
**Type:** Negative · **Traces:** FR-5.2, FR-7.1, §8 derived

**Preconditions:** V1 is checked out at 10:30, before its 10:45 effective end time.

**Steps**
1. Let the evaluation run repeatedly past 10:45.

**Expected result**
- No `OVERDUE` transition, no notification, no amber flag.

### TC-OVS-007 — The maximum of two cycles is respected before OVERSTAY
**Type:** Boundary · **Traces:** §4.2, §8 derived

**Steps**
1. Drive V1 through `CHECKED_IN` → `OVERDUE` → extend → `EXTENDED` → elapse →
   `OVERDUE` → extend → `EXTENDED` → elapse.

**Expected result**
- Exactly two `OVERDUE → EXTENDED → OVERDUE` cycles occur, then `OVERSTAY`.

---

## 2. Scope of evaluation

### TC-OVS-008 — Only on-premises visits are evaluated
**Type:** Positive · **Traces:** FR-5.1, §4 (Continuous evaluation)

**Steps**
1. Prepare visits in `CHECKED_IN`, `OVERDUE` and `EXTENDED` with elapsed end times.
2. Let the evaluation run.

**Expected result**
- All three are evaluated and transition as the branch rule dictates.

### TC-OVS-009 — EXPECTED and terminal visits are never transitioned by this module
**Type:** Negative · **Traces:** FR-5.1, §4 (Continuous evaluation)

**Steps**
1. Prepare visits in `EXPECTED`, `CHECKED_OUT`, `CANCELLED` and `NO_SHOW` with elapsed
   end times.
2. Let the evaluation run repeatedly.

**Expected result**
- None transitions to `OVERDUE` or `OVERSTAY`; all are out of scope.

### TC-OVS-010 — An already-OVERSTAY visit is not re-transitioned
**Type:** Negative · **Traces:** §4 (Continuous evaluation)

**Steps**
1. With V1 in `OVERSTAY`, let the evaluation run many times.

**Expected result**
- No further transition and no duplicate `FINAL_OVERSTAY` notification;
  `overstay_flagged_at` is not overwritten.

### TC-OVS-011 — The effective end time is re-read at each evaluation, never cached
**Type:** Boundary · **Traces:** FR-5.1, §4 (Effective end time)

**Preconditions:** V1 is `OVERDUE` with `extensions_used` = 0.

**Steps**
1. Grant an extension so the effective end time moves out by 15 minutes, landing between
   two evaluations.
2. Let the next evaluation run.

**Expected result**
- The evaluation uses the new effective end time; V1 is not re-flagged overdue against
  the stale value.

### TC-OVS-012 — Purged visits are never evaluated
**Type:** Positive · **Traces:** FR-10.2, §5

**Steps**
1. Let the evaluation run with purged (anonymised) visits present.

**Expected result**
- They are never evaluated, being in a terminal state; no error occurs and no
  transition is attempted.

---

## 3. Timing bounds

### TC-OVS-013 — Detection fires within 1 minute of the effective end time elapsing
**Type:** Boundary · **Traces:** NFR-2.3, **AC-5**, §8 derived

**Steps**
1. Note the exact effective end time.
2. Let it elapse and record the timestamp of the resulting transition.

**Expected result**
- The gap between the effective end time and the recorded transition timestamp does not
  exceed 1 minute.

### TC-OVS-014 — The dashboard reflects the state change within 30 seconds
**Type:** Boundary · **Traces:** NFR-2.2, FR-2.6, §6

**Steps**
1. With S1 viewing the dashboard without reloading, let a visit become `OVERDUE`.

**Expected result**
- The amber flag appears within 30 seconds of the state change, with no manual reload.

### TC-OVS-015 — All comparison timestamps are server-set and stored in UTC
**Type:** Security · **Traces:** NFR-3.4, NFR-5.2

**Steps**
1. Set a client device clock well off true time.
2. Let an evaluation run and inspect the recorded transition time.

**Expected result**
- The comparison uses server time only; the stored value is UTC and displays in local
  site time for every role.

### TC-OVS-016 — Evaluation frequency and mechanism are not fixed by this module
**Type:** Open · **Traces:** O-1, O-2, §6

**Steps**
1. Review how the repeated evaluation is driven.

**Expected result**
- Only the 1-minute detection bound is asserted.
- **Blocked on O-1 / O-2** — whether evaluation is scheduled or event-driven, and its
  frequency, depend on the undecided stack and hosting choices.

---

## 4. Entering OVERSTAY (FR-7.2)

### TC-OVS-017 — The visit is pinned in red at the top of the Inside list
**Type:** Positive · **Traces:** **AC-8**, FR-7.2, FR-2.4, §8 derived

**Steps**
1. Drive V1 to `OVERSTAY` and view the gate dashboard as S1.

**Expected result**
- V1 is pinned to the top of the Inside list, highlighted in red, with an explicit label
  and the elapsed overdue duration, carrying a persistent alert for security to acknowledge.

### TC-OVS-018 — A final notification is raised to the registering interviewer
**Type:** Positive · **Traces:** **AC-8**, FR-7.2, §8 derived

**Steps**
1. Drive V1 to `OVERSTAY` and view I1's notifications.

**Expected result**
- A `FINAL_OVERSTAY` notification states that no extensions remain and security has
  been alerted.

### TC-OVS-019 — The extend action is permanently disabled on entering OVERSTAY
**Type:** Security · **Traces:** FR-7.2, §8 derived

**Steps**
1. Drive V1 to `OVERSTAY`.
2. As I1, then A1, attempt an extension, including by a direct server request.

**Expected result**
- Refused server-side for both roles; the disabling is permanent for that visit.

### TC-OVS-020 — overstay_flagged_at records the moment of escalation
**Type:** Positive · **Traces:** §7, §4 (Entering OVERSTAY)

**Steps**
1. Drive V1 to `OVERSTAY` and inspect the visit.

**Expected result**
- `overstay_flagged_at` holds the server time of the escalation.

### TC-OVS-021 — All three effects occur together on the transition
**Type:** Positive · **Traces:** FR-7.2

**Steps**
1. Drive V1 to `OVERSTAY` and inspect the dashboard, I1's notifications and the
   extend action in one pass.

**Expected result**
- The pinned red alert, the final notification and the disabled extend action are all
  in place; none is missing or delayed relative to the others.

---

## 5. Persistent alert and acknowledgement (FR-7.3 / FR-7.4)

### TC-OVS-022 — The alert stays active for as long as the visit is OVERSTAY
**Type:** Positive · **Traces:** FR-7.3, §8 derived

**Steps**
1. Leave V1 in `OVERSTAY` and observe the dashboard over time, including after a reload
   and a new sign-in.

**Expected result**
- The row stays pinned with the alert active and the elapsed overdue duration updating.

### TC-OVS-023 — Security acknowledgement records who is acting without clearing the alert
**Type:** Positive · **Traces:** FR-7.4, BR-7, §8 derived

**Steps**
1. As S1, acknowledge the alert on V1.

**Expected result**
- `overstay_acknowledged_by` records S1 and an *overstay acknowledged* audit entry is
  written with server timestamp and acting user.
- The state stays `OVERSTAY`, the row stays pinned, and the alert stays active.

### TC-OVS-024 — Acknowledgement does not change visit state
**Type:** Negative · **Traces:** FR-7.4

**Steps**
1. Record V1's state and timings, acknowledge, then compare.

**Expected result**
- Only `overstay_acknowledged_by` and `updated_at` change.

### TC-OVS-025 — There is no dismiss, snooze or manual-clear path for any role
**Type:** Security · **Traces:** BR-7, NFR-3.2, §8 derived

**Steps**
1. As S1, A1 and I1, search the interface for a dismiss or snooze control.
2. Submit a direct server request attempting to clear the alert.

**Expected result**
- No such control exists and every direct attempt is refused — including for Admin.

### TC-OVS-026 — Only check-out clears the alert
**Type:** Positive · **Traces:** **AC-9**, BR-7, FR-4.5

**Steps**
1. As S1, check the `OVERSTAY` visitor out.

**Expected result**
- The red alert clears, the row unpins, the state becomes `CHECKED_OUT`, and the full
  sequence is visible in the audit trail.

### TC-OVS-027 — Escalation never blocks the exit path
**Type:** Positive · **Traces:** FR-4.4, §4.2, §6

**Steps**
1. With the alert active and unacknowledged, attempt check-out.

**Expected result**
- Check-out is permitted from `OVERSTAY`; acknowledgement is not a precondition.

### TC-OVS-028 — An interviewer cannot acknowledge an overstay alert
**Type:** Security · **Traces:** §3, NFR-3.2

**Steps**
1. As I1, attempt to acknowledge the alert on their own visit V1.

**Expected result**
- Refused server-side; acknowledgement is a Security and Admin capability only.

---

## 6. Visual distinction and visibility

### TC-OVS-029 — OVERDUE renders amber and OVERSTAY red, distinguishable without colour
**Type:** Positive · **Traces:** FR-5.6, FR-2.4, NFR-4.4, §8 derived

**Steps**
1. Display an `OVERDUE` row and an `OVERSTAY` row side by side.
2. View both in greyscale.

**Expected result**
- Amber versus red in colour; in greyscale each still carries a distinct text label and
  icon, so the two remain distinguishable without colour.

### TC-OVS-030 — An interviewer sees the amber flag only on their own visits
**Type:** Security · **Traces:** FR-1.4, NFR-3.3, §3

**Steps**
1. As I1, view overdue visits while I2 also has an overdue visit.

**Expected result**
- Only I1's own overdue visit is visible; I2's never appears.

### TC-OVS-031 — Security and Admin see all overdue and overstay visits
**Type:** Positive · **Traces:** §3, FR-2.1

**Steps**
1. As S1 and then A1, view the dashboard with overdue and overstay visits from several
   interviewers.

**Expected result**
- All appear, regardless of registering interviewer.

---

## 7. Audit

### TC-OVS-032 — Marked overdue and marked overstay write immutable audit entries
**Type:** Positive · **Traces:** FR-9.3, FR-9.4, BR-11, §8 derived

**Steps**
1. Drive V1 through `OVERDUE` and then `OVERSTAY`.
2. As A1, read the audit trail, then attempt to edit and delete the entries.

**Expected result**
- A *marked overdue* and a *marked overstay* entry exist, each with before / after state
  and a server timestamp.
- Both edit and delete are refused, including for Admin.

### TC-OVS-033 — System-initiated transitions record the system as actor
**Type:** Positive · **Traces:** FR-9.3, §3, §4 (Audit)

**Steps**
1. Read the *marked overdue* and *marked overstay* entries.

**Expected result**
- The actor is the system rather than a human user.

### TC-OVS-034 — Acknowledgement is audited with the acting human user
**Type:** Positive · **Traces:** FR-7.4, FR-9.3

**Steps**
1. As S1, acknowledge an alert and read the audit trail.

**Expected result**
- An *overstay acknowledged* entry records S1 with actor role `SECURITY` and a
  server timestamp.

### TC-OVS-035 — Resolution of the escalation is recorded by check-out, not here
**Type:** Positive · **Traces:** FR-4.5, §4 (Audit)

**Steps**
1. Check an `OVERSTAY` visit out and read the audit trail.

**Expected result**
- The *checked out* event carries the resolution of the escalation; this module writes
  no separate resolution event.

---

## Traceability

| Source | Covered by |
|---|---|
| AC-5 | TC-OVS-001, 013 |
| AC-8 | TC-OVS-003, 017, 018 |
| AC-9 | TC-OVS-026 |
| FR-5.1 | TC-OVS-008, 009, 011 |
| FR-5.2 | TC-OVS-001, 002, 006 |
| FR-5.6 | TC-OVS-029 |
| FR-7.1 | TC-OVS-003, 004, 005 |
| FR-7.2 | TC-OVS-017, 018, 019, 020, 021 |
| FR-7.3 | TC-OVS-022 |
| FR-7.4 | TC-OVS-023, 024, 028, 034 |
| FR-2.4 | TC-OVS-017, 029 |
| FR-2.6 / NFR-2.2 | TC-OVS-014 |
| FR-4.4 / FR-4.5 | TC-OVS-026, 027, 035 |
| FR-9.3 / FR-9.4 / BR-11 | TC-OVS-032, 033, 034 |
| FR-10.2 | TC-OVS-012 |
| BR-7 | TC-OVS-023, 025, 026 |
| NFR-2.3 | TC-OVS-013 |
| NFR-3.2 / NFR-3.3 | TC-OVS-025, 028, 030 |
| NFR-3.4 / NFR-5.2 | TC-OVS-015 |
| NFR-4.4 | TC-OVS-029 |
| §4.2 (bounded cycle) | TC-OVS-007 |
| §7 (overstay_flagged_at) | TC-OVS-020 |
| O-1 / O-2 (open) | TC-OVS-016 |
