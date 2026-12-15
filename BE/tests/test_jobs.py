"""T-14.10: the scheduler. AC-11 (automatic NO_SHOW after end of day),
self-healing after a time jump, purge idempotence, and the single-execution
guard (T-8.6).

Every job function (`run_*_sweep`) opens its *own* internal `SessionLocal()`
session, separate from the test's `db` fixture session. On this SQLite setup,
an idle-but-still-checked-out `db` session can starve that other session's
`BEGIN IMMEDIATE` (see test_transitions.py's concurrency test for the same
issue under real threading) — even here, sequentially, in one thread. So
every call to a job function below is preceded by `db.close()`, and results
are re-read afterward with fresh `db.get(...)` calls (a closed Session
transparently reacquires a connection on its next use).
"""

from datetime import timedelta

import clock
from domain.states import VisitState
from jobs.scheduler import run_no_show_sweep, run_overstay_sweep, run_purge_sweep
from models import AuditEventType, JobRun, Notification, Visit, VisitAuditEvent
from tests._domain_helpers import check_in_directly, make_visit
from tests.test_retention import build_old_checked_out_visit


def test_no_show_after_end_of_day(db, users):
    """AC-11: a registration never checked in is marked NO_SHOW once its date has passed."""
    visit = make_visit(db, users["interviewer"], duration_minutes=10)
    visit_id = visit.id
    db.commit()

    clock.freeze(clock.now() + timedelta(days=3))
    db.close()
    run_no_show_sweep()

    refreshed = db.get(Visit, visit_id)
    assert refreshed.state == VisitState.NO_SHOW

    notifs = db.query(Notification).filter(Notification.visit_id == visit_id).all()
    assert notifs == []  # FR-8.2: no notification for a no-show


def test_no_show_sweep_catches_multiple_in_one_pass(db, users):
    v1 = make_visit(db, users["interviewer"], duration_minutes=10)
    v2 = make_visit(db, users["interviewer2"], duration_minutes=10)
    v1_id, v2_id = v1.id, v2.id
    db.commit()

    clock.freeze(clock.now() + timedelta(days=5))
    db.close()
    run_no_show_sweep()

    for vid in (v1_id, v2_id):
        refreshed = db.get(Visit, vid)
        assert refreshed.state == VisitState.NO_SHOW


def test_no_show_leaves_checked_in_visits_alone(db, users):
    """Self-healing is about *catching what's actually still EXPECTED* — a
    checked-in visit must never be swept into NO_SHOW."""
    visit = make_visit(db, users["interviewer"], duration_minutes=10)
    visit = check_in_directly(db, visit, users["security"])
    visit_id = visit.id

    clock.freeze(clock.now() + timedelta(days=3))
    db.close()
    run_no_show_sweep()

    refreshed = db.get(Visit, visit_id)
    assert refreshed.state == VisitState.CHECKED_IN


def test_no_show_single_execution_guard(db, users):
    """T-8.6: a job already 'running' (started, not finished) is skipped."""
    visit = make_visit(db, users["interviewer"], duration_minutes=10)
    visit_id = visit.id
    db.commit()

    clock.freeze(clock.now() + timedelta(days=3))

    db.add(
        JobRun(
            job_name="no_show_sweep",
            started_at=clock.now(),
            finished_at=None,
            last_success_at=None,
        )
    )
    db.commit()
    db.close()

    run_no_show_sweep()  # should be a no-op: guard sees it "in flight"

    refreshed = db.get(Visit, visit_id)
    assert refreshed.state == VisitState.EXPECTED

    # Release the guard and try again.
    row = db.get(JobRun, "no_show_sweep")
    row.finished_at = clock.now()
    db.commit()
    db.close()

    run_no_show_sweep()

    refreshed = db.get(Visit, visit_id)
    assert refreshed.state == VisitState.NO_SHOW


def test_purge_sweep_purges_eligible_visits_and_is_idempotent(db, users):
    visit = build_old_checked_out_visit(db, users["interviewer"], users["security"])
    visit_id = visit.id
    db.close()

    run_purge_sweep()

    refreshed = db.get(Visit, visit_id)
    assert refreshed.is_purged is True

    def purge_event_count():
        return len(
            db.query(VisitAuditEvent)
            .filter(
                VisitAuditEvent.visit_id == visit_id,
                VisitAuditEvent.event_type == AuditEventType.RECORD_PURGED,
            )
            .all()
        )

    assert purge_event_count() == 1

    # Same site-local day: the "already ran today" short-circuit takes over,
    # and re-running is harmless (no second purge event, no error).
    db.close()
    run_purge_sweep()
    assert purge_event_count() == 1

    job_row = db.get(JobRun, "purge_sweep")
    assert clock.to_site_local(job_row.last_success_at).date() == clock.site_today()


def test_overstay_sweep_job_exception_is_swallowed(db, users, monkeypatch):
    """NFR-4.1 / T-8.7: a failing job body must never propagate or block the gate."""
    import services.overstay as overstay_module

    def boom(db_arg, visits):
        raise RuntimeError("simulated failure")

    monkeypatch.setattr(overstay_module, "evaluate", boom)
    db.close()

    run_overstay_sweep()  # must not raise

    job_row = db.get(JobRun, "overstay_sweep")
    assert job_row.started_at is not None
    assert job_row.finished_at is not None
    assert job_row.last_success_at is None  # the failure did not count as a success
