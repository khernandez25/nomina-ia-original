"""Cierra el gap ORM-sin-migracion del modulo de Roles y Permisos (auditoria
tecnica §2.1): rbac_router.py hace SQL crudo contra `rol`, `permiso`,
`rol_permiso` y `usuario_rol`, pero ninguna de las cuatro existia en las
migraciones de Alembic. Toda llamada real a /admin/roles o /admin/permisos
fallaba en runtime con "relation does not exist".

Crea las cuatro tablas, RLS sobre `rol` (tenant-scoped; `permiso` es un
catalogo global sin tenant_id, tal como lo consulta rbac_router.listar_permisos)
y precarga el catalogo de permisos tipo PAGINA, uno por cada ruta del menu
del frontend (app-shell.tsx NAV), usando el href como codigo para que el
frontend pueda filtrar el menu 1:1 contra los permisos asignados a cada rol.

Revision ID: 0038_rbac_roles_permisos
Revises: 0037_fix_rls_uuid_cast
"""
from __future__ import annotations

import uuid

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision = "0038_rbac_roles_permisos"
down_revision = "0037_fix_rls_uuid_cast"
branch_labels = None
depends_on = None


# (codigo=href, nombre, modulo=grupo del menu) — espejo exacto de NAV en
# nomina-frontend/src/components/app-shell.tsx
_PAGINAS = [
    ("/", "Resumen", "Operación"),
    ("/periodos", "Períodos", "Operación"),
    ("/prenomina", "Liquidar pre-nómina", "Operación"),
    ("/maestros", "Personas", "Operación"),
    ("/cargos", "Cargos", "Operación"),
    ("/centros-costo", "Centros de costo", "Operación"),
    ("/aumentos", "Aumentos / Retro", "Operación"),
    ("/novedades", "Novedades", "Operación"),
    ("/vacaciones", "Vacaciones", "Novedades"),
    ("/vacaciones/libro", "Libro vacaciones", "Novedades"),
    ("/incapacidades", "Incapacidades", "Novedades"),
    ("/incapacidades/tarifas", "Tarifas incapacidad", "Novedades"),
    ("/libranzas", "Libranzas", "Novedades"),
    ("/libranzas/estado-cuenta", "Estado de cuenta", "Novedades"),
    ("/suspensiones", "Suspensiones/Licencias", "Novedades"),
    ("/embargos", "Embargos", "Novedades"),
    ("/embargos/estado-cuenta", "Edo. cuenta embargo", "Novedades"),
    ("/convenios", "Convenios", "Novedades"),
    ("/pila", "PILA", "Aportes"),
    ("/conciliacion", "Conciliación", "Aportes"),
    ("/convenciones", "Convenciones", "Aportes"),
    ("/sustitucion", "Sustitución", "Aportes"),
    ("/mesada-dividida", "Mesada pensional", "Aportes"),
    ("/provisiones", "Provisiones", "Cierre"),
    ("/interfaz-contable", "Interfaz contable", "Cierre"),
    ("/comprobantes", "Comprobantes nómina", "Cierre"),
    ("/liquidacion-definitiva", "Liquidación definitiva", "Cierre"),
    ("/dispersion", "Dispersión bancaria", "Cierre"),
    ("/nomina-electronica", "Nomina electronica", "Cierre"),
    ("/prima", "Prima semestral", "Cierre"),
    ("/cesantias", "Cesantias anuales", "Cierre"),
    ("/presupuestal", "CDP / RP", "Cierre"),
    ("/portal", "Portal empleado", "Cierre"),
    ("/certificado-220", "Certificado F220", "Tributario"),
    ("/deducciones", "Deducciones ET", "Tributario"),
    ("/reportes", "Reportes", "Analítica"),
    ("/migracion", "Migracion IA", "Analítica"),
    ("/asistente", "Asistente IA", "Analítica"),
    ("/agentes", "Multi-agente", "Analítica"),
    ("/portal-operadoras", "Portal operadoras", "Analítica"),
    ("/empresas", "Empresas", "Configuración"),
    ("/usuarios", "Usuarios", "Configuración"),
    ("/roles", "Roles y permisos", "Configuración"),
    ("/parametros", "Parámetros", "Configuración"),
    ("/entidades-ss", "Entidades SS", "Configuración"),
    ("/conceptos", "Conceptos DSL", "Configuración"),
    ("/tipos-nomina", "Tipos de nómina", "Configuración"),
    ("/sindicatos", "Sindicatos", "Configuración"),
    ("/calendario-festivos", "Calendario festivos", "Configuración"),
    ("/sedes", "Sedes", "Configuración"),
    ("/entidad", "Datos institucionales", "Configuración"),
    ("/hoja-vida", "Hoja de Vida", "Gestión Humana"),
    ("/expediente", "Expediente Digital", "Gestión Humana"),
    ("/situaciones-admin", "Situaciones Admin.", "Gestión Humana"),
    ("/seleccion", "Selección", "Gestión Humana"),
    ("/dotacion", "Dotación", "Gestión Humana"),
    ("/documentos", "Documentos", "Gestión Humana"),
    ("/tramites", "Trámites EPS", "Gestión Humana"),
    ("/evaluacion-desempeno", "Evaluación", "Evaluación"),
    ("/competencias", "Competencias", "Evaluación"),
    ("/manuales-funciones", "Manuales Funciones", "Evaluación"),
    ("/organigrama", "Organigrama", "Estructura"),
    ("/grados-salariales", "Grados salariales", "Estructura"),
    ("/planta-cargos", "Planta de Cargos", "Estructura"),
    ("/notificaciones", "Notificaciones", "Estructura"),
    ("/reportes-th", "Reportes TH", "Estructura"),
]


def upgrade() -> None:
    op.execute("SET app.tenant_id = '00000000-0000-0000-0000-000000000000'")

    op.create_table(
        "permiso",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("codigo", sa.String(120), nullable=False, unique=True),
        sa.Column("nombre", sa.String(200), nullable=False),
        sa.Column("tipo", sa.String(20), nullable=False, server_default="PAGINA"),
        sa.Column("modulo", sa.String(60), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )

    op.create_table(
        "rol",
        sa.Column("id", UUID(as_uuid=True), primary_key=True, server_default=sa.text("gen_random_uuid()")),
        sa.Column("tenant_id", UUID(as_uuid=True), nullable=False),
        sa.Column("nombre", sa.String(100), nullable=False),
        sa.Column("descripcion", sa.String(300), nullable=False, server_default=""),
        sa.Column("activo", sa.Boolean, nullable=False, server_default=sa.text("true")),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("tenant_id", "nombre", name="uq_rol_tenant_nombre"),
    )

    op.create_table(
        "rol_permiso",
        sa.Column("rol_id", UUID(as_uuid=True), sa.ForeignKey("rol.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("permiso_id", UUID(as_uuid=True), sa.ForeignKey("permiso.id", ondelete="CASCADE"), primary_key=True),
    )

    op.create_table(
        "usuario_rol",
        sa.Column("usuario_id", UUID(as_uuid=True), primary_key=True),
        sa.Column("rol_id", UUID(as_uuid=True), sa.ForeignKey("rol.id", ondelete="CASCADE"), primary_key=True),
    )

    op.create_index("ix_rol_tenant", "rol", ["tenant_id"])
    op.create_index("ix_usuario_rol_usuario", "usuario_rol", ["usuario_id"])

    op.execute("ALTER TABLE rol ENABLE ROW LEVEL SECURITY")
    op.execute("""
        CREATE POLICY tenant_isolation_rol ON rol
            USING (
                CASE
                    WHEN current_setting('app.tenant_id', true) IS NULL THEN TRUE
                    WHEN current_setting('app.tenant_id', true) = '' THEN TRUE
                    ELSE tenant_id = current_setting('app.tenant_id', true)::uuid
                END
            )
    """)

    # Precarga catalogo global de permisos tipo PAGINA (1:1 con NAV del frontend)
    permiso_table = sa.table(
        "permiso",
        sa.column("id", UUID(as_uuid=True)),
        sa.column("codigo", sa.String),
        sa.column("nombre", sa.String),
        sa.column("tipo", sa.String),
        sa.column("modulo", sa.String),
    )
    op.bulk_insert(
        permiso_table,
        [
            {"id": uuid.uuid4(), "codigo": codigo, "nombre": nombre, "tipo": "PAGINA", "modulo": modulo}
            for codigo, nombre, modulo in _PAGINAS
        ],
    )


def downgrade() -> None:
    op.execute("DROP POLICY IF EXISTS tenant_isolation_rol ON rol")
    op.drop_table("usuario_rol")
    op.drop_table("rol_permiso")
    op.drop_table("rol")
    op.drop_table("permiso")
