"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, Gavel, Search, X } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, EmptyState, Input, Select, SectionHeader } from "@/components/ui";
import { EmpleadoPicker } from "@/components/empleado-picker";
import { api, ApiError, fmtCOP, fmtDate } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Embargo {
  id: string;
  vinculacion_id: string;
  categoria: string;
  estado: string;
  monto_total: number;
  monto_pagado: number;
  cuota_mensual_fija: number | null;
  cuenta_judicial: string;
  numero_proceso: string;
  despacho: string;
  fecha_auto: string;
  oficio_digital_hash: string;
  incluye_primas: boolean;
  incluye_liquidacion: boolean;
  juzgado_id: string | null;
  demandante_nombre: string | null;
}

interface Juzgado { id: string; nombre: string; ciudad: string; tipo: string; }
interface Persona { id: string; cedula: string; tipo_documento: string; nombres: string; apellidos: string; }
interface Vinculacion { id: string; persona_id: string; }

interface EmbargoEnriquecido extends Embargo { persona: Persona | null; }

const ESTADO_TONE: Record<string, "neutral" | "info" | "warn" | "success" | "danger"> = {
  REGISTRADO: "neutral", ACTIVO: "info", SUSPENDIDO: "warn", TERMINADO: "success", CUMPLIDO: "success",
};

export default function EmbargosPage() {
  const { ready, user } = useAuth();
  const [embargos, setEmbargos] = useState<Embargo[]>([]);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [vinculaciones, setVinculaciones] = useState<Vinculacion[]>([]);
  const [juzgados, setJuzgados] = useState<Juzgado[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [filtroEstado, setFiltroEstado] = useState("ALL");
  const [nuevaVincId, setNuevaVincId] = useState("");

  const load = async () => {
    setLoading(true);
    try {
      const [es, ps, vs, js] = await Promise.all([
        api<Embargo[]>("/api/v1/embargos"),
        api<Persona[]>("/api/v1/maestros/personas?limit=500"),
        api<Vinculacion[]>("/api/v1/maestros/vinculaciones"),
        api<Juzgado[]>("/api/v1/juzgados"),
      ]);
      setEmbargos(es); setPersonas(ps); setVinculaciones(vs); setJuzgados(js);
    } catch (e) { setError(e instanceof ApiError ? e.message : "Error de conexión con el servidor"); }
    finally { setLoading(false); }
  };
  useEffect(() => { if (ready && user) load(); }, [ready, user]);

  const enriched: EmbargoEnriquecido[] = useMemo(() => {
    return embargos.map((e) => {
      const vinc = vinculaciones.find((v) => v.id === e.vinculacion_id);
      const persona = vinc ? personas.find((p) => p.id === vinc.persona_id) ?? null : null;
      return { ...e, persona };
    });
  }, [embargos, personas, vinculaciones]);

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
      r = r.filter((e) =>
        (e.persona?.cedula ?? "").includes(q) ||
        (e.persona?.nombres ?? "").toLowerCase().includes(q) ||
        (e.persona?.apellidos ?? "").toLowerCase().includes(q) ||
        e.numero_proceso.toLowerCase().includes(q) ||
        e.despacho.toLowerCase().includes(q)
      );
    }
    if (filtroEstado !== "ALL") r = r.filter((e) => e.estado === filtroEstado);
    return r;
  }, [enriched, busqueda, filtroEstado]);

  if (!ready || !user) return null;

  const cambiarEstado = async (id: string, estado: string) => {
    try { await api(`/api/v1/embargos/${id}/estado`, { method: "PATCH", json: { estado } }); load(); }
    catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };

  return (
    <AppShell>
      <SectionHeader
        eyebrow="Novedades · M11"
        title={<>Embargos <span className="italic text-terracotta-600">judiciales</span></>}
        description={`${embargos.length} embargos registrados. Busca por cédula, nombre, proceso o despacho.`}
        action={<Button onClick={() => setShowForm((s) => !s)}><Plus size={16} /> Registrar</Button>}
      />
      {error && <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">{error}</div>}

      {showForm && (
        <Card className="mb-6 p-7">
          <div className="text-[11px] uppercase tracking-[0.18em] text-terracotta-600 font-semibold mb-4">Registrar embargo</div>
          <form onSubmit={async (e) => { e.preventDefault(); const fd = new FormData(e.currentTarget);
            if (!fd.get("vinculacion_id")) { setError("Selecciona un empleado de la lista."); return; }
            try {
            await api("/api/v1/embargos", { method: "POST", json: {
              vinculacion_id: fd.get("vinculacion_id"),
              categoria: fd.get("categoria"),
              monto_total: parseFloat(fd.get("monto_total") as string),
              cuota_mensual_fija: fd.get("cuota_fija") ? parseFloat(fd.get("cuota_fija") as string) : null,
              cuenta_judicial: fd.get("cuenta_judicial"),
              numero_proceso: fd.get("numero_proceso"),
              despacho: fd.get("despacho"),
              fecha_auto: fd.get("fecha_auto"),
              oficio_digital_hash: fd.get("hash"),
              incluye_primas: fd.get("incluye_primas") === "on",
              incluye_liquidacion: fd.get("incluye_liquidacion") === "on",
              juzgado_id: fd.get("juzgado_id") || null,
              demandante_nombre: fd.get("demandante_nombre") || null,
            }}); setShowForm(false); setNuevaVincId(""); load();
          } catch (err) { setError(err instanceof ApiError ? err.message : "Ocurrió un error inesperado. Intenta de nuevo."); }}} className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <EmpleadoPicker label="Empleado" name="vinculacion_id" options={empleadoOptions} value={nuevaVincId} onChange={setNuevaVincId} required />
            <Select label="Categoría" name="categoria" options={[
              { value: "ALIMENTOS_MENORES", label: "Alimentos menores" },
              { value: "ALIMENTOS_OTROS", label: "Alimentos otros" },
              { value: "COOPERATIVAS", label: "Cooperativas" },
              { value: "ORDINARIO", label: "Ordinario" },
            ]} />
            <Input label="Monto total" name="monto_total" type="number" required />
            <Input label="Cuota fija (opc)" name="cuota_fija" type="number" />
            <Input label="Cuenta judicial" name="cuenta_judicial" required />
            <Input label="Numero proceso" name="numero_proceso" required />
            <Select label="Juzgado" name="juzgado_id" options={[
              { value: "", label: "-- Seleccionar juzgado --" },
              ...juzgados.map((j) => ({ value: j.id, label: `${j.nombre} — ${j.ciudad} (${j.tipo})` })),
            ]} />
            <Input label="Despacho" name="despacho" required />
            <Input label="Fecha auto" name="fecha_auto" type="date" required />
            <Input label="Nombre del demandante" name="demandante_nombre" />
            <div className="md:col-span-3"><Input label="Hash SHA-256 oficio" name="hash" required className="font-mono text-xs" /></div>
            <div className="md:col-span-3 flex gap-6 pt-1">
              <label className="flex items-center gap-2 text-sm text-ink-700 cursor-pointer">
                <input type="checkbox" name="incluye_primas" className="w-4 h-4 accent-terracotta-600" />
                Incluir descuento en primas de servicios
              </label>
              <label className="flex items-center gap-2 text-sm text-ink-700 cursor-pointer">
                <input type="checkbox" name="incluye_liquidacion" className="w-4 h-4 accent-terracotta-600" />
                Incluir descuento en liquidacion definitiva
              </label>
            </div>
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
            placeholder="Buscar por cédula, nombre, proceso o despacho…"
            className="w-full bg-cream-50 border border-cream-300 pl-10 pr-10 py-2.5 text-ink-900 placeholder-ink-400 outline-none focus:border-ink-900 text-sm" />
          {busqueda && <button onClick={() => setBusqueda("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-900"><X size={14} /></button>}
        </div>
        <Select label="" value={filtroEstado} onChange={(e) => setFiltroEstado(e.target.value)} options={[
          { value: "ALL", label: "Todos los estados" },
          { value: "REGISTRADO", label: "Registrado" },
          { value: "ACTIVO", label: "Activo" },
          { value: "SUSPENDIDO", label: "Suspendido" },
          { value: "CUMPLIDO", label: "Cumplido" },
        ]} />
      </div>

      {(busqueda || filtroEstado !== "ALL") && (
        <div className="flex items-center gap-3 mb-4">
          <span className="text-[11px] text-ink-500 font-mono">{filtered.length} de {enriched.length}</span>
          <button onClick={() => { setBusqueda(""); setFiltroEstado("ALL"); }} className="text-[11px] text-terracotta-600 underline">Limpiar</button>
        </div>
      )}

      {loading ? <div className="h-32 skeleton" /> : filtered.length === 0 ? (
        <EmptyState title="Sin embargos" />
      ) : (
        <div className="space-y-4">
          {filtered.map((e) => (
            <Card key={e.id} className="p-6">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 bg-terracotta-600 text-cream-50 flex items-center justify-center"><Gavel size={18} /></div>
                  <div>
                    <Badge tone={ESTADO_TONE[e.estado] ?? "neutral"} className="mb-1">{e.estado}</Badge>
                    <div className="font-display text-xl text-ink-900">{e.categoria.replace(/_/g, " ")}</div>
                    <div className="text-[11px] text-ink-400 font-mono mt-0.5">Proceso {e.numero_proceso} · {e.despacho}</div>
                    {e.demandante_nombre && (
                      <div className="text-[11px] text-ink-500 mt-0.5">Demandante: {e.demandante_nombre}</div>
                    )}
                    {(e.incluye_primas || e.incluye_liquidacion) && (
                      <div className="flex gap-2 mt-1">
                        {e.incluye_primas && <Badge tone="warn">Incluye primas</Badge>}
                        {e.incluye_liquidacion && <Badge tone="warn">Incluye liquidacion</Badge>}
                      </div>
                    )}
                    {/* Nombre de la persona */}
                    {e.persona ? (
                      <Link href={`/maestros/${e.persona.id}`} className="group/link block mt-1.5">
                        <span className="text-sm font-semibold text-ink-900 group-hover/link:text-terracotta-600 transition-colors">
                          {e.persona.nombres} {e.persona.apellidos}
                        </span>
                        <span className="text-[11px] text-ink-400 font-mono ml-2">
                          {e.persona.tipo_documento} {e.persona.cedula}
                        </span>
                      </Link>
                    ) : (
                      <div className="text-[11px] text-ink-400 font-mono mt-1">Vinc. {e.vinculacion_id.slice(0, 8)}</div>
                    )}
                    <div className="text-xs text-ink-500 mt-1">Auto {fmtDate(e.fecha_auto)}</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-display text-2xl text-ink-900 num">{fmtCOP(e.monto_total)}</div>
                  <div className="text-xs text-ink-500">Pagado: {fmtCOP(e.monto_pagado)}</div>
                  {e.cuota_mensual_fija != null && <div className="text-xs text-ink-400 font-mono">Cuota: {fmtCOP(e.cuota_mensual_fija)}</div>}
                </div>
              </div>

              <div className="flex gap-2 mt-3">
                {e.estado === "REGISTRADO" && <Button size="sm" variant="secondary" onClick={() => cambiarEstado(e.id, "ACTIVO")}>Activar</Button>}
                {e.estado === "ACTIVO" && <Button size="sm" variant="secondary" onClick={() => cambiarEstado(e.id, "SUSPENDIDO")}>Suspender</Button>}
                {e.estado === "ACTIVO" && <Button size="sm" onClick={() => cambiarEstado(e.id, "CUMPLIDO")}>Marcar cumplido</Button>}
                {e.estado === "SUSPENDIDO" && <Button size="sm" variant="secondary" onClick={() => cambiarEstado(e.id, "ACTIVO")}>Reactivar</Button>}
              </div>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
