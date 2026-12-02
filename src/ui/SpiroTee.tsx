// Insertar una derivación en mitad de un tubo de espirotubo: tipo, Ø de la derivación y hacia dónde sale
import { useMemo, useState } from 'react';
import { useStore } from '../core/store';
import { Modal, Row, Seg } from './Panels';
import { teeChoices, insertSpiroTee, specOfOcc } from './spiroops';
import { epFrame } from './hvacroute';
import type { V3 } from '../core/doc';

const DIRS: [string, V3][] = [['+X', [1, 0, 0]], ['−X', [-1, 0, 0]], ['+Y', [0, 1, 0]], ['−Y', [0, -1, 0]], ['+Z', [0, 0, 1]], ['−Z', [0, 0, -1]]];

export default function SpiroTee({ occ, d0, onClose }: { occ: string; d0: number; onClose: () => void }) {
  const s = useStore();
  const ch = useMemo(() => teeChoices(occ), [occ]);
  const sp = specOfOcc(occ);
  const F = epFrame(occ, 'ep2');
  const ax = F ? [Math.abs(F.D.x), Math.abs(F.D.y), Math.abs(F.D.z)].indexOf(Math.max(Math.abs(F.D.x), Math.abs(F.D.y), Math.abs(F.D.z))) : 2;
  const dirs = DIRS.filter((_, i) => Math.floor(i / 2) !== ax);
  const [kind, setKind] = useState<'tee90' | 'tee45'>('tee90');
  const list = ch ? ch.d2(kind) : [];
  const [D2, setD2] = useState<number>(0);
  const d2 = list.includes(D2) ? D2 : list[list.length - 1] ?? 0;
  const [dir, setDir] = useState(dirs.find((d) => d[0] === '+Z')?.[0] ?? dirs[0][0]);
  const [pos, setPos] = useState(String(d0));
  if (!ch || !sp) return <Modal title="Insertar derivación" onClose={onClose}><p className="phelp">Solo en tubos de espirotubo EN, NWT o aislado creados con el generador (el conducto estanco no tiene tes en catálogo).</p><div className="modal-btns"><span className="grow" /><button className="btn" onClick={onClose}>Cerrar</button></div></Modal>;
  const go = () => { const d = parseFloat(pos.replace(',', '.')); const w = DIRS.find((x) => x[0] === dir)![1]; onClose(); void insertSpiroTee(occ, isFinite(d) ? d : d0, { kind, D2: d2, toward: w }); };
  return (
    <Modal title="Insertar derivación en el tubo" onClose={onClose}>
      <p className="phelp">Tubo Ø{sp.D} · L {sp.L} mm ({ch.sys === 'ins' ? 'espirotubo aislado' : ch.sys === 'nwt' ? 'espirotubo NWT' : 'espirotubo EN 1506'}). Se parte el tubo en dos, se pone la te con sus manguitos si hacen falta y lo de detrás se vuelve a unir en su sitio; la boca de la derivación queda libre para seguir tendiendo.</p>
      {ch.kinds.length > 1 && <Row label="Tipo"><Seg value={kind} onChange={setKind} options={[['tee90', ch.sys === 'nwt' ? 'Te 90° NWT (4H-1)' : 'Te 90°'], ['tee45', ch.sys === 'nwt' ? 'Derivación 45° NWT (4E-2)' : 'Te 45° (injerto)']]} /></Row>}
      <Row label="Ø derivación"><select value={d2} onChange={(e) => setD2(Number(e.target.value))}>{list.map((d) => <option key={d} value={d}>Ø {d}</option>)}</select></Row>
      <Row label="Posición"><input type="number" value={pos} min={0} max={sp.L} step={10} onChange={(e) => setPos(e.target.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') go(); }} /><span className="ro" style={{ marginLeft: 6 }}>mm desde la entrada del tubo (eje de la te)</span></Row>
      <Row label="Derivación hacia"><Seg value={dir} onChange={setDir} options={dirs.map(([k]) => [k, k] as [string, string])} /></Row>
      <div className="modal-btns"><span className="grow" /><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" disabled={!d2} onClick={go}>Insertar</button></div>
      {s.busy && null}
    </Modal>
  );
}
