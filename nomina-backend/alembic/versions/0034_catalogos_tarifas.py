"""Catalogos de tarifas legales usados por ejecutar-prenomina (M17): ARL, FSP,
retencion en la fuente. Estas tablas nunca tenian migracion; el endpoint las
consulta con SQL directo y fallaba con "relation does not exist".

Valores sembrados = los mismos fallbacks hardcodeados en aportes_service.py y
retencion_service.py, para que el comportamiento sea identico al fallback.

Revision ID: 0034_catalogos_tarifas
Revises: 0033_m05_quincena_descuentos
"""
from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision = "0034_catalogos_tarifas"
down_revision = "0033_m05_quincena_descuentos"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "tarifa_arl",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("clase_riesgo", sa.Integer, nullable=False, unique=True),
        sa.Column("tarifa", sa.Numeric(7, 5), nullable=False),
    )
    op.execute(
        "INSERT INTO tarifa_arl (clase_riesgo, tarifa) VALUES "
        "(1, 0.00522), (2, 0.01044), (3, 0.02436), (4, 0.04350), (5, 0.06960)"
    )

    op.create_table(
        "tarifa_fsp",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("desde_smlmv", sa.Numeric(8, 4), nullable=False),
        sa.Column("hasta_smlmv", sa.Numeric(8, 4), nullable=False),
        sa.Column("tarifa", sa.Numeric(6, 4), nullable=False),
    )
    op.execute(
        "INSERT INTO tarifa_fsp (desde_smlmv, hasta_smlmv, tarifa) VALUES "
        "(4, 16, 0.01), (16, 17, 0.012), (17, 18, 0.014), "
        "(18, 19, 0.016), (19, 20, 0.018), (20, 999, 0.02)"
    )

    op.create_table(
        "tabla_retencion_fuente",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("desde_uvt", sa.Numeric(10, 2), nullable=False),
        sa.Column("hasta_uvt", sa.Numeric(10, 2), nullable=False),
        sa.Column("tarifa_marginal", sa.Numeric(6, 4), nullable=False),
        sa.Column("uvt_acumulado_base", sa.Numeric(10, 2), nullable=False),
    )
    op.execute(
        "INSERT INTO tabla_retencion_fuente (desde_uvt, hasta_uvt, tarifa_marginal, uvt_acumulado_base) VALUES "
        "(0, 95, 0, 0), (95, 150, 0.19, 0), (150, 360, 0.28, 10.45), "
        "(360, 640, 0.33, 69.25), (640, 945, 0.35, 161.65), "
        "(945, 2300, 0.37, 268.40), (2300, 999999, 0.39, 770.75)"
    )


def downgrade() -> None:
    op.drop_table("tabla_retencion_fuente")
    op.drop_table("tarifa_fsp")
    op.drop_table("tarifa_arl")
