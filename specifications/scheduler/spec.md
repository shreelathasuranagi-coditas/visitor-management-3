# Scheduler — Module Specification

> Part of the Visitor & Interview Candidate Tracking System. Derived from `requirement.md` v1.0.

## 1. Purpose

Three things in this system must happen without anyone pressing a button: a visit must become overdue the moment its effective end time passes, a registration that was never used must be closed off after the day ends, and candidate personal data must disappear 90 days after the visit. The scheduler is the single module responsible for making those recurring jobs run — on time, exactly once per due item, and observably.

It owns timing, triggering, concurrency and failure handling only. It owns **no business logic**: what "overdue" means belongs to `overstay`, what "still expected on a past date" means belongs to `no-show`, and what a purge removes belongs to `data-retention`. The scheduler calls into those modules and they decide and act. This separation matters because the same business transitions must behave identically whether reached by a scheduled sweep or evaluated on demand.

## 2. Requirement coverage

| ID | What this module does for it |
|---|---|
| FR-5.1 | Runs the continuous evaluation of on-premises visits against their current effective end time. |
| NFR-2.3 | Sets the evaluation cadence so overstay detection fires within 1 minute of the effective end time elapsing. |
| FR-8.1 | Runs the scheduled end-of-day process that drives no-show marking. |
| FR-10.1 | Runs the scheduled 90-day purge job. |
| A5 | Single time zone / local site time — jobs need no per-user or per-site time-zone resolution in v1. |
| NFR-5.2 | All job scheduling and comparison is done on UTC-stored times; operator-facing output is local site time. |
| O-2 | Hosting environment undecided — explicitly affects scheduled-job design; not decided here. |
| O-5 | "End of day" definition undecided — the end-of-day job's trigger point depends on it; not decided here. |
| O-1 | Stack undecided — no scheduling technology, runtime or service is named. |

## 3. Roles and permissions

| Capability | Interviewer | Security | Admin |
|---|:--:|:--:|:--:|
| Trigger a scheduled job manually | ✘ | ✘ | ✘ (no requirement exists in v1) |
| Change a job's schedule from the application | ✘ | ✘ | ✘ |
| See the effects of a job (state changes, notifications) | ✔ (own visits) | ✔ (dashboard) | ✔ (all) |

Scheduled jobs have no interactive user. They act as the system itself, and the audit events they cause record the system job as the acting party rather than a person (FR-9.3). Requirement.md defines no user-facing control over job scheduling in v1 — the only Admin-initiated action in this area is the early purge of a named visit (FR-10.7), which is an immediate Admin action owned by `data-retention`, not a scheduler function. Operational configuration of schedules sits outside the application and depends on the undecided hosting environment (O-2).

## 4. Functional behaviour

### 4.1 Continuous overstay evaluation

The system continuously evaluates on-premises visits against their current effective end time — `expected_end_time` plus any granted extensions (FR-5.1). The scheduler runs this evaluation on a recurring cadence tight enough that detection fires within 1 minute of the effective end time elapsing (NFR-2.3, AC-5). The cadence must therefore leave margin for the run's own duration: a run interval at the one-minute limit leaves none.

Each run hands `overstay` the set of visits currently on premises — those in `CHECKED_IN`, `EXTENDED` or `OVERDUE` (§4.1) — and that module decides per visit whether the effective end time has passed and whether the result is `OVERDUE` or, with both extensions already used, `OVERSTAY` (FR-5.2, FR-7.1). The scheduler neither computes effective end times nor applies transitions itself.

Because a visit can cycle `OVERDUE → EXTENDED → OVERDUE` up to twice (§4.2, FR-6.3), the same visit may legitimately be acted on by several runs over its life. What must not happen is the same elapse being acted on twice — a second *marked overdue* event, or a duplicate interviewer notification, for an end time that was already processed. The job must therefore be safe to re-run: a run that finds nothing newly elapsed makes no change and raises no notification (FR-5.2).

Downstream effects of this job — the in-app interviewer notification (FR-5.2, FR-5.3), the amber dashboard flag (FR-5.6), the red pinned `OVERSTAY` row and final notification (FR-7.2) — are raised by `overstay`, `notifications` and `security-dashboard`, not by the scheduler. Dashboard visibility of the result must still meet the 30-second update budget (NFR-2.2).

### 4.2 End-of-day no-show job

A scheduled end-of-day process moves any visit still in `EXPECTED` on a past date to `NO_SHOW` (FR-8.1). The scheduler triggers it once per day at the end-of-day boundary; `no-show` owns the selection rule and the transition, and no notification is raised (FR-8.2).

The trigger point depends on the definition of "end of day", which requirement.md leaves **open (O-5)** — fixed clock time versus configurable per site — and which also governs the close of the check-in grace window (FR-3.7, BR-3). This spec does not decide it. Until it is decided, the schedule must be expressed against a single end-of-day value resolved outside the scheduler, so that the job and the check-in window can never disagree, and the job must not fire before that boundary. Assumption A5 — all users in a single time zone, all times local site time — means no per-user time-zone handling is needed in v1; if O-5 resolves to per-site configuration, A5 still keeps the job to a single effective boundary while the system remains single-site (A4).

Because `no-show` selects on "still `EXPECTED` on a past date" rather than on one specific day, a missed run is self-healing: the next run catches everything outstanding (FR-8.1).

### 4.3 Ninety-day purge job

A scheduled job permanently purges candidate photographs and personal details 90 days after the visit date (FR-10.1, BR-10). The scheduler runs it on a recurring daily cadence; `data-retention` owns eligibility, the field-level purge and the anonymised remainder (FR-10.1, FR-10.2), and emits the purge audit event (FR-10.6). Because the purge is a dated threshold rather than an instant, timing precision is not critical, but the job must run reliably every day so that no record overshoots its retention limit by more than a day.

The purge is destructive and irreversible (FR-10.1), so re-running it must be harmless: a visit already purged is skipped, producing no second purge event (FR-10.6). The scheduler should run this job at a quiet point rather than during gate hours, since it competes with the interactive load the gate depends on (NFR-4.1, NFR-2.5).

### 4.4 Cross-cutting execution concerns

**Idempotency.** Every job must be safe to run again. Each of the three jobs acts on a condition that its owning module re-checks at execution time, so a repeated run on an already-handled item does nothing and writes no audit event (FR-9.3).

**Single execution.** Two overlapping runs of the same job must not both act on the same visit — that would risk duplicate notifications (FR-5.2) or duplicate audit events (FR-9.3). A run that starts while the previous one is still working must not double-process; how that is enforced depends on the hosting environment (O-2).

**Server time only.** All job timestamps and all comparisons use server time, never client-supplied values (NFR-3.4), stored in UTC and rendered to users in local site time (NFR-5.2, A5).

**Failure and recovery.** A failed or missed run must not silently lose work. All three jobs re-derive their work set from current record state on each run rather than from a queue of pending items, so recovery is simply the next successful run. A job failure must not block the interactive application: the gate must never be blocked by the app (NFR-4.1).

**Scale.** The work sets are small by design — at least 100 registrations and 50 concurrent on-premises visitors per day (NFR-2.5) — so the one-minute evaluation cadence is bounded work, and the daily jobs operate on a single day's worth of eligible records.

**Hosting dependency.** O-2 notes explicitly that the hosting environment affects scheduled-job design. Whether these jobs run as part of the application process, as separate triggered executions, or through a platform scheduling facility is **not decided** and must follow the O-2 and O-1 decisions. This specification states only the cadence, the contract with each owning module, and the execution guarantees that any chosen approach must meet.

## 5. Data touched

The scheduler owns no entity and writes no business data of its own. Requirement.md's §7 data model defines no scheduler entity, and none is invented here.

- **Reads (to select work):** the `Visit` entity (§7) — state, effective end time, extensions used, interview date — either directly or through the owning module's selection contract.
- **Writes:** none directly. All writes to `Visit`, `Notification` and `VisitAuditEvent` are performed by `overstay`, `no-show`, `data-retention` and `notifications`.
- **Audit:** the audit events caused by these jobs (*marked overdue*, *marked overstay*, *marked no-show*, *record purged*) are written by their owning modules, with the system job as the acting party (FR-9.3, FR-10.6).

Any job-run bookkeeping needed to guarantee single execution and recovery is an operational concern of the chosen hosting approach (O-2), not part of the business data model.

## 6. Rules and constraints

- The overstay evaluation runs continuously and must detect an elapsed effective end time within 1 minute (FR-5.1, NFR-2.3, AC-5).
- The end-of-day job runs once per day at the end-of-day boundary and must not fire before the check-in grace window closes (FR-8.1, FR-3.7, BR-3).
- The purge job runs daily so that no record is retained materially beyond 90 days from the visit date (FR-10.1, BR-10).
- The scheduler contains no business logic: transition rules, extension counts, purge field sets and notification content belong to the owning modules (FR-5.2, FR-6.3, FR-8.1, FR-10.2).
- Every job is idempotent; re-running produces no duplicate state change, notification or audit event (FR-5.2, FR-9.3).
- Overlapping runs of the same job must not double-process the same visit (FR-5.2, FR-9.3).
- All times are server-set, stored in UTC and displayed in local site time; a single time zone applies throughout v1 (NFR-3.4, NFR-5.2, A5).
- A single gate and a single site are assumed in v1 (A4), so no per-location job partitioning is required.
- Job failure must not block the gate or the interactive application (NFR-4.1).
- Jobs act as the system; their audit events record the system job rather than a person (FR-9.3).
- The end-of-day definition is **open (O-5)** and the hosting environment is **open (O-2)**; neither is decided here, and both must be settled before the jobs can be built. The technology stack is likewise undecided (O-1).

## 7. Dependencies on other modules

- `overstay` — owns the overdue and overstay transition logic the continuous evaluation job invokes (FR-5.1, FR-5.2, FR-7.1).
- `no-show` — owns the end-of-day selection rule and the `EXPECTED` → `NO_SHOW` transition (FR-8.1).
- `data-retention` — owns purge eligibility, the purged and retained field sets, and the early-purge path (FR-10.1, FR-10.2, FR-10.7).
- `visits` — owns the `Visit` entity and state machine that all three jobs read and that the owning modules mutate.
- `notifications` — delivers the in-app interviewer notifications arising from the overstay job (FR-5.2, FR-7.2); never invoked for no-shows (FR-8.2).
- `audit-trail` — receives the audit events the jobs cause, via their owning modules (FR-9.3, FR-10.6).
- `security-dashboard` — surfaces the resulting amber and red states within the dashboard update budget (FR-5.6, FR-7.2, NFR-2.2).
- `check-in` — shares the end-of-day boundary that closes the grace window (FR-3.7).
- `photo-storage` — the purge job's effects reach it through `data-retention`, which removes the stored image (FR-10.1, FR-10.5).

## 8. Acceptance criteria

Restated from §9:

- **AC-5** — A visit's expected end time passes with the candidate still inside; within one minute the interviewer sees an in-app notification and the row turns amber on the security dashboard.
- **AC-8** — The second extension expires with the candidate still inside; the visit becomes `OVERSTAY`, is pinned in red at the top of the security dashboard, and the interviewer receives a final notification.
- **AC-11** — A registration never checked in is automatically marked `NO_SHOW` after end of day.
- **AC-13** — A visit dated more than 90 days ago has no candidate name, contact details, ID digits or photograph; the anonymised timing record remains and the purge is recorded in the audit trail.

Derived from the requirements this module covers:

1. The overstay evaluation job runs on a cadence that detects an elapsed effective end time within 1 minute of it passing (FR-5.1, NFR-2.3).
2. The evaluation considers every on-premises visit — `CHECKED_IN`, `EXTENDED` and `OVERDUE` — and no visit in a terminal or not-yet-arrived state (FR-5.1, §4.1).
3. A run in which nothing has newly elapsed makes no state change, raises no notification and writes no audit event (FR-5.2, FR-9.3).
4. The same elapsed end time is never processed twice: no duplicate overdue transition, notification or audit event results from repeated runs (FR-5.2, FR-9.3).
5. A visit extended between two runs is evaluated against its new effective end time on the next run (FR-6.2, FR-6.5).
6. The end-of-day job runs once per day and marks every past-dated `EXPECTED` visit `NO_SHOW` (FR-8.1).
7. The end-of-day job does not fire before the check-in grace window has closed on the interview date (FR-3.7, BR-3).
8. A missed end-of-day or purge run is recovered by the next successful run, with no permanently skipped records (FR-8.1, FR-10.1).
9. The purge job runs daily and purges every visit whose interview date is at least 90 days past; an already-purged visit is skipped and produces no second purge event (FR-10.1, FR-10.6).
10. Audit events produced by all three jobs record the system job as the acting party and carry server-set UTC timestamps (FR-9.3, NFR-3.4, NFR-5.2).
11. A job failure leaves the interactive application and the gate flow usable (NFR-4.1).
12. Job schedules are expressed against the single end-of-day value shared with `check-in` once O-5 is decided; no fixed time is assumed until then (O-5).
