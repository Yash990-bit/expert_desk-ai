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

# 🚀 ExpertDesk AI

**An explainable, human-in-the-loop motor insurance claims processing and decision-support platform built for claims teams and senior reviewers.**

🔗 **[Live Demo](https://expert-desk-ai.vercel.app/)** | 📘 **[Backend API Docs](https://whyash07-expert-desk-ai.hf.space/docs)**

> **Decision-Support Boundary:** ExpertDesk AI never independently approves or rejects insurance claims. Final decisions always remain with authorized human reviewers.

---

## 🎯 The Problem & Solution

* **The Problem:** Motor insurance claims arrive as scattered multi-page PDFs—policy schedules, claim forms, repair estimates, garage invoices, and police reports. Adjusters spend hours manually cross-checking vehicle numbers, policy dates, and billed amounts across tabs while risking missed clauses or unverified numbers.
* **The Solution:** ExpertDesk AI brings all claim documents into one structured desk. It extracts fields with exact page provenance, searches policy clauses using hybrid retrieval, runs eight deterministic Python verification rules before any AI summary, and pauses for human reviewer sign-off with a printable audit report.

---

## ✨ Key Features

* **PDF Intelligence & Field Extraction:** Parses motor policies, claim forms, repair estimates, invoices, and police reports into validated schemas with page-level source provenance and CPU-resilient fallback parsing.
* **Hybrid Policy & Claim Search:** Combines Qdrant dense vector search (`BAAI/bge-small-en-v1.5`), PostgreSQL BM25 lexical matching, Reciprocal Rank Fusion (RRF), and Cross-Encoder reranking to locate exact clauses and page numbers.
* **8-Rule Deterministic Verification:** Automatically checks policy coverage dates, policy number consistency, vehicle registration match, accident dates, claimant identity, invoice-to-claim totals, duplicate guards, and required document completeness.
* **Human-in-the-Loop Workflows & Printable Reports:** Persists LangGraph review checkpoints in Neon PostgreSQL with Argon2id + JWT role-based access control (`Claims Processor`, `Senior Reviewer`, `Admin`), JSON export, and single-page print/PDF audit reports.

---

## 🛠️ Tech Stack

* **Frontend:** React, TypeScript, Vite, Tailwind CSS, GSAP (ScrollTrigger), TanStack Query, React Router, Axios (`pnpm`)
* **Backend:** Python 3, FastAPI, Pydantic, SQLAlchemy, Alembic, Pytest
* **AI & Retrieval:** Docling, `pypdfium2`, Sentence Transformers, Qdrant, BM25, LangGraph, Ollama (`qwen2.5:3b-instruct`)
* **Database & Deployment:** Neon PostgreSQL, Qdrant Cloud, Vercel (Frontend), Hugging Face Spaces (Backend)

---

## 💻 Run Locally

```bash
# 1. Clone the repository
git clone https://github.com/Yash990-bit/expert_desk-ai.git
cd expert_desk-ai

# 2. Configure environment variables
cp .env.example .env

# 3. Start PostgreSQL & Qdrant
docker compose up -d postgres qdrant

# 4. Run Backend (Terminal 1)
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload --port 8001

# 5. Run Frontend (Terminal 2)
cd frontend
pnpm install
pnpm dev
```

---

## 🔮 Future Scope

* **OCR for Scanned & Handwritten Documents:** Enable OCR pipelines for scanned garage receipts, handwritten police FIRs, and mobile-captured policy copies.
* **Vehicle Damage Photo Inspection:** Add multimodal vision checks to compare uploaded accident photos against repair estimate line items.
* **Multi-Line Insurance Expansion:** Extend verification schemas and rule packs beyond motor claims to health, property, and commercial insurance workflows.
* **Core Insurer & Webhook Integrations:** Connect directly with insurer policy administration systems, repair-network portals, and automated audit-log exports.

---

## 📚 Documentation

* [Architecture Overview](docs/architecture.md)
* [Database Design](docs/database.md)
* [API Contracts](docs/api.md)
* [Security Guidelines](docs/security.md)
* [Evaluation Plan](docs/evaluation.md)
