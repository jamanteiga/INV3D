// Acceso con usuario y contraseña (Supabase Auth). Sin configuración (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY) no se pide acceso.
import { create } from 'zustand';
import type { SupabaseClient, User } from '@supabase/supabase-js';

const env = import.meta.env as Record<string, string | undefined>;
const URL_ = env.VITE_SUPABASE_URL, KEY = env.VITE_SUPABASE_ANON_KEY;
export const authConfigured = !!(URL_ && KEY);

let client: SupabaseClient | null = null;
async function sb(): Promise<SupabaseClient> {
  if (client) return client;
  const { createClient } = await import('@supabase/supabase-js');
  client = createClient(URL_!, KEY!, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'inv3d.auth' } });
  return client;
}

export const useAuth = create<{ ready: boolean; user: User | null; recovery: boolean }>(() => ({ ready: !authConfigured, user: null, recovery: false }));

export async function initAuth() {
  if (!authConfigured) return;
  const c = await sb();
  c.auth.onAuthStateChange((ev, session) => {
    useAuth.setState({ user: session?.user ?? null, ready: true, ...(ev === 'PASSWORD_RECOVERY' ? { recovery: true } : {}) });
  });
  // nombre de usuario de la aplicación (bóveda, cajetín…) = correo si no hay otro
  useAuth.subscribe((a) => { const u = a.user?.email; if (!u) return; void import('./store').then(({ useStore }) => { const st = useStore.getState(); if (!st.settings.userName) st.set({ settings: { ...st.settings, userName: u.split('@')[0] } }); }); });
  const { data } = await c.auth.getSession();
  useAuth.setState({ user: data.session?.user ?? null, ready: true });
}

const msg = (e: { message?: string } | null) => {
  const m = e?.message ?? '';
  if (/invalid login/i.test(m)) return 'Usuario o contraseña incorrectos';
  if (/email not confirmed/i.test(m)) return 'El correo aún no está confirmado';
  if (/rate limit/i.test(m)) return 'Demasiados intentos: espera un poco';
  if (/fetch|network/i.test(m)) return 'Sin conexión con el servidor de acceso';
  return m || 'Error de acceso';
};
export async function login(email: string, password: string) { const { error } = await (await sb()).auth.signInWithPassword({ email: email.trim(), password }); if (error) throw new Error(msg(error)); }
export async function logout() { if (authConfigured) await (await sb()).auth.signOut(); }
export async function resetPassword(email: string) {
  const { error } = await (await sb()).auth.resetPasswordForEmail(email.trim(), { redirectTo: location.origin + location.pathname });
  if (error) throw new Error(msg(error));
}
export async function setNewPassword(password: string) {
  const { error } = await (await sb()).auth.updateUser({ password }); if (error) throw new Error(msg(error));
  useAuth.setState({ recovery: false });
}
