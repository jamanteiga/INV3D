// Ayuda interactiva: «Muéstrame dónde» (resalta el botón real de la cinta), «Hacerlo» (lo pulsa)
// y tutoriales guiados paso a paso que avanzan solos cuando el usuario hace cada paso.
import { useEffect, useRef, useState } from 'react';
import { create } from 'zustand';
import { useStore } from '../core/store';
import { ribbonCtl } from './toolbars';
import { TAB_IDS } from './helpctx';
import { TOURS, type Target, type Tour } from './tours';

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
const S = () => useStore.getState();
const visible = (e: Element) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };

/** Botón visible por su texto (cinta, menú Archivo, menús contextuales, cuadros) */
export function findByLabel(label: string, scope = 'header.ribbon, .file-menu, .ctx, .modal, .props, .qat-hm'): HTMLElement | null {
  const want = norm(label);
  const all = [...document.querySelectorAll<HTMLElement>(`${scope.split(',').map((x) => `${x.trim()} button`).join(', ')}`)].filter(visible);
  const txt = (b: HTMLElement) => norm((b.querySelector('span')?.textContent ?? b.textContent ?? '').replace(/\s*(Mayús\+F1|Ctrl\+\w+)$/, ''));
  return all.find((b) => txt(b) === want) ?? all.find((b) => norm(b.textContent ?? '') === want) ?? all.find((b) => txt(b).startsWith(want)) ?? null;
}

/** Ruta de menú «Pestaña › Grupo › Botón» → pestaña y botón */
export function parsePath(path: string): { tab: string | null; file: boolean; label: string; tabName: string } | null {
  const seg = path.split('›').map((x) => x.replace(/[*…]/g, '').trim()).filter(Boolean);
  if (seg.length < 2) return null;
  const head = norm(seg[0]);
  if (head === 'archivo') return { tab: null, file: true, label: seg[seg.length - 1], tabName: 'Archivo' };
  const tab = TAB_IDS[head];
  if (!tab) return null;
  return { tab, file: false, label: seg[seg.length - 1], tabName: seg[0] };
}
export const isPath = (p: string) => !!parsePath(p);

const KIND_OF_TAB: Record<string, string> = { hvac: 'un ensamblaje (HVAC)', pipe: 'un ensamblaje o pieza (Mecánica)', asm: 'un ensamblaje', present: 'un ensamblaje', place: 'un dibujo', export: 'un dibujo', sketch: 'un boceto', sheet: 'una pieza de chapa', model: 'una pieza' };

/** Abre la pestaña o el menú de la ruta y devuelve el botón (espera a que se pinte) */
export async function revealPath(path: string): Promise<HTMLElement | null> {
  const p = parsePath(path); if (!p) return null;
  if (p.file) { if (!S().menuOpen) S().set({ menuOpen: true }); }
  else if (p.tab) {
    if (!ribbonCtl.tabs.includes(p.tab)) { S().notify(`«${p.label}» está en la pestaña ${p.tabName} de ${KIND_OF_TAB[p.tab] ?? 'otro tipo de documento'}. Abre uno (o pulsa «Abrir ejemplo» en la ayuda) y vuelve a probar.`, 'error'); return null; }
    if (ribbonCtl.tab !== p.tab) ribbonCtl.setTab(p.tab);
  }
  for (let i = 0; i < 20; i++) { await new Promise((r) => setTimeout(r, 50)); const b = findByLabel(p.label, p.file ? '.file-menu' : 'header.ribbon'); if (b) return b; }
  S().notify(`No encuentro «${p.label}» en ${p.tabName}.`, 'error');
  return null;
}

// ---------------- estado de la guía ----------------
interface GuideState {
  spot: { el: HTMLElement | null; rect?: DOMRect; text: string; until: number } | null;
  tour: { id: string; step: number } | null;
}
export const useGuide = create<GuideState>(() => ({ spot: null, tour: null }));

/** Resalta la ruta (y la pulsa si do) */
export async function showMe(path: string, doIt = false) {
  const b = await revealPath(path); if (!b) return;
  b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  window.dispatchEvent(new CustomEvent('inv3d-guide-at', { detail: b.getBoundingClientRect() }));
  useGuide.setState({ spot: { el: b, text: doIt ? `Pulsando ${path.split('›').pop()!.trim()}…` : `Aquí: ${path}`, until: Date.now() + (doIt ? 1200 : 4500) } });
  if (doIt) setTimeout(() => { b.click(); }, 500);
}

export function startTour(id: string) {
  const t = TOURS.find((x) => x.id === id); if (!t) return;
  useStore.setState({ helpWin: null });
  useGuide.setState({ tour: { id, step: 0 }, spot: null });
}
export const stopTour = () => useGuide.setState({ tour: null });

/** Elemento de un objetivo de paso */
async function targetEl(t: Target | undefined): Promise<{ el: HTMLElement | null; rect?: DOMRect }> {
  if (!t) return { el: null };
  if ('path' in t) {
    const p = parsePath(t.path); if (!p) return { el: null };
    if (p.tab && ribbonCtl.tabs.includes(p.tab) && ribbonCtl.tab !== p.tab) ribbonCtl.setTab(p.tab);
    if (p.file && !S().menuOpen) return { el: findByLabel('Archivo', 'header.ribbon nav') };
    return { el: findByLabel(p.label, p.file ? '.file-menu' : 'header.ribbon') };
  }
  if ('sel' in t) {
    const els = [...document.querySelectorAll<HTMLElement>(t.sel)].filter(visible);
    return { el: (t.text ? els.find((e) => norm(e.textContent ?? '').includes(norm(t.text!))) : els[0]) ?? null };
  }
  if ('world' in t) {
    const V = (window as unknown as { __v3d?: { renderer: { domElement: HTMLCanvasElement }; project: (p: number[]) => { x: number; y: number } } }).__v3d;
    const w = t.world(); if (!V || !w) return { el: null };
    const r = V.renderer.domElement.getBoundingClientRect(), q = V.project(w);
    return { el: null, rect: new DOMRect(r.left + q.x - 22, r.top + q.y - 22, 44, 44) };
  }
  return { el: null };
}

// ---------------- capa visual ----------------
export default function GuideLayer() {
  const { spot, tour } = useGuide();
  const [, tick] = useState(0);
  const [tgt, setTgt] = useState<{ el: HTMLElement | null; rect?: DOMRect }>({ el: null });
  const readyRef = useRef(true);
  const T: Tour | undefined = tour ? TOURS.find((x) => x.id === tour.id) : undefined;
  const step = T && tour ? T.steps[tour.step] : undefined;

  // al entrar en un paso: preparación
  const [ready, setReady] = useState(true);
  useEffect(() => {
    if (!step?.prep) { setReady(true); readyRef.current = true; return; }
    setReady(false); readyRef.current = false;
    Promise.resolve(step.prep()).catch((e) => S().notify((e as Error).message, 'error')).finally(() => { setReady(true); readyRef.current = true; });
  }, [tour?.id, tour?.step]);
  // sondeo: objetivo y condición de avance
  useEffect(() => {
    if (!step) return;
    let alive = true;
    const iv = setInterval(async () => {
      if (!alive) return;
      setTgt(await targetEl(step.target));
      if (readyRef.current && step.done && step.done(S())) { const n = tour!.step + 1; useGuide.setState({ tour: n < T!.steps.length ? { id: T!.id, step: n } : null }); }
    }, 300);
    return () => { alive = false; clearInterval(iv); };
  }, [tour?.id, tour?.step]);
  // resaltado puntual: refresco de posición y caducidad
  useEffect(() => {
    if (!spot) return;
    const iv = setInterval(() => { if (Date.now() > spot.until) useGuide.setState({ spot: null }); else tick((x) => x + 1); }, 100);
    return () => clearInterval(iv);
  }, [spot]);

  const ring = (r: DOMRect | undefined, key: string) => r && <div key={key} className="gd-ring" style={{ left: r.left - 5, top: r.top - 5, width: r.width + 10, height: r.height + 10 }} />;
  const out: JSX.Element[] = [];
  if (spot) {
    const r = spot.el?.getBoundingClientRect() ?? spot.rect;
    if (r) { out.push(<div key="sr" className="gd-ring spot" style={{ left: r.left - 5, top: r.top - 5, width: r.width + 10, height: r.height + 10 }} />); out.push(<div key="sb" className="gd-note" style={{ left: Math.min(r.left, innerWidth - 300), top: r.bottom + 10 }}>{spot.text}</div>); }
  }
  if (T && step && tour) {
    const r = tgt.el?.getBoundingClientRect() ?? tgt.rect;
    if (r) out.push(ring(r, 'tr')!);
    const below = r ? r.bottom + 12 : 0, left = r ? Math.max(8, Math.min(r.left, innerWidth - 380)) : 0;
    const pos = r ? (below + 200 < innerHeight ? { left, top: below } : { left, top: Math.max(8, r.top - 210) }) : { right: 24, bottom: 40 };
    out.push(
      <div key="tb" className="gd-bubble" style={pos as React.CSSProperties} role="dialog" aria-label={T.title}>
        <div className="gd-bh"><span>🎓 {T.title}</span><span className="gd-n">Paso {tour.step + 1} de {T.steps.length}</span></div>
        <div className="gd-bt">{ready ? step.text : 'Preparando…'}</div>
        {step.hint && <div className="gd-hint">💡 {step.hint}</div>}
        <div className="gd-prog"><div style={{ width: `${(100 * (tour.step + 1)) / T.steps.length}%` }} /></div>
        <div className="gd-btns">
          <button className="btn sm" onClick={stopTour}>Salir</button>
          <span className="grow" />
          {tour.step > 0 && <button className="btn sm" onClick={() => useGuide.setState({ tour: { ...tour, step: tour.step - 1 } })}>◀ Atrás</button>}
          {step.target && 'path' in step.target && !step.done?.(S()) && <button className="btn sm" title="Pulsa el botón por ti" onClick={() => { tgt.el?.click(); }}>Hacerlo por mí</button>}
          <button className="btn sm pri" onClick={() => { const n = tour.step + 1; useGuide.setState({ tour: n < T.steps.length ? { ...tour, step: n } : null }); }}>{tour.step + 1 === T.steps.length ? 'Terminar' : step.done ? 'Saltar ▶' : 'Siguiente ▶'}</button>
        </div>
      </div>,
    );
  }
  return out.length ? <div className="gd-layer">{out}</div> : null;
}
