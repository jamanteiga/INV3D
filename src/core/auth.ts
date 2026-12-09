// Acceso con usuarios propios de INV3D (tabla inv3d_users en Supabase, funciones de supabase/inv3d_users.sql).
// Independiente de Supabase Auth y de otras apps del mismo proyecto. Sin VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY no se pide acceso.
import { create } from 'zustand';

const env = import.meta.env as Record<string, string | undefined>;
const URL_ = env.VITE_SUPABASE_URL?.replace(/\/+$/, ''), KEY = env.VITE_SUPABASE_ANON_KEY;
export const authConfigured = !!(URL_ && KEY);
const TK = 'inv3d.session';

export interface AuthUser { username: string; role: 'admin' | 'usuario' }
export interface UserRow { id: string; username: string; role: 'admin' | 'usuario'; active: boolean; created_at: string; last_login: string | null }
type Phase = 'loading' | 'setup' | 'login' | 'in' | 'nodb' | 'offline';
export const useAuth = create<{ phase: Phase; user: AuthUser | null }>(() => ({ phase: authConfigured ? 'loading' : 'in', user: null }));

const token = () => { try { return localStorage.getItem(TK); } catch { return null; } };
const setToken = (t: string | null) => { try { if (t) localStorage.setItem(TK, t); else localStorage.removeItem(TK); } catch { /* */ } };

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  let r: Response;
  try { r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: KEY!, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' }, body: JSON.stringify(args) }); }
  catch { throw Object.assign(new Error('Sin conexión con el servidor de acceso'), { code: 'offline' }); }
  const txt = await r.text(); const j = txt ? JSON.parse(txt) : null;
  if (!r.ok) {
    if (r.status === 404 || j?.code === 'PGRST202' || j?.code === '42883') throw Object.assign(new Error('Base de datos sin preparar: ejecuta supabase/inv3d_users.sql en Supabase'), { code: 'nodb' });
    throw Object.assign(new Error(j?.message ?? `Error ${r.status}`), { code: j?.code });
  }
  if (j && typeof j === 'object' && 'error' in j && j.error) throw new Error(j.error);
  return j as T;
}

const enter = (r: { token: string; username: string; role: AuthUser['role'] }) => {
  setToken(r.token); useAuth.setState({ phase: 'in', user: { username: r.username, role: r.role } });
  void import('./store').then(({ useStore }) => { const st = useStore.getState(); if (!st.settings.userName) st.set({ settings: { ...st.settings, userName: r.username } }); });
};

export async function initAuth() {
  if (!authConfigured) return;
  try {
    const t = token();
    if (t) { try { const me = await rpc<AuthUser>('inv3d_me', { p_token: t }); enter({ token: t, ...me }); return; } catch (e) { if ((e as { code?: string }).code === 'offline' || (e as { code?: string }).code === 'nodb') throw e; setToken(null); } }
    const st = await rpc<{ hasAdmin: boolean }>('inv3d_status');
    useAuth.setState({ phase: st.hasAdmin ? 'login' : 'setup' });
  } catch (e) { useAuth.setState({ phase: (e as { code?: string }).code === 'nodb' ? 'nodb' : 'offline' }); }
}
export const login = async (u: string, p: string) => enter(await rpc('inv3d_login', { p_user: u, p_pw: p }));
export const setupAdmin = async (u: string, p: string) => enter(await rpc('inv3d_setup_admin', { p_user: u, p_pw: p }));
export async function logout() { const t = token(); setToken(null); useAuth.setState({ phase: 'login', user: null }); if (t) try { await rpc('inv3d_logout', { p_token: t }); } catch { /* */ } }
const guard = async <T,>(p: Promise<T>) => { try { return await p; } catch (e) { if (/Sesión caducada/.test((e as Error).message)) { setToken(null); useAuth.setState({ phase: 'login', user: null }); } throw e; } };
export const changePw = (old: string, nw: string) => guard(rpc<void>('inv3d_change_pw', { p_token: token(), p_old: old, p_new: nw }));
export const listUsers = () => guard(rpc<UserRow[]>('inv3d_users_list', { p_token: token() }));
export const addUser = (u: string, p: string, role: string) => guard(rpc<void>('inv3d_user_add', { p_token: token(), p_user: u, p_pw: p, p_role: role }));
export const updateUser = (id: string, o: { role?: string; active?: boolean; pw?: string }) => guard(rpc<void>('inv3d_user_update', { p_token: token(), p_id: id, p_role: o.role ?? null, p_active: o.active ?? null, p_pw: o.pw ?? null }));
export const deleteUser = (id: string) => guard(rpc<void>('inv3d_user_delete', { p_token: token(), p_id: id }));
