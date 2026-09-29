"""M05 tipos_nomina: agregar columna quincena_descuentos faltante en el modelo ORM.

Revision ID: 0033_m05_quincena_descuentos
Revises: 0032_tenants
"""
from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0033_m05_quincena_descuentos"
down_revision = "0032_tenants"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "tipo_nomina",
        sa.Column(
            "quincena_descuentos",
            sa.String(10),
            nullable=False,
            server_default="SEGUNDA",
        ),
    )


def downgrade() -> None:
    op.drop_column("tipo_nomina", "quincena_descuentos")
