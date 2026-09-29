"""M02 concepto: agregar columna grupo faltante en el modelo ORM (mismo patron
que 0033_m05_quincena_descuentos: campo en ORM sin migracion).

Revision ID: 0035_m02_concepto_grupo
Revises: 0034_catalogos_tarifas
"""
from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0035_m02_concepto_grupo"
down_revision = "0034_catalogos_tarifas"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "concepto",
        sa.Column("grupo", sa.String(30), nullable=False, server_default="OTROS"),
    )


def downgrade() -> None:
    op.drop_column("concepto", "grupo")
