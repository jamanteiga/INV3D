// Manejo rápido: menú radial (clic derecho en el área gráfica), caja de órdenes junto al cursor (Espacio),
// buscador de órdenes (Ctrl+K), repetir la última orden y cotas editables en el 3D (con flecha para estirar).
import { useEffect, useMemo, useRef, useState } from 'react';
import { create } from 'zustand';
import { useStore, type State } from '../core/store';
import { docParams, planeFrame, v3, type PartDoc, type V3, type Feature } from '../core/doc';
import { evaluate, resolveParams } from '../core/expr';
import { COMMANDS, ctxNow, type Command } from './commands';
import { ribbonItems, ribbonCtl, collectRibbon, runItem, type BarItem } from './toolbars';
import { Icon } from './icons';

const S = () => useStore.getState();
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

// ---------------- Repetir la última orden ----------------
let last: { label: string; run: () => void } | null = null;
const NO_REPEAT = /^(edit\.|view\.|tools\.(cmdbox|find|keys|rebuild)|file\.|help\.)/;
export function noteLast(label: string, run: () => void, id = '') { if (!NO_REPEAT.test(id)) last = { label, run }; }
export function repeatLast() { if (last) last.run(); else S().notify('Todavía no hay una orden que repetir', 'error'); }
export const lastLabel = () => last?.label ?? '—';

// ---------------- Posición del ratón ----------------
const mouse = { x: innerWidth / 2, y: innerHeight / 2 };
if (typeof window !== 'undefined') window.addEventListener('pointermove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true, capture: true });

// ---------------- Elementos (órdenes y botones de la cinta) ----------------
type Ctx4 = 'model' | 'sketch' | 'assembly' | 'drawing';
const ctx4 = (s: State): Ctx4 => (s.kind === 'part' ? (s.mode === 'sketch' ? 'sketch' : 'model') : s.kind === 'assembly' ? 'assembly' : 'drawing');
export interface QItem { key: string; label: string; icon: string; path: string; ok: boolean; run: () => void; cmd?: Command }
const CMD_ICON: Record<string, string> = {
  'part.sketch': 'sketch', 'part.extrude': 'extrude', 'part.revolve': 'revolve', 'part.sweep': 'sweep', 'part.loft': 'loft', 'part.hole': 'hole', 'part.fillet': 'fillet', 'part.chamfer': 'chamfer',
  'part.shell': 'shell', 'part.pattern': 'prect', 'part.mirror': 'mirror', 'part.workplane': 'workplane', 'part.workaxis': 'workaxis', 'part.workpoint': 'workpoint', 'part.measure': 'measure',
  'part.epoint': 'epoint', 'sk.line': 'line', 'sk.rect': 'rect', 'sk.circle': 'circle', 'sk.arc': 'arc', 'sk.slot': 'slot', 'sk.poly': 'npoly', 'sk.dim': 'dim', 'sk.trim': 'trim', 'sk.extend': 'extendtool',
  'sk.fillet': 'fillet2d', 'sk.construction': 'centerline', 'sk.finish': 'finish', 'sk.spline': 'splinetool', 'sk.point': 'pointtool', 'sk.text': 'text', 'asm.place': 'place', 'asm.joint': 'constraint3d',
  'asm.move': 'move', 'asm.freerot': 'move', 'asm.ground': 'ground', 'asm.epoints': 'epoint', 'asm.workplane': 'workplane', 'drw.dim': 'dim', 'drw.section': 'section', 'drw.detail': 'detail',
  'edit.undo': 'undo', 'edit.redo': 'redo', 'file.save': 'save', 'view.fit': 'fit', 'view.home': 'home', 'view.clip': 'section', 'tools.params': 'params', 'tools.iprops': 'iprops', 'tools.rebuild': 'refresh',
  'view.epoints': 'epoint', 'tools.cmdbox': 'options', 'edit.repeat': 'redo',
};
const CTX_LABEL: Record<string, string> = { all: 'General', part: 'Pieza', model: 'Pieza', sketch: 'Boceto', assembly: 'Ensamblaje', drawing: 'Dibujo' };
const cmdQ = (c: Command, s = S()): QItem => ({ key: `cmd:${c.id}`, label: c.label, icon: CMD_ICON[c.id] ?? 'options', path: `${CTX_LABEL[c.ctx]} › ${c.label}`, ok: ctxNow(s).includes(c.ctx), cmd: c, run: () => { noteLast(c.label, () => c.run(S()), c.id); c.run(S()); } });
const rbQ = (r: ReturnType<typeof ribbonItems>[number], s = S()): QItem => ({
  key: `rb:${r.key}`, label: r.label, icon: r.icon, path: `${r.tabLabel} › ${r.label}`, ok: r.kind === s.kind && ribbonCtl.tabs.includes(r.tab),
  run: () => { const it: BarItem = { key: r.key, label: r.label, icon: r.icon, kind: r.kind, tab: r.tab, tabLabel: r.tabLabel }; noteLast(r.label, () => void runItem(it)); void runItem(it); },
});
const REPEAT: QItem = { key: 'repeat', label: 'Repetir', icon: 'redo', path: 'Repetir la última orden', ok: true, run: () => repeatLast() };
function itemOf(key: string): QItem | null {
  if (key === 'repeat') return { ...REPEAT, label: `Repetir: ${lastLabel()}` };
  if (key.startsWith('cmd:')) { const c = COMMANDS.find((x) => x.id === key.slice(4)); return c ? cmdQ(c) : null; }
  if (key.startsWith('rb:')) { const r = ribbonItems().find((x) => x.key === key.slice(3)); return r ? rbQ(r) : null; }
  return null;
}
/** Todas las órdenes que se pueden buscar (órdenes con atajo + botones de las pestañas de la cinta) */
function allItems(): QItem[] {
  const s = S(); const out: QItem[] = []; const seen = new Set<string>();
  for (const r of ribbonItems()) { const q = rbQ(r, s); const k = `${r.kind}|${norm(r.label)}`; if (seen.has(k)) continue; seen.add(k); out.push(q); }
  for (const c of COMMANDS) { const q = cmdQ(c, s); const k = `${s.kind}|${norm(c.label)}`; if (q.ok && seen.has(k)) continue; seen.add(k); out.push(q); }
  return out;
}
let collected = new Set<string>();
async function ensureRibbon() { const k = S().kind; if (collected.has(k)) return; collected.add(k); await collectRibbon(); }

// ---------------- Caja de órdenes / buscador ----------------
const DEF_BOX: Record<Ctx4, string[]> = {
  model: ['part.sketch', 'part.extrude', 'part.revolve', 'part.hole', 'part.fillet', 'part.chamfer', 'part.shell', 'part.pattern', 'part.mirror', 'part.workplane', 'part.measure', 'tools.params'],
  sketch: ['sk.line', 'sk.rect', 'sk.circle', 'sk.arc', 'sk.slot', 'sk.poly', 'sk.dim', 'sk.trim', 'sk.extend', 'sk.fillet', 'sk.construction', 'sk.finish'],
  assembly: ['asm.place', 'asm.joint', 'asm.move', 'asm.freerot', 'asm.ground', 'asm.epoints', 'asm.workplane', 'view.epoints', 'view.clip', 'tools.rebuild', 'tools.iprops', 'view.fit'],
  drawing: ['drw.dim', 'drw.section', 'drw.detail', 'view.fit', 'tools.iprops', 'file.save'],
};
const boxKeys = (s: State, c: Ctx4) => ((s.settings as unknown as { cmdBox?: Record<string, string[]> }).cmdBox?.[c] ?? DEF_BOX[c].map((x) => `cmd:${x}`));
const setBox = (c: Ctx4, keys: string[]) => { const s = S(); const cb = { ...((s.settings as unknown as { cmdBox?: Record<string, string[]> }).cmdBox ?? {}), [c]: keys }; s.set({ settings: { ...s.settings, cmdBox: cb } as never }); };

export const useQuick = create<{ box: null | { x: number; y: number; search: boolean }; radial: null | { x: number; y: number } }>(() => ({ box: null, radial: null }));
export function openCmdBox(search = false) {
  const st = useQuick.getState(); if (st.box) { useQuick.setState({ box: null }); return; }
  const x = search ? innerWidth / 2 - 210 : mouse.x - 40, y = search ? 90 : mouse.y - 20;
  useQuick.setState({ box: { x, y, search } });
}

function CmdBox() {
  const st = useQuick((x) => x.box); const s = useStore();
  const [q, setQ] = useState(''), [sel, setSel] = useState(0), [edit, setEdit] = useState(false), [, tick] = useState(0);
  const inp = useRef<HTMLInputElement>(null);
  useEffect(() => { if (st) { setQ(''); setSel(0); setEdit(false); setTimeout(() => inp.current?.focus(), 0); } }, [st]);
  useEffect(() => { if (st && q && !collected.has(S().kind)) void ensureRibbon().then(() => tick((n) => n + 1)); }, [st, q]);
  const c = ctx4(s);
  const box = useMemo(() => boxKeys(s, c).map(itemOf).filter(Boolean) as QItem[], [s.settings, c, st, edit]);
  const res = useMemo(() => {
    if (!q.trim()) return [];
    const w = norm(q).split(/\s+/).filter(Boolean);
    return allItems().map((it) => { const t = norm(`${it.label} ${it.path}`); if (!w.every((x) => t.includes(x))) return null; const sc = (norm(it.label).startsWith(w[0]) ? 0 : 1) + (it.ok ? 0 : 2); return { it, sc }; })
      .filter(Boolean).sort((a, b) => a!.sc - b!.sc || a!.it.label.length - b!.it.label.length).slice(0, 14).map((x) => x!.it);
  }, [q, s.kind, s.mode]);
  if (!st) return null;
  const close = () => useQuick.setState({ box: null });
  const run = (it: QItem) => { if (!it.ok) { void import('./guide').then((g) => g.showMe(it.path)); return; } close(); setTimeout(() => it.run(), 0); };
  const W = 420, left = Math.max(8, Math.min(st.x, innerWidth - W - 8)), top = Math.max(8, Math.min(st.y, innerHeight - 420));
  const list = q ? res : box;
  return (
    <div className="qbox" style={{ left, top, width: W }} onKeyDown={(e) => {
      e.stopPropagation();
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowDown') { e.preventDefault(); setSel((x) => Math.min(list.length - 1, x + 1)); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((x) => Math.max(0, x - 1)); }
      else if (e.key === 'Enter' && list[sel]) run(list[sel]);
    }}>
      <div className="qbox-h">
        <Icon name="find" size={16} />
        <input ref={inp} value={q} placeholder={st.search ? 'Buscar orden… (p. ej. «empalme», «brida», «tender»)' : 'Escribe para buscar una orden…'} onChange={(e) => { setQ(e.target.value); setSel(0); }} />
        {!q && <button className={`qbox-ed ${edit ? 'on' : ''}`} title="Personalizar la caja: quita botones (✕) o busca una orden y añádela (＋)" onClick={() => setEdit(!edit)}>✎</button>}
        <button className="qbox-ed" title="Cerrar (Esc)" onClick={close}>✕</button>
      </div>
      {!q ? (
        <div className="qbox-grid">
          {box.map((it, i) => (
            <button key={it.key} className={`qbox-b ${i === sel ? 'sel' : ''} ${it.ok ? '' : 'off'}`} title={it.path} onClick={() => (edit ? undefined : run(it))}>
              <Icon name={it.icon} size={24} /><span>{it.label}</span>
              {edit && <i className="qbox-x" title="Quitar de la caja" onClick={(e) => { e.stopPropagation(); setBox(c, boxKeys(S(), c).filter((k) => k !== it.key)); }}>✕</i>}
            </button>
          ))}
          {edit && <div className="qbox-tip">Escribe arriba el nombre de una orden y pulsa ＋ para añadirla a la caja de {CTX_LABEL[c].toLowerCase()}. <button className="btn sm" onClick={() => setBox(c, DEF_BOX[c].map((x) => `cmd:${x}`))}>Restablecer</button></div>}
        </div>
      ) : (
        <div className="qbox-list">
          {res.length === 0 && <div className="qbox-tip">Sin resultados{!collected.has(s.kind) ? ' (leyendo la cinta…)' : ''}</div>}
          {res.map((it, i) => (
            <div key={it.key} className={`qbox-r ${i === sel ? 'sel' : ''} ${it.ok ? '' : 'off'}`} onMouseEnter={() => setSel(i)} onClick={() => run(it)}>
              <Icon name={it.icon} size={18} /><div className="qbox-rt"><b>{it.label}</b><small>{it.path}{it.ok ? '' : ' · no disponible aquí: clic = muéstrame dónde'}</small></div>
              {it.ok && <button className="qbox-ed" title="Muéstrame dónde está en la cinta" onClick={(e) => { e.stopPropagation(); close(); void import('./guide').then((g) => g.showMe(it.path)); }}>👁</button>}
              <button className="qbox-ed" title={`Añadir a la caja de órdenes de ${CTX_LABEL[c].toLowerCase()}`} onClick={(e) => { e.stopPropagation(); const k = boxKeys(S(), c); if (!k.includes(it.key)) setBox(c, [...k, it.key]); S().notify(`«${it.label}» añadido a la caja de órdenes (Espacio)`); }}>＋</button>
            </div>
          ))}
        </div>
      )}
      <div className="qbox-f">{q ? '↑↓ elegir · Intro ejecutar · Esc cerrar' : `Espacio: caja de órdenes · Ctrl+K: buscar · Clic derecho en el 3D: menú radial`}</div>
    </div>
  );
}

// ---------------- Menú radial (clic derecho en el área gráfica) ----------------
// orden: N, NE, E, SE, S, SO, O, NO
const DEF_RADIAL: Record<Ctx4, string[]> = {
  model: ['repeat', 'cmd:part.extrude', 'cmd:part.fillet', 'cmd:part.hole', 'cmd:edit.undo', 'cmd:part.chamfer', 'cmd:part.sketch', 'cmd:part.revolve'],
  sketch: ['repeat', 'cmd:sk.line', 'cmd:sk.circle', 'cmd:sk.rect', 'cmd:edit.undo', 'cmd:sk.trim', 'cmd:sk.dim', 'cmd:sk.finish'],
  assembly: ['repeat', 'cmd:asm.place', 'cmd:asm.joint', 'cmd:asm.move', 'cmd:edit.undo', 'cmd:asm.freerot', 'cmd:asm.ground', 'cmd:view.fit'],
  drawing: ['repeat', 'cmd:drw.dim', 'cmd:drw.section', 'cmd:drw.detail', 'cmd:edit.undo', 'cmd:view.fit', 'cmd:file.save', 'cmd:tools.cmdbox'],
};
const radialOn = () => (S().settings as unknown as { radial?: boolean }).radial !== false;
function Radial() {
  const st = useQuick((x) => x.radial); const s = useStore();
  useEffect(() => {
    if (!st) return;
    // se cierra con el menú contextual
    const iv = setInterval(() => { if (!document.querySelector('.ctx')) useQuick.setState({ radial: null }); }, 120);
    return () => clearInterval(iv);
  }, [st]);
  if (!st) return null;
  const keys = DEF_RADIAL[ctx4(s)]; const R = 92;
  return (
    <div className="qrad" style={{ left: st.x, top: st.y }}>
      <div className="qrad-c" />
      {keys.map((k, i) => {
        const it = itemOf(k); if (!it) return null;
        const a = -Math.PI / 2 + (i * Math.PI) / 4, x = Math.cos(a) * R, y = Math.sin(a) * R;
        return (
          <button key={k} className={`qrad-b ${it.ok ? '' : 'off'}`} style={{ left: x, top: y }} title={it.path}
            onPointerDown={(e) => { e.preventDefault(); e.stopPropagation(); useQuick.setState({ radial: null }); if (it.ok) setTimeout(() => it.run(), 0); }}>
            <Icon name={it.icon} size={16} /><span>{it.label}</span>
          </button>
        );
      })}
    </div>
  );
}
/** Clic derecho sobre el área gráfica: si se abre un menú contextual, el menú radial aparece alrededor del cursor */
function hookRadial() {
  document.addEventListener('contextmenu', (e) => {
    if (!radialOn()) return;
    const t = e.target as HTMLElement;
    if (!t.closest?.('.viewport, .drw-view, .drawing-view, .viewport3d') && t.tagName !== 'CANVAS') return;
    const x = e.clientX, y = e.clientY;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const m = [...document.querySelectorAll<HTMLElement>('.ctx')].find((el) => el.getBoundingClientRect().width > 0);
      if (!m) return;
      useQuick.setState({ radial: { x, y } });
      // el menú contextual pasa debajo del anillo (o encima si no cabe)
      const r = m.getBoundingClientRect(); const dy = y + 128 + r.height < innerHeight ? y + 128 - r.top : y - 128 - r.height - r.top;
      m.style.transform = `translate(${Math.min(0, innerWidth - 8 - (r.right))}px, ${dy}px)`;
    }));
  }, true);
}

// ---------------- Cotas en el 3D (pieza): valor editable y flecha para estirar la extrusión ----------------
const FIELD: Record<string, [string, string]> = { extrude: ['distance', 'mm'], revolve: ['angle', '°'], fillet: ['radius', 'mm'], chamfer: ['distance', 'mm'], shell: ['thickness', 'mm'], hole: ['dia', 'mm'], thicken: ['distance', 'mm'], rib: ['thickness', 'mm'] };
function Instant3D() {
  const s = useStore(); const [, tick] = useState(0); const [val, setVal] = useState(''); const [drag, setDrag] = useState<null | { x0: number; y0: number; v0: number; dir: [number, number]; ppm: number; k: number }>(null);
  const [dv, setDv] = useState<number | null>(null);
  const f = s.kind === 'part' && s.mode === 'model' && !s.dialog && !s.tool && s.selFeature && s.selFacePt ? (s.doc.features.find((x) => x.id === s.selFeature) as Feature | undefined) : undefined;
  const fld = f ? FIELD[f.type] : undefined;
  const expr = f && fld ? String((f as unknown as Record<string, unknown>)[fld[0]] ?? '') : '';
  const value = useMemo(() => { if (!expr) return NaN; try { const pv = resolveParams(docParams(s.doc)).values; return evaluate(expr, (n) => pv[n]); } catch { return NaN; } }, [expr, s.doc]);
  useEffect(() => { setVal(isFinite(value) ? String(+value.toFixed(3)) : expr); }, [value, expr, s.selFacePt]);
  useEffect(() => { if (!f) return; const h = () => tick((n) => n + 1); window.addEventListener('wheel', h, { passive: true }); window.addEventListener('pointermove', h, { passive: true }); return () => { window.removeEventListener('wheel', h); window.removeEventListener('pointermove', h); }; }, [!!f]);
  const V = (window as unknown as { __v3d?: { renderer: { domElement: HTMLCanvasElement }; project: (p: V3) => { x: number; y: number }; worldPerPx: () => number } }).__v3d;
  if (!f || !fld || !V || !s.selFacePt || !isFinite(value)) return null;
  const cr = V.renderer.domElement.getBoundingClientRect(); const P = V.project(s.selFacePt);
  const px = cr.left + P.x, py = cr.top + P.y;
  if (px < cr.left || px > cr.right || py < cr.top || py > cr.bottom) return null;
  // flecha: solo en la tapa extrema de una extrusión (cara paralela al boceto y separada de él)
  let arrow: null | { dir: [number, number]; k: number } = null;
  if (f.type === 'extrude' && s.selFacePlane?.kind === 'custom') {
    try {
      const sk = s.doc.features.find((x) => x.id === (f as { profile: string }).profile) as { plane?: unknown } | undefined;
      const fr = sk?.plane ? planeFrame(sk.plane as never, (e) => evaluate(e, () => 0)) : null;
      const n = s.selFacePlane.normal; const off = fr ? v3.dot(v3.sub(s.selFacePt, fr.origin), fr.normal) : 0;
      if (fr && Math.abs(Math.abs(v3.dot(n, fr.normal)) - 1) < 1e-3 && Math.abs(off) > 0.5) {
        const tip = V.project(v3.add(s.selFacePt, v3.mul(n, 30 * V.worldPerPx() * 3)) as V3);
        const d: [number, number] = [tip.x - P.x, tip.y - P.y]; const L = Math.hypot(d[0], d[1]);
        if (L > 4) arrow = { dir: [d[0] / L, d[1] / L], k: (f as { dir: string }).dir === 'symmetric' ? 2 : 1 };
      }
    } catch { /* plano no resoluble: sin flecha */ }
  }
  const apply = (v: number | string) => {
    const id = f.id, key = fld[0];
    S().commit((d) => { const g = d.features.find((x) => x.id === id) as unknown as Record<string, unknown> | undefined; if (g) g[key] = typeof v === 'number' ? String(+v.toFixed(3)) : v; });
  };
  const onDown = (e: React.PointerEvent) => {
    if (!arrow) return; e.preventDefault(); e.stopPropagation(); (e.target as HTMLElement).setPointerCapture(e.pointerId);
    setDrag({ x0: e.clientX, y0: e.clientY, v0: value, dir: arrow.dir, ppm: 1 / V.worldPerPx(), k: arrow.k });
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag) return; const t = (e.clientX - drag.x0) * drag.dir[0] + (e.clientY - drag.y0) * drag.dir[1];
    // proyección de la normal en pantalla: 1 mm a lo largo de la normal ocupa |dir|·ppm píxeles
    let nv = drag.v0 + (drag.k * t) / drag.ppm; nv = e.shiftKey ? nv : Math.round(nv); setDv(Math.max(0.1, nv));
  };
  const onUp = () => { if (drag && dv != null && Math.abs(dv - drag.v0) > 1e-6) apply(dv); setDrag(null); setDv(null); };
  const ang = arrow ? (Math.atan2(arrow.dir[1], arrow.dir[0]) * 180) / Math.PI : 0;
  return (
    <div className="i3d" style={{ left: px, top: py }}>
      {arrow && <div className={`i3d-arrow ${drag ? 'on' : ''}`} style={{ transform: `rotate(${ang}deg)` }} title="Arrastra para cambiar la distancia de la extrusión (Mayús: sin redondear a mm)" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}><span /></div>}
      <div className="i3d-dim" style={arrow ? { transform: `translate(${arrow.dir[0] * 70}px, ${arrow.dir[1] * 70}px)` } : undefined}>
        <span className="i3d-n">{f.name}</span>
        <input value={dv != null ? String(dv) : val} onChange={(e) => setVal(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') { const n = parseFloat(val.replace(',', '.')); apply(isFinite(n) && /^[-+]?[\d.,]+$/.test(val.trim()) ? n : val); (e.target as HTMLInputElement).blur(); } if (e.key === 'Escape') { setVal(String(+value.toFixed(3))); (e.target as HTMLInputElement).blur(); } }} title={`${fld[0] === 'distance' ? 'Distancia' : fld[0] === 'angle' ? 'Ángulo' : fld[0] === 'radius' ? 'Radio' : fld[0] === 'dia' ? 'Diámetro' : 'Espesor'} (${expr}). Escribe un valor o una expresión y pulsa Intro`} />
        <span className="i3d-u">{fld[1]}</span>
      </div>
    </div>
  );
}

export default function QuickLayer() {
  useEffect(() => { hookRadial(); }, []);
  return (<><Radial /><CmdBox /><Instant3D /></>);
}
