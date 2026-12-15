"""Admin-only user and role management (§3, §3.1, T-2.8-T-2.9)."""

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session as DBSession

import clock
import deps
import security
from models import Role, User
from schemas import SetPasswordRequest, UserCreateRequest, UserOut, UserPatchRequest
from security import WeakPassword

router = APIRouter()

_require_admin = deps.require_role(Role.ADMIN)


@router.get("/api/users", response_model=list[UserOut])
def list_users(
    role: Role | None = Query(default=None),
    active: bool | None = Query(default=None),
    q: str | None = Query(default=None),
    db: DBSession = Depends(deps.db_session),
    _: User = Depends(_require_admin),
) -> list[User]:
    query = select(User)
    if role is not None:
        query = query.where(User.role == role)
    if active is not None:
        query = query.where(User.is_active == active)
    if q:
        needle = f"%{q.strip()}%"
        query = query.where(
            (User.full_name.ilike(needle)) | (User.email.ilike(needle))
        )
    return db.execute(query.order_by(User.full_name)).scalars().all()


@router.post("/api/users", response_model=UserOut)
def create_user(
    body: UserCreateRequest,
    db: DBSession = Depends(deps.db_session),
    _: User = Depends(_require_admin),
) -> User:
    email = body.email.strip().lower()
    try:
        security.validate_password_policy(body.password)
    except WeakPassword as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc

    existing = db.execute(
        select(func.count()).select_from(User).where(User.email == email)
    ).scalar_one()
    if existing:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "An account with this email already exists.")

    user = User(
        full_name=body.full_name.strip(),
        email=email,
        password_hash=security.hash_password(body.password),
        role=body.role,
        is_active=True,
        created_at=clock.now(),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@router.patch("/api/users/{user_id}", response_model=UserOut)
def update_user(
    user_id: int,
    body: UserPatchRequest,
    db: DBSession = Depends(deps.db_session),
    _: User = Depends(_require_admin),
) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found.")

    if body.full_name is not None:
        user.full_name = body.full_name.strip()
    if body.email is not None:
        user.email = body.email.strip().lower()
    if body.role is not None:
        # Forward-only: never rewrites past audit `actor_role` snapshots or
        # reassigns existing registrations (FR-9.4, users §4).
        user.role = body.role

    db.commit()
    db.refresh(user)
    return user


@router.post("/api/users/{user_id}/password", status_code=status.HTTP_204_NO_CONTENT)
def set_password(
    user_id: int,
    body: SetPasswordRequest,
    db: DBSession = Depends(deps.db_session),
    _: User = Depends(_require_admin),
) -> None:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found.")
    try:
        security.validate_password_policy(body.password)
    except WeakPassword as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from exc
    user.password_hash = security.hash_password(body.password)
    db.commit()


@router.post("/api/users/{user_id}/deactivate", response_model=UserOut)
def deactivate_user(
    user_id: int,
    db: DBSession = Depends(deps.db_session),
    admin: User = Depends(_require_admin),
) -> User:
    if user_id == admin.id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "You cannot deactivate your own account.")
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found.")
    user.is_active = False
    db.commit()
    db.refresh(user)
    return user


@router.post("/api/users/{user_id}/activate", response_model=UserOut)
def activate_user(
    user_id: int,
    db: DBSession = Depends(deps.db_session),
    _: User = Depends(_require_admin),
) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "User not found.")
    user.is_active = True
    db.commit()
    db.refresh(user)
    return user
