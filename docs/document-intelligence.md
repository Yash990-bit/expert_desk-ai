# ExpertDesk AI — Document Intelligence Engine (Phase 3)

## 1. Architecture Overview
The Document Intelligence Engine handles secure PDF upload, validation, storage, Docling structural parsing, rule-based document classification, and Pydantic-validated structured field extraction with source provenance.

```text
Upload (POST /api/v1/cases/{case_id}/documents)
  │
  ├─► File Validation (extension, MIME, size <= 20 MB, %PDF- magic bytes, pypdfium2 open)
  ├─► LocalDocumentStorage (UUID key in DOCUMENT_STORAGE_DIR, SHA-256)
  └─► PostgreSQL `documents` record (status: QUEUED)
         │
         ▼ (FastAPI BackgroundTasks)
Docling Parser (`ai_engine/ingestion/docling_parser.py`)
  │  PdfPipelineOptions(do_ocr=False, do_table_structure=True)
  │  Extracts text, elements, tables, page_number, bounding_box
  ▼
Rule-Based Classifier (`ai_engine/ingestion/classifier.py`)
  │  Weighted keyword/heading scoring -> DocumentType + confidence + evidence
  ▼
Structured Extractor (`ai_engine/extraction/extractor.py`)
  │  Document-specific Pydantic schemas + FieldSourceProvenance
  ▼
PostgreSQL `documents` updated (`COMPLETED` or `FAILED` with error)
```

## 2. Supported Formats & Limits
- **Format:** `.pdf` (`application/pdf`)
- **Max Upload Size:** `MAX_UPLOAD_SIZE_MB=20` (configurable via `.env`)
- **Storage:** `DOCUMENT_STORAGE_DIR=./storage/documents` using UUID filenames (`<uuid>.pdf`).

## 3. Document Categories & Extraction Schemas
Categories: `MOTOR_INSURANCE_POLICY`, `CLAIM_FORM`, `REPAIR_ESTIMATE`, `REPAIR_INVOICE`, `POLICE_REPORT`, `VEHICLE_REGISTRATION_CERTIFICATE`, `IDENTITY_DOCUMENT`, `ACCIDENT_REPORT`, `OTHER`, `UNKNOWN`.

Dedicated Pydantic schemas exist for `MOTOR_INSURANCE_POLICY`, `CLAIM_FORM`, `REPAIR_ESTIMATE`, `REPAIR_INVOICE`, and `POLICE_REPORT`. Missing fields remain `null` and invalid dates/amounts are flagged in `validation_issues` without fabricating values.

## 4. Processing Execution, Failure & Retry
- Processing runs in `FastAPI BackgroundTasks` after the initial `QUEUED` database record is committed.
- **Limitation:** In-process `BackgroundTasks` are not durable across application restarts; failed or interrupted documents can be re-queued via `POST /api/v1/documents/{document_id}/retry`.
- **Local Docling Limitation:** `do_ocr=False` is configured by default for fast digital PDF parsing; scanned image-only PDFs will not have OCR text extracted unless OCR is enabled with cached OCR models. Rule-based classification and regex/table extraction do not replace future ML/LLM-assisted extraction.
- **No Antivirus Scanner:** Local file validation checks structure and headers only; no external antivirus scanner is configured.
