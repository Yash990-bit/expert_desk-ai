"""Typed workflow state definition for ExpertDesk AI LangGraph orchestration."""

from typing import Any, TypedDict


class WorkflowEventRecord(TypedDict):
    """Compact audit event recorded in workflow state before DB persistence."""

    node_name: str
    event_type: str
    status: str
    message: str
    structured_metadata: dict[str, Any]


class WorkflowState(TypedDict, total=False):
    """Typed state passed across LangGraph workflow nodes (no secrets or raw binaries)."""

    workflow_id: str
    case_id: str
    initiated_by: str
    workflow_version: str
    execution_status: str
    current_node: str

    case_context: dict[str, Any]
    document_summary: dict[str, Any]
    document_readiness: str  # READY | PARTIALLY_READY | BLOCKED | NEEDS_REVIEW

    retrieved_evidence: list[dict[str, Any]]
    retrieval_status: str  # RETRIEVED | EMPTY | UNAVAILABLE | FAILED | SKIPPED

    verification_run_id: str | None
    verification_summary: dict[str, Any]
    rule_results: list[dict[str, Any]]
    overall_verification_status: str | None

    requires_human_review: bool
    human_review_status: str | None
    reviewer_notes: str | None

    report_content: dict[str, Any]
    report_generation_status: str

    errors: list[dict[str, Any]]
    warnings: list[str]
    events: list[WorkflowEventRecord]

    started_at: str
    completed_at: str | None
