"use client";

import { useEffect, useState } from "react";
import { Plus, ListTree, FunctionSquare, Trash2, ChevronDown, ChevronUp } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, EmptyState, Input, Select, SectionHeader } from "@/components/ui";
import { api, ApiError, fmtDate } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface TipoNomina {
  id: string;
  codigo: string;
  nombre: string;
  periodicidad: "MENSUAL" | "QUINCENAL";
  quincena_descuentos: "PRIMERA" | "SEGUNDA" | "AMBAS";
}

interface ConceptoAplicado {
  concepto_id: string;
  concept_code: string;
  concept_name: string;
  tipo: string;
  formula: string;
  priority: number;
  aplica_desde: string;
  aplica_hasta: string | null;
}

interface ConceptoDisponible {
  id: string;
  concept_code: string;
  concept_name: string;
  tipo: string;
  priority: number;
}

const TIPO_TONE: Record<string, "info" | "success" | "warn" | "danger" | "neutral"> = {
  DEVENGO_SALARIAL: "info",
  DEVENGO_NO_SALARIAL: "info",
  HORA_EXTRA: "warn",
  PRESTACION: "success",
  DEDUCCION_OBLIGATORIA: "danger",
  DEDUCCION_AUTORIZADA: "danger",
};

export default function TiposNominaPage() {
  const { ready, user } = useAuth();
  const [items, setItems] = useState<TipoNomina[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const load = async () => {
    setError(null);
    try {
      setItems(await api<TipoNomina[]>("/api/v1/config/tipos-nomina"));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo.");
    }
  };
  useEffect(() => { if (ready && user) load(); }, [ready, user]);
  if (!ready || !user) return null;

  return (
    <AppShell>
      <SectionHeader
        eyebrow="Configuración · M05"
        title={<>Tipos de nómina<br /><span className="italic text-terracotta-600">y sus conceptos</span></>}
        description="Cada tipo de nómina tiene un conjunto de conceptos que se liquidan. Expandí un tipo para ver, agregar o quitar conceptos."
        action={<Button onClick={() => setShowForm((s) => !s)}><Plus size={16} /> Nuevo tipo</Button>}
      />
      {error && <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">{error}</div>}

      {showForm && (
        <Card className="mb-6 p-7">
          <div className="text-[11px] uppercase tracking-[0.18em] text-terracotta-600 font-semibold mb-4">Nuevo tipo</div>
          <NuevoTipoForm onCancel={() => setShowForm(false)} onCreated={() => { setShowForm(false); load(); }} setError={setError} />
        </Card>
      )}

      {items.length === 0 ? (<EmptyState title="Sin tipos cargados" />) : (
        <div className="space-y-5">
          {items.map((t) => (
            <TipoNominaCard
              key={t.id}
              tipo={t}
              expanded={expanded === t.id}
              onToggle={() => setExpanded(expanded === t.id ? null : t.id)}
              setError={setError}
            />
          ))}
        </div>
      )}
    </AppShell>
  );
}

function TipoNominaCard({
  tipo,
  expanded,
  onToggle,
  setError,
}: {
  tipo: TipoNomina;
  expanded: boolean;
  onToggle: () => void;
  setError: (e: string | null) => void;
}) {
  const [conceptos, setConceptos] = useState<ConceptoAplicado[]>([]);
  const [disponibles, setDisponibles] = useState<ConceptoDisponible[]>([]);
  const [showAdd, setShowAdd] = useState(false);
  const [loading, setLoading] = useState(false);

  const loadConceptos = async () => {
    setLoading(true);
    try {
      const [aplicados, todos] = await Promise.all([
        api<ConceptoAplicado[]>(`/api/v1/config/tipos-nomina/${tipo.id}/conceptos`),
        api<ConceptoDisponible[]>("/api/v1/config/conceptos"),
      ]);
      setConceptos(aplicados);
      const aplicadosIds = new Set(aplicados.map((a) => a.concepto_id));
      setDisponibles(todos.filter((c) => !aplicadosIds.has(c.id)));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (expanded) loadConceptos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expanded]);

  const agregar = async (conceptoId: string) => {
    try {
      await api(`/api/v1/config/tipos-nomina/${tipo.id}/conceptos`, {
        method: "POST",
        json: { concepto_id: conceptoId, tipo_nomina_id: tipo.id, aplica_desde: "2024-01-01" },
      });
      loadConceptos();
      setShowAdd(false);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo.");
    }
  };

  const quitar = async (conceptoId: string) => {
    try {
      await api(`/api/v1/config/tipos-nomina/${tipo.id}/conceptos/${conceptoId}`, { method: "DELETE" });
      loadConceptos();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo.");
    }
  };

  return (
    <Card className="overflow-hidden">
      {/* Header clickeable */}
      <button
        onClick={onToggle}
        className="w-full flex items-center justify-between p-6 hover:bg-cream-100/50 transition-colors text-left"
      >
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 bg-ink-900 text-cream-50 flex items-center justify-center">
            <ListTree size={20} />
          </div>
          <div>
            <div className="font-display text-xl text-ink-900 tracking-tight">{tipo.nombre}</div>
            <div className="text-[11px] text-ink-400 font-mono mt-0.5">
              {tipo.codigo} · {tipo.periodicidad}
              {tipo.periodicidad === "QUINCENAL" && ` · Descuentos: ${tipo.quincena_descuentos}`}
              {expanded && conceptos.length > 0 && ` · ${conceptos.length} conceptos`}
            </div>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Badge tone={tipo.periodicidad === "MENSUAL" ? "info" : "warn"}>{tipo.periodicidad}</Badge>
          {expanded ? <ChevronUp size={18} className="text-ink-400" /> : <ChevronDown size={18} className="text-ink-400" />}
        </div>
      </button>

      {/* Contenido expandido */}
      {expanded && (
        <div className="px-6 pb-6 rule-top">
          <div className="flex items-center justify-between pt-5 mb-4">
            <div className="text-[11px] uppercase tracking-[0.18em] text-terracotta-600 font-semibold">
              Conceptos que se liquidan en esta nómina
            </div>
            <Button size="sm" variant="secondary" onClick={() => setShowAdd((s) => !s)}>
              <Plus size={14} /> Agregar concepto
            </Button>
          </div>

          {showAdd && disponibles.length > 0 && (
            <Card className="mb-4 p-5 bg-cream-100 border-cream-200">
              <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-3">
                Conceptos disponibles (no asignados a esta nómina)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2 max-h-60 overflow-y-auto">
                {disponibles.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => agregar(c.id)}
                    className="flex items-center justify-between p-3 bg-cream-50 border border-cream-300 hover:border-ink-900 transition-colors text-left"
                  >
                    <div>
                      <div className="text-sm text-ink-900 font-medium">{c.concept_name}</div>
                      <div className="text-[10px] text-ink-400 font-mono">{c.concept_code} · priority {c.priority}</div>
                    </div>
                    <Badge tone={TIPO_TONE[c.tipo] ?? "neutral"} className="flex-shrink-0 ml-2">
                      {c.tipo.replace(/_/g, " ").slice(0, 12)}
                    </Badge>
                  </button>
                ))}
              </div>
              {disponibles.length === 0 && (
                <div className="text-sm text-ink-400 italic">Todos los conceptos ya están asignados.</div>
              )}
            </Card>
          )}

          {loading ? (
            <div className="h-20 skeleton" />
          ) : conceptos.length === 0 ? (
            <div className="text-center py-8 text-ink-500 text-sm italic border border-dashed border-cream-300">
              Esta nómina no tiene conceptos asignados. Agregá al menos uno para poder liquidar.
            </div>
          ) : (
            <div className="space-y-1">
              {conceptos.map((c) => (
                <div
                  key={c.concepto_id}
                  className="flex items-center justify-between p-3 hover:bg-cream-100/50 transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 bg-cream-200 flex items-center justify-center group-hover:bg-ink-900 group-hover:text-cream-50 transition-colors">
                      <FunctionSquare size={14} />
                    </div>
                    <div>
                      <div className="text-sm text-ink-900 font-medium">{c.concept_name}</div>
                      <div className="text-[10px] text-ink-400 font-mono">
                        {c.concept_code} · P{c.priority} · <code className="bg-cream-100 px-1">{c.formula}</code>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge tone={TIPO_TONE[c.tipo] ?? "neutral"}>
                      {c.tipo.replace(/_/g, " ").slice(0, 15)}
                    </Badge>
                    <button
                      onClick={() => quitar(c.concepto_id)}
                      className="text-ink-400 hover:text-terracotta-600 transition-colors opacity-0 group-hover:opacity-100"
                      title="Quitar de esta nómina"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}

function NuevoTipoForm({
  onCreated,
  onCancel,
  setError,
}: {
  onCreated: () => void;
  onCancel: () => void;
  setError: (e: string | null) => void;
}) {
  const [body, setBody] = useState({
    nombre: "",
    periodicidad: "MENSUAL" as "MENSUAL" | "QUINCENAL",
    quincena_descuentos: "SEGUNDA" as "PRIMERA" | "SEGUNDA" | "AMBAS",
  });
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api("/api/v1/config/tipos-nomina", { method: "POST", json: body });
          onCreated();
        } catch (err) {
          setError(err instanceof ApiError ? err.message : "Ocurrió un error inesperado. Intenta de nuevo.");
        }
      }}
      className="grid grid-cols-1 md:grid-cols-4 gap-5"
    >
      <Input label="Codigo" value="Asignado automaticamente" disabled />
      <Input label="Nombre" value={body.nombre} onChange={(e) => setBody({ ...body, nombre: e.target.value })} required />
      <Select label="Periodicidad" value={body.periodicidad} onChange={(e) => setBody({ ...body, periodicidad: e.target.value as "MENSUAL" | "QUINCENAL" })} options={[{ value: "MENSUAL", label: "Mensual" }, { value: "QUINCENAL", label: "Quincenal" }]} />
      <Select label="Quincena descuentos" value={body.quincena_descuentos} onChange={(e) => setBody({ ...body, quincena_descuentos: e.target.value as "PRIMERA" | "SEGUNDA" | "AMBAS" })} options={[{ value: "PRIMERA", label: "Primera quincena" }, { value: "SEGUNDA", label: "Segunda quincena" }, { value: "AMBAS", label: "Ambas quincenas" }]} />
      <div className="md:col-span-4 flex gap-3 pt-2">
        <Button type="submit">Crear</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
      </div>
    </form>
  );
}
