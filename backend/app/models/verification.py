"""VerificationRun, VerificationResult, and VerificationEvidence ORM models."""

import enum
import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import (
    DateTime,
    Enum as SAEnum,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class VerificationRunStatus(str, enum.Enum):
    """Execution lifecycle status of a verification run."""

    RUNNING = "RUNNING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"


class VerificationRuleStatus(str, enum.Enum):
    """Outcome status of a rule evaluation or aggregated run."""

    PASS = "PASS"
    FAIL = "FAIL"
    NEEDS_REVIEW = "NEEDS_REVIEW"
    INSUFFICIENT_EVIDENCE = "INSUFFICIENT_EVIDENCE"
    NOT_APPLICABLE = "NOT_APPLICABLE"


class RuleSeverity(str, enum.Enum):
    """Severity level of a verification rule."""

    INFO = "INFO"
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


def utc_now() -> datetime:
    """Return current UTC timestamp."""
    return datetime.now(timezone.utc)


JsonType = JSON().with_variant(JSONB(), "postgresql")


class VerificationRun(Base):
    """Persisted verification execution for a claim case."""

    __tablename__ = "verification_runs"
    __table_args__ = (
        UniqueConstraint(
            "case_id",
            "run_number",
            name="uq_verification_runs_case_run_number",
        ),
    )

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
    run_number: Mapped[int] = mapped_column(Integer, nullable=False)
    status: Mapped[VerificationRunStatus] = mapped_column(
        SAEnum(VerificationRunStatus, name="verification_run_status"),
        nullable=False,
        default=VerificationRunStatus.RUNNING,
        index=True,
    )
    overall_status: Mapped[VerificationRuleStatus | None] = mapped_column(
        SAEnum(VerificationRuleStatus, name="verification_rule_status"),
        nullable=True,
        index=True,
    )
    ruleset_version: Mapped[str] = mapped_column(String(32), nullable=False)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )
    completed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    summary: Mapped[dict[str, Any] | None] = mapped_column(JsonType, nullable=True)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, index=True
    )

    results = relationship(
        "VerificationResult",
        back_populates="run",
        cascade="all, delete-orphan",
        order_by="VerificationResult.rule_id",
    )


class VerificationResult(Base):
    """Single rule evaluation outcome within a VerificationRun."""

    __tablename__ = "verification_results"
    __table_args__ = (
        UniqueConstraint(
            "verification_run_id",
            "rule_id",
            name="uq_verification_results_run_rule",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    verification_run_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("verification_runs.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    rule_id: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    rule_name: Mapped[str] = mapped_column(String(255), nullable=False)
    rule_version: Mapped[str] = mapped_column(String(32), nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False)
    status: Mapped[VerificationRuleStatus] = mapped_column(
        SAEnum(VerificationRuleStatus, name="verification_rule_status"),
        nullable=False,
        index=True,
    )
    severity: Mapped[RuleSeverity] = mapped_column(
        SAEnum(RuleSeverity, name="rule_severity"),
        nullable=False,
    )
    explanation: Mapped[str] = mapped_column(Text, nullable=False)
    expected_condition: Mapped[str] = mapped_column(Text, nullable=False)
    observed_values: Mapped[dict[str, Any] | None] = mapped_column(
        JsonType, nullable=True
    )
    evaluated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now
    )

    run = relationship("VerificationRun", back_populates="results")
    evidence_items = relationship(
        "VerificationEvidence",
        back_populates="result",
        cascade="all, delete-orphan",
    )


class VerificationEvidence(Base):
    """Traceable source evidence supporting a VerificationResult."""

    __tablename__ = "verification_evidence"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    verification_result_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("verification_results.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    document_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("documents.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    chunk_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("document_chunks.id", ondelete="SET NULL"),
        nullable=True,
    )
    original_filename: Mapped[str | None] = mapped_column(String(255), nullable=True)
    document_type: Mapped[str | None] = mapped_column(String(100), nullable=True)
    source_element_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    page_number: Mapped[int | None] = mapped_column(Integer, nullable=True)
    field_name: Mapped[str | None] = mapped_column(String(100), nullable=True)
    observed_value: Mapped[str | None] = mapped_column(Text, nullable=True)
    quoted_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    source_type: Mapped[str] = mapped_column(String(50), nullable=False)

    result = relationship("VerificationResult", back_populates="evidence_items")
