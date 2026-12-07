import { femColor } from './FemPanel';
import { partEPoints } from '../core/epoints';
import { threadByName, threadPitch } from '../core/holes';
import { updateCog } from './cog';
import { osCfg, showSnapHint, OS_PRIO, intersect, perpFoot, tangentPts, quadrants, type OsMode, type Prim } from './osnap';
import HeadsUp from './HeadsUp';
import ClipBar from './ClipBar';
import MeasurePanel from './MeasurePanel';
import { useMeasure, measureOverlay, measureCompute, measureAdd, measureReset, edgeEnt, faceEnt, vertexEnt, nearestVertex, type MEnt } from './measure';
import { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';
import { useStore, activeSketch, styled, type State } from '../core/store';
import { asmActions, partActions } from './actions';
import { makeEval, fmt } from '../core/expr';
import {
  docParams, nextCName, nextName, planeFrame, toWorld, type PlaneRef, entityOutline, consumedSketches, uid, v3, MATERIALS, PLANE_STD, resolveWorkPlanes,
  type Frame, type V3, type V2, type SkEntity, type SketchF, type StdPlane, type EdgeSel, type WorkPlanes, type GRef, type SkConstraint, type DimKind, type Sketch3dF, type E3, type S3Entity, eopIndex } from '../core/doc';
import {
  sketchPoints, pointOf, segKeys, segOf, entG, refPoint, refLine, refCurve, refKind, makeConstraint, makeDim, dimValue,
  trim, extend, filletCorner, solve, applySolution, isLiteral, num, circleFrom3, CONSTRAINT_GLYPH, CONSTRAINT_NAMES, nextDimName, distToSeg, curveOf,
} from '../core/sketch';
import { cad, type MeshData } from '../core/cadClient';
import { flattenPath } from '../core/svgpath';
import { fromB64, growRegion, fitRegion } from '../core/meshfit';
import { zebraMaterial, draftColors, curvColors, studio } from './viewfx';
import { pmiText, PMI_NAMES, type Pmi } from '../core/pmi';
import { View3D, css, tv, r3, vArr, planarFaceAt, faceVertices, dpr } from './view3d';

type Ev = (s: string) => number;
interface DimLabel { id: string; x: number; y: number; text: string; expr: string; fx: boolean; driven: boolean; sel: boolean }
interface Glyph { id: string; x: number; y: number; g: string; title: string; sel: boolean }
type Pick = { kind: 'point' | 'line' | 'curve' | 'entity'; ref: GRef; p: V2 };
interface Snap { p: V2; ref?: GRef; mid?: GRef; on?: GRef; hv?: 'h' | 'v'; mode?: OsMode }

/** ePoint a partir de aristas: círculo (centro y eje), 3 aristas de una boca rectangular o 2 lados rectos de un oval.
 *  La dirección apunta hacia fuera de la pieza. */
function epFromEdges(mode: string, edges: number[][], body: THREE.Vector3): { point: V3; dir: V3; radius?: number; axis: boolean } | null {
  const pts = (a: number[]) => { const out: THREE.Vector3[] = []; for (let i = 0; i + 2 < a.length; i += 3) out.push(new THREE.Vector3(a[i], a[i + 1], a[i + 2])); return out; };
  const out = (c: THREE.Vector3, n: THREE.Vector3) => { if (n.dot(c.clone().sub(body)) < 0) n.negate(); return n; };
  const r4 = (v: THREE.Vector3, k = 4) => vArr(v, k);
  if (mode === 'circle') {
    const W = pts(edges[0]); if (W.length < 3) return null;
    const A = W[0], B = W[Math.floor(W.length / 3)], C = W[Math.floor((2 * W.length) / 3)];
    const ab = B.clone().sub(A), ac = C.clone().sub(A), n = ab.clone().cross(ac); if (n.lengthSq() < 1e-12) return null;
    const c = A.clone().add(n.clone().cross(ab).multiplyScalar(ac.lengthSq()).add(ac.clone().cross(n).multiplyScalar(ab.lengthSq())).divideScalar(2 * n.lengthSq()));
    const R = c.distanceTo(A); if (W.some((p) => Math.abs(p.distanceTo(c) - R) > Math.max(0.02 * R, 0.01))) return null;
    return { point: r4(c), dir: vArr(out(c, n.normalize()), 6), radius: Math.round(R * 1000) / 1000, axis: true };
  }
  // aristas rectas: extremos, punto medio y dirección
  const L = edges.map((e) => { const W = pts(e); const a = W[0], b = W[W.length - 1]; return { a, b, m: a.clone().add(b).multiplyScalar(0.5), d: b.clone().sub(a).normalize(), len: a.distanceTo(b) }; });
  if (L.some((l) => !(l.len > 1e-6))) return null;
  if (mode === 'oval2') {
    const [A, B] = L; if (Math.abs(A.d.dot(B.d)) < 0.95) return null;
    const c = A.m.clone().add(B.m).multiplyScalar(0.5), n = A.d.clone().cross(B.m.clone().sub(A.m)); if (n.lengthSq() < 1e-9) return null;
    return { point: r4(c), dir: vArr(out(c, n.normalize()), 6), axis: false };
  }
  // 3 aristas: el par más paralelo son lados opuestos; la tercera da el plano de la boca
  let pi = 0, pj = 1, best = -1;
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) { const v = Math.abs(L[i].d.dot(L[j].d)); if (v > best) { best = v; pi = i; pj = j; } }
  if (best < 0.95) return null;
  const k = 3 - pi - pj, c = L[pi].m.clone().add(L[pj].m).multiplyScalar(0.5);
  const n = L[pi].d.clone().cross(L[k].d); if (n.lengthSq() < 1e-6) return null;
  return { point: r4(c), dir: vArr(out(c, n.normalize()), 6), axis: false };
}

/** Textura de rosca cosmética: hélice oscura con cresta clara, una vuelta por paso */
const threadTex: Record<string, THREE.CanvasTexture> = {};
function threadTexture(left = false): THREE.CanvasTexture {
  const key = left ? 'L' : 'R';
  if (threadTex[key]) return threadTex[key];
  const c = document.createElement('canvas'); c.width = 128; c.height = 32;
  const g = c.getContext('2d')!;
  g.clearRect(0, 0, 128, 32);
  const line = (dy: number, col: string, w: number) => { g.strokeStyle = col; g.lineWidth = w; for (const k of [-1, 0, 1]) { g.beginPath(); if (left) { g.moveTo(0, 32 * k + dy); g.lineTo(128, 32 * (k + 1) + dy); } else { g.moveTo(0, 32 * (k + 1) + dy); g.lineTo(128, 32 * k + dy); } g.stroke(); } };
  line(0, 'rgba(60,50,30,0.85)', 3.2);
  line(12, 'rgba(255,255,255,0.55)', 2);
  line(-9, 'rgba(60,50,30,0.35)', 1.5);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return (threadTex[key] = t);
}

function niceStep(worldPerPx: number) {
  const steps = [0.1, 0.25, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
  return steps.find((s) => s / worldPerPx >= 14) ?? 1000;
}
const D2R = Math.PI / 180;
const dist2 = (a: V2, b: V2) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/** Grupo de cara que contiene el punto p (prueba punto-en-triángulo con tolerancia). */
function faceGroupContaining(m: MeshData, p: V3): number {
  const P = tv(p), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), q = new THREE.Vector3();
  for (let gi = 0; gi < m.faceGroups.length; gi++) {
    const g = m.faceGroups[gi];
    for (let i = g.start; i < g.start + g.count; i += 3) {
      const t = m.triangles, v = m.vertices;
      a.set(v[t[i] * 3], v[t[i] * 3 + 1], v[t[i] * 3 + 2]); b.set(v[t[i + 1] * 3], v[t[i + 1] * 3 + 1], v[t[i + 1] * 3 + 2]); c.set(v[t[i + 2] * 3], v[t[i + 2] * 3 + 1], v[t[i + 2] * 3 + 2]);
      new THREE.Triangle(a, b, c).closestPointToPoint(P, q);
      if (q.distanceTo(P) < 1e-3) return gi;
    }
  }
  return -1;
}

/** Polilíneas para mostrar un boceto 3D (la geometría exacta la calcula el núcleo). */
function sketch3dPolyline(f: Sketch3dF, ev: (x: string) => number): V3[][] {
  const P = (e: E3): V3 => [ev(e[0]), ev(e[1]), ev(e[2])];
  return f.entities.map((e) => {
    if (e.type === 'line3') return [P(e.a), P(e.b)];
    if (e.type === 'spline3') {
      const q = e.pts.map(P), out: V3[] = [];
      for (let i = 0; i + 1 < q.length; i++) {
        const p0 = q[Math.max(0, i - 1)], p1 = q[i], p2 = q[i + 1], p3 = q[Math.min(q.length - 1, i + 2)];
        for (let k = 0; k < 12; k++) { const t = k / 12, t2 = t * t, t3 = t2 * t; out.push([0, 1, 2].map((c) => 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3)) as V3); }
      }
      out.push(q[q.length - 1]);
      return out;
    }
    const o = P(e.origin), r = ev(e.radius), pitch = ev(e.pitch), h = ev(e.height), n = Math.max(8, Math.ceil((h / pitch) * 48)), out: V3[] = [];
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * (h / pitch) * Math.PI * 2 * (e.left ? -1 : 1), z = (i / n) * h;
      const a = r * Math.cos(t), b = r * Math.sin(t);
      out.push(e.axis === 'Z' ? [o[0] + a, o[1] + b, o[2] + z] : e.axis === 'X' ? [o[0] + z, o[1] + a, o[2] + b] : [o[0] + b, o[1] + z, o[2] + a]);
    }
    return out;
  });
}

/** Trocea segmentos (x,y,z,x,y,z…) según un patrón [trazo, hueco, trazo, hueco…] con fase continua entre segmentos encadenados */
function patternSegs(src: number[], pat: number[]): number[] {
  const out: number[] = [], P = pat.reduce((a, b) => a + b, 0);
  if (!(P > 0) || pat.some((x) => !(x > 0))) return src;
  let k = 0, left = pat[0], last: number[] | null = null, guard = 0;
  for (let i = 0; i + 5 < src.length; i += 6) {
    const a = src.slice(i, i + 3), b = src.slice(i + 3, i + 6);
    if (!last || Math.hypot(a[0] - last[0], a[1] - last[1], a[2] - last[2]) > 1e-9) { k = 0; left = pat[0]; }
    const L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    let t = 0;
    while (L - t > 1e-9 && guard++ < 200000) {
      const step = Math.min(left, L - t);
      if (k % 2 === 0) { const u0 = t / L, u1 = (t + step) / L; out.push(a[0] + (b[0] - a[0]) * u0, a[1] + (b[1] - a[1]) * u0, a[2] + (b[2] - a[2]) * u0, a[0] + (b[0] - a[0]) * u1, a[1] + (b[1] - a[1]) * u1, a[2] + (b[2] - a[2]) * u1); }
      t += step; left -= step;
      if (left <= 1e-12) { k = (k + 1) % pat.length; left = pat[k]; }
    }
    last = b;
  }
  return guard >= 200000 ? src : out;
}

export default function PartViewport() {
  const host = useRef<HTMLDivElement>(null);
  const cubeHost = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState<DimLabel[]>([]);
  const [glyphs, setGlyphs] = useState<Glyph[]>([]);
  const [editing, setEditing] = useState<{ id: string; value: string; x: number; y: number } | null>(null);
  const [hint, setHint] = useState('');
  const api = useRef<{ startLabelDrag: (id: string, ev: React.PointerEvent) => void; screenOf: (p: V2) => { x: number; y: number } } | null>(null);

  useEffect(() => {
    const V = new View3D(host.current!, cubeHost.current!);
    (window as unknown as { __v3d: View3D }).__v3d = V; // ayuda de depuración / pruebas
    const { scene, camera } = V;
    const partGroup = new THREE.Group(); scene.add(partGroup);
    // ---------- Patrón plano (chapa): desarrollo en 3D con líneas de pliegue ----------
    const flatGroup = new THREE.Group(); scene.add(flatGroup);
    let flatSeq = 0, flatFitted = false;
    const buildFlat = async (s: State) => {
      const on = !!(s.flatView && s.doc.sheet && s.mode !== 'sketch');
      const seq = ++flatSeq;
      if (!on) { V.clearGroup(flatGroup); partGroup.visible = true; flatFitted = false; V.request(); return; }
      let r; try { r = await cad.flat(s.doc); } catch (e) { if (seq === flatSeq) { useStore.getState().notify(`Patrón plano: ${(e as Error).message}`, 'error'); useStore.setState({ flatView: false }); } return; }
      if (seq !== flatSeq) return;
      V.clearGroup(flatGroup); partGroup.visible = false;
      const rings = r.paths.flatMap((d) => flattenPath(d)).map((pl) => pl.map(([x, y]) => new THREE.Vector2(x, -y))).filter((q) => q.length > 2);
      const inside = (p: THREE.Vector2, q: THREE.Vector2[]) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) { const a = q[i], b = q[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) c = !c; } return c; };
      const depth = rings.map((q, i) => rings.filter((o, j) => j !== i && inside(q[0], o)).length);
      const shapes: THREE.Shape[] = [];
      rings.forEach((q, i) => {
        if (depth[i] % 2) return;
        const sh = new THREE.Shape(q);
        rings.forEach((h, j) => { if (depth[j] === depth[i] + 1 && inside(h[0], q)) sh.holes.push(new THREE.Path(h)); });
        shapes.push(sh);
      });
      const t = r.t, color = MATERIALS.find((x) => x.name === s.doc.iProperties.material)?.color ?? '#c3c8cf';
      const geo = new THREE.ExtrudeGeometry(shapes, { depth: t, bevelEnabled: false, curveSegments: 1 });
      flatGroup.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, metalness: 0.15, roughness: 0.65, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 })));
      const eg = new THREE.EdgesGeometry(geo, 25), ep = eg.attributes.position.array as Float32Array;
      flatGroup.add(V.segs(Array.from(ep), V.lineMat(css('--edge'), 1.2)));
      const z = t + 0.02;
      if (r.bends.length) flatGroup.add(V.segs(r.bends.flatMap((b) => [b.a[0], b.a[1], z, b.b[0], b.b[1], z]), V.lineMat('#d23a3a', 1.6, true, false)));
      const mk = (r.marks ?? []).flatMap((pl) => pl.slice(1).flatMap((q, i) => [pl[i][0], pl[i][1], z, q[0], q[1], z]));
      if (mk.length) flatGroup.add(V.segs(mk, V.lineMat('#1e6fd9', 1.2, false, false)));
      geo.computeBoundingBox(); V.bbox.copy(geo.boundingBox!);
      if (!flatFitted) { flatFitted = true; V.fitTo(geo.boundingBox!.clone(), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0)); }
      V.request();
    };
    // Edición en contexto: resto del ensamblaje en transparente (coordenadas de la pieza)
    const ctxGroup = new THREE.Group(); scene.add(ctxGroup);
    let ctxMesh: MeshData | null = null, ctxObj: THREE.Mesh | null = null;
    const buildCtx = (s: State) => {
      V.clearGroup(ctxGroup); ctxMesh = null; ctxObj = null;
      const c = s.ctxEdit;
      if (!c || c.part !== s.active || !c.mesh) { V.request(); return; }
      const { grp, mesh } = V.meshFromData(c.mesh, '#8f99a6', { opacity: 0.28, edges: true });
      grp.traverse((x: any) => { if (x.material) x.material.depthWrite = false; x.renderOrder = 1; });
      ctxGroup.add(grp); ctxGroup.updateMatrixWorld(true);
      ctxMesh = c.mesh; ctxObj = mesh;
      V.request();
    };
    const ctxFace = (ev: MouseEvent) => {
      if (!ctxObj || !ctxMesh) return null;
      const hit = V.ray(ev).intersectObject(ctxObj)[0];
      if (!hit || hit.faceIndex == null) return null;
      const pf = planarFaceAt(ctxMesh, hit.faceIndex);
      return pf ? { ...pf, point: hit.point.clone(), distance: hit.distance } : null;
    };
    const sketchGroup = new THREE.Group(); scene.add(sketchGroup);
    const dimGroup = new THREE.Group(); scene.add(dimGroup);
    const originGroup = new THREE.Group(); scene.add(originGroup);
    const overlayGroup = new THREE.Group(); scene.add(overlayGroup);
    const previewObj = new THREE.Group(); scene.add(previewObj);
    const snapMarker = new THREE.Mesh(new THREE.RingGeometry(0.55, 1, 24), new THREE.MeshBasicMaterial({ color: 0xf2b600, depthTest: false, transparent: true, side: THREE.DoubleSide }));
    snapMarker.renderOrder = 10; snapMarker.visible = false; scene.add(snapMarker);

    const state = {
      /** segmentos (mundo) de cada boceto visible, para el doble clic */
      skSegs: new Map<string, number[]>(),
      selFace: -1,
      mesh: null as MeshData | null,
      partMesh: null as THREE.Mesh | null,
      frame: null as Frame | null,
      work: new Map() as WorkPlanes,
      chain: [] as { p: V2; snap: Snap }[], chainIds: [] as string[], chainFirst: null as Snap | null, locks: {} as Record<string, number>,
      clicks: [] as Snap[],
      hover: null as Snap | null,
      hoverPick: null as Pick | null,
      hoverEdge: -1,
      hoverPlane: '' as string,
      picks: [] as Pick[],
      drag: null as null | { kind: 'point' | 'line' | 'circle'; ref: GRef; start: V2; base: ReturnType<typeof structuredClone<State['doc']>>; moved: boolean; raf: number; last: V2 | null },
      labelDrag: null as null | { id: string; base: State['doc']; moved: boolean },
    };
    const safeEval = (s: State): Ev => { const e = makeEval(docParams(s.doc)); return (x: string) => { try { return e(x); } catch { return NaN; } }; };
    /** Puntos de control de una forma libre (caja o cara) en coordenadas del modelo */
    const cagePoints = (s: State, f: { type: string; n: number[]; pts: Record<string, unknown>; sel: string; origin?: string[]; size: string[]; plane?: PlaneRef }) => {
      const ev = safeEval(s), pts = new Map<string, V3>(), moved = new Set(Object.keys(f.pts));
      if (f.type === 'ffbox') {
        const o = f.origin!.map(ev), sz = f.size.map(ev), [nx, ny, nz] = f.n;
        if (![...o, ...sz].every(isFinite)) return null;
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) { const dd = (f.pts[`${i},${j},${k}`] as number[]) ?? [0, 0, 0]; pts.set(`${i},${j},${k}`, [o[0] + (sz[0] * i) / (nx - 1) + dd[0], o[1] + (sz[1] * j) / (ny - 1) + dd[1], o[2] + (sz[2] * k) / (nz - 1) + dd[2]]); }
        const nbr = (k: string) => { const [i, j, l] = k.split(',').map(Number); return [`${i + 1},${j},${l}`, `${i},${j + 1},${l}`, `${i},${j},${l + 1}`]; };
        return { pts, nbr, sel: f.sel, moved };
      }
      const fr = planeFrame(f.plane!, ev, resolveWorkPlanes(s.doc, ev)), sz = f.size.map(ev), [nu, nv] = f.n;
      if (!sz.every(isFinite)) return null;
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        const h = (f.pts[`${i},${j}`] as number) ?? 0, a = (i / (nu - 1) - 0.5) * sz[0], b = (j / (nv - 1) - 0.5) * sz[1];
        pts.set(`${i},${j}`, [fr.origin[0] + fr.xDir[0] * a + fr.yDir[0] * b + fr.normal[0] * h, fr.origin[1] + fr.xDir[1] * a + fr.yDir[1] * b + fr.normal[1] * h, fr.origin[2] + fr.xDir[2] * a + fr.yDir[2] * b + fr.normal[2] * h]);
      }
      const nbr = (k: string) => { const [i, j] = k.split(',').map(Number); return [`${i + 1},${j}`, `${i},${j + 1}`]; };
      return { pts, nbr, sel: f.sel, moved };
    };

    V.onFrame = () => {
      const s = useStore.getState();
      V.triad.visible = s.mode !== 'sketch' && s.hud.triad;
      updateCog(V, s, 'part');
      originGroup.visible = s.hud.origin || s.tool === 'pickPlane' || s.tool === 'pickWorkBase' || s.tool === 'projFace' || s.mode === 'sketch';
      sketchGroup.visible = s.mode === 'sketch' || s.hud.sketches || !!(s.dialog && 'draft' in s.dialog);
      if (snapMarker.visible) { snapMarker.quaternion.copy(camera.quaternion); snapMarker.scale.setScalar(V.worldPerPx() * 6); }
    };
    let labelRaf = 0;
    let patWpp = 0;
    V.onChange = () => { cancelAnimationFrame(labelRaf); labelRaf = requestAnimationFrame(() => {
      const st = useStore.getState();
      updatePmi();
      // el patrón de trazos (construcción / línea eje) se recalcula si el zoom cambia mucho
      const w = V.worldPerPx(); if (patWpp && (w / patWpp > 1.5 || patWpp / w > 1.5)) { patWpp = w; buildSketches(st); } else if (!patWpp) patWpp = w;
      if (st.mode === 'sketch') { buildDims(st); updateLabels(); }
    }); };

    const setView = (name: string) => {
      const s = useStore.getState();
      if (name === 'sketch') {
        const sk = activeSketch(s); if (!sk) return;
        V.saveCamera();
        const ev = safeEval(s);
        const fr = planeFrame(sk.plane, ev, resolveWorkPlanes(s.doc, ev));
        const box = new THREE.Box3().setFromCenterAndSize(tv(fr.origin), new THREE.Vector3(160, 160, 160));
        if (state.partMesh) box.union(V.bbox);
        V.fitTo(box, tv(fr.normal).negate(), tv(fr.yDir));
        return;
      }
      V.setView(name);
    };

    // ---------- Pieza ----------
    // ---------- Anotaciones 3D ----------
    const pmiGroup = new THREE.Group(); scene.add(pmiGroup);
    const buildPmi = (s: State) => {
      V.clearGroup(pmiGroup);
      const list = s.mode === 'sketch' || s.hud.pmiHidden ? [] : (s.doc.pmi ?? []);
      const segs: number[] = [];
      for (const a of list) {
        const L = [a.p[0] + a.off[0], a.p[1] + a.off[1], a.p[2] + a.off[2]];
        if (a.kind === 'dim' && a.p2) { const L2 = [a.p2[0] + a.off[0], a.p2[1] + a.off[1], a.p2[2] + a.off[2]]; segs.push(...a.p, ...L, ...a.p2, ...L2, ...L, ...L2); }
        else if (a.kind !== 'gnote' && a.kind !== 'profile') segs.push(...a.p, ...L);
      }
      if (segs.length) { const l = V.segs(segs, V.lineMat('#1d5fbf', 1.2, false, false)); l.renderOrder = 7; pmiGroup.add(l); }
      const sz = Math.max(0.6, V.worldPerPx() * 3.5);
      for (const a of list) if (a.kind !== 'gnote' && a.kind !== 'profile') for (const q of a.p2 ? [a.p, a.p2] : [a.p]) { const sp = new THREE.Mesh(new THREE.SphereGeometry(sz, 8, 6), new THREE.MeshBasicMaterial({ color: a.kind === 'datum' ? 0x1d5fbf : 0x333333, depthTest: false })); sp.position.set(...q); sp.renderOrder = 7; pmiGroup.add(sp); }
      updatePmi();
    };
    const updatePmi = () => {
      const s = useStore.getState();
      if (s.mode === 'sketch' || s.kind !== 'part' || s.hud.pmiHidden) { pmiBus.set?.([]); return; }
      if (!host.current) return;
      const r = V.renderer.domElement.getBoundingClientRect(), hr = host.current.getBoundingClientRect();
      const out: PmiLabel[] = [];
      let gi = 0;
      for (const a of s.doc.pmi ?? []) {
        let w: number[];
        if (a.kind === 'gnote' || a.kind === 'profile') { out.push({ id: a.id, x: 14, y: hr.height - 40 - 22 * gi++, text: a.kind === 'profile' ? `Perfil general: ${a.text ?? ''}` : a.text ?? '', kind: a.kind, fixed: true }); continue; }
        if (a.kind === 'dim' && a.p2) w = [(a.p[0] + a.p2[0]) / 2 + a.off[0], (a.p[1] + a.p2[1]) / 2 + a.off[1], (a.p[2] + a.p2[2]) / 2 + a.off[2]];
        else w = [a.p[0] + a.off[0], a.p[1] + a.off[1], a.p[2] + a.off[2]];
        const q = V.project(w as never) as { x: number; y: number };
        const dist = a.p2 ? Math.hypot(a.p2[0] - a.p[0], a.p2[1] - a.p[1], a.p2[2] - a.p[2]) : undefined;
        out.push({ id: a.id, x: r.left - hr.left + q.x, y: r.top - hr.top + q.y, text: pmiText(a, dist, s.doc.docset?.decimals ?? 2), kind: a.kind });
      }
      pmiBus.set?.(out);
    };
    const meshCache = new Map<string, Float32Array>();
    let meshRefObjs: { id: string; mesh: THREE.Mesh; P: Float32Array }[] = [];
    let cloudObjs: THREE.Points[] = [];
    const buildPart = (s: State) => {
      V.clearGroup(partGroup);
      state.partMesh = null;
      // mallas de referencia (STL/OBJ) en verde translúcido
      meshRefObjs = []; cloudObjs = [];
      for (const f of s.doc.features.slice(0, eopIndex(s.doc))) {
        if (f.type !== 'meshref' || f.suppressed) continue;
        let P = meshCache.get(f.id + f.data.length); if (!P) { P = fromB64(f.data); meshCache.set(f.id + f.data.length, P); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.computeVertexNormals();
        const mm = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x5fae6a, metalness: 0, roughness: 0.8, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
        partGroup.add(mm); meshRefObjs.push({ id: f.id, mesh: mm, P });
        g.computeBoundingBox(); if (!s.result?.mesh?.triangles.length) { V.bbox.copy(g.boundingBox!); V.hasModel = true; }
      }
      for (const f of s.doc.features.slice(0, eopIndex(s.doc))) {
        if (f.type !== 'pointcloud' || f.suppressed) continue;
        let P = meshCache.get(f.id + f.data.length); if (!P) { P = fromB64(f.data); meshCache.set(f.id + f.data.length, P); }
        let Q = P;
        if (f.crop) { const [a, b] = f.crop, out: number[] = []; for (let i = 0; i < P.length; i += 3) if (P[i] >= a[0] && P[i] <= b[0] && P[i + 1] >= a[1] && P[i + 1] <= b[1] && P[i + 2] >= a[2] && P[i + 2] <= b[2]) out.push(P[i], P[i + 1], P[i + 2]); Q = new Float32Array(out); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Q, 3));
        const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x2c7be5, size: 2, sizeAttenuation: false }));
        pts.userData.cloud = f.id; partGroup.add(pts); cloudObjs.push(pts);
        g.computeBoundingBox(); if (!s.result?.mesh?.triangles.length && g.boundingBox && isFinite(g.boundingBox.min.x)) { V.bbox.copy(g.boundingBox); V.hasModel = true; }
      }
      const res = (s.dialog && 'draft' in s.dialog && s.preview) ? s.preview : s.result;
      const m = res?.mesh ?? null;
      state.mesh = m;
      const sm = res?.surfMesh;
      if (sm?.triangles.length) {
        const { grp, mesh } = V.meshFromData(sm, '#e9a23b', { opacity: 0.55, edges: true });
        partGroup.add(grp);
        if (!m?.triangles.length) { mesh.geometry.computeBoundingBox(); V.bbox.copy(mesh.geometry.boundingBox!); }
      }
      V.hasModel = !!m?.triangles.length || !!sm?.triangles.length || meshRefObjs.length > 0 || cloudObjs.length > 0;
      if (!m || !m.triangles.length) { buildOverlay(s); return; }
      const color = MATERIALS.find((x) => x.name === s.doc.iProperties.material)?.color ?? '#c3c8cf';
      const isPreview = res === s.preview && !!s.preview;
      const { grp, mesh } = V.meshFromData(m, color, { opacity: s.mode === 'sketch' ? 0.35 : 1, edges: s.showEdges, emissive: isPreview ? css('--accent') : undefined });
      partGroup.add(grp);
      mesh.geometry.computeBoundingBox();
      V.bbox.copy(mesh.geometry.boundingBox!);
      state.partMesh = mesh;
      // aspecto de la pieza (sustituye al color del material)
      const ap = s.doc.appearance;
      if (ap && !isPreview) { const mt = mesh.material as THREE.MeshStandardMaterial; mt.color.set(ap.color); mt.metalness = ap.metal; mt.roughness = ap.rough; if (ap.opacity < 1) { mt.transparent = true; mt.opacity = ap.opacity; mt.depthWrite = false; } }
      // análisis de superficie
      if (s.analysis && s.mode !== 'sketch') {
        const an = s.analysis;
        if (an.kind === 'zebra') (mesh as THREE.Mesh).material = zebraMaterial(an.stripes) as never;
        else {
          if (an.kind === 'draft') draftColors(mesh.geometry, new THREE.Vector3(an.dir === 'X' ? 1 : 0, an.dir === 'Y' ? 1 : 0, an.dir === 'Z' ? 1 : 0), an.angle);
          else curvColors(mesh.geometry);
          mesh.material = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
        }
      }
      // acabados (color por cara) y calcomanías
      if (s.mode !== 'sketch') {
        const ev = safeEval(s);
        for (const f of s.doc.features.slice(0, eopIndex(s.doc))) {
          if (f.suppressed) continue;
          if (f.type === 'finish') for (const p of f.faces as V3[]) { const gi = faceGroupContaining(m, p); if (gi >= 0) { const o = faceOverlay(m, gi, f.color, 0.92); o.traverse((x: any) => { x.raycast = () => {}; }); grp.add(o); } }
          if (f.type === 'decal' && f.plane && f.plane.kind === 'custom' && f.center && f.image) {
            const w = ev(f.width), rot = (ev(f.rot) * Math.PI) / 180; if (!(w > 0)) continue;
            const n = new THREE.Vector3(...f.plane.normal).normalize(), x0 = new THREE.Vector3(...f.plane.xDir).normalize();
            const x = x0.clone().applyAxisAngle(n, isFinite(rot) ? rot : 0), y = n.clone().cross(x);
            const tex = new THREE.TextureLoader().load(f.image, (t) => { const im = t.image as HTMLImageElement; if (im?.width) { pl.scale.set(1, im.height / im.width, 1); V.request(); } });
            tex.colorSpace = THREE.SRGBColorSpace;
            const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, w), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
            pl.matrixAutoUpdate = false;
            const M = new THREE.Matrix4().makeBasis(x, y, n).setPosition(new THREE.Vector3(...f.center).addScaledVector(n, 0.02));
            pl.matrix.copy(M); pl.raycast = () => {}; grp.add(pl);
          }
        }
      }
      // generador de formas: la forma resultante en naranja sobre la pieza transparente
      const sr = s.fem?.part === s.active ? s.fem.shapeRes : undefined;
      if (sr && s.mode !== 'sketch') {
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(sr.vertices, 3)); g.setAttribute('normal', new THREE.BufferAttribute(sr.normals, 3)); g.setIndex(new THREE.BufferAttribute(sr.triangles, 1));
        const sm2 = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xf08c00, metalness: 0.05, roughness: 0.7, side: THREE.DoubleSide }));
        sm2.raycast = () => {}; grp.add(sm2);
        const om = mesh.material as THREE.MeshStandardMaterial; om.transparent = true; om.opacity = 0.18; om.depthWrite = false;
      }
      const fr = s.fem?.part === s.active ? s.fem.res : undefined;
      if (fr && fr.mesh === m && s.mode !== 'sketch') {
        // resultados: se oculta el sólido y se dibuja la malla subdividida coloreada (las aristas siguen visibles)
        const vals = s.fem!.show === 'vm' ? fr.vm : fr.disp, mx = (s.fem!.show === 'vm' ? fr.vmMax : fr.dispMax) || 1;
        const col = new Float32Array(vals.length * 3);
        for (let i = 0; i < vals.length; i++) { const c = femColor(vals[i] / mx); col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2]; }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.BufferAttribute(fr.disp3.vertices, 3));
        g.setAttribute('normal', new THREE.BufferAttribute(fr.disp3.normals, 3));
        g.setAttribute('color', new THREE.BufferAttribute(col, 3));
        g.setIndex(new THREE.BufferAttribute(fr.disp3.triangles, 1));
        const cm = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, roughness: 0.85, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
        cm.raycast = () => {};
        { const om = mesh.material as THREE.Material; om.colorWrite = false; om.depthWrite = false; mesh.userData.noColor = true; }
        grp.add(cm);
      }
      // ePoints: esfera y flecha (naranja = inserción por defecto, azul = inserción, verde = coincidencia)
      if (s.mode !== 'sketch') {
        const sz = Math.max(2, V.bbox.getSize(new THREE.Vector3()).length() * 0.025);
        for (const e of partEPoints(s.doc)) {
          if (e.hidden) continue;
          if (e.kind === 'composite') continue;
          const col = e.inactive ? 0x9aa0a6 : e.isDefault ? 0xf08c00 : e.kind === 'insert' ? 0x1673d0 : 0x2f9a4c; // gris = desactivado
          // tamaño en pantalla (≈ 9 px de diámetro), sin pasar del de antes al alejarse
          const sph = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: col, depthTest: false }));
          sph.position.set(...e.point); sph.renderOrder = 6; sph.raycast = () => {}; sph.userData.keep = true;
          const ar = new THREE.ArrowHelper(new THREE.Vector3(...e.dir).normalize(), new THREE.Vector3(0, 0, 0), 2.6 / 0.45, col, 0.9 / 0.45, 0.5 / 0.45);
          ar.traverse((o: any) => { if (o.material) { o.material.depthTest = false; o.renderOrder = 6; } o.raycast = () => {}; o.userData.keep = true; });
          sph.add(ar);
          const rMax = sz * 0.45;
          sph.onBeforeRender = () => { sph.scale.setScalar(Math.min(rMax, V.worldPerPx() * 4.5)); };
          partGroup.add(sph);
        }
      }
      V.applyVisual(s.mode === 'sketch' ? '' : s.clip, s.wire && s.mode !== 'sketch', [grp]);
      studio(V.renderer, V.scene, partGroup, V.bbox.clone(), !!s.studio && s.mode !== 'sketch');
      // Roscas cosméticas: funda con textura helicoidal sobre la cara roscada
      const sleeve = (center: THREE.Vector3, axis: THREE.Vector3, r: number, tTop: number, len: number, pitch: number, inner: boolean, left = false) => {
        if (!(len > 0) || !(r > 0)) return;
        const tex = threadTexture(left).clone(); tex.needsUpdate = true;
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, Math.max(1, len / pitch));
        const g = new THREE.CylinderGeometry(r, r, len, 64, 1, true);
        const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: inner ? THREE.BackSide : THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
        const cyl = new THREE.Mesh(g, mat);
        cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.clone().normalize());
        cyl.position.copy(center).addScaledVector(axis, tTop - len / 2);
        cyl.renderOrder = 4; cyl.raycast = () => {}; cyl.userData.keep = true;
        partGroup.add(cyl);
      };
      for (const f of s.doc.features) {
        if (f.type !== 'thread' || f.suppressed || !s.result?.status[f.id]?.ok) continue;
        const pitch = threadPitch(f.designation);
        for (const pt of f.faces) {
          const gi = faceGroupContaining(m, pt); if (gi < 0) continue;
          const g = m.faceGroups[gi], vs: THREE.Vector3[] = [], ns: THREE.Vector3[] = [];
          for (let i = g.start; i < g.start + g.count; i++) { const v = m.triangles[i]; vs.push(new THREE.Vector3(m.vertices[v * 3], m.vertices[v * 3 + 1], m.vertices[v * 3 + 2])); ns.push(new THREE.Vector3(m.normals[v * 3], m.normals[v * 3 + 1], m.normals[v * 3 + 2])); }
          let axis: THREE.Vector3 | null = null;
          for (let i = 1; i < ns.length && !axis; i++) { const c = ns[0].clone().cross(ns[i]); if (c.length() > 0.2) axis = c.normalize(); }
          if (!axis) continue;
          const tmin = Math.min(...vs.map((v) => v.dot(axis!))), tmax = Math.max(...vs.map((v) => v.dot(axis!)));
          const P0 = vs[0].clone().addScaledVector(axis, -vs[0].dot(axis));
          const far = vs.reduce((b, v) => { const q = v.clone().addScaledVector(axis!, -v.dot(axis!)); return q.distanceTo(P0) > b.distanceTo(P0) ? q : b; }, P0.clone());
          const center = P0.clone().add(far).multiplyScalar(0.5), r = P0.distanceTo(far) / 2;
          if (!(r > 1e-6)) continue;
          // interior si la normal de la cara apunta hacia el eje
          const radial = vs[0].clone().addScaledVector(axis, -vs[0].dot(axis)).sub(center);
          const inner = radial.dot(ns[0]) < 0;
          const ev0 = safeEval(s), off = Math.max(0, ev0(f.offset ?? '0') || 0);
          const avail = tmax - tmin - off;
          const len = f.full ? avail : Math.min(avail, ev0(f.length) || avail);
          sleeve(center, axis, r * (inner ? 0.996 : 1.004), tmax - off, len, pitch, inner, f.left);
        }
      }
      // Taladros roscados: rosca cosmética en cada centro
      try {
        const ev0 = safeEval(s);
        for (const f of s.doc.features) {
          if (f.type !== 'hole' || f.suppressed || !(f.kind === 'tap' || f.kind === 'ptap') || f.cosmetic === false || !s.result?.status[f.id]?.ok) continue;
          const sk = s.doc.features.find((x) => x.id === f.sketch); if (!sk || sk.type !== 'sketch') continue;
          const T = threadByName(f.thread); if (!T) continue;
          const fr = planeFrame(sk.plane, ev0, state.work.size ? state.work : resolveWorkPlanes(s.doc, ev0));
          const axis = tv(fr.normal).normalize().negate();
          const len = Math.min(ev0(f.tapDepth ?? '15') || 15, f.through ? 1e9 : ev0(f.depth) || 1e9);
          for (const e of sk.entities) {
            if (e.type !== 'point' && e.type !== 'circle') continue;
            const c = tv(toWorld(fr, ev0(e.cx), ev0(e.cy)));
            // la funda va desde el plano del boceto hacia dentro (−normal): centro en c, eje hacia dentro
            sleeve(c, axis.clone().negate(), (ev0(f.dia) || T.tap) / 2 * 0.995, 0, len, T.p, true); // sobre la pared del taladro (Ø broca)
          }
        }
      } catch { /* expresión inválida */ }
      buildOverlay(s);
    };

    const pickMesh = (): MeshData | null => useStore.getState().pickBase?.mesh ?? state.mesh;
    const groupPts = (gi: number, m = pickMesh()!): number[] => { const g = m.edgeGroups[gi]; return Array.from(m.lines.subarray(g.start * 3, (g.start + g.count) * 3)); };
    const groupMatches = (gi: number, p: V3) => {
      const a = groupPts(gi);
      for (let i = 0; i + 5 < a.length; i += 6) {
        const seg = new THREE.Line3(new THREE.Vector3(a[i], a[i + 1], a[i + 2]), new THREE.Vector3(a[i + 3], a[i + 4], a[i + 5])), q = new THREE.Vector3();
        seg.closestPointToPoint(tv(p), true, q);
        if (q.distanceTo(tv(p)) < 1e-2) return true;
      }
      return false;
    };
    const edgeRefPoint = (gi: number): V3 => {
      const a = groupPts(gi), n = a.length / 3;
      if (n <= 2) return [(a[0] + a[3]) / 2, (a[1] + a[4]) / 2, (a[2] + a[5]) / 2];
      const k = Math.floor(n / 2) * 3;
      return [a[k], a[k + 1], a[k + 2]];
    };
    const faceOverlay = (m: MeshData, gi: number, color: string, opacity: number) => {
      const g = m.faceGroups[gi], pos: number[] = [];
      for (let i = g.start; i < g.start + g.count; i++) { const v = m.triangles[i]; pos.push(m.vertices[v * 3], m.vertices[v * 3 + 1], m.vertices[v * 3 + 2]); }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, side: THREE.DoubleSide }));
      mesh.renderOrder = 4;
      return mesh;
    };
    let hoverFace = -1;
    // (cara seleccionada en el modelo: state.selFace)
    const buildOverlay = (s: State) => {
      V.clearGroup(overlayGroup);
      if (s.tool === 'measure') { const ms = useMeasure.getState(); let r = null; try { r = ms.sel.length ? measureCompute(ms.sel, ms.dist, ms.prec) : null; } catch { /* */ } overlayGroup.add(measureOverlay(ms.sel, r, (p, c, w) => V.segs(p, V.lineMat(c, w, false, false)), css('--accent'), '#d94f8a')); }
      const d = s.dialog && 'draft' in s.dialog ? s.dialog.draft : null;
      const m = pickMesh();
      if (state.mesh && state.selFace >= 0 && state.selFace < state.mesh.faceGroups.length && s.selFacePlane && s.mode !== 'sketch' && !s.tool) overlayGroup.add(faceOverlay(state.mesh, state.selFace, css('--accent'), 0.35));
      if (m && d && d.type === 'fillet' && d.f2f) {
        for (const p of (d.faces ?? []) as V3[]) { const gi = faceGroupContaining(m, p); if (gi >= 0) overlayGroup.add(faceOverlay(m, gi, '#2f6fe0', 0.5)); }
        for (const p of (d.faces2 ?? []) as V3[]) { const gi = faceGroupContaining(m, p); if (gi >= 0) overlayGroup.add(faceOverlay(m, gi, '#e07a2f', 0.5)); }
      }
      if (m && d && d.type === 'shell') for (const x of (d.faceT ?? []) as { p: V3 }[]) { const gi = faceGroupContaining(m, x.p); if (gi >= 0) overlayGroup.add(faceOverlay(m, gi, '#2fa05a', 0.5)); }
      if (m && d && (d.type === 'fillet' || d.type === 'chamfer')) {
        const sel = (d.edges as EdgeSel).points, selPts: number[] = [];
        if (d.edges.mode === 'picked') m.edgeGroups.forEach((_, gi) => { if (sel.some((p: V3) => groupMatches(gi, p))) selPts.push(...groupPts(gi)); });
        if (selPts.length) overlayGroup.add(V.segs(selPts, V.lineMat(css('--accent'), 4, false, false)));
      }
      if (m && d && d.type === 'sm_flange' && d.edge) overlayGroup.add(V.segs([...d.edge.p0, ...d.edge.p1], V.lineMat(css('--accent'), 4, false, false)));
      if (m && d && d.type === 'sm_bend') for (const e of [d.edgeA, d.edgeB]) if (e) overlayGroup.add(V.segs([...e.p0, ...e.p1], V.lineMat(css('--accent'), 4, false, false)));
      if (s.picks.length && (s.tool === 'pmiPick' || s.tool === 'regionPick' || s.tool === 'limitPick')) {
        const sz = Math.max(0.8, V.worldPerPx() * 5);
        for (const k of s.picks) { const sp = new THREE.Mesh(new THREE.SphereGeometry(sz, 12, 8), new THREE.MeshBasicMaterial({ color: 0xe03a3a, depthTest: false })); sp.position.set(...k.p); sp.renderOrder = 9; overlayGroup.add(sp); }
        if (s.tool === 'regionPick' && m) for (const k of s.picks) if (k.group >= 0 && k.group < m.faceGroups.length) overlayGroup.add(faceOverlay(m, k.group, css('--accent'), 0.45));
      }
      if (s.meshSel) {
        const o = meshRefObjs.find((x) => x.id === s.meshSel!.ref);
        if (o) {
          const pos = new Float32Array(s.meshSel.tris.length * 9);
          s.meshSel.tris.forEach((t, i) => pos.set(o.P.subarray(t * 9, t * 9 + 9), i * 9));
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
          const hm = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: css('--accent'), transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthTest: false }));
          hm.renderOrder = 7; hm.raycast = () => {}; overlayGroup.add(hm);
        }
      }
      if (m && d && d.type === 'ruled') {
        const selPts: number[] = [];
        m.edgeGroups.forEach((_, gi) => { if (d.edges.points.some((p: V3) => groupMatches(gi, p))) selPts.push(...groupPts(gi)); });
        if (selPts.length) overlayGroup.add(V.segs(selPts, V.lineMat(css('--accent'), 4, false, false)));
      }
      if (d && (d.type === 'ffbox' || d.type === 'ffface')) {
        const cage = cagePoints(s, d as never);
        if (cage) {
          const segs: number[] = [];
          for (const [k, p] of cage.pts) for (const nk of cage.nbr(k)) { const q = cage.pts.get(nk); if (q) segs.push(...p, ...q); }
          if (segs.length) overlayGroup.add(V.segs(segs, V.lineMat('#7a5bd6', 1.2, false, false)));
          const sz = Math.max(1.2, V.worldPerPx() * 7);
          for (const [k, p] of cage.pts) {
            const on = k === cage.sel, moved = cage.moved.has(k);
            const sp = new THREE.Mesh(new THREE.SphereGeometry(sz * (on ? 0.75 : 0.5), 12, 8), new THREE.MeshBasicMaterial({ color: on ? 0xe03a3a : moved ? 0xf08c00 : 0xf6b04a, depthTest: false }));
            sp.position.set(...p); sp.renderOrder = 8; overlayGroup.add(sp);
          }
        }
      }
      if (m && d && (d.type === 'direct' || d.type === 'delface' || d.type === 'finish' || d.type === 'unwrap' || d.type === 'replaceface')) {
        for (const p of (d.faces ?? []) as V3[]) { const gi = faceGroupContaining(m, p); if (gi >= 0) overlayGroup.add(faceOverlay(m, gi, d.type === 'finish' ? (d as { color: string }).color : css('--accent'), 0.5)); }
      }
      if (m && d && (d.type === 'shell' || d.type === 'draft' || d.type === 'split' || d.type === 'thicken' || d.type === 'thread' || d.type === 'combine' || d.type === 'movebody')) {
        for (const p of (d.faces ?? []) as V3[]) { const gi = faceGroupContaining(m, p); if (gi >= 0) overlayGroup.add(faceOverlay(m, gi, css('--accent'), 0.45)); }
        if (hoverFace >= 0 && hoverFace < m.faceGroups.length) overlayGroup.add(faceOverlay(m, hoverFace, css('--hover'), 0.35));
      }
      if (state.mesh && s.fem && s.fem.part === s.active && (s.dialog as { kind?: string } | null)?.kind === 'fem' && (!s.fem.res || s.tool === 'femFace')) {
        const fm = state.mesh;
        for (const g of s.fem.fixed) if (g < fm.faceGroups.length) overlayGroup.add(faceOverlay(fm, g, '#2f6fe0', 0.5));
        for (const l of s.fem.loads) for (const g of l.faces) if (g < fm.faceGroups.length) overlayGroup.add(faceOverlay(fm, g, '#e0452f', 0.5));
        if (s.tool === 'femFace' && hoverFace >= 0 && hoverFace < fm.faceGroups.length) overlayGroup.add(faceOverlay(fm, hoverFace, css('--hover'), 0.35));
      }
      if (s.tool === 'epPick' && state.mesh && hoverFace >= 0 && hoverFace < state.mesh.faceGroups.length) overlayGroup.add(faceOverlay(state.mesh, hoverFace, css('--hover'), 0.4));
      if (m && state.hoverEdge >= 0 && state.hoverEdge < m.edgeGroups.length && (s.tool === 'pickEdges' || s.tool === 'pickFlangeEdge' || s.tool === 'projectGeom' || s.tool === 'measure' || s.tool === 'epEdge' || s.tool === 'holeEdge1' || s.tool === 'holeEdge2')) {
        overlayGroup.add(V.segs(groupPts(state.hoverEdge, m), V.lineMat(css('--hover'), 4, false, false)));
      }
      // aristas ya elegidas para el ePoint
      if (s.tool === 'epEdge' && state.mesh) for (const gi of s.epEdges) if (gi < state.mesh.edgeGroups.length) overlayGroup.add(V.segs(groupPts(gi, state.mesh), V.lineMat(css('--accent'), 4, false, false)));
      V.request();
    };

    // ---------- Bocetos ----------
    const entColor = (s: State, e: SkEntity, active: boolean) => {
      if (!active) return css('--sketch-idle');
      if (s.selEntities.includes(e.id) || e.id === s.selEntity) return css('--accent');
      if (e.ref) return css('--sk-ref');
      if (s.skInfo && !s.skInfo.under.includes(e.id) && s.skInfo.ok) return css('--sk-full');
      return css('--sketch');
    };
    const buildSketches = (s: State) => {
      V.clearGroup(sketchGroup); state.skSegs.clear();
      const ev = safeEval(s);
      state.work = resolveWorkPlanes(s.doc, ev);
      const used = consumedSketches(s.doc);
      for (const f of s.doc.features) {
        if (f.type !== 'sketch' || f.suppressed) continue;
        const active = f.id === s.sketchId;
        if (!active && used.has(f.id)) continue;
        let fr: Frame; try { fr = planeFrame(f.plane, ev, state.work); } catch { continue; }
        if (!isFinite(fr.origin[0])) continue;
        const byColor = new Map<string, { solid: number[]; dash: number[]; center: number[] }>();
        const dots: number[] = [];
        const hov = active ? state.hoverPick : null;
        for (const e of f.entities) {
          let o; try { o = entityOutline(e, ev); } catch { continue; }
          if (o.pts.some((p) => !isFinite(p[0]) || !isFinite(p[1]))) continue;
          let col = entColor(s, e, active);
          if (hov && hov.ref.e === e.id && hov.kind !== 'point' && !s.selEntities.includes(e.id)) col = css('--hover');
          if (!byColor.has(col)) byColor.set(col, { solid: [], dash: [], center: [] });
          const bc = byColor.get(col)!;
          const target = e.type === 'line' && e.center ? bc.center : e.construction ? bc.dash : bc.solid;
          if (e.type === 'point') { const p = toWorld(fr, o.pts[0][0], o.pts[0][1]); dots.push(...p); continue; }
          const n = o.pts.length;
          for (let i = 0; i < (o.closed ? n : n - 1); i++) target.push(...toWorld(fr, o.pts[i][0], o.pts[i][1]), ...toWorld(fr, o.pts[(i + 1) % n][0], o.pts[(i + 1) % n][1]));
          if (e.type === 'text' && active) {
            // vista previa del texto: rectángulo (el contorno real se genera en el núcleo)
          }
        }
        state.skSegs.set(f.id, [...byColor.values()].flatMap((g) => [...g.solid, ...g.dash, ...g.center]));
        for (const [col, g] of byColor) {
          if (g.solid.length) sketchGroup.add(V.segs(g.solid, V.lineMat(col, active ? 2 : 1.5, false, !active)));
          const wpp = V.worldPerPx();
          // construcción: muy fina y discontinua; línea eje: trazo largo – punto
          if (g.dash.length) sketchGroup.add(V.segs(patternSegs(g.dash, [5 * wpp, 4 * wpp]), V.lineMat(col, 0.8, false, false)));
          if (g.center.length) sketchGroup.add(V.segs(patternSegs(g.center, [16 * wpp, 3 * wpp, 2.5 * wpp, 3 * wpp]), V.lineMat(col, 1.2, false, false)));
        }
        if (active) {
          state.frame = fr;
          // extremos y centros
          const pts: number[] = [], ptsSel: number[] = [];
          for (const q of sketchPoints(f, ev)) {
            if (q.ref.e === 'O') continue;
            const e = f.entities.find((x) => x.id === q.ref.e);
            if (e?.type === 'point' || (e?.type === 'rect' && q.ref.k === 'c')) continue;
            (hov?.kind === 'point' && hov.ref.e === q.ref.e && hov.ref.k === q.ref.k ? ptsSel : pts).push(...toWorld(fr, q.p[0], q.p[1]));
          }
          const P = (arr: number[], color: string, size: number) => {
            if (!arr.length) return;
            const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
            const pm = new THREE.Points(g, new THREE.PointsMaterial({ color, size: size * dpr(), sizeAttenuation: false, depthTest: false, transparent: true }));
            pm.renderOrder = 6; sketchGroup.add(pm);
          };
          P(pts, css('--sketch'), 4.5);
          P(ptsSel, css('--hover'), 8);
          P(dots, css('--sketch'), 6);
          const step = niceStep(V.worldPerPx()) * 5;
          const ext = Math.max(200, V.bbox.getSize(new THREE.Vector3()).length());
          const half = Math.ceil(ext / step) * step;
          const gpts: number[] = [];
          for (let t = -half; t <= half + 1e-9; t += step) {
            if (Math.abs(t) < 1e-9) continue;
            gpts.push(...toWorld(fr, t, -half), ...toWorld(fr, t, half), ...toWorld(fr, -half, t), ...toWorld(fr, half, t));
          }
          const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gpts, 3));
          const grid = new THREE.LineSegments(gg, new THREE.LineBasicMaterial({ color: css('--grid'), transparent: true, opacity: 0.55, depthWrite: false }));
          grid.renderOrder = -1;
          sketchGroup.add(grid);
          const ax = hov?.kind === 'line' && (hov.ref.e === 'X' || hov.ref.e === 'Y') ? hov.ref.e : '';
          sketchGroup.add(V.segs([...toWorld(fr, -half, 0), ...toWorld(fr, half, 0)], V.lineMat(ax === 'X' ? css('--hover') : '#d0443e', ax === 'X' ? 2.5 : 1, ax !== 'X', false)));
          sketchGroup.add(V.segs([...toWorld(fr, 0, -half), ...toWorld(fr, 0, half)], V.lineMat(ax === 'Y' ? css('--hover') : '#3fa34d', ax === 'Y' ? 2.5 : 1, ax !== 'Y', false)));
          P([...toWorld(fr, 0, 0)], css('--sk-ref'), 7);
        } else if (dots.length) {
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(dots, 3));
          sketchGroup.add(new THREE.Points(g, new THREE.PointsMaterial({ color: css('--sketch-idle'), size: 5 * dpr(), sizeAttenuation: false })));
        }
      }
      if (!s.sketchId) state.frame = null;
      buildPlanes(s);
      buildDims(s);
      buildPreview(s);
      updateLabels();
      V.request();
    };

    const buildPlanes = (s: State) => {
      V.clearGroup(originGroup);
      const size = Math.max(80, V.bbox.getSize(new THREE.Vector3()).length() * 0.45);
      const quad = (fr: Frame, key: string, show: boolean, label: string) => {
        if (!show) return;
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => tv(toWorld(fr, (u * size) / 2, (v * size) / 2)));
        const geo = new THREE.BufferGeometry().setFromPoints([corners[0], corners[1], corners[2], corners[0], corners[2], corners[3]]);
        const hov = state.hoverPlane === key;
        const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: css(hov ? '--accent' : '--plane'), transparent: true, opacity: hov ? 0.35 : 0.14, side: THREE.DoubleSide, depthWrite: false }));
        mesh.userData.plane = key; mesh.userData.label = label;
        originGroup.add(mesh);
        const border: number[] = [];
        for (let i = 0; i < 4; i++) border.push(...corners[i].toArray(), ...corners[(i + 1) % 4].toArray());
        originGroup.add(V.segs(border, V.lineMat(css(hov ? '--accent' : '--plane'), hov ? 2 : 1, false, true)));
      };
      (['XY', 'XZ', 'YZ'] as StdPlane[]).forEach((name) => {
        const p = PLANE_STD[name];
        quad({ origin: [0, 0, 0], xDir: p.xDir, normal: p.normal, yDir: v3.cross(p.normal, p.xDir) }, name, s.tool === 'pickPlane' || s.tool === 'pickWorkBase' || s.tool === 'projFace', `Plano ${name}`);
      });
      for (const f of s.doc.features) {
        if (f.type === 'workplane' && !f.suppressed) {
          const fr = state.work.get(f.id);
          if (fr && s.mode !== 'sketch') quad(fr, 'work:' + f.id, true, f.name);
        }
        if ((f.type === 'workaxis' || f.type === 'workpoint') && !f.suppressed && s.mode !== 'sketch') {
          try {
            const ev = safeEval(s);
            if (f.type === 'workaxis') {
              const o = f.origin.map(ev) as V3, d = v3.norm(f.dir.map(ev) as V3), L = size * 0.6;
              originGroup.add(V.segs([...v3.add(o, v3.mul(d, -L)), ...v3.add(o, v3.mul(d, L))], V.lineMat(css('--plane'), 1.5, true, true)));
            } else {
              const o = f.origin.map(ev) as V3;
              const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o, 3));
              originGroup.add(new THREE.Points(g, new THREE.PointsMaterial({ color: css('--plane'), size: 9 * dpr(), sizeAttenuation: false })));
            }
          } catch { /* expresión inválida */ }
        }
        if (f.type === 'sketch3d' && !f.suppressed && s.mode !== 'sketch') {
          try {
            const pts = sketch3dPolyline(f, safeEval(s));
            const flat: number[] = [];
            for (const pl of pts) for (let i = 0; i + 1 < pl.length; i++) flat.push(...pl[i], ...pl[i + 1]);
            originGroup.add(V.segs(flat, V.lineMat('#d9480f', 2, true, false)));
          } catch { /* expresión inválida */ }
        }
      }
    };

    // ---------- Cotas y restricciones (gráficos) ----------
    const dimPrims = (sk: SketchF, ev: Ev, c: SkConstraint): { lines: V2[][]; arrows: [V2, V2][]; text: V2 } | null => {
      const wpp = V.worldPerPx(), ext = wpp * 6, ah = wpp * 9;
      const pos = c.pos ?? [0, 0];
      const arrowsAt = (A: V2, B: V2): [V2, V2][] => { const d = dist2(A, B) || 1; const u: V2 = [(B[0] - A[0]) / d, (B[1] - A[1]) / d]; return [[A, u], [B, [-u[0], -u[1]]]]; };
      const aligned = (A: V2, B: V2): { lines: V2[][]; arrows: [V2, V2][]; text: V2 } => {
        const d = dist2(A, B) || 1e-9, u: V2 = [(B[0] - A[0]) / d, (B[1] - A[1]) / d], n: V2 = [-u[1], u[0]];
        const o = (pos[0] - A[0]) * n[0] + (pos[1] - A[1]) * n[1], s = Math.sign(o) || 1;
        const A2: V2 = [A[0] + n[0] * o, A[1] + n[1] * o], B2: V2 = [B[0] + n[0] * o, B[1] + n[1] * o];
        return { lines: [[A, [A2[0] + n[0] * ext * s, A2[1] + n[1] * ext * s]], [B, [B2[0] + n[0] * ext * s, B2[1] + n[1] * ext * s]], [A2, B2]], arrows: arrowsAt(A2, B2), text: pos };
      };
      try {
        switch (c.kind) {
          case 'len': { const L = refLine(sk, c.a, ev)!; return aligned(L[0], L[1]); }
          case 'dist': {
            if (refKind(sk, c.a) === 'line') { const L = refLine(sk, c.a, ev)!; return aligned(L[0], L[1]); }
            return aligned(refPoint(sk, c.a, ev)!, refPoint(sk, c.b!, ev)!);
          }
          case 'hdist': case 'vdist': {
            const A = refPoint(sk, c.a, ev)!, B = refPoint(sk, c.b!, ev)!;
            if (c.kind === 'hdist') {
              const y = pos[1], A2: V2 = [A[0], y], B2: V2 = [B[0], y], s = (k: V2) => Math.sign(y - k[1]) || 1;
              return { lines: [[A, [A[0], y + ext * s(A)]], [B, [B[0], y + ext * s(B)]], [A2, B2]], arrows: arrowsAt(A2, B2), text: pos };
            }
            const x = pos[0], A2: V2 = [x, A[1]], B2: V2 = [x, B[1]], s = (k: V2) => Math.sign(x - k[0]) || 1;
            return { lines: [[A, [x + ext * s(A), A[1]]], [B, [x + ext * s(B), B[1]]], [A2, B2]], arrows: arrowsAt(A2, B2), text: pos };
          }
          case 'pldist': case 'lldist': {
            const P = c.kind === 'pldist' ? refPoint(sk, c.a, ev)! : refLine(sk, c.a, ev)![0];
            const L = refLine(sk, c.b!, ev)!; const d = [L[1][0] - L[0][0], L[1][1] - L[0][1]], dl = Math.hypot(d[0], d[1]) || 1;
            const t = ((P[0] - L[0][0]) * d[0] + (P[1] - L[0][1]) * d[1]) / (dl * dl);
            const F: V2 = [L[0][0] + d[0] * t, L[0][1] + d[1] * t];
            return { lines: [[P, F]], arrows: arrowsAt(P, F), text: pos };
          }
          case 'radius': case 'diameter': {
            const C = refCurve(sk, c.a, ev)!; const dir = [pos[0] - C.c[0], pos[1] - C.c[1]], dl = Math.hypot(dir[0], dir[1]) || 1;
            const u: V2 = [dir[0] / dl, dir[1] / dl], E: V2 = [C.c[0] + u[0] * C.r, C.c[1] + u[1] * C.r];
            if (c.kind === 'radius') return { lines: [[C.c, E], [E, pos]], arrows: [[E, [-u[0], -u[1]]]], text: pos };
            const E2: V2 = [C.c[0] - u[0] * C.r, C.c[1] - u[1] * C.r];
            return { lines: [[E2, E], [E, pos]], arrows: [[E, [-u[0], -u[1]]], [E2, u]], text: pos };
          }
          case 'angle': {
            const L1 = refLine(sk, c.a, ev)!, L2 = refLine(sk, c.b!, ev)!;
            const d1 = [L1[1][0] - L1[0][0], L1[1][1] - L1[0][1]], d2 = [L2[1][0] - L2[0][0], L2[1][1] - L2[0][1]];
            const den = d1[0] * d2[1] - d1[1] * d2[0];
            let X: V2 = L1[0];
            if (Math.abs(den) > 1e-12) { const t = ((L2[0][0] - L1[0][0]) * d2[1] - (L2[0][1] - L1[0][1]) * d2[0]) / den; X = [L1[0][0] + d1[0] * t, L1[0][1] + d1[1] * t]; }
            const R = dist2(pos, X) || wpp * 40;
            const a1 = Math.atan2(d1[1], d1[0]); let a2 = a1 + (c.sense ?? 1) * ev(c.expr ?? '0') * D2R;
            const ap = Math.atan2(pos[1] - X[1], pos[0] - X[0]);
            // elegir el cuadrante que contiene la etiqueta
            const inSweep = (a0: number, sw: number, a: number) => { let x = (a - a0) * Math.sign(sw); while (x < 0) x += 2 * Math.PI; while (x > 2 * Math.PI) x -= 2 * Math.PI; return x <= Math.abs(sw); };
            let s0 = a1, sw = a2 - a1;
            if (!inSweep(s0, sw, ap)) { s0 = a1 + Math.PI; a2 = s0 + sw; if (!inSweep(s0, sw, ap)) { s0 = a1; sw = -(2 * Math.PI - Math.abs(sw)) * Math.sign(sw); } }
            const arc: V2[] = []; for (let i = 0; i <= 32; i++) { const a = s0 + (sw * i) / 32; arc.push([X[0] + R * Math.cos(a), X[1] + R * Math.sin(a)]); }
            return { lines: [arc], arrows: [], text: pos };
          }
        }
      } catch { return null; }
      return null;
    };
    const buildDims = (s: State) => {
      V.clearGroup(dimGroup);
      const sk = activeSketch(s), fr = state.frame;
      if (!sk || !fr || s.mode !== 'sketch') { V.request(); return; }
      const ev = safeEval(s), W = (p: V2) => toWorld(fr, p[0], p[1]);
      const norm: number[] = [], sel: number[] = [], drv: number[] = [];
      const wpp = V.worldPerPx();
      for (const c of sk.constraints ?? []) {
        if (c.type !== 'dim') continue;
        const g = dimPrims(sk, ev, c); if (!g) continue;
        const tgt = c.id === s.selCon ? sel : c.driven ? drv : norm;
        for (const l of g.lines) for (let i = 0; i + 1 < l.length; i++) tgt.push(...W(l[i]), ...W(l[i + 1]));
        for (const [P, u] of g.arrows) {
          const L = wpp * 9, w = wpp * 3, n: V2 = [-u[1], u[0]];
          const b: V2 = [P[0] + u[0] * L, P[1] + u[1] * L];
          tgt.push(...W(P), ...W([b[0] + n[0] * w, b[1] + n[1] * w]), ...W(P), ...W([b[0] - n[0] * w, b[1] - n[1] * w]));
        }
      }
      if (norm.length) dimGroup.add(V.segs(norm, V.lineMat(css('--sk-dim'), 1.2, false, false)));
      if (drv.length) dimGroup.add(V.segs(drv, V.lineMat(css('--sk-dim'), 1, true, false)));
      if (sel.length) dimGroup.add(V.segs(sel, V.lineMat(css('--accent'), 2, false, false)));
      V.request();
    };

    const conAnchor = (sk: SketchF, ev: Ev, r: GRef): V2 | null => {
      const k = refKind(sk, r);
      if (k === 'point') return refPoint(sk, r, ev);
      if (k === 'line') { if (r.e === 'X') return [V.worldPerPx() * 60, 0]; if (r.e === 'Y') return [0, V.worldPerPx() * 60]; const L = refLine(sk, r, ev); return L ? [(L[0][0] + L[1][0]) / 2, (L[0][1] + L[1][1]) / 2] : null; }
      if (k === 'curve') { const C = refCurve(sk, r, ev); return C ? [C.c[0], C.c[1] + C.r] : null; }
      return null;
    };
    const updateLabels = () => {
      const s = useStore.getState();
      const sk = activeSketch(s);
      if (!sk || s.mode !== 'sketch' || !state.frame) { setDims((l) => (l.length ? [] : l)); setGlyphs((l) => (l.length ? [] : l)); return; }
      const ev = safeEval(s), fr = state.frame;
      const scr = (p: V2) => V.project(toWorld(fr, p[0], p[1]));
      const out: DimLabel[] = [];
      for (const c of sk.constraints ?? []) {
        if (c.type !== 'dim' || !c.pos) continue;
        const q = scr(c.pos), val = c.driven ? dimValue(sk, ev, c) : ev(c.expr ?? '0');
        const pre = c.kind === 'diameter' ? 'Ø' : c.kind === 'radius' ? 'R' : '';
        const unit = c.kind === 'angle' ? '°' : '';
        const txt = `${pre}${fmt(val, 2)}${unit}`;
        out.push({ id: c.id, x: q.x, y: q.y, text: c.driven ? `(${txt})` : txt, expr: c.expr ?? '', fx: !c.driven && !isLiteral(c.expr ?? ''), driven: !!c.driven, sel: c.id === s.selCon });
      }
      setDims(out);
      const gl: Glyph[] = [];
      if (s.showCons) {
        const stack = new Map<string, number>();
        const showFor = new Set([...s.selEntities, s.selEntity ?? '']);
        for (const c of sk.constraints ?? []) {
          if (c.type === 'dim') continue;
          if (c.type === 'coincident' && !showFor.has(c.a.e) && !showFor.has(c.b?.e ?? '') && c.id !== s.selCon) continue;
          const a = conAnchor(sk, ev, c.type === 'symmetric' ? c.c! : c.a); if (!a) continue;
          const q = scr(a), key = `${Math.round(q.x / 20)},${Math.round(q.y / 20)}`, n = stack.get(key) ?? 0; stack.set(key, n + 1);
          gl.push({ id: c.id, x: q.x + 12 + n * 17, y: q.y - 12, g: CONSTRAINT_GLYPH[c.type], title: CONSTRAINT_NAMES[c.type], sel: c.id === s.selCon });
        }
      }
      setGlyphs(gl);
    };

    // ---------- Vista previa de la herramienta ----------
    const buildPreview = (s: State) => {
      V.clearGroup(previewObj);
      const fr = state.frame, hs = state.hover;
      snapMarker.visible = false;
      if (!fr || s.mode !== 'sketch') { V.request(); return; }
      const W = (p: V2) => toWorld(fr, p[0], p[1]);
      const pts: number[] = [], aux: number[] = [];
      // marcador de referencia a objetos (símbolo tipo AutoCAD y nombre)
      if (hs?.mode && s.tool) { const q = V.project(W(hs.p)), r = V.renderer.domElement.getBoundingClientRect(); showSnapHint(r.left + q.x, r.top + q.y, hs.mode); }
      else { showSnapHint(null); if (hs && (hs.ref || hs.mid || hs.on)) { snapMarker.visible = true; snapMarker.position.copy(tv(W(hs.p))); (snapMarker.material as THREE.MeshBasicMaterial).color.set(hs.mid ? 0x3fa34d : hs.on ? 0x1d6fb0 : 0xf2b600); } }
      const h = hs?.p;
      const c = state.clicks.map((x) => x.p);
      const loop = (ps: V2[], closed = true, arr = pts) => { for (let i = 0; i < ps.length - (closed ? 0 : 1); i++) arr.push(...W(ps[i]), ...W(ps[(i + 1) % ps.length])); };
      const circ = (cx: V2, r: number, n = 72, rot = 0) => { const ps: V2[] = []; for (let i = 0; i < n; i++) { const a = rot + (i / n) * Math.PI * 2; ps.push([cx[0] + r * Math.cos(a), cx[1] + r * Math.sin(a)]); } return ps; };
      const t = s.tool;
      if (h && t) {
        if (t === 'line' && state.chain.length) pts.push(...W(state.chain[state.chain.length - 1].p), ...W(h));
        if (t === 'rect' && c.length === 1) loop([c[0], [h[0], c[0][1]], h, [c[0][0], h[1]]]);
        if (t === 'rectc' && c.length === 1) { const d = [h[0] - c[0][0], h[1] - c[0][1]]; loop([[c[0][0] - d[0], c[0][1] - d[1]], [h[0], c[0][1] - d[1]], h, [c[0][0] - d[0], h[1]]]); }
        if (t === 'rect3') {
          if (c.length === 1) pts.push(...W(c[0]), ...W(h));
          if (c.length === 2) { const u = [c[1][0] - c[0][0], c[1][1] - c[0][1]], ul = Math.hypot(u[0], u[1]) || 1, n = [-u[1] / ul, u[0] / ul]; const o = (h[0] - c[1][0]) * n[0] + (h[1] - c[1][1]) * n[1]; loop([c[0], c[1], [c[1][0] + n[0] * o, c[1][1] + n[1] * o], [c[0][0] + n[0] * o, c[0][1] + n[1] * o]]); }
        }
        if ((t === 'circle' || t === 'npoly') && c.length === 1) {
          const r = dist2(h, c[0]);
          loop(circ(c[0], r, t === 'circle' ? 72 : 6, t === 'npoly' ? Math.atan2(h[1] - c[0][1], h[0] - c[0][0]) : 0));
          aux.push(...W(c[0]), ...W(h));
        }
        if (t === 'circle3' && c.length >= 1) { if (c.length === 1) pts.push(...W(c[0]), ...W(h)); else { const C = circleFrom3(c[0], c[1], h); if (C) loop(circ(C.c, C.r)); } }
        if (t === 'arc' && c.length >= 1) {
          const r = dist2(c[1] ?? h, c[0]);
          if (c.length === 1) aux.push(...W(c[0]), ...W(h));
          else {
            const a0 = Math.atan2(c[1][1] - c[0][1], c[1][0] - c[0][0]); let a1 = Math.atan2(h[1] - c[0][1], h[0] - c[0][0]);
            while (a1 <= a0) a1 += Math.PI * 2;
            const ps: V2[] = []; for (let i = 0; i <= 48; i++) { const a = a0 + ((a1 - a0) * i) / 48; ps.push([c[0][0] + r * Math.cos(a), c[0][1] + r * Math.sin(a)]); }
            loop(ps, false);
          }
        }
        if (t === 'arc3' && c.length >= 1) {
          if (c.length === 1) aux.push(...W(c[0]), ...W(h));
          else { const ps = arc3Points(c[0], c[1], h); if (ps) loop(ps, false); else pts.push(...W(c[0]), ...W(c[1])); }
        }
        if (t === 'arctan' && c.length === 1) { const a = tangentArc(s, c[0], h); if (a) loop(a.pts, false); }
        if (t === 'slot' && c.length >= 1) {
          if (c.length === 1) aux.push(...W(c[0]), ...W(h));
          else {
            const a = c[0], b = c[1], L = dist2(a, b) || 1;
            const nx = -(b[1] - a[1]) / L, ny = (b[0] - a[0]) / L;
            const w = Math.abs((h[0] - a[0]) * nx + (h[1] - a[1]) * ny) * 2;
            loop([[a[0] + nx * w / 2, a[1] + ny * w / 2], [b[0] + nx * w / 2, b[1] + ny * w / 2], [b[0] - nx * w / 2, b[1] - ny * w / 2], [a[0] - nx * w / 2, a[1] - ny * w / 2]]);
          }
        }
        if (t === 'ellipse' && c.length >= 1) {
          if (c.length === 1) aux.push(...W(c[0]), ...W(h));
          else {
            const rx = dist2(c[1], c[0]), rot = Math.atan2(c[1][1] - c[0][1], c[1][0] - c[0][0]);
            const ry = Math.abs(-(h[0] - c[0][0]) * Math.sin(rot) + (h[1] - c[0][1]) * Math.cos(rot)) || rx * 0.5;
            const ps: V2[] = []; for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2, x = rx * Math.cos(a), y = ry * Math.sin(a); ps.push([c[0][0] + x * Math.cos(rot) - y * Math.sin(rot), c[0][1] + x * Math.sin(rot) + y * Math.cos(rot)]); }
            loop(ps);
          }
        }
        if (t === 'spline' && c.length >= 1) {
          const P = [...c, h];
          if (P.length >= 2) { const out: V2[] = []; for (let i = 0; i < P.length - 1; i++) out.push(P[i]); out.push(h); loop(splineLocal(P), false); }
        }
      }
      if (state.picks.length && (t === 'skdim' || t === 'constrain')) {
        const sk = activeSketch(s);
        if (sk) for (const pk of state.picks) highlightPick(sk, safeEval(s), pk, pts);
      }
      if (pts.length) previewObj.add(V.segs(pts, V.lineMat(css('--accent'), 2, false, false)));
      if (aux.length) previewObj.add(V.segs(aux, V.lineMat(css('--accent'), 1, true, false)));
      V.request();
    };
    const highlightPick = (sk: SketchF, ev: Ev, pk: Pick, out: number[]) => {
      const fr = state.frame!; const W = (p: V2) => toWorld(fr, p[0], p[1]);
      if (pk.kind === 'point') { const r = V.worldPerPx() * 5, p = pk.p; out.push(...W([p[0] - r, p[1]]), ...W([p[0] + r, p[1]]), ...W([p[0], p[1] - r]), ...W([p[0], p[1] + r])); return; }
      if (pk.kind === 'line') { const L = refLine(sk, pk.ref, ev); if (L) out.push(...W(L[0]), ...W(L[1])); return; }
      const e = sk.entities.find((x) => x.id === pk.ref.e); if (!e) return;
      const o = entityOutline(e, ev); for (let i = 0; i < o.pts.length - (o.closed ? 0 : 1); i++) out.push(...W(o.pts[i]), ...W(o.pts[(i + 1) % o.pts.length]));
    };
    const splineLocal = (P: V2[]): V2[] => {
      const out: V2[] = [];
      const n = P.length, at = (i: number) => P[Math.max(0, Math.min(n - 1, i))];
      for (let i = 0; i < n - 1; i++) {
        const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
        const b: V2 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], cc: V2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
        for (let k = i === 0 ? 0 : 1; k <= 12; k++) { const t = k / 12, u = 1 - t; out.push([u * u * u * p1[0] + 3 * u * u * t * b[0] + 3 * u * t * t * cc[0] + t * t * t * p2[0], u * u * u * p1[1] + 3 * u * u * t * b[1] + 3 * u * t * t * cc[1] + t * t * t * p2[1]]); }
      }
      return out;
    };
    const arc3Points = (a: V2, b: V2, m: V2): V2[] | null => {
      const C = circleFrom3(a, m, b); if (!C) return null;
      const ang = (p: V2) => Math.atan2(p[1] - C.c[1], p[0] - C.c[0]);
      const t0 = ang(a), norm = (t: number) => { while (t < t0) t += 2 * Math.PI; while (t >= t0 + 2 * Math.PI) t -= 2 * Math.PI; return t; };
      const ccw = norm(ang(m)) < norm(ang(b));
      const sw = ccw ? norm(ang(b)) - t0 : -(2 * Math.PI - (norm(ang(b)) - t0));
      const out: V2[] = []; for (let i = 0; i <= 48; i++) { const t = t0 + (sw * i) / 48; out.push([C.c[0] + C.r * Math.cos(t), C.c[1] + C.r * Math.sin(t)]); }
      return out;
    };
    /** Arco tangente al final de una línea (start debe ser un extremo de línea). */
    const tangentArc = (s: State, start: V2, end: V2) => {
      const sk = activeSketch(s); if (!sk) return null;
      const ev = safeEval(s);
      let tan: V2 | null = null, ref: GRef | null = null, line = '';
      for (const e of sk.entities) {
        if (e.type !== 'line') continue;
        const g = entG(e, ev), A = pointOf(e, 'a', g), B = pointOf(e, 'b', g);
        if (dist2(A, start) < 1e-6) { tan = [A[0] - B[0], A[1] - B[1]]; ref = { e: e.id, k: 'a' }; line = e.id; break; }
        if (dist2(B, start) < 1e-6) { tan = [B[0] - A[0], B[1] - A[1]]; ref = { e: e.id, k: 'b' }; line = e.id; break; }
      }
      if (!tan) return null;
      const tl = Math.hypot(tan[0], tan[1]); tan = [tan[0] / tl, tan[1] / tl];
      const n: V2 = [-tan[1], tan[0]], q: V2 = [end[0] - start[0], end[1] - start[1]];
      const den = 2 * (n[0] * q[0] + n[1] * q[1]); if (Math.abs(den) < 1e-9) return null;
      const sd = (q[0] * q[0] + q[1] * q[1]) / den, C: V2 = [start[0] + n[0] * sd, start[1] + n[1] * sd], r = Math.abs(sd);
      const a0 = Math.atan2(start[1] - C[1], start[0] - C[0]), a1 = Math.atan2(end[1] - C[1], end[0] - C[0]);
      const ccw = sd > 0; // giro a la izquierda
      let sw = a1 - a0; if (ccw) { while (sw <= 0) sw += 2 * Math.PI; } else { while (sw >= 0) sw -= 2 * Math.PI; }
      const pts: V2[] = []; for (let i = 0; i <= 48; i++) { const a = a0 + (sw * i) / 48; pts.push([C[0] + r * Math.cos(a), C[1] + r * Math.sin(a)]); }
      return { C, r, a0: a0 / D2R, a1: a1 / D2R, ccw, pts, ref: ref!, line };
    };

    // ---------- Selección en el boceto ----------
    const toLocal = (ev: { clientX: number; clientY: number }): V2 | null => {
      const fr = state.frame; if (!fr) return null;
      const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(tv(fr.normal), tv(fr.origin));
      const hit = V.ray(ev).ray.intersectPlane(pl, new THREE.Vector3());
      if (!hit) return null;
      const d = hit.sub(tv(fr.origin));
      return [d.dot(tv(fr.xDir)), d.dot(tv(fr.yDir))];
    };
    const screenOfLocal = (p: V2) => V.project(toWorld(state.frame!, p[0], p[1]));
    api.current = {
      screenOf: (p) => (state.frame ? screenOfLocal(p) : { x: 0, y: 0 }),
      startLabelDrag: (id, e) => {
        const s = useStore.getState();
        state.labelDrag = { id, base: s.doc, moved: false };
        e.stopPropagation();
        const mv = (ev: PointerEvent) => {
          const ld = state.labelDrag; if (!ld) return;
          const p = toLocal(ev); if (!p) return;
          ld.moved = true;
          const st = useStore.getState(), sid = st.sketchId;
          const doc = structuredClone(st.doc);
          const sk = doc.features.find((f) => f.id === sid) as SketchF;
          const c = sk.constraints?.find((x) => x.id === id); if (c) c.pos = [Number(p[0].toFixed(3)), Number(p[1].toFixed(3))];
          useStore.setState({ doc });
        };
        const up = () => {
          window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up);
          const ld = state.labelDrag; state.labelDrag = null;
          if (ld?.moved) { const st = useStore.getState(); useStore.setState({ past: [...st.past.slice(-99), ld.base], future: [], dirty: true }); }
        };
        window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
      },
    };

    const pickAt = (ev: { clientX: number; clientY: number }, want: 'any' | 'point' | 'line' | 'curve' | 'linecurve' | 'nopoint' = 'any'): Pick | null => {
      const s = useStore.getState(); const sk = activeSketch(s); if (!sk || !state.frame) return null;
      const evl = safeEval(s), m = V.local(ev);
      const sd = (p: V2) => { const q = screenOfLocal(p); return Math.hypot(q.x - m.x, q.y - m.y); };
      const local = toLocal(ev);
      if (want === 'any' || want === 'point') {
        let best: Pick | null = null, bd = 9;
        for (const q of sketchPoints(sk, evl)) { const d = sd(q.p); if (d < bd) { bd = d; best = { kind: 'point', ref: q.ref, p: q.p }; } }
        if (best || want === 'point') return best;
      }
      let best: Pick | null = null, bd = 7;
      const segPx = (a: V2, b: V2) => { const A = screenOfLocal(a), B = screenOfLocal(b); return distToSeg([m.x, m.y], [A.x, A.y], [B.x, B.y]); };
      for (const e of sk.entities) {
        const g = entG(e, evl);
        if (want !== 'curve') for (const k of segKeys(e)) {
          const [a, b] = segOf(e, k, g); const d = segPx(a, b);
          if (d < bd) { bd = d; best = { kind: 'line', ref: k ? { e: e.id, k } : { e: e.id }, p: local ?? a }; }
        }
        if (want !== 'line' && (e.type === 'circle' || e.type === 'arc')) {
          const o = entityOutline(e, evl);
          for (let i = 0; i < o.pts.length - (o.closed ? 0 : 1); i++) { const d = segPx(o.pts[i], o.pts[(i + 1) % o.pts.length]); if (d < bd) { bd = d; best = { kind: 'curve', ref: { e: e.id }, p: local ?? o.pts[i] }; } }
        }
        if (want === 'any' && !segKeys(e).length && !(e.type === 'circle' || e.type === 'arc')) {
          const o = entityOutline(e, evl);
          if (o.pts.length === 1) { const d = sd(o.pts[0]); if (d < bd) { bd = d; best = { kind: 'entity', ref: { e: e.id }, p: o.pts[0] }; } }
          for (let i = 0; i < o.pts.length - (o.closed ? 0 : 1); i++) { const d = segPx(o.pts[i], o.pts[(i + 1) % o.pts.length]); if (d < bd) { bd = d; best = { kind: 'entity', ref: { e: e.id }, p: local ?? o.pts[i] }; } }
        }
      }
      if (!best && want !== 'curve' && local) {
        // ejes del boceto
        const ax = Math.abs(screenOfLocal([local[0], 0]).y - m.y), ay = Math.abs(screenOfLocal([0, local[1]]).x - m.x);
        if (ax < 6) best = { kind: 'line', ref: { e: 'X' }, p: [local[0], 0] };
        else if (ay < 6) best = { kind: 'line', ref: { e: 'Y' }, p: [0, local[1]] };
      }
      return best;
    };

    /** Forzado de cursor para las herramientas de dibujo: referencias a objetos tipo AutoCAD (final, medio, centro, cuadrante,
     *  intersección, perpendicular, tangente, cercano, nodo, origen) y alineación H/V. F3 las activa o desactiva. */
    const snap = (ev: { clientX: number; clientY: number }, raw: V2, from?: V2): Snap => {
      const s = useStore.getState(); const sk = activeSketch(s);
      const m = V.local(ev);
      const sd = (p: V2) => { const q = screenOfLocal(p); return Math.hypot(q.x - m.x, q.y - m.y); };
      const os = osCfg();
      if (sk && os.on) {
        const evl = safeEval(s), M = os.modes;
        let best: Snap | null = null, bd = 11, bp = 99;
        const cand = (p: V2, mode: OsMode, extra: Partial<Snap> = {}) => {
          if (!M.has(mode) || !isFinite(p[0]) || !isFinite(p[1])) return;
          const d = sd(p), pr = OS_PRIO[mode];
          if (d < bd - 0.5 || (d < bd + 2 && pr < bp)) { bd = Math.min(d, bd); bp = pr; best = { p, mode, ...extra }; }
        };
        // puntos de las entidades: finales, centros, nodos y origen
        for (const q of sketchPoints(sk, evl)) {
          if (q.ref.e === 'O') { cand(q.p, 'ori', { ref: q.ref }); continue; }
          const e = sk.entities.find((x) => x.id === q.ref.e);
          const mode: OsMode = e?.type === 'point' ? 'nod' : q.ref.k === 'c' || q.ref.k === 'c1' || q.ref.k === 'c2' ? (e?.type === 'text' ? 'nod' : 'cen') : 'end';
          cand(q.p, mode, { ref: q.ref });
        }
        // origen 0,0,0 del modelo proyectado al plano del boceto (si no coincide con el del boceto)
        if (state.frame) { const f = state.frame, o = f.origin; const u = -(o[0] * f.xDir[0] + o[1] * f.xDir[1] + o[2] * f.xDir[2]), v = -(o[0] * f.yDir[0] + o[1] * f.yDir[1] + o[2] * f.yDir[2]); if (Math.hypot(u, v) > 1e-6) cand([u, v], 'ori'); }
        // puntos de la cadena en curso (aún sin restricciones)
        for (const c of [...state.chain.map((x) => x.p), ...state.clicks.map((x) => x.p)]) cand(c, 'end');
        // primitivas: segmentos y circunferencias/arcos
        const prims: Prim[] = [];
        for (const e of sk.entities) {
          const g = entG(e, evl);
          for (const k of segKeys(e)) { try { const [a, b2] = segOf(e, k, g); prims.push({ kind: 'seg', a, b: b2, ref: k ? { e: e.id, k } : { e: e.id } }); } catch { /* */ } }
          if (e.type === 'circle' || e.type === 'arc') { try { const C = curveOf(e, g); prims.push({ kind: 'circ', c: C.c, r: C.r, ref: { e: e.id }, ...(e.type === 'arc' ? { a0: g('a0') * D2R, a1: g('a1') * D2R } : {}) }); } catch { /* */ } }
        }
        const nearPx = (X: Prim) => { if (X.kind === 'seg') { const A = screenOfLocal(X.a), B = screenOfLocal(X.b); return distToSeg([m.x, m.y], [A.x, A.y], [B.x, B.y]); } const C = screenOfLocal(X.c), R = screenOfLocal([X.c[0] + X.r, X.c[1]]); return Math.abs(Math.hypot(C.x - m.x, C.y - m.y) - Math.hypot(R.x - C.x, R.y - C.y)); };
        const close = prims.filter((X) => nearPx(X) < 40);
        for (const X of close) {
          if (X.kind === 'seg') cand([(X.a[0] + X.b[0]) / 2, (X.a[1] + X.b[1]) / 2], 'mid', { mid: X.ref });
          for (const q of quadrants(X)) cand(q, 'qua', { on: X.ref });
          if (from) { const f = perpFoot(from, X); if (f) cand(f, 'per', { on: X.ref }); for (const t of tangentPts(from, X)) cand(t, 'tan', { on: X.ref }); }
        }
        for (let i = 0; i < close.length; i++) for (let j = i + 1; j < close.length; j++) for (const q of intersect(close[i], close[j])) cand(q, 'int');
        if (best) return best;
        // cercano: sobre una línea o circunferencia
        if (M.has('nea')) {
          const pk = pickAt(ev, 'nopoint');
          if (pk && (pk.kind === 'line' || pk.kind === 'curve') && pk.ref.e !== 'X' && pk.ref.e !== 'Y') {
            if (pk.kind === 'line') { const L = refLine(sk, pk.ref, evl)!; const d = [L[1][0] - L[0][0], L[1][1] - L[0][1]], t = ((raw[0] - L[0][0]) * d[0] + (raw[1] - L[0][1]) * d[1]) / (d[0] ** 2 + d[1] ** 2 || 1); return { p: [L[0][0] + d[0] * t, L[0][1] + d[1] * t], on: pk.ref, mode: 'nea' }; }
            const C = refCurve(sk, pk.ref, evl)!; const a = Math.atan2(raw[1] - C.c[1], raw[0] - C.c[0]); return { p: [C.c[0] + C.r * Math.cos(a), C.c[1] + C.r * Math.sin(a)], on: pk.ref, mode: 'nea' };
          }
        }
      }
      const step = niceStep(V.worldPerPx());
      let p: V2 = [Math.round(raw[0] / step) * step, Math.round(raw[1] / step) * step];
      let hv: 'h' | 'v' | undefined;
      if (from) {
        const tol = V.worldPerPx() * 8;
        if (Math.abs(raw[1] - from[1]) < tol) { p = [p[0], from[1]]; hv = 'h'; }
        else if (Math.abs(raw[0] - from[0]) < tol) { p = [from[0], p[1]]; hv = 'v'; }
      }
      return { p, hv };
    };

    /** Restricciones de un punto nuevo según el forzado. */
    const snapCons = (sn: Snap, ref: GRef): SkConstraint[] => {
      const out: SkConstraint[] = [];
      if (sn.ref) out.push({ id: uid('k'), type: 'coincident', a: ref, b: sn.ref });
      else if (sn.mid) out.push({ id: uid('k'), type: 'midpoint', a: ref, b: sn.mid });
      else if (sn.on) out.push({ id: uid('k'), type: 'onobject', a: ref, b: sn.on });
      return out;
    };
    const addGeom = (ents: SkEntity[], cons: SkConstraint[], sel?: string) => {
      const s = useStore.getState();
      ents = ents.map((e) => styled(e, s.skStyle));
      const ok = s.sketchCommit((sk) => { sk.entities.push(...ents); (sk.constraints ??= []).push(...cons); });
      if (ok) useStore.setState({ selEntity: sel ?? ents[ents.length - 1]?.id ?? null, selEntities: [] });
      return ok;
    };
    const P2 = (p: V2): [string, string] => [r3(p[0]), r3(p[1])];

    const commitLine = (from: { p: V2; snap: Snap }, to: Snap, prevId: string | null) => {
      const id = uid('l');
      const cons: SkConstraint[] = [];
      if (prevId) cons.push({ id: uid('k'), type: 'coincident', a: { e: prevId, k: 'b' }, b: { e: id, k: 'a' } });
      else cons.push(...snapCons(from.snap, { e: id, k: 'a' }));
      // cierre de la cadena sobre su primer punto
      const first = state.chain[0];
      const closing = state.chainIds.length >= 2 && dist2(to.p, first.p) < 1e-9;
      if (closing) cons.push({ id: uid('k'), type: 'coincident', a: { e: id, k: 'b' }, b: { e: state.chainIds[0], k: 'a' } });
      else cons.push(...snapCons(to, { e: id, k: 'b' }));
      if (to.hv === 'h' || (Math.abs(to.p[1] - from.p[1]) < 1e-9 && Math.abs(to.p[0] - from.p[0]) > 1e-9)) cons.push({ id: uid('k'), type: 'horizontal', a: { e: id } });
      else if (to.hv === 'v' || (Math.abs(to.p[0] - from.p[0]) < 1e-9 && Math.abs(to.p[1] - from.p[1]) > 1e-9)) cons.push({ id: uid('k'), type: 'vertical', a: { e: id } });
      const ok = addGeom([{ id, type: 'line', a: P2(from.p), b: P2(to.p) }], cons);
      return ok ? { id, closing } : null;
    };

    // ---------- Arrastre de geometría ----------
    const dragTo = (p: V2) => {
      const dr = state.drag; if (!dr) return;
      dr.last = p;
      if (dr.raf) return;
      dr.raf = requestAnimationFrame(() => {
        dr.raf = 0;
        const s = useStore.getState(); const sid = s.sketchId; const tgt = dr.last!;
        const doc = structuredClone(dr.base);
        const sk = doc.features.find((f) => f.id === sid) as SketchF;
        const ev = safeEval({ ...s, doc } as State);
        const e = sk.entities.find((x) => x.id === dr.ref.e); if (!e) return;
        const drag: { e: string; path: string; target: number }[] = [];
        const fieldsOfPoint = (k: string): [string, string] | null => {
          switch (e.type) {
            case 'line': return k === 'a' ? ['a.0', 'a.1'] : k === 'b' ? ['b.0', 'b.1'] : null;
            case 'poly': case 'spline': { const i = parseInt(k.slice(1), 10); return [`pts.${i}.0`, `pts.${i}.1`]; }
            case 'slot': return k === 'c2' ? ['x2', 'y2'] : ['x1', 'y1'];
            case 'rect': return k === 'p0' ? ['x', 'y'] : null;
            case 'text': return ['x', 'y'];
            default: return k === 'c' ? ['cx', 'cy'] : null;
          }
        };
        if (dr.kind === 'point') {
          const fp = fieldsOfPoint(dr.ref.k ?? 'c');
          if (fp) { drag.push({ e: e.id, path: fp[0], target: tgt[0] }, { e: e.id, path: fp[1], target: tgt[1] }); }
          else if (e.type === 'rect') {
            const g = entG(e, ev), k = dr.ref.k!;
            const x = g('x'), y = g('y'), w = g('w'), h = g('h');
            if (k === 'p2') drag.push({ e: e.id, path: 'w', target: tgt[0] - x }, { e: e.id, path: 'h', target: tgt[1] - y });
            if (k === 'p1') drag.push({ e: e.id, path: 'w', target: tgt[0] - x }, { e: e.id, path: 'y', target: tgt[1] }, { e: e.id, path: 'h', target: y + h - tgt[1] });
            if (k === 'p3') drag.push({ e: e.id, path: 'x', target: tgt[0] }, { e: e.id, path: 'w', target: x + w - tgt[0] }, { e: e.id, path: 'h', target: tgt[1] - y });
            if (k === 'c') drag.push({ e: e.id, path: 'x', target: tgt[0] - w / 2 }, { e: e.id, path: 'y', target: tgt[1] - h / 2 });
          } else if (e.type === 'arc' && (dr.ref.k === 's' || dr.ref.k === 'e')) {
            const g = entG(e, ev), a = Math.atan2(tgt[1] - g('cy'), tgt[0] - g('cx')) / D2R;
            drag.push({ e: e.id, path: dr.ref.k === 's' ? 'a0' : 'a1', target: a }, { e: e.id, path: 'r', target: dist2(tgt, [g('cx'), g('cy')]) });
          }
        } else if (dr.kind === 'line') {
          const d: V2 = [tgt[0] - dr.start[0], tgt[1] - dr.start[1]];
          if (e.type === 'line') { const g = entG(e, ev); for (const [k, i] of [['a', 0], ['b', 1]] as const) { void i; const P = pointOf(e, k, g); drag.push({ e: e.id, path: `${k}.0`, target: P[0] + d[0] }, { e: e.id, path: `${k}.1`, target: P[1] + d[1] }); } }
          else if (e.type === 'rect') { const g = entG(e, ev); drag.push({ e: e.id, path: 'x', target: g('x') + d[0] }, { e: e.id, path: 'y', target: g('y') + d[1] }); }
        } else if (dr.kind === 'circle') {
          const g = entG(e, ev), c: V2 = [g('cx'), g('cy')];
          if (e.type === 'circle') drag.push({ e: e.id, path: 'd', target: 2 * dist2(tgt, c) });
          if (e.type === 'arc') drag.push({ e: e.id, path: 'r', target: dist2(tgt, c) });
        }
        if (!drag.length) return;
        const res = solve(sk, ev, { drag, analyse: false, maxIt: 25 });
        if (!res.ok && sk.constraints?.length) return;
        applySolution(sk, res);
        dr.moved = true;
        useStore.setState({ doc });
      });
    };

    // ---------- Interacción ----------
    const occluders = () => (state.partMesh ? [state.partMesh] : []);
    const hitPlane = (ev: MouseEvent): { key: string; dist: number } | null => {
      const hits = V.ray(ev).intersectObjects(originGroup.children.filter((c) => c.userData.plane));
      return hits[0] ? { key: hits[0].object.userData.plane, dist: hits[0].distance } : null;
    };
    /** Proyecta el boceto «projSrc» en la dirección normal de su plano sobre la cara «group» de la malla → boceto 3D */
    const projectOnSurface = (s: State, m: MeshData, group: number) => {
      const src = s.doc.features.find((f) => f.id === s.projSrc) as SketchF | undefined;
      if (!src) { useStore.setState({ tool: null, projSrc: null }); return; }
      const ev = safeEval(s);
      let fr: Frame; try { fr = planeFrame(src.plane, ev, resolveWorkPlanes(s.doc, ev)); } catch { return s.notify('Plano del boceto no válido', 'error'); }
      const g = m.faceGroups[group];
      const pos = new Float32Array(g.count * 3);
      for (let i = 0; i < g.count; i++) { const v = m.triangles[g.start + i]; pos[i * 3] = m.vertices[v * 3]; pos[i * 3 + 1] = m.vertices[v * 3 + 1]; pos[i * 3 + 2] = m.vertices[v * 3 + 2]; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const target = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
      const rc = new THREE.Raycaster(), n = tv(fr.normal).normalize(), far = 1e5;
      const hitAt = (u: number, w: number): V3 | null => {
        const P = tv(toWorld(fr, u, w));
        rc.set(P.clone().addScaledVector(n, -far), n); rc.far = 2 * far;
        const hs = rc.intersectObject(target);
        if (!hs.length) return null;
        // el punto de la cara más cercano al plano del boceto
        hs.sort((a, b) => Math.abs(a.distance - far) - Math.abs(b.distance - far));
        return vArr(hs[0].point, 4);
      };
      const f4 = (x: number) => String(Math.round(x * 1e4) / 1e4);
      const ents: S3Entity[] = [];
      const bb = new THREE.Box3().setFromBufferAttribute(geo.getAttribute('position') as THREE.BufferAttribute);
      const step = Math.max(bb.getSize(new THREE.Vector3()).length() / 150, 0.05);
      for (const e of src.entities) {
        if (e.type === 'text' || e.type === 'point' || e.construction) continue;
        let o; try { o = entityOutline(e, ev); } catch { continue; }
        // remuestreo denso para seguir la curvatura de la superficie
        const pts = o.closed ? [...o.pts, o.pts[0]] : o.pts, dense: V2[] = [];
        for (let i = 0; i < pts.length - 1; i++) {
          const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(L / step));
          for (let j = 0; j < k; j++) dense.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]);
        }
        dense.push(pts[pts.length - 1]);
        let run: V3[] = [];
        const flush = () => {
          if (run.length >= 2) {
            const every = Math.max(1, Math.floor(run.length / 60)), sp = run.filter((_, i) => i % every === 0 || i === run.length - 1);
            ents.push(sp.length === 2 ? { id: uid('l3'), type: 'line3', a: sp[0].map(f4) as E3, b: sp[1].map(f4) as E3 } : { id: uid('s3'), type: 'spline3', pts: sp.map((p) => p.map(f4) as E3) });
          }
          run = [];
        };
        for (const q of dense) { const h = hitAt(q[0], q[1]); if (h) run.push(h); else flush(); }
        flush();
      }
      geo.dispose();
      useStore.setState({ tool: null, projSrc: null });
      if (!ents.length) return s.notify('La geometría no cae sobre esa cara', 'error');
      s.commit((d) => { d.features.push({ id: uid('f'), name: nextName(d, 'sketch3d'), type: 'sketch3d', entities: ents } as Sketch3dF); });
      s.notify(`Proyección sobre superficie: ${ents.length} curva(s) en un boceto 3D`);
    };

    /** Plano de boceto sobre una cara plana de la pieza (eje X del boceto lo más alineado posible con X o Y global) */
    const planeOfFace = (fh: { normal: THREE.Vector3; point: THREE.Vector3 }): PlaneRef => {
      const n = fh.normal.clone().normalize(), o = n.clone().multiplyScalar(fh.point.dot(n));
      let x = new THREE.Vector3(1, 0, 0).projectOnPlane(n);
      if (x.length() < 0.3) x = new THREE.Vector3(0, 1, 0).projectOnPlane(n);
      x.normalize();
      return { kind: 'custom', label: 'Cara de la pieza', origin: vArr(o), xDir: vArr(x), normal: vArr(n) };
    };
    const faceHit = (ev: MouseEvent) => {
      const m = pickMesh(); if (!m || !state.partMesh) return null;
      let target = state.partMesh;
      if (m !== state.mesh) {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.vertices, 3)); g.setIndex(new THREE.BufferAttribute(m.triangles, 1));
        target = new THREE.Mesh(g, new THREE.MeshBasicMaterial());
      }
      const hit = V.ray(ev).intersectObject(target)[0];
      if (!hit || hit.faceIndex == null) return null;
      const pf = planarFaceAt(m, hit.faceIndex);
      return pf ? { ...pf, point: hit.point.clone(), distance: hit.distance, mesh: m } : null;
    };

    /** Pestaña de chapa: arista recta + sus dos caras planas (la delgada da la dirección hacia fuera). */
    const flangeEdgeFrom = (gi: number) => {
      const m = pickMesh()!, a = groupPts(gi);
      const p0 = new THREE.Vector3(a[0], a[1], a[2]), p1 = new THREE.Vector3(a[a.length - 3], a[a.length - 2], a[a.length - 1]);
      const e = p1.clone().sub(p0); const L = e.length(); if (L < 1e-6) return null; e.normalize();
      for (let i = 0; i < a.length; i += 3) { const q = new THREE.Vector3(a[i], a[i + 1], a[i + 2]).sub(p0); if (q.clone().sub(e.clone().multiplyScalar(q.dot(e))).length() > 1e-3) return null; }
      const faces: { n: THREE.Vector3; extent: number }[] = [];
      m.faceGroups.forEach((_, fi) => {
        const pf = planarFaceAt(m, m.faceGroups[fi].start / 3); if (!pf?.planar) return;
        const vs = faceVertices(m, fi);
        const onEdge = vs.filter((v) => { const q = v.clone().sub(p0); const t = q.dot(e); return t > -1e-3 && t < L + 1e-3 && q.clone().sub(e.clone().multiplyScalar(t)).length() < 1e-3; });
        if (onEdge.length < 2) return;
        const perp = pf.normal.clone().cross(e).normalize();
        const extent = Math.max(...vs.map((v) => Math.abs(v.clone().sub(p0).dot(perp))));
        faces.push({ n: pf.normal.clone(), extent });
      });
      if (faces.length < 2) return null;
      faces.sort((x, y) => x.extent - y.extent);
      return { p0: vArr(p0), p1: vArr(p1), w: vArr(faces[0].n), n: vArr(faces[1].n) };
    };

    /** Proyecta una arista del modelo sobre el plano del boceto como geometría de referencia. */
    const projectEdge = (gi: number, mm?: MeshData) => {
      const s = useStore.getState(), fr = state.frame, m = mm ?? state.mesh; if (!fr || !m) return;
      const a = groupPts(gi, m), pts: V2[] = [];
      for (let i = 0; i < a.length; i += 3) { const d = v3.sub([a[i], a[i + 1], a[i + 2]], fr.origin); pts.push([v3.dot(d, fr.xDir), v3.dot(d, fr.yDir)]); }
      const uniq = pts.filter((p, i) => i === 0 || dist2(p, pts[i - 1]) > 1e-7);
      if (uniq.length < 2) { s.notify('La arista es perpendicular al boceto', 'error'); return; }
      const A = uniq[0], B = uniq[uniq.length - 1];
      const straight = uniq.every((p) => distToSeg(p, A, B) < 1e-4) && dist2(A, B) > 1e-6;
      let e: SkEntity | null = null;
      if (straight) e = { id: uid('l'), type: 'line', a: [num(A[0]), num(A[1])], b: [num(B[0]), num(B[1])], ref: true };
      else {
        const M = uniq[Math.floor(uniq.length / 2)];
        const closed = dist2(A, B) < 1e-5;
        const C = circleFrom3(uniq[0], uniq[Math.floor(uniq.length / 3)], uniq[Math.floor((2 * uniq.length) / 3)]);
        if (C && uniq.every((p) => Math.abs(dist2(p, C.c) - C.r) < Math.max(1e-3, C.r * 1e-3))) {
          if (closed) e = { id: uid('c'), type: 'circle', cx: num(C.c[0]), cy: num(C.c[1]), d: num(C.r * 2), ref: true };
          else {
            const a0 = Math.atan2(A[1] - C.c[1], A[0] - C.c[0]) / D2R, a1 = Math.atan2(B[1] - C.c[1], B[0] - C.c[0]) / D2R, am = Math.atan2(M[1] - C.c[1], M[0] - C.c[0]) / D2R;
            const ccw = (() => { let x = am - a0; while (x < 0) x += 360; let y = a1 - a0; while (y < 0) y += 360; return x < y; })();
            e = ccw ? { id: uid('a'), type: 'arc', cx: num(C.c[0]), cy: num(C.c[1]), r: num(C.r), a0: num(a0), a1: num(a1), ref: true } : { id: uid('a'), type: 'arc', cx: num(C.c[0]), cy: num(C.c[1]), r: num(C.r), a0: num(a1), a1: num(a0), ref: true };
          }
        } else {
          const step = Math.max(1, Math.floor(uniq.length / 24));
          const sp = uniq.filter((_, i) => i % step === 0);
          if (!closed && dist2(sp[sp.length - 1], B) > 1e-7) sp.push(B);
          e = { id: uid('sp'), type: 'spline', pts: (closed ? sp.slice(0, -1) : sp).map((p) => [num(p[0]), num(p[1])] as [string, string]), closed, ref: true };
        }
      }
      if (e) { addGeom([e], []); s.notify('Geometría proyectada (referencia fija)'); }
    };

    /** Crea la cota a partir de las selecciones y la posición del texto. */
    const createDim = (picks: Pick[], pos: V2) => {
      const s = useStore.getState(); const sk = activeSketch(s); if (!sk) return;
      const ev = safeEval(s);
      const P = (pk: Pick): GRef => (pk.kind === 'curve' ? { e: pk.ref.e, k: 'c' } : pk.ref);
      let kind: DimKind | null = null, a: GRef | undefined, b: GRef | undefined;
      const [p1, p2] = picks;
      if (picks.length === 1) {
        if (p1.kind === 'line') { kind = 'len'; a = p1.ref; }
        else if (p1.kind === 'curve') { const e = sk.entities.find((x) => x.id === p1.ref.e)!; kind = e.type === 'arc' ? 'radius' : 'diameter'; a = p1.ref; }
      } else if (picks.length === 2) {
        const k1 = p1.kind === 'curve' ? 'point' : p1.kind, k2 = p2.kind === 'curve' ? 'point' : p2.kind;
        if (k1 === 'point' && k2 === 'point') {
          a = P(p1); b = P(p2);
          const A = refPoint(sk, a, ev)!, B = refPoint(sk, b, ev)!;
          const inX = pos[0] > Math.min(A[0], B[0]) && pos[0] < Math.max(A[0], B[0]), inY = pos[1] > Math.min(A[1], B[1]) && pos[1] < Math.max(A[1], B[1]);
          kind = Math.abs(A[1] - B[1]) < 1e-9 ? 'hdist' : Math.abs(A[0] - B[0]) < 1e-9 ? 'vdist' : inX && !inY ? 'hdist' : inY && !inX ? 'vdist' : 'dist';
        } else if (k1 === 'point' && k2 === 'line') { kind = 'pldist'; a = P(p1); b = p2.ref; }
        else if (k1 === 'line' && k2 === 'point') { kind = 'pldist'; a = P(p2); b = p1.ref; }
        else if (k1 === 'line' && k2 === 'line') {
          const L1 = refLine(sk, p1.ref, ev)!, L2 = refLine(sk, p2.ref, ev)!;
          const u = [L1[1][0] - L1[0][0], L1[1][1] - L1[0][1]], v = [L2[1][0] - L2[0][0], L2[1][1] - L2[0][1]];
          const cr = (u[0] * v[1] - u[1] * v[0]) / ((Math.hypot(u[0], u[1]) * Math.hypot(v[0], v[1])) || 1);
          kind = Math.abs(cr) < 1e-6 ? 'lldist' : 'angle'; a = p1.ref; b = p2.ref;
        }
      }
      if (!kind || !a) { s.notify('Combinación no válida para una cota', 'error'); return; }
      const c = makeDim(sk, ev, kind, a, b, [Number(pos[0].toFixed(3)), Number(pos[1].toFixed(3))], nextCName(s.doc));
      if (s.addConstraint(c)) {
        const q = screenOfLocal(pos);
        const cc = activeSketch(useStore.getState())?.constraints?.find((x) => x.id === c.id);
        if (cc && !cc.driven) setEditing({ id: c.id, value: (c.expr ?? '').replace(/ (mm|deg)$/, ''), x: q.x, y: q.y });
      }
    };

    const CON_NEEDS: Record<string, number> = { coincident: 2, horizontal: 1, vertical: 1, parallel: 2, perpendicular: 2, collinear: 2, equal: 2, tangent: 2, concentric: 2, midpoint: 2, symmetric: 3, fix: 1 };
    const conWant = (type: string, i: number, prev: Pick[]): Parameters<typeof pickAt>[1] => {
      switch (type) {
        case 'coincident': return i === 0 ? 'any' : prev[0].kind === 'point' ? 'any' : 'point';
        case 'horizontal': case 'vertical': return 'any';
        case 'parallel': case 'perpendicular': case 'collinear': return 'line';
        case 'equal': return i === 0 ? 'linecurve' : prev[0].kind === 'line' ? 'line' : 'curve';
        case 'tangent': return 'linecurve';
        case 'concentric': return 'curve';
        case 'midpoint': return i === 0 ? 'point' : 'line';
        case 'symmetric': return i < 2 ? 'point' : 'line';
        case 'fix': return 'point';
      }
      return 'any';
    };
    const finishConstraint = (type: string, picks: Pick[]): boolean => {
      const s = useStore.getState(); const sk = activeSketch(s); if (!sk) return true;
      const ev = safeEval(s);
      const [a, b, c] = picks;
      let k: SkConstraint | null = null;
      if ((type === 'horizontal' || type === 'vertical') && a.kind === 'point') { if (picks.length < 2) return false; k = { id: uid('k'), type: type as 'horizontal', a: a.ref, b: b.ref }; }
      else if ((type === 'horizontal' || type === 'vertical')) { if (a.kind !== 'line') { s.notify('Selecciona una línea o dos puntos', 'error'); return true; } k = { id: uid('k'), type: type as 'horizontal', a: a.ref }; }
      else if (type === 'coincident') {
        if (picks.length < 2) return false;
        const pt = a.kind === 'point' ? a : b, other = a.kind === 'point' ? b : a;
        if (pt.kind !== 'point') { s.notify('Selecciona al menos un punto', 'error'); return true; }
        k = other.kind === 'point' ? { id: uid('k'), type: 'coincident', a: pt.ref, b: other.ref } : { id: uid('k'), type: 'onobject', a: pt.ref, b: other.ref };
      } else {
        if (picks.length < CON_NEEDS[type]) return false;
        if (type === 'tangent' && a.kind === 'line' && b.kind === 'line') { s.notify('La tangencia necesita un arco o un círculo', 'error'); return true; }
        k = makeConstraint(sk, ev, type as SkConstraint['type'], a.ref, b?.ref, c?.ref);
      }
      if (k) s.addConstraint(k);
      return true;
    };

    let downAt: { x: number; y: number; btn: number } | null = null;
    const onDown = (ev: PointerEvent) => {
      downAt = { x: ev.clientX, y: ev.clientY, btn: ev.button };
      if (V.picking) { downAt = null; return; } // designación de «Punto 3D» en curso
      const s = useStore.getState();
      if (s.mode === 'sketch' && !s.tool && ev.button === 0) {
        const pk = pickAt(ev);
        if (pk && pk.ref.e !== 'O' && pk.ref.e !== 'X' && pk.ref.e !== 'Y' && pk.kind !== 'entity') {
          const sk = activeSketch(s)!, e = sk.entities.find((x) => x.id === pk.ref.e);
          if (e && !e.ref) {
            const kind = pk.kind === 'point' ? 'point' : pk.kind === 'line' ? 'line' : 'circle';
            const loc = toLocal(ev) ?? pk.p;
            state.drag = { kind, ref: pk.ref, start: loc, base: s.doc, moved: false, raf: 0, last: null };
            V.controls.enabled = false;
          }
        }
      }
    };
    /** Datos de la cara bajo el cursor para el menú contextual */
    const openFaceMenu = (ev: PointerEvent, fh: NonNullable<ReturnType<typeof faceHit>>) => {
      const m = fh.mesh, g = m.faceGroups[fh.group];
      const n = fh.normal.clone().normalize(), P = fh.point.clone();
      let plane: PlaneRef | null = null, cyl: { o: V3; d: V3; r: number } | null = null;
      if (fh.planar) {
        const o = n.clone().multiplyScalar(P.dot(n));
        let x = new THREE.Vector3(1, 0, 0).projectOnPlane(n); if (x.length() < 0.3) x = new THREE.Vector3(0, 1, 0).projectOnPlane(n); x.normalize();
        plane = { kind: 'custom', label: 'Cara de la pieza', origin: vArr(o), xDir: vArr(x), normal: vArr(n) };
      } else {
        // cara cilíndrica: eje por las normales y centro por tres puntos
        const vs: THREE.Vector3[] = [], ns: THREE.Vector3[] = [];
        for (let i = g.start; i < g.start + g.count; i += 3) { const v = m.triangles[i]; vs.push(new THREE.Vector3(m.vertices[v * 3], m.vertices[v * 3 + 1], m.vertices[v * 3 + 2])); ns.push(new THREE.Vector3(m.normals[v * 3], m.normals[v * 3 + 1], m.normals[v * 3 + 2])); }
        let ax: THREE.Vector3 | null = null;
        for (let i = 1; i < ns.length && !ax; i++) { const c = ns[0].clone().cross(ns[i]); if (c.length() > 0.2) ax = c.normalize(); }
        if (ax) {
          const pr = (v: THREE.Vector3) => v.clone().addScaledVector(ax!, -v.dot(ax!));
          const A = pr(vs[0]), B = pr(vs[Math.floor(vs.length / 3)]), C = pr(vs[Math.floor((2 * vs.length) / 3)]);
          const ab = B.clone().sub(A), ac = C.clone().sub(A), nn = ab.clone().cross(ac);
          if (nn.lengthSq() > 1e-12) {
            const c = A.clone().add(nn.clone().cross(ab).multiplyScalar(ac.lengthSq()).add(ac.clone().cross(nn).multiplyScalar(ab.lengthSq())).divideScalar(2 * nn.lengthSq()));
            c.addScaledVector(ax, P.dot(ax));
            cyl = { o: vArr(c, 4), d: vArr(ax, 6), r: c.distanceTo(pr(P).addScaledVector(ax, P.dot(ax))) };
          }
        }
      }
      faceMenuApi.set?.({ x: ev.clientX, y: ev.clientY, point: vArr(P, 4), normal: vArr(n, 6), plane, cyl, look: () => { const box = new THREE.Box3().setFromCenterAndSize(P, new THREE.Vector3(1, 1, 1)).union(V.bbox); let up = new THREE.Vector3(0, 0, 1); if (Math.abs(up.dot(n)) > 0.9) up = new THREE.Vector3(0, 1, 0); V.fitTo(box, n.clone().negate(), up); } });
    };
    const onUp = (ev: PointerEvent) => {
      V.controls.enabled = true;
      if (state.drag) {
        const dr = state.drag; state.drag = null;
        if (dr.raf) cancelAnimationFrame(dr.raf);
        if (dr.moved) { const st = useStore.getState(); useStore.setState({ past: [...st.past.slice(-99), dr.base], future: [], dirty: true }); downAt = null; return; }
      }
      if (!downAt || Math.hypot(ev.clientX - downAt.x, ev.clientY - downAt.y) > 4) { downAt = null; return; }
      const btn = downAt.btn; downAt = null;
      const s = useStore.getState();
      if (btn === 2 && s.mode === 'sketch') { onContext(); return; }
      // clic derecho sobre una cara: menú de operaciones (nuevo boceto, taladro, empalme, vaciado, rosca, auxiliares…)
      if (btn === 2 && s.mode !== 'sketch' && !s.tool) { const fh = faceHit(ev); if (fh) { openFaceMenu(ev, fh); return; } }
      if (btn !== 0) return;
      // con Corte / Punzonado abiertos y sin boceto: clic en una cara plana → boceto en ella; al terminarlo se vuelve a la operación
      {
        const dd = s.dialog && 'draft' in s.dialog ? s.dialog.draft as Record<string, unknown> : null;
        // boceto «libre» = no lo usa ya otra operación (p. ej. el boceto de la cara base)
        const usedSk = consumedSketches({ ...s.doc, features: s.doc.features.filter((f) => f.id !== dd?.id) });
        const freeSk = (id: unknown) => typeof id === 'string' && !!id && !usedSk.has(id);
        const wants = dd && !s.tool && !(s.dialog && 'editId' in s.dialog && s.dialog.editId) && ((dd.type === 'extrude' && dd.op === 'cut' && !freeSk(dd.profile)) || (['sm_punch', 'sm_fold', 'sm_rip', 'sm_mark'].includes(String(dd.type)) && !freeSk(dd.sketch)));
        if (wants) {
          const fh = faceHit(ev);
          if (fh && fh.planar && fh.mesh === state.mesh) {
            const draft = { ...dd! }; delete draft.profile; delete draft.sketch;
            useStore.setState({ pendingFeature: { type: String(dd!.type), draft }, dialog: null });
            s.startSketch(planeOfFace(fh));
            s.notify(`Boceto en la cara: dibuja el ${({ sm_punch: 'punto o puntos del punzonado', sm_fold: 'línea de plegado', sm_rip: 'línea o líneas de la rasgadura', sm_mark: 'texto o geometría a marcar' } as Record<string, string>)[String(dd!.type)] ?? 'perfil del corte'} y pulsa «Terminar boceto»; se vuelve a la operación con él`);
            return;
          }
        }
      }
      // clic en una cara plana del modelo (sin herramienta): queda seleccionada; «Iniciar boceto 2D» (S) bocetará en ella
      if (!s.tool && s.mode !== 'sketch' && !s.dialog && !s.placing) {
        const fh = faceHit(ev);
        const ok = !!fh && fh.planar && fh.mesh === state.mesh;
        state.selFace = ok ? fh!.group : -1;
        useStore.setState({ selFacePlane: ok ? planeOfFace(fh!) : null, selFacePt: ok ? vArr(fh!.point) : null, ...(ok && s.result?.faceFeat?.[fh!.group] ? { selFeature: s.result.faceFeat[fh!.group] } : {}) });
        buildOverlay(useStore.getState());
        if (ok) setHint('Cara seleccionada · S o «Iniciar boceto 2D» para bocetar en ella · clic derecho: más opciones');
      }
      const d = s.dialog && 'draft' in s.dialog ? s.dialog.draft : null;
      if (s.tool === 'projSurf') {
        const m = pickMesh(); if (!m || !state.partMesh) return;
        const hit = V.ray(ev).intersectObject(state.partMesh)[0];
        if (!hit || hit.faceIndex == null) return s.notify('Haz clic sobre una cara de la pieza', 'error');
        const pf = planarFaceAt(m, hit.faceIndex); if (!pf) return;
        projectOnSurface(s, m, pf.group);
        return;
      }
      if (s.tool === 'pickPlane' || s.tool === 'pickWorkBase' || s.tool === 'projFace') {
        const ph = hitPlane(ev), fh = faceHit(ev), ch = ctxFace(ev);
        let plane: Parameters<typeof s.startSketch>[0] | null = null;
        // la cara de la pieza bajo el cursor manda sobre los planos de origen (que atraviesan la pieza)
        if (ch && (!fh || ch.distance < fh.distance) && (!(fh?.planar) || ch.distance <= fh.distance)) {
          if (!ch.planar) { s.notify('Selecciona una cara plana o un plano', 'error'); return; }
          // cara de otro componente del ensamblaje: plano fijo (sin actualización automática)
          const n = ch.normal.clone().normalize(), o = n.clone().multiplyScalar(ch.point.dot(n));
          let x = new THREE.Vector3(1, 0, 0).projectOnPlane(n);
          if (x.length() < 0.3) x = new THREE.Vector3(0, 1, 0).projectOnPlane(n);
          x.normalize();
          plane = { kind: 'custom', label: 'Cara del ensamblaje', origin: vArr(o), xDir: vArr(x), normal: vArr(n) };
        } else if (fh && (fh.planar || !ph)) {
          if (!fh.planar) { s.notify('Selecciona una cara plana o un plano', 'error'); return; }
          plane = planeOfFace(fh);
        } else if (ph) plane = ph.key.startsWith('work:') ? { kind: 'work', id: ph.key.slice(5) } : { kind: 'std', name: ph.key as StdPlane, offset: '0' };
        if (!plane) return;
        if (s.tool === 'pickWorkBase') { s.updateDraft(d?.type === 'workplane' ? { base: plane } : { plane }); useStore.setState({ tool: s.dialog && 'draft' in s.dialog && ['draft', 'thicken', 'thread'].includes(s.dialog.draft.type) ? 'pickFaces' : null }); }
        else if (s.tool === 'projFace') {
          const src = s.projSrc; s.startSketch(plane); useStore.setState({ projSrc: null });
          if (src) partActions.projectSketch(src);
        } else s.startSketch(plane);
        return;
      }
      if (d && (d.type === 'ffbox' || d.type === 'ffface') && !s.tool) {
        const cage = cagePoints(s, d as never); if (!cage) return;
        const r = V.renderer.domElement.getBoundingClientRect();
        let best: string | null = null, bd = 14;
        for (const [k, p] of cage.pts) { const q = V.project(p as never) as { x: number; y: number }; const dd = Math.hypot(r.left + q.x - ev.clientX, r.top + q.y - ev.clientY); if (dd < bd) { bd = dd; best = k; } }
        if (best) { s.updateDraft({ sel: best } as never); return; }
      }
      if (s.tool === 'pickEdges' && d && d.type === 'ruled') {
        const hit = V.nearestEdge(ev, pickMesh()!, null, occluders()); if (!hit) return;
        const p = edgeRefPoint(hit.group), pts = d.edges.points;
        const existing = pts.findIndex((q: V3) => groupMatches(hit.group, q));
        s.updateDraft({ edges: { mode: 'picked', points: existing >= 0 ? pts.filter((_: V3, i: number) => i !== existing) : [...pts, p] } } as never);
        return;
      }
      if (s.tool === 'pickEdges' && d && d.type === 'fillet' && d.f2f) {
        const fh = faceHit(ev); if (!fh) return;
        const key = d.pickB ? 'faces2' : 'faces', cur = (d[key] ?? []) as V3[];
        const idx = cur.findIndex((p) => faceGroupContaining(fh.mesh, p) === fh.group);
        s.updateDraft({ [key]: idx >= 0 ? cur.filter((_, i) => i !== idx) : [...cur, vArr(fh.point)] } as never);
        return;
      }
      if (s.tool === 'pickEdges' && d && (d.type === 'fillet' || d.type === 'chamfer')) {
        const hit = V.nearestEdge(ev, pickMesh()!, null, occluders());
        // clic en una cara plana (lejos de aristas): todas las aristas de esa cara
        if (!hit) {
          const fh = faceHit(ev); if (!fh) return;
          if (!fh.planar) { s.notify('Para tomar todas las aristas, elige una cara plana', 'info'); return; }
          const cur = (d.faces ?? []) as V3[];
          const idx = cur.findIndex((p) => faceGroupContaining(fh.mesh, p) === fh.group);
          s.updateDraft({ faces: idx >= 0 ? cur.filter((_, i) => i !== idx) : [...cur, vArr(fh.point)] } as never);
          return;
        }
        const p = edgeRefPoint(hit.group), pts = d.edges.points;
        const existing = pts.findIndex((q: V3) => groupMatches(hit.group, q));
        s.updateDraft({ edges: { mode: 'picked', points: existing >= 0 ? pts.filter((_: V3, i: number) => i !== existing) : [...pts, p] } });
        return;
      }
      if (s.tool === 'pickFlangeEdge' && d?.type === 'sm_flange') {
        const hit = V.nearestEdge(ev, pickMesh()!, null, occluders()); if (!hit) return;
        const e = flangeEdgeFrom(hit.group);
        if (!e) { s.notify('Elige una arista recta del borde de la chapa', 'error'); return; }
        s.updateDraft({ edge: e });
        return;
      }
      if (s.tool === 'pickFlangeEdge' && d?.type === 'sm_bend') {
        const hit = V.nearestEdge(ev, pickMesh()!, null, occluders()); if (!hit) return;
        const e = flangeEdgeFrom(hit.group);
        if (!e) { s.notify('Elige una arista recta del borde de una cara de chapa', 'error'); return; }
        if ((d.pick ?? 'a') === 'a') s.updateDraft({ edgeA: e, pick: 'b' } as never); else s.updateDraft({ edgeB: e } as never);
        return;
      }
      if (s.tool === 'measure') {
        const m = state.mesh; if (!m || !state.partMesh) return;
        const mode = useMeasure.getState().mode, mw = state.partMesh.matrixWorld;
        const hit = V.ray(ev).intersectObject(state.partMesh)[0];
        const camDir = V.camDir(), lim = hit ? hit.point.dot(camDir) + V.worldPerPx() * 6 : Infinity;
        let e: MEnt | null = null;
        if (mode === 'auto' || mode === 'vertex') { const p = nearestVertex(V.local(ev), m.lines, mw, (q) => V.project(q), 9, (q) => q.dot(camDir) <= lim); if (p) e = vertexEnt(p); }
        if (!e && (mode === 'auto' || mode === 'edge')) { const eh = V.nearestEdge(ev, m, null, occluders(), 7); if (eh) e = edgeEnt(m, eh.group, mw); }
        if (!e && (mode === 'auto' || mode === 'face' || mode === 'loop') && hit && hit.faceIndex != null) e = faceEnt(m, hit.faceIndex, mw);
        if (!e) { measureReset(); return; }
        if (mode === 'loop') useMeasure.setState({ sel: [e] }); else measureAdd(e);
        return;
      }
      // Taladro en cara: cara (punto del centro) y aristas de referencia para acotar el centro
      if (s.tool === 'holeFace') {
        const fh = faceHit(ev); if (!fh) return;
        if (!fh.planar) { s.notify('Elige una cara plana', 'error'); return; }
        const P = fh.point.clone(), n = fh.normal.clone().normalize(), m = fh.mesh;
        const size = Math.max(1, V.bbox.getSize(new THREE.Vector3()).length());
        const lines: { a: THREE.Vector3; b: THREE.Vector3; d: number; u: THREE.Vector3 }[] = [];
        for (let gi = 0; gi < m.edgeGroups.length; gi++) {
          const a = groupPts(gi, m); if (a.length < 6) continue;
          const A = new THREE.Vector3(a[0], a[1], a[2]), B = new THREE.Vector3(a[a.length - 3], a[a.length - 2], a[a.length - 1]);
          if (A.distanceTo(B) < 1e-6) continue;
          const u = B.clone().sub(A).normalize();
          let ok = true;
          for (let i = 0; i + 2 < a.length && ok; i += 3) { const q = new THREE.Vector3(a[i], a[i + 1], a[i + 2]); if (Math.abs(q.clone().sub(P).dot(n)) > size * 1e-4 || q.clone().sub(A).cross(u).length() > size * 1e-4) ok = false; }
          if (!ok) continue;
          const t = P.clone().sub(A).dot(u), foot = A.clone().addScaledVector(u, t);
          lines.push({ a: A, b: B, d: P.distanceTo(foot), u });
        }
        lines.sort((x, y) => x.d - y.d);
        const e1 = lines[0], e2 = lines.find((l) => e1 && Math.abs(l.u.dot(e1.u)) < 0.9);
        const r2 = (v: number) => `${Math.round(v * 100) / 100} mm`;
        s.updateDraft({ sketch: '', face: { point: vArr(P, 4), normal: vArr(n, 6), ...(e1 && e2 ? { e1: { a: vArr(e1.a, 4), b: vArr(e1.b, 4) }, e2: { a: vArr(e2.a, 4), b: vArr(e2.b, 4) }, d1: r2(e1.d), d2: r2(e2.d) } : {}) } } as never);
        useStore.setState({ tool: null });
        if (!(e1 && e2)) s.notify('La cara no tiene dos aristas rectas no paralelas: el centro queda en el punto elegido', 'info');
        return;
      }
      if ((s.tool === 'holeEdge1' || s.tool === 'holeEdge2') && state.mesh) {
        const m = state.mesh, d = s.dialog && 'draft' in s.dialog ? (s.dialog.draft as any) : null; if (!d?.face) return;
        const gi = V.nearestEdge(ev, m, null, occluders())?.group ?? -1; if (gi < 0) return;
        const a = groupPts(gi, m), A = new THREE.Vector3(a[0], a[1], a[2]), B = new THREE.Vector3(a[a.length - 3], a[a.length - 2], a[a.length - 1]);
        if (A.distanceTo(B) < 1e-6) { s.notify('Elige una arista recta', 'error'); return; }
        const P = new THREE.Vector3(...(d.face.point as V3)), u = B.clone().sub(A).normalize(), dist = P.distanceTo(A.clone().addScaledVector(u, P.clone().sub(A).dot(u)));
        const k = s.tool === 'holeEdge1' ? 1 : 2;
        s.updateDraft({ face: { ...d.face, [`e${k}`]: { a: vArr(A, 4), b: vArr(B, 4) }, [`d${k}`]: `${Math.round(dist * 100) / 100} mm` } } as never);
        useStore.setState({ tool: null });
        return;
      }
      if (s.tool === 'epEdge' && state.mesh) {
        const m = state.mesh;
        const gi = V.nearestEdge(ev, m, null, occluders())?.group ?? -1; if (gi < 0) return;
        const sel = s.epEdges.includes(gi) ? s.epEdges.filter((x) => x !== gi) : [...s.epEdges, gi];
        const need = s.epMode === 'circle' ? 1 : s.epMode === 'oval2' ? 2 : 3;
        if (sel.length < need) { useStore.setState({ epEdges: sel }); buildOverlay(useStore.getState()); return; }
        const res = epFromEdges(s.epMode, sel.map((g) => groupPts(g, m)), V.bbox.getCenter(new THREE.Vector3()));
        if (!res) { s.notify(s.epMode === 'circle' ? 'Esa arista no es circular' : 'No se reconoce la forma: elige aristas rectas de los lados', 'error'); useStore.setState({ epEdges: [] }); return; }
        useStore.setState({ epPick: { ...res, n: (s.epPick?.n ?? 0) + 1 }, tool: null, epEdges: [] });
        return;
      }
      if (s.tool === 'epPick') {
        const fh = faceHit(ev); if (!fh) return;
        const m = fh.mesh, g = m.faceGroups[fh.group];
        if (fh.planar) {
          // centro de la cara (centroide por áreas) o el punto del clic
          let P = fh.point.clone();
          if (s.epMode !== 'face') {
            const acc = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); let ar = 0;
            const vtx = (i: number, o: THREE.Vector3) => o.set(m.vertices[i * 3], m.vertices[i * 3 + 1], m.vertices[i * 3 + 2]);
            for (let i = g.start; i < g.start + g.count; i += 3) { vtx(m.triangles[i], A); vtx(m.triangles[i + 1], B); vtx(m.triangles[i + 2], C); const a2 = B.clone().sub(A).cross(C.clone().sub(A)).length() / 2; ar += a2; acc.addScaledVector(A.clone().add(B).add(C).divideScalar(3), a2); }
            if (ar > 0) P = acc.divideScalar(ar);
          }
          useStore.setState({ epPick: { point: vArr(P, 4), dir: vArr(fh.normal, 6), axis: false, n: (s.epPick?.n ?? 0) + 1, anchor: s.epMode !== 'face' ? { mode: 'facec', n: vArr(fh.normal, 6) } : undefined }, tool: null });
        } else {
          // cara cilíndrica: eje a partir de las normales, centro por tres puntos y extremo más cercano al clic
          const vs: THREE.Vector3[] = [], ns: THREE.Vector3[] = [];
          for (let i = g.start; i < g.start + g.count; i++) { const v = m.triangles[i]; vs.push(new THREE.Vector3(m.vertices[v * 3], m.vertices[v * 3 + 1], m.vertices[v * 3 + 2])); ns.push(new THREE.Vector3(m.normals[v * 3], m.normals[v * 3 + 1], m.normals[v * 3 + 2])); }
          let axis: THREE.Vector3 | null = null;
          for (let i = 1; i < ns.length && !axis; i++) { const c = ns[0].clone().cross(ns[i]); if (c.length() > 0.2) axis = c.normalize(); }
          if (!axis) { s.notify('No se reconoce el eje de esa cara', 'error'); return; }
          const flat = vs.map((v) => v.clone().addScaledVector(axis!, -v.dot(axis!)));
          const a = flat[0], b = flat.reduce((p, q) => (q.distanceTo(a) > p.distanceTo(a) ? q : p), a);
          const c = flat.reduce((p, q) => { const d = (x: THREE.Vector3) => Math.min(x.distanceTo(a), x.distanceTo(b)); return d(q) > d(p) ? q : p; }, a);
          // circunferencia por tres puntos (en el plano perpendicular al eje)
          const ab = b.clone().sub(a), ac = c.clone().sub(a), nn = ab.clone().cross(ac);
          let center = a.clone().add(b).multiplyScalar(0.5);
          if (nn.lengthSq() > 1e-12) center = a.clone().add(ac.clone().multiplyScalar(ab.lengthSq()).cross(nn).add(nn.clone().cross(ab).multiplyScalar(ac.lengthSq())).divideScalar(2 * nn.lengthSq()).multiplyScalar(1));
          const r = center.distanceTo(a);
          const ts = vs.map((v) => v.dot(axis!)), t0 = Math.min(...ts), t1 = Math.max(...ts), th = fh.point.dot(axis);
          const atEnd = Math.abs(th - t1) < Math.abs(th - t0) ? t1 : t0, dir = atEnd === t1 ? axis.clone() : axis.clone().negate();
          const P = center.clone().addScaledVector(axis, atEnd);
          useStore.setState({ epPick: { point: vArr(P, 4), dir: vArr(dir, 6), radius: Math.round(r * 1000) / 1000, axis: true, n: (s.epPick?.n ?? 0) + 1, anchor: { mode: 'cyl', n: vArr(dir, 6) } }, tool: null });
        }
        return;
      }
      if (s.tool === 'femFace' && s.fem) {
        const fh = faceHit(ev); if (!fh) return;
        const g = fh.group, f = s.fem;
        const tog = (a: number[]) => (a.includes(g) ? a.filter((x) => x !== g) : [...a, g]);
        // una cara sólo puede estar en un grupo
        const fixed = f.pick === 'fixed' ? tog(f.fixed) : f.fixed.filter((x) => x !== g);
        const loads = f.loads.map((l, i) => ({ ...l, faces: f.pick === i ? tog(l.faces) : l.faces.filter((x) => x !== g) }));
        s.set({ fem: { ...f, fixed, loads, res: undefined } });
        return;
      }
      if (s.tool === 'cloudPick') {
        if (!cloudObjs.length) return;
        const r = V.renderer.domElement.getBoundingClientRect();
        const rc = new THREE.Raycaster(); rc.params.Points = { threshold: V.worldPerPx() * 6 };
        rc.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), V.camera);
        const h = rc.intersectObjects(cloudObjs, false)[0]; if (!h || h.index == null) return;
        const P = (h.object as THREE.Points).geometry.getAttribute('position'), q: V3 = [P.getX(h.index), P.getY(h.index), P.getZ(h.index)].map((x) => +x.toFixed(4)) as V3;
        s.commit((doc) => { doc.features.push({ id: uid('f'), name: nextName(doc, 'workpoint'), type: 'workpoint', origin: q.map(String) as never }); });
        s.notify(`Punto de trabajo en la nube: ${q.join('; ')}`);
        return;
      }
      if (s.tool === 'pmiPick' || s.tool === 'regionPick' || s.tool === 'limitPick') {
        const fh = faceHit(ev); if (!fh) return;
        let P = fh.point.clone();
        // atracción a vértices y puntos medios de aristas cercanos (10 px)
        const m = fh.mesh, r = V.renderer.domElement.getBoundingClientRect();
        if (s.tool !== 'regionPick') {
          let bd = 10; const cand: THREE.Vector3[] = [];
          const L = m.lines; for (let i = 0; i < L.length; i += 6) { cand.push(new THREE.Vector3(L[i], L[i + 1], L[i + 2]), new THREE.Vector3(L[i + 3], L[i + 4], L[i + 5])); }
          for (const c of cand) { const q = V.project([c.x, c.y, c.z] as never) as { x: number; y: number }; const d = Math.hypot(r.left + q.x - ev.clientX, r.top + q.y - ev.clientY); if (d < bd) { bd = d; P = c; } }
        }
        useStore.setState({ picks: [...s.picks, { p: vArr(P, 4), n: vArr(fh.normal.clone().normalize(), 5), group: fh.group }] });
        return;
      }
      if (s.tool === 'meshPick') {
        if (!meshRefObjs.length) return;
        const r = V.renderer.domElement.getBoundingClientRect();
        const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), V.camera);
        const hits = rc.intersectObjects(meshRefObjs.map((o) => o.mesh), false);
        if (!hits.length || hits[0].faceIndex == null) return;
        const o = meshRefObjs.find((x) => x.mesh === hits[0].object)!;
        const opt = ((window as unknown as { __meshFitOpt?: { kind: 'auto' | 'plane' | 'cyl' | 'sphere'; tol: number } }).__meshFitOpt) ?? { kind: 'auto', tol: 8 };
        const tris = growRegion(o.P, hits[0].faceIndex, opt.tol);
        try { useStore.setState({ meshSel: { ref: o.id, tris, fit: fitRegion(o.P, tris, opt.kind) } }); }
        catch (e) { useStore.setState({ meshSel: { ref: o.id, tris, err: (e as Error).message } }); }
        return;
      }
      if (s.tool === 'pickFaces' && d && d.type === 'decal') {
        const fh = faceHit(ev); if (!fh) return;
        if (!fh.planar) { s.notify('La calcomanía va sobre una cara plana', 'info'); return; }
        s.updateDraft({ plane: planeOfFace(fh), center: vArr(fh.point) } as never);
        return;
      }
      if (s.tool === 'pickFaces' && d && d.type === 'shell' && d.pickT) {
        const fh = faceHit(ev); if (!fh) return;
        const cur = (d.faceT ?? []) as { p: V3; t: string }[];
        const idx = cur.findIndex((x) => faceGroupContaining(fh.mesh, x.p) === fh.group);
        const t2 = (() => { const m = /^\s*([\d.,]+)/.exec(String(d.thickness)); return m ? `${Number(m[1].replace(',', '.')) * 2} mm` : '4 mm'; })();
        s.updateDraft({ faceT: idx >= 0 ? cur.filter((_, i) => i !== idx) : [...cur, { p: vArr(fh.point), t: t2 }] } as never);
        return;
      }
      if (s.tool === 'pickFaces' && d && 'faces' in d) {
        const fh = faceHit(ev); if (!fh) return;
        const cur = d.faces as V3[];
        const idx = cur.findIndex((p) => faceGroupContaining(fh.mesh, p) === fh.group);
        const single = d.type === 'draft' && false;
        s.updateDraft({ faces: idx >= 0 ? cur.filter((_, i) => i !== idx) : single ? [vArr(fh.point)] : [...cur, vArr(fh.point)], ...(d.type === 'draft' || d.type === 'thicken' ? {} : {}) });
        return;
      }
      if (s.mode !== 'sketch') return;
      const raw = toLocal(ev); if (!raw) return;
      const tool = s.tool;
      // --- selección ---
      if (!tool || tool === 'skpick') {
        const pk = pickAt(ev);
        const id = pk && pk.ref.e !== 'O' && pk.ref.e !== 'X' && pk.ref.e !== 'Y' ? pk.ref.e : null;
        if (tool === 'skpick') {
          const dl = s.dialog;
          if (dl && dl.kind === 'skop' && pk && (pk.kind === 'line' || pk.kind === 'point')) { useStore.setState({ dialog: { ...dl, base: JSON.stringify(pk.ref) }, tool: null }); }
          return;
        }
        if (ev.ctrlKey || ev.shiftKey || ev.metaKey) {
          if (!id) return;
          const cur = new Set(s.selEntities); if (s.selEntity && !cur.size) cur.add(s.selEntity);
          if (cur.has(id)) cur.delete(id); else cur.add(id);
          useStore.setState({ selEntities: [...cur], selEntity: id, selCon: null });
        } else useStore.setState({ selEntity: id, selEntities: id ? [id] : [], selCon: null });
        return;
      }
      // --- cotas y restricciones ---
      if (tool === 'skdim') {
        const pk = pickAt(ev, state.picks.length && state.picks[0].kind === 'curve' ? 'nopoint' : 'any');
        const placing = !pk || state.picks.length === 2 || (state.picks.length === 1 && state.picks[0].kind === 'curve' && (!pk || pk.kind === 'curve' && pk.ref.e === state.picks[0].ref.e));
        if (pk && !placing && !(state.picks.length === 1 && state.picks[0].ref.e === pk.ref.e && state.picks[0].ref.k === pk.ref.k)) { state.picks.push(pk); buildPreview(s); return; }
        if (!state.picks.length) return;
        createDim(state.picks, raw);
        state.picks = []; buildPreview(useStore.getState());
        return;
      }
      if (tool === 'constrain') {
        const type = s.conType;
        const pk = pickAt(ev, conWant(type, state.picks.length, state.picks));
        if (!pk) return;
        state.picks.push(pk);
        if (finishConstraint(type, state.picks)) state.picks = [];
        buildPreview(useStore.getState());
        return;
      }
      if (tool === 'trim' || tool === 'extend') {
        const pk = pickAt(ev, 'nopoint'); if (!pk || pk.ref.e === 'X' || pk.ref.e === 'Y') return;
        const ev2 = safeEval(s);
        s.sketchCommit((sk) => (tool === 'trim' ? trim(sk, pk.ref.e, raw, ev2) : extend(sk, pk.ref.e, raw, ev2)));
        return;
      }
      if (tool === 'fillet2d' || tool === 'chamfer2d') {
        const r = safeEval(s)(s.toolParam || '5');
        if (!(r > 0)) { s.notify('Indica un radio o distancia mayor que 0', 'error'); return; }
        const ev2 = safeEval(s);
        const before = activeSketch(s)?.entities.length ?? 0;
        const ok = s.sketchCommit((sk) => filletCorner(sk, raw, r, ev2, tool === 'chamfer2d'));
        if (ok && tool === 'fillet2d') {
          // cota de radio del empalme
          const sk2 = activeSketch(useStore.getState())!;
          const arc = sk2.entities.slice(before).concat(sk2.entities).find((e) => e.type === 'arc' && !(sk2.constraints ?? []).some((c) => c.type === 'dim' && c.a.e === e.id));
          if (arc && arc.type === 'arc') {
            const ev3 = safeEval(useStore.getState());
            const c = makeDim(sk2, ev3, 'radius', { e: arc.id }, undefined, [ev3(arc.cx) + ev3(arc.r) * 1.6, ev3(arc.cy) + ev3(arc.r) * 1.6], nextCName(useStore.getState().doc));
            c.expr = s.toolParam || '5 mm';
            useStore.getState().addConstraint(c, { force: true });
          }
        }
        return;
      }
      if (tool === 'projectGeom') {
        const m = state.mesh;
        const hit = m ? V.nearestEdge(ev, m, null, []) : null;
        if (hit) { projectEdge(hit.group); return; }
        // aristas de otros componentes (edición en contexto)
        const hc = ctxMesh ? V.nearestEdge(ev, ctxMesh, null, []) : null;
        if (hc) { projectEdge(hc.group, ctxMesh!); return; }
        if (!m && !ctxMesh) s.notify('No hay modelo que proyectar', 'error');
        return;
      }
      // --- herramientas de dibujo ---
      const prev = tool === 'line' ? state.chain[state.chain.length - 1]?.p : tool === 'rect3' || tool === 'spline' ? state.clicks[state.clicks.length - 1]?.p : undefined;
      drawWithLocks(lockSnap(snap(ev, raw, prev)));
    };
    // ---------- Cotas flotantes (entrada directa de medidas al dibujar) ----------
    /** Medidas vivas de la herramienta en curso: longitud/ángulo, ancho/alto, diámetro, radio */
    const liveFields = (s: State, h: V2 | undefined): { key: string; label: string; v: number; unit: 'mm' | 'deg' }[] | null => {
      if (s.mode !== 'sketch' || !h) return null;
      const t = s.tool, c = state.clicks.map((x) => x.p);
      if (t === 'line' && state.chain.length) { const f = state.chain[state.chain.length - 1].p; return [{ key: 'L', label: 'L', v: dist2(h, f), unit: 'mm' }, { key: 'A', label: '∠', v: ((Math.atan2(h[1] - f[1], h[0] - f[0]) / D2R) + 360) % 360, unit: 'deg' }]; }
      if ((t === 'rect' || t === 'rectc') && c.length === 1) { const k = t === 'rectc' ? 2 : 1; return [{ key: 'W', label: 'An', v: k * Math.abs(h[0] - c[0][0]), unit: 'mm' }, { key: 'H', label: 'Al', v: k * Math.abs(h[1] - c[0][1]), unit: 'mm' }]; }
      if ((t === 'circle' || t === 'npoly') && c.length === 1) return [{ key: 'D', label: 'Ø', v: 2 * dist2(h, c[0]), unit: 'mm' }];
      if (t === 'arc' && c.length === 1) return [{ key: 'R', label: 'R', v: dist2(h, c[0]), unit: 'mm' }];
      return null;
    };
    /** Aplica al punto del cursor las medidas escritas en las cotas flotantes */
    const lockSnap = (sn: Snap): Snap => {
      const L = state.locks, s = useStore.getState(), t = s.tool, c = state.clicks.map((x) => x.p);
      if (!Object.keys(L).length) return sn;
      const h = sn.p;
      if (t === 'line' && state.chain.length) {
        const f = state.chain[state.chain.length - 1].p;
        const ang = L.A != null ? L.A * D2R : Math.atan2(h[1] - f[1], h[0] - f[0]);
        const len = L.L ?? dist2(h, f);
        return { p: [f[0] + len * Math.cos(ang), f[1] + len * Math.sin(ang)].map((x) => Number(x.toFixed(6))) as V2 };
      }
      if ((t === 'rect' || t === 'rectc') && c.length === 1) {
        const k = t === 'rectc' ? 0.5 : 1, sx = Math.sign(h[0] - c[0][0]) || 1, sy = Math.sign(h[1] - c[0][1]) || 1;
        return { p: [L.W != null ? c[0][0] + sx * L.W * k : h[0], L.H != null ? c[0][1] + sy * L.H * k : h[1]] };
      }
      if ((t === 'circle' || t === 'npoly' || t === 'arc') && c.length === 1) {
        const r = t === 'arc' ? L.R : L.D != null ? L.D / 2 : undefined; if (r == null) return sn;
        const a = Math.atan2(h[1] - c[0][1], h[0] - c[0][0]) || 0;
        return { p: [c[0][0] + r * Math.cos(a), c[0][1] + r * Math.sin(a)] };
      }
      return sn;
    };
    /** Publica las cotas flotantes junto al cursor */
    const publishTip = (s: State) => {
      const h = state.hover?.p, f = liveFields(s, h);
      if (!f || !h || !state.frame) { tipBus.set(null); return; }
      const q = V.project(toWorld(state.frame, h[0], h[1]));
      tipBus.set({ x: q.x + 18, y: q.y + 14, fields: f.map((x) => ({ ...x, locked: state.locks[x.key] != null, v: state.locks[x.key] ?? x.v })) });
    };
    /** Dibuja en el punto y, si se escribieron medidas, las deja como cotas (c1, c2…) de la entidad creada */
    const drawWithLocks = (sn: Snap) => {
      const L = { ...state.locks }, s0 = useStore.getState(), t = s0.tool;
      const n0 = activeSketch(s0)?.entities.length ?? 0;
      drawAt(sn);
      state.locks = {};
      const s1 = useStore.getState(), sk1 = activeSketch(s1);
      const ne = sk1 && sk1.entities.length > n0 ? sk1.entities[sk1.entities.length - 1] : null;
      if (ne && Object.keys(L).length) {
        const fmtv = (v: number, u: string) => `${Number(v.toFixed(4))} ${u}`;
        s1.sketchCommit((sk) => {
          const ev2 = safeEval(useStore.getState());
          const add = (kind: DimKind, a: GRef, b: GRef | undefined, val: string, pos: V2) => { const c = makeDim(sk, ev2, kind, a, b, pos, nextCName(useStore.getState().doc) + ''); const used = new Set((sk.constraints ?? []).map((x) => x.name)); let nm = c.name!; let k = +nm.slice(1); while (used.has(nm)) nm = `c${++k}`; c.name = nm; c.expr = val; (sk.constraints ??= []).push(c); };
          if (ne.type === 'line' && t === 'line') {
            const A: V2 = [ev2(ne.a[0]), ev2(ne.a[1])], B: V2 = [ev2(ne.b[0]), ev2(ne.b[1])], M: V2 = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
            if (L.L != null) add('len', { e: ne.id }, undefined, fmtv(L.L, 'mm'), [M[0], M[1] + 4]);
            if (L.A != null && Math.abs(((L.A % 90) + 90) % 90) > 1e-6) add('angle', { e: 'X' }, { e: ne.id }, fmtv((() => { const v = ((L.A % 360) + 360) % 360; return v > 180 ? 360 - v : v; })(), 'deg'), [B[0] + 6, B[1] + 6]);
          }
          if (ne.type === 'rect') {
            const x = ev2(ne.x), y = ev2(ne.y), w = ev2(ne.w), h = ev2(ne.h);
            if (L.W != null) add('len', { e: ne.id, k: 's0' }, undefined, fmtv(L.W, 'mm'), [x + w / 2, y - 6]);
            if (L.H != null) add('len', { e: ne.id, k: 's1' }, undefined, fmtv(L.H, 'mm'), [x + w + 6, y + h / 2]);
          }
          if ((ne.type === 'circle' || ne.type === 'npoly') && L.D != null) { const cx = ev2(ne.cx), cy = ev2(ne.cy), r = L.D / 2; add('diameter', { e: ne.id }, undefined, fmtv(L.D, 'mm'), [cx + r * 1.2, cy + r * 1.2]); }
          if (ne.type === 'arc' && L.R != null) { const cx = ev2(ne.cx), cy = ev2(ne.cy); add('radius', { e: ne.id }, undefined, fmtv(L.R, 'mm'), [cx + L.R * 1.2, cy + L.R * 1.2]); }
        }, 'La cota escrita deja el boceto sin solución');
      }
      publishTip(useStore.getState());
    };
    tipBus.onEnter = (vals) => {
      const s = useStore.getState();
      for (const [k, v] of Object.entries(vals)) { let n = NaN; try { n = safeEval(s)(v.includes(' ') || /[a-z]/i.test(v) ? v : v + (k === 'A' ? ' deg' : ' mm')); } catch { /* */ } if (isFinite(n)) state.locks[k] = k === 'A' ? n : Math.abs(n); }
      if (!state.hover) return;
      drawWithLocks(lockSnap({ p: state.hover.p }));
    };
    tipBus.onLock = (k, v) => {
      const s = useStore.getState(); let n = NaN; try { n = safeEval(s)(/[a-z ]/i.test(v) ? v : v + (k === 'A' ? ' deg' : ' mm')); } catch { /* */ }
      if (isFinite(n)) state.locks[k] = k === 'A' ? n : Math.abs(n); else delete state.locks[k];
      if (state.hover) { state.hover = lockSnap(state.hover); buildPreview(s); } publishTip(s);
    };
    tipBus.onCancel = () => { state.locks = {}; publishTip(useStore.getState()); };
    const drawAt = (sn: Snap) => {
      const s = useStore.getState(), tool = s.tool;
      const p = sn.p;
      if (tool === 'point') { const id = uid('pt'); addGeom([{ id, type: 'point', cx: r3(p[0]), cy: r3(p[1]) }], snapCons(sn, { e: id, k: 'c' })); return; }
      if (tool === 'text') { useStore.setState({ dialog: { kind: 'skop', op: 'text', params: { text: 'INV3D', size: '10 mm', rot: '0 deg', x: r3(p[0]), y: r3(p[1]) }, step: 0 } }); return; }
      if (tool === 'line') {
        if (!state.chain.length) { state.chain = [{ p, snap: sn }]; state.chainIds = []; buildPreview(s); return; }
        const last = state.chain[state.chain.length - 1];
        if (dist2(p, last.p) < 1e-9) { endChain(); return; }
        const r = commitLine(last, sn, state.chainIds[state.chainIds.length - 1] ?? null);
        if (!r) return;
        state.chainIds.push(r.id);
        if (r.closing) { endChain(); return; }
        state.chain.push({ p, snap: sn });
        return;
      }
      if (tool === 'spline') {
        const c = state.clicks;
        if (c.length >= 2 && dist2(p, c[0].p) < 1e-9) { finishSpline(true); return; }
        if (c.length && dist2(p, c[c.length - 1].p) < 1e-9) { finishSpline(false); return; }
        c.push(sn); buildPreview(s); return;
      }
      const need = tool === 'arc' || tool === 'slot' || tool === 'arc3' || tool === 'rect3' || tool === 'circle3' || tool === 'ellipse' ? 3 : 2;
      state.clicks.push(sn);
      if (state.clicks.length < need) { buildPreview(s); return; }
      const cs = state.clicks; state.clicks = [];
      const c = cs.map((x) => x.p);
      if (tool === 'rect' || tool === 'rectc') {
        let x0: number, y0: number, w: number, h: number;
        if (tool === 'rect') { x0 = Math.min(c[0][0], p[0]); y0 = Math.min(c[0][1], p[1]); w = Math.abs(p[0] - c[0][0]); h = Math.abs(p[1] - c[0][1]); }
        else { w = 2 * Math.abs(p[0] - c[0][0]); h = 2 * Math.abs(p[1] - c[0][1]); x0 = c[0][0] - w / 2; y0 = c[0][1] - h / 2; }
        if (w < 1e-6 || h < 1e-6) return;
        const id = uid('r');
        const cornerKey = (q: V2) => (q[0] <= x0 + 1e-9 ? (q[1] <= y0 + 1e-9 ? 'p0' : 'p3') : (q[1] <= y0 + 1e-9 ? 'p1' : 'p2'));
        const cons = tool === 'rect' ? [...snapCons(cs[0], { e: id, k: cornerKey(c[0]) }), ...snapCons(sn, { e: id, k: cornerKey(p) })] : [...snapCons(cs[0], { e: id, k: 'c' }), ...snapCons(sn, { e: id, k: cornerKey(p) })];
        addGeom([{ id, type: 'rect', x: r3(x0), y: r3(y0), w: r3(w), h: r3(h) }], cons);
      } else if (tool === 'rect3') {
        const u = [c[1][0] - c[0][0], c[1][1] - c[0][1]], ul = Math.hypot(u[0], u[1]) || 1, n = [-u[1] / ul, u[0] / ul];
        const o = (p[0] - c[1][0]) * n[0] + (p[1] - c[1][1]) * n[1];
        if (Math.abs(o) < 1e-6 || ul < 1e-6) return;
        const q: V2[] = [c[0], c[1], [c[1][0] + n[0] * o, c[1][1] + n[1] * o], [c[0][0] + n[0] * o, c[0][1] + n[1] * o]];
        const ids = [uid('l'), uid('l'), uid('l'), uid('l')];
        const ents: SkEntity[] = ids.map((id, i) => ({ id, type: 'line', a: P2(q[i]), b: P2(q[(i + 1) % 4]) }));
        const cons: SkConstraint[] = ids.map((id, i) => ({ id: uid('k'), type: 'coincident' as const, a: { e: id, k: 'b' }, b: { e: ids[(i + 1) % 4], k: 'a' } }));
        cons.push({ id: uid('k'), type: 'perpendicular', a: { e: ids[0] }, b: { e: ids[1] } }, { id: uid('k'), type: 'parallel', a: { e: ids[0] }, b: { e: ids[2] } }, { id: uid('k'), type: 'parallel', a: { e: ids[1] }, b: { e: ids[3] } });
        cons.push(...snapCons(cs[0], { e: ids[0], k: 'a' }), ...snapCons(cs[1], { e: ids[1], k: 'a' }));
        addGeom(ents, cons);
      } else if (tool === 'circle' || tool === 'npoly') {
        const dd = 2 * dist2(p, c[0]); if (dd < 1e-6) return;
        if (tool === 'circle') { const id = uid('c'); addGeom([{ id, type: 'circle', cx: r3(c[0][0]), cy: r3(c[0][1]), d: r3(dd) }], [...snapCons(cs[0], { e: id, k: 'c' }), ...(sn.on || sn.ref ? [] : [])]); }
        else { const id = uid('n'); addGeom([{ id, type: 'npoly', cx: r3(c[0][0]), cy: r3(c[0][1]), d: r3(dd), n: s.toolParam && /^\d+$/.test(s.toolParam) ? s.toolParam : '6', rot: r3((Math.atan2(p[1] - c[0][1], p[0] - c[0][0]) * 180) / Math.PI) }], snapCons(cs[0], { e: id, k: 'c' })); }
      } else if (tool === 'circle3') {
        const C = circleFrom3(c[0], c[1], c[2]); if (!C) return;
        const id = uid('c'); addGeom([{ id, type: 'circle', cx: r3(C.c[0]), cy: r3(C.c[1]), d: r3(C.r * 2) }], []);
      } else if (tool === 'arc') {
        const r = dist2(c[1], c[0]); if (r < 1e-6) return;
        const a0 = (Math.atan2(c[1][1] - c[0][1], c[1][0] - c[0][0]) * 180) / Math.PI, a1 = (Math.atan2(p[1] - c[0][1], p[0] - c[0][0]) * 180) / Math.PI;
        const id = uid('a');
        addGeom([{ id, type: 'arc', cx: r3(c[0][0]), cy: r3(c[0][1]), r: r3(r), a0: r3(a0), a1: r3(a1) }], [...snapCons(cs[0], { e: id, k: 'c' }), ...snapCons(cs[1], { e: id, k: 's' })]);
      } else if (tool === 'arc3') {
        const C = circleFrom3(c[0], c[2], c[1]); if (!C) return;
        const ang = (q: V2) => (Math.atan2(q[1] - C.c[1], q[0] - C.c[0]) * 180) / Math.PI;
        const t0 = ang(c[0]), tm = ang(c[2]), t1 = ang(c[1]);
        const rel = (t: number) => { let x = t - t0; while (x < 0) x += 360; while (x >= 360) x -= 360; return x; };
        const ccw = rel(tm) < rel(t1);
        const id = uid('a');
        const [sKey, eKey] = ccw ? ['s', 'e'] : ['e', 's'];
        addGeom([{ id, type: 'arc', cx: r3(C.c[0]), cy: r3(C.c[1]), r: r3(C.r), a0: r3(ccw ? t0 : t1), a1: r3(ccw ? t1 : t0) }], [...snapCons(cs[0], { e: id, k: sKey }), ...snapCons(cs[1], { e: id, k: eKey })]);
      } else if (tool === 'arctan') {
        const ta = tangentArc(s, c[0], p); if (!ta) { s.notify('El arco tangente debe empezar en el extremo de una línea', 'error'); return; }
        const id = uid('a');
        const [sk, ek] = ta.ccw ? ['s', 'e'] : ['e', 's'];
        const ent: SkEntity = { id, type: 'arc', cx: r3(ta.C[0]), cy: r3(ta.C[1]), r: r3(ta.r), a0: r3(ta.ccw ? ta.a0 : ta.a1), a1: r3(ta.ccw ? ta.a1 : ta.a0) };
        const tmp = { ...activeSketch(s)!, entities: [...activeSketch(s)!.entities, ent] };
        addGeom([ent], [{ id: uid('k'), type: 'coincident', a: ta.ref, b: { e: id, k: sk } }, makeConstraint(tmp, safeEval(s), 'tangent', { e: ta.line }, { e: id }), ...snapCons(sn, { e: id, k: ek })]);
      } else if (tool === 'slot') {
        const a = c[0], b = c[1], L = dist2(a, b) || 1;
        const w = Math.abs((p[0] - a[0]) * (-(b[1] - a[1]) / L) + (p[1] - a[1]) * ((b[0] - a[0]) / L)) * 2;
        if (w < 1e-6) return;
        const id = uid('sl');
        addGeom([{ id, type: 'slot', x1: r3(a[0]), y1: r3(a[1]), x2: r3(b[0]), y2: r3(b[1]), w: r3(w) }], [...snapCons(cs[0], { e: id, k: 'c1' }), ...snapCons(cs[1], { e: id, k: 'c2' })]);
      } else if (tool === 'ellipse') {
        const rx = dist2(c[1], c[0]), rot = Math.atan2(c[1][1] - c[0][1], c[1][0] - c[0][0]);
        const ry = Math.abs(-(p[0] - c[0][0]) * Math.sin(rot) + (p[1] - c[0][1]) * Math.cos(rot));
        if (rx < 1e-6 || ry < 1e-6) return;
        const id = uid('el');
        addGeom([{ id, type: 'ellipse', cx: r3(c[0][0]), cy: r3(c[0][1]), rx: r3(rx), ry: r3(ry), rot: r3(rot / D2R) }], snapCons(cs[0], { e: id, k: 'c' }));
      }
    };
    const finishSpline = (closed: boolean) => {
      const c = state.clicks; state.clicks = [];
      if (c.length < 2) { buildPreview(useStore.getState()); return; }
      const id = uid('sp');
      const cons = [...snapCons(c[0], { e: id, k: 'p0' }), ...(closed ? [] : snapCons(c[c.length - 1], { e: id, k: `p${c.length - 1}` }))];
      addGeom([{ id, type: 'spline', pts: c.map((x) => P2(x.p)), closed: closed && c.length >= 3 }], cons);
      buildPreview(useStore.getState());
    };
    const endChain = () => { state.chain = []; state.chainIds = []; buildPreview(useStore.getState()); };
    const onContext = () => {
      const s = useStore.getState();
      if (s.tool === 'spline' && state.clicks.length >= 2) { finishSpline(false); return; }
      if (s.tool === 'line' && state.chain.length) { endChain(); return; }
      if (state.picks.length || state.clicks.length) { state.picks = []; state.clicks = []; buildPreview(s); return; }
      if (s.tool) s.setTool(null);
    };
    const onMove = (ev: PointerEvent) => {
      const s = useStore.getState();
      if (state.drag && (ev.buttons & 1)) { const p = toLocal(ev); if (p) dragTo(p); return; }
      if (s.tool === 'pickPlane' || s.tool === 'pickWorkBase' || s.tool === 'projFace') {
        const ph = hitPlane(ev), key = ph?.key ?? '';
        if (key !== state.hoverPlane) { state.hoverPlane = key; buildPlanes(s); V.request(); }
        const lbl = originGroup.children.find((c) => c.userData.plane === key)?.userData.label;
        setHint(lbl ? `${lbl}` : 'Elige un plano o una cara plana');
        return;
      }
      if (s.tool === 'pickEdges' || s.tool === 'pickFlangeEdge' || s.tool === 'projectGeom' || s.tool === 'measure' || s.tool === 'epEdge' || s.tool === 'holeEdge1' || s.tool === 'holeEdge2') {
        const m = s.tool === 'projectGeom' || s.tool === 'measure' || s.tool === 'epEdge' || s.tool === 'holeEdge1' || s.tool === 'holeEdge2' ? state.mesh : pickMesh(); if (!m) return;
        const gi = V.nearestEdge(ev, m, null, s.tool === 'projectGeom' ? [] : occluders())?.group ?? -1;
        if (gi !== state.hoverEdge) { state.hoverEdge = gi; buildOverlay(s); }
        return;
      }
      if (s.tool === 'pickFaces' || s.tool === 'femFace' || s.tool === 'epPick') {
        const fh = faceHit(ev), gi = fh?.group ?? -1;
        if (gi !== hoverFace) { hoverFace = gi; buildOverlay(s); }
        return;
      }
      if (s.mode === 'sketch') {
        const raw = toLocal(ev); if (!raw) return;
        const t = s.tool;
        const drawing = t && !['skdim', 'constrain', 'trim', 'extend', 'fillet2d', 'chamfer2d', 'skpick'].includes(t);
        let hp: Pick | null = null;
        if (!t || t === 'skpick') hp = pickAt(ev);
        else if (t === 'skdim') hp = pickAt(ev, state.picks.length && state.picks[0].kind === 'curve' ? 'nopoint' : 'any');
        else if (t === 'constrain') hp = pickAt(ev, conWant(s.conType, state.picks.length, state.picks));
        else if (t === 'trim' || t === 'extend') hp = pickAt(ev, 'nopoint');
        else if (t === 'fillet2d' || t === 'chamfer2d') hp = pickAt(ev, 'point');
        const changed = JSON.stringify(hp?.ref) !== JSON.stringify(state.hoverPick?.ref) || hp?.kind !== state.hoverPick?.kind;
        state.hoverPick = hp;
        const prev = t === 'line' ? state.chain[state.chain.length - 1]?.p : t === 'rect3' || t === 'spline' ? state.clicks[state.clicks.length - 1]?.p : undefined;
        state.hover = drawing ? lockSnap(snap(ev, raw, prev)) : { p: raw };
        useStore.setState({ cursor: state.hover.p });
        publishTip(s);
        if (changed) buildSketches(s); else buildPreview(s);
        cvs.style.cursor = !t && hp ? 'pointer' : t ? 'crosshair' : 'default';
      }
    };
    const sketchAt = (ev: MouseEvent): string | null => {
      const q = V.local(ev); let best: string | null = null, bd = 6;
      for (const [id, a] of state.skSegs) for (let i = 0; i + 5 < a.length; i += 6) {
        const A = V.project([a[i], a[i + 1], a[i + 2]]), B = V.project([a[i + 3], a[i + 4], a[i + 5]]);
        const dx = B.x - A.x, dy = B.y - A.y, L2 = dx * dx + dy * dy, t = L2 ? Math.max(0, Math.min(1, ((q.x - A.x) * dx + (q.y - A.y) * dy) / L2)) : 0;
        const d = Math.hypot(q.x - A.x - dx * t, q.y - A.y - dy * t); if (d < bd) { bd = d; best = id; }
      }
      return best;
    };
    const onDbl = (ev: MouseEvent) => {
      const s = useStore.getState(); if (s.tool === 'line') endChain(); if (s.tool === 'spline') finishSpline(false);
      // doble clic en una cara, arista o curva del modelo: se abre la operación que la creó
      if (s.mode !== 'sketch' && !s.tool && !s.dialog) {
        let fid: string | undefined;
        // arista o curva: la cara contigua a su punto medio
        const m0 = state.mesh;
        const eg = m0 ? V.nearestEdge(ev, m0, null, occluders())?.group ?? -1 : -1;
        if (m0 && eg >= 0) { const a = groupPts(eg, m0), i = Math.floor(a.length / 6) * 3; const gi = faceGroupContaining(m0, [a[i], a[i + 1], a[i + 2]]); if (gi >= 0) fid = s.result?.faceFeat?.[gi]; }
        // curvas de bocetos visibles: abre el boceto
        if (!fid) { const sk = sketchAt(ev); if (sk) { s.editSketch(sk); return; } }
        if (!fid) { const fh = faceHit(ev as unknown as PointerEvent); if (fh && fh.mesh === state.mesh) fid = s.result?.faceFeat?.[fh.group]; }
        const f = fid && s.doc.features.find((x) => x.id === fid);
        if (!f) return;
        useStore.setState({ selFeature: f.id });
        if (f.type === 'sketch3d') s.open({ kind: 'sketch3d', id: f.id });
        else if (f.type === 'import') s.notify(`${f.name}: un sólido importado no tiene parámetros editables`);
        else s.openFeatureDialog(f.type as never, f.id);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      const s = useStore.getState();
      // escribir una medida mientras se dibuja: va a la cota flotante (como SolidWorks)
      if (s.mode === 'sketch' && !e.ctrlKey && !e.altKey && !e.metaKey && /^[0-9.,\-]$/.test(e.key) && liveFields(s, state.hover?.p)) { e.preventDefault(); e.stopPropagation(); tipBus.type?.(e.key); return; }
      if (e.key === 'Enter' && s.tool === 'spline') finishSpline(false);
      if (e.key === 'Escape' && s.mode === 'sketch' && (state.chain.length || state.clicks.length || state.picks.length)) { e.stopPropagation(); state.chain = []; state.chainIds = []; state.clicks = []; state.picks = []; state.locks = {}; buildPreview(s); publishTip(s); }
    };
    const cvs = V.renderer.domElement;
    // en boceto: Mayús + botón central (o derecho) arrastrando gira la pieza (OrbitControls: pan + Mayús = giro); Re Pág vuelve a mirar al boceto
    const nf = <E extends Event>(fn: (e: E) => void) => (e: E) => { if (!useStore.getState().flatView) fn(e); };
    cvs.addEventListener('pointerdown', nf(onDown));
    cvs.addEventListener('pointerup', nf(onUp));
    cvs.addEventListener('pointermove', nf(onMove));
    cvs.addEventListener('dblclick', nf(onDbl));
    window.addEventListener('keydown', onKey, true);
    cvs.addEventListener('contextmenu', (e) => e.preventDefault());
    cvs.addEventListener('pointerleave', () => { state.hover = null; useStore.setState({ cursor: null }); buildPreview(useStore.getState()); });

    const cancelTool = () => { state.chain = []; state.chainIds = []; state.clicks = []; state.picks = []; buildPreview(useStore.getState()); };
    const applyMouse = (s: State) => {
      const picking = ['meshPick', 'pmiPick', 'regionPick', 'limitPick', 'cloudPick', 'pickEdges', 'pickPlane', 'pickFaces', 'femFace', 'epPick', 'pickFlangeEdge', 'pickWorkBase', 'measure', 'projFace', 'projSurf'].includes(s.tool ?? '');
      V.setMouse(s.mode === 'sketch' || picking, s.mode === 'sketch');
      cvs.style.cursor = s.tool && !picking ? 'crosshair' : s.tool ? 'pointer' : 'default';
    };

    const s0 = useStore.getState();
    applyMouse(s0); buildPart(s0); buildSketches(s0);
    let firstMesh = !s0.result?.mesh;
    const unsubM = useMeasure.subscribe(() => { const s = useStore.getState(); if (s.kind === 'part' && s.tool === 'measure') { buildOverlay(s); V.request(); } });
    const unsub = useStore.subscribe((s, p) => {
      if (s.kind !== 'part') return;
      if (s.flatView && (s.active !== p.active || s.mode === 'sketch' || (s.tool && s.tool !== p.tool) || s.pendingFeature || (s.dialog && 'draft' in s.dialog && s.dialog !== p.dialog) || !s.doc.sheet)) { useStore.setState({ flatView: false }); return; }
      if (s.flatView !== p.flatView || (s.flatView && s.result !== p.result)) { buildFlat(s); if (!s.flatView && p.flatView) setView('home'); }
      if (s.pickBase !== p.pickBase || s.meshSel !== p.meshSel || s.picks !== p.picks) buildOverlay(s);
      if (s.hud !== p.hud || s.doc.pmi !== p.doc.pmi || s.doc.pmiScale !== p.doc.pmiScale || s.mode !== p.mode || s.active !== p.active || s.result !== p.result) buildPmi(s);
      if (s.analysis !== p.analysis || s.studio !== p.studio || s.result !== p.result || s.preview !== p.preview || s.dialog !== p.dialog || s.showEdges !== p.showEdges || s.wire !== p.wire || s.clip !== p.clip || s.mode !== p.mode || s.doc.iProperties.material !== p.doc.iProperties.material || s.fem !== p.fem || s.hud !== p.hud) {
        buildPart(s);
        if (firstMesh && s.result?.mesh) { firstMesh = false; setView('home'); }
      }
      if (s.doc !== p.doc || s.sketchId !== p.sketchId || s.selEntity !== p.selEntity || s.selEntities !== p.selEntities || s.selCon !== p.selCon || s.tool !== p.tool || s.mode !== p.mode || s.skInfo !== p.skInfo || s.showCons !== p.showCons || s.dialog !== p.dialog) buildSketches(s);
      if ((s.mode !== p.mode || s.doc !== p.doc) && (state.selFace >= 0 || s.selFacePlane)) { state.selFace = -1; if (s.selFacePlane) useStore.setState({ selFacePlane: null }); }
      if (s.tool !== p.tool || s.mode !== p.mode || s.conType !== p.conType) { applyMouse(s); cancelTool(); setHint(''); state.hoverEdge = -1; hoverFace = -1; if (p.tool === 'measure') measureReset(); buildOverlay(s); }
      if (s.view !== p.view) setView(s.view.name);
      if (s.ctxEdit !== p.ctxEdit || s.active !== p.active) buildCtx(s);
    });
    buildCtx(useStore.getState());
    setView('home');
    return () => { unsub(); unsubM(); window.removeEventListener('keydown', onKey, true); V.dispose(); };
  }, []);

  const commitDim = useCallback((id: string, value: string) => {
    const s = useStore.getState();
    const sk = activeSketch(s);
    const c = sk?.constraints?.find((x) => x.id === id);
    if (!c) return;
    let v = value.trim();
    if (/^[-+]?(\d+\.?\d*|\.\d+)$/.test(v)) v += c.kind === 'angle' ? ' deg' : ' mm';
    try {
      const val = makeEval(docParams(s.doc))(v);
      if (!isFinite(val)) throw new Error('Expresión no válida');
      if (c.kind !== 'angle' && c.kind !== 'hdist' && c.kind !== 'vdist' && !(val > 0)) throw new Error('La cota debe ser positiva');
      s.sketchCommit((k) => { const cc = k.constraints!.find((x) => x.id === id)!; cc.expr = v; cc.driven = false; }, 'La geometría no admite ese valor');
    } catch (err) { s.notify((err as Error).message, 'error'); }
  }, []);

  const mode = useStore((s) => s.mode);
  const hud = useStore((s) => s.hud);
  const tool = useStore((s) => s.tool);
  const ctxEdit = useStore((s) => s.ctxEdit), active = useStore((s) => s.active);
  const conType = useStore((s) => s.conType);
  const toolParam = useStore((s) => s.toolParam);
  const hints: Record<string, string> = {
    pickEdges: 'Selecciona aristas · clic de nuevo para quitar',
    pickFaces: 'Selecciona caras · clic de nuevo para quitar',
    epPick: 'Clic en una cara plana (ePoint de coincidencia) o cilíndrica cerca del extremo (ePoint de inserción) · Esc cancela',
    femFace: 'Clic en las caras para añadirlas al grupo activo (azul = fija, rojo = carga) · clic de nuevo para quitar',
    pickFlangeEdge: 'Selecciona la arista superior del borde de la chapa',
    pickWorkBase: 'Selecciona un plano o una cara plana de referencia',
    skdim: 'Cota: elige una o dos geometrías y luego la posición del texto',
    constrain: `${CONSTRAINT_NAMES[conType]}: selecciona la geometría`,
    trim: 'Recortar: clic sobre la parte de la curva que se elimina',
    extend: 'Alargar: clic cerca del extremo de la línea',
    projectGeom: 'Proyectar geometría: clic en aristas del modelo',
    projFace: 'Proyectar: clic en una cara plana o un plano de destino (Esc cancela)',
    projSurf: 'Proyectar sobre superficie: clic en la cara de destino (Esc cancela)',
    skpick: 'Selecciona la línea o el punto de referencia',
    spline: 'Spline: clic en los puntos · doble clic, Intro o clic derecho para terminar · clic en el primero para cerrar',
  };

  return (
    <div className={`viewport scene-${hud.scene} ${hud.cube ? '' : 'no-cube'}`} ref={host}>
      <div className="viewcube" ref={cubeHost} />
      <HeadsUp kind="part" />
      <ClipBar />
      <MeasurePanel />
      <FlatBar />
      <PmiLayer />
      {ctxEdit && ctxEdit.part === active && (
        <div className="ctx-bar">
          <span>Edición en contexto · <b>{ctxEdit.asmName}</b></span>
          <button className="btn primary" onClick={() => asmActions.returnToAsm()}>Volver al ensamblaje</button>
        </div>
      )}
      <button className="vp-home" title="Vista de inicio (F6)" onClick={() => useStore.getState().setView('home')}>
        <svg viewBox="0 0 24 24" width="18" height="18"><path d="M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" /></svg>
      </button>
      {mode === 'sketch' && dims.map((lb) => (
        editing?.id === lb.id ? null : (
          <button key={lb.id} className={`dim ${lb.fx ? 'fx' : ''} ${lb.driven ? 'driven' : ''} ${lb.sel ? 'on' : ''}`} style={{ left: lb.x, top: lb.y }}
            title={`${lb.fx ? `fx: ${lb.expr}` : lb.expr} — doble clic para editar · arrastrar para mover`}
            onPointerDown={(e) => { if (e.button === 0) { useStore.setState({ selCon: lb.id }); api.current?.startLabelDrag(lb.id, e); } }}
            onDoubleClick={() => { if (!lb.driven) setEditing({ id: lb.id, value: lb.expr.replace(/ (mm|deg)$/, ''), x: lb.x, y: lb.y }); }}>
            {lb.fx && <span className="fxmark">fx:</span>}{lb.text}
          </button>
        )
      ))}
      {mode === 'sketch' && editing && (
        <input className="dim-edit" style={{ left: editing.x, top: editing.y }} autoFocus value={editing.value}
          onFocus={(e) => e.currentTarget.select()}
          onChange={(e) => setEditing({ ...editing, value: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { commitDim(editing.id, editing.value); setEditing(null); }
            if (e.key === 'Escape') setEditing(null);
            e.stopPropagation();
          }}
          onBlur={() => { commitDim(editing.id, editing.value); setEditing(null); }} />
      )}
      {mode === 'sketch' && glyphs.map((g) => (
        <button key={g.id} className={`cglyph ${g.sel ? 'on' : ''}`} style={{ left: g.x, top: g.y }} title={`${g.title} · clic para seleccionar, Supr para borrar`}
          onClick={() => useStore.setState({ selCon: g.id })}>{g.g}</button>
      ))}
      {mode === 'sketch' && (tool === 'fillet2d' || tool === 'chamfer2d' || tool === 'npoly') && (
        <div className="tool-param">
          <label>{tool === 'npoly' ? 'Lados' : tool === 'fillet2d' ? 'Radio' : 'Distancia'}</label>
          <input value={toolParam || (tool === 'npoly' ? '6' : '5 mm')} onChange={(e) => useStore.setState({ toolParam: e.target.value })} onKeyDown={(e) => e.stopPropagation()} />
          <span>{tool === 'npoly' ? 'Centro y vértice' : 'Clic cerca del vértice entre dos líneas'}</span>
        </div>
      )}
      {mode === 'sketch' && <DimTip />}
      <FaceMenu />
      {hint && <div className="vp-hint">{hint}</div>}
      {tool && hints[tool] && <div className="vp-hint">{hints[tool]}</div>}
    </div>
  );
}

// ---------- Cotas flotantes al dibujar ----------
type TipField = { key: string; label: string; v: number; unit: 'mm' | 'deg'; locked: boolean };
const tipBus: {
  set: (t: { x: number; y: number; fields: TipField[] } | null) => void;
  type?: (ch: string) => void;
  onEnter?: (vals: Record<string, string>) => void;
  onLock?: (k: string, v: string) => void;
  onCancel?: () => void;
} = { set: () => {} };
/** Cuadros de medida junto al cursor mientras se dibuja: se escribe el valor, Tab cambia de cuadro, Intro crea la entidad con esa medida (queda como cota c1, c2…), Esc anula. */
function DimTip() {
  const [tip, setTip] = useState<{ x: number; y: number; fields: TipField[] } | null>(null);
  const [edit, setEdit] = useState<Record<string, string>>({});
  const [focus, setFocus] = useState<string | null>(null);
  const refs = useRef<Record<string, HTMLInputElement | null>>({});
  const tipRef = useRef(tip); tipRef.current = tip;
  const armed = useRef<string | null>(null);
  useEffect(() => {
    tipBus.set = (t) => { setTip(t); if (!t) { setEdit({}); setFocus(null); armed.current = null; } };
    // primera tecla escrita sobre el visor: abre el primer cuadro; las siguientes (antes de que tenga el foco) se añaden
    tipBus.type = (ch) => {
      const f = tipRef.current?.fields[0]; if (!f) return;
      const first = armed.current !== f.key; armed.current = f.key;
      setEdit((e) => ({ ...e, [f.key]: (first ? '' : e[f.key] ?? '') + ch })); setFocus(f.key);
      setTimeout(() => { const el = refs.current[f.key]; if (el && document.activeElement !== el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } });
    };
    return () => { tipBus.set = () => {}; tipBus.type = undefined; };
  }, []);
  if (!tip) return null;
  const done = () => { const vals = { ...edit }; setEdit({}); setFocus(null); armed.current = null; (document.activeElement as HTMLElement)?.blur?.(); tipBus.onEnter?.(vals); };
  return (
    <div className="dim-tip" style={{ left: tip.x, top: tip.y }} onPointerDown={(e) => e.stopPropagation()}>
      {tip.fields.map((f, i) => (
        <label key={f.key} className={f.locked ? 'locked' : ''} title={f.unit === 'deg' ? 'Ángulo respecto a X (grados)' : 'Medida en mm (admite fórmulas y parámetros)'}>
          <span>{f.label}</span>
          <input ref={(el) => { refs.current[f.key] = el; }} value={focus === f.key || edit[f.key] != null ? edit[f.key] ?? '' : (Math.round(f.v * 100) / 100).toString()}
            onFocus={() => { setFocus(f.key); setEdit((e) => (e[f.key] != null ? e : { ...e, [f.key]: (Math.round(f.v * 100) / 100).toString() })); }}
            onChange={(e) => setEdit({ ...edit, [f.key]: e.target.value })}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') { e.preventDefault(); done(); }
              else if (e.key === 'Tab') { e.preventDefault(); if (edit[f.key] != null) tipBus.onLock?.(f.key, edit[f.key]); const nx = tip.fields[(i + (e.shiftKey ? tip.fields.length - 1 : 1)) % tip.fields.length]; setFocus(nx.key); refs.current[nx.key]?.focus(); refs.current[nx.key]?.select(); }
              else if (e.key === 'Escape') { setEdit({}); setFocus(null); armed.current = null; (e.target as HTMLInputElement).blur(); tipBus.onCancel?.(); }
            }} />
          <i>{f.unit === 'deg' ? '°' : 'mm'}</i>
        </label>
      ))}
    </div>
  );
}

// ---------- Menú contextual de cara (modelo) ----------
type FaceCtx = { x: number; y: number; point: V3; normal: V3; plane: PlaneRef | null; cyl: { o: V3; d: V3; r: number } | null; look: () => void };
const faceMenuApi: { set?: (c: FaceCtx | null) => void } = {};
/** Clic derecho sobre una cara: nuevo boceto, operaciones típicas y geometría de trabajo */
function FaceMenu() {
  const [c, setC] = useState<FaceCtx | null>(null);
  useEffect(() => {
    faceMenuApi.set = setC;
    const off = (e: PointerEvent) => { if (!(e.target as HTMLElement).closest?.('.ctx.face-ctx')) setC(null); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setC(null); };
    window.addEventListener('pointerdown', off, true); window.addEventListener('keydown', esc);
    return () => { faceMenuApi.set = undefined; window.removeEventListener('pointerdown', off, true); window.removeEventListener('keydown', esc); };
  }, []);
  if (!c) return null;
  const s = useStore.getState();
  const run = (f: () => void) => () => { setC(null); f(); };
  const withFaces = (kind: Parameters<typeof s.openFeatureDialog>[0]) => run(() => { s.openFeatureDialog(kind); useStore.getState().updateDraft({ faces: [c.point] } as never); });
  /** Taladro en el punto: boceto en la cara con un punto y diálogo de taladro */
  const holeHere = run(() => {
    if (!c.plane || c.plane.kind !== 'custom') return;
    const pl = c.plane, o = pl.origin, x = pl.xDir, n = pl.normal, y: V3 = [n[1] * x[2] - n[2] * x[1], n[2] * x[0] - n[0] * x[2], n[0] * x[1] - n[1] * x[0]];
    const d: V3 = [c.point[0] - o[0], c.point[1] - o[1], c.point[2] - o[2]];
    const u = d[0] * x[0] + d[1] * x[1] + d[2] * x[2], v = d[0] * y[0] + d[1] * y[1] + d[2] * y[2];
    const st = useStore.getState(), sid = uid('s');
    st.commit((doc) => { doc.features.push({ id: sid, name: nextName(doc, 'sketch'), type: 'sketch', plane: pl, entities: [{ id: uid('pt'), type: 'point', cx: String(+u.toFixed(3)), cy: String(+v.toFixed(3)) }] }); });
    useStore.getState().openFeatureDialog('hole');
    useStore.getState().updateDraft({ sketch: sid } as never);
  });
  const items: ([string, () => void] | '-')[] = [];
  if (c.plane) items.push(['Nuevo boceto', run(() => { const st = useStore.getState(); if (st.mode === 'sketch') st.finishSketch(); st.startSketch(c.plane!); })]);
  items.push(['Extrusión…', run(() => s.openFeatureDialog('extrude'))], ['Revolución…', run(() => s.openFeatureDialog('revolve'))]);
  if (c.plane) items.push(['Taladro aquí…', holeHere]);
  if (c.cyl) items.push(['Rosca…', withFaces('thread')]);
  items.push('-');
  items.push(['Empalme…', run(() => s.openFeatureDialog('fillet'))], ['Chaflán…', run(() => s.openFeatureDialog('chamfer'))]);
  items.push(['Vaciado (quitar esta cara)…', withFaces('shell')], ['Inclinación…', withFaces('draft')], ['Engrosar / desfase…', withFaces('thicken')]);
  items.push(['Patrón…', run(() => s.openFeatureDialog('pattern'))], ['Simetría…', run(() => s.openFeatureDialog('mirror'))]);
  items.push('-');
  if (c.plane) items.push(['Plano de trabajo en la cara', run(() => { s.openFeatureDialog('workplane'); useStore.getState().updateDraft({ base: c.plane, offset: '0 mm' } as never); })]);
  if (c.cyl) items.push(['Eje de trabajo (eje del cilindro)', run(() => { const st = useStore.getState(); st.commit((doc) => { doc.features.push({ id: uid('f'), name: nextName(doc, 'workaxis'), type: 'workaxis', origin: c.cyl!.o.map((v) => String(v)) as never, dir: c.cyl!.d.map((v) => String(v)) as never }); }); })]);
  items.push(['Punto de trabajo aquí', run(() => { const st = useStore.getState(); st.commit((doc) => { doc.features.push({ id: uid('f'), name: nextName(doc, 'workpoint'), type: 'workpoint', origin: c.point.map((v) => String(v)) as never }); }); })]);
  items.push(['ePoint en esta cara…', run(() => { const st = useStore.getState(); st.open({ kind: 'epoint' }); useStore.setState({ epPick: c.cyl ? { point: c.point, dir: c.cyl.d, radius: +c.cyl.r.toFixed(3), axis: true, n: (st.epPick?.n ?? 0) + 1 } : { point: c.point, dir: c.normal, axis: false, n: (st.epPick?.n ?? 0) + 1 } }); })]);
  items.push('-');
  if (c.plane) items.push(['Mirar a (normal a la cara)', run(c.look)]);
  items.push(['Medir…', run(() => s.setTool('measure'))]);
  const W = 250, H = items.length * 27;
  const left = Math.min(c.x, window.innerWidth - W - 8), top = Math.min(c.y, window.innerHeight - H - 8);
  return (
    <div className="ctx face-ctx" style={{ position: 'fixed', left, top, zIndex: 50 }} onContextMenu={(e) => e.preventDefault()}>
      <div className="ctx-title">{c.plane ? 'Cara plana' : c.cyl ? `Cara cilíndrica · Ø${+(c.cyl.r * 2).toFixed(2)}` : 'Cara'}</div>
      {items.map((it, i) => (it === '-' ? <hr key={i} /> : <button key={i} onClick={it[1]}>{it[0]}</button>))}
    </div>
  );
}

/** Barra del patrón plano: volver al modelo plegado, ver en 2D/DXF */
function FlatBar() {
  const on = useStore((s) => s.flatView && !!s.doc.sheet);
  if (!on) return null;
  const s = useStore.getState();
  return (
    <div className="ctx-bar">
      <span><b>Patrón plano</b> · líneas de pliegue en rojo, marcas en azul</span>
      <button className="btn" style={{ whiteSpace: 'nowrap' }} onClick={() => s.open({ kind: 'flat' })}>Cotas y DXF…</button>
      <button className="btn primary" style={{ whiteSpace: 'nowrap' }} onClick={() => useStore.setState({ flatView: false })}>Ir a pieza plegada</button>
    </div>
  );
}

// ---------- Rótulos de las anotaciones 3D ----------
type PmiLabel = { id: string; x: number; y: number; text: string; kind: string; fixed?: boolean };
const pmiBus: { set?: (l: PmiLabel[]) => void } = {};
function PmiLayer() {
  const [labels, setLabels] = useState<PmiLabel[]>([]);
  const scale = useStore((s) => (s.kind === 'part' ? s.doc.pmiScale ?? 12 : 12));
  useEffect(() => { pmiBus.set = setLabels; return () => { pmiBus.set = undefined; }; }, []);
  if (!labels.length) return null;
  return (<>{labels.map((l) => (
    <div key={l.id} className={`pmi-label pmi-${l.kind}`} style={{ left: l.x, top: l.y, fontSize: scale, transform: l.fixed ? 'none' : 'translate(-50%,-50%)' }}
      title={`${PMI_NAMES[l.kind as keyof typeof PMI_NAMES] ?? ''} · clic para editar`}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => { const a = (useStore.getState().doc.pmi ?? []).find((x) => x.id === l.id) as Pmi | undefined; if (a) useStore.getState().open({ kind: 'pmi', pmiKind: a.kind, editId: a.id }); }}>
      {l.text}
    </div>
  ))}</>);
}
