// Catálogo paramétrico ampliado (HVAC y Mecánica): cada elemento declara sus campos y genera su pieza
// con ePoints que se unen solos a conductos y tuberías del mismo tamaño. Eje de la pieza: Z.
import { newDoc, type PartDoc, type SkEntity, type V3, type Feature } from './doc';
import { B, XY, XZ, YZ, custom, rect, circ, poly, resetIds, f1, makeHvacPart, type HvacSpec } from './hvac';
import type { EPoint, Mouth } from './epoints';

export type XV = Record<string, number | string>;
export type XOpt = string | [string, string];
export interface XField {
  k: string; l: string; def: number | string; u?: string;
  opts?: XOpt[] | ((v: XV) => XOpt[]);
  min?: number; max?: number; step?: number;
  show?: (v: XV) => boolean;
}
export interface XItem {
  id: string; cat: 'hvac' | 'mech'; grp: string; name: string; fields: XField[];
  /** pieza principal y, opcionalmente, piezas que se colocan con ella (aislamiento, revestimiento…) */
  make: (v: XV) => PartDoc | PartDoc[];
  hint?: string;
  /** campos que toma de la boca de referencia: sección HVAC o tubería */
  takes?: 'duct' | 'pipe';
}

// ---------- utilidades geométricas ----------
const r3 = (x: number) => Math.round(x * 1000) / 1000;
const AX = (): SkEntity => ({ id: 'ax', type: 'line', a: ['0', '-10'], b: ['0', '10'], construction: true } as SkEntity);
export const rpoly = (w: number, h: number, ang: number, cx = 0, cy = 0): SkEntity => {
  const a = (ang * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
  return poly(([[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]] as [number, number][]).map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]));
};
type Op = 'join' | 'cut';
export class G extends B {
  /** caja alineada con los ejes */
  box(name: string, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, op: Op = 'join') {
    this.ext(name, XY(z0), [rect(Math.abs(x1 - x0), Math.abs(y1 - y0), (x0 + x1) / 2, (y0 + y1) / 2)], z1 - z0, op);
  }
  /** caja hueca (paredes de espesor t; abierta por los extremos Z si open) */
  shell(name: string, W: number, H: number, z0: number, L: number, t: number, cx = 0, cy = 0) {
    this.ext(name, XY(z0), [rect(W, H, cx, cy), rect(W - 2 * t, H - 2 * t, cx, cy)], L);
  }
  cylZ(name: string, D: number, z0: number, L: number, Di = 0, cx = 0, cy = 0, op: Op = 'join') {
    this.ext(name, XY(z0), Di > 0 ? [circ(D, cx, cy), circ(Di, cx, cy)] : [circ(D, cx, cy)], L, op);
  }
  /** cilindro según X desde x0 (centro en y, z) */
  cylX(name: string, D: number, x0: number, L: number, Di = 0, y = 0, z = 0, op: Op = 'join') {
    this.ext(name, YZ(x0), Di > 0 ? [circ(D, y, z), circ(Di, y, z)] : [circ(D, y, z)], L, op);
  }
  /** cilindro según Y desde y0 (centro en x, z) */
  cylY(name: string, D: number, y0: number, L: number, Di = 0, x = 0, z = 0, op: Op = 'join') {
    this.ext(name, custom([0, y0, 0], [0, 1, 0], [1, 0, 0], 'Plano Y'), Di > 0 ? [circ(D, x, -z), circ(Di, x, -z)] : [circ(D, x, -z)], L, op);
  }
  /** prisma de perfil (y, z) extruido según X desde x0 */
  prismX(name: string, pts: [number, number][], x0: number, L: number, op: Op = 'join') { this.ext(name, YZ(x0), [poly(pts)], L, op); }
  /** prisma de perfil (x, z) extruido según Y desde y0 */
  prismY(name: string, pts: [number, number][], y0: number, L: number, op: Op = 'join') { this.ext(name, custom([0, y0, 0], [0, 1, 0], [1, 0, 0], 'Plano Y'), [poly(pts.map(([x, z]) => [x, -z]))], L, op); }
  /** sólido de revolución alrededor de Z: perfil (r, z) */
  revZ(name: string, pts: [number, number][], op: Op = 'join') { this.rev(name, XZ(), [poly(pts), AX()], 'ax', 360, op); }
  /** cilindro inclinado: base en p, dirección d (unitaria) */
  cylDir(name: string, D: number, p: V3, d: V3, L: number, Di = 0, op: Op = 'join') {
    const x: V3 = Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [-d[1], d[0], 0];
    const n = Math.hypot(...x); const xd = x.map((c) => c / n) as V3;
    // xDir ⟂ d
    const k = xd[0] * d[0] + xd[1] * d[1] + xd[2] * d[2]; const xo = xd.map((c, i) => c - k * d[i]) as V3; const m = Math.hypot(...xo) || 1;
    this.ext(name, custom(p.map(r3) as V3, d.map(r3) as V3, xo.map((c) => r3(c / m)) as V3, 'Plano'), Di > 0 ? [circ(D), circ(Di)] : [circ(D)], L, op);
  }
  /** codo de tubo: sección en el plano XY a la altura z0 (centro cx), girando ang° alrededor del eje paralelo a Y en x = cx + R */
  bend(name: string, D: number, Di: number, R: number, ang: number, z0 = 0, cx = 0) {
    const s = this.sketch(`${name} (boceto)`, XY(z0), [circ(D, cx), ...(Di > 0 ? [circ(Di, cx)] : []), { id: 'ax', type: 'line', a: [f1(cx + R), '-10'], b: [f1(cx + R), '10'], construction: true } as SkEntity]);
    this.f.push({ id: `rv${this.f.length}`, name, type: 'revolve', profile: s, axis: 'ax', angle: `${ang} deg`, op: 'join' } as Feature);
  }
}

// ---------- ePoints ----------
export const ep = (n: number, name: string, point: V3, dir: V3, radius: number, mouth?: Mouth): EPoint =>
  ({ id: `ep${n}`, name, kind: 'insert', point: point.map(r3) as V3, dir: dir.map(r3) as V3, radius: r3(radius), ...(mouth ? { mouth: { ...mouth, xdir: mouth.xdir.map(r3) as V3 } } : {}) });
/** boca de conducto (se une a conductos de la misma sección) */
export const duct = (n: number, sh: string, W: number, H: number, D: number, point: V3, dir: V3, xdir: V3 = [1, 0, 0]): EPoint =>
  sh === 'round' ? ep(n, `Conducto Ø${Math.round(D)}`, point, dir, D / 2, { shape: 'round', W: D, H: D, D, xdir })
    : ep(n, `Conducto ${Math.round(W)}×${Math.round(H)}`, point, dir, Math.max(W, H) / 2, { shape: 'rect', W, H, D: 0, xdir });

export function xdoc(cat: 'hvac' | 'mech', id: string, v: XV, pn: string, desc: string, mat: string, b: B, eps: EPoint[], std = ''): PartDoc {
  const d = newDoc();
  d.iProperties = { partNumber: pn, description: desc, designer: cat === 'hvac' ? 'Centro de contenido · HVAC' : 'Centro de contenido · Tubería', material: mat, revision: '', project: '', stockNumber: std } as PartDoc['iProperties'];
  d.features = b.f; d.epoints = eps;
  (d as PartDoc & { catxSpec?: { id: string; v: XV } }).catxSpec = { id, v: { ...v } };
  return d;
}
export const num = (v: XV, k: string) => Number(v[k]);
export const str = (v: XV, k: string) => String(v[k]);
const GALV = 'Acero galvanizado DX51D+Z275', ALU = 'Aluminio EN AW-3003', INOX = 'Acero inoxidable 1.4301 (conducto)';
const SH: XOpt[] = [['rect', 'Rectangular'], ['round', 'Circular']];
const WHD = (W = 400, H = 300, D = 250, rectOnly = false): XField[] => [
  ...(rectOnly ? [] : [{ k: 'sh', l: 'Sección', def: 'rect', opts: SH }]),
  { k: 'W', l: 'Anchura', def: W, u: 'mm', min: 100, max: 3000, step: 50, show: (v: XV) => rectOnly || v.sh !== 'round' },
  { k: 'H', l: 'Altura', def: H, u: 'mm', min: 100, max: 3000, step: 50, show: (v: XV) => rectOnly || v.sh !== 'round' },
  { k: 'D', l: 'Diámetro', def: D, u: 'mm', min: 80, max: 2000, step: 5, show: (v: XV) => !rectOnly && v.sh === 'round' },
];
const DN_ROUND = [100, 125, 150, 160, 200, 250, 315, 355, 400, 450, 500, 560, 630];
const sz = (v: XV) => (v.sh === 'round' ? `Ø${v.D}` : `${v.W}×${v.H}`);
const BIG = (v: XV) => (v.sh === 'round' ? num(v, 'D') : Math.max(num(v, 'W'), num(v, 'H')));

/** ángulo sexagesimal → rad */
const rad = (a: number) => (a * Math.PI) / 180;

// =====================================================================================
//                                      HVAC
// =====================================================================================
const H1: XItem[] = [
  { id: 'difflin', cat: 'hvac', grp: 'Difusión', name: 'Difusor lineal de ranuras', takes: 'duct',
    fields: [{ k: 'n', l: 'Ranuras', def: 2, min: 1, max: 6, step: 1 }, { k: 'L', l: 'Longitud', def: 1200, u: 'mm', min: 300, max: 3000, step: 100 }, { k: 's', l: 'Ancho de ranura', def: 20, u: 'mm', opts: ['15', '20', '25'] }, { k: 'D', l: 'Boca del plenum', def: 160, u: 'mm', opts: DN_ROUND.slice(0, 7).map(String) }],
    hint: 'Caudal orientativo 40–90 m³/h por metro y ranura (NC 30).',
    make: (v) => { resetIds(); const n = num(v, 'n'), L = num(v, 'L'), s = num(v, 's'), D = num(v, 'D'), b = new G();
      const Wf = n * s + (n - 1) * 8 + 40, Hp = Math.max(D + 60, 160);
      b.box('Marco frontal', -L / 2, L / 2, -Wf / 2, Wf / 2, 0, 3);
      const x0 = -(n * s + (n - 1) * 8) / 2 + s / 2;
      b.ext('Ranuras', XY(-1), Array.from({ length: n }, (_, i) => rect(L - 40, s, 0, x0 + i * (s + 8))), 5, 'cut');
      b.ext('Deflectores', YZ(-L / 2 + 20), Array.from({ length: n }, (_, i) => rpoly(s * 0.7, 1.2, 60 * (i % 2 ? 1 : -1), x0 + i * (s + 8), 10)), L - 40);
      b.box('Plenum', -L / 2 + 5, L / 2 - 5, -Wf / 2 + 5, Wf / 2 - 5, 3, 3 + Hp); b.box('Hueco del plenum', -L / 2 + 6, L / 2 - 6, -Wf / 2 + 6, Wf / 2 - 6, 3, 2.2 + Hp, 'cut');
      b.cylZ('Boca', D + 1.2, 3 + Hp, 60, D);
      const Q = Math.round(60 * n * L / 1000);
      return xdoc('hvac', 'difflin', v, `Difusor lineal ${n}R${s} L${L} Ø${D}`, `Difusor lineal de ${n} ranura(s) de ${s} mm · L ${L} · plenum con boca Ø${D} · ≈${Q} m³/h (orientativo)`, ALU, b, [duct(1, 'round', D, D, D, [0, 0, 3 + Hp + 60], [0, 0, 1])]); } },

  { id: 'swirl', cat: 'hvac', grp: 'Difusión', name: 'Difusor rotacional (swirl)', takes: 'duct',
    fields: [{ k: 'P', l: 'Placa', def: 600, u: 'mm', opts: ['400', '500', '600', '625', '825'] }, { k: 'D', l: 'Boca del plenum', def: 250, u: 'mm', opts: DN_ROUND.slice(0, 8).map(String) }, { k: 'n', l: 'Ranuras', def: 24, min: 8, max: 72, step: 4 }],
    hint: 'Inducción alta: apto para alturas 2,6–4 m. Caudal orientativo P600: 250–700 m³/h.',
    make: (v) => { resetIds(); const P = num(v, 'P'), D = num(v, 'D'), n = num(v, 'n'), b = new G();
      b.box('Placa frontal', -P / 2, P / 2, -P / 2, P / 2, 0, 2);
      const sl: SkEntity[] = []; const Ls = P * 0.13, r1 = P * 0.18, r2 = P * 0.38;
      for (let k = 0; k < n; k++) { const a = (360 * k) / n, rr = k % 2 ? r2 : r1, cx = rr * Math.cos(rad(a)), cy = rr * Math.sin(rad(a)); sl.push(rpoly(Ls, 8, a + 70, cx, cy)); }
      b.ext('Ranuras radiales', XY(-1), sl, 4, 'cut');
      const Pp = P - 40, Hp = D + 80;
      b.box('Plenum', -Pp / 2, Pp / 2, -Pp / 2, Pp / 2, 2, 2 + Hp); b.box('Hueco del plenum', -Pp / 2 + 0.8, Pp / 2 - 0.8, -Pp / 2 + 0.8, Pp / 2 - 0.8, 2, 2 + Hp - 0.8, 'cut');
      b.cylX('Boca lateral', D + 1.2, Pp / 2 - 1, 61, D, 0, 2 + Hp / 2); b.cylX('Paso de la boca', D, Pp / 2 - 2, 4, 0, 0, 2 + Hp / 2, 'cut');
      return xdoc('hvac', 'swirl', v, `Difusor rotacional ${P} Ø${D} ${n}R`, `Difusor rotacional ${P}×${P} con ${n} ranuras radiales · plenum con boca lateral Ø${D}`, GALV, b, [duct(1, 'round', D, D, D, [Pp / 2 + 60, 0, 2 + Hp / 2], [1, 0, 0], [0, 1, 0])]); } },

  { id: 'nozzle', cat: 'hvac', grp: 'Difusión', name: 'Tobera de largo alcance', takes: 'duct',
    fields: [{ k: 'D', l: 'Diámetro de conexión', def: 200, u: 'mm', opts: ['100', '125', '160', '200', '250', '315', '400'] }, { k: 'tilt', l: 'Orientable ±30°', def: 'sí', opts: ['sí', 'no'] }],
    hint: 'Alcance orientativo 10–30 m; velocidad de salida 5–12 m/s.',
    make: (v) => { resetIds(); const D = num(v, 'D'), b = new G(), Do = D * 0.55, L = D * 1.1;
      // la boca de salida en z = 0 y la conexión al conducto en z = L
      b.revZ('Tobera', [[Do / 2, 0], [Do / 2 + 2, 0], [D / 2 + 2, L * 0.75], [D / 2 + 2, L], [D / 2, L], [D / 2, L * 0.77], [Do / 2, 2]]);
      b.revZ('Rótula', [[D / 2 + 2, L * 0.55], [D / 2 + 14, L * 0.62], [D / 2 + 14, L * 0.8], [D / 2 + 2, L * 0.82]]);
      b.revZ('Brida de montaje', [[D / 2 + 2, L - 4], [D / 2 + 30, L - 4], [D / 2 + 30, L], [D / 2 + 2, L]]);
      return xdoc('hvac', 'nozzle', v, `Tobera Ø${D}`, `Tobera de largo alcance Ø${D} (salida Ø${Math.round(Do)})${v.tilt === 'sí' ? ' orientable ±30°' : ''}`, ALU, b, [duct(1, 'round', D, D, D, [0, 0, L], [0, 0, 1])]); } },

  { id: 'displ', cat: 'hvac', grp: 'Difusión', name: 'Difusor de desplazamiento', takes: 'duct',
    fields: [{ k: 'f', l: 'Forma', def: 'semi', opts: [['circ', 'Circular (exento)'], ['semi', 'Semicircular (mural)'], ['rect', 'Rectangular (mural)']] }, { k: 'Dd', l: 'Diámetro / anchura', def: 500, u: 'mm', min: 300, max: 1200, step: 50 }, { k: 'Hd', l: 'Altura', def: 1000, u: 'mm', min: 500, max: 2500, step: 100 }, { k: 'D', l: 'Boca superior', def: 250, u: 'mm', opts: DN_ROUND.slice(0, 8).map(String) }],
    hint: 'Velocidad frontal ≤ 0,25 m/s para zona ocupada (impulsión 2–3 K bajo ambiente).',
    make: (v) => { resetIds(); const f = str(v, 'f'), Dd = num(v, 'Dd'), Hd = num(v, 'Hd'), D = num(v, 'D'), b = new G(), t = 1.5;
      if (f === 'circ') { b.cylZ('Cuerpo perforado', Dd, 0, Hd, Dd - 2 * t); b.cylZ('Base', Dd, 0, 3); }
      else if (f === 'semi') {
        const N = 24, out: [number, number][] = [], inn: [number, number][] = [];
        for (let i = 0; i <= N; i++) { const a = Math.PI * i / N; out.push([Dd / 2 * Math.cos(a), Dd / 2 * Math.sin(a)]); inn.unshift([(Dd / 2 - t) * Math.cos(a), (Dd / 2 - t) * Math.sin(a)]); }
        b.ext('Cuerpo perforado', XY(), [poly([...out, ...inn])], Hd); b.ext('Base', XY(), [poly(out)], 3);
      } else { b.box('Cuerpo perforado', -Dd / 2, Dd / 2, 0, Dd * 0.4, 0, Hd); b.box('Interior', -Dd / 2 + t, Dd / 2 - t, 0, Dd * 0.4 - t, 3, Hd - t, 'cut'); }
      const cy = f === 'circ' ? 0 : f === 'semi' ? Dd / 4 : Dd * 0.2;
      if (f !== 'rect') b.ext('Tapa superior', XY(Hd - 3), [f === 'circ' ? circ(Dd) : poly(Array.from({ length: 25 }, (_, i) => [Dd / 2 * Math.cos(Math.PI * i / 24), Dd / 2 * Math.sin(Math.PI * i / 24)] as [number, number]))], 3);
      b.cylZ('Boca', D + 1.2, Hd, 80, D, 0, cy);
      const A = f === 'circ' ? Math.PI * Dd * Hd : f === 'semi' ? Math.PI * Dd / 2 * Hd : Dd * Hd, Q = Math.round(0.25 * A / 1e6 * 3600);
      return xdoc('hvac', 'displ', v, `Difusor desplazamiento ${f} ${Dd}×${Hd} Ø${D}`, `Difusor de desplazamiento ${f === 'circ' ? 'circular' : f === 'semi' ? 'semicircular' : 'rectangular'} ${Dd}×${Hd} · boca Ø${D} · ≤${Q} m³/h a 0,25 m/s frontal`, GALV, b, [duct(1, 'round', D, D, D, [0, cy, Hd + 80], [0, 0, 1])]); } },

  { id: 'cbeam', cat: 'hvac', grp: 'Difusión', name: 'Viga fría', takes: 'duct',
    fields: [{ k: 'ty', l: 'Tipo', def: 'act', opts: [['act', 'Activa (con aire primario)'], ['pas', 'Pasiva']] }, { k: 'L', l: 'Longitud', def: 2400, u: 'mm', min: 1200, max: 3600, step: 300 }, { k: 'W', l: 'Anchura', def: 600, u: 'mm', opts: ['300', '600'] }, { k: 'D', l: 'Boca de aire primario', def: 125, u: 'mm', opts: ['100', '125', '160'] }],
    hint: 'Potencia frigorífica orientativa: activa 250–350 W/m, pasiva 150–250 W/m (ΔT 8 K). Conexiones de agua Cu Ø15.',
    make: (v) => { resetIds(); const act = v.ty === 'act', L = num(v, 'L'), W = num(v, 'W'), D = num(v, 'D'), Hb = act ? 210 : 280, b = new G();
      b.box('Carcasa', -W / 2, W / 2, -L / 2, L / 2, 0, Hb); b.box('Interior', -W / 2 + 1, W / 2 - 1, -L / 2 + 1, L / 2 - 1, 0, Hb - 1, 'cut');
      for (let k = 0; k < 4; k++) b.cylY('Tubo de la batería', 15, -L / 2 + 60, L - 120, 13, -W / 2 + 100 + (k * (W - 200)) / 3, Hb * 0.6);
      b.box('Placa perforada', -W / 2 + 1, W / 2 - 1, -L / 2 + 1, L / 2 - 1, 0, 1.5);
      if (act) b.cylZ('Boca de aire primario', D + 1.2, Hb, 60, D, 0, -L / 2 + 150);
      for (const [i, x] of [[0, -40], [1, 40]] as const) { void i; b.cylY(`Conexión de agua ${x < 0 ? 'impulsión' : 'retorno'}`, 15, L / 2 - 1, 80, 13, x, Hb * 0.6); }
      const eps = [ep(2, 'Tubo Cu Ø15', [-40, L / 2 + 79, Hb * 0.6], [0, 1, 0], 7.5), ep(3, 'Tubo Cu Ø15', [40, L / 2 + 79, Hb * 0.6], [0, 1, 0], 7.5)];
      if (act) eps.unshift(duct(1, 'round', D, D, D, [0, -L / 2 + 150, Hb + 60], [0, 0, 1]));
      const P = Math.round((act ? 300 : 200) * L / 1000);
      return xdoc('hvac', 'cbeam', v, `Viga fría ${act ? 'activa' : 'pasiva'} ${W}×${L}`, `Viga fría ${act ? `activa con aire primario Ø${D}` : 'pasiva'} ${W}×${L}×${Hb} · ≈${P} W frío (orientativo) · agua Cu Ø15`, GALV, b, eps); } },

  // ---------- rejillas y bocas ----------
  { id: 'louver', cat: 'hvac', grp: 'Rejillas y bocas', name: 'Rejilla de toma exterior (antilluvia)', takes: 'duct',
    fields: [...WHD(600, 400, 0, true), { k: 'P', l: 'Profundidad', def: 100, u: 'mm', opts: ['50', '100', '150'] }, { k: 'p', l: 'Paso de lamas', def: 50, u: 'mm', opts: ['25', '50', '75'] }],
    hint: 'Velocidad frontal ≤ 2,5 m/s (clase A EN 13030 con lama de 100 mm).',
    make: (v) => { resetIds(); const W = num(v, 'W'), H = num(v, 'H'), P = num(v, 'P'), p = num(v, 'p'), b = new G(), fr = 40;
      b.ext('Marco', XY(), [rect(W + 2 * fr, H + 2 * fr), rect(W, H)], 5);
      b.ext('Cerco', XY(), [rect(W + 4, H + 4), rect(W, H)], P);
      const n = Math.max(2, Math.floor(H / p)), bl: SkEntity[] = [];
      for (let i = 0; i < n; i++) { const y = -H / 2 + p * (i + 0.5); bl.push(poly([[y - p * 0.45, 3], [y - p * 0.45 + 1.5, 3], [y + p * 0.45 + 1.5, P - 3], [y + p * 0.45, P - 3]])); }
      b.ext('Lamas antilluvia', YZ(-W / 2), bl, W);
      b.ext('Malla antipájaros', XY(P - 2), [rect(W, H), rect(W - 6, H - 6)], 2);
      const Q = Math.round(2.5 * W * H / 1e6 * 0.5 * 3600);
      return xdoc('hvac', 'louver', v, `Rejilla toma exterior ${W}×${H} P${P}`, `Rejilla de toma de aire exterior antilluvia ${W}×${H} · lamas de ${P} mm a paso ${p} · malla antipájaros · ≈${Q} m³/h a 2,5 m/s`, ALU, b, [duct(1, 'rect', W, H, 0, [0, 0, P], [0, 0, 1])]); } },

  { id: 'floorgr', cat: 'hvac', grp: 'Rejillas y bocas', name: 'Rejilla de suelo', takes: 'duct',
    fields: [{ k: 'W', l: 'Longitud', def: 1000, u: 'mm', min: 300, max: 3000, step: 100 }, { k: 'H', l: 'Anchura', def: 150, u: 'mm', opts: ['100', '150', '200', '250', '300'] }, { k: 'D', l: 'Boca', def: 160, u: 'mm', opts: DN_ROUND.slice(0, 6).map(String) }],
    hint: 'Barras transitables; caudal orientativo 150–250 m³/h por metro (ancho 150).',
    make: (v) => { resetIds(); const W = num(v, 'W'), H = num(v, 'H'), D = num(v, 'D'), b = new G(), fr = 15;
      b.ext('Marco', XY(), [rect(W + 2 * fr, H + 2 * fr), rect(W, H)], 4);
      const n = Math.floor(W / 12); b.ext('Barras', XY(), Array.from({ length: n }, (_, i) => rect(4, H, -W / 2 + (i + 0.5) * (W / n), 0)), 20);
      b.box('Caja de montaje', -W / 2 - 2, W / 2 + 2, -H / 2 - 2, H / 2 + 2, 4, 4 + D + 40); b.box('Hueco', -W / 2, W / 2, -H / 2, H / 2, 4, 3 + D + 40, 'cut');
      b.cylY('Boca lateral', D + 1.2, H / 2 + 1, 60, D, 0, 4 + (D + 40) / 2);
      return xdoc('hvac', 'floorgr', v, `Rejilla de suelo ${W}×${H} Ø${D}`, `Rejilla de suelo de barras ${W}×${H} con caja de montaje y boca lateral Ø${D}`, ALU, b, [duct(1, 'round', D, D, D, [0, H / 2 + 61, 4 + (D + 40) / 2], [0, 1, 0])]); } },

  { id: 'extvalve', cat: 'hvac', grp: 'Rejillas y bocas', name: 'Boca de extracción (válvula de disco)', takes: 'duct',
    fields: [{ k: 'D', l: 'Diámetro', def: 125, u: 'mm', opts: ['80', '100', '125', '160', '200'] }, { k: 'm', l: 'Material', def: 'chapa', opts: [['chapa', 'Acero lacado'], ['pp', 'Polipropileno']] }],
    hint: 'Caudal orientativo Ø125: 15–90 m³/h (regulación girando el disco central).',
    make: (v) => { resetIds(); const D = num(v, 'D'), b = new G();
      b.revZ('Aro y collarín', [[D / 2 + 30, 0], [D / 2 + 30, 6], [D / 2 + 1, 10], [D / 2 + 1, 45], [D / 2 - 0.5, 45], [D / 2 - 0.5, 6], [D / 2 - 6, 2], [D / 2 - 6, 0]]);
      b.revZ('Disco central', [[0, -12], [D * 0.42, -12], [D * 0.42, -9], [D * 0.12, -4], [D * 0.06, 10], [0, 10]]);
      b.cylZ('Vástago', 8, 10, 30);
      b.ext('Puente', XY(38), [rect(D - 2, 8)], 3);
      return xdoc('hvac', 'extvalve', v, `Boca de extracción Ø${D}`, `Boca de extracción tipo válvula de disco Ø${D} regulable`, v.m === 'pp' ? 'PVC' : 'Acero S275JR', b, [duct(1, 'round', D, D, D, [0, 0, 45], [0, 0, 1])]); } },
];

// ---------- regulación ----------
const H2: XItem[] = [
  { id: 'vav', cat: 'hvac', grp: 'Regulación', name: 'Caja VAV / CAV', takes: 'duct',
    fields: [{ k: 'ty', l: 'Tipo', def: 'vav', opts: [['vav', 'VAV (regulador electrónico)'], ['cav', 'CAV (regulador mecánico)']] }, { k: 'D', l: 'Diámetro de entrada', def: 200, u: 'mm', opts: ['100', '125', '160', '200', '250', '315', '400'] }, { k: 'out', l: 'Salida', def: 'rect', opts: [['rect', 'Rectangular (caja atenuadora)'], ['round', 'Circular']] }],
    hint: 'Rangos orientativos (m³/h): Ø100 30–300 · Ø125 50–450 · Ø160 80–750 · Ø200 120–1200 · Ø250 200–1900 · Ø315 300–3000 · Ø400 500–4800. Selección: Herramientas HVAC › Selección VAV/difusores.',
    make: (v) => { resetIds(); const D = num(v, 'D'), vav = v.ty === 'vav', rr = v.out === 'rect', b = new G(), t = 0.8;
      const L1 = Math.max(300, D * 1.5);
      b.cylZ('Cuerpo regulador', D + 2 * t, 0, L1, D);
      b.ext('Clapeta', custom([0, 0, L1 * 0.55], [0, Math.sin(rad(35)), Math.cos(rad(35))], [1, 0, 0], 'Clapeta'), [circ(D - 2)], 2, 'join', 'symmetric');
      b.ext('Sonda de presión', XY(80), [rect(D - 2, 10), rect(10, D - 2)], 10);
      b.ext('Sonda (núcleo)', XY(80), [rect(D - 6, 6)], 10, 'cut');
      if (vav) { b.box('Regulador y actuador', D / 2 + t, D / 2 + t + 90, -60, 60, L1 * 0.55 - 70, L1 * 0.55 + 70); }
      else b.revZ('Fuelle del regulador', [[D / 2 - 18, L1 * 0.3], [D / 2, L1 * 0.3], [D / 2, L1 * 0.35], [D / 2 - 18, L1 * 0.35]]);
      let W2 = 0, H2 = 0, L = L1;
      if (rr) { W2 = Math.round((D * 1.8) / 50) * 50; H2 = Math.max(150, Math.round((D * 0.9) / 50) * 50); const Lb = 600;
        b.box('Caja atenuadora', -W2 / 2 - t, W2 / 2 + t, -H2 / 2 - t, H2 / 2 + t, L1, L1 + Lb); b.box('Interior', -W2 / 2, W2 / 2, -H2 / 2, H2 / 2, L1 + t, L1 + Lb + 1, 'cut');
        b.cylZ('Paso de entrada', D, L1 - 1, t + 2, 0, 0, 0, 'cut'); L = L1 + Lb; }
      const eps = [duct(1, 'round', D, D, D, [0, 0, 0], [0, 0, -1]), rr ? duct(2, 'rect', W2, H2, 0, [0, 0, L], [0, 0, 1]) : duct(2, 'round', D, D, D, [0, 0, L], [0, 0, 1])];
      return xdoc('hvac', 'vav', v, `${vav ? 'VAV' : 'CAV'} Ø${D}${rr ? ` ${W2}×${H2}` : ''}`, `Caja de caudal ${vav ? 'variable (VAV) con sonda de presión y actuador' : 'constante (CAV) con regulador mecánico'} Ø${D}${rr ? ` · caja atenuadora ${W2}×${H2}` : ''}`, GALV, b, eps); } },

  { id: 'nrdamper', cat: 'hvac', grp: 'Regulación', name: 'Compuerta antirretorno', takes: 'duct',
    fields: [...WHD(400, 300, 250)],
    hint: 'Abre por presión diferencial (> 10–30 Pa); cierra por gravedad. Montaje en horizontal con lamas arriba.',
    make: (v) => { resetIds(); const sh = str(v, 'sh'), W = num(v, 'W'), H = num(v, 'H'), D = num(v, 'D'), b = new G(), L = 150, t = 1;
      if (sh === 'round') { b.cylZ('Carcasa', D + 2 * t, 0, L, D); b.ext('Eje', XY(L / 2 - 4), [rect(D, 6)], 8);
        for (const s of [1, -1]) { const n: V3 = [0, -s * Math.sin(rad(20)), Math.cos(rad(20))]; const yv = [n[1] * 0 - n[2] * 0, n[2] * 1 - n[0] * 0, n[0] * 0 - n[1] * 1]; const sg = Math.sign(yv[1]) * s;
          b.ext(`Ala ${s > 0 ? 'superior' : 'inferior'}`, custom([0, 0, L / 2], n, [1, 0, 0], 'Ala'), [poly(Array.from({ length: 17 }, (_, i) => [(D / 2 - 3) * Math.cos(Math.PI * i / 16), sg * (D / 2 - 3) * Math.sin(Math.PI * i / 16)] as [number, number]))], 1.5); }
      } else { b.ext('Carcasa', XY(), [rect(W + 2 * t, H + 2 * t), rect(W, H)], L);
        const n = Math.max(1, Math.ceil(H / 100)), p = H / n;
        b.ext('Lamas de gravedad', YZ(-W / 2 + 1), Array.from({ length: n }, (_, i) => rpoly(p, 1.5, 80, H / 2 - p * (i + 0.5), L / 2)), W - 2); }
      return xdoc('hvac', 'nrdamper', v, `Antirretorno ${sz(v)}`, `Compuerta antirretorno de gravedad ${sz(v)} · L ${L}`, GALV, b, [duct(1, sh, W, H, D, [0, 0, 0], [0, 0, -1]), duct(2, sh, W, H, D, [0, 0, L], [0, 0, 1])]); } },

  { id: 'overpress', cat: 'hvac', grp: 'Regulación', name: 'Compuerta de sobrepresión', takes: 'duct',
    fields: [...WHD(400, 300, 0, true), { k: 'dp', l: 'Presión de apertura', def: 25, u: 'Pa', min: 5, max: 200, step: 5 }],
    hint: 'Lamas con contrapeso regulable: alivio de sobrepresión de locales (salas limpias, escaleras).',
    make: (v) => { resetIds(); const W = num(v, 'W'), H = num(v, 'H'), dp = num(v, 'dp'), b = new G(), L = 120, t = 1.2;
      b.ext('Marco', XY(), [rect(W + 2 * t, H + 2 * t), rect(W, H)], L); b.ext('Pestaña', XY(), [rect(W + 60, H + 60), rect(W, H)], 4);
      const n = Math.max(1, Math.ceil(H / 90)), p = H / n;
      b.ext('Lamas', YZ(-W / 2 + 1), Array.from({ length: n }, (_, i) => rpoly(p, 1.2, 85, H / 2 - p * (i + 0.5), L * 0.6)), W - 2);
      b.cylX('Eje del contrapeso', 8, W / 2 + t, 80, 0, H / 2 - p / 2, L * 0.6); b.box('Contrapeso', W / 2 + 60, W / 2 + 90, H / 2 - p / 2 - 70, H / 2 - p / 2 - 10, L * 0.6 - 15, L * 0.6 + 15);
      b.box('Brazo', W / 2 + 70, W / 2 + 80, H / 2 - p / 2 - 10, H / 2 - p / 2 + 4, L * 0.6 - 3, L * 0.6 + 3);
      return xdoc('hvac', 'overpress', v, `Sobrepresión ${W}×${H} ${dp}Pa`, `Compuerta de sobrepresión ${W}×${H} con contrapeso regulable · apertura a ${dp} Pa`, ALU, b, [duct(1, 'rect', W, H, 0, [0, 0, 0], [0, 0, -1]), duct(2, 'rect', W, H, 0, [0, 0, L], [0, 0, 1])]); } },

  { id: 'motdamper', cat: 'hvac', grp: 'Regulación', name: 'Compuerta motorizada', takes: 'duct',
    fields: [...WHD(500, 400, 315), { k: 'sig', l: 'Actuador', def: '24 V todo-nada', opts: ['24 V todo-nada', '24 V 0-10 V', '230 V todo-nada', '24 V retorno por muelle'] }, { k: 'ang', l: 'Posición de lamas', def: 45, u: '°', min: 0, max: 90, step: 5 }],
    make: (v) => { const sh = str(v, 'sh') as 'rect' | 'round';
      const d = makeHvacPart({ kind: 'damper', std: 'EN', shape: sh, W: num(v, 'W'), H: num(v, 'H'), D: num(v, 'D'), L: 200, bladeAngle: num(v, 'ang'), ends: 'none', material: GALV } as HvacSpec);
      d.iProperties.partNumber = `Compuerta motorizada ${sz(v)}`; d.iProperties.description = `Compuerta de regulación motorizada ${sz(v)} · L 200 · actuador ${v.sig} · lamas opuestas`;
      delete (d as { hvacSpec?: unknown }).hvacSpec; (d as PartDoc & { catxSpec?: unknown }).catxSpec = { id: 'motdamper', v: { ...v } }; return d; } },

  { id: 'smokedamper', cat: 'hvac', grp: 'Regulación', name: 'Compuerta de control de humos', takes: 'duct',
    fields: [...WHD(600, 500, 0, true), { k: 'cls', l: 'Clasificación', def: 'E600 120 (ho, ve) S1500 C10000 AA multi', opts: ['E600 120 (ho, ve) S1500 C10000 AA multi', 'EI 120 (ho, ve) S1500 C10000 AA multi', 'EI 90 S1500 C300 AA single'] }],
    hint: 'EN 12101-8 / EN 1366-10. Actuador 24/230 V con finales de carrera; se instala en conducto o en paso de pared.',
    make: (v) => { resetIds(); const W = num(v, 'W'), H = num(v, 'H'), b = new G(), L = 400, t = 1.5;
      b.ext('Carcasa', XY(), [rect(W + 2 * t, H + 2 * t), rect(W, H)], L);
      for (const z of [0, L - 4]) b.ext('Brida', XY(z), [rect(W + 2 * t + 60, H + 2 * t + 60), rect(W + 2 * t, H + 2 * t)], 4);
      const n = Math.max(2, Math.ceil(H / 160)), p = H / n;
      b.ext('Lamas aislantes', YZ(-W / 2 + 1), Array.from({ length: n }, (_, i) => rpoly(p - 4, 6, 0, -H / 2 + p * (i + 0.5), L / 2)), W - 2);
      b.box('Actuador', W / 2 + t, W / 2 + t + 110, -90, 90, L / 2 - 90, L / 2 + 90); b.box('Caja de bornes', W / 2 + t, W / 2 + t + 60, 100, 160, L / 2 - 40, L / 2 + 40);
      return xdoc('hvac', 'smokedamper', v, `Compuerta humos ${W}×${H}`, `Compuerta de control de humos ${W}×${H} · L ${L} · ${v.cls} (EN 12101-8)`, GALV, b, [duct(1, 'rect', W, H, 0, [0, 0, 0], [0, 0, -1]), duct(2, 'rect', W, H, 0, [0, 0, L], [0, 0, 1])]); } },
];

// ---------- equipos ----------
const AHU_SEC: Record<string, { n: string; L: number }> = {
  C: { n: 'Compuertas / mezcla', L: 500 }, F: { n: 'Filtro', L: 400 }, G: { n: 'Filtro de bolsas', L: 700 }, B: { n: 'Batería', L: 500 }, R: { n: 'Recuperador de placas', L: 1400 },
  T: { n: 'Recuperador rotativo', L: 600 }, V: { n: 'Ventilador plug-fan', L: 1100 }, S: { n: 'Silenciador', L: 1000 }, H: { n: 'Humectador', L: 800 }, E: { n: 'Sección vacía', L: 400 },
};
const H3: XItem[] = [
  { id: 'inlinefan', cat: 'hvac', grp: 'Equipos', name: 'Ventilador en línea', takes: 'duct',
    fields: [...WHD(500, 300, 250), { k: 'Q', l: 'Caudal', def: 1000, u: 'm³/h', min: 50, max: 30000, step: 50 }, { k: 'dp', l: 'Presión disponible', def: 200, u: 'Pa', min: 20, max: 1500, step: 10 }],
    make: (v) => { resetIds(); const sh = str(v, 'sh'), W = num(v, 'W'), H = num(v, 'H'), D = num(v, 'D'), b = new G(), t = 1;
      const Q = num(v, 'Q'), dp = num(v, 'dp'), P = (Q / 3600) * dp / 0.55; let L: number;
      if (sh === 'round') { L = Math.round(D * 1.2 + 100); b.cylZ('Carcasa', D + 50, 25, L - 50, D + 46); b.cylZ('Boca de entrada', D, 0, 30, D - 2 * t); b.cylZ('Boca de salida', D, L - 30, 30, D - 2 * t);
        b.cylZ('Motor', D * 0.45, L * 0.45, L * 0.35); for (let k = 0; k < 3; k++) b.ext(`Brazo ${k + 1}`, XY(L * 0.6), [rpoly(D / 2 + 20, 6, k * 120, (D / 4 + 10) * Math.cos(rad(k * 120)), (D / 4 + 10) * Math.sin(rad(k * 120)))], 8);
        b.box('Caja de bornes', D / 2 + 23, D / 2 + 73, -40, 40, L / 2 - 40, L / 2 + 40);
      } else { L = Math.round(Math.max(W, H) + 300); b.box('Caja aislada', -W / 2 - 50, W / 2 + 50, -H / 2 - 50, H / 2 + 50, 0, L); b.box('Interior', -W / 2 - 49, W / 2 + 49, -H / 2 - 49, H / 2 + 49, 1, L - 1, 'cut'); b.box('Boca de entrada', -W / 2, W / 2, -H / 2, H / 2, -1, 2, 'cut'); b.box('Boca de salida', -W / 2, W / 2, -H / 2, H / 2, L - 2, L + 1, 'cut');
        b.cylZ('Rodete', Math.min(W, H) * 0.8, L * 0.35, L * 0.25, Math.min(W, H) * 0.3); b.box('Caja de bornes', W / 2 + 50, W / 2 + 100, -40, 40, L / 2 - 40, L / 2 + 40); }
      return xdoc('hvac', 'inlinefan', v, `Ventilador en línea ${sz(v)} ${Q} m³h`, `Ventilador en línea ${sh === 'round' ? 'circular' : 'en caja aislada'} ${sz(v)} · ${Q} m³/h a ${dp} Pa · ≈${(P / 1000).toFixed(2).replace('.', ',')} kW absorbidos (η 0,55)`, GALV, b, [duct(1, sh, W, H, D, [0, 0, 0], [0, 0, -1]), duct(2, sh, W, H, D, [0, 0, L], [0, 0, 1])]); } },

  { id: 'roofext', cat: 'hvac', grp: 'Equipos', name: 'Extractor de cubierta', takes: 'duct',
    fields: [{ k: 'D', l: 'Boca de aspiración', def: 315, u: 'mm', opts: ['200', '250', '315', '400', '500', '630'] }, { k: 'ty', l: 'Descarga', def: 'hor', opts: [['hor', 'Horizontal (sombrerete)'], ['ver', 'Vertical']] }, { k: 'Q', l: 'Caudal', def: 2000, u: 'm³/h', min: 100, max: 20000, step: 100 }],
    make: (v) => { resetIds(); const D = num(v, 'D'), b = new G(), B0 = D + 250, hor = v.ty === 'hor';
      b.box('Bancada', -B0 / 2, B0 / 2, -B0 / 2, B0 / 2, 0, 8); b.cylZ('Paso', D, -1, 10, 0, 0, 0, 'cut');
      b.cylZ('Cuello', D * 1.25, 8, D * 0.4, D * 1.25 - 3);
      if (hor) b.revZ('Sombrerete', [[0, D * 0.9], [D * 0.95, D * 0.4 + 36], [D * 0.95, D * 0.4 + 30], [0, D * 0.9 - 6]]);
      else { b.cylZ('Carcasa', D * 1.3, D * 0.4 + 8, D * 0.55, D * 1.3 - 4); b.ext('Rejilla de descarga', XY(D * 0.95 + 4), [circ(D * 1.3), circ(D * 1.1)], 4); }
      b.cylZ('Motor', D * 0.4, D * 0.45, D * 0.3);
      b.cylZ('Boca', D, -60, 60, D - 2);
      return xdoc('hvac', 'roofext', v, `Extractor cubierta Ø${D} ${hor ? 'H' : 'V'}`, `Extractor de cubierta con descarga ${hor ? 'horizontal' : 'vertical'} · aspiración Ø${D} · ${v.Q} m³/h · bancada ${B0}×${B0}`, GALV, b, [duct(1, 'round', D, D, D, [0, 0, -60], [0, 0, -1])]); } },

  { id: 'hrv', cat: 'hvac', grp: 'Equipos', name: 'Recuperador de calor', takes: 'duct',
    fields: [{ k: 'Q', l: 'Caudal', def: 1200, u: 'm³/h', min: 150, max: 10000, step: 50 }, { k: 'ty', l: 'Intercambiador', def: 'contraflujo', opts: ['contraflujo', 'flujos cruzados', 'rotativo', 'entálpico'] }, { k: 'mount', l: 'Montaje', def: 'techo', opts: ['techo', 'suelo'] }],
    hint: 'Eficiencia sensible ≥ 73 % (Ecodiseño 1253/2014); ventiladores EC.',
    make: (v) => { resetIds(); const Q = num(v, 'Q'), b = new G();
      const D = [160, 200, 250, 315, 400, 500, 630].find((d) => Q / 3600 / (Math.PI * d * d / 4e6) <= 5) ?? 630;
      const W = Math.round((D * 2 + 300) / 50) * 50, H = v.mount === 'techo' ? Math.max(270, D + 120) : Math.max(700, D * 2 + 200), L = Math.round((1000 + Q / 8) / 50) * 50;
      b.box('Envolvente', -W / 2, W / 2, -H / 2, H / 2, 0, L); b.box('Interior', -W / 2 + 1, W / 2 - 1, -H / 2 + 1, H / 2 - 1, 1, L - 1, 'cut');
      b.box('Intercambiador', -W / 4, W / 4, -H / 2 + 25, H / 2 - 25, L / 2 - L / 6, L / 2 + L / 6); b.box('Placas', -W / 4 + 1, W / 4 - 1, -H / 2 + 26, H / 2 - 26, L / 2 - L / 6 + 1, L / 2 + L / 6 - 1, 'cut');
      const xs = [-W / 4, W / 4], eps: EPoint[] = []; let n = 0;
      for (const [z0, dir] of [[0, -1], [L, 1]] as const) for (const x of xs) { b.cylZ('Boca', D, dir < 0 ? -60 : L, 60, D - 2, x); eps.push(duct(++n, 'round', D, D, D, [x, 0, dir < 0 ? -60 : L + 60], [0, 0, dir])); void z0; }
      b.box('Panel de mando', W / 2, W / 2 + 30, -60, 60, L / 2 - 100, L / 2 + 100);
      return xdoc('hvac', 'hrv', v, `Recuperador ${Q} m³h Ø${D}`, `Recuperador de calor ${v.ty} ${Q} m³/h · ${W}×${H}×${L} · 4 bocas Ø${D} (AE/EX lado entrada, IMP/RET lado salida) · montaje en ${v.mount}`, GALV, b, eps); } },

  { id: 'ahumod', cat: 'hvac', grp: 'Equipos', name: 'UTA modular por secciones',
    fields: [{ k: 'sec', l: 'Secciones', def: 'C,F,G,B,V,S', u: 'C F G B R T V S H E' }, { k: 'W', l: 'Anchura', def: 1500, u: 'mm', min: 600, max: 4000, step: 100 }, { k: 'H', l: 'Altura', def: 1400, u: 'mm', min: 600, max: 3500, step: 100 }],
    hint: 'C compuertas · F filtro · G bolsas · B batería · R placas · T rotativo · V ventilador · S silenciador · H humectador · E vacía. Paneles de 50 mm; bancada de 100 mm.',
    make: (v) => { resetIds(); const W = num(v, 'W'), H = num(v, 'H'), b = new G(), e = 50, sk = 100;
      const secs = str(v, 'sec').toUpperCase().split(/[\s,;]+/).filter((x) => AHU_SEC[x]); if (!secs.length) throw new Error('Indica al menos una sección (C, F, G, B, R, T, V, S, H, E)');
      b.box('Bancada', -W / 2, W / 2, -H / 2 - sk, -H / 2, 0, secs.reduce((a, x) => a + AHU_SEC[x].L, 0));
      let z = 0; const names: string[] = [];
      for (const k of secs) { const S = AHU_SEC[k]; names.push(S.n);
        b.box(`Sección ${S.n}`, -W / 2, W / 2, -H / 2, H / 2, z, z + S.L); b.box(`Interior ${S.n}`, -W / 2 + e, W / 2 - e, -H / 2 + e, H / 2 - e, z + 2, z + S.L - 2, 'cut');
        b.box(`Puerta ${S.n}`, W / 2 - 3, W / 2 + 1, -H / 2 + 80, H / 2 - 80, z + 60, z + S.L - 60, 'cut');
        if (k === 'V') b.cylX('Rodete', Math.min(W, H) * 0.6, -W * 0.15, W * 0.3, Math.min(W, H) * 0.3, 0, z + S.L / 2);
        if (k === 'B') b.box('Batería (aletas)', -W / 2 + e, W / 2 - e, -H / 2 + e, H / 2 - e, z + S.L / 2 - 80, z + S.L / 2 + 80);
        if (k === 'F' || k === 'G') b.box('Marco de filtros', -W / 2 + e, W / 2 - e, -H / 2 + e, H / 2 - e, z + 80, z + 100);
        z += S.L; }
      const Wm = W - 2 * e - 100, Hm = H - 2 * e - 100;
      b.box('Paso de entrada', -Wm / 2, Wm / 2, -Hm / 2, Hm / 2, -1, e + 1, 'cut'); b.box('Paso de salida', -Wm / 2, Wm / 2, -Hm / 2, Hm / 2, z - e - 1, z + 1, 'cut');
      return xdoc('hvac', 'ahumod', v, `UTA ${W}×${H} ${secs.join('')}`, `UTA modular ${W}×${H}×${z} · ${secs.length} secciones: ${names.join(' + ')} · paneles 50 mm`, 'Panel sándwich UTA 50 mm (equivalente)', b,
        [duct(1, 'rect', Wm, Hm, 0, [0, 0, 0], [0, 0, -1]), duct(2, 'rect', Wm, Hm, 0, [0, 0, z], [0, 0, 1])]); } },

  { id: 'coil', cat: 'hvac', grp: 'Equipos', name: 'Batería en conducto', takes: 'duct',
    fields: [...WHD(600, 400, 0, true), { k: 'ty', l: 'Tipo', def: 'agua', opts: [['agua', 'Agua (frío/calor)'], ['dx', 'Expansión directa'], ['el', 'Eléctrica']] }, { k: 'rows', l: 'Filas', def: 4, min: 1, max: 10, step: 1 }, { k: 'dn', l: 'Conexión agua (DN)', def: 25, opts: ['15', '20', '25', '32', '40', '50'], show: (v) => v.ty !== 'el' }],
    make: (v) => { resetIds(); const W = num(v, 'W'), H = num(v, 'H'), rows = num(v, 'rows'), b = new G(), t = 1, L = Math.max(200, 60 + rows * 30);
      b.ext('Marco', XY(), [rect(W + 2 * t, H + 2 * t), rect(W, H)], L);
      b.box(v.ty === 'el' ? 'Resistencias' : 'Bloque de aletas', -W / 2, W / 2, -H / 2, H / 2, 30, L - 30); b.box('Interior del bloque', -W / 2 + 2, W / 2 - 2, -H / 2 + 2, H / 2 - 2, 32, L - 32, 'cut');
      const eps = [duct(1, 'rect', W, H, 0, [0, 0, 0], [0, 0, -1]), duct(2, 'rect', W, H, 0, [0, 0, L], [0, 0, 1])];
      if (v.ty === 'el') b.box('Caja de control', W / 2 + t, W / 2 + 120, -H / 2, -H / 2 + 200, 20, L - 20);
      else { const dn = num(v, 'dn'), od = ({ 15: 21.3, 20: 26.9, 25: 33.7, 32: 42.4, 40: 48.3, 50: 60.3 } as Record<number, number>)[dn] ?? 33.7;
        b.box('Colector', W / 2 + t, W / 2 + 60, -H / 2, H / 2, L / 2 - 25, L / 2 + 25);
        for (const [i, y] of [[0, -H / 2 + 60], [1, H / 2 - 60]] as const) { b.cylX(i ? 'Salida' : 'Entrada', od, W / 2 + 60, 100, od - 6, y, L / 2); eps.push(ep(3 + i, `Tubo DN${dn}`, [W / 2 + 160, y, L / 2], [1, 0, 0], od / 2)); } }
      return xdoc('hvac', 'coil', v, `Batería ${v.ty} ${W}×${H} ${rows}F`, `Batería ${v.ty === 'agua' ? 'de agua' : v.ty === 'dx' ? 'de expansión directa' : 'eléctrica'} en conducto ${W}×${H} · ${rows} filas · L ${L}`, GALV, b, eps); } },

  { id: 'filterbox', cat: 'hvac', grp: 'Equipos', name: 'Caja de filtros', takes: 'duct',
    fields: [...WHD(600, 600, 0, true), { k: 'cls', l: 'Filtro (ISO 16890 / EN 1822)', def: 'ePM1 55 % (F7) bolsas', opts: ['ISO Coarse 60 % (G4) plano', 'ePM10 50 % (M5) plano', 'ePM1 55 % (F7) bolsas', 'ePM1 80 % (F9) compacto', 'H13 absoluto'] }],
    make: (v) => { resetIds(); const W = num(v, 'W'), H = num(v, 'H'), b = new G(), bag = /bolsas/.test(str(v, 'cls')), abs = /H13/.test(str(v, 'cls')), L = bag ? 700 : abs ? 450 : 300, t = 1;
      b.box('Caja', -W / 2 - 25, W / 2 + 25, -H / 2 - 25, H / 2 + 25, 0, L); b.box('Interior', -W / 2 - 24, W / 2 + 24, -H / 2 - 24, H / 2 + 24, -1, L + 1, 'cut');
      for (const z of [0, L - 30]) b.ext('Brida', XY(z), [rect(W + 50, H + 50), rect(W, H)], 30);
      b.box('Marco del filtro', -W / 2, W / 2, -H / 2, H / 2, 60, 85); b.box('Paso', -W / 2 + 25, W / 2 - 25, -H / 2 + 25, H / 2 - 25, 59, 86, 'cut');
      b.box('Puerta de registro', W / 2 + 25, W / 2 + 28, -H / 2, H / 2, 40, L - 40); void t;
      return xdoc('hvac', 'filterbox', v, `Caja filtros ${W}×${H} ${str(v, 'cls').split(' ').slice(-2).join(' ')}`, `Caja de filtros ${W}×${H} · L ${L} · ${v.cls} · puerta de registro lateral · toma de presión diferencial`, GALV, b, [duct(1, 'rect', W, H, 0, [0, 0, 0], [0, 0, -1]), duct(2, 'rect', W, H, 0, [0, 0, L], [0, 0, 1])]); } },

  { id: 'hood', cat: 'hvac', grp: 'Equipos', name: 'Campana de cocina', takes: 'duct',
    fields: [{ k: 'L', l: 'Longitud', def: 2000, u: 'mm', min: 600, max: 6000, step: 100 }, { k: 'P', l: 'Fondo', def: 1100, u: 'mm', min: 500, max: 2500, step: 50 }, { k: 'ty', l: 'Tipo', def: 'mural', opts: ['mural', 'central'] }, { k: 'W', l: 'Boca de extracción (anchura)', def: 400, u: 'mm', opts: ['250', '300', '400', '500', '600'] }, { k: 'H', l: 'Boca (altura)', def: 300, u: 'mm', opts: ['200', '250', '300', '400'] }],
    hint: 'UNE-EN 16282 / UNE 100165: caudal orientativo por velocidad de captación 0,25–0,35 m/s en el plano de la campana; filtros de lamas.',
    make: (v) => { resetIds(); const L = num(v, 'L'), P = num(v, 'P'), W = num(v, 'W'), H = num(v, 'H'), b = new G(), Hc = 550, t = 1.2, mural = v.ty === 'mural';
      const top = mural ? [[P / 2 - 350, Hc], [P / 2, Hc]] as [number, number][] : [[-200, Hc], [200, Hc]] as [number, number][];
      const out: [number, number][] = [[-P / 2, 0], [P / 2, 0], ...(mural ? [] : []), [top[1][0], top[1][1]], [top[0][0], top[0][1]]];
      b.prismX('Cuerpo', out, -L / 2, L); b.prismX('Interior', [[-P / 2 + t, -1], [P / 2 - t, -1], [top[1][0] - t, Hc - t], [top[0][0] + t, Hc - t]], -L / 2 + t, L - 2 * t, 'cut');
      b.prismX('Canalón', [[-P / 2, 0], [-P / 2 + 60, 0], [-P / 2 + 60, 40], [-P / 2, 40]], -L / 2, L);
      const yc = (top[0][0] + top[1][0]) / 2;
      b.box('Paso de la boca', -W / 2, W / 2, yc - H / 2, yc + H / 2, Hc - t - 1, Hc + 1, 'cut');
      b.ext('Boca', XY(Hc), [rect(W + 2, H + 2, 0, yc), rect(W, H, 0, yc)], 100);
      const nf = Math.floor((L - 100) / 500); b.ext('Filtros de lamas', custom([0, -P / 2 + 150, 180], [0, -Math.sin(rad(40)), Math.cos(rad(40))], [1, 0, 0], 'Filtros'), Array.from({ length: nf }, (_, i) => [rect(490, 400, -((nf - 1) * 500) / 2 + i * 500, 0), rect(470, 380, -((nf - 1) * 500) / 2 + i * 500, 0)]).flat(), 25, 'join', 'symmetric');
      const Q = Math.round(0.3 * L * P / 1e6 * 3600 / 50) * 50;
      return xdoc('hvac', 'hood', v, `Campana ${v.ty} ${L}×${P}`, `Campana de cocina ${v.ty} ${L}×${P}×${Hc} · inox · ${nf} filtros de lamas · boca ${W}×${H} · ≈${Q} m³/h (0,3 m/s)`, INOX, b, [duct(1, 'rect', W, H, 0, [0, yc, Hc + 100], [0, 0, 1])]); } },
];

// ---------- expansión directa ----------
/** Diámetros de línea (pulgadas → mm) por capacidad frigorífica (kW) */
const CU_IN: Record<string, number> = { '1/4"': 6.35, '3/8"': 9.52, '1/2"': 12.7, '5/8"': 15.88, '3/4"': 19.05, '7/8"': 22.22, '1-1/8"': 28.58, '1-3/8"': 34.92, '1-5/8"': 41.28 };
export function refLines(kW: number): [string, string] {
  if (kW <= 3.6) return ['1/4"', '3/8"']; if (kW <= 5.6) return ['1/4"', '1/2"']; if (kW <= 8) return ['3/8"', '5/8"']; if (kW <= 14) return ['3/8"', '5/8"'];
  if (kW <= 22.4) return ['3/8"', '3/4"']; if (kW <= 28) return ['3/8"', '7/8"']; if (kW <= 40) return ['1/2"', '1-1/8"']; if (kW <= 56) return ['5/8"', '1-1/8"']; if (kW <= 90) return ['3/4"', '1-3/8"']; return ['7/8"', '1-5/8"'];
}
export const cuName = (od: number) => `Tubo Cu Ø${+od.toFixed(2)}`;
const SPC = 60; // separación entre líneas de líquido y gas
const H4: XItem[] = [
  { id: 'dxin', cat: 'hvac', grp: 'Split / VRF', name: 'Unidad interior split / VRF',
    fields: [{ k: 'ty', l: 'Tipo', def: 'mural', opts: [['mural', 'Mural'], ['cassette', 'Cassette 4 vías'], ['conducto', 'Conductos'], ['techo', 'Suelo-techo']] }, { k: 'kW', l: 'Capacidad frigorífica', def: 3.5, u: 'kW', min: 1.5, max: 28, step: 0.1 }],
    make: (v) => { resetIds(); const ty = str(v, 'ty'), kW = num(v, 'kW'), b = new G(); const [li, gi] = refLines(kW), dl = CU_IN[li], dg = CU_IN[gi];
      let W: number, H: number, P: number; const eps: EPoint[] = [];
      if (ty === 'mural') { W = kW <= 3.6 ? 800 : kW <= 5.3 ? 900 : 1100; H = 300; P = 230; b.box('Carcasa', -W / 2, W / 2, 0, P, 0, H); b.box('Hueco interior', -W / 2 + 1.5, W / 2 - 1.5, 1.5, P - 1.5, 1.5, H - 1.5, 'cut'); b.box('Salida de aire', -W / 2 + 60, W / 2 - 60, P - 60, P + 1, -1, 50, 'cut'); }
      else if (ty === 'cassette') { W = kW <= 5 ? 570 : 840; H = kW <= 5 ? 260 : 290; P = W; b.box('Cuerpo', -W / 2, W / 2, 0, P, 0, H); b.box('Hueco interior', -W / 2 + 1.5, W / 2 - 1.5, 1.5, P - 1.5, 1.5, H - 1.5, 'cut'); b.box('Panel', -W / 2 - 50, W / 2 + 50, -50, P + 50, -30, 0); b.box('Hueco del panel', -W / 2 - 48, W / 2 + 48, -48, P + 48, -28, 1, 'cut');
        b.box('Rejilla central', -W * 0.3, W * 0.3, P / 2 - W * 0.3, P / 2 + W * 0.3, -31, -26, 'cut'); }
      else if (ty === 'conducto') { W = kW <= 5 ? 900 : kW <= 10 ? 1100 : 1400; H = kW <= 5 ? 250 : 300; P = 700; b.box('Carcasa', -W / 2, W / 2, 0, P, 0, H); b.box('Hueco interior', -W / 2 + 1.5, W / 2 - 1.5, 1.5, P - 1.5, 1.5, H - 1.5, 'cut');
        const Wb = W - 200, Hb = H - 60; b.ext('Boca de impulsión', custom([0, P, H / 2], [0, 1, 0], [1, 0, 0], 'Imp'), [rect(Wb + 2, Hb + 2), rect(Wb, Hb)], 30); eps.push(duct(3, 'rect', Wb, Hb, 0, [0, P + 30, H / 2], [0, 1, 0]));
        b.ext('Boca de retorno', custom([0, 0, H / 2], [0, -1, 0], [1, 0, 0], 'Ret'), [rect(Wb + 2, Hb + 2), rect(Wb, Hb)], 30); eps.push(duct(4, 'rect', Wb, Hb, 0, [0, -30, H / 2], [0, -1, 0], [-1, 0, 0])); }
      else { W = kW <= 7 ? 1000 : 1600; H = 680; P = 230; b.box('Carcasa', -W / 2, W / 2, 0, P, 0, H); b.box('Hueco interior', -W / 2 + 1.5, W / 2 - 1.5, 1.5, P - 1.5, 1.5, H - 1.5, 'cut'); b.box('Salida', -W / 2 + 80, W / 2 - 80, P - 1, P + 1, H - 150, H - 40, 'cut'); }
      // conexiones frigoríficas por el lateral derecho (+X)
      for (const [i, d] of [[0, dl], [1, dg]] as const) { const y = P / 2 + (i ? SPC / 2 : -SPC / 2); b.cylX(i ? 'Conexión gas' : 'Conexión líquido', d, W / 2, 60, d - 1.6, y, H / 2); eps.push(ep(1 + i, cuName(d), [W / 2 + 60, y, H / 2], [1, 0, 0], d / 2)); }
      b.cylX('Desagüe', 20, W / 2, 30, 16, P / 2, 30);
      return xdoc('hvac', 'dxin', v, `UI ${ty} ${kW}kW`, `Unidad interior ${ty === 'techo' ? 'suelo-techo' : ty} ${kW.toString().replace('.', ',')} kW · ${W}×${P}×${H} · líquido ${li} / gas ${gi}`, 'Aluminio 6061-T6', b, eps); } },

  { id: 'dxout', cat: 'hvac', grp: 'Split / VRF', name: 'Unidad exterior split / VRF',
    fields: [{ k: 'ty', l: 'Tipo', def: 'split', opts: [['split', 'Split (descarga frontal)'], ['vrf', 'VRF (descarga vertical)']] }, { k: 'kW', l: 'Capacidad frigorífica', def: 7.1, u: 'kW', min: 2, max: 150, step: 0.1 }],
    make: (v) => { resetIds(); const vrf = v.ty === 'vrf', kW = num(v, 'kW'), b = new G(); const [li, gi] = refLines(kW), dl = CU_IN[li], dg = CU_IN[gi];
      const mods = vrf ? Math.max(1, Math.ceil(kW / 56)) : 1;
      const W = vrf ? 930 * mods + 20 * (mods - 1) : kW <= 3.6 ? 800 : kW <= 7.1 ? 900 : 950, P = vrf ? 765 : 330, H = vrf ? 1690 : kW <= 3.6 ? 550 : kW <= 7.1 ? 700 : 1350;
      b.box('Carcasa', -W / 2, W / 2, 0, P, 0, H); b.box('Hueco interior', -W / 2 + 1.5, W / 2 - 1.5, 1.5, P - 1.5, 1.5, H - 1.5, 'cut');
      if (vrf) for (let m = 0; m < mods; m++) { const x = -W / 2 + 465 + m * 950; b.cylZ('Descarga (rejilla)', 700, H - 5, 6, 0, x, P / 2, 'cut'); b.cylZ('Ventilador', 690, H - 120, 115, 640, x, P / 2); }
      else { const nf = H > 1000 ? 2 : 1; for (let k = 0; k < nf; k++) b.cylY('Rejilla del ventilador', Math.min(W * 0.5, H / nf * 0.85), -1, 4, 0, -W * 0.12, H / nf * (k + 0.5), 'cut'); }
      const eps: EPoint[] = [];
      for (const [i, d] of [[0, dl], [1, dg]] as const) { const y = P / 2 + (i ? SPC / 2 : -SPC / 2); b.cylX(i ? 'Válvula de gas' : 'Válvula de líquido', d + 6, W / 2, 25, 0, y, 200); b.cylX(i ? 'Conexión gas' : 'Conexión líquido', d, W / 2 + 25, 40, d - 1.6, y, 200); eps.push(ep(1 + i, cuName(d), [W / 2 + 65, y, 200], [1, 0, 0], d / 2)); }
      return xdoc('hvac', 'dxout', v, `UE ${vrf ? 'VRF' : 'split'} ${kW}kW`, `Unidad exterior ${vrf ? `VRF ${mods} módulo(s)` : 'split'} ${kW.toString().replace('.', ',')} kW · ${W}×${P}×${H} · líquido ${li} / gas ${gi}`, GALV, b, eps); } },

  { id: 'refpipe', cat: 'hvac', grp: 'Split / VRF', name: 'Línea frigorífica (líquido + gas)',
    fields: [{ k: 'kW', l: 'Capacidad (para diámetros)', def: 7.1, u: 'kW', min: 1, max: 150, step: 0.1 }, { k: 'L', l: 'Longitud', def: 3000, u: 'mm', min: 100, max: 50000, step: 100 }, { k: 'e', l: 'Aislamiento', def: 13, u: 'mm', opts: ['0', '9', '13', '19'] }],
    hint: 'Cobre EN 12735-1 recocido/duro; aislamiento elastomérico (RITE: 9 mm ≤ 1/2", 13 mm hasta 1-1/8"). Se une a las conexiones de las unidades.',
    make: (v) => { resetIds(); const kW = num(v, 'kW'), L = num(v, 'L'), e = num(v, 'e'), b = new G(); const [li, gi] = refLines(kW), dl = CU_IN[li], dg = CU_IN[gi];
      const w = (d: number) => (d <= 15.88 ? 0.8 : d <= 28.58 ? 1 : 1.2);
      b.cylZ('Línea de líquido', dl, 0, L, dl - 2 * w(dl), -SPC / 2); b.cylZ('Línea de gas', dg, 0, L, dg - 2 * w(dg), SPC / 2);
      // las líneas van en Z; la pareja se separa en X (al conectar con la unidad, que las tiene en Y, se gira sola)
      const eps = [ep(1, cuName(dl), [-SPC / 2, 0, 0], [0, 0, -1], dl / 2), ep(2, cuName(dl), [-SPC / 2, 0, L], [0, 0, 1], dl / 2), ep(3, cuName(dg), [SPC / 2, 0, 0], [0, 0, -1], dg / 2), ep(4, cuName(dg), [SPC / 2, 0, L], [0, 0, 1], dg / 2)];
      const main = xdoc('hvac', 'refpipe', v, `Línea frigorífica ${li}-${gi} L=${L}`, `Línea frigorífica de cobre EN 12735-1 · líquido ${li} (Ø${dl}) + gas ${gi} (Ø${dg}) · L ${L}`, 'Cobre Cu-ETP', b, eps);
      if (!e) return main;
      resetIds(); const bi = new G(); bi.cylZ('Coquilla líquido', dl + 2 * e, 0, L, dl, -SPC / 2); bi.cylZ('Coquilla gas', dg + 2 * e, 0, L, dg, SPC / 2);
      const ins = xdoc('hvac', 'refpipe', v, `Coquilla ${e} línea ${li}-${gi} L=${L}`, `Aislamiento elastomérico ${e} mm de línea frigorífica ${li}-${gi} · L ${L}`, 'Espuma elastomérica', bi, []);
      delete (ins as { catxSpec?: unknown }).catxSpec;
      return [main, ins]; } },

  { id: 'refnet', cat: 'hvac', grp: 'Split / VRF', name: 'Derivación refnet (Y)',
    fields: [{ k: 'line', l: 'Línea', def: 'gas', opts: [['liq', 'Líquido'], ['gas', 'Gas']] }, { k: 'kW', l: 'Capacidad aguas abajo', def: 28, u: 'kW', min: 2, max: 150, step: 0.1 }, { k: 'kW2', l: 'Capacidad del ramal', def: 7.1, u: 'kW', min: 1, max: 150, step: 0.1 }],
    make: (v) => { resetIds(); const gas = v.line === 'gas', [l1, g1] = refLines(num(v, 'kW')), [l2, g2] = refLines(num(v, 'kW2')); const d1 = CU_IN[gas ? g1 : l1], d2 = CU_IN[gas ? g2 : l2], b = new G();
      const Li = 80, Lb = 140, a = rad(15), w = (d: number) => (d <= 15.88 ? 0.8 : 1);
      b.cylZ('Entrada', d1, 0, Li, d1 - 2 * w(d1));
      const outs: EPoint[] = [];
      [[1, d1], [-1, d2]].forEach(([sg, d], i) => { const dir: V3 = [sg * Math.sin(a), 0, Math.cos(a)]; b.cylDir(i ? 'Ramal' : 'Principal', d, [0, 0, Li - 5], dir, Lb, d - 2 * w(d)); outs.push(ep(2 + i, cuName(d), [dir[0] * Lb, 0, Li - 5 + dir[2] * Lb], dir, d / 2)); });
      return xdoc('hvac', 'refnet', v, `Refnet ${gas ? 'gas' : 'líquido'} Ø${d1}-Ø${d2}`, `Derivación refnet en Y de ${gas ? 'gas' : 'líquido'} · Ø${d1} → Ø${d1} + Ø${d2} (montar en horizontal o vertical)`, 'Cobre Cu-ETP', b, [ep(1, cuName(d1), [0, 0, 0], [0, 0, -1], d1 / 2), ...outs]); } },
];

// ---------- accesorios de conducto ----------
const H5: XItem[] = [
  { id: 'access', cat: 'hvac', grp: 'Accesorios de conducto', name: 'Registro de inspección', takes: 'duct',
    fields: [...WHD(500, 400, 315), { k: 'Wd', l: 'Puerta', def: '300×200', opts: ['200×100', '300×200', '400×300', '500×400'] }],
    hint: 'EN 12097: registros para limpieza cada 10 m como máximo y junto a compuertas, baterías y ventiladores.',
    make: (v) => { resetIds(); const sh = str(v, 'sh'), W = num(v, 'W'), H = num(v, 'H'), D = num(v, 'D'), b = new G(), L = 500, t = 0.8;
      const [dw0, dh0] = str(v, 'Wd').split('×').map(Number); const side = sh === 'round' ? D : H, dw = Math.min(dw0, L - 100), dh = Math.min(dh0, side - 40);
      if (sh === 'round') { b.cylZ('Tramo', D + 2 * t, 0, L, D); b.box('Marco de la puerta', D / 2 - 5, D / 2 + 12, -dh / 2 - 20, dh / 2 + 20, L / 2 - dw / 2 - 20, L / 2 + dw / 2 + 20); b.box('Hueco', -1, D / 2 + 13, -dh / 2, dh / 2, L / 2 - dw / 2, L / 2 + dw / 2, 'cut'); }
      else { b.ext('Tramo', XY(), [rect(W + 2 * t, H + 2 * t), rect(W, H)], L); b.box('Marco de la puerta', W / 2 + t, W / 2 + t + 12, -dh / 2 - 20, dh / 2 + 20, L / 2 - dw / 2 - 20, L / 2 + dw / 2 + 20); b.box('Hueco', W / 2 - 1, W / 2 + t + 13, -dh / 2, dh / 2, L / 2 - dw / 2, L / 2 + dw / 2, 'cut'); }
      const x0 = sh === 'round' ? D / 2 + 12 : W / 2 + t + 12;
      b.box('Puerta (con aislamiento)', x0, x0 + 25, -dh / 2 - 15, dh / 2 + 15, L / 2 - dw / 2 - 15, L / 2 + dw / 2 + 15);
      for (const s of [-1, 1]) b.box('Cierre de leva', x0 + 25, x0 + 40, -15, 15, L / 2 + s * (dw / 2 - 10) - 10, L / 2 + s * (dw / 2 - 10) + 10);
      return xdoc('hvac', 'access', v, `Registro ${sz(v)} puerta ${dw}×${dh}`, `Tramo con registro de inspección ${sz(v)} · L ${L} · puerta ${dw}×${dh} aislada con cierres de leva (EN 12097)`, GALV, b, [duct(1, sh, W, H, D, [0, 0, 0], [0, 0, -1]), duct(2, sh, W, H, D, [0, 0, L], [0, 0, 1])]); } },

  { id: 'antivib', cat: 'hvac', grp: 'Accesorios de conducto', name: 'Lona antivibratoria', takes: 'duct',
    fields: [...WHD(500, 400, 315), { k: 'L', l: 'Longitud', def: 130, u: 'mm', opts: ['100', '130', '150', '200'] }],
    make: (v) => { resetIds(); const sh = str(v, 'sh'), W = num(v, 'W'), H = num(v, 'H'), D = num(v, 'D'), L = num(v, 'L'), b = new G(), fl = 30;
      const ring = (z: number, len: number, g: number, gi: number) => sh === 'round' ? b.cylZ('Aro', D + g, z, len, D + gi) : b.ext('Marco', XY(z), [rect(W + g, H + g), rect(W + gi, H + gi)], len);
      ring(0, 3, 2 * fl, 0); ring(L - 3, 3, 2 * fl, 0); ring(0, 30, 2, 0); ring(L - 30, 30, 2, 0); ring(28, L - 56, 14, 10);
      return xdoc('hvac', 'antivib', v, `Lona antivibratoria ${sz(v)} L=${L}`, `Lona antivibratoria (conexión flexible) ${sz(v)} · L ${L} · tejido de fibra de vidrio con neopreno · marcos de 30 mm`, 'Lona flexible / aluminio', b, [duct(1, sh, W, H, D, [0, 0, 0], [0, 0, -1]), duct(2, sh, W, H, D, [0, 0, L], [0, 0, 1])]); } },

  { id: 'testpt', cat: 'hvac', grp: 'Accesorios de conducto', name: 'Toma de medida',
    fields: [{ k: 'ty', l: 'Tipo', def: 'p', opts: [['p', 'Presión / Pitot (Ø16)'], ['t', 'Temperatura'], ['gr', 'Toma de muestras con tapón']] }],
    make: (v) => { resetIds(); const b = new G();
      b.box('Base', -20, 20, -20, 20, 0, 2); b.cylZ('Boquilla', 22, 2, 25, 16); b.cylZ('Tapón', 26, 27, 12);
      return xdoc('hvac', 'testpt', v, `Toma de medida ${v.ty}`, `Toma de medida en conducto (${v.ty === 'p' ? 'presión / tubo de Pitot Ø16' : v.ty === 't' ? 'temperatura' : 'muestras'}) con tapón`, 'Latón CuZn39Pb3', b, [ep(1, 'Toma de medida', [0, 0, 0], [0, 0, -1], 20)]); } },

  { id: 'climaver', cat: 'hvac', grp: 'Accesorios de conducto', name: 'Conducto de panel de lana de vidrio', takes: 'duct',
    fields: [...WHD(500, 400, 0, true), { k: 'L', l: 'Longitud', def: 1200, u: 'mm', min: 100, max: 3000, step: 100 }, { k: 'e', l: 'Espesor del panel', def: 25, u: 'mm', opts: ['25', '40'] }],
    hint: 'UNE-EN 13403: panel de lana de vidrio con revestimiento de aluminio; uniones con cinta y grapas, refuerzos según presión.',
    make: (v) => { resetIds(); const W = num(v, 'W'), H = num(v, 'H'), L = num(v, 'L'), e = num(v, 'e'), b = new G();
      b.ext('Conducto de panel', XY(), [rect(W + 2 * e, H + 2 * e), rect(W, H)], L);
      return xdoc('hvac', 'climaver', v, `Conducto panel ${W}×${H} e${e} L=${L}`, `Conducto autoportante de panel de lana de vidrio ${e} mm (UNE-EN 13403) ${W}×${H} interior · L ${L} · superficie ${((2 * (W + H + 4 * e) * L) / 1e6).toFixed(2).replace('.', ',')} m²`, 'Panel lana de vidrio (conducto autoportante)', b, [duct(1, 'rect', W, H, 0, [0, 0, 0], [0, 0, -1]), duct(2, 'rect', W, H, 0, [0, 0, L], [0, 0, 1])]); } },

  { id: 'textile', cat: 'hvac', grp: 'Accesorios de conducto', name: 'Conducto textil', takes: 'duct',
    fields: [{ k: 'D', l: 'Diámetro', def: 400, u: 'mm', min: 160, max: 1600, step: 10 }, { k: 'L', l: 'Longitud', def: 6000, u: 'mm', min: 500, max: 50000, step: 100 }, { k: 'dif', l: 'Difusión', def: 'microperforado', opts: ['microperforado', 'toberas', 'permeable'] }],
    make: (v) => { resetIds(); const D = num(v, 'D'), L = num(v, 'L'), b = new G();
      b.cylZ('Conducto textil', D + 2, 0, L, D); b.box('Perfil de suspensión', -8, 8, D / 2 + 1, D / 2 + 40, 0, L);
      b.cylZ('Collarín de conexión', D + 6, 0, 60, D + 2);
      return xdoc('hvac', 'textile', v, `Conducto textil Ø${D} L=${L}`, `Conducto textil Ø${D} · L ${L} · difusión ${v.dif} · perfil de suspensión de aluminio · ${(Math.PI * D * L / 1e6).toFixed(1).replace('.', ',')} m² de tejido`, 'Tejido poliéster (conducto textil)', b, [duct(1, 'round', D, D, D, [0, 0, 0], [0, 0, -1]), duct(2, 'round', D, D, D, [0, 0, L], [0, 0, 1])]); } },

  { id: 'fireduct', cat: 'hvac', grp: 'Accesorios de conducto', name: 'Conducto resistente al fuego (EI)', takes: 'duct',
    fields: [...WHD(500, 400, 0, true), { k: 'L', l: 'Longitud', def: 1200, u: 'mm', min: 100, max: 3000, step: 100 }, { k: 'ei', l: 'Resistencia', def: 'EI 60', opts: ['EI 30', 'EI 60', 'EI 90', 'EI 120'] }],
    hint: 'EN 1366-1 / EN 13501-3: conducto de chapa revestido con placas de silicato cálcico (espesor según ensayo del fabricante).',
    make: (v) => { resetIds(); const W = num(v, 'W'), H = num(v, 'H'), L = num(v, 'L'), b = new G(), t = 1; const e = ({ 'EI 30': 25, 'EI 60': 35, 'EI 90': 45, 'EI 120': 60 } as Record<string, number>)[str(v, 'ei')] ?? 35;
      b.ext('Conducto de chapa', XY(), [rect(W + 2 * t, H + 2 * t), rect(W, H)], L);
      const main = xdoc('hvac', 'fireduct', v, `Conducto ${v.ei} ${W}×${H} L=${L}`, `Conducto de chapa ${W}×${H} · L ${L} para revestimiento ${v.ei} (EN 1366-1) · placas de ${e} mm`, GALV, b, [duct(1, 'rect', W, H, 0, [0, 0, 0], [0, 0, -1]), duct(2, 'rect', W, H, 0, [0, 0, L], [0, 0, 1])]);
      resetIds(); const bc = new G(); bc.ext('Placas de silicato', XY(), [rect(W + 2 * t + 2 * e, H + 2 * t + 2 * e), rect(W + 2 * t, H + 2 * t)], L);
      const clad = xdoc('hvac', 'fireduct', v, `Revestimiento ${v.ei} ${W}×${H} L=${L}`, `Revestimiento ${v.ei} con placas de silicato cálcico ${e} mm sobre conducto ${W}×${H} · L ${L} · ${((2 * (W + H + 4 * t + 4 * e) * L) / 1e6).toFixed(2).replace('.', ',')} m²`, 'Silicato cálcico (placa EI)', bc, []);
      delete (clad as { catxSpec?: unknown }).catxSpec; return [main, clad]; } },
];

// ---------- naval ----------
const H6: XItem[] = [
  { id: 'mushroom', cat: 'hvac', grp: 'Naval', name: 'Seta de ventilación', takes: 'duct',
    fields: [{ k: 'D', l: 'Diámetro', def: 250, u: 'mm', min: 80, max: 800, step: 5 }, { k: 'h', l: 'Altura de brazola', def: 760, u: 'mm', opts: [['900', '900 (posición 1, ICLL)'], ['760', '760 (posición 2)'], ['450', '450 (superestructura)']] }],
    hint: 'Convenio de líneas de carga, regla 19: brazolas de 900/760 mm; cierre estanco por volante y tornillo.',
    make: (v) => { resetIds(); const D = num(v, 'D'), h = num(v, 'h'), b = new G(), t = D <= 300 ? 4.5 : 6;
      b.cylZ('Pletina de asiento', D + 150, 0, 10, D); b.cylZ('Brazola', D + 2 * t, 0, h, D);
      b.revZ('Sombrerete', [[0, h + D * 0.35], [D * 0.8, h + D * 0.2], [D * 0.8, h + D * 0.12], [D * 0.78, h + D * 0.12], [D * 0.78, h + D * 0.18], [0, h + D * 0.31]]);
      b.revZ('Platillo de cierre', [[0, h + 10], [D / 2 + 10, h + 10], [D / 2 + 10, h + 18], [0, h + 18]]);
      b.cylZ('Husillo', 24, h - 20, D * 0.35 + 40); b.ext('Volante', XY(h + D * 0.35 + 20), [circ(D * 0.5), circ(D * 0.5 - 16)], 12);
      for (let k = 0; k < 3; k++) b.ext('Montante', XY(h), [rpoly(8, 30, k * 120, (D / 2 - 15) * Math.cos(rad(k * 120)), (D / 2 - 15) * Math.sin(rad(k * 120)))], D * 0.25);
      return xdoc('hvac', 'mushroom', v, `Seta ventilación Ø${D} h${h}`, `Seta de ventilación naval Ø${D} con cierre estanco por volante · brazola ${h} mm · e ${t} mm`, 'Acero S355J2', b, [duct(1, 'round', D, D, D, [0, 0, 0], [0, 0, -1])]); } },

  { id: 'gooseneck', cat: 'hvac', grp: 'Naval', name: 'Cuello de cisne', takes: 'duct',
    fields: [{ k: 'D', l: 'Diámetro', def: 150, u: 'mm', min: 50, max: 600, step: 5 }, { k: 'h', l: 'Altura', def: 760, u: 'mm', opts: ['450', '760', '900'] }, { k: 'cl', l: 'Cierre', def: 'flotador', opts: ['flotador', 'clapeta', 'ninguno'] }],
    hint: 'Venteos de tanques (MARPOL/ICLL regla 20): cierre automático de bola-flotador y malla matafuegos.',
    make: (v) => { resetIds(); const D = num(v, 'D'), h = num(v, 'h'), b = new G(), t = D <= 150 ? 4.5 : 6, R = Math.max(D * 0.75, D / 2 + 20);
      b.cylZ('Pletina de asiento', D + 120, 0, 10, D); b.cylZ('Tubo vertical', D + 2 * t, 0, h, D);
      b.bend('Codo 180°', D + 2 * t, D, R, 180, h); const xo = 2 * R;
      b.cylZ('Pata de salida', D + 2 * t, h - D * 0.8, D * 0.8, D, xo);
      if (v.cl !== 'ninguno') b.cylZ(v.cl === 'flotador' ? 'Cabezal del flotador' : 'Caja de la clapeta', D + 40, h - D * 0.8 - D * 0.9, D * 0.9, D, xo);
      b.ext('Malla matafuegos', XY(h - D * 0.8 - (v.cl !== 'ninguno' ? D * 0.9 : 0) - 3), [circ(D), circ(D - 10)], 3, 'join');
      return xdoc('hvac', 'gooseneck', v, `Cuello de cisne Ø${D} h${h}`, `Cuello de cisne Ø${D} · altura ${h} · cierre ${v.cl}${v.cl !== 'ninguno' ? ' automático' : ''} con malla matafuegos`, 'Acero S355J2', b, [duct(1, 'round', D, D, D, [0, 0, 0], [0, 0, -1])]); } },

  { id: 'wtclosure', cat: 'hvac', grp: 'Naval', name: 'Cierre estanco (tapa sobre brazola)', takes: 'duct',
    fields: [...WHD(400, 400, 300), { k: 'h', l: 'Altura de brazola', def: 450, u: 'mm', opts: ['230', '450', '600', '760'] }],
    make: (v) => { resetIds(); const sh = str(v, 'sh'), W = num(v, 'W'), H = num(v, 'H'), D = num(v, 'D'), h = num(v, 'h'), b = new G(), t = 6;
      const ring = (z: number, len: number, g: number, gi: number) => sh === 'round' ? b.cylZ('Brazola', D + g, z, len, D + gi) : b.ext('Brazola', XY(z), [rect(W + g, H + g), rect(W + gi, H + gi)], len);
      ring(0, h, 2 * t, 0); ring(h - 10, 10, 2 * t + 30, 0);
      if (sh === 'round') b.cylZ('Tapa con junta', D + 2 * t + 40, h, 12); else b.box('Tapa con junta', -W / 2 - t - 20, W / 2 + t + 20, -H / 2 - t - 20, H / 2 + t + 20, h, h + 12);
      const X = (sh === 'round' ? D / 2 : W / 2) + t + 25;
      b.box('Bisagra', -X - 20, -X + 10, -40, 40, h - 30, h + 25);
      const pts: [number, number][] = sh === 'round' ? [[X, 0], [0, X], [0, -X]] : [[X, 0], [0, (H / 2 + t + 25)], [0, -(H / 2 + t + 25)]];
      pts.forEach(([x, y], i) => b.box(`Trinca ${i + 1}`, x - 12, x + 12, y - 12, y + 12, h - 40, h + 30));
      return xdoc('hvac', 'wtclosure', v, `Cierre estanco ${sz(v)} h${h}`, `Dispositivo de cierre estanco ${sz(v)}: tapa abisagrada con junta y ${pts.length} trincas sobre brazola de ${h} mm`, 'Acero S355J2', b, [duct(1, sh, W, H, D, [0, 0, 0], [0, 0, -1])]); } },

  { id: 'a60damper', cat: 'hvac', grp: 'Naval', name: 'Compuerta A-60 (naval)', takes: 'duct',
    fields: [...WHD(400, 300, 250), { k: 'act', l: 'Accionamiento', def: 'manual + fusible', opts: ['manual + fusible', 'neumático', 'eléctrico 24 V'] }],
    hint: 'SOLAS II-2 / FTP Code: compuerta A-60 con brazola de 4,5–5 mm y aislamiento de 50 mm a cada lado del mamparo.',
    make: (v) => { resetIds(); const sh = str(v, 'sh'), W = num(v, 'W'), H = num(v, 'H'), D = num(v, 'D'), b = new G(), L = 450, t = 5;
      if (sh === 'round') { b.cylZ('Brazola (carcasa)', D + 2 * t, 0, L, D); b.cylZ('Pletina de mamparo', D + 2 * t + 120, L / 2 - 5, 10, D + 2 * t);
        b.ext('Clapeta', custom([0, 0, L / 2 + 40], [0, 0, 1], [1, 0, 0], 'Clapeta'), [circ(D - 2)], 6, 'join', 'symmetric'); }
      else { b.ext('Brazola (carcasa)', XY(), [rect(W + 2 * t, H + 2 * t), rect(W, H)], L); b.ext('Pletina de mamparo', XY(L / 2 - 5), [rect(W + 2 * t + 120, H + 2 * t + 120), rect(W + 2 * t, H + 2 * t)], 10);
        b.box('Clapeta', -W / 2 + 1, W / 2 - 1, -H / 2 + 1, H / 2 - 1, L / 2 + 34, L / 2 + 46); }
      const X = (sh === 'round' ? D / 2 : W / 2) + t;
      b.box('Mecanismo', X, X + 120, -80, 80, L / 2 + 60, L / 2 + 200); b.box('Indicador de posición', X + 120, X + 140, -15, 15, L / 2 + 110, L / 2 + 150);
      return xdoc('hvac', 'a60damper', v, `Compuerta A-60 ${sz(v)}`, `Compuerta cortafuegos A-60 naval ${sz(v)} · L ${L} · brazola ${t} mm · ${v.act} (SOLAS II-2, FTP Code)`, 'Acero S355J2', b, [duct(1, sh, W, H, D, [0, 0, 0], [0, 0, -1]), duct(2, sh, W, H, D, [0, 0, L], [0, 0, 1])]); } },

  { id: 'deckpen', cat: 'hvac', grp: 'Naval', name: 'Paso de cubierta / mamparo', takes: 'duct',
    fields: [...WHD(400, 300, 250), { k: 'tp', l: 'Espesor de la cubierta', def: 10, u: 'mm', min: 4, max: 40, step: 1 }, { k: 'cls', l: 'Clase', def: 'estanco', opts: ['estanco', 'A-60', 'A-0', 'B-15'] }],
    make: (v) => { resetIds(); const sh = str(v, 'sh'), W = num(v, 'W'), H = num(v, 'H'), D = num(v, 'D'), tp = num(v, 'tp'), b = new G(), t = 6, L = 300 + tp;
      const ring = (name: string, z: number, len: number, g: number) => sh === 'round' ? b.cylZ(name, D + g, z, len, D) : b.ext(name, XY(z), [rect(W + g, H + g), rect(W, H)], len);
      ring('Manguito', 0, L, 2 * t); ring('Refuerzo (doubler)', L / 2 + tp / 2, 12, 2 * t + 200);
      return xdoc('hvac', 'deckpen', v, `Paso cubierta ${sz(v)} ${v.cls}`, `Paso de cubierta/mamparo ${v.cls} ${sz(v)} · manguito ${t} mm L ${L} · refuerzo de 12 mm (cubierta de ${tp} mm)`, 'Acero S355J2', b, [duct(1, sh, W, H, D, [0, 0, 0], [0, 0, -1]), duct(2, sh, W, H, D, [0, 0, L], [0, 0, 1])]); } },
];

export const HVAC_X: XItem[] = [...H1, ...H2, ...H3, ...H4, ...H5, ...H6];
void BIG; void f1;
