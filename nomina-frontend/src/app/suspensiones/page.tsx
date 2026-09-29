"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Search, X, Trash2, Ban, Clock } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, EmptyState, Input, Select, SectionHeader } from "@/components/ui";
import { api, ApiError, fmtDate } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Persona { id: string; cedula: string; nombres: string; apellidos: string; }
interface Vinculacion { id: string; persona_id: string; }
interface Periodo { id: string; tipo: string; fecha_inicio: string; fecha_fin: string; estado: string; }
interface Suspension { id: string; vinculacion_id: string; periodo_id: string; tipo: string; estado: string; dias: number; descripcion: string; }

export default function SuspensionesPage() {
  const { ready, user } = useAuth();
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [vinculaciones, setVinculaciones] = useState<Vinculacion[]>([]);
  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [suspensiones, setSuspensiones] = useState<Suspension[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [filtroPeriodo, setFiltroPeriodo] = useState("");
  const [busqueda, setBusqueda] = useState("");

  const load = async () => {
    try {
      const [ps, vs, pds, ss] = await Promise.all([
        api<Persona[]>("/api/v1/maestros/personas?limit=500"),
        api<Vinculacion[]>("/api/v1/maestros/vinculaciones"),
        api<Periodo[]>("/api/v1/periodos"),
        api<Suspension[]>("/api/v1/novedades/suspensiones"),
      ]);
      setPersonas(ps); setVinculaciones(vs); setPeriodos(pds); setSuspensiones(ss);
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
    finally { setLoading(false); }
  };
  useEffect(() => { if (ready && user) load(); }, [ready, user]);

  const personaDeVinc = (vincId: string) => {
    const v = vinculaciones.find(x => x.id === vincId);
    return v ? personas.find(p => p.id === v.persona_id) ?? null : null;
  };

  const filtered = useMemo(() => {
    let r = suspensiones;
    if (filtroPeriodo) r = r.filter(s => s.periodo_id === filtroPeriodo);
    if (busqueda.trim()) {
      const q = busqueda.toLowerCase();
      r = r.filter(s => {
        const p = personaDeVinc(s.vinculacion_id);
        return p && (p.cedula.includes(q) || p.nombres.toLowerCase().includes(q) || p.apellidos.toLowerCase().includes(q));
      });
    }
    return r;
  }, [suspensiones, filtroPeriodo, busqueda]);

  if (!ready || !user) return null;

  const crear = async (fd: FormData) => {
    try {
      await api("/api/v1/novedades/suspensiones", { method: "POST", json: {
        vinculacion_id: fd.get("vinculacion_id"),
        periodo_id: fd.get("periodo_id"),
        tipo: fd.get("tipo"),
        dias: parseInt(fd.get("dias") as string),
        descripcion: fd.get("descripcion") || "",
      }});
      setShowForm(false); load();
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };

  const eliminar = async (id: string) => {
    try {
      await api(`/api/v1/novedades/suspensiones/${id}`, { method: "DELETE" });
      load();
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };

  const totalDias = filtered.reduce((a, s) => a + s.dias, 0);

  return (
    <AppShell>
      <SectionHeader eyebrow="Novedades" title={<>Suspensiones y<br /><span className="italic text-terracotta-600">licencias</span></>}
        description="Registrar suspensiones, licencias no remuneradas y ausencias. Los dias se descuentan automaticamente de la pre-nomina."
        action={<Button onClick={() => setShowForm(s => !s)}><Plus size={16} /> Registrar</Button>} />
      {error && <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">{error}<button onClick={() => setError(null)} className="ml-3 underline">cerrar</button></div>}

      {showForm && (
        <Card className="mb-6 p-7">
          <div className="text-[11px] uppercase tracking-[0.18em] text-terracotta-600 font-semibold mb-4">Registrar novedad</div>
          <form onSubmit={e => { e.preventDefault(); crear(new FormData(e.currentTarget)); }} className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
              <label className="block text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-1">Empleado</label>
              <select name="vinculacion_id" required className="w-full bg-cream-50 border border-cream-300 px-3 py-2.5 text-sm text-ink-900 outline-none focus:border-ink-900">
                <option value="">-- Seleccionar --</option>
                {vinculaciones.map(v => {
                  const p = personas.find(x => x.id === v.persona_id);
                  return p ? <option key={v.id} value={v.id}>{p.nombres} {p.apellidos} — CC {p.cedula}</option> : null;
                })}
              </select>
            </div>
            <Select label="Periodo" name="periodo_id" required options={[
              { value: "", label: "-- Seleccionar --" },
              ...periodos.filter(p => p.estado !== "CERRADO").map(p => ({
                value: p.id, label: `${fmtDate(p.fecha_inicio)} → ${fmtDate(p.fecha_fin)} · ${p.estado}`
              })),
            ]} />
            <Select label="Tipo" name="tipo" required options={[
              { value: "SUSPENSION", label: "Suspension" },
              { value: "LICENCIA_NO_REMUNERADA", label: "Licencia no remunerada" },
              { value: "AUSENCIA", label: "Ausencia injustificada" },
            ]} />
            <Input label="Dias" name="dias" type="number" min={1} max={30} required />
            <div className="md:col-span-2">
              <Input label="Descripcion / motivo" name="descripcion" placeholder="Motivo de la suspension o licencia..." />
            </div>
            <div className="md:col-span-3 flex gap-3 pt-2">
              <Button type="submit">Registrar</Button>
              <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancelar</Button>
            </div>
          </form>
        </Card>
      )}

      {/* Filtros */}
      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="flex-1 relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
          <input type="text" value={busqueda} onChange={e => setBusqueda(e.target.value)}
            placeholder="Buscar por cedula o nombre..."
            className="w-full bg-cream-50 border border-cream-300 pl-10 pr-10 py-2.5 text-ink-900 placeholder-ink-400 outline-none focus:border-ink-900 text-sm" />
          {busqueda && <button onClick={() => setBusqueda("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400"><X size={14} /></button>}
        </div>
        <Select label="" value={filtroPeriodo} onChange={e => setFiltroPeriodo(e.target.value)} options={[
          { value: "", label: "Todos los periodos" },
          ...periodos.map(p => ({ value: p.id, label: `${fmtDate(p.fecha_inicio)} → ${fmtDate(p.fecha_fin)}` })),
        ]} />
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-3 gap-px bg-cream-300 border border-cream-300 mb-6">
        <div className="bg-cream-50 p-4"><div className="text-[10px] uppercase text-ink-500 font-semibold mb-1">Registros</div><div className="font-display text-2xl text-ink-900">{filtered.length}</div></div>
        <div className="bg-cream-50 p-4"><div className="text-[10px] uppercase text-ink-500 font-semibold mb-1">Total dias</div><div className="font-display text-2xl text-terracotta-600">{totalDias}</div></div>
        <div className="bg-cream-50 p-4"><div className="text-[10px] uppercase text-ink-500 font-semibold mb-1">Descuento estimado</div><div className="text-sm text-ink-500 mt-1">Se descuenta de la pre-nomina</div></div>
      </div>

      {loading ? <div className="h-32 skeleton" /> : filtered.length === 0 ? (
        <EmptyState title="Sin registros" description="No hay suspensiones ni licencias registradas." />
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full">
            <thead className="bg-cream-100 rule-bottom">
              <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-ink-500">
                <th className="px-5 py-3 font-semibold">Empleado</th>
                <th className="px-5 py-3 font-semibold">Tipo</th>
                <th className="px-5 py-3 font-semibold text-right">Dias</th>
                <th className="px-5 py-3 font-semibold">Motivo</th>
                <th className="px-5 py-3 font-semibold">Estado</th>
                <th className="px-5 py-3 w-10"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-200">
              {filtered.map(s => {
                const p = personaDeVinc(s.vinculacion_id);
                return (
                  <tr key={s.id} className="hover:bg-cream-100/50 group">
                    <td className="px-5 py-3">
                      <div className="text-sm text-ink-900 font-medium">{p ? `${p.nombres} ${p.apellidos}` : s.vinculacion_id.slice(0, 8)}</div>
                      {p && <div className="text-[10px] text-ink-400 font-mono">CC {p.cedula}</div>}
                    </td>
                    <td className="px-5 py-3">
                      <Badge tone={s.tipo === "SUSPENSION" ? "danger" : s.tipo === "AUSENCIA" ? "warn" : "neutral"}>
                        {s.tipo === "SUSPENSION" ? "Suspension" : s.tipo === "LICENCIA_NO_REMUNERADA" ? "Lic. no remunerada" : "Ausencia"}
                      </Badge>
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-sm font-semibold text-terracotta-600">{s.dias}</td>
                    <td className="px-5 py-3 text-sm text-ink-500">{s.descripcion || "—"}</td>
                    <td className="px-5 py-3"><Badge tone="info">{s.estado}</Badge></td>
                    <td className="px-5 py-3">
                      <button onClick={() => eliminar(s.id)} className="text-ink-400 hover:text-terracotta-600 opacity-0 group-hover:opacity-100">
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}
    </AppShell>
  );
}
