"""Local CPU-compatible cross-encoder reranking service."""

import asyncio
import logging
import threading
from typing import Any

from sentence_transformers import CrossEncoder

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class RerankerServiceError(Exception):
    """Raised when cross-encoder reranking fails and fallback is disabled."""


class LocalRerankerService:
    """Thread-safe lazy singleton wrapper around SentenceTransformers CrossEncoder."""

    def __init__(self) -> None:
        self._lock = threading.Lock()
        self._model: CrossEncoder | None = None
        self._loaded_model_id: str | None = None

    def _get_model(self) -> CrossEncoder:
        settings = get_settings()
        model_source = settings.RERANKER_MODEL_PATH.strip() or settings.RERANKER_MODEL_NAME

        with self._lock:
            if self._model is not None and self._loaded_model_id == model_source:
                return self._model

            try:
                logger.info(
                    "Loading local cross-encoder reranker '%s' on device '%s'",
                    model_source,
                    settings.EMBEDDING_DEVICE,
                )
                model = CrossEncoder(model_source, device=settings.EMBEDDING_DEVICE)
                self._model = model
                self._loaded_model_id = model_source
                return self._model
            except Exception as exc:
                logger.exception("Failed to load reranker model '%s'", model_source)
                raise RerankerServiceError(
                    f"Unable to load reranker model '{model_source}': {exc}"
                ) from exc

    def rerank(
        self,
        query: str,
        candidates: list[dict[str, Any]],
        *,
        top_k: int,
        enabled: bool = True,
    ) -> tuple[list[dict[str, Any]], bool, str | None]:
        """Score query-passage pairs and reorder candidates by rerank_score."""
        settings = get_settings()
        if not enabled or not settings.RERANKER_ENABLED:
            return candidates[:top_k], False, "Reranking disabled."

        if not candidates:
            return [], False, None

        try:
            model = self._get_model()
            pairs = [(query, c["retrieved_text"]) for c in candidates]
            scores = model.predict(pairs, show_progress_bar=False)
            scored = []
            for cand, score in zip(candidates, scores, strict=True):
                updated = dict(cand)
                updated["rerank_score"] = float(score)
                updated["reranked"] = True
                scored.append(updated)
            scored.sort(key=lambda item: item["rerank_score"], reverse=True)
            return scored[:top_k], True, None
        except Exception as exc:
            logger.warning("Cross-encoder reranking failed: %s", exc)
            if settings.RERANKER_FALLBACK_TO_RRF:
                return (
                    candidates[:top_k],
                    False,
                    f"Reranker unavailable; fell back to initial ranking ({exc}).",
                )
            raise RerankerServiceError(f"Reranking failed: {exc}") from exc

    async def rerank_async(
        self,
        query: str,
        candidates: list[dict[str, Any]],
        *,
        top_k: int,
        enabled: bool = True,
    ) -> tuple[list[dict[str, Any]], bool, str | None]:
        return await asyncio.to_thread(
            self.rerank, query, candidates, top_k=top_k, enabled=enabled
        )


reranker_service = LocalRerankerService()
