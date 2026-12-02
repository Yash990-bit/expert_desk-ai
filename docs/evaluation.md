# ExpertDesk AI — Evaluation Plan

All evaluation metrics will be measured on a synthetic, non-PII motor insurance dataset created in `data/evaluation/` during Phase 8. No metrics will be fabricated or reported prior to running actual experiments.

## Planned Metrics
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
