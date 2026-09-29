"use client";

import { useEffect, useState } from "react";
import { Plus, Shield, Check, X } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, EmptyState, Input, SectionHeader } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Permiso { id: string; codigo: string; nombre: string; tipo: string; modulo: string; }
interface Rol { id: string; nombre: string; descripcion: string; activo: boolean; permisos: string[]; }

export default function RolesPage() {
  const { ready, user } = useAuth();
  const [roles, setRoles] = useState<Rol[]>([]);
  const [permisos, setPermisos] = useState<Permiso[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [selectedRol, setSelectedRol] = useState<string | null>(null);
  const [editPermisos, setEditPermisos] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const [rs, ps] = await Promise.all([
        api<Rol[]>("/api/v1/admin/roles"),
        api<Permiso[]>("/api/v1/admin/permisos"),
      ]);
      setRoles(rs); setPermisos(ps);
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
    finally { setLoading(false); }
  };
  useEffect(() => { if (ready && user) load(); }, [ready, user]);

  if (!ready || !user) return null;

  const crear = async (fd: FormData) => {
    try {
      await api("/api/v1/admin/roles", { method: "POST", json: { nombre: fd.get("nombre"), descripcion: fd.get("descripcion") || "" } });
      setShowForm(false); load();
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };

  const selectRol = (rolId: string) => {
    if (selectedRol === rolId) { setSelectedRol(null); return; }
    setSelectedRol(rolId);
    const rol = roles.find(r => r.id === rolId);
    setEditPermisos(new Set(rol?.permisos || []));
  };

  const togglePermiso = (codigo: string) => {
    const next = new Set(editPermisos);
    if (next.has(codigo)) next.delete(codigo); else next.add(codigo);
    setEditPermisos(next);
  };

  const guardarPermisos = async () => {
    if (!selectedRol) return;
    setSaving(true);
    try {
      const permiso_ids = permisos.filter(p => editPermisos.has(p.codigo)).map(p => p.id);
      await api(`/api/v1/admin/roles/${selectedRol}/permisos`, { method: "PUT", json: { permiso_ids } });
      load();
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
    finally { setSaving(false); }
  };

  const eliminar = async (id: string) => {
    try { await api(`/api/v1/admin/roles/${id}`, { method: "DELETE" }); load(); setSelectedRol(null); }
    catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };

  // Agrupar permisos por módulo
  const permisosPorModulo: Record<string, Permiso[]> = {};
  for (const p of permisos) {
    (permisosPorModulo[p.modulo] ??= []).push(p);
  }

  const rolSeleccionado = roles.find(r => r.id === selectedRol);

  return (
    <AppShell>
      <SectionHeader eyebrow="Configuracion" title={<>Roles y<br /><span className="italic text-terracotta-600">permisos</span></>}
        description="Crear roles personalizados y asignar permisos de acceso a paginas y procesos."
        action={<Button onClick={() => setShowForm(s => !s)}><Plus size={16} /> Nuevo rol</Button>} />
      {error && <div className="mb-4 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">{error}<button onClick={() => setError(null)} className="ml-3 underline">cerrar</button></div>}

      {showForm && (
        <Card className="mb-6 p-7">
          <form onSubmit={e => { e.preventDefault(); crear(new FormData(e.currentTarget)); }} className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Input label="Nombre del rol" name="nombre" required placeholder="Ej: Contador" />
            <Input label="Descripcion" name="descripcion" placeholder="Acceso a reportes contables" />
            <div className="flex items-end gap-3"><Button type="submit">Crear</Button><Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancelar</Button></div>
          </form>
        </Card>
      )}

      {loading ? <div className="h-32 skeleton" /> : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Lista de roles */}
          <div className="space-y-2">
            <div className="text-[11px] uppercase tracking-[0.18em] text-ink-500 font-semibold mb-2">Roles ({roles.length})</div>
            {roles.map(r => (
              <button key={r.id} onClick={() => selectRol(r.id)}
                className={`w-full text-left p-4 border-2 transition-all ${selectedRol === r.id ? "border-terracotta-600 bg-terracotta-600/5" : "border-cream-300 bg-cream-50 hover:border-ink-900"}`}>
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-display text-lg text-ink-900">{r.nombre}</div>
                    <div className="text-[10px] text-ink-400 mt-0.5">{r.descripcion || "Sin descripcion"}</div>
                  </div>
                  <Badge tone="info">{r.permisos.length}</Badge>
                </div>
              </button>
            ))}
          </div>

          {/* Permisos del rol seleccionado */}
          <div className="md:col-span-2">
            {selectedRol && rolSeleccionado ? (
              <Card className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <div className="text-[11px] uppercase tracking-[0.18em] text-terracotta-600 font-semibold">Permisos de: {rolSeleccionado.nombre}</div>
                    <div className="text-sm text-ink-500 mt-1">{editPermisos.size} de {permisos.length} permisos seleccionados</div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={guardarPermisos} loading={saving}><Check size={14} /> Guardar</Button>
                    <Button size="sm" variant="secondary" onClick={() => eliminar(selectedRol)}>Eliminar rol</Button>
                  </div>
                </div>

                {Object.entries(permisosPorModulo).map(([modulo, perms]) => (
                  <div key={modulo} className="mb-4">
                    <div className="text-[10px] uppercase tracking-[0.14em] text-ink-400 font-semibold mb-2 flex items-center gap-2">
                      <Shield size={12} /> {modulo}
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-1">
                      {perms.map(p => {
                        const checked = editPermisos.has(p.codigo);
                        return (
                          <label key={p.id} className={`flex items-center gap-3 p-2 cursor-pointer transition-colors ${checked ? "bg-jade-50" : "hover:bg-cream-100"}`}>
                            <input type="checkbox" checked={checked} onChange={() => togglePermiso(p.codigo)}
                              className="w-4 h-4 accent-terracotta-600" />
                            <div>
                              <div className="text-sm text-ink-900">{p.nombre}</div>
                              <div className="text-[9px] text-ink-400 font-mono">{p.codigo}</div>
                            </div>
                            <Badge tone={p.tipo === "PAGINA" ? "info" : "warn"} className="ml-auto text-[8px]">{p.tipo}</Badge>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </Card>
            ) : (
              <Card className="p-8 text-center text-sm text-ink-400">
                <Shield size={36} className="text-ink-300 mx-auto mb-3" />
                Seleccione un rol para ver y editar sus permisos
              </Card>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
}
