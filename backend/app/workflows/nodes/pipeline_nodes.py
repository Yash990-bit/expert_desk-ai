"""Modular node implementations for the ExpertDesk AI LangGraph workflow."""

import uuid
from datetime import datetime, timezone
from typing import Any

from langchain_core.runnables import RunnableConfig
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.document import (
    Document,
    DocumentIndexingStatus,
    DocumentProcessingStatus,
)
from app.models.user import User
from app.models.verification import VerificationRuleStatus
from app.models.workflow import (
    WorkflowEvent,
    WorkflowReport,
    WorkflowRun,
    WorkflowStatus,
)
from app.services import case_service
from app.services.retrieval import hybrid_retrieval
from app.services.verification import engine as verification_engine
from app.workflows.report_generator import generate_grounded_report
from app.workflows.state import WorkflowEventRecord, WorkflowState


def _cfg(config: RunnableConfig) -> tuple[Session, User]:
    conf = config.get("configurable") or {}
    db: Session = conf["db"]
    user: User = conf["user"]
    return db, user


def _append_event(
    state: WorkflowState,
    *,
    node_name: str,
    event_type: str,
    status: str,
    message: str,
    metadata: dict[str, Any] | None = None,
) -> list[WorkflowEventRecord]:
    events = list(state.get("events") or [])
    events.append(
        WorkflowEventRecord(
            node_name=node_name,
            event_type=event_type,
            status=status,
            message=message,
            structured_metadata=metadata or {},
        )
    )
    return events


def validate_case_access(
    state: WorkflowState, config: RunnableConfig
) -> dict[str, Any]:
    """Node 1: Verify JWT user authorization and case ownership."""
    db, user = _cfg(config)
    case_id = uuid.UUID(state["case_id"])
    claim_case = case_service.get_authorized_case(db, user, case_id)

    events = _append_event(
        state,
        node_name="validate_case_access",
        event_type="NODE_COMPLETED",
        status="OK",
        message=f"Authorized access verified for case {claim_case.case_number}.",
        metadata={"case_number": claim_case.case_number},
    )
    return {
        "current_node": "validate_case_access",
        "execution_status": WorkflowStatus.RUNNING.value,
        "events": events,
    }


def load_case_context(
    state: WorkflowState, config: RunnableConfig
) -> dict[str, Any]:
    """Node 2: Load authorized case metadata and Phase 3 document summaries."""
    db, user = _cfg(config)
    case_id = uuid.UUID(state["case_id"])
    claim_case = case_service.get_authorized_case(db, user, case_id)

    docs = list(
        db.execute(
            select(Document)
            .where(Document.case_id == claim_case.id)
            .order_by(Document.created_at.asc())
        )
        .scalars()
        .all()
    )

    doc_items = []
    for d in docs:
        doc_items.append(
            {
                "document_id": str(d.id),
                "original_filename": d.original_filename,
                "document_type": d.document_type.value,
                "processing_status": d.processing_status.value,
                "indexing_status": d.indexing_status.value,
                "page_count": d.page_count,
                "sha256_hash": d.sha256_hash,
            }
        )

    case_ctx = {
        "case_id": str(claim_case.id),
        "case_number": claim_case.case_number,
        "title": claim_case.title,
        "claim_type": claim_case.claim_type.value,
        "vehicle_registration_number": claim_case.vehicle_registration_number,
        "claimant_name": claim_case.claimant_name,
        "accident_date": claim_case.accident_date.isoformat(),
        "status": claim_case.status.value,
    }

    events = _append_event(
        state,
        node_name="load_case_context",
        event_type="NODE_COMPLETED",
        status="OK",
        message=f"Loaded case context and {len(doc_items)} document record(s).",
        metadata={"document_count": len(doc_items)},
    )
    return {
        "current_node": "load_case_context",
        "case_context": case_ctx,
        "document_summary": {
            "total_documents": len(doc_items),
            "documents": doc_items,
        },
        "events": events,
    }


def inspect_document_readiness(
    state: WorkflowState, config: RunnableConfig
) -> dict[str, Any]:
    """Node 3: Evaluate whether case documents are ready for verification."""
    doc_summary = dict(state.get("document_summary") or {})
    docs = doc_summary.get("documents") or []

    total = len(docs)
    completed = [d for d in docs if d["processing_status"] == DocumentProcessingStatus.COMPLETED.value]
    failed = [d for d in docs if d["processing_status"] == DocumentProcessingStatus.FAILED.value]
    pending = [
        d
        for d in docs
        if d["processing_status"]
        not in (
            DocumentProcessingStatus.COMPLETED.value,
            DocumentProcessingStatus.FAILED.value,
        )
    ]
    indexed = [d for d in docs if d["indexing_status"] == DocumentIndexingStatus.INDEXED.value]

    warnings = list(state.get("warnings") or [])
    requires_review = False

    if total == 0 or len(completed) == 0:
        readiness = "BLOCKED"
        requires_review = True
        warnings.append("No completed documents available for verification.")
    elif failed or pending:
        readiness = "PARTIALLY_READY"
        requires_review = True
        if failed:
            warnings.append(f"{len(failed)} document(s) failed Phase 3 processing.")
        if pending:
            warnings.append(f"{len(pending)} document(s) are still pending/processing.")
    else:
        readiness = "READY"

    doc_summary.update(
        {
            "completed_documents": len(completed),
            "failed_documents": len(failed),
            "pending_documents": len(pending),
            "indexed_documents": len(indexed),
        }
    )

    events = _append_event(
        state,
        node_name="inspect_document_readiness",
        event_type="NODE_COMPLETED",
        status=readiness,
        message=f"Document readiness: {readiness} ({len(completed)}/{total} completed).",
        metadata={"readiness": readiness, "completed": len(completed), "total": total},
    )

    return {
        "current_node": "inspect_document_readiness",
        "document_readiness": readiness,
        "document_summary": doc_summary,
        "requires_human_review": requires_review,
        "retrieval_status": "SKIPPED" if readiness == "BLOCKED" else state.get("retrieval_status", "PENDING"),
        "warnings": warnings,
        "events": events,
    }


def retrieve_supporting_evidence(
    state: WorkflowState, config: RunnableConfig
) -> dict[str, Any]:
    """Node 4: Retrieve case-scoped evidence via Phase 4 hybrid retrieval."""
    db, _ = _cfg(config)
    case_id = uuid.UUID(state["case_id"])
    doc_summary = state.get("document_summary") or {}
    indexed_count = int(doc_summary.get("indexed_documents", 0))

    if indexed_count == 0:
        events = _append_event(
            state,
            node_name="retrieve_supporting_evidence",
            event_type="NODE_COMPLETED",
            status="EMPTY",
            message="No indexed documents available for Phase 4 retrieval.",
        )
        return {
            "current_node": "retrieve_supporting_evidence",
            "retrieved_evidence": [],
            "retrieval_status": "EMPTY",
            "events": events,
        }

    case_ctx = state.get("case_context") or {}
    query = (
        f"Policy coverage period, policy number, vehicle registration "
        f"{case_ctx.get('vehicle_registration_number', '')}, and claim details"
    ).strip()

    try:
        res = hybrid_retrieval.retrieve_evidence(
            db,
            query=query,
            case_id=case_id,
            retrieval_mode="hybrid",
            top_k=5,
            rerank=True,
        )
        raw_hits = res.get("results") or []
        serialized_hits = [
            {
                "chunk_id": str(h["chunk_id"]),
                "document_id": str(h["document_id"]),
                "case_id": str(h["case_id"]),
                "original_filename": h["original_filename"],
                "document_type": h["document_type"],
                "page_start": h.get("page_start"),
                "page_end": h.get("page_end"),
                "source_element_ids": h.get("source_element_ids") or [],
                "heading_context": h.get("heading_context"),
                "retrieved_text": h.get("retrieved_text"),
                "retrieval_mode": h.get("retrieval_mode"),
                "rrf_score": h.get("rrf_score"),
                "rerank_score": h.get("rerank_score"),
            }
            for h in raw_hits
        ]
        r_status = "RETRIEVED" if serialized_hits else "EMPTY"
        events = _append_event(
            state,
            node_name="retrieve_supporting_evidence",
            event_type="NODE_COMPLETED",
            status=r_status,
            message=f"Phase 4 retrieval returned {len(serialized_hits)} evidence chunk(s).",
            metadata={"count": len(serialized_hits), "reranked": res.get("reranked", False)},
        )
        return {
            "current_node": "retrieve_supporting_evidence",
            "retrieved_evidence": serialized_hits,
            "retrieval_status": r_status,
            "events": events,
        }
    except Exception as exc:
        warnings = list(state.get("warnings") or [])
        warnings.append(f"Phase 4 retrieval failed safely: {exc}")
        errors = list(state.get("errors") or [])
        errors.append({"node": "retrieve_supporting_evidence", "category": "RETRIEVAL_FAILED", "detail": str(exc)})
        events = _append_event(
            state,
            node_name="retrieve_supporting_evidence",
            event_type="NODE_FAILED",
            status="FAILED",
            message=f"Retrieval failed: {exc}",
        )
        return {
            "current_node": "retrieve_supporting_evidence",
            "retrieved_evidence": [],
            "retrieval_status": "FAILED",
            "warnings": warnings,
            "errors": errors,
            "events": events,
        }


def run_deterministic_verification(
    state: WorkflowState, config: RunnableConfig
) -> dict[str, Any]:
    """Node 5: Invoke the existing Phase 5 verification engine exactly once."""
    db, user = _cfg(config)
    case_id = uuid.UUID(state["case_id"])

    # Safeguard against duplicate execution on retries
    if state.get("verification_run_id"):
        events = _append_event(
            state,
            node_name="run_deterministic_verification",
            event_type="NODE_COMPLETED",
            status="REUSED",
            message="Reused existing verification run ID without duplicate execution.",
        )
        return {
            "current_node": "run_deterministic_verification",
            "events": events,
        }

    try:
        run = verification_engine.run_case_verification(db, user, case_id)
        serialized_results = [
            {
                "rule_id": r.rule_id,
                "rule_name": r.rule_name,
                "rule_version": r.rule_version,
                "category": r.category,
                "status": r.status.value,
                "severity": r.severity.value,
                "explanation": r.explanation,
                "expected_condition": r.expected_condition,
                "evidence_items": [
                    {
                        "source_type": ev.source_type,
                        "document_id": str(ev.document_id) if ev.document_id else None,
                        "chunk_id": str(ev.chunk_id) if ev.chunk_id else None,
                        "original_filename": ev.original_filename,
                        "document_type": ev.document_type,
                        "page_number": ev.page_number,
                        "field_name": ev.field_name,
                        "observed_value": ev.observed_value,
                        "quoted_text": ev.quoted_text,
                    }
                    for ev in r.evidence_items
                ],
            }
            for r in run.results
        ]
        overall = run.overall_status.value if run.overall_status else None
        events = _append_event(
            state,
            node_name="run_deterministic_verification",
            event_type="NODE_COMPLETED",
            status=overall or "COMPLETED",
            message=f"Phase 5 verification Run #{run.run_number} completed ({overall}).",
            metadata={"verification_run_id": str(run.id), "overall_status": overall},
        )
        return {
            "current_node": "run_deterministic_verification",
            "verification_run_id": str(run.id),
            "verification_summary": run.summary or {},
            "rule_results": serialized_results,
            "overall_verification_status": overall,
            "events": events,
        }
    except Exception as exc:
        errors = list(state.get("errors") or [])
        errors.append({"node": "run_deterministic_verification", "category": "VERIFICATION_FAILED", "detail": str(exc)})
        events = _append_event(
            state,
            node_name="run_deterministic_verification",
            event_type="NODE_FAILED",
            status="FAILED",
            message=f"Phase 5 verification failed: {exc}",
        )
        return {
            "current_node": "run_deterministic_verification",
            "verification_run_id": None,
            "verification_summary": {},
            "rule_results": [],
            "overall_verification_status": None,
            "requires_human_review": True,
            "errors": errors,
            "events": events,
        }


def analyze_verification_results(
    state: WorkflowState, config: RunnableConfig
) -> dict[str, Any]:
    """Node 6: Deterministically analyze Phase 5 results and determine human-review routing."""
    overall = state.get("overall_verification_status")
    readiness = state.get("document_readiness", "BLOCKED")
    errors = state.get("errors") or []

    requires_review = bool(state.get("requires_human_review", False))
    if readiness != "READY" or errors:
        requires_review = True
    if overall in (
        VerificationRuleStatus.NEEDS_REVIEW.value,
        VerificationRuleStatus.FAIL.value,
        VerificationRuleStatus.INSUFFICIENT_EVIDENCE.value,
        None,
    ):
        requires_review = True

    events = _append_event(
        state,
        node_name="analyze_verification_results",
        event_type="NODE_COMPLETED",
        status=overall or "NO_RESULTS",
        message=f"Analysis complete: overall={overall}, requires_human_review={requires_review}.",
        metadata={"requires_human_review": requires_review, "overall": overall},
    )
    return {
        "current_node": "analyze_verification_results",
        "requires_human_review": requires_review,
        "events": events,
    }


def generate_explanation_and_report(
    state: WorkflowState, config: RunnableConfig
) -> dict[str, Any]:
    """Node 8: Generate grounded structured report with optional Ollama explanation."""
    report, method, warning_msg = generate_grounded_report(state)
    warnings = list(state.get("warnings") or [])
    if warning_msg:
        warnings.append(warning_msg)

    events = _append_event(
        state,
        node_name="generate_explanation_and_report",
        event_type="NODE_COMPLETED",
        status="OK",
        message=f"Generated grounded workflow report using {method}.",
        metadata={"generation_method": method},
    )
    return {
        "current_node": "generate_explanation_and_report",
        "report_content": report,
        "report_generation_status": method,
        "warnings": warnings,
        "events": events,
    }


def await_human_review(
    state: WorkflowState, config: RunnableConfig
) -> dict[str, Any]:
    """Node 7: Route workflow to WAITING_FOR_REVIEW or BLOCKED for human review."""
    readiness = state.get("document_readiness")
    next_status = (
        WorkflowStatus.BLOCKED.value
        if readiness == "BLOCKED"
        else WorkflowStatus.WAITING_FOR_REVIEW.value
    )
    events = _append_event(
        state,
        node_name="await_human_review",
        event_type="ROUTING",
        status=next_status,
        message=f"Workflow routed to {next_status} pending authorized human review.",
    )
    return {
        "current_node": "await_human_review",
        "execution_status": next_status,
        "events": events,
    }


def persist_workflow_result(
    state: WorkflowState, config: RunnableConfig
) -> dict[str, Any]:
    """Node 9: Persist final workflow state, events, and grounded report in PostgreSQL."""
    db, _ = _cfg(config)
    workflow_id = uuid.UUID(state["workflow_id"])
    run = db.get(WorkflowRun, workflow_id)
    if run is None:
        raise RuntimeError(f"WorkflowRun {workflow_id} not found during persistence.")

    final_exec_status = state.get("execution_status")
    if final_exec_status == WorkflowStatus.RUNNING.value:
        final_exec_status = WorkflowStatus.COMPLETED.value

    now = datetime.now(timezone.utc)
    completed_at_val = (
        now if final_exec_status == WorkflowStatus.COMPLETED.value else None
    )

    # Update report workflow_status field to match final status
    report_content = dict(state.get("report_content") or {})
    if report_content:
        report_content["workflow_status"] = final_exec_status

    events = _append_event(
        state,
        node_name="persist_workflow_result",
        event_type="NODE_COMPLETED",
        status=final_exec_status,
        message=f"Persisted workflow execution with status {final_exec_status}.",
    )

    run.status = WorkflowStatus(final_exec_status)
    run.current_node = state.get("current_node", "persist_workflow_result")
    run.verification_run_id = (
        uuid.UUID(state["verification_run_id"])
        if state.get("verification_run_id")
        else None
    )
    run.document_readiness = state.get("document_readiness")
    run.retrieval_status = state.get("retrieval_status")
    run.final_outcome = state.get("overall_verification_status") or state.get("document_readiness")
    run.requires_human_review = bool(state.get("requires_human_review", True))
    run.completed_at = completed_at_val
    run.state_snapshot = {
        "case_context": state.get("case_context"),
        "document_summary": state.get("document_summary"),
        "document_readiness": state.get("document_readiness"),
        "retrieval_status": state.get("retrieval_status"),
        "retrieved_evidence": state.get("retrieved_evidence") or [],
        "verification_run_id": state.get("verification_run_id"),
        "verification_summary": state.get("verification_summary") or {},
        "overall_verification_status": state.get("overall_verification_status"),
        "requires_human_review": bool(state.get("requires_human_review", True)),
        "warnings": state.get("warnings") or [],
        "errors": state.get("errors") or [],
    }
    db.add(run)

    for ev in events:
        db.add(
            WorkflowEvent(
                workflow_run_id=run.id,
                node_name=ev["node_name"],
                event_type=ev["event_type"],
                status=ev["status"],
                message=ev["message"],
                structured_metadata=ev.get("structured_metadata") or {},
            )
        )

    if report_content:
        existing_report = db.execute(
            select(WorkflowReport).where(WorkflowReport.workflow_run_id == run.id)
        ).scalar_one_or_none()
        if existing_report is None:
            db.add(
                WorkflowReport(
                    workflow_run_id=run.id,
                    report_content=report_content,
                    generation_method=state.get("report_generation_status")
                    or "DETERMINISTIC_TEMPLATE",
                )
            )
        else:
            existing_report.report_content = report_content
            db.add(existing_report)

    db.commit()

    return {
        "current_node": "persist_workflow_result",
        "execution_status": final_exec_status,
        "completed_at": completed_at_val.isoformat() if completed_at_val else None,
        "events": events,
    }
