"""Sign-in, sign-out, and the session identity check (§3.1, T-2.4-T-2.5)."""

from fastapi import APIRouter, Cookie, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session as DBSession

import deps
import security
from models import User
from schemas import CurrentUserOut, SignInRequest

router = APIRouter()

_GENERIC_FAILURE = "Incorrect email or password."


@router.post("/api/auth/sign-in", response_model=CurrentUserOut)
def sign_in(
    body: SignInRequest,
    response: Response,
    db: DBSession = Depends(deps.db_session),
) -> CurrentUserOut:
    email = body.email.strip().lower()

    if security.is_throttled(db, email):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, _GENERIC_FAILURE)

    user = db.execute(select(User).where(User.email == email)).scalar_one_or_none()

    if (
        user is None
        or not user.is_active
        or not security.verify_password(user.password_hash, body.password)
    ):
        security.record_login_failure(db, email)
        db.commit()
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, _GENERIC_FAILURE)

    security.clear_login_failures(db, email)
    token = security.create_session(db, user)
    db.commit()

    response.set_cookie(
        deps.SESSION_COOKIE_NAME,
        token,
        httponly=True,
        samesite="strict",
        secure=False,
        path="/",
    )
    return CurrentUserOut(id=user.id, full_name=user.full_name, email=user.email, role=user.role)


@router.post("/api/auth/sign-out", status_code=status.HTTP_204_NO_CONTENT)
def sign_out(
    response: Response,
    session: str | None = Cookie(default=None, alias=deps.SESSION_COOKIE_NAME),
    db: DBSession = Depends(deps.db_session),
) -> None:
    if session is not None:
        security.invalidate_session(db, session)
        db.commit()
    response.delete_cookie(deps.SESSION_COOKIE_NAME, path="/")


@router.get("/api/auth/me", response_model=CurrentUserOut)
def me(user: User = Depends(deps.current_user)) -> CurrentUserOut:
    return CurrentUserOut(id=user.id, full_name=user.full_name, email=user.email, role=user.role)
