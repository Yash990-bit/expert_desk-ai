"""BM25 lexical retrieval service preserving alphanumeric and hyphenated identifiers."""

import logging
import re
import threading
import uuid
from dataclasses import dataclass

from rank_bm25 import BM25Okapi
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.document import Document, DocumentIndexingStatus
from app.models.document_chunk import DocumentChunk

logger = logging.getLogger(__name__)

_TOKEN_RE = re.compile(r"[a-z0-9][a-z0-9\-./]*[a-z0-9]|[a-z0-9]")


def tokenize_insurance_text(text: str) -> list[str]:
    """Tokenize text while preserving exact alphanumeric/hyphenated insurance IDs."""
    lowered = text.lower()
    raw_tokens = _TOKEN_RE.findall(lowered)
    tokens: list[str] = []
    for tok in raw_tokens:
        tokens.append(tok)
        if "-" in tok or "/" in tok:
            sub_parts = [p for p in re.split(r"[\-/]", tok) if p]
            if len(sub_parts) > 1:
                tokens.extend(sub_parts)
    return tokens


@dataclass(frozen=True)
class IndexedLexicalEntry:
    chunk_id: uuid.UUID
    document_id: uuid.UUID
    case_id: uuid.UUID
    document_type: str
    tokens: list[str]


@dataclass(frozen=True)
class BM25SearchHit:
    chunk_id: uuid.UUID
    score: float


class BM25Service:
    """In-memory BM25 index synchronized with and rebuildable from PostgreSQL."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._entries: dict[uuid.UUID, IndexedLexicalEntry] = {}
        self._initialized = False

    def clear(self) -> None:
        with self._lock:
            self._entries.clear()
            self._initialized = False

    def rebuild_from_db(self, db: Session) -> int:
        """Rebuild the lexical index from all INDEXED chunks in PostgreSQL."""
        stmt = (
            select(DocumentChunk, Document.document_type)
            .join(Document, Document.id == DocumentChunk.document_id)
            .where(DocumentChunk.indexing_status == DocumentIndexingStatus.INDEXED)
            .where(Document.indexing_status == DocumentIndexingStatus.INDEXED)
        )
        rows = db.execute(stmt).all()

        new_entries: dict[uuid.UUID, IndexedLexicalEntry] = {}
        for chunk, doc_type in rows:
            doc_type_str = doc_type.value if hasattr(doc_type, "value") else str(doc_type)
            new_entries[chunk.id] = IndexedLexicalEntry(
                chunk_id=chunk.id,
                document_id=chunk.document_id,
                case_id=chunk.case_id,
                document_type=doc_type_str,
                tokens=tokenize_insurance_text(chunk.content),
            )

        with self._lock:
            self._entries = new_entries
            self._initialized = True

        logger.info("BM25 lexical index rebuilt with %d chunks", len(new_entries))
        return len(new_entries)

    def upsert_document_chunks(
        self,
        chunks: list[DocumentChunk],
        *,
        document_type: str,
    ) -> None:
        """Add or update indexed chunks for a document."""
        with self._lock:
            for chunk in chunks:
                self._entries[chunk.id] = IndexedLexicalEntry(
                    chunk_id=chunk.id,
                    document_id=chunk.document_id,
                    case_id=chunk.case_id,
                    document_type=document_type,
                    tokens=tokenize_insurance_text(chunk.content),
                )
            self._initialized = True

    def delete_document(self, document_id: uuid.UUID) -> None:
        """Remove all chunks belonging to document_id from the lexical index."""
        with self._lock:
            to_remove = [
                cid
                for cid, entry in self._entries.items()
                if entry.document_id == document_id
            ]
            for cid in to_remove:
                del self._entries[cid]

    def search(
        self,
        db: Session,
        query: str,
        *,
        case_id: uuid.UUID,
        document_id: uuid.UUID | None = None,
        document_type: str | None = None,
        top_k: int = 20,
    ) -> list[BM25SearchHit]:
        """Run case/document-filtered BM25 search, rebuilding from DB if uninitialized."""
        query_tokens = tokenize_insurance_text(query)
        if not query_tokens:
            return []

        if not self._initialized:
            self.rebuild_from_db(db)

        with self._lock:
            scoped = [
                entry
                for entry in self._entries.values()
                if entry.case_id == case_id
                and (document_id is None or entry.document_id == document_id)
                and (document_type is None or entry.document_type == document_type)
                and entry.tokens
            ]

        if not scoped:
            return []

        corpus = [e.tokens for e in scoped]
        bm25 = BM25Okapi(corpus)
        scores = bm25.get_scores(query_tokens)

        scored_hits: list[BM25SearchHit] = []
        for entry, score in zip(scoped, scores, strict=True):
            # Fallback exact substring match boost when BM25 IDF is 0 on tiny 1-doc corpora
            score_val = float(score)
            if score_val <= 0.0:
                overlap = sum(1 for qt in query_tokens if qt in entry.tokens)
                if overlap > 0:
                    score_val = 0.01 * overlap
            if score_val > 0.0:
                scored_hits.append(BM25SearchHit(chunk_id=entry.chunk_id, score=score_val))

        scored_hits.sort(key=lambda h: h.score, reverse=True)
        return scored_hits[:top_k]


bm25_service = BM25Service()
