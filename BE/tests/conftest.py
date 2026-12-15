"""Shared fixtures for the whole suite.

Every test gets a freshly wiped schema on the same SQLite file the app itself
uses (`BE/app.db`) — not a separate in-memory engine. The app's modules
(`services/*`, `jobs/scheduler.py`, ...) do `from db import SessionLocal` at
import time, so swapping `db.engine`/`db.SessionLocal` underneath them after
import would silently miss already-bound references; wiping and recreating
the schema on the one real engine sidesteps that entirely and is just as
isolating between tests.
"""

from datetime import timedelta

import pytest
from fastapi.testclient import TestClient

import clock
import main
import models  # noqa: F401 (registers tables on Base)
import security
from db import Base, SessionLocal, engine, install_append_only_triggers
from models import Role, User

TEST_PASSWORD = "TestPass123!"


def _reset_schema() -> None:
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    with engine.begin() as conn:
        install_append_only_triggers(conn)


@pytest.fixture(autouse=True)
def _clean_clock():
    """Every test starts and ends on the real wall clock unless it freezes it."""
    clock.unfreeze()
    yield
    clock.unfreeze()


@pytest.fixture
def db():
    """A fresh schema and a plain SQLAlchemy session — for service/domain-level tests."""
    _reset_schema()
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def users(db):
    """One seeded user per role, plus a second interviewer for ownership tests (AC-10)."""
    now = clock.now()
    people = {
        "admin": User(
            full_name="Ada Admin",
            email="ada@test.local",
            password_hash=security.hash_password(TEST_PASSWORD),
            role=Role.ADMIN,
            is_active=True,
            created_at=now,
        ),
        "interviewer": User(
            full_name="Ivy Interviewer",
            email="ivy@test.local",
            password_hash=security.hash_password(TEST_PASSWORD),
            role=Role.INTERVIEWER,
            is_active=True,
            created_at=now,
        ),
        "interviewer2": User(
            full_name="Ian Interviewer",
            email="ian@test.local",
            password_hash=security.hash_password(TEST_PASSWORD),
            role=Role.INTERVIEWER,
            is_active=True,
            created_at=now,
        ),
        "security": User(
            full_name="Gail Guard",
            email="gail@test.local",
            password_hash=security.hash_password(TEST_PASSWORD),
            role=Role.SECURITY,
            is_active=True,
            created_at=now,
        ),
    }
    db.add_all(people.values())
    db.commit()
    return people


@pytest.fixture
def client(monkeypatch):
    """An HTTP client against the real app, with the background scheduler disabled.

    The scheduler is disabled here because its asyncio loops run on real wall-clock
    intervals against real time; a test that freezes `clock.now()` must drive sweeps
    itself by calling `jobs.scheduler.run_overstay_sweep()` etc. directly, not race a
    background task over the same frozen instant.
    """
    _reset_schema()
    monkeypatch.setattr(main, "start_scheduler", lambda: [])

    async def _noop_stop(tasks):
        return None

    monkeypatch.setattr(main, "stop_scheduler", _noop_stop)

    with TestClient(main.app) as c:
        yield c


def login(client: TestClient, email: str, password: str = TEST_PASSWORD) -> dict:
    """Sign in and leave the session cookie on `client` for subsequent requests."""
    r = client.post("/api/auth/sign-in", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return r.json()


def logout(client: TestClient) -> None:
    client.post("/api/auth/sign-out")


def jpeg_bytes(color=(180, 40, 40)) -> bytes:
    """A minimal valid JPEG for check-in photo uploads."""
    import io

    from PIL import Image

    buf = io.BytesIO()
    Image.new("RGB", (64, 64), color=color).save(buf, format="JPEG")
    return buf.getvalue()


__all__ = ["TEST_PASSWORD", "login", "logout", "jpeg_bytes", "timedelta"]
