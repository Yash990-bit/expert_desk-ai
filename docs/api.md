# ExpertDesk AI — API Contracts

Base URL: `/api/v1`

## Phase 1 — Health Checks (Implemented)
- `GET /health` — Liveness check (`200 OK`)
- `GET /api/v1/health/ready` — Readiness check verifying PostgreSQL connectivity (`200 OK` / `503 Service Unavailable`)

## Phase 2 — Authentication, Users & Case Management (Implemented)

### Authentication (`/api/v1/auth`)
- `POST /api/v1/auth/register` (`201 Created`) — Public employee registration. Always assigns `CLAIMS_PROCESSOR` role. Rejects duplicate emails (`409`) and weak passwords (`422`).
- `POST /api/v1/auth/login` (`200 OK`) — Validates email/password and active status with sliding-window brute-force protection (`429` on repeated failures); returns `{ access_token, token_type: "bearer", expires_in, user }`.
- `POST /api/v1/auth/demo` (`200 OK`) — One-click demo workspace login for `CLAIMS_PROCESSOR` or `SENIOR_REVIEWER`.
- `GET /api/v1/auth/me` (`200 OK`) — Returns authenticated user profile (never includes `password_hash`).
- `POST /api/v1/auth/logout` (`200 OK`) — Revokes the active JWT's `jti` server-side in `revoked_tokens` and ends the session immediately.

### User Management (`/api/v1/users`)
- `GET /api/v1/users` (`200 OK`) — List users (`ADMIN` only).
- `GET /api/v1/users/assignable` (`200 OK`) — List active users for case assignment (`ADMIN`, `SENIOR_REVIEWER`).
- `POST /api/v1/users` (`201 Created`) — Provision a user with an explicit role (`ADMIN` only).
- `PATCH /api/v1/users/{user_id}` (`200 OK`) — Update user name, role, or `is_active` (`ADMIN` only).

### Case Management (`/api/v1/cases`)
- `GET /api/v1/cases/dashboard` (`200 OK`) — Total accessible cases, counts by status, and 5 most recent cases.
- `POST /api/v1/cases` (`201 Created`) — Create a `MOTOR_INSURANCE` claim case; supports `Idempotency-Key` header and duplicate submission guard (`409` on rapid duplicate).
- `GET /api/v1/cases` (`200 OK`) — Offset and cursor-paginated listing (`page`, `page_size`, `cursor`, `next_cursor`, `has_more`, `search`, `status`, `claim_type`, `sort_order`), scoped by role & ownership.
- `GET /api/v1/cases/{case_id}` (`200 OK`) — Retrieve authorized case details with `ETag` version header (`404` if missing or unauthorized).
- `PATCH /api/v1/cases/{case_id}` (`200 OK`) — Update permitted fields with optimistic locking (`version` / `If-Match`, returning `409` on stale concurrent edits and `422` on null required fields; `assigned_to` restricted to `ADMIN` / `SENIOR_REVIEWER`).
- `PATCH /api/v1/cases/{case_id}/status` (`200 OK`) — Controlled status transition via state machine (`400` on invalid transition; `COMPLETED` requires `SENIOR_REVIEWER`/`ADMIN`, at least one `COMPLETED` document, and a `REVIEW_COMPLETED` human review).
- `DELETE /api/v1/cases/{case_id}` (`204 No Content`) — Soft-delete case (`is_deleted = true`), restricted to `ADMIN`.

## Phase 3 — Document Intelligence (Implemented)
- `POST /api/v1/cases/{case_id}/documents` (`201 Created`) — Upload and validate a PDF (`<= 20 MB`), store with UUID key, and queue Docling processing.
- `GET /api/v1/cases/{case_id}/documents` (`200 OK`) — Paginated list of documents for an authorized case.
- `GET /api/v1/documents/{document_id}` (`200 OK`) — Retrieve document metadata and extracted text.
- `GET /api/v1/documents/{document_id}/status` (`200 OK`) — Retrieve current processing status and error details.
- `GET /api/v1/documents/{document_id}/extraction` (`200 OK`) — Retrieve classification, structured extraction, tables, and source provenance.
- `POST /api/v1/documents/{document_id}/retry` (`202 Accepted`) — Re-queue document processing.
- `GET /api/v1/documents/{document_id}/download` (`200 OK`) — Download the original uploaded PDF (authorized users only).

## Phase 4 — Policy Retrieval Engine (Implemented)
- `POST /api/v1/documents/{document_id}/index` (`200 OK`) — Chunk, embed, and index a completed Phase 3 document (idempotent).
- `POST /api/v1/documents/{document_id}/reindex` (`200 OK`) — Rebuild chunks, Qdrant vectors, and BM25 entries for a document.
- `GET /api/v1/documents/{document_id}/index-status` (`200 OK`) — Retrieve indexing status, chunk count, and embedding model.
- `DELETE /api/v1/documents/{document_id}/index` (`200 OK`) — Remove Qdrant vectors, BM25 entries, and chunk records while preserving the source PDF.
- `POST /api/v1/cases/{case_id}/search` (`200 OK`) — Case-scoped `dense`, `bm25`, or `hybrid` RRF search with optional cross-encoder reranking.
- `POST /api/v1/documents/{document_id}/search` (`200 OK`) — Document-scoped `dense`, `bm25`, or `hybrid` RRF search.

## Phase 5 — Verification & Business Rules Engine (Implemented)
- `POST /api/v1/cases/{case_id}/verification/run` (`201 Created`) — Execute all 8 deterministic verification rules and persist the run, results, and evidence.
- `GET /api/v1/cases/{case_id}/verification` (`200 OK`) — Retrieve the latest verification run and historical run list.
- `GET /api/v1/cases/{case_id}/verification/rules` (`200 OK`) — List all registered verification rules and their metadata.
- `GET /api/v1/cases/{case_id}/verification/{run_id}` (`200 OK`) — Retrieve a specific historical verification run for an authorized case.

## Phase 6 — LangGraph Agentic Workflow (Implemented)
- `POST /api/v1/cases/{case_id}/workflow/run` (`201 Created`) — Execute the stateful LangGraph claim workflow (`409` on duplicate/active run).
- `GET /api/v1/cases/{case_id}/workflow` (`200 OK`) — List workflow execution history for an authorized case.
- `GET /api/v1/cases/{case_id}/workflow/{workflow_id}` (`200 OK`) — Retrieve workflow details, status, and review records.
- `GET /api/v1/cases/{case_id}/workflow/{workflow_id}/events` (`200 OK`) — Retrieve ordered workflow audit events.
- `GET /api/v1/cases/{case_id}/workflow/{workflow_id}/report` (`200 OK`) — Retrieve the grounded workflow report.
- `POST /api/v1/cases/{case_id}/workflow/{workflow_id}/review` (`201 Created`) — Submit human review (`SENIOR_REVIEWER` / `ADMIN` only; `409` on duplicate review).
- `POST /api/v1/cases/{case_id}/workflow/{workflow_id}/resume` (`200 OK`) — Resume reviewed workflow (`SENIOR_REVIEWER` / `ADMIN` only).
- `POST /api/v1/cases/{case_id}/workflow/{workflow_id}/cancel` (`200 OK`) — Cancel a non-terminal workflow.
