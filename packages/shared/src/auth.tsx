import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import type { AppRole, Profile } from './types';
import { humanError, type FarrachClient } from './supabase';

type AuthState = {
  client: FarrachClient;
  session: Session | null;
  profile: Profile | null;
  roles: AppRole[];
  loading: boolean;
  /** Mensaje cuando la cuenta no tiene permiso para esta app */
  denied: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  reloadProfile: () => Promise<void>;
};

const Ctx = createContext<AuthState | null>(null);

/**
 * Proveedor de sesión. `requiredRole` define qué cuentas pueden usar la app:
 *  - App de clientes: 'client'
 *  - App ADMIN: 'admin'
 * Si la cuenta no tiene el rol, se cierra la sesión inmediatamente.
 * (La protección real está en la base de datos; esto evita mostrar la UI.)
 */
export function AuthProvider({
  client, requiredRole, deniedMessage, children,
}: { client: FarrachClient; requiredRole: AppRole; deniedMessage: string; children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState<string | null>(null);
  const checking = useRef<string | null>(null);

  const loadFor = useCallback(async (s: Session | null) => {
    if (!s) {
      setSession(null); setProfile(null); setRoles([]); setLoading(false);
      return;
    }
    if (checking.current === s.user.id) return;
    checking.current = s.user.id;
    try {
      const [{ data: r, error: re }, { data: p }] = await Promise.all([
        client.from('user_roles').select('role').eq('user_id', s.user.id),
        client.from('profiles').select('*').eq('id', s.user.id).maybeSingle(),
      ]);
      if (re) throw re;
      const list = (r ?? []).map((x: { role: AppRole }) => x.role);
      if (!list.includes(requiredRole)) {
        setDenied(deniedMessage);
        await client.auth.signOut();
        setSession(null); setProfile(null); setRoles([]);
        return;
      }
      setDenied(null);
      setRoles(list);
      setProfile((p as Profile | null) ?? null);
      setSession(s);
    } catch (e) {
      setDenied(humanError(e));
      setSession(null);
    } finally {
      checking.current = null;
      setLoading(false);
    }
  }, [client, requiredRole, deniedMessage]);

  useEffect(() => {
    let alive = true;
    client.auth.getSession().then(({ data }) => { if (alive) void loadFor(data.session); });
    const { data: sub } = client.auth.onAuthStateChange((event, s) => {
      if (event === 'SIGNED_OUT') { setSession(null); setProfile(null); setRoles([]); return; }
      if (event === 'TOKEN_REFRESHED' && s) { setSession(s); return; }
      if (event === 'SIGNED_IN' || event === 'USER_UPDATED') void loadFor(s);
    });
    return () => { alive = false; sub.subscription.unsubscribe(); };
  }, [client, loadFor]);

  const signIn = useCallback(async (email: string, password: string) => {
    setDenied(null);
    const { data, error } = await client.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error) throw new Error(humanError(error));
    await loadFor(data.session);
  }, [client, loadFor]);

  const signOut = useCallback(async () => {
    await client.auth.signOut();
  }, [client]);

  const reloadProfile = useCallback(async () => {
    if (!session) return;
    const { data } = await client.from('profiles').select('*').eq('id', session.user.id).maybeSingle();
    setProfile((data as Profile | null) ?? null);
  }, [client, session]);

  const value = useMemo<AuthState>(() => ({
    client, session, profile, roles, loading, denied, signIn, signOut, reloadProfile,
  }), [client, session, profile, roles, loading, denied, signIn, signOut, reloadProfile]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAuth fuera de AuthProvider');
  return v;
}

/** Sesión garantizada (para pantallas protegidas). */
export function useSessionUser() {
  const a = useAuth();
  if (!a.session) throw new Error('Sesión requerida');
  return { ...a, user: a.session.user, userId: a.session.user.id };
}
