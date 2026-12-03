"""Pydantic schemas for Phase 5 verification runs, rules, results, and evidence."""

import uuid
from datetime import datetime
from typing import Any

from pydantic import BaseModel, ConfigDict

from app.models.verification import (
    RuleSeverity,
    VerificationRuleStatus,
    VerificationRunStatus,
)


class VerificationRuleInfo(BaseModel):
    """Metadata describing an available deterministic verification rule."""

    rule_id: str
    rule_name: str
    rule_version: str
    category: str
    severity: RuleSeverity
    description: str
    required_fields: list[str]


class VerificationEvidenceResponse(BaseModel):
    """Persisted evidence reference for a verification rule result."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    document_id: uuid.UUID | None = None
    chunk_id: uuid.UUID | None = None
    original_filename: str | None = None
    document_type: str | None = None
    source_element_id: str | None = None
    page_number: int | None = None
    field_name: str | None = None
    observed_value: str | None = None
    quoted_text: str | None = None
    source_type: str


class VerificationResultResponse(BaseModel):
    """Single rule evaluation result with supporting evidence."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    rule_id: str
    rule_name: str
    rule_version: str
    category: str
    status: VerificationRuleStatus
    severity: RuleSeverity
    explanation: str
    expected_condition: str
    observed_values: dict[str, Any] | None = None
    evaluated_at: datetime
    evidence_items: list[VerificationEvidenceResponse] = []


class VerificationSummary(BaseModel):
    """Aggregated counts and overall verification status."""

    total_rules: int
    passed: int
    failed: int
    needs_review: int
    insufficient_evidence: int
    not_applicable: int
    overall_status: VerificationRuleStatus


class VerificationRunResponse(BaseModel):
    """Full verification run with rule results and evidence."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    case_id: uuid.UUID
    initiated_by: uuid.UUID
    run_number: int
    status: VerificationRunStatus
    overall_status: VerificationRuleStatus | None = None
    ruleset_version: str
    started_at: datetime
    completed_at: datetime | None = None
    summary: dict[str, Any] | None = None
    error_message: str | None = None
    created_at: datetime
    results: list[VerificationResultResponse] = []


class VerificationRunHistoryItem(BaseModel):
    """Lightweight historical verification run summary."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    run_number: int
    status: VerificationRunStatus
    overall_status: VerificationRuleStatus | None = None
    ruleset_version: str
    started_at: datetime
    completed_at: datetime | None = None
    summary: dict[str, Any] | None = None


class VerificationLatestResponse(BaseModel):
    """Response for GET /cases/{case_id}/verification."""

    case_id: uuid.UUID
    latest_run: VerificationRunResponse | None = None
    history: list[VerificationRunHistoryItem] = []
