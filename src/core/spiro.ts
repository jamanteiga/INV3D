// Espirotubo: tubo helicoidal comercial y accesorios con extremos macho (EN 1506 / EN 12237).
// Convención comercial: el tubo se designa por su diámetro interior nominal y los accesorios por el
// exterior de su extremo macho (Ø − 1 mm), que entra en el tubo. El eje es Z y la boca 1 está en z = 0.
import { newDoc, MATERIALS, type PartDoc, type SkEntity, type V3 } from './doc';
import type { EPoint } from './epoints';
import { B, XY, XZ, YZ, custom, circ, poly, rect, f1, id, resetIds, makeHvacPart, spiralPitch } from './hvac';

/** Diámetros nominales comerciales (serie EN 1506 más los habituales de catálogo en España) */
export const SPIRO_D = [80, 100, 125, 140, 150, 160, 180, 200, 224, 250, 280, 300, 315, 355, 400, 450, 500, 560, 600, 630, 710, 800, 900, 1000, 1120, 1250];
/** Espesores comerciales de chapa (mm) */
export const SPIRO_T = [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0, 1.2, 1.25, 1.5];
export const SPIRO_ANGLES = [15, 30, 45, 60, 90];
/** Longitudes comerciales de tubo (mm) */
export const SPIRO_L = [500, 1000, 1500, 2000, 3000, 6000];

/** Espesor de tubo habitual de catálogo (acero galvanizado, clase de estanqueidad C) — orientativo */
/** TABLE 4A-2 · SPYRODUCT SELECTION TABLE: Ø Di → espesor e y COPIC del tubo espiral (también el tubo interior de los aislados) */
export const SPYRO_4A2: Record<number, { e: number; copic: string }> = {
  80: { e: 0.5, copic: '11281113' }, 100: { e: 0.5, copic: '11281116' }, 125: { e: 0.5, copic: '11281111' }, 160: { e: 0.5, copic: '11281130' }, 180: { e: 0.5, copic: '11281104' },
  200: { e: 0.5, copic: '11281118' }, 224: { e: 0.8, copic: '11281117' }, 250: { e: 0.8, copic: '11281108' }, 280: { e: 0.8, copic: '11281134' }, 300: { e: 0.8, copic: '11281114' }, 315: { e: 0.8, copic: '11281133' },
};
export function tubeT(D: number) { if (SPYRO_4A2[D]) return SPYRO_4A2[D].e; return D <= 250 ? 0.5 : D <= 500 ? 0.6 : D <= 800 ? 0.8 : D <= 1000 ? 1.0 : 1.2; }
/** Espesor habitual de accesorios (prensados y de gajos, una galga por encima del tubo) — orientativo */
export function fitT(D: number) { return D <= 200 ? 0.5 : D <= 400 ? 0.7 : D <= 630 ? 0.8 : D <= 1000 ? 1.0 : 1.25; }
/** Longitud de inserción del extremo macho */
export function spigotL(D: number) { return D <= 250 ? 40 : D <= 630 ? 60 : 80; }

export type SpiroKind =
  | 'tube' | 'elbow' | 'tee' | 'tee45' | 'cross' | 'saddle' | 'reducer' | 'reducerEcc'
  | 'nipple' | 'sleeve' | 'capM' | 'capF' | 'clamp' | 'damper' | 'roofcap'
  | 'tubeIns' | 'tubeAcu' | 'capIns' | 'reducerNwt' | 'reducerNwtEcc' | 'nippleNwt' | 'elbowNwt' | 'branchNwt' | 'branchNwtCone' | 'tee90Nwt' | 'tee90NwtIns' | 'elbowIns' | 'reducerIns' | 'couplingInsM' | 'couplingInsF' | 'capInsM' | 'tubeTight' | 'elbowBW90' | 'elbowBW45';

export const SPIRO_KINDS: Record<SpiroKind, string> = {
  tube: 'Tubo espiral', tubeIns: 'Tubo espiral aislado (térmico)', tubeAcu: 'Tubo espiral aislado acústico', capIns: 'Tapa (end cap) aislada hembra (DET. 4R-1)', elbow: 'Codo', tee: 'Te 90°', tee45: 'Te 45° (injerto)', cross: 'Cruz 90°', saddle: 'Toma de silla (injerto sobre tubo)',
  reducer: 'Reducción concéntrica', reducerEcc: 'Reducción excéntrica', reducerNwt: 'Reducción concéntrica NWT (DET. 4B-1)', reducerNwtEcc: 'Reducción excéntrica NWT (DET. 4B-2)', nippleNwt: 'Manguito NWT (DET. 4C-1)', elbowNwt: 'Codo NWT 15–90° (DET. 4D)', branchNwt: 'Derivación 45° NWT con reducción (DET. 4E-2)', branchNwtCone: 'Derivación 45° cónica NWT con reducción (DET. 4E-3)', tee90Nwt: 'Te 90° NWT (DET. 4H-1)', tee90NwtIns: 'Te 90° NWT aislada (DET. 4I-1)', elbowIns: 'Codo aislado 15–90° (DET. 4J…4N)', reducerIns: 'Reducción aislada hembra-hembra (DET. 4Ñ-1)', couplingInsM: 'Acoplamiento aislado macho (DET. 4O-1)', couplingInsF: 'Acoplamiento aislado hembra (DET. 4P-1)', capInsM: 'Tapa (end cap) aislada macho (DET. 4Q-1)', tubeTight: 'Conducto circular estanco (TABLE 4U-2)', elbowBW90: 'Codo 90° radio corto, soldadura a tope (TABLE 4V-2)', elbowBW45: 'Codo 45° radio corto, soldadura a tope (TABLE 4V-2)', nipple: 'Manguito macho (unión tubo-tubo)', sleeve: 'Manguito hembra (unión accesorio-accesorio)',
  capM: 'Tapón macho (para tubo)', capF: 'Tapón hembra (para accesorio)', clamp: 'Abrazadera de suspensión', damper: 'Compuerta de regulación', roofcap: 'Sombrerete (terminal de cubierta)',
};
export const SPIRO_GROUPS: [string, SpiroKind[]][] = [
  ['Tubo', ['tube']],
  ['Codos', ['elbow']],
  ['Derivaciones', ['tee', 'tee45', 'cross', 'saddle']],
  ['Reducciones', ['reducer', 'reducerEcc']],
  ['Uniones y cierres', ['nipple', 'sleeve', 'capM', 'capF']],
  ['Soportes y terminales', ['clamp', 'damper', 'roofcap']],
  ['NWT · codos y derivaciones (4D, 4E, 4H)', ['elbowNwt', 'branchNwt', 'branchNwtCone', 'tee90Nwt']],
  ['NWT · reducciones y manguitos (4B, 4C)', ['reducerNwt', 'reducerNwtEcc', 'nippleNwt']],
  ['Aislado · tubo, codos y te (4I–4N)', ['tubeIns', 'tubeAcu', 'elbowIns', 'tee90NwtIns']],
  ['Aislado · reducción, acoplamientos y tapas (4Ñ–4R)', ['reducerIns', 'couplingInsM', 'couplingInsF', 'capInsM', 'capIns']],
  ['Estanco · soldadura a tope (4U, 4V) — no es espirotubo', ['tubeTight', 'elbowBW90', 'elbowBW45']],
];
/** Accesorios con segundo diámetro */
export const SPIRO_D2: SpiroKind[] = ['tee', 'tee45', 'cross', 'saddle', 'reducer', 'reducerEcc', 'reducerNwt', 'reducerNwtEcc'];

/**
 * Accesorios NWT (estándar de construcción HVAC, hoja 4G): TABLE 4G-2 · espesor «e» (acero galvanizado) y
 * longitud del extremo macho «a» por diámetro nominal Ø DN1 / Ø DN2 / Ø DN3.
 */
export const NWT_EA: Record<number, { e: number; a: number }> = {
  80: { e: 0.5, a: 30 }, 100: { e: 0.5, a: 30 }, 125: { e: 0.5, a: 30 }, 160: { e: 0.8, a: 40 }, 180: { e: 0.8, a: 40 },
  200: { e: 0.8, a: 40 }, 224: { e: 0.8, a: 40 }, 250: { e: 0.8, a: 40 }, 280: { e: 0.8, a: 40 }, 300: { e: 0.8, a: 40 },
};
export const NWT_D = Object.keys(NWT_EA).map(Number);
/** Cordón (nervio) entre el extremo macho y el cono: 10 mm (DET. 4B-1 / 4B-2) */
export const NWT_BEAD = 10;
/** TABLE 4G-1 · materiales (ID 2 y 3): designación del catálogo */
export const NWT_MAT: Partial<Record<SpiroKind, { id: number; desc: string }>> = {
  reducerNwt: { id: 2, desc: 'REDUCER FOR VENT. DUCT, GALVANISED STEEL' },
  reducerNwtEcc: { id: 3, desc: 'ECCENTRIC REDUCER FOR VENT. DUCT, GALVANISED STEEL' },
  nippleNwt: { id: 4, desc: 'COUPLING FOR VENTILATION DUCT, GALVANISED STEEL' },
  branchNwt: { id: 11, desc: 'BRANCHS 45° NWT, GALVANISED STEEL' },
  branchNwtCone: { id: 13, desc: '45° T BRANCH NWT, GALVANISED STEEL' },
  tee90Nwt: { id: 14, desc: '90° T BRANCH NWT, GALVANISED STEEL' },
  tee90NwtIns: { id: 14, desc: '90° T BRANCH NWT, INSULATED, GALVANISED STEEL' },
};
/** Codos NWT (DET. 4D-1…4D-6, TABLE 4D-1): R = Ø DN1 (15°, 30°, 45°, 60° y 90° radio corto) · R1 = 1,5 × Ø DN1 (90° radio largo);
 *  designación y nº de TABLE 4G-1 */
export const NWT_ELBOW_ANGLES = [15, 30, 45, 60, 90];
export function nwtElbowInfo(angle: number, long: boolean) {
  const tbl: Record<number, [number, string]> = { 15: [5, '4D-1'], 30: [6, '4D-2'], 45: [7, '4D-3'], 60: [8, '4D-4'], 90: [9, '4D-5'] };
  if (angle === 90 && long) return { id: 10, det: '4D-6', rd: 1.5, desc: '90° ELBOW R=1.5DN1 FOR VENT.DUCT, GALVANISED STEEL', name: 'Codo 90° radio largo NWT' };
  const [id, det] = tbl[angle] ?? tbl[90];
  return { id, det, rd: 1, desc: `${angle}° ELBOW R=DN1 FOR VENT. DUCT, GALVANISED STEEL`, name: angle === 90 ? 'Codo 90° radio corto NWT' : `Codo ${angle}° NWT` };
}
/** TABLE 4E-1 · derivaciones 45° NWT: L3 = 0,7·DN1 + 0,5·DN3 + 30 (eje del tronco → cordón de la derivación) · L2 = 1,4·DN3 + 60 (entre cordones) · DN1 ≥ DN3 */
export const nwtBranchL3 = (D1: number, D3: number) => Math.round(0.7 * D1 + 0.5 * D3 + 30);
export const nwtBranchL2 = (D3: number) => Math.round(1.4 * D3 + 60);
/** TABLE 4H-1 (te 90°) y TABLE 4I-1 (te 90° aislada): [Ød1 nom, Ød3 nom, ØD1, ØD3, L, H, m kg] */
export const NWT_TEE90: [number, number, number, number, number, number, number][] = [
  [80, 80, 112, 112, 140, 52, 0.66],
  [100, 80, 132, 112, 97, 60, 0.62],
  [100, 100, 132, 132, 132, 66, 0.71],
  [125, 80, 157, 112, 97, 72, 0.78],
  [125, 100, 157, 132, 130, 78, 0.85],
  [125, 125, 157, 157, 165, 83, 1.02],
  [160, 80, 192, 112, 140, 92, 1.11],
  [160, 100, 192, 132, 130, 95, 1.03],
  [160, 125, 192, 157, 166, 100, 1.22],
  [160, 160, 192, 192, 209, 105, 1.43],
  [180, 80, 200, 112, 140, 102, 1.16],
  [180, 100, 200, 132, 175, 105, 1.42],
  [180, 125, 200, 157, 215, 110, 1.55],
  [180, 160, 200, 192, 260, 115, 1.81],
  [180, 180, 200, 200, 285, 115, 2.11],
  [200, 80, 232, 112, 140, 112, 1.34],
  [200, 100, 232, 132, 175, 116, 1.67],
  [200, 125, 232, 157, 215, 116, 1.91],
  [200, 160, 232, 192, 209, 125, 1.73],
  [200, 180, 232, 200, 285, 125, 2.47],
  [200, 200, 232, 232, 249, 125, 1.98],
  [224, 80, 260, 112, 140, 124, 1.75],
  [224, 100, 260, 132, 175, 127, 1.90],
  [224, 125, 260, 157, 215, 132, 2.18],
  [224, 160, 260, 192, 260, 137, 2.44],
  [224, 180, 260, 200, 285, 137, 2.77],
  [224, 200, 260, 232, 346, 137, 3.14],
  [224, 224, 260, 260, 346, 137, 3.26],
  [250, 80, 280, 112, 156, 137, 2.08],
  [250, 100, 280, 132, 175, 140, 2.24],
  [250, 125, 280, 157, 220, 145, 2.58],
  [250, 160, 280, 192, 256, 150, 2.77],
  [250, 180, 280, 200, 306, 150, 3.17],
  [250, 200, 280, 232, 306, 150, 3.27],
  [250, 224, 280, 260, 350, 150, 3.57],
  [250, 250, 280, 280, 296, 150, 3.21],
  [280, 80, 315, 112, 156, 155, 2.42],
  [280, 100, 315, 132, 175, 155, 2.45],
  [280, 125, 315, 157, 220, 160, 2.86],
  [280, 160, 315, 192, 256, 165, 3.11],
  [280, 180, 315, 200, 306, 165, 3.43],
  [280, 200, 315, 232, 306, 165, 3.51],
  [280, 224, 315, 260, 350, 165, 4.21],
  [280, 250, 315, 280, 350, 165, 4.04],
  [280, 280, 315, 315, 390, 165, 4.41],
  [300, 80, 355, 112, 156, 162, 2.91],
  [300, 100, 355, 132, 175, 165, 3.04],
  [300, 125, 355, 157, 220, 170, 3.45],
  [300, 160, 355, 192, 256, 175, 4],
  [300, 180, 355, 200, 306, 175, 4.26],
  [300, 200, 355, 232, 306, 175, 4.46],
  [300, 224, 355, 260, 350, 175, 4.69],
  [300, 250, 355, 280, 350, 175, 5.01],
  [300, 280, 355, 315, 390, 175, 5.21],
  [300, 300, 355, 355, 430, 175, 5.55],
];
export const nwtTeeRow = (d1: number, d3: number) => NWT_TEE90.find((r) => r[0] === d1 && r[1] === d3);
/** Volumen aproximado de chapa (y aislamiento) de la te: da la densidad equivalente para que la masa del modelo sea la m de la tabla */
function tee90Vol(r: (typeof NWT_TEE90)[number], ins: boolean) {
  const [d1, d3, D1, D3, L, H] = r, t = NWT_EA[d1]?.e ?? 0.8, a1 = NWT_EA[d1]?.a ?? 40, a3 = NWT_EA[d3]?.a ?? 40;
  const A = (o: number, i: number) => (Math.PI / 4) * (o * o - i * i), dO = d1 - 1, d3O = d3 - 1;
  let v = A(dO, dO - 2 * t) * (L + 2 * (NWT_BEAD + a1)) + A(d3O, d3O - 2 * t) * Math.max(10, H + NWT_BEAD + a3 - dO / 2)
    - (Math.PI / 4) * d3O * d3O * t // agujero de la derivación en el tronco
    + 6 * (2 * A(dO + 8, dO - 0.2) + A(d3O + 8, d3O - 0.2)) // cordones
    + 6 * (2 * A(d1 + 2, dO - 0.2) + A(d3 + 2, d3O - 0.2)); // juntas (con junta, como por defecto)
  if (ins) v += A(D1, dO) * L + A(D3, d3O) * Math.max(0, H - D1 / 2) - 0.55 * (Math.PI / 4) * (d3O - 2 * t) ** 2 * (D1 - dO) / 2; // menos el paso (medio, el corte es en la superficie curva) de la derivación por el aislamiento
  return v * 1e-9;
}
export const tee90Mat = (r: (typeof NWT_TEE90)[number], ins: boolean) => `Te 90° NWT${ins ? ' aislada' : ''} Ø${r[0]}/Ø${r[1]} (equivalente)`;
for (const r of NWT_TEE90) for (const ins of [false, true]) {
  const name = tee90Mat(r, ins);
  if (!MATERIALS.some((m) => m.name === name)) MATERIALS.push({ name, density: Math.round(r[6] / tee90Vol(r, ins)), color: ins ? '#c9cdd2' : '#b8bdc4' });
}
/** Nota de la hoja 4E: alternativa a la derivación reducida */
export const NWT_BRANCH_NOTE = 'Hoja 4E: también se puede usar una te 45° (derivación igual) combinada con la reducción de la hoja 4B, en lugar de la derivación reducida a 45°.';
/** TABLE 4B-1 · longitud del cono: L = (Ø DN1 − Ø DN2) × 2 */
export const nwtRedL = (D1: number, D2: number) => (D1 - D2) * 2;

export interface SpiroSpec {
  kind: SpiroKind; D: number; D2?: number;
  /** Derivaciones NWT: Ø DN3 de la derivación (D2 = Ø DN2 de salida del tronco en la cónica) */
  D3?: number;
  /** espesor de chapa; 0 / ausente = comercial */
  t?: number;
  L?: number; angle?: number;
  /** Radio del codo en diámetros (1 D o 1,5 D) */
  rd?: number;
  /** Codo: prensado (liso), por gajos o automático según diámetro */
  build?: 'auto' | 'pressed' | 'segmented';
  /** Extremos macho con junta de labio EPDM o sin junta */
  gasket: boolean;
  material: string;
}

const dec = (v: number) => String(v).replace('.', ',');

function doc(s: SpiroSpec, pn: string, desc: string, params: [string, number, string][] = []): PartDoc {
  const d = newDoc();
  d.iProperties = { partNumber: pn, description: desc, designer: 'Centro de contenido · Espirotubo', material: s.material, revision: '', project: '', stockNumber: 'EN 1506 / EN 12237' } as PartDoc['iProperties'];
  d.parameters = params.map(([name, v, comment]) => ({ name, expr: `${f1(v)} mm`, comment }));
  return d;
}

/** Codos por gajos: número habitual de piezas según el ángulo */
export const goresFor = (ang: number) => (ang <= 15 ? 2 : ang <= 45 ? 3 : ang <= 60 ? 4 : 5);
/** Construcción automática: prensado hasta Ø315, por gajos por encima */
const elbowBuild = (s: SpiroSpec) => (s.build && s.build !== 'auto' ? s.build : s.D <= 315 ? 'pressed' : 'segmented');

/** Extremo macho: junta de labio y cordón de tope en un plano dado (normal = sentido hacia el interior del accesorio). */
function maleEnd(b: B, s: SpiroSpec, D: number, t: number, at: (z: number) => ReturnType<typeof XY>) {
  const dO = D - 1, Lm = spigotL(D);
  if (s.gasket) b.ext('Junta EPDM', at(10), [circ(D + 2), circ(dO - 0.2)], 6);
  b.ext('Cordón de tope', at(Lm - 4), [circ(dO + 6), circ(dO - 0.2)], 4);
  void t;
}
const planeAt = (origin: V3, n: V3, xd: V3) => (z: number) => custom([origin[0] + n[0] * z, origin[1] + n[1] * z, origin[2] + n[2] * z], n, xd, 'Boca');
const ends = (s: SpiroSpec) => (s.gasket ? 'extremos macho con junta EPDM' : 'extremos macho sin junta');

// ---------- Codo ----------
function makeElbow(s: SpiroSpec, t: number): PartDoc {
  const ang = s.angle ?? 90, D = s.D, dO = D - 1, dI = dO - 2 * t, Lm = spigotL(D), rd = s.rd ?? 1, Rc = rd * D, b = new B();
  const bd = elbowBuild(s);
  b.ext('Extremo macho 1', XY(), [circ(dO), circ(dI)], Lm);
  const th = (ang * Math.PI) / 180;
  if (bd === 'pressed') {
    const ax: SkEntity = { id: 'ax', type: 'line', a: [f1(Rc), '-10'], b: [f1(Rc), '10'], construction: true };
    b.rev('Codo prensado', XY(Lm), [circ(dO), circ(dI), ax], 'ax', ang);
  } else {
    const n = goresFor(ang), dl = th / (n - 1), full = 2 * Rc * Math.tan(dl / 2);
    const path = (ext: number) => {
      const p: [number, number][] = [[0, Lm - ext]]; let x = 0, z = Lm;
      for (let i = 0; i < n; i++) {
        const phi = i * dl, len = (i === 0 || i === n - 1 ? full / 2 : full) + (i === n - 1 ? ext : 0);
        x += Math.sin(phi) * len; z += Math.cos(phi) * len; p.push([x, z]);
      }
      return p;
    };
    const lines = (pts: [number, number][]): SkEntity[] => pts.slice(1).map((q, i) => ({ id: id('l'), type: 'line', a: [f1(pts[i][0]), f1(pts[i][1])], b: [f1(q[0]), f1(q[1])] }));
    const po = b.sketch('Trayectoria', XZ(), lines(path(0)));
    const pi = b.sketch('Trayectoria interior', XZ(), lines(path(0.5)));
    const so = b.sketch('Sección exterior', XY(Lm), [circ(dO)]);
    const si = b.sketch('Sección interior', XY(Lm - 0.5), [circ(dI)]);
    b.f.push({ id: 'sw1', name: `Gajos (${n})`, type: 'sweep', profile: so, path: po, op: 'join', transition: 'right' });
    b.f.push({ id: 'sw2', name: 'Interior gajos', type: 'sweep', profile: si, path: pi, op: 'cut', transition: 'right' });
  }
  // la salida queda en el mismo punto para prensado y gajos (tangentes iguales)
  const C: V3 = [Rc * (1 - Math.cos(th)), 0, Lm + Rc * Math.sin(th)], nOut: V3 = [Math.sin(th), 0, Math.cos(th)];
  b.ext('Extremo macho 2', custom(C, nOut, [0, 1, 0], 'Boca 2'), [circ(dO), circ(dI)], Lm);
  maleEnd(b, s, D, t, (z) => XY(z));
  // en la boca 2 el «interior» va hacia atrás: se mide desde el extremo libre
  const tip: V3 = [C[0] + nOut[0] * Lm, 0, C[2] + nOut[2] * Lm], nIn: V3 = [-nOut[0], 0, -nOut[2]];
  maleEnd(b, s, D, t, (z) => planeAt(tip, nIn, [0, 1, 0])(z));
  const nm = bd === 'pressed' ? 'prensado' : `de ${goresFor(ang)} gajos`;
  const d = doc(s, `ESP-CODO${ang}-Ø${D}-R${dec(rd)}D`, `Codo ${ang}° ${nm} para espirotubo Ø${D} · R = ${dec(rd)}·D (${Math.round(Rc)} mm) · ${ends(s)} · chapa ${dec(t)} mm`,
    [['D', D, 'Diámetro nominal'], ['R', Rc, 'Radio al eje'], ['t', t, 'Espesor de chapa']]);
  d.features = b.f; return d;
}

// ---------- Tes, cruz e injerto a 45° ----------
function makeTee(s: SpiroSpec, t: number): PartDoc {
  const D = s.D, D2 = Math.min(s.D2 ?? D, D), dO = D - 1, dI = dO - 2 * t, d2O = D2 - 1, d2I = d2O - 2 * t;
  const Lm = spigotL(D), Lm2 = spigotL(D2), b = new B();
  const k = s.kind, a45 = k === 'tee45';
  const L = s.L && s.L > 0 ? s.L : a45 ? Math.round(D2 * Math.SQRT2 + 2 * Lm + 100) : D2 + 2 * Lm + 100;
  const zb = L / 2, half = dO / 2, arm = half + 50 + Lm2;
  b.ext('Cuerpo', XY(), [circ(dO), circ(dI)], L);
  const sides = k === 'cross' ? [1, -1] : [1];
  const branches: { o: V3; n: V3; len: number }[] = [];
  if (a45) {
    const al = Math.PI / 4, n: V3 = [Math.sin(al), 0, Math.cos(al)], len = half / Math.sin(al) + 50 + Lm2;
    const o: V3 = [0, 0, zb - half / Math.tan(al)];
    b.ext('Derivación 45°', custom(o, n, [0, 1, 0], 'Derivación'), [circ(d2O)], len);
    branches.push({ o, n, len });
  } else for (const sg of sides) {
    b.ext(sg > 0 ? 'Derivación' : 'Derivación opuesta', YZ(), [circ(d2O, 0, zb)], arm, 'join', sg > 0 ? 'normal' : 'reverse');
    branches.push({ o: [0, 0, zb], n: [sg, 0, 0], len: arm });
  }
  b.ext('Interior cuerpo', XY(-1), [circ(dI)], L + 2, 'cut');
  if (a45) b.ext('Recorte inferior', XY(0), [circ(4 * D)], 400, 'cut', 'reverse');
  for (const br of branches) b.ext('Interior derivación', custom(br.o, br.n, [0, 1, 0], 'Derivación'), [circ(d2I)], br.len + 1, 'cut');
  maleEnd(b, s, D, t, (z) => XY(z));
  maleEnd(b, s, D, t, (z) => custom([0, 0, L - z - (z === 10 ? 6 : 4)], [0, 0, 1], [1, 0, 0], 'Boca 2'));
  for (const br of branches) { const tip: V3 = [br.o[0] + br.n[0] * br.len, 0, br.o[2] + br.n[2] * br.len], nIn: V3 = [-br.n[0], 0, -br.n[2]]; maleEnd(b, s, D2, t, (z) => planeAt(tip, nIn, [0, 1, 0])(z)); }
  const red = D2 < D ? ` reducida Ø${D}/Ø${D2}` : ` Ø${D}`;
  const nm = k === 'cross' ? 'Cruz 90°' : a45 ? 'Te 45° (injerto)' : 'Te 90°';
  const d = doc(s, `ESP-${k === 'cross' ? 'CRUZ' : a45 ? 'TE45' : 'TE90'}-Ø${D}-Ø${D2}`, `${nm}${red} para espirotubo · L ${L} mm · ${ends(s)} · chapa ${dec(t)} mm`,
    [['D', D, 'Diámetro principal'], ['D2', D2, 'Diámetro derivación'], ['L', L, 'Longitud'], ['t', t, 'Espesor de chapa']]);
  d.features = b.f; return d;
}

// ---------- Toma de silla (se monta sobre el tubo) ----------
function makeSaddle(s: SpiroSpec, t: number): PartDoc {
  const D = s.D, D2 = Math.min(s.D2 ?? D / 2, D * 0.8), tt = tubeT(D), Ro = D / 2 + tt, d2O = D2 - 1, d2I = d2O - 2 * t, Lm2 = spigotL(D2), b = new B();
  const Ls = D2 + 60, zb = Ls / 2, arm = Ro + 30 + Lm2;
  b.ext('Silla', XY(), [circ(2 * (Ro + t)), circ(2 * Ro)], Ls);
  b.ext('Recorte de la silla', XY(-1), [rect(1.35 * Ro + 10, 2 * Ro + 10, (0.35 * Ro - Ro - 10) / 2, 0)], Ls + 2, 'cut');
  b.ext('Boca', YZ(), [circ(d2O, 0, zb)], arm);
  b.ext('Paso del tubo', XY(-1), [circ(2 * Ro)], Ls + 2, 'cut');
  b.ext('Interior boca', YZ(), [circ(d2I, 0, zb)], arm + 1, 'cut');
  maleEnd(b, s, D2, t, (z) => custom([arm - z - (z === 10 ? 6 : 4), 0, zb], [1, 0, 0], [0, 1, 0], 'Boca'));
  const d = doc(s, `ESP-SILLA-Ø${D}-Ø${D2}`, `Toma de silla Ø${D2} sobre espirotubo Ø${D} (montaje con remaches o tornillos y masilla) · ${ends(s)} · chapa ${dec(t)} mm`,
    [['D', D, 'Diámetro del tubo'], ['D2', D2, 'Diámetro de la toma'], ['t', t, 'Espesor de chapa']]);
  d.features = b.f; return d;
}

// ---------- Reducciones ----------
function makeReducer(s: SpiroSpec, t: number): PartDoc {
  const D = s.D, D2 = Math.min(s.D2 ?? D, D);
  if (D2 >= D) throw new Error('La reducción necesita Ø2 menor que Ø1');
  const dO = D - 1, d2O = D2 - 1, Lm = spigotL(D), Lm2 = spigotL(D2), Lc = s.L && s.L > 0 ? s.L : Math.max(60, Math.round(D - D2));
  const ecc = s.kind === 'reducerEcc', e = ecc ? (dO - d2O) / 2 : 0, b = new B();
  const z1 = Lm, z2 = Lm + Lc;
  b.ext('Extremo macho 1', XY(), [circ(dO), circ(dO - 2 * t)], Lm);
  const so = b.sketch('Sección grande', XY(z1), [circ(dO)]), sb = b.sketch('Sección pequeña', XY(z2), [circ(d2O, 0, -e)]);
  b.f.push({ id: 'lf1', name: 'Cono', type: 'loft', sections: [so, sb], ruled: true, op: 'join' });
  const si = b.sketch('Interior grande', XY(z1), [circ(dO - 2 * t)]), sj = b.sketch('Interior pequeño', XY(z2), [circ(d2O - 2 * t, 0, -e)]);
  b.f.push({ id: 'lf2', name: 'Interior cono', type: 'loft', sections: [si, sj], ruled: true, op: 'cut' });
  b.ext('Extremo macho 2', XY(z2), [circ(d2O, 0, -e), circ(d2O - 2 * t, 0, -e)], Lm2);
  maleEnd(b, s, D, t, (z) => XY(z));
  const zt = z2 + Lm2;
  if (s.gasket) b.ext('Junta EPDM 2', XY(zt - 16), [circ(D2 + 2, 0, -e), circ(d2O - 0.2, 0, -e)], 6);
  b.ext('Cordón de tope 2', XY(z2), [circ(d2O + 6, 0, -e), circ(d2O - 0.2, 0, -e)], 4);
  const nm = ecc ? 'Reducción excéntrica (generatriz plana)' : 'Reducción concéntrica';
  const d = doc(s, `ESP-RED${ecc ? 'E' : 'C'}-Ø${D}-Ø${D2}`, `${nm} Ø${D} → Ø${D2} para espirotubo · L ${zt} mm · ${ends(s)} · chapa ${dec(t)} mm`,
    [['D', D, 'Diámetro mayor'], ['D2', D2, 'Diámetro menor'], ['t', t, 'Espesor de chapa']]);
  d.features = b.f; return d;
}

// ---------- Reducciones NWT (DET. 4B-1 concéntrica · DET. 4B-2 excéntrica) ----------
/** Geometría a lo largo del eje: macho Ø DN1 (a1) · cordón 10 · cono L · cordón 10 · macho Ø DN2 (a2) */
function nwtRedGeom(s: SpiroSpec) {
  const D = s.D, D2 = Math.min(s.D2 ?? D, D);
  if (!NWT_EA[D] || !NWT_EA[D2]) throw new Error(`Diámetro fuera de la TABLE 4G-2 (Ø ${NWT_D.join(', ')})`);
  if (D2 >= D) throw new Error('La reducción necesita Ø DN2 menor que Ø DN1');
  const a1 = NWT_EA[D].a, a2 = NWT_EA[D2].a, L = nwtRedL(D, D2), B = NWT_BEAD;
  const dO = D - 1, d2O = D2 - 1, ecc = s.kind === 'reducerNwtEcc', e = ecc ? (dO - d2O) / 2 : 0;
  const z1 = a1 + B, z2 = z1 + L, z3 = z2 + B, zt = z3 + a2;
  return { D, D2, a1, a2, L, dO, d2O, ecc, e, z1, z2, z3, zt };
}
function makeNwtReducer(s: SpiroSpec, t: number): PartDoc {
  const g = nwtRedGeom(s), b = new B();
  const { D, D2, a1, a2, L, dO, d2O, ecc, e, z1, z2, z3, zt } = g;
  // macho Ø DN1 + cordón
  b.ext('Extremo macho DN1', XY(), [circ(dO), circ(dO - 2 * t)], z1);
  b.ext('Cordón DN1', XY(a1 + 2), [circ(dO + 8), circ(dO - 0.2)], NWT_BEAD - 4);
  // cono
  const so = b.sketch('Sección DN1', XY(z1), [circ(dO)]), sb = b.sketch('Sección DN2', XY(z2), [circ(d2O, 0, -e)]);
  b.f.push({ id: 'lf1', name: 'Cono', type: 'loft', sections: [so, sb], ruled: true, op: 'join' });
  const si = b.sketch('Interior DN1', XY(z1), [circ(dO - 2 * t)]), sj = b.sketch('Interior DN2', XY(z2), [circ(d2O - 2 * t, 0, -e)]);
  b.f.push({ id: 'lf2', name: 'Interior cono', type: 'loft', sections: [si, sj], ruled: true, op: 'cut' });
  // cordón + macho Ø DN2
  b.ext('Extremo macho DN2', XY(z2), [circ(d2O, 0, -e), circ(d2O - 2 * t, 0, -e)], zt - z2);
  b.ext('Cordón DN2', XY(z2 + 2), [circ(d2O + 8, 0, -e), circ(d2O - 0.2, 0, -e)], NWT_BEAD - 4);
  if (s.gasket) {
    b.ext('Junta EPDM DN1', XY(6), [circ(D + 2), circ(dO - 0.2)], 6);
    b.ext('Junta EPDM DN2', XY(zt - 12), [circ(D2 + 2, 0, -e), circ(d2O - 0.2, 0, -e)], 6);
  }
  const m = NWT_MAT[s.kind]!;
  const d = doc(s, `NWT-RED${ecc ? 'E' : 'C'}-Ø${D}-Ø${D2}`,
    `${m.desc} · ${ecc ? 'Reducción excéntrica' : 'Reducción concéntrica'} NWT Ø${D} → Ø${D2} · L = (Ø${D} − Ø${D2})×2 = ${L} mm · a ${a1}/${a2} mm · e ${dec(t)} mm · total ${zt} mm · ${ends(s)} (DET. 4B-${ecc ? 2 : 1})`,
    [['DN1', D, 'Ø mayor (TABLE 4G-2)'], ['DN2', D2, 'Ø menor (TABLE 4G-2)'], ['L', L, 'Cono = (DN1 − DN2) × 2 (TABLE 4B-1)'], ['a1', a1, 'Macho DN1 (TABLE 4G-2)'], ['a2', a2, 'Macho DN2 (TABLE 4G-2)'], ['e', t, 'Espesor (TABLE 4G-2)']]);
  d.iProperties.stockNumber = `COPIC CATALOGUE · TABLE 4G-1 ID ${m.id}`;
  d.iProperties.designer = 'Centro de contenido · Espirotubo NWT';
  d.features = b.f; return d;
}

// ---------- Codos NWT (DET. 4D-1…4D-6): macho a · cordón · curva prensada R · cordón · macho a ----------
function nwtElbowGeom(s: SpiroSpec) {
  const D = s.D; if (!NWT_EA[D]) throw new Error(`Diámetro fuera de la TABLE 4G-2 (Ø ${NWT_D.join(', ')})`);
  const ang = NWT_ELBOW_ANGLES.includes(s.angle ?? 90) ? (s.angle ?? 90) : 90, inf = nwtElbowInfo(ang, ang === 90 && (s.rd ?? 1.5) >= 1.5);
  const a = NWT_EA[D].a, Rc = inf.rd * D, th = (ang * Math.PI) / 180;
  const C: V3 = [Rc * (1 - Math.cos(th)), 0, a + Rc * Math.sin(th)], n: V3 = [Math.sin(th), 0, Math.cos(th)];
  return { D, ang, inf, a, Rc, th, C, n };
}
function makeNwtElbow(s: SpiroSpec, t: number): PartDoc {
  const { D, ang, inf, a, Rc, C, n } = nwtElbowGeom(s), dO = D - 1, dI = dO - 2 * t, b = new B();
  b.ext('Extremo macho 1', XY(), [circ(dO), circ(dI)], a);
  const ax: SkEntity = { id: 'ax', type: 'line', a: [f1(Rc), '-10'], b: [f1(Rc), '10'], construction: true };
  b.rev('Curva prensada', XY(a), [circ(dO), circ(dI), ax], 'ax', ang);
  b.ext('Extremo macho 2', custom(C, n, [0, 1, 0], 'Boca 2'), [circ(dO), circ(dI)], a);
  // cordones de tope en el arranque de la curva (DET. 4D: anillo en cada unión macho-curva)
  b.ext('Cordón 1', XY(a - 6), [circ(dO + 8), circ(dO - 0.2)], 6);
  b.ext('Cordón 2', custom(C, n, [0, 1, 0], 'Cordón 2'), [circ(dO + 8), circ(dO - 0.2)], 6);
  if (s.gasket) {
    b.ext('Junta EPDM 1', XY(6), [circ(D + 2), circ(dO - 0.2)], 6);
    const tip: V3 = [C[0] + n[0] * a, 0, C[2] + n[2] * a], nIn: V3 = [-n[0], 0, -n[2]];
    b.ext('Junta EPDM 2', planeAt(tip, nIn, [0, 1, 0])(6), [circ(D + 2), circ(dO - 0.2)], 6);
  }
  const d = doc(s, `NWT-CODO${ang}${ang === 90 ? (inf.rd > 1 ? 'L' : 'C') : ''}-Ø${D}`,
    `${inf.desc} · ${inf.name} Ø${D} · R ${inf.rd > 1 ? '1,5×' : '= '}Ø${D} = ${Math.round(Rc)} mm · a ${a} mm · e ${dec(t)} mm · ${ends(s)} (DET. ${inf.det})`,
    [['DN1', D, 'Ø nominal (TABLE 4G-2)'], [inf.rd > 1 ? 'R1' : 'R', Rc, inf.rd > 1 ? 'R1 = Ø DN1 × 1,5 (TABLE 4D-1)' : 'R = Ø DN1 (TABLE 4D-1)'], ['a', a, 'Macho (TABLE 4G-2)'], ['e', t, 'Espesor (TABLE 4G-2)']]);
  d.iProperties.stockNumber = `COPIC CATALOGUE · TABLE 4G-1 ID ${inf.id}`;
  d.iProperties.designer = 'Centro de contenido · Espirotubo NWT';
  d.features = b.f; return d;
}

// ---------- Derivaciones 45° NWT (DET. 4E-2 recta · DET. 4E-3 cónica excéntrica con la generatriz plana del lado de la derivación) ----------
function nwtBranchGeom(s: SpiroSpec) {
  const cone = s.kind === 'branchNwtCone', D1 = s.D, D2 = cone ? Math.min(s.D2 ?? D1, D1) : D1, D3 = Math.min(s.D3 ?? s.D2 ?? D1, D1);
  for (const d of [D1, D2, D3]) if (!NWT_EA[d]) throw new Error(`Diámetro fuera de la TABLE 4G-2 (Ø ${NWT_D.join(', ')})`);
  if (D3 > D1) throw new Error('TABLE 4E-1: Ø DN1 ≥ Ø DN3');
  const a1 = NWT_EA[D1].a, a2 = NWT_EA[D2].a, a3 = NWT_EA[D3].a, L2 = nwtBranchL2(D3), L3 = nwtBranchL3(D1, D3), B = NWT_BEAD;
  const dO = D1 - 1, d2O = D2 - 1, d3O = D3 - 1, e = (dO - d2O) / 2; // desplazamiento del Ø DN2 (lado contrario a la derivación)
  const z1 = a1 + B, z2 = z1 + L2, zt = z2 + B + a2, zc = z1 + L2 / 2;
  const al = Math.PI / 4, n: V3 = [Math.sin(al), 0, Math.cos(al)], o: V3 = [0, 0, zc - dO / 2]; // el eje corta la generatriz superior en el centro de L2
  return { cone, D1, D2, D3, a1, a2, a3, L2, L3, dO, d2O, d3O, e, z1, z2, zt, zc, n, o };
}
function makeNwtBranch(s: SpiroSpec, t: number): PartDoc {
  const g = nwtBranchGeom(s), b = new B();
  const { cone, D1, D2, D3, a1, a2, a3, L2, L3, dO, d2O, d3O, e, z1, z2, zt, n, o } = g;
  const dI = dO - 2 * t, d2I = d2O - 2 * t, d3I = d3O - 2 * t, Lb = L3 + NWT_BEAD + a3;
  // macizos exteriores
  b.ext('Macho DN1', XY(), [circ(dO)], z1);
  if (cone) { const s1 = b.sketch('Sección DN1', XY(z1), [circ(dO)]), s2 = b.sketch('Sección DN2', XY(z2), [circ(d2O, -e, 0)]); b.f.push({ id: 'lfo', name: 'Tronco cónico', type: 'loft', sections: [s1, s2], ruled: true, op: 'join' }); }
  else b.ext('Tronco', XY(z1), [circ(dO)], L2);
  b.ext('Macho DN2', XY(z2), [circ(d2O, -e, 0)], zt - z2);
  b.ext('Derivación 45°', custom(o, n, [0, 1, 0], 'Derivación'), [circ(d3O)], Lb);
  // vaciados
  b.ext('Interior macho DN1', XY(-1), [circ(dI)], z1 + 1, 'cut');
  if (cone) { const s1 = b.sketch('Interior DN1', XY(z1), [circ(dI)]), s2 = b.sketch('Interior DN2', XY(z2), [circ(d2I, -e, 0)]); b.f.push({ id: 'lfi', name: 'Interior tronco', type: 'loft', sections: [s1, s2], ruled: true, op: 'cut' }); }
  else b.ext('Interior tronco', XY(z1 - 0.5), [circ(dI)], L2 + 1, 'cut');
  b.ext('Interior macho DN2', XY(z2 - 0.5), [circ(d2I, -e, 0)], zt - z2 + 1.5, 'cut');
  b.ext('Interior derivación', custom(o, n, [0, 1, 0], 'Derivación'), [circ(d3I)], Lb + 1, 'cut');
  // cordones y juntas
  b.ext('Cordón DN1', XY(a1 + 2), [circ(dO + 8), circ(dO - 0.2)], NWT_BEAD - 4);
  b.ext('Cordón DN2', XY(z2 + 2), [circ(d2O + 8, -e, 0), circ(d2O - 0.2, -e, 0)], NWT_BEAD - 4);
  const pB: V3 = [o[0] + n[0] * (L3 + 2), 0, o[2] + n[2] * (L3 + 2)];
  b.ext('Cordón DN3', custom(pB, n, [0, 1, 0], 'Cordón DN3'), [circ(d3O + 8), circ(d3O - 0.2)], NWT_BEAD - 4);
  if (s.gasket) {
    b.ext('Junta EPDM DN1', XY(6), [circ(D1 + 2), circ(dO - 0.2)], 6);
    b.ext('Junta EPDM DN2', XY(zt - 12), [circ(D2 + 2, -e, 0), circ(d2O - 0.2, -e, 0)], 6);
    const pj: V3 = [o[0] + n[0] * (Lb - 12), 0, o[2] + n[2] * (Lb - 12)];
    b.ext('Junta EPDM DN3', custom(pj, n, [0, 1, 0], 'Junta DN3'), [circ(D3 + 2), circ(d3O - 0.2)], 6);
  }
  const m = NWT_MAT[s.kind]!;
  const red = cone ? `Ø${D1} → Ø${D2} · derivación Ø${D3}` : `Ø${D1} · derivación Ø${D3}`;
  const d = doc(s, `NWT-DER45${cone ? 'C' : ''}-Ø${D1}${cone ? `-Ø${D2}` : ''}-Ø${D3}`,
    `${m.desc} · Derivación 45°${cone ? ' cónica' : ''} NWT ${red} · L2 = 1,4·Ø${D3} + 60 = ${L2} mm · L3 = 0,7·Ø${D1} + 0,5·Ø${D3} + 30 = ${L3} mm · a ${a1}/${a2}/${a3} mm · e ${dec(t)} mm · ${ends(s)} (DET. 4E-${cone ? 3 : 2})`,
    [['DN1', D1, 'Ø entrada (TABLE 4G-2)'], ...(cone ? [['DN2', D2, 'Ø salida del tronco (TABLE 4G-2)'] as [string, number, string]] : []), ['DN3', D3, 'Ø derivación (TABLE 4G-2), DN1 ≥ DN3'],
      ['L2', L2, 'L2 = Ø DN3 × 1,4 + 60 (TABLE 4E-1)'], ['L3', L3, 'L3 = 0,7·Ø DN1 + 0,5·Ø DN3 + 30 (TABLE 4E-1)'], ['a', a1, 'Macho (TABLE 4G-2)'], ['e', t, 'Espesor (TABLE 4G-2)']]);
  d.iProperties.stockNumber = `COPIC CATALOGUE · TABLE 4G-1 ID ${m.id}`;
  d.iProperties.designer = 'Centro de contenido · Espirotubo NWT';
  d.features = b.f; return d;
}

// ---------- Te 90° NWT (DET. 4H-1) y te 90° aislada (DET. 4I-1) ----------
// Tronco: macho a · cordón 10 · L (entre cordones) · cordón 10 · macho a. Derivación: desde el eje del tronco hasta H, cordón 10 y macho a.
// Aislada: camisa ØD1 sobre L y ØD3 sobre la derivación hasta H, con la lana entre tubo y camisa. Masa = m de la tabla (material equivalente).
function tee90Geom(s: SpiroSpec) {
  const ins = s.kind === 'tee90NwtIns', r = nwtTeeRow(s.D, s.D3 ?? s.D2 ?? s.D);
  if (!r) throw new Error(`Combinación Ød1 ${s.D} / Ød3 ${s.D3 ?? s.D2} fuera de la TABLE ${ins ? '4I-1' : '4H-1'}`);
  const [d1, d3, D1, D3, L, H, m] = r, a1 = NWT_EA[d1].a, a3 = NWT_EA[d3].a;
  const z1 = a1 + NWT_BEAD, z2 = z1 + L, zt = z2 + NWT_BEAD + a1, zc = z1 + L / 2;
  return { ins, r, d1, d3, D1, D3, L, H, m, a1, a3, z1, z2, zt, zc };
}
function makeTee90Nwt(s: SpiroSpec, t: number): PartDoc {
  const g = tee90Geom(s), b = new B();
  const { ins, r, d1, d3, D1, D3, L, H, m, a1, a3, z1, z2, zt, zc } = g;
  const dO = d1 - 1, dI = dO - 2 * t, d3O = d3 - 1, d3I = d3O - 2 * t, br = (x: number): V3 => [x, 0, zc];
  b.ext('Tronco', XY(), [circ(dO)], zt);
  b.ext('Derivación 90°', custom(br(0), [1, 0, 0], [0, 1, 0], 'Derivación'), [circ(d3O)], H + NWT_BEAD + a3);
  if (ins) {
    b.ext('Aislamiento y camisa ØD1', XY(z1), [circ(D1)], L);
    b.ext('Aislamiento y camisa ØD3', custom(br(0), [1, 0, 0], [0, 1, 0], 'Camisa derivación'), [circ(D3)], H);
  }
  b.ext('Interior tronco', XY(-1), [circ(dI)], zt + 2, 'cut');
  b.ext('Interior derivación', custom(br(0), [1, 0, 0], [0, 1, 0], 'Derivación'), [circ(d3I)], H + NWT_BEAD + a3 + 1, 'cut');
  b.ext('Cordón 1', XY(a1 + 2), [circ(dO + 8), circ(dO - 0.2)], NWT_BEAD - 4);
  b.ext('Cordón 2', XY(z2 + 2), [circ(dO + 8), circ(dO - 0.2)], NWT_BEAD - 4);
  b.ext('Cordón 3', custom(br(H + 2), [1, 0, 0], [0, 1, 0], 'Cordón derivación'), [circ(d3O + 8), circ(d3O - 0.2)], NWT_BEAD - 4);
  if (s.gasket) {
    b.ext('Junta EPDM 1', XY(6), [circ(d1 + 2), circ(dO - 0.2)], 6);
    b.ext('Junta EPDM 2', XY(zt - 12), [circ(d1 + 2), circ(dO - 0.2)], 6);
    b.ext('Junta EPDM 3', custom(br(H + NWT_BEAD + a3 - 12), [1, 0, 0], [0, 1, 0], 'Junta derivación'), [circ(d3 + 2), circ(d3O - 0.2)], 6);
  }
  const mt = NWT_MAT[s.kind]!, kg = String(m).replace('.', ',');
  const d = doc(s, `NWT-TE90${ins ? 'AIS' : ''}-Ø${d1}-Ø${d3}`,
    `${mt.desc} · Te 90°${ins ? ' aislada' : ''} NWT Ød1 ${d1} / Ød3 ${d3}${ins ? ` · ØD1 ${D1} / ØD3 ${D3}` : ''} · L ${L} mm · H ${H} mm · m ${kg} kg · a ${a1}/${a3} mm · e ${dec(t)} mm (DET. ${ins ? '4I-1, TABLE 4I-1' : '4H-1, TABLE 4H-1'})`,
    [['d1', d1, 'Ø nominal tronco'], ['d3', d3, 'Ø nominal derivación'], ...(ins ? [['D1', D1, 'Ø exterior aislado tronco'], ['D3', D3, 'Ø exterior aislado derivación']] as [string, number, string][] : []),
      ['L', L, 'Entre cordones del tronco'], ['H', H, 'Eje del tronco → cordón de la derivación'], ['a', a1, 'Macho (TABLE 4G-2)'], ['e', t, 'Espesor (TABLE 4G-2)']]);
  d.iProperties.stockNumber = `COPIC CATALOGUE · TABLE 4G-1 ID ${mt.id}`;
  d.iProperties.designer = 'Centro de contenido · Espirotubo NWT';
  d.iProperties.material = tee90Mat(r, ins);
  d.features = b.f; return d;
}

// ---------- Manguito NWT (DET. 4C-1): macho a · cordón 10 · macho a (TABLE 4C-1 → TABLE 4G-2) ----------
function makeNwtNipple(s: SpiroSpec, t: number): PartDoc {
  const D = s.D; if (!NWT_EA[D]) throw new Error(`Diámetro fuera de la TABLE 4G-2 (Ø ${NWT_D.join(', ')})`);
  const a = NWT_EA[D].a, dO = D - 1, Lt = 2 * a + NWT_BEAD, b = new B();
  b.ext('Manguito', XY(), [circ(dO), circ(dO - 2 * t)], Lt);
  b.ext('Cordón central', XY(a + 1), [circ(dO + 10), circ(dO - 0.2)], NWT_BEAD - 2);
  if (s.gasket) {
    b.ext('Junta EPDM 1', XY(6), [circ(D + 2), circ(dO - 0.2)], 6);
    b.ext('Junta EPDM 2', XY(Lt - 12), [circ(D + 2), circ(dO - 0.2)], 6);
  }
  const m = NWT_MAT.nippleNwt!;
  const d = doc(s, `NWT-MAN-Ø${D}`, `${m.desc} · Manguito NWT Ø${D} · a ${a} + cordón 10 + a ${a} = ${Lt} mm · e ${dec(t)} mm · ${ends(s)} (DET. 4C-1)`,
    [['DN1', D, 'Ø nominal (TABLE 4G-2)'], ['a', a, 'Macho a cada lado (TABLE 4G-2)'], ['e', t, 'Espesor (TABLE 4G-2)']]);
  d.iProperties.stockNumber = `COPIC CATALOGUE · TABLE 4G-1 ID ${m.id}`;
  d.iProperties.designer = 'Centro de contenido · Espirotubo NWT';
  d.features = b.f; return d;
}

// ---------- Manguitos y tapones ----------
function makeUnion(s: SpiroSpec, t: number): PartDoc {
  const D = s.D, dO = D - 1, Lm = spigotL(D), b = new B(), k = s.kind;
  let pn = '', desc = '';
  if (k === 'nipple') {
    // macho-macho: entra en los dos tubos, cordón central de tope
    const L = 2 * Lm + 10;
    b.ext('Manguito macho', XY(), [circ(dO), circ(dO - 2 * t)], L);
    b.ext('Cordón central', XY(Lm), [circ(dO + 6), circ(dO - 0.2)], 10);
    if (s.gasket) for (const z of [10, L - 16]) b.ext('Junta EPDM', XY(z), [circ(D + 2), circ(dO - 0.2)], 6);
    pn = `ESP-MANGM-Ø${D}`; desc = `Manguito macho (unión tubo-tubo) Ø${D} · L ${L} mm · ${s.gasket ? 'con juntas EPDM' : 'sin junta'} · chapa ${dec(t)} mm`;
  } else if (k === 'sleeve') {
    // hembra-hembra: recibe dos accesorios (interior = Ø nominal), tope interior central
    const ts = Math.max(t, fitT(D)), L = 2 * Lm + 10;
    b.ext('Manguito hembra', XY(), [circ(D + 2 * ts), circ(D)], L);
    b.ext('Tope interior', XY(Lm), [circ(D + 0.2), circ(D - 8)], 10);
    pn = `ESP-MANGH-Ø${D}`; desc = `Manguito hembra (unión accesorio-accesorio) Ø${D} · L ${L} mm · chapa ${dec(ts)} mm`;
  } else if (k === 'capM') {
    b.ext('Fondo', XY(), [circ(dO + 6)], Math.max(t, 0.8));
    b.ext('Extremo macho', XY(), [circ(dO), circ(dO - 2 * t)], Lm);
    if (s.gasket) b.ext('Junta EPDM', XY(Lm - 16), [circ(D + 2), circ(dO - 0.2)], 6);
    pn = `ESP-TAPM-Ø${D}`; desc = `Tapón macho Ø${D} (cierre de tubo) · ${s.gasket ? 'con junta EPDM' : 'sin junta'} · chapa ${dec(t)} mm`;
  } else {
    const ts = Math.max(t, fitT(D));
    b.ext('Fondo', XY(), [circ(D + 2 * ts)], Math.max(ts, 0.8));
    b.ext('Collar hembra', XY(), [circ(D + 2 * ts), circ(D)], Lm + 10);
    pn = `ESP-TAPH-Ø${D}`; desc = `Tapón hembra Ø${D} (cierre de accesorio) · chapa ${dec(ts)} mm`;
  }
  const d = doc(s, pn, desc, [['D', D, 'Diámetro nominal'], ['t', t, 'Espesor de chapa']]);
  d.features = b.f; return d;
}

// ---------- Abrazadera de suspensión ----------
function makeClamp(s: SpiroSpec): PartDoc {
  const D = s.D, Ri = D / 2 + tubeT(D), w = D <= 315 ? 25 : 35, tb = D <= 630 ? 1.5 : 2, b = new B();
  const rod = D <= 315 ? 8 : D <= 800 ? 10 : 12, ear = rod + 14;
  // banda en el plano XY a lo largo de Z = eje del tubo; orejeta superior con tuerca para varilla roscada
  b.ext('Banda', XY(), [circ(2 * (Ri + tb)), circ(2 * Ri)], w);
  b.ext('Orejetas', XY(), [rect(ear, 30, 0, Ri + tb + 12)], w);
  b.ext('Paso del tubo', XY(-1), [circ(2 * Ri)], w + 2, 'cut');
  const yTop = Ri + tb + 27;
  b.ext('Tuerca de suspensión', custom([0, yTop - 0.5, w / 2], [0, 1, 0], [1, 0, 0], 'Tuerca'), [circ(rod * 1.8)], rod * 0.8 + 0.5);
  b.ext('Rosca', custom([0, yTop - 20, w / 2], [0, 1, 0], [1, 0, 0], 'Rosca'), [circ(rod)], 21 + rod, 'cut');
  b.ext('Junta de goma', XY(1), [circ(2 * Ri + 0.2), circ(2 * Ri - 4)], w - 2);
  const d = doc(s, `ESP-ABR-Ø${D}-M${rod}`, `Abrazadera de suspensión Ø${D} con goma antivibratoria y tuerca M${rod} para varilla roscada · banda ${w}×${dec(tb)} mm`,
    [['D', D, 'Diámetro del tubo']]);
  d.iProperties.material = s.material;
  d.features = b.f; return d;
}

// ---------- Compuerta de regulación ----------
function makeDamper(s: SpiroSpec, t: number): PartDoc {
  const D = s.D, dO = D - 1, dI = dO - 2 * t, Lm = spigotL(D), L = s.L && s.L > 0 ? s.L : Math.max(2 * Lm + 100, Math.round(D * 0.6) + 2 * Lm), zc = L / 2, b = new B();
  const sh = D <= 315 ? 8 : 12;
  b.ext('Cuerpo', XY(), [circ(dO), circ(dI)], L);
  b.ext('Lama', XZ(), [rect(dI - 3, 1.5, 0, zc)], dI - 3, 'join', 'symmetric');
  b.ext('Recorte de la lama', XY(zc - 1), [circ(2 * dI), circ(dI - 3)], 2, 'cut');
  b.ext('Eje', XZ(), [circ(sh, 0, zc)], dO + 80, 'join', 'symmetric');
  b.ext('Sector de maniobra', XZ(-(dO / 2 + 25)), [poly([[-10, zc - 6], [10, zc - 6], [45, zc + 30], [-45, zc + 30]])], 2);
  b.ext('Palanca', XZ(-(dO / 2 + 27)), [rect(16, 70, 0, zc + 25)], 3);
  maleEnd(b, s, D, t, (z) => XY(z));
  maleEnd(b, s, D, t, (z) => custom([0, 0, L - z - (z === 10 ? 6 : 4)], [0, 0, 1], [1, 0, 0], 'Boca 2'));
  const d = doc(s, `ESP-COMP-Ø${D}`, `Compuerta de regulación manual Ø${D} con sector de bloqueo · L ${L} mm · ${ends(s)} · chapa ${dec(t)} mm`,
    [['D', D, 'Diámetro nominal'], ['L', L, 'Longitud'], ['t', t, 'Espesor de chapa']]);
  d.features = b.f; return d;
}

// ---------- Sombrerete ----------
function makeRoofcap(s: SpiroSpec, t: number): PartDoc {
  const D = s.D, dO = D - 1, dI = dO - 2 * t, Lm = spigotL(D), Lb = Lm + 100, gap = Math.max(60, D * 0.5), Dh = D * 2, hh = D * 0.35, b = new B();
  b.ext('Boca', XY(), [circ(dO), circ(dI)], Lb);
  // cono del sombrero (revolución de un perfil de chapa)
  const z0 = Lb + gap, tc = Math.max(t, 0.6) * 1.5;
  const ax: SkEntity = { id: 'cax', type: 'line', a: ['0', '0'], b: ['0', '10'], construction: true };
  b.rev('Sombrero', XZ(), [poly([[0, z0 + hh], [Dh / 2, z0], [Dh / 2, z0 - tc * 2], [0, z0 + hh - tc * 2.2]]), ax], 'cax', 360);
  for (let i = 0; i < 3; i++) {
    const a = (i * 2 * Math.PI) / 3, r = dO / 2 + 5, sz = 12;
    const zLow = z0 + hh - 2.2 * tc - (r / (Dh / 2)) * (hh - 0.2 * tc);
    b.ext('Pata', XY(Lb - 40), [rect(sz, sz, r * Math.cos(a), r * Math.sin(a))], zLow + 0.5 - (Lb - 40));
  }
  maleEnd(b, s, D, t, (z) => XY(z));
  const d = doc(s, `ESP-SOMB-Ø${D}`, `Sombrerete (terminal de cubierta) Ø${D} · sombrero Ø${Dh} · ${ends(s)} · chapa ${dec(t)} mm`,
    [['D', D, 'Diámetro nominal'], ['t', t, 'Espesor de chapa']]);
  d.features = b.f; return d;
}

export function spiroThickness(s: SpiroSpec) { return s.t && s.t > 0 ? s.t : s.kind === 'tube' ? tubeT(s.D) : isNwt(s.kind) ? (NWT_EA[s.D]?.e ?? fitT(s.D)) : fitT(s.D); }
export const isNwt = (k: SpiroKind) => k === 'reducerNwt' || k === 'reducerNwtEcc' || k === 'nippleNwt' || k === 'elbowNwt' || k === 'branchNwt' || k === 'branchNwtCone' || k === 'tee90Nwt' || k === 'tee90NwtIns';

/** Piezas preaisladas de fábrica (doble pared con lana): no admiten aislamiento adicional */
export const PREINS_KINDS = new Set<SpiroKind>(['tubeIns', 'tubeAcu', 'capIns', 'tee90NwtIns', 'elbowIns', 'reducerIns', 'couplingInsM', 'couplingInsF', 'capInsM']);
/** ¿Pieza preaislada? (marca de la pieza o, en piezas antiguas, su descripción/diseñador) */
export const isPreInsulated = (d: PartDoc | null | undefined) => !!d && (!!(d as { preInsulated?: boolean }).preInsulated
  || /Espirotubo aislado/.test(d.iProperties?.designer ?? '') || /^(Tubo espiral aislado|Te 90° NWT aislada|Tapa extremo aislad)/i.test(d.iProperties?.description ?? ''));
export function makeSpiroPart(s: SpiroSpec): PartDoc {
  const d = makeSpiroPart0(s);
  if (PREINS_KINDS.has(s.kind)) (d as { preInsulated?: boolean }).preInsulated = true;
  (d as { spiroSpec?: SpiroSpec }).spiroSpec = { ...s };
  if (!d.epoints?.length) d.epoints = spiroEnds(s, spiroThickness(s));
  return d;
}
/** ePoints de las bocas de los accesorios de espirotubo. En los extremos macho el ePoint va en el cordón de tope
 *  (lo que entra en el tubo), así que unido al extremo del tubo queda encajado. */
function spiroEnds(s: SpiroSpec, t: number): EPoint[] {
  const r3 = (x: number) => Math.round(x * 1000) / 1000, rv = (v: V3) => v.map(r3) as V3;
  const ep = (n: number, D: number, point: V3, dir: V3, male: boolean): EPoint => ({ id: `ep${n}`, name: `Espirotubo Ø${D}`, kind: 'insert', point: rv(point), dir: rv(dir), radius: D / 2,
    mouth: { shape: 'round', W: D, H: D, D, xdir: Math.abs(dir[0]) > 0.9 ? [0, 0, 1] : [1, 0, 0], male, spiral: true } });
  const D = s.D, Lm = spigotL(D), ins = Lm - 4;
  switch (s.kind) {
    case 'elbow': {
      const ang = s.angle ?? 90, th = (ang * Math.PI) / 180, Rc = (s.rd ?? 1) * D;
      const C: V3 = [Rc * (1 - Math.cos(th)), 0, Lm + Rc * Math.sin(th)], n: V3 = [Math.sin(th), 0, Math.cos(th)];
      return [ep(1, D, [0, 0, ins], [0, 0, -1], true),
        ep(2, D, [C[0] + n[0] * (Lm - ins), 0, C[2] + n[2] * (Lm - ins)], n, true)];
    }
    case 'tee': case 'tee45': case 'cross': {
      const D2 = Math.min(s.D2 ?? D, D), dO = D - 1, Lm2 = spigotL(D2), a45 = s.kind === 'tee45', half = dO / 2;
      const L = s.L && s.L > 0 ? s.L : a45 ? Math.round(D2 * Math.SQRT2 + 2 * Lm + 100) : D2 + 2 * Lm + 100, zb = L / 2;
      const out = [ep(1, D, [0, 0, ins], [0, 0, -1], true), ep(2, D, [0, 0, L - ins], [0, 0, 1], true)];
      if (a45) { const al = Math.PI / 4, n: V3 = [Math.sin(al), 0, Math.cos(al)], len = half / Math.sin(al) + 50 + Lm2, o: V3 = [0, 0, zb - half / Math.tan(al)]; out.push(ep(3, D2, [o[0] + n[0] * (len - (Lm2 - 4)), 0, o[2] + n[2] * (len - (Lm2 - 4))], n, true)); }
      else { const arm = half + 50 + Lm2; for (const [i, sg] of (s.kind === 'cross' ? [1, -1] : [1]).entries()) out.push(ep(3 + i, D2, [sg * (arm - (Lm2 - 4)), 0, zb], [sg, 0, 0], true)); }
      return out;
    }
    case 'reducer': case 'reducerEcc': {
      const D2 = Math.min(s.D2 ?? D, D), dO = D - 1, d2O = D2 - 1, Lm2 = spigotL(D2), Lc = s.L && s.L > 0 ? s.L : Math.max(60, Math.round(D - D2));
      const e = s.kind === 'reducerEcc' ? (dO - d2O) / 2 : 0, z2 = Lm + Lc;
      return [ep(1, D, [0, 0, ins], [0, 0, -1], true), ep(2, D2, [0, -e, z2 + 4], [0, 0, 1], true)];
    }
    case 'tee90Nwt': case 'tee90NwtIns': {
      const g = tee90Geom(s);
      return [ep(1, g.d1, [0, 0, g.a1], [0, 0, -1], true), ep(2, g.d1, [0, 0, g.z2 + NWT_BEAD], [0, 0, 1], true), ep(3, g.d3, [g.H + NWT_BEAD, 0, g.zc], [1, 0, 0], true)];
    }
    case 'branchNwt': case 'branchNwtCone': {
      const g = nwtBranchGeom(s), L = g.L3 + NWT_BEAD;
      return [ep(1, g.D1, [0, 0, g.a1], [0, 0, -1], true), ep(2, g.D2, [-g.e, 0, g.z2 + NWT_BEAD], [0, 0, 1], true),
        ep(3, g.D3, [g.o[0] + g.n[0] * L, 0, g.o[2] + g.n[2] * L], g.n, true)];
    }
    case 'elbowNwt': { const g = nwtElbowGeom(s); return [ep(1, D, [0, 0, g.a], [0, 0, -1], true), ep(2, D, g.C, g.n, true)]; }
    case 'nippleNwt': { const a = NWT_EA[D]?.a ?? 40; return [ep(1, D, [0, 0, a], [0, 0, -1], true), ep(2, D, [0, 0, a + NWT_BEAD], [0, 0, 1], true)]; }
    case 'reducerNwt': case 'reducerNwtEcc': {
      const g = nwtRedGeom(s);
      return [ep(1, D, [0, 0, g.a1], [0, 0, -1], true), ep(2, g.D2, [0, -g.e, g.z3], [0, 0, 1], true)];
    }
    case 'nipple': { const L = 2 * Lm + 10; return [ep(1, D, [0, 0, ins], [0, 0, -1], true), ep(2, D, [0, 0, L - ins], [0, 0, 1], true)]; }
    case 'sleeve': { const L = 2 * Lm + 10; return [ep(1, D, [0, 0, 0], [0, 0, -1], false), ep(2, D, [0, 0, L], [0, 0, 1], false)]; }
    case 'capM': return [ep(1, D, [0, 0, ins], [0, 0, 1], true)];
    case 'capF': return [ep(1, D, [0, 0, Lm + 10], [0, 0, 1], false)];
    case 'damper': { const L = s.L && s.L > 0 ? s.L : Math.max(2 * Lm + 100, Math.round(D * 0.6) + 2 * Lm); return [ep(1, D, [0, 0, ins], [0, 0, -1], true), ep(2, D, [0, 0, L - ins], [0, 0, 1], true)]; }
    case 'roofcap': return [ep(1, D, [0, 0, ins], [0, 0, -1], true)];
  }
  return [];
}
// ---------- Tubo espiral aislado (doble pared: tubo interior d + lana + camisa espiral exterior D) ----------
/** Tablas 4S-1 (aislado) y 4T-1 (acústico): d nominal → D exterior, M (kg por tubo de 3 m) y código de material COPIC */
export const INS_SPIRO: { d: number; D: number; M: number; copic: string; Ma?: number; copicA?: string }[] = [
  { d: 80, D: 112, M: 9, copic: '14274000', Ma: 8.7, copicA: '14274011' },
  { d: 100, D: 132, M: 11.2, copic: '14274001', Ma: 10.8, copicA: '14274012' },
  { d: 125, D: 157, M: 13.2, copic: '14274002', Ma: 12.7, copicA: '14274013' },
  { d: 160, D: 192, M: 16.4, copic: '14274003', Ma: 15.7, copicA: '14274014' },
  { d: 180, D: 200, M: 18, copic: '14274004', Ma: 17.3, copicA: '14274015' },
  { d: 200, D: 232, M: 20.6, copic: '14274005', Ma: 19.8, copicA: '14274016' },
  { d: 224, D: 260, M: 22.7, copic: '14274006', Ma: 21.6, copicA: '14274017' },
  { d: 250, D: 280, M: 25.2, copic: '14274007', Ma: 24.2, copicA: '14274018' },
  { d: 280, D: 315, M: 28.1, copic: '14274008', Ma: 26.8, copicA: '14274019' },
  { d: 300, D: 355, M: 30.1, copic: '14274009', Ma: 28.7, copicA: '14274020' },
  { d: 315, D: 355, M: 30.1, copic: '14274010' },
];
export const INS_SPIRO_LMAX = 3000;
/**
 * Codos aislados (DET. 4J-1 90°, 4K-1 60°, 4L-1 45°, 4M-1 30°, 4N-1 15°): por ángulo, [Ød, ØD, L, m kg, COPIC].
 * L = del vértice (cruce de ejes) al collar de cada boca → R = L / tan(θ/2). Collar recto de 50 mm en cada boca
 * (recibe el tubo interior del tubo aislado, que sobresale 50 mm). COPIC guardado pero oculto hasta nuevo aviso.
 */
export const INS_ELBOW: Record<number, { det: string; rows: [number, number, number, number, string][] }> = {
  90: { det: '4J-1', rows: [[80, 112, 100, 0.65, '22758060'], [100, 132, 100, 0.72, '22758061'], [125, 157, 125, 1.08, '22758062'], [160, 192, 160, 1.62, '22758063'], [180, 200, 180, 1.96, '22758064'], [200, 232, 200, 2.22, '22758065'], [224, 260, 225, 3.02, '22758066'], [250, 280, 242, 3.6, '22758067'], [280, 315, 280, 5.18, '22758068'], [300, 355, 300, 5.82, '22758069']] },
  60: { det: '4K-1', rows: [[80, 112, 58, 0.5, '22758045'], [100, 132, 58, 0.68, '22758046'], [125, 157, 72, 0.86, '22758047'], [160, 192, 92, 1.24, '22758048'], [180, 200, 104, 1.67, '22758049'], [200, 232, 115, 1.78, '22758054'], [224, 260, 130, 2.22, '22758055'], [250, 280, 144, 2.79, '22758056'], [280, 315, 162, 3.91, '22758057'], [300, 355, 173, 4.31, '22758058']] },
  45: { det: '4L-1', rows: [[80, 112, 41, 0.43, '22758034'], [100, 132, 41, 0.5, '22758035'], [125, 157, 52, 0.68, '22758036'], [160, 192, 66, 1.04, '22758037'], [180, 200, 76, 1.22, '22758038'], [200, 232, 83, 1.46, '22758039'], [224, 260, 93, 1.79, '22758040'], [250, 280, 104, 2.26, '22758041'], [280, 315, 116, 3.24, '22758042'], [300, 355, 124, 3.61, '22758043']] },
  30: { det: '4M-1', rows: [[80, 112, 27, 0.35, '22758A68'], [100, 132, 27, 0.41, '22758018'], [125, 157, 33, 0.55, '22758019'], [160, 192, 43, 0.77, '22758020'], [180, 200, 48, 0.89, '22758021'], [200, 232, 54, 1.11, '22758022'], [224, 260, 60, 1.37, '22758023'], [250, 280, 67, 1.86, '22758024'], [280, 315, 75, 2.59, '22758031'], [300, 355, 95, 2.85, '22758032']] },
  // TABLE 4N-1: en la captura faltan las primeras cifras de ØD y L; ØD como en las demás tablas y L = R·tan(7,5°) completando la última cifra visible
  15: { det: '4N-1', rows: [[80, 112, 13, 0.3, '22758007'], [100, 132, 13, 0.33, '22758008'], [125, 157, 16, 0.42, '22758009'], [160, 192, 21, 0.58, '22758010'], [180, 200, 24, 0.73, '22758011'], [200, 232, 26, 0.79, '22758012'], [224, 260, 30, 1.02, '22758013'], [250, 280, 30, 1.46, '22758014'], [280, 315, 37, 1.94, '22758015'], [300, 355, 39, 2.12, '22758016']] },
};
/** Mostrar el código COPIC de los codos aislados (oculto hasta nuevo aviso) */
export const SHOW_INS_ELBOW_COPIC = false;
/** TABLE 4Ñ-1 · reducción aislada hembra-hembra: [Ød1, Ød2, ØD1, ØD2, L (cono), m kg] */
export const INS_RED: [number, number, number, number, number, number][] = [
  [100, 80, 132, 112, 26, 0.32],
  [125, 80, 157, 112, 36, 0.41],
  [125, 100, 157, 132, 27, 0.39],
  [160, 80, 192, 112, 55, 0.63],
  [160, 100, 192, 132, 46, 0.56],
  [160, 125, 192, 157, 34, 0.54],
  [180, 80, 200, 112, 167, 1.10],
  [180, 100, 200, 132, 140, 1.03],
  [180, 125, 200, 157, 106, 0.95],
  [180, 160, 200, 192, 58, 0.77],
  [200, 80, 232, 112, 195, 1.34],
  [200, 100, 232, 132, 52, 0.78],
  [200, 125, 232, 157, 55, 0.76],
  [200, 160, 232, 192, 39, 0.68],
  [200, 180, 232, 200, 58, 0.86],
  [224, 80, 260, 112, 232, 1.51],
  [224, 100, 260, 132, 200, 1.59],
  [224, 125, 260, 157, 166, 1.50],
  [224, 160, 260, 192, 118, 1.29],
  [224, 180, 260, 200, 90, 1.13],
  [224, 200, 260, 232, 63, 1.02],
  [250, 80, 280, 112, 267, 1.98],
  [250, 100, 280, 132, 75, 2.09],
  [250, 125, 280, 157, 70, 1.36],
  [250, 160, 280, 192, 60, 1.17],
  [250, 180, 280, 200, 126, 1.79],
  [250, 200, 280, 232, 42, 1.10],
  [250, 224, 280, 260, 29, 1.14],
  [280, 80, 315, 112, 314, 2.31],
  [280, 100, 315, 132, 282, 2.39],
  [280, 125, 315, 157, 243, 2.54],
  [280, 160, 315, 192, 195, 2.32],
  [280, 180, 315, 200, 167, 2.16],
  [280, 200, 315, 232, 140, 2.05],
  [280, 224, 315, 260, 107, 1.89],
  [280, 250, 315, 280, 71, 1.83],
  [300, 80, 355, 112, 345, 2.65],
  [300, 100, 355, 132, 314, 2.73],
  [300, 125, 355, 157, 270, 2.93],
  [300, 160, 355, 192, 222, 2.7],
  [300, 180, 355, 200, 195, 2.53],
  [300, 200, 355, 232, 167, 2.43],
  [300, 224, 355, 260, 135, 2.25],
  [300, 250, 355, 280, 99, 2.08],
  [300, 280, 355, 315, 58, 2.05],
];
/** TABLE 4O-1 · acoplamiento aislado macho: [Ød1, ØD1, m] · TABLE 4P-1 · hembra: [Ød1, ØD1, L, m] · TABLE 4Q-1 · tapa macho: [Ød, ØD, L, m] · TABLE 4R-1 · tapa hembra: [Ød, ØD, m] */
export const INS_CPL_M: [number, number, number][] = [[80, 112, 0.2], [100, 132, 0.25], [125, 157, 0.31], [160, 192, 0.38], [180, 200, 0.41], [200, 232, 0.51], [224, 260, 0.6], [250, 280, 0.92], [280, 315, 1.1], [300, 355, 1.13]];
export const INS_CPL_F: [number, number, number, number][] = [[80, 112, 97, 0.29], [100, 132, 97, 0.32], [125, 157, 97, 0.38], [160, 192, 97, 0.47], [180, 200, 97, 0.54], [200, 232, 97, 0.57], [224, 260, 97, 0.72], [250, 280, 139, 1.13], [280, 315, 139, 1.2], [300, 355, 139, 1.27]];
export const INS_CAP_M: [number, number, number, number][] = [[80, 112, 60, 0.22], [100, 132, 60, 0.26], [125, 157, 60, 0.35], [160, 192, 60, 0.46], [180, 200, 60, 0.54], [200, 232, 60, 0.67], [224, 260, 60, 0.82], [250, 280, 80, 0.96], [280, 315, 80, 1.23], [300, 355, 80, 1.3]];
export const INS_CAP_F: [number, number, number][] = [[80, 112, 0.23], [100, 132, 0.27], [125, 157, 0.35], [160, 192, 0.48], [180, 200, 0.6], [200, 232, 0.67], [224, 260, 0.78], [250, 280, 1.0], [280, 315, 1.25], [300, 355, 1.36]];
/** Uniones del sistema aislado: tubos y accesorios a tope (camisas a ras); los machos de acoplamientos y tapas (Ød − 1) entran 50 mm en el tubo interior */
export const INS_SOCK = 50;
/** Acoplamiento macho: tramo central con camisa entre los dos machos (no acotado en el DET. 4O-1) */
export const INS_CPL_M_MID = 60;
const Aann = (o: number, i: number) => (Math.PI / 4) * (o * o - i * i);
const frustum = (L: number, a: number, b: number) => (Math.PI / 12) * L * (a * a + a * b + b * b);
const insCapJ = (L: number) => Math.max(8, L - INS_SOCK - 2); // camisa de la tapa macho (z 2 → 2 + Lj); el macho arranca ahí
const INS_WALL = 1; // pared del tubo interior en los machos (equivalente)
export const insPartVol = {
  red: (r: (typeof INS_RED)[number]) => (Aann(r[2], r[0]) * INS_SOCK + Aann(r[3], r[1]) * INS_SOCK + frustum(r[4], r[2], r[3]) - frustum(r[4], r[0], r[1])) * 1e-9,
  cplM: (r: (typeof INS_CPL_M)[number]) => (Aann(r[1], r[0] - 1) * INS_CPL_M_MID + Aann(r[0] - 1, r[0] - 1 - 2 * INS_WALL) * (2 * INS_SOCK + INS_CPL_M_MID) + Aann(r[1] + 6, r[1]) * 4 + 2 * Aann(r[0] + 2, r[0] - 1) * 6) * 1e-9,
  cplF: (r: (typeof INS_CPL_F)[number]) => Aann(r[1], r[0]) * r[2] * 1e-9,
  capM: (r: (typeof INS_CAP_M)[number]) => ((Math.PI / 4) * (r[1] + 4) ** 2 * 2 + Aann(r[1], r[0] - 1) * insCapJ(r[2]) + Aann(r[0] - 1, r[0] - 1 - 2 * INS_WALL) * (INS_SOCK + 2) + Aann(r[0] + 2, r[0] - 1) * 6) * 1e-9,
  capF: (r: (typeof INS_CAP_F)[number]) => (Aann(r[1] + 1, r[0]) * 1 + Aann(r[1] + 1, r[1]) * 30 + Aann(r[0] + 3, r[0]) * 30) * 1e-9,
};
export const insPartMat = (what: string, d: number, D: number, d2?: number) => `${what} aislad${what.endsWith('a') || what.startsWith('Red') ? 'a' : 'o'} Ø${d}${d2 ? `/Ø${d2}` : ''}/${D} (equivalente)`;
{
  const reg = (name: string, m: number, v: number) => { if (!MATERIALS.some((x) => x.name === name)) MATERIALS.push({ name, density: Math.round(m / v), color: '#c9cdd2' }); };
  for (const r of INS_RED) reg(insPartMat('Reducción', r[0], r[2], r[1]), r[5], insPartVol.red(r));
  for (const r of INS_CPL_M) reg(insPartMat('Acoplamiento macho', r[0], r[1]), r[2], insPartVol.cplM(r));
  for (const r of INS_CPL_F) reg(insPartMat('Acoplamiento hembra', r[0], r[1]), r[3], insPartVol.cplF(r));
  for (const r of INS_CAP_M) reg(insPartMat('Tapa macho', r[0], r[1]), r[3], insPartVol.capM(r));
  for (const r of INS_CAP_F) reg(insPartMat('Tapa hembra', r[0], r[1]), r[2], insPartVol.capF(r));
}
export const INS_ELBOW_COLLAR = 50;
/** Nº de piezas (gajos) según los detalles: 15° y 30° → 2, 45° y 60° → 3, 90° → 4 */
export const insElbowGores = (ang: number) => (ang <= 30 ? 2 : ang <= 60 ? 3 : 4);
export const insElbowRow = (ang: number, d: number) => INS_ELBOW[ang]?.rows.find((r) => r[0] === d);
const insElbowVol = (ang: number, r: [number, number, number, number, string]) => {
  const A = (Math.PI / 4) * (r[1] * r[1] - r[0] * r[0]);
  const th = (ang * Math.PI) / 180, Rc = r[2] / Math.tan(th / 2);
  return A * (Rc * th + 2 * INS_ELBOW_COLLAR) * 1e-9; // curva (R·θ) + collares
};
export const insElbowMat = (ang: number, d: number, D: number) => `Codo aislado ${ang}° Ø${d}/${D} (equivalente)`;
for (const ang of Object.keys(INS_ELBOW).map(Number)) for (const r of INS_ELBOW[ang].rows) {
  const name = insElbowMat(ang, r[0], r[1]);
  if (!MATERIALS.some((m) => m.name === name)) MATERIALS.push({ name, density: Math.round(r[3] / insElbowVol(ang, r)), color: '#c9cdd2' });
}
const INS_C = 0; // DET. 4S-1 / 4T-1: tubo interior y camisa a ras en los dos extremos (L = 3000 máx.)
const insVol = (d: number, D: number, L: number, t: number, to: number) => {
  const A = (a: number, b: number) => (Math.PI / 4) * (a * a - b * b);
  return (A(d + 2 * t, d) * L + A(D, d + 2 * t) * (L - 2 * INS_C)) * 1e-9; // m³ (chapa interior + camisa + lana)
};
/** Material equivalente de cada tamaño: su densidad hace que la masa del modelo sea la M de la tabla (por 3 m) */
export const insSpiroMat = (d: number, D: number, acu: boolean) => `Espirotubo aislado${acu ? ' acústico' : ''} Ø${d}/${D} (equivalente)`;
for (const r of INS_SPIRO) for (const acu of [false, true]) {
  const M = acu ? r.Ma : r.M; if (M == null) continue;
  const name = insSpiroMat(r.d, r.D, acu), rho = M / insVol(r.d, r.D, INS_SPIRO_LMAX, tubeT(r.d), 0.5);
  if (!MATERIALS.some((m) => m.name === name)) MATERIALS.push({ name, density: Math.round(rho), color: acu ? '#b8bdc4' : '#c9cdd2' });
}
function makeInsTube(s: SpiroSpec): PartDoc {
  const acu = s.kind === 'tubeAcu', row = INS_SPIRO.find((r) => r.d === s.D && (!acu || r.Ma != null));
  if (!row) throw new Error(`Tubo aislado${acu ? ' acústico' : ''}: Ø${s.D} no está en la tabla (${INS_SPIRO.filter((r) => !acu || r.Ma != null).map((r) => r.d).join(', ')})`);
  const L = Math.min(INS_SPIRO_LMAX, s.L && s.L > 0 ? s.L : INS_SPIRO_LMAX), t = s.t && s.t > 0 ? s.t : tubeT(row.d), to = 0.5, b = new B();
  b.ext('Tubo interior', XY(), [circ(row.d + 2 * t), circ(row.d)], L);
  b.ext(acu ? 'Lana mineral con velo acústico' : 'Lana mineral', XY(), [circ(row.D - 2 * to), circ(row.d + 2 * t)], L, 'join');
  b.ext('Camisa exterior espiral', XY(), [circ(row.D), circ(row.D - 2 * to)], L, 'join');
  const M = (acu ? row.Ma! : row.M) * (L / INS_SPIRO_LMAX), code = acu ? row.copicA! : row.copic;
  const d = doc(s, `ESP-${acu ? 'ACU' : 'AIS'}-Ø${row.d}/${row.D}-${L}`,
    `Tubo espiral ${acu ? 'aislado acústico' : 'aislado'} Ød ${row.d} / ØD ${row.D} · L ${L} mm (máx. ${INS_SPIRO_LMAX}) · M ${String(Math.round(M * 10) / 10).replace('.', ',')} kg · COPIC ${code} (DET. ${acu ? '4T-1' : '4S-1'})${SPYRO_4A2[row.d] ? ` · tubo interior e ${dec(SPYRO_4A2[row.d].e)} mm, COPIC ${SPYRO_4A2[row.d].copic} (TABLE 4A-2)` : ''}`,
    [['d', row.d, 'Diámetro nominal (interior)'], ['D', row.D, 'Diámetro exterior'], ['L', L, 'Longitud']]);
  d.iProperties.stockNumber = code; d.iProperties.material = insSpiroMat(row.d, row.D, acu);
  d.features = b.f;
  const r3 = (x: number) => Math.round(x * 1000) / 1000;
  d.epoints = [1, 2].map((n) => ({ id: `ep${n}`, name: `Espirotubo Ø${row.d}`, kind: 'insert' as const, point: [0, 0, n === 1 ? 0 : r3(L)] as V3, dir: [0, 0, n === 1 ? -1 : 1] as V3, radius: row.d / 2,
    mouth: { shape: 'round' as const, W: row.d, H: row.d, D: row.d, xdir: [1, 0, 0] as V3, male: false, spiral: true } }));
  (d as PartDoc & { spiral?: { D: number; L: number; z0: number; pitch: number } }).spiral = { D: row.D, L, z0: 0, pitch: spiralPitch(row.D) };
  return d;
}
function insElbowGeom(s: SpiroSpec) {
  const ang = INS_ELBOW[s.angle ?? 90] ? (s.angle ?? 90) : 90, r = insElbowRow(ang, s.D);
  if (!r) throw new Error(`Codo aislado ${ang}°: Ød ${s.D} fuera de la TABLE ${INS_ELBOW[ang].det} (${INS_ELBOW[ang].rows.map((x) => x[0]).join(', ')})`);
  const [d, D, L, m] = r, th = (ang * Math.PI) / 180, Rc = L / Math.tan(th / 2), Lc = INS_ELBOW_COLLAR;
  const C: V3 = [Rc * (1 - Math.cos(th)), 0, Lc + Rc * Math.sin(th)], n: V3 = [Math.sin(th), 0, Math.cos(th)];
  return { ang, r, d, D, L, m, th, Rc, Lc, C, n };
}
function makeInsElbow(s: SpiroSpec): PartDoc {
  const { ang, d, D, L, m, th, Rc, Lc, C, n } = insElbowGeom(s), b = new B();
  const N = insElbowGores(ang), dl = th / (N - 1);
  // un solo barrido (collar recto · curva R · collar recto): sin uniones entre sólidos con caras cilíndricas comunes
  // valores con 4 decimales y el arranque del 2.º tramo calculado con los mismos números del arco: trayectoria cerrada sin holguras
  const q = (x: number) => String(Math.round(x * 1e4) / 1e4), a0 = Math.round((180 - ang) * 1e4) / 1e4, Rq = Math.round(Rc * 1e4) / 1e4;
  const Ex = Rq + Rq * Math.cos((a0 * Math.PI) / 180), Ez = Lc + Rq * Math.sin((a0 * Math.PI) / 180);
  const pathE = (ext: number): SkEntity[] => [
    { id: id('l'), type: 'line', a: ['0', q(-ext)], b: ['0', q(Lc)] },
    { id: id('a'), type: 'arc', cx: q(Rq), cy: q(Lc), r: q(Rq), a0: q(a0), a1: '180' },
    { id: id('l'), type: 'line', a: [q(Ex), q(Ez)], b: [q(Ex + n[0] * (Lc + ext)), q(Ez + n[2] * (Lc + ext))] },
  ];
  const po = b.sketch('Trayectoria', XZ(), pathE(0)), pi = b.sketch('Trayectoria interior', XZ(), pathE(0.5));
  const so = b.sketch('Sección camisa', XY(), [circ(D)]), si = b.sketch('Sección interior', XY(-0.5), [circ(d)]);
  b.f.push({ id: 'sw1', name: `Camisa y aislamiento (${N} gajos)`, type: 'sweep', profile: so, path: po, op: 'join' });
  b.f.push({ id: 'sw2', name: 'Interior', type: 'sweep', profile: si, path: pi, op: 'cut' });
  // cordones en las juntas de los gajos (a dl/2, dl/2 + dl…)
  for (let k = 0; k < N - 1; k++) {
    const phi = dl / 2 + k * dl, P: V3 = [Rc * (1 - Math.cos(phi)), 0, Lc + Rc * Math.sin(phi)], T: V3 = [Math.sin(phi), 0, Math.cos(phi)];
    b.ext(`Cordón gajo ${k + 1}`, custom([P[0] - T[0] * 2, 0, P[2] - T[2] * 2], T, [0, 1, 0], `Junta ${k + 1}`), [circ(D + 6), circ(D - 2)], 4);
  }
  const ri = insElbowRow(ang, d)!, hideCopic = !SHOW_INS_ELBOW_COPIC;
  const dd = doc(s, `ESP-CODOAIS${ang}-Ø${d}/${D}`,
    `Codo aislado ${ang}° Ød ${d} / ØD ${D} · L ${L} mm (vértice → collar) · R ${Math.round(Rc)} mm · ${N} gajos · collares ${Lc} mm · m ${String(m).replace('.', ',')} kg (DET. ${INS_ELBOW[ang].det})${hideCopic ? '' : ` · COPIC ${ri[4]}`}`,
    [['d', d, 'Ø interior (TABLE ' + INS_ELBOW[ang].det + ')'], ['D', D, 'Ø exterior aislado'], ['L', L, 'Vértice → collar'], ['R', Rc, 'R = L / tan(θ/2)']]);
  dd.iProperties.stockNumber = hideCopic ? '' : ri[4];
  dd.iProperties.material = insElbowMat(ang, d, D);
  dd.iProperties.designer = 'Centro de contenido · Espirotubo aislado';
  dd.features = b.f;
  // bocas en las caras de los collares: a tope con el tubo aislado (camisa y tubo interior a ras)
  const r3 = (x: number) => Math.round(x * 1000) / 1000;
  const mouth = (dir: V3) => ({ shape: 'round' as const, W: d, H: d, D: d, xdir: (Math.abs(dir[0]) > 0.9 ? [0, 0, 1] : [1, 0, 0]) as V3, male: false, spiral: true });
  dd.epoints = [
    { id: 'ep1', name: `Espirotubo Ø${d}`, kind: 'insert', point: [0, 0, 0], dir: [0, 0, -1], radius: d / 2, mouth: mouth([0, 0, -1]) },
    { id: 'ep2', name: `Espirotubo Ø${d}`, kind: 'insert', point: [C[0] + n[0] * Lc, 0, C[2] + n[2] * Lc].map(r3) as V3, dir: n.map((x) => r3(x)) as V3, radius: d / 2, mouth: mouth(n) },
  ];
  return dd;
}
const insEp = (id: string, d: number, point: V3, dir: V3, male = false): EPoint => ({ id, name: `Espirotubo Ø${d}`, kind: 'insert', point, dir, radius: d / 2,
  mouth: { shape: 'round', W: d, H: d, D: d, xdir: [1, 0, 0], male, spiral: true } });
const kgs = (m: number) => String(m).replace('.', ',');
/** Reducción aislada hembra-hembra (DET. 4Ñ-1): zócalo ØD1/Ød1 50 · cono L · zócalo ØD2/Ød2 50 */
function makeInsReducer(s: SpiroSpec): PartDoc {
  const r = INS_RED.find((x) => x[0] === s.D && x[1] === (s.D2 ?? 0));
  if (!r) throw new Error(`Reducción aislada: Ød1 ${s.D} / Ød2 ${s.D2} fuera de la TABLE 4Ñ-1`);
  const [d1, d2, D1, D2, L, m] = r, S = INS_SOCK, b = new B();
  b.ext('Zócalo DN1', XY(), [circ(D1)], S);
  const o1 = b.sketch('Cono exterior 1', XY(S), [circ(D1)]), o2 = b.sketch('Cono exterior 2', XY(S + L), [circ(D2)]);
  b.f.push({ id: 'lfo', name: 'Cono', type: 'loft', sections: [o1, o2], ruled: true, op: 'join' });
  b.ext('Zócalo DN2', XY(S + L), [circ(D2)], S);
  b.ext('Interior DN1', XY(-1), [circ(d1)], S + 1, 'cut');
  const i1 = b.sketch('Cono interior 1', XY(S), [circ(d1)]), i2 = b.sketch('Cono interior 2', XY(S + L), [circ(d2)]);
  b.f.push({ id: 'lfi', name: 'Interior cono', type: 'loft', sections: [i1, i2], ruled: true, op: 'cut' });
  b.ext('Interior DN2', XY(S + L), [circ(d2)], S + 1, 'cut');
  b.ext('Cordón', XY(S - 6), [circ(D1 + 6), circ(D1 - 2)], 4);
  const d = doc(s, `ESP-REDAIS-Ø${d1}-Ø${d2}`, `Reducción aislada hembra-hembra Ød1 ${d1} / Ød2 ${d2} · ØD1 ${D1} / ØD2 ${D2} · L ${L} mm · zócalos ${S} mm · m ${kgs(m)} kg (DET. 4Ñ-1, TABLE 4Ñ-1)`,
    [['d1', d1, 'Ø interior entrada'], ['d2', d2, 'Ø interior salida'], ['D1', D1, 'Ø exterior entrada'], ['D2', D2, 'Ø exterior salida'], ['L', L, 'Cono (TABLE 4Ñ-1)']]);
  d.iProperties.material = insPartMat('Reducción', d1, D1, d2); d.iProperties.stockNumber = ''; d.iProperties.designer = 'Centro de contenido · Espirotubo aislado';
  d.features = b.f; d.epoints = [insEp('ep1', d1, [0, 0, 0], [0, 0, -1]), insEp('ep2', d2, [0, 0, L + 2 * S], [0, 0, 1])];
  return d;
}
/** Acoplamiento aislado macho (DET. 4O-1): tubo interior Ød1 saliente 50 a cada lado · camisa ØD1 en el centro */
function makeInsCouplingM(s: SpiroSpec): PartDoc {
  const r = INS_CPL_M.find((x) => x[0] === s.D); if (!r) throw new Error(`Acoplamiento aislado macho: Ød1 ${s.D} fuera de la TABLE 4O-1`);
  const [d1, D1, m] = r, S = INS_SOCK, J = INS_CPL_M_MID, Lt = 2 * S + J, b = new B();
  b.ext('Tubo interior (machos)', XY(), [circ(d1 - 1), circ(d1 - 1 - 2 * INS_WALL)], Lt);
  b.ext('Camisa y aislamiento', XY(S), [circ(D1), circ(d1 - 1.2)], J);
  b.ext('Cordón central', XY(S + J / 2 - 2), [circ(D1 + 6), circ(D1 - 2)], 4);
  for (const z of [8, Lt - 14]) b.ext('Junta EPDM', XY(z), [circ(d1 + 2), circ(d1 - 1.2)], 6);
  const d = doc(s, `ESP-ACOPAIS-M-Ø${d1}`, `Acoplamiento aislado macho Ød1 ${d1} / ØD1 ${D1} · machos ${S} mm · L ${Lt} mm · m ${kgs(m)} kg (DET. 4O-1, TABLE 4O-1)`,
    [['d1', d1, 'Ø nominal'], ['D1', D1, 'Ø exterior aislado']]);
  d.iProperties.material = insPartMat('Acoplamiento macho', d1, D1); d.iProperties.stockNumber = ''; d.iProperties.designer = 'Centro de contenido · Espirotubo aislado';
  d.features = b.f; d.epoints = [insEp('ep1', d1, [0, 0, S], [0, 0, -1], true), insEp('ep2', d1, [0, 0, S + J], [0, 0, 1], true)]; // las camisas de los tubos topan con la del acoplamiento
  return d;
}
/** Acoplamiento aislado hembra (DET. 4P-1): camisa ØD1 y tubo Ød1 de longitud L con nervio central; recibe los tubos interiores salientes */
function makeInsCouplingF(s: SpiroSpec): PartDoc {
  const r = INS_CPL_F.find((x) => x[0] === s.D); if (!r) throw new Error(`Acoplamiento aislado hembra: Ød1 ${s.D} fuera de la TABLE 4P-1`);
  const [d1, D1, L, m] = r, b = new B();
  b.ext('Camisa, aislamiento y tubo', XY(), [circ(D1), circ(d1)], L);
  b.ext('Nervio central', XY(L / 2 - 3), [circ(d1 + 0.2), circ(d1 - 8)], 6);
  const d = doc(s, `ESP-ACOPAIS-H-Ø${d1}`, `Acoplamiento aislado hembra Ød1 ${d1} / ØD1 ${D1} · L ${L} mm · m ${kgs(m)} kg (DET. 4P-1, TABLE 4P-1)`,
    [['d1', d1, 'Ø nominal'], ['D1', D1, 'Ø exterior aislado'], ['L', L, 'Longitud (TABLE 4P-1)']]);
  d.iProperties.material = insPartMat('Acoplamiento hembra', d1, D1); d.iProperties.stockNumber = ''; d.iProperties.designer = 'Centro de contenido · Espirotubo aislado';
  d.features = b.f;
  const S = Math.min(INS_SOCK, L / 2);
  void S; d.epoints = [insEp('ep1', d1, [0, 0, 0], [0, 0, -1]), insEp('ep2', d1, [0, 0, L], [0, 0, 1])];
  return d;
}
/** Tapa (end cap) aislada macho (DET. 4Q-1): fondo ØD, camisa con aislamiento y tubo interior Ød saliente 50 mm; longitud total L */
function makeInsCapM(s: SpiroSpec): PartDoc {
  const r = INS_CAP_M.find((x) => x[0] === s.D); if (!r) throw new Error(`Tapa aislada macho: Ød ${s.D} fuera de la TABLE 4Q-1`);
  const [dn, D, L, m] = r, S = INS_SOCK, b = new B();
  b.ext('Fondo', XY(), [circ(D + 4)], 2);
  const Lj = insCapJ(L);
  b.ext('Camisa y aislamiento', XY(2), [circ(D), circ(dn - 1.2)], Lj);
  b.ext('Tubo interior (macho)', XY(Lj), [circ(dn - 1), circ(dn - 1 - 2 * INS_WALL)], S + 2);
  b.ext('Junta EPDM', XY(L - 14), [circ(dn + 2), circ(dn - 1.2)], 6);
  const d = doc(s, `ESP-TAPAIS-M-Ø${dn}`, `Tapa (end cap) aislada macho Ød ${dn} / ØD ${D} · L ${L} mm · macho ${S} mm · m ${kgs(m)} kg (DET. 4Q-1, TABLE 4Q-1)`,
    [['d', dn, 'Ø nominal'], ['D', D, 'Ø exterior aislado'], ['L', L, 'Longitud (TABLE 4Q-1)']]);
  d.iProperties.material = insPartMat('Tapa macho', dn, D); d.iProperties.stockNumber = ''; d.iProperties.designer = 'Centro de contenido · Espirotubo aislado';
  d.features = b.f; d.epoints = [insEp('ep1', dn, [0, 0, 2 + Lj], [0, 0, 1], true)]; // la camisa topa con la del tubo; el macho entra 50 mm
  return d;
}
/** TABLE 4U-2 · conducto circular estanco (tubo de acero, no espirotubo): [Ød nom, ØD, M kg/m, e, COPIC] */
export const TIGHT_TUBE: [number, number, number, number, string][] = [[80, 88.9, 6.81, 3.2, '11168011'], [90, 101.6, 8.76, 3.6, '11168010'], [100, 114.3, 9.9, 3.6, '11168009'], [125, 139.7, 13.5, 4, '11168008'], [150, 168.3, 18.1, 4.5, '11168007'], [180, 193.7, 25, 5.4, '11168006']];
/** TABLE 4V-2 · codos de radio corto para soldadura a tope: [Ød nom, ØD, M kg, e, a (radio), COPIC] */
export const BW_ELBOW: Record<90 | 45, [number, number, number, number, number, string][]> = {
  90: [[80, 88.9, 1.22, 3.2, 114, '24206066'], [100, 114.3, 8.76, 3.6, 152, '24206063'], [125, 139.7, 9.9, 4, 190, '24206061'], [150, 168.3, 13.5, 4.5, 229, '24206059'], [175, 193.7, 18.1, 5.6, 270, '24206058']],
  45: [[80, 88.9, 1.22, 3.2, 114, '24221R46'], [100, 114.3, 2.36, 3.6, 152, '24221R43'], [125, 139.7, 4.01, 4, 190, '24221R41'], [150, 168.3, 6.53, 4.5, 229, '24221R39'], [175, 193.7, 11, 5.6, 270, '24221R38']],
};
export const tightMat = (OD: number) => `Conducto estanco Ø${OD} (equivalente)`;
export const bwElbowMat = (ang: number, OD: number) => `Codo ${ang}° SW a tope Ø${OD} (equivalente)`;
{
  const reg = (name: string, m: number, v: number) => { if (!MATERIALS.some((x) => x.name === name)) MATERIALS.push({ name, density: Math.round(m / v), color: '#8d939b' }); };
  for (const r of TIGHT_TUBE) reg(tightMat(r[1]), r[2], Aann(r[1], r[1] - 2 * r[3]) * 1000 * 1e-9); // M por metro
  for (const ang of [90, 45] as const) for (const r of BW_ELBOW[ang]) reg(bwElbowMat(ang, r[1]), r[2], Aann(r[1], r[1] - 2 * r[3]) * r[4] * ((ang * Math.PI) / 180) * 1e-9);
}
const tightEp = (id: string, OD: number, point: V3, dir: V3): EPoint => ({ id, name: `Estanco Ø${OD}`, kind: 'insert', point, dir, radius: OD / 2,
  mouth: { shape: 'round', W: OD, H: OD, D: OD, xdir: Math.abs(dir[0]) > 0.9 ? [0, 0, 1] : [1, 0, 0], male: false } });
function makeTightTube(s: SpiroSpec): PartDoc {
  const r = TIGHT_TUBE.find((x) => x[0] === s.D); if (!r) throw new Error(`Conducto estanco: Ød ${s.D} fuera de la TABLE 4U-2`);
  const [dn, OD, M, e, copic] = r, L = s.L && s.L > 0 ? s.L : 3000, b = new B();
  b.ext('Tubo', XY(), [circ(OD), circ(OD - 2 * e)], L);
  const d = doc(s, `EST-TUBO-Ø${OD}x${e}-${L}`, `Conducto circular estanco Ød ${dn} · ØD ${OD} × ${dec(e)} mm · L ${L} mm · M ${dec(M)} kg/m (${dec(Math.round(M * L / 100) / 10)} kg) · extremos para soldadura a tope (TABLE 4U-2)`,
    [['d', dn, 'Ø nominal'], ['D', OD, 'Ø exterior'], ['e', e, 'Espesor'], ['L', L, 'Longitud']]);
  d.iProperties.stockNumber = copic; d.iProperties.material = tightMat(OD); d.iProperties.designer = 'Centro de contenido · Conducto estanco';
  d.features = b.f; d.epoints = [tightEp('ep1', OD, [0, 0, 0], [0, 0, -1]), tightEp('ep2', OD, [0, 0, L], [0, 0, 1])];
  return d;
}
function makeBwElbow(s: SpiroSpec): PartDoc {
  const ang = s.kind === 'elbowBW45' ? 45 : 90, r = BW_ELBOW[ang].find((x) => x[0] === s.D);
  if (!r) throw new Error(`Codo ${ang}° a tope: Ød ${s.D} fuera de la TABLE 4V-2`);
  const [dn, OD, M, e, a, copic] = r, th = (ang * Math.PI) / 180, b = new B();
  const ax: SkEntity = { id: 'ax', type: 'line', a: [f1(a), '-10'], b: [f1(a), '10'], construction: true };
  b.rev(`Codo ${ang}°`, XY(), [circ(OD), circ(OD - 2 * e), ax], 'ax', ang);
  const C: V3 = [a * (1 - Math.cos(th)), 0, a * Math.sin(th)], n: V3 = [Math.sin(th), 0, Math.cos(th)], r3 = (x: number) => Math.round(x * 1000) / 1000;
  const d = doc(s, `EST-CODO${ang}-Ø${OD}x${e}`, `Codo ${ang}° radio corto para soldadura a tope Ød ${dn} · ØD ${OD} × ${dec(e)} mm · a ${a} mm · M ${dec(M)} kg (TABLE 4V-2)`,
    [['d', dn, 'Ø nominal'], ['D', OD, 'Ø exterior'], ['e', e, 'Espesor'], ['a', a, 'Radio (TABLE 4V-2)']]);
  d.iProperties.stockNumber = copic; d.iProperties.material = bwElbowMat(ang, OD); d.iProperties.designer = 'Centro de contenido · Conducto estanco';
  d.features = b.f; d.epoints = [tightEp('ep1', OD, [0, 0, 0], [0, 0, -1]), tightEp('ep2', OD, C.map(r3) as V3, n.map(r3) as V3)];
  return d;
}
/** Tapa de extremo para tubo aislado, hembra (detalle 4R-1): cierra la lana entre el tubo interior y la camisa, con collar de 30 mm */
function makeInsCap(s: SpiroSpec): PartDoc {
  const row = INS_SPIRO.find((r) => r.d === s.D); if (!row) throw new Error(`Tapa de tubo aislado: Ø${s.D} no está en la tabla`);
  const tf = INS_CAP_F.find((x) => x[0] === s.D);
  const t = 0.5, b = new B();
  b.ext('Fondo anular', XY(), [circ(row.D + 2 * t), circ(row.d)], 1);
  b.ext('Collar exterior', XY(), [circ(row.D + 2 * t), circ(row.D)], 30, 'join');
  b.ext('Collar interior', XY(), [circ(row.d + 2 * t + 2), circ(row.d)], 30, 'join');
  const d = doc(s, `ESP-TAPAIS-Ø${row.d}/${row.D}`, `Tapa (end cap) aislada hembra Ød ${row.d} / ØD ${row.D} · collar 30 mm · chapa ${dec(t)} mm${tf ? ` · m ${kgs(tf[2])} kg` : ''} (DET. 4R-1, TABLE 4R-1)`, [['d', row.d, 'Diámetro interior'], ['D', row.D, 'Diámetro exterior']]);
  d.features = b.f;
  if (tf) d.iProperties.material = insPartMat('Tapa hembra', tf[0], tf[1]);
  d.epoints = [{ id: 'ep1', name: `Espirotubo Ø${row.d}`, kind: 'insert', point: [0, 0, 0], dir: [0, 0, -1], radius: row.d / 2, mouth: { shape: 'round', W: row.d, H: row.d, D: row.d, xdir: [1, 0, 0], male: false, spiral: true } }];
  return d;
}

function makeSpiroPart0(s: SpiroSpec): PartDoc {
  resetIds();
  if (!(s.D >= 50)) throw new Error('Diámetro no válido');
  const t = spiroThickness(s);
  switch (s.kind) {
    case 'tube': {
      const L = s.L && s.L > 0 ? s.L : 3000;
      const d = makeHvacPart({ kind: 'duct', std: 'EN', shape: 'round', seam: 'spiral', W: s.D, H: s.D, D: s.D, L, t, ends: 'none', material: s.material });
      d.iProperties.partNumber = `ESP-TUBO-Ø${s.D}-${L}`;
      d.iProperties.description = `${SPYRO_4A2[s.D] ? 'SPYRODUCT HELICOIDAL NWT, GALVANISED STEEL · ' : ''}Espirotubo Ø${s.D} · L ${L} mm · chapa ${dec(t)} mm · grapa helicoidal paso ${spiralPitch(s.D)} mm (EN 1506 / EN 12237${SPYRO_4A2[s.D] ? ', TABLE 4A-2' : ''}) · extremos lisos (hembra)`;
      if (SPYRO_4A2[s.D]) d.iProperties.stockNumber = SPYRO_4A2[s.D].copic;
      d.iProperties.designer = 'Centro de contenido · Espirotubo';
      return d;
    }
    case 'tubeIns': case 'tubeAcu': return makeInsTube(s);
    case 'capIns': return makeInsCap(s);
    case 'elbowIns': return makeInsElbow(s);
    case 'reducerIns': return makeInsReducer(s);
    case 'couplingInsM': return makeInsCouplingM(s);
    case 'couplingInsF': return makeInsCouplingF(s);
    case 'capInsM': return makeInsCapM(s);
    case 'tubeTight': return makeTightTube(s);
    case 'elbowBW90': case 'elbowBW45': return makeBwElbow(s);
    case 'elbow': return makeElbow(s, t);
    case 'tee': case 'tee45': case 'cross': return makeTee(s, t);
    case 'saddle': return makeSaddle(s, t);
    case 'reducer': case 'reducerEcc': return makeReducer(s, t);
    case 'reducerNwt': case 'reducerNwtEcc': return makeNwtReducer(s, t);
    case 'nippleNwt': return makeNwtNipple(s, t);
    case 'elbowNwt': return makeNwtElbow(s, t);
    case 'branchNwt': case 'branchNwtCone': return makeNwtBranch(s, t);
    case 'tee90Nwt': case 'tee90NwtIns': return makeTee90Nwt(s, t);
    case 'nipple': case 'sleeve': case 'capM': case 'capF': return makeUnion(s, t);
    case 'clamp': return makeClamp(s);
    case 'damper': return makeDamper(s, t);
    case 'roofcap': return makeRoofcap(s, t);
  }
}
