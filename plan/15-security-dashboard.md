# 15 — Security gate dashboard

> Spec: [`../specifications/security-dashboard/spec.md`](../specifications/security-dashboard/spec.md) ·
> Tests: `../specifications/security-dashboard/test-cases.md` · Phase 4
> Depends on: [03 Visits](03-visits.md), [06 Photo storage](06-photo-storage.md),
> [07 Check-in](07-check-in.md), [08 Check-out](08-check-out.md), [10 Overstay](10-overstay.md)

The landing surface for Security and the authoritative answer to **who is in the building right
now** (FR-2.3). Today only — any other date belongs to [16 Visit log](16-visit-log.md).

## Data

Read-only over today's visits: candidate name, mobile (search only), photo reference, interviewer
name, location, state, scheduled start, expected and effective end times, `extensions_used`,
check-in and check-out times, `overstay_flagged_at`, `is_purged`. Its **only write is the overstay
acknowledgement**, owned by [10](10-overstay.md) — `overstay_acknowledged_by_id` plus the
`overstay acknowledged` audit event.

## API

```
GET /api/gate/dashboard?date=&q=
```

## Rules to enforce server-side

- **Grouping, ordering and pinning are computed server-side**, not in the client. Three groups
  derived strictly from state (FR-2.1): Expected = `{EXPECTED}`; Inside =
  `{CHECKED_IN, OVERDUE, EXTENDED, OVERSTAY}`; Completed = `{CHECKED_OUT, CANCELLED, NO_SHOW}`.
  A visit is in exactly one group, and the dashboard stores no grouping of its own.
- Inside ordering: `OVERSTAY` pinned at the very top (FR-2.4), then `OVERDUE` and `EXTENDED` by
  **descending elapsed overdue**, then `CHECKED_IN` by **ascending `effective_end_time`** — so the
  next visit about to run over sits nearest the top. Expected by ascending scheduled start;
  Completed most-recent-first.
- **Today only**, resolved in `SITE_TZ` against `END_OF_DAY` (D-14). Historical dates are refused
  here and served by [16](16-visit-log.md) (FR-9.1).
- `q` matches candidate name or mobile and **narrows the three groups in place** rather than
  flattening them, so pinning and grouping stay meaningful (FR-2.5). Purged rows cannot match.
- Scope is applied in the query: an Interviewer sees **their own registrations only**, Security and
  Admin see all of today (§3, NFR-3.2). No parameter can widen it.
- Row fields per FR-2.2: name, photo thumbnail, interviewer, location, scheduled start, expected
  end, state, and time remaining or overdue — the latter counted against `effective_end_time` so
  extensions are already reflected (FR-5.1).
- The thumbnail reference is **absent for `EXPECTED` and for purged visits**; the image itself is
  fetched per row through [06](06-photo-storage.md), never a guessable URL (FR-10.5).
- Actions are offered only where legal: check-in from `EXPECTED`, check-out from the four
  on-premises states, and no extension control for Security at all (FR-6.6, BR-5).
- One query per load — no per-row lookups — so initial load stays under 3 s (NFR-2.1, SD-9).

## Implementation steps

1. `services/dashboard.py` — `build(user, date, q)` returning the three ordered groups plus the
   Inside/Expected/Overstay counts, with interviewer names joined in one pass.
2. `routers/gate.py` — the route, behind `deps.current_user`, scoped by role inside the service.
3. Acknowledgement reuses `POST /api/visits/{id}/acknowledge-overstay` from [10](10-overstay.md);
   this module adds nothing to it.

## UI

Screen 05 (`../design/screens/05-security-dashboard.md`). Inside first and never collapsed, the
stat strip above it, the overstay banner above that. Refresh is **10 s polling** (D-10) via
`lib/poll.ts`, comfortably inside the 30 s budget (NFR-2.2, AC-1); each refresh preserves scroll
position, in-progress search text and the pinned ordering, and **never steals focus**.

Every state is colour **+ icon + plain word** (NFR-4.4). Usable one-handed in portrait at the gate,
with 56 px targets at gate density (NFR-1.2).

## Tests — `test_dashboard.py`

- **AC-1** — a visit registered for today appears in **Expected** on the next load.
- **SD-2** — each state lands in its correct group; all four on-premises states are in Inside.
- **SD-3**, **SD-5** — Expected ascending by start; `OVERSTAY` first in Inside, then overdue
  descending, then `CHECKED_IN` by ascending effective end.
- **AC-5**, **AC-8** — the row carries amber `OVERDUE` and pinned red `OVERSTAY` treatment.
- **SD-7** — search by name and by mobile narrows the groups; an unrelated value returns none.
- **SD-14** — an Interviewer receives only their own rows, whatever parameters they send.
- Yesterday's visits never appear; purged rows carry no thumbnail reference and no name match.
- **SD-10** — acknowledging leaves the row pinned, red and present.

## Done when

A guard opening `/gate` sees today's three groups in the right order with the most pressing visit
nearest the top, and the page keeps itself current without touching their scroll, search or focus.
