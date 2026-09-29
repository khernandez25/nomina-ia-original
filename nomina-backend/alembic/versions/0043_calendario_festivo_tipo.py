"""Otro gap encontrado corriendo la app localmente: el router de
calendario-festivos (admin_general_router.py, GET y POST) lee/escribe una
columna `tipo` en `calendario_festivo`, pero la migracion 0028 la creo con
el nombre `ambito`. Toda llamada a GET /api/v1/calendario-festivos fallaba
con "column calendario_festivo.tipo does not exist" (503) — confirmado
manualmente. Se renombra la columna para que coincida con lo que el router
(y el frontend, que ya usa "tipo": NACIONAL/REGIONAL/etc.) esperan.

Revision ID: 0043_calendario_festivo_tipo
Revises: 0042_entidad_institucional_fix
"""
from __future__ import annotations

from alembic import op

revision = "0043_calendario_festivo_tipo"
down_revision = "0042_entidad_institucional_fix"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.alter_column("calendario_festivo", "ambito", new_column_name="tipo")


def downgrade() -> None:
    op.alter_column("calendario_festivo", "tipo", new_column_name="ambito")
