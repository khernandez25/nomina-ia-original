"use client";

import { useEffect, useState } from "react";
import { Plus, Search, FileText, Download, CheckCircle, AlertTriangle } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, EmptyState, Input, SectionHeader } from "@/components/ui";
import { API_BASE, api, fmtDate } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Formacion {
  id: string;
  titulo: string;
  institucion: string;
  nivel_educativo_id: string;
  fecha_grado: string | null;
  en_curso: boolean;
  modalidad: string | null;
  pais: string;
}

interface Experiencia {
  id: string;
  cargo: string;
  entidad: string;
  tipo: string;
  fecha_desde: string;
  fecha_hasta: string | null;
  es_actual: boolean;
  meses: number;
}

interface HojaVidaCompleta {
  persona_id: string;
  nombres: string;
  apellidos: string;
  cedula: string;
  foto_url: string | null;
  formacion: Formacion[];
  experiencia: Experiencia[];
  total_meses_experiencia: number;
  total_meses_experiencia_publica: number;
  total_meses_experiencia_privada: number;
  nivel_educativo_maximo: { nombre: string } | null;
}

export default function HojaVidaPage() {
  const { user } = useAuth();
  const [personaId, setPersonaId] = useState("");
  const [hv, setHv] = useState<HojaVidaCompleta | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function buscar() {
    if (!personaId) return;
    setLoading(true);
    setError("");
    try {
      const data = await api<HojaVidaCompleta>(`/api/v1/hoja-vida/${personaId}/completa`);
      setHv(data);
    } catch (e: any) {
      setError(e.message || "Error al buscar");
      setHv(null);
    } finally {
      setLoading(false);
    }
  }

  async function descargarPdf() {
    if (!personaId) return;
    try {
      window.open(`${API_BASE}/api/v1/hoja-vida/${personaId}/pdf`, "_blank");
    } catch {
      setError("No se pudo generar el PDF");
    }
  }

  return (
    <AppShell>
      <SectionHeader title="Hoja de Vida Integral" description="Consulta y gestión de hojas de vida de empleados" />

      <div className="flex gap-3 mb-6">
        <Input
          placeholder="ID de persona..."
          value={personaId}
          onChange={(e) => setPersonaId(e.target.value)}
          data-testid="hoja-vida-persona-input"
        />
        <Button onClick={buscar} disabled={loading} data-testid="hoja-vida-buscar-btn">
          <Search className="w-4 h-4 mr-1" /> Buscar
        </Button>
      </div>

      {error && <p className="text-red-500 mb-4">{error}</p>}

      {hv && (
        <div className="space-y-6">
          {/* Header */}
          <Card>
            <div className="flex justify-between items-start">
              <div>
                <h2 className="text-xl font-semibold">{hv.nombres} {hv.apellidos}</h2>
                <p className="text-neutral-500">C.C. {hv.cedula}</p>
              </div>
              <Button variant="secondary" onClick={descargarPdf} data-testid="hoja-vida-pdf-btn">
                <Download className="w-4 h-4 mr-1" /> PDF
              </Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4">
              <div>
                <p className="text-sm text-neutral-500">Nivel educativo máximo</p>
                <p className="font-medium">{hv.nivel_educativo_maximo?.nombre || "Sin registro"}</p>
              </div>
              <div>
                <p className="text-sm text-neutral-500">Experiencia total</p>
                <p className="font-medium">{hv.total_meses_experiencia} meses</p>
              </div>
              <div>
                <p className="text-sm text-neutral-500">Exp. pública / privada</p>
                <p className="font-medium">{hv.total_meses_experiencia_publica} / {hv.total_meses_experiencia_privada} meses</p>
              </div>
            </div>
          </Card>

          {/* Formación */}
          <Card>
            <h3 className="text-lg font-semibold mb-3">Formación Académica ({hv.formacion.length})</h3>
            {hv.formacion.length === 0 ? (
              <p className="text-neutral-500">Sin registros</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="pb-2">Título</th>
                    <th className="pb-2">Institución</th>
                    <th className="pb-2">Fecha grado</th>
                    <th className="pb-2">Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {hv.formacion.map((f) => (
                    <tr key={f.id} className="border-b last:border-0">
                      <td className="py-2">{f.titulo}</td>
                      <td className="py-2">{f.institucion}</td>
                      <td className="py-2">{f.fecha_grado ? fmtDate(f.fecha_grado) : "—"}</td>
                      <td className="py-2">
                        <Badge tone={f.en_curso ? "info" : "success"}>
                          {f.en_curso ? "En curso" : "Graduado"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>

          {/* Experiencia */}
          <Card>
            <h3 className="text-lg font-semibold mb-3">Experiencia Laboral ({hv.experiencia.length})</h3>
            {hv.experiencia.length === 0 ? (
              <p className="text-neutral-500">Sin registros</p>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left">
                    <th className="pb-2">Cargo</th>
                    <th className="pb-2">Entidad</th>
                    <th className="pb-2">Tipo</th>
                    <th className="pb-2">Desde</th>
                    <th className="pb-2">Hasta</th>
                    <th className="pb-2">Meses</th>
                  </tr>
                </thead>
                <tbody>
                  {hv.experiencia.map((e) => (
                    <tr key={e.id} className="border-b last:border-0">
                      <td className="py-2">{e.cargo}</td>
                      <td className="py-2">{e.entidad}</td>
                      <td className="py-2"><Badge tone="neutral">{e.tipo}</Badge></td>
                      <td className="py-2">{fmtDate(e.fecha_desde)}</td>
                      <td className="py-2">{e.fecha_hasta ? fmtDate(e.fecha_hasta) : "Actual"}</td>
                      <td className="py-2 font-medium">{e.meses}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </Card>
        </div>
      )}
    </AppShell>
  );
}
