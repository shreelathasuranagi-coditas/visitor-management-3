# Gatehouse — Component Inventory

Every component the product needs, and nothing it does not. Each entry gives anatomy, states,
behaviour and accessibility obligations. Components consume semantic tokens from `tokens.css`
only — no raw colour values anywhere.

Components are grouped: **Foundations → Controls → Data display → Visit-specific → Feedback →
Shell**. The visit-specific group is where this product's actual design lives.

---

## A. Foundations

### A.1 Button

| Variant | Use | Light styling |
|---|---|---|
| `primary` | The one main action on a screen | `--accent-base` fill, `--accent-on-accent` text |
| `secondary` | Alternate action | `--surface-raised` fill, `--border-strong` border |
| `ghost` | Tertiary, toolbars, row actions | transparent, text `--text-secondary` |
| `danger` | Irreversible: check out, cancel, purge | `--feedback-danger-base` fill, `--feedback-danger-on` label (white in light, ink in dark — white fails AA on the dark fill) |
| `link` | Inline navigation inside prose | `--text-link`, underline on hover |

Sizes `sm / md / lg` map to `--control-height-*`. At gate density `lg` is 56px and spans the
container width.

**States:** rest, hover (−1 step on the ramp), active (−2 steps, no transform), focus-visible
(2px ring, 2px offset), disabled (`--text-disabled`, `--surface-sunken`, `cursor: not-allowed`),
loading (spinner replaces the icon, label stays, button is `aria-busy` and inert).

**Rules**
- One `primary` per screen region. A screen with two primaries has an unresolved hierarchy.
- `danger` never appears without a confirmation step behind it (NFR-4.5).
- A disabled button must be accompanied by text explaining why — never a dead control on its own.
  This is how FR-6.4 is satisfied: "No extensions remain (2 of 2 used)" sits beside the disabled
  Extend button.
- Icon-only buttons: 40/56px square, tooltip **and** `aria-label`.

### A.2 Input, Select, Textarea

Anatomy: persistent label · optional hint · control · error/assist line (reserved height, so the
layout does not jump when an error appears).

Heights follow `--control-height-md`. Border `--border-default`, `--radius-control`.
Focus: border `--accent-base` + 2px ring. Error: border `--feedback-danger-border`, error text
`--feedback-danger-fg`, with a warning icon — never red text alone.

**Rules**
- Labels are always visible. Placeholder text is an example, never the label.
- Required is marked on the label; in this product almost every registration field is required
  (FR-1.1), so mark the few optional ones instead where that reads better.
- Validation fires on blur and again on submit, never on every keystroke.
- Mobile keyboards: `inputmode="tel"` for mobile number, `type="email"`, `inputmode="numeric"`
  + `maxlength="4"` for ID last-4.

### A.3 Field groups used by this product

| Field | Control | Constraints |
|---|---|---|
| Candidate full name | text | required |
| Mobile number | tel | required, format-validated (exact rule is a build-time decision — registration spec §6) |
| Email address | email | required, format-validated |
| ID proof type | select | Aadhaar / PAN / Passport / Driving Licence / Voter ID / Other |
| ID proof — last 4 digits | numeric, 4 chars | required; **the form contains no control capable of holding a full ID number** (BR-9) |
| Interview date | date | required, today or later; past dates rejected |
| Scheduled start time | time | required |
| Expected duration | number + unit, minutes | required; drives the computed end time |
| Position / role | text | required |
| Interview location / room | text or combobox | required |
| Interviewer | read-only for Interviewer; searchable select for Admin | FR-1.1 |

The ID last-4 input renders as four small boxes preceded by a permanent `•••• ` prefix, so the
constraint is visible rather than merely enforced.

### A.4 Checkbox, Radio, Switch

Checkbox and radio: 20px (24px at gate), label clickable, 40/56px hit area.
Switch is used **only** for persistent preferences (theme, density) — never for an action that
writes to a visit. The consent confirmation at check-in is a checkbox, not a switch, because it
is an affirmation of an event, not a setting.

### A.5 Avatar / Photo thumbnail

Circular, `--avatar-thumb` (40px office / 52px gate), 1px `--border-default` ring.

Four renderings:
1. **Photo present** — the captured gate photograph, served access-controlled (FR-10.5).
2. **No photo yet** (`EXPECTED`) — initials on `--surface-sunken`, muted.
3. **Purged** — an eraser glyph on `--surface-sunken`, with tooltip "Photo purged after 90 days".
4. **Loading** — shimmer, no layout shift.

Never render a photo at a size that invites identification work — the guard verifies the person,
not the thumbnail. Tapping opens the larger view inside the visit detail drawer, still
access-controlled.

---

## B. Controls

### B.1 Search field
Leading magnifier icon, clearable, 300ms debounce. On the dashboard it filters the three groups
in place and never flattens them (security-dashboard §4.5). Shows a result count as an
`aria-live="polite"` message: "3 of 24 visitors match 'nair'".

### B.2 Filter bar (visit log)
A row of popover filters — date range, state (multi-select), interviewer — plus a search field.
Applied filters appear as removable chips below the bar with a "Clear all" ghost button.
On mobile the bar collapses into a single "Filters (2)" button opening a bottom sheet.

The filter state is the export scope (export spec §4.1), so the bar always shows the complete
active set; nothing is hidden behind a collapsed control when an export is possible.

### B.3 Segmented control
Used for the dashboard's group jump (Inside / Expected / Completed) on small screens, each
segment carrying its live count. Not used for anything that writes.

### B.4 Stepper (check-in flow)
Three dots with labels — Verify · Consent · Photo — above the gate flow, with the current step
named in text. Linear, no skipping. On a phone the stepper collapses to "Step 2 of 3 · Consent".

---

## C. Data display

### C.1 Visitor row — the product's signature component

Used on the security dashboard and, in a denser variant, in the visit log.

```
┌─┬──────┬────────────────────────────────────────────┬──────────────┬───────────┐
│▌│ ◯    │ Priya Nair                      [● Overdue]│ 09:45→10:30  │ [Check out]│
│ │ photo│ Senior Engineer · Room 4B                  │ +12m overdue │            │
│ │      │ Interviewer: A. Mehta                      │              │            │
└─┴──────┴────────────────────────────────────────────┴──────────────┴───────────┘
 ▲ 4px state stripe
```

**Anatomy:** state stripe · photo thumbnail · identity block (name, position · location,
interviewer) · time block (scheduled start → expected end, and time remaining or overdue) ·
action slot.

**Content is fixed by FR-2.2:** candidate name, photo thumbnail once captured, interviewer name,
interview location, scheduled start, expected end, current state, and time remaining or overdue.

**Behaviour**
- The whole row opens the visit detail drawer; the action button stops propagation.
- The action slot offers exactly what the state permits: `Check in` for `EXPECTED` (only inside
  the grace window), `Check out` for any on-premises state, `Acknowledge` additionally for
  `OVERSTAY`, nothing for terminal states.
- The countdown re-renders on a local tick; the *state* only ever changes from server data.
- On refresh, a row that changed state washes once with its new state colour over 1.2s.

**Responsive:** below `md` the row stacks to two lines — identity above, time + action below —
keeping the stripe, thumbnail and badge in the first line. Minimum height `--row-min-height`
(56px office / 76px gate).

**Variants:** `overdue` (amber stripe + amber countdown), `overstay` (red stripe, red tinted
surface, pinned, with the alert banner above the group), `purged` (name replaced by italic
"Candidate data purged", thumbnail in purged state).

### C.2 Group section
Header: title · live count pill · (Inside only) the sentence "N people in the building right now".
Inside is rendered first and is never collapsed by default (FR-2.3). Expected and Completed are
collapsible, and their collapsed state persists per device.

### C.3 Data table (visit log, users, audit)
Sticky header on `--surface-sunken`, 13px uppercase overline column labels, zebra-free rows with
`--border-subtle` separators, numeric columns right-aligned in tabular mono.

Below `md` the table becomes a list of cards, one card per record, label-value stacked. Tables
never cause horizontal page scroll — they scroll inside their own `overflow-x: auto` container
with a shadow hint at the scrollable edge.

Empty cell convention: an em-dash for "not applicable" (total time on premises for a `NO_SHOW`),
italic grey text for "purged". Never zero, never blank (visit-log §4.3).

### C.4 Definition list / Detail pairs
Label 13px `--text-secondary` above value 16px `--text-primary`. Used in the check-in verification
panel and the visit detail drawer. Two columns at `md`+, one column below.

### C.5 Timeline (audit trail)
A vertical rule with a node per event. Each node: icon in a state-coloured dot · event name in
plain words · actor and role · server timestamp in mono · before → after state as two small badges.

System-initiated events (`marked overdue`, `marked overstay`, `marked no-show`, `record purged`)
show "System" as the actor with a distinct cog node, because no human acted.

The timeline is strictly read-only and carries a permanent footnote: "Audit records cannot be
edited or deleted by any role" (FR-9.4, BR-11). There is no edit, delete or overflow menu in this
component at all.

### C.6 Stat strip
A single row of three plain counts on the security dashboard: **Inside now**, **Expected today**,
**Overstays**. Large mono numerals, label beneath, no sparklines, no deltas, no charts — D-9
excludes analytics from v1. The Overstays tile turns red and gains the alert icon only when the
count is greater than zero.

---

## D. Visit-specific components

### D.1 State badge
Pill: dot/icon + label. 24px tall (28px gate), `--radius-full`, `-bg` fill, `-border` hairline,
`-fg` text. **Always icon + word.** Eight variants, one per state in §4.1 of the requirement.

### D.2 Countdown / overdue meter
Mono text with an optional thin progress bar beneath, representing elapsed share of the effective
window. Three reading modes:

| Condition | Rendering |
|---|---|
| More than 10 minutes remain | `25m left`, `--text-secondary` |
| 10 minutes or fewer remain | `6m left`, `--state-overdue-fg`, bar at 90%+ |
| Past the effective end time | `+12m overdue`, state colour, bar full and striped |

The bar's baseline is the **effective** end time, so granting an extension visibly resets it
(extensions spec §4) — this is the clearest feedback that the 15 minutes landed.

### D.3 Extension control
A compact cluster: `[+ Extend 15 min]` with "1 of 2 used" beneath as pips `● ● ○`.

- Available only on `OVERDUE`, only to the registering interviewer or an Admin (BR-5).
- The duration is fixed; there is no number input anywhere in this component (FR-6.2).
- At 2 of 2 the button is disabled and the help text reads "No extensions remain. Security has
  been alerted." (FR-6.4, FR-7.2).
- After `OVERSTAY` the control is not merely disabled but replaced by that sentence, because the
  action is permanently gone.

### D.4 Camera capture sheet
Full-bleed modal, portrait-first.

Anatomy: live preview (4:3, centred, with a soft oval guide) · capture button (72px circle in the
thumb zone) · after capture: the still, with `Retake` (secondary) and `Use this photo` (primary).

- **No file input exists in this component** (FR-3.3). There is no "upload" affordance to hide.
- Permission denied / no camera → the preview area is replaced by an error panel: what happened,
  what to do (enable camera access for this site and reload), and what not to do (the visitor
  cannot be checked in without a photo). The visit stays `EXPECTED`; nothing partial is written
  (NFR-1.3).
- Capture → confirm is budgeted at under 10 seconds (NFR-2.4): no filters, no cropping, no
  compression dialog.

### D.5 Consent notice block
A bordered block with the privacy icon, ~6 lines of configurable copy (O-4), and a required
checkbox: "I have shown this notice to the candidate." Check-in cannot complete until it is
ticked (FR-10.3). The copy is rendered from configuration so approved wording drops in without a
design change.

### D.6 Overstay alert banner
Pinned above the Inside group. Red tinted surface, 4px red left edge, `--shadow-alert`, octagon
icon, and the sentence "**2 visitors have overstayed.** Check them out to clear this alert."

Contains one action: `Acknowledge` (records who is acting — FR-7.4). It carries **no dismiss, no
snooze, no close**, and the helper line states that only check-out clears it (BR-7).
After acknowledgement the banner stays, gains "Acknowledged by R. Kumar at 11:04", and the button
becomes a quiet acknowledged marker.

### D.7 Notification bell + panel
Bell with an unread count badge; the badge is `aria-live="polite"` and persists across sessions
(FR-5.4).

Panel items show candidate name, scheduled start → expected end, how long overdue, extensions used,
and the action. Two types only:

| Type | Content | Action |
|---|---|---|
| `OVERDUE` | "Priya Nair is 12 minutes past the end of her interview." | `Extend 15 min` (if any remain) · `View visit` |
| `FINAL_OVERSTAY` | "No extensions remain for Priya Nair. Security has been alerted." | `View visit` only |

Empty state: "No alerts. Your candidates are on schedule."

### D.8 Confirmation dialog
Modal, max 420px. Title names the subject: "Check out Priya Nair?". Body states the consequence
in one sentence, including irreversibility where it applies. Actions: `Cancel` (secondary, left)
and the `danger` confirm (right). Focus starts on `Cancel`.

Used for: check-out (FR-4.2), cancel registration (FR-1.3), deactivate user, early purge (FR-10.7).
The early-purge dialog additionally requires typing the candidate's name, because it destroys data
ahead of schedule.

---

## E. Feedback

### E.1 Inline alert
Four tones — info, success, warning, danger — each icon + title + body, optional action.
Used for the grace-window block ("Check-in opens at 09:00…"), the duplicate-registration warning
(FR-1.5, warning tone with `Register anyway` / `Review` actions), and camera errors.

### E.2 Toast
Bottom-centre on mobile, bottom-right on desktop. 4s, one line, with an undo slot **only** for
actions that are actually reversible — which in this product means none of the visit transitions.
So toasts here are confirmations only: "Priya Nair checked in at 09:52."

### E.3 Empty state
Icon, one-line headline, one-sentence explanation, and the action that resolves it where one
exists. Written warmly but briefly:
- Dashboard, no visitors: "Nothing scheduled today. Registrations made by interviewers appear here automatically."
- Interviewer, no registrations: "No candidates registered yet." + `Register a candidate`.
- Filtered log, no results: "No visits match these filters." + `Clear filters`.

### E.4 Loading
Skeletons that mirror the real layout (row skeletons for the dashboard, not a spinner), so the
3-second budget (NFR-2.1) feels shorter and nothing shifts on arrival. Spinners only inside
buttons.

### E.5 Error / offline
A single page-level banner when the server is unreachable: "Can't reach the system. Use the paper
register at the gate." — this is the one place the documented manual fallback (NFR-4.2) is
surfaced in-app. It never blocks the view that is already loaded.

---

## F. Shell

### F.1 App header
Role accent stripe (4px, left edge or top) · wordmark · context title · notification bell
(interviewer/admin) · user menu with name, role badge, theme toggle, density toggle, sign out.

### F.2 Navigation
Role-scoped destinations, strictly matching the §3 capability matrix:

| Role | Destinations |
|---|---|
| Interviewer | Today · My candidates · Register · Visit log (own) |
| Security | Gate (dashboard) · Visit log (all) |
| Admin | Gate · Registrations · Visit log · Audit · Users |

Left rail at `lg`+, bottom tab bar below `md`. The nav reflects permissions as a usability aid
only — every one of these is enforced server-side (NFR-3.2).

### F.3 Detail drawer
Right-side drawer (bottom sheet below `md`) holding the full visit record: details, photo,
times, extensions, and — for Admin — a link into the audit timeline (FR-9.6). Focus-trapped,
dismissible with Escape, returns focus to the originating row.

### F.4 Session banner
When a session is close to its inactivity timeout, a non-blocking banner offers to extend it. The
gate profile uses a longer timeout than office users; **the actual values are O-3 and not fixed
here** — the component takes them from configuration. An expired session never silently completes
a check-in: the user returns to sign-in and the in-progress capture is discarded (auth spec §4).

---

## G. Component → requirement map

| Component | Requirements it serves |
|---|---|
| Visitor row | FR-2.2, FR-2.3, FR-5.6, FR-2.4, NFR-4.4 |
| Group section | FR-2.1, FR-2.3 |
| State badge | §4.1, NFR-4.4 |
| Countdown / overdue meter | FR-2.2, FR-5.1 |
| Extension control | FR-6.1–FR-6.4, BR-4, BR-5 |
| Camera capture sheet | FR-3.3, FR-3.4, FR-3.6, NFR-1.3, NFR-2.4 |
| Consent notice block | FR-10.3, O-4 |
| Overstay alert banner | FR-7.2, FR-7.3, FR-7.4, BR-7 |
| Notification bell + panel | FR-5.2–FR-5.5, FR-7.2 |
| Confirmation dialog | FR-4.2, FR-1.3, FR-10.7, NFR-4.5 |
| Timeline | FR-9.3, FR-9.4, FR-9.6 |
| Filter bar | FR-9.1, FR-9.5 |
| Data table | FR-9.1, FR-9.2, FR-10.2 |
| Search field | FR-2.5, FR-9.1 |
| Session banner | §3.1, O-3 |
