// Enlace con WebCAD Libre (CAD 2D/3D del mismo autor, publicado en el mismo sitio: …/CAD/).
// Mismo origen que INV3D, así que se hablan por el canal «cad-inv3d» (BroadcastChannel) con acuse de recibo;
// si WebCAD no está abierto, el envío se deja en IndexedDB «cad-inv3d» y se abre WebCAD con #link=<id>.
//   WebCAD → INV3D: { kind: 'sketch' }  boceto con líneas, arcos, círculos, polilíneas, elipses, splines, puntos y textos
//   INV3D → WebCAD: { kind: 'drawing' } la hoja del plano en DXF, para editarla en WebCAD
//                   { kind: 'model' }   mallas del modelo (una por componente, con su color) como referencia 3D
// Usuarios comunes: INV3D publica en localStorage «inv3d.auth» la dirección y la clave pública de su servidor de usuarios,
// y WebCAD usa la misma sesión («inv3d.session»).
import { useStore } from '../core/store';
import { cad } from '../core/cadClient';
import { uid, nextName, MATERIALS, type PartDoc, type SkEntity, type StdPlane, type E2 } from '../core/doc';
import { num } from '../core/sketch';

const CH = 'cad-inv3d', ME = 'INV3D', OTHER = 'CAD';
const TAB = Math.random().toString(36).slice(2);
const S = () => useStore.getState();
export const webcadUrl = () => new URL(`../${OTHER}/`, location.href).href;

// ---------- buzón ----------
function idb(): Promise<IDBDatabase | null> {
  return new Promise((res) => {
    try { const r = indexedDB.open(CH, 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('box')) r.result.createObjectStore('box'); }; r.onsuccess = () => res(r.result); r.onerror = () => res(null); }
    catch { res(null); }
  });
}
async function boxOp<T>(op: 'get' | 'put' | 'del', key: string, val?: unknown): Promise<T | undefined> {
  const d = await idb(); if (!d) return undefined;
  return new Promise((res) => {
    try {
      const s = d.transaction('box', op === 'get' ? 'readonly' : 'readwrite').objectStore('box');
      const q = op === 'get' ? s.get(key) : op === 'del' ? s.delete(key) : s.put(val, key);
      q.onsuccess = () => res(q.result as T); q.onerror = () => res(undefined);
    } catch { res(undefined); }
  });
}

// ---------- envío ----------
let bc: BroadcastChannel | null = null;
const acks = new Map<string, () => void>();
export function sendToWebcad(payload: Record<string, unknown>): Promise<'ack' | 'open'> {
  const id = `${ME}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  return new Promise((resolve) => {
    let done = false;
    const finish = async (how: 'ack' | 'open') => {
      if (done) return; done = true; acks.delete(id);
      if (how === 'open') { await boxOp('put', id, payload); const w = window.open(`${webcadUrl()}#link=${id}`, '_blank'); if (!w) S().notify('El navegador ha bloqueado la ventana de WebCAD: permite las ventanas emergentes de este sitio', 'error'); }
      resolve(how);
    };
    acks.set(id, () => void finish('ack'));
    try { bc?.postMessage({ t: 'send', to: OTHER, id, payload }); } catch { void finish('open'); return; }
    setTimeout(() => void finish('open'), bc ? 900 : 0);
  });
}
export function openWebcad() { const w = window.open(webcadUrl(), 'webcad'); if (!w) S().notify('El navegador ha bloqueado la ventana de WebCAD', 'error'); }

/** Plano actual (hoja) → WebCAD, en DXF */
export async function sendDrawing() {
  const s = S();
  if (s.kind !== 'drawing') throw new Error('Abre un plano (.i3d) para enviarlo a WebCAD');
  const { drwActions } = await import('./actions');
  const dxf = await drwActions.dxfText();
  const how = await sendToWebcad({ kind: 'drawing', v: 1, from: ME, name: s.fileName, dxf });
  s.notify(how === 'ack' ? `Plano enviado a WebCAD: ${s.fileName}` : `Abriendo WebCAD con el plano ${s.fileName}…`);
}

/** Modelo (pieza o ensamblaje) → WebCAD, como mallas por componente con el color de su material o aspecto */
export async function sendModel() {
  const s = S();
  if (s.kind === 'drawing') throw new Error('Un plano no es un modelo 3D: usa «Editar en WebCAD»');
  const items = await cad.meshItems(s.kind === 'assembly' ? 'asm' : 'part');
  const colorOf = (doc: PartDoc | null | undefined) => doc?.appearance?.color || MATERIALS.find((m) => m.name === doc?.iProperties?.material)?.color || '#b9bec6';
  const view = s.kind === 'assembly' ? (s.asmResult?.view ?? s.asm) : null;
  let tris = 0;
  const out = items.map((it) => {
    let color = '#b9bec6';
    if (s.kind === 'part') color = colorOf(s.doc);
    else { const occ = view?.occurrences.find((o) => o.id === it.id); if (occ) color = colorOf(s.docData(occ.part) as PartDoc | null); }
    tris += it.triangles.length / 3;
    return { name: it.name, color, v: it.vertices, t: it.triangles };
  });
  if (!out.length) throw new Error('No hay sólidos que enviar');
  const how = await sendToWebcad({ kind: 'model', v: 1, from: ME, name: s.fileName, items: out });
  s.notify(`${how === 'ack' ? 'Modelo enviado a WebCAD' : 'Abriendo WebCAD con el modelo'}: ${out.length} componentes, ${Math.round(tris).toLocaleString('es-ES')} triángulos`);
}

// ---------- recepción: boceto de WebCAD ----------
interface CadEnt { t: string; a?: [number, number]; b?: [number, number]; c?: [number, number]; p?: [number, number]; r?: number; a0?: number; a1?: number; pts?: [number, number][]; closed?: boolean; rx?: number; ry?: number; rot?: number; h?: number; text?: string }
interface SketchPayload { kind: 'sketch'; name?: string; plane?: string; ents: CadEnt[] }

const E = (p: [number, number]): E2 => [num(p[0]), num(p[1])];
export function toSkEntities(ents: CadEnt[]): SkEntity[] {
  const out: SkEntity[] = [];
  for (const e of ents) {
    const id = uid('w');
    switch (e.t) {
      case 'line': if (e.a && e.b) out.push({ id, type: 'line', a: E(e.a), b: E(e.b) }); break;
      case 'circle': if (e.c && e.r) out.push({ id, type: 'circle', cx: num(e.c[0]), cy: num(e.c[1]), d: num(2 * e.r) }); break;
      case 'arc': if (e.c && e.r) out.push({ id, type: 'arc', cx: num(e.c[0]), cy: num(e.c[1]), r: num(e.r), a0: num(e.a0 ?? 0), a1: num(e.a1 ?? 90) }); break;
      case 'point': if (e.c) out.push({ id, type: 'point', cx: num(e.c[0]), cy: num(e.c[1]) }); break;
      case 'ellipse': if (e.c) out.push({ id, type: 'ellipse', cx: num(e.c[0]), cy: num(e.c[1]), rx: num(e.rx ?? 1), ry: num(e.ry ?? 1), rot: num(e.rot ?? 0) }); break;
      case 'spline': if (e.pts && e.pts.length >= 2) out.push({ id, type: 'spline', pts: e.pts.map(E), closed: !!e.closed }); break;
      case 'poly':
        // en INV3D la polilínea es siempre cerrada: las abiertas pasan a líneas
        if (e.pts && e.pts.length >= 3 && e.closed) out.push({ id, type: 'poly', pts: e.pts.map(E) });
        else if (e.pts) for (let i = 0; i + 1 < e.pts.length; i++) out.push({ id: uid('w'), type: 'line', a: E(e.pts[i]), b: E(e.pts[i + 1]) });
        break;
      case 'text': if (e.p && e.text) out.push({ id, type: 'text', x: num(e.p[0]), y: num(e.p[1]), text: e.text, size: num(e.h ?? 2.5), rot: num(e.rot ?? 0) }); break;
    }
  }
  return out;
}

export async function importSketch(p: SketchPayload) {
  for (let i = 0; i < 600 && S().oc !== 'ready'; i++) await new Promise((r) => setTimeout(r, 100));
  const ents = toSkEntities(p.ents || []);
  if (!ents.length) throw new Error('El boceto no trae geometría');
  const plane: StdPlane = p.plane === 'XZ' || p.plane === 'YZ' ? p.plane : 'XY';
  let s = S();
  // en una pieza abierta (fuera de un boceto) se añade a ella; si no, pieza nueva
  if (s.kind !== 'part' || s.mode === 'sketch') { s.newDocument('part'); s = S(); }
  const id = uid('s');
  s.commit((d) => { d.features.push({ id, name: nextName(d, 'sketch'), type: 'sketch', plane: { kind: 'std', name: plane, offset: '0' }, entities: ents }); });
  S().editSketch(id);
  S().notify(`De WebCAD: boceto en el plano ${plane} con ${ents.length} elementos${p.name ? ` (${p.name})` : ''}. Añade restricciones y cotas, y termina el boceto para extruir.`);
}

// ---------- arranque ----------
export function startCadLink() {
  (window as unknown as { __cadlink: unknown }).__cadlink = { sendModel, sendDrawing, importSketch, openWebcad, state: () => S() };
  // configuración pública del servidor de usuarios para WebCAD (misma sesión en las dos aplicaciones)
  try {
    const env = import.meta.env as Record<string, string | undefined>;
    const url = env.VITE_SUPABASE_URL?.replace(/\/+$/, ''), key = env.VITE_SUPABASE_ANON_KEY;
    if (url && key) localStorage.setItem('inv3d.auth', JSON.stringify({ url, key })); else localStorage.removeItem('inv3d.auth');
  } catch { /* */ }
  const mark = () => { try { localStorage.setItem(`cadlink.last.${ME}`, TAB); } catch { /* */ } };
  mark(); window.addEventListener('focus', mark); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') mark(); });
  const handle = (p: unknown) => {
    const x = p as { kind?: string };
    if (x?.kind === 'sketch') void importSketch(x as SketchPayload).catch((e) => S().notify(`WebCAD → INV3D: ${(e as Error).message}`, 'error'));
    else S().notify(`WebCAD → INV3D: envío desconocido (${x?.kind ?? '?'})`, 'error');
  };
  if ('BroadcastChannel' in window) {
    bc = new BroadcastChannel(CH);
    bc.onmessage = (ev) => {
      const m = ev.data as { t?: string; to?: string; id?: string; payload?: unknown };
      if (m?.t === 'ack' && m.id && acks.has(m.id)) { acks.get(m.id)!(); return; }
      if (m?.t === 'send' && m.to === ME && m.id) {
        let last: string | null = null; try { last = localStorage.getItem(`cadlink.last.${ME}`); } catch { /* */ }
        if (last && last !== TAB) return;
        bc!.postMessage({ t: 'ack', id: m.id });
        window.focus();
        handle(m.payload);
      }
    };
  }
  const hm = location.hash.match(/#link=([\w-]+)/);
  if (hm) {
    history.replaceState(null, '', location.pathname + location.search);
    void (async () => { const p = await boxOp('get', hm[1]); await boxOp('del', hm[1]); if (p) handle(p); else S().notify('WebCAD → INV3D: el envío ya no está disponible', 'error'); })();
  }
}
