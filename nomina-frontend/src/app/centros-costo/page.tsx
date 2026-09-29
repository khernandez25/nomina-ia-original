"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { Plus, Building2, Search, X, Users, UserPlus, Save } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, EmptyState, Input, Select, SectionHeader } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface CentroCosto { id: string; codigo: string; nombre: string; estado: string; }
interface Asignacion { id: string; vinculacion_id: string; centro_costo_id: string; centro_costo_nombre: string | null; centro_costo_codigo: string | null; porcentaje: number; }
interface Persona { id: string; cedula: string; nombres: string; apellidos: string; }
interface Vinculacion { id: string; persona_id: string; }

export default function CentrosCostoPage() {
  const { ready, user } = useAuth();
  const [centros, setCentros] = useState<CentroCosto[]>([]);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [vinculaciones, setVinculaciones] = useState<Vinculacion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busqueda, setBusqueda] = useState("");

  // Asignación de empleado
  const [showAsignar, setShowAsignar] = useState(false);
  const [selectedVinc, setSelectedVinc] = useState("");
  const [asignaciones, setAsignaciones] = useState<{ centro_costo_id: string; porcentaje: string }[]>([]);
  const [asignacionesActuales, setAsignacionesActuales] = useState<Asignacion[]>([]);
  const [busquedaEmp, setBusquedaEmp] = useState("");
  const [loadingAsig, setLoadingAsig] = useState(false);

  const load = async () => {
    try {
      const [cs, ps, vs] = await Promise.all([
        api<CentroCosto[]>("/api/v1/centros-costo"),
        api<Persona[]>("/api/v1/maestros/personas?limit=500"),
        api<Vinculacion[]>("/api/v1/maestros/vinculaciones"),
      ]);
      setCentros(cs); setPersonas(ps); setVinculaciones(vs);
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
    finally { setLoading(false); }
  };
  useEffect(() => { if (ready && user) load(); }, [ready, user]);

  const filtered = useMemo(() => {
    if (!busqueda.trim()) return centros;
    const q = busqueda.toLowerCase();
    return centros.filter((c) => c.codigo.toLowerCase().includes(q) || c.nombre.toLowerCase().includes(q));
  }, [centros, busqueda]);

  const empsFiltrados = useMemo(() => {
    if (!busquedaEmp.trim()) return vinculaciones.slice(0, 20);
    const q = busquedaEmp.toLowerCase();
    return vinculaciones.filter((v) => {
      const p = personas.find((x) => x.id === v.persona_id);
      return p && (p.cedula.includes(q) || p.nombres.toLowerCase().includes(q) || p.apellidos.toLowerCase().includes(q));
    }).slice(0, 20);
  }, [vinculaciones, personas, busquedaEmp]);

  if (!ready || !user) return null;

  const personaDeVinc = (vincId: string) => {
    const v = vinculaciones.find((x) => x.id === vincId);
    return v ? personas.find((p) => p.id === v.persona_id) ?? null : null;
  };

  const crear = async (fd: FormData) => {
    try {
      await api("/api/v1/centros-costo", { method: "POST", json: { codigo: fd.get("codigo"), nombre: fd.get("nombre") } });
      setShowForm(false); load();
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };

  const cambiarEstado = async (id: string, estado: string) => {
    try {
      await api(`/api/v1/centros-costo/${id}`, { method: "PATCH", json: { estado } });
      load();
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };

  // Cargar asignaciones de un empleado
  const cargarAsignaciones = async (vincId: string) => {
    setLoadingAsig(true);
    try {
      const asigs = await api<Asignacion[]>(`/api/v1/centros-costo/asignaciones/${vincId}`);
      setAsignacionesActuales(asigs);
      setAsignaciones(asigs.map((a) => ({ centro_costo_id: a.centro_costo_id, porcentaje: String(a.porcentaje) })));
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
    finally { setLoadingAsig(false); }
  };

  const guardarAsignaciones = async () => {
    if (!selectedVinc) return;
    try {
      await api("/api/v1/centros-costo/asignaciones", {
        method: "PUT",
        json: {
          vinculacion_id: selectedVinc,
          asignaciones: asignaciones.filter((a) => a.centro_costo_id && parseFloat(a.porcentaje) > 0).map((a) => ({
            centro_costo_id: a.centro_costo_id,
            porcentaje: parseFloat(a.porcentaje),
          })),
        },
      });
      setShowAsignar(false); setAsignaciones([]); setSelectedVinc("");
      setError(null);
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };

  const totalPct = asignaciones.reduce((a, x) => a + (parseFloat(x.porcentaje) || 0), 0);

  return (
    <AppShell>
      <SectionHeader
        eyebrow="Configuracion"
        title={<>Centros de<br /><span className="italic text-terracotta-600">costo</span></>}
        description={`${centros.length} centros de costo. Asigna empleados con distribucion porcentual.`}
        action={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setShowAsignar((s) => !s)}><Users size={16} /> Asignar empleado</Button>
            <Button onClick={() => setShowForm((s) => !s)}><Plus size={16} /> Nuevo centro</Button>
          </div>
        }
      />
      {error && <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">{error}<button onClick={() => setError(null)} className="ml-3 underline">cerrar</button></div>}

      {/* Form nuevo centro */}
      {showForm && (
        <Card className="mb-6 p-7">
          <div className="text-[11px] uppercase tracking-[0.18em] text-terracotta-600 font-semibold mb-4">Nuevo centro de costo</div>
          <form onSubmit={(e) => { e.preventDefault(); crear(new FormData(e.currentTarget)); }} className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Input label="Codigo" name="codigo" required placeholder="Ej: ADM-001" />
            <Input label="Nombre" name="nombre" required placeholder="Ej: Administracion" />
            <div className="flex items-end gap-3">
              <Button type="submit">Crear</Button>
              <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancelar</Button>
            </div>
          </form>
        </Card>
      )}

      {/* Panel asignar empleado */}
      {showAsignar && (
        <Card className="mb-6 p-7">
          <div className="text-[11px] uppercase tracking-[0.18em] text-terracotta-600 font-semibold mb-4">Asignar centros de costo a empleado</div>

          {/* Buscar empleado */}
          <div className="mb-4">
            <div className="relative max-w-md mb-3">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
              <input type="text" value={busquedaEmp} onChange={(e) => setBusquedaEmp(e.target.value)}
                placeholder="Buscar empleado por cedula o nombre..."
                className="w-full bg-cream-50 border border-cream-300 pl-10 pr-3 py-2 text-ink-900 placeholder-ink-400 outline-none focus:border-ink-900 text-sm" />
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 max-h-40 overflow-y-auto">
              {empsFiltrados.map((v) => {
                const p = personas.find((x) => x.id === v.persona_id);
                if (!p) return null;
                const sel = selectedVinc === v.id;
                return (
                  <button key={v.id} onClick={() => { setSelectedVinc(v.id); cargarAsignaciones(v.id); }}
                    className={`text-left p-3 border text-sm transition-all ${sel ? "border-terracotta-600 bg-terracotta-600/5" : "border-cream-300 bg-cream-50 hover:border-ink-900"}`}>
                    <div className="font-medium text-ink-900">{p.nombres} {p.apellidos}</div>
                    <div className="text-[10px] text-ink-400 font-mono">CC {p.cedula}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Distribución */}
          {selectedVinc && (
            <div className="border-t border-cream-300 pt-4">
              <div className="flex items-center justify-between mb-3">
                <div className="text-[11px] uppercase tracking-[0.14em] text-ink-500 font-semibold">Distribucion porcentual</div>
                <button onClick={() => setAsignaciones([...asignaciones, { centro_costo_id: "", porcentaje: "" }])}
                  className="text-[11px] text-terracotta-600 hover:underline flex items-center gap-1"><Plus size={12} /> Agregar linea</button>
              </div>

              {asignaciones.map((a, i) => (
                <div key={i} className="flex items-center gap-3 mb-2">
                  <select value={a.centro_costo_id} onChange={(e) => { const n = [...asignaciones]; n[i].centro_costo_id = e.target.value; setAsignaciones(n); }}
                    className="flex-1 bg-cream-50 border border-cream-300 px-3 py-2 text-sm text-ink-900 outline-none focus:border-ink-900">
                    <option value="">-- Centro de costo --</option>
                    {centros.filter((c) => c.estado === "ACTIVO").map((c) => (
                      <option key={c.id} value={c.id}>{c.codigo} — {c.nombre}</option>
                    ))}
                  </select>
                  <input type="number" value={a.porcentaje} onChange={(e) => { const n = [...asignaciones]; n[i].porcentaje = e.target.value; setAsignaciones(n); }}
                    className="w-24 bg-cream-50 border border-cream-300 px-3 py-2 text-sm text-ink-900 text-right outline-none focus:border-ink-900"
                    placeholder="%" min={0} max={100} step={0.01} />
                  <span className="text-ink-400 text-sm">%</span>
                  <button onClick={() => setAsignaciones(asignaciones.filter((_, j) => j !== i))}
                    className="text-ink-400 hover:text-terracotta-600"><X size={14} /></button>
                </div>
              ))}

              <div className="flex items-center justify-between mt-4">
                <div className={`text-sm font-mono font-semibold ${totalPct === 100 ? "text-jade-600" : "text-terracotta-600"}`}>
                  Total: {totalPct.toFixed(2)}% {totalPct === 100 ? "OK" : "(debe ser 100%)"}
                </div>
                <div className="flex gap-2">
                  <Button size="sm" onClick={guardarAsignaciones} disabled={totalPct !== 100}>
                    <Save size={14} /> Guardar
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => { setShowAsignar(false); setSelectedVinc(""); setAsignaciones([]); }}>Cancelar</Button>
                </div>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* Buscador */}
      <div className="relative mb-5 max-w-lg">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
        <input type="text" value={busqueda} onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por codigo o nombre..."
          className="w-full bg-cream-50 border border-cream-300 pl-10 pr-10 py-2.5 text-ink-900 placeholder-ink-400 outline-none focus:border-ink-900 text-sm" />
        {busqueda && <button onClick={() => setBusqueda("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400"><X size={14} /></button>}
      </div>

      {/* Lista de centros */}
      {loading ? <div className="h-32 skeleton" /> : filtered.length === 0 ? (
        <EmptyState title="Sin centros de costo" description="Crea un centro de costo para empezar." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((c) => (
            <Card key={c.id} className="p-6">
              <div className="flex items-start justify-between mb-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-ink-900 text-cream-50 flex items-center justify-center"><Building2 size={18} /></div>
                  <div>
                    <div className="font-display text-lg text-ink-900">{c.nombre}</div>
                    <div className="text-[10px] text-ink-400 font-mono">{c.codigo}</div>
                  </div>
                </div>
                <Badge tone={c.estado === "ACTIVO" ? "info" : "neutral"}>{c.estado}</Badge>
              </div>
              <div className="flex gap-2 mt-3">
                {c.estado === "ACTIVO" && <Button size="sm" variant="secondary" onClick={() => cambiarEstado(c.id, "INACTIVO")}>Desactivar</Button>}
                {c.estado === "INACTIVO" && <Button size="sm" variant="secondary" onClick={() => cambiarEstado(c.id, "ACTIVO")}>Activar</Button>}
              </div>
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
