"use client";

import { useEffect, useState } from "react";
import { Plus, MapPin } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, EmptyState, Input, Select, SectionHeader } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Sede { id: string; nombre: string; tipo: string; direccion: string; ciudad: string; }

const TIPO_TONE: Record<string, "info" | "warn" | "success" | "neutral"> = {
  PRINCIPAL: "info", SUCURSAL: "warn", OFICINA: "success",
};

export default function SedesPage() {
  const { ready, user } = useAuth();
  const [items, setItems] = useState<Sede[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [body, setBody] = useState({ nombre: "", tipo: "PRINCIPAL", direccion: "", ciudad: "" });

  const load = async () => {
    setLoading(true); setError(null);
    try { setItems(await api<Sede[]>("/api/v1/sedes")); }
    catch (e) { setError(e instanceof ApiError ? e.message : "Error cargando sedes"); }
    finally { setLoading(false); }
  };

  useEffect(() => { if (ready && user) load(); }, [ready, user]);
  if (!ready || !user) return null;

  const crear = async (e: React.FormEvent) => {
    e.preventDefault(); setError(null);
    try {
      const s = await api<Sede>("/api/v1/sedes", { method: "POST", json: body });
      setItems((cur) => [s, ...cur]); setShowForm(false);
    } catch (err) { setError(err instanceof ApiError ? err.message : "Error creando sede"); }
  };

  return (
    <AppShell>
      <SectionHeader eyebrow="Configuracion" title="Sedes" description={`${items.length} sedes registradas.`}
        action={<Button onClick={() => setShowForm((s) => !s)}><Plus size={16} /> Nueva sede</Button>} />
      {error && <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">{error}</div>}

      {showForm && (
        <Card className="mb-8 p-7">
          <div className="text-[11px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-4">Nueva sede</div>
          <form onSubmit={crear} className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Input label="Nombre" value={body.nombre} onChange={(e) => setBody({ ...body, nombre: e.target.value })} required />
            <Select label="Tipo" value={body.tipo} onChange={(e) => setBody({ ...body, tipo: e.target.value })}
              options={[{ value: "PRINCIPAL", label: "Principal" }, { value: "SUCURSAL", label: "Sucursal" }, { value: "OFICINA", label: "Oficina" }]} />
            <Input label="Direccion" value={body.direccion} onChange={(e) => setBody({ ...body, direccion: e.target.value })} required />
            <Input label="Ciudad" value={body.ciudad} onChange={(e) => setBody({ ...body, ciudad: e.target.value })} required />
            <div className="md:col-span-2 flex gap-3 pt-2">
              <Button type="submit">Crear sede</Button>
              <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancelar</Button>
            </div>
          </form>
        </Card>
      )}

      {loading ? <div className="h-32 skeleton" /> : items.length === 0 ? (
        <EmptyState title="Sin sedes" description="Crea la primera sede de la entidad." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((s) => (
            <Card key={s.id} className="p-6">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-ink-900 text-cream-50 flex items-center justify-center"><MapPin size={18} /></div>
                  <div>
                    <div className="font-display text-lg text-ink-900">{s.nombre}</div>
                    <Badge tone={TIPO_TONE[s.tipo] ?? "neutral"}>{s.tipo}</Badge>
                  </div>
                </div>
              </div>
              <div className="text-sm text-ink-600">{s.direccion}</div>
              <div className="text-[11px] text-ink-400 mt-1">{s.ciudad}</div>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
