import { removeViews, rescaleViewItems } from '../core/drawing';
import { restoreDlg } from './dragdlg';
import { hvacFlatResult, hvacSpecOf } from '../core/hvacflat';
import { epFrame as epFrameOf } from './hvacroute';
import FemPanel from './FemPanel';
import DynSimDialog from './DynSim';
import { PackGoDialog, VaultDialog } from './DataDialogs';
import { UsersDialog, MyPwDialog } from './Login';
import * as PX from './Panels2';
import TbTplDialog, { SheetTplDialog } from './TbDialog';
import OccPropsDialog from './OccPropsDialog';
import EPointPanel from './EPointPanel';
import { partEPoints, EP_KIND_NAMES, epJoint } from '../core/epoints';
import ProjectDialog from './ProjectDialog';
import ToolbarsDialog from './ToolbarsDialog';
import { occEPoints, setJointEPoint, preAlign } from './jointep';
import DrwViewPropsDialog from './DrwViewDialog';
import { tbTemplate, TB_FIELDS, type SheetSize } from '../core/drawing';
import { GenDialog } from './MachineDialog';
import { FrameCalcDialog, JointCalcDialog } from './CalcDialogs';
import { PipeNetDialog, PressureDialog, VesselDialog } from './PipeDialogs';
import { DuctNetDialog } from './DuctNetDialog';
import { normalizeAsm } from '../core/subasm';
import { docGetter, surfaceIds } from '../core/store';
import { useEffect, useMemo, useRef, useState, lazy, Suspense, type ReactNode } from 'react';
const AsmCalcDialog = lazy(() => import('./AsmCalcDialog'));
const FabDialog = lazy(() => import('./FabDialog'));
const SegUnitsDialog = lazy(() => import('./SegUnitsDialog'));
const InsulateDialog = lazy(() => import('./InsulateDialog'));
const CatxDialogL = lazy(() => import('./CatxDialog').then((m) => ({ default: m.CatxDialog })));
const CatxLibL = lazy(() => import('./CatxDialog').then((m) => ({ default: m.CatxLib })));
const EngCalcL = lazy(() => import('./CatxDialog').then((m) => ({ default: m.EngCalcDialog })));
const SpiroTakeoff = lazy(() => import('./SpiroTakeoff'));
const SpiroTee = lazy(() => import('./SpiroTee'));
const DynHelp = lazy(() => import('./DynHelp'));
import { HelpBtn } from './HelpBtn';
import { useStore, activeSketch } from '../core/store';
import RotateBox from './RotateBox';
import { evaluate, resolveParams, makeEval, fmt, isValidName } from '../core/expr';
import {
  docParams, featureParams, setFeatureField, FIELD_NAMES, ENTITY_NAMES, OP_NAMES, MATERIALS, planeLabel, FEATURE_NAMES, BODY_FEATURES, SURFACE_FEATURES, v3, uid, type S3Entity, type E3, type Sketch3dF,
  type Feature, type SkEntity, type SketchF, type BoolOp, type EdgeMode, type E2, type PartDoc, type V3, type StdPlane, type PlaneRef,
  type IProps,
} from '../core/doc';
import { PROFILES, profileLabel, BOLTS, BOLT_GRADES, boltLength } from '../core/catalog';
import { checkBolts } from '../core/ec3';
import { CONSTRAINT_NAMES, CONSTRAINT_GLYPH, transformEntities, offsetEntity, refLine, refPoint, makeConstraint, num } from '../core/sketch';
import { weldFromFaces, q, solveAssembly, ORIGIN_REFS, workPlaneRef, auxName, ASM_REF, type AsmDoc, type Joint, type FaceRef } from '../core/asm';
import { SCALES, scaleLabel, VIEW_NAMES, type ViewDir } from '../core/drawing';
import { Icon, IconThemePicker } from './icons';
import { openFile, saveText, pickFile, loadPartForPlace } from '../core/files';
import { cad, type FlatResult } from '../core/cadClient';
import { flattenPath, bboxOf, type P2 } from '../core/svgpath';
import { bendTextPos } from '../core/sheet';
import { parseMesh, toB64, fitLabel } from '../core/meshfit';
import { REC_STYLES, REC_THK, recR, recK, K_DEFAULT } from '../core/sheetrec';
import { writeDxf } from '../core/dxf';
import { asmActions, drwActions, partActions, relayoutBalloons } from './actions';
import { bomRows, bomCsv, bomPartsOnly, bomTotal, type BomRow } from './bom';
import { downloadXlsx, type Sheet } from '../core/xlsx';
import { ILOGIC_RULE } from './ilogic';
import { CONTENT } from '../core/content';
import { FASTENER_SIZES, planFix, fsize, type FStd, type FixKind } from '../core/fasteners';
export interface FastDraft { std?: FStd; kind?: FixKind; size?: string; grip?: string; gasket?: boolean; gasketT?: string; headWasher?: boolean; all?: boolean; flange?: string; gasketName?: string; holes?: { p: [number, number, number]; d: [number, number, number]; grip: number; gap?: number; occ?: string }[] }
import { JOINT_NAMES, JOINT_DOF, MOTION_NAMES, motionBase, pathLength } from '../core/asm';
import { activeView, View3D } from './view3d';
import { COMMANDS, CTX_NAMES, comboOf, keysOf, conflicts, type Ctx } from './commands';
import { HOLE_TYPES, THREAD_STDS, threadsOf, threadByName, clearance, cboreFor, csinkFor, FASTENERS, SCREW_SIZES, FIT_NAMES, type ThreadStd, type Fastener, type Fit } from '../core/holes';
import { osCfg, setOsCfg, OS_MODES, OS_NAMES, OS_GLYPH, type OsMode } from './osnap';
import { viewModelDims, viewGeom } from './DrawingView';
import { INS_SPIRO, INS_SPIRO_LMAX } from '../core/spiro';
import { isNwt, NWT_D, NWT_EA, NWT_MAT, nwtRedL, NWT_ELBOW_ANGLES, nwtElbowInfo, nwtBranchL2, nwtBranchL3, NWT_BRANCH_NOTE, NWT_TEE90, nwtTeeRow, INS_ELBOW, insElbowRow, insElbowGores, SHOW_INS_ELBOW_COPIC, INS_RED, INS_CPL_M, INS_CPL_F, INS_CAP_M, INS_CAP_F, INS_CPL_M_MID, TIGHT_TUBE, BW_ELBOW, SPYRO_4A2, makeSpiroPart, SPIRO_KINDS, SPIRO_GROUPS, SPIRO_D, SPIRO_D2, SPIRO_T, SPIRO_ANGLES, SPIRO_L, tubeT, fitT, spigotL, goresFor, type SpiroKind, type SpiroSpec } from '../core/spiro';
import { makeHvacPart, HVAC_KINDS, HVAC_GROUPS, OVAL_KINDS, spiralPitch, type HvacKind, type HvacSpec, type DuctShape } from '../core/hvac';
import { EN_RECT, EN_ROUND, SM_RECT, SM_ROUND, INCH, sheetThickness, ductFriction, FITTING_LOSSES } from '../core/hvacdata';
import { makePipePart, flangeDims, od, wallOf, PIPE_KINDS, ASME_SIZES, type PipeKind, type PipeSpec, type FlangeStd } from '../core/piping';
import { ASME_PIPE, EN_OD, EN_DN, EN_S, enWalls, enSizes, b165Sizes, B1647_TABLES, B165_CLASSES, EN_PN, EN_TYPES, B169, B1611, FITTING_NPS, REDUCER_H, reducedOptions, NPS_DN, DN_NPS, PIPE_MATERIALS } from '../core/pipedata';
import { ipartCandidates, currentValue, applyIPartRow, extractIFeature, ifParams, insertIFeature, type IPartTable, type IFeatureDef } from '../core/ifeature';
import type { ModelDim } from '../core/retrieve';
import { folderApi, openFromFolder, exportConfig, importConfig } from './session';
import { listFolder, type FolderEntry } from '../core/persist';
import { GDT_NAMES, GDT_DATUM, SHEETS, drawStyle, type DrawStyle, type DrawingDoc } from '../core/drawing';
import { connectSpaceMouse, getSmSettings, setSmSettings, webHidAvailable, type SmSettings } from './spacemouse';

function useEval() {
  const doc = useStore((s) => (s.kind === 'part' ? s.doc : null));
  const { values } = resolveParams(doc ? docParams(doc) : []);
  return (x: string) => evaluate(x, (n) => values[n]);
}

/** Campo de expresión con validación en vivo. */
export function Expr({ value, onCommit, live, unit = 'mm', autoFocus }: { value: string; onCommit: (v: string) => void; live?: boolean; unit?: string; autoFocus?: boolean }) {
  const ev = useEval();
  const [txt, setTxt] = useState(value);
  useEffect(() => setTxt(value), [value]);
  let err = '', val = NaN;
  try { val = ev(txt); } catch (e) { err = (e as Error).message; }
  const isPlain = /^-?[\d.]+\s*[a-z°]*$/i.test(txt.trim());
  return (
    <div className={`expr ${err ? 'bad' : ''}`}>
      <input value={txt} autoFocus={autoFocus} spellCheck={false}
        onChange={(e) => { setTxt(e.target.value); if (live) onCommit(e.target.value); }}
        onBlur={() => { if (!err && txt !== value) onCommit(txt); }}
        onKeyDown={(e) => { if (e.key === 'Enter' && !err) onCommit(txt); if (e.key === 'Escape') setTxt(value); e.stopPropagation(); }}
        title={err || (isPlain ? '' : `= ${fmt(val)} ${unit}`)} />
      <span className="expr-val">{err ? '!' : isPlain ? unit : `= ${fmt(val, 2)}`}</span>
    </div>
  );
}

export const Row = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="prow"><span className="plabel">{label}</span><span className="pfield">{children}</span></label>
);
export function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="seg">
      {options.map(([v, l]) => <button key={v} className={value === v ? 'on' : ''} onClick={() => onChange(v)} title={l}>{l}</button>)}
    </div>
  );
}
const Btns = ({ onOk, onCancel, onPlus, okLabel = 'Aceptar', okDisabled }: { onOk: () => void; onCancel: () => void; onPlus?: () => void; okLabel?: string; okDisabled?: boolean }) => (
  <div className="fdlg-btns">
    <button className="btn primary" disabled={okDisabled} onClick={onOk}>{okLabel}</button>
    <button className="btn" onClick={onCancel}>Cancelar</button>
    {onPlus && <button className="btn" title="Aplicar y crear otra" onClick={onPlus}>Aplicar</button>}
  </div>
);
const Err = ({ text }: { text?: string }) => (text ? <div className="fdlg-err"><Icon name="error" size={16} />{text}</div> : null);
const Head = ({ icon, name, onName }: { icon: string; name: string; onName?: (v: string) => void }) => (
  <div className="fdlg-head"><Icon name={icon} size={20} />{onName ? <input className="fdlg-name" value={name} onChange={(e) => onName(e.target.value)} /> : <span className="fdlg-title">{name}</span>}<HelpBtn /></div>
);
const Steps = ({ items, current }: { items: [string, boolean][]; current: number }) => (
  <ol className="steps">{items.map(([l, done], i) => <li key={i} className={`${done ? 'done' : ''} ${i === current ? 'cur' : ''}`}>{l}</li>)}</ol>
);

// =================== PIEZA ===================
const ICONS: Record<string, string> = { extrude: 'extrude', revolve: 'revolve', fillet: 'fillet', chamfer: 'chamfer', hole: 'hole', pattern: 'prect', mirror: 'mirror', shell: 'shell', workplane: 'workplane', loft: 'loft', sweep: 'sweep', sm_face: 'smface', sm_flange: 'smflange',
  rib: 'rib', coil: 'coil', split: 'split', draft: 'draft', thicken: 'thicken', thread: 'thread', workaxis: 'axis', workpoint: 'point',
  surf_extrude: 'surfext', surf_revolve: 'surfrev', surf_loft: 'surfloft', surf_patch: 'patch', stitch: 'stitch', sm_loft: 'smloft', sketch3d: 'sketch3d',
  combine: 'combine', movebody: 'move', derive: 'derive', pathpattern: 'pathpattern', sm_contour: 'smcontour', sm_punch: 'punch', sm_roll: 'smroll', sm_bend: 'smbend', sm_fold: 'smfold', sm_seam: 'smseam', sm_rip: 'smrip', sm_unfold: 'smunfold', sm_refold: 'smrefold', sm_mark: 'smmark', skpattern: 'skpattern', slot: 'slot', direct: 'direct', delface: 'delface', finish: 'finishf', decal: 'decal', unwrap: 'unwrap', ruled: 'ruled', surftrim: 'surftrim', surfextend: 'surfextend', sculpt: 'sculpt', replaceface: 'replaceface', repair: 'repair', ffbox: 'ffbox', ffface: 'ffface', simplify: 'simplify', meshref: 'meshfit', meshface: 'patch', pointcloud: 'cloud', mold: 'mold', };

/** Selector de plano (origen o de trabajo) con selección en pantalla. */
function PlanePick({ value, onChange, exclude }: { value: PlaneRef; onChange: (p: PlaneRef) => void; exclude?: string }) {
  const s = useStore();
  const v = value.kind === 'std' ? value.name : value.kind === 'work' ? 'w:' + value.id : 'c';
  return (
    <div className="pp-row">
      <select value={v} onChange={(e) => { const x = e.target.value; if (x === 'c') return; onChange(x.startsWith('w:') ? { kind: 'work', id: x.slice(2) } : { kind: 'std', name: x as StdPlane, offset: '0' }); }}>
        {(['XY', 'XZ', 'YZ'] as StdPlane[]).map((p) => <option key={p} value={p}>Plano {p}</option>)}
        {s.doc.features.filter((x) => x.type === 'workplane' && x.id !== exclude).map((x) => <option key={x.id} value={'w:' + x.id}>{x.name}</option>)}
        {(value.kind === 'custom' || value.kind === 'aux') && <option value="c">{planeLabel(value, s.doc)}</option>}
      </select>
      <button className={`btn icon ${s.tool === 'pickWorkBase' ? 'on' : ''}`} title="Elegir plano o cara en pantalla" onClick={() => s.setTool(s.tool === 'pickWorkBase' ? null : 'pickWorkBase')}>⌖</button>
    </div>
  );
}

function FeatureDialog() {
  const s = useStore();
  const d = s.dialog && 'draft' in s.dialog ? s.dialog : null;
  if (!d) return null;
  const f = d.draft as Feature;
  const up = (p: Record<string, unknown>) => s.updateDraft(p);
  const sketches = s.doc.features.filter((x): x is SketchF => x.type === 'sketch');
  const closedSks = sketches.filter((x) => x.entities.some((e) => e.type !== 'point' && !e.construction));
  const pst = s.preview?.status[f.id];
  const opSeg = (op: BoolOp) => <Seg value={op} onChange={(v) => up({ op: v })} options={[['join', OP_NAMES.join], ['cut', OP_NAMES.cut], ['intersect', 'Intersec.'], ['new', 'Nuevo']]} />;
  const sk3 = s.doc.features.filter((x) => x.type === 'sketch3d');
  const surfs = s.doc.features.filter((x) => (SURFACE_FEATURES as readonly string[]).includes(x.type) || x.type === 'stitch');
  const skSel = (val: string, key: string, list: { id: string; name: string }[] = closedSks) => (
    <select value={val} onChange={(e) => up({ [key]: e.target.value })}>
      {!list.length && <option value="">— sin bocetos válidos —</option>}
      {!list.some((k) => k.id === val) && list.length > 0 && <option value="">— elige —</option>}
      {list.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
    </select>
  );
  const bodyFeats = s.doc.features.filter((x) => BODY_FEATURES.includes(x.type) && x.id !== f.id);
  const featPick = (ids: string[], allowBody = false) => (
    <div className="chips">
      {allowBody && <button className={`chip ${!ids.length ? 'on' : ''}`} onClick={() => up({ features: [] })}>Sólido completo</button>}
      {bodyFeats.map((x) => {
        const on = ids.includes(x.id);
        return <button key={x.id} className={`chip ${on ? 'on' : ''}`} onClick={() => up({ features: on ? ids.filter((i) => i !== x.id) : [...ids, x.id] })}>{x.name}</button>;
      })}
      {!bodyFeats.length && <span className="phelp">No hay operaciones de sólido.</span>}
    </div>
  );
  const axisSel = (val: string, key: string, allowNone = false) => (
    <Seg value={val as any} onChange={(v) => up({ [key]: v })} options={[...(allowNone ? [['', '—'] as ['', string]] : []), ['X', 'X'], ['Y', 'Y'], ['Z', 'Z']] as any} />
  );
  return (
    <div className="fdlg">
      <Head icon={ICONS[f.type] ?? 'part'} name={f.name} onName={(v) => up({ name: v })} />
      {f.type === 'extrude' && f.op === 'cut' && s.doc.sheet && !(s.dialog && 'editId' in s.dialog && s.dialog.editId) && <p className="phelp" style={{ margin: '2px 0 6px' }}>¿Sin boceto? Haz clic en una cara plana de la chapa: se abre un boceto en ella; dibuja el perfil y al terminar vuelves aquí.</p>}
      {f.type === 'extrude' && (<>
        <Row label="Perfil">{skSel(f.profile, 'profile')}</Row>
        <Row label="Extensión"><Seg value={f.extent ?? 'distance'} onChange={(v) => up({ extent: v })} options={[['distance', 'Distancia'], ['through', 'A través de todo']]} /></Row>
        {(f.extent ?? 'distance') === 'distance' && <Row label="Distancia"><Expr value={f.distance} live autoFocus onCommit={(v) => up({ distance: v })} /></Row>}
        <Row label="Dirección"><Seg value={f.dir} onChange={(v) => up({ dir: v })} options={[['normal', 'Normal'], ['reverse', 'Inversa'], ['symmetric', 'Simétrica'], ['two', 'Dos dir.']]} /></Row>
        {f.dir === 'two' && (f.extent ?? 'distance') === 'distance' && <Row label="Distancia 2"><Expr value={f.distance2 ?? '10 mm'} live onCommit={(v) => up({ distance2: v })} /></Row>}
        <Row label="Inclinación"><Expr value={f.taper ?? '0 deg'} unit="deg" live onCommit={(v) => up({ taper: v })} /></Row>
        <Row label="Operación">{opSeg(f.op)}</Row>
      </>)}
      {f.type === 'rib' && (() => {
        const ribSks = sketches.filter((x) => x.entities.some((e) => e.type === 'line' && !e.construction));
        return (<>
          <Row label="Perfil">{skSel(f.profile, 'profile', ribSks)}</Row>
          <Row label="Espesor"><Expr value={f.thickness} live autoFocus onCommit={(v) => up({ thickness: v })} /></Row>
          <Row label="Profundidad"><Expr value={f.depth} live onCommit={(v) => up({ depth: v })} /></Row>
          <Row label="Lado"><Seg value={f.flip ? 'b' : 'a'} onChange={(v) => up({ flip: v === 'b' })} options={[['a', 'Izquierda'], ['b', 'Derecha']]} /></Row>
          <div className="pick-info">Líneas abiertas del boceto: el nervio crece desde ellas hacia el lado elegido, con el espesor centrado en el plano del boceto.</div>
          <Row label="Operación">{opSeg(f.op)}</Row>
        </>);
      })()}
      {f.type === 'coil' && (() => {
        const sk = s.doc.features.find((x) => x.id === f.profile) as SketchF | undefined;
        const lines = sk?.entities.filter((e) => e.type === 'line') ?? [];
        return (<>
          <Row label="Perfil">{skSel(f.profile, 'profile')}</Row>
          <Row label="Eje"><select value={f.axis} onChange={(e) => up({ axis: e.target.value })}>
            <option value="sx">Eje X del boceto</option><option value="sy">Eje Y del boceto</option>
            {lines.map((l, i) => <option key={l.id} value={l.id}>Línea {i + 1}{l.type === 'line' && l.center ? ' (eje)' : l.construction ? ' (constr.)' : ''}</option>)}
          </select></Row>
          <Row label="Paso"><Expr value={f.pitch} live autoFocus onCommit={(v) => up({ pitch: v })} /></Row>
          <Row label="Vueltas"><Expr value={f.turns} unit="ul" live onCommit={(v) => up({ turns: v })} /></Row>
          <Row label="Sentido"><Seg value={f.left ? 'l' : 'r'} onChange={(v) => up({ left: v === 'l' })} options={[['r', 'Derecha'], ['l', 'Izquierda']]} /></Row>
          <Row label="Operación">{opSeg(f.op)}</Row>
        </>);
      })()}
      {f.type === 'split' && (<>
        <Row label="Plano"><PlanePick value={f.plane} onChange={(p) => up({ plane: p })} /></Row>
        <Row label="Conservar"><Seg value={f.keep} onChange={(v) => up({ keep: v })} options={[['pos', 'Lado de la normal'], ['neg', 'Lado opuesto']]} /></Row>
      </>)}
      {f.type === 'draft' && (<>
        <Row label="Ángulo"><Expr value={f.angle} unit="deg" live autoFocus onCommit={(v) => up({ angle: v })} /></Row>
        <Row label="Plano neutro"><PlanePick value={f.plane} onChange={(p) => up({ plane: p })} /></Row>
        <div className="pick-info"><b>{f.faces.length}</b> cara(s) a inclinar (planas, cilíndricas o cónicas){f.faces.length > 0 && <button className="link" onClick={() => up({ faces: [] })}>Borrar</button>}. Dirección de desmoldeo: normal del plano neutro.</div>
      </>)}
      {f.type === 'thicken' && (<>
        <Row label="Distancia"><Expr value={f.distance} live autoFocus onCommit={(v) => up({ distance: v })} /></Row>
        <Row label="Origen"><select value={f.surface ?? ''} onChange={(e) => up({ surface: e.target.value || undefined })}><option value="">Caras del sólido</option>{surfs.map((x) => <option key={x.id} value={x.id}>Superficie: {x.name}</option>)}</select></Row>
        {!f.surface && <div className="pick-info"><b>{f.faces.length}</b> cara(s){f.faces.length > 0 && <button className="link" onClick={() => up({ faces: [] })}>Borrar</button>}. Distancia negativa: hacia dentro.</div>}
        <Row label="Operación">{opSeg(f.op)}</Row>
      </>)}
      {f.type === 'thread' && (() => {
        const st: ThreadStd = f.std ?? threadByName(f.designation)?.std ?? 'M';
        const T = threadByName(f.designation);
        return (<>
          <Row label="Norma"><select value={st} onChange={(e) => { const ns = e.target.value as ThreadStd; up({ std: ns, designation: threadsOf(ns)[Math.min(6, threadsOf(ns).length - 1)].name }); }}>
            {THREAD_STDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Row>
          <Row label="Designación"><select value={T?.name ?? f.designation} onChange={(e) => up({ designation: e.target.value })}>
            {threadsOf(st).map((t) => <option key={t.name} value={t.name}>{t.name} · Ø{+t.d.toFixed(3)} · paso {+t.p.toFixed(3)}</option>)}
          </select></Row>
          <Row label="Clase"><select value={f.cls ?? ''} onChange={(e) => up({ cls: e.target.value || undefined })}><option value="">Automática (6H interior / 6g exterior)</option>{['4H', '5H', '6H', '7H', '4h', '6e', '6f', '6g', '6h', '8g', '1A', '2A', '3A', '1B', '2B', '3B'].map((c) => <option key={c}>{c}</option>)}</select></Row>
          <label className="check"><input type="checkbox" checked={f.full} onChange={(e) => up({ full: e.target.checked })} />Longitud completa</label>
          {!f.full && <Row label="Longitud"><Expr value={f.length} live onCommit={(v) => up({ length: v })} /></Row>}
          <Row label="Desfase"><Expr value={f.offset ?? '0 mm'} live onCommit={(v) => up({ offset: v })} /></Row>
          <label className="check"><input type="checkbox" checked={!!f.left} onChange={(e) => up({ left: e.target.checked })} />Rosca a izquierdas (LH)</label>
          <div className="pick-info"><b>{f.faces.length}</b> cara(s) cilíndrica(s) (exterior o interior). Rosca cosmética: se ve con su textura sobre la cara y se acota en el plano.</div>
        </>);
      })()}
      {f.type === 'combine' && (<>
        <Row label="Operación"><Seg value={f.op} onChange={(v) => up({ op: v })} options={[['join', 'Unir'], ['cut', 'Cortar'], ['intersect', 'Intersección']]} /></Row>
        <div className="pick-info">{f.faces.length === 0 ? 'Clic en una cara del cuerpo base' : f.faces.length === 1 ? 'Base elegida · clic en caras de los cuerpos herramienta' : <><b>{f.faces.length - 1}</b> cuerpo(s) herramienta</>}{f.faces.length > 0 && <button className="link" onClick={() => up({ faces: [] })}>Borrar</button>}</div>
        <label className="check"><input type="checkbox" checked={f.keep} onChange={(e) => up({ keep: e.target.checked })} />Conservar herramientas</label>
        <p className="phelp">Los cuerpos se crean con la operación «Nuevo sólido» en extrusión, revolución, etc.</p>
      </>)}
      {f.type === 'movebody' && (<>
        <div className="pick-info">{f.faces.length ? <><b>{f.faces.length}</b> cuerpo(s) elegido(s)</> : 'Todos los cuerpos (o clic en una cara para elegir)'}{f.faces.length > 0 && <button className="link" onClick={() => up({ faces: [] })}>Borrar</button>}</div>
        <div className="prow3"><span className="plabel">Desplazar</span><Expr value={f.dx} live onCommit={(v) => up({ dx: v })} /><Expr value={f.dy} live onCommit={(v) => up({ dy: v })} /><Expr value={f.dz} live onCommit={(v) => up({ dz: v })} /></div>
        <Row label="Girar eje"><Seg value={f.axis} onChange={(v) => up({ axis: v })} options={[['X', 'X'], ['Y', 'Y'], ['Z', 'Z']]} /></Row>
        <Row label="Ángulo"><Expr value={f.angle} unit="deg" live onCommit={(v) => up({ angle: v })} /></Row>
        <label className="check"><input type="checkbox" checked={f.copy} onChange={(e) => up({ copy: e.target.checked })} />Copiar (conservar el original)</label>
      </>)}
      {f.type === 'derive' && (() => {
        const parts = s.docs.filter((x) => x.kind === 'part' && x.id !== s.active);
        return (<>
          <Row label="Pieza origen"><select value={f.source} onChange={(e) => { const sd = s.docData(e.target.value) as PartDoc | null; up({ source: e.target.value, sourceName: s.docs.find((x) => x.id === e.target.value)?.fileName ?? '', doc: sd ? structuredClone(sd) : null }); }}>
            <option value="">—</option>{parts.map((x) => <option key={x.id} value={x.id}>{x.fileName}</option>)}
          </select></Row>
          {!parts.length && <Err text="Abre antes la pieza de origen en otra pestaña" />}
          <Row label="Escala"><Expr value={f.scale} unit="ul" live onCommit={(v) => up({ scale: v })} /></Row>
          <Row label="Simetría"><Seg value={f.mirror} onChange={(v) => up({ mirror: v })} options={[['', 'No'], ['YZ', 'YZ'], ['XZ', 'XZ'], ['XY', 'XY']]} /></Row>
          <Row label="Operación">{opSeg(f.op)}</Row>
          <p className="phelp">Copia la geometría de la pieza origen en este momento. Para actualizarla, edita la operación y vuelve a elegir la pieza.</p>
        </>);
      })()}
      {f.type === 'pathpattern' && (<>
        <div className="plabel">Operaciones a repetir</div>{featPick(f.features)}
        <Row label="Trayectoria">{skSel(f.path, 'path', [...sketches.filter((x) => x.entities.some((e) => e.type === 'line' || e.type === 'arc' || e.type === 'spline')), ...sk3])}</Row>
        <Row label="Cantidad"><Expr value={f.count} unit="ul" live onCommit={(v) => up({ count: v })} /></Row>
        <label className="check"><input type="checkbox" checked={f.align} onChange={(e) => up({ align: e.target.checked })} />Orientar según la trayectoria</label>
      </>)}
      {f.type === 'sm_contour' && (<>
        <Row label="Perfil">{skSel(f.profile, 'profile', sketches.filter((x) => x.entities.some((e) => e.type === 'line' && !e.construction)))}</Row>
        <Row label="Anchura"><Expr value={f.width} live autoFocus onCommit={(v) => up({ width: v })} /></Row>
        <Row label="Dirección"><Seg value={f.dir} onChange={(v) => up({ dir: v })} options={[['normal', 'Normal'], ['reverse', 'Inversa'], ['symmetric', 'Simétrica']]} /></Row>
        <Row label="Material"><Seg value={f.side} onChange={(v) => up({ side: v })} options={[['in', 'Izquierda'], ['out', 'Derecha']]} /></Row>
        <p className="phelp">Cadena abierta de líneas: los pliegues se redondean con el radio y el espesor del estilo de chapa.</p>
      </>)}
      {f.type === 'sm_punch' && (<>
        <Row label="Centros">{skSel(f.sketch, 'sketch', sketches.filter((x) => x.entities.some((e) => e.type === 'point')))}</Row>
        <p className="phelp" style={{ margin: '2px 0 6px' }}>¿Sin boceto? Haz clic en una cara plana de la chapa: se abre un boceto en ella; marca los puntos y al terminar vuelves aquí.</p>
        <Row label="Forma"><Seg value={f.shape} onChange={(v) => up({ shape: v })} options={[['round', 'Redondo'], ['square', 'Cuadrado'], ['rect', 'Rectángulo'], ['slot', 'Coliso']]} /></Row>
        {f.shape === 'round' && <Row label="Diámetro"><Expr value={f.d} live onCommit={(v) => up({ d: v })} /></Row>}
        {f.shape !== 'round' && <Row label={f.shape === 'slot' ? 'Longitud' : 'Ancho'}><Expr value={f.w} live onCommit={(v) => up({ w: v })} /></Row>}
        {(f.shape === 'rect' || f.shape === 'slot') && <Row label={f.shape === 'slot' ? 'Anchura' : 'Alto'}><Expr value={f.h} live onCommit={(v) => up({ h: v })} /></Row>}
        {f.shape !== 'round' && <Row label="Giro"><Expr value={f.rot} unit="deg" live onCommit={(v) => up({ rot: v })} /></Row>}
      </>)}
      {(f.type === 'workaxis' || f.type === 'workpoint') && (<>
        <div className="prow3"><span className="plabel">Origen</span>{[0, 1, 2].map((i) => <Expr key={i} value={f.origin[i]} onCommit={(v) => up({ origin: f.origin.map((x, k) => (k === i ? v : x)) })} />)}</div>
        {f.type === 'workaxis' && <div className="prow3"><span className="plabel">Dirección</span>{[0, 1, 2].map((i) => <Expr key={i} value={f.dir[i]} unit="ul" onCommit={(v) => up({ dir: f.dir.map((x, k) => (k === i ? v : x)) })} />)}</div>}
        {f.type === 'workaxis' && <Seg value={'' as any} onChange={(v: string) => up({ dir: v === 'X' ? ['1', '0', '0'] : v === 'Y' ? ['0', '1', '0'] : ['0', '0', '1'] })} options={[['X', 'Eje X'], ['Y', 'Eje Y'], ['Z', 'Eje Z']] as any} />}
      </>)}
      {f.type === 'revolve' && (() => {
        const sk = s.doc.features.find((x) => x.id === f.profile) as SketchF | undefined;
        const lines = sk?.entities.filter((e) => e.type === 'line') ?? [];
        return (<>
          <Row label="Perfil">{skSel(f.profile, 'profile')}</Row>
          <Row label="Eje">
            <select value={f.axis} onChange={(e) => up({ axis: e.target.value })}>
              <option value="sx">Eje X del boceto</option><option value="sy">Eje Y del boceto</option>
              {lines.map((l, i) => <option key={l.id} value={l.id}>Línea {i + 1}{l.type === 'line' && l.construction ? ' (constr.)' : ''}</option>)}
            </select>
          </Row>
          <Row label="Ángulo"><Expr value={f.angle} unit="deg" live onCommit={(v) => up({ angle: v })} /></Row>
          <Row label="Operación">{opSeg(f.op)}</Row>
        </>);
      })()}
      {(f.type === 'fillet' || f.type === 'chamfer') && (<>
        {f.type === 'fillet' ? <Row label="Radio"><Expr value={f.radius} live autoFocus onCommit={(v) => up({ radius: v })} /></Row>
          : <Row label="Distancia"><Expr value={f.distance} live autoFocus onCommit={(v) => up({ distance: v })} /></Row>}
        <Row label="Aristas">
          <select value={f.edges.mode} onChange={(e) => up({ edges: { ...f.edges, mode: e.target.value as EdgeMode } })}>
            <option value="picked">Aristas y caras seleccionadas</option><option value="all">Todas las aristas de la pieza</option><option value="circle">Aristas circulares</option>
            <option value="Z">Paralelas a Z</option><option value="X">Paralelas a X</option><option value="Y">Paralelas a Y</option>
          </select>
        </Row>
        {f.type === 'fillet' && <label className="check" title="Empalma las aristas comunes entre un conjunto de caras A y otro B"><input type="checkbox" checked={!!f.f2f} onChange={(e) => up({ f2f: e.target.checked || undefined, edges: { mode: 'picked', points: [] }, faces: [], faces2: [] })} />Cara a cara (conjuntos A y B)</label>}
        {f.type === 'fillet' && f.f2f && (<>
          <Row label="Clic en cara"><Seg value={(f as { pickB?: boolean }).pickB ? 'b' : 'a'} onChange={(v) => up({ pickB: v === 'b' } as never)} options={[['a', `Conjunto A (${(f.faces ?? []).length})`], ['b', `Conjunto B (${(f.faces2 ?? []).length})`]]} /></Row>
          <div className="pick-info">Se empalman las aristas comunes a una cara de A y una de B.{((f.faces ?? []).length > 0 || (f.faces2 ?? []).length > 0) && <button className="link" onClick={() => up({ faces: [], faces2: [] })}>Borrar</button>}</div>
        </>)}
        {f.edges.mode === 'picked' && !(f.type === 'fillet' && f.f2f) && <div className="pick-info"><b>{f.edges.points.length}</b> arista(s) y <b>{(f.faces ?? []).length}</b> cara(s) seleccionadas: clic en una arista la añade; clic en una cara plana añade todas sus aristas{(f.edges.points.length > 0 || (f.faces ?? []).length > 0) && <button className="link" onClick={() => up({ edges: { mode: 'picked', points: [] }, faces: [] })}>Borrar</button>}</div>}
        {f.type === 'fillet' && <label className="check"><input type="checkbox" checked={!!f.radius2} onChange={(e) => up({ radius2: e.target.checked ? f.radius : undefined })} />Radio variable (del inicio al final de cada arista)</label>}
        {f.type === 'fillet' && f.radius2 && <Row label="Radio final"><Expr value={f.radius2} live onCommit={(v) => up({ radius2: v })} /></Row>}
      </>)}
      {f.type === 'hole' && (() => {
        const sks = sketches.filter((x) => x.entities.some((e) => e.type === 'point' || e.type === 'circle'));
        const sk = sketches.find((x) => x.id === f.sketch);
        const n = sk?.entities.filter((e) => e.type === 'point' || e.type === 'circle').length ?? 0;
        const K = f.kind ?? 'simple';
        const isTap = K === 'tap' || K === 'ptap', isSlot = K === 'slot' || K === 'cbslot' || K === 'csslot';
        const needsFast = K === 'cbore' || K === 'csink' || K === 'cbslot' || K === 'csslot' || (K === 'adv' && (f.advNear ?? 'cbore') !== 'none');
        const fastKind = K === 'cbore' || K === 'cbslot' || (K === 'adv' && (f.advNear ?? 'cbore') === 'cbore') ? 'cbore' : 'csink';
        const std: ThreadStd = f.std ?? (K === 'ptap' ? 'NPT' : 'M');
        const mm = (x: number) => `${+x.toFixed(3)} mm`;
        /** Rellena las medidas según tipo, norma, tamaño, tornillo y ajuste (se pueden retocar después) */
        const wiz = (p: Partial<typeof f>) => {
          const g = { ...f, ...p } as typeof f, k = g.kind ?? 'simple', out: Partial<typeof f> = { ...p };
          if (k === 'legacy') { up(out); return; }
          if (k === 'tap' || k === 'ptap') {
            const st = g.std && (k !== 'ptap' || ['NPT', 'R'].includes(g.std)) && (k !== 'tap' || !['NPT', 'R'].includes(g.std)) ? g.std : k === 'ptap' ? 'NPT' : 'M';
            const list = threadsOf(st), T = list.find((t) => t.name === g.size) ?? list.find((t) => t.d >= 8) ?? list[0];
            const td = k === 'ptap' ? 0.75 * T.d : 1.5 * T.d;
            Object.assign(out, { std: st, size: T.name, thread: T.name, dia: mm(k === 'ptap' ? T.tap + td / 16 : T.tap), tapDepth: mm(td), depth: mm(td + 3 * T.p), cosmetic: g.cosmetic ?? true });
          } else {
            const d = parseFloat(g.size ?? '') || 10;
            const fit = g.fit ?? 'normal';
            Object.assign(out, { size: String(d), fit, dia: mm(clearance(d, fit)) });
            const fs = g.fastener && FASTENERS[g.fastener].kind === (k === 'cbore' || k === 'cbslot' || (k === 'adv' && (g.advNear ?? 'cbore') === 'cbore') ? 'cbore' : 'csink') ? g.fastener : (k === 'cbore' || k === 'cbslot' || (k === 'adv' && (g.advNear ?? 'cbore') === 'cbore') ? 'iso4762' : 'iso10642');
            if (k === 'cbore' || k === 'cbslot' || (k === 'adv' && (g.advNear ?? 'cbore') === 'cbore')) { const [cd, cdp] = cboreFor(fs, d); Object.assign(out, { fastener: fs, cbDia: mm(cd), cbDepth: mm(cdp) }); }
            if (k === 'csink' || k === 'csslot' || (k === 'adv' && g.advNear === 'csink')) Object.assign(out, { fastener: fs, csDia: mm(csinkFor(fs, d)), csAngle: '90 deg' });
          }
          up(out);
        };
        const T = isTap ? threadByName(f.thread) : undefined;
        const onFace = !!f.face || s.tool === 'holeFace';
        return (<>
          <Row label="Colocación"><Seg value={onFace ? 'face' : 'sketch'} onChange={(v) => { if (v === 'face') { up({ face: f.face ?? undefined }); s.set({ tool: 'holeFace' }); } else { up({ face: undefined, sketch: f.sketch || sks[sks.length - 1]?.id || '' }); s.set({ tool: null }); } }} options={[['face', 'En cara'], ['sketch', 'Puntos de boceto']]} /></Row>
          {onFace ? (<>
            <div className="fem-row"><button className={`btn sm ${s.tool === 'holeFace' ? 'primary' : ''}`} onClick={() => s.set({ tool: s.tool === 'holeFace' ? null : 'holeFace' })}>{s.tool === 'holeFace' ? 'Clic en la cara, cerca del centro…' : f.face ? 'Cambiar cara / punto' : 'Elegir cara'}</button></div>
            {f.face && (f.face.e1 ? (<>
              <Row label="A arista 1"><Expr value={f.face.d1 ?? '10 mm'} live onCommit={(v) => up({ face: { ...f.face!, d1: v } })} /><button className={`btn sm ${s.tool === 'holeEdge1' ? 'primary' : ''}`} title="Elegir otra arista de referencia" onClick={() => s.set({ tool: s.tool === 'holeEdge1' ? null : 'holeEdge1' })}>⟲</button></Row>
              <Row label="A arista 2"><Expr value={f.face.d2 ?? '10 mm'} live onCommit={(v) => up({ face: { ...f.face!, d2: v } })} /><button className={`btn sm ${s.tool === 'holeEdge2' ? 'primary' : ''}`} title="Elegir otra arista de referencia" onClick={() => s.set({ tool: s.tool === 'holeEdge2' ? null : 'holeEdge2' })}>⟲</button></Row>
              <div className="pick-info">Centro del taladro acotado a dos aristas de la cara (⟲ para elegir otras).</div></>)
              : <div className="pick-info">Centro en el punto elegido de la cara.</div>)}
          </>) : (<>
          <Row label="Centros">{skSel(f.sketch, 'sketch', sks)}</Row>
          <div className="pick-info">{n} centro(s): puntos y centros de círculo del boceto. El taladro va hacia el lado con material.</div></>)}
          <label className="check"><input type="checkbox" checked={!!f.flip} onChange={(e) => up({ flip: e.target.checked })} />Invertir dirección</label>
          <div className="plabel">Tipo de taladro</div>
          <div className="hole-types">
            {HOLE_TYPES.map(([k, l, t]) => <button key={k} className={K === k ? 'on' : ''} title={t} onClick={() => wiz({ kind: k })}><Icon name="hole" size={18} />{l}</button>)}
          </div>
          {isTap && <Row label="Norma"><select value={std} onChange={(e) => wiz({ std: e.target.value as ThreadStd, size: undefined })}>
            {THREAD_STDS.filter(([k]) => (K === 'ptap' ? ['NPT', 'R'].includes(k) : !['NPT', 'R'].includes(k))).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></Row>}
          {isTap && <Row label="Tamaño"><select value={f.size ?? ''} onChange={(e) => wiz({ size: e.target.value })}>{threadsOf(std).map((t) => <option key={t.name} value={t.name}>{t.name} · broca Ø{t.tap}</option>)}</select></Row>}
          {!isTap && K !== 'legacy' && <>
            {needsFast && <Row label="Tornillo"><select value={f.fastener ?? (fastKind === 'cbore' ? 'iso4762' : 'iso10642')} onChange={(e) => wiz({ fastener: e.target.value as Fastener })}>
              {Object.entries(FASTENERS).filter(([, v]) => v.kind === fastKind).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select></Row>}
            <Row label="Tamaño"><select value={f.size ?? ''} onChange={(e) => wiz({ size: e.target.value })}><option value="">—</option>{SCREW_SIZES.map((d) => <option key={d} value={String(d)}>M{d}</option>)}</select></Row>
            <Row label="Ajuste"><Seg value={f.fit ?? 'normal'} onChange={(v) => wiz({ fit: v as Fit })} options={(['close', 'normal', 'loose'] as Fit[]).map((x) => [x, FIT_NAMES[x]])} /></Row>
          </>}
          {K === 'legacy' && <Row label="Forma"><Seg value={f.legacyKind ?? 'simple'} onChange={(v) => up({ legacyKind: v })} options={[['simple', 'Simple'], ['cbore', 'Escariado'], ['csink', 'Avellanado'], ['cdrill', 'Abocardado']]} /></Row>}
          {K === 'adv' && <Row label="Lado cercano"><Seg value={f.advNear ?? 'cbore'} onChange={(v) => wiz({ advNear: v })} options={[['none', 'Ninguno'], ['cbore', 'Escariado'], ['csink', 'Avellanado']]} /></Row>}
          <div className="plabel">Medidas {K !== 'legacy' && <span className="muted">(del asistente; se pueden retocar)</span>}</div>
          <Row label={isTap ? 'Ø broca' : isSlot ? 'Anchura' : 'Diámetro'}><Expr value={f.dia} live onCommit={(v) => up({ dia: v })} /></Row>
          {(K === 'cbore' || K === 'cbslot' || (K === 'legacy' && (f.legacyKind === 'cbore' || f.legacyKind === 'cdrill')) || (K === 'adv' && (f.advNear ?? 'cbore') === 'cbore')) && (<>
            <Row label={f.legacyKind === 'cdrill' && K === 'legacy' ? 'Ø abocardado' : 'Ø escariado'}><Expr value={f.cbDia} live onCommit={(v) => up({ cbDia: v })} /></Row>
            <Row label="Prof. escariado"><Expr value={f.cbDepth} live onCommit={(v) => up({ cbDepth: v })} /></Row></>)}
          {(K === 'csink' || K === 'csslot' || (K === 'legacy' && f.legacyKind === 'csink') || (K === 'adv' && f.advNear === 'csink')) && (<>
            <Row label="Ø avellanado"><Expr value={f.csDia} live onCommit={(v) => up({ csDia: v })} /></Row>
            <Row label="Ángulo"><Expr value={f.csAngle} unit="deg" live onCommit={(v) => up({ csAngle: v })} /></Row></>)}
          {isSlot && (<><Row label="Longitud ranura"><Expr value={f.slotLen ?? '20 mm'} live onCommit={(v) => up({ slotLen: v })} /></Row>
            <Row label="Giro"><Expr value={f.slotAng ?? '0 deg'} unit="deg" live onCommit={(v) => up({ slotAng: v })} /></Row></>)}
          {isTap && (<>
            <Row label="Prof. de rosca"><Expr value={f.tapDepth ?? '15 mm'} live onCommit={(v) => up({ tapDepth: v })} /></Row>
            <label className="check"><input type="checkbox" checked={f.cosmetic ?? true} onChange={(e) => up({ cosmetic: e.target.checked })} />Rosca cosmética (se ve en el modelo y se acota en el plano){T ? ` · ${T.name}, paso ${+T.p.toFixed(3)} mm${T.taper ? ', cónica 1:16' : ''}` : ''}</label></>)}
          {(K === 'simple' || isTap) && <label className="check"><input type="checkbox" checked={!!f.nearCs} onChange={(e) => up({ nearCs: e.target.checked, nearCsDia: f.nearCsDia ?? `${Math.round((parseFloat(f.dia) || 10) * 1.3 * 10) / 10} mm`, nearCsAngle: f.nearCsAngle ?? '90 deg' })} />Avellanado del lado cercano</label>}
          {f.nearCs && (K === 'simple' || isTap) && (<><Row label="Ø avellanado"><Expr value={f.nearCsDia ?? '12 mm'} live onCommit={(v) => up({ nearCsDia: v })} /></Row><Row label="Ángulo"><Expr value={f.nearCsAngle ?? '90 deg'} unit="deg" live onCommit={(v) => up({ nearCsAngle: v })} /></Row></>)}
          <Row label="Terminación"><Seg value={f.through ? 'through' : 'depth'} onChange={(v) => up({ through: v === 'through' })} options={[['through', 'Por todo'], ['depth', 'Hasta profundidad']]} /></Row>
          {!f.through && <Row label="Profundidad"><Expr value={f.depth} live onCommit={(v) => up({ depth: v })} /></Row>}
          {!f.through && !isSlot && <Row label="Ángulo de punta"><Expr value={f.tipAngle ?? '118 deg'} unit="deg" live onCommit={(v) => up({ tipAngle: v })} /></Row>}
          {K === 'adv' && !f.through && (<><Row label="2.º Ø (escalón)"><Expr value={f.step2Dia ?? ''} live onCommit={(v) => up({ step2Dia: v || undefined })} /></Row>
            <Row label="2.ª profundidad"><Expr value={f.step2Depth ?? '10 mm'} live onCommit={(v) => up({ step2Depth: v })} /></Row></>)}
        </>);
      })()}
      {f.type === 'pattern' && (<>
        <Row label="Tipo"><Seg value={f.ptype} onChange={(v) => up({ ptype: v })} options={[['rect', 'Rectangular'], ['circ', 'Circular']]} /></Row>
        <div className="plabel">Operaciones a repetir</div>{featPick(f.features)}
        {f.ptype === 'rect' ? (<>
          <Row label="Dirección 1">{axisSel(f.dir1, 'dir1')}</Row>
          <Row label="Cantidad"><Expr value={f.n1} unit="ul" live onCommit={(v) => up({ n1: v })} /></Row>
          <Row label="Separación"><Expr value={f.d1} live onCommit={(v) => up({ d1: v })} /></Row>
          <Row label="Dirección 2">{axisSel(f.dir2, 'dir2', true)}</Row>
          {f.dir2 && (<><Row label="Cantidad"><Expr value={f.n2} unit="ul" live onCommit={(v) => up({ n2: v })} /></Row><Row label="Separación"><Expr value={f.d2} live onCommit={(v) => up({ d2: v })} /></Row></>)}
        </>) : (<>
          <Row label="Eje"><select value={f.axis} onChange={(e) => up({ axis: e.target.value })}>
            <option value="X">Eje X</option><option value="Y">Eje Y</option><option value="Z">Eje Z</option>
            {s.doc.features.filter((x) => x.type === 'workaxis').map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select></Row>
          <Row label="Cantidad"><Expr value={f.count} unit="ul" live onCommit={(v) => up({ count: v })} /></Row>
          <Row label="Ángulo total"><Expr value={f.angle} unit="deg" live onCommit={(v) => up({ angle: v })} /></Row>
        </>)}
      </>)}
      {f.type === 'mirror' && (<>
        <div className="plabel">Qué reflejar</div>{featPick(f.features, true)}
        <Row label="Plano"><Seg value={f.plane} onChange={(v) => up({ plane: v })} options={[['YZ', 'YZ'], ['XZ', 'XZ'], ['XY', 'XY']]} /></Row>
      </>)}
      {f.type === 'shell' && (<>
        <Row label="Espesor"><Expr value={f.thickness} live autoFocus onCommit={(v) => up({ thickness: v })} /></Row>
        <Row label="Clic en cara"><Seg value={(f as { pickT?: boolean }).pickT ? 't' : 'r'} onChange={(v) => up({ pickT: v === 't' } as never)} options={[['r', 'Eliminar'], ['t', 'Espesor distinto']]} /></Row>
        <div className="pick-info"><b>{f.faces.length}</b> cara(s) a eliminar{f.faces.length > 0 && <button className="link" onClick={() => up({ faces: [] })}>Borrar</button>}</div>
        {(f.faceT ?? []).map((x, i) => (
          <Row key={i} label={`Cara ${i + 1}`}><Expr value={x.t} live onCommit={(v) => up({ faceT: (f.faceT ?? []).map((y, k) => (k === i ? { ...y, t: v } : y)) })} /><button className="link" title="Quitar" onClick={() => up({ faceT: (f.faceT ?? []).filter((_, k) => k !== i) })}>✕</button></Row>
        ))}
        {(f as { pickT?: boolean }).pickT && <div className="pick-info">Clic en una cara para darle otro espesor (se añade con el doble del espesor general; cámbialo en la lista).</div>}
      </>)}
      {f.type === 'workplane' && (<>
        <Row label="Plano base"><PlanePick value={f.base} onChange={(p) => up({ base: p })} exclude={f.id} /></Row>
        <Row label="Desfase"><Expr value={f.offset} live autoFocus onCommit={(v) => up({ offset: v })} /></Row>
        <Row label="Giro (eje X)"><Expr value={f.angle} unit="deg" live onCommit={(v) => up({ angle: v })} /></Row>
      </>)}
      {f.type === 'loft' && (<>
        <div className="plabel">Secciones (en orden)</div>
        <div className="chips">
          {closedSks.map((k) => { const on = f.sections.includes(k.id); return <button key={k.id} className={`chip ${on ? 'on' : ''}`} onClick={() => up({ sections: on ? f.sections.filter((i) => i !== k.id) : [...f.sections, k.id] })}>{on ? `${f.sections.indexOf(k.id) + 1}. ` : ''}{k.name}</button>; })}
        </div>
        <label className="check"><input type="checkbox" checked={f.ruled} disabled={!!(f.rail || f.center)} onChange={(e) => up({ ruled: e.target.checked })} />Superficie reglada (caras planas entre secciones)</label>
        {(() => { const paths = [...sketches.filter((x) => !f.sections.includes(x.id) && x.entities.some((e) => e.type === 'line' || e.type === 'arc' || e.type === 'spline')), ...sk3]; return (<>
          <Row label="Curva guía"><select value={f.rail ?? ''} onChange={(e) => up({ rail: e.target.value || undefined })}><option value="">— ninguna —</option>{paths.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</select></Row>
          <Row label="Línea central"><select value={f.center ?? ''} onChange={(e) => up({ center: e.target.value || undefined })}><option value="">— automática —</option>{paths.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</select></Row>
          {(f.rail || f.center) && <div className="pick-info">Las secciones se unen a lo largo de la línea central{f.center ? '' : ' (por los centros de las secciones)'}{f.rail ? ' y el borde de cada sección sigue la curva guía, que debe tocar las secciones' : ''}.</div>}
        </>); })()}
        <Row label="Operación">{opSeg(f.op)}</Row>
      </>)}
      {f.type === 'sweep' && (<>
        <Row label="Perfil">{skSel(f.profile, 'profile')}</Row>
        <Row label="Trayectoria">{skSel(f.path, 'path', [...sketches.filter((x) => x.entities.some((e) => e.type === 'line' || e.type === 'arc' || e.type === 'spline')), ...sk3])}</Row>
        <div className="pick-info">Trayectoria: líneas y arcos encadenados de otro boceto, empezando junto al perfil.</div>
        <Row label="Torsión"><Expr value={f.twist ?? '0 deg'} unit="deg" live onCommit={(v) => up({ twist: v === '0 deg' || v === '0' ? undefined : v })} /></Row>
        <Row label="Escala final"><Expr value={f.scale ?? '1'} unit="" live onCommit={(v) => up({ scale: v === '1' ? undefined : v })} /></Row>
        {(f.twist || f.scale) && <div className="pick-info">Con torsión o escala el perfil gira y cambia de tamaño de forma lineal a lo largo de la trayectoria (secciones intermedias solevadas).</div>}
        <Row label="Operación">{opSeg(f.op)}</Row>
      </>)}
      {f.type === 'surf_extrude' && (<>
        <Row label="Perfil">{skSel(f.profile, 'profile')}</Row>
        <Row label="Distancia"><Expr value={f.distance} live autoFocus onCommit={(v) => up({ distance: v })} /></Row>
        <Row label="Dirección"><Seg value={f.dir} onChange={(v) => up({ dir: v })} options={[['normal', 'Normal'], ['reverse', 'Inversa'], ['symmetric', 'Simétrica']]} /></Row>
        <div className="pick-info">Crea una superficie (sin espesor) a partir del perfil, abierto o cerrado.</div>
      </>)}
      {f.type === 'surf_revolve' && (<>
        <Row label="Perfil">{skSel(f.profile, 'profile')}</Row>
        <Row label="Eje"><select value={f.axis} onChange={(e) => up({ axis: e.target.value })}>
          <option value="sx">Eje X del boceto</option><option value="sy">Eje Y del boceto</option>
          {(sketches.find((k) => k.id === f.profile)?.entities ?? []).filter((e) => e.type === 'line').map((e, i) => <option key={e.id} value={e.id}>Línea {i + 1}{e.construction ? ' (construcción)' : ''}</option>)}
        </select></Row>
        <Row label="Ángulo"><Expr value={f.angle} unit="deg" live onCommit={(v) => up({ angle: v })} /></Row>
      </>)}
      {f.type === 'surf_loft' && (<>
        <div className="plabel">Secciones (en orden)</div>
        <div className="chips">
          {[...closedSks, ...sk3].map((k) => { const on = f.sections.includes(k.id); return <button key={k.id} className={`chip ${on ? 'on' : ''}`} onClick={() => up({ sections: on ? f.sections.filter((i) => i !== k.id) : [...f.sections, k.id] })}>{on ? `${f.sections.indexOf(k.id) + 1}. ` : ''}{k.name}</button>; })}
        </div>
        <label className="check"><input type="checkbox" checked={f.ruled} onChange={(e) => up({ ruled: e.target.checked })} />Reglada (superficie reglada entre aristas)</label>
      </>)}
      {f.type === 'surf_patch' && (<>
        <Row label="Contorno">{skSel(f.sketch, 'sketch', [...closedSks, ...sk3])}</Row>
        <div className="pick-info">Boceto 2D cerrado: parche plano. Boceto 3D cerrado: superficie de contorno (Boundary Patch).</div>
      </>)}
      {f.type === 'stitch' && (<>
        <div className="plabel">Superficies a coser</div>
        <div className="chips">
          {surfs.filter((x) => x.id !== f.id).map((k) => { const on = f.surfaces.includes(k.id); return <button key={k.id} className={`chip ${on ? 'on' : ''}`} onClick={() => up({ surfaces: on ? f.surfaces.filter((i) => i !== k.id) : [...f.surfaces, k.id] })}>{k.name}</button>; })}
        </div>
        <Row label="Operación">{opSeg(f.op)}</Row>
        <label className="check"><input type="checkbox" checked={!!f.keep} onChange={(e) => up({ keep: e.target.checked })} />Conservar las superficies</label>
        <div className="pick-info">Si cierran un volumen se convierte en sólido; si no, queda una superficie cosida.</div>
      </>)}
      {f.type === 'sm_loft' && (<>
        <Row label="Contorno 1">{skSel(f.a, 'a', [...closedSks, ...sk3])}</Row>
        <Row label="Contorno 2">{skSel(f.b, 'b', [...closedSks, ...sk3])}</Row>
        <Row label="Espesor hacia"><Seg value={f.side} onChange={(v) => up({ side: v })} options={[['in', 'Dentro'], ['out', 'Fuera']]} /></Row>
        <Row label="Segmentos (desarrollo)"><Expr value={f.segments} unit="ul" live onCommit={(v) => up({ segments: v })} /></Row>
        <div className="pick-info">Transiciones de conductos (rectangular a circular, reducciones…). Espesor {s.doc.sheet?.t}. El desarrollo se calcula por triangulación.</div>
      </>)}
      {(() => {
        const sfIds = surfaceIds(s.doc).filter((id) => id !== f.id);
        const sfName = (id: string) => s.doc.features.find((x) => x.id === id)?.name ?? id;
        const sfSel = (v: string, k: string) => <select value={v} onChange={(e) => up({ [k]: e.target.value })}><option value="">— elige —</option>{sfIds.map((id) => <option key={id} value={id}>{sfName(id)}</option>)}</select>;
        const facesInfo = (n: number, what = 'caras') => <div className="pick-info">{n ? `${n} ${what} elegida(s) · clic de nuevo para quitar` : `Clic en las ${what} del modelo`}</div>;
        switch (f.type) {
          case 'slot': return (<>
            <Row label="Boceto">{skSel(f.sketch, 'sketch', sketches.filter((x) => x.entities.some((e) => (e.type === 'line' || e.type === 'point') && !e.construction)))}</Row>
            <p className="phelp" style={{ margin: '2px 0 6px' }}>Cada línea es el eje de una ranura (de centro a centro de los extremos redondos); cada punto, el centro de una ranura de la longitud indicada (según X del boceto).</p>
            <Row label="Anchura"><Expr value={f.width} live autoFocus onCommit={(v) => up({ width: v })} /></Row>
            <Row label="Longitud (puntos)"><Expr value={f.length} live onCommit={(v) => up({ length: v })} /></Row>
            <Row label="Extensión"><Seg value={f.extent} onChange={(v) => up({ extent: v })} options={[['through', 'Pasante'], ['distance', 'Profundidad']]} /></Row>
            {f.extent === 'distance' && <><Row label="Profundidad"><Expr value={f.depth} live onCommit={(v) => up({ depth: v })} /></Row><label className="check"><input type="checkbox" checked={f.flip} onChange={(e) => up({ flip: e.target.checked })} />Invertir dirección</label></>}
          </>);
          case 'direct': return (<>
            {facesInfo(f.faces.length, 'caras planas')}
            <Row label="Desplazamiento"><Expr value={f.distance} live autoFocus onCommit={(v) => up({ distance: v })} /></Row>
            <p className="phelp">Empuja (negativo) o tira (positivo) de las caras planas elegidas según su normal, sin tocar el historial de las operaciones que las crearon. Para mover o girar cuerpos completos: Modificar › Mover cuerpo.</p>
          </>);
          case 'delface': return (<>
            {facesInfo(f.faces.length)}
            <label className="check"><input type="checkbox" checked={f.heal} onChange={(e) => up({ heal: e.target.checked })} />Reparar (cerrar el hueco)</label>
            <p className="phelp">{f.heal ? 'Taladros y alojamientos cilíndricos se rellenan; otras caras se quitan y el hueco se cierra con una superficie de relleno apoyada en su contorno.' : 'Sin reparar: el sólido pasa a ser una superficie abierta sin esas caras (para sustituirlas o coserlas después).'}</p>
          </>);
          case 'finish': return (<>
            {facesInfo(f.faces.length)}
            <Row label="Acabado"><select value={f.kind} onChange={(e) => up({ kind: e.target.value })}>{['Pintura', 'Pintura epoxi', 'Galvanizado en caliente', 'Anodizado', 'Cromado', 'Pulido', 'Granallado', 'Lacado', 'Pavonado', 'Niquelado'].map((k) => <option key={k}>{k}</option>)}</select></Row>
            <Row label="Color"><input type="color" value={f.color} onChange={(e) => up({ color: e.target.value })} /></Row>
            <p className="phelp">Aspecto y tipo de acabado en las caras (no cambia la geometría). Se ve en el modelo y en los ensamblajes.</p>
          </>);
          case 'decal': return (<>
            <div className="pick-info">{f.center ? 'Cara elegida · clic en otra cara plana para moverla' : 'Clic en una cara plana: la imagen se centra en ese punto'}</div>
            <Row label="Imagen"><button className="btn" onClick={() => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = () => { const fl = i.files?.[0]; if (!fl) return; const r = new FileReader(); r.onload = () => up({ image: String(r.result) }); r.readAsDataURL(fl); }; i.click(); }}>{f.image ? 'Cambiar imagen…' : 'Elegir imagen…'}</button>{f.image && <img src={f.image} alt="" style={{ height: 28, marginLeft: 8, border: '1px solid var(--line)' }} />}</Row>
            <Row label="Anchura"><Expr value={f.width} live onCommit={(v) => up({ width: v })} /></Row>
            <Row label="Giro"><Expr value={f.rot} unit="deg" live onCommit={(v) => up({ rot: v })} /></Row>
          </>);
          case 'unwrap': return (<>
            {facesInfo(f.faces.length, 'caras (plana, cilíndrica o cónica)')}
            <p className="phelp">Cada cara se desarrolla como superficie plana tangente a la cara en el punto del clic (longitud de arco por el radio; conos en sector). Útil para plantillas, etiquetas y cortes en tubo.</p>
          </>);
          case 'ruled': return (<>
            <div className="pick-info">{f.edges.points.length ? `${f.edges.points.length} arista(s) · clic de nuevo para quitar` : 'Clic en las aristas del modelo'}</div>
            <Row label="Tipo"><Seg value={f.mode} onChange={(v) => up({ mode: v })} options={[['normal', 'Normal'], ['tangent', 'Tangente'], ['vector', 'Vector']]} /></Row>
            <Row label="Distancia"><Expr value={f.distance} live autoFocus onCommit={(v) => up({ distance: v })} /></Row>
            {f.mode === 'vector' && <div className="prow3"><span className="plabel">Dirección</span>{[0, 1, 2].map((i) => <Expr key={i} value={f.dir[i]} onCommit={(v) => up({ dir: f.dir.map((x, k) => (k === i ? v : x)) as [string, string, string] })} />)}</div>}
            <label className="check"><input type="checkbox" checked={f.flip} onChange={(e) => up({ flip: e.target.checked })} />Invertir</label>
            <p className="phelp">Normal: perpendicular a la cara plana de la arista. Tangente: prolonga la cara hacia fuera. Vector: en la dirección indicada.</p>
          </>);
          case 'surftrim': return (<>
            <Row label="Superficie">{sfSel(f.surface, 'surface')}</Row>
            <Row label="Contorno">{skSel(f.sketch, 'sketch', sketches.filter((x) => x.entities.length > 0))}</Row>
            <Row label="Conservar"><Seg value={f.keep} onChange={(v) => up({ keep: v })} options={[['outside', 'Fuera del contorno'], ['inside', 'Dentro']]} /></Row>
            <p className="phelp">El contorno cerrado del boceto se proyecta según su normal y recorta la superficie.</p>
          </>);
          case 'surfextend': return (<>
            <Row label="Superficie">{sfSel(f.surface, 'surface')}</Row>
            <Row label="Distancia"><Expr value={f.distance} live autoFocus onCommit={(v) => up({ distance: v })} /></Row>
            <p className="phelp">Alarga (o acorta, con valor negativo) todo el contorno de una superficie plana.</p>
          </>);
          case 'sculpt': return (<>
            <div className="plabel">Superficies</div>
            <div className="chips">{sfIds.length ? sfIds.map((id) => <button key={id} className={`chip ${f.surfaces.includes(id) ? 'on' : ''}`} onClick={() => up({ surfaces: f.surfaces.includes(id) ? f.surfaces.filter((x) => x !== id) : [...f.surfaces, id] })}>{sfName(id)}</button>) : <span className="phelp">No hay superficies</span>}</div>
            <Row label="Operación"><Seg value={f.mode} onChange={(v) => up({ mode: v })} options={[['add', 'Añadir'], ['remove', 'Quitar']]} /></Row>
            {f.mode === 'remove' && <label className="check"><input type="checkbox" checked={f.flip} onChange={(e) => up({ flip: e.target.checked })} />Quitar el otro lado</label>}
            <p className="phelp">Añadir: rellena el volumen cerrado entre las superficies y el sólido (o solo entre superficies). Quitar: elimina el material al lado de la normal de cada superficie.</p>
          </>);
          case 'replaceface': return (<>
            {facesInfo(f.faces.length, 'caras a sustituir')}
            <Row label="Nueva cara">{sfSel(f.surface, 'surface')}</Row>
            <p className="phelp">Las caras elegidas pasan a la superficie: se quita o se añade el material entre ambas.</p>
          </>);
          case 'repair': return (<>
            <Row label="Tolerancia"><Expr value={f.tol} live onCommit={(v) => up({ tol: v })} /></Row>
            <p className="phelp">Cose las caras del cuerpo (importado o con huecos) con esa tolerancia, lo cierra en sólido si es posible y unifica caras coplanarias. El resultado se indica en la operación.</p>
          </>);
          case 'ffbox': case 'ffface': {
            const box = f.type === 'ffbox';
            const dims = box ? (f.n as number[]) : (f.n as number[]);
            const sel = (f.sel || '').split(',').map((x) => parseInt(x) || 0);
            const key = sel.slice(0, dims.length).map((x, i) => Math.max(0, Math.min(dims[i] - 1, x))).join(',');
            const setSel = (i: number, v: number) => { const q = [...sel]; q[i] = Math.max(0, Math.min(dims[i] - 1, v)); up({ sel: q.slice(0, dims.length).join(',') }); };
            const cur = box ? ((f.pts as Record<string, [number, number, number]>)[key] ?? [0, 0, 0]) : (f.pts as Record<string, number>)[key] ?? 0;
            const setCur = (v: unknown) => { const pts = { ...(f.pts as Record<string, unknown>) }; const zero = box ? (v as number[]).every((x) => !x) : !v; if (zero) delete pts[key]; else pts[key] = v; up({ pts } as never); };
            return (<>
              {box ? <>
                <div className="prow3"><span className="plabel">Origen</span>{[0, 1, 2].map((i) => <Expr key={i} value={(f as { origin: string[] }).origin[i]} onCommit={(v) => up({ origin: (f as { origin: string[] }).origin.map((x, k) => (k === i ? v : x)) })} />)}</div>
                <div className="prow3"><span className="plabel">Medidas</span>{[0, 1, 2].map((i) => <Expr key={i} value={f.size[i]} onCommit={(v) => up({ size: (f.size as string[]).map((x, k) => (k === i ? v : x)) })} />)}</div>
              </> : <>
                <Row label="Plano"><select value={f.type === 'ffface' && f.plane.kind === 'std' ? f.plane.name : ''} onChange={(e) => up({ plane: { kind: 'std', name: e.target.value, offset: '0' } })}><option value="XY">XY</option><option value="XZ">XZ</option><option value="YZ">YZ</option></select></Row>
                <div className="prow3"><span className="plabel">Medidas</span>{[0, 1].map((i) => <Expr key={i} value={f.size[i]} onCommit={(v) => up({ size: (f.size as string[]).map((x, k) => (k === i ? v : x)) })} />)}</div>
              </>}
              <div className="prow3"><span className="plabel">Puntos de control</span>{dims.map((d, i) => <input key={i} className="num" type="number" min={2} max={box ? 6 : 8} value={d} onChange={(e) => up({ n: dims.map((x, k) => (k === i ? Math.max(2, Math.min(box ? 6 : 8, parseInt(e.target.value) || 2)) : x)) as never, pts: {} })} />)}</div>
              <div className="plabel" style={{ marginTop: 8 }}>Punto elegido {box ? '(i, j, k)' : '(i, j)'} · clic en un punto naranja del visor</div>
              <div className="prow3">{dims.map((d, i) => <input key={i} className="num" type="number" min={0} max={d - 1} value={Math.max(0, Math.min(d - 1, sel[i] ?? 0))} onChange={(e) => setSel(i, parseInt(e.target.value) || 0)} />)}</div>
              {box ? <div className="prow3"><span className="plabel">Desplazar</span>{[0, 1, 2].map((i) => <input key={i} className="num" type="number" step={1} value={(cur as number[])[i]} onChange={(e) => { const v = [...(cur as number[])]; v[i] = parseFloat(e.target.value) || 0; setCur(v); }} />)}</div>
                : <Row label="Altura"><input className="num" type="number" step={1} value={cur as number} onChange={(e) => setCur(parseFloat(e.target.value) || 0)} /></Row>}
              <div className="ai-row" style={{ gap: 6 }}><button className="btn" onClick={() => setCur(box ? [0, 0, 0] : 0)}>Restablecer punto</button><button className="btn" onClick={() => up({ pts: {} })}>Restablecer todo</button></div>
              <div className="phelp" style={{ margin: '2px 0 6px' }}>{Object.keys(f.pts).length} punto(s) movido(s)</div>
              {box && <Row label="Resultado"><Seg value={(f as { op: string }).op} onChange={(v) => up({ op: v })} options={[['new', 'Nuevo sólido'], ['join', 'Unir'], ['cut', 'Cortar']]} /></Row>}
              <p className="phelp">{box ? 'Caja de forma libre: cada punto de control deforma la forma de manera suave (superficies B-spline). Más puntos = más control local.' : 'Cara de forma libre: superficie B-spline cuyas alturas se controlan por puntos; engrósala o úsala para esculpir.'}</p>
            </>);
          }
          default: return null;
        }
      })()}
      {f.type === 'sm_roll' && (() => {
        const sk = s.doc.features.find((x) => x.id === f.profile) as SketchF | undefined;
        const lines = sk?.entities.filter((e) => e.type === 'line') ?? [];
        return (<>
          <Row label="Perfil">{skSel(f.profile, 'profile', sketches.filter((x) => x.entities.some((e) => e.type === 'line' && !e.construction)))}</Row>
          <Row label="Eje"><select value={f.axis} onChange={(e) => up({ axis: e.target.value })}>
            <option value="sx">Eje X del boceto</option><option value="sy">Eje Y del boceto</option>
            {lines.map((l, i) => <option key={l.id} value={l.id}>Línea {i + 1}{l.type === 'line' && l.center ? ' (eje)' : l.construction ? ' (constr.)' : ''}</option>)}
          </select></Row>
          <Row label="Ángulo"><Expr value={f.angle} unit="deg" live autoFocus onCommit={(v) => up({ angle: v })} /></Row>
          <Row label="Material"><Seg value={f.side} onChange={(v) => up({ side: v })} options={[['in', 'Izquierda'], ['out', 'Derecha']]} /></Row>
          <p className="phelp">Perfil abierto de líneas (las que no son eje ni construcción) girado alrededor del eje: virolas, conos, canales curvados. Pliegues con el R y el K del estilo. Desarrollo: longitud del perfil × arco por el radio neutro medio.</p>
        </>);
      })()}
      {f.type === 'sm_bend' && (<>
        <div className="chips">
          <button className={`chip ${(f.pick ?? 'a') === 'a' ? 'on' : ''}`} onClick={() => up({ pick: 'a' })}>Arista 1 {f.edgeA ? '✓' : ''}</button>
          <button className={`chip ${f.pick === 'b' ? 'on' : ''}`} onClick={() => up({ pick: 'b' })}>Arista 2 {f.edgeB ? '✓' : ''}</button>
        </div>
        <div className="pick-info">Clic en la arista del borde de cada cara (en la misma cara de la chapa, p. ej. las dos superiores). Las aristas deben ser paralelas. Si los planos se cortan se crea un pliegue de radio R; si son paralelos y desplazados, un doble pliegue (escalón); si son coplanarios, un tramo recto.</div>
        <div className="pick-info">Radio interior {s.doc.sheet?.r} · K = {s.doc.sheet?.k}</div>
      </>)}
      {f.type === 'sm_fold' && (() => {
        const sk = s.doc.features.find((x) => x.id === f.sketch) as SketchF | undefined;
        const lines = sk?.entities.filter((e) => e.type === 'line') ?? [];
        return (<>
          <Row label="Boceto">{skSel(f.sketch, 'sketch', sketches.filter((x) => x.entities.some((e) => e.type === 'line')))}</Row>
          <p className="phelp" style={{ margin: '2px 0 6px' }}>¿Sin boceto? Haz clic en la cara a plegar: se abre un boceto en ella; dibuja la línea de plegado (de borde a borde) y al terminar vuelves aquí.</p>
          <Row label="Línea"><select value={f.line} onChange={(e) => up({ line: e.target.value })}>{!lines.length && <option value="">— sin líneas —</option>}{lines.map((l, i) => <option key={l.id} value={l.id}>Línea {i + 1}</option>)}</select></Row>
          <Row label="Ángulo"><Expr value={f.angle} unit="deg" live autoFocus onCommit={(v) => up({ angle: v })} /></Row>
          <Row label="Sentido"><Seg value={f.dir} onChange={(v) => up({ dir: v })} options={[['up', 'Hacia arriba'], ['down', 'Hacia abajo']]} /></Row>
          <Row label="Lado que pliega"><Seg value={f.flip ? 'b' : 'a'} onChange={(v) => up({ flip: v === 'b' })} options={[['a', 'Izquierda'], ['b', 'Derecha']]} /></Row>
          <p className="phelp">La línea es el eje del pliegue (centrado): la longitud desarrollada no cambia. Se pliega todo lo que queda al lado elegido.</p>
        </>);
      })()}
      {f.type === 'sm_seam' && (() => {
        const fl = s.doc.features.filter((x) => x.type === 'sm_flange');
        const sel = (v: string, k: string) => <select value={v} onChange={(e) => up({ [k]: e.target.value })}><option value="">— elige —</option>{fl.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>;
        return (<>
          <Row label="Pestaña 1">{sel(f.a, 'a')}</Row>
          <Row label="Pestaña 2">{sel(f.b, 'b')}</Row>
          <Row label="Tipo"><Seg value={f.kind} onChange={(v) => up({ kind: v })} options={[['overlap', 'Solape (1 cubre a 2)'], ['inverse', 'Solape inverso']]} /></Row>
          <Row label="Holgura"><Expr value={f.gap} live onCommit={(v) => up({ gap: v })} /></Row>
          <p className="phelp">Pestañas en aristas contiguas: se alargan para cerrar la esquina; la que cubre llega a la cara exterior de la otra y la otra se queda a la holgura de su cara interior. El pliegue conserva el desahogo de esquina.</p>
        </>);
      })()}
      {f.type === 'sm_rip' && (<>
        <Row label="Boceto">{skSel(f.sketch, 'sketch', sketches.filter((x) => x.entities.some((e) => e.type === 'line')))}</Row>
        <p className="phelp" style={{ margin: '2px 0 6px' }}>¿Sin boceto? Haz clic en la cara: se abre un boceto en ella; dibuja las líneas de la rasgadura y al terminar vuelves aquí.</p>
        <Row label="Holgura"><Expr value={f.gap} live autoFocus onCommit={(v) => up({ gap: v })} /></Row>
        <p className="phelp">Abre la chapa a lo largo de cada línea con la holgura indicada (p. ej. para desarrollar una pieza cerrada).</p>
      </>)}
      {(f.type === 'sm_unfold' || f.type === 'sm_refold') && <p className="phelp">{f.type === 'sm_unfold' ? 'Desarrolla el modelo sobre el plano de la cara base. Los cortes, agujeros y punzonados que añadas a continuación se hacen sobre el desarrollo; con «Volver a plegar» se llevan a las caras y pestañas plegadas.' : 'Vuelve a plegar el modelo y lleva los cortes hechos sobre el desarrollo a la cara base y a las pestañas (los que caen en una zona de pliegue se avisan).'}</p>}
      {f.type === 'sm_mark' && (<>
        <Row label="Boceto">{skSel(f.sketch, 'sketch', sketches.filter((x) => x.entities.length > 0))}</Row>
        <p className="phelp" style={{ margin: '2px 0 6px' }}>¿Sin boceto? Haz clic en la cara: se abre un boceto en ella; escribe el texto o dibuja la marca y al terminar vuelves aquí.</p>
        <p className="phelp">La marca no corta la chapa: va al desarrollo y al DXF en la capa MARCADO (grabado láser, rotulado, líneas de referencia).</p>
      </>)}
      {f.type === 'skpattern' && (<>
        <div className="plabel">Operaciones a repetir</div>{featPick(f.features)}
        <Row label="Puntos">{skSel(f.sketch, 'sketch', sketches.filter((x) => x.entities.filter((e) => e.type === 'point').length > 1))}</Row>
        <p className="phelp">Copia las operaciones en cada punto del boceto; el primer punto es la base (donde está la operación original).</p>
      </>)}
      {f.type === 'sm_face' && (<>
        <Row label="Perfil">{skSel(f.profile, 'profile')}</Row>
        <div className="pick-info">Espesor de chapa: {s.doc.sheet?.t}</div>
      </>)}
      {f.type === 'sm_flange' && (<>
        <div className="pick-info">{f.edge ? <>Arista elegida · {fmt(v3.len(v3.sub(f.edge.p1, f.edge.p0)), 1)} mm</> : 'Selecciona en pantalla una arista del borde de la chapa'}</div>
        <Row label="Longitud"><Expr value={f.length} live autoFocus onCommit={(v) => up({ length: v })} /></Row>
        <Row label="Ángulo"><Expr value={f.angle} unit="deg" live onCommit={(v) => up({ angle: v })} /></Row>
        <Row label="Sentido"><Seg value={f.dir} onChange={(v) => up({ dir: v })} options={[['up', 'Hacia arriba'], ['down', 'Hacia abajo']]} /></Row>
        <div className="pick-info">Radio interior {s.doc.sheet?.r} · K = {s.doc.sheet?.k}. La longitud es el tramo recto tras el pliegue.</div>
      </>)}
      <Err text={pst && !pst.ok ? pst.error : undefined} />
      <Btns onOk={() => s.applyDialog(true)} onCancel={s.closeDialog} onPlus={!d.editId ? () => s.applyDialog(false) : undefined} />
    </div>
  );
}

function EntityEditor({ e }: { e: SkEntity }) {
  const s = useStore();
  const up = (patch: Record<string, unknown>) => s.updateEntity(e.id, patch as never);
  const pt = (label: string, p: E2, set: (v: E2) => void) => (
    <div className="prow2"><span className="plabel">{label}</span><Expr value={p[0]} onCommit={(v) => set([v, p[1]])} /><Expr value={p[1]} onCommit={(v) => set([p[0], v])} /></div>
  );
  const sk = activeSketch(s);
  const cons = (sk?.constraints ?? []).filter((c) => [c.a, c.b, c.c].some((r) => r?.e === e.id));
  return (
    <div className="psec">
      <div className="psec-title">{ENTITY_NAMES[e.type]}{e.ref ? ' (proyectada)' : ''}</div>
      {e.type === 'rect' && (<>{pt('Esquina', [e.x, e.y], (v) => up({ x: v[0], y: v[1] }))}<Row label="Ancho"><Expr value={e.w} onCommit={(v) => up({ w: v })} /></Row><Row label="Alto"><Expr value={e.h} onCommit={(v) => up({ h: v })} /></Row></>)}
      {(e.type === 'circle' || e.type === 'npoly') && (<>
        {pt('Centro', [e.cx, e.cy], (v) => up({ cx: v[0], cy: v[1] }))}
        <Row label="Diámetro"><Expr value={e.d} onCommit={(v) => up({ d: v })} /></Row>
        {e.type === 'npoly' && (<><Row label="Lados"><Expr value={e.n} unit="ul" onCommit={(v) => up({ n: v })} /></Row><Row label="Giro"><Expr value={e.rot} unit="deg" onCommit={(v) => up({ rot: v })} /></Row></>)}
      </>)}
      {e.type === 'point' && pt('Posición', [e.cx, e.cy], (v) => up({ cx: v[0], cy: v[1] }))}
      {e.type === 'arc' && (<>
        {pt('Centro', [e.cx, e.cy], (v) => up({ cx: v[0], cy: v[1] }))}
        <Row label="Radio"><Expr value={e.r} onCommit={(v) => up({ r: v })} /></Row>
        <Row label="Ángulo inicio"><Expr value={e.a0} unit="deg" onCommit={(v) => up({ a0: v })} /></Row>
        <Row label="Ángulo fin"><Expr value={e.a1} unit="deg" onCommit={(v) => up({ a1: v })} /></Row>
      </>)}
      {e.type === 'slot' && (<>
        {pt('Centro 1', [e.x1, e.y1], (v) => up({ x1: v[0], y1: v[1] }))}{pt('Centro 2', [e.x2, e.y2], (v) => up({ x2: v[0], y2: v[1] }))}
        <Row label="Anchura"><Expr value={e.w} onCommit={(v) => up({ w: v })} /></Row>
      </>)}
      {e.type === 'line' && (() => {
        const ev0 = (x: string) => { try { return makeEval(docParams(s.doc))(x); } catch { return NaN; } };
        const A = [ev0(e.a[0]), ev0(e.a[1])], B = [ev0(e.b[0]), ev0(e.b[1])], L = Math.hypot(B[0] - A[0], B[1] - A[1]), ang = (Math.atan2(B[1] - A[1], B[0] - A[0]) * 180) / Math.PI;
        const setLA = (len: number, deg: number) => { if (!(len > 0) || !isFinite(deg)) return; const r = (deg * Math.PI) / 180; up({ b: [String(+(A[0] + len * Math.cos(r)).toFixed(4)), String(+(A[1] + len * Math.sin(r)).toFixed(4))] }); };
        return (<>{pt('Inicio', e.a, (v) => up({ a: v }))}{pt('Fin', e.b, (v) => up({ b: v }))}
          <Row label="Longitud"><Expr value={`${+L.toFixed(3)} mm`} onCommit={(v) => setLA(ev0(v), ang)} /></Row>
          <Row label="Ángulo"><Expr value={`${+ang.toFixed(3)} deg`} unit="deg" onCommit={(v) => setLA(L, ev0(v))} /></Row></>);
      })()}
      {e.type === 'ellipse' && (<>
        {pt('Centro', [e.cx, e.cy], (v) => up({ cx: v[0], cy: v[1] }))}
        <Row label="Semieje mayor"><Expr value={e.rx} onCommit={(v) => up({ rx: v })} /></Row>
        <Row label="Semieje menor"><Expr value={e.ry} onCommit={(v) => up({ ry: v })} /></Row>
        <Row label="Giro"><Expr value={e.rot} unit="deg" onCommit={(v) => up({ rot: v })} /></Row>
      </>)}
      {e.type === 'text' && (<>
        <Row label="Texto"><input value={e.text} onChange={(x) => up({ text: x.target.value })} onKeyDown={(x) => x.stopPropagation()} /></Row>
        {pt('Posición', [e.x, e.y], (v) => up({ x: v[0], y: v[1] }))}
        <Row label="Altura"><Expr value={e.size} onCommit={(v) => up({ size: v })} /></Row>
        <Row label="Giro"><Expr value={e.rot} unit="deg" onCommit={(v) => up({ rot: v })} /></Row>
      </>)}
      {(e.type === 'poly' || e.type === 'spline') && e.pts.map((p, i) => <div key={i}>{pt(`P${i + 1}`, p, (v) => up({ pts: e.pts.map((qq, k) => (k === i ? v : qq)) }))}</div>)}
      {e.type === 'spline' && <label className="check"><input type="checkbox" checked={!!e.closed} onChange={(x) => up({ closed: x.target.checked })} />Cerrada</label>}
      {e.type !== 'point' && <label className="check"><input type="checkbox" checked={!!e.construction} onChange={(x) => up({ construction: x.target.checked })} />Construcción (no forma perfiles)</label>}
      {cons.length > 0 && (<>
        <div className="plabel" style={{ marginTop: 6 }}>Restricciones</div>
        <div className="con-list">{cons.map((c) => (
          <button key={c.id} className={`con-item ${s.selCon === c.id ? 'on' : ''}`} onClick={() => s.set({ selCon: c.id })} title="Seleccionar · Supr para borrar">
            <span className="cg">{CONSTRAINT_GLYPH[c.type]}</span>{c.type === 'dim' ? `${c.name ?? 'Cota'} = ${c.expr}${c.driven ? ' (ref.)' : ''}` : CONSTRAINT_NAMES[c.type]}
          </button>))}
        </div>
      </>)}
      <button className="btn danger wide" onClick={() => s.deleteEntity(e.id)}><Icon name="trash" size={16} />Eliminar (Supr)</button>
    </div>
  );
}

function ConstraintEditor({ sk, id }: { sk: SketchF; id: string }) {
  const s = useStore();
  const c = sk.constraints?.find((x) => x.id === id);
  if (!c) return null;
  return (
    <div className="psec">
      <div className="psec-title">{CONSTRAINT_GLYPH[c.type]} {c.type === 'dim' ? `Cota ${c.name ?? ''}` : CONSTRAINT_NAMES[c.type]}</div>
      {c.type === 'dim' && (<>
        <Row label="Valor"><Expr value={c.expr ?? ''} unit={c.kind === 'angle' ? 'deg' : 'mm'} onCommit={(v) => s.sketchCommit((k) => { const x = k.constraints!.find((q) => q.id === id)!; x.expr = v; }, 'La geometría no admite ese valor')} /></Row>
        <label className="check"><input type="checkbox" checked={!!c.driven} onChange={(e) => {
          if (!e.target.checked) { const cc = { ...c, driven: false }; s.sketchCommit((k) => { k.constraints = k.constraints!.filter((q) => q.id !== id); }); s.addConstraint(cc); }
          else s.sketchCommit((k) => { const x = k.constraints!.find((q) => q.id === id)!; x.driven = true; });
        }} />Cota de referencia (conducida)</label>
      </>)}
      <button className="btn danger wide" onClick={() => s.deleteConstraint(id)}><Icon name="trash" size={16} />Eliminar restricción (Supr)</button>
    </div>
  );
}

function SketchPanel({ sk }: { sk: SketchF }) {
  const s = useStore();
  const e = sk.entities.find((x) => x.id === s.selEntity);
  const st = s.result?.status[sk.id];
  const info = s.skInfo;
  const nCons = (sk.constraints ?? []).filter((c) => c.type !== 'dim').length, nDims = (sk.constraints ?? []).filter((c) => c.type === 'dim').length;
  return (<>
    <div className="psec">
      <div className="psec-title">{sk.name}</div>
      <Row label="Plano"><span className="ro">{planeLabel(sk.plane, s.doc)}</span></Row>
      {sk.plane.kind === 'std' && <Row label="Desfase"><Expr value={sk.plane.offset || '0'} onCommit={(v) => s.commit((d) => { const f = d.features.find((x) => x.id === sk.id) as SketchF; if (f.plane.kind === 'std') f.plane.offset = v; })} /></Row>}
      <Row label="Geometría"><span className="ro">{sk.entities.length} entidades · {nCons} restricciones · {nDims} cotas</span></Row>
      {info && <div className={`dof ${info.dof === 0 ? 'full' : ''}`}>{!info.ok ? 'El boceto no se puede resolver' : info.dof === 0 ? 'Totalmente restringido' : `Se necesitan ${info.dof} cota(s) o restricción(es)`}</div>}
      <Err text={st && !st.ok ? st.error : undefined} />
      {!e && !s.selCon && <p className="phelp">Dibuja con las herramientas de la cinta; las restricciones (coincidente, horizontal…) se añaden solas al forzar el cursor. Acota con <b>Cota</b> (D). Arrastra puntos para ver los grados de libertad. Ctrl+clic para selección múltiple.</p>}
    </div>
    {s.selCon && <ConstraintEditor sk={sk} id={s.selCon} />}
    {e && <EntityEditor e={e} />}
    {s.selEntities.length > 1 && <div className="psec"><div className="psec-title">{s.selEntities.length} entidades seleccionadas</div><p className="phelp">Usa Simetría, Patrón, Mover, Copiar, Girar o Escalar de la cinta.</p></div>}
  </>);
}

/** Operaciones de edición de boceto: desfase, simetría, patrones, mover/copiar/girar/escalar y texto. */
function SkOpDialog() {
  const s = useStore();
  const d = s.dialog as Extract<NonNullable<typeof s.dialog>, { kind: 'skop' }>;
  const sk = activeSketch(s);
  if (!sk) return null;
  const P = d.params;
  const setP = (k: string, v: string) => s.set({ dialog: { ...d, params: { ...P, [k]: v } } });
  const sel = s.selEntities.length ? s.selEntities : s.selEntity ? [s.selEntity] : [];
  const ev0 = makeEval(docParams(s.doc)); const ev = (x: string) => { try { return ev0(x); } catch { return NaN; } };
  const base = d.base ? JSON.parse(d.base) : null;
  const T: Record<string, string> = { offset: 'Desfase', mirror: 'Simetría', rpattern: 'Patrón rectangular', cpattern: 'Patrón circular', move: 'Mover', copy: 'Copiar', rotate: 'Girar', scale: 'Escalar', text: 'Texto', fillet: 'Empalme', chamfer: 'Chaflán' };
  const center = (): [number, number] => { const p = base ? refPoint(sk, base, ev) : null; return p ?? [ev(P.cx ?? '0'), ev(P.cy ?? '0')]; };
  const apply = () => {
    const op = d.op;
    if (op === 'text') {
      if (!P.text?.trim()) return s.notify('Escribe el texto', 'error');
      s.sketchCommit((k) => { k.entities.push({ id: 't' + Date.now().toString(36), type: 'text', x: P.x, y: P.y, text: P.text, size: P.size, rot: P.rot }); });
      s.set({ dialog: null, tool: null }); return;
    }
    if (!sel.length) return s.notify('Selecciona geometría en el boceto (Ctrl+clic para varias)', 'error');
    const ok = s.sketchCommit((k) => {
      if (op === 'offset') { let out = k; for (const id of sel) out = offsetEntity(out, id, ev(P.dist), ev); return out; }
      if (op === 'mirror') {
        const L = base ? refLine(sk, base, ev) : null;
        if (!L) throw new Error('Elige la línea de simetría');
        const [A, B] = L, u = [B[0] - A[0], B[1] - A[1]], ul = Math.hypot(u[0], u[1]) || 1, n = [u[0] / ul, u[1] / ul];
        const f = (p: [number, number]): [number, number] => { const d0 = [p[0] - A[0], p[1] - A[1]], t = d0[0] * n[0] + d0[1] * n[1]; const F = [A[0] + n[0] * t, A[1] + n[1] * t]; return [2 * F[0] - p[0], 2 * F[1] - p[1]]; };
        const r = transformEntities(k, sel, ev, f, { copy: true, mirror: true });
        // restricciones de simetría entre puntos homólogos de líneas
        for (const [src, dst] of r.map) {
          const e0 = r.sk.entities.find((x) => x.id === src);
          if (e0?.type === 'line') for (const kk of ['a', 'b']) r.sk.constraints!.push({ id: 'k' + Math.random().toString(36).slice(2, 9), type: 'symmetric', a: { e: src, k: kk }, b: { e: dst, k: kk }, c: base });
          else if (e0 && (e0.type === 'circle' || e0.type === 'arc')) { r.sk.constraints!.push({ id: 'k' + Math.random().toString(36).slice(2, 9), type: 'symmetric', a: { e: src, k: 'c' }, b: { e: dst, k: 'c' }, c: base }); r.sk.constraints!.push(makeConstraint(r.sk, ev, 'equal', { e: src }, { e: dst })); }
        }
        return r.sk;
      }
      if (op === 'rpattern') {
        let out = k; const nx = Math.max(1, Math.round(ev(P.nx))), ny = Math.max(1, Math.round(ev(P.ny))), dx = ev(P.dx), dy = ev(P.dy);
        for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { if (!i && !j) continue; out = transformEntities(out, sel, ev, (p) => [p[0] + i * dx, p[1] + j * dy], { copy: true }).sk; }
        return out;
      }
      if (op === 'cpattern') {
        let out = k; const n = Math.max(2, Math.round(ev(P.n))), tot = ev(P.angle), c = center();
        const step = Math.abs(tot - 360) < 1e-9 ? 360 / n : tot / (n - 1);
        for (let i = 1; i < n; i++) { const a = (step * i * Math.PI) / 180, co = Math.cos(a), si = Math.sin(a); out = transformEntities(out, sel, ev, (p) => [c[0] + (p[0] - c[0]) * co - (p[1] - c[1]) * si, c[1] + (p[0] - c[0]) * si + (p[1] - c[1]) * co], { copy: true, rot: step * i }).sk; }
        return out;
      }
      if (op === 'move' || op === 'copy') { const dx = ev(P.dx), dy = ev(P.dy); return transformEntities(k, sel, ev, (p) => [p[0] + dx, p[1] + dy], { copy: op === 'copy' }).sk; }
      if (op === 'rotate') { const a = (ev(P.angle) * Math.PI) / 180, c = center(), co = Math.cos(a), si = Math.sin(a); return transformEntities(k, sel, ev, (p) => [c[0] + (p[0] - c[0]) * co - (p[1] - c[1]) * si, c[1] + (p[0] - c[0]) * si + (p[1] - c[1]) * co], { copy: P.copy === '1', rot: ev(P.angle) }).sk; }
      if (op === 'scale') { const f = ev(P.f), c = center(); if (!(f > 0)) throw new Error('Factor no válido'); return transformEntities(k, sel, ev, (p) => [c[0] + (p[0] - c[0]) * f, c[1] + (p[1] - c[1]) * f], { copy: P.copy === '1', scale: f }).sk; }
    }, 'Las restricciones impiden esta operación (borra las cotas o fijaciones que lo bloquean)');
    if (ok) s.set({ dialog: null, tool: null });
  };
  const baseLabel = base ? (base.e === 'O' ? 'Origen' : base.e === 'X' ? 'Eje X' : base.e === 'Y' ? 'Eje Y' : `${ENTITY_NAMES[sk.entities.find((x) => x.id === base.e)?.type ?? 'line']}${base.k ? ' · ' + base.k : ''}`) : '';
  const pickBtn = (label: string) => (
    <Row label={label}><div className="pp-row"><span className="ro">{baseLabel || (d.op === 'mirror' ? '— elige línea —' : 'Origen')}</span><button className={`btn icon ${s.tool === 'skpick' ? 'on' : ''}`} onClick={() => s.setTool(s.tool === 'skpick' ? null : 'skpick')} title="Elegir en pantalla">⌖</button></div></Row>
  );
  return (
    <div className="fdlg">
      <Head icon={({ offset: 'offset2d', mirror: 'mirror', rpattern: 'prect', cpattern: 'pcirc', move: 'move', copy: 'copy2d', rotate: 'rotate2d', scale: 'scale2d', text: 'text' } as Record<string, string>)[d.op] ?? 'sketch'} name={T[d.op]} />
      {d.op !== 'text' && <div className="pick-info"><b>{sel.length}</b> entidad(es) seleccionada(s){sel.length === 0 && ' — selecciona en el boceto (Ctrl+clic para varias)'}</div>}
      {d.op === 'text' && (<>
        <Row label="Texto"><input value={P.text} autoFocus onChange={(e) => setP('text', e.target.value)} onKeyDown={(e) => e.stopPropagation()} /></Row>
        <Row label="Altura"><Expr value={P.size} onCommit={(v) => setP('size', v)} /></Row>
        <Row label="Giro"><Expr value={P.rot} unit="deg" onCommit={(v) => setP('rot', v)} /></Row>
        <p className="phelp">El texto forma perfiles cerrados: extrúyelo para grabar o dar relieve.</p>
      </>)}
      {d.op === 'offset' && <Row label="Distancia"><Expr value={P.dist} onCommit={(v) => setP('dist', v)} /></Row>}
      {d.op === 'offset' && <p className="phelp">Positiva hacia fuera en contornos cerrados; negativa hacia dentro.</p>}
      {d.op === 'mirror' && pickBtn('Línea de simetría')}
      {d.op === 'rpattern' && (<>
        <Row label="Cantidad X"><Expr value={P.nx} unit="ul" onCommit={(v) => setP('nx', v)} /></Row><Row label="Separación X"><Expr value={P.dx} onCommit={(v) => setP('dx', v)} /></Row>
        <Row label="Cantidad Y"><Expr value={P.ny} unit="ul" onCommit={(v) => setP('ny', v)} /></Row><Row label="Separación Y"><Expr value={P.dy} onCommit={(v) => setP('dy', v)} /></Row>
      </>)}
      {(d.op === 'cpattern' || d.op === 'rotate' || d.op === 'scale') && pickBtn('Centro')}
      {d.op === 'cpattern' && (<><Row label="Cantidad"><Expr value={P.n} unit="ul" onCommit={(v) => setP('n', v)} /></Row><Row label="Ángulo total"><Expr value={P.angle} unit="deg" onCommit={(v) => setP('angle', v)} /></Row></>)}
      {(d.op === 'move' || d.op === 'copy') && (<><Row label="Δ X"><Expr value={P.dx} onCommit={(v) => setP('dx', v)} /></Row><Row label="Δ Y"><Expr value={P.dy} onCommit={(v) => setP('dy', v)} /></Row></>)}
      {d.op === 'rotate' && <Row label="Ángulo"><Expr value={P.angle} unit="deg" onCommit={(v) => setP('angle', v)} /></Row>}
      {d.op === 'scale' && <Row label="Factor"><Expr value={P.f} unit="ul" onCommit={(v) => setP('f', v)} /></Row>}
      {(d.op === 'rotate' || d.op === 'scale') && <label className="check"><input type="checkbox" checked={P.copy === '1'} onChange={(e) => setP('copy', e.target.checked ? '1' : '0')} />Copiar</label>}
      <Btns onOk={apply} onCancel={() => s.set({ dialog: null, tool: null })} />
    </div>
  );
}
void num;

function PartSummary() {
  const s = useStore();
  const p = s.result?.props;
  const dens = MATERIALS.find((m) => m.name === s.doc.iProperties.material)?.density ?? 1000;
  const f = s.doc.features.find((x) => x.id === s.selFeature);
  const st = f ? s.result?.status[f.id] : undefined;
  return (<>
    {f && (
      <div className="psec">
        <div className="psec-title">{f.name}</div>
        <Row label="Tipo"><span className="ro">{FEATURE_NAMES[f.type]}</span></Row>
        {f.type === 'extrude' && <Row label="Distancia"><span className="ro">{f.distance} · {OP_NAMES[f.op]}</span></Row>}
        {f.type === 'hole' && <Row label="Agujero"><span className="ro">Ø{f.dia}{f.thread ? ` · ${f.thread}` : ''} · {f.through ? 'pasante' : f.depth}</span></Row>}
        {f.type === 'import' && <Row label="Fichero"><span className="ro">{f.fileName}</span></Row>}
        <Err text={st && !st.ok ? st.error : undefined} />
        {f.type !== 'import' && <button className="btn wide" onClick={() => (f.type === 'sketch' ? s.editSketch(f.id) : s.openFeatureDialog(f.type as never, f.id))}>Editar</button>}
      </div>
    )}
    <div className="psec">
      <div className="psec-title">Propiedades físicas</div>
      {p ? (<>
        <Row label="Material"><span className="ro">{s.doc.iProperties.material}</span></Row>
        <Row label="Masa"><span className="ro strong">{fmt(p.volume * 1e-9 * dens, 3)} kg</span></Row>
        <Row label="Volumen"><span className="ro">{fmt(p.volume / 1000, 2)} cm³</span></Row>
        <Row label="Área"><span className="ro">{fmt(p.area / 100, 2)} cm²</span></Row>
        <Row label="Centro de g."><span className="ro mono">{p.cog.map((v) => fmt(v, 1)).join(', ')}</span></Row>
        <Row label="Caja"><span className="ro mono">{[0, 1, 2].map((i) => fmt(p.bbox[1][i] - p.bbox[0][i], 1)).join(' × ')} mm</span></Row>
      </>) : <p className="phelp">Sin sólido todavía. Empieza con <b>Iniciar boceto 2D</b> (S), elige un plano y dibuja un perfil cerrado; después <b>Extrusión</b> (E).</p>}
    </div>
  </>);
}

// =================== ENSAMBLAJE ===================
function JointDialog() {
  const s = useStore();
  const d = s.dialog as { kind: 'joint'; draft: any; step?: number };
  const j = d.draft;
  const ok = j.a && j.b && (j.type !== 'sym' || j.c) && (j.type !== 'width' || (j.c && j.d));
  const occName = (id?: string) => (id === ASM_REF ? 'Ensamblaje' : s.asm.occurrences.find((o) => o.id === id)?.name ?? '—');
  const kindName = (r: any) => (r?.kind === 'axis' ? (r.radius ? `eje Ø${fmt((r.radius ?? 0) * 2, 2)}` : 'eje') : 'cara');
  const lab = (r: any, l?: string) => (r ? l ?? `${occName(r.occ)} · ${kindName(r)}` : '');
  // Geometría de referencia elegible de la lista: origen del ensamblaje, planos de trabajo y origen de cada componente
  const refList: { key: string; group: string; label: string; ref: FaceRef }[] = [
    ...ORIGIN_REFS.map((o) => ({ key: `asm:${o.key}`, group: 'Ensamblaje', label: o.label, ref: o.ref })),
    ...(s.asm.workPlanes ?? []).map((w) => ({ key: `wp:${w.id}`, group: 'Ensamblaje', label: w.name, ref: workPlaneRef(w) })),
    ...s.asm.occurrences.filter((o) => !o.suppressed).flatMap((o) => ORIGIN_REFS.map((r) => ({ key: `${o.id}:${r.key}`, group: o.name, label: `${r.label} (origen)`, ref: { ...r.ref, occ: o.id } }))),
  ];
  const groups = [...new Set(refList.map((r) => r.group))];
  const RefSel = ({ slot, planesOnly }: { slot: 'a' | 'b' | 'c'; planesOnly?: boolean }) => (
    <select className="ref-sel" value="" onChange={(e) => {
      const it = refList.find((r) => r.key === e.target.value); if (!it) return;
      const label = `${it.group} · ${it.label}`;
      const step = slot === 'a' ? 1 : slot === 'b' ? (j.type === 'sym' ? 2 : 0) : 0;
      useStore.setState({ dialog: { ...d, draft: { ...j, [slot]: it.ref, [`${slot}L`]: label, [`${slot}W`]: undefined }, step } as any });
    }}>
      <option value="">o elegir plano/eje de origen…</option>
      {groups.map((g) => <optgroup key={g} label={g}>{refList.filter((r) => r.group === g && (!planesOnly || r.ref.kind !== 'axis')).map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}</optgroup>)}
    </select>
  );
  const help: Record<string, string> = {
    mate: 'Coincidir: caras enfrentadas (normales opuestas) o ejes alineados. Eje con cara: el eje queda sobre el plano.',
    flush: 'Al ras: caras paralelas en el mismo sentido, a la distancia del desfase.',
    angle: 'Ángulo entre las normales de dos caras (o direcciones de dos ejes).',
    tangent: 'Tangente: cara plana y cilíndrica (o dos cilindros) en contacto.',
    insert: 'Insertar: dos ejes (tornillo y taladro) alineados y sus caras extremas coincidentes. Elige cada cilindro cerca del extremo que debe coincidir.',
    perp: 'Perpendicular: las dos caras (normales) o ejes quedan a 90°.',
    sym: 'Simetría: la segunda geometría queda simétrica de la primera respecto al plano elegido (cara, plano de origen o plano de trabajo).',
    rigid: 'Rígida: caras enfrentadas y puntos de selección coincidentes.',
    rot: 'Rotación: el origen es el centro de la cara o el eje del cilindro elegido; B gira alrededor del eje de A (bisagra, eje, rueda).',
    slider: 'Corredera: B se desplaza a lo largo del eje de A sin girar (guía, carro).',
    cyl: 'Cilíndrica: B gira y se desplaza a lo largo del eje de A (pistón, eje en casquillo).',
    planar: 'Planar: B se mueve apoyado en la cara de A (2 traslaciones + giro).',
    ball: 'Bola: los orígenes coinciden y B gira libremente (rótula).',
    width: 'Anchura (centrar): dos caras de un componente y dos del otro; los planos medios coinciden (pieza centrada en una ranura, entre dos pestañas…). El desfase separa los planos medios.',
    cam: 'Leva: 1) la superficie de la leva (cualquier cara curva), 2) el seguidor: rodillo (cara cilíndrica, con su radio) o seguidor plano. El seguidor queda siempre en contacto; combínala con una unión de rotación en la leva y una corredera en el seguidor.',
    path: 'Trayectoria: 1) una arista de un componente (se toman las contiguas tangentes) o una línea de esqueleto (se toman las unidas), 2) el punto de B que la sigue (centro de una cara, eje o ePoint). Con «Conducir» la posición se fija en mm desde el inicio.',
  };
  const applyJoint = () => {
    if (j.a.occ === j.b.occ) { s.notify('Elige geometría de dos componentes distintos', 'error'); return false; }
    if (j.epMode) {
      const fx = (id: string) => !!s.asm.occurrences.find((o) => o.id === id)?.grounded;
      if (fx(j.a.occ) && fx(j.b.occ)) { s.notify('Los dos componentes están fijos: libera uno para que pueda moverse', 'error'); return false; }
      const ea = occEPoints(j.a.occ).find((e) => e.id === j.aEp), eb = occEPoints(j.b.occ).find((e) => e.id === j.bEp);
      if (!ea || !eb) { s.notify('ePoint no encontrado', 'error'); return false; }
      let joint!: Joint;
      s.commitAsm((a) => { const ga = !!a.occurrences.find((o) => o.id === j.a.occ)?.grounded; if (ga) preAlign(a, j.b.occ, eb, j.a.occ, ea); else preAlign(a, j.a.occ, ea, j.b.occ, eb); joint = epJoint(a, j.a.occ, ea, j.b.occ, eb, (p0) => uid(p0)); if (j.offset && j.offset !== '0' && j.offset !== '0 mm') joint.offset = j.offset; a.joints.push(joint); });
      const ev0 = (x: string) => { try { return makeEval([])(x); } catch { return NaN; } };
      const err = solveAssembly(normalizeAsm(useStore.getState().asm, docGetter(useStore.getState()), ev0), ev0).errors[joint.id];
      if (err) s.notify(`${joint.name}: ${err}`, 'error'); else s.notify(`${joint.name} (${JOINT_NAMES[joint.type]}) aplicada`);
      return true;
    }
    if (j.type === 'insert' && (j.a.kind !== 'axis' || j.b.kind !== 'axis')) { s.notify('Insertar necesita dos caras cilíndricas (eje del tornillo y del taladro)', 'error'); return false; }
    if (j.type === 'tangent' && j.a.kind !== 'axis' && j.b.kind !== 'axis') { s.notify('Tangente necesita al menos una cara cilíndrica', 'error'); return false; }
    if (j.type === 'flush' && (j.a.kind === 'axis' || j.b.kind === 'axis')) { s.notify('Al ras se aplica a caras planas', 'error'); return false; }
    const fixed = (id: string) => id === ASM_REF || !!s.asm.occurrences.find((o) => o.id === id)?.grounded;
    const ga = fixed(j.a.occ), gb = fixed(j.b.occ);
    if (j.type === 'width' || j.type === 'cam' || j.type === 'path') {
      if (ga && gb && (j.type !== 'width' || (fixed(j.c.occ) && fixed(j.d.occ)))) { s.notify('Las dos geometrías son fijas: libera un componente para que pueda moverse', 'error'); return false; }
      if (j.type === 'cam' && !j.a.pts) { s.notify('Leva: elige primero la superficie de la leva', 'error'); return false; }
      if (j.type === 'path' && !j.a.seg) { s.notify('Trayectoria: elige primero una arista o línea de esqueleto', 'error'); return false; }
      const joint: Joint = { id: j.id, name: j.name, type: j.type, a: j.a, b: j.b, c: j.type === 'width' ? j.c : undefined, d: j.type === 'width' ? j.d : undefined, offset: j.offset, angle: j.angle, lock: j.type === 'path' && j.lock ? true : undefined };
      s.commitAsm((a) => { a.joints.push(joint); });
      const ev1 = (x: string) => { try { return makeEval([])(x); } catch { return NaN; } };
      const err = solveAssembly(normalizeAsm(useStore.getState().asm, docGetter(useStore.getState()), ev1), ev1).errors[joint.id];
      if (err) s.notify(`${joint.name}: ${err}`, 'error'); else s.notify(`${joint.name} (${JOINT_NAMES[joint.type]}) aplicada`);
      return true;
    }
    if (ga && gb) { s.notify('Las dos geometrías son fijas (componentes fijos u origen del ensamblaje): libera un componente para que pueda moverse', 'error'); return false; }
    if (j.type === 'sym' && j.c?.kind === 'axis') { s.notify('El plano de simetría debe ser plano', 'error'); return false; }
    // Se mueve siempre el componente libre: si B está fijo se intercambian A y B
    const [A, B] = gb && !ga ? [j.b, j.a] : [j.a, j.b];
    const useLim = (j.type === 'rot' || j.type === 'slider') || (j.lim && (j.type === 'mate' || j.type === 'flush' || j.type === 'angle'));
    const joint: Joint = { id: j.id, name: j.name, type: j.type, a: A, b: B, c: j.type === 'sym' ? j.c : undefined, offset: j.offset, angle: j.angle, aligned: j.type === 'insert' ? !!j.aligned : undefined, lock: j.lock || undefined, min: useLim ? j.min || undefined : undefined, max: useLim ? j.max || undefined : undefined };
    s.commitAsm((a) => { a.joints.push(joint); });
    const err = solveAssembly(normalizeAsm(useStore.getState().asm, docGetter(useStore.getState()), (x) => { try { return makeEval([])(x); } catch { return NaN; } }), (x) => { try { return makeEval([])(x); } catch { return NaN; } }).errors[joint.id];
    if (err) s.notify(`${joint.name}: ${err}`, 'error'); else s.notify(`${joint.name} (${JOINT_NAMES[joint.type] ?? joint.type}) aplicada`);
    return true;
  };
  return (
    <div className="fdlg">
      <Head icon="constraint3d" name={j.name} onName={(v) => s.updateDraft({ name: v })} />
      <div className="jt-grid">
        {([['mate', 'Coincidir', 'constraint3d'], ['flush', 'Al ras', 'joint'], ['angle', 'Ángulo', 'angle3d'], ['perp', 'Perpendicular', 'c_perpendicular'], ['tangent', 'Tangente', 'c_tangent'], ['insert', 'Insertar', 'insert3d'], ['sym', 'Simetría', 'mirror'], ['rigid', 'Rígida', 'ground']] as const).map(([t, l, ic]) => (
          <button key={t} className={`jt ${j.type === t && !j.epMode ? 'on' : ''}`} onClick={() => (j.epMode ? useStore.setState({ dialog: { ...d, draft: { ...j, epMode: false, type: t, a: undefined, b: undefined, aL: undefined, bL: undefined }, step: 0 } as never }) : s.updateDraft({ type: t }))}><Icon name={ic} size={20} />{l}</button>
        ))}
      </div>
      <div className="plabel">Avanzadas</div>
      <div className="jt-grid">
        {([['width', 'Anchura', 'c_symmetric'], ['cam', 'Leva', 'circle'], ['path', 'Trayectoria', 'sweep']] as const).map(([t, l, ic]) => (
          <button key={t} data-jt={t} className={`jt ${j.type === t && !j.epMode ? 'on' : ''}`} onClick={() => useStore.setState({ dialog: { ...d, draft: { ...j, epMode: false, type: t, a: undefined, b: undefined, c: undefined, d: undefined, aL: undefined, bL: undefined, cL: undefined, dL: undefined, aW: undefined }, step: 0 } as never })}><Icon name={ic} size={20} />{l}</button>
        ))}
      </div>
      <div className="plabel">ePoints</div>
      <div className="jt-grid">
        <button className={`jt ${j.epMode ? 'on' : ''}`} title="Une un ePoint de un componente con un ePoint de otro (coincidir o insertar según su tipo)" onClick={() => useStore.setState({ dialog: { ...d, draft: { ...j, epMode: true, a: undefined, b: undefined, aL: undefined, bL: undefined, aW: undefined, bW: undefined, type: 'mate' }, step: 0 } as never })}><Icon name="epoint" size={20} />ePoint – ePoint</button>
      </div>
      <div className="plabel">Uniones (origen + eje)</div>
      <div className="jt-grid">
        {([['rot', 'Rotación', 'rotate2d'], ['slider', 'Corredera', 'move'], ['cyl', 'Cilíndrica', 'insert3d'], ['planar', 'Planar', 'smface'], ['ball', 'Bola', 'circle']] as const).map(([t, l, ic]) => (
          <button key={t} className={`jt ${j.type === t && !j.epMode ? 'on' : ''}`} onClick={() => (j.epMode ? useStore.setState({ dialog: { ...d, draft: { ...j, epMode: false, type: t, a: undefined, b: undefined, aL: undefined, bL: undefined }, step: 0 } as never }) : s.updateDraft({ type: t }))}><Icon name={ic} size={20} />{l}</button>
        ))}
      </div>
      {JOINT_DOF[j.type as keyof typeof JOINT_DOF] && <div className="pick-info">Movimiento libre: <b>{JOINT_DOF[j.type as keyof typeof JOINT_DOF]}</b></div>}
      {j.type === 'width' && !j.epMode ? <Steps current={d.step ?? 0} items={[
        [`1: ${j.a ? lab(j.a, j.aL) : 'cara 1 del componente A'}`, !!j.a], [`2: ${j.c ? lab(j.c, j.cL) : 'cara 2 del componente A'}`, !!j.c],
        [`3: ${j.b ? lab(j.b, j.bL) : 'cara 1 del componente B'}`, !!j.b], [`4: ${j.d ? lab(j.d, j.dL) : 'cara 2 del componente B'}`, !!j.d]]} /> :
      <Steps current={d.step ?? 0} items={[
        [`1: ${j.a ? lab(j.a, j.aL) : j.epMode ? 'ePoint de un componente' : j.type === 'cam' ? 'superficie de la leva' : j.type === 'path' ? 'arista o línea de esqueleto' : 'cara, eje o plano'}`, !!j.a],
        [`2: ${j.b ? lab(j.b, j.bL) : j.epMode ? 'ePoint de otro componente' : 'cara, eje o plano'}`, !!j.b],
        ...(j.type === 'sym' ? [[`Plano de simetría: ${j.c ? lab(j.c, j.cL) : 'elegir'}`, !!j.c] as [string, boolean]] : []),
      ]} />}
      {j.epMode ? (<>
        {(['a', 'b'] as const).map((sl, i) => (
          <Row key={sl} label={`ePoint ${i + 1}`}>
            <select value={j[sl] ? `${j[sl].occ}|${j[`${sl}Ep`]}` : ''} onChange={(e) => { const [o, id] = e.target.value.split('|'); if (o) setJointEPoint(o, id, sl); }}>
              <option value="">elegir…</option>
              {s.asm.occurrences.filter((o) => !o.suppressed && o.id !== j[sl === 'a' ? 'b' : 'a']?.occ).map((o) => { const eps = occEPoints(o.id); return eps.length ? (
                <optgroup key={o.id} label={o.name + (o.grounded ? ' (fijo)' : '')}>{eps.map((e) => <option key={e.id} value={`${o.id}|${e.id}`}>{e.name} · {EP_KIND_NAMES[e.kind]}{e.isDefault ? ' (inserción)' : ''}</option>)}</optgroup>) : null; })}
            </select>
          </Row>))}
      </>) : <div className="ref-row"><RefSel slot={(d.step ?? 0) === 0 ? 'a' : (d.step ?? 0) === 1 ? 'b' : 'c'} planesOnly={(d.step ?? 0) === 2} /></div>}
      {j.type !== 'angle' && j.type !== 'perp' && j.type !== 'sym' && j.type !== 'rot' && j.type !== 'ball' && j.type !== 'cyl' && j.type !== 'path' && !(j.lim && (j.type === 'mate' || j.type === 'flush')) && <Row label="Desfase"><Expr value={j.offset} onCommit={(v) => s.updateDraft({ offset: v })} /></Row>}
      {(j.type === 'mate' || j.type === 'flush' || j.type === 'angle') && !j.epMode && (<>
        <label className="check" title="La distancia (o el ángulo) queda libre entre un mínimo y un máximo: se puede arrastrar dentro de ese recorrido"><input type="checkbox" checked={!!j.lim} onChange={(e) => s.updateDraft({ lim: e.target.checked })} />Límites de recorrido</label>
        {j.lim && (<>
          <Row label="Mínimo"><input value={j.min ?? ''} placeholder={j.type === 'angle' ? 'p. ej. 0 deg' : 'p. ej. 0 mm'} onChange={(e) => s.updateDraft({ min: e.target.value || undefined })} onKeyDown={(e) => e.stopPropagation()} /></Row>
          <Row label="Máximo"><input value={j.max ?? ''} placeholder={j.type === 'angle' ? 'p. ej. 90 deg' : 'p. ej. 50 mm'} onChange={(e) => s.updateDraft({ max: e.target.value || undefined })} onKeyDown={(e) => e.stopPropagation()} /></Row>
        </>)}
      </>)}
      {j.type === 'path' && (<>
        <label className="check"><input type="checkbox" checked={!!j.lock} onChange={(e) => s.updateDraft({ lock: e.target.checked })} />Conducir: fijar la posición en la trayectoria</label>
        {j.lock && <Row label="Posición (desde el inicio)"><Expr value={j.offset || '0 mm'} onCommit={(v) => s.updateDraft({ offset: v })} /></Row>}
        {j.a?.seg && <div className="pick-info">Longitud de la trayectoria: {fmt(pathLength(j.a.seg), 1)} mm</div>}
      </>)}
      {(j.type === 'rot' || j.type === 'slider') && (<>
        <label className="check"><input type="checkbox" checked={!!j.lock} onChange={(e) => s.updateDraft({ lock: e.target.checked })} />Bloquear {j.type === 'rot' ? 'ángulo' : 'posición'}</label>
        {j.lock && j.type === 'rot' && <Row label="Ángulo"><Expr value={j.angle || '0 deg'} unit="deg" onCommit={(v) => s.updateDraft({ angle: v })} /></Row>}
        {j.lock && j.type === 'slider' && <Row label="Posición"><Expr value={j.offset || '0 mm'} onCommit={(v) => s.updateDraft({ offset: v })} /></Row>}
        {!j.lock && (<>
          <Row label="Límite mín."><input value={j.min ?? ''} placeholder={j.type === 'rot' ? 'p. ej. -90 deg' : 'p. ej. 0 mm'} onChange={(e) => s.updateDraft({ min: e.target.value || undefined })} onKeyDown={(e) => e.stopPropagation()} /></Row>
          <Row label="Límite máx."><input value={j.max ?? ''} placeholder={j.type === 'rot' ? 'p. ej. 90 deg' : 'p. ej. 100 mm'} onChange={(e) => s.updateDraft({ max: e.target.value || undefined })} onKeyDown={(e) => e.stopPropagation()} /></Row>
        </>)}
      </>)}
      {j.type === 'angle' && !j.lim && <Row label="Ángulo"><Expr value={j.angle} unit="deg" onCommit={(v) => s.updateDraft({ angle: v })} /></Row>}
      {j.type === 'insert' && <Row label="Solución"><Seg value={j.aligned ? 'al' : 'op'} onChange={(v) => s.updateDraft({ aligned: v === 'al' })} options={[['al', 'Alineada'], ['op', 'Opuesta']]} /></Row>}
      <p className="phelp">{j.epMode ? 'ePoint – ePoint: elige un ePoint de cada pieza (en las listas o clic en los ePoints del visor). Dos de inserción se insertan (ejes alineados y bocas coincidentes); en otro caso coinciden punto y dirección. Se mueve el componente libre.' : help[j.type]}</p>
      {ok && <p className="phelp">Vista previa en el visor. <b>Aplicar</b> crea la restricción y deja el comando abierto para la siguiente.</p>}
      <Btns okDisabled={!ok} onOk={() => { if (applyJoint()) s.closeDialog(); }} onPlus={ok ? () => { if (applyJoint()) { const n = useStore.getState().asm.joints.length + 1; useStore.setState({ dialog: { ...d, draft: { ...j, id: uid('j'), name: `Unión${n}`, a: undefined, b: undefined, c: undefined, d: undefined, aW: undefined, bW: undefined, aL: undefined, bL: undefined, cL: undefined, dL: undefined }, step: 0 }, tool: 'asmFace' }); } } : undefined} onCancel={s.closeDialog} />
    </div>
  );
}

/** Plano de trabajo (auxiliar) del ensamblaje: desfase de un plano de origen o de una cara, con giro opcional. */
function AsmWpDialog() {
  const s = useStore();
  const d = s.dialog as { kind: 'asmwp'; draft: any };
  const k = d.draft;
  const ev = (x: string) => { try { return makeEval([])(x); } catch { return NaN; } };
  const base = k.base === 'face' && k.face ? k.face : (() => { const o = ORIGIN_REFS.find((r) => r.key === (k.base === 'face' ? 'XY' : k.base))!.ref; return { origin: o.point, normal: o.normal, xdir: o.xdir! }; })();
  const off = ev(k.offset || '0'), ang = (ev(k.angle || '0') * Math.PI) / 180;
  const ok = isFinite(off) && isFinite(ang) && (k.base !== 'face' || k.face);
  const make = () => {
    const n = v3.norm(base.normal), x0 = v3.norm(base.xdir), y0 = v3.cross(n, x0);
    // giro alrededor del eje X del plano base (charnela)
    const nn = v3.add(v3.mul(n, Math.cos(ang)), v3.mul(y0, -Math.sin(ang)));
    return { id: k.id, name: k.name, origin: v3.add(base.origin, v3.mul(n, off)), normal: v3.norm(nn), xdir: x0 };
  };
  return (
    <div className="fdlg">
      <Head icon="workplane" name={k.name} onName={(v) => s.updateDraft({ name: v })} />
      <Row label="Base"><select value={k.base} onChange={(e) => s.updateDraft({ base: e.target.value })}>
        <option value="XY">Plano XY del ensamblaje</option><option value="XZ">Plano XZ del ensamblaje</option><option value="YZ">Plano YZ del ensamblaje</option>
        <option value="face">Cara de un componente (clic en el visor)</option></select></Row>
      {k.base === 'face' && <div className="pick-info">{k.face ? k.faceLabel : 'Haz clic en una cara plana'}</div>}
      <Row label="Desfase"><Expr value={k.offset} onCommit={(v) => s.updateDraft({ offset: v })} /></Row>
      <Row label="Giro (eje X del plano)"><Expr value={k.angle} unit="deg" onCommit={(v) => s.updateDraft({ angle: v })} /></Row>
      <p className="phelp">Plano auxiliar fijo del ensamblaje para restringir componentes (Al ras, Coincidir, Simetría…).</p>
      <Btns okDisabled={!ok} onOk={() => { const w = make(); s.commitAsm((a) => { (a.workPlanes ??= []).push(w); }); s.closeDialog(); s.notify(`${w.name} creado`); }} onCancel={s.closeDialog} />
    </div>
  );
}

function SkelDialog() {
  const s = useStore();
  const d = s.dialog as { kind: 'skel'; draft: any; step?: number };
  const k = d.draft;
  const coord = (p: V3 | undefined, key: 'a' | 'b') => (
    <div className="prow3">
      <span className="plabel">{key === 'a' ? 'Inicio' : 'Fin'}</span>
      {[0, 1, 2].map((i) => <input key={i} className="num-in" value={p ? String(p[i]) : ''} placeholder={'XYZ'[i]}
        onChange={(e) => { const v = Number(e.target.value.replace(',', '.')); const n: V3 = p ? [...p] as V3 : [0, 0, 0]; if (isFinite(v)) n[i] = v; s.updateDraft({ [key]: n }); }} />)}
    </div>
  );
  const ok = k.a && k.b && v3.len(v3.sub(k.a, k.b)) > 1e-6;
  return (
    <div className="fdlg">
      <Head icon="skel" name="Línea de esqueleto" />
      <Steps current={d.step ?? 0} items={[['Punto inicial', !!k.a], ['Punto final', !!k.b]]} />
      {coord(k.a, 'a')}{coord(k.b, 'b')}
      {k.a && <div className="prow3"><span className="plabel">Relativo</span>{[0, 1, 2].map((i) => <input key={i} className="num-in" placeholder={'Δ' + 'XYZ'[i]}
        onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') { const v = Number((e.target as HTMLInputElement).value.replace(',', '.')); if (isFinite(v)) { const n: V3 = [...k.a] as V3; n[i] += v; s.updateDraft({ b: n }); } } }} />)}</div>}
      {k.a && <div className="chips">{([['+X', 0, 1], ['−X', 0, -1], ['+Y', 1, 1], ['−Y', 1, -1], ['+Z', 2, 1], ['−Z', 2, -1]] as const).map(([l, i, sg]) => <button key={l} className="chip" title={`Fin a ${k.len ?? 1000} mm en ${l}`} onClick={() => { const n: V3 = [...k.a] as V3; n[i] += sg * (k.len ?? 1000); s.updateDraft({ b: n }); }}>{l}</button>)}
        <input className="num-in" style={{ width: 70 }} value={k.len ?? 1000} onChange={(e) => s.updateDraft({ len: Number(e.target.value) || 1000 })} onKeyDown={(e) => e.stopPropagation()} title="Longitud para los botones de dirección (mm)" /></div>}
      {ok && <div className="pick-info">Longitud {fmt(v3.len(v3.sub(k.b, k.a)), 1)} mm</div>}
      <p className="phelp">Clic en vértices de componentes o extremos de líneas, escribe las coordenadas (mm), un desplazamiento relativo (Intro) o usa los botones de dirección. Tras aceptar, la siguiente línea empieza en el punto final. Para una derivación, empieza la línea en un punto de otra línea.</p>
      <Btns okLabel="Añadir línea" okDisabled={!ok} onOk={() => {
        s.commitAsm((a) => { a.skeleton.push({ id: k.id, a: k.a, b: k.b }); });
        useStore.setState({ dialog: { kind: 'skel', draft: { id: 'k' + Date.now().toString(36), a: k.b, len: k.len }, step: 1 }, tool: 'skelPoint' });
      }} onCancel={s.closeDialog} />
    </div>
  );
}

function ProfileSelect({ family, size, onChange }: { family: string; size: string; onChange: (f: string, s: string) => void }) {
  const fam = PROFILES.find((p) => p.id === family) ?? PROFILES[0];
  return (<>
    <Row label="Familia"><select value={family} onChange={(e) => { const f = PROFILES.find((p) => p.id === e.target.value)!; onChange(f.id, Object.keys(f.sizes)[Math.min(3, Object.keys(f.sizes).length - 1)]); }}>
      {PROFILES.map((p) => <option key={p.id} value={p.id}>{p.name} · {p.standard}</option>)}
    </select></Row>
    <Row label="Tamaño"><select value={size} onChange={(e) => onChange(family, e.target.value)}>{Object.keys(fam.sizes).map((z) => <option key={z}>{z}</option>)}</select></Row>
  </>);
}

function FrameDialog() {
  const s = useStore();
  const d = (s.dialog as { draft: any }).draft;
  return (
    <div className="fdlg">
      <Head icon="frame" name="Insertar perfil" />
      <ProfileSelect family={d.family} size={d.size} onChange={(f, z) => s.updateDraft({ family: f, size: z })} />
      <Row label="Material"><select value={d.material} onChange={(e) => s.updateDraft({ material: e.target.value })}>{MATERIALS.slice(0, 6).map((m) => <option key={m.name}>{m.name}</option>)}</select></Row>
      <Row label="Giro"><Expr value={d.rot} unit="deg" onCommit={(v) => s.updateDraft({ rot: v })} /></Row>
      <Row label="Desfase X"><Expr value={d.offX} onCommit={(v) => s.updateDraft({ offX: v })} /></Row>
      <Row label="Desfase Y"><Expr value={d.offY} onCommit={(v) => s.updateDraft({ offY: v })} /></Row>
      <label className="check"><input type="checkbox" checked={d.autoMiter} onChange={(e) => s.updateDraft({ autoMiter: e.target.checked })} />Inglete automático en esquinas</label>
      <div className="pick-info"><b>{d.lines.length}</b> línea(s) seleccionada(s){d.lines.length > 0 && <button className="link" onClick={() => s.updateDraft({ lines: [] })}>Borrar</button>}</div>
      <p className="phelp">Elige líneas del esqueleto del ensamblaje o líneas de bocetos de una pieza esqueleto colocada. El perfil se centra en la línea; usa el desfase para apoyarlo.</p>
      <Btns okDisabled={!d.lines.length} onOk={() => asmActions.applyFrame(d)} onCancel={s.closeDialog} />
    </div>
  );
}

function EndDialog() {
  const s = useStore();
  const d = (s.dialog as { draft: any }).draft;
  const nm = (id: string) => s.asm.frames.find((m) => m.id === id)?.name ?? '—';
  return (
    <div className="fdlg">
      <Head icon={d.type === 'miter' ? 'miter' : 'trim'} name={d.type === 'miter' ? 'Inglete' : 'Recortar / alargar a barra'} />
      <Row label="Tipo"><Seg value={d.type} onChange={(v) => s.updateDraft({ type: v })} options={[['miter', 'Inglete'], ['trim', 'Recortar']]} /></Row>
      <Steps current={d.member ? 1 : 0} items={[[`Barra: ${d.member ? nm(d.member) : 'elegir'}`, !!d.member], [`${d.type === 'miter' ? 'Otra barra' : 'Barra de referencia'}: ${d.target ? nm(d.target) : 'elegir'}`, !!d.target]]} />
      <Row label="Holgura"><Expr value={d.gap} onCommit={(v) => s.updateDraft({ gap: v })} /></Row>
      <p className="phelp">{d.type === 'miter' ? 'Corta ambas barras por el plano bisector de su extremo común.' : 'Ajusta el extremo de la barra a la cara más próxima de la de referencia (unión en T).'}</p>
      <Btns okLabel="Aplicar" okDisabled={!d.member || !d.target} onOk={() => asmActions.applyEnd(d)} onCancel={s.closeDialog} />
    </div>
  );
}

function WeldDialog() {
  const s = useStore();
  const dl = s.dialog as { draft: any; step?: number };
  const d = dl.draft;
  const geo = useMemo(() => {
    if (!d.fA || !d.fB) return null;
    try { return { ok: weldFromFaces(d.fA.normalW, d.fA.vertsW, d.fB.normalW, d.fB.vertsW) } as const; } catch (e) { return { err: (e as Error).message } as const; }
  }, [d.fA, d.fB]);
  const g = geo && 'ok' in geo ? geo.ok : null;
  const L = g ? v3.len(v3.sub(g.p1, g.p0)) : 0;
  let a = 0; try { a = makeEval([])(d.throat); } catch { /* */ }
  return (
    <div className="fdlg">
      <Head icon="weld" name="Cordón en ángulo" />
      <Steps current={dl.step ?? 0} items={[['Primera cara', !!d.fA], ['Segunda cara', !!d.fB]]} />
      <Row label="Garganta a"><Expr value={d.throat} onCommit={(v) => s.updateDraft({ throat: v })} /></Row>
      <Row label="Proceso"><select value={d.process} onChange={(e) => s.updateDraft({ process: e.target.value })}>
        <option value="135">135 · MAG</option><option value="131">131 · MIG</option><option value="141">141 · TIG</option><option value="111">111 · electrodo</option>
      </select></Row>
      <Err text={geo && 'err' in geo ? geo.err : undefined} />
      {g && <div className="weld-sym"><b>a{fmt(a, 1)} ⊿ {fmt(L, 0)}</b><span>ISO 2553 · lado del rincón · z = {fmt(a * Math.SQRT2, 1)} mm · {fmt(0.5 * 2 * a * a * L * 7850e-9, 3)} kg aporte</span></div>}
      <Btns okDisabled={!g} onOk={() => {
        const n = s.asm.welds.length + 1;
        s.commitAsm((as) => { as.welds.push({ id: 'w' + Date.now().toString(36), name: `Cordón ${n}`, throat: d.throat, process: d.process, p0: g!.p0, p1: g!.p1, dA: g!.dA, dB: g!.dB }); });
        useStore.setState({ dialog: { kind: 'weld', draft: { throat: d.throat, process: d.process }, step: 0 }, tool: 'weldFace' });
      }} onCancel={s.closeDialog} />
    </div>
  );
}

function BoltDialog() {
  const s = useStore();
  const dl = s.dialog as { draft: any; editId?: string };
  const g = dl.draft;
  const [tab, setTab] = useState<'design' | 'calc'>('design');
  const up = (p: Record<string, unknown>) => s.updateDraft(p);
  const upC = (p: Record<string, unknown>) => s.updateDraft({ calc: { ...g.calc, ...p } });
  const num = (x: string) => { try { return makeEval([])(x); } catch { return NaN; } };
  const n = Math.max(1, Math.round(num(g.n1))) * Math.max(1, Math.round(num(g.n2)));
  const L = boltLength(g.size, num(g.grip) || 0, g.washers, g.nut);
  const placed = v3.len(g.origin) > 0 || dl.editId;
  const res = checkBolts({ size: g.size, grade: g.grade, nBolts: n, FvEd: Number(g.calc.FvEd) || 0, FtEd: Number(g.calc.FtEd) || 0, planes: Number(g.calc.planes) || 1, threadInShear: g.calc.threadInShear,
    steel: g.calc.steel, tmin: Number(g.calc.tmin) || 1, e1: Number(g.calc.e1) || 0, e2: Number(g.calc.e2) || 0, p1: num(g.n1) > 1 ? num(g.p1) : 0, p2: num(g.n2) > 1 ? num(g.p2) : 0 });
  const rotU = (deg: number) => { const d = v3.norm(g.dir); up({ u: q.rotate(q.axisAngle(d, (deg * Math.PI) / 180), g.u) }); };
  return (
    <div className="fdlg">
      <Head icon="bolt" name={g.name} onName={(v) => up({ name: v })} />
      <div className="seg tabs-seg"><button className={tab === 'design' ? 'on' : ''} onClick={() => setTab('design')}>Diseño</button><button className={tab === 'calc' ? 'on' : ''} onClick={() => setTab('calc')}>Cálculo EN 1993-1-8</button></div>
      {tab === 'design' ? (<>
        <div className="pick-info">{placed ? <>Cara de inicio elegida · apriete {g.grip} mm</> : 'Clic en la cara donde apoya la cabeza'}</div>
        <Row label="Métrica"><select value={g.size} onChange={(e) => up({ size: e.target.value })}>{Object.keys(BOLTS).map((m) => <option key={m}>{m}</option>)}</select></Row>
        <Row label="Clase"><select value={g.grade} onChange={(e) => up({ grade: e.target.value })}>{Object.keys(BOLT_GRADES).map((m) => <option key={m}>{m}</option>)}</select></Row>
        <Row label="Filas × sep."><span className="pair"><Expr value={g.n1} unit="ul" onCommit={(v) => up({ n1: v })} /><Expr value={g.p1} onCommit={(v) => up({ p1: v })} /></span></Row>
        <Row label="Columnas × sep."><span className="pair"><Expr value={g.n2} unit="ul" onCommit={(v) => up({ n2: v })} /><Expr value={g.p2} onCommit={(v) => up({ p2: v })} /></span></Row>
        <Row label="Dirección filas"><span className="pair"><button className="btn" onClick={() => rotU(90)}>Girar 90°</button><button className="btn" onClick={() => rotU(180)}>Invertir</button></span></Row>
        <Row label="Apriete"><Expr value={g.grip} onCommit={(v) => up({ grip: v })} /></Row>
        <Row label="Arandelas"><Seg value={String(g.washers)} onChange={(v) => up({ washers: Number(v) })} options={[['0', 'Ninguna'], ['1', 'Cabeza'], ['2', 'Ambas']]} /></Row>
        <label className="check"><input type="checkbox" checked={g.nut} onChange={(e) => up({ nut: e.target.checked })} />Tuerca ISO 4032</label>
        <label className="check"><input type="checkbox" checked={g.cutHoles} onChange={(e) => up({ cutHoles: e.target.checked })} />Taladrar los componentes (Ø{BOLTS[g.size].d0} mm, EN 1090-2)</label>
        <div className="pick-info">{n} × ISO 4017 {g.size}×{L} {g.grade}{g.nut ? ' + ISO 4032' : ''}{g.washers ? ` + ${g.washers}× ISO 7089` : ''}</div>
      </>) : (<>
        <Row label="Fv,Ed total"><span className="pair"><input className="num-in" value={g.calc.FvEd} onChange={(e) => upC({ FvEd: e.target.value })} /><span className="unit">kN</span></span></Row>
        <Row label="Ft,Ed total"><span className="pair"><input className="num-in" value={g.calc.FtEd} onChange={(e) => upC({ FtEd: e.target.value })} /><span className="unit">kN</span></span></Row>
        <Row label="Planos de corte"><Seg value={String(g.calc.planes)} onChange={(v) => upC({ planes: v })} options={[['1', '1'], ['2', '2']]} /></Row>
        <label className="check"><input type="checkbox" checked={g.calc.threadInShear} onChange={(e) => upC({ threadInShear: e.target.checked })} />Rosca en el plano de corte</label>
        <Row label="Acero chapa"><Seg value={g.calc.steel} onChange={(v) => upC({ steel: v })} options={[['S235', 'S235'], ['S275', 'S275'], ['S355', 'S355']]} /></Row>
        <Row label="t mín."><span className="pair"><input className="num-in" value={g.calc.tmin} onChange={(e) => upC({ tmin: e.target.value })} /><span className="unit">mm</span></span></Row>
        <Row label="e1 / e2"><span className="pair"><input className="num-in" value={g.calc.e1} onChange={(e) => upC({ e1: e.target.value })} /><input className="num-in" value={g.calc.e2} onChange={(e) => upC({ e2: e.target.value })} /><span className="unit">mm</span></span></Row>
        <table className="calc">
          <tbody>{res.rows.map((r, i) => (
            <tr key={i} title={r.formula}>
              <td>{r.label}</td><td className="num">{fmt(r.value, 2)} {r.unit !== '—' ? r.unit : ''}</td>
              <td className="num">{r.util !== undefined ? <span className={`util ${r.util > 1 ? 'bad' : r.util > 0.85 ? 'warn' : 'ok'}`}>{fmt(r.util * 100, 0)} %</span> : ''}</td>
            </tr>
          ))}</tbody>
        </table>
        <div className={`verdict ${res.ok ? 'ok' : 'bad'}`}>{res.ok ? 'Cumple' : 'No cumple'} · aprovechamiento máx. {fmt(res.maxUtil * 100, 0)} %</div>
        {res.warnings.map((w, i) => <div key={i} className="fdlg-err warn"><Icon name="error" size={14} />{w}</div>)}
        <p className="phelp">γM2 = 1,25. Aplastamiento calculado para el tornillo de borde. Pasa el ratón por cada fila para ver la fórmula.</p>
      </>)}
      <Btns okDisabled={!placed} onOk={() => s.applyDialog(true)} onCancel={s.closeDialog} />
    </div>
  );
}

function SelectionPanel() {
  const s = useStore();
  const id = s.selItem;
  const o = s.asm.occurrences.find((x) => x.id === id);
  const m = s.asm.frames.find((x) => x.id === id);
  const w = s.asm.welds.find((x) => x.id === id);
  const b = s.asm.bolts.find((x) => x.id === id);
  const errs = s.asmResult?.errors ?? {};
  const upM = (p: Record<string, unknown>) => s.commitAsm((a) => { Object.assign(a.frames.find((x) => x.id === id)!, p); });
  if (o) {
    const xf = s.asmResult?.xf[o.id] ?? o.xf;
    const setPos = (i: number, v: number) => s.commitAsm((a) => { const t = a.occurrences.find((x) => x.id === id)!; const p: V3 = [...xf.pos] as V3; p[i] = v; t.xf = { pos: p, quat: xf.quat }; });
    const r = s.asmResult?.parts[o.part];
    const doc = s.docData(o.part) as PartDoc | null;
    const dens = MATERIALS.find((x) => x.name === doc?.iProperties.material)?.density ?? 7850;
    return (
      <div className="psec">
        <div className="psec-title">{o.name}</div>
        <Row label="Pieza"><span className="ro">{s.docs.find((d) => d.id === o.part)?.fileName}</span></Row>
        {r?.props && <Row label="Masa"><span className="ro">{fmt(r.props.volume * 1e-9 * dens, 3)} kg</span></Row>}
        <div className="prow3"><span className="plabel">Posición</span>{[0, 1, 2].map((i) => <NumIn key={i} value={xf.pos[i]} onCommit={(v) => setPos(i, v)} disabled={o.grounded} />)}</div>
        <RotateBox occ={o.id} compact />
        <label className="check"><input type="checkbox" checked={!!o.grounded} onChange={() => s.commitAsm((a) => { const t = a.occurrences.find((x) => x.id === id)!; t.grounded = !t.grounded; })} />Fijo</label>
        <button className="btn wide" onClick={() => s.open({ kind: 'occprops', occ: o.id })}>Propiedades y cotas…</button>
        <button className="btn wide" onClick={() => s.activate(o.part)}>Abrir pieza</button>
      </div>
    );
  }
  if (m) {
    const res = s.asmResult?.members.find((x) => x.id === id);
    return (
      <div className="psec">
        <div className="psec-title">{m.name}</div>
        <ProfileSelect family={m.family} size={m.size} onChange={(f, z) => upM({ family: f, size: z, name: `${profileLabel(f, z)}` })} />
        <Row label="Material"><select value={m.material} onChange={(e) => upM({ material: e.target.value })}>{MATERIALS.slice(0, 6).map((x) => <option key={x.name}>{x.name}</option>)}</select></Row>
        <Row label="Giro"><Expr value={m.rot} unit="deg" onCommit={(v) => upM({ rot: v })} /></Row>
        <Row label="Desfase X"><Expr value={m.offX} onCommit={(v) => upM({ offX: v })} /></Row>
        <Row label="Desfase Y"><Expr value={m.offY} onCommit={(v) => upM({ offY: v })} /></Row>
        <label className="check"><input type="checkbox" checked={!!m.mirror} onChange={(e) => upM({ mirror: e.target.checked })} />Simetría del perfil</label>
        {res && <Row label="Long. corte"><span className="ro strong">{fmt(res.length, 1)} mm</span></Row>}
        {res && <Row label="Cortes"><span className="ro">{res.cutAngles.map((a) => (a > 0.05 ? `${fmt(a, 1)}°` : 'recto')).join(' / ')}</span></Row>}
        {m.ends.map((e, i) => <Row key={i} label={`Extremo ${i + 1}`}><span className="ro">{e.type === 'none' ? 'Recto' : e.type === 'miter' ? 'Inglete' : 'Recortado'}{e.other ? ` · ${s.asm.frames.find((x) => x.id === e.other)?.name ?? ''}` : ''}</span></Row>)}
        <Err text={errs[m.id]} />
      </div>
    );
  }
  if (w) {
    const res = s.asmResult?.welds.find((x) => x.id === id);
    return (
      <div className="psec">
        <div className="psec-title">{w.name}</div>
        <Row label="Garganta a"><Expr value={w.throat} onCommit={(v) => s.commitAsm((a) => { a.welds.find((x) => x.id === id)!.throat = v; })} /></Row>
        <Row label="Proceso"><span className="ro">{w.process}</span></Row>
        {res && <Row label="Longitud"><span className="ro">{fmt(res.length, 1)} mm</span></Row>}
        {res && <Row label="Aporte"><span className="ro">{fmt(res.area * res.length * 7850e-9, 3)} kg</span></Row>}
        <Err text={errs[w.id]} />
      </div>
    );
  }
  if (b) {
    return (
      <div className="psec">
        <div className="psec-title">{b.name}</div>
        <Row label="Tornillos"><span className="ro">{b.size} {b.grade}</span></Row>
        <Err text={errs[b.id]} />
        <button className="btn wide" onClick={() => asmActions.openBolt(b.id)}>Editar y calcular</button>
      </div>
    );
  }
  return null;
}

function NumIn({ value, onCommit, disabled }: { value: number; onCommit: (v: number) => void; disabled?: boolean }) {
  const [t, setT] = useState(fmt(value, 3));
  useEffect(() => setT(fmt(value, 3)), [value]);
  const commit = () => { const v = Number(t.replace(',', '.')); if (isFinite(v) && v !== value) onCommit(v); };
  return <input className="num-in" value={t} disabled={disabled} onChange={(e) => setT(e.target.value)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') commit(); e.stopPropagation(); }} />;
}

function AsmSummary() {
  const s = useStore();
  const rows = bomRows(s, s.asm);
  const mass = bomTotal(rows);
  const r = s.asmResult;
  return (
    <div className="psec">
      <div className="psec-title">{s.asm.iProperties.partNumber}</div>
      <Row label="Componentes"><span className="ro">{s.asm.occurrences.length}</span></Row>
      <Row label="Barras"><span className="ro">{s.asm.frames.length}</span></Row>
      <Row label="Cordones"><span className="ro">{s.asm.welds.length}</span></Row>
      <Row label="Tornillos"><span className="ro">{r?.bolts.reduce((a, x) => a + x.count, 0) ?? 0}</span></Row>
      <Row label="Masa total"><span className="ro strong">{fmt(mass, 2)} kg</span></Row>
      {r && Object.keys(r.errors).length > 0 && <Err text={`${Object.keys(r.errors).length} elemento(s) con error; pasa el ratón por el icono rojo del navegador`} />}
      {!s.asm.occurrences.length && !s.asm.frames.length && <p className="phelp">Ensamblaje vacío. <b>Colocar (P)</b> inserta piezas abiertas o desde disco (la primera se coloca por su ePoint de inserción en 0, 0, 0 o donde indiques); <b>Restringir (R)</b> las relaciona; <b>Diseño › Insertar perfil</b> crea estructura sobre líneas de esqueleto (<b>Ensamblar › Línea 3D</b>).</p>}
    </div>
  );
}

function PresentPanel() {
  const s = useStore();
  const id = s.selItem;
  const e = (id && s.asm.explode[id]) || [0, 0, 0];
  const set = (i: number, v: number) => s.commitAsm((a) => { const c: V3 = [...(a.explode[id!] ?? [0, 0, 0])] as V3; c[i] = v; a.explode[id!] = c; });
  return (
    <div className="psec">
      <div className="psec-title">Presentación</div>
      <Row label="Explosión"><input type="range" min={0} max={1} step={0.01} value={s.explodeT} onChange={(ev) => s.set({ explodeT: Number(ev.target.value) })} /></Row>
      {id ? (<>
        <div className="plabel">Desplazamiento de la selección (mm)</div>
        <div className="prow3"><span className="plabel">X Y Z</span>{[0, 1, 2].map((i) => <NumIn key={i} value={e[i]} onCommit={(v) => set(i, v)} />)}</div>
      </>) : <p className="phelp">Selecciona un componente o una barra para ajustar su trayectoria de explosión.</p>}
      <button className="btn wide" onClick={() => asmActions.animate()}><Icon name="play" size={16} />Reproducir</button>
    </div>
  );
}

// =================== PLANO ===================
function DrwPanel() {
  const s = useStore();
  const d = s.drw;
  const v = d.views.find((x) => x.id === s.selItem);
  const dim = d.dims.find((x) => x.id === s.selItem);
  const note = d.notes.find((x) => x.id === s.selItem);
  const ann = (d.anns ?? []).find((x) => x.id === s.selItem);
  const upV = (p: Record<string, unknown>) => {
    let touched: string[] = [];
    s.commitDrw((dd) => {
      const t = dd.views.find((x) => x.id === v!.id)!; const old = t.scale; Object.assign(t, p);
      if ('scale' in p) { touched = rescaleViewItems(dd, t.id, t.scale / old); for (const c of dd.views) if (c.parent === t.id && c.kind !== 'detail' && !c.ownScale) c.scale = t.scale; }
      if ('scale' in p && !t.parent) dd.title.scale = scaleLabel(t.scale);
    });
    void relayoutBalloons(touched);
  };
  const upA = (p: Record<string, unknown>) => s.commitDrw((dd) => { Object.assign((dd.anns ?? []).find((x) => x.id === ann!.id)!, p); });
  const t = d.title;
  const tab = (d.tables ?? []).find((x) => x.id === s.selItem);
  const ANN: Record<string, string> = { fcf: 'Tolerancia geométrica', datum: 'Referencia (datum)', balloon: 'Globo', leader: 'Nota con directriz', surface: 'Acabado superficial', weld: 'Símbolo de soldadura', centerline: 'Línea de centro', centermark: 'Marca de centro', hole: 'Nota de taladro' };
  return (<>
    {v && (
      <div className="psec">
        <div className="psec-title">{v.kind === 'section' ? `Sección ${v.label}-${v.label}` : v.kind === 'detail' ? `Detalle ${v.label}` : v.name}</div>
        <Row label="Origen"><span className="ro">{s.docs.find((x) => x.id === v.source)?.fileName ?? 'no abierto'}</span></Row>
        {(!v.kind || v.kind === 'base' || v.kind === 'proj' || v.kind === 'iso') && <Row label="Orientación"><select value={v.dir} onChange={(e) => upV({ dir: e.target.value, name: VIEW_NAMES[e.target.value as ViewDir] })}>{Object.entries(VIEW_NAMES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Row>}
        <Row label="Escala"><select value={v.scale} onChange={(e) => upV({ scale: Number(e.target.value) })} disabled={!!v.parent && v.kind !== 'detail' && !v.ownScale} title="Doble clic sobre la vista para más opciones">{SCALES.map((x) => <option key={x} value={x}>{scaleLabel(x)}</option>)}</select></Row>
        {v.kind === 'detail' && v.detail && <Row label="Radio zona"><input type="number" value={v.detail.r} onChange={(e) => upV({ detail: { ...v.detail!, r: Math.max(2, Number(e.target.value)) } })} /></Row>}
        <label className="check"><input type="checkbox" checked={v.hidden} onChange={(e) => upV({ hidden: e.target.checked })} />Aristas ocultas</label>
        <label className="check"><input type="checkbox" checked={v.centers !== false} onChange={(e) => upV({ centers: e.target.checked })} />Marcas de centro automáticas</label>
        <label className="check"><input type="checkbox" checked={v.axes !== false} onChange={(e) => upV({ axes: e.target.checked })} />Ejes automáticos</label>
        {(s.docData(v.source) as { format?: string } | null)?.format === 'inv3d.assembly' && v.kind !== 'detail' && v.kind !== 'flat' && <label className="check" title="Dibuja el ensamblaje con los desplazamientos del explosionado de la presentación"><input type="checkbox" checked={!!v.exploded} onChange={(e) => { upV({ exploded: e.target.checked || undefined }); if (e.target.checked && !Object.keys((s.docData(v.source) as { explode?: object }).explode ?? {}).length) s.notify('El ensamblaje no tiene explosionado: defínelo en Presentación (explosionado automático o manual)', 'info'); }} />Vista explosionada</label>}
        <button className="btn wide" onClick={() => { useStore.setState({ selItem: v.id }); void drwActions.autoDims(); }}>Cotas automáticas</button>
        {v.kind === 'section' && <button className="btn wide" onClick={drwActions.flipSection}>Invertir dirección de la sección</button>}
        {(v.breaks?.length || v.crop) && <button className="btn wide" onClick={drwActions.clearBreaks}>Quitar roturas y recorte</button>}
        {v.breakout && (<>
          <Row label="Corte parcial"><input type="number" value={v.breakout.depth} onChange={(e) => s.commitDrw((dd) => { const t = dd.views.find((x) => x.id === v.id)!; t.breakout = { ...t.breakout!, depth: Number(e.target.value) }; })} /><span className="ro" style={{ marginLeft: 6 }}>mm de profundidad</span></Row>
          <button className="btn wide" onClick={() => s.commitDrw((dd) => { delete dd.views.find((x) => x.id === v.id)!.breakout; })}>Quitar corte parcial</button>
        </>)}
        {v.kind === 'flat' && <button className="btn wide" onClick={() => drwActions.addTable('bend')}>Tabla de pliegues</button>}
        <button className="btn danger wide" onClick={() => s.commitDrw((dd) => removeViews(dd, [v.id]))}><Icon name="trash" size={16} />Eliminar vista</button>
      </div>
    )}
    {dim && (
      <div className="psec">
        {dim.ref && <div className={`pick-info ${dim.orphan ? 'err' : ''}`}>{dim.orphan ? 'La cota del modelo ya no existe' : 'Cota asociada al modelo'}{' '}<button className="btn" onClick={() => s.commitDrw((dd) => { const t = dd.dims.find((x) => x.id === dim.id); if (t) { delete t.ref; delete t.orphan; } })}>Desvincular</button></div>}
        <div className="psec-title">Cota {dim.kind === 'd' ? 'de diámetro' : dim.kind === 'r' ? 'de radio' : dim.kind === 'ang' ? 'angular' : dim.kind === 'ord' ? `por coordenadas (${dim.axis === 'y' ? 'Y' : 'X'})` : 'lineal'}</div>
        <Row label="Texto"><input value={dim.text ?? ''} placeholder="automático" onChange={(e) => s.commitDrw((dd) => { dd.dims.find((x) => x.id === dim.id)!.text = e.target.value || undefined; })} onKeyDown={(e) => e.stopPropagation()} /></Row>
        <Row label="Símbolo delante"><div className="sym-row">{DIM_SYMS.map(([sym, tip]) => <button key={sym || 'none'} className={`btn sm ${((dim.prefix ?? '') === sym) ? 'primary' : ''}`} title={tip} onClick={() => s.commitDrw((dd) => { dd.dims.find((x) => x.id === dim.id)!.prefix = sym || undefined; })}>{sym || '—'}</button>)}</div></Row>
        <Row label="Prefijo libre"><input value={dim.prefix ?? ''} placeholder="p. ej. 4×Ø" onChange={(e) => s.commitDrw((dd) => { dd.dims.find((x) => x.id === dim.id)!.prefix = e.target.value || undefined; })} onKeyDown={(e) => e.stopPropagation()} /></Row>
        <Row label="Sufijo"><input value={dim.suffix ?? ''} placeholder="p. ej. (REF)" onChange={(e) => s.commitDrw((dd) => { dd.dims.find((x) => x.id === dim.id)!.suffix = e.target.value || undefined; })} onKeyDown={(e) => e.stopPropagation()} /></Row>
        <Row label="Tolerancia"><select value={TOLS.includes(dim.tol ?? '') ? dim.tol ?? '' : '*'} onChange={(e) => s.commitDrw((dd) => { dd.dims.find((x) => x.id === dim.id)!.tol = e.target.value === '*' ? '±0.1' : e.target.value || undefined; })}>
          {TOLS.map((x) => <option key={x} value={x}>{x || 'Sin tolerancia'}</option>)}<option value="*">Otra…</option>
        </select></Row>
        {!TOLS.includes(dim.tol ?? '') && <Row label="Valor tol."><input value={dim.tol ?? ''} onChange={(e) => s.commitDrw((dd) => { dd.dims.find((x) => x.id === dim.id)!.tol = e.target.value || undefined; })} onKeyDown={(e) => e.stopPropagation()} /></Row>}
        {(dim.kind === 'h' || dim.kind === 'v' || dim.kind === 'a') && <Row label="Tipo"><Seg value={dim.kind} onChange={(k) => s.commitDrw((dd) => { dd.dims.find((x) => x.id === dim.id)!.kind = k; })} options={[['h', 'Horizontal'], ['v', 'Vertical'], ['a', 'Alineada']]} /></Row>}
        {(dim.kind === 'd' || dim.kind === 'r') && <Row label="Tipo"><Seg value={dim.kind} onChange={(k) => s.commitDrw((dd) => { dd.dims.find((x) => x.id === dim.id)!.kind = k; })} options={[['d', 'Diámetro'], ['r', 'Radio']]} /></Row>}
        <button className="btn danger wide" onClick={() => s.commitDrw((dd) => { dd.dims = dd.dims.filter((x) => x.id !== dim.id); })}><Icon name="trash" size={16} />Eliminar cota</button>
      </div>
    )}
    {ann && (
      <div className="psec">
        <div className="psec-title">{ANN[ann.kind]}</div>
        {ann.kind === 'fcf' && (<>
          <Row label="Característica"><select value={ann.sym ?? 'flat'} onChange={(e) => upA({ sym: e.target.value })}>{Object.entries(GDT_NAMES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Row>
          <label className="check"><input type="checkbox" checked={!!ann.dia} onChange={(e) => upA({ dia: e.target.checked })} />Zona cilíndrica (Ø)</label>
          {GDT_DATUM[ann.sym ?? 'flat'] && <Row label="Referencias"><input value={ann.datums ?? ''} placeholder="A|B|C" onChange={(e) => upA({ datums: e.target.value.toUpperCase() })} onKeyDown={(e) => e.stopPropagation()} /></Row>}
        </>)}
        {ann.kind !== 'centerline' && ann.kind !== 'centermark' && <Row label={ann.kind === 'balloon' ? 'Posición' : ann.kind === 'surface' ? 'Rugosidad' : ann.kind === 'weld' ? 'Garganta' : ann.kind === 'fcf' ? 'Tolerancia' : ann.kind === 'datum' ? 'Letra' : 'Texto'}>
          <input value={ann.text ?? ''} onChange={(e) => upA({ text: e.target.value })} onKeyDown={(e) => e.stopPropagation()} />
        </Row>}
        {ann.kind === 'weld' && (<>
          <Row label="Lado"><Seg value={ann.side ?? 'arrow'} onChange={(k) => upA({ side: k })} options={[['arrow', 'Flecha'], ['other', 'Otro'], ['both', 'Ambos']]} /></Row>
          <label className="check"><input type="checkbox" checked={!!ann.allAround} onChange={(e) => upA({ allAround: e.target.checked })} />Todo alrededor</label>
        </>)}
        {ann.kind === 'surface' && <Seg value={ann.text ?? ''} onChange={(k) => upA({ text: k })} options={[['Ra 0,8', '0,8'], ['Ra 1,6', '1,6'], ['Ra 3,2', '3,2'], ['Ra 6,3', '6,3'], ['Ra 12,5', '12,5']] as any} />}
        <button className="btn danger wide" onClick={() => s.commitDrw((dd) => { dd.anns = (dd.anns ?? []).filter((x) => x.id !== ann.id); })}><Icon name="trash" size={16} />Eliminar</button>
      </div>
    )}
    {tab && (
      <div className="psec">
        <div className="psec-title">{tab.kind === 'hole' ? 'Tabla de taladros' : tab.kind === 'bend' ? 'Tabla de pliegues' : tab.kind === 'cut' ? 'Lista de cortes' : 'Tabla de revisiones'}</div>
        {tab.kind === 'cut' && <p className="phelp">Barras de la estructura del ensamblaje de la vista agrupadas por perfil, longitud, ángulos y material. L eje: por la línea del perfil; L máx.: punta larga de los ingletes y recortes.</p>}
        {tab.kind === 'hole' && <Row label="Vista"><select value={tab.view} onChange={(e) => s.commitDrw((dd) => { dd.tables!.find((x) => x.id === tab.id)!.view = e.target.value; })}>{d.views.filter((x) => x.kind !== 'iso').map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Row>}
        {tab.kind === 'hole' && <p className="phelp">Origen 0,0 en la esquina inferior izquierda de la vista. Las etiquetas A1, A2… se colocan junto a cada taladro.</p>}
        {tab.kind === 'rev' && (<>
          {(d.revisions ?? []).map((r, i) => (
            <div key={i} className="rev-row">
              {(['rev', 'desc', 'date', 'by'] as const).map((k) => <input key={k} className={`rev-${k}`} value={r[k]} placeholder={{ rev: 'Rev', desc: 'Descripción', date: 'Fecha', by: 'Aprobado' }[k]} onChange={(e) => s.commitDrw((dd) => { dd.revisions![i][k] = e.target.value; })} onKeyDown={(e) => e.stopPropagation()} />)}
              <button className="btn icon" onClick={() => s.commitDrw((dd) => { dd.revisions!.splice(i, 1); })}><Icon name="trash" size={14} /></button>
            </div>
          ))}
          <button className="btn wide" onClick={drwActions.addRevision}>Nueva revisión</button>
        </>)}
        <button className="btn danger wide" onClick={() => s.commitDrw((dd) => { dd.tables = (dd.tables ?? []).filter((x) => x.id !== tab.id); })}><Icon name="trash" size={16} />Eliminar tabla</button>
      </div>
    )}
    {note && (
      <div className="psec">
        <div className="psec-title">Nota</div>
        <textarea className="note-in" value={note.text} onChange={(e) => s.commitDrw((dd) => { dd.notes.find((x) => x.id === note.id)!.text = e.target.value; })} onKeyDown={(e) => e.stopPropagation()} />
        <Row label="Altura"><Seg value={String(note.size)} onChange={(k) => s.commitDrw((dd) => { dd.notes.find((x) => x.id === note.id)!.size = Number(k); })} options={[['2.5', '2,5'], ['3.5', '3,5'], ['5', '5'], ['7', '7']]} /></Row>
        <button className="btn danger wide" onClick={() => s.commitDrw((dd) => { dd.notes = dd.notes.filter((x) => x.id !== note.id); })}><Icon name="trash" size={16} />Eliminar nota</button>
      </div>
    )}
    <div className="psec">
      <div className="psec-title">Cajetín</div>
      <Row label="Plantilla"><button className="btn" style={{ width: '100%', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title="Editar la plantilla de cajetín" onClick={() => s.open({ kind: 'tbtpl' })}>{tbTemplate(s.drw).name}</button></Row>
      {tbFieldsOf(s.drw).map(([k, l]) => k.startsWith('custom:')
        ? <Row key={k} label={l}><input value={t.custom?.[k.slice(7)] ?? ''} onChange={(e) => s.commitDrw((dd) => { (dd.title.custom ??= {})[k.slice(7)] = e.target.value; })} onKeyDown={(e) => e.stopPropagation()} /></Row>
        : <Row key={k} label={l}><input value={(t as unknown as Record<string, string | undefined>)[k] ?? ''} onChange={(e) => s.commitDrw((dd) => { (dd.title as unknown as Record<string, string>)[k] = e.target.value; })} onKeyDown={(e) => e.stopPropagation()} /></Row>)}
    </div>
  </>);
}
/** Campos editables del cajetín según la plantilla (más los habituales que no estén) */
function tbFieldsOf(d: DrawingDoc): [string, string][] {
  const tpl = tbTemplate(d), out: [string, string][] = [], seen = new Set<string>();
  for (const c of tpl.cells) if (c.field && !c.field.startsWith('#') && !c.field.startsWith('=') && !seen.has(c.field)) { seen.add(c.field); out.push([c.field, c.label || c.field]); }
  for (const [k, l] of TB_FIELDS) if (!k.startsWith('#') && !seen.has(k) && ['title', 'partNumber', 'material', 'designer', 'date', 'revision', 'scale'].includes(k)) out.push([k, l]);
  return out;
}
/** Símbolos para poner delante del valor de una cota */
const DIM_SYMS: [string, string][] = [['', 'Sin símbolo'], ['Ø', 'Diámetro'], ['□', 'Cuadrado'], ['R', 'Radio'], ['SØ', 'Diámetro esférico'], ['SR', 'Radio esférico'], ['M', 'Rosca métrica'], ['⌴', 'Refrentado'], ['⌵', 'Avellanado'], ['↧', 'Profundidad'], ['±', 'Más/menos'], ['≈', 'Aproximado'], ['⌒', 'Longitud de arco'], ['t=', 'Espesor']];
const TOLS = ['', '±0.05', '±0.1', '±0.2', '±0.5', '+0.1/0', '0/-0.1', 'H7', 'h6', 'g6', 'js7'];

export function PropertyPanel() {
  const s = useStore();
  const sk = activeSketch(s);
  const dk = s.dialog?.kind;
  let body: ReactNode = null;
  if (s.kind === 'part') body = s.dialog && 'draft' in s.dialog ? <FeatureDialog /> : dk === 'skop' ? <SkOpDialog /> : s.mode === 'sketch' && sk ? <SketchPanel sk={sk} /> : <PartSummary />;
  else if (s.kind === 'assembly') {
    body = dk === 'joint' ? <JointDialog /> : dk === 'skel' ? <SkelDialog /> : dk === 'frame' ? <FrameDialog /> : dk === 'endtreat' ? <EndDialog /> : dk === 'weld' ? <WeldDialog /> : dk === 'bolt' ? <BoltDialog /> : dk === 'asmwp' ? <AsmWpDialog />
      : (<>{s.mode === 'present' && <PresentPanel />}<SelectionPanel /><AsmSummary /></>);
  } else body = <DrwPanel />;
  return (
    <aside className="props">
      <div className="br-head"><span>Propiedades</span></div>
      <div className="props-body">{body}</div>
      {s.settings.dynHelp && <Suspense fallback={null}><DynHelp /></Suspense>}
    </aside>
  );
}

// =================== MODALES ===================
export function Modal({ title, onClose, children, wide, xwide, float, cls }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean; xwide?: boolean; float?: boolean; cls?: string }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className={`modal-shade nb ${float ? 'float' : ''}`}>
      <div ref={restoreDlg} className={`modal ${wide ? 'wide' : ''} ${xwide ? 'xwide' : ''} ${cls ?? ''}`} role="dialog" aria-label={title}>
        <div className="modal-head" title="Arrastrar para mover · doble clic: volver a su sitio"><span>{title}</span><HelpBtn /><button className="x" onClick={onClose} aria-label="Cerrar"><Icon name="close" size={18} /></button></div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

function ParamsDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const [rows, setRows] = useState(() => s.doc.parameters.map((p) => ({ ...p })));
  // Parámetros de modelo: valores de operaciones (c1, c2…) y cotas de boceto
  const [model, setModel] = useState(() => [
    ...featureParams(s.doc).map((p) => ({ name: p.name, expr: p.expr, owner: `${p.feature.name} · ${FIELD_NAMES[p.field] ?? p.field}`, fid: p.feature.id, field: p.field, cid: '' })),
    ...s.doc.features.flatMap((f) => (f.type === 'sketch' ? (f.constraints ?? []).filter((c) => c.type === 'dim' && c.name && !c.driven && c.expr).map((c) => ({ name: c.name!, expr: c.expr!, owner: `${f.name} · cota`, fid: f.id, field: '', cid: c.id })) : [])),
  ].sort((a, b) => (a.name[0] === b.name[0] ? (+a.name.slice(1) || 0) - (+b.name.slice(1) || 0) : a.name.localeCompare(b.name))));
  const [showModel, setShowModel] = useState(true);
  const { values, errors } = resolveParams([...rows, ...model.filter((m) => !rows.some((r) => r.name === m.name)).map((m) => ({ name: m.name, expr: m.expr, comment: '' }))]);
  const setM = (i: number, v: string) => setModel(model.map((m, j) => (j === i ? { ...m, expr: v } : m)));
  const dup = (n: string) => rows.filter((r) => r.name === n).length > 1;
  const bad = rows.some((r) => !isValidName(r.name) || dup(r.name) || errors[r.name]);
  const set = (i: number, k: 'name' | 'expr' | 'comment', v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const add = () => { let n = rows.length + 1; while (rows.some((r) => r.name === `d${n}`)) n++; setRows([...rows, { name: `d${n}`, expr: '10 mm', comment: '' }]); };
  return (
    <Modal title="Parámetros" onClose={onClose} wide>
      <table className="ptable">
        <thead><tr><th>Nombre</th><th>Expresión</th><th>Valor</th><th>Comentario</th><th /></tr></thead>
        <tbody>
          {rows.map((r, i) => {
            const nameBad = !isValidName(r.name) || dup(r.name);
            return (
              <tr key={i}>
                <td><input className={nameBad ? 'bad' : ''} value={r.name} onChange={(e) => set(i, 'name', e.target.value)} /></td>
                <td><input className={errors[r.name] ? 'bad' : ''} value={r.expr} onChange={(e) => set(i, 'expr', e.target.value)} title={errors[r.name] ?? ''} spellCheck={false} /></td>
                <td className="num">{errors[r.name] ? <span className="errtxt">{errors[r.name]}</span> : fmt(values[r.name] ?? NaN, 4)}</td>
                <td><input value={r.comment ?? ''} onChange={(e) => set(i, 'comment', e.target.value)} /></td>
                <td><button className="btn icon" title="Eliminar" onClick={() => setRows(rows.filter((_, j) => j !== i))}><Icon name="trash" size={15} /></button></td>
              </tr>
            );
          })}
          {!rows.length && <tr><td colSpan={5} className="empty">Sin parámetros de usuario. Úsalos en cualquier cota: <code>L/2</code>, <code>2*e + 5 mm</code>.</td></tr>}
        </tbody>
      </table>
      <div className="psec-title" style={{ marginTop: 10, cursor: 'pointer' }} onClick={() => setShowModel(!showModel)}>{showModel ? '▾' : '▸'} Parámetros de modelo (c1, c2…) · {model.length}</div>
      {showModel && <table className="ptable">
        <thead><tr><th>Nombre</th><th>Operación · valor</th><th>Expresión</th><th>Valor</th></tr></thead>
        <tbody>
          {model.map((m, i) => (
            <tr key={m.name + i}>
              <td><code>{m.name}</code></td>
              <td className="muted">{m.owner}</td>
              <td><input className={errors[m.name] ? 'bad' : ''} value={m.expr} onChange={(e) => setM(i, e.target.value)} title={errors[m.name] ?? ''} spellCheck={false} /></td>
              <td className="num">{errors[m.name] ? <span className="errtxt">{errors[m.name]}</span> : fmt(values[m.name] ?? NaN, 4)}</td>
            </tr>
          ))}
          {!model.length && <tr><td colSpan={4} className="empty">Cada cota de boceto y cada valor de una operación crea su parámetro c1, c2… Úsalos en fórmulas: <code>c3 = c1/2</code>.</td></tr>}
        </tbody>
      </table>}
      <p className="phelp">Unidades: mm, cm, m, in, deg, rad. Funciones: sin, cos, tan (grados), sqrt, abs, min, max, round. Constante PI.</p>
      <div className="modal-btns">
        <button className="btn" onClick={add}>Añadir parámetro</button><span className="grow" />
        <button className="btn primary" disabled={bad || model.some((m) => errors[m.name])} onClick={() => {
          s.commit((d) => {
            d.parameters = rows;
            for (const m of model) {
              const f = d.features.find((x) => x.id === m.fid); if (!f) continue;
              if (m.cid && f.type === 'sketch') { const c = (f.constraints ?? []).find((x) => x.id === m.cid); if (c) c.expr = m.expr; }
              else if (m.field) setFeatureField(f, m.field, m.expr);
            }
          });
          onClose();
        }}>Aceptar</button>
        <button className="btn" onClick={onClose}>Cancelar</button>
      </div>
    </Modal>
  );
}

function IPropsDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const src = s.kind === 'part' ? s.doc.iProperties : s.kind === 'assembly' ? s.asm.iProperties : null;
  const [ip, setIp] = useState<IProps>(() => ({ ...(src ?? { partNumber: '', description: '', designer: '', material: '', revision: '' }) }));
  const [tab, setTab] = useState<'sum' | 'proj' | 'state' | 'custom' | 'phys'>('proj');
  const p = s.kind === 'part' ? s.result?.props : null;
  const dens = MATERIALS.find((m) => m.name === ip.material)?.density ?? 1000;
  if (!src) return <Modal title="eProperties" onClose={onClose}><p className="phelp">Los datos del plano se editan en el cajetín (panel de propiedades).</p></Modal>;
  type SK = Exclude<keyof IProps, 'custom' | 'status'>;
  const field = (k: SK, label: string, ph?: string) => <Row label={label}><input value={(ip[k] as string) ?? ''} placeholder={ph} onChange={(e) => setIp({ ...ip, [k]: e.target.value })} onKeyDown={(e) => e.stopPropagation()} /></Row>;
  const custom = ip.custom ?? [];
  const setCustom = (c: { name: string; value: string }[]) => setIp({ ...ip, custom: c });
  return (
    <Modal title={`eProperties — ${s.fileName}`} onClose={onClose} wide>
      <div style={{ marginBottom: 10 }}><Seg value={tab} onChange={setTab} options={[['sum', 'Resumen'], ['proj', 'Proyecto'], ['state', 'Estado'], ['custom', 'Personalizadas'], ['phys', 'Físicas']]} /></div>
      {tab === 'sum' && (<>{field('title', 'Título')}{field('subject', 'Asunto')}{field('author', 'Autor')}{field('manager', 'Responsable')}{field('company', 'Empresa')}{field('keywords', 'Palabras clave')}{field('comments', 'Comentarios')}</>)}
      {tab === 'proj' && (<>
        {field('partNumber', 'Nº de pieza')}{field('description', 'Descripción')}{field('revision', 'Revisión')}{field('project', 'Proyecto')}{field('designer', 'Diseñador')}
        {field('stockNumber', 'Nº de almacén')}{field('vendor', 'Proveedor')}{field('costCenter', 'Centro de coste')}{field('finish', 'Acabado', 'p. ej. Galvanizado en caliente')}{field('webLink', 'Vínculo web')}
        {s.kind === 'part' && <Row label="Material"><select value={ip.material} onChange={(e) => setIp({ ...ip, material: e.target.value })}>{MATERIALS.map((m) => <option key={m.name}>{m.name}</option>)}</select></Row>}
      </>)}
      {tab === 'state' && (<>
        <Row label="Estado"><select value={ip.status ?? 'En curso'} onChange={(e) => setIp({ ...ip, status: e.target.value as IProps['status'] })}>{['En curso', 'Revisión', 'Aprobado', 'Obsoleto'].map((x) => <option key={x}>{x}</option>)}</select></Row>
        {field('checkedBy', 'Revisado por')}{field('checkedDate', 'Fecha revisión')}{field('approvedBy', 'Aprobado por')}{field('approvedDate', 'Fecha aprobación')}
        <p className="phelp">Al colocar la pieza en un plano, el cajetín toma Proyecto, Descripción, Acabado y Aprobado.</p>
      </>)}
      {tab === 'custom' && (<>
        {custom.map((c, i) => (
          <div key={i} className="vr-row">
            <input placeholder="Nombre" value={c.name} onChange={(e) => setCustom(custom.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} onKeyDown={(e) => e.stopPropagation()} />
            <input placeholder="Valor" value={c.value} onChange={(e) => setCustom(custom.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} onKeyDown={(e) => e.stopPropagation()} />
            <button className="btn icon" onClick={() => setCustom(custom.filter((_, j) => j !== i))}><Icon name="trash" size={14} /></button>
          </div>
        ))}
        <button className="btn" onClick={() => setCustom([...custom, { name: '', value: '' }])}>Añadir propiedad</button>
      </>)}
      {tab === 'phys' && (p ? (<>
        <Row label="Densidad"><span className="ro">{dens} kg/m³</span></Row>
        <Row label="Masa"><span className="ro strong">{fmt(p.volume * 1e-9 * dens, 4)} kg</span></Row>
        <Row label="Volumen"><span className="ro">{fmt(p.volume, 1)} mm³</span></Row>
        <Row label="Área"><span className="ro">{fmt(p.area, 1)} mm²</span></Row>
        {(['X', 'Y', 'Z'] as const).map((a, i) => <Row key={a} label={`CdG ${a}`}><span className="ro mono">{fmt(p.cog[i], 3)} mm</span></Row>)}
      </>) : <p className="phelp">{s.kind === 'assembly' ? 'La masa del ensamblaje está en la lista de materiales.' : 'Sin sólido.'}</p>)}
      <div className="modal-btns"><span className="grow" />
        <button className="btn primary" onClick={() => { if (s.kind === 'part') s.commit((d) => { d.iProperties = ip; }); else s.commitAsm((d) => { d.iProperties = ip; }); onClose(); }}>Aceptar</button>
        <button className="btn" onClick={onClose}>Cancelar</button>
      </div>
    </Modal>
  );
}

function FileInfoDialog({ title, info, onClose }: { title: string; info: import('../core/store').FileInfo; onClose: () => void }) {
  const [zoom, setZoom] = useState(1);
  return (
    <Modal title={title} onClose={onClose} wide={!info.svg} xwide={!!info.svg}>
      {info.svg ? (
        <div className="dwg-view" onWheel={(e) => setZoom((z) => Math.max(0.2, Math.min(20, z * (e.deltaY > 0 ? 0.87 : 1.15))))}>
          <div className="dwg-inner" style={{ transform: `scale(${zoom})` }} dangerouslySetInnerHTML={{ __html: info.svg }} />
        </div>
      ) : (
        <div className="fi-head">
          {info.thumbnail ? <img className="fi-thumb" src={info.thumbnail} alt="Miniatura" /> : <div className="fi-thumb none"><Icon name="part" size={40} /></div>}
          <div><div className="fi-name">{info.fileName}</div><div className="muted">{info.kind}</div><p className="fi-msg">{info.message}</p></div>
        </div>
      )}
      {!!info.props?.length && <table className="ptable kv"><tbody>{info.props.map((p, i) => <tr key={i}><td>{p.label}</td><td>{p.value}</td></tr>)}</tbody></table>}
      {!!info.streams?.length && (
        <details className="fi-streams"><summary>Contenido del contenedor OLE ({info.streams.length} flujos)</summary>
          <div className="mono small">{info.streams.map((x) => x.replace(/[\u0000-\u001f]/g, '·')).join('\n')}</div>
        </details>
      )}
      <div className="modal-btns">{info.svg && <span className="phelp">Rueda del ratón: zoom</span>}<span className="grow" /><button className="btn primary" onClick={onClose}>Cerrar</button></div>
    </Modal>
  );
}

function PlaceDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  // piezas y otros ensamblajes abiertos (subensamblajes); nunca el propio ensamblaje ni uno que ya lo contenga
  const contains = (asmId: string, target: string, depth = 0): boolean => depth < 8 && ((s.docData(asmId) as AsmDoc | null)?.occurrences ?? []).some((o) => o.part === target || (s.docs.find((d) => d.id === o.part)?.kind === 'assembly' && contains(o.part, target, depth + 1)));
  const parts = s.docs.filter((d) => d.kind === 'part' || (d.kind === 'assembly' && d.id !== s.active && !contains(d.id, s.active)));
  const [files, setFiles] = useState<FolderEntry[]>([]);
  const [q, setQ] = useState('');
  useEffect(() => { if (s.folder.state === 'granted') listFolder().then((f) => setFiles(f.filter((x) => /\.(i3p|i3a|step|stp)$/i.test(x.name)))).catch(() => setFiles([])); }, [s.folder.state]);
  // Ensamblaje vacío: antes de colocar el primer componente se elige su punto de inserción y el destino
  const [first, setFirst] = useState<string | null>(null);
  const go = (pid: string | null) => { if (!pid) return; if (!s.asm.occurrences.length) { setFirst(pid); return; } onClose(); asmActions.startPlace(pid); };
  if (first) return <FirstPlaceStep pid={first} onBack={() => setFirst(null)} onClose={onClose} />;
  const browse = async () => { const f = await pickFile('.i3p,.i3a,.json,.step,.stp,.zip'); if (f) go(await loadPartForPlace(f)); };
  const fromFolder = async (path: string) => { try { const { readFromFolder } = await import('../core/persist'); go(await loadPartForPlace(await readFromFolder(path))); } catch (e) { s.notify((e as Error).message, 'error'); } };
  const shown = files.filter((f) => !q || f.path.toLowerCase().includes(q.toLowerCase())).slice(0, 200);
  return (
    <Modal title="Colocar componente" onClose={onClose}>
      <p className="phelp">En un ensamblaje vacío, el primer componente se coloca por su <b>ePoint de inserción</b>, otro ePoint o su origen, en las coordenadas que indiques (por defecto <b>0, 0, 0</b>). Las demás copias siguen al cursor: <b>clic</b> para soltar (puedes soltar varias), <b>X/Y/Z</b> giran 90°, <b>Esc</b> o clic derecho termina. Después relaciónalas con <b>Restringir (R)</b>.</p>
      <div className="modal-btns" style={{ marginTop: 0 }}>
        <button className="btn primary" onClick={browse}>Examinar… (.i3p, .i3a, STEP)</button>
        <button className="btn" onClick={() => { onClose(); asmActions.createPart(); }}>Crear pieza nueva</button>
        <button className="btn" onClick={() => s.open({ kind: 'content' })}>Centro de contenido…</button>
      </div>
      {!!parts.length && <div className="plabel">Piezas y ensamblajes abiertos</div>}
      <div className="place-list">
        {parts.map((p) => (
          <button key={p.id} className="place-item" onClick={() => go(p.id)}>
            <Icon name={p.kind === 'assembly' ? 'assembly' : (s.docData(p.id) as PartDoc).sheet ? 'sheetmetal' : 'part'} size={24} />
            <span><b>{p.fileName}</b><span className="muted">{p.kind === 'assembly' ? `Subensamblaje · ${(s.docData(p.id) as AsmDoc).occurrences.length} componentes` : (s.docData(p.id) as PartDoc).iProperties.description || (s.docData(p.id) as PartDoc).iProperties.material}</span></span>
          </button>
        ))}
      </div>
      {s.folder.state === 'granted' && (<>
        <div className="plabel">Carpeta de trabajo · {s.folder.name}</div>
        <div className="vr-row"><input placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.stopPropagation()} /></div>
        <div className="place-list">
          {shown.map((f) => (
            <button key={f.path} className="place-item" onClick={() => fromFolder(f.path)}>
              <Icon name="part" size={20} /><span><b>{f.name}</b><span className="muted">{f.path}</span></span>
            </button>
          ))}
          {!shown.length && <p className="phelp">No hay piezas (.i3p / STEP) en la carpeta.</p>}
        </div>
      </>)}
      <div className="modal-btns"><span className="grow" /><button className="btn" onClick={onClose}>Cancelar</button></div>
    </Modal>
  );
}

/** Tender hasta un punto o una boca */
function RouteToDialog({ occ, ep, onClose }: { occ: string; ep: string; onClose: () => void }) {
  const s = useStore();
  const F = epFrameOf(occ, ep);
  const def = F ? [F.P.x + F.D.x * 2000, F.P.y + F.D.y * 2000, F.P.z + F.D.z * 2000].map((v) => String(Math.round(v))) : ['0', '0', '0'];
  const [xyz, setXyz] = useState<string[]>(def);
  const [elb, setElb] = useState<'90' | '45'>(() => { try { return localStorage.getItem('inv3d.routeElbow') === '45' ? '45' : '90'; } catch { return '90'; } });
  const setE = (v: '90' | '45') => { setElb(v); try { localStorage.setItem('inv3d.routeElbow', v); } catch { /* */ } void import('./routeto').then((m) => m.setRouteElbow(Number(v) as 45)); };
  useEffect(() => { void import('./routeto').then((m) => m.setRouteElbow(Number(elb) as 45)); }, []);
  const go = () => { const p = xyz.map((v) => parseFloat(v.replace(',', '.')) || 0) as [number, number, number]; onClose(); void import('./routeto').then((m) => { m.setRouteElbow(Number(elb) as 45); return m.routeTo(occ, ep, { point: p }); }); };
  return (
    <Modal title="Tender hasta…" onClose={onClose}>
      <p className="phelp">Desde <b>{F?.name ?? ep}</b> en ({F ? [F.P.x, F.P.y, F.P.z].map((v) => Math.round(v)).join(', ') : '?'}) mirando a {F ? ['X', 'Y', 'Z'][[Math.abs(F.D.x), Math.abs(F.D.y), Math.abs(F.D.z)].indexOf(Math.max(Math.abs(F.D.x), Math.abs(F.D.y), Math.abs(F.D.z)))] : '?'}. Se generan tramos rectos y codos (de 90° o, con «45°», esquinas achaflanadas con dos codos de 45°); las longitudes descuentan lo que ocupa cada codo y los tramos largos se dividen según Opciones (máx. {s.settings.segMaxL ?? 1500} mm / {s.settings.segMaxKg ?? 80} kg).</p>
      <Row label="Codos"><Seg value={elb} onChange={setE} options={[['90', '90° (ortogonal)'], ['45', '45° (esquinas achaflanadas)']]} /></Row>
      {elb === '45' && <p className="phelp">Cada esquina se resuelve con dos codos de 45° y un tramo inclinado tan largo como permitan los tramos; si no cabe, esa esquina va con codo de 90°.</p>}
      <div className="plabel">Punto de destino (mm)</div>
      <div className="fp-xyz">{(['X', 'Y', 'Z'] as const).map((L, i) => <label key={L}>{L} <input value={xyz[i]} onChange={(e) => { const v = [...xyz]; v[i] = e.target.value; setXyz(v); }} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') go(); }} /></label>)}</div>
      <div className="modal-btns">
        <button className="btn" title="Haz clic en una boca libre de otro componente: el tendido llega a ella y se une" onClick={() => { onClose(); useStore.setState({ routePick: { occ, ep }, createTarget: null }); s.setTool('asmCreatePick'); s.notify('Tender hasta: haz clic en la boca (ePoint) de destino · Esc cancela'); }}>Elegir boca de destino…</button>
        <span className="grow" /><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" onClick={go}>Tender</button>
      </div>
    </Modal>
  );
}

/** Primer componente de un ensamblaje vacío: ePoint de la pieza que se conecta al punto de destino, coordenadas,
 *  orientación (hacia dónde mira ese ePoint) y giro sobre su eje. */
function FirstPlaceStep({ pid, extras = [], onBack, onClose }: { pid: string; extras?: string[]; onBack?: () => void; onClose: () => void }) {
  const s = useStore();
  const d = s.docs.find((x) => x.id === pid);
  const isPart = d?.kind === 'part';
  const all = isPart ? partEPoints(s.docData(pid) as PartDoc).filter((e) => e.kind !== 'composite' && !e.inactive) : [];
  // primero las bocas propias (ep1, ep2…), después el ePoint de inserción y el origen
  const eps = [...all.filter((e) => !e.isDefault), ...all.filter((e) => e.isDefault)];
  const opts: { id: string; label: string; p: V3; dir: V3 }[] = [
    ...eps.map((e) => ({ id: e.id, label: `${e.isDefault ? '' : `${e.id} · `}${e.name}${e.isDefault ? ' (ePoint de inserción)' : ` · ${EP_KIND_NAMES[e.kind]}`} · en (${e.point.map((v) => +(+v).toFixed(1)).join(', ')})`, p: e.point as V3, dir: v3.norm(e.dir as V3) as V3 })),
    { id: '__origin', label: 'Origen de la pieza', p: [0, 0, 0], dir: [0, 0, 1] },
  ];
  const [sel, setSel] = useState(opts[0].id);
  const ref = opts.find((o) => o.id === sel) ?? opts[0];
  const [dest, setDest] = useState<string[]>(['0', '0', '0']);
  const [face, setFace] = useState<'keep' | '+X' | '-X' | '+Y' | '-Y' | '+Z' | '-Z'>('keep');
  const [roll, setRoll] = useState('0');
  const [grounded, setGrounded] = useState(true);
  const wps = (s.asm.workPoints ?? []) as { id: string; name: string; p?: V3; point?: V3 }[];
  const D = dest.map((v) => parseFloat(v.replace(',', '.')) || 0) as V3;
  const AX: Record<string, V3> = { '+X': [1, 0, 0], '-X': [-1, 0, 0], '+Y': [0, 1, 0], '-Y': [0, -1, 0], '+Z': [0, 0, 1], '-Z': [0, 0, -1] };
  const quat = (): [number, number, number, number] => {
    // 1) el ePoint mira hacia la dirección elegida; 2) giro sobre esa dirección
    const from = ref.dir, to = face === 'keep' ? from : AX[face];
    const c = v3.cross(from, to), dt = v3.dot(from, to);
    let q1: [number, number, number, number];
    if (dt < -0.999999) { const ax = v3.norm(v3.cross(from, Math.abs(from[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])); q1 = [ax[0], ax[1], ax[2], 0]; }
    else { const w = 1 + dt, n = Math.hypot(c[0], c[1], c[2], w); q1 = [c[0] / n, c[1] / n, c[2] / n, w / n]; }
    const th = ((parseFloat(roll.replace(',', '.')) || 0) * Math.PI) / 180, h = Math.sin(th / 2);
    const qr: [number, number, number, number] = [to[0] * h, to[1] * h, to[2] * h, Math.cos(th / 2)];
    return q.mul(qr, q1) as [number, number, number, number];
  };
  const ok = () => {
    const qq = quat();
    const pr = q.rotate(qq, ref.p);
    const pos = D.map((v, i) => Math.round((v - pr[i]) * 1e6) / 1e6) as V3;
    const where = `en (${D.map((v) => +v.toFixed(3)).join(', ')})`;
    onClose();
    asmActions.startPlace(pid, extras, { pos, quat: qq, grounded, label: `${ref.id === '__origin' ? 'por su origen' : `por «${ref.label.replace(/ \(.*\)$/, '').replace(/ · .*$/, '')}»`} ${where}${face !== 'keep' ? `, mirando a ${face}` : ''}${parseFloat(roll) ? `, girada ${roll}°` : ''}${grounded ? ', fijo' : ''}` });
  };
  const enter = (e: React.KeyboardEvent) => { e.stopPropagation(); if (e.key === 'Enter') ok(); };
  return (
    <Modal title="Colocar primer componente" onClose={onClose}>
      <p className="phelp"><b>{d?.fileName}</b> es el primer componente del ensamblaje. Elige qué <b>ePoint</b> de la pieza se conecta al <b>punto de destino</b> y cómo se orienta. Las piezas siguientes se conectan por sus ePoints a los de esta.</p>
      <div className="plabel">1 · ePoint de la pieza que se conecta</div>
      <select value={sel} onChange={(e) => setSel(e.target.value)} style={{ width: '100%' }}>
        {opts.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
      <div className="plabel">2 · Punto de destino en el ensamblaje (mm)</div>
      <div className="fp-xyz">
        {(['X', 'Y', 'Z'] as const).map((L, i) => (
          <label key={L}>{L} <input value={dest[i]} onChange={(e) => { const v = [...dest]; v[i] = e.target.value; setDest(v); }} onKeyDown={enter} /></label>
        ))}
      </div>
      <div className="modal-btns" style={{ marginTop: 4, justifyContent: 'flex-start' }}>
        <button className="btn sm" onClick={() => setDest(['0', '0', '0'])}>Origen 0, 0, 0</button>
        {wps.map((w) => { const P = (w.p ?? w.point) as V3 | undefined; return P ? <button key={w.id} className="btn sm" onClick={() => setDest(P.map((v) => String(+v.toFixed(3))))}>{w.name}</button> : null; })}
      </div>
      <div className="plabel">3 · Orientación</div>
      <Row label="El ePoint mira hacia"><select value={face} onChange={(e) => setFace(e.target.value as typeof face)}>
        <option value="keep">Como en la pieza ({ref.dir.map((v) => +v.toFixed(2)).join(', ')})</option>
        {Object.keys(AX).map((k) => <option key={k} value={k}>{k}</option>)}
      </select></Row>
      <Row label="Giro sobre su eje (°)"><span style={{ display: 'flex', gap: 4 }}>
        <input value={roll} onChange={(e) => setRoll(e.target.value)} onKeyDown={enter} style={{ width: 70 }} />
        {['0', '90', '180', '270'].map((r) => <button key={r} className={`btn sm ${roll === r ? 'primary' : ''}`} onClick={() => setRoll(r)}>{r}°</button>)}
      </span></Row>
      <label className="fp-r"><input type="checkbox" checked={grounded} onChange={(e) => setGrounded(e.target.checked)} /> Fijo (anclado en esa posición)</label>
      <div className="modal-btns">{onBack && <button className="btn" onClick={onBack}>← Volver</button>}<span className="grow" />
        <button className="btn" onClick={onClose}>Cancelar</button>
        <button className="btn primary" onClick={ok}>Aceptar</button></div>
    </Modal>
  );
}

/** Eje (E1…) o punto (pt1…) auxiliar del ensamblaje: coordenadas o designación en el modelo (vértice, arista, cara, centro de arco) */
function AsmAuxPanel({ aux, onClose }: { aux: 'axis' | 'point'; onClose: () => void }) {
  const s = useStore();
  const list = aux === 'axis' ? s.asm.workAxes ?? [] : s.asm.workPoints ?? [];
  const [name, setName] = useState(() => auxName(aux === 'axis' ? 'E' : 'pt', list));
  const [o, setO] = useState<V3>([0, 0, 0]);
  const [dir, setDir] = useState<V3>([0, 0, 1]);
  const [pick, setPick] = useState<null | 'pt' | 'center' | 'normal'>(null);
  useEffect(() => {
    const V = activeView; if (!pick || !V) return;
    V.startPick(pick === 'center' ? 'adv' : pick === 'normal' ? 'face' : 'auto', 'center', (r) => {
      const p = [r.p.x, r.p.y, r.p.z].map((x) => Math.round(x * 1000) / 1000) as V3;
      const n = r.n ? ([r.n.x, r.n.y, r.n.z].map((x) => Math.round(x * 1e4) / 1e4) as V3) : undefined;
      if (pick === 'normal') { if (n) setDir(n); } else { setO(p); if (pick === 'center' && n) setDir(n); }
      setPick(null);
    });
    return () => V.stopPick();
  }, [pick]);
  const num = (v: number, on: (x: number) => void) => <input className="num" type="number" step="any" value={v} onChange={(e) => on(parseFloat(e.target.value) || 0)} onKeyDown={(e) => e.stopPropagation()} style={{ width: 74 }} />;
  const ok = () => {
    if (!name.trim()) return;
    if (aux === 'axis') { if (v3.len(dir) < 1e-9) { s.notify('La dirección del eje no puede ser nula', 'error'); return; } s.commitAsm((a) => { (a.workAxes ??= []).push({ id: uid('wa'), name: name.trim(), origin: o, dir: v3.norm(dir) }); }); }
    else s.commitAsm((a) => { (a.workPoints ??= []).push({ id: uid('wq'), name: name.trim(), origin: o }); });
    s.notify(`${name.trim()} creado`); onClose();
  };
  return (
    <div className="fem-panel ep-panel" role="dialog" aria-label={aux === 'axis' ? 'Eje auxiliar' : 'Punto auxiliar'}>
      <div className="modal-head"><span>{aux === 'axis' ? 'Eje auxiliar del ensamblaje' : 'Punto auxiliar del ensamblaje'}</span><button className="x" onClick={onClose} aria-label="Cerrar"><Icon name="close" size={18} /></button></div>
      <div className="modal-body">
        <div className="fem-row">Nombre <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.stopPropagation()} style={{ flex: 1 }} /></div>
        <div className="fem-row">{aux === 'axis' ? 'Origen' : 'Punto'} X {num(o[0], (x) => setO([x, o[1], o[2]]))} Y {num(o[1], (x) => setO([o[0], x, o[2]]))} Z {num(o[2], (x) => setO([o[0], o[1], x]))}</div>
        <div className="fem-row"><button className={`btn sm ${pick === 'pt' ? 'primary' : ''}`} onClick={() => setPick(pick === 'pt' ? null : 'pt')}>{pick === 'pt' ? 'Designa vértice, arista o cara…' : 'Elegir punto en el modelo'}</button>
          {aux === 'axis' && <button className={`btn sm ${pick === 'center' ? 'primary' : ''}`} title="Eje de un taladro o cilindro: clic en su arista circular" onClick={() => setPick(pick === 'center' ? null : 'center')}>{pick === 'center' ? 'Clic en arista circular…' : 'Eje de arista circular'}</button>}</div>
        {aux === 'axis' && <>
          <div className="fem-row">Dirección {num(dir[0], (x) => setDir([x, dir[1], dir[2]]))} {num(dir[1], (x) => setDir([dir[0], x, dir[2]]))} {num(dir[2], (x) => setDir([dir[0], dir[1], x]))}</div>
          <div className="fem-row seg-mini">{(['X', 'Y', 'Z'] as const).map((a, i) => <button key={a} onClick={() => setDir([i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0])}>{a}</button>)}
            <button className={pick === 'normal' ? 'on' : ''} onClick={() => setPick(pick === 'normal' ? null : 'normal')}>Normal de cara</button></div>
        </>}
        <p className="muted" style={{ fontSize: 11.5, margin: 0 }}>Sirve de referencia para restringir componentes{aux === 'axis' ? ' (coaxial con el eje)' : ''}. Se ve en el árbol en «Auxiliares».</p>
        <div className="modal-btns"><span className="grow" /><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" onClick={ok}>Aceptar</button></div>
      </div>
    </div>
  );
}

/** Atajos de teclado: crear, cambiar, quitar y restablecer (se guardan en los ajustes) */
function KeysDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const map = s.settings.keymap ?? {};
  const [q, setQ] = useState('');
  const [ctxF, setCtxF] = useState<Ctx | ''>('');
  const [cap, setCap] = useState<{ id: string; replace?: string } | null>(null);
  const [tab, setTab] = useState<'keys' | 'mouse'>('keys');
  const save = (m: Record<string, string[]>) => s.set({ settings: { ...s.settings, keymap: m } });
  const setKeys = (id: string, keys: string[]) => { const c = COMMANDS.find((x) => x.id === id)!; const m = { ...map }; if (JSON.stringify(keys) === JSON.stringify(c.keys)) delete m[id]; else m[id] = keys; save(m); };
  // captura de la combinación
  useEffect(() => {
    if (!cap) return;
    const on = async (e: KeyboardEvent) => {
      e.preventDefault(); e.stopPropagation();
      if (e.key === 'Escape') { setCap(null); return; }
      const combo = comboOf(e); if (!combo) return;
      const c = COMMANDS.find((x) => x.id === cap.id)!;
      const cur = keysOf(c, map).filter((k) => k !== cap.replace);
      const others = conflicts(combo, c.ctx, c.id);
      setCap(null);
      if (others.length && !(await s.ask(`${combo} ya lo usa «${others.map((o) => o.label).join('», «')}». ¿Asignarlo a «${c.label}» y quitarlo de ahí?`, 'Reasignar'))) return;
      const m = { ...(useStore.getState().settings.keymap ?? {}) };
      for (const o of others) m[o.id] = keysOf(o, m).filter((k) => k !== combo);
      const nk = [...cur.filter((k) => k !== combo), combo];
      if (JSON.stringify(nk) === JSON.stringify(c.keys)) delete m[c.id]; else m[c.id] = nk;
      save(m);
    };
    window.addEventListener('keydown', on, true);
    return () => window.removeEventListener('keydown', on, true);
  }, [cap]);
  const list = COMMANDS.filter((c) => (!ctxF || c.ctx === ctxF) && (!q || (c.label + ' ' + keysOf(c, map).join(' ')).toLowerCase().includes(q.toLowerCase())));
  return (
    <Modal title="Atajos de teclado" onClose={onClose} wide>
      <div className="seg-mini" style={{ marginBottom: 8 }}><button className={tab === 'keys' ? 'on' : ''} onClick={() => setTab('keys')}>Teclado (editable)</button><button className={tab === 'mouse' ? 'on' : ''} onClick={() => setTab('mouse')}>Ratón y otras teclas</button></div>
      {tab === 'mouse' ? <table className="ptable kv"><tbody>{SHORTCUTS.map(([k, v]) => <tr key={k}><td><kbd>{k}</kbd></td><td>{v}</td></tr>)}</tbody></table> : <>
        <div className="fem-row"><input placeholder="Buscar comando o tecla…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.stopPropagation()} style={{ flex: 1 }} />
          <select value={ctxF} onChange={(e) => setCtxF(e.target.value as Ctx | '')}><option value="">Todos los entornos</option>{Object.entries(CTX_NAMES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
        <div className="keys-list">
          <table className="ptable">
            <thead><tr><th>Comando</th><th>Entorno</th><th>Atajos</th><th></th></tr></thead>
            <tbody>{list.map((c) => {
              const ks = keysOf(c, map), custom = !!map[c.id];
              return (
                <tr key={c.id} className={custom ? 'custom' : ''}>
                  <td>{c.label}</td>
                  <td className="muted">{CTX_NAMES[c.ctx]}</td>
                  <td>{ks.map((k) => <span key={k} className="kchip"><kbd>{k}</kbd><button title="Cambiar" onClick={() => setCap({ id: c.id, replace: k })}>✎</button><button title="Quitar" onClick={() => setKeys(c.id, ks.filter((x) => x !== k))}>✕</button></span>)}
                    {cap?.id === c.id && <span className="kcap">Pulsa la combinación… (Esc cancela)</span>}</td>
                  <td style={{ whiteSpace: 'nowrap' }}><button className="btn sm" title="Añadir un atajo nuevo" onClick={() => setCap({ id: c.id })}>＋</button>{custom && <button className="btn sm" title="Restablecer el atajo por defecto" onClick={() => setKeys(c.id, c.keys)}>↺</button>}</td>
                </tr>
              );
            })}</tbody>
          </table>
        </div>
        <p className="phelp">＋ añade un atajo (pulsa la combinación), ✎ lo cambia y ✕ lo quita. Si la combinación ya se usa en el mismo entorno, se pregunta antes de reasignarla. Los cambios se guardan en los ajustes.</p>
      </>}
      <div className="modal-btns"><button className="btn" onClick={async () => { if (await s.ask('¿Restablecer todos los atajos de teclado a los de por defecto?', 'Restablecer')) save({}); }}>Restablecer todo</button><span className="grow" /><button className="btn primary" onClick={onClose}>Cerrar</button></div>
    </Modal>
  );
}

/** Referencias a objetos (tipo osnap de AutoCAD) */
/** Proyectar la geometría de otro boceto (otra operación) sobre el boceto activo */
function ProjSketchDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const sks = s.doc.features.filter((f) => f.type === 'sketch' && f.id !== s.sketchId && !f.suppressed);
  const [id, setId] = useState(sks[sks.length - 1]?.id ?? '');
  return (
    <Modal title="Proyectar geometría de otra operación" onClose={onClose}>
      {sks.length ? <Row label="Boceto"><select value={id} onChange={(e) => setId(e.target.value)}>{sks.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></Row>
        : <p className="phelp">No hay otros bocetos en la pieza.</p>}
      <p className="phelp">Las líneas se proyectan siempre como líneas; círculos y arcos se conservan si los planos son paralelos (si no, pasan a spline). Para proyectar aristas del sólido usa <b>Proyectar geometría</b> y haz clic en ellas.</p>
      <div className="modal-btns"><span className="grow" /><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" disabled={!id} onClick={() => { onClose(); partActions.projectSketch(id); }}>Proyectar</button></div>
    </Modal>
  );
}

/** Proyectar un boceto sobre una cara plana / plano (nuevo boceto 2D) o sobre una superficie (boceto 3D) */
function ProjToDialog({ onClose, mode }: { onClose: () => void; mode: 'face' | 'surf' }) {
  const s = useStore();
  const sks = s.doc.features.filter((f) => f.type === 'sketch' && !f.suppressed);
  const [id, setId] = useState(sks[sks.length - 1]?.id ?? '');
  const go = () => { onClose(); s.set({ projSrc: id }); s.setTool(mode === 'face' ? 'projFace' : 'projSurf'); };
  return (
    <Modal title={mode === 'face' ? 'Proyectar sobre cara o plano' : 'Proyectar sobre superficie'} onClose={onClose}>
      {sks.length ? <Row label="Geometría (boceto)"><select value={id} onChange={(e) => setId(e.target.value)}>{sks.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></Row>
        : <p className="phelp">No hay bocetos que proyectar.</p>}
      <p className="phelp">{mode === 'face'
        ? 'Después haz clic en una cara plana de la pieza o en un plano: se crea un boceto nuevo en ella con la geometría proyectada (referencia fija).'
        : 'Después haz clic en la cara (curva o plana) de destino: la geometría se proyecta en la dirección normal de su boceto y queda como curvas de un boceto 3D.'}</p>
      <div className="modal-btns"><span className="grow" /><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" disabled={!id} onClick={go}>Elegir {mode === 'face' ? 'cara o plano' : 'superficie'}</button></div>
    </Modal>
  );
}

function OsnapDialog({ onClose }: { onClose: () => void }) {
  useStore((s) => s.settings.osnap);
  const c = osCfg();
  const set = (m: OsMode, v: boolean) => setOsCfg({ modes: OS_MODES.filter((x) => (x === m ? v : c.modes.has(x))) });
  return (
    <Modal title="Referencias a objetos" onClose={onClose}>
      <label className="check"><input type="checkbox" checked={c.on} onChange={(e) => setOsCfg({ on: e.target.checked })} /> <b>Referencias a objetos activadas (F3)</b></label>
      <div className="os-grid">
        {OS_MODES.map((m) => (
          <label key={m} className="check"><input type="checkbox" checked={c.modes.has(m)} onChange={(e) => set(m, e.target.checked)} />
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="#d99400" strokeWidth="1.6" dangerouslySetInnerHTML={{ __html: OS_GLYPH[m] }} /> {OS_NAMES[m]}</label>
        ))}
      </div>
      <p className="phelp">Funcionan al dibujar en el boceto y al designar puntos en el 3D (auxiliares, Modo de recorte…). Perpendicular y tangente se calculan desde el punto anterior de la línea. El botón <b>REFENT</b> de la barra de estado las activa o desactiva.</p>
      <div className="modal-btns"><button className="btn" onClick={() => setOsCfg({ modes: [...OS_MODES] })}>Seleccionar todo</button><button className="btn" onClick={() => setOsCfg({ modes: [] })}>Borrar todo</button><span className="grow" /><button className="btn primary" onClick={onClose}>Aceptar</button></div>
    </Modal>
  );
}

/** Nuevo boceto sobre auxiliares: por un punto (paralelo a XY/XZ/YZ) o por punto y eje (normal al eje) */
function AuxSketchDialog({ onClose, init }: { onClose: () => void; init?: { pt?: string; ax?: string } }) {
  const s = useStore();
  const pts = s.doc.features.filter((f) => (f.type === 'workpoint' || f.type === 'workaxis') && !f.suppressed);
  const axes = s.doc.features.filter((f) => f.type === 'workaxis' && !f.suppressed);
  const [pt, setPt] = useState(init?.pt ?? pts.find((f) => f.type === 'workpoint')?.id ?? 'O');
  const [mode, setMode] = useState<'std' | 'axis'>(init?.ax ? 'axis' : 'std');
  const [on, setOn] = useState<StdPlane>('XY');
  const [ax, setAx] = useState(init?.ax ?? axes[0]?.id ?? 'Z');
  const go = () => { onClose(); s.startSketch(mode === 'axis' ? { kind: 'aux', pt, ax } : { kind: 'aux', pt, on }); };
  return (
    <Modal title="Boceto en auxiliar" onClose={onClose}>
      <Row label="Punto"><select value={pt} onChange={(e) => setPt(e.target.value)}>
        <option value="O">Origen (0, 0, 0)</option>
        {pts.map((f) => <option key={f.id} value={f.id}>{f.name}{f.type === 'workaxis' ? ' (origen del eje)' : ''}</option>)}
      </select></Row>
      <div className="fp-opts">
        <label className="fp-r"><input type="radio" checked={mode === 'std'} onChange={() => setMode('std')} /> Paralelo a
          <span className="seg-mini">{(['XY', 'XZ', 'YZ'] as StdPlane[]).map((p) => <button key={p} className={on === p ? 'on' : ''} disabled={mode !== 'std'} onClick={() => setOn(p)}>{p}</button>)}</span></label>
        <label className="fp-r"><input type="radio" checked={mode === 'axis'} onChange={() => setMode('axis')} /> Normal al eje
          <select value={ax} disabled={mode !== 'axis'} onChange={(e) => setAx(e.target.value)}>
            {['X', 'Y', 'Z'].map((a) => <option key={a} value={a}>Eje {a}</option>)}
            {axes.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select></label>
      </div>
      <p className="phelp">Los auxiliares se crean en <b>Modelo 3D › Operaciones de trabajo</b>: planos P1, P2…, ejes E1, E2… y puntos pt1, pt2…. El boceto sigue al punto y al eje si cambian.</p>
      <div className="modal-btns"><span className="grow" /><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" onClick={go}>Crear boceto</button></div>
    </Modal>
  );
}

function ContentDialog({ onClose, init, size0 }: { onClose: () => void; init?: string; size0?: string }) {
  const [fam, setFam] = useState(init && CONTENT.some((c) => c.id === init) ? init : CONTENT[0].id);
  const kind = useStore((s) => s.kind);
  const F = CONTENT.find((f) => f.id === fam)!;
  const [size, setSize] = useState(size0 && F.sizes.includes(size0) ? size0 : F.sizes[2] ?? F.sizes[0]);
  const lens = F.lengths?.(size) ?? [];
  const defL = (l: number[]) => (F.defLen != null && l.includes(F.defLen) ? F.defLen : l[Math.floor(l.length / 3)]);
  const [len, setLen] = useState(defL(lens) ?? 0);
  useEffect(() => { const sz = F.sizes.includes(size) ? size : size0 && F.sizes.includes(size0) ? size0 : F.sizes[Math.min(2, F.sizes.length - 1)]; setSize(sz); const l = F.lengths?.(sz) ?? []; if (l.length) setLen(defL(l)); }, [fam]);
  const cats = [...new Set(CONTENT.map((c) => c.category))];
  return (
    <Modal title="Centro de contenido" onClose={onClose} wide>
      <div className="cc">
        <div className="cc-tree">
          {cats.map((c) => (<div key={c}><div className="cc-cat">{c}</div>{CONTENT.filter((x) => x.category === c).map((x) => (
            <button key={x.id} className={`cc-item ${x.id === fam ? 'on' : ''}`} onClick={() => setFam(x.id)}><b>{x.std}</b><span>{x.name}</span></button>
          ))}</div>))}
        </div>
        <div className="cc-form">
          <div className="psec-title">{F.name} · {F.std}</div>
          <Row label="Tamaño"><select value={size} onChange={(e) => setSize(e.target.value)}>{F.sizes.map((z) => <option key={z}>{z}</option>)}</select></Row>
          {lens.length > 0 && <Row label={F.lenLabel ?? 'Longitud'}><select value={len} onChange={(e) => setLen(Number(e.target.value))}>{lens.map((l) => <option key={l} value={l}>{F.fmtLen ? `${F.fmtLen(l)} (${l} mm)` : `${l} mm`}</option>)}</select></Row>}
          {F.category === 'Juntas' && <p className="phelp">Ø interior = Ø exterior del tubo y Ø exterior tangente a los pernos de la brida. Espirometálica: aros y espiral con medidas aproximadas a partir de la brida. Tiene un ePoint en cada cara: al colocarla desde la cara de una brida queda apoyada contra ella, y la brida siguiente se une a su otra cara.</p>}
          <p className="phelp">{kind === 'assembly' ? 'Se crea una pieza paramétrica normalizada (con sus eProperties y rosca cosmética) y se coloca en el ensamblaje. Después se restringe con Insertar o Coincidir.' : 'Se crea una pieza paramétrica normalizada (con sus eProperties y rosca cosmética) y se abre como documento nuevo.'}</p>
          <div className="modal-btns"><span className="grow" /><button className="btn" onClick={onClose}>Cancelar</button>
            <button className="btn primary" onClick={() => { asmActions.placeContent(F.id, size, len); onClose(); }}>{kind === 'assembly' ? 'Colocar' : 'Crear pieza'}</button></div>
        </div>
      </div>
    </Modal>
  );
}

/** Mecánica › Fijación: tornillo + arandela(s) + tuerca, o tuerca + arandela + espárrago + arandela + tuerca, según el espesor a abarcar y la junta */
function FastenerDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const d = (s.dialog?.kind === 'fastener' ? s.dialog.fx : {}) as FastDraft;
  const up = (p: Partial<FastDraft>) => { const dl = useStore.getState().dialog; if (dl?.kind === 'fastener') useStore.setState({ dialog: { ...dl, fx: { ...dl.fx, ...p } } }); };
  const std = d.std ?? 'EN', kind = d.kind ?? 'bolt';
  const sizes = FASTENER_SIZES[std];
  const size = d.size && sizes.includes(d.size) ? d.size : sizes[std === 'EN' ? 5 : 1];
  const grip = Number(d.grip ?? 40), gk = d.gasket ? Number(d.gasketT ?? (std === 'EN' ? 2 : 3.2)) : 0;
  const plan = planFix(std, size, kind, grip, gk, !!d.headWasher);
  const f = fsize(std, size);
  const n = d.holes?.length ?? 0;
  return (
    <Modal title="Fijación" onClose={onClose} float>
      <Row label="Norma"><Seg value={std} onChange={(v) => up({ std: v, size: undefined })} options={[['EN', 'EN / ISO (métrica)'], ['ASME', 'ASME (pulgadas)']]} /></Row>
      <Row label="Conjunto"><Seg value={kind} onChange={(v) => up({ kind: v })} options={[['bolt', 'Tornillo + arandela + tuerca'], ['stud', 'Espárrago + 2 tuercas']]} /></Row>
      {kind === 'bolt' && <label className="check"><input type="checkbox" checked={!!d.headWasher} onChange={(e) => up({ headWasher: e.target.checked })} />Arandela también bajo la cabeza</label>}
      <Row label="Taladro"><button className={`btn ${s.tool === 'fastHole' ? 'on' : ''}`} onClick={() => s.setTool(s.tool === 'fastHole' ? null : 'fastHole')}>{n ? `${n} taladro(s) elegido(s)` : 'Elegir taladro…'}</button></Row>
      <label className="check"><input type="checkbox" checked={d.all !== false} onChange={(e) => up({ all: e.target.checked })} />Todos los taladros iguales de esa pieza (p. ej. los de la brida)</label>
      {d.flange ? <div className="pick-info">Brida reconocida: <b>{d.flange}</b> · montaje {kind === 'stud' ? 'espárrago + 2 tuercas (ASME B16.5)' : 'tornillo + tuerca (EN 1515-1)'}</div>
        : n > 0 && <div className="pick-info">Pieza sin datos de brida: métrica según el Ø del taladro</div>}
      <Row label="Métrica"><select value={size} onChange={(e) => up({ size: e.target.value })}>{sizes.map((z) => <option key={z}>{z}</option>)}</select>{f && <span className="ro" style={{ marginLeft: 6 }}>{f.thread}</span>}</Row>
      <Row label="Espesor a abarcar"><input className="num" type="number" value={grip} onChange={(e) => up({ grip: e.target.value })} style={{ width: 80 }} /> <span className="ro">mm {n ? '(medido en el modelo; huecos de hasta 10 mm se suman)' : ''}</span></Row>
      <label className="check"><input type="checkbox" checked={!!d.gasket} onChange={(e) => up({ gasket: e.target.checked })} />Sumar la junta{d.gasketName ? ` ${d.gasketName}` : ''} (no modelada{n && d.holes?.[0]?.gap ? `; ya hay ${d.holes[0].gap} mm de hueco medido` : ''})</label>
      {d.gasket && <Row label="Espesor de junta"><input className="num" type="number" value={d.gasketT ?? (std === 'EN' ? 2 : 3.2)} onChange={(e) => up({ gasketT: e.target.value })} style={{ width: 80 }} /> <span className="ro">mm</span></Row>}
      {plan && f && (
        <div className="psec">
          <div className="psec-title">Resultado</div>
          <p className="phelp" style={{ margin: 0 }}>
            {kind === 'bolt' ? `Tornillo ${f.name} × ${plan.lengthLbl}${std === 'ASME' ? ` (${plan.L} mm)` : ''}` : `Espárrago ${f.name} × ${plan.lengthLbl}${std === 'ASME' ? ` (${plan.L} mm)` : ''}`}
            {` · ${kind === 'bolt' ? (d.headWasher ? 2 : 1) : 2} arandela(s) · ${kind === 'bolt' ? 1 : 2} tuerca(s)`}<br />
            Sobresale {plan.projection} mm por la tuerca (mínimo {std === 'ASME' ? `2 hilos = ${r2n(plan.minProj)} mm` : '10 mm'}){n ? ` · ${n} conjunto(s), restringidos al agujero (Insertar)` : ''}
          </p>
        </div>
      )}
      <div className="modal-btns"><span className="grow" /><button className="btn" onClick={onClose}>Cancelar</button>
        <button className="btn primary" disabled={!plan || !n} onClick={() => { asmActions.placeFasteners(); }}>Colocar</button></div>
    </Modal>
  );
}
const r2n = (x: number) => Math.round(x * 100) / 100;

function CompPatternDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const occ = s.asm.occurrences.find((o) => o.id === s.selItem);
  const [kind, setKind] = useState<'rect' | 'circ'>('rect');
  const [dir, setDir] = useState<'X' | 'Y' | 'Z'>('X');
  const [n, setN] = useState('3'); const [d, setD] = useState('50 mm');
  const [dir2, setDir2] = useState<'' | 'X' | 'Y' | 'Z'>(''); const [n2, setN2] = useState('2'); const [d2, setD2] = useState('50 mm');
  const [count, setCount] = useState('6'); const [ang, setAng] = useState('360 deg');
  return (
    <Modal title="Patrón de componentes" onClose={onClose}>
      {!occ ? <p className="phelp">Selecciona antes un componente en el visor o en el navegador.</p> : (<>
        <Row label="Componente"><span className="ro">{occ.name}</span></Row>
        <Row label="Tipo"><Seg value={kind} onChange={setKind} options={[['rect', 'Rectangular'], ['circ', 'Circular']]} /></Row>
        {kind === 'rect' ? (<>
          <Row label="Dirección 1"><Seg value={dir} onChange={setDir} options={[['X', 'X'], ['Y', 'Y'], ['Z', 'Z']]} /></Row>
          <Row label="Cantidad"><Expr value={n} unit="ul" onCommit={setN} /></Row><Row label="Separación"><Expr value={d} onCommit={setD} /></Row>
          <Row label="Dirección 2"><Seg value={dir2} onChange={setDir2} options={[['', '—'], ['X', 'X'], ['Y', 'Y'], ['Z', 'Z']]} /></Row>
          {dir2 && (<><Row label="Cantidad"><Expr value={n2} unit="ul" onCommit={setN2} /></Row><Row label="Separación"><Expr value={d2} onCommit={setD2} /></Row></>)}
        </>) : (<>
          <Row label="Eje (origen)"><Seg value={dir} onChange={setDir} options={[['X', 'X'], ['Y', 'Y'], ['Z', 'Z']]} /></Row>
          <Row label="Cantidad"><Expr value={count} unit="ul" onCommit={setCount} /></Row><Row label="Ángulo total"><Expr value={ang} unit="deg" onCommit={setAng} /></Row>
        </>)}
      </>)}
      <div className="modal-btns"><span className="grow" /><button className="btn" onClick={onClose}>Cancelar</button>
        <button className="btn primary" disabled={!occ} onClick={() => { asmActions.patternComponent(occ!.id, kind === 'rect' ? { kind, dir, n, d, dir2, n2, d2 } : { kind, dir, count, angle: ang }); onClose(); }}>Aceptar</button></div>
    </Modal>
  );
}

function InterfDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const [busy, setBusy] = useState(true);
  useEffect(() => { asmActions.interference().finally(() => setBusy(false)); }, []);
  const name = (id: string) => s.asm.occurrences.find((o) => o.id === id)?.name ?? s.asm.frames.find((f) => f.id === id)?.name ?? id;
  const list = s.interf ?? [];
  return (
    <Modal title="Análisis de interferencias" onClose={() => { onClose(); }} wide>
      {busy ? <p className="phelp">Calculando intersecciones entre todos los componentes…</p> : !list.length ? <p className="ok-msg">No se han encontrado interferencias.</p> : (
        <table className="ptable"><thead><tr><th>#</th><th>Componente 1</th><th>Componente 2</th><th>Volumen</th></tr></thead>
          <tbody>{list.map((x, i) => <tr key={i}><td>{i + 1}</td><td>{name(x.a)}</td><td>{name(x.b)}</td><td>{fmt(x.volume, 2)} mm³</td></tr>)}</tbody></table>
      )}
      {!busy && list.length > 0 && <p className="phelp">Las zonas de interferencia se muestran en rojo en el visor hasta cerrar este cuadro.</p>}
      <div className="modal-btns"><span className="grow" /><button className="btn primary" onClick={() => { s.set({ interf: null }); onClose(); }}>Cerrar</button></div>
    </Modal>
  );
}

function SpaceMouseDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const [st, setSt] = useState(getSmSettings());
  const up = (p: Partial<SmSettings>) => { const n = { ...st, ...p }; setSt(n); setSmSettings(n); };
  return (
    <Modal title="Ratón 3D (3Dconnexion)" onClose={onClose}>
      <Row label="Estado"><span className={`ro ${s.spaceMouse ? 'strong' : ''}`}>{s.spaceMouse ? `${s.spaceMouse} conectado` : 'Sin conectar'}</span></Row>
      {!webHidAvailable() && <Err text="Este navegador no admite WebHID. Usa Chrome o Edge de escritorio (en Firefox se detecta como mando si el sistema lo expone)." />}
      <Row label="Velocidad"><input type="range" min={0.2} max={3} step={0.1} value={st.speed} onChange={(e) => up({ speed: Number(e.target.value) })} /><span className="ro" style={{ marginLeft: 8 }}>{st.speed.toFixed(1)}×</span></Row>
      <label className="check"><input type="checkbox" checked={st.invT} onChange={(e) => up({ invT: e.target.checked })} />Invertir encuadre (X, Y)</label>
      <label className="check"><input type="checkbox" checked={st.invZoom} onChange={(e) => up({ invZoom: e.target.checked })} />Invertir zoom</label>
      <label className="check"><input type="checkbox" checked={st.invR} onChange={(e) => up({ invR: e.target.checked })} />Invertir giros</label>
      <label className="check"><input type="checkbox" checked={st.lockRot} onChange={(e) => up({ lockRot: e.target.checked })} />Bloquear giros (solo encuadre y zoom)</label>
      <label className="check"><input type="checkbox" checked={st.lockPan} onChange={(e) => up({ lockPan: e.target.checked })} />Bloquear encuadre (solo giros y zoom)</label>
      <p className="phelp">Modo objeto: el modelo sigue a la tapa. Botón izquierdo: vista de inicio · botón derecho: ajustar. Funciona con 3DxWare instalado; si no responde, cierra otras aplicaciones que usen el ratón 3D en el navegador. En la vista previa incrustada el navegador puede bloquear el acceso: abre la web directamente.</p>
      <div className="modal-btns"><span className="grow" />
        <button className="btn primary" onClick={() => connectSpaceMouse()}>{s.spaceMouse ? 'Cambiar dispositivo…' : 'Conectar…'}</button>
        <button className="btn" onClick={onClose}>Cerrar</button>
      </div>
    </Modal>
  );
}

function OptionsDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const [tab, setTab] = useState<'gen' | 'folder' | 'libs' | 'drw'>('gen');
  const st = s.settings;
  const setS = (p: Partial<typeof st>) => useStore.setState({ settings: { ...st, ...p } });
  const mats = s.libs.materials;
  const setM = (m: typeof mats) => useStore.setState({ libs: { ...s.libs, materials: m } });
  const txt = (k: 'userName' | 'company', label: string) => <Row label={label}><input value={st[k]} onChange={(e) => setS({ [k]: e.target.value })} onKeyDown={(e) => e.stopPropagation()} /></Row>;
  return (
    <Modal title="Opciones de la aplicación" onClose={onClose} wide>
      <div style={{ marginBottom: 10 }}><Seg value={tab} onChange={setTab} options={[['gen', 'General'], ['folder', 'Carpeta y sesión'], ['libs', 'Bibliotecas'], ['drw', 'Dibujo']]} /></div>
      {tab === 'gen' && (<>
        {txt('userName', 'Usuario (diseñador)')}{txt('company', 'Empresa')}
        <Row label="Material por defecto"><select value={st.defaultMaterial} onChange={(e) => setS({ defaultMaterial: e.target.value })}>{MATERIALS.map((m) => <option key={m.name}>{m.name}</option>)}</select></Row>
        <label className="check"><input type="checkbox" checked={st.showEdges} onChange={(e) => { setS({ showEdges: e.target.checked }); s.set({ showEdges: e.target.checked }); }} />Mostrar aristas en el modelo</label>
        <Row label="Velocidad del zoom (rueda)"><input type="range" min={0.5} max={6} step={0.25} value={st.zoomSpeed ?? 2} onChange={(e) => { const v = +e.target.value; setS({ zoomSpeed: v }); View3D.setZoomSpeed(v); }} style={{ width: 200 }} /><span className="ro" style={{ marginLeft: 8, minWidth: 40 }}>{(st.zoomSpeed ?? 2).toFixed(2)}×</span><button className="btn" style={{ marginLeft: 6 }} onClick={() => { setS({ zoomSpeed: 2 }); View3D.setZoomSpeed(2); }}>Por defecto</button></Row>
        <p className="phelp">El usuario y la empresa rellenan el diseñador de las piezas nuevas y el cajetín de los planos.</p>
        <div className="psec-title" style={{ marginTop: 8 }}>Estilo de iconos</div>
        <IconThemePicker />
      </>)}
      {tab === 'folder' && (<>
        <label className="check"><input type="checkbox" checked={st.restoreSession} onChange={(e) => setS({ restoreSession: e.target.checked })} />Reabrir los documentos de la última sesión al entrar</label>
        <label className="row-l">Inserción de piezas en ensamblajes <select value={st.insertMode ?? 'foran'} onChange={(e) => setS({ insertMode: e.target.value as 'foran' | 'param' })}>
          <option value="foran">Espacial: unida por ePoints a la boca libre de la pieza seleccionada o de la última</option>
          <option value="param">Paramétrica: sigue al cursor y se restringe después</option></select></label>
        <div className="plabel">Tramos rectos de conducto</div>
        <label className="row-l">Longitud máxima (mm) <input type="number" min={200} step={50} value={st.segMaxL ?? 1500} onChange={(e) => setS({ segMaxL: Number(e.target.value) || 1500 })} style={{ width: 90 }} />
          Peso máximo (kg) <input type="number" min={5} step={5} value={st.segMaxKg ?? 80} onChange={(e) => setS({ segMaxKg: Number(e.target.value) || 80 })} style={{ width: 70 }} /></label>
        <label className="row-l">Unión al cortar o dividir <select value={st.segJoint ?? 'tdc'} onChange={(e) => setS({ segJoint: e.target.value as 'tdc' | 'angle' })}><option value="tdc">Brida TDC</option><option value="angle">Marco angular L30×3</option></select>
          Junta (mm) <input type="number" min={1} max={15} step={1} value={st.segGasket ?? 4} onChange={(e) => setS({ segGasket: Number(e.target.value) || 4 })} style={{ width: 55 }} /></label>
        <label className="row-l">Reparto <select value={st.segMode ?? 'max'} onChange={(e) => setS({ segMode: e.target.value as 'max' | 'equal' })}><option value="max">Partes de la longitud máxima que cumple y el resto en la última</option><option value="equal">Partes iguales</option></select>
          Remate mínimo (mm) <input type="number" min={0} step={50} value={st.segMinL ?? 300} onChange={(e) => setS({ segMinL: Math.max(0, Number(e.target.value) || 0) })} style={{ width: 70 }} title="Si la última parte queda más corta, las dos últimas se reparten a partes iguales" /></label>
        <p className="phelp">Los máximos incluyen las bridas y la junta de cada parte: longitud = tramo con sus bridas + junta de su salida; peso = chapa + bridas + junta EPDM.</p>
        <label className="check"><input type="checkbox" checked={st.segAuto ?? true} onChange={(e) => setS({ segAuto: e.target.checked })} />Actualización automática: dividir solos los tramos que pasen de esos máximos (al insertar, al cambiar longitud, sección, chapa o uniones)</label>
        <label className="check"><input type="checkbox" checked={st.autosave} onChange={(e) => setS({ autosave: e.target.checked })} />Autoguardar la sesión en el navegador (cada cambio)</label>
        <label className="check"><input type="checkbox" checked={st.autosaveFolder} onChange={(e) => setS({ autosaveFolder: e.target.checked })} />Autoguardar cada
          <input type="number" min={0.5} step={0.5} value={st.autosaveMin ?? 2} disabled={!st.autosaveFolder} onChange={(e) => setS({ autosaveMin: Math.max(0.5, parseFloat(e.target.value) || 2) })} onKeyDown={(e) => e.stopPropagation()} style={{ width: 56, margin: '0 6px' }} />
          min los documentos ya guardados (en la carpeta o en su fichero), sin preguntar</label>
        <div className="psec-title" style={{ marginTop: 12 }}>Carpeta de trabajo</div>
        {!folderApi.supported() ? <p className="phelp">Este navegador o esta página no permiten acceder a carpetas locales. Abre INV3D directamente en Chrome o Edge (https://jamanteiga.github.io/INV3D/). La configuración se guarda igualmente en el navegador.</p> : (<>
          <Row label="Carpeta"><span className="ro strong">{s.folder.name || '— sin carpeta —'}</span>{s.folder.state === 'prompt' && <span className="ro" style={{ marginLeft: 6 }}>(pendiente de permiso)</span>}</Row>
          <div className="modal-btns">
            <button className="btn" onClick={folderApi.choose}>{s.folder.name ? 'Cambiar carpeta…' : 'Elegir carpeta…'}</button>
            {s.folder.state === 'prompt' && <button className="btn primary" onClick={folderApi.reconnect}>Reconectar</button>}
            {s.folder.name && <button className="btn" onClick={folderApi.forget}>Olvidar</button>}
          </div>
          <p className="phelp">Elige p. ej. C:\Users\jaman\Documents\PROYECTOS. INV3D la recuerda: al entrar basta un clic en «Reconectar». Ctrl+S guarda directamente en ella y la configuración se copia en <b>inv3d-config.json</b> dentro de la carpeta, así que si la carpeta está en OneDrive tendrás la misma configuración en otro PC.</p>
        </>)}
      </>)}
      {tab === 'libs' && (<>
        <div className="psec-title">Materiales propios</div>
        {mats.map((m, i) => (
          <div key={i} className="vr-row">
            <input placeholder="Nombre" value={m.name} onChange={(e) => setM(mats.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)))} onKeyDown={(e) => e.stopPropagation()} />
            <input type="number" title="Densidad kg/m³" style={{ width: 80, flex: 'none' }} value={m.density} onChange={(e) => setM(mats.map((x, j) => (j === i ? { ...x, density: Number(e.target.value) } : x)))} />
            <input type="color" style={{ width: 34, flex: 'none' }} value={m.color} onChange={(e) => setM(mats.map((x, j) => (j === i ? { ...x, color: e.target.value } : x)))} />
            <button className="btn icon" onClick={() => setM(mats.filter((_, j) => j !== i))}><Icon name="trash" size={14} /></button>
          </div>
        ))}
        <button className="btn" onClick={() => setM([...mats, { name: 'Material nuevo', density: 7850, color: '#b9bec6' }])}>Añadir material</button>
        <div className="psec-title" style={{ marginTop: 12 }}>Copiar la configuración</div>
        <div className="modal-btns">
          <button className="btn" onClick={() => saveText(exportConfig(), 'inv3d-config.json', 'Configuración INV3D', '.json', 'application/json')}>Exportar…</button>
          <button className="btn" onClick={async () => { const f = await pickFile('.json'); if (!f) return; try { importConfig(await f.text()); s.notify('Configuración importada'); } catch (e) { s.notify((e as Error).message, 'error'); } }}>Importar…</button>
        </div>
        <p className="phelp">Las plantillas propias se añadirán aquí.</p>
      </>)}
      {tab === 'drw' && (<>
        <Row label="Norma de dibujo"><select value={st.drawingStd} onChange={(e) => setS({ drawingStd: e.target.value as typeof st.drawingStd })}><option>ISO</option><option>DIN</option><option>ANSI</option></select></Row>
        <Row label="Hoja por defecto"><select value={st.sheetDefault} onChange={(e) => setS({ sheetDefault: e.target.value as typeof st.sheetDefault })}>{Object.keys(SHEETS).map((k) => <option key={k}>{k}</option>)}</select></Row>
        <p className="phelp">Se aplica a los planos nuevos. Cada plano se puede ajustar en Anotar › Estilos.</p>
      </>)}
      <div className="modal-btns"><span className="grow" /><button className="btn primary" onClick={onClose}>Cerrar</button></div>
    </Modal>
  );
}

function DrwStyleDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const d = s.drw, st = drawStyle(d);
  const up = (p: Partial<DrawStyle>) => s.commitDrw((dd) => { dd.style = { ...(dd.style ?? {}), ...p }; });
  const num = (k: keyof DrawStyle, label: string, step = 0.1) => <Row label={label}><input type="number" step={step} value={st[k] as number} onChange={(e) => up({ [k]: Number(e.target.value) })} /><span className="ro" style={{ marginLeft: 6 }}>mm</span></Row>;
  return (
    <Modal title="Gestor de estilos de dibujo" onClose={onClose} wide>
      <Row label="Norma"><select value={d.std ?? 'ISO'} onChange={(e) => s.commitDrw((dd) => { dd.std = e.target.value as DrawingDoc['std']; dd.style = {}; })}><option>ISO</option><option>DIN</option><option>ANSI</option></select>
        <button className="btn" style={{ marginLeft: 8 }} onClick={() => s.commitDrw((dd) => { dd.style = {}; })}>Restablecer</button></Row>
      <div className="two-col">
        <div>
          <div className="psec-title">Cotas</div>
          {num('dimTextH', 'Altura de texto')}
          <Row label="Terminación"><select value={st.arrow} onChange={(e) => up({ arrow: e.target.value as DrawStyle['arrow'] })}><option value="closed">Flecha llena</option><option value="open">Flecha abierta</option><option value="tick">Trazo oblicuo</option><option value="dot">Punto</option></select></Row>
          {num('arrowL', 'Largo de flecha')}{num('arrowW', 'Semiancho de flecha', 0.05)}
          {num('extGap', 'Separación de la línea auxiliar')}{num('extOver', 'Prolongación de la línea auxiliar')}
          <Row label="Unidades"><select value={st.units} onChange={(e) => up({ units: e.target.value as 'mm' | 'in' })}><option value="mm">mm</option><option value="in">pulgadas</option></select></Row>
          <Row label="Decimales"><input type="number" min={0} max={6} value={st.precision} onChange={(e) => up({ precision: Number(e.target.value) })} /></Row>
          <Row label="Separador"><select value={st.decSep} onChange={(e) => up({ decSep: e.target.value as ',' | '.' })}><option value=",">coma (12,5)</option><option value=".">punto (12.5)</option></select></Row>
          <label className="check"><input type="checkbox" checked={st.trailingZeros} onChange={(e) => up({ trailingZeros: e.target.checked })} />Ceros finales (12,50)</label>
          <label className="check"><input type="checkbox" checked={!!st.altInch} disabled={st.units !== 'mm'} onChange={(e) => up({ altInch: e.target.checked })} />Pulgadas entre corchetes con fracciones (25,4 [1"])</label>
          {st.altInch && <Row label="Fracción mínima"><select value={st.fracDen ?? 64} onChange={(e) => up({ fracDen: +e.target.value })}>{[2, 4, 8, 16, 32, 64, 128].map((n) => <option key={n} value={n}>1/{n}"</option>)}</select></Row>}
          <label className="check"><input type="checkbox" checked={st.tolStack !== false} onChange={(e) => up({ tolStack: e.target.checked })} />Tolerancias «+a/-b» apiladas a la derecha de la cota</label>
        </div>
        <div>
          <div className="psec-title">Líneas y vistas</div>
          {num('thick', 'Línea gruesa (PDF)', 0.05)}{num('thin', 'Línea fina (PDF)', 0.05)}
          {num('hatchStep', 'Paso del rayado')}
          <Row label="Proyección"><select value={st.projection} onChange={(e) => up({ projection: e.target.value as 'first' | 'third' })}><option value="first">Primer diedro (europea)</option><option value="third">Tercer diedro (americana)</option></select></Row>
          <p className="phelp">La proyección decide qué vista se crea al proyectar a cada lado y el símbolo del cajetín. Las vistas ya colocadas no cambian.</p>
        </div>
      </div>
      <DrwStyleLib />
      <div className="modal-btns"><span className="grow" /><button className="btn primary" onClick={onClose}>Cerrar</button></div>
    </Modal>
  );
}

/** Estilos de dibujo personalizados: guardar con nombre, cargar y fijar el de los planos nuevos */
const DRWSTYLE_KEY = 'inv3d.drwstyles', DRWSTYLE_DEF = 'inv3d.drwstyle.default';
type NamedStyle = { name: string; std: NonNullable<DrawingDoc['std']>; style: Partial<DrawStyle> };
const loadStyles = (): NamedStyle[] => { try { return JSON.parse(localStorage.getItem(DRWSTYLE_KEY) ?? '[]'); } catch { return []; } };
function DrwStyleLib() {
  const s = useStore();
  const [lib, setLib] = useState(loadStyles);
  const [name, setName] = useState('Mi estilo');
  const save = (l: NamedStyle[]) => { setLib(l); try { localStorage.setItem(DRWSTYLE_KEY, JSON.stringify(l)); } catch { /* */ } };
  const cur = (): NamedStyle => ({ name, std: s.drw.std ?? 'ISO', style: structuredClone(s.drw.style ?? {}) });
  return (
    <div className="psec">
      <div className="psec-title">Estilos personalizados</div>
      <div className="modal-btns" style={{ justifyContent: 'flex-start', margin: 0 }}>
        <select value="" onChange={(e) => { const x = lib[+e.target.value]; if (x) { s.commitDrw((dd) => { dd.std = x.std; dd.style = structuredClone(x.style); }); setName(x.name); s.notify(`Estilo «${x.name}» aplicado`); } }}>
          <option value="">Cargar estilo…</option>{lib.map((x, i) => <option key={i} value={i}>{x.name} ({x.std})</option>)}
        </select>
        <input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.stopPropagation()} style={{ width: 150 }} />
        <button className="btn" onClick={() => { save([...lib.filter((x) => x.name !== name), cur()]); s.notify(`Estilo «${name}» guardado`); }}>Guardar</button>
        {lib.some((x) => x.name === name) && <button className="btn" onClick={() => save(lib.filter((x) => x.name !== name))}>Borrar</button>}
        <button className="btn" title="Los planos nuevos empezarán con este estilo" onClick={() => { try { localStorage.setItem(DRWSTYLE_DEF, JSON.stringify(cur())); s.notify(`Los planos nuevos usarán «${name}»`); } catch { /* */ } }}>Por defecto</button>
      </div>
    </div>
  );
}

function RetrieveDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const v = s.drw.views.find((x) => x.id === s.selItem) ?? s.drw.views.find((x) => !x.parent);
  const list = useMemo(() => (v ? viewModelDims(s, s.drw, v) : []), [v?.id]);
  const have = (m: ModelDim) => s.drw.dims.some((d) => d.view === v?.id && d.ref && d.ref.sk === m.ref.sk && d.ref.con === m.ref.con && d.ref.feat === m.ref.feat && d.ref.ent === m.ref.ent);
  const [sel, setSel] = useState<Set<number>>(() => new Set(list.map((m, i) => (have(m) ? -1 : i)).filter((i) => i >= 0)));
  const create = () => {
    if (!v) return;
    const g = viewGeom(s, v); if (!g) return;
    let kh = 0, kv = 0, ka = 0;
    s.commitDrw((d) => {
      list.forEach((m, i) => {
        if (!sel.has(i)) return;
        let offset = 0;
        const A: [number, number] = [m.a[0] + v.x, m.a[1] + v.y], B: [number, number] = [m.b[0] + v.x, m.b[1] + v.y];
        if (m.kind === 'h') offset = g.rect[3] + 8 + 7 * kh++ - Math.max(A[1], B[1]);
        else if (m.kind === 'v') offset = g.rect[2] + 8 + 7 * kv++ - Math.max(A[0], B[0]);
        else if (m.kind === 'a') offset = 8 + 7 * ka++;
        d.dims.push({ id: uid('dm'), view: v.id, kind: m.kind, a: m.a, b: m.b, r: m.r, offset, ref: m.ref });
      });
    });
    s.notify(`${sel.size} cotas recuperadas`); onClose();
  };
  return (
    <Modal title={`Recuperar cotas del modelo${v ? ` — ${v.name}` : ''}`} onClose={onClose} wide>
      {!v ? <p className="phelp">Selecciona una vista.</p> : !list.length ? <p className="phelp">No hay cotas del modelo visibles en verdadera magnitud en esta vista. Las cotas de boceto aparecen en vistas paralelas al boceto; las de extrusión, en vistas laterales.</p> : (<>
        <div className="modal-btns"><button className="btn" onClick={() => setSel(new Set(list.map((_, i) => i)))}>Todas</button><button className="btn" onClick={() => setSel(new Set())}>Ninguna</button></div>
        <div className="folder-list">
          {list.map((m, i) => (
            <label key={i} className="folder-row"><input type="checkbox" checked={sel.has(i)} onChange={(e) => { const n = new Set(sel); if (e.target.checked) n.add(i); else n.delete(i); setSel(n); }} />
              <span className="fr-path">{m.label}</span><span className="ro">{{ h: 'horizontal', v: 'vertical', a: 'alineada', d: 'diámetro', r: 'radio' }[m.kind as 'h'] ?? m.kind}{have(m) ? ' · ya está' : ''}</span></label>
          ))}
        </div>
        <p className="phelp">Las cotas recuperadas siguen al modelo: si cambias la pieza, se mueven y cambian de valor.</p>
      </>)}
      <div className="modal-btns"><span className="grow" /><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" disabled={!sel.size} onClick={create}>Crear</button></div>
    </Modal>
  );
}

function FolderDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const [files, setFiles] = useState<FolderEntry[] | null>(null);
  const [q, setQ] = useState('');
  useEffect(() => { if (s.folder.state === 'granted') listFolder().then(setFiles).catch(() => setFiles([])); }, [s.folder.state, s.folder.name]);
  const [fav, setFav] = useState('');
  const P = s.project?.fdp;
  const libOf = (path: string) => P?.libraries.find((l) => path === l.path || path.startsWith(l.path.replace(/\/+$/, '') + '/'))?.name;
  const shown = (files ?? []).filter((f) => (!q || f.path.toLowerCase().includes(q.toLowerCase())) && (!fav || f.path.startsWith(fav.replace(/^\.\/?/, '').replace(/\/+$/, '') + '/')) && !f.path.includes('OldVersions/'));
  return (
    <Modal title={`Carpeta de trabajo${s.folder.name ? ` — ${s.folder.name}` : ''}`} onClose={onClose} wide>
      {P && s.folder.state === 'granted' && (P.favorites.length > 0 || P.libraries.length > 0) && (
        <div className="fav-row">
          <span className="muted">Proyecto {P.name}:</span>
          <button className={`btn sm ${!fav ? 'primary' : ''}`} onClick={() => setFav('')}>Todo</button>
          {P.favorites.map((f) => <button key={'f' + f.path} className={`btn sm ${fav === f.path ? 'primary' : ''}`} title={f.path} onClick={() => setFav(f.path)}>★ {f.name}</button>)}
          {P.libraries.map((f) => <button key={'l' + f.path} className={`btn sm ${fav === f.path ? 'primary' : ''}`} title={`${f.path} (solo lectura)`} onClick={() => setFav(f.path)}>🔒 {f.name}</button>)}
          {P.workgroups.map((f) => <button key={'w' + f.path} className={`btn sm ${fav === f.path ? 'primary' : ''}`} title={f.path} onClick={() => setFav(f.path)}>{f.name}</button>)}
        </div>)}
      {!folderApi.supported() ? <p className="phelp">Abre INV3D directamente en Chrome o Edge para usar una carpeta local.</p>
        : s.folder.state === 'none' ? (<><p className="phelp">Elige la carpeta donde guardas tus proyectos. INV3D la recordará cada vez que entres.</p><div className="modal-btns"><button className="btn primary" onClick={folderApi.choose}>Elegir carpeta…</button></div></>)
        : s.folder.state === 'prompt' ? (<><p className="phelp">El navegador pide confirmar el acceso a <b>{s.folder.name}</b> en cada sesión.</p><div className="modal-btns"><button className="btn primary" onClick={folderApi.reconnect}>Reconectar {s.folder.name}</button><button className="btn" onClick={folderApi.choose}>Otra carpeta…</button></div></>)
        : (<>
          <div className="vr-row"><input placeholder="Buscar…" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.stopPropagation()} /><button className="btn" onClick={() => listFolder().then(setFiles)}>Actualizar</button><button className="btn" onClick={folderApi.choose}>Cambiar…</button></div>
          <div className="folder-list">
            {files === null ? <p className="phelp">Leyendo…</p> : !shown.length ? <p className="phelp">No hay ficheros CAD.</p> : shown.map((f) => (
              <button key={f.path} className="folder-row" onDoubleClick={() => { openFromFolder(f.path); onClose(); }} onClick={(e) => { if (e.detail === 1) (e.currentTarget as HTMLElement).focus(); }} onKeyDown={(e) => { if (e.key === 'Enter') { openFromFolder(f.path); onClose(); } }}>
                <Icon name={/\.i3a$|\.iam$/i.test(f.name) ? 'assembly' : /\.i3d$|\.idw$|\.dxf$|\.dwg$/i.test(f.name) ? 'drawing' : /\.ipj$|\.fdp$/i.test(f.name) ? 'project' : 'part'} size={16} />
                <span className="fr-path">{f.path}{libOf(f.path) ? ' 🔒' : ''}</span><span className="ro">{(f.size / 1024).toFixed(0)} kB · {new Date(f.modified).toLocaleDateString('es-ES')}</span>
              </button>
            ))}
          </div>
          <p className="phelp">Doble clic para abrir. Ctrl+S guarda en esta carpeta.</p>
        </>)}
      <div className="modal-btns"><span className="grow" /><button className="btn" onClick={onClose}>Cerrar</button></div>
    </Modal>
  );
}

function MotionDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const [type, setType] = useState<'gear' | 'rack'>('gear');
  const rots = s.asm.joints.filter((j) => j.type === 'rot' || j.type === 'cyl');
  const seconds = s.asm.joints.filter((j) => (type === 'gear' ? j.type === 'rot' || j.type === 'cyl' : j.type === 'slider' || j.type === 'cyl'));
  const [j1, setJ1] = useState(rots[0]?.id ?? '');
  const [j2, setJ2] = useState('');
  const [ratio, setRatio] = useState('1');
  const [rev, setRev] = useState(false);
  const second = seconds.find((x) => x.id === j2 && x.id !== j1) ?? seconds.find((x) => x.id !== j1);
  const ok = () => {
    const J1 = s.asm.joints.find((x) => x.id === j1), J2 = second;
    if (!J1 || !J2) return;
    const ev = (x: string) => { try { return makeEval([])(x); } catch { return NaN; } };
    const k = (ev(ratio) || 1) * (rev ? -1 : 1);
    const xf = (id: string) => s.asm.occurrences.find((o) => o.id === id)!.xf;
    const base = motionBase(type, k, J1, J2, xf);
    s.commitAsm((a) => { (a.motions ??= []).push({ id: uid('mo'), name: `${MOTION_NAMES[type]}${(a.motions?.length ?? 0) + 1}`, type, j1: J1.id, j2: J2.id, ratio, reverse: rev || undefined, base }); });
    onClose();
  };
  return (
    <Modal title="Restricción de movimiento" onClose={onClose}>
      <Seg value={type} onChange={setType} options={[['gear', 'Rotación-rotación'], ['rack', 'Rotación-traslación']]} />
      {!rots.length ? <p className="phelp">Crea antes uniones de rotación (Ensamblar › Unión).</p> : (<>
        <Row label={type === 'gear' ? 'Unión 1 (motriz)' : 'Unión de giro'}><select value={j1} onChange={(e) => setJ1(e.target.value)}>{rots.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Row>
        <Row label={type === 'gear' ? 'Unión 2' : 'Unión corredera'}><select value={second?.id ?? ''} onChange={(e) => setJ2(e.target.value)}>{seconds.filter((x) => x.id !== j1).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></Row>
        <Row label={type === 'gear' ? 'Relación (z1/z2)' : 'Avance por vuelta'}><input value={ratio} onChange={(e) => setRatio(e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder={type === 'gear' ? '20/40' : 'π·m·z, p. ej. 3.1416*2*20 mm'} /></Row>
        <label className="check"><input type="checkbox" checked={rev} onChange={(e) => setRev(e.target.checked)} />{type === 'gear' ? 'Sentido inverso (engranaje exterior)' : 'Sentido inverso'}</label>
        <p className="phelp">{type === 'gear' ? 'Giro 2 = relación × giro 1. Para dos ruedas dentadas exteriores usa z1/z2 y sentido inverso.' : 'Desplazamiento = avance × vueltas del piñón (π·m·z para una cremallera).'} Se mantiene la posición actual como origen. Prueba el mecanismo con Conducir.</p>
      </>)}
      <div className="modal-btns"><span className="grow" /><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" disabled={!rots.length || !second} onClick={ok}>Aceptar</button></div>
    </Modal>
  );
}

function Sketch3dDialog({ id, onClose }: { id?: string; onClose: () => void }) {
  const s = useStore();
  const orig = id ? (s.doc.features.find((f) => f.id === id) as Sketch3dF | undefined) : undefined;
  const [ents, setEnts] = useState<S3Entity[]>(() => (orig ? JSON.parse(JSON.stringify(orig.entities)) : [{ id: uid('e'), type: 'line3', a: ['0', '0', '0'], b: ['0', '0', '100'] }]));
  const [name, setName] = useState(orig?.name ?? `Boceto3D${s.doc.features.filter((f) => f.type === 'sketch3d').length + 1}`);
  const last = (): E3 => { const e = ents[ents.length - 1]; if (!e) return ['0', '0', '0']; return e.type === 'line3' ? [...e.b] as E3 : e.type === 'spline3' ? [...e.pts[e.pts.length - 1]] as E3 : [...e.origin] as E3; };
  const upE = (i: number, p: Partial<S3Entity>) => setEnts(ents.map((e, j) => (j === i ? ({ ...e, ...p } as S3Entity) : e)));
  const pt = (val: E3, on: (v: E3) => void) => (
    <span className="xyz">{(['X', 'Y', 'Z'] as const).map((k, i) => <input key={k} title={k} value={val[i]} onChange={(e) => { const n = [...val] as E3; n[i] = e.target.value; on(n); }} onKeyDown={(e) => e.stopPropagation()} />)}</span>
  );
  const save = () => {
    s.commit((d) => {
      const f = id ? (d.features.find((x) => x.id === id) as Sketch3dF) : null;
      if (f) { f.entities = ents; f.name = name; }
      else d.features.push({ id: uid('f'), name, type: 'sketch3d', entities: ents });
    });
    onClose();
  };
  return (
    <Modal title={id ? `Editar ${name}` : 'Boceto 3D'} onClose={onClose} wide>
      <Row label="Nombre"><input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.stopPropagation()} /></Row>
      <p className="phelp">Coordenadas en mm respecto al origen de la pieza; admiten expresiones y parámetros (p. ej. <code>L/2</code>). Las entidades se encadenan en orden.</p>
      <div className="s3-list">
        {ents.map((e, i) => (
          <div key={e.id} className="s3-row">
            <b>{i + 1}. {e.type === 'line3' ? 'Línea' : e.type === 'spline3' ? 'Spline' : 'Hélice'}</b>
            {e.type === 'line3' && <>{pt(e.a, (v) => upE(i, { a: v }))}<span>→</span>{pt(e.b, (v) => upE(i, { b: v }))}</>}
            {e.type === 'spline3' && (<div className="s3-pts">
              {e.pts.map((q, k) => <div key={k}>{pt(q, (v) => upE(i, { pts: e.pts.map((x, j) => (j === k ? v : x)) }))}{e.pts.length > 2 && <button className="link" onClick={() => upE(i, { pts: e.pts.filter((_, j) => j !== k) })}>quitar</button>}</div>)}
              <button className="link" onClick={() => upE(i, { pts: [...e.pts, [...e.pts[e.pts.length - 1]] as E3] })}>+ punto</button>
            </div>)}
            {e.type === 'helix3' && (<>
              <span>Centro</span>{pt(e.origin, (v) => upE(i, { origin: v }))}
              <select value={e.axis} onChange={(ev) => upE(i, { axis: ev.target.value as 'X' })}><option>X</option><option>Y</option><option>Z</option></select>
              {(['radius', 'pitch', 'height'] as const).map((k) => <label key={k} className="s3-f">{{ radius: 'R', pitch: 'Paso', height: 'Altura' }[k]}<input value={e[k]} onChange={(ev) => upE(i, { [k]: ev.target.value })} onKeyDown={(ev) => ev.stopPropagation()} /></label>)}
              <label className="check"><input type="checkbox" checked={!!e.left} onChange={(ev) => upE(i, { left: ev.target.checked })} />Izquierdas</label>
            </>)}
            <button className="btn icon" title="Eliminar" onClick={() => setEnts(ents.filter((_, j) => j !== i))}><Icon name="trash" size={14} /></button>
          </div>
        ))}
      </div>
      <div className="modal-btns">
        <button className="btn" onClick={() => { const a = last(); setEnts([...ents, { id: uid('e'), type: 'line3', a, b: [a[0], a[1], `${a[2]} + 50`] }]); }}>+ Línea</button>
        <button className="btn" onClick={() => { const a = last(); setEnts([...ents, { id: uid('e'), type: 'spline3', pts: [a, [`${a[0]} + 30`, a[1], `${a[2]} + 30`], [`${a[0]} + 60`, a[1], a[2]]] }]); }}>+ Spline</button>
        <button className="btn" onClick={() => setEnts([...ents, { id: uid('e'), type: 'helix3', origin: ['0', '0', '0'], axis: 'Z', radius: '20', pitch: '10', height: '60' }])}>+ Hélice</button>
        <span className="grow" /><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" disabled={!ents.length} onClick={save}>Aceptar</button>
      </div>
    </Modal>
  );
}

function IPartDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const [t, setT] = useState<IPartTable>(() => (s.doc.ipart ? JSON.parse(JSON.stringify(s.doc.ipart)) : { cols: [], rows: [{ name: s.doc.iProperties.partNumber || s.fileName.replace(/\.[^.]+$/, ''), values: [] }], active: 0 }));
  const cands = ipartCandidates(s.doc).filter((c) => !t.cols.includes(c));
  const [addCol, setAddCol] = useState(cands[0] ?? '');
  const commit = (apply?: number) => s.commit((d) => { const tt = JSON.parse(JSON.stringify(t)) as IPartTable; d.ipart = tt; if (apply !== undefined) applyIPartRow(d, tt, apply); });
  const setCell = (r: number, c: number, v: string) => setT({ ...t, rows: t.rows.map((row, i) => (i === r ? { ...row, values: Object.assign([...row.values], { [c]: v }) } : row)) });
  const member = (r: number) => {
    const d = JSON.parse(JSON.stringify(s.doc)) as PartDoc; const tt = JSON.parse(JSON.stringify(t)) as IPartTable;
    applyIPartRow(d, tt, r); delete d.ipart;
    saveText(JSON.stringify(d, null, 1), `${t.rows[r].name}.i3p`, 'Pieza INV3D', '.i3p', 'application/json');
  };
  return (
    <Modal title="Tabla eFamily (familia de piezas)" onClose={onClose} wide>
      <p className="phelp">Cada fila es un miembro de la familia. Las columnas son parámetros de usuario o cotas de boceto. «Activar» aplica la fila a la pieza; «Generar» guarda el miembro como pieza independiente.</p>
      <div className="vr-row">
        <select value={addCol} onChange={(e) => setAddCol(e.target.value)}>{cands.map((c) => <option key={c}>{c}</option>)}</select>
        <button className="btn" disabled={!addCol} onClick={() => { setT({ ...t, cols: [...t.cols, addCol], rows: t.rows.map((r) => ({ ...r, values: [...r.values, currentValue(s.doc, addCol)] })) }); setAddCol(cands.filter((c) => c !== addCol)[0] ?? ''); }}>Añadir columna</button>
        <button className="btn" onClick={() => setT({ ...t, rows: [...t.rows, { name: `${t.rows[t.rows.length - 1]?.name ?? 'Miembro'}-${t.rows.length + 1}`, values: [...(t.rows[t.rows.length - 1]?.values ?? t.cols.map((c) => currentValue(s.doc, c)))] }] })}>Añadir fila</button>
      </div>
      <div className="ipart-wrap">
        <table className="ipart">
          <thead><tr><th></th><th>Nº de pieza</th>{t.cols.map((c, i) => <th key={c}>{c}<button className="link" title="Quitar columna" onClick={() => setT({ cols: t.cols.filter((_, j) => j !== i), rows: t.rows.map((r) => ({ ...r, values: r.values.filter((_, j) => j !== i) })), active: t.active })}>×</button></th>)}<th></th></tr></thead>
          <tbody>
            {t.rows.map((r, ri) => (
              <tr key={ri} className={ri === t.active ? 'on' : ''}>
                <td>{ri === t.active ? '✓' : ''}</td>
                <td><input value={r.name} onChange={(e) => setT({ ...t, rows: t.rows.map((x, i) => (i === ri ? { ...x, name: e.target.value } : x)) })} onKeyDown={(e) => e.stopPropagation()} /></td>
                {t.cols.map((_, ci) => <td key={ci}><input value={r.values[ci] ?? ''} onChange={(e) => setCell(ri, ci, e.target.value)} onKeyDown={(e) => e.stopPropagation()} /></td>)}
                <td className="nowrap"><button className="btn" onClick={() => { setT({ ...t, active: ri }); commit(ri); }}>Activar</button><button className="btn" onClick={() => member(ri)}>Generar</button>{t.rows.length > 1 && <button className="btn icon" onClick={() => setT({ ...t, rows: t.rows.filter((_, i) => i !== ri), active: Math.min(t.active, t.rows.length - 2) })}><Icon name="trash" size={14} /></button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="modal-btns">
        {s.doc.ipart && <button className="btn" onClick={() => { s.commit((d) => { delete d.ipart; }); onClose(); }}>Quitar tabla</button>}
        <span className="grow" /><button className="btn" onClick={onClose}>Cancelar</button><button className="btn primary" onClick={() => { commit(t.active); onClose(); }}>Aceptar</button>
      </div>
    </Modal>
  );
}

function IFeatureDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const lib = s.libs.ifeatures ?? [];
  const [tab, setTab] = useState<'insert' | 'extract'>(lib.length ? 'insert' : 'extract');
  const sks = s.doc.features.filter((f) => f.type === 'sketch');
  const [sk, setSk] = useState(sks[sks.length - 1]?.id ?? '');
  const [name, setName] = useState('eOperacion1');
  const [sel, setSel] = useState(0);
  const def = lib[sel];
  const params = useMemo(() => (def ? ifParams(def) : []), [def]);
  const [vals, setVals] = useState<Record<string, string>>({});
  const [plane, setPlane] = useState<PlaneRef>({ kind: 'std', name: 'XY', offset: '0' });
  const saveLib = (l: IFeatureDef[]) => useStore.setState({ libs: { ...s.libs, ifeatures: l } });
  return (
    <Modal title="eOperaciones" onClose={onClose} wide>
      <div style={{ marginBottom: 10 }}><Seg value={tab} onChange={setTab} options={[['insert', 'Insertar'], ['extract', 'Extraer']]} /></div>
      {tab === 'extract' && (<>
        <Row label="Boceto"><select value={sk} onChange={(e) => setSk(e.target.value)}>{sks.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</select></Row>
        <Row label="Nombre"><input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.stopPropagation()} /></Row>
        <p className="phelp">Se guardan el boceto y las operaciones que lo usan (extrusión, agujero, revolución…) con sus cotas como parámetros. Queda en tu biblioteca (Opciones › Bibliotecas) y se puede exportar como fichero .i3f.</p>
        <div className="modal-btns"><span className="grow" />
          <button className="btn" disabled={!sk} onClick={() => { try { const d = extractIFeature(s.doc, sk, name); saveText(JSON.stringify(d, null, 1), `${name}.i3f`, 'eOperaciones INV3D', '.i3f', 'application/json'); } catch (e) { s.notify((e as Error).message, 'error'); } }}>Exportar .i3f…</button>
          <button className="btn primary" disabled={!sk} onClick={() => { try { const d = extractIFeature(s.doc, sk, name); saveLib([...lib.filter((x) => x.name !== name), d]); s.notify(`eOperación «${name}» guardada en la biblioteca (${d.features.length} operaciones)`); setTab('insert'); setSel(lib.filter((x) => x.name !== name).length); } catch (e) { s.notify((e as Error).message, 'error'); } }}>Guardar en la biblioteca</button>
        </div>
      </>)}
      {tab === 'insert' && (<>
        <div className="vr-row">
          <select value={sel} onChange={(e) => { setSel(Number(e.target.value)); setVals({}); }}>{lib.map((d, i) => <option key={i} value={i}>{d.name} ({d.features.length})</option>)}</select>
          <button className="btn" onClick={async () => { const f = await pickFile('.i3f,.json'); if (!f) return; try { const d = JSON.parse(await f.text()) as IFeatureDef; if (!Array.isArray(d.features)) throw new Error('No es una iFeature'); saveLib([...lib, d]); setSel(lib.length); } catch (e) { s.notify((e as Error).message, 'error'); } }}>Abrir .i3f…</button>
          {def && <button className="btn icon" title="Quitar de la biblioteca" onClick={() => { saveLib(lib.filter((_, i) => i !== sel)); setSel(0); }}><Icon name="trash" size={14} /></button>}
        </div>
        {!def ? <p className="phelp">La biblioteca está vacía: extrae antes una eOperación.</p> : (<>
          <Row label="Plano de colocación"><PlanePick value={plane} onChange={setPlane} /></Row>
          {params.map((p) => <Row key={p.key} label={p.label}><input value={vals[p.key] ?? p.expr} onChange={(e) => setVals({ ...vals, [p.key]: e.target.value })} onKeyDown={(e) => e.stopPropagation()} /></Row>)}
        </>)}
        <div className="modal-btns"><span className="grow" /><button className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn primary" disabled={!def} onClick={() => { s.commit((d) => insertIFeature(d, def, plane, vals)); onClose(); }}>Insertar</button></div>
      </>)}
    </Modal>
  );
}

const HVAC_DUCT_MATS = ['Acero galvanizado DX51D+Z275', 'Acero inoxidable 1.4301 (conducto)', 'Aluminio EN AW-3003'];
const HVAC_INS_MATS = ['Lana mineral 40 kg/m³', 'Lana mineral 70 kg/m³ (panel)', 'Espuma elastomérica'];
/** Campo de medida de conducto: mm (EN) o pulgadas (SMACNA), con lista de medidas normalizadas. */
function DimIn({ label, mm, std, list, onChange }: { label: string; mm: number; std: 'EN' | 'SMACNA'; list: number[]; onChange: (mm: number) => void }) {
  const k = std === 'SMACNA' ? INCH : 1;
  const lid = `dl-${label.replace(/\W/g, '')}-${std}`;
  return (
    <Row label={label}>
      <span className="unit-in"><input type="number" list={lid} value={+(mm / k).toFixed(std === 'SMACNA' ? 2 : 0)} min={1} step={std === 'SMACNA' ? 1 : 10} onChange={(e) => onChange(Number(e.target.value) * k)} onKeyDown={(e) => e.stopPropagation()} />
      <span className="ro">{std === 'SMACNA' ? 'in' : 'mm'}</span></span>
      <datalist id={lid}>{list.map((v) => <option key={v} value={v} />)}</datalist>
    </Row>
  );
}

function HvacDialog({ hk, shape0, init, edit, onClose }: { hk: string; shape0?: DuctShape; init?: { W: number; H: number; D: number; spiral?: boolean }; edit?: { pid: string; spec: HvacSpec; occ?: string }; onClose: () => void }) {
  const s = useStore();
  // edición de una pieza ya generada (doble clic en el ensamblaje): se parte de su especificación
  const E = edit?.spec;
  const [kind, setKind] = useState<HvacKind>(E?.kind ?? (hk as HvacKind));
  const [std, setStd] = useState<'EN' | 'SMACNA'>(E?.std ?? (s.settings.drawingStd === 'ANSI' ? 'SMACNA' : 'EN'));
  const [shape, setShape] = useState<DuctShape>(E?.shape ?? shape0 ?? (['flex'].includes(hk) ? 'round' : 'rect'));
  // con una boca de referencia (Crear componente) la pieza toma su sección
  const [spiral, setSpiral] = useState(E ? E.seam === 'spiral' : init?.spiral ?? true), [seamGeo, setSeamGeo] = useState(E?.seamGeo ?? false);
  const [W, setW] = useState(E?.W ?? (init?.W || 600)), [H, setH] = useState(E?.H ?? (init?.H || 400)), [D, setD] = useState(E?.D ?? (init?.D || 400));
  const [shape2, setShape2] = useState<DuctShape>(E?.shape2 ?? 'round');
  const [W2, setW2] = useState(E?.W2 ?? 400), [H2, setH2] = useState(E?.H2 ?? 300), [D2, setD2] = useState(E?.D2 ?? 250);
  const [ex, setEx] = useState(E?.ex ?? 0), [ey, setEy] = useState(E?.ey ?? 0);
  const [L, setL] = useState(E?.L ?? 1200);
  const [tOv, setTOv] = useState(E?.t ?? 0);
  const [angle, setAngle] = useState(E?.angle ?? 90);
  const [elType, setElType] = useState<'radius' | 'square' | 'smooth' | 'segmented'>(E?.elbowType ?? 'radius');
  const [rw, setRw] = useState(E?.rw ?? 1), [vanes, setVanes] = useState(E?.vanes ?? true), [gores, setGores] = useState(E?.gores ?? 5);
  const [branch, setBranch] = useState<'tee' | 'shoe' | 'collar' | 'y'>(E?.branch ?? 'tee'), [bAng, setBAng] = useState(E?.branchAngle ?? 90);
  const [ends, setEnds] = useState<'none' | 'tdc' | 'angle' | 'socket'>(E?.ends ?? 'none');
  const [blAng, setBlAng] = useState(E?.bladeAngle ?? 30), [plate, setPlate] = useState(E?.plate ?? 595), [neck, setNeck] = useState(E?.neck ?? 250), [split, setSplit] = useState(E?.splitter ?? 100), [spig, setSpig] = useState<'top' | 'side'>(E?.spigot ?? 'top');
  const [ins, setIns] = useState(E?.ins ?? 25), [withIns, setWithIns] = useState(false), [insMat, setInsMat] = useState(HVAC_INS_MATS[0]);
  const [rod, setRod] = useState(E?.rod ?? '');
  const [mat, setMat] = useState(E && HVAC_DUCT_MATS.includes(E.material) ? E.material : HVAC_DUCT_MATS[0]);
  const sm = std === 'SMACNA';
  const RL = sm ? SM_RECT : EN_RECT, RD = sm ? SM_ROUND : EN_ROUND;
  const roundOnly = kind === 'flex' || (kind === 'branch' && branch === 'y');
  const rectOnly = ['grille', 'plenum', 'ahu', 'fancoil'].includes(kind) || (kind === 'branch' && branch === 'shoe');
  const ovalOk = OVAL_KINDS.includes(kind);
  const sh: DuctShape = roundOnly ? 'round' : rectOnly ? 'rect' : shape === 'oval' && !ovalOk ? 'rect' : shape;
  const elT = sh !== 'round' ? (elType === 'square' ? 'square' : 'radius') : elType === 'segmented' ? 'segmented' : 'smooth';
  const material = kind === 'insulation' ? insMat : kind === 'ahu' ? 'Panel sándwich UTA 50 mm (equivalente)' : kind === 'flex' ? 'Lona flexible / aluminio' : mat;
  const defL: Partial<Record<HvacKind, number>> = { coupling: 0, transition: 400, branch: Math.max(sh === 'rect' ? W : D, 400) + 200, plenum: 300, damper: 0, firedamper: 0, silencer: 1500, flex: 1500, ahu: 4000, fancoil: 600, support: 500 };
  const Lv = E || kind === 'duct' || kind === 'insulation' || !(kind in defL) ? L : (L === 1200 ? defL[kind]! : L);
  const spec: HvacSpec = {
    kind, std, shape: sh, seam: kind === 'duct' && sh !== 'rect' && spiral ? 'spiral' : undefined, seamGeo, W, H, D, shape2: kind === 'transition' ? shape2 : kind === 'branch' ? (shape2 === 'oval' ? 'rect' : shape2) : undefined, W2, H2, D2, ex, ey, L: Lv, t: tOv || undefined,
    angle, elbowType: elT, rw, vanes, gores, branch, branchAngle: branch === 'y' ? (bAng === 90 ? 30 : bAng) : bAng, ends,
    bladeAngle: blAng, plate, neck, splitter: split, spigot: spig, ins, rod: rod || undefined, material,
  };
  if (kind === 'ahu') Object.assign(spec, { W: W < 900 ? 1400 : W, H: H < 900 ? 1600 : H });
  const tInfo = sheetThickness(std, sh, sh === 'rect' ? Math.max(W, H) : sh === 'oval' ? W : D);
  let err = '', info = '';
  try {
    const dd = makeHvacPart(spec);
    info = dd.iProperties.description;
  } catch (e) { err = (e as Error).message; }
  const put = (doc: PartDoc, place: boolean) => {
    const fn = doc.iProperties.partNumber.replace(/[\\/:*?"<>|]+/g, '_') + '.i3p';
    if (place && s.kind === 'assembly') {
      const ex2 = s.docs.find((d) => d.fileName === fn);
      return ex2?.id ?? s.addDocument('part', doc, fn, false);
    }
    s.addDocument('part', doc, fn); return '';
  };
  const create = (place: boolean) => {
    try {
      const pid = put(makeHvacPart(spec), place);
      const pins = withIns && kind === 'duct' ? put(makeHvacPart({ ...spec, kind: 'insulation', material: insMat, ins }), place) : '';
      onClose();
      if (place && s.kind === 'assembly') asmActions.startPlace(pid, pins ? [pins] : []);
      else s.notify(`${info} creado`);
    } catch (e) { s.notify((e as Error).message, 'error'); }
  };
  const SHAPES: [DuctShape, string][] = ovalOk ? [['rect', 'Rectangular'], ['round', 'Circular'], ['oval', 'Oval plano']] : [['rect', 'Rectangular'], ['round', 'Circular']];
  const spk = HVAC_TO_SPIRO[kind];
  const ShapeSel = <Row label="Sección"><Seg value={sh as string} onChange={(v) => (v === 'spiro' ? s.open({ kind: 'spiro', sk: spk! }) : setShape(v as DuctShape))} options={spk ? [...SHAPES, ['spiro', 'Espirotubo']] : SHAPES} /></Row>;
  const DimsOf = (shp: DuctShape, w: number, h: number, d: number, sw: (v: number) => void, shh: (v: number) => void, sd: (v: number) => void, suf = '') => (
    shp === 'rect' ? (<><DimIn label={`Anchura${suf} (interior)`} mm={w} std={std} list={RL} onChange={sw} /><DimIn label={`Altura${suf} (interior)`} mm={h} std={std} list={RL} onChange={shh} /></>)
      : shp === 'oval' ? (<><DimIn label={`Eje mayor${suf}`} mm={w} std={std} list={RL} onChange={sw} /><DimIn label={`Eje menor${suf}`} mm={h} std={std} list={RL} onChange={shh} /></>)
      : <DimIn label={`Diámetro${suf}`} mm={d} std={std} list={RD} onChange={sd} />);
  const Dims = DimsOf(sh, W, H, D, setW, setH, setD);
  const LenRow = (label = 'Longitud') => <Row label={label}><input type="number" value={Lv} min={0} step={50} onChange={(e) => setL(Number(e.target.value))} onKeyDown={(e) => e.stopPropagation()} /><span className="ro" style={{ marginLeft: 6 }}>mm</span></Row>;
  const Thick = (
    <Row label="Chapa"><select value={tOv} onChange={(e) => setTOv(Number(e.target.value))}>
      <option value={0}>Automático: {tInfo.label}</option>
      {[0.5, 0.6, 0.8, 1.0, 1.2, 1.5, 2.0].map((t) => <option key={t} value={t}>{String(t).replace('.', ',')} mm</option>)}
    </select></Row>
  );
  const EndsRow = <Row label="Uniones"><select value={ends} onChange={(e) => setEnds(e.target.value as 'none')}><option value="none">Sin bridas</option><option value="tdc">{sh === 'rect' ? 'Brida TDC (marco de perfil)' : 'Brida de perfil'}</option><option value="angle">Marco de angular L30×3</option>{sh !== 'rect' && <option value="socket">Unión por enchufe (manguito)</option>}</select></Row>;
  const groups: [string, HvacKind[]][] = HVAC_GROUPS;
  return (
    <Modal title={edit ? `Editar · ${s.docs.find((d) => d.id === edit.pid)?.fileName ?? 'pieza HVAC'}` : 'HVAC · Centro de contenido'} onClose={onClose} wide>
      <div className="cc">
        <div className="cc-tree">
          <div style={{ padding: '4px 6px 8px' }}><Seg value={std} onChange={setStd} options={[['EN', 'EN / UNE'], ['SMACNA', 'SMACNA']]} /></div>
          {groups.map(([g, ks]) => (<div key={g}><div className="cc-cat">{g}</div>{ks.map((k) => <button key={k} className={`cc-item ${k === kind ? 'on' : ''}`} onClick={() => setKind(k)}><span>{HVAC_KINDS[k]}</span></button>)}</div>))}
          <div className="cc-cat">Espirotubo comercial</div>
          {(Object.keys(SPIRO_KINDS) as SpiroKind[]).map((k) => <button key={k} className="cc-item" onClick={() => s.open({ kind: 'spiro', sk: k })}><span>{SPIRO_KINDS[k]}</span></button>)}
        </div>
        <div className="cc-form">
          <div className="psec-title">{HVAC_KINDS[kind]} · {sm ? 'SMACNA' : 'EN 1505 / EN 1506'}</div>
          {!roundOnly && !rectOnly && kind !== 'ahu' && ShapeSel}
          {kind === 'diffuser' && sh === 'rect' ? (<>
            <Row label="Placa"><select value={plate} onChange={(e) => setPlate(Number(e.target.value))}><option value={595}>595 × 595 (techo 600)</option><option value={495}>495 × 495</option><option value={395}>395 × 395</option></select></Row>
            <DimIn label="Cuello" mm={neck} std={std} list={RD} onChange={setNeck} />
          </>) : kind === 'diffuser' ? <DimIn label="Cuello" mm={neck} std={std} list={RD} onChange={setNeck} /> : kind === 'ahu' || kind === 'fancoil' ? (<>
            <DimIn label="Anchura" mm={kind === 'ahu' && W < 900 ? 1400 : W} std={std} list={RL} onChange={setW} /><DimIn label="Altura" mm={kind === 'ahu' && H < 900 ? 1600 : H} std={std} list={RL} onChange={setH} />
            {LenRow('Longitud')}
            <DimIn label="Bocas: anchura" mm={W2} std={std} list={RL} onChange={setW2} /><DimIn label="Bocas: altura" mm={H2} std={std} list={RL} onChange={setH2} />
          </>) : Dims}
          {kind === 'duct' && (<>{LenRow()}
            {sh !== 'rect' && <label className="check"><input type="checkbox" checked={spiral} onChange={(e) => setSpiral(e.target.checked)} />Helicoidal (espiral){sh === 'round' ? ` · grapa con paso ${spiralPitch(D)} mm` : ' · oval conformado de tubo espiral'}</label>}
            {sh === 'round' && spiral && <label className="check"><input type="checkbox" checked={seamGeo} onChange={(e) => setSeamGeo(e.target.checked)} />Modelar la grapa en relieve (lento: unos 5 s por metro)</label>}
            {EndsRow}
            <label className="check"><input type="checkbox" checked={withIns} onChange={(e) => setWithIns(e.target.checked)} />Añadir aislamiento</label>
            {withIns && <Row label="Aislamiento"><input type="number" value={ins} onChange={(e) => setIns(Number(e.target.value))} style={{ width: 70 }} /><span className="ro" style={{ margin: '0 6px' }}>mm</span><select value={insMat} onChange={(e) => setInsMat(e.target.value)}>{HVAC_INS_MATS.map((m) => <option key={m}>{m}</option>)}</select></Row>}
          </>)}
          {kind === 'elbow' && (<>
            {sh !== 'oval' && <Row label="Tipo"><select value={elT} onChange={(e) => setElType(e.target.value as 'radius')}>{sh === 'rect' ? (<><option value="radius">Con radio</option><option value="square">Recto (inglete) con álabes</option></>) : (<><option value="smooth">Prensado (liso)</option><option value="segmented">Por gajos</option></>)}</select></Row>}
            {elT !== 'square' && <Row label="Ángulo"><Seg value={String(angle)} onChange={(v) => setAngle(Number(v))} options={[['30', '30°'], ['45', '45°'], ['60', '60°'], ['90', '90°']]} /></Row>}
            {elT !== 'square' && <Row label={sh !== 'round' ? 'R/W (eje)' : 'R/D (eje)'}><Seg value={String(rw)} onChange={(v) => setRw(Number(v))} options={[['0.75', '0,75'], ['1', '1'], ['1.5', '1,5'], ['2', '2']]} /></Row>}
            {elT === 'square' && <label className="check"><input type="checkbox" checked={vanes} onChange={(e) => setVanes(e.target.checked)} />Álabes directrices</label>}
            {elT === 'segmented' && <Row label="Gajos"><Seg value={String(gores)} onChange={(v) => setGores(Number(v))} options={[['3', '3'], ['4', '4'], ['5', '5'], ['7', '7']]} /></Row>}
            {sh !== 'round' && <p className="phelp">El codo gira en el plano de la anchura. Para girar en el lado de la altura, intercambia anchura y altura.</p>}
          </>)}
          {kind === 'transition' && (<>
            <Row label="Boca 2"><Seg value={shape2} onChange={setShape2} options={[['rect', 'Rectangular'], ['round', 'Circular'], ['oval', 'Oval plano']]} /></Row>
            {DimsOf(shape2, W2, H2, D2, setW2, setH2, setD2, ' 2')}
            {LenRow()}
            <Row label="Desplazamiento X / Y"><input type="number" value={ex} step={10} onChange={(e) => setEx(Number(e.target.value))} style={{ width: 80 }} /><input type="number" value={ey} step={10} onChange={(e) => setEy(Number(e.target.value))} style={{ width: 80, marginLeft: 4 }} /><span className="ro" style={{ marginLeft: 6 }}>mm</span></Row>
            <p className="phelp">Igual tamaño con desplazamiento = desvío. Se crea como chapa: el desarrollo y el DXF para corte están en Chapa › Desarrollo.</p>
          </>)}
          {kind === 'branch' && (<>
            <Row label="Tipo"><select value={branch} onChange={(e) => setBranch(e.target.value as 'tee')}><option value="tee">Te (derivación a 90°)</option><option value="shoe">Toma de zapato (45°)</option><option value="collar">Collarín</option><option value="y">Pantalón (circular)</option></select></Row>
            {LenRow('Longitud principal')}
            {branch !== 'y' && <Row label="Derivación"><Seg value={shape2 === 'oval' ? 'rect' : shape2} onChange={setShape2} options={[['rect', 'Rectangular'], ['round', 'Circular']]} /></Row>}
            {branch !== 'y' && shape2 !== 'round' ? (<><DimIn label="Anchura deriv." mm={W2} std={std} list={RL} onChange={setW2} /><DimIn label="Altura deriv." mm={H2} std={std} list={RL} onChange={setH2} /></>) : <DimIn label={branch === 'y' ? 'Ø brazos' : 'Ø derivación'} mm={D2} std={std} list={RD} onChange={setD2} />}
            {sh === 'round' && (branch === 'tee' || branch === 'y') && <Row label="Ángulo"><Seg value={String(branch === 'y' ? (bAng === 90 ? 30 : bAng) : bAng)} onChange={(v) => setBAng(Number(v))} options={branch === 'y' ? [['22.5', '22,5°'], ['30', '30°'], ['45', '45°']] : [['90', '90°'], ['45', '45°']]} /></Row>}
          </>)}
          {kind === 'plenum' && (<>{LenRow('Altura del plenum')}<DimIn label="Ø boca" mm={D2} std={std} list={RD} onChange={setD2} /><Row label="Boca"><Seg value={spig} onChange={setSpig} options={[['top', 'Superior'], ['side', 'Lateral']]} /></Row></>)}
          {(kind === 'grille' || kind === 'damper' || kind === 'firedamper') && <Row label={kind === 'firedamper' ? 'Clapeta (0° abierta)' : kind === 'damper' ? 'Apertura de lamas' : 'Ángulo de lamas'}><input type="range" min={0} max={90} value={blAng} onChange={(e) => setBlAng(Number(e.target.value))} /><span className="ro" style={{ marginLeft: 6 }}>{blAng}°</span></Row>}
          {(kind === 'damper' || kind === 'firedamper' || kind === 'silencer') && (<>{kind === 'silencer' ? LenRow() : <Row label="Longitud"><input type="number" value={L === 1200 ? 0 : L} min={0} step={50} onChange={(e) => setL(Number(e.target.value))} /><span className="ro" style={{ marginLeft: 6 }}>mm (0 = estándar)</span></Row>}{EndsRow}</>)}
          {kind === 'silencer' && <Row label="Celdas"><Seg value={String(split)} onChange={(v) => setSplit(Number(v))} options={[['100', '100 mm'], ['200', '200 mm']]} /></Row>}
          {kind === 'flex' && LenRow()}
          {kind === 'coupling' && <Row label="Longitud"><input type="number" value={L === 1200 ? 0 : L} min={0} step={10} onChange={(e) => setL(Number(e.target.value))} /><span className="ro" style={{ marginLeft: 6 }}>mm (0 = estándar 100/150)</span></Row>}
          {kind === 'flange' && <Row label="Tipo"><Seg value={ends === 'none' || ends === 'socket' ? 'angle' : ends} onChange={(v) => setEnds(v as 'tdc')} options={[['tdc', 'TDC / perfil'], ['angle', 'Angular L30×3']]} /></Row>}
          {kind === 'support' && (<>{LenRow('Longitud de varilla')}<Row label="Varilla"><select value={rod} onChange={(e) => setRod(e.target.value)}><option value="">Automática</option>{['M6', 'M8', 'M10', 'M12', 'M16'].map((r) => <option key={r}>{r}</option>)}</select></Row></>)}
          {kind === 'insulation' && (<>{LenRow()}<Row label="Espesor"><input type="number" value={ins} min={5} step={5} onChange={(e) => setIns(Number(e.target.value))} /><span className="ro" style={{ marginLeft: 6 }}>mm</span></Row>
            <Row label="Material"><select value={insMat} onChange={(e) => setInsMat(e.target.value)}>{HVAC_INS_MATS.map((m) => <option key={m}>{m}</option>)}</select></Row></>)}
          {!['grille', 'diffuser', 'flex', 'ahu', 'insulation'].includes(kind) && Thick}
          {!['insulation', 'ahu', 'flex'].includes(kind) && <Row label="Material"><select value={mat} onChange={(e) => setMat(e.target.value)}>{HVAC_DUCT_MATS.map((m) => <option key={m}>{m}</option>)}</select></Row>}
          {err ? <Err text={err} /> : <div className="pick-info">{info}</div>}
          <p className="phelp">Medidas interiores. Pieza paramétrica con descripción y material para la lista de materiales; en un ensamblaje se restringe con Insertar en las bocas.</p>
          {edit?.occ && <RotateBox occ={edit.occ} />}
          <div className="modal-btns"><span className="grow" /><button className="btn" onClick={onClose}>{edit ? 'Cancelar' : 'Cerrar'}</button>
            {edit ? <button className="btn primary" disabled={!!err} onClick={() => { try { const nd = makeHvacPart(spec); s.editPartDoc(edit.pid, nd); asmActions.renameGenerated(edit.pid, nd); onClose(); s.notify(`Actualizada: ${nd.iProperties.description}`); } catch (e) { s.notify((e as Error).message, 'error'); } }}>Actualizar pieza</button>
              : <><button className="btn" disabled={!!err} onClick={() => create(false)}>Abrir como pieza</button>
            {s.kind === 'assembly' && <button className="btn primary" disabled={!!err} onClick={() => create(true)}>Colocar</button>}</>}
          </div>
        </div>
      </div>
    </Modal>
  );
}

/** Espirotubo comercial: tubo y accesorios con extremos macho, diámetros y espesores de catálogo. */
/** Equivalencias entre el centro de contenido HVAC y el catálogo de espirotubo */
const HVAC_TO_SPIRO: Partial<Record<HvacKind, SpiroKind>> = { duct: 'tube', elbow: 'elbow', transition: 'reducer', branch: 'tee', coupling: 'nipple', cap: 'capM', damper: 'damper', support: 'clamp' };
const SPIRO_TO_HVAC: Partial<Record<SpiroKind, HvacKind>> = { tube: 'duct', elbow: 'elbow', tee: 'branch', tee45: 'branch', cross: 'branch', saddle: 'branch', reducer: 'transition', reducerEcc: 'transition', reducerNwt: 'transition', reducerNwtEcc: 'transition', nippleNwt: 'coupling', elbowNwt: 'elbow', branchNwt: 'branch', branchNwtCone: 'branch', tee90Nwt: 'branch', tee90NwtIns: 'branch', elbowIns: 'elbow', reducerIns: 'transition', couplingInsM: 'coupling', couplingInsF: 'coupling', capInsM: 'cap', capIns: 'cap', tubeTight: 'duct', elbowBW90: 'elbow', elbowBW45: 'elbow', nipple: 'coupling', capM: 'cap', capF: 'cap', damper: 'damper', clamp: 'support' };
/** Campo numérico que deja escribir libremente y limita al salir (Intro o perder el foco) */
function LenField({ value, min, max, step = 50, onChange }: { value: number; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  const [t, setT] = useState(String(value));
  useEffect(() => { setT(String(value)); }, [value]);
  const commit = () => { const v = Math.min(max, Math.max(min, Math.round(Number(t.replace(',', '.')) || value))); setT(String(v)); if (v !== value) onChange(v); };
  return <input type="number" min={min} max={max} step={step} value={t}
    onChange={(e) => { setT(e.target.value); const v = Number(e.target.value); if (v >= min && v <= max) onChange(v); }}
    onBlur={commit} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') commit(); }} />;
}
function SpiroDialog({ sk, D0, edit, onClose }: { sk: string; D0?: number; edit?: { pid: string; spec: SpiroSpec; occ?: string }; onClose: () => void }) {
  const s = useStore(); const E = edit?.spec;
  const [kind, setKind] = useState<SpiroKind>(E?.kind ?? ((sk in SPIRO_KINDS ? sk : 'tube') as SpiroKind));
  const [D, setD] = useState(E?.D ?? (D0 || 200)), [D2, setD2] = useState(E?.D2 ?? 160), [D3, setD3] = useState(E?.D3 ?? 160);
  const [angle, setAngle] = useState(E?.angle ?? 90), [rd, setRd] = useState(E?.rd ?? 1), [build, setBuild] = useState<'auto' | 'pressed' | 'segmented'>(E?.build ?? 'auto');
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; if (E) return; } if (kind === 'elbowNwt') setRd(1.5); }, [kind]); // 90° NWT: radio largo por defecto (el corto solo si no cabe)
  const eL = E && (E.kind === 'tube' || E.kind === 'tubeTight' || E.kind === 'tubeIns' || E.kind === 'tubeAcu');
  const [L, setL] = useState(eL ? E!.L ?? 3000 : 3000), [Lx, setLx] = useState(!eL ? E?.L ?? 0 : 0);
  const [gasket, setGasket] = useState(E?.gasket ?? true), [tOv, setTOv] = useState(E?.t ?? 0), [mat, setMat] = useState(E?.material && HVAC_DUCT_MATS.includes(E.material) ? E.material : HVAC_DUCT_MATS[0]);
  const need2 = SPIRO_D2.includes(kind);
  const insK = kind === 'tubeIns' || kind === 'tubeAcu' || kind === 'capIns';
  const eIns = kind === 'elbowIns', eAng = INS_ELBOW[angle] ? angle : 90;
  const insP = kind === 'reducerIns' || kind === 'couplingInsM' || kind === 'couplingInsF' || kind === 'capInsM';
  const est = kind === 'tubeTight' || kind === 'elbowBW90' || kind === 'elbowBW45';
  const nwt = isNwt(kind);
  const dList = kind === 'tubeTight' ? TIGHT_TUBE.map((r) => r[0]) : kind === 'elbowBW90' || kind === 'elbowBW45' ? BW_ELBOW[90].map((r) => r[0]) : eIns ? INS_ELBOW[eAng].rows.map((r) => r[0]) : kind === 'reducerIns' ? [...new Set(INS_RED.map((r) => r[0]))] : insP ? INS_CPL_M.map((r) => r[0]) : insK ? INS_SPIRO.filter((r) => kind !== 'tubeAcu' || r.Ma != null).map((r) => r.d) : nwt ? (kind === 'nippleNwt' || kind === 'elbowNwt' || kind.startsWith('branchNwt') || kind.startsWith('tee90Nwt') ? NWT_D : NWT_D.slice(1)) : SPIRO_D;
  const Dv = dList.includes(D) ? D : dList.reduce((a, b) => (Math.abs(b - D) < Math.abs(a - D) ? b : a), dList[0]);
  const list2 = (nwt ? NWT_D : SPIRO_D).filter((d) => (kind === 'saddle' ? d <= D * 0.8 : kind.startsWith('reducer') ? d < D : d <= D));
  const d2 = list2.includes(D2) ? D2 : list2[list2.length - 1] ?? D;
  const brN = kind === 'branchNwt' || kind === 'branchNwtCone', brCone = kind === 'branchNwtCone';
  const irRows = INS_RED.filter((r) => r[0] === Dv), irD2 = irRows.some((r) => r[1] === D2) ? D2 : irRows[irRows.length - 1]?.[1] ?? 80, irRow = irRows.find((r) => r[1] === irD2);
  const t90 = kind === 'tee90Nwt' || kind === 'tee90NwtIns', t90rows = NWT_TEE90.filter((r) => r[0] === Dv);
  const t90d3 = t90rows.some((r) => r[1] === D3) ? D3 : t90rows[t90rows.length - 1]?.[1] ?? Dv, t90row = nwtTeeRow(Dv, t90d3);
  const listLe = NWT_D.filter((d) => d <= Dv);
  const bD2 = listLe.includes(D2) ? D2 : listLe[listLe.length - 1], bD3 = listLe.includes(D3) ? D3 : listLe[listLe.length - 1];
  const spec: SpiroSpec = { kind, D: Dv, D2: kind === 'reducerIns' ? irD2 : brN ? (brCone ? bD2 : undefined) : need2 ? d2 : undefined, D3: brN ? bD3 : t90 ? t90d3 : undefined, angle, rd, build, gasket, t: tOv || undefined, L: kind === 'tube' || kind === 'tubeTight' ? L : insK ? Math.min(L, INS_SPIRO_LMAX) : Lx || undefined, material: mat };
  const irow = INS_SPIRO.find((r) => r.d === Dv);
  const tAuto = kind === 'tube' || insK ? tubeT(Dv) : nwt ? NWT_EA[Dv]?.e ?? fitT(Dv) : fitT(Dv);
  let err = '', info = '';
  try { info = makeSpiroPart(spec).iProperties.description; } catch (e) { err = (e as Error).message; }
  const create = (place: boolean) => {
    try {
      const doc = makeSpiroPart(spec);
      const fn = doc.iProperties.partNumber.replace(/[\\/:*?"<>|]+/g, '_') + '.i3p';
      onClose();
      if (place && s.kind === 'assembly') { const pid = s.docs.find((d) => d.fileName === fn)?.id ?? s.addDocument('part', doc, fn, false); asmActions.startPlace(pid); }
      else { s.addDocument('part', doc, fn); s.notify(`${doc.iProperties.description} creado`); }
    } catch (e) { s.notify((e as Error).message, 'error'); }
  };
  const fitting = kind !== 'tube' && kind !== 'clamp' && kind !== 'sleeve' && kind !== 'capF' && !insK && !eIns && !insP && !est;
  return (
    <Modal title={edit ? `Editar · ${s.docs.find((d) => d.id === edit.pid)?.fileName ?? 'espirotubo'}` : 'Espirotubo · tubo y accesorios comerciales'} onClose={onClose} wide>
      <div className="cc">
        <div className="cc-tree">
          {SPIRO_GROUPS.map(([g, ks]) => (<div key={g}><div className="cc-cat">{g}</div>{ks.map((k) => <button key={k} className={`cc-item ${k === kind ? 'on' : ''}`} onClick={() => setKind(k)}><span>{SPIRO_KINDS[k]}</span></button>)}</div>))}
        </div>
        <div className="cc-form">
          <div className="psec-title">{SPIRO_KINDS[kind]} · {nwt ? 'NWT · hojas 4B y 4G' : 'EN 1506 / EN 12237'}</div>
          {SPIRO_TO_HVAC[kind] && !edit && <Row label="Sección"><Seg value="spiro" onChange={(v) => { if (v !== 'spiro') s.open({ kind: 'hvac', hk: SPIRO_TO_HVAC[kind]!, shape: v as DuctShape }); }} options={[['rect', 'Rectangular'], ['round', 'Circular'], ['oval', 'Oval plano'], ['spiro', 'Espirotubo']]} /></Row>}
          <Row label={need2 ? (kind === 'saddle' ? 'Ø tubo' : nwt ? 'Ø DN1' : 'Ø principal') : nwt ? 'Ø DN1' : 'Diámetro'}><select value={Dv} onChange={(e) => setD(Number(e.target.value))}>{dList.map((d) => <option key={d} value={d}>Ø {d}{insK ? ` / ØD ${INS_SPIRO.find((r) => r.d === d)!.D}` : ''}</option>)}</select></Row>
          {insK && irow && <Row label="Tabla"><span className="ro">Ød {irow.d} · ØD {irow.D} · {kind === 'capIns' ? 'tapa hembra, collar 30 mm' : `M ${String(kind === 'tubeAcu' ? irow.Ma : irow.M).replace('.', ',')} kg (3 m) · COPIC ${kind === 'tubeAcu' ? irow.copicA : irow.copic}`}</span></Row>}
          {(kind === 'tubeIns' || kind === 'tubeAcu') && <Row label="Longitud"><LenField min={200} max={INS_SPIRO_LMAX} value={Math.min(L, INS_SPIRO_LMAX)} onChange={setL} /><span className="ro" style={{ marginLeft: 6 }}>mm (L = {INS_SPIRO_LMAX} máx.)</span></Row>}
          {need2 && <Row label={kind.startsWith('reducer') ? (nwt ? 'Ø DN2' : 'Ø menor') : kind === 'saddle' ? 'Ø toma' : 'Ø derivación'}><select value={d2} onChange={(e) => setD2(Number(e.target.value))}>{list2.map((d) => <option key={d} value={d}>Ø {d}</option>)}</select></Row>}
          {t90 && (<>
            <Row label="Ød3 (derivación)"><select value={t90d3} onChange={(e) => setD3(Number(e.target.value))}>{t90rows.map((r) => <option key={r[1]} value={r[1]}>Ø {r[1]}{kind === 'tee90NwtIns' ? ` / ØD3 ${r[3]}` : ''}</option>)}</select></Row>
            {t90row && <Row label={kind === 'tee90NwtIns' ? 'TABLE 4I-1' : 'TABLE 4H-1'}><span className="ro">{kind === 'tee90NwtIns' ? `ØD1 ${t90row[2]} · ØD3 ${t90row[3]} · ` : ''}L <b>{t90row[4]}</b> mm · H <b>{t90row[5]}</b> mm · m <b>{String(t90row[6]).replace('.', ',')} kg</b> · a {NWT_EA[Dv]?.a}/{NWT_EA[t90d3]?.a} · e {String(NWT_EA[Dv]?.e ?? '').replace('.', ',')} mm · {NWT_MAT[kind]!.desc}</span></Row>}
          </>)}
          {brN && (<>
            {brCone && <Row label="Ø DN2 (salida)"><select value={bD2} onChange={(e) => setD2(Number(e.target.value))}>{listLe.map((d) => <option key={d} value={d}>Ø {d}</option>)}</select></Row>}
            <Row label="Ø DN3 (derivación)"><select value={bD3} onChange={(e) => setD3(Number(e.target.value))}>{listLe.map((d) => <option key={d} value={d}>Ø {d}</option>)}</select></Row>
            <Row label="TABLE 4E-1 / 4G-2"><span className="ro">L2 = Ø{bD3} × 1,4 + 60 = <b>{nwtBranchL2(bD3)} mm</b> · L3 = 0,7·Ø{Dv} + 0,5·Ø{bD3} + 30 = <b>{nwtBranchL3(Dv, bD3)} mm</b> · a {NWT_EA[Dv]?.a}/{NWT_EA[brCone ? bD2 : Dv]?.a}/{NWT_EA[bD3]?.a} · e {String(NWT_EA[Dv]?.e ?? '').replace('.', ',')} mm · Ø DN1 ≥ Ø DN3 · {NWT_MAT[kind]!.desc} (TABLE 4G-1 ID {NWT_MAT[kind]!.id})</span></Row>
            {bD3 < Dv && <div className="pick-info" style={{ borderLeft: '3px solid #e8a33d' }}><b>Nota:</b> {NWT_BRANCH_NOTE}
              <div style={{ marginTop: 6 }}><button className="btn sm" onClick={() => {
                try {
                  const tee = makeSpiroPart({ ...spec, D3: Dv }), red = makeSpiroPart({ kind: 'reducerNwt', D: Dv, D2: bD3, gasket, material: mat });
                  const fn = (d: { iProperties: { partNumber: string } }) => d.iProperties.partNumber.replace(/[\\/:*?"<>|]+/g, '_') + '.i3p';
                  const rid = s.docs.find((d) => d.fileName === fn(red))?.id ?? s.addDocument('part', red, fn(red), false);
                  onClose();
                  if (s.kind === 'assembly') { const tid = s.docs.find((d) => d.fileName === fn(tee))?.id ?? s.addDocument('part', tee, fn(tee), false); asmActions.startPlace(tid); s.notify(`Coloca la derivación igual Ø${Dv}; la reducción NWT Ø${Dv} → Ø${bD3} ya está creada (Ensamblar › Colocar › documentos abiertos) para ponerla en su boca.`); }
                  else { s.addDocument('part', tee, fn(tee)); s.notify(`Creadas la derivación igual Ø${Dv} y la reducción NWT Ø${Dv} → Ø${bD3}`); void rid; }
                } catch (e) { s.notify((e as Error).message, 'error'); }
              }}>Usar derivación igual Ø{Dv} + reducción NWT Ø{Dv} → Ø{bD3}</button></div></div>}
          </>)}
          {kind === 'tubeTight' && (() => { const r = TIGHT_TUBE.find((x) => x[0] === Dv); return (<>
            <Row label="Longitud"><LenField min={100} max={6000} value={L} onChange={setL} /><span className="ro" style={{ marginLeft: 6 }}>mm</span></Row>
            {r && <Row label="TABLE 4U-2"><span className="ro">ØD <b>{r[1]}</b> × e <b>{String(r[3]).replace('.', ',')}</b> mm · M {String(r[2]).replace('.', ',')} kg/m · COPIC {r[4]} · tubo de acero (no espirotubo), extremos para soldadura a tope</span></Row>}
          </>); })()}
          {(kind === 'elbowBW90' || kind === 'elbowBW45') && (() => { const r = BW_ELBOW[kind === 'elbowBW45' ? 45 : 90].find((x) => x[0] === Dv); return r && <Row label="TABLE 4V-2"><span className="ro">ØD <b>{r[1]}</b> × e <b>{String(r[3]).replace('.', ',')}</b> mm · a (radio) <b>{r[4]} mm</b> · M {String(r[2]).replace('.', ',')} kg · COPIC {r[5]}</span></Row>; })()}
          {(kind === 'tube' || kind === 'tubeIns' || kind === 'tubeAcu') && SPYRO_4A2[Dv] && <Row label="TABLE 4A-2"><span className="ro">Ø Di {Dv} · e <b>{String(SPYRO_4A2[Dv].e).replace('.', ',')} mm</b> · COPIC {SPYRO_4A2[Dv].copic}{kind !== 'tube' ? ' (tubo interior)' : ''}</span></Row>}
          {kind === 'reducerIns' && (<>
            <Row label="Ød2 (salida)"><select value={irD2} onChange={(e) => setD2(Number(e.target.value))}>{irRows.map((r) => <option key={r[1]} value={r[1]}>Ø {r[1]} / ØD2 {r[3]}</option>)}</select></Row>
            {irRow && <Row label="TABLE 4Ñ-1"><span className="ro">ØD1 {irRow[2]} · ØD2 {irRow[3]} · L (cono) <b>{irRow[4]} mm</b> · zócalos hembra 50 mm · m <b>{String(irRow[5]).replace('.', ',')} kg</b></span></Row>}
          </>)}
          {kind === 'couplingInsM' && (() => { const r = INS_CPL_M.find((x) => x[0] === Dv); return r && <Row label="TABLE 4O-1"><span className="ro">ØD1 {r[1]} · machos 50 mm a cada lado · tramo con camisa {INS_CPL_M_MID} mm · m <b>{String(r[2]).replace('.', ',')} kg</b></span></Row>; })()}
          {kind === 'couplingInsF' && (() => { const r = INS_CPL_F.find((x) => x[0] === Dv); return r && <Row label="TABLE 4P-1"><span className="ro">ØD1 {r[1]} · L <b>{r[2]} mm</b> · m <b>{String(r[3]).replace('.', ',')} kg</b></span></Row>; })()}
          {kind === 'capInsM' && (() => { const r = INS_CAP_M.find((x) => x[0] === Dv); return r && <Row label="TABLE 4Q-1"><span className="ro">ØD {r[1]} · L <b>{r[2]} mm</b> (macho 50) · m <b>{String(r[3]).replace('.', ',')} kg</b></span></Row>; })()}
          {kind === 'capIns' && (() => { const r = INS_CAP_F.find((x) => x[0] === Dv); return r && <Row label="TABLE 4R-1"><span className="ro">ØD {r[1]} · collar 30 mm · m <b>{String(r[2]).replace('.', ',')} kg</b></span></Row>; })()}
          {eIns && (() => { const r = insElbowRow(eAng, Dv); return (<>
            <Row label="Ángulo"><Seg value={String(eAng)} onChange={(v) => setAngle(Number(v))} options={[90, 60, 45, 30, 15].map((a) => [String(a), `${a}°`] as [string, string])} /></Row>
            {r && <Row label={`TABLE ${INS_ELBOW[eAng].det}`}><span className="ro">Ød {r[0]} · ØD {r[1]} · L <b>{r[2]} mm</b> (vértice → collar) · R = L / tan({eAng / 2}°) = {Math.round(r[2] / Math.tan((eAng * Math.PI) / 360))} mm · {insElbowGores(eAng)} gajos · collares 50 mm · m <b>{String(r[3]).replace('.', ',')} kg</b>{SHOW_INS_ELBOW_COPIC ? ` · COPIC ${r[4]}` : ''}</span></Row>}
          </>); })()}
          {kind === 'elbowNwt' && (<>
            <Row label="Ángulo"><Seg value={String(NWT_ELBOW_ANGLES.includes(angle) ? angle : 90)} onChange={(v) => setAngle(Number(v))} options={NWT_ELBOW_ANGLES.map((a) => [String(a), `${a}°`] as [string, string])} /></Row>
            {(NWT_ELBOW_ANGLES.includes(angle) ? angle : 90) === 90 && <Row label="Radio"><Seg value={rd >= 1.5 ? 'L' : 'C'} onChange={(v) => setRd(v === 'L' ? 1.5 : 1)} options={[['L', 'Largo R1 = 1,5·DN1 (DET. 4D-6)'], ['C', 'Corto R = DN1 (DET. 4D-5)']]} /></Row>}
            {NWT_EA[Dv] && (() => { const a0 = NWT_ELBOW_ANGLES.includes(angle) ? angle : 90, inf = nwtElbowInfo(a0, a0 === 90 && rd >= 1.5); return <Row label="TABLE 4D-1 / 4G-2"><span className="ro">{inf.rd > 1 ? 'R1 = Ø DN1 × 1,5' : 'R = Ø DN1'} = <b>{Math.round(inf.rd * Dv)} mm</b> · a {NWT_EA[Dv].a} mm · e {String(NWT_EA[Dv].e).replace('.', ',')} mm · {inf.desc} (TABLE 4G-1 ID {inf.id}, DET. {inf.det}){a0 === 90 && inf.rd === 1 ? ' · usar solo si no cabe el de radio largo' : ''}</span></Row>; })()}
          </>)}
          {kind === 'nippleNwt' && NWT_EA[Dv] && <Row label="TABLE 4C-1 / 4G-2"><span className="ro">a {NWT_EA[Dv].a} + cordón 10 + a {NWT_EA[Dv].a} = <b>{2 * NWT_EA[Dv].a + 10} mm</b> · e {String(NWT_EA[Dv].e).replace('.', ',')} mm · {NWT_MAT.nippleNwt!.desc} (TABLE 4G-1 ID 4, COPIC CATALOGUE)</span></Row>}
          {nwt && kind !== 'nippleNwt' && NWT_EA[Dv] && NWT_EA[d2] && <Row label="TABLE 4B-1 / 4G-2"><span className="ro">L = (Ø{Dv} − Ø{d2}) × 2 = <b>{nwtRedL(Dv, d2)} mm</b> · a DN1 {NWT_EA[Dv].a} · a DN2 {NWT_EA[d2].a} · cordones 10 · e {String(NWT_EA[Dv].e).replace('.', ',')} mm · total {NWT_EA[Dv].a + 20 + nwtRedL(Dv, d2) + NWT_EA[d2].a} mm · {NWT_MAT[kind]!.desc} (TABLE 4G-1 ID {NWT_MAT[kind]!.id}, COPIC CATALOGUE)</span></Row>}
          {kind === 'tube' && (<>
            <Row label="Longitud (mm)"><LenField min={50} max={6000} step={10} value={L} onChange={setL} /></Row>
            <div className="chips" style={{ marginLeft: 0 }}>{SPIRO_L.map((l) => <button key={l} className={`chip ${L === l ? 'on' : ''}`} title={l === 3000 ? 'Longitud estándar' : 'Longitud de catálogo'} onClick={() => setL(l)}>{l}</button>)}</div>
          </>)}
          {kind === 'elbow' && (<>
            <Row label="Ángulo"><Seg value={String(angle)} onChange={(v) => setAngle(Number(v))} options={SPIRO_ANGLES.map((a) => [String(a), `${a}°`] as [string, string])} /></Row>
            <Row label="Radio"><Seg value={String(rd)} onChange={(v) => setRd(Number(v))} options={[['1', 'R = 1·D'], ['1.5', 'R = 1,5·D']]} /></Row>
            <Row label="Construcción"><select value={build} onChange={(e) => setBuild(e.target.value as 'auto')}><option value="auto">Automática (prensado hasta Ø315, gajos por encima)</option><option value="pressed">Prensado (liso)</option><option value="segmented">Por gajos ({goresFor(angle)} piezas)</option></select></Row>
          </>)}
          {['tee', 'tee45', 'cross', 'reducer', 'reducerEcc', 'damper'].includes(kind) && <Row label={kind.startsWith('reducer') ? 'Long. cono' : 'Longitud'}><input type="number" value={Lx} min={0} step={10} onChange={(e) => setLx(Number(e.target.value))} /><span className="ro" style={{ marginLeft: 6 }}>mm (0 = de catálogo)</span></Row>}
          {fitting && <Row label="Unión"><Seg value={gasket ? 'g' : 'n'} onChange={(v) => setGasket(v === 'g')} options={[['g', 'Macho con junta EPDM'], ['n', 'Macho sin junta']]} /></Row>}
          {kind !== 'clamp' && !eIns && !insP && !est && <Row label="Chapa"><select value={tOv} onChange={(e) => setTOv(Number(e.target.value))}>
            <option value={0}>Comercial: {String(tAuto).replace('.', ',')} mm</option>
            {SPIRO_T.map((t) => <option key={t} value={t}>{String(t).replace('.', ',')} mm</option>)}
          </select></Row>}
          <Row label="Material"><select value={mat} onChange={(e) => setMat(e.target.value)}>{HVAC_DUCT_MATS.map((m) => <option key={m}>{m}</option>)}</select></Row>
          {err ? <Err text={err} /> : <div className="pick-info">{info}</div>}
          <p className="phelp">El tubo se designa por su Ø interior; los accesorios por el Ø exterior del macho (Ø − 1 mm), que entra en el tubo {nwt ? `(macho «a» = ${NWT_EA[Dv]?.a ?? '–'} mm según TABLE 4G-2, hasta el cordón)` : `(inserción ${spigotL(D)} mm)`}. Espesores comerciales orientativos en acero galvanizado. En el ensamblaje, restringe con <b>Insertar</b> la cara cilíndrica del macho con la del tubo.</p>
          {edit?.occ && <RotateBox occ={edit.occ} />}
          {edit ? <div className="modal-btns"><span className="grow" /><button className="btn" onClick={onClose}>Cancelar</button>
            <button className="btn primary" disabled={!!err} title="Regenera la pieza en su sitio manteniendo sus uniones; todas las apariciones de esta pieza cambian" onClick={() => { try { const nd = makeSpiroPart(spec); s.editPartDoc(edit.pid, nd); asmActions.renameGenerated(edit.pid, nd); onClose(); s.notify(`Actualizada: ${nd.iProperties.description}`); } catch (e) { s.notify((e as Error).message, 'error'); } }}>Actualizar pieza</button>
          </div> : <div className="modal-btns"><span className="grow" /><button className="btn" onClick={onClose}>Cerrar</button>
            <button className="btn" disabled={!!err} onClick={() => create(false)}>Abrir como pieza</button>
            {s.kind === 'assembly' && <button className="btn primary" disabled={!!err} onClick={() => create(true)}>Colocar</button>}
          </div>}
        </div>
      </div>
    </Modal>
  );
}

interface CalcRow { name: string; q: number; len: number; shape: 'rect' | 'round'; auto: boolean; W: number; H: number; D: number; fits: string[]; extra: number }
function DuctCalcDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const [std, setStd] = useState<'EN' | 'SMACNA'>('EN');
  const [method, setMethod] = useState<'friction' | 'velocity'>('friction');
  const [rTarget, setRTarget] = useState(1.0), [vTarget, setVTarget] = useState(5);
  const [hMax, setHMax] = useState(400), [ar, setAr] = useState(4), [rough, setRough] = useState(0.15), [temp, setTemp] = useState(20);
  const [rows, setRows] = useState<CalcRow[]>([
    { name: 'Tramo 1', q: 6000, len: 10, shape: 'rect', auto: true, W: 600, H: 400, D: 400, fits: ['elbow_r'], extra: 0 },
    { name: 'Tramo 2', q: 3000, len: 8, shape: 'rect', auto: true, W: 400, H: 300, D: 315, fits: ['tee_run', 'trans'], extra: 0 },
    { name: 'Tramo 3', q: 1000, len: 5, shape: 'round', auto: true, W: 300, H: 200, D: 250, fits: ['tee_branch', 'damper', 'diffuser'], extra: 0 },
  ]);
  const rho = 353 / (273.15 + temp), nu = 1.5e-5 * Math.pow((273.15 + temp) / 293.15, 1.75);
  const sm = std === 'SMACNA';
  const RL = sm ? SM_RECT.map((x) => x * INCH) : EN_RECT, RD = sm ? SM_ROUND.map((x) => x * INCH) : EN_ROUND;
  const ok = (c: { v: number; R: number }) => (method === 'friction' ? c.R <= rTarget : c.v <= vTarget);
  const size = (r: CalcRow): { W: number; H: number; D: number } => {
    if (!r.auto) return r;
    if (r.shape === 'round') return { ...r, D: RD.find((d) => ok(ductFriction('round', d, d, r.q, rough, rho, nu))) ?? RD[RD.length - 1] };
    let best: { W: number; H: number; P: number } | null = null;
    for (const h of RL.filter((x) => x <= hMax)) for (const w of RL.filter((x) => x >= h && x / h <= ar)) {
      if (ok(ductFriction('rect', w, h, r.q, rough, rho, nu)) && (!best || w + h < best.P)) best = { W: w, H: h, P: w + h };
    }
    return best ? { ...r, W: best.W, H: best.H } : { ...r, W: RL[RL.length - 1], H: Math.min(hMax, RL[RL.length - 1]) };
  };
  const res = rows.map((r) => {
    const z = size(r);
    const c = ductFriction(r.shape, r.shape === 'rect' ? z.W : z.D, r.shape === 'rect' ? z.H : z.D, r.q, rough, rho, nu);
    const pd = (rho * c.v * c.v) / 2;
    const zeta = r.fits.reduce((t, f) => t + (FITTING_LOSSES.find((x) => x.id === f)?.zeta ?? 0), 0);
    const fixed = r.fits.reduce((t, f) => t + (FITTING_LOSSES.find((x) => x.id === f)?.dp ?? 0), 0) + r.extra;
    const dpf = c.R * r.len, dps = zeta * pd + fixed;
    return { r, z, c, pd, zeta, dpf, dps, dp: dpf + dps };
  });
  const total = res.reduce((t, x) => t + x.dp, 0);
  const up = (i: number, p: Partial<CalcRow>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const fmtN = (v: number, d = 1) => v.toFixed(d).replace('.', ',');
  const Qd = (q: number) => (sm ? `${Math.round(q / 1.699)} cfm` : `${q} m³/h`);
  const Vd = (v: number) => (sm ? `${Math.round(v * 196.85)} fpm` : `${fmtN(v, 2)} m/s`);
  const Rd = (R: number) => (sm ? `${(R * 0.1224).toFixed(3)} in.wg/100ft` : `${fmtN(R, 2)} Pa/m`);
  const Sz = (r: CalcRow, z: { W: number; H: number; D: number }) => (r.shape === 'rect' ? (sm ? `${Math.round(z.W / INCH)}×${Math.round(z.H / INCH)}"` : `${Math.round(z.W)}×${Math.round(z.H)}`) : sm ? `Ø${Math.round(z.D / INCH)}"` : `Ø${Math.round(z.D)}`);
  const createDuct = (x: (typeof res)[number]) => {
    const doc = makeHvacPart({ kind: 'duct', std, shape: x.r.shape, W: x.z.W, H: x.z.H, D: x.z.D, L: Math.round(x.r.len * 1000), material: HVAC_DUCT_MATS[0] });
    const fn = doc.iProperties.partNumber.replace(/[\\/:*?"<>|]+/g, '_') + '.i3p';
    if (s.kind === 'assembly') { const pid = s.docs.find((d) => d.fileName === fn)?.id ?? s.addDocument('part', doc, fn, false); onClose(); asmActions.startPlace(pid); }
    else { s.addDocument('part', doc, fn); onClose(); }
  };
  const exportCsv = () => {
    const head = 'Tramo;Caudal m3/h;Longitud m;Sección;Medida;Velocidad m/s;Dh mm;De mm;Re;lambda;R Pa/m;Fricción Pa;zeta;Singulares Pa;Total Pa';
    const lines = res.map((x) => [x.r.name, x.r.q, x.r.len, x.r.shape === 'rect' ? 'Rectangular' : 'Circular', Sz(x.r, x.z), fmtN(x.c.v, 2), Math.round(x.c.dh), Math.round(x.c.de), Math.round(x.c.Re), x.c.lambda.toFixed(4).replace('.', ','), fmtN(x.c.R, 3), fmtN(x.dpf), fmtN(x.zeta, 2), fmtN(x.dps), fmtN(x.dp)].join(';'));
    saveText([head, ...lines, `TOTAL;;;;;;;;;;;;;;${fmtN(total)}`].join('\n'), 'calculo-conductos.csv', 'CSV', '.csv', 'text/csv');
  };
  return (
    <Modal title="Dimensionado de conductos" onClose={onClose} wide>
      <div className="calc-top">
        <Seg value={std} onChange={setStd} options={[['EN', 'SI (EN)'], ['SMACNA', 'Imperial (SMACNA)']]} />
        <Seg value={method} onChange={setMethod} options={[['friction', 'Pérdida de carga constante'], ['velocity', 'Velocidad']]} />
        {method === 'friction' ? <label>R máx. <input type="number" step={0.1} value={rTarget} onChange={(e) => setRTarget(Number(e.target.value))} style={{ width: 60 }} /> Pa/m</label>
          : <label>v máx. <input type="number" step={0.5} value={vTarget} onChange={(e) => setVTarget(Number(e.target.value))} style={{ width: 60 }} /> m/s</label>}
        <label>Altura máx. <input type="number" step={50} value={hMax} onChange={(e) => setHMax(Number(e.target.value))} style={{ width: 70 }} /> mm</label>
        <label>Relación máx. <input type="number" step={0.5} value={ar} onChange={(e) => setAr(Number(e.target.value))} style={{ width: 50 }} /></label>
        <label>ε <input type="number" step={0.01} value={rough} onChange={(e) => setRough(Number(e.target.value))} style={{ width: 60 }} /> mm</label>
        <label>Aire <input type="number" value={temp} onChange={(e) => setTemp(Number(e.target.value))} style={{ width: 50 }} /> °C (ρ {fmtN(rho, 3)})</label>
      </div>
      <div className="ipart-wrap">
        <table className="ipart calc">
          <thead><tr><th>Tramo</th><th>Caudal (m³/h)</th><th>L (m)</th><th>Sección</th><th>Medida</th><th>v</th><th>R</th><th>Accesorios</th><th>Δp fricción</th><th>Δp singular</th><th>Total</th><th></th></tr></thead>
          <tbody>
            {res.map((x, i) => (
              <tr key={i}>
                <td><input value={x.r.name} onChange={(e) => up(i, { name: e.target.value })} onKeyDown={(e) => e.stopPropagation()} style={{ width: 80 }} /></td>
                <td><input type="number" value={x.r.q} step={100} onChange={(e) => up(i, { q: Number(e.target.value) })} style={{ width: 70 }} /><div className="ro small">{sm ? Qd(x.r.q) : ''}</div></td>
                <td><input type="number" value={x.r.len} step={0.5} onChange={(e) => up(i, { len: Number(e.target.value) })} style={{ width: 55 }} /></td>
                <td><select value={x.r.shape} onChange={(e) => up(i, { shape: e.target.value as 'rect' })}><option value="rect">Rect.</option><option value="round">Circ.</option></select></td>
                <td>
                  <label className="check"><input type="checkbox" checked={x.r.auto} onChange={(e) => up(i, { auto: e.target.checked, ...x.z })} />auto</label>
                  {x.r.auto ? <b>{Sz(x.r, x.z)}</b> : x.r.shape === 'rect'
                    ? <><input type="number" value={x.r.W} step={50} onChange={(e) => up(i, { W: Number(e.target.value) })} style={{ width: 55 }} />×<input type="number" value={x.r.H} step={50} onChange={(e) => up(i, { H: Number(e.target.value) })} style={{ width: 55 }} /></>
                    : <input type="number" value={x.r.D} step={25} onChange={(e) => up(i, { D: Number(e.target.value) })} style={{ width: 60 }} />}
                </td>
                <td>{Vd(x.c.v)}</td>
                <td className={method === 'friction' && x.c.R > rTarget * 1.001 ? 'warn' : ''}>{Rd(x.c.R)}</td>
                <td className="calc-fits">
                  <select value="" onChange={(e) => e.target.value && up(i, { fits: [...x.r.fits, e.target.value] })}><option value="">+ añadir…</option>{FITTING_LOSSES.map((f) => <option key={f.id} value={f.id}>{f.name}{f.zeta !== undefined ? ` (ζ ${String(f.zeta).replace('.', ',')})` : ` (${f.dp} Pa)`}</option>)}</select>
                  <div className="fit-chips">{x.r.fits.map((f, k) => <button key={k} className="chip" title="Quitar" onClick={() => up(i, { fits: x.r.fits.filter((_, j) => j !== k) })}>{FITTING_LOSSES.find((y) => y.id === f)?.name ?? f} ×</button>)}</div>
                  <label className="small">Otros <input type="number" value={x.r.extra} onChange={(e) => up(i, { extra: Number(e.target.value) })} style={{ width: 50 }} /> Pa</label>
                </td>
                <td>{fmtN(x.dpf)} Pa</td>
                <td>{fmtN(x.dps)} Pa<div className="ro small">ζ {fmtN(x.zeta, 2)} · pd {fmtN(x.pd)}</div></td>
                <td><b>{fmtN(x.dp)} Pa</b></td>
                <td className="nowrap"><button className="btn" title="Crear el conducto de este tramo" onClick={() => createDuct(x)}>Crear</button><button className="btn icon" onClick={() => setRows(rows.filter((_, j) => j !== i))}><Icon name="trash" size={14} /></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="modal-btns">
        <button className="btn" onClick={() => setRows([...rows, { ...rows[rows.length - 1], name: `Tramo ${rows.length + 1}`, fits: [] }])}>Añadir tramo</button>
        <button className="btn" onClick={exportCsv}>Exportar CSV</button>
        <span className="grow" />
        <span className="calc-total">Pérdida total del recorrido: <b>{fmtN(total)} Pa</b>{sm ? ` (${(total / 249.09).toFixed(2)} in.wg)` : ''}</span>
        <button className="btn primary" onClick={onClose}>Cerrar</button>
      </div>
      <p className="phelp">Darcy-Weisbach con λ de Colebrook-White sobre el diámetro hidráulico; medida rectangular elegida con el menor perímetro que cumple el criterio (altura y relación de lados limitadas). Diámetro equivalente de Huebscher en el CSV. Introduce los tramos del recorrido más desfavorable para obtener la presión disponible necesaria en el ventilador.</p>
    </Modal>
  );
}

type PipeInit = { size?: string; sch?: string; wall?: number; material?: string; flStd?: string; rating?: number; flType?: string };
function PipingDialog({ pk: pk0, norm: norm0, init, edit, onClose }: { pk: string; norm: 'ASME' | 'EN'; init?: PipeInit; edit?: { pid: string; spec: PipeSpec; occ?: string }; onClose: () => void }) {
  const E = edit?.spec;
  const s = useStore();
  const [kind, setKind] = useState<PipeKind>(pk0 as PipeKind);
  const [norm, setNorm] = useState<'ASME' | 'EN'>(norm0);
  const [flStd, setFlStd] = useState<FlangeStd>((init?.flStd as FlangeStd) ?? (norm0 === 'EN' ? 'EN1092' : 'B16.5'));
  const [rating, setRating] = useState<number>(init?.rating ?? (norm0 === 'EN' ? 16 : 150));
  const [flType, setFlType] = useState<string>(init?.flType ?? (norm0 === 'EN' ? '11' : 'WN'));
  const sizeList = (): string[] => {
    if (kind === 'flange') {
      if (flStd === 'EN1092') return enSizes(rating).map(String);
      if (flStd === 'B16.5') return b165Sizes(rating);
      return (B1647_TABLES[flStd === 'B16.47A' ? 'A' : 'B'][rating] ?? []).map((r) => r[0]);
    }
    if (kind === 'coupling') return norm === 'ASME' ? Object.keys(B1611) : Object.keys(B1611).map((n) => String(NPS_DN[n]));
    if (kind === 'pipe') return norm === 'ASME' ? ASME_SIZES : EN_DN.map(String);
    const fitSizes = FITTING_NPS.filter((n) => kind !== 'reducer' || REDUCER_H[n]).filter((n) => kind !== 'rtee' || reducedOptions(n).length).filter((n) => kind !== 'stub' || B169[n][5]);
    return norm === 'ASME' ? fitSizes : fitSizes.map((n) => NPS_DN[n]).filter((dn) => EN_OD[dn]).map(String);
  };
  const sizes = sizeList();
  const defSize = sizes.find((x) => x === '4' || x === '100') ?? sizes[Math.min(8, sizes.length - 1)] ?? '';
  const [size, setSize] = useState<string>(init?.size ?? defSize);
  const sz = sizes.includes(size) ? size : defSize;
  const npsBig = norm === 'ASME' ? sz : DN_NPS[Number(sz)] ?? '';
  const size2List = (kind === 'rtee' || kind === 'reducer') ? reducedOptions(npsBig).map((n) => (norm === 'ASME' ? n : String(NPS_DN[n]))).filter((x) => norm === 'ASME' || EN_OD[Number(x)]) : [];
  const [size2, setSize2] = useState(E?.size2 ?? '');
  const sz2 = size2List.includes(size2) ? size2 : size2List[0] ?? '';
  const schs = norm === 'ASME' && ASME_PIPE[norm === 'ASME' ? sz : npsBig] ? Object.keys(ASME_PIPE[sz]?.[1] ?? {}) : [];
  const [sch, setSch] = useState(init?.sch ?? 'STD');
  const schV = schs.includes(sch) ? sch : schs.includes('STD') ? 'STD' : schs[0] ?? 'STD';
  const enW = norm === 'EN' ? enWalls(EN_OD[Number(sz)] ?? 0) : [];
  const [wall, setWall] = useState(init?.wall ?? 0);
  const wallV = enW.includes(wall) ? wall : (EN_S[Number(sz)] ?? enW[0] ?? 0);
  const [len, setLen] = useState(E?.length ?? 6000);
  const [elbow, setElbow] = useState<'LR' | 'SR' | '3D' | '5D'>(E?.elbow ?? (norm0 === 'EN' ? '3D' : 'LR'));
  const [angle, setAngle] = useState<45 | 90 | 180>(E?.angle ?? 90);
  const [ecc, setEcc] = useState(E?.ecc ?? false);
  const [cls, setCls] = useState<3000 | 6000>(E?.cls ?? 3000);
  const [sw, setSw] = useState(E?.sw ?? false);
  const [half, setHalf] = useState(E?.half ?? false);
  const [facing, setFacing] = useState<'RF' | 'FF'>(E?.facing ?? 'RF');
  const [stubShort, setStubShort] = useState(E?.kind === 'stub' ? E.length === 1 : false);
  const use = kind === 'pipe' ? 'pipe' : kind === 'flange' ? 'flange' : 'fitting';
  const mats = PIPE_MATERIALS.filter((m) => m.std === norm && m.use.includes(use));
  const [mat, setMat] = useState(init?.material ?? '');
  const matV = mats.some((m) => m.name === mat) ? mat : mats[0]?.name ?? 'Acero S275JR';
  const ratings = flStd === 'EN1092' ? Object.keys(EN_PN).map(Number) : flStd === 'B16.5' ? B165_CLASSES : Object.keys(B1647_TABLES[flStd === 'B16.47A' ? 'A' : 'B']).map(Number);
  const types: [string, string][] = flStd === 'EN1092' ? Object.entries(EN_TYPES) : [['WN', 'Cuello para soldar (WN)'], ['SO', 'Deslizante (SO)'], ['BL', 'Ciega (BL)'], ...(flStd === 'B16.5' ? [['LJ', 'Loca (LJ)'], ['SW', 'Socket weld (SW)'], ['TH', 'Roscada (TH)']] as [string, string][] : [])];
  const spec: PipeSpec = {
    kind, norm, size: sz, size2: sz2, sch: schV, wall: wallV, length: kind === 'stub' ? (stubShort ? 1 : 0) : len, flStd, rating, flType, facing,
    elbow, angle, ecc, cls, sw, half, material: matV,
  };
  let info = '', err = '';
  try {
    const D = od(spec, sz), t = wallOf(spec, sz);
    if (kind === 'flange') { const fd = flangeDims(spec); if (!fd) throw new Error('No existe en la norma'); info = `Ø${fd.D} · espesor ${fd.tf} · ${fd.n} × ${fd.bolt} en Ø${fd.bc} (taladros Ø${fd.hole}) · cara Ø${fd.rf}`; }
    else if (kind === 'coupling') info = `Para tubo Ø${od({ norm: 'ASME' }, npsBig)}`;
    else info = `Ø${D} × ${t} mm`;
  } catch (e) { err = (e as Error).message; }
  const create = (place: boolean) => {
    try {
      const doc = makePipePart(spec);
      const FR: Record<string, string> = { '1/2': '½', '1/4': '¼', '3/4': '¾', '1/8': '⅛', '3/8': '⅜' };
      const fn = doc.iProperties.partNumber.replace(/(\d)\/(\d)/g, (m) => FR[m] ?? m.replace('/', '-')).replace(/-(?=[½¼¾⅛⅜])/g, '').replace(/"/g, 'in').replace(/[\\/:*?<>|]+/g, '_') + '.i3p';
      if (place && s.kind === 'assembly') {
        const existing = s.docs.find((d) => d.fileName === fn);
        const pid = existing?.id ?? s.addDocument('part', doc, fn, false);
        onClose(); asmActions.startPlace(pid);
      } else { s.addDocument('part', doc, fn); onClose(); }
    } catch (e) { s.notify((e as Error).message, 'error'); }
  };
  const kinds: [PipeKind, string][] = Object.entries(PIPE_KINDS).filter(([k]) => norm === 'ASME' || k !== 'stub') as [PipeKind, string][];
  return (
    <Modal title={edit ? `Editar · ${useStore.getState().docs.find((d) => d.id === edit.pid)?.fileName ?? 'tubería'}` : 'Tubería · Centro de contenido'} onClose={onClose} wide>
      <div className="cc">
        <div className="cc-tree">
          <div style={{ padding: '4px 6px 8px' }}><Seg value={norm} onChange={(v) => { setNorm(v); setFlStd(v === 'EN' ? 'EN1092' : 'B16.5'); setRating(v === 'EN' ? 16 : 150); setFlType(v === 'EN' ? '11' : 'WN'); setElbow(v === 'EN' ? '3D' : 'LR'); }} options={[['ASME', 'ASME'], ['EN', 'EN']]} /></div>
          {kinds.map(([k, n]) => <button key={k} className={`cc-item ${k === kind ? 'on' : ''}`} onClick={() => setKind(k)}><span>{n}</span></button>)}
        </div>
        <div className="cc-form">
          <div className="psec-title">{PIPE_KINDS[kind]} · {kind === 'pipe' ? (norm === 'ASME' ? 'ASME B36.10M / B36.19M' : 'EN 10220 / EN 10216') : kind === 'flange' ? (flStd === 'EN1092' ? 'EN 1092-1' : ({ 'B16.5': 'ASME B16.5', 'B16.47A': 'ASME B16.47 Serie A', 'B16.47B': 'ASME B16.47 Serie B' } as Record<string, string>)[flStd]) : kind === 'coupling' ? 'ASME B16.11' : norm === 'ASME' ? 'ASME B16.9' : 'EN 10253'}</div>
          {kind === 'flange' && (<>
            {norm === 'ASME' && <Row label="Norma"><select value={flStd} onChange={(e) => { const v = e.target.value as FlangeStd; setFlStd(v); setRating(v === 'B16.47B' ? 150 : 150); if (v !== 'B16.5' && !['WN', 'BL'].includes(flType)) setFlType('WN'); }}><option value="B16.5">B16.5 (½"–24")</option><option value="B16.47A">B16.47 Serie A (26"–60")</option><option value="B16.47B">B16.47 Serie B (26"–60")</option></select></Row>}
            <Row label={flStd === 'EN1092' ? 'PN' : 'Clase'}><select value={rating} onChange={(e) => setRating(Number(e.target.value))}>{ratings.map((r) => <option key={r} value={r}>{flStd === 'EN1092' ? `PN ${r}` : `${r} lb`}</option>)}</select></Row>
            <Row label="Tipo"><select value={flType} onChange={(e) => setFlType(e.target.value)}>{types.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Row>
            <Row label="Cara"><Seg value={facing} onChange={setFacing} options={[['RF', flStd === 'EN1092' ? 'Realzada (B1)' : 'Realzada (RF)'], ['FF', 'Plana (FF / A)']]} /></Row>
          </>)}
          <Row label={norm === 'ASME' ? 'NPS' : 'DN'}><select value={sz} onChange={(e) => setSize(e.target.value)}>{sizes.map((x) => <option key={x} value={x}>{norm === 'ASME' ? `${x}"` : `DN ${x}`}</option>)}</select></Row>
          {size2List.length > 0 && <Row label={kind === 'rtee' ? 'Derivación' : 'Extremo pequeño'}><select value={sz2} onChange={(e) => setSize2(e.target.value)}>{size2List.map((x) => <option key={x} value={x}>{norm === 'ASME' ? `${x}"` : `DN ${x}`}</option>)}</select></Row>}
          {kind !== 'coupling' && !(kind === 'flange' && flType !== 'WN' && flType !== '11' && flType !== 'SW') && (norm === 'ASME'
            ? <Row label="Schedule"><select value={schV} onChange={(e) => setSch(e.target.value)}>{schs.map((x) => <option key={x} value={x}>{x} · {ASME_PIPE[sz]?.[1][x as 'STD']} mm</option>)}</select></Row>
            : <Row label="Espesor"><select value={wallV} onChange={(e) => setWall(Number(e.target.value))}>{enW.map((x) => <option key={x} value={x}>{String(x).replace('.', ',')} mm</option>)}</select></Row>)}
          {kind === 'pipe' && <Row label="Longitud"><input type="number" value={len} min={1} onChange={(e) => setLen(Number(e.target.value))} /><span className="ro" style={{ marginLeft: 6 }}>mm</span></Row>}
          {kind === 'elbow' && (<>
            <Row label="Radio"><select value={elbow} onChange={(e) => setElbow(e.target.value as 'LR')}><option value="LR">Radio largo 1,5D (LR)</option><option value="SR">Radio corto 1D (SR)</option>{norm === 'EN' && <option value="3D">EN 10253 tipo 3D</option>}<option value="5D">Curva 5D</option></select></Row>
            <Row label="Ángulo"><Seg value={String(angle)} onChange={(v) => setAngle(Number(v) as 90)} options={[['45', '45°'], ['90', '90°'], ['180', '180° (retorno)']]} /></Row>
          </>)}
          {kind === 'reducer' && <Row label="Tipo"><Seg value={ecc ? 'e' : 'c'} onChange={(v) => setEcc(v === 'e')} options={[['c', 'Concéntrica'], ['e', 'Excéntrica']]} /></Row>}
          {kind === 'stub' && <Row label="Longitud"><Seg value={stubShort ? 's' : 'l'} onChange={(v) => setStubShort(v === 's')} options={[['l', 'Larga (ASME)'], ['s', 'Corta (MSS)']]} /></Row>}
          {kind === 'coupling' && (<>
            <Row label="Clase"><Seg value={String(cls)} onChange={(v) => setCls(Number(v) as 3000)} options={[['3000', '3000'], ['6000', '6000']]} /></Row>
            <Row label="Unión"><Seg value={sw ? 'sw' : 'th'} onChange={(v) => setSw(v === 'sw')} options={[['th', 'Roscado NPT'], ['sw', 'Socket weld']]} /></Row>
            <Row label="Forma"><Seg value={half ? 'h' : 'f'} onChange={(v) => setHalf(v === 'h')} options={[['f', 'Manguito'], ['h', 'Medio manguito']]} /></Row>
          </>)}
          <Row label="Material"><select value={matV} onChange={(e) => setMat(e.target.value)}>{mats.map((m) => <option key={m.name}>{m.name}</option>)}</select></Row>
          {err ? <Err text={err} /> : <div className="pick-info">{info}</div>}
          <p className="phelp">Se crea una pieza paramétrica con sus eProperties (designación, norma y material) para la lista de materiales. En un ensamblaje se coloca y se restringe con Insertar en las caras de los extremos.</p>
          {edit?.occ && <RotateBox occ={edit.occ} />}
          <div className="modal-btns"><span className="grow" /><button className="btn" onClick={onClose}>Cerrar</button>
            {edit ? <button className="btn primary" disabled={!!err} onClick={() => { try { const nd = makePipePart(spec); s.editPartDoc(edit.pid, nd); asmActions.renameGenerated(edit.pid, nd); onClose(); s.notify(`Actualizada: ${nd.iProperties.description}`); } catch (e) { s.notify((e as Error).message, 'error'); } }}>Actualizar pieza</button> : <>
            <button className="btn" disabled={!!err} onClick={() => create(false)}>Abrir como pieza</button>
            {s.kind === 'assembly' && <button className="btn primary" disabled={!!err} onClick={() => create(true)}>Colocar</button>}</>}
          </div>
        </div>
      </div>
    </Modal>
  );
}

function DriveDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const joints = s.asm.joints.filter((j) => j.type === 'rot' || j.type === 'slider' || j.type === 'path');
  const [jid, setJid] = useState(joints.find((j) => j.id === s.selItem)?.id ?? joints[0]?.id ?? '');
  const j = joints.find((x) => x.id === jid);
  const [from, setFrom] = useState(0), [to, setTo] = useState(j?.type === 'slider' ? 50 : j?.type === 'path' && j.a.seg ? Math.round(pathLength(j.a.seg)) : 360), [steps, setSteps] = useState(60);
  const [busy, setBusy] = useState(false);
  return (
    <Modal title="Conducir unión" onClose={onClose}>
      {!joints.length ? <p className="phelp">Crea antes una unión de rotación o corredera, o una restricción de trayectoria (Ensamblar › Restringir / Unión).</p> : (<>
        <Row label="Unión"><select value={jid} onChange={(e) => setJid(e.target.value)}>{joints.map((x) => <option key={x.id} value={x.id}>{x.name} ({JOINT_NAMES[x.type]})</option>)}</select></Row>
        <Row label="Desde"><input type="number" value={from} onChange={(e) => setFrom(Number(e.target.value))} /><span className="ro" style={{ marginLeft: 6 }}>{j?.type === 'rot' ? '°' : 'mm'}{j?.type === 'path' && j.a.seg ? ` (trayectoria de ${fmt(pathLength(j.a.seg), 0)} mm)` : ''}</span></Row>
        <Row label="Hasta"><input type="number" value={to} onChange={(e) => setTo(Number(e.target.value))} /></Row>
        <Row label="Pasos"><input type="number" value={steps} min={2} max={720} onChange={(e) => setSteps(Math.max(2, Number(e.target.value)))} /></Row>
        <p className="phelp">Mueve el mecanismo resolviendo todas las restricciones en cada paso. Al terminar vuelve a la posición inicial.</p>
      </>)}
      <div className="modal-btns"><span className="grow" />
        <button className="btn primary" disabled={!j || busy} onClick={async () => { setBusy(true); const base = s.asm; await asmActions.drive(jid, from, to, steps, 30); useStore.setState({ asm: base }); setBusy(false); }}>{busy ? 'Reproduciendo…' : 'Reproducir'}</button>
        <button className="btn" onClick={onClose}>Cerrar</button>
      </div>
    </Modal>
  );
}

function ReplaceDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const o = s.asm.occurrences.find((x) => x.id === s.selItem);
  const parts = s.docs.filter((d) => d.kind === 'part' && d.id !== o?.part);
  const [pid, setPid] = useState(parts[0]?.id ?? '');
  const [all, setAll] = useState(false);
  return (
    <Modal title="Sustituir componente" onClose={onClose}>
      {!o ? <p className="phelp">Selecciona antes un componente.</p> : (<>
        <Row label="Componente"><span className="ro">{o.name}</span></Row>
        <Row label="Sustituir por"><select value={pid} onChange={(e) => setPid(e.target.value)}>{parts.map((d) => <option key={d.id} value={d.id}>{d.fileName}</option>)}</select></Row>
        {!parts.length && <Err text="Abre antes la pieza nueva (Archivo › Abrir) o créala" />}
        <label className="check"><input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />Sustituir todas las apariciones</label>
      </>)}
      <div className="modal-btns"><span className="grow" /><button className="btn" onClick={onClose}>Cancelar</button>
        <button className="btn primary" disabled={!o || !pid} onClick={() => { asmActions.replaceComponent(o!.id, pid, all); onClose(); }}>Aceptar</button></div>
    </Modal>
  );
}

function ViewRepDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const [name, setName] = useState(`Vista${(s.asm.viewReps?.length ?? 0) + 1}`);
  return (
    <Modal title="Representaciones de vista" onClose={onClose}>
      <p className="phelp">Guarda qué componentes están ocultos (clic derecho › Ocultar en el navegador) y recupéralo después.</p>
      <div className="vr-list">
        <button className="btn wide" onClick={() => s.commitAsm((a) => { for (const o of a.occurrences) o.hidden = false; })}>Principal (mostrar todo)</button>
        {(s.asm.viewReps ?? []).map((r) => (
          <div key={r.id} className="vr-row">
            <button className="btn wide" onClick={() => asmActions.applyViewRep(r.id)}>{r.name} <span className="ro">· {r.hidden.length} ocultos</span></button>
            <button className="btn icon" title="Eliminar" onClick={() => s.commitAsm((a) => { a.viewReps = (a.viewReps ?? []).filter((x) => x.id !== r.id); })}><Icon name="trash" size={14} /></button>
          </div>
        ))}
      </div>
      <Row label="Nueva"><input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.stopPropagation()} /></Row>
      <div className="modal-btns"><span className="grow" /><button className="btn primary" onClick={() => { asmActions.saveViewRep(name); setName(`Vista${(s.asm.viewReps?.length ?? 0) + 2}`); }}>Guardar la actual</button><button className="btn" onClick={onClose}>Cerrar</button></div>
    </Modal>
  );
}

function ModelStateDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const [name, setName] = useState(`Estado${(s.asm.modelStates?.length ?? 0) + 1}`);
  const act = s.asm.activeState;
  const nSup = [...s.asm.occurrences, ...s.asm.frames, ...s.asm.welds, ...s.asm.bolts].filter((x) => x.suppressed).length;
  return (
    <Modal title="Estados de modelo" onClose={onClose}>
      <p className="phelp">Variantes del ensamblaje: componentes, barras, cordones y tornillos suprimidos (clic derecho › Suprimir) y posición de los componentes libres. Ahora hay {nSup} elementos suprimidos.</p>
      <div className="vr-list">
        <button className={`btn wide ${!act ? 'primary' : ''}`} onClick={() => asmActions.applyModelState(null)}>Principal (todo activo)</button>
        {(s.asm.modelStates ?? []).map((r) => (
          <div key={r.id} className="vr-row">
            <button className={`btn wide ${act === r.id ? 'primary' : ''}`} onClick={() => asmActions.applyModelState(r.id)}>{r.name} <span className="ro">· {r.suppressed.length} suprimidos</span></button>
            <button className="btn icon" title="Actualizar con lo actual" onClick={() => s.commitAsm((a) => { const t = a.modelStates!.find((x) => x.id === r.id)!; t.suppressed = [...a.occurrences, ...a.frames, ...a.welds, ...a.bolts].filter((x) => x.suppressed).map((x) => x.id); })}><Icon name="save" size={14} /></button>
            <button className="btn icon" title="Eliminar" onClick={() => s.commitAsm((a) => { a.modelStates = (a.modelStates ?? []).filter((x) => x.id !== r.id); if (a.activeState === r.id) a.activeState = undefined; })}><Icon name="trash" size={14} /></button>
          </div>
        ))}
      </div>
      <Row label="Nuevo"><input value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.stopPropagation()} /></Row>
      <div className="modal-btns"><span className="grow" /><button className="btn primary" onClick={() => { asmActions.saveModelState(name); setName(`Estado${(s.asm.modelStates?.length ?? 0) + 2}`); }}>Guardar el actual</button><button className="btn" onClick={onClose}>Cerrar</button></div>
    </Modal>
  );
}

function BomDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const [view, setView] = useState<'struct' | 'parts' | 'system'>('struct');
  const all = bomRows(s, s.asm);
  const hasSys = s.asm.occurrences.some((o) => o.system);
  // por sistema: cabecera por sistema y, debajo, sus piezas con su cantidad
  const bySystem = (): BomRow[] => {
    const parts = bomPartsOnly(all).filter((r) => r.kind === 'part');
    const pnOf = (pid: string) => { const d = s.docData(pid) as PartDoc | null; return d?.iProperties.partNumber || s.docs.find((x) => x.id === pid)?.fileName || 'Pieza'; };
    const out: BomRow[] = []; const sys = [...new Set(s.asm.occurrences.map((o) => o.system ?? ''))].sort((a, b) => (a ? a.localeCompare(b) : 1));
    for (const name of sys) {
      const cnt = new Map<string, number>(); for (const o of s.asm.occurrences) if (!o.suppressed && (o.system ?? '') === name) cnt.set(pnOf(o.part), (cnt.get(pnOf(o.part)) ?? 0) + 1);
      const items = [...cnt].map(([pn, q]) => { const r = parts.find((x) => x.pn === pn); return { kind: 'part' as const, qty: q, pn, desc: r?.desc ?? '', material: r?.material ?? '', mass: r ? r.mass / Math.max(1, r.qty) : 0, level: 1 }; });
      out.push({ kind: 'asm', qty: 1, pn: name || 'Sin sistema', desc: `${items.reduce((a, r) => a + r.qty, 0)} componentes`, material: '', mass: items.reduce((a, r) => a + r.mass * r.qty, 0), level: 0 }, ...items);
    }
    return out;
  };
  const rows = view === 'parts' ? bomPartsOnly(all) : view === 'system' ? bySystem() : all;
  const total = bomTotal(all);
  const cut = rows.filter((r) => r.kind === 'member');
  const unitMass = (r: BomRow) => (r.kind === 'part' || r.kind === 'asm' ? r.mass : r.qty ? r.mass / r.qty : r.mass);
  const totMass = (r: BomRow) => (r.kind === 'part' || r.kind === 'asm' ? r.mass * r.qty : r.mass);
  const posOf = (r: BomRow, i: number) => (view === 'struct' && r.pos ? r.pos : String(i + 1));
  const toXls = () => {
    const head = ['Pos.', 'Nivel', 'Cant.', 'Nº de pieza / designación', 'Descripción', 'Material', 'Masa unit. (kg)', 'Masa total (kg)', 'Longitud (mm)'];
    const data = rows.map((r, i) => [posOf(r, i), r.level ?? '', r.qty, `${'   '.repeat(r.level ?? 0)}${r.pn}`, r.desc, r.material, r.mass ? +unitMass(r).toFixed(3) : '', r.mass ? +totMass(r).toFixed(3) : '', r.length ? +r.length.toFixed(1) : '']);
    const sheets: Sheet[] = [{ name: view === 'parts' ? 'Solo piezas' : view === 'system' ? 'Por sistema' : 'Estructurada', rows: [head, ...data, ['', '', '', 'TOTAL', '', '', '', +total.toFixed(2), '']], bold: [0, data.length + 1] }];
    if (cut.length) sheets.push({ name: 'Lista de corte', rows: [['Perfil', 'Cant.', 'Longitud (mm)', 'Corte', 'Material', 'Masa (kg)'], ...cut.map((r) => [r.pn, r.qty, r.length ?? '', r.desc.replace(/^L = [^·]*·?\s*/, ''), r.material, +r.mass.toFixed(2)])] });
    downloadXlsx(sheets, `${s.asm.iProperties.partNumber}-LM`);
  };
  return (
    <Modal title={`Lista de materiales — ${s.asm.iProperties.partNumber}`} onClose={onClose} xwide>
      <Row label="Vista"><Seg value={view} onChange={setView} options={hasSys ? [['struct', 'Estructurada (por niveles)'], ['parts', 'Solo piezas'], ['system', 'Por sistema']] : [['struct', 'Estructurada (por niveles)'], ['parts', 'Solo piezas']]} /></Row>
      <table className="ptable bom">
        <thead><tr><th>Pos.</th><th>Cant.</th><th>Nº de pieza / designación</th><th>Descripción</th><th>Material</th><th className="num">Masa (kg)</th></tr></thead>
        <tbody>{rows.map((r, i) => (
          <tr key={i} className={`k-${r.kind}`}><td>{posOf(r, i)}</td><td>{r.qty}</td><td style={{ paddingLeft: 6 + 16 * (view !== 'parts' ? r.level ?? 0 : 0) }}>{r.kind === 'asm' ? <b>{r.pn}</b> : r.pn}</td><td>{r.desc}</td><td>{r.material}</td><td className="num">{r.mass ? fmt(totMass(r), 2) : ''}</td></tr>
        ))}</tbody>
        <tfoot><tr><td colSpan={5}>Total</td><td className="num"><b>{fmt(total, 2)}</b></td></tr></tfoot>
      </table>
      {cut.length > 0 && <p className="phelp">Barras de estructura: {cut.reduce((a, r) => a + r.qty, 0)} cortes · {fmt(cut.reduce((a, r) => a + (r.length ?? 0) * r.qty, 0) / 1000, 2)} m de perfil.</p>}
      <div className="modal-btns"><span className="grow" />
        <button className="btn" onClick={() => saveText('\ufeff' + bomCsv(rows), `${s.asm.iProperties.partNumber}-LM.csv`, 'CSV', '.csv', 'text/csv')}>Exportar CSV</button>
        <button className="btn" onClick={toXls}>Exportar Excel</button>
        <button className="btn primary" onClick={onClose}>Cerrar</button>
      </div>
    </Modal>
  );
}

const SHEET_STYLES = REC_STYLES;

function SheetStyleDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const [st, setSt] = useState<{ t: string; r: string; k: string; gap?: string }>(() => ({ ...(s.doc.sheet ?? { t: '2 mm', r: '2.5 mm', k: String(K_DEFAULT) }) }));
  const ev = useEval();
  const num = (x: string) => { try { return ev(x); } catch { return NaN; } };
  const tN = num(st.t), rN = num(st.r), rRec = tN > 0 ? recR(tN) : NaN, kRec = tN > 0 ? recK(rRec, tN) : NaN;
  const c = (n: number) => String(n).replace('.', ',');
  /** al cambiar el espesor, el radio pasa al recomendado (DIN 6935); K no se toca */
  const setT = (v: string) => { const t = num(v); setSt({ ...st, t: v, r: t > 0 ? `${recR(t)} mm` : st.r }); };
  return (
    <Modal title="Estilo de chapa" onClose={onClose}>
      <Row label="Espesor t"><Expr value={st.t} live onCommit={setT} /></Row>
      <Row label="Radio plegado"><Expr value={st.r} live onCommit={(v) => setSt({ ...st, r: v })} /></Row>
      <Row label="Factor K"><Expr value={st.k} unit="ul" live onCommit={(v) => setSt({ ...st, k: v })} /></Row>
      <Row label="Desahogo de esquina"><select value={st.gap === '-1' ? 'none' : 'gap'} onChange={(e) => setSt({ ...st, gap: e.target.value === 'none' ? '-1' : '0.5 mm' })}><option value="gap">Recortar pliegues + holgura</option><option value="none">Sin desahogo</option></select>
        {st.gap !== '-1' && <Expr value={st.gap ?? '0.5 mm'} live onCommit={(v) => setSt({ ...st, gap: v })} />}</Row>
      {tN > 0 && <div className="ai-row" style={{ gap: 8, margin: '2px 0 6px' }}><span className="phelp" style={{ margin: 0 }}>Recomendado para t = {c(tN)}: <b>R {c(rRec)}</b> (DIN 6935) · <b>K {c(kRec)}</b></span><span className="grow" />
        <button className="btn" onClick={() => setSt({ ...st, r: `${rRec} mm`, k: String(kRec) })}>Usar recomendados</button><button className="btn" title="K por defecto" style={{ whiteSpace: "nowrap" }} onClick={() => setSt({ ...st, k: String(K_DEFAULT) })}>K = {c(K_DEFAULT)}</button></div>}
      {rN > 0 && tN > 0 && rN < rRec - 1e-6 && <p className="phelp" style={{ color: '#c0392b', margin: '0 0 6px' }}>R menor que el mínimo DIN 6935 para t = {c(tN)} ({c(rRec)} mm): riesgo de grieta en acero S235.</p>}
      <details><summary className="phelp" style={{ cursor: 'pointer' }}>Tabla de valores recomendados</summary>
        <table className="ptable" style={{ fontSize: 12, margin: '4px 0' }}><thead><tr><th>t</th><th>R mín. (DIN 6935)</th><th>K (DIN 6935)</th><th /></tr></thead>
          <tbody>{REC_THK.map((t) => { const r = recR(t), k = recK(r, t); return <tr key={t}><td>{c(t)}</td><td>{c(r)}</td><td>{c(k)}</td><td><button className="btn" style={{ padding: '0 6px' }} onClick={() => setSt({ ...st, t: `${t} mm`, r: `${r} mm`, k: String(k) })}>Usar</button></td></tr>; })}</tbody></table></details>
      <p className="phelp">R: radio interior de plegado. K: posición de la fibra neutra (fracción de t desde la cara interior). Longitud del pliegue = θ·(R + K·t). K por defecto {c(K_DEFAULT)}; DIN 6935: K = (0,65 + 0,5·log(R/t))/2, 0,5 si R/t ≥ 5. Para acero S235; inox y aluminio duro necesitan más radio. El dato bueno es el del taller (pieza de prueba).<br />Desahogo de esquina: cuando dos pestañas nacen en aristas contiguas, cada una se recorta en la esquina R + t + holgura para que los pliegues no se pisen (también en el desarrollo).</p>
      <div className="psec-title">Biblioteca de estilos</div>
      <div className="chips">
        {[...SHEET_STYLES, ...(s.libs.sheetStyles ?? [])].map((x) => <button key={x.name} className="chip" title={`t ${x.t} · R ${x.r} · K ${x.k}`} onClick={() => setSt({ t: x.t, r: x.r, k: x.k })}>{x.name}</button>)}
      </div>
      <div className="modal-btns">
        <button className="btn" onClick={() => { const n = prompt('Nombre del estilo (p. ej. Galvanizado 1 mm):', `Chapa ${st.t}`); if (n) useStore.setState({ libs: { ...s.libs, sheetStyles: [...(s.libs.sheetStyles ?? []).filter((x) => x.name !== n), { name: n, ...st }] } }); }}>Guardar en la biblioteca</button>
        <span className="grow" />
        <button className="btn primary" onClick={() => { s.commit((d) => { d.sheet = st; }); onClose(); }}>Aceptar</button><button className="btn" onClick={onClose}>Cancelar</button>
      </div>
    </Modal>
  );
}

function MeshFitDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const refs = s.doc.features.filter((f) => f.type === 'meshref' && !f.suppressed) as Extract<Feature, { type: 'meshref' }>[];
  const [kind, setKind] = useState<'auto' | 'plane' | 'cyl' | 'sphere'>('auto');
  const [tol, setTol] = useState(8);
  const sel = s.meshSel;
  useEffect(() => { if (refs.length) s.set({ tool: 'meshPick' }); return () => { const t = useStore.getState(); if (t.tool === 'meshPick') t.set({ tool: null }); useStore.setState({ meshSel: null }); }; }, [refs.length]);
  useEffect(() => { (window as unknown as { __meshFitOpt: unknown }).__meshFitOpt = { kind, tol }; }, [kind, tol]);
  const importMesh = () => {
    const i = document.createElement('input'); i.type = 'file'; i.accept = '.stl,.obj';
    i.onchange = async () => {
      const fl = i.files?.[0]; if (!fl) return;
      try {
        const P = parseMesh(await fl.arrayBuffer(), fl.name);
        if (P.length / 9 > 300000) { s.notify('Malla demasiado grande (más de 300 000 triángulos): simplifícala antes', 'error'); return; }
        s.commit((d) => { d.features.push({ id: uid('f'), name: fl.name.replace(/\.[^.]+$/, ''), type: 'meshref', fileName: fl.name, data: toB64(P) }); });
        s.notify(`Malla importada: ${(P.length / 9).toLocaleString('es-ES')} triángulos`);
      } catch (e) { s.notify((e as Error).message, 'error'); }
    };
    i.click();
  };
  const create = () => {
    if (!sel?.fit) return;
    const fit = sel.fit;
    s.commit((d) => { d.features.push({ id: uid('f'), name: `${fitLabel(fit)}`, type: 'meshface', fit }); });
    useStore.setState({ meshSel: null });
  };
  return (
    <Modal title="Ajustar cara de malla" onClose={onClose}>
      <Row label="Mallas"><span>{refs.length ? refs.map((r) => r.name).join(', ') : 'ninguna'}</span><span className="grow" /><button className="btn" onClick={importMesh}>Importar STL / OBJ…</button></Row>
      <Row label="Ajustar a"><Seg value={kind} onChange={setKind} options={[['auto', 'Automático'], ['plane', 'Plano'], ['cyl', 'Cilindro'], ['sphere', 'Esfera']]} /></Row>
      <Row label="Tolerancia de zona"><input className="num" type="number" min={1} max={45} value={tol} onChange={(e) => setTol(Math.max(1, Math.min(45, parseFloat(e.target.value) || 8)))} /> °</Row>
      <div className="pick-info">{!refs.length ? 'Importa una malla (escaneo, STL de otro programa…)' : sel?.err ? sel.err : sel?.fit ? `${fitLabel(sel.fit)} · ${sel.tris.length} triángulos · error medio ${sel.fit.rms.toFixed(3)} mm` : 'Clic sobre la malla: se elige la zona lisa alrededor (hasta las aristas vivas)'}</div>
      <p className="phelp">La cara ajustada queda como superficie: con Coser, Parche, Esculpir o Engrosar se reconstruye la pieza a partir del escaneo.</p>
      <div className="modal-btns"><span className="grow" /><button className="btn primary" disabled={!sel?.fit} onClick={create}>Crear cara</button><button className="btn" onClick={onClose}>Cerrar</button></div>
    </Modal>
  );
}

function SimplifyDialog({ onClose }: { onClose: () => void }) {
  const [mode, setMode] = useState<'bbox' | 'cyl' | 'holes'>('bbox');
  const [axis, setAxis] = useState<'X' | 'Y' | 'Z'>('Z');
  const [hm, setHm] = useState('10 mm');
  return (
    <Modal title="Simplificar" onClose={onClose}>
      <Row label="Resultado"><Seg value={mode} onChange={setMode} options={[['bbox', 'Caja envolvente'], ['cyl', 'Cilindro envolvente'], ['holes', 'Sin taladros pequeños']]} /></Row>
      {mode === 'cyl' && <Row label="Eje"><Seg value={axis} onChange={setAxis} options={[['X', 'X'], ['Y', 'Y'], ['Z', 'Z']]} /></Row>}
      {mode === 'holes' && <Row label="Diámetro máx."><Expr value={hm} onCommit={setHm} /></Row>}
      <p className="phelp">Crea una pieza nueva (derivada) más ligera para ensamblajes grandes, implantaciones o intercambio: la envolvente de la pieza o la pieza sin los taladros de diámetro menor o igual al indicado.</p>
      <div className="modal-btns"><span className="grow" /><button className="btn primary" onClick={() => { partActions.makeSimplified(mode, axis, hm); onClose(); }}>Crear pieza</button><button className="btn" onClick={onClose}>Cancelar</button></div>
    </Modal>
  );
}

function UcsDialog({ onClose }: { onClose: () => void }) {
  const ev = useEval();
  const [o, setO] = useState(['0 mm', '0 mm', '0 mm']);
  const [rz, setRz] = useState('0 deg'), [rx, setRx] = useState('0 deg');
  const n = (x: string) => { try { return ev(x); } catch { return NaN; } };
  const ok = [...o, rz, rx].every((x) => isFinite(n(x)));
  return (
    <Modal title="SCU · Sistema de coordenadas de usuario" onClose={onClose}>
      <div className="prow3"><span className="plabel">Origen</span>{[0, 1, 2].map((i) => <Expr key={i} value={o[i]} onCommit={(v) => setO(o.map((x, k) => (k === i ? v : x)))} />)}</div>
      <Row label="Giro sobre Z"><Expr value={rz} unit="deg" onCommit={setRz} /></Row>
      <Row label="Giro sobre X'"><Expr value={rx} unit="deg" onCommit={setRx} /></Row>
      <p className="phelp">Crea el punto de origen, los planos XY, XZ e YZ y los ejes X, Y y Z del SCU como operaciones de trabajo (para bocetos, simetrías y patrones).</p>
      <div className="modal-btns"><span className="grow" /><button className="btn primary" disabled={!ok} onClick={() => { partActions.addUcs([n(o[0]), n(o[1]), n(o[2])], n(rz), n(rx)); onClose(); }}>Aceptar</button><button className="btn" onClick={onClose}>Cancelar</button></div>
    </Modal>
  );
}

function FlatDialog({ pid, onClose }: { pid?: string; onClose: () => void }) {
  const s = useStore();
  const [res, setRes] = useState<FlatResult | null>(null);
  const [err, setErr] = useState('');
  // pieza activa o, desde un ensamblaje, la del componente elegido
  const src = (pid ? s.docData(pid) : s.doc) as PartDoc;
  const fname = pid ? s.docs.find((d) => d.id === pid)?.fileName ?? 'pieza.i3p' : s.fileName;
  useEffect(() => {
    setRes(null); setErr('');
    // codos y virolas HVAC: desarrollo propio (tapas, chapas, gajos); el resto, chapa del modelo
    const hs = hvacSpecOf(src as Parameters<typeof hvacSpecOf>[0]);
    const hf = hs ? hvacFlatResult(hs) : null;
    if (hf) { if (hf.paths.length) setRes(hf); else setErr(hf.notes?.join(' · ') ?? 'No desarrollable'); return; }
    cad.flat(src).then(setRes).catch((e) => setErr((e as Error).message));
  }, [src]);
  // toSVGPaths devuelve Y hacia abajo: se invierte para coincidir con las líneas de pliegue
  const polys: P2[][] = res ? res.paths.flatMap((d) => flattenPath(d)).map((pl) => pl.map(([x, y]) => [x, -y] as P2)) : [];
  const bb = bboxOf(polys);
  const pad = 10, W = bb[2] - bb[0] + pad * 2, H = bb[3] - bb[1] + pad * 2;
  const tr = (p: P2) => `${(p[0] - bb[0] + pad).toFixed(2)},${(bb[3] - p[1] + pad).toFixed(2)}`;
  const exportDxf = () => {
    if (!res) return;
    const doc = { layers: [{ name: 'CORTE', color: 7 }, { name: 'PLIEGUE', color: 1, ltype: 'CENTER' as const }, { name: 'TEXTO', color: 3 }, { name: 'MARCADO', color: 5 }],
      lines: [...polys.map((pts) => ({ layer: 'CORTE', pts })), ...res.bends.map((b) => ({ layer: 'PLIEGUE', pts: [b.a, b.b] as P2[] })), ...(res.marks ?? []).map((pts) => ({ layer: 'MARCADO', pts: pts as P2[] }))],
      texts: res.bends.map((b) => { const q = bendTextPos(b.a as P2, b.b as P2, 1.5); return { layer: 'TEXTO', x: q.x, y: q.y, h: 3, text: b.label, rot: q.rot }; }) };
    saveText(writeDxf(doc), fname.replace(/\.[^.]+$/, '-desarrollo.dxf'), 'DXF', '.dxf', 'application/dxf');
  };
  return (
    <Modal title={`Desarrollo de chapa · ${fname.replace(/\.[^.]+$/, '')}`} onClose={onClose} xwide>
      {err ? <Err text={err} /> : !res ? <p className="phelp">Calculando…</p> : (<>
        <div className="flat-view">
          <svg viewBox={`0 0 ${W} ${H}`}>
            {polys.map((p, i) => <polyline key={i} points={p.map(tr).join(' ')} className="ln-vis" />)}
            {(res.marks ?? []).map((p, i) => <polyline key={'m' + i} points={p.map((x) => tr(x as P2)).join(' ')} fill="none" stroke="#1e6fd9" strokeWidth={0.35} />)}
            {res.bends.map((b, i) => { const q = bendTextPos(b.a as P2, b.b as P2, 1.5); const x = q.x - bb[0] + pad, y = bb[3] - q.y + pad; return <g key={i}><polyline points={`${tr(b.a)} ${tr(b.b)}`} className="ln-bend" /><text x={x} y={y} transform={`rotate(${-q.rot} ${x} ${y})`} textAnchor="middle" className="bend-label">{b.label}</text></g>; })}
          </svg>
        </div>
        <p className="phelp">Dimensiones del desarrollo: {fmt(bb[2] - bb[0], 1)} × {fmt(bb[3] - bb[1], 1)} mm · t = {res.t} · R = {res.r} · K = {res.k} · {res.bends.length} pliegue(s){res.marks?.length ? ' · marcas en azul (capa MARCADO)' : ''}.</p>
        {res.notes?.map((n, i) => <p key={i} className="phelp" style={{ color: '#a66a00' }}>⚠ {n}</p>)}
      </>)}
      <div className="modal-btns"><span className="grow" /><button className="btn" disabled={!res} onClick={exportDxf}>Exportar DXF</button><button className="btn primary" onClick={onClose}>Cerrar</button></div>
    </Modal>
  );
}

function NewDocDialog({ onClose, start }: { onClose: () => void; start?: boolean }) {
  const s = useStore();
  const [recentMod, setRecentMod] = useState<typeof import('./session') | null>(null);
  const [recov, setRecov] = useState<{ path: string; name: string; orig: string; modified: number }[]>([]);
  useEffect(() => { if (start) void import('./session').then((m) => { setRecentMod(m); void m.listRecovery().then(setRecov); }); }, [start]);
  const go = (k: Parameters<typeof s.newDocument>[0], sheet?: SheetSize) => { onClose(); s.newDocument(k, sheet); };
  const T = ({ icon, name, desc, k, sheet }: { icon: string; name: string; desc: string; k: Parameters<typeof s.newDocument>[0]; sheet?: SheetSize }) => (
    <button className="tpl" onClick={() => go(k, sheet)}><Icon name={icon} size={34} /><b>{name}</b><span>{desc}</span></button>
  );
  const [tpls, setTpls] = useState<string[]>([]);
  useEffect(() => { void import('../core/fdp').then((m) => m.listTemplates()).then(setTpls); }, []);
  const fromTpl = async (path: string) => {
    onClose();
    try {
      const { readFromFolder } = await import('../core/persist');
      const f = await readFromFolder(path);
      const { recentCtl } = await import('../core/files');
      recentCtl.skip = true; try { await openFile(f); } finally { recentCtl.skip = false; }
      const a = useStore.getState(); const base = f.name.replace(/\.[^.]+$/, ''), ext = f.name.slice(base.length);
      let k = 1; while (a.docs.some((d) => d.fileName === `${base}${k}${ext}`)) k++;
      const fn = `${base}${k}${ext}`;
      useStore.setState({ fileName: fn, dirty: true, docs: a.docs.map((d) => (d.id === a.active ? { ...d, fileName: fn, path: undefined, dirty: true } : d)) });
      a.notify(`Nuevo desde la plantilla ${f.name}`);
    } catch (e) { s.notify((e as Error).message, 'error'); }
  };
  return (
    <Modal title={start ? 'INV3D · ¿Qué quieres hacer?' : 'Crear archivo nuevo'} onClose={onClose} wide>
      {start && (<>
        {recov.length > 0 && (<div className="start-recent start-recov">
          <div className="tpl-sec">Recuperar documentos de una sesión interrumpida</div>
          <div className="muted" style={{ fontSize: 11, margin: '2px 0 4px' }}>Copias con los cambios sin guardar que había en pantalla (carpeta {s.folder.name}/_Recuperacion). Al abrirlas, Ctrl+S las guarda en su sitio.</div>
          {recov.map((r) => (
            <button key={r.path} title={r.path} onClick={() => { onClose(); void recentMod?.openRecovery(r); }}>
              <Icon name={/\.i3a$/i.test(r.name) ? 'assembly' : /\.i3d$/i.test(r.name) ? 'drawing' : 'part'} size={16} />{r.orig} <span className="muted" style={{ marginLeft: 'auto', fontSize: 11 }}>{new Date(r.modified).toLocaleString('es-ES')}</span></button>))}
        </div>)}
        <div className="tpl-sec">Abrir un archivo existente</div>
        <div className="tpl-row">
          <button className="tpl" onClick={() => { onClose(); void openFile().catch((e) => s.notify((e as Error).message, 'error')); }}><Icon name="open" size={34} /><b>Abrir…</b><span>.i3p, .i3a, .i3d, STEP, DXF, DWG… (Ctrl+O)</span></button>
          <button className="tpl" onClick={() => { onClose(); s.open({ kind: 'folder' }); }}><Icon name="folder" size={34} /><b>Carpeta de trabajo</b><span>{s.folder.name ? s.folder.name : 'Elegir carpeta…'}</span></button>
        </div>
        {s.recent.length > 0 && (<div className="start-recent">
          <div className="muted" style={{ fontSize: 11, margin: '2px 0 4px' }}>Recientes</div>
          {s.recent.slice(0, 8).map((r) => (
            <button key={r.path ?? r.name} className="fm-recent" title={r.path ?? r.name} onClick={() => { onClose(); void recentMod?.openRecent(r); }}>
              <Icon name={r.kind === 'i3a' || r.kind === 'assembly' ? 'assembly' : r.kind === 'i3d' || r.kind === 'drawing' ? 'drawing' : 'part'} size={16} />{r.path ?? r.name}</button>))}
        </div>)}
        <div className="tpl-sec" style={{ marginTop: 10 }}>O crear un archivo nuevo</div>
      </>)}
      {tpls.length > 0 && (<>
        <div className="tpl-sec">Plantillas del proyecto {s.project?.name}</div>
        <div className="tpl-row">{tpls.map((t) => { const n = t.split('/').pop()!; return <button key={t} className="tpl" onClick={() => void fromTpl(t)}><Icon name={/\.i3a$/i.test(n) ? 'assembly' : /\.i3d$/i.test(n) ? 'drawing' : 'part'} size={34} /><b>{n}</b><span>{t}</span></button>; })}</div>
      </>)}
      <div className="tpl-sec">Pieza — crear objetos 2D y 3D</div>
      <div className="tpl-row"><T icon="part" name="Normal (mm).i3p" desc="Pieza sólida" k="part" /><T icon="sheetmetal" name="Chapa (mm).i3p" desc="Chapa con pestañas y desarrollo" k="sheet" /></div>
      <div className="tpl-sec">Ensamblaje — ensamblar componentes 2D y 3D</div>
      <div className="tpl-row"><T icon="assembly" name="Normal (mm).i3a" desc="General: HVAC y Mecánica activas" k="assembly" /><T icon="hduct" name="HVAC (mm).i3a" desc="Conductos y equipos; Mecánica desactivada" k="asmHvac" /><T icon="pipe" name="Mecánica (mm).i3a" desc="Tubería, bridas, tornillería; HVAC desactivada" k="asmMech" /><T icon="weldment" name="Soldadura (ISO).i3a" desc="Construcción soldada" k="weldment" /></div>
      <div className="tpl-sec">Dibujo — crear un documento anotado</div>
      <div className="tpl-row tpl-row5">{(['A4', 'A3', 'A2', 'A1', 'A0'] as SheetSize[]).map((z) => <T key={z} icon="drawing" name={`ISO ${z}.i3d`} desc={`${SHEETS[z][0]} × ${SHEETS[z][1]} mm, cajetín y proyección europea`} k="drawing" sheet={z} />)}</div>
      <p className="phelp">La presentación (explosionado y animación) es un modo del ensamblaje: pestaña Presentación.</p>
    </Modal>
  );
}

function DrwViewDialog({ onClose }: { onClose: () => void }) {
  const s = useStore();
  const sources = s.docs.filter((d) => d.kind !== 'drawing');
  const [src, setSrc] = useState(sources[sources.length - 1]?.id ?? '');
  const [dir, setDir] = useState<ViewDir>('front');
  const [scale, setScale] = useState(1);
  const [hidden, setHidden] = useState(true);
  useEffect(() => {
    const d = s.docData(src) as any;
    if (!d) return;
    if (d.format === 'inv3d.assembly') setScale(0.1);
  }, [src]);
  return (
    <Modal title="Vista base" onClose={onClose}>
      <Row label="Documento"><select value={src} onChange={(e) => setSrc(e.target.value)}>{sources.map((d) => <option key={d.id} value={d.id}>{d.fileName}</option>)}</select></Row>
      <Row label="Orientación"><select value={dir} onChange={(e) => setDir(e.target.value as ViewDir)}>{Object.entries(VIEW_NAMES).map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Row>
      <Row label="Escala"><select value={scale} onChange={(e) => setScale(Number(e.target.value))}>{SCALES.map((x) => <option key={x} value={x}>{scaleLabel(x)}</option>)}</select></Row>
      <label className="check"><input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} />Aristas ocultas</label>
      {!sources.length && <Err text="Abre o crea primero una pieza o un ensamblaje" />}
      <div className="modal-btns"><span className="grow" />
        <button className="btn primary" disabled={!src} onClick={() => drwActions.placeBase(src, dir, scale, hidden)}>Colocar</button><button className="btn" onClick={onClose}>Cancelar</button>
      </div>
    </Modal>
  );
}

function ILogicDialog({ onClose }: { onClose: () => void }) {
  const copy = () => { navigator.clipboard?.writeText(ILOGIC_RULE).catch(() => {}); useStore.getState().notify('Regla copiada al portapapeles'); };
  return (
    <Modal title="Exportar un proyecto .ipj a STEP y DWG" onClose={onClose} xwide>
      <ol className="howto">
        <li>En el programa de origen, abre cualquier documento del proyecto y ve a <b>Administrar › iLogic › Agregar regla</b> (o crea una regla externa en el <b>Explorador de iLogic</b>).</li>
        <li>Pega la regla y ejecútala. Recorre el espacio de trabajo del proyecto activo (.ipj) y crea <code>_EXPORT_INV3D</code> con un .stp por pieza y ensamblaje y un .dwg por plano.</li>
        <li>Abre los .stp en INV3D (los ensamblajes se convierten en componentes) y los .dwg con el visor.</li>
      </ol>
      <pre className="code">{ILOGIC_RULE}</pre>
      <div className="modal-btns"><span className="grow" />
        <button className="btn" onClick={() => saveText(ILOGIC_RULE, 'ExportarProyecto_INV3D.iLogicVb', 'Regla iLogic', '.txt', 'text/plain')}>Guardar regla</button>
        <button className="btn" onClick={copy}>Copiar</button><button className="btn primary" onClick={onClose}>Cerrar</button>
      </div>
    </Modal>
  );
}

const SHORTCUTS: [string, string][] = [
  ['S', 'Iniciar boceto 2D'], ['L · C · A · R · P · T', 'Línea, círculo, arco, rectángulo, polígono, texto (en boceto)'], ['D · X', 'Cota y recortar (en boceto)'], ['F8', 'Mostrar u ocultar restricciones'],
  ['Arrastrar', 'En boceto: mueve puntos y curvas respetando las restricciones'], ['Ctrl+clic', 'Selección múltiple en boceto'], ['E · R · H · F', 'Extrusión, revolución, agujero, empalme'],
  ['Esc', 'Cancelar herramienta / terminar boceto'], ['Supr', 'Eliminar selección'], ['Ctrl+Z / Ctrl+Y', 'Deshacer / Rehacer'], ['Ctrl+S · Ctrl+O · Ctrl+N', 'Guardar, abrir, nuevo'],
  ['F6 · Inicio', 'Vista de inicio, ajustar'], ['Ensamblaje: P · J', 'Colocar, restringir'], ['Plano: D', 'Cota'], ['Ratón', 'Izq.: órbita · Central: encuadre · Rueda: zoom · Doble clic en componente: abrir pieza'], ['Ensamblaje · ratón', 'Arrastrar componente libre: moverlo · Der.: órbita'], ['Colocar', 'Clic: soltar · X/Y/Z: girar 90° · Esc: terminar'],
];

export function Modals() {
  const s = useStore();
  const d = s.dialog;
  const close = () => s.set({ dialog: null });
  if (!d || 'draft' in d) return null;
  switch (d.kind) {
    case 'params': return <ParamsDialog onClose={close} />;
    case 'iprops': return <IPropsDialog onClose={close} />;
    case 'project': return <ProjectDialog create={(d as { create?: boolean }).create} onClose={close} />;
    case 'fileinfo': return <FileInfoDialog title={d.title} info={d.info} onClose={close} />;
    case 'place': return <PlaceDialog onClose={close} />;
    case 'content': return <ContentDialog onClose={close} />;
    case 'contentf': return <ContentDialog onClose={close} init={d.fam} size0={d.size} />;
    case 'catx': return <Suspense fallback={null}><CatxDialogL key={JSON.stringify(d)} id={d.id} init={d.init} edit={d.edit} onClose={close} /></Suspense>;
    case 'catxlib': return <Suspense fallback={null}><CatxLibL cat={d.cat} onClose={close} /></Suspense>;
    case 'engcalc': return <Suspense fallback={null}><EngCalcL tab={d.tab} onClose={close} /></Suspense>;
    case 'fastener': return <FastenerDialog onClose={close} />;
    case 'cpattern': return <CompPatternDialog onClose={close} />;
    case 'drive': return <DriveDialog onClose={close} />;
    case 'motion': return <MotionDialog onClose={close} />;
    case 'hvac': return <HvacDialog key={`${(d as { hk: string }).hk}${(d as { shape?: string }).shape ?? ''}${(d as { edit?: { pid: string } }).edit?.pid ?? ''}`} hk={(d as { hk: string }).hk} shape0={(d as { shape?: DuctShape }).shape} init={(d as { init?: { W: number; H: number; D: number; spiral?: boolean } }).init} edit={(d as { edit?: { pid: string; spec: HvacSpec; occ?: string } }).edit} onClose={close} />;
    case 'spiro': return <SpiroDialog key={`${(d as { sk: string }).sk}${(d as { edit?: { pid: string } }).edit?.pid ?? ''}`} sk={(d as { sk: string }).sk} D0={(d as { D?: number }).D} edit={(d as { edit?: { pid: string; spec: SpiroSpec; occ?: string } }).edit} onClose={close} />;
    case 'ductcalc': return <DuctCalcDialog onClose={close} />;
    case 'piping': return <PipingDialog key={JSON.stringify(d)} pk={(d as { pk: string }).pk} norm={(d as { norm: 'ASME' | 'EN' }).norm} init={(d as { init?: PipeInit }).init} edit={(d as { edit?: { pid: string; spec: PipeSpec; occ?: string } }).edit} onClose={close} />;
    case 'ipart': return <IPartDialog onClose={close} />;
    case 'ifeature': return <IFeatureDialog onClose={close} />;
    case 'sketch3d': return <Sketch3dDialog id={(d as { id?: string }).id} onClose={close} />;
    case 'options': return <OptionsDialog onClose={close} />;
    case 'drwstyle': return <DrwStyleDialog onClose={close} />;
    case 'retrieve': return <RetrieveDialog onClose={close} />;
    case 'folder': return <FolderDialog onClose={close} />;
    case 'replace': return <ReplaceDialog onClose={close} />;
    case 'viewreps': return <ViewRepDialog onClose={close} />;
    case 'mstates': return <ModelStateDialog onClose={close} />;
    case 'ductnet': return <DuctNetDialog onClose={close} />;
    case 'pipenet': return <PipeNetDialog onClose={close} />;
    case 'pressure': return <PressureDialog onClose={close} />;
    case 'vessel': return <VesselDialog onClose={close} />;
    case 'framecalc': return <FrameCalcDialog onClose={close} />;
    case 'jointcalc': return <JointCalcDialog onClose={close} />;
    case 'gen': return <GenDialog onClose={close} />;
    case 'fem': return <FemPanel key={(d as { modal?: boolean }).modal ? 'm' : 's'} onClose={close} shape={!!(d as { shape?: boolean }).shape} modal={!!(d as { modal?: boolean }).modal} />;
    case 'dynsim': return <DynSimDialog onClose={close} />;
    case 'packgo': return <PackGoDialog onClose={close} />;
    case 'vault': return <VaultDialog onClose={close} />;
    case 'users': return <UsersDialog onClose={close} />;
    case 'mypw': return <MyPwDialog onClose={close} />;
    case 'tbtpl': return <TbTplDialog onClose={close} />;
    case 'sheettpl': return <SheetTplDialog onClose={close} />;
    case 'epoint': return <EPointPanel onClose={close} />;
    case 'osnap': return <OsnapDialog onClose={close} />;
    case 'projsk': return <ProjSketchDialog onClose={close} />;
    case 'projto': return <ProjToDialog onClose={close} mode={d.mode} />;
    case 'asmaux': return <AsmAuxPanel aux={(s.dialog as any).aux} onClose={close} />;
    case 'auxsketch': return <AuxSketchDialog onClose={close} init={(s.dialog as any).init} />;
    case 'drwviewprops': return <DrwViewPropsDialog key={(d as { view: string }).view} id={(d as { view: string }).view} onClose={close} />;
    case 'occprops': return <OccPropsDialog key={(d as { occ: string }).occ} occ={(d as { occ: string }).occ} onClose={close} />;
    case 'spacemouse': return <SpaceMouseDialog onClose={close} />;
    case 'interf': return <InterfDialog onClose={() => s.set({ dialog: null, interf: null })} />;
    case 'bom': return <BomDialog onClose={close} />;
    case 'sheetstyle': return <SheetStyleDialog onClose={close} />;
    case 'ucs': return <UcsDialog onClose={close} />;
    case 'simplify': return <SimplifyDialog onClose={close} />;
    case 'pmi': return <PX.PmiDialog key={(d as { editId?: string }).editId ?? (d as { pmiKind: string }).pmiKind} kind={(d as unknown as { pmiKind: never }).pmiKind} editId={(d as { editId?: string }).editId} onClose={close} />;
    case 'drf': return <PX.DrfDialog onClose={close} />;
    case 'toolbars': return <ToolbarsDialog onClose={close} />;
    case 'createcomp': return <PX.CreateCompDialog onClose={close} />;
    case 'savenewpart': return <PX.SaveNewPartDialog part={(d as { part: string }).part} occ={(d as { occ: string }).occ} onClose={close} />;
    case 'promote': return <PX.PromoteDialog onClose={close} />;
    case 'toladvisor': return <PX.TolAdvisorDialog onClose={close} />;
    case 'tolstack': return <PX.TolStackDialog onClose={close} />;
    case 'analysis': return <PX.AnalysisDialog onClose={close} />;
    case 'region': return <PX.RegionDialog onClose={close} />;
    case 'limits': return <PX.LimitsDialog onClose={close} />;
    case 'material': return <PX.MaterialDialog onClose={close} />;
    case 'appearance': return <PX.AppearanceDialog onClose={close} />;
    case 'docset': return <PX.DocSetDialog onClose={close} />;
    case 'news': return <PX.NewsDialog onClose={close} />;
    case 'links': return <PX.LinksDialog onClose={close} />;
    case 'addins': return <PX.AddinsDialog onClose={close} />;
    case 'macros': return <PX.MacrosDialog onClose={close} />;
    case 'rules': return <PX.RulesDialog onClose={close} />;
    case 'find': return <PX.FindDialog onClose={close} />;
    case 'purge': return <PX.PurgeDialog onClose={close} />;
    case 'insertobj': return <PX.InsertObjDialog onClose={close} />;
    case 'exportobj': return <PX.ExportObjDialog onClose={close} />;
    case 'structshape': return <PX.StructShapeDialog onClose={close} />;
    case 'cloud': return <PX.CloudDialog onClose={close} />;
    case 'publish': return <PX.PublishDialog onClose={close} />;
    case 'studio': return <PX.StudioDialog onClose={close} />;
    case 'mold': return <PX.MoldDialog onClose={close} />;
    case 'bim': return <PX.BimDialog onClose={close} />;
    case 'print3d': return <PX.Print3dDialog onClose={close} />;
    case 'share': return <PX.ShareDialog onClose={close} />;
    case 'meshfit': return <MeshFitDialog onClose={close} />;
    case 'flat': return <FlatDialog key={(d as { pid?: string }).pid ?? ''} pid={(d as { pid?: string }).pid} onClose={close} />;
    case 'asmcalc': return <Suspense fallback={null}><AsmCalcDialog onClose={close} /></Suspense>;
    case 'spirotee': return <Suspense fallback={null}><SpiroTee occ={(d as { occ: string }).occ} d0={(d as { d0: number }).d0} onClose={close} /></Suspense>;
    case 'spirotake': return <Suspense fallback={null}><SpiroTakeoff onClose={close} /></Suspense>;
    case 'insulate': return <Suspense fallback={null}><InsulateDialog onClose={close} scope={(d as { scope?: string[] }).scope} /></Suspense>;
    case 'segunits': return <Suspense fallback={null}><SegUnitsDialog onClose={close} /></Suspense>;
    case 'fab': return <Suspense fallback={null}><FabDialog onClose={close} tab={(d as { tab?: 'nest' }).tab} /></Suspense>;
    case 'routeto': return <RouteToDialog key={(d as { occ: string }).occ + (d as { ep: string }).ep} occ={(d as { occ: string }).occ} ep={(d as { ep: string }).ep} onClose={close} />;
    case 'firstplace': return <FirstPlaceStep key={(d as { pid: string }).pid} pid={(d as { pid: string }).pid} extras={(d as { extras?: string[] }).extras} onClose={close} />;
    case 'newdoc': return <NewDocDialog key={(d as { start?: boolean }).start ? 's' : 'n'} start={(d as { start?: boolean }).start} onClose={close} />;
    case 'drwview': return <DrwViewDialog onClose={close} />;
    case 'ilogic': return <ILogicDialog onClose={close} />;
    case 'shortcuts': return <KeysDialog onClose={close} />;
    default: return (
      <Modal title="Acerca de INV3D" onClose={close}>
        <p><b>INV3D 0.8</b> · CAD paramétrico libre en el navegador.</p>
        <p className="phelp">Boceto con restricciones geométricas y cotas, pieza y chapa, ensamblaje con restricciones (solver simultáneo), Centro de contenido, estructura (perfiles EN), soldadura (ISO 2553), tornillería (ISO, cálculo EN 1993-1-8), planos con secciones y detalles (ISO, proyección europea) y presentación.</p>
        <p className="phelp">Núcleo OpenCascade (LGPL) vía replicad · visor Three.js · visor DWG LibreDWG (GPL-3.0).</p>
        <div className="modal-btns"><span className="grow" /><button className="btn primary" onClick={close}>Cerrar</button></div>
      </Modal>
    );
  }
}

export type { AsmDoc };
