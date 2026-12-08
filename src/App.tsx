import { removeViews } from './core/drawing';
import AiPanel from './ui/AiPanel';
import { useEffect, useState } from 'react';
import { toggleOsnap } from './ui/osnap';
import { installDlgDrag } from './ui/dragdlg';
installDlgDrag();
import { runShortcut } from './ui/commands';
import { useStore, activeSketch, startCad } from './core/store';
import { iconThemeOf } from './core/persist';
import Ribbon from './ui/Ribbon';
import Browser from './ui/Browser';
import PartViewport from './ui/PartViewport';
import AsmViewport from './ui/AsmViewport';
import DrawingView from './ui/DrawingView';
import { PropertyPanel, Modals } from './ui/Panels';
import { FloatBars } from './ui/toolbars';
import { saveDoc, openFile } from './core/files';
import { fmt } from './core/expr';
import { Icon, IconDefs, KitDefs } from './ui/icons';
import { asmActions } from './ui/actions';
import { folderApi } from './ui/session';
import { installCtxFit } from './ui/ctxfit';
import { openHelp } from './ui/helpwin';
import { helpContext } from './ui/helpctx';
import { lazy as lazyC, Suspense as SuspenseC } from 'react';
const HelpWindow = lazyC(() => import('./ui/HelpWindow'));
import GuideLayer from './ui/guide';
import QuickLayer from './ui/quick';
installCtxFit();
// ayuda contextual (Mayús+F1): en captura, para que valga también con cuadros abiertos o escribiendo en una casilla
window.addEventListener('keydown', (e) => { if (e.key === 'F1' && e.shiftKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); e.stopPropagation(); openHelp(helpContext().topic); } }, true);

const TOOL_MSG: Record<string, string> = {
  pickPlane: 'Selecciona un plano de origen, un plano de trabajo o una cara plana para el boceto',
  arc3: 'Arco: punto inicial, punto final y punto intermedio', arctan: 'Arco tangente: desde el extremo de una línea', rect3: 'Rectángulo: dos puntos de un lado y la anchura',
  rectc: 'Rectángulo: centro y esquina', circle3: 'Círculo: tres puntos', ellipse: 'Elipse: centro, eje mayor y eje menor', text: 'Texto: clic para colocar',
  skdim: 'Cota: geometría y posición del texto', constrain: 'Restricción: selecciona la geometría', trim: 'Recortar', extend: 'Alargar',
  fillet2d: 'Empalme: clic cerca del vértice', chamfer2d: 'Chaflán: clic cerca del vértice', projectGeom: 'Proyectar aristas del modelo', projFace: 'Clic en cara plana o plano', projSurf: 'Clic en la superficie de destino', measure: 'Medir: clic en vértices, aristas o caras · Esc para salir',
  line: 'Línea: clic en puntos sucesivos · cerrar en el primer punto crea un contorno · doble clic o Esc termina',
  rect: 'Rectángulo: clic en dos esquinas opuestas', circle: 'Círculo: centro y radio', npoly: 'Polígono: centro y vértice',
  arc: 'Arco: centro, punto inicial y punto final (sentido antihorario)', slot: 'Ranura: centro 1, centro 2 y anchura', point: 'Punto: clic para colocar',
  pickEdges: 'Selecciona aristas en la pantalla', pickFaces: 'Selecciona caras', pickFlangeEdge: 'Selecciona la arista de la pestaña',
  asmFace: 'Selecciona caras planas de los componentes', frameLine: 'Selecciona líneas para los perfiles', skelPoint: 'Selecciona puntos',
  weldFace: 'Selecciona las dos caras del rincón', boltFace: 'Selecciona la cara de inicio', move: 'Mover componente', pickMember: 'Selecciona barras',
  drwDim: 'Cota: dos puntos y posición', drwNote: 'Nota: clic para colocar',
};

function StatusBar() {
  const s = useStore();
  const sk = activeSketch(s);
  const msg = (s.tool && TOOL_MSG[s.tool]) || (sk ? `Editando ${sk.name}` : 'Preparado');
  const ms = s.kind === 'part' ? s.result?.ms : s.kind === 'assembly' ? s.asmResult?.ms : undefined;
  return (
    <footer className="status">
      <span className="st-msg">{msg}</span>
      {s.mode === 'sketch' && s.skInfo && <span className={`st-item dofs ${s.skInfo.dof === 0 ? 'full' : ''}`}>{s.skInfo.dof === 0 ? 'Totalmente restringido' : `Se necesitan ${s.skInfo.dof} cotas`}</span>}
      <span className="grow" />
      {s.cursor && s.mode === 'sketch' && <span className="st-item mono">X {fmt(s.cursor[0], 2)} · Y {fmt(s.cursor[1], 2)} mm</span>}
      {(s.kind === 'part' || s.kind === 'assembly') && <button className={`st-item st-os ${s.settings.osnap?.on === false ? '' : 'on'}`} title="Referencias a objetos (F3) · clic derecho: modos"
        onClick={toggleOsnap} onContextMenu={(e) => { e.preventDefault(); s.open({ kind: 'osnap' }); }}>REFENT</button>}
      <VaultBadge />
      {s.spaceMouse && <span className="st-item sm" title="Ratón 3D conectado">⬤ {s.spaceMouse}</span>}
      {s.busy && <span className="st-item">Regenerando…</span>}
      {!s.busy && ms !== undefined && <span className="st-item">{fmt(ms, 0)} ms</span>}
      <span className="st-item" title="Versión de INV3D cargada (Ctrl+F5 si no es la última)">v{__APP_VERSION__}</span>
      <span className={`st-item oc ${s.oc}`}>{s.oc === 'ready' ? 'OpenCascade listo' : s.oc === 'error' ? 'Núcleo con error' : `Cargando núcleo ${Math.round(s.ocProgress * 100)}%`}</span>
    </footer>
  );
}

function Toast() {
  const t = useStore((s) => s.toast);
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!t) return;
    setShow(true);
    const h = setTimeout(() => setShow(false), t.kind === 'error' ? 5000 : 2600);
    return () => clearTimeout(h);
  }, [t]);
  if (!t || !show) return null;
  return <div className={`toast ${t.kind}`} role="status">{t.text}</div>;
}

function ConfirmBox() {
  const c = useStore((s) => s.confirmBox);
  if (!c) return null;
  const done = (v: boolean) => { useStore.setState({ confirmBox: null }); c.resolve(v); };
  return (
    <div className="modal-shade" onKeyDown={(e) => { if (e.key === 'Escape') done(false); }}>
      <div className="modal confirm" role="alertdialog" aria-label="Confirmar">
        <div className="modal-body"><p>{c.text}</p>
          <div className="modal-btns"><span className="grow" />
            <button className="btn primary" autoFocus onClick={() => done(true)}>{c.ok}</button>
            <button className="btn" onClick={() => done(false)}>Cancelar</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Loader() {
  const s = useStore();
  if (s.oc === 'ready') return null;
  return (
    <div className="loader">
      <div className="loader-card">
        <div className="loader-title">INV3D</div>
        {s.oc === 'error' ? <p className="errtxt">No se pudo cargar el núcleo geométrico: {s.ocError}</p> : (<>
          <p>Cargando el núcleo geométrico OpenCascade (23 MB, solo la primera vez)…</p>
          <div className="bar"><div style={{ width: `${Math.max(6, s.ocProgress * 100)}%` }} /></div>
        </>)}
      </div>
    </div>
  );
}

/** Aviso para reconectar la carpeta de trabajo recordada (el navegador pide un clic por sesión). */
function FolderBanner() {
  const f = useStore((s) => s.folder);
  const [hide, setHide] = useState(false);
  if (f.state !== 'prompt' || hide) return null;
  return (
    <div className="folder-banner" role="status">
      <Icon name="folder" size={16} /><span>Carpeta de trabajo <b>{f.name}</b>: el navegador pide confirmar el acceso.</span>
      <button className="btn primary" onClick={() => folderApi.reconnect()}>Reconectar</button>
      <span className="grow" /><button className="btn icon" title="Ocultar" onClick={() => setHide(true)}>×</button>
    </div>
  );
}

/** Cierra un documento (pregunta si tiene cambios; la pieza usada por un ensamblaje solo se oculta). */
async function closeDocAsk(id: string) {
  const s = useStore.getState(), d = s.docs.find((x) => x.id === id); if (!d) return;
  const dirty = id === s.active ? s.dirty : d.dirty;
  const used = s.docs.some((o) => o.kind === 'assembly' && (s.docData(o.id) as any)?.occurrences?.some((x: any) => x.part === d.id));
  // La pieza se cierra pero sigue cargada en memoria mientras la use el ensamblaje
  if (used) { s.hideDocument(d.id); return; }
  if (dirty && !(await s.ask(`${d.fileName} tiene cambios sin guardar. ¿Cerrarlo?`, 'Cerrar sin guardar'))) return;
  s.closeDocument(d.id);
}

/** Aspa de cierre del fichero activo, en la esquina superior derecha del área gráfica (pieza, ensamblaje o dibujo). */
function DocCloseX() {
  const active = useStore((s) => s.active);
  const name = useStore((s) => s.docs.find((d) => d.id === s.active)?.fileName);
  if (!active || !name) return null;
  return (
    <button className="doc-closex" title={`Cerrar ${name}`} aria-label={`Cerrar ${name}`} onClick={() => closeDocAsk(active)}>
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden><path d="M1.5 1.5l9 9M10.5 1.5l-9 9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
    </button>
  );
}

/** Pestañas de documentos abiertos (el cierre está en el aspa del área gráfica; clic central también cierra). */
function DocTabs() {
  const s = useStore();
  const icon = { part: 'part', assembly: 'assembly', drawing: 'drawing' } as const;
  return (
    <div className="doc-tabs" role="tablist">
      {s.docs.filter((d) => !d.hidden).map((d) => {
        const on = d.id === s.active;
        const dirty = on ? s.dirty : d.dirty;
        return (
          <div key={d.id} role="tab" aria-selected={on} className={`doc-tab ${on ? 'on' : ''}`} onClick={() => s.activate(d.id)}
            onAuxClick={(e) => { if (e.button === 1) { e.preventDefault(); closeDocAsk(d.id); } }} title={d.fileName}>
            <Icon name={icon[d.kind]} size={15} /><span>{d.fileName}{dirty ? ' *' : ''}</span>
          </div>
        );
      })}
      <button className="doc-new" title="Nuevo documento" onClick={() => s.open({ kind: 'newdoc' })}>+</button>
    </div>
  );
}

export default function App() {
  useEffect(() => { startCad(); }, []);
  const kind = useStore((s) => s.kind);
  const active = useStore((s) => s.active);
  const iconTheme = useStore((s) => iconThemeOf(s.settings.iconTheme));
  useEffect(() => { document.documentElement.dataset.icons = iconTheme; }, [iconTheme]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      const s = useStore.getState();
      const k = e.key.toLowerCase();
      // atajos con Ctrl: valen aunque haya un diálogo abierto
      if (e.ctrlKey || e.metaKey) { runShortcut(e); return; }
      if (s.confirmBox) return;
      // con un cuadro abierto siguen funcionando las órdenes de vista (Zoom todo, vista inicial…)
      if (s.dialog && !('draft' in s.dialog) && s.dialog.kind !== 'skop') { if (e.key !== 'Escape') runShortcut(e, true); return; }
      if (e.key === 'Escape') {
        if (s.menuOpen) return s.set({ menuOpen: false });
        if (s.epConnect) return s.set({ epConnect: null });
        if (s.freeRot) return s.set({ freeRot: null });
        if (s.dialog) return s.closeDialog();
        if (s.asmRotate) return s.set({ asmRotate: false });
        if (s.tool === 'place') return asmActions.finishPlace();
        if (s.tool === 'asmCreatePick') { s.setTool(null); return s.open({ kind: 'createcomp' }); }
        if (s.tool) return s.setTool(null);
        if (s.mode === 'sketch' && (s.selEntity || s.selCon || s.selEntities.length)) return s.set({ selEntity: null, selCon: null, selEntities: [] });
        if (s.mode === 'sketch') return s.finishSketch();
        if (s.mode === 'present') return s.set({ mode: 'model', explodeT: 0 });
        return s.set({ selFeature: null, selItem: null });
      }
      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (s.kind === 'part') {
          if (s.mode === 'sketch' && s.selCon) return s.deleteConstraint(s.selCon);
          if (s.mode === 'sketch' && (s.selEntity || s.selEntities.length)) return s.deleteEntity(s.selEntity ?? s.selEntities[0]);
          if (s.mode === 'model' && s.selFeature && !s.dialog) return s.deleteFeature(s.selFeature);
        }
        if (s.kind === 'assembly' && s.selItem && !s.dialog) {
          const id = s.selItem;
          return s.commitAsm((a) => {
            a.occurrences = a.occurrences.filter((x) => x.id !== id); a.joints = a.joints.filter((j) => j.id !== id && j.a.occ !== id && j.b.occ !== id && j.c?.occ !== id); if (a.workPlanes) a.workPlanes = a.workPlanes.filter((w) => w.id !== id);
            a.frames = a.frames.filter((x) => x.id !== id); for (const f of a.frames) f.ends = f.ends.map((en) => (en.other === id ? { type: 'none' } : en)) as typeof f.ends;
            a.welds = a.welds.filter((x) => x.id !== id); a.bolts = a.bolts.filter((x) => x.id !== id); a.skeleton = a.skeleton.filter((x) => x.id !== id);
          });
        }
        if (s.kind === 'drawing' && s.selItem) {
          const id = s.selItem;
          return s.commitDrw((d) => {
            d.dims = d.dims.filter((x) => x.id !== id); d.notes = d.notes.filter((x) => x.id !== id); d.anns = (d.anns ?? []).filter((x) => x.id !== id);
            if (d.views.some((v) => v.id === id)) removeViews(d, [id]);
          });
        }
      }
      if (s.dialog && !(s.kind === 'part' && s.mode === 'sketch' && (e.key === 'F8' || e.key === 'F9'))) { runShortcut(e, true); return; }
      // resto de atajos: personalizables en Herramientas › Atajos de teclado
      runShortcut(e);
    };
    window.addEventListener('keydown', onKey);
    const onBefore = (e: BeforeUnloadEvent) => { const s = useStore.getState(); if (s.dirty || s.docs.some((d) => d.dirty)) e.preventDefault(); };
    window.addEventListener('beforeunload', onBefore);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('beforeunload', onBefore); };
  }, []);

  const [drag, setDrag] = useState(false);
  const helpOn = useStore((st) => !!st.helpWin);
  return (
    <div className="app"
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setDrag(false); }}
      onDrop={(e) => { e.preventDefault(); setDrag(false); for (const f of e.dataTransfer.files) openFile(f); }}>
      <IconDefs /><KitDefs />
      <Ribbon />
      <FolderBanner />
      <main className="work">
        <Browser />
        <section className="center">
          {kind === 'part' && <PartViewport key={active} />}
          {kind === 'assembly' && <AsmViewport key={active} />}
          {kind === 'drawing' && <DrawingView key={active} />}
          <DocCloseX />
          <DocTabs />
        </section>
        <PropertyPanel />
        <AiPanel />
      </main>
      <StatusBar />
      <FloatBars />
      <Modals />
      {helpOn && <SuspenseC fallback={null}><HelpWindow /></SuspenseC>}
      <GuideLayer />
      <QuickLayer />
      <ConfirmBox />
      <Toast />
      <Loader />
      {drag && <div className="dropzone">Suelta .i3p, .i3a, .i3d, .fdp, .step, .ipj, .ipt, .iam, .idw, .dwg o .dxf</div>}
    </div>
  );
}

function VaultBadge() {
  const [st, setSt] = useState<{ entry: { state: string; by?: string; versions: { rev: string; ver: number }[] } | null } | null>(null);
  useEffect(() => { let un = () => {}; void import('./ui/datamgmt').then((m) => { setSt(m.useVault.getState()); un = m.useVault.subscribe(setSt); }); return () => un(); }, []);
  const e = st?.entry; if (!e) return null;
  const l = e.versions[e.versions.length - 1];
  return <button className="st-item" data-testid="vault-badge" title="Bóveda (Archivo › Bóveda)" onClick={() => useStore.getState().open({ kind: 'vault' })}>{e.state === 'in' ? `🔒 Rev. ${l?.rev ?? '-'} · v${l?.ver ?? 0}` : `✎ Retirado${e.by ? ` (${e.by})` : ''}`}</button>;
}

