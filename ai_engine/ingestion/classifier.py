"""Rule-based weighted document classifier with transparent evidence."""

from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class ClassificationRule:
    """Weighted keyword rule for a document category."""

    keyword: str
    weight: float


CATEGORY_RULES: dict[str, list[ClassificationRule]] = {
    "MOTOR_INSURANCE_POLICY": [
        ClassificationRule("motor insurance policy", 3.5),
        ClassificationRule("policy schedule", 2.5),
        ClassificationRule("policy number", 2.0),
        ClassificationRule("insured declared value", 2.5),
        ClassificationRule("policy start date", 1.5),
        ClassificationRule("policy end date", 1.5),
        ClassificationRule("policyholder", 1.5),
        ClassificationRule("comprehensive coverage", 1.5),
    ],
    "CLAIM_FORM": [
        ClassificationRule("claim form", 3.5),
        ClassificationRule("motor claim form", 4.0),
        ClassificationRule("claimant name", 2.0),
        ClassificationRule("claim number", 2.0),
        ClassificationRule("claimed amount", 2.0),
        ClassificationRule("accident description", 1.5),
    ],
    "REPAIR_ESTIMATE": [
        ClassificationRule("repair estimate", 4.0),
        ClassificationRule("estimate number", 2.5),
        ClassificationRule("estimated cost", 2.5),
        ClassificationRule("total estimated", 2.5),
        ClassificationRule("labour cost", 1.5),
        ClassificationRule("parts cost", 1.5),
    ],
    "REPAIR_INVOICE": [
        ClassificationRule("repair invoice", 4.0),
        ClassificationRule("tax invoice", 3.0),
        ClassificationRule("invoice number", 2.5),
        ClassificationRule("invoice date", 2.0),
        ClassificationRule("total invoice amount", 2.5),
        ClassificationRule("amount payable", 1.5),
    ],
    "POLICE_REPORT": [
        ClassificationRule("police report", 4.0),
        ClassificationRule("first information report", 3.5),
        ClassificationRule("police station", 2.5),
        ClassificationRule("report number", 2.0),
        ClassificationRule("investigating officer", 2.0),
        ClassificationRule("involved parties", 1.5),
    ],
    "VEHICLE_REGISTRATION_CERTIFICATE": [
        ClassificationRule("registration certificate", 4.0),
        ClassificationRule("certificate of registration", 4.0),
        ClassificationRule("chassis number", 2.5),
        ClassificationRule("engine number", 2.5),
        ClassificationRule("registering authority", 2.0),
    ],
    "IDENTITY_DOCUMENT": [
        ClassificationRule("driving licence", 3.5),
        ClassificationRule("driver license", 3.5),
        ClassificationRule("identity document", 3.5),
        ClassificationRule("passport", 2.5),
        ClassificationRule("date of birth", 1.5),
    ],
    "ACCIDENT_REPORT": [
        ClassificationRule("accident report", 4.0),
        ClassificationRule("surveyor report", 3.0),
        ClassificationRule("spot inspection", 2.5),
        ClassificationRule("incident summary", 1.5),
    ],
}

MIN_SCORE_THRESHOLD = 2.0
AMBIGUITY_MARGIN = 1.0


def classify_document(structured_doc: dict[str, Any]) -> dict[str, Any]:
    """Classify a parsed Docling document using weighted keyword evidence."""
    elements = structured_doc.get("elements") or []
    full_text = (structured_doc.get("extracted_text") or "").lower()

    if not elements and not full_text.strip():
        return {
            "document_type": "UNKNOWN",
            "confidence": 0.0,
            "evidence": [],
            "method": "weighted_keyword_rules",
        }

    scores: dict[str, float] = {}
    evidence_by_cat: dict[str, list[dict[str, Any]]] = {}

    for category, rules in CATEGORY_RULES.items():
        cat_score = 0.0
        cat_evidence: list[dict[str, Any]] = []
        matched_keywords: set[str] = set()

        for el in elements:
            el_text = (el.get("text") or "").strip()
            el_lower = el_text.lower()
            is_heading = "header" in (el.get("element_type") or "").lower() or "title" in (
                el.get("element_type") or ""
            ).lower()
            heading_boost = 1.25 if is_heading else 1.0

            for rule in rules:
                if rule.keyword in matched_keywords:
                    continue
                if rule.keyword in el_lower:
                    matched_keywords.add(rule.keyword)
                    cat_score += rule.weight * heading_boost
                    cat_evidence.append(
                        {
                            "text": el_text[:200],
                            "page_number": el.get("page_number"),
                            "matched_keyword": rule.keyword,
                        }
                    )

        # Fallback scan on full markdown text (e.g., table cells not in elements)
        for rule in rules:
            if rule.keyword not in matched_keywords and rule.keyword in full_text:
                matched_keywords.add(rule.keyword)
                cat_score += rule.weight
                cat_evidence.append(
                    {
                        "text": rule.keyword,
                        "page_number": None,
                        "matched_keyword": rule.keyword,
                    }
                )

        if cat_score > 0:
            scores[category] = round(cat_score, 3)
            evidence_by_cat[category] = cat_evidence

    if not scores:
        return {
            "document_type": "UNKNOWN",
            "confidence": 0.0,
            "evidence": [],
            "method": "weighted_keyword_rules",
        }

    ranked = sorted(scores.items(), key=lambda kv: kv[1], reverse=True)
    top_cat, top_score = ranked[0]
    second_score = ranked[1][1] if len(ranked) > 1 else 0.0

    if top_score < MIN_SCORE_THRESHOLD:
        return {
            "document_type": "UNKNOWN",
            "confidence": round(min(0.4, top_score / 5.0), 2),
            "evidence": evidence_by_cat.get(top_cat, [])[:3],
            "method": "weighted_keyword_rules",
        }

    if second_score > 0 and (top_score - second_score) < AMBIGUITY_MARGIN:
        return {
            "document_type": "OTHER",
            "confidence": round(min(0.55, (top_score - second_score + 1.0) / 4.0), 2),
            "evidence": evidence_by_cat.get(top_cat, [])[:3],
            "method": "weighted_keyword_rules",
            "ambiguity_note": f"Close scores between {top_cat} ({top_score}) and {ranked[1][0]} ({second_score}).",
        }

    # Normalize confidence transparently based on score relative to 10.0, capped at 0.95
    confidence = round(min(0.95, 0.45 + (top_score / 12.0)), 2)

    return {
        "document_type": top_cat,
        "confidence": confidence,
        "evidence": evidence_by_cat.get(top_cat, []),
        "method": "weighted_keyword_rules",
    }
