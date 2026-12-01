// «Pregunta a la ayuda»: búsqueda por palabras (sin tildes, raíz de 5 letras, sin palabras vacías) con los renglones más relevantes
import { HELP, type HelpTopic } from './helpdata';

export interface AskHit { t: HelpTopic; score: number; lines: string[] }
const STOP = new Set('como cómo que qué cual cuál donde dónde para por con sin una uno unos unas los las del de la el en y o a al se me mi lo le es son hay hago hacer puedo puede quiero tengo esta este esto estos esas eso ese the inv3d'.split(' '));
const n = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const stem = (w: string) => (w.length > 5 ? w.slice(0, Math.max(5, w.length - 3)) : w);

export function askHelp(q: string): AskHit[] {
  const words = [...new Set(n(q).split(/[^a-z0-9ñ×]+/).filter((w) => w.length > 2 && !STOP.has(w)).map(stem))];
  if (!words.length) return [];
  const has = (txt: string, w: string) => new RegExp(`(^|[^a-z0-9ñ])${w}`).test(txt);
  const hits: AskHit[] = [];
  for (const t of HELP) {
    const title = n(t.title), body = n(t.body), bold = [...t.body.matchAll(/\*\*([^*]+)\*\*/g)].map((m) => n(m[1])).join(' ');
    let score = 0, matched = 0;
    for (const w of words) { const a = has(title, w) ? 6 : 0, b = has(bold, w) ? 3 : 0, c = (body.match(new RegExp(`(^|[^a-z0-9ñ])${w}`, 'g')) ?? []).length; if (a || b || c) matched++; score += a + b + Math.min(c, 4); }
    if (!score) continue;
    score *= matched / words.length; // premia que estén todas las palabras
    const lines = t.body.trim().split('\n').filter((l) => l.trim() && !l.startsWith('![') && !l.startsWith('## '))
      .map((l) => ({ l: l.replace(/^- /, ''), k: words.filter((w) => has(n(l), w)).length })).filter((x) => x.k).sort((a, b) => b.k - a.k).slice(0, 3).map((x) => x.l);
    hits.push({ t, score, lines });
  }
  return hits.sort((a, b) => b.score - a.score).slice(0, 6);
}
