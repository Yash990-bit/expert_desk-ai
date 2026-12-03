"""Authenticated Phase 6 LangGraph workflow API routes."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_senior_reviewer
from app.models.user import User
from app.schemas.workflow import (
    WorkflowEventResponse,
    WorkflowReportResponse,
    WorkflowReviewRequest,
    WorkflowReviewResponse,
    WorkflowRunResponse,
)
from app.services import workflow_service

router = APIRouter(prefix="/cases/{case_id}/workflow", tags=["Workflow"])


@router.post(
    "/run",
    response_model=WorkflowRunResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Execute the LangGraph claim-processing workflow for an authorized case",
)
def run_workflow(
    case_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WorkflowRunResponse:
    """Start and execute the stateful LangGraph workflow."""
    run = workflow_service.start_workflow(db, current_user, case_id)
    return WorkflowRunResponse.model_validate(run)


@router.get(
    "",
    response_model=list[WorkflowRunResponse],
    summary="List workflow execution history for an authorized case",
)
def list_workflows(
    case_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[WorkflowRunResponse]:
    """Return workflow history for an authorized case."""
    runs = workflow_service.list_case_workflows(db, current_user, case_id)
    return [WorkflowRunResponse.model_validate(r) for r in runs]


@router.get(
    "/{workflow_id}",
    response_model=WorkflowRunResponse,
    summary="Retrieve details for a specific workflow execution",
)
def get_workflow(
    case_id: uuid.UUID,
    workflow_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WorkflowRunResponse:
    """Return workflow status, verification reference, and review records."""
    run = workflow_service.get_authorized_workflow(db, current_user, case_id, workflow_id)
    return WorkflowRunResponse.model_validate(run)


@router.get(
    "/{workflow_id}/events",
    response_model=list[WorkflowEventResponse],
    summary="Retrieve ordered audit events for a workflow execution",
)
def get_workflow_events(
    case_id: uuid.UUID,
    workflow_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[WorkflowEventResponse]:
    """Return ordered workflow events."""
    run = workflow_service.get_authorized_workflow(db, current_user, case_id, workflow_id)
    return [WorkflowEventResponse.model_validate(ev) for ev in run.events]


@router.get(
    "/{workflow_id}/report",
    response_model=WorkflowReportResponse,
    summary="Retrieve the grounded workflow report",
)
def get_workflow_report(
    case_id: uuid.UUID,
    workflow_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WorkflowReportResponse:
    """Return persisted grounded report for a workflow execution."""
    run = workflow_service.get_authorized_workflow(db, current_user, case_id, workflow_id)
    if run.report is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workflow report not available.",
        )
    return WorkflowReportResponse.model_validate(run.report)


@router.post(
    "/{workflow_id}/review",
    response_model=WorkflowReviewResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Submit an authorized human review for a workflow",
)
def submit_review(
    case_id: uuid.UUID,
    workflow_id: uuid.UUID,
    payload: WorkflowReviewRequest,
    reviewer: User = Depends(require_senior_reviewer),
    db: Session = Depends(get_db),
) -> WorkflowReviewResponse:
    """Record a Senior Reviewer or Admin decision without altering Phase 5 results."""
    review = workflow_service.submit_human_review(
        db, reviewer, case_id, workflow_id, payload
    )
    return WorkflowReviewResponse.model_validate(review)


@router.post(
    "/{workflow_id}/resume",
    response_model=WorkflowRunResponse,
    summary="Resume a workflow after human review",
)
def resume_workflow(
    case_id: uuid.UUID,
    workflow_id: uuid.UUID,
    reviewer: User = Depends(require_senior_reviewer),
    db: Session = Depends(get_db),
) -> WorkflowRunResponse:
    """Complete a reviewed workflow without rerunning verification."""
    run = workflow_service.resume_workflow(db, reviewer, case_id, workflow_id)
    return WorkflowRunResponse.model_validate(run)


@router.post(
    "/{workflow_id}/cancel",
    response_model=WorkflowRunResponse,
    summary="Cancel a pending, blocked, or waiting workflow",
)
def cancel_workflow(
    case_id: uuid.UUID,
    workflow_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> WorkflowRunResponse:
    """Cancel an active non-terminal workflow."""
    run = workflow_service.cancel_workflow(db, current_user, case_id, workflow_id)
    return WorkflowRunResponse.model_validate(run)
