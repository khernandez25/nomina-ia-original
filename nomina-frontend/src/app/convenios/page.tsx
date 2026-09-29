"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { Plus, Package, Search, X, Users, UserPlus, UserMinus } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, EmptyState, Input, Select, SectionHeader } from "@/components/ui";
import { api, ApiError, fmtCOP, fmtDate } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Convenio {
  id: string; nombre: string; proveedor: string; descripcion: string;
  valor_cuota: number; periodicidad: string; estado: string; fecha_creacion: string; suscritos: number;
}
interface Suscripcion {
  id: string; convenio_id: string; vinculacion_id: string; estado: string;
  fecha_inicio: string; fecha_fin: string | null;
}
interface Persona { id: string; cedula: string; nombres: string; apellidos: string; }
interface Vinculacion { id: string; persona_id: string; }

export default function ConveniosPage() {
  const { ready, user } = useAuth();
  const [convenios, setConvenios] = useState<Convenio[]>([]);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [vinculaciones, setVinculaciones] = useState<Vinculacion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busqueda, setBusqueda] = useState("");

  // Detalle convenio seleccionado
  const [selectedConvenio, setSelectedConvenio] = useState<string | null>(null);
  const [suscripciones, setSuscripciones] = useState<Suscripcion[]>([]);
  const [loadingSubs, setLoadingSubs] = useState(false);
  const [showSuscribir, setShowSuscribir] = useState(false);

  const load = async () => {
    try {
      const [cs, ps, vs] = await Promise.all([
        api<Convenio[]>("/api/v1/convenios"),
        api<Persona[]>("/api/v1/maestros/personas?limit=500"),
        api<Vinculacion[]>("/api/v1/maestros/vinculaciones"),
      ]);
      setConvenios(cs); setPersonas(ps); setVinculaciones(vs);
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
    finally { setLoading(false); }
  };
  useEffect(() => { if (ready && user) load(); }, [ready, user]);

  const filtered = useMemo(() => {
    if (!busqueda.trim()) return convenios;
    const q = busqueda.toLowerCase();
    return convenios.filter((c) =>
      c.nombre.toLowerCase().includes(q) || c.proveedor.toLowerCase().includes(q)
    );
  }, [convenios, busqueda]);

  // Vinculaciones disponibles para suscribir (que no tengan suscripción activa)
  const vincsDisponibles = useMemo(() => {
    const activasIds = new Set(suscripciones.filter((s) => s.estado === "ACTIVA").map((s) => s.vinculacion_id));
    return vinculaciones.filter((v) => !activasIds.has(v.id));
  }, [vinculaciones, suscripciones]);

  if (!ready || !user) return null;

  const personaDeVinc = (vincId: string): Persona | null => {
    const v = vinculaciones.find((x) => x.id === vincId);
    return v ? personas.find((p) => p.id === v.persona_id) ?? null : null;
  };

  const loadSuscripciones = async (convenioId: string) => {
    setLoadingSubs(true);
    try {
      const subs = await api<Suscripcion[]>(`/api/v1/convenios/${convenioId}/suscripciones`);
      setSuscripciones(subs);
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
    finally { setLoadingSubs(false); }
  };

  const selectConvenio = (id: string) => {
    if (selectedConvenio === id) { setSelectedConvenio(null); setSuscripciones([]); return; }
    setSelectedConvenio(id);
    setShowSuscribir(false);
    loadSuscripciones(id);
  };

  const crearConvenio = async (fd: FormData) => {
    try {
      await api("/api/v1/convenios", {
        method: "POST",
        json: {
          nombre: fd.get("nombre"),
          proveedor: fd.get("proveedor"),
          descripcion: fd.get("descripcion") || "",
          valor_cuota: parseFloat(fd.get("valor_cuota") as string),
          periodicidad: fd.get("periodicidad"),
        },
      });
      setShowForm(false);
      load();
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };

  const suscribir = async (fd: FormData) => {
    if (!selectedConvenio) return;
    try {
      await api(`/api/v1/convenios/${selectedConvenio}/suscripciones`, {
        method: "POST",
        json: {
          vinculacion_id: fd.get("vinculacion_id"),
          fecha_inicio: fd.get("fecha_inicio"),
        },
      });
      setShowSuscribir(false);
      loadSuscripciones(selectedConvenio);
      load();
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };

  const cancelarSuscripcion = async (subId: string) => {
    if (!selectedConvenio) return;
    try {
      await api(`/api/v1/convenios/${selectedConvenio}/suscripciones/${subId}`, {
        method: "PATCH",
        json: { estado: "CANCELADA", fecha_fin: new Date().toISOString().split("T")[0] },
      });
      loadSuscripciones(selectedConvenio);
      load();
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };

  const cambiarEstadoConvenio = async (id: string, estado: string) => {
    try {
      await api(`/api/v1/convenios/${id}`, { method: "PATCH", json: { estado } });
      load();
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };

  const convSeleccionado = convenios.find((c) => c.id === selectedConvenio);

  return (
    <AppShell>
      <SectionHeader
        eyebrow="Servicios"
        title={<>Convenios<br /><span className="italic text-terracotta-600">descuento nomina</span></>}
        description={`${convenios.length} convenios registrados. Gestiona servicios y suscripciones de empleados.`}
        action={<Button onClick={() => setShowForm((s) => !s)}><Plus size={16} /> Nuevo convenio</Button>}
      />
      {error && (
        <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">
          {error}
          <button onClick={() => setError(null)} className="ml-3 underline">cerrar</button>
        </div>
      )}

      {/* Formulario nuevo convenio */}
      {showForm && (
        <Card className="mb-6 p-7">
          <div className="text-[11px] uppercase tracking-[0.18em] text-terracotta-600 font-semibold mb-4">Nuevo convenio</div>
          <form onSubmit={(e) => { e.preventDefault(); crearConvenio(new FormData(e.currentTarget)); }} className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Input label="Nombre del servicio" name="nombre" placeholder="Ej: Seguro funerario" required />
            <Input label="Proveedor" name="proveedor" placeholder="Ej: Seguros La Equidad" required />
            <Input label="Valor cuota mensual" name="valor_cuota" type="number" step="0.01" required />
            <Select label="Periodicidad" name="periodicidad" options={[
              { value: "MENSUAL", label: "Mensual" },
              { value: "QUINCENAL", label: "Quincenal" },
            ]} />
            <div className="md:col-span-2">
              <Input label="Descripcion" name="descripcion" placeholder="Descripcion del servicio..." />
            </div>
            <div className="md:col-span-3 flex gap-3 pt-2">
              <Button type="submit">Crear convenio</Button>
              <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancelar</Button>
            </div>
          </form>
        </Card>
      )}

      {/* Buscador */}
      <div className="relative mb-5 max-w-lg">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
        <input type="text" value={busqueda} onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por nombre o proveedor..."
          className="w-full bg-cream-50 border border-cream-300 pl-10 pr-10 py-2.5 text-ink-900 placeholder-ink-400 outline-none focus:border-ink-900 text-sm" />
        {busqueda && <button onClick={() => setBusqueda("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400"><X size={14} /></button>}
      </div>

      {loading ? <div className="h-32 skeleton" /> : filtered.length === 0 ? (
        <EmptyState title="Sin convenios" description="Crea un convenio para ofrecer servicios a los empleados." />
      ) : (
        <div className="space-y-4">
          {filtered.map((c) => (
            <Fragment key={c.id}>
              <Card className={`p-6 transition-all ${selectedConvenio === c.id ? "border-2 border-ink-900 shadow-lift" : ""}`}>
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-start gap-4 cursor-pointer" onClick={() => selectConvenio(c.id)}>
                    <div className="w-11 h-11 bg-ink-900 text-cream-50 flex items-center justify-center">
                      <Package size={18} />
                    </div>
                    <div>
                      <Badge tone={c.estado === "ACTIVO" ? "info" : c.estado === "SUSPENDIDO" ? "warn" : "neutral"}
                        className="mb-1">{c.estado}</Badge>
                      <div className="font-display text-xl text-ink-900">{c.nombre}</div>
                      <div className="text-sm text-ink-500 mt-0.5">{c.proveedor}</div>
                      {c.descripcion && <div className="text-xs text-ink-400 mt-1">{c.descripcion}</div>}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-display text-2xl text-ink-900 num">{fmtCOP(c.valor_cuota)}</div>
                    <div className="text-xs text-ink-500">/{c.periodicidad.toLowerCase()}</div>
                    <div className="flex items-center gap-1 mt-2 text-[11px] text-ink-400 font-mono justify-end">
                      <Users size={12} /> {c.suscritos} suscritos
                    </div>
                  </div>
                </div>

                <div className="flex gap-2 mt-3">
                  <Button size="sm" variant="secondary" onClick={() => selectConvenio(c.id)}>
                    <Users size={14} /> {selectedConvenio === c.id ? "Cerrar" : "Ver suscritos"}
                  </Button>
                  {c.estado === "ACTIVO" && (
                    <Button size="sm" variant="secondary" onClick={() => cambiarEstadoConvenio(c.id, "SUSPENDIDO")}>Suspender</Button>
                  )}
                  {c.estado === "SUSPENDIDO" && (
                    <Button size="sm" variant="secondary" onClick={() => cambiarEstadoConvenio(c.id, "ACTIVO")}>Reactivar</Button>
                  )}
                </div>
              </Card>

              {/* Panel de suscripciones */}
              {selectedConvenio === c.id && (
                <Card className="p-6 ml-6 border-l-4 border-l-terracotta-600">
                  <div className="flex items-center justify-between mb-4">
                    <div className="text-[11px] uppercase tracking-[0.18em] text-terracotta-600 font-semibold">
                      Empleados suscritos — {c.nombre}
                    </div>
                    {c.estado === "ACTIVO" && (
                      <Button size="sm" onClick={() => setShowSuscribir((s) => !s)}>
                        <UserPlus size={14} /> Suscribir empleado
                      </Button>
                    )}
                  </div>

                  {/* Form suscribir */}
                  {showSuscribir && (
                    <form onSubmit={(e) => { e.preventDefault(); suscribir(new FormData(e.currentTarget)); }}
                      className="flex items-end gap-4 mb-5 p-4 bg-cream-100 border border-cream-300">
                      <div className="flex-1">
                        <label className="block text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-1">Empleado</label>
                        <select name="vinculacion_id" required
                          className="w-full bg-cream-50 border border-cream-300 px-3 py-2 text-sm text-ink-900 outline-none focus:border-ink-900">
                          <option value="">-- Seleccionar --</option>
                          {vincsDisponibles.map((v) => {
                            const p = personas.find((x) => x.id === v.persona_id);
                            return p ? (
                              <option key={v.id} value={v.id}>{p.nombres} {p.apellidos} — CC {p.cedula}</option>
                            ) : null;
                          })}
                        </select>
                      </div>
                      <Input label="Fecha inicio" name="fecha_inicio" type="date" required
                        defaultValue={new Date().toISOString().split("T")[0]} />
                      <Button type="submit" size="sm">Suscribir</Button>
                      <Button type="button" size="sm" variant="ghost" onClick={() => setShowSuscribir(false)}>Cancelar</Button>
                    </form>
                  )}

                  {loadingSubs ? <div className="h-20 skeleton" /> : suscripciones.length === 0 ? (
                    <div className="text-sm text-ink-400 py-4 text-center">Sin suscripciones</div>
                  ) : (
                    <div className="space-y-2">
                      {suscripciones.map((s) => {
                        const p = personaDeVinc(s.vinculacion_id);
                        return (
                          <div key={s.id} className="flex items-center justify-between p-3 bg-cream-50 border border-cream-300">
                            <div className="flex items-center gap-3">
                              <div>
                                <div className="text-sm text-ink-900 font-medium">
                                  {p ? `${p.nombres} ${p.apellidos}` : `Vinc. ${s.vinculacion_id.slice(0, 8)}`}
                                </div>
                                <div className="text-[10px] text-ink-400 font-mono">
                                  {p ? `CC ${p.cedula}` : ""} · Desde {fmtDate(s.fecha_inicio)}
                                  {s.fecha_fin ? ` · Hasta ${fmtDate(s.fecha_fin)}` : ""}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              <Badge tone={s.estado === "ACTIVA" ? "success" : s.estado === "SUSPENDIDA" ? "warn" : "neutral"}>
                                {s.estado}
                              </Badge>
                              {s.estado === "ACTIVA" && (
                                <button onClick={() => cancelarSuscripcion(s.id)}
                                  className="text-[10px] text-terracotta-600 hover:underline flex items-center gap-1">
                                  <UserMinus size={12} /> Cancelar
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Resumen */}
                  {suscripciones.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-cream-300 flex items-center justify-between">
                      <span className="text-[11px] text-ink-400 font-mono">
                        {suscripciones.filter((s) => s.estado === "ACTIVA").length} activas de {suscripciones.length}
                      </span>
                      <span className="text-sm font-mono font-semibold text-ink-900 num">
                        Descuento mensual: {fmtCOP(c.valor_cuota * suscripciones.filter((s) => s.estado === "ACTIVA").length)}
                      </span>
                    </div>
                  )}
                </Card>
              )}
            </Fragment>
          ))}
        </div>
      )}
    </AppShell>
  );
}
