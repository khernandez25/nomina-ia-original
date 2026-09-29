# Code Generation Plan — Unit-G1S1: Hoja de Vida + Expediente + Storage

> **NOTA (post-auditoría técnica)**: las menciones a S3/MinIO reflejan el
> diseño original. El storage real es filesystem local (`STORAGE_ROOT_PATH`)
> — ver auditoría técnica §5.

## Unit Context
- **Stories**: HV-01..HV-08, EXP-01..EXP-05 (13 stories)
- **Components**: C-STORAGE, C-HOJA-VIDA, C-EXPEDIENTE
- **Tables**: nivel_educativo, formacion_academica, experiencia_laboral, tarjeta_profesional, competencia_empleado, certificacion_empleado, expediente_digital, vinculacion_documento
- **Dependencies**: M01 (EmpleadoPersona, Vinculacion, Cargo), C-AUDIT, C-TENANT
- **New pip deps**: aioboto3, python-magic, Pillow

## Workspace
- **Root**: /Users/jherrera/Documents/hardcore/nomina/nomina-backend
- **Source**: src/nomina/
- **Tests**: tests/

---

## Steps

### Step 1: C-STORAGE — Domain + Infrastructure
- [ ] Create `src/nomina/core/storage/__init__.py`
- [ ] Create `src/nomina/core/storage/domain/storage_service.py` — StorageFile VO, StorageService abstract interface
- [ ] Create `src/nomina/core/storage/infrastructure/s3_storage.py` — S3StorageService (aioboto3): upload, generate_presigned_url, delete, validate_file (magic bytes)
- [ ] Create `src/nomina/core/storage/config.py` — S3Config (bucket, region, expiration from env vars)
- **Stories**: Transversal (supports HV-01..05, EXP-01..03)

### Step 2: C-STORAGE — Unit Tests
- [ ] Create `tests/unit/test_storage.py` — Test validate_file (allowed/rejected types, size limits), test S3 key generation, test presigned URL generation (mock boto3)
- **Coverage**: BR-STG-01..04, BR-EXP-01..02

### Step 3: NivelEducativo — Domain + ORM + Repository + API
- [ ] Create `src/nomina/modules/talento_humano/__init__.py`
- [ ] Create `src/nomina/modules/talento_humano/hoja_vida/__init__.py`
- [ ] Create `src/nomina/modules/talento_humano/hoja_vida/domain/entities.py` — NivelEducativo entity, FormacionAcademica, ExperienciaLaboral, TarjetaProfesional, CompetenciaEmpleado, CertificacionEmpleado, enums (Modalidad, TipoExperiencia, NivelDominio, EstadoCumplimiento), VOs (HojaVidaCompleta, ResultadoCumplimiento, BrechaCumplimiento)
- [ ] Create `src/nomina/modules/talento_humano/hoja_vida/infrastructure/orm.py` — ORM models for all 6 tables + NivelEducativo
- [ ] Create `src/nomina/modules/talento_humano/hoja_vida/infrastructure/repository.py` — NivelEducativoRepository, FormacionRepository, ExperienciaRepository, TarjetaRepository, CompetenciaEmpleadoRepository, CertificacionRepository
- **Stories**: HV-01..04

### Step 4: C-HOJA-VIDA — Application Service
- [ ] Create `src/nomina/modules/talento_humano/hoja_vida/application/hoja_vida_service.py` — HojaVidaService: CRUD formacion/experiencia/tarjeta/competencia/certificacion, subir_foto, obtener_hoja_vida_completa (parallel queries), calcular_meses_experiencia (merge intervals), validar_cumplimiento_cargo (cross-ref stub)
- **Stories**: HV-01..08
- **BLMs**: BLM-1..7, BLM-12

### Step 5: C-HOJA-VIDA — PDF Generation
- [ ] Create `src/nomina/modules/talento_humano/hoja_vida/application/hoja_vida_pdf.py` — generar_pdf_hoja_vida using ReportLab (header+logo, datos personales+foto, formacion table, experiencia table, tarjeta, competencias, certificaciones, footer totals)
- **Stories**: HV-07
- **BLM**: BLM-5

### Step 6: C-HOJA-VIDA — API Router
- [ ] Create `src/nomina/modules/talento_humano/hoja_vida/api/router.py` — FastAPI router with all /api/v1/hoja-vida/* endpoints, Pydantic schemas for request/response, file upload handling (UploadFile)
- [ ] Create `src/nomina/modules/talento_humano/hoja_vida/api/schemas.py` — Pydantic DTOs
- **Stories**: HV-01..08

### Step 7: C-HOJA-VIDA — Unit Tests
- [ ] Create `tests/unit/test_talento_humano/test_hoja_vida.py` — Tests for: FormacionAcademica entity invariants (en_curso logic), ExperienciaLaboral (fecha validation, meses calculation), TarjetaProfesional (unique constraint), calcular_meses_experiencia (merge overlapping intervals), validar_cumplimiento_cargo (cumple/parcial/no_cumple), NivelEducativo ordering
- **Coverage**: BR-HV-01..10, BLM-1..4, BLM-6..7

### Step 8: C-EXPEDIENTE — Domain + ORM + Repository
- [ ] Create `src/nomina/modules/talento_humano/expediente/__init__.py`
- [ ] Create `src/nomina/modules/talento_humano/expediente/domain/entities.py` — DocumentoExpediente entity, VinculacionDocumento, TipoDocumento enum
- [ ] Create `src/nomina/modules/talento_humano/expediente/infrastructure/orm.py` — DocumentoExpedienteORM, VinculacionDocumentoORM
- [ ] Create `src/nomina/modules/talento_humano/expediente/infrastructure/repository.py` — DocumentoRepository (with ILIKE search, pagination, soft delete), VinculacionDocumentoRepository
- **Stories**: EXP-01..05

### Step 9: C-EXPEDIENTE — Application Service
- [ ] Create `src/nomina/modules/talento_humano/expediente/application/expediente_service.py` — ExpedienteService: subir_documento (validate + S3 upload + persist), obtener_url_descarga (presigned URL), buscar_documentos (pagination + filters), eliminar_documento (soft delete + S3 delete), vincular_con_entidad
- **Stories**: EXP-01..05
- **BLMs**: BLM-8..11

### Step 10: C-EXPEDIENTE — API Router
- [ ] Create `src/nomina/modules/talento_humano/expediente/api/router.py` — FastAPI router with all /api/v1/expediente/* endpoints, file upload handling
- [ ] Create `src/nomina/modules/talento_humano/expediente/api/schemas.py` — Pydantic DTOs
- **Stories**: EXP-01..05

### Step 11: C-EXPEDIENTE — Unit Tests
- [ ] Create `tests/unit/test_talento_humano/test_expediente.py` — Tests for: DocumentoExpediente invariants (tipo OTRO requires descripcion, content_type validation, size validation), soft delete, search with filters, vinculacion polimorfic
- **Coverage**: BR-EXP-01..07, BLM-8..11

### Step 12: NivelEducativo API Router
- [ ] Create `src/nomina/modules/talento_humano/hoja_vida/api/nivel_educativo_router.py` — GET/POST/PUT /api/v1/niveles-educativos
- **Stories**: Catalogo support for HV-01

### Step 13: Alembic Migration 0014
- [ ] Create `nomina-backend/alembic/versions/0014_g1s1_hoja_vida_expediente.py` — All 8 tables, indexes, RLS policies, seed NivelEducativo defaults trigger
- **Tables**: nivel_educativo, formacion_academica, experiencia_laboral, tarjeta_profesional, competencia_empleado, certificacion_empleado, expediente_digital, vinculacion_documento

### Step 14: Update main.py
- [ ] Modify `src/nomina/main.py` — Register hoja_vida router, expediente router, nivel_educativo router under /api/v1/

### Step 15: Update pyproject.toml / requirements
- [ ] Add new dependencies: aioboto3, python-magic, Pillow

### Step 16: Code Summary Documentation
- [ ] Create `aidlc-docs/construction/unit-g1s1/code/code-plan.md` — Summary of all generated files, story coverage, test coverage

---

## Story Traceability

| Story | Steps | Status |
|---|---|---|
| HV-01 Formacion | 3, 4, 6, 7 | [ ] |
| HV-02 Experiencia | 3, 4, 6, 7 | [ ] |
| HV-03 Tarjeta | 3, 4, 6, 7 | [ ] |
| HV-04 Competencias/Cert | 3, 4, 6, 7 | [ ] |
| HV-05 Foto | 1, 2, 4, 6 | [ ] |
| HV-06 Vista consolidada | 4, 6 | [ ] |
| HV-07 PDF | 5, 6 | [ ] |
| HV-08 Validar cumplimiento | 4, 6, 7 | [ ] |
| EXP-01 Subir documento | 1, 8, 9, 10, 11 | [ ] |
| EXP-02 Clasificar por tipo | 8, 9, 10 | [ ] |
| EXP-03 Descargar URL | 1, 9, 10, 11 | [ ] |
| EXP-04 Buscar | 8, 9, 10, 11 | [ ] |
| EXP-05 Vincular entidad | 8, 9, 10, 11 | [ ] |
