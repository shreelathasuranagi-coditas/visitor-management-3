# 04 — Notifications & time extension

**Surface:** bell + panel overlay, available on every authenticated route for Interviewer and
Admin · **Source:** FR-5.2–FR-5.5, FR-6.1–FR-6.7, FR-7.2, D-4

---

## Purpose

The interviewer's only alert channel. In-app, and nothing else (FR-5.5, D-4) — so the bell has to
carry the full weight of telling someone their candidate is still in the building past time, and
of offering the one remedy available: fifteen more minutes, twice.

---

## The bell

In the app header, left of the user menu, on every route.

| State | Rendering |
|---|---|
| No unread | Outline bell, `--text-secondary` |
| Unread | Filled bell + count badge in `--accent-base` |
| Unread includes an overstay | Badge switches to `--state-overstay-accent` and the bell gains the octagon overlay |

The count persists across logout and re-login because it lives server-side against the user, not
in the session (FR-5.4). It is `aria-live="polite"`: "2 unread alerts".

---

## Panel

Popover anchored to the bell at `md`+, bottom sheet below. Max height 70vh, scrollable, newest
first.

```
┌─ Alerts ──────────────────────────── [Mark all read]┐
│                                                      │
│ ⏰  Priya Nair is 12 minutes overdue                  │
│     09:45 → 10:30 · Room 4B                          │
│     Extensions used: ● ○ ○  (0 of 2)                 │
│     [ + Extend 15 min ]   [ View visit ]      11:42  │
│ ────────────────────────────────────────────────────│
│ ⛔  No extensions remain for Rahul Verma              │
│     13:00 → 14:30 · Room 2A · 2 of 2 used            │
│     Security has been alerted.                       │
│     [ View visit ]                             14:31 │
│                                                      │
└──────────────────────────────────────────────────────┘
```

**Exactly two notification types exist** (notifications spec §6):

| Type | Icon | Tone | Actions |
|---|---|---|---|
| `OVERDUE` | clock-alert, amber | warning | `+ Extend 15 min` (if any remain) · `View visit` |
| `FINAL_OVERSTAY` | alert-octagon, red | danger | `View visit` only |

Content is fixed by FR-5.3: candidate name, scheduled start and expected end, how long overdue,
extensions used so far, and the available actions. Times are local site time.

**Empty state:** "No alerts. Your candidates are on schedule."

---

## The extension control

```
[ + Extend 15 min ]
  ● ● ○   2 of 2 used        ← pips: filled = used
```

| Condition | Rendering |
|---|---|
| 0 or 1 used, visit `OVERDUE` | Button enabled. Pips show usage |
| 2 used | Button disabled + caption "No extensions remain (2 of 2 used)." (FR-6.4) |
| Visit `OVERSTAY` | Button **removed**, replaced by "No extensions remain. Security has been alerted." (FR-7.2) — the action is permanently gone, not temporarily unavailable |
| Acting user is Security | The control does not exist on their surfaces at all (BR-5, FR-6.6) |

**There is no duration input.** FR-6.2 fixes the increment at 15 minutes, so the design offers no
number field, no stepper, and no "custom" option anywhere.

### What a successful extension looks like

1. The button enters its loading state.
2. On success the notification is marked read and leaves the panel (FR-6.5); the badge count drops.
3. A toast confirms: "Priya Nair extended to 10:45."
4. Anywhere the visit is visible, the badge becomes violet `Extended` and the countdown resets
   against the new effective end time — the visible proof that exactly 15 minutes landed (AC-6).
5. If the new effective end time also passes, a fresh `OVERDUE` notification arrives and the cycle
   repeats, at most twice (§4.2).

### Failure

If the server refuses (cap reached, not the registering interviewer, state no longer `OVERDUE`),
the panel shows a danger inline message and re-reads the visit. The cap is enforced server-side
(NFR-3.5), so the interface treats its own enabled/disabled state as a hint, never as the rule.

---

## Clearing rules

A notification clears when, and only when (notifications spec §4):

- the interviewer grants an extension from it (FR-6.5), or
- the visit is checked out (FR-4.3) — including a `FINAL_OVERSTAY`.

`Mark all read` is offered for housekeeping; the design must make clear that reading changes
nothing operational. The panel footer carries the standing line:
**"Reading an alert doesn't clear the security alert. Only check-out does."** (BR-7, FR-7.3)

No notification is ever produced for a no-show (FR-8.2) — the panel must not invent one.

---

## Responsive & accessibility

- Bottom sheet below `md`, with a drag handle and 56px actions.
- The panel is a focus-trapped `role="dialog"` labelled "Alerts"; Escape closes and returns focus
  to the bell.
- Each item is an article with a heading; actions are real buttons in tab order.
- A newly arriving `FINAL_OVERSTAY` is announced `assertive`; an `OVERDUE` is `polite`. Neither
  steals focus.
- Pips carry a text equivalent ("2 of 2 used") — never shape alone (NFR-4.4).

---

## Requirement mapping

| Requirement | How |
|---|---|
| FR-5.2 | Overdue raises an item addressed to the registering interviewer |
| FR-5.3 | Item content is exactly the five stated elements plus actions |
| FR-5.4 | Badge + persistence across sessions; clears only on action or check-out |
| FR-5.5, D-4 | In-app only — no email/SMS/chat surface anywhere in this design |
| FR-6.1–FR-6.4 | Extend lives on the notification; fixed 15 min; cap of 2 with an explanation |
| FR-6.6, BR-5 | Control absent for Security; present for the registering interviewer and Admin |
| FR-7.2 | Final notification states no extensions remain and security is alerted; no action |
| FR-8.2 | No-show produces nothing here |
| BR-7 | Standing footer line: only check-out clears the security alert |
