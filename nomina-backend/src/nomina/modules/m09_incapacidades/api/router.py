"""M09 — Router /incapacidades."""
from __future__ import annotations

from datetime import date
from decimal import Decimal
from uuid import UUID, uuid4

import hashlib
import os
import shutil

from fastapi import APIRouter, Depends, File, Header, HTTPException, UploadFile, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

_PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "..", ".."))
UPLOADS_DIR = os.path.join(_PROJECT_ROOT, "uploads", "incapacidades")
os.makedirs(UPLOADS_DIR, exist_ok=True)

from ..application.incapacidad_service import IncapacidadService
from ..domain.exceptions import IbcInvalidoError, IncapacidadFechasInvalidasError
from ..domain.incapacidad import Incapacidad, TipoIncapacidad
from ..infrastructure.incapacidad_repository import IncapacidadRepository


class IncapacidadIn(BaseModel):
    vinculacion_id: UUID
    periodo_id: UUID
    tipo: TipoIncapacidad
    fecha_inicio: date
    fecha_fin: date
    ibc: Decimal
    origen_soporte: str | None = None
    documento_url: str | None = None
    documento_nombre: str | None = None


class IncapacidadOut(BaseModel):
    id: UUID
    vinculacion_id: UUID
    periodo_id: UUID | None = None
    tipo: TipoIncapacidad
    fecha_inicio: date
    fecha_fin: date
    ibc: Decimal
    origen_soporte: str | None = None
    documento_url: str | None = None
    documento_nombre: str | None = None


class TramoOut(BaseModel):
    desde: int
    hasta: int
    dias: int
    tarifa: Decimal
    origen: str
    valor: Decimal


class LiquidacionOut(BaseModel):
    incapacidad_id: UUID
    tramos: list[TramoOut]
    total: Decimal


class TarifaIncapacidadIn(BaseModel):
    tipo: str
    desde_dia: int
    hasta_dia: int
    tarifa: float  # 0.0 a 1.0
    origen_pago: str  # EMPLEADOR, EPS, ARL


class TarifaIncapacidadOut(BaseModel):
    id: UUID
    tipo: str
    desde_dia: int
    hasta_dia: int
    tarifa: float
    origen_pago: str


class LiquidarIn(BaseModel):
    smlmv: Decimal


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
    router = APIRouter(prefix="/incapacidades", tags=["incapacidades"])

    @router.get("", response_model=list[IncapacidadOut])
    async def listar_incapacidades(
        vinculacion_id: UUID | None = None,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        repo = IncapacidadRepository(session, tenant_id)
        rows = (
            await repo.list_by_vinculacion(vinculacion_id)
            if vinculacion_id
            else await repo.list_all()
        )
        return [IncapacidadOut(**r) for r in rows]

    @router.post(
        "",
        response_model=IncapacidadOut,
        status_code=status.HTTP_201_CREATED,
    )
    async def crear_incapacidad(
        body: IncapacidadIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> IncapacidadOut:
        try:
            inc = Incapacidad(
                id=uuid4(),
                vinculacion_id=body.vinculacion_id,
                tipo=body.tipo,
                fecha_inicio=body.fecha_inicio,
                fecha_fin=body.fecha_fin,
                ibc=Decimal(body.ibc),
            )
        except (IncapacidadFechasInvalidasError, IbcInvalidoError) as exc:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(exc))
        repo = IncapacidadRepository(session, tenant_id)
        d = await repo.add(
            inc,
            periodo_id=body.periodo_id,
            origen_soporte=body.origen_soporte,
            documento_url=body.documento_url,
            documento_nombre=body.documento_nombre,
        )
        await session.commit()
        return IncapacidadOut(**d)

    @router.post("/{incapacidad_id}/liquidar", response_model=LiquidacionOut)
    async def liquidar(
        incapacidad_id: UUID,
        body: LiquidarIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ) -> LiquidacionOut:
        repo = IncapacidadRepository(session, tenant_id)
        inc = await repo.get(incapacidad_id)
        if inc is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "incapacidad no encontrada")
        liq = IncapacidadService().liquidar(inc, body.smlmv)
        await repo.add_liquidacion(liq)
        await session.commit()
        return LiquidacionOut(
            incapacidad_id=incapacidad_id,
            tramos=[
                TramoOut(
                    desde=t.desde,
                    hasta=t.hasta,
                    dias=t.dias,
                    tarifa=t.tarifa,
                    origen=t.origen.value,
                    valor=t.valor,
                )
                for t in liq.tramos
            ],
            total=liq.total(),
        )

    @router.post("/{incapacidad_id}/upload")
    async def upload_documento(
        incapacidad_id: UUID,
        file: UploadFile = File(...),
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        """Sube un archivo PDF/imagen desde el equipo local, lo guarda en
        /uploads/incapacidades/ y actualiza documento_url + documento_nombre en la BD.
        """
        repo = IncapacidadRepository(session, tenant_id)
        d = await repo.get_dict(incapacidad_id)
        if d is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "incapacidad no encontrada")

        # Leer contenido
        content = await file.read()
        if len(content) > 20 * 1024 * 1024:  # 20 MB max
            raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "Archivo mayor a 20 MB")

        # Nombre único: tenant_incapacidadId_hash.ext
        ext = os.path.splitext(file.filename or "doc")[1] or ".pdf"
        file_hash = hashlib.sha256(content).hexdigest()[:16]
        safe_name = f"{str(tenant_id)[:8]}_{str(incapacidad_id)[:8]}_{file_hash}{ext}"
        dest_path = os.path.join(UPLOADS_DIR, safe_name)

        # Guardar
        with open(dest_path, "wb") as f:
            f.write(content)

        # Actualizar BD
        from sqlalchemy import select as _sel
        from ..infrastructure.orm_models import IncapacidadModel
        row = (await session.execute(
            _sel(IncapacidadModel).where(
                IncapacidadModel.id == incapacidad_id,
                IncapacidadModel.tenant_id == tenant_id,
            )
        )).scalar_one_or_none()
        if row:
            row.documento_url = dest_path
            row.documento_nombre = file.filename
            await session.commit()

        return {
            "ok": True,
            "documento_url": dest_path,
            "documento_nombre": file.filename,
            "size_bytes": len(content),
            "hash": file_hash,
        }

    @router.post("/{incapacidad_id}/validar-documento")
    async def validar_documento(
        incapacidad_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        """Valida los datos de la incapacidad contra el documento PDF adjunto.

        El documento se descarga de ``documento_url``. Si es una URL local
        (file:// o path absoluto) se lee directo; si es http/s3 se intenta
        fetch (requiere acceso de red).
        """
        repo = IncapacidadRepository(session, tenant_id)
        d = await repo.get_dict(incapacidad_id)
        if d is None:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "incapacidad no encontrada")

        doc_url = d.get("documento_url")
        if not doc_url:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                "La incapacidad no tiene documento adjunto para validar",
            )

        # Leer PDF
        import os
        pdf_bytes = None
        if doc_url.startswith("file://"):
            path = doc_url[7:]
            if os.path.exists(path):
                pdf_bytes = open(path, "rb").read()
        elif doc_url.startswith("/"):
            if os.path.exists(doc_url):
                pdf_bytes = open(doc_url, "rb").read()
        elif doc_url.startswith("http"):
            import httpx
            try:
                r = httpx.get(doc_url, timeout=15)
                r.raise_for_status()
                pdf_bytes = r.content
            except Exception as exc:
                raise HTTPException(
                    status.HTTP_502_BAD_GATEWAY,
                    f"No se pudo descargar el documento: {exc}",
                )

        if pdf_bytes is None:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_ENTITY,
                f"No se pudo acceder al documento en {doc_url}",
            )

        # Obtener cédula del empleado
        from ...m01_maestros.infrastructure.cargo_repository import VinculacionRepository
        from ...m01_maestros.infrastructure.persona_repository import PersonaRepository
        vr = VinculacionRepository(session, tenant_id)
        vinc = await vr.get(d["vinculacion_id"])
        cedula = ""
        if vinc:
            pr = PersonaRepository(session, tenant_id)
            persona = await pr.get(vinc.persona_id)
            cedula = persona.get("cedula", "") if isinstance(persona, dict) else ""

        from ..application.validador_documento import validar_incapacidad_contra_documento
        resultado = validar_incapacidad_contra_documento(
            pdf_bytes=pdf_bytes,
            archivo_nombre=d.get("documento_nombre") or doc_url.split("/")[-1],
            cedula_ingresada=cedula,
            tipo_ingresado=str(d["tipo"].value if hasattr(d["tipo"], "value") else d["tipo"]),
            fecha_inicio_ingresada=d["fecha_inicio"],
            fecha_fin_ingresada=d["fecha_fin"],
            ibc_ingresado=Decimal(str(d["ibc"])),
        )
        return resultado.to_dict()

    # ===== Tarifas de incapacidad (configuración) =====

    @router.get("/tarifas", response_model=list[TarifaIncapacidadOut])
    async def listar_tarifas(
        tipo: str | None = None,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        from sqlalchemy import select as _sel
        from ..infrastructure.orm_models import TarifaIncapacidadModel
        stmt = _sel(TarifaIncapacidadModel).where(TarifaIncapacidadModel.tenant_id == tenant_id)
        if tipo:
            stmt = stmt.where(TarifaIncapacidadModel.tipo == tipo)
        stmt = stmt.order_by(TarifaIncapacidadModel.tipo, TarifaIncapacidadModel.desde_dia)
        rows = (await session.execute(stmt)).scalars().all()
        return [TarifaIncapacidadOut(
            id=r.id, tipo=r.tipo, desde_dia=r.desde_dia, hasta_dia=r.hasta_dia,
            tarifa=float(r.tarifa), origen_pago=r.origen_pago,
        ) for r in rows]

    @router.post("/tarifas", response_model=TarifaIncapacidadOut, status_code=status.HTTP_201_CREATED)
    async def crear_tarifa(
        body: TarifaIncapacidadIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        from ..infrastructure.orm_models import TarifaIncapacidadModel
        from decimal import Decimal as D
        row = TarifaIncapacidadModel(
            id=uuid4(), tenant_id=tenant_id, tipo=body.tipo,
            desde_dia=body.desde_dia, hasta_dia=body.hasta_dia,
            tarifa=D(str(body.tarifa)), origen_pago=body.origen_pago,
        )
        session.add(row)
        await session.commit()
        return TarifaIncapacidadOut(
            id=row.id, tipo=row.tipo, desde_dia=row.desde_dia, hasta_dia=row.hasta_dia,
            tarifa=float(row.tarifa), origen_pago=row.origen_pago,
        )

    @router.put("/tarifas/{tarifa_id}", response_model=TarifaIncapacidadOut)
    async def actualizar_tarifa(
        tarifa_id: UUID,
        body: TarifaIncapacidadIn,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        from ..infrastructure.orm_models import TarifaIncapacidadModel
        from decimal import Decimal as D
        row = await session.get(TarifaIncapacidadModel, tarifa_id)
        if row is None or row.tenant_id != tenant_id:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "tarifa no encontrada")
        row.tipo = body.tipo
        row.desde_dia = body.desde_dia
        row.hasta_dia = body.hasta_dia
        row.tarifa = D(str(body.tarifa))
        row.origen_pago = body.origen_pago
        await session.commit()
        return TarifaIncapacidadOut(
            id=row.id, tipo=row.tipo, desde_dia=row.desde_dia, hasta_dia=row.hasta_dia,
            tarifa=float(row.tarifa), origen_pago=row.origen_pago,
        )

    @router.delete("/tarifas/{tarifa_id}", status_code=status.HTTP_204_NO_CONTENT)
    async def eliminar_tarifa(
        tarifa_id: UUID,
        session: AsyncSession = Depends(_get_session),
        tenant_id: UUID = Depends(_get_tenant_id),
    ):
        from ..infrastructure.orm_models import TarifaIncapacidadModel
        row = await session.get(TarifaIncapacidadModel, tarifa_id)
        if row is None or row.tenant_id != tenant_id:
            raise HTTPException(status.HTTP_404_NOT_FOUND, "tarifa no encontrada")
        await session.delete(row)
        await session.commit()

    return router


get_session_dependency = _get_session
get_tenant_dependency = _get_tenant_id
