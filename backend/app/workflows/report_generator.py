"""Grounded report generator with optional local Ollama explanation and deterministic fallback."""

import logging
import re
from typing import Any

import httpx

from app.core.config import get_settings
from app.workflows.state import WorkflowState

logger = logging.getLogger(__name__)


def _call_ollama_summary(prompt_text: str) -> str | None:
    """Call local Ollama API if enabled and reachable; return None on any failure."""
    settings = get_settings()
    if not settings.OLLAMA_ENABLED:
        return None

    url = f"{settings.OLLAMA_BASE_URL.rstrip('/')}/api/generate"
    payload = {
        "model": settings.OLLAMA_MODEL,
        "prompt": prompt_text,
        "stream": False,
        "options": {"temperature": 0.1},
    }
    try:
        with httpx.Client(
            timeout=float(settings.OLLAMA_TIMEOUT_SECONDS),
            trust_env=False,
        ) as client:
            resp = client.post(url, json=payload)
            resp.raise_for_status()
            data = resp.json()
            text = (data.get("response") or "").strip()
            return text or None
    except Exception as exc:
        logger.warning("Local Ollama unavailable or failed; using deterministic template: %s", exc)
        return None


def generate_grounded_report(state: WorkflowState) -> tuple[dict[str, Any], str, str | None]:
    """Build a structured, evidence-grounded report with optional Ollama narrative."""
    rule_results = state.get("rule_results") or []
    summary = state.get("verification_summary") or {}
    retrieved = state.get("retrieved_evidence") or []
    doc_summary = state.get("document_summary") or {}

    findings: list[dict[str, Any]] = []
    missing_information: list[dict[str, Any]] = []
    conflicts: list[dict[str, Any]] = []
    evidence_references: list[dict[str, Any]] = []

    seen_ev: set[tuple[str | None, str | None, str | None]] = set()

    for rr in rule_results:
        status_val = rr.get("status")
        findings.append(
            {
                "rule_id": rr.get("rule_id"),
                "rule_name": rr.get("rule_name"),
                "status": status_val,
                "severity": rr.get("severity"),
                "explanation": rr.get("explanation"),
            }
        )
        if status_val == "INSUFFICIENT_EVIDENCE":
            missing_information.append(
                {
                    "rule_id": rr.get("rule_id"),
                    "detail": rr.get("explanation"),
                }
            )
        elif status_val in ("NEEDS_REVIEW", "FAIL"):
            conflicts.append(
                {
                    "rule_id": rr.get("rule_id"),
                    "status": status_val,
                    "detail": rr.get("explanation"),
                }
            )
        for ev in rr.get("evidence_items") or []:
            key = (ev.get("document_id"), ev.get("field_name"), ev.get("observed_value"))
            if key not in seen_ev:
                seen_ev.add(key)
                evidence_references.append(ev)

    for ret in retrieved:
        evidence_references.append(
            {
                "source_type": "RETRIEVAL",
                "document_id": ret.get("document_id"),
                "chunk_id": ret.get("chunk_id"),
                "original_filename": ret.get("original_filename"),
                "document_type": ret.get("document_type"),
                "page_number": ret.get("page_start"),
                "quoted_text": (ret.get("retrieved_text") or "")[:300],
            }
        )

    limitations: list[str] = [
        "Decision-support report only: does not approve or reject the insurance claim.",
        "Verification relies on Phase 3 structured extractions and Phase 4 retrieval; missing or unparsed fields are not inferred.",
    ]
    if state.get("retrieval_status") in ("EMPTY", "UNAVAILABLE", "FAILED", "SKIPPED"):
        limitations.append(
            f"Retrieval status was '{state.get('retrieval_status')}'; absence of retrieved clauses is not proof of exclusion."
        )

    verification_summary = {
        "PASS": int(summary.get("passed", 0)),
        "FAIL": int(summary.get("failed", 0)),
        "NEEDS_REVIEW": int(summary.get("needs_review", 0)),
        "INSUFFICIENT_EVIDENCE": int(summary.get("insufficient_evidence", 0)),
        "NOT_APPLICABLE": int(summary.get("not_applicable", 0)),
    }

    prompt = (
        "You are an insurance claim analysis assistant. Summarize ONLY the facts below "
        "in 3-4 concise sentences for a human claims reviewer. Never approve or reject the claim, "
        "never invent policy clauses or page numbers, and never alter any rule status.\n"
        f"Case Reference: {(state.get('case_context') or {}).get('case_number')}\n"
        f"Document Readiness: {state.get('document_readiness')}\n"
        f"Overall Verification Status: {state.get('overall_verification_status')}\n"
        f"Rule Counts: {verification_summary}\n"
        f"Conflicts/Failures: {[c['detail'] for c in conflicts]}\n"
        f"Missing Info: {[m['detail'] for m in missing_information]}\n"
    )

    llm_text = _call_ollama_summary(prompt)
    warning_msg: str | None = None
    settings = get_settings()
    if llm_text:
        model_tag = re.sub(r"[^A-Za-z0-9]+", "_", settings.OLLAMA_MODEL).strip("_").upper()
        generation_method = f"OLLAMA_{model_tag}_GROUNDED"[:64]
        narrative = llm_text
    else:
        generation_method = "DETERMINISTIC_TEMPLATE"
        warning_msg = "Local Ollama LLM unavailable; generated deterministic template report."
        narrative = (
            f"Case {(state.get('case_context') or {}).get('case_number', state.get('case_id'))} "
            f"evaluated with document readiness '{state.get('document_readiness')}' "
            f"({doc_summary.get('completed_documents', 0)}/{doc_summary.get('total_documents', 0)} completed documents). "
            f"Deterministic verification overall status: {state.get('overall_verification_status') or 'NOT_RUN'}. "
            f"Human review required: {'Yes' if state.get('requires_human_review') else 'No'}."
        )

    report = {
        "workflow_id": state.get("workflow_id"),
        "case_id": state.get("case_id"),
        "workflow_status": state.get("execution_status"),
        "verification_run_id": state.get("verification_run_id"),
        "document_readiness": state.get("document_readiness"),
        "retrieval_status": state.get("retrieval_status"),
        "verification_summary": verification_summary,
        "overall_verification_status": state.get("overall_verification_status"),
        "requires_human_review": bool(state.get("requires_human_review", True)),
        "findings": findings,
        "missing_information": missing_information,
        "conflicts": conflicts,
        "evidence_references": evidence_references,
        "limitations": limitations,
        "narrative_summary": narrative,
        "report_generation_method": generation_method,
        "llm_model": settings.OLLAMA_MODEL if llm_text else None,
    }

    return report, generation_method, warning_msg
