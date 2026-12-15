# 05 — Candidate registration

> Spec: [`../specifications/registration/spec.md`](../specifications/registration/spec.md) ·
> Tests: `../specifications/registration/test-cases.md` · Phase 2
> Depends on: [03 Visits](03-visits.md), [02 Users](02-users.md), [04 Audit](04-audit-trail.md)

The only way a visit comes into existence. **There is no path into the building without one**
(BR-1) — Security cannot register a walk-in.

## Data

Writes the registration attributes of **Visit**: candidate name, mobile, email, ID proof type,
ID proof last 4, position applied for, interview date, scheduled start time, expected duration,
`expected_end_time`, `effective_end_time` (initially equal to it), interview location,
`interviewer_id`, `state` (`EXPECTED`), `extensions_used` (0). Never touches check-in, photo,
overstay or purge fields.

## API

```
POST  /api/visits                 create -> EXPECTED
GET   /api/visits/{id}
PATCH /api/visits/{id}            edit / reschedule — EXPECTED only
POST  /api/visits/{id}/cancel     -> CANCELLED, EXPECTED only
GET   /api/visits/duplicate-check?mobile=&email=&date=   -> {matches: [...]}
```

All FR-1.1 fields are required: candidate full name, mobile, email, ID proof type (Aadhaar / PAN /
Passport / Driving Licence / Voter ID / Other), ID proof last 4 digits, interview date, scheduled
start time, expected duration, position applied for, interview location, interviewer.

## Rules to enforce server-side

- **Interview date is today or later.** A past date is rejected.
- `expected_end_time` is **derived** (`scheduled_start + duration`), never accepted from the
  client. Editing start or duration recomputes it and resets `effective_end_time`.
- **Validation (D-17).** Mobile: strip spaces, hyphens and brackets, keep an optional leading `+`,
  require 10–15 digits, store normalised. Email: one `@`, non-empty local part, dotted domain with
  a 2+ character final label, 254 characters maximum, stored lower-cased. Candidate email is not
  domain-restricted — A6 covers interviewers, not candidates.
- **Last 4 ID digits only.** No field, input, import path or export column anywhere can hold a
  full ID number (BR-9).
- Edit, reschedule and cancel are permitted **only while `EXPECTED`**. After check-in the record is
  immutable for every role including Admin (BR-8).
- An interviewer acts on their own registrations only; Admin on any. Security has none.
- A duplicate mobile or email on the same date produces a **warning that never blocks** (FR-1.5).
- Cancellation is irreversible and requires explicit confirmation.
- Create, edit and cancel each emit their audit event; an edit records which fields changed.

## Implementation steps

1. `services/validation.py` — the mobile and email normalisers from D-17, shared with [02](02-users.md).
2. `services/registration.py` — create, edit, cancel, duplicate-check.
3. `routers/visits.py` — the five routes, each through `deps.load_visit_for_user`.
4. Route create and cancel through `apply_transition`; an edit that leaves the visit in `EXPECTED`
   still emits its audit event with `from_state == to_state`.

## UI

Screens 02 and 03 (`../design/screens/02-interviewer-home.md`, `03-candidate-registration.md`).

- **Interviewer home** `/` — Needs-your-attention, Inside now, Expected today, Completed today.
  Register is the primary CTA. **No check-in or check-out control ever appears** (BR-6).
- **Register / edit** `/register`, `/visits/:id/edit` — single column, four fieldset cards, max
  640 px. End time is computed and read-only. The interviewer field is fixed for an Interviewer and
  a searchable picker for an Admin. The duplicate warning offers *Review existing* or
  *Register anyway*. Cancel goes through a confirmation dialog naming the candidate.

## Tests — `test_registration.py`

- Every required field missing is rejected.
- Mobile normalisation and the 10–15 digit bound; email shape, the 254-character cap and
  lower-casing (D-17).
- A past interview date is rejected; today is accepted.
- The duplicate warning never blocks the submission.
- Edit and cancel after check-in are refused for every role (BR-8).
- An interviewer cannot create a registration naming another interviewer.

## Done when

A registration creates an `EXPECTED` visit with a derived end time, the three mutations are sealed
the moment the visit is checked in, and every change is in the audit trail.
