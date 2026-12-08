// Cuadros de Empaquetar y Bóveda (check-in / check-out)
import { useEffect, useState } from 'react';
import { useStore } from '../core/store';
import { Modal } from './Panels';
import { packItems, packAndGo, useVault, checkIn, checkOut, undoCheckOut, openVersion, removeFromVault, nextRev, type PackItem } from './datamgmt';

const KIND: Record<string, string> = { part: 'Pieza', assembly: 'Ensamblaje', drawing: 'Plano' };

export function PackGoDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const [withD, setWithD] = useState(true);
  const [items, setItems] = useState<PackItem[]>(() => packItems(true));
  const [o, setO] = useState({ prefix: '', suffix: '', folders: true, renamePN: false, step: false });
  const [busy, setBusy] = useState(false);
  useEffect(() => setItems(packItems(withD)), [withD, s.active]);
  return (
    <Modal title="Empaquetar (pack and go)" onClose={onClose} wide float>
      <p className="phelp">Copia {s.fileName} y todo lo que usa en un ZIP, para enviarlo o archivarlo. Cada fichero lleva sus piezas embebidas.</p>
      <label className="check"><input type="checkbox" checked={withD} onChange={(e) => setWithD(e.target.checked)} />Incluir los planos abiertos que usan estos documentos</label>
      <table className="ptable" data-testid="pack-list"><tbody>
        <tr><th></th><th>Fichero</th><th>Tipo</th><th>Motivo</th></tr>
        {items.map((it, i) => <tr key={it.id}><td><input type="checkbox" checked={it.include} disabled={i === 0} onChange={(e) => setItems(items.map((x) => (x.id === it.id ? { ...x, include: e.target.checked } : x)))} /></td><td>{it.path ?? it.name}</td><td>{KIND[it.kind]}</td><td className="muted">{it.why}</td></tr>)}
      </tbody></table>
      <div className="prow"><span className="plabel">Prefijo</span><input value={o.prefix} placeholder="p. ej. OF123-" onChange={(e) => setO({ ...o, prefix: e.target.value })} onKeyDown={(e) => e.stopPropagation()} /></div>
      <div className="prow"><span className="plabel">Sufijo</span><input value={o.suffix} placeholder="p. ej. -copia" onChange={(e) => setO({ ...o, suffix: e.target.value })} onKeyDown={(e) => e.stopPropagation()} /></div>
      <label className="check"><input type="checkbox" checked={o.renamePN} onChange={(e) => setO({ ...o, renamePN: e.target.checked })} />Aplicar prefijo y sufijo también al nº de pieza (eProperties)</label>
      <label className="check"><input type="checkbox" checked={o.folders} onChange={(e) => setO({ ...o, folders: e.target.checked })} />Carpetas Piezas / Ensamblajes / Planos</label>
      {s.kind !== 'drawing' && <label className="check"><input type="checkbox" checked={o.step} onChange={(e) => setO({ ...o, step: e.target.checked })} />Añadir STEP del documento activo</label>}
      <div className="modal-btns"><button className="btn primary" disabled={busy} onClick={async () => { setBusy(true); await packAndGo(items, o); setBusy(false); onClose(); }}>{busy ? 'Empaquetando…' : `Crear ZIP (${items.filter((x) => x.include).length})`}</button><button className="btn" onClick={onClose}>Cancelar</button></div>
    </Modal>
  );
}

export function VaultDialog({ onClose }: { onClose: () => void }) {
  const s = useStore(), { entry } = useVault();
  const [comment, setComment] = useState(''), [newRev, setNewRev] = useState(false);
  const last = entry?.versions[entry.versions.length - 1];
  const st = !entry ? 'none' : entry.state;
  const fmtD = (t: number) => new Date(t).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' });
  return (
    <Modal title={`Bóveda · ${s.fileName}`} onClose={onClose} wide float>
      <div className="pick-info" data-testid="vault-state">{st === 'none' ? 'No está en la bóveda. El check-in guarda la primera versión y lo protege.' : st === 'in' ? `Protegido (solo lectura) · rev. ${last?.rev} · versión ${last?.ver}` : `Retirado para editar por ${entry?.by ?? '—'} desde ${entry?.at ? fmtD(entry.at) : '—'}`}</div>
      {st !== 'in' && (<>
        <div className="prow"><span className="plabel">Comentario</span><input value={comment} placeholder="Qué ha cambiado" onChange={(e) => setComment(e.target.value)} onKeyDown={(e) => e.stopPropagation()} /></div>
        {last && <label className="check"><input type="checkbox" checked={newRev} onChange={(e) => setNewRev(e.target.checked)} />Nueva revisión ({last.rev} → {nextRev(last.rev)}): se cambia la revisión en eProperties y en el cajetín</label>}
        <div className="modal-btns">
          <button className="btn primary" data-testid="checkin" onClick={() => { void checkIn(comment, newRev); setComment(''); }}>Check-in (proteger versión)</button>
          {st === 'out' && <button className="btn" onClick={() => void undoCheckOut().then(onClose)}>Deshacer check-out</button>}
        </div>
      </>)}
      {st === 'in' && <div className="modal-btns"><button className="btn primary" data-testid="checkout" onClick={() => void checkOut()}>Check-out (retirar para editar)</button></div>}
      {entry && (<>
        <div className="psec-title">Historial</div>
        <table className="ptable" data-testid="vault-hist"><tbody>
          <tr><th>Ver.</th><th>Rev.</th><th>Fecha</th><th>Usuario</th><th>Comentario</th><th></th></tr>
          {[...entry.versions].reverse().map((v) => <tr key={v.ver}><td>{v.ver}</td><td>{v.rev}</td><td>{fmtD(v.at)}</td><td>{v.by}</td><td>{v.comment}</td><td><button className="link" onClick={() => void openVersion(v)}>Abrir</button></td></tr>)}
        </tbody></table>
        <p className="phelp">Las versiones se guardan en este navegador{s.folder.state === 'granted' ? ` y en ${s.folder.name}/_Boveda` : ''}. «Abrir» abre una copia de esa versión.</p>
        <div className="modal-btns"><button className="btn" onClick={() => void removeFromVault()}>Quitar de la bóveda</button></div>
      </>)}
    </Modal>
  );
}
