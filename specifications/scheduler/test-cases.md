# Scheduler — Test Cases

> Derived from `specifications/scheduler/spec.md` and `requirement.md` v1.0.
> No implementation exists yet. O-1 (stack), O-2 (hosting) and O-5 (end of day) are all
> open and bear directly on this module, so several cases below assert only the contract
> and are explicitly blocked on those decisions.

## Conventions

- **Type** — Positive, Negative, Boundary, Security, or Open (blocked on an undecided item).
- **Traces** — the source id in `requirement.md`, or the spec's §8 derived criterion (`§8-n`).
- **The three jobs** — continuous overstay evaluation (§4.1), end-of-day no-show (§4.2),
  daily 90-day purge (§4.3).
- The scheduler contains no business logic; it invokes the owning module, which decides.

## Global preconditions

- Active accounts: interviewers I1 and I2, security S1, admin A1.
- Visits are available across the eight states.

---

## 1. Continuous overstay evaluation (§4.1)

### TC-SCH-001 — The evaluation detects an elapsed effective end time within 1 minute
**Type:** Boundary · **Traces:** **AC-5**, FR-5.1, NFR-2.3, §8-1

**Steps**
1. Note a visit's exact effective end time.
2. Let it elapse and record when the resulting transition occurs.

**Expected result**
- Detection fires within 1 minute of the effective end time passing.

### TC-SCH-002 — The cadence leaves margin for the run's own duration
**Type:** Boundary · **Traces:** NFR-2.3, §4.1

**Steps**
1. Measure the run interval and a run's own execution time.

**Expected result**
- Interval plus run duration stays inside the 1-minute detection budget. A run interval
  set at the one-minute limit, leaving no margin, fails this case.

### TC-SCH-003 — Every on-premises visit is handed to the evaluation
**Type:** Positive · **Traces:** FR-5.1, §4.1, §8-2

**Preconditions:** Visits exist in `CHECKED_IN`, `EXTENDED` and `OVERDUE`.

**Steps**
1. Let a run execute.

**Expected result**
- All three are included in the work set.

### TC-SCH-004 — Visits not on premises are excluded from the work set
**Type:** Negative · **Traces:** FR-5.1, §4.1, §8-2

**Preconditions:** Visits exist in `EXPECTED`, `OVERSTAY`, `CHECKED_OUT`, `CANCELLED`
and `NO_SHOW`.

**Steps**
1. Let a run execute.

**Expected result**
- None is handed to the evaluation; neither terminal nor not-yet-arrived visits are included.

### TC-SCH-005 — The scheduler computes no effective end times and applies no transitions
**Type:** Positive · **Traces:** §4.1, §6

**Steps**
1. Trace a run from work-set selection to the resulting state change.

**Expected result**
- The decision of overdue versus overstay, and the transition itself, are made by
  `overstay`. The scheduler only hands over the work set.

### TC-SCH-006 — A run with nothing newly elapsed changes nothing
**Type:** Negative · **Traces:** FR-5.2, FR-9.3, §8-3

**Steps**
1. Let several runs execute while no effective end time elapses.

**Expected result**
- No state change, no notification raised, no audit event written.

### TC-SCH-007 — The same elapsed end time is never processed twice
**Type:** Boundary · **Traces:** FR-5.2, FR-9.3, §8-4

**Preconditions:** A visit has just been marked `OVERDUE`.

**Steps**
1. Let several further runs execute with no extension and no check-out.

**Expected result**
- No second *marked overdue* event and no duplicate interviewer notification for the
  end time already processed.

### TC-SCH-008 — A visit may legitimately be acted on by several runs over its life
**Type:** Positive · **Traces:** §4.2 (bounded cycle), FR-6.3, §4.1

**Steps**
1. Drive a visit through overdue → extend → overdue → extend → overstay across
   multiple runs.

**Expected result**
- Each distinct elapse is processed once; the visit is acted on three times in total
  without any duplicate processing of the same elapse.

### TC-SCH-009 — A visit extended between runs is evaluated against its new end time
**Type:** Boundary · **Traces:** FR-6.2, FR-6.5, §8-5

**Steps**
1. Grant an extension between two runs.
2. Let the next run execute.

**Expected result**
- The visit is evaluated against the new effective end time and is not re-flagged
  against the stale one.

### TC-SCH-010 — Downstream effects are raised by the owning modules, not the scheduler
**Type:** Positive · **Traces:** §4.1, FR-5.2, FR-5.6, FR-7.2

**Steps**
1. Let a run produce an overdue transition and trace what raises each effect.

**Expected result**
- The interviewer notification, the amber dashboard flag and the red pinned overstay row
  are raised by `overstay`, `notifications` and `security-dashboard` respectively.

### TC-SCH-011 — The dashboard reflects the job's result within 30 seconds
**Type:** Boundary · **Traces:** NFR-2.2, §4.1

**Steps**
1. With the dashboard open, let a run produce a state change.

**Expected result**
- Visible within 30 seconds of the state change.

---

## 2. End-of-day no-show job (§4.2)

### TC-SCH-012 — The end-of-day job runs once per day and marks past-dated EXPECTED visits
**Type:** Positive · **Traces:** **AC-11**, FR-8.1, §8-6

**Steps**
1. Let the end-of-day job fire.

**Expected result**
- It fires once for the day, and every past-dated `EXPECTED` visit is marked `NO_SHOW`.

### TC-SCH-013 — The job does not fire before the check-in grace window closes
**Type:** Boundary · **Traces:** FR-3.7, BR-3, §8-7

**Steps**
1. Observe the job's trigger point relative to the close of the check-in window on the
   interview date.

**Expected result**
- The job fires at or after the boundary, never before. Visits are not marked absent
  while they could still legitimately arrive.

### TC-SCH-014 — The job and the check-in window use one shared end-of-day value
**Type:** Open · **Traces:** O-5, FR-3.7, §8-12

**Steps**
1. Change the end-of-day value.
2. Observe both the job's trigger point and the close of the check-in window.

**Expected result**
- Both move together; the two can never disagree.
- **Blocked on O-5** — fixed clock time versus per-site configuration is undecided, and
  no fixed time is assumed.

### TC-SCH-015 — No per-user time-zone handling is required
**Type:** Positive · **Traces:** A5, A4, §4.2

**Steps**
1. Run the job with users across the system.

**Expected result**
- A single effective boundary applies. All users are in one time zone and the system is
  single-site in v1.

### TC-SCH-016 — The job owns no selection or transition logic
**Type:** Positive · **Traces:** §4.2, §6

**Steps**
1. Trace the job from trigger to transition.

**Expected result**
- `no-show` owns the selection rule and the `EXPECTED` → `NO_SHOW` transition; the
  scheduler only triggers it.

### TC-SCH-017 — No notification is raised by the end-of-day job
**Type:** Negative · **Traces:** FR-8.2

**Steps**
1. Let the job run and inspect notifications.

**Expected result**
- None is created for any role.

---

## 3. Ninety-day purge job (§4.3)

### TC-SCH-018 — The purge job runs daily
**Type:** Positive · **Traces:** FR-10.1, BR-10, §8-9

**Steps**
1. Observe the job's cadence over several days.

**Expected result**
- It runs every day.

### TC-SCH-019 — No record overshoots its retention limit by more than a day
**Type:** Boundary · **Traces:** FR-10.1, BR-10, §4.3

**Preconditions:** A visit crosses its 90-day threshold.

**Steps**
1. Let the next daily run execute and inspect the record.

**Expected result**
- It is purged on that run. Timing precision is not critical, but no record is retained
  materially beyond 90 days from the visit date.

### TC-SCH-020 — An already-purged visit is skipped and produces no second purge event
**Type:** Boundary · **Traces:** FR-10.6, §8-9

**Steps**
1. Let the purge job run twice.
2. Read the audit trail for an already-purged visit.

**Expected result**
- Exactly one *record purged* event. Re-running the destructive job is harmless.

### TC-SCH-021 — The purge job owns no eligibility or field-level logic
**Type:** Positive · **Traces:** §4.3, §6

**Steps**
1. Trace the job from trigger to purged record.

**Expected result**
- `data-retention` owns eligibility, the purged and retained field sets, and the purge
  audit event.

### TC-SCH-022 — The purge runs at a quiet point rather than during gate hours
**Type:** Positive · **Traces:** NFR-4.1, NFR-2.5, §4.3

**Steps**
1. Observe when the purge job is scheduled relative to gate hours.

**Expected result**
- It runs outside the interactive load the gate depends on.

---

## 4. Cross-cutting execution guarantees (§4.4)

### TC-SCH-023 — Every job is idempotent
**Type:** Boundary · **Traces:** FR-5.2, FR-9.3, §6, §8-4

**Steps**
1. Run each of the three jobs twice in succession against an unchanged dataset.

**Expected result**
- The second run produces no duplicate state change, notification or audit event.
  Each owning module re-checks its condition at execution time.

### TC-SCH-024 — Overlapping runs do not double-process the same visit
**Type:** Boundary · **Traces:** FR-5.2, FR-9.3, §4.4

**Steps**
1. Start a second run of the same job while the first is still working.

**Expected result**
- The same visit is acted on once. No duplicate notification and no duplicate audit event.
- *How single execution is enforced depends on the hosting environment (**O-2**, open).*

### TC-SCH-025 — All job timestamps use server time in UTC
**Type:** Security · **Traces:** NFR-3.4, NFR-5.2, §8-10

**Steps**
1. Inspect timestamps written by each job, and their display to users.

**Expected result**
- Server-set, never client-supplied; stored in UTC; rendered in local site time.

### TC-SCH-026 — Audit events caused by jobs record the system job as the acting party
**Type:** Positive · **Traces:** FR-9.3, FR-10.6, §3, §8-10

**Steps**
1. Read the *marked overdue*, *marked overstay*, *marked no-show* and *record purged*
   events.

**Expected result**
- Each records the system job rather than a person as the acting party.

### TC-SCH-027 — A missed or failed run is recovered by the next successful run
**Type:** Boundary · **Traces:** FR-8.1, FR-10.1, §8-8

**Steps**
1. Cause a run of each job to fail or be skipped.
2. Let the next run execute.

**Expected result**
- All outstanding work is picked up. No record is permanently skipped, because each job
  re-derives its work set from current record state rather than from a queue of
  pending items.

### TC-SCH-028 — A job failure does not block the interactive application or the gate
**Type:** Negative · **Traces:** NFR-4.1, §8-11

**Steps**
1. Cause a job to fail repeatedly.
2. Perform a check-in and a check-out at the gate, and use the interviewer portal.

**Expected result**
- All remain usable. The gate is never blocked by the app.

### TC-SCH-029 — The jobs behave within the stated scale
**Type:** Positive · **Traces:** NFR-2.5, §4.4

**Steps**
1. Run with 100 registrations and 50 concurrent on-premises visitors for the day,
   and 20 concurrent users.

**Expected result**
- The one-minute evaluation cadence is met and the daily jobs complete over a single
  day's eligible records.

---

## 5. No user-facing control

### TC-SCH-030 — No role can trigger a scheduled job manually
**Type:** Security · **Traces:** §3

**Steps**
1. As I1, S1 and A1 in turn, look for a control to run any of the three jobs.

**Expected result**
- None exists for any role, Admin included. Requirement.md defines no such control in v1.

### TC-SCH-031 — No role can change a job's schedule from the application
**Type:** Security · **Traces:** §3

**Steps**
1. As A1, look for any in-application schedule setting.

**Expected result**
- None exists. Operational configuration of schedules sits outside the application.

### TC-SCH-032 — The Admin early purge is not a scheduler function
**Type:** Positive · **Traces:** FR-10.7, §3

**Steps**
1. As A1, trigger an early purge of a named visit.

**Expected result**
- It executes immediately as an Admin action owned by `data-retention`, independent of
  any job schedule.

### TC-SCH-033 — Every role sees the effects of the jobs, scoped as usual
**Type:** Positive · **Traces:** §3

**Steps**
1. After a run produces state changes, view the results as I1, S1 and A1.

**Expected result**
- I1 sees the effects on their own visits only; S1 sees them on the dashboard; A1
  sees all.

---

## 6. Data ownership

### TC-SCH-034 — The scheduler owns no entity and writes no business data
**Type:** Positive · **Traces:** §5

**Steps**
1. Inspect the data model for a scheduler entity, and inspect writes made during a run.

**Expected result**
- No scheduler entity exists.
- All writes to `Visit`, `Notification` and `VisitAuditEvent` are performed by
  `overstay`, `no-show`, `data-retention` and `notifications`.

### TC-SCH-035 — Job-run bookkeeping is not part of the business data model
**Type:** Open · **Traces:** O-2, §5

**Steps**
1. Review whatever bookkeeping guarantees single execution and recovery.

**Expected result**
- It is an operational concern of the chosen hosting approach, outside §7's data model.
- **Blocked on O-2.**

### TC-SCH-036 — The job execution approach is not fixed by this module
**Type:** Open · **Traces:** O-1, O-2, §4.4, §6

**Steps**
1. Review how the three jobs are executed.

**Expected result**
- Only the cadence, the contract with each owning module, and the execution guarantees
  are asserted.
- **Blocked on O-1 / O-2** — whether jobs run in the application process, as separate
  triggered executions, or through a platform facility is undecided.

---

## Traceability

| Source | Covered by |
|---|---|
| AC-5 | TC-SCH-001 |
| AC-8 | TC-SCH-008 |
| AC-11 | TC-SCH-012 |
| AC-13 | TC-SCH-018, 019 |
| FR-5.1 | TC-SCH-001, 003, 004, 005 |
| FR-5.2 | TC-SCH-006, 007, 023, 024 |
| FR-6.2 / FR-6.5 | TC-SCH-009 |
| FR-8.1 | TC-SCH-012, 016, 027 |
| FR-8.2 | TC-SCH-017 |
| FR-3.7 / BR-3 | TC-SCH-013, 014 |
| FR-9.3 | TC-SCH-006, 007, 023, 026 |
| FR-10.1 / BR-10 | TC-SCH-018, 019, 021 |
| FR-10.6 | TC-SCH-020, 026 |
| FR-10.7 | TC-SCH-032 |
| NFR-2.2 | TC-SCH-011 |
| NFR-2.3 | TC-SCH-001, 002 |
| NFR-2.5 | TC-SCH-022, 029 |
| NFR-3.4 / NFR-5.2 | TC-SCH-025 |
| NFR-4.1 | TC-SCH-022, 028 |
| A4 / A5 | TC-SCH-015 |
| §3 (no user control) | TC-SCH-030, 031, 033 |
| §5 (owns no data) | TC-SCH-034 |
| O-1 / O-2 / O-5 (open) | TC-SCH-014, 024, 035, 036 |
| §8-1 … §8-12 | 001, 003/004, 006, 007/023, 009, 012, 013, 027, 019/020, 025/026, 028, 014 |
