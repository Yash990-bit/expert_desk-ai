"""Hugging Face Spaces entrypoint mounting Gradio at / alongside the FastAPI backend."""

import os
import subprocess
import sys
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
BACKEND_DIR = ROOT_DIR / "backend"

os.environ["CUDA_VISIBLE_DEVICES"] = ""
os.environ.setdefault("HF_HOME", "/tmp/huggingface")
os.environ.setdefault("DOCUMENT_STORAGE_DIR", "/tmp/expertdesk/documents")
Path(os.environ["HF_HOME"]).mkdir(parents=True, exist_ok=True)
Path(os.environ["DOCUMENT_STORAGE_DIR"]).mkdir(parents=True, exist_ok=True)

for p in (str(BACKEND_DIR), str(ROOT_DIR)):
    if p not in sys.path:
        sys.path.insert(0, p)

# Run Alembic migrations against configured DATABASE_URL before serving requests
subprocess.run(
    [sys.executable, "-m", "alembic", "upgrade", "head"],
    cwd=str(BACKEND_DIR),
    check=True,
)

import gradio as gr  # noqa: E402
import uvicorn  # noqa: E402
from app.main import app as fastapi_app  # noqa: E402

try:
    import spaces  # noqa: E402
except ImportError:
    class _DummySpaces:
        @staticmethod
        def GPU(fn):
            return fn

    spaces = _DummySpaces()


@spaces.GPU
def _gpu_placeholder() -> str:
    """Satisfy ZeroGPU Space startup requirement without blocking CPU endpoints."""
    return "ok"


def _status_check() -> str:
    return "ExpertDesk AI FastAPI backend is running."

with gr.Blocks(title="ExpertDesk AI Backend") as demo:
    gr.Markdown(
        "# ExpertDesk AI — Backend API\n"
        "FastAPI + Docling + Qdrant Hybrid RAG + LangGraph Verification Engine.\n\n"
        "- Health: `/health`\n"
        "- Readiness: `/api/v1/health/ready`\n"
        "- API Prefix: `/api/v1`"
    )
    status_btn = gr.Button("Check Backend Status")
    status_out = gr.Textbox(label="Status")
    status_btn.click(fn=_status_check, outputs=status_out)

app = gr.mount_gradio_app(fastapi_app, demo, path="/", ssr_mode=False)

if __name__ == "__main__":
    port = int(os.getenv("PORT") or "7860")
    uvicorn.run(app, host="0.0.0.0", port=port)
