// Resultados FEM en el visor (pieza y ensamblaje): malla coloreada por tensión, desplazamiento o forma modal animada.
import * as THREE from 'three';
import type { FemState, State } from '../core/store';
import { femColor } from './FemPanel';
import { MATERIALS, type V3 } from '../core/doc';
import type { MeshData } from '../core/cadClient';
import { xfPoint, q as Q } from '../core/asm';
import { elastic } from './FemPanel';

let animTimer: ReturnType<typeof setInterval> | null = null;
export const stopFemAnim = () => { if (animTimer) { clearInterval(animTimer); animTimer = null; } };

/** Malla coloreada de los resultados (o null si no hay). request: repinta el visor (animación de modos). */
export function femResultMesh(fem: FemState, request: () => void): THREE.Mesh | null {
  stopFemAnim();
  const r = fem.res; if (!r) return null;
  const g = new THREE.BufferGeometry();
  const base = r.disp3.vertices;
  const pos = new THREE.BufferAttribute(Float32Array.from(base), 3);
  g.setAttribute('position', pos);
  g.setAttribute('normal', new THREE.BufferAttribute(r.disp3.normals, 3));
  g.setIndex(new THREE.BufferAttribute(r.disp3.triangles, 1));
  let vals: Float32Array, mx: number;
  const mode = fem.type === 'modal' && r.modes?.length ? r.modes[Math.min(fem.modeSel ?? 0, r.modes.length - 1)] : null;
  if (mode) { vals = mode.mag; mx = 1; }
  else { vals = fem.show === 'vm' ? r.vm : r.disp; mx = (fem.show === 'vm' ? r.vmMax : r.dispMax) || 1; }
  const col = new Float32Array(vals.length * 3);
  for (let i = 0; i < vals.length; i++) { const c = femColor(vals[i] / mx); col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const cm = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.85, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
  cm.raycast = () => {};
  // forma modal animada: amplitud = % de la diagonal del modelo
  if (mode && fem.anim !== false) {
    let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < base.length; i += 3) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], base[i + k]); hi[k] = Math.max(hi[k], base[i + k]); }
    const amp = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) * (fem.amp ?? 0.06);
    const arr = pos.array as Float32Array, vec = mode.vec, t0 = performance.now();
    animTimer = setInterval(() => {
      if (!cm.parent) { stopFemAnim(); return; }
      const s = Math.sin(((performance.now() - t0) / 1000) * Math.PI * 1.2) * amp;
      for (let i = 0; i < arr.length; i++) arr[i] = base[i] + vec[i] * s;
      pos.needsUpdate = true; request();
    }, 40);
  }
  return cm;
}

/** Malla del ensamblaje en coordenadas globales para FEM: caras numeradas por componente (desfase por componente) y cuerpos con su material. */
export function asmFemMesh(s: State): { mesh: MeshData; off: Map<string, number>; bodies: { start: number; count: number; E: number; rho: number; occ: string }[] } | null {
  const r = s.asmResult; if (!r) return null;
  const occs = (r.view?.occurrences ?? s.asm.occurrences) as { id: string; part: string; suppressed?: boolean; hidden?: boolean; tag?: string; xf: { pos: V3; quat: [number, number, number, number] } }[];
  const V: number[] = [], N: number[] = [], T: number[] = [], FG: { start: number; count: number; faceId: number }[] = [];
  const off = new Map<string, number>(), bodies: { start: number; count: number; E: number; rho: number; occ: string }[] = [];
  for (const o of occs) {
    if (o.suppressed || o.hidden || o.tag === 'insulation' || o.tag === 'support' || o.tag === 'psupport') continue;
    const m = r.occCut?.[o.id]?.mesh ?? r.parts[o.part]?.mesh; if (!m) continue;
    const x = r.xf[o.id] ?? o.xf;
    const v0 = V.length / 3, t0 = T.length;
    for (let i = 0; i < m.vertices.length; i += 3) { const p = xfPoint(x, [m.vertices[i], m.vertices[i + 1], m.vertices[i + 2]]); V.push(p[0], p[1], p[2]); const n = Q.rotate(x.quat, [m.normals[i], m.normals[i + 1], m.normals[i + 2]]); N.push(n[0], n[1], n[2]); }
    for (let i = 0; i < m.triangles.length; i++) T.push(m.triangles[i] + v0);
    off.set(o.id, FG.length);
    for (const gr of m.faceGroups) FG.push({ start: gr.start + t0, count: gr.count, faceId: (gr as { faceId?: number }).faceId ?? 0 });
    const doc = s.docData(o.part) as { iProperties?: { material?: string } } | null, mat = doc?.iProperties?.material ?? '';
    bodies.push({ start: t0, count: m.triangles.length, E: elastic(mat).E, rho: MATERIALS.find((x2) => x2.name === mat)?.density ?? 7850, occ: o.id });
  }
  if (!T.length) return null;
  return { mesh: { vertices: new Float32Array(V), normals: new Float32Array(N), triangles: new Uint32Array(T), faceGroups: FG, lines: new Float32Array(), edgeGroups: [] } as unknown as MeshData, off, bodies };
}

/** Desfase de numeración de caras de cada componente (mismo orden que asmFemMesh) */
export function asmFemOffsets(s: State): Map<string, number> {
  const r = s.asmResult, off = new Map<string, number>(); if (!r) return off;
  const occs = (r.view?.occurrences ?? s.asm.occurrences) as { id: string; part: string; suppressed?: boolean; hidden?: boolean; tag?: string }[];
  let n = 0;
  for (const o of occs) {
    if (o.suppressed || o.hidden || o.tag === 'insulation' || o.tag === 'support' || o.tag === 'psupport') continue;
    const m = r.occCut?.[o.id]?.mesh ?? r.parts[o.part]?.mesh; if (!m) continue;
    off.set(o.id, n); n += m.faceGroups.length;
  }
  return off;
}
