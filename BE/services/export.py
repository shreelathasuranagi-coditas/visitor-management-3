"""CSV export (FR-9.5, B10, T-10.7-T-10.10).

Exactly the 14 columns of `specifications/export/spec.md` §5.1. No
photographs, no photo reference, no ID proof digits, no candidate mobile or
email. Purged visits are included with identifying columns blank — a blank
name is a purge, not an error (FR-10.2).
"""

import csv
import io
import json
from datetime import date as date_type

from sqlalchemy.orm import Session as DBSession

import clock
from models import ExportLog, User, Visit
from services.visit_log import query_visits

COLUMNS = [
    "Visit ID",
    "Candidate name",
    "Interview date",
    "Scheduled start time",
    "Expected end time",
    "Effective end time",
    "Interview location",
    "Position applied for",
    "Interviewer name",
    "Actual check-in time",
    "Actual check-out time",
    "Extensions used",
    "Final state",
    "Total time on premises",
]


def _local(value) -> str:
    if value is None:
        return ""
    return clock.to_site_local(value).strftime("%Y-%m-%d %H:%M")


def _time_on_premises(check_in, check_out) -> str:
    if check_in is None or check_out is None:
        return ""
    minutes = round((check_out - check_in).total_seconds() / 60)
    hours, mins = divmod(max(minutes, 0), 60)
    return f"{hours}h {mins:02d}m" if hours else f"{mins}m"


def _row(visit: Visit) -> list[str]:
    return [
        str(visit.id),
        visit.candidate_name or "",
        visit.interview_date.isoformat(),
        _local(visit.scheduled_start_time),
        _local(visit.expected_end_time),
        _local(visit.effective_end_time),
        visit.interview_location,
        visit.position_applied_for or "",
        visit.interviewer.full_name if visit.interviewer else "",
        _local(visit.actual_check_in_time),
        _local(visit.actual_check_out_time),
        str(visit.extensions_used),
        visit.state,
        _time_on_premises(visit.actual_check_in_time, visit.actual_check_out_time),
    ]


def build_csv(
    db: DBSession,
    actor: User,
    *,
    date_from: date_type | None,
    date_to: date_type | None,
    states: list[str] | None,
    interviewer_id: int | None,
    q: str | None,
) -> str:
    visits, _total = query_visits(
        db,
        actor,
        date_from=date_from,
        date_to=date_to,
        states=states,
        interviewer_id=interviewer_id,
        q=q,
        page=1,
        page_size=1_000_000,
    )

    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(COLUMNS)
    for visit in visits:
        writer.writerow(_row(visit))

    filters = {
        "from": date_from.isoformat() if date_from else None,
        "to": date_to.isoformat() if date_to else None,
        "state": states,
        "interviewer_id": interviewer_id,
        "q": q,
    }
    db.add(
        ExportLog(
            actor_id=actor.id,
            exported_at=clock.now(),
            filters_json=json.dumps(filters),
            row_count=len(visits),
        )
    )
    db.commit()

    return buffer.getvalue()
