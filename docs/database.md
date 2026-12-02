# ExpertDesk AI — Database Design

## 1. Relational Database (PostgreSQL)

All tables use `UUID` primary keys, explicit foreign keys, `created_at` / `updated_at` timestamps, and indexes on foreign keys and query columns.

### Core Tables

1. **`users`**
   - `id` (UUID, PK)
   - `email` (VARCHAR, unique, indexed)
   - `full_name` (VARCHAR)
   - `hashed_password` (VARCHAR)
   - `role` (ENUM: `ADMINISTRATOR`, `CLAIMS_PROCESSOR`, `SENIOR_REVIEWER`)
   - `is_active` (BOOLEAN)
   - `created_at`, `updated_at` (TIMESTAMPTZ)

2. **`cases`**
   - `id` (UUID, PK)
   - `case_reference` (VARCHAR, unique, indexed — e.g. `CLM-2026-0001`)
   - `title` (VARCHAR)
   - `description` (TEXT, nullable)
   - `status` (ENUM: `CREATED`, `DOCUMENTS_PENDING`, `PROCESSING`, `ANALYSIS_COMPLETED`, `NEEDS_REVIEW`, `ESCALATED`, `COMPLETED`)
   - `owner_id` (UUID, FK -> `users.id`, indexed)
   - `assigned_reviewer_id` (UUID, FK -> `users.id`, nullable)
   - `created_at`, `updated_at` (TIMESTAMPTZ)

3. **`documents`**
   - `id` (UUID, PK)
   - `case_id` (UUID, FK -> `cases.id`, indexed)
   - `original_filename` (VARCHAR)
   - `stored_path` (VARCHAR)
   - `content_type` (VARCHAR)
   - `file_size_bytes` (BIGINT)
   - `sha256_hash` (VARCHAR(64), indexed)
   - `document_type` (ENUM: `INSURANCE_POLICY`, `CLAIM_FORM`, `REGISTRATION_CERTIFICATE`, `DRIVING_LICENCE`, `REPAIR_ESTIMATE`, `ACCIDENT_REPORT`, `UNKNOWN`)
   - `parsing_status` (ENUM: `PENDING`, `PARSING`, `PARSED`, `FAILED`)
   - `uploaded_by` (UUID, FK -> `users.id`)
   - `created_at`, `updated_at` (TIMESTAMPTZ)

4. **`extracted_fields`**
   - `id` (UUID, PK)
   - `document_id` (UUID, FK -> `documents.id`, indexed)
   - `case_id` (UUID, FK -> `cases.id`, indexed)
   - `field_name` (VARCHAR, indexed)
   - `field_value` (TEXT, nullable)
   - `page_number` (INTEGER, nullable)
   - `section_heading` (VARCHAR, nullable)
   - `source_text` (TEXT, nullable)
   - `confidence` (FLOAT, nullable)
   - `is_human_corrected` (BOOLEAN, default False)
   - `corrected_value` (TEXT, nullable)
   - `created_at`, `updated_at` (TIMESTAMPTZ)

5. **`findings`**
   - `id` (UUID, PK)
   - `case_id` (UUID, FK -> `cases.id`, indexed)
   - `category` (VARCHAR — e.g. `VEHICLE_NUMBER_CHECK`, `POLICY_PERIOD_CHECK`)
   - `description` (TEXT)
   - `source_document_id` (UUID, FK -> `documents.id`, nullable)
   - `page_number` (INTEGER, nullable)
   - `extracted_value` (TEXT, nullable)
   - `compared_value` (TEXT, nullable)
   - `status` (ENUM: `MATCH`, `MISMATCH`, `MISSING`, `NEEDS_REVIEW`, `NOT_APPLICABLE`)
   - `review_status` (ENUM: `PENDING`, `APPROVED`, `REJECTED`, `CORRECTED`)
   - `created_at`, `updated_at` (TIMESTAMPTZ)

6. **`evidence`**
   - `id` (UUID, PK)
   - `case_id` (UUID, FK -> `cases.id`, indexed)
   - `document_id` (UUID, FK -> `documents.id`, indexed)
   - `chunk_id` (VARCHAR)
   - `page_number` (INTEGER, nullable)
   - `section_name` (VARCHAR, nullable)
   - `quote_text` (TEXT)
   - `retrieval_score` (FLOAT)
   - `created_at` (TIMESTAMPTZ)

7. **`business_rules`**
   - `id` (UUID, PK)
   - `rule_code` (VARCHAR, unique, indexed)
   - `name` (VARCHAR)
   - `description` (TEXT)
   - `condition_spec` (JSONB)
   - `severity` (ENUM: `INFO`, `WARNING`, `HIGH`, `CRITICAL`)
   - `requires_human_review` (BOOLEAN, default True)
   - `is_active` (BOOLEAN, default True)
   - `source_reference` (VARCHAR, nullable)
   - `created_at`, `updated_at` (TIMESTAMPTZ)

8. **`recommendations`**
   - `id` (UUID, PK)
   - `case_id` (UUID, FK -> `cases.id`, indexed)
   - `summary` (TEXT)
   - `recommended_action` (VARCHAR)
   - `supporting_evidence_ids` (JSONB)
   - `confidence_note` (TEXT, nullable)
   - `is_machine_generated` (BOOLEAN, default True)
   - `created_at` (TIMESTAMPTZ)

9. **`reviews`**
   - `id` (UUID, PK)
   - `case_id` (UUID, FK -> `cases.id`, indexed)
   - `finding_id` (UUID, FK -> `findings.id`, nullable)
   - `reviewer_id` (UUID, FK -> `users.id`, indexed)
   - `action` (ENUM: `APPROVE`, `REJECT`, `CORRECT`, `ESCALATE`, `REQUEST_REANALYSIS`)
   - `comment` (TEXT, nullable)
   - `previous_value` (TEXT, nullable)
   - `new_value` (TEXT, nullable)
   - `created_at` (TIMESTAMPTZ)

10. **`audit_logs`**
    - `id` (UUID, PK)
    - `case_id` (UUID, FK -> `cases.id`, nullable, indexed)
    - `actor_id` (UUID, FK -> `users.id`, nullable, indexed)
    - `action` (VARCHAR, indexed)
    - `entity_type` (VARCHAR)
    - `entity_id` (VARCHAR, nullable)
    - `details` (JSONB, nullable)
    - `created_at` (TIMESTAMPTZ)

---

## 2. Case Status State Machine

Allowed transitions:
- `CREATED` -> `DOCUMENTS_PENDING`, `PROCESSING`
- `DOCUMENTS_PENDING` -> `PROCESSING`
- `PROCESSING` -> `ANALYSIS_COMPLETED`, `NEEDS_REVIEW`, `ESCALATED`
- `ANALYSIS_COMPLETED` -> `NEEDS_REVIEW`, `ESCALATED`, `COMPLETED`
- `NEEDS_REVIEW` -> `PROCESSING` (reanalysis), `ESCALATED`, `COMPLETED`
- `ESCALATED` -> `NEEDS_REVIEW`, `COMPLETED`
- `COMPLETED` -> *(terminal)*

---

## 3. Vector Database (Qdrant)

Collection: `policy_chunks`
- **Vector:** Sentence-Transformer dense embedding (e.g. `BAAI/bge-small-en-v1.5`, 384-dim, cosine distance).
- **Payload:**
  - `case_id` (string, UUID)
  - `document_id` (string, UUID)
  - `chunk_id` (string)
  - `page_number` (integer)
  - `section_name` (string)
  - `text` (string)
