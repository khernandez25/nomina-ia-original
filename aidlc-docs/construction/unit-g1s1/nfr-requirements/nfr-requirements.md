# NFR Requirements — Unit-G1S1: Hoja de Vida + Expediente + Storage

> **NOTA (post-auditoría técnica)**: las menciones a S3/MinIO reflejan el
> diseño original. El storage real es filesystem local (`STORAGE_ROOT_PATH`)
> — ver auditoría técnica §5.

## Performance

- **NFR-G1S1-P1**: Listado de formacion/experiencia por persona < 50ms (P95)
- **NFR-G1S1-P2**: Obtener hoja de vida completa (BLM-4) < 100ms (P95) — requiere queries paralelos
- **NFR-G1S1-P3**: Upload de archivo a S3 < 3s (P95) para archivos de 10MB
- **NFR-G1S1-P4**: Generacion de URL pre-firmada < 50ms (P95) — llamada S3 local
- **NFR-G1S1-P5**: Generacion de PDF hoja de vida < 2s (P95) — ReportLab processing
- **NFR-G1S1-P6**: Busqueda en expediente con filtros < 100ms (P95) — indices en tipo_documento, fecha_documento
- **NFR-G1S1-P7**: Calculo de meses de experiencia con merge de intervalos < 20ms (P95) — in-memory
- **NFR-G1S1-P8**: Validacion de cumplimiento de requisitos < 200ms (P95) — incluye cross-ref a ManualFunciones

## Security

- **NFR-G1S1-S1**: SECURITY-01 — Datos de hoja de vida son PII: cifrado en transito (TLS 1.3) y en reposo (S3 SSE-S3 o SSE-KMS, PostgreSQL encryption at rest)
- **NFR-G1S1-S2**: SECURITY-05 — Input validation en todos los endpoints: max length en strings (titulo 200, institucion 200), formato fecha, enum validation, content_type allowlist
- **NFR-G1S1-S3**: SECURITY-06 — S3 bucket policy least-privilege: solo el IAM role de la app puede PutObject/GetObject. No public access.
- **NFR-G1S1-S4**: SECURITY-08 — RLS en todas las tablas nuevas (formacion_academica, experiencia_laboral, etc.). Empleado solo ve su propia hoja de vida (portal). Jefe TH ve todas del tenant.
- **NFR-G1S1-S5**: SECURITY-03 — No loguear PII (nombres, cedulas, contenido de archivos). Solo loguear IDs, acciones, timestamps.
- **NFR-G1S1-S6**: SECURITY-09 — URLs pre-firmadas con expiracion. No exponer S3 keys directamente al cliente.
- **NFR-G1S1-S7**: SECURITY-10 — boto3 pinned en requirements.txt, vulnerability scanning
- **NFR-G1S1-S8**: SECURITY-13 — Audit log para toda operacion CRUD en hoja de vida y expediente (quien modifico que, cuando)
- **NFR-G1S1-S9**: SECURITY-15 — Error handling: S3 connection failures retornan 503, no exponen detalles internos
- **NFR-G1S1-S10**: Upload validation: archivos escaneados por content_type header + magic bytes (no confiar solo en extension)

## Reliability

- **NFR-G1S1-R1**: Si S3 no esta disponible, operaciones de upload fallan gracefully con mensaje descriptivo (no crash)
- **NFR-G1S1-R2**: Metadata del documento se persiste en DB solo si el upload a S3 fue exitoso (transaccionalidad)
- **NFR-G1S1-R3**: Si la generacion de PDF falla, retornar error descriptivo sin afectar otros endpoints

## Observability

- **NFR-G1S1-O1**: Metricas: s3_upload_duration_ms, s3_upload_size_bytes, s3_presigned_url_generated, hoja_vida_pdf_generated, expediente_documentos_count
- **NFR-G1S1-O2**: Logs estructurados JSON con request_id, tenant_id, user_id para toda operacion
- **NFR-G1S1-O3**: Alertas: S3 upload failures > 5/min, PDF generation failures

## Scalability

- **NFR-G1S1-SC1**: S3 bucket soporta ilimitados objetos — no es bottleneck
- **NFR-G1S1-SC2**: Paginacion obligatoria en listados (default page_size=20, max=100)
- **NFR-G1S1-SC3**: Indice compuesto en (tenant_id, persona_id) para queries frecuentes

## Tech Stack (extension de Ciclo 1)

| Componente | Tecnologia | Version | Justificacion |
|---|---|---|---|
| S3 Client | boto3 | 1.34+ | SDK oficial AWS, async con aioboto3 |
| PDF | ReportLab | 4.0+ | Ya usado en Ciclo 1 para comprobantes |
| File Validation | python-magic | 0.4+ | Magic bytes validation para content_type |
| Image Processing | Pillow | 10.0+ | Redimensionar fotos si necesario |

Resto del stack identico a Ciclo 1: FastAPI, SQLAlchemy 2.0 async, PostgreSQL 17, pytest, Alembic.

## Security Baseline Compliance

| Rule | Status | Notes |
|---|---|---|
| SECURITY-01 | Compliant | S3 SSE + TLS 1.3 |
| SECURITY-02 | N/A | No network intermediaries nuevos |
| SECURITY-03 | Compliant | No PII en logs |
| SECURITY-04 | N/A | No HTML endpoints nuevos |
| SECURITY-05 | Compliant | Input validation en todos los endpoints |
| SECURITY-06 | Compliant | S3 bucket policy least-privilege |
| SECURITY-07 | N/A | No network config changes |
| SECURITY-08 | Compliant | RLS + auth en todos los endpoints |
| SECURITY-09 | Compliant | No stack traces, no S3 keys expuestos |
| SECURITY-10 | Compliant | boto3 pinned, vulnerability scanning |
| SECURITY-11 | Compliant | StorageService aislado, rate limiting en upload |
| SECURITY-12 | N/A | No auth changes |
| SECURITY-13 | Compliant | Audit log para CRUD, magic bytes validation |
| SECURITY-14 | Compliant | Alertas S3 failures, metricas |
| SECURITY-15 | Compliant | S3 failures fail closed, global error handler |
