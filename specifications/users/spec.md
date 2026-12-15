# User & Role Management — Module Specification

> Part of the Visitor & Interview Candidate Tracking System. Derived from `requirement.md` v1.0.

## 1. Purpose

This module owns the **User** record: the accounts that interviewers, security guards and administrators use to reach the system, and the role attached to each one. It exists because the system has no self-registration path — Admin creates and manages all accounts (§3.1), and every permission decision made elsewhere starts from the role stored here.

Its scope is deliberately narrow: create an account, set or change its role, keep its identifying details current, and deactivate it when the person should no longer have access. Authenticating those accounts, holding sessions and evaluating permissions belong to `auth`.

Users are internal staff, not candidates. No candidate personal data lives in this module, and the 90-day purge of candidate data (FR-10.1) does not apply to user accounts.

## 2. Requirement coverage

| ID | What this module does for it |
|---|---|
| §3 ("Manage user accounts and roles") | Provides the Admin-only capability to create, view, update, role-assign and deactivate accounts; denied to Interviewer and Security. |
| §3.1 | Admin creates and manages all accounts (Interviewer, Security, Admin); passwords set here are stored only as a one-way hash meeting the length and complexity rules. |
| §7 (User entity) | Owns the conceptual User record: id, full name, email, password hash, role, active flag, created at. |
| A6 | Assumes interviewers are employees with company email addresses, and treats the email address as the account identifier. |
| D-2 | Supplies the three roles — `INTERVIEWER`, `SECURITY`, `ADMIN` — that role-based access is built on. |
| NFR-3.2 | Every account-management action is authorised server-side as Admin-only. |
| O-6 | Initial Admin account provisioning is left open; this module does not decide between seed script and manual setup. |
| O-1 | No stack choice is made; the module is described as behaviour and contracts only. |
| FR-1.1 | Supplies the selectable interviewer identity that a registration is attributed to (auto-filled for an Interviewer, selectable by Admin). |
| FR-9.3 | Supplies the acting user and role recorded against every audited event. |

## 3. Roles and permissions

| Capability | Interviewer | Security | Admin |
|---|:--:|:--:|:--:|
| Create a user account | — | — | yes |
| Assign or change a role | — | — | yes |
| View the list of user accounts | — | — | yes |
| Edit an account's name or email | — | — | yes |
| Set or reset an account's password | — | — | yes |
| Deactivate or reactivate an account | — | — | yes |
| View own name, email and role | yes | yes | yes |

Account management is Admin-only in the §3 matrix, with no "own only" variant: Interviewer and Security have no account-management capability at all. Attempts by either are refused server-side by `auth` (NFR-3.2). Every user can see their own identity and role, since the interface must show who is signed in, but that is a read of their own record only.

## 4. Functional behaviour

**Creating an account.** An Admin creates a user by supplying full name, email address and role (§3.1, §7). The account is created active, with a created-at timestamp set by the server. The email address is the account identifier used at sign-in and must be unique across accounts. Interviewer accounts are expected to carry company email addresses (A6); the system does not need to verify employment, but the email is treated as the stable identifier of an employee.

**Roles.** Exactly one role is assigned per account, from `INTERVIEWER`, `SECURITY` or `ADMIN` (§7, D-2). There is no multi-role account and no role inheritance. An Admin can change an account's role; the change takes effect for permission decisions made after it, and does not alter any historical visit or audit record already attributed to that user (FR-9.4).

**Initial password.** An Admin sets or resets an account's password. Passwords are held only as a modern one-way hash and must meet the enforced minimum length and complexity (§3.1) — the hashing and rule enforcement themselves live in `auth`; this module supplies the Admin-facing path to invoke them. requirement.md defines no self-service password reset, so password recovery is an Admin action.

**Editing an account.** An Admin can correct an account's full name and email address. Changing an email address changes the sign-in identifier for that person; the account identity (its id) is unchanged, so all visits and audit events attributed to that user remain attributed to them.

**Deactivation.** An Admin can clear the active flag on an account (§7). A deactivated account can no longer sign in (`auth`), but the record itself is retained, because visits and audit events reference it (§7, FR-9.4). Deactivation is therefore the correct way to remove a departing employee's access — accounts are not deleted. Reactivation restores sign-in.

**Effect on existing visits.** Deactivating or re-roling an interviewer does not cancel, reassign or alter their registrations. Visits in `EXPECTED` remain registered to that interviewer, and overstay notifications (FR-5.2) still address that recipient. Where a visit must be acted on after its interviewer loses access, Admin retains the ability to act on any visit (§3) — including extending it (FR-6.6) and cancelling it while `EXPECTED` (FR-1.3).

**Listing and search.** An Admin can view the accounts in the system with their name, email, role and active status, in order to pick an interviewer when registering on someone's behalf (FR-1.1) and to audit who holds which role.

**Interviewer selection.** When a registration is created, the interviewer is auto-filled from the signed-in user, and an Admin may instead select another user (FR-1.1). The selectable set is drawn from this module; only accounts with the `INTERVIEWER` role are meaningful as the registering interviewer, since the capability matrix grants registration ownership to that role.

**Audit of account changes.** §7's `VisitAuditEvent` is scoped to visits, and FR-9.3 enumerates visit events only. requirement.md does not state that account-management actions are themselves written to the visit audit trail, and this specification does not invent such a requirement; it notes only that the acting user and role recorded on every visit event (FR-9.3) are resolved from records owned here.

**Initial Admin.** The system needs at least one Admin account to exist before any other account can be created. **How that first account is provisioned — seed script or manual setup — is an open item (O-6) and is not decided here.**

## 5. Data touched

- **User** (§7) — owned and written by this module: id, full name, email, password hash (written via `auth`), role (`INTERVIEWER` | `SECURITY` | `ADMIN`), active flag, created at.
- **Visit** (§7) — read-only reference target. Visits point at User for the registering interviewer, the checking-in guard, the checking-out guard, and the user who acknowledged an overstay. This module never modifies visits.
- **VisitAuditEvent** (§7) — read-only reference target; events carry an actor reference and the actor's role at the time of the event.
- **Notification** (§7) — read-only reference target; notifications are addressed to a recipient User.

No candidate personal data is held by this module.

## 6. Rules and constraints

- Only an Admin may create, edit, role-assign, deactivate or reactivate an account; the capability is absent for Interviewer and Security (§3) and the restriction is enforced server-side (NFR-3.2).
- There is no self-registration: every account originates from an Admin action (§3.1).
- Each account holds exactly one role from `INTERVIEWER`, `SECURITY` or `ADMIN` (§7, D-2).
- Email addresses are unique across accounts and serve as the sign-in identifier; interviewer accounts are assumed to be company email addresses (A6).
- Passwords are stored only as a modern one-way hash with enforced minimum length and complexity (§3.1); plaintext passwords are never stored, displayed or logged.
- Accounts are deactivated, never deleted, because visits, notifications and audit events reference them and audit records can never be edited or deleted by any role (FR-9.4, BR-11).
- Deactivating an account removes sign-in ability immediately but changes no historical record and no visit state.
- Changing an account's role affects only subsequent permission decisions; prior audit entries retain the actor role recorded at the time (FR-9.3).
- User accounts are staff records and are outside the scope of the 90-day candidate-data purge (FR-10.1, FR-10.2).
- Provisioning of the first Admin account remains **open (O-6)**; the technology used to store accounts remains **open (O-1)**.

## 7. Dependencies on other modules

- **auth** — consumes the User record to authenticate sign-in and to evaluate the role on every request; also owns password hashing, complexity enforcement and the Admin-only authorisation of every action in this module.
- **registration** — resolves the registering interviewer from this module, auto-filling the signed-in user or letting an Admin select another (FR-1.1).
- **visits** — stores references to users as registering interviewer, checking-in guard, checking-out guard and overstay acknowledger.
- **check-in**, **check-out** — record the acting security user resolved from this module (FR-3.5, FR-4.3).
- **extensions** — checks the acting user against the registering interviewer or Admin role (FR-6.6).
- **notifications** — addresses in-app notifications to a recipient user held here (FR-5.2, §7).
- **audit-trail** — records the acting user and their role for every audited event (FR-9.3).
- **visit-log**, **export**, **security-dashboard** — display interviewer names resolved from this module and filter the log by interviewer (FR-9.1, FR-2.2).
- **data-retention** — purges candidate data only; user accounts are explicitly out of its scope (FR-10.1).

## 8. Acceptance criteria

From §9, the criterion that depends on this module's data:

- **AC-10** An interviewer attempts to view or extend another interviewer's visit by direct URL and is denied by the server — the ownership comparison relies on the distinct user identities held here.

Derived from the requirements this module covers:

1. An Admin creates an account with full name, email and one of the three roles; the account is created active with a server-set created-at timestamp (§3.1, §7).
2. A second account cannot be created with an email address already in use (§7, A6).
3. An Admin can change an account's role, and the next permission decision for that user reflects the new role (§3, §7).
4. A role change leaves every existing visit and audit entry attributed to that user unchanged, including the actor role recorded on past events (FR-9.3, FR-9.4).
5. An Admin deactivates an account; the user can no longer sign in, while their past visits, notifications and audit entries remain intact and readable (§7, FR-9.4).
6. Reactivating a deactivated account restores the ability to sign in (§7).
7. A deactivated interviewer's `EXPECTED` visits remain valid and checkable-in by Security, and remain extendable by an Admin (FR-3.8, FR-6.6).
8. An Interviewer or Security user attempting any account-management action is refused server-side (§3, NFR-3.2).
9. An Admin setting or resetting a password supplies one that must satisfy the minimum length and complexity rules; the stored value is never retrievable in plaintext (§3.1).
10. When an Admin registers a candidate, the interviewer can be selected from existing accounts rather than defaulting to the Admin (FR-1.1).
11. A user of any role can see their own name, email and role while signed in, and no other account's details unless they are an Admin (§3).
12. Account records are unaffected by the 90-day candidate purge; a purge run leaves every user account intact (FR-10.1, FR-10.2).
13. The system behaves correctly with at least one Admin account present; **how that account is first provisioned is not asserted by this specification (O-6)**.
