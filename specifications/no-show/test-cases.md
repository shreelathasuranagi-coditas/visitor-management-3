# No-show handling — Test Cases

> Derived from `specifications/no-show/spec.md` and `requirement.md` v1.0.
> No implementation exists yet (O-1 open), so cases are written against stated behaviour
> and contracts only. The end-of-day boundary is **open (O-5)**; no fixed clock time
> is asserted anywhere below.

## Conventions

- **Type** — Positive, Negative, Boundary, Security, or Open (blocked on an undecided item).
- **Traces** — the source id in `requirement.md`, or the spec's §8 derived criterion (`§8-n`).
- **The sweep** — the scheduled end-of-day process that selects visits still in `EXPECTED`
  on a past date and moves them to `NO_SHOW`.

## Global preconditions

- Active accounts: interviewers I1 (owner of V1) and I2, security S1, admin A1.
- V1 is `EXPECTED` on a past interview date unless a case says otherwise.

---

## 1. The end-of-day sweep

### TC-NSH-001 — A registration never checked in is marked NO_SHOW after end of day
**Type:** Positive · **Traces:** **AC-11**, FR-8.1, §8-1

**Steps**
1. Run the end-of-day sweep.

**Expected result**
- V1's state becomes `NO_SHOW`.

### TC-NSH-002 — Selection is "still EXPECTED on a past date"
**Type:** Positive · **Traces:** FR-8.1, §4 (The end-of-day sweep)

**Preconditions:** Several `EXPECTED` visits across different past dates.

**Steps**
1. Run the sweep once.

**Expected result**
- Every past-dated `EXPECTED` visit is marked `NO_SHOW`, not only those from the
  most recent day.

### TC-NSH-003 — Visits in any other state are untouched
**Type:** Negative · **Traces:** FR-8.1, §4.2, §8-2

**Preconditions:** Past-dated visits exist in `CHECKED_IN`, `CHECKED_OUT`, `CANCELLED`,
`OVERDUE`, `EXTENDED` and `OVERSTAY`.

**Steps**
1. Run the sweep.

**Expected result**
- None of them changes state. Only `EXPECTED` is eligible.

### TC-NSH-004 — A visit on today's date is not marked NO_SHOW
**Type:** Boundary · **Traces:** FR-8.1, FR-3.7, §8-8

**Preconditions:** V1 is `EXPECTED` with today's interview date, still inside the
check-in grace window.

**Steps**
1. Run the sweep.

**Expected result**
- V1 remains `EXPECTED`; it could still legitimately arrive.

### TC-NSH-005 — The sweep does not run before the check-in window closes
**Type:** Boundary · **Traces:** FR-3.7, BR-3, §6, §8-8

**Steps**
1. Attempt to run the sweep while the check-in grace window for today's visits is
   still open.

**Expected result**
- Today's `EXPECTED` visits are not marked `NO_SHOW`. The sweep never marks visits
  absent while they could still arrive.

### TC-NSH-006 — A missed run is caught by the next run
**Type:** Boundary · **Traces:** FR-8.1, §4 (Late or missed runs), §8-9

**Preconditions:** Past-dated `EXPECTED` visits exist from several days, with no sweep run.

**Steps**
1. Skip the sweep for two days, then run it.

**Expected result**
- All outstanding past-dated `EXPECTED` visits are marked `NO_SHOW`. No visit is
  skipped permanently, because selection is by state and date rather than by "yesterday".

### TC-NSH-007 — Re-running the sweep is idempotent
**Type:** Boundary · **Traces:** FR-8.1, FR-9.3

**Steps**
1. Run the sweep twice in succession.
2. Read the audit trail for V1.

**Expected result**
- V1 is marked `NO_SHOW` once. The second run selects nothing for it and writes no
  second audit event.

### TC-NSH-008 — The end-of-day boundary is shared with the check-in window
**Type:** Open · **Traces:** O-5, FR-3.7, §8-10

**Steps**
1. Change the configured end-of-day value.
2. Observe both the sweep's trigger point and the close of the check-in window.

**Expected result**
- Both resolve to the same value, consumed identically by `no-show`, `scheduler`
  and `check-in`.
- **Blocked on O-5** — whether the value is a site-wide constant or a per-site setting
  is undecided, and no fixed time is assumed.

---

## 2. No manual path

### TC-NSH-009 — No role can mark a visit NO_SHOW manually
**Type:** Security · **Traces:** §3, FR-8.1, §6

**Steps**
1. As I1, S1 and A1 in turn, look for a manual no-show action.
2. Submit a direct request to set `NO_SHOW` on an `EXPECTED` visit.

**Expected result**
- No such action is offered to any role, and every direct request is refused server-side.
  The transition is made only by the scheduled process.

### TC-NSH-010 — Cancellation is the distinct path for a call-off before the date
**Type:** Positive · **Traces:** FR-1.3, §3, §4

**Steps**
1. As I1, cancel an `EXPECTED` visit before its date.
2. Run the sweep after that date passes.

**Expected result**
- The visit is `CANCELLED`, not `NO_SHOW`. The sweep does not touch it; the two
  outcomes are distinct states from distinct modules.

---

## 3. No notification (FR-8.2)

### TC-NSH-011 — No notification is raised for the interviewer
**Type:** Negative · **Traces:** **AC-11**, FR-8.2, §8-3

**Steps**
1. Run the sweep on V1.
2. As I1, view the notification bell / badge.

**Expected result**
- No new notification appears and the unread count does not change.

### TC-NSH-012 — No Notification record is created
**Type:** Negative · **Traces:** FR-8.2, §5, §8-3

**Steps**
1. Run the sweep.
2. Inspect the stored notifications.

**Expected result**
- No `Notification` record exists for the transition. The entity is never written.

### TC-NSH-013 — No dashboard alert is raised for Security
**Type:** Negative · **Traces:** FR-8.2, §4 (No notification)

**Steps**
1. With S1 viewing the dashboard, run the sweep.

**Expected result**
- No alert, banner or escalation appears. A no-show is an absence of risk, unlike
  an overstay.

### TC-NSH-014 — No external message is sent
**Type:** Negative · **Traces:** FR-5.5, FR-8.2

**Steps**
1. Run the sweep and inspect all outbound channels.

**Expected result**
- No email, SMS or chat message is dispatched.

---

## 4. Visibility after the sweep

### TC-NSH-015 — The no-show leaves Expected and appears under Completed
**Type:** Positive · **Traces:** FR-2.1, §8-5

**Steps**
1. Run the sweep and view the gate dashboard as S1.

**Expected result**
- The visit no longer appears in the Expected group and appears under Completed,
  alongside checked-out and cancelled visits.

### TC-NSH-016 — The no-show appears in the registering interviewer's history
**Type:** Positive · **Traces:** FR-8.2, FR-9.1, §8-4

**Steps**
1. As I1, view the visit log.

**Expected result**
- V1 appears with final state `NO_SHOW`.

### TC-NSH-017 — The no-show appears in Admin history and is filterable by state
**Type:** Positive · **Traces:** FR-8.2, FR-9.1, §8-4

**Steps**
1. As A1, view the visit log and filter by state `NO_SHOW`.

**Expected result**
- V1 is returned by the filter.

### TC-NSH-018 — An interviewer sees only their own no-shows
**Type:** Security · **Traces:** FR-1.4, FR-9.1, §3

**Steps**
1. As I1, view no-shows while I2 also has one.

**Expected result**
- Only I1's own no-show appears.

---

## 5. Terminal state

### TC-NSH-019 — A NO_SHOW visit cannot be checked in
**Type:** Negative · **Traces:** FR-3.8, §4.2, §8-6

**Steps**
1. As S1, attempt to check V1 in after the sweep.

**Expected result**
- Refused server-side; V1 remains `NO_SHOW`. The terminal rule and the check-in guard
  reinforce each other.

### TC-NSH-020 — A NO_SHOW visit cannot be cancelled, extended or reopened
**Type:** Negative · **Traces:** §4.2, §8-6

**Steps**
1. As I1, S1 and A1 in turn, attempt to cancel, extend, check out, or return V1
   to `EXPECTED`.

**Expected result**
- Every attempt refused server-side, including those made by Admin.

### TC-NSH-021 — No role can reverse a no-show
**Type:** Security · **Traces:** §3, §4.2, §6

**Steps**
1. Search the interface as each role for a reopen or undo action.

**Expected result**
- None exists for any role.

### TC-NSH-022 — A candidate arriving later needs a new registration
**Type:** Negative · **Traces:** §4.2, §4 (Terminal state)

**Steps**
1. Attempt to reuse V1 for a visit on a later date.

**Expected result**
- Refused. A new registration is required, exactly as for a checked-out visit.

---

## 6. Data written and audit

### TC-NSH-023 — Only state and updated at are written
**Type:** Positive · **Traces:** §5

**Steps**
1. Record every Visit field before the sweep, run it, and compare.

**Expected result**
- Only `state` and `updated at` change.
- Scheduled times, interviewer, location, candidate details and extensions used are
  left exactly as registered.
- No check-in, check-out, photo or overstay attribute is set, because none of those
  events occurred.

### TC-NSH-024 — Exactly one marked no-show audit event is written per transition
**Type:** Positive · **Traces:** FR-9.3, §8-7

**Steps**
1. Run the sweep and read V1's audit trail as A1.

**Expected result**
- Exactly one *marked no-show* event showing `EXPECTED` → `NO_SHOW` with a
  server-set timestamp.

### TC-NSH-025 — The audit event records the system job as the acting party
**Type:** Positive · **Traces:** FR-9.3, §4 (The end-of-day sweep)

**Steps**
1. Read the *marked no-show* event.

**Expected result**
- The acting party is the system job, not a human user.

### TC-NSH-026 — The audit event cannot be edited or deleted
**Type:** Security · **Traces:** FR-9.4, BR-11, NFR-5.1, §6

**Steps**
1. As A1, attempt to edit and then delete the *marked no-show* event.

**Expected result**
- Both refused; the append-only record stands.

### TC-NSH-027 — Timestamps are server-set, stored in UTC and shown in local site time
**Type:** Security · **Traces:** NFR-3.4, NFR-5.2, A5

**Steps**
1. Inspect the transition timestamp stored and as displayed to each role.

**Expected result**
- Server-set, stored in UTC, rendered in local site time.

### TC-NSH-028 — The User entity and photographs are never written
**Type:** Positive · **Traces:** §5

**Steps**
1. Run the sweep and inspect user accounts and photo storage.

**Expected result**
- Neither is touched.

---

## 7. Retention

### TC-NSH-029 — A no-show visit is purged on the same 90-day clock
**Type:** Positive · **Traces:** FR-10.1, §5

**Preconditions:** A `NO_SHOW` visit whose interview date is more than 90 days ago.

**Steps**
1. Run the retention purge.

**Expected result**
- Its candidate personal data is purged. Purge eligibility is driven by the interview
  date, not by the visit's outcome.

---

## Traceability

| Source | Covered by |
|---|---|
| AC-11 | TC-NSH-001, 011 |
| FR-8.1 | TC-NSH-001, 002, 003, 006, 007, 009 |
| FR-8.2 | TC-NSH-011, 012, 013, 016, 017 |
| FR-1.3 (cancel path) | TC-NSH-010 |
| FR-1.4 / FR-9.1 | TC-NSH-016, 017, 018 |
| FR-2.1 | TC-NSH-015 |
| FR-3.7 / BR-3 | TC-NSH-004, 005 |
| FR-3.8 | TC-NSH-019 |
| FR-5.5 | TC-NSH-014 |
| FR-9.3 | TC-NSH-007, 024, 025 |
| FR-9.4 / BR-11 / NFR-5.1 | TC-NSH-026 |
| FR-10.1 | TC-NSH-029 |
| NFR-3.2 | TC-NSH-009, 020 |
| NFR-3.4 / NFR-5.2 | TC-NSH-027 |
| §3 (no manual path) | TC-NSH-009, 021 |
| §4.2 (terminal) | TC-NSH-019, 020, 022 |
| §5 (data written) | TC-NSH-023, 028 |
| O-5 (open) | TC-NSH-008 |
| §8-1 … §8-10 | 001, 003, 011/012, 016/017, 015, 019/020, 024, 005, 006, 008 |
