# Build Plan

One plan per feature, mirroring the seventeen modules in `../specifications/`.

Read [`00-foundations.md`](00-foundations.md) first. It holds everything the feature plans assume:
the decisions of record, the data model, the two invariants every lifecycle module routes through,
the API and authorisation conventions, the frontend foundation, and the verification walkthrough.
Each feature plan then covers only what is specific to that feature.

| # | Plan | Spec | Build phase |
|---|---|---|---|
| 00 | [Foundations](00-foundations.md) — decisions, data model, invariants, conventions | — | 1 |
| 01 | [Authentication & authorisation](01-auth.md) | `auth` | 1 |
| 02 | [User & role management](02-users.md) | `users` | 1 |
| 03 | [Visits & the state machine](03-visits.md) | `visits` | 1 |
| 04 | [Audit trail](04-audit-trail.md) | `audit-trail` | 1 |
| 05 | [Candidate registration](05-registration.md) | `registration` | 2 |
| 06 | [Photo storage](06-photo-storage.md) | `photo-storage` | 2 |
| 07 | [Check-in](07-check-in.md) | `check-in` | 2 |
| 08 | [Check-out](08-check-out.md) | `check-out` | 2 |
| 09 | [Time extensions](09-extensions.md) | `extensions` | 3 |
| 10 | [Overstay detection & escalation](10-overstay.md) | `overstay` | 3 |
| 11 | [Notifications](11-notifications.md) | `notifications` | 3 |
| 12 | [Scheduler](12-scheduler.md) | `scheduler` | 3 |
| 13 | [No-show handling](13-no-show.md) | `no-show` | 3 |
| 14 | [Data retention & purge](14-data-retention.md) | `data-retention` | 3 |
| 15 | [Security gate dashboard](15-security-dashboard.md) | `security-dashboard` | 4 |
| 16 | [Visit log](16-visit-log.md) | `visit-log` | 4 |
| 17 | [CSV export](17-export.md) | `export` | 4 |

## Build order

Phases 1 to 4 are backend; the frontend foundation and screens are described inside
`00-foundations.md` and in each feature plan's **UI** section.

| Phase | Plans | Gate |
|---|---|---|
| 1 | 00, 01, 02, 03, 04 | Transition and audit tests green |
| 2 | 05, 06, 07, 08 | The happy path works end to end over HTTP |
| 3 | 09, 10, 11, 12, 13, 14 | Time-travel tests green |
| 4 | 15, 16, 17 | Export and dashboard tests green |
| 5 | Frontend foundation and component library (`00-foundations.md` §7) | Styleguide renders in both themes and densities |
| 6 | The eleven screens (each plan's **UI** section) | Full walkthrough in `00-foundations.md` §9 passes |

Phase 1 is the one to not rush. `domain/transitions.py` and `domain/audit.py` are where the
requirement's guarantees actually live — every rule in `requirement.md` §8 either passes through
that choke point or is enforced in `deps.py`. Get those right and the remaining features are mostly
data plumbing against them.

## How these relate to the other documents

- `../requirement.md` — **what** the system must do, and the decisions of record (§10, §12).
- `../specifications/<module>/spec.md` — the behavioural contract, technology-agnostic.
- `../specifications/<module>/test-cases.md` — the cases that contract must satisfy.
- `../design/` — the Gatehouse theme, component inventory and eleven screen specifications.
- **These plans** — **how** to build it on this repo's stack.
- `../tasks.md` — the task-level breakdown traced back to requirements and specs.
