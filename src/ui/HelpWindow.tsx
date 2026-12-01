// Ventana de ayuda al estilo de la Ayuda HTML de Windows: barra de título (minimizar, maximizar, cerrar),
// barra de botones (Ocultar, Atrás, Adelante, Inicio, Imprimir, Ventana aparte) y panel con Contenido, Índice y Buscar.
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useStore } from '../core/store';
import { HELP, type HelpTopic } from './helpdata';
import { isPath, showMe, startTour } from './guide';
import { TOURS, TOUR_FOR } from './tours';
import { EXAMPLES, EXAMPLE_FOR } from './examples';
import { askHelp, type AskHit } from './helpask';

/** Ruta de menú clicable: 👁 muéstrame dónde · ▶ hacerlo */
function PathLink({ text }: { text: string }) {
  return (
    <span className="hw-path" title="Muéstrame dónde está">
      <b onClick={() => void showMe(text)}>{text}</b>
      <button title="Muéstrame dónde" onClick={() => void showMe(text)}>👁</button>
      <button title="Hacerlo: pulsa la orden por ti" onClick={() => { window.dispatchEvent(new Event('inv3d-help-min')); void showMe(text, true); }}>▶</button>
    </span>
  );
}
const firstPath = (t: HelpTopic) => { for (const m of t.body.matchAll(/\*\*([^*]+›[^*]+)\*\*/g)) if (isPath(m[1])) return m[1]; return null; };

type Pane = 'toc' | 'index' | 'search' | 'tours' | 'ask';
const DIA = /[̀-ͯ]/g;
const nc = (c: string) => { const x = c.normalize('NFD').replace(DIA, '').toLowerCase(); return x.length === 1 ? x : c.toLowerCase(); };
const norm = (s: string) => [...s].map(nc).join('');
const img = (f: string) => `help/${f}`;

/** Resalta las apariciones de q (sin tildes ni mayúsculas) */
function mark(t: string, q: string, k: string | number): ReactNode {
  if (!q) return t;
  const chars = [...t], n = chars.map(nc).join(''), out: ReactNode[] = [];
  if (n.length !== chars.length) return t;
  let i = 0, j: number, c = 0;
  while ((j = n.indexOf(q, i)) >= 0) { out.push(chars.slice(i, j).join('')); out.push(<mark key={`${k}m${c++}`}>{chars.slice(j, j + q.length).join('')}</mark>); i = j + q.length; }
  out.push(chars.slice(i).join(''));
  return out;
}

function inline(t: string, q: string, go: (id: string) => void): ReactNode[] {
  return t.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|\[\[[a-z]+\|[^\]]+\]\])/).map((p, i) => {
    if (p.length > 2 && p.startsWith('`') && p.endsWith('`')) return <code key={i}>{p.slice(1, -1)}</code>;
    if (p.startsWith('**')) { const x = p.slice(2, -2); if (x.includes('›') && isPath(x)) return <PathLink key={i} text={x} />; return <b key={i}>{mark(x, q, i)}</b>; }
    if (p.length > 2 && p.startsWith('*') && p.endsWith('*')) return <i key={i}>{mark(p.slice(1, -1), q, i)}</i>;
    const L = /^\[\[([a-z]+)\|([^\]]+)\]\]$/.exec(p);
    if (L) return <a key={i} href="#" onClick={(e) => { e.preventDefault(); go(L[1]); }}>{L[2]}</a>;
    return <span key={i}>{mark(p, q, i)}</span>;
  });
}

function Body({ t, q, go, zoom }: { t: HelpTopic; q: string; go: (id: string) => void; zoom: (src: string, cap: string) => void }) {
  const out: ReactNode[] = []; let ul: ReactNode[] = [];
  const flush = () => { if (ul.length) { out.push(<ul key={`u${out.length}`}>{ul}</ul>); ul = []; } };
  t.body.trim().split('\n').forEach((l, i) => {
    const im = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(l.trim());
    if (l.startsWith('- ')) { ul.push(<li key={i}>{inline(l.slice(2), q, go)}</li>); return; }
    flush();
    if (im) out.push(<figure key={i} onClick={() => zoom(img(im[2]), im[1])}><img src={img(im[2])} alt={im[1]} loading="lazy" /><figcaption>{im[1]}</figcaption></figure>);
    else if (l.startsWith('## ')) out.push(<h4 key={i}>{mark(l.slice(3), q, i)}</h4>);
    else if (l.trim()) out.push(<p key={i}>{inline(l, q, go)}</p>);
  });
  flush();
  return <>{out}</>;
}

/** Palabras clave del índice: títulos y términos en negrita */
function buildIndex() {
  const m = new Map<string, Set<string>>();
  const add = (k: string, id: string) => { k = k.replace(/[.…:]+$/, '').trim(); if (k.length < 3 || k.length > 48) return; const key = k[0].toUpperCase() + k.slice(1); (m.get(key) ?? m.set(key, new Set()).get(key)!).add(id); };
  for (const h of HELP) { add(h.title, h.id); for (const x of h.body.matchAll(/\*\*([^*]+)\*\*/g)) add(x[1], h.id); }
  return [...m.entries()].map(([k, s]) => ({ k, ids: [...s] })).sort((a, b) => norm(a.k).localeCompare(norm(b.k), 'es'));
}

/** HTML independiente (ventana aparte o imprimir) */
function standalone(topics: HelpTopic[], print = false) {
  const base = new URL('.', location.href).href;
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const inl = (s: string) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\*([^*]+)\*/g, '<i>$1</i>').replace(/\[\[([a-z]+)\|([^\]]+)\]\]/g, '<a href="#$1">$2</a>');
  const body = (t: HelpTopic) => { let h = '', inUl = false; for (const l of t.body.trim().split('\n')) { const im = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(l.trim()); if (l.startsWith('- ')) { if (!inUl) { h += '<ul>'; inUl = true; } h += `<li>${inl(l.slice(2))}</li>`; continue; } if (inUl) { h += '</ul>'; inUl = false; } if (im) h += `<figure><img src="${base}${img(im[2])}" alt=""><figcaption>${esc(im[1])}</figcaption></figure>`; else if (l.startsWith('## ')) h += `<h3>${esc(l.slice(3))}</h3>`; else if (l.trim()) h += `<p>${inl(l)}</p>`; } return h + (inUl ? '</ul>' : ''); };
  const toc = topics.length > 1 ? `<nav><b>Contenido</b>${[...new Set(topics.map((t) => t.group))].map((g) => `<div class=g>${esc(g)}</div>${topics.filter((t) => t.group === g).map((t) => `<a href="#${t.id}">${esc(t.title)}</a>`).join('')}`).join('')}</nav>` : '';
  return `<!doctype html><html lang=es><head><meta charset=utf-8><title>Ayuda de INV3D</title><style>
body{margin:0;font:14px/1.55 "Segoe UI",system-ui,sans-serif;color:#1b1f24;display:flex}nav{position:sticky;top:0;height:100vh;overflow:auto;width:240px;flex:none;background:#f3f5f8;border-right:1px solid #d5dbe2;padding:12px;box-sizing:border-box}nav a{display:block;padding:3px 6px;color:#1d4f86;text-decoration:none;border-radius:3px}nav a:hover{background:#dde8f4}.g{margin:10px 0 2px;font-size:11px;text-transform:uppercase;color:#667}main{padding:18px 28px;max-width:960px}section{border-bottom:1px solid #e3e7ec;padding-bottom:18px;margin-bottom:18px}h2{color:#1d4f86;margin:6px 0 8px}h3{margin:14px 0 4px;font-size:15px}figure{margin:10px 0;border:1px solid #d5dbe2;border-radius:4px;padding:6px;background:#fafbfc}figure img{max-width:100%;display:block}figcaption{font-size:12px;color:#556;margin-top:4px}
@media print{nav{display:none}section{break-inside:avoid-page}}</style></head><body>${toc}<main>${topics.map((t) => `<section id="${t.id}"><h2>${esc(t.title)}</h2>${body(t)}</section>`).join('')}</main>${print ? '<script>addEventListener("load",()=>setTimeout(()=>print(),400))</script>' : ''}</body></html>`;
}

export default function HelpWindow() {
  const hw = useStore((s) => s.helpWin);
  const [cur, setCur] = useState(HELP[0].id);
  const [hist, setHist] = useState<{ back: string[]; fwd: string[] }>({ back: [], fwd: [] });
  const [pane, setPane] = useState<Pane>('toc');
  const [navOn, setNavOn] = useState(true);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [iq, setIq] = useState(''), [iSel, setISel] = useState<string | null>(null);
  const [sq, setSq] = useState(''), [hits, setHits] = useState<{ t: HelpTopic; n: number }[] | null>(null), [hq, setHq] = useState('');
  const [max, setMax] = useState(false), [min, setMin] = useState(false);
  const [pos, setPos] = useState(() => ({ x: Math.max(8, (window.innerWidth - 1000) / 2), y: Math.max(8, (window.innerHeight - 660) / 2) }));
  const [zoom, setZoom] = useState<{ src: string; cap: string } | null>(null);
  const [aq, setAq] = useState(''), [ans, setAns] = useState<{ q: string; hits: AskHit[] } | null>(null);
  useEffect(() => { const f = () => setMin(true); window.addEventListener('inv3d-help-min', f); return () => window.removeEventListener('inv3d-help-min', f); }, []);
  // «Muéstrame dónde»: la ventana se aparta (o se minimiza) si tapa el botón resaltado
  const winRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const f = (e: Event) => {
      const r = (e as CustomEvent<DOMRect>).detail, w = winRef.current?.getBoundingClientRect(); if (!r || !w) return;
      const hit = r.right > w.left && r.left < w.right && r.bottom > w.top && r.top < w.bottom; if (!hit) return;
      const y = r.bottom + 56;
      if (max || y + 200 > window.innerHeight) setMin(true); else setPos((p) => ({ ...p, y }));
    };
    window.addEventListener('inv3d-guide-at', f); return () => window.removeEventListener('inv3d-guide-at', f);
  }, [max]);
  const ask = () => { const q = aq.trim(); if (!q) return; setAns({ q, hits: askHelp(q) }); };
  const askAI = (q: string, hits: AskHit[]) => {
    const ctx = hits.slice(0, 3).map((h) => `### ${h.t.title}\n${h.t.body.trim()}`).join('\n\n');
    useStore.setState({ aiOpen: true, aiAsk: { text: `Pregunta sobre cómo usar INV3D: ${q}\n\nResponde en castellano, breve y con las rutas de menú exactas, basándote en esta ayuda de INV3D (si hace falta, puedes ejecutar la orden):\n\n${ctx}`, n: Date.now() } });
    setMin(true);
  };
  const main = useRef<HTMLDivElement>(null);
  const index = useMemo(buildIndex, []);
  const t = HELP.find((h) => h.id === cur) ?? HELP[0];

  const go = (id: string, push = true) => {
    if (!HELP.some((h) => h.id === id) || id === cur) return;
    if (push) setHist((h) => ({ back: [...h.back, cur], fwd: [] }));
    setAns(null); setCur(id); setOpen((o) => ({ ...o, [HELP.find((h) => h.id === id)!.group]: true }));
    main.current?.scrollTo(0, 0);
  };
  useEffect(() => { if (!hw) return; setMin(false); if (hw.pane) setPane(hw.pane as Pane); if (hw.topic) { setHq(''); go(hw.topic); } else setOpen((o) => ({ ...o, [t.group]: true })); }, [hw?.n]);
  useEffect(() => { if (!hq || !main.current) return; main.current.querySelector('mark')?.scrollIntoView({ block: 'center' }); }, [cur, hq]);
  if (!hw) return null;

  const close = () => useStore.setState({ helpWin: null });
  const back = () => { const b = hist.back; if (!b.length) return; setHist({ back: b.slice(0, -1), fwd: [cur, ...hist.fwd] }); go(b[b.length - 1], false); };
  const fwd = () => { const f = hist.fwd; if (!f.length) return; setHist({ back: [...hist.back, cur], fwd: f.slice(1) }); go(f[0], false); };
  const popup = (html: string) => { const w = window.open('', '_blank', 'width=1000,height=720,resizable=yes,scrollbars=yes'); if (!w) { useStore.getState().notify('El navegador ha bloqueado la ventana emergente: permítela para este sitio.', 'error'); return; } w.document.open(); w.document.write(html); w.document.close(); };
  const search = () => { const q = norm(sq.trim()); if (!q) { setHits(null); setHq(''); return; } const r = HELP.map((h) => { const s = norm(h.title + '\n' + h.body); let n = 0, i = 0; while ((i = s.indexOf(q, i)) >= 0) { n++; i += q.length; } return { t: h, n }; }).filter((x) => x.n).sort((a, b) => b.n - a.n); setHits(r); setHq(q); if (r[0]) go(r[0].t.id); };
  const drag = (e: React.PointerEvent) => {
    if (max || (e.target as HTMLElement).closest('button')) return;
    const sx = e.clientX - pos.x, sy = e.clientY - pos.y;
    const mv = (ev: PointerEvent) => setPos({ x: Math.min(window.innerWidth - 120, Math.max(-600, ev.clientX - sx)), y: Math.min(window.innerHeight - 30, Math.max(0, ev.clientY - sy)) });
    const up = () => { window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); };
    window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  };
  const groups = [...new Set(HELP.map((h) => h.group))];
  const iList = iq.trim() ? index.filter((x) => norm(x.k).startsWith(norm(iq.trim()))).concat(index.filter((x) => !norm(x.k).startsWith(norm(iq.trim())) && norm(x.k).includes(norm(iq.trim())))) : index;
  const iEntry = index.find((x) => x.k === iSel);
  const Tb = ({ icon, label, on, dis }: { icon: string; label: string; on: () => void; dis?: boolean }) => <button className="hw-tb" disabled={dis} onClick={on}><span className="hw-ti">{icon}</span>{label}</button>;

  return (
    <div ref={winRef} className={`hw ${max ? 'max' : ''} ${min ? 'min' : ''}`} style={max ? undefined : min ? { left: 8, bottom: 30, top: 'auto' } : { left: pos.x, top: pos.y }} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape' && !zoom) close(); if (e.altKey && e.key === 'ArrowLeft') back(); if (e.altKey && e.key === 'ArrowRight') fwd(); }} role="dialog" aria-label="Ayuda de INV3D">
      <div className="hw-title" onPointerDown={drag} onDoubleClick={() => { setMin(false); setMax(!max); }}>
        <span className="hw-logo">?</span><span className="hw-tt">Ayuda de INV3D{min ? ` — ${t.title}` : ''}</span>
        <button className="hw-wb" title={min ? 'Restaurar' : 'Minimizar'} onClick={() => setMin(!min)}>{min ? '▭' : '—'}</button>
        <button className="hw-wb" title={max ? 'Restaurar' : 'Maximizar'} onClick={() => { setMin(false); setMax(!max); }}>{max ? '❐' : '☐'}</button>
        <button className="hw-wb x" title="Cerrar (Esc)" onClick={close}>✕</button>
      </div>
      {!min && <>
        <div className="hw-bar">
          <Tb icon={navOn ? '◧' : '▣'} label={navOn ? 'Ocultar' : 'Mostrar'} on={() => setNavOn(!navOn)} />
          <Tb icon="◀" label="Atrás" on={back} dis={!hist.back.length} />
          <Tb icon="▶" label="Adelante" on={fwd} dis={!hist.fwd.length} />
          <Tb icon="⌂" label="Inicio" on={() => go(HELP[0].id)} />
          <Tb icon="⎙" label="Imprimir" on={() => popup(standalone([t], true))} />
          <Tb icon="⧉" label="Ventana aparte" on={() => popup(standalone(HELP))} />
        </div>
        <div className="hw-body">
          {navOn && (
            <div className="hw-nav">
              <div className="hw-tabs">
                <button className={pane === 'toc' ? 'on' : ''} onClick={() => setPane('toc')}>Contenido</button>
                <button className={pane === 'index' ? 'on' : ''} onClick={() => setPane('index')}>Índice</button>
                <button className={pane === 'search' ? 'on' : ''} onClick={() => setPane('search')}>Buscar</button>
                <button className={pane === 'tours' ? 'on' : ''} onClick={() => setPane('tours')} title="Tutoriales guiados paso a paso">Tutoriales</button>
              </div>
              <div className="hw-pane">
                {pane === 'toc' && <div className="hw-tree">
                  {groups.map((g) => <div key={g}>
                    <button className="hw-book" onClick={() => setOpen({ ...open, [g]: !open[g] })}><span className="hw-ico">{open[g] ? '📖' : '📘'}</span>{g}</button>
                    {open[g] && HELP.filter((h) => h.group === g).map((h) => <button key={h.id} className={`hw-page ${h.id === cur ? 'on' : ''}`} onClick={() => { setHq(''); go(h.id); }}><span className="hw-ico">📄</span>{h.title}</button>)}
                  </div>)}
                </div>}
                {pane === 'index' && <div className="hw-col">
                  <label className="hw-lbl">Escriba la palabra clave que desea buscar:</label>
                  <input value={iq} autoFocus onChange={(e) => { setIq(e.target.value); setISel(null); }} onKeyDown={(e) => { if (e.key === 'Enter' && (iSel || iList[0])) { const x = iEntry ?? iList[0]; setISel(x.k); if (x.ids.length === 1) { setHq(''); go(x.ids[0]); } } }} />
                  <div className="hw-list">{iList.map((x) => <button key={x.k} className={x.k === iSel ? 'on' : ''} onClick={() => setISel(x.k)} onDoubleClick={() => { setHq(''); go(x.ids[0]); }}>{x.k}</button>)}</div>
                  {iEntry && iEntry.ids.length > 1 && <div className="hw-found"><div className="hw-lbl">Temas encontrados:</div>{iEntry.ids.map((id) => <button key={id} onClick={() => { setHq(''); go(id); }}>📄 {HELP.find((h) => h.id === id)!.title}</button>)}</div>}
                  <button className="btn sm" disabled={!iEntry} onClick={() => { if (iEntry) { setHq(''); go(iEntry.ids[0]); } }}>Mostrar</button>
                </div>}
                {pane === 'tours' && <div className="hw-tours">
                  <div className="hw-lbl">Te guían sobre la aplicación real: resaltan dónde pulsar y avanzan solos cuando lo haces. Trabajan en documentos nuevos.</div>
                  {TOURS.map((x) => <div key={x.id} className="hw-tour"><b>🎓 {x.title}</b><span>{x.desc}</span><span className="hw-lbl">{x.steps.length} pasos · ~{x.mins} min</span><button className="btn sm pri" onClick={() => startTour(x.id)}>Empezar</button></div>)}
                </div>}
                {pane === 'search' && <div className="hw-col">
                  <label className="hw-lbl">Escriba la palabra que desea buscar:</label>
                  <div className="hw-srow"><input value={sq} autoFocus onChange={(e) => setSq(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') search(); }} /><button className="btn sm" onClick={search}>Enumerar temas</button></div>
                  {hits && <div className="hw-lbl">{hits.length ? `${hits.length} tema(s) encontrados:` : 'No se encontraron temas.'}</div>}
                  {hits && hits.length > 0 && <div className="hw-res"><div className="hw-rh"><span>Título</span><span>Sección</span><span>Nº</span></div>
                    {hits.map(({ t: h, n }) => <button key={h.id} className={h.id === cur ? 'on' : ''} onClick={() => go(h.id)}><span>{h.title}</span><span>{h.group}</span><span>{n}</span></button>)}
                  </div>}
                </div>}
              </div>
            </div>
          )}
          <div className="hw-main" ref={main}>
            <div className="hw-ask"><span>❓</span><input placeholder="Pregunta a la ayuda… p. ej. ¿cómo corto un tramo con bridas?" value={aq} onChange={(e) => setAq(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') ask(); }} /><button className="btn sm" onClick={ask}>Preguntar</button></div>
            {ans ? <div className="hw-ans">
              <h2>Respuesta a «{ans.q}»</h2>
              {!ans.hits.length && <p>No encuentro nada en la ayuda. Prueba con otras palabras o pregunta a la IA.</p>}
              {ans.hits.slice(0, 4).map((h, i) => <div key={h.t.id} className={`hw-hit ${i === 0 ? 'best' : ''}`}>
                <a href="#" onClick={(e) => { e.preventDefault(); go(h.t.id); }}>{i === 0 ? '⭐ ' : ''}{h.t.title}</a><span className="hw-lbl"> · {h.t.group}</span>
                <ul>{h.lines.map((l, j) => <li key={j}>{inline(l, '', go)}</li>)}</ul>
                <div className="hw-acts">
                  <button className="btn sm" onClick={() => go(h.t.id)}>Leer el tema</button>
                  {firstPath(h.t) && <button className="btn sm" onClick={() => void showMe(firstPath(h.t)!)}>👁 Muéstrame dónde</button>}
                  {TOUR_FOR[h.t.id] && <button className="btn sm" onClick={() => startTour(TOUR_FOR[h.t.id])}>🎓 Tutorial</button>}
                </div>
              </div>)}
              <div className="hw-acts"><button className="btn sm pri" onClick={() => askAI(ans.q, ans.hits)} title="Abre el asistente IA con tu pregunta y estos temas de la ayuda">🤖 Preguntar a la IA</button><button className="btn sm" onClick={() => setAns(null)}>Volver al tema</button></div>
            </div> : <>
            <div className="hw-crumb">{t.group} › {t.title}</div>
            <h2>{mark(t.title, hq, 't')}</h2>
            {(TOUR_FOR[t.id] || EXAMPLE_FOR[t.id] || firstPath(t)) && <div className="hw-acts top">
              {firstPath(t) && <button className="btn sm" title={firstPath(t)!} onClick={() => void showMe(firstPath(t)!)}>👁 Muéstrame dónde</button>}
              {firstPath(t) && <button className="btn sm" title={`Pulsa ${firstPath(t)} por ti`} onClick={() => { setMin(true); void showMe(firstPath(t)!, true); }}>▶ Hacerlo</button>}
              {TOUR_FOR[t.id] && <button className="btn sm pri" onClick={() => startTour(TOUR_FOR[t.id])}>🎓 Tutorial: {TOURS.find((x) => x.id === TOUR_FOR[t.id])!.title}</button>}
              {EXAMPLE_FOR[t.id] && <button className="btn sm" title="Crea un documento nuevo de práctica (no toca los tuyos)" onClick={() => { setMin(true); void EXAMPLES[EXAMPLE_FOR[t.id]].run(); }}>🧪 Abrir ejemplo</button>}
            </div>}
            <Body t={t} q={hq} go={(id) => { setHq(''); go(id); }} zoom={(src, cap) => setZoom({ src, cap })} />
            <div className="hw-rel"><b>Temas relacionados</b>{HELP.filter((h) => h.group === t.group && h.id !== t.id).concat(HELP.filter((h) => t.body.includes(`[[${h.id}|`))).filter((h, i, a) => a.indexOf(h) === i).map((h) => <a key={h.id} href="#" onClick={(e) => { e.preventDefault(); setHq(''); go(h.id); }}>{h.title}</a>)}</div>
            </>}
          </div>
        </div>
        <div className="hw-status">{hq ? `Resaltado: «${sq}»` : 'Listo'}<span className="grow" />{HELP.findIndex((h) => h.id === cur) + 1} / {HELP.length}</div>
      </>}
      {zoom && <div className="hw-zoom" onClick={() => setZoom(null)}><img src={zoom.src} alt="" /><div>{zoom.cap} · clic para cerrar</div></div>}
    </div>
  );
}
