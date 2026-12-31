"""Case ORM model and controlled claim/status enumerations."""

import enum
import uuid
from datetime import date, datetime, timezone

from sqlalchemy import Boolean, Date, DateTime, Enum as SAEnum, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class ClaimType(str, enum.Enum):
    """Supported insurance claim types."""

    MOTOR_INSURANCE = "MOTOR_INSURANCE"


class CaseStatus(str, enum.Enum):
    """Controlled lifecycle statuses for an insurance claim case."""

    CREATED = "CREATED"
    DOCUMENTS_PENDING = "DOCUMENTS_PENDING"
    PROCESSING = "PROCESSING"
    ANALYSIS_COMPLETED = "ANALYSIS_COMPLETED"
    NEEDS_REVIEW = "NEEDS_REVIEW"
    ESCALATED = "ESCALATED"
    COMPLETED = "COMPLETED"


def utc_now() -> datetime:
    """Return current UTC timestamp."""
    return datetime.now(timezone.utc)


class Case(Base):
    """Motor insurance claim case."""

    __tablename__ = "cases"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    case_number: Mapped[str] = mapped_column(
        String(32), unique=True, index=True, nullable=False
    )
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    claim_type: Mapped[ClaimType] = mapped_column(
        SAEnum(ClaimType, name="claim_type"),
        nullable=False,
        default=ClaimType.MOTOR_INSURANCE,
    )
    vehicle_registration_number: Mapped[str] = mapped_column(
        String(32), index=True, nullable=False
    )
    claimant_name: Mapped[str] = mapped_column(String(150), nullable=False)
    accident_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[CaseStatus] = mapped_column(
        SAEnum(CaseStatus, name="case_status"),
        nullable=False,
        default=CaseStatus.CREATED,
        index=True,
    )
    is_deleted: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=False, index=True
    )
    version: Mapped[int] = mapped_column(
        Integer, nullable=False, default=1
    )
    idempotency_key: Mapped[str | None] = mapped_column(
        String(128), nullable=True, index=True
    )
    created_by: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    assigned_to: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, index=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )

    creator = relationship("User", foreign_keys=[created_by], lazy="joined")
    assignee = relationship("User", foreign_keys=[assigned_to], lazy="joined")
