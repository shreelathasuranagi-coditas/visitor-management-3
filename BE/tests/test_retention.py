"""T-14.11: data retention and privacy. AC-13 — fields nulled (including
`position_applied_for`), image files gone, the anonymised record (including
staff-reference fields) intact, a single purge event carrying no destroyed
data, and idempotence; plus Admin early purge (FR-10.7).
"""

import asyncio
import io
from datetime import timedelta

from fastapi import UploadFile
from sqlalchemy import select
from starlette.datastructures import Headers

import clock
from models import AuditEventType, VisitAuditEvent
from services.check_out import check_out
from services.photos import read_photo, store_photo
from services.retention import RetentionError, early_purge, eligible_visits, purge
from tests._domain_helpers import check_in_directly, make_visit
from tests.conftest import jpeg_bytes


def build_old_checked_out_visit(db, interviewer, security, *, days_old=91):
    """A real, fully-checked-in-and-out visit with a real photo, back-dated past retention.

    Driven through the real `check_in_directly`/`check_out` service paths — only
    `interview_date` (what `eligible_visits` actually keys on) is back-dated by
    hand afterward, since there's no legitimate way to *register* a visit in
    the past (`create_visit` rejects it, correctly).
    """
    visit = make_visit(db, interviewer, duration_minutes=20)
    visit = check_in_directly(db, visit, security)

    upload = UploadFile(
        file=io.BytesIO(jpeg_bytes()),
        filename="capture.jpg",
        headers=Headers({"content-type": "image/jpeg"}),
    )
    ref = asyncio.run(store_photo(upload))
    visit.photo_ref = ref
    db.commit()
    db.refresh(visit)

    visit = check_out(db, visit, security)

    visit.interview_date = clock.site_today() - timedelta(days=days_old)
    db.commit()
    db.refresh(visit)
    return visit


def test_eligible_visits_includes_old_visit(db, users):
    visit = build_old_checked_out_visit(db, users["interviewer"], users["security"])
    recent = make_visit(db, users["interviewer"], duration_minutes=10)

    eligible_ids = {v.id for v in eligible_visits(db)}
    assert visit.id in eligible_ids
    assert recent.id not in eligible_ids


def test_purge_nulls_candidate_fields_keeps_staff_and_timing(db, users):
    visit = build_old_checked_out_visit(db, users["interviewer"], users["security"])
    photo_ref = visit.photo_ref
    name, mobile, email = visit.candidate_name, visit.candidate_mobile, visit.candidate_email
    created_at = visit.created_at
    checked_in_by_id = visit.checked_in_by_id
    checked_out_by_id = visit.checked_out_by_id

    purged = purge(db, visit, users["admin"])

    assert purged.is_purged is True
    assert purged.candidate_name is None
    assert purged.candidate_mobile is None
    assert purged.candidate_email is None
    assert purged.id_proof_type is None
    assert purged.id_proof_last4 is None
    assert purged.position_applied_for is None
    assert purged.photo_ref is None

    # Staff-reference and operational/timing fields survive (D-20, FR-10.2).
    assert purged.checked_in_by_id == checked_in_by_id
    assert purged.checked_out_by_id == checked_out_by_id
    assert purged.created_at == created_at
    assert purged.actual_check_in_time is not None
    assert purged.actual_check_out_time is not None
    assert purged.interview_location

    # The image files are actually gone.
    assert read_photo(photo_ref, "full") is None
    assert read_photo(photo_ref, "thumb") is None

    events = (
        db.execute(
            select(VisitAuditEvent).where(
                VisitAuditEvent.visit_id == visit.id,
                VisitAuditEvent.event_type == AuditEventType.RECORD_PURGED,
            )
        )
        .scalars()
        .all()
    )
    assert len(events) == 1
    detail = events[0].detail or ""
    assert name not in detail
    assert mobile not in detail
    assert email not in detail


def test_purge_is_idempotent(db, users):
    visit = build_old_checked_out_visit(db, users["interviewer"], users["security"])
    purge(db, visit, users["admin"])
    purge(db, visit, users["admin"])  # second call: no-op

    events = (
        db.execute(
            select(VisitAuditEvent).where(
                VisitAuditEvent.visit_id == visit.id,
                VisitAuditEvent.event_type == AuditEventType.RECORD_PURGED,
            )
        )
        .scalars()
        .all()
    )
    assert len(events) == 1


def test_early_purge_requires_exact_name_match(db, users):
    visit = build_old_checked_out_visit(db, users["interviewer"], users["security"])
    original_name = visit.candidate_name

    import pytest

    with pytest.raises(RetentionError):
        early_purge(db, visit, users["admin"], "Wrong Name")

    db.refresh(visit)
    assert visit.is_purged is False
    assert visit.candidate_name == original_name

    purged = early_purge(db, visit, users["admin"], original_name)
    assert purged.is_purged is True
