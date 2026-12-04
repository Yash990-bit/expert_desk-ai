"""Qdrant vector store client with case/document filtering and idempotent upserts."""

import logging
import uuid
from dataclasses import dataclass
from typing import Any

from qdrant_client import QdrantClient
from qdrant_client.http import models as qmodels

from app.core.config import get_settings
from app.services.retrieval.chunking_service import ChunkCandidate

logger = logging.getLogger(__name__)


class VectorStoreError(Exception):
    """Raised when Qdrant is unreachable or collection configuration is incompatible."""


@dataclass(frozen=True)
class DenseSearchHit:
    """Single dense retrieval candidate from Qdrant."""

    chunk_id: uuid.UUID
    score: float
    payload: dict[str, Any]


class QdrantVectorStore:
    """Wrapper around QdrantClient for chunk indexing and case-scoped vector search."""

    def _client(self) -> QdrantClient:
        settings = get_settings()
        return QdrantClient(
            url=settings.QDRANT_URL,
            api_key=settings.QDRANT_API_KEY or None,
            timeout=10.0,
        )

    def ensure_collection(self) -> None:
        """Create the Qdrant collection if absent and verify its vector dimension."""
        settings = get_settings()
        name = settings.QDRANT_COLLECTION_NAME
        client = self._client()
        try:
            collections = client.get_collections().collections
            exists = any(c.name == name for c in collections)
            if not exists:
                client.create_collection(
                    collection_name=name,
                    vectors_config=qmodels.VectorParams(
                        size=settings.EMBEDDING_DIMENSION,
                        distance=qmodels.Distance.COSINE,
                    ),
                )
                logger.info(
                    "Created Qdrant collection '%s' (dim=%d, distance=COSINE)",
                    name,
                    settings.EMBEDDING_DIMENSION,
                )
                return

            info = client.get_collection(collection_name=name)
            vectors_cfg = info.config.params.vectors
            actual_size = getattr(vectors_cfg, "size", None)
            if actual_size is not None and actual_size != settings.EMBEDDING_DIMENSION:
                raise VectorStoreError(
                    f"Qdrant collection '{name}' dimension ({actual_size}) does not match "
                    f"EMBEDDING_DIMENSION ({settings.EMBEDDING_DIMENSION})."
                )
        except VectorStoreError:
            raise
        except Exception as exc:
            logger.exception("Qdrant ensure_collection failed")
            raise VectorStoreError(f"Qdrant unavailable: {exc}") from exc

    def upsert_chunks(
        self,
        chunks: list[ChunkCandidate],
        vectors: list[list[float]],
        *,
        document_type: str,
        embedding_model: str,
    ) -> None:
        """Idempotently upsert chunk vectors and minimal provenance payload."""
        if len(chunks) != len(vectors):
            raise ValueError("Chunks and vectors length mismatch.")
        if not chunks:
            return

        self.ensure_collection()
        settings = get_settings()
        client = self._client()

        points = [
            qmodels.PointStruct(
                id=str(chunk.id),
                vector=vec,
                payload={
                    "chunk_id": str(chunk.id),
                    "document_id": str(chunk.document_id),
                    "case_id": str(chunk.case_id),
                    "document_type": document_type,
                    "page_start": chunk.page_start,
                    "page_end": chunk.page_end,
                    "chunk_type": chunk.chunk_type,
                    "content_hash": chunk.content_hash,
                    "embedding_model": embedding_model,
                },
            )
            for chunk, vec in zip(chunks, vectors, strict=True)
        ]
        try:
            client.upsert(
                collection_name=settings.QDRANT_COLLECTION_NAME,
                points=points,
                wait=True,
            )
        except Exception as exc:
            logger.exception("Qdrant upsert failed")
            raise VectorStoreError(f"Qdrant upsert failed: {exc}") from exc

    def search(
        self,
        query_vector: list[float],
        *,
        case_id: uuid.UUID,
        document_id: uuid.UUID | None = None,
        document_type: str | None = None,
        top_k: int = 20,
    ) -> list[DenseSearchHit]:
        """Search Qdrant with mandatory case_id filter applied at query time."""
        settings = get_settings()
        client = self._client()

        must_conditions: list[qmodels.Condition] = [
            qmodels.FieldCondition(
                key="case_id",
                match=qmodels.MatchValue(value=str(case_id)),
            )
        ]
        if document_id is not None:
            must_conditions.append(
                qmodels.FieldCondition(
                    key="document_id",
                    match=qmodels.MatchValue(value=str(document_id)),
                )
            )
        if document_type is not None:
            must_conditions.append(
                qmodels.FieldCondition(
                    key="document_type",
                    match=qmodels.MatchValue(value=document_type),
                )
            )

        try:
            if not client.collection_exists(settings.QDRANT_COLLECTION_NAME):
                return []
            response = client.query_points(
                collection_name=settings.QDRANT_COLLECTION_NAME,
                query=query_vector,
                query_filter=qmodels.Filter(must=must_conditions),
                limit=top_k,
                with_payload=True,
            )
            hits: list[DenseSearchHit] = []
            for pt in response.points:
                payload = dict(pt.payload or {})
                cid = uuid.UUID(str(payload.get("chunk_id") or pt.id))
                hits.append(
                    DenseSearchHit(
                        chunk_id=cid,
                        score=float(pt.score),
                        payload=payload,
                    )
                )
            return hits
        except Exception as exc:
            logger.exception("Qdrant search failed")
            raise VectorStoreError(f"Qdrant search failed: {exc}") from exc

    def delete_by_document(self, document_id: uuid.UUID) -> None:
        """Delete all Qdrant points belonging to document_id."""
        settings = get_settings()
        client = self._client()
        try:
            if not client.collection_exists(settings.QDRANT_COLLECTION_NAME):
                return
            client.delete(
                collection_name=settings.QDRANT_COLLECTION_NAME,
                points_selector=qmodels.FilterSelector(
                    filter=qmodels.Filter(
                        must=[
                            qmodels.FieldCondition(
                                key="document_id",
                                match=qmodels.MatchValue(value=str(document_id)),
                            )
                        ]
                    )
                ),
                wait=True,
            )
        except Exception as exc:
            logger.exception("Qdrant delete_by_document failed")
            raise VectorStoreError(f"Qdrant deletion failed: {exc}") from exc

    def health_check(self) -> bool:
        """Return True if Qdrant responds."""
        try:
            self._client().get_collections()
            return True
        except Exception:
            return False


vector_store = QdrantVectorStore()
