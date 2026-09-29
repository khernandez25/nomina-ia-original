"""M08 — Router /vacaciones."""
from __future__ import annotations

from datetime import date
from decimal import Decimal
from uuid import UUID

from fastapi import APIRouter, Depends, Header, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from ..application.vacaciones_service import VacacionesService
from ..domain.exceptions import (
    NoRegresionSaldoError,
    SaldoInsuficienteError,
    VacacionesPrescritasError,
)
from ..infrastructure.vacaciones_repository import VacacionesRepository


class LibroVacacionesEmpleadoOut(BaseModel):
    vinculacion_id: UUID
    documento: str
    nombres: str
    apellidos: str
    fecha_ingreso: date | None
    dias_causados: Decimal
    dias_disfrutados: int
    dias_pendientes: Decimal
    dias_anticipados: Decimal
    saldo_actual: Decimal
    solicitudes: list["SolicitudOut"]


class SolicitudIn(BaseModel):
    vinculacion_id: UUID
    fecha_inicio: date
    fecha_fin: date
    fecha_pago: date


class SolicitudOut(BaseModel):
    id: UUID
    vinculacion_id: UUID
    fecha_inicio: date
    fecha_fin: date
    fecha_pago: date
    dias_habiles: int
    estado: str


class SolicitudUpdateIn(BaseModel):
    fecha_inicio: date
    fecha_fin: date
    fecha_pago: date


class SaldoOut(BaseModel):
    vinculacion_id: UUID
    dias_disponibles: Decimal


class AjusteSaldoIn(BaseModel):
    vinculacion_id: UUID
    nuevo_total: Decimal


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
    router = APIRouter(prefix="/vacaciones", tags=["vacaciones"])
    svc = VacacionesService()

    @router.get("/solicitudes", response_model=list[SolicitudOut])
    async def listar_solicitudes(
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> list[SolicitudOut]:
        repo = VacacionesRepository(session, tenant_id)
        rows = await repo.list_solicitudes()
        await session.commit()
        return [
            SolicitudOut(
                id=row.id,
                vinculacion_id=row.vinculacion_id,
                fecha_inicio=row.fecha_inicio,
                fecha_fin=row.fecha_fin,
                fecha_pago=row.fecha_pago,
                dias_habiles=row.dias_habiles,
                estado=row.estado,
            )
            for row in rows
        ]

    @router.get("/saldos/{vinculacion_id}", response_model=SaldoOut)
    async def get_saldo(
        vinculacion_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> SaldoOut:
        repo = VacacionesRepository(session, tenant_id)
        saldo = await repo.get_or_create_saldo(vinculacion_id)
        await session.commit()
        return SaldoOut(
            vinculacion_id=saldo.vinculacion_id,
            dias_disponibles=saldo.dias_disponibles,
        )

    @router.post("/saldos/ajustar", response_model=SaldoOut)
    async def ajustar_saldo(
        body: AjusteSaldoIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> SaldoOut:
        repo = VacacionesRepository(session, tenant_id)
        saldo = await repo.get_or_create_saldo(body.vinculacion_id)
        try:
            svc.actualizar_saldo_por_recalculo(saldo, body.nuevo_total)
        except NoRegresionSaldoError as exc:
            raise HTTPException(status.HTTP_409_CONFLICT, str(exc))
        await repo.update_saldo(saldo)
        await session.commit()
        return SaldoOut(
            vinculacion_id=saldo.vinculacion_id,
            dias_disponibles=saldo.dias_disponibles,
        )

    @router.post(
        "/solicitudes",
        response_model=SolicitudOut,
        status_code=status.HTTP_201_CREATED,
    )
    async def crear_solicitud(
        body: SolicitudIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> SolicitudOut:
        repo = VacacionesRepository(session, tenant_id)
        saldo = await repo.get_or_create_saldo(body.vinculacion_id)
        try:
            solicitud = svc.crear_solicitud(
                saldo,
                body.fecha_inicio,
                body.fecha_fin,
                body.fecha_pago,
            )
        except ValueError as exc:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc))
        sid = await repo.add_solicitud(solicitud)
        await session.commit()
        return SolicitudOut(
            id=sid,
            vinculacion_id=solicitud.vinculacion_id,
            fecha_inicio=solicitud.fecha_inicio,
            fecha_fin=solicitud.fecha_fin,
            fecha_pago=solicitud.fecha_pago,
            dias_habiles=solicitud.dias_habiles,
            estado=solicitud.estado.value,
        )

    @router.post("/solicitudes/{solicitud_id}/aprobar", response_model=SolicitudOut)
    async def aprobar_solicitud(
        solicitud_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> SolicitudOut:
        repo = VacacionesRepository(session, tenant_id)
        row = await repo.get_solicitud(solicitud_id)
        if row is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "solicitud no encontrada")
        saldo = await repo.get_or_create_saldo(row.vinculacion_id)
        from ..domain.vacaciones import SolicitudVacaciones, EstadoSolicitud

        sol_dom = SolicitudVacaciones(
            vinculacion_id=row.vinculacion_id,
            fecha_inicio=row.fecha_inicio,
            fecha_fin=row.fecha_fin,
            fecha_pago=row.fecha_pago,
            dias_habiles=row.dias_habiles,
            estado=EstadoSolicitud(row.estado),
        )
        try:
            svc.aprobar(saldo, sol_dom)
        except SaldoInsuficienteError as exc:
            raise HTTPException(status.HTTP_409_CONFLICT, str(exc))
        await repo.update_saldo(saldo)
        await repo.update_estado_solicitud(solicitud_id, EstadoSolicitud.APROBADA)
        await session.commit()
        return SolicitudOut(
            id=solicitud_id,
            vinculacion_id=sol_dom.vinculacion_id,
            fecha_inicio=sol_dom.fecha_inicio,
            fecha_fin=sol_dom.fecha_fin,
            fecha_pago=sol_dom.fecha_pago,
            dias_habiles=sol_dom.dias_habiles,
            estado=sol_dom.estado.value,
        )

    @router.patch("/solicitudes/{solicitud_id}", response_model=SolicitudOut)
    async def editar_solicitud(
        solicitud_id: UUID,
        body: SolicitudUpdateIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> SolicitudOut:
        repo = VacacionesRepository(session, tenant_id)
        row = await repo.get_solicitud(solicitud_id)
        if row is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "solicitud no encontrada")
        if row.estado in {"LIQUIDADA", "PAGADA"}:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "no se puede modificar una solicitud liquidada o pagada",
            )
        saldo = await repo.get_or_create_saldo(row.vinculacion_id)
        try:
            sol = svc.crear_solicitud(
                saldo,
                body.fecha_inicio,
                body.fecha_fin,
                body.fecha_pago,
            )
        except ValueError as exc:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc))

        row.fecha_inicio = sol.fecha_inicio
        row.fecha_fin = sol.fecha_fin
        row.fecha_pago = sol.fecha_pago
        row.dias_habiles = sol.dias_habiles
        await session.flush()
        await session.commit()
        return SolicitudOut(
            id=row.id,
            vinculacion_id=row.vinculacion_id,
            fecha_inicio=row.fecha_inicio,
            fecha_fin=row.fecha_fin,
            fecha_pago=row.fecha_pago,
            dias_habiles=row.dias_habiles,
            estado=row.estado,
        )

    @router.delete("/solicitudes/{solicitud_id}", status_code=status.HTTP_204_NO_CONTENT)
    async def borrar_solicitud(
        solicitud_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        repo = VacacionesRepository(session, tenant_id)
        row = await repo.get_solicitud(solicitud_id)
        if row is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "solicitud no encontrada")
        if row.estado in {"LIQUIDADA", "PAGADA"}:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                "no se puede borrar una solicitud liquidada o pagada",
            )
        await repo.delete_solicitud(solicitud_id)
        await session.commit()
        return None

    @router.get("/libro", response_model=list[LibroVacacionesEmpleadoOut])
    async def libro_vacaciones(
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> list[LibroVacacionesEmpleadoOut]:
        """Libro de vacaciones: estado consolidado de dias por empleado activo."""
        from ...m01_maestros.infrastructure.orm_models import (
            EmpleadoPersonaModel,
            VinculacionModel,
        )
        from sqlalchemy import select
        from ..infrastructure.orm_models import (
            SaldoVacacionesModel,
            SolicitudVacacionesModel,
        )

        # 1. Vinculaciones activas con persona
        stmt = (
            select(VinculacionModel, EmpleadoPersonaModel)
            .join(EmpleadoPersonaModel, VinculacionModel.persona_id == EmpleadoPersonaModel.id)
            .where(
                VinculacionModel.tenant_id == tenant_id,
                VinculacionModel.estado.in_(["ACTIVO", "ACTIVA"]),
            )
        )
        rows = (await session.execute(stmt)).all()

        # 2. Saldos
        saldos_stmt = select(SaldoVacacionesModel).where(SaldoVacacionesModel.tenant_id == tenant_id)
        saldos_rows = (await session.execute(saldos_stmt)).scalars().all()
        saldos_map = {s.vinculacion_id: s.dias_disponibles for s in saldos_rows}

        # 3. Solicitudes aprobadas/disfrutadas
        sol_stmt = (
            select(SolicitudVacacionesModel)
            .where(
                SolicitudVacacionesModel.tenant_id == tenant_id,
                SolicitudVacacionesModel.estado.in_(["APROBADA", "DISFRUTADA"]),
            )
        )
        sol_rows = (await session.execute(sol_stmt)).scalars().all()
        sol_map: dict[UUID, list] = {}
        for s in sol_rows:
            sol_map.setdefault(s.vinculacion_id, []).append(s)

        # 4. Construir libro
        resultado: list[LibroVacacionesEmpleadoOut] = []
        fecha_corte = date.today()

        for vinc, persona in rows:
            fecha_ingreso = vinc.fecha_ingreso if hasattr(vinc, "fecha_ingreso") else None
            dias_causados = Decimal("0")
            if fecha_ingreso:
                dias_causados = svc.calcular_dias_causados(fecha_ingreso, fecha_corte)

            solicitudes_emp = sol_map.get(vinc.id, [])
            dias_disfrutados = sum(s.dias_habiles for s in solicitudes_emp)
            saldo_actual = saldos_map.get(vinc.id, Decimal("0"))

            dias_pendientes = max(Decimal("0"), dias_causados - Decimal(dias_disfrutados))
            dias_anticipados = max(Decimal("0"), Decimal(dias_disfrutados) - dias_causados)

            solicitudes_out = [
                SolicitudOut(
                    id=s.id,
                    vinculacion_id=s.vinculacion_id,
                    fecha_inicio=s.fecha_inicio,
                    fecha_fin=s.fecha_fin,
                    fecha_pago=s.fecha_pago,
                    dias_habiles=s.dias_habiles,
                    estado=s.estado,
                )
                for s in sorted(solicitudes_emp, key=lambda x: x.fecha_inicio)
            ]

            resultado.append(LibroVacacionesEmpleadoOut(
                vinculacion_id=vinc.id,
                documento=persona.cedula,
                nombres=persona.nombres,
                apellidos=persona.apellidos,
                fecha_ingreso=fecha_ingreso,
                dias_causados=round(dias_causados, 2),
                dias_disfrutados=dias_disfrutados,
                dias_pendientes=round(dias_pendientes, 2),
                dias_anticipados=round(dias_anticipados, 2),
                saldo_actual=saldo_actual,
                solicitudes=solicitudes_out,
            ))

        resultado.sort(key=lambda x: (x.apellidos, x.nombres))
        return resultado

    return router


get_session_dependency = _get_session
get_tenant_dependency = _get_tenant_id
