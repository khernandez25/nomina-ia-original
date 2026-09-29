# Units of Work — Ciclo 2: Gestion Humana

> **NOTA (post-auditoría técnica)**: las menciones a S3/MinIO en este documento
> reflejan el diseño original. El storage real es filesystem local
> (`STORAGE_ROOT_PATH`) — ver auditoría técnica §5.

## Decomposition Strategy

**Architectural pattern**: Monolito Modular (extension del Ciclo 1). Cada Unit es un modulo Python con domain/application/infrastructure/api layers. 10 unidades agrupadas en 3 grupos de ejecucion.

**Total Units**: 10

## Code Organization

```
nomina-backend/
├── src/
│   └── nomina/
│       ├── core/                           # Existente (C1)
│       │   ├── auth/
│       │   ├── tenant/
│       │   ├── audit/
│       │   ├── llm/
│       │   └── storage/                    # NUEVO — C-STORAGE (transversal)
│       │       ├── __init__.py
│       │       ├── domain/
│       │       │   └── storage_service.py  # StorageService interface
│       │       ├── infrastructure/
│       │       │   └── s3_storage.py       # S3StorageService (boto3)
│       │       └── config.py              # S3 bucket config
│       │
│       ├── modules/                        # Existente (C1)
│       │   ├── m01_maestros/               # Existente
│       │   ├── m02_conceptos/              # Existente
│       │   ├── m03_encargos/               # Existente (EXTENDIDO en Unit-G1S2)
│       │   ├── ...                         # Otros existentes
│       │   │
│       │   ├── talento_humano/             # NUEVO — BC3
│       │   │   ├── __init__.py
│       │   │   ├── hoja_vida/              # Unit-G1S1
│       │   │   │   ├── __init__.py
│       │   │   │   ├── domain/
│       │   │   │   │   ├── entities.py
│       │   │   │   │   └── value_objects.py
│       │   │   │   ├── application/
│       │   │   │   │   └── hoja_vida_service.py
│       │   │   │   ├── infrastructure/
│       │   │   │   │   ├── orm.py
│       │   │   │   │   └── repository.py
│       │   │   │   └── api/
│       │   │   │       └── router.py
│       │   │   ├── expediente/             # Unit-G1S1
│       │   │   │   ├── domain/
│       │   │   │   ├── application/
│       │   │   │   ├── infrastructure/
│       │   │   │   └── api/
│       │   │   ├── situaciones/            # Unit-G1S2 (extension M03)
│       │   │   │   ├── domain/
│       │   │   │   ├── application/
│       │   │   │   ├── infrastructure/
│       │   │   │   └── api/
│       │   │   ├── seleccion/              # Unit-G1S3
│       │   │   │   ├── domain/
│       │   │   │   ├── application/
│       │   │   │   ├── infrastructure/
│       │   │   │   └── api/
│       │   │   └── dotacion/               # Unit-G1S3
│       │   │       ├── domain/
│       │   │       ├── application/
│       │   │       ├── infrastructure/
│       │   │       └── api/
│       │   │
│       │   ├── evaluacion/                 # NUEVO — BC4
│       │   │   ├── __init__.py
│       │   │   ├── competencias/           # Unit-G1S4 (catalogo compartido)
│       │   │   │   ├── domain/
│       │   │   │   ├── application/
│       │   │   │   ├── infrastructure/
│       │   │   │   └── api/
│       │   │   ├── desempeno/              # Unit-G1S4
│       │   │   │   ├── domain/
│       │   │   │   ├── application/
│       │   │   │   ├── infrastructure/
│       │   │   │   └── api/
│       │   │   └── manuales/               # Unit-G1S5
│       │   │       ├── domain/
│       │   │       ├── application/
│       │   │       ├── infrastructure/
│       │   │       └── api/
│       │   │
│       │   ├── estructura/                 # NUEVO — BC5
│       │   │   ├── __init__.py
│       │   │   ├── calendario/             # Unit-G2S1
│       │   │   │   ├── domain/
│       │   │   │   ├── application/
│       │   │   │   ├── infrastructure/
│       │   │   │   └── api/
│       │   │   ├── sedes/                  # Unit-G2S1
│       │   │   │   ├── domain/
│       │   │   │   ├── application/
│       │   │   │   ├── infrastructure/
│       │   │   │   └── api/
│       │   │   ├── entidad/                # Unit-G2S1
│       │   │   │   ├── domain/
│       │   │   │   ├── application/
│       │   │   │   ├── infrastructure/
│       │   │   │   └── api/
│       │   │   ├── organigrama/            # Unit-G2S2
│       │   │   │   ├── domain/
│       │   │   │   ├── application/
│       │   │   │   ├── infrastructure/
│       │   │   │   └── api/
│       │   │   └── planta_cargos/          # Unit-G2S3
│       │   │       ├── domain/
│       │   │       ├── application/
│       │   │       ├── infrastructure/
│       │   │       └── api/
│       │   │
│       │   └── integraciones/              # NUEVO — BC6
│       │       ├── __init__.py
│       │       ├── exportadores/           # Unit-G3S1
│       │       │   ├── sigep.py
│       │       │   └── dafp.py
│       │       ├── workflow/               # Unit-G3S1
│       │       │   ├── domain/
│       │       │   ├── application/
│       │       │   ├── infrastructure/
│       │       │   └── api/
│       │       ├── notificaciones/         # Unit-G3S1
│       │       │   ├── domain/
│       │       │   ├── application/
│       │       │   ├── infrastructure/
│       │       │   └── api/
│       │       └── reportes/               # Unit-G3S2
│       │           ├── operacionales.py
│       │           ├── gerenciales.py
│       │           ├── legales.py
│       │           ├── medios_magneticos.py
│       │           └── api/
│       │               └── router.py
│       │
│       └── shared/                         # Existente (extension)
│           ├── domain/
│           └── infrastructure/
│
├── tests/
│   ├── unit/
│   │   ├── test_talento_humano/            # Tests Unit-G1S1..G1S3
│   │   ├── test_evaluacion/               # Tests Unit-G1S4..G1S5
│   │   ├── test_estructura/               # Tests Unit-G2S1..G2S3
│   │   └── test_integraciones/            # Tests Unit-G3S1..G3S2
│   ├── integration/
│   └── e2e/
│
└── alembic/
    └── versions/
        ├── 0014_g1s1_hoja_vida_expediente.py
        ├── 0015_g1s2_situaciones_admin.py
        ├── 0016_g1s3_seleccion_dotacion.py
        ├── 0017_g1s4_evaluacion_competencias.py
        ├── 0018_g1s5_manuales_funciones.py
        ├── 0019_g2s1_calendario_sedes_entidad.py
        ├── 0020_g2s2_organigrama.py
        ├── 0021_g2s3_planta_cargos.py
        ├── 0022_g3s1_integraciones.py
        └── 0023_g3s2_reportes.py
```

---

## Unit Definitions

### GRUPO 1 — Gestion Humana (Prioridad)

#### Unit-G1S1: Hoja de Vida + Expediente Digital
- **Componentes**: C-HOJA-VIDA, C-EXPEDIENTE, C-STORAGE
- **Packages**: `talento_humano/hoja_vida/`, `talento_humano/expediente/`, `core/storage/`
- **Migration**: `0014_g1s1_hoja_vida_expediente`
- **Tablas nuevas**: `formacion_academica`, `experiencia_laboral`, `tarjeta_profesional`, `competencia_empleado`, `certificacion_empleado`, `expediente_digital`
- **Stories**: HV-01..HV-08, EXP-01..EXP-05 (13 stories)
- **Endpoints**: `/api/v1/hoja-vida/*`, `/api/v1/expediente/*`
- **Nota**: Incluye C-STORAGE como infraestructura transversal (S3 bucket setup, StorageService)

#### Unit-G1S2: Situaciones Administrativas
- **Componentes**: C-SITUACION-ADMIN (extension M03)
- **Packages**: `talento_humano/situaciones/`, extension de `m03_encargos/`
- **Migration**: `0015_g1s2_situaciones_admin`
- **Cambios**: Campos nuevos en tabla `encargo` (tipo_situacion, acto_administrativo, motivo, decreto_ref). Nuevos tipos en state machine.
- **Stories**: SA-01..SA-07 (7 stories)
- **Endpoints**: `/api/v1/situaciones-administrativas/*`

#### Unit-G1S3: Seleccion + Dotacion
- **Componentes**: C-SELECCION, C-DOTACION
- **Packages**: `talento_humano/seleccion/`, `talento_humano/dotacion/`
- **Migration**: `0016_g1s3_seleccion_dotacion`
- **Tablas nuevas**: `convocatoria`, `postulante`, `criterio_evaluacion`, `evaluacion_postulante`, `articulo_dotacion`, `talla_empleado`, `proveedor_dotacion`, `orden_compra`, `linea_orden_compra`, `entrega_dotacion`
- **Stories**: SEL-01..SEL-06, DOT-01..DOT-07 (13 stories)
- **Endpoints**: `/api/v1/seleccion/*`, `/api/v1/dotacion/*`

#### Unit-G1S4: Evaluacion de Desempeno + Catalogo Competencias
- **Componentes**: C-EVALUACION, C-CATALOGO-COMPETENCIA
- **Packages**: `evaluacion/desempeno/`, `evaluacion/competencias/`
- **Migration**: `0017_g1s4_evaluacion_competencias`
- **Tablas nuevas**: `competencia`, `periodo_evaluacion`, `escala_calificacion`, `compromiso_laboral`, `evidencia_compromiso`, `calificacion_desempeno`, `competencia_evaluacion`
- **Stories**: ED-01..ED-08 (8 stories)
- **Endpoints**: `/api/v1/evaluacion/*`, `/api/v1/competencias/*`

#### Unit-G1S5: Manuales de Funciones
- **Componentes**: C-MANUAL-FUNCIONES
- **Packages**: `evaluacion/manuales/`
- **Migration**: `0018_g1s5_manuales_funciones`
- **Tablas nuevas**: `manual_funciones`, `funcion_cargo`, `requisito_cargo`, `competencia_cargo`, `equivalencia_requisito`
- **Stories**: MF-01..MF-08 (8 stories)
- **Endpoints**: `/api/v1/manuales-funciones/*`
- **Cross-ref**: C-HOJA-VIDA (validacion requisitos), C-CATALOGO-COMPETENCIA

---

### GRUPO 2 — Fundamentos

#### Unit-G2S1: Calendario + Sedes + Datos Institucionales
- **Componentes**: C-CALENDARIO, C-SEDE, C-ENTIDAD
- **Packages**: `estructura/calendario/`, `estructura/sedes/`, `estructura/entidad/`
- **Migration**: `0019_g2s1_calendario_sedes_entidad`
- **Tablas nuevas**: `calendario_festivo`, `evento_institucional`, `sede`, `entidad`
- **Cambios existentes**: Campo `sede_id` en tabla `vinculacion` (M01)
- **Stories**: CAL-01..CAL-04, SED-01..SED-03, DI-01..DI-02 (9 stories)
- **Endpoints**: `/api/v1/calendario/*`, `/api/v1/sedes/*`, `/api/v1/entidades/*`

#### Unit-G2S2: Organigrama
- **Componentes**: C-ORGANIGRAMA
- **Packages**: `estructura/organigrama/`
- **Migration**: `0020_g2s2_organigrama`
- **Tablas nuevas**: `dependencia`
- **Cambios existentes**: Campo `dependencia_id` en tabla `cargo` (M01)
- **Stories**: ORG-01..ORG-05 (5 stories)
- **Endpoints**: `/api/v1/organigrama/*`

#### Unit-G2S3: Planta de Cargos Mejorada
- **Componentes**: C-PLANTA-CARGOS
- **Packages**: `estructura/planta_cargos/`
- **Migration**: `0021_g2s3_planta_cargos`
- **Tablas nuevas**: `grado_salarial`, `clasificacion_empleo`, `nomenclatura_dafp`
- **Cambios existentes**: Campos `grado_salarial_id`, `clasificacion_empleo_id`, `codigo_dafp`, `denominacion_dafp` en tabla `cargo` (M01)
- **Stories**: PC-01..PC-04 (4 stories)
- **Endpoints**: `/api/v1/planta-cargos/*`

---

### GRUPO 3 — Avanzados

#### Unit-G3S1: Integraciones
- **Componentes**: C-INTEGRACION (SIGEP, DAFP, Workflow, Notificaciones)
- **Packages**: `integraciones/exportadores/`, `integraciones/workflow/`, `integraciones/notificaciones/`
- **Migration**: `0022_g3s1_integraciones`
- **Tablas nuevas**: `workflow_definicion`, `workflow_estado`, `workflow_transicion`, `workflow_instancia`, `notificacion`
- **Stories**: INT-01..INT-04 (4 stories)
- **Endpoints**: `/api/v1/integraciones/*`, `/api/v1/workflow/*`, `/api/v1/notificaciones/*`

#### Unit-G3S2: Reportes y BI
- **Componentes**: C-REPORTES-BI
- **Packages**: `integraciones/reportes/`
- **Migration**: `0023_g3s2_reportes` (solo vistas materializadas si necesarias)
- **Stories**: REP-01..REP-05 (5 stories)
- **Endpoints**: `/api/v1/reportes/*`

---

## Resumen

| Unit | Grupo | Componentes | Stories | Tablas nuevas | Migracion |
|---|---|---|---|---|---|
| Unit-G1S1 | G1 | C-HOJA-VIDA, C-EXPEDIENTE, C-STORAGE | 13 | 6 | 0014 |
| Unit-G1S2 | G1 | C-SITUACION-ADMIN | 7 | 0 (extension) | 0015 |
| Unit-G1S3 | G1 | C-SELECCION, C-DOTACION | 13 | 10 | 0016 |
| Unit-G1S4 | G1 | C-EVALUACION, C-CATALOGO-COMP | 8 | 7 | 0017 |
| Unit-G1S5 | G1 | C-MANUAL-FUNCIONES | 8 | 5 | 0018 |
| Unit-G2S1 | G2 | C-CALENDARIO, C-SEDE, C-ENTIDAD | 9 | 4 | 0019 |
| Unit-G2S2 | G2 | C-ORGANIGRAMA | 5 | 1 | 0020 |
| Unit-G2S3 | G2 | C-PLANTA-CARGOS | 4 | 3 | 0021 |
| Unit-G3S1 | G3 | C-INTEGRACION | 4 | 5 | 0022 |
| Unit-G3S2 | G3 | C-REPORTES-BI | 5 | 0 | 0023 |
| **TOTAL** | | **16 componentes** | **76** | **41** | **10** |
