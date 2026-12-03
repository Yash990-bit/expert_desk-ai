# Phase 8 Evaluation Report (eval-20261203T134501Z)

- **Dataset Version:** `v1.0.0` (`manifest_sha256`: `8b7c78a8b52b...`)
- **Git Commit:** `ce9c06b`
- **Timestamp:** `2026-12-03T13:45:14.734562+00:00`

## 1. Document Extraction
- Samples: 5 (39 fields)
- Exact Match Accuracy: `0.9487`
- Normalized Match Accuracy: `0.9487`
- Precision / Recall / F1: `0.9412` / `0.9412` / `0.9412`
- Provenance Accuracy: `1.0` (34 checked)

## 2. Hybrid Retrieval (v1 Benchmark)
| Mode | Recall@1 | Recall@3 | Recall@5 | Recall@10 | Precision@5 | MRR | nDCG@5 | Provenance |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `dense` | `0.8333` | `1.0` | `1.0` | `1.0` | `0.3056` | `0.9444` | `0.9659` | `1.0` |
| `bm25` | `0.7778` | `0.9444` | `0.9444` | `0.9444` | `0.6019` | `0.9444` | `0.916` | `1.0` |
| `hybrid` | `0.8889` | `1.0` | `1.0` | `1.0` | `0.3056` | `1.0` | `0.9911` | `1.0` |
| `hybrid+rerank` | `0.8889` | `1.0` | `1.0` | `1.0` | `0.3056` | `1.0` | `1.0` | `1.0` |

## 3. Deterministic Verification (8 Rules)
- Scenarios Evaluated: 15
- Overall Status Exact Agreement: `1.0`
- Repeat Determinism Passed: `True`

## 4. LLM Quality, Hallucination & Fallback
- Live Ollama Status: `UNAVAILABLE`
- Deterministic Fallback Verified: `True`
- Hallucination Cases Passed: `3/3`

## 5. LangGraph Workflows
- Scenarios Passed: `15/15`
- Resume Preserves `verification_run_id`: `True`
