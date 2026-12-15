# Visitor Management (sample)

Scaffold only — features live in `requirement.md` and `specifications/`.

## Layout

```
FE/   React 19 + React Compiler + TypeScript (Vite)
BE/   FastAPI + SQLAlchemy + SQLite
```

## Run the backend

```powershell
cd BE
.\.venv\Scripts\python.exe -m uvicorn main:app --reload --port 8001
```

Serves `GET /api/health`, creates `BE/app.db` on startup.
Docs at http://127.0.0.1:8001/docs

## Run the frontend

```powershell
cd FE
npm run dev
```

Vite proxies `/api/*` to the backend on port 8001, so there is no CORS setup.

## Notes

- Port 8001 (not the usual 8000) because another sample project is using 8000.
- React Compiler is on via `react({ compiler: true })` in `FE/vite.config.ts`.
- Tables are created with `Base.metadata.create_all()` at startup — no migrations.
  Delete `BE/app.db` to reset the schema.
