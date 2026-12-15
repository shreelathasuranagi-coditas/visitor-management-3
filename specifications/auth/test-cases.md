# Authentication & Authorisation — Test Cases

> Derived from `specifications/auth/spec.md` and `requirement.md` v1.0.
> No implementation exists yet (O-1 open), so cases are written against stated behaviour
> and contracts only — no endpoint paths, payload shapes or UI selectors are assumed.

## Conventions

- **Type** — Positive, Negative, Boundary, Security, or Open (blocked on an undecided item).
- **Traces** — the source id in `requirement.md`, or the spec's §8 derived criterion (`§8-n`).
- "Refused server-side" means the server rejects the request on its own evaluation; a hidden
  or disabled control in the interface never satisfies the case (NFR-3.2).

## Global preconditions

- At least one active account exists per role: `INTERVIEWER` (I1, I2), `SECURITY` (S1), `ADMIN` (A1).
- Visit V1 is registered by interviewer I1; visit V2 is registered by interviewer I2.
- All traffic is over HTTPS (NFR-3.1).

---

## 1. Sign-in and credential handling

### TC-AUTH-001 — Valid credentials on an active account establish a session with one role
**Type:** Positive · **Traces:** §3.1, D-2, §8-1

**Preconditions:** Account I1 is active with a known password.

**Steps**
1. Submit I1's email and correct password.

**Expected result**
- Sign-in succeeds and a session is established.
- The session carries I1's identity and exactly one role, `INTERVIEWER`.
- No second role and no role inheritance is present on the session.

### TC-AUTH-002 — Each of the three roles can sign in and carries its own role
**Type:** Positive · **Traces:** D-2, §7, §8-1

**Steps**
1. Sign in as I1, then S1, then A1, each with correct credentials.

**Expected result**
- All three succeed; sessions carry `INTERVIEWER`, `SECURITY` and `ADMIN` respectively.

### TC-AUTH-003 — Inactive account cannot sign in despite correct credentials
**Type:** Negative · **Traces:** §7, §8-2

**Preconditions:** Admin has cleared the active flag on account I2.

**Steps**
1. Submit I2's email and correct password.

**Expected result**
- Sign-in is refused and no session is established.

### TC-AUTH-004 — Active flag is re-checked at sign-in, not inherited from an existing session
**Type:** Security · **Traces:** §4 (Sign-in), §8-2

**Preconditions:** I1 is signed in with a live session.

**Steps**
1. Admin deactivates I1 while that session is live.
2. I1 signs out, then attempts to sign in again.

**Expected result**
- The new sign-in is refused, because the active flag is evaluated at sign-in.

### TC-AUTH-005 — Incorrect password is refused without revealing account existence
**Type:** Negative · **Traces:** §3.1, §8-3

**Steps**
1. Submit I1's email with a wrong password; note the refusal message.
2. Submit an email address belonging to no account, with any password; note the refusal message.

**Expected result**
- Both are refused.
- The refusal message is identical in both cases and does not state or imply whether the
  email address exists.

### TC-AUTH-006 — Repeated failed sign-ins are throttled
**Type:** Security · **Traces:** §3.1, §8-4

**Steps**
1. Submit a wrong password for account I1 repeatedly, past the configured threshold.
2. Then submit the correct password while throttled.

**Expected result**
- Attempts are progressively slowed or temporarily refused, rather than accepted indefinitely.
- The correct password does not bypass the throttle during the throttled period.
- *Threshold and lockout duration are configuration; this case asserts only that throttling
  takes effect, never a specific count.*

### TC-AUTH-007 — Password is never stored or retrievable in plaintext
**Type:** Security · **Traces:** §3.1, §8-5

**Steps**
1. Set a password for an account.
2. Inspect the stored user record and any application log output produced during sign-in.

**Expected result**
- Only a one-way hash is present. The plaintext password appears in no stored field,
  no log line and no response body.

### TC-AUTH-008 — Password failing minimum length or complexity is rejected when set
**Type:** Negative · **Traces:** §3.1, §8-5

**Steps**
1. Attempt to set a password shorter than the configured minimum length.
2. Attempt to set a password that does not meet the complexity rule.

**Expected result**
- Both are rejected at the point of setting, with the rule stated.
- *The concrete minimum length and complexity rule are configuration and are not asserted here.*

---

## 2. Session lifetime and sign-out

### TC-AUTH-009 — Session expires after its configured inactivity timeout
**Type:** Boundary · **Traces:** §3.1, O-3, §8-6

**Steps**
1. Sign in and leave the session idle past the configured inactivity timeout.
2. Issue any authenticated request.

**Expected result**
- The request is refused and the user is returned to sign-in.
- In-progress unsaved work is discarded.
- *No specific timeout value is asserted — O-3 is open.*

### TC-AUTH-010 — Gate and office timeout profiles are independently configurable
**Type:** Open · **Traces:** O-3, §8-6

**Steps**
1. Configure a different inactivity timeout for the Security (gate) profile and for the
   office (Interviewer / Admin) profile.
2. Confirm each role's session expires according to its own profile.

**Expected result**
- The two timeouts resolve independently per role.
- **Blocked on O-3** for exact values; this case verifies only that the timeout is
  configurable per role and that the gate profile is separate from the office profile.

### TC-AUTH-011 — Expired session cannot complete a check-in (fail safe)
**Type:** Security · **Traces:** §3.1, FR-3.5, §8-7

**Preconditions:** S1 has an in-progress check-in for an `EXPECTED` visit, photo captured but not confirmed.

**Steps**
1. Let the session expire while the check-in confirmation is pending.
2. Submit the check-in confirmation.

**Expected result**
- The confirmation is refused.
- The visit remains `EXPECTED`; no `actual_check_in_time` is recorded, no photograph is
  stored, and no audit event is written. The gate flow fails safe — it never silently completes.

### TC-AUTH-012 — Explicit sign-out invalidates the session immediately
**Type:** Positive · **Traces:** §4 (Sign-out)

**Steps**
1. Sign in, then sign out.
2. Replay an authenticated request using the signed-out session.

**Expected result**
- The replayed request is refused; the session is not reusable after sign-out.

### TC-AUTH-013 — Unread notifications survive logout and re-login
**Type:** Positive · **Traces:** FR-5.4, §4 (Sign-out)

**Preconditions:** I1 has one unread `OVERDUE` notification.

**Steps**
1. I1 signs out and signs back in.

**Expected result**
- The unread notification is still present and still unread. Notifications belong to the
  user, not the session.

---

## 3. Role authorisation (role check)

### TC-AUTH-014 — Security cannot extend a visit
**Type:** Negative · **Traces:** FR-6.6, BR-5, §8-8

**Preconditions:** Visit V1 is `OVERDUE` with 0 extensions used.

**Steps**
1. Signed in as S1, request a 15-minute extension on V1.

**Expected result**
- Refused server-side. V1's state and `effective_end_time` are unchanged, and extensions
  used remains 0.

### TC-AUTH-015 — Interviewer cannot check a visitor in
**Type:** Negative · **Traces:** BR-6, §8-9

**Steps**
1. Signed in as I1, request check-in of V1 (which I1 registered).

**Expected result**
- Refused server-side even though I1 owns the visit — the role check fails independently
  of ownership. V1 remains `EXPECTED`.

### TC-AUTH-016 — Interviewer cannot check a visitor out
**Type:** Negative · **Traces:** BR-6, §8-9

**Preconditions:** V1 is `CHECKED_IN`.

**Steps**
1. Signed in as I1, request check-out of V1.

**Expected result**
- Refused server-side; V1 remains `CHECKED_IN` with no `actual_check_out_time`.

### TC-AUTH-017 — Security cannot create, edit or cancel a registration
**Type:** Negative · **Traces:** §3, §2.2 (no walk-in), BR-1

**Steps**
1. Signed in as S1, attempt to create a registration.
2. Attempt to edit an `EXPECTED` registration.
3. Attempt to cancel an `EXPECTED` registration.

**Expected result**
- All three refused server-side. No visit is created and no existing visit is altered.

### TC-AUTH-018 — Non-Admin cannot export the visit log to CSV
**Type:** Negative · **Traces:** §3, FR-9.5, §8-10

**Steps**
1. Signed in as I1, request a CSV export.
2. Repeat as S1.

**Expected result**
- Both refused server-side; no file is produced.

### TC-AUTH-019 — Non-Admin cannot read the audit trail
**Type:** Negative · **Traces:** §3, FR-9.6, §8-10

**Steps**
1. Signed in as I1, request the audit trail for V1.
2. Repeat as S1.

**Expected result**
- Both refused server-side; no audit entries are returned.

### TC-AUTH-020 — Non-Admin cannot perform account management
**Type:** Negative · **Traces:** §3, NFR-3.2, §8-10

**Steps**
1. As I1, then as S1, attempt to create an account, change a role, and deactivate an account.

**Expected result**
- Every attempt refused server-side; no account is created or modified.

### TC-AUTH-021 — Admin passes every role check the matrix grants
**Type:** Positive · **Traces:** §3

**Steps**
1. As A1, perform: register a candidate for another interviewer, check in, check out,
   extend, read the audit trail, export CSV, manage an account.

**Expected result**
- All succeed, subject to the state rules owned by the respective modules.

---

## 4. Ownership scoping (ownership check)

### TC-AUTH-022 — Interviewer is denied another interviewer's visit by direct identifier
**Type:** Security · **Traces:** **AC-10**, NFR-3.3, NFR-3.7

**Steps**
1. Signed in as I1, request visit V2 (registered by I2) using its direct identifier / URL.

**Expected result**
- Refused by the server. No candidate detail of V2 is returned in any form, including
  inside an error message.

### TC-AUTH-023 — Interviewer is denied an extension on another interviewer's visit
**Type:** Security · **Traces:** **AC-10**, FR-6.6, BR-5

**Preconditions:** V2 is `OVERDUE` with 0 extensions used.

**Steps**
1. Signed in as I1, request an extension on V2.

**Expected result**
- Refused server-side. V2's `effective_end_time` and extension count are unchanged.

### TC-AUTH-024 — Passing the role check does not imply passing the ownership check
**Type:** Security · **Traces:** §3 (two orthogonal checks), NFR-3.3

**Steps**
1. As I1 — a role that may extend — request an extension on V2.

**Expected result**
- Refused. The role check passes and the ownership check fails; failing either refuses
  the request.

### TC-AUTH-025 — Ownership scoping applies to lists and search, not only direct access
**Type:** Security · **Traces:** FR-1.4, FR-9.1, NFR-3.3, §8-11

**Steps**
1. As I1, list today's expected visitors, then the historical visit log, then search by
   V2's candidate name and by V2's mobile number.
2. As S1 and then A1, repeat the list and the search.

**Expected result**
- I1 sees only their own registrations in every path; V2 never appears, including in
  search results.
- S1 and A1 see all visits.

---

## 5. Refusal integrity and platform protections

### TC-AUTH-026 — A denied request leaves no trace of effect
**Type:** Security · **Traces:** §4 (Refusals), §8-12

**Steps**
1. Attempt each of: an unauthorised check-in, an unauthorised extension, an unauthorised
   cancel, and an unauthorised export.
2. Inspect visit state, extension counts, notifications, stored photographs and the audit trail.

**Expected result**
- No state transition, no notification raised, no photograph stored, no file produced.

### TC-AUTH-027 — Refusal does not leak the existence of another interviewer's candidate
**Type:** Security · **Traces:** §4 (Refusals), NFR-3.3

**Steps**
1. As I1, request a visit identifier that exists but belongs to I2.
2. As I1, request a visit identifier that exists for no visit at all.

**Expected result**
- The two responses are not distinguishable in a way that reveals the existence of
  I2's candidate.

### TC-AUTH-028 — Role and identity come from the session, never from the request
**Type:** Security · **Traces:** NFR-3.2, NFR-3.4, §8-13

**Steps**
1. Signed in as I1, send a request whose payload, headers or parameters assert
   `role = ADMIN` and a different user identity.

**Expected result**
- The request is evaluated using the session's values only, and is refused.
- The client-supplied role and identity values have no effect.

### TC-AUTH-029 — Injection patterns are rejected
**Type:** Security · **Traces:** NFR-3.7, §8-14

**Steps**
1. Submit injection payloads in the sign-in email field, in visit search, and in any
   free-text field that reaches a query.

**Expected result**
- Input is treated as data, never executed. No unintended records are returned, altered
  or deleted.

### TC-AUTH-030 — Stored and reflected XSS payloads are neutralised
**Type:** Security · **Traces:** NFR-3.7, §8-14

**Steps**
1. Register a candidate whose name contains a script payload.
2. View that candidate on the security dashboard, in the visit log, and in the audit trail.

**Expected result**
- The payload renders as inert text in every view; no script executes.

### TC-AUTH-031 — CSRF-style cross-origin state change is rejected
**Type:** Security · **Traces:** NFR-3.7, §8-14

**Steps**
1. With a valid S1 session, trigger a check-out request from a different origin without
   the expected anti-CSRF control.

**Expected result**
- Refused; the visit is not checked out.

---

## Traceability

| Source | Covered by |
|---|---|
| AC-10 | TC-AUTH-022, 023, 024 |
| §3.1 (sign-in, hashing, throttling, session) | TC-AUTH-001, 005, 006, 007, 008, 009 |
| §3 matrix / D-2 | TC-AUTH-002, 014–021 |
| FR-1.4, FR-9.1 (ownership scope) | TC-AUTH-025 |
| FR-3.5 (fail-safe check-in) | TC-AUTH-011 |
| FR-5.4 (notifications survive logout) | TC-AUTH-013 |
| FR-6.6, BR-5 | TC-AUTH-014, 023, 024 |
| BR-6 | TC-AUTH-015, 016 |
| FR-9.5, FR-9.6 | TC-AUTH-018, 019 |
| NFR-3.2, NFR-3.4 | TC-AUTH-020, 028 |
| NFR-3.3 | TC-AUTH-022, 024, 025, 027 |
| NFR-3.7 | TC-AUTH-029, 030, 031 |
| §7 (active flag) | TC-AUTH-003, 004 |
| O-3 (open) | TC-AUTH-010 |
| §8-1 … §8-14 | 001/002, 003, 005, 006, 007/008, 009/010, 011, 014, 015/016, 018/019/020, 025, 026, 028, 029/030/031 |
