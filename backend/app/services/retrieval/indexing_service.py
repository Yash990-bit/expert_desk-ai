"""End-to-end document indexing lifecycle connecting Phase 3 and Phase 4."""

import logging
import time
import uuid
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.document import Document, DocumentIndexingStatus, DocumentProcessingStatus
from app.models.document_chunk import DocumentChunk
from app.models.user import User
from app.repositories import document_repository
from app.services import case_service, document_service
from app.services.retrieval.bm25_service import bm25_service
from app.services.retrieval.chunking_service import build_document_chunks
from app.services.retrieval.embedding_service import (
    EmbeddingServiceError,
    embedding_service,
)
from app.services.retrieval.vector_store import VectorStoreError, vector_store

logger = logging.getLogger(__name__)


def get_document_chunk_count(db: Session, document_id: uuid.UUID) -> int:
    """Return number of persisted chunks for a document."""
    return int(
        db.execute(
            select(func.count(DocumentChunk.id)).where(
                DocumentChunk.document_id == document_id
            )
        ).scalar_one()
    )


def index_document(
    db: Session,
    user: User,
    document_id: uuid.UUID,
    *,
    force_reindex: bool = False,
) -> tuple[Document, int]:
    """Chunk, embed, and index an extracted Phase 3 document into PostgreSQL, Qdrant, and BM25."""
    doc = document_service.get_authorized_document(db, user, document_id)
    claim_case = case_service.get_authorized_case(db, user, doc.case_id)
    if not case_service.can_modify_case(user, claim_case):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to index documents for this case.",
        )

    if doc.processing_status != DocumentProcessingStatus.COMPLETED:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=(
                f"Document must complete Phase 3 extraction before indexing "
                f"(current status: {doc.processing_status.value})."
            ),
        )

    if not force_reindex and doc.indexing_status == DocumentIndexingStatus.INDEXED:
        existing_count = get_document_chunk_count(db, doc.id)
        if existing_count > 0:
            return doc, existing_count

    settings = get_settings()
    model_name = settings.EMBEDDING_MODEL_PATH.strip() or settings.EMBEDDING_MODEL_NAME
    doc_type_str = (
        doc.document_type.value
        if hasattr(doc.document_type, "value")
        else str(doc.document_type)
    )

    started = time.perf_counter()
    logger.info("Starting indexing for document=%s case=%s", doc.id, doc.case_id)

    doc.indexing_status = DocumentIndexingStatus.PROCESSING
    doc.indexing_error = None
    document_repository.save(db, doc)

    try:
        candidates = build_document_chunks(
            document_id=doc.id,
            case_id=doc.case_id,
            document_type=doc_type_str,
            original_filename=doc.original_filename,
            structured_content=doc.structured_content,
            extracted_text=doc.extracted_text,
        )
        if not candidates:
            raise ValueError("Document contains no indexable text or table content.")

        vectors = embedding_service.embed_documents([c.content for c in candidates])

        # Replace relational chunks atomically
        db.execute(delete(DocumentChunk).where(DocumentChunk.document_id == doc.id))
        orm_chunks = [
            DocumentChunk(
                id=c.id,
                document_id=c.document_id,
                case_id=c.case_id,
                chunk_index=c.chunk_index,
                content=c.content,
                content_hash=c.content_hash,
                token_count=c.token_count,
                page_start=c.page_start,
                page_end=c.page_end,
                source_element_ids=c.source_element_ids,
                chunk_type=c.chunk_type,
                heading_context=c.heading_context,
                chunk_metadata=c.metadata,
                embedding_model=model_name,
                indexing_status=DocumentIndexingStatus.INDEXED,
            )
            for c in candidates
        ]
        db.add_all(orm_chunks)
        db.flush()

        # Sync Qdrant (delete stale points first so reindexing never leaves orphans)
        vector_store.delete_by_document(doc.id)
        vector_store.upsert_chunks(
            candidates,
            vectors,
            document_type=doc_type_str,
            embedding_model=model_name,
        )

        # Sync BM25
        bm25_service.delete_document(doc.id)
        bm25_service.upsert_document_chunks(orm_chunks, document_type=doc_type_str)

        doc.indexing_status = DocumentIndexingStatus.INDEXED
        doc.embedding_model = model_name
        doc.indexed_at = datetime.now(timezone.utc)
        doc.indexing_error = None
        document_repository.save(db, doc)

        duration_ms = round((time.perf_counter() - started) * 1000, 2)
        logger.info(
            "Indexed document=%s chunks=%d model=%s duration_ms=%.2f",
            doc.id,
            len(orm_chunks),
            model_name,
            duration_ms,
        )
        return doc, len(orm_chunks)

    except ValueError as exc:
        db.rollback()
        _mark_indexing_failed(db, doc.id, str(exc))
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    except (EmbeddingServiceError, VectorStoreError) as exc:
        db.rollback()
        _mark_indexing_failed(db, doc.id, str(exc))
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
    except Exception as exc:
        db.rollback()
        logger.exception("Unexpected indexing failure for document=%s", doc.id)
        _mark_indexing_failed(db, doc.id, f"Indexing failed: {exc}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Document indexing failed due to an internal error.",
        ) from exc


def _mark_indexing_failed(db: Session, document_id: uuid.UUID, error_msg: str) -> None:
    failed_doc = document_repository.get_by_id(db, document_id)
    if failed_doc is not None:
        failed_doc.indexing_status = DocumentIndexingStatus.FAILED
        failed_doc.indexing_error = error_msg[:1000]
        document_repository.save(db, failed_doc)


def delete_document_index(db: Session, user: User, document_id: uuid.UUID) -> Document:
    """Remove Qdrant vectors, BM25 entries, and DB chunks while preserving the source Document."""
    doc = document_service.get_authorized_document(db, user, document_id)
    claim_case = case_service.get_authorized_case(db, user, doc.case_id)
    if not case_service.can_modify_case(user, claim_case):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to delete the index for this document.",
        )

    doc.indexing_status = DocumentIndexingStatus.DELETING
    document_repository.save(db, doc)

    try:
        vector_store.delete_by_document(doc.id)
    except VectorStoreError as exc:
        _mark_indexing_failed(db, doc.id, str(exc))
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc

    db.execute(delete(DocumentChunk).where(DocumentChunk.document_id == doc.id))
    bm25_service.delete_document(doc.id)

    doc.indexing_status = DocumentIndexingStatus.PENDING
    doc.embedding_model = None
    doc.indexed_at = None
    doc.indexing_error = None
    return document_repository.save(db, doc)
