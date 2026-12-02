"""Schemas for health-check endpoints."""

from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Response model for liveness check."""

    status: str
    service: str
    version: str
    environment: str


class ReadinessResponse(BaseModel):
    """Response model for readiness check."""

    status: str
    database: str
