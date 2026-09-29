"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Card, SectionHeader } from "@/components/ui";
import { api, ApiError, fmtCOP } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Concepto {
  codigo: string;
  valor: number;
}

interface Desprendible {
  empresa: { nit: string | null; razon_social: string | null };
  empleado: {
    vinculacion_id: string;
    cedula: string;
    nombres: string;
    apellidos: string;
    cargo: string;
    fecha_ingreso: string | null;
  };
  periodo: { id: string; fecha_inicio: string; fecha_fin: string; estado: string };
  salario_base: number;
  devengados: Concepto[];
  deducciones: Concepto[];
  total_devengos: number;
  total_deducciones: number;
  neto_pagado: number;
  snapshot_version: number;
  liquidacion_estado: string;
}

export default function DesprendiblePage() {
  const params = useParams<{ id: string; vinculacionId: string }>();
  const { ready, user } = useAuth();
  const [data, setData] = useState<Desprendible | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!ready || !user) return;
    api<Desprendible>(
      `/api/v1/periodos/${params.id}/vinculaciones/${params.vinculacionId}/desprendible`
    )
      .then(setData)
      .catch((e) => setError(e instanceof ApiError ? e.message : "Error consultando desprendible"));
  }, [ready, user, params.id, params.vinculacionId]);

  if (!ready || !user) return null;

  return (
    <AppShell>
      <Link
        href={`/periodos/${params.id}/prenomina`}
        className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-ink-500 hover:text-ink-900 mb-6 transition-colors"
      >
        <ArrowLeft size={14} /> Volver a pre-liquidación
      </Link>

      <SectionHeader
        eyebrow="Comprobante de nómina"
        title={<>Desprendible<br /><span className="italic text-terracotta-600">de pago</span></>}
        description="Detalle individual del empleado para el período liquidado."
      />

      {error && (
        <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">{error}</div>
      )}

      {!data && !error && (
        <Card className="p-16 text-center">
          <div className="inline-block h-8 w-8 rounded-full border-4 border-ink-900 border-t-transparent animate-spin" />
        </Card>
      )}

      {data && (
        <Card className="p-8 max-w-2xl">
          <div className="flex items-start justify-between rule-bottom pb-5 mb-5">
            <div>
              <div className="font-display text-xl text-ink-900">{data.empresa.razon_social ?? "—"}</div>
              <div className="text-xs text-ink-500 font-mono">NIT {data.empresa.nit ?? "—"}</div>
            </div>
            <Badge tone={data.liquidacion_estado === "PRE_NOMINA" ? "warn" : "success"}>
              {data.liquidacion_estado}
            </Badge>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-6 text-sm">
            <div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 mb-1">Empleado</div>
              <div className="text-ink-900 font-medium">{data.empleado.nombres} {data.empleado.apellidos}</div>
              <div className="text-xs text-ink-500 font-mono">CC {data.empleado.cedula}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 mb-1">Cargo</div>
              <div className="text-ink-900">{data.empleado.cargo}</div>
              {data.empleado.fecha_ingreso && (
                <div className="text-xs text-ink-500">Ingreso: {data.empleado.fecha_ingreso}</div>
              )}
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 mb-1">Período</div>
              <div className="text-ink-900">{data.periodo.fecha_inicio} → {data.periodo.fecha_fin}</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 mb-1">Salario base</div>
              <div className="text-ink-900 font-mono num">{fmtCOP(data.salario_base)}</div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-6">
            <div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-2">Devengados</div>
              <div className="space-y-1.5">
                {data.devengados.map((c) => (
                  <div key={c.codigo} className="flex items-center justify-between text-sm">
                    <span className="text-ink-700">{c.codigo}</span>
                    <span className="font-mono text-jade-600 num">{fmtCOP(c.valor)}</span>
                  </div>
                ))}
              </div>
              <div className="rule-top mt-2 pt-2 flex items-center justify-between text-sm font-semibold">
                <span className="text-ink-900">Total devengado</span>
                <span className="font-mono text-ink-900 num">{fmtCOP(data.total_devengos)}</span>
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-2">Deducciones</div>
              <div className="space-y-1.5">
                {data.deducciones.map((c) => (
                  <div key={c.codigo} className="flex items-center justify-between text-sm">
                    <span className="text-ink-700">{c.codigo}</span>
                    <span className="font-mono text-terracotta-600 num">{fmtCOP(c.valor)}</span>
                  </div>
                ))}
              </div>
              <div className="rule-top mt-2 pt-2 flex items-center justify-between text-sm font-semibold">
                <span className="text-ink-900">Total deducciones</span>
                <span className="font-mono text-ink-900 num">{fmtCOP(data.total_deducciones)}</span>
              </div>
            </div>
          </div>

          <div className="rule-top mt-6 pt-5 flex items-center justify-between">
            <span className="font-display text-lg text-ink-900">Neto a pagar</span>
            <span className="font-display text-2xl text-ink-900 num">{fmtCOP(data.neto_pagado)}</span>
          </div>
        </Card>
      )}
    </AppShell>
  );
}
