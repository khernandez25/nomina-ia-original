"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, Save, HeartPulse } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, EmptyState, Input, Select, SectionHeader } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Tarifa {
  id: string; tipo: string; desde_dia: number; hasta_dia: number;
  tarifa: number; origen_pago: string;
}

const TIPOS = [
  { value: "ENFERMEDAD_GENERAL", label: "Enfermedad general" },
  { value: "ACCIDENTE_TRABAJO", label: "Accidente de trabajo" },
  { value: "ENFERMEDAD_LABORAL", label: "Enfermedad laboral" },
  { value: "LICENCIA_MATERNIDAD", label: "Licencia maternidad" },
  { value: "LICENCIA_PATERNIDAD", label: "Licencia paternidad" },
];

const ORIGENES = [
  { value: "EMPLEADOR", label: "Empleador" },
  { value: "EPS", label: "EPS" },
  { value: "ARL", label: "ARL" },
];

const TIPO_LABEL: Record<string, string> = Object.fromEntries(TIPOS.map((t) => [t.value, t.label]));

export default function TarifasIncapacidadPage() {
  const { ready, user } = useAuth();
  const [tarifas, setTarifas] = useState<Tarifa[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [filtroTipo, setFiltroTipo] = useState("ALL");

  const load = async () => {
    try {
      setTarifas(await api<Tarifa[]>("/api/v1/incapacidades/tarifas"));
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
    finally { setLoading(false); }
  };
  useEffect(() => { if (ready && user) load(); }, [ready, user]);

  const grouped = useMemo(() => {
    const filtered = filtroTipo === "ALL" ? tarifas : tarifas.filter((t) => t.tipo === filtroTipo);
    const map: Record<string, Tarifa[]> = {};
    for (const t of filtered) {
      (map[t.tipo] ??= []).push(t);
    }
    return map;
  }, [tarifas, filtroTipo]);

  if (!ready || !user) return null;

  const crear = async (fd: FormData) => {
    try {
      await api("/api/v1/incapacidades/tarifas", {
        method: "POST",
        json: {
          tipo: fd.get("tipo"),
          desde_dia: parseInt(fd.get("desde_dia") as string),
          hasta_dia: parseInt(fd.get("hasta_dia") as string),
          tarifa: parseFloat(fd.get("tarifa") as string) / 100,
          origen_pago: fd.get("origen_pago"),
        },
      });
      setShowForm(false);
      load();
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };

  const eliminar = async (id: string) => {
    try {
      await api(`/api/v1/incapacidades/tarifas/${id}`, { method: "DELETE" });
      load();
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };

  return (
    <AppShell>
      <SectionHeader
        eyebrow="Incapacidades · Configuracion"
        title={<>Tarifas de<br /><span className="italic text-terracotta-600">incapacidad</span></>}
        description="Configura los porcentajes de pago y origen por tipo de incapacidad y tramo de dias."
        action={<Button onClick={() => setShowForm((s) => !s)}><Plus size={16} /> Nuevo tramo</Button>}
      />
      {error && (
        <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">
          {error}
          <button onClick={() => setError(null)} className="ml-3 underline">cerrar</button>
        </div>
      )}

      {showForm && (
        <Card className="mb-6 p-7">
          <div className="text-[11px] uppercase tracking-[0.18em] text-terracotta-600 font-semibold mb-4">Nuevo tramo</div>
          <form onSubmit={(e) => { e.preventDefault(); crear(new FormData(e.currentTarget)); }} className="grid grid-cols-1 md:grid-cols-5 gap-5">
            <Select label="Tipo incapacidad" name="tipo" required options={[{ value: "", label: "-- Seleccionar --" }, ...TIPOS]} />
            <Input label="Desde dia" name="desde_dia" type="number" min={1} required />
            <Input label="Hasta dia" name="hasta_dia" type="number" min={1} required />
            <Input label="Tarifa (%)" name="tarifa" type="number" step="0.01" min={0} max={100} required placeholder="Ej: 66.67" />
            <Select label="Origen pago" name="origen_pago" required options={[{ value: "", label: "-- Seleccionar --" }, ...ORIGENES]} />
            <div className="md:col-span-5 flex gap-3 pt-2">
              <Button type="submit">Crear tramo</Button>
              <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancelar</Button>
            </div>
          </form>
        </Card>
      )}

      {/* Filtro */}
      <div className="mb-6 max-w-xs">
        <Select label="" value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)} options={[
          { value: "ALL", label: "Todos los tipos" },
          ...TIPOS,
        ]} />
      </div>

      {loading ? <div className="h-32 skeleton" /> : Object.keys(grouped).length === 0 ? (
        <EmptyState title="Sin tarifas" description="No hay tarifas configuradas." />
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([tipo, tramos]) => (
            <Card key={tipo} className="overflow-hidden">
              <div className="px-5 py-4 bg-cream-100 rule-bottom flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <HeartPulse size={16} className="text-terracotta-600" />
                  <span className="text-sm font-semibold text-ink-900">{TIPO_LABEL[tipo] || tipo}</span>
                </div>
                <span className="text-[11px] text-ink-400 font-mono">{tramos.length} tramos</span>
              </div>
              <table className="w-full">
                <thead className="bg-cream-50">
                  <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-ink-500">
                    <th className="px-5 py-2.5 font-semibold">Desde dia</th>
                    <th className="px-5 py-2.5 font-semibold">Hasta dia</th>
                    <th className="px-5 py-2.5 font-semibold text-right">Tarifa</th>
                    <th className="px-5 py-2.5 font-semibold">Origen pago</th>
                    <th className="px-5 py-2.5 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-cream-200">
                  {tramos.map((t) => (
                    <tr key={t.id} className="hover:bg-cream-100/50 transition-colors group">
                      <td className="px-5 py-3 font-mono text-sm text-ink-900">{t.desde_dia}</td>
                      <td className="px-5 py-3 font-mono text-sm text-ink-900">{t.hasta_dia}</td>
                      <td className="px-5 py-3 font-mono text-sm text-ink-900 text-right font-semibold">
                        {(t.tarifa * 100).toFixed(2)}%
                      </td>
                      <td className="px-5 py-3">
                        <Badge tone={t.origen_pago === "EMPLEADOR" ? "warn" : t.origen_pago === "ARL" ? "info" : "success"}>
                          {t.origen_pago}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button onClick={() => eliminar(t.id)}
                          className="text-ink-400 hover:text-terracotta-600 transition-colors opacity-0 group-hover:opacity-100">
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
