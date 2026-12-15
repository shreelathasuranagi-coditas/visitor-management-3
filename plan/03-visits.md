# 03 — Visits & the state machine

> Spec: [`../specifications/visits/spec.md`](../specifications/visits/spec.md) ·
> Tests: `../specifications/visits/test-cases.md` · Phase 1
> Depends on: [00 Foundations](00-foundations.md), [01 Auth](01-auth.md),
> [04 Audit trail](04-audit-trail.md)

**The most important plan in the set.** This is the single choke point through which every
lifecycle change passes. Build it before anything that changes a visit.

## Data

Owns **Visit** in full — see [00 Foundations §4](00-foundations.md#4-data-model) for the field
list. Owns the eight states and the legal moves between them.

## The choke point

No feature writes `Visit.state` directly. Every one of them calls:

```python
apply_transition(session, visit, to_state, actor, event_type, detail=None) -> Visit
```

which, inside one transaction:

1. Checks the move is in the legal-transition table below.
2. Checks the actor's role may cause it.
3. Re-reads the row under a write lock (SQLite `BEGIN IMMEDIATE`) so two concurrent requests
   cannot both succeed — exactly one wins, the other is refused as illegal from the resulting
   state.
4. Sets server-side timestamps (NFR-3.4).
5. Appends the audit event through [`domain/audit.py`](04-audit-trail.md).

**A rejected transition has zero side effects** — no state change, no notification, no audit row.

## Legal transitions

```
(none)                                    -> EXPECTED       create
EXPECTED                                  -> CHECKED_IN | CANCELLED | NO_SHOW
CHECKED_IN | EXTENDED                     -> OVERDUE
OVERDUE                                   -> EXTENDED       (extensions_used < 2)
OVERDUE                                   -> OVERSTAY       (extensions_used == 2)
CHECKED_IN | OVERDUE | EXTENDED | OVERSTAY -> CHECKED_OUT
```

| Transition | Interviewer | Security | Admin | System |
|---|:--:|:--:|:--:|:--:|
| Create (`-> EXPECTED`) | own | — | any | — |
| Cancel | own | — | any | — |
| Check in / Check out | — | yes | yes | — |
| Extend | own | — | yes | — |
| `-> OVERDUE`, `-> OVERSTAY`, `-> NO_SHOW` | — | — | — | yes |

## Rules to enforce server-side

- `CHECKED_OUT`, `CANCELLED` and `NO_SHOW` are **terminal for every role, including Admin**. A
  returning candidate needs a new registration.
- Check-out is permitted from any on-premises state, `OVERSTAY` included — escalation never blocks
  an exit.
- `effective_end_time = expected_end_time + 15 min x extensions_used`, with `extensions_used`
  bounded 0–2 and the cap enforced here, not by the caller.
- A visit cycles `OVERDUE -> EXTENDED -> OVERDUE` at most twice before `OVERSTAY`.
- Registration fields become immutable once the visit leaves `EXPECTED` (BR-8).
- All timestamps are server-set; client-supplied times are never accepted.

## Implementation steps

1. `domain/states.py` — `VisitState` enum, `GROUPS` (Expected / Inside / Completed), `TERMINAL`.
2. `domain/transitions.py` — the legal-move table, the role table, `apply_transition`.
3. `models.py` — the `Visit` entity and its two indexes.
4. `routers/visits.py` — `GET /api/visits/{id}` through `deps.load_visit_for_user`.

No HTTP is needed to test any of this; it is pure domain code with its own test file.

## Tests — `test_transitions.py`

- Every legal move succeeds and writes exactly one audit event.
- Every illegal move is refused **with no side effect** — assert the audit table is unchanged.
- Terminal states cannot be left by any role.
- Two concurrent transitions on one visit: exactly one succeeds.
- The extension cap holds under concurrent extends.

## Done when

Every legal transition succeeds, every illegal one is refused leaving nothing behind, terminal
states are sealed, and the concurrency guard holds.
