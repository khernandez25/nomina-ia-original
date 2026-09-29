from logging.config import fileConfig

from alembic import context
from sqlalchemy import engine_from_config, pool

from nomina.shared.database import Base
import nomina.core.auth.infrastructure.orm_models  # noqa
import nomina.core.audit.infrastructure.orm_models  # noqa
import nomina.modules.m01_maestros.infrastructure.entidad_repository  # noqa
import nomina.modules.m01_maestros.infrastructure.historia_repository  # noqa
import nomina.modules.m01_maestros.infrastructure.empleado_extras_orm  # noqa
import nomina.modules.m01_maestros.infrastructure.orm_models  # noqa
import nomina.modules.m02_motor.infrastructure.orm_models  # noqa
import nomina.modules.m03_encargos.infrastructure.orm_models  # noqa
import nomina.modules.m04_historia.infrastructure.orm_models  # noqa
import nomina.modules.m05_tipos_nomina.infrastructure.orm_models  # noqa
import nomina.modules.m07_sustitucion.infrastructure.orm_models  # noqa
import nomina.modules.m08_vacaciones.infrastructure.orm_models  # noqa
import nomina.modules.m09_incapacidades.infrastructure.orm_models  # noqa
import nomina.modules.m10_libranzas.infrastructure.orm  # noqa
import nomina.modules.m11_embargos.infrastructure.orm  # noqa
import nomina.modules.m12_liquidacion_definitiva.infrastructure.orm_models  # noqa
import nomina.modules.m13_pila.infrastructure.orm_models  # noqa
import nomina.modules.m17_periodo.infrastructure.orm_models  # noqa
import nomina.modules.m21_aumentos.infrastructure.orm  # noqa
import nomina.modules.m22_portal.infrastructure.orm_models  # noqa
import nomina.modules.m30_convenios.infrastructure.orm  # noqa
import nomina.modules.m31_centros_costo.infrastructure.orm  # noqa
import nomina.modules.m32_novedades.infrastructure.orm  # noqa
import nomina.modules.m33_migracion.infrastructure.orm  # noqa
import nomina.modules.estructura.calendario.infrastructure.orm  # noqa
import nomina.modules.estructura.entidad.infrastructure.orm  # noqa
import nomina.modules.estructura.organigrama.infrastructure.orm  # noqa
import nomina.modules.estructura.planta_cargos.infrastructure.orm  # noqa
import nomina.modules.estructura.sedes.infrastructure.orm  # noqa
import nomina.modules.evaluacion.competencias.infrastructure.orm  # noqa
import nomina.modules.evaluacion.desempeno.infrastructure.orm  # noqa
import nomina.modules.evaluacion.manuales.infrastructure.orm  # noqa
import nomina.modules.integraciones.notificaciones.infrastructure.orm  # noqa
import nomina.modules.integraciones.workflow.infrastructure.orm  # noqa
import nomina.modules.talento_humano.dotacion.infrastructure.orm  # noqa
import nomina.modules.talento_humano.expediente.infrastructure.orm  # noqa
import nomina.modules.talento_humano.hoja_vida.infrastructure.orm  # noqa
import nomina.modules.talento_humano.seleccion.infrastructure.orm  # noqa
import nomina.modules.talento_humano.situaciones.infrastructure.orm  # noqa

config = context.config
if config.config_file_name is not None:
    fileConfig(config.config_file_name)

target_metadata = Base.metadata


def run_migrations_offline() -> None:
    context.configure(
        url=config.get_main_option("sqlalchemy.url"),
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )
    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    import os
    cfg = config.get_section(config.config_ini_section)
    db_url = os.environ.get("DATABASE_URL", cfg["sqlalchemy.url"])
    cfg["sqlalchemy.url"] = db_url.replace("+asyncpg", "")
    connectable = engine_from_config(cfg, prefix="sqlalchemy.", poolclass=pool.NullPool)
    with connectable.connect() as connection:
        context.configure(connection=connection, target_metadata=target_metadata)
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
