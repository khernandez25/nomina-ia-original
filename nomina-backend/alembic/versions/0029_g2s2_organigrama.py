"""G2S2 — Organigrama (dependencia).

Revision ID: 0029_g2s2_organigrama
Revises: 0028_g2s1_calendario_sedes_entidad
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

revision = "0029_g2s2_organigrama"
down_revision = "0028_g2s1_calendario_sedes"
branch_labels = None
depends_on = None

def upgrade() -> None:
    op.create_table("dependencia",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("nombre", sa.String(200), nullable=False),
        sa.Column("codigo", sa.String(20), nullable=False),
        sa.Column("sigla", sa.String(20), nullable=True),
        sa.Column("nivel", sa.String(20), nullable=False),
        sa.Column("tipo", sa.String(50), nullable=True),
        sa.Column("parent_id", UUID(as_uuid=True), sa.ForeignKey("dependencia.id"), nullable=True),
        sa.Column("centro_costo_id", UUID(as_uuid=True), nullable=True),
        sa.Column("sede_id", UUID(as_uuid=True), nullable=True),
        sa.Column("responsable_vinc_id", UUID(as_uuid=True), nullable=True),
        sa.Column("estado", sa.String(20), nullable=False, server_default="activo"),
        sa.Column("orden", sa.Integer, nullable=False, server_default="0"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
        sa.UniqueConstraint("tenant_id", "codigo", name="uq_dep_codigo"),
    )
    op.create_index("ix_dep_tenant", "dependencia", ["tenant_id"])
    op.create_index("ix_dep_parent", "dependencia", ["parent_id"])
    op.execute("ALTER TABLE dependencia ENABLE ROW LEVEL SECURITY")
    op.execute("CREATE POLICY tenant_isolation_dependencia ON dependencia USING (tenant_id = current_setting('app.current_tenant_id')::uuid)")

def downgrade() -> None:
    op.execute("DROP POLICY IF EXISTS tenant_isolation_dependencia ON dependencia")
    op.drop_table("dependencia")
