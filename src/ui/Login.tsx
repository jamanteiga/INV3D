// Pantalla de acceso de INV3D: primer acceso (crear administrador), entrada, usuarios y cambio de contraseña
import { useEffect, useState, type ReactNode } from 'react';
import { useAuth, login, setupAdmin, authConfigured, initAuth, listUsers, addUser, updateUser, deleteUser, changePw, type UserRow } from '../core/auth';
import { Modal } from './Panels';

export default function AuthGate({ children }: { children: ReactNode }) {
  const { phase } = useAuth();
  if (!authConfigured || phase === 'in') return <>{children}</>;
  if (phase === 'loading') return <Card sub="Comprobando acceso…" />;
  if (phase === 'nodb' || phase === 'offline') return (
    <Card sub={phase === 'nodb' ? 'La base de datos de usuarios no está preparada.' : 'No hay conexión con el servidor de acceso.'}>
      {phase === 'nodb' && <p className="muted" style={{ fontSize: 12.5 }}>En Supabase: SQL Editor › New query › pega el contenido de <b>supabase/inv3d_users.sql</b> del repositorio › Run.</p>}
      <button className="btn primary wide" onClick={() => { useAuth.setState({ phase: 'loading' }); void initAuth(); }}>Reintentar</button>
    </Card>
  );
  return <Form setup={phase === 'setup'} />;
}

function Card({ sub, children }: { sub: string; children?: ReactNode }) {
  return <div className="login-wrap"><div className="login-card"><div className="login-logo">INV3D</div><div className="muted" style={{ margin: '4px 0 14px' }}>{sub}</div>{children}</div></div>;
}

function Form({ setup }: { setup: boolean }) {
  const [u, setU] = useState(() => { try { return localStorage.getItem('inv3d.lastUser') ?? ''; } catch { return ''; } });
  const [p, setP] = useState(''), [p2, setP2] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [show, setShow] = useState(false);
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    if (setup) { if (u.trim().length < 3) return setErr('El usuario necesita 3 caracteres o más'); if (p.length < 8) return setErr('La contraseña necesita 8 caracteres o más'); if (p !== p2) return setErr('Las contraseñas no coinciden'); }
    setBusy(true);
    try { await (setup ? setupAdmin(u, p) : login(u, p)); try { localStorage.setItem('inv3d.lastUser', u.trim()); } catch { /* */ } }
    catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={go} data-testid={setup ? 'setup' : 'login'}>
        <div className="login-logo">INV3D</div>
        <div className="muted" style={{ margin: '4px 0 14px' }}>{setup ? 'Primer acceso: crea el usuario administrador' : 'Acceso'}</div>
        <label>{setup ? 'Usuario administrador' : 'Usuario'}<input autoComplete="username" value={u} autoFocus={!u} onChange={(e) => setU(e.target.value)} required /></label>
        <label>Contraseña<span className="login-pw"><input type={show ? 'text' : 'password'} autoComplete={setup ? 'new-password' : 'current-password'} value={p} autoFocus={!!u} onChange={(e) => setP(e.target.value)} required /><button type="button" className="link" onClick={() => setShow(!show)}>{show ? 'Ocultar' : 'Ver'}</button></span></label>
        {setup && <label>Repetir contraseña<input type={show ? 'text' : 'password'} autoComplete="new-password" value={p2} onChange={(e) => setP2(e.target.value)} required /></label>}
        {err && <div className="login-err">{err}</div>}
        <button className="btn primary wide" disabled={busy}>{busy ? 'Un momento…' : setup ? 'Crear administrador y entrar' : 'Entrar'}</button>
        <p className="muted" style={{ fontSize: 11.5, marginTop: 14 }}>{setup ? 'Mínimo 8 caracteres. Después, en Archivo › Usuarios, darás de alta al resto.' : 'Si olvidas la contraseña, el administrador te pone una nueva.'}</p>
      </form>
    </div>
  );
}

/** Archivo › Usuarios (solo administrador) */
export function UsersDialog({ onClose }: { onClose: () => void }) {
  const me = useAuth((a) => a.user);
  const [rows, setRows] = useState<UserRow[]>([]), [err, setErr] = useState(''), [ok, setOk] = useState('');
  const [nu, setNu] = useState({ u: '', p: '', role: 'usuario' });
  const load = () => listUsers().then(setRows).catch((e) => setErr((e as Error).message));
  useEffect(() => { void load(); }, []);
  const run = async (f: () => Promise<unknown>, msg: string) => { setErr(''); setOk(''); try { await f(); setOk(msg); await load(); } catch (e) { setErr((e as Error).message); } };
  const fd = (t: string | null) => (t ? new Date(t).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' }) : '—');
  return (
    <Modal title="Usuarios de INV3D" onClose={onClose} wide float>
      <table className="ptable" data-testid="users"><tbody>
        <tr><th>Usuario</th><th>Rol</th><th>Activo</th><th>Último acceso</th><th></th></tr>
        {rows.map((r) => <tr key={r.id}>
          <td>{r.username}{r.username === me?.username ? ' (tú)' : ''}</td>
          <td><select value={r.role} disabled={r.username === me?.username} onChange={(e) => void run(() => updateUser(r.id, { role: e.target.value }), `${r.username}: rol cambiado`)}><option value="usuario">Usuario</option><option value="admin">Administrador</option></select></td>
          <td><input type="checkbox" checked={r.active} disabled={r.username === me?.username} onChange={(e) => void run(() => updateUser(r.id, { active: e.target.checked }), `${r.username}: ${e.target.checked ? 'activado' : 'desactivado'}`)} /></td>
          <td>{fd(r.last_login)}</td>
          <td><button className="link" onClick={() => { const pw = prompt(`Contraseña nueva para ${r.username} (8 caracteres o más)`); if (pw) void run(() => updateUser(r.id, { pw }), `${r.username}: contraseña cambiada`); }}>Contraseña</button>
            {r.username !== me?.username && <> · <button className="link danger" onClick={() => { if (confirm(`¿Borrar el usuario ${r.username}?`)) void run(() => deleteUser(r.id), `${r.username} borrado`); }}>Borrar</button></>}</td>
        </tr>)}
      </tbody></table>
      <div className="psec-title">Nuevo usuario</div>
      <div className="prow"><span className="plabel">Usuario</span><input value={nu.u} onChange={(e) => setNu({ ...nu, u: e.target.value })} onKeyDown={(e) => e.stopPropagation()} /></div>
      <div className="prow"><span className="plabel">Contraseña</span><input type="text" value={nu.p} placeholder="8 caracteres o más" onChange={(e) => setNu({ ...nu, p: e.target.value })} onKeyDown={(e) => e.stopPropagation()} /></div>
      <div className="prow"><span className="plabel">Rol</span><select value={nu.role} onChange={(e) => setNu({ ...nu, role: e.target.value })}><option value="usuario">Usuario</option><option value="admin">Administrador</option></select></div>
      {err && <div className="login-err">{err}</div>}{ok && <div className="login-info">{ok}</div>}
      <div className="modal-btns"><button className="btn primary" onClick={() => void run(async () => { await addUser(nu.u, nu.p, nu.role); setNu({ u: '', p: '', role: 'usuario' }); }, `Usuario ${nu.u} creado`)}>Dar de alta</button><button className="btn" onClick={onClose}>Cerrar</button></div>
    </Modal>
  );
}

/** Archivo › Cambiar mi contraseña */
export function MyPwDialog({ onClose }: { onClose: () => void }) {
  const [a, setA] = useState(''), [b, setB] = useState(''), [c, setC] = useState(''), [err, setErr] = useState(''), [ok, setOk] = useState('');
  const go = async () => { setErr(''); if (b.length < 8) return setErr('Mínimo 8 caracteres'); if (b !== c) return setErr('Las contraseñas no coinciden'); try { await changePw(a, b); setOk('Contraseña cambiada'); setA(''); setB(''); setC(''); } catch (e) { setErr((e as Error).message); } };
  return (
    <Modal title="Cambiar mi contraseña" onClose={onClose} float>
      <div className="prow"><span className="plabel">Actual</span><input type="password" value={a} onChange={(e) => setA(e.target.value)} onKeyDown={(e) => e.stopPropagation()} /></div>
      <div className="prow"><span className="plabel">Nueva</span><input type="password" value={b} onChange={(e) => setB(e.target.value)} onKeyDown={(e) => e.stopPropagation()} /></div>
      <div className="prow"><span className="plabel">Repetir</span><input type="password" value={c} onChange={(e) => setC(e.target.value)} onKeyDown={(e) => e.stopPropagation()} /></div>
      {err && <div className="login-err">{err}</div>}{ok && <div className="login-info">{ok}</div>}
      <div className="modal-btns"><button className="btn primary" onClick={() => void go()}>Cambiar</button><button className="btn" onClick={onClose}>Cerrar</button></div>
    </Modal>
  );
}
