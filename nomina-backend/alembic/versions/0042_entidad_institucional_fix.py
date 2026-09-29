"""Cierra otro gap encontrado corriendo la app localmente: GET/PUT
/api/v1/entidad (admin_general_router.py) consulta una tabla llamada
`entidad` con columnas (nit, razon_social, representante_legal, direccion,
ciudad, telefono, email, web), pero la migracion 0028 creo la tabla con
otro nombre, `entidad_institucional`, y sin las columnas `ciudad` ni `web`.
Toda llamada a GET /api/v1/entidad fallaba con
"relation entidad does not exist" (503) — confirmado manualmente.

Como el nombre de tabla esta hardcodeado en varias queries SQL crudas del
router (no en un modelo ORM), la forma mas simple y segura de cerrar la
brecha sin tocar mas codigo es renombrar la tabla existente a la que el
router ya espera, y agregar las columnas faltantes. Tambien se agrega un
UNIQUE(tenant_id) porque el router hace
`INSERT ... ON CONFLICT(tenant_id) DO UPDATE`.

Revision ID: 0042_entidad_institucional_fix
Revises: 0041_fix_rls_tenant_var_ciclo2
"""
from __future__ import annotations

import sqlalchemy as sa
from alembic import op

revision = "0042_entidad_institucional_fix"
down_revision = "0041_fix_rls_tenant_var_ciclo2"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("DROP POLICY IF EXISTS tenant_isolation_entidad_institucional ON entidad_institucional")
    op.rename_table("entidad_institucional", "entidad")
    op.execute("ALTER INDEX IF EXISTS ix_entidad_tenant RENAME TO ix_entidad_institucional_tenant")
    op.add_column("entidad", sa.Column("ciudad", sa.String(120), nullable=True))
    op.add_column("entidad", sa.Column("web", sa.String(300), nullable=True))
    op.create_unique_constraint("uq_entidad_tenant", "entidad", ["tenant_id"])
    op.execute("ALTER TABLE entidad ENABLE ROW LEVEL SECURITY")
    op.execute("""
        CREATE POLICY tenant_isolation_entidad ON entidad
            USING (
                CASE
                    WHEN current_setting('app.tenant_id', true) IS NULL THEN TRUE
                    WHEN current_setting('app.tenant_id', true) = '' THEN TRUE
                    ELSE tenant_id = current_setting('app.tenant_id', true)::uuid
                END
            )
    """)


def downgrade() -> None:
    op.execute("DROP POLICY IF EXISTS tenant_isolation_entidad ON entidad")
    op.drop_constraint("uq_entidad_tenant", "entidad", type_="unique")
    op.drop_column("entidad", "web")
    op.drop_column("entidad", "ciudad")
    op.execute("ALTER INDEX IF EXISTS ix_entidad_institucional_tenant RENAME TO ix_entidad_tenant")
    op.rename_table("entidad", "entidad_institucional")
    op.execute("ALTER TABLE entidad_institucional ENABLE ROW LEVEL SECURITY")
    op.execute(
        "CREATE POLICY tenant_isolation_entidad_institucional ON entidad_institucional "
        "USING (tenant_id = current_setting('app.current_tenant_id')::uuid)"
    )
