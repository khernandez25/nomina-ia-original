"""Expediente Digital — application service."""
from __future__ import annotations

from datetime import date
from typing import Optional
from uuid import UUID, uuid4

from ..domain.entities import (
    ALLOWED_CONTENT_TYPES,
    MAX_SIZE_MB,
    DocumentoExpediente,
    TipoDocumento,
    VinculacionDocumento,
)
from ..infrastructure.repository import DocumentoRepository, VinculacionDocumentoRepository
from .....core.storage.domain.storage_service import StorageService


class ExpedienteService:
    def __init__(
        self,
        doc_repo: DocumentoRepository,
        vinc_repo: VinculacionDocumentoRepository,
        storage: StorageService,
        tenant_id: UUID,
    ):
        self._docs = doc_repo
        self._vincs = vinc_repo
        self._storage = storage
        self._tenant_id = tenant_id

    async def subir_documento(
        self,
        vinculacion_id: UUID,
        tipo_documento: TipoDocumento,
        nombre: str,
        fecha_documento: date,
        archivo: bytes,
        content_type: str,
        usuario_upload_id: UUID,
        descripcion: Optional[str] = None,
    ) -> DocumentoExpediente:
        self._storage.validate_file(archivo, content_type, ALLOWED_CONTENT_TYPES, MAX_SIZE_MB)

        doc_id = uuid4()
        ext = content_type.split("/")[-1]
        if ext == "jpeg":
            ext = "jpg"
        s3_key = f"{self._tenant_id}/expedientes/{vinculacion_id}/{doc_id}.{ext}"

        await self._storage.upload_with_key(s3_key, archivo, content_type)

        entity = DocumentoExpediente(
            id=doc_id, tenant_id=self._tenant_id, vinculacion_id=vinculacion_id,
            tipo_documento=tipo_documento, nombre=nombre, descripcion=descripcion,
            fecha_documento=fecha_documento, s3_key=s3_key, content_type=content_type,
            tamano_bytes=len(archivo), usuario_upload_id=usuario_upload_id,
        )
        return await self._docs.save(entity)

    async def obtener_url_descarga(self, documento_id: UUID, expiration: int = 3600) -> str:
        doc = await self._docs.get(documento_id)
        if not doc:
            raise ValueError("Documento no encontrado")
        return await self._storage.generate_presigned_url(doc.s3_key, expiration)

    async def descargar_contenido(self, documento_id: UUID) -> tuple[bytes, str, str]:
        """Devuelve (contenido, content_type, nombre_archivo) para servir la
        descarga directamente — generate_presigned_url no produce una URL
        utilizable con almacenamiento local (auditoría técnica §5.1)."""
        doc = await self._docs.get(documento_id)
        if not doc:
            raise ValueError("Documento no encontrado")
        content = await self._storage.download(doc.s3_key)
        if content is None:
            raise ValueError("Archivo no encontrado en almacenamiento")
        ext = doc.s3_key.rsplit(".", 1)[-1]
        return content, doc.content_type, f"{doc.nombre}.{ext}"

    async def listar_documentos(
        self,
        vinculacion_id: UUID,
        tipo: Optional[TipoDocumento] = None,
        fecha_desde: Optional[date] = None,
        fecha_hasta: Optional[date] = None,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[DocumentoExpediente], int]:
        return await self._docs.listar(vinculacion_id, tipo, fecha_desde, fecha_hasta, page, page_size)

    async def buscar_documentos(
        self,
        query: str,
        tipo: Optional[TipoDocumento] = None,
        vinculacion_id: Optional[UUID] = None,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[DocumentoExpediente], int]:
        return await self._docs.buscar(query, tipo, vinculacion_id, page, page_size)

    async def eliminar_documento(self, documento_id: UUID) -> None:
        doc = await self._docs.get(documento_id)
        if not doc:
            raise ValueError("Documento no encontrado")
        await self._storage.delete(doc.s3_key)
        await self._docs.soft_delete(documento_id)

    async def vincular_con_entidad(
        self, documento_id: UUID, entidad_tipo: str, entidad_id: UUID,
    ) -> VinculacionDocumento:
        doc = await self._docs.get(documento_id)
        if not doc:
            raise ValueError("Documento no encontrado")
        vinc = VinculacionDocumento(
            id=uuid4(), tenant_id=self._tenant_id,
            documento_id=documento_id, entidad_tipo=entidad_tipo, entidad_id=entidad_id,
        )
        return await self._vincs.save(vinc)

    async def listar_vinculaciones(self, documento_id: UUID) -> list[VinculacionDocumento]:
        return await self._vincs.listar_por_documento(documento_id)
