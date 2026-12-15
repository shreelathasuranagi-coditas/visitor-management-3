"""Password hashing, server-side sessions, and failed-login throttling (§3.1, T-2.1-T-2.3)."""

import re
import secrets
from datetime import timedelta

from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from sqlalchemy import delete, select
from sqlalchemy.orm import Session as DBSession

import clock
import config
from models import LoginFailure, Role, Session as SessionModel, User

_hasher = PasswordHasher()


class WeakPassword(Exception):
    pass


def validate_password_policy(password: str) -> None:
    if len(password) < config.PASSWORD_MIN_LENGTH:
        raise WeakPassword(f"Password must be at least {config.PASSWORD_MIN_LENGTH} characters.")
    if not re.search(r"[A-Z]", password):
        raise WeakPassword("Password must include an uppercase letter.")
    if not re.search(r"[a-z]", password):
        raise WeakPassword("Password must include a lowercase letter.")
    if not re.search(r"\d", password):
        raise WeakPassword("Password must include a number.")
    if not re.search(r"[^A-Za-z0-9]", password):
        raise WeakPassword("Password must include a symbol.")


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except VerifyMismatchError:
        return False
    except Exception:
        return False


# --------------------------------------------------------------- sessions ---

def _session_timeout_minutes(role: Role) -> int:
    return (
        config.GATE_SESSION_TIMEOUT_MINUTES
        if role == Role.SECURITY
        else config.OFFICE_SESSION_TIMEOUT_MINUTES
    )


def create_session(db: DBSession, user: User) -> str:
    token = secrets.token_urlsafe(32)
    now = clock.now()
    db.add(SessionModel(token=token, user_id=user.id, created_at=now, last_activity_at=now))
    db.flush()
    return token


def touch_session(db: DBSession, session: SessionModel) -> None:
    session.last_activity_at = clock.now()
    db.flush()


def resolve_session(db: DBSession, token: str) -> User | None:
    """Return the signed-in user for a session token, or None if absent/expired.

    An expired session is deleted so it cannot be reused.
    """
    session = db.get(SessionModel, token)
    if session is None:
        return None
    user = db.get(User, session.user_id)
    if user is None or not user.is_active:
        db.delete(session)
        db.flush()
        return None

    timeout = timedelta(minutes=_session_timeout_minutes(Role(user.role)))
    if clock.now() - session.last_activity_at > timeout:
        db.delete(session)
        db.flush()
        return None

    touch_session(db, session)
    return user


def invalidate_session(db: DBSession, token: str) -> None:
    db.execute(delete(SessionModel).where(SessionModel.token == token))
    db.flush()


# -------------------------------------------------------- login throttling ---

def record_login_failure(db: DBSession, email: str) -> None:
    db.add(LoginFailure(email=email.lower(), attempted_at=clock.now()))
    db.flush()


def is_throttled(db: DBSession, email: str) -> bool:
    window_start = clock.now() - timedelta(minutes=config.LOGIN_THROTTLE_WINDOW_MINUTES)
    count = db.execute(
        select(LoginFailure)
        .where(LoginFailure.email == email.lower())
        .where(LoginFailure.attempted_at >= window_start)
    ).scalars().all()
    return len(count) >= config.LOGIN_MAX_FAILURES


def clear_login_failures(db: DBSession, email: str) -> None:
    db.execute(delete(LoginFailure).where(LoginFailure.email == email.lower()))
    db.flush()
