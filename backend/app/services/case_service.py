"""Case management business logic and ownership authorization."""

import uuid

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.case import Case, CaseStatus
from app.models.user import User, UserRole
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


def create_case(db: Session, user: User, payload: CaseCreateRequest) -> Case:
    """Create a new claim case owned by the authenticated user."""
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


def update_case(
    db: Session,
    user: User,
    case_id: uuid.UUID,
    payload: CaseUpdateRequest,
) -> Case:
    """Update permitted case fields after verifying ownership and role permissions."""
    case = get_authorized_case(db, user, case_id)
    if not can_modify_case(user, case):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to update this case.",
        )

    update_data = payload.model_dump(exclude_unset=True)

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
    case.status = target_status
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
