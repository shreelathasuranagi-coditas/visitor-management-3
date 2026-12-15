# 01 — Sign in

**Route:** `/sign-in` · **Roles:** all · **Source:** §3.1, D-2, auth spec

---

## Purpose

Establish identity and role. This is the only unauthenticated screen in the product. There is no
self-registration and no self-service password reset (auth spec §4) — so the screen must not
offer either, and must say where to go instead.

---

## Layout

Two panes at `lg`+, single column below `md`.

```
┌──────────────────────────────┬────────────────────────────────┐
│                              │                                │
│   ▌ Gatehouse                │        Sign in                 │
│                              │   Use your company email.      │
│   Know who is in the         │                                │
│   building, and why.         │   Email                        │
│                              │   ┌──────────────────────────┐ │
│   · Every visitor registered │   │ a.mehta@company.com      │ │
│     before they arrive       │   └──────────────────────────┘ │
│   · Photographed at the gate │   Password                     │
│   · Checked out, or escalated│   ┌──────────────────────────┐ │
│                              │   │ ••••••••••          [👁] │ │
│                              │   └──────────────────────────┘ │
│                              │                                │
│                              │   [        Sign in         ]   │
│                              │                                │
│                              │   Accounts are created by your │
│                              │   administrator. Contact them  │
│                              │   for access or a password     │
│                              │   reset.                       │
└──────────────────────────────┴────────────────────────────────┘
```

The left pane is a deep `--surface-inverse` panel carrying the wordmark and the product's three
promises, drawn straight from §1. Below `md` it collapses to the wordmark and a single line.

Form card: max 400px, `--surface-raised`, `--radius-card`, `--shadow-card`, 32px padding.

---

## States

| State | Rendering |
|---|---|
| Rest | Sign-in button enabled once both fields have content |
| Submitting | Button shows spinner, `aria-busy`, fields disabled |
| Invalid credentials | Inline danger alert above the form: "That email and password don't match an account." — deliberately not revealing whether the email exists (auth spec §4) |
| Inactive account | The same message. An inactive account must not be distinguishable from a wrong password |
| Throttled | Danger alert: "Too many attempts. Try again in a few minutes." Button disabled with a countdown. No lockout duration is asserted — it is configuration (auth spec §4) |
| Session expired (arriving from a timeout) | Info alert: "You were signed out after a period of inactivity. Sign in to continue." |
| Field errors | Per-field, on blur: "Enter your email address", "Enter your password" |

---

## Behaviour

- Email field has autofocus, `autocomplete="username"`; password `autocomplete="current-password"`.
- The reveal toggle is an icon button with `aria-label="Show password"` / `"Hide password"`.
- Enter submits from either field.
- On success the user lands on their role's home (see `00-screen-inventory.md` §2).
- **No "remember me", no "forgot password", no "create account".** Instead, the standing helper
  text names the administrator as the route to both access and resets.

---

## Responsive

| Breakpoint | Layout |
|---|---|
| < 768px | Single column; brand block becomes a 2-line header; card is full width with 16px gutters |
| ≥ 768px | Centred card on canvas |
| ≥ 1024px | Split pane, brand panel 44% |

At gate density the fields and button grow to 56px — a guard signing in at the start of a shift is
on the same device they will use all day.

---

## Accessibility

- The form is a real `<form>` with a submit button; `<h1>` is "Sign in".
- Error alerts are `role="alert"` and receive focus on appearance.
- The throttle countdown is `aria-live="polite"`, announced once per 30s rather than every second.
- Contrast on the inverse panel is checked for both themes; the panel is `--surface-inverse` with
  `--text-inverse`, not a gradient over an image.

---

## Requirement mapping

| Requirement | How this screen satisfies it |
|---|---|
| §3.1 | Email + password only, no alternative mechanism offered |
| §3.1 (throttling) | Throttled state with a non-specific message and a disabled submit |
| auth §4 (non-revealing refusal) | One identical message for wrong password, unknown email, inactive account |
| auth §4 (no self-service) | No reset or signup links anywhere; administrator named as the path |
| O-3 | Session expiry copy exists; the timeout value is configuration, never shown as a fixed number |
