# 10 — Overstay detection & escalation

> Spec: [`../specifications/overstay/spec.md`](../specifications/overstay/spec.md) ·
> Tests: `../specifications/overstay/test-cases.md` · Phase 3
> Depends on: [03 Visits](03-visits.md), [12 Scheduler](12-scheduler.md),
> [11 Notifications](11-notifications.md)

The feature that makes the whole product work: noticing that somebody has not left.

## Data

Reads `state`, `expected_end_time`, `effective_end_time`, `extensions_used`,
`actual_check_out_time`, `interviewer_id`. Writes `state`, `overstay_flagged_at`,
`overstay_acknowledged_by_id`, `updated_at`, and the `marked overdue`, `marked overstay` and
`overstay acknowledged` audit events.

## The evaluation

Driven by [12 Scheduler](12-scheduler.md), which hands this feature every visit currently on
premises (`CHECKED_IN`, `EXTENDED`, `OVERDUE`). For each one whose `effective_end_time` has passed:

| Condition | Result |
|---|---|
| `extensions_used < 2` | `-> OVERDUE`, amber on the dashboard, an `OVERDUE` notification to the registering interviewer |
| `extensions_used == 2` | `-> OVERSTAY`, `overstay_flagged_at` set, pinned red, a `FINAL_OVERSTAY` notification, extension permanently disabled |

`effective_end_time` is **re-read every evaluation, never cached** — an extension granted a second
ago must be seen.

## API

```
POST /api/visits/{id}/acknowledge-overstay    Security / Admin
```

## Rules to enforce server-side

- **Idempotent.** A visit already `OVERDUE` for the same end time is not re-flagged and raises no
  second notification. A run that finds nothing newly elapsed changes nothing. This is what makes
  the sweep safe to run every 20 seconds.
- Detection fires **within 1 minute** of the effective end time elapsing (NFR-2.3, AC-5); the
  dashboard reflects it within 30 seconds of the change (NFR-2.2).
- A visit may re-enter `OVERDUE` after an extension lapses — up to three overdue-family
  notifications across its life (two `OVERDUE`, one `FINAL_OVERSTAY`).
- **Acknowledgement records that Security is acting on the alert and nothing more.** It does not
  change state, clear the alert or unpin the row (FR-7.4). There is **no dismiss and no snooze**,
  for any role. Only check-out closes it (BR-7).
- `OVERDUE` is amber, `OVERSTAY` is red, and both carry an icon and plain words — never colour
  alone (NFR-4.4).
- Check-out remains permitted from `OVERSTAY` throughout.
- A purged visit is never evaluated.

## Implementation steps

1. `services/overstay.py` — `evaluate(visits)`, returning what it changed, plus `acknowledge()`.
2. Both transitions go through `apply_transition`; the system is the actor, so `actor_id` is null
   and `actor_role` records the job.
3. Notifications are raised by [11](11-notifications.md) in the same transaction.

## UI

The overstay banner and row treatment on screen 05
(`../design/screens/05-security-dashboard.md`). `OVERSTAY` rows are pinned above everything else
in the Inside group, red, labelled in words, showing the elapsed overdue duration. The banner
offers **Acknowledge and nothing else** — the design must not even suggest a dismiss control
exists. A new overstay is announced `aria-live="assertive"`.

## Tests — `test_overstay.py`

- **AC-5** — `OVERDUE` within a minute of the end time, with a notification to the right
  interviewer.
- **AC-8** — with both extensions used, `OVERSTAY`, pinned, with a final notification.
- Re-running the sweep produces no duplicate transition, event or notification.
- An extension granted mid-sweep is seen on the next evaluation.
- Acknowledge records the actor and audits, but leaves state, alert and pinning untouched.
- No role can clear the alert by any route other than check-out.

## Done when

An elapsed visit is flagged within a minute, repeated sweeps are harmless, and the alert cannot be
made to go away except by the visitor actually leaving.
