"""Fix RLS policies to handle empty-string tenant_id.

El error ``invalid input syntax for type uuid: ""`` ocurre cuando
``current_setting('app.tenant_id', true)`` devuelve un string vacío
y la política RLS intenta castearlo a UUID.

Se reemplazan las políticas RLS de users y audit_log por un CASE que
maneja NULL y string vacío ANTES del casteo a UUID.

Revision ID: 0037_fix_rls_uuid_cast
Revises: 0036_gaps_orm_sin_migracion
"""
from alembic import op

revision = "0037_fix_rls_uuid_cast"
down_revision = "0036_gaps_orm_sin_migracion"
branch_labels = None
depends_on = None

_NEW_POLICY = """
CREATE POLICY {policy_name} ON {table}
    USING (
        CASE
            WHEN current_setting('app.tenant_id', true) IS NULL THEN TRUE
            WHEN current_setting('app.tenant_id', true) = '' THEN TRUE
            WHEN tenant_id IS NULL THEN TRUE
            ELSE tenant_id = current_setting('app.tenant_id', true)::uuid
        END
    )
"""

_ORIGINAL_POLICY = """
CREATE POLICY {policy_name} ON {table}
    USING (tenant_id IS NULL OR tenant_id = current_setting('app.tenant_id', true)::uuid)
"""


def upgrade() -> None:
    op.execute("DROP POLICY tenant_isolation_users ON users;")
    op.execute(_NEW_POLICY.format(policy_name="tenant_isolation_users", table="users"))
    op.execute("DROP POLICY tenant_isolation_audit ON audit_log;")
    op.execute(_NEW_POLICY.format(policy_name="tenant_isolation_audit", table="audit_log"))


def downgrade() -> None:
    op.execute("DROP POLICY tenant_isolation_users ON users;")
    op.execute(_ORIGINAL_POLICY.format(policy_name="tenant_isolation_users", table="users"))
    op.execute("DROP POLICY tenant_isolation_audit ON audit_log;")
    op.execute(_ORIGINAL_POLICY.format(policy_name="tenant_isolation_audit", table="audit_log"))
