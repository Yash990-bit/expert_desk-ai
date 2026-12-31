# ExpertDesk AI — Database Design

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    users ||--o{ revoked_tokens : "revokes"
    users ||--o{ cases : "creates (created_by)"
    users ||--o{ cases : "assigned_to"
    users ||--o{ documents : "uploads"
    users ||--o{ verification_runs : "triggers"
    users ||--o{ workflow_runs : "initiates"
    users ||--o{ workflow_reviews : "submits"

    cases ||--o{ documents : "contains"
    cases ||--o{ document_chunks : "indexes"
    cases ||--o{ verification_runs : "evaluates"
    cases ||--o{ workflow_runs : "orchestrates"

    documents ||--o{ document_chunks : "splits into"
    documents ||--o{ verification_evidence : "cited by"

    verification_runs ||--o{ verification_results : "produces"
    verification_results ||--o{ verification_evidence : "supported by"

    workflow_runs ||--o| verification_runs : "references"
    workflow_runs ||--o{ workflow_events : "logs"
    workflow_runs ||--o{ workflow_reviews : "receives"
    workflow_runs ||--o| workflow_reports : "generates"
```

---

## 2. Relational Database (PostgreSQL)

All entity tables use `UUID` primary keys (except `revoked_tokens.jti`), explicit foreign keys, and timezone-aware `TIMESTAMPTZ` timestamps.

### Core Tables

1. **`users`**
   - `id` (UUID, PK)
   - `full_name` (VARCHAR(150))
   - `email` (VARCHAR(255), unique, indexed)
   - `password_hash` (VARCHAR(255))
   - `role` (ENUM `user_role`: `ADMIN`, `CLAIMS_PROCESSOR`, `SENIOR_REVIEWER`)
   - `is_active` (BOOLEAN, default `true`)
   - `created_at`, `updated_at` (TIMESTAMPTZ)

2. **`revoked_tokens`**
   - `jti` (VARCHAR(64), PK)
   - `user_id` (UUID, FK -> `users.id` ON DELETE CASCADE, indexed)
   - `expires_at` (TIMESTAMPTZ, indexed)
   - `revoked_at` (TIMESTAMPTZ)

3. **`cases`**
   - `id` (UUID, PK)
   - `case_number` (VARCHAR(32), unique, indexed — e.g. `CLM-20261225-651EC2`)
   - `title` (VARCHAR(255))
   - `description` (TEXT, nullable)
   - `claim_type` (ENUM `claim_type`: `MOTOR_INSURANCE`)
   - `vehicle_registration_number` (VARCHAR(32), indexed)
   - `claimant_name` (VARCHAR(150))
   - `accident_date` (DATE)
   - `status` (ENUM `case_status`: `CREATED`, `DOCUMENTS_PENDING`, `PROCESSING`, `ANALYSIS_COMPLETED`, `NEEDS_REVIEW`, `ESCALATED`, `COMPLETED`)
   - `is_deleted` (BOOLEAN, default `false`, indexed)
   - `version` (INTEGER, default `1` — optimistic locking)
   - `idempotency_key` (VARCHAR(128), nullable, indexed)
   - `created_by` (UUID, FK -> `users.id` ON DELETE RESTRICT, indexed)
   - `assigned_to` (UUID, FK -> `users.id` ON DELETE SET NULL, nullable, indexed)
   - `created_at`, `updated_at` (TIMESTAMPTZ)

4. **`documents`**
   - `id` (UUID, PK)
   - `case_id` (UUID, FK -> `cases.id` ON DELETE CASCADE, indexed)
   - `uploaded_by` (UUID, FK -> `users.id` ON DELETE RESTRICT, indexed)
   - `original_filename` (VARCHAR(255))
   - `storage_key` (VARCHAR(255), unique, indexed)
   - `mime_type` (VARCHAR(100))
   - `file_extension` (VARCHAR(20))
   - `file_size_bytes` (BIGINT)
   - `sha256_hash` (VARCHAR(64), indexed)
   - `file_content` (BYTEA, nullable — database persistence fallback)
   - `document_type` (ENUM `document_type`: `MOTOR_INSURANCE_POLICY`, `CLAIM_FORM`, `REPAIR_ESTIMATE`, `REPAIR_INVOICE`, `POLICE_REPORT`, `UNKNOWN`)
   - `classification_confidence` (FLOAT, nullable)
   - `processing_status` (ENUM `document_processing_status`: `UPLOADED`, `QUEUED`, `PROCESSING`, `PARSED`, `CLASSIFIED`, `EXTRACTED`, `COMPLETED`, `FAILED`)
   - `page_count` (INTEGER, nullable)
   - `extracted_text` (TEXT, nullable)
   - `structured_content` (JSONB, nullable)
   - `extraction_metadata` (JSONB, nullable)
   - `processing_error` (TEXT, nullable)
   - `indexing_status` (ENUM `document_indexing_status`: `NOT_INDEXED`, `INDEXING`, `INDEXED`, `FAILED`)
   - `embedding_model` (VARCHAR(150), nullable)
   - `indexing_error` (TEXT, nullable)
   - `indexed_at`, `processed_at`, `created_at`, `updated_at` (TIMESTAMPTZ)

5. **`document_chunks`**
   - `id` (UUID, PK)
   - `document_id` (UUID, FK -> `documents.id` ON DELETE CASCADE, indexed)
   - `case_id` (UUID, FK -> `cases.id` ON DELETE CASCADE, indexed)
   - `chunk_index` (INTEGER)
   - `content` (TEXT)
   - `content_hash` (VARCHAR(64), indexed)
   - `token_count` (INTEGER)
   - `page_number` (INTEGER, nullable)
   - `section_title` (VARCHAR(255), nullable)
   - `chunk_type` (VARCHAR(50))
   - `metadata_json` (JSONB, nullable)
   - `created_at` (TIMESTAMPTZ)

6. **`verification_runs`**
   - `id` (UUID, PK)
   - `case_id` (UUID, FK -> `cases.id` ON DELETE CASCADE, indexed)
   - `triggered_by` (UUID, FK -> `users.id` ON DELETE RESTRICT, indexed)
   - `run_number` (INTEGER)
   - `overall_status` (ENUM `verification_run_status`: `PASS`, `FAIL`, `NEEDS_REVIEW`, `INSUFFICIENT_EVIDENCE`)
   - `total_rules`, `passed_count`, `failed_count`, `needs_review_count`, `not_applicable_count`, `insufficient_evidence_count` (INTEGER)
   - `rules_version` (VARCHAR(32))
   - `summary_text` (TEXT, nullable)
   - `started_at`, `completed_at`, `created_at` (TIMESTAMPTZ)

7. **`verification_results`**
   - `id` (UUID, PK)
   - `verification_run_id` (UUID, FK -> `verification_runs.id` ON DELETE CASCADE, indexed)
   - `rule_id` (VARCHAR(100), indexed)
   - `rule_name` (VARCHAR(255))
   - `rule_category` (VARCHAR(100))
   - `rule_version` (VARCHAR(32))
   - `severity` (ENUM `rule_severity`: `LOW`, `MEDIUM`, `HIGH`, `CRITICAL`)
   - `status` (ENUM `verification_rule_status`: `PASS`, `FAIL`, `NEEDS_REVIEW`, `NOT_APPLICABLE`, `INSUFFICIENT_EVIDENCE`)
   - `expected_condition`, `observed_summary`, `explanation` (TEXT)
   - `metadata_json` (JSONB, nullable)
   - `created_at` (TIMESTAMPTZ)

8. **`verification_evidence`**
   - `id` (UUID, PK)
   - `verification_result_id` (UUID, FK -> `verification_results.id` ON DELETE CASCADE, indexed)
   - `document_id` (UUID, FK -> `documents.id` ON DELETE SET NULL, nullable)
   - `original_filename` (VARCHAR(255), nullable)
   - `document_type` (VARCHAR(100), nullable)
   - `source_element_id` (VARCHAR(100), nullable)
   - `page_number` (INTEGER, nullable)
   - `field_name` (VARCHAR(100), nullable)
   - `observed_value` (TEXT, nullable)
   - `quoted_text` (TEXT, nullable)
   - `source_type` (VARCHAR(50))

9. **`workflow_runs`**
   - `id` (UUID, PK)
   - `case_id` (UUID, FK -> `cases.id` ON DELETE CASCADE, indexed)
   - `initiated_by` (UUID, FK -> `users.id` ON DELETE RESTRICT, indexed)
   - `workflow_type` (VARCHAR(64))
   - `workflow_version` (VARCHAR(32))
   - `status` (ENUM `workflow_status`: `PENDING`, `RUNNING`, `WAITING_FOR_REVIEW`, `BLOCKED`, `COMPLETED`, `FAILED`, `CANCELLED`)
   - `current_node` (VARCHAR(100), nullable)
   - `verification_run_id` (UUID, FK -> `verification_runs.id` ON DELETE SET NULL, nullable)
   - `document_readiness`, `retrieval_status`, `final_outcome` (VARCHAR, nullable)
   - `requires_human_review` (BOOLEAN)
   - `state_snapshot` (JSONB, nullable)
   - `error_message` (TEXT, nullable)
   - `started_at`, `completed_at`, `created_at`, `updated_at` (TIMESTAMPTZ)

10. **`workflow_events`**
    - `id` (UUID, PK)
    - `workflow_run_id` (UUID, FK -> `workflow_runs.id` ON DELETE CASCADE, indexed)
    - `node_name` (VARCHAR(100))
    - `event_type` (VARCHAR(50))
    - `status` (VARCHAR(50))
    - `message` (TEXT)
    - `structured_metadata` (JSONB, nullable)
    - `created_at` (TIMESTAMPTZ, indexed)

11. **`workflow_reviews`**
    - `id` (UUID, PK)
    - `workflow_run_id` (UUID, FK -> `workflow_runs.id` ON DELETE CASCADE, indexed)
    - `reviewer_id` (UUID, FK -> `users.id` ON DELETE RESTRICT, indexed)
    - `review_status` (ENUM `human_review_outcome`: `REVIEW_COMPLETED`, `ADDITIONAL_INFO_REQUIRED`, `ESCALATED`)
    - `review_notes` (TEXT)
    - `created_at`, `updated_at` (TIMESTAMPTZ)

12. **`workflow_reports`**
    - `id` (UUID, PK)
    - `workflow_run_id` (UUID, FK -> `workflow_runs.id` ON DELETE CASCADE, unique, indexed)
    - `report_content` (JSONB)
    - `report_version` (VARCHAR(32))
    - `generation_method` (VARCHAR(64))
    - `generated_at` (TIMESTAMPTZ)

---

## 3. Case Status State Machine

Allowed transitions (enforced in `app/services/case_status_service.py` & `app/services/case_service.py`):
- `CREATED` -> `DOCUMENTS_PENDING`
- `DOCUMENTS_PENDING` -> `PROCESSING`
- `PROCESSING` -> `ANALYSIS_COMPLETED`
- `ANALYSIS_COMPLETED` -> `NEEDS_REVIEW`
- `NEEDS_REVIEW` -> `ESCALATED`, `COMPLETED`
- `ESCALATED` -> `NEEDS_REVIEW`, `COMPLETED`
- `COMPLETED` -> *(terminal — requires `SENIOR_REVIEWER` or `ADMIN`, at least one `COMPLETED` document, and a recorded `REVIEW_COMPLETED` human review)*

---

## 4. Vector Database (Qdrant)

Collection: `expertdesk_document_chunks` (configurable via `QDRANT_COLLECTION_NAME`)
- **Vector:** Sentence-Transformer dense embedding (`BAAI/bge-small-en-v1.5`, 384-dim, cosine distance).
- **Payload:**
  - `case_id` (string, UUID)
  - `document_id` (string, UUID)
  - `chunk_id` (string, UUID)
  - `page_number` (integer, nullable)
  - `section_title` (string, nullable)
  - `content` (string)
