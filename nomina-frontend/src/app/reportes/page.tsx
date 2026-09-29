"use client";

import { useCallback, useEffect, useState } from "react";
import { Download, FileText, Users, CreditCard, Scale, ClipboardList, TrendingUp } from "lucide-react";
import { ModulePage } from "@/components/module-page";
import { Card, Button, Select } from "@/components/ui";
import { api, apiBlob, ApiError, saveBlob } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Periodo {
  id: string;
  fecha_inicio: string;
  fecha_fin: string;
  estado: string;
}

const REPORTES = [
  { icon: FileText, titulo: "Nomina mensual", desc: "Devengados, deducciones y neto por empleado", fmt: "CSV / XLSX", type: "nomina-mensual" },
  { icon: Users, titulo: "Historico empleado", desc: "Evolucion de pagos por periodo", fmt: "CSV / PDF", type: "historico-empleado" },
  { icon: CreditCard, titulo: "Pagos a terceros", desc: "Libranzas, embargos, operadoras", fmt: "CSV", type: "pagos-terceros" },
  { icon: Scale, titulo: "Parafiscales", desc: "Aportes por operador y tipo", fmt: "CSV", type: "parafiscales" },
  { icon: ClipboardList, titulo: "Presupuestal", desc: "Ejecucion por rubro", fmt: "CSV / PDF", type: "presupuestal" },
  { icon: TrendingUp, titulo: "Retenciones", desc: "Base gravable y retencion por empleado", fmt: "CSV", type: "retenciones" },
];

export default function ReportesPage() {
  const { ready, user } = useAuth();
  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [periodoId, setPeriodoId] = useState("");
  const [formato, setFormato] = useState("CSV");
  const [generating, setGenerating] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadPeriodos = useCallback(async () => {
    try {
      const ps = await api<Periodo[]>("/api/v1/periodos");
      setPeriodos(ps);
      if (ps.length > 0) setPeriodoId(ps[0].id);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Error cargando periodos");
    }
  }, []);

  useEffect(() => {
    if (ready && user) loadPeriodos();
  }, [ready, user, loadPeriodos]);

  const generarReporte = async (type: string) => {
    if (!periodoId) {
      setError("Selecciona un periodo primero");
      return;
    }
    setGenerating(type);
    setError(null);
    try {
      const res = await apiBlob(`/api/v1/reportes/${type}?periodo_id=${periodoId}&formato=${formato}`);
      const blob = await res.blob();
      const contentDisposition = res.headers.get("content-disposition");
      let filename = `reporte-${type}.csv`;
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="?([^";\n]+)"?/);
        if (match) filename = match[1];
      }
      saveBlob(blob, filename);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Error generando reporte");
    } finally {
      setGenerating(null);
    }
  };

  return (
    <ModulePage
      eyebrow="Analitica · M22"
      title="Reportes consolidados"
      description="Exportes CSV/XLSX/PDF para analisis externo, contraloria, y auditoria. Todos los reportes se generan bajo el contexto del periodo seleccionado."
    >
      {error && (
        <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">
          {error}
        </div>
      )}

      <Card className="p-7 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Select
            label="Periodo"
            value={periodoId}
            onChange={(e) => setPeriodoId(e.target.value)}
            options={periodos.map((p) => ({
              value: p.id,
              label: `${p.fecha_inicio} – ${p.fecha_fin} (${p.estado})`,
            }))}
          />
          <Select
            label="Formato por defecto"
            value={formato}
            onChange={(e) => setFormato(e.target.value)}
            options={[
              { value: "CSV", label: "CSV" },
              { value: "XLSX", label: "Excel XLSX" },
              { value: "PDF", label: "PDF" },
            ]}
          />
        </div>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {REPORTES.map((r) => {
          const Icon = r.icon;
          return (
            <Card key={r.titulo} className="p-6">
              <div className="flex items-start gap-4 mb-4">
                <div className="w-10 h-10 bg-ink-900 text-cream-50 flex items-center justify-center flex-shrink-0">
                  <Icon size={18} />
                </div>
                <div className="min-w-0">
                  <div className="font-medium text-ink-900">{r.titulo}</div>
                  <div className="text-xs text-ink-500 mt-1">{r.desc}</div>
                  <div className="text-[10px] font-mono text-ink-400 mt-2 uppercase tracking-wider">{r.fmt}</div>
                </div>
              </div>
              <Button
                size="sm"
                variant="secondary"
                className="w-full"
                loading={generating === r.type}
                onClick={() => generarReporte(r.type)}
              >
                <Download size={14} /> Generar
              </Button>
            </Card>
          );
        })}
      </div>
    </ModulePage>
  );
}
