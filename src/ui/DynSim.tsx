// Simulación dinámica (dinámica inversa de mecanismos): se conduce una unión con una ley de movimiento y se calculan
// posiciones, velocidades y aceleraciones de los componentes y el par / fuerza que debe dar el motor (energía, con gravedad).
import { useMemo, useRef, useState } from 'react';
import { useStore, docGetter } from '../core/store';
import { solveAssembly, JOINT_NAMES, q as Q, xfPoint, pathLength, type AsmDoc, type Xform } from '../core/asm';
import { normalizeAsm } from '../core/subasm';
import { makeEval } from '../core/expr';
import { MATERIALS, type V3, type PartDoc } from '../core/doc';
import { Modal } from './Panels';

type Law = 'linear' | 'cyclo' | 'harm';
interface Sample { t: number; v: number; xf: Record<string, Xform> }
interface Body { id: string; name: string; m: number; cog: V3; I: V3 }

const fmt = (x: number, d = 2) => (isFinite(x) ? x.toLocaleString('es-ES', { maximumFractionDigits: d }) : '—');
const lawPos = (law: Law, u: number) => (law === 'cyclo' ? u - Math.sin(2 * Math.PI * u) / (2 * Math.PI) : law === 'harm' ? (1 - Math.cos(Math.PI * u)) / 2 : u);

export default function DynSimDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const drivers = s.asm.joints.filter((j) => !j.suppressed && (j.type === 'rot' || j.type === 'slider' || j.type === 'path'));
  const [jid, setJid] = useState(drivers[0]?.id ?? '');
  const J = drivers.find((j) => j.id === jid);
  const [from, setFrom] = useState(0), [to, setTo] = useState(J?.type === 'rot' ? 360 : J?.type === 'path' && J.a.seg ? Math.round(pathLength(J.a.seg)) : 100);
  const [dur, setDur] = useState(2), [steps, setSteps] = useState(90), [law, setLaw] = useState<Law>('cyclo'), [grav, setGrav] = useState(true);
  const [res, setRes] = useState<{ samples: Sample[]; bodies: Body[]; torque: number[]; power: number[] } | null>(null);
  const [busy, setBusy] = useState(false), [k, setK] = useState(0), [occSel, setOccSel] = useState(''), [plot, setPlot] = useState<'drv' | 'pos' | 'vel' | 'acc'>('drv');
  const base = useRef<AsmDoc>(s.asm);
  const ev = (x: string) => { try { return makeEval([])(x); } catch { return NaN; } };

  // masas, centros de gravedad locales e inercias (caja equivalente) de los componentes
  const bodies = useMemo<Body[]>(() => {
    const r = s.asmResult; if (!r) return [];
    return s.asm.occurrences.filter((o) => !o.grounded && !o.suppressed).map((o) => {
      const pr = r.parts[o.part]?.props, doc = s.docData(o.part) as PartDoc | null;
      const rho = MATERIALS.find((x) => x.name === doc?.iProperties?.material)?.density ?? 7850;
      const m = pr ? pr.volume * 1e-9 * rho : 0;
      const b = pr?.bbox; const d: V3 = b ? [(b[1][0] - b[0][0]) / 1000, (b[1][1] - b[0][1]) / 1000, (b[1][2] - b[0][2]) / 1000] : [0, 0, 0];
      return { id: o.id, name: o.name, m, cog: (pr?.cog ?? [0, 0, 0]) as V3, I: [(m / 12) * (d[1] ** 2 + d[2] ** 2), (m / 12) * (d[0] ** 2 + d[2] ** 2), (m / 12) * (d[0] ** 2 + d[1] ** 2)] as V3 };
    });
  }, [s.asmResult, s.asm.occurrences]);

  const run = async () => {
    if (!J) return;
    setBusy(true);
    base.current = useStore.getState().asm;
    const get = docGetter(useStore.getState());
    const samples: Sample[] = [];
    let cur = structuredClone(base.current);
    for (let i = 0; i <= steps; i++) {
      const t = (dur * i) / steps, v = from + (to - from) * lawPos(law, i / steps);
      const a = structuredClone(cur); const jj = a.joints.find((x) => x.id === jid)!; jj.lock = true;
      if (jj.type === 'rot') jj.angle = `${v} deg`; else jj.offset = `${v} mm`;
      const r = solveAssembly(normalizeAsm(a, get, ev), ev);
      for (const o of a.occurrences) if (r.xf[o.id] && !o.grounded) o.xf = r.xf[o.id];
      cur = a; samples.push({ t, v, xf: Object.fromEntries(a.occurrences.map((o) => [o.id, o.xf])) });
      if (i % 10 === 0) { useStore.setState({ asm: a }); await new Promise((res2) => setTimeout(res2, 0)); }
    }
    // energía (J) en cada instante: cinética (traslación + giro) + potencial
    const g = grav ? 9.81 : 0, n = samples.length, dt = dur / steps;
    const pos = (b: Body, i: number) => xfPoint(samples[i].xf[b.id], b.cog).map((x) => x / 1000) as V3;
    const E = new Array(n).fill(0);
    for (const b of bodies) for (let i = 0; i < n; i++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1), h = (i1 - i0) * dt || 1;
      const p0 = pos(b, i0), p1 = pos(b, i1), vel = [(p1[0] - p0[0]) / h, (p1[1] - p0[1]) / h, (p1[2] - p0[2]) / h];
      const q0 = samples[i0].xf[b.id].quat, q1 = samples[i1].xf[b.id].quat;
      // velocidad angular (mundo): 2·(q1·q0⁻¹).xyz / h
      let dq = Q.mul(q1, [-q0[0], -q0[1], -q0[2], q0[3]]); if (dq[3] < 0) dq = [-dq[0], -dq[1], -dq[2], -dq[3]];
      const w: V3 = [(2 * dq[0]) / h, (2 * dq[1]) / h, (2 * dq[2]) / h];
      const qi = samples[i].xf[b.id].quat, wl = Q.rotate([-qi[0], -qi[1], -qi[2], qi[3]], w);
      E[i] += 0.5 * b.m * (vel[0] ** 2 + vel[1] ** 2 + vel[2] ** 2) + 0.5 * (b.I[0] * wl[0] ** 2 + b.I[1] * wl[1] ** 2 + b.I[2] * wl[2] ** 2) + b.m * g * pos(b, i)[2];
    }
    const power: number[] = [], torque: number[] = [];
    for (let i = 0; i < n; i++) {
      const i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1), h = (i1 - i0) * dt || 1;
      const P = (E[i1] - E[i0]) / h, dv = (samples[i1].v - samples[i0].v) / h; // °/s o mm/s
      const rate = J.type === 'rot' ? (dv * Math.PI) / 180 : dv / 1000;
      power.push(P); torque.push(Math.abs(rate) > 1e-9 ? P / rate : 0);
    }
    useStore.setState({ asm: base.current });
    setRes({ samples, bodies, torque, power }); setK(0); setOccSel(bodies[0]?.id ?? ''); setBusy(false);
  };
  const show = (i: number) => { if (!res) return; setK(i); const a = structuredClone(base.current); for (const o of a.occurrences) if (res.samples[i].xf[o.id]) o.xf = res.samples[i].xf[o.id]; useStore.setState({ asm: a }); };
  const play = async () => { if (!res) return; for (let i = 0; i < res.samples.length; i++) { show(i); await new Promise((r) => setTimeout(r, (dur * 1000) / steps)); } };
  const close = () => { useStore.setState({ asm: base.current }); onClose(); };

  // series a dibujar
  const series = useMemo(() => {
    if (!res) return null;
    const n = res.samples.length, dt = dur / steps, b = res.bodies.find((x) => x.id === occSel);
    if (plot === 'drv') return { y: res.torque, lab: J?.type === 'rot' ? 'Par del motor (N·m)' : 'Fuerza del motor (N)', y2: res.power, lab2: 'Potencia (W)' };
    if (!b) return null;
    const P = res.samples.map((sm) => xfPoint(sm.xf[b.id], b.cog));
    const d1 = (arr: number[]) => arr.map((_, i) => { const i0 = Math.max(0, i - 1), i1 = Math.min(n - 1, i + 1); return (arr[i1] - arr[i0]) / ((i1 - i0) * dt || 1); });
    if (plot === 'pos') return { y: P.map((p) => p[0]), lab: 'X (mm)', y2: P.map((p) => p[2]), lab2: 'Z (mm)', y3: P.map((p) => p[1]), lab3: 'Y (mm)' };
    const vx = d1(P.map((p) => p[0])), vy = d1(P.map((p) => p[1])), vz = d1(P.map((p) => p[2]));
    const vm = vx.map((_, i) => Math.hypot(vx[i], vy[i], vz[i]) / 1000);
    if (plot === 'vel') return { y: vm, lab: 'Velocidad (m/s)' };
    const am = d1(vx).map((_, i) => Math.hypot(d1(vx)[i], d1(vy)[i], d1(vz)[i]) / 1000);
    return { y: am, lab: 'Aceleración (m/s²)' };
  }, [res, plot, occSel]);

  const Chart = () => {
    if (!series || !res) return null;
    const W = 520, H = 170, pad = 34, all = [series.y, series.y2, series.y3].filter(Boolean) as number[][];
    let lo = Math.min(...all.flat()), hi = Math.max(...all.flat()); if (hi - lo < 1e-9) { hi += 1; lo -= 1; }
    const X = (i: number) => pad + ((W - pad - 6) * i) / (res.samples.length - 1), Y = (v: number) => H - 18 - ((H - 26) * (v - lo)) / (hi - lo);
    const path = (arr: number[]) => arr.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join('');
    const cols = ['#2f6fe0', '#e07a2f', '#2fa05a'];
    return (
      <svg width={W} height={H} style={{ background: 'var(--panel, #fff)', border: '1px solid var(--line, #dde)' }} data-testid="dyn-chart">
        <line x1={pad} y1={Y(0 > lo && 0 < hi ? 0 : lo)} x2={W - 6} y2={Y(0 > lo && 0 < hi ? 0 : lo)} stroke="#aab" strokeWidth={0.6} />
        {all.map((a, i) => <path key={i} d={path(a)} fill="none" stroke={cols[i]} strokeWidth={1.6} />)}
        <line x1={X(k)} x2={X(k)} y1={4} y2={H - 18} stroke="#d33" strokeWidth={0.8} />
        <text x={2} y={12} fontSize={10}>{fmt(hi, 2)}</text><text x={2} y={H - 20} fontSize={10}>{fmt(lo, 2)}</text>
        <text x={pad} y={H - 4} fontSize={10}>0 s</text><text x={W - 30} y={H - 4} fontSize={10}>{fmt(dur, 2)} s</text>
        {[series.lab, series.y2 ? series.lab2 : null, series.y3 ? series.lab3 : null].filter(Boolean).map((l, i) => <text key={i} x={pad + 6 + i * 150} y={12} fontSize={10.5} fill={cols[i]}>{l}</text>)}
      </svg>
    );
  };
  const csv = () => {
    if (!res) return;
    const rows = [['t (s)', J?.type === 'rot' ? 'ángulo (°)' : 'posición (mm)', J?.type === 'rot' ? 'par (N·m)' : 'fuerza (N)', 'potencia (W)', ...res.bodies.flatMap((b) => [`${b.name} X`, `${b.name} Y`, `${b.name} Z`])]];
    res.samples.forEach((sm, i) => rows.push([sm.t, sm.v, res.torque[i], res.power[i], ...res.bodies.flatMap((b) => xfPoint(sm.xf[b.id], b.cog))].map((x) => (typeof x === 'number' ? String(Math.round(x * 1e4) / 1e4).replace('.', ',') : x))));
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + rows.map((r) => r.join(';')).join('\n')], { type: 'text/csv' })); a.download = 'simulacion-dinamica.csv'; a.click();
  };
  const peak = res ? Math.max(...res.torque.map(Math.abs)) : 0, pPeak = res ? Math.max(...res.power.map(Math.abs)) : 0;
  return (
    <Modal title="Simulación dinámica" onClose={close} wide float>
      {!drivers.length ? <p className="phelp">Crea antes una unión de rotación o corredera, o una restricción de trayectoria, que haga de motor (Ensamblar › Unión).</p> : (<>
        <div className="prow"><span className="plabel">Motor</span><select value={jid} onChange={(e) => { setJid(e.target.value); setRes(null); }}>{drivers.map((x) => <option key={x.id} value={x.id}>{x.name} ({JOINT_NAMES[x.type]})</option>)}</select></div>
        <div className="prow"><span className="plabel">Desde ({J?.type === 'rot' ? '°' : 'mm'})</span><input type="number" value={from} onChange={(e) => setFrom(Number(e.target.value))} /></div>
        <div className="prow"><span className="plabel">Hasta ({J?.type === 'rot' ? '°' : 'mm'})</span><input type="number" value={to} onChange={(e) => setTo(Number(e.target.value))} /></div>
        <div className="prow"><span className="plabel">Duración (s)</span><input type="number" value={dur} min={0.05} step={0.1} onChange={(e) => setDur(Math.max(0.05, Number(e.target.value)))} /></div>
        <div className="prow"><span className="plabel">Pasos</span><input type="number" value={steps} min={10} max={600} onChange={(e) => setSteps(Math.max(10, Math.min(600, Math.round(Number(e.target.value)))))} /></div>
        <div className="prow"><span className="plabel">Ley de movimiento</span><select value={law} onChange={(e) => setLaw(e.target.value as Law)}><option value="cyclo">Cicloidal (arranque y parada suaves)</option><option value="harm">Armónica</option><option value="linear">Velocidad constante</option></select></div>
        <label className="check"><input type="checkbox" checked={grav} onChange={(e) => setGrav(e.target.checked)} />Gravedad (−Z, 9,81 m/s²)</label>
        <div className="modal-btns"><button className="btn primary" disabled={busy || !J} onClick={() => void run()}>{busy ? 'Calculando…' : 'Simular'}</button>
          {res && <><button className="btn" onClick={() => void play()}>▶ Reproducir</button><button className="btn" onClick={csv}>CSV</button></>}</div>
        {res && (<>
          <div className="prow"><span className="plabel">Tiempo</span><input type="range" min={0} max={res.samples.length - 1} value={k} onChange={(e) => show(Number(e.target.value))} style={{ flex: 1 }} /><span className="ro">{fmt(res.samples[k].t, 3)} s · {fmt(res.samples[k].v, 1)} {J?.type === 'rot' ? '°' : 'mm'}</span></div>
          <div className="chips">
            {([['drv', J?.type === 'rot' ? 'Par y potencia' : 'Fuerza y potencia'], ['pos', 'Posición'], ['vel', 'Velocidad'], ['acc', 'Aceleración']] as const).map(([v, l]) => <button key={v} className={`chip ${plot === v ? 'on' : ''}`} onClick={() => setPlot(v)}>{l}</button>)}
            {plot !== 'drv' && <select value={occSel} onChange={(e) => setOccSel(e.target.value)}>{res.bodies.map((b) => <option key={b.id} value={b.id}>{b.name} ({fmt(b.m, 2)} kg)</option>)}</select>}
          </div>
          <Chart />
          <table className="ptable"><tbody>
            <tr><td>{J?.type === 'rot' ? 'Par máximo del motor' : 'Fuerza máxima del motor'}</td><td className="num">{fmt(peak, 2)} {J?.type === 'rot' ? 'N·m' : 'N'}</td></tr>
            <tr><td>Potencia máxima</td><td className="num">{fmt(pPeak, 1)} W</td></tr>
            <tr><td>Masa en movimiento</td><td className="num">{fmt(res.bodies.reduce((t, b) => t + b.m, 0), 2)} kg</td></tr>
          </tbody></table>
          <p className="phelp">Dinámica inversa por energía (cinética de traslación y giro + potencial): par o fuerza que debe dar el motor para seguir la ley elegida, sin rozamiento ni choques. Inercias de giro aproximadas por la caja de cada pieza.</p>
        </>)}
      </>)}
    </Modal>
  );
}
