import { refreshEpRefs } from './epoints';
import type { PartDoc } from './doc';
// Subensamblajes: un componente del ensamblaje puede ser otro ensamblaje (.i3a).
// Para resolver, el subensamblaje se trata como un único sólido rígido (su ocurrencia de nivel superior);
// las referencias a caras de sus piezas («padre/hijo») se llevan a coordenadas del subensamblaje.
// Para dibujar y calcular la geometría se «aplana» en ocurrencias virtuales con id «padre/hijo».
import { solveAssembly, xfPoint, xfDir, q, ASM_REF, type AsmDoc, type FaceRef, type Occurrence, type Xform } from './asm';

export type GetDoc = (id: string) => { kind: string; data: unknown } | null;
export interface FlatOcc extends Occurrence { /** ocurrencia de nivel superior a la que pertenece */ sub?: string; /** pose relativa al subensamblaje */ local?: Xform; /** pieza móvil de un subensamblaje flexible */ flexOf?: string }

export const compose = (a: Xform, b: Xform): Xform => ({ pos: xfPoint(a, b.pos), quat: q.mul(a.quat, b.quat) });

/** Piezas de un subensamblaje con su pose respecto a su origen (recursivo, resuelve sus restricciones). */
export function subChildren(asmId: string, get: GetDoc, ev: (s: string) => number, depth = 0): { id: string; name: string; part: string; xf: Xform; hidden?: boolean }[] {
  const e = get(asmId); if (!e || e.kind !== 'assembly' || depth > 6) return [];
  const a = e.data as AsmDoc;
  const sol = solveAssembly(normalizeAsm(a, get, ev), ev).xf;
  const out: { id: string; name: string; part: string; xf: Xform; hidden?: boolean }[] = [];
  for (const o of a.occurrences) {
    if (o.suppressed) continue;
    const x = sol[o.id] ?? o.xf;
    const c = get(o.part);
    if (c?.kind === 'assembly') for (const k of subChildren(o.part, get, ev, depth + 1)) out.push({ id: `${o.id}/${k.id}`, name: `${o.name}/${k.name}`, part: k.part, xf: compose(x, k.xf), hidden: o.hidden || k.hidden });
    else out.push({ id: o.id, name: o.name, part: o.part, xf: x, hidden: o.hidden });
  }
  return out;
}

/** Pose local (dentro del subensamblaje de nivel superior) de una ocurrencia virtual «padre/hijo…». */
function localOf(id: string, asm: AsmDoc, get: GetDoc, ev: (s: string) => number, cache: Map<string, Xform | null>): { top: string; local: Xform } | null {
  const i = id.indexOf('/'); if (i < 0) return null;
  const top = id.slice(0, i), rest = id.slice(i + 1);
  const o = asm.occurrences.find((x) => x.id === top); if (!o) return null;
  const key = `${o.part}|${rest}`;
  if (!cache.has(key)) cache.set(key, subChildren(o.part, get, ev).find((k) => k.id === rest)?.xf ?? null);
  const local = cache.get(key);
  return local ? { top, local } : null;
}

/** Hijos de un subensamblaje flexible que se mueven por separado (piezas directas no fijas en el subensamblaje). */
export function flexMovers(o: Occurrence, get: GetDoc): Occurrence[] {
  if (!o.flexible || o.suppressed) return [];
  const e = get(o.part); if (!e || e.kind !== 'assembly') return [];
  return (e.data as AsmDoc).occurrences.filter((c) => !c.grounded && !c.suppressed && get(c.part)?.kind !== 'assembly');
}
const inv = (x: Xform): Xform => { const qi: [number, number, number, number] = [-x.quat[0], -x.quat[1], -x.quat[2], x.quat[3]]; return { pos: q.rotate(qi, [-x.pos[0], -x.pos[1], -x.pos[2]]), quat: qi }; };
/** Pose local (respecto al subensamblaje) a partir de la pose en el ensamblaje */
export const relXf = (parent: Xform, world: Xform): Xform => compose(inv(parent), world);

const tfRef = (r: FaceRef, occ: string, l: Xform): FaceRef => {
  const tp = (a?: number[]) => { if (!a) return undefined; const out: number[] = []; for (let i = 0; i + 2 < a.length; i += 3) out.push(...xfPoint(l, [a[i], a[i + 1], a[i + 2]])); return out; };
  return { ...r, occ, point: xfPoint(l, r.point), normal: xfDir(l, r.normal), center: r.center ? xfPoint(l, r.center) : undefined, xdir: r.xdir ? xfDir(l, r.xdir) : undefined, seg: tp(r.seg), pts: tp(r.pts) };
};

/** Copia del ensamblaje con las referencias «padre/hijo» expresadas en el subensamblaje de nivel superior.
 *  Subensamblajes flexibles: sus piezas no fijas pasan a ser cuerpos «padre/hijo» del ensamblaje, con sus restricciones internas. */
export function normalizeAsm(asm: AsmDoc, get: GetDoc, ev: (s: string) => number): AsmDoc {
  asm = refreshEpRefs(asm, (id) => { const g = get(id); return g?.kind === 'part' ? (g.data as PartDoc) : null; });
  const flex = asm.occurrences.filter((o) => flexMovers(o, get).length);
  if (!flex.length && !asm.joints.some((j) => j.a.occ.includes('/') || j.b.occ.includes('/') || j.c?.occ.includes('/') || j.d?.occ.includes('/'))) return asm;
  const cache = new Map<string, Xform | null>();
  const flexIds = new Set(flex.flatMap((o) => flexMovers(o, get).map((c) => `${o.id}/${c.id}`)));
  const fix = (r: FaceRef): FaceRef => {
    if (flexIds.has(r.occ)) return r;
    const l = r.occ.includes('/') ? localOf(r.occ, asm, get, ev, cache) : null;
    return l ? tfRef(r, l.top, l.local) : r;
  };
  const occs: Occurrence[] = [...asm.occurrences];
  const joints = asm.joints.map((j) => ({ ...j, a: fix(j.a), b: fix(j.b), c: j.c ? fix(j.c) : undefined, d: j.d ? fix(j.d) : undefined }));
  for (const S of flex) {
    const sub = get(S.part)!.data as AsmDoc, movers = new Set(flexMovers(S, get).map((c) => c.id));
    const loc = new Map(subChildren(S.part, get, ev).map((k) => [k.id, k.xf]));
    for (const c of sub.occurrences) if (movers.has(c.id)) occs.push({ ...c, id: `${S.id}/${c.id}`, name: `${S.name}/${c.name}`, grounded: false, xf: compose(S.xf, S.flexXf?.[c.id] ?? loc.get(c.id) ?? c.xf) });
    // restricciones internas: hijos móviles → «S/hijo»; piezas fijas y origen del subensamblaje → el propio S
    const mapR = (r: FaceRef): FaceRef => {
      if (movers.has(r.occ)) return { ...r, occ: `${S.id}/${r.occ}` };
      if (r.occ === ASM_REF) return { ...r, occ: S.id };
      const l = loc.get(r.occ) ?? (r.occ.includes('/') ? subChildren(S.part, get, ev).find((k) => k.id === r.occ)?.xf : undefined);
      return l ? tfRef(r, S.id, l) : { ...r, occ: S.id };
    };
    for (const j of sub.joints) if (!j.suppressed) joints.push({ ...j, id: `${S.id}/${j.id}`, a: mapR(j.a), b: mapR(j.b), c: j.c ? mapR(j.c) : undefined, d: j.d ? mapR(j.d) : undefined });
  }
  return { ...asm, occurrences: occs, joints };
}

export const hasSubs = (asm: AsmDoc, get: GetDoc) => asm.occurrences.some((o) => get(o.part)?.kind === 'assembly');

/** Ensamblaje aplanado para dibujar y calcular: las ocurrencias de subensamblaje se sustituyen por sus piezas. */
export function expandAsm(asm: AsmDoc, solved: Record<string, Xform>, get: GetDoc, ev: (s: string) => number): AsmDoc & { occurrences: FlatOcc[] } {
  const occ: FlatOcc[] = [];
  for (const o of asm.occurrences) {
    const x = solved[o.id] ?? o.xf;
    if (get(o.part)?.kind !== 'assembly') { occ.push({ ...o, xf: x }); continue; }
    if (o.suppressed) continue;
    const mv = new Set(flexMovers(o, get).map((c) => c.id));
    for (const k of subChildren(o.part, get, ev)) {
      const id = `${o.id}/${k.id}`;
      if (mv.has(k.id)) { occ.push({ id, name: `${o.name}/${k.name}`, part: k.part, xf: solved[id] ?? compose(x, o.flexXf?.[k.id] ?? k.xf), grounded: false, hidden: o.hidden || k.hidden, flexOf: o.id }); continue; }
      occ.push({ id, name: `${o.name}/${k.name}`, part: k.part, xf: compose(x, k.xf), local: k.xf, grounded: true, hidden: o.hidden || k.hidden, sub: o.id });
    }
  }
  return { ...asm, occurrences: occ, joints: [], patterns: [] };
}
