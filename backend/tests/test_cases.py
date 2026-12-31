"""Case management tests: CRUD, pagination, search, filters, status transitions, soft delete."""

import uuid

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.case import Case, CaseStatus
from app.models.document import Document, DocumentProcessingStatus, DocumentType
from app.models.user import User, UserRole
from app.models.workflow import HumanReviewOutcome, WorkflowReview, WorkflowRun, WorkflowStatus
from app.repositories import user_repository


def _auth_headers(
    client: TestClient, db_session: Session, email: str, role: UserRole
) -> dict[str, str]:
    user = User(
        full_name="Case Tester",
        email=email,
        password_hash=hash_password("StrongPassword123"),
        role=role,
        is_active=True,
    )
    user_repository.create(db_session, user)
    resp = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "StrongPassword123"},
    )
    return {"Authorization": f"Bearer {resp.json()['access_token']}"}


def test_create_list_search_filter_paginate_cases(
    client: TestClient, db_session: Session
) -> None:
    headers = _auth_headers(
        client, db_session, "cases@example.com", UserRole.CLAIMS_PROCESSOR
    )

    created_numbers = set()
    for idx in range(1, 4):
        resp = client.post(
            "/api/v1/cases",
            headers=headers,
            json={
                "title": f"Motor Claim {idx}",
                "description": f"Accident {idx}",
                "claim_type": "MOTOR_INSURANCE",
                "vehicle_registration_number": f"MH12AB000{idx}",
                "claimant_name": f"Claimant {idx}",
                "accident_date": "2026-11-15",
            },
        )
        assert resp.status_code == 201
        body = resp.json()
        assert body["status"] == "CREATED"
        assert body["case_number"].startswith("CLM-")
        created_numbers.add(body["case_number"])

    assert len(created_numbers) == 3

    # Pagination
    page1 = client.get("/api/v1/cases?page=1&page_size=2", headers=headers)
    assert page1.status_code == 200
    assert page1.json()["total"] == 3
    assert len(page1.json()["items"]) == 2
    assert page1.json()["total_pages"] == 2

    # Search
    search_resp = client.get("/api/v1/cases?search=MH12AB0002", headers=headers)
    assert search_resp.status_code == 200
    assert search_resp.json()["total"] == 1
    assert search_resp.json()["items"][0]["claimant_name"] == "Claimant 2"

    # Status filter
    filtered = client.get("/api/v1/cases?status=CREATED", headers=headers)
    assert filtered.status_code == 200
    assert filtered.json()["total"] == 3


def test_invalid_uuid_and_status_transitions(
    client: TestClient, db_session: Session
) -> None:
    headers = _auth_headers(
        client, db_session, "trans@example.com", UserRole.CLAIMS_PROCESSOR
    )

    assert client.get("/api/v1/cases/not-a-uuid", headers=headers).status_code == 422

    create_resp = client.post(
        "/api/v1/cases",
        headers=headers,
        json={
            "title": "Transition Claim",
            "claim_type": "MOTOR_INSURANCE",
            "vehicle_registration_number": "KA01CD5678",
            "claimant_name": "Priya Nair",
            "accident_date": "2026-11-18",
        },
    )
    case_id = create_resp.json()["id"]

    # Invalid jump: CREATED -> COMPLETED
    bad_trans = client.patch(
        f"/api/v1/cases/{case_id}/status",
        headers=headers,
        json={"target_status": "COMPLETED"},
    )
    assert bad_trans.status_code == 400

    # Valid transition: CREATED -> DOCUMENTS_PENDING
    good_trans = client.patch(
        f"/api/v1/cases/{case_id}/status",
        headers=headers,
        json={"target_status": "DOCUMENTS_PENDING"},
    )
    assert good_trans.status_code == 200
    assert good_trans.json()["status"] == "DOCUMENTS_PENDING"


def test_soft_delete_restricted_to_admin(
    client: TestClient, db_session: Session
) -> None:
    proc_headers = _auth_headers(
        client, db_session, "delproc@example.com", UserRole.CLAIMS_PROCESSOR
    )
    admin_headers = _auth_headers(
        client, db_session, "deladmin@example.com", UserRole.ADMIN
    )

    create_resp = client.post(
        "/api/v1/cases",
        headers=proc_headers,
        json={
            "title": "Delete Test Claim",
            "claim_type": "MOTOR_INSURANCE",
            "vehicle_registration_number": "TN09XY9999",
            "claimant_name": "Karthik R",
            "accident_date": "2026-11-10",
        },
    )
    case_id = create_resp.json()["id"]

    # Non-admin cannot delete
    assert client.delete(f"/api/v1/cases/{case_id}", headers=proc_headers).status_code == 403

    # Admin can soft-delete
    assert client.delete(f"/api/v1/cases/{case_id}", headers=admin_headers).status_code == 204
    assert client.get(f"/api/v1/cases/{case_id}", headers=admin_headers).status_code == 404


def test_null_title_update_returns_422(
    client: TestClient, db_session: Session
) -> None:
    headers = _auth_headers(
        client, db_session, "nulltitle@example.com", UserRole.CLAIMS_PROCESSOR
    )
    create_resp = client.post(
        "/api/v1/cases",
        headers=headers,
        json={
            "title": "Valid Initial Title",
            "claim_type": "MOTOR_INSURANCE",
            "vehicle_registration_number": "DL01AB1234",
            "claimant_name": "Asha Verma",
            "accident_date": "2026-11-12",
        },
    )
    case_id = create_resp.json()["id"]

    # Explicitly sending title=null must fail validation with 422, not crash with 500
    resp_null = client.patch(
        f"/api/v1/cases/{case_id}",
        headers=headers,
        json={"title": None},
    )
    assert resp_null.status_code == 422

    # Partial update omitting title still succeeds
    resp_ok = client.patch(
        f"/api/v1/cases/{case_id}",
        headers=headers,
        json={"description": "Updated notes"},
    )
    assert resp_ok.status_code == 200
    assert resp_ok.json()["title"] == "Valid Initial Title"
    assert resp_ok.json()["description"] == "Updated notes"


def test_completed_transition_requires_reviewer_docs_and_human_review(
    client: TestClient, db_session: Session
) -> None:
    proc_headers = _auth_headers(
        client, db_session, "compproc@example.com", UserRole.CLAIMS_PROCESSOR
    )
    rev_headers = _auth_headers(
        client, db_session, "comprev@example.com", UserRole.SENIOR_REVIEWER
    )
    reviewer = user_repository.get_by_email(db_session, "comprev@example.com")
    assert reviewer is not None

    create_resp = client.post(
        "/api/v1/cases",
        headers=proc_headers,
        json={
            "title": "Review Guard Claim",
            "claim_type": "MOTOR_INSURANCE",
            "vehicle_registration_number": "MH12DE4567",
            "claimant_name": "Rohan Kulkarni",
            "accident_date": "2026-11-14",
        },
    )
    case_id = uuid.UUID(create_resp.json()["id"])

    # Move case to NEEDS_REVIEW and assign to senior reviewer in DB
    case = db_session.get(Case, case_id)
    assert case is not None
    case.status = CaseStatus.NEEDS_REVIEW
    case.assigned_to = reviewer.id
    db_session.commit()

    # 1. Claims processor cannot mark their own case COMPLETED
    proc_attempt = client.patch(
        f"/api/v1/cases/{case_id}/status",
        headers=proc_headers,
        json={"target_status": "COMPLETED"},
    )
    assert proc_attempt.status_code == 403

    # 2. Senior reviewer cannot mark COMPLETED without a completed document
    no_docs = client.patch(
        f"/api/v1/cases/{case_id}/status",
        headers=rev_headers,
        json={"target_status": "COMPLETED"},
    )
    assert no_docs.status_code == 400
    assert "document" in no_docs.json()["detail"].lower()

    # Add a COMPLETED document, still no human review
    doc = Document(
        case_id=case_id,
        uploaded_by=reviewer.id,
        original_filename="policy.pdf",
        storage_key=f"{case_id}/policy-{uuid.uuid4()}.pdf",
        mime_type="application/pdf",
        file_extension=".pdf",
        file_size_bytes=1234,
        sha256_hash="a" * 64,
        document_type=DocumentType.MOTOR_INSURANCE_POLICY,
        processing_status=DocumentProcessingStatus.COMPLETED,
    )
    db_session.add(doc)
    db_session.commit()

    no_review = client.patch(
        f"/api/v1/cases/{case_id}/status",
        headers=rev_headers,
        json={"target_status": "COMPLETED"},
    )
    assert no_review.status_code == 400
    assert "human review" in no_review.json()["detail"].lower()

    # Add a WorkflowRun + REVIEW_COMPLETED review
    wf_run = WorkflowRun(
        case_id=case_id,
        initiated_by=reviewer.id,
        status=WorkflowStatus.COMPLETED,
        workflow_version="1.0.0",
    )
    db_session.add(wf_run)
    db_session.flush()
    review = WorkflowReview(
        workflow_run_id=wf_run.id,
        reviewer_id=reviewer.id,
        review_status=HumanReviewOutcome.REVIEW_COMPLETED,
        review_notes="Verified all evidence.",
    )
    db_session.add(review)
    db_session.commit()

    ok_resp = client.patch(
        f"/api/v1/cases/{case_id}/status",
        headers=rev_headers,
        json={"target_status": "COMPLETED"},
    )
    assert ok_resp.status_code == 200
    assert ok_resp.json()["status"] == "COMPLETED"


def test_optimistic_locking_prevents_silent_overwrite(
    client: TestClient, db_session: Session
) -> None:
    headers = _auth_headers(
        client, db_session, "optlock@example.com", UserRole.CLAIMS_PROCESSOR
    )
    create_resp = client.post(
        "/api/v1/cases",
        headers=headers,
        json={
            "title": "Concurrent Edit Claim",
            "claim_type": "MOTOR_INSURANCE",
            "vehicle_registration_number": "DL02XY1111",
            "claimant_name": "Neha Singh",
            "accident_date": "2026-11-15",
        },
    )
    assert create_resp.status_code == 201
    case_id = create_resp.json()["id"]
    v1 = create_resp.json()["version"]
    assert v1 == 1

    # User A updates using version 1 -> succeeds and bumps version to 2
    first = client.patch(
        f"/api/v1/cases/{case_id}",
        headers=headers,
        json={"title": "Updated By User A", "version": v1},
    )
    assert first.status_code == 200
    assert first.json()["version"] == 2

    # User B tries to update with stale version 1 -> 409 Conflict
    stale = client.patch(
        f"/api/v1/cases/{case_id}",
        headers=headers,
        json={"title": "Stale Overwrite By User B", "version": v1},
    )
    assert stale.status_code == 409


def test_duplicate_case_submission_blocked_and_idempotency_key_reused(
    client: TestClient, db_session: Session
) -> None:
    headers = _auth_headers(
        client, db_session, "dupcase@example.com", UserRole.CLAIMS_PROCESSOR
    )
    payload = {
        "title": "Double Submit Claim",
        "claim_type": "MOTOR_INSURANCE",
        "vehicle_registration_number": "KA05MN2222",
        "claimant_name": "Vikram Rao",
        "accident_date": "2026-11-16",
    }

    # 1. Without Idempotency-Key: second identical submit within 60s -> 409
    r1 = client.post("/api/v1/cases", headers=headers, json=payload)
    assert r1.status_code == 201
    r2 = client.post("/api/v1/cases", headers=headers, json=payload)
    assert r2.status_code == 409

    # 2. With Idempotency-Key: repeated submit returns the same case without creating a duplicate
    idem_headers = {**headers, "Idempotency-Key": "req-case-abc-123"}
    payload2 = {**payload, "title": "Idempotent Claim"}
    i1 = client.post("/api/v1/cases", headers=idem_headers, json=payload2)
    i2 = client.post("/api/v1/cases", headers=idem_headers, json=payload2)
    assert i1.status_code == 201
    assert i2.status_code == 201
    assert i1.json()["id"] == i2.json()["id"]


def test_cursor_pagination_walks_all_cases_without_overlap(
    client: TestClient, db_session: Session
) -> None:
    headers = _auth_headers(
        client, db_session, "cursor@example.com", UserRole.CLAIMS_PROCESSOR
    )
    created_ids = []
    for idx in range(3):
        resp = client.post(
            "/api/v1/cases",
            headers=headers,
            json={
                "title": f"Cursor Claim {idx}",
                "claim_type": "MOTOR_INSURANCE",
                "vehicle_registration_number": f"DL0{idx}AA100{idx}",
                "claimant_name": f"Claimant {idx}",
                "accident_date": "2026-11-10",
            },
        )
        assert resp.status_code == 201
        created_ids.append(resp.json()["id"])

    p1 = client.get("/api/v1/cases?page_size=2", headers=headers)
    assert p1.status_code == 200
    d1 = p1.json()
    assert len(d1["items"]) == 2
    assert d1["has_more"] is True
    assert d1["next_cursor"]

    p2 = client.get(
        f"/api/v1/cases?page_size=2&cursor={d1['next_cursor']}",
        headers=headers,
    )
    assert p2.status_code == 200
    d2 = p2.json()
    assert len(d2["items"]) == 1
    assert d2["has_more"] is False
    assert d2["next_cursor"] is None

    seen = {item["id"] for item in d1["items"]} | {item["id"] for item in d2["items"]}
    assert seen == set(created_ids)

    # Malformed cursor returns 400
    bad = client.get("/api/v1/cases?cursor=not-valid-base64", headers=headers)
    assert bad.status_code == 400
