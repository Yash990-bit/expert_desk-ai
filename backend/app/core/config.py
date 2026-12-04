"""Application configuration loaded from environment variables."""

from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_DIR = Path(__file__).resolve().parents[3]


class Settings(BaseSettings):
    """Centralized settings for ExpertDesk AI backend."""

    model_config = SettingsConfigDict(
        env_file=str(ROOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "ExpertDesk AI"
    APP_ENV: str = "development"
    APP_VERSION: str = "0.1.0"
    DEBUG: bool = True
    API_V1_PREFIX: str = "/api/v1"

    SECRET_KEY: str = "change-me-to-a-secure-random-string-at-least-32-chars"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    ALGORITHM: str = "HS256"

    DATABASE_URL: str = (
        "postgresql+psycopg://expertdesk:expertdesk_dev_password@localhost:5433/expertdesk"
    )

    @field_validator("DATABASE_URL", mode="before")
    @classmethod
    def normalize_database_url(cls, value: str) -> str:
        """Ensure standard postgresql:// or postgres:// URLs (e.g. Neon) use psycopg v3."""
        if isinstance(value, str):
            if value.startswith("postgres://"):
                return "postgresql+psycopg://" + value[len("postgres://") :]
            if value.startswith("postgresql://"):
                return "postgresql+psycopg://" + value[len("postgresql://") :]
        return value

    QDRANT_HOST: str = "localhost"
    QDRANT_PORT: int = 6333
    QDRANT_URL: str = "http://localhost:6333"
    QDRANT_API_KEY: str | None = None
    QDRANT_COLLECTION: str = "policy_chunks"
    QDRANT_COLLECTION_NAME: str = "expert_desk_document_chunks"

    EMBEDDING_MODEL_NAME: str = "BAAI/bge-small-en-v1.5"
    EMBEDDING_MODEL_PATH: str = ""
    EMBEDDING_DEVICE: str = "cpu"
    EMBEDDING_BATCH_SIZE: int = 32
    EMBEDDING_DIMENSION: int = 384

    RERANKER_MODEL_NAME: str = "cross-encoder/ms-marco-MiniLM-L-6-v2"
    RERANKER_MODEL_PATH: str = ""
    RERANKER_ENABLED: bool = True
    RERANKER_FALLBACK_TO_RRF: bool = True

    RETRIEVAL_CHUNK_SIZE: int = 700
    RETRIEVAL_CHUNK_OVERLAP: int = 100
    RETRIEVAL_MIN_CHUNK_TOKENS: int = 5
    RETRIEVAL_MAX_CHUNK_TOKENS: int = 1000
    RETRIEVAL_DENSE_TOP_K: int = 20
    RETRIEVAL_BM25_TOP_K: int = 20
    RETRIEVAL_RRF_K: int = 60
    RETRIEVAL_FINAL_TOP_K: int = 5

    LLM_ENABLED: bool = False
    LLM_PROVIDER: str = "huggingface"
    LLM_BASE_URL: str = ""
    LLM_API_KEY: str = ""
    LLM_MODEL: str = "Qwen/Qwen2.5-7B-Instruct"
    LLM_TIMEOUT_SECONDS: int = 30
    LLM_MAX_TOKENS: int = 350

    OLLAMA_BASE_URL: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "qwen2.5:3b-instruct"
    OLLAMA_TIMEOUT_SECONDS: int = 60
    OLLAMA_ENABLED: bool = True

    LANGGRAPH_CHECKPOINT_ENABLED: bool = True
    WORKFLOW_MAX_RETRIES: int = 2
    WORKFLOW_TIMEOUT_SECONDS: int = 120

    STORAGE_ROOT: str = "./storage/documents"
    DOCUMENT_STORAGE_DIR: str = "./storage/documents"
    MAX_UPLOAD_SIZE_MB: int = 20

    @property
    def storage_dir_path(self) -> Path:
        """Resolve configured document storage directory relative to project root."""
        raw = self.DOCUMENT_STORAGE_DIR or self.STORAGE_ROOT
        p = Path(raw)
        return p if p.is_absolute() else (ROOT_DIR / p).resolve()

    CORS_ORIGINS: str = "http://localhost:5173,http://127.0.0.1:5173"

    @property
    def cors_origins_list(self) -> List[str]:
        """Return parsed list of allowed CORS origins."""
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @model_validator(mode="after")
    def validate_production_security(self) -> "Settings":
        """Fail fast if insecure development defaults are used when APP_ENV=production."""
        if self.APP_ENV.lower() == "production":
            if (
                not self.SECRET_KEY
                or "change-me" in self.SECRET_KEY
                or len(self.SECRET_KEY) < 32
            ):
                raise ValueError(
                    "APP_ENV=production requires a strong SECRET_KEY (>=32 chars, not the dev default)."
                )
            if self.DEBUG:
                raise ValueError("APP_ENV=production requires DEBUG=false.")
            for origin in self.cors_origins_list:
                if origin == "*" or origin.startswith("http://localhost") or origin.startswith("http://127.0.0.1"):
                    raise ValueError(
                        f"APP_ENV=production does not allow insecure CORS origin '{origin}'."
                    )
        return self


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
