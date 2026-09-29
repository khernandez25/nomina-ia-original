"use client";

import { useEffect, useMemo, useRef, useState } from "react";

export interface EmpleadoOption {
  vinculacion_id: string;
  cedula: string;
  nombres: string;
  apellidos: string;
}

interface EmpleadoPickerProps {
  label?: string;
  options: EmpleadoOption[];
  value: string;
  onChange: (vinculacionId: string) => void;
  name?: string;
  required?: boolean;
}

function labelOf(o: EmpleadoOption): string {
  return `${o.nombres} ${o.apellidos} — CC ${o.cedula}`;
}

/** Buscador de empleado por cédula o nombre que resuelve a un vinculacion_id.
 * Reemplaza los campos "Vinculación ID" que antes pedían pegar un UUID a mano. */
export function EmpleadoPicker({ label = "Empleado", options, value, onChange, name, required }: EmpleadoPickerProps) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = useMemo(() => options.find((o) => o.vinculacion_id === value) ?? null, [options, value]);

  useEffect(() => {
    setQuery(selected ? labelOf(selected) : "");
  }, [selected]);

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q || (selected && query === labelOf(selected))) return options.slice(0, 30);
    return options
      .filter((o) =>
        o.cedula.includes(q) ||
        o.nombres.toLowerCase().includes(q) ||
        o.apellidos.toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [query, options, selected]);

  return (
    <div className="relative" ref={containerRef}>
      <label className="block">
        {label && (
          <span className="block text-[11px] uppercase tracking-[0.14em] text-ink-500 mb-1.5 font-medium">
            {label}
          </span>
        )}
        <input
          type="text"
          required={required}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            if (value) onChange("");
          }}
          onFocus={() => setOpen(true)}
          placeholder="Buscar por cédula o nombre…"
          autoComplete="off"
          className="w-full bg-cream-50 border border-cream-300 px-3 py-2.5 text-ink-900 placeholder-ink-400 outline-none focus:border-ink-900 focus:bg-white transition-colors"
        />
      </label>
      {name && <input type="hidden" name={name} value={value} />}
      {open && filtered.length > 0 && (
        <div className="absolute z-20 mt-1 w-full max-h-64 overflow-auto bg-white border border-cream-300 shadow-paper">
          {filtered.map((o) => (
            <button
              key={o.vinculacion_id}
              type="button"
              onClick={() => {
                onChange(o.vinculacion_id);
                setQuery(labelOf(o));
                setOpen(false);
              }}
              className="w-full text-left px-3 py-2 text-sm hover:bg-cream-100 border-b border-cream-200 last:border-b-0"
            >
              <div className="text-ink-900 font-medium">{o.nombres} {o.apellidos}</div>
              <div className="text-[11px] text-ink-400 font-mono">CC {o.cedula}</div>
            </button>
          ))}
        </div>
      )}
      {open && query.trim() && filtered.length === 0 && (
        <div className="absolute z-20 mt-1 w-full bg-white border border-cream-300 shadow-paper px-3 py-2 text-sm text-ink-400">
          Sin resultados
        </div>
      )}
    </div>
  );
}
