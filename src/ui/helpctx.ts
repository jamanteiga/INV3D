// Ayuda dinámica: qué tema corresponde a lo que el usuario está haciendo (cuadro abierto, orden activa, modo, pestaña)
import { useStore } from '../core/store';

const D: Record<string, string> = {};
const put = (topic: string, ...keys: string[]) => keys.forEach((k) => { D[k] = topic; });
put('extrude', 'extrude', 'revolve');
put('fillet', 'fillet', 'chamfer', 'shell', 'draft', 'thicken', 'split', 'combine', 'movebody');
put('hole', 'hole', 'thread', 'fastHole');
put('pattern', 'pattern', 'mirror', 'pathpattern', 'skpattern');
put('workfeat', 'workplane', 'workaxis', 'workpoint', 'ucs', 'auxsketch', 'asmwp', 'asmaux');
put('loft', 'loft', 'sweep', 'rib', 'coil');
put('sheetfl', 'sm_face', 'sm_flange', 'sm_contour', 'sm_punch', 'sm_loft', 'sm_roll', 'sm_bend', 'sm_fold', 'sm_seam', 'sm_rip', 'sm_mark');
put('flat', 'sm_unfold', 'sm_refold', 'flat');
put('surface', 'surf_extrude', 'surf_revolve', 'surf_loft', 'surf_patch', 'stitch', 'simplify', 'meshfit', 'ruled', 'surftrim', 'surfextend', 'sculpt', 'replaceface', 'repair', 'ffbox', 'ffface');
put('part', 'derive', 'pmi', 'studio', 'mold', 'print3d', 'bim', 'decal', 'unwrap', 'direct', 'delface', 'finish', 'slot');
put('constrain', 'joint', 'motion', 'drive');
put('struct', 'frame', 'endtreat', 'weld', 'skel', 'gen', 'structshape');
put('fastener', 'bolt', 'fastener');
put('start', 'newdoc');
put('place', 'firstplace', 'place');
put('routeto', 'routeto');
put('params', 'params', 'iprops', 'material', 'appearance', 'docset');
put('files', 'project', 'folder', 'savenewpart', 'fileinfo');
put('helpuse', 'about', 'news');
put('keys', 'shortcuts');
put('bom', 'bom');
put('sheetstyle', 'sheetstyle');
put('calc', 'asmcalc', 'ductcalc');
put('elogic', 'ilogic', 'rules', 'ipart', 'ifeature', 'macros');
put('drwviews', 'drwview', 'drwsection', 'drwdetail', 'drwviewprops');
put('create', 'content', 'createcomp', 'contentf');
put('reps', 'cpattern', 'replace', 'viewreps', 'mstates');
put('interf', 'interf');
put('ductnet', 'ductnet');
put('pressure', 'pipenet', 'pressure', 'vessel');
put('framecalc', 'framecalc', 'jointcalc');
put('drwtb', 'tbtpl', 'sheettpl', 'drwstyle');
put('exchange', 'ifc', 'cloud', 'insertobj', 'exportobj', 'share');
put('epoint', 'epoint', 'epPick', 'epEdge');
put('options', 'options', 'toolbars', 'spacemouse', 'addins');
put('drwdims', 'retrieve', 'tolstack', 'toladvisor', 'promote', 'drf');
put('skdraw', 'osnap', 'sketch3d');
put('skmod', 'projsk', 'projto', 'skop');
put('fem', 'fem');
put('segunits', 'segunits');
put('insulate', 'insulate');
put('spirotake', 'spirotake');
put('pipegen', 'piping');
put('hvacgen', 'hvac');
put('spiro', 'spiro');
put('asm', 'occprops');
put('measure', 'analysis', 'region', 'limits');
const FAB: Record<string, string> = { nest: 'nest', spools: 'spools', draw: 'autodrw', units: 'labels', labels: 'labels', bolts: 'budget', budget: 'budget', status: 'status', rev: 'status' };

const T: Record<string, string> = {};
const tput = (topic: string, ...keys: string[]) => keys.forEach((k) => { T[k] = topic; });
tput('skdraw', 'line', 'rect', 'circle', 'npoly', 'arc', 'slot', 'point', 'arc3', 'arctan', 'rect3', 'rectc', 'circle3', 'spline', 'ellipse', 'text', 'skpick');
tput('skcons', 'skdim', 'constrain');
tput('skmod', 'trim', 'extend', 'fillet2d', 'chamfer2d', 'projectGeom', 'projFace', 'projSurf');
tput('measure', 'measure', 'regionPick', 'limitPick');
tput('create', 'asmCreatePick');
tput('hvac', 'hvacRoute');
tput('asmmove', 'epMove', 'move');
tput('place', 'place');
tput('fastener', 'fastHole', 'boltFace');
tput('fem', 'femFace');
tput('hole', 'holeFace', 'holeEdge1', 'holeEdge2');
tput('constrain', 'asmFace');
tput('struct', 'frameLine', 'skelPoint', 'pickMember', 'weldFace');
tput('epoint', 'epPick', 'epEdge');
tput('fillet', 'pickEdges', 'pickFaces');
tput('sheetfl', 'pickFlangeEdge');
tput('workfeat', 'pickPlane', 'pickWorkBase');
tput('exchange', 'cloudPick', 'meshPick');
tput('drwdims', 'pmiPick');

const TAB: Record<string, string> = { help: 'helpuse', sketch: 'sketch', sheet: 'sheet', model: 'part', pipe: 'mech', hvac: 'hvac', measure: 'measure', tools: 'params', manage: 'elogic', view: 'view', env: 'struct', asm: 'asm', design: 'framecalc', weld: 'struct', present: 'present', place: 'drwviews', export: 'drwexp' };
const TAB_NAME: Record<string, string> = { help: 'Ayuda', sketch: 'Boceto', sheet: 'Chapa', model: 'Modelo 3D', annotate: 'Anotar', pipe: 'Mecánica', hvac: 'HVAC', measure: 'Medir', inspect: 'Inspeccionar', tools: 'Herramientas', manage: 'Administrar', view: 'Vista', env: 'Entornos', asm: 'Ensamblar', design: 'Diseño', weld: 'Soldadura', present: 'Presentación', place: 'Colocar vistas', export: 'Exportar' };
/** nombre de pestaña (sin tildes, minúsculas) → id */
export const TAB_IDS: Record<string, string> = Object.fromEntries(Object.entries(TAB_NAME).map(([k, v]) => [v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), k]));
const DLG_NAME: Record<string, string> = { insulate: 'Aislamiento', fab: 'Fabricación', segunits: 'Máximos y unidades', asmcalc: 'Calcular', routeto: 'Tender hasta', hvac: 'Generador HVAC', piping: 'Generador de tubería', spiro: 'Espirotubo', spirotake: 'Medición de espirotubo', content: 'Centro de contenido', createcomp: 'Crear componente', options: 'Opciones', bom: 'Lista de materiales', params: 'Parámetros', iprops: 'eProperties', joint: 'Restringir', extrude: 'Extrusión', revolve: 'Revolución', hole: 'Agujero', fillet: 'Empalme', chamfer: 'Chaflán', occprops: 'Propiedades del componente', drwview: 'Vista base', project: 'Proyectos', newdoc: 'Nuevo', firstplace: 'Primer componente', interf: 'Interferencias', ductnet: 'Red de conductos', fem: 'Análisis de tensiones', sheetstyle: 'Estilo de chapa', flat: 'Desarrollo', shortcuts: 'Atajos de teclado' };

/** Tema del botón de la cinta bajo el ratón (lo fija la ficha ampliada) */
export let hoverTopic: string | null = null;
export const setHoverTopic = (t: string | null) => { hoverTopic = t; };

export function ribbonTab(): string | null { return (document.querySelector('header.ribbon') as HTMLElement | null)?.dataset.tab ?? null; }
export function tabTopic(tab: string | null, kind: string): string | null {
  if (!tab) return null;
  if (tab === 'annotate') return kind === 'drawing' ? 'drwdims' : 'part';
  if (tab === 'inspect') return kind === 'assembly' ? 'interf' : 'fem';
  return TAB[tab] ?? null;
}

export interface HelpCtx { topic: string; where: string }
/** Contexto actual → tema de ayuda y descripción del contexto */
export function helpContext(useHover = true): HelpCtx {
  const s = useStore.getState() as unknown as Record<string, unknown> & { dialog: { kind: string; tab?: string } | null; tool: string | null; kind: string; mode: string; doc: { sheet?: unknown } };
  if (useHover && hoverTopic) return { topic: hoverTopic, where: 'botón de la cinta' };
  const dk = s.dialog?.kind;
  if (dk) {
    const t = dk === 'fab' ? FAB[s.dialog?.tab ?? 'nest'] ?? 'fab' : D[dk];
    if (t) return { topic: t, where: `cuadro «${DLG_NAME[dk] ?? dk}»` };
  }
  if (s.routePick) return { topic: 'routeto', where: 'Tender hasta' };
  if (s.unitPick) return { topic: 'segunits', where: 'unidad de montaje' };
  if (s.inlineAt) return { topic: 'cut', where: 'insertar en línea' };
  if (s.placing) return { topic: 'place', where: 'colocando componente' };
  if (s.createCat || s.createTarget) return { topic: 'create', where: 'crear componente' };
  if (s.epMove || s.freeRot) return { topic: 'asmmove', where: 'mover / girar' };
  if (s.tool && T[s.tool]) return { topic: T[s.tool], where: `orden activa` };
  if (s.flatView) return { topic: 'flat', where: 'patrón plano' };
  const tab = ribbonTab();
  const tt = tabTopic(tab, s.kind);
  if (s.mode === 'sketch') return { topic: tab === 'sketch' || !tt ? 'sketch' : tt, where: 'boceto' };
  if (s.mode === 'present') return { topic: 'present', where: 'presentación' };
  if (tt) return { topic: tt, where: `pestaña ${TAB_NAME[tab!] ?? tab}` };
  return { topic: s.kind === 'assembly' ? 'asm' : s.kind === 'drawing' ? 'drw' : s.doc.sheet ? 'sheet' : 'part', where: s.kind === 'assembly' ? 'ensamblaje' : s.kind === 'drawing' ? 'dibujo' : 'pieza' };
}
