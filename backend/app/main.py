"""FastAPI application entrypoint."""

import os
import sys
from pathlib import Path

os.environ.setdefault("CUDA_VISIBLE_DEVICES", "")

ROOT_DIR = Path(__file__).resolve().parents[2]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes.auth import router as auth_router
from app.api.routes.cases import router as cases_router
from app.api.routes.documents import router as documents_router
from app.api.routes.health import router as health_router
from app.api.routes.retrieval import router as retrieval_router
from app.api.routes.users import router as users_router
from app.api.routes.verification import router as verification_router
from app.api.routes.workflows import router as workflows_router
from app.core.config import get_settings


def create_app() -> FastAPI:
    """Construct and configure the FastAPI application."""
    settings = get_settings()

    application = FastAPI(
        title=settings.APP_NAME,
        version=settings.APP_VERSION,
        description=(
            "Agentic AI decision-support system for motor insurance claims processing."
        ),
        docs_url="/docs",
        redoc_url="/redoc",
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    application.include_router(health_router)
    application.include_router(auth_router, prefix=settings.API_V1_PREFIX)
    application.include_router(users_router, prefix=settings.API_V1_PREFIX)
    application.include_router(cases_router, prefix=settings.API_V1_PREFIX)
    application.include_router(documents_router, prefix=settings.API_V1_PREFIX)
    application.include_router(retrieval_router, prefix=settings.API_V1_PREFIX)
    application.include_router(verification_router, prefix=settings.API_V1_PREFIX)
    application.include_router(workflows_router, prefix=settings.API_V1_PREFIX)

    return application


app = create_app()
