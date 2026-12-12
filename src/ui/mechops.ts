// Operaciones de Mecánica sobre el ensamblaje: soportes de tubería automáticos según vanos y aislamiento RITE de tuberías
import { useStore } from '../core/store';
import { uid, v3, type V3, type PartDoc } from '../core/doc';
import { q as qq, xfPoint } from '../core/asm';
import { od as pipeOd } from '../core/piping';
import { NPS_DN } from '../core/pipedata';
import { MECH_X, spanSteel, pipeSys } from '../core/catxm';
import { riteE, riteLambda } from '../core/mechcalc';
import { xfOf } from './actions';
import { quatFromBasis } from './asmcalc';
import { partFor } from './hvacops';
import type { InsType } from './insul';

const S = () => useStore.getState();
type PD = PartDoc & { pipeSpec?: { kind: string; norm: 'ASME' | 'EN'; size: string }; xpipe?: { sys: string; pc: string; od: number; L: number } };

/** Tramo recto de tubería (acero ASME/EN o de otros materiales): Ø exterior, longitud y vano máximo */
export function pipeRun(pid: string): { OD: number; L: number; span: number; dn: number; label: string } | null {
  const d = S().docData(pid) as PD | null; if (!d) return null;
  if (d.pipeSpec?.kind === 'pipe') {
    const p = d.parameters.find((x) => x.name === 'L'); const L = p ? parseFloat(p.expr) : NaN; if (!(L > 0)) return null;
    const dn = d.pipeSpec.norm === 'EN' ? Number(d.pipeSpec.size) : NPS_DN[d.pipeSpec.size] ?? 100;
    return { OD: pipeOd({ norm: d.pipeSpec.norm }, d.pipeSpec.size), L, span: spanSteel(dn), dn, label: d.pipeSpec.norm === 'EN' ? `DN${d.pipeSpec.size}` : `${d.pipeSpec.size}"` };
  }
  if (d.xpipe?.pc === 'pipe' && d.xpipe.L > 0) { const P = pipeSys(d.xpipe.sys); return { OD: d.xpipe.od, L: d.xpipe.L, span: P.span(d.xpipe.od), dn: 0, label: `${P.code} Ø${d.xpipe.od}` }; }
  return null;
}

/** Coloca soportes en todos los tramos rectos horizontales (o en los elegidos) cada vano máximo; se rehacen al repetir */
export function autoPipeSupports(o: { ty: string; ins: number; hr: number; factor: number; scope?: string[]; vert: boolean }) {
  const s = S(); if (s.kind !== 'assembly') return s.notify('Abre un ensamblaje', 'error');
  const F = MECH_X.find((x) => x.id === 'psupport')!;
  const out: { pid: string; pos: V3; quat: [number, number, number, number]; name: string; host: string }[] = [];
  let skipped = 0, runs = 0;
  for (const oc of s.asm.occurrences) {
    if (oc.suppressed || oc.tag || (o.scope && !o.scope.includes(oc.id))) continue;
    const r = pipeRun(oc.part); if (!r) continue;
    const X = xfOf(oc.id); const ax = v3.norm(qq.rotate(X.quat, [0, 0, 1]) as V3) as V3;
    const vert = Math.abs(ax[2]) > 0.8;
    if (!vert && Math.abs(ax[2]) > 0.2) { skipped++; continue; }
    if (vert && !o.vert) continue;
    runs++;
    const span = r.span * o.factor, n = Math.max(1, Math.ceil(r.L / span));
    // vertical: un soporte por tramo (abrazadera); horizontal: el tipo elegido con −Y hacia abajo
    const ty = vert ? 'clamp' : o.ty;
    const doc = F.make({ ty, norm: 'ASME', size: '4', od: r.OD, ins: o.ins, hr: o.hr, F: 2000 }) as PartDoc;
    const pid = partFor(doc);
    const up: V3 = vert ? (Math.abs(ax[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]) : [0, 0, 1];
    const upP = v3.norm(v3.sub(up, v3.mul(ax, v3.dot(up, ax))) as V3) as V3, xw = v3.norm(v3.cross(upP, ax) as V3) as V3;
    const quat = quatFromBasis(xw, upP, ax);
    const cnt = vert ? 1 : n;
    for (let k = 0; k < cnt; k++) out.push({ pid, pos: xfPoint(X, [0, 0, vert ? r.L / 2 : (r.L * (k + 0.5)) / n]) as V3, quat, name: doc.iProperties.partNumber, host: oc.id });
  }
  s.commitAsm((a) => {
    a.occurrences = a.occurrences.filter((x) => x.tag !== 'psupport' || (!!o.scope && !o.scope.includes(x.host ?? '')));
    const c = new Map<string, number>(); for (const x of a.occurrences) c.set(x.part, (c.get(x.part) ?? 0) + 1);
    for (const it of out) { const k = (c.get(it.pid) ?? 0) + 1; c.set(it.pid, k); a.occurrences.push({ id: uid('o'), name: `${it.name}:${k}`, part: it.pid, xf: { pos: it.pos, quat: it.quat }, grounded: true, tag: 'psupport', host: it.host } as typeof a.occurrences[number]); }
  });
  s.notify(`${out.length} soporte(s) en ${runs} tramo(s)${skipped ? ` · ${skipped} inclinado(s) sin soporte` : ''} (vanos ASME B31.1 / MSS SP-58 × ${o.factor})`);
  return out.length;
}

/** Aísla las tuberías con el espesor RITE según su Ø exterior, la temperatura del fluido y el emplazamiento */
export function insulatePipes(T: number, where: 'int' | 'ext', lam: number, type: InsType, scope?: string[]) {
  const s = S(); let n = 0;
  s.commitAsm((a) => {
    for (const o of a.occurrences) {
      if (o.tag || o.suppressed || (scope && !scope.includes(o.id))) continue;
      const od = pipeOD(o.part); if (!od) continue;
      const e0 = riteE(od, T, where).e, e = riteLambda(od, e0, lam);
      o.ins = { e, type }; n++;
    }
  });
  s.notify(`Aislamiento RITE en ${n} pieza(s) de tubería (${T} °C, ${where === 'int' ? 'interior' : 'exterior'}, λ ${String(lam).replace('.', ',')})`);
}
/** Ø exterior de una pieza de tubería (tubo, codo, accesorio) o 0 */
export function pipeOD(pid: string): number {
  const d = S().docData(pid) as PD | null; if (!d) return 0;
  if (d.pipeSpec && d.pipeSpec.kind !== 'flange') return pipeOd({ norm: d.pipeSpec.norm }, d.pipeSpec.size);
  if (d.xpipe) return d.xpipe.od;
  return 0;
}
/** Medición de tuberías aisladas: metros por Ø y espesor */
export function pipeInsTakeoff() {
  const s = S(); const rows = new Map<string, { od: number; e: number; m: number; n: number; m2: number; m3: number }>();
  for (const o of s.asm.occurrences) {
    if (o.tag || o.suppressed || !o.ins) continue; const od = pipeOD(o.part); if (!od) continue;
    const r = pipeRun(o.part); const L = r ? r.L : pipeFitLen(o.part, od);
    const k = `${od}|${o.ins.e}`; const row = rows.get(k) ?? rows.set(k, { od, e: o.ins.e, m: 0, n: 0, m2: 0, m3: 0 }).get(k)!;
    row.n++; row.m += L / 1000; row.m2 += Math.PI * (od + 2 * o.ins.e) * L / 1e6; row.m3 += Math.PI / 4 * ((od + 2 * o.ins.e) ** 2 - od ** 2) * L / 1e9;
  }
  return [...rows.values()].sort((a, b) => a.od - b.od || a.e - b.e);
}
/** longitud equivalente de un accesorio (eje) */
function pipeFitLen(pid: string, od: number) {
  const d = S().docData(pid) as PD | null; const P = (n: string) => { const p = d?.parameters.find((x) => x.name === n); return p ? parseFloat(p.expr) : NaN; };
  const R = P('R'), ang = P('ang'); if (R > 0 && ang > 0) return R * ang * Math.PI / 180;
  return 1.5 * od;
}
