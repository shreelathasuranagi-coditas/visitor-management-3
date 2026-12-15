# Authentication & Authorisation — Module Specification

> Part of the Visitor & Interview Candidate Tracking System. Derived from `requirement.md` v1.0.

## 1. Purpose

This module establishes **who a request is from** and **what that identity is allowed to do**. It is the single gatekeeper in front of every other module: no registration, check-in, check-out, extension, log view, export or audit read happens without an authenticated identity carrying one of the three roles (`INTERVIEWER`, `SECURITY`, `ADMIN`).

Because the product exists to stop unauthorised people being inside the building (§1.1), the integrity of this module is the integrity of the system. It therefore owns email and password sign-in, session establishment and expiry, failed-login throttling, and the server-side permission decisions expressed by the §3 capability matrix.

This module does **not** own user records themselves — creation, role assignment and deactivation of accounts belong to the `users` module. This module consumes those records in order to authenticate and authorise.

## 2. Requirement coverage

| ID | What this module does for it |
|---|---|
| §3 (role / permission matrix) | Holds the authoritative permission matrix for all three roles and evaluates it server-side on every request. |
| §3.1 | Email and password sign-in, one-way password hashing with length and complexity rules, inactivity session expiry, failed-login throttling. |
| D-2 | Implements the confirmed decision: three roles, email plus password login, role-based access. |
| FR-1.4 | Enforces that an interviewer's reads and actions are scoped to their own registrations; Admin is unscoped. |
| FR-6.6 | Denies extension attempts from Security; permits only the registering interviewer or an Admin. |
| FR-9.1 | Enforces the ownership scope on visit-log reads (own only for Interviewer, all for Security and Admin). |
| NFR-3.2 | Authorisation decided server-side on every request; hidden interface controls are never the control. |
| NFR-3.3 | Cross-interviewer reads and actions blocked on every API path, not only in the interface. |
| NFR-3.7 | Defends the common web vulnerability classes — injection, XSS, CSRF and insecure direct object reference. |
| AC-10 | Direct-URL access to another interviewer's visit is refused by the server. |
| O-3 | Session timeout values (gate device versus office users) are left open and expressed as configuration. |
| O-1 | No stack choice is made here; the module is described as behaviour and contracts only. |
| BR-5 | Supplies the authorisation rule that only the registering interviewer or Admin may extend. |
| BR-6 | Supplies the authorisation rule that only Security or Admin may check in or check out. |

## 3. Roles and permissions

The table below restates the §3 matrix as this module's decision table. Every entry is enforced server-side (NFR-3.2).

| Capability | Interviewer | Security | Admin |
|---|:--:|:--:|:--:|
| Register a candidate | own only | — | any |
| Edit / cancel / reschedule a registration | own, while `EXPECTED` | — | any |
| View today's expected visitor list | own only | all | all |
| Capture photo and check in | — | yes | yes |
| Check out | — | yes | yes |
| Receive overstay notification | own (in-app) | dashboard | dashboard |
| Extend visit by 15 minutes | own, max 2 | — | yes |
| View historical visit log | own only | all | all |
| Export visit log to CSV | — | — | yes |
| Manage user accounts and roles | — | — | yes |
| View audit trail | — | — | yes |

Two orthogonal checks are always applied together: a **role check** ("may this role do this at all?") and an **ownership check** ("is this specific visit one this interviewer registered?"). Passing the role check never implies the ownership check; a request failing either is refused (NFR-3.3, AC-10).

## 4. Functional behaviour

**Sign-in.** A user presents an email address and a password. The system verifies the password against a stored one-way hash and, on success, establishes a session carrying the user's identity and role (§3.1, D-2). Only accounts marked active may sign in; the active flag is owned by `users` (§7) and is re-checked at sign-in rather than assumed from an existing session.

**Credential handling.** Passwords are never stored or logged in recoverable form — only a modern one-way hash (§3.1). Minimum length and complexity are enforced at the point a password is set or changed. A failed sign-in returns a message that does not reveal whether the email address exists.

**Failed-login throttling.** Repeated failed attempts against an account, or from a source, are progressively slowed or temporarily refused, to resist brute force (§3.1). Thresholds and lockout duration are operational configuration; requirement.md fixes only that throttling must exist.

**Session lifetime.** A session expires after a period of inactivity (§3.1). The gate (Security) session is expected to use a longer inactivity timeout than office users so guards are not forced to re-authenticate repeatedly during a shift. **The concrete timeout values are an open item (O-3) and are deliberately not fixed here**; the design requirement is that the timeout is a configurable value resolved per role, with separate gate and office profiles. On expiry the user is returned to sign-in with in-progress work discarded, and the gate flow must fail safe — an expired session may never silently complete a check-in.

**Sign-out.** An explicit sign-out invalidates the session immediately. Unread overstay notifications are unaffected and survive logout and re-login (FR-5.4); they belong to the user, not the session.

**Per-request authorisation.** Every request performs the role and ownership checks of §3 before any effect occurs (NFR-3.2). Authorisation is never inferred from which screen the caller came from, which fields the interface displayed, or any role or identity value supplied by the client. In particular:

- An interviewer requesting a visit they did not register is refused, whether by list, search, direct identifier or any other path (FR-1.4, FR-9.1, NFR-3.3, AC-10).
- Security requesting an extension is refused (FR-6.6, BR-5).
- An interviewer requesting check-in or check-out is refused (BR-6).
- Export and audit-trail reads are refused to anyone but Admin (§3, FR-9.5, FR-9.6).

**Refusals.** A denied request produces a clear, non-revealing refusal and makes no change to any visit, notification or stored data. A denial is distinguished from "not found" only where doing so would not leak the existence of another interviewer's candidate.

**Platform protections.** All traffic is served over an encrypted channel (NFR-3.1) and the application defends the common web vulnerability classes: injection, cross-site scripting, cross-site request forgery, and insecure direct object reference (NFR-3.7). The last is the same control as the ownership check — identifiers appearing in a request are always re-authorised against the caller, never trusted because the caller possesses them.

**Account provisioning.** There is no self-registration and no self-service password reset path stated in requirement.md; Admin creates and manages all accounts (§3.1), and that behaviour is specified in `users`. How the first Admin account comes into existence is an open item (O-6) and is not decided here.

## 5. Data touched

- **User** (§7) — read for authentication and authorisation: id, email, password hash, role, active flag, full name. This module writes only the password hash (when a password is set or changed) and any throttling state; every other User field is written by `users`.
- **Session state** — the authenticated identity, its role, and last-activity time. Session state is derived, holds no candidate personal data, and is discarded on expiry or sign-out.
- **Visit** (§7) — read-only, and only the `interviewer` reference, to evaluate ownership. This module never reads candidate personal fields.

No candidate personal data (name, mobile, email, ID proof digits, photograph) is read, stored or logged by this module.

## 6. Rules and constraints

- Authorisation is decided server-side on every request; hiding or disabling a control in the interface is a usability aid, never a security control (NFR-3.2).
- An interviewer may never read or act on another interviewer's visit via any path, including a directly constructed URL (NFR-3.3, AC-10).
- Only Security or Admin may check in or check out (BR-6); only the registering interviewer or Admin may extend (BR-5, FR-6.6); only Admin may export (FR-9.5), view the audit trail (FR-9.6) or manage accounts (§3).
- Role and identity are taken from the server-held session, never from a client-supplied value — consistent with the rule that security-relevant values are set by the server (NFR-3.4).
- Passwords are stored only as a modern one-way hash, with enforced minimum length and complexity (§3.1).
- Failed-login throttling must be present (§3.1); its thresholds are configuration.
- Sessions expire on inactivity, with a longer gate timeout than office users; **the values remain open (O-3)** and must not be settled as a design decision in this specification.
- Deactivating a user account (`users`) prevents further sign-in and must not retroactively alter any historical visit or audit record.
- The technology used to implement sessions, hashing and transport is **open (O-1)**; this specification constrains behaviour only.

## 7. Dependencies on other modules

- **users** — owns the User record (creation, role assignment, active flag) that this module authenticates against.
- **visits** — supplies the registering-interviewer reference used for every ownership check.
- **registration**, **check-in**, **check-out**, **extensions**, **visit-log**, **export**, **audit-trail**, **security-dashboard**, **notifications**, **data-retention**, **overstay**, **no-show**, **scheduler** — all consume this module's identity and permission decisions before performing any action; none implement role checks independently of this matrix.
- **photo-storage** — relies on this module's identity to serve photographs only to authenticated users permitted to view that visit (FR-10.5).
- **audit-trail** — records the acting user and their role, which this module resolves for every audited event (FR-9.3).

## 8. Acceptance criteria

Restated from §9:

- **AC-10** An interviewer attempts to view or extend another interviewer's visit by direct URL and is denied by the server.

Derived from the requirements this module covers:

1. A user with valid credentials for an active account signs in and receives a session carrying exactly one role of `INTERVIEWER`, `SECURITY` or `ADMIN` (§3.1, §7).
2. A user whose account is marked inactive cannot sign in, even with correct credentials (§7).
3. An incorrect password is refused with a message that does not reveal whether the email address exists (§3.1).
4. Repeated failed sign-in attempts are throttled rather than accepted indefinitely (§3.1).
5. A stored password is never retrievable in plaintext, and a password failing the minimum length or complexity rule is rejected when set (§3.1).
6. A session left idle beyond its configured inactivity timeout requires re-authentication; the gate profile's timeout is independently configurable from the office profile, and **no specific value is asserted here because O-3 is open**.
7. An expired session attempting to confirm a check-in is refused and no visit state changes (§3.1, FR-3.5).
8. A Security user attempting to extend a visit is refused server-side and the extension count is unchanged (FR-6.6, BR-5).
9. An Interviewer user attempting to check in or check out a visit is refused server-side (BR-6).
10. A non-Admin user attempting a CSV export, an audit-trail read, or any account-management action is refused server-side (§3, FR-9.5, FR-9.6).
11. An interviewer listing today's visitors or the historical visit log receives only their own registrations; Security and Admin receive all (FR-1.4, FR-9.1).
12. Every denied request leaves no trace of effect: no state transition, no notification, no photograph stored.
13. A request whose payload claims a different role or identity than the session holds is evaluated using the session's values only (NFR-3.2, NFR-3.4).
14. Requests exercising injection, cross-site scripting, cross-site request forgery and direct-object-reference patterns are rejected (NFR-3.7).
