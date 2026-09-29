"""Entidad Institucional — FastAPI router."""
from __future__ import annotations
from typing import Optional
from uuid import UUID, uuid4
from fastapi import APIRouter, Depends, Header, HTTPException, UploadFile, File
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession
from ..domain.entities import Entidad
from ..infrastructure.repository import EntidadRepository
from .....core.storage.infrastructure.local_storage import LocalStorageService

class EntidadIn(BaseModel):
    nit: str = Field(..., max_length=20)
    razon_social: str = Field(..., max_length=300)
    representante_legal: Optional[str] = None
    direccion: Optional[str] = None
    telefono: Optional[str] = None
    email: Optional[str] = None

class EntidadOut(BaseModel):
    id: UUID
    nit: str
    razon_social: str
    representante_legal: Optional[str]
    direccion: Optional[str]
    telefono: Optional[str]
    email: Optional[str]
    logo_key: Optional[str]

async def _get_session() -> AsyncSession:  # pragma: no cover
    raise NotImplementedError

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

def create_router() -> APIRouter:
    r = APIRouter(tags=["entidades"])

    @r.post("/entidades", response_model=EntidadOut, status_code=201)
    async def crear(body: EntidadIn,  x_tenant_id: UUID = Depends(_get_tenant_id), session: AsyncSession = Depends(_get_session)):
        repo = EntidadRepository(session)
        e = Entidad(id=uuid4(), tenant_id=x_tenant_id, **body.model_dump())
        await repo.save(e)
        await session.commit()
        return _out(e)

    @r.get("/entidades", response_model=list[EntidadOut])
    async def listar( x_tenant_id: UUID = Depends(_get_tenant_id), session: AsyncSession = Depends(_get_session)):
        repo = EntidadRepository(session)
        items = await repo.listar(x_tenant_id)
        return [_out(e) for e in items]

    @r.put("/entidades/{entidad_id}", response_model=EntidadOut)
    async def actualizar(entidad_id: UUID, body: EntidadIn,  x_tenant_id: UUID = Depends(_get_tenant_id), session: AsyncSession = Depends(_get_session)):
        repo = EntidadRepository(session)
        existing = await repo.get(entidad_id)
        if not existing:
            raise HTTPException(404, "Entidad no encontrada")
        for k, v in body.model_dump().items():
            setattr(existing, k, v)
        await repo.update(existing)
        await session.commit()
        return _out(existing)

    @r.post("/entidades/{entidad_id}/logo")
    async def subir_logo(entidad_id: UUID, file: UploadFile = File(...),  x_tenant_id: UUID = Depends(_get_tenant_id), session: AsyncSession = Depends(_get_session)):
        repo = EntidadRepository(session)
        existing = await repo.get(entidad_id)
        if not existing:
            raise HTTPException(404, "Entidad no encontrada")
        storage = LocalStorageService()
        content = await file.read()
        key = f"{x_tenant_id}/logos/{entidad_id}.png"
        await storage.upload_with_key(key, content, file.content_type or "image/png")
        existing.logo_key = key
        await repo.update(existing)
        await session.commit()
        return {"logo_key": key}

    return r

def _out(e):
    return EntidadOut(id=e.id, nit=e.nit, razon_social=e.razon_social, representante_legal=e.representante_legal, direccion=e.direccion, telefono=e.telefono, email=e.email, logo_key=e.logo_key)
