"use client";

import { useEffect, useRef, useState } from "react";
import { Upload, Send, Bot, User, Settings, Plus } from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { Badge, Button, Card, Input, Select, SectionHeader } from "@/components/ui";
import { api, ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

interface Mensaje { id: string; rol: string; contenido: string; created_at: string; }
interface Sesion { id: string; estado: string; paso_actual: string; archivo_nombre: string | null; mensajes: Mensaje[]; conceptos_detectados: any[]; resumen: any; }
interface ConfigLLM { id: string; proveedor: string; modelo: string; endpoint: string | null; activo: boolean; }

export default function MigracionPage() {
  const { ready, user } = useAuth();
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [configs, setConfigs] = useState<ConfigLLM[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState("");
  const [showConfig, setShowConfig] = useState(false);
  const [sending, setSending] = useState(false);
  const chatRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (ready && user) loadConfigs();
  }, [ready, user]);

  useEffect(() => {
    chatRef.current?.scrollTo({ top: chatRef.current.scrollHeight, behavior: "smooth" });
  }, [sesion?.mensajes]);

  const loadConfigs = async () => {
    try { setConfigs(await api<ConfigLLM[]>("/api/v1/migracion/config-llm")); } catch {}
  };

  if (!ready || !user) return null;

  const crearSesion = async () => {
    setLoading(true); setError(null);
    try {
      setSesion(await api<Sesion>("/api/v1/migracion/sesiones", { method: "POST" }));
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
    finally { setLoading(false); }
  };

  const subirArchivo = async (file: File) => {
    if (!sesion) return;
    setSending(true); setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      setSesion(await api<Sesion>(`/api/v1/migracion/sesiones/${sesion.id}/archivo`, { method: "POST", body: fd }));
    } catch (e) { setError(e instanceof ApiError ? e.message : "Error subiendo archivo"); }
    finally { setSending(false); }
  };

  const enviarMensaje = async () => {
    if (!sesion || !mensaje.trim()) return;
    setSending(true); setError(null);
    const msg = mensaje; setMensaje("");
    try {
      setSesion(await api<Sesion>(`/api/v1/migracion/sesiones/${sesion.id}/mensaje`, { method: "POST", json: { contenido: msg } }));
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
    finally { setSending(false); }
  };

  const guardarConfig = async (fd: FormData) => {
    try {
      await api("/api/v1/migracion/config-llm", { method: "POST", json: {
        proveedor: fd.get("proveedor"), api_key: fd.get("api_key"),
        modelo: fd.get("modelo"), endpoint: fd.get("endpoint") || null,
      }});
      setShowConfig(false); loadConfigs();
    } catch (e) { setError(e instanceof ApiError ? e.message : "Ocurrió un error inesperado. Intenta de nuevo."); }
  };

  const configActiva = configs.find((c) => c.activo);

  return (
    <AppShell>
      <SectionHeader
        eyebrow="Herramientas"
        title={<>Migracion<br /><span className="italic text-terracotta-600">historica</span></>}
        description="Agente IA para analizar y cargar datos de sistemas anteriores."
        action={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setShowConfig((s) => !s)}><Settings size={16} /> Config LLM</Button>
            {!sesion && <Button onClick={crearSesion} loading={loading} disabled={!configActiva}><Plus size={16} /> Nueva migracion</Button>}
          </div>
        }
      />
      {error && <div className="mb-4 px-4 py-3 border border-terracotta-600/40 bg-terracotta-50 text-sm text-terracotta-700">{error}<button onClick={() => setError(null)} className="ml-3 underline">cerrar</button></div>}

      {showConfig && (
        <Card className="mb-6 p-7">
          <div className="text-[11px] uppercase tracking-[0.18em] text-terracotta-600 font-semibold mb-4">Configurar proveedor LLM</div>
          {configActiva && <div className="mb-4 p-3 bg-jade-50 border border-jade-200 text-sm text-jade-700">Activo: <strong>{configActiva.proveedor}</strong> — {configActiva.modelo}</div>}
          <form onSubmit={(e) => { e.preventDefault(); guardarConfig(new FormData(e.currentTarget)); }} className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <Select label="Proveedor" name="proveedor" options={[{ value: "openai", label: "OpenAI" }, { value: "anthropic", label: "Anthropic (Claude)" }, { value: "ollama", label: "Ollama (local)" }]} />
            <Input label="API Key" name="api_key" type="password" required placeholder="sk-..." />
            <Input label="Modelo" name="modelo" required defaultValue="gpt-4o" />
            <Input label="Endpoint (opcional)" name="endpoint" placeholder="URL personalizada" />
            <div className="md:col-span-4 flex gap-3"><Button type="submit">Guardar</Button><Button type="button" variant="ghost" onClick={() => setShowConfig(false)}>Cancelar</Button></div>
          </form>
        </Card>
      )}

      {!configActiva && !showConfig && (
        <Card className="p-8 text-center mb-6">
          <Settings size={36} className="text-ink-400 mx-auto mb-3" />
          <div className="font-display text-xl text-ink-900 mb-2">Configure el LLM primero</div>
          <div className="text-sm text-ink-500 mb-4">Necesita un proveedor de IA (OpenAI, Anthropic o Ollama).</div>
          <Button onClick={() => setShowConfig(true)}>Configurar ahora</Button>
        </Card>
      )}

      {sesion && (
        <Card className="overflow-hidden">
          <div className="px-5 py-3 bg-cream-100 rule-bottom flex items-center justify-between">
            <div className="flex items-center gap-3"><Bot size={18} className="text-terracotta-600" /><span className="text-sm font-semibold text-ink-900">Agente de migracion</span></div>
            <div className="flex items-center gap-3">
              <Badge tone={sesion.estado === "ACTIVA" ? "info" : "success"}>{sesion.estado}</Badge>
              <Badge tone="neutral">{sesion.paso_actual}</Badge>
              {sesion.archivo_nombre && <span className="text-[10px] text-ink-400 font-mono">{sesion.archivo_nombre}</span>}
            </div>
          </div>

          <div ref={chatRef} className="h-[500px] overflow-y-auto px-5 py-4 space-y-4 bg-cream-50">
            {sesion.mensajes.map((m) => (
              <div key={m.id} className={`flex gap-3 ${m.rol === "user" ? "justify-end" : ""}`}>
                {m.rol === "assistant" && <div className="w-8 h-8 bg-terracotta-600 text-cream-50 flex items-center justify-center flex-shrink-0 mt-1"><Bot size={16} /></div>}
                <div className={`max-w-[80%] p-4 text-sm leading-relaxed ${m.rol === "user" ? "bg-ink-900 text-cream-50" : "bg-cream-100 border border-cream-300 text-ink-900"}`}>
                  <div className="whitespace-pre-wrap" dangerouslySetInnerHTML={{ __html: m.contenido.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br/>") }} />
                </div>
                {m.rol === "user" && <div className="w-8 h-8 bg-ink-700 text-cream-50 flex items-center justify-center flex-shrink-0 mt-1"><User size={16} /></div>}
              </div>
            ))}
            {sending && (
              <div className="flex gap-3">
                <div className="w-8 h-8 bg-terracotta-600 text-cream-50 flex items-center justify-center flex-shrink-0"><Bot size={16} /></div>
                <div className="bg-cream-100 border border-cream-300 p-4 text-sm text-ink-500 animate-pulse">Analizando...</div>
              </div>
            )}
          </div>

          <div className="px-5 py-4 bg-cream-100 rule-top">
            {sesion.paso_actual === "INICIO" ? (
              <label className="flex items-center gap-3 px-4 py-3 bg-cream-50 border border-cream-300 cursor-pointer hover:border-ink-900 transition-colors">
                <Upload size={18} className="text-ink-400" />
                <span className="text-sm text-ink-500">Seleccionar archivo Excel o CSV...</span>
                <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => { if (e.target.files?.[0]) subirArchivo(e.target.files[0]); }} />
              </label>
            ) : (
              <form onSubmit={(e) => { e.preventDefault(); enviarMensaje(); }} className="flex gap-3">
                <input type="text" value={mensaje} onChange={(e) => setMensaje(e.target.value)}
                  placeholder="Escriba su mensaje o 'confirmo' para continuar..."
                  className="flex-1 bg-cream-50 border border-cream-300 px-4 py-3 text-sm text-ink-900 placeholder-ink-400 outline-none focus:border-ink-900"
                  disabled={sending || sesion.estado !== "ACTIVA"} />
                <Button type="submit" disabled={!mensaje.trim() || sending}><Send size={16} /></Button>
              </form>
            )}
          </div>
        </Card>
      )}
    </AppShell>
  );
}
