"""Authentication and user-management business logic."""

import uuid
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.rate_limiter import login_rate_limiter
from app.core.security import (
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)
from app.models.user import RevokedToken, User, UserRole
from app.repositories import user_repository
from app.schemas.auth import DemoLoginRequest, LoginRequest, RegisterRequest, TokenResponse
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


def authenticate_user(
    db: Session,
    payload: LoginRequest,
    client_ip: str | None = None,
) -> TokenResponse:
    """Verify credentials with rate-limiting, enforce active status, and issue a JWT."""
    login_rate_limiter.check_allowed(payload.email, client_ip)

    user = user_repository.get_by_email(db, payload.email)
    if user is None or not verify_password(payload.password, user.password_hash):
        login_rate_limiter.record_failure(payload.email, client_ip)
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password.",
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User account is inactive.",
        )

    login_rate_limiter.reset(payload.email, client_ip)
    token, expires_in = create_access_token(
        subject=str(user.id),
        role=user.role.value,
    )
    return TokenResponse(
        access_token=token,
        expires_in=expires_in,
        user=UserResponse.model_validate(user),
    )


def demo_login(db: Session, payload: DemoLoginRequest) -> TokenResponse:
    """Authenticate as a seeded demo user (CLAIMS_PROCESSOR or SENIOR_REVIEWER)."""
    if payload.role == "SENIOR_REVIEWER":
        demo_email = "demo.reviewer@expertdesk.ai"
        demo_name = "Demo Senior Reviewer"
        demo_role = UserRole.SENIOR_REVIEWER
    else:
        demo_email = "demo.processor@expertdesk.ai"
        demo_name = "Demo Claims Processor"
        demo_role = UserRole.CLAIMS_PROCESSOR

    user = user_repository.get_by_email(db, demo_email)
    if user is None:
        user = User(
            full_name=demo_name,
            email=demo_email,
            password_hash=hash_password("DemoWorkspace@2026!"),
            role=demo_role,
            is_active=True,
        )
        user = user_repository.create(db, user)
    elif not user.is_active:
        user.is_active = True
        user = user_repository.save(db, user)

    token, expires_in = create_access_token(
        subject=str(user.id),
        role=user.role.value,
    )
    return TokenResponse(
        access_token=token,
        expires_in=expires_in,
        user=UserResponse.model_validate(user),
    )


def revoke_access_token(db: Session, token: str, user_id: uuid.UUID) -> None:
    """Persist the token's JTI in revoked_tokens so it cannot be reused after logout."""
    payload = decode_access_token(token)
    jti = payload.get("jti")
    if not jti:
        return
    jti_str = str(jti)
    if db.get(RevokedToken, jti_str) is not None:
        return
    exp_ts = payload.get("exp")
    expires_at = (
        datetime.fromtimestamp(float(exp_ts), tz=timezone.utc)
        if exp_ts is not None
        else datetime.now(timezone.utc)
    )
    db.add(RevokedToken(jti=jti_str, user_id=user_id, expires_at=expires_at))
    db.commit()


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
