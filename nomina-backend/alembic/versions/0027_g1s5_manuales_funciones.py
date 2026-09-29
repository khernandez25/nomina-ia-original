"""G1S5 — Manuales de Funciones.

Tables: manual_funciones, funcion_cargo, competencia_cargo,
        requisito_cargo, equivalencia_requisito.
RLS on all tables.

Revision ID: 0027_g1s5_manuales_funciones
Revises: 0026_g1s4_evaluacion_competencias
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import ARRAY, UUID

revision = "0027_g1s5_manuales_funciones"
down_revision = "0026_g1s4_eval_competencias"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table("manual_funciones",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("cargo_id", UUID(as_uuid=True), sa.ForeignKey("cargo.id"), nullable=False),
        sa.Column("version", sa.Integer, nullable=False, server_default="1"),
        sa.Column("proposito", sa.Text, nullable=False),
        sa.Column("contribuciones", sa.Text, nullable=True),
        sa.Column("conocimientos_basicos", sa.Text, nullable=True),
        sa.Column("conocimientos_esenciales", sa.Text, nullable=True),
        sa.Column("codigo_dafp", sa.String(20), nullable=True),
        sa.Column("denominacion_dafp", sa.String(200), nullable=True),
        sa.Column("grado", sa.String(20), nullable=True),
        sa.Column("nivel_jerarquico", sa.String(30), nullable=True),
        sa.Column("acto_tipo", sa.String(30), nullable=True),
        sa.Column("acto_numero", sa.String(50), nullable=True),
        sa.Column("acto_fecha", sa.Date, nullable=True),
        sa.Column("vigencia_desde", sa.Date, nullable=True),
        sa.Column("es_borrador", sa.Boolean, nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_manual_cargo", "manual_funciones", ["tenant_id", "cargo_id"])
    op.create_index("ix_manual_version", "manual_funciones", ["cargo_id", "version"])

    op.create_table("funcion_cargo",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("manual_id", UUID(as_uuid=True), sa.ForeignKey("manual_funciones.id"), nullable=False),
        sa.Column("descripcion", sa.Text, nullable=False),
        sa.Column("orden", sa.Integer, nullable=False),
    )
    op.create_index("ix_funcion_manual", "funcion_cargo", ["manual_id"])

    op.create_table("competencia_cargo",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("manual_id", UUID(as_uuid=True), sa.ForeignKey("manual_funciones.id"), nullable=False),
        sa.Column("competencia_id", UUID(as_uuid=True), sa.ForeignKey("competencia.id"), nullable=False),
        sa.Column("nivel_dominio", sa.String(20), nullable=False),
    )
    op.create_index("ix_comp_cargo_manual", "competencia_cargo", ["manual_id"])

    op.create_table("requisito_cargo",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("manual_id", UUID(as_uuid=True), sa.ForeignKey("manual_funciones.id"), nullable=False),
        sa.Column("nivel_educativo_minimo_id", UUID(as_uuid=True), sa.ForeignKey("nivel_educativo.id"), nullable=False),
        sa.Column("areas_conocimiento", ARRAY(sa.String(100)), nullable=False),
        sa.Column("experiencia_minima_meses", sa.Integer, nullable=False, server_default="0"),
        sa.Column("tipo_experiencia", sa.String(20), nullable=False, server_default="cualquiera"),
    )
    op.create_index("ix_requisito_manual", "requisito_cargo", ["manual_id"])

    op.create_table("equivalencia_requisito",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("manual_id", UUID(as_uuid=True), sa.ForeignKey("manual_funciones.id"), nullable=False),
        sa.Column("descripcion", sa.Text, nullable=False),
        sa.Column("meses_experiencia", sa.Integer, nullable=False),
        sa.Column("tipo_experiencia", sa.String(20), nullable=False),
        sa.Column("nivel_educativo_equivalente_id", UUID(as_uuid=True), sa.ForeignKey("nivel_educativo.id"), nullable=False),
    )
    op.create_index("ix_equiv_manual", "equivalencia_requisito", ["manual_id"])

    for tbl in ["manual_funciones", "funcion_cargo", "competencia_cargo", "requisito_cargo", "equivalencia_requisito"]:
        op.execute(f"ALTER TABLE {tbl} ENABLE ROW LEVEL SECURITY")
        op.execute(f"CREATE POLICY tenant_isolation_{tbl} ON {tbl} USING (tenant_id = current_setting('app.current_tenant_id')::uuid)")


def downgrade() -> None:
    for tbl in ["equivalencia_requisito", "requisito_cargo", "competencia_cargo", "funcion_cargo", "manual_funciones"]:
        op.execute(f"DROP POLICY IF EXISTS tenant_isolation_{tbl} ON {tbl}")
        op.drop_table(tbl)
