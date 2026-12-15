from collections.abc import Generator
from datetime import datetime, timezone

from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker
from sqlalchemy.types import DateTime, TypeDecorator


class UTCDateTime(TypeDecorator):
    """A timezone-aware UTC datetime that survives SQLite's round trip.

    SQLite has no native tz-aware datetime type: SQLAlchemy's `DateTime(timezone=True)`
    stores the value but hands back a *naive* `datetime` on read, which then
    fails to compare against `clock.now()`'s timezone-aware UTC. This type
    strips tzinfo before storage (after normalising to UTC) and reattaches
    `timezone.utc` on the way back out, so every datetime that passes through
    the ORM is aware and in UTC, matching `clock.py` everywhere.
    """

    impl = DateTime
    cache_ok = True

    def process_bind_param(self, value: datetime | None, dialect):
        if value is None:
            return None
        if value.tzinfo is not None:
            value = value.astimezone(timezone.utc).replace(tzinfo=None)
        return value

    def process_result_value(self, value: datetime | None, dialect):
        if value is None:
            return None
        return value.replace(tzinfo=timezone.utc)

# Single-file SQLite database next to this module. `timeout` is pysqlite's
# busy_timeout: a connection that cannot immediately acquire the write lock
# waits, rather than failing outright, so a serialized-out request is merely
# delayed rather than errored (T-3.5).
engine = create_engine(
    "sqlite:///./app.db",
    connect_args={"check_same_thread": False, "timeout": 30},
)


@event.listens_for(engine, "connect")
def _on_connect(dbapi_connection, _connection_record) -> None:
    # Disable pysqlite's own implicit transaction handling so SQLAlchemy's
    # "begin" hook below can open every transaction with BEGIN IMMEDIATE
    # instead of a plain (deferred) BEGIN.
    dbapi_connection.isolation_level = None
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


@event.listens_for(engine, "begin")
def _on_begin(conn) -> None:
    # Every transaction takes the RESERVED write lock up front. Two concurrent
    # transitions on the same visit are thereby serialized at the database
    # layer: the second one re-reads the already-updated row and is rejected
    # as illegal from the resulting state, rather than racing in memory.
    conn.exec_driver_sql("BEGIN IMMEDIATE")


# `expire_on_commit=False`: a request's session is short-lived and trusts what
# it just wrote, so reading an attribute after `commit()` returns the
# in-memory value instead of silently opening a *new* transaction to refetch
# it — which, under BEGIN IMMEDIATE, would otherwise hold the write lock open
# for as long as that session object stays alive and reachable.
SessionLocal = sessionmaker(bind=engine, expire_on_commit=False)


class Base(DeclarativeBase):
    pass


def get_session() -> Generator[Session, None, None]:
    with SessionLocal() as session:
        yield session


def install_append_only_triggers(conn) -> None:
    """Back FR-9.4 / BR-11 / NFR-5.1 at the data layer, not only by convention."""
    conn.execute(
        text(
            """
            CREATE TRIGGER IF NOT EXISTS audit_no_update
            BEFORE UPDATE ON visit_audit_events
            BEGIN SELECT RAISE(ABORT, 'audit trail is append-only'); END;
            """
        )
    )
    conn.execute(
        text(
            """
            CREATE TRIGGER IF NOT EXISTS audit_no_delete
            BEFORE DELETE ON visit_audit_events
            BEGIN SELECT RAISE(ABORT, 'audit trail is append-only'); END;
            """
        )
    )
