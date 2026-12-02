"""Authorization and RBAC tests."""

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.user import User, UserRole
from app.repositories import user_repository


def _create_user_and_login(
    client: TestClient,
    db_session: Session,
    *,
    email: str,
    role: UserRole,
    full_name: str = "Test User",
) -> tuple[User, dict[str, str]]:
    user = User(
        full_name=full_name,
        email=email,
        password_hash=hash_password("StrongPassword123"),
        role=role,
        is_active=True,
    )
    user = user_repository.create(db_session, user)
    resp = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "StrongPassword123"},
    )
    assert resp.status_code == 200
    token = resp.json()["access_token"]
    return user, {"Authorization": f"Bearer {token}"}


def test_claims_processor_cannot_access_admin_endpoints(
    client: TestClient, db_session: Session
) -> None:
    _, proc_headers = _create_user_and_login(
        client, db_session, email="proc@example.com", role=UserRole.CLAIMS_PROCESSOR
    )

    assert client.get("/api/v1/users", headers=proc_headers).status_code == 403
    assert (
        client.post(
            "/api/v1/users",
            headers=proc_headers,
            json={
                "full_name": "Attempted Admin",
                "email": "newadmin@example.com",
                "password": "StrongPassword123",
                "role": "ADMIN",
            },
        ).status_code
        == 403
    )


def test_admin_can_provision_senior_reviewer_and_admin(
    client: TestClient, db_session: Session
) -> None:
    _, admin_headers = _create_user_and_login(
        client, db_session, email="admin@example.com", role=UserRole.ADMIN
    )

    resp = client.post(
        "/api/v1/users",
        headers=admin_headers,
        json={
            "full_name": "Senior Reviewer One",
            "email": "reviewer1@example.com",
            "password": "StrongPassword123",
            "role": "SENIOR_REVIEWER",
        },
    )
    assert resp.status_code == 201
    assert resp.json()["role"] == "SENIOR_REVIEWER"


def test_user_isolation_and_role_based_case_access(
    client: TestClient, db_session: Session
) -> None:
    _, proc1_headers = _create_user_and_login(
        client, db_session, email="proc1@example.com", role=UserRole.CLAIMS_PROCESSOR
    )
    _, proc2_headers = _create_user_and_login(
        client, db_session, email="proc2@example.com", role=UserRole.CLAIMS_PROCESSOR
    )
    reviewer, reviewer_headers = _create_user_and_login(
        client, db_session, email="rev@example.com", role=UserRole.SENIOR_REVIEWER
    )
    _, admin_headers = _create_user_and_login(
        client, db_session, email="adm@example.com", role=UserRole.ADMIN
    )

    create_resp = client.post(
        "/api/v1/cases",
        headers=proc1_headers,
        json={
            "title": "Private Claim 1",
            "description": "Front bumper collision",
            "claim_type": "MOTOR_INSURANCE",
            "vehicle_registration_number": "DL01AB1234",
            "claimant_name": "Rohan Sharma",
            "accident_date": "2026-11-20",
        },
    )
    assert create_resp.status_code == 201
    case_id = create_resp.json()["id"]

    # Another claims processor cannot view or update proc1's private case
    assert client.get(f"/api/v1/cases/{case_id}", headers=proc2_headers).status_code == 404
    assert (
        client.patch(
            f"/api/v1/cases/{case_id}",
            headers=proc2_headers,
            json={"title": "Hijacked"},
        ).status_code
        == 404
    )

    # Unassigned senior reviewer cannot view CREATED case
    assert (
        client.get(f"/api/v1/cases/{case_id}", headers=reviewer_headers).status_code
        == 404
    )

    # Admin can view and assign the case to senior reviewer
    assert client.get(f"/api/v1/cases/{case_id}", headers=admin_headers).status_code == 200
    assign_resp = client.patch(
        f"/api/v1/cases/{case_id}",
        headers=admin_headers,
        json={"assigned_to": str(reviewer.id)},
    )
    assert assign_resp.status_code == 200
    assert assign_resp.json()["assigned_to"] == str(reviewer.id)

    # Assigned senior reviewer can now view and update the case
    assert (
        client.get(f"/api/v1/cases/{case_id}", headers=reviewer_headers).status_code
        == 200
    )
    assert (
        client.patch(
            f"/api/v1/cases/{case_id}",
            headers=reviewer_headers,
            json={"description": "Reviewed by senior reviewer"},
        ).status_code
        == 200
    )

    # Claims processor cannot assign cases
    assert (
        client.patch(
            f"/api/v1/cases/{case_id}",
            headers=proc1_headers,
            json={"assigned_to": str(reviewer.id)},
        ).status_code
        == 403
    )
