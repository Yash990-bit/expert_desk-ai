"""Case management tests: CRUD, pagination, search, filters, status transitions, soft delete."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.user import User, UserRole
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
