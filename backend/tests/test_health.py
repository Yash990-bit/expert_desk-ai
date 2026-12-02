"""Tests for health-check endpoints."""

from fastapi.testclient import TestClient


def test_liveness_check(client: TestClient) -> None:
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["service"] == "ExpertDesk AI"
    assert data["version"] == "0.1.0"


def test_readiness_check_connected(client: TestClient) -> None:
    response = client.get("/api/v1/health/ready")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ready"
    assert data["database"] == "connected"
