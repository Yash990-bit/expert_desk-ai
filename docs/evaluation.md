# ExpertDesk AI — Evaluation Plan

All evaluation metrics will be measured on a synthetic, non-PII motor insurance dataset created in `data/evaluation/` during Phase 8. No metrics will be fabricated or reported prior to running actual experiments.

## Phase 4 Synthetic Retrieval Evaluation (Observed)
Executed via [retrieval_eval.py](file:///Users/yashraghubanshi/Desktop/expert_desk-ai/ai_engine/evaluation/retrieval_eval.py) against live PostgreSQL (`5433`), Qdrant (`6333`), `BAAI/bge-small-en-v1.5`, and `cross-encoder/ms-marco-MiniLM-L-6-v2` on 4 synthetic motor insurance documents (`motor_policy.pdf`, `claim_form.pdf`, `repair_invoice.pdf`, `police_report.pdf`) and 7 queries:

| Mode | Hit@5 | Recall@5 | MRR | Precision@5 |
| :--- | :---: | :---: | :---: | :---: |
| `dense` | `1.000` | `1.000` | `0.905` | `0.250` |
| `bm25` | `1.000` | `1.000` | `1.000` | `0.762` |
| `hybrid` (RRF, k=60) | `1.000` | `1.000` | `1.000` | `0.250` |
| `hybrid+rerank` | `1.000` | `1.000` | `1.000` | `0.250` |

*Limitation:* This is a small 4-document synthetic corpus; it validates end-to-end retrieval mechanics and exact-ID recall (`MRR` improved from `0.905` dense-only to `1.000` with BM25/hybrid), not production-scale retrieval quality.

## Phase 5 Synthetic Verification Evaluation (Observed)
Executed via [verification_eval.py](file:///Users/yashraghubanshi/Desktop/expert_desk-ai/ai_engine/evaluation/verification_eval.py) across 10 synthetic motor-claim scenarios (consistent claim, policy/registration/date mismatches, out-of-period incident, missing policy/invoice, failed processing, conflicting amounts, multi-field conflicts): **10 / 10 scenarios matched expected rule and overall outcomes**.
1. **Field Extraction Accuracy:** Exact match & normalized match against ground-truth JSON per document type.
2. **Retrieval Quality:**
   - Precision@K (K=3, 5)
   - Recall@K (K=3, 5)
   - Mean Reciprocal Rank (MRR)
   - Baseline comparison: Dense-only Qdrant retrieval vs. Hybrid (Qdrant + BM25 + RRF + Reranker).
3. **Citation Accuracy:** Percentage of cited policy clauses that exist verbatim in the referenced document and page.
4. **Contradiction Detection:** Precision and Recall of cross-document mismatch detection.
5. **Unsupported Claim Rate:** Rate of recommendation statements lacking grounded evidence.
6. **Operational Metrics:** End-to-end processing latency and human correction rate.
