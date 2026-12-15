# Security Gate Dashboard — Module Specification

> Part of the Visitor & Interview Candidate Tracking System. Derived from `requirement.md` v1.0.

## 1. Purpose

The security gate dashboard is the landing surface for the Security role and the operational heart of the system's primary goal: eliminating unaccounted-for visitors on the premises (§1.1). It presents today's visitors in three groups, makes the **Inside** group the authoritative answer to "who is in the building right now" (FR-2.3), and escalates overdue and overstay situations visibly enough that a guard with no technical training acts on them without being asked.

It is a read-and-escalate surface. Check-in and check-out are initiated from here but are specified by the `check-in` and `check-out` modules; this module owns the listing, grouping, prioritisation, search, refresh and alert-acknowledgement behaviour.

## 2. Requirement coverage

| ID | What this module does for it |
|---|---|
| FR-2.1 | Lands Security on today's visitor list grouped into Expected / Inside / Completed |
| FR-2.2 | Defines the content of each visitor row, including photo thumbnail and time remaining or overdue |
| FR-2.3 | Makes Inside the authoritative, visually prioritised "who is in the building" view |
| FR-2.4 | Pins OVERSTAY visits to the top of Inside, in red, labelled, with elapsed overdue duration |
| FR-2.5 | Provides search across today's list by candidate name or mobile number |
| FR-2.6 | Refreshes automatically in near real time with no manual page reload |
| FR-5.6 | Flags OVERDUE visits in amber, visually distinct from OVERSTAY red |
| FR-7.3 | Keeps the OVERSTAY alert active until the visitor is checked out |
| FR-7.4 | Lets Security acknowledge an overstay alert without clearing it |
| NFR-1.2 | Keeps the view fully usable in a phone or tablet browser at the gate, portrait, one-handed |
| NFR-2.1 | Initial dashboard load under 3 seconds on an office network |
| NFR-2.2 | State changes become visible within 30 seconds |
| NFR-4.4 | Every state and alert carries icon plus plain text, never colour alone |
| AC-1 | A registration for today appears in Expected within 30 seconds |
| AC-5 | An elapsed effective end time turns the row amber on this dashboard |
| AC-8 | An expired second extension pins the visit in red at the top |
| §3 | Enforces the role matrix: Security and Admin see all of today, Interviewers only their own |
| O-1 | Leaves the refresh mechanism and all technology choices undecided |
| O-7 | Leaves colour palette, iconography and visual design undecided |

## 3. Roles and permissions

Per the §3 permission matrix:

- **Security** — sees today's full Expected / Inside / Completed list for all interviewers, searches it, initiates check-in and check-out, and acknowledges overstay alerts (FR-7.4). Security cannot register, edit or extend.
- **Admin** — the same view as Security, with all of its actions.
- **Interviewer** — may view today's expected visitor list for **their own registrations only** (§3, FR-1.4). Interviewers never gain check-in, check-out or acknowledge actions.

Scope filtering is applied server-side on every request, never by hiding UI (NFR-3.2), and an interviewer must not be able to read another interviewer's visit through any path (NFR-3.3).

## 4. Functional behaviour

### 4.1 The three groups

On login Security lands directly on the dashboard of **today's** visitors, grouped as follows (FR-2.1). Every visit state defined in §4.1 maps to exactly one group:

| Group | Visit states included | Meaning |
|---|---|---|
| **Expected** | `EXPECTED` | Registered, not yet arrived |
| **Inside** | `CHECKED_IN`, `OVERDUE`, `EXTENDED`, `OVERSTAY` | On the premises, including overdue and overstay (FR-2.1, FR-2.3) |
| **Completed** | `CHECKED_OUT`, `CANCELLED`, `NO_SHOW` | The day is finished for this visit |

A visit appears in exactly one group at a time, and a state transition moves it between groups with no guard intervention (FR-2.6). The Inside group is the authoritative count of people in the building and carries the strongest visual prominence on the page — placed first and never collapsed by default (FR-2.3).

### 4.2 Ordering and priority

- **Inside** — `OVERSTAY` visits are pinned at the top of the group, above all other Inside rows, regardless of any other ordering (FR-2.4). Below the pinned block, the remaining rows are ordered so the most pressing appear first: `OVERDUE` and `EXTENDED` rows by descending elapsed overdue time, then `CHECKED_IN` rows by ascending effective end time, so the next visit to become overdue sits nearest the top.
- **Expected** — sorted by scheduled start time, earliest first (FR-2.1).
- **Completed** — no ordering is mandated by the requirement; most recently completed first is a sensible default and is a design detail, not a stated rule.

### 4.3 Row contents

Each row shows candidate name, photo thumbnail once a photograph has been captured, interviewer name, interview location, scheduled start time, expected end time, current state, and time remaining or time overdue (FR-2.2). The thumbnail is absent for `EXPECTED` visits and for purged records. It is served only to authenticated users permitted to view that visit and never from a public or guessable URL (FR-10.5); that contract is owned by `photo-storage`. Times are displayed in local site time (NFR-5.2, A5). "Time remaining" counts down to the current **effective** end time, so it already reflects any granted extensions (FR-5.1).

### 4.4 Alert states and acknowledgement

- `OVERDUE` rows — and `EXTENDED` rows whose extended end time has since elapsed — are flagged **amber** (FR-5.6).
- `OVERSTAY` rows are **red**, pinned, carry an explicit textual label, and show the elapsed overdue duration (FR-2.4, FR-7.2).
- Colour is never the only signal: every state and alert also carries an icon and plain, unambiguous text, so the state is readable without perceiving colour at all (NFR-4.4).
- The overstay alert is persistent. It remains active on the dashboard until the visitor is checked out (FR-7.3, BR-7). Security may **acknowledge** the alert, which records that they are acting on it — captured as *overstay acknowledged by* on the visit and written to the audit trail as an `overstay acknowledged` event — but acknowledgement does not end the alert state and does not unpin the row (FR-7.4, FR-9.3). Only check-out closes the escalation, clearing the red alert (FR-4.5).

### 4.5 Search

Security can search today's list by candidate name or mobile number (FR-2.5). Search is scoped to today's visitors and to whatever the requesting role is permitted to see. It narrows the three groups rather than producing a separate flat list, so grouping and overstay pinning stay meaningful. Historical search across other dates belongs to `visit-log` (FR-9.1), not here.

### 4.6 Refresh

The dashboard updates automatically, in near real time, with no manual page reload, so state changes and newly created registrations appear without guard intervention (FR-2.6). The observable contract is: a change becomes visible within 30 seconds (NFR-2.2), and a registration created for today appears in Expected within 30 seconds (AC-1). **The refresh mechanism — polling, server push or otherwise — is an open implementation choice under O-1 and is deliberately not decided here.** Whichever mechanism is chosen must preserve the guard's scroll position, any in-progress search text, and the pinned ordering across updates.

### 4.7 Gate device usability

The dashboard is fully usable on a phone or tablet browser at the gate, including portrait orientation and one-handed operation for the check-in flow reached from it (NFR-1.2). Initial load completes in under 3 seconds on an office network (NFR-2.1). Destructive or irreversible actions reached from a row require a confirmation step (NFR-4.5).

## 5. Data touched

Read-only over the **Visit** entity for the current interview date: candidate name, candidate mobile (used for search only, not among the row fields required by FR-2.2), interview location, interviewer, state, scheduled start time, expected end time, effective end time, extensions used, actual check-in time, actual check-out time, photo reference, overstay flagged at, overstay acknowledged by, purged flag. Interviewer name is resolved from the **User** entity.

The only write this module owns is the overstay acknowledgement: it sets *overstay acknowledged by* on the Visit and appends an `overstay acknowledged` event to **VisitAuditEvent** (FR-7.4, FR-9.3). All timestamps are set by the server and never accepted from the client (NFR-3.4).

## 6. Rules and constraints

- Grouping is derived strictly from visit state; the dashboard never stores a grouping of its own (FR-2.1).
- Inside is authoritative — every state meaning "on premises" must appear there, `OVERSTAY` included (FR-2.1, FR-2.3).
- An overstay alert can be cleared only by checking the visitor out (BR-7, FR-7.3); acknowledgement is explicitly not a clearing action (FR-7.4).
- The dashboard shows today only; any other date is reached through `visit-log` (FR-9.1).
- Check-in may be initiated only against an `EXPECTED` visit (FR-3.8, BR-1); check-out only from `CHECKED_IN`, `OVERDUE`, `EXTENDED` or `OVERSTAY` (FR-4.4). Actions outside those ranges are not offered.
- Security cannot extend a visit from this dashboard (FR-6.6, BR-5).
- Authorisation is enforced server-side on every request (NFR-3.2, NFR-3.3).
- Times are stored in UTC and rendered in local site time (NFR-5.2).
- Colour alone never conveys state or alert level (NFR-4.4).
- Overstay detection latency — within 1 minute of the effective end time elapsing (NFR-2.3) — belongs to `overstay` and `scheduler`; this module's obligation starts once the state has changed and is bounded by NFR-2.2.
- Open items left open here: the refresh mechanism and the whole technology stack (O-1); hosting, which affects how photo thumbnails are served (O-2); the definition of "end of day", which bounds what "today" means for the Completed group (O-5); branding, palette and iconography for the amber and red treatments (O-7).

## 7. Dependencies on other modules

- `auth` — authenticated session, role, and the post-login landing destination for Security (§3.1).
- `visits` — the visit record and its state machine; the single source for grouping.
- `registration` — creates the `EXPECTED` visits that must surface here within 30 seconds (AC-1).
- `check-in` — launched from an Expected row; returns the visit to Inside with a photograph.
- `check-out` — launched from an Inside row; the only action that clears an overstay alert.
- `overstay` — owns `OVERDUE` / `EXTENDED` / `OVERSTAY` determination and the escalation this module renders.
- `extensions` — changes the effective end time this module counts against.
- `notifications` — the interviewer-side counterpart of the amber and red flags shown here.
- `photo-storage` — supplies access-controlled photo thumbnails.
- `audit-trail` — receives the `overstay acknowledged` event.
- `no-show` — moves stale `EXPECTED` visits into the Completed group.
- `data-retention` — purged visits lose name, contact details and photograph; rows must render without them.
- `visit-log` — the historical equivalent of this view, for any date other than today.
- `scheduler` — runs the jobs whose outcomes appear here.

## 8. Acceptance criteria

Restated from §9:

- **AC-1** An interviewer registers a candidate for today; the candidate appears in the security **Expected** list within 30 seconds.
- **AC-5** A visit's expected end time passes with the candidate still inside; within one minute the interviewer sees an in-app notification and the row turns amber on the security dashboard.
- **AC-8** The second extension expires with the candidate still inside; the visit becomes **OVERSTAY**, is pinned in red at the top of the security dashboard, and the interviewer receives a final notification.

Derived and testable:

- **SD-1** On Security login the dashboard shows exactly three groups — Expected, Inside, Completed — containing only today's visits (FR-2.1).
- **SD-2** `CHECKED_IN`, `OVERDUE`, `EXTENDED` and `OVERSTAY` all appear in Inside; `CHECKED_OUT`, `CANCELLED` and `NO_SHOW` all appear in Completed; `EXPECTED` appears in Expected (FR-2.1).
- **SD-3** Expected rows are ordered by ascending scheduled start time (FR-2.1).
- **SD-4** Every row displays name, photo thumbnail where captured, interviewer, location, scheduled start, expected end, state, and time remaining or overdue (FR-2.2).
- **SD-5** With several Inside visits of which one is `OVERSTAY`, the overstay row is first in the group, red, explicitly labelled, and shows elapsed overdue duration (FR-2.4).
- **SD-6** An `OVERDUE` row renders amber and is visually distinguishable from an `OVERSTAY` row (FR-5.6).
- **SD-7** Searching by a candidate's name or mobile number returns that candidate within today's groups; an unrelated value returns no rows (FR-2.5).
- **SD-8** A state change made elsewhere becomes visible on an already-open dashboard within 30 seconds with no manual reload (FR-2.6, NFR-2.2).
- **SD-9** Initial dashboard load completes in under 3 seconds on an office network (NFR-2.1).
- **SD-10** Acknowledging an overstay alert records the acting user and an audit event, and the row stays pinned and red afterwards (FR-7.3, FR-7.4).
- **SD-11** Check-out is the only action that removes the red overstay alert (FR-7.3, BR-7).
- **SD-12** With colour rendered indistinguishable, each row's state and alert level remain identifiable from icon and text alone (NFR-4.4).
- **SD-13** The dashboard is operable in portrait orientation on a phone-sized viewport, with primary actions reachable one-handed (NFR-1.2).
- **SD-14** An interviewer loading the view sees only their own registrations, and a direct request for another interviewer's visit is denied server-side (§3, NFR-3.3).
