// Temas concretos de la ayuda (por orden y por cuadro de diálogo). Mismo formato que helpdata.ts.
import type { HelpTopic } from './helpdata';

export const MORE: HelpTopic[] = [
  // ---------- Empezar ----------
  { id: 'options', group: 'Empezar', title: 'Opciones de la aplicación', body: `
**Archivo › Opciones de la aplicación…** guarda los ajustes en este navegador (y en *inv3d-config.json* si hay carpeta de trabajo).
- **General**: usuario y empresa (cajetín), velocidad del zoom, estilo de iconos, idioma de unidades.
- **Materiales**: materiales propios con densidad, límite elástico y color.
- **Norma** por defecto (EN/UNE o SMACNA en HVAC; ASME o EN en tubería) y hoja por defecto de los planos.
- **Inserción**: espacial o paramétrica, holguras (25 mm), recursivo.
- **Tramos rectos de conducto**: longitud y peso máximos (1500 mm / 80 kg), reparto (longitud máxima + resto o partes iguales), remate mínimo, unión TDC o marco angular, espesor de junta y actualización automática. Ver [[segunits|Máximos y unidades de montaje]].
- **Carpeta y sesión**: carpeta de trabajo, autoguardado (minutos) y recuperación.
` },
  { id: 'clip', group: 'Empezar', title: 'Modo de recorte y vista de sección', body: `
**Vista › Vista de corte › Modo de recorte** (o el botón de la barra de vista) abre una barra flotante para ver el interior.
- **Plano**: oculta un lado; el deslizador lo mueve. **Franja**: solo se ve la rodaja entre dos planos.
- Planos XYc/XZc/YZc con **tapa** rellena; XY/XZ/YZ solo recorte; **\\*** plano libre.
- **⌖** designa el punto por el que pasa el plano (Mayús+F cara, Mayús+G arista, Mayús+V vértice).
- **R** invierte el lado; **×** quita el recorte.
` },
  // ---------- Modelado ----------
  { id: 'skdraw', group: 'Modelado', title: 'Boceto: dibujar', body: `
Pestaña **Boceto** (aparece al abrir un boceto).
- **Línea** (encadena; clic en el último punto o Esc termina), **círculo** (centro o 3 puntos), **arco** (3 puntos, centro, tangente), **rectángulo** (2 puntos, 3 puntos, centro), **ranura**, **polígono**, **elipse**, **spline**, **punto**, **texto** (Mayús+T).
- **Cotas flotantes**: al dibujar escribe el valor; **Tab** cambia de cuadro; **Intro** crea la entidad con su cota.
- **Línea eje** (trazo y punto) para revoluciones; **Construcción** para geometría auxiliar.
- **Referencias a objetos** (F3): punto final, medio, centro, cuadrante, intersección, perpendicular, tangente…
` },
  { id: 'skcons', group: 'Modelado', title: 'Boceto: restricciones y cotas', body: `
- **Restricciones**: coincidente, colineal, concéntrica, fija, paralela, perpendicular, horizontal, vertical, tangente, punto medio, simétrica, igual. Se aplican solas al forzar el cursor.
- **Cota** (D): lineal, horizontal, vertical, radio, diámetro, ángulo, punto-línea. Cada cota crea un parámetro (**d0, d1…**) y admite expresiones (\`d2 = d0/2\`).
- **Cotas de referencia**: muestran el valor sin imponerlo.
- Barra de estado: **grados de libertad**; la geometría totalmente restringida cambia de color.
- Arrastrar puntos y curvas: el solver recoloca respetando las restricciones.
` },
  { id: 'skmod', group: 'Modelado', title: 'Boceto: modificar', body: `
- **Recortar** y **alargar** (clic en el tramo), **desfase**, **empalme** y **chaflán 2D**.
- **Simetría**, **patrón rectangular y circular**, **mover**, **copiar**, **girar**, **escalar**.
- **Proyectar geometría** de la pieza (aristas, caras) y **proyectar ejes**.
- **Terminar boceto** vuelve al modelo; **Re Pág** mira al boceto de frente.
- Los perfiles deben ser lazos cerrados (líneas, arcos y splines unidos por sus extremos).
` },
  { id: 'extrude', group: 'Modelado', title: 'Extrusión y revolución', body: `
**Modelo 3D › Crear › Extrusión (E)** y **Revolución (R)**.
- Elige el **perfil** (región del boceto) y la **extensión**: *distancia* o *a través de todo*; **dirección** normal, inversa, simétrica o dos direcciones; **inclinación** opcional.
- Operación: **unir**, **cortar** o **intersecar** con el sólido existente; o **nuevo cuerpo**.
- Revolución: eje (línea eje del boceto, eje de trabajo o arista) y ángulo.
- Los valores crean parámetros (c1, c2…) editables en **Herramientas › Parámetros**.
- Doble clic en una cara del sólido abre la operación que la creó.
` },
  { id: 'loft', group: 'Modelado', title: 'Solevación, barrido, nervio y bobina', body: `
- **Solevación**: dos o más perfiles en planos distintos (también con raíles).
- **Barrido**: perfil a lo largo de una trayectoria (boceto 2D o 3D).
- **Nervio**: refuerzo desde un perfil abierto con espesor.
- **Bobina**: muelles y roscas helicoidales (paso, vueltas, altura).
- **Relieve**: texto o perfil grabado o en relieve sobre una cara.
` },
  { id: 'hole', group: 'Modelado', title: 'Agujero y rosca', body: `
**Modelo 3D › Modificar › Agujero** (asistente de taladro).
- Colocación: **en cara** (centro a dos aristas), en punto de boceto o concéntrico.
- Tipos: simple, **escariado**, **avellanado**, **roscado** (ISO métrica, UNC, UNF, G, R, NPT…), cónico, ranura, escalonado.
- Ajuste ISO 273 (ajustado, normal, holgado) para el tamaño de tornillo; escariados DIN 974.
- **Rosca**: cosmética sobre caras cilíndricas, con clase y a izquierdas.
- En los planos se genera la **nota de taladro** ISO 6410.
` },
  { id: 'fillet', group: 'Modelado', title: 'Empalme, chaflán, vaciado e inclinación', body: `
- **Empalme**: por aristas, todas las aristas de una cara, toda la pieza o **radio variable**.
- **Chaflán**: distancia, distancia y ángulo o dos distancias.
- **Vaciado**: espesor de pared quitando una o varias caras.
- **Inclinación** (desmoldeo): ángulo sobre caras respecto a una dirección.
- **Engrosar/Desfase**, **Dividir**, **Combinar** (booleanas), **Mover cuerpo**.
` },
  { id: 'pattern', group: 'Modelado', title: 'Patrones y simetría', body: `
- **Patrón rectangular**: dos direcciones con número y separación.
- **Patrón circular**: eje, número y ángulo (también sobre eje de trabajo).
- **Por boceto** (en los puntos de un boceto) y **por trayectoria**.
- **Simetría**: operaciones o cuerpo respecto a un plano.
` },
  { id: 'workfeat', group: 'Modelado', title: 'Operaciones de trabajo y SCU', body: `
**Modelo 3D › Operaciones de trabajo**: **planos** (desfase, ángulo, por 3 puntos, tangente…), **ejes**, **puntos** y **SCU**.
- Nombres automáticos: planos P1, P2…; ejes E1, E2…; puntos pt1, pt2…
- **Boceto en auxiliar**: boceto en un plano por un punto, paralelo a XY/XZ/YZ o normal a un eje.
- En el ensamblaje: **Ensamblar › Geometría de trabajo**.
` },
  { id: 'surface', group: 'Modelado', title: 'Superficies y forma libre', body: `
- **Superficie** extruida, de revolución, solevada, **reglada**, **parche** y **coser** (si cierra volumen pasa a sólido).
- **Recortar**, **alargar**, **sustituir cara**, **reparar cuerpos**, **esculpir**, **engrosar superficie**.
- **Forma libre**: caja y cara deformables por puntos de control; **Convertir**.
- **Ajustar a malla**: importa STL/OBJ y ajusta plano, cilindro o esfera.
` },
  { id: 'params', group: 'Modelado', title: 'Parámetros y eProperties', body: `
- **Herramientas › Parámetros (fx)**: parámetros de usuario con unidades y **fórmulas**; los de modelo (c1, c2…, d0, d1…) se editan aquí también.
- **eProperties** (Herramientas o clic derecho): nº de pieza, descripción, diseñador, **material**, revisión, nº de existencias, proyecto. Alimentan el **cajetín** y la **lista de materiales**.
- **Herramientas › Material** y **Aspecto**: densidad para la masa y color o acabado para la vista.
` },
  { id: 'elogic', group: 'Modelado', title: 'Reglas eLogic y eTrigger', body: `
**Administrar › Reglas (eLogic)**: reglas JavaScript que se ejecutan al cambiar parámetros, al guardar, a mano o con el botón **eTrigger**.
- Funciones: \`Param('L')\`, \`Param('L', 500)\`, \`eProp('description', 'Soporte')\`, \`Suppress('Extrusión2', true)\`, \`Material('…')\`, \`Mass()\`, \`Msg('…')\`.
- **eFamily**: tabla de familia de piezas (activar fila, generar miembros .i3p).
- **eOperaciones**: extraer e insertar operaciones reutilizables con sus cotas como parámetros (.i3f).
` },
  { id: 'epoint', group: 'Modelado', title: 'ePoints (puntos de conexión)', body: `
**Modelo 3D › ePoint**: puntos con dirección por los que se unen las piezas en el ensamblaje.
- Tipos: **coincidencia** (cara plana), **inserción** (eje de un cilindro, con radio) y **compuesto**.
- Creación por **centro de cara**, punto de cara, **círculo**, **3 aristas** (boca rectangular) u **oval**. Los de centro de cara siguen a la geometría.
- Los del mismo **nombre y tipo** se unen solos al colocar. Las piezas HVAC, de tubería y de espirotubo ya traen sus bocas (en espirotubo, con su género **macho** / **hembra**).
- En el 3D se dibujan con un **tamaño fijo en pantalla** (unos 8 px): no tapan la pieza al acercarse.
- Clic derecho en el árbol: activar/desactivar, renombrar, invertir dirección, usar como inserción.
` },
  { id: 'sheetfl', group: 'Modelado', title: 'Chapa: cara, pestaña y contorno', body: `
- **Cara**: chapa desde un perfil cerrado con el espesor del estilo.
- **Pestaña**: sobre una arista, con altura, ángulo, radio y posición (interior, exterior, plegado).
- **Pestaña de contorno**: perfil abierto barrido a lo largo de aristas.
- **Pestaña solevada**, **rodillo de contorno**, **dobladillo**, **pliegue** entre caras y **plegado** por línea.
- **Corte**, **punzonado**, **costura de esquina**, **rasgadura**: clic en una cara para bocetar en ella.
` },
  { id: 'sheetstyle', group: 'Modelado', title: 'Estilo de chapa (espesor, R, K)', body: `
**Chapa › Estilo de chapa**: espesor *t*, radio de plegado *R* y factor **K**.
- Al cambiar el espesor se propone el **R mínimo DIN 6935** y K = (0,65 + 0,5·log R/t)/2; botón *Usar recomendados*.
- **Desahogo de esquina** (R + t + holgura) cuando dos pestañas nacen en aristas contiguas.
- Tabla de valores recomendados por espesor (0,5–15 mm).
` },
  { id: 'flat', group: 'Modelado', title: 'Patrón plano y DXF', body: `
**Chapa › Patrón plano › Desarrollo**: la chapa desarrollada en 3D con líneas de pliegue (rojo) y marcas (azul).
- **Definir cara A**: desde qué cara se ve el desarrollo.
- **Cotas y DXF**: desarrollo 2D con rótulos de pliegue (ARRIBA/ABAJO, ángulo, R) y exportación DXF con capas **CORTE, PLIEGUE, TEXTO, MARCADO**.
- **Ir a pieza plegada** vuelve al modelo.
- En el ensamblaje: clic derecho sobre un componente de chapa › *Desarrollo de chapa…*.
` },
  // ---------- Ensamblaje ----------
  { id: 'place', group: 'Ensamblaje', title: 'Colocar y primer componente', body: `
**Ensamblar › Colocar (P)**: piezas abiertas, del disco (.i3p, STEP) o de la carpeta de trabajo.
- **Primer componente**: elige su ePoint (bocas ep1, ep2…, inserción u origen), el **punto de destino** (X, Y, Z) y la **orientación** (hacia dónde mira el ePoint y giro sobre su eje); queda fijo.
- **Inserción espacial**: las siguientes entran unidas a la boca libre seleccionada o a la última.
- **Inserción paramétrica**: la pieza sigue al cursor (X/Y/Z giran 90°, clic suelta, Esc termina) con imán sobre los ePoints.
` },
  { id: 'asmadv', group: 'Ensamblaje', title: 'Restricciones avanzadas y ensamblajes grandes', body: `
## Anchura (centrar)
*Ensamblar › Restringir › Avanzadas › Anchura*: dos caras de un componente y dos del otro (p. ej. los lados de una ranura y los de la pieza que entra). Los **planos medios** coinciden y las caras quedan paralelas; el *desfase* separa los planos medios.
## Límites de recorrido
En **Coincidir**, **Al ras** y **Ángulo**, casilla *Límites de recorrido* con *Mínimo* y *Máximo*: la distancia (o el ángulo) queda libre dentro de ese margen; al arrastrar el componente se para en los topes.
## Leva
1) la **superficie de la leva** (cualquier cara curva: se muestrea), 2) el **seguidor**: cara cilíndrica (rodillo, con su radio) o cara plana. El seguidor queda siempre en contacto. Ponle a la leva una unión de **rotación** y al seguidor una **corredera**, y *Conducir* la rotación.
## Trayectoria
1) una **arista** de un componente (se toman también las contiguas tangentes) o una **línea de esqueleto** (se toman las unidas), 2) la cara, eje o ePoint de B cuyo centro la sigue. Con *Conducir* la posición se fija en mm desde el inicio; en *Ensamblar › Conducir* se anima a lo largo de la trayectoria.
## Restricción inteligente: Alt + arrastrar
Mantén **Alt** y arrastra un componente desde una de sus caras hasta una cara, eje o plano de otro: al soltar se crea la restricción (cara-cara: *Coincidir*; eje-eje: *Coincidir* coaxial; cara-eje: *Tangente*). Mientras arrastras, la ayuda de abajo dice qué se va a crear. Ctrl+Z la deshace.
## Subensamblajes flexibles
Clic derecho sobre un subensamblaje en el árbol › **Subensamblaje flexible**: sus piezas no fijas se mueven en el ensamblaje según sus restricciones internas (un cilindro que se abre, una bisagra…) y se pueden restringir y arrastrar por separado. *Subensamblaje rígido* lo vuelve a tratar como un bloque. Las posiciones se guardan en el ensamblaje superior, sin cambiar el subensamblaje.
## Ensamblajes grandes
Barra de vista › *Ocultar/mostrar* › **Modo ensamblaje grande**: oculta las piezas de diagonal menor que la indicada (50 mm por defecto; la seleccionada siempre se ve), quita las aristas (salvo *Mantener aristas*) y la grapa del espirotubo. Abajo se indica cuántas piezas se ocultan. Con más de 300 piezas INV3D lo sugiere.
` },
  { id: 'constrain', group: 'Ensamblaje', title: 'Restringir y uniones', body: `
**Ensamblar › Restringir (R)** o clic derecho sobre una cara o eje.
- **Coincidir**, **al ras**, **ángulo**, **perpendicular**, **tangente**, **insertar**, **simetría**, **rígida** y **ePoint → ePoint**; con vista previa y **Aplicar** para encadenar.
- **Uniones**: rotación, corredera, cilíndrica, planar y bola con límites; **conducir** para animar.
- **Avanzadas**: **anchura** (centrar), **leva** y **trayectoria**; **límites de recorrido** en coincidir, al ras y ángulo; **Alt + arrastrar** crea la restricción sola. Ver [[asmadv|Restricciones avanzadas y ensamblajes grandes]].
- **Restricciones de movimiento**: engranajes (rotación-rotación) y piñón-cremallera.
- El árbol muestra en rojo las no satisfechas; **Mayús+F2** recalcula todo.
` },
  { id: 'create', group: 'Ensamblaje', title: 'Crear componente y centro de contenido', body: `
**Ensamblar › Crear ▾** (*Crear*, *Crear HVAC*, *Crear Mecánica*).
1. Clic en un **ePoint** o en una **cara** de un componente (Esc: sin referencia).
2. Se abre el **centro de contenido** (HVAC, espirotubo, tubería ASME/EN, tornillería) con la sección de la boca ya puesta, o *Modelar pieza nueva en contexto*.
3. **Colocar**: la pieza queda restringida a esa referencia. Con **Recursivo** se sigue desde su boca libre.
- Espirotubo: si las dos bocas son del mismo género se intercala solo el manguito (o el acoplamiento aislado); si los Ø no casan, aviso.
- Grupos del centro de contenido: *Espirotubo*, *Espirotubo NWT*, *Espirotubo aislado* y *Conducto estanco*.
` },
  { id: 'bom', group: 'Ensamblaje', title: 'Lista de materiales', body: `
**Ensamblar › Lista de materiales**: **estructurada** o **solo piezas**, con cantidad, nº de pieza, descripción, material, masa y longitudes de perfiles.
- **Por sistema** (impulsión, retorno…) en ensamblajes HVAC.
- Exportación a **Excel**.
- Los datos salen de las **eProperties** de cada pieza.
- **Material = COPIC**: si la pieza tiene código COPIC en eProperties › Nº de existencias, el campo Material muestra *COPIC 11281108*; las NWT de catálogo, *COPIC CAT. ID n* (TABLE 4G-1); el resto, su material. Los COPIC ocultos (codos aislados) no salen. Igual en la lista de piezas del plano, Excel y CSV.
- Para la medición del espirotubo en metros y unidades: [[spirotake|Medición de espirotubo]].
` },
  { id: 'interf', group: 'Ensamblaje', title: 'Interferencias y holguras', body: `
- **Inspeccionar › Interferencias** (ensamblaje): pares de componentes que se solapan, con su volumen y resaltado.
- **Detección de colisiones al mover** (Inspeccionar).
- **Holguras al insertar** (HVAC › Ingeniería › Holguras): aviso si la pieza nueva queda a menos de 25 mm de otra no unida.
` },
  { id: 'reps', group: 'Ensamblaje', title: 'Representaciones, estados y patrones', body: `
- **Representaciones de vista**: visibilidad y colores guardados.
- **Estados de modelo**: supresiones y posiciones alternativas.
- **Patrón de componentes** y **simetría de componente** asociativos.
- **Sustituir componente** manteniendo restricciones cuando los ePoints coinciden.
- **Subensamblajes**: .i3a dentro de .i3a.
` },
  { id: 'present', group: 'Ensamblaje', title: 'Presentación y explosionado', body: `
Pestaña **Presentación**: explosionado **automático** o manual (desplazamientos por componente), animación y grabación de **vídeo WebM**.
` },
  // ---------- HVAC ----------
  { id: 'hvacgen', group: 'HVAC', title: 'Generador de conductos y accesorios', body: `
**HVAC › Conducto, Codo, Transición, Derivación…** (o doble clic sobre una pieza HVAC para editarla).
- **Sección**: rectangular (W×H), circular (D), **espiral** o **oval plano**.
- **Uniones**: bridas **TDC**, marco angular, enchufe o sin unión; **espesor de chapa automático** (UNE/EN 1507, EN 12237, SMACNA) o manual.
- Codos con radio, rectos con **álabes**, prensados, por gajos; transiciones en cualquier combinación de formas; tes, zapatos, collarines, pantalones.
- **Actualizar pieza** la regenera en su sitio y mantiene sus uniones.
- Los rectangulares son chapa plegada con **desarrollo para corte**.
` },
  { id: 'routeto', group: 'HVAC', title: 'Tender hasta…', body: `
Clic derecho sobre una **boca libre** › **Tender hasta…**
- Destino: un **punto X, Y, Z** o **otra boca** (*Elegir boca de destino…*; queda unida a ella).
- Genera **rectos y codos de 90° ortogonales**; las longitudes descuentan lo que ocupa cada codo.
- Los rectos largos se **dividen** según los máximos (1500 mm / 80 kg).
- **Codos: 90° / 45°**: con 45° cada esquina se resuelve con dos codos de 45° y un tramo inclinado tan largo como permitan los tramos (si no cabe, esa esquina va a 90°). Vale para conductos, tubería y espirotubo.
- **Desde un espirotubo** (EN, NWT o aislado) o un **conducto estanco** tiende con piezas de **ese sistema**: tubos de hasta 3000 mm (6000 mm en estanco), codos del sistema (espiral 1·D, NWT 1,5·DN1, aislado DET. 4J-1, a tope TABLE 4V-2) y los **manguitos o acoplamientos** necesarios, con sus longitudes descontadas: la boca final queda justo en el destino.
` },
  { id: 'cut', group: 'HVAC', title: 'Cortar, dividir y longitud del tramo', body: `
Clic derecho sobre un **tramo recto**:
- **Cortar aquí (bridas + junta)** en el punto pulsado o **Cortar a…** una distancia desde la entrada: dos tramos con bridas solo en el corte y junta EPDM.
- **Dividir en tramos** (≤ máximos) y **HVAC › Tendido › Dividir tramos** para todo el ensamblaje.
- **Longitud del tramo…**: cambia la longitud y lo de detrás se recoloca.
- **Insertar en línea aquí…**: compuerta, silenciador, cortafuegos… y el tramo se parte a ambos lados.
- **Paso por mamparo aquí** (estanco o A-60): manguito, chapa de refuerzo y aislamiento.
![Menú contextual de un tramo recto](ctx.webp)
` },
  { id: 'segunits', group: 'HVAC', title: 'Máximos de tramo y unidades de montaje', body: `
**HVAC › Tendido › Máximos y unidades**.
- **Máximos** de longitud y peso **con bridas y juntas** (1500 mm / 80 kg por defecto). Orden de prioridad: ensamblaje → proyecto (.fdp › Opciones) → aplicación.
- División **por la longitud que cumple** (y el resto en la última) o en partes iguales; **remate mínimo** 300 mm.
- **Actualización automática** al cambiar el ensamblaje (no tras deshacer).
- **Unidades de montaje**: clic derecho › *Unidad de montaje ▸ Nueva unidad: elegir piezas con el ratón…*; la barra inferior muestra longitud, peso y ✓/✗. Si pasa de los máximos se ajusta sola.
` },
  { id: 'branch', group: 'HVAC', title: 'Ramal: sección, sistema y plantillas', body: `
Clic derecho › **Ramal ▸** (el componente y lo que arrastra detrás):
- **Seleccionar ramal**, **Cambiar sección del ramal…** (con reducción automática de 300 mm), **Copiar ramal…**, **Borrar ramal**.
- **Asignar sistema…** (impulsión, retorno, extracción…): colores y lista de materiales por sistema.
- **Soportes**, **Aislar ramal…**.
- **Guardar como plantilla…** y en una boca libre › *Insertar plantilla* › nombre.
` },
  { id: 'insulate', group: 'HVAC', title: 'Aislamiento', body: `
**HVAC › Ingeniería › Aislamiento**, clic derecho › *Aislamiento…* o en **Propiedades** del componente.
- **Asociado a cada pieza**: se rehace al cortar, dividir, cambiar longitud o sección, mover o borrar.
- Tipos: lana mineral, lana + aluminio, lana + chapa 0,6, **espuma elastomérica** e **interior** (reduce la sección libre).
- Espesores rápidos 20–50 mm con los mínimos **RITE** a la vista.
- **Ver**: translúcido (transparencia ajustable, 75 % por defecto), opaco u oculto. No se dibuja en las vistas del plano.
- **Mediciones** por tipo y espesor: m², m³, kg y acabado; **CSV** y **BC3**.
- **Piezas preaisladas**: el espirotubo aislado (tubo, aislado acústico, codos, te, reducción, acoplamientos y tapas) ya lleva su lana; *Aislar todo* las **omite** y lo indica, Propiedades no ofrece aislarlas y el clic derecho no muestra *Aislamiento…*.
![Cuadro Aislamiento](ins-dlg.webp)
` },
  { id: 'calc', group: 'HVAC', title: 'Calcular el tendido', body: `
**HVAC › Ingeniería › Calcular**.
- Caudales desde los **terminales** (clic derecho › *Caudal de diseño…*) sumados hasta el origen (UTA, fancoil o componente fijo).
- Por pieza: **velocidad**, pérdida por **fricción** (Darcy-Weisbach + Colebrook) y **singular**; **circuito índice**, equilibrado y **ventilador** (+10 %).
- Avisos de velocidad y pérdida unitaria máximas (8 m/s y 1,5 Pa/m por defecto).
- **Colores en el 3D**: por velocidad, sistema, estado o revisión. Exporta **CSV**.
` },
  { id: 'supports', group: 'HVAC', title: 'Soportes y pasos por mamparo', body: `
- **HVAC › Ingeniería › Soportes**: cada X mm (2500 por defecto) **trapecios** con carril 41×41 y varillas en horizontales (abrazadera en circulares) y **ménsulas a pared** en verticales.
- Se rehacen al repetir la orden; también por ramal.
- **Paso por mamparo** (clic derecho sobre un tramo): estanco o **A-60**, con manguito, chapa de refuerzo de 6 mm y aislamiento.
` },
  { id: 'ductnet', group: 'HVAC', title: 'Red de conductos (dimensionado)', body: `
**HVAC › Red**: trazado con líneas 3D del esqueleto y caudal por terminal.
- Dimensionado por **velocidad** o **pérdida unitaria** (espirotubo o rectangular), pérdidas, circuito índice, **equilibrado**, ventilador y **ruido** (VDI 2081, orientativo).
- **Aislamiento RITE**, mediciones (Excel y BC3) y **generación automática** de piezas en el ensamblaje.
- **Plano isométrico** con lista de piezas y tabla de tramos.
` },
  // ---------- Mecánica ----------
  { id: 'pipegen', group: 'Mecánica', title: 'Generador de tubería', body: `
**Mecánica › Tubo, Brida, Codo, Te, Reducción…** (o doble clic sobre una pieza de tubería).
- **ASME**: B36.10M/B36.19M, bridas B16.5 y B16.47, accesorios B16.9 y B16.11.
- **EN**: tubo EN 10220, bridas EN 1092-1 (tipos 01, 05, 11, 12, 13), accesorios EN 10253.
- Norma, **tamaño**, **schedule** o espesor, **clase/PN** y **material** (SA-106 Gr. B, SA-105N, P265GH, 1.4404…).
- Cada pieza lleva sus extremos como ePoints y su designación en las eProperties.
` },
  { id: 'fastener', group: 'Mecánica', title: 'Tornillería, juntas y fijación', body: `
- **Mecánica › Tornillería y juntas**: tornillos ISO 4014/4017, espárragos, tuercas, arandelas; ASME B18 para bridas; juntas planas y espirometálicas.
- **Mecánica › Fijación**: clic en la pared de un taladro; mide el espesor (sumando la junta), propone la métrica y coloca el conjunto en **todos los taladros iguales**.
- En bridas reconoce norma, clase y nº de pernos: ASME → espárrago + 2 tuercas; EN → tornillo + tuerca.
` },
  { id: 'pressure', group: 'Mecánica', title: 'Red de tuberías, presión y recipientes', body: `
- **Red de tuberías**: trazado, dimensionado por velocidad, pérdidas, espesores B31.3 / EN 13480, **categoría PED** por línea, vanos, generación de piezas e isométrico.
- **Comprobación a presión**: espesor de tubo, bridas P-T (B16.5 / EN 1092-1), refuerzo de derivaciones y vanos.
- **Recipiente EN 13445**: virola y fondos, prueba hidráulica, categoría PED y modelo 3D con tubuladuras.
` },
  { id: 'spools', group: 'Mecánica', title: 'Spools e isométricos', body: `
**Mecánica › Fabricación › Spools** (o Fabricación › Spools):
- La tubería se divide en cada unión embridada: **S-01, S-02…**
- **Soldaduras W-001…** (BW/SW) entre piezas del mismo spool y lista de corte.
- **Isométrico** con cotas, exportación **SVG** y **CSV**.
` },
  // ---------- Fabricación ----------
  { id: 'nest', group: 'Fabricación', title: 'Anidado de chapa', body: `
**Fabricación › Anidado**: todos los desarrollos del ensamblaje (rectos, codos, transiciones, virolas, piezas de chapa).
- Formatos **1000×2000**, **1250×2500** o **1500×3000** y separación ajustable; giro de 90°.
- Separado por **espesor y material**; % de aprovechamiento y kg comprados, netos y de recorte.
- **DXF** con capas HOJA, CORTE y TEXTO.
![Anidado](fab.webp)
` },
  { id: 'labels', group: 'Fabricación', title: 'Unidades, izado y etiquetas QR', body: `
- **Unidades e izado**: medidas, peso, **centro de gravedad** y peso de izado (+10 % por eslingas, ajustable); CSV.
- **Etiquetas QR**: PDF de piezas o de unidades con código, descripción, medidas, material, peso, sistema y estado. Formatos A4 2×7 o etiquetadora 100×50 mm.
` },
  { id: 'budget', group: 'Fabricación', title: 'Tornillería de montaje y presupuesto', body: `
- **Tornillería**: material de unión de todas las uniones embridadas (TDC, marco angular, juntas, espárragos de tubería); CSV.
- **Presupuesto** orientativo: chapa, tubería y otros por kg, aislamiento por m², soportes, juegos de unión, soldaduras y **horas** de taller y montaje. Precios editables; CSV.
` },
  { id: 'status', group: 'Fabricación', title: 'Estados y revisiones', body: `
- **Estados**: diseñada, revisada, fabricada, enviada, montada. Clic derecho › *Estado ▸* (pieza o ramal) o pestaña *Estados*; colores en el 3D.
- **Revisiones**: *Guardar revisión actual* y *Comparar con la actual*: nuevas (verde), modificadas (naranja) y eliminadas; CSV de cambios.
` },
  { id: 'autodrw', group: 'Fabricación', title: 'Planos automáticos', body: `
**Fabricación › Planos** (o Mecánica › Fabricación › Planos automáticos):
- **Plano de montaje**: alzado, planta e isométrica, globos y lista de piezas.
- **Planos de taller** por pieza distinta: alzado, perfil, planta, isométrica y desarrollo si es de chapa.
- Para el plano de fabricación con desarrollos y nesting ver [[fabdrw|Plano de fabricación automático]].
` },
  // ---------- Dibujo ----------
  { id: 'drwviews', group: 'Dibujo', title: 'Vistas del plano', body: `
Pestaña **Colocar vistas**.
- **Base** (escala automática) y **proyectadas** (4 lados) e isométrica.
- **Sección** (con rayado; escalonada con línea quebrada), **detalle**, **auxiliar**, **partida**, **recortada**, **corte parcial**, **desarrollo de chapa** con tabla de pliegues.
- **Mover**: arrastra; las proyectadas se enganchan a la alineación (Mayús: libre); Ctrl+arrastrar mueve en bloque.
- **Doble clic** en una vista: escala, etiqueta, aristas ocultas, marcas de centro, CdG.
- **Al cambiar la escala** de una vista, todo lo suyo la sigue: los **globos automáticos se vuelven a colocar** (flecha al centro visible, columnas a los lados, sin cruces) y las cotas, notas, recortes, detalles y líneas de sección se escalan; las proyectadas mantienen la alineación.
- **Supr** borra la vista con todo lo suyo.
` },
  { id: 'drwdims', group: 'Dibujo', title: 'Cotas y anotaciones', body: `
Pestaña **Anotar**.
- **Cotas**: lineal, alineada, desde línea base, por coordenadas, radio, diámetro, ángulo; con tolerancias y símbolos (Ø, □, R, M…). Tras elegir los puntos la cota sigue al ratón hasta el clic.
- **Recuperar cotas** del modelo (asociativas).
- **Tolerancias geométricas** ISO 1101, referencias, **acabado superficial**, **soldadura**, notas de taladro y rosca, marcas y líneas de centro.
- **Notas** multilínea (Intro = nueva línea) y texto con directriz.
` },
  { id: 'drwbom', group: 'Dibujo', title: 'Globos y lista de piezas', body: `
- **Anotar › Globos automáticos**: uno por elemento de la lista de piezas, con flecha al centro visible de cada componente y sin cruces. Se recolocan solos al cambiar la escala de la vista.
- **Globo** manual: clic en el componente y en la posición.
- **Lista de piezas** ligada a una vista; misma numeración que los globos.
- **Tablas**: de taladros, de revisiones y de pliegues.
` },
  { id: 'drwtb', group: 'Dibujo', title: 'Cajetín, hojas y estilos', body: `
- **Colocar vistas › Cajetín**: plantillas INV3D, ISO 7200 y compacto; celdas con campos del plano, propios o texto fijo; **importar DXF/DWG/DGN**.
- **Plantillas de hoja**: plano completo, bordes, revisiones y copyright desde DXF/DWG.
- **Hojas**: A4–A0 o **libres** a 1:1; varias hojas por plano.
- **Estilos** ISO / DIN / ANSI: cotas, flechas, decimales, unidades, diedro.
` },
  { id: 'drwexp', group: 'Dibujo', title: 'Exportar planos', body: `
Pestaña **Exportar**: **DXF** (capas ISO, a escala real en hojas libres), **PDF** de varias páginas y **SVG**.
` },
  // ---------- Otros entornos ----------
  { id: 'framecalc', group: 'Otros entornos', title: 'Cálculo de estructuras (EC3)', body: `
**Diseño › Cálculo** (ensamblaje con perfiles):
- Pórtico 3D por rigidez: **apoyos** (empotrado, articulado, rodillo), cargas en barras y nudos, peso propio, **combinaciones ELU/ELS**.
- Comprobaciones **EC3**: axil, flexión, cortante, interacción, **pandeo** y flechas; barras coloreadas por aprovechamiento; Excel.
- **Uniones EC3** (EN 1993-1-8): tornillos y cordones en ángulo.
` },
  { id: 'fem', group: 'Otros entornos', title: 'Análisis de tensiones (FEM)', body: `
**Inspeccionar › Análisis de tensiones** (pieza):
- **Caras fijas**, **fuerzas** o **presiones** sobre caras.
- Malla de hexaedros con tamaño ajustable; **σ von Mises** y desplazamiento en color con leyenda y **coeficiente de seguridad**.
- **Generador de formas**: optimización topológica con caras fijas y cargas.
` },
  { id: 'measure', group: 'Otros entornos', title: 'Medir', body: `
Pestaña **Medir › Medir** (pieza y ensamblaje): clic en vértices, aristas o caras.
- 1 entidad: coordenadas, longitud, radio, área, perímetro, normal, centroide.
- 2 entidades: distancia mínima, máxima o entre centros (ΔX/ΔY/ΔZ), **ángulo**, distancia entre planos o ejes.
- Precisión 0–6 decimales, historial y copiar.
` },
  { id: 'exchange', group: 'Archivos', title: 'Importar y exportar', body: `
- **Importar**: **STEP**, DXF, **DWG** (visor LibreDWG), nube de puntos (XYZ/CSV/PLY), malla STL/OBJ; metadatos de .ipt/.iam/.idw/.ipn.
- **Exportar**: STEP, STL, **3MF**, OBJ, **glTF**, **IFC4** (BIM, un elemento por componente), DXF, PDF, SVG.
- **IGES** no está disponible (usa STEP).
` },
  { id: 'spironwt', group: 'HVAC', title: 'Espirotubo NWT', body: `
**HVAC › Espirotubo › NWT · codos y derivaciones / NWT · reducciones y manguitos** (o *Codos NWT*, *Derivaciones NWT*, *Reducciones / manguito NWT* en la cinta).
- **Reducción concéntrica y excéntrica (DET. 4B-1 / 4B-2)**: macho DN1 · cordón 10 · cono **L = (DN1 − DN2) × 2** · cordón · macho DN2; la excéntrica con generatriz plana.
- **Manguito NWT (DET. 4C-1)**: macho a · cordón central 10 · macho a.
- **Codos (DET. 4D)**: 15°, 30°, 45°, 60° con R = DN1; **90° radio largo R1 = 1,5·DN1** (por defecto) y 90° radio corto R = DN1 (solo si no cabe el largo).
- **Derivaciones 45° (DET. 4E-2 / 4E-3)**: L2 = 1,4·DN3 + 60 y L3 = 0,7·DN1 + 0,5·DN3 + 30; la cónica con la generatriz plana del lado de la derivación. Si la derivación es reducida, el cuadro propone **te 45° igual + reducción 4B**.
- **Te 90° (DET. 4H-1)** y **te 90° aislada (DET. 4I-1)**: L, H, ØD1, ØD3 y masa **m** de las tablas 4H-1 / 4I-1.
- **e** y **a** por Ø según **TABLE 4G-2** (Ø80–125: e 0,5 / a 30; Ø160–300: e 0,8 / a 40). Junta EPDM opcional; ePoints en los cordones.
- Designación e **ID de la TABLE 4G-1** en eProperties (*COPIC CAT. ID n* en la lista de materiales).
` },
  { id: 'spiroins', group: 'HVAC', title: 'Espirotubo aislado', body: `
**HVAC › Espirotubo › Aislado** (o *Codos y te aislados*, *Reducción aislada*, *Acoplamientos y tapas aisl.* en la cinta). Piezas de **doble pared** (tubo interior, lana y camisa) con medidas y **masa = m de cada tabla**.
- **Tubo aislado / aislado acústico (DET. 4S-1 / 4T-1)**: Ød interior y ØD exterior **a ras en los dos extremos**, longitud libre hasta **3000 mm** (se escribe libremente y se limita al pulsar Intro o salir del campo). M por 3 m y COPIC; espesor e y COPIC del tubo interior según TABLE 4A-2.
- **Codos 15–90° (DET. 4J-1…4N-1)**: L del vértice al collar, R = L / tan(θ/2), gajos con cordón y collares de 50 mm. COPIC guardado pero **oculto**.
- **Reducción hembra-hembra (4Ñ-1)**, **acoplamiento macho (4O-1)** con machos Ød − 1 de 50 mm, **acoplamiento hembra (4P-1)**, **tapa macho (4Q-1)** y **tapa hembra (4R-1)**.
- **Uniones a tope**: las camisas topan. Entre dos bocas hembra (tubo con tubo, tubo con codo) se pone solo el **acoplamiento aislado macho**; entre dos macho, el **acoplamiento aislado hembra**.
- Son **piezas preaisladas**: el Aislamiento de HVAC › Ingeniería las omite.
- **Tender hasta…** desde un tubo aislado tiende con tubos aislados, codos aislados 90° y acoplamientos.
` },
  { id: 'spirotight', group: 'HVAC', title: 'Conducto estanco (soldadura a tope)', body: `
**HVAC › Espirotubo › Estanco · soldadura a tope** (o *Conducto estanco* en la cinta). Tubo de acero, **no es espirotubo**.
- **Conducto circular estanco (TABLE 4U-2)**: Ød 80–180 → ØD 88,9–193,7 × e 3,2–5,4; longitud libre (100–6000 mm), masa = M kg/m, COPIC.
- **Codos 90° y 45° de radio corto (TABLE 4V-2)**: ØD × e, radio a, masa y COPIC.
- Las uniones son a tope (soldadura): no llevan manguitos. **Tender hasta…** tiende con tubos de hasta 6000 mm y codos 90° a tope.
` },
  { id: 'spirotake', group: 'HVAC', title: 'Medición de espirotubo por COPIC', body: `
**HVAC › Ingeniería › Medición espirotubo** (ensamblaje).
- **Tubos en metros** por sistema y Ø, con el desglose de tubos (p. ej. *2 × 3000 + 1 × 1500 mm*).
- **Accesorios por unidades**, cada partida con su **COPIC**: código de 8 cifras, *CAT. ID n* (NWT de catálogo, TABLE 4G-1) o *(oculto)* en los codos aislados.
- **Resumen**: metros por Ø, nº de accesorios y de **manguitos / acoplamientos**, **abrazaderas con varilla** (HVAC › Ingeniería › Soportes), **juntas EPDM** de labio por Ø (una por extremo macho con junta) y **masa total** del modelo.
- **Exportar Excel** (hojas *Medición* y *Resumen*) y **Exportar BC3** (FIEBDC-3: un capítulo por sistema, una partida por COPIC).
- Se actualiza solo al cambiar el ensamblaje.
` },
  { id: 'hvaclink', group: 'Archivos', title: 'Componentes desde la app HVAC', body: `
La app **HVAC** (módulo 6 · Componentes) tiene en cada ficha con *Ver 3D* el botón **Exportar a INV3D**.
- **Espirotubo** EN/NWT, **aislado** y **estanco** (tubos, codos, derivaciones, te 90°, reducciones, acoplamientos y tapones) llegan como **piezas paramétricas** del generador de espirotubo, con sus bocas (ePoints), su COPIC y masa de tabla; se editan con doble clic como las creadas aquí.
- El resto (bridas, juntas, dampers, terminales, difusores, transiciones, válvulas, penetraciones…) llega con la **geometría de la ficha** reconstruida como sólido (placas, tubos, cilindros, revoluciones, troncos y solevaciones). El conducto de muestra y el mamparo que la ficha dibuja de contexto no se importan; lo que no se puede reconstruir (álabes, derivaciones con cuello, codos de dos radios) se indica en el aviso.
- **Dónde aparece**: si INV3D ya está abierto en otra pestaña del mismo navegador, se inserta en el **documento activo** — en un ensamblaje se coloca (con la inserción espacial, unido a la boca libre seleccionada); en una pieza o un dibujo se abre como **pieza nueva** sin guardar. Si INV3D no está abierto, HVAC lo abre en una pestaña nueva con el componente.
- No hay que configurar nada: las dos apps están en el mismo sitio (jamanteiga.github.io). Con varias pestañas de INV3D abiertas lo recibe la última que se usó.
` },
  { id: 'quick', group: 'Empezar', title: 'Manejo rápido: caja, radial y cotas 3D', body: `
## Caja de órdenes (Espacio)
Con el cursor sobre el área de trabajo pulsa **Espacio**: aparece junto al ratón una rejilla con las órdenes habituales del contexto (pieza, boceto, ensamblaje, plano). Escribe para **buscar** entre todas las órdenes y botones de la cinta; ↑/↓ y *Intro* ejecutan, *Esc* cierra. **👁** enseña dónde está la orden en la cinta; **＋** la añade a la caja.
## Buscar orden (Ctrl+K)
Abre la caja directamente en modo búsqueda.
## Menú radial (clic derecho)
Clic derecho en el 3D: alrededor del cursor salen 8 órdenes del contexto y **Repetir** la última; el menú contextual normal sigue al lado.
## Repetir
*Edición › Repetir* (o la posición norte del radial) vuelve a lanzar la última orden.
## Cotas en el 3D
En una pieza, pulsa una cara de una operación (extrusión, revolución, empalme, chaflán, vaciado, taladro, engrosar, nervio): aparece su cota principal en un cuadro editable; *Intro* aplica. En la tapa de una extrusión sale una **flecha naranja**: arrástrala para cambiar la distancia (Mayús = sin redondeo).
` },
  { id: 'partadv', group: 'Modelado', title: 'Pieza: guía, torsión, multicuerpo, vaciado y empalme cara a cara', body: `
## Solevación con curva guía o línea central
*Modelo 3D › Solevación*: además de las secciones, **Curva guía** (boceto o boceto 3D que toca el borde de las secciones) y **Línea central**. Con línea central las secciones se unen a lo largo de ella; con curva guía el tamaño de las secciones intermedias sigue a la guía (se escalan hasta tocarla).
## Barrido con torsión y escala
*Modelo 3D › Barrido*: **Torsión** (grados totales a lo largo de la trayectoria) y **Escala final** (1 = igual, 0,5 = la mitad). El perfil gira y cambia de tamaño de forma lineal.
## Multicuerpo
Con *Operación › Nuevo* (extrusión, revolución, barrido…) la pieza tiene varios cuerpos. En el árbol aparece **Cuerpos sólidos (n)** con el volumen de cada uno; clic derecho: *Ocultar / Mostrar*, *Mostrar solo este*, *Renombrar*, **Nueva pieza con este cuerpo**, *Crear componentes* (una pieza por cuerpo y un ensamblaje) y **Eliminar cuerpo** (operación en el historial). *Combinar* une, resta o interseca cuerpos.
## Vaciado con espesor por cara
*Modelo 3D › Vaciado*: *Clic en cara › Espesor distinto* y pulsa las caras que van con otro espesor; cada una sale en la lista con su valor editable (por defecto el doble del general). Las caras a eliminar se eligen con *Clic en cara › Eliminar*.
## Empalme cara a cara
*Modelo 3D › Empalme* › **Cara a cara (conjuntos A y B)**: pulsa las caras del conjunto A (azul) y, con *Conjunto B*, las del B (naranja); se empalman todas las aristas comunes entre una cara de A y una de B. El núcleo geométrico no admite retroceso (setback) en las esquinas: los vértices se resuelven con el empalme de esquina estándar.
` },
  { id: 'drwauto', group: 'Planos', title: 'Cotas automáticas, lista de cortes y vistas explosionadas', body: `
## Cotas automáticas
Selecciona una vista ortogonal y pulsa *Anotar › Cota › **Cotas automáticas*** (o el botón en las propiedades de la vista). Se acotan: las **medidas totales**, la **posición de los taladros** desde la esquina inferior izquierda (en línea base, abajo y a la izquierda), los **diámetros** (con el número de taladros iguales, p. ej. *4×Ø10*) y los **radios** distintos. Al repetir se sustituyen las cotas automáticas de esa vista; cada cota se puede mover o borrar.
## Lista de cortes (estructura)
En un plano de un ensamblaje con perfiles de estructura: *Anotar › Tabla › **Lista de cortes***. Agrupa las barras iguales y da cantidad, perfil, **L eje** (por la línea del perfil), **L máx.** (punta larga de ingletes y recortes), **ángulos de corte**, material, masa y totales. Se actualiza sola al cambiar la estructura.
## Vista explosionada
En las propiedades de una vista de ensamblaje, casilla **Vista explosionada**: el ensamblaje se dibuja con los desplazamientos del explosionado de la *Presentación* (automático o manual). Los globos y la lista de piezas siguen funcionando.
` },
  { id: 'simadv', group: 'Otros entornos', title: 'Ensamblaje a tensiones, análisis modal y simulación dinámica', body: `
## Tensiones en el ensamblaje
*Inspeccionar › Simulación › **Análisis de tensiones*** con un ensamblaje abierto: se elige la cara fija y las caras cargadas en cualquier componente. Todo el ensamblaje se voxeliza; las piezas que se tocan quedan **unidas** (contacto pegado) y cada una usa el módulo E de su material. Resultados en color (σ von Mises y desplazamiento) y coeficiente de seguridad con el Re indicado. Las piezas sueltas (sin contacto con el resto) no trabajan.
## Análisis modal
*Inspeccionar › Simulación › **Análisis modal*** (pieza o ensamblaje), o el botón *Modal (frecuencias)* del cuadro de tensiones: con las caras fijas elegidas calcula las primeras **frecuencias propias** (Hz) y sus **formas modales**. Pulsa un modo de la lista para verlo; *Animar* y *Amplitud* mueven la forma. Masa concentrada en los nudos con la densidad del material. Con elementos gruesos las frecuencias salen algo altas: afina el tamaño de elemento.
## Simulación dinámica
*Inspeccionar › Simulación › **Simulación dinámica*** en un ensamblaje con una unión de **rotación**, **corredera** o una restricción de **trayectoria** que hace de motor: *Desde/Hasta*, *Duración*, *Pasos* y **ley de movimiento** (cicloidal, armónica o velocidad constante), con o sin **gravedad**. *Simular* mueve el mecanismo y calcula, para cada componente, posición, velocidad y aceleración de su centro de gravedad, y el **par o fuerza del motor** y la **potencia** (dinámica inversa por energía). *Reproducir*, deslizador de tiempo, gráficas y **CSV**. No incluye rozamiento ni choques; inercias de giro aproximadas por la caja de cada pieza.
` },
  { id: 'datamgmt', group: 'Archivos', title: 'Empaquetar, bóveda (check-in/check-out) y exportación 3D', body: `
## Empaquetar (pack and go)
*Archivo › **Empaquetar (pack and go)…***: lista el documento activo y todo lo que usa (piezas, subensamblajes, origen de las vistas) y, si se marca, los planos abiertos que los usan. Se puede quitar alguno, poner **prefijo** y **sufijo** a los nombres (y al nº de pieza), ordenar en carpetas *Piezas / Ensamblajes / Planos* y añadir el **STEP**. Sale un ZIP con un *LEEME.txt*; cada fichero lleva sus piezas embebidas.
## Bóveda: check-in y check-out
*Archivo › **Bóveda…*** (o el indicador 🔒 de la barra de estado):
- **Check-in**: guarda una **versión** (con comentario, usuario y fecha) y deja el documento **protegido**: no se puede modificar.
- **Check-out**: lo retira para editar (indica quién).
- **Nueva revisión**: al hacer check-in pasa A → B → C… y la escribe en eProperties (y en el cajetín).
- **Deshacer check-out**: descarta los cambios y vuelve a la última versión.
- **Historial**: cada versión se puede **abrir** como copia.
Las versiones se guardan en el navegador y, con carpeta de trabajo, también en *_Boveda/*.
## Exportación 3D
- *Archivo › **Exportar visor 3D (HTML)***: un solo fichero .html con el modelo y un visor (girar, vistas, alámbrico, sección y medir) que se abre en cualquier navegador; necesita internet para cargar el visor.
- *Archivo › **Exportar ficha PDF 3D (vistas)***: PDF con isométrica, alzado, planta y perfil, datos de la pieza o lista de piezas.
Un PDF 3D interactivo (U3D/PRC) no se puede generar desde el navegador: el visor HTML hace ese papel.
` },
  { id: 'hvacx', group: 'HVAC', title: 'Catálogo ampliado HVAC: terminales, regulación, equipos, split/VRF, accesorios y naval', body: `
*HVAC › Catálogo ampliado › Catálogo* (o *Crear componente* en la pestaña HVAC, al final de la lista). Cada elemento tiene sus **ePoints**: las bocas se llaman *Conducto W×H* o *Conducto ØD* y se unen solas con conductos de la misma sección. Si se abre desde una boca libre, el elemento **toma la sección** de esa boca. **Doble clic** sobre el componente vuelve a abrir su diálogo para cambiarlo.
## Difusión
- **Difusor lineal de ranuras** (1–6 ranuras, plenum con boca), **rotacional (swirl)**, **tobera** de largo alcance, **desplazamiento** (circular, semicircular, rectangular) y **viga fría** activa/pasiva con conexiones de agua Cu Ø15.
## Rejillas y bocas
- **Toma exterior antilluvia** (lamas de 50/100/150 mm y malla), **rejilla de suelo** con caja y **boca de extracción** de disco.
## Regulación
- **Caja VAV / CAV** (entrada circular, salida rectangular con caja atenuadora o circular), compuerta **antirretorno**, de **sobrepresión** con contrapeso, **motorizada** (actuador 24/230 V) y de **control de humos** EN 12101-8.
## Equipos
- **Ventilador en línea** (circular o en caja), **extractor de cubierta**, **recuperador de calor** (4 bocas), **UTA modular** por secciones (escribe las letras: C compuertas, F filtro, G bolsas, B batería, R placas, T rotativo, V ventilador, S silenciador, H humectador, E vacía), **batería** de agua/DX/eléctrica, **caja de filtros** y **campana de cocina**.
## Split / VRF
- **Unidad interior** (mural, cassette, conductos, suelo-techo), **unidad exterior** (split o VRF por módulos), **línea frigorífica** líquido + gas con su coquilla (diámetros por capacidad) y **derivación refnet**. Las conexiones de cobre se llaman *Tubo Cu ØX* y casan entre sí.
## Accesorios de conducto
- **Registro de inspección** (EN 12097), **lona antivibratoria**, **toma de medida**, conducto de **panel de lana de vidrio**, **textil** y **resistente al fuego EI** (chapa + placas de silicato, que se colocan juntas).
## Naval
- **Seta de ventilación** (brazolas 450/760/900 mm), **cuello de cisne** con cierre de flotador o clapeta, **cierre estanco** con tapa y trincas, **compuerta A-60** y **paso de cubierta / mamparo**.
## Selección y balance
*HVAC › Catálogo ampliado › Selección VAV / difusores* y *Balance de presiones*:
- **VAV**: con el caudal máximo, el mínimo y el NC admisible propone el diámetro (rango regulable y ruido radiado orientativo) y crea la caja.
- **Difusores**: por tipo, caudal, número y NC, da velocidad de cuello, NC estimado y alcance; crea el difusor elegido.
- **Balance de presiones**: recintos con impulsión, extracción, rendijas (cm²) y presión objetivo, y transferencias entre recintos; calcula el caudal neto, la presión resultante (Q = 0,827·A·√Δp) y el caudal que falta. Exporta a CSV.
Los niveles sonoros son orientativos: confírmalos con el catálogo del fabricante.
` },
  { id: 'mechx', group: 'Mecánica', title: 'Válvulas, accesorios de línea, soportes, instrumentación, otros materiales y PCI', body: `
*Mecánica › Catálogo ampliado* (o *Crear componente* en la pestaña Mecánica). Al abrirlo desde el extremo de una tubería toma su **norma, tamaño y clase/PN**. **Doble clic** sobre el componente vuelve a abrir su diálogo.
## Válvulas
- Compuerta, globo, bola, mariposa (wafer), retención, macho y aguja; extremos con **bridas**, **para soldar** o **roscados**; accionamiento **manual** (volante o palanca), **reductor**, **eléctrico** o **neumático**.
- Longitud entre caras **ASME B16.10** (clase 150 y 300; 600+ orientativa) o **EN 558** (series 1, 14, 15 y 20). Los extremos con brida tienen el ePoint *Cara brida …* y casan con bridas y juntas del mismo tamaño y clase.
## Accesorios de línea
- **Filtro en Y y de cesta**, **purgadores** (termodinámico, boya, cubeta invertida, termostático), **mirillas**, **juntas de expansión** axial, angular y de goma.
## Soportes
- **Patín, guía, anclaje, abarcón, abrazadera con varilla, muelle variable y constante** (origen en el eje del tubo, apoyando hacia −Y).
- **Soportes automáticos** (*Catálogo ampliado › Soportes automáticos*): recorre los tubos rectos y reparte soportes con el vano máximo (acero ASME B31.1 / MSS SP-58; cobre, inox, plásticos y multicapa con los suyos); los verticales llevan abrazadera. Se rehacen al repetir y se pueden quitar.
## Instrumentación
- **Vaina termométrica**, **manómetro** (sifón y válvula), **termómetro**, **presostato**, **caudalímetro** (electromagnético, vórtex, ultrasónico, placa de orificio) y **válvula de seguridad** (salida dos tamaños mayor).
## Otros materiales
- **Cobre** EN 1057, **inoxidable de prensar** EN 10312, **PVC** EN 1452, **PE100**, **PP-R**, **multicapa** y **acero ranurado**: tubo, codos 90°/45°, te, manguito/acoplamiento ranurado, reducción y tapón. Los extremos se llaman *Tubo Cu Ø22*, *Tubo PE Ø63*… y casan dentro del mismo sistema.
## Protección contra incendios
- **Rociadores** (colgante, montante, pared, oculto; K57–K363), **BIE 25/45**, **hidrantes** de columna y arqueta, **toma de columna seca** y **puesto de control** (húmedo, seco, preacción, diluvio).
- **Hazen-Williams**: demanda del rociador más desfavorable por riesgo EN 12845 (densidad, área, K) y presión necesaria tramo a tramo (p = 6,05·10⁵·L·Q^1,85/(C^1,85·d^4,87), desnivel y longitud equivalente).
## Flexibilidad
- Configuración **en L, en Z o lira**, material (acero al carbono, 316L, cobre), Ø, espesor, radio del codo y temperaturas: dilatación, **fuerza y momento en anclajes**, tensión S<sub>E</sub> con el SIF del codo y comparación con **S<sub>A</sub> = f·(1,25·Sc + 0,25·Sh)** (B31.3; EN 13480 análogo); da la longitud mínima del tramo flector. Método simplificado (voladizo guiado).
## Aislamiento RITE de tuberías
- Espesores de **RITE IT 1.2.4.2.1** por Ø exterior y temperatura (calientes y fríos, interior y exterior) con corrección por **λ**; **Aislar todas las tuberías** (o la rama seleccionada) crea coquillas asociadas en tubos y codos, y la **medición** da metros, m² y m³ por Ø y espesor (CSV).
` },
  { id: 'whatsnew', group: 'Empezar', title: 'Novedades recientes', body: `
## 0.84.1
- Los cuadros de diálogo caben siempre en la pantalla: altura limitada a la ventana con desplazamiento interior; *Crear componente* más ancho y compacto.
## 0.84
- **Catálogo ampliado HVAC**: difusores lineales, rotacionales, toberas, desplazamiento y vigas frías; toma exterior, rejilla de suelo y boca de extracción; VAV/CAV y compuertas antirretorno, sobrepresión, motorizadas y de humos; ventilador en línea, extractor de cubierta, recuperador, UTA modular, batería, caja de filtros y campana; split/VRF con líneas frigoríficas y refnet; registros, lonas, tomas, panel de lana de vidrio, textil y EI; naval (setas, cuellos de cisne, cierres estancos, A-60, pasos de cubierta). Ver [[hvacx|Catálogo ampliado HVAC]].
- **Selección de VAV y difusores** por caudal y ruido y **balance de presiones** por recinto.
- **Mecánica**: válvulas ASME B16.10 / EN 558 con actuador, filtros, purgadores, mirillas, juntas de expansión, soportes (y **soportes automáticos** por vanos), instrumentación, cobre / inox prensar / PVC / PE / PP-R / multicapa / ranurado, PCI con **Hazen-Williams**, **flexibilidad** simplificada y **aislamiento RITE** de tuberías con medición. Ver [[mechx|Válvulas, soportes, materiales y PCI]].
## 0.81.2
- **Juntas en Mecánica › Añadir / Crear componente**: grupo *Juntas* con plana EN 1514-1, espirometálica EN 1514-2, plana ASME B16.21 y espirometálica ASME B16.20, con el tamaño (NPS · Clase o DN · PN) de la brida elegida. La junta tiene un ePoint en cada cara: queda **apoyada contra la cara de la brida** (antes salía metida en ella) y la brida siguiente se une a su otra cara. También tornillería ASME (tornillo, espárrago, tuerca 2H, arandela F436).
## 0.81.1
- **Tubo espiral con longitud libre** (HVAC › Espirotubo › Tubo espiral): se escribe cualquier longitud de 50 a 6000 mm; los botones 500…6000 dan las de catálogo.
## 0.81
- **Datos**: **empaquetar** (pack and go), **bóveda** con check-in/check-out, versiones y revisiones, **visor 3D HTML** y **ficha PDF** con vistas. Ver [[datamgmt|Empaquetar, bóveda y exportación 3D]].
## 0.80
- **Cálculo**: **tensiones en ensamblajes** con contactos unidos, **análisis modal** (pieza y ensamblaje) y **simulación dinámica** de mecanismos. Ver [[simadv|Ensamblaje a tensiones, análisis modal y simulación dinámica]].
## 0.79
- **Planos**: **cotas automáticas**, **lista de cortes** de estructura y **vistas explosionadas**. Ver [[drwauto|Cotas automáticas, lista de cortes y vistas explosionadas]].
## 0.78
- **Pieza**: solevación con **curva guía** y **línea central**, barrido con **torsión** y **escala**, carpeta **Cuerpos sólidos** (ocultar, eliminar, pieza nueva por cuerpo), **vaciado con espesor por cara** y **empalme cara a cara**. Ver [[partadv|Pieza: guía, torsión, multicuerpo…]].
## 0.77
- **Ensamblaje**: restricciones de **anchura**, **leva** y **trayectoria**, **límites** en coincidir/al ras/ángulo, **Alt + arrastrar** (restricción inteligente), **subensamblajes flexibles** y **modo ensamblaje grande**. Ver [[asmadv|Restricciones avanzadas y ensamblajes grandes]].
## 0.76
- **Manejo rápido**: *Espacio* abre la **caja de órdenes** del contexto (con buscador), *Ctrl+K* busca cualquier orden, **clic derecho en el 3D** muestra el **menú radial** (8 órdenes + *Repetir*) y al pulsar una cara de una operación aparece su **cota editable en el 3D** (en extrusiones, flecha naranja para arrastrar). Ver [[quick|Manejo rápido]].
## 0.75
- **Componentes desde la app HVAC**: botón *Exportar a INV3D* en las fichas del módulo 6. Ver [[hvaclink|Componentes desde la app HVAC]].
## 0.74.1
- **Tríada de orientación** X/Y/Z en la esquina inferior izquierda del 3D.
## 0.74
- Espirotubo: **cambiar Ø del ramal** con reducción, **convertir el ramal** a EN / NWT / aislado, **insertar derivación** en mitad de un tubo, **abrazaderas** automáticas y **Tender hasta con codos de 45°**.
## 0.73
- **Doble clic en espirotubo** abre su generador para editarlo; [[spirotake|Medición de espirotubo]] por COPIC con Excel y BC3.
## 0.72
- **Girar** también en el panel Propiedades; **manguitos automáticos** entre bocas del mismo género; aviso de Ø que no casan; **Tender hasta** con piezas de espirotubo, aislado o estanco.
## 0.71
- Sección **Girar** en la ventana del doble clic: eje del ePoint, ejes / planos de la pieza o globales, 15–270° y ángulo libre. Ver [[asmmove|Mover, girar y ramales]].
## 0.70
- Tubo aislado **a ras** (DET. 4S-1 / 4T-1) con longitud editable; **piezas preaisladas** sin aislamiento adicional; COPIC en el campo Material de la lista de materiales; TABLE 4A-2; [[spirotight|conducto estanco]] y codos a tope.
## 0.64–0.69
- [[spironwt|Espirotubo NWT]] (reducciones, manguito, codos, derivaciones y tes) y [[spiroins|espirotubo aislado]] (codos, te, reducción, acoplamientos y tapas); ePoints más pequeños en el 3D.
## 0.60–0.63
- Ventana de ayuda, ayuda dinámica (Mayús+F1), tutoriales guiados y ejemplos; nesting en la hoja 3 del plano de fabricación; globos que se recolocan al cambiar la escala.
` },
];

/** Consejo breve de cada tema para la ayuda dinámica */
export const TIPS: Record<string, string> = {
  start: 'Archivo › Nuevo para empezar; Ctrl+S guarda. Usa el árbol de la izquierda y las Propiedades de la derecha.',
  helpuse: 'Contenido, Índice y Buscar a la izquierda; Mayús+F1 abre la ayuda de lo que estés haciendo.',
  view: 'Botón central gira, Mayús+central desplaza, rueda = zoom, T = zoom todo, Esc cancela.',
  options: 'Los ajustes se recuerdan en este navegador y en inv3d-config.json de la carpeta de trabajo.',
  clip: 'Arrastra el deslizador para mover el plano; ⌖ elige el punto en el modelo; × quita el recorte.',
  sketch: 'Dibuja, restringe y acota; Terminar boceto vuelve al modelo.',
  skdraw: 'Escribe el valor en la cota flotante, Tab cambia de cuadro, Intro crea.',
  skcons: 'Mira los grados de libertad en la barra de estado: 0 = totalmente restringido.',
  skmod: 'Recortar: clic en el tramo que sobra. Los perfiles deben quedar cerrados.',
  part: 'Selecciona una cara y pulsa S para bocetar en ella; doble clic en una cara edita su operación.',
  extrude: 'Elige el perfil, la distancia y si une, corta o interseca. Los valores son parámetros c1, c2…',
  loft: 'Solevación: perfiles en planos distintos. Barrido: perfil + trayectoria.',
  hole: 'Elige la cara y las distancias a dos aristas; el tipo de taladro define la nota del plano.',
  fillet: 'Empalme por aristas, cara o pieza entera; radio variable disponible.',
  pattern: 'Número, separación o ángulo; también sobre un eje de trabajo.',
  workfeat: 'Los planos P1, P2… y ejes E1, E2… sirven para bocetos y restricciones.',
  surface: 'Coser superficies cerradas las convierte en sólido.',
  params: 'Las fórmulas pueden usar otros parámetros: L2 = L1/2.',
  elogic: 'Param(), eProp() y Suppress() en reglas JavaScript; eTrigger las lanza a mano.',
  epoint: 'Las piezas se unen por ePoints del mismo nombre y tipo.',
  sheet: 'Clic en una cara + S para bocetar y luego Corte o Punzonado.',
  sheetfl: 'Pestaña: elige la arista, altura y ángulo; la posición define si suma por dentro o por fuera.',
  sheetstyle: 'Usar recomendados aplica R mínimo y K de DIN 6935 para el espesor.',
  flat: 'Cotas y DXF exporta el desarrollo con capas CORTE, PLIEGUE, TEXTO y MARCADO.',
  asm: 'P coloca, R restringe; los ePoints con el mismo nombre se unen solos.',
  place: 'El primer componente queda fijo; con inserción espacial los siguientes entran unidos a la boca libre.',
  constrain: 'Elige las dos geometrías, revisa la vista previa y Aplicar para encadenar.',
  asmmove: 'Girar en el panel Propiedades o en el doble clic: eje, punto de giro y 15–270°; Ctrl+Z deshace.',
  create: 'Clic en una boca: el centro de contenido sale con su sección; Recursivo para seguir tendiendo.',
  bom: 'Estructurada o solo piezas; el campo Material muestra el COPIC si la pieza lo tiene.',
  interf: 'Las interferencias se resaltan en rojo con su volumen.',
  reps: 'Los estados de modelo guardan supresiones y posiciones.',
  present: 'Explosionado automático y vídeo WebM.',
  hvac: 'Añadir: clic en una boca libre y elige la pieza; toma la sección de la boca.',
  hvacgen: 'Actualizar pieza regenera el componente en su sitio y mantiene las uniones.',
  routeto: 'Tender hasta otra boca crea rectos y codos de 90° del mismo sistema y la deja unida.',
  cut: 'Cortar aquí pone bridas + junta solo en el corte; lo de detrás no se mueve.',
  segunits: 'Máximos con bridas y juntas incluidas; la unidad se ajusta sola si los supera.',
  branch: 'Ramal = el componente y todo lo que cuelga detrás de él.',
  spiro: 'Doble clic sobre una pieza de espirotubo la edita; entre bocas del mismo género el manguito se pone solo.',
  spironwt: 'e y a salen de la TABLE 4G-2; el 90° de radio largo (1,5·DN1) es el de por defecto.',
  spiroins: 'Tubo y camisa a ras; entre dos bocas hembra se pone solo el acoplamiento aislado macho.',
  spirotight: 'Uniones a tope por soldadura: sin manguitos; tubos hasta 6000 mm.',
  spirotake: 'Metros de tubo por Ø y accesorios por COPIC, abrazaderas y juntas; exporta a Excel o BC3.',
  hvaclink: 'En HVAC › 6 · Componentes, «Exportar a INV3D» crea la pieza aquí; el espirotubo llega paramétrico.',
  whatsnew: 'Lo último: empaquetar, bóveda con check-in/check-out y visor 3D HTML.',
  datamgmt: 'Pack and go, bóveda y exportación 3D.',
  hvacx: 'Difusión, regulación, equipos, split/VRF, accesorios, naval, selección y balance.',
  mechx: 'Válvulas, accesorios, soportes, instrumentación, materiales, PCI, flexibilidad y RITE.',
  simadv: 'Ensamblaje a tensiones, modal y simulación dinámica.',
  drwauto: 'Cotas automáticas, lista de cortes y vista explosionada.',
  partadv: 'Guía y línea central, torsión, cuerpos, vaciado por cara y empalme cara a cara.',
  asmadv: 'Anchura, leva, trayectoria, límites, Alt+arrastrar, flexibles y LOD.',
  quick: 'Espacio, Ctrl+K, clic derecho radial y cotas 3D.',
  insulate: 'Asociado a cada pieza: se rehace solo al cambiar el tendido. Las piezas preaisladas se omiten.',
  calc: 'Define el caudal de cada terminal (clic derecho › Caudal de diseño…) y pulsa Calcular.',
  eng: 'Calcular, Soportes, Aislamiento, Holguras y Fabricación en HVAC › Ingeniería.',
  supports: 'Trapecios en horizontales, ménsulas en verticales; se rehacen al repetir.',
  ductnet: 'Dimensiona por velocidad o pérdida unitaria y genera las piezas en el ensamblaje.',
  mech: 'Añadir desde un extremo libre toma norma, tamaño, schedule y material.',
  pipegen: 'La norma y la clase/PN definen las medidas; el material va a las eProperties.',
  fastener: 'Fijación coloca el conjunto en todos los taladros iguales de la brida.',
  pressure: 'Categoría PED por línea y comprobación de espesores y bridas P-T.',
  spools: 'Un spool por tramo entre uniones embridadas; soldaduras numeradas W-001…',
  fab: 'Fabricación reúne anidado, spools, unidades, etiquetas, tornillería, presupuesto, estados y planos.',
  nest: 'Elige el formato de chapa; el DXF sale con capas HOJA, CORTE y TEXTO.',
  labels: 'QR con proyecto, ensamblaje, pieza, unidad y peso.',
  budget: 'Precios editables; se recuerdan para próximos presupuestos.',
  status: 'Colores por estado en el 3D; revisiones con nuevas, modificadas y eliminadas.',
  fabdrw: 'Genera 3 hojas: isométrica con globos y peso, desarrollos 1:1 y nesting.',
  autodrw: 'Plano de montaje y un plano de taller por pieza distinta.',
  drw: 'Arrastra las vistas; Supr borra una vista con todo lo suyo.',
  drwviews: 'Doble clic en una vista abre sus propiedades (escala, ocultas, centros).',
  drwdims: 'Tras elegir los puntos, la cota sigue al ratón hasta el clic que la suelta.',
  drwbom: 'Globos automáticos: uno por elemento de la lista, sin cruces.',
  drwtb: 'Doble clic en el cajetín abre su plantilla.',
  drwexp: 'Las hojas libres salen a escala real en DXF.',
  struct: 'Perfiles EN con ingletes y recorte; Diseño › Cálculo para EC3.',
  framecalc: 'Define apoyos y cargas, combina ELU/ELS y revisa el aprovechamiento por colores.',
  fem: 'Fija caras, aplica cargas y revisa el coeficiente de seguridad.',
  measure: 'Dos entidades dan distancia y ángulo; el historial guarda las medidas.',
  ai: 'Configura el proveedor en ⚙; cada cambio se confirma y se deshace con Ctrl+Z.',
  files: 'Con carpeta de trabajo se guarda sin diálogos y hay copia en _Recuperacion/.',
  exchange: 'STEP para intercambio sólido; IFC4 para BIM.',
  keys: 'Todos los atajos se cambian en Herramientas › Atajos de teclado.',
  trouble: 'Mayús+F2 recalcula todo; las uniones en rojo están sin satisfacer.',
};
