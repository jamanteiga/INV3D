// Pantalla de acceso (usuario = correo electrónico y contraseña)
import { useState, type ReactNode } from 'react';
import { useAuth, login, resetPassword, setNewPassword, authConfigured } from '../core/auth';

export default function AuthGate({ children }: { children: ReactNode }) {
  const { ready, user, recovery } = useAuth();
  if (!authConfigured) return <>{children}</>;
  if (!ready) return <div className="login-wrap"><div className="login-card"><div className="login-logo">INV3D</div><p className="muted">Comprobando acceso…</p></div></div>;
  if (user && recovery) return <NewPassword />;
  if (user) return <>{children}</>;
  return <LoginForm />;
}

function LoginForm() {
  const [email, setEmail] = useState(() => { try { return localStorage.getItem('inv3d.lastEmail') ?? ''; } catch { return ''; } });
  const [pw, setPw] = useState(''), [err, setErr] = useState(''), [info, setInfo] = useState(''), [busy, setBusy] = useState(false), [show, setShow] = useState(false);
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(''); setInfo(''); setBusy(true);
    try { await login(email, pw); try { localStorage.setItem('inv3d.lastEmail', email.trim()); } catch { /* */ } }
    catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  const forgot = async () => {
    setErr(''); setInfo('');
    if (!/\S+@\S+/.test(email)) { setErr('Escribe tu correo para enviarte el enlace'); return; }
    try { await resetPassword(email); setInfo('Te hemos enviado un correo con un enlace para cambiar la contraseña'); } catch (x) { setErr((x as Error).message); }
  };
  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={go} data-testid="login">
        <div className="login-logo">INV3D</div>
        <div className="muted" style={{ marginBottom: 14 }}>CAD paramétrico 3D · acceso</div>
        <label>Usuario (correo electrónico)<input type="email" autoComplete="username" value={email} autoFocus={!email} onChange={(e) => setEmail(e.target.value)} required /></label>
        <label>Contraseña<span className="login-pw"><input type={show ? 'text' : 'password'} autoComplete="current-password" value={pw} autoFocus={!!email} onChange={(e) => setPw(e.target.value)} required /><button type="button" className="link" onClick={() => setShow(!show)}>{show ? 'Ocultar' : 'Ver'}</button></span></label>
        {err && <div className="login-err">{err}</div>}
        {info && <div className="login-info">{info}</div>}
        <button className="btn primary wide" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
        <button type="button" className="link" style={{ marginTop: 10 }} onClick={() => void forgot()}>¿Has olvidado la contraseña?</button>
        <p className="muted" style={{ fontSize: 11.5, marginTop: 14 }}>Las cuentas las crea el administrador.</p>
      </form>
    </div>
  );
}

function NewPassword() {
  const [a, setA] = useState(''), [b, setB] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); setErr('');
    if (a.length < 8) return setErr('Mínimo 8 caracteres');
    if (a !== b) return setErr('Las contraseñas no coinciden');
    setBusy(true); try { await setNewPassword(a); history.replaceState(null, '', location.pathname); } catch (x) { setErr((x as Error).message); } finally { setBusy(false); }
  };
  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={go}>
        <div className="login-logo">INV3D</div>
        <div className="muted" style={{ marginBottom: 14 }}>Nueva contraseña</div>
        <label>Contraseña nueva<input type="password" autoComplete="new-password" value={a} autoFocus onChange={(e) => setA(e.target.value)} required /></label>
        <label>Repetir contraseña<input type="password" autoComplete="new-password" value={b} onChange={(e) => setB(e.target.value)} required /></label>
        {err && <div className="login-err">{err}</div>}
        <button className="btn primary wide" disabled={busy}>Guardar y entrar</button>
      </form>
    </div>
  );
}
