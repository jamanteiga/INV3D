// Ayuda › Ayuda de INV3D: temas con buscador
import { useMemo, useState, type ReactNode } from 'react';
import { useStore } from '../core/store';
import { Modal } from './Panels';
import { HELP } from './helpdata';

const inline = (t: string): ReactNode[] => t.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/).map((p, i) => p.startsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : p.length > 2 && p.startsWith('*') && p.endsWith('*') ? <i key={i}>{p.slice(1, -1)}</i> : p);

function Body({ text }: { text: string }) {
  const out: ReactNode[] = []; let ul: ReactNode[] = [];
  const flush = () => { if (ul.length) { out.push(<ul key={`u${out.length}`} className="help-ul">{ul}</ul>); ul = []; } };
  text.trim().split('\n').forEach((l, i) => {
    if (l.startsWith('- ')) { ul.push(<li key={i}>{inline(l.slice(2))}</li>); return; }
    flush();
    if (l.startsWith('## ')) out.push(<h4 key={i} className="help-h">{l.slice(3)}</h4>);
    else if (l.trim()) out.push(<p key={i}>{inline(l)}</p>);
  });
  flush();
  return <>{out}</>;
}

export default function HelpDialog({ onClose, topic }: { onClose: () => void; topic?: string }) {
  const s = useStore();
  const [cur, setCur] = useState(topic && HELP.some((h) => h.id === topic) ? topic : HELP[0].id);
  const [q, setQ] = useState('');
  const norm = (x: string) => x.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const list = useMemo(() => { const k = norm(q.trim()); return k ? HELP.filter((h) => norm(h.title + ' ' + h.body).includes(k)) : HELP; }, [q]);
  const t = HELP.find((h) => h.id === cur) ?? HELP[0];
  const groups = [...new Set(list.map((h) => h.group))];
  return (
    <Modal title="Ayuda de INV3D" onClose={onClose} xwide>
      <div className="help-wrap">
        <div className="help-side">
          <input className="help-q" placeholder="Buscar en la ayuda…" value={q} autoFocus onChange={(e) => { setQ(e.target.value); }} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter' && list[0]) setCur(list[0].id); }} />
          {groups.map((g) => (
            <div key={g}>
              <div className="help-g">{g}</div>
              {list.filter((h) => h.group === g).map((h) => <button key={h.id} className={`help-t ${h.id === cur ? 'on' : ''}`} onClick={() => setCur(h.id)}>{h.title}</button>)}
            </div>
          ))}
          {!list.length && <div className="phelp">Sin resultados.</div>}
        </div>
        <div className="help-main">
          <h3 className="help-title">{t.title}</h3>
          <Body text={t.body} />
          <div className="ai-row" style={{ gap: 8, marginTop: 14 }}>
            <button className="btn sm" onClick={() => s.open({ kind: 'shortcuts' })}>Atajos de teclado…</button>
            <button className="btn sm" onClick={() => window.open('https://github.com/jamanteiga/INV3D#readme', '_blank')}>Novedades y documentación</button>
            <span className="grow" />
            <button className="btn sm" onClick={() => s.open({ kind: 'about' })}>Acerca de INV3D</button>
          </div>
        </div>
      </div>
    </Modal>
  );
}
