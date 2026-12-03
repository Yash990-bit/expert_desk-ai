"""Pydantic schemas for Phase 4 indexing and evidence retrieval endpoints."""

import uuid
from datetime import datetime
from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator

from app.models.document import DocumentIndexingStatus, DocumentType

RetrievalMode = Literal["dense", "bm25", "hybrid"]


class SearchRequest(BaseModel):
    """Case-scoped or document-scoped retrieval query."""

    query: str = Field(..., min_length=1, max_length=500)
    top_k: int = Field(default=5, ge=1, le=20)
    retrieval_mode: RetrievalMode = "hybrid"
    rerank: bool = True
    document_type: DocumentType | None = None

    @field_validator("query")
    @classmethod
    def clean_query(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Search query cannot be blank.")
        return cleaned


class SearchResultItem(BaseModel):
    """Provenance-preserving retrieved passage."""

    chunk_id: uuid.UUID
    document_id: uuid.UUID
    case_id: uuid.UUID
    original_filename: str
    document_type: str
    page_start: int | None = None
    page_end: int | None = None
    source_element_ids: list[str]
    chunk_type: str
    heading_context: str | None = None
    retrieved_text: str
    retrieval_mode: RetrievalMode
    dense_rank: int | None = None
    bm25_rank: int | None = None
    dense_score: float | None = None
    bm25_score: float | None = None
    rrf_score: float | None = None
    rerank_score: float | None = None
    reranked: bool = False
    metadata: dict[str, Any] = Field(default_factory=dict)


class SearchResponse(BaseModel):
    """Retrieval API response."""

    query: str
    retrieval_mode: RetrievalMode
    reranked: bool
    rerank_note: str | None = None
    total_candidates: int
    duration_ms: float
    results: list[SearchResultItem]


class DocumentIndexStatusResponse(BaseModel):
    """Document indexing status and chunk count."""

    document_id: uuid.UUID
    case_id: uuid.UUID
    indexing_status: DocumentIndexingStatus
    chunk_count: int
    embedding_model: str | None = None
    indexed_at: datetime | None = None
    indexing_error: str | None = None
