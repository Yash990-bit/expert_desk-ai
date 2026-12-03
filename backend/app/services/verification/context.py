"""Verification context builder consuming Phase 3 extractions and optional Phase 4 retrieval."""

import logging
import uuid
from dataclasses import dataclass, field
from datetime import date
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.case import Case
from app.models.document import (
    Document,
    DocumentIndexingStatus,
    DocumentProcessingStatus,
)
from app.services.retrieval import hybrid_retrieval

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class ExtractedFieldRecord:
    """Read-only view of a Phase 3 extracted field with provenance."""

    document_id: uuid.UUID
    original_filename: str
    document_type: str
    field_name: str
    value: Any
    raw_value: str | None
    validation_status: str
    validation_error: str | None
    page_number: int | None
    source_element_id: str | None
    quoted_text: str | None
    source_type: str = "EXTRACTION"


@dataclass
class DocumentContext:
    """Read-only summary of a case document and its extracted fields."""

    document_id: uuid.UUID
    original_filename: str
    document_type: str
    processing_status: DocumentProcessingStatus
    indexing_status: DocumentIndexingStatus
    page_count: int | None
    fields: dict[str, ExtractedFieldRecord] = field(default_factory=dict)


@dataclass
class VerificationContext:
    """Complete read-only verification context for a claim case."""

    case_id: uuid.UUID
    case_number: str
    case_title: str
    case_claim_type: str
    case_vehicle_registration: str
    case_claimant_name: str
    case_accident_date: date
    documents: list[DocumentContext]

    @property
    def completed_documents(self) -> list[DocumentContext]:
        return [
            d
            for d in self.documents
            if d.processing_status == DocumentProcessingStatus.COMPLETED
        ]

    def get_field_records(
        self,
        field_names: str | tuple[str, ...],
        *,
        document_types: set[str] | None = None,
    ) -> list[ExtractedFieldRecord]:
        """Return extracted field records across completed documents."""
        names = (field_names,) if isinstance(field_names, str) else field_names
        records: list[ExtractedFieldRecord] = []
        for doc in self.completed_documents:
            if document_types is not None and doc.document_type not in document_types:
                continue
            for fname in names:
                rec = doc.fields.get(fname)
                if rec is not None and (rec.value is not None or rec.raw_value is not None):
                    records.append(rec)
        return records

    def retrieve_supporting_evidence(
        self,
        db: Session,
        *,
        query: str,
        document_type: str | None = None,
        top_k: int = 2,
    ) -> list[dict[str, Any]]:
        """Optionally query Phase 4 retrieval for indexed policy/claim context."""
        has_indexed = any(
            d.indexing_status == DocumentIndexingStatus.INDEXED for d in self.documents
        )
        if not has_indexed:
            return []
        try:
            res = hybrid_retrieval.retrieve_evidence(
                db,
                query=query,
                case_id=self.case_id,
                document_type=document_type,
                retrieval_mode="hybrid",
                top_k=top_k,
                rerank=False,
            )
            return list(res.get("results") or [])
        except Exception as exc:
            logger.warning(
                "Phase 4 retrieval skipped during verification for case=%s: %s",
                self.case_id,
                exc,
            )
            return []


def build_verification_context(db: Session, claim_case: Case) -> VerificationContext:
    """Load case metadata and Phase 3 document extractions without mutating them."""
    stmt = (
        select(Document)
        .where(Document.case_id == claim_case.id)
        .order_by(Document.created_at.asc())
    )
    docs = list(db.execute(stmt).scalars().all())

    doc_contexts: list[DocumentContext] = []
    for doc in docs:
        doc_type_str = (
            doc.document_type.value
            if hasattr(doc.document_type, "value")
            else str(doc.document_type)
        )
        fields_map: dict[str, ExtractedFieldRecord] = {}

        extraction = (doc.structured_content or {}).get("extraction") or {}
        for item in extraction.get("fields") or []:
            fname = item.get("field_name")
            if not fname:
                continue
            source = item.get("source") or {}
            fields_map[fname] = ExtractedFieldRecord(
                document_id=doc.id,
                original_filename=doc.original_filename,
                document_type=doc_type_str,
                field_name=fname,
                value=item.get("value"),
                raw_value=item.get("raw_value"),
                validation_status=item.get("validation_status", "MISSING"),
                validation_error=item.get("validation_error"),
                page_number=source.get("page_number"),
                source_element_id=source.get("element_id"),
                quoted_text=source.get("text"),
                source_type="EXTRACTION",
            )

        doc_contexts.append(
            DocumentContext(
                document_id=doc.id,
                original_filename=doc.original_filename,
                document_type=doc_type_str,
                processing_status=doc.processing_status,
                indexing_status=doc.indexing_status,
                page_count=doc.page_count,
                fields=fields_map,
            )
        )

    claim_type_str = (
        claim_case.claim_type.value
        if hasattr(claim_case.claim_type, "value")
        else str(claim_case.claim_type)
    )

    return VerificationContext(
        case_id=claim_case.id,
        case_number=claim_case.case_number,
        case_title=claim_case.title,
        case_claim_type=claim_type_str,
        case_vehicle_registration=claim_case.vehicle_registration_number,
        case_claimant_name=claim_case.claimant_name,
        case_accident_date=claim_case.accident_date,
        documents=doc_contexts,
    )
