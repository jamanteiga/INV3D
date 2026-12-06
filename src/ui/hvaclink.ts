// Enlace con la app HVAC (módulo 6 · Componentes): recibe componentes y los crea como piezas.
// - Desde una pestaña de HVAC del mismo sitio: BroadcastChannel «inv3d-link» (mensaje insert → ack).
// - Abriendo INV3D con #hvac=<componente> en la dirección (pestaña nueva).
// En un ensamblaje la pieza se coloca (unida a la boca libre seleccionada con la inserción espacial);
// en otro documento se abre como pieza nueva.
import { useStore } from '../core/store';
import type { PartDoc } from '../core/doc';
import type { SpiroSpec } from '../core/spiro';

interface Payload { v: number; from: string; id: string; titulo: string; copic?: string; spiro?: Partial<SpiroSpec> & { kind: string }; escena?: { piezas: unknown[] } }
const S = () => useStore.getState();
const done = new Set<string>();

async function ready() { for (let i = 0; i < 600 && S().oc !== 'ready'; i++) await new Promise((r) => setTimeout(r, 100)); }

export async function importHvac(p: Payload): Promise<string> {
  if (done.has(p.id)) return 'repetido'; done.add(p.id);
  await ready();
  let doc: PartDoc, nota = '';
  let spDoc: PartDoc | null = null;
  if (p.spiro?.kind) {
    const SP = await import('../core/spiro');
    const sp = { gasket: true, material: 'Acero galvanizado DX51D+Z275', ...p.spiro } as SpiroSpec;
    // TABLE 4H-1 de HVAC da Ød3 con su valor exterior (D3): se pasa al nominal de la tabla 4I-1
    if ((sp.kind === 'tee90Nwt' || sp.kind === 'tee90NwtIns') && sp.D3 && !SP.NWT_TEE90.some((r) => r[0] === sp.D && r[1] === sp.D3)) { const r = SP.NWT_TEE90.find((x) => x[0] === sp.D && x[3] === sp.D3); if (r) sp.D3 = r[1]; }
    try { spDoc = SP.makeSpiroPart(sp); } catch (e) { if (!p.escena) throw e; nota += ` · generador de espirotubo: ${(e as Error).message}; se importa la geometría`; }
    if (spDoc && p.copic && !/^\d{5}[0-9A-Z]{3}$/.test(spDoc.iProperties.stockNumber ?? '')) spDoc.iProperties.stockNumber = p.copic;
  }
  if (spDoc) doc = spDoc;
  else if (p.escena) {
    const { escenaToPart } = await import('../core/escena');
    const r = escenaToPart(p.escena as never, p.titulo, p.copic);
    doc = r.doc;
    if (r.omitidas.length) nota += ` · sin reconstruir: ${r.omitidas.join(', ')}`;
    if (r.contexto.length) nota += ` · no importado (contexto): ${[...new Set(r.contexto)].join(', ')}`;
  } else throw new Error('El componente no trae datos');
  const fn = `${doc.iProperties.partNumber.replace(/[\\/:*?"<>|]+/g, '_')}.i3p`;
  const s = S();
  if (s.kind === 'assembly') {
    const pid = s.docs.find((d) => d.fileName === fn)?.id ?? s.addDocument('part', doc, fn, false);
    const { asmActions } = await import('./actions');
    asmActions.startPlace(pid, []);
    s.notify(`De HVAC: ${p.titulo} colocado en el ensamblaje${nota}`, nota.includes('sin reconstruir') ? 'error' : 'info');
  } else {
    s.addDocument('part', doc, fn, true);
    s.notify(`De HVAC: ${p.titulo} abierto como pieza nueva (sin guardar)${nota}`, nota.includes('sin reconstruir') ? 'error' : 'info');
  }
  return 'ok';
}

const decode = (b64: string) => { const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/')); return JSON.parse(new TextDecoder().decode(Uint8Array.from(s, (c) => c.charCodeAt(0)))); };

/** Arranque: canal con HVAC y componente en la dirección */
const TAB = Math.random().toString(36).slice(2);
export function startHvacLink() {
  const mark = () => { try { localStorage.setItem('inv3d.lastTab', TAB); } catch { /* */ } };
  mark(); window.addEventListener('focus', mark); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') mark(); });
  if ('BroadcastChannel' in window) {
    const bc = new BroadcastChannel('inv3d-link');
    bc.onmessage = (e) => {
      const m = e.data as { type?: string; payload?: Payload };
      if (m?.type === 'insert' && m.payload?.from === 'HVAC') {
        // con varias pestañas de INV3D abiertas, solo la última que se usó recibe el componente
        let last: string | null = null; try { last = localStorage.getItem('inv3d.lastTab'); } catch { /* */ }
        if (last && last !== TAB) return;
        bc.postMessage({ type: 'ack', id: m.payload.id });
        void importHvac(m.payload).catch((err) => S().notify(`HVAC → INV3D: ${(err as Error).message}`, 'error'));
      }
    };
  }
  const h = location.hash.match(/#hvac=([A-Za-z0-9_-]+)/);
  if (h) {
    history.replaceState(null, '', location.pathname + location.search);
    try { void importHvac(decode(h[1])).catch((err) => S().notify(`HVAC → INV3D: ${(err as Error).message}`, 'error')); }
    catch { S().notify('HVAC → INV3D: el enlace del componente no es válido', 'error'); }
  }
}
