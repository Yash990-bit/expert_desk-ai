"""Pydantic schemas for Phase 6 LangGraph workflow APIs."""

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.workflow import HumanReviewOutcome, WorkflowStatus


class WorkflowEventResponse(BaseModel):
    """Audit event emitted during workflow execution."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    workflow_run_id: uuid.UUID
    node_name: str
    event_type: str
    status: str
    message: str
    structured_metadata: dict[str, Any] | None = None
    created_at: datetime


class WorkflowReviewRequest(BaseModel):
    """Human reviewer decision and notes."""

    review_status: HumanReviewOutcome
    review_notes: str = Field(..., min_length=3, max_length=4000)

    @field_validator("review_notes")
    @classmethod
    def strip_notes(cls, value: str) -> str:
        cleaned = value.strip()
        if len(cleaned) < 3:
            raise ValueError("Review notes must be at least 3 characters.")
        return cleaned


class WorkflowReviewResponse(BaseModel):
    """Persisted human review record."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    workflow_run_id: uuid.UUID
    reviewer_id: uuid.UUID
    review_status: HumanReviewOutcome
    review_notes: str
    created_at: datetime
    updated_at: datetime


class WorkflowReportResponse(BaseModel):
    """Persisted grounded workflow report."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    workflow_run_id: uuid.UUID
    report_content: dict[str, Any]
    report_version: str
    generation_method: str
    generated_at: datetime


class WorkflowRunResponse(BaseModel):
    """Workflow execution details and summary."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    case_id: uuid.UUID
    initiated_by: uuid.UUID
    workflow_type: str
    workflow_version: str
    status: WorkflowStatus
    current_node: str | None = None
    verification_run_id: uuid.UUID | None = None
    document_readiness: str | None = None
    retrieval_status: str | None = None
    final_outcome: str | None = None
    requires_human_review: bool
    state_snapshot: dict[str, Any] | None = None
    error_message: str | None = None
    started_at: datetime
    completed_at: datetime | None = None
    created_at: datetime
    updated_at: datetime
    reviews: list[WorkflowReviewResponse] = []
