# Security gate dashboard — Test Cases

> Derived from `specifications/security-dashboard/spec.md` and `requirement.md` v1.0.
> No implementation exists yet (O-1, O-7 open), so cases are written against stated
> behaviour and contracts only — no palette, iconography or refresh mechanism is assumed.

## Conventions

- **Type** — Positive, Negative, Boundary, Security, Performance, or Open.
- **Traces** — the source id in `requirement.md`, or the spec's §8 derived criteria (`SD-n`).
- **Groups** — Expected (`EXPECTED`), Inside (`CHECKED_IN`, `OVERDUE`, `EXTENDED`,
  `OVERSTAY`), Completed (`CHECKED_OUT`, `CANCELLED`, `NO_SHOW`).

## Global preconditions

- Active accounts: security S1, admin A1, interviewers I1 and I2.
- Today's visits exist across all eight states, registered by both I1 and I2.

---

## 1. Grouping

### TC-SDB-001 — Security lands on the dashboard showing exactly three groups of today's visits
**Type:** Positive · **Traces:** FR-2.1, SD-1

**Steps**
1. Sign in as S1.

**Expected result**
- The landing view is the dashboard, showing exactly three groups — Expected, Inside,
  Completed — containing only today's visits.

### TC-SDB-002 — Every state maps to its correct group
**Type:** Positive · **Traces:** FR-2.1, SD-2

**Steps**
1. With one visit in each of the eight states, read each group's contents.

**Expected result**
- Expected contains `EXPECTED`.
- Inside contains `CHECKED_IN`, `OVERDUE`, `EXTENDED` and `OVERSTAY`.
- Completed contains `CHECKED_OUT`, `CANCELLED` and `NO_SHOW`.

### TC-SDB-003 — A visit appears in exactly one group at a time
**Type:** Negative · **Traces:** FR-2.1, §4.1

**Steps**
1. Inspect all three groups for the same visit.

**Expected result**
- It appears once only, in the group its current state maps to.

### TC-SDB-004 — A state transition moves the row between groups without guard intervention
**Type:** Positive · **Traces:** FR-2.6, §4.1

**Steps**
1. With S1 viewing the dashboard without reloading, check a visitor in, then out.

**Expected result**
- The row moves Expected → Inside → Completed on its own.

### TC-SDB-005 — Grouping is derived from state and never stored independently
**Type:** Positive · **Traces:** FR-2.1, §6

**Steps**
1. Change a visit's state by a path other than the dashboard, then reload.

**Expected result**
- The grouping follows the new state; no stale grouping persists.

### TC-SDB-006 — Inside is placed first and is not collapsed by default
**Type:** Positive · **Traces:** FR-2.3, SD-1

**Steps**
1. Open the dashboard as S1.

**Expected result**
- The Inside group is placed first with the strongest visual prominence, and is expanded
  by default. It is the authoritative count of people in the building.

### TC-SDB-007 — The dashboard shows today only
**Type:** Negative · **Traces:** FR-2.1, §6

**Steps**
1. Create visits dated yesterday and tomorrow.
2. View the dashboard.

**Expected result**
- Neither appears. Other dates are reached through the visit log.
- *The "today" boundary for the Completed group depends on the end-of-day definition,
  which is **open (O-5)**.*

---

## 2. Ordering and priority

### TC-SDB-008 — Expected rows are ordered by ascending scheduled start time
**Type:** Positive · **Traces:** FR-2.1, SD-3

**Steps**
1. With several `EXPECTED` visits at different start times, read the group.

**Expected result**
- Earliest scheduled start first.

### TC-SDB-009 — OVERSTAY rows are pinned above all other Inside rows
**Type:** Positive · **Traces:** **AC-8**, FR-2.4, SD-5

**Preconditions:** Several Inside visits, one of them `OVERSTAY`.

**Steps**
1. Read the Inside group.

**Expected result**
- The `OVERSTAY` row is first, above every other Inside row, regardless of any other
  ordering.

### TC-SDB-010 — Multiple overstays all pin above the rest
**Type:** Boundary · **Traces:** FR-2.4

**Preconditions:** Two `OVERSTAY` visits and several other Inside visits.

**Steps**
1. Read the Inside group.

**Expected result**
- Both overstay rows form a pinned block at the top, above all non-overstay rows.

### TC-SDB-011 — Below the pinned block, the most pressing rows appear first
**Type:** Positive · **Traces:** §4.2

**Preconditions:** Several `OVERDUE` / `EXTENDED` rows with differing elapsed overdue
times, and several `CHECKED_IN` rows with differing effective end times.

**Steps**
1. Read the Inside group below the pinned block.

**Expected result**
- `OVERDUE` and `EXTENDED` rows first, by descending elapsed overdue time.
- Then `CHECKED_IN` rows by ascending effective end time, so the next visit to become
  overdue sits nearest the top.

---

## 3. Row contents

### TC-SDB-012 — Each row displays the required fields
**Type:** Positive · **Traces:** FR-2.2, SD-4

**Steps**
1. Inspect a row in each group.

**Expected result**
- Shows candidate name, photo thumbnail (where captured), interviewer name, interview
  location, scheduled start, expected end, current state, and time remaining or overdue.

### TC-SDB-013 — No thumbnail appears for EXPECTED visits
**Type:** Negative · **Traces:** FR-2.2, §4.3

**Steps**
1. Inspect an `EXPECTED` row.

**Expected result**
- No photo thumbnail — none has been captured yet. The row still renders correctly.

### TC-SDB-014 — Purged records render without name, contact details or photograph
**Type:** Positive · **Traces:** FR-10.2, §4.3, §7

**Preconditions:** A purged visit is present in scope.

**Steps**
1. Inspect its row.

**Expected result**
- The row renders without error; the thumbnail and identifying fields are absent while
  timing and state remain.

### TC-SDB-015 — Time remaining counts down to the effective end time
**Type:** Positive · **Traces:** FR-5.1, §4.3

**Preconditions:** A `CHECKED_IN` visit with one extension granted.

**Steps**
1. Read its time remaining.

**Expected result**
- It counts down to the current **effective** end time, already reflecting the
  granted extension.

### TC-SDB-016 — Times are shown in local site time
**Type:** Positive · **Traces:** NFR-5.2, A5

**Steps**
1. Compare the displayed scheduled start and expected end against the stored UTC values.

**Expected result**
- Displayed in local site time.

### TC-SDB-017 — The photo thumbnail is served only under access control
**Type:** Security · **Traces:** FR-10.5, §4.3

**Steps**
1. Extract the thumbnail's address and request it while signed out, and as a user with
   no permission to view that visit.

**Expected result**
- Both refused. The thumbnail is never served from a public or guessable URL.

---

## 4. Alert states

### TC-SDB-018 — An OVERDUE row renders amber
**Type:** Positive · **Traces:** **AC-5**, FR-5.6, SD-6

**Steps**
1. Let a visit's effective end time elapse while on premises with extensions remaining.

**Expected result**
- Its row is flagged amber.

### TC-SDB-019 — An EXTENDED row whose extended end has elapsed is also amber
**Type:** Positive · **Traces:** FR-5.6, §4.4

**Steps**
1. Let an `EXTENDED` visit's new end time elapse.

**Expected result**
- The row is flagged amber.

### TC-SDB-020 — An OVERSTAY row is red, labelled, and shows elapsed overdue duration
**Type:** Positive · **Traces:** **AC-8**, FR-2.4, FR-7.2, SD-5

**Steps**
1. Drive a visit to `OVERSTAY` and inspect its row.

**Expected result**
- Red, pinned, carrying an explicit textual label and the elapsed overdue duration.

### TC-SDB-021 — Amber and red are visually distinguishable from one another
**Type:** Positive · **Traces:** FR-5.6, SD-6

**Steps**
1. Display an `OVERDUE` row and an `OVERSTAY` row together.

**Expected result**
- The two alert levels are clearly distinguishable.
- *Exact palette is **open (O-7)**; only the distinction is asserted.*

### TC-SDB-022 — State and alert level are identifiable without colour
**Type:** Positive · **Traces:** NFR-4.4, SD-12

**Steps**
1. Render the dashboard with colour indistinguishable (greyscale or a colour-blind simulation).

**Expected result**
- Every row's state and alert level remain identifiable from icon and plain text alone.

---

## 5. Overstay acknowledgement

### TC-SDB-023 — Acknowledging records the acting user and an audit event
**Type:** Positive · **Traces:** FR-7.4, FR-9.3, SD-10

**Steps**
1. As S1, acknowledge an `OVERSTAY` alert.

**Expected result**
- *overstay acknowledged by* is set to S1 on the visit, and an `overstay acknowledged`
  event is appended to the audit trail with a server-set timestamp.

### TC-SDB-024 — The row stays pinned and red after acknowledgement
**Type:** Negative · **Traces:** FR-7.3, FR-7.4, SD-10

**Steps**
1. Acknowledge, then re-read the Inside group.

**Expected result**
- The row is still pinned at the top and still red; the alert state has not ended.

### TC-SDB-025 — The alert persists until check-out
**Type:** Positive · **Traces:** FR-7.3, BR-7, SD-11

**Steps**
1. Reload the dashboard and sign in afresh with the alert outstanding.

**Expected result**
- The alert is still active and the row still pinned.

### TC-SDB-026 — Check-out is the only action that removes the red alert
**Type:** Positive · **Traces:** BR-7, FR-4.5, SD-11

**Steps**
1. As S1, attempt to dismiss the alert by any other means, then check the visitor out.

**Expected result**
- No other means exists or succeeds. Check-out clears the alert and moves the row
  to Completed.

### TC-SDB-027 — An interviewer cannot acknowledge an alert
**Type:** Security · **Traces:** §3, NFR-3.2

**Steps**
1. As I1, attempt to acknowledge an overstay alert on their own visit.

**Expected result**
- No acknowledge action is offered, and a direct request is refused server-side.

---

## 6. Search

### TC-SDB-028 — Search by candidate name returns the candidate within today's groups
**Type:** Positive · **Traces:** FR-2.5, SD-7

**Steps**
1. As S1, search by a candidate's name.

**Expected result**
- The candidate is returned, still within the three groups rather than as a flat list.

### TC-SDB-029 — Search by mobile number returns the candidate
**Type:** Positive · **Traces:** FR-2.5, SD-7

**Steps**
1. As S1, search by a candidate's mobile number.

**Expected result**
- The candidate is returned.

### TC-SDB-030 — An unrelated search value returns no rows
**Type:** Negative · **Traces:** FR-2.5, SD-7

**Steps**
1. Search by a value matching no candidate.

**Expected result**
- No rows are returned, and the view does not error.

### TC-SDB-031 — Search preserves grouping and overstay pinning
**Type:** Positive · **Traces:** §4.5

**Steps**
1. Search by a term matching several visits including an `OVERSTAY`.

**Expected result**
- Results stay grouped, and the overstay row stays pinned at the top of Inside.

### TC-SDB-032 — Search is scoped to today and to what the role may see
**Type:** Security · **Traces:** FR-2.5, §4.5, NFR-3.3

**Steps**
1. As S1, search for a candidate whose visit is on another date.
2. As I1, search for a candidate registered by I2.

**Expected result**
- The other-date visit is not returned — historical search belongs to the visit log.
- I2's candidate is not returned to I1.

---

## 7. Refresh

### TC-SDB-033 — A newly registered candidate appears in Expected within 30 seconds
**Type:** Boundary · **Traces:** **AC-1**, FR-2.6, NFR-2.2

**Steps**
1. With S1 viewing the dashboard without reloading, have I1 register a candidate for today.

**Expected result**
- The candidate appears in Expected within 30 seconds, with no manual reload.

### TC-SDB-034 — A state change made elsewhere becomes visible within 30 seconds
**Type:** Boundary · **Traces:** FR-2.6, NFR-2.2, SD-8

**Steps**
1. With the dashboard open, cause a state change from another session.

**Expected result**
- The change is visible within 30 seconds with no manual reload.

### TC-SDB-035 — Refresh preserves scroll position, in-progress search text and pinned ordering
**Type:** Positive · **Traces:** §4.6

**Steps**
1. Scroll partway down, type a search term, and wait through several refresh cycles.

**Expected result**
- Scroll position, search text and the pinned ordering all survive the updates.

### TC-SDB-036 — The refresh mechanism is not fixed by this module
**Type:** Open · **Traces:** O-1, §4.6

**Steps**
1. Review how updates reach the open page.

**Expected result**
- Only the observable contract is asserted — visible within 30 seconds, no manual reload.
- **Blocked on O-1** — polling, server push or otherwise is an undecided implementation choice.

---

## 8. Available actions

### TC-SDB-037 — Check-in is offered only on EXPECTED rows
**Type:** Negative · **Traces:** FR-3.8, BR-1, §6

**Steps**
1. As S1, inspect rows in every group for a check-in action.

**Expected result**
- Offered on `EXPECTED` rows only; offered nowhere else.

### TC-SDB-038 — Check-out is offered only on Inside rows
**Type:** Negative · **Traces:** FR-4.4, §6

**Steps**
1. As S1, inspect rows in every group for a check-out action.

**Expected result**
- Offered on `CHECKED_IN`, `OVERDUE`, `EXTENDED` and `OVERSTAY` rows only.

### TC-SDB-039 — Security cannot extend a visit from the dashboard
**Type:** Security · **Traces:** FR-6.6, BR-5, §6

**Steps**
1. As S1, inspect an `OVERDUE` row for an extend action, then submit a direct extend request.

**Expected result**
- No extend action is offered, and the direct request is refused server-side.

### TC-SDB-040 — Irreversible actions reached from a row require confirmation
**Type:** Positive · **Traces:** NFR-4.5, §4.7

**Steps**
1. As S1, trigger check-out from an Inside row.

**Expected result**
- A confirmation step is required before the action is applied.

---

## 9. Role scoping

### TC-SDB-041 — An interviewer sees only their own registrations
**Type:** Security · **Traces:** §3, FR-1.4, SD-14

**Steps**
1. As I1, load the view while I2 also has visits today.

**Expected result**
- Only I1's own registrations appear in any group.

### TC-SDB-042 — A direct request for another interviewer's visit is denied
**Type:** Security · **Traces:** **AC-10**, NFR-3.3, SD-14

**Steps**
1. As I1, request I2's visit by direct identifier.

**Expected result**
- Denied server-side; no candidate detail is returned.

### TC-SDB-043 — Interviewers never gain check-in, check-out or acknowledge actions
**Type:** Security · **Traces:** §3, BR-6, NFR-3.2

**Steps**
1. As I1, inspect their own rows for those actions, then submit each directly.

**Expected result**
- None is offered, and every direct request is refused server-side.

### TC-SDB-044 — Security and Admin see all of today's visits for all interviewers
**Type:** Positive · **Traces:** §3

**Steps**
1. As S1 and then A1, load the dashboard.

**Expected result**
- Visits from both I1 and I2 appear in all three groups.

### TC-SDB-045 — Scope filtering is applied server-side
**Type:** Security · **Traces:** NFR-3.2, NFR-3.3

**Steps**
1. As I1, request the dashboard data directly rather than through the interface.

**Expected result**
- The response contains only I1's own visits; filtering is not done by hiding UI.

---

## 10. Performance and gate usability

### TC-SDB-046 — Initial dashboard load completes in under 3 seconds
**Type:** Performance · **Traces:** NFR-2.1, SD-9

**Steps**
1. On an office network, time the dashboard from sign-in to fully rendered.

**Expected result**
- Under 3 seconds.

### TC-SDB-047 — The dashboard holds up at the stated daily volume
**Type:** Performance · **Traces:** NFR-2.5

**Steps**
1. Load the dashboard with 100 registrations for the day and 50 concurrent on-premises
   visitors, with 20 concurrent users.

**Expected result**
- The view remains usable and within the load and refresh bounds above.

### TC-SDB-048 — The dashboard is operable in portrait on a phone-sized viewport
**Type:** Positive · **Traces:** NFR-1.2, SD-13

**Steps**
1. Open the dashboard on a phone in portrait orientation.

**Expected result**
- All three groups, the row contents and the primary actions are usable, with primary
  actions reachable one-handed.

### TC-SDB-049 — The visual design is not fixed by this module
**Type:** Open · **Traces:** O-7

**Steps**
1. Review the amber and red treatments and the iconography.

**Expected result**
- Only the distinction and the non-colour-alone requirement are asserted.
- **Blocked on O-7** — palette, iconography and branding are undecided.

---

## Traceability

| Source | Covered by |
|---|---|
| AC-1 | TC-SDB-033 |
| AC-5 | TC-SDB-018 |
| AC-8 | TC-SDB-009, 020 |
| AC-10 | TC-SDB-042 |
| FR-2.1 | TC-SDB-001, 002, 003, 005, 007, 008 |
| FR-2.2 | TC-SDB-012, 013 |
| FR-2.3 | TC-SDB-006 |
| FR-2.4 | TC-SDB-009, 010, 020 |
| FR-2.5 | TC-SDB-028, 029, 030, 032 |
| FR-2.6 | TC-SDB-004, 033, 034 |
| FR-5.1 | TC-SDB-015 |
| FR-5.6 | TC-SDB-018, 019, 021 |
| FR-7.3 / FR-7.4 / BR-7 | TC-SDB-023, 024, 025, 026 |
| FR-3.8 / FR-4.4 / FR-6.6 | TC-SDB-037, 038, 039 |
| FR-10.2 / FR-10.5 | TC-SDB-014, 017 |
| §3 / NFR-3.2 / NFR-3.3 | TC-SDB-027, 041, 042, 043, 044, 045 |
| NFR-1.2 | TC-SDB-048 |
| NFR-2.1 | TC-SDB-046 |
| NFR-2.2 | TC-SDB-033, 034 |
| NFR-2.5 | TC-SDB-047 |
| NFR-4.4 | TC-SDB-022 |
| NFR-4.5 | TC-SDB-040 |
| NFR-5.2 | TC-SDB-016 |
| SD-1 … SD-14 | 001/006, 002, 008, 012, 009/020, 018/021, 028–030, 034, 046, 023/024, 026, 022, 048, 041/042 |
| O-1 / O-5 / O-7 (open) | TC-SDB-036, 007, 049 |
