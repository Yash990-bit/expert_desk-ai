"""Case management business logic and ownership authorization."""

import uuid
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.case import Case, CaseStatus
from app.models.document import Document, DocumentProcessingStatus
from app.models.user import User, UserRole
from app.models.workflow import HumanReviewOutcome, WorkflowReview, WorkflowRun
from app.repositories import case_repository, user_repository
from app.schemas.case import CaseCreateRequest, CaseUpdateRequest
from app.services.case_status_service import validate_status_transition


def can_access_case(user: User, case: Case) -> bool:
    """Determine whether the given user is authorized to view the case."""
    if user.role == UserRole.ADMIN:
        return True
    if user.role == UserRole.SENIOR_REVIEWER:
        return (
            case.assigned_to == user.id
            or case.created_by == user.id
            or case.status in (CaseStatus.NEEDS_REVIEW, CaseStatus.ESCALATED)
        )
    return case.created_by == user.id or case.assigned_to == user.id


def can_modify_case(user: User, case: Case) -> bool:
    """Determine whether the given user is authorized to modify case metadata."""
    if user.role == UserRole.ADMIN:
        return True
    if user.role == UserRole.SENIOR_REVIEWER:
        return case.assigned_to == user.id or case.created_by == user.id
    return case.created_by == user.id


def create_case(
    db: Session,
    user: User,
    payload: CaseCreateRequest,
    idempotency_key: str | None = None,
) -> Case:
    """Create a new claim case owned by the authenticated user with duplicate protection."""
    clean_key = idempotency_key.strip() if idempotency_key else None
    if clean_key:
        existing_by_key = db.execute(
            select(Case).where(
                Case.created_by == user.id,
                Case.idempotency_key == clean_key,
                Case.is_deleted.is_(False),
            )
        ).scalar_one_or_none()
        if existing_by_key is not None:
            return existing_by_key

    recent_cutoff = datetime.now(timezone.utc) - timedelta(seconds=60)
    recent_duplicate = db.execute(
        select(Case).where(
            Case.created_by == user.id,
            Case.title == payload.title,
            Case.vehicle_registration_number == payload.vehicle_registration_number,
            Case.claimant_name == payload.claimant_name,
            Case.accident_date == payload.accident_date,
            Case.is_deleted.is_(False),
            Case.created_at >= recent_cutoff,
        )
    ).scalar_one_or_none()
    if recent_duplicate is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Duplicate case submission detected. Please open the existing case or wait before retrying.",
        )

    case_number = case_repository.generate_unique_case_number(db)
    case = Case(
        case_number=case_number,
        title=payload.title,
        description=payload.description,
        claim_type=payload.claim_type,
        vehicle_registration_number=payload.vehicle_registration_number,
        claimant_name=payload.claimant_name,
        accident_date=payload.accident_date,
        status=CaseStatus.CREATED,
        created_by=user.id,
        idempotency_key=clean_key,
    )
    return case_repository.create(db, case)


def get_authorized_case(db: Session, user: User, case_id: uuid.UUID) -> Case:
    """Fetch a case and verify access; returns 404 to prevent resource enumeration."""
    case = case_repository.get_by_id(db, case_id)
    if case is None or not can_access_case(user, case):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Case not found.",
        )
    return case


def _parse_if_match_version(if_match: str | None) -> int | None:
    if not if_match:
        return None
    cleaned = if_match.strip().strip('"').strip("'")
    if cleaned.startswith("W/"):
        cleaned = cleaned[2:].strip().strip('"')
    if not cleaned.isdigit():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid If-Match version header.",
        )
    return int(cleaned)


def update_case(
    db: Session,
    user: User,
    case_id: uuid.UUID,
    payload: CaseUpdateRequest,
    if_match: str | None = None,
) -> Case:
    """Update permitted case fields with optimistic-locking version check."""
    case = get_authorized_case(db, user, case_id)
    if not can_modify_case(user, case):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to update this case.",
        )

    expected_version = payload.version if payload.version is not None else _parse_if_match_version(if_match)
    if expected_version is not None and expected_version != case.version:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Case was modified by another user. Please refresh and retry.",
        )

    update_data = payload.model_dump(exclude_unset=True)
    update_data.pop("version", None)

    if "assigned_to" in update_data:
        if user.role not in (UserRole.ADMIN, UserRole.SENIOR_REVIEWER):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only administrators or senior reviewers can assign cases.",
            )
        assignee_id = update_data["assigned_to"]
        if assignee_id is not None:
            assignee = user_repository.get_by_id(db, assignee_id)
            if assignee is None or not assignee.is_active:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Assigned user does not exist or is inactive.",
                )
        case.assigned_to = assignee_id

    for field in (
        "title",
        "description",
        "vehicle_registration_number",
        "claimant_name",
        "accident_date",
    ):
        if field in update_data:
            setattr(case, field, update_data[field])

    case.version += 1
    return case_repository.save(db, case)


def transition_case_status(
    db: Session,
    user: User,
    case_id: uuid.UUID,
    target_status: CaseStatus,
) -> Case:
    """Transition a case to target_status using the controlled state machine."""
    case = get_authorized_case(db, user, case_id)
    if not can_modify_case(user, case):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to change this case's status.",
        )

    validate_status_transition(case.status, target_status)

    if target_status == CaseStatus.COMPLETED:
        if user.role not in (UserRole.SENIOR_REVIEWER, UserRole.ADMIN):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only senior reviewers or administrators can mark a case as COMPLETED.",
            )
        has_completed_doc = (
            db.query(Document.id)
            .filter(
                Document.case_id == case.id,
                Document.processing_status == DocumentProcessingStatus.COMPLETED,
            )
            .first()
            is not None
        )
        if not has_completed_doc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot mark case as COMPLETED without at least one completed document.",
            )
        has_completed_review = (
            db.query(WorkflowReview.id)
            .join(WorkflowRun, WorkflowReview.workflow_run_id == WorkflowRun.id)
            .filter(
                WorkflowRun.case_id == case.id,
                WorkflowReview.review_status == HumanReviewOutcome.REVIEW_COMPLETED,
            )
            .first()
            is not None
        )
        if not has_completed_review:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot mark case as COMPLETED without a completed human review.",
            )

    case.status = target_status
    case.version += 1
    return case_repository.save(db, case)


def soft_delete_case(db: Session, user: User, case_id: uuid.UUID) -> None:
    """Soft-delete a case. Restricted strictly to administrators."""
    if user.role != UserRole.ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only administrators can delete cases.",
        )

    case = case_repository.get_by_id(db, case_id)
    if case is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Case not found.",
        )

    case.is_deleted = True
    case_repository.save(db, case)
