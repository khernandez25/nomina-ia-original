"use client";

import { useEffect, useState } from "react";
import { Plus, Trash2, Calendar } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, EmptyState, Input, Select, SectionHeader } from "@/components/ui";
import { api, ApiError, fmtDate } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Festivo { id: string; fecha: string; nombre: string; tipo: string; }

const TIPO_TONE: Record<string, "info" | "warn" | "success" | "neutral"> = {
  NACIONAL: "info", REGIONAL: "warn", INSTITUCIONAL: "success",
};

export default function CalendarioFestivosPage() {
  const { ready, user } = useAuth();
  const [items, setItems] = useState<Festivo[]>([]);
  const [anio, setAnio] = useState(2026);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [body, setBody] = useState({ fecha: "", nombre: "", tipo: "NACIONAL" });

  const load = async (y: number) => {
    setLoading(true); setError(null);
    try { setItems(await api<Festivo[]>(`/api/v1/calendario-festivos?anio=${y}`)); }
    catch (e) { setError(e instanceof ApiError ? e.message : "Error cargando festivos"); }
    finally { setLoading(false); }
  };

  useEffect(() => { if (ready && user) load(anio); }, [ready, user, anio]);
  if (!ready || !user) return null;

  const crear = async (e: React.FormEvent) => {
    e.preventDefault(); setError(null);
    try {
      const f = await api<Festivo>("/api/v1/calendario-festivos", { method: "POST", json: body });
      setItems((cur) => [f, ...cur]); setShowForm(false);
    } catch (err) { setError(err instanceof ApiError ? err.message : "Error creando festivo"); }
  };

  const eliminar = async (id: string) => {
    try {
      await api(`/api/v1/calendario-festivos/${id}`, { method: "DELETE" });
      setItems((cur) => cur.filter((f) => f.id !== id));
    } catch (e) { setError(e instanceof ApiError ? e.message : "Error eliminando festivo"); }
  };

  return (
    <AppShell>
      <SectionHeader eyebrow="Configuracion" title="Calendario de festivos" description={`Dias festivos del anio ${anio}.`}
        action={<Button onClick={() => setShowForm((s) => !s)}><Plus size={16} /> Nuevo festivo</Button>} />
      {error && <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">{error}</div>}

      <div className="mb-5 flex items-center gap-3">
        <span className="text-[11px] uppercase tracking-[0.14em] text-ink-500 font-semibold">Anio:</span>
        {[2024, 2025, 2026, 2027].map((y) => (
          <button key={y} onClick={() => setAnio(y)}
            className={`px-3 py-1.5 text-sm border transition-colors ${y === anio ? "border-ink-900 bg-ink-900 text-cream-50" : "border-cream-300 text-ink-600 hover:border-ink-900"}`}>
            {y}
          </button>
        ))}
      </div>

      {showForm && (
        <Card className="mb-8 p-7">
          <div className="text-[11px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-4">Nuevo festivo</div>
          <form onSubmit={crear} className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Input label="Fecha" type="date" value={body.fecha} onChange={(e) => setBody({ ...body, fecha: e.target.value })} required />
            <Input label="Nombre" value={body.nombre} onChange={(e) => setBody({ ...body, nombre: e.target.value })} required />
            <Select label="Tipo" value={body.tipo} onChange={(e) => setBody({ ...body, tipo: e.target.value })}
              options={[{ value: "NACIONAL", label: "Nacional" }, { value: "REGIONAL", label: "Regional" }, { value: "INSTITUCIONAL", label: "Institucional" }]} />
            <div className="md:col-span-3 flex gap-3 pt-2">
              <Button type="submit">Crear festivo</Button>
              <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancelar</Button>
            </div>
          </form>
        </Card>
      )}

      {loading ? <div className="h-32 skeleton" /> : items.length === 0 ? (
        <EmptyState title="Sin festivos" description={`No hay dias festivos registrados para ${anio}.`} />
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full">
            <thead className="bg-cream-100 rule-bottom">
              <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-ink-500">
                <th className="px-5 py-3 font-semibold">Fecha</th>
                <th className="px-5 py-3 font-semibold">Nombre</th>
                <th className="px-5 py-3 font-semibold">Tipo</th>
                <th className="px-5 py-3 font-semibold text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-300">
              {items.map((f) => (
                <tr key={f.id} className="hover:bg-cream-100/50 transition-colors">
                  <td className="px-5 py-4 text-sm text-ink-900 font-mono">{fmtDate(f.fecha)}</td>
                  <td className="px-5 py-4 text-sm text-ink-900 font-medium">{f.nombre}</td>
                  <td className="px-5 py-4"><Badge tone={TIPO_TONE[f.tipo] ?? "neutral"}>{f.tipo}</Badge></td>
                  <td className="px-5 py-4 text-right">
                    <button onClick={() => eliminar(f.id)} className="text-ink-400 hover:text-terracotta-600 transition-colors"><Trash2 size={14} /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </AppShell>
  );
}
