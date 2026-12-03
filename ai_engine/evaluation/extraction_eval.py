"""Phase 8 Document Extraction Evaluator using Phase 3 extract_structured_fields."""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parents[2]
BACKEND_DIR = ROOT_DIR / "backend"
for p in (str(ROOT_DIR), str(BACKEND_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

from ai_engine.evaluation.metrics import normalize_field_value  # noqa: E402
from ai_engine.extraction.extractor import extract_structured_fields  # noqa: E402


def run_extraction_evaluation(dataset_path: Path | None = None) -> dict[str, Any]:
    """Evaluate Phase 3 extraction accuracy, precision/recall/F1, and provenance."""
    path = dataset_path or (ROOT_DIR / "data" / "evaluation" / "v1" / "extraction_samples.json")
    payload = json.loads(path.read_text(encoding="utf-8"))
    samples = payload["samples"]

    total_fields = 0
    exact_matches = 0
    normalized_matches = 0

    tp_present = 0
    fp_present = 0
    fn_present = 0
    missing_correct = 0
    missing_expected = 0

    prov_total = 0
    prov_correct = 0

    per_field: dict[str, dict[str, int]] = {}
    failed_samples: list[dict[str, Any]] = []

    for sample in samples:
        sample_id = sample["sample_id"]
        doc_type = sample["document_type"]
        structured_doc = {
            "elements": sample.get("elements", []),
            "tables": sample.get("tables", []),
        }
        result = extract_structured_fields(
            document_id=sample_id,
            document_type=doc_type,
            structured_doc=structured_doc,
        )
        extracted_map = {item["field_name"]: item for item in result.get("fields", [])}

        for field_name, exp in sample["expected"].items():
            total_fields += 1
            pf = per_field.setdefault(field_name, {"total": 0, "exact": 0, "normalized": 0})
            pf["total"] += 1

            obs_item = extracted_map.get(field_name) or {}
            obs_val = obs_item.get("value")
            exp_val = exp.get("value")

            is_exact = obs_val == exp_val
            is_norm = normalize_field_value(obs_val) == normalize_field_value(exp_val)

            if is_exact:
                exact_matches += 1
                pf["exact"] += 1
            if is_norm:
                normalized_matches += 1
                pf["normalized"] += 1

            if exp_val is None:
                missing_expected += 1
                if obs_val is None:
                    missing_correct += 1
                else:
                    fp_present += 1
            else:
                if obs_val is not None and is_norm:
                    tp_present += 1
                elif obs_val is not None and not is_norm:
                    fp_present += 1
                    fn_present += 1
                else:
                    fn_present += 1

            if not is_norm:
                failed_samples.append(
                    {
                        "sample_id": sample_id,
                        "document_type": doc_type,
                        "field_name": field_name,
                        "expected": exp_val,
                        "observed": obs_val,
                    }
                )

            if exp.get("page") is not None:
                prov_total += 1
                obs_src = obs_item.get("source") or {}
                page_ok = obs_src.get("page_number") == exp.get("page")
                elem_exp = exp.get("element_id")
                elem_ok = True if elem_exp is None else (obs_src.get("element_id") == elem_exp)
                if page_ok and elem_ok:
                    prov_correct += 1

    precision = tp_present / (tp_present + fp_present) if (tp_present + fp_present) > 0 else 0.0
    recall = tp_present / (tp_present + fn_present) if (tp_present + fn_present) > 0 else 0.0
    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) > 0 else 0.0

    return {
        "dataset_version": payload["dataset_version"],
        "samples_evaluated": len(samples),
        "total_fields": total_fields,
        "exact_match_accuracy": round(exact_matches / total_fields, 4) if total_fields else 0.0,
        "normalized_match_accuracy": round(normalized_matches / total_fields, 4) if total_fields else 0.0,
        "precision": round(precision, 4),
        "recall": round(recall, 4),
        "f1": round(f1, 4),
        "missing_field_detection_accuracy": (
            round(missing_correct / missing_expected, 4) if missing_expected else 1.0
        ),
        "provenance_accuracy": round(prov_correct / prov_total, 4) if prov_total else 0.0,
        "provenance_checked": prov_total,
        "per_field": {
            k: {
                **v,
                "exact_accuracy": round(v["exact"] / v["total"], 4),
                "normalized_accuracy": round(v["normalized"] / v["total"], 4),
            }
            for k, v in sorted(per_field.items())
        },
        "failed_samples": failed_samples,
    }


if __name__ == "__main__":
    print(json.dumps(run_extraction_evaluation(), indent=2))
