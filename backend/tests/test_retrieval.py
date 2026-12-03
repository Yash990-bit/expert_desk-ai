"""Phase 4 tests: chunking, embeddings, BM25, RRF, reranker, indexing lifecycle, API & security."""

import uuid
from datetime import datetime, timezone

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.models.case import Case, CaseStatus, ClaimType
from app.models.document import (
    Document,
    DocumentIndexingStatus,
    DocumentProcessingStatus,
    DocumentType,
)
from app.models.user import User, UserRole
from app.repositories import case_repository, document_repository, user_repository
from app.services.retrieval import indexing_service
from app.services.retrieval.bm25_service import BM25Service, BM25SearchHit
from app.services.retrieval.chunking_service import build_document_chunks
from app.services.retrieval.embedding_service import (
    EmbeddingServiceError,
    LocalEmbeddingService,
)
from app.services.retrieval.hybrid_retrieval import reciprocal_rank_fusion
from app.services.retrieval.reranker_service import LocalRerankerService
from app.services.retrieval.vector_store import DenseSearchHit, VectorStoreError


class _InMemoryVectorStore:
    """Deterministic in-memory vector store stub for isolated unit/API tests."""

    def __init__(self) -> None:
        self.points: dict[str, dict] = {}
        self.fail_on_upsert = False

    def ensure_collection(self) -> None:
        return None

    def upsert_chunks(self, chunks, vectors, *, document_type: str, embedding_model: str) -> None:
        if self.fail_on_upsert:
            raise VectorStoreError("Simulated Qdrant outage")
        for chunk, vec in zip(chunks, vectors, strict=True):
            self.points[str(chunk.id)] = {
                "vector": vec,
                "payload": {
                    "chunk_id": str(chunk.id),
                    "document_id": str(chunk.document_id),
                    "case_id": str(chunk.case_id),
                    "document_type": document_type,
                },
            }

    def delete_by_document(self, document_id: uuid.UUID) -> None:
        to_del = [
            pid
            for pid, pt in self.points.items()
            if pt["payload"]["document_id"] == str(document_id)
        ]
        for pid in to_del:
            del self.points[pid]

    def search(self, query_vector, *, case_id, document_id=None, document_type=None, top_k=20):
        hits = []
        for pid, pt in self.points.items():
            p = pt["payload"]
            if p["case_id"] != str(case_id):
                continue
            if document_id is not None and p["document_id"] != str(document_id):
                continue
            if document_type is not None and p["document_type"] != document_type:
                continue
            dot = sum(a * b for a, b in zip(query_vector, pt["vector"], strict=True))
            hits.append(DenseSearchHit(chunk_id=uuid.UUID(pid), score=float(dot), payload=p))
        hits.sort(key=lambda h: h.score, reverse=True)
        return hits[:top_k]


def _seed_completed_document(
    db_session: Session,
    client: TestClient,
    email: str,
    *,
    content_override: str | None = None,
) -> tuple[dict[str, str], Case, Document]:
    user = User(
        full_name="Retrieval Tester",
        email=email,
        password_hash=hash_password("StrongPassword123"),
        role=UserRole.CLAIMS_PROCESSOR,
        is_active=True,
    )
    user = user_repository.create(db_session, user)
    token = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": "StrongPassword123"},
    ).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    case = Case(
        case_number=case_repository.generate_unique_case_number(db_session),
        title="Retrieval Test Case",
        claim_type=ClaimType.MOTOR_INSURANCE,
        vehicle_registration_number="DL01AB1234",
        claimant_name="Rohan Sharma",
        accident_date=datetime(2026, 11, 20, tzinfo=timezone.utc).date(),
        status=CaseStatus.DOCUMENTS_PENDING,
        created_by=user.id,
    )
    case = case_repository.create(db_session, case)

    doc = Document(
        case_id=case.id,
        uploaded_by=user.id,
        original_filename="policy_test.pdf",
        storage_key=f"{uuid.uuid4()}.pdf",
        mime_type="application/pdf",
        file_extension=".pdf",
        file_size_bytes=1024,
        sha256_hash="a" * 64,
        document_type=DocumentType.MOTOR_INSURANCE_POLICY,
        classification_confidence=0.9,
        processing_status=DocumentProcessingStatus.COMPLETED,
        page_count=2,
        extracted_text=content_override
        or "Motor Insurance Policy\nPolicy Number: POL-2026-9988\nPolicy End Date: 2026-12-31",
        structured_content={
            "layout": {
                "page_count": 2,
                "elements": [
                    {
                        "element_id": "el-1",
                        "element_type": "page_header",
                        "text": "Motor Insurance Policy",
                        "page_number": 1,
                        "bounding_box": [10.0, 20.0, 200.0, 30.0],
                    },
                    {
                        "element_id": "el-2",
                        "element_type": "text",
                        "text": content_override
                        or "Policy Number: POL-2026-9988. Vehicle Registration Number: DL01AB1234.",
                        "page_number": 1,
                        "bounding_box": [10.0, 40.0, 200.0, 55.0],
                    },
                    {
                        "element_id": "el-3",
                        "element_type": "text",
                        "text": "Policy Expiry Date: 2026-12-31.",
                        "page_number": 2,
                        "bounding_box": [10.0, 40.0, 200.0, 55.0],
                    },
                ],
                "tables": [
                    {
                        "table_id": "table-1",
                        "page_number": 1,
                        "headers": ["Coverage Item", "Amount"],
                        "rows": [["Insured Declared Value", "750000"]],
                        "bounding_box": [10.0, 100.0, 300.0, 150.0],
                    }
                ],
            }
        },
        processed_at=datetime.now(timezone.utc),
    )
    doc = document_repository.create(db_session, doc)
    return headers, case, doc


# --- A. Chunking Tests ---


def test_chunking_preserves_structure_tables_pages_and_is_deterministic() -> None:
    doc_id = uuid.uuid4()
    case_id = uuid.uuid4()
    structured = {
        "layout": {
            "elements": [
                {"element_id": "e-1", "element_type": "section_header", "text": "Coverage", "page_number": 1},
                {"element_id": "e-2", "element_type": "text", "text": "Comprehensive cover for DL01AB1234.", "page_number": 1},
                {"element_id": "e-3", "element_type": "text", "text": "   ", "page_number": 1},
                {"element_id": "e-4", "element_type": "text", "text": " ".join(["word"] * 120), "page_number": 2},
            ],
            "tables": [
                {
                    "table_id": "t-1",
                    "page_number": 1,
                    "headers": ["Item", "Amount"],
                    "rows": [["Premium", "15000"]],
                }
            ],
        }
    }
    chunks1 = build_document_chunks(
        document_id=doc_id,
        case_id=case_id,
        document_type="MOTOR_INSURANCE_POLICY",
        original_filename="pol.pdf",
        structured_content=structured,
        extracted_text=None,
        chunk_size=50,
        chunk_overlap=10,
    )
    chunks2 = build_document_chunks(
        document_id=doc_id,
        case_id=case_id,
        document_type="MOTOR_INSURANCE_POLICY",
        original_filename="pol.pdf",
        structured_content=structured,
        extracted_text=None,
        chunk_size=50,
        chunk_overlap=10,
    )
    assert len(chunks1) >= 4
    assert [c.id for c in chunks1] == [c.id for c in chunks2]
    assert any(c.chunk_type == "table_row" and "Item: Premium | Amount: 15000" in c.content for c in chunks1)
    assert any(c.page_start == 2 for c in chunks1)
    assert all(c.content.strip() for c in chunks1)

    empty_chunks = build_document_chunks(
        document_id=doc_id,
        case_id=case_id,
        document_type="UNKNOWN",
        original_filename="empty.pdf",
        structured_content=None,
        extracted_text="   ",
    )
    assert empty_chunks == []


# --- B. Embedding Tests ---


def test_local_embedding_service_dimension_and_errors(monkeypatch: pytest.MonkeyPatch) -> None:
    svc = LocalEmbeddingService()
    vecs = svc.embed_documents(["Policy Number: POL-2026-9988", "Vehicle: DL01AB1234"])
    assert len(vecs) == 2
    assert len(vecs[0]) == 384

    qvec = svc.embed_query("policy expiry date")
    assert len(qvec) == 384

    with pytest.raises(EmbeddingServiceError):
        svc.embed_query("   ")

    with pytest.raises(EmbeddingServiceError):
        svc.embed_documents([])

    monkeypatch.setenv("EMBEDDING_MODEL_NAME", "nonexistent/model-does-not-exist")
    from app.core.config import get_settings

    get_settings.cache_clear()
    try:
        broken = LocalEmbeddingService()
        with pytest.raises(EmbeddingServiceError):
            broken.embed_query("test")
    finally:
        get_settings.cache_clear()


# --- C. RRF & Reranker Tests ---


def test_reciprocal_rank_fusion_merges_and_deduplicates() -> None:
    c1, c2, c3 = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    dense = [
        DenseSearchHit(chunk_id=c1, score=0.9, payload={}),
        DenseSearchHit(chunk_id=c2, score=0.7, payload={}),
    ]
    bm25 = [
        BM25SearchHit(chunk_id=c2, score=5.0),
        BM25SearchHit(chunk_id=c3, score=4.0),
    ]
    fused = reciprocal_rank_fusion(dense, bm25, rrf_k=60)
    assert len(fused) == 3
    # c2 appears in both rank 2 and rank 1 -> highest RRF score
    assert fused[0]["chunk_id"] == c2
    assert fused[0]["dense_score"] == 0.7
    assert fused[0]["bm25_score"] == 5.0


def test_reranker_orders_relevant_higher_and_handles_disabled_and_fallback() -> None:
    reranker = LocalRerankerService()
    cands = [
        {"chunk_id": uuid.uuid4(), "retrieved_text": "The sky is blue and weather is sunny."},
        {"chunk_id": uuid.uuid4(), "retrieved_text": "Policy Number POL-2026-9988 expires on 2026-12-31."},
    ]
    ranked, did_rerank, note = reranker.rerank(
        "What is the policy expiry date?", cands, top_k=2, enabled=True
    )
    assert did_rerank is True
    assert note is None
    assert "POL-2026-9988" in ranked[0]["retrieved_text"]

    disabled, did_rerank2, note2 = reranker.rerank(
        "query", cands, top_k=1, enabled=False
    )
    assert did_rerank2 is False
    assert note2 is not None
    assert len(disabled) == 1


# --- D. Indexing Lifecycle, BM25 Rebuild, API & Security Tests ---


def test_indexing_lifecycle_search_modes_and_security(
    client: TestClient, db_session: Session, monkeypatch: pytest.MonkeyPatch
) -> None:
    fake_store = _InMemoryVectorStore()
    local_bm25 = BM25Service()
    monkeypatch.setattr(indexing_service, "vector_store", fake_store)
    monkeypatch.setattr(indexing_service, "bm25_service", local_bm25)

    from app.services.retrieval import hybrid_retrieval

    monkeypatch.setattr(hybrid_retrieval, "vector_store", fake_store)
    monkeypatch.setattr(hybrid_retrieval, "bm25_service", local_bm25)

    h1, case1, doc1 = _seed_completed_document(db_session, client, "idx1@example.com")
    h2, _, _ = _seed_completed_document(db_session, client, "idx2@example.com")

    # Index document
    r_idx = client.post(f"/api/v1/documents/{doc1.id}/index", headers=h1)
    assert r_idx.status_code == 200
    assert r_idx.json()["indexing_status"] == "INDEXED"
    chunk_count = r_idx.json()["chunk_count"]
    assert chunk_count >= 2

    # Idempotent re-call
    r_idx2 = client.post(f"/api/v1/documents/{doc1.id}/index", headers=h1)
    assert r_idx2.status_code == 200
    assert r_idx2.json()["chunk_count"] == chunk_count

    # Index status
    r_st = client.get(f"/api/v1/documents/{doc1.id}/index-status", headers=h1)
    assert r_st.status_code == 200
    assert r_st.json()["chunk_count"] == chunk_count

    # Search modes (hybrid, dense, bm25 exact identifier)
    for mode in ("hybrid", "dense", "bm25"):
        r_search = client.post(
            f"/api/v1/cases/{case1.id}/search",
            headers=h1,
            json={"query": "POL-2026-9988", "retrieval_mode": mode, "top_k": 5, "rerank": True},
        )
        assert r_search.status_code == 200
        body = r_search.json()
        assert body["retrieval_mode"] == mode
        assert len(body["results"]) >= 1
        assert body["results"][0]["document_id"] == str(doc1.id)

    # BM25 rebuild after simulated restart
    local_bm25.clear()
    rebuilt = local_bm25.search(db_session, "DL01AB1234", case_id=case1.id, top_k=5)
    assert len(rebuilt) >= 1

    # Document-scoped search
    r_doc_search = client.post(
        f"/api/v1/documents/{doc1.id}/search",
        headers=h1,
        json={"query": "Insured Declared Value", "retrieval_mode": "hybrid", "top_k": 3},
    )
    assert r_doc_search.status_code == 200
    assert len(r_doc_search.json()["results"]) >= 1

    # Validation errors
    assert (
        client.post(
            f"/api/v1/cases/{case1.id}/search",
            headers=h1,
            json={"query": "   ", "retrieval_mode": "hybrid"},
        ).status_code
        == 422
    )
    assert (
        client.post(
            f"/api/v1/cases/{case1.id}/search",
            headers=h1,
            json={"query": "valid", "top_k": 99},
        ).status_code
        == 422
    )

    # Cross-user isolation
    assert client.post(f"/api/v1/documents/{doc1.id}/index", headers=h2).status_code == 404
    assert client.get(f"/api/v1/documents/{doc1.id}/index-status", headers=h2).status_code == 404
    assert (
        client.post(
            f"/api/v1/cases/{case1.id}/search",
            headers=h2,
            json={"query": "POL-2026-9988", "retrieval_mode": "hybrid"},
        ).status_code
        == 404
    )
    assert (
        client.post(
            f"/api/v1/documents/{doc1.id}/search",
            headers=h2,
            json={"query": "POL-2026-9988", "retrieval_mode": "hybrid"},
        ).status_code
        == 404
    )

    # Partial failure on Qdrant error during reindex
    fake_store.fail_on_upsert = True
    r_fail = client.post(f"/api/v1/documents/{doc1.id}/reindex", headers=h1)
    assert r_fail.status_code == 503
    r_st_fail = client.get(f"/api/v1/documents/{doc1.id}/index-status", headers=h1)
    assert r_st_fail.json()["indexing_status"] == "FAILED"

    # Retry succeeds once Qdrant recovers
    fake_store.fail_on_upsert = False
    r_retry = client.post(f"/api/v1/documents/{doc1.id}/reindex", headers=h1)
    assert r_retry.status_code == 200
    assert r_retry.json()["indexing_status"] == "INDEXED"

    # Delete index preserves original Phase 3 Document
    r_del = client.delete(f"/api/v1/documents/{doc1.id}/index", headers=h1)
    assert r_del.status_code == 200
    assert r_del.json()["indexing_status"] == "PENDING"
    assert r_del.json()["chunk_count"] == 0
    assert client.get(f"/api/v1/documents/{doc1.id}", headers=h1).status_code == 200
