"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import {
  FileText,
  FileCheck,
  LogOut,
  Banknote,
  Search,
  ChevronDown,
  ChevronUp,
  Download,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Button, Card, SectionHeader, Badge, Input } from "@/components/ui";
import { api, apiBlob, ApiError, fmtDate, saveBlob } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Persona {
  id: string;
  cedula: string;
  tipo_documento: string;
  nombres: string;
  apellidos: string;
}

interface Vinculacion {
  id: string;
  persona_id: string;
  cargo: string;
  fecha_ingreso: string;
  fecha_retiro: string | null;
  salario_base: number;
}

interface EmpSeleccionado {
  persona: Persona;
  vinculacion: Vinculacion;
}

const DEFAULT_EMPRESA = {
  nit: "900123456-1",
  razon_social: "Empresa de Ejemplo S.A.S.",
  representante_legal: "Juan Representante",
};

async function downloadPdf(endpoint: string, filename: string, body: Record<string, unknown>) {
  const res = await apiBlob(endpoint, { method: "POST", json: body });
  saveBlob(await res.blob(), filename);
}

export default function DocumentosPage() {
  const { ready, user } = useAuth();
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [vinculaciones, setVinculaciones] = useState<Vinculacion[]>([]);
  const [busqueda, setBusqueda] = useState("");
  const [seleccionado, setSeleccionado] = useState<EmpSeleccionado | null>(null);
  const [empresa, setEmpresa] = useState(DEFAULT_EMPRESA);
  const [showEmpresa, setShowEmpresa] = useState(false);
  const [loading, setLoading] = useState(false);
  const [generando, setGenerando] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [ps, vs] = await Promise.all([
        api<Persona[]>("/api/v1/maestros/personas?limit=500"),
        api<Vinculacion[]>("/api/v1/maestros/vinculaciones"),
      ]);
      setPersonas(ps);
      setVinculaciones(vs);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Error cargando datos");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!ready || !user) return;
    // Precargar datos institucionales reales en vez de dejar los valores de
    // ejemplo (auditoría §8) — si el usuario nunca configuró /entidad, se
    // queda con DEFAULT_EMPRESA y sigue pudiendo editarlo a mano.
    api<typeof DEFAULT_EMPRESA>("/api/v1/entidad")
      .then((e) => setEmpresa({ nit: e.nit, razon_social: e.razon_social, representante_legal: e.representante_legal }))
      .catch(() => {});
  }, [ready, user]);

  useEffect(() => {
    if (ready && user) load();
  }, [ready, user, load]);

  const resultados = useMemo(() => {
    if (!busqueda.trim()) return [];
    const q = busqueda.toLowerCase();
    return personas
      .filter(
        (p) =>
          p.cedula.toLowerCase().includes(q) ||
          `${p.nombres} ${p.apellidos}`.toLowerCase().includes(q)
      )
      .slice(0, 10);
  }, [busqueda, personas]);

  const seleccionar = (persona: Persona) => {
    const vinc = vinculaciones.find((v) => v.persona_id === persona.id);
    if (!vinc) {
      setError("No se encontro vinculacion activa para esta persona");
      return;
    }
    setSeleccionado({ persona, vinculacion: vinc });
    setBusqueda("");
    setError(null);
  };

  const esRetirado = seleccionado?.vinculacion.fecha_retiro != null;

  const generar = async (tipo: string, endpoint: string) => {
    if (!seleccionado) return;
    setGenerando(tipo);
    setError(null);
    setSuccess(null);
    try {
      const body = {
        vinculacion_id: seleccionado.vinculacion.id,
        empresa_nit: empresa.nit,
        empresa_razon_social: empresa.razon_social,
        empresa_representante_legal: empresa.representante_legal,
      };
      const nombre = `${seleccionado.persona.nombres}_${seleccionado.persona.apellidos}`;
      const filename = `${tipo}_${nombre}.pdf`.replace(/\s+/g, "_");
      await downloadPdf(endpoint, filename, body);
      setSuccess(`${tipo} generado correctamente`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error generando documento");
    } finally {
      setGenerando(null);
    }
  };

  if (!ready || !user) return null;

  const documentos = [
    {
      id: "certificado-laboral",
      nombre: "Certificado Laboral",
      descripcion: "Certificacion de vinculacion laboral vigente con datos de cargo y salario.",
      icon: FileText,
      endpoint: "/api/v1/documentos/certificado-laboral",
      visible: true,
    },
    {
      id: "carta-ingreso",
      nombre: "Carta de Ingreso",
      descripcion: "Carta formal de vinculacion con fecha de ingreso, cargo y condiciones.",
      icon: FileCheck,
      endpoint: "/api/v1/documentos/carta-ingreso",
      visible: true,
    },
    {
      id: "carta-retiro",
      nombre: "Carta de Retiro",
      descripcion: "Certificacion de finalizacion del contrato con fechas y motivo.",
      icon: LogOut,
      endpoint: "/api/v1/documentos/carta-retiro",
      visible: esRetirado,
    },
    {
      id: "comprobante-liquidacion",
      nombre: "Comprobante Liquidacion",
      descripcion: "Detalle de la liquidacion definitiva de prestaciones sociales.",
      icon: Banknote,
      endpoint: "/api/v1/documentos/comprobante-liquidacion",
      visible: esRetirado,
    },
  ];

  return (
    <AppShell>
      <SectionHeader
        eyebrow="Gestion Humana · M31"
        title={
          <>
            Centro de
            <br />
            <span className="italic text-terracotta-600">documentos</span>
          </>
        }
        description="Generacion de certificados, cartas y comprobantes para empleados activos y retirados."
      />

      {error && (
        <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">
          {error}
        </div>
      )}
      {success && (
        <div className="mb-6 px-4 py-3 border border-jade-600/40 bg-jade-50 text-sm text-jade-700">
          {success}
        </div>
      )}

      {/* Search */}
      <Card className="p-6 mb-8">
        <div className="relative">
          <Input
            label="Buscar empleado"
            placeholder="Cedula o nombre del empleado..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
          />
          <Search
            size={16}
            className="absolute right-3 top-[34px] text-ink-400 pointer-events-none"
          />
        </div>

        {resultados.length > 0 && (
          <div className="mt-2 border border-cream-300 max-h-60 overflow-y-auto">
            {resultados.map((p) => (
              <button
                key={p.id}
                onClick={() => seleccionar(p)}
                className="w-full text-left px-4 py-3 hover:bg-cream-100 transition-colors border-b border-cream-200 last:border-0"
              >
                <div className="text-sm font-medium text-ink-900">
                  {p.nombres} {p.apellidos}
                </div>
                <div className="text-xs text-ink-500 font-mono">
                  {p.tipo_documento} {p.cedula}
                </div>
              </button>
            ))}
          </div>
        )}
      </Card>

      {/* Employee info card */}
      {seleccionado && (
        <Card className="p-6 mb-8">
          <div className="flex items-start justify-between">
            <div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-2">
                Empleado seleccionado
              </div>
              <div className="font-display text-2xl text-ink-900 tracking-tightest">
                {seleccionado.persona.nombres} {seleccionado.persona.apellidos}
              </div>
              <div className="mt-3 grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <div className="text-[10px] uppercase tracking-[0.12em] text-ink-400 font-semibold">
                    Cedula
                  </div>
                  <div className="text-sm font-mono text-ink-700">
                    {seleccionado.persona.cedula}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-[0.12em] text-ink-400 font-semibold">
                    Cargo
                  </div>
                  <div className="text-sm text-ink-700">
                    {seleccionado.vinculacion.cargo}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-[0.12em] text-ink-400 font-semibold">
                    Fecha ingreso
                  </div>
                  <div className="text-sm text-ink-700">
                    {fmtDate(seleccionado.vinculacion.fecha_ingreso)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-[0.12em] text-ink-400 font-semibold">
                    Estado
                  </div>
                  <Badge tone={esRetirado ? "danger" : "success"}>
                    {esRetirado ? "Retirado" : "Activo"}
                  </Badge>
                </div>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Document generation cards */}
      {seleccionado && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-8">
          {documentos
            .filter((d) => d.visible)
            .map((doc) => {
              const Icon = doc.icon;
              const isGenerating = generando === doc.nombre;
              return (
                <Card key={doc.id} className="p-6">
                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 w-10 h-10 flex items-center justify-center bg-cream-200 border border-cream-300">
                      <Icon size={20} strokeWidth={1.5} className="text-ink-700" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-display text-lg text-ink-900 tracking-tight mb-1">
                        {doc.nombre}
                      </div>
                      <p className="text-xs text-ink-500 leading-relaxed mb-4">
                        {doc.descripcion}
                      </p>
                      <Button
                        variant="secondary"
                        size="sm"
                        loading={isGenerating}
                        onClick={() => generar(doc.nombre, doc.endpoint)}
                      >
                        <Download size={14} strokeWidth={1.75} />
                        Generar PDF
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
        </div>
      )}

      {/* Company data (collapsible) */}
      <Card className="p-6">
        <button
          onClick={() => setShowEmpresa(!showEmpresa)}
          className="w-full flex items-center justify-between text-left"
        >
          <div className="text-[11px] uppercase tracking-[0.14em] text-ink-500 font-semibold">
            Datos de la empresa
          </div>
          {showEmpresa ? (
            <ChevronUp size={16} className="text-ink-400" />
          ) : (
            <ChevronDown size={16} className="text-ink-400" />
          )}
        </button>
        {showEmpresa && (
          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input
              label="NIT"
              value={empresa.nit}
              onChange={(e) => setEmpresa({ ...empresa, nit: e.target.value })}
            />
            <Input
              label="Razon social"
              value={empresa.razon_social}
              onChange={(e) =>
                setEmpresa({ ...empresa, razon_social: e.target.value })
              }
            />
            <Input
              label="Representante legal"
              value={empresa.representante_legal}
              onChange={(e) =>
                setEmpresa({ ...empresa, representante_legal: e.target.value })
              }
            />
          </div>
        )}
      </Card>
    </AppShell>
  );
}
