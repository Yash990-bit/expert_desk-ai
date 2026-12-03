# Phase 8 Pre-Implementation Repository Audit & Baseline (`PHASE_8_AUDIT.md`)

## 1. Existing Architecture (Phases 1–7)
- **Frontend (`frontend/`):** React 19 + TypeScript 5.7 + Vite 6 + Tailwind CSS v4 + TanStack Query v5 + Axios (`pnpm`).
- **Backend (`backend/app/`):** FastAPI + SQLAlchemy 2 + Alembic + PostgreSQL 16 (`localhost:5433`) + Qdrant (`localhost:6333`).
- **AI Engine (`ai_engine/`):** Docling PDF ingestion, rule-based structured field extraction, local embeddings (`BAAI/bge-small-en-v1.5`), BM25 + Qdrant RRF + `cross-encoder/ms-marco-MiniLM-L-6-v2` reranker, 8 deterministic verification rules, LangGraph orchestration with PostgreSQL persistence, and local Ollama (`qwen2.5:3b-instruct` / `gemma2:2b`) with deterministic template fallback.

## 2. Existing Baseline (Verified at Start of Phase 8)
- **Backend Pytest Suite:** `50 passed, 0 failed`.
- **Frontend Build (`cd frontend && pnpm build`):** `tsc -b && vite build` passed (`170 modules`, `0` errors).
- **Playwright Browser E2E:** Verified full login-to-review & document-to-report journey, cross-user isolation, and unchanged `verification_run_id` across workflow resume.

## 3. Identified Evaluation & Release Gaps (Addressed in Phase 8)
1. **No versioned golden dataset:** `data/evaluation/` was empty prior to Phase 8.
2. **No extraction evaluation:** No field-level exact/normalized match, precision/recall/F1, or provenance accuracy evaluator existed.
3. **Partial retrieval/verification/workflow evals:** Printed to stdout without Recall@1/3/10, nDCG@K, multi-class confusion matrices, or machine-readable JSON reports.
4. **No CI/CD quality gates:** `.github/workflows/` did not exist.
5. **No API latency / concurrency measurements or release-readiness checklist.**
