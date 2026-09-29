"use client";

import { useEffect, useState } from "react";
import { Plus, Key, Trash2, Shield, Check } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, EmptyState, Input, Select, SectionHeader } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Usuario { id: string; email: string; nombre_completo: string; rol: string; tenant_id: string | null; activo: boolean; last_login_at: string | null; created_at: string | null; }
interface Rol { id: string; nombre: string; descripcion: string; permisos: string[]; }
interface UsuarioRoles { usuario_id: string; roles: Rol[]; }

const ROLES_SISTEMA = [
  { value: "EMPLEADO", label: "Empleado" },
  { value: "AUXILIAR", label: "Auxiliar" },
  { value: "AUDITOR", label: "Auditor" },
  { value: "DIRECTIVO", label: "Directivo" },
  { value: "AUTORIZADOR", label: "Autorizador" },
  { value: "JEFE_NOMINA", label: "Jefe de nomina" },
  { value: "ADMIN", label: "Admin" },
  { value: "SUPER_ADMIN", label: "Super admin" },
];

export default function UsuariosPage() {
  const { ready, user } = useAuth();
  const [usuarios, setUsuarios] = useState<Usuario[]>([]);
  const [rolesDisponibles, setRolesDisponibles] = useState<Rol[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [showResetPw, setShowResetPw] = useState<string | null>(null);
  const [editRoles, setEditRoles] = useState<string | null>(null);
  const [selectedRoles, setSelectedRoles] = useState<Set<string>>(new Set());
  const [userRolesCache, setUserRolesCache] = useState<Record<string, string[]>>({});

  const load = async () => {
    try {
      const [us, rs] = await Promise.all([
        api<Usuario[]>("/api/v1/admin/usuarios"),
        api<Rol[]>("/api/v1/admin/roles"),
      ]);
      setUsuarios(us); setRolesDisponibles(rs);
      // Cargar roles por usuario
      const cache: Record<string, string[]> = {};
      for (const u of us.slice(0, 30)) {
        try {
          const ur = await api<UsuarioRoles>(`/api/v1/admin/usuarios/${u.id}/roles`);
          cache[u.id] = ur.roles.map(r => r.id);
        } catch { cache[u.id] = []; }
      }
      setUserRolesCache(cache);
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
    finally { setLoading(false); }
  };
  useEffect(() => { if (ready && user) load(); }, [ready, user]);

  if (!ready || !user) return null;

  const crear = async (fd: FormData) => {
    try {
      await api("/api/v1/admin/usuarios", { method: "POST", json: {
        email: fd.get("email"), password: fd.get("password"),
        nombre_completo: fd.get("nombre_completo"), rol: fd.get("rol") || "EMPLEADO",
      }});
      setShowForm(false); load();
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };

  const abrirEditRoles = async (uid: string) => {
    if (editRoles === uid) { setEditRoles(null); return; }
    setEditRoles(uid);
    const ids = userRolesCache[uid] || [];
    setSelectedRoles(new Set(ids));
  };

  const guardarRoles = async () => {
    if (!editRoles) return;
    try {
      await api(`/api/v1/admin/usuarios/${editRoles}/roles`, {
        method: "PUT", json: { rol_ids: Array.from(selectedRoles) },
      });
      setEditRoles(null);
      load();
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };

  const toggleRol = (rolId: string) => {
    const next = new Set(selectedRoles);
    if (next.has(rolId)) next.delete(rolId); else next.add(rolId);
    setSelectedRoles(next);
  };

  const resetPassword = async (id: string, pw: string) => {
    try {
      await api(`/api/v1/admin/usuarios/${id}/reset-password`, { method: "POST", json: { nueva_password: pw } });
      setShowResetPw(null);
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };

  const desactivar = async (id: string) => {
    try { await api(`/api/v1/admin/usuarios/${id}`, { method: "DELETE" }); load(); }
    catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };

  return (
    <AppShell>
      <SectionHeader eyebrow="Administracion" title={<>Usuarios</>}
        description="Gestionar usuarios, asignar multiples roles."
        action={<Button onClick={() => setShowForm(s => !s)}><Plus size={16} /> Nuevo usuario</Button>} />
      {error && <div className="mb-4 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">{error}<button onClick={() => setError(null)} className="ml-3 underline">cerrar</button></div>}

      {showForm && (
        <Card className="mb-6 p-7">
          <div className="text-[11px] uppercase tracking-[0.18em] text-terracotta-600 font-semibold mb-4">Nuevo usuario</div>
          <form onSubmit={e => { e.preventDefault(); crear(new FormData(e.currentTarget)); }} className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Input label="Nombre completo" name="nombre_completo" required />
            <Input label="Email" name="email" type="email" required />
            <Input label="Password" name="password" type="password" required />
            <Select label="Rol" name="rol" required defaultValue="EMPLEADO" options={ROLES_SISTEMA} />
            <div className="md:col-span-3 flex gap-3"><Button type="submit">Crear usuario</Button><Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancelar</Button></div>
          </form>
        </Card>
      )}

      {loading ? <div className="h-32 skeleton" /> : usuarios.length === 0 ? (
        <EmptyState title="Sin usuarios" />
      ) : (
        <div className="space-y-3">
          {usuarios.map(u => {
            const userRolIds = userRolesCache[u.id] || [];
            const userRolNames = rolesDisponibles.filter(r => userRolIds.includes(r.id)).map(r => r.nombre);
            const isEditing = editRoles === u.id;

            return (
              <Card key={u.id} className={`p-5 ${isEditing ? "border-2 border-terracotta-600" : ""}`}>
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4">
                    <div className={`w-10 h-10 flex items-center justify-center text-cream-50 ${u.activo ? "bg-ink-900" : "bg-ink-400"}`}>
                      <Shield size={18} />
                    </div>
                    <div>
                      <div className="text-sm text-ink-900 font-medium">{u.nombre_completo}</div>
                      <div className="text-[10px] text-ink-400 font-mono">{u.email}</div>
                      <div className="flex gap-1 mt-1.5 flex-wrap">
                        {userRolNames.length > 0 ? userRolNames.map(n => (
                          <Badge key={n} tone="info">{n}</Badge>
                        )) : (
                          <Badge tone="neutral">Sin roles asignados</Badge>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge tone={u.activo ? "success" : "danger"}>{u.activo ? "Activo" : "Inactivo"}</Badge>
                    <div className="text-[10px] text-ink-400 font-mono">
                      {u.last_login_at ? new Date(u.last_login_at).toLocaleDateString("es-CO") : "Nunca"}
                    </div>
                    <div className="flex gap-1">
                      <button onClick={() => abrirEditRoles(u.id)} title="Asignar roles"
                        className="text-ink-400 hover:text-terracotta-600 p-1"><Shield size={14} /></button>
                      <button onClick={() => setShowResetPw(showResetPw === u.id ? null : u.id)} title="Reset password"
                        className="text-ink-400 hover:text-terracotta-600 p-1"><Key size={14} /></button>
                      {u.activo && <button onClick={() => desactivar(u.id)} title="Desactivar"
                        className="text-ink-400 hover:text-terracotta-600 p-1"><Trash2 size={14} /></button>}
                    </div>
                  </div>
                </div>

                {/* Reset password */}
                {showResetPw === u.id && (
                  <form onSubmit={e => { e.preventDefault(); resetPassword(u.id, new FormData(e.currentTarget).get("pw") as string); }}
                    className="mt-3 pt-3 border-t border-cream-300 flex gap-2 items-end">
                    <input name="pw" type="password" placeholder="Nueva password" required
                      className="bg-cream-50 border border-cream-300 px-3 py-2 text-sm outline-none flex-1 max-w-xs" />
                    <Button type="submit" size="sm">Cambiar</Button>
                    <Button type="button" size="sm" variant="ghost" onClick={() => setShowResetPw(null)}>Cancelar</Button>
                  </form>
                )}

                {/* Asignar roles */}
                {isEditing && (
                  <div className="mt-3 pt-3 border-t border-cream-300">
                    <div className="text-[10px] uppercase tracking-[0.14em] text-terracotta-600 font-semibold mb-2">Asignar roles</div>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mb-3">
                      {rolesDisponibles.map(r => {
                        const checked = selectedRoles.has(r.id);
                        return (
                          <label key={r.id} className={`flex items-center gap-2 p-2 cursor-pointer border transition-all ${checked ? "border-terracotta-600 bg-terracotta-50" : "border-cream-300 bg-cream-50 hover:border-ink-900"}`}>
                            <input type="checkbox" checked={checked} onChange={() => toggleRol(r.id)}
                              className="w-4 h-4 accent-terracotta-600" />
                            <div>
                              <div className="text-sm text-ink-900">{r.nombre}</div>
                              <div className="text-[9px] text-ink-400">{r.permisos.length} permisos</div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                    <div className="flex gap-2">
                      <Button size="sm" onClick={guardarRoles}><Check size={14} /> Guardar roles</Button>
                      <Button size="sm" variant="ghost" onClick={() => setEditRoles(null)}>Cancelar</Button>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
