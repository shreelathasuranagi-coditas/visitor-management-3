"""Idempotent first-run setup (D-15, O-6, T-1.7).

Creates the schema, installs the append-only audit triggers, and ensures one
Admin account exists — plus two optional demo accounts (an Interviewer and a
Security user) so the app is immediately walkable. Safe to run more than
once: existing accounts (matched by email) are left untouched.
"""

import models  # noqa: F401  (registers tables on Base)
from db import Base, engine, SessionLocal, install_append_only_triggers
import clock
import security
from models import Role, User

DEMO_PASSWORD = "ChangeMe123!"

ACCOUNTS = [
    ("admin@gatehouse.local", "System Admin", Role.ADMIN),
    ("interviewer@gatehouse.local", "Dana Interviewer", Role.INTERVIEWER),
    ("security@gatehouse.local", "Sam Security", Role.SECURITY),
]


def main() -> None:
    Base.metadata.create_all(engine)
    with engine.begin() as conn:
        install_append_only_triggers(conn)

    created: list[str] = []
    existing: list[str] = []

    with SessionLocal() as db:
        for email, full_name, role in ACCOUNTS:
            if db.query(User).filter(User.email == email).first() is not None:
                existing.append(email)
                continue
            db.add(
                User(
                    full_name=full_name,
                    email=email,
                    password_hash=security.hash_password(DEMO_PASSWORD),
                    role=role,
                    is_active=True,
                    created_at=clock.now(),
                )
            )
            created.append(email)
        db.commit()

    print("Seed complete.")
    if created:
        print(f"  Created: {', '.join(created)} (password: {DEMO_PASSWORD})")
    if existing:
        print(f"  Already present, left unchanged: {', '.join(existing)}")
    print("  Change the Admin password after first sign-in.")


if __name__ == "__main__":
    main()
