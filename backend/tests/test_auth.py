"""Authentication tests: registration, login, password hashing, JWT, and /me."""

from datetime import timedelta

from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import create_access_token, hash_password, verify_password
from app.models.user import User, UserRole
from app.repositories import user_repository


def test_register_success_assigns_claims_processor_and_hashes_password(
    client: TestClient, db_session: Session
) -> None:
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Test Employee",
            "email": "  Employee@Example.COM ",
            "password": "StrongPassword123",
        },
    )
    assert resp.status_code == 201
    data = resp.json()
    assert data["email"] == "employee@example.com"
    assert data["role"] == "CLAIMS_PROCESSOR"
    assert data["is_active"] is True
    assert "password_hash" not in data
    assert "password" not in data

    user = user_repository.get_by_email(db_session, "employee@example.com")
    assert user is not None
    assert user.password_hash != "StrongPassword123"
    assert verify_password("StrongPassword123", user.password_hash)


def test_register_ignores_privileged_role_injection(client: TestClient) -> None:
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Sneaky User",
            "email": "sneaky@example.com",
            "password": "StrongPassword123",
            "role": "ADMIN",
        },
    )
    assert resp.status_code == 201
    assert resp.json()["role"] == "CLAIMS_PROCESSOR"


def test_register_duplicate_email_rejected(client: TestClient) -> None:
    payload = {
        "full_name": "First User",
        "email": "dup@example.com",
        "password": "StrongPassword123",
    }
    assert client.post("/api/v1/auth/register", json=payload).status_code == 201
    resp = client.post("/api/v1/auth/register", json=payload)
    assert resp.status_code == 409


def test_register_invalid_email_rejected(client: TestClient) -> None:
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Bad Email",
            "email": "not-an-email",
            "password": "StrongPassword123",
        },
    )
    assert resp.status_code == 422


def test_register_weak_password_rejected(client: TestClient) -> None:
    resp = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Weak Pass",
            "email": "weak@example.com",
            "password": "weak",
        },
    )
    assert resp.status_code == 422


def test_login_success_and_me_endpoint(client: TestClient) -> None:
    client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Alice Processor",
            "email": "alice@example.com",
            "password": "StrongPassword123",
        },
    )
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "ALICE@example.com", "password": "StrongPassword123"},
    )
    assert login_resp.status_code == 200
    body = login_resp.json()
    assert body["token_type"] == "bearer"
    assert body["access_token"]
    assert "password_hash" not in body["user"]

    me_resp = client.get(
        "/api/v1/auth/me",
        headers={"Authorization": f"Bearer {body['access_token']}"},
    )
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == "alice@example.com"
    assert "password_hash" not in me_resp.json()


def test_login_incorrect_password_and_unknown_email_rejected(
    client: TestClient,
) -> None:
    client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Bob",
            "email": "bob@example.com",
            "password": "StrongPassword123",
        },
    )
    wrong_pw = client.post(
        "/api/v1/auth/login",
        json={"email": "bob@example.com", "password": "WrongPassword123"},
    )
    assert wrong_pw.status_code == 401

    unknown = client.post(
        "/api/v1/auth/login",
        json={"email": "nobody@example.com", "password": "StrongPassword123"},
    )
    assert unknown.status_code == 401


def test_login_inactive_account_rejected(
    client: TestClient, db_session: Session
) -> None:
    inactive_user = User(
        full_name="Inactive User",
        email="inactive@example.com",
        password_hash=hash_password("StrongPassword123"),
        role=UserRole.CLAIMS_PROCESSOR,
        is_active=False,
    )
    user_repository.create(db_session, inactive_user)

    resp = client.post(
        "/api/v1/auth/login",
        json={"email": "inactive@example.com", "password": "StrongPassword123"},
    )
    assert resp.status_code == 403


def test_missing_invalid_and_expired_tokens_rejected(
    client: TestClient, db_session: Session
) -> None:
    assert client.get("/api/v1/auth/me").status_code == 401
    assert (
        client.get(
            "/api/v1/auth/me",
            headers={"Authorization": "Bearer not.a.valid.jwt"},
        ).status_code
        == 401
    )

    user = User(
        full_name="Token Test",
        email="tokentest@example.com",
        password_hash=hash_password("StrongPassword123"),
        role=UserRole.CLAIMS_PROCESSOR,
        is_active=True,
    )
    user = user_repository.create(db_session, user)
    expired_token, _ = create_access_token(
        subject=str(user.id),
        role=user.role.value,
        expires_delta=timedelta(minutes=-5),
    )
    assert (
        client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {expired_token}"},
        ).status_code
        == 401
    )


def test_login_rate_limiting_blocks_after_repeated_failures(
    client: TestClient,
) -> None:
    client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Rate Limit User",
            "email": "ratelimit@example.com",
            "password": "StrongPassword123",
        },
    )

    for _ in range(5):
        resp = client.post(
            "/api/v1/auth/login",
            json={"email": "ratelimit@example.com", "password": "WrongPassword123"},
        )
        assert resp.status_code == 401

    # 6th attempt must be blocked with 429 even with valid password
    blocked = client.post(
        "/api/v1/auth/login",
        json={"email": "ratelimit@example.com", "password": "StrongPassword123"},
    )
    assert blocked.status_code == 429
    assert "Retry-After" in blocked.headers


def test_logout_revokes_token_immediately(client: TestClient) -> None:
    client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Logout User",
            "email": "logout@example.com",
            "password": "StrongPassword123",
        },
    )
    login_resp = client.post(
        "/api/v1/auth/login",
        json={"email": "logout@example.com", "password": "StrongPassword123"},
    )
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Token works before logout
    assert client.get("/api/v1/auth/me", headers=headers).status_code == 200

    # Logout revokes the token server-side
    logout_resp = client.post("/api/v1/auth/logout", headers=headers)
    assert logout_resp.status_code == 200

    # Old token is immediately rejected
    after_logout = client.get("/api/v1/auth/me", headers=headers)
    assert after_logout.status_code == 401


def test_demo_login_creates_and_authenticates_demo_roles(
    client: TestClient,
) -> None:
    proc_resp = client.post(
        "/api/v1/auth/demo",
        json={"role": "CLAIMS_PROCESSOR"},
    )
    assert proc_resp.status_code == 200
    assert proc_resp.json()["user"]["role"] == "CLAIMS_PROCESSOR"
    assert proc_resp.json()["access_token"]

    rev_resp = client.post(
        "/api/v1/auth/demo",
        json={"role": "SENIOR_REVIEWER"},
    )
    assert rev_resp.status_code == 200
    assert rev_resp.json()["user"]["role"] == "SENIOR_REVIEWER"
    assert rev_resp.json()["access_token"]
