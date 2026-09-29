"use client";

import { ReactNode, ButtonHTMLAttributes, InputHTMLAttributes, SelectHTMLAttributes, forwardRef } from "react";

// ----- Button -----

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const variantStyles: Record<Variant, string> = {
  primary:
    "bg-ink-900 text-cream-50 hover:bg-terracotta-700 active:bg-terracotta-700 border border-ink-900",
  secondary:
    "bg-cream-50 text-ink-900 hover:bg-cream-200 border border-cream-300",
  ghost:
    "bg-transparent text-ink-900 hover:bg-cream-200 border border-transparent",
  danger:
    "bg-terracotta-600 text-cream-50 hover:bg-terracotta-700 border border-terracotta-700",
};
const sizeStyles: Record<Size, string> = {
  sm: "text-xs px-3 py-1.5",
  md: "text-sm px-4 py-2.5",
  lg: "text-base px-6 py-3",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}
export function Button({
  variant = "primary",
  size = "md",
  loading,
  children,
  className = "",
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center gap-2 rounded-none font-medium tracking-tight transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed ${variantStyles[variant]} ${sizeStyles[size]} ${className}`}
    >
      {loading && (
        <span className="inline-block h-3 w-3 rounded-full border-2 border-current border-t-transparent animate-spin" />
      )}
      {children}
    </button>
  );
}

// ----- Input -----

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
}
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, error, className = "", id, ...rest },
  ref
) {
  const inputId = id || (rest.name ? `input-${rest.name}` : undefined);
  const errorId = error && inputId ? `${inputId}-error` : undefined;
  const hintId = hint && !error && inputId ? `${inputId}-hint` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(" ") || undefined;

  return (
    <label className="block" htmlFor={inputId}>
      {label && (
        <span className="block text-[11px] uppercase tracking-[0.14em] text-ink-500 mb-1.5 font-medium">
          {label}
        </span>
      )}
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...rest}
        className={`w-full bg-cream-50 border border-cream-300 px-3 py-2.5 text-ink-900 placeholder-ink-400 outline-none focus:border-ink-900 focus:bg-white transition-colors ${
          error ? "border-terracotta-600" : ""
        } ${className}`}
      />
      {error && <span id={errorId} role="alert" className="block text-xs text-terracotta-600 mt-1">{error}</span>}
      {hint && !error && <span id={hintId} className="block text-xs text-ink-400 mt-1">{hint}</span>}
    </label>
  );
});

// ----- Select -----

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: { value: string; label: string }[];
}
export function Select({ label, options, className = "", ...rest }: SelectProps) {
  return (
    <label className="block">
      {label && (
        <span className="block text-[11px] uppercase tracking-[0.14em] text-ink-500 mb-1.5 font-medium">
          {label}
        </span>
      )}
      <select
        {...rest}
        className={`w-full bg-cream-50 border border-cream-300 px-3 py-2.5 text-ink-900 outline-none focus:border-ink-900 focus:bg-white transition-colors appearance-none cursor-pointer ${className}`}
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'><path fill='%231A1410' d='M6 8L2 4h8z'/></svg>\")",
          backgroundRepeat: "no-repeat",
          backgroundPosition: "right 0.75rem center",
          paddingRight: "2rem",
        }}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

// ----- Card -----

export function Card({
  children,
  className = "",
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: keyof JSX.IntrinsicElements;
}) {
  return (
    <Tag className={`bg-cream-50 border border-cream-300 shadow-paper ${className}`}>
      {children}
    </Tag>
  );
}

// ----- Section header -----

export function SectionHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div role="banner" className="flex items-end justify-between gap-6 rule-bottom pb-6 mb-8">
      <div className="max-w-3xl">
        {eyebrow && (
          <div className="text-[11px] uppercase tracking-[0.18em] text-terracotta-600 font-semibold mb-3">
            {eyebrow}
          </div>
        )}
        <h1 className="font-display text-4xl md:text-5xl text-ink-900 tracking-tightest leading-[0.95]">
          {title}
        </h1>
        {description && (
          <p className="text-ink-500 mt-3 text-base leading-relaxed max-w-xl">
            {description}
          </p>
        )}
      </div>
      {action && <div className="flex-shrink-0">{action}</div>}
    </div>
  );
}

// ----- Badge -----

type BadgeTone = "neutral" | "success" | "warn" | "danger" | "info";
const toneStyles: Record<BadgeTone, string> = {
  neutral: "bg-cream-200 text-ink-700 border-cream-300",
  success: "bg-jade-400/15 text-jade-600 border-jade-400/30",
  warn: "bg-ochre-400/15 text-ochre-500 border-ochre-400/30",
  danger: "bg-terracotta-600/15 text-terracotta-700 border-terracotta-600/30",
  info: "bg-ink-900/5 text-ink-700 border-ink-900/20",
};
export function Badge({
  children,
  tone = "neutral",
  className = "",
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      role="status"
      className={`inline-flex items-center text-[10px] uppercase tracking-[0.12em] font-semibold px-2 py-1 border ${toneStyles[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

// ----- Attribute field (tile) -----
// Compartido por las páginas de detalle (conceptos/[id], periodos/[id], ...)
// que muestran atributos de solo lectura en una grilla de celdas.

export function AttributeField({
  label,
  value,
  mono,
  small,
}: {
  label: string;
  value: string;
  mono?: boolean;
  small?: boolean;
}) {
  return (
    <div className="bg-cream-50 p-5">
      <div className="text-[10px] uppercase tracking-[0.14em] text-ink-500 font-semibold mb-1.5">{label}</div>
      <div className={`text-ink-900 break-all ${mono ? "font-mono" : ""} ${small ? "text-xs" : "text-sm"}`}>{value}</div>
    </div>
  );
}

// ----- Empty state -----

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="text-center py-16 px-6 border border-dashed border-cream-300">
      {Icon && <Icon className="w-10 h-10 mx-auto mb-3 text-ink-300" />}
      <div className="text-2xl font-display text-ink-900 mb-2">{title}</div>
      {description && <p className="text-ink-500 text-sm mb-6">{description}</p>}
      {action}
    </div>
  );
}
