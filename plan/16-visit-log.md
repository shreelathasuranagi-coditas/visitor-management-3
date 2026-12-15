# 16 — Visit log

> Spec: [`../specifications/visit-log/spec.md`](../specifications/visit-log/spec.md) ·
> Tests: `../specifications/visit-log/test-cases.md` · Phase 4
> Depends on: [03 Visits](03-visits.md), [04 Audit trail](04-audit-trail.md),
> [06 Photo storage](06-photo-storage.md), [14 Data retention](14-data-retention.md)

The historical record across dates — the counterpart to [15](15-security-dashboard.md)'s today. It
answers "who was in the building on `<date>`" in under a minute (§1.3).

## Data

Read-only over `Visit`: id, candidate name, mobile (filter and search only), interview date,
scheduled start, `expected_end_time`, location, `interviewer_id`, state, `extensions_used`,
`actual_check_in_time`, `actual_check_out_time`, `photo_ref`, `is_purged`. Interviewer names
resolve from `User`. **It writes nothing and creates no audit events** — no state changes here, so
none of FR-9.3's eleven event types apply.

## API

```
GET /api/visits?from=&to=&state=&interviewer_id=&q=&page=&page_size=
```

## Rules to enforce server-side

- Filters **combine conjunctively** (FR-9.1): date range by **interview date, inclusive of both
  bounds** (not creation time); `state` repeatable for a multi-select over the eight states; and
  `interviewer_id`. `q` matches candidate name or mobile and **composes within** the filters rather
  than replacing them.
- **Interviewer scope is forced in the query**, not applied as a default filter value: an
  Interviewer sees only visits they registered, and no `interviewer_id`, filter or direct visit id
  can widen it — a direct request for another interviewer's visit returns **404** (NFR-3.3, AC-10).
- Columns per FR-9.2: candidate name, photo, interviewer, scheduled start and end, actual check-in
  and check-out, extensions used, final state, and total time on premises.
- **Total time on premises is derived**, never stored — `actual_check_out_time` minus
  `actual_check_in_time`. Where either timestamp is absent (`EXPECTED`, `NO_SHOW`, `CANCELLED`, and
  anything still inside) it is rendered as an **em-dash, never zero** (VL-10).
- **Purged rows stay listed** (FR-10.2): timing, extensions, state, interviewer and location
  intact, identifying columns blank and labelled as purged rather than missing. They are
  unmatchable by `q`, yet still reachable through the date, state and interviewer filters.
- Ordering is by interview date then scheduled start, descending, so the most recent reads first.
  Paging is server-side; `page_size` is capped by a constant, never trusted from the client.
- The filtered, searched, ordered result set this produces is **exactly what
  [17 Export](17-export.md) serialises** (FR-9.5) — one query builder, two callers, so the CSV can
  never disagree with the screen.
- Nothing in this module mutates a visit; there is no edit or delete path at any layer (BR-8).

## Implementation steps

1. `services/visit_log.py` — one `build_query(user, filters)` producing the scoped, filtered,
   ordered query, plus `page(query, page, page_size)`. [17](17-export.md) imports the first.
2. `routers/log.py` — the route, behind `deps.current_user`; the scope lives in the service so no
   handler can forget it.
3. Derive total time on premises in the response schema, from the two server-set timestamps only.

## UI

Screen 08 (`../design/screens/08-visit-log.md`). A filter bar with date range, state multi-select,
interviewer and the name/mobile search, active filters shown as removable chips with a result
count. Times are mono and tabular in local site time (NFR-5.2); the state badge is icon plus word
(NFR-4.4).

A row opens the detail drawer, screen 09 (`../design/screens/09-visit-detail-and-audit.md`). The
**audit timeline inside it is Admin only** (FR-9.6) — Security and Interviewer see the detail
without it, because the server will not send it to them either.

## Tests — `test_visit_log.py`

- **VL-1**, **VL-2**, **VL-3** — date range inclusive at both bounds, multi-state, interviewer.
- **VL-4** — all three combined return only visits satisfying every filter.
- **VL-5** — search by name and by mobile narrows within the active filters.
- **AC-10**, **VL-6** — an Interviewer passing another `interviewer_id` still sees only their own;
  a direct request for someone else's visit returns 404, not 403.
- **VL-9**, **VL-10** — total time matches the recorded interval; em-dash for `NO_SHOW`,
  `CANCELLED` and still-inside visits.
- **VL-12** — a purged visit lists with timings and state intact, identifying columns blank, and
  does not match a search for its former name.
- **VL-13** — no route reachable from the log writes a visit or an audit event.
- The query handed to [17](17-export.md) returns the same rows in the same order.

## Done when

Any date range can be answered in one query with the right rows for the requesting role, and the
export reads from exactly that set.
