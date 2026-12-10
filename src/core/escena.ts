// Importación de componentes de la app HVAC (módulo 6): su «escena» (placas, tubos, cilindros, revoluciones,
// troncos, solevaciones, codos…) se reconstruye como operaciones de pieza (bocetos + extrusión / revolución / solevación).
// Eje del conducto = Z; medidas en mm. Las piezas de contexto (conducto de muestra, estructura) no se importan.
import { newDoc, type PartDoc, type SkEntity, type PlaneRef, type V3 } from './doc';
import { B, XY, custom, circ, poly, rect, f1, resetIds, makeHvacPart, type HvacSpec } from './hvac';

type Forma = { t: 'rect'; w: number; h: number; r?: number } | { t: 'circ'; d: number } | { t: 'oval'; w: number; h: number };
type SecT = { t: 'circ'; d: number; cy: number } | { t: 'rect'; h: number; w: number; cy: number };
type Pieza = { k: string; nombre: string; color?: string } & Record<string, unknown>;
export interface Escena { piezas: Pieza[]; nota?: string }

const CONTEXTO = /^(Conducto( \(|$| WT| fabricado| de muestra)|Estructura|Mamparo|Cubierta)/i;
const DUCTO = '#8fb4d9';
/** ¿Pieza de contexto (no forma parte del componente)? */
const esContexto = (p: Pieza) => (CONTEXTO.test(p.nombre) && (p.color === DUCTO || /^(Estructura|Mamparo|Cubierta)/i.test(p.nombre)));

/** Rectángulo con esquinas redondeadas como polígono (6 tramos por esquina) */
function rrect(w: number, h: number, r: number, cx = 0, cy = 0): SkEntity {
  r = Math.min(r, w / 2 - 0.01, h / 2 - 0.01);
  if (!(r > 0.05)) return rect(w, h, cx, cy);
  const pts: [number, number][] = []; const c: [number, number, number][] = [[w / 2 - r, h / 2 - r, 0], [-w / 2 + r, h / 2 - r, 90], [-w / 2 + r, -h / 2 + r, 180], [w / 2 - r, -h / 2 + r, 270]];
  for (const [x, y, a0] of c) for (let i = 0; i <= 6; i++) { const a = ((a0 + (90 * i) / 6) * Math.PI) / 180; pts.push([cx + x + r * Math.cos(a), cy + y + r * Math.sin(a)]); }
  return poly(pts);
}
function ovalE(w: number, h: number, cx = 0, cy = 0): SkEntity {
  if (Math.abs(w - h) < 0.01) return circ(w, cx, cy);
  if (w > h) { const a = (w - h) / 2; return { id: `o${Math.random().toString(36).slice(2, 7)}`, type: 'slot', x1: f1(cx - a), y1: f1(cy), x2: f1(cx + a), y2: f1(cy), w: f1(h) }; }
  const a = (h - w) / 2; return { id: `o${Math.random().toString(36).slice(2, 7)}`, type: 'slot', x1: f1(cx), y1: f1(cy - a), x2: f1(cx), y2: f1(cy + a), w: f1(w) };
}
const formaE = (f: Forma, g = 0, cx = 0, cy = 0): SkEntity =>
  f.t === 'circ' ? circ(f.d + g, cx, cy) : f.t === 'oval' ? ovalE(f.w + g, f.h + g, cx, cy) : rrect(f.w + g, f.h + g, Math.max(0, (f.r ?? 0) + g / 2), cx, cy);
const secE = (s: SecT, g = 0): SkEntity => (s.t === 'circ' ? circ(s.d + g, 0, s.cy) : rect(s.w + g, s.h + g, 0, s.cy));
/** Plano normal a X (sección en el plano YZ): u = Z, v = −Y → la sección se dibuja con cy cambiado de signo */
const planoX = (x: number, label: string): PlaneRef => custom([x, 0, 0], [1, 0, 0], [0, 0, 1], label);
const secX = (s: SecT, g = 0): SkEntity => (s.t === 'circ' ? circ(s.d + g, 0, -s.cy) : rect(s.w + g, s.h + g, 0, -s.cy));

export interface EscenaImport { doc: PartDoc; omitidas: string[]; contexto: string[] }

/** Construye la pieza INV3D a partir de la escena del módulo 6 */
export function escenaToPart(esc: Escena, titulo: string, copic?: string): EscenaImport {
  resetIds();
  const b = new B(); const omit: string[] = [], ctx: string[] = [];
  const piezas = esc.piezas.filter((p) => { if (esContexto(p)) { ctx.push(p.nombre); return false; } return true; });
  // un codo por gajos solo: generador nativo (codo circular por gajos)
  if (piezas.length === 1 && piezas[0].k === 'gajos') {
    const g = piezas[0] as unknown as { D: number; R: number; Z: number; n: number };
    const d = makeHvacPart({ kind: 'elbow', std: 'EN', shape: 'round', W: g.D, H: g.D, D: g.D, L: 0, angle: g.Z, elbowType: 'segmented', rw: g.R / g.D, gores: g.n, ends: 'none', material: 'Acero galvanizado DX51D+Z275' } as HvacSpec);
    return { doc: props(d, titulo, copic), omitidas: [], contexto: ctx };
  }
  let n = 0;
  for (const p of piezas) {
    const nm = `${p.nombre}`; n++;
    try {
      switch (p.k) {
        case 'placa': {
          const q = p as unknown as { forma: Forma; hueco?: Forma; agujeros?: { x: number; y: number; d: number }[]; t: number; z: number };
          const ents = [formaE(q.forma), ...(q.hueco ? [formaE(q.hueco)] : []), ...(q.agujeros ?? []).map((a) => circ(a.d, a.x, a.y))];
          b.ext(nm, XY(q.z - q.t / 2), ents, q.t); break;
        }
        case 'tubo': {
          const q = p as unknown as { forma: Forma; pared: number; largo: number; z: number };
          b.ext(nm, XY(q.z - q.largo / 2), [formaE(q.forma), formaE(q.forma, -2 * q.pared)], q.largo); break;
        }
        case 'espiral': {
          const q = p as unknown as { d: number; pared: number; largo: number; z: number };
          b.ext(nm, XY(q.z - q.largo / 2), [circ(q.d), circ(q.d - 2 * q.pared)], q.largo); break;
        }
        case 'cil': {
          const q = p as unknown as { d: number; largo: number; eje: 'x' | 'y' | 'z'; c: V3; di?: number };
          const ax: V3 = q.eje === 'x' ? [1, 0, 0] : q.eje === 'y' ? [0, 1, 0] : [0, 0, 1];
          const xd: V3 = q.eje === 'z' ? [1, 0, 0] : [0, 0, 1];
          const o: V3 = [q.c[0] - ax[0] * q.largo / 2, q.c[1] - ax[1] * q.largo / 2, q.c[2] - ax[2] * q.largo / 2];
          b.ext(nm, custom(o, ax, xd, nm), [circ(q.d), ...(q.di ? [circ(q.di)] : [])], q.largo); break;
        }
        case 'barra': {
          // pletina ancho (a lo largo de Z) × espesor, de a a b: se extruye su sección a lo largo del eje de la barra
          const q = p as unknown as { a: V3; b: V3; ancho: number; esp: number };
          const dx = q.b[0] - q.a[0], dy = q.b[1] - q.a[1], dz = q.b[2] - q.a[2], len = Math.hypot(dx, dy, dz);
          if (!(len > 0.01)) break;
          const ax: V3 = [dx / len, dy / len, dz / len]; const xd: V3 = Math.abs(ax[2]) > 0.99 ? [1, 0, 0] : [0, 0, 1];
          b.ext(nm, custom(q.a, ax, xd, nm), [rect(q.ancho, q.esp)], len); break;
        }
        case 'cordon': {
          const q = p as unknown as { d: number; z: number; ancho: number };
          const r = q.d / 2, h = 0.15 * r;
          b.ext(nm, XY(q.z - q.ancho / 2), [circ(2 * (r + h)), circ(2 * r - 1)], q.ancho); break;
        }
        case 'revol': {
          // perfil (r, z) abierto → chapa de 1,5 mm (perfil y su paralelo hacia fuera), girado 360° sobre Z
          const q = p as unknown as { perfil: [number, number][] }; const t = 1.5;
          const pts = q.perfil.map(([r, z]) => [Math.max(0, r), z] as [number, number]);
          const closed = Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 0.01;
          const outline = closed ? pts : [...pts, ...pts.slice().reverse().map(([r, z]) => [r + t, z] as [number, number])];
          const ax: SkEntity = { id: `ax${n}`, type: 'line', a: ['0', '0'], b: ['0', '10'], construction: true } as SkEntity;
          b.rev(nm, custom([0, 0, 0], [0, -1, 0], [1, 0, 0], nm), [poly(outline), ax], `ax${n}`, 360); break;
        }
        case 'tronco': {
          const q = p as unknown as { s1: SecT; s2: SecT; z1: number; z2: number };
          const a = b.sketch(`${nm} (sección 1)`, XY(q.z1), [secE(q.s1)]), c = b.sketch(`${nm} (sección 2)`, XY(q.z2), [secE(q.s2)]);
          b.f.push({ id: `lf${n}`, name: nm, type: 'loft', sections: [a, c], ruled: true, op: 'join' });
          const ai = b.sketch(`${nm} (interior 1)`, XY(q.z1), [secE(q.s1, -2)]), ci = b.sketch(`${nm} (interior 2)`, XY(q.z2), [secE(q.s2, -2)]);
          b.f.push({ id: `li${n}`, name: `${nm} (hueco)`, type: 'loft', sections: [ai, ci], ruled: true, op: 'cut' }); break;
        }
        case 'secciones': {
          const q = p as unknown as { secs: { s: SecT; z: number }[]; eje?: 'x' };
          const pl = (z: number, k: number) => (q.eje === 'x' ? planoX(z, `${nm} ${k}`) : XY(z));
          const se = (s: SecT, g: number) => (q.eje === 'x' ? secX(s, g) : secE(s, g));
          const outer = q.secs.map((x, k) => b.sketch(`${nm} (sección ${k + 1})`, pl(x.z, k), [se(x.s, 0)]));
          b.f.push({ id: `lf${n}`, name: nm, type: 'loft', sections: outer, ruled: true, op: 'join' });
          const inner = q.secs.map((x, k) => b.sketch(`${nm} (interior ${k + 1})`, pl(x.z, k), [se(x.s, -2)]));
          b.f.push({ id: `li${n}`, name: `${nm} (hueco)`, type: 'loft', sections: inner, ruled: true, op: 'cut' }); break;
        }
        case 'loft': {
          const q = p as unknown as { s1: SecT; s2: SecT; L: number; stub: number; stub2?: number; cordones?: boolean };
          const st2 = q.stub2 ?? q.stub;
          const xs: [number, SecT][] = [[-q.stub, q.s1], [0, q.s1], [q.L, q.s2], [q.L + st2, q.s2]];
          const outer = xs.map(([x, s], k) => b.sketch(`${nm} (sección ${k + 1})`, planoX(x, `${nm} ${k}`), [secX(s, 0)]));
          b.f.push({ id: `lf${n}`, name: nm, type: 'loft', sections: outer, ruled: true, op: 'join' });
          const inner = xs.map(([x, s], k) => b.sketch(`${nm} (interior ${k + 1})`, planoX(x, `${nm} i${k}`), [secX(s, -2)]));
          b.f.push({ id: `li${n}`, name: `${nm} (hueco)`, type: 'loft', sections: inner, ruled: true, op: 'cut' });
          if (q.cordones && q.s1.t === 'circ' && q.s2.t === 'circ') {
            for (const [x, s] of [[-10, q.s1], [q.L, q.s2]] as [number, SecT & { t: 'circ' }][]) b.ext(`${nm} (cordón)`, planoX(x, `${nm} cordón`), [circ(s.d * 1.15, 0, -s.cy), circ(s.d - 1, 0, -s.cy)], 10);
          }
          break;
        }
        case 'codoRect': {
          const q = p as unknown as { W: number; H: number; R: number; X: number; pared: number };
          const ax = { id: `ax${n}`, type: 'line' as const, a: [f1(q.R), '-10'] as [string, string], b: [f1(q.R), '10'] as [string, string], construction: true };
          b.rev(nm, XY(), [rect(q.W, q.H), rect(q.W - 2 * q.pared, q.H - 2 * q.pared), ax as SkEntity], `ax${n}`, q.X); break;
        }
        default: omit.push(`${nm} (${p.k})`);
      }
    } catch (e) { omit.push(`${nm}: ${(e as Error).message}`); }
  }
  if (!b.f.some((f) => f.type === 'extrude' || f.type === 'revolve' || f.type === 'loft')) throw new Error(`La ficha no tiene geometría que INV3D pueda reconstruir${omit.length ? ` (${omit.join(', ')})` : ''}`);
  const d = newDoc(); d.features = b.f;
  return { doc: props(d, titulo, copic), omitidas: omit, contexto: ctx };
}

function props(d: PartDoc, titulo: string, copic?: string): PartDoc {
  const pn = titulo.replace(/\s*\(.*?\)\s*/g, ' ').replace(/[^0-9A-Za-zÁÉÍÓÚÜÑáéíóúüñ.+×\-Ø ]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) || 'Componente HVAC';
  d.iProperties = { ...d.iProperties, partNumber: pn, description: titulo, designer: 'App HVAC · módulo 6', material: d.iProperties.material === 'Acero S275JR' ? 'Acero galvanizado DX51D+Z275' : d.iProperties.material, ...(copic ? { stockNumber: copic } : {}) } as PartDoc['iProperties'];
  return d;
}
