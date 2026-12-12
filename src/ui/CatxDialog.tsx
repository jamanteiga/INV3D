// Catálogo ampliado (HVAC y Mecánica): diálogo genérico de elemento, navegador del catálogo y herramientas de cálculo
import { useMemo, useState } from 'react';
import { useStore } from '../core/store';
import type { PartDoc } from '../core/doc';
import { HVAC_X, type XItem, type XV, type XField, type XOpt } from '../core/catx';
import { MECH_X, fixPipeVals, PIPE_SYS } from '../core/catxm';
import { selectVav, selectDiffuser, DIFF, roomBalance, hwPath, sprinklerDemand, HW_C, SPR_RISK, flexCheck, FLEX_MATS, riteE, riteLambda, type DiffType, type Room, type Transfer, type HwSeg, type FlexCfg } from '../core/mechcalc';
import { saveText } from '../core/files';
import { Modal } from './Panels';
import { INS_TYPES, type InsType } from './insul';

export const ALL_X: XItem[] = [...HVAC_X, ...MECH_X];
export const xItem = (id: string) => ALL_X.find((x) => x.id === id);
const fmt = (x: number, d = 1) => (Number.isFinite(x) ? x.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—');
const stop = (e: React.KeyboardEvent) => e.stopPropagation();
const optsOf = (f: XField, v: XV): XOpt[] => (typeof f.opts === 'function' ? f.opts(v) : f.opts ?? []);
export const defaults = (it: XItem, init?: XV): XV => { let v: XV = Object.fromEntries(it.fields.map((f) => [f.k, f.def])); if (init) for (const [k, x] of Object.entries(init)) if (k in v && x !== undefined && x !== null && x !== '') v[k] = x; if ('norm' in v) v = fixPipeVals(v); return v; };
const asList = (r: PartDoc | PartDoc[]) => (Array.isArray(r) ? r : [r]);
const fileOf = (d: PartDoc) => d.iProperties.partNumber.replace(/"/g, 'in').replace(/[\\/:*?<>|]+/g, '_') + '.i3p';

/** Diálogo de un elemento del catálogo: campos, vista previa de la designación, crear / colocar / actualizar */
export function CatxDialog({ id, init, edit, onClose }: { id: string; init?: XV; edit?: { pid: string; v: XV }; onClose: () => void }) {
  const s = useStore();
  const it = xItem(id);
  const [v, setV0] = useState<XV>(() => (it ? defaults(it, edit?.v ?? init) : {}));
  if (!it) return <Modal title="Catálogo" onClose={onClose}><p className="phelp">Elemento desconocido: {id}</p></Modal>;
  const setV = (k: string, x: number | string) => setV0((o) => { let n = { ...o, [k]: x }; if (k === 'norm') n = fixPipeVals(n); if (k === 'sys') { const P = PIPE_SYS.find((p) => p.id === x); if (P) { n.od = String(P.sizes[Math.min(3, P.sizes.length - 1)][0]); n.od2 = String(P.sizes[0][0]); } } return n; });
  let docs: PartDoc[] = [], err = '';
  try { docs = asList(it.make(v)); } catch (e) { err = (e as Error).message; }
  const put = (d: PartDoc) => { const fn = fileOf(d); return s.docs.find((x) => x.fileName === fn)?.id ?? s.addDocument('part', d, fn, false); };
  const create = (place: boolean) => {
    try {
      const ds = asList(it.make(v));
      if (place && s.kind === 'assembly') { const ids = ds.map(put); onClose(); void import('./actions').then((m) => m.asmActions.startPlace(ids[0], ids.slice(1))); }
      else { for (const d of ds) s.addDocument('part', d, fileOf(d)); onClose(); s.notify(`${ds[0].iProperties.description} creado`); }
    } catch (e) { s.notify((e as Error).message, 'error'); }
  };
  const update = () => {
    try { const nd = asList(it.make(v))[0]; s.editPartDoc(edit!.pid, nd); void import('./actions').then((m) => m.asmActions.renameGenerated(edit!.pid, nd)); onClose(); s.notify(`Actualizada: ${nd.iProperties.description}`); }
    catch (e) { s.notify((e as Error).message, 'error'); }
  };
  const vis = it.fields.filter((f) => !f.show || f.show(v));
  return (
    <Modal title={`${it.cat === 'hvac' ? 'HVAC' : 'Mecánica'} · ${it.name}`} onClose={onClose} wide>
      <div className="cx-grid">
        {vis.map((f) => {
          const o = optsOf(f, v);
          return (<label key={f.k} className="cx-field"><span>{f.l}{f.u && !o.length ? ` (${f.u})` : ''}</span>
            {o.length ? (<select value={String(v[f.k])} onChange={(e) => setV(f.k, e.target.value)}>
              {!o.some((x) => (Array.isArray(x) ? x[0] : x) === String(v[f.k])) && <option value={String(v[f.k])}>{String(v[f.k])}</option>}
              {o.map((x) => { const [val, lab] = Array.isArray(x) ? x : [x, x]; return <option key={val} value={val}>{lab}{f.u && !Array.isArray(x) ? ` ${f.u}` : ''}</option>; })}</select>)
              : typeof f.def === 'number' ? <input type="number" className="num" min={f.min} max={f.max} step={f.step ?? 1} value={Number(v[f.k])} onKeyDown={stop} onChange={(e) => setV(f.k, Number(e.target.value))} />
                : <input value={String(v[f.k])} onKeyDown={stop} onChange={(e) => setV(f.k, e.target.value)} />}
          </label>);
        })}
      </div>
      {it.hint && <p className="phelp">{it.hint}</p>}
      <div className={`pick-info ${err ? 'err' : ''}`} data-testid="cx-info">{err ? `⚠ ${err}` : <>
        <b>{docs[0]?.iProperties.partNumber}</b> — {docs[0]?.iProperties.description}
        {docs.length > 1 && <> · con {docs.slice(1).map((d) => d.iProperties.partNumber).join(', ')}</>}
        {docs[0]?.epoints?.length ? <> · {docs[0].epoints.length} ePoint(s): {[...new Set(docs[0].epoints.map((e) => e.name))].join(', ')}</> : null}</>}</div>
      <div className="modal-btns">
        {edit ? <button className="btn primary" disabled={!!err} onClick={update}>Actualizar pieza</button> : <>
          {s.kind === 'assembly' && <button className="btn primary" disabled={!!err} onClick={() => create(true)}>Crear y colocar</button>}
          <button className={`btn ${s.kind === 'assembly' ? '' : 'primary'}`} disabled={!!err} onClick={() => create(false)}>Crear pieza</button></>}
        <span className="grow" /><button className="btn" onClick={onClose}>Cancelar</button>
      </div>
    </Modal>
  );
}

/** Navegador del catálogo ampliado de una categoría */
export function CatxLib({ cat, onClose }: { cat: 'hvac' | 'mech'; onClose: () => void }) {
  const s = useStore();
  const [q, setQ] = useState('');
  const items = (cat === 'hvac' ? HVAC_X : MECH_X).filter((x) => !q || (x.name + x.grp).toLowerCase().includes(q.toLowerCase()));
  const groups = [...new Set(items.map((x) => x.grp))];
  return (
    <Modal title={`Catálogo ampliado · ${cat === 'hvac' ? 'HVAC' : 'Mecánica'}`} onClose={onClose} wide>
      <input className="cx-search" placeholder="Buscar…" value={q} onKeyDown={stop} onChange={(e) => setQ(e.target.value)} autoFocus />
      {groups.map((g) => (<div key={g}><div className="plabel">{g}</div>
        <div className="cc-grid">{items.filter((x) => x.grp === g).map((x) => <button key={x.id} className="btn" title={x.hint ?? ''} onClick={() => s.open({ kind: 'catx', id: x.id } as never)}>{x.name}</button>)}</div></div>))}
      <div className="plabel">Herramientas</div>
      <div className="cc-grid">{(cat === 'hvac' ? [['Selección VAV / difusores', 'vav'], ['Balance de presiones', 'bal']] : [['Hazen-Williams (PCI)', 'hw'], ['Flexibilidad de tuberías', 'flex'], ['Aislamiento RITE de tuberías', 'pins'], ['Soportes automáticos', 'psup']]).map(([l, t]) => <button key={t} className="btn" onClick={() => s.open({ kind: 'engcalc', tab: t } as never)}>{l}</button>)}</div>
      <div className="modal-btns"><span className="grow" /><button className="btn" onClick={onClose}>Cerrar</button></div>
    </Modal>
  );
}

// =====================================================================================
//                                  Herramientas
// =====================================================================================
const TABS: [string, string][] = [['vav', 'Selección VAV'], ['diff', 'Selección de difusores'], ['bal', 'Balance de presiones'], ['hw', 'Hazen-Williams'], ['flex', 'Flexibilidad'], ['pins', 'Aislamiento RITE'], ['psup', 'Soportes automáticos']];
const LS = (k: string) => `inv3d.engcalc.${k}`;
function useLs<T>(k: string, def: T): [T, (x: T) => void] {
  const [v, setV] = useState<T>(() => { try { const r = localStorage.getItem(LS(k)); return r ? JSON.parse(r) as T : def; } catch { return def; } });
  return [v, (x: T) => { setV(x); try { localStorage.setItem(LS(k), JSON.stringify(x)); } catch { /* */ } }];
}
const N = ({ v, set, w = 70, step = 1 }: { v: number; set: (x: number) => void; w?: number; step?: number }) => <input type="number" className="num" style={{ width: w }} step={step} value={v} onKeyDown={stop} onChange={(e) => set(Number(e.target.value) || 0)} />;

export function EngCalcDialog({ tab: tab0, onClose }: { tab?: string; onClose: () => void }) {
  const [tab, setTab] = useState(tab0 ?? 'vav');
  return (
    <Modal title="Herramientas de ingeniería" onClose={onClose} xwide>
      <div className="cx-tabs">{TABS.map(([k, l]) => <button key={k} className={`btn sm ${tab === k ? 'primary' : ''}`} onClick={() => setTab(k)}>{l}</button>)}</div>
      {tab === 'vav' && <VavTab />}
      {tab === 'diff' && <DiffTab />}
      {tab === 'bal' && <BalTab />}
      {tab === 'hw' && <HwTab />}
      {tab === 'flex' && <FlexTab />}
      {tab === 'pins' && <PinsTab />}
      {tab === 'psup' && <PsupTab />}
      <div className="modal-btns"><span className="grow" /><button className="btn" onClick={onClose}>Cerrar</button></div>
    </Modal>
  );
}

function VavTab() {
  const s = useStore();
  const [qx, setQx] = useState(900), [qn, setQn] = useState(300), [nc, setNc] = useState(35);
  const rows = selectVav(qx, qn, nc); const best = rows.find((r) => r.ok);
  return (<>
    <div className="ai-row" style={{ gap: 12 }}><label>Caudal máximo (m³/h) <N v={qx} set={setQx} /></label><label>mínimo <N v={qn} set={setQn} /></label><label>NC máximo <N v={nc} set={setNc} w={50} /></label></div>
    <table className="bom-table"><thead><tr><th>Ø</th><th>Rango m³/h</th><th>v (m/s)</th><th>Δp mín. (Pa)</th><th>NC est.</th><th></th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.D} className={r === best ? 'sel' : ''}><td>Ø{r.D}</td><td>{r.qmin}–{r.qmax}</td><td>{fmt(r.v)}</td><td>{r.dp}</td><td>{r.nc}</td><td>{r.ok ? (r === best ? '✔ recomendada' : '✔') : r.why}</td></tr>)}</tbody></table>
    <p className="phelp">Ruido radiado orientativo (sin catálogo de fabricante): Lw ≈ 25 + 50·log v + 10·log A; NC ≈ Lw − 17 (atenuación de sala y techo). Confirma con los datos del fabricante.</p>
    {best && <button className="btn primary" onClick={() => s.open({ kind: 'catx', id: 'vav', init: { ty: 'vav', D: String(best.D) } } as never)}>Crear caja VAV Ø{best.D}…</button>}
  </>);
}
function DiffTab() {
  const s = useStore();
  const [ty, setTy] = useState<DiffType>('square'), [q, setQ] = useState(400), [n, setN] = useState(1), [nc, setNc] = useState(35);
  const rows = selectDiffuser(ty, q, nc, n); const best = rows.find((r) => r.ok);
  const mk: Partial<Record<DiffType, [string, string]>> = { swirl: ['swirl', 'D'], linear: ['difflin', 'L'], nozzle: ['nozzle', 'D'], displ: ['displ', 'Dd'] };
  return (<>
    <div className="ai-row" style={{ gap: 12 }}><label>Tipo <select value={ty} onChange={(e) => setTy(e.target.value as DiffType)}>{(Object.keys(DIFF) as DiffType[]).map((k) => <option key={k} value={k}>{DIFF[k].name}</option>)}</select></label>
      <label>Caudal total (m³/h) <N v={q} set={setQ} /></label><label>Nº de difusores <N v={n} set={setN} w={50} /></label><label>NC máximo <N v={nc} set={setNc} w={50} /></label></div>
    <table className="bom-table"><thead><tr><th>Tamaño</th><th>v cuello (m/s)</th><th>NC est.</th><th>Alcance 0,25 m/s (m)</th><th></th></tr></thead>
      <tbody>{rows.map((r) => <tr key={r.size} className={r === best ? 'sel' : ''}><td>{ty === 'linear' ? `L ${r.size}` : `Ø${r.size}`}</td><td>{fmt(r.v, 2)}</td><td>{r.nc}</td><td>{r.throw ? fmt(r.throw) : '—'}</td><td>{r.ok ? (r === best ? '✔ recomendado' : '✔') : r.why}</td></tr>)}</tbody></table>
    {best && <button className="btn primary" onClick={() => { const m = mk[ty]; if (m) s.open({ kind: 'catx', id: m[0], init: { [m[1]]: m[1] === 'D' ? String(best.size) : best.size } } as never); else s.open({ kind: 'hvac', hk: 'diffuser', shape: ty === 'square' ? 'rect' : 'round', init: { W: best.size, H: best.size, D: best.size } } as never); }}>Crear difusor {ty === 'linear' ? `L ${best.size}` : `Ø${best.size}`}…</button>}
  </>);
}
function BalTab() {
  const [rooms, setRooms] = useLs<Room[]>('rooms', [{ name: 'Quirófano', sup: 2400, ext: 1900, leak: 120, target: 15 }, { name: 'Pasillo', sup: 600, ext: 600, leak: 300, target: 0 }, { name: 'Aseo', sup: 0, ext: 150, leak: 80, target: -10 }]);
  const [tr, setTr] = useLs<Transfer[]>('transfers', [{ from: 'Pasillo', to: 'Aseo', q: 100 }]);
  const res = roomBalance(rooms, tr);
  const setR = (i: number, k: keyof Room, x: string | number) => setRooms(rooms.map((r, j) => (j === i ? { ...r, [k]: x } : r)));
  const setT = (i: number, k: keyof Transfer, x: string | number) => setTr(tr.map((r, j) => (j === i ? { ...r, [k]: x } : r)));
  const csv = () => saveText('﻿' + [['Recinto', 'Impulsión', 'Extracción', 'Transf. entrada', 'Transf. salida', 'Neto m3/h', 'Rendijas cm2', 'Δp Pa', 'Objetivo Pa', 'Ajuste m3/h', 'Estado'].join(';'), ...res.map((r) => [r.name, r.sup, r.ext, r.tin, r.tout, r.net, r.leak, fmt(r.dp), r.target, r.adj, r.state].join(';'))].join('\r\n'), 'balance-presiones.csv', 'CSV', '.csv', 'text/csv');
  return (<>
    <p className="phelp">Caudal neto = impulsión − extracción + transferencias de entrada − de salida. Presión por las rendijas (puertas, pasos): Q = 0,827·A·√Δp. «Ajuste» = caudal neto a añadir para llegar a la presión objetivo.</p>
    <table className="bom-table"><thead><tr><th>Recinto</th><th>Impulsión m³/h</th><th>Extracción m³/h</th><th>Rendijas cm²</th><th>Objetivo Pa</th><th>Neto</th><th>Δp Pa</th><th>Ajuste</th><th>Estado</th><th></th></tr></thead>
      <tbody>{res.map((r, i) => <tr key={i}><td><input value={r.name} onKeyDown={stop} onChange={(e) => setR(i, 'name', e.target.value)} style={{ width: 110 }} /></td><td><N v={r.sup} set={(x) => setR(i, 'sup', x)} /></td><td><N v={r.ext} set={(x) => setR(i, 'ext', x)} /></td><td><N v={r.leak} set={(x) => setR(i, 'leak', x)} w={60} /></td><td><N v={r.target} set={(x) => setR(i, 'target', x)} w={50} /></td>
        <td>{Math.round(r.net)}</td><td>{fmt(r.dp)}</td><td>{r.target ? (r.adj > 0 ? '+' : '') + r.adj : ''}</td><td>{r.state}</td><td><button className="btn sm" onClick={() => setRooms(rooms.filter((_, j) => j !== i))}>✕</button></td></tr>)}</tbody></table>
    <button className="btn sm" onClick={() => setRooms([...rooms, { name: `Recinto ${rooms.length + 1}`, sup: 0, ext: 0, leak: 100, target: 0 }])}>+ Recinto</button>
    <div className="plabel">Transferencias</div>
    <table className="bom-table"><thead><tr><th>De</th><th>A</th><th>m³/h</th><th></th></tr></thead>
      <tbody>{tr.map((t, i) => <tr key={i}><td><select value={t.from} onChange={(e) => setT(i, 'from', e.target.value)}>{rooms.map((r) => <option key={r.name}>{r.name}</option>)}</select></td><td><select value={t.to} onChange={(e) => setT(i, 'to', e.target.value)}>{rooms.map((r) => <option key={r.name}>{r.name}</option>)}</select></td><td><N v={t.q} set={(x) => setT(i, 'q', x)} /></td><td><button className="btn sm" onClick={() => setTr(tr.filter((_, j) => j !== i))}>✕</button></td></tr>)}</tbody></table>
    <div className="ai-row" style={{ gap: 8 }}><button className="btn sm" disabled={rooms.length < 2} onClick={() => setTr([...tr, { from: rooms[0].name, to: rooms[1].name, q: 100 }])}>+ Transferencia</button><button className="btn sm" onClick={csv}>CSV</button></div>
  </>);
}
function HwTab() {
  const [risk, setRisk] = useLs('risk', 1), [K, setK] = useLs('K', 80), [aPer, setAPer] = useLs('aper', 12);
  const R = SPR_RISK[risk]; const dem = sprinklerDemand(R[1], aPer, K, R[2]);
  const [segs, setSegs] = useLs<HwSeg[]>('hwsegs', [{ name: 'Ramal (último tramo)', Q: Math.round(dem.qReal), d: 27.3, L: 3.5, Leq: 0.6, C: 120, dz: 0 }, { name: 'Ramal', Q: Math.round(dem.qReal * 2), d: 35.1, L: 3.5, Leq: 0.6, C: 120, dz: 0 }, { name: 'Distribuidor', Q: Math.round(dem.Qtot), d: 80.9, L: 25, Leq: 6, C: 120, dz: 3 }, { name: 'Montante', Q: Math.round(dem.Qtot), d: 105.3, L: 12, Leq: 9, C: 120, dz: 8 }]);
  const res = hwPath(dem.p, segs);
  const set = (i: number, k: keyof HwSeg, x: string | number) => setSegs(segs.map((r, j) => (j === i ? { ...r, [k]: x } : r)));
  return (<>
    <div className="ai-row" style={{ gap: 12, flexWrap: 'wrap' }}>
      <label>Riesgo (EN 12845) <select value={risk} onChange={(e) => setRisk(Number(e.target.value))}>{SPR_RISK.map((r, i) => <option key={i} value={i}>{r[0]} · {r[1]} mm/min · {r[2]} m²</option>)}</select></label>
      <label>K <N v={K} set={setK} w={55} /></label><label>Área por rociador (m²) <N v={aPer} set={setAPer} w={55} step={0.5} /></label>
    </div>
    <p className="phelp">Rociador más desfavorable: q = {fmt(dem.q)} l/min → p = {fmt(dem.p, 2)} bar (mín. 0,35) · caudal real {fmt(dem.qReal)} l/min · {dem.n} rociadores en el área de operación → <b>{fmt(dem.Qtot, 0)} l/min</b>. Pérdidas: p = 6,05·10⁵·L·Q^1,85 / (C^1,85·d^4,87) bar.</p>
    <table className="bom-table"><thead><tr><th>Tramo (desde el más desfavorable)</th><th>Q l/min</th><th>d int. mm</th><th>L m</th><th>L eq. m</th><th>C</th><th>Δz m</th><th>v m/s</th><th>Δp bar</th><th>p nudo bar</th><th></th></tr></thead>
      <tbody>{res.map((r, i) => <tr key={i} className={r.v > 6 ? 'warn' : ''}><td><input value={r.name} onKeyDown={stop} onChange={(e) => set(i, 'name', e.target.value)} style={{ width: 150 }} /></td><td><N v={r.Q} set={(x) => set(i, 'Q', x)} /></td><td><N v={r.d} set={(x) => set(i, 'd', x)} w={60} step={0.1} /></td><td><N v={r.L} set={(x) => set(i, 'L', x)} w={55} step={0.5} /></td><td><N v={r.Leq} set={(x) => set(i, 'Leq', x)} w={55} step={0.1} /></td>
        <td><select value={r.C} onChange={(e) => set(i, 'C', Number(e.target.value))}>{HW_C.map(([l, c]) => <option key={l} value={c}>{c} · {l}</option>)}</select></td><td><N v={r.dz} set={(x) => set(i, 'dz', x)} w={50} step={0.5} /></td>
        <td>{fmt(r.v, 2)}</td><td>{fmt(r.hf + r.hz, 3)}</td><td><b>{fmt(r.p, 2)}</b></td><td><button className="btn sm" onClick={() => setSegs(segs.filter((_, j) => j !== i))}>✕</button></td></tr>)}</tbody></table>
    <div className="ai-row" style={{ gap: 8 }}><button className="btn sm" onClick={() => setSegs([...segs, { name: `Tramo ${segs.length + 1}`, Q: Math.round(dem.Qtot), d: 105.3, L: 10, Leq: 3, C: 120, dz: 0 }])}>+ Tramo</button>
      <span className="phelp">Presión necesaria en el puesto de control: <b>{fmt(res[res.length - 1]?.p ?? dem.p, 2)} bar</b> con {fmt(dem.Qtot, 0)} l/min. Velocidad &gt; 6 m/s en rojo (EN 12845: ≤ 6 m/s en válvulas, ≤ 10 m/s en tuberías).</span></div>
  </>);
}
function FlexTab() {
  const [cfg, setCfg] = useLs<FlexCfg>('fcfg', 'L'), [mi, setMi] = useLs('fmat', 0), [OD, setOD] = useLs('fod', 114.3), [t, setT] = useLs('ft', 6.02), [T, setTT] = useLs('fT', 180), [Ta, setTa] = useLs('fTa', 20);
  const [L1, setL1] = useLs('fL1', 6000), [L2, setL2] = useLs('fL2', 2500), [L3, setL3] = useLs('fL3', 4000), [R, setR] = useLs('fR', 0), [f, setF] = useLs('ff', 1);
  const r = flexCheck({ cfg, OD, t, R: R || 1.5 * OD, mat: FLEX_MATS[mi], T, Tamb: Ta, L1, L2, L3, f });
  return (<>
    <div className="ai-row" style={{ gap: 12, flexWrap: 'wrap' }}>
      <label>Configuración <select value={cfg} onChange={(e) => setCfg(e.target.value as FlexCfg)}><option value="L">En L (L1, L2)</option><option value="Z">En Z (L1, desvío L2, L3)</option><option value="U">Lira en U (recta L1, altura L2)</option></select></label>
      <label>Material <select value={mi} onChange={(e) => setMi(Number(e.target.value))}>{FLEX_MATS.map((m, i) => <option key={i} value={i}>{m.name}</option>)}</select></label>
      <label>Ø ext. <N v={OD} set={setOD} step={0.1} /></label><label>e <N v={t} set={setT} w={55} step={0.01} /></label><label>R codo (0 = 1,5·D) <N v={R} set={setR} w={60} /></label>
      <label>T servicio °C <N v={T} set={setTT} w={55} /></label><label>T montaje <N v={Ta} set={setTa} w={50} /></label>
      <label>L1 <N v={L1} set={setL1} /></label><label>L2 <N v={L2} set={setL2} /></label>{cfg === 'Z' && <label>L3 <N v={L3} set={setL3} /></label>}
      <label>f (ciclos) <N v={f} set={setF} w={50} step={0.05} /></label>
    </div>
    <p className="phelp">Voladizo guiado (ASME B31.3 §319 simplificado; EN 13480-3 análogo): F = 12·E·I·δ/L³, M = 6·E·I·δ/L², S<sub>E</sub> = i·M/Z con i = 0,9/h<sup>2/3</sup> del codo (h = {fmt(r.h, 3)} → i = {fmt(r.iSIF, 2)}). S<sub>A</sub> = f·(1,25·Sc + 0,25·Sh) = <b>{fmt(r.SA)} MPa</b>. α = {fmt(r.a * 1e6, 2)}·10⁻⁶/K, E = {fmt(r.E / 1000, 1)} GPa. Método aproximado: verifica con un análisis de flexibilidad completo si el margen es pequeño.</p>
    <table className="bom-table"><thead><tr><th>Caso</th><th>δ (mm)</th><th>Tramo flector (mm)</th><th>Fuerza en anclaje (N)</th><th>Momento (N·m)</th><th>S<sub>E</sub> (MPa)</th><th>L mín. (mm)</th><th></th></tr></thead>
      <tbody>{r.legs.map((l, i) => <tr key={i} className={l.S > r.SA ? 'warn' : ''}><td>{l.name}</td><td>{fmt(l.delta, 1)}</td><td>{l.Lb}</td><td>{fmt(l.F, 0)}</td><td>{fmt(l.M / 1000, 0)}</td><td>{fmt(l.S)}</td><td>{fmt(l.Lmin, 0)}</td><td>{l.S <= r.SA ? '✔' : '✘ aumenta el tramo flector'}</td></tr>)}</tbody></table>
    <p className={`pick-info ${r.ok ? '' : 'err'}`}>{r.ok ? `✔ Cumple: S_E máx. ${fmt(r.SE)} MPa ≤ S_A ${fmt(r.SA)} MPa` : `✘ No cumple: S_E máx. ${fmt(r.SE)} MPa > S_A ${fmt(r.SA)} MPa — alarga el tramo flector o añade una lira / junta de expansión`}</p>
  </>);
}
function PinsTab() {
  const s = useStore();
  const [T, setT] = useLs('piT', 60), [where, setWhere] = useLs<'int' | 'ext'>('piW', 'int'), [lam, setLam] = useLs('piL', 0.036), [type, setType] = useLs<InsType>('piType', 'elast');
  const rows = useMemo(() => (s.kind === 'assembly' ? import('./mechops') : null), [s.kind]);
  const [take, setTake] = useState<ReturnType<typeof import('./mechops').pipeInsTakeoff> | null>(null);
  const ods = [21.3, 26.9, 33.7, 42.4, 48.3, 60.3, 76.1, 88.9, 114.3, 139.7, 168.3, 219.1, 273];
  const refresh = () => { void rows?.then((m) => setTake(m.pipeInsTakeoff())); };
  return (<>
    <div className="ai-row" style={{ gap: 12, flexWrap: 'wrap' }}>
      <label>Temperatura del fluido (°C) <N v={T} set={setT} w={60} /></label>
      <label>Emplazamiento <select value={where} onChange={(e) => setWhere(e.target.value as 'int' | 'ext')}><option value="int">Interior</option><option value="ext">Exterior</option></select></label>
      <label>λ del aislante (W/m·K) <N v={lam} set={setLam} w={65} step={0.001} /></label>
      <label>Tipo <select value={type} onChange={(e) => setType(e.target.value as InsType)}>{(Object.keys(INS_TYPES) as InsType[]).filter((k) => k !== 'inner').map((k) => <option key={k} value={k}>{INS_TYPES[k].name}</option>)}</select></label>
    </div>
    <p className="phelp">RITE IT 1.2.4.2.1 (λ ref. 0,040): {T >= 40 ? 'fluidos calientes' : 'fluidos fríos'}, {where === 'int' ? 'interior' : 'exterior (+' + (T >= 40 ? 10 : 20) + ' mm)'}; corrección por λ: e = D/2·[exp(λ/λref·ln((D+2·eref)/D)) − 1].</p>
    <table className="bom-table"><thead><tr><th>Ø ext. (mm)</th>{ods.map((d) => <th key={d}>{d}</th>)}</tr></thead>
      <tbody><tr><td>e RITE (mm)</td>{ods.map((d) => <td key={d}>{riteE(d, T, where).e}</td>)}</tr><tr><td>e con λ {lam}</td>{ods.map((d) => <td key={d}>{riteLambda(d, riteE(d, T, where).e, lam)}</td>)}</tr></tbody></table>
    {s.kind === 'assembly' ? (<div className="ai-row" style={{ gap: 8 }}>
      <button className="btn primary" onClick={() => void import('./mechops').then((m) => { m.insulatePipes(T, where, lam, type); setTimeout(refresh, 300); })}>Aislar todas las tuberías</button>
      <button className="btn" disabled={!s.selItem} title="La rama unida por ePoints al componente seleccionado" onClick={() => void Promise.all([import('./mechops'), import('./actions')]).then(([m, a]) => { m.insulatePipes(T, where, lam, type, a.epGroup(s.selItem!)); setTimeout(refresh, 300); })}>Aislar la rama seleccionada</button>
      <button className="btn" onClick={refresh}>Medición</button>
    </div>) : <p className="phelp">Abre un ensamblaje para aislar sus tuberías y medir.</p>}
    {take && (take.length ? <><table className="bom-table"><thead><tr><th>Ø ext.</th><th>e mm</th><th>Piezas</th><th>m de tubería</th><th>m² exterior</th><th>m³</th></tr></thead>
      <tbody>{take.map((r, i) => <tr key={i}><td>{r.od}</td><td>{r.e}</td><td>{r.n}</td><td>{fmt(r.m, 2)}</td><td>{fmt(r.m2, 2)}</td><td>{fmt(r.m3, 3)}</td></tr>)}</tbody></table>
      <button className="btn sm" onClick={() => saveText('﻿' + [['Ø ext mm', 'Espesor mm', 'Piezas', 'm', 'm2', 'm3'].join(';'), ...take.map((r) => [r.od, r.e, r.n, fmt(r.m, 2), fmt(r.m2, 2), fmt(r.m3, 3)].join(';'))].join('\r\n'), 'aislamiento-tuberias.csv', 'CSV', '.csv', 'text/csv')}>CSV</button></> : <p className="phelp">No hay tuberías aisladas.</p>)}
  </>);
}
function PsupTab() {
  const s = useStore();
  const [ty, setTy] = useLs('psTy', 'shoe'), [ins, setIns] = useLs('psIns', 0), [hr, setHr] = useLs('psHr', 500), [fa, setFa] = useLs('psFa', 1), [vert, setVert] = useLs('psV', true);
  return (<>
    <p className="phelp">Recorre los tubos rectos (acero ASME/EN y otros materiales) y coloca soportes repartidos con el vano máximo: acero según ASME B31.1 tabla 121.5 / MSS SP-58 (DN25 2,1 m · DN50 3,0 · DN100 4,3 · DN150 5,2 · DN200 5,8 · DN300 7,0 m); cobre, inox, plásticos y multicapa con sus propios vanos. Se rehacen al repetir.</p>
    <div className="ai-row" style={{ gap: 12, flexWrap: 'wrap' }}>
      <label>Tipo en horizontales <select value={ty} onChange={(e) => setTy(e.target.value)}><option value="shoe">Patín</option><option value="guide">Guía</option><option value="ubolt">Abarcón</option><option value="clamp">Abrazadera con varilla</option><option value="varsp">Muelle variable</option></select></label>
      <label>Aislamiento (mm) <N v={ins} set={setIns} w={55} /></label><label>Varilla (mm) <N v={hr} set={setHr} /></label>
      <label>Factor de vano <N v={fa} set={setFa} w={55} step={0.05} /></label>
      <label className="check"><input type="checkbox" checked={vert} onChange={(e) => setVert(e.target.checked)} />Verticales: abrazadera</label>
    </div>
    <div className="ai-row" style={{ gap: 8 }}>
      <button className="btn primary" disabled={s.kind !== 'assembly'} onClick={() => void import('./mechops').then((m) => m.autoPipeSupports({ ty, ins, hr, factor: fa, vert }))}>Colocar soportes</button>
      <button className="btn" disabled={s.kind !== 'assembly' || !s.selItem} title="La rama unida por ePoints al componente seleccionado" onClick={() => void Promise.all([import('./mechops'), import('./actions')]).then(([m, a]) => m.autoPipeSupports({ ty, ins, hr, factor: fa, vert, scope: a.epGroup(s.selItem!) }))}>En la rama seleccionada</button>
      <button className="btn" disabled={s.kind !== 'assembly'} onClick={() => s.commitAsm((a) => { a.occurrences = a.occurrences.filter((o) => o.tag !== 'psupport'); })}>Quitar soportes</button>
    </div>
  </>);
}
