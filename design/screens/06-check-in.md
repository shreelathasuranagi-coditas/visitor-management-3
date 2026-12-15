# 06 — Check-in flow (Verify → Consent → Photo)

**Route:** `/gate/check-in/:id` · **Roles:** Security, Admin. Interviewer has no path ·
**Source:** FR-3.1–FR-3.8, FR-10.3, FR-10.5, BR-1, BR-2, BR-3, BR-6, NFR-1.3, NFR-2.4, NFR-4.3

---

## Purpose

The controlled gate. Under 60 seconds, one hand, no training (NFR-4.3). Three steps, in order,
none skippable, with the photograph as a hard gate (BR-2).

This flow is designed for the phone first and the desktop second — the reverse of every other
screen in the product.

---

## Shape

Full-screen on mobile, a centred 560px sheet on desktop. A 3-dot stepper at the top; the primary
action pinned to a sticky footer inside the thumb zone, full width, 56px.

```
┌───────────────────────────────────────┐
│ ←  Check in              Step 1 of 3  │
│ ●━━━━━○━━━━━○  Verify · Consent · Photo│
├───────────────────────────────────────┤
│                                       │
│  Priya Nair                           │
│  Senior Engineer                      │
│                                       │
│  ID proof        Aadhaar ••••7412     │
│  Interviewer     A. Mehta             │
│  Location        Room 4B              │
│  Scheduled       09:45 → 10:30        │
│                                       │
│  🛈 Check the person in front of you    │
│     against these details and their    │
│     physical ID.                       │
│                                       │
├───────────────────────────────────────┤
│  [        Details match →         ]   │ sticky
└───────────────────────────────────────┘
```

---

## Step 1 — Verify (FR-3.2)

Shows the registered details the guard needs to compare against the person and their physical ID:
name, position, **ID proof type with last 4 digits only**, interviewer, location, scheduled times.

Values are large (18px) and labels small; the name is the largest thing on the screen.

No full ID number appears, because none is stored (BR-9, FR-10.4). No automated matching happens —
verification is the guard's judgement (§2.2), and the copy says so rather than implying the system
has checked anything.

---

## Step 2 — Consent (FR-10.3)

```
┌───────────────────────────────────────┐
│  🛡  Privacy notice                    │
│  ┌─────────────────────────────────┐  │
│  │ <configured notice text, ~6     │  │
│  │  lines, scrollable if longer>   │  │
│  └─────────────────────────────────┘  │
│  ☐ I have shown this notice to the    │
│    candidate.                          │
├───────────────────────────────────────┤
│  [     Continue to photo →        ]   │ disabled until ticked
└───────────────────────────────────────┘
```

The notice explains that a photograph is being taken for security purposes and retained for 90
days. **Its exact wording is configuration, pending legal/HR sign-off (O-4)** — the design
reserves the block and renders whatever is configured, with scrolling if the approved copy runs
longer.

The confirmation is a checkbox, not a switch: it affirms an event, not a setting. It is a
precondition of check-in alongside the photograph.

---

## Step 3 — Photo (FR-3.3–FR-3.6)

```
┌───────────────────────────────────────┐
│          live camera preview          │
│        ( 4:3, soft oval guide )       │
│                                       │
│                                       │
│                                       │
│                  ◉                    │  72px capture, thumb zone
│        Take the photo at the gate     │
└───────────────────────────────────────┘

after capture:

┌───────────────────────────────────────┐
│            captured still             │
│                                       │
│  [ ↺ Retake ]      [ ✓ Check in ]     │
└───────────────────────────────────────┘
```

- **Live capture only.** There is no file input, no "choose photo", no drag target anywhere in
  this flow — FR-3.3 forbids a pre-existing image, so the affordance simply does not exist.
- **Retake is unlimited** (FR-3.4); only the image present at confirmation is stored.
- Capture → confirmed check-in is budgeted under 10 seconds (NFR-2.4): no filters, no crop, no
  compression dialog.

### Camera unavailable or permission denied (NFR-1.3)

The preview is replaced by an error panel — not a silent failure, and never a path around the
photo:

> **Can't use the camera**
> This browser isn't allowed to use the camera. Open the site permissions and allow camera access,
> then reload.
> A photograph is required, so this visitor can't be checked in until the camera works.
> `[ Try again ]  [ Back to the gate list ]`

The visit stays `EXPECTED`; nothing partial is written.

---

## Confirming (FR-3.5)

One action, one atomic result: the photo is stored as an access-controlled reference, the state
becomes `CHECKED_IN`, `actual_check_in_time` is server time, and the acting guard is recorded.

Success → return to `/gate` with the row now in **Inside**, carrying the thumbnail, and a toast:
"Priya Nair checked in at 09:52." (AC-3)

---

## Blocking states

| Condition | Rendering |
|---|---|
| No photo captured | The `Check in` button does not appear until a still exists; attempting to continue shows "A photograph is required to check in." (FR-3.6, AC-2) |
| Consent not ticked | `Continue to photo` disabled with the reason beside it |
| More than 60 minutes before start | The flow refuses to open. Inline danger on the dashboard row and on direct navigation: "Check-in opens at **09:00**, 60 minutes before the scheduled start of 10:00." (FR-3.7, AC-4) |
| After end of day on the interview date | "Check-in closed for Mon 15 Dec." The boundary comes from the single shared end-of-day definition (O-5) |
| Visit no longer `EXPECTED` | "This visitor is already checked in." with a link to their row (FR-3.8) |
| Window lapses mid-flow | Confirmation is refused server-side and the screen explains why; the window is re-evaluated at confirmation, not only on entry |
| Session expired mid-flow | Returned to sign-in; the capture is discarded and no partial check-in is written (auth spec §4) |

---

## Responsive & ergonomics (NFR-1.2, NFR-4.3)

- Portrait-first. The capture button and the primary action both sit in the lower third.
- Nothing destructive sits adjacent to the primary action.
- Targets are 56px throughout; the back arrow is the only small control and is top-left, away from
  the thumb.
- On desktop the same three steps render in a centred sheet with the preview at 4:3; keyboard
  users can reach capture, retake and confirm in tab order.

---

## Accessibility

- Each step is a landmark with its own `<h1>`; the stepper is `aria-label="Step 2 of 3, Consent"`.
- The camera preview carries a text alternative describing its purpose; capture announces
  "Photo captured. Review, retake, or check in."
- Errors are `role="alert"` and take focus.
- The flow is fully keyboard operable, including capture (Space on the focused capture button).

---

## Requirement mapping

| Requirement | How |
|---|---|
| FR-3.1, FR-3.8 | Entered only from an `EXPECTED` row; other states refuse |
| FR-3.2 | Step 1 shows exactly the stated verification fields, last-4 only |
| FR-3.3 | Live camera only; no upload control exists |
| FR-3.4 | Unlimited retake before confirmation |
| FR-3.5 | Atomic confirm: photo reference, state, server time, acting guard |
| FR-3.6, AC-2 | Confirm is unreachable without a photograph, with an explicit message |
| FR-3.7, AC-4, BR-3 | Grace window enforced on entry and at confirmation, with the window named in the message |
| FR-10.3, O-4 | Consent block with guard confirmation; copy is configuration |
| FR-10.5 | Photo stored by reference, served access-controlled |
| NFR-1.3 | Clear, actionable camera-failure panel with no bypass |
| NFR-2.4, NFR-4.3 | Three steps, no optional work, actions in the thumb zone |
| BR-6 | Interviewers have no entry point and are refused server-side |
