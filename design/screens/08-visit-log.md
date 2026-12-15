# 08 — Visit log

**Route:** `/log` · **Roles:** Interviewer (own only), Security (all), Admin (all + export) ·
**Source:** FR-9.1, FR-9.2, FR-10.2, NFR-5.2, AC-10

---

## Purpose

The historical record across dates — the counterpart to the gate dashboard's "today". It carries
a hard success criterion: **security must be able to answer "who was in the building on <date>"
in under a minute** (§1.3). That shapes the whole screen: the date filter is the first thing you
touch, and the result is a list you can read without further work.

---

## Layout

```
┌───────────────────────────────────────────────────────────────────────┐
│  Visit log                                      [⬇ Export CSV]  Admin │
│                                                                       │
│ ┌───────────────────────────────────────────────────────────────────┐ │
│ │ [ 01 Dec – 15 Dec ▾ ] [ State ▾ ] [ Interviewer ▾ ]  [🔍 name/mobile]│
│ │ Active: ×01–15 Dec  ×Checked out  ×A. Mehta          Clear all    │ │
│ └───────────────────────────────────────────────────────────────────┘ │
│  38 visits                                                            │
│                                                                       │
│ ┌──────┬────────────┬──────────┬───────┬───────┬────┬──────────┬────┐ │
│ │ PHOTO│ CANDIDATE  │INTERVIEWR│SCHED. │ACTUAL │EXT.│  STATE   │TIME│ │
│ ├──────┼────────────┼──────────┼───────┼───────┼────┼──────────┼────┤ │
│ │  ◯   │ Priya Nair │ A. Mehta │09:45  │09:52  │ 1  │✓Checked  │1h12│ │
│ │      │            │          │→10:30 │→11:04 │    │  out     │    │ │
│ ├──────┼────────────┼──────────┼───────┼───────┼────┼──────────┼────┤ │
│ │  ⌫   │ Candidate  │ S. Rao   │10:00  │10:03  │ 0  │✓Checked  │ 55m│ │
│ │      │ data purged│          │→11:00 │→10:58 │    │  out     │    │ │
│ ├──────┼────────────┼──────────┼───────┼───────┼────┼──────────┼────┤ │
│ │  ◯   │ Meera Rao  │ A. Mehta │15:30  │  —    │ 0  │⊘ No show │ —  │ │
│ └──────┴────────────┴──────────┴───────┴───────┴────┴──────────┴────┘ │
└───────────────────────────────────────────────────────────────────────┘
```

---

## Columns (FR-9.2)

| Column | Notes |
|---|---|
| Photo | Access-controlled; absent before check-in and after purge (FR-10.5) |
| Candidate name | Absent for purged records |
| Interviewer | Retained indefinitely, including after purge |
| Scheduled start → scheduled end | The end time computed at registration |
| Actual check-in → check-out | Em-dash where the visit never arrived or is still inside |
| Extensions used | `0`, `1` or `2`, rendered as pips with the number |
| Final state | State badge: icon + word |
| Total time on premises | Derived from the two actual times; **empty, never zero**, where either is missing (visit-log §4.3) |

All times are local site time, mono, tabular (NFR-5.2).

---

## Filters and search (FR-9.1)

| Filter | Control | Behaviour |
|---|---|---|
| Date range | Range picker with presets — Today, Yesterday, Last 7 days, This month, Custom | Inclusive of both bounds; filters on interview date, not creation time |
| State | Multi-select checklist of the eight states, each with its badge | Conjunctive with the rest |
| Interviewer | Searchable select | **For an Interviewer user this control is fixed to themselves and cannot be widened** (FR-9.1, NFR-3.3) |
| Search | Name or mobile number | Composes with the filters rather than replacing them |

Applied filters appear as removable chips with a `Clear all`. The chip row is always visible,
because for an Admin this exact set is the export scope (export spec §4.1) — what you see is what
you will get in the file.

**Purged records cannot be matched by search** (no name, no mobile), but remain reachable by date,
state and interviewer filters. The empty-result copy says so when a search returns nothing on a
range that contains purged rows.

---

## Anonymised rows (FR-10.2)

A purged visit renders deliberately, not brokenly:

- Name cell: italic `--text-tertiary` — *"Candidate data purged"*
- Photo cell: eraser glyph on `--surface-sunken`, tooltip "Purged after 90 days"
- Every timing, extension, state, interviewer and location cell is intact
- A small info icon in the row links to the one-line explanation

This is a positive state: the retention policy worked. The design must not make it look like
missing data (visit-log §4.5).

---

## States

| State | Rendering |
|---|---|
| Loading | Table skeleton with the real column structure |
| No results | "No visits match these filters." + `Clear filters` |
| Interviewer scope | The interviewer filter renders as a fixed, disabled chip reading "A. Mehta (you)" with a caption: "You can only see candidates you registered." |
| Still inside | Check-out and total-time cells are em-dashes; state badge shows the live on-premises state |
| Row selected | Opens the visit detail drawer (screen 09) |

---

## Read-only guarantee

Nothing in this view writes. There is no edit, no delete, no state override, no overflow menu with
destructive items — for any role (visit-log §6, VL-13). The only actions are *open detail*,
*export* (Admin) and *open audit* (Admin).

---

## Responsive

- Below `md` the table becomes a list of cards: name and state badge on the first line, scheduled
  and actual times as label-value pairs beneath, extensions and total time in a footer row.
- The filter bar collapses to a single `Filters (3)` button opening a bottom sheet.
- At `md`+ the table scrolls inside its own container with an edge shadow; the page itself never
  scrolls horizontally.

---

## Accessibility

- A real `<table>` with `<caption>` naming the active filter set, and `<th scope="col">` headers.
- Result count is `aria-live="polite"` and announced after filter changes.
- Sort controls (where offered) expose `aria-sort`.
- Em-dash cells carry a visually hidden "not applicable"; purged cells carry "purged after 90 days".

---

## Requirement mapping

| Requirement | How |
|---|---|
| FR-9.1 | Date range, state, interviewer filters + name/mobile search; own-only scope for Interviewer |
| FR-9.2 | Exactly the ten stated columns, with derived total time |
| FR-10.2 | Anonymised rows retain timing and state, present as purged rather than empty |
| FR-10.5 | Photos access-controlled, never a public URL |
| NFR-5.2 | UTC at rest, local site time displayed |
| NFR-3.3, AC-10 | The interviewer filter cannot widen the scope; direct requests are refused server-side |
| §1.3 | Date-first filtering answers "who was in the building on <date>" in one interaction |
| O-5 | Date-boundary copy uses the configured end-of-day label, never a hard-coded time |
