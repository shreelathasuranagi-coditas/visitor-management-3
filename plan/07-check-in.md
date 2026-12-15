# 07 — Check-in

> Spec: [`../specifications/check-in/spec.md`](../specifications/check-in/spec.md) ·
> Tests: `../specifications/check-in/test-cases.md` · Phase 2
> Depends on: [03 Visits](03-visits.md), [06 Photo storage](06-photo-storage.md),
> [15 Dashboard](15-security-dashboard.md)

The gate moment. Four preconditions, all enforced server-side, then one atomic commit.

## Data

Reads candidate name, ID proof type and last 4, interviewer, location, interview date, scheduled
start, state. Writes `state` (`EXPECTED -> CHECKED_IN`), `photo_ref`, `actual_check_in_time`,
`checked_in_by_id`, `updated_at`, and the `checked in` audit event.

## API

```
GET  /api/visits/{id}/check-in-context  -> verification fields, window_open, reason, consent text
POST /api/visits/{id}/check-in          multipart: photo + consent_shown=true
```

## The four preconditions, in order

1. **The visit is `EXPECTED`.** There is no path to check in a person who was never registered
   (FR-3.8, BR-1), and none to re-check-in anyone.
2. **The grace window is open** — from `scheduled_start - 60 min` until `END_OF_DAY` on the
   interview date (FR-3.7, BR-3, D-14). Evaluated against server time **both on entering the
   screen and again at the moment of confirmation**, so a check-in that becomes invalid mid-flow is
   still refused. Exactly 60 minutes before is allowed. A late arrival does not shorten the window;
   it stays open for the rest of the interview date.
3. **Consent was shown** — `consent_shown` is true (FR-10.3). The notice text is D-13, served from
   config.
4. **A photograph is present** (FR-3.6, BR-2). No photo, no check-in.

Then, in one transaction: store the photo, transition to `CHECKED_IN`, set `actual_check_in_time`
to server time, record the acting Security user, append the audit event.

## Rules to enforce server-side

- Only Security and Admin may check in; an Interviewer is refused regardless of whose visit it is
  (BR-6).
- `actual_check_in_time` is server-set; a client-supplied time is never accepted (NFR-3.4).
- Only the last 4 ID digits are ever displayed — there is no full number to show.
- Once checked in, the registration is immutable (BR-8).
- An expired session may not silently complete a check-in — the gate flow fails safe.

## Implementation steps

1. `services/check_in.py` — the precondition chain above, then the atomic commit.
2. `routers/gate.py` — the two routes, behind `require_role("SECURITY", "ADMIN")`.
3. Window maths reads `END_OF_DAY` from config — **the same value the no-show job uses**
   ([13](13-no-show.md)), so the two can never disagree.

## UI

Screen 06, `/gate/check-in/:id` (`../design/screens/06-check-in.md`). Three-step linear stepper —
**Verify, Consent, Photo** — portrait-first, with a sticky 56 px footer action and the whole flow
completable in under 60 seconds by an untrained guard (NFR-4.3).

- *Verify* shows the registered details for the guard to compare against the person and their
  physical ID. No automated matching.
- *Consent* renders the configured notice; Continue stays disabled until the checkbox is ticked.
- *Photo* is the capture sheet from [06](06-photo-storage.md), with unlimited retakes.

Blocked states each get an explicit message: no photo, consent unticked, outside the window (naming
the window), already checked in, camera denied. Session expiry mid-flow discards the capture.

## Tests — `test_check_in.py`

- **AC-2** — confirming with no photo is blocked and says a photograph is required.
- **AC-4** — an attempt 90 minutes early is blocked and explains the 60-minute window.
- Boundary: exactly 60 minutes before is allowed; one second earlier is not.
- After `END_OF_DAY` on the interview date is refused.
- **AC-3** — success records the server time and the acting guard, and stores the photo.
- A non-`EXPECTED` visit is refused; an Interviewer is refused.
- A window that closes between screen entry and confirmation still refuses.
- The consent flag is mandatory.

## Done when

All four preconditions are enforced on the server, the happy path completes inside 10 seconds, and
nothing partial is ever left behind when one of them fails.
