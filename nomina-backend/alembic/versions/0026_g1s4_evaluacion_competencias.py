"""G1S4 — Evaluación de Desempeño + Catálogo Competencias.

Tables: competencia, periodo_evaluacion, escala_calificacion, compromiso_laboral,
        evidencia_compromiso, competencia_evaluacion, calificacion_desempeno.
RLS on all tables.

Revision ID: 0026_g1s4_eval_competencias
Revises: 0025_g1s3_seleccion_dotacion
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID

revision = "0026_g1s4_eval_competencias"
down_revision = "0025_g1s3_seleccion_dotacion"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table("competencia",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("nombre", sa.String(200), nullable=False),
        sa.Column("descripcion", sa.Text, nullable=True),
        sa.Column("tipo", sa.String(30), nullable=False),
        sa.Column("nivel_jerarquico", sa.String(30), nullable=True),
        sa.Column("activo", sa.Boolean, nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_competencia_tenant", "competencia", ["tenant_id"])
    op.create_index("ix_competencia_tipo", "competencia", ["tenant_id", "tipo"])

    op.create_table("periodo_evaluacion",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("nombre", sa.String(200), nullable=False),
        sa.Column("fecha_inicio", sa.Date, nullable=False),
        sa.Column("fecha_fin", sa.Date, nullable=False),
        sa.Column("estado", sa.String(20), nullable=False, server_default="configuracion"),
        sa.Column("peso_compromisos", sa.Numeric(5, 2), nullable=False, server_default="70"),
        sa.Column("peso_competencias", sa.Numeric(5, 2), nullable=False, server_default="30"),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_periodo_eval_tenant", "periodo_evaluacion", ["tenant_id"])

    op.create_table("escala_calificacion",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("periodo_id", UUID(as_uuid=True), sa.ForeignKey("periodo_evaluacion.id"), nullable=False),
        sa.Column("nombre", sa.String(100), nullable=False),
        sa.Column("rango_min", sa.Numeric(5, 2), nullable=False),
        sa.Column("rango_max", sa.Numeric(5, 2), nullable=False),
    )
    op.create_index("ix_escala_periodo", "escala_calificacion", ["periodo_id"])

    op.create_table("compromiso_laboral",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("periodo_id", UUID(as_uuid=True), sa.ForeignKey("periodo_evaluacion.id"), nullable=False),
        sa.Column("vinculacion_id", UUID(as_uuid=True), sa.ForeignKey("vinculacion.id"), nullable=False),
        sa.Column("descripcion", sa.Text, nullable=False),
        sa.Column("peso_porcentual", sa.Numeric(5, 2), nullable=False),
        sa.Column("meta", sa.Text, nullable=False),
        sa.Column("indicador", sa.String(200), nullable=True),
        sa.Column("avance_porcentual", sa.Numeric(5, 2), nullable=True),
        sa.Column("observaciones_seguimiento", sa.Text, nullable=True),
        sa.Column("resultado_puntaje", sa.Numeric(5, 2), nullable=True),
        sa.Column("observaciones_resultado", sa.Text, nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_compromiso_periodo_vinc", "compromiso_laboral", ["periodo_id", "vinculacion_id"])

    op.create_table("evidencia_compromiso",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("compromiso_id", UUID(as_uuid=True), sa.ForeignKey("compromiso_laboral.id"), nullable=False),
        sa.Column("descripcion", sa.Text, nullable=False),
        sa.Column("adjunto_key", sa.String(500), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_evidencia_compromiso", "evidencia_compromiso", ["compromiso_id"])

    op.create_table("competencia_evaluacion",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("periodo_id", UUID(as_uuid=True), sa.ForeignKey("periodo_evaluacion.id"), nullable=False),
        sa.Column("vinculacion_id", UUID(as_uuid=True), sa.ForeignKey("vinculacion.id"), nullable=False),
        sa.Column("competencia_id", UUID(as_uuid=True), sa.ForeignKey("competencia.id"), nullable=False),
        sa.Column("puntaje", sa.Numeric(5, 2), nullable=False),
        sa.Column("observaciones", sa.Text, nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_comp_eval_periodo_vinc", "competencia_evaluacion", ["periodo_id", "vinculacion_id"])

    op.create_table("calificacion_desempeno",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("periodo_id", UUID(as_uuid=True), sa.ForeignKey("periodo_evaluacion.id"), nullable=False),
        sa.Column("vinculacion_id", UUID(as_uuid=True), sa.ForeignKey("vinculacion.id"), nullable=False),
        sa.Column("puntaje_compromisos", sa.Numeric(5, 2), nullable=False),
        sa.Column("puntaje_competencias", sa.Numeric(5, 2), nullable=False),
        sa.Column("puntaje_total", sa.Numeric(5, 2), nullable=False),
        sa.Column("nivel", sa.String(50), nullable=False),
        sa.Column("observaciones", sa.Text, nullable=True),
        sa.Column("evaluador_id", UUID(as_uuid=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now()),
    )
    op.create_index("ix_calificacion_periodo_vinc", "calificacion_desempeno", ["periodo_id", "vinculacion_id"])

    _tables = [
        "competencia", "periodo_evaluacion", "escala_calificacion",
        "compromiso_laboral", "evidencia_compromiso",
        "competencia_evaluacion", "calificacion_desempeno",
    ]
    for tbl in _tables:
        op.execute(f"ALTER TABLE {tbl} ENABLE ROW LEVEL SECURITY")
        op.execute(f"CREATE POLICY tenant_isolation_{tbl} ON {tbl} USING (tenant_id = current_setting('app.current_tenant_id')::uuid)")


def downgrade() -> None:
    for tbl in ["calificacion_desempeno", "competencia_evaluacion", "evidencia_compromiso", "compromiso_laboral", "escala_calificacion", "periodo_evaluacion", "competencia"]:
        op.execute(f"DROP POLICY IF EXISTS tenant_isolation_{tbl} ON {tbl}")
        op.drop_table(tbl)
