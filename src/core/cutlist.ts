// Lista de cortes de estructura (soldadura / Frame Generator): barras agrupadas por perfil, longitud, ángulos y material.
import { v3, type V3, MATERIALS } from './doc';
import { memberFrame, type AsmDoc, type FrameMember } from './asm';
import { getProfile, profileHalf, profileLabel } from './catalog';
import { sectionProps } from './frame3d';

export interface CutRow { item: number; qty: number; profile: string; lAxis: number; lMax: number; a1: number; a2: number; material: string; mass: number; ids: string[] }

const closest = (a: V3, d: V3, p: V3): V3 => v3.add(a, v3.mul(d, v3.dot(v3.sub(p, a), d)));

/** Longitud por el eje, longitud máxima (punta larga) y ángulos de corte (0 = recto) de una barra. */
export function memberCut(m: FrameMember, all: FrameMember[], ev: (s: string) => number): { lAxis: number; lMax: number; ang: [number, number] } {
  const p = getProfile(m.family, m.size), [hx, hy] = profileHalf(p);
  const fr = memberFrame(m.a, m.b, ev(m.rot || '0'));
  // parámetros de inicio y fin a lo largo del eje (desde a)
  const s = [-(ev(m.ext[0] || '0') || 0), fr.len + (ev(m.ext[1] || '0') || 0)];
  const ang: [number, number] = [0, 0], over = [0, 0];
  const halfAlong = (n: V3) => { const d = v3.sub(n, v3.mul(fr.z, v3.dot(n, fr.z))), l = v3.len(d); if (l < 1e-9) return 0; const u = v3.mul(d, 1 / l); return Math.abs(v3.dot(u, fr.x)) * hx + Math.abs(v3.dot(u, fr.y)) * hy; };
  m.ends.forEach((e, i) => {
    if (e.type === 'none') return;
    const P = i === 0 ? m.a : m.b, other = all.find((x) => x.id === e.other); if (!other) return;
    const gap = ev(e.gap || '0') || 0;
    const ofr = memberFrame(other.a, other.b, ev(other.rot || '0'));
    let n: V3, Q: V3;
    if (e.type === 'miter') {
      const near = (q: V3) => v3.len(v3.sub(q, P)) < 1e-3; if (!near(other.a) && !near(other.b)) return;
      const away = i === 0 ? fr.z : v3.mul(fr.z, -1), u2 = near(other.a) ? ofr.z : v3.mul(ofr.z, -1);
      n = v3.norm(v3.sub(away, u2)); if (v3.dot(away, n) < 0) n = v3.mul(n, -1);
      Q = v3.add(P, v3.mul(n, gap / 2));
    } else {
      const shiftO = v3.add(v3.mul(ofr.x, ev(other.offX || '0') || 0), v3.mul(ofr.y, ev(other.offY || '0') || 0));
      const C = closest(v3.add(other.a, shiftO), ofr.z, P), far = i === 0 ? m.b : m.a, toFar = v3.sub(far, C);
      const [ox, oy] = profileHalf(getProfile(other.family, other.size));
      const cands: [V3, number][] = [[ofr.x, ox], [v3.mul(ofr.x, -1), ox], [ofr.y, oy], [v3.mul(ofr.y, -1), oy]];
      const [n0, half] = cands.reduce((b, c) => (v3.dot(c[0], toFar) > v3.dot(b[0], toFar) ? c : b));
      n = n0; Q = v3.add(C, v3.mul(n0, half + gap));
    }
    const zn = v3.dot(fr.z, n); if (Math.abs(zn) < 1e-6) return;
    s[i] = v3.dot(v3.sub(Q, m.a), n) / zn;
    const th = Math.acos(Math.min(1, Math.abs(zn)));
    ang[i] = Math.round((th * 180) / Math.PI * 10) / 10;
    over[i] = halfAlong(n) * Math.tan(th);
  });
  const lAxis = s[1] - s[0];
  return { lAxis, lMax: lAxis + over[0] + over[1], ang };
}

const dens = (mat: string) => (MATERIALS.find((x) => x.name === mat)?.density ?? 7850);

export function cutList(asm: AsmDoc, ev: (s: string) => number): CutRow[] {
  const groups = new Map<string, CutRow>();
  for (const m of asm.frames ?? []) {
    if (m.suppressed) continue;
    let c; try { c = memberCut(m, asm.frames, ev); } catch { continue; }
    const r1 = (x: number) => Math.round(x * 2) / 2;
    const a = [...c.ang].sort((x, y) => y - x);
    const key = `${m.family}|${m.size}|${r1(c.lMax)}|${r1(c.lAxis)}|${a.join('/')}|${m.material}`;
    let A = 0; try { A = sectionProps(getProfile(m.family, m.size)).A; } catch { /* */ }
    const mass = A * c.lAxis * 1e-9 * dens(m.material);
    const g = groups.get(key);
    if (g) { g.qty++; g.mass += mass; g.ids.push(m.id); }
    else groups.set(key, { item: 0, qty: 1, profile: profileLabel(m.family, m.size), lAxis: r1(c.lAxis), lMax: r1(c.lMax), a1: a[0], a2: a[1], material: m.material, mass, ids: [m.id] });
  }
  const rows = [...groups.values()].sort((x, y) => x.profile.localeCompare(y.profile) || y.lMax - x.lMax);
  rows.forEach((r, i) => (r.item = i + 1));
  return rows;
}
