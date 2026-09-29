# Comparación Nómina Vieja vs. Nómina Nueva

**Fecha**: 2026-09-16
**Sistemas**:
- **Nueva**: `nomina-backend` (FastAPI + PostgreSQL) + `nomina-frontend` (Next.js)
- **Vieja**: `nominaMagangueBackend` (NestJS) + `nominaMagangueFront` (Angular) + Oracle (`treasury01`) + runner Java `mggNomina-1.0.jar`

---

## 1. Entorno levantado (sistema nuevo)

| Componente | Estado | URL |
|---|---|---|
| Backend (uvicorn) | Corriendo | `http://127.0.0.1:16090` (`/health` = `{"status":"ok"}`) |
| Frontend (Next.js) | Corriendo | `http://localhost:3001` |
| Base de datos | PostgreSQL 5432, DB `nomina` | migrada a `0045_detalle_liquidacion_cascade` |

**Bug corregido durante el arranque**: la pre-nómina fallaba con violación de RLS. Causa: un `rollback()` intermedio (por la tabla opcional `solicitud_deduccion`) terminaba la transacción y perdía el `SET LOCAL app.tenant_id`, por lo que el INSERT en `liquidacion_empleado` quedaba sin contexto. Se corrigió reaplicando el `SET LOCAL` en `m17_periodo/api/router.py` antes de persistir. Resultado: **pre-nómina ejecuta sin errores**.

---

## 2. Nómina del mes liquidada (septiembre 2026, estado PRE_NÓMINA)

### 2.1 Tipo TN-0001 "Nomina Mensual ESSMAR" — 8 empleados reales

| Cédula | Empleado | Devengos | Deducciones | Neto |
|---|---|---|---|---|
| 8495182 | Mario Odilon Orozco Fontalvo | 23.137.521 | 4.851.559 | 18.285.962 |
| 72015231 | Alexander De La Hoz Oquendo | 16.965.449 | 3.116.589 | 13.848.860 |
| 3736674 | Ismael De Los Reyes Barrios Marin | 12.919.932 | 1.979.395 | 10.940.537 |
| 32863108 | Aura Rosa Castaño Quintero | 10.978.859 | 1.466.432 | 9.512.427 |
| 1043871436 | Alvaro De Jesus Olivares Truyol | 9.257.193 | 1.088.224 | 8.168.969 |
| 32746406 | Mary Sol Diaz Gutierrez | 9.257.193 | 1.088.224 | 8.168.969 |
| 8496788 | Robinson Alberto Dominguez Gomez | 9.257.193 | 1.338.224 | 7.918.969 |
| 22546013 | Glenis De Jesus Matute Truyol | 4.741.982 | 679.360 | 4.062.622 |

### 2.2 Tipo TN-0002 "Nómina mensual administrativa" — 3 empleados de seed

| Cédula | Empleado | Devengos | Deducciones | Neto |
|---|---|---|---|---|
| 79876543 | Carlos Andrés Ramírez Peña | 6.500.000 | 520.000 | 5.980.000 |
| 1020304050 | María Fernanda Torres Gómez | 3.749.095 | 280.000 | 3.469.095 |
| 52345678 | Diana Patricia López Morales | 1.849.095 | 140.074 | 1.709.021 |

Detalle de conceptos liquidados (todos los empleados): `SUELDO`, `AUX_TRANSPORTE`, `LIBRANZA`,
`RETENCION_FUENTE`, aportes de empleado `salud`, `pension`, `fondo_solidaridad`, y aportes de
empleador `salud`, `pension`, `arl`, `ccf`, `sena`, `icbf`.

---

## 3. Cómo maneja las fórmulas el sistema viejo

### 3.1 Arquitectura

El frontend Angular **no calcula**: solo envía periodo/proceso. El backend NestJS es una capa
delgada que invoca **procedimientos almacenados de Oracle**. Toda la lógica vive en la base de datos
(esquema `NOMINA_PROD_CCTA`), no en el repositorio.

Llamada principal del backend viejo (`liquidacion.service.ts`):

```sql
begin
  prc_lqdcines(p_json => :p_json, p_tpo_lqdcion => :p_tpo_lqdcion,
               o_extsos => :o_extsos, o_flldos => :o_flldos);
end;
```

Tipos de liquidación (`P_TPO_LQDCION`): `T`=todo, `V`=vacaciones, `C`=cesantías, `PS`=prima
servicios, `PN`=prima navidad, `R`=retroactivo, `BD`=bonificación dirección, `BG`=bonificación gestión.

### 3.2 Procedimientos / paquetes relevantes (esquema `NOMINA_PROD_CCTA`)

| Objeto | Rol |
|---|---|
| `PRC_LQDCINES` | Orquestador; recorre terceros y llama al registro de liquidación |
| `PRC_QUERY_LIQUIDACION` | Lista de terceros a preliquidar |
| `PRC_REGISTRO_LIQUIDACION_NOM_SPET` | Registra la nómina mensual del tercero |
| `PRC_NOMINA_SEPT` | **Aquí están las tarifas/contribuciones** de la nómina mensual |
| `PKG_OM_NOMINA` (spec + body) | Paquete grande (4.081 líneas): parafiscales, pensión, traslados, retención |
| `PRC_RETENCION_1`, `PRC_RETENCION_2`, `PRC_RETENCION_PUBLICOS` | Retención en la fuente |
| `PRC_DIAS_VACACION*`, `FNC_CALCULAR_DIAS_VACACIONES` | Días de vacaciones |
| `PRC_NOMINA_RETROACTIVO` | Retroactivos |

> El PL/SQL extraído quedó guardado en `docs/nomina-old-plsql/`.

### 3.3 Fórmulas encontradas (`PRC_NOMINA_SEPT`)

Los valores del trabajador (salario, salud, pensión, auxilios, libranzas, retención) provienen de una
tabla de trabajo precalculada (`NOMINA_SEPT`). Las **contribuciones del empleador** se calculan en línea:

| Concepto | Fórmula observada |
|---|---|
| Salud patrono | `round(SALARIOAPAGAR * 0.125 - SALUDEMPLEADO)` |
| Pensión patrono | `round(SALARIOAPAGAR * 0.16 - PENSIONEMPLEADO)` (si pensión empleado > 0) |
| Caja de compensación | `round(SALARIOAPAGAR * 0.04)` |
| SENA | `round(SALARIOAPAGAR * 0.005)` |
| ESAP | `round(SALARIOAPAGAR * 0.005)` |
| MEN | `round(SALARIOAPAGAR * 0.01)` |
| ICBF | `round(SALARIOAPAGAR * 0.03)` |
| ARL (riesgo) | `round(SALARIOAPAGAR * 0.00522)` |
| IBC ARL / EPS / Caja | `SALARIOAPAGAR` |

Conceptos devengados mapeados: `SALARIO`, `AUX_TRANSPORTE`, `SUBSIDIO_ALIMENTACION`,
`BONIFICACION_SERVICIOS`, `INCAPACIDAD LABORAL`, `INCAPACIDAD GENERAL`, `LICENCIA MATERNIDAD`,
`SALARIO VAC`, `PRIMA VAC`, `BONIF_RECREACION`, `HORAS EXTRA`.

Conceptos deducidos: `SALUD`, `PENSION`, `PENSION ESPORVENIR`, `FONDO DE SOLIDARIDAD`,
`RETENCION EN LA FUENTE 383`, `EMBARGO ORDINARIO`, y decenas de libranzas (bancos y cooperativas).

### 3.4 Diferencias relevantes frente a la nómina nueva

| Aspecto | Nómina vieja (Oracle) | Nómina nueva (DSL + parámetros) |
|---|---|---|
| Ubicación de fórmulas | PL/SQL en Oracle (no versionado en repo) | Conceptos DSL + 55 parámetros en BD |
| SENA | 0,5% | 2% (o 0 por exoneración Ley 1607) |
| Contribuciones especiales | `ESAP` 0,5%, `MEN` 1% | No existen como concepto |
| ARL | Tarifa fija 0,522% | Según clase de riesgo (tabla `tarifa_arl`) |
| Fuente de datos | Tabla de trabajo `NOMINA_SEPT` precalculada | Motor `M02` calcula en línea |
| Redondeo | `round()` (Oracle) | `ROUND_CEILING` al peso |

---

## 4. Estado del versus (vieja vs. nueva)

**Resultado**: el versus con los 8 empleados ESSMAR **no se pudo cerrar** porque sus valores de la
nómina vieja **no están en el Oracle disponible**.

Verificaciones realizadas contra `99.0.3.200:1521` (esquema de Magangué):

| Verificación | Resultado |
|---|---|
| Cédulas ESSMAR en `FI_TERCERO` | 0 coincidencias |
| Búsqueda por apellidos (Orozco, De La Hoz, Barrios, Matute, etc.) | sin coincidencias exactas |
| `FI_NOMINA_LIQUIDACION` | 0 filas |
| Datos del Oracle | 272 terceros, 87.469 periodos, 144.910 novedades (otra nómina) |

Es decir: **este Oracle contiene las fórmulas (procedimientos) pero no los datos de los 8 empleados**.
Los 8 provienen de otra base/sistema.

### Lo que se necesita para cerrar el versus

1. **Credenciales de la base donde está la nómina de esos 8 empleados** (host, puerto, SID/servicio,
   usuario, contraseña), o
2. El **reporte/Excel del sistema viejo** para esas cédulas en el mismo período (devengos,
   deducciones y neto por empleado), o
3. Confirmar si se hace el versus **con la nómina de Magangué** que sí está en el Oracle (272
   terceros): habría que cargar esos terceros en el sistema nuevo y comparar.

---

## 5. Próximos pasos

1. Obtener los valores viejos de los 8 ESSMAR (fuente del punto 4).
2. Cargar en el sistema nuevo los conceptos que hoy no existen y que la nómina vieja sí usa
   (subsidio de alimentación, bonificación de servicios, ESAP, MEN, SENA 0,5% para entidad pública),
   parametrizados en el motor DSL.
3. Ejecutar la pre-nómina y comparar columna por columna (devengos, salud, pensión, retención,
   libranzas, total descuentos, neto).
4. Documentar cada diferencia con su causa (norma, tarifa, redondeo, exoneración) y automatizar el
   comparador.
