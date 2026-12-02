"""Pydantic schemas for document upload, status, classification, and extraction."""

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict

from app.models.document import DocumentProcessingStatus, DocumentType


class DocumentResponse(BaseModel):
    """Publicly safe document metadata (never exposes storage_key/filesystem paths)."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    case_id: uuid.UUID
    uploaded_by: uuid.UUID
    original_filename: str
    mime_type: str
    file_extension: str
    file_size_bytes: int
    sha256_hash: str
    document_type: DocumentType
    classification_confidence: float | None
    processing_status: DocumentProcessingStatus
    page_count: int | None
    processing_error: str | None
    created_at: datetime
    updated_at: datetime
    processed_at: datetime | None


class DocumentDetailResponse(DocumentResponse):
    """Extended document response including extracted text and metadata."""

    extracted_text: str | None = None
    extraction_metadata: dict[str, Any] | None = None


class DocumentListResponse(BaseModel):
    """Paginated list of documents belonging to a case."""

    items: list[DocumentResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class DocumentStatusResponse(BaseModel):
    """Lightweight processing status response."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    case_id: uuid.UUID
    processing_status: DocumentProcessingStatus
    document_type: DocumentType
    classification_confidence: float | None
    page_count: int | None
    processing_error: str | None
    updated_at: datetime
    processed_at: datetime | None


class DocumentExtractionResponse(BaseModel):
    """Structured extraction, provenance, classification, and Docling layout output."""

    document_id: uuid.UUID
    case_id: uuid.UUID
    original_filename: str
    document_type: DocumentType
    classification_confidence: float | None
    processing_status: DocumentProcessingStatus
    page_count: int | None
    extracted_text: str | None
    structured_content: dict[str, Any] | None
    extraction_metadata: dict[str, Any] | None
    processing_error: str | None
    processed_at: datetime | None
