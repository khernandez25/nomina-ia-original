"use client";

import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, EmptyState, Input, Select, SectionHeader } from "@/components/ui";
import { api, ApiError, fmtCOP } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface GradoSalarial { id: string; nivel: string; grado: string; denominacion: string; asignacion_basica: number; }

const NIVEL_TONE: Record<string, "info" | "warn" | "success" | "neutral" | "danger"> = {
  DIRECTIVO: "danger", ASESOR: "warn", PROFESIONAL: "info", TECNICO: "success", ASISTENCIAL: "neutral",
};

export default function GradosSalarialesPage() {
  const { ready, user } = useAuth();
  const [items, setItems] = useState<GradoSalarial[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [body, setBody] = useState({ nivel: "PROFESIONAL", grado: "", asignacion_basica: 0, denominacion: "" });

  const load = async () => {
    setLoading(true); setError(null);
    try { setItems(await api<GradoSalarial[]>("/api/v1/grados-salariales")); }
    catch (e) { setError(e instanceof ApiError ? e.message : "Error cargando grados"); }
    finally { setLoading(false); }
  };

  useEffect(() => { if (ready && user) load(); }, [ready, user]);
  if (!ready || !user) return null;

  const crear = async (e: React.FormEvent) => {
    e.preventDefault(); setError(null);
    try {
      const g = await api<GradoSalarial>("/api/v1/grados-salariales", { method: "POST", json: body });
      setItems((cur) => [g, ...cur]); setShowForm(false);
    } catch (err) { setError(err instanceof ApiError ? err.message : "Error creando grado"); }
  };

  return (
    <AppShell>
      <SectionHeader eyebrow="Configuracion" title="Grados salariales" description="Tabla de grados salariales con asignacion basica por nivel."
        action={<Button onClick={() => setShowForm((s) => !s)}><Plus size={16} /> Nuevo grado</Button>} />
      {error && <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">{error}</div>}

      {showForm && (
        <Card className="mb-8 p-7">
          <div className="text-[11px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-4">Nuevo grado salarial</div>
          <form onSubmit={crear} className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Select label="Nivel" value={body.nivel} onChange={(e) => setBody({ ...body, nivel: e.target.value })}
              options={[
                { value: "DIRECTIVO", label: "Directivo" }, { value: "ASESOR", label: "Asesor" },
                { value: "PROFESIONAL", label: "Profesional" }, { value: "TECNICO", label: "Tecnico" },
                { value: "ASISTENCIAL", label: "Asistencial" },
              ]} />
            <Input label="Grado" value={body.grado} onChange={(e) => setBody({ ...body, grado: e.target.value })} required />
            <Input label="Denominacion" value={body.denominacion} onChange={(e) => setBody({ ...body, denominacion: e.target.value })} required />
            <Input label="Asignacion basica (COP)" type="number" value={body.asignacion_basica}
              onChange={(e) => setBody({ ...body, asignacion_basica: parseFloat(e.target.value || "0") })} required />
            <div className="md:col-span-2 flex gap-3 pt-2">
              <Button type="submit">Crear grado</Button>
              <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancelar</Button>
            </div>
          </form>
        </Card>
      )}

      {loading ? <div className="h-32 skeleton" /> : items.length === 0 ? (
        <EmptyState title="Sin grados salariales" description="Crea el primer grado salarial." />
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full">
            <thead className="bg-cream-100 rule-bottom">
              <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-ink-500">
                <th className="px-5 py-3 font-semibold">Nivel</th>
                <th className="px-5 py-3 font-semibold">Grado</th>
                <th className="px-5 py-3 font-semibold">Denominacion</th>
                <th className="px-5 py-3 font-semibold text-right">Asignacion basica</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-300">
              {items.map((g) => (
                <tr key={g.id} className="hover:bg-cream-100/50 transition-colors">
                  <td className="px-5 py-4"><Badge tone={NIVEL_TONE[g.nivel] ?? "neutral"}>{g.nivel}</Badge></td>
                  <td className="px-5 py-4 text-sm text-ink-900 font-mono">{g.grado}</td>
                  <td className="px-5 py-4 text-sm text-ink-900 font-medium">{g.denominacion}</td>
                  <td className="px-5 py-4 text-right font-mono text-sm text-ink-900 num">{fmtCOP(g.asignacion_basica)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </AppShell>
  );
}
