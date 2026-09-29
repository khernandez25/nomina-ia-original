"""M01 — Router FastAPI mínimo /maestros/personas.

Valida el stack: Pydantic v2 → AsyncSession → Repository → ORM → DB.
El tenant_id se obtiene del header ``X-Tenant-Id`` (en producción vendría del JWT
via TenantMiddleware).
"""
from __future__ import annotations

from datetime import date
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from datetime import date as DateType
from decimal import Decimal
from uuid import uuid4

from ..domain.entities import (
    Cargo,
    EmpleadoPersona,
    NivelCargo,
    RegimenPensional,
    TipoDocumento,
    Vinculacion,
    VinculacionEstado,
)
from ..domain.exceptions import (
    CargoVigenciaInvalidError,
    CedulaInvalidError,
    FechaRetiroInvalidError,
    TransicionEstadoInvalidError,
)
from ..infrastructure.cargo_repository import CargoRepository, VinculacionRepository
from ..infrastructure.persona_repository import PersonaRepository


class PersonaIn(BaseModel):
    cedula: str = Field(..., min_length=1, max_length=20)
    tipo_documento: TipoDocumento
    nombres: str
    apellidos: str
    fecha_nacimiento: date
    genero: str
    # Contacto y demografía (opcionales — extensión 0017)
    email: str | None = None
    telefono: str | None = None
    direccion: str | None = None
    ciudad_residencia: str | None = None
    estado_civil: str | None = None
    nivel_educativo: str | None = None
    profesion: str | None = None
    discapacidad: bool = False
    foto_url: str | None = None


class PersonaOut(BaseModel):
    id: UUID
    cedula: str
    tipo_documento: TipoDocumento
    nombres: str
    apellidos: str
    fecha_nacimiento: date
    genero: str
    email: str | None = None
    telefono: str | None = None
    direccion: str | None = None
    ciudad_residencia: str | None = None
    estado_civil: str | None = None
    nivel_educativo: str | None = None
    profesion: str | None = None
    discapacidad: bool = False
    foto_url: str | None = None


async def _get_session() -> AsyncSession:  # pragma: no cover — override in tests/main
    raise NotImplementedError("session dependency must be overridden")


async def _get_tenant_id(x_tenant_id: str | None = Header(default=None)) -> UUID:
    # Prefer TenantContext (set by JWTAuthMiddleware); fallback al header.
    from ....core.tenant.domain.tenant_context import TenantContext
    ctx = TenantContext.current()
    if ctx is not None and ctx.tenant_id is not None:
        return ctx.tenant_id
    if x_tenant_id is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "X-Tenant-Id requerido")
    try:
        return UUID(x_tenant_id)
    except ValueError:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "X-Tenant-Id inválido")


def create_router() -> APIRouter:
    router = APIRouter(prefix="/maestros", tags=["maestros"])

    @router.post(
        "/personas",
        response_model=PersonaOut,
        status_code=status.HTTP_201_CREATED,
    )
    async def crear_persona(
        body: PersonaIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> PersonaOut:
        try:
            persona = EmpleadoPersona.new(
                cedula=body.cedula,
                tipo_doc=body.tipo_documento,
                nombres=body.nombres,
                apellidos=body.apellidos,
                fecha_nacimiento=body.fecha_nacimiento,
                genero=body.genero,
            )
        except CedulaInvalidError as exc:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc))
        repo = PersonaRepository(session, tenant_id)
        existing = await repo.get_by_cedula(body.cedula)
        if existing is not None:
            raise HTTPException(status.HTTP_409_CONFLICT, "cédula ya registrada")
        extras = body.model_dump(
            exclude={"cedula", "tipo_documento", "nombres", "apellidos", "fecha_nacimiento", "genero"}
        )
        row = await repo.add(persona, extras=extras)
        await session.commit()
        return PersonaOut(**row)

    @router.patch("/personas/{persona_id}", response_model=PersonaOut)
    async def actualizar_persona(
        persona_id: UUID,
        body: PersonaIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> PersonaOut:
        repo = PersonaRepository(session, tenant_id)
        row = await repo.update_extras(persona_id, body.model_dump(exclude={"cedula", "tipo_documento"}))
        if row is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "persona no encontrada")
        await session.commit()
        return PersonaOut(**row)

    @router.get("/personas/{persona_id}", response_model=PersonaOut)
    async def obtener_persona(
        persona_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> PersonaOut:
        repo = PersonaRepository(session, tenant_id)
        persona = await repo.get(persona_id)
        if persona is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "persona no encontrada")
        return PersonaOut(**persona)

    @router.get("/personas", response_model=list[PersonaOut])
    async def listar_personas(
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
        limit: int = Query(default=100, ge=1, le=500),
        offset: int = Query(default=0, ge=0, le=100000),
    ) -> list[PersonaOut]:
        repo = PersonaRepository(session, tenant_id)
        personas = await repo.list_all(limit=limit, offset=offset)
        return [PersonaOut(**p) for p in personas]

    # ---------- Cargos ----------

    @router.post("/cargos", response_model=CargoOut, status_code=status.HTTP_201_CREATED)
    async def crear_cargo(
        body: CargoIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> CargoOut:
        try:
            cargo = Cargo(
                id=uuid4(),
                tenant_id=tenant_id,
                codigo=body.codigo,
                denominacion=body.denominacion,
                nivel=body.nivel,
                grado_salarial=body.grado_salarial,
                asignacion_basica=Decimal(str(body.asignacion_basica)),
                clase_riesgo_arl=body.clase_riesgo_arl,
                vigencia_desde=body.vigencia_desde,
                vigencia_hasta=body.vigencia_hasta,
            )
        except CargoVigenciaInvalidError as exc:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc))
        repo = CargoRepository(session, tenant_id)
        await repo.add(cargo)
        await session.commit()
        return _cargo_out(cargo)

    @router.get("/cargos", response_model=list[CargoOut])
    async def listar_cargos(
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> list[CargoOut]:
        repo = CargoRepository(session, tenant_id)
        return [_cargo_out(c) for c in await repo.list_all()]

    @router.get("/cargos/{cargo_id}", response_model=CargoOut)
    async def obtener_cargo(
        cargo_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> CargoOut:
        repo = CargoRepository(session, tenant_id)
        cargo = await repo.get(cargo_id)
        if cargo is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "cargo no encontrado")
        return _cargo_out(cargo)

    # ---------- Vinculaciones ----------

    @router.post(
        "/vinculaciones",
        response_model=VinculacionOut,
        status_code=status.HTTP_201_CREATED,
    )
    async def crear_vinculacion(
        body: VinculacionIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> VinculacionOut:
        # Validar que persona y cargo existen y son del tenant
        persona_repo = PersonaRepository(session, tenant_id)
        if await persona_repo.get(body.persona_id) is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "persona no encontrada")
        cargo_repo = CargoRepository(session, tenant_id)
        if await cargo_repo.get(body.cargo_id) is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "cargo no encontrado")

        v = Vinculacion(
            id=uuid4(),
            tenant_id=tenant_id,
            persona_id=body.persona_id,
            cargo_id=body.cargo_id,
            tipo_nomina_id=body.tipo_nomina_id,
            fecha_ingreso=body.fecha_ingreso,
            regimen_pensional=body.regimen_pensional,
            afp_codigo=body.afp_codigo,
            eps_codigo=body.eps_codigo,
            cuenta_bancaria=body.cuenta_bancaria,
            banco_codigo=body.banco_codigo,
        )
        repo = VinculacionRepository(session, tenant_id)
        from decimal import Decimal as _D
        extras = body.model_dump(exclude={
            "persona_id", "cargo_id", "tipo_nomina_id", "fecha_ingreso",
            "regimen_pensional", "afp_codigo", "eps_codigo", "cuenta_bancaria", "banco_codigo",
        })
        if extras.get("salario_base") is not None:
            extras["salario_base"] = _D(str(extras["salario_base"]))
        d = await repo.add(v, extras=extras)
        await session.commit()
        return VinculacionOut(**d)

    @router.get("/vinculaciones", response_model=list[VinculacionOut])
    async def listar_vinculaciones(
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
        persona_id: UUID | None = None,
    ) -> list[VinculacionOut]:
        repo = VinculacionRepository(session, tenant_id)
        items = (
            await repo.list_by_persona(persona_id)
            if persona_id
            else await repo.list_all()
        )
        return [VinculacionOut(**d) for d in items]

    @router.get("/vinculaciones/{vinc_id}", response_model=VinculacionOut)
    async def obtener_vinculacion(
        vinc_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> VinculacionOut:
        repo = VinculacionRepository(session, tenant_id)
        d = await repo.get_dict(vinc_id)
        if d is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "vinculación no encontrada")
        return VinculacionOut(**d)

    @router.patch("/vinculaciones/{vinc_id}", response_model=VinculacionOut)
    async def actualizar_vinculacion(
        vinc_id: UUID,
        body: VinculacionIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> VinculacionOut:
        from decimal import Decimal as _D
        repo = VinculacionRepository(session, tenant_id)
        data = body.model_dump(exclude={"persona_id", "fecha_ingreso"}, exclude_none=False)
        if data.get("salario_base") is not None:
            data["salario_base"] = _D(str(data["salario_base"]))
        updated = await repo.update_fields(vinc_id, data)
        if updated is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "vinculación no encontrada")
        await session.commit()
        return VinculacionOut(**updated)

    @router.post("/vinculaciones/{vinc_id}/activar", response_model=VinculacionOut)
    async def activar_vinculacion(
        vinc_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> VinculacionOut:
        repo = VinculacionRepository(session, tenant_id)
        v = await repo.get(vinc_id)
        if v is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "vinculación no encontrada")
        try:
            v.activate()
        except TransicionEstadoInvalidError as exc:
            raise HTTPException(status.HTTP_409_CONFLICT, str(exc))
        await repo.update_estado(v)
        # Leer antes de comprometer: SET LOCAL app.tenant_id (RLS) solo dura
        # mientras la transacción sigue abierta — tras el commit, la
        # siguiente consulta filtrada por tenant ya no ve nada (auditoría
        # descubierta corriendo la app localmente).
        out = VinculacionOut(**(await repo.get_dict(vinc_id)))
        await session.commit()
        return out

    @router.post("/vinculaciones/{vinc_id}/retirar", response_model=VinculacionOut)
    async def retirar_vinculacion(
        vinc_id: UUID,
        body: RetiroIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> VinculacionOut:
        repo = VinculacionRepository(session, tenant_id)
        v = await repo.get(vinc_id)
        if v is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "vinculación no encontrada")
        try:
            v.retirar(body.fecha_retiro, body.motivo)
        except (TransicionEstadoInvalidError, FechaRetiroInvalidError) as exc:
            raise HTTPException(status.HTTP_409_CONFLICT, str(exc))
        await repo.update_estado(v)
        out = VinculacionOut(**(await repo.get_dict(vinc_id)))
        await session.commit()
        return out

    # ---------- Beneficiarios familiares / conceptos / documentos ----------
    _wire_extras_endpoints(router)

    return router


# ---------------- Schemas Pydantic ----------------


class CargoIn(BaseModel):
    codigo: str
    denominacion: str
    nivel: NivelCargo
    grado_salarial: str
    asignacion_basica: float
    clase_riesgo_arl: str = Field(default="I")
    vigencia_desde: DateType
    vigencia_hasta: DateType | None = None


class CargoOut(BaseModel):
    id: UUID
    codigo: str
    denominacion: str
    nivel: NivelCargo
    grado_salarial: str
    asignacion_basica: float
    clase_riesgo_arl: str
    vigencia_desde: DateType
    vigencia_hasta: DateType | None


def _cargo_out(c: Cargo) -> CargoOut:
    return CargoOut(
        id=c.id,
        codigo=c.codigo,
        denominacion=c.denominacion,
        nivel=c.nivel,
        grado_salarial=c.grado_salarial,
        asignacion_basica=float(c.asignacion_basica),
        clase_riesgo_arl=c.clase_riesgo_arl,
        vigencia_desde=c.vigencia_desde,
        vigencia_hasta=c.vigencia_hasta,
    )


class VinculacionIn(BaseModel):
    persona_id: UUID
    cargo_id: UUID
    tipo_nomina_id: UUID
    fecha_ingreso: DateType
    regimen_pensional: RegimenPensional
    afp_codigo: str
    eps_codigo: str
    cuenta_bancaria: str
    banco_codigo: str
    # 0017 — extensiones contractuales
    tipo_contrato: str = "INDEFINIDO"
    fecha_fin_contrato: DateType | None = None
    salario_integral: bool = False
    salario_base: float | None = None
    arl_codigo: str | None = None
    ccf_codigo: str | None = None
    fondo_cesantias_codigo: str | None = None
    tipo_jornada: str = "TIEMPO_COMPLETO"
    horas_semanales: int = 44
    centro_costo: str | None = None
    sede: str | None = None
    auxilio_transporte_aplica: bool = True
    fecha_antiguedad_reconocida: DateType | None = None
    sindicato_id: UUID | None = None
    jefe_vinculacion_id: UUID | None = None


class VinculacionOut(BaseModel):
    id: UUID
    persona_id: UUID
    cargo_id: UUID
    tipo_nomina_id: UUID
    fecha_ingreso: DateType
    fecha_retiro: DateType | None
    motivo_retiro: str | None
    estado: VinculacionEstado
    regimen_pensional: RegimenPensional
    afp_codigo: str
    eps_codigo: str
    cuenta_bancaria: str
    banco_codigo: str
    tipo_contrato: str
    fecha_fin_contrato: DateType | None
    salario_integral: bool
    salario_base: float | None
    arl_codigo: str | None
    ccf_codigo: str | None
    fondo_cesantias_codigo: str | None
    tipo_jornada: str
    horas_semanales: int
    centro_costo: str | None
    sede: str | None
    auxilio_transporte_aplica: bool
    fecha_antiguedad_reconocida: DateType | None
    sindicato_id: UUID | None
    jefe_vinculacion_id: UUID | None


def _vinc_out_dict(d: dict) -> VinculacionOut:
    return VinculacionOut(**d)


def _vinc_out(v: Vinculacion) -> VinculacionOut:
    """Salida cuando solo se tiene la entidad de dominio (sin extras)."""
    return VinculacionOut(
        id=v.id,
        persona_id=v.persona_id,
        cargo_id=v.cargo_id,
        tipo_nomina_id=v.tipo_nomina_id,
        fecha_ingreso=v.fecha_ingreso,
        fecha_retiro=v.fecha_retiro,
        motivo_retiro=v.motivo_retiro,
        estado=v.estado,
        regimen_pensional=v.regimen_pensional,
        afp_codigo=v.afp_codigo,
        eps_codigo=v.eps_codigo,
        cuenta_bancaria=v.cuenta_bancaria,
        banco_codigo=v.banco_codigo,
        tipo_contrato="INDEFINIDO",
        fecha_fin_contrato=None,
        salario_integral=False,
        salario_base=None,
        arl_codigo=None,
        ccf_codigo=None,
        fondo_cesantias_codigo=None,
        tipo_jornada="TIEMPO_COMPLETO",
        horas_semanales=44,
        centro_costo=None,
        sede=None,
        auxilio_transporte_aplica=True,
        fecha_antiguedad_reconocida=None,
        sindicato_id=None,
        jefe_vinculacion_id=None,
    )


class RetiroIn(BaseModel):
    fecha_retiro: DateType
    motivo: str


# ---------------- Historia (cargos + salarios) ----------------


class CambioCargoIn(BaseModel):
    cargo_id: UUID
    fecha_efectiva: DateType
    motivo: str = "PROMOCION"


class CambioSalarioIn(BaseModel):
    nuevo_salario: float
    fecha_efectiva: DateType
    motivo: str = "AUMENTO_VOLUNTARIO"
    acto_soporte: str | None = None


class HistoriaCargoOut(BaseModel):
    id: UUID
    cargo_id: UUID
    desde: DateType
    hasta: DateType | None
    motivo: str


class HistoriaSalarioOut(BaseModel):
    id: UUID
    salario: float
    desde: DateType
    hasta: DateType | None
    motivo: str
    acto_soporte: str | None


class HistoriaCompletaOut(BaseModel):
    cargos: list[HistoriaCargoOut]
    salarios: list[HistoriaSalarioOut]


# ---------------- Beneficiarios / Conceptos / Documentos ----------------


class BeneficiarioIn(BaseModel):
    tipo: str
    nombres: str
    documento: str | None = None
    fecha_nacimiento: DateType | None = None
    genero: str | None = None
    convive: bool = True
    dependencia_economica: bool = True
    aplica_subsidio_ccf: bool = False
    aplica_eps: bool = False
    aplica_sustitucion_pensional: bool = False


class BeneficiarioOut(BeneficiarioIn):
    id: UUID
    vinculacion_id: UUID


class ConceptoEmpleadoIn(BaseModel):
    concept_code: str
    valor: float
    vigencia_desde: DateType
    vigencia_hasta: DateType | None = None
    recurrente: bool = True
    nota: str | None = None


class ConceptoEmpleadoOut(ConceptoEmpleadoIn):
    id: UUID
    vinculacion_id: UUID


class DocumentoIn(BaseModel):
    tipo: str
    nombre: str
    url: str
    hash_sha256: str | None = None
    size_bytes: int | None = None


class DocumentoOut(DocumentoIn):
    id: UUID
    vinculacion_id: UUID


def _wire_extras_endpoints(router: APIRouter) -> None:
    """Endpoints CRUD para beneficiarios, conceptos individuales y documentos."""
    from decimal import Decimal as _D
    from uuid import uuid4 as _uuid4
    from sqlalchemy import select as _select
    from ..infrastructure.empleado_extras_orm import (
        BeneficiarioFamiliarModel,
        ConceptoEmpleadoModel,
        DocumentoEmpleadoModel,
    )

    # ----- Beneficiarios familiares -----

    @router.get(
        "/vinculaciones/{vinc_id}/beneficiarios",
        response_model=list[BeneficiarioOut],
    )
    async def listar_beneficiarios(
        vinc_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        stmt = _select(BeneficiarioFamiliarModel).where(
            BeneficiarioFamiliarModel.tenant_id == tenant_id,
            BeneficiarioFamiliarModel.vinculacion_id == vinc_id,
        )
        res = await session.execute(stmt)
        return [BeneficiarioOut(
            id=r.id, vinculacion_id=r.vinculacion_id, tipo=r.tipo,
            nombres=r.nombres, documento=r.documento, fecha_nacimiento=r.fecha_nacimiento,
            genero=r.genero, convive=r.convive, dependencia_economica=r.dependencia_economica,
            aplica_subsidio_ccf=r.aplica_subsidio_ccf, aplica_eps=r.aplica_eps,
            aplica_sustitucion_pensional=r.aplica_sustitucion_pensional,
        ) for r in res.scalars()]

    @router.post(
        "/vinculaciones/{vinc_id}/beneficiarios",
        response_model=BeneficiarioOut,
        status_code=status.HTTP_201_CREATED,
    )
    async def crear_beneficiario(
        vinc_id: UUID,
        body: BeneficiarioIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        row = BeneficiarioFamiliarModel(
            id=_uuid4(), tenant_id=tenant_id, vinculacion_id=vinc_id,
            **body.model_dump(),
        )
        session.add(row)
        await session.commit()
        return BeneficiarioOut(
            id=row.id, vinculacion_id=row.vinculacion_id, tipo=row.tipo,
            nombres=row.nombres, documento=row.documento, fecha_nacimiento=row.fecha_nacimiento,
            genero=row.genero, convive=row.convive, dependencia_economica=row.dependencia_economica,
            aplica_subsidio_ccf=row.aplica_subsidio_ccf, aplica_eps=row.aplica_eps,
            aplica_sustitucion_pensional=row.aplica_sustitucion_pensional,
        )

    @router.delete(
        "/vinculaciones/{vinc_id}/beneficiarios/{ben_id}",
        status_code=status.HTTP_204_NO_CONTENT,
    )
    async def eliminar_beneficiario(
        vinc_id: UUID,
        ben_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        row = await session.get(BeneficiarioFamiliarModel, ben_id)
        if row and row.tenant_id == tenant_id and row.vinculacion_id == vinc_id:
            await session.delete(row)
            await session.commit()
        return None

    # ----- Conceptos individuales -----

    @router.get(
        "/vinculaciones/{vinc_id}/conceptos",
        response_model=list[ConceptoEmpleadoOut],
    )
    async def listar_conceptos_emp(
        vinc_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        stmt = _select(ConceptoEmpleadoModel).where(
            ConceptoEmpleadoModel.tenant_id == tenant_id,
            ConceptoEmpleadoModel.vinculacion_id == vinc_id,
        )
        res = await session.execute(stmt)
        return [ConceptoEmpleadoOut(
            id=r.id, vinculacion_id=r.vinculacion_id, concept_code=r.concept_code,
            valor=float(r.valor), vigencia_desde=r.vigencia_desde,
            vigencia_hasta=r.vigencia_hasta, recurrente=r.recurrente, nota=r.nota,
        ) for r in res.scalars()]

    @router.post(
        "/vinculaciones/{vinc_id}/conceptos",
        response_model=ConceptoEmpleadoOut,
        status_code=status.HTTP_201_CREATED,
    )
    async def crear_concepto_emp(
        vinc_id: UUID,
        body: ConceptoEmpleadoIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        row = ConceptoEmpleadoModel(
            id=_uuid4(), tenant_id=tenant_id, vinculacion_id=vinc_id,
            concept_code=body.concept_code, valor=_D(str(body.valor)),
            vigencia_desde=body.vigencia_desde, vigencia_hasta=body.vigencia_hasta,
            recurrente=body.recurrente, nota=body.nota,
        )
        session.add(row)
        await session.commit()
        return ConceptoEmpleadoOut(
            id=row.id, vinculacion_id=row.vinculacion_id, concept_code=row.concept_code,
            valor=float(row.valor), vigencia_desde=row.vigencia_desde,
            vigencia_hasta=row.vigencia_hasta, recurrente=row.recurrente, nota=row.nota,
        )

    @router.delete(
        "/vinculaciones/{vinc_id}/conceptos/{concepto_id}",
        status_code=status.HTTP_204_NO_CONTENT,
    )
    async def eliminar_concepto_emp(
        vinc_id: UUID,
        concepto_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        row = await session.get(ConceptoEmpleadoModel, concepto_id)
        if row and row.tenant_id == tenant_id and row.vinculacion_id == vinc_id:
            await session.delete(row)
            await session.commit()
        return None

    # ----- Documentos -----

    @router.get(
        "/vinculaciones/{vinc_id}/documentos",
        response_model=list[DocumentoOut],
    )
    async def listar_documentos(
        vinc_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        stmt = _select(DocumentoEmpleadoModel).where(
            DocumentoEmpleadoModel.tenant_id == tenant_id,
            DocumentoEmpleadoModel.vinculacion_id == vinc_id,
        )
        res = await session.execute(stmt)
        return [DocumentoOut(
            id=r.id, vinculacion_id=r.vinculacion_id, tipo=r.tipo, nombre=r.nombre,
            url=r.url, hash_sha256=r.hash_sha256, size_bytes=r.size_bytes,
        ) for r in res.scalars()]

    @router.post(
        "/vinculaciones/{vinc_id}/documentos",
        response_model=DocumentoOut,
        status_code=status.HTTP_201_CREATED,
    )
    async def crear_documento(
        vinc_id: UUID,
        body: DocumentoIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        row = DocumentoEmpleadoModel(
            id=_uuid4(), tenant_id=tenant_id, vinculacion_id=vinc_id,
            **body.model_dump(),
        )
        session.add(row)
        await session.commit()
        return DocumentoOut(
            id=row.id, vinculacion_id=row.vinculacion_id, tipo=row.tipo, nombre=row.nombre,
            url=row.url, hash_sha256=row.hash_sha256, size_bytes=row.size_bytes,
        )

    @router.delete(
        "/vinculaciones/{vinc_id}/documentos/{doc_id}",
        status_code=status.HTTP_204_NO_CONTENT,
    )
    async def eliminar_documento(
        vinc_id: UUID,
        doc_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        row = await session.get(DocumentoEmpleadoModel, doc_id)
        if row and row.tenant_id == tenant_id and row.vinculacion_id == vinc_id:
            await session.delete(row)
            await session.commit()
        return None

    # ----- Historia (cargos + salarios) -----

    from ..infrastructure.historia_repository import HistoriaRepository
    from ..infrastructure.cargo_repository import VinculacionRepository, CargoRepository
    from decimal import Decimal as _Dec

    @router.get(
        "/vinculaciones/{vinc_id}/historia",
        response_model=HistoriaCompletaOut,
    )
    async def historia_vinculacion(
        vinc_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        repo = HistoriaRepository(session, tenant_id)
        cargos = await repo.listar_cargos(vinc_id)
        salarios = await repo.listar_salarios(vinc_id)
        return HistoriaCompletaOut(
            cargos=[
                HistoriaCargoOut(id=r.id, cargo_id=r.cargo_id, desde=r.desde, hasta=r.hasta, motivo=r.motivo)
                for r in cargos
            ],
            salarios=[
                HistoriaSalarioOut(
                    id=r.id, salario=float(r.salario), desde=r.desde, hasta=r.hasta,
                    motivo=r.motivo, acto_soporte=r.acto_soporte,
                )
                for r in salarios
            ],
        )

    @router.post(
        "/vinculaciones/{vinc_id}/cambio-cargo",
        response_model=VinculacionOut,
    )
    async def cambio_cargo(
        vinc_id: UUID,
        body: CambioCargoIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        cr = CargoRepository(session, tenant_id)
        if await cr.get(body.cargo_id) is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "cargo destino no encontrado")
        vr = VinculacionRepository(session, tenant_id)
        d = await vr.get_dict(vinc_id)
        if d is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "vinculación no encontrada")

        repo = HistoriaRepository(session, tenant_id)
        await repo.cerrar_cargo_actual(vinc_id, body.fecha_efectiva)
        await repo.abrir_cargo(vinc_id, body.cargo_id, body.fecha_efectiva, body.motivo)
        await vr.update_fields(vinc_id, {"cargo_id": body.cargo_id})
        out = VinculacionOut(**(await vr.get_dict(vinc_id)))
        await session.commit()
        return out

    @router.post(
        "/vinculaciones/{vinc_id}/cambio-salario",
        response_model=VinculacionOut,
    )
    async def cambio_salario(
        vinc_id: UUID,
        body: CambioSalarioIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        vr = VinculacionRepository(session, tenant_id)
        d = await vr.get_dict(vinc_id)
        if d is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "vinculación no encontrada")

        repo = HistoriaRepository(session, tenant_id)
        await repo.cerrar_salario_actual(vinc_id, body.fecha_efectiva)
        await repo.abrir_salario(
            vinc_id,
            _Dec(str(body.nuevo_salario)),
            body.fecha_efectiva,
            motivo=body.motivo,
            acto_soporte=body.acto_soporte,
        )
        await vr.update_fields(vinc_id, {"salario_base": _Dec(str(body.nuevo_salario))})
        out = VinculacionOut(**(await vr.get_dict(vinc_id)))
        await session.commit()
        return out


get_session_dependency = _get_session
get_tenant_dependency = _get_tenant_id
