# Fixes para que el proyecto corra en Docker

Este documento describe lo que se **corrigió** — bugs reales encontrados al levantar el proyecto desde cero en un entorno local con Docker, siguiendo las instrucciones oficiales:

```bash
git clone https://github.com/josecarlosbrain/nomina.git
cd nomina
docker compose up --build -d
docker compose exec backend alembic upgrade head
docker compose exec backend python -m scripts.seed_admin
```

Sin estos fixes, **ese flujo documentado no funciona** en una base de datos nueva.

## 1. Docker Desktop no estaba corriendo

Síntoma: `docker info` fallaba con `error during connect ... dockerDesktopLinuxEngine`. Se inició Docker Desktop manualmente antes de poder ejecutar `docker compose`.

## 2. Contenedores de infraestructura sin política de reinicio

`db`, `redis` y `minio` no tienen `restart: unless-stopped` en `docker-compose.yml` (solo `backend` y `frontend` sí lo tienen). Si Docker Desktop se reinicia, esos tres quedan en estado `Exited` mientras backend/frontend sí vuelven a levantar (pero fallan al no encontrar su base de datos). Se resolvió con `docker compose up --build -d` para relevantarlos a todos.

## 3. Bug crítico: revision IDs de Alembic más largos que el límite de la columna

Al correr `alembic upgrade head` en una base de datos **completamente nueva**, el proceso avanzaba migración por migración (imprimiendo cada `Running upgrade ...` en el log) pero **fallaba en la migración 26 de 32** con:

```
psycopg2.errors.StringDataRightTruncation: value too long for type character varying(32)
```

Causa: dos archivos de migración usan un `revision` más largo que los 32 caracteres que Alembic reserva por defecto para la columna `alembic_version.version_num`:
- `0026_g1s4_evaluacion_competencias` (33 caracteres)
- `0028_g2s1_calendario_sedes_entidad` (34 caracteres)

Como Alembic corre todo `upgrade head` dentro de **una sola transacción**, el fallo en la migración 26 hizo *rollback* de las 25 migraciones anteriores — la base de datos quedaba completamente vacía (`Did not find any relations`), no solo a medio migrar.

**Fix**: se acortaron los `revision`/`down_revision` a `0026_g1s4_eval_competencias` y `0028_g2s1_calendario_sedes` en los 4 archivos afectados (`0026`, `0027`, `0028`, `0029`). Como ningún entorno había logrado migrar exitosamente hasta ahí antes, no había estado previo que romper.

## 4. Columnas y tablas definidas en los modelos ORM pero nunca migradas

Patrón recurrente encontrado en **~15 casos**: el código Python (SQLAlchemy `orm_models.py`) define una columna o tabla, pero nunca se generó la migración de Alembic correspondiente. Esto no falla al hacer `alembic upgrade head` (esas columnas simplemente no existen en la tabla) — falla más tarde, en tiempo de ejecución, con `UndefinedColumnError` o `relation "..." does not exist`, apenas la API intenta leer/escribir esa columna o tabla.

Se corrigió con 4 migraciones nuevas:

### `0033_m05_quincena_descuentos.py`
- `tipo_nomina.quincena_descuentos` — bloqueaba listar/crear tipos de nómina (pantalla "Maestros" del frontend).

### `0034_catalogos_tarifas.py`
Tablas de catálogo completas, consultadas por SQL directo dentro de `ejecutar-prenomina`, que nunca tuvieron migración:
- `tarifa_arl` (tarifas ARL por clase de riesgo I-V)
- `tarifa_fsp` (tramos del Fondo de Solidaridad Pensional)
- `tabla_retencion_fuente` (tabla de retención en la fuente, procedimiento 1, Art. 383 ET)

Se sembraron con los mismos valores legales que ya estaban hardcodeados como *fallback* en el código (`aportes_service.py`, `retencion_service.py`), para que el comportamiento sea idéntico.

### `0035_m02_concepto_grupo.py`
- `concepto.grupo` — bloqueaba crear cualquier concepto de nómina (sueldo, auxilios, deducciones, etc.).

### `0036_gaps_orm_sin_migracion.py`
Encontrados por auditoría exhaustiva de todos los `orm_models.py` del backend contra el esquema real:
- `periodo.autorizado_por`, `periodo.autorizado_at`
- Tabla `juzgado` (completa, nueva)
- `embargo.incluye_primas`, `embargo.incluye_liquidacion`, `embargo.juzgado_id` (FK), `embargo.demandante_nombre`
- Tabla `novedad` (completa, nueva) — consultada dentro de `ejecutar-prenomina`
- Tabla `retroactivo_pendiente` (completa, nueva) — consultada dentro de `ejecutar-prenomina`
- `incapacidad.documento_url`, `incapacidad.documento_nombre`
- Tabla `tarifa_incapacidad` (completa, nueva)
- Tabla `detalle_liquidacion` (completa, nueva)

## Resultado

Con estos 5 fixes (revision IDs + 4 migraciones), el flujo completo documentado por el equipo —clonar, `docker compose up --build -d`, `alembic upgrade head`, `seed_admin`, y ahora también `ejecutar-prenomina`— corre sin errores en una base de datos nueva.

## Pendiente / recomendado

- Confirmar el valor oficial del SMLMV/UVT/auxilio de transporte 2026 cuando se publique (ver `DATOS-DE-PRUEBA-AGREGADOS.md`).
- Considerar agregar `restart: unless-stopped` a `db`, `redis` y `minio` en `docker-compose.yml` para que sobrevivan un reinicio de Docker Desktop igual que `backend`/`frontend`.
- Estas migraciones (`0033`-`0036`) y el script de seed aún no están commiteados — quedan en el árbol de trabajo local.
