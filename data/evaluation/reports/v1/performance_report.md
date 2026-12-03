# Phase 8 Performance & Controlled Concurrency Report (`performance_report.md`)

**Environment:** Local macOS, single `uvicorn` worker (`127.0.0.1:8001`), PostgreSQL 16 (`5433`), Qdrant (`6333`), measured via [perf_bench.py](../../../../ai_engine/evaluation/perf_bench.py) (`data/evaluation/reports/v1/performance_metrics.json`).

## 1. Sequential API Latencies

| Endpoint | Requests | Avg (ms) | Median (ms) | p95 (ms) | Max (ms) | Errors |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `GET /health` | 10 | 1.23 | 1.18 | 1.39 | 1.95 | 0 |
| `POST /api/v1/auth/login` | 5 | 168.83 | 158.28 | 212.51 | 282.39 | 0 |
| `GET /api/v1/cases/dashboard` | 10 | 32.87 | 20.81 | 31.81 | 136.42 | 0 |
| `GET /api/v1/cases` | 10 | 13.90 | 13.58 | 16.76 | 24.82 | 0 |
| `GET /api/v1/cases/{id}` | 10 | 6.82 | 6.67 | 7.93 | 8.86 | 0 |
| `GET /api/v1/cases/{id}/documents` | 10 | 12.08 | 10.11 | 17.09 | 26.42 | 0 |
| `GET /api/v1/cases/{id}/workflow` | 10 | 8.67 | 8.25 | 11.38 | 12.63 | 0 |
| `GET /api/v1/cases/{id}/verification` | 10 | 10.55 | 10.64 | 12.41 | 12.86 | 0 |

## 2. Controlled Concurrency (`GET /api/v1/cases/dashboard`)
- **Workers:** `5` concurrent threads
- **Total Requests:** `20`
- **Error Count:** `0` (`0.0%`)
- **Avg / Median / p95 / Max:** `13.42 ms` / `13.48 ms` / `15.28 ms` / `15.58 ms`

## 3. Limitations
- Measured on a single local `uvicorn` worker with small synthetic database volume; does not represent multi-worker production throughput, sustained high-concurrency document ingestion (Docling CPU bound), or live Ollama inference latency.
- Host-level CPU/memory profiling under sustained production load is **NOT TESTED** in this local environment.
