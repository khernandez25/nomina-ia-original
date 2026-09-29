"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Play, CheckCircle, AlertTriangle, Search, X } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, SectionHeader } from "@/components/ui";
import { api, ApiError, fmtCOP } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Persona { id: string; cedula: string; nombres: string; apellidos: string; }
interface VinculacionRef { id: string; persona_id: string; }

interface Snapshot {
  vinculacion_id: string;
  cedula: string;
  nombres: string;
  apellidos: string;
  cargo: string;
  salario_base: number;
  conceptos: Record<string, number>;
  total_devengos: number;
  total_deducciones: number;
  neto: number;
}

interface ErrorCalculo {
  vinculacion_id: string;
  concepto: string;
  mensaje: string;
}

interface PreNominaResult {
  periodo_id: string;
  estado: string;
  n_empleados: number;
  n_errores: number;
  n_snapshots_persistidos: number;
  total_devengos: number;
  total_deducciones: number;
  total_neto: number;
  conceptos_evaluados: string[];
  snapshots: Snapshot[];
  errores: ErrorCalculo[];
}

export default function PreNominaPage() {
  const params = useParams<{ id: string }>();
  const { ready, user } = useAuth();
  const [result, setResult] = useState<PreNominaResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [detalle, setDetalle] = useState<string | null>(null);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [vinculaciones, setVinculaciones] = useState<VinculacionRef[]>([]);

  useEffect(() => {
    if (!ready || !user) return;
    Promise.all([
      api<Persona[]>("/api/v1/maestros/personas?limit=500"),
      api<VinculacionRef[]>("/api/v1/maestros/vinculaciones"),
    ]).then(([ps, vs]) => { setPersonas(ps); setVinculaciones(vs); }).catch(() => {});
  }, [ready, user]);

  const empleadoOf = (vinculacionId: string) => {
    const vinc = vinculaciones.find((v) => v.id === vinculacionId);
    const p = vinc ? personas.find((pp) => pp.id === vinc.persona_id) : undefined;
    return p ? `${p.nombres} ${p.apellidos} · ${p.cedula}` : vinculacionId.slice(0, 8);
  };

  if (!ready || !user) return null;

  const ejecutar = async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await api<PreNominaResult>(`/api/v1/periodos/${params.id}/ejecutar-prenomina`, { method: "POST" });
      setResult(r);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Error ejecutando pre-nómina");
    } finally {
      setLoading(false);
    }
  };

  const filtered = result?.snapshots.filter((s) => {
    if (!busqueda.trim()) return true;
    const q = busqueda.toLowerCase();
    return s.cedula.includes(q) || s.nombres.toLowerCase().includes(q) || s.apellidos.toLowerCase().includes(q);
  }) ?? [];

  return (
    <AppShell>
      <Link
        href={`/periodos/${params.id}`}
        className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-ink-500 hover:text-ink-900 mb-6 transition-colors"
      >
        <ArrowLeft size={14} /> Volver al período
      </Link>

      <SectionHeader
        eyebrow="Período seleccionado"
        title={<>Pre-liquidación<br /><span className="italic text-terracotta-600">de nómina</span></>}
        description="Ejecuta el motor de conceptos para todos los empleados activos del tipo de nómina. Calcula devengados, deducciones y neto por empleado."
        action={
          !result ? (
            <Button onClick={ejecutar} loading={loading} size="lg">
              <Play size={18} /> Ejecutar pre-nómina
            </Button>
          ) : (
            <Badge tone={result.n_errores === 0 ? "success" : "warn"}>
              {result.estado}
            </Badge>
          )
        }
      />

      {error && (
        <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">{error}</div>
      )}

      {!result && !loading && (
        <Card className="p-16 text-center">
          <Play size={48} className="text-ink-400 mx-auto mb-4" />
          <div className="font-display text-2xl text-ink-900 mb-2">Listo para ejecutar</div>
          <div className="text-sm text-ink-500 max-w-lg mx-auto">
            La pre-liquidación calcula los conceptos configurados para el tipo de nómina de este período
            contra todos los empleados activos. Los resultados se persisten como snapshots inmutables.
          </div>
        </Card>
      )}

      {loading && (
        <Card className="p-16 text-center">
          <div className="inline-block h-8 w-8 rounded-full border-4 border-ink-900 border-t-transparent animate-spin mb-4" />
          <div className="font-display text-2xl text-ink-900">Calculando...</div>
          <div className="text-sm text-ink-500 mt-2">Ejecutando motor de conceptos para todos los empleados</div>
        </Card>
      )}

      {result && (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-px bg-cream-300 border border-cream-300 mb-8">
            <Kpi label="Empleados" value={String(result.n_empleados)} />
            <Kpi label="Total devengados" value={fmtCOP(result.total_devengos)} accent />
            <Kpi label="Total deducciones" value={fmtCOP(result.total_deducciones)} />
            <Kpi label="Total neto a pagar" value={fmtCOP(result.total_neto)} accent />
            <Kpi label="Errores" value={String(result.n_errores)} danger={result.n_errores > 0} />
          </div>

          {/* Conceptos evaluados */}
          <div className="flex flex-wrap gap-2 mb-6">
            {result.conceptos_evaluados.map((c) => (
              <Badge key={c} tone="info">{c}</Badge>
            ))}
          </div>

          {/* Errores */}
          {result.errores.length > 0 && (
            <Card className="p-5 mb-6 border-l-4 border-l-terracotta-600">
              <div className="flex items-center gap-2 text-terracotta-700 mb-3">
                <AlertTriangle size={18} />
                <span className="text-[11px] uppercase tracking-[0.14em] font-semibold">{result.errores.length} errores de cálculo</span>
              </div>
              {result.errores.map((e, i) => (
                <div key={i} className="text-xs text-ink-700 py-1">
                  <span className="font-medium">{empleadoOf(e.vinculacion_id)}</span> · {e.concepto}: {e.mensaje}
                </div>
              ))}
            </Card>
          )}

          {/* Búsqueda */}
          <div className="relative mb-4">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por cédula o nombre..."
              className="w-full bg-cream-50 border border-cream-300 pl-10 pr-10 py-2.5 text-ink-900 placeholder-ink-400 outline-none focus:border-ink-900 text-sm max-w-md"
            />
            {busqueda && <button onClick={() => setBusqueda("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400"><X size={14} /></button>}
          </div>

          {/* Tabla de empleados */}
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
                  <th className="px-4 py-3 font-semibold"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-300">
                {filtered.map((s) => (
                  <>
                    <tr key={s.vinculacion_id} className="hover:bg-cream-100/50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="text-sm text-ink-900 font-medium">{s.nombres} {s.apellidos}</div>
                        <div className="text-[10px] text-ink-400 font-mono">CC {s.cedula}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-500">{s.cargo}</td>
                      <td className="px-4 py-3 text-right font-mono text-sm text-ink-700 num">{fmtCOP(s.salario_base)}</td>
                      <td className="px-4 py-3 text-right font-mono text-sm text-jade-600 num">{fmtCOP(s.total_devengos)}</td>
                      <td className="px-4 py-3 text-right font-mono text-sm text-terracotta-600 num">{fmtCOP(s.total_deducciones)}</td>
                      <td className="px-4 py-3 text-right font-mono text-sm font-semibold text-ink-900 num">{fmtCOP(s.neto)}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          onClick={() => setDetalle(detalle === s.vinculacion_id ? null : s.vinculacion_id)}
                          className="text-[10px] text-terracotta-600 underline mr-3"
                        >
                          {detalle === s.vinculacion_id ? "Cerrar" : "Detalle"}
                        </button>
                        <Link
                          href={`/periodos/${params.id}/prenomina/${s.vinculacion_id}/desprendible`}
                          className="text-[10px] text-ink-500 underline"
                        >
                          Desprendible
                        </Link>
                      </td>
                    </tr>
                    {detalle === s.vinculacion_id && (
                      <tr key={`det-${s.vinculacion_id}`}>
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
                  </>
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
        </>
      )}
    </AppShell>
  );
}

function Kpi({ label, value, accent, danger }: { label: string; value: string; accent?: boolean; danger?: boolean }) {
  return (
    <div className="bg-cream-50 p-5">
      <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-1.5">{label}</div>
      <div className={`font-display text-2xl num leading-none ${danger ? "text-terracotta-600" : accent ? "text-ink-900" : "text-ink-700"}`}>
        {value}
      </div>
    </div>
  );
}
