"""Controlled case status transition state machine."""

from fastapi import HTTPException, status

from app.models.case import CaseStatus

ALLOWED_TRANSITIONS: dict[CaseStatus, set[CaseStatus]] = {
    CaseStatus.CREATED: {CaseStatus.DOCUMENTS_PENDING},
    CaseStatus.DOCUMENTS_PENDING: {CaseStatus.PROCESSING},
    CaseStatus.PROCESSING: {CaseStatus.ANALYSIS_COMPLETED},
    CaseStatus.ANALYSIS_COMPLETED: {CaseStatus.NEEDS_REVIEW},
    CaseStatus.NEEDS_REVIEW: {CaseStatus.ESCALATED, CaseStatus.COMPLETED},
    CaseStatus.ESCALATED: {CaseStatus.NEEDS_REVIEW, CaseStatus.COMPLETED},
    CaseStatus.COMPLETED: set(),
}


def get_allowed_next_statuses(current_status: CaseStatus) -> list[CaseStatus]:
    """Return sorted list of valid next statuses from current_status."""
    return sorted(ALLOWED_TRANSITIONS.get(current_status, set()), key=lambda s: s.value)


def validate_status_transition(
    current_status: CaseStatus, target_status: CaseStatus
) -> None:
    """Validate that transitioning from current_status to target_status is permitted."""
    if current_status == target_status:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Case is already in status '{current_status.value}'.",
        )

    allowed = ALLOWED_TRANSITIONS.get(current_status, set())
    if target_status not in allowed:
        allowed_str = ", ".join(s.value for s in get_allowed_next_statuses(current_status))
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Invalid status transition from '{current_status.value}' "
                f"to '{target_status.value}'. "
                f"Allowed transitions: {allowed_str or 'none (terminal status)'}."
            ),
        )
