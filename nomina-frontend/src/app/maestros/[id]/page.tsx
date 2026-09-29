"use client";

import { useEffect, useState, ReactNode } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft,
  Plus,
  Briefcase,
  Trash2,
  User,
  Users2,
  FunctionSquare,
  FileText,
  HeartPulse,
  Building2,
  History,
  TrendingUp,
  ArrowRightLeft,
  Gavel,
  CreditCard,
  Palmtree,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, Input, Select, SectionHeader } from "@/components/ui";
import { api, ApiError, fmtCOP, fmtDate } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

// ----- tipos -----

interface Persona {
  id: string;
  cedula: string;
  tipo_documento: string;
  nombres: string;
  apellidos: string;
  fecha_nacimiento: string;
  genero: string;
  email: string | null;
  telefono: string | null;
  direccion: string | null;
  ciudad_residencia: string | null;
  estado_civil: string | null;
  nivel_educativo: string | null;
  profesion: string | null;
  discapacidad: boolean;
  foto_url: string | null;
}

interface Cargo {
  id: string;
  codigo: string;
  denominacion: string;
  nivel: string;
  grado_salarial: string;
  asignacion_basica: number;
}

interface Vinculacion {
  id: string;
  persona_id: string;
  cargo_id: string;
  tipo_nomina_id: string;
  fecha_ingreso: string;
  fecha_retiro: string | null;
  motivo_retiro: string | null;
  estado: "BORRADOR" | "ACTIVA" | "EN_ENCARGO" | "SUSPENDIDA" | "EN_LICENCIA_NR" | "EN_LIQUIDACION" | "RETIRADA";
  regimen_pensional: "RAIS" | "RPM";
  afp_codigo: string;
  eps_codigo: string;
  cuenta_bancaria: string;
  banco_codigo: string;
  tipo_contrato: string;
  fecha_fin_contrato: string | null;
  salario_integral: boolean;
  salario_base: number | null;
  arl_codigo: string | null;
  ccf_codigo: string | null;
  fondo_cesantias_codigo: string | null;
  tipo_jornada: string;
  horas_semanales: number;
  centro_costo: string | null;
  sede: string | null;
  auxilio_transporte_aplica: boolean;
  fecha_antiguedad_reconocida: string | null;
  sindicato_id: string | null;
  jefe_vinculacion_id: string | null;
}

interface Entidad {
  id: string;
  tipo: "EPS" | "AFP" | "FONDO_CESANTIAS" | "ARL" | "CCF" | "OPERADOR_PILA";
  codigo: string;
  nombre: string;
  regimen: string | null;
}

interface Sindicato {
  id: string;
  codigo: string;
  nombre: string;
  convencion_vigente: boolean;
}

interface CentroCosto {
  id: string;
  codigo: string;
  nombre: string;
  estado: string;
}

interface Sede {
  id: string;
  nombre: string;
  ciudad: string | null;
}

interface TipoNomina {
  id: string;
  codigo: string;
  nombre: string;
  periodicidad: "MENSUAL" | "QUINCENAL";
}

interface Beneficiario {
  id: string;
  tipo: string;
  nombres: string;
  documento: string | null;
  fecha_nacimiento: string | null;
  genero: string | null;
  convive: boolean;
  dependencia_economica: boolean;
  aplica_subsidio_ccf: boolean;
  aplica_eps: boolean;
  aplica_sustitucion_pensional: boolean;
}

interface ConceptoEmp {
  id: string;
  concept_code: string;
  valor: number;
  vigencia_desde: string;
  vigencia_hasta: string | null;
  recurrente: boolean;
  nota: string | null;
}

interface Documento {
  id: string;
  tipo: string;
  nombre: string;
  url: string;
  hash_sha256: string | null;
  size_bytes: number | null;
}

const ESTADO_TONE: Record<Vinculacion["estado"], "neutral" | "info" | "warn" | "success" | "danger"> = {
  BORRADOR: "neutral",
  ACTIVA: "success",
  EN_ENCARGO: "info",
  SUSPENDIDA: "warn",
  EN_LICENCIA_NR: "warn",
  EN_LIQUIDACION: "danger",
  RETIRADA: "danger",
};

type Tab = "personal" | "laboral" | "historia" | "vacaciones" | "beneficiarios" | "conceptos" | "incapacidades" | "embargos" | "libranzas" | "documentos";

const TABS: { value: Tab; label: string; icon: typeof User }[] = [
  { value: "personal", label: "Personal", icon: User },
  { value: "laboral", label: "Vinculaciones", icon: Briefcase },
  { value: "historia", label: "Historia", icon: History },
  { value: "vacaciones", label: "Vacaciones", icon: Palmtree },
  { value: "beneficiarios", label: "Beneficiarios", icon: Users2 },
  { value: "conceptos", label: "Conceptos fijos", icon: FunctionSquare },
  { value: "incapacidades", label: "Incapacidades", icon: HeartPulse },
  { value: "embargos", label: "Embargos", icon: Gavel },
  { value: "libranzas", label: "Libranzas", icon: CreditCard },
  { value: "documentos", label: "Documentos", icon: FileText },
];

interface HistoriaCargo {
  id: string;
  cargo_id: string;
  desde: string;
  hasta: string | null;
  motivo: string;
}

interface HistoriaSalario {
  id: string;
  salario: number;
  desde: string;
  hasta: string | null;
  motivo: string;
  acto_soporte: string | null;
}

// ============================================================================
// PAGE
// ============================================================================

export default function PersonaDetailPage() {
  const params = useParams<{ id: string }>();
  const { ready, user } = useAuth();
  const [persona, setPersona] = useState<Persona | null>(null);
  const [cargos, setCargos] = useState<Cargo[]>([]);
  const [vinculaciones, setVinculaciones] = useState<Vinculacion[]>([]);
  const [entidades, setEntidades] = useState<Entidad[]>([]);
  const [sindicatos, setSindicatos] = useState<Sindicato[]>([]);
  const [tiposNomina, setTiposNomina] = useState<TipoNomina[]>([]);
  const [todasVinculaciones, setTodasVinculaciones] = useState<Vinculacion[]>([]);
  const [todasPersonas, setTodasPersonas] = useState<Persona[]>([]);
  const [centrosCosto, setCentrosCosto] = useState<CentroCosto[]>([]);
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [tab, setTab] = useState<Tab>("personal");
  const [error, setError] = useState<string | null>(null);

  const reload = async () => {
    setError(null);
    try {
      const [p, vs, cs, ents, sinds, tipos, todas, personas, centros, sedesList] = await Promise.all([
        api<Persona>(`/api/v1/maestros/personas/${params.id}`),
        api<Vinculacion[]>(`/api/v1/maestros/vinculaciones?persona_id=${params.id}`),
        api<Cargo[]>("/api/v1/maestros/cargos"),
        api<Entidad[]>("/api/v1/config/entidades-ss?solo_activas=true"),
        api<Sindicato[]>("/api/v1/config/sindicatos"),
        api<TipoNomina[]>("/api/v1/config/tipos-nomina"),
        api<Vinculacion[]>("/api/v1/maestros/vinculaciones"),
        api<Persona[]>("/api/v1/maestros/personas"),
        api<CentroCosto[]>("/api/v1/centros-costo").catch(() => [] as CentroCosto[]),
        api<Sede[]>("/api/v1/sedes").catch(() => [] as Sede[]),
      ]);
      setPersona(p);
      setVinculaciones(vs);
      setCargos(cs);
      setEntidades(ents);
      setSindicatos(sinds);
      setTiposNomina(tipos);
      setTodasVinculaciones(todas.filter((v) => v.persona_id !== params.id));
      setTodasPersonas(personas);
      setCentrosCosto(centros);
      setSedes(sedesList);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Error cargando datos");
    }
  };

  useEffect(() => {
    if (ready && user) reload();
  }, [ready, user, params.id]);

  if (!ready || !user) return null;

  const edad = (iso: string) => {
    const b = new Date(iso);
    const t = new Date();
    let a = t.getFullYear() - b.getFullYear();
    const m = t.getMonth() - b.getMonth();
    if (m < 0 || (m === 0 && t.getDate() < b.getDate())) a--;
    return a;
  };

  const vincActiva = vinculaciones.find((v) => v.estado === "ACTIVA") ?? vinculaciones[0];

  return (
    <AppShell>
      <Link
        href="/maestros"
        className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-ink-500 hover:text-ink-900 mb-6 transition-colors"
      >
        <ArrowLeft size={14} /> Volver a personas
      </Link>

      {error && (
        <div className="mb-6 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">{error}</div>
      )}

      {!persona ? (
        <div className="h-32 skeleton" />
      ) : (
        <>
          <SectionHeader
            eyebrow={`${persona.tipo_documento} · ${persona.cedula}`}
            title={
              <span className="flex items-center gap-5">
                <div className="w-16 h-16 rounded-full bg-ink-900 text-cream-50 flex items-center justify-center font-display text-xl">
                  {persona.nombres.charAt(0)}
                  {persona.apellidos.charAt(0)}
                </div>
                <span>
                  {persona.nombres}
                  <br />
                  <span className="italic text-terracotta-600">{persona.apellidos}</span>
                </span>
              </span>
            }
            description={vincActiva ? `${vinculaciones.length} vinculación(es) · estado actual: ${vincActiva.estado}` : "Sin vinculaciones registradas"}
            action={
              <div className="text-right">
                <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold">Edad</div>
                <div className="font-display text-4xl text-ink-900 num">{edad(persona.fecha_nacimiento)}</div>
              </div>
            }
          />

          {/* KPI strip: nómina + centro de costo + cargo + estado */}
          {vincActiva && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-cream-300 border border-cream-300 mb-8">
              <div className="bg-cream-50 p-5">
                <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-1">Nómina</div>
                <div className="text-sm text-ink-900 font-medium">
                  {tiposNomina.find((t) => t.id === vincActiva.tipo_nomina_id)?.nombre ?? <span className="italic text-ink-400">sin asignar</span>}
                </div>
                <div className="text-[10px] text-ink-400 font-mono mt-0.5">
                  {tiposNomina.find((t) => t.id === vincActiva.tipo_nomina_id)?.periodicidad ?? ""}
                </div>
              </div>
              <div className="bg-cream-50 p-5">
                <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-1">Centro de costo</div>
                <div className="text-sm text-ink-900 font-mono font-medium">
                  {vincActiva.centro_costo ?? <span className="italic text-ink-400 font-sans">sin asignar</span>}
                </div>
                {vincActiva.sede && <div className="text-[10px] text-ink-400 mt-0.5">{vincActiva.sede}</div>}
              </div>
              <div className="bg-cream-50 p-5">
                <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-1">Cargo actual</div>
                <div className="text-sm text-ink-900 font-medium">
                  {cargos.find((c) => c.id === vincActiva.cargo_id)?.denominacion ?? vincActiva.cargo_id.slice(0, 8)}
                </div>
                <div className="text-[10px] text-ink-400 font-mono mt-0.5">
                  {cargos.find((c) => c.id === vincActiva.cargo_id)?.codigo ?? ""}
                </div>
              </div>
              <div className="bg-cream-50 p-5">
                <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-1">Estado</div>
                <Badge tone={ESTADO_TONE[vincActiva.estado]}>{vincActiva.estado.replace("_", " ")}</Badge>
                <div className="text-[10px] text-ink-400 font-mono mt-1.5">{vincActiva.tipo_contrato}</div>
              </div>
            </div>
          )}

          {/* Tabs */}
          <div className="flex gap-1 rule-bottom mb-8 overflow-x-auto">
            {TABS.map((t) => {
              const Icon = t.icon;
              const active = tab === t.value;
              return (
                <button
                  key={t.value}
                  onClick={() => setTab(t.value)}
                  className={`px-5 py-3 flex items-center gap-2 text-sm font-medium tracking-tight transition-all border-b-2 ${
                    active
                      ? "border-terracotta-600 text-ink-900"
                      : "border-transparent text-ink-500 hover:text-ink-900"
                  }`}
                >
                  <Icon size={15} />
                  {t.label}
                </button>
              );
            })}
          </div>

          {tab === "personal" && (
            <PersonalTab persona={persona} onUpdated={(p) => setPersona(p)} setError={setError} />
          )}
          {tab === "laboral" && (
            <LaboralTab
              persona={persona}
              vinculaciones={vinculaciones}
              cargos={cargos}
              entidades={entidades}
              sindicatos={sindicatos}
              tiposNomina={tiposNomina}
              jefes={todasVinculaciones}
              personas={todasPersonas}
              centrosCosto={centrosCosto}
              sedes={sedes}
              onChange={reload}
              setError={setError}
            />
          )}
          {tab === "historia" && vincActiva && (
            <HistoriaTab vincId={vincActiva.id} cargos={cargos} setError={setError} />
          )}
          {tab === "vacaciones" && vincActiva && (
            <VacacionesTab vincId={vincActiva.id} setError={setError} />
          )}
          {tab === "beneficiarios" && vincActiva && (
            <BeneficiariosTab vincId={vincActiva.id} setError={setError} />
          )}
          {tab === "conceptos" && vincActiva && (
            <ConceptosTab vincId={vincActiva.id} setError={setError} />
          )}
          {tab === "incapacidades" && vincActiva && (
            <IncapacidadesTab vincId={vincActiva.id} setError={setError} />
          )}
          {tab === "embargos" && vincActiva && (
            <EmbargosTab vincId={vincActiva.id} setError={setError} />
          )}
          {tab === "libranzas" && vincActiva && (
            <LibranzasTab vincId={vincActiva.id} setError={setError} />
          )}
          {tab === "documentos" && vincActiva && (
            <DocumentosTab vincId={vincActiva.id} setError={setError} />
          )}
          {(tab === "historia" || tab === "vacaciones" || tab === "beneficiarios" || tab === "conceptos" || tab === "incapacidades" || tab === "embargos" || tab === "libranzas" || tab === "documentos") && !vincActiva && (
            <Card className="p-8 text-center text-ink-500">
              Esta sección requiere al menos una vinculación creada.
            </Card>
          )}
        </>
      )}
    </AppShell>
  );
}

// ============================================================================
// TAB: PERSONAL
// ============================================================================

function PersonalTab({
  persona,
  onUpdated,
  setError,
}: {
  persona: Persona;
  onUpdated: (p: Persona) => void;
  setError: (e: string | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [body, setBody] = useState<Persona>(persona);

  const save = async () => {
    setError(null);
    try {
      // Excluir id y limpiar strings vacíos → null
      const { id, ...rest } = body;
      const payload = Object.fromEntries(
        Object.entries(rest).map(([k, v]) => [
          k,
          typeof v === "string" && v.trim() === "" ? null : v,
        ])
      );
      const updated = await api<Persona>(`/api/v1/maestros/personas/${persona.id}`, {
        method: "PATCH",
        json: payload,
      });
      onUpdated(updated);
      setEditing(false);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Error actualizando");
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-5">
        {editing && (
          <div className="flex items-center gap-2">
            <span className="inline-block w-2 h-2 rounded-full bg-terracotta-600 animate-pulse" />
            <span className="text-[11px] uppercase tracking-[0.14em] text-terracotta-600 font-semibold">
              Modo edición activo — modifique los campos y guarde
            </span>
          </div>
        )}
        <div className="flex gap-2 ml-auto">
          {editing ? (
            <>
              <Button size="sm" onClick={save}>Guardar cambios</Button>
              <Button size="sm" variant="ghost" onClick={() => { setBody(persona); setEditing(false); }}>Cancelar</Button>
            </>
          ) : (
            <Button size="sm" variant="primary" onClick={() => { setBody(persona); setEditing(true); }}>Editar datos personales</Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-7">
          <SectionTitle>Identificación</SectionTitle>
          <Field label="Documento" value={`${persona.tipo_documento} ${persona.cedula}`} mono />
          <Field label="Nombres" value={persona.nombres} editable={editing} onChange={(v) => setBody({ ...body, nombres: v })} val={body.nombres} />
          <Field label="Apellidos" value={persona.apellidos} editable={editing} onChange={(v) => setBody({ ...body, apellidos: v })} val={body.apellidos} />
          <Field label="Fecha de nacimiento" value={fmtDate(persona.fecha_nacimiento)} editable={editing} type="date" onChange={(v) => setBody({ ...body, fecha_nacimiento: v })} val={body.fecha_nacimiento} />
          <SelectField
            label="Género"
            value={persona.genero}
            editable={editing}
            editValue={body.genero}
            onChange={(v) => setBody({ ...body, genero: v })}
            options={[
              { value: "M", label: "Masculino" },
              { value: "F", label: "Femenino" },
              { value: "O", label: "Otro" },
            ]}
            displayMap={{ M: "Masculino", F: "Femenino", O: "Otro" }}
          />
        </Card>

        <Card className="p-7">
          <SectionTitle>Contacto</SectionTitle>
          <Field label="Email" value={persona.email ?? "—"} editable={editing} onChange={(v) => setBody({ ...body, email: v })} val={body.email ?? ""} />
          <Field label="Teléfono" value={persona.telefono ?? "—"} editable={editing} onChange={(v) => setBody({ ...body, telefono: v })} val={body.telefono ?? ""} />
          <Field label="Dirección" value={persona.direccion ?? "—"} editable={editing} onChange={(v) => setBody({ ...body, direccion: v })} val={body.direccion ?? ""} />
          <Field label="Ciudad de residencia" value={persona.ciudad_residencia ?? "—"} editable={editing} onChange={(v) => setBody({ ...body, ciudad_residencia: v })} val={body.ciudad_residencia ?? ""} />
        </Card>

        <Card className="p-7">
          <SectionTitle>Demografía</SectionTitle>
          <SelectField
            label="Estado civil"
            value={persona.estado_civil ?? "—"}
            editable={editing}
            editValue={body.estado_civil ?? ""}
            onChange={(v) => setBody({ ...body, estado_civil: v })}
            options={[
              { value: "", label: "— Sin especificar —" },
              { value: "SOLTERO", label: "Soltero/a" },
              { value: "CASADO", label: "Casado/a" },
              { value: "UNION_LIBRE", label: "Unión libre" },
              { value: "SEPARADO", label: "Separado/a" },
              { value: "DIVORCIADO", label: "Divorciado/a" },
              { value: "VIUDO", label: "Viudo/a" },
            ]}
            displayMap={{
              SOLTERO: "Soltero/a", CASADO: "Casado/a", UNION_LIBRE: "Unión libre",
              SEPARADO: "Separado/a", DIVORCIADO: "Divorciado/a", VIUDO: "Viudo/a",
            }}
          />
          <SelectField
            label="Nivel educativo"
            value={persona.nivel_educativo ?? "—"}
            editable={editing}
            editValue={body.nivel_educativo ?? ""}
            onChange={(v) => setBody({ ...body, nivel_educativo: v })}
            options={[
              { value: "", label: "— Sin especificar —" },
              { value: "PRIMARIA", label: "Primaria" },
              { value: "BACHILLER", label: "Bachiller" },
              { value: "TECNICO", label: "Técnico" },
              { value: "TECNOLOGO", label: "Tecnólogo" },
              { value: "PREGRADO", label: "Pregrado" },
              { value: "ESPECIALIZACION", label: "Especialización" },
              { value: "MAESTRIA", label: "Maestría" },
              { value: "DOCTORADO", label: "Doctorado" },
            ]}
            displayMap={{
              PRIMARIA: "Primaria", BACHILLER: "Bachiller", TECNICO: "Técnico",
              TECNOLOGO: "Tecnólogo", PREGRADO: "Pregrado", ESPECIALIZACION: "Especialización",
              MAESTRIA: "Maestría", DOCTORADO: "Doctorado",
            }}
          />
          <Field label="Profesión" value={persona.profesion ?? "—"} editable={editing} onChange={(v) => setBody({ ...body, profesion: v })} val={body.profesion ?? ""} />
          <div className="flex items-center justify-between py-3 rule-bottom">
            <span className="text-[11px] uppercase tracking-[0.14em] text-ink-500 font-semibold">Discapacidad</span>
            {editing ? (
              <input
                type="checkbox"
                checked={body.discapacidad}
                onChange={(e) => setBody({ ...body, discapacidad: e.target.checked })}
                className="h-4 w-4 accent-terracotta-600"
              />
            ) : (
              <Badge tone={persona.discapacidad ? "warn" : "neutral"}>{persona.discapacidad ? "Sí" : "No"}</Badge>
            )}
          </div>
        </Card>

        <Card className="p-7">
          <SectionTitle>Sistema</SectionTitle>
          <Field label="ID interno" value={persona.id} mono small />
          <Field label="Foto URL" value={persona.foto_url ?? "—"} editable={editing} onChange={(v) => setBody({ ...body, foto_url: v })} val={body.foto_url ?? ""} mono />
        </Card>
      </div>
    </div>
  );
}

// ============================================================================
// TAB: LABORAL
// ============================================================================

function LaboralTab({
  persona,
  vinculaciones,
  cargos,
  entidades,
  sindicatos,
  tiposNomina,
  jefes,
  personas,
  centrosCosto,
  sedes,
  onChange,
  setError,
}: {
  persona: Persona;
  vinculaciones: Vinculacion[];
  cargos: Cargo[];
  entidades: Entidad[];
  sindicatos: Sindicato[];
  tiposNomina: TipoNomina[];
  jefes: Vinculacion[];
  personas: Persona[];
  centrosCosto: CentroCosto[];
  sedes: Sede[];
  onChange: () => void;
  setError: (e: string | null) => void;
}) {
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Vinculacion | null>(null);

  const cargoOf = (id: string) => cargos.find((c) => c.id === id);
  const tipoNomOf = (id: string) => tiposNomina.find((t) => t.id === id);
  const entOf = (codigo: string | null, tipo: Entidad["tipo"]) =>
    codigo ? entidades.find((e) => e.tipo === tipo && e.codigo === codigo) : undefined;

  const transition = async (v: Vinculacion, accion: "activar" | "retirar", body?: object) => {
    setError(null);
    try {
      await api(`/api/v1/maestros/vinculaciones/${v.id}/${accion}`, { method: "POST", json: body });
      onChange();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Error en la transición");
    }
  };

  return (
    <div>
      <div className="flex justify-end mb-5">
        <Button onClick={() => setShowForm((s) => !s)}>
          <Plus size={16} /> Nueva vinculación
        </Button>
      </div>

      {(showForm || editing) && (
        <VinculacionForm
          personaId={persona.id}
          cargos={cargos}
          entidades={entidades}
          sindicatos={sindicatos}
          tiposNomina={tiposNomina}
          jefes={jefes}
          personas={personas}
          centrosCosto={centrosCosto}
          sedes={sedes}
          editing={editing ?? undefined}
          onCancel={() => { setShowForm(false); setEditing(null); }}
          onCreated={() => { setShowForm(false); setEditing(null); onChange(); }}
          setError={setError}
        />
      )}

      {vinculaciones.length === 0 ? (
        <Card className="p-12 text-center text-ink-500">
          Aún no hay vinculaciones laborales. Crea la primera para parametrizar el contrato.
        </Card>
      ) : (
        <div className="space-y-5">
          {vinculaciones.map((v) => {
            const c = cargoOf(v.cargo_id);
            return (
              <Card key={v.id} className="p-7">
                <div className="flex items-start justify-between gap-4 mb-5">
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-12 bg-ink-900 text-cream-50 flex items-center justify-center">
                      <Briefcase size={20} />
                    </div>
                    <div>
                      <div className="font-display text-2xl text-ink-900 tracking-tight">
                        {c?.denominacion ?? <span className="italic text-ink-400">cargo no cargado</span>}
                      </div>
                      <div className="text-[11px] text-ink-400 font-mono mt-0.5">
                        {c ? `${c.codigo} · Grado ${c.grado_salarial}` : v.cargo_id.slice(0, 8)} · {v.tipo_contrato}
                      </div>
                      <div className="text-sm text-ink-500 mt-2">
                        Nómina <span className="font-medium text-ink-700">{tipoNomOf(v.tipo_nomina_id)?.nombre ?? v.tipo_nomina_id.slice(0, 8)}</span>
                        {tipoNomOf(v.tipo_nomina_id) && <span className="text-[11px] text-ink-400 ml-1">({tipoNomOf(v.tipo_nomina_id)?.periodicidad})</span>}
                      </div>
                      <div className="text-sm text-ink-500">
                        Ingreso {fmtDate(v.fecha_ingreso)}
                        {v.fecha_fin_contrato && ` · Fin ${fmtDate(v.fecha_fin_contrato)}`}
                        {v.fecha_retiro && ` · Retiro ${fmtDate(v.fecha_retiro)}`}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <Badge tone={ESTADO_TONE[v.estado]}>{v.estado.replace("_", " ")}</Badge>
                    <Button size="sm" variant="ghost" onClick={() => setEditing(v)}>Editar</Button>
                  </div>
                </div>

                <SubHead>Contrato</SubHead>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-cream-300 border border-cream-300 mb-5">
                  <MiniField label="Salario base" value={v.salario_base ? fmtCOP(v.salario_base) : (c ? fmtCOP(c.asignacion_basica) : "—")} mono />
                  <MiniField label="Tipo contrato" value={v.tipo_contrato} />
                  <MiniField label="Salario integral" value={v.salario_integral ? "Sí" : "No"} />
                  <MiniField label="Jornada" value={`${v.tipo_jornada} (${v.horas_semanales}h)`} />
                </div>

                <SubHead>Seguridad social</SubHead>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-px bg-cream-300 border border-cream-300 mb-5">
                  <MiniField label="EPS" value={entOf(v.eps_codigo, "EPS")?.nombre ?? v.eps_codigo} icon={<HeartPulse size={11} />} />
                  <MiniField label={`AFP (${v.regimen_pensional})`} value={entOf(v.afp_codigo, "AFP")?.nombre ?? v.afp_codigo} />
                  <MiniField label="Cesantías" value={entOf(v.fondo_cesantias_codigo, "FONDO_CESANTIAS")?.nombre ?? "—"} />
                  <MiniField label="ARL" value={entOf(v.arl_codigo, "ARL")?.nombre ?? "—"} />
                  <MiniField label="CCF" value={entOf(v.ccf_codigo, "CCF")?.nombre ?? "—"} icon={<Building2 size={11} />} />
                  <MiniField label="Aux. transporte" value={v.auxilio_transporte_aplica ? "Sí" : "No"} />
                </div>

                <SubHead>Logística</SubHead>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-px bg-cream-300 border border-cream-300">
                  <MiniField label="Centro costo" value={v.centro_costo ?? "—"} mono />
                  <MiniField label="Sede" value={v.sede ?? "—"} />
                  <MiniField label="Banco · cuenta" value={`${v.banco_codigo} · ${v.cuenta_bancaria}`} mono />
                  <MiniField label="Antigüedad reconocida" value={v.fecha_antiguedad_reconocida ? fmtDate(v.fecha_antiguedad_reconocida) : "—"} />
                </div>

                <div className="mt-5 rule-top pt-4 flex justify-end gap-2">
                  {v.estado === "BORRADOR" && (
                    <Button size="sm" onClick={() => transition(v, "activar")}>Activar</Button>
                  )}
                  {(v.estado === "ACTIVA" || v.estado === "EN_ENCARGO" || v.estado === "SUSPENDIDA") && (
                    <RetirarButton onSubmit={(b) => transition(v, "retirar", b)} />
                  )}
                  {v.estado === "EN_LIQUIDACION" && (
                    <Link href="/liquidacion-definitiva" className="text-xs text-terracotta-600 underline self-center">Ir a liquidación →</Link>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// TAB: HISTORIA (cargos + salarios)
// ============================================================================

function HistoriaTab({
  vincId,
  cargos,
  setError,
}: {
  vincId: string;
  cargos: Cargo[];
  setError: (e: string | null) => void;
}) {
  const [historia, setHistoria] = useState<{ cargos: HistoriaCargo[]; salarios: HistoriaSalario[] } | null>(null);
  const [showCargo, setShowCargo] = useState(false);
  const [showSalario, setShowSalario] = useState(false);

  const load = async () => {
    try {
      setHistoria(await api(`/api/v1/maestros/vinculaciones/${vincId}/historia`));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Error cargando historia");
    }
  };
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [vincId]);

  const cargoOf = (id: string) => cargos.find((c) => c.id === id);

  // Calcular variación porcentual entre versiones consecutivas de salario
  const salariosOrdenados = historia ? [...historia.salarios].sort((a, b) => (a.desde > b.desde ? 1 : -1)) : [];

  return (
    <div>
      <div className="flex justify-end mb-5 gap-2">
        <Button variant="secondary" onClick={() => setShowCargo((s) => !s)}>
          <ArrowRightLeft size={16} /> Cambiar cargo
        </Button>
        <Button onClick={() => setShowSalario((s) => !s)}>
          <TrendingUp size={16} /> Cambiar salario
        </Button>
      </div>

      {showCargo && (
        <Card className="mb-6 p-7">
          <SectionTitle>Cambio de cargo</SectionTitle>
          <CambioCargoForm
            vincId={vincId}
            cargos={cargos}
            onCancel={() => setShowCargo(false)}
            onSaved={() => { setShowCargo(false); load(); }}
            setError={setError}
          />
        </Card>
      )}

      {showSalario && (
        <Card className="mb-6 p-7">
          <SectionTitle>Cambio de salario</SectionTitle>
          <CambioSalarioForm
            vincId={vincId}
            actual={salariosOrdenados.length ? salariosOrdenados[salariosOrdenados.length - 1].salario : 0}
            onCancel={() => setShowSalario(false)}
            onSaved={() => { setShowSalario(false); load(); }}
            setError={setError}
          />
        </Card>
      )}

      {!historia ? (
        <div className="h-32 skeleton" />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Timeline cargos */}
          <div>
            <div className="text-[11px] uppercase tracking-[0.18em] text-terracotta-600 font-semibold mb-4 flex items-center gap-2">
              <Briefcase size={14} /> Historia de cargos
            </div>
            {historia.cargos.length === 0 ? (
              <div className="text-sm text-ink-400 italic">Sin historia.</div>
            ) : (
              <div className="space-y-4">
                {historia.cargos.map((h, i) => {
                  const c = cargoOf(h.cargo_id);
                  const vigente = h.hasta === null;
                  return (
                    <div key={h.id} className="relative pl-8">
                      {/* línea vertical */}
                      <div className={`absolute left-3 top-3 bottom-0 w-px ${i === historia.cargos.length - 1 ? "" : "bg-cream-300"}`} />
                      <div className={`absolute left-0 top-2 w-6 h-6 rounded-full flex items-center justify-center ${vigente ? "bg-jade-500 text-cream-50" : "bg-cream-200 border border-cream-300"}`}>
                        <Briefcase size={11} />
                      </div>
                      <Card className={`p-5 ${vigente ? "border-l-4 border-l-jade-500" : ""}`}>
                        <div className="flex items-center justify-between mb-2">
                          <Badge tone="info">{h.motivo}</Badge>
                          {vigente && <Badge tone="success">Vigente</Badge>}
                        </div>
                        <div className="font-display text-lg text-ink-900">
                          {c?.denominacion ?? <span className="italic text-ink-400">{h.cargo_id.slice(0, 8)}</span>}
                        </div>
                        {c && <div className="text-[11px] text-ink-400 font-mono mt-0.5">{c.codigo} · Grado {c.grado_salarial}</div>}
                        <div className="text-xs text-ink-500 mt-2 font-mono">
                          {fmtDate(h.desde)} → {h.hasta ? fmtDate(h.hasta) : "presente"}
                        </div>
                      </Card>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Timeline salarios */}
          <div>
            <div className="text-[11px] uppercase tracking-[0.18em] text-terracotta-600 font-semibold mb-4 flex items-center gap-2">
              <TrendingUp size={14} /> Historia salarial
            </div>
            {historia.salarios.length === 0 ? (
              <div className="text-sm text-ink-400 italic">Sin historia.</div>
            ) : (
              <div className="space-y-4">
                {historia.salarios.map((h, i) => {
                  const vigente = h.hasta === null;
                  // El siguiente en lista (más antiguo) para calcular Δ
                  const previo = historia.salarios[i + 1];
                  const delta = previo ? h.salario - previo.salario : 0;
                  const deltaPct = previo && previo.salario > 0 ? (delta / previo.salario) * 100 : 0;
                  return (
                    <div key={h.id} className="relative pl-8">
                      <div className={`absolute left-3 top-3 bottom-0 w-px ${i === historia.salarios.length - 1 ? "" : "bg-cream-300"}`} />
                      <div className={`absolute left-0 top-2 w-6 h-6 rounded-full flex items-center justify-center ${vigente ? "bg-terracotta-600 text-cream-50" : "bg-cream-200 border border-cream-300"}`}>
                        <TrendingUp size={11} />
                      </div>
                      <Card className={`p-5 ${vigente ? "border-l-4 border-l-terracotta-600" : ""}`}>
                        <div className="flex items-center justify-between mb-2">
                          <Badge tone="warn">{h.motivo.replace("_", " ")}</Badge>
                          {vigente && <Badge tone="success">Vigente</Badge>}
                        </div>
                        <div className="font-display text-2xl text-ink-900 num">{fmtCOP(h.salario)}</div>
                        {previo && (
                          <div className={`text-[11px] font-mono mt-1 ${delta > 0 ? "text-jade-500" : delta < 0 ? "text-terracotta-600" : "text-ink-400"}`}>
                            {delta > 0 ? "↑" : delta < 0 ? "↓" : "="} {fmtCOP(Math.abs(delta))} ({deltaPct >= 0 ? "+" : ""}{deltaPct.toFixed(2)}%)
                          </div>
                        )}
                        <div className="text-xs text-ink-500 mt-2 font-mono">
                          {fmtDate(h.desde)} → {h.hasta ? fmtDate(h.hasta) : "presente"}
                        </div>
                        {h.acto_soporte && (
                          <div className="text-[11px] text-ink-400 italic mt-2">{h.acto_soporte}</div>
                        )}
                      </Card>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function CambioCargoForm({
  vincId,
  cargos,
  onSaved,
  onCancel,
  setError,
}: {
  vincId: string;
  cargos: Cargo[];
  onSaved: () => void;
  onCancel: () => void;
  setError: (e: string | null) => void;
}) {
  const [body, setBody] = useState({
    cargo_id: cargos[0]?.id ?? "",
    fecha_efectiva: "",
    motivo: "PROMOCION",
  });
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api(`/api/v1/maestros/vinculaciones/${vincId}/cambio-cargo`, { method: "POST", json: body });
          onSaved();
        } catch (err) {
          setError(err instanceof ApiError ? err.message : "Error en cambio de cargo");
        }
      }}
      className="grid grid-cols-1 md:grid-cols-3 gap-5"
    >
      <Select
        label="Nuevo cargo"
        value={body.cargo_id}
        onChange={(e) => setBody({ ...body, cargo_id: e.target.value })}
        options={cargos.map((c) => ({ value: c.id, label: `${c.codigo} — ${c.denominacion}` }))}
      />
      <Input label="Fecha efectiva" type="date" value={body.fecha_efectiva} onChange={(e) => setBody({ ...body, fecha_efectiva: e.target.value })} required />
      <Select
        label="Motivo"
        value={body.motivo}
        onChange={(e) => setBody({ ...body, motivo: e.target.value })}
        options={[
          { value: "PROMOCION", label: "Promoción" },
          { value: "REUBICACION", label: "Reubicación" },
          { value: "ENCARGO", label: "Encargo" },
          { value: "REESTRUCTURACION", label: "Reestructuración" },
          { value: "CONCURSO", label: "Concurso" },
        ]}
      />
      <div className="md:col-span-3 text-[11px] text-ink-400">
        ⓘ Esta acción cierra la historia del cargo actual en {body.fecha_efectiva} y abre una nueva.
      </div>
      <div className="md:col-span-3 flex gap-3 pt-2">
        <Button type="submit">Guardar cambio</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
      </div>
    </form>
  );
}

function CambioSalarioForm({
  vincId,
  actual,
  onSaved,
  onCancel,
  setError,
}: {
  vincId: string;
  actual: number;
  onSaved: () => void;
  onCancel: () => void;
  setError: (e: string | null) => void;
}) {
  const [body, setBody] = useState({
    nuevo_salario: actual,
    fecha_efectiva: "",
    motivo: "AUMENTO_VOLUNTARIO",
    acto_soporte: "",
  });
  const delta = body.nuevo_salario - actual;
  const pct = actual > 0 ? (delta / actual) * 100 : 0;

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api(`/api/v1/maestros/vinculaciones/${vincId}/cambio-salario`, {
            method: "POST",
            json: { ...body, acto_soporte: body.acto_soporte || null },
          });
          onSaved();
        } catch (err) {
          setError(err instanceof ApiError ? err.message : "Error en cambio de salario");
        }
      }}
      className="space-y-5"
    >
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div>
          <span className="block text-[11px] uppercase tracking-[0.14em] text-ink-500 mb-1.5 font-medium">Salario actual</span>
          <div className="w-full bg-cream-200 border border-cream-300 px-3 py-2.5 font-mono text-ink-700">{fmtCOP(actual)}</div>
        </div>
        <Input
          label="Nuevo salario"
          type="number"
          value={body.nuevo_salario}
          onChange={(e) => setBody({ ...body, nuevo_salario: parseFloat(e.target.value || "0") })}
          required
        />
        <div>
          <span className="block text-[11px] uppercase tracking-[0.14em] text-ink-500 mb-1.5 font-medium">Variación</span>
          <div className={`w-full border px-3 py-2.5 font-mono ${delta > 0 ? "text-jade-500 border-jade-400/40 bg-jade-400/5" : delta < 0 ? "text-terracotta-600 border-terracotta-600/40 bg-terracotta-600/5" : "text-ink-400 border-cream-300 bg-cream-50"}`}>
            {delta > 0 ? "+" : ""}{fmtCOP(delta)} ({pct >= 0 ? "+" : ""}{pct.toFixed(2)}%)
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Input label="Fecha efectiva" type="date" value={body.fecha_efectiva} onChange={(e) => setBody({ ...body, fecha_efectiva: e.target.value })} required />
        <Select
          label="Motivo"
          value={body.motivo}
          onChange={(e) => setBody({ ...body, motivo: e.target.value })}
          options={[
            { value: "AUMENTO_LEGAL", label: "Aumento legal (SMLMV)" },
            { value: "AUMENTO_VOLUNTARIO", label: "Aumento voluntario" },
            { value: "AJUSTE_RETROACTIVO", label: "Ajuste retroactivo" },
            { value: "PROMOCION", label: "Promoción" },
            { value: "REUBICACION", label: "Reubicación" },
            { value: "CONVENCIONAL", label: "Convencional" },
          ]}
        />
        <div className="md:col-span-1">
          <Input label="Acto de soporte" value={body.acto_soporte} onChange={(e) => setBody({ ...body, acto_soporte: e.target.value })} placeholder="Ej: Decreto 1900/2025, Resolución I&T 042/2026" />
        </div>
      </div>

      <div className="text-[11px] text-ink-400">
        ⓘ El registro anterior se cierra automáticamente en {body.fecha_efectiva} y queda inmutable (trigger DB).
      </div>
      <div className="flex gap-3">
        <Button type="submit">Guardar cambio</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
      </div>
    </form>
  );
}

// ============================================================================
// TAB: BENEFICIARIOS
// ============================================================================

function BeneficiariosTab({ vincId, setError }: { vincId: string; setError: (e: string | null) => void }) {
  const [items, setItems] = useState<Beneficiario[]>([]);
  const [showForm, setShowForm] = useState(false);

  const load = async () => {
    try {
      setItems(await api<Beneficiario[]>(`/api/v1/maestros/vinculaciones/${vincId}/beneficiarios`));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Error cargando beneficiarios");
    }
  };

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [vincId]);

  const eliminar = async (id: string) => {
    await api(`/api/v1/maestros/vinculaciones/${vincId}/beneficiarios/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div>
      <div className="flex justify-end mb-5">
        <Button onClick={() => setShowForm((s) => !s)}><Plus size={16} /> Nuevo beneficiario</Button>
      </div>

      {showForm && (
        <Card className="mb-6 p-7">
          <SectionTitle>Nuevo beneficiario familiar</SectionTitle>
          <BeneficiarioForm vincId={vincId} onCancel={() => setShowForm(false)} onCreated={() => { setShowForm(false); load(); }} setError={setError} />
        </Card>
      )}

      {items.length === 0 ? (
        <Card className="p-12 text-center text-ink-500">
          Sin beneficiarios. Hijos &lt; 18 aplican a subsidio CCF; cónyuge e hijos a EPS.
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {items.map((b) => (
            <Card key={b.id} className="p-6">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <Badge tone="info">{b.tipo}</Badge>
                  <div className="font-display text-xl text-ink-900 mt-2">{b.nombres}</div>
                  {b.fecha_nacimiento && (
                    <div className="text-[11px] text-ink-400 font-mono mt-0.5">{fmtDate(b.fecha_nacimiento)}</div>
                  )}
                </div>
                <button onClick={() => eliminar(b.id)} className="text-ink-400 hover:text-terracotta-600 transition-colors">
                  <Trash2 size={16} />
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 mt-3">
                {b.aplica_subsidio_ccf && <Badge tone="success">Subsidio CCF</Badge>}
                {b.aplica_eps && <Badge tone="danger">Beneficiario EPS</Badge>}
                {b.aplica_sustitucion_pensional && <Badge tone="warn">Sustitución pensional</Badge>}
                {b.convive && <Badge tone="neutral">Convive</Badge>}
                {b.dependencia_economica && <Badge tone="neutral">Dependiente</Badge>}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function BeneficiarioForm({
  vincId,
  onCreated,
  onCancel,
  setError,
}: {
  vincId: string;
  onCreated: () => void;
  onCancel: () => void;
  setError: (e: string | null) => void;
}) {
  const [body, setBody] = useState({
    tipo: "HIJO",
    nombres: "",
    documento: "",
    fecha_nacimiento: "",
    genero: "M",
    convive: true,
    dependencia_economica: true,
    aplica_subsidio_ccf: false,
    aplica_eps: false,
    aplica_sustitucion_pensional: false,
  });
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api(`/api/v1/maestros/vinculaciones/${vincId}/beneficiarios`, {
            method: "POST",
            json: { ...body, documento: body.documento || null, fecha_nacimiento: body.fecha_nacimiento || null },
          });
          onCreated();
        } catch (err) {
          setError(err instanceof ApiError ? err.message : "Error creando");
        }
      }}
      className="grid grid-cols-1 md:grid-cols-3 gap-5"
    >
      <Select
        label="Tipo"
        value={body.tipo}
        onChange={(e) => setBody({ ...body, tipo: e.target.value })}
        options={[
          { value: "CONYUGE", label: "Cónyuge" },
          { value: "COMPANERO_PERMANENTE", label: "Compañero permanente" },
          { value: "HIJO", label: "Hijo" },
          { value: "PADRE", label: "Padre" },
          { value: "MADRE", label: "Madre" },
          { value: "HERMANO", label: "Hermano" },
        ]}
      />
      <div className="md:col-span-2">
        <Input label="Nombres completos" value={body.nombres} onChange={(e) => setBody({ ...body, nombres: e.target.value })} required />
      </div>
      <Input label="Documento" value={body.documento} onChange={(e) => setBody({ ...body, documento: e.target.value })} className="font-mono text-xs" />
      <Input label="Fecha nacimiento" type="date" value={body.fecha_nacimiento} onChange={(e) => setBody({ ...body, fecha_nacimiento: e.target.value })} />
      <Select label="Género" value={body.genero} onChange={(e) => setBody({ ...body, genero: e.target.value })} options={[{ value: "M", label: "M" }, { value: "F", label: "F" }, { value: "O", label: "O" }]} />
      <div className="md:col-span-3 grid grid-cols-2 md:grid-cols-3 gap-3">
        <CheckLabel label="Aplica subsidio CCF" checked={body.aplica_subsidio_ccf} onChange={(v) => setBody({ ...body, aplica_subsidio_ccf: v })} />
        <CheckLabel label="Beneficiario EPS" checked={body.aplica_eps} onChange={(v) => setBody({ ...body, aplica_eps: v })} />
        <CheckLabel label="Sustitución pensional" checked={body.aplica_sustitucion_pensional} onChange={(v) => setBody({ ...body, aplica_sustitucion_pensional: v })} />
        <CheckLabel label="Convive" checked={body.convive} onChange={(v) => setBody({ ...body, convive: v })} />
        <CheckLabel label="Dependiente económico" checked={body.dependencia_economica} onChange={(v) => setBody({ ...body, dependencia_economica: v })} />
      </div>
      <div className="md:col-span-3 flex gap-3 pt-2">
        <Button type="submit">Crear</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
      </div>
    </form>
  );
}

// ============================================================================
// TAB: CONCEPTOS
// ============================================================================

function ConceptosTab({ vincId, setError }: { vincId: string; setError: (e: string | null) => void }) {
  const [items, setItems] = useState<ConceptoEmp[]>([]);
  const [showForm, setShowForm] = useState(false);

  const load = async () => {
    try {
      setItems(await api<ConceptoEmp[]>(`/api/v1/maestros/vinculaciones/${vincId}/conceptos`));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Error cargando conceptos");
    }
  };
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [vincId]);

  const eliminar = async (id: string) => {
    await api(`/api/v1/maestros/vinculaciones/${vincId}/conceptos/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div>
      <div className="flex justify-end mb-5">
        <Button onClick={() => setShowForm((s) => !s)}><Plus size={16} /> Nuevo concepto fijo</Button>
      </div>

      {showForm && (
        <Card className="mb-6 p-7">
          <SectionTitle>Nuevo concepto del empleado</SectionTitle>
          <ConceptoForm vincId={vincId} onCancel={() => setShowForm(false)} onCreated={() => { setShowForm(false); load(); }} setError={setError} />
        </Card>
      )}

      {items.length === 0 ? (
        <Card className="p-12 text-center text-ink-500">
          Sin conceptos fijos. Aquí van bonos extralegales, primas convencionales y deducciones recurrentes específicas del empleado.
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <table className="w-full">
            <thead className="bg-cream-100 rule-bottom">
              <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-ink-500">
                <th className="px-5 py-3 font-semibold">Código</th>
                <th className="px-5 py-3 font-semibold text-right">Valor</th>
                <th className="px-5 py-3 font-semibold">Vigencia</th>
                <th className="px-5 py-3 font-semibold">Tipo</th>
                <th className="px-5 py-3 font-semibold"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-300">
              {items.map((c) => (
                <tr key={c.id} className="hover:bg-cream-100/50 transition-colors">
                  <td className="px-5 py-4">
                    <div className="font-mono text-sm text-ink-900 font-semibold">{c.concept_code}</div>
                    {c.nota && <div className="text-[11px] text-ink-400 italic mt-0.5">{c.nota}</div>}
                  </td>
                  <td className="px-5 py-4 text-right font-mono num text-ink-900">{fmtCOP(c.valor)}</td>
                  <td className="px-5 py-4 text-xs text-ink-500">
                    {fmtDate(c.vigencia_desde)}
                    {c.vigencia_hasta ? ` → ${fmtDate(c.vigencia_hasta)}` : <Badge tone="success" className="ml-2">vigente</Badge>}
                  </td>
                  <td className="px-5 py-4">{c.recurrente ? <Badge tone="info">Recurrente</Badge> : <Badge tone="neutral">Único</Badge>}</td>
                  <td className="px-5 py-4 text-right">
                    <button onClick={() => eliminar(c.id)} className="text-ink-400 hover:text-terracotta-600">
                      <Trash2 size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

function ConceptoForm({
  vincId,
  onCreated,
  onCancel,
  setError,
}: {
  vincId: string;
  onCreated: () => void;
  onCancel: () => void;
  setError: (e: string | null) => void;
}) {
  const [body, setBody] = useState({
    concept_code: "",
    valor: 0,
    vigencia_desde: "",
    vigencia_hasta: "",
    recurrente: true,
    nota: "",
  });
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api(`/api/v1/maestros/vinculaciones/${vincId}/conceptos`, {
            method: "POST",
            json: { ...body, vigencia_hasta: body.vigencia_hasta || null, nota: body.nota || null },
          });
          onCreated();
        } catch (err) {
          setError(err instanceof ApiError ? err.message : "Error creando");
        }
      }}
      className="grid grid-cols-1 md:grid-cols-3 gap-5"
    >
      <Input label="Código" value={body.concept_code} onChange={(e) => setBody({ ...body, concept_code: e.target.value.toUpperCase() })} required className="font-mono" />
      <Input label="Valor" type="number" value={body.valor} onChange={(e) => setBody({ ...body, valor: parseFloat(e.target.value || "0") })} required />
      <CheckLabel label="Recurrente" checked={body.recurrente} onChange={(v) => setBody({ ...body, recurrente: v })} />
      <Input label="Vigencia desde" type="date" value={body.vigencia_desde} onChange={(e) => setBody({ ...body, vigencia_desde: e.target.value })} required />
      <Input label="Vigencia hasta" type="date" value={body.vigencia_hasta} onChange={(e) => setBody({ ...body, vigencia_hasta: e.target.value })} />
      <Input label="Nota" value={body.nota} onChange={(e) => setBody({ ...body, nota: e.target.value })} />
      <div className="md:col-span-3 flex gap-3 pt-2">
        <Button type="submit">Crear</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
      </div>
    </form>
  );
}

// ============================================================================
// TAB: INCAPACIDADES
// ============================================================================

interface IncapacidadData {
  id: string;
  vinculacion_id: string;
  tipo: string;
  fecha_inicio: string;
  fecha_fin: string;
  ibc: number | string;
  origen_soporte: string | null;
  documento_url: string | null;
  documento_nombre: string | null;
}

function IncapacidadesTab({ vincId, setError }: { vincId: string; setError: (e: string | null) => void }) {
  const [items, setItems] = useState<IncapacidadData[]>([]);
  const [showForm, setShowForm] = useState(false);
  const load = async () => {
    try { setItems(await api<IncapacidadData[]>(`/api/v1/incapacidades?vinculacion_id=${vincId}`)); }
    catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };
  useEffect(() => { load(); }, [vincId]);

  return (
    <div>
      <div className="flex justify-end mb-5">
        <Button onClick={() => setShowForm((s) => !s)}><Plus size={16} /> Registrar incapacidad</Button>
      </div>

      {showForm && (
        <IncapacidadForm vincId={vincId} onCreated={() => { setShowForm(false); load(); }} onCancel={() => setShowForm(false)} setError={setError} />
      )}

      {items.length === 0 ? (
        <Card className="p-12 text-center text-ink-500">Sin incapacidades registradas para esta vinculación.</Card>
      ) : (
        <div className="space-y-4">
          {items.map((inc) => {
            const dias = Math.round((new Date(inc.fecha_fin).getTime() - new Date(inc.fecha_inicio).getTime()) / 86400000) + 1;
            return (
              <Card key={inc.id} className="p-6">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 bg-terracotta-600 text-cream-50 flex items-center justify-center"><HeartPulse size={16} /></div>
                    <div>
                      <Badge tone="info" className="mb-1">{inc.tipo.replace(/_/g, " ")}</Badge>
                      <div className="font-display text-lg text-ink-900">
                        {fmtDate(inc.fecha_inicio)} → {fmtDate(inc.fecha_fin)}
                      </div>
                      <div className="text-[11px] text-ink-400 font-mono mt-0.5">
                        {dias} días · IBC {fmtCOP(inc.ibc)}
                      </div>
                    </div>
                  </div>
                  {inc.origen_soporte && (
                    <div className="text-[11px] text-ink-500 text-right">
                      <div className="uppercase tracking-[0.14em] font-semibold">Soporte</div>
                      <div>{inc.origen_soporte}</div>
                    </div>
                  )}
                </div>

                {/* Documento adjunto */}
                {inc.documento_url && (
                  <div className="mt-3 rule-top pt-3">
                    <div className="flex items-center gap-3 mb-3">
                      <FileText size={16} className="text-ink-400" />
                      <div>
                        <div className="text-sm text-ink-900 font-medium">{inc.documento_nombre ?? "Documento adjunto"}</div>
                        <div className="text-[11px] text-ink-400 font-mono break-all">{inc.documento_url}</div>
                      </div>
                      <Badge tone="success" className="ml-auto flex-shrink-0">Adjunto</Badge>
                    </div>
                    <ValidarDocumentoBtn incapacidadId={inc.id} setError={setError} />
                  </div>
                )}
                {!inc.documento_url && (
                  <div className="mt-3 rule-top pt-3 flex items-center gap-2 text-[11px] text-ochre-500">
                    <span>⚠</span> Sin documento adjunto — se recomienda cargar el soporte de incapacidad
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---- Form de incapacidad con upload de documento ----

function IncapacidadForm({
  vincId,
  onCreated,
  onCancel,
  setError,
}: {
  vincId: string;
  onCreated: () => void;
  onCancel: () => void;
  setError: (e: string | null) => void;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = { current: null as HTMLInputElement | null };

  return (
    <Card className="mb-6 p-7">
      <SectionTitle>Registrar incapacidad</SectionTitle>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          setUploading(true);
          setError(null);
          try {
            // 1. Crear la incapacidad (sin documento por ahora)
            const inc = await api<{ id: string }>("/api/v1/incapacidades", {
              method: "POST",
              json: {
                vinculacion_id: vincId,
                tipo: fd.get("tipo"),
                fecha_inicio: fd.get("fecha_inicio"),
                fecha_fin: fd.get("fecha_fin"),
                ibc: parseFloat(fd.get("ibc") as string),
                origen_soporte: fd.get("origen_soporte") || null,
              },
            });

            // 2. Si hay archivo, subirlo
            if (file) {
              const uploadFd = new FormData();
              uploadFd.append("file", file);
              try {
                await api(`/api/v1/incapacidades/${inc.id}/upload`, { method: "POST", body: uploadFd });
              } catch (uploadErr) {
                const msg = uploadErr instanceof ApiError ? uploadErr.message : "error desconocido";
                setError(`Incapacidad creada pero error subiendo archivo: ${msg}`);
              }
            }
            onCreated();
          } catch (err) {
            setError(err instanceof ApiError ? err.message : "Error creando incapacidad");
          } finally {
            setUploading(false);
          }
        }}
        className="grid grid-cols-1 md:grid-cols-3 gap-5"
      >
        <Select
          label="Tipo"
          name="tipo"
          options={[
            { value: "ENFERMEDAD_GENERAL", label: "Enfermedad general" },
            { value: "ACCIDENTE_TRABAJO", label: "Accidente de trabajo" },
            { value: "ENFERMEDAD_LABORAL", label: "Enfermedad laboral" },
            { value: "LICENCIA_MATERNIDAD", label: "Licencia maternidad" },
            { value: "LICENCIA_PATERNIDAD", label: "Licencia paternidad" },
          ]}
        />
        <Input label="Fecha inicio" name="fecha_inicio" type="date" required />
        <Input label="Fecha fin" name="fecha_fin" type="date" required />
        <Input label="IBC" name="ibc" type="number" required />
        <Input label="Origen / número soporte" name="origen_soporte" placeholder="Ej: Incap. EPS-001234" />
        <div />

        {/* Upload de documento */}
        <div className="md:col-span-3">
          <span className="block text-[11px] uppercase tracking-[0.14em] text-ink-500 mb-1.5 font-medium">
            Documento soporte (PDF, imagen)
          </span>
          <div
            className={`border-2 border-dashed p-6 text-center transition-colors cursor-pointer hover:border-ink-900 ${
              file ? "border-jade-500 bg-jade-400/5" : "border-cream-300 bg-cream-50"
            }`}
            onClick={() => fileRef.current?.click()}
          >
            <input
              ref={(el) => { fileRef.current = el; }}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png,.tiff"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            {file ? (
              <div>
                <div className="text-sm text-ink-900 font-medium">{file.name}</div>
                <div className="text-[11px] text-ink-400 font-mono mt-1">
                  {(file.size / 1024).toFixed(0)} KB · {file.type || "documento"}
                </div>
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); setFile(null); }}
                  className="text-xs text-terracotta-600 underline mt-2"
                >
                  Quitar archivo
                </button>
              </div>
            ) : (
              <div>
                <FileText size={24} className="text-ink-400 mx-auto mb-2" />
                <div className="text-sm text-ink-500">
                  Click para seleccionar archivo o arrastrá aquí
                </div>
                <div className="text-[10px] text-ink-400 mt-1">
                  PDF, JPG, PNG, TIFF — máx. 20 MB
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="md:col-span-3 text-[11px] text-ink-400 italic">
          El documento se guardará en el servidor y el sistema podrá validar automáticamente los datos ingresados contra el contenido del documento.
        </div>
        <div className="md:col-span-3 flex gap-3 pt-2">
          <Button type="submit" loading={uploading}>
            {file ? "Registrar y subir documento" : "Registrar"}
          </Button>
          <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
        </div>
      </form>
    </Card>
  );
}

// ---- Validación de documento ----

interface CampoValidado {
  campo: string;
  valor_ingresado: string;
  valor_documento: string | null;
  coincide: boolean | null;
  observacion: string;
}

interface ResultadoValidacion {
  archivo: string;
  texto_extraido_chars: number;
  pct_coincidencia: number;
  campos: CampoValidado[];
  errores_extraccion: string[];
}

function ValidarDocumentoBtn({ incapacidadId, setError }: { incapacidadId: string; setError: (e: string | null) => void }) {
  const [resultado, setResultado] = useState<ResultadoValidacion | null>(null);
  const [loading, setLoading] = useState(false);

  const validar = async () => {
    setLoading(true);
    setError(null);
    try {
      const r = await api<ResultadoValidacion>(`/api/v1/incapacidades/${incapacidadId}/validar-documento`, { method: "POST" });
      setResultado(r);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Error validando documento");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      {!resultado && (
        <Button size="sm" variant="secondary" loading={loading} onClick={validar}>
          Validar datos contra documento
        </Button>
      )}

      {resultado && (
        <Card className="mt-3 p-5 bg-cream-100 border-cream-200">
          <div className="flex items-center justify-between mb-4">
            <div>
              <div className="text-[11px] uppercase tracking-[0.14em] text-ink-500 font-semibold">
                Resultado de validación
              </div>
              <div className="text-xs text-ink-400 font-mono mt-0.5">
                {resultado.texto_extraido_chars.toLocaleString()} chars extraídos de {resultado.archivo}
              </div>
            </div>
            <div className={`font-display text-3xl num ${resultado.pct_coincidencia >= 75 ? "text-jade-500" : resultado.pct_coincidencia >= 50 ? "text-ochre-500" : "text-terracotta-600"}`}>
              {resultado.pct_coincidencia}%
            </div>
          </div>

          {resultado.errores_extraccion.length > 0 && (
            <div className="mb-4 px-3 py-2 bg-terracotta-50 border border-terracotta-600/30 text-xs text-terracotta-700">
              {resultado.errores_extraccion.map((e, i) => <div key={i}>{e}</div>)}
            </div>
          )}

          <div className="space-y-1.5">
            {resultado.campos.map((c, i) => (
              <div key={i} className="flex items-center gap-3 p-2.5 bg-cream-50 border border-cream-300">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                  c.coincide === true ? "bg-jade-500 text-cream-50" :
                  c.coincide === false ? "bg-terracotta-600 text-cream-50" :
                  "bg-cream-300 text-ink-500"
                }`}>
                  {c.coincide === true ? "✓" : c.coincide === false ? "✗" : "?"}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] uppercase tracking-[0.12em] text-ink-500 font-semibold">{c.campo}</div>
                  <div className="text-xs text-ink-900 font-mono">
                    Ingresado: {c.valor_ingresado}
                    {c.valor_documento && <span className="text-ink-400"> · Doc: {c.valor_documento}</span>}
                  </div>
                  {c.observacion && <div className="text-[10px] text-ink-400 italic">{c.observacion}</div>}
                </div>
                <Badge
                  tone={c.coincide === true ? "success" : c.coincide === false ? "danger" : "neutral"}
                  className="flex-shrink-0"
                >
                  {c.coincide === true ? "Coincide" : c.coincide === false ? "Discrepancia" : "No extraído"}
                </Badge>
              </div>
            ))}
          </div>

          <div className="mt-3 flex justify-end">
            <Button size="sm" variant="ghost" onClick={() => setResultado(null)}>Cerrar</Button>
          </div>
        </Card>
      )}
    </div>
  );
}

// ============================================================================
// TAB: EMBARGOS
// ============================================================================

interface EmbargoData {
  id: string;
  vinculacion_id: string;
  categoria: string;
  estado: string;
  monto_total: number;
  monto_pagado: number;
  cuota_mensual_fija: number | null;
  cuenta_judicial: string;
  numero_proceso: string;
  despacho: string;
  fecha_auto: string;
  oficio_digital_hash: string;
}

const EMBARGO_ESTADO_TONE: Record<string, "neutral" | "info" | "warn" | "success" | "danger"> = {
  REGISTRADO: "neutral", ACTIVO: "info", SUSPENDIDO: "warn", TERMINADO: "success", CUMPLIDO: "success",
};

function EmbargosTab({ vincId, setError }: { vincId: string; setError: (e: string | null) => void }) {
  const [items, setItems] = useState<EmbargoData[]>([]);
  const [showForm, setShowForm] = useState(false);
  const load = async () => { try { setItems(await api<EmbargoData[]>(`/api/v1/embargos?vinculacion_id=${vincId}`)); } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); } };
  useEffect(() => { load(); }, [vincId]);

  const cambiarEstado = async (id: string, estado: string) => {
    try { await api(`/api/v1/embargos/${id}/estado`, { method: "PATCH", json: { estado } }); load(); } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };

  return (
    <div>
      <div className="flex justify-end mb-5">
        <Button onClick={() => setShowForm((s) => !s)}><Plus size={16} /> Registrar embargo</Button>
      </div>

      {showForm && (
        <Card className="mb-6 p-7">
          <SectionTitle>Registrar embargo judicial</SectionTitle>
          <form onSubmit={async (e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); try {
            await api("/api/v1/embargos", { method: "POST", json: {
              vinculacion_id: vincId,
              categoria: fd.get("categoria"),
              monto_total: parseFloat(fd.get("monto_total") as string),
              cuota_mensual_fija: fd.get("cuota_fija") ? parseFloat(fd.get("cuota_fija") as string) : null,
              cuenta_judicial: fd.get("cuenta_judicial"),
              numero_proceso: fd.get("numero_proceso"),
              despacho: fd.get("despacho"),
              fecha_auto: fd.get("fecha_auto"),
              oficio_digital_hash: fd.get("hash"),
            }}); setShowForm(false); load();
          } catch (err) { setError(err instanceof ApiError ? err.message : "Ocurrió un error inesperado. Intenta de nuevo."); }}} className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Select label="Categoría" name="categoria" options={[{ value: "ALIMENTOS_MENORES", label: "Alimentos menores" }, { value: "ALIMENTOS_OTROS", label: "Alimentos otros" }, { value: "COOPERATIVAS", label: "Cooperativas" }, { value: "ORDINARIO", label: "Ordinario" }]} />
            <Input label="Monto total" name="monto_total" type="number" required />
            <Input label="Cuota fija (opc)" name="cuota_fija" type="number" />
            <Input label="Cuenta judicial" name="cuenta_judicial" required />
            <Input label="Número proceso" name="numero_proceso" required />
            <div className="md:col-span-2"><Input label="Despacho" name="despacho" required /></div>
            <Input label="Fecha auto" name="fecha_auto" type="date" required />
            <div className="md:col-span-3"><Input label="Hash SHA-256 oficio" name="hash" required className="font-mono text-xs" /></div>
            <div className="md:col-span-3 flex gap-3 pt-2">
              <Button type="submit">Registrar</Button>
              <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancelar</Button>
            </div>
          </form>
        </Card>
      )}

      {items.length === 0 ? (
        <Card className="p-12 text-center text-ink-500">Sin embargos para esta vinculación.</Card>
      ) : (
        <div className="space-y-4">
          {items.map((e) => (
            <Card key={e.id} className="p-6">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-terracotta-600 text-cream-50 flex items-center justify-center"><Gavel size={16} /></div>
                  <div>
                    <Badge tone={EMBARGO_ESTADO_TONE[e.estado] ?? "neutral"} className="mb-1">{e.estado}</Badge>
                    <div className="font-display text-lg text-ink-900">{e.categoria.replace(/_/g, " ")}</div>
                    <div className="text-[11px] text-ink-400 font-mono">Proceso {e.numero_proceso}</div>
                    <div className="text-xs text-ink-500">{e.despacho} · Auto {fmtDate(e.fecha_auto)}</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-display text-xl text-ink-900 num">{fmtCOP(e.monto_total)}</div>
                  <div className="text-[11px] text-ink-500">Pagado {fmtCOP(e.monto_pagado)}</div>
                  {e.cuota_mensual_fija != null && <div className="text-[11px] text-ink-400 font-mono">Cuota {fmtCOP(e.cuota_mensual_fija)}</div>}
                </div>
              </div>
              <div className="flex gap-2 mt-2">
                {e.estado === "REGISTRADO" && <Button size="sm" variant="secondary" onClick={() => cambiarEstado(e.id, "ACTIVO")}>Activar</Button>}
                {e.estado === "ACTIVO" && <Button size="sm" variant="secondary" onClick={() => cambiarEstado(e.id, "SUSPENDIDO")}>Suspender</Button>}
                {e.estado === "ACTIVO" && <Button size="sm" onClick={() => cambiarEstado(e.id, "CUMPLIDO")}>Cumplido</Button>}
                {e.estado === "SUSPENDIDO" && <Button size="sm" variant="secondary" onClick={() => cambiarEstado(e.id, "ACTIVO")}>Reactivar</Button>}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// TAB: LIBRANZAS
// ============================================================================

interface LibranzaData {
  id: string;
  vinculacion_id: string;
  numero_operadora: string;
  operadora_nombre: string;
  tipo_cuota: string;
  valor_cuota: number;
  cuotas_totales: number;
  cuotas_pagadas: number;
  fecha_primera_cuota: string;
  periodicidad: string;
  cuenta_bancaria: string;
  autorizacion_hash: string;
  estado: string;
  fecha_registro: string;
}

function LibranzasTab({ vincId, setError }: { vincId: string; setError: (e: string | null) => void }) {
  const [items, setItems] = useState<LibranzaData[]>([]);
  const [showForm, setShowForm] = useState(false);
  const load = async () => { try { setItems(await api<LibranzaData[]>(`/api/v1/libranzas?vinculacion_id=${vincId}`)); } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); } };
  useEffect(() => { load(); }, [vincId]);

  const cambiarEstado = async (id: string, estado: string) => {
    try { await api(`/api/v1/libranzas/${id}/estado`, { method: "PATCH", json: { estado } }); load(); } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };

  return (
    <div>
      <div className="flex justify-end mb-5">
        <Button onClick={() => setShowForm((s) => !s)}><Plus size={16} /> Registrar libranza</Button>
      </div>

      {showForm && (
        <Card className="mb-6 p-7">
          <SectionTitle>Registrar libranza (Ley 1527/2012)</SectionTitle>
          <form onSubmit={async (e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); try {
            await api("/api/v1/libranzas", { method: "POST", json: {
              vinculacion_id: vincId,
              numero_operadora: fd.get("numero_operadora"),
              operadora_nombre: fd.get("operadora_nombre"),
              tipo_cuota: fd.get("tipo_cuota"),
              valor_cuota: parseFloat(fd.get("valor_cuota") as string),
              cuotas_totales: parseInt(fd.get("cuotas_totales") as string),
              fecha_primera_cuota: fd.get("fecha_primera_cuota"),
              cuenta_bancaria: fd.get("cuenta_bancaria"),
              autorizacion_hash: fd.get("hash"),
              fecha_registro: new Date().toISOString().slice(0, 10),
            }}); setShowForm(false); load();
          } catch (err) { setError(err instanceof ApiError ? err.message : "Ocurrió un error inesperado. Intenta de nuevo."); }}} className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Input label="Operadora (nro.)" name="numero_operadora" required />
            <div className="md:col-span-2"><Input label="Nombre operadora" name="operadora_nombre" required /></div>
            <Select label="Tipo cuota" name="tipo_cuota" options={[{ value: "FIJA", label: "Fija" }, { value: "VARIABLE", label: "Variable" }]} />
            <Input label="Valor cuota" name="valor_cuota" type="number" required />
            <Input label="Cuotas totales" name="cuotas_totales" type="number" required />
            <Input label="Fecha primera cuota" name="fecha_primera_cuota" type="date" required />
            <Input label="Cuenta bancaria destino" name="cuenta_bancaria" required />
            <div className="md:col-span-3"><Input label="Hash SHA-256 autorización" name="hash" required className="font-mono text-xs" /></div>
            <div className="md:col-span-3 flex gap-3 pt-2">
              <Button type="submit">Registrar</Button>
              <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>Cancelar</Button>
            </div>
          </form>
        </Card>
      )}

      {items.length === 0 ? (
        <Card className="p-12 text-center text-ink-500">Sin libranzas para esta vinculación.</Card>
      ) : (
        <div className="space-y-4">
          {items.map((l) => {
            const progreso = l.cuotas_totales > 0 ? Math.round((l.cuotas_pagadas / l.cuotas_totales) * 100) : 0;
            return (
              <Card key={l.id} className="p-6">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 bg-ink-900 text-cream-50 flex items-center justify-center"><CreditCard size={16} /></div>
                    <div>
                      <Badge tone={l.estado === "ACTIVA" ? "info" : l.estado === "TERMINADA" ? "success" : "warn"} className="mb-1">{l.estado}</Badge>
                      <div className="font-display text-lg text-ink-900">{l.operadora_nombre}</div>
                      <div className="text-[11px] text-ink-400 font-mono">Nro. {l.numero_operadora}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-display text-xl text-ink-900 num">{fmtCOP(l.valor_cuota)}</div>
                    <div className="text-[11px] text-ink-500">{l.tipo_cuota} · {l.periodicidad}</div>
                  </div>
                </div>
                <div className="mt-3">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[10px] text-ink-500 font-mono">{l.cuotas_pagadas} / {l.cuotas_totales} cuotas</span>
                    <span className="text-[10px] text-ink-500 font-mono">{progreso}%</span>
                  </div>
                  <div className="h-2 bg-cream-200 overflow-hidden">
                    <div className="h-full bg-jade-500 transition-all" style={{ width: `${progreso}%` }} />
                  </div>
                  <div className="text-[11px] text-ink-400 mt-2 font-mono">
                    Desde {fmtDate(l.fecha_primera_cuota)} · Total {fmtCOP(l.valor_cuota * l.cuotas_totales)}
                  </div>
                </div>
                <div className="flex gap-2 mt-3">
                  {l.estado === "ACTIVA" && <Button size="sm" variant="secondary" onClick={() => cambiarEstado(l.id, "SUSPENDIDA")}>Suspender</Button>}
                  {l.estado === "ACTIVA" && <Button size="sm" onClick={() => cambiarEstado(l.id, "TERMINADA")}>Terminada</Button>}
                  {l.estado === "SUSPENDIDA" && <Button size="sm" variant="secondary" onClick={() => cambiarEstado(l.id, "ACTIVA")}>Reactivar</Button>}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// TAB: DOCUMENTOS
// ============================================================================

function DocumentosTab({ vincId, setError }: { vincId: string; setError: (e: string | null) => void }) {
  const [items, setItems] = useState<Documento[]>([]);
  const [showForm, setShowForm] = useState(false);

  const load = async () => {
    try {
      setItems(await api<Documento[]>(`/api/v1/maestros/vinculaciones/${vincId}/documentos`));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Error cargando documentos");
    }
  };
  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [vincId]);

  const eliminar = async (id: string) => {
    await api(`/api/v1/maestros/vinculaciones/${vincId}/documentos/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div>
      <div className="flex justify-end mb-5">
        <Button onClick={() => setShowForm((s) => !s)}><Plus size={16} /> Nuevo documento</Button>
      </div>

      {showForm && (
        <Card className="mb-6 p-7">
          <SectionTitle>Nuevo documento</SectionTitle>
          <DocForm vincId={vincId} onCancel={() => setShowForm(false)} onCreated={() => { setShowForm(false); load(); }} setError={setError} />
        </Card>
      )}

      {items.length === 0 ? (
        <Card className="p-12 text-center text-ink-500">
          Sin documentos. Sube referencias a contratos, hojas de vida, soportes de afiliación, etc.
        </Card>
      ) : (
        <div className="space-y-3">
          {items.map((d) => (
            <Card key={d.id} className="p-5 flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-11 h-11 bg-ink-900 text-cream-50 flex items-center justify-center"><FileText size={18} /></div>
                <div>
                  <div className="text-sm font-semibold text-ink-900">{d.nombre}</div>
                  <div className="text-[11px] text-ink-400 mt-0.5">
                    <Badge tone="info" className="mr-2">{d.tipo}</Badge>
                    <span className="font-mono">{d.url}</span>
                  </div>
                </div>
              </div>
              <button onClick={() => eliminar(d.id)} className="text-ink-400 hover:text-terracotta-600"><Trash2 size={16} /></button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function DocForm({
  vincId,
  onCreated,
  onCancel,
  setError,
}: {
  vincId: string;
  onCreated: () => void;
  onCancel: () => void;
  setError: (e: string | null) => void;
}) {
  const [body, setBody] = useState({ tipo: "CONTRATO", nombre: "", url: "", hash_sha256: "" });
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api(`/api/v1/maestros/vinculaciones/${vincId}/documentos`, {
            method: "POST",
            json: { ...body, hash_sha256: body.hash_sha256 || null },
          });
          onCreated();
        } catch (err) {
          setError(err instanceof ApiError ? err.message : "Error creando");
        }
      }}
      className="grid grid-cols-1 md:grid-cols-3 gap-5"
    >
      <Select
        label="Tipo"
        value={body.tipo}
        onChange={(e) => setBody({ ...body, tipo: e.target.value })}
        options={[
          { value: "CONTRATO", label: "Contrato laboral" },
          { value: "HOJA_VIDA", label: "Hoja de vida" },
          { value: "CC", label: "Documento de identidad" },
          { value: "AFILIACION_EPS", label: "Afiliación EPS" },
          { value: "AFILIACION_AFP", label: "Afiliación AFP" },
          { value: "AFILIACION_ARL", label: "Afiliación ARL" },
          { value: "AFILIACION_CCF", label: "Afiliación CCF" },
          { value: "CERTIFICADO_BANCO", label: "Certificación bancaria" },
          { value: "OTRO", label: "Otro" },
        ]}
      />
      <div className="md:col-span-2">
        <Input label="Nombre" value={body.nombre} onChange={(e) => setBody({ ...body, nombre: e.target.value })} required />
      </div>
      <div className="md:col-span-3">
        <Input label="URL (s3://, https://)" value={body.url} onChange={(e) => setBody({ ...body, url: e.target.value })} required className="font-mono text-xs" />
      </div>
      <div className="md:col-span-3 flex gap-3 pt-2">
        <Button type="submit">Crear</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
      </div>
    </form>
  );
}

// ============================================================================
// VinculacionForm — extendido
// ============================================================================

function VinculacionForm({
  personaId,
  cargos,
  entidades,
  sindicatos,
  tiposNomina,
  jefes,
  personas,
  centrosCosto,
  sedes,
  editing,
  onCreated,
  onCancel,
  setError,
}: {
  personaId: string;
  cargos: Cargo[];
  entidades: Entidad[];
  sindicatos: Sindicato[];
  tiposNomina: TipoNomina[];
  jefes: Vinculacion[];
  personas: Persona[];
  centrosCosto: CentroCosto[];
  sedes: Sede[];
  editing?: Vinculacion;
  onCreated: () => void;
  onCancel: () => void;
  setError: (e: string | null) => void;
}) {
  const isEdit = !!editing;
  const eps = entidades.filter((e) => e.tipo === "EPS");
  const afps = entidades.filter((e) => e.tipo === "AFP");
  const arls = entidades.filter((e) => e.tipo === "ARL");
  const ccfs = entidades.filter((e) => e.tipo === "CCF");
  const cesantias = entidades.filter((e) => e.tipo === "FONDO_CESANTIAS");

  const [regimen, setRegimen] = useState<"RAIS" | "RPM">(editing?.regimen_pensional ?? "RAIS");
  const afpsFiltradas = afps.filter((a) => !a.regimen || a.regimen === regimen);

  const [body, setBody] = useState({
    persona_id: personaId,
    cargo_id: editing?.cargo_id ?? cargos[0]?.id ?? "",
    tipo_nomina_id: editing?.tipo_nomina_id ?? tiposNomina[0]?.id ?? "",
    fecha_ingreso: editing?.fecha_ingreso ?? new Date().toISOString().slice(0, 10),
    afp_codigo: editing?.afp_codigo ?? "",
    eps_codigo: editing?.eps_codigo ?? "",
    cuenta_bancaria: editing?.cuenta_bancaria ?? "",
    banco_codigo: editing?.banco_codigo ?? "BCOL",
    tipo_contrato: editing?.tipo_contrato ?? "INDEFINIDO",
    fecha_fin_contrato: editing?.fecha_fin_contrato ?? "",
    salario_integral: editing?.salario_integral ?? false,
    salario_base: editing?.salario_base != null ? String(editing.salario_base) : "",
    arl_codigo: editing?.arl_codigo ?? "",
    ccf_codigo: editing?.ccf_codigo ?? "",
    fondo_cesantias_codigo: editing?.fondo_cesantias_codigo ?? "",
    tipo_jornada: editing?.tipo_jornada ?? "TIEMPO_COMPLETO",
    horas_semanales: editing?.horas_semanales ?? 44,
    centro_costo: editing?.centro_costo ?? "",
    sede: editing?.sede ?? "",
    auxilio_transporte_aplica: editing?.auxilio_transporte_aplica ?? true,
    sindicato_id: editing?.sindicato_id ?? "",
    jefe_vinculacion_id: editing?.jefe_vinculacion_id ?? "",
    fecha_antiguedad_reconocida: editing?.fecha_antiguedad_reconocida ?? "",
  });

  useEffect(() => {
    if (isEdit) return; // en modo edición no auto-popular
    if (afpsFiltradas.length > 0 && !afpsFiltradas.find((a) => a.codigo === body.afp_codigo))
      setBody((b) => ({ ...b, afp_codigo: afpsFiltradas[0].codigo }));
    if (eps.length && !body.eps_codigo) setBody((b) => ({ ...b, eps_codigo: eps[0].codigo }));
    if (arls.length && !body.arl_codigo) setBody((b) => ({ ...b, arl_codigo: arls[0].codigo }));
    if (ccfs.length && !body.ccf_codigo) setBody((b) => ({ ...b, ccf_codigo: ccfs[0].codigo }));
    if (cesantias.length && !body.fondo_cesantias_codigo) setBody((b) => ({ ...b, fondo_cesantias_codigo: cesantias[0].codigo }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [regimen, eps.length, arls.length, ccfs.length, cesantias.length]);

  if (cargos.length === 0)
    return (
      <Card className="p-6 mb-6 bg-ochre-400/10 border-ochre-400">
        <div className="text-sm text-ochre-500">⚠ Necesitas cargos en el catálogo. <Link href="/cargos" className="underline">Ir a cargos →</Link></div>
      </Card>
    );
  if (eps.length === 0 || afps.length === 0)
    return (
      <Card className="p-6 mb-6 bg-ochre-400/10 border-ochre-400">
        <div className="text-sm text-ochre-500">⚠ Faltan EPS y AFP. <Link href="/entidades-ss" className="underline">Ir a entidades →</Link></div>
      </Card>
    );

  return (
    <Card className="mb-6 p-7">
      <SectionTitle>{isEdit ? "Editar vinculación" : "Nueva vinculación"}</SectionTitle>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setError(null);
          try {
            const payload: Record<string, unknown> = {
              ...body,
              regimen_pensional: regimen,
              fecha_fin_contrato: body.fecha_fin_contrato || null,
              salario_base: body.salario_base ? parseFloat(body.salario_base) : null,
              centro_costo: body.centro_costo || null,
              sede: body.sede || null,
              arl_codigo: body.arl_codigo || null,
              ccf_codigo: body.ccf_codigo || null,
              fondo_cesantias_codigo: body.fondo_cesantias_codigo || null,
              sindicato_id: body.sindicato_id || null,
              jefe_vinculacion_id: body.jefe_vinculacion_id || null,
              fecha_antiguedad_reconocida: body.fecha_antiguedad_reconocida || null,
            };
            if (isEdit) {
              await api(`/api/v1/maestros/vinculaciones/${editing!.id}`, { method: "PATCH", json: payload });
            } else {
              await api("/api/v1/maestros/vinculaciones", { method: "POST", json: payload });
            }
            onCreated();
          } catch (err) {
            setError(err instanceof ApiError ? err.message : "Error guardando vinculación");
          }
        }}
        className="space-y-6"
      >
        <div>
          <SubHead>Contrato</SubHead>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Select label="Cargo" value={body.cargo_id} onChange={(e) => setBody({ ...body, cargo_id: e.target.value })} options={cargos.map((c) => ({ value: c.id, label: `${c.codigo} — ${c.denominacion}` }))} />
            <Select label="Tipo contrato" value={body.tipo_contrato} onChange={(e) => setBody({ ...body, tipo_contrato: e.target.value })} options={[
              { value: "INDEFINIDO", label: "Indefinido" },
              { value: "FIJO", label: "Fijo" },
              { value: "OBRA", label: "Obra o labor" },
              { value: "APRENDIZAJE", label: "Aprendizaje" },
              { value: "PRESTACION_SERVICIOS", label: "Prestación servicios" },
              { value: "PROVISIONAL", label: "Provisional" },
            ]} />
            <Input label="Fecha ingreso" type="date" value={body.fecha_ingreso} onChange={(e) => setBody({ ...body, fecha_ingreso: e.target.value })} required />
            {body.tipo_contrato === "FIJO" && (
              <Input label="Fin de contrato" type="date" value={body.fecha_fin_contrato} onChange={(e) => setBody({ ...body, fecha_fin_contrato: e.target.value })} />
            )}
            <Input label="Salario base (override)" type="number" value={body.salario_base} onChange={(e) => setBody({ ...body, salario_base: e.target.value })} placeholder="opcional, vacío = del cargo" />
            <CheckLabel label="Salario integral" checked={body.salario_integral} onChange={(v) => setBody({ ...body, salario_integral: v })} />
          </div>
        </div>

        <div>
          <SubHead>Jornada</SubHead>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Select label="Tipo jornada" value={body.tipo_jornada} onChange={(e) => setBody({ ...body, tipo_jornada: e.target.value })} options={[
              { value: "TIEMPO_COMPLETO", label: "Tiempo completo" },
              { value: "MEDIO_TIEMPO", label: "Medio tiempo" },
              { value: "POR_HORAS", label: "Por horas" },
              { value: "TURNOS", label: "Turnos" },
            ]} />
            <Input label="Horas semanales" type="number" value={body.horas_semanales} onChange={(e) => setBody({ ...body, horas_semanales: parseInt(e.target.value || "44") })} />
            <CheckLabel label="Aplica auxilio de transporte" checked={body.auxilio_transporte_aplica} onChange={(v) => setBody({ ...body, auxilio_transporte_aplica: v })} />
          </div>
        </div>

        <div>
          <SubHead>Seguridad social</SubHead>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Select label="Régimen pensional" value={regimen} onChange={(e) => setRegimen(e.target.value as "RAIS" | "RPM")} options={[{ value: "RAIS", label: "RAIS" }, { value: "RPM", label: "RPM (Colpensiones)" }]} />
            <Select label="AFP" value={body.afp_codigo} onChange={(e) => setBody({ ...body, afp_codigo: e.target.value })} options={afpsFiltradas.map((a) => ({ value: a.codigo, label: a.nombre }))} />
            <Select label="EPS" value={body.eps_codigo} onChange={(e) => setBody({ ...body, eps_codigo: e.target.value })} options={eps.map((e) => ({ value: e.codigo, label: e.nombre }))} />
            <Select label="Fondo cesantías" value={body.fondo_cesantias_codigo} onChange={(e) => setBody({ ...body, fondo_cesantias_codigo: e.target.value })} options={[{ value: "", label: "—" }, ...cesantias.map((e) => ({ value: e.codigo, label: e.nombre }))]} />
            <Select label="ARL" value={body.arl_codigo} onChange={(e) => setBody({ ...body, arl_codigo: e.target.value })} options={[{ value: "", label: "—" }, ...arls.map((e) => ({ value: e.codigo, label: e.nombre }))]} />
            <Select label="Caja compensación" value={body.ccf_codigo} onChange={(e) => setBody({ ...body, ccf_codigo: e.target.value })} options={[{ value: "", label: "—" }, ...ccfs.map((e) => ({ value: e.codigo, label: e.nombre }))]} />
          </div>
        </div>

        <div>
          <SubHead>Logística y pago</SubHead>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {centrosCosto.length > 0 ? (
              <Select
                label="Centro de costo"
                value={body.centro_costo}
                onChange={(e) => setBody({ ...body, centro_costo: e.target.value })}
                options={[
                  { value: "", label: "— Sin asignar —" },
                  ...centrosCosto.map((c) => ({ value: c.codigo, label: `${c.codigo} · ${c.nombre}` })),
                  ...(body.centro_costo && !centrosCosto.some((c) => c.codigo === body.centro_costo)
                    ? [{ value: body.centro_costo, label: `${body.centro_costo} (no está en el catálogo)` }]
                    : []),
                ]}
              />
            ) : (
              <Input label="Centro de costo" value={body.centro_costo} onChange={(e) => setBody({ ...body, centro_costo: e.target.value })} className="font-mono" hint="Sin catálogo disponible en /centros-costo — texto libre" />
            )}
            {sedes.length > 0 ? (
              <Select
                label="Sede"
                value={body.sede}
                onChange={(e) => setBody({ ...body, sede: e.target.value })}
                options={[
                  { value: "", label: "— Sin asignar —" },
                  ...sedes.map((s) => ({ value: s.nombre, label: s.ciudad ? `${s.nombre} (${s.ciudad})` : s.nombre })),
                  ...(body.sede && !sedes.some((s) => s.nombre === body.sede)
                    ? [{ value: body.sede, label: `${body.sede} (no está en el catálogo)` }]
                    : []),
                ]}
              />
            ) : (
              <Input label="Sede" value={body.sede} onChange={(e) => setBody({ ...body, sede: e.target.value })} hint="Sin catálogo disponible en /sedes — texto libre" />
            )}
            <Input label="Antigüedad reconocida" type="date" value={body.fecha_antiguedad_reconocida} onChange={(e) => setBody({ ...body, fecha_antiguedad_reconocida: e.target.value })} />
            <Select
              label="Nómina a la que pertenece"
              value={body.tipo_nomina_id}
              onChange={(e) => setBody({ ...body, tipo_nomina_id: e.target.value })}
              options={tiposNomina.length > 0
                ? tiposNomina.map((t) => ({ value: t.id, label: `${t.nombre} (${t.periodicidad})` }))
                : [{ value: "", label: "— Sin tipos de nómina en el catálogo —" }]
              }
            />
            <Input label="Banco" value={body.banco_codigo} onChange={(e) => setBody({ ...body, banco_codigo: e.target.value })} required />
            <Input label="Cuenta bancaria" value={body.cuenta_bancaria} onChange={(e) => setBody({ ...body, cuenta_bancaria: e.target.value })} required />
          </div>
        </div>

        {/* Sindicato + jefe inmediato */}
        <div>
          <SubHead>Organización (opcional)</SubHead>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Select
              label="Sindicato afiliado"
              value={body.sindicato_id}
              onChange={(e) => setBody({ ...body, sindicato_id: e.target.value })}
              options={[
                { value: "", label: "— Sin afiliación —" },
                ...sindicatos.map((s) => ({
                  value: s.id,
                  label: `${s.codigo} · ${s.nombre}${s.convencion_vigente ? " (con convención)" : ""}`,
                })),
              ]}
            />
            <Select
              label="Jefe inmediato"
              value={body.jefe_vinculacion_id}
              onChange={(e) => setBody({ ...body, jefe_vinculacion_id: e.target.value })}
              options={[
                { value: "", label: "— Sin jefe asignado —" },
                ...jefes.map((j) => {
                  const p = personas.find((pp) => pp.id === j.persona_id);
                  const nombre = p ? `${p.nombres} ${p.apellidos}` : "(persona no encontrada)";
                  const cargo = cargos.find((c) => c.id === j.cargo_id)?.denominacion ?? "sin cargo";
                  return { value: j.id, label: `${nombre} · ${cargo} (${j.estado})` };
                }),
              ]}
            />
          </div>
          {sindicatos.length === 0 && (
            <div className="text-[11px] text-ink-400 italic mt-2">
              (Sin sindicatos en el catálogo. <Link href="/sindicatos" className="underline">Crear uno</Link>)
            </div>
          )}
        </div>

        <div className="flex gap-3 pt-2 rule-top">
          <div className="pt-5 flex gap-3">
            <Button type="submit">{isEdit ? "Guardar cambios" : "Crear vinculación"}</Button>
            <Button type="button" variant="ghost" onClick={onCancel}>Cancelar</Button>
          </div>
        </div>
      </form>
    </Card>
  );
}

// ============================================================================
// helpers
// ============================================================================

function SectionTitle({ children }: { children: ReactNode }) {
  return <div className="text-[11px] uppercase tracking-[0.18em] text-terracotta-600 font-semibold mb-4">{children}</div>;
}

function SubHead({ children }: { children: ReactNode }) {
  return <div className="text-[10px] uppercase tracking-[0.16em] text-ink-500 font-semibold mb-3">{children}</div>;
}

function Field({
  label,
  value,
  mono,
  small,
  editable,
  val,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  mono?: boolean;
  small?: boolean;
  editable?: boolean;
  val?: string;
  onChange?: (v: string) => void;
  type?: "text" | "date" | "email" | "number";
}) {
  return (
    <div className="flex items-start justify-between gap-3 py-3 rule-bottom">
      <span className="text-[11px] uppercase tracking-[0.14em] text-ink-500 font-semibold flex-shrink-0">{label}</span>
      {editable && onChange ? (
        <input
          type={type}
          value={val ?? ""}
          onChange={(e) => onChange(e.target.value)}
          className={`flex-1 max-w-[60%] bg-white border-2 border-terracotta-600/40 px-3 py-1.5 text-right text-ink-900 outline-none focus:border-terracotta-600 transition-colors ${mono ? "font-mono text-xs" : "text-sm"}`}
        />
      ) : (
        <span className={`text-ink-900 break-all text-right ${mono ? "font-mono" : ""} ${small ? "text-xs" : "text-sm"}`}>{value}</span>
      )}
    </div>
  );
}

function SelectField({
  label,
  value,
  editable,
  editValue,
  onChange,
  options,
  displayMap,
}: {
  label: string;
  value: string;
  editable?: boolean;
  editValue: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  displayMap?: Record<string, string>;
}) {
  const display = displayMap?.[value] ?? value;
  return (
    <div className="flex items-start justify-between gap-3 py-3 rule-bottom">
      <span className="text-[11px] uppercase tracking-[0.14em] text-ink-500 font-semibold flex-shrink-0">{label}</span>
      {editable ? (
        <select
          value={editValue}
          onChange={(e) => onChange(e.target.value)}
          className="flex-1 max-w-[60%] bg-white border-2 border-terracotta-600/40 px-3 py-1.5 text-right text-ink-900 outline-none focus:border-terracotta-600 text-sm appearance-none cursor-pointer transition-colors"
          style={{
            backgroundImage: "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'><path fill='%231A1410' d='M6 8L2 4h8z'/></svg>\")",
            backgroundRepeat: "no-repeat",
            backgroundPosition: "right 0.5rem center",
            paddingRight: "1.5rem",
          }}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </select>
      ) : (
        <span className="text-ink-900 text-sm text-right">{display}</span>
      )}
    </div>
  );
}

function MiniField({ label, value, mono, icon }: { label: string; value: string; mono?: boolean; icon?: ReactNode }) {
  return (
    <div className="bg-cream-50 p-3.5">
      <div className="text-[9px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-1 flex items-center gap-1">
        {icon}
        {label}
      </div>
      <div className={`text-ink-900 text-xs ${mono ? "font-mono" : ""}`}>{value}</div>
    </div>
  );
}

function CheckLabel({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 px-3 py-2.5 border border-cream-300 bg-cream-50 cursor-pointer hover:border-ink-900 transition-colors">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-4 w-4 accent-terracotta-600" />
      <span className="text-xs text-ink-700">{label}</span>
    </label>
  );
}

// ===== Pestaña Vacaciones =====

interface SaldoVac { vinculacion_id: string; dias_disponibles: number; }
interface SolicitudVac { id: string; vinculacion_id: string; fecha_inicio: string; fecha_fin: string; fecha_pago: string; dias_habiles: number; estado: string; }

function VacacionesTab({ vincId, setError }: { vincId: string; setError: (e: string | null) => void }) {
  const [saldo, setSaldo] = useState<SaldoVac | null>(null);
  const [solicitudes, setSolicitudes] = useState<SolicitudVac[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [s, sols] = await Promise.all([
          api<SaldoVac>(`/api/v1/vacaciones/saldos/${vincId}`),
          api<SolicitudVac[]>("/api/v1/vacaciones/solicitudes"),
        ]);
        setSaldo(s);
        setSolicitudes(sols.filter((x: SolicitudVac) => x.vinculacion_id === vincId));
      } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
      finally { setLoading(false); }
    })();
  }, [vincId]);

  if (loading) return <div className="h-32 skeleton" />;

  const disfrutados = solicitudes.filter(s => s.estado === "DISFRUTADA" || s.estado === "APROBADA");
  const totalDisfrutados = disfrutados.reduce((a, s) => a + s.dias_habiles, 0);

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-3 gap-px bg-cream-300 border border-cream-300">
        <div className="bg-cream-50 p-5">
          <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-1">Dias disponibles</div>
          <div className="font-display text-3xl text-jade-600 num">{saldo ? Number(saldo.dias_disponibles).toFixed(1) : "0"}</div>
        </div>
        <div className="bg-cream-50 p-5">
          <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-1">Dias disfrutados</div>
          <div className="font-display text-3xl text-ink-900 num">{totalDisfrutados}</div>
        </div>
        <div className="bg-cream-50 p-5">
          <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-1">Solicitudes</div>
          <div className="font-display text-3xl text-ink-900">{solicitudes.length}</div>
        </div>
      </div>

      {/* Historial de solicitudes */}
      {solicitudes.length === 0 ? (
        <Card className="p-8 text-center text-sm text-ink-400">Sin solicitudes de vacaciones registradas</Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="px-5 py-3 bg-cream-100 rule-bottom text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold">
            Periodos de vacaciones
          </div>
          <table className="w-full">
            <thead className="bg-cream-50">
              <tr className="text-left text-[10px] uppercase tracking-[0.14em] text-ink-500">
                <th className="px-5 py-2.5 font-semibold">Desde</th>
                <th className="px-5 py-2.5 font-semibold">Hasta</th>
                <th className="px-5 py-2.5 font-semibold">Fecha pago</th>
                <th className="px-5 py-2.5 font-semibold text-right">Dias</th>
                <th className="px-5 py-2.5 font-semibold text-center">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cream-200">
              {solicitudes.map(s => (
                <tr key={s.id} className={s.estado === "DISFRUTADA" ? "bg-jade-50/30" : ""}>
                  <td className="px-5 py-3 text-sm text-ink-900">{fmtDate(s.fecha_inicio)}</td>
                  <td className="px-5 py-3 text-sm text-ink-900">{fmtDate(s.fecha_fin)}</td>
                  <td className="px-5 py-3 text-sm text-ink-500">{fmtDate(s.fecha_pago)}</td>
                  <td className="px-5 py-3 text-right font-mono text-sm font-semibold text-ink-900">{s.dias_habiles}</td>
                  <td className="px-5 py-3 text-center">
                    <Badge tone={s.estado === "DISFRUTADA" ? "success" : s.estado === "APROBADA" ? "info" : s.estado === "SOLICITADA" ? "warn" : "neutral"}>
                      {s.estado}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-cream-100 rule-top">
                <td colSpan={3} className="px-5 py-3 text-sm text-ink-500">{solicitudes.length} periodos</td>
                <td className="px-5 py-3 text-right font-mono text-sm font-semibold text-ink-900">{totalDisfrutados} dias</td>
                <td />
              </tr>
            </tfoot>
          </table>
        </Card>
      )}
    </div>
  );
}

function RetirarButton({ onSubmit }: { onSubmit: (b: { fecha_retiro: string; motivo: string }) => void }) {
  const [open, setOpen] = useState(false);
  const [fecha, setFecha] = useState("");
  const [motivo, setMotivo] = useState("");

  if (!open) return <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>Retirar</Button>;
  return (
    <div className="flex items-end gap-2">
      <Input label="Fecha retiro" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} className="w-40 text-xs" />
      <Input label="Motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} className="w-48 text-xs" />
      <Button size="sm" onClick={() => { onSubmit({ fecha_retiro: fecha, motivo }); setOpen(false); }} disabled={!motivo}>Confirmar</Button>
      <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>✕</Button>
    </div>
  );
}
