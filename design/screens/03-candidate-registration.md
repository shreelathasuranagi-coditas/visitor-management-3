# 03 — Register a candidate (create / edit / cancel)

**Route:** `/register`, `/visits/:id/edit` · **Roles:** Interviewer (own), Admin (any); Security
has no path at all · **Source:** FR-1.1–FR-1.5, BR-8, BR-9, FR-10.4

---

## Purpose

The single entry point into the system. A1 and BR-1 mean this form is the only way a person can
later walk through the gate, so it has to be fast enough that an interviewer actually uses it, and
strict enough that the record is trustworthy.

---

## Layout

Single-column form, max 640px, grouped into four cards. One column below `md`, two-up fields at
`md`+ where the pair is naturally short (date/time, duration/location).

```
┌──────────────────────────────────────────────────────────┐
│  Register a candidate                                     │
│  They will appear on the security gate list for the date  │
│  you choose.                                              │
│                                                           │
│  ┌ CANDIDATE ───────────────────────────────────────────┐ │
│  │ Full name                                            │ │
│  │ [ Priya Nair                                       ] │ │
│  │ Mobile number            Email address               │ │
│  │ [ +91 98XXXXXX21     ]   [ priya.n@example.com    ]  │ │
│  └──────────────────────────────────────────────────────┘ │
│                                                           │
│  ┌ IDENTIFICATION ──────────────────────────────────────┐ │
│  │ ID proof type            Last 4 digits               │ │
│  │ [ Aadhaar          ▾ ]   •••• [ 7 ][ 4 ][ 1 ][ 2 ]   │ │
│  │ 🛈 Only the last 4 digits are stored. Never record a  │ │
│  │    full ID number.                                   │ │
│  └──────────────────────────────────────────────────────┘ │
│                                                           │
│  ┌ INTERVIEW ───────────────────────────────────────────┐ │
│  │ Date                Start time        Duration       │ │
│  │ [ Mon 15 Dec ▾ ]    [ 09:45 ]         [ 45 ] min     │ │
│  │ ⟶ Expected to end at 10:30                           │ │
│  │ Position applied for     Location / room             │ │
│  │ [ Senior Engineer    ]   [ Room 4B              ]    │ │
│  │ Interviewer                                          │ │
│  │ [ A. Mehta (you) ]   ← Admin: searchable select      │ │
│  └──────────────────────────────────────────────────────┘ │
│                                                           │
│  [ Cancel ]                        [ Register candidate ] │
└──────────────────────────────────────────────────────────┘
```

---

## The computed end time

`expected_end_time = scheduled_start_time + expected_duration` (FR-1.2) is shown live beneath the
time row as `⟶ Expected to end at 10:30`, in mono. It is **never an input** — there is no end-time
field to type into. Changing start or duration updates it immediately, which is also the clearest
possible explanation of why duration matters.

Duration offers quick chips — `30` `45` `60` `90` — plus free numeric entry.

---

## The ID field

Rendered as a permanent `••••` prefix followed by four single-character boxes. This is a design
decision in service of BR-9 and FR-10.4: the form should make it *visibly impossible* to record a
full number, not merely reject one. Paste of a longer string keeps the last four and shows a
caption: "Kept the last 4 digits only."

---

## States

| State | Rendering |
|---|---|
| Field error | Inline, on blur, with icon + message. Submit re-validates everything and focuses the first error |
| Past date | Date field error: "Choose today or a later date." (FR-1.1) |
| Duplicate detected | **Warning**, not a block (FR-1.5): a warning inline alert above the actions — "A candidate with this mobile number is already registered for Mon 15 Dec, 13:00, Room 2A." with `Review existing` (secondary) and `Register anyway` (primary) |
| Submitting | Primary button spinner; form inert |
| Success | Redirect to the candidate list with a toast: "Priya Nair registered for Mon 15 Dec, 09:45." |
| Server refusal | Danger alert at the top of the form, focus moved to it |

---

## Edit mode

Same form, title "Edit registration", with a state banner at the top:

| Visit state | Behaviour |
|---|---|
| `EXPECTED` | Fully editable, including date/time (reschedule). Changing start or duration recomputes the end time. `Cancel registration` (danger, confirm) is available (FR-1.3) |
| Any other state | **Read-only.** The form renders as a detail view with the banner: "This visit is checked in. Registration details can no longer be changed." No edit or cancel control is rendered, for any role including Admin (BR-8) |

The audit trail preserves prior values; the form itself shows only current ones (FR-1.3, FR-9.3).

---

## Cancel confirmation

Modal, danger: "Cancel the registration for **Priya Nair**?" / "This cannot be undone. The
candidate will not be able to check in, and a new registration would be needed if they come."
Actions: `Keep registration` · `Cancel registration` (danger). NFR-4.5.

---

## Responsive

- Below `md`: one field per row; the ID boxes stay on one line; actions become a sticky footer
  with the primary full-width.
- Native date and time pickers are used on touch devices rather than a custom calendar — fewer
  taps, familiar behaviour.
- At gate density this screen is still reachable for an Admin on a tablet; targets grow to 56px.

---

## Accessibility

- Card legends are real `<fieldset>`/`<legend>`; `<h1>` is the page title.
- The computed end time is `aria-live="polite"` so it is announced when duration changes.
- The duplicate warning is `role="alert"` and is reachable before the submit button in tab order.
- The 4-box ID input is a single labelled group (`role="group"`, `aria-labelledby`), with each box
  announced as "digit 1 of 4"; paste and backspace move focus naturally.

---

## Requirement mapping

| Requirement | How |
|---|---|
| FR-1.1 | All eleven fields present with the stated validation; ID type is the fixed six-option list |
| FR-1.2 | End time computed and displayed, never entered |
| FR-1.3 | Edit/reschedule/cancel only while `EXPECTED`; read-only banner afterwards |
| FR-1.4 | Interviewer field fixed to self; searchable only for Admin |
| FR-1.5 | Duplicate produces a warning with an explicit "Register anyway" |
| FR-10.4, BR-9 | No control can hold a full ID number; paste truncates to 4 |
| NFR-4.5 | Cancel goes through a named confirmation |
| Registration spec §6 | Mobile/email format rules are flagged as a build-time decision, not invented here |
