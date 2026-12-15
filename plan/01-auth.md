# 01 — Authentication & authorisation

> Spec: [`../specifications/auth/spec.md`](../specifications/auth/spec.md) ·
> Tests: `../specifications/auth/test-cases.md` · Phase 1
> Depends on: [00 Foundations](00-foundations.md), [02 Users](02-users.md)

Every other feature sits behind this one. It owns sign-in, the session, and the single place a
role or ownership check is made.

## Data

Owns **Session** (`token`, `user_id`, `created_at`, `last_activity_at`). Writes `User.password_hash`
only; the rest of `User` belongs to [02](02-users.md). Reads `Visit.interviewer_id` for ownership
checks — never candidate data.

## API

```
POST /api/auth/sign-in    {email, password} -> {user}; sets HttpOnly SameSite=Strict cookie
POST /api/auth/sign-out   invalidates the session immediately
GET  /api/auth/me         -> {id, full_name, role} | 401
```

## Rules to enforce server-side

- **One identical failure message** for wrong password, unknown email, and deactivated account —
  never reveal which. A deactivated account cannot sign in.
- Passwords: argon2, one-way. Minimum 12 characters with complexity, enforced at set-time. Plain
  text is never stored, displayed or logged.
- **Failed-login throttling** — 5 failures per email+IP within 15 minutes, then refuse with a
  countdown.
- **Inactivity timeout resolved per role** (D-12): 30 minutes office, 12 hours gate. Each
  authenticated request refreshes `last_activity_at`.
- The gate flow **fails safe** — an expired session may never silently complete a check-in.
- Identity and role come **only** from the server session, never from a request payload, even one
  that claims otherwise.
- A denied request has zero side effects: no state change, no notification, nothing stored.
- No self-registration and no self-service password reset exist.

## Implementation steps

1. `security.py` — `hash_password`, `verify_password`, `create_session`, `validate_session`,
   `record_failed_attempt`, `is_throttled`.
2. `deps.py` — `current_user` (resolves cookie, applies the per-role timeout),
   `require_role(*roles)`, and `load_visit_for_user(visit_id, user)` returning **404, not 403**,
   for an interviewer requesting another interviewer's visit (NFR-3.3, AC-10).
3. `routers/auth.py` — the three routes above.
4. Defend injection, XSS, CSRF and IDOR (NFR-3.7). `SameSite=Strict` plus same-origin through the
   Vite proxy covers CSRF for v1.

## UI

Screen 01, `/sign-in` (`../design/screens/01-sign-in.md`). Two-pane at `lg`+, single column below
`md`. Email and password only — no reset, no sign-up, no remember-me. Submit routes to the
role's landing page. Shows the throttled state with a countdown, and a session-expired info alert
on arrival from a timeout.

`lib/auth.tsx` holds the context; `<RequireRole>` is a usability aid on top of server enforcement.

## Tests — `test_auth.py`

- All three roles sign in and carry exactly one role; no inheritance.
- Wrong password, unknown email and inactive account return the same message.
- Throttling engages after the threshold.
- A Security session survives a simulated 6 h idle; an Interviewer session does not.
- An expired session cannot complete a check-in.
- The role matrix on every route (see each feature plan).

## Done when

All three roles sign in, the two timeout profiles behave differently, and every route refuses the
roles it should — with the refusal coming from the server, not a hidden control.
