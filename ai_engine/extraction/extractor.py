"""Deterministic structured information extraction with source provenance."""

import re
from datetime import date, datetime
from typing import Any

from pydantic import BaseModel

from ai_engine.extraction.schemas import (
    ClaimFormExtraction,
    ExtractedFieldWithProvenance,
    FieldSourceProvenance,
    MotorInsurancePolicyExtraction,
    PoliceReportExtraction,
    RepairEstimateExtraction,
    RepairInvoiceExtraction,
)

SCHEMA_BY_TYPE: dict[str, type[BaseModel]] = {
    "MOTOR_INSURANCE_POLICY": MotorInsurancePolicyExtraction,
    "CLAIM_FORM": ClaimFormExtraction,
    "REPAIR_ESTIMATE": RepairEstimateExtraction,
    "REPAIR_INVOICE": RepairInvoiceExtraction,
    "POLICE_REPORT": PoliceReportExtraction,
}

# Field -> possible label patterns (case-insensitive)
FIELD_LABELS: dict[str, list[str]] = {
    "policy_number": ["policy number", "policy no", "policy #"],
    "insurer_name": ["insurer name", "insurer", "insurance company"],
    "policyholder_name": ["policyholder name", "policyholder", "insured name"],
    "vehicle_registration_number": [
        "vehicle registration number",
        "vehicle registration",
        "registration number",
        "reg no",
        "vehicle no",
    ],
    "policy_start_date": ["policy start date", "start date", "effective from"],
    "policy_end_date": ["policy end date", "expiry date", "end date", "valid until"],
    "insured_declared_value": ["insured declared value", "idv"],
    "coverage_type": ["coverage type", "policy type", "plan type"],
    "premium_amount": ["premium amount", "total premium", "premium"],
    "claim_number": ["claim number", "claim no", "claim #"],
    "claimant_name": ["claimant name", "claimant"],
    "accident_date": ["accident date", "date of accident", "loss date"],
    "accident_location": ["accident location", "place of accident", "location"],
    "claim_description": ["claim description", "accident description", "description"],
    "claimed_amount": ["claimed amount", "claim amount"],
    "estimate_number": ["estimate number", "estimate no", "estimate #"],
    "workshop_name": ["workshop name", "garage name", "repairer", "workshop"],
    "estimate_date": ["estimate date", "date of estimate"],
    "labour_cost": ["labour cost", "labor cost", "labour charges", "labor charges"],
    "parts_cost": ["parts cost", "spare parts", "parts charges"],
    "tax_amount": ["tax amount", "gst", "tax"],
    "total_estimated_cost": ["total estimated cost", "total estimate", "estimated total"],
    "invoice_number": ["invoice number", "invoice no", "invoice #"],
    "invoice_date": ["invoice date", "date of invoice"],
    "total_invoice_amount": ["total invoice amount", "total payable", "invoice total"],
    "report_number": ["report number", "fir number", "report no"],
    "police_station": ["police station", "station"],
    "incident_date": ["incident date", "date of incident"],
    "incident_location": ["incident location", "place of incident"],
    "involved_parties": ["involved parties", "parties involved"],
}

DATE_FIELDS = {
    "policy_start_date",
    "policy_end_date",
    "accident_date",
    "estimate_date",
    "invoice_date",
    "incident_date",
}

_ALL_STOP_LABELS = sorted(
    {
        *(lbl for lbls in FIELD_LABELS.values() for lbl in lbls),
        "document type",
        "claim reference",
        "incident description",
        "repair work",
        "customer name",
        "coverage",
        "compulsory deductible",
    },
    key=len,
    reverse=True,
)
_NEXT_LABEL_RE = re.compile(
    r"\s+(?:" + "|".join(re.escape(l) for l in _ALL_STOP_LABELS) + r")\b\s*[:\-–]",
    flags=re.IGNORECASE,
)


def _trim_at_next_label(value: str) -> str:
    """Stop a matched value before any subsequent 'Label:' on the same line."""
    line = value.splitlines()[0].strip()
    stop_match = _NEXT_LABEL_RE.search(line)
    if stop_match:
        return line[: stop_match.start()].strip()
    return line

AMOUNT_FIELDS = {
    "insured_declared_value",
    "premium_amount",
    "claimed_amount",
    "labour_cost",
    "parts_cost",
    "tax_amount",
    "total_estimated_cost",
    "total_invoice_amount",
}


def _parse_date(raw: str) -> tuple[date | None, str | None]:
    cleaned = _trim_at_next_label(raw)
    for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y", "%Y/%m/%d", "%d %b %Y", "%d %B %Y"):
        try:
            return datetime.strptime(cleaned, fmt).date(), None
        except ValueError:
            continue
    token_match = re.search(
        r"\b(\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{4}|\d{1,2}\s+[A-Za-z]{3,9}\s+\d{4})\b",
        cleaned,
    )
    if token_match:
        token = token_match.group(1)
        for fmt in ("%Y-%m-%d", "%d/%m/%Y", "%d-%m-%Y", "%Y/%m/%d", "%d %b %Y", "%d %B %Y"):
            try:
                return datetime.strptime(token, fmt).date(), None
            except ValueError:
                continue
    return None, f"Unable to parse date '{cleaned}'."


def _parse_amount(raw: str) -> tuple[float | None, str | None]:
    trimmed = _trim_at_next_label(raw)
    num_match = re.search(r"[-+]?\d[\d,]*(?:\.\d+)?", trimmed)
    if not num_match:
        return None, f"Unable to parse numeric amount '{trimmed}'."
    cleaned = num_match.group(0).replace(",", "")
    try:
        return round(float(cleaned), 2), None
    except ValueError:
        return None, f"Unable to parse numeric amount '{trimmed}'."


def _find_field_in_elements_and_tables(
    field_name: str,
    elements: list[dict[str, Any]],
    tables: list[dict[str, Any]],
    document_id: str,
) -> tuple[str | None, FieldSourceProvenance | None]:
    labels = FIELD_LABELS.get(field_name, [field_name.replace("_", " ")])

    # 1. Search Docling text elements for "Label: Value" or "Label - Value"
    for el in elements:
        text = (el.get("text") or "").strip()
        lower = text.lower()
        for label in labels:
            pattern = rf"\b{re.escape(label)}\b\s*[:\-–]\s*(.+)$"
            match = re.search(pattern, text, flags=re.IGNORECASE)
            if match:
                val = _trim_at_next_label(match.group(1))
                if val:
                    return val, FieldSourceProvenance(
                        document_id=document_id,
                        page_number=el.get("page_number"),
                        text=text[:300],
                        element_id=el.get("element_id"),
                        bounding_box=el.get("bounding_box"),
                    )
            if lower.startswith(label) and len(text) > len(label) + 1:
                remainder = _trim_at_next_label(text[len(label) :].lstrip(" :-–"))
                if remainder:
                    return remainder, FieldSourceProvenance(
                        document_id=document_id,
                        page_number=el.get("page_number"),
                        text=text[:300],
                        element_id=el.get("element_id"),
                        bounding_box=el.get("bounding_box"),
                    )

    # 2. Search Docling extracted tables (2-column key-value rows or header/row matches)
    for tbl in tables:
        headers = tbl.get("headers") or []
        rows = tbl.get("rows") or []

        # Key-value style table where column 0 is label and column 1 is value
        for row in rows:
            if len(row) >= 2:
                cell_label = row[0].strip().lower()
                cell_val = row[1].strip()
                if any(lbl in cell_label for lbl in labels) and cell_val:
                    return cell_val, FieldSourceProvenance(
                        document_id=document_id,
                        page_number=tbl.get("page_number"),
                        text=f"{row[0].strip()}: {cell_val}",
                        element_id=tbl.get("table_id"),
                        bounding_box=tbl.get("bounding_box"),
                    )

        # Header-column style table
        for col_idx, header in enumerate(headers):
            h_lower = header.strip().lower()
            if any(lbl in h_lower for lbl in labels) and rows:
                cell_val = rows[0][col_idx].strip() if col_idx < len(rows[0]) else ""
                if cell_val:
                    return cell_val, FieldSourceProvenance(
                        document_id=document_id,
                        page_number=tbl.get("page_number"),
                        text=f"{header.strip()}: {cell_val}",
                        element_id=tbl.get("table_id"),
                        bounding_box=tbl.get("bounding_box"),
                    )

    return None, None


def extract_structured_fields(
    document_id: str,
    document_type: str,
    structured_doc: dict[str, Any],
) -> dict[str, Any]:
    """Extract document-type-specific fields with Pydantic validation and provenance."""
    schema_cls = SCHEMA_BY_TYPE.get(document_type)
    elements = structured_doc.get("elements") or []
    tables = structured_doc.get("tables") or []

    if schema_cls is None:
        return {
            "schema_name": None,
            "fields": [],
            "validated_data": {},
            "validation_issues": [],
        }

    field_items: list[dict[str, Any]] = []
    validated_input: dict[str, Any] = {}
    validation_issues: list[dict[str, str]] = []

    for field_name in schema_cls.model_fields:
        raw_val, source = _find_field_in_elements_and_tables(
            field_name, elements, tables, document_id
        )

        if raw_val is None:
            field_items.append(
                ExtractedFieldWithProvenance(
                    field_name=field_name,
                    value=None,
                    raw_value=None,
                    source=None,
                    validation_status="MISSING",
                    validation_error=None,
                ).model_dump()
            )
            validated_input[field_name] = None
            continue

        if field_name in DATE_FIELDS:
            parsed_date, err = _parse_date(raw_val)
            if err:
                validation_issues.append({"field": field_name, "error": err})
                field_items.append(
                    ExtractedFieldWithProvenance(
                        field_name=field_name,
                        value=raw_val,
                        raw_value=raw_val,
                        source=source,
                        validation_status="INVALID_FORMAT",
                        validation_error=err,
                    ).model_dump()
                )
                validated_input[field_name] = None
            else:
                iso_val = parsed_date.isoformat() if parsed_date else None
                field_items.append(
                    ExtractedFieldWithProvenance(
                        field_name=field_name,
                        value=iso_val,
                        raw_value=raw_val,
                        source=source,
                        validation_status="VALID",
                    ).model_dump()
                )
                validated_input[field_name] = parsed_date
        elif field_name in AMOUNT_FIELDS:
            parsed_amt, err = _parse_amount(raw_val)
            if err:
                validation_issues.append({"field": field_name, "error": err})
                field_items.append(
                    ExtractedFieldWithProvenance(
                        field_name=field_name,
                        value=raw_val,
                        raw_value=raw_val,
                        source=source,
                        validation_status="INVALID_FORMAT",
                        validation_error=err,
                    ).model_dump()
                )
                validated_input[field_name] = None
            else:
                field_items.append(
                    ExtractedFieldWithProvenance(
                        field_name=field_name,
                        value=parsed_amt,
                        raw_value=raw_val,
                        source=source,
                        validation_status="VALID",
                    ).model_dump()
                )
                validated_input[field_name] = parsed_amt
        else:
            normalized = (
                raw_val.upper()
                if field_name == "vehicle_registration_number"
                else raw_val
            )
            field_items.append(
                ExtractedFieldWithProvenance(
                    field_name=field_name,
                    value=normalized,
                    raw_value=raw_val,
                    source=source,
                    validation_status="VALID",
                ).model_dump()
            )
            validated_input[field_name] = normalized

    validated_model = schema_cls(**validated_input)

    return {
        "schema_name": schema_cls.__name__,
        "fields": field_items,
        "validated_data": validated_model.model_dump(mode="json"),
        "validation_issues": validation_issues,
    }
