"""Document storage abstraction and local filesystem implementation."""

from abc import ABC, abstractmethod
from pathlib import Path

from app.core.config import get_settings


class DocumentStorage(ABC):
    """Abstract storage interface so local storage can be swapped for object storage."""

    @abstractmethod
    def save(self, storage_key: str, content: bytes) -> None:
        """Persist bytes under storage_key without overwriting existing files."""

    @abstractmethod
    def read(self, storage_key: str) -> bytes:
        """Read bytes for storage_key."""

    @abstractmethod
    def exists(self, storage_key: str) -> bool:
        """Return True if storage_key exists."""

    @abstractmethod
    def delete(self, storage_key: str) -> None:
        """Delete storage_key if present."""

    @abstractmethod
    def resolve_path(self, storage_key: str) -> Path:
        """Return local filesystem path for libraries requiring a file path."""


class LocalDocumentStorage(DocumentStorage):
    """Local filesystem storage rooted at configured DOCUMENT_STORAGE_DIR."""

    def __init__(self, base_dir: Path | None = None) -> None:
        settings = get_settings()
        self.base_dir = (base_dir or settings.storage_dir_path).resolve()
        self.base_dir.mkdir(parents=True, exist_ok=True)

    def _safe_path(self, storage_key: str) -> Path:
        if not storage_key or "/" in storage_key or "\\" in storage_key or ".." in storage_key:
            raise ValueError("Invalid storage key.")
        candidate = (self.base_dir / storage_key).resolve()
        if not candidate.is_relative_to(self.base_dir):
            raise ValueError("Storage path escapes base directory.")
        return candidate

    def save(self, storage_key: str, content: bytes) -> None:
        target = self._safe_path(storage_key)
        if target.exists():
            raise FileExistsError(f"Storage key '{storage_key}' already exists.")
        target.write_bytes(content)

    def read(self, storage_key: str) -> bytes:
        target = self._safe_path(storage_key)
        if not target.exists():
            raise FileNotFoundError(f"Storage key '{storage_key}' not found.")
        return target.read_bytes()

    def exists(self, storage_key: str) -> bool:
        try:
            return self._safe_path(storage_key).exists()
        except ValueError:
            return False

    def delete(self, storage_key: str) -> None:
        target = self._safe_path(storage_key)
        if target.exists():
            target.unlink()

    def resolve_path(self, storage_key: str) -> Path:
        target = self._safe_path(storage_key)
        if not target.exists():
            raise FileNotFoundError(f"Storage key '{storage_key}' not found.")
        return target


def get_document_storage() -> DocumentStorage:
    """Return configured DocumentStorage implementation."""
    return LocalDocumentStorage()
