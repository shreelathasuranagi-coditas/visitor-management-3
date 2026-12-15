# 12 — Scheduler

> Spec: [`../specifications/scheduler/spec.md`](../specifications/scheduler/spec.md) ·
> Tests: `../specifications/scheduler/test-cases.md` · Phase 3
> Depends on: [10 Overstay](10-overstay.md), [13 No-show](13-no-show.md),
> [14 Data retention](14-data-retention.md)

Timing only. **The scheduler holds no business logic** — it decides *when*, and the owning feature
decides *what*.

## Data

Owns **JobRun** — `job_name` (PK), `started_at`, `finished_at`, `last_success_at`. No business
data. Job bookkeeping is operational, not part of the domain model.

## The three jobs (D-11)

An `asyncio` loop started from the FastAPI `lifespan`.

| Job | Cadence | Hands off to |
|---|---|---|
| **Overstay sweep** | every **20 s** | [10 Overstay](10-overstay.md), with every on-premises visit |
| **No-show** | every 5 min, acting only past `END_OF_DAY` | [13 No-show](13-no-show.md) |
| **Purge** | daily at **03:00** site-local | [14 Data retention](14-data-retention.md) |

**Why 20 seconds.** NFR-2.3 requires detection within 1 minute of the end time elapsing. A 60-second
interval leaves no margin for the run's own duration; 20 seconds leaves ample room.

**Why 03:00 for the purge.** It is destructive and competes with the interactive load the gate
depends on, so it runs at a quiet point rather than during gate hours (NFR-4.1).

## Rules to enforce

- **Single execution.** Each job claims its `JobRun` row before working; a job already running is
  skipped. Two overlapping runs must never both act on the same visit — that would risk duplicate
  notifications or duplicate audit events.
- **An exception in any job is logged and swallowed.** A failing job must never block the gate
  (NFR-4.1). The application stays up; the next run retries.
- **Every job re-derives its work set from current record state** each run, rather than draining a
  queue. That is what makes a missed run self-healing and a repeated run harmless.
- The scheduler never computes an effective end time, never applies a transition, never decides
  purge eligibility, and never composes a notification.
- The no-show job and the check-in window read the **same** `END_OF_DAY` value, so they cannot
  disagree ([07](07-check-in.md), [13](13-no-show.md)).

## Implementation steps

1. `jobs/scheduler.py` — one `asyncio.Task` per job, each an interval loop wrapped in
   try/except/log.
2. `claim(job_name)` / `release(job_name)` against `JobRun`.
3. Start the tasks in `lifespan`; cancel them cleanly on shutdown.
4. Each job opens its own DB session; none shares one with a request.

## UI

None. The only Admin-facing surface in this area is the next-purge date shown on screen 11
([14](14-data-retention.md)), and there is no user-facing control over schedules in v1.

## Tests — `test_jobs.py`

- The overstay sweep calls the evaluator with exactly the on-premises visits.
- A second run while the first holds the `JobRun` row is skipped.
- A job that raises does not stop the loop or the application.
- The no-show job does not fire before `END_OF_DAY`.
- A missed no-show run is caught up by the next one.
- Re-running the purge produces no second purge event.

## Done when

The three jobs run on their cadence, cannot overlap, cannot take the app down, and hold no logic of
their own.
