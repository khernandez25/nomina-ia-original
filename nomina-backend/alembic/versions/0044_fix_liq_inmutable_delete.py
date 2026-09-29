"""Bug encontrado corriendo el flujo real de liquidacion localmente:
raise_liquidacion_inmutable() (migracion 0003) hace `RETURN NEW;` de forma
incondicional. En un trigger BEFORE DELETE, NEW siempre es NULL -- Postgres
interpreta un retorno NULL como "cancela la operacion", asi que el DELETE en
liquidacion_empleado (usado por ejecutar-prenomina para reemplazar snapshots
previos de un periodo en PRE_NOMINA) se ejecutaba sin error pero borraba 0
filas. El INSERT siguiente choca entonces con `uq_liq_pvs` (periodo_id,
vinculacion_id, snapshot_version) y el endpoint responde 500/503 cada vez
que se re-ejecuta la pre-liquidacion de un periodo ya calculado (confirmado
manualmente vía la UI: /periodos/{id}/prenomina).

Se corrige devolviendo OLD en DELETE (y NEW en UPDATE), preservando la
inmutabilidad para estado in (APROBADO, CERRADO).

Revision ID: 0044_fix_liq_inmutable_delete
Revises: 0043_calendario_festivo_tipo
"""
from __future__ import annotations

from alembic import op

revision = "0044_fix_liq_inmutable_delete"
down_revision = "0043_calendario_festivo_tipo"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute(
        """
        CREATE OR REPLACE FUNCTION raise_liquidacion_inmutable() RETURNS trigger AS $$
        BEGIN
            IF (TG_OP IN ('UPDATE','DELETE')) AND OLD.estado IN ('APROBADO','CERRADO') THEN
                RAISE EXCEPTION 'liquidacion_empleado en estado % es inmutable', OLD.estado;
            END IF;
            IF TG_OP = 'DELETE' THEN
                RETURN OLD;
            END IF;
            RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
        """
    )


def downgrade() -> None:
    op.execute(
        """
        CREATE OR REPLACE FUNCTION raise_liquidacion_inmutable() RETURNS trigger AS $$
        BEGIN
            IF (TG_OP IN ('UPDATE','DELETE')) AND OLD.estado IN ('APROBADO','CERRADO') THEN
                RAISE EXCEPTION 'liquidacion_empleado en estado % es inmutable', OLD.estado;
            END IF;
            RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
        """
    )
