"""WorkflowRun, WorkflowEvent, WorkflowReview, and WorkflowReport ORM models."""

import enum
import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import (
    Boolean,
    DateTime,
    Enum as SAEnum,
    ForeignKey,
    JSON,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class WorkflowStatus(str, enum.Enum):
    """Lifecycle status of a LangGraph workflow execution."""

    PENDING = "PENDING"
    RUNNING = "RUNNING"
    WAITING_FOR_REVIEW = "WAITING_FOR_REVIEW"
    BLOCKED = "BLOCKED"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"
    CANCELLED = "CANCELLED"


class HumanReviewOutcome(str, enum.Enum):
    """Workflow human-review outcomes (never claim approval/rejection)."""

    REVIEW_COMPLETED = "REVIEW_COMPLETED"
    ADDITIONAL_INFORMATION_REQUIRED = "ADDITIONAL_INFORMATION_REQUIRED"
    ESCALATED = "ESCALATED"


def utc_now() -> datetime:
    """Return current UTC timestamp."""
    return datetime.now(timezone.utc)


JsonType = JSON().with_variant(JSONB(), "postgresql")


class WorkflowRun(Base):
    """Persisted execution record for a LangGraph claim-processing workflow."""

    __tablename__ = "workflow_runs"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    case_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("cases.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    initiated_by: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    workflow_type: Mapped[str] = mapped_column(
        String(64), nullable=False, default="MOTOR_CLAIM_ORCHESTRATION"
    )
    workflow_version: Mapped[str] = mapped_column(
        String(32), nullable=False, default="1.0.0"
    )
    status: Mapped[WorkflowStatus] = mapped_column(
        SAEnum(WorkflowStatus, name="workflow_status"),
        nullable=False,
        default=WorkflowStatus.PENDING,
        index=True,
    )
    current_node: Mapped[str | None] = mapped_column(String(100), nullable=True)
    verification_run_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("verification_runs.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    document_readiness: Mapped[str | None] = mapped_column(String(50), nullable=True)
    retrieval_status: Mapped[str | None] = mapped_column(String(50), nullable=True)
    final_outcome: Mapped[str | None] = mapped_column(String(100), nullable=True)
    requires_human_review: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False
    )
    state_snapshot: Mapped[dict[str, Any] | None] = mapped_column(
        JsonType, nullable=True
    )
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, index=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    events = relationship(
        "WorkflowEvent",
        back_populates="workflow_run",
        cascade="all, delete-orphan",
        order_by="WorkflowEvent.created_at.asc()",
    )
    reviews = relationship(
        "WorkflowReview",
        back_populates="workflow_run",
        cascade="all, delete-orphan",
        order_by="WorkflowReview.created_at.asc()",
    )
    report = relationship(
        "WorkflowReport",
        back_populates="workflow_run",
        uselist=False,
        cascade="all, delete-orphan",
    )


class WorkflowEvent(Base):
    """Ordered audit event emitted during workflow node execution."""

    __tablename__ = "workflow_events"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    workflow_run_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("workflow_runs.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    node_name: Mapped[str] = mapped_column(String(100), nullable=False)
    event_type: Mapped[str] = mapped_column(String(50), nullable=False)
    status: Mapped[str] = mapped_column(String(50), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    structured_metadata: Mapped[dict[str, Any] | None] = mapped_column(
        JsonType, nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, index=True
    )

    workflow_run = relationship("WorkflowRun", back_populates="events")


class WorkflowReview(Base):
    """Auditable human review record attached to a WorkflowRun."""

    __tablename__ = "workflow_reviews"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    workflow_run_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("workflow_runs.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    reviewer_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    review_status: Mapped[HumanReviewOutcome] = mapped_column(
        SAEnum(HumanReviewOutcome, name="human_review_outcome"),
        nullable=False,
    )
    review_notes: Mapped[str] = mapped_column(Text, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    workflow_run = relationship("WorkflowRun", back_populates="reviews")


class WorkflowReport(Base):
    """Persisted structured report generated at the end of a workflow run."""

    __tablename__ = "workflow_reports"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    workflow_run_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("workflow_runs.id", ondelete="CASCADE"),
        nullable=False,
        unique=True,
        index=True,
    )
    report_content: Mapped[dict[str, Any]] = mapped_column(JsonType, nullable=False)
    report_version: Mapped[str] = mapped_column(
        String(32), nullable=False, default="1.0.0"
    )
    generation_method: Mapped[str] = mapped_column(String(64), nullable=False)
    generated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )

    workflow_run = relationship("WorkflowRun", back_populates="report")
