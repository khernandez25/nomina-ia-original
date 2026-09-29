"""Storage service — abstract interface + value objects."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class StorageFile:
    """Result of a successful upload."""
    key: str
    content_type: str
    size_bytes: int


class StorageService(Protocol):
    """Abstract storage interface (S3, local, etc.)."""

    async def upload(
        self,
        prefix: str,
        tenant_id: str,
        filename: str,
        content: bytes,
        content_type: str,
        *,
        max_size_mb: int = 10,
    ) -> StorageFile: ...

    async def upload_with_key(
        self,
        key: str,
        content: bytes,
        content_type: str,
    ) -> StorageFile: ...

    async def generate_presigned_url(
        self,
        key: str,
        expiration_seconds: int = 3600,
    ) -> str: ...

    async def download(self, key: str) -> bytes | None:
        """Devuelve el contenido del archivo, o None si no existe."""
        ...

    async def exists(self, key: str) -> bool: ...

    async def delete(self, key: str) -> None: ...

    def validate_file(
        self,
        content: bytes,
        content_type: str,
        allowed_types: list[str],
        max_size_mb: int,
    ) -> None: ...
