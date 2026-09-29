"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, CreditCard, Search, X } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, EmptyState, Input, Select, SectionHeader } from "@/components/ui";
import { EmpleadoPicker } from "@/components/empleado-picker";
import { api, ApiError, fmtCOP, fmtDate } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Libranza {
  id: string;
  vinculacion_id: string;
  numero_operadora: string;
  operadora_nombre: string;
  tipo_cuota: string;
  valor_cuota: number;
  cuotas_totales: number;
  cuotas_pagadas: number;
  fecha_primera_cuota: string;
  periodicidad: string;
  estado: string;
  fecha_registro: string;
}

interface Persona { id: string; cedula: string; tipo_documento: string; nombres: string; apellidos: string; }
interface Vinculacion { id: string; persona_id: string; }

interface LibranzaEnriquecida extends Libranza { persona: Persona | null; }

export default function LibranzasPage() {
  const { ready, user } = useAuth();
  const [libranzas, setLibranzas] = useState<Libranza[]>([]);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [vinculaciones, setVinculaciones] = useState<Vinculacion[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("ALL");
  const [nuevaVincId, setNuevaVincId] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const [ls, ps, vs] = await Promise.all([
        api<Libranza[]>("/api/v1/libranzas"),
        api<Persona[]>("/api/v1/maestros/personas?limit=500"),
        api<Vinculacion[]>("/api/v1/maestros/vinculaciones"),
      ]);
      setLibranzas(ls); setPersonas(ps); setVinculaciones(vs);
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
    finally { setLoading(false); }
  };
  useEffect(() => { if (ready && user) load(); }, [ready, user]);

  const enriched: LibranzaEnriquecida[] = useMemo(() => {
    return libranzas.map((l) => {
      const vinc = vinculaciones.find((v) => v.id === l.vinculacion_id);
      const persona = vinc ? personas.find((p) => p.id === vinc.persona_id) ?? null : null;
      return { ...l, persona };
    });
  }, [libranzas, personas, vinculaciones]);

  const empleadoOptions = useMemo(() => {
    return vinculaciones
      .map((v) => {
        const p = personas.find((pp) => pp.id === v.persona_id);
        return p ? { vinculacion_id: v.id, cedula: p.cedula, nombres: p.nombres, apellidos: p.apellidos } : null;
      })
      .filter((o): o is NonNullable<typeof o> => o !== null);
  }, [vinculaciones, personas]);

  const filtered = useMemo(() => {
    let r = enriched;
    if (busqueda.trim()) {
      const q = busqueda.toLowerCase();
      r = r.filter((l) =>
        (l.persona?.cedula ?? "").includes(q) ||
        (l.persona?.nombres ?? "").toLowerCase().includes(q) ||
        (l.persona?.apellidos ?? "").toLowerCase().includes(q) ||
        l.operadora_nombre.toLowerCase().includes(q) ||
        l.numero_operadora.toLowerCase().includes(q)
      );
    }
    if (filtroEstado !== "ALL") r = r.filter((l) => l.estado === filtroEstado);
    return r;
  }, [enriched, busqueda, filtroEstado]);

  if (!ready || !user) return null;

  const cambiarEstado = async (id: string, estado: string) => {
    try { await api(`/api/v1/libranzas/${id}/estado`, { method: "PATCH", json: { estado } }); load(); }
    catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };

  return (
    <AppShell>
      <SectionHeader
        eyebrow="Novedades · M10"
        title={<>Libranzas<br /><span className="italic text-terracotta-600">Ley 1527/2012</span></>}
        description={`${libranzas.length} libranzas registradas. Busca por cédula, nombre u operadora.`}
        action={<Button onClick={() => setShowForm((s) => !s)}><Plus size={16} /> Registrar</Button>}
      />
      {error && <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">{error}</div>}

      {showForm && (
        <Card className="mb-6 p-7">
          <div className="text-[11px] uppercase tracking-[0.18em] text-terracotta-600 font-semibold mb-4">Registrar libranza</div>
          <form onSubmit={async (e) => { e.preventDefault(); const fd = new FormData(e.currentTarget);
            if (!fd.get("vinculacion_id")) { setError("Selecciona un empleado de la lista."); return; }
            try {
            await api("/api/v1/libranzas", { method: "POST", json: {
              vinculacion_id: fd.get("vinculacion_id"),
              numero_operadora: fd.get("numero_operadora"),
              operadora_nombre: fd.get("operadora_nombre"),
              tipo_cuota: fd.get("tipo_cuota"),
              valor_cuota: parseFloat(fd.get("valor_cuota") as string),
              cuotas_totales: parseInt(fd.get("cuotas_totales") as string),
              fecha_primera_cuota: fd.get("fecha_primera_cuota"),
              cuenta_bancaria: fd.get("cuenta_bancaria"),
              autorizacion_hash: fd.get("hash"),
              fecha_registro: fd.get("fecha_registro"),
            }}); setShowForm(false); setNuevaVincId(""); load();
          } catch (err) { setError(err instanceof ApiError ? err.message : "Ocurrió un error inesperado. Intenta de nuevo."); }}} className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <EmpleadoPicker label="Empleado" name="vinculacion_id" options={empleadoOptions} value={nuevaVincId} onChange={setNuevaVincId} required />
            <Input label="Operadora (nro.)" name="numero_operadora" required />
            <Input label="Nombre operadora" name="operadora_nombre" required />
            <Select label="Tipo cuota" name="tipo_cuota" options={[{ value: "FIJA", label: "Fija" }, { value: "VARIABLE", label: "Variable" }]} />
            <Input label="Valor cuota" name="valor_cuota" type="number" required />
            <Input label="Cuotas totales" name="cuotas_totales" type="number" required />
            <Input label="Fecha primera cuota" name="fecha_primera_cuota" type="date" required />
            <Input label="Cuenta bancaria destino" name="cuenta_bancaria" required />
            <Input label="Fecha registro" name="fecha_registro" type="date" required />
            <div className="md:col-span-3"><Input label="Hash SHA-256 autorización" name="hash" required className="font-mono text-xs" /></div>
            <div className="md:col-span-3 flex gap-3 pt-2">
              <Button type="submit">Registrar</Button>
              <Button type="button" variant="ghost" onClick={() => { setShowForm(false); setNuevaVincId(""); }}>Cancelar</Button>
            </div>
          </form>
        </Card>
      )}

      {/* Búsqueda + filtros */}
      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="flex-1 relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
          <input type="text" value={busqueda} onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por cédula, nombre u operadora…"
            className="w-full bg-cream-50 border border-cream-300 pl-10 pr-10 py-2.5 text-ink-900 placeholder-ink-400 outline-none focus:border-ink-900 text-sm" />
          {busqueda && <button onClick={() => setBusqueda("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-900"><X size={14} /></button>}
        </div>
        <Select label="" value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)} options={[
          { value: "ALL", label: "Todos los estados" },
          { value: "ACTIVA", label: "Activa" },
          { value: "SUSPENDIDA", label: "Suspendida" },
          { value: "TERMINADA", label: "Terminada" },
        ]} />
      </div>

      {(busqueda || filtroEstado !== "ALL") && (
        <div className="flex items-center gap-3 mb-4">
          <span className="text-[11px] text-ink-500 font-mono">{filtered.length} de {enriched.length}</span>
          <button onClick={() => { setBusqueda(""); setFiltroEstado("ALL"); }} className="text-[11px] text-terracotta-600 underline">Limpiar</button>
        </div>
      )}

      {loading ? <div className="h-32 skeleton" /> : filtered.length === 0 ? (
        <EmptyState title="Sin libranzas" />
      ) : (
        <div className="space-y-4">
          {filtered.map((l) => {
            const progreso = l.cuotas_totales > 0 ? Math.round((l.cuotas_pagadas / l.cuotas_totales) * 100) : 0;
            return (
              <Card key={l.id} className="p-6">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-start gap-4">
                    <div className="w-11 h-11 bg-ink-900 text-cream-50 flex items-center justify-center"><CreditCard size={18} /></div>
                    <div>
                      <Badge tone={l.estado === "ACTIVA" ? "info" : l.estado === "TERMINADA" ? "success" : "warn"} className="mb-1">{l.estado}</Badge>
                      <div className="font-display text-xl text-ink-900">{l.operadora_nombre}</div>
                      <div className="text-[11px] text-ink-400 font-mono mt-0.5">Nro. {l.numero_operadora}</div>
                      {/* Nombre de la persona */}
                      {l.persona ? (
                        <Link href={`/maestros/${l.persona.id}`} className="group/link block mt-1.5">
                          <span className="text-sm font-semibold text-ink-900 group-hover/link:text-terracotta-600 transition-colors">
                            {l.persona.nombres} {l.persona.apellidos}
                          </span>
                          <span className="text-[11px] text-ink-400 font-mono ml-2">
                            {l.persona.tipo_documento} {l.persona.cedula}
                          </span>
                        </Link>
                      ) : (
                        <div className="text-[11px] text-ink-400 font-mono mt-1">Vinc. {l.vinculacion_id.slice(0, 8)}</div>
                      )}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-display text-2xl text-ink-900 num">{fmtCOP(l.valor_cuota)}</div>
                    <div className="text-xs text-ink-500">{l.tipo_cuota} · {l.periodicidad}</div>
                  </div>
                </div>

                {/* Barra de progreso */}
                <div className="mt-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] text-ink-500 font-mono">{l.cuotas_pagadas} / {l.cuotas_totales} cuotas</span>
                    <span className="text-[10px] text-ink-500 font-mono">{progreso}%</span>
                  </div>
                  <div className="h-2 bg-cream-200 overflow-hidden">
                    <div className="h-full bg-jade-500 transition-all" style={{ width: `${progreso}%` }} />
                  </div>
                  <div className="text-[11px] text-ink-400 mt-2 font-mono">
                    Desde {fmtDate(l.fecha_primera_cuota)} · Total: {fmtCOP(l.valor_cuota * l.cuotas_totales)}
                  </div>
                </div>

                <div className="flex gap-2 mt-4">
                  {l.estado === "ACTIVA" && <Button size="sm" variant="secondary" onClick={() => cambiarEstado(l.id, "SUSPENDIDA")}>Suspender</Button>}
                  {l.estado === "ACTIVA" && <Button size="sm" onClick={() => cambiarEstado(l.id, "TERMINADA")}>Marcar terminada</Button>}
                  {l.estado === "SUSPENDIDA" && <Button size="sm" variant="secondary" onClick={() => cambiarEstado(l.id, "ACTIVA")}>Reactivar</Button>}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
