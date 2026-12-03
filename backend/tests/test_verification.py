"""Phase 5 tests: normalizers, 8 deterministic rules, registry, aggregation, persistence, API & security."""

import uuid
from datetime import date, datetime, timezone
from decimal import Decimal

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.case import Case, CaseStatus, ClaimType
from app.models.document import Document, DocumentProcessingStatus, DocumentType
from app.models.user import User, UserRole
from app.models.verification import RuleSeverity, VerificationRuleStatus
from app.repositories import case_repository, document_repository, user_repository
from app.services.verification.engine import aggregate_outputs
from app.services.verification.normalizers import (
    normalize_amount,
    normalize_date,
    normalize_identifier,
    normalize_registration_number,
    normalize_text,
)
from app.services.verification.registry import RuleEvaluationOutput
from app.services.verification.rules.core_rules import build_default_rule_registry


def _make_field(
    field_name: str,
    value: object,
    *,
    page: int = 1,
    element_id: str = "el-1",
    text: str | None = None,
) -> dict:
    return {
        "field_name": field_name,
        "value": value,
        "raw_value": str(value) if value is not None else None,
        "validation_status": "VALID" if value is not None else "MISSING",
        "validation_error": None,
        "source": {
            "document_id": "placeholder",
            "page_number": page,
            "element_id": element_id,
            "text": text or f"{field_name}: {value}",
        },
    }


def _create_user_and_case(
    db_session: Session,
    client: TestClient,
    email: str,
    *,
    reg: str = "DL01AB1234",
    accident_date: date = date(2026, 6, 15),
) -> tuple[dict[str, str], User, Case]:
    user = user_repository.create(
        db_session,
        User(
            full_name="Verify Tester",
            email=email,
            password_hash=hash_password("StrongPassword123"),
            role=UserRole.CLAIMS_PROCESSOR,
            is_active=True,
        ),
    )
    token = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "StrongPassword123"},
    ).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    case = case_repository.create(
        db_session,
        Case(
            case_number=case_repository.generate_unique_case_number(db_session),
            title="Verification Test Case",
            claim_type=ClaimType.MOTOR_INSURANCE,
            vehicle_registration_number=reg,
            claimant_name="Rohan Sharma",
            accident_date=accident_date,
            status=CaseStatus.DOCUMENTS_PENDING,
            created_by=user.id,
        ),
    )
    return headers, user, case


def _add_doc(
    db_session: Session,
    *,
    case_id: uuid.UUID,
    user_id: uuid.UUID,
    filename: str,
    doc_type: DocumentType,
    fields: list[dict],
    proc_status: DocumentProcessingStatus = DocumentProcessingStatus.COMPLETED,
) -> Document:
    return document_repository.create(
        db_session,
        Document(
            case_id=case_id,
            uploaded_by=user_id,
            original_filename=filename,
            storage_key=f"{uuid.uuid4()}.pdf",
            mime_type="application/pdf",
            file_extension=".pdf",
            file_size_bytes=512,
            sha256_hash=uuid.uuid4().hex * 2,
            document_type=doc_type,
            processing_status=proc_status,
            page_count=1,
            extracted_text="synthetic",
            structured_content={"extraction": {"fields": fields}},
            processed_at=datetime.now(timezone.utc)
            if proc_status == DocumentProcessingStatus.COMPLETED
            else None,
        ),
    )


# --- A. Normalization Tests ---


def test_date_normalization_valid_invalid_and_ambiguous() -> None:
    assert normalize_date("2026-04-15").normalized == date(2026, 4, 15)
    assert normalize_date("15/04/2026").normalized == date(2026, 4, 15)
    assert normalize_date("15-04-2026").normalized == date(2026, 4, 15)
    assert normalize_date("05/05/2026").normalized == date(2026, 5, 5)
    assert normalize_date("15 Apr 2026").normalized == date(2026, 4, 15)

    # Ambiguous DD/MM vs MM/DD rejected rather than guessed
    amb = normalize_date("04/05/2026")
    assert amb.is_valid is False
    assert "Ambiguous" in (amb.error or "")

    # Invalid calendar date rejected
    assert normalize_date("2026-02-30").is_valid is False
    assert normalize_date(None).is_valid is False


def test_amount_identifier_and_text_normalization() -> None:
    a1 = normalize_amount("INR 12,500.50")
    assert a1.is_valid and a1.amount == Decimal("12500.50") and a1.currency == "INR"

    a2 = normalize_amount("$250")
    assert a2.is_valid and a2.amount == Decimal("250.00") and a2.currency == "USD"

    a3 = normalize_amount("15000")
    assert a3.is_valid and a3.amount == Decimal("15000.00") and a3.currency is None

    assert normalize_amount("abc").is_valid is False
    assert normalize_amount(None).is_valid is False

    assert normalize_registration_number("dl 01 ab-1234") == "DL01AB1234"
    assert normalize_identifier(" pol-2026-9988 ") == "POL-2026-9988"
    assert normalize_text("  Rohan   Sharma ") == "rohan sharma"


# --- B. Aggregation & Registry Tests ---


def test_rule_registry_and_aggregation_precedence() -> None:
    reg = build_default_rule_registry()
    ids = [r.rule_id for r in reg.list_rules()]
    assert len(ids) == 8
    assert "POLICY_NUMBER_CONSISTENCY" in ids
    assert "POLICY_COVERAGE_VALIDITY" in ids

    def _out(st: VerificationRuleStatus) -> RuleEvaluationOutput:
        return RuleEvaluationOutput(
            rule_id=st.value,
            rule_name=st.value,
            rule_version="1.0.0",
            category="Test",
            status=st,
            severity=RuleSeverity.MEDIUM,
            explanation="test",
            expected_condition="test",
        )

    assert aggregate_outputs([_out(VerificationRuleStatus.PASS), _out(VerificationRuleStatus.NEEDS_REVIEW)])["overall_status"] == "NEEDS_REVIEW"
    assert aggregate_outputs([_out(VerificationRuleStatus.PASS), _out(VerificationRuleStatus.FAIL)])["overall_status"] == "FAIL"
    assert aggregate_outputs([_out(VerificationRuleStatus.PASS), _out(VerificationRuleStatus.INSUFFICIENT_EVIDENCE)])["overall_status"] == "INSUFFICIENT_EVIDENCE"
    assert aggregate_outputs([_out(VerificationRuleStatus.PASS)])["overall_status"] == "PASS"
    assert aggregate_outputs([_out(VerificationRuleStatus.NOT_APPLICABLE)])["overall_status"] == "NOT_APPLICABLE"


# --- C. End-to-End Verification API, Historical Runs, Rules & Security Tests ---


def test_full_consistent_claim_passes_all_8_rules_and_preserves_history(
    client: TestClient, db_session: Session
) -> None:
    h1, u1, case1 = _create_user_and_case(db_session, client, "v_pass@example.com")
    h2, _, _ = _create_user_and_case(db_session, client, "v_other@example.com")

    _add_doc(
        db_session,
        case_id=case1.id,
        user_id=u1.id,
        filename="policy.pdf",
        doc_type=DocumentType.MOTOR_INSURANCE_POLICY,
        fields=[
            _make_field("policy_number", "POL-2026-9988", page=1),
            _make_field("policyholder_name", "Rohan Sharma", page=1),
            _make_field("vehicle_registration_number", "DL 01 AB 1234", page=1),
            _make_field("policy_start_date", "2026-01-01", page=2),
            _make_field("policy_end_date", "2026-12-31", page=2),
        ],
    )
    _add_doc(
        db_session,
        case_id=case1.id,
        user_id=u1.id,
        filename="claim.pdf",
        doc_type=DocumentType.CLAIM_FORM,
        fields=[
            _make_field("policy_number", "pol-2026-9988", page=1),
            _make_field("claimant_name", "Rohan Sharma", page=1),
            _make_field("vehicle_registration_number", "DL01AB1234", page=1),
            _make_field("accident_date", "2026-06-15", page=1),
            _make_field("claimed_amount", "25000", page=1),
        ],
    )
    _add_doc(
        db_session,
        case_id=case1.id,
        user_id=u1.id,
        filename="invoice.pdf",
        doc_type=DocumentType.REPAIR_INVOICE,
        fields=[
            _make_field("vehicle_registration_number", "DL01AB1234", page=1),
            _make_field("total_invoice_amount", "25,000.00", page=1),
        ],
    )

    # List rules
    r_rules = client.get(f"/api/v1/cases/{case1.id}/verification/rules", headers=h1)
    assert r_rules.status_code == 200
    assert len(r_rules.json()) == 8

    # Run #1
    r_run1 = client.post(f"/api/v1/cases/{case1.id}/verification/run", headers=h1)
    assert r_run1.status_code == 201
    data1 = r_run1.json()
    assert data1["run_number"] == 1
    assert data1["status"] == "COMPLETED"
    assert data1["overall_status"] == "PASS"
    assert data1["summary"]["passed"] == 8
    assert all(len(res["evidence_items"]) >= 1 for res in data1["results"])

    # Run #2 preserves Run #1
    r_run2 = client.post(f"/api/v1/cases/{case1.id}/verification/run", headers=h1)
    assert r_run2.status_code == 201
    assert r_run2.json()["run_number"] == 2

    r_latest = client.get(f"/api/v1/cases/{case1.id}/verification", headers=h1)
    assert r_latest.status_code == 200
    assert len(r_latest.json()["history"]) == 2
    assert r_latest.json()["latest_run"]["run_number"] == 2

    # Specific historical run retrieval
    r_hist = client.get(
        f"/api/v1/cases/{case1.id}/verification/{data1['id']}", headers=h1
    )
    assert r_hist.status_code == 200
    assert r_hist.json()["run_number"] == 1

    # Cross-user isolation
    assert client.post(f"/api/v1/cases/{case1.id}/verification/run", headers=h2).status_code == 404
    assert client.get(f"/api/v1/cases/{case1.id}/verification", headers=h2).status_code == 404
    assert client.get(f"/api/v1/cases/{case1.id}/verification/rules", headers=h2).status_code == 404
    assert (
        client.get(
            f"/api/v1/cases/{case1.id}/verification/{data1['id']}", headers=h2
        ).status_code
        == 404
    )
    assert (
        client.get(
            f"/api/v1/cases/{case1.id}/verification/{uuid.uuid4()}", headers=h1
        ).status_code
        == 404
    )


def test_coverage_fail_conflicts_and_incomplete_processing(
    client: TestClient, db_session: Session
) -> None:
    h1, u1, case1 = _create_user_and_case(
        db_session, client, "v_fail@example.com", accident_date=date(2027, 2, 1)
    )

    _add_doc(
        db_session,
        case_id=case1.id,
        user_id=u1.id,
        filename="policy.pdf",
        doc_type=DocumentType.MOTOR_INSURANCE_POLICY,
        fields=[
            _make_field("policy_number", "POL-111", page=1),
            _make_field("vehicle_registration_number", "DL01AB1234", page=1),
            _make_field("policy_start_date", "2026-01-01", page=1),
            _make_field("policy_end_date", "2026-12-31", page=1),
        ],
    )
    _add_doc(
        db_session,
        case_id=case1.id,
        user_id=u1.id,
        filename="claim.pdf",
        doc_type=DocumentType.CLAIM_FORM,
        fields=[
            _make_field("policy_number", "POL-999", page=1),
            _make_field("vehicle_registration_number", "MH12ZZ0000", page=1),
            _make_field("accident_date", "2027-02-01", page=1),
            _make_field("claimed_amount", "50000", page=1),
        ],
    )
    _add_doc(
        db_session,
        case_id=case1.id,
        user_id=u1.id,
        filename="failed_invoice.pdf",
        doc_type=DocumentType.REPAIR_INVOICE,
        fields=[],
        proc_status=DocumentProcessingStatus.FAILED,
    )

    r_run = client.post(f"/api/v1/cases/{case1.id}/verification/run", headers=h1)
    assert r_run.status_code == 201
    by_rule = {res["rule_id"]: res["status"] for res in r_run.json()["results"]}

    assert by_rule["POLICY_COVERAGE_VALIDITY"] == "FAIL"
    assert by_rule["POLICY_NUMBER_CONSISTENCY"] == "NEEDS_REVIEW"
    assert by_rule["VEHICLE_REGISTRATION_CONSISTENCY"] == "NEEDS_REVIEW"
    assert by_rule["DOCUMENT_PROCESSING_READINESS"] == "NEEDS_REVIEW"
    assert by_rule["CLAIM_AMOUNT_VS_REPAIR_INVOICE"] == "INSUFFICIENT_EVIDENCE"
    assert r_run.json()["overall_status"] == "NEEDS_REVIEW"


def test_audit_unequal_multipolicy_dates_conflicting_incident_dates_and_rounding(
    client: TestClient, db_session: Session
) -> None:
    # 1. Decimal rounding boundaries
    assert normalize_amount("100.005").amount == Decimal("100.01")
    assert normalize_amount("100.004").amount == Decimal("100.00")
    assert normalize_amount("25,000").amount == normalize_amount("25000.00").amount

    # 2. Unequal multi-policy start/end dates + conflicting incident dates
    h1, u1, case1 = _create_user_and_case(db_session, client, "v_edge@example.com")
    _add_doc(
        db_session,
        case_id=case1.id,
        user_id=u1.id,
        filename="policy1.pdf",
        doc_type=DocumentType.MOTOR_INSURANCE_POLICY,
        fields=[
            _make_field("policy_start_date", "2026-01-01", page=1),
            _make_field("policy_end_date", "2026-12-31", page=1),
        ],
    )
    _add_doc(
        db_session,
        case_id=case1.id,
        user_id=u1.id,
        filename="policy2.pdf",
        doc_type=DocumentType.MOTOR_INSURANCE_POLICY,
        fields=[
            _make_field("policy_start_date", "2026-02-01", page=1),  # unequal count, no end_date
        ],
    )
    _add_doc(
        db_session,
        case_id=case1.id,
        user_id=u1.id,
        filename="claim.pdf",
        doc_type=DocumentType.CLAIM_FORM,
        fields=[_make_field("accident_date", "2026-06-15", page=1)],
    )
    _add_doc(
        db_session,
        case_id=case1.id,
        user_id=u1.id,
        filename="police.pdf",
        doc_type=DocumentType.POLICE_REPORT,
        fields=[_make_field("incident_date", "2026-06-16", page=1)],
    )

    r_run = client.post(f"/api/v1/cases/{case1.id}/verification/run", headers=h1)
    assert r_run.status_code == 201
    by_rule = {res["rule_id"]: res["status"] for res in r_run.json()["results"]}
    assert by_rule["POLICY_COVERAGE_VALIDITY"] == "NEEDS_REVIEW"
    assert by_rule["ACCIDENT_DATE_CONSISTENCY"] == "NEEDS_REVIEW"


def test_audit_cross_case_run_isolation_and_partial_db_failure_rollback(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    h1, u1, case_a = _create_user_and_case(db_session, client, "v_iso_a@example.com")
    case_b = case_repository.create(
        db_session,
        Case(
            case_number=case_repository.generate_unique_case_number(db_session),
            title="Case B",
            claim_type=ClaimType.MOTOR_INSURANCE,
            vehicle_registration_number="MH12XY4321",
            claimant_name="Other",
            accident_date=date(2026, 7, 1),
            status=CaseStatus.DOCUMENTS_PENDING,
            created_by=u1.id,
        ),
    )

    run_a = client.post(f"/api/v1/cases/{case_a.id}/verification/run", headers=h1).json()
    # Same user cannot fetch Case A's run_id via Case B's URL
    assert (
        client.get(f"/api/v1/cases/{case_b.id}/verification/{run_a['id']}", headers=h1).status_code
        == 404
    )

    # Simulate partial DB failure during result persistence -> run marked FAILED, 0 partial results
    from app.models.verification import VerificationResult, VerificationRun

    orig_add = Session.add

    def fail_on_result(self: Session, instance: object, *args: object, **kwargs: object) -> None:
        if isinstance(instance, VerificationResult):
            raise RuntimeError("Simulated DB failure on result insert")
        return orig_add(self, instance, *args, **kwargs)

    monkeypatch.setattr(Session, "add", fail_on_result)
    r_fail = client.post(f"/api/v1/cases/{case_b.id}/verification/run", headers=h1)
    assert r_fail.status_code == 500
    monkeypatch.undo()

    db_session.expire_all()
    latest_b = client.get(f"/api/v1/cases/{case_b.id}/verification", headers=h1).json()["latest_run"]
    assert latest_b is not None
    assert latest_b["status"] == "FAILED"
    assert latest_b["results"] == []
