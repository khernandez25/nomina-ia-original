"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { Play, CheckCircle, AlertTriangle, Search, X, BarChart3, ListTree, CalendarRange, Download } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, EmptyState, SectionHeader } from "@/components/ui";
import { api, apiBlob, ApiError, fmtCOP, fmtDate, saveBlob } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Periodo { id: string; tipo_nomina_id: string; tipo: string; fecha_inicio: string; fecha_fin: string; estado: "ABIERTO" | "PRE_NOMINA"; }
interface TipoNomina { id: string; codigo: string; nombre: string; periodicidad: string; }
interface Persona { id: string; cedula: string; nombres: string; apellidos: string; }
interface Vinculacion { id: string; persona_id: string; }
interface Snapshot { vinculacion_id: string; cedula: string; nombres: string; apellidos: string; cargo: string; salario_base: number; conceptos: Record<string, number>; total_devengos: number; total_deducciones: number; neto: number; }
interface PreNominaResult { periodo_id: string; estado: string; n_empleados: number; n_errores: number; total_devengos: number; total_deducciones: number; total_neto: number; conceptos_evaluados: string[]; snapshots: Snapshot[]; errores: { vinculacion_id: string; concepto: string; mensaje: string }[]; }

export default function PreNominaPage() {
  const { ready, user } = useAuth();
  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [tiposNomina, setTiposNomina] = useState<TipoNomina[]>([]);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [vinculaciones, setVinculaciones] = useState<Vinculacion[]>([]);
  const [selectedTipo, setSelectedTipo] = useState<string | null>(null);
  const [selectedPeriodo, setSelectedPeriodo] = useState<string | null>(null);
  const [result, setResult] = useState<PreNominaResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [detalle, setDetalle] = useState<string | null>(null);

  const load = async () => {
    try {
      const [ps, ts] = await Promise.all([
        api<Periodo[]>("/api/v1/periodos?estado=ABIERTO,PRE_NOMINA"),
        api<TipoNomina[]>("/api/v1/config/tipos-nomina"),
      ]);
      setPeriodos(ps); setTiposNomina(ts);
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };
  useEffect(() => { if (ready && user) load(); }, [ready, user]);
  useEffect(() => {
    if (!ready || !user) return;
    Promise.all([
      api<Persona[]>("/api/v1/maestros/personas?limit=500"),
      api<Vinculacion[]>("/api/v1/maestros/vinculaciones"),
    ]).then(([ps, vs]) => { setPersonas(ps); setVinculaciones(vs); }).catch(() => {});
  }, [ready, user]);

  const empleadoOf = (vinculacionId: string) => {
    const vinc = vinculaciones.find((v) => v.id === vinculacionId);
    const p = vinc ? personas.find((pp) => pp.id === vinc.persona_id) : undefined;
    return p ? `${p.nombres} ${p.apellidos} · ${p.cedula}` : vinculacionId.slice(0, 8);
  };

  // Tipos de nómina que tienen al menos un período disponible
  const tiposConPeriodos = useMemo(() => {
    const ids = new Set(periodos.map((p) => p.tipo_nomina_id));
    return tiposNomina.filter((t) => ids.has(t.id));
  }, [periodos, tiposNomina]);

  // Períodos del tipo seleccionado
  const periodosFiltrados = useMemo(() => {
    if (!selectedTipo) return [];
    return periodos.filter((p) => p.tipo_nomina_id === selectedTipo);
  }, [periodos, selectedTipo]);

  if (!ready || !user) return null;

  const tipoNomOf = (id: string) => tiposNomina.find((t) => t.id === id);
  const periodoObj = periodos.find((p) => p.id === selectedPeriodo);

  const ejecutar = async () => {
    if (!selectedPeriodo) return;
    setLoading(true); setError(null); setResult(null);
    try {
      const r = await api<PreNominaResult>(`/api/v1/periodos/${selectedPeriodo}/ejecutar-prenomina`, { method: "POST" });
      setResult(r); load();
    } catch (e) { setError(e instanceof ApiError ? e.message : "Error ejecutando"); }
    finally { setLoading(false); }
  };

  const filtered = result?.snapshots.filter((s) => {
    if (!busqueda.trim()) return true;
    const q = busqueda.toLowerCase();
    return s.cedula.includes(q) || s.nombres.toLowerCase().includes(q) || s.apellidos.toLowerCase().includes(q);
  }) ?? [];

  return (
    <AppShell>
      <SectionHeader
        eyebrow="Operación"
        title={<>Liquidar<br /><span className="italic text-terracotta-600">pre-nómina</span></>}
        description="Selecciona el tipo de nómina y el período, ejecuta el motor y revisa el resultado antes de aprobar."
      />
      {error && <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">{error}</div>}

      {/* ===== PASO 1: Tipo de nómina ===== */}
      <div className="mb-8">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-8 h-8 bg-ink-900 text-cream-50 flex items-center justify-center font-mono text-sm font-bold">1</div>
          <div className="text-[11px] uppercase tracking-[0.18em] text-ink-500 font-semibold">Seleccionar tipo de nómina</div>
        </div>

        {tiposConPeriodos.length === 0 ? (
          <EmptyState title="Sin períodos disponibles" description="No hay períodos con estado ABIERTO o PRE_NOMINA. Crea uno primero." />
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            {tiposConPeriodos.map((t) => {
              const isSelected = selectedTipo === t.id;
              const nPeriodos = periodos.filter((p) => p.tipo_nomina_id === t.id).length;
              return (
                <button
                  key={t.id}
                  onClick={() => { setSelectedTipo(t.id); setSelectedPeriodo(null); setResult(null); }}
                  className={`text-left p-5 border-2 transition-all ${
                    isSelected ? "border-terracotta-600 bg-terracotta-600/5 shadow-lift" : "border-cream-300 bg-cream-50 hover:border-ink-900"
                  }`}
                >
                  <ListTree size={20} className={`mb-3 ${isSelected ? "text-terracotta-600" : "text-ink-400"}`} />
                  <div className="font-display text-lg text-ink-900 leading-tight">{t.nombre}</div>
                  <div className="text-[10px] text-ink-400 font-mono mt-1">{t.periodicidad} · {nPeriodos} período{nPeriodos > 1 ? "s" : ""}</div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* ===== PASO 2: Período ===== */}
      {selectedTipo && (
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 bg-ink-900 text-cream-50 flex items-center justify-center font-mono text-sm font-bold">2</div>
            <div className="text-[11px] uppercase tracking-[0.18em] text-ink-500 font-semibold">Seleccionar período</div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {periodosFiltrados.map((p) => {
              const isSelected = selectedPeriodo === p.id;
              return (
                <button
                  key={p.id}
                  onClick={() => { setSelectedPeriodo(p.id); setResult(null); }}
                  className={`text-left p-5 border-2 transition-all ${
                    isSelected ? "border-terracotta-600 bg-terracotta-600/5 shadow-lift" : "border-cream-300 bg-cream-50 hover:border-ink-900"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <Badge tone={p.estado === "ABIERTO" ? "info" : "warn"}>{p.estado}</Badge>
                    {isSelected && <CheckCircle size={16} className="text-terracotta-600" />}
                  </div>
                  <div className="flex items-center gap-2">
                    <CalendarRange size={16} className="text-ink-400" />
                    <span className="font-display text-lg text-ink-900">{fmtDate(p.fecha_inicio)} → {fmtDate(p.fecha_fin)}</span>
                  </div>
                  <div className="text-[10px] text-ink-400 font-mono mt-1">{p.tipo}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ===== PASO 3: Ejecutar ===== */}
      {selectedPeriodo && !result && (
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 bg-terracotta-600 text-cream-50 flex items-center justify-center font-mono text-sm font-bold">3</div>
            <div className="text-[11px] uppercase tracking-[0.18em] text-terracotta-600 font-semibold">Ejecutar pre-liquidación</div>
          </div>
          <Card className="p-8 text-center">
            <BarChart3 size={36} className="text-ink-400 mx-auto mb-3" />
            <div className="font-display text-xl text-ink-900 mb-1">
              {tipoNomOf(selectedTipo ?? "")?.nombre}
            </div>
            <div className="text-sm text-ink-500 mb-6">
              {fmtDate(periodoObj?.fecha_inicio ?? "")} → {fmtDate(periodoObj?.fecha_fin ?? "")} · {periodoObj?.tipo}
            </div>
            <Button onClick={ejecutar} loading={loading} size="lg">
              <Play size={18} /> Ejecutar motor de conceptos
            </Button>
          </Card>
        </div>
      )}

      {/* ===== RESULTADO ===== */}
      {result && (
        <div>
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 bg-jade-500 text-cream-50 flex items-center justify-center font-mono text-sm font-bold">✓</div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-jade-600 font-semibold">
                Resultado — {tipoNomOf(selectedTipo ?? "")?.nombre} · {fmtDate(periodoObj?.fecha_inicio ?? "")} → {fmtDate(periodoObj?.fecha_fin ?? "")}
              </div>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                apiBlob(`/api/v1/periodos/${selectedPeriodo}/exportar-excel`)
                  .then((res) => res.blob())
                  .then((blob) => saveBlob(blob, `preliquidacion_${periodoObj?.fecha_inicio}_${periodoObj?.fecha_fin}.xlsx`))
                  .catch((e) => setError(e instanceof ApiError ? e.message : "Error exportando a Excel"));
              }}
            >
              <Download size={14} /> Exportar Excel
            </Button>
          </div>

          {/* KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-px bg-cream-300 border border-cream-300 mb-6">
            <Kpi label="Empleados" value={String(result.n_empleados)} />
            <Kpi label="Total devengados" value={fmtCOP(result.total_devengos)} accent />
            <Kpi label="Total deducciones" value={fmtCOP(result.total_deducciones)} />
            <Kpi label="Total neto a pagar" value={fmtCOP(result.total_neto)} accent />
            <Kpi label="Errores" value={String(result.n_errores)} danger={result.n_errores > 0} />
          </div>

          <div className="flex flex-wrap gap-2 mb-4">
            {result.conceptos_evaluados.map((c) => <Badge key={c} tone="info">{c}</Badge>)}
          </div>

          {result.errores.length > 0 && (
            <Card className="p-5 mb-6 border-l-4 border-l-terracotta-600">
              <div className="flex items-center gap-2 text-terracotta-700 mb-2">
                <AlertTriangle size={16} />
                <span className="text-[11px] uppercase font-semibold">{result.errores.length} errores</span>
              </div>
              {result.errores.map((e, i) => (
                <div key={i} className="text-xs text-ink-700 py-0.5"><span className="font-medium">{empleadoOf(e.vinculacion_id)}</span> · {e.concepto}: {e.mensaje}</div>
              ))}
            </Card>
          )}

          {/* Búsqueda */}
          <div className="relative mb-4 max-w-md">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input type="text" value={busqueda} onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por cédula o nombre…"
              className="w-full bg-cream-50 border border-cream-300 pl-10 pr-10 py-2.5 text-ink-900 placeholder-ink-400 outline-none focus:border-ink-900 text-sm" />
            {busqueda && <button onClick={() => setBusqueda("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400"><X size={14} /></button>}
          </div>

          {/* Tabla */}
          <Card className="overflow-hidden">
            <table className="w-full">
              <thead className="bg-cream-100 rule-bottom">
                <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-ink-500">
                  <th className="px-4 py-3 font-semibold">Empleado</th>
                  <th className="px-4 py-3 font-semibold">Cargo</th>
                  <th className="px-4 py-3 font-semibold text-right">Salario</th>
                  <th className="px-4 py-3 font-semibold text-right">Devengados</th>
                  <th className="px-4 py-3 font-semibold text-right">Deducciones</th>
                  <th className="px-4 py-3 font-semibold text-right">Neto</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-300">
                {filtered.map((s) => (
                  <Fragment key={s.vinculacion_id}>
                    <tr className="hover:bg-cream-100/50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="text-sm text-ink-900 font-medium">{s.nombres} {s.apellidos}</div>
                        <div className="text-[10px] text-ink-400 font-mono">CC {s.cedula}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-500">{s.cargo}</td>
                      <td className="px-4 py-3 text-right font-mono text-sm text-ink-700 num">{fmtCOP(s.salario_base)}</td>
                      <td className="px-4 py-3 text-right font-mono text-sm text-jade-600 num">{fmtCOP(s.total_devengos)}</td>
                      <td className="px-4 py-3 text-right font-mono text-sm text-terracotta-600 num">{fmtCOP(s.total_deducciones)}</td>
                      <td className="px-4 py-3 text-right font-mono text-sm font-semibold text-ink-900 num">{fmtCOP(s.neto)}</td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => setDetalle(detalle === s.vinculacion_id ? null : s.vinculacion_id)}
                          className="text-[10px] text-terracotta-600 hover:underline">
                          {detalle === s.vinculacion_id ? "Cerrar" : "Ver conceptos"}
                        </button>
                      </td>
                    </tr>
                    {detalle === s.vinculacion_id && (
                      <tr key={`d-${s.vinculacion_id}`}>
                        <td colSpan={7} className="px-4 py-4 bg-cream-100">
                          <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-2">Conceptos calculados</div>
                          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                            {Object.entries(s.conceptos).map(([code, val]) => (
                              <div key={code} className="flex items-center justify-between p-2 bg-cream-50 border border-cream-300">
                                <span className="text-[10px] font-mono text-ink-500">{code}</span>
                                <span className="text-xs font-mono text-ink-900 num">{fmtCOP(val)}</span>
                              </div>
                            ))}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
            <div className="px-4 py-3 bg-cream-100 rule-top flex items-center justify-between">
              <span className="text-[11px] text-ink-500 font-mono">{filtered.length} empleados</span>
              <div className="flex gap-8 text-sm font-mono">
                <span className="text-jade-600 num">{fmtCOP(filtered.reduce((a, s) => a + s.total_devengos, 0))}</span>
                <span className="text-terracotta-600 num">{fmtCOP(filtered.reduce((a, s) => a + s.total_deducciones, 0))}</span>
                <span className="text-ink-900 font-semibold num">{fmtCOP(filtered.reduce((a, s) => a + s.neto, 0))}</span>
              </div>
            </div>
          </Card>
        </div>
      )}
    </AppShell>
  );
}

function Kpi({ label, value, accent, danger }: { label: string; value: string; accent?: boolean; danger?: boolean }) {
  return (
    <div className="bg-cream-50 p-5">
      <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-1.5">{label}</div>
      <div className={`font-display text-2xl num leading-none ${danger ? "text-terracotta-600" : accent ? "text-ink-900" : "text-ink-700"}`}>{value}</div>
    </div>
  );
}
