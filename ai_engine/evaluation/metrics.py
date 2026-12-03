"""Pure, deterministic evaluation metrics for extraction, retrieval, and classification."""

from __future__ import annotations

import math
from collections import defaultdict
from typing import Any


def compute_multiclass_metrics(
    y_true: list[str],
    y_pred: list[str],
    labels: list[str] | None = None,
) -> dict[str, Any]:
    """Compute multi-class confusion matrix and per-class precision, recall, F1, FPR, FNR."""
    all_labels = labels or sorted(set(y_true) | set(y_pred))
    matrix: dict[str, dict[str, int]] = {
        t: {p: 0 for p in all_labels} for t in all_labels
    }
    correct = 0
    for t, p in zip(y_true, y_pred):
        if t not in matrix:
            matrix[t] = {lbl: 0 for lbl in all_labels}
        if p not in matrix[t]:
            matrix[t][p] = 0
        matrix[t][p] += 1
        if t == p:
            correct += 1

    total = len(y_true)
    per_class: dict[str, dict[str, Any]] = {}
    for lbl in all_labels:
        tp = matrix[lbl][lbl]
        fp = sum(matrix[other][lbl] for other in all_labels if other != lbl)
        fn = sum(matrix[lbl][other] for other in all_labels if other != lbl)
        tn = total - tp - fp - fn
        prec = tp / (tp + fp) if (tp + fp) > 0 else 0.0
        rec = tp / (tp + fn) if (tp + fn) > 0 else 0.0
        f1 = (2 * prec * rec / (prec + rec)) if (prec + rec) > 0 else 0.0
        fpr = fp / (fp + tn) if (fp + tn) > 0 else 0.0
        fnr = fn / (fn + tp) if (fn + tp) > 0 else 0.0
        per_class[lbl] = {
            "support": tp + fn,
            "tp": tp,
            "fp": fp,
            "fn": fn,
            "precision": round(prec, 4),
            "recall": round(rec, 4),
            "f1": round(f1, 4),
            "fpr": round(fpr, 4),
            "fnr": round(fnr, 4),
        }

    return {
        "total": total,
        "correct": correct,
        "exact_agreement": round(correct / total, 4) if total > 0 else 0.0,
        "confusion_matrix": matrix,
        "per_class": per_class,
    }


def recall_at_k(retrieved_docs: list[str], expected_docs: set[str], k: int) -> float:
    """Proportion of expected relevant documents found in top-K unique retrieved docs."""
    if not expected_docs:
        return 1.0 if not retrieved_docs[:k] else 0.0
    top_k = set(retrieved_docs[:k])
    return len(top_k & expected_docs) / len(expected_docs)


def precision_at_k(retrieved_docs: list[str], expected_docs: set[str], k: int) -> float:
    """Proportion of top-K retrieved items belonging to expected relevant documents."""
    slice_k = retrieved_docs[:k]
    if not slice_k:
        return 1.0 if not expected_docs else 0.0
    hits = sum(1 for d in slice_k if d in expected_docs)
    return hits / len(slice_k)


def reciprocal_rank(retrieved_docs: list[str], expected_docs: set[str]) -> float:
    """Reciprocal rank of first relevant document."""
    if not expected_docs:
        return 1.0 if not retrieved_docs else 0.0
    for idx, doc in enumerate(retrieved_docs, start=1):
        if doc in expected_docs:
            return 1.0 / idx
    return 0.0


def ndcg_at_k(retrieved_docs: list[str], expected_docs: set[str], k: int) -> float:
    """Binary-relevance nDCG@K."""
    if not expected_docs:
        return 1.0 if not retrieved_docs[:k] else 0.0
    dcg = 0.0
    for idx, doc in enumerate(retrieved_docs[:k], start=1):
        rel = 1.0 if doc in expected_docs else 0.0
        if rel > 0:
            dcg += rel / math.log2(idx + 1)
    ideal_hits = min(len(expected_docs), k)
    idcg = sum(1.0 / math.log2(idx + 1) for idx in range(1, ideal_hits + 1))
    return (dcg / idcg) if idcg > 0 else 0.0


def normalize_field_value(value: Any) -> str:
    """Normalize value for normalized-match comparison without erasing semantic differences."""
    if value is None:
        return ""
    if isinstance(value, float):
        if value.is_integer():
            return str(int(value))
        return f"{value:.2f}"
    text = str(value).strip().lower()
    return " ".join(text.split())
