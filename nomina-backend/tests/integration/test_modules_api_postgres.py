"""Integration test end-to-end contra Postgres real para los routers de M01, M17,
M13, M07, M08, M09, M22 y M12.

Requiere:
- Postgres con la DB ``nomina`` y migraciones aplicadas (``alembic upgrade head``)
- Variable de entorno ``DATABASE_URL`` (default: postgres local)

Cubre además aislamiento RLS por tenant (set local app.tenant_id en cada request).
"""
from __future__ import annotations

import os
from datetime import date, timedelta
from decimal import Decimal
from uuid import uuid4

import pytest

try:
    from httpx import ASGITransport, AsyncClient
except ImportError:  # pragma: no cover
    pytest.skip("httpx no instalado", allow_module_level=True)

from sqlalchemy import text
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from nomina.main import create_app

DEFAULT_URL = "postgresql+asyncpg://nomina:nomina@localhost:5432/nomina"
DATABASE_URL = os.environ.get("DATABASE_URL", DEFAULT_URL)

pytestmark = pytest.mark.integration

TENANT_A = uuid4()
TENANT_B = uuid4()


@pytest.fixture
async def session_factory():
    eng = create_async_engine(DATABASE_URL, future=True)
    try:
        yield async_sessionmaker(eng, expire_on_commit=False)
    finally:
        await eng.dispose()


@pytest.fixture
async def client_factory(session_factory):
    """Devuelve un async function que arma un cliente con un tenant_id dado."""

    def _make(tenant_id):
        async def _on_session(s):
            await s.execute(text(f"SET LOCAL app.tenant_id = '{tenant_id}'"))
            yield s

        app = create_app(session_factory, on_session=_on_session)
        transport = ASGITransport(app=app)
        return AsyncClient(
            transport=transport,
            base_url="http://test",
            headers={"X-Tenant-Id": str(tenant_id)},
        )

    return _make


# ---------------------- M17 Periodo ----------------------


async def test_periodo_crud_y_transiciones(client_factory):
    async with client_factory(TENANT_A) as c:
        body = {
            "tipo_nomina_id": str(uuid4()),
            "tipo": "MENSUAL",
            "fecha_inicio": "2026-04-01",
            "fecha_fin": "2026-04-30",
        }
        r = await c.post("/api/v1/periodos", json=body)
        assert r.status_code == 201, r.text
        pid = r.json()["id"]
        assert r.json()["estado"] == "ABIERTO"

        r = await c.post(f"/api/v1/periodos/{pid}/marcar-pre-nomina")
        assert r.status_code == 200 and r.json()["estado"] == "PRE_NOMINA"

        r = await c.post(f"/api/v1/periodos/{pid}/aprobar")
        assert r.status_code == 200 and r.json()["estado"] == "APROBADO"

        # transición inválida desde APROBADO directo a PRE_NOMINA
        r = await c.post(f"/api/v1/periodos/{pid}/marcar-pre-nomina")
        assert r.status_code == 409


async def test_periodo_aislamiento_tenant(client_factory):
    async with client_factory(TENANT_A) as ca:
        body = {
            "tipo_nomina_id": str(uuid4()),
            "tipo": "MENSUAL",
            "fecha_inicio": "2026-05-01",
            "fecha_fin": "2026-05-31",
        }
        r = await ca.post("/api/v1/periodos", json=body)
        pid = r.json()["id"]

    async with client_factory(TENANT_B) as cb:
        r = await cb.get(f"/api/v1/periodos/{pid}")
        assert r.status_code == 404, "tenant B no debería ver período del tenant A (RLS)"


async def test_periodo_fecha_invalida(client_factory):
    async with client_factory(TENANT_A) as c:
        body = {
            "tipo_nomina_id": str(uuid4()),
            "tipo": "MENSUAL",
            "fecha_inicio": "2026-06-30",
            "fecha_fin": "2026-06-01",
        }
        r = await c.post("/api/v1/periodos", json=body)
        assert r.status_code == 422


# ---------------------- M09 Incapacidades ----------------------


async def test_incapacidad_crear_y_liquidar(client_factory):
    async with client_factory(TENANT_A) as c:
        body = {
            "vinculacion_id": str(uuid4()),
            "periodo_id": str(uuid4()),
            "tipo": "ENFERMEDAD_GENERAL",
            "fecha_inicio": "2026-04-01",
            "fecha_fin": "2026-04-05",  # 5 días
            "ibc": "3000000",
        }
        r = await c.post("/api/v1/incapacidades", json=body)
        assert r.status_code == 201, r.text
        iid = r.json()["id"]

        r = await c.post(
            f"/api/v1/incapacidades/{iid}/liquidar", json={"smlmv": "1300000"}
        )
        assert r.status_code == 200, r.text
        liq = r.json()
        # Debe haber dos tramos: días 1-2 EMPLEADOR 100%, días 3-5 EPS 66.67%
        assert len(liq["tramos"]) == 2
        assert liq["tramos"][0]["origen"] == "EMPLEADOR"
        assert liq["tramos"][1]["origen"] == "EPS"
        assert Decimal(liq["total"]) > 0


async def test_incapacidad_ibc_invalido(client_factory):
    async with client_factory(TENANT_A) as c:
        body = {
            "vinculacion_id": str(uuid4()),
            "periodo_id": str(uuid4()),
            "tipo": "ENFERMEDAD_GENERAL",
            "fecha_inicio": "2026-04-10",
            "fecha_fin": "2026-04-12",
            "ibc": "0",
        }
        r = await c.post("/api/v1/incapacidades", json=body)
        assert r.status_code == 422


# ---------------------- M08 Vacaciones ----------------------


async def test_vacaciones_flujo_completo(client_factory):
    vinc = uuid4()
    async with client_factory(TENANT_A) as c:
        # Crear saldo y ajustarlo a 15 días
        r = await c.post(
            "/api/v1/vacaciones/saldos/ajustar",
            json={"vinculacion_id": str(vinc), "nuevo_total": "15"},
        )
        assert r.status_code == 200 and Decimal(r.json()["dias_disponibles"]) == Decimal("15")

        # Crear solicitud
        r = await c.post(
            "/api/v1/vacaciones/solicitudes",
            json={
                "vinculacion_id": str(vinc),
                "fecha_inicio": "2026-07-06",  # lunes
                "fecha_fin": "2026-07-10",  # viernes -> 5 hábiles
                "fecha_pago": "2026-07-31",
            },
        )
        assert r.status_code == 201, r.text
        sid = r.json()["id"]
        assert r.json()["dias_habiles"] == 5
        assert r.json()["fecha_pago"] == "2026-07-31"

        # Aprobar
        r = await c.post(f"/api/v1/vacaciones/solicitudes/{sid}/aprobar")
        assert r.status_code == 200 and r.json()["estado"] == "APROBADA"

        # Saldo debió bajar a 10
        r = await c.get(f"/api/v1/vacaciones/saldos/{vinc}")
        assert Decimal(r.json()["dias_disponibles"]) == Decimal("10")


async def test_vacaciones_no_regresion_saldo(client_factory):
    vinc = uuid4()
    async with client_factory(TENANT_A) as c:
        await c.post(
            "/api/v1/vacaciones/saldos/ajustar",
            json={"vinculacion_id": str(vinc), "nuevo_total": "20"},
        )
        # Bajar a 10 debe ser rechazado por LEGAL-05
        r = await c.post(
            "/api/v1/vacaciones/saldos/ajustar",
            json={"vinculacion_id": str(vinc), "nuevo_total": "10"},
        )
        assert r.status_code == 409


# ---------------------- M07 Sustitución ----------------------


async def test_sustitucion_reparto_persistido(client_factory):
    pensionado_id = uuid4()
    async with client_factory(TENANT_A) as c:
        # Cónyuge único
        r = await c.post(
            "/api/v1/sustitucion/beneficiarios",
            json={
                "pensionado_id": str(pensionado_id),
                "nombre": "María",
                "tipo": "CONYUGE",
                "fecha_nacimiento": "1970-01-01",
                "convivencia_anios": 20,
                "tiempo_convivencia_dias": 7300,
            },
        )
        assert r.status_code == 201

        r = await c.post(
            "/api/v1/sustitucion/calcular-reparto",
            json={
                "pensionado_id": str(pensionado_id),
                "periodo_id": str(uuid4()),
                "mesada": "2000000",
                "causante_pensionado": True,
            },
        )
        assert r.status_code == 200, r.text
        rep = r.json()
        assert Decimal(rep["mesada"]) == Decimal("2000000")
        assert len(rep["asignaciones"]) == 1
        assert Decimal(rep["asignaciones"][0]["monto"]) == Decimal("2000000")


async def test_sustitucion_sin_beneficiarios(client_factory):
    async with client_factory(TENANT_A) as c:
        r = await c.post(
            "/api/v1/sustitucion/calcular-reparto",
            json={
                "pensionado_id": str(uuid4()),
                "periodo_id": str(uuid4()),
                "mesada": "1000000",
            },
        )
        assert r.status_code == 422


# ---------------------- M13 PILA ----------------------


async def test_pila_genera_planilla(client_factory):
    async with client_factory(TENANT_A) as c:
        r = await c.post(
            "/api/v1/pila/planillas",
            json={
                "periodo_id": str(uuid4()),
                "tipo_planilla": "E",
                "smlmv": "1300000",
                "empleados": [
                    {
                        "vinculacion_id": str(uuid4()),
                        "documento": "1010101",
                        "ibc": "2000000",
                        "ab": "2000000",
                    },
                    {
                        "vinculacion_id": str(uuid4()),
                        "documento": "2020202",
                        "ibc": "5000000",
                        "ab": "5000000",
                    },
                ],
            },
        )
        assert r.status_code == 201, r.text
        out = r.json()
        assert out["n_lineas"] == 2
        assert Decimal(out["total_aportes"]) > 0


# ---------------------- M12 Definitiva + DIAN ----------------------


async def test_definitiva_y_dian(client_factory):
    async with client_factory(TENANT_A) as c:
        r = await c.post(
            "/api/v1/liquidacion-definitiva",
            json={
                "vinculacion_id": str(uuid4()),
                "fecha_ingreso": "2024-01-01",
                "fecha_retiro": "2025-12-31",
                "causal": "RENUNCIA",
                "salario_base_ultimo": "2000000",
                "salario_promedio_anual": "2100000",
            },
        )
        assert r.status_code == 201, r.text
        liq = r.json()
        assert Decimal(liq["cesantias"]) > 0
        assert Decimal(liq["total"]) > 0

        r = await c.post(
            f"/api/v1/liquidacion-definitiva/{liq['id']}/dian",
            json={"nit_empleador": "900123456", "empleado_doc": "1010101"},
        )
        assert r.status_code == 200, r.text
        dian = r.json()
        assert dian["numero"].startswith("NE")
        assert len(dian["cune"]) == 64  # sha256 hex


# ---------------------- M22 Portal ----------------------


async def test_portal_post_retiro_audita_legal_07(client_factory):
    vinc = uuid4()
    async with client_factory(TENANT_A) as c:
        # Setup: sesión TERMINADA con retiro reciente
        r = await c.put(
            "/api/v1/portal/sesion",
            json={
                "vinculacion_id": str(vinc),
                "estado": "TERMINADA",
                "fecha_retiro": (date.today() - timedelta(days=30)).isoformat(),
            },
        )
        assert r.status_code == 204

        r = await c.post(
            "/api/v1/portal/desprendible",
            json={"vinculacion_id": str(vinc), "periodo_id": str(uuid4())},
        )
        assert r.status_code == 200, r.text


async def test_portal_acceso_expirado_legal_07(client_factory):
    vinc = uuid4()
    async with client_factory(TENANT_A) as c:
        await c.put(
            "/api/v1/portal/sesion",
            json={
                "vinculacion_id": str(vinc),
                "estado": "TERMINADA",
                "fecha_retiro": (date.today() - timedelta(days=365 * 11)).isoformat(),
            },
        )
        r = await c.post(
            "/api/v1/portal/desprendible",
            json={"vinculacion_id": str(vinc), "periodo_id": str(uuid4())},
        )
        assert r.status_code == 410  # Gone — ventana 10 años expirada


# ---------------------- Health ----------------------


async def test_health(client_factory):
    async with client_factory(TENANT_A) as c:
        r = await c.get("/health")
        assert r.status_code == 200 and r.json() == {"status": "ok"}
