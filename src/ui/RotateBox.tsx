// Girar el componente desde su ventana de propiedades: eje (ePoint, ejes / planos de la pieza, ejes globales) y ángulo
import { useState } from 'react';
import { useStore } from '../core/store';
import { partEPoints } from '../core/epoints';
import { q as qq } from '../core/asm';
import type { PartDoc, V3 } from '../core/doc';
import { asmActions, xfOf, epOfOcc } from './actions';
import * as R from './hvacroute';

const ANGLES = [15, 30, 45, 90, 180, 270];

export default function RotateBox({ occ, compact = false }: { occ: string; compact?: boolean }) {
  const s = useStore();
  const [ax, setAx] = useState('ep'), [piv, setPiv] = useState<'ep' | 'org'>('ep'), [sg, setSg] = useState(1), [cus, setCus] = useState('20');
  const o = s.kind === 'assembly' ? s.asm.occurrences.find((x) => x.id === occ) : undefined;
  if (!o) return null;
  const pd = s.docData(o.part) as PartDoc | null;
  const eps = pd && 'features' in pd ? partEPoints(pd).filter((e) => !e.inactive && e.kind !== 'composite') : [];
  const F = epOfOcc(occ);
  const opts: [string, string][] = [];
  if (F) opts.push(['ep', `Eje del ePoint de conexión «${F.name}»`]);
  opts.push(['pz', 'Eje Z de la pieza · plano XY'], ['py', 'Eje Y de la pieza · plano XZ'], ['px', 'Eje X de la pieza · plano YZ'], ['gz', 'Eje Z global'], ['gy', 'Eje Y global'], ['gx', 'Eje X global']);
  for (const e of eps) if (!F || e.id !== F.e.id) opts.push([`e:${e.id}`, `Eje del ePoint «${e.name}» (${e.id})`]);
  const axv = opts.some((x) => x[0] === ax) ? ax : opts[0][0];
  const pivv = F ? piv : 'org';
  const go = (deg: number) => {
    const X = xfOf(occ), org = [...X.pos] as V3, epP: V3 | null = F ? [F.P.x, F.P.y, F.P.z] : null;
    let u: V3, P: V3 = pivv === 'ep' && epP ? epP : org;
    const label = opts.find((x) => x[0] === axv)![1].replace(/ · plano.*/, '');
    if (axv === 'ep' && F) u = [F.D.x, F.D.y, F.D.z];
    else if (axv.startsWith('e:')) { const E = R.epFrame(occ, axv.slice(2)); if (!E) return; u = [E.D.x, E.D.y, E.D.z]; P = [E.P.x, E.P.y, E.P.z]; }
    else if (axv[0] === 'p') u = qq.rotate(X.quat, axv === 'px' ? [1, 0, 0] : axv === 'py' ? [0, 1, 0] : [0, 0, 1]) as V3;
    else u = axv === 'gx' ? [1, 0, 0] : axv === 'gy' ? [0, 1, 0] : [0, 0, 1];
    asmActions.rotateOcc(occ, u, P, deg, label.charAt(0).toLowerCase() + label.slice(1));
  };
  const custom = parseFloat(cus.replace(',', '.').replace('−', '-'));
  return (
    <div style={{ marginTop: compact ? 6 : 12 }}>
      <div className="psec-title" title="Gira el componente y lo que arrastra detrás. Ctrl+Z deshace">Girar {!compact && <span className="muted" style={{ fontWeight: 400 }}>· el componente y lo que arrastra detrás (Ctrl+Z deshace)</span>}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gap: '4px 8px', alignItems: 'center' }}>
        <span>Eje / plano</span><select style={{ width: '100%', minWidth: 0 }} value={axv} onChange={(e) => setAx(e.target.value)}>{opts.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        {!axv.startsWith('e:') && <><span>Por</span><select style={{ width: '100%', minWidth: 0 }} value={pivv} onChange={(e) => setPiv(e.target.value as 'ep')}>{F && <option value="ep">ePoint de conexión «{F.e.name}»</option>}<option value="org">Origen de la pieza</option></select></>}
      </div>
      <div className="ai-row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
        <div className="seg" style={{ flex: '0 0 auto' }}>{[[1, '+ antihorario'], [-1, '− horario']].map(([v, l]) => <button key={v} className={sg === v ? 'on' : ''} style={{ padding: '4px 8px' }} onClick={() => setSg(v as number)}>{l}</button>)}</div>
        {ANGLES.map((a) => <button key={a} className="btn sm" title={`Girar ${sg > 0 ? '+' : '−'}${a}°`} onClick={() => go(sg * a)}>{a}°</button>)}
        <input type="number" step={5} value={cus} onChange={(e) => setCus(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter' && isFinite(custom) && custom) go(sg * custom); }} style={{ width: 64 }} />°
        <button className="btn sm primary" disabled={!isFinite(custom) || !custom} onClick={() => go(sg * custom)}>Girar</button>
      </div>
    </div>
  );
}
