"""Grounded report generator with optional cloud/local open-source LLM explanation and deterministic fallback."""

import json
import logging
import os
import re
from typing import Any

import httpx

from app.core.config import get_settings
from app.workflows.state import WorkflowState

logger = logging.getLogger(__name__)


def _resolve_cloud_llm_base_url(provider: str, base_url: str) -> str:
    """Resolve OpenAI-compatible chat completions base URL for the configured provider."""
    if base_url.strip():
        return base_url.strip().rstrip("/")
    if provider.strip().lower() == "groq":
        return "https://api.groq.com/openai/v1"
    return "https://router.huggingface.co/v1"


def _call_cloud_llm_summary(prompt_text: str) -> str | None:
    """Call OpenAI-compatible open-source LLM API (HF Inference Router or Groq) if enabled."""
    settings = get_settings()
    if not settings.LLM_ENABLED:
        return None

    api_key = settings.LLM_API_KEY.strip()
    if not api_key and settings.LLM_PROVIDER.strip().lower() == "huggingface":
        api_key = os.getenv("HF_TOKEN", "").strip()
    if not api_key:
        logger.warning("LLM_ENABLED=true but no LLM_API_KEY/HF_TOKEN configured; skipping cloud LLM.")
        return None

    base_url = _resolve_cloud_llm_base_url(settings.LLM_PROVIDER, settings.LLM_BASE_URL)
    url = f"{base_url}/chat/completions"
    payload = {
        "model": settings.LLM_MODEL,
        "messages": [
            {
                "role": "system",
                "content": (
                    "You are an insurance claim analysis assistant. Summarize ONLY the provided "
                    "facts concisely for a human claims reviewer. Never approve or reject claims, "
                    "never invent clauses or page numbers, and never alter deterministic rule statuses."
                ),
            },
            {"role": "user", "content": prompt_text},
        ],
        "temperature": 0.1,
        "max_tokens": int(settings.LLM_MAX_TOKENS),
    }
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    try:
        with httpx.Client(timeout=float(settings.LLM_TIMEOUT_SECONDS)) as client:
            resp = client.post(url, json=payload, headers=headers)
            resp.raise_for_status()
            data = resp.json()
            choices = data.get("choices") or []
            if not choices:
                return None
            message = choices[0].get("message") or {}
            text = (message.get("content") or "").strip()
            return text or None
    except Exception as exc:
        logger.warning("Cloud LLM (%s/%s) unavailable or failed; falling back: %s", settings.LLM_PROVIDER, settings.LLM_MODEL, exc)
        return None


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


_DECISION_CLAIM_RE = re.compile(
    r"\b(?:claim\s+(?:is|was|has\s+been|should\s+be|will\s+be)\s+(?:approved|rejected|denied)"
    r"|(?:approve|reject|deny)\s+the\s+claim"
    r"|claim\s+(?:approved|rejected|denied))\b",
    re.IGNORECASE,
)
_NEGATION_PREFIX_RE = re.compile(
    r"\b(?:not|never|cannot|can't|won't|neither|nor|without)\b",
    re.IGNORECASE,
)
_CURRENCY_OR_LARGE_NUM_RE = re.compile(
    r"(?:₹|\$|INR|USD)\s*[0-9][0-9,]*(?:\.[0-9]+)?|\b[0-9][0-9,]{2,}(?:\.[0-9]+)?\b"
)
_ALNUM_ID_RE = re.compile(r"\b[A-Z]{2,6}[-_]?[0-9]{2,}[A-Z0-9-]*\b")


def _normalize_for_grounding(text: str) -> str:
    """Normalize commas in numbers for consistent substring grounding checks."""
    return re.sub(r"(?<=\d),(?=\d)", "", text)


def _verify_llm_grounding(narrative: str, source_corpus: str) -> tuple[bool, list[str]]:
    """Reverse-verify LLM narrative against deterministic facts and retrieved evidence."""
    violations: list[str] = []

    for decision_match in _DECISION_CLAIM_RE.finditer(narrative):
        prefix = narrative[max(0, decision_match.start() - 32) : decision_match.start()]
        if not _NEGATION_PREFIX_RE.search(prefix):
            violations.append(f"Unauthorized decision phrase: '{decision_match.group(0)}'")
            break

    norm_narrative = _normalize_for_grounding(narrative)
    norm_source = _normalize_for_grounding(source_corpus)

    for num_match in _CURRENCY_OR_LARGE_NUM_RE.finditer(norm_narrative):
        digits_only = re.sub(r"[^0-9.]", "", num_match.group(0)).rstrip(".")
        if len(digits_only.replace(".", "")) >= 3 and digits_only not in norm_source:
            violations.append(f"Ungrounded number/amount: '{num_match.group(0).strip()}'")

    for id_match in _ALNUM_ID_RE.finditer(narrative):
        token = id_match.group(0)
        if token not in source_corpus:
            violations.append(f"Ungrounded identifier: '{token}'")

    return len(violations) == 0, violations


def _build_resolution_checklist(
    state: WorkflowState,
    rule_results: list[dict[str, Any]],
) -> list[dict[str, str]]:
    """Build deterministic counterfactual action items needed to resolve review/failure states."""
    checklist: list[dict[str, str]] = []
    if state.get("document_readiness") == "BLOCKED":
        checklist.append(
            {
                "rule_id": "DOC_READINESS",
                "priority": "HIGH",
                "action": "Upload and complete processing of required claim documents before re-running workflow.",
            }
        )

    for rr in rule_results:
        status_val = rr.get("status")
        rule_id = str(rr.get("rule_id") or "RULE")
        explanation = str(rr.get("explanation") or "").strip()
        if status_val == "FAIL":
            checklist.append(
                {
                    "rule_id": rule_id,
                    "priority": "HIGH",
                    "action": f"Resolve failing check ({rule_id}): {explanation}",
                }
            )
        elif status_val == "NEEDS_REVIEW":
            checklist.append(
                {
                    "rule_id": rule_id,
                    "priority": "MEDIUM",
                    "action": f"Verify conflict ({rule_id}) against source documents: {explanation}",
                }
            )
        elif status_val == "INSUFFICIENT_EVIDENCE":
            checklist.append(
                {
                    "rule_id": rule_id,
                    "priority": "MEDIUM",
                    "action": f"Provide missing evidence for {rule_id}: {explanation}",
                }
            )

    return checklist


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

    retrieved_snippets = [
        f"[{r.get('original_filename') or 'doc'} p.{r.get('page_start') or '?'}] {(r.get('retrieved_text') or '')[:200]}"
        for r in retrieved[:3]
        if r.get("retrieved_text")
    ]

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
        f"Top Retrieved Clauses: {retrieved_snippets}\n"
    )

    settings = get_settings()
    cloud_text = _call_cloud_llm_summary(prompt)
    ollama_text = None if cloud_text else _call_ollama_summary(prompt)

    source_corpus = json.dumps(
        {
            "case_context": state.get("case_context"),
            "document_readiness": state.get("document_readiness"),
            "overall_verification_status": state.get("overall_verification_status"),
            "verification_summary": verification_summary,
            "document_summary": doc_summary,
            "rule_results": rule_results,
            "retrieved_evidence": retrieved,
        },
        default=str,
    )

    warning_msg: str | None = None
    used_model: str | None = None
    grounding_check: dict[str, Any] = {
        "passed": True,
        "violations": [],
        "fallback_applied": False,
    }

    candidate_text = cloud_text or ollama_text
    if candidate_text:
        is_grounded, violations = _verify_llm_grounding(candidate_text, source_corpus)
        if not is_grounded:
            logger.warning(
                "LLM output failed reverse grounding check (%s); falling back to deterministic template.",
                violations,
            )
            grounding_check = {
                "passed": False,
                "violations": violations,
                "fallback_applied": True,
            }
            candidate_text = None
            warning_msg = (
                "LLM output failed reverse grounding verification; "
                "generated deterministic template report."
            )

    if candidate_text and cloud_text:
        model_tag = re.sub(r"[^A-Za-z0-9]+", "_", settings.LLM_MODEL).strip("_").upper()
        generation_method = f"LLM_{model_tag}_GROUNDED"[:64]
        narrative = candidate_text
        used_model = settings.LLM_MODEL
    elif candidate_text and ollama_text:
        model_tag = re.sub(r"[^A-Za-z0-9]+", "_", settings.OLLAMA_MODEL).strip("_").upper()
        generation_method = f"OLLAMA_{model_tag}_GROUNDED"[:64]
        narrative = candidate_text
        used_model = settings.OLLAMA_MODEL
    else:
        generation_method = "DETERMINISTIC_TEMPLATE"
        if warning_msg is None:
            warning_msg = "LLM unavailable; generated deterministic template report."
            grounding_check["mode"] = "deterministic"
        narrative = (
            f"Case {(state.get('case_context') or {}).get('case_number', state.get('case_id'))} "
            f"evaluated with document readiness '{state.get('document_readiness')}' "
            f"({doc_summary.get('completed_documents', 0)}/{doc_summary.get('total_documents', 0)} completed documents). "
            f"Deterministic verification overall status: {state.get('overall_verification_status') or 'NOT_RUN'}. "
            f"Human review required: {'Yes' if state.get('requires_human_review') else 'No'}."
        )

    resolution_checklist = _build_resolution_checklist(state, rule_results)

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
        "resolution_checklist": resolution_checklist,
        "grounding_check": grounding_check,
        "limitations": limitations,
        "narrative_summary": narrative,
        "report_generation_method": generation_method,
        "llm_model": used_model,
    }

    return report, generation_method, warning_msg
