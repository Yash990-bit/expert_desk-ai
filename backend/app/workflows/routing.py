"""Conditional routing functions for the LangGraph workflow."""

from app.workflows.state import WorkflowState


def route_after_document_inspection(state: WorkflowState) -> str:
    """Route blocked/empty cases directly to report + human review, else retrieve evidence."""
    readiness = state.get("document_readiness", "BLOCKED")
    if readiness == "BLOCKED":
        return "generate_explanation_and_report"
    return "retrieve_supporting_evidence"


def route_after_report(state: WorkflowState) -> str:
    """Route to human review checkpoint when review is required, else persist directly."""
    if state.get("requires_human_review", True):
        return "await_human_review"
    return "persist_workflow_result"
