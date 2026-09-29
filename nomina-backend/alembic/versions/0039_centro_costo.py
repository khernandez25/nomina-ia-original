"""Cierra el gap ORM-sin-migracion del modulo Centro de Costo (auditoria
tecnica §3.1): CentroCostoModel/AsignacionCentroCostoModel y su router bajo
/api/v1/centros-costo existen desde m31_centros_costo, pero las tablas
`centro_costo` y `asignacion_centro_costo` nunca se crearon — toda llamada
real fallaba en runtime con "relation does not exist".

Tambien resuelve §3.2: `dependencia.centro_costo_id` (migracion 0029) y
`sede.centro_costo_id` (migracion 0028) se agregaron como UUID sueltos sin
Foreign Key hacia el catalogo real. Se agrega la FK ahora que la tabla existe.

Revision ID: 0039_centro_costo
Revises: 0038_rbac_roles_permisos
"""
from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import NUMERIC, UUID

revision = "0039_centro_costo"
down_revision = "0038_rbac_roles_permisos"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("SET app.tenant_id = '00000000-0000-0000-0000-000000000000'")

    op.create_table(
        "centro_costo",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("codigo", sa.String(30), nullable=False),
        sa.Column("nombre", sa.String(200), nullable=False),
        sa.Column("estado", sa.String(10), nullable=False, server_default="ACTIVO"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("tenant_id", "codigo", name="uq_centro_costo_tenant_codigo"),
    )

    op.create_table(
        "asignacion_centro_costo",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("vinculacion_id", UUID(as_uuid=True), nullable=False),
        sa.Column("centro_costo_id", UUID(as_uuid=True), sa.ForeignKey("centro_costo.id"), nullable=False),
        sa.Column("porcentaje", NUMERIC(5, 2), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )

    op.create_index("ix_centro_costo_tenant", "centro_costo", ["tenant_id"])
    op.create_index("ix_asig_centro_costo_tenant", "asignacion_centro_costo", ["tenant_id"])
    op.create_index("ix_asig_centro_costo_vinculacion", "asignacion_centro_costo", ["tenant_id", "vinculacion_id"])

    for tbl in ("centro_costo", "asignacion_centro_costo"):
        op.execute(f"ALTER TABLE {tbl} ENABLE ROW LEVEL SECURITY")
        op.execute(f"""
            CREATE POLICY tenant_isolation_{tbl} ON {tbl}
                USING (
                    CASE
                        WHEN current_setting('app.tenant_id', true) IS NULL THEN TRUE
                        WHEN current_setting('app.tenant_id', true) = '' THEN TRUE
                        ELSE tenant_id = current_setting('app.tenant_id', true)::uuid
                    END
                )
        """)

    # §3.2 — dependencia.centro_costo_id y sede.centro_costo_id quedaron sin FK
    # porque el catalogo aun no existia. Filas huerfanas (si las hay) se limpian
    # antes de forzar la constraint para que el ALTER TABLE no falle.
    op.execute("UPDATE dependencia SET centro_costo_id = NULL "
               "WHERE centro_costo_id IS NOT NULL "
               "AND centro_costo_id NOT IN (SELECT id FROM centro_costo)")
    op.execute("UPDATE sede SET centro_costo_id = NULL "
               "WHERE centro_costo_id IS NOT NULL "
               "AND centro_costo_id NOT IN (SELECT id FROM centro_costo)")
    op.create_foreign_key(
        "fk_dependencia_centro_costo", "dependencia", "centro_costo",
        ["centro_costo_id"], ["id"],
    )
    op.create_foreign_key(
        "fk_sede_centro_costo", "sede", "centro_costo",
        ["centro_costo_id"], ["id"],
    )


def downgrade() -> None:
    op.drop_constraint("fk_sede_centro_costo", "sede", type_="foreignkey")
    op.drop_constraint("fk_dependencia_centro_costo", "dependencia", type_="foreignkey")
    op.execute("DROP POLICY IF EXISTS tenant_isolation_asignacion_centro_costo ON asignacion_centro_costo")
    op.execute("DROP POLICY IF EXISTS tenant_isolation_centro_costo ON centro_costo")
    op.drop_table("asignacion_centro_costo")
    op.drop_table("centro_costo")
