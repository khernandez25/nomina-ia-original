# Auditoría técnica — NOMINA IA V1 (backend + frontend)

**Alcance**: `nomina-backend` (FastAPI + SQLAlchemy async + Alembic + PostgreSQL) y `nomina-frontend` (Next.js 14, App Router). Auditoría de código estático: routers, modelos ORM, migraciones de Alembic, páginas y llamadas al API del frontend. No incluye pruebas dinámicas contra un entorno corriendo.

**Head de Alembic al momento de la auditoría**: `0037_fix_rls_uuid_cast`.

---

## 1. Resumen ejecutivo

| # | Hallazgo | Severidad | Componente |
|---|---|---|---|
| 1 | Módulo de Roles y Permisos: tablas inexistentes en BD (`rol`, `permiso`, `rol_permiso`, `usuario_rol`) | Crítica | Backend |
| 2 | Auto-login como `admin@nomina.local` sin passar por `/login` | Crítica | Frontend |
| 3 | Permisos configurados en `/roles` nunca se leen para ocultar menú ni bloquear rutas | Crítica | Frontend |
| 4 | Módulo Centro de Costo: tablas inexistentes en BD (`centro_costo`, `asignacion_centro_costo`) | Crítica | Backend |
| 5 | Centro de costo duplicado sin sincronizar: texto libre en `vinculacion.centro_costo` vs. catálogo real M31 | Alta | Backend + Frontend |
| 6 | Columnas `centro_costo_id` (UUID) en `dependencia` y `sede` sin Foreign Key | Alta | Backend |
| 7 | UUID crudos mostrados como dato de negocio en listados, selects y reportes | Alta | Frontend |
| 8 | Selector "Jefe inmediato" ilegible (muestra fragmento de UUID de persona y cargo, no nombres) | Alta | Frontend |
| 9 | Formulario de creación de usuario no tiene selector de rol (siempre crea `EMPLEADO`) | Media | Frontend |
| 10 | Almacenamiento de archivos sin volumen persistente declarado en Docker (riesgo de pérdida de datos) | Alta | Infraestructura |
| 11 | Documentación del proyecto desactualizada, sigue describiendo MinIO/S3 | Baja | Documentación |
| 12 | Módulos "Asistente", "Agentes" y "Portal Operadoras" son mockups sin backend real, indistinguibles en el menú de los módulos productivos | Media | Frontend |
| 13 | Datos de empresa hardcodeados (`Empresa de Ejemplo S.A.S.`) usados por defecto al generar documentos oficiales | Media | Frontend |
| 14 | Patrón recurrente de tablas/columnas ORM sin migración Alembic (ya conocido, reaparece en hallazgos 1 y 4) | Crítica (recurrente) | Backend |

---

## 2. Módulo de Roles y Permisos

### 2.1 Backend — endpoints activos, tablas inexistentes

Existen **dos sistemas de rol distintos y desconectados**:

**A) El que realmente autoriza hoy**: un campo de texto plano `rol` en `users`.
- Tabla `users` creada por SQL crudo en `alembic/versions/0001_m24_initial.py` (columna `rol VARCHAR(20) NOT NULL`).
- Enum de 8 valores fijos en `src/nomina/core/auth/domain/value_objects.py` (`SUPER_ADMIN, ADMIN, JEFE_NOMINA, AUXILIAR, AUDITOR, DIRECTIVO, AUTORIZADOR, EMPLEADO`), duplicado como lista de strings independiente (`ROLES_VALIDOS`) en `src/nomina/core/auth/api/admin_router.py`.
- El middleware `JWTAuthMiddleware` (`src/nomina/bootstrap.py`) decodifica el JWT y compara el claim `rol` contra el string `"SUPER_ADMIN"`. No hay verificación de permisos granulares en ningún endpoint del backend — solo esa comparación binaria.

**B) Un sistema RBAC completo, expuesto en el API, pero no ejecutable**: `src/nomina/core/auth/api/rbac_router.py`, montado en `bootstrap.py` bajo `/api/v1`. Implementa CRUD de roles y permisos con SQL crudo contra las tablas `rol`, `permiso`, `rol_permiso`, `usuario_rol` — **ninguna de las cuatro existe en las 37 migraciones de Alembic** (confirmado por búsqueda de `create_table` en `alembic/versions/0001` a `0037`).

**Consecuencia**: toda llamada a `GET/POST /api/v1/admin/roles`, `GET /api/v1/admin/permisos`, `PUT /api/v1/admin/roles/{id}/permisos` o `GET/PUT /api/v1/admin/usuarios/{id}/roles` falla en tiempo de ejecución con un error SQL (`relation "rol" does not exist`), no en el arranque de la app ni en `alembic upgrade head`. La API "responde" (la ruta existe, el router está registrado) pero cualquier interacción real truena.

### 2.2 Frontend — el módulo sí es real, y sí llama a esas rutas rotas

`src/app/roles/page.tsx` y `src/app/usuarios/page.tsx` implementan un CRUD completo de roles y una UI de asignación de permisos por página/módulo, consumiendo exactamente las rutas descritas en 2.1. No es un mockup: el frontend asume de buena fe que el backend tiene el módulo completo.

### 2.3 El sistema de permisos nunca se aplica en el frontend, aunque existiera

`grep` de `user.rol` en todo `src/` da un único resultado: `src/components/app-shell.tsx:236`, donde el rol solo se **muestra** como texto en el sidebar. No existe `middleware.ts`, guard de rutas, ni filtrado del menú (`NAV`, definido en `app-shell.tsx` líneas 47-120) según rol o permiso. El array `NAV` es una lista plana sin campo `requiredRole`/`requiredPermiso`. Es decir, aunque el módulo de permisos por página funcionara, **no hay ningún punto del frontend que lea esa configuración para ocultar un menú o bloquear una ruta**: cualquier usuario autenticado ve y puede navegar a los 71 módulos de la app sin importar lo que se le haya asignado en `/roles`.

### 2.4 Auto-login como administrador global

`src/lib/auth-context.tsx` (líneas 71-83):

```tsx
useEffect(() => {
  if (!ready) return;
  if (!user) {
    login("admin@nomina.local", "Admin123!").catch(() => { ... router.replace("/login") ... });
```

Este efecto corre **incondicionalmente** (no está detrás de un check de `NODE_ENV === "development"`) cada vez que no hay un token válido en `localStorage`. Si esa cuenta admin con esa contraseña existe en el ambiente donde corre el frontend, cualquier visitante entra automáticamente como super administrador sin pasar por el formulario de login; solo llega a `/login` si ese intento de auto-login falla. Combinado con 2.3, el resultado neto es que el sistema de roles/permisos no restringe nada en la práctica.

### 2.5 Creación de usuario sin selector de rol

`src/app/usuarios/page.tsx` (líneas ~105-110): el formulario "Nuevo usuario" solo pide `nombre_completo`, `email` y `password`. No hay ningún campo `rol` en el form, pero el submit envía:

```tsx
json: { email: fd.get("email"), password: fd.get("password"),
  nombre_completo: fd.get("nombre_completo"), rol: fd.get("rol") || "EMPLEADO" }
```

Como `fd.get("rol")` siempre es `null`, todo usuario nuevo se crea silenciosamente con `"EMPLEADO"`, sin que quien lo crea lo elija ni lo sepa. Hay que ir aparte al panel de asignación de roles múltiples para corregirlo.

---

## 3. Módulo de Centro de Costo

### 3.1 Backend — mismo patrón que Roles y Permisos

Módulo dedicado `src/nomina/modules/m31_centros_costo/` con modelos `CentroCostoModel` (tabla `centro_costo`) y `AsignacionCentroCostoModel` (tabla `asignacion_centro_costo`), router bajo `/api/v1/centros-costo` montado en `bootstrap.py`. **Ninguna de las dos tablas existe en las migraciones de Alembic** (mismo método de verificación que en la sección 2.1: cero `create_table` con esos nombres en las 37 migraciones). Toda llamada real a `/centros-costo` falla en runtime.

### 3.2 Tres representaciones distintas y no sincronizadas del mismo concepto

1. **`vinculacion.centro_costo`** — columna `VARCHAR(40)` de texto libre, sin FK, agregada en `alembic/versions/0017_empleado_full.py`. Es el campo que efectivamente usa el formulario de vinculación laboral del frontend (`src/app/maestros/[id]/page.tsx:2146`, input de texto plano).
2. **`dependencia.centro_costo_id`** y **`sede.centro_costo_id`** — columnas `UUID` agregadas en `alembic/versions/0029_g2s2_organigrama.py` y `0028_g2s1_calendario_sedes_entidad.py` respectivamente, **sin `ForeignKey`** — no apuntan formalmente a ninguna tabla.
3. **El módulo M31** — el catálogo "oficial" con tablas relacionales (`centro_costo`, `asignacion_centro_costo` con reparto porcentual), que nunca llegó a crearse en la base de datos (3.1).

El frontend tiene un módulo dedicado y bien implementado (`src/app/centros-costo/page.tsx`, CRUD + asignación porcentual con validación de que sume 100%) que apunta al catálogo oficial (3), mientras que el formulario de empleado usa el campo de texto libre (1) sin validarlo contra ese catálogo. Un centro de costo creado en `/centros-costo` no se puede seleccionar al editar un empleado, y el texto libre que se escribe ahí no se valida contra nada.

---

## 4. Campos UUID expuestos directamente al usuario final

Patrón sistémico en el frontend, no un caso aislado. Se agrupan en cuatro formas:

**a) UUID completo mostrado sin truncar, con etiqueta "ID"**
- `src/app/conceptos/[id]/page.tsx:202`, `src/app/periodos/[id]/page.tsx:166`, `src/app/maestros/[id]/page.tsx:549` — un componente `Field` (duplicado de forma independiente en cada uno de estos tres archivos) renderiza el UUID crudo con clase `font-mono`, presentado como un dato de negocio más.

**b) Fallback a UUID truncado (`.slice(0,8)`) cuando falla el cruce con el nombre real — ~20 archivos**
- `src/components/app-shell.tsx:234` — el sidebar de **toda la app** muestra la sesión activa como `{user.sub.slice(0,8)}…` en vez del nombre o email, porque el JWT decodificado (`JwtClaims` en `lib/api.ts`) solo trae `sub`, `rol`, `tenant_id` — no hay claim de nombre/email para mostrar.
- `src/app/maestros/[id]/page.tsx:2187` — el dropdown **"Jefe inmediato"** al editar una vinculación arma la etiqueta como `${j.id.slice(0,8)} · cargo ${j.cargo_id.slice(0,8)} (${j.estado})`, sin hacer join con el listado de personas que la misma página ya tiene cargado para otros campos. Es el caso más grave: el usuario de RRHH no tiene forma de saber a qué persona corresponde cada opción.
- `src/app/cesantias/page.tsx:71` y `src/app/prima/page.tsx:71` — en las tablas de "Detalle por empleado" de liquidación de cesantías/prima, la columna "Empleado" es únicamente `{d.vinculacion_id.slice(0,8)}` — no es un fallback, es el único valor mostrado. Estos reportes financieros son ilegibles para identificar al empleado.
- `src/app/seleccion/page.tsx:22` — tarjetas de convocatoria muestran `Cargo: {c.cargo_id.slice(0,8)}...` sin resolver el nombre del cargo.
- `src/app/periodos/page.tsx:397` y `src/app/periodos/[id]/page.tsx:89` — el "código" de período mostrado es un fragmento de UUID, no un código de negocio real.
- Mismo patrón en: `embargos/page.tsx:223`, `incapacidades/page.tsx:272`, `libranzas/page.tsx:182`, `prenomina/page.tsx:139,219`, `convenios/page.tsx:279`, `suspensiones/page.tsx:170`, `sustitucion/page.tsx:120`, `maestros/[id]/page.tsx:308,643,646,805`.

**c) Flujos donde el usuario debe pegar manualmente un UUID**
- `src/app/expediente/page.tsx:48` — módulo "Expediente Digital": el input de búsqueda pide directamente `placeholder="ID vinculación..."`. No hay buscador por cédula/nombre como sí lo tienen `incapacidades`, `libranzas` o `documentos`.
- `src/app/situaciones-admin/page.tsx:99` — mismo patrón para consultar comisiones, licencias y suspensiones.

**d) UUID hardcodeado en código fuente**
- `src/app/nomina-electronica/page.tsx:55` — al descargar el XML UBL, el `fetch` envía `"X-Tenant-Id": "00000000-0000-0000-0000-000000000001"` fijo, ignorando el tenant real del usuario (que el cliente centralizado `lib/api.ts` sí calcula automáticamente desde el JWT). Este `fetch` bypasea ese cliente. Es un bug de multi-tenencia además de un problema de UUID hardcodeado.

---

## 5. Ajustes de infraestructura: almacenamiento de documentos (MinIO → almacenamiento local)

### 5.1 Estado actual

En algún momento anterior de la vida del proyecto se decidió reemplazar MinIO/S3 por almacenamiento en el filesystem del propio servidor. Ese cambio ya está implementado:

- Interfaz `StorageService` (`src/nomina/core/storage/domain/storage_service.py`) con una única implementación real: `LocalStorageService` (`src/nomina/core/storage/infrastructure/local_storage.py`), que guarda archivos en `{STORAGE_ROOT_PATH}/{tenant_id}/{prefix}/{uuid}.{ext}` sobre disco local.
- Configuración: `src/nomina/core/storage/config.py` lee `STORAGE_ROOT_PATH` (default `./storage`).
- En despliegue, la ruta se fija a `/DATOS01/oracle/u04` en tres lugares: `nomina-backend/docker-compose.yml:16`, `docker-compose.yml:33` (raíz del repo), y `nomina-backend/.env.production.example:17`. Esa ruta tiene forma de ser un punto de montaje reutilizado de una base de datos Oracle preexistente en el servidor, no un volumen creado específicamente para NOMINA IA.
- Código muerto detectado: `LocalStorageService.generate_presigned_url()` (líneas 89-95) no genera ninguna URL firmada real — devuelve la ruta absoluta del archivo en disco. El nombre del método sugiere firma/expiración (herencia del diseño original pensado para S3/MinIO) pero la implementación actual no la provee, a pesar de aceptar un parámetro `expiration_seconds` que no usa.

### 5.2 Riesgo pendiente: no hay volumen persistente declarado

Ninguno de los tres `docker-compose.yml` del repo (`nomina-backend/docker-compose.yml`, `docker-compose.yml` raíz, `deploy/docker-compose.yml`) declara un `volumes:` bind-mount del servicio `backend` hacia `STORAGE_ROOT_PATH`. El único volumen declarado en cualquiera de los tres es `pgdata`, para Postgres. El `Dockerfile` del backend tampoco declara ningún `VOLUME`.

Esto significa que, salvo que `/DATOS01/oracle/u04` ya esté montado como bind-mount de host por fuera de estos archivos de configuración (algo que no es verificable desde el repositorio), **los archivos subidos por los usuarios (fotos de empleados, expedientes, certificados, comprobantes) viven en la capa de escritura efímera del contenedor y se pierden en cada `docker compose up --build` / redeploy.**

### 5.3 Documentación desactualizada

La única mención real de MinIO/S3 que queda en el código es un docstring obsoleto en `nomina-backend/tests/integration/test_c2_flows.py` ("*Requires PostgreSQL + S3/MinIO with migrations applied*"), que ya no corresponde a la implementación actual. Además, `FIXES-PARA-QUE-CORRA.md` y varios archivos bajo `aidlc-docs/` (`aidlc-state.md`, `build-instructions-c2.md`, `integration-test-instructions-c2.md`) siguen describiendo un stack con MinIO como si estuviera vigente. No hay cliente MinIO/boto3 ni variables `S3_*`/`MINIO_*` en ningún archivo de configuración activo — es documentación desactualizada, no código muerto funcional, pero puede inducir a error a quien la lea para entender el estado actual del sistema.

---

## 6. Patrón recurrente: tablas/columnas del ORM sin migración Alembic

Los hallazgos 2.1 y 3.1 no son incidentes aislados: son la tercera y cuarta ocurrencia documentada del mismo patrón en este proyecto. Las migraciones `0033_m05_quincena_descuentos`, `0035_m02_concepto_grupo` y `0036_gaps_orm_sin_migracion` son parches explícitos escritos por el propio equipo para el mismo problema — el docstring de `0036` lo describe literalmente: *"columnas y tablas completas definidas en modelos SQLAlchemy que nunca se crearon en la base de datos"*.

Es decir, el repositorio ya reconoce este bug de proceso (se define el modelo ORM y el router, pero no se genera/aplica la migración correspondiente) y lo ha corregido tres veces, pero **el mismo patrón sigue vivo sin parchear en el módulo de Roles/Permisos y en el módulo de Centro de Costo** (secciones 2 y 3), que son justamente los dos módulos más recientes del backend. No se detectaron más casos nuevos en el resto de los ~50 módulos, pero dado que ya ocurrió 5 veces en total (3 pasadas + 2 activas), se recomienda correr una comparación automática modelo-vs-esquema real (`alembic check` o equivalente) antes de dar por cerrado el resto del inventario, y agregarla como paso de CI para que no vuelva a pasar desapercibido.

---

## 7. Otros módulos que aparentan funcionalidad real sin tenerla

- **`src/app/asistente/page.tsx`**: chatbot con respuestas hardcodeadas por coincidencia de palabras clave, sin LLM real detrás.
- **`src/app/agentes/page.tsx`**: simula la ejecución de "multi-agentes" con `setTimeout`, sin ninguna llamada al backend.
- **`src/app/portal-operadoras/page.tsx`**: datos de operadoras hardcodeados en el componente; el botón de "generar API Key" crea una clave con `crypto.getRandomValues` en el navegador que no se persiste en ningún backend.

Los tres viven en el menú "Analítica" al mismo nivel visual que módulos productivos reales (Reportes, Migración), sin ninguna marca de que son demostraciones. Un usuario no puede distinguir a simple vista cuáles módulos del menú son reales y cuáles no.

---

## 8. Otros hallazgos de consistencia

- **Datos de empresa hardcodeados en generación de documentos oficiales**: `src/app/documentos/page.tsx:41-44` define `DEFAULT_EMPRESA = { razon_social: "Empresa de Ejemplo S.A.S.", nit: "900123456-1", ... }`. Este formulario (certificados laborales, cartas) no consulta `GET /api/v1/admin/empresas` (que sí existe y se usa en `empresas/page.tsx`). Si el usuario no corrige manualmente estos datos antes de generar el PDF, el documento oficial sale con razón social y NIT ficticios.
- **Errores de API mostrados sin traducir**: patrón repetido `catch (e: any) { setError(e.message || "Error al buscar...") }` en `expediente/page.tsx:28`, `situaciones-admin/page.tsx:73`, y `e instanceof ApiError ? e.message : "Error"` en decenas de archivos (`roles/page.tsx`, `usuarios/page.tsx`, `centros-costo/page.tsx`, etc.). Cuando el error no es un `ApiError`, el mensaje que ve el usuario es literalmente `"Error"`, sin contexto.
- **Duplicación de la lógica de fetch/autenticación**: `documentos/page.tsx`, `incapacidades/page.tsx`, `maestros/[id]/page.tsx` (upload), `migracion/page.tsx`, `prenomina/page.tsx` y `reportes/page.tsx` reimplementan manualmente la inyección de `Authorization` y el parseo de errores en vez de reusar el cliente centralizado `api()` de `src/lib/api.ts`. Riesgo: cambios futuros al manejo de tokens/401 en `lib/api.ts` no se reflejarán en estos flujos.
- **Componente `Field` triplicado**: `conceptos/[id]/page.tsx`, `periodos/[id]/page.tsx` y `maestros/[id]/page.tsx` definen cada uno su propia versión local del componente en vez de compartir uno en `components/ui.tsx`.
- **Otros campos de texto libre sin catálogo**, mismo patrón que Centro de Costo: `banco_codigo` y `sede` en el formulario de vinculación (`maestros/[id]/page.tsx:2147,2158`).

---

## 9. Inventario de referencia

### 9.1 Backend — módulos con router HTTP activo (bajo `/api/v1`)

Autenticación/Admin/Tenants · Maestros (personas/cargos/vinculaciones) · Períodos y liquidación · PILA · Vacaciones · Incapacidades · Portal empleado · Liquidación definitiva · Embargos y libranzas · Convenios · Hoja de vida/Expediente/Situaciones/Selección/Dotación · Evaluación de desempeño/Competencias/Manuales de funciones · Estructura institucional (calendario/sedes/entidad/organigrama/planta de cargos) · Integraciones (workflow/notificaciones/reportes) · Conciliación · Mesada dividida · Aumentos/retroactivos · Reportes de nómina · Dispersión · Presupuestal · Certificado 220 · Deducciones tributarias · Provisiones · Interfaz contable · Centro de costo (roto, §3) · Gestión documental · Novedades · Trámites EPS · Migración asistida por IA · DIAN nómina electrónica/Prestaciones/Dashboard · Configuración transversal (parámetros, sindicatos, tipos de nómina, conceptos DSL, entidades SS).

Módulos sin router HTTP propio (solo lógica interna): `m02_motor`, `m05_tipos_nomina`, `m16_convenciones`, `m18_portal_operadoras`, `m23_multiagente`, `m25_migracion` (nombre casi idéntico a `m33_migracion` — revisar si es código huérfano/duplicado).

Total aproximado: ~300 endpoints en ~50 archivos de router.

### 9.2 Frontend — 71 rutas agrupadas según el menú real de la app (`app-shell.tsx`)

Operación · Novedades · Aportes · Cierre · Tributario · Analítica (incluye los 3 mockups del §7) · Configuración (incluye Roles y Centros de Costo, §2-3) · Gestión Humana · Evaluación · Estructura.

Cruce de endpoints backend↔frontend: no se encontraron llamadas del frontend a rutas que no existan en el backend más allá de las ya descritas en §2 y §3 — el problema no es de rutas faltantes sino de **rutas que existen y se llaman correctamente pero fallan en runtime por falta de tabla**, que es un error más difícil de detectar en pruebas superficiales porque no aparece como 404.

---

## 10. Recomendaciones priorizadas

1. Escribir y aplicar las migraciones de Alembic faltantes para `rol`, `permiso`, `rol_permiso`, `usuario_rol` (§2.1) y `centro_costo`, `asignacion_centro_costo` (§3.1), o bien retirar esos routers del backend hasta que existan.
2. Quitar el auto-login de `auth-context.tsx` o restringirlo explícitamente a un flag de entorno de desarrollo (§2.4).
3. Conectar el menú (`NAV` en `app-shell.tsx`) y las rutas del frontend a los permisos reales del usuario, una vez el módulo de permisos tenga tablas (§2.3).
4. Unificar las tres representaciones de centro de costo en una sola fuente de verdad con FK real (§3.2, §3.3).
5. Reemplazar los fallbacks de UUID truncado por resolución real contra el catálogo de personas/cargos ya cargado en cada pantalla, empezando por "Jefe inmediato" y los reportes de cesantías/prima, que son ilegibles hoy (§4b).
6. Declarar un volumen persistente para `STORAGE_ROOT_PATH` en los `docker-compose.yml` de despliegue antes de confiar el almacenamiento de documentos a producción (§5.2).
7. Actualizar `FIXES-PARA-QUE-CORRA.md` y los documentos bajo `aidlc-docs/` que aún describen MinIO como si estuviera en uso (§5.3).
8. Marcar visualmente los módulos mock (`asistente`, `agentes`, `portal-operadoras`) como demostraciones, o retirarlos del menú de producción (§7).
9. Agregar un chequeo automático (CI) que compare modelos ORM contra el esquema real de la base de datos, dado que este patrón ya ocurrió cinco veces (§6).
