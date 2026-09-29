/**
 * Cliente HTTP del backend nómina.
 * Inyecta Bearer token automáticamente y emite eventos de 401 para que
 * el AuthProvider deslogee cuando el token expire.
 */
export const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? (
  typeof window !== "undefined" && window.location.hostname !== "localhost"
    ? `${window.location.protocol}//${window.location.hostname}:16090`
    : "http://localhost:16090"
);

class ApiError extends Error {
  status: number;
  detail: unknown;
  constructor(status: number, message: string, detail: unknown) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}
export { ApiError };

function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("nomina:access_token");
}

function getTenantIdFromToken(): string | null {
  const token = getToken();
  if (!token) return null;
  const claims = decodeJwt(token);
  return claims?.tenant_id ?? null;
}

function buildAuthHeaders(
  headers: HeadersInit | undefined,
  auth: boolean
): Headers {
  const h = new Headers(headers);
  if (auth) {
    const token = getToken();
    if (token) h.set("authorization", `Bearer ${token}`);
  }
  if (!h.has("x-tenant-id")) {
    const tenantId = getTenantIdFromToken();
    if (tenantId) h.set("x-tenant-id", tenantId);
  }
  return h;
}

function notifyIfUnauthorized(status: number, auth: boolean) {
  if (status === 401 && typeof window !== "undefined" && auth) {
    window.dispatchEvent(new CustomEvent("nomina:unauthorized"));
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function api<T = any>(
  path: string,
  init: RequestInit & { json?: unknown; auth?: boolean } = {}
): Promise<T> {
  const { json, auth = true, headers, ...rest } = init;
  const h = buildAuthHeaders(headers, auth);
  if (json !== undefined) {
    h.set("content-type", "application/json");
    rest.body = JSON.stringify(json);
  }

  const res = await fetch(`${API_BASE}${path}`, { ...rest, headers: h });
  const text = await res.text();
  let parsed: unknown;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = text;
  }

  if (!res.ok) {
    notifyIfUnauthorized(res.status, auth);
    const detail =
      (parsed as { detail?: unknown } | null)?.detail ?? parsed ?? res.statusText;
    throw new ApiError(
      res.status,
      typeof detail === "string" ? detail : `HTTP ${res.status}`,
      detail
    );
  }
  return parsed as T;
}

/**
 * Como `api()`, pero para respuestas binarias (PDF, XML, XLSX) que no se
 * pueden parsear como JSON. Centraliza la inyección de Bearer/X-Tenant-Id
 * para no reimplementarla por archivo (auditoría técnica §8).
 *
 * Devuelve el `Response` ya validado (res.ok garantizado, o lanza
 * `ApiError`) para que el caller pueda leer headers (p.ej.
 * content-disposition) antes de consumir el body con `.blob()`.
 */
export async function apiBlob(
  path: string,
  init: RequestInit & { json?: unknown; auth?: boolean } = {}
): Promise<Response> {
  const { json, auth = true, headers, ...rest } = init;
  const h = buildAuthHeaders(headers, auth);
  if (json !== undefined) {
    h.set("content-type", "application/json");
    rest.body = JSON.stringify(json);
  }

  const res = await fetch(`${API_BASE}${path}`, { ...rest, headers: h });
  if (!res.ok) {
    notifyIfUnauthorized(res.status, auth);
    const text = await res.text();
    let detail: unknown = text || res.statusText;
    try {
      detail = (JSON.parse(text) as { detail?: unknown }).detail ?? detail;
    } catch {
      // cuerpo no-JSON, se deja el texto tal cual
    }
    throw new ApiError(
      res.status,
      typeof detail === "string" ? detail : `HTTP ${res.status}`,
      detail
    );
  }
  return res;
}

/** Dispara la descarga de un Blob ya obtenido, con el nombre dado. */
export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// ----- Tipos compartidos -----

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: "bearer";
}

export interface JwtClaims {
  sub: string;
  rol: string;
  tenant_id: string | null;
  mfa_verified: boolean;
  exp: number;
  iat: number;
}

export function decodeJwt(token: string): JwtClaims | null {
  try {
    const payload = token.split(".")[1];
    const json = atob(payload.replace(/-/g, "+").replace(/_/g, "/"));
    return JSON.parse(json);
  } catch {
    return null;
  }
}

// ----- Helpers de formato -----

export const fmtCOP = (value: number | string) => {
  const n = typeof value === "string" ? Number(value) : value;
  if (Number.isNaN(n)) return "—";
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  }).format(n);
};

export const fmtNum = (value: number | string, digits = 0) => {
  const n = typeof value === "string" ? Number(value) : value;
  if (Number.isNaN(n)) return "—";
  return new Intl.NumberFormat("es-CO", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(n);
};

export const fmtDate = (iso: string) => {
  // Parse as local date (not UTC) to avoid timezone shift
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};
