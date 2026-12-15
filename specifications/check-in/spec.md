# Check-In — Module Specification

> Part of the Visitor & Interview Candidate Tracking System. Derived from `requirement.md` v1.0.

## 1. Purpose

The check-in module is the controlled gate through which every external interview candidate enters the premises. A security guard selects a pre-registered, expected visitor, verifies the person against the registered details and their physical ID, shows the candidate a privacy / consent notice, captures a live photograph at the gate, and confirms arrival. Confirmation moves the visit from `EXPECTED` to `CHECKED_IN` and places the visitor in the authoritative "who is in the building right now" view. The module exists to serve the primary goal of preventing unauthorised entry: there is no path into the building through this system without a prior registration (A1, BR-1), and no check-in without a photograph (BR-2).

## 2. Requirement coverage

| ID | What this module does for it |
|---|---|
| FR-3.1 | Security selects an `EXPECTED` visitor from the security dashboard to begin check-in. |
| FR-3.2 | Presents the registered details (name, ID proof type and last 4 digits, interviewer, location) for guard verification. |
| FR-3.3 | Requires a photograph taken live through the device camera in the browser; no file-upload path is offered or accepted. |
| FR-3.4 | Offers a retake of the captured photo before the guard confirms. |
| FR-3.5 | On confirm, stores the photo reference against the visit, sets state `CHECKED_IN`, records `actual_check_in_time` (server time) and the acting security user. |
| FR-3.6 | Blocks completion of check-in when no photograph has been captured. |
| FR-3.7 | Enforces the grace window: check-in allowed from 60 minutes before scheduled start until end of day on the interview date; outside it, blocked with a clear message. |
| FR-3.8 | Permits check-in only against a visit in state `EXPECTED`. |
| BR-1 | No person can be checked in without a prior interviewer registration. |
| BR-2 | A live gate photograph is mandatory for every check-in. |
| BR-3 | Restates the 60-minutes-before to end-of-day window as a server-enforced rule. |
| BR-6 | Only Security (or Admin) may perform check-in; Interviewers may not. |
| FR-10.3 | Displays the consent / privacy notice at check-in and requires the guard to confirm the candidate was shown it. |
| NFR-1.2 | The flow is fully usable on a phone or tablet browser, in portrait, one-handed. |
| NFR-1.3 | Degrades with a clear, actionable error when camera permission is denied or the camera is unavailable. |
| NFR-2.4 | Photo capture through confirmed check-in completes within 10 seconds. |
| NFR-4.3 | The flow is completable in under 60 seconds by a guard with no technical training. |
| AC-2 | Check-in without a photo is blocked with an explicit "photograph is required" message. |
| AC-3 | After photo and confirm, the visit moves to Inside with photo, check-in time and acting guard recorded. |
| AC-4 | Check-in attempted 90 minutes early is blocked and the 60-minute grace window is explained. |
| §7 | Writes the check-in fields of the Visit record (state, photo reference, check-in time, checked in by) and never image bytes. |
| D-6 | Browser camera on a responsive web app is the capture mechanism; no native app. |
| D-8 | Implements the 60-minute grace-window decision. |
| O-4 | Consent-notice wording is undecided (pending legal / HR sign-off); treated here as configurable text, not fixed copy. |
| O-5 | "End of day" — fixed clock time or per-site configurable — is undecided; the upper bound of the check-in window defers to that decision. |

## 3. Roles and permissions

- **Security** — may capture a photo and check a visitor in, for any of today's expected visitors (§3, BR-6).
- **Admin** — may perform check-in for any visit (§3, BR-6).
- **Interviewer** — may not check anyone in, through the interface or any direct request path (§3, BR-6, NFR-3.2, NFR-3.3).

Authorisation is enforced server-side on every request, never by hiding UI alone (NFR-3.2). Identity and session handling come from the `auth` module; the gate session may use a longer inactivity timeout, which is an open item (O-3).

## 4. Functional behaviour

**Step 1 — Select an expected visitor.** The guard starts from the Expected group of the security dashboard and selects a visitor to check in (FR-3.1). Only visits in state `EXPECTED` are selectable; any other state offers no check-in action, and a check-in request against a non-`EXPECTED` visit is rejected server-side (FR-3.8). There is no walk-in or unregistered-person entry point anywhere in the flow (BR-1, A1, §2.2).

**Step 2 — Verify details.** The check-in screen shows the registered candidate name, ID proof type with the last 4 digits, the registering interviewer, and the interview location, so the guard can compare them with the person at the gate and the physical ID presented (FR-3.2). Only the last 4 digits are ever shown, because only those are stored (BR-9, FR-10.4). No automated identity matching is performed — verification is the guard's human judgement (§2.2).

**Step 3 — Grace-window check.** Check-in is permitted only inside the window that opens 60 minutes before the visit's `scheduled_start_time` and closes at end of day on the `interview_date` (FR-3.7, BR-3, D-8). Stated precisely: an attempt before `scheduled_start_time − 60 minutes`, or after end of day on the interview date, is blocked and the guard is shown a message naming the reason and the window — for an early attempt, that check-in opens 60 minutes before the scheduled start (AC-4). An attempt at exactly 60 minutes before, or at any time between then and the end-of-day boundary, is allowed. A late arrival does not shorten the window: it stays open for the remainder of the interview date however late the candidate is. The window is evaluated against server time (NFR-3.4), both on entering the screen and again at the moment of confirmation, so a check-in that becomes invalid mid-flow is still rejected. **Open item O-5:** whether "end of day" is a fixed clock time or configurable per site is not decided; this module must take that boundary from a single shared definition rather than defining its own, since the `no-show` job depends on the same boundary.

**Step 4 — Consent notice.** The screen displays a consent / privacy notice explaining that a photograph is being taken for security purposes and will be retained for 90 days (FR-10.3). The guard shows it to the candidate and confirms, as an explicit affirmative step, that the candidate has been shown it. That confirmation is a precondition of check-in alongside the photograph. **Open item O-4:** the exact wording requires internal legal / HR sign-off and is not decided here; the notice must be held as configurable text so approved wording can be applied without changing behaviour.

**Step 5 — Live photo capture.** The guard captures a photograph of the person using the device camera directly in the browser (FR-3.3, D-6). Choosing or uploading a pre-existing image file is neither offered nor accepted — the photo must be taken live at the gate (FR-3.3, BR-2). If camera permission is denied or no camera is available, the flow stops with a clear, actionable error telling the guard what to do, rather than failing silently or allowing a photo-less check-in (NFR-1.3). Capture, validation and storage mechanics belong to the `photo-storage` module.

**Step 6 — Retake.** Before confirming, the guard may discard the captured image and take another, as often as needed (FR-3.4). Only the image present at the moment of confirmation is stored against the visit.

**Step 7 — Confirm.** Confirmation is blocked unless a photograph has been captured; attempting it without one produces an explicit message stating that a photograph is required (FR-3.6, AC-2). On a valid confirmation the system, as one atomic action: stores the photograph against the visit as a reference to access-controlled storage (FR-3.5, §7 implementation note, FR-10.5); sets the state to `CHECKED_IN` (§4.1, FR-3.5); records `actual_check_in_time` from server time, never a client-supplied time (FR-3.5, NFR-3.4); and records the acting security user as `checked in by` (FR-3.5). A `checked in` audit event is written with timestamp, acting user and role, and the before / after state (FR-9.3).

**Step 8 — Result.** The visitor leaves the Expected group and appears in the Inside list of the security dashboard with the photo thumbnail on the row (AC-3, FR-2.1, FR-2.2). From `CHECKED_IN` the visit is evaluated against its effective end time for overdue and overstay handling (FR-5.1), and registration details become read-only (BR-8, FR-1.3).

**Operation at the gate.** The sequence is designed for a phone or tablet held in portrait and operated one-handed (NFR-1.2), completable in under 60 seconds by a guard with no technical training (NFR-4.3), with capture through confirmed check-in completing within 10 seconds (NFR-2.4). Labels and blocking messages use plain language and are distinguishable by more than colour alone (NFR-4.4). If the system is unreachable the gate falls back to the documented manual paper register; the app must not block the gate (NFR-4.1, NFR-4.2).

## 5. Data touched

Reads, from the Visit record: candidate name, ID proof type, ID proof last 4, interviewer, interview location, interview date, scheduled start time, expected end time, state.

Writes, to the Visit record: state (`EXPECTED` → `CHECKED_IN`), photo reference, actual check-in time, checked in by, updated at.

Writes, append-only: one `checked in` VisitAuditEvent carrying event type, from / to state, actor and actor role, server timestamp and detail (FR-9.3, NFR-5.1). The guard's confirmation that the consent notice was shown is captured as part of that check-in record (FR-10.3).

Image bytes are never written to the Visit record — the Visit holds only a reference (§7 implementation note). All times are stored in UTC and displayed in local site time (NFR-5.2, A5).

## 6. Rules and constraints

- Check-in is possible only from state `EXPECTED`; no other state has a check-in path (FR-3.8, §4.2).
- No person may be checked in without a prior interviewer registration (BR-1, A1).
- A photograph captured live at the gate is mandatory; no photo, no check-in (BR-2, FR-3.3, FR-3.6).
- Supplying an existing image file in place of a live capture is not permitted (FR-3.3).
- The check-in window runs from 60 minutes before scheduled start to end of day on the interview date, enforced server-side against server time (BR-3, FR-3.7, NFR-3.4).
- Only Security or Admin may check in; Interviewers may not, on any request path (BR-6, NFR-3.2, NFR-3.3).
- The consent / privacy notice must be displayed and its display confirmed by the guard before check-in completes (FR-10.3).
- `actual_check_in_time` is server-set and never accepted from the client (NFR-3.4).
- Full ID numbers are never shown or stored; only the last 4 digits appear on the verification screen (BR-9, FR-10.4).
- Once checked in, registration details become immutable (BR-8, FR-1.3) — enforced by `registration`, relied on here.
- The check-in audit event can never be edited or deleted by any role, including Admin (BR-11, FR-9.4).
- Photographs are held in access-controlled storage and never exposed by a public or guessable URL (FR-10.5); the photo thumbnail shown on the dashboard is served under that control.
- The consent wording (O-4) and the definition of end of day (O-5) remain open and are deliberately not decided in this specification.
- The technology stack, including camera and storage technology, is undecided (O-1); this specification states behaviour and contracts only.

## 7. Dependencies on other modules

- **auth** — authenticates the guard and supplies the role used for server-side authorisation of every check-in request.
- **security-dashboard** — supplies the Expected list from which a visitor is selected, and reflects the resulting move into the Inside list.
- **visits** — owns the Visit record and the state machine; this module requests the `EXPECTED` → `CHECKED_IN` transition.
- **registration** — creates the `EXPECTED` visit and the details shown for verification, and freezes those details after check-in.
- **photo-storage** — performs live capture, validation, EXIF stripping and access-controlled storage, and returns the photo reference stored on the visit.
- **audit-trail** — records the immutable `checked in` event.
- **overstay** — starts evaluating the visit against its effective end time once this module sets `CHECKED_IN`.
- **check-out** — the only path out of the on-premises state this module creates.
- **no-show** — shares the end-of-day boundary (O-5) that closes the check-in window, and claims visits never checked in.
- **scheduler** — runs the time-based and end-of-day jobs bound to that same boundary.
- **data-retention** — purges the photograph and candidate details captured here 90 days after the visit date.

## 8. Acceptance criteria

Restated from §9:

- **AC-2** Security attempts to check in without taking a photo; the system blocks it and states that a photograph is required.
- **AC-3** Security takes a photo and confirms; the visit moves to Inside, the photo is visible on the row, and the check-in time and acting guard are recorded.
- **AC-4** Security attempts check-in 90 minutes before the scheduled start; the system blocks it and explains the 60-minute grace window.

Derived from the requirements this module covers:

- Selecting an expected visitor shows the registered name, ID proof type with last 4 digits, interviewer and location, and never a full ID number (FR-3.2, BR-9).
- No control exists anywhere in the check-in flow to select or upload an existing image file; the only source of the photo is a live capture (FR-3.3).
- A captured photo can be discarded and retaken any number of times before confirmation, and only the final image is stored (FR-3.4).
- A check-in request against a visit in any state other than `EXPECTED` is rejected server-side, including a request made directly rather than through the dashboard (FR-3.8, NFR-3.2).
- A check-in attempt after end of day on the interview date is blocked with a message explaining the window (FR-3.7, BR-3).
- A check-in attempt at exactly 60 minutes before the scheduled start, and at any point between then and the end-of-day boundary, is permitted (FR-3.7).
- The consent / privacy notice is shown on the check-in screen and check-in cannot complete until the guard confirms it was shown to the candidate (FR-10.3).
- An Interviewer's attempt to check a visitor in is denied by the server, whoever registered the visit (BR-6, NFR-3.2).
- `actual_check_in_time` matches server time and is unaffected by the device clock (NFR-3.4, FR-3.5).
- Denying camera permission produces a clear, actionable error and leaves the visit in `EXPECTED` with no partial check-in recorded (NFR-1.3).
- On a phone in portrait, the flow from selecting the visitor to confirmed check-in is completable one-handed in under 60 seconds, with capture-to-confirmation under 10 seconds (NFR-1.2, NFR-2.4, NFR-4.3).
- A completed check-in produces exactly one immutable `checked in` audit event carrying the acting user, their role, server timestamp and the `EXPECTED` → `CHECKED_IN` transition (FR-9.3, FR-9.4).
