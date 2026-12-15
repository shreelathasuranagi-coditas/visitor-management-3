# 02 — Interviewer home (Today & my candidates)

**Route:** `/` · **Roles:** Interviewer (own only), Admin (all) · **Source:** FR-1.4, FR-2.1 (own
scope), FR-5.4, §3

---

## Purpose

The interviewer's working view of **their own** candidates: who is coming today, who is inside
right now, and anything that needs their attention. It is a read-and-react surface — the only
write actions reachable from it are *register*, *edit/cancel while expected*, and *extend*.

An interviewer never sees another interviewer's candidate here, and the scope is a server-side
data boundary, not a filter (FR-1.4, NFR-3.3).

---

## Layout

```
┌───────────────────────────────────────────────────────────────────────┐
│ ▌Gatehouse  ·  Today                               [🔔 2]  [A. Mehta ▾]│
├────────────┬──────────────────────────────────────────────────────────┤
│ Today      │  Today · Mon 15 Dec                   [+ Register candidate]│
│ My cands.  │                                                           │
│ Register   │  ┌─ Needs your attention ─────────────────────────────┐   │
│ Visit log  │  │ ⏰ Priya Nair is 12 minutes overdue.                │   │
│            │  │    09:45 → 10:30 · Room 4B · 0 of 2 extensions used │   │
│            │  │    [+ Extend 15 min]   [View visit]                 │   │
│            │  └─────────────────────────────────────────────────────┘   │
│            │                                                           │
│            │  INSIDE NOW · 1                                           │
│            │  ▌◯ Priya Nair           [● Overdue]  09:45→10:30 +12m    │
│            │                                                           │
│            │  EXPECTED TODAY · 2                                       │
│            │  ▌◯ Rahul Verma          [○ Expected] 13:00→14:00         │
│            │  ▌◯ Sana Qureshi         [○ Expected] 15:30→16:15  [Edit] │
│            │                                                           │
│            │  COMPLETED TODAY · 1                                      │
│            │  ▌◯ D. Iyer              [✓ Checked out] 09:00→09:45 45m  │
│            └──────────────────────────────────────────────────────────┘
```

**Sections, in this order and no other:**

1. **Needs your attention** — only rendered when there is at least one unresolved `OVERDUE` or
   `FINAL_OVERSTAY` notification. It is the same content as the bell panel, surfaced inline so the
   interviewer cannot miss it while working.
2. **Inside now** — their candidates currently on premises.
3. **Expected today** — ascending scheduled start.
4. **Completed today** — checked out, cancelled, no-show.

Below `md` the rail becomes a bottom tab bar and the primary `Register candidate` action becomes a
sticky footer button.

---

## Row content and actions

Rows use the visitor row component (`components.md` C.1) with the interviewer variant: the
*Interviewer* line is dropped (it is always them) and replaced by the position applied for.

| Row state | Action slot |
|---|---|
| `EXPECTED` | `Edit` · overflow → `Reschedule`, `Cancel` (confirm) — FR-1.3 |
| `CHECKED_IN`, `EXTENDED` | none — the interviewer cannot check anyone out (BR-6) |
| `OVERDUE` | `+ Extend 15 min` while extensions remain (FR-6.1) |
| `OVERSTAY` | no action; the row carries "Security has been alerted" (FR-7.2) |
| Terminal states | empty |

**There is no check-in or check-out control anywhere on this screen**, in any state. BR-6 is
absolute and the interface must not imply otherwise.

---

## States

| State | Rendering |
|---|---|
| Loading | Row skeletons in each section |
| No candidates today | Empty state: "No candidates scheduled today." + `Register a candidate` |
| No attention items | The attention section is absent entirely — not an empty box |
| Checked-in candidate | Teal stripe, Inside badge, photo thumbnail now present |
| Overdue | Amber stripe + countdown `+12m overdue` + extension control |
| Extensions exhausted | `Extend` disabled with "No extensions remain (2 of 2 used). Security has been alerted." (FR-6.4) |
| After purge (historical view) | Not applicable here — this screen is today only |

---

## Behaviour

- The list updates without a manual reload, on the same contract as the gate dashboard: a change
  is visible within 30 seconds (FR-2.6, NFR-2.2). Scroll position and any open menu survive it.
- Extending from here is identical to extending from the bell: +15 minutes to the current
  effective end time, the prompting notification clears, the row turns violet `Extended`, and the
  countdown resets against the new effective end (FR-6.2, FR-6.5).
- An extension that fails server-side (cap reached, not your visit) surfaces as a danger inline
  alert and the row re-reads from the server. The client never assumes success.

---

## Admin variant

An Admin opening `/` sees the same structure across **all** interviewers, with the interviewer
name restored to each row and an interviewer filter in the section header. Admin may edit, cancel
and extend any visit (§3, FR-6.6).

---

## Requirement mapping

| Requirement | How |
|---|---|
| FR-1.4 | Own-only scope; interviewer column suppressed because it is always them |
| FR-1.3 | Edit / reschedule / cancel offered only on `EXPECTED` rows |
| FR-5.3, FR-5.4 | Attention section mirrors notification content; bell badge persists |
| FR-6.1–FR-6.4 | Extension control, counter pips, disabled state with explanation |
| FR-7.2 | Overstay rows state that security has been alerted and offer no action |
| BR-6 | No check-in/check-out affordance exists for this role |
| NFR-4.4 | Every row state is stripe + icon + word |
