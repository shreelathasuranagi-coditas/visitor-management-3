# 13 — No-show handling

> Spec: [`../specifications/no-show/spec.md`](../specifications/no-show/spec.md) ·
> Tests: `../specifications/no-show/test-cases.md` · Phase 3
> Depends on: [03 Visits](03-visits.md), [12 Scheduler](12-scheduler.md),
> [07 Check-in](07-check-in.md)

The smallest feature in the system, and deliberately silent.

## Data

Writes `Visit.state` (`EXPECTED -> NO_SHOW`) and `updated_at`, plus one `marked no-show` audit
event with the system as actor. Touches nothing else — no notification, no user record, no photo.

## The rule

> Every visit still `EXPECTED` whose interview date is **in the past** becomes `NO_SHOW`.

Selecting on "still `EXPECTED` on a past date" rather than "yesterday's visits" is what makes a
missed run self-healing: the next run catches everything outstanding, however long the gap.

## Rules to enforce server-side

- Triggered only by [12 Scheduler](12-scheduler.md), once the `END_OF_DAY` boundary has passed —
  **the same boundary that closes the check-in window** ([07](07-check-in.md)), so a candidate can
  never be marked absent while check-in is still legitimately open.
- **`NO_SHOW` is terminal.** It cannot be reversed or reopened by anyone, Admin included.
- **No notification is raised, for anyone** (FR-8.2). A no-show is the absence of a risk; the
  interviewer sees it in their history.
- There is **no manual no-show action** for any role — the transition is system-only.
- The visit falls into the dashboard's **Completed** group and appears in the visit log.
- It is still subject to the 90-day purge: eligibility follows the interview date, not the outcome
  ([14](14-data-retention.md)).

## Implementation steps

1. `services/no_show.py` — `sweep()` selecting `state == EXPECTED AND interview_date < today`
   and calling `apply_transition` per visit.
2. Register it with the scheduler's end-of-day job.

## UI

None of its own. No-shows appear as a state badge in the Completed group on screen 05 and in the
visit log on screen 08 — colour plus icon plus the plain word "No show".

## Tests — `test_no_show.py` (and `test_jobs.py`)

- **AC-11** — a registration never checked in is marked `NO_SHOW` after end of day.
- A visit on **today's** date is untouched, even late in the day, until the boundary passes.
- A run skipped for three days still catches those visits.
- No notification is created.
- `NO_SHOW` cannot be reversed by any role or route.
- A `CANCELLED` visit is not swept.

## Done when

Yesterday's absentees are closed out automatically, silently, and irreversibly.
