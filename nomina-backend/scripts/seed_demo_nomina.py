"""Seed de datos de demo para poder liquidar una nómina real end-to-end.

Crea, vía la API HTTP real (mismos endpoints que usa el frontend):
- Parámetros normativos vigentes (SMLMV, UVT, aux. transporte, topes legales)
- Entidades de seguridad social (EPS, AFP, ARL, CCF)
- Un tipo de nómina MENSUAL
- 3 cargos con asignación básica real
- 3 empleados (persona + vinculación activa)
- 2 conceptos de nómina (SUELDO, AUX_TRANSPORTE) asociados al tipo de nómina
- Un período MENSUAL del mes actual
- Ejecuta la pre-nómina del período

Idempotente: si se vuelve a correr, reutiliza lo que ya exista (por
codigo/cedula/nombre) en vez de duplicar.

Uso:
    docker compose exec backend python -m scripts.seed_demo_nomina

Variables de entorno:
    API_BASE_URL   (default: http://localhost:8000)
    SEED_TENANT_ID (default: 00000000-0000-0000-0000-000000000001, el tenant
                    creado por scripts.seed_admin)
"""
from __future__ import annotations

import asyncio
import os
import sys
from datetime import date
from calendar import monthrange

import httpx

TENANT_ID = os.environ.get("SEED_TENANT_ID", "00000000-0000-0000-0000-000000000001")
BASE_URL = os.environ.get("API_BASE_URL", "http://localhost:8000")
HEADERS = {"X-Tenant-Id": TENANT_ID}

HOY = date.today()
INICIO_MES = HOY.replace(day=1)
FIN_MES = HOY.replace(day=monthrange(HOY.year, HOY.month)[1])
VIGENCIA_PARAMS = date(HOY.year, 1, 1)


async def post(client: httpx.AsyncClient, path: str, json: dict, *, expect=(200, 201)) -> dict:
    r = await client.post(path, json=json, headers=HEADERS)
    if r.status_code not in expect:
        print(f"[!] POST {path} -> {r.status_code}: {r.text}")
        r.raise_for_status()
    return r.json() if r.content else {}


async def get(client: httpx.AsyncClient, path: str, **params) -> list | dict:
    r = await client.get(path, params=params, headers=HEADERS)
    r.raise_for_status()
    return r.json()


async def main() -> None:
    async with httpx.AsyncClient(base_url=BASE_URL, timeout=30.0) as c:
        # ---------- 1. Parámetros normativos (globales) ----------
        parametros = [
            ("SMLMV", 1423500, "Decreto SMLMV 2025"),
            ("UVT", 49799, "Resolución DIAN UVT 2025"),
            ("AUX_TRANSPORTE", 200000, "Decreto Aux. Transporte 2025"),
            ("CAP_IBC_SMLMV", 25, "Ley 100/1993 Art. 5, tope IBC"),
            ("PISO_IBC_SMLMV", 1, "Ley 100/1993 Art. 18, piso IBC"),
            ("FACTOR_SALARIO_INTEGRAL", 0.70, "CST Art. 132, factor prestacional integral"),
            ("UMBRAL_PARAFISCAL_SMLMV", 10, "Ley 1607/2012 Art. 25, exoneración parafiscales"),
            ("AUX_TRANSPORTE_LIMITE_SMLMV", 2, "Ley 15/1959, límite aux. transporte"),
            ("TOPE_GENERAL_DEDUCCIONES_PCT", 0.40, "ET Art. 388, tope deducciones"),
            ("RENTA_EXENTA_PCT", 0.25, "ET Art. 206 num. 10, renta exenta 25%"),
            ("EMBARGO_TOPE_ALIMENTOS_PCT", 0.50, "CST Art. 156, embargo alimentos"),
            ("EMBARGO_TOPE_ORDINARIO_PCT", 0.20, "CST Art. 154, embargo ordinario"),
        ]
        print("== Parámetros normativos ==")
        existentes_param = {p["codigo"] for p in await get(c, "/api/v1/config/parametros")}
        for codigo, valor, doc in parametros:
            if codigo in existentes_param:
                print(f"  {codigo} ya existe, se omite")
                continue
            await post(c, "/api/v1/config/parametros", {
                "codigo": codigo, "valor": valor,
                "vigencia_desde": VIGENCIA_PARAMS.isoformat(),
                "documento_soporte": doc, "global_param": True,
            })
            print(f"  {codigo} = {valor}")

        # ---------- 2. Entidades de seguridad social ----------
        entidades = [
            ("EPS", "EPS037", "Nueva EPS", "900156264-1"),
            ("EPS", "EPS010", "EPS Sanitas", "800251440-4"),
            ("AFP", "AFP001", "Porvenir", "800144331-3", "RAIS"),
            ("AFP", "AFP004", "Colpensiones", "899999068-3", "RPM"),
            ("ARL", "ARL001", "Sura ARL", "890903790-1", None, "I"),
            ("CCF", "CCF001", "Comfama", "890900624-6"),
        ]
        print("== Entidades de seguridad social ==")
        existentes_ent = {e["codigo"] for e in await get(c, "/api/v1/config/entidades-ss")}
        for ent in entidades:
            tipo, codigo, nombre, nit = ent[0], ent[1], ent[2], ent[3]
            if codigo in existentes_ent:
                print(f"  {tipo} {codigo} ya existe, se omite")
                continue
            regimen = ent[4] if len(ent) > 4 else None
            clase = ent[5] if len(ent) > 5 else None
            await post(c, "/api/v1/config/entidades-ss", {
                "tipo": tipo, "codigo": codigo, "nombre": nombre, "nit": nit,
                "regimen": regimen, "clase_riesgo": clase,
                "tarifa": 0.00522 if tipo == "ARL" else None, "activa": True,
            })
            print(f"  {tipo} {codigo} — {nombre}")

        # ---------- 3. Tipo de nómina ----------
        print("== Tipo de nómina ==")
        NOMBRE_TN = "Nómina mensual administrativa"
        tipos_existentes = await get(c, "/api/v1/config/tipos-nomina")
        tn = next((t for t in tipos_existentes if t["nombre"] == NOMBRE_TN), None)
        if tn is None:
            tn = await post(c, "/api/v1/config/tipos-nomina", {
                "nombre": NOMBRE_TN, "periodicidad": "MENSUAL",
                "quincena_descuentos": "SEGUNDA",
            })
            print(f"  creado {tn['codigo']} ({tn['id']})")
        else:
            print(f"  ya existe {tn['codigo']} ({tn['id']})")
        tipo_nomina_id = tn["id"]
        tipo_nomina_codigo = tn["codigo"]

        # ---------- 4. Cargos ----------
        print("== Cargos ==")
        cargos_def = [
            ("DT-15", "Director Técnico", "DIRECTIVO", "15", 6500000),
            ("PU-11", "Profesional Universitario", "PROFESIONAL", "11", 3500000),
            ("AA-05", "Auxiliar Administrativo", "ASISTENCIAL", "05", 1600000),
        ]
        cargos_existentes = {ca["codigo"]: ca["id"] for ca in await get(c, "/api/v1/maestros/cargos")}
        cargo_ids = {}
        for codigo, denom, nivel, grado, ab in cargos_def:
            if codigo in cargos_existentes:
                cargo_ids[codigo] = cargos_existentes[codigo]
                print(f"  {codigo} ya existe, se omite")
                continue
            cargo = await post(c, "/api/v1/maestros/cargos", {
                "codigo": codigo, "denominacion": denom, "nivel": nivel,
                "grado_salarial": grado, "asignacion_basica": ab,
                "clase_riesgo_arl": "I", "vigencia_desde": VIGENCIA_PARAMS.isoformat(),
            })
            cargo_ids[codigo] = cargo["id"]
            print(f"  {codigo} — {denom} (${ab:,})")

        # ---------- 5. Empleados (persona + vinculación) ----------
        print("== Empleados ==")
        empleados_def = [
            ("1020304050", "María Fernanda", "Torres Gómez", "1990-05-12", "F", "PU-11", "2024-01-15"),
            ("79876543", "Carlos Andrés", "Ramírez Peña", "1985-03-22", "M", "DT-15", "2020-06-01"),
            ("52345678", "Diana Patricia", "López Morales", "1992-11-08", "F", "AA-05", "2023-09-01"),
        ]
        personas_existentes = {p["cedula"]: p["id"] for p in await get(c, "/api/v1/maestros/personas", limit=500)}
        for cedula, nombres, apellidos, fnac, genero, cod_cargo, fingreso in empleados_def:
            if cedula in personas_existentes:
                persona_id = personas_existentes[cedula]
                print(f"  {nombres} {apellidos} ({cedula}) ya existe")
            else:
                persona = await post(c, "/api/v1/maestros/personas", {
                    "cedula": cedula, "tipo_documento": "CC", "nombres": nombres,
                    "apellidos": apellidos, "fecha_nacimiento": fnac, "genero": genero,
                })
                persona_id = persona["id"]
                print(f"  {nombres} {apellidos} ({cedula}) — persona creada")

            vincs = await get(c, "/api/v1/maestros/vinculaciones", persona_id=persona_id)
            if vincs:
                vinc = vincs[0]
                if vinc["estado"] != "ACTIVA":
                    await post(c, f"/api/v1/maestros/vinculaciones/{vinc['id']}/activar", {})
                print(f"    vinculación ya existe (estado {vinc['estado']})")
            else:
                vinc = await post(c, "/api/v1/maestros/vinculaciones", {
                    "persona_id": persona_id, "cargo_id": cargo_ids[cod_cargo],
                    "tipo_nomina_id": tipo_nomina_id, "fecha_ingreso": fingreso,
                    "regimen_pensional": "RAIS", "afp_codigo": "AFP001", "eps_codigo": "EPS037",
                    "cuenta_bancaria": "1234567890", "banco_codigo": "1007",
                    "arl_codigo": "ARL001", "ccf_codigo": "CCF001",
                    "auxilio_transporte_aplica": True,
                })
                await post(c, f"/api/v1/maestros/vinculaciones/{vinc['id']}/activar", {})
                print("    vinculación creada y activada")

        # ---------- 6. Conceptos de nómina ----------
        print("== Conceptos ==")
        conceptos_def = [
            ("SUELDO", "Sueldo básico", "DEVENGO_SALARIAL",
             "AB * dias_laborados / dias_periodo", 100,
             True, True, True, True, "CST Art. 127"),
            ("AUX_TRANSPORTE", "Auxilio de transporte", "DEVENGO_NO_SALARIAL",
             "if(AB < SMLMV * 2, AUX_TRANSPORTE, 0)", 200,
             False, False, False, False, "Ley 15 de 1959"),
        ]
        conceptos_existentes = {cc["concept_code"]: cc["id"] for cc in await get(c, "/api/v1/config/conceptos")}
        aplicabilidad_existente = {
            a["concepto_id"]
            for a in await get(c, f"/api/v1/config/tipos-nomina/{tipo_nomina_id}/conceptos")
        }
        for code, name, tipo, formula, prio, sal_factor, ibc, paraf, taxable, base in conceptos_def:
            if code in conceptos_existentes:
                concepto_id = conceptos_existentes[code]
                print(f"  {code} ya existe")
            else:
                concepto = await post(c, "/api/v1/config/conceptos", {
                    "concept_code": code, "concept_name": name, "tipo": tipo,
                    "formula": formula, "depends_on": [], "priority": prio,
                    "rounding_rule": "CEILING", "is_salary_factor": sal_factor,
                    "enters_ibc": ibc, "enters_parafiscal_base": paraf,
                    "is_taxable": taxable, "legal_basis": base,
                    "vigencia_desde": VIGENCIA_PARAMS.isoformat(),
                    "applies_to_nomina_types": [tipo_nomina_codigo],
                })
                concepto_id = concepto["id"]
                print(f"  {code} — {name}")

            if concepto_id not in aplicabilidad_existente:
                await post(c, f"/api/v1/config/tipos-nomina/{tipo_nomina_id}/conceptos", {
                    "concepto_id": concepto_id, "tipo_nomina_id": tipo_nomina_id,
                    "aplica_desde": VIGENCIA_PARAMS.isoformat(),
                })

        # ---------- 7. Período MENSUAL ----------
        print("== Período ==")
        periodos_existentes = await get(c, "/api/v1/periodos")
        periodo = next(
            (p for p in periodos_existentes
             if p["tipo_nomina_id"] == tipo_nomina_id
             and p["fecha_inicio"] == INICIO_MES.isoformat()
             and p["fecha_fin"] == FIN_MES.isoformat()),
            None,
        )
        if periodo is None:
            periodo = await post(c, "/api/v1/periodos", {
                "tipo_nomina_id": tipo_nomina_id, "tipo": "MENSUAL",
                "fecha_inicio": INICIO_MES.isoformat(), "fecha_fin": FIN_MES.isoformat(),
            })
            print(f"  creado {INICIO_MES} a {FIN_MES}")
        else:
            print(f"  ya existe {INICIO_MES} a {FIN_MES} (estado {periodo['estado']})")
        periodo_id = periodo["id"]

        # ---------- 8. Ejecutar pre-nómina ----------
        print("== Ejecutando pre-nómina ==")
        resultado = await post(c, f"/api/v1/periodos/{periodo_id}/ejecutar-prenomina", {})
        print(f"  Empleados liquidados: {resultado['n_empleados']}")
        print(f"  Errores: {resultado['n_errores']}")
        print(f"  Total devengos: ${resultado['total_devengos']:,.0f}")
        print(f"  Total deducciones: ${resultado['total_deducciones']:,.0f}")
        print(f"  Total neto: ${resultado['total_neto']:,.0f}")
        if resultado["errores"]:
            for e in resultado["errores"]:
                print(f"  [!] {e}")

        print()
        print(f"Listo. Abre http://localhost:3001/periodos/{periodo_id}/prenomina")


if __name__ == "__main__":
    asyncio.run(main())
