# Infrastructure Design — Unit-G1S1: Hoja de Vida + Expediente + Storage

> **NOTA (post-auditoría técnica)**: el bucket S3 descrito abajo nunca se
> aprovisionó — el storage real es filesystem local (`STORAGE_ROOT_PATH`),
> con volumen persistente declarado en `docker-compose.yml`. Ver auditoría
> técnica §5.

## S3 Bucket Configuration (diseño original, no implementado)

### Bucket Setup
```
Bucket name: nomina-{environment}-storage  (ej: nomina-prod-storage)

Prefixes:
  /{tenant_id}/fotos/          — Fotos de empleados
  /{tenant_id}/expedientes/    — Documentos del expediente digital
  /{tenant_id}/evidencias/     — Evidencias de evaluacion (Unit-G1S4)
  /{tenant_id}/constancias/    — Constancias de dotacion (Unit-G1S3)
  /{tenant_id}/logos/          — Logos de entidades (Unit-G2S1)

Encryption: SSE-S3 (AES-256)
Versioning: Disabled (no se requiere versionamiento de archivos)
Public access: Blocked (Block all public access = true)
Lifecycle: Objects > 7 years -> Glacier (compliance)
CORS: Disabled (acceso solo via backend, no direct browser upload)
```

### Bucket Policy
```json
{
    "Version": "2012-10-17",
    "Statement": [
        {
            "Sid": "AllowAppRoleOnly",
            "Effect": "Allow",
            "Principal": {"AWS": "arn:aws:iam::ACCOUNT:role/nomina-app-role"},
            "Action": ["s3:PutObject", "s3:GetObject", "s3:DeleteObject"],
            "Resource": "arn:aws:s3:::nomina-{env}-storage/*"
        },
        {
            "Sid": "DenyPublicAccess",
            "Effect": "Deny",
            "Principal": "*",
            "Action": "s3:*",
            "Resource": "arn:aws:s3:::nomina-{env}-storage/*",
            "Condition": {"Bool": {"aws:SecureTransport": "false"}}
        }
    ]
}
```

## Database Migration: 0014_g1s1_hoja_vida_expediente

### New Tables

```sql
-- Catalogo de niveles educativos (configurable por tenant)
CREATE TABLE nivel_educativo (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES empresa(id),
    nombre VARCHAR(100) NOT NULL,
    orden INTEGER NOT NULL,
    activo BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(tenant_id, nombre),
    UNIQUE(tenant_id, orden)
);

-- Formacion academica
CREATE TABLE formacion_academica (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES empresa(id),
    persona_id UUID NOT NULL REFERENCES empleado_persona(id),
    titulo VARCHAR(200) NOT NULL,
    institucion VARCHAR(200) NOT NULL,
    fecha_grado DATE,
    nivel_educativo_id UUID NOT NULL REFERENCES nivel_educativo(id),
    snies VARCHAR(20),
    modalidad VARCHAR(20) CHECK (modalidad IN ('presencial', 'virtual', 'distancia')),
    duracion_semestres INTEGER,
    pais VARCHAR(100) DEFAULT 'Colombia',
    adjunto_diploma_key VARCHAR(500),
    en_curso BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Experiencia laboral
CREATE TABLE experiencia_laboral (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES empresa(id),
    persona_id UUID NOT NULL REFERENCES empleado_persona(id),
    cargo VARCHAR(200) NOT NULL,
    entidad VARCHAR(200) NOT NULL,
    funciones TEXT,
    fecha_desde DATE NOT NULL,
    fecha_hasta DATE,
    tipo VARCHAR(20) NOT NULL CHECK (tipo IN ('publica', 'privada', 'independiente')),
    es_actual BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (fecha_hasta IS NULL OR fecha_hasta > fecha_desde)
);

-- Tarjeta profesional
CREATE TABLE tarjeta_profesional (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES empresa(id),
    persona_id UUID NOT NULL REFERENCES empleado_persona(id),
    numero VARCHAR(50) NOT NULL,
    entidad_expedidora VARCHAR(200) NOT NULL,
    fecha_expedicion DATE NOT NULL,
    vigencia_hasta DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(tenant_id, numero)
);

-- Competencias del empleado
CREATE TABLE competencia_empleado (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES empresa(id),
    persona_id UUID NOT NULL REFERENCES empleado_persona(id),
    competencia_id UUID NOT NULL,  -- FK a competencia (Unit-G1S4, no constraint yet)
    nivel_dominio VARCHAR(20) NOT NULL CHECK (nivel_dominio IN ('basico', 'intermedio', 'avanzado', 'experto')),
    certificacion_asociada_id UUID,  -- FK a certificacion_empleado
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(tenant_id, persona_id, competencia_id)
);

-- Certificaciones del empleado
CREATE TABLE certificacion_empleado (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES empresa(id),
    persona_id UUID NOT NULL REFERENCES empleado_persona(id),
    nombre VARCHAR(200) NOT NULL,
    entidad_certificadora VARCHAR(200) NOT NULL,
    fecha_obtencion DATE NOT NULL,
    vigencia_hasta DATE,
    adjunto_key VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Expediente digital
CREATE TABLE expediente_digital (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES empresa(id),
    vinculacion_id UUID NOT NULL REFERENCES vinculacion(id),
    tipo_documento VARCHAR(30) NOT NULL CHECK (tipo_documento IN (
        'acta_posesion', 'resolucion', 'certificacion', 'soporte_formacion',
        'evaluacion', 'acto_administrativo', 'otro'
    )),
    nombre VARCHAR(200) NOT NULL,
    descripcion TEXT,
    fecha_documento DATE NOT NULL,
    s3_key VARCHAR(500) NOT NULL,
    content_type VARCHAR(100) NOT NULL,
    tamano_bytes INTEGER NOT NULL,
    usuario_upload_id UUID NOT NULL,
    deleted_at TIMESTAMPTZ,  -- soft delete
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Vinculacion polimorfic documento-entidad
CREATE TABLE vinculacion_documento (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tenant_id UUID NOT NULL REFERENCES empresa(id),
    documento_id UUID NOT NULL REFERENCES expediente_digital(id),
    entidad_tipo VARCHAR(50) NOT NULL,
    entidad_id UUID NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE(documento_id, entidad_tipo, entidad_id)
);
```

### Indexes

```sql
-- Hoja de vida queries
CREATE INDEX idx_formacion_persona ON formacion_academica(tenant_id, persona_id);
CREATE INDEX idx_experiencia_persona ON experiencia_laboral(tenant_id, persona_id);
CREATE INDEX idx_tarjeta_persona ON tarjeta_profesional(tenant_id, persona_id);
CREATE INDEX idx_competencia_persona ON competencia_empleado(tenant_id, persona_id);
CREATE INDEX idx_certificacion_persona ON certificacion_empleado(tenant_id, persona_id);

-- Expediente queries
CREATE INDEX idx_expediente_vinculacion ON expediente_digital(tenant_id, vinculacion_id) WHERE deleted_at IS NULL;
CREATE INDEX idx_expediente_tipo ON expediente_digital(tenant_id, tipo_documento) WHERE deleted_at IS NULL;
CREATE INDEX idx_expediente_fecha ON expediente_digital(tenant_id, fecha_documento DESC) WHERE deleted_at IS NULL;
CREATE INDEX idx_expediente_busqueda ON expediente_digital USING gin(to_tsvector('spanish', nombre || ' ' || COALESCE(descripcion, ''))) WHERE deleted_at IS NULL;

-- Vinculacion documento
CREATE INDEX idx_vinc_doc_documento ON vinculacion_documento(documento_id);
CREATE INDEX idx_vinc_doc_entidad ON vinculacion_documento(entidad_tipo, entidad_id);
```

### RLS Policies

```sql
-- Apply RLS to all new tables
ALTER TABLE nivel_educativo ENABLE ROW LEVEL SECURITY;
ALTER TABLE formacion_academica ENABLE ROW LEVEL SECURITY;
ALTER TABLE experiencia_laboral ENABLE ROW LEVEL SECURITY;
ALTER TABLE tarjeta_profesional ENABLE ROW LEVEL SECURITY;
ALTER TABLE competencia_empleado ENABLE ROW LEVEL SECURITY;
ALTER TABLE certificacion_empleado ENABLE ROW LEVEL SECURITY;
ALTER TABLE expediente_digital ENABLE ROW LEVEL SECURITY;
ALTER TABLE vinculacion_documento ENABLE ROW LEVEL SECURITY;

-- Standard RLS policy (same pattern as Ciclo 1)
-- For each table:
CREATE POLICY tenant_isolation ON {table}
    USING (tenant_id = current_setting('app.current_tenant_id')::uuid);
```

### Seed Data

```sql
-- Pre-cargar niveles educativos estandar para cada tenant
-- (ejecutar via script post-migration o trigger on INSERT empresa)
INSERT INTO nivel_educativo (tenant_id, nombre, orden) VALUES
    ({tenant_id}, 'Bachiller', 1),
    ({tenant_id}, 'Tecnico', 2),
    ({tenant_id}, 'Tecnologo', 3),
    ({tenant_id}, 'Profesional', 4),
    ({tenant_id}, 'Especializacion', 5),
    ({tenant_id}, 'Maestria', 6),
    ({tenant_id}, 'Doctorado', 7);
```

## API Endpoints

### Hoja de Vida
```
POST   /api/v1/hoja-vida/{persona_id}/formacion
GET    /api/v1/hoja-vida/{persona_id}/formacion
PUT    /api/v1/hoja-vida/{persona_id}/formacion/{id}
DELETE /api/v1/hoja-vida/{persona_id}/formacion/{id}

POST   /api/v1/hoja-vida/{persona_id}/experiencia
GET    /api/v1/hoja-vida/{persona_id}/experiencia
PUT    /api/v1/hoja-vida/{persona_id}/experiencia/{id}
DELETE /api/v1/hoja-vida/{persona_id}/experiencia/{id}

POST   /api/v1/hoja-vida/{persona_id}/tarjeta-profesional
GET    /api/v1/hoja-vida/{persona_id}/tarjeta-profesional
PUT    /api/v1/hoja-vida/{persona_id}/tarjeta-profesional/{id}

POST   /api/v1/hoja-vida/{persona_id}/competencias
GET    /api/v1/hoja-vida/{persona_id}/competencias
PUT    /api/v1/hoja-vida/{persona_id}/competencias/{id}

POST   /api/v1/hoja-vida/{persona_id}/certificaciones
GET    /api/v1/hoja-vida/{persona_id}/certificaciones

POST   /api/v1/hoja-vida/{persona_id}/foto
GET    /api/v1/hoja-vida/{persona_id}/completa
GET    /api/v1/hoja-vida/{persona_id}/pdf
GET    /api/v1/hoja-vida/{persona_id}/cumplimiento/{cargo_id}
```

### Expediente Digital
```
POST   /api/v1/expediente/{vinculacion_id}/documentos
GET    /api/v1/expediente/{vinculacion_id}/documentos
GET    /api/v1/expediente/documentos/{id}
GET    /api/v1/expediente/documentos/{id}/descargar
DELETE /api/v1/expediente/documentos/{id}
GET    /api/v1/expediente/buscar

POST   /api/v1/expediente/documentos/{id}/vincular
GET    /api/v1/expediente/documentos/{id}/vinculaciones
```

### Niveles Educativos (catalogo)
```
GET    /api/v1/niveles-educativos
POST   /api/v1/niveles-educativos
PUT    /api/v1/niveles-educativos/{id}
```

## Dependencies (pip)

```
# New for Unit-G1S1
aioboto3>=13.0
python-magic>=0.4.27
Pillow>=10.0
# ReportLab already in requirements (Ciclo 1)
```

## Environment Variables (new)

```
S3_BUCKET_NAME=nomina-{env}-storage
S3_REGION=us-east-1
S3_PRESIGNED_URL_EXPIRATION=3600
AWS_ACCESS_KEY_ID=  # or use IAM role (preferred)
AWS_SECRET_ACCESS_KEY=  # or use IAM role (preferred)
```
