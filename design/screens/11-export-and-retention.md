# 11 — CSV export & data retention

**Routes:** export action on `/log`; retention at `/admin/retention` · **Roles:** Admin only ·
**Source:** FR-9.5, FR-10.1, FR-10.2, FR-10.6, FR-10.7, AC-12, AC-13, BR-10

---

## Part A — CSV export

### Where it lives

A single `Export CSV` button in the visit log header, visible only to Admin. Security can read the
whole log but cannot export it (§3), so the control does not render for them — and the server
refuses the request regardless (NFR-3.2).

### The confirmation panel

Because the export scope **is** the active filter set (export spec §4.1), the button opens a short
panel that states the scope before producing anything:

```
┌─ Export visit log ───────────────────────────┐
│  You're exporting 38 visits                   │
│                                               │
│  Date range   01 Dec – 15 Dec                 │
│  State        Checked out                     │
│  Interviewer  A. Mehta                        │
│  Search       —                               │
│                                               │
│  The file contains visit and timing data.     │
│  It does not include photographs or ID proof  │
│  digits.                                      │
│                                               │
│  4 of these visits are older than 90 days and │
│  export with candidate columns blank.         │
│                                               │
│            [ Cancel ]  [ Download CSV ]       │
└───────────────────────────────────────────────┘
```

This panel is the design's answer to AC-12: the exclusions are stated at the moment of export, not
buried in documentation, and the purge boundary is explained before someone opens the file and
wonders why rows are blank.

### Columns

Included (export spec §5.1): visit ID · candidate name *(blank if purged)* · interview date ·
scheduled start · scheduled end · effective end · location · position *(blank if purged)* ·
interviewer · actual check-in · actual check-out · extensions used · final state · total time on
premises.

Excluded, absolutely (export spec §5.2): **photographs in any form** — no bytes, no reference, no
URL, no thumbnail — and **ID proof digits**. Full ID numbers do not exist to exclude (BR-9).

### States

| State | Rendering |
|---|---|
| Generating | Button spinner, panel inert |
| No results | Panel still allows export; the file has headers and no rows (export spec §4.1) |
| Refused | Danger message inside the panel |

Two things this design records as **open and not decided here**, following the export spec: whether
an export is itself an audited event (absent from FR-9.3's list), and whether candidate contact
details belong in the file. The panel copy therefore makes no claim either way.

---

## Part B — Data retention

### The retention screen

A quiet, informational Admin page. It is not a control panel for the policy — the 90-day rule is
fixed by BR-10 and is not configurable in v1 — so the screen explains, reports, and offers exactly
one action.

```
┌───────────────────────────────────────────────────────────────┐
│  Data retention                                               │
│                                                               │
│  ┌─────────────────────────────────────────────────────────┐  │
│  │ 🛡  Candidate photographs and personal details are       │  │
│  │    permanently purged 90 days after the visit date.      │  │
│  │    An anonymised visit record is kept indefinitely:      │  │
│  │    date, times, extensions, final state, interviewer     │  │
│  │    and location. Every purge is written to the audit     │  │
│  │    trail.                                                │  │
│  └─────────────────────────────────────────────────────────┘  │
│                                                               │
│   Purged to date        Next scheduled purge                  │
│   1,284 visits          Tonight, after end of day             │
│                                                               │
│  ── Early purge on request ──────────────────────────────     │
│  For a data-deletion request, purge one candidate's data      │
│  ahead of the 90-day schedule.                                │
│  [🔍 Find a visit by candidate name or mobile ]               │
│                                                               │
│   ◯ Priya Nair · 15 Dec · Room 4B · Checked out  [ Purge… ]   │
└───────────────────────────────────────────────────────────────┘
```

What is purged (FR-10.1): candidate name, mobile, email, ID proof type and digits, and the
photograph. What is retained indefinitely (FR-10.2): visit ID, date, scheduled and actual times,
extensions used, final state, interviewer, location.

### Early purge confirmation (FR-10.7)

The most destructive action in the product, and the only one that destroys data ahead of schedule.
It is gated harder than check-out:

```
┌──────────────────────────────────────────────┐
│ ⚠ Purge candidate data for Priya Nair?       │
│                                              │
│ This permanently deletes their name, contact │
│ details, ID digits and photograph. It cannot │
│ be undone.                                   │
│                                              │
│ The visit's dates, times, extensions, state, │
│ interviewer and location are kept, and the   │
│ purge is written to the audit trail.         │
│                                              │
│ Type the candidate's name to confirm:        │
│ [ ____________________ ]                     │
│                                              │
│        [ Cancel ]   [ Purge data ]           │
└──────────────────────────────────────────────┘
```

The typed-name step is deliberate friction, proportionate to an irreversible deletion
(NFR-4.5 taken to its logical end). The confirm button stays disabled until the name matches.

On success: a toast, the row re-renders in its anonymised form everywhere it appears, and a
`record purged` node joins the audit trail with the acting Admin as actor (FR-10.6).

### How purged data looks elsewhere

One consistent treatment across the whole product (see `08-visit-log.md` and
`09-visit-detail-and-audit.md`):

| Element | Purged rendering |
|---|---|
| Name | italic, tertiary — *"Candidate data purged"* |
| Photo | eraser glyph on `--surface-sunken`, tooltip "Purged after 90 days" |
| Mobile / email / ID | the field is absent, not blank-with-a-label |
| Timings, state, extensions, interviewer, location | unchanged |
| Audit trail | complete, ending with `record purged` |

It reads as a policy working, not as data missing (AC-13).

---

## Accessibility

- The export panel is a labelled dialog; the scope list is a definition list, so a screen reader
  announces each filter and its value.
- The typed-name confirmation input has a visible label and an `aria-describedby` tied to the
  consequence paragraph; mismatch is announced politely, not as an error alert on every keystroke.
- Counts are `aria-live="polite"`.

---

## Requirement mapping

| Requirement | How |
|---|---|
| FR-9.5, AC-12 | Admin-only export of exactly the active filter set, with photographs and ID digits excluded and stated |
| FR-10.1, BR-10 | The 90-day rule explained and not configurable |
| FR-10.2, AC-13 | Anonymised records retained and rendered deliberately everywhere |
| FR-10.6 | Purges written to the audit trail, visible in the timeline |
| FR-10.7 | Admin early purge with proportionate, typed confirmation |
| §3 | Export and retention absent for Interviewer and Security, and refused server-side |
| Export spec §3, §5.1 | Open questions (audited export, contact columns) left open, not silently decided |
