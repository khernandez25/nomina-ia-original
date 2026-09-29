"use client";

import { useEffect, useMemo, useState } from "react";
import { Gavel, Search, X, ChevronLeft, User, FileText } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, EmptyState, SectionHeader } from "@/components/ui";
import { api, ApiError, fmtCOP, fmtDate } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Persona { id: string; cedula: string; tipo_documento: string; nombres: string; apellidos: string; }
interface Vinculacion { id: string; persona_id: string; }
interface Embargo {
  id: string; vinculacion_id: string; categoria: string; estado: string;
  monto_total: number; monto_pagado: number; cuota_mensual_fija: number | null;
  numero_proceso: string; despacho: string; fecha_auto: string;
  incluye_primas: boolean; incluye_liquidacion: boolean; demandante_nombre: string | null;
}
interface Pago { periodo_id: string; monto_aplicado: number; fecha: string | null; }
interface EstadoCuenta {
  embargo: Embargo; monto_total: number; total_pagado: number;
  saldo_pendiente: number; porcentaje_avance: number; pagos: Pago[];
}

type Paso = "empleado" | "embargo" | "detalle";

export default function EstadoCuentaEmbargoPage() {
  const { ready, user } = useAuth();
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [vinculaciones, setVinculaciones] = useState<Vinculacion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [paso, setPaso] = useState<Paso>("empleado");
  const [selectedPersona, setSelectedPersona] = useState<Persona | null>(null);
  const [embargosEmpleado, setEmbargosEmpleado] = useState<Embargo[]>([]);
  const [loadingEmbargos, setLoadingEmbargos] = useState(false);
  const [estadoCuenta, setEstadoCuenta] = useState<EstadoCuenta | null>(null);
  const [loadingEC, setLoadingEC] = useState(false);

  useEffect(() => {
    if (!ready || !user) return;
    (async () => {
      try {
        const [ps, vs] = await Promise.all([
          api<Persona[]>("/api/v1/maestros/personas?limit=500"),
          api<Vinculacion[]>("/api/v1/maestros/vinculaciones"),
        ]);
        setPersonas(ps); setVinculaciones(vs);
      } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
      finally { setLoading(false); }
    })();
  }, [ready, user]);

  const personasFiltradas = useMemo(() => {
    if (!busqueda.trim()) return personas;
    const q = busqueda.toLowerCase();
    return personas.filter((p) => p.cedula.includes(q) || p.nombres.toLowerCase().includes(q) || p.apellidos.toLowerCase().includes(q));
  }, [personas, busqueda]);

  if (!ready || !user) return null;

  const seleccionarEmpleado = async (persona: Persona) => {
    setSelectedPersona(persona);
    setLoadingEmbargos(true);
    try {
      const vincs = vinculaciones.filter((v) => v.persona_id === persona.id);
      const all: Embargo[] = [];
      for (const v of vincs) {
        const es = await api<Embargo[]>(`/api/v1/embargos?vinculacion_id=${v.id}`);
        all.push(...es);
      }
      setEmbargosEmpleado(all);
      setPaso("embargo");
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
    finally { setLoadingEmbargos(false); }
  };

  const seleccionarEmbargo = async (embargo: Embargo) => {
    setLoadingEC(true);
    try {
      const ec = await api<EstadoCuenta>(`/api/v1/embargos/${embargo.id}/estado-cuenta`);
      setEstadoCuenta(ec);
      setPaso("detalle");
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
    finally { setLoadingEC(false); }
  };

  const volver = () => {
    if (paso === "detalle") { setPaso("embargo"); setEstadoCuenta(null); }
    else if (paso === "embargo") { setPaso("empleado"); setEmbargosEmpleado([]); setSelectedPersona(null); }
  };

  return (
    <AppShell>
      <SectionHeader eyebrow="Embargos" title={<>Estado de<br /><span className="italic text-terracotta-600">cuenta</span></>} description="Consulta pagos y saldo de embargos por empleado." />
      {error && <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">{error}</div>}

      {paso !== "empleado" && (
        <div className="flex items-center gap-2 mb-6 text-sm">
          <button onClick={() => { setPaso("empleado"); setSelectedPersona(null); setEmbargosEmpleado([]); setEstadoCuenta(null); }} className="text-terracotta-600 hover:underline">Empleados</button>
          {selectedPersona && (
            <><span className="text-ink-400">/</span><button onClick={() => { if (paso === "detalle") volver(); }} className={paso === "detalle" ? "text-terracotta-600 hover:underline" : "text-ink-700"}>{selectedPersona.nombres} {selectedPersona.apellidos}</button></>
          )}
          {estadoCuenta && paso === "detalle" && (
            <><span className="text-ink-400">/</span><span className="text-ink-700">Proceso {estadoCuenta.embargo.numero_proceso}</span></>
          )}
        </div>
      )}

      {paso === "empleado" && (
        <>
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 bg-ink-900 text-cream-50 flex items-center justify-center font-mono text-sm font-bold">1</div>
            <div className="text-[11px] uppercase tracking-[0.18em] text-ink-500 font-semibold">Seleccionar empleado</div>
          </div>
          <div className="relative mb-5 max-w-lg">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
            <input type="text" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por cedula o nombre..."
              className="w-full bg-cream-50 border border-cream-300 pl-10 pr-10 py-2.5 text-ink-900 placeholder-ink-400 outline-none focus:border-ink-900 text-sm" />
            {busqueda && <button onClick={() => setBusqueda("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400"><X size={14} /></button>}
          </div>
          {loading ? <div className="h-32 skeleton" /> : personasFiltradas.length === 0 ? <EmptyState title="Sin resultados" /> : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {personasFiltradas.slice(0, 30).map((p) => (
                <button key={p.id} onClick={() => seleccionarEmpleado(p)} className="text-left p-5 border-2 border-cream-300 bg-cream-50 hover:border-ink-900 transition-all">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-ink-100 flex items-center justify-center"><User size={18} className="text-ink-500" /></div>
                    <div>
                      <div className="font-display text-lg text-ink-900 leading-tight">{p.nombres} {p.apellidos}</div>
                      <div className="text-[10px] text-ink-400 font-mono mt-0.5">{p.tipo_documento} {p.cedula}</div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {paso === "embargo" && selectedPersona && (
        <>
          <div className="flex items-center gap-3 mb-4">
            <button onClick={volver} className="w-8 h-8 border border-cream-300 flex items-center justify-center hover:bg-cream-100"><ChevronLeft size={16} className="text-ink-500" /></button>
            <div className="w-8 h-8 bg-ink-900 text-cream-50 flex items-center justify-center font-mono text-sm font-bold">2</div>
            <div className="text-[11px] uppercase tracking-[0.18em] text-ink-500 font-semibold">Embargos de {selectedPersona.nombres} {selectedPersona.apellidos}</div>
          </div>
          {loadingEmbargos ? <div className="h-32 skeleton" /> : embargosEmpleado.length === 0 ? <EmptyState title="Sin embargos" description="Este empleado no tiene embargos registrados." /> : (
            <div className="space-y-3">
              {embargosEmpleado.map((e) => {
                const progreso = e.monto_total > 0 ? Math.round((e.monto_pagado / e.monto_total) * 100) : 0;
                return (
                  <button key={e.id} onClick={() => seleccionarEmbargo(e)} className="w-full text-left">
                    <Card className="p-6 hover:shadow-lift transition-all border-2 border-transparent hover:border-ink-900">
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex items-start gap-4">
                          <div className="w-11 h-11 bg-ink-900 text-cream-50 flex items-center justify-center"><Gavel size={18} /></div>
                          <div>
                            <Badge tone={e.estado === "ACTIVO" ? "info" : e.estado === "CUMPLIDO" ? "success" : "warn"} className="mb-1">{e.estado}</Badge>
                            <div className="font-display text-xl text-ink-900">{e.categoria.replace(/_/g, " ")}</div>
                            <div className="text-[11px] text-ink-400 font-mono">Proceso {e.numero_proceso}</div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-display text-2xl text-ink-900 num">{fmtCOP(e.monto_total)}</div>
                          <div className="text-xs text-ink-500">Pagado: {fmtCOP(e.monto_pagado)}</div>
                        </div>
                      </div>
                      <div className="mt-3">
                        <div className="flex items-center justify-between mb-1.5">
                          <span className="text-[10px] text-ink-500 font-mono">{fmtCOP(e.monto_pagado)} / {fmtCOP(e.monto_total)}</span>
                          <span className="text-[10px] text-ink-500 font-mono">{progreso}%</span>
                        </div>
                        <div className="h-2 bg-cream-200 overflow-hidden"><div className="h-full bg-jade-500" style={{ width: `${progreso}%` }} /></div>
                      </div>
                    </Card>
                  </button>
                );
              })}
            </div>
          )}
        </>
      )}

      {paso === "detalle" && estadoCuenta && selectedPersona && (
        <>
          <div className="flex items-center gap-3 mb-6">
            <button onClick={volver} className="w-8 h-8 border border-cream-300 flex items-center justify-center hover:bg-cream-100"><ChevronLeft size={16} className="text-ink-500" /></button>
            <div className="w-8 h-8 bg-terracotta-600 text-cream-50 flex items-center justify-center"><FileText size={16} /></div>
            <div className="text-[11px] uppercase tracking-[0.18em] text-terracotta-600 font-semibold">Estado de cuenta</div>
          </div>
          {loadingEC ? <div className="h-64 skeleton" /> : (
            <>
              <Card className="p-7 mb-6">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.14em] text-ink-400 font-semibold mb-1">Empleado</div>
                    <div className="font-display text-2xl text-ink-900">{selectedPersona.nombres} {selectedPersona.apellidos}</div>
                    <div className="text-sm text-ink-500 font-mono">{selectedPersona.tipo_documento} {selectedPersona.cedula}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] uppercase tracking-[0.14em] text-ink-400 font-semibold mb-1">Embargo</div>
                    <div className="font-display text-xl text-ink-900">{estadoCuenta.embargo.categoria.replace(/_/g, " ")}</div>
                    <div className="text-sm text-ink-500 font-mono">Proceso {estadoCuenta.embargo.numero_proceso}</div>
                    {estadoCuenta.embargo.demandante_nombre && <div className="text-sm text-ink-500 mt-1">Demandante: {estadoCuenta.embargo.demandante_nombre}</div>}
                  </div>
                </div>
              </Card>

              <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-cream-300 border border-cream-300 mb-6">
                <div className="bg-cream-50 p-5">
                  <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-1">Monto total</div>
                  <div className="font-display text-2xl text-ink-900 num">{fmtCOP(estadoCuenta.monto_total)}</div>
                </div>
                <div className="bg-cream-50 p-5">
                  <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-1">Total pagado</div>
                  <div className="font-display text-2xl text-jade-600 num">{fmtCOP(estadoCuenta.total_pagado)}</div>
                </div>
                <div className="bg-cream-50 p-5">
                  <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-1">Saldo pendiente</div>
                  <div className="font-display text-2xl text-terracotta-600 num">{fmtCOP(estadoCuenta.saldo_pendiente)}</div>
                </div>
                <div className="bg-cream-50 p-5">
                  <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-1">Avance</div>
                  <div className="font-display text-2xl text-ink-900">{estadoCuenta.porcentaje_avance}%</div>
                  <div className="mt-2 h-2 bg-cream-200 overflow-hidden"><div className="h-full bg-jade-500" style={{ width: `${estadoCuenta.porcentaje_avance}%` }} /></div>
                </div>
              </div>

              <Card className="overflow-hidden">
                <div className="px-5 py-3 bg-cream-100 rule-bottom flex items-center justify-between">
                  <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold">Historial de pagos</div>
                  <div className="text-[11px] text-ink-400 font-mono">{estadoCuenta.pagos.length} pagos</div>
                </div>
                {estadoCuenta.pagos.length === 0 ? (
                  <div className="p-8 text-center text-sm text-ink-400">Sin pagos registrados</div>
                ) : (
                  <table className="w-full">
                    <thead className="bg-cream-100 rule-bottom">
                      <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-ink-500">
                        <th className="px-5 py-3 font-semibold">#</th>
                        <th className="px-5 py-3 font-semibold">Fecha</th>
                        <th className="px-5 py-3 font-semibold text-right">Monto</th>
                        <th className="px-5 py-3 font-semibold text-right">Acumulado</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-cream-200">
                      {estadoCuenta.pagos.map((p, i) => {
                        const acum = estadoCuenta.pagos.slice(0, i + 1).reduce((a, x) => a + x.monto_aplicado, 0);
                        return (
                          <tr key={i} className="hover:bg-cream-100/50">
                            <td className="px-5 py-2.5 font-mono text-sm text-ink-500">{i + 1}</td>
                            <td className="px-5 py-2.5 text-sm text-ink-700">{p.fecha ? fmtDate(p.fecha) : "—"}</td>
                            <td className="px-5 py-2.5 font-mono text-sm text-ink-900 text-right num">{fmtCOP(p.monto_aplicado)}</td>
                            <td className="px-5 py-2.5 font-mono text-sm text-ink-500 text-right num">{fmtCOP(acum)}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-cream-100 rule-top">
                        <td colSpan={2} className="px-5 py-3 text-sm text-ink-500 font-mono">{estadoCuenta.pagos.length} pagos</td>
                        <td className="px-5 py-3 text-right font-mono text-sm font-semibold text-ink-900 num">{fmtCOP(estadoCuenta.total_pagado)}</td>
                        <td className="px-5 py-3" />
                      </tr>
                    </tfoot>
                  </table>
                )}
              </Card>
            </>
          )}
        </>
      )}
    </AppShell>
  );
}
