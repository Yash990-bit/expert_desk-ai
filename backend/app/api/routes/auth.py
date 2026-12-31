"""Authentication API routes."""

from fastapi import APIRouter, Depends, Request, status
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import bearer_scheme, get_current_user
from app.models.user import User
from app.schemas.auth import (
    DemoLoginRequest,
    LoginRequest,
    LogoutResponse,
    RegisterRequest,
    TokenResponse,
)
from app.schemas.user import UserResponse
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new claims processor account",
)
def register(
    payload: RegisterRequest,
    db: Session = Depends(get_db),
) -> UserResponse:
    """Public registration endpoint. Always assigns CLAIMS_PROCESSOR role."""
    user = auth_service.register_user(db, payload)
    return UserResponse.model_validate(user)


@router.post(
    "/login",
    response_model=TokenResponse,
    summary="Authenticate and issue a JWT access token",
)
def login(
    request: Request,
    payload: LoginRequest,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """Authenticate with email and password."""
    client_ip = request.client.host if request.client else "unknown"
    return auth_service.authenticate_user(db, payload, client_ip=client_ip)


@router.post(
    "/demo",
    response_model=TokenResponse,
    summary="One-click demo workspace login for evaluation",
)
def demo_login(
    payload: DemoLoginRequest | None = None,
    db: Session = Depends(get_db),
) -> TokenResponse:
    """Sign in with a provisioned demo Claims Processor or Senior Reviewer account."""
    return auth_service.demo_login(db, payload or DemoLoginRequest())


@router.get(
    "/me",
    response_model=UserResponse,
    summary="Get the currently authenticated user profile",
)
def get_me(current_user: User = Depends(get_current_user)) -> UserResponse:
    """Return profile of the authenticated user."""
    return UserResponse.model_validate(current_user)


@router.post(
    "/logout",
    response_model=LogoutResponse,
    summary="Revoke the current access token and end session",
)
def logout(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> LogoutResponse:
    """Revoke the active JWT access token server-side and end the session."""
    if credentials is not None:
        auth_service.revoke_access_token(db, credentials.credentials, current_user.id)
    return LogoutResponse(
        message="Logged out successfully. Access token has been revoked."
    )
