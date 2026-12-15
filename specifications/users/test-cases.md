# User & Role Management — Test Cases

> Derived from `specifications/users/spec.md` and `requirement.md` v1.0.
> No implementation exists yet (O-1 open), so cases are written against stated behaviour
> and contracts only.

## Conventions

- **Type** — Positive, Negative, Boundary, Security, or Open (blocked on an undecided item).
- **Traces** — the source id in `requirement.md`, or the spec's §8 derived criterion (`§8-n`).
- Account management is Admin-only with no "own only" variant; the authorisation itself is
  enforced by `auth` (NFR-3.2).

## Global preconditions

- An active Admin account A1 exists.
- Interviewer accounts I1, I2 and security account S1 exist and are active.
- Visit V1 is registered by I1.

---

## 1. Creating accounts

### TC-USERS-001 — Admin creates an account with name, email and role
**Type:** Positive · **Traces:** §3.1, §7, §8-1

**Steps**
1. As A1, create a user with full name, email address and role `INTERVIEWER`.

**Expected result**
- The account is created and is active.
- `created at` is a server-set timestamp; a client-supplied value is ignored (NFR-3.4).
- The account carries exactly the role supplied.

### TC-USERS-002 — An account can be created in each of the three roles
**Type:** Positive · **Traces:** D-2, §7

**Steps**
1. As A1, create one account each with role `INTERVIEWER`, `SECURITY` and `ADMIN`.

**Expected result**
- All three are created and each carries exactly one role.

### TC-USERS-003 — A role outside the three permitted values is rejected
**Type:** Negative · **Traces:** §7, D-2, §6

**Steps**
1. As A1, attempt to create an account with a role value that is not one of the three.

**Expected result**
- Rejected; no account is created.

### TC-USERS-004 — Duplicate email address is rejected
**Type:** Negative · **Traces:** §7, A6, §8-2

**Steps**
1. As A1, create an account with email `x@company.com`.
2. Attempt to create a second account with the same email address.

**Expected result**
- The second creation is rejected. The email address is unique across accounts and is the
  sign-in identifier.

### TC-USERS-005 — There is no self-registration path
**Type:** Security · **Traces:** §3.1, §6

**Steps**
1. Signed out, attempt to create an account.
2. Signed in as I1 and then S1, attempt to create an account.

**Expected result**
- Every attempt refused. Every account originates from an Admin action.

### TC-USERS-006 — An account cannot hold more than one role
**Type:** Negative · **Traces:** §4 (Roles), §6

**Steps**
1. As A1, attempt to assign two roles to a single account.

**Expected result**
- Rejected. There is no multi-role account and no role inheritance.

---

## 2. Role assignment and change

### TC-USERS-007 — Admin changes a role and the next permission decision reflects it
**Type:** Positive · **Traces:** §3, §7, §8-3

**Steps**
1. As A1, change account S1 from `SECURITY` to `INTERVIEWER`.
2. Sign in as S1 and attempt a check-in.

**Expected result**
- The role change succeeds.
- The check-in is now refused, because permission decisions made after the change use the
  new role (BR-6).

### TC-USERS-008 — Role change does not alter historical visits or audit entries
**Type:** Positive · **Traces:** FR-9.3, FR-9.4, §8-4

**Preconditions:** S1 checked visit V1 in while holding the `SECURITY` role, producing an audit event.

**Steps**
1. As A1, change S1's role to `INTERVIEWER`.
2. As A1, read V1's audit trail and the visit record.

**Expected result**
- V1 still records S1 as the checking-in user.
- The *checked in* audit event still records the actor role as `SECURITY` — the role held
  at the time of the event, not the current one.

---

## 3. Editing accounts

### TC-USERS-009 — Admin corrects an account name and email
**Type:** Positive · **Traces:** §4 (Editing an account)

**Steps**
1. As A1, change I1's full name and email address.

**Expected result**
- Both are updated. The account id is unchanged.

### TC-USERS-010 — Changing an email changes the sign-in identifier but not attribution
**Type:** Positive · **Traces:** §4 (Editing an account), §7

**Steps**
1. As A1, change I1's email address.
2. Attempt sign-in with the old email, then with the new email.
3. Read visit V1 and its audit trail.

**Expected result**
- The old email no longer signs in; the new email does.
- V1 remains attributed to I1, and existing audit events remain attributed to I1.

---

## 4. Passwords

### TC-USERS-011 — Admin sets or resets an account password
**Type:** Positive · **Traces:** §3.1, §8-9

**Steps**
1. As A1, set a new password on I1 that meets the length and complexity rules.
2. Sign in as I1 using the new password.

**Expected result**
- The password is accepted and sign-in succeeds.

### TC-USERS-012 — A password failing length or complexity is rejected
**Type:** Negative · **Traces:** §3.1, §8-9

**Steps**
1. As A1, attempt to set a password below the minimum length, then one failing complexity.

**Expected result**
- Both rejected; the existing password remains in force.

### TC-USERS-013 — A stored password is never retrievable in plaintext
**Type:** Security · **Traces:** §3.1, §6, §8-9

**Steps**
1. As A1, set a password, then view the account in the account list and in any detail view.
2. Inspect the stored record and application logs.

**Expected result**
- No view, record, log line or response contains the plaintext password; only a one-way
  hash is stored.

### TC-USERS-014 — There is no self-service password reset path
**Type:** Negative · **Traces:** §4 (Initial password), `auth` §4

**Steps**
1. Signed out, look for and attempt any self-service password reset.

**Expected result**
- No such path exists. Password recovery is an Admin action.
- *`requirement.md` defines no self-service reset; this case asserts its absence, not a
  rejection message.*

---

## 5. Deactivation and reactivation

### TC-USERS-015 — Deactivating an account removes sign-in ability
**Type:** Positive · **Traces:** §7, §8-5

**Steps**
1. As A1, clear the active flag on I1.
2. Attempt to sign in as I1 with the correct password.

**Expected result**
- Sign-in is refused.

### TC-USERS-016 — A deactivated account is retained, not deleted
**Type:** Positive · **Traces:** §7, FR-9.4, BR-11, §8-5

**Steps**
1. Deactivate I1.
2. As A1, read visit V1, I1's notifications, and V1's audit trail.

**Expected result**
- The user record still exists.
- V1 is still attributed to I1, notifications still reference I1, and audit entries are
  intact and readable. Accounts are deactivated, never deleted.

### TC-USERS-017 — Reactivation restores sign-in
**Type:** Positive · **Traces:** §7, §8-6

**Steps**
1. Deactivate I1, then reactivate I1.
2. Sign in as I1.

**Expected result**
- Sign-in succeeds again.

### TC-USERS-018 — Deactivation does not alter visit state
**Type:** Positive · **Traces:** §4 (Effect on existing visits), §8-5

**Preconditions:** I1 has visits in `EXPECTED` and in `CHECKED_IN`.

**Steps**
1. Deactivate I1.
2. Inspect both visits.

**Expected result**
- Neither visit is cancelled, reassigned or altered. States are unchanged.

### TC-USERS-019 — A deactivated interviewer's EXPECTED visit remains checkable-in
**Type:** Positive · **Traces:** FR-3.8, §8-7

**Preconditions:** I1 is deactivated; V1 is `EXPECTED` and inside the check-in window.

**Steps**
1. As S1, check V1 in with a photograph.

**Expected result**
- Check-in succeeds. The deactivated interviewer does not block the gate.

### TC-USERS-020 — A deactivated interviewer's visit remains extendable by an Admin
**Type:** Positive · **Traces:** FR-6.6, §8-7

**Preconditions:** I1 is deactivated; V1 is `OVERDUE` with 0 extensions used.

**Steps**
1. As A1, extend V1 by 15 minutes.

**Expected result**
- The extension succeeds and the count reads 1. Admin retains the ability to act on any visit.

### TC-USERS-021 — Overstay notifications still address a deactivated interviewer
**Type:** Positive · **Traces:** FR-5.2, §4 (Effect on existing visits)

**Steps**
1. Deactivate I1 while V1 is `CHECKED_IN`.
2. Let V1's effective end time pass with no check-out.

**Expected result**
- A notification is still raised addressed to I1 as the registering interviewer. The
  recipient reference is unaffected by the active flag.

---

## 6. Listing, visibility and interviewer selection

### TC-USERS-022 — Admin lists accounts with name, email, role and active status
**Type:** Positive · **Traces:** §4 (Listing and search)

**Steps**
1. As A1, view the account list.

**Expected result**
- Each row shows full name, email, role and active status.

### TC-USERS-023 — Any user can see their own name, email and role
**Type:** Positive · **Traces:** §3, §8-11

**Steps**
1. Sign in as I1, then S1, and view the signed-in identity.

**Expected result**
- Each sees their own name, email and role.

### TC-USERS-024 — A non-Admin cannot see another account's details
**Type:** Security · **Traces:** §3, NFR-3.2, §8-11

**Steps**
1. As I1, attempt to view the account list and to read S1's account by direct identifier.

**Expected result**
- Both refused server-side.

### TC-USERS-025 — Admin registering a candidate can select an interviewer other than themselves
**Type:** Positive · **Traces:** FR-1.1, §8-10

**Steps**
1. As A1, begin a registration and inspect the interviewer field.
2. Select I2 and submit.

**Expected result**
- The interviewer field is selectable rather than fixed to A1.
- The created visit is attributed to I2, and appears in I2's own registration list.

### TC-USERS-026 — Only INTERVIEWER-role accounts are meaningful as the registering interviewer
**Type:** Negative · **Traces:** §4 (Interviewer selection), §3

**Steps**
1. As A1, inspect the selectable interviewer set during registration.

**Expected result**
- The set is drawn from accounts holding the `INTERVIEWER` role, since registration
  ownership is granted to that role.

---

## 7. Authorisation and retention boundaries

### TC-USERS-027 — Interviewer and Security are refused every account-management action
**Type:** Security · **Traces:** §3, NFR-3.2, §8-8

**Steps**
1. As I1, then as S1, attempt each of: create account, change role, edit name/email,
   set password, deactivate, reactivate, list accounts.

**Expected result**
- All refused server-side; no account is created or modified by any attempt.

### TC-USERS-028 — The 90-day candidate purge leaves user accounts intact
**Type:** Positive · **Traces:** FR-10.1, FR-10.2, §8-12

**Preconditions:** Visits older than 90 days exist, attributed to I1.

**Steps**
1. Run the retention purge job.
2. Inspect all user accounts.

**Expected result**
- Every user account is intact — name, email, role and active flag unchanged.
- User accounts are staff records and are outside the purge scope; the anonymised visit
  records still reference their interviewer.

### TC-USERS-029 — The system operates with at least one Admin present
**Type:** Open · **Traces:** O-6, §8-13

**Steps**
1. With one Admin account present, exercise account creation for the other roles.

**Expected result**
- Account management works as specified.
- **Blocked on O-6** for how the first Admin is provisioned — seed script versus manual
  setup is undecided, so no provisioning mechanism is asserted.

---

## Traceability

| Source | Covered by |
|---|---|
| AC-10 (distinct identities) | TC-USERS-025, and `auth/test-cases.md` TC-AUTH-022 |
| §3 (Admin-only matrix) | TC-USERS-005, 024, 027 |
| §3.1 (Admin manages accounts, hashing) | TC-USERS-001, 011, 012, 013, 014 |
| §7 (User entity, active flag) | TC-USERS-001, 004, 015, 016, 017 |
| A6 (company email as identifier) | TC-USERS-004, 010 |
| D-2 (three roles) | TC-USERS-002, 003, 006 |
| FR-1.1 (interviewer selection) | TC-USERS-025, 026 |
| FR-3.8 / FR-6.6 (deactivated interviewer) | TC-USERS-019, 020 |
| FR-5.2 (notification recipient) | TC-USERS-021 |
| FR-9.3 / FR-9.4 (actor role at time of event) | TC-USERS-008, 016 |
| FR-10.1 / FR-10.2 (purge scope) | TC-USERS-028 |
| NFR-3.2 | TC-USERS-024, 027 |
| O-6 (open) | TC-USERS-029 |
| §8-1 … §8-13 | 001, 004, 007, 008, 015/016, 017, 019/020, 027, 011/012/013, 025, 023/024, 028, 029 |
