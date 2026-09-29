"""Corrige un bug critico de RLS descubierto corriendo la app localmente
contra una BD real: las 9 migraciones del Ciclo 2 (0023-0031, "Gestion
Humana") crearon politicas RLS con
    USING (tenant_id = current_setting('app.current_tenant_id')::uuid)
pero la aplicacion (TenantMiddleware / bootstrap.py) nunca setea esa
variable de sesion — siempre setea `app.tenant_id` (ver migracion 0037,
que ya corrigio el mismo problema para `users`/`audit_log`).

`current_setting('app.current_tenant_id')` sin el flag missing_ok lanza
`unrecognized configuration parameter` cuando la variable nunca se seteo
en la sesion. Con las 42 tablas del Ciclo 2 vacias (BD nueva) esto no se
nota — Postgres no evalua la politica RLS si no hay filas — pero en cuanto
exista una sola fila en cualquiera de estas tablas, CUALQUIER SELECT
(de cualquier tenant) contra esa tabla falla con 500/503. Confirmado
manualmente: `SELECT current_setting('app.current_tenant_id')` con una
sesion nueva -> ERROR "parametro de configuracion «app.current_tenant_id»
no reconocido".

Afecta las 42 tablas de Hoja de Vida, Expediente, Situaciones
Administrativas, Seleccion, Dotacion, Evaluacion de Desempeño,
Competencias, Manuales de Funciones, Calendario, Sedes, Entidad
Institucional, Organigrama, Planta de Cargos e Integraciones — es decir,
el ciclo "Gestion Humana" completo (aidlc-state.md lo describe como
"42 new tables (all with RLS)").

Se reemplazan las 42 politicas por el mismo patron defensivo de 0037
(CASE ... que trata NULL/'' como "sin restriccion" en vez de fallar).

Revision ID: 0041_fix_rls_tenant_var_ciclo2
Revises: 0040_incapacidad_periodo_id
"""
from __future__ import annotations

from alembic import op

revision = "0041_fix_rls_tenant_var_ciclo2"
down_revision = "0040_incapacidad_periodo_id"
branch_labels = None
depends_on = None

_TABLES = [
    # 0023 — Hoja de Vida + Expediente
    "nivel_educativo", "formacion_academica", "experiencia_laboral",
    "tarjeta_profesional", "competencia_empleado", "certificacion_empleado",
    "expediente_digital", "vinculacion_documento",
    # 0024 — Situaciones Administrativas
    "situacion_administrativa",
    # 0025 — Seleccion + Dotacion
    "convocatoria", "postulante", "criterio_evaluacion", "evaluacion_postulante",
    "articulo_dotacion", "talla_empleado", "proveedor_dotacion",
    "orden_compra", "linea_orden_compra", "entrega_dotacion",
    # 0026 — Evaluacion de Desempeño + Competencias
    "competencia", "periodo_evaluacion", "escala_calificacion",
    "compromiso_laboral", "evidencia_compromiso",
    "competencia_evaluacion", "calificacion_desempeno",
    # 0027 — Manuales de Funciones
    "manual_funciones", "funcion_cargo", "competencia_cargo",
    "requisito_cargo", "equivalencia_requisito",
    # 0028 — Calendario + Sedes + Entidad
    "calendario_festivo", "evento_institucional", "sede", "entidad_institucional",
    # 0029 — Organigrama
    "dependencia",
    # 0030 — Planta de Cargos
    "grado_salarial", "clasificacion_empleo", "nomenclatura_dafp",
    # 0031 — Integraciones
    "workflow_definicion", "workflow_instancia", "notificacion",
]

_NEW_POLICY = """
    CREATE POLICY tenant_isolation_{tbl} ON {tbl}
        USING (
            CASE
                WHEN current_setting('app.tenant_id', true) IS NULL THEN TRUE
                WHEN current_setting('app.tenant_id', true) = '' THEN TRUE
                ELSE tenant_id = current_setting('app.tenant_id', true)::uuid
            END
        )
"""

_OLD_POLICY = """
    CREATE POLICY tenant_isolation_{tbl} ON {tbl}
        USING (tenant_id = current_setting('app.current_tenant_id')::uuid)
"""


def upgrade() -> None:
    for tbl in _TABLES:
        op.execute(f"DROP POLICY IF EXISTS tenant_isolation_{tbl} ON {tbl}")
        op.execute(_NEW_POLICY.format(tbl=tbl))


def downgrade() -> None:
    for tbl in _TABLES:
        op.execute(f"DROP POLICY IF EXISTS tenant_isolation_{tbl} ON {tbl}")
        op.execute(_OLD_POLICY.format(tbl=tbl))
