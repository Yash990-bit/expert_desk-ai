"""Database operations for Case entities."""

import math
import secrets
import uuid
from datetime import datetime, timezone

from sqlalchemy import Select, func, or_, select
from sqlalchemy.orm import Session

from app.models.case import Case, CaseStatus, ClaimType
from app.models.user import User, UserRole


def _apply_access_filter(stmt: Select[tuple[Case]], user: User) -> Select[tuple[Case]]:
    """Restrict case queries according to the user's role and ownership."""
    if user.role == UserRole.ADMIN:
        return stmt
    if user.role == UserRole.SENIOR_REVIEWER:
        return stmt.where(
            or_(
                Case.assigned_to == user.id,
                Case.created_by == user.id,
                Case.status.in_([CaseStatus.NEEDS_REVIEW, CaseStatus.ESCALATED]),
            )
        )
    return stmt.where(
        or_(
            Case.created_by == user.id,
            Case.assigned_to == user.id,
        )
    )


def generate_unique_case_number(db: Session) -> str:
    """Generate a unique human-readable case number (CLM-YYYYMMDD-XXXXXX)."""
    date_part = datetime.now(timezone.utc).strftime("%Y%m%d")
    for _ in range(10):
        suffix = secrets.token_hex(3).upper()
        candidate = f"CLM-{date_part}-{suffix}"
        exists = db.execute(
            select(Case.id).where(Case.case_number == candidate)
        ).scalar_one_or_none()
        if exists is None:
            return candidate
    raise RuntimeError("Failed to generate a unique case number.")


def get_by_id(db: Session, case_id: uuid.UUID) -> Case | None:
    """Fetch a non-deleted case by UUID."""
    stmt = select(Case).where(Case.id == case_id, Case.is_deleted.is_(False))
    return db.execute(stmt).scalar_one_or_none()


def list_cases(
    db: Session,
    *,
    user: User,
    search: str | None = None,
    status_filter: CaseStatus | None = None,
    claim_type: ClaimType | None = None,
    sort_order: str = "desc",
    page: int = 1,
    page_size: int = 10,
) -> tuple[list[Case], int, int]:
    """List authorized cases with filtering, search, sorting, and pagination."""
    base_stmt = select(Case).where(Case.is_deleted.is_(False))
    base_stmt = _apply_access_filter(base_stmt, user)

    if status_filter is not None:
        base_stmt = base_stmt.where(Case.status == status_filter)
    if claim_type is not None:
        base_stmt = base_stmt.where(Case.claim_type == claim_type)
    if search:
        term = f"%{search.strip()}%"
        base_stmt = base_stmt.where(
            or_(
                Case.case_number.ilike(term),
                Case.title.ilike(term),
                Case.claimant_name.ilike(term),
                Case.vehicle_registration_number.ilike(term),
            )
        )

    count_stmt = select(func.count()).select_from(base_stmt.subquery())
    total = int(db.execute(count_stmt).scalar_one())

    order_col = Case.created_at.asc() if sort_order == "asc" else Case.created_at.desc()
    offset = (page - 1) * page_size
    items_stmt = base_stmt.order_by(order_col).offset(offset).limit(page_size)
    items = list(db.execute(items_stmt).scalars().all())

    total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
    return items, total, total_pages


def get_dashboard_summary(
    db: Session, user: User
) -> tuple[int, dict[str, int], list[Case]]:
    """Compute accessible case counts by status and recent cases for dashboard."""
    base_stmt = select(Case).where(Case.is_deleted.is_(False))
    base_stmt = _apply_access_filter(base_stmt, user)

    status_counts_stmt = (
        select(Case.status, func.count(Case.id))
        .where(Case.is_deleted.is_(False))
    )
    if user.role == UserRole.SENIOR_REVIEWER:
        status_counts_stmt = status_counts_stmt.where(
            or_(
                Case.assigned_to == user.id,
                Case.created_by == user.id,
                Case.status.in_([CaseStatus.NEEDS_REVIEW, CaseStatus.ESCALATED]),
            )
        )
    elif user.role == UserRole.CLAIMS_PROCESSOR:
        status_counts_stmt = status_counts_stmt.where(
            or_(
                Case.created_by == user.id,
                Case.assigned_to == user.id,
            )
        )
    status_counts_stmt = status_counts_stmt.group_by(Case.status)

    by_status: dict[str, int] = {s.value: 0 for s in CaseStatus}
    total = 0
    for row_status, cnt in db.execute(status_counts_stmt).all():
        key = row_status.value if isinstance(row_status, CaseStatus) else str(row_status)
        by_status[key] = int(cnt)
        total += int(cnt)

    recent_stmt = base_stmt.order_by(Case.created_at.desc()).limit(5)
    recent_cases = list(db.execute(recent_stmt).scalars().all())
    return total, by_status, recent_cases


def create(db: Session, case: Case) -> Case:
    """Persist a new Case record."""
    db.add(case)
    db.commit()
    db.refresh(case)
    return case


def save(db: Session, case: Case) -> Case:
    """Commit updates to an existing Case record."""
    db.add(case)
    db.commit()
    db.refresh(case)
    return case
