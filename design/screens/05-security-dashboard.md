# 05 — Security gate dashboard

**Route:** `/gate` · **Roles:** Security (all), Admin (all), Interviewer (own only) ·
**Source:** FR-2.1–FR-2.6, FR-5.6, FR-7.3, FR-7.4, NFR-1.2, NFR-2.1, NFR-2.2, NFR-4.4

---

## Purpose

The operational heart of the product. One question above all: **who is in the building right
now.** Everything else on the screen is subordinate to that.

This is the screen most likely to be read on a phone held in one hand at a doorway, and the screen
most likely to be left open on a monitor for eight hours. Both have to work.

---

## Layout

```
┌───────────────────────────────────────────────────────────────────────┐
│ ▌Gatehouse · Today at the gate      Mon 15 Dec   [🔍 Search]  [You ▾] │ sticky
├───────────────────────────────────────────────────────────────────────┤
│   ┌──────────┐  ┌──────────┐  ┌──────────────┐                        │
│   │  INSIDE  │  │ EXPECTED │  │  OVERSTAYS   │                        │
│   │    7     │  │    12    │  │      1   ⛔   │  ← red only when > 0   │
│   └──────────┘  └──────────┘  └──────────────┘                        │
│                                                                       │
│  ┌─ ⛔ 1 visitor has overstayed ───────────────────────────────────┐  │
│  │ Check them out to clear this alert. Acknowledging does not.      │  │
│  │                                            [ Acknowledge ]       │  │
│  └──────────────────────────────────────────────────────────────────┘  │
│                                                                       │
│  INSIDE · 7                        who is in the building right now   │
│  ▌◯ Rahul Verma      [⛔ Overstay] 13:00→14:30  +31m   [Check out]    │ ← pinned
│  ▌◯ Priya Nair       [⏰ Overdue]  09:45→10:30  +12m   [Check out]    │
│  ▌◯ Sana Qureshi     [⏱ Extended] 11:00→12:15  18m left[Check out]    │
│  ▌◯ Dev Iyer         [✓ Inside]   14:00→15:00  52m left[Check out]    │
│                                                                       │
│  EXPECTED · 12                                     by start time ▾    │
│  ▌◯ Meera Rao        [○ Expected] 15:30→16:15         [Check in]      │
│  ▌◯ Arjun Das        [○ Expected] 16:00→17:00    Opens 15:00  (muted) │
│                                                                       │
│  COMPLETED · 4                                          [collapse ▾]  │
│  ▌◯ Kiran S.         [✓ Checked out] 09:00→09:45 · 42m on premises    │
└───────────────────────────────────────────────────────────────────────┘
```

**Ordering is a requirement, not a preference:**

- **Inside first, never collapsed** (FR-2.3).
- Within Inside: `OVERSTAY` pinned at the very top (FR-2.4), then `OVERDUE` and `EXTENDED` by
  descending overdue time, then `CHECKED_IN` by ascending effective end time — so the next visit
  about to run over sits nearest the top (security-dashboard §4.2).
- **Expected** by ascending scheduled start (FR-2.1).
- **Completed** most recently completed first (a design default; the requirement mandates none).

---

## Group → state mapping (FR-2.1)

| Group | States |
|---|---|
| Expected | `EXPECTED` |
| Inside | `CHECKED_IN`, `OVERDUE`, `EXTENDED`, `OVERSTAY` |
| Completed | `CHECKED_OUT`, `CANCELLED`, `NO_SHOW` |

A visit is in exactly one group, derived from state. The dashboard stores no grouping of its own.

---

## Row content (FR-2.2)

Candidate name · photo thumbnail once captured · interviewer · location · scheduled start ·
expected end · state badge · time remaining or time overdue.

Thumbnail is absent for `EXPECTED` (initials) and for purged records (eraser glyph). Photos are
served access-controlled; no public URL (FR-10.5).

---

## Alert treatment

| Level | Colour | Non-colour signals |
|---|---|---|
| `OVERDUE` | amber | clock-alert icon, the word "Overdue", amber left stripe, `+12m overdue` in mono |
| `OVERSTAY` | red | octagon icon, the word "Overstay", red stripe **and** tinted row surface, **pinned to the top**, plus the banner above the group |

Position and the banner are themselves non-colour signals: an overstay is identifiable with colour
fully removed (NFR-4.4, SD-12).

### The overstay banner

Rendered above the Inside group whenever one or more visits are in `OVERSTAY`. It carries:

- the count and the instruction ("Check them out to clear this alert");
- one action, `Acknowledge`, which records who is acting on it (FR-7.4);
- **no dismiss, no snooze, no close control** — the design does not imply one exists (BR-7).

After acknowledgement the banner remains, the row stays pinned and red, and the banner gains
"Acknowledged by R. Kumar at 11:04". Only check-out clears it (FR-7.3, FR-4.5).

An attention pulse runs on arrival for at most three cycles, then stops. Under
`prefers-reduced-motion` it is replaced by a heavier static border.

---

## Actions per row

| State | Action |
|---|---|
| `EXPECTED`, inside the grace window | `Check in` (primary) |
| `EXPECTED`, before the window opens | Disabled, with the reason in place of the button: "Opens 15:00" (FR-3.7, AC-4) |
| `EXPECTED`, after end of day | Disabled: "Check-in closed for this date" — the end-of-day boundary is configured (O-5) |
| `CHECKED_IN` / `OVERDUE` / `EXTENDED` / `OVERSTAY` | `Check out` (FR-4.4) |
| Terminal | nothing |

Security sees **no extend control in any state** (FR-6.6, BR-5).

---

## Search (FR-2.5)

Sticky in the header. Searches today's visitors by candidate name or mobile number, narrowing the
three groups in place rather than flattening them, so pinning and grouping stay meaningful. A live
region announces the result count. Mobile number is searchable but is not a displayed row field.

Historical search belongs to the visit log; the dashboard carries a single link, "Looking for
another date? Open the visit log."

---

## Automatic refresh (FR-2.6, NFR-2.2)

The observable contract is all this design fixes: **any change is visible within 30 seconds with
no manual reload**, and a registration created for today appears in Expected within 30 seconds
(AC-1). The transport is an open implementation choice (O-1) and is deliberately unspecified here.

Refresh must preserve: scroll position, in-progress search text, open overlays and menus, and the
pinned ordering. A row that changed state washes once in its new state colour for 1.2s. Focus is
never moved. A row the guard is interacting with is never reordered out from under them until the
interaction ends.

---

## States

| State | Rendering |
|---|---|
| Loading | Row skeletons in the three groups; the stat strip shows `—` |
| Nothing today | "Nothing scheduled today. Registrations made by interviewers appear here automatically." |
| No overstays | Banner absent, Overstays tile neutral with `0` |
| Connection lost | Page-level banner: "Can't reach the system. Use the paper register at the gate." Existing data stays on screen (NFR-4.1, NFR-4.2) |
| Interviewer viewing | Same layout, own visits only, no check-in / check-out / acknowledge controls |

---

## Responsive (NFR-1.2)

| Breakpoint | Layout |
|---|---|
| < 480px | One column; stat strip becomes a 3-up compact row; rows stack to two lines; the group jump becomes a segmented control with live counts; action buttons are 56px and right-aligned in the thumb zone |
| 480–1023px | One column, wider rows |
| ≥ 1024px | Content capped at 1216px; Inside full width, Expected and Completed may sit side by side |

The sticky header holds only what a guard needs mid-shift: date, search, and the overstay count.

---

## Requirement mapping

| Requirement | How |
|---|---|
| FR-2.1 | Three groups, today only, derived from state |
| FR-2.2 | Row fields exactly as specified |
| FR-2.3 | Inside first, never collapsed, with the live "in the building right now" count |
| FR-2.4 | Overstay pinned, red, labelled, with elapsed overdue duration |
| FR-2.5 | Name / mobile search narrowing the groups in place |
| FR-2.6, NFR-2.2 | 30-second visibility contract; no manual reload; state preserved across refresh |
| FR-5.6 | Overdue amber, distinct from overstay red |
| FR-7.3, FR-7.4, BR-7 | Persistent banner, acknowledge-without-clearing, no dismiss affordance |
| NFR-1.2 | Portrait, one-handed, 56px targets at gate density |
| NFR-2.1 | Skeletons + capped payload to hold the 3-second budget |
| NFR-4.4 | Icon + word + stripe + position on every state |
