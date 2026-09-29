# Guía paso a paso: cómo liquidar una nómina en el sistema

Todas las URLs son relativas a `http://localhost:3001` (frontend). El backend corre en `http://localhost:8765`. Sigue el orden — cada paso depende del anterior.

---

## Fase 1 — Configuración inicial (una sola vez por empresa)

### 1.1. Parámetros normativos
**URL: `/parametros`**

Aquí se cargan los valores legales que usa el motor de cálculo: `SMLMV`, `UVT`, `AUX_TRANSPORTE`, y los topes/factores legales (`CAP_IBC_SMLMV`, `PISO_IBC_SMLMV`, `FACTOR_SALARIO_INTEGRAL`, `UMBRAL_PARAFISCAL_SMLMV`, `AUX_TRANSPORTE_LIMITE_SMLMV`, `TOPE_GENERAL_DEDUCCIONES_PCT`, `RENTA_EXENTA_PCT`, `EMBARGO_TOPE_ALIMENTOS_PCT`, `EMBARGO_TOPE_ORDINARIO_PCT`). Sin estos, el motor usa valores por defecto razonables pero desactualizados — cárgalos con los valores vigentes del año.

### 1.2. Entidades de seguridad social
**URL: `/entidades-ss`**

Registra las EPS, AFP, ARL y CCF con las que trabaja la empresa (código, nombre, NIT). Estos códigos se usan luego al crear cada empleado.

### 1.3. Sindicatos (opcional)
**URL: `/sindicatos`** — solo si aplica convención colectiva.

### 1.4. Datos de la entidad/empresa
**URL: `/entidad`** — NIT, razón social, representante legal (se usa en reportes y nómina electrónica DIAN).

---

## Fase 2 — Estructura organizacional (opcional pero recomendado)

- **`/sedes`** — sedes/oficinas.
- **`/calendario-festivos`** — festivos del año (afecta cálculo de días hábiles en vacaciones).
- **`/organigrama`** — dependencias/jerarquía.
- **`/grados-salariales`** — escala salarial por nivel/grado (si la empresa usa escalafón).
- **`/planta-cargos`** — planta de cargos aprobada.

Ninguno de estos bloquea la liquidación; son para reportes y trazabilidad administrativa.

---

## Fase 3 — Tipo de nómina

**URL: `/tipos-nomina`**

Crea el tipo de nómina (ej. "Nómina mensual administrativa", periodicidad MENSUAL o QUINCENAL). **Todo lo demás depende de este ID**: los cargos/empleados se asignan a un tipo de nómina, y el período que liquides también.

---

## Fase 4 — Conceptos de nómina (las fórmulas)

**URL: `/conceptos`** (crear) → **`/tipos-nomina`** (asociar)

1. En `/conceptos`, crea cada concepto: código (`SUELDO`, `AUX_TRANSPORTE`, bonificaciones, etc.), tipo (DEVENGO_SALARIAL, DEVENGO_NO_SALARIAL, HORA_EXTRA, PRESTACION, DEDUCCION_OBLIGATORIA, DEDUCCION_AUTORIZADA, EMBARGO, LIBRANZA, APORTE_EMPLEADOR), la **fórmula** (lenguaje propio, ej. `AB * dias_laborados / dias_periodo`), prioridad de cálculo, y vigencia.
2. **Paso que se olvida fácil**: un concepto creado en `/conceptos` **no se liquida solo** — hay que ir a **`/tipos-nomina`**, expandir el tipo de nómina, y en la sección "Conceptos disponibles (no asignados a esta nómina)" agregarlo. Si no haces esto, el período no calculará nada para ese concepto (o si no hay ningún concepto asociado, la pre-nómina completa falla con "No hay conceptos configurados").

Los aportes de seguridad social (salud, pensión, fondo de solidaridad, ARL, SENA, ICBF, CCF) **no necesitas crearlos como concepto** — si no hay conceptos explícitos con esos códigos, el motor los calcula automáticamente con las tarifas legales estándar.

---

## Fase 5 — Cargos

**URL: `/cargos`**

Crea cada cargo con su asignación básica (salario), nivel (DIRECTIVO/ASESOR/PROFESIONAL/TECNICO/ASISTENCIAL), grado salarial, y clase de riesgo ARL (I a V).

---

## Fase 6 — Empleados

**URL: `/maestros`** (crear/listar) → **`/maestros/[id]`** (detalle de cada empleado)

1. En `/maestros`, clic en "Nuevo" (o similar): crea la **persona** (cédula, nombres, fecha de nacimiento, etc.) y en el mismo flujo la **vinculación** (cargo, tipo de nómina, fecha de ingreso, régimen pensional RAIS/RPM, código AFP/EPS/ARL/CCF, cuenta bancaria).
2. **Paso crítico que se olvida**: una vinculación nace en estado `BORRADOR` y **no se liquida hasta que la actives**. Desde el detalle del empleado (`/maestros/[id]`) hay una acción para activar la vinculación — sin esto, el empleado no aparece en la pre-nómina aunque todo lo demás esté bien configurado.
3. Desde `/maestros/[id]` también puedes registrar: beneficiarios familiares, documentos, historial de cargos/salarios (cambios de cargo/salario con fecha efectiva).

---

## Fase 7 — Novedades del período (horas extra, licencias, suspensiones)

**URL: `/novedades`** — ⚠️ **con una limitación importante que debes conocer:**

El formulario genérico "Registrar novedad" que ves en `/novedades` (tipos Ingreso, Retiro, Horas extra, Bonificación, etc.) **guarda los datos en memoria del servidor, no en la base de datos** — se pierden si el backend se reinicia, y **no los lee el motor de liquidación**. Es una pantalla de seguimiento/bitácora, no el mecanismo real que afecta el cálculo.

El motor de pre-nómina sí lee dos tipos de "novedad" reales, pero **todavía no tienen pantalla propia en el frontend** — hay que registrarlas llamando directamente a la API:

### Horas extra (sí afecta la liquidación)
```bash
curl -X POST http://localhost:8765/api/v1/novedades/horas-extras \
  -H "content-type: application/json" \
  -H "X-Tenant-Id: 00000000-0000-0000-0000-000000000001" \
  -d '{
    "vinculacion_id": "<uuid del empleado>",
    "periodo_id": "<uuid del período>",
    "horas_extras_diurnas": 8,
    "horas_extras_nocturnas": 0,
    "horas_extras_dom_diurnas": 0,
    "horas_extras_dom_nocturnas": 0
  }'
```
Para que esto se traduzca en pago, además debes tener un **concepto** de tipo `HORA_EXTRA` con una fórmula que use las variables `horas_extras_diurnas` / `horas_extras_nocturnas` / `horas_extras_dominicales_diurnas` / `horas_extras_dominicales_nocturnas` (ej. `ceiling(AB / 240 * 1.25 * horas_extras_diurnas)`), asociado al tipo de nómina (Fase 4).

### Suspensiones, licencias no remuneradas, ausencias (descuentan días)
```bash
curl -X POST http://localhost:8765/api/v1/novedades/suspensiones \
  -H "content-type: application/json" \
  -H "X-Tenant-Id: 00000000-0000-0000-0000-000000000001" \
  -d '{
    "vinculacion_id": "<uuid del empleado>",
    "periodo_id": "<uuid del período>",
    "tipo": "SUSPENSION",
    "dias": 3,
    "descripcion": "Suspensión disciplinaria"
  }'
```
`tipo` acepta `SUSPENSION`, `LICENCIA_NO_REMUNERADA` o `AUSENCIA`. Los días se restan de `dias_laborados` del empleado en ese período automáticamente.

> Si quieres, puedo construirte una pantalla en el frontend para estos dos formularios (horas extra y suspensiones) para que no tengas que usar `curl`/Postman — actualmente no existe.

---

## Fase 8 — Libranzas

**URL: `/libranzas`**

Botón "Registrar": vinculación, operadora, tipo de cuota, valor de cuota, cuotas totales, fecha primera cuota, cuenta bancaria destino, hash de autorización. Se descuenta automáticamente en cada período mientras esté en estado `ACTIVA`.

## Fase 9 — Embargos

**URL: `/embargos`** (también `/embargos/estado-cuenta` para ver el detalle de pagos de uno). Requiere: categoría (alimentos menores/otros, cooperativas, ordinario), monto total o cuota mensual fija, número de proceso, despacho, hash del oficio digital. Se descuenta automáticamente mientras esté `ACTIVO`.

## Fase 10 — Vacaciones e incapacidades (si aplica en el período)

- **`/vacaciones`** — solicitudes de vacaciones (afectan el pago cuando el tipo de nómina correspondiente se liquida).
- **`/incapacidades`** — registro y liquidación de incapacidades (EG, laboral, maternidad, etc.), con tarifas por tramo de días.

---

## Fase 11 — Crear el período

**URL: `/periodos`**

Crea el período: tipo de nómina (de la Fase 3), tipo (MENSUAL/QUINCENAL), fecha inicio, fecha fin. Nace en estado `ABIERTO`.

## Fase 12 — Ejecutar la pre-nómina

**URL: `/periodos/[id]/prenomina`**

Botón para ejecutar. Esto:
- Calcula todos los conceptos asociados al tipo de nómina para cada empleado activo.
- Aplica horas extra, novedades, libranzas, embargos, retroactivos pendientes ya registrados.
- Calcula aportes de seguridad social y retención en la fuente.
- Persiste el resultado (snapshot) y pasa el período a estado `PRE_NOMINA`.

Puedes ejecutarlo varias veces mientras el período esté abierto/pre-nómina — cada corrida reemplaza los snapshots anteriores (útil si corriges una novedad o un cargo y quieres recalcular).

## Fase 13 — Revisar, aprobar y cerrar

**URL: `/periodos/[id]`**

- Revisa las validaciones (netos negativos, netos en cero, deducciones excesivas).
- Botón **"Aprobar"** → pasa el período a `APROBADO`.
- Botón **"Cerrar período"** → pasa a `CERRADO`. Al cerrar se generan automáticamente las provisiones (cesantías, prima, etc.) y se actualizan los saldos de vacaciones.

## Fase 14 — Comprobantes y reportes

- **`/comprobantes`** — comprobante de pago por empleado (también descargable en PDF).
- **`/reportes`** — reportes consolidados.
- **`/pila`** — planilla de aportes a seguridad social (PILA) generada desde el período liquidado.
- **`/nomina-electronica`** — generación del documento DIAN.
- Exportar a Excel: botón de exportación dentro de `/periodos/[id]/prenomina` (genera el archivo con IBC, conceptos, aportes y deducciones detallados por empleado).

---

## Resumen del orden mínimo para liquidar por primera vez

1. `/parametros` → cargar SMLMV, UVT, aux. transporte, topes.
2. `/entidades-ss` → EPS/AFP/ARL/CCF.
3. `/tipos-nomina` → crear el tipo (ej. mensual).
4. `/conceptos` → crear SUELDO (mínimo) + los que necesites.
5. `/tipos-nomina` → asociar esos conceptos al tipo creado en el paso 3.
6. `/cargos` → crear los cargos.
7. `/maestros` → crear empleados (persona + vinculación) y **activar** cada vinculación.
8. (Opcional) horas extra / suspensiones vía API, libranzas/embargos vía `/libranzas` y `/embargos`.
9. `/periodos` → crear el período.
10. `/periodos/[id]/prenomina` → ejecutar.
11. `/periodos/[id]` → aprobar → cerrar.
