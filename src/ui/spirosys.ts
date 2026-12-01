// Sistemas de espirotubo (EN, NWT, aislado, estanco): adaptadores macho/hembra y piezas para tender
import { makeSpiroPart, TIGHT_TUBE, isNwt, type SpiroSpec, type SpiroKind } from '../core/spiro';
import { partEPoints } from '../core/epoints';
import type { PartDoc } from '../core/doc';

export type SpSys = 'ins' | 'tight' | 'nwt' | 'en';
const INS = new Set<SpiroKind>(['tubeIns', 'tubeAcu', 'capIns', 'tee90NwtIns', 'elbowIns', 'reducerIns', 'couplingInsM', 'couplingInsF', 'capInsM']);
const TIGHT = new Set<SpiroKind>(['tubeTight', 'elbowBW90', 'elbowBW45']);
const MAT = 'Acero galvanizado DX51D+Z275';

/** Especificación de espirotubo de una pieza (guardada; en piezas antiguas, deducida del nº de pieza) */
export function spiroSpecOf(pd: PartDoc | null | undefined): Partial<SpiroSpec> | null {
  if (!pd) return null;
  const sp = (pd as { spiroSpec?: SpiroSpec }).spiroSpec; if (sp) return sp;
  const pn = pd.iProperties?.partNumber ?? '';
  if (/^ESP-AIS/.test(pn)) return { kind: 'tubeIns' };
  if (/^ESP-(CODOAIS|REDAIS|ACOPAIS|TAPAIS)|^NWT-TE90AIS/.test(pn)) return { kind: 'elbowIns' };
  if (/^EST-/.test(pn)) return { kind: 'tubeTight' };
  if (/^NWT-/.test(pn)) return { kind: 'reducerNwt' };
  if (/^ESP-/.test(pn)) return { kind: 'tube' };
  return null;
}
export function sysOf(pd: PartDoc | null | undefined): SpSys | null {
  const sp = spiroSpecOf(pd); if (!sp?.kind) return null;
  return INS.has(sp.kind) ? 'ins' : TIGHT.has(sp.kind) ? 'tight' : isNwt(sp.kind) ? 'nwt' : 'en';
}
export const SYS_NAME: Record<SpSys, string> = { ins: 'espirotubo aislado', tight: 'conducto estanco', nwt: 'espirotubo NWT', en: 'espirotubo' };
/** Adaptador entre dos bocas de espirotubo del mismo género: hembra-hembra → macho; macho-macho → hembra */
export function adapterDoc(sys: SpSys, bothMale: boolean, D: number): PartDoc | null {
  if (sys === 'tight') return null;
  try {
    if (sys === 'ins') return makeSpiroPart({ kind: bothMale ? 'couplingInsF' : 'couplingInsM', D, material: MAT } as SpiroSpec);
    return makeSpiroPart({ kind: bothMale ? 'sleeve' : 'nipple', D, gasket: true, material: MAT } as SpiroSpec);
  } catch { return null; }
}
/** Distancia entre las bocas ep1 y ep2 de una pieza recta */
export function epGap(doc: PartDoc | null): number {
  if (!doc) return 0; const e = partEPoints(doc); const a = e.find((x) => x.id === 'ep1'), b = e.find((x) => x.id === 'ep2'); if (!a || !b) return 0;
  return Math.hypot(b.point[0] - a.point[0], b.point[1] - a.point[1], b.point[2] - a.point[2]);
}
/** Ø nominal del sistema a partir de la boca (en estanco la boca es el Ø exterior) */
export function nominalD(sys: SpSys, mouthD: number, pd?: PartDoc | null): number {
  const sp = spiroSpecOf(pd);
  if (sys === 'tight') return sp?.D && TIGHT_TUBE.some((r) => r[0] === sp.D) ? sp.D : TIGHT_TUBE.find((r) => Math.abs(r[1] - mouthD) < 0.5)?.[0] ?? mouthD;
  return mouthD;
}
export const tubeMax = (sys: SpSys) => (sys === 'tight' ? 6000 : 3000);
export function tubeDoc(sys: SpSys, D: number, L: number, acu = false): PartDoc {
  const kind: SpiroKind = sys === 'ins' ? (acu ? 'tubeAcu' : 'tubeIns') : sys === 'tight' ? 'tubeTight' : 'tube';
  return makeSpiroPart({ kind, D, L: Math.round(L), gasket: true, material: MAT } as SpiroSpec);
}
export function elbowDoc(sys: SpSys, D: number, angle = 90): PartDoc {
  if (sys === 'ins') return makeSpiroPart({ kind: 'elbowIns', D, angle, material: MAT } as SpiroSpec);
  if (sys === 'tight') return makeSpiroPart({ kind: angle === 45 ? 'elbowBW45' : 'elbowBW90', D, material: MAT } as SpiroSpec);
  if (sys === 'nwt') { try { return makeSpiroPart({ kind: 'elbowNwt', D, angle, rd: 1.5, gasket: true, material: MAT } as SpiroSpec); } catch { /* Ø fuera de NWT */ } }
  return makeSpiroPart({ kind: 'elbow', D, angle, rd: 1, gasket: true, material: MAT } as SpiroSpec);
}
