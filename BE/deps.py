"""Shared FastAPI dependencies: who is signed in, what they may do, what they may see.

Role and ownership are enforced here, server-side, on every request (NFR-3.2).
`load_visit_for_user` answers an out-of-scope visit with 404, never 403 — a
403 would confirm the record exists to someone not entitled to know that
(NFR-3.3, AC-10).
"""

from collections.abc import Generator

from fastapi import Cookie, Depends, HTTPException, status
from sqlalchemy.orm import Session as DBSession

import security
from db import get_session
from models import Role, User, Visit

SESSION_COOKIE_NAME = "session"


def db_session() -> Generator[DBSession, None, None]:
    yield from get_session()


def current_user(
    session: str | None = Cookie(default=None, alias=SESSION_COOKIE_NAME),
    db: DBSession = Depends(db_session),
) -> User:
    if session is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not signed in.")
    user = security.resolve_session(db, session)
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Session expired. Sign in again.")
    return user


def optional_current_user(
    session: str | None = Cookie(default=None, alias=SESSION_COOKIE_NAME),
    db: DBSession = Depends(db_session),
) -> User | None:
    if session is None:
        return None
    return security.resolve_session(db, session)


def require_role(*roles: Role):
    def _check(user: User = Depends(current_user)) -> User:
        if Role(user.role) not in roles:
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Not permitted.")
        return user

    return _check


def load_visit_for_user(visit_id: int, db: DBSession, user: User) -> Visit:
    """Fetch a visit, scoped to what `user` may see.

    Interviewers see only their own; Security and Admin see all (FR-1.4,
    FR-9.1). An interviewer requesting another's visit gets 404, matching
    every other route (AC-10).
    """
    visit = db.get(Visit, visit_id)
    if visit is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Visit not found.")
    if Role(user.role) == Role.INTERVIEWER and visit.interviewer_id != user.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Visit not found.")
    return visit
