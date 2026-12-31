"""Document ORM model, processing statuses, and classification categories."""

import enum
import uuid
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import (
    BigInteger,
    DateTime,
    Enum as SAEnum,
    Float,
    ForeignKey,
    Integer,
    JSON,
    LargeBinary,
    String,
    Text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class DocumentProcessingStatus(str, enum.Enum):
    """Controlled lifecycle statuses for document processing."""

    UPLOADED = "UPLOADED"
    VALIDATING = "VALIDATING"
    QUEUED = "QUEUED"
    PROCESSING = "PROCESSING"
    CLASSIFIED = "CLASSIFIED"
    EXTRACTED = "EXTRACTED"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"


class DocumentIndexingStatus(str, enum.Enum):
    """Controlled lifecycle statuses for retrieval indexing."""

    PENDING = "PENDING"
    PROCESSING = "PROCESSING"
    INDEXED = "INDEXED"
    FAILED = "FAILED"
    DELETING = "DELETING"


class DocumentType(str, enum.Enum):
    """Supported insurance document classification categories."""

    MOTOR_INSURANCE_POLICY = "MOTOR_INSURANCE_POLICY"
    CLAIM_FORM = "CLAIM_FORM"
    REPAIR_ESTIMATE = "REPAIR_ESTIMATE"
    REPAIR_INVOICE = "REPAIR_INVOICE"
    POLICE_REPORT = "POLICE_REPORT"
    VEHICLE_REGISTRATION_CERTIFICATE = "VEHICLE_REGISTRATION_CERTIFICATE"
    IDENTITY_DOCUMENT = "IDENTITY_DOCUMENT"
    ACCIDENT_REPORT = "ACCIDENT_REPORT"
    OTHER = "OTHER"
    UNKNOWN = "UNKNOWN"


def utc_now() -> datetime:
    """Return current UTC timestamp."""
    return datetime.now(timezone.utc)


JsonDictType = JSON().with_variant(JSONB(), "postgresql")


class Document(Base):
    """Uploaded claim document and its extracted intelligence metadata."""

    __tablename__ = "documents"

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    case_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("cases.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    uploaded_by: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    original_filename: Mapped[str] = mapped_column(String(255), nullable=False)
    storage_key: Mapped[str] = mapped_column(
        String(255), unique=True, index=True, nullable=False
    )
    mime_type: Mapped[str] = mapped_column(String(100), nullable=False)
    file_extension: Mapped[str] = mapped_column(String(20), nullable=False)
    file_size_bytes: Mapped[int] = mapped_column(BigInteger, nullable=False)
    sha256_hash: Mapped[str] = mapped_column(String(64), index=True, nullable=False)
    file_content: Mapped[bytes | None] = mapped_column(LargeBinary, nullable=True)

    document_type: Mapped[DocumentType] = mapped_column(
        SAEnum(DocumentType, name="document_type"),
        nullable=False,
        default=DocumentType.UNKNOWN,
        index=True,
    )
    classification_confidence: Mapped[float | None] = mapped_column(
        Float, nullable=True
    )
    processing_status: Mapped[DocumentProcessingStatus] = mapped_column(
        SAEnum(DocumentProcessingStatus, name="document_processing_status"),
        nullable=False,
        default=DocumentProcessingStatus.UPLOADED,
        index=True,
    )
    page_count: Mapped[int | None] = mapped_column(Integer, nullable=True)
    extracted_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    structured_content: Mapped[dict[str, Any] | None] = mapped_column(
        JsonDictType, nullable=True
    )
    extraction_metadata: Mapped[dict[str, Any] | None] = mapped_column(
        JsonDictType, nullable=True
    )
    processing_error: Mapped[str | None] = mapped_column(Text, nullable=True)

    indexing_status: Mapped[DocumentIndexingStatus] = mapped_column(
        SAEnum(DocumentIndexingStatus, name="document_indexing_status"),
        nullable=False,
        default=DocumentIndexingStatus.PENDING,
        index=True,
    )
    embedding_model: Mapped[str | None] = mapped_column(String(150), nullable=True)
    indexing_error: Mapped[str | None] = mapped_column(Text, nullable=True)
    indexed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, index=True
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, default=utc_now, onupdate=utc_now
    )
    processed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    case = relationship("Case", foreign_keys=[case_id])
    uploader = relationship("User", foreign_keys=[uploaded_by])
