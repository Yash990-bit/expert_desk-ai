"""Authentication and user-management business logic."""

import uuid

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User, UserRole
from app.repositories import user_repository
from app.schemas.auth import LoginRequest, RegisterRequest, TokenResponse
from app.schemas.user import AdminCreateUserRequest, AdminUpdateUserRequest, UserResponse


def register_user(db: Session, payload: RegisterRequest) -> User:
    """Register a new user with the default CLAIMS_PROCESSOR role."""
    existing = user_repository.get_by_email(db, payload.email)
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        full_name=payload.full_name,
        email=payload.email,
        password_hash=hash_password(payload.password),
        role=UserRole.CLAIMS_PROCESSOR,
        is_active=True,
    )
    return user_repository.create(db, user)


def authenticate_user(db: Session, payload: LoginRequest) -> TokenResponse:
    """Verify credentials, enforce active status, and issue a JWT access token."""
    user = user_repository.get_by_email(db, payload.email)
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive.",
        )

    token, expires_in = create_access_token(
        subject=str(user.id),
        role=user.role.value,
    )
    return TokenResponse(
        access_token=token,
        expires_in=expires_in,
        user=UserResponse.model_validate(user),
    )


def create_user_as_admin(db: Session, payload: AdminCreateUserRequest) -> User:
    """Provision a user with an explicit role (restricted to ADMIN)."""
    existing = user_repository.get_by_email(db, payload.email)
    if existing is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists.",
        )

    user = User(
        full_name=payload.full_name,
        email=payload.email,
        password_hash=hash_password(payload.password),
        role=payload.role,
        is_active=payload.is_active,
    )
    return user_repository.create(db, user)


def update_user_as_admin(
    db: Session, user_id: uuid.UUID, payload: AdminUpdateUserRequest
) -> User:
    """Update a user's profile, role, or activation status (restricted to ADMIN)."""
    user = user_repository.get_by_id(db, user_id)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found.",
        )

    if payload.full_name is not None:
        user.full_name = payload.full_name
    if payload.role is not None:
        user.role = payload.role
    if payload.is_active is not None:
        user.is_active = payload.is_active

    return user_repository.save(db, user)
