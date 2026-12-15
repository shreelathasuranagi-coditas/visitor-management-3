# Visitor Management

A full-stack build of `requirement.md` v1.1, the 17 module specs in
`specifications/`, the Gatehouse design system in `design/`, and the build
plan in `plan/plan.md` / `tasks.md`.

## Layout

```
FE/   React 19 + React Compiler + TypeScript (Vite)
BE/   FastAPI + SQLAlchemy + SQLite
```

## Setup and first run

```powershell
cd BE
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe seed.py
.\.venv\Scripts\python.exe -m pytest
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8001
```

`seed.py` is idempotent — safe to run again — and creates the schema, the
append-only audit triggers, one Admin account
(`admin@gatehouse.local` / `ChangeMe123!`), and two demo accounts so the app
is walkable immediately: `interviewer@gatehouse.local` and
`security@gatehouse.local`, same password. **Change the Admin password after
first sign-in** (`POST /api/users/{id}/password` as Admin, or add an admin
screen for it later — v1 doesn't have a self-service "change my own
password" UI).

Serves `GET /api/health`. Docs at http://127.0.0.1:8001/docs

```powershell
cd FE
npm install
npm run dev
```

Vite proxies `/api/*` to the backend on port 8001, so there is no CORS setup
and the session cookie is same-origin from the browser's point of view.

## Resetting the database

Tables are created with `Base.metadata.create_all()` at startup (`main.py`'s
`lifespan`) and by `seed.py` directly — **there is no migration tooling**.
This is a deliberate choice for a greenfield, single-node v1 (D-21): adding
Alembic now would buy nothing a schema change couldn't get from deleting the
file. To reset: stop the server, delete `BE/app.db`, run `seed.py` again.

## Tests

```powershell
cd BE
.\.venv\Scripts\python.exe -m pytest -v
```

`BE/tests/conftest.py` wipes and recreates the schema before each test on the
same SQLite file the app uses — there's no separate in-memory engine, because
several modules bind `SessionLocal` at import time and a swapped-in test
engine would silently miss those references. A `freeze_time`-style clock
(`clock.freeze()` / `clock.advance()` / `clock.unfreeze()`, auto-reset between
tests) is what makes the overstay, extension and purge paths testable at all.

## Notes

- Port 8001 (not the usual 8000) because another sample project is using 8000.
- React Compiler is on via `react({ compiler: true })` in `FE/vite.config.ts`.
- The three scheduled jobs (overstay sweep, no-show sweep, daily purge) run
  in-process from the FastAPI `lifespan` (D-11) — no separate worker process
  or deployment unit.

## Limits of record

Nothing below is an oversight — each is a decision worth a future reader
knowing was made deliberately, not stumbled into:

- **The consent notice (D-13) is adopted, not legally approved.** The wording
  in `requirement.md` §10.1 (served via `GET /api/config`, held in
  `BE/config.py`) is what candidates are shown at check-in. It should be put
  in front of legal/HR before go-live; revising it is a config change, not a
  code change.
- **Mobile/email validation (D-17) is a judgement, not a requirement.**
  FR-1.1 only says "validated format". The 10–15 digit mobile bound follows
  E.164 and accepts real Indian and international numbers; it rejects
  extension-style internal numbers, which v1 has no need for.
- **The CSV export is deliberately thin (D-18).** No candidate contact
  details, no photographs, no ID digits — only the 14 columns of
  `specifications/export/spec.md` §5.1. Adding contact details later is a
  requirement change with a privacy review attached, not a config tweak.
- **Exports are logged outside the visit audit trail (D-19).** `GET
  /api/visits/{id}/audit` therefore never shows an export row; exports have
  their own append-only `ExportLog` table, Admin-readable only. This keeps
  FR-9.3's eleven audited event types closed and unchanged.
- **`position_applied_for` is purged at 90 days (D-20).** It's candidate
  detail, absent from FR-10.2's retained list. Consequence: a visit older
  than 90 days can't be reported on by role applied for.
- **One node, one gate (D-21).** SQLite plus an in-process scheduler suits
  the NFR-2.5 envelope (100 registrations/day, 50 concurrent on-premises
  visitors, 20 concurrent users) comfortably. Scaling to multiple
  gates/buildings means moving `BE/jobs/` to a single external trigger and
  `BE/services/photos.py` to object storage — both already isolated behind
  those modules so that change stays small.

## Operational fallback

Per NFR-4.1/NFR-4.2: if the system is unreachable, **security falls back to
the manual paper visitor register at the gate.** This is intentionally kept
outside the application — the gate must never be blocked by app downtime,
so there is no in-app "offline mode" to maintain or trust. Keep a paper
register and pen at the gate at all times; reconcile any paper entries into
the system once it's back, noting the reconciliation in the visit's
registration if one is created after the fact.
