# Visit Log — Module Specification

> Part of the Visitor & Interview Candidate Tracking System. Derived from `requirement.md` v1.0.

## 1. Purpose

The visit log is the historical record of visits across dates, as opposed to the gate dashboard's view of today. It exists to satisfy the success criterion that security can answer "who was in the building on <date>" in under one minute (§1.3) and to give interviewers visibility of their own candidates' past visits (§1.2).

This module owns the filtering, searching and per-visit presentation of historical visits (FR-9.1, FR-9.2). It is read-only: it changes no visit state. CSV extraction of what it shows is owned by `export` (FR-9.5), and the per-visit event history is owned by `audit-trail` (FR-9.3, FR-9.6).

## 2. Requirement coverage

| ID | What this module does for it |
|---|---|
| FR-9.1 | Provides the historical visit log with filters for date range, state and interviewer, search by candidate name or mobile number, and own-visits-only scoping for Interviewers |
| FR-9.2 | Defines the per-visit columns displayed, including total time on premises |
| NFR-3.3 | Guarantees an interviewer cannot read another interviewer's visits through any path, including direct requests |
| NFR-5.2 | Stores all times in UTC and displays them in local site time |
| AC-10 | An interviewer attempting to view another interviewer's visit by direct URL is denied by the server |
| §3 | Implements the "View historical visit log" matrix row: Interviewer own only, Security all, Admin all |
| O-1 | Leaves all technology choices, including how results are paged or queried, undecided |
| O-5 | Notes that the meaning of "end of day" for same-day boundaries is undecided |

## 3. Roles and permissions

From the §3 permission matrix, row "View historical visit log":

- **Interviewer** — may view the visit log **restricted to visits they registered** (FR-9.1, FR-1.4). This restriction is a server-side data scope, not a UI filter.
- **Security** — may view all visits.
- **Admin** — may view all visits, and is additionally the only role that may export the filtered log (FR-9.5, owned by `export`) or open the audit trail for a visit (FR-9.6, owned by `audit-trail`).

No role may edit or delete anything from this view. Authorisation is enforced server-side on every request rather than by hiding controls (NFR-3.2).

## 4. Functional behaviour

### 4.1 Filtering

The log is filterable by (FR-9.1):

- **Date range** — a start and end interview date, inclusive. The log is organised by the visit's interview date, not by its creation time. Where a filter boundary depends on what "end of day" means, that definition is open (O-5) and is not fixed here.
- **State** — one or more of the §4.1 visit states: `EXPECTED`, `CHECKED_IN`, `OVERDUE`, `EXTENDED`, `OVERSTAY`, `CHECKED_OUT`, `NO_SHOW`, `CANCELLED`. Filtering by state uses the visit's current state; for a concluded visit this is its final state (FR-9.2).
- **Interviewer** — selects visits registered for a named interviewer. For an Interviewer user this filter is fixed to themselves and cannot widen the result set (FR-9.1, NFR-3.3).

Filters combine conjunctively. The active filter set is the thing `export` extracts (FR-9.5), so the filter state must be expressible and transferable to that module without re-specifying the query.

### 4.2 Search

Within the filtered set, the log is searchable by **candidate name or mobile number** (FR-9.1). Search composes with the filters rather than replacing them. Purged records carry no candidate name or mobile number and therefore cannot be matched by search (FR-10.1, FR-10.2) — they remain reachable through date, state and interviewer filters.

### 4.3 Displayed columns

For each visit the log displays (FR-9.2):

| Column | Notes |
|---|---|
| Candidate name | Absent for purged records (FR-10.2) |
| Photo | Access-controlled, served only to permitted authenticated users (FR-10.5); absent before check-in and after purge |
| Interviewer | Retained indefinitely, including after purge (FR-10.2) |
| Scheduled start | Local site time (NFR-5.2) |
| Scheduled end | The expected end time computed at registration (FR-1.2) |
| Actual check-in time | Empty for `NO_SHOW` and `CANCELLED` visits |
| Actual check-out time | Empty while a visit is still on premises, and for visits that never arrived |
| Extensions used | 0, 1 or 2 (FR-6.3) |
| Final state | The visit's current state; terminal for concluded visits (§4.2) |
| Total time on premises | Derived, see below |

**Total time on premises** is the elapsed duration from `actual_check_in_time` to `actual_check_out_time`. It is a derived presentation value, computed from stored server timestamps rather than stored separately. It is undefined — and shown as empty rather than as zero — where either timestamp is absent: `EXPECTED`, `NO_SHOW` and `CANCELLED` visits never have one, and a visit still inside (`CHECKED_IN`, `OVERDUE`, `EXTENDED`, `OVERSTAY`) has no check-out time yet. The requirement does not define a running elapsed value for visits still inside; treating the column as empty until check-out is the conservative reading, and any "time so far" presentation would be an addition beyond FR-9.2.

### 4.4 Times and time zone

All timestamps are stored in UTC and displayed in local site time (NFR-5.2, A5). All stored times are server-set and never accepted from the client (NFR-3.4), so the log's timings — and the derived total time on premises — cannot be manipulated.

### 4.5 Purged and anonymised visits

Ninety days after the visit date, candidate name, mobile, email, ID proof type and digits, and the photograph are permanently purged, while an anonymised visit record is retained indefinitely: visit ID, date, scheduled and actual times, extensions used, final state, interviewer and location (FR-10.1, FR-10.2). Such visits remain in the log with their timing and state columns intact and their identifying columns empty, clearly presented as anonymised rather than as missing data.

### 4.6 Scoping enforcement

An Interviewer's view is scoped server-side. A direct request for a specific visit the interviewer did not register — by identifier, URL or any other API path — is denied by the server, not merely hidden from the list (NFR-3.3, AC-10, NFR-3.7 insecure direct object reference).

## 5. Data touched

Read-only over **Visit**: id, candidate name, candidate mobile (filter/search and matching only), interview date, scheduled start time, expected end time, interview location, interviewer, state, extensions used, actual check-in time, checked in by, photo reference, actual check-out time, checked out by, purged flag. Interviewer names resolve from **User**. Photographs are referenced, never embedded (§7 implementation note), and retrieved through `photo-storage`.

The module writes nothing. It does not create audit events, since no state change occurs (FR-9.3 lists only state-changing events).

## 6. Rules and constraints

- Interviewers see only their own visits; this is a server-side scope that no filter, search term or direct identifier can widen (FR-9.1, NFR-3.3, AC-10).
- The log is read-only; no role may edit or delete a visit from it, and registration details are immutable once checked in in any case (BR-8).
- Filters are conjunctive and the resulting set is exactly what `export` serialises (FR-9.5).
- Total time on premises is derived from server-set check-in and check-out timestamps and is empty when either is missing (FR-9.2, NFR-3.4).
- Purged visits remain listed with identifying columns empty; the anonymised record is retained indefinitely and must never be deleted by this module (FR-10.2).
- Photographs shown in the log are served only to authenticated users permitted to view that visit, never from a public or guessable URL (FR-10.5).
- Times are stored in UTC and displayed in local site time (NFR-5.2).
- State labels use plain, unambiguous language and are distinguishable by more than colour alone (NFR-4.4).
- Open items: the technology stack and therefore the query, paging and result-size strategy (O-1); whether "end of day" is a fixed clock time or configurable per site, which affects date-boundary behaviour (O-5). Neither is decided here. No default date range, page size or result cap is stated in the requirement, so none is fixed by this specification.

## 7. Dependencies on other modules

- `auth` — authenticated session and role, the basis of the own-visits-only scope.
- `visits` — the visit record, its states and its timestamps; the sole data source.
- `registration` — sets the interviewer, scheduled times and candidate details the log filters and searches on.
- `check-in` / `check-out` — supply the actual times from which total time on premises is derived.
- `extensions` — supplies the extensions-used count.
- `no-show` — produces the `NO_SHOW` final state shown here.
- `overstay` — produces `OVERDUE`, `EXTENDED` and `OVERSTAY` states shown here.
- `photo-storage` — serves the access-controlled photograph column.
- `data-retention` — purges identifying fields, leaving the anonymised record this log must still render.
- `export` — consumes this module's filtered result set for Admin CSV export.
- `audit-trail` — reached from a visit row by Admin for the full event history (FR-9.6).
- `security-dashboard` — the today-only operational counterpart of this historical view.

## 8. Acceptance criteria

Restated from §9:

- **AC-10** An interviewer attempts to view or extend another interviewer's visit by direct URL and is denied by the server.

Derived and testable:

- **VL-1** Filtering by a date range returns only visits whose interview date falls inside it, inclusive of both bounds (FR-9.1).
- **VL-2** Filtering by one or more states returns only visits currently in those states (FR-9.1).
- **VL-3** Filtering by interviewer returns only visits registered for that interviewer (FR-9.1).
- **VL-4** Filters combine: a date range plus a state plus an interviewer returns only visits satisfying all three (FR-9.1).
- **VL-5** Searching a candidate name or mobile number returns the matching visits within the current filter set, and an unmatched value returns none (FR-9.1).
- **VL-6** An Interviewer's log shows only visits they registered, whatever filter or interviewer value they submit (FR-9.1, NFR-3.3).
- **VL-7** Security and Admin see visits across all interviewers (§3, FR-9.1).
- **VL-8** Each row shows candidate name, photo, interviewer, scheduled start and end, actual check-in and check-out times, extensions used, final state, and total time on premises (FR-9.2).
- **VL-9** For a checked-out visit, total time on premises equals the interval between the recorded check-in and check-out times (FR-9.2).
- **VL-10** For a `NO_SHOW`, `CANCELLED` or still-inside visit, total time on premises is empty rather than zero (FR-9.2).
- **VL-11** All displayed times render in local site time while being stored in UTC (NFR-5.2).
- **VL-12** A visit older than 90 days appears with timing, extensions, state, interviewer and location intact and with candidate name and photograph absent (FR-10.2).
- **VL-13** No action available in the log alters any visit record or state (FR-9.1).
