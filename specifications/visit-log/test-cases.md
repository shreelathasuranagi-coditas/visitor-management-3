# Visit log — Test Cases

> Derived from `specifications/visit-log/spec.md` and `requirement.md` v1.0.
> No implementation exists yet (O-1 open), so cases are written against stated behaviour
> and contracts only — no query, paging or result-cap strategy is assumed, because
> `requirement.md` states none.

## Conventions

- **Type** — Positive, Negative, Boundary, Security, or Open (blocked on an undecided item).
- **Traces** — the source id in `requirement.md`, or the spec's §8 derived criteria (`VL-n`).
- The log is **read-only** and organised by the visit's **interview date**, not its
  creation time.

## Global preconditions

- Active accounts: interviewers I1 and I2, security S1, admin A1.
- Historical visits exist across all eight states, across several dates, registered by
  both I1 and I2, including at least one purged (anonymised) visit.

---

## 1. Filtering (FR-9.1)

### TC-VLG-001 — A date range returns only visits inside it, inclusive of both bounds
**Type:** Boundary · **Traces:** FR-9.1, VL-1

**Steps**
1. As A1, filter by a start and end interview date.
2. Include visits dated exactly on the start date and exactly on the end date.

**Expected result**
- Only visits whose interview date falls inside the range are returned, and both
  boundary dates are included.

### TC-VLG-002 — The log is organised by interview date, not creation time
**Type:** Boundary · **Traces:** §4.1

**Preconditions:** A visit registered well before its interview date, so the two differ.

**Steps**
1. Filter by a range covering the creation date but not the interview date.
2. Then filter by a range covering the interview date but not the creation date.

**Expected result**
- The first returns nothing for that visit; the second returns it.

### TC-VLG-003 — Filtering by a single state returns only visits in it
**Type:** Positive · **Traces:** FR-9.1, VL-2

**Steps**
1. As A1, filter by state `CHECKED_OUT`.

**Expected result**
- Only `CHECKED_OUT` visits are returned.

### TC-VLG-004 — Filtering by several states returns the union
**Type:** Positive · **Traces:** FR-9.1, VL-2

**Steps**
1. Filter by `NO_SHOW` and `CANCELLED` together.

**Expected result**
- Visits in either state are returned, and no others.

### TC-VLG-005 — All eight states are available as filter values
**Type:** Positive · **Traces:** FR-9.1, §4.1

**Steps**
1. Inspect the state filter options.

**Expected result**
- `EXPECTED`, `CHECKED_IN`, `OVERDUE`, `EXTENDED`, `OVERSTAY`, `CHECKED_OUT`,
  `NO_SHOW` and `CANCELLED` are all selectable.

### TC-VLG-006 — State filtering uses the visit's current state
**Type:** Positive · **Traces:** FR-9.1, §4.1

**Preconditions:** A visit that passed through `OVERDUE` and is now `CHECKED_OUT`.

**Steps**
1. Filter by `OVERDUE`, then by `CHECKED_OUT`.

**Expected result**
- The visit is returned only by the `CHECKED_OUT` filter. For a concluded visit the
  current state is its final state.

### TC-VLG-007 — Filtering by interviewer returns only that interviewer's visits
**Type:** Positive · **Traces:** FR-9.1, VL-3

**Steps**
1. As A1, filter by interviewer I2.

**Expected result**
- Only visits registered for I2 are returned.

### TC-VLG-008 — Filters combine conjunctively
**Type:** Positive · **Traces:** FR-9.1, VL-4

**Steps**
1. As A1, apply a date range plus a state plus an interviewer together.

**Expected result**
- Only visits satisfying all three are returned.

### TC-VLG-009 — A filter combination matching nothing returns an empty result, not an error
**Type:** Negative · **Traces:** FR-9.1

**Steps**
1. Apply a filter combination that no visit satisfies.

**Expected result**
- An empty result is presented cleanly; the view does not error.

### TC-VLG-010 — Date-boundary behaviour is not fixed where it depends on end of day
**Type:** Open · **Traces:** O-5, §4.1

**Steps**
1. Filter a range whose boundary depends on what "end of day" means.

**Expected result**
- **Blocked on O-5** — whether end of day is a fixed clock time or configurable per
  site is undecided; no boundary time is asserted here.

---

## 2. Search (FR-9.1)

### TC-VLG-011 — Search by candidate name returns matching visits
**Type:** Positive · **Traces:** FR-9.1, VL-5

**Steps**
1. As A1, search by a candidate's name within the current filter set.

**Expected result**
- The matching visits are returned.

### TC-VLG-012 — Search by mobile number returns matching visits
**Type:** Positive · **Traces:** FR-9.1, VL-5

**Steps**
1. Search by a candidate's mobile number.

**Expected result**
- The matching visits are returned.

### TC-VLG-013 — An unmatched search value returns no rows
**Type:** Negative · **Traces:** FR-9.1, VL-5

**Steps**
1. Search by a value matching no candidate.

**Expected result**
- No rows are returned; the view does not error.

### TC-VLG-014 — Search composes with filters rather than replacing them
**Type:** Boundary · **Traces:** §4.2, VL-5

**Preconditions:** A candidate has visits both inside and outside the active date range.

**Steps**
1. Apply the date range, then search that candidate's name.

**Expected result**
- Only their visits inside the range are returned; the filters are not discarded.

### TC-VLG-015 — Purged records cannot be matched by search but remain reachable by filter
**Type:** Boundary · **Traces:** FR-10.1, FR-10.2, §4.2

**Steps**
1. Search by the purged candidate's former name and mobile number.
2. Then reach the same visit by date, state and interviewer filters.

**Expected result**
- Search returns nothing — the record carries no name or mobile number.
- The filters still return the anonymised row.

---

## 3. Displayed columns (FR-9.2)

### TC-VLG-016 — Each row shows every required column
**Type:** Positive · **Traces:** FR-9.2, VL-8

**Steps**
1. Inspect a `CHECKED_OUT` row.

**Expected result**
- Shows candidate name, photo, interviewer, scheduled start, scheduled end, actual
  check-in time, actual check-out time, extensions used, final state, and total time
  on premises.

### TC-VLG-017 — Total time on premises equals the check-in to check-out interval
**Type:** Positive · **Traces:** FR-9.2, VL-9

**Preconditions:** A visit checked in at 10:05 and checked out at 11:20.

**Steps**
1. Read its total time on premises.

**Expected result**
- 1 hour 15 minutes — derived from the stored server timestamps, not stored separately.

### TC-VLG-018 — Total time is empty, not zero, for NO_SHOW and CANCELLED visits
**Type:** Boundary · **Traces:** FR-9.2, VL-10

**Steps**
1. Read the column for a `NO_SHOW` and a `CANCELLED` visit.

**Expected result**
- Empty in both cases. Neither has a check-in time, so the value is undefined rather
  than zero.

### TC-VLG-019 — Total time is empty for a visit still inside
**Type:** Boundary · **Traces:** FR-9.2, VL-10, §4.3

**Steps**
1. Read the column for visits in `CHECKED_IN`, `OVERDUE`, `EXTENDED` and `OVERSTAY`.

**Expected result**
- Empty in every case — no check-out time exists yet.
- No running "time so far" value is shown; the requirement defines none.

### TC-VLG-020 — Actual check-in time is empty for NO_SHOW and CANCELLED visits
**Type:** Negative · **Traces:** FR-9.2, §4.3

**Steps**
1. Read the actual check-in column for those visits.

**Expected result**
- Empty; they never arrived.

### TC-VLG-021 — Actual check-out time is empty while a visit is still on premises
**Type:** Negative · **Traces:** FR-9.2, §4.3

**Steps**
1. Read the actual check-out column for an on-premises visit.

**Expected result**
- Empty.

### TC-VLG-022 — Extensions used shows 0, 1 or 2
**Type:** Boundary · **Traces:** FR-6.3, FR-9.2

**Steps**
1. Read the column across visits with none, one and two extensions.

**Expected result**
- 0, 1 and 2 respectively; no other value appears.

### TC-VLG-023 — The photo column is absent before check-in
**Type:** Negative · **Traces:** FR-9.2, §4.3

**Steps**
1. Read the photo column for an `EXPECTED` visit.

**Expected result**
- No photograph; none has been captured.

### TC-VLG-024 — The photo is served only to permitted authenticated users
**Type:** Security · **Traces:** FR-10.5, §4.3

**Steps**
1. Extract the photo's address and request it while signed out, and as a user with no
   permission to view that visit.

**Expected result**
- Both refused. Never served from a public or guessable URL.

### TC-VLG-025 — State labels are plain and not distinguished by colour alone
**Type:** Positive · **Traces:** NFR-4.4, §6

**Steps**
1. View the log in greyscale.

**Expected result**
- Every final state remains identifiable from plain, unambiguous text.

---

## 4. Times

### TC-VLG-026 — All times display in local site time while stored in UTC
**Type:** Positive · **Traces:** NFR-5.2, A5, VL-11

**Steps**
1. Compare every time column against the stored values.

**Expected result**
- Stored in UTC, displayed in local site time.

### TC-VLG-027 — Log timings cannot be manipulated by the client
**Type:** Security · **Traces:** NFR-3.4, §4.4

**Steps**
1. Attempt to influence the displayed timings by supplying client-side time values, and
   by changing the device clock.

**Expected result**
- All stored times are server-set; the displayed values and the derived total time
  on premises are unaffected.

---

## 5. Purged and anonymised visits

### TC-VLG-028 — A visit older than 90 days keeps its timing and loses its identity
**Type:** Positive · **Traces:** FR-10.2, VL-12

**Steps**
1. View a purged visit in the log.

**Expected result**
- Timing, extensions used, final state, interviewer and location are intact.
- Candidate name and photograph are absent.

### TC-VLG-029 — Anonymised rows are presented as anonymised, not as missing data
**Type:** Positive · **Traces:** FR-10.2, §4.5

**Steps**
1. Compare a purged row against a row that merely has no photo yet.

**Expected result**
- The purged row is clearly presented as anonymised, distinguishable from incomplete data.

### TC-VLG-030 — Interviewer is retained indefinitely after purge
**Type:** Positive · **Traces:** FR-10.2, §4.3

**Steps**
1. Read the interviewer column on a purged row, and filter by that interviewer.

**Expected result**
- The interviewer is present and the row is returned by the filter.

### TC-VLG-031 — This module never deletes an anonymised record
**Type:** Negative · **Traces:** FR-10.2, §6

**Steps**
1. Look for any delete action in the log; attempt one directly.

**Expected result**
- None exists and the direct attempt is refused. The anonymised record is retained
  indefinitely.

---

## 6. Scoping and read-only enforcement

### TC-VLG-032 — An interviewer sees only visits they registered
**Type:** Security · **Traces:** FR-9.1, FR-1.4, NFR-3.3, VL-6

**Steps**
1. As I1, view the log with no filters.

**Expected result**
- Only I1's own visits appear; I2's never do.

### TC-VLG-033 — An interviewer cannot widen the scope with the interviewer filter
**Type:** Security · **Traces:** FR-9.1, NFR-3.3, VL-6

**Steps**
1. As I1, submit an interviewer filter naming I2, including by a direct request.

**Expected result**
- The result set still contains only I1's own visits. The scope is a server-side data
  scope, not a UI filter.

### TC-VLG-034 — An interviewer cannot widen the scope with a search term
**Type:** Security · **Traces:** FR-9.1, NFR-3.3, VL-6

**Steps**
1. As I1, search by the name and mobile number of a candidate registered by I2.

**Expected result**
- No rows are returned.

### TC-VLG-035 — A direct request for another interviewer's visit is denied
**Type:** Security · **Traces:** **AC-10**, NFR-3.3, NFR-3.7, §4.6

**Steps**
1. As I1, request I2's visit by identifier and by direct URL.

**Expected result**
- Denied by the server, not merely hidden from the list. No candidate detail is returned.
  This is the insecure-direct-object-reference control.

### TC-VLG-036 — Security and Admin see visits across all interviewers
**Type:** Positive · **Traces:** §3, FR-9.1, VL-7

**Steps**
1. As S1 and then A1, view the log with no filters.

**Expected result**
- Visits registered by both I1 and I2 appear.

### TC-VLG-037 — No role can edit or delete from the log
**Type:** Security · **Traces:** FR-9.1, BR-8, §6, VL-13

**Steps**
1. As I1, S1 and A1, look for edit or delete actions; submit each directly.

**Expected result**
- None is offered and every direct attempt is refused. No action available in the log
  alters any visit record or state.

### TC-VLG-038 — The log writes nothing and creates no audit events
**Type:** Positive · **Traces:** §5, FR-9.3

**Steps**
1. Browse, filter, search and page through the log.
2. Read the audit trail.

**Expected result**
- No audit events are created, because no state change occurs.

### TC-VLG-039 — Only Admin may reach the export and the audit trail from here
**Type:** Security · **Traces:** §3, FR-9.5, FR-9.6

**Steps**
1. As I1 and S1, look for an export action and an audit-trail link on a row; submit
   each directly.
2. Repeat as A1.

**Expected result**
- Refused for I1 and S1 on both; available to A1.

### TC-VLG-040 — The filter set is transferable to export without re-specifying the query
**Type:** Positive · **Traces:** FR-9.5, §4.1

**Steps**
1. As A1, apply a date range, state and interviewer filter, then export.

**Expected result**
- The export contains exactly the filtered result set.

---

## 7. Open items

### TC-VLG-041 — No default date range, page size or result cap is assumed
**Type:** Open · **Traces:** O-1, §6

**Steps**
1. Open the log with no filters applied and observe the default behaviour and result size.

**Expected result**
- **Blocked on O-1** — the requirement states no default range, page size or result cap,
  and the query and paging strategy depends on the undecided stack. No specific
  behaviour is asserted.

---

## Traceability

| Source | Covered by |
|---|---|
| AC-10 | TC-VLG-035 |
| FR-9.1 (filters) | TC-VLG-001, 003–009 |
| FR-9.1 (search) | TC-VLG-011, 012, 013, 014 |
| FR-9.1 (scoping) | TC-VLG-032, 033, 034, 036 |
| FR-9.2 (columns) | TC-VLG-016–023 |
| FR-9.2 (total time) | TC-VLG-017, 018, 019 |
| FR-9.3 | TC-VLG-038 |
| FR-9.5 / FR-9.6 | TC-VLG-039, 040 |
| FR-1.4 | TC-VLG-032 |
| FR-6.3 | TC-VLG-022 |
| FR-10.1 / FR-10.2 | TC-VLG-015, 028, 029, 030, 031 |
| FR-10.5 | TC-VLG-024 |
| BR-8 | TC-VLG-037 |
| NFR-3.3 / NFR-3.7 | TC-VLG-033, 034, 035 |
| NFR-3.4 | TC-VLG-027 |
| NFR-4.4 | TC-VLG-025 |
| NFR-5.2 | TC-VLG-026 |
| §3 (role matrix) | TC-VLG-036, 039 |
| §4.1 (interview date) | TC-VLG-002, 006 |
| VL-1 … VL-13 | 001, 003/004, 007, 008, 011–014, 032/033, 036, 016, 017, 018/019, 026, 028, 037 |
| O-1 / O-5 (open) | TC-VLG-041, 010 |
