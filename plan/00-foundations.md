# 00 — Foundations

Everything the seventeen feature plans assume. Read this first.

---

## 1. Context

The company has no reliable record of who is inside the building. `../requirement.md` defines a
controlled path for every interview candidate — pre-registered by an interviewer, verified and
photographed at the gate, tracked while inside, then checked out or escalated as an overstay. The
seventeen module specifications turn that into behavioural contracts, and `../design/` supplies the
Gatehouse theme, token layer, component inventory and eleven screen specifications.

The specifications are deliberately technology-agnostic — every module defers to open item O-1 and
names no endpoint, no storage, no framework. Those items are now decided and recorded in
`../requirement.md` §10; §2 below restates them in implementation terms.

---

## 2. Decisions of record

| Item (open in v1.0) | Area | Decision |
|---|---|---|
| **O-1** / D-10 | Stack | Keep the scaffold: React 19 + React Compiler + TS + Vite (`FE/`), FastAPI + SQLAlchemy 2.0 + SQLite (`BE/`). Add `react-router-dom` (FE) and `pytest`/`httpx`/`argon2-cffi`/`Pillow` (BE). |
| **O-1** / D-10 | Dashboard & notification refresh | **Client polling every 10 s.** Meets the 30 s budget (NFR-2.2, AC-1) with margin, works through the existing Vite proxy, no connection lifecycle to manage. |
| **O-2** / D-11 | Scheduled jobs | **In-process `asyncio` loop** started from the FastAPI `lifespan`, with a DB-backed `JobRun` row as the single-execution guard. |
| **O-1** / D-10 | Photo storage | **Local disk at `BE/photo_store/`**, opaque UUID filenames, never statically mounted. Served only by `GET /api/visits/{id}/photo`, authorised per request. |
| **O-3** / D-12 | Session timeouts | Office (Interviewer/Admin) **30 min** inactivity, gate (Security) **12 h**. Resolved per role. |
| **O-4** / D-13 | Consent notice | **Adopted** — the text in `../requirement.md` §10.1, held in `config.py` as `CONSENT_NOTICE` and served via `GET /api/config`. |
| **O-5** / D-14 | "End of day" | **Fixed `23:59:59` site-local**, one `END_OF_DAY` config value shared by the check-in window and the no-show job, so they can never disagree. |
| **O-6** / D-15 | First Admin | `BE/seed.py` — idempotent script creating one Admin plus optional demo accounts. |
| **O-7** / D-16 | Branding | The Gatehouse design system in `../design/`, as-is. |
| **S-1** / D-17 | Validation | Mobile: strip spaces, hyphens, brackets; keep an optional leading `+`; 10–15 digits; store normalised. Email: one `@`, non-empty local part, dotted domain with a 2+ character final label, 254 characters maximum, stored lower-cased. |
| **S-2** / D-18 | Export columns | Candidate mobile and email excluded. 14 columns exactly. |
| **S-3** / D-19 | Export logging | Recorded in a separate `ExportLog`, not `VisitAuditEvent`. FR-9.3's eleven event types stay closed. |
| **S-4** / D-20 | Purge scope | `position_applied_for` purged as candidate detail; `checked_in_by`, `checked_out_by`, `overstay_acknowledged_by`, `created_at` retained. |
| **S-5** / D-21 | Scale | One node, one gate, sized to NFR-2.5. |

**Time handling.** Everything is stored in UTC (NFR-5.2). A single `SITE_TZ` value
(`Asia/Kolkata`) converts for display and for resolving "today" and "end of day". Every service
reads the current time from one `clock.now()` helper — never `datetime.utcnow()` inline — so tests
can freeze and advance time. This is what makes the overstay, extension and purge paths testable.

---

## 3. Target shape

```
BE/
  config.py          SITE_TZ, END_OF_DAY, session timeouts, CONSENT_NOTICE,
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
  lib/               api.ts, auth.tsx, poll.ts, time.ts, theme.ts
  components/        per design/components.md
  screens/           SignIn, InterviewerHome, Register, GateDashboard,
                     CheckIn, VisitLog, AdminUsers, AdminRetention
```

---

## 4. Data model

Replace the placeholder `Visitor` in `BE/models.py`. Four entities from `../requirement.md` §7,
plus three operational tables.

**User** — `id`, `full_name`, `email` (unique, sign-in identifier), `password_hash`, `role`
(`INTERVIEWER|SECURITY|ADMIN`, exactly one), `is_active`, `created_at`.
Accounts are **deactivated, never deleted** — visits, audit events and notifications reference them.

**Visit** — the full §7 field list:
`id`, `candidate_name`, `candidate_mobile`, `candidate_email`, `id_proof_type`, `id_proof_last4`,
`position_applied_for`, `interview_date`, `scheduled_start_time`, `expected_duration_minutes`,
`expected_end_time`, `effective_end_time`, `interview_location`, `interviewer_id`, `state`,
`extensions_used` (0–2), `actual_check_in_time`, `checked_in_by_id`, `photo_ref`,
`actual_check_out_time`, `checked_out_by_id`, `overstay_flagged_at`,
`overstay_acknowledged_by_id`, `is_purged`, `created_at`, `updated_at`.
Index `(interview_date, state)` and `(interviewer_id, interview_date)`.
There is **no field anywhere capable of holding a full ID number** (BR-9).

**VisitAuditEvent** — `id`, `visit_id`, `event_type` (closed list of eleven), `from_state`,
`to_state`, `actor_id` (nullable = system job), `actor_role` (**snapshotted**, not resolved live),
`event_at`, `detail`. Append-only.

**Notification** — `id`, `recipient_id`, `visit_id`, `type` (`OVERDUE|FINAL_OVERSTAY`), `message`,
`is_read`, `created_at`, `read_at`.

**Session** — `token` (PK, 256-bit urlsafe), `user_id`, `created_at`, `last_activity_at`.
Server-side, so inactivity expiry is enforceable and sign-out is immediate.

**JobRun** — `job_name` (PK), `started_at`, `finished_at`, `last_success_at`. The single-execution
guard for the scheduler.

**ExportLog** — `id`, `actor_id`, `exported_at`, `filters_json`, `row_count` (D-19). Append-only
and Admin-readable, so a CSV extract of visitor data is never untraceable.

**Schema management:** keep `Base.metadata.create_all()`. Delete `BE/app.db` to reset, as the
README documents. No migration tooling — this is a greenfield single-node app and Alembic buys
nothing yet.

---

## 5. The two invariants

These are what make the requirement defensible. Build them first; nothing else writes state.
Detail lives in [`03-visits.md`](03-visits.md) and [`04-audit-trail.md`](04-audit-trail.md).

- **`domain/transitions.py` is the only place `Visit.state` is written.** Every feature requests a
  transition rather than assigning state. The call checks legality, checks the actor's role, takes
  a row lock, sets server timestamps and appends the audit event — in one transaction. A rejected
  transition has **zero** side effects.
- **`domain/audit.py` is the only writer of `VisitAuditEvent`**, and there is no update or delete
  path at any layer, not even for Admin. SQLite triggers enforce it physically.

---

## 6. API and authorisation conventions

All routes live under `/api`. Role and ownership are enforced **server-side on every request**
(NFR-3.2); hiding UI is never the control.

- `deps.current_user` — resolves the session cookie, enforces the per-role inactivity timeout.
- `deps.require_role(*roles)` — rejects before any handler logic runs.
- `deps.load_visit_for_user(visit_id, user)` — scopes by role and returns **404, not 403**, when an
  interviewer requests another interviewer's visit. A 403 would confirm the record exists
  (NFR-3.3, AC-10).

Conventions that hold everywhere: timestamps are server-set and never accepted from the client
(NFR-3.4); durations and caps are server-side constants, never request parameters; a denied request
changes nothing and writes nothing.

```
GET /api/config -> site_timezone, consent_notice, grace_minutes, extension_minutes,
                   max_extensions, poll_interval_seconds
```

---

## 7. Frontend foundation

- `npm i react-router-dom`.
- Copy `design/tokens.css` to `FE/src/styles/tokens.css`, import once in `main.tsx`. Build every
  component against the **semantic layer** (`--surface-*`, `--state-*`, `--text-*`) — never the
  `--p-*` primitives, never raw hex.
- `lib/theme.ts` — toggles `document.documentElement.dataset.theme` and `.dataset.density`,
  persisted to `localStorage`. Absent an explicit choice the token file already follows
  `prefers-color-scheme` and selects gate density on `pointer: coarse`.
- `lib/api.ts` — typed fetch wrapper, credentials included, 401 redirects to `/sign-in`.
- `lib/auth.tsx` — context from `GET /api/auth/me`; `<RequireRole>` as a usability aid on top of
  server enforcement, never as the control.
- `lib/poll.ts` — `usePolling(fn, 10_000)`, pauses when the tab is hidden, and **replaces data
  without moving focus or resetting scroll position or in-progress search text**.
- Routes exactly as `../design/screens/00-screen-inventory.md` defines them. Landing route by role:
  Interviewer `/`, Security `/gate`, Admin `/gate`.

**Component library**, per `../design/components.md`: Button, Input/Select, StateBadge, VisitorRow,
GroupSection, DataTable, DetailDrawer, Timeline, StatStrip, CountdownMeter, ExtensionControl,
CameraCaptureSheet, ConsentBlock, OverstayBanner, NotificationBell, ConfirmDialog, InlineAlert,
Toast, EmptyState, Skeleton, AppHeader, Navigation.

**Commitments that hold on every screen:**
- Every state is colour **+ icon + plain word**; amber and red are reserved exclusively for
  `OVERDUE`, `OVERSTAY` and danger confirmation.
- Terminal and read-only states render **no controls at all**, rather than disabled ones.
- Destructive dialogs name the subject, focus starts on Cancel, Enter-to-confirm is disabled.
- Visible `:focus-visible` ring everywhere; 40 px touch targets at office density, 56 px at gate.
- Usable at 200 % zoom and 320 px wide with no horizontal page scroll.

---

## 8. Testing approach

Backend `pytest` covering the rules and all thirteen acceptance criteria; the frontend verified
manually against the mockups. Add `pytest` and `httpx` to `BE/requirements.txt`.

`BE/tests/conftest.py` provides a fresh in-memory DB per test, a seeded user per role, and a
`freeze_time` fixture patching `clock.now`. Each feature plan lists its own test file.

```powershell
cd BE; .\.venv\Scripts\python.exe -m pytest
```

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
npm install; npm run lint; npm run build; npm run dev
```

**End-to-end walkthrough** — one browser, three sign-ins, exercising AC-1 to AC-13 in order:

1. As Interviewer, register a candidate for today, starting in about five minutes, 15 min duration.
2. As Security in a second window, the candidate appears in **Expected** within 10 s *(AC-1)*.
3. Open check-in, confirm with no photo — blocked *(AC-2)*. Take a photo, tick consent, confirm —
   the row moves to **Inside** with a thumbnail *(AC-3)*.
4. Register a second candidate for tomorrow and attempt check-in — blocked, with the 60-minute
   window explained *(AC-4)*.
5. Let the expected end time pass — within a minute the row turns amber and the interviewer's bell
   shows an unread notification *(AC-5)*.
6. Extend — effective end time grows by exactly 15 min, the notification clears, the count reads 1
   *(AC-6)*. Let it lapse and extend again — the control is disabled and says no extensions remain
   *(AC-7)*.
7. Let the second extension lapse — **OVERSTAY**, pinned red at the top, final notification
   *(AC-8)*. Acknowledge — recorded, alert still active.
8. Check out — the red alert clears, state is `CHECKED_OUT`; as Admin, read the full sequence in
   the audit timeline *(AC-9)*.
9. As the *other* interviewer, open the first visit's URL directly — 404 *(AC-10)*.
10. Leave an `EXPECTED` visit on a past date and run the no-show job — `NO_SHOW` *(AC-11)*.
11. As Admin, filter the log and export CSV — 14 columns, no photographs, no ID digits *(AC-12)*.
12. Back-date a visit 91 days and run the purge — no name, contact, ID digits or photograph; the
    timing record and the purge audit event remain *(AC-13)*.

**Visual check:** open `../design/mockups/index.html` beside the running app and compare each
screen in both themes and both densities. Throttle to Slow 3G to confirm the gate dashboard still
loads under 3 s (NFR-2.1), and run check-in one-handed in portrait on a phone viewport
(NFR-1.2, NFR-4.3).

---

## 10. Assumptions and limits of record

Nothing here is undecided — these are consequences worth stating plainly.

- **The consent notice (D-13) is adopted, not approved.** It is what candidates will be shown, held
  in one config constant so legal or HR can revise it without a code change — but it has not been
  through that review, and should be before go-live.
- **Validation rules (D-17) are a judgement.** FR-1.1 says only "validated format". The 10–15 digit
  bound follows E.164 and accepts every real number; it rejects extension-style internal numbers,
  which v1 has no need for.
- **The export is deliberately thin (D-18).** Adding contact details later is a requirement change
  with a privacy review attached, not a configuration tweak.
- **Exports are logged outside the audit trail (D-19),** so the per-visit trail stays a complete
  account of that visit.
- **`position_applied_for` is purged (D-20),** so a visit older than 90 days cannot be reported on
  by role applied for.
- **One node, one gate (D-21).** Two application instances would double-run the scheduled jobs.
  Scaling out means moving `jobs/` to a single external trigger and `services/photos.py` to object
  storage — both already isolated behind those modules.
