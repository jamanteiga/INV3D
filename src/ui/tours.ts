// Tutoriales guiados: cada paso resalta dónde actuar y avanza solo al cumplirse su condición
import type { State } from '../core/store';
import { useStore } from '../core/store';
import { activeSketch } from '../core/store';

export type Target = { path: string } | { sel: string; text?: string } | { world: () => number[] | null };
export interface Step { text: string; hint?: string; target?: Target; prep?: () => unknown; done?: (s: State) => boolean }
export interface Tour { id: string; title: string; desc: string; mins: number; needs?: string; steps: Step[] }

const S = () => useStore.getState();
type Occ = { id: string; name?: string; part: string; xf: { pos: number[] }; ins?: unknown; host?: string };
const occs = (s: State) => (s.kind === 'assembly' ? ((s.asm as unknown as { occurrences: Occ[] }).occurrences ?? []) : []);
const nOcc = (s: State) => occs(s).filter((o) => !o.host).length;
let base = 0, gaskets = 0; // recuentos al empezar un paso
const nGasket = (s: State) => occs(s).filter((o) => /junta/i.test(o.name ?? '')).length;
const mark = () => { base = nOcc(S()); gaskets = nGasket(S()); };
const settle = () => new Promise((r) => setTimeout(r, 1500)); // deja terminar la división automática
/** Punto medio del primer tramo recto rectangular (para señalarlo en el 3D) */
const ductMid = () => {
  const s = S(), o = occs(s);
  for (let i = 0; i + 1 < o.length; i++) if (/^Conducto \d+×\d+/.test(o[i].name ?? '')) { const a = o[i].xf.pos, b = o[i + 1].xf.pos; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; }
  return null;
};
const ensureHvac = async () => { if (S().kind !== 'assembly' || nOcc(S()) < 3) { const { exampleHvac } = await import('./examples'); await exampleHvac(); } };

export const TOURS: Tour[] = [
  {
    id: 'part', title: 'Primera pieza: boceto y extrusión', desc: 'Dibuja un rectángulo, termina el boceto y extrúyelo.', mins: 3,
    steps: [
      { text: 'Vamos a crear una pieza nueva. He abierto un documento de pieza vacío. Pulsa «Iniciar boceto 2D» y después haz clic en el plano horizontal (XY) en el área gráfica.', prep: () => { if (S().kind !== 'part' || S().doc.features.length > 3) S().newDocument('part'); }, target: { path: 'Modelo 3D › Iniciar boceto 2D' }, done: (s) => s.mode === 'sketch', hint: 'Los planos de origen aparecen al pulsar el botón; el plano XY es el horizontal.' },
      { text: 'Pulsa «Rectángulo» y dibújalo con dos clics en el área gráfica (esquina y esquina opuesta). Puedes escribir las medidas en las cotas flotantes: Tab cambia de cuadro, Intro crea.', target: { path: 'Boceto › Rectángulo' }, done: (s) => (activeSketch(s)?.entities.filter((e) => e.type === 'line').length ?? 0) >= 4 },
      { text: 'Rectángulo hecho. Pulsa «Terminar boceto» para volver al modelo 3D.', target: { path: 'Boceto › Terminar boceto' }, done: (s) => s.mode !== 'sketch' },
      { text: 'Ahora pulsa «Extrusión». El perfil (tu rectángulo) se elige solo.', target: { path: 'Modelo 3D › Extrusión' }, done: (s) => s.dialog?.kind === 'extrude' || s.doc.features.some((f) => f.type === 'extrude') },
      { text: 'Escribe la distancia (p. ej. 50 mm) en el panel de la derecha y pulsa Aceptar. Verás la vista previa mientras escribes.', target: { sel: '.props .fdlg-btns' }, done: (s) => s.doc.features.some((f) => f.type === 'extrude') && !s.dialog },
      { text: '¡Pieza creada! Doble clic sobre una cara abre la operación para editarla; la distancia ya es un parámetro (Herramientas › Parámetros). Pulsa Terminar.', target: { sel: '.browser' } },
    ],
  },
  {
    id: 'hvac', title: 'Primer tendido HVAC', desc: 'Coloca un conducto y encadena codo y recto desde su boca libre.', mins: 4,
    steps: [
      { text: 'He abierto un ensamblaje HVAC vacío. Pulsa «Conducto» en la pestaña HVAC.', prep: () => { if (S().kind !== 'assembly' || nOcc(S()) > 0) S().newDocument('asmHvac'); }, target: { path: 'HVAC › Conducto' }, done: (s) => !!s.dialog || nOcc(s) > 0 },
      { text: 'Elige rectangular 600 × 400 y longitud 1500 mm y pulsa Colocar. Al ser el primer componente te preguntará dónde ponerlo: acepta el origen.', target: { sel: '.modal' }, done: (s) => nOcc(s) >= 1 && !s.dialog },
      { text: 'Pulsa «Añadir» en Tendido y haz clic en la boca libre del conducto (el punto en su extremo). Se abre el centro de contenido con la sección de la boca ya puesta: elige «Codo», la dirección, y pulsa Colocar.', prep: async () => { await settle(); mark(); }, target: { path: 'HVAC › Tendido › Añadir' }, done: (s) => nOcc(s) >= base + 1, hint: 'Con «Recursivo» marcado el cuadro vuelve a abrirse desde la boca libre de la pieza nueva.' },
      { text: 'Sigue con un recto desde la boca libre del codo (o pulsa Terminar en el cuadro). Cada pieza nueva queda unida por sus ePoints, a 0 grados de libertad.', prep: mark, done: (s) => nOcc(s) >= base + 1 && !s.dialog },
      { text: '¡Tendido hecho! Clic derecho sobre cualquier pieza: Girar, Ramal ▸, Longitud del tramo… Doble clic: editar la pieza con su generador. Pulsa Terminar.', target: { sel: '.browser' } },
    ],
  },
  {
    id: 'cut', title: 'Cortar, dividir y cambiar longitudes', desc: 'Corta un tramo con bridas y junta, cambia su longitud y divide por máximos.', mins: 3, needs: 'hvac',
    steps: [
      { text: 'Uso el ensamblaje HVAC de ejemplo (o el tuyo). Haz clic derecho sobre el tramo recto señalado y elige «Cortar aquí (bridas + junta)».', prep: async () => { await ensureHvac(); await settle(); mark(); }, target: { world: ductMid }, done: (s) => nGasket(s) > gaskets, hint: 'El corte pone bridas solo en el corte y una junta EPDM entre ellas; lo de detrás no se mueve.' },
      { text: 'Ahora clic derecho sobre uno de los tramos › «Longitud del tramo…» y escribe 1800. Lo que va detrás se recoloca solo. Como 1800 mm pasa del máximo (1500 mm / 80 kg), el tramo se divide solo en unos instantes. Pulsa Siguiente cuando lo veas.', target: { world: ductMid } },
      { text: 'Los máximos se cambian en HVAC › Tendido › «Máximos y unidades» (por ensamblaje), en el proyecto o en Archivo › Opciones. Pulsa el botón resaltado para verlos.', target: { path: 'HVAC › Tendido › Máximos y unidades' }, done: (s) => s.dialog?.kind === 'segunits' },
      { text: 'Aquí ves longitud, peso y unidades de montaje. Cierra el cuadro y pulsa Terminar.', target: { sel: '.modal' } },
    ],
  },
  {
    id: 'insulate', title: 'Aislar el tendido', desc: 'Aísla todo el ensamblaje, mira el 3D translúcido y saca mediciones.', mins: 2, needs: 'hvac',
    steps: [
      { text: 'Pulsa «Aislamiento» en HVAC › Ingeniería.', prep: ensureHvac, target: { path: 'HVAC › Ingeniería › Aislamiento' }, done: (s) => s.dialog?.kind === 'insulate' },
      { text: 'Elige tipo (lana mineral) y espesor (30 mm) y pulsa «Aislar todo».', target: { sel: '.modal' }, done: (s) => occs(s).some((o) => o.ins) },
      { text: 'El aislamiento se ve translúcido. Mueve el deslizador de transparencia o cambia Ver a opaco u oculto. Prueba también «CSV» o «BC3» para las mediciones.', target: { sel: '.modal' } },
      { text: 'Es asociado: si cortas, alargas o mueves un tramo, se rehace solo. Cierra el cuadro y pulsa Terminar.' },
    ],
  },
  {
    id: 'fabdrw', title: 'Plano de fabricación automático', desc: 'Genera el plano con isométrica, desarrollos 1:1 y nesting.', mins: 2, needs: 'hvac',
    steps: [
      { text: 'Pulsa «Plano de fabricación» en HVAC › Ingeniería. Tarda unos segundos: calcula vistas, globos, desarrollos y nesting.', prep: ensureHvac, target: { path: 'HVAC › Ingeniería › Plano de fabricación' }, done: (s) => s.kind === 'drawing' },
      { text: 'Hoja 1: isométrica con globos, lista de piezas, peso total y CdG junto al cajetín. Haz clic en «Desarrollos 1:1» en el árbol de la izquierda.', target: { sel: '.browser', text: 'Desarrollos' }, done: (s) => s.kind === 'drawing' && (s.drw.page ?? 0) >= 1 },
      { text: 'Hoja 2: el desarrollo de cada chapa con su globo, nombre, cantidad y espesor. Rueda para acercar. Ahora haz clic en «Nesting 1:1».', target: { sel: '.browser', text: 'Nesting' }, done: (s) => s.kind === 'drawing' && (s.drw.page ?? 0) >= 2 },
      { text: 'Hoja 3: chapas de 2500 × 1250 por espesor, con globo, item, cantidad y espesor en cada pieza. Exporta a DXF desde la pestaña Exportar para cortar a escala real.', target: { path: 'Exportar › DXF' } },
    ],
  },
  {
    id: 'drw', title: 'Primer plano de una pieza', desc: 'Vista base, proyectadas, cotas y exportación.', mins: 4, needs: 'part',
    steps: [
      { text: 'He abierto una pieza de ejemplo y un dibujo nuevo. Pulsa «Base» en Colocar vistas.', prep: async () => { const { examplePart } = await import('./examples'); await examplePart(); S().newDocument('drawing'); }, target: { path: 'Colocar vistas › Base' }, done: (s) => s.dialog?.kind === 'drwview' || (s.kind === 'drawing' && s.drw.views.length > 0) },
      { text: 'Elige la pieza, la dirección (alzado) y la escala (automática) y pulsa Aceptar; después haz clic en la hoja para colocarla.', target: { sel: '.modal' }, done: (s) => s.kind === 'drawing' && s.drw.views.length > 0 },
      { text: 'Pulsa «Proyectada», haz clic en la vista base y después a su derecha y debajo para crear perfil y planta.', prep: mark, target: { path: 'Colocar vistas › Proyectada' }, done: (s) => s.kind === 'drawing' && s.drw.views.length >= 2 },
      { text: 'Arrastra cualquier vista para moverla: las proyectadas se mantienen alineadas. Ahora acota: pestaña Anotar › «Cota», dos clics en aristas y un clic para soltar.', target: { path: 'Anotar › Cota' }, done: (s) => s.kind === 'drawing' && s.drw.dims.length > 0 },
      { text: '¡Plano listo! Doble clic en el cajetín para rellenarlo y Exportar › PDF o DXF. Pulsa Terminar.', target: { path: 'Exportar › PDF' } },
    ],
  },
];

// para el panel de tutoriales: ¿qué tutorial corresponde a un tema?
export const TOUR_FOR: Record<string, string> = {
  start: 'part', sketch: 'part', skdraw: 'part', part: 'part', extrude: 'part',
  hvac: 'hvac', hvacgen: 'hvac', asm: 'hvac', place: 'hvac', create: 'hvac',
  cut: 'cut', segunits: 'cut', routeto: 'cut',
  insulate: 'insulate', eng: 'insulate',
  fabdrw: 'fabdrw', fab: 'fabdrw', nest: 'fabdrw',
  drw: 'drw', drwviews: 'drw', drwdims: 'drw', drwexp: 'drw',
};
