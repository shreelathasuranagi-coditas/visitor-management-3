# 08 — Check-out

> Spec: [`../specifications/check-out/spec.md`](../specifications/check-out/spec.md) ·
> Tests: `../specifications/check-out/test-cases.md` · Phase 2
> Depends on: [03 Visits](03-visits.md), [15 Dashboard](15-security-dashboard.md)

How the system learns a candidate has left (D-1). It is also **the only thing that clears an
overstay alert** (BR-7).

## Data

Reads candidate name, photo reference, interviewer, location, state, end times,
`overstay_flagged_at`. Writes `state` (`-> CHECKED_OUT`), `actual_check_out_time`,
`checked_out_by_id`, `updated_at`, and the `checked out` audit event. Total time on premises is
**derived, never stored**.

## API

```
POST /api/visits/{id}/check-out    {confirm: true}
```

## Rules to enforce server-side

- Permitted from **all four on-premises states** — `CHECKED_IN`, `OVERDUE`, `EXTENDED` and
  `OVERSTAY`. Escalation never blocks an exit.
- Refused from `EXPECTED`, `CANCELLED`, `NO_SHOW` and an already `CHECKED_OUT` visit, with a clear
  message.
- **`CHECKED_OUT` is terminal.** A visit cannot be reopened by anyone; a returning candidate needs
  a new registration.
- Only Security and Admin may check out. An Interviewer is refused regardless of who registered
  the visit (BR-6).
- Explicit confirmation is required, to prevent an accidental tap (FR-4.2, NFR-4.5).
- `actual_check_out_time` is server-set.
- Checking out an `OVERSTAY` visit **closes the escalation**: the red alert clears from the
  dashboard and the resolution is recorded in the `checked out` audit event's detail (FR-4.5).
- Any outstanding notification for the visit is marked read — the matter is closed
  ([11](11-notifications.md)).

## Implementation steps

1. `services/check_out.py` — eligibility, then `apply_transition` plus the notification clear in
   one transaction.
2. `routers/gate.py` — the route, behind `require_role("SECURITY", "ADMIN")`.

## UI

Screen 07, an overlay on `/gate` and on the detail drawer
(`../design/screens/07-check-out.md`). A confirmation modal naming the candidate, with their
photo, time in, and duration on premises. The `OVERSTAY` variant adds a line saying this clears the
overstay alert.

Cancel is default-focused, the danger action sits on the right, and **Enter-to-confirm is
deliberately disabled**. There is no undo, no bulk check-out and no reopen — because none of those
exist on the server either.

## Tests — `test_check_out.py`

- Succeeds from each of the four on-premises states.
- Refused from `EXPECTED`, `CANCELLED`, `NO_SHOW` and `CHECKED_OUT`.
- An Interviewer is refused, including for their own visit.
- **AC-9** — checking out an `OVERSTAY` visit clears the alert and the full sequence reads
  correctly in the audit trail.
- Outstanding notifications for the visit are cleared.
- `actual_check_out_time` comes from the server, not the request.

## Done when

A visitor can always be let out, from any state they can be in while inside, and the act is
irreversible and fully recorded.
