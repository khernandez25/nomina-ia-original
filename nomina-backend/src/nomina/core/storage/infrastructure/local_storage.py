from __future__ import annotations

import mimetypes
from pathlib import Path
from uuid import uuid4

from ..config import StorageConfig
from ..domain.storage_service import StorageFile


_MAGIC_BYTES: dict[str, bytes] = {
    "application/pdf": b"%PDF",
    "image/jpeg": b"\xff\xd8\xff",
    "image/png": b"\x89PNG",
}


class FileValidationError(Exception):
    """Raised when uploaded file fails validation."""


class LocalStorageService:
    """Local filesystem storage with tenant isolation.

    Files are stored under ``{root_path}/{tenant_id}/...``.
    Root path is read from ``STORAGE_ROOT_PATH`` env var.
    """

    def __init__(self, root_path: str | None = None):
        self._root = Path(root_path or StorageConfig.root_path)
        self._root.mkdir(parents=True, exist_ok=True)

    def _resolve(self, key: str) -> Path:
        return (self._root / key).resolve()

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    def validate_file(
        self,
        content: bytes,
        content_type: str,
        allowed_types: list[str],
        max_size_mb: int,
    ) -> None:
        if content_type not in allowed_types:
            raise FileValidationError(
                f"Tipo de archivo no permitido: {content_type}. "
                f"Permitidos: {', '.join(allowed_types)}"
            )
        max_bytes = max_size_mb * 1024 * 1024
        if len(content) > max_bytes:
            raise FileValidationError(
                f"Archivo excede el tamaño máximo ({max_size_mb}MB). "
                f"Tamaño: {len(content) / (1024*1024):.1f}MB"
            )
        expected_magic = _MAGIC_BYTES.get(content_type)
        if expected_magic and not content[:len(expected_magic)].startswith(expected_magic):
            raise FileValidationError(
                f"El contenido del archivo no coincide con el tipo declarado ({content_type})."
            )

    async def upload(
        self,
        prefix: str,
        tenant_id: str,
        filename: str,
        content: bytes,
        content_type: str,
        *,
        max_size_mb: int = 10,
    ) -> StorageFile:
        ext = _ext_from_content_type(content_type)
        key = f"{tenant_id}/{prefix}/{uuid4()}.{ext}"
        return await self.upload_with_key(key, content, content_type)

    async def upload_with_key(
        self,
        key: str,
        content: bytes,
        content_type: str,
    ) -> StorageFile:
        path = self._resolve(key)
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(content)
        return StorageFile(key=key, content_type=content_type, size_bytes=len(content))

    async def generate_presigned_url(
        self,
        key: str,
        expiration_seconds: int = 3600,
    ) -> str:
        # NOTA: no genera una URL firmada real (herencia del diseño original
        # S3/MinIO) — devuelve la ruta absoluta en disco e ignora
        # expiration_seconds. No es utilizable como URL desde el navegador;
        # los endpoints que sirven descargas deben usar `download()` en su
        # lugar (ver auditoría técnica §5.1).
        path = self._resolve(key)
        return str(path)

    async def download(self, key: str) -> bytes | None:
        path = self._resolve(key)
        if not path.exists():
            return None
        return path.read_bytes()

    async def exists(self, key: str) -> bool:
        return self._resolve(key).exists()

    async def delete(self, key: str) -> None:
        path = self._resolve(key)
        if path.exists():
            path.unlink()


def _ext_from_content_type(ct: str) -> str:
    ext = mimetypes.guess_extension(ct, strict=False) or ""
    return ext.lstrip(".")
