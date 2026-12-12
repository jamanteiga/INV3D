// Catálogo paramétrico de Mecánica: válvulas, accesorios de línea, soportes, instrumentación,
// tubería de otros materiales y protección contra incendios. Eje de la tubería: Z.
import type { PartDoc, V3 } from './doc';
import { XY, rect, circ, poly, resetIds } from './hvac';
import { G, ep, xdoc, num, str, rpoly, type XItem, type XV, type XField, type XOpt } from './catx';
import { flangeDims, od as pipeOdOf, type PipeSpec } from './piping';
import { NPS_LIST, NPS_DN, DN_NPS, EN_DN, EN_PN, B165_CLASSES } from './pipedata';
import type { EPoint } from './epoints';

// ---------- tamaños y bridas ----------
const ASME_SIZES = NPS_LIST.slice(NPS_LIST.indexOf('1/2'), NPS_LIST.indexOf('24') + 1).filter((s) => s !== '3-1/2');
const EN_SIZES = EN_DN.filter((d) => d >= 15 && d <= 600).map(String);
const sizeOpts = (v: XV): XOpt[] => (v.norm === 'EN' ? EN_SIZES.map((d) => [d, `DN${d}`] as [string, string]) : ASME_SIZES.map((s) => [s, `${s}"`] as [string, string]));
const ratOpts = (v: XV): XOpt[] => (v.norm === 'EN' ? Object.keys(EN_PN).filter((p) => +p >= 10).map((p) => [p, `PN${p}`] as [string, string]) : B165_CLASSES.filter((c) => c !== 400 && c <= 1500).map((c) => [String(c), `Clase ${c}`] as [string, string]));
export const PIPE_F = (size = '4', withRating = true, weld = true): XField[] => [
  { k: 'norm', l: 'Norma', def: 'ASME', opts: [['ASME', 'ASME'], ['EN', 'EN']] },
  { k: 'size', l: 'Tamaño', def: size, opts: sizeOpts },
  ...(withRating ? [{ k: 'rat', l: 'Clase / PN', def: '150', opts: ratOpts } as XField] : []),
  ...(weld ? [{ k: 'ends', l: 'Extremos', def: 'fl', opts: [['fl', 'Bridas'], ['bw', 'Soldar a tope'], ['th', 'Roscados (≤ 2")']], show: (v: XV) => !!v } as XField] : []),
];
const dnOf = (v: XV) => (v.norm === 'EN' ? Number(v.size) : NPS_DN[str(v, 'size')] ?? 100);
const odOf = (v: XV) => pipeOdOf({ norm: str(v, 'norm') as 'ASME' | 'EN' }, str(v, 'size')) || 114.3;
const szL = (v: XV) => (v.norm === 'EN' ? `DN${v.size}` : `${v.size}"`);
const tubeName = (v: XV) => `Tubo ${v.norm === 'ASME' ? `${v.size}"` : `DN${v.size}`}`;
/** valores por defecto coherentes al cambiar de norma */
export function fixPipeVals(v: XV): XV {
  const o = { ...v };
  if (o.norm === 'EN') { if (!EN_SIZES.includes(String(o.size))) o.size = String(NPS_DN[String(o.size)] ?? 100); if (o.rat !== undefined && !EN_PN[Number(o.rat)]) o.rat = '16'; }
  else if (o.norm === 'ASME') { if (!ASME_SIZES.includes(String(o.size))) o.size = DN_NPS[Number(o.size)] ?? '4'; if (o.rat !== undefined && !B165_CLASSES.includes(Number(o.rat))) o.rat = '150'; }
  return o;
}
function fdims(v: XV) {
  const norm = str(v, 'norm') as 'ASME' | 'EN';
  const rat = norm === 'EN' ? Math.min(40, Math.max(10, num(v, 'rat') || 16)) : num(v, 'rat') || 150;
  const fd = flangeDims({ kind: 'flange', norm, size: str(v, 'size'), rating: norm === 'EN' ? num(v, 'rat') || 16 : rat, material: '', flType: norm === 'EN' ? '11' : 'WN' } as PipeSpec)
    ?? flangeDims({ kind: 'flange', norm, size: str(v, 'size'), rating: norm === 'EN' ? 16 : 150, material: '', flType: norm === 'EN' ? '11' : 'WN' } as PipeSpec);
  if (!fd) throw new Error('Tamaño sin brida normalizada en esa clase');
  return fd;
}

// ---------- longitudes entre caras (ASME B16.10 / EN 558) ----------
type Tbl = [number, number][];
const T = (o: Record<number, number>): Tbl => Object.entries(o).map(([k, x]) => [Number(k), x] as [number, number]).sort((a, b) => a[0] - b[0]);
const A150_GATE = T({ 15: 108, 20: 117, 25: 127, 32: 140, 40: 165, 50: 178, 65: 191, 80: 203, 100: 229, 125: 254, 150: 267, 200: 292, 250: 330, 300: 356, 350: 381, 400: 406, 450: 432, 500: 457, 600: 508 });
const A150_GLOBE = T({ 15: 108, 20: 117, 25: 127, 32: 140, 40: 165, 50: 203, 65: 216, 80: 241, 100: 292, 125: 356, 150: 406, 200: 495, 250: 622, 300: 698, 350: 787, 400: 914, 450: 978, 500: 978, 600: 1295 });
const A300_GATE = T({ 15: 140, 20: 152, 25: 165, 32: 178, 40: 190, 50: 216, 65: 241, 80: 283, 100: 305, 125: 381, 150: 403, 200: 419, 250: 457, 300: 502, 350: 762, 400: 838, 450: 914, 500: 991, 600: 1143 });
const A300_GLOBE = T({ 15: 152, 20: 178, 25: 203, 32: 216, 40: 229, 50: 267, 65: 292, 80: 318, 100: 356, 125: 400, 150: 444, 200: 559, 250: 622, 300: 711, 350: 838, 400: 864, 450: 978, 500: 1016, 600: 1346 });
const WAFER = T({ 40: 33, 50: 43, 65: 46, 80: 46, 100: 52, 125: 56, 150: 56, 200: 60, 250: 68, 300: 78, 350: 78, 400: 102, 450: 114, 500: 127, 600: 154 });
const EN_S1 = T({ 15: 130, 20: 150, 25: 160, 32: 180, 40: 200, 50: 230, 65: 290, 80: 310, 100: 350, 125: 400, 150: 480, 200: 600, 250: 730, 300: 850, 350: 980, 400: 1100, 450: 1200, 500: 1250, 600: 1450 });
const EN_S14 = T({ 15: 115, 20: 120, 25: 125, 32: 130, 40: 140, 50: 150, 65: 170, 80: 180, 100: 190, 125: 200, 150: 210, 200: 230, 250: 250, 300: 270, 350: 290, 400: 310, 450: 330, 500: 350, 600: 390 });
const EN_S15 = T({ 15: 130, 20: 150, 25: 160, 32: 180, 40: 200, 50: 250, 65: 270, 80: 280, 100: 300, 125: 325, 150: 350, 200: 400, 250: 450, 300: 500, 350: 550, 400: 600, 450: 650, 500: 700, 600: 800 });
function look(t: Tbl, dn: number): number {
  if (dn <= t[0][0]) return t[0][1] * (dn / t[0][0]) ** 0.5;
  for (let i = 1; i < t.length; i++) if (dn <= t[i][0]) { const [a, x] = t[i - 1], [b, y] = t[i]; return Math.round(x + ((y - x) * (dn - a)) / (b - a)); }
  return Math.round(t[t.length - 1][1] * dn / t[t.length - 1][0]);
}
type VType = 'gate' | 'globe' | 'ball' | 'bfly' | 'check' | 'plug' | 'needle';
export function faceToFace(v: XV, ty: VType): { L: number; std: string } {
  const dn = dnOf(v), en = v.norm === 'EN', r = num(v, 'rat') || (en ? 16 : 150);
  if (ty === 'bfly') return { L: look(WAFER, dn), std: en ? 'EN 558 serie 20' : 'API 609 cat. A' };
  if (ty === 'needle') return { L: Math.round(60 + dn * 1.6), std: 'fabricante' };
  if (en) { if (ty === 'gate') return r <= 16 ? { L: look(EN_S14, dn), std: 'EN 558 serie 14' } : { L: look(EN_S15, dn), std: 'EN 558 serie 15' }; return { L: look(EN_S1, dn), std: 'EN 558 serie 1' }; }
  const k = r <= 150 ? 1 : r <= 300 ? 0 : r <= 600 ? 1.3 : 1.6;
  const base = (g: boolean) => (r <= 150 ? look(g ? A150_GLOBE : A150_GATE, dn) : Math.round(look(g ? A300_GLOBE : A300_GATE, dn) * (k || 1)));
  return { L: base(ty === 'globe' || ty === 'check'), std: `ASME B16.10 clase ${r}` };
}

// ---------- extremos: bridas, soldar o roscar ----------
/** cuerpo con sus extremos; devuelve los ePoints de los extremos (z = 0 y z = L) */
function ends(b: G, v: XV, L: number, wafer = false): { eps: EPoint[]; OD: number; fdD: number } {
  const OD = odOf(v), e = str(v, 'ends') || 'fl';
  if (wafer || e === 'fl') {
    const fd = fdims(v), nm = `Cara brida ${fd.size} ${fd.rating}`;
    if (!wafer) for (const [z, nm2] of [[0, 'Brida de entrada'], [L - fd.tf, 'Brida de salida']] as const) {
      b.ext(nm2, XY(z), [circ(fd.D), ...Array.from({ length: fd.n }, (_, i) => circ(fd.hole, (fd.bc / 2) * Math.cos((2 * Math.PI * (i + 0.5)) / fd.n), (fd.bc / 2) * Math.sin((2 * Math.PI * (i + 0.5)) / fd.n)))], fd.tf);
    }
    return { eps: [ep(1, nm, [0, 0, 0], [0, 0, -1], (fd.rf || fd.D) / 2), ep(2, nm, [0, 0, L], [0, 0, 1], (fd.rf || fd.D) / 2)], OD, fdD: wafer ? fd.bc - fd.hole : fd.D };
  }
  if (e === 'th') { const h = Math.max(25, OD * 0.5); for (const z of [0, L - h]) b.ext('Hexágono', XY(z), [poly(Array.from({ length: 6 }, (_, i) => [OD * 0.75 * Math.cos(i * Math.PI / 3), OD * 0.75 * Math.sin(i * Math.PI / 3)] as [number, number])), circ(OD - 2)], h); }
  else for (const z of [0, L - 30]) b.cylZ('Extremo para soldar', OD, z, 30, OD * 0.85);
  return { eps: [ep(1, tubeName(v), [0, 0, 0], [0, 0, -1], OD / 2), ep(2, tubeName(v), [0, 0, L], [0, 0, 1], OD / 2)], OD, fdD: OD * 1.5 };
}
const BODY_MATS: XOpt[] = [['SA-105N', 'Acero al carbono (A216 WCB / A105)'], ['SA-312 TP316L', 'Inoxidable (CF8M / 316L)'], ['Fundición gris GJL-250', 'Fundición (GJL-250 / GJS-400)'], ['Latón CuZn39Pb3', 'Bronce / latón']];
const MATF: XField = { k: 'mat', l: 'Material del cuerpo', def: 'SA-105N', opts: BODY_MATS };

/** actuadores (sobre el eje +Y) */
function actuator(b: G, kind: string, ty: VType, y0: number, OD: number, L: number) {
  const zc = L / 2;
  if (kind === 'none') return;
  if (kind === 'manual') {
    if (ty === 'ball' || ty === 'plug' || ty === 'bfly') { const Lv = Math.min(900, Math.max(150, OD * 2.5)); b.cylY('Eje', 18, y0, 40, 0, 0, zc); b.box('Palanca', -15, 15, y0 + 40, y0 + 52, zc - 15, zc + Lv); return; }
    const Dw = Math.min(800, Math.max(120, OD * 1.6)), Hs = OD * 1.2 + 120;
    b.cylY('Vástago', Math.max(16, OD * 0.12), y0, Hs + 40, 0, 0, zc); b.cylY('Volante', Dw, y0 + Hs, 20, Dw - 30, 0, zc); b.cylY('Cubo del volante', 50, y0 + Hs, 20, 0, 0, zc);
    for (let k = 0; k < 3; k++) { const a = k * 2 * Math.PI / 3; b.prismY('Radio del volante', [[0, -6], [Dw / 2 - 10, -6], [Dw / 2 - 10, 6], [0, 6]].map(([x, z]) => [x * Math.cos(a) - z * Math.sin(a), zc + x * Math.sin(a) + z * Math.cos(a)] as [number, number]), y0 + Hs + 5, 10); }
    return;
  }
  if (kind === 'gear') { const Hs = ty === 'gate' || ty === 'globe' ? OD * 1.2 + 80 : 60; b.cylY('Vástago', Math.max(16, OD * 0.12), y0, Hs, 0, 0, zc); b.box('Reductor', -OD * 0.35 - 40, OD * 0.35 + 40, y0 + Hs, y0 + Hs + 120, zc - 70, zc + 70); b.cylX('Eje de entrada', 30, OD * 0.35 + 40, 80, 0, y0 + Hs + 60, zc); b.cylX('Volante', 300, OD * 0.35 + 120, 18, 270, y0 + Hs + 60, zc); return; }
  if (kind === 'elec') { const Hs = ty === 'gate' || ty === 'globe' ? OD * 1.2 + 80 : 60; b.cylY('Acoplamiento', 60, y0, Hs, 0, 0, zc); b.box('Actuador eléctrico', -110, 110, y0 + Hs, y0 + Hs + 260, zc - 110, zc + 110); b.box('Hueco', -104, 104, y0 + Hs + 6, y0 + Hs + 254, zc - 104, zc + 104, 'cut'); b.cylX('Motor', 140, 110, 180, 0, y0 + Hs + 150, zc); b.box('Caja de mando', -80, 80, y0 + Hs + 260, y0 + Hs + 320, zc - 60, zc + 60); return; }
  if (kind === 'pneu') { const Hs = 60, Lc = Math.max(250, OD * 2.2); b.cylY('Acoplamiento', 60, y0, Hs, 0, 0, zc); b.box('Actuador neumático (piñón-cremallera)', -Lc / 2, Lc / 2, y0 + Hs, y0 + Hs + 160, zc - 90, zc + 90); b.box('Hueco', -Lc / 2 + 6, Lc / 2 - 6, y0 + Hs + 6, y0 + Hs + 154, zc - 84, zc + 84, 'cut'); b.box('Posicionador', -60, 60, y0 + Hs + 160, y0 + Hs + 230, zc - 50, zc + 50); return; }
}
const VNAME: Record<VType, string> = { gate: 'compuerta', globe: 'globo', ball: 'bola', bfly: 'mariposa', check: 'retención', plug: 'macho', needle: 'aguja' };

const M1: XItem[] = [
  { id: 'valve', cat: 'mech', grp: 'Válvulas', name: 'Válvula (compuerta, globo, bola, mariposa, retención, macho, aguja)', takes: 'pipe',
    fields: [{ k: 'ty', l: 'Tipo', def: 'gate', opts: [['gate', 'Compuerta'], ['globe', 'Globo'], ['ball', 'Bola'], ['bfly', 'Mariposa (wafer)'], ['check', 'Retención (clapeta)'], ['plug', 'Macho'], ['needle', 'Aguja']] },
      ...PIPE_F('4'), { k: 'act', l: 'Accionamiento', def: 'manual', opts: [['manual', 'Manual (volante / palanca)'], ['gear', 'Reductor de engranajes'], ['elec', 'Actuador eléctrico'], ['pneu', 'Actuador neumático']], show: (v) => v.ty !== 'check' }, MATF],
    hint: 'Longitud entre caras según ASME B16.10 (clase 150/300; 600+ orientativa) o EN 558 (series 1, 14, 15, 20). Aguja: ≤ 1", roscada.',
    make: (v) => { resetIds(); const ty = str(v, 'ty') as VType, b = new G();
      if (ty === 'needle' && dnOf(v) > 25) throw new Error('Válvula de aguja: tamaños hasta 1" / DN25');
      const vv = ty === 'bfly' ? { ...v, ends: 'fl' } : ty === 'needle' ? { ...v, ends: 'th' } : v;
      const { L, std } = faceToFace(vv, ty); const wafer = ty === 'bfly';
      const { eps, OD, fdD } = ends(b, vv, L, wafer); const zc = L / 2;
      let top = OD * 0.7;
      switch (ty) {
        case 'gate': b.revZ('Cuerpo', [[0, 0], [OD * 0.62, 0], [OD * 0.62, L * 0.25], [OD * 0.75, L * 0.35], [OD * 0.75, L * 0.65], [OD * 0.62, L * 0.75], [OD * 0.62, L], [0, L]]); b.box('Castillete', -OD * 0.4, OD * 0.4, 0, OD * 1.1, zc - OD * 0.25, zc + OD * 0.25); top = OD * 1.1; break;
        case 'globe': b.revZ('Cuerpo', [[0, 0], [OD * 0.6, 0], [OD * 0.6, L * 0.2], [OD * 0.95, L * 0.4], [OD * 0.95, L * 0.6], [OD * 0.6, L * 0.8], [OD * 0.6, L], [0, L]]); b.cylY('Bonete', OD * 0.9, 0, OD * 1.0, 0, 0, zc); top = OD; break;
        case 'ball': b.revZ('Cuerpo', [[0, 0], [OD * 0.6, 0], [OD * 0.6, L * 0.2], [OD * 0.85, L * 0.35], [OD * 0.85, L * 0.65], [OD * 0.6, L * 0.8], [OD * 0.6, L], [0, L]]); b.cylY('Cuello', OD * 0.4, 0, OD * 0.9, 0, 0, zc); top = OD * 0.9; break;
        case 'plug': b.revZ('Cuerpo', [[0, 0], [OD * 0.6, 0], [OD * 0.6, L], [0, L]]); b.cylY('Macho (cono)', OD * 0.95, -OD * 0.6, OD * 1.3, 0, 0, zc); top = OD * 0.7; break;
        case 'bfly': b.cylZ('Cuerpo wafer', fdD, 0, L, OD * 0.95); b.cylY('Cuello', 60, fdD / 2 - 5, 80, 0, 0, zc); b.ext('Disco', { kind: 'custom', label: 'Disco', origin: [0, 0, zc], normal: [0, 0.5, 0.866], xDir: [1, 0, 0] }, [circ(OD * 0.93)], 6, 'join', 'symmetric'); top = fdD / 2 + 75; break;
        case 'check': b.revZ('Cuerpo', [[0, 0], [OD * 0.6, 0], [OD * 0.6, L * 0.2], [OD * 0.9, L * 0.35], [OD * 0.9, L * 0.65], [OD * 0.6, L * 0.8], [OD * 0.6, L], [0, L]]); b.box('Tapa atornillada', -OD * 0.55, OD * 0.55, 0, OD * 0.95, zc - OD * 0.55, zc + OD * 0.55); top = 0; break;
        case 'needle': b.cylZ('Cuerpo', OD * 1.4, 0, L); b.cylY('Bonete', OD * 0.8, 0, OD * 1.6 + 20, 0, 0, zc); b.ext('Mando en T', XY(zc - 6), [rect(OD * 3, 12, 0, OD * 1.6 + 30)], 12); top = 0; break;
      }
      if (ty !== 'bfly' && ty !== 'needle') b.cylZ('Paso', OD * (ty === 'gate' || ty === 'ball' ? 0.85 : 0.7), -1, L + 2, 0, 0, 0, 'cut');
      if (ty !== 'check' && ty !== 'needle') actuator(b, str(v, 'act'), ty, top, OD, L);
      const act = ty === 'check' || ty === 'needle' ? '' : ({ manual: ty === 'ball' || ty === 'plug' || ty === 'bfly' ? ' · palanca' : ' · volante', gear: ' · reductor', elec: ' · actuador eléctrico', pneu: ' · actuador neumático' } as Record<string, string>)[str(v, 'act')] ?? '';
      const ends2 = wafer ? 'wafer' : ({ fl: 'bridas', bw: 'soldar a tope', th: 'roscada' } as Record<string, string>)[str(vv, 'ends')];
      const rt = v.norm === 'EN' ? `PN${v.rat}` : `Cl.${v.rat}`;
      return xdoc('mech', 'valve', v, `Válvula ${VNAME[ty]} ${szL(v)} ${rt}${act ? ' ' + str(v, 'act') : ''}`, `Válvula de ${VNAME[ty]} ${szL(v)} ${rt} · ${ends2} · L ${L} (${std})${act}`, str(v, 'mat'), b, eps, std); } },
];

// ---------- accesorios de línea ----------
const M2: XItem[] = [
  { id: 'strainer', cat: 'mech', grp: 'Accesorios de línea', name: 'Filtro en Y / de cesta', takes: 'pipe',
    fields: [{ k: 'ty', l: 'Tipo', def: 'y', opts: [['y', 'En Y'], ['basket', 'De cesta (tapa superior)']] }, ...PIPE_F('3'), { k: 'mesh', l: 'Malla', def: '0,8 mm', opts: ['0,5 mm', '0,8 mm', '1,6 mm', '3 mm'] }, MATF],
    make: (v) => { resetIds(); const y = v.ty === 'y', b = new G(); const L = Math.round(faceToFace(v, 'globe').L * (y ? 1 : 1.25));
      const { eps, OD } = ends(b, v, L); const zc = L / 2;
      b.revZ('Cuerpo', [[0, 0], [OD * 0.6, 0], [OD * 0.6, L * 0.25], [OD * 0.78, L * 0.35], [OD * 0.78, L * 0.65], [OD * 0.6, L * 0.75], [OD * 0.6, L], [0, L]]);
      if (y) { const d: V3 = [0, -Math.cos(Math.PI / 4), Math.sin(Math.PI / 4)]; b.cylDir('Cámara del tamiz', OD * 0.9, [0, 0, zc - OD * 0.4], d, OD * 1.5); b.cylDir('Tapa / purga', OD * 1.1, [0, d[1] * OD * 1.5, zc - OD * 0.4 + d[2] * OD * 1.5], d, 25); }
      else { b.cylY('Cámara de la cesta', OD * 1.5, -OD * 1.4, OD * 2.2, 0, 0, zc); b.cylY('Tapa', OD * 1.8, OD * 0.8, 25, 0, 0, zc); b.cylY('Purga', 30, -OD * 1.4 - 40, 40, 0, 0, zc); }
      b.cylZ('Paso', OD * 0.8, -1, L + 2, 0, 0, 0, 'cut');
      return xdoc('mech', 'strainer', v, `Filtro ${y ? 'Y' : 'cesta'} ${szL(v)} ${v.norm === 'EN' ? 'PN' : 'Cl.'}${v.rat}`, `Filtro ${y ? 'en Y' : 'de cesta'} ${szL(v)} · malla ${v.mesh} · L ${L}`, str(v, 'mat'), b, eps); } },

  { id: 'trap', cat: 'mech', grp: 'Accesorios de línea', name: 'Purgador de vapor', takes: 'pipe',
    fields: [{ k: 'ty', l: 'Tipo', def: 'td', opts: [['td', 'Termodinámico'], ['float', 'De boya'], ['bucket', 'De cubeta invertida'], ['thermo', 'Termostático']] }, ...PIPE_F('3/4', true, true), { k: 'kgh', l: 'Condensado', def: 200, u: 'kg/h', min: 5, max: 20000, step: 5 }],
    make: (v) => { resetIds(); const ty = str(v, 'ty'), b = new G(); const OD = odOf(v), L = Math.round(Math.max(90, OD * 4 + (ty === 'float' ? 120 : 40)));
      const { eps } = ends(b, v, L); const zc = L / 2;
      if (ty === 'td') { b.cylZ('Cuerpo', OD * 1.8, L * 0.25, L * 0.5); b.cylY('Tapa', OD * 1.6, OD * 0.6, OD * 0.6, 0, 0, zc); }
      else if (ty === 'float') { b.box('Cuerpo de la boya', -OD * 1.4, OD * 1.4, -OD * 2.8, OD * 0.8, L * 0.15, L * 0.85); }
      else if (ty === 'bucket') b.cylY('Cuerpo de la cubeta', OD * 2.4, -OD * 3, OD * 3.6, 0, 0, zc);
      else b.cylZ('Cuerpo', OD * 1.5, L * 0.2, L * 0.6);
      b.cylZ('Paso', OD * 0.6, -1, L * 0.2 + 1, 0, 0, 0, 'cut');
      return xdoc('mech', 'trap', v, `Purgador ${ty} ${szL(v)}`, `Purgador de vapor ${({ td: 'termodinámico', float: 'de boya', bucket: 'de cubeta invertida', thermo: 'termostático' } as Record<string, string>)[ty]} ${szL(v)} · ${v.kgh} kg/h · L ${L}`, 'SA-105N', b, eps); } },

  { id: 'sight', cat: 'mech', grp: 'Accesorios de línea', name: 'Mirilla', takes: 'pipe',
    fields: [...PIPE_F('2'), { k: 'ty', l: 'Tipo', def: 'doble', opts: [['doble', 'Doble visor'], ['molino', 'Con molinete']] }],
    make: (v) => { resetIds(); const b = new G(), OD = odOf(v), L = Math.round(faceToFace(v, 'gate').L * 0.9); const { eps } = ends(b, v, L); const zc = L / 2;
      b.cylZ('Cuerpo', OD * 1.3, 0, L, OD * 0.85); for (const s of [1, -1]) { b.cylX('Visor', OD * 1.0, s > 0 ? OD * 0.6 : -OD * 0.6 - 25, 25, OD * 0.6, 0, zc); }
      return xdoc('mech', 'sight', v, `Mirilla ${szL(v)}`, `Mirilla ${v.ty === 'doble' ? 'de doble visor' : 'con molinete'} ${szL(v)} · L ${L}`, str(v, 'mat') || 'SA-105N', b, eps); } },

  { id: 'expjoint', cat: 'mech', grp: 'Accesorios de línea', name: 'Junta de expansión', takes: 'pipe',
    fields: [{ k: 'ty', l: 'Tipo', def: 'axial', opts: [['axial', 'Axial de fuelle'], ['angular', 'Angular (con bisagras)'], ['rubber', 'De goma (esfera)']] }, ...PIPE_F('4'), { k: 'mv', l: 'Movimiento admisible', def: 40, u: 'mm / °', min: 5, max: 200, step: 5 }],
    hint: 'Axial: absorbe dilatación entre anclajes y guías (primera guía a ≤ 4·DN, segunda a ≤ 14·DN). Goma: amortigua vibraciones de bombas.',
    make: (v) => { resetIds(); const ty = str(v, 'ty'), b = new G(), OD = odOf(v); const L = Math.round(ty === 'rubber' ? Math.max(95, OD * 1.3) : Math.max(200, OD * 2 + num(v, 'mv') * 3));
      const { eps } = ends(b, ty === 'rubber' ? { ...v, ends: 'fl' } : v, L);
      if (ty === 'rubber') b.revZ('Esfera de goma', [[OD * 0.5, 15], [OD * 0.72, L * 0.3], [OD * 0.72, L * 0.7], [OD * 0.5, L - 15], [OD * 0.46, L - 15], [OD * 0.46, 15]]);
      else { const n = Math.max(4, Math.round((L - 120) / 22)); const z0 = 60, p = (L - 120) / n;
        b.cylZ('Virolas', OD, 0, L, OD - 6); for (let i = 0; i < n; i++) b.cylZ('Onda del fuelle', OD * 1.25, z0 + i * p, p * 0.6, OD - 2);
        if (ty === 'angular') for (const s of [1, -1]) { b.box('Brazo de bisagra', s * OD * 0.75 - 12, s * OD * 0.75 + 12, -30, 30, 20, L - 20); b.cylX('Pasador', 30, s > 0 ? OD * 0.75 + 12 : -OD * 0.75 - 32, 20, 0, 0, L / 2); }
        else for (const a of [0, 120, 240]) { const x = OD * 0.78 * Math.cos(a * Math.PI / 180), y = OD * 0.78 * Math.sin(a * Math.PI / 180); b.cylZ('Tirante de transporte', 16, 20, L - 40, 0, x, y); } }
      return xdoc('mech', 'expjoint', v, `Junta expansión ${ty} ${szL(v)}`, `Junta de expansión ${ty === 'axial' ? 'axial de fuelle inox' : ty === 'angular' ? 'angular con bisagras' : 'de goma (EPDM) con bridas'} ${szL(v)} · L ${L} · movimiento ${v.mv}${ty === 'angular' ? '°' : ' mm'}`, ty === 'rubber' ? 'Junta EPDM' : 'SA-312 TP316L', b, eps); } },
];

// ---------- soportes de tubería ----------
/** Vanos máximos entre soportes de tubo de acero lleno de agua (ASME B31.1 tabla 121.5 / MSS SP-58), mm */
export const SPAN_STEEL = T({ 25: 2100, 50: 3000, 80: 3700, 100: 4300, 150: 5200, 200: 5800, 300: 7000, 400: 8200, 500: 9100, 600: 9800 });
export const spanSteel = (dn: number) => look(SPAN_STEEL, dn);
const rodFor = (od: number) => (od <= 60 ? 10 : od <= 115 ? 12 : od <= 220 ? 16 : od <= 330 ? 20 : 24);
const M3: XItem[] = [
  { id: 'psupport', cat: 'mech', grp: 'Soportes de tubería', name: 'Soporte de tubería', takes: 'pipe',
    fields: [{ k: 'ty', l: 'Tipo', def: 'shoe', opts: [['shoe', 'Patín (deslizante)'], ['guide', 'Guía'], ['anchor', 'Anclaje (punto fijo)'], ['ubolt', 'Abarcón (U)'], ['clamp', 'Abrazadera con varilla'], ['varsp', 'Muelle variable'], ['constsp', 'Muelle constante']] },
      { k: 'norm', l: 'Norma', def: 'ASME', opts: [['ASME', 'ASME'], ['EN', 'EN']] }, { k: 'size', l: 'Tamaño', def: '4', opts: sizeOpts },
      { k: 'od', l: 'Ø exterior (otros materiales)', def: 0, u: 'mm', min: 0, max: 2000, step: 0.1 },
      { k: 'ins', l: 'Aislamiento', def: 0, u: 'mm', min: 0, max: 150, step: 5, show: (v) => ['shoe', 'guide', 'anchor'].includes(String(v.ty)) },
      { k: 'hr', l: 'Longitud de varilla', def: 500, u: 'mm', min: 100, max: 3000, step: 50, show: (v) => ['clamp', 'varsp', 'constsp'].includes(String(v.ty)) },
      { k: 'F', l: 'Carga', def: 2000, u: 'N', min: 50, max: 200000, step: 50, show: (v) => ['varsp', 'constsp'].includes(String(v.ty)) }],
    hint: 'Origen en el eje del tubo; el soporte cuelga o apoya hacia −Y. «Soportes automáticos» los coloca solos según los vanos de la norma.',
    make: (v) => { resetIds(); const ty = str(v, 'ty'), b = new G(), OD = num(v, 'od') > 0 ? num(v, 'od') : odOf(v), R = OD / 2, ins = num(v, 'ins') || 0, hr = num(v, 'hr') || 500, F = num(v, 'F') || 0;
      const Ls = 300, hs = Math.max(100, ins + 50), Wb = Math.max(120, OD * 0.6 + 40), d = rodFor(OD);
      const shoe = () => { b.box('Cuna (silleta)', -R * 0.55, R * 0.55, -R - 6, -R * 0.82, -Ls / 2, Ls / 2); b.cylZ('Ajuste a tubo', OD, -Ls / 2 - 1, Ls + 2, 0, 0, 0, 'cut');
        b.box('Alma', -5, 5, -R - hs + 12, -R * 0.85, -Ls / 2, Ls / 2); b.box('Placa base', -Wb / 2, Wb / 2, -R - hs, -R - hs + 12, -Ls / 2, Ls / 2); };
      let desc = '';
      if (ty === 'shoe' || ty === 'guide' || ty === 'anchor') { shoe();
        if (ty === 'guide') for (const s of [1, -1]) b.box('Tope lateral (angular)', s * (Wb / 2 + 3) - 5 * (s > 0 ? 0 : 1) * 1, s * (Wb / 2 + 3) + (s > 0 ? 50 : -50), -R - hs - 20, -R - hs + 30, -60, 60);
        if (ty === 'anchor') { for (const s of [1, -1]) b.box('Tope axial', -R * 0.5, R * 0.5, -R - 3, -R * 0.4, s > 0 ? Ls / 2 : -Ls / 2 - 15, s > 0 ? Ls / 2 + 15 : -Ls / 2); b.cylZ('Ajuste a tubo', OD, -Ls, 2 * Ls, 0, 0, 0, 'cut'); for (const s of [1, -1]) b.box('Cartela', -Wb / 2, Wb / 2, -R - hs - 20, -R - hs, s > 0 ? Ls / 2 - 20 : -Ls / 2, s > 0 ? Ls / 2 : -Ls / 2 + 20); }
        desc = `${ty === 'shoe' ? 'Patín deslizante' : ty === 'guide' ? 'Guía (patín con topes laterales)' : 'Anclaje (punto fijo) con topes axiales'} para Ø${+OD.toFixed(1)} · altura ${hs} mm${ins ? ` (aislamiento ${ins} mm)` : ''}`; }
      else if (ty === 'ubolt') { const rr = R + d / 2;
        // arco superior: media corona de varilla (aproximada por polígono) en el plano z = 0
        const N = 24, out: [number, number][] = [], inn: [number, number][] = []; for (let i = 0; i <= N; i++) { const a = Math.PI * i / N; out.push([(rr + d / 2) * Math.cos(a), (rr + d / 2) * Math.sin(a)]); inn.unshift([(rr - d / 2) * Math.cos(a), (rr - d / 2) * Math.sin(a)]); }
        b.ext('Arco', XY(-d / 2), [poly([...out, ...inn])], d);
        for (const s of [1, -1]) { b.cylY('Rama', d, -R - 60, R + 60, 0, s * rr, 0); b.box('Tuerca', s * rr - d, s * rr + d, -R - 40, -R - 25, -d, d); }
        b.box('Perfil de apoyo (referencia)', -rr - 40, rr + 40, -R - 25, -R, -40, 40);
        desc = `Abarcón (U) M${d} para Ø${+OD.toFixed(1)}`; }
      else { // colgados
        b.cylZ('Abrazadera', OD + 12, -25, 50, OD); b.box('Orejetas', -12, 12, R, R + 40, -25, 25); b.box('Paso del perno', -13, 13, R + 6, R + 22, -10, 10, 'cut');
        let y = R + 40;
        if (ty === 'varsp') { b.cylY('Varilla inferior', d, y, 150, 0, 0, 0); y += 150; const Dc = Math.max(110, 60 + F / 200); b.cylY('Cuerpo del muelle', Dc, y, Dc * 1.6, Dc - 8, 0, 0); b.cylY('Placa de carga', Dc - 10, y, 10, 0, 0, 0); y += Dc * 1.6; b.box('Indicador', Dc / 2, Dc / 2 + 25, y - Dc, y - 20, -10, 10); }
        if (ty === 'constsp') { b.cylY('Varilla inferior', d, y, 150, 0, 0, 0); y += 150; b.box('Carcasa del muelle constante', -220, 120, y, y + 260, -70, 70); b.box('Palanca', -40, 160, y + 120, y + 150, -10, 10); y += 260; }
        b.cylY('Varilla roscada', d, y, hr, 0, 0, 0); b.box('Placa de anclaje a techo', -60, 60, y + hr, y + hr + 10, -60, 60);
        desc = ty === 'clamp' ? `Abrazadera con varilla M${d} L ${hr} para Ø${+OD.toFixed(1)}` : ty === 'varsp' ? `Soporte de muelle variable ${F} N (MSS SP-58 tipo 51) con abrazadera Ø${+OD.toFixed(1)} y varilla M${d}` : `Soporte de muelle constante ${F} N (MSS SP-58 tipo 54) con abrazadera Ø${+OD.toFixed(1)} y varilla M${d}`; }
      return xdoc('mech', 'psupport', v, `Soporte ${ty} Ø${+OD.toFixed(1)}${ins ? ` e${ins}` : ''}${['clamp', 'varsp', 'constsp'].includes(ty) ? ` L${hr}` : ''}${F && ty.endsWith('sp') ? ` ${F}N` : ''}`, desc, 'Acero S275JR', b, [ep(1, `Soporte Ø${+OD.toFixed(1)}`, [0, 0, 0], [0, 0, 1], R)]); } },
];

// ---------- instrumentación ----------
const M4: XItem[] = [
  { id: 'thermowell', cat: 'mech', grp: 'Instrumentación', name: 'Vaina termométrica',
    fields: [{ k: 'U', l: 'Longitud de inmersión', def: 140, u: 'mm', min: 50, max: 600, step: 10 }, { k: 'con', l: 'Conexión', def: '1/2" NPT', opts: ['1/2" NPT', '3/4" NPT', '1" brida 300#', 'G 1/2'] }],
    hint: 'Comprobar frecuencia de desprendimiento de vórtices (ASME PTC 19.3 TW) para velocidades altas.',
    make: (v) => { resetIds(); const U = num(v, 'U'), b = new G(), fl = /brida/.test(str(v, 'con'));
      b.revZ('Vaina', [[0, -U], [8, -U], [11, -20], [11, 0], [0, 0]]); b.cylZ('Taladro', 6.6, -U + 6, U + 60, 0, 0, 0, 'cut');
      if (fl) b.cylZ('Brida', 124, 0, 18); else { b.ext('Hexágono', XY(0), [poly(Array.from({ length: 6 }, (_, i) => [17 * Math.cos(i * Math.PI / 3), 17 * Math.sin(i * Math.PI / 3)] as [number, number]))], 14); b.cylZ('Rosca', 21, 14, 18, 7); }
      return xdoc('mech', 'thermowell', v, `Vaina U${U} ${str(v, 'con')}`, `Vaina termométrica mecanizada · inmersión ${U} mm · conexión ${v.con}`, 'SA-312 TP316L', b, [ep(1, 'Conexión de instrumento', [0, 0, 0], [0, 0, -1], 10)]); } },

  { id: 'gauge', cat: 'mech', grp: 'Instrumentación', name: 'Manómetro / termómetro',
    fields: [{ k: 'ty', l: 'Instrumento', def: 'p', opts: [['p', 'Manómetro (con sifón y válvula)'], ['t', 'Termómetro bimetálico'], ['ps', 'Presostato / termostato']] }, { k: 'dial', l: 'Esfera', def: 100, u: 'mm', opts: ['63', '100', '150'] }, { k: 'rng', l: 'Escala', def: '0-16 bar', opts: ['0-4 bar', '0-10 bar', '0-16 bar', '0-25 bar', '0-120 °C', '0-200 °C'] }],
    make: (v) => { resetIds(); const ty = str(v, 'ty'), Dd = num(v, 'dial'), b = new G(); let z = 0;
      if (ty === 'p') { b.cylZ('Válvula de aguja', 30, 0, 50); b.ext('Mando', XY(20), [rect(70, 10)], 10); z = 50; b.cylZ('Tubo', 16, z, 20, 10); b.cylY('Sifón (espira)', 76, -8, 16, 46, 0, z + 58); b.cylZ('Tubo', 16, z + 96, 30, 10); z += 126; }
      else if (ty === 't') { b.cylZ('Vástago', 8, -100, 100); }
      else { b.cylZ('Conexión', 22, 0, 40); z = 40; b.box('Caja del presostato', -45, 45, -35, 35, z, z + 110); b.cylX('Prensaestopas', 20, 45, 25, 0, 0, z + 55);
        return xdoc('mech', 'gauge', v, `Presostato ${v.rng}`, `Presostato/termostato ajustable ${v.rng} · IP65 · contacto conmutado`, 'Aluminio 6061-T6', b, [ep(1, 'Conexión de instrumento', [0, 0, 0], [0, 0, -1], 10)]); }
      b.cylZ('Racor', 22, z, 20); z += 20;
      b.cylY('Caja de la esfera', Dd + 6, -22, 45, 0, 0, z + Dd / 2); b.cylY('Cristal', Dd, 22.5, 2, 0, 0, z + Dd / 2);
      return xdoc('mech', 'gauge', v, `${ty === 'p' ? 'Manómetro' : 'Termómetro'} Ø${Dd} ${v.rng}`, `${ty === 'p' ? 'Manómetro de glicerina con sifón y válvula de aguja' : 'Termómetro bimetálico con vaina'} esfera Ø${Dd} · escala ${v.rng}`, 'SA-312 TP316L', b, [ep(1, 'Conexión de instrumento', [0, 0, ty === 't' ? -100 : 0], [0, 0, -1], 10)]); } },

  { id: 'flowmeter', cat: 'mech', grp: 'Instrumentación', name: 'Caudalímetro', takes: 'pipe',
    fields: [{ k: 'ty', l: 'Tipo', def: 'mag', opts: [['mag', 'Electromagnético (bridas)'], ['vortex', 'Vórtex (wafer)'], ['us', 'Ultrasónico (abrazadera)'], ['orif', 'Placa de orificio']] }, ...PIPE_F('4', true, false)],
    make: (v) => { resetIds(); const ty = str(v, 'ty'), b = new G(), OD = odOf(v); let L = 0, eps: EPoint[] = [];
      if (ty === 'mag') { L = Math.round(Math.max(200, OD * 2.2)); eps = ends(b, { ...v, ends: 'fl' }, L).eps; b.cylZ('Carrete', OD * 1.25, 0, L, OD * 0.95); b.cylY('Cuello', 60, OD * 0.6, 60, 0, 0, L / 2); b.box('Convertidor', -80, 80, OD * 0.6 + 60, OD * 0.6 + 200, L / 2 - 60, L / 2 + 60); }
      else if (ty === 'vortex' || ty === 'orif') { const r = ends(b, v, 0, true); L = ty === 'orif' ? 3 : 65; eps = [ep(1, r.eps[0].name, [0, 0, 0], [0, 0, -1], r.eps[0].radius!), ep(2, r.eps[0].name, [0, 0, L], [0, 0, 1], r.eps[0].radius!)];
        b.cylZ(ty === 'orif' ? 'Placa' : 'Cuerpo wafer', r.fdD, 0, L, ty === 'orif' ? OD * 0.55 : OD * 0.9); if (ty === 'orif') b.box('Mango', -15, 15, r.fdD / 2 - 5, r.fdD / 2 + 60, 0, L); else { b.cylY('Cuello', 50, r.fdD / 2 - 5, 120, 0, 0, L / 2); b.box('Transmisor', -60, 60, r.fdD / 2 + 115, r.fdD / 2 + 215, L / 2 - 50, L / 2 + 50); } }
      else { L = Math.round(OD * 2 + 200); b.cylZ('Tramo de referencia', OD, 0, L, OD - 8); for (const z of [L * 0.3, L * 0.7]) b.box('Sensor', -25, 25, OD / 2, OD / 2 + 40, z - 40, z + 40); b.box('Convertidor', OD / 2 + 50, OD / 2 + 200, -100, 100, L / 2 - 60, L / 2 + 60); eps = [ep(1, tubeName(v), [0, 0, 0], [0, 0, -1], OD / 2), ep(2, tubeName(v), [0, 0, L], [0, 0, 1], OD / 2)]; }
      const nm = ({ mag: 'electromagnético', vortex: 'vórtex', us: 'ultrasónico de abrazadera', orif: 'de placa de orificio (ISO 5167)' } as Record<string, string>)[ty];
      return xdoc('mech', 'flowmeter', v, `Caudalímetro ${ty} ${szL(v)}`, `Caudalímetro ${nm} ${szL(v)} · L ${L}${ty === 'mag' || ty === 'us' ? ' · tramos rectos 5D aguas arriba / 2D aguas abajo' : ' · tramos rectos 10D / 5D'}`, 'SA-312 TP316L', b, eps); } },

  { id: 'psv', cat: 'mech', grp: 'Instrumentación', name: 'Válvula de seguridad', takes: 'pipe',
    fields: [{ k: 'norm', l: 'Norma', def: 'ASME', opts: [['ASME', 'ASME (API 526)'], ['EN', 'EN (ISO 4126)']] }, { k: 'size', l: 'Entrada', def: '1-1/2', opts: sizeOpts }, { k: 'rat', l: 'Clase / PN de entrada', def: '300', opts: ratOpts }, { k: 'set', l: 'Presión de tarado', def: 10, u: 'bar', min: 0.5, max: 200, step: 0.5 }, { k: 'lev', l: 'Palanca de prueba', def: 'sí', opts: ['sí', 'no'] }],
    hint: 'Salida dos tamaños mayor (API 526). Dimensionado por caudal: ISO 4126-7 / API 520.',
    make: (v) => { resetIds(); const b = new G(), OD = odOf(v), fd = fdims(v), dn = dnOf(v);
      const outSizes = v.norm === 'EN' ? EN_SIZES : ASME_SIZES, i = outSizes.indexOf(str(v, 'size')), so = outSizes[Math.min(outSizes.length - 1, i + 2)];
      const vo = { ...v, size: so, rat: v.norm === 'EN' ? '16' : '150' }, fo = fdims(vo), ODo = odOf(vo);
      const Hin = Math.round(Math.max(90, OD * 1.8)), Hout = Math.round(Math.max(100, ODo * 1.2));
      // entrada hacia −Z (abajo en el eje del tubo vertical); salida lateral +X; muelle hacia +Z
      b.ext('Brida de entrada', XY(0), [circ(fd.D)], fd.tf); b.cylZ('Tobera', OD * 1.1, fd.tf, Hin - fd.tf);
      b.revZ('Cuerpo', [[0, Hin - ODo * 0.4], [ODo * 0.8, Hin - ODo * 0.4], [ODo * 0.8, Hin + ODo * 0.6], [0, Hin + ODo * 0.6]]);
      b.cylX('Cuerpo de salida', ODo * 1.1, 0, Hout - fo.tf, 0, 0, Hin); b.ext('Brida de salida', { kind: 'std', name: 'YZ', offset: String(Hout - fo.tf) }, [circ(fo.D, 0, Hin)], fo.tf);
      const Hs = Math.max(200, dn * 4); b.cylZ('Bonete del muelle', ODo * 0.9, Hin + ODo * 0.6, Hs * 0.8); b.cylZ('Caperuza', ODo * 0.5, Hin + ODo * 0.6 + Hs * 0.8, Hs * 0.25);
      if (v.lev === 'sí') b.box('Palanca de prueba', -10, 10, -10, Hs * 0.6, Hin + ODo * 0.6 + Hs * 0.95, Hin + ODo * 0.6 + Hs * 0.95 + 15);
      return xdoc('mech', 'psv', v, `Válvula seguridad ${szL(v)}x${v.norm === 'EN' ? 'DN' + so : so + '"'} ${v.set}bar`, `Válvula de seguridad de alzado total ${szL(v)} × ${v.norm === 'EN' ? 'DN' + so : so + '"'} · tarado ${String(v.set).replace('.', ',')} bar${v.lev === 'sí' ? ' · palanca' : ''}`, 'SA-105N', b,
        [ep(1, `Cara brida ${fd.size} ${fd.rating}`, [0, 0, 0], [0, 0, -1], fd.D / 2), ep(2, `Cara brida ${fo.size} ${fo.rating}`, [Hout, 0, Hin], [1, 0, 0], fo.D / 2)]); } },
];

// ---------- otros materiales ----------
export interface PipeSys { id: string; name: string; code: string; mat: string; sizes: [number, number][]; join: 'press' | 'solder' | 'glue' | 'fusion' | 'groove' | 'press-ml'; std: string; span: (od: number) => number }
/** [Ø exterior, espesor] */
export const PIPE_SYS: PipeSys[] = [
  { id: 'cu', name: 'Cobre EN 1057 (soldar/prensar)', code: 'Cu', mat: 'Cobre Cu-ETP', join: 'solder', std: 'EN 1057', sizes: [[10, 0.8], [12, 1], [15, 1], [18, 1], [22, 1], [28, 1], [35, 1.2], [42, 1.2], [54, 1.5], [64, 2], [76.1, 2], [88.9, 2], [108, 2.5]], span: (d) => (d <= 15 ? 1200 : d <= 22 ? 1800 : d <= 54 ? 2400 : 3000) },
  { id: 'inox', name: 'Inoxidable de prensar EN 10312', code: 'Inox', mat: 'Acero inoxidable AISI 316L', join: 'press', std: 'EN 10312 / DVGW W 534', sizes: [[15, 1], [18, 1], [22, 1.2], [28, 1.2], [35, 1.5], [42, 1.5], [54, 1.5], [76.1, 2], [88.9, 2], [108, 2]], span: (d) => (d <= 22 ? 2000 : d <= 54 ? 3000 : 3500) },
  { id: 'pvc', name: 'PVC-U presión EN 1452', code: 'PVC', mat: 'PVC', join: 'glue', std: 'EN ISO 1452 PN16', sizes: [[16, 1.5], [20, 1.5], [25, 1.9], [32, 2.4], [40, 3], [50, 3.7], [63, 4.7], [75, 5.6], [90, 6.7], [110, 8.1], [125, 9.2], [160, 11.8], [200, 14.7]], span: (d) => Math.round(Math.min(2000, 8 * d + 300)) },
  { id: 'pe', name: 'PE100 SDR11 EN 12201', code: 'PE', mat: 'Polietileno PE100', join: 'fusion', std: 'EN 12201 SDR11 PN16', sizes: [[20, 2], [25, 2.3], [32, 3], [40, 3.7], [50, 4.6], [63, 5.8], [75, 6.8], [90, 8.2], [110, 10], [125, 11.4], [160, 14.6], [200, 18.2], [250, 22.7], [315, 28.6]], span: (d) => Math.round(Math.min(2000, 7 * d + 300)) },
  { id: 'ppr', name: 'PP-R SDR6 EN 15874', code: 'PPR', mat: 'Polipropileno PP-R', join: 'fusion', std: 'EN ISO 15874 SDR6', sizes: [[20, 3.4], [25, 4.2], [32, 5.4], [40, 6.7], [50, 8.3], [63, 10.5], [75, 12.5], [90, 15], [110, 18.3], [125, 20.8]], span: (d) => Math.round(Math.min(1800, 10 * d + 300)) },
  { id: 'ml', name: 'Multicapa PE-RT/Al/PE-RT', code: 'ML', mat: 'Multicapa PE-RT/Al/PE-RT', join: 'press-ml', std: 'EN ISO 21003', sizes: [[16, 2], [20, 2], [26, 3], [32, 3], [40, 3.5], [50, 4], [63, 4.5]], span: (d) => (d <= 20 ? 1000 : d <= 32 ? 1500 : 2000) },
  { id: 'groove', name: 'Acero ranurado (unión mecánica)', code: 'Ran', mat: 'SA-53 Gr. B', join: 'groove', std: 'AWWA C606', sizes: [[33.7, 3.2], [42.4, 3.2], [48.3, 3.2], [60.3, 3.6], [76.1, 3.6], [88.9, 4], [114.3, 4.5], [139.7, 5], [168.3, 5.6], [219.1, 6.3], [273, 6.3], [323.9, 7.1]], span: (d) => look(SPAN_STEEL, d <= 60 ? 50 : d <= 90 ? 80 : d <= 115 ? 100 : d <= 170 ? 150 : d <= 220 ? 200 : 300) },
];
export const pipeSys = (id: string) => PIPE_SYS.find((p) => p.id === id) ?? PIPE_SYS[0];
export const xName = (P: PipeSys, od: number) => `Tubo ${P.code} Ø${+od.toFixed(1)}`;
const sysSizes = (v: XV): XOpt[] => pipeSys(str(v, 'sys')).sizes.map(([d, e]) => [String(d), `Ø${d} × ${String(e).replace('.', ',')}`]);
const M5: XItem[] = [
  { id: 'xpipe', cat: 'mech', grp: 'Otros materiales', name: 'Tubería y accesorios (cobre, inox prensar, PVC, PE, PP-R, multicapa, ranurado)',
    fields: [{ k: 'sys', l: 'Sistema', def: 'cu', opts: PIPE_SYS.map((p) => [p.id, p.name] as [string, string]) },
      { k: 'pc', l: 'Pieza', def: 'pipe', opts: [['pipe', 'Tubo'], ['e90', 'Codo 90°'], ['e45', 'Codo 45°'], ['tee', 'Te'], ['cpl', 'Manguito / acoplamiento'], ['red', 'Reducción'], ['cap', 'Tapón']] },
      { k: 'od', l: 'Diámetro', def: '22', opts: sysSizes }, { k: 'od2', l: 'Diámetro menor', def: '15', opts: sysSizes, show: (v) => v.pc === 'red' || v.pc === 'tee' },
      { k: 'L', l: 'Longitud', def: 3000, u: 'mm', min: 50, max: 12000, step: 50, show: (v) => v.pc === 'pipe' }],
    hint: 'Los extremos se unen solos con tubos y accesorios del mismo sistema y diámetro. Soportes: vanos del sistema en «Soportes automáticos».',
    make: (v) => { resetIds(); const P = pipeSys(str(v, 'sys')), od = num(v, 'od'), pc = str(v, 'pc'), b = new G();
      const sz0 = P.sizes.find((s) => s[0] === od) ?? P.sizes[0], [D, e] = sz0; const od2 = num(v, 'od2'), s2 = P.sizes.find((s) => s[0] === od2) ?? P.sizes[0], [D2, e2] = s2;
      const sock = P.join === 'groove' ? 0 : P.join === 'press' || P.join === 'press-ml' ? Math.max(20, D * 0.9) : Math.max(12, D * 0.6), so = P.join === 'groove' ? 0 : P.join === 'press' || P.join === 'press-ml' ? D * 0.18 + 3 : D * 0.08 + 1.5;
      const nm = xName(P, D), nm2 = xName(P, D2);
      /** casquillo (enchufe/prensado) en el extremo z0..z0+sock con dirección dz (en Z local) */
      const socketZ = (z0: number) => { if (!sock) return; b.cylZ('Casquillo', D + 2 * so, z0, sock, D); if (P.join === 'press' || P.join === 'press-ml') b.cylZ('Tórica', D + 2 * so + 4, z0 + sock * 0.35, sock * 0.3, D + 2 * so); };
      let eps: EPoint[] = []; let pn = '', desc = ''; let meta: { R?: number; a?: number; z0?: number } = {};
      const grooves = (z0: number) => { if (P.join !== 'groove') return; b.cylZ('Ranura', D + 1, z0 + 15.9, 8, D - 2 * Math.min(2.1, e * 0.5), 0, 0, 'cut'); };
      switch (pc) {
        case 'pipe': { const L = num(v, 'L'); b.cylZ('Tubo', D, 0, L, D - 2 * e); if (P.join === 'groove') { b.cylZ('Ranura', D + 1, 15.9, 8, D - 2 * Math.min(2.1, e * 0.5), 0, 0, 'cut'); b.cylZ('Ranura', D + 1, L - 23.9, 8, D - 2 * Math.min(2.1, e * 0.5), 0, 0, 'cut'); }
          eps = [ep(1, nm, [0, 0, 0], [0, 0, -1], D / 2), ep(2, nm, [0, 0, L], [0, 0, 1], D / 2)]; pn = `Tubo ${P.code} Ø${D}x${e} L=${L}`; desc = `Tubo ${P.name} Ø${D} × ${String(e).replace('.', ',')} · L ${L} (${P.std})`; break; }
        case 'e90': case 'e45': { const a = pc === 'e90' ? 90 : 45, R = P.join === 'groove' ? 1.5 * D : D * 1.0 + so, Lg = P.join === 'groove' ? 0 : sock;
          if (Lg) socketZ(0); b.bend('Curva', P.join === 'groove' ? D : D + so, D - 2 * e, R, a, Lg); const ar = a * Math.PI / 180;
          const p2: V3 = [R - R * Math.cos(ar), 0, Lg + R * Math.sin(ar)], d2: V3 = [Math.sin(ar), 0, Math.cos(ar)];
          if (Lg) b.cylDir('Casquillo', D + 2 * so, p2, d2, Lg, D);
          eps = [ep(1, nm, [0, 0, 0], [0, 0, -1], D / 2), ep(2, nm, [p2[0] + d2[0] * Lg, 0, p2[2] + d2[2] * Lg], d2, D / 2)];
          pn = `Codo ${a} ${P.code} Ø${D}`; desc = `Codo ${a}° ${P.name} Ø${D}`; meta = { R, a, z0: Lg }; break; }
        case 'tee': { const C = D * 0.6 + sock + so, M = C; b.cylX('Cuerpo', D + 2 * so, -C, 2 * C, D - 2 * e); b.cylZ('Derivación', D2 + 2 * so, 0, M, D2 - 2 * e2);
          if (sock) { b.cylX('Casquillo', D + 2 * so + 2, -C, sock, D); b.cylX('Casquillo', D + 2 * so + 2, C - sock, sock, D); b.cylZ('Casquillo', D2 + 2 * so + 2, M - sock, sock, D2); }
          eps = [ep(1, nm, [-C, 0, 0], [-1, 0, 0], D / 2), ep(2, nm, [C, 0, 0], [1, 0, 0], D / 2), ep(3, nm2, [0, 0, M], [0, 0, 1], D2 / 2)];
          pn = `Te ${P.code} Ø${D}${D2 !== D ? `x${D2}` : ''}`; desc = `Te ${D2 !== D ? 'reducida ' : ''}${P.name} Ø${D}${D2 !== D ? ` × Ø${D2}` : ''}`; break; }
        case 'cpl': { const L = P.join === 'groove' ? 50 : 2 * sock + 4;
          if (P.join === 'groove') { b.cylZ('Carcasa del acoplamiento', D + 26, 0, L, D + 2); b.cylZ('Junta', D + 2, 0, L, D - 0.5); for (const s of [1, -1]) b.box('Orejeta del perno', s > 0 ? D / 2 + 8 : -D / 2 - 30, s > 0 ? D / 2 + 30 : -D / 2 - 8, -12, 12, 5, L - 5); }
          else b.cylZ('Manguito', D + 2 * so, 0, L, D);
          eps = [ep(1, nm, [0, 0, 0], [0, 0, -1], D / 2), ep(2, nm, [0, 0, L], [0, 0, 1], D / 2)];
          pn = `${P.join === 'groove' ? 'Acoplamiento ranurado' : 'Manguito'} ${P.code} Ø${D}`; desc = `${P.join === 'groove' ? 'Acoplamiento ranurado rígido (carcasa, junta EPDM y 2 pernos)' : 'Manguito'} ${P.name} Ø${D}`; break; }
        case 'red': { const L = Math.max(30, (D - D2) * 1.5 + 2 * sock); b.revZ('Reducción', [[D / 2 - e, 0], [D / 2 + so, 0], [D / 2 + so, sock + 2], [D2 / 2 + so, L - sock - 2], [D2 / 2 + so, L], [D2 / 2 - e2, L], [D2 / 2 - e2, L - sock - 2], [D / 2 - e, sock + 2]]);
          eps = [ep(1, nm, [0, 0, 0], [0, 0, -1], D / 2), ep(2, nm2, [0, 0, L], [0, 0, 1], D2 / 2)]; pn = `Reducción ${P.code} Ø${D}x${D2}`; desc = `Reducción ${P.name} Ø${D} × Ø${D2}`; break; }
        default: { const L = Math.max(15, sock + 6); b.cylZ('Tapón', D + 2 * so, 0, L, sock ? D : 0); if (sock) b.cylZ('Fondo', D + 2 * so, L - 5, 5);
          eps = [ep(1, nm, [0, 0, 0], [0, 0, -1], D / 2)]; pn = `Tapón ${P.code} Ø${D}`; desc = `Tapón ${P.name} Ø${D}`; }
      }
      void grooves; void e2;
      const d = xdoc('mech', 'xpipe', v, pn, `${desc} · unión ${({ press: 'por prensado', solder: 'soldada por capilaridad / prensado', glue: 'encolada', fusion: 'por termofusión / electrofusión', groove: 'ranurada', 'press-ml': 'por prensado (multicapa)' } as Record<string, string>)[P.join]}`, P.mat, b, eps, P.std);
      (d as PartDoc & { xpipe?: unknown }).xpipe = { sys: P.id, pc, od: D, L: pc === 'pipe' ? num(v, 'L') : 0, ...meta };
      return d; } },
];

// ---------- protección contra incendios ----------
const M6: XItem[] = [
  { id: 'sprinkler', cat: 'mech', grp: 'Protección contra incendios', name: 'Rociador automático',
    fields: [{ k: 'ty', l: 'Tipo', def: 'pend', opts: [['pend', 'Colgante'], ['up', 'Montante'], ['side', 'De pared'], ['conc', 'Oculto']] }, { k: 'K', l: 'Factor K', def: 80, u: 'l/min·bar½', opts: ['57', '80', '115', '161', '202', '242', '363'] }, { k: 'T', l: 'Temperatura', def: 68, u: '°C', opts: ['57', '68', '79', '93', '141'] }, { k: 'con', l: 'Conexión', def: '1/2"', opts: ['1/2"', '3/4"', '1"'] }],
    hint: 'EN 12845: densidad y área de operación según riesgo (OH1 5 mm/min · 72 m²; OH2 5 · 144; OH3 5 · 216; HHP1 7,5 · 260). Cálculo: Herramientas › Hazen-Williams.',
    make: (v) => { resetIds(); const ty = str(v, 'ty'), b = new G(), dir = ty === 'up' ? 1 : -1;
      // el cuerpo sale hacia +Z (montante) o −Z (resto); la rosca entra en la tubería por el lado contrario
      const seg = (name: string, D: number, a: number, len: number, Di = 0) => b.cylZ(name, D, dir > 0 ? a : -(a + len), len, Di);
      b.ext('Rosca', XY(dir > 0 ? -12 : 0), [circ(20)], 12);
      b.ext('Hexágono', XY(dir > 0 ? 0 : -10), [poly(Array.from({ length: 6 }, (_, i) => [14 * Math.cos(i * Math.PI / 3), 14 * Math.sin(i * Math.PI / 3)] as [number, number]))], 10);
      seg('Cuerpo', 16, 10, 10); seg('Bastidor', 26, 20, 30, 18); seg('Ampolla', 5, 20, 26); seg('Deflector', ty === 'side' ? 32 : 28, 50, 2);
      if (ty === 'conc') seg('Placa embellecedora', 80, 8, 3);
      const K = num(v, 'K'), q = K * Math.sqrt(0.5);
      return xdoc('mech', 'sprinkler', v, `Rociador ${ty} K${K} ${v.T}°C`, `Rociador automático ${({ pend: 'colgante', up: 'montante', side: 'de pared', conc: 'oculto' } as Record<string, string>)[ty]} K${K} · ${v.T} °C · ${v.con} · ${q.toFixed(0)} l/min a 0,5 bar`, 'Latón CuZn39Pb3', b, [ep(1, `Rociador ${v.con}`, [0, 0, dir > 0 ? -12 : 12], [0, 0, dir > 0 ? -1 : 1], 10)]); } },

  { id: 'bie', cat: 'mech', grp: 'Protección contra incendios', name: 'BIE (boca de incendio equipada)',
    fields: [{ k: 'ty', l: 'Tipo', def: '25', opts: [['25', 'BIE 25 mm (manguera semirrígida)'], ['45', 'BIE 45 mm (manguera plana)']] }, { k: 'L', l: 'Longitud de manguera', def: 20, u: 'm', opts: ['15', '20', '30'] }, { k: 'mount', l: 'Montaje', def: 'superficie', opts: ['superficie', 'empotrada'] }],
    hint: 'RIPCI (RD 513/2017) / EN 671: BIE 25 → 1,6 l/s a 2 bar; BIE 45 → 3,3 l/s a 2 bar; presión dinámica en punta 2–5 bar; 1 h de autonomía (2 BIE).',
    make: (v) => { resetIds(); const b45 = v.ty === '45', b = new G(), W = b45 ? 700 : 750, H = b45 ? 850 : 750, P = b45 ? 260 : 300;
      b.box('Armario', -W / 2, W / 2, 0, P, 0, H); b.box('Interior', -W / 2 + 1.2, W / 2 - 1.2, 1.2, P + 1, 1.2, H - 1.2, 'cut');
      b.box('Puerta con visor', -W / 2, W / 2, P, P + 2, 0, H); b.box('Visor', -W / 2 + 60, W / 2 - 60, P - 1, P + 3, 80, H - 80, 'cut');
      if (b45) { b.box('Devanadera plegable (manguera plana)', -W / 2 + 60, W / 2 - 60, 40, P - 40, H * 0.35, H - 60); b.box('Hueco', -W / 2 + 63, W / 2 - 63, 43, P - 37, H * 0.35 + 3, H - 63, 'cut'); }
      else { for (const y of [30, 30 + P * 0.4]) b.cylY('Disco de la devanadera', H * 0.75, y, 3, 0, 0, H / 2); b.cylY('Tambor', H * 0.3, 30, P * 0.4, H * 0.3 - 6, 0, H / 2); }
      b.cylY('Válvula de cierre', 50, 10, 90, 0, -W / 2 + 80, 90); b.cylZ('Entrada', b45 ? 60.3 : 42.4, -80, 90, b45 ? 52 : 36, -W / 2 + 80, P / 2);
      b.cylY('Manómetro', 50, 10, 40, 0, -W / 2 + 80, 170);
      const dn = b45 ? 50 : 32, od = b45 ? 60.3 : 42.4;
      return xdoc('mech', 'bie', v, `BIE ${v.ty} ${v.L}m ${v.mount}`, `Boca de incendio equipada ${v.ty} mm (EN 671-${b45 ? 2 : 1}) · manguera ${v.L} m · armario ${W}×${H}×${P} ${v.mount} · entrada DN${dn}`, 'Acero S275JR', b, [ep(1, `Tubo DN${dn}`, [-W / 2 + 80, P / 2, -80], [0, 0, -1], od / 2)]); } },

  { id: 'hydrant', cat: 'mech', grp: 'Protección contra incendios', name: 'Hidrante / columna seca',
    fields: [{ k: 'ty', l: 'Tipo', def: 'col', opts: [['col', 'Hidrante de columna (EN 14384)'], ['arq', 'Hidrante de arqueta (EN 14339)'], ['cs', 'Toma de columna seca (fachada)']] }, { k: 'dn', l: 'DN', def: 100, opts: ['80', '100', '150'] }],
    hint: 'Hidrantes: caudal 500 l/min (DN80) a 1000 l/min (DN100) durante 2 h a 1 bar; columna seca: toma de fachada 2×70 mm con racores Barcelona.',
    make: (v) => { resetIds(); const ty = str(v, 'ty'), dn = num(v, 'dn'), b = new G(), od = ({ 80: 88.9, 100: 114.3, 150: 168.3 } as Record<number, number>)[dn] ?? 114.3;
      const fd = flangeDims({ kind: 'flange', norm: 'EN', size: String(dn), rating: 16, material: '', flType: '11' } as PipeSpec)!; let eps: EPoint[];
      if (ty === 'col') { b.ext('Brida de base', XY(0), [circ(fd.D)], fd.tf); b.cylZ('Fuste', od * 1.4, fd.tf, 750); b.cylZ('Cabeza', od * 1.6, 750, 120); b.revZ('Capuchón', [[0, 870], [od * 0.8, 870], [od * 0.5, 940], [0, 950]]);
        for (const [a, d] of [[0, 70], [180, 70], [90, 100]] as const) { const r = a * Math.PI / 180; b.cylDir(`Salida ${d} mm`, d + 20, [Math.cos(r) * od * 0.6, Math.sin(r) * od * 0.6, 810], [Math.cos(r), Math.sin(r), 0], 80); }
        eps = [ep(1, `Cara brida DN${dn} PN16`, [0, 0, 0], [0, 0, -1], fd.D / 2)]; }
      else if (ty === 'arq') { b.box('Tapa', -300, 300, -250, 250, 500, 515); b.cylZ('Válvula', od * 1.5, 20, 300); b.cylDir('Salida 100 mm', 120, [0, 0, 320], [0, 0, 1], 100);
        eps = [ep(1, `Tubo DN${dn}`, [0, 0, 20], [0, 0, -1], od / 2)]; }
      else { b.box('Armario de fachada', -300, 300, 0, 250, 0, 400); b.box('Hueco', -290, 290, 10, 251, 10, 390, 'cut'); for (const x of [-120, 120]) b.cylY('Racor 70 mm', 90, 30, 160, 0, x, 200); b.cylX('Colector', 90, -200, 400, 0, 80, 200);
        eps = [ep(1, 'Tubo DN80', [0, 80, -0], [0, 0, -1], 44.5)]; b.cylZ('Subida', 88.9, 0, 200, 80, 0, 80); }
      return xdoc('mech', 'hydrant', v, `${ty === 'cs' ? 'Columna seca' : 'Hidrante'} ${ty} DN${dn}`, ty === 'col' ? `Hidrante de columna seca DN${dn} (EN 14384) con salidas 2×70 + 1×100 mm` : ty === 'arq' ? `Hidrante bajo nivel de suelo en arqueta DN${dn} (EN 14339)` : 'Toma de alimentación de columna seca en fachada 2×70 mm (UNE 23400) con armario', 'Fundición gris GJL-250', b, eps); } },

  { id: 'alarmvalve', cat: 'mech', grp: 'Protección contra incendios', name: 'Puesto de control (válvula de alarma)', takes: 'pipe',
    fields: [{ k: 'ty', l: 'Tipo', def: 'wet', opts: [['wet', 'Húmedo'], ['dry', 'Seco'], ['pre', 'Preacción'], ['del', 'Diluvio']] }, { k: 'dn', l: 'DN', def: 150, opts: ['80', '100', '150', '200'] }],
    hint: 'EN 12259-2/3: válvula de alarma con trim (manómetros, presostato, campana hidráulica, drenaje y prueba).',
    make: (v) => { resetIds(); const dn = num(v, 'dn'), b = new G(), vv: XV = { norm: 'EN', size: String(dn), rat: '16', ends: 'fl' }, L = Math.round(look(EN_S1, dn) * 0.75), OD = odOf(vv);
      const { eps } = ends(b, vv, L); b.revZ('Cuerpo', [[0, 0], [OD * 0.6, 0], [OD * 0.6, L * 0.2], [OD * 0.85, L * 0.35], [OD * 0.85, L * 0.65], [OD * 0.6, L * 0.8], [OD * 0.6, L], [0, L]]); b.cylZ('Paso', OD * 0.8, -1, L + 2, 0, 0, 0, 'cut');
      b.box('Tapa de inspección', -OD * 0.5, OD * 0.5, OD * 0.7, OD * 0.85, L * 0.3, L * 0.7);
      b.cylX('Trim (tubería)', 33.7, OD * 0.6, 220, 27, 0, L * 0.5); b.cylZ('Colector del trim', 33.7, L * 0.1, L * 0.8, 27, OD * 0.6 + 220, 0);
      for (const z of [L * 0.15, L * 0.85]) b.cylY('Manómetro', 100, 20, 40, 0, OD * 0.6 + 220, z);
      b.box('Presostato de alarma', OD * 0.6 + 180, OD * 0.6 + 260, -40, 40, L * 0.45, L * 0.55);
      if (v.ty !== 'wet') b.box('Actuador / cámara de aire', -OD * 0.7, -OD * 0.6 - 140, -80, 80, L * 0.3, L * 0.7);
      return xdoc('mech', 'alarmvalve', v, `Puesto de control ${v.ty} DN${dn}`, `Puesto de control de rociadores ${({ wet: 'húmedo', dry: 'seco', pre: 'de preacción', del: 'de diluvio' } as Record<string, string>)[str(v, 'ty')]} DN${dn} PN16 con trim completo (EN 12259)`, 'Fundición gris GJL-250', b, eps); } },
];

export const MECH_X: XItem[] = [...M1, ...M2, ...M3, ...M4, ...M5, ...M6];
void rpoly;
