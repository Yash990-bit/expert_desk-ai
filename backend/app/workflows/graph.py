"""LangGraph StateGraph compilation for ExpertDesk AI claim orchestration."""

from functools import lru_cache

from langgraph.checkpoint.memory import MemorySaver
from langgraph.graph import END, START, StateGraph

from app.core.config import get_settings
from app.workflows.nodes.pipeline_nodes import (
    analyze_verification_results,
    await_human_review,
    generate_explanation_and_report,
    inspect_document_readiness,
    load_case_context,
    persist_workflow_result,
    retrieve_supporting_evidence,
    run_deterministic_verification,
    validate_case_access,
)
from app.workflows.routing import (
    route_after_document_inspection,
    route_after_report,
)
from app.workflows.state import WorkflowState

WORKFLOW_VERSION = "1.0.0"


def build_claim_workflow_graph() -> StateGraph:
    """Construct the uncompiled StateGraph for motor claim orchestration."""
    builder = StateGraph(WorkflowState)

    builder.add_node("validate_case_access", validate_case_access)
    builder.add_node("load_case_context", load_case_context)
    builder.add_node("inspect_document_readiness", inspect_document_readiness)
    builder.add_node("retrieve_supporting_evidence", retrieve_supporting_evidence)
    builder.add_node("run_deterministic_verification", run_deterministic_verification)
    builder.add_node("analyze_verification_results", analyze_verification_results)
    builder.add_node("generate_explanation_and_report", generate_explanation_and_report)
    builder.add_node("await_human_review", await_human_review)
    builder.add_node("persist_workflow_result", persist_workflow_result)

    builder.add_edge(START, "validate_case_access")
    builder.add_edge("validate_case_access", "load_case_context")
    builder.add_edge("load_case_context", "inspect_document_readiness")

    builder.add_conditional_edges(
        "inspect_document_readiness",
        route_after_document_inspection,
        {
            "generate_explanation_and_report": "generate_explanation_and_report",
            "retrieve_supporting_evidence": "retrieve_supporting_evidence",
        },
    )

    builder.add_edge("retrieve_supporting_evidence", "run_deterministic_verification")
    builder.add_edge("run_deterministic_verification", "analyze_verification_results")
    builder.add_edge("analyze_verification_results", "generate_explanation_and_report")

    builder.add_conditional_edges(
        "generate_explanation_and_report",
        route_after_report,
        {
            "await_human_review": "await_human_review",
            "persist_workflow_result": "persist_workflow_result",
        },
    )

    builder.add_edge("await_human_review", "persist_workflow_result")
    builder.add_edge("persist_workflow_result", END)

    return builder


@lru_cache(maxsize=1)
def get_compiled_workflow():
    """Compile and cache the LangGraph StateGraph."""
    settings = get_settings()
    builder = build_claim_workflow_graph()
    checkpointer = MemorySaver() if settings.LANGGRAPH_CHECKPOINT_ENABLED else None
    return builder.compile(checkpointer=checkpointer)
