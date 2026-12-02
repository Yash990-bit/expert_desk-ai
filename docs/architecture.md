# ExpertDesk AI — System Architecture

## 1. Overview & Business Boundary

**ExpertDesk AI** is an agentic document intelligence and decision-support system for **Motor Insurance Claims Processing**.

### Strict Business Boundary
ExpertDesk AI is a **decision-support system only**:
- It **NEVER** independently approves or rejects a claim, determines legal entitlement, or authorizes payment.
- It **ONLY** extracts structured fields, identifies missing information, detects cross-document inconsistencies, evaluates configurable business rules, retrieves grounded policy clauses, drafts recommendations, and routes cases for human review.
- Actual policy rules must come from supplied policy documents or explicitly configured rule definitions.

---

## 2. High-Level Architecture

```text
React + TypeScript Frontend (Vite, Tailwind CSS, TanStack Query, Axios)
       │
       ▼
FastAPI Backend (REST API, JWT Auth, RBAC, Pydantic Validation)
       │
       ▼
Application Services
       │
       ├──────────────────────────────────┐
       │                                  │
       ▼                                  ▼
Document Intelligence              Case Management
(Docling, Pydantic Schemas)        (PostgreSQL + SQLAlchemy + Alembic)
       │
       ▼
Retrieval Engine
       │
       ├──────────────────────┐
       │                      │
       ▼                      ▼
Qdrant Vector Search      BM25 Lexical Search
       │                      │
       └──────────┬───────────┘
                  │
                  ▼
      Reciprocal Rank Fusion (RRF)
      + Cross-Encoder Reranking
                  │
                  ▼
     Deterministic Verification Engine
     & Configurable Business Rules
                  │
                  ▼
       LangGraph Stateful Workflow
                  │
                  ▼
        Human-in-the-Loop Review
                  │
                  ▼
         Structured Case Report
```

---

## 3. Hardware & Local LLM Selection

- **Detected Host Memory:** 8 GB unified memory (Apple Silicon).
- **Selected Default LLM:** `qwen2.5:3b-instruct` (4-bit quantized, ~1.9 GB) via **Ollama** for local inference.
- **Fallback:** `qwen2.5:1.5b-instruct` if concurrent Docling + Qdrant + embedding models require tighter memory headroom.
- **Rationale:** 7B+ models consume 4.5–6+ GB alone, which causes memory pressure and swapping on an 8 GB host alongside PostgreSQL, Qdrant, and Docling. Deterministic Python logic handles all comparisons, date checks, and rule evaluations so LLM calls are reserved strictly for unstructured interpretation, recommendation drafting, and natural-language explanations.

---

## 4. Module Separation

| Layer | Directory | Responsibility |
| :--- | :--- | :--- |
| **Frontend** | `frontend/` | React + TypeScript SPA, routing, API client, case/document/review UI |
| **Backend API** | `backend/app/` | FastAPI routes, auth/RBAC, repositories, DB models, schemas, services |
| **AI Engine** | `ai_engine/` | Docling ingestion, Pydantic extraction, Qdrant+BM25 retrieval, deterministic verification, rules engine, LangGraph workflow, evaluation |
| **Data** | `data/` | Synthetic sample documents and evaluation datasets (no real PII) |
| **Docs** | `docs/` | Architecture, database, API contracts, security, evaluation |

---

## 5. Implementation Phases

- **Phase 0:** Project Planning & Documentation
- **Phase 1:** Project Foundation (Repo, FastAPI, React+Vite+Tailwind, PostgreSQL+Alembic, Docker Compose, Health Checks, Initial Tests)
- **Phase 2:** Authentication, RBAC & Case Management
- **Phase 3:** Document Intelligence (Uploads, Storage, Docling, Classification, Extraction)
- **Phase 4:** Policy Retrieval Engine (Chunking, Embeddings, Qdrant, BM25, RRF, Reranking)
- **Phase 5:** Deterministic Verification & Configurable Business Rules
- **Phase 6:** LangGraph Agentic Workflow
- **Phase 7:** Full Frontend Integration
- **Phase 8:** Evaluation, Security Audit & Release
