"""Health-check API endpoints."""

from fastapi import APIRouter, Depends, status
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.database import check_database_connection, get_db
from app.schemas.health import HealthResponse, ReadinessResponse

router = APIRouter(tags=["Health"])


@router.get("/health", response_model=HealthResponse, summary="Liveness check")
def liveness_check(settings: Settings = Depends(get_settings)) -> HealthResponse:
    """Return service liveness status."""
    return HealthResponse(
        status="ok",
        service=settings.APP_NAME,
        version=settings.APP_VERSION,
        environment=settings.APP_ENV,
    )


@router.get(
    "/api/v1/health/ready",
    response_model=ReadinessResponse,
    summary="Readiness check",
)
def readiness_check(db: Session = Depends(get_db)) -> ReadinessResponse | JSONResponse:
    """Verify database connectivity before serving traffic."""
    db_ok = check_database_connection(db)
    payload = ReadinessResponse(
        status="ready" if db_ok else "degraded",
        database="connected" if db_ok else "unreachable",
    )
    if not db_ok:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content=payload.model_dump(),
        )
    return payload
