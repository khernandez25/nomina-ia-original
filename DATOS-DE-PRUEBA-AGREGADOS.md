# Datos de prueba agregados

Este documento describe lo que se **agregó** al proyecto para poder liquidar una nómina real de punta a punta en el entorno local (Docker). No son fixes de bugs — es contenido nuevo (script + datos).

## Script de seed: `nomina-backend/scripts/seed_demo_nomina.py`

Script nuevo, idempotente (se puede correr varias veces sin duplicar datos), que crea todo lo necesario usando la **API HTTP real** del backend (los mismos endpoints que usa el frontend, no inserts directos a SQL). Esto garantiza que los datos pasan por las mismas validaciones y reglas de negocio que usaría un usuario real.

Uso:

```bash
docker compose exec backend python -m scripts.seed_demo_nomina
```

Variables de entorno opcionales: `API_BASE_URL` (default `http://localhost:8000`), `SEED_TENANT_ID` (default el tenant creado por `scripts/seed_admin.py`).

## Qué crea el script

### 1. Parámetros normativos (`/api/v1/config/parametros`)

| Código | Valor | Soporte |
|---|---|---|
| SMLMV | 1,423,500 | Decreto SMLMV 2025 |
| UVT | 49,799 | Resolución DIAN UVT 2025 |
| AUX_TRANSPORTE | 200,000 | Decreto Aux. Transporte 2025 |
| CAP_IBC_SMLMV | 25 | Ley 100/1993 Art. 5 |
| PISO_IBC_SMLMV | 1 | Ley 100/1993 Art. 18 |
| FACTOR_SALARIO_INTEGRAL | 0.70 | CST Art. 132 |
| UMBRAL_PARAFISCAL_SMLMV | 10 | Ley 1607/2012 Art. 25 |
| AUX_TRANSPORTE_LIMITE_SMLMV | 2 | Ley 15/1959 |
| TOPE_GENERAL_DEDUCCIONES_PCT | 0.40 | ET Art. 388 |
| RENTA_EXENTA_PCT | 0.25 | ET Art. 206 num. 10 |
| EMBARGO_TOPE_ALIMENTOS_PCT | 0.50 | CST Art. 156 |
| EMBARGO_TOPE_ORDINARIO_PCT | 0.20 | CST Art. 154 |

> Nota: SMLMV/UVT/Aux. transporte están con los valores oficiales confirmados de 2025 (no se encontró aún el valor oficial 2026 al momento de escribir esto). Actualizar cuando se publique.

### 2. Entidades de seguridad social (`/api/v1/config/entidades-ss`)

- EPS: Nueva EPS (EPS037), EPS Sanitas (EPS010)
- AFP: Porvenir (AFP001, RAIS), Colpensiones (AFP004, RPM)
- ARL: Sura ARL (ARL001, clase I)
- CCF: Comfama (CCF001)

### 3. Tipo de nómina

- `TN-0001` — "Nómina mensual administrativa", periodicidad MENSUAL.

### 4. Cargos (`/api/v1/maestros/cargos`)

| Código | Denominación | Nivel | Asignación básica |
|---|---|---|---|
| DT-15 | Director Técnico | DIRECTIVO | $6,500,000 |
| PU-11 | Profesional Universitario | PROFESIONAL | $3,500,000 |
| AA-05 | Auxiliar Administrativo | ASISTENCIAL | $1,600,000 |

### 5. Empleados (persona + vinculación activa)

| Cédula | Nombre | Cargo | Fecha ingreso |
|---|---|---|---|
| 1020304050 | María Fernanda Torres Gómez | Profesional Universitario | 2024-01-15 |
| 79876543 | Carlos Andrés Ramírez Peña | Director Técnico | 2020-06-01 |
| 52345678 | Diana Patricia López Morales | Auxiliar Administrativo | 2023-09-01 |

Cada uno con AFP Porvenir, EPS Nueva EPS, ARL Sura, CCF Comfama, cuenta bancaria de prueba, y vinculación **activada** (requisito para que el motor de pre-nómina los tome en cuenta).

### 6. Conceptos de nómina (`/api/v1/config/conceptos`)

- `SUELDO` (DEVENGO_SALARIAL, prioridad 100): `AB * dias_laborados / dias_periodo`
- `AUX_TRANSPORTE` (DEVENGO_NO_SALARIAL, prioridad 200): `if(AB < SMLMV * 2, AUX_TRANSPORTE, 0)`

Ambos asociados al tipo de nómina `TN-0001`.

Los aportes de seguridad social (salud, pensión, fondo de solidaridad, ARL, SENA, ICBF, CCF) **no** se crearon como conceptos DSL — el motor usa el fallback interno (`AportesService`) cuando no encuentra conceptos de seguridad social explícitos, que aplica las tarifas legales estándar automáticamente.

### 7. Período y liquidación

- Período MENSUAL del mes en curso (ajustado automáticamente a la fecha real de ejecución).
- Se ejecuta `POST /api/v1/periodos/{id}/ejecutar-prenomina`.

## Resultado de la liquidación de prueba

| Empleado | Devengos | Deducciones | Neto |
|---|---|---|---|
| Carlos Andrés Ramírez Peña | $6,500,000 | $585,000 | $5,915,000 |
| María Fernanda Torres Gómez | $3,500,000 | $280,000 | $3,220,000 |
| Diana Patricia López Morales | $1,800,000 | $128,000 | $1,672,000 |
| **Total** | **$11,800,000** | **$993,000** | **$10,807,000** |

Detalles verificados como correctos:
- Auxilio de transporte solo se liquidó para Diana (único con AB < 2 SMLMV).
- Fondo de Solidaridad Pensional (1%) solo aplicó a Carlos (único con IBC ≥ 4 SMLMV) → $65,000.
- SENA/ICBF en $0 para los tres (exoneración Ley 1607/2012, ninguno supera 10 SMLMV).
- Salud/pensión al 4%/8.5% y 4%/12% (empleado/empleador) calculados sobre IBC real de cada uno.

Ver el resultado en el navegador: `http://localhost:3001/periodos/{periodo_id}/prenomina`.
