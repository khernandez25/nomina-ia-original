"""M17 — Router FastAPI /periodos."""
from __future__ import annotations

from datetime import date
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, Header, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from ..domain.exceptions import (
    PeriodoEstadoInvalidoError,
    PeriodoFechaInvalidaError,
)
from ..domain.periodo import EstadoPeriodo, Periodo, TipoPeriodo
from ..infrastructure.periodo_repository import PeriodoRepository


class PeriodoIn(BaseModel):
    tipo_nomina_id: UUID
    tipo: TipoPeriodo
    fecha_inicio: date
    fecha_fin: date


class PeriodoOut(BaseModel):
    id: UUID
    tipo_nomina_id: UUID
    tipo: TipoPeriodo
    fecha_inicio: date
    fecha_fin: date
    estado: EstadoPeriodo
    autorizado_por: UUID | None = None
    autorizado_at: str | None = None


async def _get_session() -> AsyncSession:  # pragma: no cover — overridden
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
    router = APIRouter(prefix="/periodos", tags=["periodos"])

    def _to_out(p: Periodo) -> PeriodoOut:
        return PeriodoOut(
            id=p.id,
            tipo_nomina_id=p.tipo_nomina_id,
            tipo=p.tipo,
            fecha_inicio=p.fecha_inicio,
            fecha_fin=p.fecha_fin,
            estado=p.estado,
            autorizado_por=p.autorizado_por,
            autorizado_at=str(p.autorizado_at) if p.autorizado_at else None,
        )

    @router.get("", response_model=list[PeriodoOut])
    async def listar_periodos(
        estado: str | None = None,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> list[PeriodoOut]:
        from sqlalchemy import select
        from ..infrastructure.orm_models import PeriodoModel
        stmt = select(PeriodoModel).where(PeriodoModel.tenant_id == tenant_id)
        if estado:
            valid_estados = {e.value for e in EstadoPeriodo}
            estados = [e.strip() for e in estado.split(",")]
            invalid = [e for e in estados if e not in valid_estados]
            if invalid:
                raise HTTPException(
                    status.HTTP_422_UNPROCESSABLE_ENTITY,
                    f"estados inválidos: {invalid}. Válidos: {sorted(valid_estados)}",
                )
            stmt = stmt.where(PeriodoModel.estado.in_(estados))
        stmt = stmt.order_by(PeriodoModel.fecha_inicio.desc()).limit(100)
        res = await session.execute(stmt)
        return [_to_out(Periodo(
            id=r.id, tenant_id=r.tenant_id, tipo_nomina_id=r.tipo_nomina_id,
            tipo=TipoPeriodo(r.tipo), fecha_inicio=r.fecha_inicio,
            fecha_fin=r.fecha_fin, estado=EstadoPeriodo(r.estado),
        )) for r in res.scalars()]

    @router.post("", response_model=PeriodoOut, status_code=status.HTTP_201_CREATED)
    async def crear_periodo(
        body: PeriodoIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> PeriodoOut:
        try:
            periodo = Periodo(
                id=uuid4(),
                tenant_id=tenant_id,
                tipo_nomina_id=body.tipo_nomina_id,
                tipo=body.tipo,
                fecha_inicio=body.fecha_inicio,
                fecha_fin=body.fecha_fin,
            )
        except PeriodoFechaInvalidaError as exc:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc))

        repo = PeriodoRepository(session, tenant_id)

        # Validar traslape con períodos existentes del mismo tipo de nómina
        if await repo.existe_traslape(body.tipo_nomina_id, body.fecha_inicio, body.fecha_fin):
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                f"Ya existe un período para este tipo de nómina que se traslapa con {body.fecha_inicio} – {body.fecha_fin}",
            )

        await repo.add(periodo)
        await session.commit()
        return _to_out(periodo)

    @router.get("/{periodo_id}", response_model=PeriodoOut)
    async def obtener_periodo(
        periodo_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> PeriodoOut:
        repo = PeriodoRepository(session, tenant_id)
        p = await repo.get(periodo_id)
        if p is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "periodo no encontrado")
        return _to_out(p)

    _ALLOWED_TRANSITIONS = {
        "marcar_pre_nomina": lambda p: p.marcar_pre_nomina(),
        "aprobar": lambda p: p.aprobar(),
        "autorizar": lambda p: p.autorizar(),
        "cerrar": lambda p: p.cerrar(),
    }

    async def _transicion(
        periodo_id: UUID,
        accion: str,
        session: AsyncSession,
        tenant_id: UUID,
    ) -> PeriodoOut:
        repo = PeriodoRepository(session, tenant_id)
        p = await repo.get(periodo_id)
        if p is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "periodo no encontrado")
        handler = _ALLOWED_TRANSITIONS.get(accion)
        if handler is None:
            raise HTTPException(status.HTTP_400_BAD_REQUEST, f"acción no permitida: {accion}")
        try:
            handler(p)
        except PeriodoEstadoInvalidoError as exc:
            raise HTTPException(status.HTTP_409_CONFLICT, str(exc))
        await repo.update_estado(p)

        # Guardar quién autorizó
        if accion == "autorizar":
            from ....core.tenant.domain.tenant_context import TenantContext as _TC
            from datetime import datetime, timezone
            ctx = _TC.current()
            periodo_row = await session.get(PeriodoModel, periodo_id)
            if periodo_row:
                periodo_row.autorizado_por = ctx.user_id if ctx else None
                periodo_row.autorizado_at = datetime.now(timezone.utc)
                await session.flush()

        # Sincronizar estado en liquidaciones y detalles
        if accion in ("aprobar", "autorizar", "cerrar"):
            from ..infrastructure.snapshot_repository import SnapshotRepository
            snap_repo = SnapshotRepository(session, tenant_id)
            estado_liq = {"aprobar": "APROBADO", "autorizar": "APROBADO", "cerrar": "CERRADO"}[accion]
            await snap_repo.marcar_estado(periodo_id, estado_liq)

        await session.commit()
        return _to_out(p)

    @router.post("/{periodo_id}/marcar-pre-nomina", response_model=PeriodoOut)
    async def marcar_pre_nomina(
        periodo_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> PeriodoOut:
        return await _transicion(periodo_id, "marcar_pre_nomina", session, tenant_id)

    @router.post("/{periodo_id}/aprobar", response_model=PeriodoOut)
    async def aprobar(
        periodo_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> PeriodoOut:
        return await _transicion(periodo_id, "aprobar", session, tenant_id)

    @router.post("/{periodo_id}/autorizar", response_model=PeriodoOut)
    async def autorizar_periodo(
        periodo_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> PeriodoOut:
        return await _transicion(periodo_id, "autorizar", session, tenant_id)

    @router.get("/{periodo_id}/validaciones")
    async def validaciones_periodo(
        periodo_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        """Validaciones comparativas y de auditoría antes de cerrar."""
        from ...m02_motor.infrastructure.orm_models import LiquidacionEmpleadoModel
        alertas = []

        # Liquidaciones del periodo actual
        stmt_act = select(LiquidacionEmpleadoModel).where(
            LiquidacionEmpleadoModel.tenant_id == tenant_id,
            LiquidacionEmpleadoModel.periodo_id == periodo_id,
        )
        liqs = (await session.execute(stmt_act)).scalars().all()

        if not liqs:
            return {"alertas": [{"tipo": "ERROR", "mensaje": "No hay liquidaciones para este periodo"}]}

        for liq in liqs:
            # Neto negativo
            if liq.neto < 0:
                alertas.append({"tipo": "ERROR", "vinculacion_id": str(liq.vinculacion_id), "mensaje": f"Neto negativo: {float(liq.neto)}"})
            # Neto en cero
            if liq.neto == 0:
                alertas.append({"tipo": "ALERTA", "vinculacion_id": str(liq.vinculacion_id), "mensaje": "Neto a pagar es cero"})
            # Deducciones > 50% de devengos
            if liq.total_devengos > 0 and liq.total_deducciones / liq.total_devengos > Decimal("0.5"):
                pct = float(liq.total_deducciones / liq.total_devengos * 100)
                alertas.append({"tipo": "ALERTA", "vinculacion_id": str(liq.vinculacion_id), "mensaje": f"Deducciones son {pct:.1f}% del devengado"})

        return {
            "total_empleados": len(liqs),
            "total_alertas": len(alertas),
            "alertas": alertas,
        }

    @router.post("/{periodo_id}/cerrar", response_model=PeriodoOut)
    async def cerrar(
        periodo_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> PeriodoOut:
        result = await _transicion(periodo_id, "cerrar", session, tenant_id)

        # Al cerrar: generar provisiones + actualizar vacaciones
        try:
            from ...m24_provisiones.application.provision_service import ProvisionService, EmpleadoProvision
            from ...m01_maestros.infrastructure.orm_models import VinculacionModel, EmpleadoPersonaModel
            from ...m08_vacaciones.application.vacaciones_service import VacacionesService
            from ...m08_vacaciones.infrastructure.vacaciones_repository import VacacionesRepository
            from ..infrastructure.periodo_repository import PeriodoRepository as _PR

            repo_p = _PR(session, tenant_id)
            periodo_obj = await repo_p.get(periodo_id)

            if periodo_obj:
                fecha_fin = periodo_obj.fecha_fin

                # Leer vinculaciones activas
                stmt_v = (
                    select(VinculacionModel, EmpleadoPersonaModel)
                    .join(EmpleadoPersonaModel, VinculacionModel.persona_id == EmpleadoPersonaModel.id)
                    .where(
                        VinculacionModel.tenant_id == tenant_id,
                        VinculacionModel.estado.in_(["ACTIVO", "ACTIVA"]),
                    )
                )
                rows_v = (await session.execute(stmt_v)).all()

                # 1. Provisiones automáticas
                prov_svc = ProvisionService()
                empleados_prov = []
                for vinc, persona in rows_v:
                    salario = vinc.salario_base or Decimal("0")
                    empleados_prov.append(EmpleadoProvision(
                        vinculacion_id=vinc.id,
                        documento=persona.cedula,
                        nombre=f"{persona.nombres} {persona.apellidos}",
                        salario_base=salario,
                        dias_laborados=30,
                        saldos_anteriores={},
                        pagos_mes={},
                    ))
                if empleados_prov:
                    prov_svc.calcular_provisiones(
                        tenant_id=tenant_id,
                        periodo_id=periodo_id,
                        anio=fecha_fin.year,
                        mes=fecha_fin.month,
                        fecha_cierre=fecha_fin,
                        empleados=empleados_prov,
                    )

                # 2. Actualizar saldos de vacaciones (causación por periodo)
                vac_svc = VacacionesService()
                vac_repo = VacacionesRepository(session, tenant_id)
                for vinc, persona in rows_v:
                    if vinc.fecha_ingreso:
                        dias_causados = vac_svc.calcular_dias_causados(vinc.fecha_ingreso, fecha_fin)
                        saldo = await vac_repo.get_or_create_saldo(vinc.id)
                        if dias_causados > saldo.dias_disponibles:
                            saldo.dias_disponibles = dias_causados
                            await vac_repo.update_saldo(saldo)

                await session.flush()
                await session.commit()
        except Exception:
            pass  # No bloquear el cierre si falla la generación automática

        return result

    # ---------- Liquidaciones (lectura) ----------

    @router.get("/{periodo_id}/liquidaciones")
    async def listar_liquidaciones(
        periodo_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        """Lista las liquidaciones (última versión por empleado) de un período."""
        from sqlalchemy import select, func
        from ...m02_motor.infrastructure.orm_models import LiquidacionEmpleadoModel

        # Subquery: última snapshot_version por vinculacion
        latest = (
            select(
                LiquidacionEmpleadoModel.vinculacion_id,
                LiquidacionEmpleadoModel.snapshot_version,
            )
            .where(
                LiquidacionEmpleadoModel.tenant_id == tenant_id,
                LiquidacionEmpleadoModel.periodo_id == periodo_id,
            )
            .distinct(LiquidacionEmpleadoModel.vinculacion_id)
            .order_by(
                LiquidacionEmpleadoModel.vinculacion_id,
                LiquidacionEmpleadoModel.snapshot_version.desc(),
            )
        ).subquery("latest")

        stmt = (
            select(LiquidacionEmpleadoModel)
            .join(latest, (
                (LiquidacionEmpleadoModel.vinculacion_id == latest.c.vinculacion_id)
                & (LiquidacionEmpleadoModel.snapshot_version == latest.c.snapshot_version)
            ))
            .where(
                LiquidacionEmpleadoModel.tenant_id == tenant_id,
                LiquidacionEmpleadoModel.periodo_id == periodo_id,
            )
            .order_by(LiquidacionEmpleadoModel.ejecutado_at.desc())
        )
        res = await session.execute(stmt)
        rows = res.scalars().all()
        return [
            {
                "vinculacion_id": str(r.vinculacion_id),
                "estado": r.estado,
                "total_devengos": float(r.total_devengos),
                "total_deducciones": float(r.total_deducciones),
                "neto": float(r.neto),
                "ejecutado_at": r.ejecutado_at.isoformat() if r.ejecutado_at else None,
                "conceptos_calculados": r.conceptos_calculados,
            }
            for r in rows
        ]

    @router.get("/{periodo_id}/liquidaciones/resumen")
    async def resumen_liquidaciones(
        periodo_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        """Resumen agregado de liquidaciones (última versión por empleado)."""
        from sqlalchemy import select, func
        from ...m02_motor.infrastructure.orm_models import LiquidacionEmpleadoModel

        # Subquery: última snapshot_version por vinculacion
        latest = (
            select(
                LiquidacionEmpleadoModel.vinculacion_id,
                LiquidacionEmpleadoModel.snapshot_version,
            )
            .where(
                LiquidacionEmpleadoModel.tenant_id == tenant_id,
                LiquidacionEmpleadoModel.periodo_id == periodo_id,
            )
            .distinct(LiquidacionEmpleadoModel.vinculacion_id)
            .order_by(
                LiquidacionEmpleadoModel.vinculacion_id,
                LiquidacionEmpleadoModel.snapshot_version.desc(),
            )
        ).subquery("latest")

        stmt = (
            select(
                func.count().label("n_empleados"),
                func.sum(LiquidacionEmpleadoModel.total_devengos).label("total_devengos"),
                func.sum(LiquidacionEmpleadoModel.total_deducciones).label("total_deducciones"),
                func.sum(LiquidacionEmpleadoModel.neto).label("total_neto"),
            )
            .select_from(LiquidacionEmpleadoModel)
            .join(latest, (
                (LiquidacionEmpleadoModel.vinculacion_id == latest.c.vinculacion_id)
                & (LiquidacionEmpleadoModel.snapshot_version == latest.c.snapshot_version)
            ))
            .where(
                LiquidacionEmpleadoModel.tenant_id == tenant_id,
                LiquidacionEmpleadoModel.periodo_id == periodo_id,
            )
        )
        row = (await session.execute(stmt)).one()
        return {
            "periodo_id": str(periodo_id),
            "n_empleados": row.n_empleados or 0,
            "total_devengos": float(row.total_devengos or 0),
            "total_deducciones": float(row.total_deducciones or 0),
            "total_neto": float(row.total_neto or 0),
        }

    # ---------- Comprobante de nómina ----------

    @router.get("/{periodo_id}/comprobante/{vinculacion_id}")
    async def comprobante_nomina(
        periodo_id: UUID,
        vinculacion_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        """Genera el comprobante de nómina de un empleado para un período."""
        from sqlalchemy import select, func
        from ...m02_motor.infrastructure.orm_models import LiquidacionEmpleadoModel
        from ...m01_maestros.infrastructure.orm_models import (
            VinculacionModel, EmpleadoPersonaModel, CargoModel,
        )

        # Get liquidacion
        stmt_liq = (
            select(LiquidacionEmpleadoModel)
            .where(
                LiquidacionEmpleadoModel.tenant_id == tenant_id,
                LiquidacionEmpleadoModel.periodo_id == periodo_id,
                LiquidacionEmpleadoModel.vinculacion_id == vinculacion_id,
            )
            .order_by(LiquidacionEmpleadoModel.snapshot_version.desc())
            .limit(1)
        )
        liq = (await session.execute(stmt_liq)).scalar_one_or_none()
        if liq is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "liquidación no encontrada")

        # Get employee info
        stmt_emp = (
            select(VinculacionModel, EmpleadoPersonaModel, CargoModel)
            .join(EmpleadoPersonaModel, VinculacionModel.persona_id == EmpleadoPersonaModel.id)
            .join(CargoModel, VinculacionModel.cargo_id == CargoModel.id)
            .where(VinculacionModel.id == vinculacion_id)
        )
        row = (await session.execute(stmt_emp)).one_or_none()
        if row is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "vinculación no encontrada")
        vinc, persona, cargo = row

        # Get periodo
        repo = PeriodoRepository(session, tenant_id)
        periodo = await repo.get(periodo_id)
        if periodo is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "período no encontrado")

        # Parse conceptos into ingresos and deducciones
        conceptos_raw = liq.conceptos_calculados or []
        ingresos = []
        deducciones = []
        DEDUCCION_CODES = {
            "APORTE_SALUD_EMP", "APORTE_PENSION_EMP", "FONDO_SOLIDARIDAD",
            "RETEFUENTE", "LIBRANZA", "EMBARGO", "SINDICATO", "COOPERATIVA",
            "AFC", "FVP",
        }
        for c in conceptos_raw:
            if c.get("rol") == "meta":
                continue
            code = c.get("code", "")
            valor = float(c.get("valor", 0))
            if valor == 0:
                continue
            entry = {"code": code, "valor": abs(valor), "cantidad": 30 if code == "SUELDO" else 0}
            if code in DEDUCCION_CODES or valor < 0:
                deducciones.append(entry)
            else:
                ingresos.append(entry)

        total_ingresos = sum(i["valor"] for i in ingresos)
        total_deducciones = sum(d["valor"] for d in deducciones)

        # Get comprobante number based on row count
        stmt_count = (
            select(func.count())
            .select_from(LiquidacionEmpleadoModel)
            .where(
                LiquidacionEmpleadoModel.tenant_id == tenant_id,
                LiquidacionEmpleadoModel.periodo_id == periodo_id,
                LiquidacionEmpleadoModel.id <= liq.id,
            )
        )
        num = (await session.execute(stmt_count)).scalar() or 1

        return {
            "comprobante_numero": num,
            "periodo": {
                "id": str(periodo.id),
                "fecha_inicio": periodo.fecha_inicio.isoformat(),
                "fecha_fin": periodo.fecha_fin.isoformat(),
            },
            "empleado": {
                "vinculacion_id": str(vinc.id),
                "cedula": persona.cedula,
                "tipo_documento": persona.tipo_documento,
                "nombres": persona.nombres,
                "apellidos": persona.apellidos,
                "cargo": cargo.denominacion,
                "salario_base": float(vinc.salario_base) if vinc.salario_base else float(cargo.asignacion_basica),
            },
            "ingresos": ingresos,
            "deducciones": deducciones,
            "total_ingresos": total_ingresos,
            "total_deducciones": total_deducciones,
            "neto_a_pagar": float(liq.neto),
        }

    @router.get("/{periodo_id}/comprobante/{vinculacion_id}/pdf")
    async def comprobante_pdf(
        periodo_id: UUID,
        vinculacion_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        """Genera comprobante de pago en PDF."""
        from fastapi.responses import Response
        import io
        from reportlab.lib.pagesizes import letter
        from reportlab.lib.units import cm
        from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
        from reportlab.lib.styles import getSampleStyleSheet
        from reportlab.lib import colors

        # Reutilizar la lógica del comprobante JSON
        data = await comprobante_nomina(periodo_id, vinculacion_id, session, tenant_id)

        buf = io.BytesIO()
        doc = SimpleDocTemplate(buf, pagesize=letter, leftMargin=2*cm, rightMargin=2*cm, topMargin=2*cm, bottomMargin=2*cm)
        styles = getSampleStyleSheet()
        elements = []

        elements.append(Paragraph("COMPROBANTE DE NOMINA", styles["Title"]))
        elements.append(Spacer(1, 0.5*cm))

        # Datos empleado
        emp = data["empleado"]
        per = data["periodo"]
        info = [
            ["Empleado:", f"{emp['nombres']} {emp['apellidos']}", "Documento:", f"{emp['tipo_documento']} {emp['cedula']}"],
            ["Cargo:", emp["cargo"], "Salario:", f"${emp['salario_base']:,.0f}"],
            ["Periodo:", f"{per['fecha_inicio']} a {per['fecha_fin']}", "Comprobante:", str(data.get("comprobante_numero", ""))],
        ]
        t = Table(info, colWidths=[3*cm, 5*cm, 3*cm, 5*cm])
        t.setStyle(TableStyle([("FONTSIZE", (0, 0), (-1, -1), 8), ("VALIGN", (0, 0), (-1, -1), "TOP")]))
        elements.append(t)
        elements.append(Spacer(1, 0.5*cm))

        # Ingresos
        elements.append(Paragraph("INGRESOS", styles["Heading3"]))
        ing_data = [["Concepto", "Valor"]] + [[i["concepto"], f"${i['valor']:,.0f}"] for i in data["ingresos"]]
        ing_data.append(["TOTAL INGRESOS", f"${data['total_ingresos']:,.0f}"])
        t2 = Table(ing_data, colWidths=[10*cm, 5*cm])
        t2.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.grey), ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTSIZE", (0, 0), (-1, -1), 8), ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
            ("BACKGROUND", (0, -1), (-1, -1), colors.lightgrey), ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
        ]))
        elements.append(t2)
        elements.append(Spacer(1, 0.3*cm))

        # Deducciones
        elements.append(Paragraph("DEDUCCIONES", styles["Heading3"]))
        ded_data = [["Concepto", "Valor"]] + [[d["concepto"], f"${d['valor']:,.0f}"] for d in data["deducciones"]]
        ded_data.append(["TOTAL DEDUCCIONES", f"${data['total_deducciones']:,.0f}"])
        t3 = Table(ded_data, colWidths=[10*cm, 5*cm])
        t3.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.grey), ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTSIZE", (0, 0), (-1, -1), 8), ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
            ("BACKGROUND", (0, -1), (-1, -1), colors.lightgrey), ("FONTNAME", (0, -1), (-1, -1), "Helvetica-Bold"),
        ]))
        elements.append(t3)
        elements.append(Spacer(1, 0.5*cm))

        # Neto
        neto_data = [["NETO A PAGAR", f"${data['neto_a_pagar']:,.0f}"]]
        t4 = Table(neto_data, colWidths=[10*cm, 5*cm])
        t4.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#1a1a1a")),
            ("TEXTCOLOR", (0, 0), (-1, -1), colors.white),
            ("FONTSIZE", (0, 0), (-1, -1), 12), ("FONTNAME", (0, 0), (-1, -1), "Helvetica-Bold"),
        ]))
        elements.append(t4)

        doc.build(elements)
        buf.seek(0)
        filename = f"comprobante_{emp['cedula']}_{per['fecha_inicio']}_{per['fecha_fin']}.pdf"
        return Response(content=buf.read(), media_type="application/pdf",
                       headers={"Content-Disposition": f"attachment; filename={filename}"})

    @router.get("/{periodo_id}/comprobantes")
    async def listar_comprobantes(
        periodo_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        """Lista todos los comprobantes de un período (última versión por empleado)."""
        from sqlalchemy import select, text as sa_text
        from ...m02_motor.infrastructure.orm_models import LiquidacionEmpleadoModel
        from ...m01_maestros.infrastructure.orm_models import (
            VinculacionModel, EmpleadoPersonaModel, CargoModel,
        )

        # Subquery: última snapshot_version por vinculacion
        latest = (
            select(
                LiquidacionEmpleadoModel.vinculacion_id,
                LiquidacionEmpleadoModel.snapshot_version,
            )
            .where(
                LiquidacionEmpleadoModel.tenant_id == tenant_id,
                LiquidacionEmpleadoModel.periodo_id == periodo_id,
            )
            .distinct(LiquidacionEmpleadoModel.vinculacion_id)
            .order_by(
                LiquidacionEmpleadoModel.vinculacion_id,
                LiquidacionEmpleadoModel.snapshot_version.desc(),
            )
        ).subquery("latest")

        stmt = (
            select(
                LiquidacionEmpleadoModel,
                EmpleadoPersonaModel.cedula,
                EmpleadoPersonaModel.nombres,
                EmpleadoPersonaModel.apellidos,
                CargoModel.denominacion,
                VinculacionModel.salario_base,
            )
            .join(latest, (
                (LiquidacionEmpleadoModel.vinculacion_id == latest.c.vinculacion_id)
                & (LiquidacionEmpleadoModel.snapshot_version == latest.c.snapshot_version)
            ))
            .join(VinculacionModel, LiquidacionEmpleadoModel.vinculacion_id == VinculacionModel.id)
            .join(EmpleadoPersonaModel, VinculacionModel.persona_id == EmpleadoPersonaModel.id)
            .join(CargoModel, VinculacionModel.cargo_id == CargoModel.id)
            .where(
                LiquidacionEmpleadoModel.tenant_id == tenant_id,
                LiquidacionEmpleadoModel.periodo_id == periodo_id,
            )
            .order_by(EmpleadoPersonaModel.apellidos)
        )
        rows = (await session.execute(stmt)).all()
        return [
            {
                "vinculacion_id": str(le.vinculacion_id),
                "cedula": cedula,
                "nombres": nombres,
                "apellidos": apellidos,
                "cargo": cargo,
                "salario_base": float(salario) if salario else 0,
                "total_devengos": float(le.total_devengos),
                "total_deducciones": float(le.total_deducciones),
                "neto": float(le.neto),
            }
            for le, cedula, nombres, apellidos, cargo, salario in rows
        ]

    # ---------- Exportar Excel ----------

    @router.get("/{periodo_id}/exportar-excel")
    async def exportar_excel(
        periodo_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        """Exporta la preliquidación a Excel con IBC, conceptos, aportes y deducciones."""
        import io
        from openpyxl import Workbook
        from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
        from openpyxl.utils import get_column_letter
        from starlette.responses import StreamingResponse
        from sqlalchemy import select
        from ...m02_motor.infrastructure.orm_models import LiquidacionEmpleadoModel
        from ...m01_maestros.infrastructure.orm_models import (
            VinculacionModel, EmpleadoPersonaModel, CargoModel,
        )

        # Get periodo
        repo = PeriodoRepository(session, tenant_id)
        periodo = await repo.get(periodo_id)
        if periodo is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "período no encontrado")

        # Latest snapshot per employee
        latest = (
            select(
                LiquidacionEmpleadoModel.vinculacion_id,
                LiquidacionEmpleadoModel.snapshot_version,
            )
            .where(
                LiquidacionEmpleadoModel.tenant_id == tenant_id,
                LiquidacionEmpleadoModel.periodo_id == periodo_id,
            )
            .distinct(LiquidacionEmpleadoModel.vinculacion_id)
            .order_by(
                LiquidacionEmpleadoModel.vinculacion_id,
                LiquidacionEmpleadoModel.snapshot_version.desc(),
            )
        ).subquery("latest")

        stmt = (
            select(
                LiquidacionEmpleadoModel,
                EmpleadoPersonaModel.cedula,
                EmpleadoPersonaModel.nombres,
                EmpleadoPersonaModel.apellidos,
                CargoModel.denominacion,
                VinculacionModel.salario_base,
            )
            .join(latest, (
                (LiquidacionEmpleadoModel.vinculacion_id == latest.c.vinculacion_id)
                & (LiquidacionEmpleadoModel.snapshot_version == latest.c.snapshot_version)
            ))
            .join(VinculacionModel, LiquidacionEmpleadoModel.vinculacion_id == VinculacionModel.id)
            .join(EmpleadoPersonaModel, VinculacionModel.persona_id == EmpleadoPersonaModel.id)
            .join(CargoModel, VinculacionModel.cargo_id == CargoModel.id)
            .where(
                LiquidacionEmpleadoModel.tenant_id == tenant_id,
                LiquidacionEmpleadoModel.periodo_id == periodo_id,
            )
            .order_by(EmpleadoPersonaModel.apellidos)
        )
        rows = (await session.execute(stmt)).all()

        if not rows:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "No hay liquidaciones para exportar")

        # Collect all concept codes across all employees
        all_concept_codes: list[str] = []
        all_aporte_emp_codes: list[str] = []
        all_aporte_empr_codes: list[str] = []
        seen_c, seen_ae, seen_aer = set(), set(), set()

        for le, *_ in rows:
            for entry in (le.conceptos_calculados or []):
                code = entry.get("code", "")
                rol = entry.get("rol", "")
                if rol == "concepto" and code not in seen_c:
                    all_concept_codes.append(code)
                    seen_c.add(code)
                elif rol == "aporte_emp" and code not in seen_ae:
                    all_aporte_emp_codes.append(code)
                    seen_ae.add(code)
                elif rol == "aporte_empr" and code not in seen_aer:
                    all_aporte_empr_codes.append(code)
                    seen_aer.add(code)

        # Build Excel
        wb = Workbook()
        ws = wb.active
        ws.title = "Preliquidación"

        header_font = Font(bold=True, size=10, color="FFFFFF")
        header_fill = PatternFill(start_color="1A1410", end_color="1A1410", fill_type="solid")
        sub_fill = PatternFill(start_color="D9CFC0", end_color="D9CFC0", fill_type="solid")
        sub_font = Font(bold=True, size=9)
        money_fmt = '#,##0'
        thin_border = Border(
            bottom=Side(style='thin', color='D9CFC0'),
        )

        # Title
        ws.merge_cells("A1:F1")
        ws["A1"] = f"Preliquidación — {periodo.fecha_inicio} a {periodo.fecha_fin}"
        ws["A1"].font = Font(bold=True, size=14)

        # Headers
        headers = ["Cédula", "Apellidos", "Nombres", "Cargo", "Salario base", "IBC"]
        for code in all_concept_codes:
            headers.append(code)
        headers.append("Total devengos")
        for code in all_aporte_emp_codes:
            label = code.replace("aporte_empleado:", "EMP:")
            headers.append(label)
        for code in all_aporte_empr_codes:
            label = code.replace("aporte_empleador:", "EMPR:")
            headers.append(label)
        headers.extend(["Total deducciones", "Neto a pagar"])

        row_num = 3
        for col_idx, h in enumerate(headers, 1):
            cell = ws.cell(row=row_num, column=col_idx, value=h)
            cell.font = header_font
            cell.fill = header_fill
            cell.alignment = Alignment(horizontal="center", wrap_text=True)

        # Data rows
        for le, cedula, nombres, apellidos, cargo, salario in rows:
            row_num += 1
            conceptos_map = {}
            for entry in (le.conceptos_calculados or []):
                conceptos_map[entry.get("code", "")] = float(entry.get("valor", 0))

            col = 1
            ws.cell(row=row_num, column=col, value=cedula); col += 1
            ws.cell(row=row_num, column=col, value=apellidos); col += 1
            ws.cell(row=row_num, column=col, value=nombres); col += 1
            ws.cell(row=row_num, column=col, value=cargo); col += 1
            c = ws.cell(row=row_num, column=col, value=float(salario) if salario else 0)
            c.number_format = money_fmt; col += 1
            # IBC
            ibc_val = conceptos_map.get("_ibc", 0)
            c = ws.cell(row=row_num, column=col, value=ibc_val)
            c.number_format = money_fmt; col += 1
            # Concepts
            for code in all_concept_codes:
                val = conceptos_map.get(code, 0)
                c = ws.cell(row=row_num, column=col, value=val)
                c.number_format = money_fmt; col += 1
            # Total devengos
            c = ws.cell(row=row_num, column=col, value=float(le.total_devengos))
            c.number_format = money_fmt; col += 1
            # Aportes empleado
            for code in all_aporte_emp_codes:
                val = conceptos_map.get(code, 0)
                c = ws.cell(row=row_num, column=col, value=val)
                c.number_format = money_fmt; col += 1
            # Aportes empleador
            for code in all_aporte_empr_codes:
                val = conceptos_map.get(code, 0)
                c = ws.cell(row=row_num, column=col, value=val)
                c.number_format = money_fmt; col += 1
            # Total deducciones & neto
            c = ws.cell(row=row_num, column=col, value=float(le.total_deducciones))
            c.number_format = money_fmt; col += 1
            c = ws.cell(row=row_num, column=col, value=float(le.neto))
            c.number_format = money_fmt
            c.font = Font(bold=True)

        # Totals row
        row_num += 1
        ws.cell(row=row_num, column=1, value="TOTALES").font = Font(bold=True, size=10)
        for col_idx in range(5, len(headers) + 1):
            start_row = 4
            end_row = row_num - 1
            letter = get_column_letter(col_idx)
            c = ws.cell(row=row_num, column=col_idx)
            c.value = f"=SUM({letter}{start_row}:{letter}{end_row})"
            c.number_format = money_fmt
            c.font = Font(bold=True)

        # Auto-width
        for col_idx in range(1, len(headers) + 1):
            letter = get_column_letter(col_idx)
            max_len = max(len(str(ws.cell(row=r, column=col_idx).value or "")) for r in range(3, row_num + 1))
            ws.column_dimensions[letter].width = min(max(max_len + 2, 12), 25)

        # Freeze panes
        ws.freeze_panes = "A4"

        buf = io.BytesIO()
        wb.save(buf)
        buf.seek(0)

        filename = f"preliquidacion_{periodo.fecha_inicio}_{periodo.fecha_fin}.xlsx"
        return StreamingResponse(
            buf,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f'attachment; filename="{filename}"'},
        )

    # ---------- Pre-liquidación ----------

    @router.post("/{periodo_id}/ejecutar-prenomina")
    async def ejecutar_prenomina(
        periodo_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        """Ejecuta la pre-liquidación: calcula conceptos para todos los empleados
        activos del tipo de nómina del período. Persiste snapshots en liquidacion_empleado.
        """
        from decimal import Decimal
        from sqlalchemy import select
        from ...m01_maestros.infrastructure.orm_models import (
            VinculacionModel, EmpleadoPersonaModel, CargoModel,
        )
        from ...m02_motor.application.engine import MotorConceptos
        from ...m02_motor.domain.concepto import Concepto, TipoConcepto
        from ...m02_motor.domain.contexto import ContextoEvaluacion
        from ...m02_motor.infrastructure.orm_models import ConceptoModel, ConceptoAplicabilidadModel
        from ..application.prenomina_service import PreNominaService
        from ..infrastructure.periodo_repository import PeriodoRepository
        from ..infrastructure.snapshot_repository import SnapshotRepository

        repo = PeriodoRepository(session, tenant_id)
        periodo = await repo.get(periodo_id)
        if periodo is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "período no encontrado")

        # Cargar conceptos aplicables a este tipo de nómina
        stmt_conceptos = (
            select(ConceptoModel)
            .join(ConceptoAplicabilidadModel, ConceptoModel.id == ConceptoAplicabilidadModel.concepto_id)
            .where(
                ConceptoModel.tenant_id == tenant_id,
                ConceptoAplicabilidadModel.tipo_nomina_id == periodo.tipo_nomina_id,
            )
            .order_by(ConceptoModel.priority)
        )
        concepto_rows = (await session.execute(stmt_conceptos)).scalars().all()

        conceptos = []
        for r in concepto_rows:
            try:
                conceptos.append(Concepto(
                    id=r.id, tenant_id=r.tenant_id,
                    concept_code=r.concept_code, concept_name=r.concept_name,
                    tipo=TipoConcepto(r.tipo), formula=r.formula,
                    depends_on=list(r.depends_on or []), priority=r.priority,
                    rounding_rule=r.rounding_rule,
                    is_salary_factor=r.is_salary_factor, enters_ibc=r.enters_ibc,
                    enters_parafiscal_base=r.enters_parafiscal_base,
                    is_taxable=r.is_taxable, legal_basis=r.legal_basis,
                    vigencia_desde=r.vigencia_desde, vigencia_hasta=r.vigencia_hasta,
                    applies_to_nomina_types=list(r.applies_to_nomina_types or []),
                ))
            except Exception:
                pass  # skip conceptos con priority fuera de rango

        if not conceptos:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                "No hay conceptos configurados para este tipo de nómina. Configure en Tipos de nómina → Conceptos.",
            )

        # Cargar vinculaciones activas del tipo de nómina
        stmt_vinc = (
            select(VinculacionModel, EmpleadoPersonaModel, CargoModel)
            .join(EmpleadoPersonaModel, VinculacionModel.persona_id == EmpleadoPersonaModel.id)
            .join(CargoModel, VinculacionModel.cargo_id == CargoModel.id)
            .where(
                VinculacionModel.tenant_id == tenant_id,
                VinculacionModel.tipo_nomina_id == periodo.tipo_nomina_id,
                VinculacionModel.estado == "ACTIVA",
            )
        )
        rows = (await session.execute(stmt_vinc)).all()

        if not rows:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                "No hay empleados activos para este tipo de nómina.",
            )

        # Leer TODOS los parámetros legales vigentes en UNA sola query
        from ...m01_maestros.infrastructure.orm_models import ParametroNormativoModel
        from sqlalchemy import or_, distinct
        _all_params_stmt = (
            select(ParametroNormativoModel.codigo, ParametroNormativoModel.valor)
            .where(
                or_(ParametroNormativoModel.tenant_id == tenant_id, ParametroNormativoModel.tenant_id.is_(None)),
                ParametroNormativoModel.vigencia_desde <= periodo.fecha_fin,
            )
            .order_by(ParametroNormativoModel.codigo, ParametroNormativoModel.vigencia_desde.desc())
            .distinct(ParametroNormativoModel.codigo)
        )
        _param_rows = (await session.execute(_all_params_stmt)).all()
        _params_cache: dict[str, Decimal] = {r[0]: Decimal(str(r[1])) for r in _param_rows}

        async def _param(codigo: str, default: Decimal) -> Decimal:
            return _params_cache.get(codigo, default)

        smlmv = await _param("SMLMV", Decimal("1423500"))
        aux_transporte_valor = await _param("AUX_TRANSPORTE", Decimal("215000"))
        uvt_valor = await _param("UVT", Decimal("52375"))

        # Cargar novedades del periodo para calcular días y horas extras
        from ...m32_novedades.infrastructure.orm import NovedadModel
        stmt_nov = select(NovedadModel).where(
            NovedadModel.tenant_id == tenant_id,
            NovedadModel.periodo_id == periodo_id,
            NovedadModel.estado == "APLICADA",
        )
        novedades_rows = (await session.execute(stmt_nov)).scalars().all()
        novedades_por_vinc: dict[str, list] = {}
        for nov in novedades_rows:
            k = str(nov.vinculacion_id)
            novedades_por_vinc.setdefault(k, []).append(nov)

        # Determinar días del periodo según tipo de nómina
        from ...m05_tipos_nomina.infrastructure.orm_models import TipoNominaModel
        tipo_nomina_row = await session.get(TipoNominaModel, periodo.tipo_nomina_id)
        tipo_nomina_codigo = tipo_nomina_row.codigo if tipo_nomina_row else ""

        if tipo_nomina_codigo.startswith("PRIMA_"):
            dias_periodo = 180  # Semestre
        elif tipo_nomina_codigo == "CESANTIAS_ANUALES":
            dias_periodo = 360  # Año completo
        elif periodo.tipo == TipoPeriodo.MENSUAL:
            dias_periodo = 30
        else:
            dias_periodo = 15

        vinc_ids = [vinc.id for vinc, _, _ in rows]

        contextos = []
        empleados_info = {}
        for vinc, persona, cargo in rows:
            ab = Decimal(str(vinc.salario_base)) if vinc.salario_base else cargo.asignacion_basica

            # Calcular días laborados
            dias_lab = dias_periodo

            # Para prima/cesantías: calcular días desde ingreso hasta fin del periodo
            if tipo_nomina_codigo.startswith("PRIMA_") or tipo_nomina_codigo == "CESANTIAS_ANUALES":
                if vinc.fecha_ingreso:
                    # Inicio del semestre/año
                    if tipo_nomina_codigo == "PRIMA_JUNIO":
                        inicio_periodo_real = periodo.fecha_inicio.replace(month=1, day=1)
                    elif tipo_nomina_codigo == "PRIMA_DICIEMBRE":
                        inicio_periodo_real = periodo.fecha_inicio.replace(month=7, day=1)
                    else:  # CESANTIAS_ANUALES
                        inicio_periodo_real = periodo.fecha_inicio.replace(month=1, day=1)
                    fecha_desde = max(vinc.fecha_ingreso, inicio_periodo_real)
                    dias_reales = (periodo.fecha_fin - fecha_desde).days + 1
                    dias_lab = max(0, min(dias_reales, dias_periodo))
            novedades_emp = novedades_por_vinc.get(str(vinc.id), [])
            hx_diurnas = Decimal("0")
            hx_nocturnas = Decimal("0")
            hx_dom_diurnas = Decimal("0")
            hx_dom_nocturnas = Decimal("0")
            for nov in novedades_emp:
                tipo = nov.tipo if isinstance(nov.tipo, str) else nov.tipo.value
                dias_nov = getattr(nov, "dias", 0) or 0
                if tipo in ("SUSPENSION", "LICENCIA_NO_REMUNERADA", "AUSENCIA"):
                    dias_lab -= dias_nov
                # Horas extras desde novedades con metadata
                meta = getattr(nov, "metadata_json", None) or {}
                if isinstance(meta, dict):
                    hx_diurnas += Decimal(str(meta.get("horas_extras_diurnas", 0)))
                    hx_nocturnas += Decimal(str(meta.get("horas_extras_nocturnas", 0)))
                    hx_dom_diurnas += Decimal(str(meta.get("horas_extras_dom_diurnas", 0)))
                    hx_dom_nocturnas += Decimal(str(meta.get("horas_extras_dom_nocturnas", 0)))
            dias_lab = max(0, dias_lab)

            # Ingreso o retiro dentro del periodo
            if vinc.fecha_ingreso and vinc.fecha_ingreso > periodo.fecha_inicio:
                dias_desde_ingreso = (periodo.fecha_fin - vinc.fecha_ingreso).days + 1
                dias_lab = min(dias_lab, max(0, dias_desde_ingreso))

            ctx = ContextoEvaluacion(
                vinculacion_id=vinc.id,
                periodo_id=periodo.id,
                fecha_corte=periodo.fecha_fin,
                AB=ab,
                dias_laborados=dias_lab,
                dias_periodo=dias_periodo,
                SMLMV=smlmv,
                UVT=uvt_valor,
                AUX_TRANSPORTE=aux_transporte_valor if vinc.auxilio_transporte_aplica else Decimal("0"),
                factor_promedio_6m=Decimal("0"),
                factor_promedio_12m=Decimal("0"),
                horas_extras_diurnas=hx_diurnas,
                horas_extras_nocturnas=hx_nocturnas,
                horas_extras_dominicales_diurnas=hx_dom_diurnas,
                horas_extras_dominicales_nocturnas=hx_dom_nocturnas,
                convencion_valores={},
                es_salario_integral=vinc.salario_integral,
            )
            # Pre-calcular IBC para que esté disponible como variable en fórmulas
            from ...m02_motor.application.ibc_calculator import calcular_ibc as _calc_ibc
            ctx.IBC = _calc_ibc(ctx)
            contextos.append(ctx)
            empleados_info[str(vinc.id)] = {
                "cedula": persona.cedula,
                "nombres": persona.nombres,
                "apellidos": persona.apellidos,
                "cargo": cargo.denominacion,
                "salario_base": float(ab),
            }

        # Cargar libranzas activas por vinculación
        from ...m10_libranzas.infrastructure.orm import LibranzaModel
        from ...m11_embargos.infrastructure.orm import EmbargoModel
        vinc_ids = [vinc.id for vinc, _, _ in rows]

        stmt_lib = select(LibranzaModel).where(
            LibranzaModel.tenant_id == tenant_id,
            LibranzaModel.vinculacion_id.in_(vinc_ids),
            LibranzaModel.estado == "ACTIVA",
        )
        libranzas_rows = (await session.execute(stmt_lib)).scalars().all()
        libranzas_por_vinc: dict[str, Decimal] = {}
        for lib in libranzas_rows:
            k = str(lib.vinculacion_id)
            libranzas_por_vinc[k] = libranzas_por_vinc.get(k, Decimal("0")) + (lib.valor_cuota or Decimal("0"))

        # Cargar embargos activos por vinculación (agrupados: el monto real se
        # calcula más abajo con EmbargoService.calcular_plan, que aplica los
        # topes legales — RF-11 — en vez de sumar cuota_mensual_fija a ciegas)
        stmt_emb = select(EmbargoModel).where(
            EmbargoModel.tenant_id == tenant_id,
            EmbargoModel.vinculacion_id.in_(vinc_ids),
            EmbargoModel.estado == "ACTIVO",
        )
        embargos_rows = (await session.execute(stmt_emb)).scalars().all()
        # Extraer valores escalares ya (no conservar objetos ORM): más abajo el
        # DELETE + expire_all() de liquidacion_empleado deja estas instancias
        # expiradas, y releer sus atributos entonces dispara un lazy-load
        # síncrono que revienta fuera del greenlet async (MissingGreenlet).
        embargos_rows_por_vinc: dict[str, list] = {}
        for emb in embargos_rows:
            embargos_rows_por_vinc.setdefault(str(emb.vinculacion_id), []).append({
                "id": emb.id, "tenant_id": emb.tenant_id, "vinculacion_id": emb.vinculacion_id,
                "categoria": emb.categoria, "monto_total": emb.monto_total,
                "cuota_mensual_fija": emb.cuota_mensual_fija, "cuenta_judicial": emb.cuenta_judicial,
                "numero_proceso": emb.numero_proceso, "despacho": emb.despacho,
                "fecha_auto": emb.fecha_auto, "fecha_notificacion": emb.fecha_notificacion,
                "oficio_digital_hash": emb.oficio_digital_hash,
                "estado": emb.estado, "monto_pagado": emb.monto_pagado,
            })

        # Cargar retroactivos pendientes para este periodo
        from ...m21_aumentos.infrastructure.orm import RetroactivoPendienteModel, RetroactivoRepository
        retro_repo = RetroactivoRepository(session, tenant_id)
        retros_pendientes = await retro_repo.list_pendientes_por_periodo(periodo_id)
        retroactivos_por_vinc: dict[str, Decimal] = {}
        intereses_ces_por_vinc: dict[str, Decimal] = {}
        retros_a_liquidar: list = []
        for r in retros_pendientes:
            k = str(r.vinculacion_id)
            tipo_c = getattr(r, "tipo_concepto", "RETROACTIVO") or "RETROACTIVO"
            if tipo_c == "INTERESES_CESANTIAS":
                intereses_ces_por_vinc[k] = intereses_ces_por_vinc.get(k, Decimal("0")) + r.monto_retroactivo
            else:
                retroactivos_por_vinc[k] = retroactivos_por_vinc.get(k, Decimal("0")) + r.monto_retroactivo
            retros_a_liquidar.append(r.id)

        # Guardar deducciones/devengos extra por vinculación para inyectar post-motor
        # (embargos NO van aquí: se calculan después de tener total_devengos por
        # snapshot, porque el tope legal depende del salario ya liquidado)
        deducciones_extra: dict[str, dict[str, Decimal]] = {}
        devengos_extra: dict[str, dict[str, Decimal]] = {}
        for vid_str, monto in libranzas_por_vinc.items():
            deducciones_extra.setdefault(vid_str, {})["LIBRANZA"] = monto
        for vid_str, monto in retroactivos_por_vinc.items():
            devengos_extra.setdefault(vid_str, {})["RETROACTIVO"] = monto
        for vid_str, monto in intereses_ces_por_vinc.items():
            devengos_extra.setdefault(vid_str, {})["INTERESES_CESANTIAS_PAGO"] = monto

        # Cargar tarifas FSP desde DB
        from sqlalchemy import text as _text
        _fsp_rows = (await session.execute(
            _text("SELECT desde_smlmv, hasta_smlmv, tarifa FROM tarifa_fsp ORDER BY desde_smlmv")
        )).all()
        tarifas_fsp = [(Decimal(str(r[0])), Decimal(str(r[1])), Decimal(str(r[2]))) for r in _fsp_rows] or None

        # Cargar tabla retención fuente desde DB
        _ret_rows = (await session.execute(
            _text("SELECT desde_uvt, hasta_uvt, tarifa_marginal, uvt_acumulado_base FROM tabla_retencion_fuente ORDER BY desde_uvt")
        )).all()
        tabla_retencion = [(Decimal(str(r[0])), Decimal(str(r[1])), Decimal(str(r[2])), Decimal(str(r[3]))) for r in _ret_rows] or None

        # Cargar límites deducciones tributarias desde DB
        tope_general_pct = await _param("TOPE_GENERAL_DEDUCCIONES_PCT", Decimal("0.40"))
        renta_exenta_pct = await _param("RENTA_EXENTA_PCT", Decimal("0.25"))

        # Cargar TODOS los parámetros legales desde DB e inyectarlos
        from ...m02_motor.application.ibc_calculator import set_params as _set_ibc_params
        _set_ibc_params({
            "CAP_IBC_SMLMV": await _param("CAP_IBC_SMLMV", Decimal("25")),
            "PISO_IBC_SMLMV": await _param("PISO_IBC_SMLMV", Decimal("1")),
            "FACTOR_SALARIO_INTEGRAL": await _param("FACTOR_SALARIO_INTEGRAL", Decimal("0.70")),
            "UMBRAL_PARAFISCAL_SMLMV": await _param("UMBRAL_PARAFISCAL_SMLMV", Decimal("10")),
            "AUX_TRANSPORTE_LIMITE_SMLMV": await _param("AUX_TRANSPORTE_LIMITE_SMLMV", Decimal("2")),
        })

        # Inyectar topes de embargos
        from ...m11_embargos.application.embargo_service import set_embargo_params
        set_embargo_params(
            tope_alimentos=await _param("EMBARGO_TOPE_ALIMENTOS_PCT", Decimal("0.50")),
            tope_ordinario=await _param("EMBARGO_TOPE_ORDINARIO_PCT", Decimal("0.20")),
        )

        # Cargar tarifa ARL por clase de riesgo desde DB
        _arl_rows = (await session.execute(
            _text("SELECT clase_riesgo, tarifa FROM tarifa_arl ORDER BY clase_riesgo")
        )).all()
        tarifas_arl = {int(r[0]): Decimal(str(r[1])) for r in _arl_rows}

        # Ejecutar motor con AportesService
        from ...m13_pila.application.aportes_service import AportesService as _AportesService
        _aportes_svc = _AportesService()
        _aportes_svc._tarifas_fsp = tarifas_fsp
        svc = PreNominaService(motor=MotorConceptos(), aportes_service=_aportes_svc)
        resultado = svc.ejecutar(periodo, conceptos, contextos)

        # Calcular retención en la fuente para cada empleado (con tabla y límites de DB)
        from ...m29_deducciones_tributarias.application.retencion_service import RetencionService, LimitesDeduccion
        _ret_svc = RetencionService(
            tabla_rangos=tabla_retencion,
            limites=LimitesDeduccion(tope_general_pct=tope_general_pct, renta_exenta_pct=renta_exenta_pct),
        )

        # Cargar deducciones Art. 387 por empleado (si la tabla existe)
        ded_387_por_vinc: dict[str, Decimal] = {}
        try:
            _ded_rows = (await session.execute(
                _text("""
                    SELECT vinculacion_id, COALESCE(SUM(valor_mensual), 0) as total
                    FROM solicitud_deduccion
                    WHERE tenant_id = :tid AND estado IN ('APROBADA','VIGENTE')
                    GROUP BY vinculacion_id
                """),
                {"tid": str(tenant_id)},
            )).all()
            ded_387_por_vinc = {str(r[0]): Decimal(str(r[1])) for r in _ded_rows}
        except Exception:
            await session.rollback()  # Tabla no existe todavía

        for snap in resultado.snapshots:
            aportes_emp = snap.conceptos_aportes_empleado
            salud_emp = aportes_emp.get("salud", Decimal("0"))
            pension_emp = aportes_emp.get("pension", Decimal("0"))
            fsp = aportes_emp.get("fondo_solidaridad", Decimal("0"))
            ded_387 = ded_387_por_vinc.get(str(snap.vinculacion_id), Decimal("0"))
            ret_result = _ret_svc.calcular(
                ingreso_bruto=snap.total_devengos,
                aporte_salud_empleado=salud_emp,
                aporte_pension_empleado=pension_emp,
                fondo_solidaridad=fsp,
                deducciones_art387=ded_387,
                uvt_valor=uvt_valor,
            )
            if ret_result.retencion > 0:
                snap.conceptos["RETENCION_FUENTE"] = ret_result.retencion
                snap.total_deducciones += ret_result.retencion
                snap.neto -= ret_result.retencion

        # Calcular embargos con topes legales (RF-11 — CST art. 154-156):
        # 50% del salario para alimentos/cooperativas, 20% del excedente sobre
        # SMLMV para ordinario, con prelación entre categorías. Antes esto se
        # aplicaba sumando cuota_mensual_fija sin tope (confirmado con datos
        # reales: un embargo de alimentos de $8.000.000 sobre un salario de
        # $12.919.932 se descontaba completo, muy por encima del 50% legal).
        from ...m11_embargos.application.embargo_service import EmbargoService
        from ...m11_embargos.domain.embargo import (
            Embargo as _Embargo, AutoJudicial as _AutoJudicial,
            CategoriaEmbargo as _CategoriaEmbargo, EstadoEmbargo as _EstadoEmbargo,
        )
        _embargo_svc = EmbargoService()
        for snap in resultado.snapshots:
            emb_rows = embargos_rows_por_vinc.get(str(snap.vinculacion_id))
            if not emb_rows:
                continue
            embargos_dom = [
                _Embargo(
                    id=e["id"], tenant_id=e["tenant_id"], vinculacion_id=e["vinculacion_id"],
                    categoria=_CategoriaEmbargo(e["categoria"]), monto_total=e["monto_total"],
                    cuota_mensual_fija=e["cuota_mensual_fija"], cuenta_judicial=e["cuenta_judicial"],
                    auto=_AutoJudicial(
                        numero_proceso=e["numero_proceso"], despacho=e["despacho"],
                        fecha_auto=e["fecha_auto"], fecha_notificacion=e["fecha_notificacion"],
                        oficio_digital_hash=e["oficio_digital_hash"],
                    ),
                    estado=_EstadoEmbargo(e["estado"]), monto_pagado=e["monto_pagado"],
                )
                for e in emb_rows
            ]
            plan = _embargo_svc.calcular_plan(
                salario=snap.total_devengos, smlmv=smlmv, embargos=embargos_dom,
            )
            if plan.total_descontado > 0:
                snap.conceptos["EMBARGO"] = plan.total_descontado
                snap.total_deducciones += plan.total_descontado
                snap.neto -= plan.total_descontado

        # Inyectar retroactivos (devengos) en los snapshots
        for snap in resultado.snapshots:
            vid_str = str(snap.vinculacion_id)
            dev_extras = devengos_extra.get(vid_str, {})
            for code, val in dev_extras.items():
                snap.conceptos[code] = val
                snap.total_devengos += val
                snap.neto += val
                # Retroactivo afecta IBC
                snap.ibc += val

        # Inyectar libranzas y embargos (deducciones) en los snapshots
        for snap in resultado.snapshots:
            extras = deducciones_extra.get(str(snap.vinculacion_id), {})
            for code, val in extras.items():
                snap.conceptos[code] = val
                snap.total_deducciones += val
                snap.neto -= val

        # Reaplicar SET LOCAL (RLS): cualquier commit/rollback previo dentro de
        # este endpoint (p.ej. el rollback por la tabla opcional
        # solicitud_deduccion) termina la transacción y pierde el
        # ``app.tenant_id`` emitido por el hook de sesión, dejando el INSERT
        # en liquidacion_empleado sin contexto y violando la política RLS.
        await session.execute(_text(f"SET LOCAL app.tenant_id = '{tenant_id}'"))

        # Borrar snapshots previos + insertar nuevos en UNA sola transacción
        from ...m02_motor.infrastructure.orm_models import LiquidacionEmpleadoModel as _LEM
        from sqlalchemy import delete as sa_delete
        await session.execute(
            sa_delete(_LEM).where(_LEM.periodo_id == periodo_id)
        )

        snap_repo = SnapshotRepository(session, tenant_id)
        n = await snap_repo.persistir(resultado=resultado, ejecutado_por=uuid4(), estado="PRE_NOMINA")

        # Marcar retroactivos como liquidados
        for retro_id in retros_a_liquidar:
            await retro_repo.marcar_liquidado(retro_id)

        # Transicionar período a PRE_NOMINA si estaba ABIERTO
        if periodo.estado == EstadoPeriodo.ABIERTO:
            periodo.marcar_pre_nomina()
            await repo.update_estado(periodo)

        await session.commit()

        # Preparar respuesta enriquecida
        snapshots_out = []
        for s in resultado.snapshots:
            info = empleados_info.get(str(s.vinculacion_id), {})
            snapshots_out.append({
                "vinculacion_id": str(s.vinculacion_id),
                "cedula": info.get("cedula", ""),
                "nombres": info.get("nombres", ""),
                "apellidos": info.get("apellidos", ""),
                "cargo": info.get("cargo", ""),
                "salario_base": info.get("salario_base", 0),
                "conceptos": {k: float(v) for k, v in s.conceptos.items()},
                "ibc": float(s.ibc),
                "aportes_empleado": {k: float(v) for k, v in s.conceptos_aportes_empleado.items()},
                "aportes_empleador": {k: float(v) for k, v in s.aportes_empleador.items()},
                "total_devengos": float(s.total_devengos),
                "total_deducciones": float(s.total_deducciones),
                "neto": float(s.neto),
            })

        errores_out = [
            {"vinculacion_id": str(e.vinculacion_id), "concepto": e.concept_code, "mensaje": e.mensaje}
            for e in resultado.errores
        ]

        totales = resultado.totales_periodo()

        return {
            "periodo_id": str(periodo.id),
            "estado": periodo.estado.value,
            "n_empleados": len(snapshots_out),
            "n_errores": len(errores_out),
            "n_snapshots_persistidos": n,
            "total_devengos": float(totales["total_devengos"]),
            "total_deducciones": float(totales["total_deducciones"]),
            "total_neto": float(totales["neto"]),
            "conceptos_evaluados": [c.concept_code for c in conceptos],
            "snapshots": snapshots_out,
            "errores": errores_out,
        }

    @router.get("/{periodo_id}/vinculaciones/{vinculacion_id}/desprendible")
    async def desprendible(
        periodo_id: UUID,
        vinculacion_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> dict:
        """Desprendible de pago (comprobante de nómina) a partir de la última
        liquidación persistida del empleado para este período. Sustituye al
        stub de M22 (`PortalService.consultar_desprendible`, que aún no
        integra con M17) por datos reales de `liquidacion_empleado`.
        """
        from decimal import Decimal
        from sqlalchemy import select, text as _text
        from ...m01_maestros.infrastructure.orm_models import (
            VinculacionModel, EmpleadoPersonaModel, CargoModel,
        )
        from ...m02_motor.infrastructure.orm_models import LiquidacionEmpleadoModel as _LEM

        repo = PeriodoRepository(session, tenant_id)
        periodo = await repo.get(periodo_id)
        if periodo is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "período no encontrado")

        stmt_vinc = (
            select(VinculacionModel, EmpleadoPersonaModel, CargoModel)
            .join(EmpleadoPersonaModel, VinculacionModel.persona_id == EmpleadoPersonaModel.id)
            .join(CargoModel, VinculacionModel.cargo_id == CargoModel.id)
            .where(VinculacionModel.tenant_id == tenant_id, VinculacionModel.id == vinculacion_id)
        )
        row = (await session.execute(stmt_vinc)).first()
        if row is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "vinculación no encontrada")
        vinc, persona, cargo = row

        stmt_liq = (
            select(_LEM)
            .where(_LEM.tenant_id == tenant_id, _LEM.periodo_id == periodo_id, _LEM.vinculacion_id == vinculacion_id)
            .order_by(_LEM.snapshot_version.desc())
            .limit(1)
        )
        liq = (await session.execute(stmt_liq)).scalar_one_or_none()
        if liq is None:
            raise HTTPException(
                status.HTTP_404_NOT_FOUND,
                "no hay liquidación persistida para este empleado en este período — ejecuta la pre-liquidación primero",
            )

        ent_row = (await session.execute(
            _text("SELECT nit, razon_social FROM entidad WHERE tenant_id = :tid"),
            {"tid": str(tenant_id)},
        )).first()

        DEDUCCION_CODES_INYECTADOS = {"RETENCION_FUENTE", "LIBRANZA", "EMBARGO"}
        devengados: list[dict] = []
        deducciones: list[dict] = []
        for c in (liq.conceptos_calculados or []):
            rol = c.get("rol")
            code = c.get("code", "")
            valor = Decimal(str(c.get("valor", "0")))
            if rol == "meta" or valor == 0:
                continue
            if rol == "concepto":
                if code in DEDUCCION_CODES_INYECTADOS:
                    deducciones.append({"codigo": code, "valor": float(valor)})
                else:
                    devengados.append({"codigo": code, "valor": float(valor)})
            elif rol == "aporte_emp":
                deducciones.append({"codigo": code, "valor": float(valor)})
            # rol == "aporte_empr" (aportes patronales) no afecta el neto del empleado; se omite del desprendible

        return {
            "empresa": {
                "nit": ent_row[0] if ent_row else None,
                "razon_social": ent_row[1] if ent_row else None,
            },
            "empleado": {
                "vinculacion_id": str(vinc.id),
                "cedula": persona.cedula,
                "nombres": persona.nombres,
                "apellidos": persona.apellidos,
                "cargo": cargo.denominacion,
                "fecha_ingreso": str(vinc.fecha_ingreso) if vinc.fecha_ingreso else None,
            },
            "periodo": {
                "id": str(periodo.id),
                "fecha_inicio": str(periodo.fecha_inicio),
                "fecha_fin": str(periodo.fecha_fin),
                "estado": periodo.estado.value,
            },
            "salario_base": float(vinc.salario_base) if vinc.salario_base else float(cargo.asignacion_basica),
            "devengados": devengados,
            "deducciones": deducciones,
            "total_devengos": float(liq.total_devengos),
            "total_deducciones": float(liq.total_deducciones),
            "neto_pagado": float(liq.neto),
            "snapshot_version": liq.snapshot_version,
            "liquidacion_estado": liq.estado,
        }

    return router


get_session_dependency = _get_session
get_tenant_dependency = _get_tenant_id
