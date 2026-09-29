"use client";
import { useEffect, useState } from "react";
import { Plus, Users, Trophy } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, EmptyState, SectionHeader } from "@/components/ui";
import { api, fmtDate } from "@/lib/api";

interface Convocatoria { id: string; cargo_id: string; fecha_apertura: string; fecha_cierre: string; estado: string; }
interface Cargo { id: string; denominacion: string; codigo: string; }
const ESTADO_TONE: Record<string, "neutral"|"info"|"warn"|"success"|"danger"> = { abierta:"info", inscripcion:"info", evaluacion:"warn", seleccion:"success", cerrada:"neutral", cerrada_desierta:"danger" };

export default function SeleccionPage() {
  const [items, setItems] = useState<Convocatoria[]>([]);
  const [cargos, setCargos] = useState<Cargo[]>([]);
  useEffect(() => { api<Convocatoria[]>("/api/v1/seleccion/convocatorias").then(setItems).catch(() => {}); }, []);
  useEffect(() => { api<Cargo[]>("/api/v1/maestros/cargos").then(setCargos).catch(() => {}); }, []);

  return (
    <AppShell>
      <SectionHeader title="Proceso de Selección" description="Convocatorias, postulantes, evaluación y selección" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((c) => (
          <Card key={c.id}>
            <div className="flex justify-between items-start mb-2">
              <p className="font-semibold text-sm">Cargo: {cargos.find((cg) => cg.id === c.cargo_id)?.denominacion ?? c.cargo_id.slice(0, 8)}</p>
              <Badge tone={ESTADO_TONE[c.estado] || "neutral"}>{c.estado}</Badge>
            </div>
            <p className="text-xs text-neutral-500">{fmtDate(c.fecha_apertura)} — {fmtDate(c.fecha_cierre)}</p>
            <Button size="sm" variant="secondary" className="mt-3" data-testid={`sel-conv-${c.id}`}><Trophy className="w-3 h-3 mr-1" /> Ver</Button>
          </Card>
        ))}
      </div>
      {items.length === 0 && <EmptyState icon={Users} title="Sin convocatorias" description="Cree una convocatoria para iniciar un proceso de selección" />}
    </AppShell>
  );
}
