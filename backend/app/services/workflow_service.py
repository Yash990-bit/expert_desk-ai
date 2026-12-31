"""Service layer coordinating LangGraph execution, PostgreSQL persistence, review, and resume."""

import logging
import uuid
from datetime import datetime, timedelta, timezone

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from app.models.user import User, UserRole
from app.models.workflow import (
    WorkflowEvent,
    WorkflowReview,
    WorkflowRun,
    WorkflowStatus,
)
from app.schemas.workflow import WorkflowReviewRequest
from app.services import case_service
from app.workflows.graph import WORKFLOW_VERSION, get_compiled_workflow
from app.workflows.state import WorkflowState

logger = logging.getLogger(__name__)


def start_workflow(
    db: Session,
    user: User,
    case_id: uuid.UUID,
) -> WorkflowRun:
    """Create and execute a LangGraph workflow for an authorized case."""
    claim_case = case_service.get_authorized_case(db, user, case_id)

    active_run = db.execute(
        select(WorkflowRun).where(
            WorkflowRun.case_id == claim_case.id,
            WorkflowRun.status.in_([WorkflowStatus.PENDING, WorkflowStatus.RUNNING]),
        )
    ).scalar_one_or_none()
    if active_run is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A workflow run is already in progress for this case.",
        )

    recent_cutoff = datetime.now(timezone.utc) - timedelta(seconds=10)
    recent_run = db.execute(
        select(WorkflowRun).where(
            WorkflowRun.case_id == claim_case.id,
            WorkflowRun.initiated_by == user.id,
            WorkflowRun.status.notin_([WorkflowStatus.CANCELLED, WorkflowStatus.FAILED]),
            WorkflowRun.created_at >= recent_cutoff,
        )
    ).scalar_one_or_none()
    if recent_run is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A workflow run was just submitted for this case. Please wait or review the existing run.",
        )

    run = WorkflowRun(
        case_id=claim_case.id,
        initiated_by=user.id,
        workflow_type="MOTOR_CLAIM_ORCHESTRATION",
        workflow_version=WORKFLOW_VERSION,
        status=WorkflowStatus.RUNNING,
        current_node="START",
        started_at=datetime.now(timezone.utc),
    )
    db.add(run)
    db.commit()
    db.refresh(run)

    initial_state: WorkflowState = {
        "workflow_id": str(run.id),
        "case_id": str(claim_case.id),
        "initiated_by": str(user.id),
        "workflow_version": WORKFLOW_VERSION,
        "execution_status": WorkflowStatus.RUNNING.value,
        "current_node": "START",
        "errors": [],
        "warnings": [],
        "events": [],
        "started_at": run.started_at.isoformat(),
    }

    try:
        graph = get_compiled_workflow()
        graph.invoke(
            initial_state,
            config={
                "configurable": {
                    "thread_id": str(run.id),
                    "db": db,
                    "user": user,
                },
                "recursion_limit": 25,
            },
        )
        return get_authorized_workflow(db, user, claim_case.id, run.id)
    except Exception as exc:
        db.rollback()
        logger.exception("Workflow execution failed workflow=%s case=%s", run.id, claim_case.id)
        failed = db.get(WorkflowRun, run.id)
        if failed is not None:
            failed.status = WorkflowStatus.FAILED
            failed.error_message = str(exc)[:1000]
            failed.completed_at = datetime.now(timezone.utc)
            db.add(failed)
            db.add(
                WorkflowEvent(
                    workflow_run_id=failed.id,
                    node_name=failed.current_node or "graph",
                    event_type="NODE_FAILED",
                    status="FAILED",
                    message=f"Workflow failed: {str(exc)[:300]}",
                )
            )
            db.commit()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Workflow execution failed due to an internal error.",
        ) from exc


def list_case_workflows(
    db: Session,
    user: User,
    case_id: uuid.UUID,
) -> list[WorkflowRun]:
    """List historical workflow runs for an authorized case."""
    claim_case = case_service.get_authorized_case(db, user, case_id)
    stmt = (
        select(WorkflowRun)
        .options(selectinload(WorkflowRun.reviews))
        .where(WorkflowRun.case_id == claim_case.id)
        .order_by(WorkflowRun.created_at.desc())
    )
    return list(db.execute(stmt).scalars().all())


def get_authorized_workflow(
    db: Session,
    user: User,
    case_id: uuid.UUID,
    workflow_id: uuid.UUID,
) -> WorkflowRun:
    """Fetch a workflow run belonging to an authorized case (404 otherwise)."""
    claim_case = case_service.get_authorized_case(db, user, case_id)
    stmt = (
        select(WorkflowRun)
        .options(
            selectinload(WorkflowRun.events),
            selectinload(WorkflowRun.reviews),
            selectinload(WorkflowRun.report),
        )
        .where(
            WorkflowRun.id == workflow_id,
            WorkflowRun.case_id == claim_case.id,
        )
    )
    run = db.execute(stmt).scalar_one_or_none()
    if run is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Workflow run not found.",
        )
    return run


def submit_human_review(
    db: Session,
    reviewer: User,
    case_id: uuid.UUID,
    workflow_id: uuid.UUID,
    payload: WorkflowReviewRequest,
) -> WorkflowReview:
    """Record an authorized Senior Reviewer / Admin review without altering Phase 5 results."""
    if reviewer.role not in (UserRole.ADMIN, UserRole.SENIOR_REVIEWER):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Senior Reviewers or Administrators can submit workflow reviews.",
        )

    run = get_authorized_workflow(db, reviewer, case_id, workflow_id)
    if run.status not in (WorkflowStatus.WAITING_FOR_REVIEW, WorkflowStatus.BLOCKED):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Workflow in status '{run.status.value}' cannot accept a review.",
        )

    existing_review = db.execute(
        select(WorkflowReview).where(
            WorkflowReview.workflow_run_id == run.id,
            WorkflowReview.reviewer_id == reviewer.id,
            WorkflowReview.review_status == payload.review_status,
        )
    ).scalar_one_or_none()
    if existing_review is not None:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Duplicate review submission: you have already recorded this review decision for this workflow run.",
        )

    review = WorkflowReview(
        workflow_run_id=run.id,
        reviewer_id=reviewer.id,
        review_status=payload.review_status,
        review_notes=payload.review_notes,
    )
    db.add(review)
    db.add(
        WorkflowEvent(
            workflow_run_id=run.id,
            node_name="human_review",
            event_type="REVIEW_SUBMITTED",
            status=payload.review_status.value,
            message=f"Human review recorded by {reviewer.full_name}: {payload.review_status.value}.",
            structured_metadata={"reviewer_id": str(reviewer.id)},
        )
    )
    db.commit()
    db.refresh(review)
    return review


def resume_workflow(
    db: Session,
    reviewer: User,
    case_id: uuid.UUID,
    workflow_id: uuid.UUID,
) -> WorkflowRun:
    """Resume a WAITING_FOR_REVIEW/BLOCKED workflow after human review without rerunning nodes."""
    if reviewer.role not in (UserRole.ADMIN, UserRole.SENIOR_REVIEWER):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only Senior Reviewers or Administrators can resume workflows.",
        )

    run = get_authorized_workflow(db, reviewer, case_id, workflow_id)
    if run.status not in (WorkflowStatus.WAITING_FOR_REVIEW, WorkflowStatus.BLOCKED):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Workflow in status '{run.status.value}' cannot be resumed.",
        )

    if not run.reviews:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="A human review must be submitted before resuming this workflow.",
        )

    latest_review = run.reviews[-1]
    now = datetime.now(timezone.utc)
    run.status = WorkflowStatus.COMPLETED
    run.current_node = "completed_after_human_review"
    run.final_outcome = latest_review.review_status.value
    run.completed_at = now
    db.add(run)

    if run.report is not None:
        updated_report = dict(run.report.report_content)
        updated_report["workflow_status"] = WorkflowStatus.COMPLETED.value
        updated_report["human_review_outcome"] = latest_review.review_status.value
        run.report.report_content = updated_report
        db.add(run.report)

    db.add(
        WorkflowEvent(
            workflow_run_id=run.id,
            node_name="resume_workflow",
            event_type="RESUMED",
            status=WorkflowStatus.COMPLETED.value,
            message=f"Workflow resumed and completed with review outcome {latest_review.review_status.value}.",
            structured_metadata={"reviewer_id": str(reviewer.id)},
        )
    )
    db.commit()
    return get_authorized_workflow(db, reviewer, case_id, workflow_id)


def cancel_workflow(
    db: Session,
    user: User,
    case_id: uuid.UUID,
    workflow_id: uuid.UUID,
) -> WorkflowRun:
    """Cancel a workflow that is waiting for review, blocked, or pending."""
    run = get_authorized_workflow(db, user, case_id, workflow_id)
    if run.status in (
        WorkflowStatus.COMPLETED,
        WorkflowStatus.FAILED,
        WorkflowStatus.CANCELLED,
    ):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Workflow in terminal status '{run.status.value}' cannot be cancelled.",
        )

    run.status = WorkflowStatus.CANCELLED
    run.current_node = "cancelled"
    run.completed_at = datetime.now(timezone.utc)
    db.add(run)
    db.add(
        WorkflowEvent(
            workflow_run_id=run.id,
            node_name="cancel_workflow",
            event_type="CANCELLED",
            status=WorkflowStatus.CANCELLED.value,
            message="Workflow execution cancelled by authorized user.",
            structured_metadata={"actor_id": str(user.id)},
        )
    )
    db.commit()
    return get_authorized_workflow(db, user, case_id, workflow_id)
