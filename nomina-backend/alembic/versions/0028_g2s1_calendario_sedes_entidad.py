"""G2S1 — Calendario + Sedes + Datos Institucionales.

Tables: calendario_festivo, evento_institucional, sede, entidad_institucional.
RLS on all tables.

Revision ID: 0028_g2s1_calendario_sedes
Revises: 0027_g1s5_manuales_funciones
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

revision = "0028_g2s1_calendario_sedes"
down_revision = "0027_g1s5_manuales_funciones"
branch_labels = None
depends_on = None

def upgrade() -> None:
    op.create_table("calendario_festivo",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("fecha", sa.Date, nullable=False),
        sa.Column("nombre", sa.String(200), nullable=False),
        sa.Column("ambito", sa.String(20), nullable=False),
        sa.Column("anio", sa.Integer, nullable=False),
        sa.Column("sede_id", UUID(as_uuid=True), nullable=True),
        sa.Column("activo", sa.Boolean, nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_cal_tenant_anio", "calendario_festivo", ["tenant_id", "anio"])
    op.create_index("ix_cal_fecha", "calendario_festivo", ["tenant_id", "fecha"])

    op.create_table("evento_institucional",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("nombre", sa.String(200), nullable=False),
        sa.Column("fecha", sa.Date, nullable=False),
        sa.Column("tipo", sa.String(30), nullable=False),
        sa.Column("descripcion", sa.Text, nullable=True),
        sa.Column("aplica_como_no_laborable", sa.Boolean, nullable=False, server_default=sa.text("false")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_evento_tenant", "evento_institucional", ["tenant_id"])

    op.create_table("sede",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("nombre", sa.String(200), nullable=False),
        sa.Column("tipo", sa.String(20), nullable=False),
        sa.Column("direccion", sa.String(300), nullable=True),
        sa.Column("ciudad", sa.String(100), nullable=True),
        sa.Column("departamento", sa.String(100), nullable=True),
        sa.Column("telefono", sa.String(30), nullable=True),
        sa.Column("centro_costo_id", UUID(as_uuid=True), nullable=True),
        sa.Column("activa", sa.Boolean, nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_sede_tenant", "sede", ["tenant_id"])

    op.create_table("entidad_institucional",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("nit", sa.String(20), nullable=False),
        sa.Column("razon_social", sa.String(300), nullable=False),
        sa.Column("representante_legal", sa.String(200), nullable=True),
        sa.Column("direccion", sa.String(300), nullable=True),
        sa.Column("telefono", sa.String(30), nullable=True),
        sa.Column("email", sa.String(200), nullable=True),
        sa.Column("logo_key", sa.String(500), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_entidad_tenant", "entidad_institucional", ["tenant_id"])

    for tbl in ["calendario_festivo", "evento_institucional", "sede", "entidad_institucional"]:
        op.execute(f"ALTER TABLE {tbl} ENABLE ROW LEVEL SECURITY")
        op.execute(f"CREATE POLICY tenant_isolation_{tbl} ON {tbl} USING (tenant_id = current_setting('app.current_tenant_id')::uuid)")

def downgrade() -> None:
    for tbl in ["entidad_institucional", "sede", "evento_institucional", "calendario_festivo"]:
        op.execute(f"DROP POLICY IF EXISTS tenant_isolation_{tbl} ON {tbl}")
        op.drop_table(tbl)
