"""Tests — Expediente Digital domain entities."""
from __future__ import annotations

from datetime import date
from uuid import uuid4

import pytest

from nomina.modules.talento_humano.expediente.domain.entities import (
    DocumentoExpediente,
    TipoDocumento,
)


class TestDocumentoExpediente:
    def _make(self, **kwargs):
        defaults = dict(
            id=uuid4(), tenant_id=uuid4(), vinculacion_id=uuid4(),
            tipo_documento=TipoDocumento.CERTIFICACION, nombre="test.pdf",
            fecha_documento=date(2026, 1, 15), s3_key="t/expedientes/v/doc.pdf",
            content_type="application/pdf", tamano_bytes=1024,
            usuario_upload_id=uuid4(),
        )
        defaults.update(kwargs)
        return DocumentoExpediente(**defaults)

    def test_crear_documento_valido(self):
        doc = self._make()
        assert doc.nombre == "test.pdf"
        assert doc.deleted_at is None

    def test_tipo_otro_sin_descripcion_error(self):
        with pytest.raises(ValueError, match="Descripción obligatoria"):
            self._make(tipo_documento=TipoDocumento.OTRO, descripcion=None)

    def test_tipo_otro_con_descripcion_ok(self):
        doc = self._make(tipo_documento=TipoDocumento.OTRO, descripcion="Soporte especial")
        assert doc.descripcion == "Soporte especial"

    def test_content_type_invalido(self):
        with pytest.raises(ValueError, match="no permitido"):
            self._make(content_type="application/zip")

    def test_tamano_excede_limite(self):
        with pytest.raises(ValueError, match="10MB"):
            self._make(tamano_bytes=11 * 1024 * 1024)

    def test_content_types_permitidos(self):
        for ct in ["application/pdf", "image/jpeg", "image/png"]:
            doc = self._make(content_type=ct)
            assert doc.content_type == ct


class TestStorageValidation:
    def test_validate_file_tipo_no_permitido(self):
        from nomina.core.storage.infrastructure.local_storage import LocalStorageService, FileValidationError
        svc = LocalStorageService()
        with pytest.raises(FileValidationError, match="no permitido"):
            svc.validate_file(b"data", "application/zip", ["application/pdf"], 10)

    def test_validate_file_tamano_excede(self):
        from nomina.core.storage.infrastructure.local_storage import LocalStorageService, FileValidationError
        svc = LocalStorageService()
        big_content = b"x" * (11 * 1024 * 1024)
        with pytest.raises(FileValidationError, match="tamaño máximo"):
            svc.validate_file(big_content, "application/pdf", ["application/pdf"], 10)

    def test_validate_file_ok(self):
        from nomina.core.storage.infrastructure.local_storage import LocalStorageService
        svc = LocalStorageService()
        svc.validate_file(b"%PDF-test", "application/pdf", ["application/pdf"], 10)

    def test_validate_file_magic_bytes_mismatch(self):
        from nomina.core.storage.infrastructure.local_storage import LocalStorageService, FileValidationError
        svc = LocalStorageService()
        with pytest.raises(FileValidationError, match="no coincide"):
            svc.validate_file(b"NOT_A_PDF", "application/pdf", ["application/pdf"], 10)
