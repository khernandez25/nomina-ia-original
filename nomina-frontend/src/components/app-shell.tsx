"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ReactNode, useState, useEffect } from "react";
import {
  LayoutDashboard,
  CalendarRange,
  Users,
  Briefcase,
  Palmtree,
  HeartPulse,
  FileSpreadsheet,
  Banknote,
  ScrollText,
  GraduationCap,
  Settings,
  ListTree,
  Users2,
  FunctionSquare,
  LogOut,
  Sun,
  Moon,
  CreditCard,
  Gavel,
  FileCheck,
  Send,
  Network,
  Bot,
  Sparkles,
  Upload,
  KeyRound,
  BarChart3,
  Scale,
  Wallet,
  ClipboardList,
  TrendingUp,
  FileText,
  Package,
  Building2,
  Ban,
  Shield,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { useTheme } from "@/lib/theme-context";
import { api } from "@/lib/api";

// Módulos sin backend real detrás — demos visuales, no llaman a ningún
// servicio productivo (auditoría §7). Se marcan para que no se confundan
// con los módulos productivos del mismo menú.
const DEMO_ROUTES = new Set(["/asistente", "/agentes", "/portal-operadoras"]);

const NAV: { href: string; label: string; icon: typeof LayoutDashboard; group: string }[] = [
  { href: "/", label: "Resumen", icon: LayoutDashboard, group: "Operación" },
  { href: "/periodos", label: "Períodos", icon: CalendarRange, group: "Operación" },
  { href: "/prenomina", label: "Liquidar pre-nómina", icon: BarChart3, group: "Operación" },
  { href: "/maestros", label: "Personas", icon: Users, group: "Operación" },
  { href: "/cargos", label: "Cargos", icon: Briefcase, group: "Operación" },
  { href: "/centros-costo", label: "Centros de costo", icon: Building2, group: "Operación" },
  { href: "/aumentos", label: "Aumentos / Retro", icon: TrendingUp, group: "Operación" },
  { href: "/novedades", label: "Novedades", icon: ListTree, group: "Operación" },

  { href: "/vacaciones", label: "Vacaciones", icon: Palmtree, group: "Novedades" },
  { href: "/vacaciones/libro", label: "Libro vacaciones", icon: Palmtree, group: "Novedades" },
  { href: "/incapacidades", label: "Incapacidades", icon: HeartPulse, group: "Novedades" },
  { href: "/incapacidades/tarifas", label: "Tarifas incapacidad", icon: HeartPulse, group: "Novedades" },
  { href: "/libranzas", label: "Libranzas", icon: CreditCard, group: "Novedades" },
  { href: "/libranzas/estado-cuenta", label: "Estado de cuenta", icon: CreditCard, group: "Novedades" },
  { href: "/suspensiones", label: "Suspensiones/Licencias", icon: Ban, group: "Novedades" },
  { href: "/embargos", label: "Embargos", icon: Gavel, group: "Novedades" },
  { href: "/embargos/estado-cuenta", label: "Edo. cuenta embargo", icon: Gavel, group: "Novedades" },
  { href: "/convenios", label: "Convenios", icon: Package, group: "Novedades" },

  { href: "/pila", label: "PILA", icon: FileSpreadsheet, group: "Aportes" },
  { href: "/conciliacion", label: "Conciliación", icon: Scale, group: "Aportes" },
  { href: "/convenciones", label: "Convenciones", icon: FileCheck, group: "Aportes" },
  { href: "/sustitucion", label: "Sustitución", icon: GraduationCap, group: "Aportes" },
  { href: "/mesada-dividida", label: "Mesada pensional", icon: Wallet, group: "Aportes" },

  { href: "/provisiones", label: "Provisiones", icon: ClipboardList, group: "Cierre" },
  { href: "/interfaz-contable", label: "Interfaz contable", icon: ScrollText, group: "Cierre" },
  { href: "/comprobantes", label: "Comprobantes nómina", icon: FileText, group: "Cierre" },
  { href: "/liquidacion-definitiva", label: "Liquidación definitiva", icon: Banknote, group: "Cierre" },
  { href: "/dispersion", label: "Dispersión bancaria", icon: Send, group: "Cierre" },
  { href: "/nomina-electronica", label: "Nomina electronica", icon: FileText, group: "Cierre" },
  { href: "/prima", label: "Prima semestral", icon: Banknote, group: "Cierre" },
  { href: "/cesantias", label: "Cesantias anuales", icon: Banknote, group: "Cierre" },
  { href: "/presupuestal", label: "CDP / RP", icon: ClipboardList, group: "Cierre" },
  { href: "/portal", label: "Portal empleado", icon: ScrollText, group: "Cierre" },

  { href: "/certificado-220", label: "Certificado F220", icon: FileCheck, group: "Tributario" },
  { href: "/deducciones", label: "Deducciones ET", icon: Scale, group: "Tributario" },

  { href: "/reportes", label: "Reportes", icon: BarChart3, group: "Analítica" },
  { href: "/migracion", label: "Migracion IA", icon: Upload, group: "Analítica" },
  { href: "/asistente", label: "Asistente IA", icon: Sparkles, group: "Analítica" },
  { href: "/agentes", label: "Multi-agente", icon: Bot, group: "Analítica" },
  { href: "/portal-operadoras", label: "Portal operadoras", icon: KeyRound, group: "Analítica" },

  { href: "/empresas", label: "Empresas", icon: Building2, group: "Configuración" },
  { href: "/usuarios", label: "Usuarios", icon: Users2, group: "Configuración" },
  { href: "/roles", label: "Roles y permisos", icon: Shield, group: "Configuración" },
  { href: "/parametros", label: "Parámetros", icon: Settings, group: "Configuración" },
  { href: "/entidades-ss", label: "Entidades SS", icon: Network, group: "Configuración" },
  { href: "/conceptos", label: "Conceptos DSL", icon: FunctionSquare, group: "Configuración" },
  { href: "/tipos-nomina", label: "Tipos de nómina", icon: ListTree, group: "Configuración" },
  { href: "/sindicatos", label: "Sindicatos", icon: Users2, group: "Configuración" },

  { href: "/hoja-vida", label: "Hoja de Vida", icon: FileText, group: "Gestión Humana" },
  { href: "/expediente", label: "Expediente Digital", icon: FileCheck, group: "Gestión Humana" },
  { href: "/situaciones-admin", label: "Situaciones Admin.", icon: ClipboardList, group: "Gestión Humana" },
  { href: "/seleccion", label: "Selección", icon: Users, group: "Gestión Humana" },
  { href: "/dotacion", label: "Dotación", icon: Package, group: "Gestión Humana" },
  { href: "/documentos", label: "Documentos", icon: FileText, group: "Gestión Humana" },
  { href: "/tramites", label: "Trámites EPS", icon: HeartPulse, group: "Gestión Humana" },

  { href: "/evaluacion-desempeno", label: "Evaluación", icon: BarChart3, group: "Evaluación" },
  { href: "/competencias", label: "Competencias", icon: GraduationCap, group: "Evaluación" },
  { href: "/manuales-funciones", label: "Manuales Funciones", icon: ScrollText, group: "Evaluación" },

  { href: "/organigrama", label: "Organigrama", icon: Network, group: "Estructura" },
  { href: "/grados-salariales", label: "Grados salariales", icon: TrendingUp, group: "Estructura" },
  { href: "/planta-cargos", label: "Planta de Cargos", icon: Briefcase, group: "Estructura" },
  { href: "/notificaciones", label: "Notificaciones", icon: Settings, group: "Estructura" },
  { href: "/reportes-th", label: "Reportes TH", icon: BarChart3, group: "Estructura" },

  { href: "/calendario-festivos", label: "Calendario festivos", icon: CalendarRange, group: "Configuración" },
  { href: "/sedes", label: "Sedes", icon: Building2, group: "Configuración" },
  { href: "/entidad", label: "Datos institucionales", icon: FileCheck, group: "Configuración" },
];

const GROUPS = ["Operación", "Novedades", "Aportes", "Cierre", "Tributario", "Estructura", "Analítica", "Configuración", "Gestión Humana"];

function isRouteAllowed(pathname: string, allowedHrefs: Set<string> | null): boolean {
  if (allowedHrefs === null) return true;
  return NAV.some((n) => {
    if (!allowedHrefs.has(n.href)) return false;
    return n.href === "/" ? pathname === "/" : pathname.startsWith(n.href);
  });
}

function NavMenu({
  pathname,
  allowedHrefs,
}: {
  pathname: string;
  /** null = sin restricción (acceso total); Set = solo estos hrefs visibles */
  allowedHrefs: Set<string> | null;
}) {
  const visibleNav = allowedHrefs === null ? NAV : NAV.filter((n) => allowedHrefs.has(n.href));

  // Determinar qué grupo tiene la ruta activa
  const activeGroup = GROUPS.find((g) =>
    visibleNav.filter((n) => n.group === g).some((n) =>
      n.href === "/" ? pathname === "/" : pathname.startsWith(n.href)
    )
  );

  // Inicializar: solo el grupo activo está abierto
  const [open, setOpen] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    GROUPS.forEach((g) => { initial[g] = g === activeGroup || g === "Operación"; });
    return initial;
  });

  const toggle = (group: string) => {
    setOpen((prev) => ({ ...prev, [group]: !prev[group] }));
  };

  return (
    <nav aria-label="Navegacion principal" className="flex-1 px-4 py-6 overflow-y-auto">
      {GROUPS.map((g) => {
        const items = visibleNav.filter((n) => n.group === g);
        if (items.length === 0) return null;
        const isOpen = open[g] ?? false;
        const hasActive = items.some((n) =>
          n.href === "/" ? pathname === "/" : pathname.startsWith(n.href)
        );

        return (
          <div key={g} className="mb-1">
            <button
              onClick={() => toggle(g)}
              className={`w-full flex items-center justify-between px-3 py-2 text-[10px] uppercase tracking-[0.18em] font-semibold transition-colors ${
                hasActive ? "text-terracotta-400" : "text-cream-300/50 hover:text-cream-300/80"
              }`}
            >
              <span>{g}</span>
              <svg
                className={`w-3 h-3 transition-transform ${isOpen ? "rotate-0" : "-rotate-90"}`}
                fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
              </svg>
            </button>
            {isOpen && (
              <ul className="space-y-0.5 mb-3">
                {items.map((n) => {
                  const Icon = n.icon;
                  const active = n.href === "/" ? pathname === "/" : pathname.startsWith(n.href);
                  return (
                    <li key={n.href}>
                      <Link
                        href={n.href}
                        className={`flex items-center gap-3 px-3 py-2 text-sm tracking-tight transition-colors relative ${
                          active
                            ? "text-cream-50 bg-ink-800"
                            : "text-cream-300/80 hover:text-cream-50 hover:bg-ink-800/50"
                        }`}
                      >
                        {active && (
                          <span className="absolute left-0 top-0 bottom-0 w-[3px] bg-terracotta-500" />
                        )}
                        <Icon size={16} strokeWidth={1.75} />
                        <span className="flex-1">{n.label}</span>
                        {DEMO_ROUTES.has(n.href) && (
                          <span className="text-[8px] uppercase tracking-wider px-1.5 py-0.5 border border-cream-300/30 text-cream-300/60">
                            Demo
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );
}

interface MiPerfil { nombre_completo: string; email: string; }
interface MisPermisos { acceso_total: boolean; permisos: string[]; }

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const [perfil, setPerfil] = useState<MiPerfil | null>(null);
  // null = sin restricción todavía (acceso total: bootstrap, super/admin, o
  // fallo del backend — nunca bloquear el menú por un error de red)
  const [allowedHrefs, setAllowedHrefs] = useState<Set<string> | null>(null);

  useEffect(() => {
    if (!user) return;
    api<MiPerfil>("/api/v1/admin/usuarios/me").then(setPerfil).catch(() => {});
    api<MisPermisos>("/api/v1/admin/mis-permisos")
      .then((mp) => setAllowedHrefs(mp.acceso_total ? null : new Set(mp.permisos)))
      .catch(() => {
        // Backend viejo (sin migración de permisos aplicada) u otro error:
        // no bloquear el menú, dejar acceso total.
      });
  }, [user]);

  const routeAllowed = isRouteAllowed(pathname, allowedHrefs);
  useEffect(() => {
    if (!routeAllowed) router.replace("/");
  }, [routeAllowed, router]);

  return (
    <div className="min-h-screen flex">
      <aside role="navigation" aria-label="Menú lateral" className="w-72 flex-shrink-0 bg-ink-900 text-cream-50 flex flex-col">
        <div className="px-7 pt-9 pb-7 border-b border-ink-700">
          <Link href="/" className="block group">
            <div className="text-[10px] uppercase tracking-[0.22em] text-cream-300/70 mb-1.5">
              I&T Barranquilla
            </div>
            <div className="font-display text-3xl tracking-tightest leading-none">
              Nómina
              <span className="text-terracotta-500">.</span>
            </div>
          </Link>
        </div>

        <NavMenu pathname={pathname} allowedHrefs={allowedHrefs} />

        <div className="px-4 pt-4 pb-6 border-t border-ink-700">
          {user && (
            <div className="px-3 mb-3">
              <div className="text-[10px] uppercase tracking-[0.16em] text-cream-300/60">
                Sesión activa
              </div>
              <div className="text-sm text-cream-50 mt-0.5 truncate" title={perfil?.email}>
                {perfil ? perfil.nombre_completo || perfil.email : `${user.sub.slice(0, 8)}…`}
              </div>
              <div className="text-[11px] text-cream-300/70 font-mono mt-0.5">{user.rol}</div>
            </div>
          )}
          <button
            onClick={toggle}
            className="w-full flex items-center gap-3 px-3 py-2 text-sm text-cream-300/80 hover:text-cream-50 hover:bg-ink-800 transition-colors"
            aria-label="Alternar tema"
          >
            {theme === "dark" ? <Sun size={16} strokeWidth={1.75} /> : <Moon size={16} strokeWidth={1.75} />}
            <span>Tema {theme === "dark" ? "claro" : "oscuro"}</span>
          </button>
          <button
            onClick={logout}
            aria-label="Cerrar sesión"
            className="w-full flex items-center gap-3 px-3 py-2 text-sm text-cream-300/80 hover:text-cream-50 hover:bg-ink-800 transition-colors"
          >
            <LogOut size={16} strokeWidth={1.75} />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      <main role="main" aria-label="Contenido principal" className="flex-1 min-w-0">
        <div className="max-w-[1400px] mx-auto px-10 py-10 animate-fadeup">
          {routeAllowed ? children : null}
        </div>
      </main>
    </div>
  );
}
