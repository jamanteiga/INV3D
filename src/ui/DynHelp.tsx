// Panel «Ayuda dinámica» (debajo de Propiedades): cambia solo según el cuadro, la orden, el modo o la pestaña
import { useEffect, useState, type ReactNode } from 'react';
import { useStore } from '../core/store';
import { HELP } from './helpdata';
import { TIPS } from './helpmore';
import { helpContext, type HelpCtx } from './helpctx';
import { openHelp } from './helpwin';

const inl = (t: string): ReactNode[] => t.split(/(\*\*[^*]+\*\*)/).map((p, i) => (p.startsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : p.replace(/\*([^*]+)\*/g, '$1').replace(/\[\[[a-z]+\|([^\]]+)\]\]/g, '$1').replace(/`/g, '')));

export default function DynHelp() {
  const s = useStore();
  const [ctx, setCtx] = useState<HelpCtx>(() => helpContext(false));
  const [open, setOpen] = useState(true);
  // se recalcula al cambiar el estado y al cambiar de pestaña de la cinta
  useEffect(() => { setCtx(helpContext(false)); }, [s.dialog, s.tool, s.mode, s.kind, s.active, s.routePick, s.unitPick, s.placing, s.createCat, s.epMove, s.flatView]);
  useEffect(() => {
    const h = document.querySelector('header.ribbon'); if (!h) return;
    const mo = new MutationObserver(() => setCtx(helpContext(false)));
    mo.observe(h, { attributes: true, attributeFilter: ['data-tab'] });
    return () => mo.disconnect();
  }, []);
  const t = HELP.find((h) => h.id === ctx.topic) ?? HELP[0];
  const bullets = t.body.trim().split('\n').filter((l) => l.startsWith('- ')).slice(0, 4);
  const rel = HELP.filter((h) => h.group === t.group && h.id !== t.id).slice(0, 5);
  return (
    <div className={`dynh ${open ? '' : 'closed'}`}>
      <div className="dynh-head" onClick={() => setOpen(!open)}><span>{open ? '▾' : '▸'} Ayuda dinámica</span><span className="dynh-where">{ctx.where}</span>
        <button title="Ocultar el panel (Ayuda ▾ › Ayuda dinámica)" onClick={(e) => { e.stopPropagation(); s.set({ settings: { ...s.settings, dynHelp: false } }); }}>✕</button></div>
      {open && <div className="dynh-body">
        <a href="#" className="dynh-title" onClick={(e) => { e.preventDefault(); openHelp(t.id); }}>{t.title}</a>
        {TIPS[t.id] && <p className="dynh-tip">💡 {TIPS[t.id]}</p>}
        {bullets.length > 0 && <ul>{bullets.map((b, i) => <li key={i}>{inl(b.slice(2))}</li>)}</ul>}
        <button className="btn sm" onClick={() => openHelp(t.id)}>Ver tema completo</button>
        {rel.length > 0 && <div className="dynh-rel">{rel.map((h) => <a key={h.id} href="#" onClick={(e) => { e.preventDefault(); openHelp(h.id); }}>{h.title}</a>)}</div>}
      </div>}
    </div>
  );
}
