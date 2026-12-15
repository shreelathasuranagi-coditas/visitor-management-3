# 10 — User & role management

**Route:** `/admin/users` · **Roles:** Admin only · **Source:** §3, §3.1, A6, D-2, users spec

---

## Purpose

There is no self-registration anywhere in this product: every account exists because an Admin
created it (§3.1). This screen is that path — create accounts, assign exactly one role, correct
details, reset passwords, and deactivate people who have left.

Accounts are **never deleted**, because visits, notifications and audit events reference them and
audit records can never be removed (users spec §6, BR-11). The design has no delete control.

---

## Layout

```
┌───────────────────────────────────────────────────────────────────┐
│  Users                                            [+ Add user]    │
│  [🔍 name or email]   [ Role ▾ ]   [ ☑ Show inactive ]            │
│                                                                   │
│ ┌────────────────────┬──────────────────┬───────────┬───────────┐ │
│ │ NAME               │ EMAIL            │ ROLE      │ STATUS    │ │
│ ├────────────────────┼──────────────────┼───────────┼───────────┤ │
│ │ A. Mehta           │ a.mehta@co.com   │💼 Interviewer│ ● Active │ │
│ │ R. Kumar           │ r.kumar@co.com   │🛡 Security │ ● Active  │ │
│ │ S. Rao             │ s.rao@co.com     │💼 Interviewer│ ○ Inactive│ │
│ │ P. Shah            │ p.shah@co.com    │⚙ Admin    │ ● Active  │ │
│ └────────────────────┴──────────────────┴───────────┴───────────┘ │
└───────────────────────────────────────────────────────────────────┘
```

Row click opens the user drawer. Inactive rows are muted at 70% opacity with an `○ Inactive`
badge — readable, not hidden, since their historical records still matter.

---

## Add / edit user

Drawer form, max 480px:

| Field | Control | Rules |
|---|---|---|
| Full name | text | required |
| Email address | email | required, unique across accounts, the sign-in identifier. Helper: "Use the company email address." (A6) |
| Role | radio group of three cards | Exactly one. No multi-role, no inheritance (users spec §4) |
| Password | password + generate | Required on create. Strength meter with the enforced minimum length and complexity; the rules are listed as a checklist that ticks as they are met |
| Status | switch | Edit mode only — Active / Inactive |

The three role cards carry a one-line description of what the role can do, taken from the §3
matrix, so an Admin picks by capability rather than by name:

```
┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│ 💼 Interviewer│ │ 🛡 Security   │ │ ⚙ Admin      │
│ Registers    │ │ Checks        │ │ Everything,  │
│ their own    │ │ visitors in   │ │ plus users,  │
│ candidates;  │ │ and out at    │ │ audit and    │
│ extends      │ │ the gate      │ │ CSV export   │
│ their visits │ │               │ │              │
└──────────────┘ └──────────────┘ └──────────────┘
```

Password values are never displayed after creation and never retrievable — the drawer shows
`Reset password` instead, not the stored value (§3.1).

---

## Role change

Changing a role shows an inline consequence note before saving:

> **A. Mehta will become Security.**
> They will no longer be able to register candidates or extend visits, and will gain check-in and
> check-out at the gate. Their existing registrations stay attributed to them, and past audit
> entries keep the role recorded at the time.

That second sentence is the design's way of carrying users spec §4: a role change is forward-only
and never rewrites history (FR-9.3, FR-9.4).

---

## Deactivation

Confirmation modal, danger:

> **Deactivate A. Mehta?**
> They won't be able to sign in. Their registrations, notifications and audit history stay exactly
> as they are. You can reactivate them later.
> `[ Keep active ]  [ Deactivate ]`

Deactivation never cancels or reassigns their registrations: a deactivated interviewer's
`EXPECTED` visits remain checkable-in by Security and extendable by an Admin (users spec §8.7).
Where that matters, the user drawer shows a count — "3 upcoming registrations" — linking into the
visit log filtered to that interviewer, so the Admin can see what they are leaving behind.

---

## States

| State | Rendering |
|---|---|
| Loading | Table skeleton |
| Empty (unfiltered) | Not reachable in practice — at least one Admin must exist. The screen assumes it; **how the first Admin is provisioned is O-6 and lives outside the UI** |
| Duplicate email | Field error: "That email address already has an account." |
| Self-deactivation | Blocked with an inline explanation: "You can't deactivate your own account." (a safety design decision, not a stated requirement) |
| Weak password | Checklist items stay unticked; save disabled with the unmet rule named |

---

## What this screen does not do

- **No delete.** Deactivate only (users spec §6).
- **No bulk role change.** Each change carries a consequence note and is made deliberately.
- **No candidate data.** Users are staff; the 90-day candidate purge does not touch them
  (FR-10.1, users spec §6).
- **No self-service anything** — this is the only place accounts come from.

---

## Accessibility

- Role cards are a labelled radio group, keyboard-navigable with arrow keys.
- The password checklist is `aria-live="polite"` so each satisfied rule is announced once.
- The consequence note on role change is `role="status"` and sits before the save button in tab
  order.
- Status badges are icon + word, never a coloured dot alone.

---

## Requirement mapping

| Requirement | How |
|---|---|
| §3 | Admin-only; the capability matrix is surfaced as role-card descriptions |
| §3.1 | Admin creates and manages all accounts; passwords set here, never displayed |
| §7 (User) | Name, email, role, active flag; created-at shown in the drawer |
| A6 | Company email treated as the identifier, with helper copy |
| D-2 | Exactly three roles, one per account |
| users §4 | Role changes are forward-only; deactivation preserves history |
| FR-1.1 | The interviewer selection on registration draws from accounts managed here |
| O-6 | First-admin provisioning explicitly left outside the interface |
