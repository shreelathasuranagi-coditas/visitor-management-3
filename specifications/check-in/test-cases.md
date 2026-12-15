# Check-in with photo capture — Test Cases

> Derived from `specifications/check-in/spec.md` and `requirement.md` v1.0.
> No implementation exists yet (O-1 open), so cases are written against stated behaviour
> and contracts only.

## Conventions

- **Type** — Positive, Negative, Boundary, Security, or Open (blocked on an undecided item).
- **Traces** — the source id in `requirement.md`, or the spec's §8 derived criteria.
- The **check-in window** opens at `scheduled_start_time − 60 minutes` and closes at end of
  day on the `interview_date` (FR-3.7, BR-3). The end-of-day boundary itself is **open (O-5)**.

## Global preconditions

- Active accounts: security S1, admin A1, interviewers I1 (owner of V1) and I2.
- Visit V1 is `EXPECTED`, interview date today, scheduled start 10:00, duration 45 minutes.
- The gate device has a working camera unless a case says otherwise.

---

## 1. Selecting a visitor and verifying details

### TC-CIN-001 — Guard selects an EXPECTED visitor from the dashboard
**Type:** Positive · **Traces:** FR-3.1

**Steps**
1. As S1, open the gate dashboard and select V1 from the Expected group.

**Expected result**
- The check-in screen opens for V1.

### TC-CIN-002 — Verification screen shows the registered details for human comparison
**Type:** Positive · **Traces:** FR-3.2, §8 derived

**Steps**
1. Open the check-in screen for V1.

**Expected result**
- Shows candidate name, ID proof type with the last 4 digits, registering interviewer,
  and interview location.

### TC-CIN-003 — Only the last 4 ID digits are shown, never a full number
**Type:** Security · **Traces:** BR-9, FR-10.4, §8 derived

**Steps**
1. Inspect the ID proof field on the check-in screen and in the underlying response.

**Expected result**
- At most 4 digits appear anywhere — on screen and in the data behind it.

### TC-CIN-004 — No automated identity matching is performed
**Type:** Negative · **Traces:** §2.2

**Steps**
1. Complete a check-in and observe whether the photo is compared against the ID.

**Expected result**
- No facial recognition or automated matching occurs; verification is the guard's
  human judgement.

### TC-CIN-005 — Only EXPECTED visits offer a check-in action
**Type:** Negative · **Traces:** FR-3.8, §4 Step 1

**Steps**
1. As S1, view visits in `CHECKED_IN`, `OVERDUE`, `CHECKED_OUT`, `CANCELLED` and `NO_SHOW`.

**Expected result**
- None offers a check-in action.

### TC-CIN-006 — A direct check-in request against a non-EXPECTED visit is rejected
**Type:** Security · **Traces:** FR-3.8, NFR-3.2, §8 derived

**Steps**
1. As S1, send a check-in request for a `CHECKED_IN` visit directly, bypassing the dashboard.
2. Repeat for `CHECKED_OUT`, `CANCELLED` and `NO_SHOW`.

**Expected result**
- All rejected server-side; no state changes and no photograph is stored.

### TC-CIN-007 — There is no walk-in or unregistered-person entry point
**Type:** Security · **Traces:** BR-1, A1, §2.2

**Steps**
1. As S1, search the entire check-in flow for any way to check in a person with no
   existing registration.

**Expected result**
- No such path exists in the interface or on any request path. No record, no entry.

---

## 2. Grace window (FR-3.7 / BR-3)

### TC-CIN-008 — Check-in 90 minutes before scheduled start is blocked with the window explained
**Type:** Negative · **Traces:** **AC-4**, FR-3.7, BR-3

**Preconditions:** Server time is 08:30; V1's scheduled start is 10:00.

**Steps**
1. As S1, attempt to check V1 in.

**Expected result**
- Blocked. The message names the reason and states that check-in opens 60 minutes before
  the scheduled start.
- V1 remains `EXPECTED`; no photograph is stored.

### TC-CIN-009 — Check-in at exactly 60 minutes before start is allowed (lower boundary)
**Type:** Boundary · **Traces:** FR-3.7, §8 derived

**Preconditions:** Server time is exactly 09:00; scheduled start 10:00.

**Steps**
1. As S1, complete check-in with a photograph.

**Expected result**
- Permitted. The boundary is inclusive.

### TC-CIN-010 — Check-in just inside the lower boundary is allowed
**Type:** Boundary · **Traces:** FR-3.7

**Preconditions:** Server time is 09:01.

**Steps**
1. Complete check-in.

**Expected result**
- Permitted.

### TC-CIN-011 — Check-in just outside the lower boundary is blocked
**Type:** Boundary · **Traces:** FR-3.7, BR-3

**Preconditions:** Server time is 08:59.

**Steps**
1. Attempt check-in.

**Expected result**
- Blocked with the 60-minute window explained.

### TC-CIN-012 — A late arrival may still check in later the same day
**Type:** Positive · **Traces:** FR-3.7, §4 Step 3

**Preconditions:** Server time is several hours after the 10:45 expected end, still on the
interview date and before end of day.

**Steps**
1. As S1, check V1 in.

**Expected result**
- Permitted. Lateness does not shorten the window; it stays open for the remainder of
  the interview date.

### TC-CIN-013 — Check-in after end of day on the interview date is blocked
**Type:** Negative · **Traces:** FR-3.7, BR-3, §8 derived

**Steps**
1. Advance server time past end of day on V1's interview date.
2. Attempt check-in.

**Expected result**
- Blocked with a message explaining the window.
- **Open (O-5):** the exact end-of-day boundary is undecided, so no specific clock time
  is asserted — only that the boundary is enforced.

### TC-CIN-014 — The end-of-day boundary comes from one shared definition
**Type:** Open · **Traces:** O-5, §4 Step 3

**Steps**
1. Change the end-of-day definition.
2. Observe both the check-in window closing time and the `no-show` job boundary.

**Expected result**
- Both move together. This module takes the boundary from a single shared definition
  rather than defining its own.
- **Blocked on O-5** for the value itself.

### TC-CIN-015 — The window is re-evaluated at the moment of confirmation
**Type:** Boundary · **Traces:** FR-3.7, NFR-3.4, §4 Step 3

**Steps**
1. Open the check-in screen while inside the window.
2. Let server time cross the end-of-day boundary while the screen is open.
3. Confirm the check-in.

**Expected result**
- Rejected. The window is checked both on entering the screen and again at confirmation,
  so a check-in that becomes invalid mid-flow is still refused.

### TC-CIN-016 — The window is evaluated against server time, not the device clock
**Type:** Security · **Traces:** NFR-3.4, FR-3.7

**Steps**
1. Set the gate device clock to a time inside the window while server time is outside it.
2. Attempt check-in.

**Expected result**
- Blocked. The device clock has no effect on the decision.

---

## 3. Consent notice (FR-10.3)

### TC-CIN-017 — The consent notice is displayed on the check-in screen
**Type:** Positive · **Traces:** FR-10.3, §8 derived

**Steps**
1. Open the check-in screen.

**Expected result**
- A consent / privacy notice is shown explaining that a photograph is being taken for
  security purposes and retained for 90 days.

### TC-CIN-018 — Check-in cannot complete until the guard confirms the notice was shown
**Type:** Negative · **Traces:** FR-10.3, §8 derived

**Steps**
1. Capture a photograph but do not confirm the consent notice.
2. Attempt to confirm check-in.

**Expected result**
- Blocked. The confirmation is an explicit affirmative step and a precondition of
  check-in alongside the photograph.

### TC-CIN-019 — The notice confirmation is captured in the check-in record
**Type:** Positive · **Traces:** FR-10.3, §5

**Steps**
1. Complete a check-in.
2. As A1, inspect the check-in record and audit event.

**Expected result**
- The guard's confirmation that the notice was shown is captured as part of the
  check-in record.

### TC-CIN-020 — Notice wording is configurable text
**Type:** Open · **Traces:** O-4, §4 Step 4

**Steps**
1. Change the configured notice wording and reopen the check-in screen.

**Expected result**
- The new wording is displayed with no change in behaviour.
- **Blocked on O-4** for the approved copy, which needs legal / HR sign-off; no specific
  wording is asserted.

---

## 4. Photo capture (FR-3.3 / FR-3.4 / FR-3.6)

### TC-CIN-021 — Check-in without a photograph is blocked with an explicit message
**Type:** Negative · **Traces:** **AC-2**, FR-3.6, BR-2

**Steps**
1. Open check-in for V1, confirm the consent notice, capture no photograph.
2. Attempt to confirm.

**Expected result**
- Blocked, with a message explicitly stating that a photograph is required.
- V1 remains `EXPECTED`; no `actual_check_in_time` is recorded.

### TC-CIN-022 — No control exists to select or upload an existing image file
**Type:** Security · **Traces:** FR-3.3, BR-2, §8 derived

**Steps**
1. Inspect every control in the check-in flow for a file chooser or upload path.
2. Attempt to supply an existing image file directly in the check-in request.

**Expected result**
- No file-selection control is offered, and a supplied file is not accepted.
  The only source of the photo is a live capture at the gate.

### TC-CIN-023 — A captured photo can be retaken any number of times before confirming
**Type:** Positive · **Traces:** FR-3.4, §8 derived

**Steps**
1. Capture a photo, discard it, capture again — repeat several times.
2. Confirm check-in.

**Expected result**
- Retake is available each time, and only the image present at the moment of
  confirmation is stored against the visit.

### TC-CIN-024 — Denied camera permission produces a clear, actionable error
**Type:** Negative · **Traces:** NFR-1.3, §8 derived

**Steps**
1. Deny camera permission in the browser and open the check-in screen.

**Expected result**
- A clear, actionable error tells the guard what to do.
- The flow stops; V1 stays `EXPECTED` with no partial check-in recorded and no
  photo-less check-in offered.

### TC-CIN-025 — No available camera produces the same clear failure
**Type:** Negative · **Traces:** NFR-1.3

**Steps**
1. Open the check-in screen on a device with no camera.

**Expected result**
- A clear, actionable error; no silent failure and no path to complete check-in.

---

## 5. Confirmation and its effects (FR-3.5)

### TC-CIN-026 — Valid confirmation moves the visit to Inside with photo, time and guard recorded
**Type:** Positive · **Traces:** **AC-3**, FR-3.5, FR-2.1, FR-2.2

**Steps**
1. As S1, verify details, confirm the notice, capture a photo, and confirm check-in.

**Expected result**
- State becomes `CHECKED_IN`.
- The photograph is stored as a reference to access-controlled storage.
- `actual_check_in_time` is server time; `checked in by` is S1.
- V1 leaves the Expected group and appears in the Inside list with the photo thumbnail
  on its row.

### TC-CIN-027 — Confirmation is atomic
**Type:** Boundary · **Traces:** FR-3.5, §4 Step 7

**Steps**
1. Interrupt the confirmation mid-way (for example, by a network failure).

**Expected result**
- Either all of (photo stored, state set, time recorded, guard recorded) take effect, or
  none do. No partial check-in is left behind.

### TC-CIN-028 — actual_check_in_time is server time, unaffected by the device clock
**Type:** Security · **Traces:** NFR-3.4, FR-3.5, §8 derived

**Steps**
1. Set the device clock well off true time and complete a check-in.
2. Inspect the recorded time.

**Expected result**
- The recorded time matches server time; the client value has no effect.

### TC-CIN-029 — Image bytes are never written to the Visit record
**Type:** Positive · **Traces:** §7 implementation note, FR-10.5

**Steps**
1. Complete a check-in and inspect the Visit record.

**Expected result**
- The visit holds only a photo reference, never the image bytes.

### TC-CIN-030 — The photo is not reachable by a public or guessable URL
**Type:** Security · **Traces:** FR-10.5

**Steps**
1. Obtain the photo reference and request the image while signed out, and as a user with
   no permission to view that visit.

**Expected result**
- Both refused. The thumbnail on the dashboard is served under the same access control.

### TC-CIN-031 — Check-in writes exactly one immutable audit event
**Type:** Positive · **Traces:** FR-9.3, FR-9.4, §8 derived

**Steps**
1. Complete a check-in.
2. As A1, read the visit's audit trail; then attempt to edit or delete the event.

**Expected result**
- Exactly one *checked in* event with event type, server timestamp, acting user S1,
  actor role `SECURITY`, and the `EXPECTED` → `CHECKED_IN` transition.
- The edit and delete attempts are refused, including for Admin.

### TC-CIN-032 — After check-in the visit is evaluated for overdue and registration is frozen
**Type:** Positive · **Traces:** FR-5.1, BR-8, FR-1.3, §4 Step 8

**Steps**
1. Complete a check-in.
2. As I1, attempt to edit the registration.
3. Let `effective_end_time` pass without check-out.

**Expected result**
- The edit is refused (details are now read-only).
- The visit is evaluated against its effective end time and becomes `OVERDUE`.

---

## 6. Authorisation

### TC-CIN-033 — An interviewer cannot check anyone in, including their own candidate
**Type:** Security · **Traces:** BR-6, NFR-3.2, NFR-3.3, §8 derived

**Steps**
1. As I1, attempt to check in V1 (which I1 registered), through the interface and by a
   direct request.

**Expected result**
- Denied by the server in both paths, whoever registered the visit.

### TC-CIN-034 — Admin may check a visitor in
**Type:** Positive · **Traces:** §3, BR-6

**Steps**
1. As A1, complete a check-in for V1.

**Expected result**
- Succeeds, recording A1 as `checked in by` with actor role `ADMIN`.

### TC-CIN-035 — Security may check in any of today's expected visitors
**Type:** Positive · **Traces:** §3

**Steps**
1. As S1, check in a visit registered by I1 and another registered by I2.

**Expected result**
- Both succeed. Security is not scoped to a single interviewer.

### TC-CIN-036 — An expired gate session cannot complete a check-in
**Type:** Security · **Traces:** `auth` §8-7, FR-3.5

**Steps**
1. Begin a check-in, let the session expire, then confirm.

**Expected result**
- Refused; V1 remains `EXPECTED` with no photograph stored. The gate flow fails safe.

---

## 7. Gate usability and resilience

### TC-CIN-037 — The flow is completable one-handed in portrait in under 60 seconds
**Type:** Positive · **Traces:** NFR-1.2, NFR-4.3, §8 derived

**Steps**
1. On a phone in portrait orientation, time a guard with no technical training performing
   select → verify → consent → capture → confirm, using one hand.

**Expected result**
- Completed in under 60 seconds without rotating the device or using two hands.

### TC-CIN-038 — Capture to confirmed check-in completes within 10 seconds
**Type:** Boundary · **Traces:** NFR-2.4, §8 derived

**Steps**
1. Time from pressing capture to the confirmed check-in being recorded.

**Expected result**
- Under 10 seconds.

### TC-CIN-039 — Blocking messages are plain and not distinguished by colour alone
**Type:** Positive · **Traces:** NFR-4.4

**Steps**
1. Trigger the no-photo block, the early-window block and the camera-denied error.
2. View each in greyscale.

**Expected result**
- Each message is plain-language and carries an icon plus text, remaining
  distinguishable without colour.

### TC-CIN-040 — The app being unreachable does not block the gate
**Type:** Negative · **Traces:** NFR-4.1, NFR-4.2

**Steps**
1. Make the system unreachable from the gate device.

**Expected result**
- The failure is evident to the guard so they can fall back to the documented manual
  paper register. No visit is left in a partial state.
- *The fallback procedure itself is documented outside the app and is not tested here.*

---

## Traceability

| Source | Covered by |
|---|---|
| AC-2 | TC-CIN-021 |
| AC-3 | TC-CIN-026 |
| AC-4 | TC-CIN-008 |
| FR-3.1 | TC-CIN-001 |
| FR-3.2 | TC-CIN-002, 003 |
| FR-3.3 / BR-2 | TC-CIN-021, 022 |
| FR-3.4 | TC-CIN-023 |
| FR-3.5 | TC-CIN-026, 027, 028 |
| FR-3.6 | TC-CIN-021 |
| FR-3.7 / BR-3 | TC-CIN-008–016 |
| FR-3.8 / BR-1 | TC-CIN-005, 006, 007 |
| FR-9.3 / FR-9.4 | TC-CIN-031 |
| FR-10.3 | TC-CIN-017, 018, 019 |
| FR-10.4 / BR-9 | TC-CIN-003 |
| FR-10.5 | TC-CIN-029, 030 |
| BR-6 | TC-CIN-033, 034, 035 |
| BR-8 | TC-CIN-032 |
| NFR-1.2 / NFR-4.3 | TC-CIN-037 |
| NFR-1.3 | TC-CIN-024, 025 |
| NFR-2.4 | TC-CIN-038 |
| NFR-3.2 / NFR-3.3 | TC-CIN-006, 033 |
| NFR-3.4 | TC-CIN-016, 028 |
| NFR-4.1 / NFR-4.2 | TC-CIN-040 |
| NFR-4.4 | TC-CIN-039 |
| O-4 (open) | TC-CIN-020 |
| O-5 (open) | TC-CIN-013, 014 |
