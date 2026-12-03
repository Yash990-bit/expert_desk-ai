"""Structure-aware chunking service consuming Phase 3 Docling output."""

import hashlib
import re
import uuid
from dataclasses import dataclass
from typing import Any

from app.core.config import get_settings

_SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?])\s+")


@dataclass(frozen=True)
class ChunkCandidate:
    """Normalized chunk ready for persistence, embedding, and indexing."""

    id: uuid.UUID
    document_id: uuid.UUID
    case_id: uuid.UUID
    chunk_index: int
    content: str
    content_hash: str
    token_count: int
    page_start: int | None
    page_end: int | None
    source_element_ids: list[str]
    chunk_type: str
    heading_context: str | None
    metadata: dict[str, Any]


def _count_tokens(text: str) -> int:
    return len(text.split())


def _split_long_text(
    text: str, max_tokens: int, overlap_tokens: int
) -> list[str]:
    """Split text into overlapping segments respecting sentence boundaries when possible."""
    sentences = [s.strip() for s in _SENTENCE_SPLIT_RE.split(text) if s.strip()]
    if not sentences:
        return []

    segments: list[str] = []
    current_words: list[str] = []

    for sent in sentences:
        sent_words = sent.split()
        if len(sent_words) > max_tokens:
            if current_words:
                segments.append(" ".join(current_words))
                current_words = []
            step = max(1, max_tokens - overlap_tokens)
            for start in range(0, len(sent_words), step):
                part = sent_words[start : start + max_tokens]
                if part:
                    segments.append(" ".join(part))
            continue

        if len(current_words) + len(sent_words) > max_tokens and current_words:
            segments.append(" ".join(current_words))
            overlap = current_words[-overlap_tokens:] if overlap_tokens > 0 else []
            current_words = overlap + sent_words
        else:
            current_words.extend(sent_words)

    if current_words:
        segments.append(" ".join(current_words))

    return segments


def build_document_chunks(
    *,
    document_id: uuid.UUID,
    case_id: uuid.UUID,
    document_type: str,
    original_filename: str,
    structured_content: dict[str, Any] | None,
    extracted_text: str | None,
    chunk_size: int | None = None,
    chunk_overlap: int | None = None,
) -> list[ChunkCandidate]:
    """Generate deterministic, provenance-preserving chunks from Phase 3 output."""
    settings = get_settings()
    target_size = chunk_size or settings.RETRIEVAL_CHUNK_SIZE
    overlap = chunk_overlap if chunk_overlap is not None else settings.RETRIEVAL_CHUNK_OVERLAP

    layout = (structured_content or {}).get("layout") or {}
    elements: list[dict[str, Any]] = layout.get("elements") or []
    tables: list[dict[str, Any]] = layout.get("tables") or []

    raw_blocks: list[dict[str, Any]] = []
    current_heading: str | None = None

    # 1. Group text elements under headings
    buf_texts: list[str] = []
    buf_ids: list[str] = []
    buf_pages: list[int] = []
    buf_bboxes: list[list[float]] = []
    buf_tokens = 0

    def _flush_buffer() -> None:
        nonlocal buf_texts, buf_ids, buf_pages, buf_bboxes, buf_tokens
        if not buf_texts:
            return
        combined = "\n".join(buf_texts).strip()
        if combined:
            raw_blocks.append(
                {
                    "text": combined,
                    "chunk_type": "section",
                    "heading_context": current_heading,
                    "element_ids": list(buf_ids),
                    "pages": list(buf_pages),
                    "bboxes": list(buf_bboxes),
                }
            )
        buf_texts = []
        buf_ids = []
        buf_pages = []
        buf_bboxes = []
        buf_tokens = 0

    for el in elements:
        text = (el.get("text") or "").strip()
        if not text:
            continue
        el_type = (el.get("element_type") or "text").lower()
        el_id = str(el.get("element_id") or "")
        page_no = el.get("page_number")
        bbox = el.get("bounding_box")

        is_heading = any(k in el_type for k in ("header", "title", "heading"))
        if is_heading:
            _flush_buffer()
            current_heading = text
            buf_texts.append(text)
            if el_id:
                buf_ids.append(el_id)
            if isinstance(page_no, int):
                buf_pages.append(page_no)
            if isinstance(bbox, list):
                buf_bboxes.append(bbox)
            buf_tokens += _count_tokens(text)
            continue

        t_count = _count_tokens(text)
        if buf_tokens + t_count > target_size and buf_texts:
            _flush_buffer()
            if current_heading:
                buf_texts.append(current_heading)
                buf_tokens = _count_tokens(current_heading)

        buf_texts.append(text)
        if el_id:
            buf_ids.append(el_id)
        if isinstance(page_no, int):
            buf_pages.append(page_no)
        if isinstance(bbox, list):
            buf_bboxes.append(bbox)
        buf_tokens += t_count

    _flush_buffer()

    # 2. Convert tables into header-paired row chunks
    for tbl in tables:
        tbl_id = str(tbl.get("table_id") or "table")
        tbl_page = tbl.get("page_number")
        tbl_bbox = tbl.get("bounding_box")
        headers: list[str] = [str(h).strip() for h in (tbl.get("headers") or [])]
        rows: list[list[str]] = tbl.get("rows") or []

        for r_idx, row in enumerate(rows, start=1):
            pairs: list[str] = []
            for c_idx, cell in enumerate(row):
                cell_str = str(cell).strip()
                if not cell_str:
                    continue
                if c_idx < len(headers) and headers[c_idx]:
                    pairs.append(f"{headers[c_idx]}: {cell_str}")
                else:
                    pairs.append(cell_str)
            if not pairs:
                continue
            row_text = " | ".join(pairs)
            raw_blocks.append(
                {
                    "text": row_text,
                    "chunk_type": "table_row",
                    "heading_context": f"Table {tbl_id}",
                    "element_ids": [f"{tbl_id}:row-{r_idx}"],
                    "pages": [tbl_page] if isinstance(tbl_page, int) else [],
                    "bboxes": [tbl_bbox] if isinstance(tbl_bbox, list) else [],
                }
            )

    # 3. Fallback to extracted_text if no layout elements/tables were present
    if not raw_blocks and extracted_text and extracted_text.strip():
        for seg in _split_long_text(extracted_text.strip(), target_size, overlap):
            raw_blocks.append(
                {
                    "text": seg,
                    "chunk_type": "text",
                    "heading_context": None,
                    "element_ids": [],
                    "pages": [],
                    "bboxes": [],
                }
            )

    # 4. Normalize, split oversized blocks, deduplicate, and assign deterministic UUIDs
    chunks: list[ChunkCandidate] = []
    seen_hashes: set[str] = set()
    chunk_index = 0

    for block in raw_blocks:
        text = block["text"].strip()
        if not text:
            continue

        parts = (
            _split_long_text(text, target_size, overlap)
            if _count_tokens(text) > target_size
            else [text]
        )

        for part in parts:
            cleaned = part.strip()
            if not cleaned:
                continue
            content_hash = hashlib.sha256(cleaned.encode("utf-8")).hexdigest()
            if content_hash in seen_hashes:
                continue
            seen_hashes.add(content_hash)

            pages = block["pages"]
            page_start = min(pages) if pages else None
            page_end = max(pages) if pages else None
            chunk_id = uuid.uuid5(
                uuid.NAMESPACE_URL,
                f"{document_id}:{chunk_index}:{content_hash}",
            )

            chunks.append(
                ChunkCandidate(
                    id=chunk_id,
                    document_id=document_id,
                    case_id=case_id,
                    chunk_index=chunk_index,
                    content=cleaned,
                    content_hash=content_hash,
                    token_count=_count_tokens(cleaned),
                    page_start=page_start,
                    page_end=page_end,
                    source_element_ids=block["element_ids"],
                    chunk_type=block["chunk_type"],
                    heading_context=block["heading_context"],
                    metadata={
                        "document_type": document_type,
                        "original_filename": original_filename,
                        "bounding_boxes": block["bboxes"][:3] if block["bboxes"] else [],
                    },
                )
            )
            chunk_index += 1

    return chunks
