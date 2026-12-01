// Fichas ampliadas de la cinta: al dejar el ratón sobre un botón, descripción, atajo y enlace a la ayuda (Mayús+F1)
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../core/store';
import { HELP } from './helpdata';
import { openHelp } from './helpwin';
import { ribbonTab, setHoverTopic, tabTopic } from './helpctx';

/** etiqueta del botón → [descripción, tema] */
const R: Record<string, [string, string]> = {
  'Iniciar boceto 2D': ['Abre un boceto en un plano de origen, plano de trabajo o cara plana seleccionada.', 'sketch'],
  'Boceto 3D': ['Líneas, splines y hélices en el espacio para trayectorias y contornos.', 'loft'],
  'Extrusión': ['Da espesor a un perfil cerrado: unir, cortar o intersecar.', 'extrude'],
  'Revolución': ['Gira un perfil alrededor de un eje.', 'extrude'],
  'Solevación': ['Sólido entre dos o más perfiles en planos distintos.', 'loft'],
  'Barrido': ['Perfil a lo largo de una trayectoria.', 'loft'],
  'Nervio': ['Refuerzo desde un perfil abierto con espesor.', 'loft'],
  'Bobina': ['Muelles y hélices.', 'loft'],
  'Agujero': ['Asistente de taladro: simple, escariado, avellanado, roscado…', 'hole'],
  'Rosca': ['Rosca cosmética sobre una cara cilíndrica.', 'hole'],
  'Empalme': ['Redondea aristas con radio constante o variable.', 'fillet'],
  'Chaflán': ['Achaflana aristas.', 'fillet'],
  'Vaciado': ['Deja la pieza hueca con un espesor de pared.', 'fillet'],
  'Inclinación': ['Ángulo de desmoldeo en caras.', 'fillet'],
  'Rectangular': ['Patrón en dos direcciones.', 'pattern'],
  'Circular': ['Patrón alrededor de un eje.', 'pattern'],
  'Simetría': ['Copia simétrica respecto a un plano.', 'pattern'],
  'Plano': ['Plano de trabajo (desfase, ángulo, 3 puntos…).', 'workfeat'],
  'Eje': ['Eje de trabajo.', 'workfeat'],
  'Punto': ['Punto de trabajo.', 'workfeat'],
  'ePoint': ['Punto de conexión para unir piezas en el ensamblaje.', 'epoint'],
  'Línea': ['Líneas encadenadas; escribe longitud y ángulo en las cotas flotantes.', 'skdraw'],
  'Círculo': ['Círculo por centro o por 3 puntos.', 'skdraw'],
  'Arco': ['Arco por 3 puntos, centro o tangente.', 'skdraw'],
  'Cota': ['Cota de boceto: longitud, radio, diámetro o ángulo según la geometría.', 'skcons'],
  'Recortar': ['Quita el tramo de curva sobre el que haces clic.', 'skmod'],
  'Terminar boceto': ['Cierra el boceto y vuelve al modelo.', 'sketch'],
  'Cara': ['Chapa desde un perfil cerrado.', 'sheetfl'],
  'Pestaña': ['Pestaña plegada sobre una arista.', 'sheetfl'],
  'Pestaña de contorno': ['Perfil abierto barrido a lo largo de aristas.', 'sheetfl'],
  'Desarrollo': ['Patrón plano de la chapa con líneas de pliegue.', 'flat'],
  'Estilo de chapa': ['Espesor, radio, factor K y desahogos.', 'sheetstyle'],
  'Colocar': ['Coloca componentes desde documentos abiertos, el disco o la carpeta de trabajo.', 'place'],
  'Crear': ['Pieza nueva o del centro de contenido unida a una boca o cara.', 'create'],
  'Restringir': ['Restricciones entre caras, ejes y ePoints.', 'constrain'],
  'Conectar ePoints': ['Une todos los ePoints pendientes del mismo nombre y tipo.', 'epoint'],
  'Lista de materiales': ['Lista estructurada o de piezas; Excel.', 'bom'],
  'Añadir': ['Clic en una boca libre y elige la pieza siguiente; toma su sección.', 'hvac'],
  'Inserción espacial': ['Las piezas nuevas entran unidas a la boca libre; pulsa para cambiar a paramétrica.', 'place'],
  'Inserción paramétrica': ['La pieza sigue al cursor y se restringe después.', 'place'],
  'Dividir tramos': ['Divide los rectos que superen los máximos con bridas y juntas.', 'cut'],
  'Máximos y unidades': ['Longitud y peso máximos de este ensamblaje y unidades de montaje.', 'segunits'],
  'Calcular': ['Caudales, velocidades, pérdidas, circuito índice y ventilador.', 'calc'],
  'Soportes': ['Trapecios y ménsulas automáticos cada X mm.', 'supports'],
  'Aislamiento': ['Aislamiento asociado: tipo, espesor, vista y mediciones.', 'insulate'],
  'Plano de fabricación': ['Plano con isométrica y globos, desarrollos 1:1 y nesting.', 'fabdrw'],
  'Fabricación': ['Anidado, spools, unidades, etiquetas, tornillería, presupuesto, estados y planos.', 'fab'],
  'Holguras': ['Aviso al insertar piezas a menos de 25 mm de otras.', 'interf'],
  'Conducto': ['Conducto recto rectangular, circular, espiral u oval.', 'hvacgen'],
  'Codo': ['Codo con radio, con álabes, prensado o por gajos.', 'hvacgen'],
  'Transición': ['Transición entre secciones rectangular, circular u oval.', 'hvacgen'],
  'Derivación': ['Te, zapato, collarín, 45° o pantalón.', 'hvacgen'],
  'Espirotubo': ['Tubo espiral y accesorios EN 1506 / EN 12237, NWT, aislados y conducto estanco. Doble clic sobre una pieza la edita.', 'spiro'],
  'Medición espirotubo': ['Metros de tubo por Ø, accesorios por COPIC, manguitos, juntas EPDM y masas; Excel y BC3.', 'spirotake'],
  'Codos NWT': ['Codos 15–90° NWT (DET. 4D) con e y a de la TABLE 4G-2.', 'spironwt'],
  'Derivaciones NWT': ['Derivaciones 45° (también cónicas) y te 90° NWT.', 'spironwt'],
  'Reducciones / manguito NWT': ['Reducciones concéntrica y excéntrica y manguito NWT.', 'spironwt'],
  'Codos y te aislados': ['Tubo aislado, codos 15–90° y te 90° aislados (hojas 4I–4T).', 'spiroins'],
  'Reducción aislada': ['Reducción aislada hembra-hembra (DET. 4Ñ-1).', 'spiroins'],
  'Acoplamientos y tapas aisl.': ['Acoplamientos aislados macho / hembra y tapas aisladas.', 'spiroins'],
  'Conducto estanco': ['Tubo estanco TABLE 4U-2 y codos a tope TABLE 4V-2.', 'spirotight'],
  'Red': ['Red de conductos: dimensionado, equilibrado, ruido y generación.', 'ductnet'],
  'Tubo': ['Tubo ASME o EN con tamaño, schedule y material.', 'pipegen'],
  'Brida': ['Brida ASME B16.5/B16.47 o EN 1092-1.', 'pipegen'],
  'Tornillería y juntas': ['Tornillos, espárragos, tuercas, arandelas y juntas.', 'fastener'],
  'Fijación': ['Coloca la tornillería en todos los taladros iguales.', 'fastener'],
  'Spools': ['Spools, soldaduras e isométricos de tubería.', 'spools'],
  'Planos automáticos': ['Plano de montaje y planos de taller por pieza.', 'autodrw'],
  'Medir': ['Distancias, ángulos, áreas y propiedades.', 'measure'],
  'Interferencias': ['Componentes que se solapan.', 'interf'],
  'Analizar interferencias': ['Componentes que se solapan.', 'interf'],
  'Parámetros': ['Parámetros de usuario y de modelo con fórmulas.', 'params'],
  'eProperties': ['Nº de pieza, descripción, material…', 'params'],
  'Reglas': ['Reglas eLogic en JavaScript.', 'elogic'],
  'Base': ['Vista base del modelo con escala automática.', 'drwviews'],
  'Proyectada': ['Vistas proyectadas desde una vista padre.', 'drwviews'],
  'Sección': ['Vista de sección con rayado.', 'drwviews'],
  'Detalle': ['Vista de detalle ampliada.', 'drwviews'],
  'Globos automáticos': ['Un globo por elemento de la lista de piezas.', 'drwbom'],
  'Lista de piezas': ['Lista de piezas ligada a una vista.', 'drwbom'],
  'Cajetín': ['Plantilla del cajetín.', 'drwtb'],
  'DXF': ['Exporta el plano a DXF.', 'drwexp'],
  'PDF': ['Exporta el plano a PDF.', 'drwexp'],
  'Análisis de tensiones': ['FEM lineal: σ von Mises y coeficiente de seguridad.', 'fem'],
  'Cálculo': ['Pórtico 3D con comprobaciones EC3.', 'framecalc'],
};

interface Tip { x: number; y: number; label: string; title: string; desc?: string; topic: string }

export default function RibbonTips() {
  const [tip, setTip] = useState<Tip | null>(null);
  const timer = useRef<number>(0), hide = useRef<number>(0), btn = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const head = document.querySelector('header.ribbon'); if (!head) return;
    const restore = () => { const b = btn.current; if (b?.dataset.htitle !== undefined) { b.title = b.dataset.htitle; delete b.dataset.htitle; } btn.current = null; };
    const over = (e: Event) => {
      const b = (e.target as HTMLElement).closest('.rb-big, .rb-small, .rb-split > button:first-child') as HTMLElement | null;
      if (!b || b === btn.current) return;
      restore(); clearTimeout(timer.current); clearTimeout(hide.current);
      btn.current = b; const title = b.title; b.dataset.htitle = title; b.title = '';
      const label = (b.querySelector('span')?.textContent ?? title).trim();
      const kind = useStore.getState().kind;
      const [desc, t0] = R[label] ?? [undefined, undefined];
      const topic = t0 ?? tabTopic(ribbonTab(), kind) ?? 'start';
      timer.current = window.setTimeout(() => {
        const r = b.getBoundingClientRect();
        setTip({ x: Math.min(r.left, window.innerWidth - 330), y: r.bottom + 4, label, title: title !== label ? title : '', desc: title.length > 40 ? undefined : desc, topic });
        setHoverTopic(topic);
      }, 650);
    };
    const out = (e: Event) => {
      const to = (e as PointerEvent).relatedTarget as HTMLElement | null;
      if (btn.current && to && btn.current.contains(to)) return;
      if (to?.closest?.('.rtip')) return;
      clearTimeout(timer.current);
      hide.current = window.setTimeout(() => { setTip(null); setHoverTopic(null); }, 150);
      restore();
    };
    const down = () => { clearTimeout(timer.current); setTip(null); setHoverTopic(null); restore(); };
    head.addEventListener('pointerover', over); head.addEventListener('pointerout', out); head.addEventListener('pointerdown', down);
    return () => { head.removeEventListener('pointerover', over); head.removeEventListener('pointerout', out); head.removeEventListener('pointerdown', down); restore(); };
  }, []);
  if (!tip) return null;
  const t = HELP.find((h) => h.id === tip.topic);
  return (
    <div className="rtip" style={{ left: tip.x, top: tip.y }} onPointerEnter={() => clearTimeout(hide.current)} onPointerLeave={() => { setTip(null); setHoverTopic(null); }}>
      <div className="rtip-h">{tip.label}</div>
      {tip.title && <div className="rtip-t">{tip.title}</div>}
      {tip.desc && <div className="rtip-d">{tip.desc}</div>}
      {t && <div className="rtip-f"><span>Mayús+F1 para más ayuda</span><a href="#" onClick={(e) => { e.preventDefault(); setTip(null); setHoverTopic(null); openHelp(t.id); }}>Más información: {t.title}</a></div>}
    </div>
  );
}
