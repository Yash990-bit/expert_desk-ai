"""Authenticated Phase 5 verification API routes."""

import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.schemas.verification import (
    VerificationLatestResponse,
    VerificationRuleInfo,
    VerificationRunHistoryItem,
    VerificationRunResponse,
)
from app.services import case_service
from app.services.verification import engine
from app.services.verification.rules.core_rules import build_default_rule_registry

router = APIRouter(prefix="/cases/{case_id}/verification", tags=["Verification"])


@router.post(
    "/run",
    response_model=VerificationRunResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Execute deterministic verification rules for an authorized case",
)
def run_verification(
    case_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VerificationRunResponse:
    """Run all registered verification rules and persist results + evidence."""
    run = engine.run_case_verification(db, current_user, case_id)
    return VerificationRunResponse.model_validate(run)


@router.get(
    "",
    response_model=VerificationLatestResponse,
    summary="Get latest verification run and run history for an authorized case",
)
def get_latest_verification(
    case_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VerificationLatestResponse:
    """Return latest verification run (if any) and historical runs."""
    latest, history = engine.get_latest_and_history(db, current_user, case_id)
    return VerificationLatestResponse(
        case_id=case_id,
        latest_run=(
            VerificationRunResponse.model_validate(latest) if latest is not None else None
        ),
        history=[VerificationRunHistoryItem.model_validate(h) for h in history],
    )


@router.get(
    "/rules",
    response_model=list[VerificationRuleInfo],
    summary="List registered verification rules",
)
def list_verification_rules(
    case_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> list[VerificationRuleInfo]:
    """List available deterministic verification rules for an authorized case."""
    case_service.get_authorized_case(db, current_user, case_id)
    registry = build_default_rule_registry()
    return [
        VerificationRuleInfo(
            rule_id=r.rule_id,
            rule_name=r.rule_name,
            rule_version=r.rule_version,
            category=r.category,
            severity=r.severity,
            description=r.description,
            required_fields=list(r.required_fields),
        )
        for r in registry.list_rules()
    ]


@router.get(
    "/{run_id}",
    response_model=VerificationRunResponse,
    summary="Retrieve a specific historical verification run",
)
def get_verification_run_detail(
    case_id: uuid.UUID,
    run_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> VerificationRunResponse:
    """Return a specific verification run belonging to the authorized case."""
    run = engine.get_verification_run(db, current_user, case_id, run_id)
    return VerificationRunResponse.model_validate(run)
