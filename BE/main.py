from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI
from sqlalchemy import text
from sqlalchemy.orm import Session

import models  # noqa: F401  (registers tables on Base)
from db import Base, engine, get_session, install_append_only_triggers
from jobs.scheduler import start_scheduler, stop_scheduler
from routers import admin, auth, config as config_router, gate, notifications, users, visits


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(engine)
    with engine.begin() as conn:
        install_append_only_triggers(conn)

    tasks = start_scheduler()
    try:
        yield
    finally:
        await stop_scheduler(tasks)


app = FastAPI(title="Visitor Management API", lifespan=lifespan)

app.include_router(auth.router)
app.include_router(config_router.router)
app.include_router(users.router)
app.include_router(visits.router)
app.include_router(gate.router)
app.include_router(notifications.router)
app.include_router(admin.router)


@app.get("/api/health")
def health(session: Session = Depends(get_session)) -> dict[str, str]:
    session.execute(text("SELECT 1"))
    return {"status": "ok", "database": "ok"}
