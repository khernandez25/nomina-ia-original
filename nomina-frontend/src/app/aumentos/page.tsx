"use client";

import { useEffect, useMemo, useState } from "react";
import { TrendingUp, Users, User } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, Input, Select, SectionHeader } from "@/components/ui";
import { api, ApiError, fmtCOP } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Persona { id: string; cedula: string; nombres: string; apellidos: string; }
interface Vinculacion { id: string; persona_id: string; salario_base?: number; }
interface TipoNomina { id: string; codigo: string; nombre: string; periodicidad: string; }
interface Periodo { id: string; tipo_nomina_id: string; tipo: string; fecha_inicio: string; fecha_fin: string; estado: string; }
interface MasivoResult { total_empleados: number; porcentaje: number; tipo_nomina_id: string; periodo_pago_retroactivo_id: string; detalle: { vinculacion_id: string; cedula: string; nombre: string; salario_anterior: string; salario_nuevo: string; diferencia: string; retroactivo: string }[]; }

type Modo = "individual" | "masivo";

export default function AumentosPage() {
  const { ready, user } = useAuth();
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [vinculaciones, setVinculaciones] = useState<Vinculacion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [modo, setModo] = useState<Modo>("individual");

  // Individual
  const [vincId, setVincId] = useState("");
  const [anterior, setAnterior] = useState("");
  const [nuevo, setNuevo] = useState("");
  const [vigencia, setVigencia] = useState("2026-01-01");
  const [fechaDecreto, setFechaDecreto] = useState("2026-01-01");
  const [fechaHasta, setFechaHasta] = useState("2026-04-25");
  const [applying, setApplying] = useState(false);

  // Masivo
  const [tiposNomina, setTiposNomina] = useState<TipoNomina[]>([]);
  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [tipoNominaId, setTipoNominaId] = useState("");
  const [periodoRetroId, setPeriodoRetroId] = useState("");
  const [porcentaje, setPorcentaje] = useState("5");
  const [vigenciaM, setVigenciaM] = useState("2026-01-01");
  const [fechaDecretoM, setFechaDecretoM] = useState("2026-01-01");
  const [fechaHastaM, setFechaHastaM] = useState("2026-04-25");
  const [applyingM, setApplyingM] = useState(false);
  const [resultMasivo, setResultMasivo] = useState<MasivoResult | null>(null);

  useEffect(() => {
    if (!ready || !user) return;
    (async () => {
      try {
        const [ps, vs, tn, pds] = await Promise.all([
          api<Persona[]>("/api/v1/maestros/personas?limit=500"),
          api<Vinculacion[]>("/api/v1/maestros/vinculaciones"),
          api<TipoNomina[]>("/api/v1/config/tipos-nomina"),
          api<Periodo[]>("/api/v1/periodos"),
        ]);
        setPersonas(ps); setVinculaciones(vs); setTiposNomina(tn); setPeriodos(pds);
      } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
      finally { setLoading(false); }
    })();
  }, [ready, user]);

  const personaDeVinc = (vincId: string) => {
    const v = vinculaciones.find((x) => x.id === vincId);
    return v ? personas.find((p) => p.id === v.persona_id) ?? null : null;
  };

  if (!ready || !user) return null;

  const aplicarIndividual = async () => {
    if (!vincId || !anterior || !nuevo) return;
    setApplying(true); setError(null); setSuccess(null);
    try {
      await api("/api/v1/aumentos/aplicar", {
        method: "POST",
        json: {
          vinculacion_id: vincId,
          salario_anterior: Number(anterior),
          salario_nuevo: Number(nuevo),
          fecha_vigencia: vigencia,
          fecha_decreto: fechaDecreto,
          fecha_hasta: fechaHasta,
        },
      });
      const p = personaDeVinc(vincId);
      setSuccess(`Aumento aplicado a ${p ? p.nombres + " " + p.apellidos : vincId}: ${fmtCOP(Number(anterior))} → ${fmtCOP(Number(nuevo))}`);
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
    finally { setApplying(false); }
  };

  const aplicarMasivo = async () => {
    setApplyingM(true); setError(null); setSuccess(null); setResultMasivo(null);
    try {
      const r = await api<MasivoResult>("/api/v1/aumentos/aplicar-masivo", {
        method: "POST",
        json: {
          tipo_nomina_id: tipoNominaId,
          porcentaje: Number(porcentaje),
          fecha_vigencia: vigenciaM,
          fecha_decreto: fechaDecretoM,
          fecha_hasta: fechaHastaM,
          periodo_pago_retroactivo_id: periodoRetroId,
        },
      });
      setResultMasivo(r);
      setSuccess(`Aumento masivo del ${porcentaje}% aplicado a ${r.total_empleados} empleados`);
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
    finally { setApplyingM(false); }
  };

  const dif = Number(nuevo) - Number(anterior);

  return (
    <AppShell>
      <SectionHeader
        eyebrow="Operacion · M21"
        title={<>Aumentos y<br /><span className="italic text-terracotta-600">retroactivos</span></>}
        description="Aumentos individuales por valor fijo o masivos por porcentaje con calculo de retroactividad."
      />
      {error && <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">{error}</div>}
      {success && <div className="mb-6 px-4 py-3 border border-jade-600/40 bg-jade-50 text-sm text-jade-700">{success}</div>}

      {/* Tabs */}
      <div className="flex gap-0 mb-6">
        <button onClick={() => { setModo("individual"); setResultMasivo(null); }}
          className={`flex items-center gap-2 px-6 py-3 text-sm font-semibold border-b-2 transition-all ${modo === "individual" ? "border-terracotta-600 text-terracotta-600" : "border-cream-300 text-ink-400 hover:text-ink-700"}`}>
          <User size={16} /> Individual (valor fijo)
        </button>
        <button onClick={() => { setModo("masivo"); setSuccess(null); }}
          className={`flex items-center gap-2 px-6 py-3 text-sm font-semibold border-b-2 transition-all ${modo === "masivo" ? "border-terracotta-600 text-terracotta-600" : "border-cream-300 text-ink-400 hover:text-ink-700"}`}>
          <Users size={16} /> Masivo (porcentaje)
        </button>
      </div>

      {/* Individual */}
      {modo === "individual" && (
        <Card className="p-7">
          <div className="text-[11px] uppercase tracking-[0.18em] text-terracotta-600 font-semibold mb-4">Aumento individual por valor fijo</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div>
              <label className="block text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-1">Empleado</label>
              <select value={vincId} onChange={(e) => setVincId(e.target.value)}
                className="w-full bg-cream-50 border border-cream-300 px-3 py-2.5 text-sm text-ink-900 outline-none focus:border-ink-900">
                <option value="">-- Seleccionar --</option>
                {vinculaciones.map((v) => {
                  const p = personas.find((x) => x.id === v.persona_id);
                  return p ? <option key={v.id} value={v.id}>{p.nombres} {p.apellidos} — CC {p.cedula}</option> : null;
                })}
              </select>
            </div>
            <Input label="Salario anterior" type="number" value={anterior} onChange={(e) => setAnterior(e.target.value)} />
            <Input label="Salario nuevo" type="number" value={nuevo} onChange={(e) => setNuevo(e.target.value)} />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <Input label="Fecha vigencia" type="date" value={vigencia} onChange={(e) => setVigencia(e.target.value)} />
            <Input label="Fecha decreto" type="date" value={fechaDecreto} onChange={(e) => setFechaDecreto(e.target.value)} />
            <Input label="Fecha hasta (retro)" type="date" value={fechaHasta} onChange={(e) => setFechaHasta(e.target.value)} />
          </div>

          {anterior && nuevo && dif !== 0 && (
            <div className="flex items-center gap-6 mb-4 p-4 bg-cream-100 border border-cream-300">
              <div><span className="text-[10px] text-ink-400 uppercase">Diferencia mensual</span><div className="font-display text-xl text-ink-900 num">{fmtCOP(dif)}</div></div>
              <div><span className="text-[10px] text-ink-400 uppercase">Porcentaje</span><div className="font-display text-xl text-ink-900">{((dif / Number(anterior)) * 100).toFixed(2)}%</div></div>
            </div>
          )}

          <div className="flex items-center justify-between">
            <Badge tone="warn">Registro inmutable una vez cerrado</Badge>
            <Button onClick={aplicarIndividual} loading={applying} disabled={!vincId || !anterior || !nuevo}>
              <TrendingUp size={16} /> Aplicar aumento
            </Button>
          </div>
        </Card>
      )}

      {/* Masivo */}
      {modo === "masivo" && (
        <>
          <Card className="p-7 mb-6">
            <div className="text-[11px] uppercase tracking-[0.18em] text-terracotta-600 font-semibold mb-4">Aumento masivo por porcentaje</div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <Select label="Tipo de nomina" value={tipoNominaId} onChange={(e) => { setTipoNominaId(e.target.value); setPeriodoRetroId(""); }}
                options={[{ value: "", label: "-- Seleccionar tipo --" }, ...tiposNomina.map((t) => ({ value: t.id, label: `${t.nombre} (${t.periodicidad})` }))]} />
              <Input label="Porcentaje (%)" type="number" step="0.01" value={porcentaje} onChange={(e) => setPorcentaje(e.target.value)} />
              <Select label="Periodo pago retroactivo" value={periodoRetroId} onChange={(e) => setPeriodoRetroId(e.target.value)}
                options={[{ value: "", label: "-- Seleccionar periodo --" }, ...periodos.filter((p) => p.tipo_nomina_id === tipoNominaId).map((p) => ({ value: p.id, label: `${p.fecha_inicio} → ${p.fecha_fin} · ${p.estado}` }))]} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
              <Input label="Fecha vigencia" type="date" value={vigenciaM} onChange={(e) => setVigenciaM(e.target.value)} />
              <Input label="Fecha decreto" type="date" value={fechaDecretoM} onChange={(e) => setFechaDecretoM(e.target.value)} />
              <Input label="Fecha hasta (retro)" type="date" value={fechaHastaM} onChange={(e) => setFechaHastaM(e.target.value)} />
            </div>
            <div className="flex items-center justify-between">
              <div className="text-sm text-ink-500">Se aplicara a todos los empleados activos del tipo de nomina seleccionado</div>
              <Button onClick={aplicarMasivo} loading={applyingM} disabled={!tipoNominaId || !periodoRetroId || !porcentaje || Number(porcentaje) <= 0}>
                <Users size={16} /> Aplicar {porcentaje}% masivo
              </Button>
            </div>
          </Card>

          {resultMasivo && (
            <Card className="overflow-hidden">
              <div className="px-5 py-3 bg-cream-100 rule-bottom flex items-center justify-between">
                <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold">
                  Resultado — {resultMasivo.total_empleados} empleados al {Number(resultMasivo.porcentaje).toFixed(2)}%
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-cream-100 rule-bottom">
                    <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-ink-500">
                      <th className="px-5 py-3 font-semibold">Empleado</th>
                      <th className="px-5 py-3 font-semibold text-right">Anterior</th>
                      <th className="px-5 py-3 font-semibold text-right">Nuevo</th>
                      <th className="px-5 py-3 font-semibold text-right">Diferencia</th>
                      <th className="px-5 py-3 font-semibold text-right">Retroactivo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cream-200">
                    {resultMasivo.detalle.map((d) => (
                      <tr key={d.vinculacion_id} className="hover:bg-cream-100/50">
                        <td className="px-5 py-3">
                          <div className="text-sm text-ink-900 font-medium">{d.nombre}</div>
                          <div className="text-[10px] text-ink-400 font-mono">CC {d.cedula}</div>
                        </td>
                        <td className="px-5 py-3 text-right font-mono text-sm text-ink-700 num">{fmtCOP(Number(d.salario_anterior))}</td>
                        <td className="px-5 py-3 text-right font-mono text-sm text-jade-600 num">{fmtCOP(Number(d.salario_nuevo))}</td>
                        <td className="px-5 py-3 text-right font-mono text-sm text-ink-900 num">{fmtCOP(Number(d.diferencia))}</td>
                        <td className="px-5 py-3 text-right font-mono text-sm text-terracotta-600 num">{fmtCOP(Number(d.retroactivo))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </>
      )}
    </AppShell>
  );
}
