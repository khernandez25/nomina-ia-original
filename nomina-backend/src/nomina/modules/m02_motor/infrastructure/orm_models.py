"""ORM models M02 — Motor de Conceptos.

Tablas: concepto, formula_version, concepto_aplicabilidad, liquidacion_empleado.
"""
from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB, UUID as PgUUID
from sqlalchemy.orm import Mapped, mapped_column

from ....shared.database import Base


class ConceptoModel(Base):
    __tablename__ = "concepto"
    __table_args__ = (
        UniqueConstraint(
            "tenant_id", "concept_code", "vigencia_desde", name="uq_concepto_code_vig"
        ),
        Index("ix_concepto_tenant_code", "tenant_id", "concept_code"),
    )

    id: Mapped[UUID] = mapped_column(PgUUID(as_uuid=True), primary_key=True, default=uuid4)
    tenant_id: Mapped[UUID] = mapped_column(PgUUID(as_uuid=True), nullable=False)
    concept_code: Mapped[str] = mapped_column(String(50), nullable=False)
    concept_name: Mapped[str] = mapped_column(String(100), nullable=False)
    tipo: Mapped[str] = mapped_column(String(30), nullable=False)
    formula: Mapped[str] = mapped_column(String(2000), nullable=False)
    depends_on: Mapped[list[str]] = mapped_column(ARRAY(String(50)), nullable=False)
    priority: Mapped[int] = mapped_column(Integer, nullable=False)
    rounding_rule: Mapped[str] = mapped_column(String(20), nullable=False)
    is_salary_factor: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    enters_ibc: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    enters_parafiscal_base: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_taxable: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    legal_basis: Mapped[str] = mapped_column(String(200), nullable=False)
    vigencia_desde: Mapped[date] = mapped_column(Date, nullable=False)
    vigencia_hasta: Mapped[date | None] = mapped_column(Date, nullable=True)
    applies_to_nomina_types: Mapped[list[str]] = mapped_column(ARRAY(String(20)), nullable=False)
    grupo: Mapped[str] = mapped_column(String(30), nullable=False, default="OTROS")
    used_in_close: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class FormulaVersionModel(Base):
    """Append-only — historial de cambios de fórmula."""

    __tablename__ = "formula_version"
    __table_args__ = (
        UniqueConstraint("concepto_id", "version_number", name="uq_fv_concepto_version"),
    )

    id: Mapped[UUID] = mapped_column(PgUUID(as_uuid=True), primary_key=True, default=uuid4)
    tenant_id: Mapped[UUID] = mapped_column(PgUUID(as_uuid=True), nullable=False)
    concepto_id: Mapped[UUID] = mapped_column(
        PgUUID(as_uuid=True), ForeignKey("concepto.id"), nullable=False
    )
    version_number: Mapped[int] = mapped_column(Integer, nullable=False)
    formula_anterior: Mapped[str] = mapped_column(String(2000), nullable=False)
    formula_nueva: Mapped[str] = mapped_column(String(2000), nullable=False)
    usuario_id: Mapped[UUID] = mapped_column(PgUUID(as_uuid=True), nullable=False)
    acto_soporte: Mapped[str] = mapped_column(String(200), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class ConceptoAplicabilidadModel(Base):
    __tablename__ = "concepto_aplicabilidad"

    concepto_id: Mapped[UUID] = mapped_column(
        PgUUID(as_uuid=True), ForeignKey("concepto.id"), primary_key=True
    )
    tipo_nomina_id: Mapped[UUID] = mapped_column(PgUUID(as_uuid=True), primary_key=True)
    tenant_id: Mapped[UUID] = mapped_column(PgUUID(as_uuid=True), nullable=False)
    aplica_desde: Mapped[date] = mapped_column(Date, nullable=False)
    aplica_hasta: Mapped[date | None] = mapped_column(Date, nullable=True)


class LiquidacionEmpleadoModel(Base):
    """Snapshot inmutable por empleado/período (RNF-02, RNF-03)."""

    __tablename__ = "liquidacion_empleado"
    __table_args__ = (
        UniqueConstraint(
            "periodo_id", "vinculacion_id", "snapshot_version", name="uq_liq_pvs"
        ),
        Index("ix_liq_tenant_periodo", "tenant_id", "periodo_id"),
        Index("ix_liq_input_hash", "input_hash"),
    )

    id: Mapped[UUID] = mapped_column(PgUUID(as_uuid=True), primary_key=True, default=uuid4)
    tenant_id: Mapped[UUID] = mapped_column(PgUUID(as_uuid=True), nullable=False)
    periodo_id: Mapped[UUID] = mapped_column(PgUUID(as_uuid=True), nullable=False)
    vinculacion_id: Mapped[UUID] = mapped_column(PgUUID(as_uuid=True), nullable=False)
    snapshot_version: Mapped[int] = mapped_column(Integer, nullable=False)
    estado: Mapped[str] = mapped_column(String(20), nullable=False)
    conceptos_calculados: Mapped[list[dict]] = mapped_column(JSONB, nullable=False)
    total_devengos: Mapped[Decimal] = mapped_column(Numeric(15, 6), nullable=False)
    total_deducciones: Mapped[Decimal] = mapped_column(Numeric(15, 6), nullable=False)
    neto: Mapped[Decimal] = mapped_column(Numeric(15, 6), nullable=False)
    input_hash: Mapped[str] = mapped_column(String(64), nullable=False)
    ejecutado_por: Mapped[UUID] = mapped_column(PgUUID(as_uuid=True), nullable=False)
    ejecutado_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )


class DetalleLiquidacionModel(Base):
    """Detalle normalizado: una fila por concepto liquidado por empleado/período."""

    __tablename__ = "detalle_liquidacion"
    __table_args__ = (
        Index("ix_detliq_tenant_periodo", "tenant_id", "periodo_id"),
        Index("ix_detliq_tenant_vinc", "tenant_id", "vinculacion_id"),
        Index("ix_detliq_concepto", "tenant_id", "codigo_concepto"),
        Index("ix_detliq_referencia", "referencia_id"),
    )

    id: Mapped[UUID] = mapped_column(PgUUID(as_uuid=True), primary_key=True, default=uuid4)
    tenant_id: Mapped[UUID] = mapped_column(PgUUID(as_uuid=True), nullable=False)
    periodo_id: Mapped[UUID] = mapped_column(PgUUID(as_uuid=True), nullable=False)
    vinculacion_id: Mapped[UUID] = mapped_column(PgUUID(as_uuid=True), nullable=False)
    liquidacion_id: Mapped[UUID] = mapped_column(
        PgUUID(as_uuid=True), ForeignKey("liquidacion_empleado.id", ondelete="CASCADE"), nullable=False
    )
    codigo_concepto: Mapped[str] = mapped_column(String(80), nullable=False)
    nombre_concepto: Mapped[str] = mapped_column(String(200), nullable=False, default="")
    tipo: Mapped[str] = mapped_column(String(30), nullable=False)  # DEVENGO, DEDUCCION, APORTE_EMPLEADOR
    base_calculo: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=True)
    cantidad: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=True)  # dias, horas, unidades
    valor: Mapped[Decimal] = mapped_column(Numeric(18, 2), nullable=False)
    referencia_id: Mapped[UUID | None] = mapped_column(PgUUID(as_uuid=True), nullable=True)  # FK a libranza/embargo/convenio
    estado: Mapped[str] = mapped_column(String(20), nullable=False)  # PRE_NOMINA, APROBADO, CERRADO
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )
