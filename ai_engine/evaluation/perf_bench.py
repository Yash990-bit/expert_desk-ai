"""Controlled local API latency and concurrency benchmark for Phase 8."""

from __future__ import annotations

import json
import statistics
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import Any

API_BASE = "http://127.0.0.1:8001"
REPORTS_DIR = Path(__file__).resolve().parents[2] / "data" / "evaluation" / "reports" / "v1"


def _req(method: str, path: str, token: str | None = None, body: dict | None = None) -> tuple[int, float, Any]:
    headers = {}
    data = None
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if body is not None:
        headers["Content-Type"] = "application/json"
        data = json.dumps(body).encode("utf-8")
    req = urllib.request.Request(f"{API_BASE}{path}", data=data, headers=headers, method=method)
    t0 = time.perf_counter()
    with urllib.request.urlopen(req, timeout=15) as resp:
        raw = resp.read().decode("utf-8")
        ms = (time.perf_counter() - t0) * 1000.0
        return resp.status, ms, json.loads(raw) if raw else None


def _summarize(latencies: list[float]) -> dict[str, float]:
    s = sorted(latencies)
    p95_idx = min(len(s) - 1, max(0, int(len(s) * 0.95) - 1))
    return {
        "count": len(s),
        "avg_ms": round(statistics.mean(s), 2),
        "median_ms": round(statistics.median(s), 2),
        "p95_ms": round(s[p95_idx], 2),
        "max_ms": round(max(s), 2),
    }


def main() -> None:
    REPORTS_DIR.mkdir(parents=True, exist_ok=True)
    # Use the existing E2E admin account seeded for local verification
    email = "e2e_admin@example.com"
    password = "AdminPassword123!"

    login_lats: list[float] = []
    token = ""
    for _ in range(5):
        _, ms, data = _req("POST", "/api/v1/auth/login", body={"email": email, "password": password})
        login_lats.append(ms)
        token = data["access_token"]

    _, _, cases_data = _req("GET", "/api/v1/cases?limit=50", token=token)
    sample_case_id = None
    for item in cases_data.get("items", []):
        try:
            _, _, wf_list = _req("GET", f"/api/v1/cases/{item['id']}/workflow", token=token)
            if wf_list:
                sample_case_id = item["id"]
                break
        except Exception:
            continue
    if sample_case_id is None and cases_data.get("items"):
        sample_case_id = cases_data["items"][0]["id"]

    endpoints = [
        ("health", "GET", "/health"),
        ("dashboard", "GET", "/api/v1/cases/dashboard"),
        ("cases_list", "GET", "/api/v1/cases"),
    ]
    if sample_case_id:
        endpoints.extend([
            ("case_detail", "GET", f"/api/v1/cases/{sample_case_id}"),
            ("case_documents", "GET", f"/api/v1/cases/{sample_case_id}/documents"),
            ("case_workflows", "GET", f"/api/v1/cases/{sample_case_id}/workflow"),
        ])
        try:
            _req("GET", f"/api/v1/cases/{sample_case_id}/verification", token=token)
            endpoints.append(("case_verification", "GET", f"/api/v1/cases/{sample_case_id}/verification"))
        except Exception:
            pass

    results: dict[str, Any] = {"login": _summarize(login_lats)}
    for name, method, path in endpoints:
        lats: list[float] = []
        errors = 0
        for _ in range(10):
            try:
                _, ms, _ = _req(method, path, token=None if path == "/health" else token)
                lats.append(ms)
            except Exception as exc:
                errors += 1
                print(f"WARN {name} ({path}): {exc}")
        if lats:
            results[name] = {**_summarize(lats), "errors": errors}
        else:
            results[name] = {"count": 0, "errors": errors}

    # Controlled concurrency test (5 workers x 4 requests = 20 requests)
    def _worker(_: int) -> tuple[int, float]:
        status, ms, _ = _req("GET", "/api/v1/cases/dashboard", token=token)
        return status, ms

    with ThreadPoolExecutor(max_workers=5) as ex:
        conc = list(ex.map(_worker, range(20)))
    conc_errors = sum(1 for st, _ in conc if st >= 400)
    conc_lats = [ms for _, ms in conc]

    output = {
        "environment": "local-macos-dev-uvicorn-1-worker",
        "sequential_latencies": results,
        "controlled_concurrency": {
            "workers": 5,
            "total_requests": len(conc),
            "error_count": conc_errors,
            **_summarize(conc_lats),
        },
    }
    (REPORTS_DIR / "performance_metrics.json").write_text(json.dumps(output, indent=2), encoding="utf-8")
    print(json.dumps(output, indent=2))


if __name__ == "__main__":
    main()
