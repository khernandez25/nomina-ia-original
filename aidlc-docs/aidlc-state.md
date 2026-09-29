# AI-DLC State Tracking

## Project Information
- **Project Name**: Sistema de Liquidación de Nómina Colombia — I&T Barranquilla
- **Project Type**: Greenfield
- **Start Date**: 2026-04-06T15:15:00Z
- **Current Stage**: ALL CYCLES COMPLETE — Cycle 1 (Nómina 30+ módulos) + Cycle 2 (Gestión Humana 10 units, 76 stories, 107 tests, 42 tables, 11 frontend pages)
- **Cycle 2 Start Date**: 2026-05-04T00:00:00Z
- **Cycle 1 Status**: ALL PHASES COMPLETED (2026-04-23)
- **PRD Reference**: PRD_Nomina_Colombia_v8.0.md (29 módulos, ~195 RFs)
- **Test Suite**: 505 unit tests + 49 Playwright E2E tests

## Workspace State
- **Existing Code**: No
- **Reverse Engineering Needed**: No
- **Workspace Root**: /Users/jherrera/Documents/hardcore/nomina

## Code Location Rules
- **Application Code**: Workspace root (NEVER in aidlc-docs/)
- **Documentation**: aidlc-docs/ only
- **Structure patterns**: See code-generation.md Critical Rules

## Extension Configuration
| Extension | Enabled | Rationale |
|---|---|---|
| Security Baseline | Yes | Requirements Analysis — Q2 Answer: A (enforce all SECURITY rules) |

## Stage Progress

### INCEPTION PHASE — COMPLETED
- [x] Workspace Detection — Greenfield detected, PRD v8.0 loaded
- [x] Requirements Analysis — Comprehensive depth, 13 questions answered, approved
- [x] User Stories — 7 personas, 9 epics, 29 stories, BDD format, approved
- [x] Workflow Planning — Execution plan created, approved
- [x] Application Design — 25 components, 9 services, dependency matrix, approved
- [x] Units Generation — 13 Units, dependency matrix, story map, approved

### CONSTRUCTION PHASE — COMPLETED
- [x] Per-Unit Loop — All units implemented and tested
  - [x] **Sprint S0 — Unit-M24** (Functional Design + NFR + Infrastructure + Code)
    - [x] Functional Design (domain-entities, business-rules, business-logic-model)
    - [x] NFR Requirements + NFR Design + Infrastructure Design (AWS)
    - [x] Code: domain entities, value objects, exceptions, JWT provider, ConfirmationWindowService, TenantContext, NoOpLLMClient, AuditLog entity
    - [x] Tests: 4 test files (test_confirmation_window, test_auth_domain, test_tenant_context, test_noop_llm_client) covering INV-CT-01, INV-USR-03, INV-USR-04
    - [x] ORM models (UserORM, RefreshTokenORM, MFASecretORM, ConfirmationTokenORM, EmpresaORM, AuditLogORM)
    - [x] UserRepository, RefreshTokenRepository
    - [x] AuditLogger application service (outbox lite)
    - [x] AuthService completo (login con bcrypt, refresh con rotation y reuse detection, dummy_verify timing-safe)
    - [x] TenantMiddleware (JWT verify + ContextVar + RLS setup)
    - [x] FastAPI endpoints /api/v1/auth/login y /api/v1/auth/refresh
    - [x] main.py con CORS, security headers, middleware order
    - [x] Alembic migration 0001_initial_m24: tablas + audit_log particionado + triggers inmutabilidad + RLS policies
    - [x] Integration tests: test_rls_isolation (TC-24 cross-tenant blocked, INV-AUD-01 immutability)
  - [x] **Sprint S1 — Unit-M01 + Unit-M02 (foundation)**
    - [x] M01 domain: EmpleadoPersona, Cargo, Vinculacion (con state machine), HistoriaCargo + invariantes
    - [x] M02 domain: Concepto, ParametroNormativo, FormulaEvaluator (DSL parser sin eval), TopologicalSorter (Kahn), CalculationEngine (orden topologico + Decimal estricto)
    - [x] shared/decimal_arithmetic.py: round_ceiling_peso, safe_divide, percent, rejection de float
    - [x] Tests TDD: test_decimal_arithmetic (TC-05), test_formula_evaluator (parser + sin inyeccion), test_calculation_engine (TC-01,TC-04,TC-05,TC-06,TC-07,TC-08 + topological + circular detection), test_m01_entities (Cargo invariantes, Vinculacion state machine)
    - [x] ORM models M01 (EmpleadoPersonaORM, CargoORM, VinculacionORM, HistoriaCargoORM)
    - [x] ORM models M02 (ConceptoORM, ParametroNormativoORM con ARRAY y JSONB)
    - [x] Repositories M01 (PersonaRepository, CargoRepository con find_vigente, VinculacionRepository con find_activa_by_persona)
    - [x] Repositories M02 (ConceptoRepository, ParametroNormativoRepository con lookup priority tenant-specific > global)
    - [x] API endpoints M01: POST/GET /personas, POST /cargos, POST /vinculaciones (con validacion INV-VIN-03)
    - [x] API endpoints M02: POST /conceptos (con validacion topologica), POST /conceptos/validar-formula, POST/GET /parametros-normativos
    - [x] Alembic migration 0002_m01_m02_schema: 6 tablas + indices + RLS policies en cargo/vinculacion/historia_cargo/concepto/parametro_normativo
    - [x] main.py actualizado con routers M01 y M02
  - [x] **Sprint S2 — Unit-M04 + Unit-M03 + Unit-M05**
    - [x] M04: ComputadorTiempo (4 modos: continuo, acumulado simple, con tolerancia, sector publico total), HistoriaLaboralService con validar_liquidacion_anterior_completa (RF-04.3)
    - [x] M03: Encargo entity (state machine), resolver_salario_efectivo (RF-03.1 in dubio pro operario), alertas 75/165 dias, EncargoORM
    - [x] M05: TipoNomina con factories (PENSIONADOS sin pension/mesada 14, APRENDICES_SENA sin SS, PLANTA_PERMANENTE base), CalendarioNomina con validacion, TipoNominaORM
    - [x] Tests TDD: test_computador_tiempo (4 modos), test_encargo (in dubio + alertas), test_tipo_nomina (factories e invariantes)
    - [x] Alembic migration 0003_sprint_s2_schema con encargo + tipo_nomina + RLS policies
  - [x] **Sprint S3 — Unit-M17 (Período + PreNomina)**
    - [x] Domain Periodo + state machine (ABIERTO->PRE_NOMINA->APROBADO->AUTORIZADA->CERRADO); PreNominaService con BR-M02-09; LEGAL-01 sentinel period-level; ResultadoPreNomina + input_hash (RNF-03)
    - [x] Validaciones, retención automática, retroactivos, cierre genera provisiones + vacaciones
    - [x] ORM `PeriodoModel`; migración `0007_m17_periodo` (RLS forzado)
    - [x] Tests `test_m17_periodo` (15) + `test_m17_m13_integracion`
    - [x] Repository SQLAlchemy + router `/api/v1/periodos` (POST, GET, marcar-pre-nomina, aprobar, cerrar)
  - [x] **Sprint S3 — Unit-M13 (PILA)**
    - [x] AportesService LEGAL-01/02 (cap+piso, parafiscales SENA/ICBF exentos < 10 SMLMV); calcular_aporte_salud_pensionado LEGAL-09
    - [x] FSP escalonado desde tabla tarifa_fsp
    - [x] PilaService consolidación por período; migración `0008_m13_pila` (planilla_pila + linea_pila con RLS)
    - [x] Tests `test_m13_pila`
    - [x] ORM `PlanillaPilaModel`/`LineaPilaModel`; PilaRepository; router `/api/v1/pila/planillas`
  - [x] **Sprint S4 — Unit-M07 (Sustitución pensional)**
    - [x] Beneficiario + SustitucionService (Ley 100 art.47 + C-1035/08): elegibilidad, reparto cónyuge/otros, LEGAL-09 salud pensionado, LEGAL-10 mesada 14
    - [x] Migración `0009_m07_sustitucion` (beneficiario_sustitucion + asignacion_sustitucion con RLS)
    - [x] Tests `test_m07_sustitucion`
    - [x] ORM + SustitucionRepository + router `/api/v1/sustitucion/{beneficiarios,calcular-reparto}`
  - [x] **Sprint S4 — Unit-M08 (Vacaciones)**
    - [x] VacacionesService: días causados (360), días hábiles, prescripción 4 años, LEGAL-05 no-regresión, liquidación dinero
    - [x] Solicitudes, saldos, libro de vacaciones, causación por periodo
    - [x] Migración `0010_m08_vacaciones` (saldo_vacaciones + solicitud_vacaciones con EXCLUDE gist no-overlap, btree_gist)
    - [x] Tests `test_m08_vacaciones`
    - [x] ORM + VacacionesRepository + router `/api/v1/vacaciones/{saldos,solicitudes}`
  - [x] **Sprint S4 — Unit-M09 (Incapacidades)**
    - [x] IncapacidadService liquidación por tramos EG/AT/MAT/PAT con piso IBC 1×SMLMV
    - [x] periodo_id, tarifas configurables por tipo en tabla tarifa_incapacidad
    - [x] Migración `0011_m09_incapacidades` (incapacidad + tramo_liquidacion_incapacidad con EXCLUDE gist no-overlap)
    - [x] Tests `test_m09_incapacidades`
    - [x] ORM + IncapacidadRepository + router `/api/v1/incapacidades/{,id/liquidar}`
  - [x] **Sprint S5 — Unit-M22 (Portal/Reportes)**
    - [x] PortalService con _verificar_self/_tenant/_lectura/_escritura, LEGAL-07 POST_RETIREMENT_ACCESS, ventana 10 años (CST art. 488)
    - [x] Migración `0012_m22_portal` (portal_sesion + portal_audit_log append-only via trigger)
    - [x] Tests `test_m22_portal`
    - [x] ORM + PortalRepository + router `/api/v1/portal/{sesion,desprendible}`
  - [x] **Sprint S5 — Unit-M12 (Liquidación definitiva)**
    - [x] DefinitivaService LEGAL-12 in dubio pro operario (max salario_ultimo vs promedio_anual); cesantías, intereses, prima, vacaciones, indemnización moratoria
    - [x] dias_pagados_adelantado
    - [x] Migración `0013_m12_definitiva` (liquidacion_definitiva + dian_nomina_electronica con trigger LEGAL-06 inmutabilidad post-ACEPTADA)
    - [x] Tests `test_m12_liquidacion_definitiva`
    - [x] ORM + DefinitivaRepository + router `/api/v1/liquidacion-definitiva` (POST + POST /{id}/dian)
  - [x] **Unit-M10 (Libranzas)**
    - [x] Estado de cuenta
  - [x] **Unit-M11 (Embargos)**
    - [x] Juzgados, demandante, incluye_primas/liquidacion, mínimo vital, estado de cuenta
  - [x] **Unit-M14 (DIAN — Nómina electrónica)**
    - [x] XML UBL 2.1, prestaciones: prima semestral, cesantías anuales
    - [x] DianXmlService con CUNE sha256 determinístico, fecha Bogotá, numeración consecutiva
  - [x] **Unit-M15 (Asistente IA)**
  - [x] **Unit-M16 (Convenciones)**
  - [x] **Unit-M21 (Aumentos)**
    - [x] Masivo por %, individual por valor, retroactivos vinculados a periodo
  - [x] **Unit-M26 (Dispersión bancaria)**
  - [x] **Unit-M27 (Presupuestal)**
  - [x] **Unit-M28 (Certificado 220)**
  - [x] **Unit-M29 (Deducciones tributarias)**
    - [x] Retención Proc.1 Art.383 desde tabla_retencion_fuente
  - [x] **Unit-M30 (Convenios)**
    - [x] Servicios con descuento nómina
  - [x] **Unit-M31 (Centros de costo)**
    - [x] Asignación porcentual a empleados
  - [x] **Unit-M32 (Novedades)**
    - [x] Suspensiones, licencias, horas extras
  - [x] **Unit-M33 (Migración IA)**
    - [x] Agente LLM parametrizable: OpenAI/Anthropic/Ollama
  - [x] **App factory + integración E2E**
    - [x] `src/nomina/main.py` con `create_app(session_factory, on_session=…)` cableando todos los routers bajo `/api/v1/*` y `/health`
    - [x] Suite total: **505 unit tests + 49 Playwright E2E tests — all passing**
- [x] **Build and Test** — COMPLETED
  - [x] `aidlc-docs/construction/build-and-test/build-instructions.md`
  - [x] `aidlc-docs/construction/build-and-test/unit-test-instructions.md`
  - [x] `aidlc-docs/construction/build-and-test/integration-test-instructions.md`
  - [x] `aidlc-docs/construction/build-and-test/performance-test-instructions.md`
  - [x] `aidlc-docs/construction/build-and-test/build-and-test-summary.md`
  - [x] Todas las migraciones aplicadas verde contra Postgres 17.4 local

### OPERATIONS PHASE — COMPLETED (Cycle 1)
- [x] Operations — Deployed
  - [x] Docker (backend + frontend)
  - [x] Dashboard ejecutivo (/api/v1/dashboard)
  - [x] Auditoría consultable (/api/v1/auditoria)
  - [x] Comprobante PDF (reportlab)
  - [x] Rol AUTORIZADOR

## Implemented Modules Summary

| Module | Name | Key Features |
|--------|------|-------------|
| M01 | Maestros | Empleados, personas, vinculaciones, cargos |
| M02 | Motor de conceptos | DSL con comparaciones, 18 conceptos de ley parametrizables, grupos: DEVENGOS, HORAS_EXTRAS, SEGURIDAD_SOCIAL, APORTES_EMPLEADOR, PARAFISCALES, RETENCION |
| M03 | Encargos | State machine, in dubio pro operario |
| M04 | Historia | ComputadorTiempo (4 modos), HistoriaLaboralService |
| M05 | Tipos nómina | Con quincena_descuentos |
| M07 | Sustitución | Ley 100 art.47, C-1035/08 |
| M08 | Vacaciones | Solicitudes, saldos, libro de vacaciones, causación por periodo |
| M09 | Incapacidades | Con periodo_id, tarifas configurables por tipo en tabla tarifa_incapacidad |
| M10 | Libranzas | Estado de cuenta |
| M11 | Embargos | Juzgados, demandante, incluye_primas/liquidacion, mínimo vital, estado de cuenta |
| M12 | Liquidación definitiva | dias_pagados_adelantado |
| M13 | PILA | Aportes con FSP escalonado desde tabla tarifa_fsp |
| M14 | DIAN | Nómina electrónica XML UBL 2.1, prestaciones: prima semestral, cesantías anuales |
| M15 | Asistente IA | — |
| M16 | Convenciones | — |
| M17 | Periodo | Flujo: ABIERTO->PRE_NOMINA->APROBADO->AUTORIZADA->CERRADO, validaciones, retención automática, retroactivos |
| M21 | Aumentos | Masivo por %, individual por valor, retroactivos vinculados a periodo |
| M22 | Portal/Reportes | — |
| M24 | Provisiones | Auth, RLS, audit |
| M26 | Dispersión bancaria | — |
| M27 | Presupuestal | — |
| M28 | Certificado 220 | — |
| M29 | Deducciones tributarias | Retención Proc.1 Art.383 desde tabla |
| M30 | Convenios | Servicios con descuento nómina |
| M31 | Centros de costo | Asignación porcentual a empleados |
| M32 | Novedades | Suspensiones, licencias, horas extras |
| M33 | Migración IA | Agente LLM parametrizable: OpenAI/Anthropic/Ollama |

## Infrastructure

- 55 parámetros legales en parametro_normativo
- Tablas parametrizables: tarifa_fsp, tarifa_arl (5 clases), tarifa_incapacidad, tabla_retencion_fuente
- detalle_liquidacion (normalizado por concepto)
- Rol AUTORIZADOR
- Dashboard ejecutivo (/api/v1/dashboard)
- Auditoría consultable (/api/v1/auditoria)
- Comprobante PDF (reportlab)
- Docker (backend + frontend)
- 505 unit tests + 49 Playwright E2E tests

## Frontend
- Next.js 14 con menú lateral colapsable por grupos

---

## CYCLE 2: GESTIÓN HUMANA — IN PROGRESS

### INCEPTION PHASE (Cycle 2)
- [x] Workspace Detection — Brownfield detected, plan-ejecucion-completo.md loaded (Fases 1-8)
- [x] Requirements Analysis — Comprehensive depth, 13 questions answered, ~100 RFs, approved
- [x] User Stories — 1 persona nueva (P8), 76 stories, 14 epics, approved
- [x] Workflow Planning — All stages EXECUTE, 10 sprints in 3 groups, approved
- [x] Application Design — 16 components, 5 services, 4 BCs, approved
- [x] Units Generation — 10 units, 3 groups, 76 stories mapped, approved

### CONSTRUCTION PHASE (Cycle 2)
- [x] **Unit-G1S1** — Hoja de Vida + Expediente Digital + Storage (13 stories) — COMPLETE
  - [x] Functional Design — 7 entities, 14 BRs, 12 BLMs
  - [x] NFR Requirements — S3 SSE (diseño original), PII protection, SECURITY 15/15
  - [x] NFR Design — S3 integration (diseño original), parallel queries, rate limiting
  - [x] Infrastructure Design — S3 bucket (diseño original), migration 0023 (8 tables, RLS)
  - NOTA (post-auditoría técnica): el almacenamiento se migró de S3/MinIO a
    filesystem local (`LocalStorageService`, `STORAGE_ROOT_PATH`). Ver §5 de
    la auditoría — no queda cliente MinIO/boto3 ni variables S3_*/MINIO_* activas.
  - [x] Code Generation — 20+ files, 30+ endpoints, 24 tests, 13/13 stories
- [x] **Unit-G1S2** — Situaciones Administrativas (7 stories) — COMPLETE
  - [x] Functional Design + NFR + Infra + Code — state machine (5 states), 8 tipos, Decreto 1083/2015, impacto nómina, alertas. Migration 0024. 18 tests.
- [x] **Unit-G1S3** — Seleccion + Dotacion (13 stories) — COMPLETE
  - [x] All stages — Convocatoria state machine (6 states), ranking ponderado, cumplimiento legal 3/año. Migration 0025 (10 tables). 14 tests.
- [x] **Unit-G1S4** — Evaluacion de Desempeno + Competencias (8 stories) — COMPLETE
  - [x] All stages — PeriodoEvaluacion state machine (5 states), escalas configurables, compromisos ponderados, calificación auto con asignación de nivel. Catálogo competencias compartido. Migration 0026 (7 tables). 14 tests.
- [x] **Unit-G1S5** — Manuales de Funciones (8 stories) — COMPLETE
  - [x] All stages — Decreto 785/2005, competencias por cargo, requisitos + equivalencias, versionamiento con acto admin, diff versiones, cross-ref HV-08 implementado. Migration 0027 (5 tables). 10 tests.
- [x] **Unit-G2S1** — Calendario + Sedes + Entidad (9 stories) — COMPLETE. Migration 0028 (4 tables). 8 tests.
- [x] **Unit-G2S2** — Organigrama (5 stories) — COMPLETE. Migration 0029 (1 table). 4 tests.
- [x] **Unit-G2S3** — Planta de Cargos (4 stories) — COMPLETE. Migration 0030 (3 tables).
- [x] **Unit-G3S1** — Integraciones (4 stories) — COMPLETE. SIGEP/DAFP exporters, workflow configurable (validación), notificaciones in-app. Migration 0031 (3 tables). 7 tests.
- [x] **Unit-G3S2** — Reportes y BI (5 stories) — COMPLETE. Reportes PDF/CSV, dashboard TH, medios magnéticos 2276 stub. No new tables.
- [x] **Build and Test** — COMPLETE. 107 tests passing, build instructions, integration test scenarios, summary.

### OPERATIONS PHASE (Cycle 2)
- [x] Frontend — 11 páginas Next.js (Gestión Humana + Evaluación + Estructura)
- [x] Docker — docker-compose.yml con PostgreSQL 17 + Redis 7 + backend + frontend. Almacenamiento de documentos: filesystem local vía `STORAGE_ROOT_PATH` (no MinIO/S3), con bind-mount persistente declarado en `volumes:`.
- [x] Integration Tests — RLS isolation (42 tablas), business flows (evaluación, calendario, selección)
- [x] Stubs → Real — Reportes con SQL, dashboard TH KPIs, medios magnéticos 2276

## Final Metrics (Cycle 1 + Cycle 2)
| Metric | Cycle 1 | Cycle 2 | Total |
|--------|---------|---------|-------|
| Modules | 30+ | 16 components | 46+ |
| Stories | ~195 RFs | 76 | ~271 |
| Unit Tests | 505 | 107 | 612 |
| E2E Tests | 49 | — | 49 |
| DB Tables | ~40 | 42 | ~82 |
| Migrations | 22 | 9 | 31 |
| API Endpoints | ~120 | ~80 | ~200 |
| Frontend Pages | ~50 | 11 | ~61 |
