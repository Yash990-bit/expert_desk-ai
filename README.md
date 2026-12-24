---
title: ExpertDesk AI
emoji: 🛡️
colorFrom: green
colorTo: gray
sdk: gradio
app_file: app.py
pinned: false
---

# ExpertDesk AI

<img src="docs/assets/logo.png" alt="ExpertDesk AI Logo" width="64" />

**Agentic Motor Insurance Claims Processing & Decision-Support System**

ExpertDesk AI helps insurance claim-processing employees analyze claim documents, extract structured fields, verify cross-document consistency using deterministic Python logic, retrieve grounded policy clauses via hybrid search (Qdrant + BM25 + RRF), and prepare evidence-backed recommendations for human review.

> **Decision-Support Boundary:** ExpertDesk AI never independently approves or rejects claims, determines legal entitlement, or authorizes payments. Final decisions remain under human control.

## Current Status
- **Phase 0 (Project Planning):** Complete
- **Phase 1 (Project Foundation):** Complete
- **Phase 2 (Authentication, RBAC & Case Management):** Complete
- **Phase 3 (Document Intelligence):** Complete
- **Phase 4 (Policy Retrieval Engine):** Complete
- **Phase 5 (Verification & Rules Engine):** Complete
- **Phase 6 (LangGraph Agentic Workflow):** Complete
- **Phase 7 (Complete Frontend Integration):** Complete
- **Phase 8 (Evaluation, QA & Release Readiness):** Complete

## Live Deployment
- **Frontend:** [Vercel](https://expert-desk-ai.vercel.app/)
- **Backend:** [Hugging Face Spaces](https://whyash07-expert-desk-ai.hf.space)
- **Database:** Neon PostgreSQL
- **Vector Search:** Qdrant Cloud

## Tech Stack
- **Frontend:** React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query, Axios (`pnpm`)
- **Backend:** Python 3, FastAPI, Pydantic, SQLAlchemy, Alembic, PostgreSQL, Pytest
- **AI & Retrieval (Phases 3–6):** Ollama (`qwen2.5:3b-instruct`), Docling, Sentence Transformers, Qdrant, BM25, LangGraph
- **Infrastructure:** Docker, Docker Compose

## Quick Start (Phase 1)

### 1. Environment Configuration
```bash
cp .env.example .env
```

### 2. Infrastructure (PostgreSQL & Qdrant)
```bash
docker compose up -d postgres qdrant
```

### 3. Backend
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8001
```

### 4. Frontend
```bash
cd frontend
pnpm install
pnpm dev
```

## Documentation
- [Architecture](docs/architecture.md)
- [Database Design](docs/database.md)
- [API Contracts](docs/api.md)
- [Security Guidelines](docs/security.md)
- [Evaluation Plan](docs/evaluation.md)

## Acknowledgements
- [Equibles](https://equibles.com): stock market data API
