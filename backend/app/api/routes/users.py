"""Administrator user-management API routes."""

import uuid

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import require_admin, require_senior_reviewer
from app.models.user import User, UserRole
from app.repositories import user_repository
from app.schemas.user import (
    AdminCreateUserRequest,
    AdminUpdateUserRequest,
    UserResponse,
)
from app.services import auth_service

router = APIRouter(prefix="/users", tags=["Users"])


@router.get(
    "",
    response_model=list[UserResponse],
    summary="List users (Admin only)",
)
def list_users(
    role: UserRole | None = Query(default=None),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=50, ge=1, le=200),
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> list[UserResponse]:
    """List user accounts. Restricted to administrators."""
    users = user_repository.list_users(db, role=role, skip=skip, limit=limit)
    return [UserResponse.model_validate(u) for u in users]


@router.get(
    "/assignable",
    response_model=list[UserResponse],
    summary="List active users eligible for case assignment",
)
def list_assignable_users(
    _: User = Depends(require_senior_reviewer),
    db: Session = Depends(get_db),
) -> list[UserResponse]:
    """List active users for case assignment (Admin and Senior Reviewer)."""
    users = user_repository.list_users(db, active_only=True, limit=200)
    return [UserResponse.model_validate(u) for u in users]


@router.post(
    "",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a user with an explicit role (Admin only)",
)
def create_user(
    payload: AdminCreateUserRequest,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> UserResponse:
    """Provision a user account with any role. Restricted to administrators."""
    user = auth_service.create_user_as_admin(db, payload)
    return UserResponse.model_validate(user)


@router.patch(
    "/{user_id}",
    response_model=UserResponse,
    summary="Update a user's role or active status (Admin only)",
)
def update_user(
    user_id: uuid.UUID,
    payload: AdminUpdateUserRequest,
    _: User = Depends(require_admin),
    db: Session = Depends(get_db),
) -> UserResponse:
    """Update a user's role, full name, or active status."""
    user = auth_service.update_user_as_admin(db, user_id, payload)
    return UserResponse.model_validate(user)
