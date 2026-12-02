"""Database operations for User entities."""

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.user import User, UserRole


def get_by_id(db: Session, user_id: uuid.UUID) -> User | None:
    """Fetch a user by UUID."""
    return db.get(User, user_id)


def get_by_email(db: Session, email: str) -> User | None:
    """Fetch a user by normalized email address."""
    normalized = email.strip().lower()
    stmt = select(User).where(func.lower(User.email) == normalized)
    return db.execute(stmt).scalar_one_or_none()


def list_users(
    db: Session,
    *,
    role: UserRole | None = None,
    active_only: bool = False,
    skip: int = 0,
    limit: int = 100,
) -> list[User]:
    """List users with optional role and active filtering."""
    stmt = select(User).order_by(User.created_at.desc())
    if role is not None:
        stmt = stmt.where(User.role == role)
    if active_only:
        stmt = stmt.where(User.is_active.is_(True))
    stmt = stmt.offset(skip).limit(limit)
    return list(db.execute(stmt).scalars().all())


def create(db: Session, user: User) -> User:
    """Persist a new User record."""
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def save(db: Session, user: User) -> User:
    """Commit updates to an existing User record."""
    db.add(user)
    db.commit()
    db.refresh(user)
    return user
