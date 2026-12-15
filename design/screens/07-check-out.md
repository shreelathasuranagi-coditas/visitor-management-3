# 07 — Check-out

**Surface:** confirmation overlay on `/gate` (and on the visit detail drawer) · **Roles:**
Security, Admin · **Source:** FR-4.1–FR-4.5, BR-6, BR-7, NFR-4.5, AC-9

---

## Purpose

The system learns that a visitor has left only when a guard says so (D-1). Check-out is terminal
and irreversible, and it is the **only** thing that closes an overstay escalation (BR-7). Those
two facts drive the whole design of this interaction: it must be fast enough to do at a doorway,
and hard enough to do by accident that a mis-tap cannot close someone out.

---

## Entry points

1. The `Check out` button on any Inside row of the gate dashboard (FR-4.1).
2. The same action inside the visit detail drawer.

Offered only from `CHECKED_IN`, `OVERDUE`, `EXTENDED` and `OVERSTAY` (FR-4.4). No other row has
the control, and a direct request from any other state is refused server-side (check-out spec §4).

---

## The confirmation

```
┌──────────────────────────────────────────────┐
│  Check out Priya Nair?                       │
│                                              │
│  ◯  Priya Nair                               │
│     Senior Engineer · Room 4B                │
│     Interviewer A. Mehta                     │
│     In since 09:52 · 1h 12m on premises      │
│                                              │
│  This can't be undone. If they come back,    │
│  they'll need a new registration.            │
│                                              │
│          [ Cancel ]   [ Check out ]          │
└──────────────────────────────────────────────┘
```

- **The candidate is named in the title and shown with their photo**, because FR-4.2 exists
  precisely so that a mis-tap on a neighbouring row is visible before it is committed.
- The confirm button is `danger`; focus starts on `Cancel`.
- Dismissing leaves the visit untouched.
- On a phone this is a bottom sheet with 56px actions, the destructive action on the right, with
  spacing between the two so a thumb cannot hit both.

### Overstay variant

When the visit is in `OVERSTAY` the dialog gains a red header strip and one extra line:

> Checking out clears the overstay alert on the dashboard.

That is the only place the system tells the guard how to clear an alert, and it is true: nothing
else does (BR-7, FR-4.5).

---

## After confirming (FR-4.3)

One atomic result: `actual_check_out_time` from server time, the acting guard recorded, state
`CHECKED_OUT`.

Visible consequences, all within the refresh contract:

| Where | What happens |
|---|---|
| Inside group | The row leaves |
| Completed group | The row appears, with total time on premises |
| Overstay banner | If this was the last overstay, the banner and the red stat tile clear (FR-4.5, AC-9) |
| Interviewer's bell | Any outstanding notification for the visit clears, including a `FINAL_OVERSTAY` (FR-5.4) |
| Audit trail | A `checked out` event joins the sequence; for an overstay, the escalation is recorded as resolved |

Toast: "Priya Nair checked out at 11:04 · 1h 12m on premises."

---

## States

| State | Rendering |
|---|---|
| Submitting | Confirm button spinner; dialog inert; no double submission |
| Already checked out (raced by another guard) | Dialog closes and an info toast explains: "Priya Nair was already checked out at 11:03 by R. Kumar." The list re-reads |
| Refused (wrong state, wrong role) | Danger inline message inside the dialog; nothing changes |
| Offline | The dialog refuses to submit and shows the fallback line: "Can't reach the system. Use the paper register." (NFR-4.1, NFR-4.2) |

---

## What this screen deliberately does not offer

- **No undo.** `CHECKED_OUT` is terminal (§4.2); a toast with an undo button would be a lie.
- **No bulk check-out.** Each departure is an individual, confirmed act; a bulk control would
  defeat FR-4.2 entirely.
- **No "mark as left" shortcut** on the row itself without confirmation.
- **No re-open control** anywhere, for any role. A returning candidate needs a new registration.

---

## Accessibility

- `role="alertdialog"`, labelled by the title, described by the consequence sentence.
- Focus is trapped, starts on `Cancel`, and returns to the originating row on close.
- Escape cancels. Enter does **not** confirm — the destructive action requires a deliberate
  activation of its own control.
- The result toast is `aria-live="polite"`; the cleared overstay banner is announced.

---

## Requirement mapping

| Requirement | How |
|---|---|
| FR-4.1 | Initiated from the Inside list |
| FR-4.2, NFR-4.5 | Named confirmation, danger styling, focus on Cancel, no Enter-to-confirm |
| FR-4.3 | Server time, acting guard, terminal state |
| FR-4.4 | Offered from all four on-premises states, including `OVERSTAY` |
| FR-4.5, AC-9 | Red alert clears, escalation closed, sequence visible in the audit trail |
| BR-6 | Interviewers have no control and are refused server-side |
| BR-7 | The dialog is the only place that names check-out as the way to clear an alert |
| §4.2 | No undo, no re-open, terminal state respected in the interface |
