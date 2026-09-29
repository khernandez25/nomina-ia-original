"""Hoja de Vida — FastAPI router."""
from __future__ import annotations

from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Response, UploadFile, File, status
from sqlalchemy.ext.asyncio import AsyncSession

from ..application.hoja_vida_service import HojaVidaService
from ..application.hoja_vida_pdf import generar_pdf_hoja_vida
from ..infrastructure.repository import (
    CertificacionRepository,
    CompetenciaEmpleadoRepository,
    ExperienciaRepository,
    FormacionRepository,
    NivelEducativoRepository,
    TarjetaRepository,
)
from .....core.storage.infrastructure.local_storage import LocalStorageService, FileValidationError
from .schemas import (
    CertificacionIn,
    CertificacionOut,
    CompetenciaEmpleadoIn,
    CompetenciaEmpleadoOut,
    CumplimientoOut,
    ExperienciaIn,
    ExperienciaOut,
    FormacionIn,
    FormacionOut,
    HojaVidaCompletaOut,
    NivelEducativoIn,
    NivelEducativoOut,
    TarjetaIn,
    TarjetaOut,
)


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


def _get_service(
    session: AsyncSession,
    tenant_id: UUID,
    storage: LocalStorageService | None = None,
) -> HojaVidaService:
    return HojaVidaService(
        formacion_repo=FormacionRepository(session),
        experiencia_repo=ExperienciaRepository(session),
        tarjeta_repo=TarjetaRepository(session),
        competencia_repo=CompetenciaEmpleadoRepository(session),
        certificacion_repo=CertificacionRepository(session),
        nivel_repo=NivelEducativoRepository(session),
        storage=storage or LocalStorageService(),
        tenant_id=tenant_id,
    )


def create_router() -> APIRouter:
    router = APIRouter(tags=["hoja-vida"])

    # ── Nivel Educativo (catálogo) ─────────────────────────────

    @router.get("/niveles-educativos", response_model=list[NivelEducativoOut])
    async def listar_niveles(
        x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        repo = NivelEducativoRepository(session)
        items = await repo.listar(x_tenant_id)
        return [NivelEducativoOut(id=i.id, nombre=i.nombre, orden=i.orden, activo=i.activo) for i in items]

    @router.post("/niveles-educativos", response_model=NivelEducativoOut, status_code=201)
    async def crear_nivel(
        body: NivelEducativoIn,
        x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        from uuid import uuid4
        from ..domain.entities import NivelEducativo
        repo = NivelEducativoRepository(session)
        entity = NivelEducativo(id=uuid4(), tenant_id=x_tenant_id, nombre=body.nombre, orden=body.orden, activo=body.activo)
        await repo.save(entity)
        await session.commit()
        return NivelEducativoOut(id=entity.id, nombre=entity.nombre, orden=entity.orden, activo=entity.activo)

    # ── Formación ──────────────────────────────────────────────

    @router.post("/hoja-vida/{persona_id}/formacion", response_model=FormacionOut, status_code=201)
    async def crear_formacion(
        persona_id: UUID,
        body: FormacionIn,
        x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        svc = _get_service(session, x_tenant_id)
        try:
            result = await svc.registrar_formacion(persona_id, body.model_dump())
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
        await session.commit()
        return _formacion_out(result)

    @router.get("/hoja-vida/{persona_id}/formacion", response_model=list[FormacionOut])
    async def listar_formacion(
        persona_id: UUID,
        x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        svc = _get_service(session, x_tenant_id)
        items = await svc.listar_formacion(persona_id)
        return [_formacion_out(i) for i in items]

    @router.put("/hoja-vida/{persona_id}/formacion/{formacion_id}", response_model=FormacionOut)
    async def actualizar_formacion(
        persona_id: UUID,
        formacion_id: UUID,
        body: FormacionIn,
        x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        svc = _get_service(session, x_tenant_id)
        try:
            result = await svc.actualizar_formacion(formacion_id, body.model_dump())
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
        await session.commit()
        return _formacion_out(result)

    @router.delete("/hoja-vida/{persona_id}/formacion/{formacion_id}", status_code=204)
    async def eliminar_formacion(
        persona_id: UUID,
        formacion_id: UUID,
        x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        svc = _get_service(session, x_tenant_id)
        await svc.eliminar_formacion(formacion_id)
        await session.commit()

    # ── Experiencia ────────────────────────────────────────────

    @router.post("/hoja-vida/{persona_id}/experiencia", response_model=ExperienciaOut, status_code=201)
    async def crear_experiencia(
        persona_id: UUID,
        body: ExperienciaIn,
        x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        svc = _get_service(session, x_tenant_id)
        try:
            result = await svc.registrar_experiencia(persona_id, body.model_dump())
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
        await session.commit()
        return _experiencia_out(result)

    @router.get("/hoja-vida/{persona_id}/experiencia", response_model=list[ExperienciaOut])
    async def listar_experiencia(
        persona_id: UUID,
        x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        svc = _get_service(session, x_tenant_id)
        items = await svc.listar_experiencia(persona_id)
        return [_experiencia_out(i) for i in items]

    # ── Tarjeta Profesional ────────────────────────────────────

    @router.post("/hoja-vida/{persona_id}/tarjeta-profesional", response_model=TarjetaOut, status_code=201)
    async def crear_tarjeta(
        persona_id: UUID,
        body: TarjetaIn,
        x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        svc = _get_service(session, x_tenant_id)
        try:
            result = await svc.registrar_tarjeta(persona_id, body.model_dump())
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e))
        await session.commit()
        return _tarjeta_out(result)

    @router.get("/hoja-vida/{persona_id}/tarjeta-profesional", response_model=TarjetaOut | None)
    async def obtener_tarjeta(
        persona_id: UUID,
        x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        svc = _get_service(session, x_tenant_id)
        repo = TarjetaRepository(session)
        result = await repo.obtener(persona_id)
        return _tarjeta_out(result) if result else None

    # ── Competencias ───────────────────────────────────────────

    @router.post("/hoja-vida/{persona_id}/competencias", response_model=CompetenciaEmpleadoOut, status_code=201)
    async def crear_competencia(
        persona_id: UUID,
        body: CompetenciaEmpleadoIn,
        x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        svc = _get_service(session, x_tenant_id)
        result = await svc.registrar_competencia(persona_id, body.model_dump())
        await session.commit()
        return _competencia_out(result)

    @router.get("/hoja-vida/{persona_id}/competencias", response_model=list[CompetenciaEmpleadoOut])
    async def listar_competencias(
        persona_id: UUID,
        x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        svc = _get_service(session, x_tenant_id)
        items = await svc.listar_competencias(persona_id)
        return [_competencia_out(i) for i in items]

    # ── Certificaciones ────────────────────────────────────────

    @router.post("/hoja-vida/{persona_id}/certificaciones", response_model=CertificacionOut, status_code=201)
    async def crear_certificacion(
        persona_id: UUID,
        body: CertificacionIn,
        x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        svc = _get_service(session, x_tenant_id)
        result = await svc.registrar_certificacion(persona_id, body.model_dump())
        await session.commit()
        return _certificacion_out(result)

    @router.get("/hoja-vida/{persona_id}/certificaciones", response_model=list[CertificacionOut])
    async def listar_certificaciones(
        persona_id: UUID,
        x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        repo = CertificacionRepository(session)
        items = await repo.listar(persona_id)
        return [_certificacion_out(i) for i in items]

    # ── Foto ───────────────────────────────────────────────────

    @router.post("/hoja-vida/{persona_id}/foto")
    async def subir_foto(
        persona_id: UUID,
        file: UploadFile = File(...),
        x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        svc = _get_service(session, x_tenant_id)
        content = await file.read()
        try:
            url = await svc.subir_foto(persona_id, content, file.content_type or "image/jpeg")
        except FileValidationError as e:
            raise HTTPException(status_code=400, detail=str(e))
        return {"foto_url": url}

    @router.get("/hoja-vida/{persona_id}/foto")
    async def obtener_foto(
        persona_id: UUID,
        x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        svc = _get_service(session, x_tenant_id)
        content, content_type = await svc.descargar_foto(persona_id)
        if content is None:
            raise HTTPException(status_code=404, detail="Sin foto")
        return Response(content=content, media_type=content_type)

    # ── Hoja de Vida Completa ──────────────────────────────────

    @router.get("/hoja-vida/{persona_id}/completa", response_model=HojaVidaCompletaOut)
    async def obtener_completa(
        persona_id: UUID,
        x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        from .....modules.m01_maestros.infrastructure.persona_repository import PersonaRepository
        persona_repo = PersonaRepository(session, x_tenant_id)
        persona = await persona_repo.get_domain(persona_id)
        if not persona:
            raise HTTPException(status_code=404, detail="Persona no encontrada")

        svc = _get_service(session, x_tenant_id)
        hv = await svc.obtener_hoja_vida_completa(
            persona_id, persona.nombres, persona.apellidos, persona.cedula,
        )
        return _hoja_vida_completa_out(hv)

    # ── PDF ────────────────────────────────────────────────────

    @router.get("/hoja-vida/{persona_id}/pdf")
    async def descargar_pdf(
        persona_id: UUID,
        x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        from .....modules.m01_maestros.infrastructure.persona_repository import PersonaRepository
        persona_repo = PersonaRepository(session, x_tenant_id)
        persona = await persona_repo.get_domain(persona_id)
        if not persona:
            raise HTTPException(status_code=404, detail="Persona no encontrada")

        svc = _get_service(session, x_tenant_id)
        hv = await svc.obtener_hoja_vida_completa(
            persona_id, persona.nombres, persona.apellidos, persona.cedula,
        )
        pdf_bytes = generar_pdf_hoja_vida(hv)
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="HV_{persona.cedula}_{__import__("datetime").date.today().isoformat()}.pdf"'},
        )

    # ── Cumplimiento ───────────────────────────────────────────

    @router.get("/hoja-vida/{persona_id}/cumplimiento/{cargo_id}", response_model=CumplimientoOut)
    async def validar_cumplimiento(
        persona_id: UUID,
        cargo_id: UUID,
        x_tenant_id: UUID = Depends(_get_tenant_id),
        session: AsyncSession = Depends(_get_session),
    ):
        svc = _get_service(session, x_tenant_id)
        result = await svc.validar_cumplimiento_cargo(persona_id, cargo_id)
        return CumplimientoOut(
            estado=result.estado,
            brechas=[{"tipo": b.tipo, "requerido": b.requerido, "actual": b.actual, "detalle": b.detalle} for b in result.brechas],
            equivalencias_aplicadas=[{"descripcion": e.descripcion, "resultado": e.resultado} for e in result.equivalencias_aplicadas],
        )

    return router


# ── Helpers ────────────────────────────────────────────────────────────

def _formacion_out(e):
    return FormacionOut(
        id=e.id, persona_id=e.persona_id, titulo=e.titulo, institucion=e.institucion,
        nivel_educativo_id=e.nivel_educativo_id, fecha_grado=e.fecha_grado, snies=e.snies,
        modalidad=e.modalidad, duracion_semestres=e.duracion_semestres, pais=e.pais,
        adjunto_diploma_key=e.adjunto_diploma_key, en_curso=e.en_curso,
    )

def _experiencia_out(e):
    return ExperienciaOut(
        id=e.id, persona_id=e.persona_id, cargo=e.cargo, entidad=e.entidad,
        tipo=e.tipo, fecha_desde=e.fecha_desde, fecha_hasta=e.fecha_hasta,
        funciones=e.funciones, es_actual=e.es_actual, meses=e.meses_experiencia(),
    )

def _tarjeta_out(e):
    return TarjetaOut(
        id=e.id, persona_id=e.persona_id, numero=e.numero,
        entidad_expedidora=e.entidad_expedidora, fecha_expedicion=e.fecha_expedicion,
        vigencia_hasta=e.vigencia_hasta, vencida=e.vencida,
    )

def _competencia_out(e):
    return CompetenciaEmpleadoOut(
        id=e.id, persona_id=e.persona_id, competencia_id=e.competencia_id,
        nivel_dominio=e.nivel_dominio, certificacion_asociada_id=e.certificacion_asociada_id,
    )

def _certificacion_out(e):
    return CertificacionOut(
        id=e.id, persona_id=e.persona_id, nombre=e.nombre,
        entidad_certificadora=e.entidad_certificadora, fecha_obtencion=e.fecha_obtencion,
        vigencia_hasta=e.vigencia_hasta, vencida=e.vencida,
    )

def _hoja_vida_completa_out(hv):
    return HojaVidaCompletaOut(
        persona_id=hv.persona_id, nombres=hv.nombres, apellidos=hv.apellidos, cedula=hv.cedula,
        foto_url=hv.foto_url,
        formacion=[_formacion_out(f) for f in hv.formacion],
        experiencia=[_experiencia_out(e) for e in hv.experiencia],
        tarjeta_profesional=_tarjeta_out(hv.tarjeta_profesional) if hv.tarjeta_profesional else None,
        competencias=[_competencia_out(c) for c in hv.competencias],
        certificaciones=[_certificacion_out(c) for c in hv.certificaciones],
        total_meses_experiencia=hv.total_meses_experiencia,
        total_meses_experiencia_publica=hv.total_meses_experiencia_publica,
        total_meses_experiencia_privada=hv.total_meses_experiencia_privada,
        nivel_educativo_maximo=NivelEducativoOut(
            id=hv.nivel_educativo_maximo.id, nombre=hv.nivel_educativo_maximo.nombre,
            orden=hv.nivel_educativo_maximo.orden, activo=hv.nivel_educativo_maximo.activo,
        ) if hv.nivel_educativo_maximo else None,
    )
