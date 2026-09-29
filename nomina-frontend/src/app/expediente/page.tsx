"use client";
import { useEffect, useMemo, useState } from "react";
import { Upload, Search, FileText, Download, Trash2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, EmptyState, Input, Select, SectionHeader } from "@/components/ui";
import { api, apiBlob, ApiError, fmtDate, saveBlob } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Documento { id: string; nombre: string; tipo_documento: string; fecha_documento: string; content_type: string; tamano_bytes: number; }
interface Persona { id: string; cedula: string; tipo_documento: string; nombres: string; apellidos: string; }
interface Vinculacion { id: string; persona_id: string; estado: string; }
const TIPOS = ["acta_posesion","resolucion","certificacion","soporte_formacion","evaluacion","acto_administrativo","otro"];

export default function ExpedientePage() {
  const { ready, user } = useAuth();
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [vinculaciones, setVinculaciones] = useState<Vinculacion[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [seleccionado, setSeleccionado] = useState<{ persona: Persona; vinculacion: Vinculacion } | null>(null);
  const [vincId, setVincId] = useState("");
  const [docs, setDocs] = useState<Documento[]>([]);
  const [total, setTotal] = useState(0);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!ready || !user) return;
    Promise.all([
      api<Persona[]>("/api/v1/maestros/personas?limit=500"),
      api<Vinculacion[]>("/api/v1/maestros/vinculaciones"),
    ]).then(([ps, vs]) => { setPersonas(ps); setVinculaciones(vs); }).catch(() => {});
  }, [ready, user]);

  const resultados = useMemo(() => {
    if (!busqueda.trim()) return [];
    const q = busqueda.toLowerCase();
    return personas
      .filter((p) => p.cedula.toLowerCase().includes(q) || `${p.nombres} ${p.apellidos}`.toLowerCase().includes(q))
      .slice(0, 10);
  }, [busqueda, personas]);

  const seleccionarPersona = (persona: Persona) => {
    const vinc = vinculaciones.find((v) => v.persona_id === persona.id && v.estado !== "RETIRADA")
      ?? vinculaciones.find((v) => v.persona_id === persona.id);
    if (!vinc) {
      setError("Esta persona no tiene vinculación registrada");
      return;
    }
    setSeleccionado({ persona, vinculacion: vinc });
    setVincId(vinc.id);
    setBusqueda("");
    setError("");
    buscar(vinc.id);
  };

  async function buscar(id?: string) {
    const target = id ?? vincId;
    if (!target) return;
    setLoading(true);
    setError("");
    try {
      const data = await api<{ items: Documento[]; total: number }>(`/api/v1/expediente/${target}/documentos`);
      setDocs(data.items || []);
      setTotal(data.total || 0);
    } catch (e: any) {
      setError(e.message || "Error al buscar documentos");
      setDocs([]);
    } finally {
      setLoading(false);
    }
  }

  async function descargar(docId: string, nombre: string) {
    try {
      const res = await apiBlob(`/api/v1/expediente/documentos/${docId}/descargar`);
      saveBlob(await res.blob(), nombre);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Error al descargar el documento");
    }
  }

  return (
    <AppShell>
      <SectionHeader title="Expediente Digital" description="Documentos del empleado" />
      <Card className="p-6 mb-6">
        <div className="relative">
          <Input
            label="Buscar empleado"
            placeholder="Cédula o nombre del empleado..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            data-testid="exp-vinc-input"
          />
          <Search size={16} className="absolute right-3 top-[34px] text-ink-400 pointer-events-none" />
        </div>
        {resultados.length > 0 && (
          <div className="mt-2 border border-cream-300 max-h-60 overflow-y-auto">
            {resultados.map((p) => (
              <button
                key={p.id}
                onClick={() => seleccionarPersona(p)}
                className="w-full text-left px-4 py-3 hover:bg-cream-100 transition-colors border-b border-cream-200 last:border-0"
              >
                <div className="text-sm font-medium text-ink-900">{p.nombres} {p.apellidos}</div>
                <div className="text-xs text-ink-500 font-mono">{p.tipo_documento} {p.cedula}</div>
              </button>
            ))}
          </div>
        )}
        {seleccionado && (
          <div className="mt-3 flex items-center justify-between px-4 py-3 bg-cream-100">
            <div className="text-sm text-ink-900 font-medium">{seleccionado.persona.nombres} {seleccionado.persona.apellidos}</div>
            <Button size="sm" variant="ghost" onClick={() => buscar()} loading={loading} data-testid="exp-buscar-btn"><Search className="w-3 h-3 mr-1" /> Refrescar</Button>
          </div>
        )}
      </Card>
      {error && <p className="text-red-500 mb-4" role="alert">{error}</p>}
      {docs.length > 0 ? (
        <Card><div className="overflow-x-auto">
          <p className="text-sm text-neutral-500 mb-3">{total} documentos</p>
          <table className="w-full text-sm">
            <thead><tr className="border-b text-left"><th className="pb-2">Nombre</th><th className="pb-2">Tipo</th><th className="pb-2">Fecha</th><th className="pb-2">Tamaño</th><th className="pb-2"></th></tr></thead>
            <tbody>
              {docs.map((d) => (
                <tr key={d.id} className="border-b last:border-0">
                  <td className="py-2 font-medium">{d.nombre}</td>
                  <td className="py-2"><Badge tone="neutral">{d.tipo_documento}</Badge></td>
                  <td className="py-2">{fmtDate(d.fecha_documento)}</td>
                  <td className="py-2 text-neutral-500">{(d.tamano_bytes / 1024).toFixed(0)} KB</td>
                  <td className="py-2"><Button size="sm" variant="ghost" onClick={() => descargar(d.id, d.nombre)} data-testid={`exp-download-${d.id}`}><Download className="w-3 h-3" /></Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div></Card>
      ) : <EmptyState icon={FileText} title="Sin documentos" description="Busque un empleado por cédula o nombre" />}
    </AppShell>
  );
}
