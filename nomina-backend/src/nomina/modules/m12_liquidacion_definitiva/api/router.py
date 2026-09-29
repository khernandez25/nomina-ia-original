"""M12 — Router /liquidacion-definitiva."""
from __future__ import annotations

from datetime import date
from decimal import Decimal
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from ..application.definitiva_service import DefinitivaService, ResumenDefinitiva
from ..application.dian_xml_service import DianXmlService
from ..domain.exceptions import LiquidacionDefinitivaInvalidaError
from ..domain.liquidacion_definitiva import CausalRetiro
from ..infrastructure.definitiva_repository import DefinitivaRepository


class LiquidacionIn(BaseModel):
    vinculacion_id: UUID
    fecha_ingreso: date
    fecha_retiro: date
    causal: CausalRetiro
    salario_base_ultimo: Decimal
    salario_promedio_anual: Decimal
    dias_mora_pago: int = 0


class LiquidacionOut(BaseModel):
    id: UUID
    vinculacion_id: UUID
    fecha_ingreso: date
    fecha_retiro: date
    causal: CausalRetiro
    dias_trabajados: int
    salario_base_liquidacion: Decimal
    cesantias: Decimal
    intereses_cesantias: Decimal
    prima_servicios: Decimal
    vacaciones: Decimal
    indemnizacion_moratoria: Decimal
    total: Decimal


class DianIn(BaseModel):
    nit_empleador: str
    empleado_doc: str
    prefijo: str = "NE"


class DianOut(BaseModel):
    id: UUID
    numero: str
    cune: str
    estado_dian: str


async def _get_session() -> AsyncSession:  # pragma: no cover
    raise NotImplementedError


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
    router = APIRouter(prefix="/liquidacion-definitiva", tags=["liquidacion-definitiva"])

    @router.post("", response_model=LiquidacionOut, status_code=status.HTTP_201_CREATED)
    async def calcular_y_persistir(
        body: LiquidacionIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> LiquidacionOut:
        try:
            resumen = DefinitivaService().calcular(
                vinculacion_id=body.vinculacion_id,
                fecha_ingreso=body.fecha_ingreso,
                fecha_retiro=body.fecha_retiro,
                salario_base_ultimo=body.salario_base_ultimo,
                salario_promedio_anual=body.salario_promedio_anual,
                causal=body.causal,
                dias_mora_pago=body.dias_mora_pago,
            )
        except LiquidacionDefinitivaInvalidaError as exc:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc))
        repo = DefinitivaRepository(session, tenant_id)
        liq_id = await repo.add(resumen, body.causal.value)
        await session.commit()
        return LiquidacionOut(
            id=liq_id,
            vinculacion_id=resumen.vinculacion_id,
            fecha_ingreso=resumen.fecha_ingreso,
            fecha_retiro=resumen.fecha_retiro,
            causal=body.causal,
            dias_trabajados=resumen.dias_trabajados,
            salario_base_liquidacion=resumen.salario_base_liquidacion,
            cesantias=resumen.cesantias,
            intereses_cesantias=resumen.intereses_cesantias,
            prima_servicios=resumen.prima_servicios,
            vacaciones=resumen.vacaciones,
            indemnizacion_moratoria=resumen.indemnizacion_moratoria,
            total=resumen.total,
        )

    @router.post("/{liquidacion_id}/dian", response_model=DianOut)
    async def generar_dian(
        liquidacion_id: UUID,
        body: DianIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> DianOut:
        repo = DefinitivaRepository(session, tenant_id)
        row = await repo.get(liquidacion_id)
        if row is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "liquidación no encontrada")
        resumen = ResumenDefinitiva(
            vinculacion_id=row.vinculacion_id,
            fecha_ingreso=row.fecha_ingreso,
            fecha_retiro=row.fecha_retiro,
            dias_trabajados=row.dias_trabajados,
            salario_base_liquidacion=Decimal(row.salario_base_liquidacion),
            cesantias=Decimal(row.cesantias),
            intereses_cesantias=Decimal(row.intereses_cesantias),
            prima_servicios=Decimal(row.prima_servicios),
            vacaciones=Decimal(row.vacaciones),
            indemnizacion_moratoria=Decimal(row.indemnizacion_moratoria),
            # No se persiste en liquidacion_definitiva y no lo usa DianXmlService;
            # placeholder para satisfacer el constructor de ResumenDefinitiva.
            descuento_dias_adelantados=Decimal("0"),
            total=Decimal(row.total),
        )
        consecutivo = await repo.next_consecutivo()
        svc = DianXmlService(nit_empleador=body.nit_empleador, prefijo=body.prefijo)
        doc = svc.generar_documento(resumen, body.empleado_doc, consecutivo)
        dian_id = await repo.add_dian_doc(liquidacion_id, doc)
        await session.commit()
        return DianOut(
            id=dian_id,
            numero=doc.numero,
            cune=doc.cune,
            estado_dian="PENDIENTE",
        )

    return router


get_session_dependency = _get_session
get_tenant_dependency = _get_tenant_id
