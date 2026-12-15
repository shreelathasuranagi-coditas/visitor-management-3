# Gatehouse — Design System

> The visual and interaction system for the **Visitor & Interview Candidate Tracking System**.
> Derived from `requirement.md` v1.0 and the module specifications in `specifications/`.
> Open item **O-7** records that no branding or design-system constraint was supplied, so the
> theme below is derived from the product's own semantics rather than from an existing brand.

---

## 1. What the theme has to do

The requirement is unusually specific about what the interface must *achieve*, and silent about
how it should look. Every decision in this system traces back to one of these pressures:

| Pressure | Source | Design consequence |
|---|---|---|
| A guard with no technical training must complete check-in in under 60 seconds, one-handed, in portrait | NFR-1.2, NFR-4.3 | A second density profile ("gate") with 56px targets, one primary action per screen, a linear stepper |
| Overdue is amber, overstay is red, and the two must never be confused | FR-2.4, FR-5.6 | Amber and red are **reserved**. Nothing decorative, no brand colour, no button may use them |
| State must be readable without perceiving colour at all | NFR-4.4 | Every state is a triple: colour + icon + plain-text label. Shape and position carry the signal too |
| "Who is in the building right now" is the single most important answer the product gives | FR-2.3, §1.1 | The Inside group is first, never collapsed, with a live count in the page header |
| Destructive actions are irreversible | NFR-4.5, §4.2 | Check-out, cancel and purge go through a named confirmation, never a bare tap |
| The product is a defensible audit trail | FR-9.3, FR-9.4 | Timestamps are tabular monospace; the audit view reads as a ledger, not a feed |
| Candidate data is purged at 90 days | FR-10.1, FR-10.2 | Anonymised records have a deliberate, dignified empty state — not a broken-looking blank row |
| Three roles, one codebase | NFR-1.1 | One shell, one component set; the role changes the navigation and the accent stripe, nothing else |

**The feeling to aim for:** a calm, legible instrument. This is a tool that gets used at 9am by a
guard holding a phone in one hand, and at 4pm by an administrator answering "who was in the
building on the 3rd". It should look trustworthy and quiet, so that the one moment it *does* shout
— a red pinned overstay — is unmistakable.

---

## 2. Theme identity

**Name:** Gatehouse. **Accent:** Sentinel Blue.

Blue is the brand colour by elimination as much as by taste. Amber and red are spoken for by
FR-5.6 and FR-2.4; green reads as "success" and would clash with the teal already carrying
"on premises"; so the chrome of the product — buttons, links, focus, selected state — sits in a
deep, slightly cool blue that never competes with a status colour.

The neutral ramp is cool slate rather than pure grey. On a gate tablet in daylight, a warm grey
drifts toward the amber alert tint; a cool grey keeps the alert colours unambiguous.

Surfaces are flat with hairline borders and very low-spread shadows. Elevation is used to say
"this floats above the page" (modal, drawer, the camera sheet) and never for decoration.

---

## 3. Colour

All values live in `tokens.css` (CSS custom properties) and `tokens.json`. Components consume
**semantic** tokens only — never a primitive, never a raw hex.

### 3.1 Neutrals and chrome

| Token | Light | Dark | Use |
|---|---|---|---|
| `--surface-canvas` | `#f4f6f9` | `#0b0f17` | Page background |
| `--surface-raised` | `#ffffff` | `#141a25` | Cards, rows, panels |
| `--surface-sunken` | `#e8ecf2` | `#10161f` | Table headers, wells, empty slots |
| `--surface-overlay` | `#ffffff` | `#232a38` | Modals, drawers, popovers |
| `--text-primary` | `#141a25` | `#eef1f6` | Names, values, headings |
| `--text-secondary` | `#4b5467` | `#b3bdcc` | Labels, metadata |
| `--text-tertiary` | `#667084` | `#8a95a6` | Hints, timestamps in dense rows |
| `--border-default` | `#d5dbe5` | `#2b3443` | Card and input borders |
| `--accent-base` | `#2a47d4` | `#3d63ec` | Primary buttons, links, selection |

### 3.2 Visit states — the semantic core

One row per state in `requirement.md` §4.1. The **label** column is the exact wording the UI uses;
the **icon** is mandatory alongside it (NFR-4.4).

| State | Label shown | Icon | Light fg / bg | Group (FR-2.1) |
|---|---|---|---|---|
| `EXPECTED` | Expected | clock outline | `#363e4e` on `#f4f6f9` | Expected |
| `CHECKED_IN` | Inside | user-check | `#0a6e51` on `#e7f6f0` | Inside |
| `EXTENDED` | Extended | clock-plus | `#6d28d9` on `#f2edfe` | Inside |
| `OVERDUE` | Overdue | clock-alert | `#9a5b06` on `#fef3e2` | Inside |
| `OVERSTAY` | Overstay | alert-octagon | `#b3201c` on `#fdecea` | Inside, **pinned top** |
| `CHECKED_OUT` | Checked out | logout arrow | `#15607a` on `#e6f3f8` | Completed |
| `NO_SHOW` | No show | user-slash | `#4b5467` on `#f4f6f9`, **dashed** border | Completed |
| `CANCELLED` | Cancelled | circle-slash | `#667084` on `#f4f6f9` | Completed |

Notes on specific choices:

- **Extended is violet, not amber.** A visit in `EXTENDED` is *inside its granted time* — it is not
  an alert. Painting it amber would make FR-5.6's amber/red distinction a three-way muddle. When an
  extended visit's new effective end time elapses it returns to `OVERDUE` and goes amber then, which
  is exactly what the security-dashboard spec §4.4 asks for.
- **Checked out is cyan, not green.** Green belongs to nothing here; teal already means "on
  premises". Cyan reads as "closed, resolved, no action needed".
- **No-show has a dashed border.** The one state that means "nothing happened" looks unfilled.
  Combined with the icon it is distinguishable from `CANCELLED` without colour.
- **Overstay is the only state allowed to use a solid red fill**, and only on the pinned alert
  banner. Everywhere else red stays as tint + text + icon so the dashboard never looks alarming
  by default.

### 3.3 Rules on colour use

1. **Amber and red are reserved for visit state and for destructive confirmation.** No chart, no
   chip, no brand surface may use them.
2. **Colour is never the only signal.** Every state badge pairs colour with an icon and a word.
   Rows additionally use a 4px left stripe and, for overstay, position (pinned) and a banner.
3. **Never place text on a status accent.** Status text uses the `-fg` token on the `-bg` token;
   accents are for stripes, icons and dots only.
4. **One accent per screen.** The role accent stripe in the header identifies the portal; it is
   decoration, not status.

### 3.4 Contrast — measured, not assumed

Every pairing below was computed against WCAG 2.1 and clears AA (4.5:1 text, 3:1 non-text).

| Pair | Light | Dark |
|---|---|---|
| Primary text on raised surface | 17.4:1 | 15.4:1 |
| Secondary text on canvas | 7.0:1 | 9.2:1 |
| Tertiary text on raised surface | 5.0:1 | 5.8:1 |
| Link / accent text on raised surface | 9.3:1 | 8.4:1 |
| White on primary button | 7.1:1 | — |
| Label on danger button | 4.8:1 (white on red) | 5.8:1 (ink on light red) |
| `EXPECTED` badge | 9.9:1 | 9.9:1 |
| `CHECKED_IN` badge | 5.6:1 | 9.2:1 |
| `EXTENDED` badge | 6.2:1 | 8.2:1 |
| `OVERDUE` badge | 4.9:1 | 9.6:1 |
| `OVERSTAY` badge | 5.9:1 | 7.7:1 |
| `CHECKED_OUT` badge | 6.2:1 | 8.6:1 |
| `NO_SHOW` badge | 7.0:1 | 7.8:1 |
| `CANCELLED` badge | 4.6:1 | 6.4:1 |
| Focus ring on canvas | 4.6:1 | 9.2:1 |

### 3.5 Dark theme

Dark is a first-class theme, not an inversion. It exists for a practical reason: the gate device
is used at a doorway, often at night, and a white page at full brightness destroys the guard's
night vision and reflects in the glass.

- Surfaces lift from `#0b0f17` (canvas) through `#141a25` (raised) to `#232a38` (overlay).
- Status tints become deep, desaturated grounds with bright foregrounds — the *hue* mapping is
  identical, so a row that is amber in light is amber in dark.
- Shadows are replaced by surface lift plus border; shadow alone is invisible on dark.

Theme selection follows `prefers-color-scheme` unless the user sets `data-theme` explicitly.

---

## 4. Typography

One family does the whole product. **Inter** (with a system fallback stack) for everything,
**JetBrains Mono** (with `ui-monospace` fallback) for times, durations, counters and identifiers.

The monospace choice is functional: a dashboard full of `09:45 → 10:30` and `+12m` is scanned
vertically, and proportional digits make that column jitter. All numeric cells use tabular figures.

| Role | Size | Weight | Line height | Used for |
|---|---|---|---|---|
| Display | 30px | 600 | 1.2 | Sign-in wordmark, empty-state headline |
| Page title | 24px | 600 | 1.2 | "Today at the gate", "Visit log" |
| Section title | 18px | 600 | 1.35 | Group headers: Inside / Expected / Completed |
| Body | 16px | 400 | 1.55 | Default text, candidate names in rows |
| Body strong | 16px | 600 | 1.55 | Candidate name, the subject of any confirmation |
| Secondary | 14px | 400 | 1.55 | Interviewer, location, field labels |
| Caption | 13px | 400 | 1.35 | Helper text, validation hints |
| Overline | 11px | 600 | 1.35, `0.08em`, uppercase | Group counts, table column heads |
| Numeric | 14px mono | 500 | — | Times, dates, extension counts |
| Countdown | 18px mono | 600 | — | Time remaining / time overdue on a row |

**Rules**

- Body text never drops below 14px; at gate density the base rises to 17px.
- Line length caps at ~72 characters for prose (the privacy notice, empty states).
- Candidate names are the only `600` weight inside a row — they are what the guard is looking for.
- Never use italics for status; italics are reserved for anonymised placeholder text
  (*"Purged — candidate data removed after 90 days"*).

---

## 5. Space, shape, elevation

**Space** is a 4px scale: `4 8 12 16 20 24 32 40 48 64`. Nothing in between.

| Context | Gap |
|---|---|
| Inside a chip or badge | 4 / 8 |
| Between label and value | 4 |
| Between fields in a form | 20 |
| Card padding | 20 (office) / 16 (gate) |
| Between cards | 16 |
| Between page sections | 24 |
| Page gutter | 24 desktop / 16 mobile — never less than 16 |

**Radius:** controls `6px` (office) / `10px` (gate), cards `14px`, pills and avatars `999px`.
Nothing is sharp-cornered; nothing is a squircle. The gate profile's larger radius makes touch
targets read as physically bigger.

**Elevation:** four levels only.

| Level | Token | Used by |
|---|---|---|
| 0 | border only | Rows, list items, inputs |
| 1 | `--shadow-card` | Cards, the sticky dashboard header |
| 2 | `--shadow-raised` | Popovers, the notification panel |
| 3 | `--shadow-overlay` | Drawers (audit trail, visit detail) |
| 4 | `--shadow-modal` | Modals, the camera sheet, confirmations |

Plus one special: `--shadow-alert`, a red-tinted glow used **only** on the pinned overstay banner.

---

## 6. Iconography

24px stroke icons, 1.75px stroke, round caps and joins — a single coherent set
(Lucide / Feather style). 20px in dense rows, 28px at gate density.

**Reserved mappings.** These are part of the state contract and must not be swapped:

| Meaning | Icon |
|---|---|
| Expected | clock outline |
| Inside | user with check |
| Extended | clock with plus |
| Overdue | clock with exclamation |
| Overstay | octagon with exclamation |
| Checked out | arrow leaving a bracket |
| No show | user with slash |
| Cancelled | circle with slash |
| Camera / capture | camera |
| Retake | rotate-ccw |
| Extension granted | plus-circle |
| Audit event | list-tree |
| Purged | eraser |
| Interviewer role | briefcase |
| Security role | shield |
| Admin role | sliders |

Icons are decorative only when accompanied by a visible label; otherwise they carry
`aria-label`. An icon-only button must have a tooltip **and** an accessible name.

---

## 7. Motion

Motion is used to preserve continuity across the dashboard's automatic refresh (FR-2.6), not to
entertain.

| Motion | Duration | Easing |
|---|---|---|
| Hover, focus, colour change | 140ms | ease-out |
| Row enters / leaves a group | 200ms | ease-out (fade + 8px slide) |
| Drawer, sheet | 320ms | ease-out |
| Modal | 200ms | ease-out |
| Overstay banner attention pulse | 2s, max 3 cycles, then static | ease-in-out |

**Rules**

- A refresh never re-animates rows that did not change, never scrolls the page, and never steals
  focus. Scroll position, open menus and in-progress search text survive a refresh
  (security-dashboard spec §4.6).
- A row whose state changed gets a single 1.2s highlight wash in its new state colour, then settles.
- `prefers-reduced-motion: reduce` collapses every duration to ~0. The overstay pulse is replaced
  by a static heavier border — the information is in the border, not the animation.

---

## 8. Layout and responsiveness

| Breakpoint | Width | Shell |
|---|---|---|
| `xs` | < 480px | Single column, bottom tab bar, sticky action footer |
| `sm` | 480–767px | Single column, wider gutters |
| `md` | 768–1023px | Two-column forms, dashboard still single-column list |
| `lg` | 1024–1279px | Persistent left nav, dashboard groups side by side where space allows |
| `xl` | ≥ 1280px | Content capped at 1216px (`--p-container-lg`), detail drawer opens inline |

**The shell.** One application shell serves all three roles (NFR-1.1):

```
┌───────────────────────────────────────────────────────────┐
│ ▌ Gatehouse   ·   <context title>        [🔔 2]  [You ▾]  │  role accent stripe at ▌
├─────────┬─────────────────────────────────────────────────┤
│  Nav    │  Page content                                   │
│  (role- │                                                 │
│  scoped)│                                                 │
└─────────┴─────────────────────────────────────────────────┘
```

Below `md`, the left nav becomes a bottom tab bar (max 4 destinations) and the header collapses to
title + bell + avatar. The bell is never hidden: FR-5.4 requires an unread badge to be visible
wherever the interviewer is.

**One-handed gate layout.** On the check-in flow, the primary action is pinned to a sticky footer
inside the bottom third of the viewport — the thumb zone — and is full-width at 56px tall. Nothing
destructive sits adjacent to it.

---

## 9. Content and voice

Plain, operational, never cute (NFR-4.4). The reader may be under time pressure at a door.

- **Say what happened and what to do.** "Check-in opens at 09:00, 60 minutes before the scheduled
  start. Try again then, or ask the interviewer to reschedule." — not "Invalid operation".
- **Use the user's words.** "Inside", "Expected", "Checked out" — never `CHECKED_IN` in the UI.
- **Name the subject in every confirmation.** "Check out **Priya Nair**?" — FR-4.2 exists precisely
  because a mis-tap on a neighbouring row must be visible before it is committed.
- **Times are local site time**, written `09:45` (24-hour), dates `Mon 15 Dec`. Durations are
  `1h 05m`, overdue is `+12m`, remaining is `25m left`.
- **Never show a raw identifier** to a non-Admin. Visit IDs appear in the audit trail and export only.
- **Privacy notice copy is configuration, not design** (O-4, pending legal/HR sign-off). The
  check-in screen reserves a fixed block of ~6 lines for it and renders whatever text is configured.

---

## 10. Accessibility commitments

These are design obligations, verifiable in review:

1. **AA contrast everywhere** — measured in §3.4, for both themes.
2. **Never colour alone** — colour + icon + text on every state, every alert (NFR-4.4).
3. **Visible focus** — a 2px ring with a 2px offset on every interactive element. `:focus-visible`,
   never removed, never replaced by a colour change alone.
4. **Touch targets** — 40px minimum at office density, 56px at gate density (NFR-1.2).
5. **Keyboard complete** — the whole product, including check-in capture and confirmation, is
   operable from the keyboard. Modals trap focus and return it on close.
6. **Live regions** — the Inside count, the overstay banner and the notification badge are
   `aria-live="polite"`; a new overstay is `assertive`. Automatic refresh must announce changes
   without moving focus (FR-2.6).
7. **Forms** — every field has a persistent visible label (never placeholder-as-label), errors are
   tied with `aria-describedby`, and the error summary is focusable at the top of the form.
8. **Reduced motion and forced colours** — both honoured; structure survives when shadows and
   custom colours are discarded.
9. **Zoom** — usable at 200% zoom and at 320px effective width with no horizontal page scroll.
   Tables scroll inside their own container.

---

## 11. What this system deliberately does not do

Keeping faith with §2.2 (out of scope) and §11 (future scope):

- No analytics dashboards, charts or trend tiles anywhere. D-9 limits v1 reporting to the visit
  log, the audit trail and CSV export.
- No file-upload affordance in the check-in flow — camera capture only (FR-3.3). There is no
  "choose file" button to design.
- No badge, QR code or pass artwork (§2.2).
- No email/SMS/chat notification surfaces; the bell is the only channel (FR-5.5, D-4).
- No walk-in or self-registration entry point (§2.2, BR-1).
- No "dismiss" or "snooze" control on an overstay alert — only check-out clears it (BR-7). The
  design must not even suggest one exists.

---

## 12. Files in this folder

| File | What it is |
|---|---|
| `design-system.md` | This document — theme, rationale, rules |
| `tokens.css` | The implementable token layer (CSS custom properties, light + dark, 2 densities) |
| `tokens.json` | The same tokens as data, for tooling or a theme provider |
| `components.md` | Component inventory: anatomy, states, behaviour, a11y |
| `screens/` | One document per screen: purpose, roles, layout, wireframe, states, acceptance mapping |
| `mockups/` | Static HTML renderings of the theme and the key screens — open in a browser |

**Open items this design does not close:** O-1 (stack), O-2 (hosting), O-3 (session timeouts),
O-4 (privacy-notice wording), O-5 (end-of-day definition), O-6 (initial admin provisioning).
Where a screen depends on one, the screen document says so.
