# Registration — Test Cases

> Derived from `specifications/registration/spec.md` and `requirement.md` v1.0.
> No implementation exists yet (O-1 open), so cases are written against stated behaviour
> and contracts only.

## Conventions

- **Type** — Positive, Negative, Boundary, Security, or Open (blocked on an undecided item).
- **Traces** — the source id in `requirement.md`, or the spec's §8 derived criterion (`§8-n`).
- The **complete field set** means all eleven fields of the FR-1.1 table, all of which are required.

## Global preconditions

- Active accounts: interviewers I1 and I2, security S1, admin A1.
- Site local time is used for all date and time entry; stored values are UTC (NFR-5.2).

---

## 1. Creating a registration

### TC-REG-001 — Complete field set creates a visit in EXPECTED
**Type:** Positive · **Traces:** FR-1.1, FR-1.2, §8-1

**Steps**
1. As I1, submit the complete field set for a candidate with interview date today.

**Expected result**
- A visit is created in state `EXPECTED` and in no other state.
- `extensions used` is 0 and `effective_end_time` is initialised to `expected_end_time`.
- `created at` and `updated at` are server-set (NFR-3.4).
- The interviewer is I1, auto-filled from the signed-in user.

### TC-REG-002 — expected_end_time is computed from start plus duration
**Type:** Positive · **Traces:** FR-1.2, §8-2

**Steps**
1. As I1, register with scheduled start 10:00 and expected duration 45 minutes.

**Expected result**
- `expected_end_time` is 10:45.

### TC-REG-003 — Changing duration while EXPECTED recomputes expected_end_time
**Type:** Positive · **Traces:** FR-1.2, FR-1.3, §8-2

**Preconditions:** The visit from TC-REG-002 exists and is `EXPECTED`.

**Steps**
1. As I1, edit the expected duration to 60 minutes.

**Expected result**
- `expected_end_time` is recomputed to 11:00.

### TC-REG-004 — Changing scheduled start while EXPECTED recomputes expected_end_time
**Type:** Positive · **Traces:** FR-1.2, FR-1.3

**Steps**
1. As I1, change the scheduled start from 10:00 to 14:00, leaving duration at 45 minutes.

**Expected result**
- `expected_end_time` becomes 14:45.

### TC-REG-005 — expected_end_time cannot be entered directly
**Type:** Negative · **Traces:** FR-1.2, §6

**Steps**
1. As I1, submit a registration supplying an `expected_end_time` that contradicts
   start plus duration.

**Expected result**
- The supplied value is ignored; the stored value is always derived from start plus duration.

### TC-REG-006 — A newly registered candidate appears on the security Expected list
**Type:** Positive · **Traces:** **AC-1**, FR-2.6, NFR-2.2

**Steps**
1. As I1, register a candidate for today.
2. With S1 viewing the gate dashboard without reloading the page, observe the Expected list.

**Expected result**
- The candidate appears in the Expected group within 30 seconds, without manual reload.

### TC-REG-007 — Registration creation is audited
**Type:** Positive · **Traces:** FR-9.3, §8-11

**Steps**
1. As I1, create a registration.
2. As A1, read the visit's audit trail.

**Expected result**
- Exactly one *registration created* event, recording event type, server timestamp,
  acting user I1, actor role `INTERVIEWER`, and the before / after state.

---

## 2. Field validation

### TC-REG-008 — A submission missing any required field is rejected
**Type:** Negative · **Traces:** FR-1.1, §6, §8-4

**Steps**
1. For each of the eleven FR-1.1 fields in turn, submit the set with that one field omitted.

**Expected result**
- Every submission is rejected, naming the missing field. No visit is created in any case.

### TC-REG-009 — Malformed mobile number is rejected
**Type:** Negative · **Traces:** FR-1.1, §8-4

**Steps**
1. As I1, submit a registration with a mobile number that fails format validation.

**Expected result**
- Rejected with a clear message; no visit created.
- **Open:** the exact format rule is not specified in `requirement.md` (`spec.md` §6) and
  must be confirmed before this case can assert specific accepted and rejected values.

### TC-REG-010 — Malformed email address is rejected
**Type:** Negative · **Traces:** FR-1.1, §8-4

**Steps**
1. As I1, submit a registration with an email address that fails format validation.

**Expected result**
- Rejected; no visit created.
- **Open:** the exact format rule is unspecified (`spec.md` §6).

### TC-REG-011 — ID proof type is restricted to the fixed list
**Type:** Negative · **Traces:** FR-1.1, D-3

**Steps**
1. Inspect the ID proof type options.
2. Submit a registration with an ID proof type outside the list.

**Expected result**
- The options are exactly: Aadhaar, PAN, Passport, Driving Licence, Voter ID, Other.
- A value outside the list is rejected.

### TC-REG-012 — Interview date in the past is rejected
**Type:** Negative · **Traces:** FR-1.1, §8-3

**Steps**
1. As I1, submit a registration dated yesterday.

**Expected result**
- Rejected with a clear message; no visit created.

### TC-REG-013 — Interview date of today is accepted (lower boundary)
**Type:** Boundary · **Traces:** FR-1.1

**Steps**
1. As I1, submit a registration dated today.

**Expected result**
- Accepted. "Today or a future date" includes today.

### TC-REG-014 — A future interview date is accepted
**Type:** Positive · **Traces:** FR-1.1

**Steps**
1. As I1, submit a registration dated several days ahead.

**Expected result**
- Accepted and created in `EXPECTED`.

---

## 3. ID proof handling

### TC-REG-015 — No field accepts a full ID number
**Type:** Security · **Traces:** FR-10.4, BR-9, §8-5

**Steps**
1. Inspect every input on the registration form.
2. Submit more than 4 digits in the ID proof digits field.

**Expected result**
- No input exists that is capable of holding a full ID number.
- More than 4 digits is rejected or truncated to 4; the stored registration contains at
  most 4 ID digits.

### TC-REG-016 — Stored, logged and exported data never contains a full ID number
**Type:** Security · **Traces:** FR-10.4, BR-9, §6

**Steps**
1. Create a registration.
2. Inspect the stored record, application logs, and the CSV export (as A1).

**Expected result**
- Only the last 4 digits exist in storage; application logs contain no ID digits; the CSV
  export contains no ID digits at all (FR-9.5).

---

## 4. Duplicate warning

### TC-REG-017 — Duplicate mobile number on the same date warns without blocking
**Type:** Positive · **Traces:** FR-1.5, §8-6

**Preconditions:** An active registration exists for mobile M on date D.

**Steps**
1. As I1, register another candidate with mobile M on date D.
2. Confirm past the warning.

**Expected result**
- A warning is shown identifying the possible duplicate.
- Confirming still creates the registration — the warning is advisory, never a block.

### TC-REG-018 — Duplicate email on the same date warns without blocking
**Type:** Positive · **Traces:** FR-1.5

**Steps**
1. As I1, register a candidate whose email already has an active registration on that date.
2. Confirm past the warning.

**Expected result**
- Warning shown; confirming creates the registration.

### TC-REG-019 — Same mobile on a different date raises no warning
**Type:** Negative · **Traces:** FR-1.5

**Steps**
1. As I1, register a candidate with mobile M on a date other than D.

**Expected result**
- No duplicate warning. The rule is scoped to the same interview date.

### TC-REG-020 — A cancelled or completed registration does not count as an active duplicate
**Type:** Boundary · **Traces:** FR-1.5

**Preconditions:** The only registration for mobile M on date D is `CANCELLED`.

**Steps**
1. As I1, register a candidate with mobile M on date D.

**Expected result**
- No duplicate warning; the existing registration is not active.

---

## 5. Editing, rescheduling and cancelling

### TC-REG-021 — Owning interviewer edits their own EXPECTED registration
**Type:** Positive · **Traces:** FR-1.3, §8-7

**Steps**
1. As I1, edit candidate name, position and location on an `EXPECTED` visit.

**Expected result**
- The edit succeeds and the current record shows the new values.

### TC-REG-022 — Each edit writes an audit event preserving prior values
**Type:** Positive · **Traces:** FR-1.3, FR-9.3, §8-11

**Steps**
1. As I1, edit an `EXPECTED` registration twice.
2. As A1, read the visit's audit trail.

**Expected result**
- Two *registration edited* events, each with event type, server timestamp, acting user,
  actor role, and before / after state — so the prior values remain visible even though
  the current record is overwritten.

### TC-REG-023 — Rescheduling the date while EXPECTED is permitted
**Type:** Positive · **Traces:** FR-1.3

**Steps**
1. As I1, change the interview date of an `EXPECTED` visit to another future date.

**Expected result**
- Accepted; the visit remains `EXPECTED` and the audit trail records the edit.

### TC-REG-024 — Edit is refused once the visit is CHECKED_IN
**Type:** Negative · **Traces:** FR-1.3, BR-8, §8-7

**Preconditions:** V1 is `CHECKED_IN`.

**Steps**
1. As I1, attempt to edit any registration field on V1.

**Expected result**
- Refused server-side, not merely hidden in the interface. No field changes.

### TC-REG-025 — Admin is also refused an edit after check-in
**Type:** Negative · **Traces:** BR-8, §8-7

**Steps**
1. As A1, attempt the same edit on the `CHECKED_IN` visit V1.

**Expected result**
- Refused. Immutability after check-in applies to every role, including Admin.

### TC-REG-026 — Cancelling an EXPECTED registration requires confirmation
**Type:** Positive · **Traces:** FR-1.3, NFR-4.5, §8-8

**Steps**
1. As I1, cancel an `EXPECTED` visit and observe the flow.
2. Confirm.

**Expected result**
- An explicit confirmation step is required before the cancel takes effect.
- After confirming, the visit is `CANCELLED` and a *registration cancelled* audit event
  is written.

### TC-REG-027 — Cancellation is irreversible
**Type:** Negative · **Traces:** §4.2 (terminal states), §6

**Steps**
1. As I1 and then A1, attempt to reopen or un-cancel a `CANCELLED` visit.

**Expected result**
- Refused for both roles. `CANCELLED` is terminal.

### TC-REG-028 — Cancelling a checked-in visit is refused
**Type:** Negative · **Traces:** FR-1.3, BR-8, §8-8

**Steps**
1. As I1, then A1, attempt to cancel the `CHECKED_IN` visit V1.

**Expected result**
- Refused server-side for both; V1 remains `CHECKED_IN`.

### TC-REG-029 — A returning candidate requires a brand new registration
**Type:** Negative · **Traces:** §4.2, §4 (Immutability after check-in)

**Preconditions:** V1 is `CHECKED_OUT`.

**Steps**
1. Attempt to reopen or reuse V1 for a second visit.

**Expected result**
- Refused. `CHECKED_OUT` is terminal; a new registration must be created.

---

## 6. Visibility and role restrictions

### TC-REG-030 — An interviewer sees only their own registrations
**Type:** Security · **Traces:** FR-1.4, §8-9

**Steps**
1. As I1, view the upcoming, today and historical registration lists.

**Expected result**
- Only visits where I1 is the registering interviewer appear. I2's visits never appear.

### TC-REG-031 — Admin sees all registrations
**Type:** Positive · **Traces:** FR-1.4, §8-9

**Steps**
1. As A1, view the registration lists.

**Expected result**
- Registrations owned by I1 and I2 both appear.

### TC-REG-032 — Interviewer is denied another interviewer's registration by direct URL
**Type:** Security · **Traces:** **AC-10** (partial), NFR-3.3

**Steps**
1. As I1, request I2's registration by its direct identifier, and attempt to edit and cancel it.

**Expected result**
- All refused by the server; no candidate detail of I2's visit is returned.

### TC-REG-033 — Security has no route to create, edit or cancel a registration
**Type:** Security · **Traces:** §3, §2.2, BR-1, §8-10

**Steps**
1. As S1, inspect the interface for any registration-authoring control.
2. Attempt create, edit and cancel directly against the server.

**Expected result**
- No authoring control is offered, and every direct attempt is refused server-side.
  There is no walk-in registration path.

### TC-REG-034 — Admin registers on behalf of another interviewer
**Type:** Positive · **Traces:** FR-1.1, §3

**Steps**
1. As A1, create a registration selecting I2 as the interviewer.

**Expected result**
- The visit is created with I2 as the registering interviewer, and appears in I2's own list.
- The audit event records A1 as the acting user with actor role `ADMIN`.

---

## 7. Timestamps and open items

### TC-REG-035 — All timestamps are server-set and stored in UTC
**Type:** Security · **Traces:** NFR-3.4, NFR-5.2, §6

**Steps**
1. Submit a registration supplying a client-side `created at` value.
2. Inspect the stored record and the displayed values.

**Expected result**
- The client-supplied timestamp is ignored; stored values are server-set and held in UTC,
  and displayed in local site time.

### TC-REG-036 — Same-day registration close to end of day
**Type:** Open · **Traces:** O-5, §6

**Steps**
1. As I1, register a candidate for today with a scheduled start late in the day.
2. Confirm whether the visit is usable by `check-in`.

**Expected result**
- **Blocked on O-5** — whether "end of day" is a fixed clock time or configurable per site
  is undecided, and it determines how far ahead a same-day registration remains useful to
  the gate. No specific cut-off is asserted.

---

## Traceability

| Source | Covered by |
|---|---|
| AC-1 | TC-REG-006 |
| AC-10 (partial) | TC-REG-032 |
| FR-1.1 (field set, validation) | TC-REG-001, 008–014, 034 |
| FR-1.2 (state + derived end time) | TC-REG-001, 002, 003, 004, 005 |
| FR-1.3 (edit / reschedule / cancel while EXPECTED) | TC-REG-003, 021, 022, 023, 024, 026, 028 |
| FR-1.4 (visibility) | TC-REG-030, 031 |
| FR-1.5 (duplicate warning) | TC-REG-017, 018, 019, 020 |
| FR-9.3 (audit) | TC-REG-007, 022, 026 |
| FR-10.4 / BR-9 | TC-REG-015, 016 |
| BR-1 / §2.2 (no walk-in) | TC-REG-033 |
| BR-8 (immutable after check-in) | TC-REG-024, 025, 028 |
| NFR-3.3 | TC-REG-032 |
| NFR-3.4 / NFR-5.2 | TC-REG-005, 035 |
| NFR-4.5 (confirm destructive) | TC-REG-026 |
| D-3 | TC-REG-011 |
| §4.2 (terminal states) | TC-REG-027, 029 |
| O-5 (open) | TC-REG-036 |
| Open: mobile / email format | TC-REG-009, 010 |
| §8-1 … §8-11 | 001, 002/003, 012, 008/009/010, 015, 017, 021/024/025, 026/028, 030/031, 033, 007/022 |
