"""ORM M09 — incapacidad y tramos de liquidación."""
from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy import Date, DateTime, ForeignKey, Integer, String, func
from sqlalchemy.dialects.postgresql import NUMERIC, UUID as PgUUID
from sqlalchemy.orm import Mapped, mapped_column

from ....shared.database import Base


class IncapacidadModel(Base):
    __tablename__ = "incapacidad"

    id: Mapped[UUID] = mapped_column(PgUUID(as_uuid=True), primary_key=True, default=uuid4)
    tenant_id: Mapped[UUID] = mapped_column(PgUUID(as_uuid=True), nullable=False)
    vinculacion_id: Mapped[UUID] = mapped_column(PgUUID(as_uuid=True), nullable=False)
    periodo_id: Mapped[UUID | None] = mapped_column(PgUUID(as_uuid=True), nullable=True)
    tipo: Mapped[str] = mapped_column(String(25), nullable=False)
    fecha_inicio: Mapped[date] = mapped_column(Date, nullable=False)
    fecha_fin: Mapped[date] = mapped_column(Date, nullable=False)
    ibc: Mapped[Decimal] = mapped_column(NUMERIC(18, 2), nullable=False)
    origen_soporte: Mapped[str | None] = mapped_column(String(255), nullable=True)
    documento_url: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    documento_nombre: Mapped[str | None] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class TarifaIncapacidadModel(Base):
    """Configuracion de tarifas por tipo de incapacidad y tramo de dias."""
    __tablename__ = "tarifa_incapacidad"

    id: Mapped[UUID] = mapped_column(PgUUID(as_uuid=True), primary_key=True, default=uuid4)
    tenant_id: Mapped[UUID] = mapped_column(PgUUID(as_uuid=True), nullable=False)
    tipo: Mapped[str] = mapped_column(String(25), nullable=False)
    desde_dia: Mapped[int] = mapped_column(Integer, nullable=False)
    hasta_dia: Mapped[int] = mapped_column(Integer, nullable=False)
    tarifa: Mapped[Decimal] = mapped_column(NUMERIC(6, 4), nullable=False)
    origen_pago: Mapped[str] = mapped_column(String(20), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class TramoLiquidacionIncapacidadModel(Base):
    __tablename__ = "tramo_liquidacion_incapacidad"

    id: Mapped[UUID] = mapped_column(PgUUID(as_uuid=True), primary_key=True, default=uuid4)
    tenant_id: Mapped[UUID] = mapped_column(PgUUID(as_uuid=True), nullable=False)
    incapacidad_id: Mapped[UUID] = mapped_column(
        PgUUID(as_uuid=True), ForeignKey("incapacidad.id"), nullable=False
    )
    desde_dia: Mapped[int] = mapped_column(Integer, nullable=False)
    hasta_dia: Mapped[int] = mapped_column(Integer, nullable=False)
    dias: Mapped[int] = mapped_column(Integer, nullable=False)
    tarifa: Mapped[Decimal] = mapped_column(NUMERIC(5, 4), nullable=False)
    origen: Mapped[str] = mapped_column(String(20), nullable=False)
    valor: Mapped[Decimal] = mapped_column(NUMERIC(18, 2), nullable=False)
