"use client";

import { useEffect, useState } from "react";
import { Plus, ChevronRight, ChevronDown } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, EmptyState, Input, Select, SectionHeader } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Dependencia {
  id: string;
  nombre: string;
  codigo: string;
  nivel: number;
  tipo: string;
  parent_id: string | null;
  children?: Dependencia[];
}

const TIPO_TONE: Record<string, "info" | "warn" | "success" | "neutral"> = {
  DIRECCION: "info", SUBDIVISION: "warn", GRUPO: "success",
};

function TreeNode({ node, depth = 0 }: { node: Dependencia; depth?: number }) {
  const [open, setOpen] = useState(true);
  const has = node.children && node.children.length > 0;
  return (
    <div>
      <div className="flex items-center gap-2 py-2 px-3 hover:bg-cream-100/50 transition-colors" style={{ paddingLeft: `${depth * 24 + 12}px` }}>
        {has ? (
          <button onClick={() => setOpen(!open)} className="text-ink-400">{open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}</button>
        ) : <span className="w-[14px]" />}
        <span className="text-sm text-ink-900 font-medium">{node.nombre}</span>
        <span className="text-[10px] text-ink-400 font-mono">{node.codigo}</span>
        <Badge tone={TIPO_TONE[node.tipo] ?? "neutral"}>{node.tipo}</Badge>
        <span className="text-[10px] text-ink-400">Nivel {node.nivel}</span>
      </div>
      {has && open && node.children!.map((c) => <TreeNode key={c.id} node={c} depth={depth + 1} />)}
    </div>
  );
}

export default function OrganigramaPage() {
  const { ready, user } = useAuth();
  const [tree, setTree] = useState<Dependencia[]>([]);
  const [flat, setFlat] = useState<Dependencia[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [body, setBody] = useState({ nombre: "", codigo: "", nivel: 1, tipo: "DIRECCION", parent_id: "" });

  const load = async () => {
    setLoading(true); setError(null);
    try {
      const data = await api<Dependencia[]>("/api/v1/dependencias/arbol");
      setTree(data);
      const flatten = (nodes: Dependencia[]): Dependencia[] => nodes.flatMap((n) => [n, ...flatten(n.children ?? [])]);
      setFlat(flatten(data));
    } catch (e) { setError(e instanceof ApiError ? e.message : "Error cargando organigrama"); }
    finally { setLoading(false); }
  };

  useEffect(() => { if (ready && user) load(); }, [ready, user]);
  if (!ready || !user) return null;

  const crear = async (e: React.FormEvent) => {
    e.preventDefault(); setError(null);
    try {
      await api("/api/v1/dependencias", { method: "POST", json: { ...body, parent_id: body.parent_id || null } });
      setShowForm(false); load();
    } catch (err) { setError(err instanceof ApiError ? err.message : "Error creando dependencia"); }
  };

  return (
    <AppShell>
      <SectionHeader eyebrow="Configuracion" title="Organigrama" description="Estructura organizacional por dependencias."
        action={<Button onClick={() => setShowForm((s) => !s)}><Plus size={16} /> Nueva dependencia</Button>} />
      {error && <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">{error}</div>}
      {showForm && (
        <Card className="mb-8 p-7">
          <div className="text-[11px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-4">Nueva dependencia</div>
          <form onSubmit={crear} className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Input label="Nombre" value={body.nombre} onChange={(e) => setBody({ ...body, nombre: e.target.value })} required />
            <Input label="Codigo" value={body.codigo} onChange={(e) => setBody({ ...body, codigo: e.target.value })} required />
            <Input label="Nivel" type="number" value={body.nivel} onChange={(e) => setBody({ ...body, nivel: parseInt(e.target.value) || 1 })} required />
            <Select label="Tipo" value={body.tipo} onChange={(e) => setBody({ ...body, tipo: e.target.value })}
              options={[{ value: "DIRECCION", label: "Direccion" }, { value: "SUBDIVISION", label: "Subdivision" }, { value: "GRUPO", label: "Grupo" }]} />
            <Select label="Dependencia padre" value={body.parent_id} onChange={(e) => setBody({ ...body, parent_id: e.target.value })}
              options={[{ value: "", label: "-- Raiz --" }, ...flat.map((d) => ({ value: d.id, label: `${d.codigo} - ${d.nombre}` }))]} />
            <div className="flex items-end gap-3">
              <Button type="submit">Crear</Button>
              <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancelar</Button>
            </div>
          </form>
        </Card>
      )}
      {loading ? <div className="h-32 skeleton" /> : tree.length === 0 ? (
        <EmptyState title="Sin dependencias" description="Crea la primera dependencia del organigrama." />
      ) : (
        <Card className="overflow-hidden divide-y divide-cream-300">
          {tree.map((n) => <TreeNode key={n.id} node={n} />)}
        </Card>
      )}
    </AppShell>
  );
}
