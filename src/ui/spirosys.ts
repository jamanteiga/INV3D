// Sistemas de espirotubo (EN, NWT, aislado, estanco): adaptadores macho/hembra y piezas para tender
import { makeSpiroPart, TIGHT_TUBE, isNwt, type SpiroSpec, type SpiroKind } from '../core/spiro';
import { partEPoints } from '../core/epoints';
import { MATERIALS, type PartDoc } from '../core/doc';
import { SPIRO_KINDS } from '../core/spiro';
import { useStore, type State } from '../core/store';
import { mouthOf } from './hvacroute';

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

// ---------------- Medición de espirotubo por COPIC ----------------

const TUBES = new Set<string>(['tube', 'tubeIns', 'tubeAcu', 'tubeTight']);
export interface TakeRow { sys: SpSys; kind: string; type: string; desc: string; D: string; copic: string; unit: 'm' | 'ud'; qty: number; n: number; kg: number; lens?: Map<number, number> }
export interface Takeoff { rows: TakeRow[]; gaskets: { D: number; n: number }[]; byD: { sys: SpSys; D: number; m: number }[]; kg: number; supports: { D: number; n: number; rod: number }[] }

/** COPIC de la pieza (código de 8, catálogo NWT «CAT. ID n», oculto o ninguno) */
export function copicOf(pd: PartDoc, kind: string): string {
  const st = (pd.iProperties.stockNumber ?? '').trim();
  if (/^[0-9]{5}[0-9A-Z]{3}$/.test(st)) return st;
  const cat = /^COPIC CATALOGUE(?:.*ID (\d+))?/.exec(st); if (cat) return cat[1] ? `CAT. ID ${cat[1]}` : 'CATALOGUE';
  if (kind === 'elbowIns') return '(oculto)';
  return '';
}
export function spiroTakeoff(s: State = useStore.getState()): Takeoff {
  const map = new Map<string, TakeRow>(); const gk = new Map<number, number>(); const byD = new Map<string, { sys: SpSys; D: number; m: number }>();
  let kgT = 0;
  const sup = new Map<string, { D: number; n: number; rod: number }>();
  for (const o of s.asm.occurrences) {
    if ((o as { tag?: string }).tag === 'support' && !o.suppressed) {
      const hs = (s.docData(o.part) as { hvacSpec?: { shape: string; D: number; L: number } } | null)?.hvacSpec;
      if (hs?.shape === 'round') { const k = `${hs.D}|${hs.L}`; const x = sup.get(k) ?? sup.set(k, { D: hs.D, n: 0, rod: hs.L }).get(k)!; x.n++; }
      continue;
    }
    if (o.suppressed || (o as { tag?: string }).tag) continue;
    const pd = s.docData(o.part) as PartDoc | null; if (!pd || !('features' in pd)) continue;
    const sp = spiroSpecOf(pd), sys = sysOf(pd); if (!sp?.kind || !sys) continue;
    const vol = s.asmResult?.parts[o.part]?.props?.volume ?? 0, kg = vol * 1e-9 * (MATERIALS.find((m) => m.name === pd.iProperties.material)?.density ?? 7850);
    kgT += kg;
    const tube = TUBES.has(sp.kind), copic = copicOf(pd, sp.kind);
    const Dtxt = [sp.D, sp.D2, sp.D3].filter((x) => x).join(' / ');
    const key = tube ? `${sys}|${sp.kind}|${sp.D}|${copic}` : `${o.part}`;
    let r = map.get(key);
    if (!r) {
      const desc = tube ? `${SPIRO_KINDS[sp.kind as SpiroKind] ?? 'Tubo'} ${sys === 'ins' ? (pd.iProperties.description.match(/Ød \d+ \/ ØD \d+/)?.[0] ?? `Ø${sp.D}`) : sys === 'tight' ? (pd.iProperties.description.match(/ØD [\d.,]+ × [\d.,]+/)?.[0] ?? `Ø${sp.D}`) : `Ø${sp.D}`}` : pd.iProperties.description.split(' · ').slice(0, 2).join(' · ');
      r = { sys, kind: sp.kind, type: SPIRO_KINDS[sp.kind as SpiroKind] ?? sp.kind, desc, D: Dtxt, copic, unit: tube ? 'm' : 'ud', qty: 0, n: 0, kg: 0, lens: tube ? new Map() : undefined };
      map.set(key, r);
    }
    r.n++; r.kg += kg;
    if (tube) {
      const L = sp.L ?? 0; r.qty += L / 1000; r.lens!.set(L, (r.lens!.get(L) ?? 0) + 1);
      const k2 = `${sys}|${sp.D}`; const b = byD.get(k2) ?? byD.set(k2, { sys, D: sp.D!, m: 0 }).get(k2)!; b.m += L / 1000;
    } else r.qty++;
    // juntas EPDM de labio: una por extremo macho de espirotubo EN / NWT con junta
    if ((sys === 'en' || sys === 'nwt') && sp.gasket) for (const e of partEPoints(pd)) { const m = mouthOf(e, pd.iProperties.designer); if (m?.spiral && m.male) gk.set(m.D, (gk.get(m.D) ?? 0) + 1); }
  }
  const ord: SpSys[] = ['en', 'nwt', 'ins', 'tight'];
  const rows = [...map.values()].sort((a, b) => ord.indexOf(a.sys) - ord.indexOf(b.sys) || (b.unit === 'm' ? 1 : 0) - (a.unit === 'm' ? 1 : 0) || a.type.localeCompare(b.type) || a.D.localeCompare(b.D, undefined, { numeric: true }));
  return { supports: [...sup.values()].sort((a, b) => a.D - b.D), rows, gaskets: [...gk.entries()].sort((a, b) => a[0] - b[0]).map(([D, n]) => ({ D, n })), byD: [...byD.values()].sort((a, b) => ord.indexOf(a.sys) - ord.indexOf(b.sys) || a.D - b.D), kg: kgT };
}
export const lensTxt = (r: TakeRow) => (r.lens ? [...r.lens.entries()].sort((a, b) => b[0] - a[0]).map(([L, n]) => `${n} × ${L}`).join(' + ') : '');
