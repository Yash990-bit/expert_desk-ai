"""Document upload, processing orchestration, access control, and retry services."""

import uuid
from datetime import datetime, timezone

from fastapi import HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from ai_engine.extraction.extractor import extract_structured_fields
from ai_engine.ingestion.classifier import classify_document
from ai_engine.ingestion.docling_parser import parse_pdf_with_docling
from app.core.database import SessionLocal
from app.models.document import Document, DocumentProcessingStatus, DocumentType
from app.models.user import User
from app.repositories import document_repository
from app.services import case_service
from app.services.file_validation_service import validate_pdf_upload
from app.services.storage_service import DocumentStorage, get_document_storage


async def upload_case_document(
    db: Session,
    user: User,
    case_id: uuid.UUID,
    upload: UploadFile,
    storage: DocumentStorage | None = None,
) -> Document:
    """Validate, securely store, and record a PDF document for an authorized case."""
    claim_case = case_service.get_authorized_case(db, user, case_id)
    if not case_service.can_modify_case(user, claim_case):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to upload documents to this case.",
        )

    validated = await validate_pdf_upload(upload)
    doc_id = uuid.uuid4()
    storage_key = f"{doc_id}{validated.file_extension}"
    store = storage or get_document_storage()

    store.save(storage_key, validated.content)
    try:
        doc = Document(
            id=doc_id,
            case_id=claim_case.id,
            uploaded_by=user.id,
            original_filename=validated.original_filename,
            storage_key=storage_key,
            mime_type=validated.mime_type,
            file_extension=validated.file_extension,
            file_size_bytes=validated.file_size_bytes,
            sha256_hash=validated.sha256_hash,
            file_content=validated.content,
            document_type=DocumentType.UNKNOWN,
            processing_status=DocumentProcessingStatus.QUEUED,
        )
        return document_repository.create(db, doc)
    except Exception:
        store.delete(storage_key)
        raise


def process_document_pipeline(
    document_id: uuid.UUID,
    db: Session | None = None,
    storage: DocumentStorage | None = None,
) -> Document | None:
    """Run Docling parsing, classification, and structured extraction for a document."""
    owns_session = db is None
    session = db or SessionLocal()
    store = storage or get_document_storage()

    try:
        doc = document_repository.get_by_id(session, document_id)
        if doc is None:
            return None

        doc.processing_status = DocumentProcessingStatus.PROCESSING
        doc.processing_error = None
        document_repository.save(session, doc)

        try:
            pdf_path = store.resolve_path(doc.storage_key)
        except FileNotFoundError:
            if not doc.file_content:
                raise
            store.save(doc.storage_key, doc.file_content)
            pdf_path = store.resolve_path(doc.storage_key)
        parsed = parse_pdf_with_docling(pdf_path, str(doc.id))

        doc.page_count = parsed["page_count"]
        doc.extracted_text = parsed["extracted_text"]
        doc.processing_status = DocumentProcessingStatus.CLASSIFIED

        classification = classify_document(parsed)
        doc.document_type = DocumentType(classification["document_type"])
        doc.classification_confidence = classification["confidence"]
        document_repository.save(session, doc)

        extraction = extract_structured_fields(
            document_id=str(doc.id),
            document_type=doc.document_type.value,
            structured_doc=parsed,
        )
        doc.processing_status = DocumentProcessingStatus.EXTRACTED

        doc.structured_content = {
            "layout": {
                "page_count": parsed["page_count"],
                "elements": parsed["elements"],
                "tables": parsed["tables"],
            },
            "classification": classification,
            "extraction": extraction,
        }
        doc.extraction_metadata = parsed["metadata"]
        doc.processing_status = DocumentProcessingStatus.COMPLETED
        doc.processed_at = datetime.now(timezone.utc)
        return document_repository.save(session, doc)

    except Exception as exc:
        session.rollback()
        failed_doc = document_repository.get_by_id(session, document_id)
        if failed_doc is not None:
            failed_doc.processing_status = DocumentProcessingStatus.FAILED
            failed_doc.processing_error = str(exc)[:1000]
            document_repository.save(session, failed_doc)
        return failed_doc
    finally:
        if owns_session:
            session.close()


def get_authorized_document(
    db: Session, user: User, document_id: uuid.UUID
) -> Document:
    """Retrieve a document only if the user is authorized to access its parent case."""
    doc = document_repository.get_by_id(db, document_id)
    if doc is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found.",
        )
    case_service.get_authorized_case(db, user, doc.case_id)
    return doc


def prepare_retry(db: Session, user: User, document_id: uuid.UUID) -> Document:
    """Validate permissions and reset a document for reprocessing."""
    doc = get_authorized_document(db, user, document_id)
    claim_case = case_service.get_authorized_case(db, user, doc.case_id)
    if not case_service.can_modify_case(user, claim_case):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You do not have permission to retry processing for this document.",
        )
    doc.processing_status = DocumentProcessingStatus.QUEUED
    doc.processing_error = None
    return document_repository.save(db, doc)
