# Audit Trail — Module Specification

> Part of the Visitor & Interview Candidate Tracking System. Derived from `requirement.md` v1.0.

## 1. Purpose

The audit trail is the system's defensible record of what happened to every visit and who caused it. One of the stated secondary goals (§1.2) is to produce a defensible audit trail of who was in the building and when, and this module is where that promise is kept. It owns the `VisitAuditEvent` entity (§7), accepts audit events from every other module that changes a visit, and guarantees that once written an event can never be altered or removed by anybody — including Admin (FR-9.4, BR-11). It also provides the Admin-only read view of the complete event sequence for a selected visit (FR-9.6).

This module does not decide when a state change happens; the owning modules do. It records the fact, immutably, and serves it back.

## 2. Requirement coverage

| ID | What this module does for it |
|---|---|
| FR-9.3 | Defines the audited event types and the recorded attributes: event type, server timestamp, acting user and role, before/after state. |
| FR-9.4 | Guarantees audit entries can never be edited or deleted by any role, including Admin. |
| FR-9.6 | Provides the Admin view of the full audit trail for a selected visit. |
| FR-4.5 | Records the resolution when an `OVERSTAY` visit is checked out and the escalation closes. |
| FR-6.7 | Records every granted extension with its timestamp and acting user. |
| FR-10.6 | Records purge events raised by `data-retention`. |
| BR-11 | Business-rule statement of the no-edit / no-delete guarantee. |
| NFR-5.1 | Specifies the append-only contract at the data layer — no update or delete path exists. |
| NFR-5.2 | Stores every event timestamp in UTC, displays it in local site time. |
| §7 (VisitAuditEvent) | Owns the entity: id, visit, event type, from state, to state, actor, actor role, event timestamp, detail/notes. |
| AC-9 | After an overstay check-out, the full sequence of events is visible in the audit trail. |
| O-1 | Stack undecided — append-only enforcement is described as a contract, not as a storage technology. |

## 3. Roles and permissions

| Capability | Interviewer | Security | Admin |
|---|:--:|:--:|:--:|
| View audit trail | ✘ | ✘ | ✔ (all visits) |
| Write an audit event | ✘ (never directly) | ✘ (never directly) | ✘ (never directly) |
| Edit or delete an audit event | ✘ | ✘ | ✘ |

Reading the audit trail is Admin-only (§3, FR-9.6). Interviewers and Security see visit history through `visit-log`, never through this module. No human role writes audit events directly — events are raised by the owning module as a by-product of the action it performed, with the acting user carried through from the authenticated request. The edit and delete rows are empty for every role by design and are enforced server-side (FR-9.4, BR-11, NFR-3.2).

## 4. Functional behaviour

**Recording an event.** Whenever a module performs an audited action it emits one audit event against the visit. The event carries the event type, the server-set timestamp of the event, the acting user and that user's role at the time of the action, and the before and after state of the visit (FR-9.3). Timestamps are always set by the server and never accepted from a client (NFR-3.4), and are stored in UTC (NFR-5.2). A free-text detail/notes attribute (§7) carries event-specific context — for example which fields a registration edit changed, or which extension number was granted.

Where an event is not a state transition (an overstay acknowledgement, a registration edit that leaves the visit in `EXPECTED`), the before and after state are both recorded as the then-current state rather than being omitted, so every event row is uniformly shaped.

**Audited event types (FR-9.3).** The complete list, with the module that triggers each:

| Event type | Triggering module | Typical state transition |
|---|---|---|
| Registration created | `registration` | (none) → `EXPECTED` |
| Registration edited | `registration` | `EXPECTED` → `EXPECTED` |
| Registration cancelled | `registration` | `EXPECTED` → `CANCELLED` |
| Checked in | `check-in` | `EXPECTED` → `CHECKED_IN` |
| Extension granted | `extensions` | `OVERDUE` → `EXTENDED` |
| Marked overdue | `overstay` (fired by `scheduler`) | `CHECKED_IN` or `EXTENDED` → `OVERDUE` |
| Marked overstay | `overstay` (fired by `scheduler`) | `OVERDUE` → `OVERSTAY` |
| Overstay acknowledged | `overstay` (action taken from `security-dashboard`) | `OVERSTAY` → `OVERSTAY` |
| Checked out | `check-out` | `CHECKED_IN` / `OVERDUE` / `EXTENDED` / `OVERSTAY` → `CHECKED_OUT` |
| Marked no-show | `no-show` (fired by `scheduler`) | `EXPECTED` → `NO_SHOW` |
| Record purged | `data-retention` | state unchanged |

No other event type is defined in v1; this list is closed and taken verbatim from FR-9.3.

**Extensions.** Each granted extension produces an *extension granted* event carrying the timestamp and the acting user, so the extension history of a visit (at most two, FR-6.3) is reconstructable from the trail alone (FR-6.7).

**Overstay resolution.** When Security checks out a visit that is in `OVERSTAY`, the *checked out* event records the resolution of the escalation alongside the state transition, so the trail shows the alert being raised, optionally acknowledged (FR-7.4), and finally closed (FR-4.5, FR-7.3, AC-9).

**Purges.** Both the scheduled 90-day purge (FR-10.1) and an Admin-triggered early purge for a data-deletion request (FR-10.7) emit a *record purged* event (FR-10.6). Because the audit trail outlives the candidate's personal data, a purge event must not itself reintroduce identifying information: it references the visit and the acting party, not the purged candidate details (FR-10.2).

**Immutability.** The module exposes an append operation and read operations only. There is no update path and no delete path for an audit event, at the module boundary or at the data layer (FR-9.4, NFR-5.1, BR-11). An Admin attempting to modify or remove an entry by any route is refused server-side. Audit events are not themselves purged by `data-retention`; only candidate-identifying attributes on the `Visit` record are (FR-10.2).

**Admin viewing.** An Admin selects a visit and sees its full audit trail as a chronological sequence of events, each showing event type, local-site-time timestamp (converted from the stored UTC value, NFR-5.2), acting user and role, and the before/after state (FR-9.6, FR-9.3). Ordering is by event timestamp, oldest first, so the visit's life reads top to bottom.

## 5. Data touched

**Owned — `VisitAuditEvent` (§7), append-only:** id, visit reference, event type, from state, to state, actor reference, actor role, event timestamp, detail/notes.

**Read-only references:** the `Visit` record (to resolve which visit an event belongs to and to render the Admin view) and the `User` record (to display the acting user's name). This module never writes to `Visit`, `User` or `Notification`.

The actor role is stored on the event itself rather than resolved from the user at read time, so the trail remains accurate if a user's role is later changed by `users`.

## 6. Rules and constraints

- Every one of the eleven event types listed in FR-9.3 must be emitted by its owning module; a state change that reaches the `Visit` record without a corresponding audit event is a defect (FR-9.3).
- Audit entries are never editable or deletable by any role, including Admin (FR-9.4, BR-11).
- The data layer itself is append-only — immutability is not merely an application-layer policy (NFR-5.1).
- All event timestamps are server-set (NFR-3.4), stored in UTC and displayed in local site time (NFR-5.2, A5).
- Reading the audit trail is Admin-only and enforced server-side on every request (§3, FR-9.6, NFR-3.2).
- Audit events survive the 90-day purge; only candidate-identifying `Visit` attributes are removed (FR-10.2, FR-10.6).
- A purge event must not itself contain candidate-identifying data (FR-10.2, FR-10.6).
- Audit events are excluded from the CSV export, which covers the visit log only (FR-9.5).
- Hosting and storage technology are undecided (O-1, O-2); how append-only is physically enforced follows that decision, but the append-only contract is binding regardless.

## 7. Dependencies on other modules

- `registration` — emits registration created, edited and cancelled events.
- `check-in` — emits checked-in events.
- `check-out` — emits checked-out events, including the overstay resolution.
- `extensions` — emits extension granted events.
- `overstay` — emits marked overdue, marked overstay and overstay acknowledged events.
- `no-show` — emits marked no-show events.
- `data-retention` — emits record purged events.
- `scheduler` — fires the jobs behind the overdue, overstay, no-show and purge events; it is not itself an audit actor.
- `auth` — supplies the authenticated acting user and role on each request and enforces the Admin-only read restriction.
- `users` — supplies user identity for display; role changes there must not rewrite historical events.
- `visits` — owns the `Visit` entity and its state machine, which this module records against.
- `visit-log` — a separate, non-Admin-restricted history view; it reads `Visit`, not `VisitAuditEvent`.
- `security-dashboard` — the surface from which an overstay acknowledgement is raised.

## 8. Acceptance criteria

Restated from §9:

- **AC-9** — Security checks the overstay visitor out; the red alert clears, the state becomes `CHECKED_OUT`, and the full sequence is visible in the audit trail.

Derived from the requirements this module covers:

1. Each of the eleven FR-9.3 event types, when triggered, produces exactly one audit event recording event type, server timestamp, acting user, actor role, and before/after state.
2. An Admin opening a selected visit sees its complete audit trail in chronological order (FR-9.6).
3. An Interviewer or Security user attempting to reach the audit trail by any route is denied server-side (§3, NFR-3.2).
4. An Admin attempting to edit or delete an audit entry by any route is refused; the entry is unchanged afterwards (FR-9.4, BR-11).
5. No update or delete operation on audit data exists at the data layer (NFR-5.1).
6. Granting an extension writes an *extension granted* event with the timestamp and acting user; two extensions on one visit yield two such events (FR-6.7).
7. Checking out a visit in `OVERSTAY` writes a *checked out* event recording the escalation resolution (FR-4.5).
8. A scheduled 90-day purge and an Admin-triggered early purge each write a *record purged* event containing no candidate-identifying data (FR-10.6, FR-10.7).
9. Audit events for a purged visit remain readable after the purge (FR-10.2, FR-10.6).
10. Every stored event timestamp is in UTC and renders in local site time in the Admin view (NFR-5.2).
