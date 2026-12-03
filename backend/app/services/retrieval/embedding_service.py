"""Local CPU-compatible embedding service using Sentence Transformers."""

import asyncio
import logging
import threading
from typing import Sequence

from sentence_transformers import SentenceTransformer

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class EmbeddingServiceError(Exception):
    """Raised when the local embedding model cannot load or produce valid vectors."""


class LocalEmbeddingService:
    """Thread-safe lazy singleton wrapper around SentenceTransformer."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._model: SentenceTransformer | None = None
        self._loaded_model_id: str | None = None

    def _get_model(self) -> SentenceTransformer:
        settings = get_settings()
        model_source = settings.EMBEDDING_MODEL_PATH.strip() or settings.EMBEDDING_MODEL_NAME

        with self._lock:
            if self._model is not None and self._loaded_model_id == model_source:
                return self._model

            try:
                logger.info(
                    "Loading local embedding model '%s' on device '%s'",
                    model_source,
                    settings.EMBEDDING_DEVICE,
                )
                model = SentenceTransformer(model_source, device=settings.EMBEDDING_DEVICE)
                actual_dim = model.get_sentence_embedding_dimension()
                if actual_dim != settings.EMBEDDING_DIMENSION:
                    raise EmbeddingServiceError(
                        f"Configured EMBEDDING_DIMENSION ({settings.EMBEDDING_DIMENSION}) "
                        f"does not match model dimension ({actual_dim})."
                    )
                self._model = model
                self._loaded_model_id = model_source
                return self._model
            except EmbeddingServiceError:
                raise
            except Exception as exc:
                logger.exception("Failed to load embedding model '%s'", model_source)
                raise EmbeddingServiceError(
                    f"Unable to load embedding model '{model_source}': {exc}"
                ) from exc

    def embed_documents(self, texts: Sequence[str]) -> list[list[float]]:
        """Generate normalized dense vectors for document chunks."""
        cleaned = [t.strip() for t in texts]
        if not cleaned or any(not t for t in cleaned):
            raise EmbeddingServiceError("Cannot embed empty document texts.")

        settings = get_settings()
        model = self._get_model()
        try:
            vectors = model.encode(
                cleaned,
                batch_size=settings.EMBEDDING_BATCH_SIZE,
                normalize_embeddings=True,
                show_progress_bar=False,
            )
            return [vec.tolist() for vec in vectors]
        except Exception as exc:
            logger.exception("Document embedding generation failed")
            raise EmbeddingServiceError(f"Embedding generation failed: {exc}") from exc

    def embed_query(self, query: str) -> list[float]:
        """Generate a normalized dense vector for a search query."""
        cleaned = query.strip()
        if not cleaned:
            raise EmbeddingServiceError("Cannot embed an empty query.")

        model = self._get_model()
        try:
            vec = model.encode(
                [cleaned],
                normalize_embeddings=True,
                show_progress_bar=False,
            )[0]
            return vec.tolist()
        except Exception as exc:
            logger.exception("Query embedding generation failed")
            raise EmbeddingServiceError(f"Query embedding failed: {exc}") from exc

    async def embed_documents_async(self, texts: Sequence[str]) -> list[list[float]]:
        return await asyncio.to_thread(self.embed_documents, texts)

    async def embed_query_async(self, query: str) -> list[float]:
        return await asyncio.to_thread(self.embed_query, query)


embedding_service = LocalEmbeddingService()
