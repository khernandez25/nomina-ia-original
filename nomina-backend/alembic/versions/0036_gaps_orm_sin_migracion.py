"""Cierra multiples gaps ORM-sin-migracion encontrados por auditoria (mismo
patron que 0033/0035): columnas y tablas completas definidas en modelos
SQLAlchemy que nunca se crearon en la base de datos.

Bloqueaban directamente ejecutar-prenomina (periodo, novedad,
retroactivo_pendiente, embargo) o modulos adyacentes (incapacidad,
detalle_liquidacion, tarifa_incapacidad).

Revision ID: 0036_gaps_orm_sin_migracion
Revises: 0035_m02_concepto_grupo
"""
from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB, NUMERIC, UUID

revision = "0036_gaps_orm_sin_migracion"
down_revision = "0035_m02_concepto_grupo"
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Parche: evitar error RLS por current_setting('app.tenant_id') sin missing_ok
    op.execute("SET app.tenant_id = '00000000-0000-0000-0000-000000000000'")

    # ---- periodo: autorizacion ----
    op.add_column("periodo", sa.Column("autorizado_por", UUID(as_uuid=True), nullable=True))
    op.add_column("periodo", sa.Column("autorizado_at", sa.DateTime(timezone=True), nullable=True))

    # ---- juzgado (nueva tabla, referenciada por embargo.juzgado_id) ----
    op.create_table(
        "juzgado",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("nombre", sa.String(200), nullable=False),
        sa.Column("ciudad", sa.String(100), nullable=False),
        sa.Column("tipo", sa.String(20), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )

    # ---- embargo: columnas faltantes ----
    op.add_column("embargo", sa.Column("incluye_primas", sa.Boolean, nullable=False, server_default=sa.text("false")))
    op.add_column("embargo", sa.Column("incluye_liquidacion", sa.Boolean, nullable=False, server_default=sa.text("false")))
    op.add_column("embargo", sa.Column("juzgado_id", UUID(as_uuid=True), sa.ForeignKey("juzgado.id"), nullable=True))
    op.add_column("embargo", sa.Column("demandante_nombre", sa.String(200), nullable=True))

    # ---- novedad (nueva tabla, consultada por ejecutar-prenomina) ----
    op.create_table(
        "novedad",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("vinculacion_id", UUID(as_uuid=True), nullable=False),
        sa.Column("periodo_id", UUID(as_uuid=True), nullable=True),
        sa.Column("tipo", sa.String(30), nullable=False),
        sa.Column("estado", sa.String(20), nullable=False, server_default="PENDIENTE"),
        sa.Column("dias", sa.Integer, nullable=True, server_default="0"),
        sa.Column("metadata_json", JSONB, nullable=True),
        sa.Column("descripcion", sa.String(500), nullable=True, server_default=""),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )

    # ---- retroactivo_pendiente (nueva tabla, consultada por ejecutar-prenomina) ----
    op.create_table(
        "retroactivo_pendiente",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("vinculacion_id", UUID(as_uuid=True), nullable=False),
        sa.Column("tipo_nomina_id", UUID(as_uuid=True), nullable=False),
        sa.Column("periodo_pago_id", UUID(as_uuid=True), nullable=False),
        sa.Column("salario_anterior", NUMERIC(18, 2), nullable=False),
        sa.Column("salario_nuevo", NUMERIC(18, 2), nullable=False),
        sa.Column("fecha_vigencia", sa.Date, nullable=False),
        sa.Column("fecha_decreto", sa.Date, nullable=False),
        sa.Column("fecha_hasta", sa.Date, nullable=False),
        sa.Column("monto_retroactivo", NUMERIC(18, 2), nullable=False),
        sa.Column("tipo_concepto", sa.String(30), nullable=False, server_default="RETROACTIVO"),
        sa.Column("estado", sa.String(20), nullable=False, server_default="PENDIENTE"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
    )

    # ---- incapacidad: columnas faltantes ----
    op.add_column("incapacidad", sa.Column("documento_url", sa.String(1000), nullable=True))
    op.add_column("incapacidad", sa.Column("documento_nombre", sa.String(255), nullable=True))

    # ---- tarifa_incapacidad (nueva tabla) ----
    op.create_table(
        "tarifa_incapacidad",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("tipo", sa.String(25), nullable=False),
        sa.Column("desde_dia", sa.Integer, nullable=False),
        sa.Column("hasta_dia", sa.Integer, nullable=False),
        sa.Column("tarifa", NUMERIC(6, 4), nullable=False),
        sa.Column("origen_pago", sa.String(20), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )

    # ---- detalle_liquidacion (nueva tabla) ----
    op.create_table(
        "detalle_liquidacion",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("periodo_id", UUID(as_uuid=True), nullable=False),
        sa.Column("vinculacion_id", UUID(as_uuid=True), nullable=False),
        sa.Column("liquidacion_id", UUID(as_uuid=True), sa.ForeignKey("liquidacion_empleado.id"), nullable=False),
        sa.Column("codigo_concepto", sa.String(80), nullable=False),
        sa.Column("nombre_concepto", sa.String(200), nullable=False, server_default=""),
        sa.Column("tipo", sa.String(30), nullable=False),
        sa.Column("base_calculo", NUMERIC(18, 2), nullable=True),
        sa.Column("cantidad", NUMERIC(10, 2), nullable=True),
        sa.Column("valor", NUMERIC(18, 2), nullable=False),
        sa.Column("referencia_id", UUID(as_uuid=True), nullable=True),
        sa.Column("estado", sa.String(20), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_index("ix_detliq_tenant_periodo", "detalle_liquidacion", ["tenant_id", "periodo_id"])
    op.create_index("ix_detliq_tenant_vinc", "detalle_liquidacion", ["tenant_id", "vinculacion_id"])
    op.create_index("ix_detliq_concepto", "detalle_liquidacion", ["tenant_id", "codigo_concepto"])
    op.create_index("ix_detliq_referencia", "detalle_liquidacion", ["referencia_id"])


def downgrade() -> None:
    op.drop_table("detalle_liquidacion")
    op.drop_table("tarifa_incapacidad")
    op.drop_column("incapacidad", "documento_nombre")
    op.drop_column("incapacidad", "documento_url")
    op.drop_table("retroactivo_pendiente")
    op.drop_table("novedad")
    op.drop_column("embargo", "demandante_nombre")
    op.drop_column("embargo", "juzgado_id")
    op.drop_column("embargo", "incluye_liquidacion")
    op.drop_column("embargo", "incluye_primas")
    op.drop_table("juzgado")
    op.drop_column("periodo", "autorizado_at")
    op.drop_column("periodo", "autorizado_por")
