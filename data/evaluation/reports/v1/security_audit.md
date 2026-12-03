# Phase 8 Security & RBAC Audit (`security_audit.md`)

## 1. Roles Verified (Derived from Backend `UserRole`)
- `CLAIMS_PROCESSOR`
- `SENIOR_REVIEWER`
- `ADMIN`

## 2. Authorization & Cross-User Isolation (Verified via Pytest + Playwright E2E)
- **Self-registration role lock (`test_register_ignores_privileged_role_injection`):** Public `/api/v1/auth/register` always provisions `CLAIMS_PROCESSOR` and ignores injected privileged roles.
- **Admin endpoint protection (`test_claims_processor_cannot_access_admin_endpoints`):** `CLAIMS_PROCESSOR` receives `403 Forbidden` on `/api/v1/users` admin endpoints.
- **Cross-user isolation (`test_user_isolation_and_role_based_case_access` + Playwright E2E `e2e_full_signoff.py`):**
  - User B (`CLAIMS_PROCESSOR`) sees `0` of User A's cases in `/cases`.
  - Direct API requests by User B to User A's `/api/v1/cases/{id}`, `/api/v1/cases/{id}/workflow`, and `/api/v1/cases/{id}/verification` returned **`HTTP 404 / 404 / 404`** (preventing both unauthorized access and case enumeration).
- **Human-review & resume RBAC (`test_workflow_human_review_resume_ollama_and_security` + UI):** `CLAIMS_PROCESSOR` is rejected with `403` on `/workflow/{id}/review` and `/workflow/{id}/resume`; reviewer identity is derived exclusively from the authenticated JWT context.

## 3. Input Validation, Upload Security & Token Hygiene
- **JWT Storage:** Frontend `AuthContext` stores the JWT in React memory (`useState`), not `localStorage` or `sessionStorage`, mitigating persistent XSS token theft.
- **Password Hashing:** `argon2-cffi` (`Argon2id`) verified in `test_auth.py`.
- **File Upload Guards (`test_documents.py`):** Rejects non-PDF extensions, invalid MIME types, empty files, corrupted PDFs, path-traversal storage keys, and oversized PDFs (`413`).
- **SQL Injection:** Parameterized SQLAlchemy ORM/Core queries throughout `backend/app/repositories/`.

## 4. Security Findings & Pre-Production Remediations
| Severity | Finding | Status | Remediation Required Before Prod |
| :--- | :--- | :--- | :--- |
| **HIGH** | Default dev `SECRET_KEY` (`change-me-to-a-secure-random-string-at-least-32-chars`) in `.env.example` / `config.py` | Expected in dev | Inject cryptographically random `SECRET_KEY` (>=32 chars) via production secrets manager; set `DEBUG=false`, `APP_ENV=production`. |
| **MEDIUM** | `CORS_ORIGINS` defaults to localhost dev ports (`http://localhost:5173,http://127.0.0.1:5173`) | Expected in dev | Restrict `CORS_ORIGINS` to exact production HTTPS origin(s). |
| **INFO** | Automated CVE dependency scan (`pip-audit` / `pnpm audit`) | `NOT TESTED` in offline sandbox | Run `pip-audit` and `pnpm audit` in CI with network access before production release. |
