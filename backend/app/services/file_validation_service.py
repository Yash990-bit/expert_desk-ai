"""File validation utilities for secure PDF uploads."""

import hashlib
import re
from dataclasses import dataclass
from pathlib import Path

import pypdfium2 as pdfium
from fastapi import HTTPException, UploadFile, status

from app.core.config import get_settings

ALLOWED_EXTENSIONS = {".pdf"}
ALLOWED_MIME_TYPES = {"application/pdf", "application/x-pdf"}


@dataclass(frozen=True)
class ValidatedUpload:
    """Validated file metadata and bytes ready for secure storage."""

    original_filename: str
    mime_type: str
    file_extension: str
    file_size_bytes: int
    sha256_hash: str
    content: bytes


def sanitize_filename(raw_filename: str | None) -> str:
    """Validate and sanitize an uploaded filename against path traversal."""
    if not raw_filename or not raw_filename.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Filename is required.",
        )

    if ".." in raw_filename or "/" in raw_filename or "\\" in raw_filename:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid filename: path traversal characters are not allowed.",
        )

    cleaned = re.sub(r"[\x00-\x1f\x7f]", "", raw_filename).strip()
    if not cleaned:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Filename is invalid.",
        )
    return cleaned[:255]


async def validate_pdf_upload(upload: UploadFile) -> ValidatedUpload:
    """Read and strictly validate an uploaded PDF file."""
    settings = get_settings()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024

    safe_name = sanitize_filename(upload.filename)
    ext = Path(safe_name).suffix.lower()
    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="Unsupported file extension. Only .pdf files are accepted.",
        )

    content_type = (upload.content_type or "").split(";")[0].strip().lower()
    if content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail=f"Unsupported media type '{content_type or 'unknown'}'. Expected application/pdf.",
        )

    chunks: list[bytes] = []
    total_size = 0
    chunk_size = 1024 * 1024  # 1 MB chunks
    while True:
        chunk = await upload.read(chunk_size)
        if not chunk:
            break
        total_size += len(chunk)
        if total_size > max_bytes:
            raise HTTPException(
                status_code=status.HTTP_413_CONTENT_TOO_LARGE,
                detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
            )
        chunks.append(chunk)

    if total_size == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    content = b"".join(chunks)

    if not content.lstrip().startswith(b"%PDF-"):
        raise HTTPException(
            status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE,
            detail="File content does not match a valid PDF header.",
        )

    try:
        pdf_doc = pdfium.PdfDocument(content)
        page_count = len(pdf_doc)
        pdf_doc.close()
        if page_count < 1:
            raise ValueError("PDF has no pages.")
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Malformed or unreadable PDF document.",
        ) from exc

    sha256_hash = hashlib.sha256(content).hexdigest()

    return ValidatedUpload(
        original_filename=safe_name,
        mime_type="application/pdf",
        file_extension=ext,
        file_size_bytes=total_size,
        sha256_hash=sha256_hash,
        content=content,
    )
