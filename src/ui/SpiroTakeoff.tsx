// Medición de espirotubo por COPIC: tubos en metros por Ø, accesorios por unidades, juntas EPDM y masas; Excel y BC3
import { useMemo } from 'react';
import { useStore } from '../core/store';
import { saveText } from '../core/files';
import { downloadXlsx } from '../core/xlsx';
import { Modal } from './Panels';
import { spiroTakeoff, lensTxt, SYS_NAME, type Takeoff, type SpSys } from './spirosys';

const f = (x: number, d = 2) => x.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d });
const SYS_T: Record<SpSys, string> = { en: 'Espirotubo (EN 1506)', nwt: 'Espirotubo NWT', ins: 'Espirotubo aislado', tight: 'Conducto estanco' };

export default function SpiroTakeoff({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const T = useMemo(() => spiroTakeoff(), [s.asm, s.asmResult]);
  const base = s.fileName.replace(/\.[^.]+$/, '');
  const nAcc = T.rows.filter((r) => r.unit === 'ud').reduce((a, r) => a + r.qty, 0);
  const nMang = T.rows.filter((r) => /nipple|sleeve|nippleNwt|couplingIns/.test(r.kind)).reduce((a, r) => a + r.qty, 0);
  const toXls = () => downloadXlsx([
    { name: 'Medición', rows: [['Sistema', 'Tipo', 'Designación', 'Ø', 'COPIC', 'Ud', 'Cantidad', 'Nº piezas', 'Tubos (nº × L mm)', 'kg'],
      ...T.rows.map((r) => [SYS_T[r.sys], r.type, r.desc, r.D, r.copic || '—', r.unit, +r.qty.toFixed(r.unit === 'm' ? 2 : 0), r.n, lensTxt(r), +r.kg.toFixed(2)]),
      [], ['', '', '', '', '', '', '', '', 'Masa total', +T.kg.toFixed(2)]] },
    { name: 'Resumen', rows: [['Sistema', 'Ø', 'Metros de tubo'], ...T.byD.map((b) => [SYS_T[b.sys], b.D, +b.m.toFixed(2)]), [], ['Accesorios (ud)', nAcc], ['Manguitos / acoplamientos (ud)', nMang],
      ['Juntas EPDM de labio (ud)', T.gaskets.reduce((a, g) => a + g.n, 0)], ...T.gaskets.map((g) => [`  Junta Ø${g.D}`, g.n]), ['Abrazaderas con varilla (ud)', T.supports.reduce((a, x) => a + x.n, 0)], ...T.supports.map((x) => [`  Abrazadera Ø${x.D} · varilla ${x.rod} mm`, x.n]), ['Masa total (kg)', +T.kg.toFixed(2)]] },
  ], `${base}-espirotubo`);
  return (
    <Modal title="Medición de espirotubo por COPIC" onClose={onClose} wide>
      <p className="phelp">Tubos en <b>metros</b> por sistema y Ø (con el desglose de tubos), accesorios por <b>unidades</b>, con su código <b>COPIC</b> (eProperties › Nº de existencias; NWT de catálogo: TABLE 4G-1 ID), juntas EPDM de los extremos macho y masas del modelo. Se actualiza con el ensamblaje.</p>
      {T.rows.length ? (<>
        <div style={{ maxHeight: 360, overflow: 'auto' }}>
          <table className="bom-table"><thead><tr><th>Sistema</th><th>Tipo</th><th>Designación</th><th>Ø</th><th>COPIC</th><th>Ud</th><th>Cantidad</th><th>Piezas</th><th>kg</th></tr></thead>
            <tbody>{T.rows.map((r, i) => <tr key={i}><td>{SYS_T[r.sys]}</td><td>{r.type}</td><td title={lensTxt(r)}>{r.desc}{r.lens && <div className="muted" style={{ fontSize: 11 }}>{lensTxt(r)} mm</div>}</td><td>{r.D}</td><td>{r.copic || '—'}</td><td>{r.unit}</td><td style={{ textAlign: 'right' }}>{r.unit === 'm' ? f(r.qty) : r.qty}</td><td style={{ textAlign: 'right' }}>{r.n}</td><td style={{ textAlign: 'right' }}>{f(r.kg, 1)}</td></tr>)}</tbody></table>
        </div>
        <div className="plabel" style={{ marginTop: 10 }}>Resumen</div>
        <table className="bom-table"><tbody>
          {T.byD.map((b, i) => <tr key={i}><td>{SYS_T[b.sys]} Ø{b.D}</td><td style={{ textAlign: 'right' }}>{f(b.m)} m</td></tr>)}
          <tr><td>Accesorios</td><td style={{ textAlign: 'right' }}>{nAcc} ud (manguitos / acoplamientos {nMang})</td></tr>
          {T.supports.length > 0 && <tr><td>Abrazaderas con varilla</td><td style={{ textAlign: 'right' }}>{T.supports.map((x) => `Ø${x.D} (varilla ${x.rod}): ${x.n}`).join(' · ')}</td></tr>}
          <tr><td>Juntas EPDM de labio</td><td style={{ textAlign: 'right' }}>{T.gaskets.length ? T.gaskets.map((g) => `Ø${g.D}: ${g.n}`).join(' · ') : '—'}</td></tr>
          <tr><td><b>Masa total</b></td><td style={{ textAlign: 'right' }}><b>{f(T.kg, 1)} kg</b></td></tr>
        </tbody></table>
      </>) : <p className="phelp">No hay piezas de espirotubo (EN, NWT, aislado o estanco) en este ensamblaje.</p>}
      <div className="modal-btns">
        <button className="btn" disabled={!T.rows.length} onClick={toXls}>Exportar Excel</button>
        <button className="btn" disabled={!T.rows.length} onClick={() => saveText(bc3(T, base), `${base}-espirotubo.bc3`, 'BC3', '.bc3', 'text/plain')}>Exportar BC3</button>
        <span className="grow" /><button className="btn primary" onClick={onClose}>Cerrar</button></div>
    </Modal>
  );
}

/** FIEBDC-3: un capítulo por sistema; una partida por COPIC / designación (m o ud) */
function bc3(T: Takeoff, base: string) {
  const d = new Date(); const dt = `${String(d.getDate()).padStart(2, '0')}${String(d.getMonth() + 1).padStart(2, '0')}${d.getFullYear()}`;
  const root = `${base.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16) || 'OBRA'}##`;
  const L = [`~V|INV3D|FIEBDC-3/2016\\${dt}|INV3D|\\|ANSI|`, `~K|\\2\\2\\3\\2\\2\\2\\2\\EUR\\|`, `~C|${root}||Espirotubo ${base}|0|${dt}|0|`];
  const chaps: string[] = []; const used = new Set<string>(); let k = 0;
  for (const sys of ['en', 'nwt', 'ins', 'tight'] as SpSys[]) {
    const rows = T.rows.filter((r) => r.sys === sys); if (!rows.length) continue;
    const ch = `ESP${sys.toUpperCase()}#`; chaps.push(`${ch}\\1\\1\\`); L.push(`~C|${ch}||${SYS_T[sys]} (${SYS_NAME[sys]})|0|${dt}|0|`);
    const dec: string[] = [];
    for (const r of rows) {
      let c = r.copic && /^[0-9A-Z]{8}$/.test(r.copic) ? `C${r.copic}` : `ESP${String(++k).padStart(4, '0')}`; while (used.has(c)) c = `ESP${String(++k).padStart(4, '0')}`; used.add(c);
      L.push(`~C|${c}|${r.unit}|${r.desc.slice(0, 60)}|0|${dt}|0|`);
      L.push(`~T|${c}|${r.desc}${r.copic ? ` · COPIC ${r.copic}` : ''}${r.lens ? ` · tubos ${lensTxt(r)} mm` : ''}. Suministro y montaje, incluso parte proporcional de uniones y soportes.|`);
      dec.push(`${c}\\1\\${r.unit === 'm' ? r.qty.toFixed(2) : r.qty}\\`);
    }
    L.push(`~D|${ch}|${dec.join('')}|`);
  }
  if (T.supports.length) {
    const ch = 'ESPSOP#'; chaps.push(`${ch}\\1\\1\\`); L.push(`~C|${ch}||Soportes de espirotubo|0|${dt}|0|`); const dec: string[] = [];
    T.supports.forEach((x, i) => { const c = `ESPSOP${String(i + 1).padStart(3, '0')}`; L.push(`~C|${c}|ud|Abrazadera Ø${x.D} con varilla ${x.rod} mm|0|${dt}|0|`); dec.push(`${c}\\1\\${x.n}\\`); });
    L.push(`~D|${ch}|${dec.join('')}|`);
  }
  L.push(`~D|${root}|${chaps.join('')}|`);
  return L.join('\r\n') + '\r\n';
}
