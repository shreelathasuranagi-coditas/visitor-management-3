"""Sign-in/out, identical failure messaging, throttling, and per-role session timeout (T-14.3)."""

from datetime import timedelta

import clock
import config
from models import Session as SessionModel, User
from tests.conftest import TEST_PASSWORD, login


def test_all_three_roles_sign_in_and_out(client, users):
    for key in ("admin", "interviewer", "security"):
        me = login(client, users[key].email)
        assert me["role"] == users[key].role
        r = client.get("/api/auth/me")
        assert r.status_code == 200
        r = client.post("/api/auth/sign-out")
        assert r.status_code == 204
        r = client.get("/api/auth/me")
        assert r.status_code == 401


def test_me_with_no_cookie_is_401(client):
    r = client.get("/api/auth/me")
    assert r.status_code == 401
    assert r.json()["detail"] == "Not signed in."


def test_wrong_password_unknown_email_and_inactive_account_all_look_identical(client, users, db):
    email = users["interviewer"].email

    r_wrong_pw = client.post("/api/auth/sign-in", json={"email": email, "password": "NotTheRightOne1!"})
    r_unknown = client.post("/api/auth/sign-in", json={"email": "nobody@test.local", "password": TEST_PASSWORD})

    # Deactivate the security account, then try signing in as them.
    sec = users["security"]
    row = db.get(User, sec.id)
    row.is_active = False
    db.commit()
    r_inactive = client.post("/api/auth/sign-in", json={"email": sec.email, "password": TEST_PASSWORD})

    for r in (r_wrong_pw, r_unknown, r_inactive):
        assert r.status_code == 401
        assert r.json()["detail"] == "Incorrect email or password."


def test_throttling_blocks_even_the_correct_password_after_enough_failures(client, users):
    email = users["interviewer"].email
    for _ in range(config.LOGIN_MAX_FAILURES):
        r = client.post("/api/auth/sign-in", json={"email": email, "password": "wrong-one!"})
        assert r.status_code == 401

    # Now even the right password is refused — the account is throttled, not just that password.
    r = client.post("/api/auth/sign-in", json={"email": email, "password": TEST_PASSWORD})
    assert r.status_code == 401
    assert r.json()["detail"] == "Incorrect email or password."


def _backdate_session(client, db, user, minutes_ago: float) -> None:
    token = client.cookies.get("session")
    assert token, "client has no session cookie — did you call login() first?"
    row = db.get(SessionModel, token)
    row.last_activity_at = clock.now() - timedelta(minutes=minutes_ago)
    db.commit()


def test_office_session_expires_after_its_timeout(client, users, db):
    login(client, users["interviewer"].email)
    _backdate_session(client, db, users["interviewer"], config.OFFICE_SESSION_TIMEOUT_MINUTES + 1)
    r = client.get("/api/auth/me")
    assert r.status_code == 401


def test_office_session_survives_right_up_to_its_timeout(client, users, db):
    login(client, users["admin"].email)
    _backdate_session(client, db, users["admin"], config.OFFICE_SESSION_TIMEOUT_MINUTES - 1)
    r = client.get("/api/auth/me")
    assert r.status_code == 200


def test_gate_session_survives_eleven_hours_but_not_thirteen(client, users, db):
    login(client, users["security"].email)
    _backdate_session(client, db, users["security"], 11 * 60)
    r = client.get("/api/auth/me")
    assert r.status_code == 200

    _backdate_session(client, db, users["security"], 13 * 60)
    r = client.get("/api/auth/me")
    assert r.status_code == 401
