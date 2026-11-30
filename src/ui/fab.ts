// Fabricación desde el ensamblaje: anidado de desarrollos en chapas, spools de tubería (numeración, soldaduras,
// isométrico) y planos automáticos (taller por pieza y montaje con globos y lista de piezas).
import * as THREE from 'three';
import { useStore } from '../core/store';
import type { PartDoc } from '../core/doc';
import type { HvacSpec } from '../core/hvac';
import type { PipeSpec } from '../core/piping';
import { hvacFlatPieces, hvacThick, hvacSpecOf, type P2 } from '../core/hvacflat';
import { cad } from '../core/cadClient';
import { flattenPath, bboxOf } from '../core/svgpath';
import { writeDxf } from '../core/dxf';
import { partEPoints } from '../core/epoints';
import { epFrame } from './hvacroute';
import { drwActions } from './actions';

const S = () => useStore.getState();
type XPart = PartDoc & { hvacSpec?: HvacSpec; pipeSpec?: PipeSpec };
const partOf = (pid: string) => S().docData(pid) as XPart | null;
const live = () => S().asm.occurrences.filter((o) => !o.suppressed && !o.tag);

// ======================= ANIDADO =======================
export interface NestPiece { name: string; part: string; t: number; material: string; polys: P2[][]; w: number; h: number; area: number }
export interface NestPlaced { p: NestPiece; x: number; y: number; rot: boolean }
export interface NestSheet { W: number; H: number; t: number; material: string; items: NestPlaced[]; usage: number }
const polyArea = (pl: P2[]) => { let a = 0; for (let i = 0; i + 1 < pl.length; i++) a += pl[i][0] * pl[i + 1][1] - pl[i + 1][0] * pl[i][1]; return Math.abs(a) / 2; };
const norm = (polys: P2[][]) => { const [x0, y0, x1, y1] = bboxOf(polys); return { polys: polys.map((pl) => pl.map(([x, y]) => [x - x0, y - y0] as P2)), w: x1 - x0, h: y1 - y0 }; };
const netArea = (polys: P2[][]) => { const a = polys.map(polyArea).sort((x, y) => y - x); return a.length ? a[0] - a.slice(1).reduce((s, x) => s + x, 0) : 0; };

/** Desarrollos de todas las piezas de chapa del ensamblaje (una entrada por unidad a cortar) */
export async function collectFlats(): Promise<{ pieces: NestPiece[]; skipped: string[] }> {
  const count = new Map<string, number>();
  for (const o of live()) count.set(o.part, (count.get(o.part) ?? 0) + 1);
  const pieces: NestPiece[] = [], skipped: string[] = [];
  for (const [pid, n] of count) {
    const pd = partOf(pid); if (!pd || !('features' in pd)) continue;
    const name = pd.iProperties?.partNumber ?? pid, mat = pd.iProperties?.material ?? '';
    const push = (nm: string, polys: P2[][], t: number, q: number) => { const z = norm(polys); const area = netArea(z.polys); for (let i = 0; i < q * n; i++) pieces.push({ name: nm, part: pid, t, material: mat, ...z, area }); };
    const hs = hvacSpecOf(pd);
    if (hs) {
      const r = hvacFlatPieces(hs);
      if (r) { if (!r.pieces.length) skipped.push(`${name} (${r.notes[0] ?? 'no desarrollable'})`); for (const p of r.pieces) push(`${name} · ${p.name}`, p.polys, hvacThick(hs), p.qty); continue; }
    }
    if (pd.features.some((f) => String(f.type).startsWith('sm_')) || (pd as { sheet?: unknown }).sheet) {
      try { const fr = await cad.flat(pd); push(name, fr.paths.flatMap((d) => flattenPath(d)).map((pl) => pl.map(([x, y]) => [x, -y] as P2)), fr.t, 1); }
      catch (e) { skipped.push(`${name} (${(e as Error).message})`); }
    }
  }
  return { pieces, skipped };
}

/** Anidado por estanterías (piezas por rectángulo envolvente, giro de 90° permitido), agrupado por espesor y material */
export function nest(pieces: NestPiece[], W: number, H: number, gap = 10, margin = 10): { sheets: NestSheet[]; tooBig: string[] } {
  const sheets: NestSheet[] = [], tooBig: string[] = [];
  const groups = new Map<string, NestPiece[]>();
  for (const p of pieces) { const k = `${p.t}|${p.material}`; (groups.get(k) ?? groups.set(k, []).get(k)!).push(p); }
  const UW = W - 2 * margin, UH = H - 2 * margin;
  for (const list of groups.values()) {
    // orientación: el lado largo en horizontal si cabe; si no, girada
    const items = list.map((p) => {
      let rot = p.h > p.w; let w = rot ? p.h : p.w, h = rot ? p.w : p.h;
      if (w > UW && h <= UW && w <= UH) { rot = !rot; [w, h] = [h, w]; }
      return { p, rot, w, h };
    }).filter((it) => (it.w <= UW && it.h <= UH) || (tooBig.push(`${it.p.name} (${Math.round(it.p.w)}×${Math.round(it.p.h)})`), false));
    items.sort((a, b) => b.h - a.h || b.w - a.w);
    // primer ajuste por estanterías en todas las chapas del grupo (la pieza puede girarse para entrar en una estantería)
    const shelves: { sh: NestSheet; y: number; h: number; x: number }[] = [], used = new Map<NestSheet, number>();
    const put = (sh: NestSheet, it: typeof items[0], x: number, y: number, rot: boolean) => sh.items.push({ p: it.p, x: margin + x, y: margin + y, rot });
    for (const it of items) {
      let done = false;
      for (const sf of shelves) {
        for (const [w, h, r] of [[it.w, it.h, it.rot], [it.h, it.w, !it.rot]] as [number, number, boolean][]) {
          if (h <= sf.h && sf.x + w <= UW) { put(sf.sh, it, sf.x, sf.y, r); sf.x += w + gap; done = true; break; }
        }
        if (done) break;
      }
      if (done) continue;
      let sh = [...used.keys()].find((x) => used.get(x)! + it.h <= UH);
      if (!sh) { sh = { W, H, t: list[0].t, material: list[0].material, items: [], usage: 0 }; sheets.push(sh); used.set(sh, 0); }
      const y = used.get(sh)!; shelves.push({ sh, y, h: it.h, x: it.w + gap }); used.set(sh, y + it.h + gap);
      put(sh, it, 0, y, it.rot);
    }
  }
  for (const sh of sheets) sh.usage = sh.items.reduce((s, it) => s + it.p.area, 0) / (sh.W * sh.H);
  return { sheets, tooBig };
}

/** Polilíneas de una pieza colocada, en coordenadas de la chapa */
/** Punto interior más alejado del contorno (rejilla) y su distancia: centro para rótulos dentro de la pieza */
export function poleOf(polys: P2[][]): [number, number, number] {
  const pts = polys.flat(); if (!pts.length) return [0, 0, 0];
  const x0 = Math.min(...pts.map((q) => q[0])), x1 = Math.max(...pts.map((q) => q[0])), y0 = Math.min(...pts.map((q) => q[1])), y1 = Math.max(...pts.map((q) => q[1]));
  const inside = (x: number, y: number) => { let c = false; for (const pl of polys) for (let i = 0, j = pl.length - 1; i < pl.length; j = i++) { const [xi, yi] = pl[i], [xj, yj] = pl[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
  const dist = (x: number, y: number) => { let d = Infinity; for (const pl of polys) for (let i = 0, j = pl.length - 1; i < pl.length; j = i++) { const [ax, ay] = pl[j], [bx, by] = pl[i]; const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1; const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L2)); d = Math.min(d, Math.hypot(x - ax - t * dx, y - ay - t * dy)); } return d; };
  let best: [number, number, number] = [(x0 + x1) / 2, (y0 + y1) / 2, 0];
  const N = 24;
  for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const x = x0 + ((x1 - x0) * i) / N, y = y0 + ((y1 - y0) * j) / N; if (!inside(x, y)) continue; const d = dist(x, y); if (d > best[2]) best = [x, y, d]; }
  // afinado alrededor del mejor
  const sx = (x1 - x0) / N, sy = (y1 - y0) / N;
  for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const x = best[0] + (sx * i) / 4, y = best[1] + (sy * j) / 4; if (!inside(x, y)) continue; const d = dist(x, y); if (d > best[2]) best = [x, y, d]; }
  return best;
}

export function placedPolys(it: NestPlaced): P2[][] {
  const { p } = it;
  return p.polys.map((pl) => pl.map(([x, y]) => (it.rot ? [it.x + (p.h - y), it.y + x] : [it.x + x, it.y + y]) as P2));
}

export function nestDxf(sheets: NestSheet[]): string {
  const lines: { layer: string; pts: P2[] }[] = [], texts: { layer: string; x: number; y: number; h: number; text: string }[] = [];
  let ox = 0;
  sheets.forEach((sh, i) => {
    lines.push({ layer: 'HOJA', pts: [[ox, 0], [ox + sh.W, 0], [ox + sh.W, sh.H], [ox, sh.H], [ox, 0]] });
    texts.push({ layer: 'TEXTO', x: ox, y: sh.H + 20, h: 14, text: `Chapa ${i + 1} · ${sh.W}x${sh.H} · e ${sh.t} · ${sh.material} · ${(sh.usage * 100).toFixed(1)} %` });
    for (const it of sh.items) {
      const pp = placedPolys(it);
      for (const pl of pp) lines.push({ layer: 'CORTE', pts: pl.map(([x, y]) => [x + ox, y] as P2) });
      const w = it.rot ? it.p.h : it.p.w, h = it.rot ? it.p.w : it.p.h;
      texts.push({ layer: 'TEXTO', x: ox + it.x + w / 2 - Math.min(w * 0.4, it.p.name.length * 2.5), y: it.y + h / 2, h: Math.min(8, Math.max(3, h / 12)), text: it.p.name });
    }
    ox += sh.W + 200;
  });
  return writeDxf({ layers: [{ name: 'HOJA', color: 8 }, { name: 'CORTE', color: 7 }, { name: 'TEXTO', color: 3 }], lines, texts });
}

// ======================= SPOOLS =======================
export interface Weld { id: string; a: string; b: string; type: 'BW' | 'SW'; size: string; p: THREE.Vector3 }
export interface Spool { id: string; occs: string[]; welds: Weld[]; cut: { name: string; len?: number; qty: number }[]; segs: [THREE.Vector3, THREE.Vector3][]; marks: { p: THREE.Vector3; kind: 'weld' | 'flange' | 'open'; label?: string }[]; lens: { a: THREE.Vector3; b: THREE.Vector3; L: number }[]; material: string; size: string }

const lineMeet = (P1: THREE.Vector3, D1: THREE.Vector3, P2v: THREE.Vector3, D2: THREE.Vector3) => {
  const w = P1.clone().sub(P2v), a = D1.dot(D1), b = D1.dot(D2), c = D2.dot(D2), d = D1.dot(w), e = D2.dot(w), den = a * c - b * b;
  if (Math.abs(den) < 1e-6) return null;
  const s = (b * e - c * d) / den, t = (a * e - b * d) / den;
  return P1.clone().addScaledVector(D1, s).add(P2v.clone().addScaledVector(D2, t)).multiplyScalar(0.5);
};

/** Divide la tubería del ensamblaje en spools (cortes en caras de brida y en equipos/válvulas) y numera soldaduras */
export function buildSpools(): Spool[] {
  const s = S();
  const pipeOcc = new Map(live().filter((o) => partOf(o.part)?.pipeSpec).map((o) => [o.id, o]));
  const face = (occ: string, ep: string) => partOf(pipeOcc.get(occ)!.part)?.pipeSpec?.kind === 'flange' && ep === 'ep1';
  const adj = new Map<string, { to: string; my: string; other: string }[]>();
  for (const j of s.asm.joints) {
    if (!j.ep || j.suppressed || !pipeOcc.has(j.a.occ) || !pipeOcc.has(j.b.occ)) continue;
    if (face(j.a.occ, j.ep.a) || face(j.b.occ, j.ep.b)) continue; // unión embridada: frontera de spool
    (adj.get(j.a.occ) ?? adj.set(j.a.occ, []).get(j.a.occ)!).push({ to: j.b.occ, my: j.ep.a, other: j.ep.b });
    (adj.get(j.b.occ) ?? adj.set(j.b.occ, []).get(j.b.occ)!).push({ to: j.a.occ, my: j.ep.b, other: j.ep.a });
  }
  const seen = new Set<string>(), spools: Spool[] = []; let wn = 0;
  for (const start of pipeOcc.keys()) {
    if (seen.has(start)) continue;
    const comp: string[] = [], st = [start]; seen.add(start);
    while (st.length) { const c = st.pop()!; comp.push(c); for (const e of adj.get(c) ?? []) if (!seen.has(e.to)) { seen.add(e.to); st.push(e.to); } }
    const sp: Spool = { id: `S-${String(spools.length + 1).padStart(2, '0')}`, occs: comp, welds: [], cut: [], segs: [], marks: [], lens: [], material: '', size: '' };
    const wdone = new Set<string>();
    for (const occ of comp) {
      const o = pipeOcc.get(occ)!, pd = partOf(o.part)!, ps = pd.pipeSpec!;
      sp.material ||= ps.material; sp.size ||= ps.norm === 'ASME' ? `${ps.size}"` : `DN${ps.size}`;
      const eps = partEPoints(pd).filter((e) => e.kind !== 'composite' && !e.inactive && !e.isDefault);
      const F = eps.map((e) => epFrame(occ, e.id)).filter(Boolean) as NonNullable<ReturnType<typeof epFrame>>[];
      // línea central de la pieza
      if (F.length === 2) {
        const m = Math.abs(F[0].D.dot(F[1].D)) > 0.999 ? null : lineMeet(F[0].P, F[0].D, F[1].P, F[1].D);
        if (m) { sp.segs.push([F[0].P, m], [m, F[1].P]); } else sp.segs.push([F[0].P, F[1].P]);
        if (ps.kind === 'pipe') sp.lens.push({ a: F[0].P, b: F[1].P, L: ps.length ?? F[0].P.distanceTo(F[1].P) });
      } else if (F.length > 2) {
        const c = lineMeet(F[0].P, F[0].D, F[1].P, F[1].D) ?? F[0].P.clone().add(F[1].P).multiplyScalar(0.5);
        for (const f of F) sp.segs.push([c, f.P]);
      }
      // extremos: soldadura (dentro del spool), brida (cara) o extremo libre/de unión a otro spool
      for (const f of F) {
        const link = adj.get(occ)?.find((e) => e.my === f.e.id);
        if (link) {
          const key = [occ, link.to].sort().join('|') + f.P.toArray().map((x) => Math.round(x)).join(',');
          if (wdone.has(key)) continue; wdone.add(key);
          const w: Weld = { id: `W-${String(++wn).padStart(3, '0')}`, a: o.name, b: pipeOcc.get(link.to)!.name, type: ps.sw || ps.flType === 'SW' ? 'SW' : 'BW', size: sp.size, p: f.P };
          sp.welds.push(w); sp.marks.push({ p: f.P, kind: 'weld', label: w.id });
        } else if (ps.kind === 'flange' && f.e.id === 'ep1') sp.marks.push({ p: f.P, kind: 'flange' });
        else sp.marks.push({ p: f.P, kind: 'open' });
      }
      const nm = pd.iProperties?.description || pd.iProperties?.partNumber || o.name;
      const ex = sp.cut.find((c) => c.name === nm && c.len === (ps.kind === 'pipe' ? ps.length : undefined));
      if (ex) ex.qty++; else sp.cut.push({ name: nm, len: ps.kind === 'pipe' ? ps.length ?? 0 : undefined, qty: 1 });
    }
    spools.push(sp);
  }
  return spools;
}

/** Isométrico del spool en SVG (Z arriba, ejes a 30°) con cotas de tubos y marcas de soldadura */
export function spoolSvg(sp: Spool, W = 520, H = 380): string {
  const c30 = Math.cos(Math.PI / 6), s30 = 0.5;
  const pr = (v: THREE.Vector3): P2 => [(v.x - v.y) * c30, -((v.x + v.y) * s30 + v.z)];
  const all = [...sp.segs.flat(), ...sp.marks.map((m) => m.p)].map(pr);
  if (!all.length) return '';
  const [x0, y0, x1, y1] = bboxOf([all]); const pad = 50, k = Math.min((W - 2 * pad) / Math.max(1, x1 - x0), (H - 2 * pad - 30) / Math.max(1, y1 - y0));
  const T = (v: THREE.Vector3) => { const [x, y] = pr(v); return [pad + (x - x0) * k, pad + 20 + (y - y0) * k] as P2; };
  const L = (a: P2, b: P2, st: string) => `<line x1="${a[0].toFixed(1)}" y1="${a[1].toFixed(1)}" x2="${b[0].toFixed(1)}" y2="${b[1].toFixed(1)}" ${st}/>`;
  const out: string[] = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="Arial" font-size="10"><rect width="${W}" height="${H}" fill="#fff"/>`,
    `<text x="10" y="18" font-size="13" font-weight="bold">${sp.id} · ${sp.size} · ${sp.material}</text><text x="${W - 10}" y="18" text-anchor="end">${sp.welds.length} soldadura(s)</text>`];
  for (const [a, b] of sp.segs) out.push(L(T(a), T(b), 'stroke="#111" stroke-width="2.4" stroke-linecap="round"'));
  for (const l of sp.lens) {
    const a = T(l.a), b = T(l.b), dx = b[0] - a[0], dy = b[1] - a[1], n = Math.hypot(dx, dy) || 1, ox = (-dy / n) * 12, oy = (dx / n) * 12;
    const A: P2 = [a[0] + ox, a[1] + oy], B: P2 = [b[0] + ox, b[1] + oy], ang = (Math.atan2(dy, dx) * 180) / Math.PI, rot = ang > 90 || ang < -90 ? ang + 180 : ang;
    out.push(L(A, B, 'stroke="#1e6fd9" stroke-width="0.7"'), `<text x="${((A[0] + B[0]) / 2 + ox * 0.4).toFixed(1)}" y="${((A[1] + B[1]) / 2 + oy * 0.4).toFixed(1)}" fill="#1e6fd9" text-anchor="middle" transform="rotate(${rot.toFixed(1)} ${((A[0] + B[0]) / 2 + ox * 0.4).toFixed(1)} ${((A[1] + B[1]) / 2 + oy * 0.4).toFixed(1)})">${Math.round(l.L)}</text>`);
  }
  for (const m of sp.marks) {
    const [x, y] = T(m.p);
    if (m.kind === 'weld') out.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.5" fill="#d33"/><text x="${(x + 6).toFixed(1)}" y="${(y - 6).toFixed(1)}" fill="#d33">${m.label}</text>`);
    else if (m.kind === 'flange') out.push(`<rect x="${(x - 2).toFixed(1)}" y="${(y - 8).toFixed(1)}" width="4" height="16" fill="#111"/>`);
    else out.push(`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3" fill="#fff" stroke="#111"/>`);
  }
  out.push(`<g transform="translate(30 ${H - 30})" stroke="#888" font-size="9" fill="#888"><line x1="0" y1="0" x2="${(18 * c30).toFixed(1)}" y2="9"/><text x="18" y="16">X</text><line x1="0" y1="0" x2="${(-18 * c30).toFixed(1)}" y2="9"/><text x="-22" y="16">Y</text><line x1="0" y1="0" x2="0" y2="-18"/><text x="3" y="-18">Z</text></g></svg>`);
  return out.join('');
}

export function spoolsCsv(sps: Spool[]): string {
  const f = (x: number) => String(Math.round(x));
  const L = ['Spool;Elemento;Longitud corte mm;Cantidad', ...sps.flatMap((s) => s.cut.map((c) => [s.id, c.name, c.len != null ? f(c.len) : '', c.qty].join(';'))), '', 'Soldadura;Spool;Tipo;Tamaño;Entre;Y;X;Y;Z',
    ...sps.flatMap((s) => s.welds.map((w) => [w.id, s.id, w.type, w.size, w.a, w.b, f(w.p.x), f(w.p.y), f(w.p.z)].join(';')))];
  return '﻿' + L.join('\r\n');
}

// ======================= PLANOS AUTOMÁTICOS =======================
const sel = (id: string) => useStore.setState({ selItem: id });
const lastView = () => S().drw.views[S().drw.views.length - 1]?.id;

/** Plano de montaje: vista frontal, superior e isométrica del ensamblaje activo, globos y lista de piezas */
export async function assemblyDrawing() {
  const s = S(); const asmId = s.active, nm = s.fileName.replace(/\.[^.]+$/, '');
  if (s.kind !== 'assembly') return s.notify('Abre el ensamblaje', 'error');
  s.newDocument('drawing');
  await drwActions.placeBase(asmId, 'front', 1, false); const base = lastView();
  await drwActions.project('down'); sel(base);
  await drwActions.project('iso'); const iso = lastView();
  sel(iso); await drwActions.autoBalloons();
  S().commitDrw((d) => { d.title.title ||= `Montaje ${nm}`; });
  S().notify(`Plano de montaje de ${nm}: vistas, globos y lista de piezas`);
}

/** Planos de taller: uno por pieza distinta (alzado, planta, perfil, isométrica y desarrollo si es de chapa) */
export async function partDrawings(max = 25) {
  const s = S(); if (s.kind !== 'assembly') return s.notify('Abre el ensamblaje', 'error');
  const parts = [...new Set(live().map((o) => o.part))].filter((p) => { const d = partOf(p); return d && 'features' in d; });
  const todo = parts.slice(0, max); let n = 0;
  for (const pid of todo) {
    S().newDocument('drawing');
    await drwActions.placeBase(pid, 'front', 1, false); const base = lastView();
    await drwActions.project('right'); sel(base);
    await drwActions.project('down'); sel(base);
    await drwActions.project('iso');
    const pd = partOf(pid)!;
    if (pd.features.some((f) => String(f.type).startsWith('sm_'))) { drwActions.addSheet(); await drwActions.placeFlat(pid); }
    n++;
  }
  S().notify(`${n} plano(s) de taller creados${parts.length > max ? ` (de ${parts.length}; máximo ${max} por orden)` : ''}`);
}

/** Plano de fabricación automático del ensamblaje activo:
 *  hoja 1: isométrica a la izquierda con globos de todas las piezas, lista de piezas, peso total y centro de gravedad;
 *  hoja 2 (libre, 1:1, sin formato): desarrollo de cada pieza de chapa con nombre, cantidad y espesor en su centro,
 *  colocadas de izquierda a derecha sin interferencias. Al final se pide guardar el dibujo. */
export async function fabDrawing() {
  const s = S(); if (s.kind !== 'assembly') return s.notify('Abre el ensamblaje', 'error');
  const asmId = s.active, nm = s.fileName.replace(/\.[^.]+$/, '');
  const occs = live(); const { cogOf } = await import('./fab2');
  const all = S().asm.occurrences.filter((o) => !o.suppressed).map((o) => o.id); const g = cogOf(all);
  const count = new Map<string, number>(); for (const o of occs) count.set(o.part, (count.get(o.part) ?? 0) + 1);
  // marca de cada pieza = número de la lista de piezas y de los globos de la hoja 1 (orden de aparición)
  const mark = new Map<string, number>(); for (const o of S().asm.occurrences) if (!o.suppressed && !mark.has(o.part)) mark.set(o.part, mark.size + 1);
  const nestIn = await collectFlats(); // antes de cambiar al dibujo (lee el ensamblaje activo)
  const { getProjection } = await import('./DrawingView');
  const { sheetWH } = await import('../core/drawing');
  S().newDocument('drawing');
  // ---- Hoja 1: isométrica, globos, lista de piezas, peso y CdG ----
  await drwActions.placeBase(asmId, 'iso', 1, false); const iso = lastView();
  const [W, H] = sheetWH(S().drw);
  const pr = getProjection(S(), S().drw.views.find((v) => v.id === iso)!); const pd = pr ? await pr : null;
  S().commitDrw((d) => {
    const v = d.views.find((x) => x.id === iso)!; v.showCog = true;
    if (pd) { const bw = (pd.bbox[2] - pd.bbox[0]) * v.scale, bh = (pd.bbox[3] - pd.bbox[1]) * v.scale; v.x = 10 + 40 + bw / 2; v.y = Math.max(20 + bh / 2, H - 20 - bh / 2 - 10); }
    else { v.x = W * 0.3; v.y = H * 0.55; }
    d.title.title ||= `Fabricación ${nm}`;
  });
  sel(iso); await drwActions.autoBalloons();
  // peso y CdG al lado del cajetín (a su izquierda, abajo); van ligados a la isométrica (se borran con ella)
  const { sheetParts } = await import('../core/sheet');
  const tb = sheetParts(S().drw).find((q) => q.kind === 'tb');
  const nx = tb ? tb.x - 4 : W - 15, ny = tb ? tb.y + 9 : 20;
  S().commitDrw((d) => {
    d.notes.push({ id: `n${Date.now().toString(36)}a`, x: nx, y: ny, size: 3.5, anchor: 'end', view: iso, fixed: true, text: `PESO TOTAL DEL CONJUNTO: ${g.kg.toFixed(1).replace('.', ',')} kg\nCENTRO DE GRAVEDAD (X, Y, Z): ${g.cog.map((c) => Math.round(c)).join(', ')} mm` });
  });
  // ---- Hoja 2: desarrollos a 1:1 en hoja libre ----
  drwActions.addSheet();
  S().commitDrw((d) => { d.free = [1000, 1000]; const pg = d.pages?.[d.page ?? 0]; if (pg) pg.name = 'Desarrollos 1:1'; });
  type Item = { pid: string; piece?: number; title: string; qty: number; t: number; spec?: HvacSpec };
  const items: Item[] = [], noFlat: string[] = [];
  for (const [pid, n] of count) {
    const pd2 = partOf(pid); if (!pd2 || !('features' in pd2)) continue;
    const pn = pd2.iProperties?.partNumber ?? pid;
    const hs = hvacSpecOf(pd2);
    if (hs) {
      const r = hvacFlatPieces(hs);
      if (r) { if (!r.pieces.length) noFlat.push(`${pn}: ${r.notes[0] ?? 'no desarrollable'}`); const t = hvacThick(hs); r.pieces.forEach((p, i) => items.push({ pid, piece: i, title: `${pn} · ${p.name}`, qty: p.qty * n, t, spec: pd2.hvacSpec ? undefined : hs })); continue; }
    }
    if (pd2.features.some((f) => String(f.type).startsWith('sm_')) || (pd2 as { sheet?: unknown }).sheet) items.push({ pid, title: pn, qty: n, t: NaN });
    else if (!/junta|gasket|aislamiento|soporte|varilla/i.test(pn)) noFlat.push(`${pn}: no es una pieza de chapa`);
  }
  if (!items.length) S().notify('El ensamblaje no tiene piezas de chapa desarrollables: la hoja de desarrollos queda vacía', 'error');
  const placed: { id: string; it: Item; w: number; h: number; t: number }[] = [];
  for (const it of items) {
    const id = `v${Date.now().toString(36)}${placed.length}`;
    S().commitDrw((d) => { d.views.push({ id, name: 'Desarrollo', source: it.pid, dir: 'top', scale: 1, x: 0, y: 0, hidden: false, kind: 'flat', ...(it.piece != null ? { piece: it.piece } : {}) } as typeof d.views[number]); });
    try {
      const p = getProjection(S(), S().drw.views.find((x) => x.id === id)!); const q = p ? await p : null;
      if (!q) throw new Error('sin desarrollo');
      placed.push({ id, it, w: q.bbox[2] - q.bbox[0], h: q.bbox[3] - q.bbox[1], t: Number.isFinite(it.t) ? it.t : (q.flat?.t ?? NaN) });
    } catch (e) { S().commitDrw((d) => { d.views = d.views.filter((x) => x.id !== id); }); S().notify(`${it.title}: ${(e as Error).message}`, 'error'); }
  }
  const maxH = Math.max(200, ...placed.map((p) => p.h)), M = 60, gapOf = (w: number) => Math.max(80, 0.08 * w);
  // tamaño de rótulo de cada pieza (cabe en su ancho) y alto del bloque de rótulos bajo las piezas
  const thOf = (p: typeof placed[number]) => Math.max(8, Math.min(30, Math.max(p.w, p.h) / 15, (0.95 * Math.max(p.w, 300)) / (Math.max(10, p.it.title.length) * 0.55)));
  const below = Math.max(...placed.map((p) => { const th = thOf(p); return th * 1.4 * 2 + th * 1.6 * 3 + th; }), 100);
  let x = M; const yc = M + below + maxH / 2;
  S().commitDrw((d) => {
    for (const p of placed) {
      const tw = Math.max(p.w, Math.max(p.it.title.length, 16) * 0.6 * thOf(p)); const v = d.views.find((q) => q.id === p.id)!; v.x = x + tw / 2; v.y = yc;
      // debajo de la pieza: globo con su marca (la de la hoja 1), sin flecha, y bajo él un texto multilínea
      // (nombre, cantidad y espesor), ambos ligados a la vista del desarrollo
      const th = thOf(p), k = th / 3.5, R = 4.5 * k, ybot = yc - p.h / 2;
      const bc: [number, number] = [v.x, ybot - th * 0.8 - R];
      d.anns = [...(d.anns ?? []), { id: `a${Date.now().toString(36)}${p.id}`, kind: 'balloon', pts: [bc, bc], text: String(mark.get(p.it.pid) ?? '?'), view: p.id, size: k, noLeader: true }];
      const txt = [p.it.title, `CANTIDAD: ${p.it.qty}`, `ESPESOR: ${Number.isFinite(p.t) ? String(Math.round(p.t * 100) / 100).replace('.', ',') : '—'} mm`].join('\n');
      d.notes.push({ id: `n${Date.now().toString(36)}${p.id}`, x: v.x, y: bc[1] - R - th * 1.4, size: th, anchor: 'middle', text: txt, view: p.id });
      x += tw + gapOf(tw);
    }
    d.free = [Math.max(400, x - gapOf(0) + M), maxH + below + 2 * M];
    if (noFlat.length) {
      const th = 14;
      d.notes.push({ id: `n${Date.now().toString(36)}nf`, x: M, y: d.free[1] + th * 1.4 * (noFlat.length + 1), size: th, text: ['SIN DESARROLLO:', ...noFlat].join('\n') });
      d.free = [d.free[0], d.free[1] + th * 1.4 * (noFlat.length + 2) + M];
    }
  });
  if (noFlat.length) S().notify(`Sin desarrollo: ${noFlat.join(' · ')}`, 'error');
  // ---- Hoja 3: nesting 1:1 de todas las chapas ----
  const [NW, NH] = [2500, 1250];
  const nres = nest(nestIn.pieces, NW, NH, 10);
  nres.sheets.sort((a, b) => a.t - b.t || a.material.localeCompare(b.material));
  const qtyOf = new Map<string, number>(); for (const pc of nestIn.pieces) qtyOf.set(pc.name, (qtyOf.get(pc.name) ?? 0) + 1);
  if (nres.sheets.length) {
    drwActions.addSheet();
    S().commitDrw((d) => {
      const pg = d.pages?.[d.page ?? 0]; if (pg) pg.name = 'Nesting 1:1';
      const G = 300, M2 = 80, TH = 40; let ox = M2; const anns: typeof d.anns = [];
      nres.sheets.forEach((sh, i) => {
        const oy = M2;
        anns!.push({ id: `nz${i}`, kind: 'poly', thin: true, pts: [[ox, oy], [ox + sh.W, oy], [ox + sh.W, oy + sh.H], [ox, oy + sh.H], [ox, oy]] });
        for (const [j, it] of sh.items.entries()) {
          const pp = placedPolys(it);
          pp.forEach((pl, k) => anns!.push({ id: `nz${i}_${j}_${k}`, kind: 'poly', pts: pl.map(([x, y]) => [ox + x, oy + y]) }));
          // en el punto más interior de la pieza (en tapas de codo el centro del rectángulo cae fuera de la chapa):
          // globo con la marca de la hoja 1 y debajo item, cantidad y espesor, a un tamaño que quepa en la pieza
          const [cx, cy, rIn] = poleOf(pp);
          const txt = [it.p.name, `CANTIDAD: ${qtyOf.get(it.p.name) ?? 1}`, `ESPESOR: ${String(Math.round(it.p.t * 100) / 100).replace('.', ',')} mm`];
          const maxLen = Math.max(...txt.map((l) => l.length));
          // bloque: globo (2R = 9k) + 3 renglones de th·1.4, con th = 3.5k
          const kW = (1.8 * rIn) / (maxLen * 0.55 * 3.5), kH = (1.8 * rIn) / (9 + 3 * 1.4 * 3.5 + 2), kk = Math.max(1.2, Math.min(20, kW, kH));
          const th = 3.5 * kk, R = 4.5 * kk, blockH = 2 * R + 3 * th * 1.4 + th * 0.4, top = cy + blockH / 2;
          const bc: [number, number] = [ox + cx, oy + top - R];
          anns!.push({ id: `nb${i}_${j}`, kind: 'balloon', noLeader: true, size: kk, text: String(mark.get(it.p.part) ?? '?'), pts: [bc, bc] });
          d.notes.push({ id: `nt${i}_${j}`, x: bc[0], y: bc[1] - R - th * 1.2, size: th, anchor: 'middle', text: txt.join('\n') });
        }
        const kgB = sh.W * sh.H * sh.t * 7.85e-6, kgN = sh.usage * kgB;
        d.notes.push({ id: `nn${i}`, x: ox, y: oy + sh.H + TH * 0.6 + TH * 1.6 * 2, size: TH, text: `CHAPA ${i + 1} de ${nres.sheets.length} · ${sh.W} × ${sh.H} · ESPESOR ${String(sh.t).replace('.', ',')} mm\n${sh.material || 'Material sin definir'} · ${sh.items.length} pieza(s)\nAPROVECHAMIENTO ${(sh.usage * 100).toFixed(1).replace('.', ',')} % · ${kgB.toFixed(1).replace('.', ',')} kg bruto / ${kgN.toFixed(1).replace('.', ',')} kg neto` });
        ox += sh.W + G;
      });
      d.anns = [...(d.anns ?? []), ...anns!];
      d.free = [ox - G + M2, NH + 2 * M2 + TH * 6];
    });
  }
  if (nres.tooBig.length) S().notify(`Nesting: no caben en chapa de ${NW}×${NH}: ${nres.tooBig.join(', ')}`, 'error');
  drwActions.gotoSheet(0);
  S().notify(`Plano de fabricación de ${nm}: isométrica con globos, peso ${g.kg.toFixed(1)} kg y CdG; ${placed.length} desarrollo(s) a 1:1 en la hoja 2; nesting en ${nres.sheets.length} chapa(s) de ${NW}×${NH} en la hoja 3`);
  // guardar en la carpeta del proyecto
  const { saveDoc } = await import('../core/files');
  await saveDoc(true);
}
