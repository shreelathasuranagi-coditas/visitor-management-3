# 04 — Audit trail

> Spec: [`../specifications/audit-trail/spec.md`](../specifications/audit-trail/spec.md) ·
> Tests: `../specifications/audit-trail/test-cases.md` · Phase 1
> Depends on: [00 Foundations](00-foundations.md), [03 Visits](03-visits.md)

A passive, append-only recorder. No human role writes to it directly; features emit events as a
by-product of the action they performed.

## Data

Owns **VisitAuditEvent** — `id`, `visit_id`, `event_type`, `from_state`, `to_state`, `actor_id`
(null for a system job), `actor_role` (**snapshotted at the time**, not resolved live), `event_at`
(server-set, UTC), `detail`.

Where an event is not a state change — an overstay acknowledgement, an edit that leaves the visit
in `EXPECTED` — `from_state` and `to_state` both carry the then-current state, so every row is
uniformly shaped.

## The closed list of eleven event types

| Event type | Emitted by |
|---|---|
| Registration created / edited / cancelled | [05 Registration](05-registration.md) |
| Checked in | [07 Check-in](07-check-in.md) |
| Extension granted | [09 Extensions](09-extensions.md) |
| Marked overdue · Marked overstay · Overstay acknowledged | [10 Overstay](10-overstay.md) |
| Checked out | [08 Check-out](08-check-out.md) |
| Marked no-show | [13 No-show](13-no-show.md) |
| Record purged | [14 Data retention](14-data-retention.md) |

**This list is closed.** Anything beyond it is a new requirement. Note that a CSV export is *not*
on it — exports are recorded separately, in `ExportLog` (D-19), because an export spans many visits
and will not fit a per-visit row.

## API

```
GET /api/visits/{id}/audit    Admin only; chronological, oldest first
```

## Rules to enforce server-side

- **Append-only, with no update or delete path at any layer** — not in the module, not in a router,
  not for Admin (FR-9.4, BR-11, NFR-5.1). Back it at the data layer:

  ```sql
  CREATE TRIGGER audit_no_update BEFORE UPDATE ON visit_audit_events
    BEGIN SELECT RAISE(ABORT, 'audit trail is append-only'); END;
  CREATE TRIGGER audit_no_delete BEFORE DELETE ON visit_audit_events
    BEGIN SELECT RAISE(ABORT, 'audit trail is append-only'); END;
  ```

  Created alongside `create_all()` in the lifespan. This makes the guarantee physical rather than
  conventional, and directly testable.
- Reading the trail is **Admin only**. Interviewers and Security see history through
  [16 Visit log](16-visit-log.md).
- A **purge event must carry no candidate-identifying detail** — it would defeat the purge it
  records.
- Audit events are never themselves purged; they outlive the candidate's personal data.
- `actor_role` is stored, not looked up later, so a later role change cannot rewrite history.

## Implementation steps

1. `domain/audit.py` — `append_event()`, the only insert path. No update, no delete function
   exists to call.
2. `models.py` — the entity; triggers created in the lifespan.
3. The Admin read route, ordered by `event_at` ascending.

## UI

Screen 09's audit timeline (`../design/screens/09-visit-detail-and-audit.md`), Admin only. A
vertical ledger — one node per event with icon, actor, role, monospace timestamp and
before/after badges. System events show a cog and "System" as the actor. The component has **zero
write affordances by design**, not merely disabled ones, and carries a permanent "cannot be
edited" footnote.

## Tests — `test_audit.py`

- All eleven event types are emitted by their owning feature.
- A direct `UPDATE` and a direct `DELETE` are both rejected by the trigger.
- A rejected transition writes nothing.
- A purge event contains none of the data it destroyed.
- `actor_role` survives a later role change on that user.

## Done when

Every audited action appears exactly once, and no route, role or raw SQL statement can alter a row
after the fact.
