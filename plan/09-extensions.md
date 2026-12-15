# 09 — Time extensions

> Spec: [`../specifications/extensions/spec.md`](../specifications/extensions/spec.md) ·
> Tests: `../specifications/extensions/test-cases.md` · Phase 3
> Depends on: [03 Visits](03-visits.md), [10 Overstay](10-overstay.md),
> [11 Notifications](11-notifications.md)

A bounded escape valve: exactly 15 minutes, at most twice, and only the interviewer who registered
the visit may use it.

## Data

Reads `state`, `interviewer_id`, `expected_end_time`, `effective_end_time`, `extensions_used`.
Writes `effective_end_time` (+15 min), `extensions_used` (+1, bounded 0–2), `state`
(`-> EXTENDED`), `updated_at`, the `extension granted` audit event, and clears the prompting
notification.

## API

```
POST /api/visits/{id}/extend    no body
```

**There is no duration parameter.** 15 minutes is a server constant, not a client input (BR-4).

## Rules to enforce server-side

- **Exactly 15 minutes** per extension. `effective_end_time = expected_end_time + 15 x n`,
  `n` in `{0, 1, 2}`.
- **At most two per visit** (30 minutes total), enforced server-side even if a stale or tampered
  interface still offers a third (FR-6.3, NFR-3.5).
- **Concurrent extends cannot push the count past 2** — the increment happens under the same row
  lock `apply_transition` takes ([03](03-visits.md)).
- Valid **only from `OVERDUE`**. Refused from every other state.
- **Only the registering interviewer, or an Admin.** Security may never extend, in any state
  (BR-5).
- Once `extensions_used == 2`, or once the visit is `OVERSTAY`, extension is **permanently
  disabled for every role, Admin included**.
- Extending clears the current notification but **never** clears the security dashboard's overstay
  alert — only check-out does that (BR-7).
- Every grant is audited with its timestamp, the acting user and which extension it was (FR-6.7).

## Implementation steps

1. `services/extensions.py` — authorise, check the cap, then `apply_transition` to `EXTENDED` with
   the time and counter update in the same transaction.
2. `routers/visits.py` — the route; ownership through `deps.load_visit_for_user`.
3. Clear the notification for that visit as part of the same transaction.

## UI

The extension control (`../design/components.md` §D), on the interviewer's notification panel and
on screen 02. A fixed **+15 min** button with pips showing usage (`●●○`). At 2 of 2 it is disabled
and states plainly that no extensions remain (FR-6.4). Once the visit reaches `OVERSTAY` the
control is **removed entirely**, not merely disabled.

No custom duration input exists anywhere in the interface, because none exists on the server.

## Tests — `test_extensions.py`

- **AC-6** — the first extension adds exactly 15 minutes, clears the notification, and the count
  reads 1.
- **AC-7** — after the second, the action is disabled and says no extensions remain.
- A third attempt is refused server-side, bypassing the UI entirely.
- Security is refused in every state; a non-owning interviewer is refused (AC-10).
- Refused from `CHECKED_IN`, `EXTENDED`, `OVERSTAY` and every terminal state.
- Two concurrent extends at the cap boundary cannot both succeed.

## Done when

The cap holds under concurrency, the duration cannot be influenced by the client, and only the
right person can use it.
