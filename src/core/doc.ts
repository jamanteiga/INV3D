import { PIPE_MATERIALS } from './pipedata';
import { HVAC_MATERIALS } from './hvacdata';
// Modelo de datos del formato de pieza INV3D (.i3p)
import { evaluate, type Param } from './expr';

export type V3 = [number, number, number];
export type V2 = [number, number];
export type E2 = [string, string]; // punto 2D con coordenadas como expresiones

export type StdPlane = 'XY' | 'XZ' | 'YZ';
export type PlaneRef =
  | { kind: 'std'; name: StdPlane; offset: string }
  | { kind: 'custom'; label: string; origin: V3; xDir: V3; normal: V3 }
  | { kind: 'work'; id: string }
  /** Plano por un punto auxiliar: paralelo a XY/XZ/YZ, o normal a un eje auxiliar */
  | { kind: 'aux'; pt: string; on?: StdPlane; ax?: string };

/** Banderas comunes: construcción (no forma perfiles) y referencia (geometría proyectada, fija). */
interface EFlags { construction?: boolean; ref?: boolean; center?: boolean }
export type SkEntity = EFlags & (
  | { id: string; type: 'line'; a: E2; b: E2 }
  | { id: string; type: 'rect'; x: string; y: string; w: string; h: string }
  | { id: string; type: 'circle'; cx: string; cy: string; d: string }
  | { id: string; type: 'poly'; pts: E2[] }
  | { id: string; type: 'npoly'; cx: string; cy: string; d: string; n: string; rot: string }
  | { id: string; type: 'point'; cx: string; cy: string }
  | { id: string; type: 'arc'; cx: string; cy: string; r: string; a0: string; a1: string }
  | { id: string; type: 'slot'; x1: string; y1: string; x2: string; y2: string; w: string }
  | { id: string; type: 'spline'; pts: E2[]; closed?: boolean }
  | { id: string; type: 'ellipse'; cx: string; cy: string; rx: string; ry: string; rot: string }
  | { id: string; type: 'text'; x: string; y: string; text: string; size: string; rot: string });

/** Referencia a geometría de boceto: entidad + subelemento (punto 'a','b','c','s','e','p0'… o tramo 's0'…).
 *  Entidades especiales: 'O' (origen), 'X' y 'Y' (ejes del boceto). */
export interface GRef { e: string; k?: string }
export type DimKind = 'dist' | 'hdist' | 'vdist' | 'len' | 'radius' | 'diameter' | 'angle' | 'pldist' | 'lldist';
export type ConstraintType = 'coincident' | 'onobject' | 'horizontal' | 'vertical' | 'parallel' | 'perpendicular' | 'collinear'
  | 'equal' | 'tangent' | 'concentric' | 'midpoint' | 'symmetric' | 'fix' | 'dim';
export interface SkConstraint {
  id: string; type: ConstraintType;
  a: GRef; b?: GRef; c?: GRef;
  /** Cotas: tipo, expresión (admite parámetros), posición del texto en coordenadas del boceto, nombre (d0, d1…) */
  kind?: DimKind; expr?: string; pos?: V2; name?: string;
  /** Sentido/variante fijados al crear (signo de distancias, tangencia interior, punto fijo) */
  sense?: number; inner?: boolean; at?: V2;
  /** Cota conducida (de referencia, entre paréntesis): no restringe */
  driven?: boolean;
}

export type BoolOp = 'join' | 'cut' | 'intersect' | 'new';
export type EdgeMode = 'all' | 'X' | 'Y' | 'Z' | 'circle' | 'picked';
export interface EdgeSel { mode: EdgeMode; points: V3[] }

interface FBase { id: string; name: string; suppressed?: boolean }
export interface SketchF extends FBase { type: 'sketch'; plane: PlaneRef; entities: SkEntity[]; constraints?: SkConstraint[] }
export interface ExtrudeF extends FBase {
  type: 'extrude'; profile: string; distance: string; dir: 'normal' | 'reverse' | 'symmetric' | 'two'; op: BoolOp;
  /** Extensión: distancia o «a través de todo» */
  extent?: 'distance' | 'through';
  /** Segunda distancia (dos direcciones) y ángulo de inclinación */
  distance2?: string; taper?: string;
}
export interface RevolveF extends FBase { type: 'revolve'; profile: string; axis: string; angle: string; op: BoolOp }
/** Empalme: aristas elegidas, caras planas (todas sus aristas) o todas; radio variable con «radius2» (radio final) */
export interface FilletF extends FBase { type: 'fillet'; radius: string; edges: EdgeSel; faces?: V3[]; radius2?: string; /** empalme cara a cara: aristas comunes entre el conjunto de caras A (faces) y el B (faces2) */ f2f?: boolean; faces2?: V3[] }
export interface ChamferF extends FBase { type: 'chamfer'; distance: string; edges: EdgeSel; faces?: V3[] }
export interface ImportF extends FBase { type: 'import'; fileName: string; step: string }
export type HoleKind = import('./holes').HoleType;
export interface HoleF extends FBase {
  type: 'hole'; sketch: string; dia: string; depth: string; through: boolean; kind: HoleKind;
  cbDia: string; cbDepth: string; csDia: string; csAngle: string; thread: string;
  /** Asistente: norma de rosca, tornillo, tamaño nominal y ajuste ISO 273 */
  std?: import('./holes').ThreadStd; fastener?: import('./holes').Fastener; size?: string; fit?: import('./holes').Fit;
  /** Roscado: profundidad de rosca y rosca cosmética visible */
  tapDepth?: string; cosmetic?: boolean;
  /** Ranuras: longitud entre centros y giro respecto al eje X del boceto */
  slotLen?: string; slotAng?: string;
  /** Ángulo de punta de broca (ciego) */
  tipAngle?: string;
  /** Avellanado del lado cercano (taladro y roscados) */
  nearCs?: boolean; nearCsDia?: string; nearCsAngle?: string;
  /** Heredado: tipo manual; avanzado: elemento del lado cercano y segundo diámetro */
  legacyKind?: 'simple' | 'cbore' | 'csink' | 'cdrill'; advNear?: 'none' | 'cbore' | 'csink'; step2Dia?: string; step2Depth?: string;
  /** Dirección: automática (hacia el material) o la de la normal del boceto; flip la invierte */
  dirMode?: 'auto' | 'normal'; flip?: boolean;
  /** Taladro colocado en una cara: cara, aristas de referencia y distancias del centro a ellas */
  face?: { point: V3; normal: V3; e1?: { a: V3; b: V3 }; e2?: { a: V3; b: V3 }; d1?: string; d2?: string };
}
export type AxisName = 'X' | 'Y' | 'Z';
export interface PatternF extends FBase {
  type: 'pattern'; ptype: 'rect' | 'circ'; features: string[];
  dir1: AxisName; n1: string; d1: string; dir2: AxisName | ''; n2: string; d2: string;
  /** X, Y, Z o id de un eje de trabajo */
  axis: AxisName | string; count: string; angle: string;
}
export interface MirrorF extends FBase { type: 'mirror'; features: string[]; plane: StdPlane }
export interface ShellF extends FBase { type: 'shell'; thickness: string; faces: V3[]; /** espesor distinto por cara (punto de la cara + espesor) */ faceT?: { p: V3; t: string }[] }
export interface WorkPlaneF extends FBase { type: 'workplane'; base: PlaneRef; offset: string; angle: string }
export interface LoftF extends FBase { type: 'loft'; sections: string[]; ruled: boolean; op: BoolOp; /** curva guía (carril): boceto o boceto 3D que toca las secciones */ rail?: string; /** línea central (boceto o boceto 3D) */ center?: string }
export interface SweepF extends FBase { type: 'sweep'; profile: string; path: string; op: BoolOp; /** unión entre tramos rectos de la trayectoria: redondeada o a inglete */ transition?: 'round' | 'right'; /** torsión total (°) a lo largo de la trayectoria */ twist?: string; /** escala del perfil al final (1 = igual) */ scale?: string }
export interface SmFaceF extends FBase { type: 'sm_face'; profile: string }
export type E3 = [string, string, string];
export interface RibF extends FBase { type: 'rib'; profile: string; thickness: string; depth: string; flip: boolean; op: BoolOp }
export interface CoilF extends FBase { type: 'coil'; profile: string; axis: string; pitch: string; turns: string; left: boolean; op: BoolOp }
export interface SplitF extends FBase { type: 'split'; plane: PlaneRef; keep: 'pos' | 'neg' }
export interface DraftF extends FBase { type: 'draft'; faces: V3[]; angle: string; plane: PlaneRef }
export interface ThickenF extends FBase { type: 'thicken'; faces: V3[]; distance: string; op: BoolOp; /** engrosar una superficie en lugar de caras del sólido */ surface?: string }
export interface ThreadF extends FBase {
  type: 'thread'; faces: V3[]; designation: string; length: string; full: boolean;
  /** Norma de rosca, desfase desde el extremo, rosca a izquierdas y clase de tolerancia (6H / 6g) */
  std?: import('./holes').ThreadStd; offset?: string; left?: boolean; cls?: string;
}
/** Combinar cuerpos (cuerpos múltiples): faces[0] = cuerpo base, resto = herramientas */
export interface CombineF extends FBase { type: 'combine'; faces: V3[]; op: 'join' | 'cut' | 'intersect'; keep: boolean }
/** Mover o copiar cuerpo: traslación + giro (eje por el origen). Sin caras = todos los cuerpos */
export interface MoveBodyF extends FBase { type: 'movebody'; faces: V3[]; dx: string; dy: string; dz: string; axis: AxisName; angle: string; copy: boolean }
/** Pieza derivada: copia de otra pieza (instantánea), con escala y simetría */
export interface DeriveF extends FBase { type: 'derive'; source: string; sourceName: string; doc: PartDoc | null; scale: string; mirror: '' | 'XY' | 'XZ' | 'YZ'; op: BoolOp; /** solo este cuerpo (0, 1…) de la pieza origen */ body?: number }
/** Patrón a lo largo de una trayectoria de boceto */
export interface PathPatternF extends FBase { type: 'pathpattern'; features: string[]; path: string; count: string; align: boolean }
/** Chapa: pestaña de contorno, dobladillo y punzonado */
export interface SmContourF extends FBase { type: 'sm_contour'; profile: string; width: string; dir: 'normal' | 'reverse' | 'symmetric'; side: 'in' | 'out' }
export interface SmPunchF extends FBase { type: 'sm_punch'; sketch: string; shape: 'round' | 'rect' | 'slot' | 'square'; d: string; w: string; h: string; rot: string }
/** Eje de trabajo; «link» = generado por una línea eje de un boceto (se recalcula al terminar el boceto) */
export interface WorkAxisF extends FBase { type: 'workaxis'; origin: E3; dir: E3; link?: { sk: string; e: string } }
export interface WorkPointF extends FBase { type: 'workpoint'; origin: E3 }
export interface EdgeRef { p0: V3; p1: V3; n: V3; w: V3 }
// ---------- Superficies, boceto 3D y chapa avanzada ----------
export type S3Entity =
  | { id: string; type: 'line3'; a: E3; b: E3 }
  | { id: string; type: 'spline3'; pts: E3[] }
  | { id: string; type: 'helix3'; origin: E3; axis: 'X' | 'Y' | 'Z'; radius: string; pitch: string; height: string; left?: boolean };
/** Boceto 3D: líneas, splines y hélices en el espacio (trayectorias de barrido, contornos de parches). */
export interface Sketch3dF extends FBase { type: 'sketch3d'; entities: S3Entity[] }
export interface SurfExtrudeF extends FBase { type: 'surf_extrude'; profile: string; distance: string; dir: 'normal' | 'reverse' | 'symmetric' }
export interface SurfRevolveF extends FBase { type: 'surf_revolve'; profile: string; axis: string; angle: string }
export interface SurfLoftF extends FBase { type: 'surf_loft'; sections: string[]; ruled: boolean }
/** Parche: superficie limitada por un contorno cerrado (plano o 3D) */
export interface SurfPatchF extends FBase { type: 'surf_patch'; sketch: string }
/** Coser superficies: si cierran un volumen se convierten en sólido */
export interface StitchF extends FBase { type: 'stitch'; surfaces: string[]; op: BoolOp; keep?: boolean }
/** Pestaña solevada de chapa (transiciones: rectángulo a círculo, etc.) */
export interface SmLoftF extends FBase { type: 'sm_loft'; a: string; b: string; side: 'in' | 'out'; segments: string }
export const SURFACE_FEATURES = ['surf_extrude', 'surf_revolve', 'surf_loft', 'surf_patch'] as const;

export interface SmFlangeF extends FBase { type: 'sm_flange'; edge: EdgeRef | null; length: string; angle: string; dir: 'up' | 'down' }
/** Rodillo de contorno: perfil abierto de líneas girado alrededor de un eje (cilindros, conos, perfiles curvados) */
export interface SmRollF extends FBase { type: 'sm_roll'; profile: string; axis: string; angle: string; side: 'in' | 'out' }
/** Pliegue entre dos caras de chapa (aristas paralelas): crea el pliegue y alarga hasta los puntos de tangencia */
export interface SmBendF extends FBase { type: 'sm_bend'; edgeA: EdgeRef | null; edgeB: EdgeRef | null; pick?: 'a' | 'b' }
/** Plegado por una línea de boceto sobre una cara: la línea es el eje del pliegue */
export interface SmFoldF extends FBase { type: 'sm_fold'; sketch: string; line: string; angle: string; dir: 'up' | 'down'; flip: boolean }
/** Costura de esquina entre dos pestañas contiguas: una cubre a la otra con holgura */
export interface SmSeamF extends FBase { type: 'sm_seam'; a: string; b: string; gap: string; kind: 'overlap' | 'inverse' }
/** Rasgadura: corte fino a lo largo de las líneas de un boceto */
export interface SmRipF extends FBase { type: 'sm_rip'; sketch: string; gap: string }
/** Desplegar / volver a plegar el modelo (los cortes entre ambos se hacen sobre el desarrollo) */
export interface SmUnfoldF extends FBase { type: 'sm_unfold' }
export interface SmRefoldF extends FBase { type: 'sm_refold' }
/** Marcado (grabado láser, rotulado): geometría del boceto que va al desarrollo sin cortar */
export interface SmMarkF extends FBase { type: 'sm_mark'; sketch: string }
/** Ranura: colisos a lo largo de las líneas de un boceto (o centrados en sus puntos) */
export interface SlotF extends FBase { type: 'slot'; sketch: string; width: string; length: string; depth: string; extent: 'distance' | 'through'; flip: boolean }
/** Edición directa: empujar/tirar de caras planas una distancia */
export interface DirectF extends FBase { type: 'direct'; faces: V3[]; distance: string }
/** Eliminar cara: con reparación (taladros y caras se rellenan) o dejando el cuerpo como superficie */
export interface DelFaceF extends FBase { type: 'delface'; faces: V3[]; heal: boolean }
/** Acabado (aspecto): color y tipo de acabado en caras */
export interface FinishF extends FBase { type: 'finish'; faces: V3[]; kind: string; color: string }
/** Calcomanía: imagen sobre una cara plana */
export interface DecalF extends FBase { type: 'decal'; plane: PlaneRef | null; center: V3 | null; image: string; width: string; rot: string }
/** Desenrollar: cara cilíndrica, cónica o plana desarrollada como superficie plana */
export interface UnwrapF extends FBase { type: 'unwrap'; faces: V3[] }
/** Superficie reglada desde aristas: normal a la cara, tangente o según un vector */
export interface RuledF extends FBase { type: 'ruled'; edges: EdgeSel; mode: 'normal' | 'tangent' | 'vector'; distance: string; dir: [string, string, string]; flip: boolean }
/** Recortar superficie con el contorno de un boceto */
export interface SurfTrimF extends FBase { type: 'surftrim'; surface: string; sketch: string; keep: 'inside' | 'outside' }
/** Alargar superficie plana por su contorno */
export interface SurfExtendF extends FBase { type: 'surfextend'; surface: string; distance: string }
/** Esculpir: añadir o quitar material limitado por superficies */
export interface SculptF extends FBase { type: 'sculpt'; surfaces: string[]; mode: 'add' | 'remove'; flip: boolean }
/** Sustituir cara: las caras elegidas pasan a la superficie */
export interface ReplaceFaceF extends FBase { type: 'replaceface'; faces: V3[]; surface: string }
/** Reparar cuerpos: cose caras abiertas y unifica caras coplanarias */
export interface RepairF extends FBase { type: 'repair'; tol: string }
/** Forma libre: caja deformable por puntos de control (FFD de Bernstein) */
export interface FfBoxF extends FBase { type: 'ffbox'; origin: [string, string, string]; size: [string, string, string]; n: [number, number, number]; pts: Record<string, [number, number, number]>; sel: string; op: BoolOp }
/** Forma libre: cara (superficie) deformable por alturas de puntos de control */
export interface FfFaceF extends FBase { type: 'ffface'; plane: PlaneRef; size: [string, string]; n: [number, number]; pts: Record<string, number>; sel: string }
/** Simplificar: envolvente (caja o cilindro) o sin taladros pequeños, de una pieza */
export interface SimplifyF extends FBase { type: 'simplify'; source: string; sourceName: string; doc: PartDoc | null; mode: 'bbox' | 'cyl' | 'holes'; axis: 'X' | 'Y' | 'Z'; holeMax: string }
/** Malla de referencia (STL/OBJ) para ajustar caras; triángulos en base64 (Float32) */
export interface MeshRefF extends FBase { type: 'meshref'; fileName: string; data: string }
/** Cara ajustada a una zona de una malla de referencia */
export interface MeshFaceF extends FBase { type: 'meshface'; fit: import('./meshfit').MeshFit }
/** Nube de puntos de referencia (XYZ/CSV/PLY) con recorte opcional */
export interface PointCloudF extends FBase { type: 'pointcloud'; fileName: string; data: string; crop: [V3, V3] | null }
/** Diseño de molde: macho y hembra de la pieza (contracción, margen y plano de partición) */
export interface MoldF extends FBase { type: 'mold'; source: string; sourceName: string; doc: PartDoc | null; shrink: string; margin: string; plane: 'XY' | 'XZ' | 'YZ' }
/** Patrón controlado por boceto: copia las operaciones en cada punto del boceto (el primero es la base) */
export interface SkPatternF extends FBase { type: 'skpattern'; features: string[]; sketch: string }
/** Eliminar o conservar cuerpos (multicuerpo): índices de cuerpo (0, 1…) en ese punto del historial */
export interface DelBodyF extends FBase { type: 'delbody'; bodies: number[]; keep?: boolean }
export type Feature = SketchF | ExtrudeF | RevolveF | FilletF | ChamferF | ImportF | HoleF | PatternF | MirrorF | ShellF
  | WorkPlaneF | LoftF | SweepF | SmFaceF | SmFlangeF | RibF | CoilF | SplitF | DraftF | ThickenF | ThreadF | WorkAxisF | WorkPointF
  | CombineF | MoveBodyF | DeriveF | PathPatternF | SmContourF | SmPunchF
  | Sketch3dF | SurfExtrudeF | SurfRevolveF | SurfLoftF | SurfPatchF | StitchF | SmLoftF
  | SmRollF | SmBendF | SmFoldF | SmSeamF | SmRipF | SmUnfoldF | SmRefoldF | SmMarkF | SkPatternF
  | SlotF | DirectF | DelFaceF | FinishF | DecalF | UnwrapF | RuledF | SurfTrimF | SurfExtendF | SculptF | ReplaceFaceF | RepairF | FfBoxF | FfFaceF | SimplifyF | MeshRefF | MeshFaceF | PointCloudF | MoldF | DelBodyF;
export type FeatureType = Feature['type'];

export interface IProps {
  partNumber: string; description: string; designer: string; material: string; revision: string;
  /** iProperties ampliadas (Resumen, Proyecto, Estado, Personalizadas) */
  title?: string; subject?: string; author?: string; manager?: string; company?: string; keywords?: string; comments?: string;
  project?: string; stockNumber?: string; vendor?: string; costCenter?: string; webLink?: string; finish?: string;
  status?: 'En curso' | 'Revisión' | 'Aprobado' | 'Obsoleto'; checkedBy?: string; checkedDate?: string; approvedBy?: string; approvedDate?: string;
  custom?: { name: string; value: string }[];
}

export interface PartDoc {
  format: 'inv3d.part';
  version: 1;
  units: 'mm';
  iProperties: IProps;
  parameters: Param[];
  /** Tabla eFamily (familia de piezas) */
  ipart?: { cols: string[]; rows: { name: string; values: string[] }[]; active: number };
  features: Feature[];
  /** Fin de pieza: id de la última operación activa ('' = antes de todas; sin definir = al final) */
  eop?: string;
  /** Anotaciones 3D (cotas, notas, GD&T, símbolos) */
  pmi?: import('./pmi').Pmi[];
  /** Escala de las anotaciones 3D (tamaño de texto en px) */
  pmiScale?: number;
  /** AutoLímites: valores vigilados con mínimo y máximo */
  limits?: import('./pmi').Limit[];
  /** Cadenas de tolerancias (análisis de tolerancias) */
  tolStacks?: import('./pmi').TolStack[];
  /** Reglas (automatización): código que se ejecuta a mano o con eventos */
  rules?: import('./pmi').Rule[];
  /** Multicuerpo: cuerpos ocultos (índices) y nombres */
  bodyHide?: number[];
  bodyNames?: Record<number, string>;
  /** Aspecto de la pieza (sustituye al color del material) */
  appearance?: { color: string; opacity: number; metal: number; rough: number };
  /** Configuración del documento */
  docset?: { decimals: number; angDecimals: number; genTol: string; units: 'mm' | 'in' };
  /** Propiedades BIM (IFC) */
  bim?: { ifcClass: string; props: { name: string; value: string }[] };
  /** Objetos insertados (ficheros adjuntos) */
  attachments?: { id: string; name: string; type: string; data: string }[];
  /** Pieza de chapa: espesor, radio de plegado interior y factor K */
  /** Chapa: espesor, radio, factor K y holgura del desahogo de esquina (por defecto 0,5 mm; «0» sin holgura; «-1» sin desahogo) */
  sheet?: { t: string; r: string; k: string; gap?: string; /** Cara A (lado de referencia del desarrollo): normal de la cara elegida */ aSide?: V3; /** patrón plano creado (nodo en el árbol) */ flat?: boolean };
  /** ePoints: puntos de conexión para ensamblar (coincidencia, inserción, compuesto) */
  epoints?: import('./epoints').EPoint[];
  /** Parámetros de modelo de las operaciones: { idOperación: { campo: 'c7' } } (c1, c2… automáticos) */
  pnames?: Record<string, Record<string, string>>;
}

// ---------- Parámetros de modelo c1, c2… (un parámetro por cada valor de cada operación y cada cota de boceto) ----------
/** Campos de operación que nunca son valores (referencias, textos, modos) */
const NOT_VALUE = new Set(['dirMode', 'std', 'fastener', 'legacyKind', 'advNear', 'id', 'name', 'type', 'profile', 'sketch', 'path', 'axis', 'plane', 'op', 'dir', 'dir1', 'dir2', 'ptype', 'kind', 'designation', 'thread', 'side', 'shape', 'source', 'sourceName', 'mirror', 'keep', 'mode', 'a', 'b', 'fileName', 'step', 'base', 'standard', 'size', 'fit', 'end', 'tapStd', 'spec', 'line', 'pick', 'flip', 'body', 'image', 'color', 'sel', 'pts', 'n', 'heal', 'surface', 'surfaces', 'center', 'extent', 'data', 'fit', 'crop']);
/** Nombre legible de cada campo (para la tabla de parámetros) */
export const FIELD_NAMES: Record<string, string> = {
  distance: 'Distancia', distance2: 'Distancia 2', angle: 'Ángulo', radius: 'Radio', depth: 'Profundidad', dia: 'Diámetro', thickness: 'Espesor', offset: 'Desfase',
  length: 'Longitud', width: 'Anchura', height: 'Altura', pitch: 'Paso', turns: 'Vueltas', count: 'Número', n1: 'Número 1', n2: 'Número 2', d1: 'Separación 1', d2: 'Separación 2',
  cbDia: 'Ø escariado', cbDepth: 'Prof. escariado', csDia: 'Ø avellanado', csAngle: 'Ángulo avellanado', d: 'Diámetro', w: 'Anchura', h: 'Altura', rot: 'Giro', scale: 'Escala',
  dx: 'Desplazamiento X', dy: 'Desplazamiento Y', dz: 'Desplazamiento Z', segments: 'Segmentos', taper: 'Conicidad', tipAngle: 'Ángulo de punta', farDia: 'Ø lado opuesto', slotLen: 'Longitud de ranura',
  'origin[0]': 'Origen X', 'origin[1]': 'Origen Y', 'origin[2]': 'Origen Z', 'dir[0]': 'Dirección X', 'dir[1]': 'Dirección Y', 'dir[2]': 'Dirección Z',
};
/** Valores numéricos (expresiones) de una operación: [campo, expresión] */
export function featureValues(f: Feature): [string, string][] {
  if (f.type === 'sketch' || f.type === 'sketch3d' || f.type === 'import' || f.type === 'derive') return [];
  const out: [string, string][] = [];
  const isNum = (v: string) => { if (!v || !/[0-9]/.test(v)) return false; try { return isFinite(evaluate(v, () => 1)); } catch { return false; } };
  for (const [k, v] of Object.entries(f)) {
    if (NOT_VALUE.has(k)) continue;
    if (typeof v === 'string' && isNum(v)) out.push([k, v]);
    else if (Array.isArray(v) && v.length === 3 && v.every((x) => typeof x === 'string') && (k === 'origin' || k === 'dir')) v.forEach((x, i) => { if (isNum(x)) out.push([`${k}[${i}]`, x]); });
  }
  return out;
}
const getField = (f: Feature, k: string): string | undefined => { const m = /^(\w+)\[(\d)\]$/.exec(k); const o = f as any; return m ? o[m[1]]?.[+m[2]] : o[k]; };
export function setFeatureField(f: Feature, k: string, v: string) { const m = /^(\w+)\[(\d)\]$/.exec(k); const o = f as any; if (m) o[m[1]][+m[2]] = v; else o[k] = v; }
/** Índice siguiente libre de cN en el documento */
function nextC(doc: PartDoc, extra: Set<string> = new Set()) {
  let mx = 0;
  const see = (n?: string) => { const m = /^c(\d+)$/.exec(n ?? ''); if (m) mx = Math.max(mx, +m[1]); };
  doc.parameters.forEach((p) => see(p.name));
  for (const f of doc.features) if (f.type === 'sketch') (f.constraints ?? []).forEach((c) => see(c.name));
  for (const m of Object.values(doc.pnames ?? {})) Object.values(m).forEach(see);
  extra.forEach(see);
  return mx + 1;
}
/** Nombre siguiente para una cota de boceto (c1, c2…) */
export const nextCName = (doc: PartDoc) => `c${nextC(doc)}`;
/** Asigna c1, c2… a los valores de las operaciones que aún no tienen nombre y quita los de operaciones borradas */
export function syncModelParams(doc: PartDoc) {
  const pn = (doc.pnames ??= {});
  const ids = new Set(doc.features.map((f) => f.id));
  for (const id of Object.keys(pn)) if (!ids.has(id)) delete pn[id];
  let n = nextC(doc);
  for (const f of doc.features) {
    const vals = featureValues(f);
    if (!vals.length) { delete pn[f.id]; continue; }
    const m = (pn[f.id] ??= {});
    for (const k of Object.keys(m)) if (!vals.some(([q]) => q === k)) delete m[k];
    for (const [k] of vals) if (!m[k]) m[k] = `c${n++}`;
  }
}
/** Parámetros de modelo de las operaciones (nombre, expresión, operación, campo) */
export function featureParams(doc: PartDoc): { name: string; expr: string; feature: Feature; field: string }[] {
  const out: { name: string; expr: string; feature: Feature; field: string }[] = [];
  for (const f of doc.features) for (const [k, name] of Object.entries(doc.pnames?.[f.id] ?? {})) { const e = getField(f, k); if (e != null) out.push({ name, expr: e, feature: f, field: k }); }
  return out.sort((a, b) => +a.name.slice(1) - +b.name.slice(1));
}

/** Parámetros del documento: de usuario + parámetros del modelo (cotas de boceto y valores de operaciones c1, c2…). */
export function docParams(doc: PartDoc): Param[] {
  const out: Param[] = [...doc.parameters];
  const names = new Set(out.map((p) => p.name));
  for (const p of featureParams(doc)) if (!names.has(p.name) && p.expr.trim() !== p.name) { out.push({ name: p.name, expr: p.expr, comment: '' }); names.add(p.name); }
  for (const f of doc.features) {
    if (f.type !== 'sketch') continue;
    for (const c of f.constraints ?? []) if (c.type === 'dim' && c.name && !c.driven && c.expr && !names.has(c.name)) { out.push({ name: c.name, expr: c.expr, comment: '' }); names.add(c.name); }
  }
  return out;
}

export const MATERIALS: { name: string; density: number; color: string }[] = [
  { name: 'Acero S275JR', density: 7850, color: '#b9bec6' },
  { name: 'Lana mineral 40 kg/m³', density: 40, color: '#e9d98c' },
  { name: 'Lana mineral 70 kg/m³ (panel)', density: 70, color: '#e3cf72' },
  { name: 'Espuma elastomérica', density: 60, color: '#3a3d42' },
  { name: 'Junta EPDM', density: 1200, color: '#222428' },
  { name: 'Acero S355J2', density: 7850, color: '#b4b9c1' },
  { name: 'Acero inoxidable AISI 316L', density: 8000, color: '#d3d7dc' },
  { name: 'Aluminio 6061-T6', density: 2700, color: '#d9dde2' },
  { name: 'Aluminio 5083 (naval)', density: 2660, color: '#d5dade' },
  { name: 'Fundición gris GJL-250', density: 7200, color: '#8f949a' },
  { name: 'Latón CuZn39Pb3', density: 8470, color: '#d8b75e' },
  { name: 'Cobre Cu-ETP', density: 8930, color: '#c8835a' },
  { name: 'PVC', density: 1400, color: '#9fb4c7' },
  { name: 'Polietileno PE-HD', density: 950, color: '#e9e9e4' },
  { name: 'Madera de pino', density: 500, color: '#caa472' },
  { name: 'Genérico', density: 1000, color: '#c3c8cf' },
  ...PIPE_MATERIALS.map(({ name, density, color }) => ({ name, density, color })),
  ...HVAC_MATERIALS,
];

export const PLANE_STD: Record<StdPlane, { xDir: V3; normal: V3 }> = {
  XY: { xDir: [1, 0, 0], normal: [0, 0, 1] },
  XZ: { xDir: [1, 0, 0], normal: [0, -1, 0] },
  YZ: { xDir: [0, 1, 0], normal: [1, 0, 0] },
};

export const v3 = {
  add: (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a: V3) => Math.hypot(a[0], a[1], a[2]),
  norm: (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};

export interface Frame { origin: V3; xDir: V3; yDir: V3; normal: V3 }

/** Planos de trabajo de la pieza, por id (se resuelven en orden de creación). */
export type WorkPlanes = Map<string, Frame>;

export function rotateAbout(v: V3, axis: V3, deg: number): V3 {
  const a = (deg * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), k = v3.norm(axis);
  const kv = v3.cross(k, v), kd = v3.dot(k, v);
  return [v[0] * c + kv[0] * s + k[0] * kd * (1 - c), v[1] * c + kv[1] * s + k[1] * kd * (1 - c), v[2] * c + kv[2] * s + k[2] * kd * (1 - c)];
}

export function planeFrame(p: PlaneRef, ev: (s: string) => number, work?: WorkPlanes): Frame {
  if (p.kind === 'aux') {
    // puntos y ejes auxiliares se registran en el mapa como «pt:id» y «ax:id» (origen y dirección en normal)
    const P = p.pt === 'O' ? { origin: [0, 0, 0] as V3 } : work?.get('pt:' + p.pt);
    if (!P) throw new Error('Punto auxiliar no encontrado');
    if (p.ax) {
      const A = ['X', 'Y', 'Z'].includes(p.ax) ? { normal: (p.ax === 'X' ? [1, 0, 0] : p.ax === 'Y' ? [0, 1, 0] : [0, 0, 1]) as V3 } : work?.get('ax:' + p.ax);
      if (!A) throw new Error('Eje auxiliar no encontrado');
      const n = v3.norm(A.normal), ref: V3 = Math.abs(n[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
      const x = v3.norm(v3.cross(ref, n));
      return { origin: P.origin, xDir: x, normal: n, yDir: v3.cross(n, x) };
    }
    const st = PLANE_STD[p.on ?? 'XY'];
    return { origin: P.origin, xDir: st.xDir, normal: st.normal, yDir: v3.cross(st.normal, st.xDir) };
  }
  if (p.kind === 'work') {
    const f = work?.get(p.id);
    if (!f) throw new Error('Plano de trabajo no encontrado');
    return f;
  }
  if (p.kind === 'std') {
    const s = PLANE_STD[p.name];
    const off = ev(p.offset || '0');
    return { origin: v3.mul(s.normal, off), xDir: s.xDir, normal: s.normal, yDir: v3.cross(s.normal, s.xDir) };
  }
  const n = v3.norm(p.normal), x = v3.norm(p.xDir);
  return { origin: p.origin, xDir: x, normal: n, yDir: v3.cross(n, x) };
}

export const toWorld = (f: Frame, u: number, v: number): V3 =>
  v3.add(f.origin, v3.add(v3.mul(f.xDir, u), v3.mul(f.yDir, v)));

export const planeLabel = (p: PlaneRef, doc?: PartDoc) =>
  p.kind === 'std' ? `Plano ${p.name}${p.offset && p.offset !== '0' ? ` + ${p.offset}` : ''}`
    : p.kind === 'work' ? (doc?.features.find((f) => f.id === p.id)?.name ?? 'Plano de trabajo')
    : p.kind === 'aux' ? (() => { const nm = (id: string) => (id === 'O' ? 'Origen' : ['X', 'Y', 'Z'].includes(id) ? `Eje ${id}` : doc?.features.find((f) => f.id === id)?.name ?? '?');
      return p.ax ? `Normal a ${nm(p.ax)} por ${nm(p.pt)}` : `${p.on ?? 'XY'} por ${nm(p.pt)}`; })()
    : p.label;

/** Resuelve los planos de trabajo de un documento (para dibujar y para bocetos sobre ellos). */
export function resolveWorkPlanes(doc: PartDoc, ev: (s: string) => number): WorkPlanes {
  const m: WorkPlanes = new Map();
  for (const f of doc.features) {
    if (f.suppressed) continue;
    try { registerAux(m, f, ev); } catch { /* inválido */ }
  }
  return m;
}

/** Registra planos («id»), puntos («pt:id») y ejes («ax:id») auxiliares en el mapa de referencias */
export function registerAux(m: WorkPlanes, f: Feature, ev: (s: string) => number) {
  if (f.type === 'workplane') m.set(f.id, workPlaneFrame(f, ev, m));
  else if (f.type === 'workpoint') m.set('pt:' + f.id, { origin: f.origin.map(ev) as V3, xDir: [1, 0, 0], yDir: [0, 1, 0], normal: [0, 0, 1] });
  else if (f.type === 'workaxis') {
    const n = v3.norm(f.dir.map(ev) as V3), o = f.origin.map(ev) as V3;
    m.set('ax:' + f.id, { origin: o, xDir: [1, 0, 0], yDir: [0, 1, 0], normal: n });
    m.set('pt:' + f.id, { origin: o, xDir: [1, 0, 0], yDir: [0, 1, 0], normal: n }); // el origen del eje también vale como punto
  }
}

/** Sincroniza los ejes de trabajo generados por las líneas eje («center») de un boceto. Devuelve si cambió algo. */
export function syncCenterAxes(doc: PartDoc, skId: string, ev: (s: string) => number): boolean {
  const sk = doc.features.find((f) => f.id === skId) as SketchF | undefined;
  let changed = false;
  const linked = doc.features.filter((f): f is WorkAxisF => f.type === 'workaxis' && f.link?.sk === skId);
  const centers = sk ? sk.entities.filter((e) => e.type === 'line' && e.center) as Extract<SkEntity, { type: 'line' }>[] : [];
  for (const w of linked) if (!centers.some((e) => e.id === w.link!.e)) { doc.features.splice(doc.features.indexOf(w), 1); changed = true; }
  if (!sk || !centers.length) return changed;
  let fr: Frame; try { fr = planeFrame(sk.plane, ev, resolveWorkPlanes(doc, ev)); } catch { return changed; }
  const W = (u: number, v: number): V3 => v3.add(fr.origin, v3.add(v3.mul(fr.xDir, u), v3.mul(fr.yDir, v)));
  const f6 = (x: number) => String(Math.round(x * 1e6) / 1e6);
  for (const e of centers) {
    const a = W(ev(e.a[0]), ev(e.a[1])), b = W(ev(e.b[0]), ev(e.b[1]));
    if (![...a, ...b].every(isFinite) || v3.len(v3.sub(b, a)) < 1e-9) continue;
    const o = a.map(f6) as E3, d = v3.norm(v3.sub(b, a)).map(f6) as E3;
    const w = linked.find((x) => x.link!.e === e.id && doc.features.includes(x));
    if (w) { if (w.origin.join() !== o.join() || w.dir.join() !== d.join()) { w.origin = o; w.dir = d; changed = true; } }
    else {
      const i = doc.features.indexOf(sk) + 1;
      doc.features.splice(i, 0, { id: 'wa' + Math.random().toString(36).slice(2, 9), name: nextName(doc, 'workaxis'), type: 'workaxis', origin: o, dir: d, link: { sk: skId, e: e.id } });
      changed = true;
    }
  }
  return changed;
}

export function workPlaneFrame(f: WorkPlaneF, ev: (s: string) => number, work: WorkPlanes): Frame {
  const b = planeFrame(f.base, ev, work);
  const ang = ev(f.angle || '0');
  const n = rotateAbout(b.normal, b.xDir, ang);
  const y = rotateAbout(b.yDir, b.xDir, ang);
  const o = v3.add(b.origin, v3.mul(n, ev(f.offset || '0')));
  return { origin: o, xDir: b.xDir, yDir: y, normal: n };
}

/** Contorno 2D (coordenadas locales) de una entidad de boceto, para dibujar. */
export function entityOutline(e: SkEntity, ev: (s: string) => number): { pts: V2[]; closed: boolean } {
  switch (e.type) {
    case 'line': return { pts: [[ev(e.a[0]), ev(e.a[1])], [ev(e.b[0]), ev(e.b[1])]], closed: false };
    case 'rect': {
      const x = ev(e.x), y = ev(e.y), w = ev(e.w), h = ev(e.h);
      return { pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], closed: true };
    }
    case 'circle': {
      const cx = ev(e.cx), cy = ev(e.cy), r = ev(e.d) / 2;
      const pts: V2[] = [];
      for (let i = 0; i < 96; i++) { const a = (i / 96) * Math.PI * 2; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
      return { pts, closed: true };
    }
    case 'poly': return { pts: e.pts.map((p) => [ev(p[0]), ev(p[1])] as V2), closed: true };
    case 'npoly': return { pts: npolyPoints(ev(e.cx), ev(e.cy), ev(e.d), Math.round(ev(e.n)), ev(e.rot)), closed: true };
    case 'point': { const x = ev(e.cx), y = ev(e.cy); return { pts: [[x, y]], closed: false }; }
    case 'arc': {
      const cx = ev(e.cx), cy = ev(e.cy), r = ev(e.r), a0 = ev(e.a0), a1 = ev(e.a1);
      let sweep = a1 - a0; while (sweep <= 0) sweep += 360;
      const n = Math.max(8, Math.ceil(sweep / 4)), pts: V2[] = [];
      for (let i = 0; i <= n; i++) { const a = ((a0 + (sweep * i) / n) * Math.PI) / 180; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
      return { pts, closed: false };
    }
    case 'slot': return { pts: slotPoints(ev(e.x1), ev(e.y1), ev(e.x2), ev(e.y2), ev(e.w)), closed: true };
    case 'spline': {
      const P = e.pts.map((p) => [ev(p[0]), ev(p[1])] as V2);
      return { pts: splineSample(P, !!e.closed), closed: !!e.closed };
    }
    case 'ellipse': {
      const cx = ev(e.cx), cy = ev(e.cy), rx = ev(e.rx), ry = ev(e.ry), rot = (ev(e.rot) * Math.PI) / 180, pts: V2[] = [];
      for (let i = 0; i < 96; i++) { const t = (i / 96) * Math.PI * 2, x = rx * Math.cos(t), y = ry * Math.sin(t); pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]); }
      return { pts, closed: true };
    }
    case 'text': { const x = ev(e.x), y = ev(e.y), h = ev(e.size); const w = h * 0.62 * e.text.length, r = (ev(e.rot) * Math.PI) / 180;
      const R = (u: number, v: number): V2 => [x + u * Math.cos(r) - v * Math.sin(r), y + u * Math.sin(r) + v * Math.cos(r)];
      return { pts: [R(0, 0), R(w, 0), R(w, h), R(0, h)], closed: true }; }
  }
}

/** Tramos de Bézier cúbica de una spline de interpolación (Catmull-Rom) por los puntos dados. */
export function splineBeziers(P: V2[], closed: boolean): [V2, V2, V2, V2][] {
  const n = P.length, out: [V2, V2, V2, V2][] = [];
  if (n < 2) return out;
  const at = (i: number): V2 => closed ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    out.push([p1, [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6], [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6], p2]);
  }
  return out;
}
export function splineSample(P: V2[], closed: boolean, per = 16): V2[] {
  const out: V2[] = [];
  splineBeziers(P, closed).forEach(([a, b, c, d], i) => {
    for (let k = i === 0 ? 0 : 1; k <= per; k++) {
      const t = k / per, u = 1 - t;
      out.push([u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]]);
    }
  });
  if (closed && out.length) out.pop();
  return out.length ? out : P;
}

/** Ranura (colisa) de centro a centro, anchura w. */
export function slotPoints(x1: number, y1: number, x2: number, y2: number, w: number): V2[] {
  const r = w / 2, a = Math.atan2(y2 - y1, x2 - x1), pts: V2[] = [];
  for (let i = 0; i <= 24; i++) { const t = a + Math.PI / 2 + (i / 24) * Math.PI; pts.push([x1 + r * Math.cos(t), y1 + r * Math.sin(t)]); }
  for (let i = 0; i <= 24; i++) { const t = a - Math.PI / 2 + (i / 24) * Math.PI; pts.push([x2 + r * Math.cos(t), y2 + r * Math.sin(t)]); }
  return pts;
}

/** Polígono regular inscrito en el diámetro d. */
export function npolyPoints(cx: number, cy: number, d: number, n: number, rotDeg: number): V2[] {
  const r = d / 2, k = Math.max(3, Math.min(64, n)), pts: V2[] = [];
  for (let i = 0; i < k; i++) {
    const a = (rotDeg * Math.PI) / 180 + (i / k) * Math.PI * 2;
    pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
  }
  return pts;
}

export const isClosedEntity = (e: SkEntity) => e.type !== 'line' && e.type !== 'point' && e.type !== 'arc' && !(e.type === 'spline' && !e.closed);

export function entityArea(e: SkEntity, ev: (s: string) => number): number {
  const o = entityOutline(e, ev);
  if (!o.closed) return 0;
  let a = 0;
  for (let i = 0; i < o.pts.length; i++) {
    const p = o.pts[i], q = o.pts[(i + 1) % o.pts.length];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(a / 2);
}

export const ENTITY_NAMES: Record<SkEntity['type'], string> = {
  line: 'Línea', rect: 'Rectángulo', circle: 'Círculo', poly: 'Contorno', npoly: 'Polígono', point: 'Punto', arc: 'Arco', slot: 'Ranura',
  spline: 'Spline', ellipse: 'Elipse', text: 'Texto',
};

export const FEATURE_NAMES: Record<FeatureType, string> = {
  sketch: 'Boceto', extrude: 'Extrusión', revolve: 'Revolución', fillet: 'Empalme', chamfer: 'Chaflán', import: 'Sólido importado',
  hole: 'Agujero', pattern: 'Patrón', mirror: 'Simetría', shell: 'Vaciado', workplane: 'Plano de trabajo', loft: 'Solevación',
  sweep: 'Barrido', sm_face: 'Cara', sm_flange: 'Pestaña', rib: 'Nervio', coil: 'Bobina', split: 'División', draft: 'Inclinación',
  thicken: 'Engrosar', thread: 'Rosca', workaxis: 'Eje de trabajo', workpoint: 'Punto de trabajo',
  combine: 'Combinar', movebody: 'Mover cuerpo', derive: 'Pieza derivada', pathpattern: 'Patrón por trayectoria', sm_contour: 'Pestaña de contorno', sm_punch: 'Punzonado',
  sketch3d: 'Boceto 3D', surf_extrude: 'Superficie extruida', surf_revolve: 'Superficie de revolución', surf_loft: 'Superficie solevada', surf_patch: 'Parche', stitch: 'Coser', sm_loft: 'Pestaña solevada',
  sm_roll: 'Rodillo de contorno', sm_bend: 'Pliegue', sm_fold: 'Plegado', sm_seam: 'Costura de esquina', sm_rip: 'Rasgadura', sm_unfold: 'Desplegar', sm_refold: 'Volver a plegar', sm_mark: 'Marca', skpattern: 'Patrón de boceto',
  slot: 'Ranura', direct: 'Directa', delface: 'Eliminar cara', finish: 'Acabado', decal: 'Calcomanía', unwrap: 'Desenrollado', ruled: 'Superficie reglada', surftrim: 'Recorte', surfextend: 'Alargamiento', sculpt: 'Esculpido', replaceface: 'Sustitución de cara', repair: 'Reparación', ffbox: 'Forma libre', ffface: 'Cara libre', simplify: 'Simplificación', meshref: 'Malla', meshface: 'Cara ajustada', pointcloud: 'Nube de puntos', mold: 'Molde', delbody: 'Eliminar cuerpo',
};

export const OP_NAMES: Record<BoolOp, string> = { join: 'Unir', cut: 'Cortar', intersect: 'Intersección', new: 'Nuevo sólido' };

export function newDoc(): PartDoc {
  return {
    format: 'inv3d.part', version: 1, units: 'mm',
    iProperties: { partNumber: 'Pieza1', description: '', designer: '', material: 'Acero S275JR', revision: 'A' },
    parameters: [],
    features: [],
  };
}

let _seq = 0;
export const uid = (p = 'e') => `${p}${Date.now().toString(36)}${(_seq++).toString(36)}`;

/** Prefijos de los auxiliares: planos P1, P2…, ejes E1, E2…, puntos pt1, pt2… */
export const AUX_PREFIX: Partial<Record<FeatureType, string>> = { workplane: 'P', workaxis: 'E', workpoint: 'pt' };
export function nextName(doc: PartDoc, type: FeatureType): string {
  const base = AUX_PREFIX[type] ?? FEATURE_NAMES[type];
  let n = 1;
  const names = new Set(doc.features.map((f) => f.name));
  while (names.has(`${base}${n}`)) n++;
  return `${base}${n}`;
}

/** Bocetos ya consumidos por alguna operación (se ocultan). */
export function consumedSketches(doc: PartDoc): Set<string> {
  const s = new Set<string>();
  for (const f of doc.features) {
    if (f.type === 'extrude' || f.type === 'revolve' || f.type === 'sm_face' || f.type === 'rib' || f.type === 'coil' || f.type === 'sm_contour') s.add(f.profile);
    if (f.type === 'pathpattern') s.add(f.path);
    if (f.type === 'sm_punch' || f.type === 'sm_fold' || f.type === 'sm_rip' || f.type === 'sm_mark') s.add(f.sketch);
    if (f.type === 'sm_roll') s.add(f.profile);
    if (f.type === 'skpattern' || f.type === 'slot') s.add(f.sketch);
    if (f.type === 'sweep') { s.add(f.profile); s.add(f.path); }
    if (f.type === 'loft') f.sections.forEach((x) => s.add(x));
    if (f.type === 'hole') s.add(f.sketch);
    if (f.type === 'surf_extrude' || f.type === 'surf_revolve') s.add(f.profile);
    if (f.type === 'surf_loft') f.sections.forEach((x) => s.add(x));
    if (f.type === 'surf_patch') s.add(f.sketch);
    if (f.type === 'sm_loft') { s.add(f.a); s.add(f.b); }
    if (f.type === 'stitch' && !f.keep) f.surfaces.forEach((x) => s.add(x));
    if (f.type === 'thicken' && f.surface) s.add(f.surface);
  }
  return s;
}

/** Operaciones que generan o quitan material (las que se pueden repetir en patrones y simetrías). */
export const BODY_FEATURES: FeatureType[] = ['extrude', 'revolve', 'hole', 'loft', 'sweep', 'rib', 'coil', 'derive', 'sm_punch', 'stitch', 'sm_rip', 'slot', 'ffbox', 'simplify', 'mold'];

export function newSheetDoc(): PartDoc {
  const d = newDoc();
  d.iProperties.partNumber = 'Chapa1';
  d.sheet = { t: '2 mm', r: '2.5 mm', k: '0.273' };
  d.parameters = [];
  return d;
}

export function validateDoc(x: unknown): PartDoc {
  const d = x as PartDoc;
  if (!d || d.format !== 'inv3d.part' || !Array.isArray(d.features)) throw new Error('No es un fichero de pieza INV3D (.i3p) válido');
  d.parameters ??= [];
  d.iProperties ??= newDoc().iProperties;
  syncModelParams(d);
  return d;
}

/** Pieza de demostración: brida con taladros y empalme, totalmente paramétrica. */
export function demoDoc(): PartDoc {
  const d = newDoc();
  d.iProperties = { partNumber: 'BRIDA-DN80', description: 'Brida ciega de ejemplo', designer: '', material: 'Acero S275JR', revision: 'A' };
  d.parameters = [
    { name: 'D_ext', expr: '200 mm', comment: 'Diámetro exterior' },
    { name: 'e', expr: '18 mm', comment: 'Espesor de la brida' },
    { name: 'D_pc', expr: '160 mm', comment: 'Diámetro de círculo de pernos' },
    { name: 'd_t', expr: '18 mm', comment: 'Diámetro de taladro' },
    { name: 'D_cuello', expr: '110 mm', comment: 'Diámetro del cuello' },
    { name: 'h_cuello', expr: '30 mm', comment: 'Altura del cuello' },
  ];
  const holes: SkEntity[] = [0, 90, 180, 270].map((a, i) => ({
    id: `h${i}`, type: 'circle',
    cx: `D_pc/2*cos(${a + 45})`, cy: `D_pc/2*sin(${a + 45})`, d: 'd_t',
  }));
  d.features = [
    { id: 's1', name: 'Boceto1', type: 'sketch', plane: { kind: 'std', name: 'XY', offset: '0' },
      entities: [{ id: 'c0', type: 'circle', cx: '0', cy: '0', d: 'D_ext' }, ...holes] },
    { id: 'f1', name: 'Extrusión1', type: 'extrude', profile: 's1', distance: 'e', dir: 'normal', op: 'join' },
    { id: 's2', name: 'Boceto2', type: 'sketch', plane: { kind: 'std', name: 'XY', offset: 'e' },
      entities: [{ id: 'c1', type: 'circle', cx: '0', cy: '0', d: 'D_cuello' }] },
    { id: 'f2', name: 'Extrusión2', type: 'extrude', profile: 's2', distance: 'h_cuello', dir: 'normal', op: 'join' },
    { id: 'f3', name: 'Empalme1', type: 'fillet', radius: '3 mm', edges: { mode: 'circle', points: [] } },
  ];
  return d;
}

/** Nº de operaciones activas (las que quedan por encima de Fin de pieza) */
export function eopIndex(doc: PartDoc): number {
  if (doc.eop === undefined) return doc.features.length;
  if (doc.eop === '') return 0;
  const i = doc.features.findIndex((f) => f.id === doc.eop);
  return i < 0 ? doc.features.length : i + 1;
}
/** Pieza con solo las operaciones por encima de Fin de pieza */
export function eopTrim(doc: PartDoc): PartDoc {
  const n = eopIndex(doc);
  return n >= doc.features.length ? doc : { ...doc, features: doc.features.slice(0, n) };
}
/** Tras un cambio: las operaciones nuevas se insertan encima de Fin de pieza */
export function eopNormalize(prev: PartDoc, next: PartDoc) {
  if (next.eop === undefined) return;
  if (next.eop !== '' && !next.features.some((f) => f.id === next.eop)) { delete next.eop; return; }
  const ids = new Set(prev.features.map((f) => f.id));
  const k = eopIndex(next);
  const added = next.features.filter((f, i) => i >= k && !ids.has(f.id));
  if (!added.length) { if (eopIndex(next) >= next.features.length) delete next.eop; return; }
  next.features = next.features.filter((f) => !added.includes(f));
  next.features.splice(eopIndex(next), 0, ...added);
  next.eop = added[added.length - 1].id;
  if (eopIndex(next) >= next.features.length) delete next.eop;
}
