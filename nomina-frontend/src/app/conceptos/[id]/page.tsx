"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, FunctionSquare, History } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { AttributeField, Badge, Button, Card, SectionHeader } from "@/components/ui";
import { api, ApiError, fmtDate } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Concepto {
  id: string;
  concept_code: string;
  concept_name: string;
  tipo: string;
  formula: string;
  depends_on: string[];
  priority: number;
  rounding_rule: string;
  is_salary_factor: boolean;
  enters_ibc: boolean;
  enters_parafiscal_base: boolean;
  is_taxable: boolean;
  legal_basis: string;
  vigencia_desde: string;
  vigencia_hasta: string | null;
}

interface Historial {
  version_number: number;
  formula_anterior: string | null;
  formula_nueva: string;
  usuario_id: string;
  acto_soporte: string;
  created_at: string;
}

export default function ConceptoDetailPage() {
  const params = useParams<{ id: string }>();
  const { ready, user } = useAuth();
  const [c, setC] = useState<Concepto | null>(null);
  const [historial, setHistorial] = useState<Historial[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [nuevaFormula, setNuevaFormula] = useState("");
  const [acto, setActo] = useState("");
  const [dslValido, setDslValido] = useState<boolean | null>(null);
  const [dslError, setDslError] = useState<string | null>(null);

  const reload = async () => {
    setError(null);
    try {
      const [conc, hist] = await Promise.all([
        api<Concepto>(`/api/v1/config/conceptos/${params.id}`),
        api<Historial[]>(`/api/v1/config/conceptos/${params.id}/historial`),
      ]);
      setC(conc);
      setHistorial(hist);
      setNuevaFormula(conc.formula);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Error cargando concepto");
    }
  };

  useEffect(() => {
    if (ready && user) reload();
  }, [ready, user, params.id]);

  // Validar fórmula al editar (debounced)
  useEffect(() => {
    if (!editing || !nuevaFormula) {
      setDslValido(null);
      return;
    }
    const t = setTimeout(async () => {
      try {
        const r = await api<{ valido: boolean; error: string | null }>(
          "/api/v1/config/conceptos/validar-dsl",
          { method: "POST", json: { formula: nuevaFormula } }
        );
        setDslValido(r.valido);
        setDslError(r.error);
      } catch {
        setDslValido(false);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [nuevaFormula, editing]);

  if (!ready || !user) return null;

  const guardar = async () => {
    if (!c) return;
    setError(null);
    try {
      await api(`/api/v1/config/conceptos/${c.id}/formula`, {
        method: "PATCH",
        json: { nueva_formula: nuevaFormula, acto_soporte: acto || "actualización manual" },
      });
      setEditing(false);
      setActo("");
      await reload();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Error actualizando fórmula");
    }
  };

  return (
    <AppShell>
      <Link
        href="/conceptos"
        className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-ink-500 hover:text-ink-900 mb-6 transition-colors"
      >
        <ArrowLeft size={14} /> Volver al catálogo
      </Link>

      {error && (
        <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">{error}</div>
      )}

      {!c ? (
        <div className="h-32 skeleton" />
      ) : (
        <>
          <SectionHeader
            eyebrow={`${c.tipo.replace("_", " ")} · priority ${c.priority}`}
            title={
              <span className="flex items-center gap-4">
                <FunctionSquare size={36} className="text-ink-400" />
                <span>{c.concept_name}</span>
              </span>
            }
            description={c.legal_basis}
            action={<div className="font-mono text-sm text-ink-500">{c.concept_code}</div>}
          />

          {/* Fórmula actual / editor */}
          <Card className="p-7 mb-8">
            <div className="flex items-center justify-between mb-4">
              <div className="text-[11px] uppercase tracking-[0.14em] text-ink-500 font-semibold">Fórmula actual</div>
              {!editing && (
                <Button size="sm" variant="secondary" onClick={() => setEditing(true)}>
                  Editar fórmula
                </Button>
              )}
            </div>

            {!editing ? (
              <div className="bg-ink-900 text-cream-50 px-5 py-4 font-mono text-base">{c.formula}</div>
            ) : (
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] uppercase tracking-[0.14em] text-ink-500 font-medium">Nueva fórmula</span>
                    <div className="text-[11px]">
                      {dslValido === true && <span className="text-jade-500 font-mono">✓ válida</span>}
                      {dslValido === false && (
                        <span className="text-terracotta-600 font-mono">✗ {dslError ?? "inválida"}</span>
                      )}
                    </div>
                  </div>
                  <textarea
                    value={nuevaFormula}
                    onChange={(e) => setNuevaFormula(e.target.value)}
                    rows={3}
                    className={`w-full bg-ink-900 text-cream-50 border px-4 py-3 font-mono text-sm outline-none focus:border-terracotta-500 ${
                      dslValido === false ? "border-terracotta-600" : "border-ink-700"
                    }`}
                  />
                </div>
                <div>
                  <span className="block text-[11px] uppercase tracking-[0.14em] text-ink-500 mb-1.5 font-medium">Acto de soporte (auditoría BR-M02-08)</span>
                  <input
                    value={acto}
                    onChange={(e) => setActo(e.target.value)}
                    className="w-full bg-cream-50 border border-cream-300 px-3 py-2.5 text-ink-900 outline-none focus:border-ink-900"
                    placeholder="Ej: Resolución I&T 042/2026"
                  />
                </div>
                <div className="flex gap-3">
                  <Button onClick={guardar} disabled={dslValido === false || nuevaFormula === c.formula}>Guardar versión</Button>
                  <Button variant="ghost" onClick={() => { setEditing(false); setNuevaFormula(c.formula); setActo(""); }}>Cancelar</Button>
                </div>
              </div>
            )}
          </Card>

          {/* Banderas */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-cream-300 border border-cream-300 mb-8">
            <Flag label="Entra IBC" value={c.enters_ibc} />
            <Flag label="Base parafiscal" value={c.enters_parafiscal_base} />
            <Flag label="Tributable" value={c.is_taxable} />
            <Flag label="Factor salarial" value={c.is_salary_factor} />
          </div>

          {/* Atributos */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-cream-300 border border-cream-300 mb-8">
            <AttributeField label="Vigencia" value={`${fmtDate(c.vigencia_desde)}${c.vigencia_hasta ? ` → ${fmtDate(c.vigencia_hasta)}` : " · vigente"}`} />
            <AttributeField label="Regla de redondeo" value={c.rounding_rule} mono />
            <AttributeField label="Depende de" value={c.depends_on.length > 0 ? c.depends_on.join(", ") : "—"} mono />
          </div>

          {/* Historial */}
          <div className="rule-bottom pb-4 mb-4 flex items-center gap-3">
            <History size={18} className="text-ink-500" />
            <div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-terracotta-600 font-semibold">BR-M02-08</div>
              <h2 className="font-display text-2xl text-ink-900 tracking-tightest">Historial de fórmulas</h2>
            </div>
          </div>

          {historial.length === 0 ? (
            <div className="text-sm text-ink-400 italic py-6">Sin cambios registrados — la fórmula no se ha modificado desde que se creó.</div>
          ) : (
            <div className="space-y-3">
              {historial.map((h) => (
                <Card key={h.version_number} className="p-5">
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <Badge tone="info">Versión {h.version_number}</Badge>
                      <span className="text-[11px] text-ink-400 ml-3 font-mono">
                        {new Date(h.created_at).toLocaleString("es-CO")}
                      </span>
                    </div>
                    <div className="text-[11px] text-ink-400 italic">{h.acto_soporte}</div>
                  </div>
                  {h.formula_anterior && (
                    <div className="mb-2">
                      <div className="text-[10px] uppercase tracking-[0.14em] text-ink-400 mb-1">Anterior</div>
                      <div className="font-mono text-xs text-ink-500 line-through bg-cream-100 px-3 py-1.5">{h.formula_anterior}</div>
                    </div>
                  )}
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.14em] text-jade-500 mb-1">Nueva</div>
                    <div className="font-mono text-xs text-ink-900 bg-jade-400/10 px-3 py-1.5">{h.formula_nueva}</div>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </>
      )}
    </AppShell>
  );
}

function Flag({ label, value }: { label: string; value: boolean }) {
  return (
    <div className="bg-cream-50 p-4">
      <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-1">{label}</div>
      <div className={`text-base font-mono ${value ? "text-jade-500" : "text-ink-400"}`}>{value ? "✓ Sí" : "— No"}</div>
    </div>
  );
}
