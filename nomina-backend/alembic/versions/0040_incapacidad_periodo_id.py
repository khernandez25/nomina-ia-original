"""Cierra un gap ORM-sin-migracion adicional detectado corriendo la app
localmente contra una BD real: `IncapacidadModel.periodo_id` existe en el
modelo SQLAlchemy (y es requerido por el schema Pydantic de creacion) desde
el modulo M09, pero la columna nunca se agrego a la tabla `incapacidad` —
ni en su migracion original (0011_m09) ni en 0036_gaps_orm_sin_migracion,
que cerro otros gaps de la misma tabla (documento_url/documento_nombre)
pero paso por alto este. Toda consulta a GET /api/v1/incapacidades fallaba
con "column incapacidad.periodo_id does not exist" (HTTP 503).

Se agrega nullable=True (igual que el patron ya usado en 0036 para columnas
nuevas sobre tablas existentes) porque no se puede verificar si hay filas
de produccion sin periodo_id — dado que la columna faltaba, cualquier
INSERT tambien fallaba, asi que es improbable que existan filas reales,
pero no hay forma de confirmarlo desde aca. El modelo ORM se relaja a
Optional para reflejar la columna real; el endpoint de creacion sigue
exigiendo periodo_id en el body (regla de negocio, no constraint de BD).

Revision ID: 0040_incapacidad_periodo_id
Revises: 0039_centro_costo
"""
from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision = "0040_incapacidad_periodo_id"
down_revision = "0039_centro_costo"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("incapacidad", sa.Column("periodo_id", UUID(as_uuid=True), nullable=True))
    op.create_index("ix_incapacidad_tenant_periodo", "incapacidad", ["tenant_id", "periodo_id"])


def downgrade() -> None:
    op.drop_index("ix_incapacidad_tenant_periodo", table_name="incapacidad")
    op.drop_column("incapacidad", "periodo_id")
