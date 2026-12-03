"""Deterministic synthetic retrieval evaluation comparing Dense, BM25, Hybrid, and Hybrid+Rerank."""

import sys
import uuid
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parents[2]
BACKEND_DIR = ROOT_DIR / "backend"
for p in (str(ROOT_DIR), str(BACKEND_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

from datetime import datetime, timezone  # noqa: E402
from app.core.database import SessionLocal  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.models.case import Case, CaseStatus, ClaimType  # noqa: E402
from app.models.document import Document, DocumentProcessingStatus, DocumentType  # noqa: E402
from app.models.user import User, UserRole  # noqa: E402
from app.repositories import case_repository, document_repository, user_repository  # noqa: E402
from app.services.retrieval import hybrid_retrieval, indexing_service  # noqa: E402
from sqlalchemy import text  # noqa: E402

SYNTHETIC_DOCS = [
    (
        "motor_policy.pdf",
        DocumentType.MOTOR_INSURANCE_POLICY,
        [
            ("el-1", "page_header", "Motor Insurance Policy Schedule", 1),
            ("el-2", "text", "Policy Number: POL-2026-7741. Insurer Name: SafeDrive General Insurance.", 1),
            ("el-3", "text", "Policyholder Name: Ananya Kapoor. Vehicle Registration Number: MH12XY4321.", 1),
            ("el-4", "text", "Policy Start Date: 2026-01-01. Policy Expiry Date: 2026-12-31. Insured Declared Value: 820000.", 2),
        ],
    ),
    (
        "claim_form.pdf",
        DocumentType.CLAIM_FORM,
        [
            ("el-1", "page_header", "Motor Claim Form", 1),
            ("el-2", "text", "Claim Number: CLM-2026-5501. Claimant Name: Ananya Kapoor.", 1),
            ("el-3", "text", "Accident Date: 2026-11-12. Accident Location: MG Road, Pune. Rear fender collision.", 1),
        ],
    ),
    (
        "repair_invoice.pdf",
        DocumentType.REPAIR_INVOICE,
        [
            ("el-1", "page_header", "Repair Invoice", 1),
            ("el-2", "text", "Invoice Number: INV-9082. Workshop Name: Metro Auto Body.", 1),
            ("el-3", "text", "Replaced rear bumper and repainted left quarter panel. Total Invoice Amount: 34500.", 1),
        ],
    ),
    (
        "police_report.pdf",
        DocumentType.POLICE_REPORT,
        [
            ("el-1", "page_header", "Police Report", 1),
            ("el-2", "text", "Report Number: FIR-2026-312. Police Station: Shivajinagar Station.", 1),
            ("el-3", "text", "Incident confirmed on 2026-11-12 involving vehicle MH12XY4321; no injuries reported.", 1),
        ],
    ),
]

EVAL_QUERIES = [
    ("POL-2026-7741", "motor_policy.pdf", "POL-2026-7741"),
    ("MH12XY4321", "motor_policy.pdf", "MH12XY4321"),
    ("What is the policy expiry date?", "motor_policy.pdf", "2026-12-31"),
    ("Who is the insured policyholder?", "motor_policy.pdf", "Ananya Kapoor"),
    ("What is the total invoice amount?", "repair_invoice.pdf", "34500"),
    ("What repair work was performed?", "repair_invoice.pdf", "rear bumper"),
    ("Which police station recorded the report?", "police_report.pdf", "Shivajinagar"),
]


def run_evaluation() -> None:
    db = SessionLocal()
    suffix = uuid.uuid4().hex[:6]
    eval_email = f"eval_{suffix}@example.com"
    user = user_repository.create(
        db,
        User(
            full_name="Eval User",
            email=eval_email,
            password_hash=hash_password("EvalPass123"),
            role=UserRole.CLAIMS_PROCESSOR,
            is_active=True,
        ),
    )
    case = case_repository.create(
        db,
        Case(
            case_number=case_repository.generate_unique_case_number(db),
            title="Synthetic Eval Case",
            claim_type=ClaimType.MOTOR_INSURANCE,
            vehicle_registration_number="MH12XY4321",
            claimant_name="Ananya Kapoor",
            accident_date=datetime(2026, 11, 12, tzinfo=timezone.utc).date(),
            status=CaseStatus.DOCUMENTS_PENDING,
            created_by=user.id,
        ),
    )

    doc_ids: list[uuid.UUID] = []
    try:
        for fname, dtype, elems in SYNTHETIC_DOCS:
            doc = document_repository.create(
                db,
                Document(
                    case_id=case.id,
                    uploaded_by=user.id,
                    original_filename=fname,
                    storage_key=f"{uuid.uuid4()}.pdf",
                    mime_type="application/pdf",
                    file_extension=".pdf",
                    file_size_bytes=512,
                    sha256_hash=uuid.uuid4().hex * 2,
                    document_type=dtype,
                    processing_status=DocumentProcessingStatus.COMPLETED,
                    page_count=max(e[3] for e in elems),
                    extracted_text="\n".join(e[2] for e in elems),
                    structured_content={
                        "layout": {
                            "page_count": max(e[3] for e in elems),
                            "elements": [
                                {
                                    "element_id": eid,
                                    "element_type": etype,
                                    "text": txt,
                                    "page_number": pg,
                                }
                                for eid, etype, txt, pg in elems
                            ],
                            "tables": [],
                        }
                    },
                    processed_at=datetime.now(timezone.utc),
                ),
            )
            doc_ids.append(doc.id)
            indexing_service.index_document(db, user, doc.id)

        configs = [
            ("dense", "dense", False),
            ("bm25", "bm25", False),
            ("hybrid", "hybrid", False),
            ("hybrid+rerank", "hybrid", True),
        ]

        print(f"Synthetic Evaluation: {len(SYNTHETIC_DOCS)} documents, {len(EVAL_QUERIES)} queries")
        for label, mode, rerank in configs:
            hits = 0
            mrr_sum = 0.0
            prec_sum = 0.0
            for query, expected_file, expected_substr in EVAL_QUERIES:
                res = hybrid_retrieval.retrieve_evidence(
                    db,
                    query=query,
                    case_id=case.id,
                    retrieval_mode=mode,
                    top_k=5,
                    rerank=rerank,
                )
                results = res["results"]
                first_rank = None
                rel_count = 0
                for idx, item in enumerate(results, start=1):
                    is_rel = (
                        item["original_filename"] == expected_file
                        and expected_substr.lower() in item["retrieved_text"].lower()
                    )
                    if is_rel:
                        rel_count += 1
                        if first_rank is None:
                            first_rank = idx
                if first_rank is not None:
                    hits += 1
                    mrr_sum += 1.0 / first_rank
                prec_sum += rel_count / max(1, len(results))

            n = len(EVAL_QUERIES)
            print(
                f"{label:15s} | Hit@5={hits/n:.3f} | Recall@5={hits/n:.3f} | "
                f"MRR={mrr_sum/n:.3f} | Precision@5={prec_sum/n:.3f}"
            )
    finally:
        for did in doc_ids:
            try:
                indexing_service.delete_document_index(db, user, did)
            except Exception:
                pass
        db.execute(text("DELETE FROM documents WHERE case_id = :cid"), {"cid": case.id})
        db.execute(text("DELETE FROM cases WHERE id = :cid"), {"cid": case.id})
        db.execute(text("DELETE FROM users WHERE id = :uid"), {"uid": user.id})
        db.commit()
        db.close()


if __name__ == "__main__":
    run_evaluation()
