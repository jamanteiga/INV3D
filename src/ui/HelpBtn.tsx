import { openHelp } from './helpwin';
import { helpContext } from './helpctx';
/** Botón «?» de los cuadros: abre la ayuda del contexto actual */
export function HelpBtn({ topic }: { topic?: string }) {
  return <button className="hbtn" title="Ayuda sobre esto (Mayús+F1)" aria-label="Ayuda" onClick={(e) => { e.stopPropagation(); openHelp(topic ?? helpContext(false).topic); }} onPointerDown={(e) => e.stopPropagation()}>?</button>;
}
