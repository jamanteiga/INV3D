/// <reference lib="webworker" />
// Núcleo geométrico: OpenCascade (vía replicad) ejecutándose fuera del hilo de la interfaz.
import opencascade from 'replicad-opencascadejs';
import {
  setOC, draw, importSTEP, exportSTEP, compoundShapes, drawProjection, ProjectionCamera, drawRectangle, Plane,
  measureShapeVolumeProperties, measureShapeSurfaceProperties,
} from 'replicad';
import type { Shape3D } from 'replicad';
import { v3, MATERIALS, type PartDoc, type V3 } from '../core/doc';
import type { AsmDoc } from '../core/asm';
import { buildPart, faceSig, flatPattern, ensureFont, type FeatStatus } from './part';
import { buildAsmGeometry, xfShape, cutHolesLocal } from './asm';
import { spiralOf, spiralPts, type SpiralDef } from '../core/spiralviz';
import { xfPoint } from '../core/asm';

let ready: Promise<void> | null = null;
let ocBase = '';
let lastPart: Shape3D | null = null;
let lastSurf: Shape3D | null = null;
let lastAsm: { shape: Shape3D; name: string; id?: string; xf?: import('../core/asm').Xform; spiral?: SpiralDef | null }[] = [];

async function loadWasm(): Promise<ArrayBuffer> {
  const base = new URL(ocBase || './oc/', self.location.href);
  const man = await (await fetch(new URL('manifest.json', base))).json() as { size: number; parts: string[] };
  const out = new Uint8Array(man.size);
  let off = 0, done = 0;
  const bufs = await Promise.all(man.parts.map(async (p) => {
    const b = new Uint8Array(await (await fetch(new URL(p, base))).arrayBuffer());
    done++; post({ type: 'progress', value: done / man.parts.length });
    return b;
  }));
  for (const b of bufs) { out.set(b, off); off += b.length; }
  return out.buffer;
}

function init() {
  ready ??= (async () => {
    const wasmBinary = await loadWasm();
    const OC = await (opencascade as unknown as (o: object) => Promise<unknown>)({ wasmBinary });
    setOC(OC as never);
  })();
  return ready;
}

const post = (m: unknown, transfer: Transferable[] = []) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m, transfer);

export function hashStr(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return (h >>> 0).toString(36) + s.length.toString(36);
}

function meshShape(shape: Shape3D, fine = false) {
  // Tolerancia de cuerda relativa al tamaño (mín. 0,005 mm) y angular de 0,06 rad (≈3,4°): curvas lisas
  let diag = 100;
  try { const b = shape.boundingBox.bounds; diag = Math.hypot(b[1][0] - b[0][0], b[1][1] - b[0][1], b[1][2] - b[0][2]) || 100; } catch { /* sin caja */ }
  const tol = Math.max(0.005, Math.min(fine ? 0.02 : 0.04, diag / 6000));
  const faces = shape.mesh({ tolerance: tol, angularTolerance: 0.06 });
  const edges = shape.meshEdges({ tolerance: tol, angularTolerance: 0.06 });
  const vertices = new Float32Array(faces.vertices);
  const normals = new Float32Array(faces.normals);
  const triangles = new Uint32Array(faces.triangles);
  const lines = new Float32Array(edges.lines);
  return {
    mesh: { vertices, normals, triangles, faceGroups: faces.faceGroups, lines, edgeGroups: edges.edgeGroups },
    transfer: [vertices.buffer, normals.buffer, triangles.buffer, lines.buffer] as Transferable[],
  };
}

function props(shape: Shape3D) {
  try {
    const vp = measureShapeVolumeProperties(shape);
    const sp = measureShapeSurfaceProperties(shape);
    const bb = shape.boundingBox;
    const c = vp.centerOfMass;
    let bodies = 1; try { bodies = ((shape as any).solids?.length) || 1; } catch { /* */ }
    let bodyList: { volume: number; cog: V3 }[] | undefined;
    if (bodies > 1) try { bodyList = ((shape as any).solids as Shape3D[]).map((so) => { const p = measureShapeVolumeProperties(so); const cc = p.centerOfMass; const r = { volume: p.volume, cog: [cc[0], cc[1], cc[2]] as V3 }; p.delete?.(); return r; }); } catch { /* */ }
    const out = { volume: vp.volume, area: sp.area, cog: [c[0], c[1], c[2]] as V3, bbox: [bb.bounds[0], bb.bounds[1]] as [V3, V3], bodies, bodyList };
    vp.delete?.(); sp.delete?.();
    return out;
  } catch { return null; }
}

// ---- Caché de piezas por contenido ----
interface PartEntry { shape: Shape3D | null; status: Record<string, FeatStatus>; props: ReturnType<typeof props>; surfaces?: Shape3D | null; owners?: Map<string, string> }
const partCache = new Map<string, PartEntry>();
async function getPart(doc: PartDoc): Promise<{ key: string; entry: PartEntry }> {
  const key = hashStr(JSON.stringify(doc.bodyHide || doc.bodyNames ? { ...doc, bodyHide: undefined, bodyNames: undefined } : doc));
  let entry = partCache.get(key);
  if (!entry) {
    const b = await buildPart(doc);
    entry = { shape: b.shape, status: b.status, props: b.shape ? props(b.shape) : null, surfaces: b.surfaces, owners: b.owners };
    partCache.set(key, entry);
    if (partCache.size > 60) partCache.delete(partCache.keys().next().value!);
  }
  return { key, entry };
}

/** Longitud de corte de una barra: extensión de sus vértices sobre el eje. */
function extentAlong(mesh: { vertices: Float32Array }, axis: V3): number {
  let lo = Infinity, hi = -Infinity;
  const v = mesh.vertices;
  for (let i = 0; i < v.length; i += 3) { const d = v[i] * axis[0] + v[i + 1] * axis[1] + v[i + 2] * axis[2]; if (d < lo) lo = d; if (d > hi) hi = d; }
  return hi - lo;
}

async function regenAsm(asm: AsmDoc, parts: Record<string, PartDoc>, have: string[]) {
  const t0 = performance.now();
  const transfer: Transferable[] = [];
  const known = new Set(have);
  const outParts: Record<string, { key: string; mesh?: unknown; props: unknown; ok: boolean; error?: string }> = {};
  const shapes: Record<string, Shape3D | null> = {};
  for (const [id, doc] of Object.entries(parts)) {
    const { key, entry } = await getPart(doc);
    shapes[id] = entry.shape;
    const bad = Object.values(entry.status).find((s) => !s.ok);
    const rec: (typeof outParts)[string] = { key, props: entry.props, ok: !bad, error: bad?.error };
    if (entry.shape && !known.has(key)) { const m = meshShape(entry.shape); rec.mesh = m.mesh; transfer.push(...m.transfer); }
    outParts[id] = rec;
  }
  const g = buildAsmGeometry(asm);
  const allHoles = asm.bolts.filter((b) => b.cutHoles && !b.suppressed).flatMap((b) => g.bolts.find((x) => x.id === b.id)?.holes ?? []);
  const occCut: Record<string, unknown> = {};
  lastAsm = [];
  for (const o of asm.occurrences) {
    if (o.suppressed) continue;
    const base = shapes[o.part];
    if (!base) continue;
    const xf = g.xf[o.id];
    let local = base;
    if (allHoles.length) {
      try {
        const cut = cutHolesLocal(base, xf, allHoles);
        if (cut) { local = cut; const m = meshShape(cut); occCut[o.id] = { mesh: m.mesh, props: props(cut) }; transfer.push(...m.transfer); }
      } catch { /* sin taladros */ }
    }
    lastAsm.push({ shape: xfShape(local, xf), name: o.name, id: o.id, xf, spiral: spiralOf(parts[o.part]) });
  }
  const members = g.members.map((m) => {
    const mm = meshShape(m.shape);
    transfer.push(...mm.transfer);
    const fr = asm.frames.find((f) => f.id === m.id)!;
    const axis = v3.norm(v3.sub(fr.b, fr.a));
    const p = props(m.shape);
    lastAsm.push({ shape: m.shape, name: fr.name, id: m.id });
    return { id: m.id, mesh: mm.mesh, length: extentAlong(mm.mesh, axis), cutAngles: m.cutAngles, volume: p?.volume ?? 0 };
  });
  const welds = g.welds.map((w) => {
    const mm = meshShape(w.shape); transfer.push(...mm.transfer);
    lastAsm.push({ shape: w.shape, name: asm.welds.find((x) => x.id === w.id)?.name ?? 'Cordón' });
    return { id: w.id, mesh: mm.mesh, length: w.length, area: w.area };
  });
  const bolts = g.bolts.map((b) => {
    const mm = meshShape(b.shape); transfer.push(...mm.transfer);
    lastAsm.push({ shape: b.shape, name: asm.bolts.find((x) => x.id === b.id)?.name ?? 'Tornillería' });
    return { id: b.id, mesh: mm.mesh, length: b.length, count: b.count };
  });
  return {
    result: {
      parts: outParts, xf: g.xf, occCut, members, welds, bolts,
      errors: { ...g.jointErrors, ...g.memberErrors, ...g.weldErrors, ...g.boltErrors },
      ms: performance.now() - t0,
    },
    transfer,
  };
}

async function sourceShape(src: { kind: 'part'; doc: PartDoc } | { kind: 'asm'; asm: AsmDoc; parts: Record<string, PartDoc> }): Promise<Shape3D> {
  if (src.kind === 'part') {
    const { entry } = await getPart(src.doc);
    if (!entry.shape) throw new Error('La pieza no tiene sólido');
    return entry.shape;
  }
  await regenAsm(src.asm, src.parts, []);
  if (!lastAsm.length) throw new Error('El ensamblaje está vacío');
  return compoundShapes(lastAsm.map((x) => x.shape.clone() as Shape3D)) as unknown as Shape3D;
}


// ---------- Siluetas y aristas de superficies libres (solevadas, B-spline, desfases) ----------
// El HLR exacto de OpenCascade no siempre da el contorno aparente de estas caras (p. ej. transiciones de chapa):
// se calcula aquí sobre su mallado (cambio de signo de n·dirección) con ocultación por la malla de todo el modelo.
const segDist = (p: number[], A: number[], B: number[]) => { const dx = B[0] - A[0], dy = B[1] - A[1], L2 = dx * dx + dy * dy, t = L2 > 0 ? Math.max(0, Math.min(1, ((p[0] - A[0]) * dx + (p[1] - A[1]) * dy) / L2)) : 0; return Math.hypot(A[0] + dx * t - p[0], A[1] + dy * t - p[1]); };
/** Punto de un triángulo (proyectado, con profundidad) más cercano en 2D a p; devuelve [u, v, z] */
function closestInTri(p: number[], a: number[], b: number[], c: number[]): number[] {
  const den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]);
  if (Math.abs(den) > 1e-12) {
    const l1 = ((b[1] - c[1]) * (p[0] - c[0]) + (c[0] - b[0]) * (p[1] - c[1])) / den, l2 = ((c[1] - a[1]) * (p[0] - c[0]) + (a[0] - c[0]) * (p[1] - c[1])) / den, l3 = 1 - l1 - l2;
    if (l1 >= 0 && l2 >= 0 && l3 >= 0) return [p[0], p[1], l1 * a[2] + l2 * b[2] + l3 * c[2]];
  }
  let best: number[] = a, bd = Infinity;
  for (const [A, B] of [[a, b], [b, c], [c, a]]) {
    const dx = B[0] - A[0], dy = B[1] - A[1], L2 = dx * dx + dy * dy, t = L2 > 0 ? Math.max(0, Math.min(1, ((p[0] - A[0]) * dx + (p[1] - A[1]) * dy) / L2)) : 0;
    const q = [A[0] + dx * t, A[1] + dy * t, A[2] + (B[2] - A[2]) * t], d = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (d < bd) { bd = d; best = q; }
  }
  return best;
}
/** Encadena tramos 2D contiguos en polilíneas SVG (Y hacia abajo, como replicad) */
function chainSegs(L: number[][][]): string[] {
  const key = (p: number[]) => `${Math.round(p[0] * 20)},${Math.round(p[1] * 20)}`;
  const used = new Uint8Array(L.length), byKey = new Map<string, number[]>();
  L.forEach((s2, i) => { for (const p of s2) { const kk = key(p); (byKey.get(kk) ?? byKey.set(kk, []).get(kk)!).push(i); } });
  const res: string[] = [];
  for (let i = 0; i < L.length; i++) {
    if (used[i]) continue; used[i] = 1; const pl = [L[i][0], L[i][1]];
    for (const end of [1, 0]) for (;;) {
      const tip = end ? pl[pl.length - 1] : pl[0]; const nx = (byKey.get(key(tip)) ?? []).find((j) => !used[j]); if (nx === undefined) break;
      used[nx] = 1; const s2 = L[nx]; const other = key(s2[0]) === key(tip) ? s2[1] : s2[0];
      if (end) pl.push(other); else pl.unshift(other);
    }
    if (pl.length >= 2) res.push('M ' + pl.map((p) => `${p[0].toFixed(3)} ${(-p[1]).toFixed(3)}`).join(' L '));
  }
  return res;
}
function occluder(shape: Shape3D, dir: V3, x: V3, up: V3, c: V3) {
  let m: { vertices: number[]; triangles: number[] };
  try { m = (shape as any).mesh({ tolerance: 0.3, angularTolerance: 0.15 }); } catch { return null; }
  const P = (p: number[]) => { const d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]]; return [d[0] * x[0] + d[1] * x[1] + d[2] * x[2], d[0] * up[0] + d[1] * up[1] + d[2] * up[2], -(d[0] * dir[0] + d[1] * dir[1] + d[2] * dir[2])]; };
  // malla de ocultación en coordenadas de la vista, con rejilla 2D
  const V = m.vertices, T = m.triangles, nv = V.length / 3, Q = new Float64Array(nv * 3);
  let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity;
  for (let i = 0; i < nv; i++) { const q = P([V[3 * i], V[3 * i + 1], V[3 * i + 2]]); Q[3 * i] = q[0]; Q[3 * i + 1] = q[1]; Q[3 * i + 2] = q[2]; u0 = Math.min(u0, q[0]); u1 = Math.max(u1, q[0]); v0 = Math.min(v0, q[1]); v1 = Math.max(v1, q[1]); }
  const N = 96, gw = (u1 - u0) / N || 1, gh = (v1 - v0) / N || 1, grid: number[][] = Array.from({ length: N * N }, () => []);
  const cell = (u: number, v: number) => [Math.min(N - 1, Math.max(0, Math.floor((u - u0) / gw))), Math.min(N - 1, Math.max(0, Math.floor((v - v0) / gh)))];
  for (let t = 0; t < T.length; t += 3) {
    const a = T[t], b = T[t + 1], d = T[t + 2];
    const [i0, j0] = cell(Math.min(Q[3 * a], Q[3 * b], Q[3 * d]), Math.min(Q[3 * a + 1], Q[3 * b + 1], Q[3 * d + 1]));
    const [i1, j1] = cell(Math.max(Q[3 * a], Q[3 * b], Q[3 * d]), Math.max(Q[3 * a + 1], Q[3 * b + 1], Q[3 * d + 1]));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) grid[j * N + i].push(t);
  }
  const tol = 0.6 + 0.002 * Math.max(u1 - u0, v1 - v0);
  const hidden = (q: number[]) => {
    const [i, j] = cell(q[0], q[1]);
    for (const t of grid[j * N + i]) {
      const a = 3 * T[t], b = 3 * T[t + 1], d = 3 * T[t + 2];
      const x1 = Q[a], y1 = Q[a + 1], x2 = Q[b], y2 = Q[b + 1], x3 = Q[d], y3 = Q[d + 1];
      const den = (y2 - y3) * (x1 - x3) + (x3 - x2) * (y1 - y3); if (Math.abs(den) < 1e-12) continue;
      const l1 = ((y2 - y3) * (q[0] - x3) + (x3 - x2) * (q[1] - y3)) / den, l2 = ((y3 - y1) * (q[0] - x3) + (x1 - x3) * (q[1] - y3)) / den, l3 = 1 - l1 - l2;
      if (l1 < -1e-6 || l2 < -1e-6 || l3 < -1e-6) continue;
      if (l1 * Q[a + 2] + l2 * Q[b + 2] + l3 * Q[d + 2] > q[2] + tol) return true;
    }
    return false;
  };
  return { P, hidden };
}
const ANALYTIC = new Set(['PLANE', 'CYLINDRE', 'CONE', 'SPHERE', 'TORUS']);
function freeformLines(shape: Shape3D, dir: V3, x: V3, up: V3, c: V3): { vis: string[]; hid: string[] } {
  const out = { vis: [] as string[], hid: [] as string[] };
  let faces: any[] = [];
  try { faces = (shape as any).faces as any[]; } catch { return out; }
  const cx = faces.filter((f) => { try { return !ANALYTIC.has(f.geomType); } catch { return false; } });
  if (!cx.length) return out;
  const oc = occluder(shape, dir, x, up, c); if (!oc) return out;
  const { P, hidden } = oc;
  const segs: { vis: number[][][]; hid: number[][][] } = { vis: [], hid: [] };
  const addSeg = (A: number[], B: number[]) => { const M = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2]; (hidden(M) ? segs.hid : segs.vis).push([A, B]); };
  const seenE = new Set<number>();
  for (const f of cx) {
    // contorno aparente
    let tr: { vertices: number[]; trianglesIndexes: number[]; verticesNormals: number[] } | null = null;
    try { tr = f.triangulation(); } catch { tr = null; }
    if (tr) {
      const fv = tr.vertices, fn = tr.verticesNormals, ti = tr.trianglesIndexes, k = fv.length / 3;
      const sg = new Float64Array(k); for (let i = 0; i < k; i++) sg[i] = fn[3 * i] * dir[0] + fn[3 * i + 1] * dir[1] + fn[3 * i + 2] * dir[2];
      const pt = (i: number) => [fv[3 * i], fv[3 * i + 1], fv[3 * i + 2]];
      const cross = (i: number, j: number) => { const t = sg[i] / (sg[i] - sg[j]); const a = pt(i), b = pt(j); return P([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); };
      for (let t = 0; t < ti.length; t += 3) {
        const ids = [ti[t], ti[t + 1], ti[t + 2]], pts: number[][] = [];
        for (let e = 0; e < 3; e++) { const i = ids[e], j = ids[(e + 1) % 3]; if ((sg[i] > 0) !== (sg[j] > 0)) pts.push(cross(i, j)); }
        if (pts.length === 2) addSeg(pts[0], pts[1]);
      }
    }
    // aristas de la cara (el HLR puede omitirlas)
    let edges: any[] = []; try { edges = f.edges; } catch { edges = []; }
    for (const e of edges) {
      let h = 0; try { h = e.hashCode; } catch { /* */ } if (h && seenE.has(h)) continue; if (h) seenE.add(h);
      const n = 24; let prev: number[] | null = null;
      for (let i = 0; i <= n; i++) { let q: number[]; try { const v = e.pointAt(i / n); q = P([v.x, v.y, v.z]); } catch { prev = null; continue; } if (prev) addSeg(prev, q); prev = q; }
    }
  }
  // encadena tramos contiguos en polilíneas SVG (Y hacia abajo, como replicad)
  const chain = (L: number[][][]) => {
    const key = (p: number[]) => `${Math.round(p[0] * 20)},${Math.round(p[1] * 20)}`;
    const used = new Uint8Array(L.length), byKey = new Map<string, number[]>();
    L.forEach((s2, i) => { for (const p of s2) { const kk = key(p); (byKey.get(kk) ?? byKey.set(kk, []).get(kk)!).push(i); } });
    const res: string[] = [];
    for (let i = 0; i < L.length; i++) {
      if (used[i]) continue; used[i] = 1; const pl = [L[i][0], L[i][1]];
      for (const end of [1, 0]) {
        for (;;) {
          const tip = end ? pl[pl.length - 1] : pl[0]; const nx = (byKey.get(key(tip)) ?? []).find((j) => !used[j]); if (nx === undefined) break;
          used[nx] = 1; const s2 = L[nx]; const other = key(s2[0]) === key(tip) ? s2[1] : s2[0];
          if (end) pl.push(other); else pl.unshift(other);
        }
      }
      if (pl.length >= 2) res.push('M ' + pl.map((p) => `${p[0].toFixed(3)} ${(-p[1]).toFixed(3)}`).join(' L '));
    }
    return res;
  };
  out.vis = chain(segs.vis); out.hid = chain(segs.hid);
  return out;
}

const projCache = new Map<string, unknown>();

self.onmessage = async (ev: MessageEvent) => {
  const { id, type } = ev.data;
  if (ev.data.ocBase) ocBase = ev.data.ocBase;
  try {
    await init();
    if (type === 'init') return post({ id, ok: true });
    if ((type === 'regen' || type === 'asm' || type === 'project' || type === 'flat') && JSON.stringify(ev.data).includes('"type":"text"')) {
      try { await ensureFont(new URL(ocBase || './oc/', self.location.href).href); } catch { /* sin tipografía */ }
    }
    if (type === 'regen') {
      const t0 = performance.now();
      const doc = ev.data.doc as PartDoc;
      let shape: Shape3D | null, status: Record<string, FeatStatus>, surfaces: Shape3D | null, owners: Map<string, string> | undefined;
      if (ev.data.upTo !== undefined) { const b = await buildPart(doc, ev.data.upTo); shape = b.shape; status = b.status; surfaces = b.surfaces; owners = b.owners; }
      else { const { entry } = await getPart(doc); shape = entry.shape; status = entry.status; surfaces = entry.surfaces ?? null; owners = entry.owners; }
      if (!ev.data.preview) { lastPart = shape; lastSurf = surfaces; }
      let surfMesh: unknown = null; const transfer: Transferable[] = [];
      if (surfaces) { try { const sm = meshShape(surfaces); surfMesh = sm.mesh; transfer.push(...sm.transfer); } catch { /* sin malla */ } }
      if (!shape) return post({ id, ok: true, result: { mesh: null, surfMesh, status, props: null, ms: performance.now() - t0 } }, transfer);
      // multicuerpo: los cuerpos ocultos no se dibujan
      let vis: Shape3D = shape;
      if (doc.bodyHide?.length) { try { const so = ((shape as any).solids ?? [shape]) as Shape3D[]; const keep = so.filter((_, i) => !doc.bodyHide!.includes(i)); if (keep.length && keep.length < so.length) vis = compoundShapes(keep.map((k) => k.clone())) as unknown as Shape3D; } catch { /* */ } }
      const { mesh, transfer: tr } = meshShape(vis);
      // operación que creó cada cara (por grupo de caras de la malla)
      let faceFeat: string[] | undefined;
      if (owners && !ev.data.preview) { try {
        // faceId de la malla = hashCode de la cara
        const byHash = new Map<number, string>(); for (const fc of (shape as any).faces) byHash.set(fc.hashCode, owners.get(faceSig(fc)) ?? '');
        faceFeat = mesh.faceGroups.map((g: { faceId: number }) => byHash.get(g.faceId) ?? '');
      } catch { /* sin caras */ } }
      return post({ id, ok: true, result: { mesh, surfMesh, status, props: props(shape), ms: performance.now() - t0, faceFeat } }, [...transfer, ...tr]);
    }
    if (type === 'asm') {
      const { result, transfer } = await regenAsm(ev.data.asm, ev.data.parts, ev.data.have ?? []);
      return post({ id, ok: true, result }, transfer);
    }
    if (type === 'exportSTEP' || type === 'exportSTL') {
      let shape: Shape3D;
      if (ev.data.target === 'asm') {
        if (!lastAsm.length) throw new Error('El ensamblaje está vacío');
        if (type === 'exportSTEP') return post({ id, ok: true, result: await exportSTEP(lastAsm.map((x) => ({ shape: x.shape, name: x.name }))).text() });
        shape = compoundShapes(lastAsm.map((x) => x.shape.clone() as Shape3D)) as unknown as Shape3D;
      } else {
        if (!lastPart && !lastSurf) throw new Error('No hay sólido que exportar');
        shape = lastPart && lastSurf ? compoundShapes([lastPart, lastSurf]) as unknown as Shape3D : (lastPart ?? lastSurf)!;
      }
      if (type === 'exportSTEP') return post({ id, ok: true, result: await shape.blobSTEP().text() });
      const buf = await shape.blobSTL({ binary: true, tolerance: 0.02, angularTolerance: 5 } as any).arrayBuffer();
      return post({ id, ok: true, result: buf }, [buf]);
    }
    if (type === 'meshItems') {
      // Mallas por elemento (coordenadas globales) para exportar a IFC
      const items = ev.data.target === 'asm' ? lastAsm : (lastPart ? [{ shape: lastPart, name: 'Pieza', id: 'part' }] : []);
      if (!items.length) throw new Error('No hay sólidos que exportar');
      const out: { name: string; id?: string; vertices: Float32Array; triangles: Uint32Array }[] = [];
      const tr: Transferable[] = [];
      for (const it of items) {
        try {
          const f = it.shape.mesh({ tolerance: 0.1, angularTolerance: 0.2 });
          const vertices = new Float32Array(f.vertices), triangles = new Uint32Array(f.triangles);
          out.push({ name: it.name, id: it.id, vertices, triangles }); tr.push(vertices.buffer, triangles.buffer);
        } catch { /* elemento sin malla */ }
      }
      return post({ id, ok: true, result: out }, tr);
    }
    if (type === 'checkSTEP') {
      const s = await importSTEP(new Blob([ev.data.text])) as Shape3D;
      return post({ id, ok: true, result: { bbox: s.boundingBox.bounds, solids: s.solids.length } });
    }
    if (type === 'splitSTEP') {
      const s = await importSTEP(new Blob([ev.data.text])) as Shape3D;
      const solids = s.solids;
      if (!solids.length) throw new Error('El STEP no contiene sólidos');
      const out: string[] = [];
      for (const so of solids) out.push(await exportSTEP([{ shape: so }]).text());
      return post({ id, ok: true, result: out });
    }
    if (type === 'project') {
      const key = hashStr(JSON.stringify([ev.data.source, ev.data.dir, ev.data.x, ev.data.section ?? null, ev.data.breakout ?? null]));
      if (projCache.has(key)) return post({ id, ok: true, result: projCache.get(key) });
      let shape = await sourceShape(ev.data.source);
      const dir = v3.norm(ev.data.dir as V3), x = v3.norm(ev.data.x as V3);
      const up = v3.cross(dir, x);
      // Centro de gravedad del modelo completo (antes de cortes); en ensamblajes, ponderado por la densidad de cada pieza
      let cog: V3 | null = null;
      try {
        const dens = (mat?: string) => MATERIALS.find((m) => m.name === mat)?.density ?? 7850;
        if (ev.data.source.kind === 'part') cog = measureShapeVolumeProperties(shape).centerOfMass as V3;
        else {
          let M = 0; const acc: V3 = [0, 0, 0];
          for (const it of lastAsm) {
            const vp = measureShapeVolumeProperties(it.shape); if (!(vp.volume > 0)) continue;
            const occ = (ev.data.source.asm as AsmDoc).occurrences.find((o) => o.id === it.id || o.id === it.id?.split('/')[0]);
            const m = vp.volume * dens((ev.data.source.parts as Record<string, PartDoc>)[occ?.part ?? '']?.iProperties.material);
            const c = vp.centerOfMass as V3; M += m; for (let k = 0; k < 3; k++) acc[k] += c[k] * m;
          }
          if (M > 0) cog = acc.map((v) => v / M) as V3;
        }
      } catch { /* sin volumen */ }
      const cutSegs: number[] = [];
      let secC: V3 | null = null;
      const secEdges = (sh: Shape3D, face: unknown) => {
        try { const sec = sh.intersect(face as Shape3D) as any; const em = sec.meshEdges({ tolerance: 0.01, angularTolerance: 0.05 }); cutSegs.push(...Array.from(em.lines as number[])); } catch { /* sin caras */ }
      };
      if (ev.data.breakout) {
        // Corte parcial: se elimina el prisma del contorno desde la cara más cercana hasta la profundidad
        const T = v3.norm(dir.map((v: number) => -v) as V3);
        const b0 = shape.boundingBox.bounds as [V3, V3];
        const L = v3.len(v3.sub(b0[1], b0[0])) * 2 + 50;
        let front = -Infinity;
        for (const cx of [0, 1]) for (const cy of [0, 1]) for (const cz of [0, 1]) front = Math.max(front, v3.dot([b0[cx][0], b0[cy][1], b0[cz][2]], T));
        const loop = ev.data.breakout.loop as V3[];
        const depthPlane = front - Math.max(0.01, Number(ev.data.breakout.depth) || 0);
        const o0 = v3.add(loop[0], v3.mul(T, depthPlane - v3.dot(loop[0], T)));
        const ux = v3.norm(v3.sub(loop[1], loop[0])), uy = v3.cross(T, ux);
        const pts2 = loop.map((P) => { const d = v3.sub(P, o0); return [v3.dot(d, ux), v3.dot(d, uy)] as [number, number]; });
        const pl = new Plane(o0, ux, T);
        const region = (draw(pts2[0]) as any);
        for (const q of pts2.slice(1)) region.lineTo(q);
        const dr = region.close();
        const prism = (dr.sketchOnPlane(pl) as any).extrude(L) as Shape3D;
        const kept = shape.cut(prism);
        secEdges(shape, (dr.sketchOnPlane(pl) as any).face());
        shape = kept;
      } else if (ev.data.section?.path?.length > 2) {
        // Sección escalonada/alineada: línea de corte quebrada, extruida según el eje de la vista padre
        const P3 = ev.data.section.path as V3[], T = v3.norm(ev.data.section.toward as V3), nUser = v3.norm(ev.data.section.normal as V3);
        const b0 = shape.boundingBox.bounds as [V3, V3];
        const L = v3.len(v3.sub(b0[1], b0[0])) * 3 + 100;
        const c0 = v3.mul(v3.add(b0[0], b0[1]), 0.5);
        const ux = v3.norm(v3.sub(P3[P3.length - 1], P3[0])), uy = v3.cross(T, ux);
        const o0 = v3.add(P3[0], v3.mul(T, v3.dot(v3.sub(c0, P3[0]), T) - L / 2));
        const to2 = (P: V3): [number, number] => { const d = v3.sub(P, o0); return [v3.dot(d, ux), v3.dot(d, uy)]; };
        const q = P3.map(to2);
        const nr: [number, number] = [-v3.dot(nUser, ux), -v3.dot(nUser, uy)];
        const dir0 = [q[1][0] - q[0][0], q[1][1] - q[0][1]], dl0 = Math.hypot(dir0[0], dir0[1]);
        const k = q.length - 1, dirK = [q[k][0] - q[k - 1][0], q[k][1] - q[k - 1][1]], dlK = Math.hypot(dirK[0], dirK[1]);
        const first: [number, number] = [q[0][0] - (dir0[0] / dl0) * L, q[0][1] - (dir0[1] / dl0) * L];
        const last: [number, number] = [q[k][0] + (dirK[0] / dlK) * L, q[k][1] + (dirK[1] / dlK) * L];
        const poly: [number, number][] = [first, ...q.slice(1, k), last, [last[0] + nr[0] * L, last[1] + nr[1] * L], [first[0] + nr[0] * L, first[1] + nr[1] * L]];
        const d0 = (draw(poly[0]) as any); for (const pnt of poly.slice(1)) d0.lineTo(pnt);
        const prism = (d0.close().sketchOnPlane(new Plane(o0, ux, T)) as any).extrude(L) as Shape3D;
        const kept = shape.cut(prism);
        // caras de sección: un rectángulo por tramo (los extremos se prolongan)
        for (let i = 0; i < k; i++) {
          let A = P3[i], B = P3[i + 1];
          const dseg = v3.norm(v3.sub(B, A));
          if (i === 0) A = v3.sub(A, v3.mul(dseg, L));
          if (i === k - 1) B = v3.add(B, v3.mul(dseg, L));
          const len = v3.len(v3.sub(B, A)), mid = v3.mul(v3.add(A, B), 0.5);
          const nseg = v3.norm(v3.cross(dseg, T));
          const midC = v3.add(mid, v3.mul(T, v3.dot(v3.sub(c0, mid), T)));
          secEdges(shape, (drawRectangle(len + 0.02, L).sketchOnPlane(new Plane(midC, dseg, nseg)) as any).face());
        }
        shape = kept;
        secC = shape.boundingBox.center as V3;
      } else if (ev.data.section) {
        const o = ev.data.section.origin as V3, n = v3.norm(ev.data.section.normal as V3);
        const b0 = shape.boundingBox.bounds as [V3, V3];
        const L = v3.len(v3.sub(b0[1], b0[0])) * 4 + 100;
        let xs = v3.cross(n, [0, 0, 1]); if (v3.len(xs) < 1e-6) xs = v3.cross(n, [1, 0, 0]); xs = v3.norm(xs);
        const box = (drawRectangle(L, L).sketchOnPlane(new Plane(o, xs, v3.mul(n, -1))) as any).extrude(L) as Shape3D;
        const kept = shape.cut(box);
        secEdges(shape, (drawRectangle(L, L).sketchOnPlane(new Plane(o, xs, n)) as any).face());
        shape = kept;
        secC = shape.boundingBox.center as V3;
      }
      const bb = shape.boundingBox;
      const c = bb.center as V3;
      // Anclajes por componente (globos automáticos): caja proyectada y su centro, en coordenadas de la vista
      const anchors: { id: string; c: [number, number]; r: [number, number, number, number]; z: number; pt?: [number, number] }[] = [];
      let occ0: ReturnType<typeof occluder> | false | null = null;
      if (ev.data.source.kind === 'asm') for (const it of lastAsm) {
        if (!it.id) continue;
        try {
          const b = it.shape.boundingBox.bounds as [V3, V3];
          let u0 = Infinity, v0 = Infinity, u1 = -Infinity, v1 = -Infinity, z = -Infinity;
          for (const ix of [0, 1]) for (const iy of [0, 1]) for (const iz of [0, 1]) {
            const d = v3.sub([b[ix][0], b[iy][1], b[iz][2]], c);
            const u = v3.dot(d, x), w = v3.dot(d, up);
            u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, w); v1 = Math.max(v1, w); z = Math.max(z, -v3.dot(d, dir));
          }
          // punto del componente para el globo: centro de un triángulo grande, de cara al observador y visible,
          // lo más cerca posible del centro de su caja (así la flecha cae en medio de la pieza, no en una arista)
          let pt: [number, number] | undefined;
          try {
            if (!occ0) occ0 = occluder(shape, dir, x, up, c) ?? false;
            if (occ0) {
              const mm = (it.shape as any).mesh({ tolerance: 0.3, angularTolerance: 0.15 }) as { vertices: number[]; triangles: number[]; faceGroups?: { start: number; count: number; faceId: number }[] };
              const V = mm.vertices, Tt = mm.triangles, sz = Math.max(u1 - u0, v1 - v0) || 1;
              const groups = mm.faceGroups?.length ? mm.faceGroups : [{ start: 0, count: Tt.length, faceId: 0 }];
              // zona visible del componente: el globo apunta al punto visible más cercano a su centro (dentro de la pieza)
              type Tri = { pa: number[]; pb: number[]; pc: number[]; a: number; g: number[] };
              let bestFace: Tri[] = [], bestA = 0;
              for (const gr of groups) {
                const tris: Tri[] = []; let A = 0;
                for (let t = gr.start; t < gr.start + gr.count; t += 3) {
                  const pa = occ0.P([V[3 * Tt[t]], V[3 * Tt[t] + 1], V[3 * Tt[t] + 2]]), pb = occ0.P([V[3 * Tt[t + 1]], V[3 * Tt[t + 1] + 1], V[3 * Tt[t + 1] + 2]]), pc = occ0.P([V[3 * Tt[t + 2]], V[3 * Tt[t + 2] + 1], V[3 * Tt[t + 2] + 2]]);
                  const a = Math.abs((pb[0] - pa[0]) * (pc[1] - pa[1]) - (pb[1] - pa[1]) * (pc[0] - pa[0])) / 2; if (a < 1e-9) continue;
                  const g = [(pa[0] + pb[0] + pc[0]) / 3, (pa[1] + pb[1] + pc[1]) / 3, (pa[2] + pb[2] + pc[2]) / 3];
                  if (occ0.hidden(g)) continue;
                  tris.push({ pa, pb, pc, a, g }); A += a;
                }
                bestFace.push(...tris); bestA += A; // todo lo visible del componente
              }
              if (bestFace.length && bestA > sz * sz * 1e-4) {
                const tgt = [0, 0]; for (const t of bestFace) { tgt[0] += t.g[0] * t.a; tgt[1] += t.g[1] * t.a; } tgt[0] /= bestA; tgt[1] /= bestA;
                let bd = Infinity;
                for (const t of bestFace) {
                  const cl = closestInTri(tgt, t.pa, t.pb, t.pc);
                  for (const w of [0, 0.3, 0.6]) {
                    const q = [cl[0] * (1 - w) + t.g[0] * w, cl[1] * (1 - w) + t.g[1] * w, cl[2] * (1 - w) + t.g[2] * w];
                    const d = Math.hypot(q[0] - tgt[0], q[1] - tgt[1]) / sz - 0.5 * Math.min(segDist(q, t.pa, t.pb), segDist(q, t.pb, t.pc), segDist(q, t.pc, t.pa)) / sz;
                    if (d < bd && !occ0.hidden(q)) { bd = d; pt = [q[0], q[1]]; }
                  }
                }
              }
            }
          } catch { /* sin malla */ }
          anchors.push({ id: it.id, c: [(u0 + u1) / 2, (v0 + v1) / 2], r: [u0, v0, u1, v1], z, ...(pt ? { pt } : {}) });
        } catch { /* sin caja */ }
      }
      const cam = new ProjectionCamera(v3.sub(c, v3.mul(dir, 10000)), dir, x);
      const { visible, hidden } = drawProjection(shape, cam);
      const flat = (p: string[] | string[][]) => (Array.isArray(p[0]) ? (p as string[][]).flat() : (p as string[]));
      // Caras de sección en coordenadas de la vista (x, arriba), relativas al centro usado por la cámara
      const cut: number[] = [];
      for (let i = 0; i + 2 < cutSegs.length; i += 3) { const d = v3.sub([cutSegs[i], cutSegs[i + 1], cutSegs[i + 2]], c); cut.push(v3.dot(d, x), v3.dot(d, up)); }
      void secC;
      const cogUV = cog ? [v3.dot(v3.sub(cog, c), x), v3.dot(v3.sub(cog, c), up)] as [number, number] : undefined;
      const extra = freeformLines(shape, dir, x, up, c);
      // grapas helicoidales de los espirotubos (líneas), con ocultación
      const spirals = ev.data.source.kind === 'asm' ? lastAsm.filter((it) => it.spiral && it.xf).map((it) => ({ h: it.spiral!, xf: it.xf! }))
        : (() => { const h = spiralOf(ev.data.source.doc); return h ? [{ h, xf: { pos: [0, 0, 0] as V3, quat: [0, 0, 0, 1] as [number, number, number, number] } }] : []; })();
      if (spirals.length && !ev.data.section) {
        const oc = occluder(shape, dir, x, up, c);
        if (oc) {
          const sv: number[][][] = [], sh: number[][][] = [];
          for (const { h, xf } of spirals) for (const pl of spiralPts(h, 15)) {
            let prev: number[] | null = null;
            for (const q0 of pl) { const q = oc.P(xfPoint(xf, q0 as V3)); if (prev) { const M = [(prev[0] + q[0]) / 2, (prev[1] + q[1]) / 2, (prev[2] + q[2]) / 2]; (oc.hidden(M) ? sh : sv).push([prev, q]); } prev = q; }
          }
          extra.vis.push(...chainSegs(sv)); extra.hid.push(...chainSegs(sh));
        }
      }
      const result = { visible: [...flat(visible.toSVGPaths()), ...extra.vis], hidden: [...flat(hidden.toSVGPaths()), ...extra.hid], center: c, cut, anchors, cog: cog ?? undefined, cogUV };
      projCache.set(key, result);
      if (projCache.size > 60) projCache.delete(projCache.keys().next().value!);
      return post({ id, ok: true, result });
    }
    if (type === 'flat') return post({ id, ok: true, result: flatPattern(ev.data.doc) });
    if (type === 'interf') {
      await regenAsm(ev.data.asm, ev.data.parts, Object.keys(ev.data.parts).map(() => '*'));
      const items = lastAsm.filter((x) => x.id).map((x) => ({ ...x, id: x.id!, bb: x.shape.boundingBox.bounds as [V3, V3] }));
      const out: { a: string; b: string; volume: number; mesh: unknown }[] = [];
      const transfer: Transferable[] = [];
      for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
        const A = items[i], B = items[j];
        if (![0, 1, 2].every((k) => A.bb[0][k] < B.bb[1][k] - 1e-6 && B.bb[0][k] < A.bb[1][k] - 1e-6)) continue;
        try {
          const c = A.shape.intersect(B.shape) as Shape3D;
          const vol = measureShapeVolumeProperties(c).volume;
          if (vol > 1e-3) { const m = meshShape(c); out.push({ a: A.id, b: B.id, volume: vol, mesh: m.mesh }); transfer.push(...m.transfer); }
        } catch { /* sin intersección */ }
        if (out.length > 60) break;
      }
      return post({ id, ok: true, result: out }, transfer);
    }
    throw new Error(`Mensaje desconocido: ${type}`);
  } catch (e) {
    post({ id, ok: false, error: (e as Error)?.message || String(e) });
  }
};
