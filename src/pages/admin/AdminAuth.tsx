import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { Session, SupabaseClient } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { getSupabaseBrowserClient } from "@/src/services/supabase";

export interface AdminIdentity {
  id: string;
  email: string;
  name: string;
  role: "admin" | "operator";
  createdAt: string | null;
  lastSignInAt: string | null;
}

type AuthStatus = "loading" | "anonymous" | "authenticated" | "unavailable";

interface AdminAuthValue {
  status: AuthStatus;
  admin: AdminIdentity | null;
  session: Session | null;
  error: string | null;
  login: (email: string, password: string, remember: boolean) => Promise<void>;
  logout: () => Promise<void>;
  verify: (client: SupabaseClient, session: Session) => Promise<AdminIdentity>;
}

const AdminAuthContext = createContext<AdminAuthValue | null>(null);

async function verifyAdminSession(client: SupabaseClient, session: Session): Promise<AdminIdentity> {
  const response = await fetch("/api/admin/session", {
    headers: { Authorization: `Bearer ${session.access_token}` },
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || !result.authenticated || !result.admin) {
    if (response.status === 403 || response.status === 401) {
      await client.auth.signOut();
    }
    throw new Error(typeof result.error === "string" ? result.error : "Administrator access could not be verified.");
  }
  return result.admin as AdminIdentity;
}

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [admin, setAdmin] = useState<AdminIdentity | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState<string | null>(null);

  const verify = useCallback(async (client: SupabaseClient, nextSession: Session): Promise<AdminIdentity> => {
    setStatus("loading");
    try {
      const identity = await verifyAdminSession(client, nextSession);
      setAdmin(identity);
      setSession(nextSession);
      setError(null);
      setStatus("authenticated");
      return identity;
    } catch (cause) {
      setAdmin(null);
      setSession(null);
      setError(cause instanceof Error ? cause.message : "Administrator access could not be verified.");
      setStatus("anonymous");
      throw cause instanceof Error ? cause : new Error("Administrator access could not be verified.");
    }
  }, []);

  useEffect(() => {
    const clients = [getSupabaseBrowserClient(true), getSupabaseBrowserClient(false)].filter(
      (client): client is SupabaseClient => Boolean(client)
    );
    if (clients.length === 0) {
      setStatus("unavailable");
      setError("Supabase Auth is not configured for this deployment.");
      return;
    }

    let active = true;
    const subscriptions = clients.map((client) =>
      client.auth.onAuthStateChange((event, nextSession) => {
        if (!active) return;
        if (nextSession) {
          window.setTimeout(() => {
            if (active) void verify(client, nextSession).catch(() => undefined);
          }, 0);
        } else if (event === "SIGNED_OUT") {
          window.setTimeout(() => {
            void (async () => {
              for (const otherClient of clients) {
                const { data } = await otherClient.auth.getSession();
                if (data.session) {
                  if (active) await verify(otherClient, data.session).catch(() => undefined);
                  return;
                }
              }
              if (active) {
                setAdmin(null);
                setSession(null);
                setStatus("anonymous");
              }
            })();
          }, 0);
        }
      })
    );

    void (async () => {
      for (const client of clients) {
        const { data } = await client.auth.getSession();
        if (data.session) {
          if (active) await verify(client, data.session).catch(() => undefined);
          return;
        }
      }
      if (active) setStatus("anonymous");
    })();

    return () => {
      active = false;
      subscriptions.forEach(({ data }) => data.subscription.unsubscribe());
    };
  }, [verify]);

  const login = useCallback(
    async (email: string, password: string, remember: boolean) => {
      const client = getSupabaseBrowserClient(remember);
      if (!client) {
        setError("Supabase Auth is not configured for this deployment.");
        setStatus("unavailable");
        throw new Error("Supabase Auth is not configured for this deployment.");
      }
      setError(null);
      setStatus("loading");
      const { data, error: signInError } = await client.auth.signInWithPassword({ email, password });
      if (signInError || !data.session) {
        const message = signInError?.message || "Sign in failed. Check your email and password.";
        setStatus("anonymous");
        setError(message);
        throw new Error(message);
      }
      const identity = await verify(client, data.session);
      if (!identity) throw new Error("Administrator access could not be verified.");
      queryClient.removeQueries({ queryKey: ["admin"] });
    },
    [queryClient, verify]
  );

  const logout = useCallback(async () => {
    const clients = [getSupabaseBrowserClient(true), getSupabaseBrowserClient(false)].filter(
      (client): client is SupabaseClient => Boolean(client)
    );
    await Promise.allSettled(clients.map((client) => client.auth.signOut()));
    queryClient.removeQueries({ queryKey: ["admin"] });
    setAdmin(null);
    setSession(null);
    setError(null);
    setStatus("anonymous");
  }, [queryClient]);

  useEffect(() => {
    const handleInvalidSession = () => void logout();
    window.addEventListener("cricpulse-admin-session-invalid", handleInvalidSession);
    return () => window.removeEventListener("cricpulse-admin-session-invalid", handleInvalidSession);
  }, [logout]);

  const value = useMemo(
    () => ({ status, admin, session, error, login, logout, verify }),
    [status, admin, session, error, login, logout, verify]
  );

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth() {
  const value = useContext(AdminAuthContext);
  if (!value) throw new Error("useAdminAuth must be used inside AdminAuthProvider");
  return value;
}

export function AdminRouteGuard() {
  const { status } = useAdminAuth();
  const location = useLocation();
  if (status === "loading") {
    return <div className="grid min-h-screen place-items-center bg-[#0b1626] text-slate-200">Checking administrator session…</div>;
  }
  if (status !== "authenticated") {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />;
  }
  return <Outlet />;
}
