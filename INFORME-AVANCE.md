# Informe de Avance — Sistema de Nómina Colombia + Gestión Humana

**Fecha**: 2026-09-15
**Proyecto**: NOMINA IA V1 (backend FastAPI + PostgreSQL, frontend Next.js 14)
**Entidad piloto**: Distrito / Alcaldía de Barranquilla (2.500 empleados de planta + 180 pensionados)

---

## 1. Resumen

El sistema ya cubre el proceso completo de nómina colombiana (30+ módulos), gestión humana (16 componentes) y seguridad multi-empresa. El trabajo más reciente tiene dos frentes:

1. **Hacer que el sistema corra y liquide de punta a punta** en un entorno nuevo (Docker + PostgreSQL), corrigiendo los problemas reales que aparecían al levantar el proyecto desde cero.
2. **Poner el sistema a prueba con datos reales del Distrito**, migrando una nómina real para comparar sus resultados contra el sistema anterior ("nómina vieja") y validar que los valores liquidadas sean equivalentes.

Estado general: **el sistema corre, liquida una pre-nómina real y ya incorpora datos del Distrito para pruebas**. La siguiente etapa es el cuadre valor por valor contra la nómina anterior.

---

## 2. Lo que se hizo

### 2.1 Migración de información real del Distrito para pruebas

Se extrajo y cargó información de la nómina real del Distrito para usarla como fuente de verdad y validar el motor de cálculo:

- **Archivo de datos**: `docs/extracted_nomina_data.txt` — **456 registros de empleados/pensionados** con 17 columnas cada uno:
  `Cédula | Nombres y Apellidos | Cargo | Días | Salario | Auxilio Transporte | Subsidio Alimentación | Bonificaciones | Incapacidades | Licencias | Total Devengado | Salud | Pensión | Retención Fuente | Libranzas | Total Descuentos | Neto`
- **Reporte de referencia**: `docs/ReportNominaTotalAlcaPensionados.pdf` — reporte consolidado de nómina de pensionados de la Alcaldía.
- **Observación de calidad de datos**: aunque las 456 filas tienen la estructura esperada, algunas presentan corrimiento de columnas por separadores dentro del campo de nombres (ej. registro de cédula 60329331). Deben limpiarse antes del cuadre definitivo.

Estos datos se usan hoy como insumo de pruebas para: verificar topes legales (embargos, IBC), contrastar devengos/deducciones y construir el comparador "nómina vieja vs. nómina nueva".

### 2.2 Corrección del arranque desde cero (Docker + BD nueva)

El flujo documentado (clonar → `docker compose up --build` → `alembic upgrade head`) no funcionaba en una base de datos nueva. Se corrigió:

- **IDs de revisión de Alembic demasiado largos** (migraciones 0026 y 0028): superaban los 32 caracteres de la columna `alembic_version.version_num` y abortaban el `upgrade head` completo. Se acortaron en `0026`, `0027`, `0028`, `0029`.
- **Tablas/columnas definidas en código (ORM) pero nunca migradas** — patrón que rompía la app en tiempo de ejecución (`relation does not exist` / `column does not exist`). Se agregaron migraciones que cierran esos vacíos:
  - `0033` — `tipo_nomina.quincena_descuentos`
  - `0034` — catálogos `tarifa_arl`, `tarifa_fsp`, `tabla_retencion_fuente`
  - `0035` — `concepto.grupo`
  - `0036` — `juzgado`, `novedad`, `retroactivo_pendiente`, `tarifa_incapacidad`, `detalle_liquidacion` y varias columnas (periodo, embargo, incapacidad)
- **Políticas RLS**:
  - `0037` — corrige el casteo a UUID cuando `app.tenant_id` viene vacío.
  - `0041` — corrige un bug crítico: las 9 migraciones del Ciclo 2 crearon RLS con `app.current_tenant_id`, variable que la aplicación nunca setea (usa `app.tenant_id`). Con una sola fila en cualquiera de las 42 tablas, **todo SELECT fallaba**. Se alinearon todas las políticas.
- **Migraciones de corrección descubiertas con datos reales**:
  - `0040` — `incapacidad.periodo_id` faltante.
  - `0042` — tabla `entidad` vs. `entidad_institucional` (nombre y columnas inconsistentes).
  - `0043` — `calendario_festivo.tipo` vs. `ambito`.
  - `0044` — trigger de inmutabilidad de liquidación devolvía `NEW` en `DELETE` (cancelaba el borrado → error de unicidad al re-ejecutar pre-nómina).
  - `0045` — falta de `ON DELETE CASCADE` en `detalle_liquidacion`.

### 2.3 Remediación de la auditoría técnica

Se atendieron los hallazgos de `AUDITORIA_TECNICA.md` (auditoría de código estático):

- **Roles y permisos (crítico)**: `0038` crea las tablas `rol`, `permiso`, `rol_permiso`, `usuario_rol` y precarga el catálogo de permisos tipo PÁGINA (uno por cada ruta del menú). Se agregó el endpoint `GET /api/v1/admin/mis-permisos` (permisos efectivos del usuario, con `acceso_total` para administradores).
- **Centro de costo (crítico)**: `0039` crea `centro_costo` y `asignacion_centro_costo`, y agrega las Foreign Key que faltaban en `dependencia` y `sede`.
- **Auto-login** (`auth-context.tsx`): ahora solo corre en desarrollo y con la variable explícita `NEXT_PUBLIC_AUTO_LOGIN_DEV=true`. En producción el usuario siempre pasa por `/login`.
- **Menú y rutas por permisos**: el menú lateral ahora filtra los módulos según `mis-permisos` y bloquea la navegación a rutas no autorizadas. Si el backend no responde, se mantiene acceso total (no se rompe el menú por un error de red).
- **UUID expuestos al usuario**: se eliminaron los identificadores crudos de las pantallas. Se creó el componente `empleado-picker.tsx` (búsqueda por nombre/cédula) y se resolvieron nombres reales de personas, cargos y la sesión activa (`/admin/usuarios/me`).
- **Multi-tenant**: se eliminó el `X-Tenant-Id` hardcodeado en `nomina-electronica`; ahora el tenant se toma del token del usuario.
- **Almacenamiento**: migración de MinIO/S3 a **sistema de archivos local** (`LocalStorageService`, `STORAGE_ROOT_PATH`); se eliminó el cliente `s3_storage.py` y se centralizaron las descargas binarias con `apiBlob`/`saveBlob`.
- **Módulos de demostración**: `asistente`, `agentes` y `portal-operadoras` (sin backend real) quedaron marcados visualmente como **Demo** en el menú.

### 2.4 Correcciones del motor de liquidación detectadas con datos reales

Al ejecutar la pre-nómina contra datos reales se encontraron y corrigieron:

- **Embargos sin topes legales**: se descontaba la cuota fija completa. Ahora se aplica `EmbargoService.calcular_plan` con los topes de ley (CST art. 154-156): 50% para alimentos/cooperativas, 20% del excedente sobre el SMLMV para ordinarios, con prelación entre categorías. Caso real detectado: embargo de alimentos de $8.000.000 sobre salario de $12.919.932 se descontaba completo, muy por encima del 50% legal.
- **Error `MissingGreenlet` / fuga de objetos ORM**: se pasó a extraer valores escalares antes del `DELETE + expire_all()` de la liquidación.
- **RLS tras commit**: los endpoints de vinculación leían el registro después del commit (con `SET LOCAL` ya expirado), devolviendo datos vacíos. Se corrigió leyendo antes de comprometer la transacción.
- **Desprendible de pago real**: se agregó `GET /api/v1/periodos/{id}/vinculaciones/{vinc}/desprendible`, construido desde la liquidación persistida (`liquidacion_empleado`), reemplazando el stub anterior.

### 2.5 Datos de prueba y operación

- **Scripts de carga** (idempotentes, vía API HTTP real):
  - `scripts/seed_demo_nomina.py` — 3 empleados de demostración, conceptos y período de prueba.
  - `scripts/seed_prod_initial.py` — semilla de arranque productivo (1 empleado, catálogos y parámetros).
- **Parámetros legales** cargados (SMLMV, UVT, auxilio de transporte, topes de IBC, parafiscales, retención, embargos) con fuente normativa.
- **Infraestructura de despliegue**: `docker-compose.yml` (raíz, backend y deploy) con PostgreSQL 17 + Redis + backend + frontend; entrada del backend (`entrypoint.sh`) y variables de producción de ejemplo.
- **Gestión de empresas**: se agregó la administración de tenants/empresas con creación de usuarios administradores.

### 2.6 Métricas de la documentación del proyecto

| Métrica | Ciclo 1 | Ciclo 2 | Total |
|---|---|---|---|
| Módulos / componentes | 30+ | 16 | 46+ |
| Historias de usuario | ~195 RF | 76 | ~271 |
| Pruebas unitarias | 505 | 107 | 612 |
| Pruebas E2E (Playwright) | 49 | — | 49 |
| Tablas de BD | ~40 | 42 | ~82 |
| Migraciones | 22 | 9 (+16 de corrección) | ~47 |
| Endpoints API | ~120 | ~80 | ~200 |
| Páginas frontend | ~50 | 11 | ~61 |

---

## 3. Lo que se lleva / está en curso

Estos cambios están implementados en el árbol de trabajo local y **aún no se han versionado (commit)**:

- 16 migraciones nuevas de corrección/creación (`0033` a `0045`) y los scripts de seed.
- Ajustes de backend: rutas de vinculación, período/desprendible, RBAC, almacenamiento local, expediente y hoja de vida.
- Ajustes de frontend: menú por permisos, selector de empleados, desprendible, centralización de descargas, ~30 páginas corregidas, auto-login restringido.
- Documentación de auditoría y datos de prueba (`AUDITORIA_TECNICA.md`, `FIXES-PARA-QUE-CORRA.md`, `DATOS-DE-PRUEBA-AGREGADOS.md`, `GUIA-PASO-A-PASO-LIQUIDAR-NOMINA.md`).
- Endpoint del backend alineado al puerto `16090`.

**Pendiente inmediato**: commitear y desplegar este bloque para que el avance sea reproducible en otros entornos.

**Recomendaciones de auditoría aún abiertas**:
1. Unificar las tres representaciones del centro de costo en una sola fuente de verdad.
2. Declarar volumen persistente para los documentos (`STORAGE_ROOT_PATH`) en los compose de despliegue.
3. Actualizar las guías que todavía describen MinIO/S3.
4. Reemplazar datos de empresa de ejemplo (`DEFAULT_EMPRESA`) por los reales de la entidad al generar documentos oficiales.
5. Agregar a CI una verificación automática modelo ORM vs. esquema real (`alembic check`) para evitar el patrón recurrente de "modelo sin migración".

---

## 4. Lo que se hará: cuadre de liquidación "nómina vieja vs. nómina nueva"

Objetivo: reproducir en el sistema nuevo la liquidación de un período real del Distrito, usando las mismas fórmulas y conceptos de la nómina anterior, y comparar valor por valor para demostrar equivalencia (y explicar toda diferencia).

### Plan de trabajo

1. **Limpiar y normalizar** los 456 registros de `extracted_nomina_data.txt` (corregir filas con columnas corridas, cédulas con dígitos de verificación, montos en formato).
2. **Cargar los catálogos reales** del Distrito: cargos/niveles/grados, entidades de seguridad social, parámetros normativos del período y tipos de nómina.
3. **Migrar los empleados** (persona + vinculación activa) desde los datos extraídos.
4. **Parametrizar los conceptos** de la nómina vieja en el motor de conceptos (DSL) para que repliquen sus fórmulas: sueldo, auxilio de transporte, subsidio de alimentación, bonificaciones, incapacidades, licencias, salud, pensión, retención en la fuente y libranzas.
5. **Ejecutar la pre-nómina** en el sistema nuevo para el mismo período real.
6. **Comparar columna por columna** contra la nómina vieja: Salario, Auxilio de Transporte, Subsidio de Alimentación, Bonificaciones, Incapacidades, Licencias, Total Devengado, Salud, Pensión, Retención Fuente, Libranzas, Total Descuentos y Neto.
7. **Analizar y ajustar** las diferencias: fórmulas DSL, parámetros, manejo de decimales/redondeos y topes legales. Cada desviación debe quedar justificada (norma, redondeo o regla de negocio).
8. **Cuadrar al 100%** (o documentar formalmente las diferencias aceptadas) y **automatizar el comparador** como script reutilizable, incorporándolo a la batería de pruebas.

### Resultado esperado

- Un reporte de cuadre por empleado (nómina vieja vs. nueva) con totales devengados, deducciones y neto.
- Motor de conceptos validado contra datos reales.
- Confianza para migrar la nómina productiva del Distrito al sistema nuevo.

---

## 5. Riesgos y notas

| Riesgo | Impacto | Mitigación |
|---|---|---|
| Diferencias de redondeo entre motores | Medio | Documentar política de redondeo por concepto (CEILING al peso) y comparar con tolerancia controlada |
| Conceptos de la nómina vieja no catalogados | Alto | Levantamiento de conceptos y su fórmula antes de ejecutar el cuadre |
| Calidad de los datos extraídos | Medio | Limpieza/normalización previa (paso 1) |
| Parámetros legales desactualizados (año vigente) | Medio | Actualizar SMLMV/UVT/auxilio de transporte con los valores oficiales del período a liquidar |
| Cambios sin versionar en el árbol de trabajo | Alto | Commit inmediato del bloque actual |

---

*Documento de avance técnico-funcional. Fuentes: `AUDITORIA_TECNICA.md`, `FIXES-PARA-QUE-CORRA.md`, `DATOS-DE-PRUEBA-AGREGADOS.md`, `GUIA-PASO-A-PASO-LIQUIDAR-NOMINA.md`, migraciones `nomina-backend/alembic/versions/0033–0045`, y `docs/extracted_nomina_data.txt`.*
