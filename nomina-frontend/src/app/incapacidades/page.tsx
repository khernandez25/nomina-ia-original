"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus, HeartPulse, Search, X, FileText, Upload } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, EmptyState, Input, Select, SectionHeader } from "@/components/ui";
import { api, ApiError, fmtCOP, fmtDate } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Incapacidad {
  id: string;
  vinculacion_id: string;
  periodo_id: string;
  tipo: string;
  fecha_inicio: string;
  fecha_fin: string;
  ibc: number | string;
  origen_soporte: string | null;
  documento_url: string | null;
  documento_nombre: string | null;
}

interface Periodo {
  id: string;
  tipo: string;
  fecha_inicio: string;
  fecha_fin: string;
  estado: string;
}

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
  cargo_id: string;
}

interface IncapacidadEnriquecida extends Incapacidad {
  persona: Persona | null;
  dias: number;
}

const TIPO_TONE: Record<string, "info" | "warn" | "success" | "danger" | "neutral"> = {
  ENFERMEDAD_GENERAL: "info",
  ACCIDENTE_TRABAJO: "danger",
  ENFERMEDAD_LABORAL: "danger",
  LICENCIA_MATERNIDAD: "success",
  LICENCIA_PATERNIDAD: "success",
};

export default function IncapacidadesPage() {
  const { ready, user } = useAuth();
  const [incapacidades, setIncapacidades] = useState<Incapacidad[]>([]);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [vinculaciones, setVinculaciones] = useState<Vinculacion[]>([]);
  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("ALL");
  interface ValidacionCampo {
    campo: string;
    valor_ingresado: string;
    valor_documento: string | null;
    coincide: boolean | null;
  }
  interface ValidacionResult {
    pct_coincidencia: number;
    campos: ValidacionCampo[];
  }
  const [validaciones, setValidaciones] = useState<Record<string, ValidacionResult>>({});

  const load = async () => {
    setLoading(true);
    try {
      const [incs, ps, vs, pds] = await Promise.all([
        api<Incapacidad[]>("/api/v1/incapacidades"),
        api<Persona[]>("/api/v1/maestros/personas?limit=500"),
        api<Vinculacion[]>("/api/v1/maestros/vinculaciones"),
        api<Periodo[]>("/api/v1/periodos"),
      ]);
      setIncapacidades(incs);
      setPersonas(ps);
      setVinculaciones(vs);
      setPeriodos(pds);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Error cargando datos");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (ready && user) load(); }, [ready, user]);

  const enriched: IncapacidadEnriquecida[] = useMemo(() => {
    return incapacidades.map((inc) => {
      const vinc = vinculaciones.find((v) => v.id === inc.vinculacion_id);
      const persona = vinc ? personas.find((p) => p.id === vinc.persona_id) ?? null : null;
      const dias = Math.round((new Date(inc.fecha_fin).getTime() - new Date(inc.fecha_inicio).getTime()) / 86400000) + 1;
      return { ...inc, persona, dias };
    });
  }, [incapacidades, personas, vinculaciones]);

  const filtered = useMemo(() => {
    let result = enriched;
    if (busqueda.trim()) {
      const q = busqueda.toLowerCase();
      result = result.filter((e) =>
        (e.persona?.cedula ?? "").includes(q) ||
        (e.persona?.nombres ?? "").toLowerCase().includes(q) ||
        (e.persona?.apellidos ?? "").toLowerCase().includes(q) ||
        (e.origen_soporte ?? "").toLowerCase().includes(q)
      );
    }
    if (filtroTipo !== "ALL") result = result.filter((e) => e.tipo === filtroTipo);
    return result;
  }, [enriched, busqueda, filtroTipo]);

  if (!ready || !user) return null;

  const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB
  const ALLOWED_TYPES = ["application/pdf", "image/jpeg", "image/png"];

  const uploadDoc = async (incId: string, file: File) => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError(`Tipo de archivo no permitido: ${file.type}. Solo PDF, JPG, PNG.`);
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError(`Archivo demasiado grande (${(file.size / 1024 / 1024).toFixed(1)} MB). Máximo 10 MB.`);
      return;
    }
    const fd = new FormData();
    fd.append("file", file);
    try {
      await api(`/api/v1/incapacidades/${incId}/upload`, { method: "POST", body: fd });
      load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Error subiendo documento");
    }
  };

  return (
    <AppShell>
      <SectionHeader
        eyebrow="Novedades · M09"
        title={<>Maestro de<br /><span className="italic text-terracotta-600">incapacidades</span></>}
        description={`${incapacidades.length} incapacidades registradas. Busca por cédula, nombre o soporte. Liquidá por tramos según tipo.`}
        action={<Button onClick={() => setShowForm((s) => !s)}><Plus size={16} /> Registrar</Button>}
      />

      {error && <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">{error}</div>}

      {showForm && (
        <Card className="mb-6 p-7">
          <div className="text-[11px] uppercase tracking-[0.18em] text-terracotta-600 font-semibold mb-4">Registrar incapacidad</div>
          <form onSubmit={async (e) => {
            e.preventDefault(); const fd = new FormData(e.currentTarget);
            try {
              const inc = await api<Incapacidad>("/api/v1/incapacidades", { method: "POST", json: {
                vinculacion_id: fd.get("vinculacion_id"),
                periodo_id: fd.get("periodo_id"),
                tipo: fd.get("tipo"),
                fecha_inicio: fd.get("fecha_inicio"),
                fecha_fin: fd.get("fecha_fin"),
                ibc: parseFloat(fd.get("ibc") as string),
                origen_soporte: fd.get("origen_soporte") || null,
              }});
              // Upload si hay archivo
              const fileInput = (e.currentTarget.querySelector('input[type=file]') as HTMLInputElement);
              if (fileInput?.files?.[0]) await uploadDoc(inc.id, fileInput.files[0]);
              setShowForm(false); load();
            } catch (err) { setError(err instanceof ApiError ? err.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
          }} className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Input label="Vinculacion ID" name="vinculacion_id" required className="font-mono text-xs" />
            <Select label="Periodo de liquidacion" name="periodo_id" required options={[
              { value: "", label: "-- Seleccionar periodo --" },
              ...periodos.map((p) => ({
                value: p.id,
                label: `${fmtDate(p.fecha_inicio)} → ${fmtDate(p.fecha_fin)} · ${p.estado}`,
              })),
            ]} />
            <Select label="Tipo" name="tipo" options={[
              { value: "ENFERMEDAD_GENERAL", label: "Enfermedad general" },
              { value: "ACCIDENTE_TRABAJO", label: "Accidente de trabajo" },
              { value: "ENFERMEDAD_LABORAL", label: "Enfermedad laboral" },
              { value: "LICENCIA_MATERNIDAD", label: "Licencia maternidad" },
              { value: "LICENCIA_PATERNIDAD", label: "Licencia paternidad" },
            ]} />
            <Input label="Fecha inicio" name="fecha_inicio" type="date" required />
            <Input label="Fecha fin" name="fecha_fin" type="date" required />
            <Input label="IBC" name="ibc" type="number" required className="hidden" defaultValue="0" />
            <Input label="Soporte" name="origen_soporte" />
            <div className="md:col-span-3">
              <span className="block text-[11px] uppercase tracking-[0.14em] text-ink-500 mb-1.5 font-medium">Documento soporte</span>
              <input type="file" accept=".pdf,.jpg,.jpeg,.png" className="w-full bg-cream-50 border border-cream-300 px-3 py-2 text-sm text-ink-900 file:mr-3 file:border-0 file:bg-ink-900 file:text-cream-50 file:px-3 file:py-1 file:text-xs file:font-medium file:cursor-pointer" />
            </div>
            <div className="md:col-span-3 flex gap-3 pt-2">
              <Button type="submit">Registrar</Button>
              <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancelar</Button>
            </div>
          </form>
        </Card>
      )}

      {/* Búsqueda + filtros */}
      <div className="flex flex-col md:flex-row gap-4 mb-6">
        <div className="flex-1 relative">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-400" />
          <input type="text" value={busqueda} onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por cédula, nombre o soporte…"
            className="w-full bg-cream-50 border border-cream-300 pl-10 pr-10 py-2.5 text-ink-900 placeholder-ink-400 outline-none focus:border-ink-900 text-sm" />
          {busqueda && <button onClick={() => setBusqueda("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400 hover:text-ink-900"><X size={14} /></button>}
        </div>
        <Select label="" value={filtroTipo} onChange={(e) => setFiltroTipo(e.target.value)} options={[
          { value: "ALL", label: "Todos los tipos" },
          { value: "ENFERMEDAD_GENERAL", label: "Enfermedad general" },
          { value: "ACCIDENTE_TRABAJO", label: "Accidente trabajo" },
          { value: "ENFERMEDAD_LABORAL", label: "Enfermedad laboral" },
          { value: "LICENCIA_MATERNIDAD", label: "Lic. maternidad" },
          { value: "LICENCIA_PATERNIDAD", label: "Lic. paternidad" },
        ]} />
      </div>

      {(busqueda || filtroTipo !== "ALL") && (
        <div className="flex items-center gap-3 mb-4">
          <span className="text-[11px] text-ink-500 font-mono">{filtered.length} de {enriched.length} resultados</span>
          <button onClick={() => { setBusqueda(""); setFiltroTipo("ALL"); }} className="text-[11px] text-terracotta-600 underline">Limpiar</button>
        </div>
      )}

      {loading ? <div className="h-32 skeleton" /> : filtered.length === 0 ? (
        <EmptyState title="Sin incapacidades" description="Registra la primera incapacidad." />
      ) : (
        <div className="space-y-4">
          {filtered.map((inc) => (
            <Card key={inc.id} className="p-6">
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-start gap-4">
                  <div className={`w-11 h-11 flex items-center justify-center text-cream-50 ${
                    inc.tipo.includes("ACCIDENTE") || inc.tipo.includes("LABORAL") ? "bg-terracotta-600" : inc.tipo.includes("LICENCIA") ? "bg-jade-500" : "bg-ink-900"
                  }`}>
                    <HeartPulse size={18} />
                  </div>
                  <div>
                    <Badge tone={TIPO_TONE[inc.tipo] ?? "neutral"} className="mb-1">{inc.tipo.replace(/_/g, " ")}</Badge>
                    <div className="font-display text-xl text-ink-900">
                      {fmtDate(inc.fecha_inicio)} → {fmtDate(inc.fecha_fin)}
                      <span className="text-base text-ink-400 ml-2">({inc.dias} días)</span>
                    </div>
                    {/* Datos de la persona */}
                    {inc.persona ? (
                      <Link href={`/maestros/${inc.persona.id}`} className="group/link block mt-1.5">
                        <span className="text-sm font-semibold text-ink-900 group-hover/link:text-terracotta-600 transition-colors">
                          {inc.persona.nombres} {inc.persona.apellidos}
                        </span>
                        <span className="text-[11px] text-ink-400 font-mono ml-2">
                          {inc.persona.tipo_documento} {inc.persona.cedula}
                        </span>
                      </Link>
                    ) : (
                      <div className="text-[11px] text-ink-400 font-mono mt-1">Vinc. {inc.vinculacion_id.slice(0, 8)}</div>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-sm text-ink-500 font-mono">{inc.dias} días</div>
                </div>
              </div>

              {/* Soporte + documento */}
              <div className="flex items-center gap-4 text-[11px] text-ink-500 mb-3">
                {inc.origen_soporte && <span>Soporte: {inc.origen_soporte}</span>}
                {inc.documento_url ? (
                  <span className="flex items-center gap-1 text-jade-500"><FileText size={12} /> {inc.documento_nombre ?? "Documento"}</span>
                ) : (
                  <label className="flex items-center gap-1 text-ochre-500 cursor-pointer hover:text-ink-900">
                    <Upload size={12} /> Subir documento
                    <input type="file" accept=".pdf,.jpg,.png" className="hidden" onChange={(e) => {
                      if (e.target.files?.[0]) uploadDoc(inc.id, e.target.files[0]);
                    }} />
                  </label>
                )}
              </div>

              {/* Acciones */}
              <div className="flex gap-2">
                {inc.documento_url && !validaciones[inc.id] && (
                  <Button size="sm" variant="secondary" onClick={async () => {
                    try {
                      const r = await api<ValidacionResult>(`/api/v1/incapacidades/${inc.id}/validar-documento`, { method: "POST" });
                      setValidaciones((c) => ({ ...c, [inc.id]: r }));
                    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
                  }}>
                    Validar documento
                  </Button>
                )}
              </div>

              {/* Resultado validación */}
              {validaciones[inc.id] && (
                <div className="mt-4 rule-top pt-4">
                  <div className="flex items-center justify-between mb-3">
                    <div className="text-[11px] uppercase tracking-[0.14em] text-ink-500 font-semibold">Validación de documento</div>
                    <div className={`font-display text-2xl num ${
                      validaciones[inc.id].pct_coincidencia >= 75 ? "text-jade-500" :
                      validaciones[inc.id].pct_coincidencia >= 50 ? "text-ochre-500" : "text-terracotta-600"
                    }`}>
                      {validaciones[inc.id].pct_coincidencia}%
                    </div>
                  </div>
                  <div className="space-y-1">
                    {(validaciones[inc.id].campos ?? []).map((c: ValidacionCampo, i: number) => (
                      <div key={i} className="flex items-center gap-3 p-2 bg-cream-100 border border-cream-300">
                        <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${
                          c.coincide === true ? "bg-jade-500 text-cream-50" :
                          c.coincide === false ? "bg-terracotta-600 text-cream-50" : "bg-cream-300 text-ink-500"
                        }`}>
                          {c.coincide === true ? "✓" : c.coincide === false ? "✗" : "?"}
                        </div>
                        <div className="flex-1">
                          <span className="text-[10px] uppercase tracking-[0.12em] text-ink-500 font-semibold">{c.campo}</span>
                          <span className="text-xs text-ink-700 font-mono ml-2">{c.valor_ingresado}</span>
                          {c.valor_documento && <span className="text-xs text-ink-400 ml-1">vs {c.valor_documento}</span>}
                        </div>
                        <Badge tone={c.coincide === true ? "success" : c.coincide === false ? "danger" : "neutral"}>
                          {c.coincide === true ? "OK" : c.coincide === false ? "Discrepancia" : "N/E"}
                        </Badge>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </AppShell>
  );
}
