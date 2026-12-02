"""Document-specific Pydantic extraction schemas and provenance models."""

from datetime import date
from typing import Any

from pydantic import BaseModel


class FieldSourceProvenance(BaseModel):
    """Exact source reference for an extracted field."""

    document_id: str
    page_number: int | None = None
    text: str | None = None
    element_id: str | None = None
    bounding_box: list[float] | None = None


class ExtractedFieldWithProvenance(BaseModel):
    """Single extracted field with validation status and provenance."""

    field_name: str
    value: Any = None
    raw_value: str | None = None
    source: FieldSourceProvenance | None = None
    validation_status: str = "MISSING"  # VALID | INVALID_FORMAT | MISSING
    validation_error: str | None = None


class MotorInsurancePolicyExtraction(BaseModel):
    policy_number: str | None = None
    insurer_name: str | None = None
    policyholder_name: str | None = None
    vehicle_registration_number: str | None = None
    policy_start_date: date | None = None
    policy_end_date: date | None = None
    insured_declared_value: float | None = None
    coverage_type: str | None = None
    premium_amount: float | None = None


class ClaimFormExtraction(BaseModel):
    claim_number: str | None = None
    policy_number: str | None = None
    claimant_name: str | None = None
    vehicle_registration_number: str | None = None
    accident_date: date | None = None
    accident_location: str | None = None
    claim_description: str | None = None
    claimed_amount: float | None = None


class RepairEstimateExtraction(BaseModel):
    estimate_number: str | None = None
    workshop_name: str | None = None
    vehicle_registration_number: str | None = None
    estimate_date: date | None = None
    labour_cost: float | None = None
    parts_cost: float | None = None
    tax_amount: float | None = None
    total_estimated_cost: float | None = None


class RepairInvoiceExtraction(BaseModel):
    invoice_number: str | None = None
    workshop_name: str | None = None
    invoice_date: date | None = None
    vehicle_registration_number: str | None = None
    labour_cost: float | None = None
    parts_cost: float | None = None
    tax_amount: float | None = None
    total_invoice_amount: float | None = None


class PoliceReportExtraction(BaseModel):
    report_number: str | None = None
    police_station: str | None = None
    incident_date: date | None = None
    incident_location: str | None = None
    vehicle_registration_number: str | None = None
    involved_parties: str | None = None
