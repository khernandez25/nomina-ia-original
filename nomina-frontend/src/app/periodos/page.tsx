"use client";

import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  CalendarRange,
  Plus,
  ArrowUpRight,
  ChevronDown,
  ChevronRight,
  Users,
  BarChart3,
  Filter,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Select,
  SectionHeader,
} from "@/components/ui";
import { api, ApiError, fmtDate, fmtCOP, fmtNum } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface TipoNomina {
  id: string;
  codigo: string;
  nombre: string;
  periodicidad: string;
}

interface Periodo {
  id: string;
  tipo_nomina_id: string;
  tipo: "MENSUAL" | "QUINCENAL";
  fecha_inicio: string;
  fecha_fin: string;
  estado: "ABIERTO" | "PRE_NOMINA" | "APROBADO" | "CERRADO";
}

interface Persona { id: string; cedula: string; nombres: string; apellidos: string; }
interface Vinculacion { id: string; persona_id: string; }

interface LiquidacionSnap {
  vinculacion_id: string;
  estado: string;
  total_devengos: number;
  total_deducciones: number;
  neto: number;
  ejecutado_at: string;
}

const TONE: Record<Periodo["estado"], "neutral" | "info" | "warn" | "success"> =
  {
    ABIERTO: "info",
    PRE_NOMINA: "warn",
    APROBADO: "success",
    CERRADO: "neutral",
  };

export default function PeriodosPage() {
  const { ready, user } = useAuth();
  const [periodos, setPeriodos] = useState<Periodo[]>([]);
  const [tipos, setTipos] = useState<TipoNomina[]>([]);
  const [liquidaciones, setLiquidaciones] = useState<
    Record<string, LiquidacionSnap[]>
  >({});
  const [resumenes, setResumenes] = useState<
    Record<string, { n_empleados: number; total_devengos: number; total_deducciones: number; total_neto: number }>
  >({});
  const [expanded, setExpanded] = useState<string | null>(null);
  const [loadingLiq, setLoadingLiq] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [filtroEstado, setFiltroEstado] = useState<string>("TODOS");
  const [filtroTipo, setFiltroTipo] = useState<string>("TODOS");
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [vinculaciones, setVinculaciones] = useState<Vinculacion[]>([]);

  const tipoMap = useMemo(() => {
    const m: Record<string, TipoNomina> = {};
    for (const t of tipos) m[t.id] = t;
    return m;
  }, [tipos]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const [ps, ts] = await Promise.all([
        api<Periodo[]>("/api/v1/periodos"),
        api<TipoNomina[]>("/api/v1/config/tipos-nomina"),
      ]);
      setPeriodos(ps);
      setTipos(ts);

      // Fetch resúmenes de liquidación para cada período
      const resEntries = await Promise.all(
        ps.map(async (p) => {
          try {
            const r = await api<{ n_empleados: number; total_devengos: number; total_deducciones: number; total_neto: number }>(
              `/api/v1/periodos/${p.id}/liquidaciones/resumen`
            );
            return [p.id, r] as const;
          } catch {
            return [p.id, { n_empleados: 0, total_devengos: 0, total_deducciones: 0, total_neto: 0 }] as const;
          }
        })
      );
      setResumenes(Object.fromEntries(resEntries));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Error cargando períodos");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (ready && user) load();
  }, [ready, user, load]);

  useEffect(() => {
    if (!ready || !user) return;
    Promise.all([
      api<Persona[]>("/api/v1/maestros/personas?limit=500"),
      api<Vinculacion[]>("/api/v1/maestros/vinculaciones"),
    ]).then(([ps, vs]) => { setPersonas(ps); setVinculaciones(vs); }).catch(() => {});
  }, [ready, user]);

  const empleadoOf = useCallback((vinculacionId: string) => {
    const vinc = vinculaciones.find((v) => v.id === vinculacionId);
    const p = vinc ? personas.find((pp) => pp.id === vinc.persona_id) : undefined;
    return p ? `${p.nombres} ${p.apellidos} · ${p.cedula}` : vinculacionId.slice(0, 8);
  }, [personas, vinculaciones]);

  const toggleExpand = async (periodoId: string) => {
    if (expanded === periodoId) {
      setExpanded(null);
      return;
    }
    setExpanded(periodoId);
    if (!liquidaciones[periodoId]) {
      setLoadingLiq(periodoId);
      try {
        const liq = await api<LiquidacionSnap[]>(
          `/api/v1/periodos/${periodoId}/liquidaciones`
        );
        setLiquidaciones((prev) => ({
          ...prev,
          [periodoId]: liq,
        }));
      } catch {
        setLiquidaciones((prev) => ({ ...prev, [periodoId]: [] }));
      } finally {
        setLoadingLiq(null);
      }
    }
  };

  const transition = async (
    p: Periodo,
    accion: "marcar-pre-nomina" | "aprobar" | "cerrar"
  ) => {
    setBusy(p.id);
    setError(null);
    try {
      const updated = await api<Periodo>(
        `/api/v1/periodos/${p.id}/${accion}`,
        { method: "POST" }
      );
      setPeriodos((cur) => cur.map((x) => (x.id === p.id ? updated : x)));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Error en la transición");
    } finally {
      setBusy(null);
    }
  };

  const createPeriodo = async (input: {
    tipo_nomina_id: string;
    tipo: "MENSUAL" | "QUINCENAL";
    fecha_inicio: string;
    fecha_fin: string;
  }) => {
    setError(null);
    try {
      const created = await api<Periodo>("/api/v1/periodos", {
        method: "POST",
        json: input,
      });
      setPeriodos((cur) => [created, ...cur]);
      setShowForm(false);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Error creando período");
    }
  };

  const filtered = useMemo(() => {
    return periodos
      .filter((p) => filtroEstado === "TODOS" || p.estado === filtroEstado)
      .filter((p) => filtroTipo === "TODOS" || p.tipo_nomina_id === filtroTipo)
      .sort(
        (a, b) =>
          new Date(b.fecha_inicio).getTime() -
          new Date(a.fecha_inicio).getTime()
      );
  }, [periodos, filtroEstado, filtroTipo]);

  // Group by month
  const grouped = useMemo(() => {
    const g: Record<string, Periodo[]> = {};
    for (const p of filtered) {
      const key = p.fecha_inicio.slice(0, 7); // YYYY-MM
      if (!g[key]) g[key] = [];
      g[key].push(p);
    }
    return g;
  }, [filtered]);

  const monthLabel = (ym: string) => {
    const [y, m] = ym.split("-");
    const months = [
      "Enero",
      "Febrero",
      "Marzo",
      "Abril",
      "Mayo",
      "Junio",
      "Julio",
      "Agosto",
      "Septiembre",
      "Octubre",
      "Noviembre",
      "Diciembre",
    ];
    return `${months[parseInt(m) - 1]} ${y}`;
  };

  if (!ready || !user) return null;

  return (
    <AppShell>
      <SectionHeader
        eyebrow="Operación"
        title="Períodos de nómina"
        description="Todos los ciclos de nómina con sus preliquidaciones. Expande un período para ver el detalle."
        action={
          <Button onClick={() => setShowForm((s) => !s)} size="md">
            <Plus size={16} /> Nuevo período
          </Button>
        }
      />

      {error && (
        <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">
          {error}
        </div>
      )}

      {showForm && (
        <PeriodoForm
          tipos={tipos}
          onSubmit={createPeriodo}
          onCancel={() => setShowForm(false)}
        />
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-cream-300 border border-cream-300 mb-8">
        <Kpi label="Total períodos" value={String(periodos.length)} />
        <Kpi
          label="Abiertos"
          value={String(periodos.filter((p) => p.estado === "ABIERTO").length)}
        />
        <Kpi
          label="Pre-nómina"
          value={String(
            periodos.filter((p) => p.estado === "PRE_NOMINA").length
          )}
          accent
        />
        <Kpi
          label="Aprobados"
          value={String(
            periodos.filter((p) => p.estado === "APROBADO").length
          )}
        />
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-4 mb-6">
        <div className="flex items-center gap-2 text-[11px] text-ink-500">
          <Filter size={14} />
          <span className="uppercase tracking-[0.14em] font-semibold">
            Filtrar
          </span>
        </div>
        <Select
          label=""
          value={filtroEstado}
          onChange={(e) => setFiltroEstado(e.target.value)}
          options={[
            { value: "TODOS", label: "Todos los estados" },
            { value: "ABIERTO", label: "Abierto" },
            { value: "PRE_NOMINA", label: "Pre-nómina" },
            { value: "APROBADO", label: "Aprobado" },
            { value: "CERRADO", label: "Cerrado" },
          ]}
          className="!py-1.5 text-xs"
        />
        <Select
          label=""
          value={filtroTipo}
          onChange={(e) => setFiltroTipo(e.target.value)}
          options={[
            { value: "TODOS", label: "Todos los tipos" },
            ...tipos.map((t) => ({ value: t.id, label: t.nombre })),
          ]}
          className="!py-1.5 text-xs"
        />
        <span className="text-[11px] text-ink-400 font-mono">
          {filtered.length} resultado{filtered.length !== 1 ? "s" : ""}
        </span>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton h-16 rounded" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Sin períodos"
          description={
            periodos.length === 0
              ? "No hay períodos registrados. Crea el primero."
              : "Ningún período coincide con los filtros seleccionados."
          }
          action={
            periodos.length === 0 ? (
              <Button onClick={() => setShowForm(true)}>
                <Plus size={16} /> Crear período
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-8">
          {Object.entries(grouped).map(([ym, ps]) => (
            <div key={ym}>
              <div className="text-[11px] uppercase tracking-[0.18em] text-ink-500 font-semibold mb-3">
                {monthLabel(ym)}
              </div>
              <Card className="overflow-hidden">
                <table className="w-full">
                  <thead className="bg-cream-100 rule-bottom">
                    <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-ink-500">
                      <th className="px-5 py-3 font-semibold w-8"></th>
                      <th className="px-5 py-3 font-semibold">Período</th>
                      <th className="px-5 py-3 font-semibold">Tipo nómina</th>
                      <th className="px-5 py-3 font-semibold">Periodicidad</th>
                      <th className="px-5 py-3 font-semibold text-right">Preliquidación</th>
                      <th className="px-5 py-3 font-semibold">Estado</th>
                      <th className="px-5 py-3 font-semibold text-right">
                        Acciones
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-cream-300">
                    {ps.map((p) => {
                      const tipo = tipoMap[p.tipo_nomina_id];
                      const isExpanded = expanded === p.id;
                      const liq = liquidaciones[p.id];
                      return (
                        <Fragment key={p.id}>
                          <tr className="hover:bg-cream-100/50 transition-colors group">
                            <td className="px-3 py-4">
                              <button
                                onClick={() => toggleExpand(p.id)}
                                className="p-1 hover:bg-cream-200 transition-colors"
                                title="Ver preliquidaciones"
                              >
                                {isExpanded ? (
                                  <ChevronDown
                                    size={14}
                                    className="text-ink-500"
                                  />
                                ) : (
                                  <ChevronRight
                                    size={14}
                                    className="text-ink-400"
                                  />
                                )}
                              </button>
                            </td>
                            <td className="px-5 py-4">
                              <Link
                                href={`/periodos/${p.id}`}
                                className="flex items-center gap-3 group/link"
                              >
                                <CalendarRange
                                  size={18}
                                  className="text-ink-400"
                                />
                                <div>
                                  <div className="text-sm text-ink-900 font-medium group-hover/link:text-terracotta-600 transition-colors">
                                    {fmtDate(p.fecha_inicio)} –{" "}
                                    {fmtDate(p.fecha_fin)}
                                  </div>
                                </div>
                                <ArrowUpRight
                                  size={14}
                                  className="text-ink-400 opacity-0 group-hover/link:opacity-100 transition-opacity"
                                />
                              </Link>
                            </td>
                            <td className="px-5 py-4">
                              <div className="text-sm text-ink-900">
                                {tipo?.nombre ?? "—"}
                              </div>
                              <div className="text-[10px] text-ink-400 font-mono">
                                {tipo?.codigo ?? "—"}
                              </div>
                            </td>
                            <td className="px-5 py-4 text-[11px] text-ink-500 font-mono uppercase">
                              {tipo?.periodicidad ?? p.tipo}
                            </td>
                            <td className="px-5 py-4 text-right">
                              {(resumenes[p.id]?.n_empleados ?? 0) > 0 ? (
                                <div>
                                  <div className="text-sm font-mono text-ink-900 num">
                                    {fmtNum(resumenes[p.id].n_empleados)} emp.
                                  </div>
                                  <div className="text-[10px] font-mono text-jade-600 num">
                                    {fmtCOP(resumenes[p.id].total_neto)}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-[11px] text-ink-400">—</span>
                              )}
                            </td>
                            <td className="px-5 py-4">
                              <Badge tone={TONE[p.estado]}>
                                {p.estado.replace("_", " ")}
                              </Badge>
                            </td>
                            <td className="px-5 py-4 text-right space-x-2">
                              {p.estado === "ABIERTO" && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  loading={busy === p.id}
                                  onClick={() =>
                                    transition(p, "marcar-pre-nomina")
                                  }
                                >
                                  Pre-nómina
                                </Button>
                              )}
                              {p.estado === "PRE_NOMINA" && (
                                <Button
                                  size="sm"
                                  loading={busy === p.id}
                                  onClick={() => transition(p, "aprobar")}
                                >
                                  Aprobar
                                </Button>
                              )}
                              {p.estado === "APROBADO" && (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  loading={busy === p.id}
                                  onClick={() => transition(p, "cerrar")}
                                >
                                  Cerrar
                                </Button>
                              )}
                              <Link href={`/periodos/${p.id}`}>
                                <Button size="sm" variant="ghost">
                                  Ver
                                </Button>
                              </Link>
                            </td>
                          </tr>
                          {isExpanded && (
                            <tr>
                              <td colSpan={7} className="bg-cream-100 px-8 py-5">
                                {loadingLiq === p.id ? (
                                  <div className="flex items-center gap-3 text-sm text-ink-500">
                                    <span className="inline-block h-3 w-3 rounded-full border-2 border-ink-400 border-t-transparent animate-spin" />
                                    Cargando preliquidaciones…
                                  </div>
                                ) : liq && liq.length > 0 ? (
                                  <LiquidacionesPanel
                                    liquidaciones={liq}
                                    periodoId={p.id}
                                    empleadoOf={empleadoOf}
                                  />
                                ) : (
                                  <div className="flex items-center gap-3 text-sm text-ink-500">
                                    <BarChart3 size={16} />
                                    <span>
                                      Sin preliquidaciones ejecutadas para este
                                      período.
                                    </span>
                                    {p.estado === "ABIERTO" && (
                                      <Link
                                        href={`/periodos/${p.id}/prenomina`}
                                      >
                                        <Button size="sm" variant="secondary">
                                          Ejecutar pre-nómina
                                        </Button>
                                      </Link>
                                    )}
                                  </div>
                                )}
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </Card>
            </div>
          ))}
        </div>
      )}
    </AppShell>
  );
}

/* ---------- Sub-components ---------- */

function LiquidacionesPanel({
  liquidaciones,
  periodoId,
  empleadoOf,
}: {
  liquidaciones: LiquidacionSnap[];
  periodoId: string;
  empleadoOf: (vinculacionId: string) => string;
}) {
  const totalDev = liquidaciones.reduce(
    (a, l) => a + Number(l.total_devengos),
    0
  );
  const totalDed = liquidaciones.reduce(
    (a, l) => a + Number(l.total_deducciones),
    0
  );
  const totalNeto = liquidaciones.reduce((a, l) => a + Number(l.neto), 0);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Users size={14} className="text-ink-500" />
          <span className="text-[11px] uppercase tracking-[0.14em] text-ink-500 font-semibold">
            Preliquidación — {liquidaciones.length} empleados
          </span>
        </div>
        <Link href={`/periodos/${periodoId}/prenomina`}>
          <Button size="sm" variant="ghost">
            Ver detalle completo <ArrowUpRight size={12} />
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-3 gap-3 mb-4">
        <div className="bg-cream-50 border border-cream-300 p-3">
          <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-1">
            Total devengados
          </div>
          <div className="font-mono text-lg text-jade-600 num">
            {fmtCOP(totalDev)}
          </div>
        </div>
        <div className="bg-cream-50 border border-cream-300 p-3">
          <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-1">
            Total deducciones
          </div>
          <div className="font-mono text-lg text-terracotta-600 num">
            {fmtCOP(totalDed)}
          </div>
        </div>
        <div className="bg-cream-50 border border-cream-300 p-3">
          <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-1">
            Neto a pagar
          </div>
          <div className="font-mono text-lg text-ink-900 font-semibold num">
            {fmtCOP(totalNeto)}
          </div>
        </div>
      </div>

      <div className="max-h-60 overflow-auto">
        <table className="w-full text-xs">
          <thead className="sticky top-0 bg-cream-100">
            <tr className="text-[10px] uppercase tracking-[0.14em] text-ink-500 text-left">
              <th className="px-3 py-2 font-semibold">Vinculación</th>
              <th className="px-3 py-2 font-semibold">Estado</th>
              <th className="px-3 py-2 font-semibold text-right">Devengos</th>
              <th className="px-3 py-2 font-semibold text-right">
                Deducciones
              </th>
              <th className="px-3 py-2 font-semibold text-right">Neto</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-cream-200">
            {liquidaciones.slice(0, 20).map((l) => (
              <tr key={l.vinculacion_id} className="hover:bg-cream-50">
                <td className="px-3 py-1.5 text-ink-700">
                  {empleadoOf(l.vinculacion_id)}
                </td>
                <td className="px-3 py-1.5">
                  <Badge
                    tone={
                      l.estado === "PRE_NOMINA"
                        ? "warn"
                        : l.estado === "APROBADO"
                        ? "success"
                        : "neutral"
                    }
                  >
                    {l.estado}
                  </Badge>
                </td>
                <td className="px-3 py-1.5 text-right font-mono text-jade-600 num">
                  {fmtCOP(l.total_devengos)}
                </td>
                <td className="px-3 py-1.5 text-right font-mono text-terracotta-600 num">
                  {fmtCOP(l.total_deducciones)}
                </td>
                <td className="px-3 py-1.5 text-right font-mono text-ink-900 font-semibold num">
                  {fmtCOP(l.neto)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {liquidaciones.length > 20 && (
          <div className="text-center py-2 text-[11px] text-ink-400">
            Mostrando 20 de {liquidaciones.length} empleados.{" "}
            <Link
              href={`/periodos/${periodoId}/prenomina`}
              className="text-terracotta-600 hover:underline"
            >
              Ver todos
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

function PeriodoForm({
  tipos,
  onSubmit,
  onCancel,
}: {
  tipos: TipoNomina[];
  onSubmit: (v: {
    tipo_nomina_id: string;
    tipo: "MENSUAL" | "QUINCENAL";
    fecha_inicio: string;
    fecha_fin: string;
  }) => void;
  onCancel: () => void;
}) {
  const [tipoNomina, setTipoNomina] = useState(tipos[0]?.id ?? "");
  const [tipo, setTipo] = useState<"MENSUAL" | "QUINCENAL">("MENSUAL");
  const [mes, setMes] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });
  const [quincena, setQuincena] = useState<"1" | "2">("1");

  // Auto-set periodicidad when tipo nómina changes
  useEffect(() => {
    const t = tipos.find((t) => t.id === tipoNomina);
    if (t) setTipo(t.periodicidad === "QUINCENAL" ? "QUINCENAL" : "MENSUAL");
  }, [tipoNomina, tipos]);

  // Compute dates from mes + tipo + quincena
  const { fechaInicio, fechaFin } = useMemo(() => {
    if (!mes) return { fechaInicio: "", fechaFin: "" };
    const [y, m] = mes.split("-").map(Number);
    const lastDay = new Date(y, m, 0).getDate();

    if (tipo === "MENSUAL") {
      return {
        fechaInicio: `${y}-${String(m).padStart(2, "0")}-01`,
        fechaFin: `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`,
      };
    }
    // QUINCENAL
    if (quincena === "1") {
      return {
        fechaInicio: `${y}-${String(m).padStart(2, "0")}-01`,
        fechaFin: `${y}-${String(m).padStart(2, "0")}-15`,
      };
    }
    return {
      fechaInicio: `${y}-${String(m).padStart(2, "0")}-16`,
      fechaFin: `${y}-${String(m).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`,
    };
  }, [mes, tipo, quincena]);

  const mesLabel = useMemo(() => {
    if (!mes) return "";
    const [y, m] = mes.split("-").map(Number);
    const meses = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];
    return `${meses[m - 1]} ${y}`;
  }, [mes]);

  return (
    <Card className="mb-8 p-7">
      <div className="text-[11px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-4">
        Nuevo período
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({
            tipo_nomina_id: tipoNomina,
            tipo,
            fecha_inicio: fechaInicio,
            fecha_fin: fechaFin,
          });
        }}
        className="space-y-5"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Select
            label="Tipo de nómina"
            value={tipoNomina}
            onChange={(e) => setTipoNomina(e.target.value)}
            options={tipos.map((t) => ({
              value: t.id,
              label: `${t.nombre} (${t.periodicidad})`,
            }))}
          />
          <Input
            label="Mes"
            type="month"
            value={mes}
            onChange={(e) => setMes(e.target.value)}
            required
          />
          {tipo === "QUINCENAL" && (
            <Select
              label="Quincena"
              value={quincena}
              onChange={(e) => setQuincena(e.target.value as "1" | "2")}
              options={[
                { value: "1", label: "Primera (1 – 15)" },
                { value: "2", label: "Segunda (16 – fin de mes)" },
              ]}
            />
          )}
        </div>

        {/* Preview */}
        {fechaInicio && (
          <div className="bg-cream-100 border border-cream-300 px-5 py-3 flex items-center gap-6 text-sm">
            <div>
              <span className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold">Período</span>
              <div className="text-ink-900 font-medium">{fechaInicio} → {fechaFin}</div>
            </div>
            <div>
              <span className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold">Tipo</span>
              <div className="text-ink-900 font-medium">{tipo === "MENSUAL" ? `Mensual — ${mesLabel}` : `Quincenal — ${quincena === "1" ? "1ª" : "2ª"} quincena ${mesLabel}`}</div>
            </div>
          </div>
        )}

        <div className="flex gap-3 pt-2">
          <Button type="submit">Crear período</Button>
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancelar
          </Button>
        </div>
      </form>
    </Card>
  );
}

function Kpi({
  label,
  value,
  accent,
}: {
  label: string;
  value: string;
  accent?: boolean;
}) {
  return (
    <div className="bg-cream-50 p-5">
      <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-1.5">
        {label}
      </div>
      <div
        className={`font-display text-2xl num leading-none ${
          accent ? "text-terracotta-600" : "text-ink-900"
        }`}
      >
        {value}
      </div>
    </div>
  );
}
