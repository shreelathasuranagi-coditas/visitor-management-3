# 14 — Data retention & purge

> Spec: [`../specifications/data-retention/spec.md`](../specifications/data-retention/spec.md) ·
> Tests: `../specifications/data-retention/test-cases.md` · Phase 3
> Depends on: [06 Photo storage](06-photo-storage.md), [12 Scheduler](12-scheduler.md),
> [04 Audit trail](04-audit-trail.md)

The privacy promise made to every candidate at the gate, kept automatically 90 days later.

## What is destroyed, and what survives

| Purged permanently | Retained indefinitely |
|---|---|
| Photograph — the file, its thumbnail, and `photo_ref` | Visit ID, interview date |
| Candidate full name | Scheduled start, expected end, effective end |
| Candidate mobile | Actual check-in and check-out times |
| Candidate email | Extensions used, final state |
| ID proof type, ID proof last 4 | Interviewer, interview location |
| **Position applied for** (D-20) | `checked_in_by`, `checked_out_by`, `overstay_acknowledged_by`, `created_at` (D-20) |

`is_purged` is set so interfaces render the record as *anonymised* rather than appearing to have
lost data, and so a second pass does no work.

## API

```
GET  /api/admin/retention       -> {purged_count, next_run_at, eligible_count}
POST /api/visits/{id}/purge     Admin only, {confirm_name: "<exact candidate name>"}
```

## Rules to enforce server-side

- **Eligibility is the interview date**, not the check-in time or the record's creation time, and
  it applies **regardless of final state** — a `NO_SHOW` or `CANCELLED` visit carries personal data
  too and purges on the same clock.
- **Purging is permanent.** The data is destroyed, not hidden, and cannot be restored by any role.
- **No role can prevent, delay or reverse a scheduled purge** — not even Admin.
- An **early purge** (FR-10.7) performs exactly the same field removal; only the timing differs. It
  requires the Admin to type the candidate's name exactly, and is audited with the acting Admin.
- Every purge, scheduled or early, writes a `record purged` audit event — **carrying none of the
  data it destroyed**, or the purge would be defeated by its own audit entry.
- Already-purged visits are skipped, so a re-run writes no second event.
- Audit events themselves are never purged.
- Full ID numbers are never stored anywhere, so there is nothing to remove beyond the four digits
  (BR-9).

## Implementation steps

1. `services/retention.py` — `purge(visit, actor)` nulling the left-hand column above, calling
   `photos.destroy(ref)`, setting `is_purged`, appending the audit event. One function serves both
   the scheduled job and the Admin action.
2. `sweep()` — `interview_date <= today - 90 days AND NOT is_purged`.
3. `routers/admin.py` — the two routes, Admin only.
4. The consent notice text (D-13) lives in `config.py` and is served to [07](07-check-in.md)
   through `GET /api/config`. This feature owns what the notice promises; check-in renders it.

## UI

Screen 11, `/admin/retention` (`../design/screens/11-export-and-retention.md`). An informational
page — the policy statement, the count purged to date, the next purge date — plus a search to find
a visit by name or mobile for an early purge.

Early purge is **the most gated action in the product**: a confirmation dialog whose confirm button
stays disabled until the Admin types the candidate's name exactly. Afterwards the record renders in
the standard purged treatment everywhere — an eraser glyph in place of the photo, italic grey in
place of the name.

## Tests — `test_retention.py`

- **AC-13** — a visit dated 91 days ago has no name, contact details, ID digits, position or
  photograph; the timing record remains and the purge is in the audit trail.
- The image file and thumbnail are gone from disk; `photo_ref` is null.
- Staff-reference fields are retained (D-20).
- `NO_SHOW` and `CANCELLED` visits purge on the same clock.
- A second purge pass writes no second event.
- The purge event contains none of the destroyed data.
- Early purge with a mismatched name is refused; with an exact match it succeeds and is audited.

## Done when

A visit older than 90 days is genuinely unidentifiable, its photograph is gone from disk, and the
only trace is a purge event that gives nothing away.
