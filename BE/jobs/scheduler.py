"""The in-process scheduler (D-11, B8, T-8.1-T-8.8).

Three independent asyncio loops, started from the FastAPI `lifespan`. Each
job acquires its own `JobRun` row before acting, so an already-running
instance of that job is skipped rather than overlapped (T-8.6). An exception
in a job's body is logged and swallowed — a failing job must never block the
gate (NFR-4.1, T-8.7).

Every job opens and closes its own session, so each is independently callable
— from the scheduler loop below, or directly from a test — without needing a
session threaded in.
"""

import asyncio
import logging

from sqlalchemy import select
from sqlalchemy.orm import Session as DBSession

import clock
import config
from db import SessionLocal
from domain.states import ON_PREMISES_STATES, VisitState
from domain.transitions import IllegalTransition, apply_transition
from models import JobRun, Visit
from services import overstay, retention

logger = logging.getLogger("scheduler")

OVERSTAY_JOB = "overstay_sweep"
NO_SHOW_JOB = "no_show_sweep"
PURGE_JOB = "purge_sweep"


# ---------------------------------------------------------- single-run guard ---

def _try_acquire(db: DBSession, job_name: str) -> bool:
    """True if this call may proceed; False if another run is already in flight."""
    row = db.get(JobRun, job_name)
    if row is None:
        row = JobRun(job_name=job_name, started_at=None, finished_at=None, last_success_at=None)
        db.add(row)
        db.flush()

    in_flight = row.started_at is not None and (
        row.finished_at is None or row.finished_at < row.started_at
    )
    if in_flight:
        return False

    row.started_at = clock.now()
    db.commit()
    return True


def _release(db: DBSession, job_name: str, *, success: bool) -> None:
    row = db.get(JobRun, job_name)
    now = clock.now()
    row.finished_at = now
    if success:
        row.last_success_at = now
    db.commit()


# ------------------------------------------------------------------- jobs ---

def run_overstay_sweep() -> None:
    """Every OVERSTAY_SWEEP_SECONDS: hand every on-premises visit to overstay.evaluate()."""
    with SessionLocal() as db:
        if not _try_acquire(db, OVERSTAY_JOB):
            return
        success = False
        try:
            visits = (
                db.execute(
                    select(Visit).where(
                        Visit.state.in_([s.value for s in ON_PREMISES_STATES])
                    )
                )
                .scalars()
                .all()
            )
            overstay.evaluate(db, visits)
            success = True
        except Exception:
            logger.exception("overstay sweep failed")
        finally:
            _release(db, OVERSTAY_JOB, success=success)


def run_no_show_sweep() -> None:
    """Every NO_SHOW_SWEEP_SECONDS: EXPECTED visits past END_OF_DAY on their date → NO_SHOW.

    Self-healing by construction: the selection rule ("still EXPECTED on a
    date whose end-of-day has passed") catches anything a missed run left
    behind, whenever this next runs (FR-8.1, D-14).
    """
    with SessionLocal() as db:
        if not _try_acquire(db, NO_SHOW_JOB):
            return
        success = False
        try:
            now = clock.now()
            candidates = (
                db.execute(select(Visit).where(Visit.state == VisitState.EXPECTED.value))
                .scalars()
                .all()
            )
            for visit in candidates:
                if clock.end_of_day(visit.interview_date) >= now:
                    continue
                try:
                    apply_transition(db, visit, VisitState.NO_SHOW, actor=None)
                except IllegalTransition:
                    # Overtaken (checked in, cancelled, already no-show) since the query.
                    continue
            db.commit()
            success = True
        except Exception:
            logger.exception("no-show sweep failed")
        finally:
            _release(db, NO_SHOW_JOB, success=success)


def run_purge_sweep() -> None:
    """Intended to run once daily at config.PURGE_RUN_HOUR site-local (FR-10.1, B9).

    Runs on its own short interval for correctness rather than precise
    timing, but only does real work once per site-local calendar day: if the
    job's last success already falls on today, this tick is a no-op.
    """
    with SessionLocal() as db:
        if not _try_acquire(db, PURGE_JOB):
            return
        success = False
        try:
            row = db.get(JobRun, PURGE_JOB)
            if row.last_success_at is not None:
                already_ran_today = clock.to_site_local(row.last_success_at).date() == clock.site_today()
                if already_ran_today:
                    success = True
                    return

            for visit in retention.eligible_visits(db):
                retention.purge(db, visit, actor=None)
            success = True
        except Exception:
            logger.exception("purge sweep failed")
        finally:
            _release(db, PURGE_JOB, success=success)


# -------------------------------------------------------------- lifecycle ---

async def _loop(job: callable, interval_seconds: float) -> None:
    while True:
        try:
            await asyncio.to_thread(job)
        except Exception:
            logger.exception("scheduler loop iteration failed for %s", job.__name__)
        await asyncio.sleep(interval_seconds)


def start_scheduler() -> list[asyncio.Task]:
    """Create and return the three perpetual background tasks."""
    return [
        asyncio.create_task(_loop(run_overstay_sweep, config.OVERSTAY_SWEEP_SECONDS)),
        asyncio.create_task(_loop(run_no_show_sweep, config.NO_SHOW_SWEEP_SECONDS)),
        asyncio.create_task(_loop(run_purge_sweep, 300)),
    ]


async def stop_scheduler(tasks: list[asyncio.Task]) -> None:
    for task in tasks:
        task.cancel()
    await asyncio.gather(*tasks, return_exceptions=True)
