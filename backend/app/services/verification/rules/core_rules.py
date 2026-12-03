"""Core eight deterministic verification rules for motor insurance claims."""

from decimal import Decimal

from sqlalchemy.orm import Session

from app.models.document import DocumentProcessingStatus
from app.models.verification import RuleSeverity, VerificationRuleStatus
from app.services.verification.context import VerificationContext
from app.services.verification.normalizers import (
    normalize_amount,
    normalize_date,
    normalize_identifier,
    normalize_registration_number,
    normalize_text,
)
from app.services.verification.registry import (
    EvidenceItem,
    RuleEvaluationOutput,
    RuleRegistry,
    VerificationRule,
    evidence_from_field,
    evidence_from_retrieval,
)


class PolicyNumberConsistencyRule(VerificationRule):
    rule_id = "POLICY_NUMBER_CONSISTENCY"
    rule_name = "Policy Number Consistency"
    rule_version = "1.0.0"
    category = "Consistency"
    severity = RuleSeverity.HIGH
    description = "Verify that policy numbers match across policy and claim documents."
    required_fields = ("policy_number",)

    def evaluate(self, ctx: VerificationContext, db: Session) -> RuleEvaluationOutput:
        records = ctx.get_field_records("policy_number")
        evidence = [evidence_from_field(r) for r in records]
        normalized_map: dict[str, list[str]] = {}
        for r in records:
            norm = normalize_identifier(r.value or r.raw_value)
            if norm:
                normalized_map.setdefault(norm, []).append(r.original_filename)

        if len(normalized_map) == 0:
            return RuleEvaluationOutput(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                rule_version=self.rule_version,
                category=self.category,
                status=VerificationRuleStatus.INSUFFICIENT_EVIDENCE,
                severity=self.severity,
                explanation="No extracted policy number found in completed documents.",
                expected_condition="Policy number extracted and consistent across relevant documents.",
                observed_values={"policy_numbers": []},
                evidence=evidence,
            )

        if len(records) < 2:
            val = next(iter(normalized_map.keys()))
            return RuleEvaluationOutput(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                rule_version=self.rule_version,
                category=self.category,
                status=VerificationRuleStatus.INSUFFICIENT_EVIDENCE,
                severity=self.severity,
                explanation=(
                    f"Only one document ({records[0].original_filename}) contains a policy number ({val}); "
                    "at least two sources are needed for cross-document comparison."
                ),
                expected_condition="Policy number present in at least two documents and matching.",
                observed_values={"policy_numbers": list(normalized_map.keys())},
                evidence=evidence,
            )

        if len(normalized_map) > 1:
            return RuleEvaluationOutput(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                rule_version=self.rule_version,
                category=self.category,
                status=VerificationRuleStatus.NEEDS_REVIEW,
                severity=self.severity,
                explanation=f"Conflicting policy numbers found across documents: {list(normalized_map.keys())}.",
                expected_condition="All extracted policy numbers must match after normalization.",
                observed_values={"conflicts": normalized_map},
                evidence=evidence,
            )

        matched = next(iter(normalized_map.keys()))
        return RuleEvaluationOutput(
            rule_id=self.rule_id,
            rule_name=self.rule_name,
            rule_version=self.rule_version,
            category=self.category,
            status=VerificationRuleStatus.PASS,
            severity=self.severity,
            explanation=f"Policy number '{matched}' matches across {len(records)} documents.",
            expected_condition="All extracted policy numbers match.",
            observed_values={"matched_policy_number": matched, "source_count": len(records)},
            evidence=evidence,
        )


class PolicyCoverageValidityRule(VerificationRule):
    rule_id = "POLICY_COVERAGE_VALIDITY"
    rule_name = "Policy Coverage Period Validity"
    rule_version = "1.0.0"
    category = "Coverage"
    severity = RuleSeverity.CRITICAL
    description = "Verify that the incident date falls within the stated policy start and end dates."
    required_fields = ("policy_start_date", "policy_end_date", "accident_date")

    def evaluate(self, ctx: VerificationContext, db: Session) -> RuleEvaluationOutput:
        starts = ctx.get_field_records("policy_start_date", document_types={"MOTOR_INSURANCE_POLICY"})
        ends = ctx.get_field_records("policy_end_date", document_types={"MOTOR_INSURANCE_POLICY"})
        incidents = ctx.get_field_records(("accident_date", "incident_date"))

        evidence = [evidence_from_field(r) for r in (starts + ends + incidents)]

        # Optional Phase 4 retrieval for policy period context if indexed
        retrieval_hits = ctx.retrieve_supporting_evidence(
            db,
            query="policy start date policy end date coverage period",
            document_type="MOTOR_INSURANCE_POLICY",
            top_k=1,
        )
        evidence.extend(evidence_from_retrieval(h) for h in retrieval_hits)

        if not starts or not ends:
            return RuleEvaluationOutput(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                rule_version=self.rule_version,
                category=self.category,
                status=VerificationRuleStatus.INSUFFICIENT_EVIDENCE,
                severity=self.severity,
                explanation="Missing policy start date or policy end date from a completed policy document.",
                expected_condition="Valid policy_start_date, policy_end_date, and incident_date required.",
                observed_values={"has_start_date": bool(starts), "has_end_date": bool(ends)},
                evidence=evidence,
            )

        norm_starts = [normalize_date(r.value or r.raw_value) for r in starts]
        norm_ends = [normalize_date(r.value or r.raw_value) for r in ends]
        if any(not d.is_valid or d.normalized is None for d in norm_starts + norm_ends):
            return RuleEvaluationOutput(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                rule_version=self.rule_version,
                category=self.category,
                status=VerificationRuleStatus.INSUFFICIENT_EVIDENCE,
                severity=self.severity,
                explanation="Policy start or end date could not be unambiguously parsed.",
                expected_condition="Unambiguous valid policy start and end dates.",
                observed_values={},
                evidence=evidence,
            )

        unique_starts = {s.normalized for s in norm_starts if s.normalized is not None}
        unique_ends = {e.normalized for e in norm_ends if e.normalized is not None}
        if len(unique_starts) > 1 or len(unique_ends) > 1:
            return RuleEvaluationOutput(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                rule_version=self.rule_version,
                category=self.category,
                status=VerificationRuleStatus.NEEDS_REVIEW,
                severity=self.severity,
                explanation="Multiple policy documents contain conflicting coverage periods.",
                expected_condition="Consistent policy coverage period.",
                observed_values={
                    "start_dates": sorted(str(s) for s in unique_starts),
                    "end_dates": sorted(str(e) for e in unique_ends),
                },
                evidence=evidence,
            )

        start_dt = next(iter(unique_starts))
        end_dt = next(iter(unique_ends))

        if incidents:
            norm_inc = [normalize_date(r.value or r.raw_value) for r in incidents]
            if any(not d.is_valid or d.normalized is None for d in norm_inc):
                return RuleEvaluationOutput(
                    rule_id=self.rule_id,
                    rule_name=self.rule_name,
                    rule_version=self.rule_version,
                    category=self.category,
                    status=VerificationRuleStatus.INSUFFICIENT_EVIDENCE,
                    severity=self.severity,
                    explanation="Extracted incident date could not be parsed unambiguously.",
                    expected_condition="Valid incident date.",
                    observed_values={},
                    evidence=evidence,
                )
            inc_dates = {d.normalized for d in norm_inc if d.normalized is not None}
            if len(inc_dates) > 1:
                return RuleEvaluationOutput(
                    rule_id=self.rule_id,
                    rule_name=self.rule_name,
                    rule_version=self.rule_version,
                    category=self.category,
                    status=VerificationRuleStatus.NEEDS_REVIEW,
                    severity=self.severity,
                    explanation=f"Conflicting incident dates extracted: {[str(d) for d in sorted(inc_dates)]}.",
                    expected_condition="Consistent incident date within policy period.",
                    observed_values={"incident_dates": [str(d) for d in sorted(inc_dates)]},
                    evidence=evidence,
                )
            inc_dt = next(iter(inc_dates))
        else:
            # Fallback to case metadata accident_date with explicit CASE_METADATA evidence
            inc_dt = ctx.case_accident_date
            evidence.append(
                EvidenceItem(
                    source_type="CASE_METADATA",
                    field_name="accident_date",
                    observed_value=inc_dt.isoformat(),
                    quoted_text=f"Case {ctx.case_number} recorded accident_date: {inc_dt.isoformat()}",
                )
            )

        if inc_dt < start_dt or inc_dt > end_dt:
            return RuleEvaluationOutput(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                rule_version=self.rule_version,
                category=self.category,
                status=VerificationRuleStatus.FAIL,
                severity=self.severity,
                explanation=(
                    f"Incident date {inc_dt.isoformat()} is outside the stated policy period "
                    f"({start_dt.isoformat()} to {end_dt.isoformat()})."
                ),
                expected_condition=f"{start_dt.isoformat()} <= incident_date <= {end_dt.isoformat()}",
                observed_values={
                    "policy_start_date": start_dt.isoformat(),
                    "policy_end_date": end_dt.isoformat(),
                    "incident_date": inc_dt.isoformat(),
                },
                evidence=evidence,
            )

        return RuleEvaluationOutput(
            rule_id=self.rule_id,
            rule_name=self.rule_name,
            rule_version=self.rule_version,
            category=self.category,
            status=VerificationRuleStatus.PASS,
            severity=self.severity,
            explanation=(
                f"Incident date {inc_dt.isoformat()} falls within the policy coverage period "
                f"({start_dt.isoformat()} to {end_dt.isoformat()})."
            ),
            expected_condition=f"{start_dt.isoformat()} <= incident_date <= {end_dt.isoformat()}",
            observed_values={
                "policy_start_date": start_dt.isoformat(),
                "policy_end_date": end_dt.isoformat(),
                "incident_date": inc_dt.isoformat(),
            },
            evidence=evidence,
        )


class VehicleRegistrationConsistencyRule(VerificationRule):
    rule_id = "VEHICLE_REGISTRATION_CONSISTENCY"
    rule_name = "Vehicle Registration Consistency"
    rule_version = "1.0.0"
    category = "Consistency"
    severity = RuleSeverity.HIGH
    description = "Verify that vehicle registration numbers match across case and documents."
    required_fields = ("vehicle_registration_number",)

    def evaluate(self, ctx: VerificationContext, db: Session) -> RuleEvaluationOutput:
        records = ctx.get_field_records("vehicle_registration_number")
        evidence = [evidence_from_field(r) for r in records]

        if not records:
            return RuleEvaluationOutput(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                rule_version=self.rule_version,
                category=self.category,
                status=VerificationRuleStatus.INSUFFICIENT_EVIDENCE,
                severity=self.severity,
                explanation="No vehicle registration number extracted from completed documents.",
                expected_condition="Consistent vehicle registration number across documents.",
                observed_values={"registrations": []},
                evidence=evidence,
            )

        norm_map: dict[str, list[str]] = {}
        for r in records:
            norm = normalize_registration_number(r.value or r.raw_value)
            if norm:
                norm_map.setdefault(norm, []).append(r.original_filename)

        case_reg = normalize_registration_number(ctx.case_vehicle_registration)
        if case_reg:
            norm_map.setdefault(case_reg, []).append(f"Case:{ctx.case_number}")
            evidence.append(
                EvidenceItem(
                    source_type="CASE_METADATA",
                    field_name="vehicle_registration_number",
                    observed_value=ctx.case_vehicle_registration,
                    quoted_text=f"Case {ctx.case_number} vehicle_registration_number: {ctx.case_vehicle_registration}",
                )
            )

        if len(norm_map) > 1:
            return RuleEvaluationOutput(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                rule_version=self.rule_version,
                category=self.category,
                status=VerificationRuleStatus.NEEDS_REVIEW,
                severity=self.severity,
                explanation=f"Conflicting vehicle registration numbers found: {list(norm_map.keys())}.",
                expected_condition="All normalized vehicle registration numbers must match.",
                observed_values={"conflicts": norm_map},
                evidence=evidence,
            )

        matched = next(iter(norm_map.keys()))
        return RuleEvaluationOutput(
            rule_id=self.rule_id,
            rule_name=self.rule_name,
            rule_version=self.rule_version,
            category=self.category,
            status=VerificationRuleStatus.PASS,
            severity=self.severity,
            explanation=f"Vehicle registration '{matched}' is consistent across {len(records)} document(s) and case metadata.",
            expected_condition="Normalized vehicle registration numbers match.",
            observed_values={"matched_registration": matched, "document_sources": len(records)},
            evidence=evidence,
        )


class AccidentDateConsistencyRule(VerificationRule):
    rule_id = "ACCIDENT_DATE_CONSISTENCY"
    rule_name = "Accident Date Consistency"
    rule_version = "1.0.0"
    category = "Consistency"
    severity = RuleSeverity.HIGH
    description = "Verify that accident/incident dates match across claim and supporting documents."
    required_fields = ("accident_date", "incident_date")

    def evaluate(self, ctx: VerificationContext, db: Session) -> RuleEvaluationOutput:
        records = ctx.get_field_records(("accident_date", "incident_date"))
        evidence = [evidence_from_field(r) for r in records]

        if not records:
            return RuleEvaluationOutput(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                rule_version=self.rule_version,
                category=self.category,
                status=VerificationRuleStatus.INSUFFICIENT_EVIDENCE,
                severity=self.severity,
                explanation="No accident or incident date extracted from completed documents.",
                expected_condition="Consistent accident/incident dates across supporting documents.",
                observed_values={},
                evidence=evidence,
            )

        parsed_dates: set[str] = set()
        for r in records:
            nd = normalize_date(r.value or r.raw_value)
            if not nd.is_valid or nd.normalized is None:
                return RuleEvaluationOutput(
                    rule_id=self.rule_id,
                    rule_name=self.rule_name,
                    rule_version=self.rule_version,
                    category=self.category,
                    status=VerificationRuleStatus.INSUFFICIENT_EVIDENCE,
                    severity=self.severity,
                    explanation=f"Unparseable or ambiguous date in {r.original_filename}: {nd.error}",
                    expected_condition="Valid unambiguous accident dates.",
                    observed_values={},
                    evidence=evidence,
                )
            parsed_dates.add(nd.normalized.isoformat())

        case_dt = ctx.case_accident_date.isoformat()
        parsed_dates.add(case_dt)
        evidence.append(
            EvidenceItem(
                source_type="CASE_METADATA",
                field_name="accident_date",
                observed_value=case_dt,
                quoted_text=f"Case {ctx.case_number} accident_date: {case_dt}",
            )
        )

        if len(parsed_dates) > 1:
            return RuleEvaluationOutput(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                rule_version=self.rule_version,
                category=self.category,
                status=VerificationRuleStatus.NEEDS_REVIEW,
                severity=self.severity,
                explanation=f"Conflicting accident dates found: {sorted(parsed_dates)}.",
                expected_condition="All accident/incident dates must match.",
                observed_values={"dates": sorted(parsed_dates)},
                evidence=evidence,
            )

        matched = next(iter(parsed_dates))
        return RuleEvaluationOutput(
            rule_id=self.rule_id,
            rule_name=self.rule_name,
            rule_version=self.rule_version,
            category=self.category,
            status=VerificationRuleStatus.PASS,
            severity=self.severity,
            explanation=f"Accident date '{matched}' is consistent across {len(records)} document(s) and case metadata.",
            expected_condition="All accident dates match.",
            observed_values={"matched_accident_date": matched},
            evidence=evidence,
        )


class ClaimAmountVsRepairInvoiceRule(VerificationRule):
    rule_id = "CLAIM_AMOUNT_VS_REPAIR_INVOICE"
    rule_name = "Claimed Amount vs Repair Invoice/Estimate"
    rule_version = "1.0.0"
    category = "Financial"
    severity = RuleSeverity.HIGH
    description = "Compare claimed amount on the claim form against repair invoice or estimate total using Decimal."
    required_fields = ("claimed_amount", "total_invoice_amount", "total_estimated_cost")

    def evaluate(self, ctx: VerificationContext, db: Session) -> RuleEvaluationOutput:
        claims = ctx.get_field_records("claimed_amount", document_types={"CLAIM_FORM"})
        invoices = ctx.get_field_records("total_invoice_amount", document_types={"REPAIR_INVOICE"})
        estimates = ctx.get_field_records("total_estimated_cost", document_types={"REPAIR_ESTIMATE"})
        repair_docs = invoices or estimates

        evidence = [evidence_from_field(r) for r in (claims + repair_docs)]

        if not claims or not repair_docs:
            return RuleEvaluationOutput(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                rule_version=self.rule_version,
                category=self.category,
                status=VerificationRuleStatus.INSUFFICIENT_EVIDENCE,
                severity=self.severity,
                explanation="Missing claimed_amount or repair invoice/estimate total.",
                expected_condition="Both claimed_amount and repair total must be present for comparison.",
                observed_values={"has_claimed_amount": bool(claims), "has_repair_total": bool(repair_docs)},
                evidence=evidence,
            )

        claim_amt = normalize_amount(claims[0].value if claims[0].value is not None else claims[0].raw_value)
        repair_amt = normalize_amount(repair_docs[0].value if repair_docs[0].value is not None else repair_docs[0].raw_value)

        if not claim_amt.is_valid or claim_amt.amount is None or not repair_amt.is_valid or repair_amt.amount is None:
            return RuleEvaluationOutput(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                rule_version=self.rule_version,
                category=self.category,
                status=VerificationRuleStatus.INSUFFICIENT_EVIDENCE,
                severity=self.severity,
                explanation="Claimed amount or repair total could not be parsed as a valid Decimal.",
                expected_condition="Valid monetary amounts.",
                observed_values={},
                evidence=evidence,
            )

        if claim_amt.currency != repair_amt.currency:
            return RuleEvaluationOutput(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                rule_version=self.rule_version,
                category=self.category,
                status=VerificationRuleStatus.NEEDS_REVIEW,
                severity=self.severity,
                explanation=(
                    f"Currency mismatch or ambiguity between claimed amount ({claim_amt.currency or 'unspecified'}) "
                    f"and repair total ({repair_amt.currency or 'unspecified'})."
                ),
                expected_condition="Compatible currencies for monetary comparison.",
                observed_values={
                    "claimed_amount": str(claim_amt.amount),
                    "claimed_currency": claim_amt.currency,
                    "repair_total": str(repair_amt.amount),
                    "repair_currency": repair_amt.currency,
                },
                evidence=evidence,
            )

        diff: Decimal = claim_amt.amount - repair_amt.amount
        if diff != Decimal("0.00"):
            return RuleEvaluationOutput(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                rule_version=self.rule_version,
                category=self.category,
                status=VerificationRuleStatus.NEEDS_REVIEW,
                severity=self.severity,
                explanation=(
                    f"Claimed amount ({claim_amt.amount}) differs from repair total "
                    f"({repair_amt.amount}) by {diff}. Human review required."
                ),
                expected_condition="Claimed amount equals repair invoice/estimate total.",
                observed_values={
                    "claimed_amount": str(claim_amt.amount),
                    "repair_total": str(repair_amt.amount),
                    "difference": str(diff),
                },
                evidence=evidence,
            )

        return RuleEvaluationOutput(
            rule_id=self.rule_id,
            rule_name=self.rule_name,
            rule_version=self.rule_version,
            category=self.category,
            status=VerificationRuleStatus.PASS,
            severity=self.severity,
            explanation=f"Claimed amount ({claim_amt.amount}) matches repair total ({repair_amt.amount}).",
            expected_condition="Claimed amount equals repair total.",
            observed_values={"matched_amount": str(claim_amt.amount)},
            evidence=evidence,
        )


class RequiredDocumentCompletenessRule(VerificationRule):
    rule_id = "REQUIRED_DOCUMENT_COMPLETENESS"
    rule_name = "Required Document Completeness"
    rule_version = "1.0.0"
    category = "Completeness"
    severity = RuleSeverity.MEDIUM
    description = "Verify that core motor insurance claim document categories are present and parsed."

    def evaluate(self, ctx: VerificationContext, db: Session) -> RuleEvaluationOutput:
        completed = ctx.completed_documents
        if not completed:
            return RuleEvaluationOutput(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                rule_version=self.rule_version,
                category=self.category,
                status=VerificationRuleStatus.INSUFFICIENT_EVIDENCE,
                severity=self.severity,
                explanation="No completed documents exist for this case yet.",
                expected_condition="Completed documents for Policy, Claim Form, and Repair Invoice/Estimate.",
                observed_values={"present_categories": [], "missing_categories": ["MOTOR_INSURANCE_POLICY", "CLAIM_FORM", "REPAIR_INVOICE_OR_ESTIMATE"]},
                evidence=[],
            )

        present_types = {d.document_type for d in completed}
        evidence = [
            EvidenceItem(
                source_type="DOCUMENT_STATUS",
                document_id=d.document_id,
                original_filename=d.original_filename,
                document_type=d.document_type,
                observed_value=d.processing_status.value,
                quoted_text=f"Document '{d.original_filename}' classified as {d.document_type} ({d.processing_status.value}).",
            )
            for d in completed
        ]

        missing: list[str] = []
        if "MOTOR_INSURANCE_POLICY" not in present_types:
            missing.append("MOTOR_INSURANCE_POLICY")
        if "CLAIM_FORM" not in present_types:
            missing.append("CLAIM_FORM")
        if "REPAIR_INVOICE" not in present_types and "REPAIR_ESTIMATE" not in present_types:
            missing.append("REPAIR_INVOICE_OR_ESTIMATE")

        if missing:
            return RuleEvaluationOutput(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                rule_version=self.rule_version,
                category=self.category,
                status=VerificationRuleStatus.INSUFFICIENT_EVIDENCE,
                severity=self.severity,
                explanation=f"Missing required completed document categories: {', '.join(missing)}.",
                expected_condition="Completed Policy, Claim Form, and Repair Invoice/Estimate documents.",
                observed_values={
                    "present_categories": sorted(present_types),
                    "missing_categories": missing,
                },
                evidence=evidence,
            )

        return RuleEvaluationOutput(
            rule_id=self.rule_id,
            rule_name=self.rule_name,
            rule_version=self.rule_version,
            category=self.category,
            status=VerificationRuleStatus.PASS,
            severity=self.severity,
            explanation="All core required motor claim document categories are present and parsed.",
            expected_condition="Completed Policy, Claim Form, and Repair Invoice/Estimate documents.",
            observed_values={"present_categories": sorted(present_types), "missing_categories": []},
            evidence=evidence,
        )


class DocumentProcessingReadinessRule(VerificationRule):
    rule_id = "DOCUMENT_PROCESSING_READINESS"
    rule_name = "Document Processing Readiness"
    rule_version = "1.0.0"
    category = "Readiness"
    severity = RuleSeverity.MEDIUM
    description = "Ensure all uploaded case documents have completed Phase 3 extraction without failures."

    def evaluate(self, ctx: VerificationContext, db: Session) -> RuleEvaluationOutput:
        if not ctx.documents:
            return RuleEvaluationOutput(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                rule_version=self.rule_version,
                category=self.category,
                status=VerificationRuleStatus.INSUFFICIENT_EVIDENCE,
                severity=self.severity,
                explanation="No documents have been uploaded to this case.",
                expected_condition="At least one uploaded document with COMPLETED processing status.",
                observed_values={"total_documents": 0},
                evidence=[],
            )

        evidence = [
            EvidenceItem(
                source_type="DOCUMENT_STATUS",
                document_id=d.document_id,
                original_filename=d.original_filename,
                document_type=d.document_type,
                observed_value=d.processing_status.value,
                quoted_text=f"{d.original_filename}: processing_status={d.processing_status.value}",
            )
            for d in ctx.documents
        ]

        failed = [d.original_filename for d in ctx.documents if d.processing_status == DocumentProcessingStatus.FAILED]
        pending = [
            d.original_filename
            for d in ctx.documents
            if d.processing_status not in (DocumentProcessingStatus.COMPLETED, DocumentProcessingStatus.FAILED)
        ]

        if failed:
            return RuleEvaluationOutput(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                rule_version=self.rule_version,
                category=self.category,
                status=VerificationRuleStatus.NEEDS_REVIEW,
                severity=self.severity,
                explanation=f"Document processing failed for: {', '.join(failed)}. Retry processing before relying on results.",
                expected_condition="All uploaded documents in COMPLETED status.",
                observed_values={"failed_documents": failed, "pending_documents": pending},
                evidence=evidence,
            )

        if pending:
            return RuleEvaluationOutput(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                rule_version=self.rule_version,
                category=self.category,
                status=VerificationRuleStatus.INSUFFICIENT_EVIDENCE,
                severity=self.severity,
                explanation=f"Documents still awaiting/running Phase 3 processing: {', '.join(pending)}.",
                expected_condition="All uploaded documents in COMPLETED status.",
                observed_values={"pending_documents": pending},
                evidence=evidence,
            )

        return RuleEvaluationOutput(
            rule_id=self.rule_id,
            rule_name=self.rule_name,
            rule_version=self.rule_version,
            category=self.category,
            status=VerificationRuleStatus.PASS,
            severity=self.severity,
            explanation=f"All {len(ctx.documents)} uploaded document(s) completed Phase 3 extraction.",
            expected_condition="All uploaded documents in COMPLETED status.",
            observed_values={"total_documents": len(ctx.documents), "completed": len(ctx.documents)},
            evidence=evidence,
        )


class CrossDocumentInformationConsistencyRule(VerificationRule):
    rule_id = "CROSS_DOCUMENT_INFORMATION_CONSISTENCY"
    rule_name = "Cross-Document Information Consistency"
    rule_version = "1.0.0"
    category = "Consistency"
    severity = RuleSeverity.MEDIUM
    description = "Aggregate consistency check across shared fields including insured/claimant names."

    def evaluate(self, ctx: VerificationContext, db: Session) -> RuleEvaluationOutput:
        name_records = ctx.get_field_records(("policyholder_name", "claimant_name"))
        evidence = [evidence_from_field(r) for r in name_records]

        if len(name_records) < 2:
            return RuleEvaluationOutput(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                rule_version=self.rule_version,
                category=self.category,
                status=VerificationRuleStatus.INSUFFICIENT_EVIDENCE,
                severity=self.severity,
                explanation="Fewer than two extracted party name fields available for cross-document comparison.",
                expected_condition="Policyholder and claimant names extracted and matching.",
                observed_values={"name_sources": len(name_records)},
                evidence=evidence,
            )

        norm_names: dict[str, list[str]] = {}
        for r in name_records:
            nt = normalize_text(r.value or r.raw_value)
            if nt:
                norm_names.setdefault(nt, []).append(r.original_filename)

        if len(norm_names) > 1:
            return RuleEvaluationOutput(
                rule_id=self.rule_id,
                rule_name=self.rule_name,
                rule_version=self.rule_version,
                category=self.category,
                status=VerificationRuleStatus.NEEDS_REVIEW,
                severity=self.severity,
                explanation=f"Party names differ across documents: {list(norm_names.keys())}.",
                expected_condition="Normalized policyholder/claimant names match exactly.",
                observed_values={"name_conflicts": norm_names},
                evidence=evidence,
            )

        matched_name = next(iter(norm_names.keys()))
        return RuleEvaluationOutput(
            rule_id=self.rule_id,
            rule_name=self.rule_name,
            rule_version=self.rule_version,
            category=self.category,
            status=VerificationRuleStatus.PASS,
            severity=self.severity,
            explanation=f"Party name '{matched_name}' matches across {len(name_records)} document(s).",
            expected_condition="Normalized party names match.",
            observed_values={"matched_name": matched_name},
            evidence=evidence,
        )


def build_default_rule_registry() -> RuleRegistry:
    """Create and populate the default Phase 5 deterministic rule registry."""
    registry = RuleRegistry()
    for rule_cls in (
        PolicyNumberConsistencyRule,
        PolicyCoverageValidityRule,
        VehicleRegistrationConsistencyRule,
        AccidentDateConsistencyRule,
        ClaimAmountVsRepairInvoiceRule,
        RequiredDocumentCompletenessRule,
        DocumentProcessingReadinessRule,
        CrossDocumentInformationConsistencyRule,
    ):
        registry.register(rule_cls())
    return registry
