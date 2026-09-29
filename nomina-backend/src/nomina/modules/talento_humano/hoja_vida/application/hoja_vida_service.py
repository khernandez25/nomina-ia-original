"""Hoja de Vida — application service."""
from __future__ import annotations

import asyncio
from typing import Optional
from uuid import UUID

from ..domain.entities import (
    CertificacionEmpleado,
    CompetenciaEmpleado,
    EstadoCumplimiento,
    ExperienciaLaboral,
    FormacionAcademica,
    HojaVidaCompleta,
    NivelEducativo,
    ResultadoCumplimiento,
    TarjetaProfesional,
    TipoExperiencia,
    calcular_meses_sin_solapamiento,
)
from ..infrastructure.repository import (
    CertificacionRepository,
    CompetenciaEmpleadoRepository,
    ExperienciaRepository,
    FormacionRepository,
    NivelEducativoRepository,
    TarjetaRepository,
)
from .....core.storage.domain.storage_service import StorageService


class HojaVidaService:
    ALLOWED_DOC_TYPES = ["application/pdf", "image/jpeg", "image/png"]
    ALLOWED_PHOTO_TYPES = ["image/jpeg", "image/png"]
    MAX_DOC_SIZE_MB = 10
    MAX_PHOTO_SIZE_MB = 5

    def __init__(
        self,
        formacion_repo: FormacionRepository,
        experiencia_repo: ExperienciaRepository,
        tarjeta_repo: TarjetaRepository,
        competencia_repo: CompetenciaEmpleadoRepository,
        certificacion_repo: CertificacionRepository,
        nivel_repo: NivelEducativoRepository,
        storage: StorageService,
        tenant_id: UUID,
    ):
        self._formacion = formacion_repo
        self._experiencia = experiencia_repo
        self._tarjeta = tarjeta_repo
        self._competencia = competencia_repo
        self._certificacion = certificacion_repo
        self._nivel = nivel_repo
        self._storage = storage
        self._tenant_id = tenant_id

    # ── Formacion ──────────────────────────────────────────────────

    async def registrar_formacion(
        self, persona_id: UUID, data: dict, adjunto: bytes | None = None, adjunto_ct: str | None = None,
    ) -> FormacionAcademica:
        nivel = await self._nivel.get(data["nivel_educativo_id"])
        if not nivel:
            raise ValueError("Nivel educativo no encontrado")

        adjunto_key = None
        if adjunto and adjunto_ct:
            self._storage.validate_file(adjunto, adjunto_ct, self.ALLOWED_DOC_TYPES, self.MAX_DOC_SIZE_MB)
            sf = await self._storage.upload("expedientes", str(self._tenant_id), "diploma", adjunto, adjunto_ct)
            adjunto_key = sf.key

        from uuid import uuid4
        entity = FormacionAcademica(
            id=uuid4(), tenant_id=self._tenant_id, persona_id=persona_id,
            adjunto_diploma_key=adjunto_key, **data,
        )
        return await self._formacion.save(entity)

    async def listar_formacion(self, persona_id: UUID) -> list[FormacionAcademica]:
        return await self._formacion.listar(persona_id)

    async def actualizar_formacion(self, formacion_id: UUID, data: dict) -> FormacionAcademica:
        existing = await self._formacion.get(formacion_id)
        if not existing:
            raise ValueError("Formación no encontrada")
        for k, v in data.items():
            if hasattr(existing, k):
                setattr(existing, k, v)
        existing.__post_init__()
        return await self._formacion.update(existing)

    async def eliminar_formacion(self, formacion_id: UUID) -> None:
        await self._formacion.delete(formacion_id)

    # ── Experiencia ────────────────────────────────────────────────

    async def registrar_experiencia(self, persona_id: UUID, data: dict) -> ExperienciaLaboral:
        from uuid import uuid4
        entity = ExperienciaLaboral(id=uuid4(), tenant_id=self._tenant_id, persona_id=persona_id, **data)
        return await self._experiencia.save(entity)

    async def listar_experiencia(self, persona_id: UUID) -> list[ExperienciaLaboral]:
        return await self._experiencia.listar(persona_id)

    async def calcular_meses_experiencia(
        self, persona_id: UUID, tipo: Optional[TipoExperiencia] = None,
    ) -> int:
        exps = await self._experiencia.listar(persona_id, tipo)
        return calcular_meses_sin_solapamiento(exps)

    # ── Tarjeta ────────────────────────────────────────────────────

    async def registrar_tarjeta(self, persona_id: UUID, data: dict) -> TarjetaProfesional:
        from uuid import uuid4
        entity = TarjetaProfesional(id=uuid4(), tenant_id=self._tenant_id, persona_id=persona_id, **data)
        return await self._tarjeta.save(entity)

    # ── Competencias ───────────────────────────────────────────────

    async def registrar_competencia(self, persona_id: UUID, data: dict) -> CompetenciaEmpleado:
        from uuid import uuid4
        entity = CompetenciaEmpleado(id=uuid4(), tenant_id=self._tenant_id, persona_id=persona_id, **data)
        return await self._competencia.save(entity)

    async def listar_competencias(self, persona_id: UUID) -> list[CompetenciaEmpleado]:
        return await self._competencia.listar(persona_id)

    # ── Certificaciones ────────────────────────────────────────────

    async def registrar_certificacion(
        self, persona_id: UUID, data: dict, adjunto: bytes | None = None, adjunto_ct: str | None = None,
    ) -> CertificacionEmpleado:
        adjunto_key = None
        if adjunto and adjunto_ct:
            self._storage.validate_file(adjunto, adjunto_ct, self.ALLOWED_DOC_TYPES, self.MAX_DOC_SIZE_MB)
            sf = await self._storage.upload("expedientes", str(self._tenant_id), "cert", adjunto, adjunto_ct)
            adjunto_key = sf.key

        from uuid import uuid4
        entity = CertificacionEmpleado(
            id=uuid4(), tenant_id=self._tenant_id, persona_id=persona_id,
            adjunto_key=adjunto_key, **data,
        )
        return await self._certificacion.save(entity)

    # ── Foto ───────────────────────────────────────────────────────

    async def subir_foto(self, persona_id: UUID, foto: bytes, content_type: str) -> str:
        self._storage.validate_file(foto, content_type, self.ALLOWED_PHOTO_TYPES, self.MAX_PHOTO_SIZE_MB)
        ext = "jpg" if content_type == "image/jpeg" else "png"
        key = f"{self._tenant_id}/fotos/{persona_id}.{ext}"
        await self._storage.upload_with_key(key, foto, content_type)
        # generate_presigned_url no produce una URL utilizable con
        # almacenamiento local (auditoría técnica §5.1) — la foto se sirve
        # directamente vía GET /hoja-vida/{persona_id}/foto.
        return f"/api/v1/hoja-vida/{persona_id}/foto"

    async def descargar_foto(self, persona_id: UUID) -> tuple[bytes | None, str]:
        for ext, content_type in (("jpg", "image/jpeg"), ("png", "image/png")):
            key = f"{self._tenant_id}/fotos/{persona_id}.{ext}"
            content = await self._storage.download(key)
            if content is not None:
                return content, content_type
        return None, "application/octet-stream"

    # ── Hoja de Vida Completa ──────────────────────────────────────

    async def obtener_hoja_vida_completa(
        self, persona_id: UUID, nombres: str, apellidos: str, cedula: str,
    ) -> HojaVidaCompleta:
        (formacion, experiencia, tarjeta, competencias, certificaciones) = await asyncio.gather(
            self._formacion.listar(persona_id),
            self._experiencia.listar(persona_id),
            self._tarjeta.obtener(persona_id),
            self._competencia.listar(persona_id),
            self._certificacion.listar(persona_id),
        )

        # Foto URL — solo si el archivo realmente existe en storage; la foto
        # se sirve vía GET /hoja-vida/{persona_id}/foto (ver descargar_foto).
        foto_url = None
        try:
            for ext in ("jpg", "png"):
                key = f"{self._tenant_id}/fotos/{persona_id}.{ext}"
                if await self._storage.exists(key):
                    foto_url = f"/api/v1/hoja-vida/{persona_id}/foto"
                    break
        except Exception:
            foto_url = None

        # Calcular totales
        all_exp = experiencia
        total = calcular_meses_sin_solapamiento(all_exp)
        total_pub = calcular_meses_sin_solapamiento([e for e in all_exp if e.tipo == TipoExperiencia.PUBLICA])
        total_priv = calcular_meses_sin_solapamiento([e for e in all_exp if e.tipo == TipoExperiencia.PRIVADA])

        # Nivel maximo
        completadas = [f for f in formacion if not f.en_curso]
        nivel_max = None
        if completadas:
            niveles = await self._nivel.listar(self._tenant_id)
            nivel_map = {n.id: n for n in niveles}
            max_orden = -1
            for f in completadas:
                n = nivel_map.get(f.nivel_educativo_id)
                if n and n.orden > max_orden:
                    max_orden = n.orden
                    nivel_max = n

        return HojaVidaCompleta(
            persona_id=persona_id, nombres=nombres, apellidos=apellidos, cedula=cedula,
            foto_url=foto_url, formacion=formacion, experiencia=experiencia,
            tarjeta_profesional=tarjeta, competencias=competencias,
            certificaciones=certificaciones, total_meses_experiencia=total,
            total_meses_experiencia_publica=total_pub,
            total_meses_experiencia_privada=total_priv,
            nivel_educativo_maximo=nivel_max,
        )

    # ── Validacion de Cumplimiento ─────────────────────────────────

    async def validar_cumplimiento_cargo(
        self, persona_id: UUID, cargo_id: UUID,
        manual_repo=None,
    ) -> ResultadoCumplimiento:
        from nomina.modules.evaluacion.manuales.infrastructure.repository import ManualRepository

        if manual_repo is None:
            return ResultadoCumplimiento(estado=EstadoCumplimiento.REQUISITOS_NO_DEFINIDOS)

        manual = await manual_repo.obtener_vigente(cargo_id)
        if not manual or not manual.requisito:
            return ResultadoCumplimiento(estado=EstadoCumplimiento.REQUISITOS_NO_DEFINIDOS)

        hv = await self.obtener_hoja_vida_completa(persona_id, "", "", "")
        req = manual.requisito
        brechas = []

        # Comparar educación
        nivel_req_id = req.nivel_educativo_minimo_id
        nivel_req = await self._nivel.get(nivel_req_id)
        nivel_req_orden = nivel_req.orden if nivel_req else 0
        nivel_actual_orden = hv.nivel_educativo_maximo.orden if hv.nivel_educativo_maximo else 0
        cumple_edu = nivel_actual_orden >= nivel_req_orden
        if not cumple_edu:
            brechas.append(BrechaCumplimiento(
                tipo="educacion",
                requerido=nivel_req.nombre if nivel_req else "N/A",
                actual=hv.nivel_educativo_maximo.nombre if hv.nivel_educativo_maximo else "Sin formación",
                detalle=f"Nivel requerido: orden {nivel_req_orden}, actual: {nivel_actual_orden}",
            ))

        # Comparar experiencia
        if req.tipo_experiencia.value == "publica":
            meses_actual = hv.total_meses_experiencia_publica
        elif req.tipo_experiencia.value == "privada":
            meses_actual = hv.total_meses_experiencia_privada
        else:
            meses_actual = hv.total_meses_experiencia
        cumple_exp = meses_actual >= req.experiencia_minima_meses
        if not cumple_exp:
            brechas.append(BrechaCumplimiento(
                tipo="experiencia",
                requerido=f"{req.experiencia_minima_meses} meses ({req.tipo_experiencia.value})",
                actual=f"{meses_actual} meses",
                detalle=f"Faltan {req.experiencia_minima_meses - meses_actual} meses",
            ))

        if cumple_edu and cumple_exp:
            estado = EstadoCumplimiento.CUMPLE
        elif cumple_edu or cumple_exp:
            estado = EstadoCumplimiento.PARCIAL
        else:
            estado = EstadoCumplimiento.NO_CUMPLE

        return ResultadoCumplimiento(estado=estado, brechas=brechas)
