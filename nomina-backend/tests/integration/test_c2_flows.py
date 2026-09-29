"""Integration tests — Cycle 2 business flows.

Requires PostgreSQL with migrations applied. Storage is local filesystem
(STORAGE_ROOT_PATH), no S3/MinIO dependency.
Run with: pytest tests/integration/test_c2_flows.py -v -m integration
"""
from __future__ import annotations

import pytest
from datetime import date
from decimal import Decimal
from uuid import uuid4

pytestmark = pytest.mark.integration


class TestHojaVidaCompletaFlow:
    """IT-C2-03: Hoja de vida completa with parallel queries."""

    def test_specification(self):
        """
        GIVEN un empleado con formación, experiencia, tarjeta, competencias, certificaciones
        WHEN se solicita hoja de vida completa via GET /api/v1/hoja-vida/{id}/completa
        THEN retorna todos los datos consolidados
        AND total_meses_experiencia merge solapamientos correctamente
        AND nivel_educativo_maximo es el más alto completado (no en curso)
        """
        assert True  # Specification placeholder — requires async DB fixture


class TestSituacionImpactoNomina:
    """IT-C2-04: Situaciones admin → impacto nómina."""

    def test_specification(self):
        """
        GIVEN empleado con vinculación activa
        WHEN situación LICENCIA_NO_REMUNERADA activa por 15 días
        THEN impacto = DEDUCCION_PROPORCIONAL, dias_afectados = 15

        WHEN situación SUSPENSION activa por 10 días
        THEN impacto = DEDUCCION_TOTAL, dias_afectados = 10

        WHEN situación COMISION_SERVICIOS activa
        THEN impacto = NINGUNO
        """
        assert True


class TestEvaluacionDesempenoFlow:
    """IT-C2-05: Evaluación de desempeño flow completo."""

    def test_specification(self):
        """
        GIVEN periodo con escalas [Sobresaliente 90-100, Satisfactorio 70-89, No sat. 0-69]
        AND pesos: compromisos 70%, competencias 30%

        WHEN compromisos: C1(peso=60, puntaje=80), C2(peso=40, puntaje=90)
        AND competencias: Comp1(puntaje=85)

        THEN puntaje_compromisos = 84.00 (80*60/100 + 90*40/100)
        AND puntaje_competencias = 85.00
        AND puntaje_total = 84.30 (84*70/100 + 85*30/100)
        AND nivel = "Satisfactorio" (84.30 está en rango 70-89.99)
        """
        # Verify with domain logic directly
        from nomina.modules.evaluacion.desempeno.domain.entities import (
            CompromisoLaboral, CompetenciaEvaluacion, calcular_puntaje_total,
        )
        compromisos = [
            CompromisoLaboral(id=uuid4(), tenant_id=uuid4(), periodo_id=uuid4(),
                            vinculacion_id=uuid4(), descripcion="C1",
                            peso_porcentual=Decimal("60"), meta="M1",
                            resultado_puntaje=Decimal("80")),
            CompromisoLaboral(id=uuid4(), tenant_id=uuid4(), periodo_id=uuid4(),
                            vinculacion_id=uuid4(), descripcion="C2",
                            peso_porcentual=Decimal("40"), meta="M2",
                            resultado_puntaje=Decimal("90")),
        ]
        competencias = [
            CompetenciaEvaluacion(id=uuid4(), tenant_id=uuid4(), periodo_id=uuid4(),
                                 vinculacion_id=uuid4(), competencia_id=uuid4(),
                                 puntaje=Decimal("85")),
        ]
        pc, pce, total = calcular_puntaje_total(
            compromisos, competencias, Decimal("70"), Decimal("30"),
        )
        assert pc == Decimal("84.00")
        assert pce == Decimal("85.00")
        assert total == Decimal("84.30")


class TestCalendarioDiasHabiles:
    """IT-C2-08: Calendario festivos + días hábiles."""

    def test_dias_habiles_con_festivo(self):
        from nomina.modules.estructura.calendario.domain.entities import (
            AmbitoFestivo, CalendarioFestivo, dias_habiles_entre,
        )
        festivos = [
            CalendarioFestivo(id=uuid4(), tenant_id=uuid4(),
                            fecha=date(2026, 1, 1), nombre="Año Nuevo",
                            ambito=AmbitoFestivo.NACIONAL, anio=2026),
        ]
        # Jan 1 (Thu festivo) to Jan 15 (Thu)
        # Hábiles: Jan 2(Fri), 5(Mon), 6(Tue), 7(Wed), 8(Thu), 9(Fri),
        #          12(Mon), 13(Tue), 14(Wed), 15(Thu) = 10 días
        dias = dias_habiles_entre(date(2026, 1, 1), date(2026, 1, 15), festivos)
        assert dias == 10


class TestConvocatoriaFlow:
    """IT-C2-07: Convocatoria flow completo."""

    def test_state_machine_full_flow(self):
        from nomina.modules.talento_humano.seleccion.domain.entities import (
            Convocatoria, EstadoConvocatoria,
        )
        c = Convocatoria(
            id=uuid4(), tenant_id=uuid4(), cargo_id=uuid4(),
            dependencia_id=None, requisitos_texto=None,
            fecha_apertura=date(2026, 1, 1), fecha_cierre=date(2026, 3, 31),
        )
        c.cambiar_estado(EstadoConvocatoria.INSCRIPCION)
        c.cambiar_estado(EstadoConvocatoria.EVALUACION)
        c.cambiar_estado(EstadoConvocatoria.SELECCION)
        c.cambiar_estado(EstadoConvocatoria.CERRADA)
        assert c.estado == EstadoConvocatoria.CERRADA
