"""Phase 3 tests: upload validation, storage, Docling parsing, classification, extraction, API & security."""

import hashlib
import io
import uuid
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from fpdf import FPDF
from sqlalchemy.orm import Session

from ai_engine.extraction.extractor import extract_structured_fields
from ai_engine.ingestion.classifier import classify_document
from ai_engine.ingestion.docling_parser import (
    DocumentParsingError,
    parse_pdf_with_docling,
)
from app.core.security import hash_password
from app.models.user import User, UserRole
from app.repositories import user_repository
from app.services import document_service
from app.services.storage_service import LocalDocumentStorage


def _make_pdf_bytes(pages: list[list[str]], table_rows: list[list[str]] | None = None) -> bytes:
    """Create a real multi-page synthetic PDF using fpdf2."""
    pdf = FPDF()
    for page_idx, lines in enumerate(pages):
        pdf.add_page()
        pdf.set_font("Helvetica", "B", 13)
        if lines:
            pdf.cell(0, 10, lines[0], new_x="LMARGIN", new_y="NEXT")
        pdf.set_font("Helvetica", "", 11)
        for line in lines[1:]:
            pdf.cell(0, 8, line, new_x="LMARGIN", new_y="NEXT")
        if page_idx == 0 and table_rows:
            pdf.ln(4)
            with pdf.table() as tbl:
                for row_data in table_rows:
                    row = tbl.row()
                    for cell in row_data:
                        row.cell(cell)
    return bytes(pdf.output())


def _create_user_and_case(
    client: TestClient, db_session: Session, email: str
) -> tuple[dict[str, str], str]:
    user = User(
        full_name="Doc Tester",
        email=email,
        password_hash=hash_password("StrongPassword123"),
        role=UserRole.CLAIMS_PROCESSOR,
        is_active=True,
    )
    user_repository.create(db_session, user)
    token = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "StrongPassword123"},
    ).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    case_resp = client.post(
        "/api/v1/cases",
        headers=headers,
        json={
            "title": "Doc Test Claim",
            "claim_type": "MOTOR_INSURANCE",
            "vehicle_registration_number": "DL01AB1234",
            "claimant_name": "Rohan Sharma",
            "accident_date": "2026-11-20",
        },
    )
    return headers, case_resp.json()["id"]


# --- A. Storage Tests ---


def test_local_storage_save_read_exists_delete_and_traversal_guard(tmp_path: Path) -> None:
    store = LocalDocumentStorage(base_dir=tmp_path)
    key = f"{uuid.uuid4()}.pdf"
    store.save(key, b"%PDF-1.4 test")
    assert store.exists(key)
    assert store.read(key) == b"%PDF-1.4 test"

    with pytest.raises(FileExistsError):
        store.save(key, b"overwrite")

    with pytest.raises(ValueError):
        store.save("../escape.pdf", b"bad")

    store.delete(key)
    assert not store.exists(key)


# --- B. Docling Integration Tests (Real PDFs) ---


def test_docling_parses_multipage_pdf_and_tables(tmp_path: Path) -> None:
    pdf_bytes = _make_pdf_bytes(
        pages=[
            [
                "Motor Insurance Policy",
                "Policy Number: POL-2026-8899",
                "Policyholder Name: Rohan Sharma",
                "Vehicle Registration Number: DL01AB1234",
            ],
            [
                "Policy Schedule",
                "Policy Start Date: 2026-01-01",
                "Policy End Date: 2026-12-31",
            ],
        ],
        table_rows=[
            ["Coverage Item", "Amount"],
            ["Insured Declared Value", "650000"],
            ["Premium Amount", "14500"],
        ],
    )
    pdf_path = tmp_path / "policy.pdf"
    pdf_path.write_bytes(pdf_bytes)

    parsed = parse_pdf_with_docling(pdf_path, "doc-123")
    assert parsed["page_count"] == 2
    assert len(parsed["elements"]) >= 4
    assert len(parsed["tables"]) >= 1
    assert parsed["tables"][0]["page_number"] == 1
    assert "POL-2026-8899" in parsed["extracted_text"]
    assert any(el["page_number"] == 2 for el in parsed["elements"])
    assert any(el["bounding_box"] is not None for el in parsed["elements"])


def test_docling_handles_malformed_pdf(tmp_path: Path) -> None:
    bad_pdf = tmp_path / "corrupt.pdf"
    bad_pdf.write_bytes(b"%PDF-1.4 not-a-real-pdf-body")
    with pytest.raises(DocumentParsingError):
        parse_pdf_with_docling(bad_pdf, "bad-1")


# --- C. Classification Tests ---


@pytest.mark.parametrize(
    ("lines", "expected_type"),
    [
        (["Motor Insurance Policy", "Policy Number: POL-1", "Insured Declared Value: 500000"], "MOTOR_INSURANCE_POLICY"),
        (["Motor Claim Form", "Claim Number: CLM-1", "Claimant Name: Amit"], "CLAIM_FORM"),
        (["Repair Estimate", "Estimate Number: EST-1", "Total Estimated Cost: 25000"], "REPAIR_ESTIMATE"),
        (["Repair Invoice", "Invoice Number: INV-1", "Total Invoice Amount: 24000"], "REPAIR_INVOICE"),
        (["Police Report", "Police Station: Central", "Report Number: FIR-99"], "POLICE_REPORT"),
        (["General Correspondence", "Thank you for contacting us today."], "UNKNOWN"),
    ],
)
def test_rule_based_classification(lines: list[str], expected_type: str) -> None:
    structured = {
        "elements": [
            {"element_id": f"e-{i}", "element_type": "heading" if i == 0 else "text", "text": line, "page_number": 1}
            for i, line in enumerate(lines)
        ],
        "extracted_text": "\n".join(lines),
    }
    result = classify_document(structured)
    assert result["document_type"] == expected_type
    if expected_type != "UNKNOWN":
        assert 0.0 < result["confidence"] <= 0.95
        assert len(result["evidence"]) >= 1


def test_ambiguous_document_classification() -> None:
    structured = {
        "elements": [
            {"element_id": "e-1", "element_type": "text", "text": "Repair Estimate and Repair Invoice", "page_number": 1}
        ],
        "extracted_text": "Repair Estimate and Repair Invoice",
    }
    result = classify_document(structured)
    assert result["document_type"] in ("OTHER", "UNKNOWN")


# --- D. Extraction & Provenance Tests ---


def test_structured_extraction_and_missing_invalid_fields() -> None:
    structured = {
        "elements": [
            {"element_id": "element-1", "text": "Policy Number: POL-2026-777", "page_number": 1, "bounding_box": [10.0, 20.0, 100.0, 30.0]},
            {"element_id": "element-2", "text": "Vehicle Registration Number: dl01ab1234", "page_number": 1, "bounding_box": None},
            {"element_id": "element-3", "text": "Policy Start Date: not-a-date", "page_number": 2, "bounding_box": None},
            {"element_id": "element-4", "text": "Premium Amount: 12,500.50", "page_number": 2, "bounding_box": None},
        ],
        "tables": [],
    }
    ext = extract_structured_fields("doc-uuid", "MOTOR_INSURANCE_POLICY", structured)
    assert ext["schema_name"] == "MotorInsurancePolicyExtraction"
    assert ext["validated_data"]["policy_number"] == "POL-2026-777"
    assert ext["validated_data"]["vehicle_registration_number"] == "DL01AB1234"
    assert ext["validated_data"]["premium_amount"] == 12500.50
    # Invalid date is NOT fabricated; validated_data keeps None and issues list records it
    assert ext["validated_data"]["policy_start_date"] is None
    assert ext["validated_data"]["policyholder_name"] is None
    assert len(ext["validation_issues"]) == 1

    pol_field = next(f for f in ext["fields"] if f["field_name"] == "policy_number")
    assert pol_field["source"]["document_id"] == "doc-uuid"
    assert pol_field["source"]["page_number"] == 1
    assert pol_field["source"]["element_id"] == "element-1"


# --- E. Upload Validation, Processing API & Security Tests ---


def test_upload_validation_rejects_invalid_inputs(
    client: TestClient, db_session: Session
) -> None:
    headers, case_id = _create_user_and_case(client, db_session, "val@example.com")

    # Unauthenticated
    assert client.post(f"/api/v1/cases/{case_id}/documents").status_code == 401

    # Invalid extension
    r_ext = client.post(
        f"/api/v1/cases/{case_id}/documents",
        headers=headers,
        files={"file": ("notes.txt", b"hello", "application/pdf")},
    )
    assert r_ext.status_code == 415

    # MIME spoofing
    r_mime = client.post(
        f"/api/v1/cases/{case_id}/documents",
        headers=headers,
        files={"file": ("doc.pdf", b"%PDF-1.4", "text/plain")},
    )
    assert r_mime.status_code == 415

    # Path traversal filename
    r_trav = client.post(
        f"/api/v1/cases/{case_id}/documents",
        headers=headers,
        files={"file": ("../evil.pdf", b"%PDF-1.4", "application/pdf")},
    )
    assert r_trav.status_code == 400

    # Empty file
    r_empty = client.post(
        f"/api/v1/cases/{case_id}/documents",
        headers=headers,
        files={"file": ("empty.pdf", b"", "application/pdf")},
    )
    assert r_empty.status_code == 400

    # Malformed PDF
    r_bad = client.post(
        f"/api/v1/cases/{case_id}/documents",
        headers=headers,
        files={"file": ("bad.pdf", b"%PDF-1.4 corrupted-garbage", "application/pdf")},
    )
    assert r_bad.status_code == 400


def test_oversized_pdf_rejected_413(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    from app.core.config import get_settings

    monkeypatch.setenv("MAX_UPLOAD_SIZE_MB", "1")
    get_settings.cache_clear()
    try:
        headers, case_id = _create_user_and_case(client, db_session, "size@example.com")
        oversized = b"%PDF-1.4\n" + (b"0" * (1024 * 1024 + 64))
        resp = client.post(
            f"/api/v1/cases/{case_id}/documents",
            headers=headers,
            files={"file": ("big.pdf", oversized, "application/pdf")},
        )
        assert resp.status_code == 413
    finally:
        get_settings.cache_clear()


def test_full_upload_docling_extraction_download_retry_and_isolation(
    client: TestClient, db_session: Session
) -> None:
    headers1, case_id = _create_user_and_case(client, db_session, "owner@example.com")
    headers2, _ = _create_user_and_case(client, db_session, "other@example.com")

    pdf_bytes = _make_pdf_bytes(
        pages=[
            [
                "Repair Invoice",
                "Invoice Number: INV-2026-4455",
                "Workshop Name: Apex Auto Works",
                "Vehicle Registration Number: DL01AB1234",
                "Invoice Date: 2026-11-22",
            ]
        ],
        table_rows=[
            ["Charge Type", "Amount"],
            ["Labour Cost", "5000"],
            ["Parts Cost", "12000"],
            ["Total Invoice Amount", "17000"],
        ],
    )
    expected_sha = hashlib.sha256(pdf_bytes).hexdigest()

    # Upload (BackgroundTasks runs Docling pipeline synchronously in TestClient)
    up_resp = client.post(
        f"/api/v1/cases/{case_id}/documents",
        headers=headers1,
        files={"file": ("repair_invoice.pdf", io.BytesIO(pdf_bytes), "application/pdf")},
    )
    assert up_resp.status_code == 201
    up_data = up_resp.json()
    doc_id = up_data["id"]
    assert up_data["sha256_hash"] == expected_sha
    assert up_data["original_filename"] == "repair_invoice.pdf"
    assert "storage_key" not in up_data

    # List documents
    list_resp = client.get(f"/api/v1/cases/{case_id}/documents", headers=headers1)
    assert list_resp.status_code == 200
    assert list_resp.json()["total"] == 1

    # Status & extraction
    st_resp = client.get(f"/api/v1/documents/{doc_id}/status", headers=headers1)
    assert st_resp.status_code == 200
    assert st_resp.json()["processing_status"] == "COMPLETED"
    assert st_resp.json()["document_type"] == "REPAIR_INVOICE"
    assert st_resp.json()["page_count"] == 1

    ext_resp = client.get(f"/api/v1/documents/{doc_id}/extraction", headers=headers1)
    assert ext_resp.status_code == 200
    ext_data = ext_resp.json()
    assert ext_data["structured_content"]["extraction"]["validated_data"]["invoice_number"] == "INV-2026-4455"
    assert ext_data["structured_content"]["extraction"]["validated_data"]["total_invoice_amount"] == 17000.0

    # Download
    dl_resp = client.get(f"/api/v1/documents/{doc_id}/download", headers=headers1)
    assert dl_resp.status_code == 200
    assert dl_resp.content == pdf_bytes

    # Retry
    retry_resp = client.post(f"/api/v1/documents/{doc_id}/retry", headers=headers1)
    assert retry_resp.status_code == 202

    # Cross-user isolation
    assert client.get(f"/api/v1/cases/{case_id}/documents", headers=headers2).status_code == 404
    assert client.get(f"/api/v1/documents/{doc_id}", headers=headers2).status_code == 404
    assert client.get(f"/api/v1/documents/{doc_id}/extraction", headers=headers2).status_code == 404
    assert client.get(f"/api/v1/documents/{doc_id}/download", headers=headers2).status_code == 404
    assert (
        client.post(
            f"/api/v1/cases/{case_id}/documents",
            headers=headers2,
            files={"file": ("hack.pdf", io.BytesIO(pdf_bytes), "application/pdf")},
        ).status_code
        == 404
    )


def test_processing_failure_sets_failed_status(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    headers, case_id = _create_user_and_case(client, db_session, "fail@example.com")
    pdf_bytes = _make_pdf_bytes([["Motor Claim Form", "Claim Number: CLM-99"]])

    def boom(*args, **kwargs):
        raise RuntimeError("Simulated Docling failure")

    monkeypatch.setattr(document_service, "parse_pdf_with_docling", boom)

    up_resp = client.post(
        f"/api/v1/cases/{case_id}/documents",
        headers=headers,
        files={"file": ("claim.pdf", io.BytesIO(pdf_bytes), "application/pdf")},
    )
    assert up_resp.status_code == 201
    doc_id = up_resp.json()["id"]

    st_resp = client.get(f"/api/v1/documents/{doc_id}/status", headers=headers)
    assert st_resp.status_code == 200
    assert st_resp.json()["processing_status"] == "FAILED"
    assert "Simulated Docling failure" in st_resp.json()["processing_error"]


def test_download_restores_from_db_if_local_file_wiped(
    client: TestClient, db_session: Session
) -> None:
    from app.models.document import Document
    from app.services.storage_service import get_document_storage

    headers, case_id = _create_user_and_case(client, db_session, "persist@example.com")
    pdf_bytes = _make_pdf_bytes([["Motor Insurance Policy", "Policy Number: POL-777"]])

    up_resp = client.post(
        f"/api/v1/cases/{case_id}/documents",
        headers=headers,
        files={"file": ("policy.pdf", io.BytesIO(pdf_bytes), "application/pdf")},
    )
    assert up_resp.status_code == 201
    doc_id = up_resp.json()["id"]
    doc_row = db_session.get(Document, uuid.UUID(doc_id))
    assert doc_row is not None
    storage_key = doc_row.storage_key

    # Simulate container restart wiping local filesystem
    storage = get_document_storage()
    storage.delete(storage_key)
    assert not storage.exists(storage_key)

    # Download must transparently restore from DB file_content and succeed
    dl_resp = client.get(f"/api/v1/documents/{doc_id}/download", headers=headers)
    assert dl_resp.status_code == 200
    assert dl_resp.content == pdf_bytes
    assert storage.exists(storage_key)
