"""CSV export: AC-12 — 14 columns, no sensitive data, purged rows present-but-blank (T-14.13)."""

import csv
import io
from datetime import datetime, timedelta, timezone

import clock
from jobs.scheduler import run_purge_sweep
from services.export import COLUMNS
from tests.conftest import jpeg_bytes, login

NOW = datetime(2027, 6, 1, 4, 0, 0, tzinfo=timezone.utc)


def _register(client, name="Export Candidate", mobile="9876500099", offset_minutes=5, duration=15):
    target = NOW + timedelta(minutes=offset_minutes)
    local = clock.to_site_local(target)
    r = client.post(
        "/api/visits",
        json={
            "candidate_name": name,
            "candidate_mobile": mobile,
            "candidate_email": "export@example.com",
            "id_proof_type": "Aadhaar",
            "id_proof_last4": "8888",
            "position_applied_for": "Exported Role",
            "interview_date": local.date().isoformat(),
            "scheduled_start_time": f"{local.hour:02d}:{local.minute:02d}",
            "expected_duration_minutes": duration,
            "interview_location": "Room 6",
        },
    )
    assert r.status_code == 200, r.text
    return r.json()


def test_export_with_no_visits_is_header_only(client, users):
    login(client, users["admin"].email)
    r = client.get("/api/export/visits.csv")
    assert r.status_code == 200
    assert r.headers["content-type"].startswith("text/csv")
    rows = list(csv.reader(io.StringIO(r.text)))
    assert rows == [COLUMNS]


def test_export_has_exactly_fourteen_columns_and_no_sensitive_data(client, users):
    clock.freeze(NOW)
    login(client, users["interviewer"].email)
    visit = _register(client)
    visit_id = visit["id"]
    client.post("/api/auth/sign-out")

    login(client, users["security"].email)
    r = client.post(
        f"/api/visits/{visit_id}/check-in",
        files={"photo": ("c.jpg", jpeg_bytes(), "image/jpeg")},
        data={"consent_shown": "true"},
    )
    assert r.status_code == 200
    photo_ref = r.json()["photo_ref"]
    r = client.post(f"/api/visits/{visit_id}/check-out", json={"confirm": True})
    assert r.status_code == 200
    client.post("/api/auth/sign-out")

    login(client, users["admin"].email)
    r = client.get("/api/export/visits.csv")
    assert r.status_code == 200
    rows = list(csv.reader(io.StringIO(r.text)))
    assert rows[0] == COLUMNS
    assert len(COLUMNS) == 14
    assert len(rows[1]) == 14

    body_text = r.text
    assert "9876500099" not in body_text  # candidate mobile
    assert "export@example.com" not in body_text  # candidate email
    assert "8888" not in body_text  # ID last-4 digits
    assert photo_ref not in body_text


def test_export_is_admin_only(client, users):
    clock.freeze(NOW)
    login(client, users["interviewer"].email)
    r = client.get("/api/export/visits.csv")
    assert r.status_code == 403
    client.post("/api/auth/sign-out")

    login(client, users["security"].email)
    r = client.get("/api/export/visits.csv")
    assert r.status_code == 403


def test_purged_visit_appears_blank_but_present(client, users, db):
    clock.freeze(NOW)
    login(client, users["interviewer"].email)
    visit = _register(client, name="Old Candidate")
    visit_id = visit["id"]
    client.post("/api/auth/sign-out")

    # Backdate it past the 90-day retention boundary and purge.
    from models import Visit

    row = db.get(Visit, visit_id)
    row.interview_date = row.interview_date - timedelta(days=100)
    db.commit()

    clock.advance(timedelta(days=101))
    run_purge_sweep()

    login(client, users["admin"].email)
    old_date = (NOW.date() - timedelta(days=100)).isoformat()
    r = client.get(
        "/api/export/visits.csv",
        params={"from": old_date, "to": old_date},
    )
    assert r.status_code == 200
    rows = list(csv.reader(io.StringIO(r.text)))
    assert len(rows) == 2  # header + the one purged row
    data_row = dict(zip(COLUMNS, rows[1]))
    assert data_row["Visit ID"] == str(visit_id)
    assert data_row["Candidate name"] == ""
    assert data_row["Position applied for"] == ""


def test_filters_narrow_the_exported_rows(client, users):
    clock.freeze(NOW)
    login(client, users["interviewer"].email)
    v1 = _register(client, name="Filter One", mobile="9876500001")["id"]
    client.post("/api/auth/sign-out")

    login(client, users["interviewer2"].email)
    v2 = _register(client, name="Filter Two", mobile="9876500002")["id"]
    client.post("/api/auth/sign-out")

    login(client, users["admin"].email)
    r = client.get(
        "/api/export/visits.csv", params={"interviewer_id": users["interviewer"].id}
    )
    rows = list(csv.reader(io.StringIO(r.text)))
    ids = [row[0] for row in rows[1:]]
    assert str(v1) in ids
    assert str(v2) not in ids

    r = client.get("/api/export/visits.csv", params={"q": "Filter Two"})
    rows = list(csv.reader(io.StringIO(r.text)))
    ids = [row[0] for row in rows[1:]]
    assert ids == [str(v2)]
