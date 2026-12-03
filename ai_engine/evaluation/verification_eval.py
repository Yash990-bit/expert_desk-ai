"""Deterministic synthetic end-to-end verification evaluation across 10 claim scenarios."""

import sys
import uuid
from datetime import date, datetime, timezone
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[2]
BACKEND_DIR = ROOT_DIR / "backend"
for p in (str(ROOT_DIR), str(BACKEND_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

from sqlalchemy import create_engine, select  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

import app.models  # noqa: E402, F401
from app.core.database import Base  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.models.case import Case, CaseStatus, ClaimType  # noqa: E402
from app.models.document import Document, DocumentProcessingStatus, DocumentType  # noqa: E402
from app.models.user import User, UserRole  # noqa: E402
from app.services.verification import engine as verification_engine  # noqa: E402


def _fld(name: str, val: object, page: int = 1) -> dict:
    return {
        "field_name": name,
        "value": val,
        "raw_value": str(val) if val is not None else None,
        "validation_status": "VALID" if val is not None else "MISSING",
        "source": {"page_number": page, "element_id": "eval-1", "text": f"{name}: {val}"},
    }


SCENARIOS = [
    (
        "1. Fully consistent claim",
        date(2026, 6, 15),
        "DL01AB1234",
        [
            ("policy.pdf", DocumentType.MOTOR_INSURANCE_POLICY, DocumentProcessingStatus.COMPLETED, [
                _fld("policy_number", "POL-100"), _fld("policyholder_name", "Amit"), _fld("vehicle_registration_number", "DL01AB1234"),
                _fld("policy_start_date", "2026-01-01"), _fld("policy_end_date", "2026-12-31"),
            ]),
            ("claim.pdf", DocumentType.CLAIM_FORM, DocumentProcessingStatus.COMPLETED, [
                _fld("policy_number", "POL-100"), _fld("claimant_name", "Amit"), _fld("vehicle_registration_number", "DL01AB1234"),
                _fld("accident_date", "2026-06-15"), _fld("claimed_amount", "20000"),
            ]),
            ("inv.pdf", DocumentType.REPAIR_INVOICE, DocumentProcessingStatus.COMPLETED, [
                _fld("vehicle_registration_number", "DL01AB1234"), _fld("total_invoice_amount", "20000"),
            ]),
        ],
        {"overall_status": "PASS"},
    ),
    (
        "2. Policy number mismatch",
        date(2026, 6, 15),
        "DL01AB1234",
        [
            ("policy.pdf", DocumentType.MOTOR_INSURANCE_POLICY, DocumentProcessingStatus.COMPLETED, [
                _fld("policy_number", "POL-100"), _fld("vehicle_registration_number", "DL01AB1234"),
                _fld("policy_start_date", "2026-01-01"), _fld("policy_end_date", "2026-12-31"),
            ]),
            ("claim.pdf", DocumentType.CLAIM_FORM, DocumentProcessingStatus.COMPLETED, [
                _fld("policy_number", "POL-999"), _fld("vehicle_registration_number", "DL01AB1234"),
                _fld("accident_date", "2026-06-15"),
            ]),
        ],
        {"POLICY_NUMBER_CONSISTENCY": "NEEDS_REVIEW"},
    ),
    (
        "3. Vehicle registration mismatch",
        date(2026, 6, 15),
        "DL01AB1234",
        [
            ("policy.pdf", DocumentType.MOTOR_INSURANCE_POLICY, DocumentProcessingStatus.COMPLETED, [
                _fld("vehicle_registration_number", "DL01AB1234"),
            ]),
            ("claim.pdf", DocumentType.CLAIM_FORM, DocumentProcessingStatus.COMPLETED, [
                _fld("vehicle_registration_number", "MH12ZZ9999"),
            ]),
        ],
        {"VEHICLE_REGISTRATION_CONSISTENCY": "NEEDS_REVIEW"},
    ),
    (
        "4. Accident date mismatch",
        date(2026, 6, 15),
        "DL01AB1234",
        [
            ("claim.pdf", DocumentType.CLAIM_FORM, DocumentProcessingStatus.COMPLETED, [
                _fld("accident_date", "2026-06-15"),
            ]),
            ("police.pdf", DocumentType.POLICE_REPORT, DocumentProcessingStatus.COMPLETED, [
                _fld("incident_date", "2026-06-18"),
            ]),
        ],
        {"ACCIDENT_DATE_CONSISTENCY": "NEEDS_REVIEW"},
    ),
    (
        "5. Incident outside policy coverage period",
        date(2027, 3, 1),
        "DL01AB1234",
        [
            ("policy.pdf", DocumentType.MOTOR_INSURANCE_POLICY, DocumentProcessingStatus.COMPLETED, [
                _fld("policy_start_date", "2026-01-01"), _fld("policy_end_date", "2026-12-31"),
            ]),
            ("claim.pdf", DocumentType.CLAIM_FORM, DocumentProcessingStatus.COMPLETED, [
                _fld("accident_date", "2027-03-01"),
            ]),
        ],
        {"POLICY_COVERAGE_VALIDITY": "FAIL"},
    ),
    (
        "6. Missing policy document",
        date(2026, 6, 15),
        "DL01AB1234",
        [
            ("claim.pdf", DocumentType.CLAIM_FORM, DocumentProcessingStatus.COMPLETED, [
                _fld("policy_number", "POL-100"), _fld("claimed_amount", "10000"),
            ]),
            ("inv.pdf", DocumentType.REPAIR_INVOICE, DocumentProcessingStatus.COMPLETED, [
                _fld("total_invoice_amount", "10000"),
            ]),
        ],
        {"REQUIRED_DOCUMENT_COMPLETENESS": "INSUFFICIENT_EVIDENCE"},
    ),
    (
        "7. Missing repair invoice",
        date(2026, 6, 15),
        "DL01AB1234",
        [
            ("policy.pdf", DocumentType.MOTOR_INSURANCE_POLICY, DocumentProcessingStatus.COMPLETED, [
                _fld("policy_number", "POL-100"),
            ]),
            ("claim.pdf", DocumentType.CLAIM_FORM, DocumentProcessingStatus.COMPLETED, [
                _fld("policy_number", "POL-100"), _fld("claimed_amount", "10000"),
            ]),
        ],
        {"REQUIRED_DOCUMENT_COMPLETENESS": "INSUFFICIENT_EVIDENCE", "CLAIM_AMOUNT_VS_REPAIR_INVOICE": "INSUFFICIENT_EVIDENCE"},
    ),
    (
        "8. Incomplete document processing (FAILED)",
        date(2026, 6, 15),
        "DL01AB1234",
        [
            ("policy.pdf", DocumentType.MOTOR_INSURANCE_POLICY, DocumentProcessingStatus.FAILED, []),
        ],
        {"DOCUMENT_PROCESSING_READINESS": "NEEDS_REVIEW"},
    ),
    (
        "9. Conflicting claim amounts",
        date(2026, 6, 15),
        "DL01AB1234",
        [
            ("claim.pdf", DocumentType.CLAIM_FORM, DocumentProcessingStatus.COMPLETED, [
                _fld("claimed_amount", "45000"),
            ]),
            ("inv.pdf", DocumentType.REPAIR_INVOICE, DocumentProcessingStatus.COMPLETED, [
                _fld("total_invoice_amount", "32000"),
            ]),
        ],
        {"CLAIM_AMOUNT_VS_REPAIR_INVOICE": "NEEDS_REVIEW"},
    ),
    (
        "10. Multiple conflicting source values",
        date(2026, 6, 15),
        "DL01AB1234",
        [
            ("policy.pdf", DocumentType.MOTOR_INSURANCE_POLICY, DocumentProcessingStatus.COMPLETED, [
                _fld("policy_number", "POL-100"), _fld("policyholder_name", "Amit"), _fld("vehicle_registration_number", "DL01AB1234"),
            ]),
            ("claim.pdf", DocumentType.CLAIM_FORM, DocumentProcessingStatus.COMPLETED, [
                _fld("policy_number", "POL-200"), _fld("claimant_name", "Sumit"), _fld("vehicle_registration_number", "KA01CD9999"),
            ]),
        ],
        {"overall_status": "NEEDS_REVIEW", "CROSS_DOCUMENT_INFORMATION_CONSISTENCY": "NEEDS_REVIEW"},
    ),
]


def run_synthetic_eval() -> None:
    eng = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=eng)
    Base.metadata.create_all(bind=eng)
    db = SessionLocal()

    user = User(
        full_name="Synthetic Eval",
        email="eval@example.com",
        password_hash=hash_password("EvalPass123"),
        role=UserRole.CLAIMS_PROCESSOR,
        is_active=True,
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    matched = 0
    for idx, (label, acc_date, reg, docs_spec, expected) in enumerate(SCENARIOS, start=1):
        case = Case(
            case_number=f"CLM-EVAL-{idx:03d}",
            title=label,
            claim_type=ClaimType.MOTOR_INSURANCE,
            vehicle_registration_number=reg,
            claimant_name="Amit",
            accident_date=acc_date,
            status=CaseStatus.DOCUMENTS_PENDING,
            created_by=user.id,
        )
        db.add(case)
        db.commit()
        db.refresh(case)

        for fname, dtype, pstatus, flds in docs_spec:
            db.add(
                Document(
                    case_id=case.id,
                    uploaded_by=user.id,
                    original_filename=fname,
                    storage_key=f"{uuid.uuid4()}.pdf",
                    mime_type="application/pdf",
                    file_extension=".pdf",
                    file_size_bytes=256,
                    sha256_hash=uuid.uuid4().hex * 2,
                    document_type=dtype,
                    processing_status=pstatus,
                    page_count=1,
                    extracted_text="synthetic",
                    structured_content={"extraction": {"fields": flds}},
                    processed_at=datetime.now(timezone.utc) if pstatus == DocumentProcessingStatus.COMPLETED else None,
                )
            )
        db.commit()

        run = verification_engine.run_case_verification(db, user, case.id)
        by_rule = {r.rule_id: r.status.value for r in run.results}
        overall = run.overall_status.value if run.overall_status else None

        ok = True
        for k, exp_v in expected.items():
            actual_v = overall if k == "overall_status" else by_rule.get(k)
            if actual_v != exp_v:
                ok = False
                print(f"MISMATCH in {label}: {k} expected={exp_v} actual={actual_v}")
        if ok:
            matched += 1
        print(f"{label:42s} | overall={overall:21s} | match={ok}")

    print(f"Summary: {matched}/{len(SCENARIOS)} synthetic scenarios matched expected outcomes.")
    db.close()
    Base.metadata.drop_all(bind=eng)


if __name__ == "__main__":
    run_synthetic_eval()
