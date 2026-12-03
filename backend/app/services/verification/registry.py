"""Rule base classes, standardized evaluation outputs, and rule registry."""

import uuid
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any

from sqlalchemy.orm import Session

from app.models.verification import RuleSeverity, VerificationRuleStatus
from app.services.verification.context import ExtractedFieldRecord, VerificationContext

RULESET_VERSION = "1.0.0"


@dataclass(frozen=True)
class EvidenceItem:
    """Traceable evidence reference attached to a rule result."""

    source_type: str  # EXTRACTION | RETRIEVAL | CASE_METADATA | DOCUMENT_STATUS
    document_id: uuid.UUID | None = None
    chunk_id: uuid.UUID | None = None
    original_filename: str | None = None
    document_type: str | None = None
    source_element_id: str | None = None
    page_number: int | None = None
    field_name: str | None = None
    observed_value: str | None = None
    quoted_text: str | None = None


def evidence_from_field(rec: ExtractedFieldRecord) -> EvidenceItem:
    """Convert a Phase 3 ExtractedFieldRecord into a VerificationEvidence item."""
    val_str = str(rec.value) if rec.value is not None else rec.raw_value
    return EvidenceItem(
        source_type="EXTRACTION",
        document_id=rec.document_id,
        chunk_id=None,
        original_filename=rec.original_filename,
        document_type=rec.document_type,
        source_element_id=rec.source_element_id,
        page_number=rec.page_number,
        field_name=rec.field_name,
        observed_value=val_str,
        quoted_text=rec.quoted_text,
    )


def evidence_from_retrieval(hit: dict[str, Any]) -> EvidenceItem:
    """Convert a Phase 4 retrieval hit into a VerificationEvidence item."""
    el_ids = hit.get("source_element_ids") or []
    return EvidenceItem(
        source_type="RETRIEVAL",
        document_id=hit.get("document_id"),
        chunk_id=hit.get("chunk_id"),
        original_filename=hit.get("original_filename"),
        document_type=hit.get("document_type"),
        source_element_id=str(el_ids[0]) if el_ids else None,
        page_number=hit.get("page_start"),
        field_name=None,
        observed_value=None,
        quoted_text=(hit.get("retrieved_text") or "")[:400],
    )


@dataclass(frozen=True)
class RuleEvaluationOutput:
    """Standardized output returned by every deterministic verification rule."""

    rule_id: str
    rule_name: str
    rule_version: str
    category: str
    status: VerificationRuleStatus
    severity: RuleSeverity
    explanation: str
    expected_condition: str
    observed_values: dict[str, Any] = field(default_factory=dict)
    evidence: list[EvidenceItem] = field(default_factory=list)


class VerificationRule(ABC):
    """Abstract base class for independent deterministic verification rules."""

    rule_id: str
    rule_name: str
    rule_version: str = "1.0.0"
    category: str
    severity: RuleSeverity
    description: str
    required_fields: tuple[str, ...] = ()

    @abstractmethod
    def evaluate(
        self, ctx: VerificationContext, db: Session
    ) -> RuleEvaluationOutput:
        """Evaluate the rule against ctx without mutating source records."""


class RuleRegistry:
    """Ordered registry of verification rules."""

    def __init__(self) -> None:
        self._rules: dict[str, VerificationRule] = {}

    def register(self, rule: VerificationRule) -> None:
        if rule.rule_id in self._rules:
            raise ValueError(f"Duplicate rule_id '{rule.rule_id}'.")
        self._rules[rule.rule_id] = rule

    def list_rules(self) -> list[VerificationRule]:
        return list(self._rules.values())

    def get_rule(self, rule_id: str) -> VerificationRule | None:
        return self._rules.get(rule_id)
