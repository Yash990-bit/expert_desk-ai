"""Deterministic 15-scenario synthetic end-to-end evaluation for Phase 6 LangGraph workflow."""

import sys
import uuid
from datetime import date, datetime, timezone
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[2]
BACKEND_DIR = ROOT_DIR / "backend"
for p in (str(ROOT_DIR), str(BACKEND_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

import app.models  # noqa: E402, F401
from app.core.database import Base  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.models.case import Case, CaseStatus, ClaimType  # noqa: E402
from app.models.document import Document, DocumentProcessingStatus, DocumentType  # noqa: E402
from app.models.user import User, UserRole  # noqa: E402
from app.services import workflow_service  # noqa: E402
from app.services.retrieval import hybrid_retrieval  # noqa: E402
from app.services.verification import engine as verification_engine  # noqa: E402
from app.workflows import report_generator  # noqa: E402


def _fld(name: str, val: object, page: int = 1) -> dict:
    return {
        "field_name": name,
        "value": val,
        "raw_value": str(val) if val is not None else None,
        "validation_status": "VALID" if val is not None else "MISSING",
        "source": {"page_number": page, "element_id": "eval-1", "text": f"{name}: {val}"},
    }


def _consistent_docs(override_pol=None, override_reg=None, override_date=None, override_amt=None):
    return [
        ("policy.pdf", DocumentType.MOTOR_INSURANCE_POLICY, DocumentProcessingStatus.COMPLETED, [
            _fld("policy_number", "POL-100"), _fld("policyholder_name", "Amit"),
            _fld("vehicle_registration_number", "DL01AB1234"),
            _fld("policy_start_date", "2026-01-01"), _fld("policy_end_date", "2026-12-31"),
        ]),
        ("claim.pdf", DocumentType.CLAIM_FORM, DocumentProcessingStatus.COMPLETED, [
            _fld("policy_number", override_pol or "POL-100"), _fld("claimant_name", "Amit"),
            _fld("vehicle_registration_number", override_reg or "DL01AB1234"),
            _fld("accident_date", override_date or "2026-06-15"),
            _fld("claimed_amount", override_amt or "20000"),
        ]),
        ("inv.pdf", DocumentType.REPAIR_INVOICE, DocumentProcessingStatus.COMPLETED, [
            _fld("vehicle_registration_number", "DL01AB1234"), _fld("total_invoice_amount", "20000"),
        ]),
    ]


def run_workflow_evaluation() -> None:
    eng = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=eng)
    Base.metadata.create_all(bind=eng)
    db = SessionLocal()

    # Force deterministic offline LLM fallback for reproducible eval
    report_generator._call_ollama_summary = lambda prompt: None

    user = User(
        full_name="Workflow Eval", email="wf_eval@example.com",
        password_hash=hash_password("EvalPass123"), role=UserRole.CLAIMS_PROCESSOR, is_active=True,
    )
    reviewer = User(
        full_name="Workflow Reviewer", email="wf_rev@example.com",
        password_hash=hash_password("EvalPass123"), role=UserRole.SENIOR_REVIEWER, is_active=True,
    )
    db.add_all([user, reviewer])
    db.commit()
    db.refresh(user)
    db.refresh(reviewer)

    scenarios = [
        ("1. Complete consistent claim", date(2026, 6, 15), _consistent_docs(), "COMPLETED", "PASS", False, None),
        ("2. Missing policy document", date(2026, 6, 15), _consistent_docs()[1:], "WAITING_FOR_REVIEW", "INSUFFICIENT_EVIDENCE", True, None),
        ("3. Missing repair invoice", date(2026, 6, 15), _consistent_docs()[:2], "WAITING_FOR_REVIEW", "INSUFFICIENT_EVIDENCE", True, None),
        ("4. Policy number mismatch", date(2026, 6, 15), _consistent_docs(override_pol="POL-999"), "WAITING_FOR_REVIEW", "NEEDS_REVIEW", True, None),
        ("5. Vehicle registration mismatch", date(2026, 6, 15), _consistent_docs(override_reg="MH12ZZ9999"), "WAITING_FOR_REVIEW", "NEEDS_REVIEW", True, None),
        ("6. Accident date conflict", date(2026, 6, 15), _consistent_docs(override_date="2026-06-20"), "WAITING_FOR_REVIEW", "NEEDS_REVIEW", True, None),
        ("7. Incident outside policy coverage", date(2027, 2, 1), _consistent_docs(override_date="2027-02-01"), "WAITING_FOR_REVIEW", "FAIL", True, None),
        ("8. Conflicting claim amounts", date(2026, 6, 15), _consistent_docs(override_amt="45000"), "WAITING_FOR_REVIEW", "NEEDS_REVIEW", True, None),
        ("9. Document processing failure", date(2026, 6, 15), [("bad.pdf", DocumentType.CLAIM_FORM, DocumentProcessingStatus.FAILED, [])], "BLOCKED", "BLOCKED", True, None),
        ("10. Insufficient retrieved evidence", date(2026, 6, 15), _consistent_docs()[:1], "WAITING_FOR_REVIEW", "INSUFFICIENT_EVIDENCE", True, None),
        ("11. Retrieval service failure handled", date(2026, 6, 15), _consistent_docs(), "COMPLETED", "PASS", False, "fail_retrieval"),
        ("12. Verification service failure handled", date(2026, 6, 15), _consistent_docs(), "WAITING_FOR_REVIEW", "READY", True, "fail_verification"),
        ("13. Human-review-required + resume", date(2026, 6, 15), _consistent_docs(override_pol="POL-999"), "COMPLETED", "REVIEW_COMPLETED", True, "review_and_resume"),
        ("14. Local LLM unavailable fallback", date(2026, 6, 15), _consistent_docs(), "COMPLETED", "PASS", False, None),
        ("15. Successful workflow report generation", date(2026, 6, 15), _consistent_docs(), "COMPLETED", "PASS", False, None),
    ]

    orig_retrieve = hybrid_retrieval.retrieve_evidence
    orig_verify = verification_engine.run_case_verification

    passed_count = 0
    for idx, (label, acc_date, docs_spec, exp_status, exp_outcome, exp_rev, hook) in enumerate(scenarios, start=1):
        case = Case(
            case_number=f"CLM-WF-{idx:03d}",
            title=label,
            claim_type=ClaimType.MOTOR_INSURANCE,
            vehicle_registration_number="DL01AB1234",
            claimant_name="Amit",
            accident_date=acc_date,
            status=CaseStatus.DOCUMENTS_PENDING,
            created_by=user.id,
            assigned_to=reviewer.id,
        )
        db.add(case)
        db.commit()
        db.refresh(case)

        for fname, dtype, pstatus, flds in docs_spec:
            db.add(
                Document(
                    case_id=case.id, uploaded_by=user.id, original_filename=fname,
                    storage_key=f"{uuid.uuid4()}.pdf", mime_type="application/pdf",
                    file_extension=".pdf", file_size_bytes=256, sha256_hash=uuid.uuid4().hex * 2,
                    document_type=dtype, processing_status=pstatus, page_count=1,
                    extracted_text="synthetic", structured_content={"extraction": {"fields": flds}},
                    processed_at=datetime.now(timezone.utc) if pstatus == DocumentProcessingStatus.COMPLETED else None,
                )
            )
        db.commit()

        if hook == "fail_retrieval":
            hybrid_retrieval.retrieve_evidence = lambda *a, **kw: (_ for _ in ()).throw(RuntimeError("Qdrant down"))
        elif hook == "fail_verification":
            verification_engine.run_case_verification = lambda *a, **kw: (_ for _ in ()).throw(RuntimeError("Verification error"))

        try:
            wf = workflow_service.start_workflow(db, user, case.id)
            if hook == "review_and_resume":
                from app.models.workflow import HumanReviewOutcome
                from app.schemas.workflow import WorkflowReviewRequest
                workflow_service.submit_human_review(
                    db, reviewer, case.id, wf.id,
                    WorkflowReviewRequest(review_status=HumanReviewOutcome.REVIEW_COMPLETED, review_notes="Reviewed."),
                )
                wf = workflow_service.resume_workflow(db, reviewer, case.id, wf.id)
        finally:
            hybrid_retrieval.retrieve_evidence = orig_retrieve
            verification_engine.run_case_verification = orig_verify

        ok = (
            wf.status.value == exp_status
            and wf.final_outcome == exp_outcome
            and wf.requires_human_review == exp_rev
            and wf.report is not None
        )
        if ok:
            passed_count += 1
        print(f"{label:42s} | status={wf.status.value:18s} | outcome={str(wf.final_outcome):21s} | match={ok}")

    print(f"Synthetic Workflow Evaluation: {passed_count}/{len(scenarios)} scenarios matched expected outcomes.")
    db.close()
    Base.metadata.drop_all(bind=eng)


if __name__ == "__main__":
    run_workflow_evaluation()
