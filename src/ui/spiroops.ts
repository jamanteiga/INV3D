// Operaciones de ramal para espirotubo: cambiar Ø (con reducción), convertir a otro sistema (EN / NWT / aislado),
// insertar una derivación en mitad de un tubo y soportes con abrazadera. Mantienen las uniones por ePoints y ponen
// los manguitos / acoplamientos que hagan falta entre bocas del mismo género.
import * as THREE from 'three';
import { useStore } from '../core/store';
import { partEPoints, epRef, type EPoint } from '../core/epoints';
import { q as qq, type Xform } from '../core/asm';
import { v3, type PartDoc, type V3 } from '../core/doc';
import { makeSpiroPart, INS_ELBOW, INS_RED, NWT_D, NWT_ELBOW_ANGLES, SPIRO_ANGLES, type SpiroSpec, type SpiroKind } from '../core/spiro';
import * as R from './hvacroute';
import { asmActions, foranJoint, foranJoinExt, epGroup } from './actions';
import { sysOf, adapterDoc, SYS_NAME, type SpSys } from './spirosys';
import { setTurnV } from '../ai/asmtools';

const S = () => useStore.getState();
const ADAPTERS = new Set<SpiroKind>(['nipple', 'sleeve', 'nippleNwt', 'couplingInsM', 'couplingInsF']);
const TUBES = new Set<SpiroKind>(['tube', 'tubeIns', 'tubeAcu', 'tubeTight']);
const docOf = (occ: string) => { const o = S().asm.occurrences.find((x) => x.id === occ); return o ? (S().docData(o.part) as PartDoc | null) : null; };
export const specOfOcc = (occ: string): SpiroSpec | null => (docOf(occ) as (PartDoc & { spiroSpec?: SpiroSpec }) | null)?.spiroSpec ?? null;
export const isSpiroTube = (occ: string) => { const sp = specOfOcc(occ); return !!sp && TUBES.has(sp.kind); };
const partFor = (doc: PartDoc) => { const fn = doc.iProperties.partNumber.replace(/[\\/:*?"<>|]+/g, '_') + '.i3p'; return S().docs.find((d) => d.fileName === fn)?.id ?? S().addDocument('part', doc, fn, false); };
/** Las posiciones resueltas están en o.xf (commitAsm resuelve en el acto): se olvidan las del último cálculo del núcleo */
const fresh = () => { const r = S().asmResult; if (r) useStore.setState({ asmResult: { ...r, xf: {} } }); };
const male = (occ: string, ep: string): boolean | null => {
  const pd = docOf(occ); const e = pd && partEPoints(pd).find((x) => x.id === ep); const m = e && R.mouthOf(e, pd!.iProperties.designer);
  return m?.spiral ? !!m.male : null;
};
const usedEps = (occ: string) => new Set(S().asm.joints.filter((j) => j.ep && (j.a.occ === occ || j.b.occ === occ)).map((j) => (j.a.occ === occ ? j.ep!.a : j.ep!.b)));
const freePort = (occ: string, prefer?: string) => { const pd = docOf(occ); if (!pd) return null; const u = usedEps(occ); const P = R.portsOf(pd).filter((e) => !e.isDefault && !u.has(e.id)); return P.find((e) => e.id === prefer) ?? P[0] ?? null; };
const sysOfOcc = (occ: string) => sysOf(docOf(occ));

/** Coloca la pieza pid unida a la boca (occ, ep); devuelve el componente nuevo */
function placeOn(pid: string, occ: string, ep: string, noAdapter = true, toward?: THREE.Vector3): string | null {
  fresh();
  const F = R.epFrame(occ, ep); if (!F) return null;
  if (toward) setTurnV(F, toward);
  useStore.setState({ createTarget: { occ, ref: epRef(F.e, occ), ep, epKind: F.e.kind, label: F.name, pW: [F.P.x, F.P.y, F.P.z], nW: [F.D.x, F.D.y, F.D.z] } });
  const before = new Set(S().asm.occurrences.map((o) => o.id));
  asmActions.placeAtTarget(pid, [], { noRecurse: true, noAdapter });
  fresh();
  const nw = S().asm.occurrences.filter((o) => !before.has(o.id));
  return nw[nw.length - 1]?.id ?? null;
}
/** Une la boca (b, bEp) a la boca (a, aEp); si son del mismo género intercala el manguito / acoplamiento */
function joinWithAdapter(b: string, bEp: string, a: string, aEp: string, sysHint?: SpSys) {
  fresh();
  const ma = male(a, aEp), mb = male(b, bEp);
  let to = a, toEp = aEp;
  if (ma != null && mb != null && ma === mb) {
    const sa = sysOfOcc(a), sb = sysOfOcc(b); const sys: SpSys = sysHint ?? (sa === 'ins' || sb === 'ins' ? 'ins' : sa ?? sb ?? 'en');
    const F = R.epFrame(a, aEp); const ad = F?.m ? adapterDoc(sys, ma, F.m.D) : null;
    if (ad) { const aid = placeOn(partFor(ad), a, aEp, true); const out = aid && freePort(aid); if (aid && out) { to = aid; toEp = out.id; } }
  }
  fresh();
  const F = R.epFrame(to, toEp); const pd = docOf(b); const e = pd && partEPoints(pd).find((x) => x.id === bEp);
  if (F && pd && e) foranJoinExt(b, pd, e as EPoint, to, F);
  fresh();
}
/** Quita los manguitos / acoplamientos de la lista y une directamente las piezas que unían */
function removeAdapters(ids: string[]) {
  let n = 0;
  for (const id of ids) {
    const sp = specOfOcc(id); if (!sp || !ADAPTERS.has(sp.kind)) continue;
    const js = S().asm.joints.filter((j) => j.ep && (j.a.occ === id || j.b.occ === id));
    if (js.length !== 2) continue;
    const side = (j: typeof js[number]) => (j.a.occ === id ? { other: j.b.occ, otherEp: j.ep!.b } : { other: j.a.occ, otherEp: j.ep!.a });
    // la de arriba es aquella en la que el manguito «cuelga» (es la «a»)
    const up = js.find((j) => j.a.occ === id) ?? js[0], dn = js.find((j) => j !== up)!;
    const U = side(up), Dn = side(dn);
    S().commitAsm((a) => { a.occurrences = a.occurrences.filter((o) => o.id !== id); a.joints = a.joints.filter((j) => j.id !== up.id && j.id !== dn.id); });
    fresh();
    const F = R.epFrame(U.other, U.otherEp); const pd = docOf(Dn.other); const e = pd && partEPoints(pd).find((x) => x.id === Dn.otherEp);
    if (F && pd && e) foranJoinExt(Dn.other, pd, e as EPoint, U.other, F);
    fresh(); n++;
  }
  return n;
}
/** Revisa las uniones de las piezas indicadas y pone los manguitos que falten (bocas del mismo género) */
function fixAdapters(ids: string[], sysHint?: SpSys) {
  let n = 0; const set = new Set(ids);
  const todo = S().asm.joints.filter((j) => j.ep && !j.suppressed && (set.has(j.a.occ) || set.has(j.b.occ)));
  for (const j of todo) {
    const ma = male(j.b.occ, j.ep!.b), mb = male(j.a.occ, j.ep!.a);
    if (ma == null || mb == null || ma !== mb) continue;
    S().commitAsm((a) => { a.joints = a.joints.filter((x) => x.id !== j.id); });
    joinWithAdapter(j.a.occ, j.ep!.a, j.b.occ, j.ep!.b, sysHint); n++;
  }
  return n;
}
const nearest = (v: number, list: number[]) => list.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a), list[0]);

// ---------------- 1. Cambiar el Ø de un ramal ----------------
export async function changeSpiroD(occ: string, newD: number) {
  const s = S(); const sp0 = specOfOcc(occ);
  if (!sp0) { s.notify('Cambiar Ø: la pieza no es de espirotubo creada con el generador (vuelve a colocarla desde HVAC › Espirotubo)', 'error'); return; }
  const oldD = sp0.D; if (newD === oldD) return;
  const ids = epGroup(occ); const repl = new Map<string, string>(); const fail: string[] = [];
  for (const id of ids) {
    const sp = specOfOcc(id); if (!sp || sp.D !== oldD) continue;
    const ns: SpiroSpec = { ...sp, D: newD };
    if (sp.D2 != null) ns.D2 = sp.D2 === oldD ? newD : Math.min(sp.D2, newD);
    if (sp.D3 != null) ns.D3 = sp.D3 === oldD ? newD : Math.min(sp.D3, newD);
    if ((sp.kind.startsWith('reducer')) && ns.D2! >= newD) { fail.push(`${S().asm.occurrences.find((o) => o.id === id)?.name}: la reducción quedaría sin reducir`); continue; }
    try { repl.set(id, partFor(makeSpiroPart(ns))); } catch (e) { fail.push(`${S().asm.occurrences.find((o) => o.id === id)?.name}: ${(e as Error).message}`); }
  }
  if (!repl.size) { s.notify(`Cambiar Ø: ninguna pieza del ramal admite Ø${newD}${fail.length ? ` (${fail[0]})` : ''}`, 'error'); return; }
  const jIn = foranJoint(occ);
  S().commitAsm((a) => { for (const o of a.occurrences) if (repl.has(o.id)) { o.part = repl.get(o.id)!; o.name = `${(S().docs.find((d) => d.id === o.part)?.fileName ?? o.name).replace(/\.i3p$/, '')}:${o.name.split(':').pop()}`; } });
  fresh();
  let red = '';
  if (jIn?.ep && repl.has(occ)) {
    const me = jIn.a.occ === occ ? 'a' : 'b'; const up = me === 'a' ? jIn.b : jIn.a; const upEp = jIn.ep[me === 'a' ? 'b' : 'a'], myEp = jIn.ep[me];
    const Fu = R.epFrame(up.occ, upEp); const sys = sysOfOcc(occ) ?? 'en';
    if (Fu?.m && Math.abs(Fu.m.D - newD) > 0.5) {
      const big = Math.max(Fu.m.D, newD), small = Math.min(Fu.m.D, newD);
      let rd: PartDoc | null = null;
      try {
        if (sys === 'tight') throw new Error('el conducto estanco no tiene reducción en catálogo');
        if (sys === 'ins') { if (!INS_RED.some((r) => r[0] === big && r[1] === small)) throw new Error(`no hay reducción aislada Ø${big}/Ø${small} (TABLE 4Ñ-1)`); rd = makeSpiroPart({ kind: 'reducerIns', D: big, D2: small, material: sp0.material } as SpiroSpec); }
        else if (sys === 'nwt' && NWT_D.includes(big) && NWT_D.includes(small)) rd = makeSpiroPart({ kind: 'reducerNwt', D: big, D2: small, gasket: sp0.gasket, material: sp0.material } as SpiroSpec);
        else rd = makeSpiroPart({ kind: 'reducer', D: big, D2: small, gasket: sp0.gasket, material: sp0.material } as SpiroSpec);
      } catch (e) { s.notify(`Reducción: ${(e as Error).message}. Pon la reducción a mano.`, 'error'); }
      if (rd) {
        S().commitAsm((a) => { a.joints = a.joints.filter((j) => j.id !== jIn.id); });
        const rid = placeOn(partFor(rd), up.occ, upEp, false);
        const out = rid && freePort(rid);
        if (rid && out) { joinWithAdapter(occ, myEp, rid, out.id, sys); red = `, con ${rd.iProperties.description.split(' · ')[0]}`; }
      }
    }
  }
  useStore.setState({ selItem: occ, selGroup: null });
  s.notify(`Ø del ramal: Ø${oldD} → Ø${newD} en ${repl.size} pieza(s)${red}${fail.length ? ` · sin cambiar: ${fail.join('; ')}` : ''}`, fail.length ? 'error' : 'info');
}
export function changeSpiroDPrompt(occ: string) {
  const sp = specOfOcc(occ); if (!sp) { S().notify('Cambiar Ø: la pieza no es de espirotubo creada con el generador', 'error'); return; }
  const v = prompt(`Nuevo Ø del ramal de ${SYS_NAME[sysOfOcc(occ) ?? 'en']} (actual Ø${sp.D})`, String(sp.D)); const d = v ? parseFloat(v.replace(',', '.')) : NaN;
  if (d > 0) void changeSpiroD(occ, d);
}

// ---------------- 5. Convertir un ramal a otro sistema ----------------
function convertSpec(sp: SpiroSpec, to: SpSys): SpiroSpec | null | 'same' {
  const k = sp.kind, base = { ...sp };
  const ang = (list: number[]) => nearest(sp.angle ?? 90, list);
  const insAngles = Object.keys(INS_ELBOW).map(Number);
  const isTube = TUBES.has(k) && k !== 'tubeTight';
  const isElbow = k === 'elbow' || k === 'elbowNwt' || k === 'elbowIns';
  const isTee90 = k === 'tee' || k === 'tee90Nwt' || k === 'tee90NwtIns';
  const isTee45 = k === 'tee45' || k === 'branchNwt' || k === 'branchNwtCone';
  const isRed = k === 'reducer' || k === 'reducerEcc' || k === 'reducerNwt' || k === 'reducerNwtEcc' || k === 'reducerIns';
  const ecc = k === 'reducerEcc' || k === 'reducerNwtEcc';
  const capM = k === 'capM' || k === 'capInsM', capF = k === 'capF' || k === 'capIns';
  const br = sp.D3 ?? sp.D2 ?? sp.D;
  if (to === 'ins') {
    if (isTube) return k === 'tubeIns' || k === 'tubeAcu' ? 'same' : { ...base, kind: 'tubeIns', L: sp.L };
    if (isElbow) return k === 'elbowIns' ? 'same' : { ...base, kind: 'elbowIns', angle: ang(insAngles) };
    if (isTee90) return k === 'tee90NwtIns' ? 'same' : { ...base, kind: 'tee90NwtIns', D2: undefined, D3: br };
    if (isRed) return k === 'reducerIns' ? 'same' : { ...base, kind: 'reducerIns' };
    if (capM) return k === 'capInsM' ? 'same' : { ...base, kind: 'capInsM' };
    if (capF) return k === 'capIns' ? 'same' : { ...base, kind: 'capIns' };
    return null;
  }
  if (to === 'nwt') {
    if (isTube) return k === 'tube' ? 'same' : { ...base, kind: 'tube' };
    if (isElbow) { const a = ang(NWT_ELBOW_ANGLES); return k === 'elbowNwt' ? 'same' : { ...base, kind: 'elbowNwt', angle: a, rd: a === 90 ? 1.5 : 1 }; }
    if (isTee90) return k === 'tee90Nwt' ? 'same' : { ...base, kind: 'tee90Nwt', D2: undefined, D3: br };
    if (isTee45) return k === 'branchNwt' || k === 'branchNwtCone' ? 'same' : { ...base, kind: 'branchNwt', D2: undefined, D3: br };
    if (isRed) return k === 'reducerNwt' || k === 'reducerNwtEcc' ? 'same' : { ...base, kind: ecc ? 'reducerNwtEcc' : 'reducerNwt' };
    if (capM) return k === 'capM' ? 'same' : { ...base, kind: 'capM' };
    if (capF) return k === 'capF' ? 'same' : { ...base, kind: 'capF' };
    return null;
  }
  if (to === 'en') {
    if (isTube) return k === 'tube' ? 'same' : { ...base, kind: 'tube' };
    if (isElbow) return k === 'elbow' ? 'same' : { ...base, kind: 'elbow', angle: ang(SPIRO_ANGLES), rd: 1 };
    if (isTee90) return k === 'tee' ? 'same' : { ...base, kind: 'tee', D2: br, D3: undefined };
    if (isTee45) return k === 'tee45' ? 'same' : { ...base, kind: 'tee45', D2: br, D3: undefined };
    if (isRed) return k === 'reducer' || k === 'reducerEcc' ? 'same' : { ...base, kind: ecc ? 'reducerEcc' : 'reducer' };
    if (capM) return k === 'capM' ? 'same' : { ...base, kind: 'capM' };
    if (capF) return k === 'capF' ? 'same' : { ...base, kind: 'capF' };
    return null;
  }
  return null;
}
export async function convertBranch(occ: string, to: SpSys) {
  const s = S(); if (!specOfOcc(occ)) { s.notify('Convertir: la pieza no es de espirotubo creada con el generador', 'error'); return; }
  let ids = epGroup(occ).filter((id) => specOfOcc(id));
  const nAd = removeAdapters(ids);
  ids = ids.filter((id) => S().asm.occurrences.some((o) => o.id === id));
  const repl = new Map<string, string>(); const skip: string[] = [];
  for (const id of ids) {
    const sp = specOfOcc(id)!; const name = S().asm.occurrences.find((o) => o.id === id)?.name ?? id;
    if (to === 'ins' && TUBES.has(sp.kind) && (sp.L ?? 0) > 3000) { skip.push(`${name}: L ${sp.L} > 3000 mm (tubo aislado)`); continue; }
    const ns = convertSpec(sp, to); if (ns === 'same') continue;
    if (!ns) { skip.push(`${name}: sin equivalente`); continue; }
    try { repl.set(id, partFor(makeSpiroPart(ns))); } catch (e) { skip.push(`${name}: ${(e as Error).message}`); }
  }
  if (repl.size) S().commitAsm((a) => { for (const o of a.occurrences) if (repl.has(o.id)) { o.part = repl.get(o.id)!; o.name = `${(S().docs.find((d) => d.id === o.part)?.fileName ?? o.name).replace(/\.i3p$/, '')}:${o.name.split(':').pop()}`; } });
  fresh();
  const nFix = fixAdapters(ids, to);
  useStore.setState({ selItem: occ, selGroup: null });
  s.notify(`Ramal convertido a ${SYS_NAME[to]}: ${repl.size} pieza(s) sustituidas${nAd || nFix ? `, manguitos/acoplamientos: ${nAd} quitados y ${nFix} puestos` : ''}${skip.length ? ` · sin convertir: ${skip.slice(0, 4).join('; ')}${skip.length > 4 ? '…' : ''}` : ''}`, skip.length ? 'error' : 'info');
}

// ---------------- 4. Derivación en mitad de un tubo ----------------
/** Distancia del punto pW al extremo de entrada del tubo, a lo largo de su eje */
export function distAlongSpiro(occ: string, pW: V3): number {
  const o = S().asm.occurrences.find((x) => x.id === occ)!; const pd = docOf(occ)!;
  const e1 = partEPoints(pd).find((e) => e.id === 'ep1')!, e2 = partEPoints(pd).find((e) => e.id === 'ep2')!;
  const X: Xform = S().asmResult?.xf[occ] ?? o.xf; const conj = (q: Xform['quat']): Xform['quat'] => [-q[0], -q[1], -q[2], q[3]];
  const loc = qq.rotate(conj(X.quat), v3.sub(pW, X.pos) as V3) as V3;
  const a = new THREE.Vector3(...e1.point), b = new THREE.Vector3(...e2.point), L = a.distanceTo(b), u = b.clone().sub(a).normalize();
  const z = new THREE.Vector3(...loc).sub(a).dot(u);
  const jIn = foranJoint(occ); const eIn = jIn?.ep ? (jIn.a.occ === occ ? jIn.ep.a : jIn.ep.b) : 'ep1';
  return Math.max(0, Math.min(L, eIn === 'ep2' ? L - z : z));
}
export interface TeeOpts { kind: 'tee90' | 'tee45'; D2: number; toward: V3 }
/** Derivaciones posibles para el tubo (por sistema) */
export function teeChoices(occ: string): { kinds: ('tee90' | 'tee45')[]; d2: (k: 'tee90' | 'tee45') => number[]; sys: SpSys } | null {
  const sp = specOfOcc(occ); const sys = sysOfOcc(occ); if (!sp || !sys || sys === 'tight') return null;
  const D = sp.D;
  const tryD = (k: 'tee90' | 'tee45') => {
    const out: number[] = [];
    const cands = sys === 'en' ? [80, 100, 125, 140, 150, 160, 180, 200, 224, 250, 280, 300, 315, 355, 400, 450, 500, 560, 600, 630, 710, 800, 900, 1000, 1120, 1250] : NWT_D;
    for (const d of cands) { if (d > D) continue; try { teeDoc(sys, D, d, k, sp); out.push(d); } catch { /* no hay */ } }
    return out;
  };
  const kinds: ('tee90' | 'tee45')[] = sys === 'ins' ? ['tee90'] : ['tee90', 'tee45'];
  return { kinds, d2: tryD, sys };
}
function teeDoc(sys: SpSys, D: number, D2: number, k: 'tee90' | 'tee45', sp: SpiroSpec): PartDoc {
  const m = { material: sp.material, gasket: sp.gasket ?? true };
  if (sys === 'ins') return makeSpiroPart({ kind: 'tee90NwtIns', D, D3: D2, ...m } as SpiroSpec);
  if (sys === 'nwt') return makeSpiroPart({ kind: k === 'tee90' ? 'tee90Nwt' : 'branchNwt', D, D3: D2, ...m } as SpiroSpec);
  return makeSpiroPart({ kind: k === 'tee90' ? 'tee' : 'tee45', D, D2, ...m } as SpiroSpec);
}
export async function insertSpiroTee(occ: string, d0: number, o: TeeOpts) {
  const s = S(); const sp = specOfOcc(occ); const sys = sysOfOcc(occ);
  if (!sp || !sys || !TUBES.has(sp.kind)) { s.notify('Derivación: el componente no es un tubo de espirotubo', 'error'); return; }
  if (sys === 'tight') { s.notify('Derivación: el conducto estanco no tiene tes en catálogo', 'error'); return; }
  let td: PartDoc; try { td = teeDoc(sys, sp.D, o.D2, o.kind, sp); } catch (e) { s.notify(`Derivación: ${(e as Error).message}`, 'error'); return; }
  const te = partEPoints(td), t1 = te.find((e) => e.id === 'ep1')!, t2 = te.find((e) => e.id === 'ep2')!;
  const Lt = Math.hypot(t2.point[0] - t1.point[0], t2.point[1] - t1.point[1], t2.point[2] - t1.point[2]);
  // manguitos entre tubo y te si son del mismo género
  const tm = R.mouthOf(t1, td.iProperties.designer), tubeMale = male(occ, 'ep1');
  const g = tm?.spiral && tubeMale != null && !!tm.male === tubeMale ? (() => { const ad = adapterDoc(sys, tubeMale, sp.D); if (!ad) return 0; const a = partEPoints(ad); const p1 = a.find((e) => e.id === 'ep1')!.point, p2 = a.find((e) => e.id === 'ep2')!.point; return Math.hypot(p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]); })() : 0;
  const L = sp.L ?? 3000, L1 = Math.round(d0 - Lt / 2 - g), L2 = Math.round(L - d0 - Lt / 2 - g);
  const minL = 150;
  if (L1 < minL || L2 < minL) { s.notify(`Derivación: no cabe a ${Math.round(d0)} mm (la te ocupa ${Math.round(Lt + 2 * g)} mm y cada tubo necesita al menos ${minL} mm)`, 'error'); return; }
  const jIn = foranJoint(occ); const eIn = jIn?.ep ? (jIn.a.occ === occ ? jIn.ep.a : jIn.ep.b) : 'ep1'; const eOut = eIn === 'ep1' ? 'ep2' : 'ep1';
  // uniones de salida (lo de detrás), que se volverán a unir al segundo tubo
  const outs = S().asm.joints.filter((j) => j.ep && j.id !== jIn?.id && (j.a.occ === occ || j.b.occ === occ) && (j.a.occ === occ ? j.ep.a : j.ep.b) === eOut)
    .map((j) => (j.a.occ === occ ? { id: j.id, other: j.b.occ, otherEp: j.ep!.b } : { id: j.id, other: j.a.occ, otherEp: j.ep!.a }));
  const mk = (len: number) => partFor(makeSpiroPart({ ...sp, L: len }));
  const p1 = mk(L1), p2 = mk(L2);
  // primer tubo: L1 (si la entrada es ep2, el tubo se desplaza para que esa boca no se mueva)
  S().commitAsm((a) => {
    a.joints = a.joints.filter((j) => !outs.some((x) => x.id === j.id));
    const oc = a.occurrences.find((x) => x.id === occ)!; oc.part = p1; oc.name = `${(S().docs.find((d) => d.id === p1)?.fileName ?? oc.name).replace(/\.i3p$/, '')}:${oc.name.split(':').pop()}`;
    if (eIn === 'ep2') { const X = oc.xf; const sh = qq.rotate(X.quat, [0, 0, L - L1]) as V3; oc.xf = { pos: v3.add(X.pos, sh) as V3, quat: X.quat }; }
  });
  fresh();
  const tid = placeOn(partFor(td), occ, eOut, false, new THREE.Vector3(...o.toward));
  if (!tid) { s.notify('Derivación: no se pudo colocar la te', 'error'); return; }
  fresh();
  // salida del tramo principal de la te: la boca opuesta a la de entrada (ep1 ↔ ep2)
  const tIn = [...usedEps(tid)].find((x) => x === 'ep1' || x === 'ep2') ?? 'ep1'; const tOut = tIn === 'ep1' ? 'ep2' : 'ep1';
  const sid = placeOn(p2, tid, tOut, false);
  if (!sid) { s.notify('Derivación: no se pudo colocar el segundo tubo', 'error'); return; }
  const sOut = freePort(sid)?.id;
  for (const x of outs) if (sOut) joinWithAdapter(x.other, x.otherEp, sid, sOut, sys);
  useStore.setState({ selItem: tid, selGroup: null });
  s.notify(`Derivación Ø${o.D2} insertada a ${Math.round(d0)} mm: tubo ${L1} mm + ${td.iProperties.description.split(' · ')[0]} + tubo ${L2} mm; la boca de la derivación queda libre`);
}

// ---------------- 3. Soportes de espirotubo ----------------
/** Abrazadera con varilla cada `spacing` mm en los tubos de espirotubo (EN, NWT, aislado y estanco). Devuelve las piezas */
export function spiroSupportItems(spacing: number, rod: number, scope?: string[]) {
  const out: { occ: string; D: number; pos: V3; ax: V3; vert: boolean }[] = []; let skipped = 0;
  for (const o of S().asm.occurrences) {
    if ((scope && !scope.includes(o.id)) || o.suppressed) continue;
    const sp = specOfOcc(o.id); if (!sp || !TUBES.has(sp.kind)) continue;
    const pd = docOf(o.id)!; const e1 = partEPoints(pd).find((e) => e.id === 'ep1')!, e2 = partEPoints(pd).find((e) => e.id === 'ep2')!;
    const X = o.xf; const pw = (p: number[]) => v3.add(X.pos, qq.rotate(X.quat, p as V3)) as V3;
    const A = pw(e1.point), B = pw(e2.point); const L = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]); if (L < 1) continue;
    const ax = v3.norm(v3.sub(B, A) as V3) as V3; const vert = Math.abs(ax[2]) > 0.8; if (!vert && Math.abs(ax[2]) > 0.2) { skipped++; continue; }
    // Ø exterior: camisa en los aislados, Ø exterior del tubo en estanco
    const D = /ØD (\d+(?:[.,]\d+)?)/.exec(pd.iProperties.description)?.[1] ? parseFloat(/ØD (\d+(?:[.,]\d+)?)/.exec(pd.iProperties.description)![1].replace(',', '.')) : sp.D;
    const n = Math.max(1, Math.round(L / (vert ? Math.max(spacing, 3000) : spacing)));
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; out.push({ occ: o.id, D, pos: [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t], ax, vert }); }
  }
  void rod;
  return { items: out, skipped };
}
