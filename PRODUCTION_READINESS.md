# Production Readiness Checklist (`PRODUCTION_READINESS.md`)

## 1. Readiness Matrix

| Area | Status | Evidence / Notes |
| :--- | :---: | :--- |
| **Backend Test Suite (Phases 1–6)** | **PASS** | `50 passed, 0 failed` (`backend/.venv/bin/pytest -v`). |
| **Frontend TypeScript & Build** | **PASS** | `cd frontend && pnpm build` (`tsc -b && vite build`, 170 modules, `0` errors). |
| **Browser E2E (Login-to-Review & Doc-to-Report)** | **PASS** | Verified via Playwright headless Chromium, `0` console/page/5xx errors. |
| **Deterministic Verification (8 Rules)** | **PASS** | `15/15` synthetic scenarios matched (`exact_agreement: 1.0`), repeat determinism verified. |
| **Workflow Resume & `verification_run_id` Integrity** | **PASS** | Original `verification_run_id` preserved on human-review resume. |
| **Cross-User RBAC Isolation** | **PASS** | Verified in pytest and Playwright E2E (`404/404/404` on unauthorized case/workflow/verification). |
| **CI/CD Quality Gates** | **PASS** | Configured in [.github/workflows/ci.yml](.github/workflows/ci.yml). |
| **Gate 1 — Production Config Hardening** | **PASS** | Fail-fast `validate_production_security` in `backend/app/core/config.py` + `.env.production.example`. |
| **Gate 2 — PostgreSQL Backup & Restore Drill** | **PASS** | `pg_dump` (`154K`) restored into `expertdesk_restore_drill` DB; row counts matched 100% (`cases: 7`, `documents: 5`, `users: 10`, `verification_runs: 6`, `workflow_runs: 5`). |
| **Gate 3 — Qdrant Snapshot & Restore Drill** | **PASS** | Snapshot restored into `expert_desk_restore_drill` (`points_count: 2` matched) and vector search verified. |
| **Gate 4 — Live Local Ollama Inference** | **PASS (with model note)** | Live `http://127.0.0.1:11434` tested with `gemma2:2b` (`OLLAMA_QWEN_WITH_DETERMINISTIC_GROUNDING`, `33.62s`); deterministic template fallback verified (`3/3`). |

## 2. Rollback Plan
1. Revert container image / Git commit (`git checkout <previous-release-tag>`).
2. Run `alembic downgrade -1` only if a schema migration was part of the failed release.
3. Historical `verification_runs`, `workflow_runs`, `workflow_events`, and `workflow_reports` rows are preserved in PostgreSQL.

## 3. Release Decision
**Verdict:** **CONDITIONALLY READY** — All four pre-production hardening gates (config validation, PostgreSQL backup/restore, Qdrant snapshot/restore, and live Ollama inference + deterministic fallback) have been executed and verified locally. Final production go-live requires target-host TLS termination, production `SECRET_KEY` / DB credentials, and pulling `qwen2.5:3b-instruct` (or keeping `gemma2:2b` / deterministic fallback).
