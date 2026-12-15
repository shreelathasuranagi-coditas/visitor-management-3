# Visits (lifecycle state machine) — Test Cases

> Derived from `specifications/visits/spec.md` and `requirement.md` v1.0.
> No implementation exists yet (O-1 open), so cases are written against stated behaviour
> and contracts only.

## Conventions

- **Type** — Positive, Negative, Boundary, Security, or Open (blocked on an undecided item).
- **Traces** — the source id in `requirement.md`, or the spec's §8 derived criterion (`§8-n`).
- The eight states are `EXPECTED`, `CHECKED_IN`, `OVERDUE`, `EXTENDED`, `OVERSTAY`,
  `CHECKED_OUT`, `NO_SHOW`, `CANCELLED` (§4.1).
- **On-premises states** are `CHECKED_IN`, `OVERDUE`, `EXTENDED`, `OVERSTAY` (§4.3).
- **Terminal states** are `CHECKED_OUT`, `CANCELLED`, `NO_SHOW` (§4.3).
- This module exposes no screens; cases exercise transition requests arriving from other modules.

## Global preconditions

- Active accounts: interviewers I1 and I2, security S1, admin A1.
- Visit V1 is registered by I1; visit V2 by I2.
- A scheduled evaluation drives the time-based transitions (`scheduler`).

---

## 1. Creation and initial state

### TC-VIS-001 — A created visit starts in EXPECTED with zero extensions
**Type:** Positive · **Traces:** FR-1.2, §7, §8-1

**Steps**
1. Create a visit via registration.

**Expected result**
- State is `EXPECTED`.
- `extensions used` is 0.
- `effective_end_time` equals `expected_end_time`.

### TC-VIS-002 — effective_end_time tracks expected_end_time plus 15 minutes per extension
**Type:** Positive · **Traces:** FR-6.2, FR-6.3, §4.5

**Preconditions:** V1 has `expected_end_time` 10:45 and is `OVERDUE`.

**Steps**
1. Grant one extension; read `effective_end_time`.
2. After it elapses and V1 returns to `OVERDUE`, grant a second; read again.

**Expected result**
- After one extension: 11:00. After two: 11:15.
- The relationship `effective_end_time = expected_end_time + (15 × extensions used)` holds throughout.

### TC-VIS-003 — Only the eight defined states are valid
**Type:** Negative · **Traces:** §4.1, §6

**Steps**
1. Request a transition to a state value outside the eight.

**Expected result**
- Rejected without side effects; the visit is unchanged.

---

## 2. Legal transitions (one case per edge in §4.2)

### TC-VIS-004 — EXPECTED → CHECKED_IN on check-in
**Type:** Positive · **Traces:** FR-3.5, **AC-3**, §8-2

**Steps**
1. As S1, check V1 in with a live photograph.

**Expected result**
- State becomes `CHECKED_IN`; `actual_check_in_time` is server-set; `checked in by` is S1;
  the photo reference is stored.

### TC-VIS-005 — EXPECTED → CANCELLED on cancel
**Type:** Positive · **Traces:** FR-1.3, §8-2

**Steps**
1. As I1, cancel the `EXPECTED` visit V1 and confirm.

**Expected result**
- State becomes `CANCELLED`.

### TC-VIS-006 — EXPECTED → NO_SHOW by the end-of-day job
**Type:** Positive · **Traces:** FR-8.1, **AC-11**, §8-2

**Preconditions:** V1 is `EXPECTED` on a past interview date.

**Steps**
1. Run the end-of-day job.

**Expected result**
- State becomes `NO_SHOW`. The transition has no human actor and is recorded against
  the system.

### TC-VIS-007 — CHECKED_IN → OVERDUE when effective end time elapses
**Type:** Positive · **Traces:** FR-5.2, **AC-5**, §8-2

**Preconditions:** V1 is `CHECKED_IN` with `effective_end_time` in the past, not checked out.

**Steps**
1. Let the scheduled evaluation run.

**Expected result**
- State becomes `OVERDUE`.

### TC-VIS-008 — OVERDUE → EXTENDED on a granted extension
**Type:** Positive · **Traces:** FR-6.5, **AC-6**, §8-2

**Preconditions:** V1 is `OVERDUE` with fewer than two extensions used.

**Steps**
1. As I1, grant a 15-minute extension.

**Expected result**
- State becomes `EXTENDED`; `effective_end_time` increases by exactly 15 minutes;
  `extensions used` increments by 1.

### TC-VIS-009 — EXTENDED → OVERDUE when the extended end passes with extensions remaining
**Type:** Positive · **Traces:** FR-6.5, FR-5.2, §8-2

**Preconditions:** V1 is `EXTENDED` with 1 extension used; its new effective end time has passed.

**Steps**
1. Let the scheduled evaluation run.

**Expected result**
- State returns to `OVERDUE`; `extensions used` remains 1.

### TC-VIS-010 — OVERDUE → OVERSTAY when the effective end passes with both extensions used
**Type:** Positive · **Traces:** FR-7.1, **AC-8**, §8-2, §8-6

**Preconditions:** V1 is `OVERDUE` with 2 extensions used and its effective end time has passed.

**Steps**
1. Let the scheduled evaluation run.

**Expected result**
- State becomes `OVERSTAY`; `overstay_flagged_at` is set by the server.

### TC-VIS-011 — Check-out succeeds from each of the four on-premises states
**Type:** Positive · **Traces:** FR-4.4, **AC-9**, §8-4

**Steps**
1. Prepare four visits, one in each of `CHECKED_IN`, `OVERDUE`, `EXTENDED`, `OVERSTAY`.
2. As S1, check each out.

**Expected result**
- All four become `CHECKED_OUT`, each recording `actual_check_out_time` (server-set)
  and `checked out by` = S1.

---

## 3. Illegal transitions

### TC-VIS-012 — EXPECTED cannot go directly to CHECKED_OUT
**Type:** Negative · **Traces:** §4.2, §8-2

**Steps**
1. Request a check-out on an `EXPECTED` visit.

**Expected result**
- Rejected without side effects; the visit remains `EXPECTED`. Check-out is only legal
  from an on-premises state.

### TC-VIS-013 — A checked-in visit cannot be cancelled
**Type:** Negative · **Traces:** FR-1.3, D-8, §4.2

**Steps**
1. As I1, then A1, request cancel on a `CHECKED_IN` visit.

**Expected result**
- Rejected for both roles; the visit remains `CHECKED_IN`.

### TC-VIS-014 — CHECKED_IN cannot go directly to OVERSTAY
**Type:** Negative · **Traces:** §4.2, FR-7.1, §8-6

**Preconditions:** V1 is `CHECKED_IN` with 0 extensions used and its effective end time passed.

**Steps**
1. Let the scheduled evaluation run.

**Expected result**
- The visit becomes `OVERDUE`, never `OVERSTAY`. `OVERSTAY` is reachable only from
  `OVERDUE` with both extensions used.

### TC-VIS-015 — A terminal visit rejects every transition, for every role
**Type:** Negative · **Traces:** §4.2 Rules, §8-3

**Steps**
1. For each of a `CHECKED_OUT`, a `CANCELLED` and a `NO_SHOW` visit, request check-in,
   check-out, cancel and extend — as I1, S1 and A1 in turn.

**Expected result**
- Every request is rejected without changing the visit, including those made by Admin.

### TC-VIS-016 — A checked-out visit cannot be reopened
**Type:** Negative · **Traces:** §4.2 Rules, §4.3, §8-3

**Steps**
1. Attempt to move a `CHECKED_OUT` visit back to any on-premises state.

**Expected result**
- Rejected. A returning candidate requires a brand new registration.

### TC-VIS-017 — A NO_SHOW visit cannot later be checked in
**Type:** Negative · **Traces:** FR-8.1, §4.3, §8-3

**Steps**
1. As S1, attempt to check in a `NO_SHOW` visit.

**Expected result**
- Rejected; the visit remains `NO_SHOW`.

### TC-VIS-018 — Check-in is rejected against any state other than EXPECTED
**Type:** Negative · **Traces:** FR-3.8, BR-1, §8-7

**Steps**
1. As S1, attempt check-in on visits in `CHECKED_IN`, `OVERDUE`, `EXTENDED`, `OVERSTAY`,
   `CHECKED_OUT`, `CANCELLED` and `NO_SHOW`.

**Expected result**
- All seven are rejected. There is no path to check in a person who was never registered,
  and no path to check a visit in twice.

### TC-VIS-019 — An extension is rejected from a state other than OVERDUE
**Type:** Negative · **Traces:** §4.2, FR-6.5

**Steps**
1. As I1, attempt an extension on visits in `EXPECTED`, `CHECKED_IN` and `EXTENDED`.

**Expected result**
- All rejected; `extensions used` is unchanged in each case.

---

## 4. Extension cap and the overdue cycle

### TC-VIS-020 — A visit cycles OVERDUE → EXTENDED → OVERDUE at most twice
**Type:** Boundary · **Traces:** §4.2 Rules, FR-6.3, §8-6

**Steps**
1. Drive V1 through: `CHECKED_IN` → `OVERDUE` → extend → `EXTENDED` → elapse → `OVERDUE`
   → extend → `EXTENDED` → elapse → `OVERDUE`.
2. Let the evaluation run once more.

**Expected result**
- The two cycles complete, then the visit moves to `OVERSTAY` — never a third cycle.

### TC-VIS-021 — A third extension is rejected server-side
**Type:** Security · **Traces:** FR-6.3, BR-4, NFR-3.5, §8-5

**Preconditions:** V1 has 2 extensions used.

**Steps**
1. Request a third extension directly against the server, bypassing the interface.

**Expected result**
- Rejected. `extensions used` stays at 2 and `effective_end_time` is unchanged.
  The cap is enforced server-side, never by the interface alone.

### TC-VIS-022 — extensions used never leaves the range 0–2
**Type:** Boundary · **Traces:** §7, FR-6.3

**Steps**
1. Across the full lifecycle of TC-VIS-020, read `extensions used` after each transition.

**Expected result**
- The value is only ever 0, 1 or 2, and only ever increments by exactly 1.

### TC-VIS-023 — Each extension adds exactly 15 minutes, not a caller-supplied amount
**Type:** Security · **Traces:** FR-6.2, BR-4, NFR-3.4

**Steps**
1. Request an extension supplying a duration of 60 minutes.

**Expected result**
- The supplied duration is ignored; exactly 15 minutes is added.

---

## 5. Authorisation of transition requests

### TC-VIS-024 — Security cannot cause an extension
**Type:** Security · **Traces:** BR-5, FR-6.6, §8-11

**Steps**
1. As S1, request an extension on an `OVERDUE` visit.

**Expected result**
- Rejected server-side; state and extension count unchanged.

### TC-VIS-025 — An interviewer cannot cause check-in or check-out
**Type:** Security · **Traces:** BR-6, §8-11

**Steps**
1. As I1, request check-in on their own `EXPECTED` visit.
2. As I1, request check-out on their own `CHECKED_IN` visit.

**Expected result**
- Both rejected server-side; neither visit changes state.

### TC-VIS-026 — An interviewer cannot read or act on another interviewer's visit
**Type:** Security · **Traces:** **AC-10**, NFR-3.3

**Steps**
1. As I1, read V2 by direct identifier, then request a cancel and an extension on it.

**Expected result**
- All denied by the server; V2 is unchanged and no candidate detail is returned.

### TC-VIS-027 — Security cannot create or cancel a visit
**Type:** Security · **Traces:** §3, BR-1

**Steps**
1. As S1, request visit creation, then a cancel on an `EXPECTED` visit.

**Expected result**
- Both rejected server-side.

### TC-VIS-028 — System-initiated transitions carry no human actor
**Type:** Positive · **Traces:** FR-5.2, FR-7.1, FR-8.1, §3

**Steps**
1. Drive a visit to `OVERDUE`, to `OVERSTAY`, and another to `NO_SHOW`.
2. As A1, read the audit events for all three.

**Expected result**
- Each event is recorded against the system rather than a user; no human actor is attributed.

---

## 6. Timing and timestamps

### TC-VIS-029 — A client-supplied timestamp on a transition is ignored
**Type:** Security · **Traces:** NFR-3.4, §8-8

**Steps**
1. Submit a check-in, an extension and a check-out, each carrying a client-supplied
   timestamp well in the past.

**Expected result**
- All three stored times match server time; the supplied values have no effect, so
  extension and check-out times cannot be manipulated.

### TC-VIS-030 — Times are stored in UTC and rendered in local site time for all roles
**Type:** Positive · **Traces:** NFR-5.2, A5, §8-9

**Steps**
1. Inspect the stored value of `actual_check_in_time`.
2. View the same visit as I1, S1 and A1.

**Expected result**
- Stored value is UTC; all three roles see the identical local site time.

### TC-VIS-031 — overstay_flagged_at is set when the visit enters OVERSTAY
**Type:** Positive · **Traces:** §7, §4.5

**Steps**
1. Drive V1 to `OVERSTAY`.

**Expected result**
- `overstay_flagged_at` holds the server time of the transition.

---

## 7. Audit emission

### TC-VIS-032 — Each successful transition writes exactly one audit event
**Type:** Positive · **Traces:** FR-9.3, §8-10

**Steps**
1. Drive a visit through create → check-in → overdue → extend → overdue → extend →
   overdue → overstay → check-out.
2. As A1, read the audit trail.

**Expected result**
- One event per transition, in order, each carrying event type, server timestamp, actor,
  actor role, and before / after state.
- The full sequence is visible, satisfying **AC-9**.

### TC-VIS-033 — A rejected transition writes no audit event
**Type:** Negative · **Traces:** FR-9.3, §8-10, §4.6

**Steps**
1. Attempt several illegal and unauthorised transitions.
2. As A1, read the audit trail.

**Expected result**
- No audit events were written for the rejected attempts, and no visit changed.

### TC-VIS-034 — updated at is bumped on an accepted transition only
**Type:** Positive · **Traces:** §7, §4.6

**Steps**
1. Note `updated at`; attempt a rejected transition; read it again.
2. Apply an accepted transition; read it again.

**Expected result**
- Unchanged after the rejection; advanced after the accepted transition.

---

## 8. Concurrency

### TC-VIS-035 — Concurrent check-out and overstay evaluation yield exactly one outcome
**Type:** Boundary · **Traces:** §4.6, §8-12

**Preconditions:** V1 is `OVERDUE` with 2 extensions used, at the instant its effective
end time elapses.

**Steps**
1. Issue a check-out at the same instant the scheduled `→ OVERSTAY` evaluation runs.

**Expected result**
- Exactly one transition is applied. The loser is rejected as no longer legal from the
  resulting state.
- Exactly one audit event is written for the applied transition; the visit holds one
  coherent state.

### TC-VIS-036 — Two concurrent check-outs apply only once
**Type:** Boundary · **Traces:** §4.6, §8-12

**Steps**
1. Issue two check-out requests for the same `CHECKED_IN` visit simultaneously.

**Expected result**
- One succeeds; the other is rejected as illegal from `CHECKED_OUT`.
- `actual_check_out_time` and `checked out by` are written once, and one audit event exists.

### TC-VIS-037 — Two concurrent extension requests do not both consume the cap incorrectly
**Type:** Boundary · **Traces:** FR-6.3, NFR-3.5, §4.6

**Preconditions:** V1 is `OVERDUE` with 1 extension used.

**Steps**
1. Issue two extension requests simultaneously.

**Expected result**
- `extensions used` ends at 2, never 3, and `effective_end_time` advances by at most
  the legal amount. At most one request succeeds from the resulting state.

---

## 9. Purged visits

### TC-VIS-038 — A purged visit retains state and timing with identifying fields empty
**Type:** Positive · **Traces:** FR-10.2, **AC-13**, §5

**Preconditions:** V1 has been purged by `data-retention`; its `purged flag` is set.

**Steps**
1. Read V1.

**Expected result**
- Candidate name, mobile, email, ID proof type and digits, and photo reference are empty.
- State, interview date, scheduled and actual times, extensions used, interviewer and
  location remain intact and readable. The module tolerates the purged record without error.

---

## Traceability

| Source | Covered by |
|---|---|
| AC-3 | TC-VIS-004 |
| AC-5 | TC-VIS-007 |
| AC-6 | TC-VIS-008 |
| AC-7 | TC-VIS-021 (and `extensions/test-cases.md`) |
| AC-8 | TC-VIS-010 |
| AC-9 | TC-VIS-011, 032 |
| AC-10 | TC-VIS-026 |
| AC-11 | TC-VIS-006 |
| AC-13 | TC-VIS-038 |
| §4.1 (eight states) | TC-VIS-001, 003 |
| §4.2 (legal transitions) | TC-VIS-004–011 |
| §4.2 (illegal / terminal) | TC-VIS-012–019 |
| §4.5 (timing) | TC-VIS-002, 029, 030, 031 |
| §4.6 (transition handling, concurrency) | TC-VIS-033, 034, 035, 036, 037 |
| FR-3.8 / BR-1 | TC-VIS-018 |
| FR-4.4 | TC-VIS-011 |
| FR-6.2 / FR-6.3 / BR-4 / NFR-3.5 | TC-VIS-020, 021, 022, 023 |
| FR-7.1 | TC-VIS-010, 014 |
| FR-8.1 | TC-VIS-006, 017 |
| FR-9.3 | TC-VIS-028, 032, 033 |
| FR-10.2 | TC-VIS-038 |
| BR-5 / BR-6 | TC-VIS-024, 025 |
| NFR-3.3 | TC-VIS-026 |
| NFR-3.4 / NFR-5.2 | TC-VIS-023, 029, 030 |
| §8-1 … §8-12 | 001, 004–019, 015, 011, 021, 010/020, 018, 029, 030, 032/033, 024/025, 035/036 |
