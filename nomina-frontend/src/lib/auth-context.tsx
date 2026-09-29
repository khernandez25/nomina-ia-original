"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter, usePathname } from "next/navigation";
import { api, decodeJwt, JwtClaims, TokenPair } from "./api";

interface AuthState {
  ready: boolean;
  user: JwtClaims | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
}

const Ctx = createContext<AuthState | null>(null);

const STORAGE = {
  access: "nomina:access_token",
  refresh: "nomina:refresh_token",
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<JwtClaims | null>(null);
  const [ready, setReady] = useState(false);
  const router = useRouter();
  const pathname = usePathname();

  // Hidratar desde localStorage
  useEffect(() => {
    const t = localStorage.getItem(STORAGE.access);
    if (t) {
      const claims = decodeJwt(t);
      if (claims && claims.exp * 1000 > Date.now()) setUser(claims);
      else {
        localStorage.removeItem(STORAGE.access);
        localStorage.removeItem(STORAGE.refresh);
      }
    }
    setReady(true);
  }, []);

  // Logout en 401 automático
  useEffect(() => {
    const onUnauth = () => doLogout();
    window.addEventListener("nomina:unauthorized", onUnauth);
    return () => window.removeEventListener("nomina:unauthorized", onUnauth);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const tokens = await api<TokenPair>("/api/v1/auth/login", {
        method: "POST",
        json: { email, password },
        auth: false,
      });
      localStorage.setItem(STORAGE.access, tokens.access_token);
      localStorage.setItem(STORAGE.refresh, tokens.refresh_token);
      const claims = decodeJwt(tokens.access_token);
      setUser(claims);
    },
    []
  );

  // Auto-login solo en modo desarrollo local, y solo si se habilita
  // explícitamente con NEXT_PUBLIC_AUTO_LOGIN_DEV=true. Nunca debe correr
  // en producción (auditoría §2.4): sin esto, cualquier visitante entraba
  // como admin@nomina.local sin pasar por /login.
  const autoLoginDev =
    process.env.NODE_ENV !== "production" &&
    process.env.NEXT_PUBLIC_AUTO_LOGIN_DEV === "true";

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      if (autoLoginDev) {
        login("admin@nomina.local", "Admin123!").catch(() => {
          const isPublic = pathname === "/login";
          if (!isPublic) router.replace("/login");
        });
        return;
      }
      const isPublic = pathname === "/login";
      if (!isPublic) router.replace("/login");
      return;
    }
    const isPublic = pathname === "/login";
    if (user && isPublic) router.replace("/");
  }, [ready, user, pathname, router, login, autoLoginDev]);

  const doLogout = useCallback(() => {
    localStorage.removeItem(STORAGE.access);
    localStorage.removeItem(STORAGE.refresh);
    setUser(null);
    router.replace("/login");
  }, [router]);

  const value = useMemo(
    () => ({ ready, user, login, logout: doLogout }),
    [ready, user, login, doLogout]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useAuth must be used within AuthProvider");
  return v;
}
