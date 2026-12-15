# 17 — CSV export

> Spec: [`../specifications/export/spec.md`](../specifications/export/spec.md) ·
> Tests: `../specifications/export/test-cases.md` · Phase 4
> Depends on: [16 Visit log](16-visit-log.md), [02 Users](02-users.md),
> [14 Data retention](14-data-retention.md)

The one supported way visit data leaves the system. It serialises the visit log the Admin has
already filtered — nothing wider, nothing narrower — and it carries no photograph and no ID digit
in any form (FR-9.5).

## Data

Reads **Visit**, and **User** to resolve the interviewer's name. It writes no visit field, changes
no state and alters no retention timing; the only row it writes anywhere is one `ExportLog`
(D-19). See [`00-foundations.md`](00-foundations.md) §4 for both models.

## The fourteen columns

- Visit ID
- Candidate name — blank for purged records
- Interview date
- Scheduled start time
- Scheduled / expected end time
- Effective end time
- Interview location / room
- Position / role applied for — blank for purged records, being candidate detail (D-20)
- Interviewer name
- Actual check-in time — blank where the visit never arrived
- Actual check-out time — blank where the visit never arrived or is still inside
- Extensions used (0–2)
- Final state
- Total time on premises — derived, blank where check-in or check-out is absent

## What the file must never contain

- **Photographs, in any form** — no image bytes, no `photo_ref`, no URL, no path, no thumbnail
  (FR-10.5). An export must never become a side channel around [06](06-photo-storage.md)'s
  per-request authorisation.
- **ID proof last 4 digits** — explicitly excluded (FR-9.5).
- **Full ID numbers** — never stored anywhere, so there is nothing to exclude (BR-9, FR-10.4).
- Any value from which a purged candidate could be re-identified (FR-10.2).
- Password hashes or any other **User** credential field.
- Audit trail content. FR-9.5 covers the visit log only; the trail is read in-app by Admin.
- **Candidate mobile and email** — excluded by decision D-18. Adding them later is a requirement
  change with a privacy review attached, not a configuration tweak.

## API

```
GET /api/export/visits.csv?<same filters as the visit log>   Admin only
```

## Rules to enforce server-side

- **Admin only, enforced server-side on every request** (NFR-3.2) — never by hiding the button.
  Security may read the whole log but may not export it; an Interviewer may do neither.
- The export set is **exactly the visit log's active filtered and searched result set, in the same
  order** (FR-9.1). It is never silently widened to all visits and never narrowed to the visible
  page — pagination is a display concern only.
- An empty result yields a **header-only file, not an error**.
- Times are rendered in local site time while stored UTC (NFR-5.2), using the same formatting the
  log displays, so a row and its screen equivalent never disagree.
- **Purged visits are not excluded** (FR-10.2). They export as their retained anonymised record
  with the identifying columns blank, so an export spanning the 90-day boundary mixes identified
  and anonymised rows — a blank name is a purge, not a data error.
- Export **never un-purges, reconstructs or infers identity, and never triggers a purge**. Purge
  belongs to [14](14-data-retention.md) alone.
- Every export writes **one `ExportLog` row** — actor, server timestamp, filters applied, row count
  — in the same transaction as the read (D-19). This is deliberately **not** a `VisitAuditEvent`:
  an export spans many visits, and FR-9.3's eleven event types stay closed.
- Streamed as `text/csv`.

## Implementation steps

1. `services/export.py` — `rows(filters)` calling [16](16-visit-log.md)'s one query builder, so the
   two can never drift, then `to_csv(rows)` emitting the fourteen columns above.
2. Blank-for-purged is driven by `is_purged`, not by testing whether a field happens to be null.
3. Write the `ExportLog` row, then stream the file; a refused request writes nothing.
4. `routers/log.py` — the route, behind `require_role("ADMIN")`.

## UI

Screen 11 Part A, the export panel on `/log`
(`../design/screens/11-export-and-retention.md`). An `Export CSV` button rendered for Admin only,
opening a short panel that states the scope before producing anything: the row count, each active
filter and its value, the exclusions in plain words, and how many of the rows are older than 90
days and will export with candidate columns blank.

That last line is the point of the panel — the purge boundary is explained before someone opens the
file and wonders why rows are empty. A refusal renders as a danger message inside the panel.

## Tests — `test_export.py`

- **AC-12** — an Admin filters by date range and exports; the file has fourteen columns, visit and
  timing data, and no photographs or ID digits.
- Security and Interviewer are refused at the endpoint, not merely denied the button.
- The exported rows match the active filters and search exactly — no more, no fewer — and in the
  log's order.
- A filter set matching nothing yields a header row and no data rows.
- No column holds image bytes, a photo reference, a path or a URL; none holds ID digits.
- A range crossing the 90-day boundary returns purged rows with timings, state, extensions,
  interviewer and location present and candidate columns blank.
- Exported times match the log's local-site-time rendering.
- An export writes exactly one `ExportLog` row and no `VisitAuditEvent`, and changes no visit.

## Done when

An Admin can take the log they are looking at out of the system as a CSV, every export is
traceable to who ran it with what filters, and nothing in the file could identify a candidate the
system has promised to forget.
