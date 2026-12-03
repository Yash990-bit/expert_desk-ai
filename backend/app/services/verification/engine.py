"""Verification execution engine, result aggregation, and persistence."""

import logging
import uuid
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.models.user import User
from app.models.verification import (
    RuleSeverity,
    VerificationEvidence,
    VerificationResult,
    VerificationRuleStatus,
    VerificationRun,
    VerificationRunStatus,
)
from app.services import case_service
from app.services.verification.context import build_verification_context
from app.services.verification.registry import (
    RULESET_VERSION,
    RuleEvaluationOutput,
)
from app.services.verification.rules.core_rules import build_default_rule_registry

logger = logging.getLogger(__name__)


def aggregate_outputs(outputs: list[RuleEvaluationOutput]) -> dict[str, object]:
    """Compute counts and overall_status using documented precedence."""
    counts = {
        "total_rules": len(outputs),
        "passed": 0,
        "failed": 0,
        "needs_review": 0,
        "insufficient_evidence": 0,
        "not_applicable": 0,
    }
    for out in outputs:
        if out.status == VerificationRuleStatus.PASS:
            counts["passed"] += 1
        elif out.status == VerificationRuleStatus.FAIL:
            counts["failed"] += 1
        elif out.status == VerificationRuleStatus.NEEDS_REVIEW:
            counts["needs_review"] += 1
        elif out.status == VerificationRuleStatus.INSUFFICIENT_EVIDENCE:
            counts["insufficient_evidence"] += 1
        elif out.status == VerificationRuleStatus.NOT_APPLICABLE:
            counts["not_applicable"] += 1

    if counts["needs_review"] > 0:
        overall = VerificationRuleStatus.NEEDS_REVIEW
    elif counts["failed"] > 0:
        overall = VerificationRuleStatus.FAIL
    elif counts["insufficient_evidence"] > 0:
        overall = VerificationRuleStatus.INSUFFICIENT_EVIDENCE
    elif counts["passed"] > 0:
        overall = VerificationRuleStatus.PASS
    else:
        overall = VerificationRuleStatus.NOT_APPLICABLE

    counts["overall_status"] = overall.value
    return counts


def run_case_verification(
    db: Session,
    user: User,
    case_id: uuid.UUID,
) -> VerificationRun:
    """Execute all registered deterministic verification rules for an authorized case."""
    claim_case = case_service.get_authorized_case(db, user, case_id)

    max_run = db.execute(
        select(func.coalesce(func.max(VerificationRun.run_number), 0)).where(
            VerificationRun.case_id == claim_case.id
        )
    ).scalar_one()
    next_run_number = int(max_run) + 1

    run = VerificationRun(
        case_id=claim_case.id,
        initiated_by=user.id,
        run_number=next_run_number,
        status=VerificationRunStatus.RUNNING,
        ruleset_version=RULESET_VERSION,
        started_at=datetime.now(timezone.utc),
    )
    db.add(run)
    db.commit()
    db.refresh(run)

    try:
        ctx = build_verification_context(db, claim_case)
        registry = build_default_rule_registry()
        outputs: list[RuleEvaluationOutput] = []

        for rule in registry.list_rules():
            try:
                out = rule.evaluate(ctx, db)
            except Exception as rule_exc:
                logger.exception(
                    "Rule execution error rule=%s case=%s", rule.rule_id, claim_case.id
                )
                out = RuleEvaluationOutput(
                    rule_id=rule.rule_id,
                    rule_name=rule.rule_name,
                    rule_version=rule.rule_version,
                    category="ExecutionError",
                    status=VerificationRuleStatus.NEEDS_REVIEW,
                    severity=RuleSeverity.HIGH,
                    explanation=f"Rule execution encountered an internal error: {rule_exc}",
                    expected_condition="Clean deterministic rule evaluation.",
                    observed_values={},
                    evidence=[],
                )
            outputs.append(out)

        summary = aggregate_outputs(outputs)
        overall_enum = VerificationRuleStatus(str(summary["overall_status"]))
        now = datetime.now(timezone.utc)

        for out in outputs:
            res_row = VerificationResult(
                verification_run_id=run.id,
                rule_id=out.rule_id,
                rule_name=out.rule_name,
                rule_version=out.rule_version,
                category=out.category,
                status=out.status,
                severity=out.severity,
                explanation=out.explanation,
                expected_condition=out.expected_condition,
                observed_values=out.observed_values,
                evaluated_at=now,
            )
            for ev in out.evidence:
                res_row.evidence_items.append(
                    VerificationEvidence(
                        document_id=ev.document_id,
                        chunk_id=ev.chunk_id,
                        original_filename=ev.original_filename,
                        document_type=ev.document_type,
                        source_element_id=ev.source_element_id,
                        page_number=ev.page_number,
                        field_name=ev.field_name,
                        observed_value=ev.observed_value,
                        quoted_text=ev.quoted_text,
                        source_type=ev.source_type,
                    )
                )
            db.add(res_row)

        run.status = VerificationRunStatus.COMPLETED
        run.overall_status = overall_enum
        run.summary = summary
        run.completed_at = datetime.now(timezone.utc)
        db.add(run)
        db.commit()

        return get_verification_run(db, user, claim_case.id, run.id)

    except Exception as exc:
        db.rollback()
        logger.exception("Verification run failed for case=%s run=%s", claim_case.id, run.id)
        failed_run = db.get(VerificationRun, run.id)
        if failed_run is not None:
            failed_run.status = VerificationRunStatus.FAILED
            failed_run.error_message = str(exc)[:1000]
            failed_run.completed_at = datetime.now(timezone.utc)
            db.add(failed_run)
            db.commit()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Verification run failed due to an internal error.",
        ) from exc


def get_verification_run(
    db: Session,
    user: User,
    case_id: uuid.UUID,
    run_id: uuid.UUID,
) -> VerificationRun:
    """Retrieve a specific verification run belonging to an authorized case."""
    claim_case = case_service.get_authorized_case(db, user, case_id)
    stmt = (
        select(VerificationRun)
        .options(
            selectinload(VerificationRun.results).selectinload(
                VerificationResult.evidence_items
            )
        )
        .where(
            VerificationRun.id == run_id,
            VerificationRun.case_id == claim_case.id,
        )
    )
    run = db.execute(stmt).scalar_one_or_none()
    if run is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Verification run not found.",
        )
    return run


def get_latest_and_history(
    db: Session,
    user: User,
    case_id: uuid.UUID,
) -> tuple[VerificationRun | None, list[VerificationRun]]:
    """Return the latest verification run (with results/evidence) and run history."""
    claim_case = case_service.get_authorized_case(db, user, case_id)
    history_stmt = (
        select(VerificationRun)
        .where(VerificationRun.case_id == claim_case.id)
        .order_by(VerificationRun.run_number.desc())
    )
    history = list(db.execute(history_stmt).scalars().all())
    if not history:
        return None, []

    latest_id = history[0].id
    latest = get_verification_run(db, user, claim_case.id, latest_id)
    return latest, history
