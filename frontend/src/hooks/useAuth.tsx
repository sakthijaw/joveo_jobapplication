import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api, ensureCsrfToken } from "@/lib/api";
import { useQueryClient } from "@tanstack/react-query";
import type { User } from "@/lib/schemas";

interface AuthContextValue {
  user: User | null;
  welcome: {name:string;first:boolean} | null;
  dismissWelcome: () => void;
  loading: boolean;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<User>;
  signup: (name: string, email: string, password: string) => Promise<User>;
  loginDemo: () => Promise<User>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [welcome, setWelcome] = useState<{name:string;first:boolean} | null>(null);
  const dismissWelcome = useCallback(() => setWelcome(null), []);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const me = await api.me();
      setUser(me);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void ensureCsrfToken().catch(() => undefined);
    void refresh();
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const u = await api.login(email, password);
    qc.clear();
    setWelcome({name:u.name,first:false});
    setUser(u);
    return u;
  }, [qc]);

  const signup = useCallback(async (name: string, email: string, password: string) => {
    const u = await api.signup(name, email, password);
    qc.clear();
    setWelcome({name:u.name,first:true});
    setUser(u);
    return u;
  }, [qc]);

  const loginDemo = useCallback(async () => {
    const u = await api.demo();
    qc.clear();
    setWelcome({name:u.name,first:false});
    setUser(u);
    return u;
  }, [qc]);

  const logout = useCallback(async () => {
    await api.logout();
    qc.clear();
    setUser(null);
  }, [qc]);

  return (
    <AuthContext.Provider value={{ user, welcome, dismissWelcome, loading, refresh, login, signup, loginDemo, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
