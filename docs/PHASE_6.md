# ExpertDesk AI — Phase 6: LangGraph Agentic Workflow

## 1. Objective
Phase 6 connects Phase 3 (Document Intelligence), Phase 4 (Policy Retrieval), and Phase 5 (Deterministic Verification) into a stateful, auditable **LangGraph `StateGraph`** that coordinates claim analysis, routes uncertain/conflicting cases to human review, and generates grounded reports with optional local Ollama (`qwen2.5:3b-instruct`) narrative summaries.

LangGraph is strictly an **orchestration layer** — it never approves or rejects insurance claims and never overrides deterministic Phase 5 rule statuses.

## 2. Graph Flow
```text
START
  │
  ▼
validate_case_access
  │
  ▼
load_case_context
  │
  ▼
inspect_document_readiness
  │
  ├── (BLOCKED: 0 completed docs) ──────────────────────┐
  │                                                     ▼
  └── (READY / PARTIALLY_READY) ──► retrieve_supporting_evidence
                                          │
                                          ▼
                                  run_deterministic_verification (Phase 5)
                                          │
                                          ▼
                                  analyze_verification_results
                                          │
                                          ▼
                                  generate_explanation_and_report (Ollama / Template fallback)
                                          │
  ┌───────────────────────────────────────┘
  ▼
route_after_report
  ├── (requires_human_review) ──► await_human_review (WAITING_FOR_REVIEW / BLOCKED) ──┐
  └── (all PASS & READY) ────────────────────────────────────────────────────────────┼──► persist_workflow_result ──► END
```

## 3. Database Tables (Migration `41e2fffe8f73`)
- `workflow_runs`: execution ID, `case_id`, `initiated_by`, `workflow_version`, `status` (`PENDING`, `RUNNING`, `WAITING_FOR_REVIEW`, `BLOCKED`, `COMPLETED`, `FAILED`, `CANCELLED`), `current_node`, `verification_run_id`, `document_readiness`, `retrieval_status`, `final_outcome`, `requires_human_review`, `state_snapshot` (JSONB), `started_at`, `completed_at`.
- `workflow_events`: ordered node-level audit log (`node_name`, `event_type`, `status`, `message`, `structured_metadata`).
- `workflow_reviews`: authorized `SENIOR_REVIEWER`/`ADMIN` decisions (`REVIEW_COMPLETED`, `ADDITIONAL_INFORMATION_REQUIRED`, `ESCALATED`) and `review_notes`.
- `workflow_reports`: persisted structured JSON report + `generation_method` (`OLLAMA_QWEN_WITH_DETERMINISTIC_GROUNDING` or `DETERMINISTIC_TEMPLATE`).

## 4. API Endpoints
- `POST /api/v1/cases/{case_id}/workflow/run` (`201`)
- `GET /api/v1/cases/{case_id}/workflow` (`200`)
- `GET /api/v1/cases/{case_id}/workflow/{workflow_id}` (`200`)
- `GET /api/v1/cases/{case_id}/workflow/{workflow_id}/events` (`200`)
- `GET /api/v1/cases/{case_id}/workflow/{workflow_id}/report` (`200`)
- `POST /api/v1/cases/{case_id}/workflow/{workflow_id}/review` (`201`, `SENIOR_REVIEWER` / `ADMIN` only)
- `POST /api/v1/cases/{case_id}/workflow/{workflow_id}/resume` (`200`, `SENIOR_REVIEWER` / `ADMIN` only)
- `POST /api/v1/cases/{case_id}/workflow/{workflow_id}/cancel` (`200`)

## 5. Checkpointing & Known Limitations
- In-graph execution uses LangGraph `MemorySaver` when `LANGGRAPH_CHECKPOINT_ENABLED=true`, while durable cross-restart persistence and resume rely on PostgreSQL `workflow_runs.state_snapshot`, `workflow_events`, and `workflow_reviews`.
- Resuming a reviewed workflow transitions `WAITING_FOR_REVIEW`/`BLOCKED` -> `COMPLETED` without rerunning Phase 5 verification.
- Ollama (`qwen2.5:3b-instruct`) is optional; if unreachable or disabled, reports fall back cleanly to `DETERMINISTIC_TEMPLATE`.
