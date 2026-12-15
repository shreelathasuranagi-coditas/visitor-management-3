# Design — Visitor & Interview Candidate Tracking System

The UI/UX design for the portal: a theme called **Gatehouse**, its token layer, a component
inventory, and one document per screen — plus browsable HTML mockups.

Everything here is derived from `../requirement.md` v1.0 and the 17 module specifications in
`../specifications/`. Open item **O-7** records that no branding or design-system constraint was
supplied, so the theme is derived from the product's own semantics rather than an existing brand.

---

## Start here

**Open [`mockups/index.html`](mockups/index.html) in a browser.** It links every mockup and has
light/dark and office/gate toggles that apply across all of them.

```
design/
├─ README.md               this file
├─ design-system.md        theme, rationale, colour, type, space, motion, a11y commitments
├─ tokens.css              implementable tokens — light + dark, office + gate density
├─ tokens.json             the same tokens as data, for tooling or a theme provider
├─ components.md           component inventory: anatomy, states, behaviour, requirement mapping
├─ screens/
│  ├─ 00-screen-inventory.md       routes, roles, navigation, flow map
│  ├─ 01-sign-in.md
│  ├─ 02-interviewer-home.md
│  ├─ 03-candidate-registration.md
│  ├─ 04-notifications-and-extensions.md
│  ├─ 05-security-dashboard.md
│  ├─ 06-check-in.md
│  ├─ 07-check-out.md
│  ├─ 08-visit-log.md
│  ├─ 09-visit-detail-and-audit.md
│  ├─ 10-admin-users.md
│  └─ 11-export-and-retention.md
└─ mockups/
   ├─ index.html                 hub — links everything, theme + density toggles
   ├─ styleguide.html            palette, states with measured contrast, type, components
   ├─ security-dashboard.html    Expected / Inside / Completed, overstay pinned in red
   ├─ check-in.html              verify → consent → live photo, plus the camera-error state
   ├─ interviewer-home.html      own candidates, alert panel, bounded extension
   ├─ visit-log.html             filtered history, purged row, audit timeline, export scope
   ├─ sign-in.html
   ├─ app.css                    mockup stylesheet (semantic tokens only)
   └─ mockup.js                  icon sprite + theme/density toggles
```

---

## The theme in one paragraph

**Gatehouse** is a calm, legible instrument. Cool slate neutrals, a deep "Sentinel Blue" accent,
and amber and red held in reserve exclusively for `OVERDUE` and `OVERSTAY`, so that the one moment
the product shouts is unmistakable. Every visit state is colour **and** icon **and** a plain word,
never colour alone. Two densities ship from one codebase: *office* for the desk, *gate* for a
phone held one-handed at a doorway, where a guard with no training has to finish a check-in in
under sixty seconds.

---

## How the design traces to the requirement

Each screen document ends with a requirement-mapping table, and `components.md` §G maps every
component to the requirements it serves. The decisions that most visibly come from the
requirement:

| Decision | Because |
|---|---|
| Amber and red are reserved colours | FR-2.4, FR-5.6 — overdue and overstay must never be confused |
| `EXTENDED` is violet, not amber | It is time *granted*, not an alert; amber would make FR-5.6 a three-way muddle |
| Inside group first, never collapsed, with a live count | FR-2.3 — it is the authoritative "who is in the building" |
| Overstay banner has no dismiss, snooze or close | BR-7 — only check-out clears it, and the UI must not imply otherwise |
| No file-upload control exists in the check-in flow | FR-3.3 — the photo must be live, so the affordance simply does not exist |
| The ID field is four boxes behind a `••••` prefix | BR-9 — make a full number visibly impossible, not merely rejected |
| Check-out names the candidate in its confirmation | FR-4.2 — a mis-tap on a neighbouring row must be visible before it commits |
| Purged rows have a designed empty state | FR-10.2, AC-13 — anonymisation is the policy working, not data missing |
| The audit timeline has no menus at all | FR-9.4, BR-11 — immutability expressed in the design, not just the data layer |
| A second "gate" density profile | NFR-1.2, NFR-4.3 — portrait, one-handed, 56px targets, under 60 seconds |
| No charts anywhere | D-9 — v1 reporting is the log, the audit trail and CSV, nothing else |

Contrast ratios quoted in `design-system.md` §3.4 were computed against WCAG 2.1, not estimated.

---

## What this design does not decide

These remain open in the requirement and are deliberately left open here. Where a screen depends
on one, its document says so.

| Open item | Status in this design |
|---|---|
| **O-1** technology stack | None chosen. Mockups are plain HTML/CSS; tokens are framework-agnostic |
| **O-2** hosting | Not touched |
| **O-3** session timeouts | A session banner component exists; the values come from configuration |
| **O-4** privacy-notice wording | A fixed block renders whatever copy is configured |
| **O-5** end-of-day definition | Rendered as a configured label, never hard-coded in copy |
| **O-6** first admin provisioning | Outside the interface |

Two questions the `export` spec raises — whether an export is itself audited, and whether candidate
contact details belong in the CSV — are left for the requirement owner; the export panel copy
makes no claim either way.

---

## Implementation notes

- `tokens.css` is drop-in: import it once, then build components against the **semantic** layer
  (`--surface-*`, `--text-*`, `--state-*`), never the primitives and never raw hex.
- Theme follows `prefers-color-scheme` unless `data-theme="light|dark"` is set on the root.
- Density follows `pointer: coarse` unless `data-density="office|gate"` is set on the root.
- The existing frontend scaffold is React 19 + TypeScript + Vite (`../FE`). Nothing in this folder
  has been wired into it — these are design artefacts, and implementation is a separate task.
