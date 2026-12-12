import { createRoot } from 'react-dom/client';
import './ui/insul';
import App from './App';
import './styles.css';

import AuthGate from './ui/Login';
import { initAuth } from './core/auth';
void initAuth();
createRoot(document.getElementById('root')!).render(<AuthGate><App /></AuthGate>);

// Acceso para depuración y pruebas automatizadas
import { useStore } from './core/store';
(window as unknown as { __inv3d: typeof useStore }).__inv3d = useStore;

import { initSpaceMouse } from './ui/spacemouse';
initSpaceMouse();

import { initSession } from './ui/session';
initSession();
import { cad } from './core/cadClient';
(window as unknown as { __cad: typeof cad }).__cad = cad;
import('./core/epoints').then((m) => { (window as unknown as { __ep: unknown }).__ep = m.partEPoints; });
import './ui/rules';
import { loadUserProfiles, registerUserContent } from './ui/Panels2';
loadUserProfiles(); registerUserContent();
import('./core/fdp').then((m) => { const r = m.recallProject(); if (r) m.activateProject(r.p, r.fileName); });
// utilidades de prueba
void Promise.all([import('./ui/hvacroute'), import('./core/hvac'), import('./core/spiro'), import('./core/piping'), import('./core/asm'), import('./ui/actions'), import('./ai/asmtools')]).then(([r, h, sp, pp, am, ac, ai]) => { (window as unknown as { __ai: unknown }).__ai = ai; void Promise.all([import('./ui/hvacops'), import('./ui/routeto')]).then(([h, rt]) => { (window as unknown as { __hops: unknown }).__hops = { ...h, ...rt }; void import('./ui/asmcalc').then((c) => { (window as unknown as { __calc: unknown }).__calc = c; }); void import('./core/spiro').then((m) => { (window as unknown as { __spiro: unknown }).__spiro = m; }); void Promise.all([import('./ui/fab'), import('./ui/fab2'), import('./ui/asmextra')]).then(([m, m2, m3]) => { (window as unknown as { __fab: unknown }).__fab = { ...m, ...m2, ...m3 }; }); void import('./core/hvacflat').then((m) => { (window as unknown as { __hflat: unknown }).__hflat = m; }); }); (window as unknown as { __route: unknown }).__route = { ...r, makeHvacPart: h.makeHvacPart, makeSpiroPart: sp.makeSpiroPart, makePipePart: pp.makePipePart, asm: am }; (window as unknown as { __acts: unknown }).__acts = ac.asmActions; (window as unknown as { __acts0: unknown }).__acts0 = ac.drwActions; void import('./ui/guide').then((g) => { (window as unknown as { __guide: unknown }).__guide = g; }); void import('./ui/hvaclink').then((m) => m.startHvacLink()); void import('./ui/cadlink').then((m) => m.startCadLink()); void import('./ui/spiroops').then((m) => { (window as unknown as { __spops: unknown }).__spops = m; }); void import('./ui/routeto').then((m) => { (window as unknown as { __route2: unknown }).__route2 = m; }); });
void import('./ui/datamgmt').then((m) => { m.startVault(); (window as unknown as { __data: unknown }).__data = m; });
void Promise.all([import('./core/catx'), import('./core/catxm'), import('./core/mechcalc'), import('./ui/mechops')]).then(([a, b, c, d]) => { (window as unknown as { __catx: unknown }).__catx = { ALL: [...a.HVAC_X, ...b.MECH_X], calc: c, ops: d }; });
