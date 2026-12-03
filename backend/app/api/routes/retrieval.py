"""Authenticated Phase 4 indexing and evidence retrieval API routes."""

import uuid

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.schemas.retrieval import (
    DocumentIndexStatusResponse,
    SearchRequest,
    SearchResponse,
)
from app.services import case_service, document_service
from app.services.retrieval import hybrid_retrieval, indexing_service
from app.services.retrieval.embedding_service import EmbeddingServiceError
from app.services.retrieval.vector_store import VectorStoreError

router = APIRouter(tags=["Retrieval"])


@router.post(
    "/documents/{document_id}/index",
    response_model=DocumentIndexStatusResponse,
    summary="Index an extracted document for hybrid retrieval",
)
def index_document(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentIndexStatusResponse:
    """Chunk, embed, and index a completed Phase 3 document."""
    doc, chunk_count = indexing_service.index_document(
        db, current_user, document_id, force_reindex=False
    )
    return DocumentIndexStatusResponse(
        document_id=doc.id,
        case_id=doc.case_id,
        indexing_status=doc.indexing_status,
        chunk_count=chunk_count,
        embedding_model=doc.embedding_model,
        indexed_at=doc.indexed_at,
        indexing_error=doc.indexing_error,
    )


@router.post(
    "/documents/{document_id}/reindex",
    response_model=DocumentIndexStatusResponse,
    summary="Rebuild the retrieval index for a document",
)
def reindex_document(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentIndexStatusResponse:
    """Safely replace existing chunks/vectors and rebuild the document index."""
    doc, chunk_count = indexing_service.index_document(
        db, current_user, document_id, force_reindex=True
    )
    return DocumentIndexStatusResponse(
        document_id=doc.id,
        case_id=doc.case_id,
        indexing_status=doc.indexing_status,
        chunk_count=chunk_count,
        embedding_model=doc.embedding_model,
        indexed_at=doc.indexed_at,
        indexing_error=doc.indexing_error,
    )


@router.get(
    "/documents/{document_id}/index-status",
    response_model=DocumentIndexStatusResponse,
    summary="Get indexing status and chunk count for a document",
)
def get_index_status(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentIndexStatusResponse:
    """Return indexing status for an authorized document."""
    doc = document_service.get_authorized_document(db, current_user, document_id)
    chunk_count = indexing_service.get_document_chunk_count(db, doc.id)
    return DocumentIndexStatusResponse(
        document_id=doc.id,
        case_id=doc.case_id,
        indexing_status=doc.indexing_status,
        chunk_count=chunk_count,
        embedding_model=doc.embedding_model,
        indexed_at=doc.indexed_at,
        indexing_error=doc.indexing_error,
    )


@router.delete(
    "/documents/{document_id}/index",
    response_model=DocumentIndexStatusResponse,
    summary="Delete retrieval index data for a document without deleting the PDF",
)
def delete_document_index(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentIndexStatusResponse:
    """Remove Qdrant vectors, BM25 entries, and chunk records for a document."""
    doc = indexing_service.delete_document_index(db, current_user, document_id)
    return DocumentIndexStatusResponse(
        document_id=doc.id,
        case_id=doc.case_id,
        indexing_status=doc.indexing_status,
        chunk_count=0,
        embedding_model=doc.embedding_model,
        indexed_at=doc.indexed_at,
        indexing_error=doc.indexing_error,
    )


@router.post(
    "/cases/{case_id}/search",
    response_model=SearchResponse,
    summary="Search indexed documents within an authorized case",
)
def search_case(
    case_id: uuid.UUID,
    payload: SearchRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SearchResponse:
    """Run dense, BM25, or hybrid RRF retrieval scoped to an authorized case."""
    claim_case = case_service.get_authorized_case(db, current_user, case_id)
    doc_type = payload.document_type.value if payload.document_type else None
    try:
        result = hybrid_retrieval.retrieve_evidence(
            db,
            query=payload.query,
            case_id=claim_case.id,
            document_type=doc_type,
            retrieval_mode=payload.retrieval_mode,
            top_k=payload.top_k,
            rerank=payload.rerank,
        )
        return SearchResponse(**result)
    except (EmbeddingServiceError, VectorStoreError) as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc


@router.post(
    "/documents/{document_id}/search",
    response_model=SearchResponse,
    summary="Search within a single authorized document",
)
def search_document(
    document_id: uuid.UUID,
    payload: SearchRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> SearchResponse:
    """Run dense, BM25, or hybrid RRF retrieval scoped to an authorized document."""
    doc = document_service.get_authorized_document(db, current_user, document_id)
    try:
        result = hybrid_retrieval.retrieve_evidence(
            db,
            query=payload.query,
            case_id=doc.case_id,
            document_id=doc.id,
            retrieval_mode=payload.retrieval_mode,
            top_k=payload.top_k,
            rerank=payload.rerank,
        )
        return SearchResponse(**result)
    except (EmbeddingServiceError, VectorStoreError) as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        ) from exc
