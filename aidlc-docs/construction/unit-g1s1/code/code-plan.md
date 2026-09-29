# Code Summary — Unit-G1S1: Hoja de Vida + Expediente + Storage

> **NOTA (post-auditoría técnica)**: las menciones a S3/MinIO reflejan el
> diseño original. El storage real es filesystem local (`LocalStorageService`)
> — ver auditoría técnica §5.

## Files Created

### C-STORAGE (transversal)
| File | Type | Purpose |
|---|---|---|
| `src/nomina/core/storage/domain/storage_service.py` | Domain | StorageFile VO, StorageService protocol |
| `src/nomina/core/storage/infrastructure/s3_storage.py` | Infrastructure | S3StorageService (boto3), FileValidationError, magic bytes |
| `src/nomina/core/storage/config.py` | Config | S3Config from env vars |

### C-HOJA-VIDA
| File | Type | Purpose |
|---|---|---|
| `src/nomina/modules/talento_humano/hoja_vida/domain/entities.py` | Domain | 6 entities, 5 enums, 3 VOs, calcular_meses_sin_solapamiento |
| `src/nomina/modules/talento_humano/hoja_vida/infrastructure/orm.py` | ORM | 7 ORM models (NivelEducativo + 6 HV tables) |
| `src/nomina/modules/talento_humano/hoja_vida/infrastructure/repository.py` | Repository | 6 repositories (NivelEducativo, Formacion, Experiencia, Tarjeta, Competencia, Certificacion) |
| `src/nomina/modules/talento_humano/hoja_vida/application/hoja_vida_service.py` | Service | HojaVidaService (CRUD, foto, hoja completa, meses, cumplimiento) |
| `src/nomina/modules/talento_humano/hoja_vida/application/hoja_vida_pdf.py` | PDF | generar_pdf_hoja_vida (ReportLab) |
| `src/nomina/modules/talento_humano/hoja_vida/api/schemas.py` | API | Pydantic DTOs (In/Out for each entity) |
| `src/nomina/modules/talento_humano/hoja_vida/api/router.py` | API | FastAPI router (20+ endpoints) |

### C-EXPEDIENTE
| File | Type | Purpose |
|---|---|---|
| `src/nomina/modules/talento_humano/expediente/domain/entities.py` | Domain | DocumentoExpediente, VinculacionDocumento, TipoDocumento |
| `src/nomina/modules/talento_humano/expediente/infrastructure/orm.py` | ORM | DocumentoExpedienteModel, VinculacionDocumentoModel |
| `src/nomina/modules/talento_humano/expediente/infrastructure/repository.py` | Repository | DocumentoRepository (ILIKE search, pagination, soft delete), VinculacionDocumentoRepository |
| `src/nomina/modules/talento_humano/expediente/application/expediente_service.py` | Service | ExpedienteService (upload, download, search, delete, vincular) |
| `src/nomina/modules/talento_humano/expediente/api/router.py` | API | FastAPI router (8 endpoints) |

### Tests
| File | Tests |
|---|---|
| `tests/unit/test_talento_humano/test_hoja_vida.py` | 14 tests (FormacionAcademica, ExperienciaLaboral, TarjetaProfesional, CertificacionEmpleado, calcular_meses_sin_solapamiento) |
| `tests/unit/test_talento_humano/test_expediente.py` | 10 tests (DocumentoExpediente invariants, StorageValidation) |

### Migration
| File | Tables |
|---|---|
| `alembic/versions/0023_g1s1_hoja_vida_expediente.py` | 8 tables + RLS + indexes |

### Modified
| File | Change |
|---|---|
| `src/nomina/main.py` | Added hoja_vida + expediente routers |
| `pyproject.toml` | Added boto3, python-magic, Pillow |

## Story Coverage

| Story | Status |
|---|---|
| HV-01 Formacion | [x] |
| HV-02 Experiencia | [x] |
| HV-03 Tarjeta | [x] |
| HV-04 Competencias/Cert | [x] |
| HV-05 Foto | [x] |
| HV-06 Vista consolidada | [x] |
| HV-07 PDF | [x] |
| HV-08 Validar cumplimiento | [x] (stub — cross-ref en Unit-G1S5) |
| EXP-01 Subir documento | [x] |
| EXP-02 Clasificar por tipo | [x] |
| EXP-03 Descargar URL | [x] |
| EXP-04 Buscar | [x] |
| EXP-05 Vincular entidad | [x] |

**13/13 stories implemented**
