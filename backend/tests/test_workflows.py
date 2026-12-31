"""Phase 6 tests: LangGraph orchestration, routing, Phase 3-5 integration, human review, Ollama fallback & security."""

import uuid
from datetime import date, datetime, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.case import Case, CaseStatus, ClaimType
from app.models.document import Document, DocumentProcessingStatus, DocumentType
from app.models.user import User, UserRole
from app.repositories import case_repository, document_repository, user_repository
from app.workflows import report_generator
from app.workflows.graph import build_claim_workflow_graph


def _fld(name: str, val: object, page: int = 1) -> dict:
    return {
        "field_name": name,
        "value": val,
        "raw_value": str(val) if val is not None else None,
        "validation_status": "VALID" if val is not None else "MISSING",
        "source": {"page_number": page, "element_id": "wf-1", "text": f"{name}: {val}"},
    }


def _create_user_and_headers(
    client: TestClient, db_session: Session, email: str, role: UserRole
) -> tuple[User, dict[str, str]]:
    user = user_repository.create(
        db_session,
        User(
            full_name=f"User {role.value}",
            email=email,
            password_hash=hash_password("StrongPassword123"),
            role=role,
            is_active=True,
        ),
    )
    token = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "StrongPassword123"},
    ).json()["access_token"]
    return user, {"Authorization": f"Bearer {token}"}


def _seed_consistent_case(
    db_session: Session, owner: User, *, conflict: bool = False
) -> Case:
    case = case_repository.create(
        db_session,
        Case(
            case_number=case_repository.generate_unique_case_number(db_session),
            title="Workflow Claim Case",
            claim_type=ClaimType.MOTOR_INSURANCE,
            vehicle_registration_number="DL01AB1234",
            claimant_name="Rohan Sharma",
            accident_date=date(2026, 6, 15),
            status=CaseStatus.DOCUMENTS_PENDING,
            created_by=owner.id,
        ),
    )
    for fname, dtype, flds in (
        (
            "policy.pdf",
            DocumentType.MOTOR_INSURANCE_POLICY,
            [
                _fld("policy_number", "POL-100"),
                _fld("policyholder_name", "Rohan Sharma"),
                _fld("vehicle_registration_number", "DL01AB1234"),
                _fld("policy_start_date", "2026-01-01"),
                _fld("policy_end_date", "2026-12-31"),
            ],
        ),
        (
            "claim.pdf",
            DocumentType.CLAIM_FORM,
            [
                _fld("policy_number", "POL-999" if conflict else "POL-100"),
                _fld("claimant_name", "Rohan Sharma"),
                _fld("vehicle_registration_number", "DL01AB1234"),
                _fld("accident_date", "2026-06-15"),
                _fld("claimed_amount", "20000"),
            ],
        ),
        (
            "invoice.pdf",
            DocumentType.REPAIR_INVOICE,
            [
                _fld("vehicle_registration_number", "DL01AB1234"),
                _fld("total_invoice_amount", "20000"),
            ],
        ),
    ):
        document_repository.create(
            db_session,
            Document(
                case_id=case.id,
                uploaded_by=owner.id,
                original_filename=fname,
                storage_key=f"{uuid.uuid4()}.pdf",
                mime_type="application/pdf",
                file_extension=".pdf",
                file_size_bytes=512,
                sha256_hash=uuid.uuid4().hex * 2,
                document_type=dtype,
                processing_status=DocumentProcessingStatus.COMPLETED,
                page_count=1,
                extracted_text="synthetic",
                structured_content={"extraction": {"fields": flds}},
                processed_at=datetime.now(timezone.utc),
            ),
        )
    return case


def test_graph_compiles_cleanly() -> None:
    compiled = build_claim_workflow_graph().compile()
    assert compiled is not None


def test_workflow_all_pass_completes_with_deterministic_fallback(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(report_generator, "_call_ollama_summary", lambda prompt: None)
    owner, h_owner = _create_user_and_headers(
        client, db_session, "wf_pass@example.com", UserRole.CLAIMS_PROCESSOR
    )
    case = _seed_consistent_case(db_session, owner, conflict=False)

    r_run = client.post(f"/api/v1/cases/{case.id}/workflow/run", headers=h_owner)
    assert r_run.status_code == 201
    wf = r_run.json()
    assert wf["status"] == "COMPLETED"
    assert wf["document_readiness"] == "READY"
    assert wf["final_outcome"] == "PASS"
    assert wf["requires_human_review"] is False
    assert wf["verification_run_id"] is not None

    # Events & Report persisted
    r_events = client.get(
        f"/api/v1/cases/{case.id}/workflow/{wf['id']}/events", headers=h_owner
    )
    assert r_events.status_code == 200
    node_names = [ev["node_name"] for ev in r_events.json()]
    assert "validate_case_access" in node_names
    assert "run_deterministic_verification" in node_names
    assert "persist_workflow_result" in node_names

    r_report = client.get(
        f"/api/v1/cases/{case.id}/workflow/{wf['id']}/report", headers=h_owner
    )
    assert r_report.status_code == 200
    rep = r_report.json()
    assert rep["generation_method"] == "DETERMINISTIC_TEMPLATE"
    assert rep["report_content"]["overall_verification_status"] == "PASS"


def test_workflow_blocked_when_no_documents(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(report_generator, "_call_ollama_summary", lambda prompt: None)
    owner, h_owner = _create_user_and_headers(
        client, db_session, "wf_empty@example.com", UserRole.CLAIMS_PROCESSOR
    )
    case = case_repository.create(
        db_session,
        Case(
            case_number=case_repository.generate_unique_case_number(db_session),
            title="Empty Workflow Case",
            claim_type=ClaimType.MOTOR_INSURANCE,
            vehicle_registration_number="DL01AB1234",
            claimant_name="Rohan Sharma",
            accident_date=date(2026, 6, 15),
            status=CaseStatus.CREATED,
            created_by=owner.id,
        ),
    )

    r_run = client.post(f"/api/v1/cases/{case.id}/workflow/run", headers=h_owner)
    assert r_run.status_code == 201
    wf = r_run.json()
    assert wf["status"] == "BLOCKED"
    assert wf["document_readiness"] == "BLOCKED"
    assert wf["verification_run_id"] is None
    assert wf["requires_human_review"] is True


def test_workflow_human_review_resume_ollama_and_security(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Simulate Ollama returning narrative text; verify it cannot alter PASS/NEEDS_REVIEW
    monkeypatch.setattr(
        report_generator,
        "_call_ollama_summary",
        lambda prompt: "Policy number conflict detected; human review required.",
    )

    owner, h_owner = _create_user_and_headers(
        client, db_session, "wf_rev_owner@example.com", UserRole.CLAIMS_PROCESSOR
    )
    other, h_other = _create_user_and_headers(
        client, db_session, "wf_rev_other@example.com", UserRole.CLAIMS_PROCESSOR
    )
    reviewer, h_reviewer = _create_user_and_headers(
        client, db_session, "wf_senior@example.com", UserRole.SENIOR_REVIEWER
    )

    case = _seed_consistent_case(db_session, owner, conflict=True)
    case.assigned_to = reviewer.id
    db_session.commit()

    r_run = client.post(f"/api/v1/cases/{case.id}/workflow/run", headers=h_owner)
    assert r_run.status_code == 201
    wf = r_run.json()
    assert wf["status"] == "WAITING_FOR_REVIEW"
    assert wf["final_outcome"] == "NEEDS_REVIEW"
    assert wf["requires_human_review"] is True
    ver_run_id = wf["verification_run_id"]

    # Report used Ollama narrative while keeping deterministic NEEDS_REVIEW
    rep = client.get(
        f"/api/v1/cases/{case.id}/workflow/{wf['id']}/report", headers=h_owner
    ).json()
    assert rep["generation_method"].startswith("OLLAMA_")
    assert rep["generation_method"].endswith("_GROUNDED")
    assert rep["report_content"]["overall_verification_status"] == "NEEDS_REVIEW"

    # Claims processor cannot submit review or resume
    assert (
        client.post(
            f"/api/v1/cases/{case.id}/workflow/{wf['id']}/review",
            headers=h_owner,
            json={"review_status": "REVIEW_COMPLETED", "review_notes": "Attempt"},
        ).status_code
        == 403
    )
    assert (
        client.post(
            f"/api/v1/cases/{case.id}/workflow/{wf['id']}/resume", headers=h_owner
        ).status_code
        == 403
    )

    # Unrelated user cannot access any workflow endpoint (404)
    assert client.post(f"/api/v1/cases/{case.id}/workflow/run", headers=h_other).status_code == 404
    assert client.get(f"/api/v1/cases/{case.id}/workflow", headers=h_other).status_code == 404
    assert client.get(f"/api/v1/cases/{case.id}/workflow/{wf['id']}", headers=h_other).status_code == 404
    assert client.get(f"/api/v1/cases/{case.id}/workflow/{wf['id']}/events", headers=h_other).status_code == 404
    assert client.get(f"/api/v1/cases/{case.id}/workflow/{wf['id']}/report", headers=h_other).status_code == 404
    assert (
        client.post(
            f"/api/v1/cases/{case.id}/workflow/{wf['id']}/review",
            headers=h_other,
            json={"review_status": "REVIEW_COMPLETED", "review_notes": "Cross-user"},
        ).status_code
        in (403, 404)
    )
    assert client.post(f"/api/v1/cases/{case.id}/workflow/{wf['id']}/resume", headers=h_other).status_code in (403, 404)
    assert client.post(f"/api/v1/cases/{case.id}/workflow/{wf['id']}/cancel", headers=h_other).status_code == 404

    # Senior reviewer submits review and resumes
    r_rev = client.post(
        f"/api/v1/cases/{case.id}/workflow/{wf['id']}/review",
        headers=h_reviewer,
        json={
            "review_status": "ADDITIONAL_INFORMATION_REQUIRED",
            "review_notes": "Requested corrected policy schedule from claimant.",
        },
    )
    assert r_rev.status_code == 201

    r_res = client.post(
        f"/api/v1/cases/{case.id}/workflow/{wf['id']}/resume", headers=h_reviewer
    )
    assert r_res.status_code == 200
    resumed = r_res.json()
    assert resumed["status"] == "COMPLETED"
    assert resumed["final_outcome"] == "ADDITIONAL_INFORMATION_REQUIRED"
    # Same verification_run_id preserved (no duplicate run)
    assert resumed["verification_run_id"] == ver_run_id

    # Original Phase 5 verification result remains NEEDS_REVIEW
    ver_detail = client.get(
        f"/api/v1/cases/{case.id}/verification/{ver_run_id}", headers=h_owner
    ).json()
    assert ver_detail["overall_status"] == "NEEDS_REVIEW"

    # Cannot cancel already COMPLETED workflow
    assert (
        client.post(
            f"/api/v1/cases/{case.id}/workflow/{wf['id']}/cancel", headers=h_owner
        ).status_code
        == 400
    )


def test_workflow_cancel_waiting_run(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(report_generator, "_call_ollama_summary", lambda prompt: None)
    owner, h_owner = _create_user_and_headers(
        client, db_session, "wf_cancel@example.com", UserRole.CLAIMS_PROCESSOR
    )
    case = _seed_consistent_case(db_session, owner, conflict=True)
    wf = client.post(f"/api/v1/cases/{case.id}/workflow/run", headers=h_owner).json()
    assert wf["status"] == "WAITING_FOR_REVIEW"

    r_cancel = client.post(
        f"/api/v1/cases/{case.id}/workflow/{wf['id']}/cancel", headers=h_owner
    )
    assert r_cancel.status_code == 200
    assert r_cancel.json()["status"] == "CANCELLED"


def test_restart_recovery_resumes_from_postgres_without_rerunning_retrieval_or_verification(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(report_generator, "_call_ollama_summary", lambda prompt: None)
    owner, h_owner = _create_user_and_headers(
        client, db_session, "wf_restart@example.com", UserRole.CLAIMS_PROCESSOR
    )
    reviewer, h_reviewer = _create_user_and_headers(
        client, db_session, "wf_restart_rev@example.com", UserRole.SENIOR_REVIEWER
    )
    case = _seed_consistent_case(db_session, owner, conflict=True)
    case.assigned_to = reviewer.id
    db_session.commit()

    wf = client.post(f"/api/v1/cases/{case.id}/workflow/run", headers=h_owner).json()
    assert wf["status"] == "WAITING_FOR_REVIEW"
    assert wf["state_snapshot"] is not None
    assert wf["state_snapshot"]["verification_run_id"] == wf["verification_run_id"]

    # Simulate complete process restart: wipe compiled graph + MemorySaver
    from app.services.retrieval import hybrid_retrieval
    from app.services.verification import engine as verification_engine
    from app.workflows.graph import get_compiled_workflow

    get_compiled_workflow.cache_clear()

    # Ensure retrieval and Phase 5 verification are NOT re-executed on review/resume
    monkeypatch.setattr(
        hybrid_retrieval,
        "retrieve_evidence",
        lambda *a, **kw: (_ for _ in ()).throw(AssertionError("Retrieval must not rerun on resume")),
    )
    monkeypatch.setattr(
        verification_engine,
        "run_case_verification",
        lambda *a, **kw: (_ for _ in ()).throw(AssertionError("Verification must not rerun on resume")),
    )

    assert (
        client.post(
            f"/api/v1/cases/{case.id}/workflow/{wf['id']}/review",
            headers=h_reviewer,
            json={"review_status": "REVIEW_COMPLETED", "review_notes": "Resumed after restart."},
        ).status_code
        == 201
    )
    r_res = client.post(
        f"/api/v1/cases/{case.id}/workflow/{wf['id']}/resume", headers=h_reviewer
    )
    assert r_res.status_code == 200
    assert r_res.json()["status"] == "COMPLETED"
    assert r_res.json()["verification_run_id"] == wf["verification_run_id"]


def test_cloud_llm_provider_routing_and_grounded_report(monkeypatch: pytest.MonkeyPatch) -> None:
    """Verify HF Inference Router / Groq URL resolution, payload, and fallback behavior."""
    from types import SimpleNamespace

    import httpx

    assert (
        report_generator._resolve_cloud_llm_base_url("huggingface", "")
        == "https://router.huggingface.co/v1"
    )
    assert (
        report_generator._resolve_cloud_llm_base_url("groq", "")
        == "https://api.groq.com/openai/v1"
    )
    assert (
        report_generator._resolve_cloud_llm_base_url("groq", "https://custom.llm/v1/")
        == "https://custom.llm/v1"
    )

    captured: dict[str, object] = {}

    class _FakeResponse:
        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict:
            return {
                "choices": [
                    {"message": {"content": "Claim shows 1 policy mismatch; human review required."}}
                ]
            }

    class _FakeClient:
        def __init__(self, timeout: float) -> None:
            captured["timeout"] = timeout

        def __enter__(self) -> "_FakeClient":
            return self

        def __exit__(self, *args: object) -> None:
            return None

        def post(self, url: str, json: dict, headers: dict) -> _FakeResponse:
            captured["url"] = url
            captured["json"] = json
            captured["headers"] = headers
            return _FakeResponse()

    fake_settings = SimpleNamespace(
        LLM_ENABLED=True,
        LLM_PROVIDER="huggingface",
        LLM_BASE_URL="",
        LLM_API_KEY="hf_test_token",
        LLM_MODEL="Qwen/Qwen2.5-7B-Instruct",
        LLM_TIMEOUT_SECONDS=25,
        LLM_MAX_TOKENS=300,
        OLLAMA_ENABLED=False,
        OLLAMA_MODEL="qwen2.5:3b-instruct",
    )
    monkeypatch.setattr(report_generator, "get_settings", lambda: fake_settings)
    monkeypatch.setattr(httpx, "Client", _FakeClient)

    rep, method, warning = report_generator.generate_grounded_report(
        {
            "workflow_id": "wf-1",
            "case_id": "case-1",
            "execution_status": "WAITING_FOR_REVIEW",
            "document_readiness": "READY",
            "overall_verification_status": "NEEDS_REVIEW",
            "requires_human_review": True,
            "verification_summary": {"passed": 3, "needs_review": 1},
            "rule_results": [],
            "retrieved_evidence": [
                {
                    "original_filename": "motor_policy.pdf",
                    "page_start": 4,
                    "retrieved_text": "Section 4: Deductible applies per claim.",
                }
            ],
            "case_context": {"case_number": "CASE-101"},
            "document_summary": {"completed_documents": 3, "total_documents": 3},
        }
    )

    assert captured["url"] == "https://router.huggingface.co/v1/chat/completions"
    assert captured["headers"]["Authorization"] == "Bearer hf_test_token"  # type: ignore[index]
    assert captured["json"]["model"] == "Qwen/Qwen2.5-7B-Instruct"  # type: ignore[index]
    assert method == "LLM_QWEN_QWEN2_5_7B_INSTRUCT_GROUNDED"
    assert warning is None
    assert rep["llm_model"] == "Qwen/Qwen2.5-7B-Instruct"
    assert "human review required" in rep["narrative_summary"].lower()

    # Missing API key falls back cleanly to deterministic template
    fake_settings.LLM_API_KEY = ""
    monkeypatch.delenv("HF_TOKEN", raising=False)
    rep_fb, method_fb, warning_fb = report_generator.generate_grounded_report(
        {
            "workflow_id": "wf-2",
            "case_id": "case-2",
            "execution_status": "COMPLETED",
            "document_readiness": "READY",
            "overall_verification_status": "PASS",
            "requires_human_review": False,
            "verification_summary": {"passed": 4},
            "rule_results": [],
            "retrieved_evidence": [],
            "case_context": {"case_number": "CASE-102"},
            "document_summary": {"completed_documents": 2, "total_documents": 2},
        }
    )
    assert method_fb == "DETERMINISTIC_TEMPLATE"
    assert warning_fb is not None
    assert rep_fb["llm_model"] is None


def test_reverse_grounding_check_and_resolution_checklist(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Verify post-generation reverse grounding rejects hallucinations and builds fix checklist."""
    source = '{"case_number": "CASE-101", "policy_number": "POL-4421", "amount": 15000}'

    ok_grounded, errs_grounded = report_generator._verify_llm_grounding(
        "Case CASE-101 references POL-4421 for ₹15,000; this report does not approve or reject the claim.",
        source,
    )
    assert ok_grounded is True
    assert errs_grounded == []

    ok_dec, errs_dec = report_generator._verify_llm_grounding(
        "The claim is approved and ready for payout.", source
    )
    assert ok_dec is False
    assert any("Unauthorized decision phrase" in e for e in errs_dec)

    ok_num, errs_num = report_generator._verify_llm_grounding(
        "Invoice amount is ₹99,999 under POL-8888.", source
    )
    assert ok_num is False
    assert any("Ungrounded number/amount" in e for e in errs_num)
    assert any("Ungrounded identifier" in e for e in errs_num)

    # Hallucinating cloud LLM triggers fallback to deterministic template
    monkeypatch.setattr(
        report_generator,
        "_call_cloud_llm_summary",
        lambda prompt: "Claim is approved for ₹99,999 under POL-8888.",
    )
    monkeypatch.setattr(report_generator, "_call_ollama_summary", lambda prompt: None)

    rep, method, warning = report_generator.generate_grounded_report(
        {
            "workflow_id": "wf-rev-1",
            "case_id": "case-rev-1",
            "execution_status": "WAITING_FOR_REVIEW",
            "document_readiness": "READY",
            "overall_verification_status": "NEEDS_REVIEW",
            "requires_human_review": True,
            "verification_summary": {"passed": 1, "needs_review": 1, "insufficient_evidence": 1},
            "rule_results": [
                {
                    "rule_id": "R_POLICY_MATCH",
                    "rule_name": "Policy Match",
                    "status": "NEEDS_REVIEW",
                    "severity": "HIGH",
                    "explanation": "Policy ID mismatch between claim form and policy.",
                    "evidence_items": [],
                },
                {
                    "rule_id": "R_INVOICE_PRESENT",
                    "rule_name": "Invoice Present",
                    "status": "INSUFFICIENT_EVIDENCE",
                    "severity": "MEDIUM",
                    "explanation": "Repair invoice is missing.",
                    "evidence_items": [],
                },
            ],
            "retrieved_evidence": [],
            "case_context": {"case_number": "CASE-101"},
            "document_summary": {"completed_documents": 2, "total_documents": 3},
        }
    )

    assert method == "DETERMINISTIC_TEMPLATE"
    assert warning is not None and "reverse grounding" in warning.lower()
    assert rep["grounding_check"]["passed"] is False
    assert rep["grounding_check"]["fallback_applied"] is True
    assert len(rep["grounding_check"]["violations"]) >= 2
    assert len(rep["resolution_checklist"]) == 2
    assert rep["resolution_checklist"][0]["rule_id"] == "R_POLICY_MATCH"
    assert rep["resolution_checklist"][1]["rule_id"] == "R_INVOICE_PRESENT"


def test_duplicate_workflow_run_and_duplicate_review_blocked(
    client: TestClient, db_session: Session
) -> None:
    owner, h_owner = _create_user_and_headers(
        client, db_session, "wfdup_owner@example.com", UserRole.CLAIMS_PROCESSOR
    )
    reviewer, h_rev = _create_user_and_headers(
        client, db_session, "wfdup_rev@example.com", UserRole.SENIOR_REVIEWER
    )
    case = _seed_consistent_case(db_session, owner, conflict=True)
    case.assigned_to = reviewer.id
    db_session.commit()

    # First workflow run succeeds
    r1 = client.post(f"/api/v1/cases/{case.id}/workflow/run", headers=h_owner)
    assert r1.status_code == 201
    wf_id = r1.json()["id"]

    # Immediate duplicate workflow run is blocked with 409
    r2 = client.post(f"/api/v1/cases/{case.id}/workflow/run", headers=h_owner)
    assert r2.status_code == 409

    # First human review succeeds
    rev1 = client.post(
        f"/api/v1/cases/{case.id}/workflow/{wf_id}/review",
        headers=h_rev,
        json={"review_status": "REVIEW_COMPLETED", "review_notes": "Checked."},
    )
    assert rev1.status_code == 201

    # Duplicate review with same decision by same reviewer is blocked with 409
    rev2 = client.post(
        f"/api/v1/cases/{case.id}/workflow/{wf_id}/review",
        headers=h_rev,
        json={"review_status": "REVIEW_COMPLETED", "review_notes": "Checked again."},
    )
    assert rev2.status_code == 409
