# 02 — User & role management

> Spec: [`../specifications/users/spec.md`](../specifications/users/spec.md) ·
> Tests: `../specifications/users/test-cases.md` · Phase 1
> Depends on: [00 Foundations](00-foundations.md), [01 Auth](01-auth.md)

Admin-only account administration. There is no self-registration anywhere in the product.

## Data

Owns **User** — `id`, `full_name`, `email` (unique, the sign-in identifier), `password_hash`
(written through [01](01-auth.md)), `role` (exactly one of `INTERVIEWER|SECURITY|ADMIN`),
`is_active`, `created_at`.

## API — Admin only, every route

```
GET   /api/users?role=&active=&q=
POST  /api/users                  {full_name, email, role, password}
PATCH /api/users/{id}             {full_name?, email?, role?}
POST  /api/users/{id}/password
POST  /api/users/{id}/deactivate
POST  /api/users/{id}/activate
```

Any signed-in user may read their own name, email and role through `GET /api/auth/me`.

## Rules to enforce server-side

- Only Admin creates, edits, re-roles, deactivates or reactivates. There is no own-only variant —
  Interviewer and Security have zero account-management capability.
- Email is unique and is the sign-in identifier. A duplicate is rejected.
- Exactly one role per account. No multi-role, no inheritance.
- **Accounts are deactivated, never deleted** — visits, audit events and notifications reference
  them.
- Deactivating or re-roling **never** alters historical attribution: past audit rows keep the
  `actor_role` captured at the time, and existing registrations are neither cancelled nor
  reassigned. A role change affects future authorisation only.
- Self-deactivation is refused.
- User accounts are outside the 90-day candidate purge entirely.
- At least one Admin must exist before anything else works — created by `seed.py` (D-15).

## Implementation steps

1. `routers/users.py` with `require_role("ADMIN")` on every route.
2. `seed.py` — idempotent: create the first Admin if absent, optionally demo accounts per role.
3. The interviewer picker used by [05 Registration](05-registration.md) reads this list.

## UI

Screen 10, `/admin/users` (`../design/screens/10-admin-users.md`). Table of Name / Email / Role /
Status with search, role filter and a show-inactive toggle; Add-user drawer. Role is chosen from
radio cards carrying a capability blurb, and a role change shows a forward-only consequence note.
Deactivation goes through a confirmation modal naming the user; there is no delete control at all.

## Tests — `test_users.py`

- Non-Admin refused on every route, server-side.
- Duplicate email rejected.
- Deactivated account cannot sign in; its historical attribution is unchanged.
- A role change does not rewrite past audit rows or reassign registrations.
- Self-deactivation refused.

## Done when

An Admin can run the full account lifecycle, no other role can touch any of it, and no historical
record shifts when an account changes.
