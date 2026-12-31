"""Pydantic schemas for insurance claim case management."""

import uuid
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.case import CaseStatus, ClaimType
from app.models.user import UserRole


class CaseUserSummary(BaseModel):
    """Minimal user info embedded in case responses."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str
    email: str
    role: UserRole


class CaseCreateRequest(BaseModel):
    """Request payload for creating a new claim case."""

    title: str = Field(..., min_length=3, max_length=255)
    description: str | None = Field(default=None, max_length=4000)
    claim_type: ClaimType = ClaimType.MOTOR_INSURANCE
    vehicle_registration_number: str = Field(..., min_length=2, max_length=32)
    claimant_name: str = Field(..., min_length=2, max_length=150)
    accident_date: date

    @field_validator("title", "claimant_name")
    @classmethod
    def strip_text(cls, value: str) -> str:
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned

    @field_validator("vehicle_registration_number")
    @classmethod
    def normalize_registration(cls, value: str) -> str:
        cleaned = value.strip().upper()
        if len(cleaned) < 2:
            raise ValueError("Vehicle registration number is too short.")
        return cleaned

    @field_validator("accident_date")
    @classmethod
    def validate_accident_date(cls, value: date) -> date:
        if value > date.today():
            raise ValueError("Accident date cannot be in the future.")
        return value


class CaseUpdateRequest(BaseModel):
    """Permitted fields for updating a case. Excludes id, case_number, created_by, created_at."""

    title: str | None = Field(default=None, min_length=3, max_length=255)
    description: str | None = Field(default=None, max_length=4000)
    vehicle_registration_number: str | None = Field(default=None, min_length=2, max_length=32)
    claimant_name: str | None = Field(default=None, min_length=2, max_length=150)
    accident_date: date | None = None
    assigned_to: uuid.UUID | None = None
    version: int | None = Field(default=None, ge=1)

    @field_validator("title", "claimant_name")
    @classmethod
    def strip_optional_text(cls, value: str | None) -> str:
        if value is None:
            raise ValueError("Field cannot be null.")
        cleaned = value.strip()
        if not cleaned:
            raise ValueError("Field cannot be blank.")
        return cleaned

    @field_validator("vehicle_registration_number")
    @classmethod
    def normalize_optional_registration(cls, value: str | None) -> str:
        if value is None:
            raise ValueError("Vehicle registration number cannot be null.")
        cleaned = value.strip().upper()
        if len(cleaned) < 2:
            raise ValueError("Vehicle registration number is too short.")
        return cleaned

    @field_validator("accident_date")
    @classmethod
    def validate_optional_accident_date(cls, value: date | None) -> date:
        if value is None:
            raise ValueError("Accident date cannot be null.")
        if value > date.today():
            raise ValueError("Accident date cannot be in the future.")
        return value


class CaseStatusTransitionRequest(BaseModel):
    """Request payload for transitioning a case to a valid next status."""

    target_status: CaseStatus


class CaseResponse(BaseModel):
    """Full case representation returned by the API."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    case_number: str
    title: str
    description: str | None
    claim_type: ClaimType
    vehicle_registration_number: str
    claimant_name: str
    accident_date: date
    status: CaseStatus
    version: int = 1
    created_by: uuid.UUID
    assigned_to: uuid.UUID | None
    creator: CaseUserSummary | None = None
    assignee: CaseUserSummary | None = None
    created_at: datetime
    updated_at: datetime


class CaseListResponse(BaseModel):
    """Paginated list of cases supporting both offset and keyset cursor pagination."""

    items: list[CaseResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
    next_cursor: str | None = None
    has_more: bool = False


class CaseDashboardSummary(BaseModel):
    """Aggregated case metrics for the authenticated user's accessible cases."""

    total_cases: int
    by_status: dict[str, int]
    recent_cases: list[CaseResponse]
