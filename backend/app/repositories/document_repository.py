"""Database operations for Document entities."""

import math
import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.document import Document


def get_by_id(db: Session, document_id: uuid.UUID) -> Document | None:
    """Fetch a document by UUID."""
    return db.get(Document, document_id)


def list_by_case(
    db: Session,
    *,
    case_id: uuid.UUID,
    page: int = 1,
    page_size: int = 20,
) -> tuple[list[Document], int, int]:
    """List documents for a case with pagination."""
    base_stmt = select(Document).where(Document.case_id == case_id)
    total = int(
        db.execute(select(func.count()).select_from(base_stmt.subquery())).scalar_one()
    )
    offset = (page - 1) * page_size
    items_stmt = (
        base_stmt.order_by(Document.created_at.desc()).offset(offset).limit(page_size)
    )
    items = list(db.execute(items_stmt).scalars().all())
    total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
    return items, total, total_pages


def create(db: Session, document: Document) -> Document:
    """Persist a new Document record."""
    db.add(document)
    db.commit()
    db.refresh(document)
    return document


def save(db: Session, document: Document) -> Document:
    """Commit updates to an existing Document record."""
    db.add(document)
    db.commit()
    db.refresh(document)
    return document
