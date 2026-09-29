"use client";

import { useEffect, useMemo, useState } from "react";
import { Plus, Building2, Power, Heart, PiggyBank, ShieldAlert, Wallet, Send } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, EmptyState, Input, Select, SectionHeader } from "@/components/ui";
import { api, ApiError, fmtNum } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Entidad {
  id: string;
  tipo: "EPS" | "AFP" | "FONDO_CESANTIAS" | "ARL" | "CCF" | "OPERADOR_PILA";
  codigo: string;
  nombre: string;
  nit: string | null;
  regimen: string | null;
  clase_riesgo: string | null;
  tarifa: number | null;
  activa: boolean;
}

const TIPOS: {
  value: Entidad["tipo"];
  label: string;
  short: string;
  icon: typeof Heart;
  tone: "info" | "success" | "warn" | "danger" | "neutral";
}[] = [
  { value: "EPS", label: "EPS · Salud", short: "EPS", icon: Heart, tone: "danger" },
  { value: "AFP", label: "Fondos de pensiones", short: "AFP", icon: PiggyBank, tone: "success" },
  { value: "FONDO_CESANTIAS", label: "Fondos de cesantías", short: "Cesantías", icon: Wallet, tone: "warn" },
  { value: "ARL", label: "Riesgos laborales", short: "ARL", icon: ShieldAlert, tone: "info" },
  { value: "CCF", label: "Cajas de compensación", short: "CCF", icon: Building2, tone: "neutral" },
  { value: "OPERADOR_PILA", label: "Operadores PILA", short: "Operador", icon: Send, tone: "neutral" },
];

export default function EntidadesPage() {
  const { ready, user } = useAuth();
  const [items, setItems] = useState<Entidad[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [filtroTipo, setFiltroTipo] = useState<string>("ALL");

  const load = async () => {
    setError(null);
    try {
      const list = await api<Entidad[]>("/api/v1/config/entidades-ss");
      setItems(list);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Error cargando entidades");
    }
  };

  useEffect(() => {
    if (ready && user) load();
  }, [ready, user]);

  const grupos = useMemo(() => {
    const filtered = filtroTipo === "ALL" ? items : items.filter((e) => e.tipo === filtroTipo);
    const map = new Map<string, Entidad[]>();
    for (const e of filtered) {
      if (!map.has(e.tipo)) map.set(e.tipo, []);
      map.get(e.tipo)!.push(e);
    }
    return map;
  }, [items, filtroTipo]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const e of items) c[e.tipo] = (c[e.tipo] ?? 0) + 1;
    return c;
  }, [items]);

  if (!ready || !user) return null;

  const toggle = async (e: Entidad) => {
    setError(null);
    try {
      const updated = await api<Entidad>(`/api/v1/config/entidades-ss/${e.id}/toggle`, { method: "POST" });
      setItems((cur) => cur.map((x) => (x.id === e.id ? updated : x)));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Ocurrió un error inesperado. Intenta de nuevo.");
    }
  };

  return (
    <AppShell>
      <SectionHeader
        eyebrow="Configuración · M01"
        title={
          <>
            Entidades de
            <br />
            <span className="italic text-terracotta-600">seguridad social</span>
          </>
        }
        description="Catálogo de EPS, AFP, fondos de cesantías, ARL, cajas de compensación y operadores PILA. Cada vinculación referencia entidades de este catálogo."
        action={
          <Button onClick={() => setShowForm((s) => !s)}>
            <Plus size={16} /> Nueva entidad
          </Button>
        }
      />

      {error && (
        <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">
          {error}
        </div>
      )}

      {/* KPIs por tipo + filtro */}
      <div className="grid grid-cols-2 md:grid-cols-7 gap-px bg-cream-300 border border-cream-300 mb-8">
        <button
          onClick={() => setFiltroTipo("ALL")}
          className={`bg-cream-50 p-4 text-left hover:bg-cream-100 transition-colors ${
            filtroTipo === "ALL" ? "bg-ink-900 text-cream-50 hover:bg-ink-900" : ""
          }`}
        >
          <div className={`text-[10px] uppercase tracking-[0.14em] font-semibold ${filtroTipo === "ALL" ? "text-cream-300" : "text-ink-500"}`}>
            Todas
          </div>
          <div className={`font-display text-3xl num leading-none mt-1 ${filtroTipo === "ALL" ? "text-cream-50" : "text-ink-900"}`}>
            {items.length}
          </div>
        </button>
        {TIPOS.map((t) => {
          const active = filtroTipo === t.value;
          const Icon = t.icon;
          return (
            <button
              key={t.value}
              onClick={() => setFiltroTipo(t.value)}
              className={`bg-cream-50 p-4 text-left hover:bg-cream-100 transition-colors ${
                active ? "bg-ink-900 text-cream-50 hover:bg-ink-900" : ""
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <Icon size={12} className={active ? "text-terracotta-400" : "text-ink-400"} />
                <div className={`text-[10px] uppercase tracking-[0.14em] font-semibold ${active ? "text-cream-300" : "text-ink-500"}`}>
                  {t.short}
                </div>
              </div>
              <div className={`font-display text-3xl num leading-none mt-1 ${active ? "text-cream-50" : "text-ink-900"}`}>
                {counts[t.value] ?? 0}
              </div>
            </button>
          );
        })}
      </div>

      {showForm && <NuevaEntidadForm onCreated={(e) => { setItems((c) => [...c, e]); setShowForm(false); }} onCancel={() => setShowForm(false)} setError={setError} />}

      {grupos.size === 0 ? (
        <EmptyState title="Sin entidades" description="Crea o importa la primera entidad del tenant." />
      ) : (
        <div className="space-y-10">
          {TIPOS.filter((t) => grupos.has(t.value)).map((t) => (
            <div key={t.value}>
              <div className="flex items-baseline gap-3 mb-4 rule-bottom pb-3">
                <t.icon size={18} className="text-ink-500" />
                <Badge tone={t.tone}>{t.label}</Badge>
                <span className="text-[11px] text-ink-400 font-mono">{grupos.get(t.value)?.length ?? 0} entidades</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {grupos.get(t.value)?.map((e) => (
                  <Card key={e.id} className={`p-5 ${!e.activa ? "opacity-50" : ""}`}>
                    <div className="flex items-start justify-between mb-3">
                      <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-400">{e.codigo}</div>
                      <button
                        onClick={() => toggle(e)}
                        className={`p-1 hover:bg-cream-200 transition-colors ${e.activa ? "text-jade-500" : "text-ink-400"}`}
                        title={e.activa ? "Desactivar" : "Activar"}
                      >
                        <Power size={14} />
                      </button>
                    </div>
                    <div className="font-display text-lg text-ink-900 leading-tight tracking-tight mb-2">
                      {e.nombre}
                    </div>
                    {e.nit && (
                      <div className="text-[11px] text-ink-400 font-mono">NIT {e.nit}</div>
                    )}
                    <div className="flex items-center gap-2 mt-3">
                      {e.regimen && <Badge tone={e.regimen === "RPM" ? "warn" : "info"}>{e.regimen}</Badge>}
                      {e.clase_riesgo && <Badge tone="info">Clase {e.clase_riesgo}</Badge>}
                      {e.tarifa !== null && (
                        <span className="text-[11px] font-mono text-ink-500">{(e.tarifa * 100).toFixed(3)}%</span>
                      )}
                      {!e.activa && <Badge tone="danger">Inactiva</Badge>}
                    </div>
                  </Card>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}

function NuevaEntidadForm({
  onCreated,
  onCancel,
  setError,
}: {
  onCreated: (e: Entidad) => void;
  onCancel: () => void;
  setError: (e: string | null) => void;
}) {
  const [body, setBody] = useState({
    tipo: "EPS" as Entidad["tipo"],
    codigo: "",
    nombre: "",
    nit: "",
    regimen: "",
    clase_riesgo: "",
    tarifa: null as number | null,
    activa: true,
  });

  const showRegimen = body.tipo === "AFP";
  const showClase = body.tipo === "ARL";
  const showTarifa = body.tipo === "ARL" || body.tipo === "CCF";

  return (
    <Card className="mb-8 p-7">
      <div className="text-[11px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-4">Nueva entidad</div>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setError(null);
          try {
            const ent = await api<Entidad>("/api/v1/config/entidades-ss", {
              method: "POST",
              json: {
                ...body,
                regimen: body.regimen || null,
                clase_riesgo: body.clase_riesgo || null,
                nit: body.nit || null,
              },
            });
            onCreated(ent);
          } catch (err) {
            setError(err instanceof ApiError ? err.message : "Error creando entidad");
          }
        }}
        className="grid grid-cols-1 md:grid-cols-3 gap-5"
      >
        <Select
          label="Tipo"
          value={body.tipo}
          onChange={(e) => setBody({ ...body, tipo: e.target.value as Entidad["tipo"] })}
          options={TIPOS.map((t) => ({ value: t.value, label: t.label }))}
        />
        <Input label="Código" value={body.codigo} onChange={(e) => setBody({ ...body, codigo: e.target.value.toUpperCase() })} required className="font-mono" />
        <Input label="NIT (opcional)" value={body.nit} onChange={(e) => setBody({ ...body, nit: e.target.value })} className="font-mono" />
        <div className="md:col-span-3">
          <Input label="Nombre" value={body.nombre} onChange={(e) => setBody({ ...body, nombre: e.target.value })} required />
        </div>
        {showRegimen && (
          <Select
            label="Régimen"
            value={body.regimen}
            onChange={(e) => setBody({ ...body, regimen: e.target.value })}
            options={[
              { value: "RAIS", label: "RAIS (privado)" },
              { value: "RPM", label: "RPM (Colpensiones)" },
            ]}
          />
        )}
        {showClase && (
          <Select
            label="Clase de riesgo"
            value={body.clase_riesgo}
            onChange={(e) => setBody({ ...body, clase_riesgo: e.target.value })}
            options={[
              { value: "I", label: "I — Mínimo (0.522%)" },
              { value: "II", label: "II — Bajo (1.044%)" },
              { value: "III", label: "III — Medio (2.436%)" },
              { value: "IV", label: "IV — Alto (4.350%)" },
              { value: "V", label: "V — Máximo (6.960%)" },
            ]}
          />
        )}
        {showTarifa && (
          <Input
            label="Tarifa (decimal)"
            type="number"
            step="0.000001"
            value={body.tarifa ?? ""}
            onChange={(e) => setBody({ ...body, tarifa: e.target.value ? parseFloat(e.target.value) : null })}
            placeholder="0.00522"
          />
        )}
        <div className="md:col-span-3 flex gap-3 pt-2">
          <Button type="submit">Crear</Button>
          <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
        </div>
      </form>
    </Card>
  );
}
