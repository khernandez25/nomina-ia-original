"""Expediente Digital — FastAPI router."""
from __future__ import annotations

from datetime import date
from typing import Optional
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Query, UploadFile, File, status
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from ..application.expediente_service import ExpedienteService
from ..domain.entities import TipoDocumento
from ..infrastructure.repository import DocumentoRepository, VinculacionDocumentoRepository
from .....core.storage.infrastructure.local_storage import LocalStorageService, FileValidationError


# ── Schemas ────────────────────────────────────────────────────────────

class DocumentoOut(BaseModel):
    id: UUID
    vinculacion_id: UUID
    tipo_documento: TipoDocumento
    nombre: str
    descripcion: Optional[str]
    fecha_documento: date
    content_type: str
    tamano_bytes: int
    usuario_upload_id: UUID


class DocumentoListOut(BaseModel):
    items: list[DocumentoOut]
    total: int
    page: int
    page_size: int


class VinculacionDocOut(BaseModel):
    id: UUID
    documento_id: UUID
    entidad_tipo: str
    entidad_id: UUID


class VincularIn(BaseModel):
    entidad_tipo: str = Field(..., max_length=50)
    entidad_id: UUID


# ── Router ─────────────────────────────────────────────────────────────

async def _get_session() -> AsyncSession:  # pragma: no cover
    raise NotImplementedError("session dependency must be overridden")

async def _get_tenant_id(x_tenant_id: str | None = Header(default=None)) -> UUID:
    from .....core.tenant.domain.tenant_context import TenantContext
    ctx = TenantContext.current()
    if ctx and ctx.tenant_id:
        return ctx.tenant_id
    if x_tenant_id is None:
        from fastapi import HTTPException
        raise HTTPException(422, "X-Tenant-Id requerido")
    return UUID(x_tenant_id)


def get_session_dependency():
    return _get_session


def _get_service(session: AsyncSession, tenant_id: UUID) -> ExpedienteService:
    return ExpedienteService(
        doc_repo=DocumentoRepository(session),
        vinc_repo=VinculacionDocumentoRepository(session),
        storage=LocalStorageService(),
        tenant_id=tenant_id,
    )


def create_router() -> APIRouter:
    router = APIRouter(tags=["expediente"])

    @router.post("/expediente/{vinculacion_id}/documentos", response_model=DocumentoOut, status_code=201)
    async def subir_documento(
        vinculacion_id: UUID,
        tipo_documento: TipoDocumento = Query(...),
        nombre: str = Query(..., max_length=200),
        fecha_documento: date = Query(...),
        descripcion: Optional[str] = Query(None),
        file: UploadFile = File(...),
         x_tenant_id: UUID = Depends(_get_tenant_id),
        x_user_id: UUID = Header(...),
        session: AsyncSession = Depends(_get_session),
    ):
        svc = _get_service(session, x_tenant_id)
        content = await file.read()
        try:
            doc = await svc.subir_documento(
                vinculacion_id=vinculacion_id,
                tipo_documento=tipo_documento,
                nombre=nombre,
                fecha_documento=fecha_documento,
                archivo=content,
                content_type=file.content_type or "application/octet-stream",
                usuario_upload_id=x_user_id,
                descripcion=descripcion,
            )
        except (ValueError, FileValidationError) as e:
            raise HTTPException(status_code=400, detail=str(e))
        await session.commit()
        return _doc_out(doc)

    @router.get("/expediente/{vinculacion_id}/documentos", response_model=DocumentoListOut)
    async def listar_documentos(
        vinculacion_id: UUID,
        tipo: Optional[TipoDocumento] = Query(None),
        fecha_desde: Optional[date] = Query(None),
        fecha_hasta: Optional[date] = Query(None),
        page: int = Query(1, ge=1),
        page_size: int = Query(20, ge=1, le=100),
         x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        svc = _get_service(session, x_tenant_id)
        items, total = await svc.listar_documentos(vinculacion_id, tipo, fecha_desde, fecha_hasta, page, page_size)
        return DocumentoListOut(items=[_doc_out(d) for d in items], total=total, page=page, page_size=page_size)

    @router.get("/expediente/documentos/{documento_id}", response_model=DocumentoOut)
    async def obtener_documento(
        documento_id: UUID,
         x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        repo = DocumentoRepository(session)
        doc = await repo.get(documento_id)
        if not doc:
            raise HTTPException(status_code=404, detail="Documento no encontrado")
        return _doc_out(doc)

    @router.get("/expediente/documentos/{documento_id}/descargar")
    async def descargar_documento(
        documento_id: UUID,
         x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        svc = _get_service(session, x_tenant_id)
        try:
            content, content_type, filename = await svc.descargar_contenido(documento_id)
        except ValueError as e:
            raise HTTPException(status_code=404, detail=str(e))
        return Response(
            content=content,
            media_type=content_type,
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )

    @router.delete("/expediente/documentos/{documento_id}", status_code=204)
    async def eliminar_documento(
        documento_id: UUID,
         x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        svc = _get_service(session, x_tenant_id)
        try:
            await svc.eliminar_documento(documento_id)
        except ValueError as e:
            raise HTTPException(status_code=404, detail=str(e))
        await session.commit()

    @router.get("/expediente/buscar", response_model=DocumentoListOut)
    async def buscar_documentos(
        query: str = Query(""),
        tipo: Optional[TipoDocumento] = Query(None),
        vinculacion_id: Optional[UUID] = Query(None),
        page: int = Query(1, ge=1),
        page_size: int = Query(20, ge=1, le=100),
         x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        svc = _get_service(session, x_tenant_id)
        items, total = await svc.buscar_documentos(query, tipo, vinculacion_id, page, page_size)
        return DocumentoListOut(items=[_doc_out(d) for d in items], total=total, page=page, page_size=page_size)

    @router.post("/expediente/documentos/{documento_id}/vincular", response_model=VinculacionDocOut, status_code=201)
    async def vincular_entidad(
        documento_id: UUID,
        body: VincularIn,
         x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        svc = _get_service(session, x_tenant_id)
        try:
            vinc = await svc.vincular_con_entidad(documento_id, body.entidad_tipo, body.entidad_id)
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
        await session.commit()
        return VinculacionDocOut(id=vinc.id, documento_id=vinc.documento_id, entidad_tipo=vinc.entidad_tipo, entidad_id=vinc.entidad_id)

    @router.get("/expediente/documentos/{documento_id}/vinculaciones", response_model=list[VinculacionDocOut])
    async def listar_vinculaciones(
        documento_id: UUID,
         x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        svc = _get_service(session, x_tenant_id)
        items = await svc.listar_vinculaciones(documento_id)
        return [VinculacionDocOut(id=v.id, documento_id=v.documento_id, entidad_tipo=v.entidad_tipo, entidad_id=v.entidad_id) for v in items]

    return router


def _doc_out(d):
    return DocumentoOut(
        id=d.id, vinculacion_id=d.vinculacion_id, tipo_documento=d.tipo_documento,
        nombre=d.nombre, descripcion=d.descripcion, fecha_documento=d.fecha_documento,
        content_type=d.content_type, tamano_bytes=d.tamano_bytes,
        usuario_upload_id=d.usuario_upload_id,
    )
