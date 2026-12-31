"""Case management API routes."""

import uuid
from typing import Literal

from fastapi import APIRouter, Depends, Header, Query, Response, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.case import CaseStatus, ClaimType
from app.models.user import User
from app.repositories import case_repository
from app.schemas.case import (
    CaseCreateRequest,
    CaseDashboardSummary,
    CaseListResponse,
    CaseResponse,
    CaseStatusTransitionRequest,
    CaseUpdateRequest,
)
from app.services import case_service

router = APIRouter(prefix="/cases", tags=["Cases"])


@router.get(
    "/dashboard",
    response_model=CaseDashboardSummary,
    summary="Get dashboard metrics for accessible cases",
)
def get_dashboard(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CaseDashboardSummary:
    """Return total accessible cases, counts by status, and recent cases."""
    total, by_status, recent = case_repository.get_dashboard_summary(db, current_user)
    return CaseDashboardSummary(
        total_cases=total,
        by_status=by_status,
        recent_cases=[CaseResponse.model_validate(c) for c in recent],
    )


@router.post(
    "",
    response_model=CaseResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new insurance claim case",
)
def create_case(
    payload: CaseCreateRequest,
    response: Response,
    idempotency_key: str | None = Header(default=None, alias="Idempotency-Key"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CaseResponse:
    """Create a new claim case assigned to the authenticated creator."""
    case = case_service.create_case(
        db, current_user, payload, idempotency_key=idempotency_key
    )
    response.headers["ETag"] = f'"{case.version}"'
    return CaseResponse.model_validate(case)


@router.get(
    "",
    response_model=CaseListResponse,
    summary="List accessible claim cases with filtering and pagination",
)
def list_cases(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    cursor: str | None = Query(default=None, max_length=256),
    search: str | None = Query(default=None, max_length=100),
    status_filter: CaseStatus | None = Query(default=None, alias="status"),
    claim_type: ClaimType | None = Query(default=None),
    sort_order: Literal["asc", "desc"] = Query(default="desc"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CaseListResponse:
    """List cases authorized for the current user."""
    items, total, total_pages, next_cursor, has_more = case_repository.list_cases(
        db,
        user=current_user,
        search=search,
        status_filter=status_filter,
        claim_type=claim_type,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
        cursor=cursor,
    )
    return CaseListResponse(
        items=[CaseResponse.model_validate(c) for c in items],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
        next_cursor=next_cursor,
        has_more=has_more,
    )


@router.get(
    "/{case_id}",
    response_model=CaseResponse,
    summary="Retrieve details for a specific claim case",
)
def get_case(
    case_id: uuid.UUID,
    response: Response,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CaseResponse:
    """Return case details if authorized; 404 otherwise."""
    case = case_service.get_authorized_case(db, current_user, case_id)
    response.headers["ETag"] = f'"{case.version}"'
    return CaseResponse.model_validate(case)


@router.patch(
    "/{case_id}",
    response_model=CaseResponse,
    summary="Update permitted fields on a claim case",
)
def update_case(
    case_id: uuid.UUID,
    payload: CaseUpdateRequest,
    response: Response,
    if_match: str | None = Header(default=None, alias="If-Match"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CaseResponse:
    """Update case metadata if authorized."""
    case = case_service.update_case(
        db, current_user, case_id, payload, if_match=if_match
    )
    response.headers["ETag"] = f'"{case.version}"'
    return CaseResponse.model_validate(case)


@router.patch(
    "/{case_id}/status",
    response_model=CaseResponse,
    summary="Transition case status using the controlled state machine",
)
def transition_case_status(
    case_id: uuid.UUID,
    payload: CaseStatusTransitionRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> CaseResponse:
    """Validate and apply a status transition."""
    case = case_service.transition_case_status(
        db, current_user, case_id, payload.target_status
    )
    return CaseResponse.model_validate(case)


@router.delete(
    "/{case_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Soft-delete a claim case (Admin only)",
)
def delete_case(
    case_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    """Soft-delete a case. Restricted to administrators."""
    case_service.soft_delete_case(db, current_user, case_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
