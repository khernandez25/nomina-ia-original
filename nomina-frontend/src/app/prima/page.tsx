"use client";

import { useEffect, useState } from "react";
import { Calculator } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Button, Card, Input, Select, SectionHeader } from "@/components/ui";
import { api, ApiError, fmtCOP } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Detalle { vinculacion_id: string; tipo: string; anio: number; semestre: number | null; dias_trabajados: number; salario_base: number; auxilio_transporte: number; valor_liquidado: number; estado: string; }
interface Resultado { tipo: string; anio: number; total_empleados: number; total_liquidado: number; detalle: Detalle[]; }
interface Vinculacion { id: string; persona_id: string; }
interface Persona { id: string; nombres: string; apellidos: string; cedula: string; }

export default function PrimaPage() {
  const { ready, user } = useAuth();
  const [anio, setAnio] = useState("2026");
  const [semestre, setSemestre] = useState("1");
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [empleadoPorVinculacion, setEmpleadoPorVinculacion] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!ready || !user) return;
    Promise.all([
      api<Vinculacion[]>("/api/v1/maestros/vinculaciones"),
      api<Persona[]>("/api/v1/maestros/personas"),
    ]).then(([vinculaciones, personas]) => {
      const personasPorId = new Map(personas.map((p) => [p.id, p]));
      const map: Record<string, string> = {};
      for (const v of vinculaciones) {
        const p = personasPorId.get(v.persona_id);
        map[v.id] = p ? `${p.nombres} ${p.apellidos} · ${p.cedula}` : v.id.slice(0, 8);
      }
      setEmpleadoPorVinculacion(map);
    }).catch(() => {});
  }, [ready, user]);

  if (!ready || !user) return null;

  const liquidar = async () => {
    setLoading(true); setError(null); setResultado(null);
    try {
      const r = await api<Resultado>("/api/v1/prestaciones/prima", {
        method: "POST", json: { anio: Number(anio), semestre: Number(semestre) },
      });
      setResultado(r);
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
    finally { setLoading(false); }
  };

  return (
    <AppShell>
      <SectionHeader eyebrow="Cierre · Prestaciones" title={<>Prima de<br /><span className="italic text-terracotta-600">servicios</span></>}
        description="Liquidacion de prima semestral. Junio (semestre 1) y diciembre (semestre 2)." />
      {error && <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">{error}</div>}

      <Card className="p-7 mb-6">
        <div className="flex items-end gap-5">
          <Input label="Ano" type="number" value={anio} onChange={e => setAnio(e.target.value)} />
          <Select label="Semestre" value={semestre} onChange={e => setSemestre(e.target.value)}
            options={[{ value: "1", label: "1 — Junio" }, { value: "2", label: "2 — Diciembre" }]} />
          <Button onClick={liquidar} loading={loading}><Calculator size={16} /> Liquidar prima</Button>
        </div>
      </Card>

      {resultado && (
        <>
          <div className="grid grid-cols-3 gap-px bg-cream-300 border border-cream-300 mb-6">
            <div className="bg-cream-50 p-5"><div className="text-[10px] uppercase text-ink-500 font-semibold mb-1">Empleados</div><div className="font-display text-2xl text-ink-900">{resultado.total_empleados}</div></div>
            <div className="bg-cream-50 p-5"><div className="text-[10px] uppercase text-ink-500 font-semibold mb-1">Total prima</div><div className="font-display text-2xl text-jade-600 num">{fmtCOP(resultado.total_liquidado)}</div></div>
            <div className="bg-cream-50 p-5"><div className="text-[10px] uppercase text-ink-500 font-semibold mb-1">Tipo</div><div className="font-display text-2xl text-ink-900">{resultado.tipo.replace(/_/g, " ")}</div></div>
          </div>

          <Card className="overflow-hidden">
            <table className="w-full">
              <thead className="bg-cream-100 rule-bottom">
                <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-ink-500">
                  <th className="px-5 py-3 font-semibold">Empleado</th>
                  <th className="px-5 py-3 font-semibold text-right">Salario</th>
                  <th className="px-5 py-3 font-semibold text-right">Aux. transporte</th>
                  <th className="px-5 py-3 font-semibold text-right">Dias</th>
                  <th className="px-5 py-3 font-semibold text-right">Prima</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200">
                {resultado.detalle.slice(0, 50).map(d => (
                  <tr key={d.vinculacion_id} className="hover:bg-cream-100/50">
                    <td className="px-5 py-3 text-sm text-ink-900">{empleadoPorVinculacion[d.vinculacion_id] ?? d.vinculacion_id.slice(0, 8)}</td>
                    <td className="px-5 py-3 text-right font-mono text-sm num">{fmtCOP(d.salario_base)}</td>
                    <td className="px-5 py-3 text-right font-mono text-sm num">{fmtCOP(d.auxilio_transporte)}</td>
                    <td className="px-5 py-3 text-right font-mono text-sm">{d.dias_trabajados}</td>
                    <td className="px-5 py-3 text-right font-mono text-sm font-semibold text-jade-600 num">{fmtCOP(d.valor_liquidado)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        </>
      )}
    </AppShell>
  );
}
