# NFR Design — Unit-G1S1: Hoja de Vida + Expediente + Storage

> **NOTA (post-auditoría técnica)**: las menciones a S3/MinIO reflejan el
> diseño original. El storage real es filesystem local (`LocalStorageService`,
> `STORAGE_ROOT_PATH`) — ver auditoría técnica §5.

## NFR Pattern: S3 Storage Integration (diseño original)

### StorageService Design
```python
# Singleton service, injected via FastAPI dependency

class S3StorageService:
    """Transversal S3 storage with tenant isolation."""

    def __init__(self, bucket: str, s3_client):
        self._bucket = bucket
        self._s3 = s3_client  # aioboto3 client

    async def upload(self, prefix, tenant_id, filename, content, content_type, max_size_mb=10):
        # 1. Validate content_type via magic bytes (python-magic)
        # 2. Validate size
        # 3. Generate key: {tenant_id}/{prefix}/{uuid}.{ext}
        # 4. PutObject with SSE-S3 encryption
        # 5. Return StorageFile(key, content_type, size)

    async def generate_presigned_url(self, key, expiration=3600):
        # GeneratePresignedUrl with expiration
        # Only callable if RLS validated tenant access

    async def delete(self, key):
        # DeleteObject — called on soft-delete cleanup
```

### Tenant Isolation in S3
- Object keys always prefixed: `{tenant_id}/...`
- StorageService always receives tenant_id from TenantContext.current()
- No cross-tenant access possible (key construction enforces isolation)
- Bucket policy restricts to application IAM role only

### Upload Flow with Transactionality
```
1. Validate file (type + size) — fail fast
2. Upload to S3 — if fails, raise 503
3. BEGIN DB transaction
4. Insert metadata (DocumentoExpediente) with s3_key
5. COMMIT
6. If DB commit fails: delete S3 object (compensating action)
```

## NFR Pattern: PII Protection

### Data Classification
| Field | PII Level | Protection |
|---|---|---|
| persona.nombre, cedula | High | RLS, no logging, encrypted at rest |
| formacion.titulo, institucion | Medium | RLS, no logging of values |
| experiencia.cargo, entidad | Medium | RLS |
| foto, diplomas (S3) | High | SSE-S3, presigned URLs only |
| expediente docs (S3) | High | SSE-S3, presigned URLs only |

### Access Control Matrix
| Role | Hoja Vida | Expediente | Storage |
|---|---|---|---|
| Jefe TH (P8) | CRUD all | CRUD all | Upload/Download |
| Empleado (P6) | Read own | Read own | Download own |
| Auditora (P4) | Read all | Read all | Download all |
| Admin (P3) | No access | No access | No access |
| Auxiliar (P2) | No access | No access | No access |

## NFR Pattern: Performance — Parallel Queries

### HojaVidaCompleta Loading
```python
async def obtener_hoja_vida_completa(persona_id):
    # Execute all queries in parallel using asyncio.gather
    persona, formacion, experiencia, tarjeta, competencias, certificaciones = await asyncio.gather(
        persona_repo.get(persona_id),
        formacion_repo.listar(persona_id),
        experiencia_repo.listar(persona_id),
        tarjeta_repo.obtener(persona_id),
        competencia_repo.listar(persona_id),
        certificacion_repo.listar(persona_id),
    )
    # Calculate totals in-memory (< 20ms)
    # This achieves < 100ms P95 by parallelizing 6 queries
```

## NFR Pattern: File Upload Validation

### Magic Bytes Validation
```python
import magic

ALLOWED_CONTENT_TYPES = {
    'application/pdf': [b'%PDF'],
    'image/jpeg': [b'\xff\xd8\xff'],
    'image/png': [b'\x89PNG'],
}

def validate_file_content(content: bytes, declared_type: str):
    detected = magic.from_buffer(content, mime=True)
    if detected != declared_type:
        raise ValidationError(f"Content mismatch: declared {declared_type}, detected {detected}")
```

## NFR Pattern: Pagination

### Standard Pagination for Lists
```python
class PaginatedResult(Generic[T]):
    items: list[T]
    total: int
    page: int
    page_size: int
    total_pages: int  # calculated

# Default page_size=20, max=100
# Applied to: formacion, experiencia, competencias, certificaciones, documentos
```

## NFR Pattern: PDF Generation

### ReportLab Template
```python
# Reuse patterns from Ciclo 1 (comprobante PDF)
# Template structure:
# 1. Header with logo (from EntidadService) + title + date
# 2. Sections with tables (SimpleDocTemplate + Table)
# 3. Footer with totals
# 4. Multi-page support via flowables
# 5. Generation in background if needed (> 2s)
```

## NFR Pattern: Rate Limiting on Upload

### Upload Endpoint Protection
- Rate limit: 10 uploads per minute per user
- Rate limit: 100 uploads per minute per tenant
- Implemented via Redis counter (same as Ciclo 1 pattern)
- 429 Too Many Requests if exceeded

## NFR Pattern: Observability

### Structured Logging
```json
{
    "timestamp": "2026-05-04T...",
    "level": "INFO",
    "request_id": "uuid",
    "tenant_id": "uuid",
    "user_id": "uuid",
    "action": "upload_documento",
    "entity": "expediente_digital",
    "entity_id": "uuid",
    "s3_key": "tenant/expedientes/...",
    "size_bytes": 524288,
    "duration_ms": 1234
}
```
Note: Never log file content, persona names, cedula numbers.

### Metrics (Prometheus)
- `nomina_s3_upload_total{prefix, status}`
- `nomina_s3_upload_duration_seconds{prefix}`
- `nomina_s3_upload_size_bytes{prefix}`
- `nomina_hoja_vida_pdf_total{status}`
- `nomina_expediente_docs_total{tipo}`
