# Build Instructions — Ciclo 2: Gestión Humana

## Prerequisites
- **Python**: 3.10+
- **PostgreSQL**: 17+ con extensiones btree_gist
- **Storage**: filesystem local — directorio en `STORAGE_ROOT_PATH` con permisos de escritura (no requiere S3/MinIO; ver auditoría técnica §5)
- **Redis**: 7+ (rate limiting, sessions)

## Environment Variables
```bash
# Database
DATABASE_URL=postgresql+asyncpg://user:pass@localhost:5432/nomina

# Local filesystem storage (implementación actual — no S3/MinIO)
STORAGE_ROOT_PATH=./storage

# Existing (Cycle 1)
JWT_SECRET_KEY=...
REDIS_URL=redis://localhost:6379/0
```

## Build Steps

### 1. Install Dependencies
```bash
cd nomina-backend
pip install -e ".[dev]"
```

### 2. Run Migrations
```bash
# Apply all migrations (Cycle 1: 0001-0022, Cycle 2: 0023-0031)
alembic upgrade head
```

### 3. Verify Build
```bash
python -c "from nomina.main import create_app; print('OK')"
```

### 4. Run Unit Tests (Cycle 2)
```bash
pytest tests/unit/test_talento_humano/ tests/unit/test_evaluacion/ tests/unit/test_estructura/ tests/unit/test_integraciones/ -v
```

### 5. Run All Tests (Cycle 1 + Cycle 2)
```bash
pytest tests/ -v --tb=short
```

## New Dependencies (Cycle 2)
- `python-magic>=0.4.27` — File content-type validation (magic bytes)
- `Pillow>=10.0` — Image processing (photo resize)

## New Modules
```
src/nomina/
├── core/storage/              # C-STORAGE (filesystem local, transversal)
├── modules/
│   ├── talento_humano/        # BC3
│   │   ├── hoja_vida/         # G1S1
│   │   ├── expediente/        # G1S1
│   │   ├── situaciones/       # G1S2
│   │   ├── seleccion/         # G1S3
│   │   └── dotacion/          # G1S3
│   ├── evaluacion/            # BC4
│   │   ├── competencias/      # G1S4
│   │   ├── desempeno/         # G1S4
│   │   └── manuales/          # G1S5
│   ├── estructura/            # BC5
│   │   ├── calendario/        # G2S1
│   │   ├── sedes/             # G2S1
│   │   ├── entidad/           # G2S1
│   │   ├── organigrama/       # G2S2
│   │   └── planta_cargos/     # G2S3
│   └── integraciones/         # BC6
│       ├── exportadores/      # G3S1
│       ├── workflow/          # G3S1
│       ├── notificaciones/    # G3S1
│       └── reportes/          # G3S2
```

## Migrations (Cycle 2)
| Migration | Tables | Description |
|-----------|--------|-------------|
| 0023 | 8 | Hoja de Vida + Expediente Digital |
| 0024 | 1 | Situaciones Administrativas |
| 0025 | 10 | Selección + Dotación |
| 0026 | 7 | Evaluación + Competencias |
| 0027 | 5 | Manuales de Funciones |
| 0028 | 4 | Calendario + Sedes + Entidad |
| 0029 | 1 | Organigrama (Dependencias) |
| 0030 | 3 | Planta de Cargos |
| 0031 | 3 | Workflow + Notificaciones |
| **Total** | **42** | All with RLS policies |
