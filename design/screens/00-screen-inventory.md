# Screen Inventory & Navigation Map

Every screen in v1, who reaches it, and which requirement puts it there. Nothing here exists
without a requirement behind it; nothing in the requirement lacks a screen.

---

## 1. Screens

| # | Screen | Route | Interviewer | Security | Admin | Source |
|---|---|---|:--:|:--:|:--:|---|
| 01 | Sign in | `/sign-in` | ✔ | ✔ | ✔ | §3.1, D-2 |
| 02 | Interviewer home — today & my candidates | `/` | ✔ | — | ✔ | FR-1.4, §3 |
| 03 | Register a candidate (create / edit) | `/register`, `/visits/:id/edit` | ✔ | ✘ | ✔ | FR-1.1–FR-1.5 |
| 04 | Notifications panel + extension | overlay, any route | ✔ | ✘ | ✔ | FR-5.2–FR-5.5, FR-6.1–FR-6.4 |
| 05 | Security gate dashboard | `/gate` | own only | ✔ | ✔ | FR-2.1–FR-2.6, FR-7.3 |
| 06 | Check-in flow | `/gate/check-in/:id` | ✘ | ✔ | ✔ | FR-3.1–FR-3.8, FR-10.3 |
| 07 | Check-out confirmation | overlay on `/gate` | ✘ | ✔ | ✔ | FR-4.1–FR-4.5 |
| 08 | Visit log | `/log` | own only | ✔ | ✔ | FR-9.1, FR-9.2 |
| 09 | Visit detail drawer + audit timeline | overlay on `/gate`, `/log` | own, no audit | all, no audit | all + audit | FR-9.2, FR-9.3, FR-9.6 |
| 10 | User & role management | `/admin/users` | ✘ | ✘ | ✔ | §3, §3.1 |
| 11 | Export & data retention | `/log` (export), `/admin/retention` | ✘ | ✘ | ✔ | FR-9.5, FR-10.1, FR-10.7 |

Blank cells mean the destination does not exist in that role's navigation **and** the server
refuses the request (NFR-3.2, NFR-3.3) — hiding the link is never the control.

---

## 2. Navigation per role

```
INTERVIEWER            SECURITY                 ADMIN
──────────────         ──────────────           ──────────────
Today          /       Gate         /gate       Gate          /gate
My candidates  /mine   Visit log    /log        Registrations /registrations
Register       /register                        Visit log     /log
Visit log      /log                             Audit         /log → drawer
                                                Users         /admin/users
🔔 Notifications                                Retention     /admin/retention
                                                🔔 Notifications
```

Security has no bell: overstay awareness for Security is the dashboard alert, not a notification
(notifications spec §3).

**Landing routes after sign-in**

| Role | Lands on | Why |
|---|---|---|
| Interviewer | `/` — today's own candidates | Their own registrations are the only thing they act on |
| Security | `/gate` | FR-2.1 says Security lands on the dashboard |
| Admin | `/gate` | The same operational picture, plus admin destinations in the rail |

---

## 3. Flow map

```
                 ┌──────────┐
                 │ Sign in  │
                 └────┬─────┘
          ┌───────────┼─────────────┐
          ▼           ▼             ▼
   Interviewer     Security       Admin
     home          /gate          /gate
       │             │              │
       │ Register    │ Expected row │ everything Security can do
       ▼             ▼              │ + Users, Retention, Audit, Export
  ┌──────────┐  ┌──────────────┐    │
  │ Register │  │  Check-in    │    │
  │ candidate│  │ 1 Verify     │    │
  └────┬─────┘  │ 2 Consent    │    │
       │        │ 3 Photo      │    │
       │        └──────┬───────┘    │
       │               ▼            │
       │          Inside group ◄────┘
       │               │
       │   effective end time passes
       │               ▼
       │        OVERDUE (amber)
       │         │           │
       │  bell ◄─┘           └──► dashboard amber row
       │   │
       │   ▼  Extend 15 min (max 2)
       │  EXTENDED (violet) ──► back to OVERDUE on expiry
       │               │
       │   2 extensions used, time elapses
       │               ▼
       │         OVERSTAY (red, pinned, banner)
       │               │
       └───────────────┴──► Check out (confirm) ──► CHECKED_OUT ──► Completed
                                                         │
   EXPECTED ──cancel (confirm)──► CANCELLED               ├──► Visit log
   EXPECTED ──end-of-day job────► NO_SHOW  ───────────────┘
                                                          └──► Audit timeline (Admin)
                                                          └──► CSV export (Admin)
                                                          └──► 90-day purge → anonymised row
```

---

## 4. Cross-cutting screen rules

1. **Today vs history.** `/gate` is today only. Any other date is `/log` (security-dashboard §6).
   The dashboard carries a "See another date" link into the log rather than a date picker, so the
   two views never blur.
2. **Live updates.** `/gate` and the notification bell refresh automatically with no manual reload
   (FR-2.6). Refresh preserves scroll position, search text and open overlays
   (security-dashboard §4.6).
3. **Every overlay is addressable but authorised.** The detail drawer and check-in flow have real
   URLs so a guard can be handed a link; the server re-checks role and ownership on every one
   (NFR-3.3, AC-10).
4. **Mobile shell.** Below `md` the left rail becomes a bottom tab bar and overlays become bottom
   sheets. The bell never moves off-screen (FR-5.4).
5. **Terminal states offer no actions.** `CHECKED_OUT`, `CANCELLED` and `NO_SHOW` rows have an
   empty action slot everywhere — not a disabled button.

---

## 5. Open items that shape screens

| Open item | Screens affected | How the design copes |
|---|---|---|
| O-3 session timeouts | All (session banner) | Component reads values from configuration; gate and office profiles are separate |
| O-4 consent wording | 06 Check-in | A fixed ~6-line block renders configured copy |
| O-5 end-of-day definition | 05, 06, 08, 11 | "End of day" is rendered as a configured label, never hard-coded in copy |
| O-1 refresh mechanism | 05, 04 | The design states the observable contract (≤30s) and no transport |
| O-6 first admin account | 10 Users | The screen assumes at least one Admin exists; provisioning is out of the UI |
