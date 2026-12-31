"""Document upload, status, extraction, retry, and download API routes."""

import uuid

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    File,
    HTTPException,
    Query,
    Response,
    UploadFile,
    status,
)
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.repositories import document_repository
from app.schemas.document import (
    DocumentDetailResponse,
    DocumentExtractionResponse,
    DocumentListResponse,
    DocumentResponse,
    DocumentStatusResponse,
)
from app.services import case_service, document_service
from app.services.storage_service import get_document_storage

router = APIRouter(tags=["Documents"])


@router.post(
    "/cases/{case_id}/documents",
    response_model=DocumentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Upload a PDF document to an authorized claim case",
)
async def upload_document(
    case_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentResponse:
    """Validate, store, and queue a PDF document for Docling processing."""
    doc = await document_service.upload_case_document(db, current_user, case_id, file)
    background_tasks.add_task(document_service.process_document_pipeline, doc.id)
    return DocumentResponse.model_validate(doc)


@router.get(
    "/cases/{case_id}/documents",
    response_model=DocumentListResponse,
    summary="List documents attached to an authorized claim case",
)
def list_case_documents(
    case_id: uuid.UUID,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentListResponse:
    """List paginated documents for an authorized case."""
    case_service.get_authorized_case(db, current_user, case_id)
    items, total, total_pages = document_repository.list_by_case(
        db, case_id=case_id, page=page, page_size=page_size
    )
    return DocumentListResponse(
        items=[DocumentResponse.model_validate(d) for d in items],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get(
    "/documents/{document_id}",
    response_model=DocumentDetailResponse,
    summary="Retrieve metadata and extracted text for a document",
)
def get_document_detail(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentDetailResponse:
    """Return document metadata and extracted text if authorized."""
    doc = document_service.get_authorized_document(db, current_user, document_id)
    return DocumentDetailResponse.model_validate(doc)


@router.get(
    "/documents/{document_id}/status",
    response_model=DocumentStatusResponse,
    summary="Retrieve processing status of a document",
)
def get_document_status(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentStatusResponse:
    """Return current processing status and error details if any."""
    doc = document_service.get_authorized_document(db, current_user, document_id)
    return DocumentStatusResponse.model_validate(doc)


@router.get(
    "/documents/{document_id}/extraction",
    response_model=DocumentExtractionResponse,
    summary="Retrieve classification, structured extraction, and provenance for a document",
)
def get_document_extraction(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentExtractionResponse:
    """Return structured extraction output and source provenance."""
    doc = document_service.get_authorized_document(db, current_user, document_id)
    return DocumentExtractionResponse(
        document_id=doc.id,
        case_id=doc.case_id,
        original_filename=doc.original_filename,
        document_type=doc.document_type,
        classification_confidence=doc.classification_confidence,
        processing_status=doc.processing_status,
        page_count=doc.page_count,
        extracted_text=doc.extracted_text,
        structured_content=doc.structured_content,
        extraction_metadata=doc.extraction_metadata,
        processing_error=doc.processing_error,
        processed_at=doc.processed_at,
    )


@router.post(
    "/documents/{document_id}/retry",
    response_model=DocumentStatusResponse,
    status_code=status.HTTP_202_ACCEPTED,
    summary="Retry document processing",
)
def retry_document_processing(
    document_id: uuid.UUID,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> DocumentStatusResponse:
    """Re-queue a document for Docling parsing and extraction."""
    doc = document_service.prepare_retry(db, current_user, document_id)
    background_tasks.add_task(document_service.process_document_pipeline, doc.id)
    return DocumentStatusResponse.model_validate(doc)


@router.get(
    "/documents/{document_id}/download",
    summary="Download the original uploaded PDF document",
)
def download_document(
    document_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> Response:
    """Stream the stored PDF bytes for an authorized user."""
    doc = document_service.get_authorized_document(db, current_user, document_id)
    storage = get_document_storage()
    try:
        content = storage.read(doc.storage_key)
    except FileNotFoundError as exc:
        if not doc.file_content:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Document file content is unavailable.",
            ) from exc
        storage.save(doc.storage_key, doc.file_content)
        content = doc.file_content
    safe_download_name = doc.original_filename.replace('"', "")
    return Response(
        content=content,
        media_type=doc.mime_type,
        headers={
            "Content-Disposition": f'attachment; filename="{safe_download_name}"',
            "X-Content-Type-Options": "nosniff",
        },
    )
