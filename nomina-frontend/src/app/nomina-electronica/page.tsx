"use client";

import { useEffect, useState } from "react";
import { FileText, Download } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, EmptyState, Select, SectionHeader } from "@/components/ui";
import { api, apiBlob, ApiError, fmtCOP, fmtDate, saveBlob } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Periodo { id: string; tipo: string; fecha_inicio: string; fecha_fin: string; estado: string; }
interface NE { id: string; periodo_id: string; vinculacion_id: string; tipo_documento: string; estado: string; cune: string | null; total_devengos: number; total_deducciones: number; total_neto: number; fecha_generacion: string; }

export default function NominaElectronicaPage() {
  const { ready, user } = useAuth();
  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [selectedPeriodo, setSelectedPeriodo] = useState("");
  const [documentos, setDocumentos] = useState<NE[]>([]);
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (ready && user) {
      api<Periodo[]>("/api/v1/periodos").then(setPeriodos).catch(() => {});
    }
  }, [ready, user]);

  if (!ready || !user) return null;

  const cargarDocumentos = async (pid: string) => {
    setSelectedPeriodo(pid);
    if (!pid) { setDocumentos([]); return; }
    setLoading(true);
    try {
      setDocumentos(await api<NE[]>(`/api/v1/nomina-electronica/${pid}`));
    } catch { setDocumentos([]); }
    finally { setLoading(false); }
  };

  const generar = async () => {
    if (!selectedPeriodo) return;
    setGenerating(true); setError(null);
    try {
      const docs = await api<NE[]>("/api/v1/nomina-electronica/generar", {
        method: "POST", json: { periodo_id: selectedPeriodo },
      });
      setDocumentos(docs);
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
    finally { setGenerating(false); }
  };

  const descargarXml = (vincId: string) => {
    apiBlob(`/api/v1/nomina-electronica/${selectedPeriodo}/${vincId}/xml`)
      .then((res) => res.blob())
      .then((blob) => saveBlob(blob, `NE_${vincId.slice(0, 8)}.xml`))
      .catch((e) => setError(e instanceof ApiError ? e.message : "Error descargando XML"));
  };

  return (
    <AppShell>
      <SectionHeader eyebrow="Cierre · DIAN" title={<>Nomina<br /><span className="italic text-terracotta-600">electronica</span></>}
        description="Generar documentos XML UBL 2.1 para transmision a la DIAN (Resolucion 000013/2021)." />
      {error && <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">{error}</div>}

      <Card className="p-7 mb-6">
        <div className="flex items-end gap-5">
          <div className="flex-1 max-w-md">
            <Select label="Periodo" value={selectedPeriodo} onChange={(e) => cargarDocumentos(e.target.value)}
              options={[{ value: "", label: "-- Seleccionar --" }, ...periodos.map(p => ({ value: p.id, label: `${fmtDate(p.fecha_inicio)} → ${fmtDate(p.fecha_fin)} · ${p.estado}` }))]} />
          </div>
          <Button onClick={generar} loading={generating} disabled={!selectedPeriodo}>
            <FileText size={16} /> Generar documentos DIAN
          </Button>
        </div>
      </Card>

      {loading ? <div className="h-32 skeleton" /> : documentos.length === 0 ? (
        selectedPeriodo ? <EmptyState title="Sin documentos" description="Genere los documentos para este periodo." /> : null
      ) : (
        <Card className="overflow-hidden">
          <div className="px-5 py-3 bg-cream-100 rule-bottom flex items-center justify-between">
            <span className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold">{documentos.length} documentos generados</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-cream-100 rule-bottom">
                <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-ink-500">
                  <th className="px-5 py-3 font-semibold">CUNE</th>
                  <th className="px-5 py-3 font-semibold">Estado</th>
                  <th className="px-5 py-3 font-semibold text-right">Devengos</th>
                  <th className="px-5 py-3 font-semibold text-right">Deducciones</th>
                  <th className="px-5 py-3 font-semibold text-right">Neto</th>
                  <th className="px-5 py-3 w-20"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200">
                {documentos.map(d => (
                  <tr key={d.id} className="hover:bg-cream-100/50">
                    <td className="px-5 py-3 text-[10px] font-mono text-ink-500">{d.cune?.slice(0, 20)}...</td>
                    <td className="px-5 py-3"><Badge tone="info">{d.estado}</Badge></td>
                    <td className="px-5 py-3 text-right font-mono text-sm num">{fmtCOP(d.total_devengos)}</td>
                    <td className="px-5 py-3 text-right font-mono text-sm num">{fmtCOP(d.total_deducciones)}</td>
                    <td className="px-5 py-3 text-right font-mono text-sm font-semibold num">{fmtCOP(d.total_neto)}</td>
                    <td className="px-5 py-3"><button onClick={() => descargarXml(d.vinculacion_id)} className="text-terracotta-600 hover:underline text-[10px] flex items-center gap-1"><Download size={12} /> XML</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </AppShell>
  );
}
