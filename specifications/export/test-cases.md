# CSV export — Test Cases

> Derived from `specifications/export/spec.md` and `requirement.md` v1.0.
> No implementation exists yet (O-1, O-2 open), so file generation and delivery mechanics
> are not assumed anywhere below.

## Conventions

- **Type** — Positive, Negative, Boundary, Security, Gap, or Open.
- **Gap** — the requirement itself leaves the point unresolved; the spec flags it for the
  requirement owner rather than deciding it, so the case records the question.
- **Traces** — the source id in `requirement.md`, or the spec's §8 derived criteria (`EX-n`).

## Global preconditions

- Active accounts: interviewers I1 and I2, security S1, admin A1.
- Historical visits exist across all eight states and across the 90-day purge boundary,
  registered by both I1 and I2.

---

## 1. Authorisation (Admin only)

### TC-EXP-001 — An Admin can trigger a CSV export from the visit log
**Type:** Positive · **Traces:** **AC-12**, §3, FR-9.5, EX-1

**Steps**
1. As A1, apply filters in the visit log and trigger the export.

**Expected result**
- A CSV file is produced.

### TC-EXP-002 — Security has no export action
**Type:** Negative · **Traces:** §3, FR-9.5, EX-1

**Steps**
1. As S1, view the visit log.

**Expected result**
- No export action is offered, even though Security can view the full log.

### TC-EXP-003 — Interviewer has no export action
**Type:** Negative · **Traces:** §3, FR-9.5, EX-1

**Steps**
1. As I1, view the visit log.

**Expected result**
- No export action is offered.

### TC-EXP-004 — A direct export request from a non-Admin is refused server-side
**Type:** Security · **Traces:** NFR-3.2, FR-9.5, EX-2

**Steps**
1. As S1, then as I1, submit an export request directly rather than through the interface.

**Expected result**
- Both refused server-side; no file is produced. The restriction is not merely a
  hidden button.

### TC-EXP-005 — A guessed or shared export identifier does not grant access
**Type:** Security · **Traces:** NFR-3.7, §3

**Steps**
1. Obtain an export reference produced for A1 and request it as S1, as I1, and
   while signed out.

**Expected result**
- All refused. The export is not reachable by possessing an identifier.

### TC-EXP-006 — Export traffic is over HTTPS
**Type:** Security · **Traces:** NFR-3.1, §6

**Steps**
1. Perform an export and inspect the transport.

**Expected result**
- The file is carried over an encrypted channel.

---

## 2. Scope of an export

### TC-EXP-007 — Exported rows match the active filters exactly
**Type:** Positive · **Traces:** **AC-12**, FR-9.1, FR-9.5, EX-3

**Steps**
1. As A1, apply a date range, a state filter and an interviewer filter.
2. Export and compare the rows against the on-screen result set.

**Expected result**
- The file contains exactly those visits — no more, no fewer — in the same order
  the log presents them.

### TC-EXP-008 — An active search is included in the export scope
**Type:** Positive · **Traces:** FR-9.1, FR-9.5, EX-3

**Steps**
1. As A1, apply filters plus a candidate name search, then export.

**Expected result**
- Only the searched-and-filtered rows appear.

### TC-EXP-009 — The export never silently widens to all visits
**Type:** Negative · **Traces:** §4.1, EX-3

**Steps**
1. Apply a narrow date range and export.

**Expected result**
- Visits outside the range are absent. The file is not the full log.

### TC-EXP-010 — The export never narrows to the visible page
**Type:** Boundary · **Traces:** §4.1, EX-3

**Preconditions:** The filtered set is larger than one page of the log.

**Steps**
1. Export from the first page.

**Expected result**
- Every row of the filtered set is present, not only the visible page.

### TC-EXP-011 — An export matching nothing yields a header-only file
**Type:** Boundary · **Traces:** §4.1, EX-4

**Steps**
1. Apply filters matching no visit and export.

**Expected result**
- A file with the header row and no data rows. No error.

---

## 3. File format and content

### TC-EXP-012 — The output is CSV with a header row
**Type:** Positive · **Traces:** FR-9.5, §4.2

**Steps**
1. Open the exported file.

**Expected result**
- A header row naming the columns, then one row per visit.

### TC-EXP-013 — Rows carry visit and timing data
**Type:** Positive · **Traces:** **AC-12**, FR-9.2, FR-9.5, EX-7

**Steps**
1. Inspect a `CHECKED_OUT` row.

**Expected result**
- Contains visit ID, interview date, scheduled start, scheduled / expected end, effective
  end, location, interviewer name, actual check-in, actual check-out, extensions used,
  final state, and total time on premises.

### TC-EXP-014 — Exported times match the visit log, in local site time
**Type:** Positive · **Traces:** NFR-5.2, A5, EX-8

**Steps**
1. Compare each time column in the file against the same visit in the log.

**Expected result**
- Identical values, rendered in local site time while remaining UTC at rest.

### TC-EXP-015 — Total time on premises is blank where check-in or check-out is absent
**Type:** Boundary · **Traces:** FR-9.2, §5.1

**Steps**
1. Export a set including `NO_SHOW`, `CANCELLED` and still-inside visits.

**Expected result**
- The column is blank for those rows, not zero.

### TC-EXP-016 — Actual check-in and check-out are blank where they never occurred
**Type:** Boundary · **Traces:** §5.1

**Steps**
1. Inspect a `NO_SHOW` row and an on-premises row.

**Expected result**
- Check-in and check-out are blank on the `NO_SHOW` row; check-out is blank on the
  on-premises row.

### TC-EXP-017 — Extensions used exports as 0, 1 or 2
**Type:** Boundary · **Traces:** FR-6.3, §5.1

**Steps**
1. Export visits with none, one and two extensions.

**Expected result**
- The column shows 0, 1 and 2 respectively.

### TC-EXP-018 — Exported times derive from server-set timestamps
**Type:** Security · **Traces:** NFR-3.4, §6

**Steps**
1. Attempt to influence exported timings via client-supplied values or a skewed
   device clock, then export.

**Expected result**
- Exported values are unaffected; all derive from server-set stored timestamps.

---

## 4. Exclusions (FR-9.5 / FR-10.5 / BR-9)

### TC-EXP-019 — The file contains no image data
**Type:** Security · **Traces:** **AC-12**, FR-9.5, FR-10.5, EX-5

**Steps**
1. Export a set of checked-in visits and inspect every column and cell.

**Expected result**
- No image bytes, encoded or otherwise.

### TC-EXP-020 — The file contains no photo reference, path or URL
**Type:** Security · **Traces:** FR-9.5, FR-10.5, EX-5

**Steps**
1. Inspect every cell for a reference, path, filename, thumbnail or link to stored imagery.

**Expected result**
- None present. The export must not become a side channel around the access control
  on photographs.

### TC-EXP-021 — The file contains no ID proof digits
**Type:** Security · **Traces:** **AC-12**, FR-9.5, EX-6

**Steps**
1. Export visits whose registrations hold ID proof last-4 digits.
2. Search every column for those digits.

**Expected result**
- Absent. Even the stored last 4 digits are excluded.

### TC-EXP-022 — No full ID number can appear
**Type:** Security · **Traces:** FR-10.4, BR-9, EX-6

**Steps**
1. Search the file for any ID identifier column or value.

**Expected result**
- None exists — full ID numbers are never stored anywhere, so they cannot appear.

### TC-EXP-023 — No User credential field is exported
**Type:** Security · **Traces:** §5.2, §7

**Steps**
1. Inspect the interviewer columns and every other cell.

**Expected result**
- Only the interviewer's name appears. No password hash or other credential field.

### TC-EXP-024 — Audit trail content is not exported
**Type:** Negative · **Traces:** §5.2, FR-9.5, FR-9.6

**Steps**
1. Inspect the file for audit events.

**Expected result**
- None. FR-9.5 covers the visit log only; the audit trail is viewed in-app by Admin and
  no export of it is specified.

---

## 5. Purged and anonymised records

### TC-EXP-025 — Purged visits are included when the filters select them
**Type:** Positive · **Traces:** FR-10.2, §4.4, EX-9

**Steps**
1. As A1, export a date range that includes visits older than 90 days.

**Expected result**
- Those visits appear. They are not excluded — their retained fields are what the
  anonymised record exists for.

### TC-EXP-026 — Purged rows carry timing and state with identifying columns blank
**Type:** Positive · **Traces:** **AC-13**, FR-10.2, EX-9

**Steps**
1. Inspect a purged row.

**Expected result**
- Visit ID, date, scheduled and actual times, extensions used, final state, interviewer
  and location are present.
- Candidate name and position applied for are blank.

### TC-EXP-027 — An export spanning the boundary mixes identified and anonymised rows
**Type:** Boundary · **Traces:** §4.4

**Steps**
1. Export a range crossing the 90-day boundary.

**Expected result**
- Both kinds of row appear in one file; a blank name denotes a purge, not a data error.

### TC-EXP-028 — Export never un-purges or reconstructs identity
**Type:** Security · **Traces:** FR-10.2, §4.4

**Steps**
1. Inspect purged rows for any value from which the candidate could be re-identified.

**Expected result**
- None. Export neither restores, reconstructs nor infers candidate identity.

### TC-EXP-029 — Export never triggers a purge of its own
**Type:** Negative · **Traces:** FR-10.1, FR-10.7, §4.4

**Steps**
1. Export a range just short of the 90-day boundary.
2. Inspect the underlying records.

**Expected result**
- No record is purged by the export. Purge is owned by `data-retention`.

---

## 6. Read-only guarantee

### TC-EXP-030 — Performing an export changes no visit state
**Type:** Negative · **Traces:** FR-9.3, FR-9.5, EX-10

**Steps**
1. Record the state of every visit in scope, export, and compare.

**Expected result**
- No state changed and no stored record was altered.

### TC-EXP-031 — Export alters no retention timing
**Type:** Negative · **Traces:** §6

**Steps**
1. Note the purge eligibility of visits in scope, export, and re-check.

**Expected result**
- Retention timing is unchanged.

### TC-EXP-032 — Audit records remain non-editable and non-deletable regardless
**Type:** Security · **Traces:** FR-9.4, BR-11, §6

**Steps**
1. After an export, attempt to edit or delete an audit record as A1.

**Expected result**
- Both refused.

---

## 7. Unresolved in the requirement

### TC-EXP-033 — Whether an export is itself an audited event
**Type:** Gap · **Traces:** FR-9.3, §3, §6

**Steps**
1. As A1, perform an export, then read the audit trail.

**Expected result**
- **Unresolved in `requirement.md`.** FR-9.3's list of audited events does not include
  export, so the spec asserts neither that exports are audited nor that they are not.
- *Raise with the requirement owner before this case can state an expected result.*

### TC-EXP-034 — Whether candidate contact details belong in the file
**Type:** Gap · **Traces:** FR-9.2, FR-9.5, §5.1

**Steps**
1. Inspect the file for candidate mobile and email columns.

**Expected result**
- **Unresolved in `requirement.md`.** FR-9.5 describes the export only as "visit and
  timing data", and FR-9.2 does not list contact details among the log's displayed
  fields, so their inclusion is not established.
- *Raise with the requirement owner; no expected result is asserted here.*

### TC-EXP-035 — File generation and delivery mechanics
**Type:** Open · **Traces:** O-1, O-2, §4.2

**Steps**
1. Review how the file is produced and delivered.

**Expected result**
- **Blocked on O-1 / O-2** — synchronous download, generated file or otherwise depends
  on the undecided stack and hosting. Only the file's content and scope are asserted.

---

## Traceability

| Source | Covered by |
|---|---|
| AC-12 | TC-EXP-001, 007, 013, 019, 021 |
| AC-13 | TC-EXP-026 |
| FR-9.1 | TC-EXP-007, 008 |
| FR-9.2 | TC-EXP-013, 015, 016 |
| FR-9.3 | TC-EXP-030, 033 |
| FR-9.4 / BR-11 | TC-EXP-032 |
| FR-9.5 | TC-EXP-001–004, 007, 011, 012, 019–022, 024 |
| FR-9.6 | TC-EXP-024 |
| FR-6.3 | TC-EXP-017 |
| FR-10.1 / FR-10.7 | TC-EXP-029 |
| FR-10.2 | TC-EXP-025, 026, 028 |
| FR-10.4 / BR-9 | TC-EXP-022 |
| FR-10.5 | TC-EXP-019, 020 |
| §3 (Admin only) | TC-EXP-001–005 |
| §5.2 (exclusions) | TC-EXP-023, 024 |
| NFR-3.1 | TC-EXP-006 |
| NFR-3.2 | TC-EXP-004 |
| NFR-3.4 | TC-EXP-018 |
| NFR-3.7 | TC-EXP-005 |
| NFR-5.2 | TC-EXP-014 |
| D-9 | TC-EXP-001, 012 |
| EX-1 … EX-10 | 001/002/003, 004, 007–010, 011, 019/020, 021/022, 013, 014, 025/026, 030 |
| O-1 / O-2 (open) | TC-EXP-035 |
| Requirement gaps | TC-EXP-033, 034 |
