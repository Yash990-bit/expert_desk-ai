---
title: ExpertDesk AI
emoji: 🛡️
colorFrom: green
colorTo: gray
sdk: gradio
app_file: app.py
pinned: false
---

<p align="center">
  <img src="frontend/public/logo.svg" alt="ExpertDesk AI Logo" width="84" />
</p>

<h1 align="center">ExpertDesk AI</h1>

<p align="center">
  <strong>Explainable Motor Insurance Claims Processing &amp; Decision-Support Platform</strong>
</p>

<p align="center">
  <a href="https://expert-desk-ai.vercel.app/">Live App</a> •
  <a href="https://whyash07-expert-desk-ai.hf.space/docs">API Docs</a> •
  <a href="docs/architecture.md">Architecture</a> •
  <a href="docs/security.md">Security</a>
</p>

---

**ExpertDesk AI** helps motor insurance claims teams turn scattered PDF packets—policies, claim forms, repair estimates, invoices, and police reports—into structured fields, page-cited policy evidence, deterministic rule checks, and printable audit reports.

> **Human-in-the-Loop Boundary:** ExpertDesk AI is strictly a decision-support system. It never independently approves or rejects insurance claims, determines legal entitlement, or authorizes payments—final decisions always remain with authorized human reviewers.

---

## Key Capabilities

- **Document Intelligence (Docling):** Parses uploaded motor claim PDFs into structured Pydantic-validated fields with exact page provenance.
- **Hybrid Policy Search (Qdrant + BM25 + RRF + Reranker):** Combines semantic vector search (`BAAI/bge-small-en-v1.5`) with lexical BM25 matching and Cross-Encoder reranking to locate exact policy clauses and page numbers.
- **8-Rule Deterministic Verification:** Evaluates policy validity, vehicle registration, incident dates, claimant identity, invoice-to-claim totals, duplicate guards, and required documents before any AI narrative is generated.
- **Grounded Reports & Printable Audit View:** Generates structured verification reports backed by persisted evidence with JSON export and print-ready PDF output.
- **LangGraph Review Checkpoints & RBAC:** Pauses workflows in PostgreSQL for `Senior Reviewer` / `Admin` sign-off with Argon2id + JWT role-based access control (`CLAIMS_PROCESSOR`, `SENIOR_REVIEWER`, `ADMIN`).

---

## Live Deployment

| Component | Platform | Link |
| :--- | :--- | :--- |
| **Frontend** | Vercel | [expert-desk-ai.vercel.app](https://expert-desk-ai.vercel.app/) |
| **Backend API** | Hugging Face Spaces | [whyash07-expert-desk-ai.hf.space](https://whyash07-expert-desk-ai.hf.space) |
| **Database** | Neon PostgreSQL | Managed Serverless Postgres |
| **Vector Search** | Qdrant Cloud | Managed Vector Collection |

---

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, GSAP (ScrollTrigger), TanStack Query, React Router, Axios (`pnpm`)
- **Backend:** Python 3, FastAPI, Pydantic, SQLAlchemy, Alembic, PostgreSQL, Pytest
- **AI & Retrieval:** Docling, Qdrant, BM25, Sentence Transformers, LangGraph, Ollama (`qwen2.5:3b-instruct`)
- **Infrastructure:** Docker, Docker Compose

---

## Local Setup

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

---

## Documentation

- [Architecture Overview](docs/architecture.md)
- [Database Design](docs/database.md)
- [API Contracts](docs/api.md)
- [Security Guidelines](docs/security.md)
- [Evaluation Plan](docs/evaluation.md)
