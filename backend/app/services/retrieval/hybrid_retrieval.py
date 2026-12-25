"""Hybrid retrieval combining Qdrant dense search, BM25 lexical search, RRF, and reranking."""

import logging
import time
import uuid
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.models.document import Document, DocumentIndexingStatus
from app.models.document_chunk import DocumentChunk
from app.services.retrieval.bm25_service import BM25SearchHit, bm25_service
from app.services.retrieval.embedding_service import embedding_service
from app.services.retrieval.reranker_service import reranker_service
from app.services.retrieval.vector_store import DenseSearchHit, vector_store

logger = logging.getLogger(__name__)


def reciprocal_rank_fusion(
    dense_hits: list[DenseSearchHit],
    bm25_hits: list[BM25SearchHit],
    *,
    rrf_k: int = 60,
) -> list[dict[str, Any]]:
    """Merge dense and BM25 candidates using RRF(d) = sum(1 / (k + rank_i(d)))."""
    merged: dict[uuid.UUID, dict[str, Any]] = {}

    for rank, hit in enumerate(dense_hits, start=1):
        entry = merged.setdefault(
            hit.chunk_id,
            {
                "chunk_id": hit.chunk_id,
                "dense_rank": None,
                "bm25_rank": None,
                "dense_score": None,
                "bm25_score": None,
                "rrf_score": 0.0,
            },
        )
        entry["dense_rank"] = rank
        entry["dense_score"] = hit.score
        entry["rrf_score"] += 1.0 / (rrf_k + rank)

    for rank, hit in enumerate(bm25_hits, start=1):
        entry = merged.setdefault(
            hit.chunk_id,
            {
                "chunk_id": hit.chunk_id,
                "dense_rank": None,
                "bm25_rank": None,
                "dense_score": None,
                "bm25_score": None,
                "rrf_score": 0.0,
            },
        )
        entry["bm25_rank"] = rank
        entry["bm25_score"] = hit.score
        entry["rrf_score"] += 1.0 / (rrf_k + rank)

    fused = list(merged.values())
    fused.sort(key=lambda item: item["rrf_score"], reverse=True)
    return fused


def retrieve_evidence(
    db: Session,
    *,
    query: str,
    case_id: uuid.UUID,
    document_id: uuid.UUID | None = None,
    document_type: str | None = None,
    retrieval_mode: str = "hybrid",
    top_k: int = 5,
    rerank: bool = True,
) -> dict[str, Any]:
    """Execute case/document-scoped retrieval with provenance and optional reranking."""
    settings = get_settings()
    started = time.perf_counter()

    dense_hits: list[DenseSearchHit] = []
    bm25_hits: list[BM25SearchHit] = []

    if retrieval_mode in ("dense", "hybrid"):
        try:
            query_vec = embedding_service.embed_query(query)
            dense_hits = vector_store.search(
                query_vec,
                case_id=case_id,
                document_id=document_id,
                document_type=document_type,
                top_k=settings.RETRIEVAL_DENSE_TOP_K,
            )
        except Exception as exc:
            if retrieval_mode == "dense":
                raise
            logger.warning("Qdrant dense search failed in hybrid mode; falling back to BM25: %s", exc)
            dense_hits = []

    if retrieval_mode in ("bm25", "hybrid"):
        bm25_hits = bm25_service.search(
            db,
            query,
            case_id=case_id,
            document_id=document_id,
            document_type=document_type,
            top_k=settings.RETRIEVAL_BM25_TOP_K,
        )

    if retrieval_mode == "dense":
        fused = [
            {
                "chunk_id": h.chunk_id,
                "dense_rank": idx,
                "bm25_rank": None,
                "dense_score": h.score,
                "bm25_score": None,
                "rrf_score": None,
            }
            for idx, h in enumerate(dense_hits, start=1)
        ]
    elif retrieval_mode == "bm25":
        fused = [
            {
                "chunk_id": h.chunk_id,
                "dense_rank": None,
                "bm25_rank": idx,
                "dense_score": None,
                "bm25_score": h.score,
                "rrf_score": None,
            }
            for idx, h in enumerate(bm25_hits, start=1)
        ]
    else:
        fused = reciprocal_rank_fusion(
            dense_hits, bm25_hits, rrf_k=settings.RETRIEVAL_RRF_K
        )

    candidate_limit = max(top_k, 30)
    fused_candidates = fused[:candidate_limit]
    chunk_ids = [c["chunk_id"] for c in fused_candidates]

    if not chunk_ids:
        return {
            "query": query,
            "retrieval_mode": retrieval_mode,
            "reranked": False,
            "rerank_note": None,
            "total_candidates": 0,
            "results": [],
            "duration_ms": round((time.perf_counter() - started) * 1000, 2),
        }

    # Resolve authoritative chunk text and document metadata from PostgreSQL
    stmt = (
        select(DocumentChunk, Document)
        .join(Document, Document.id == DocumentChunk.document_id)
        .where(DocumentChunk.id.in_(chunk_ids))
        .where(DocumentChunk.case_id == case_id)
        .where(DocumentChunk.indexing_status == DocumentIndexingStatus.INDEXED)
    )
    if document_id is not None:
        stmt = stmt.where(DocumentChunk.document_id == document_id)

    rows = db.execute(stmt).all()
    by_id: dict[uuid.UUID, tuple[DocumentChunk, Document]] = {
        chunk.id: (chunk, doc) for chunk, doc in rows
    }

    hydrated: list[dict[str, Any]] = []
    for cand in fused_candidates:
        pair = by_id.get(cand["chunk_id"])
        if pair is None:
            continue
        chunk, doc = pair
        doc_type_str = (
            doc.document_type.value
            if hasattr(doc.document_type, "value")
            else str(doc.document_type)
        )
        hydrated.append(
            {
                "chunk_id": chunk.id,
                "document_id": chunk.document_id,
                "case_id": chunk.case_id,
                "original_filename": doc.original_filename,
                "document_type": doc_type_str,
                "page_start": chunk.page_start,
                "page_end": chunk.page_end,
                "source_element_ids": chunk.source_element_ids or [],
                "chunk_type": chunk.chunk_type,
                "heading_context": chunk.heading_context,
                "retrieved_text": chunk.content,
                "retrieval_mode": retrieval_mode,
                "dense_rank": cand["dense_rank"],
                "bm25_rank": cand["bm25_rank"],
                "dense_score": cand["dense_score"],
                "bm25_score": cand["bm25_score"],
                "rrf_score": cand["rrf_score"],
                "rerank_score": None,
                "reranked": False,
                "metadata": chunk.chunk_metadata or {},
            }
        )

    final_results, did_rerank, rerank_note = reranker_service.rerank(
        query, hydrated, top_k=top_k, enabled=rerank
    )

    duration_ms = round((time.perf_counter() - started) * 1000, 2)
    logger.info(
        "Retrieval complete case=%s mode=%s candidates=%d returned=%d reranked=%s duration_ms=%.2f",
        case_id,
        retrieval_mode,
        len(hydrated),
        len(final_results),
        did_rerank,
        duration_ms,
    )

    return {
        "query": query,
        "retrieval_mode": retrieval_mode,
        "reranked": did_rerank,
        "rerank_note": rerank_note,
        "total_candidates": len(hydrated),
        "results": final_results,
        "duration_ms": duration_ms,
    }
