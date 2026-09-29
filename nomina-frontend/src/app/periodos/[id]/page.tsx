"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, CalendarRange } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { AttributeField, Badge, Button, Card, SectionHeader } from "@/components/ui";
import { api, ApiError, fmtDate } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Periodo {
  id: string;
  tipo_nomina_id: string;
  tipo: "MENSUAL" | "QUINCENAL";
  fecha_inicio: string;
  fecha_fin: string;
  estado: "ABIERTO" | "PRE_NOMINA" | "APROBADO" | "CERRADO";
}

interface TipoNomina { id: string; codigo: string; nombre: string; }

const TONE: Record<Periodo["estado"], "neutral" | "info" | "warn" | "success"> = {
  ABIERTO: "info",
  PRE_NOMINA: "warn",
  APROBADO: "success",
  CERRADO: "neutral",
};

const FLOW: Periodo["estado"][] = ["ABIERTO", "PRE_NOMINA", "APROBADO", "CERRADO"];

export default function PeriodoDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { ready, user } = useAuth();
  const [periodo, setPeriodo] = useState<Periodo | null>(null);
  const [tiposNomina, setTiposNomina] = useState<TipoNomina[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!ready || !user) return;
    setError(null);
    api<Periodo>(`/api/v1/periodos/${params.id}`)
      .then(setPeriodo)
      .catch((e) =>
        setError(e instanceof ApiError ? e.message : "Error cargando período")
      );
    api<TipoNomina[]>("/api/v1/config/tipos-nomina").then(setTiposNomina).catch(() => {});
  }, [ready, user, params.id]);

  if (!ready || !user) return null;

  const transition = async (
    accion: "marcar-pre-nomina" | "aprobar" | "cerrar"
  ) => {
    if (!periodo) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await api<Periodo>(
        `/api/v1/periodos/${periodo.id}/${accion}`,
        { method: "POST" }
      );
      setPeriodo(updated);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Error en transición");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <Link
        href="/periodos"
        className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-ink-500 hover:text-ink-900 mb-6 transition-colors"
      >
        <ArrowLeft size={14} /> Volver a períodos
      </Link>

      {error && (
        <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">
          {error}
        </div>
      )}

      {!periodo ? (
        <div className="h-32 skeleton" />
      ) : (
        <>
          <SectionHeader
            eyebrow={`Período · ${periodo.tipo}`}
            title={
              <span className="flex items-center gap-4">
                <CalendarRange size={40} className="text-ink-400" />
                <span>{fmtDate(periodo.fecha_inicio)} → {fmtDate(periodo.fecha_fin)}</span>
              </span>
            }
            description="Detalle del ciclo de nómina y máquina de estados."
            action={<Badge tone={TONE[periodo.estado]}>{periodo.estado.replace("_", " ")}</Badge>}
          />

          {/* Stepper de estados */}
          <Card className="p-7 mb-6">
            <div className="text-[11px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-5">
              Máquina de estados
            </div>
            <div className="flex items-center justify-between gap-2">
              {FLOW.map((s, i) => {
                const idx = FLOW.indexOf(periodo.estado);
                const isPast = i < idx;
                const isCurrent = i === idx;
                return (
                  <div key={s} className="flex-1 flex items-center">
                    <div className="flex flex-col items-center flex-1">
                      <div
                        className={`w-10 h-10 rounded-full border-2 flex items-center justify-center font-mono text-sm font-semibold ${
                          isCurrent
                            ? "border-terracotta-600 bg-terracotta-600 text-cream-50"
                            : isPast
                            ? "border-ink-900 bg-ink-900 text-cream-50"
                            : "border-cream-300 bg-cream-50 text-ink-400"
                        }`}
                      >
                        {i + 1}
                      </div>
                      <div
                        className={`mt-2 text-[10px] uppercase tracking-[0.12em] font-semibold ${
                          isCurrent ? "text-terracotta-600" : isPast ? "text-ink-700" : "text-ink-400"
                        }`}
                      >
                        {s.replace("_", " ")}
                      </div>
                    </div>
                    {i < FLOW.length - 1 && (
                      <div className={`flex-1 h-px ${i < idx ? "bg-ink-900" : "bg-cream-300"}`} />
                    )}
                  </div>
                );
              })}
            </div>

            <div className="mt-7 rule-top pt-5 flex justify-end gap-3">
              {(periodo.estado === "ABIERTO" || periodo.estado === "PRE_NOMINA") && (
                <Link href={`/periodos/${periodo.id}/prenomina`}>
                  <Button variant="primary">Ejecutar pre-liquidación</Button>
                </Link>
              )}
              {periodo.estado === "PRE_NOMINA" && (
                <Button loading={busy} onClick={() => transition("aprobar")}>
                  Aprobar
                </Button>
              )}
              {periodo.estado === "APROBADO" && (
                <Button loading={busy} variant="secondary" onClick={() => transition("cerrar")}>
                  Cerrar período
                </Button>
              )}
              {periodo.estado === "CERRADO" && (
                <span className="text-xs text-ink-400 italic self-center">
                  Período cerrado e inmutable.
                </span>
              )}
            </div>
          </Card>

          {/* Atributos */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-px bg-cream-300 border border-cream-300">
            <AttributeField label="Tipo nómina" value={tiposNomina.find((t) => t.id === periodo.tipo_nomina_id)?.nombre ?? periodo.tipo_nomina_id} />
            <AttributeField label="Periodicidad" value={periodo.tipo} />
            <AttributeField
              label="Duración"
              value={`${
                Math.round(
                  (new Date(periodo.fecha_fin).getTime() -
                    new Date(periodo.fecha_inicio).getTime()) /
                    86400000
                ) + 1
              } días`}
            />
          </div>

          <div className="mt-8 text-[11px] text-ink-400 leading-relaxed">
            La transición de estados es estricta y unidireccional. Solo se puede
            aprobar un período si todos los snapshots de pre-nómina se generaron
            sin errores (BR-M02-09 + LEGAL-01 sentinel period-level).
          </div>
        </>
      )}
    </AppShell>
  );
}
