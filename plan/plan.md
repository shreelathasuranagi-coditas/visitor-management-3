# Build Plan — Visitor & Interview Candidate Tracking System

> Derived from `../requirement.md` v1.1, the 17 module specs in `../specifications/`, and the
> Gatehouse design system in `../design/`.
>
> **All open items are closed.** `requirement.md` §10 records the decisions (O-1…O-7 as D-10…D-16,
> and the five specification-raised items S-1…S-5 as D-17…D-21). This plan builds against them;
> §1 below restates each one in implementation terms. The 17 specs and the `design/` documents
> still carry their original `O-x` references — those remain accurate as provenance, recording
> what each spec deliberately declined to decide, and now resolve to a decided value in the
> baseline.

---

## Context

The company has no reliable record of who is inside the building. `requirement.md` defines a
controlled path for every interview candidate — pre-registered by an interviewer, verified and
photographed at the gate, tracked while inside, then checked out or escalated as an overstay. The
17 module specs in `specifications/` turn that into behavioural contracts, and `design/` supplies
the "Gatehouse" theme, token layer, component inventory and 11 screen specs.

Nothing is built yet. `FE/` and `BE/` are scaffolds — a React 19 app that renders a health check,
and a FastAPI app with one placeholder `Visitor` model. This plan turns three folders of
specification into a working application on that scaffold.

**The specs are deliberately technology-agnostic.** Every module defers to open item O-1 and names
no endpoint, no storage, no framework. Those items have now been decided and recorded in
`requirement.md` v1.1 §10; Section 1 restates each decision in implementation terms, and the rest
of the plan builds against them.

---

## 1. Decisions of record

| Item (open in v1.0) | Area | Decision |
|---|---|---|
| **O-1** / D-10 | Stack | Keep the scaffold: React 19 + React Compiler + TS + Vite (`FE/`), FastAPI + SQLAlchemy 2.0 + SQLite (`BE/`). Add `react-router-dom` (FE) and `pytest`/`httpx`/`argon2-cffi`/`Pillow` (BE). |
| **O-1** / D-10 | Dashboard & notification refresh | **Client polling every 10 s.** Meets the 30 s budget (NFR-2.2, AC-1) with margin, works through the existing Vite proxy, no connection lifecycle to manage. |
| **O-2** / D-11 | Scheduled jobs | **In-process `asyncio` loop** started from the FastAPI `lifespan`, with a DB-backed `job_run` row as the single-execution guard. No new deployment story. |
| **O-1** / D-10 | Photo storage | **Local disk at `BE/photo_store/`**, opaque UUID filenames, never statically mounted. Served only by `GET /api/visits/{id}/photo`, authorised per request. |
| **O-3** / D-12 | Session timeouts | Config values: office (Interviewer/Admin) **30 min** inactivity, gate (Security) **12 h**. Resolved per role from the session's user. |
| **O-4** / D-13 | Consent notice wording | **Adopted** — the text in `requirement.md` §10.1. Held in `config.py` as `CONSENT_NOTICE` and served via `GET /api/config`, so legal/HR can revise the wording without a code change. |
| **O-5** / D-14 | "End of day" | **Fixed local clock time, `23:59:59` site-local**, as a single `END_OF_DAY` config value. Both the check-in grace window and the no-show job read that one value — they can never disagree. |
| **O-6** / D-15 | First Admin | `BE/seed.py` — idempotent script creating one Admin plus optional demo accounts. |
| **O-7** / D-16 | Branding | Use `design/` as-is. Copy `design/tokens.css` to `FE/src/styles/tokens.css`. |

**The five items the specifications raised and declined to decide** are now settled in
`requirement.md` §10.2 (D-17…D-21). In implementation terms:

- **Validation (S-1).** Mobile: strip spaces, hyphens and brackets, keep an optional leading `+`,
  require 10–15 digits, store normalised. Email: one `@`, non-empty local part, dotted domain with
  a 2+ character final label, ≤254 characters, stored lower-cased. Candidate email is not
  domain-restricted.
- **Export columns (S-2).** Candidate mobile and email are excluded. 14 columns exactly.
- **Export logging (S-3).** An export **is** recorded — in a separate `ExportLog` table, not in
  `VisitAuditEvent`. An export spans many visits and will not fit a per-visit audit row, and
  FR-9.3's list of eleven event types stays closed and unchanged.
- **Purge scope (S-4).** `position_applied_for` is purged as candidate detail. `checked_in_by`,
  `checked_out_by`, `overstay_acknowledged_by` and `created_at` are retained — staff and
  operational data, not candidate data.
- **Scale (S-5).** One node, one gate, sized to NFR-2.5. Going beyond that means moving the
  scheduler out of process and the photos to object storage — both already isolated behind
  `jobs/` and `services/photos.py`.

**Time handling.** Everything is stored in UTC (NFR-5.2). A single `SITE_TZ` config value
(`Asia/Kolkata`) converts for display and for resolving "today" / "end of day". Every service
reads the current time from one `clock.now()` helper — never `datetime.utcnow()` inline — so tests
can freeze and advance time (this is what makes the overstay/extension/purge paths testable).

---

## 2. Target shape

```
plan/plan.md                    this document

BE/
  config.py          Settings: SITE_TZ, END_OF_DAY, session timeouts, CONSENT_NOTICE,
                     GRACE_MINUTES=60, EXTENSION_MINUTES=15, MAX_EXTENSIONS=2,
                     RETENTION_DAYS=90, photo limits
  clock.py           now() — the single time source
  db.py              existing; unchanged
  models.py          User, Visit, VisitAuditEvent, Notification, Session, JobRun, ExportLog
  schemas.py         Pydantic request/response models
  security.py        argon2 hashing, session create/validate, failed-login throttle
  deps.py            current_user, require_role(...), load_visit_for_user(...)
  domain/
    states.py        VisitState enum, GROUPS, TERMINAL
    transitions.py   the ONE place Visit.state is written
    audit.py         append_event() — the only writer of VisitAuditEvent
  services/          registration, check_in, check_out, extensions, overstay,
                     no_show, retention, photos, export, dashboard, visit_log
  routers/           auth, users, visits, gate, notifications, log, admin, config
  jobs/scheduler.py  asyncio loop: overstay sweep / no-show / purge
  photo_store/       gitignored
  seed.py
  tests/

FE/src/
  styles/tokens.css  copied verbatim from design/tokens.css
  styles/app.css     semantic-token-only app styles
  lib/               api.ts, auth.tsx, poll.ts, time.ts, theme.ts
  components/        per design/components.md (see §7)
  routes/            SignIn, InterviewerHome, Register, GateDashboard,
                     CheckIn, VisitLog, AdminUsers, AdminRetention
```

---

## 3. Data model

Replace the placeholder `Visitor` in `BE/models.py`. Four entities from `requirement.md` §7, plus
three operational tables.

**User** — `id`, `full_name`, `email` (unique, sign-in identifier), `password_hash`, `role`
(`INTERVIEWER|SECURITY|ADMIN`, exactly one), `is_active`, `created_at`.
Accounts are **deactivated, never deleted** — visits, audit events and notifications reference them.

**Visit** — the full §7 field list:
`id`, `candidate_name`, `candidate_mobile`, `candidate_email`, `id_proof_type`,
`id_proof_last4`, `position_applied_for`, `interview_date`, `scheduled_start_time`,
`expected_duration_minutes`, `expected_end_time`, `effective_end_time`, `interview_location`,
`interviewer_id`, `state`, `extensions_used` (0–2), `actual_check_in_time`, `checked_in_by_id`,
`photo_ref`, `actual_check_out_time`, `checked_out_by_id`, `overstay_flagged_at`,
`overstay_acknowledged_by_id`, `is_purged`, `created_at`, `updated_at`.
Index `(interview_date, state)` and `(interviewer_id, interview_date)`.
There is **no field anywhere capable of holding a full ID number** (BR-9).

**VisitAuditEvent** — `id`, `visit_id`, `event_type` (closed list of 11), `from_state`, `to_state`,
`actor_id` (nullable = system job), `actor_role` (**snapshotted**, not resolved live), `event_at`,
`detail`. Append-only.

**Notification** — `id`, `recipient_id`, `visit_id`, `type` (`OVERDUE|FINAL_OVERSTAY`), `message`,
`is_read`, `created_at`, `read_at`.

**Session** — `token` (PK, 256-bit urlsafe), `user_id`, `created_at`, `last_activity_at`.
Server-side so inactivity expiry is enforceable and sign-out is immediate.

**JobRun** — `job_name` (PK), `started_at`, `finished_at`, `last_success_at`. The single-execution
guard for the scheduler.

**ExportLog** — `id`, `actor_id`, `exported_at`, `filters_json`, `row_count` (D-19). Append-only
like the audit trail and readable by Admin only. It exists so a CSV extract of visitor data is
never untraceable, while leaving FR-9.3's eleven visit-audit event types closed.

**Schema management:** keep `Base.metadata.create_all()`. Delete `BE/app.db` to reset, as the
current README documents. No migration tooling — this is a greenfield single-node app and adding
Alembic buys nothing yet. Say so explicitly in the README.

---

## 4. The two invariants everything else rests on

These are what make the whole requirement defensible. Build them first; nothing else writes state.

### 4.1 `domain/transitions.py` — the single choke point

No service writes `Visit.state` directly. Every lifecycle module calls:

```
apply_transition(session, visit, to_state, actor, event_type, detail=None) -> Visit
```

which, in one DB transaction:
1. Checks the move is in the legal-transition table (§4.2 of `requirement.md`).
2. Checks the actor's role may cause it (`EXPECTED→CHECKED_IN` needs Security/Admin, etc.).
3. Re-reads the row **with `SELECT … FOR UPDATE` semantics** (SQLite: `BEGIN IMMEDIATE`) so two
   concurrent requests cannot both succeed — exactly one wins, the other is rejected as illegal
   from the resulting state.
4. Sets server-side timestamps.
5. Appends the audit event via `audit.append_event()`.

A rejected transition has **zero side effects** — no state change, no notification, no audit row.

Legal moves, taken verbatim from §4.2:
```
(none)    → EXPECTED                              create
EXPECTED  → CHECKED_IN | CANCELLED | NO_SHOW
CHECKED_IN| EXTENDED → OVERDUE
OVERDUE   → EXTENDED                              (extensions_used < 2)
OVERDUE   → OVERSTAY                              (extensions_used == 2)
CHECKED_IN| OVERDUE | EXTENDED | OVERSTAY → CHECKED_OUT
```
`CHECKED_OUT`, `CANCELLED`, `NO_SHOW` are terminal for **every** role including Admin.

### 4.2 `domain/audit.py` — append-only

`append_event()` is the only code path that inserts a `VisitAuditEvent`. There is **no** update or
delete path at the service layer or the router layer — not even an Admin-only one. Back it at the
data layer with SQLite triggers:

```sql
CREATE TRIGGER audit_no_update BEFORE UPDATE ON visit_audit_events
  BEGIN SELECT RAISE(ABORT, 'audit trail is append-only'); END;
CREATE TRIGGER audit_no_delete BEFORE DELETE ON visit_audit_events
  BEGIN SELECT RAISE(ABORT, 'audit trail is append-only'); END;
```
Created alongside `create_all()` in the lifespan. This satisfies NFR-5.1 physically, not just by
convention, and is directly testable.

A purge event must carry **no candidate-identifying detail** — it would defeat the purge it records.

---

## 5. Backend — API surface

All routes under `/api`. Role and ownership are enforced **server-side on every request** via
`deps.require_role(...)` and `deps.load_visit_for_user(...)`; hiding UI is never the control
(NFR-3.2). `load_visit_for_user` returns **404, not 403**, when an interviewer requests another
interviewer's visit — a 403 confirms the record exists (NFR-3.3, AC-10).

**Auth & config**
```
POST   /api/auth/sign-in            {email, password} → {user}; sets HttpOnly SameSite=Strict cookie
POST   /api/auth/sign-out
GET    /api/auth/me                 → {id, full_name, role} | 401
GET    /api/config                  → site_timezone, consent_notice, grace_minutes,
                                      extension_minutes, max_extensions, poll_interval_seconds
```
Sign-in failures return one identical message for wrong password / unknown email / inactive
account. Throttle after 5 failures per email+IP within 15 min. Passwords: argon2, min 12 chars with
complexity, enforced at set-time.

**Users** — Admin only, every route
```
GET    /api/users?role=&active=&q=
POST   /api/users                   {full_name, email, role, password}
PATCH  /api/users/{id}              {full_name?, email?, role?}
POST   /api/users/{id}/password
POST   /api/users/{id}/deactivate   (self-deactivation refused)
POST   /api/users/{id}/activate
```
Role changes affect future authorisation only — they never rewrite `actor_role` on past audit rows
and never reassign existing registrations.

**Registration**
```
POST   /api/visits                  create → EXPECTED
GET    /api/visits/{id}
PATCH  /api/visits/{id}             edit/reschedule — EXPECTED only
POST   /api/visits/{id}/cancel      → CANCELLED, EXPECTED only
GET    /api/visits/duplicate-check?mobile=&email=&date=   → {matches: [...]}  (warning, never blocks)
```
All FR-1.1 fields required. `interview_date` today-or-future. `expected_end_time` is **derived**,
never accepted from the client. Editing start/duration recomputes it and resets
`effective_end_time`. Any edit after `EXPECTED` is refused for every role (BR-8).

**Gate**
```
GET    /api/gate/dashboard?date=&q=   → {stats, expected[], inside[], completed[]}
GET    /api/visits/{id}/check-in-context → verification fields + window_open + reason + consent text
POST   /api/visits/{id}/check-in      multipart: photo (live capture) + consent_shown=true
POST   /api/visits/{id}/check-out     {confirm: true}
POST   /api/visits/{id}/acknowledge-overstay
GET    /api/visits/{id}/photo?size=thumb|full
```
Grouping, ordering and pinning are computed **server-side** so every client agrees:
- `Inside` = `CHECKED_IN|OVERDUE|EXTENDED|OVERSTAY` — OVERSTAY pinned first, then OVERDUE/EXTENDED
  by descending overdue time, then CHECKED_IN by ascending `effective_end_time`.
- `Expected` = `EXPECTED`, ascending scheduled start.
- `Completed` = `CHECKED_OUT|CANCELLED|NO_SHOW`, most recent first.

**Extensions & notifications**
```
POST   /api/visits/{id}/extend      no body — duration is fixed server-side, never a parameter
GET    /api/notifications           → {unread_count, items[]}
POST   /api/notifications/{id}/read
POST   /api/notifications/read-all
```

**Log, audit, export, retention**
```
GET    /api/visits?from=&to=&state=&interviewer_id=&q=&page=&page_size=
GET    /api/visits/{id}/audit                 Admin only
GET    /api/export/visits.csv?<same filters>  Admin only
GET    /api/admin/retention                   → {purged_count, next_run_at, eligible_count}
POST   /api/visits/{id}/purge                 Admin only, {confirm_name: "<exact candidate name>"}
```

---

## 6. Backend — build order

Each step ends with passing tests. Later steps depend on earlier ones.

**B1 — Foundations.** `config.py`, `clock.py`, the six models, audit triggers, `seed.py`.
Add to `BE/requirements.txt`: `argon2-cffi`, `Pillow`, `python-multipart`, `pytest`, `httpx`.
*Done when:* `seed.py` creates an Admin and `/api/health` still passes.

**B2 — Auth & users.** `security.py`, `deps.py`, both routers. Session cookie, inactivity expiry
resolved per role, throttling.
*Done when:* all three roles sign in, a Security session survives a simulated 6 h idle while an
Interviewer session does not, and every `/api/users` route refuses non-Admins.

**B3 — Visits core.** `domain/states.py`, `transitions.py`, `audit.py`. No HTTP yet — this is
pure domain code with its own test file. Includes the concurrency guard.
*Done when:* every legal transition succeeds, every illegal one is refused with no side effect,
terminal states cannot be left, and the triggers reject a direct audit UPDATE/DELETE.

**B4 — Registration.** `services/registration.py`, `routers/visits.py`, duplicate-check.
Mobile/email format validation (the spec flags the exact rules as unconfirmed — use E.164-ish
digits 10–15 and a standard email regex, and note the assumption in the README).

**B5 — Photo storage + check-in.** `services/photos.py`: validate type (JPEG/PNG) and size
(≤5 MB), **strip EXIF by re-encoding through Pillow** — this both sanitises and normalises — write
to `photo_store/<uuid>.jpg`, return the reference. Generate a thumbnail for dashboard rows.
`services/check_in.py` enforces, in order: visit is `EXPECTED`; grace window
(`scheduled_start − 60 min` ≤ now ≤ `END_OF_DAY` on `interview_date`) **re-checked at the moment of
confirmation, not only on screen entry**; `consent_shown` is true; a photo is present. Then one
atomic transaction: store photo, set `CHECKED_IN`, `actual_check_in_time`, `checked_in_by`, audit.
The photo route authorises per request and streams bytes — the reference is never a URL and the
store is never mounted statically.

**B6 — Check-out.** Permitted from all four on-premises states, requires explicit confirmation,
sets server time and actor. If the prior state was `OVERSTAY`, the audit `detail` records the
escalation resolution, and any outstanding notification for the visit is marked read.

**B7 — Overstay, extensions, notifications.**
`services/overstay.py::evaluate(visits)` — for each on-premises visit whose `effective_end_time`
has passed: `extensions_used < 2` → `OVERDUE` + an `OVERDUE` notification; `extensions_used == 2`
→ `OVERSTAY` + `overstay_flagged_at` + a `FINAL_OVERSTAY` notification. **Idempotent:** a visit
already `OVERDUE` for the same end time is not re-flagged and raises no second notification.
`services/extensions.py` — `OVERDUE` only, registering interviewer or Admin only, Security never,
`effective_end_time += 15 min`, `extensions_used += 1` under the same row lock so concurrent
requests cannot exceed 2, state → `EXTENDED`, current notification cleared.
Acknowledge records `overstay_acknowledged_by` and audits — and **does not** clear the alert or
unpin the row. Only check-out does (BR-7).

**B8 — Scheduler.** `jobs/scheduler.py`, started from `lifespan`, three loops:

| Job | Cadence | Action |
|---|---|---|
| Overstay sweep | every **20 s** | Hands `overstay.evaluate()` all on-premises visits. 20 s leaves margin inside the 1-minute bound (NFR-2.3) for the run's own duration. |
| No-show | every 5 min, acts only past `END_OF_DAY` | `EXPECTED` on a **past** date → `NO_SHOW`, no notification. Self-healing: the selection rule catches anything a missed run left behind. |
| Purge | daily at **03:00** site-local | `interview_date ≤ today − 90 days` and not yet purged. |

Each acquires its `JobRun` row first; a job already running is skipped. **An exception in any job
is logged and swallowed** — a failing job must never block the gate (NFR-4.1).

**B9 — Retention.** `services/retention.py::purge(visit, actor)` — null out
`candidate_name`, `candidate_mobile`, `candidate_email`, `id_proof_type`, `id_proof_last4`,
`position_applied_for`; delete the image file and its thumbnail; clear `photo_ref`; set
`is_purged`; append a `record purged` event **carrying no destroyed data**. Everything in FR-10.2
survives, as do `checked_in_by`, `checked_out_by`, `overstay_acknowledged_by` and `created_at`
(D-20) — staff and operational data, not candidate data. Already-purged visits are skipped so a re-run writes no second event. The same function
serves the scheduled job and the Admin early purge (which additionally requires `confirm_name` to
match exactly).

**B10 — Read surfaces.** `dashboard.py`, `visit_log.py` (filters compose conjunctively; interviewer
scope is forced server-side and no filter can widen it), `export.py` (14 columns exactly, local-time
rendering, purged rows present with identifying columns blank, header-only file when nothing
matches, streamed as `text/csv`). Every export writes one `ExportLog` row — actor, server
timestamp, the filters applied and the row count (D-19) — in the same transaction that produces
the file.

---

## 7. Frontend

**F1 — Foundation.**
- `npm i react-router-dom`.
- Copy `design/tokens.css` → `FE/src/styles/tokens.css` and import once in `main.tsx`. It is
  framework-agnostic CSS custom properties and is drop-in; **build every component against the
  semantic layer (`--surface-*`, `--state-*`, `--text-*`), never the `--p-*` primitives and never
  raw hex.**
- `lib/theme.ts` — toggles `document.documentElement.dataset.theme` and `.dataset.density`,
  persisted in `localStorage`. Absent an explicit choice, the token file already follows
  `prefers-color-scheme` and auto-selects gate density on `pointer: coarse`.
- `lib/api.ts` — typed fetch wrapper, credentials included, 401 → redirect to `/sign-in`.
- `lib/auth.tsx` — context from `GET /api/auth/me`; `<RequireRole>` route guard, understood as a
  usability aid on top of server enforcement, never as the control.
- `lib/poll.ts` — `usePolling(fn, 10_000)`, pauses when the tab is hidden, and **replaces data
  without moving focus or resetting scroll position or in-progress search text**.
- Router with the exact routes from `design/screens/00-screen-inventory.md`; landing route by role
  (Interviewer `/`, Security `/gate`, Admin `/gate`).

**F2 — Component library**, per `design/components.md`: Button, Input/Select, StateBadge,
VisitorRow, GroupSection, DataTable, DetailDrawer, Timeline, StatStrip, CountdownMeter,
ExtensionControl, CameraCaptureSheet, ConsentBlock, OverstayBanner, NotificationBell,
ConfirmDialog, InlineAlert, Toast, EmptyState, Skeleton, AppHeader, Navigation.

**F3 — Screens**, in dependency order: `01 Sign-in` → `05 Gate dashboard` → `06 Check-in` →
`07 Check-out` → `02 Interviewer home` → `03 Register` → `04 Notifications + extension` →
`08 Visit log` → `09 Detail drawer + audit timeline` → `10 Admin users` → `11 Export + retention`.

**Camera capture (the one genuinely tricky piece).** `navigator.mediaDevices.getUserMedia({ video:
{ facingMode: 'environment' } })` → `<video>` preview → `<canvas>.toBlob()` on capture → POST as
multipart. **There is no `<input type="file">` anywhere in the codebase** — not hidden, not
disabled (FR-3.3, BR-2). A denied or absent camera shows the explicit error panel with no bypass,
no placeholder, and no fallback path; check-in simply cannot proceed. Requires HTTPS or
`localhost` — `localhost:5173` qualifies, so dev works unchanged.

**Non-negotiable UI commitments** carried from `design/`:
- Every state is colour **+ icon + plain word**; amber and red are reserved exclusively for
  `OVERDUE`/`OVERSTAY`/danger confirmation.
- Terminal and read-only states render **no controls at all**, rather than disabled ones.
- The overstay banner has **no dismiss or snooze affordance** — the design must not even suggest
  one exists.
- `aria-live="polite"` on the Inside count and notification badge; `assertive` on a new overstay.
- Destructive dialogs name the subject ("Check out **Priya Nair**?"), focus starts on Cancel, and
  Enter-to-confirm is disabled. Early purge requires typing the candidate's name exactly.
- Visible `:focus-visible` ring everywhere; 40 px touch targets at office density, 56 px at gate.
- Usable at 200 % zoom / 320 px wide with no horizontal page scroll.

---

## 8. Testing

**Backend `pytest` covering the rules and all 13 acceptance criteria; frontend verified manually
against the mockups.** Add `pytest` + `httpx` to `BE/requirements.txt` and a `BE/tests/` package
with a fixture giving a fresh in-memory DB, a seeded user per role, and a `freeze_time` fixture
that patches `clock.now` — time travel is what makes the overstay, extension and purge paths
testable at all.

| File | Covers |
|---|---|
| `test_transitions.py` | Every legal move; every illegal move refused with no side effect; terminal states; concurrent-transition race |
| `test_auth.py` | Role matrix on every route; identical failure message; throttling; gate vs office timeout; expired session cannot complete a check-in |
| `test_ownership.py` | **AC-10** — interviewer reads/edits/extends another's visit by direct ID on every route and gets 404 |
| `test_registration.py` | Required fields, past date, duplicate warning never blocks, immutability after check-in (BR-8) · mobile normalisation and the 10–15 digit bound · email shape, 254-char cap and lower-casing (D-17) |
| `test_check_in.py` | **AC-2** no photo blocked · **AC-4** 90-min-early blocked with the window explained · boundary at exactly −60 min allowed · **AC-3** success records time + actor · non-EXPECTED refused · EXIF stripped · no upload path |
| `test_extensions.py` | **AC-6** +15 exactly · **AC-7** disabled at 2 · third attempt refused server-side · Security refused · concurrent extends cannot exceed 2 |
| `test_overstay.py` | **AC-5** OVERDUE within 1 min · **AC-8** OVERSTAY + final notification · idempotent re-runs · acknowledge does not clear |
| `test_check_out.py` | **AC-9** from OVERSTAY clears the alert, full sequence in the audit trail · all four source states · terminal states refused |
| `test_jobs.py` | **AC-11** no-show after end of day · self-healing after a missed run · purge idempotence · single-execution guard |
| `test_retention.py` | **AC-13** fields nulled (including `position_applied_for`), image file gone, anonymised record intact, staff-reference fields retained (D-20), purge event present and carrying no destroyed data · early purge |
| `test_audit.py` | All 11 event types emitted; direct UPDATE/DELETE rejected by the trigger |
| `test_export.py` | **AC-12** exactly 14 columns · no photo, no ID digits, no credentials, no candidate mobile/email · purged rows blank-but-present · header-only on empty · scope equals active filters · one `ExportLog` row written per export |
| `test_dashboard.py` | **AC-1** new registration in Expected · grouping · OVERSTAY pinning · ordering · search scope |

Run with `BE\.venv\Scripts\python.exe -m pytest`.

---

## 9. Verification

**Setup**
```powershell
cd BE
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe seed.py
.\.venv\Scripts\python.exe -m pytest
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8001
```
```powershell
cd FE
npm install
npm run lint
npm run build
npm run dev
```

**End-to-end walkthrough** (one browser, three sign-ins — this exercises AC-1 through AC-13 in
order):
1. Sign in as Interviewer → register a candidate for today, start time ~5 minutes out, duration
   15 min.
2. Sign in as Security in a second window → the candidate appears in **Expected** within 10 s
   *(AC-1)*.
3. Open check-in, try to confirm with no photo → blocked *(AC-2)*. Take a photo, tick consent,
   confirm → the row moves to **Inside** with a thumbnail *(AC-3)*.
4. Register a second candidate for tomorrow and attempt check-in → blocked with the 60-minute
   window explained *(AC-4)*.
5. Wait for the expected end time → within a minute the row turns amber and the interviewer's bell
   shows an unread notification *(AC-5)*.
6. Extend → `effective_end_time` +15 min exactly, notification clears, count reads 1 *(AC-6)*.
   Let it lapse, extend again → the control is disabled and says no extensions remain *(AC-7)*.
7. Let the second extension lapse → **OVERSTAY**, pinned red at the top, final notification
   *(AC-8)*. Acknowledge → recorded, alert still active.
8. Check out → red alert clears, state `CHECKED_OUT`; as Admin, open the audit timeline and read
   the full sequence top to bottom *(AC-9)*.
9. As the *other* interviewer, open the first visit's URL directly → 404 *(AC-10)*.
10. Leave an `EXPECTED` visit on a past date and run the no-show job → `NO_SHOW` *(AC-11)*.
11. As Admin, filter the log and export CSV → 14 columns, no photos, no ID digits *(AC-12)*.
12. Back-date a visit 91 days and run the purge → no name, contact, ID digits or photo; timing
    record and purge audit event remain *(AC-13)*.

**Visual check:** open `design/mockups/index.html` beside the running app and compare each screen
in both themes and both densities. Throttle to Slow 3G to confirm the gate dashboard still loads
under 3 s (NFR-2.1), and run the check-in flow one-handed in portrait on a phone viewport
(NFR-1.2, NFR-4.3).

---

## 10. Sequencing

| Phase | Work | Gate |
|---|---|---|
| 1 | B1–B3 — foundations, auth, state machine, audit | Transition and audit tests green |
| 2 | B4–B6 — registration, photo, check-in, check-out | The happy path works end to end over HTTP |
| 3 | B7–B9 — overstay, extensions, notifications, scheduler, retention | Time-travel tests green |
| 4 | B10 — dashboard, log, export | Export and dashboard tests green |
| 5 | F1–F2 — frontend foundation and components | Styleguide renders in both themes and densities |
| 6 | F3 — the eleven screens | Full walkthrough passes |

Phase 1 is the one to not rush. `transitions.py` and `audit.py` are where the requirement's
guarantees actually live — every rule in §8 of `requirement.md` either passes through that choke
point or is enforced in `deps.py`. Get those right and the remaining modules are mostly data
plumbing against them.

---

## 11. Assumptions and limits of record

Nothing here is undecided — these are the decisions whose consequences are worth stating plainly
in the repo README, because a future reader will want to know they were chosen rather than
overlooked.

- **The consent notice (D-13) is adopted, not approved.** The wording in `requirement.md` §10.1 is
  what candidates will be shown. It is held in one config constant, so legal or HR can revise it
  without a code change — but it has not been through that review, and it should be put in front
  of them before go-live.
- **Validation rules (D-17) are a judgement, not a requirement.** FR-1.1 says only "validated
  format". The 10–15 digit mobile bound follows E.164 and accepts every real Indian and
  international number; it will reject an extension-style internal number, which v1 has no need
  for.
- **The export is deliberately thin (D-18).** No contact details, no ID digits, no photographs.
  If the business later needs contact details in the file, that is a requirement change with a
  privacy review attached, not a configuration tweak.
- **Exports are logged outside the audit trail (D-19).** `GET /api/visits/{id}/audit` therefore
  shows no export rows; the export log is a separate Admin view. This keeps FR-9.3's closed list
  intact, which is what makes the per-visit trail a complete account of that visit.
- **`position_applied_for` is purged (D-20).** It is candidate detail and absent from FR-10.2's
  retained list. A consequence worth knowing: a visit older than 90 days cannot be reported on by
  role applied for.
- **One node, one gate (D-21).** SQLite with an in-process scheduler suits NFR-2.5 comfortably.
  Two application instances would double-run the scheduled jobs, so scaling out means moving
  `jobs/` to a single external trigger and `services/photos.py` to object storage. Both are
  already isolated behind those two modules precisely so that change stays small.
