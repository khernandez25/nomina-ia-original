"""Segundo bug encontrado en el mismo flujo real de liquidacion (ver 0044):
una vez corregido el trigger de inmutabilidad, el DELETE sobre
liquidacion_empleado en ejecutar-prenomina (y `SnapshotRepository.borrar_previos`,
cuyo propio docstring ya decia "Detalles se borran en cascada (ON DELETE
CASCADE)") fallaba con ForeignKeyViolationError porque la FK
detalle_liquidacion.liquidacion_id -> liquidacion_empleado.id (creada en
0036) nunca tuvo ON DELETE CASCADE. Confirmado manualmente re-ejecutando
la pre-liquidacion de un periodo con detalle_liquidacion ya poblado.

Revision ID: 0045_detalle_liquidacion_cascade
Revises: 0044_fix_liq_inmutable_delete
"""
from __future__ import annotations

from alembic import op

revision = "0045_detalle_liquidacion_cascade"
down_revision = "0044_fix_liq_inmutable_delete"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.drop_constraint(
        "detalle_liquidacion_liquidacion_id_fkey", "detalle_liquidacion", type_="foreignkey"
    )
    op.create_foreign_key(
        "detalle_liquidacion_liquidacion_id_fkey",
        "detalle_liquidacion", "liquidacion_empleado",
        ["liquidacion_id"], ["id"],
        ondelete="CASCADE",
    )


def downgrade() -> None:
    op.drop_constraint(
        "detalle_liquidacion_liquidacion_id_fkey", "detalle_liquidacion", type_="foreignkey"
    )
    op.create_foreign_key(
        "detalle_liquidacion_liquidacion_id_fkey",
        "detalle_liquidacion", "liquidacion_empleado",
        ["liquidacion_id"], ["id"],
    )
