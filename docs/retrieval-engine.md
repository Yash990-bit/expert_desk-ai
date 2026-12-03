# ExpertDesk AI — Policy Retrieval Engine (Phase 4)

## 1. Architecture Overview
Phase 4 adds structure-aware chunking, local CPU embeddings, Qdrant vector indexing, BM25 lexical retrieval, Reciprocal Rank Fusion (RRF), and local cross-encoder reranking on top of Phase 3 extracted documents.

```text
Phase 3 Completed Document (PostgreSQL `documents` + `structured_content`)
  │
  ▼
Structure-Aware Chunking (`chunking_service.py`)
  │  Preserves headings, page_start/page_end, table headers+rows, source_element_ids
  ▼
Local Embedding (`BAAI/bge-small-en-v1.5`, 384-dim, CPU, normalized)
  │
  ├──► PostgreSQL `document_chunks` (authoritative chunk text & provenance)
  ├──► Qdrant `expert_desk_document_chunks` (384-dim Cosine vectors + case/doc payload)
  └──► BM25 Lexical Index (`bm25_service.py`, rebuildable from PostgreSQL)
         │
         ▼
Search (`POST /api/v1/cases/{case_id}/search` | `/documents/{id}/search`)
  │  Case/document authorization applied BEFORE retrieval
  ├──► Qdrant Dense Search (case_id filter at query time)
  ├──► BM25 Search (case_id filter before ranking, preserves POL-2026-9988, DL01AB1234)
  ▼
Reciprocal Rank Fusion (`rrf_k = 60`)
  ▼
Cross-Encoder Reranker (`cross-encoder/ms-marco-MiniLM-L-6-v2`, CPU)
  │  Falls back to RRF order if disabled or unavailable (never fabricates scores)
  ▼
Provenance-Preserving Citations
```

## 2. Models & Resource Requirements
- **Embedding Model:** `BAAI/bge-small-en-v1.5` (384 dimensions, ~133 MB weights, CPU execution).
- **Cross-Encoder Reranker:** `cross-encoder/ms-marco-MiniLM-L-6-v2` (~90 MB weights, CPU execution).
- **Initial Download:** Both models require internet access on first run to cache weights in `~/.cache/huggingface` (or set `EMBEDDING_MODEL_PATH` / `RERANKER_MODEL_PATH` to local directories for offline environments).

## 3. BM25 Persistence & Rebuild Strategy
- `BM25Service` maintains an in-memory `BM25Okapi` index synchronized with PostgreSQL `document_chunks`.
- On process restart (or when uninitialized), `BM25Service.search()` automatically rebuilds the index from all `INDEXED` chunks in PostgreSQL.
- **Tokenizer:** Preserves hyphenated and alphanumeric insurance identifiers (e.g., `POL-2026-9988`, `DL01AB1234`, `2026-12-31`) alongside split sub-tokens.

## 4. Consistency & Failure Handling
- PostgreSQL and Qdrant do not share distributed transactions.
- Indexing deletes stale Qdrant points before upserting deterministic UUIDv5 chunk IDs, making retries and reindexing idempotent.
- If Qdrant or embedding generation fails, `documents.indexing_status` is marked `FAILED` with `indexing_error` and returns `503 Service Unavailable`.

## 5. Known Limitations
- In-memory BM25 rebuilds from PostgreSQL on cold start, which scales linearly with total indexed chunks in single-node deployments.
- `qdrant-client==1.20.0` emits a minor-version compatibility warning against `qdrant/qdrant:v1.13.4` (`1.20` vs `1.13`).
- If an external `HTTP_PROXY` is set in the shell, ensure `NO_PROXY=localhost,127.0.0.1` so Qdrant traffic on port `6333` is not routed through the proxy.
