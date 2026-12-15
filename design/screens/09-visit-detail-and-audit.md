# 09 — Visit detail drawer & audit timeline

**Surface:** right drawer on `/gate` and `/log` (bottom sheet below `md`) · **Roles:** all
(scoped); the **audit timeline is Admin only** · **Source:** FR-9.2, FR-9.3, FR-9.4, FR-9.6,
FR-10.5, BR-11

---

## Purpose

Everything known about one visit, in one place: the registered details, the gate photograph, the
timings, the extensions — and, for an Admin, the immutable sequence of everything that happened
to it (FR-9.6).

---

## Layout

```
┌─ Visit detail ──────────────────────────────── ✕ ┐
│  ◯ (photo)   Priya Nair          [⛔ Overstay]   │
│              Senior Engineer                      │
│                                                   │
│  ┌ Details ──────────── Timings ───────────────┐  │
│  │ ID proof   Aadhaar   Scheduled  09:45→10:30 │  │
│  │            ••••7412  Effective  11:00       │  │
│  │ Mobile     +91 98…21 Checked in 09:52       │  │
│  │ Email      priya.n@… Checked out  —         │  │
│  │ Location   Room 4B   On premises  1h 38m    │  │
│  │ Interviewr A. Mehta  Extensions   ● ● (2/2) │  │
│  └─────────────────────────────────────────────┘  │
│                                                   │
│  [ Check out ]            (Security / Admin)      │
│                                                   │
│  ── Audit trail ──────────────── Admin only ───   │
│  │                                                │
│  ●  Registered                                    │
│  │  A. Mehta · Interviewer      12 Dec 16:20      │
│  │  — → EXPECTED                                  │
│  ●  Checked in                                    │
│  │  R. Kumar · Security         15 Dec 09:52      │
│  │  EXPECTED → CHECKED_IN                         │
│  ⚙  Marked overdue                                │
│  │  System                      15 Dec 10:30      │
│  │  CHECKED_IN → OVERDUE                          │
│  ●  Extension granted (+15 min)                   │
│  │  A. Mehta · Interviewer      15 Dec 10:33      │
│  │  OVERDUE → EXTENDED                            │
│  ⚙  Marked overstay                               │
│  │  System                      15 Dec 11:00      │
│  │  EXTENDED → OVERSTAY                           │
│  ●  Overstay acknowledged                         │
│  │  R. Kumar · Security         15 Dec 11:04      │
│  │  OVERSTAY → OVERSTAY (no state change)         │
│  │                                                │
│  🔒 Audit records cannot be edited or deleted by  │
│     any role, including Admin.                    │
└───────────────────────────────────────────────────┘
```

---

## Detail section

Two columns at `md`+, one below. Values are 16px primary text over 13px secondary labels.

| Shown to | Fields |
|---|---|
| All permitted roles | Name, position, state, location, interviewer, scheduled start → expected end, effective end time, actual check-in / check-out, extensions used, total time on premises |
| Security / Admin at the gate | Plus the ID proof type + last 4, for verification |
| Admin | Plus visit ID (mono, selectable) and the audit section |

**Contact details** (mobile, email) are shown to the registering interviewer and Admin. Full ID
numbers appear nowhere, because none exist (BR-9).

**Photo** is served access-controlled and never from a public or guessable URL (FR-10.5). Tapping
it opens a larger view in place; there is no download control.

---

## Actions in the drawer

The drawer offers exactly what the state and role permit — the same rules as the dashboard row:

| Role | Actions |
|---|---|
| Security | `Check in` (if `EXPECTED` and inside the window), `Check out` (on-premises states), `Acknowledge` (if `OVERSTAY`) |
| Interviewer (own visit) | `Edit` / `Cancel` while `EXPECTED`; `Extend` while `OVERDUE` with extensions remaining |
| Admin | All of the above |

Terminal states show no actions at all.

---

## Audit timeline (FR-9.3, FR-9.6) — Admin only

A vertical ledger, oldest first, one node per event. Each node carries: event name in plain
words · actor and their role · server timestamp (mono) · before → after state as two small badges.

**The audited events are exactly those listed in FR-9.3** and no others:

| Event | Node | Actor |
|---|---|---|
| Registration created | ● | the interviewer or admin |
| Registration edited | ● | with before/after values in the detail line |
| Registration cancelled | ● | |
| Checked in | ● | security user; the consent confirmation is captured as part of this record (FR-10.3) |
| Extension granted | ● | interviewer or admin, with "+15 min" |
| Marked overdue | ⚙ | System |
| Marked overstay | ⚙ | System |
| Overstay acknowledged | ● | security user; no state change, shown explicitly |
| Checked out | ● | security user; for an overstay, "escalation resolved" |
| Marked no-show | ⚙ | System |
| Record purged | ⚙ | System, or the Admin who requested an early purge (FR-10.7) |

**Immutability is expressed in the design, not only in the data layer:** this component has no
edit control, no delete control, no overflow menu, and carries a permanent lock-icon footnote
(FR-9.4, BR-11).

System-initiated nodes use a cog glyph and the actor "System", because no human acted — a
distinction that matters when the trail is read as evidence.

**Timeline states**

| State | Rendering |
|---|---|
| Loading | Three skeleton nodes |
| Non-Admin | The section does not render, and the server refuses the request |
| Purged visit | The trail remains complete, including the `record purged` node; candidate identifiers inside event details are gone |

---

## Responsive

- Drawer is 480px at `lg`+, full-height; below `md` it is a bottom sheet at 92vh with a drag
  handle.
- The timeline keeps its single-column rhythm at every width — it is a ledger, and a ledger reads
  top to bottom.

---

## Accessibility

- `role="dialog"`, focus-trapped, labelled by the candidate name (or "Purged visit" when
  anonymised). Escape closes and returns focus to the originating row.
- The timeline is an ordered list; each node is a list item whose accessible name reads
  "Checked in, by R. Kumar, Security, 15 December 09:52, Expected to Inside".
- State badges inside nodes carry their text label, never colour alone.

---

## Requirement mapping

| Requirement | How |
|---|---|
| FR-9.2 | The full per-visit field set, including total time on premises |
| FR-9.3 | One node per audited event with type, server timestamp, actor, actor role, before/after state |
| FR-9.4, BR-11 | No edit/delete affordance exists; immutability stated in the UI |
| FR-9.6 | Admin opens the full audit trail for a selected visit from here |
| FR-10.5 | Photo served access-controlled, no download, no public URL |
| FR-10.2 | Purged visits keep a complete trail with identifiers removed |
| NFR-3.3, AC-10 | Drawer URLs are re-authorised server-side on every open |
