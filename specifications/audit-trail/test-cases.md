# Audit trail — Test Cases

> Derived from `specifications/audit-trail/spec.md` and `requirement.md` v1.0.
> No implementation exists yet (O-1, O-2 open), so append-only is tested as a contract,
> not against a particular storage technology.

## Conventions

- **Type** — Positive, Negative, Boundary, Security, or Open (blocked on an undecided item).
- **Traces** — the source id in `requirement.md`, or the spec's §8 derived criterion (`§8-n`).
- **The eleven event types** (FR-9.3, closed list): registration created, registration
  edited, registration cancelled, checked in, extension granted, marked overdue, marked
  overstay, overstay acknowledged, checked out, marked no-show, record purged.
- Every event carries: event type, server timestamp, acting user, actor role,
  before state, after state, and a detail / notes attribute.

## Global preconditions

- Active accounts: interviewers I1 (owner of V1) and I2, security S1, admin A1.

---

## 1. Event emission — one case per audited type

### TC-AUD-001 — Registration created writes an event
**Type:** Positive · **Traces:** FR-9.3, §8-1

**Steps**
1. As I1, create a registration; read the trail as A1.

**Expected result**
- One *registration created* event, from state (none) to `EXPECTED`, actor I1,
  actor role `INTERVIEWER`, server timestamp.

### TC-AUD-002 — Registration edited writes an event naming what changed
**Type:** Positive · **Traces:** FR-9.3, §4 (Recording an event)

**Steps**
1. As I1, edit an `EXPECTED` registration; read the trail.

**Expected result**
- One *registration edited* event with before and after state both `EXPECTED`.
- The detail / notes attribute carries event-specific context — which fields changed.

### TC-AUD-003 — Registration cancelled writes an event
**Type:** Positive · **Traces:** FR-9.3

**Steps**
1. As I1, cancel an `EXPECTED` registration.

**Expected result**
- One *registration cancelled* event, `EXPECTED` → `CANCELLED`.

### TC-AUD-004 — Checked in writes an event
**Type:** Positive · **Traces:** FR-9.3

**Steps**
1. As S1, complete a check-in.

**Expected result**
- One *checked in* event, `EXPECTED` → `CHECKED_IN`, actor S1, actor role `SECURITY`.

### TC-AUD-005 — Extension granted writes an event per extension
**Type:** Positive · **Traces:** FR-6.7, FR-9.3, §8-6

**Steps**
1. As I1, grant two extensions on V1 over its life.

**Expected result**
- Two *extension granted* events, each with its own timestamp and acting user.
- The detail attribute distinguishes which extension number was granted, so the
  extension history is reconstructable from the trail alone.

### TC-AUD-006 — Marked overdue writes an event
**Type:** Positive · **Traces:** FR-9.3

**Steps**
1. Let a `CHECKED_IN` visit's effective end time elapse.

**Expected result**
- One *marked overdue* event, `CHECKED_IN` → `OVERDUE`.

### TC-AUD-007 — Marked overstay writes an event
**Type:** Positive · **Traces:** FR-9.3

**Steps**
1. Let the effective end time elapse with both extensions used.

**Expected result**
- One *marked overstay* event, `OVERDUE` → `OVERSTAY`.

### TC-AUD-008 — Overstay acknowledged writes an event with identical before and after state
**Type:** Positive · **Traces:** FR-7.4, FR-9.3, §4 (Recording an event)

**Steps**
1. As S1, acknowledge an overstay alert.

**Expected result**
- One *overstay acknowledged* event with before and after state both `OVERSTAY` —
  recorded as the then-current state rather than omitted, so every event row is
  uniformly shaped.

### TC-AUD-009 — Checked out writes an event
**Type:** Positive · **Traces:** FR-9.3

**Steps**
1. As S1, check a `CHECKED_IN` visit out.

**Expected result**
- One *checked out* event, `CHECKED_IN` → `CHECKED_OUT`.

### TC-AUD-010 — Checking out an OVERSTAY records the escalation resolution
**Type:** Positive · **Traces:** FR-4.5, FR-9.3, §8-7

**Steps**
1. Check out a visit that is in `OVERSTAY`.

**Expected result**
- The *checked out* event records the resolution of the escalation alongside the
  `OVERSTAY` → `CHECKED_OUT` transition.

### TC-AUD-011 — Marked no-show writes an event
**Type:** Positive · **Traces:** FR-8.1, FR-9.3

**Steps**
1. Run the end-of-day sweep on a past-dated `EXPECTED` visit.

**Expected result**
- One *marked no-show* event, `EXPECTED` → `NO_SHOW`.

### TC-AUD-012 — Record purged writes an event with state unchanged
**Type:** Positive · **Traces:** FR-10.6, FR-9.3

**Steps**
1. Run the 90-day purge on an eligible visit.

**Expected result**
- One *record purged* event; the visit's state is unchanged before and after.

### TC-AUD-013 — The event type list is closed
**Type:** Negative · **Traces:** FR-9.3, §4 (Audited event types)

**Steps**
1. Exercise the full system and collect every distinct event type written.

**Expected result**
- Only the eleven FR-9.3 types appear. No other event type is defined in v1.

### TC-AUD-014 — Every state change reaching the Visit record has a matching event
**Type:** Boundary · **Traces:** FR-9.3, §6

**Steps**
1. Drive a visit through its full lifecycle.
2. Compare each state change on the `Visit` record against the audit trail.

**Expected result**
- Every state change has a corresponding audit event. A state change without one is
  a defect.

### TC-AUD-015 — A rejected or unauthorised action writes no event
**Type:** Negative · **Traces:** FR-9.3

**Steps**
1. Attempt an illegal transition, an unauthorised check-in and a third extension.
2. Read the trail.

**Expected result**
- No audit events were written for any of the refused attempts.

---

## 2. Recorded attributes

### TC-AUD-016 — Each event carries the full attribute set
**Type:** Positive · **Traces:** FR-9.3, §7, §8-1

**Steps**
1. Inspect any event.

**Expected result**
- Event type, server timestamp, acting user, actor role, before state, after state,
  and a detail / notes attribute are all present.

### TC-AUD-017 — Timestamps are server-set and never client-supplied
**Type:** Security · **Traces:** NFR-3.4, §6

**Steps**
1. Perform an audited action supplying a client-side timestamp, and with a skewed
   device clock.

**Expected result**
- The recorded timestamp is server time; the supplied value has no effect.

### TC-AUD-018 — Timestamps are stored in UTC and shown in local site time
**Type:** Positive · **Traces:** NFR-5.2, A5, §8-10

**Steps**
1. Compare a stored event timestamp against the Admin view.

**Expected result**
- Stored in UTC, rendered in local site time.

### TC-AUD-019 — Actor role is stored on the event, not resolved at read time
**Type:** Boundary · **Traces:** FR-9.3, §5

**Preconditions:** S1 checked a visit in while holding the `SECURITY` role.

**Steps**
1. As A1, change S1's role to `INTERVIEWER`.
2. Re-read the *checked in* event.

**Expected result**
- The event still records actor role `SECURITY` — the role held at the time of the
  action. A later role change never rewrites historical events.

### TC-AUD-020 — System-initiated events record the system as the acting party
**Type:** Positive · **Traces:** FR-9.3, §3, §7

**Steps**
1. Read the *marked overdue*, *marked overstay*, *marked no-show* and *record purged*
   events produced by scheduled jobs.

**Expected result**
- Each records the system job rather than a person. `scheduler` fires the jobs but is
  not itself an audit actor.

### TC-AUD-021 — The acting user is carried through from the authenticated request
**Type:** Positive · **Traces:** §3, FR-9.3

**Steps**
1. As A1, perform a check-in on behalf of the gate.

**Expected result**
- The event records A1 with actor role `ADMIN` — taken from the authenticated session,
  not from any client-supplied value.

---

## 3. Immutability (FR-9.4 / BR-11 / NFR-5.1)

### TC-AUD-022 — Admin cannot edit an audit entry
**Type:** Security · **Traces:** FR-9.4, BR-11, §8-4

**Steps**
1. As A1, attempt to modify an audit entry through the interface and by a direct request.
2. Re-read the entry.

**Expected result**
- Refused on every route; the entry is unchanged afterwards.

### TC-AUD-023 — Admin cannot delete an audit entry
**Type:** Security · **Traces:** FR-9.4, BR-11, §8-4

**Steps**
1. As A1, attempt to remove an audit entry by any route.

**Expected result**
- Refused; the entry remains.

### TC-AUD-024 — No update or delete path exists at the data layer
**Type:** Security · **Traces:** NFR-5.1, §8-5

**Steps**
1. Inspect the module boundary and the data layer for update or delete operations on
   audit data.

**Expected result**
- Only an append operation and read operations exist. Immutability is enforced at the
  data layer, not merely as an application-layer policy.

### TC-AUD-025 — No role can write an audit event directly
**Type:** Security · **Traces:** §3

**Steps**
1. As I1, S1 and A1, attempt to create an audit event directly.

**Expected result**
- All refused. Events are raised only by the owning module as a by-product of the
  action it performed.

### TC-AUD-026 — An existing entry cannot be overwritten by a later event
**Type:** Boundary · **Traces:** NFR-5.1, FR-9.4

**Steps**
1. Perform two audited actions of the same type on one visit.

**Expected result**
- Two separate entries exist; the first is not replaced or amended.

---

## 4. Admin viewing (FR-9.6)

### TC-AUD-027 — Admin sees the full trail for a selected visit, oldest first
**Type:** Positive · **Traces:** FR-9.6, §8-2

**Steps**
1. As A1, open a visit's audit trail.

**Expected result**
- The complete sequence of events in chronological order, oldest first, so the visit's
  life reads top to bottom.

### TC-AUD-028 — Each row shows type, time, actor, role and before/after state
**Type:** Positive · **Traces:** FR-9.6, FR-9.3

**Steps**
1. Inspect a row in the Admin view.

**Expected result**
- Event type, local-site-time timestamp, acting user and role, and the before / after state.

### TC-AUD-029 — The full sequence is visible after an overstay check-out
**Type:** Positive · **Traces:** **AC-9**, FR-9.6

**Preconditions:** A visit went through check-in, two extensions, overdue twice,
overstay, an acknowledgement, and check-out.

**Steps**
1. As A1, read its audit trail.

**Expected result**
- The full sequence is present and in order, showing the alert raised, acknowledged,
  and finally closed by check-out.

### TC-AUD-030 — Admin can read the trail for any visit
**Type:** Positive · **Traces:** §3

**Steps**
1. As A1, open trails for visits registered by both I1 and I2.

**Expected result**
- Both are readable; Admin's audit read is not scoped by interviewer.

### TC-AUD-031 — An Interviewer cannot reach the audit trail by any route
**Type:** Security · **Traces:** §3, NFR-3.2, §8-3

**Steps**
1. As I1, look for an audit-trail action, then request a trail directly — including for
   their own visit.

**Expected result**
- No action is offered and every direct request is refused server-side, even for a
  visit they registered.

### TC-AUD-032 — Security cannot reach the audit trail by any route
**Type:** Security · **Traces:** §3, NFR-3.2, §8-3

**Steps**
1. As S1, request a visit's audit trail directly.

**Expected result**
- Refused server-side. Security sees history through `visit-log`, never through
  this module.

---

## 5. Interaction with purge and export

### TC-AUD-033 — Audit events survive the 90-day purge
**Type:** Positive · **Traces:** FR-10.2, FR-10.6, §8-9

**Preconditions:** A visit has been purged.

**Steps**
1. As A1, read its audit trail.

**Expected result**
- Every event remains readable. Only candidate-identifying `Visit` attributes were
  removed; audit events are not purged.

### TC-AUD-034 — A purge event contains no candidate-identifying data
**Type:** Security · **Traces:** FR-10.2, FR-10.6, §8-8

**Steps**
1. Inspect the *record purged* event, including its detail / notes attribute.

**Expected result**
- It references the visit and the acting party only. It does not reintroduce the
  candidate name, contact details, ID digits or photograph.

### TC-AUD-035 — An Admin-triggered early purge also writes a record purged event
**Type:** Positive · **Traces:** FR-10.7, FR-10.6, §8-8

**Steps**
1. As A1, trigger an early purge for a data-deletion request.

**Expected result**
- A *record purged* event is written, likewise containing no candidate-identifying data,
  and recording A1 as the acting party.

### TC-AUD-036 — Pre-purge events do not retain identifying data that defeats the purge
**Type:** Security · **Traces:** FR-10.2, §4 (Purges)

**Steps**
1. After a purge, inspect every event on that visit, including registration created
   and edited.

**Expected result**
- No event reintroduces candidate-identifying information that would make the purged
  candidate identifiable again.

### TC-AUD-037 — Audit content is excluded from the CSV export
**Type:** Negative · **Traces:** FR-9.5, §6

**Steps**
1. As A1, export the visit log and inspect the file.

**Expected result**
- No audit events appear. The export covers the visit log only.

---

## 6. Data ownership

### TC-AUD-038 — This module never writes Visit, User or Notification
**Type:** Positive · **Traces:** §5

**Steps**
1. Record those entities, write audit events, and compare.

**Expected result**
- None is modified by this module; it holds read-only references for resolution
  and display.

### TC-AUD-039 — Append-only enforcement is a binding contract regardless of technology
**Type:** Open · **Traces:** O-1, O-2, §6

**Steps**
1. Review how append-only is physically enforced.

**Expected result**
- **Blocked on O-1 / O-2** for the mechanism; the append-only contract itself is
  binding regardless and is covered by TC-AUD-022 through TC-AUD-026.

---

## Traceability

| Source | Covered by |
|---|---|
| AC-9 | TC-AUD-029 |
| FR-9.3 (event types, attributes) | TC-AUD-001–016, 020 |
| FR-9.4 / BR-11 | TC-AUD-022, 023 |
| FR-9.5 | TC-AUD-037 |
| FR-9.6 | TC-AUD-027, 028, 029 |
| FR-4.5 | TC-AUD-010 |
| FR-6.7 | TC-AUD-005 |
| FR-7.4 | TC-AUD-008 |
| FR-8.1 | TC-AUD-011 |
| FR-10.2 | TC-AUD-033, 034, 036 |
| FR-10.6 | TC-AUD-012, 034 |
| FR-10.7 | TC-AUD-035 |
| §3 (Admin-only read, no direct write) | TC-AUD-025, 030, 031, 032 |
| §5 (actor role stored on event) | TC-AUD-019, 038 |
| §7 (VisitAuditEvent) | TC-AUD-016 |
| NFR-3.2 | TC-AUD-031, 032 |
| NFR-3.4 | TC-AUD-017 |
| NFR-5.1 | TC-AUD-024, 026 |
| NFR-5.2 | TC-AUD-018 |
| O-1 / O-2 (open) | TC-AUD-039 |
| §8-1 … §8-10 | 001/016, 027, 031/032, 022/023, 024, 005, 010, 034/035, 033, 018 |
