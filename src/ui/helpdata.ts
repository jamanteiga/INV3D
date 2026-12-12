// Contenido de la ayuda de INV3D (Ayuda › Ayuda de INV3D). Formato: párrafos, «- » viñetas, **negrita**, «## » subtítulo.
export interface HelpTopic { id: string; title: string; group: string; body: string }

import { MORE } from './helpmore';

const BASE: HelpTopic[] = [
  { id: 'start', group: 'Empezar', title: 'Primeros pasos', body: `
INV3D es un CAD paramétrico 3D libre que funciona en el navegador, con entornos propios de **HVAC**, **Mecánica (tubería)**, **Chapa**, **Estructura** y **Dibujo**.
![Pantalla de INV3D con una pieza (transición rectangular-circular) abierta](start.webp)
## Tipos de documento
- **Pieza (.i3p)**: bocetos y operaciones 3D (también chapa).
- **Ensamblaje (.i3a)**: componentes unidos por ePoints o restricciones. Tipos Normal, HVAC, Mecánica y Soldadura (Archivo › Nuevo).
- **Dibujo (.i3d)**: planos con vistas, cotas, globos y lista de piezas.
- **Proyecto (.fdp)**: carpeta de trabajo, subcarpetas y bibliotecas.
## La pantalla
- **Cinta** arriba (pestañas según el documento), **Archivo** a la izquierda de las pestañas.
- **Árbol del modelo** a la izquierda; **Propiedades** a la derecha.
- **Barra de vista** sobre el área gráfica: zoom, vista anterior, sección, orientación, estilo de visualización, mostrar/ocultar.
- **Tríada de orientación** en la esquina inferior izquierda del 3D: ejes X (rojo), Y (verde) y Z (azul) que giran con la vista, para saber en todo momento hacia dónde miras. Se oculta en la barra de vista › Ocultar/mostrar › *Tríada de orientación (esquina)*.
- Pestañas de documentos abajo; ✕ en la esquina del área gráfica cierra el documento.
## Guardar
- **Ctrl+S** guarda; **Archivo › Guardar como** para elegir nombre. Con **carpeta de trabajo** (Chrome/Edge) se guarda directamente en ella.
- La sesión se guarda sola en el navegador; si se cierra de golpe, al volver se reabre. Con carpeta de trabajo hay copia en **_Recuperacion/**.
` },
  { id: 'helpuse', group: 'Empezar', title: 'Cómo usar esta ayuda', body: `
Se abre desde la pestaña **Ayuda** de la cinta (*Ayuda de INV3D*), el botón **?** de la barra superior o **Archivo › Ayuda de INV3D**. Es una ventana independiente: se mueve por la barra de título, se cambia de tamaño por la esquina inferior derecha y se puede seguir trabajando con ella abierta.
- **Contenido**: temas agrupados en libros; clic para abrir.
- **Índice**: escribe una palabra clave; doble clic o **Mostrar**. Si aparece en varios temas, elige en *Temas encontrados*.
- **Buscar**: escribe una o varias palabras y **Enumerar temas** (o Intro). Los temas se ordenan por número de apariciones y las coincidencias se **resaltan** en el texto. No distingue mayúsculas ni tildes.
- **Atrás / Adelante** (Alt+← / Alt+→), **Inicio**, **Ocultar** el panel izquierdo, **Imprimir** el tema y **Ventana aparte**: toda la ayuda en una ventana del navegador.
- **Imágenes**: clic para verlas ampliadas.
## Ayuda interactiva
- **Rutas clicables**: en los temas, las rutas de menú en azul (p. ej. **HVAC › Ingeniería › Aislamiento**) abren esa pestaña y **resaltan el botón** (👁); con ▶ lo pulsan por ti.
- En cada tema: **Muéstrame dónde**, **Hacerlo**, **Tutorial** y **Abrir ejemplo** (documento de práctica nuevo, sin tocar los tuyos).
- **Tutoriales** (pestaña Tutoriales de esta ventana o **Ayuda › Tutoriales**): te guían sobre la aplicación real, resaltan dónde pulsar y avanzan solos cuando haces cada paso. *Hacerlo por mí* pulsa el botón; *Saltar* pasa al siguiente.
- **Pregunta a la ayuda** (caja ❓ arriba del tema): escribe la pregunta con tus palabras; salen los temas y renglones que la responden, con *Muéstrame dónde* y *Tutorial*. **Preguntar a la IA** la pasa al asistente IA junto con esos temas.
## Ayuda dinámica
- **Mayús+F1** (o **Ayuda › Ayuda contextual**) abre el tema del cuadro abierto, la orden activa o la pestaña de la cinta. Con el ratón sobre un botón de la cinta, abre el tema de ese botón.
- **?** en la barra de título de cada cuadro de diálogo y de cada operación: su tema.
- **Fichas de la cinta**: deja el ratón sobre un botón para ver qué hace, su atajo y *Más información*.
- **Panel Ayuda dinámica** (**Ayuda › Ayuda dinámica**): bajo Propiedades, cambia solo con lo que haces y muestra un consejo, los puntos clave y temas relacionados.
- **Minimizar**, **maximizar** (o doble clic en el título) y **cerrar** (Esc).
` },
  { id: 'view', group: 'Empezar', title: 'Ratón, vista y selección', body: `
- **Girar**: botón central (o derecho) arrastrando. **Desplazar**: Mayús + botón central. **Zoom**: rueda (velocidad en Archivo › Opciones).
- **T** o **Inicio**: zoom todo. **F6**: vista inicial. **Re Pág**: mirar al boceto.
- **Cubo de vistas** (arriba a la derecha): clic en caras, aristas o vértices.
- **Mayús + doble clic** sobre una pieza: girar en torno a ella.
- **Clic** selecciona; **clic derecho** abre el menú contextual de lo que hay bajo el cursor.
- **Esc** cancela la orden en curso.
- Los cuadros de diálogo son flotantes: se arrastran por el título y se puede seguir girando la vista con ellos abiertos.
` },
  { id: 'sketch', group: 'Modelado', title: 'Boceto 2D', body: `
**Modelo 3D › Iniciar boceto 2D** (o clic en una cara + **S**).
- Dibujo: línea, círculo, arco, rectángulo, ranura, polígono, elipse, spline, punto, texto.
- **Cotas flotantes** al dibujar: escribe el valor, **Tab** cambia de cuadro, **Intro** crea.
- **Restricciones** geométricas y **cotas** (lineal, radio, diámetro, ángulo…) con parámetros y expresiones (d0, d1…).
- Modificar: recortar, alargar, desfase, empalme, chaflán, simetría, patrones, mover, copiar, girar, escalar, proyectar geometría.
- Color de la geometría totalmente restringida; grados de libertad en la barra de estado.
- **Terminar boceto** para volver al modelo.
` },
  { id: 'part', group: 'Modelado', title: 'Pieza (Modelo 3D)', body: `
![Pestaña Modelo 3D de la cinta](ribbon-part.webp)
- **Crear**: extrusión, revolución, solevación, barrido, nervio, bobina, relieve, agujero (asistente de taladro), empalme, chaflán, vaciado, inclinación, rosca, dividir, engrosar, patrones y simetría.
- **Operaciones de trabajo**: planos, ejes, puntos y SCU.
- **Fin de pieza**: arrástralo en el árbol para ver la pieza en un punto de su historia.
- **Doble clic** en una cara o arista abre la operación que la creó; clic derecho sobre una cara: nuevo boceto, extrusión, taladro, ePoint…
- **Herramientas › Parámetros**: parámetros con fórmulas. **eProperties**: nº de pieza, descripción, material…
- **Administrar › Reglas (eLogic)**: reglas JavaScript con Param(), eProp(), Suppress… y desencadenador **eTrigger**.
- **ePoints** (Modelo 3D › ePoint): puntos de conexión para los ensamblajes.
` },
  { id: 'sheet', group: 'Modelado', title: 'Chapa', body: `
Pieza de chapa (Archivo › Nuevo › Chapa) o **Entornos › Convertir a chapa**.
![Pestaña Chapa de la cinta](ribbon-sheet.webp)
- **Crear**: cara, pestaña, pestaña de contorno, pestaña solevada, rodillo de contorno, dobladillo, pliegue, plegado.
- **Modificar**: corte, costura de esquina, punzonado, rasgadura, desplegar/volver a plegar, redondeo y chaflán de esquina, marcar.
- **Estilo de chapa**: espesor, radio y K (DIN 6935), desahogo de esquina.
- **Patrón plano › Desarrollo**: chapa desarrollada con líneas de pliegue; *Cotas y DXF* para exportar (capas CORTE, PLIEGUE, TEXTO, MARCADO).
` },
  { id: 'asm', group: 'Ensamblaje', title: 'Ensamblaje: colocar y unir', body: `
![Ensamblaje HVAC: árbol con los componentes, vista 3D y propiedades](asm.webp)
- **Ensamblar › Colocar (P)**: piezas abiertas, del disco o de la carpeta de trabajo. El **primer componente** pide su ePoint, el punto de destino y la orientación.
- **Inserción espacial / paramétrica** (Ensamblar › Componente): *espacial* = la pieza entra unida por ePoints a la boca libre seleccionada o a la última; *paramétrica* = la pieza sigue al cursor y se restringe después.
- **ePoints**: los del mismo nombre y tipo se unen solos al colocar. Clic derecho sobre un ePoint › *Restringir ePoint origen → destino*.
- **Restringir (R)**: coincidir, al ras, ángulo, perpendicular, tangente, insertar, simetría, rígida, uniones y restricciones de movimiento.
- **Grados de libertad**: un componente a 0 GDL o fijo no se arrastra; se mueve con clic derecho.
- **Crear** (Ensamblar › Crear): pieza nueva en contexto o desde el centro de contenido unida a un ePoint o a una cara.
- **Doble clic** en un componente: editar (las piezas HVAC, de tubería y de **espirotubo** abren su generador con sus valores; *Actualizar pieza* la regenera en su sitio con sus uniones); **Ctrl + doble clic**: editar en contexto.
- **Espirotubo**: entre dos bocas **hembra** (tubo con tubo) se pone solo el manguito macho y entre dos **macho** el manguito hembra (en el sistema aislado, el acoplamiento aislado); si los Ø no casan, aviso «pon una reducción». Ver [[spiro|Espirotubo]].
` },
  { id: 'asmmove', group: 'Ensamblaje', title: 'Mover, girar y ramales', body: `
Clic derecho sobre un componente unido:
- **Girar ▸**: eje del ePoint o X, Y, Z; ±15…±90° o ángulo personalizado. Gira también lo que arrastra detrás.
- **Mover / girar con la tríada…**: flechas para desplazar (doble clic = mm exactos, con − en sentido negativo) y anillos para girar (arrastrar; doble clic = ángulo).
- **Desplazar a lo largo de la unión**, **Cambiar boca**, **Cambiar boca de destino**, **Soltar (mover / girar libre)**.
- **Ramal ▸**: seleccionar, cambiar sección (con reducción automática), copiar, asignar sistema, soportes, aislar, guardar como plantilla y borrar.
- **Propiedades**: masa, medidas, CdG, cotas editables y **aislamiento** de la pieza.
## Girar desde Propiedades
En el panel **Propiedades** (derecha, al seleccionar un componente) y en la ventana del **doble clic** (Propiedades del componente y generadores HVAC, de tubería y de espirotubo) está la sección **Girar**:
- **Eje / plano**: eje del ePoint de conexión, **ejes X, Y, Z de la pieza** (normales a sus planos YZ, XZ y XY), **ejes X, Y, Z globales** o el eje de **cualquier otro ePoint** de la pieza.
- **Por**: el ePoint de conexión o el **origen de la pieza** (con el eje de otro ePoint, gira por ese ePoint).
- **Ángulo**: botones **15°, 30°, 45°, 90°, 180°, 270°**, sentido **+ antihorario / − horario** y ángulo libre con **Girar** (o Intro).
- Gira el componente y lo que arrastra detrás. Sobre el eje de su unión sigue unido; sobre otro eje se suelta de la pieza anterior y queda **fijo**. El giro se aplica al momento: **Ctrl+Z** lo deshace (Cancelar no).
` },
  { id: 'hvac', group: 'HVAC', title: 'HVAC: conductos y tendido', body: `
Pestaña **HVAC** (norma EN/UNE o SMACNA).
![Pestaña HVAC: Tendido, Ingeniería, Conductos y Terminales](ribbon-hvac.webp)
- **Conductos y accesorios**: rectangulares (chapa plegada con desarrollo), circulares, espirales y ovales; codos, transiciones, reducciones, desvíos, tes, derivaciones, tapas, plenums, compuertas, terminales, UTA y fancoil.
- **Tendido › Añadir**: clic en una boca libre y elige la pieza; toma la sección de la boca y queda unida (Recursivo para seguir).
- Clic derecho sobre un tramo recto: **Cortar aquí** (bridas + junta), *Cortar a…*, **Insertar en línea aquí…**, *Dividir en tramos*, **Longitud del tramo…**, **Paso por mamparo** (estanco o A-60).
![Clic derecho sobre un tramo recto](ctx.webp)
- Clic derecho sobre una boca libre: **Tender hasta…** un punto o otra boca (codos de 90° o esquinas achaflanadas a 45°; desde un espirotubo, con piezas de su sistema), **Insertar plantilla**.
- **Tramos máximos** (por defecto 1500 mm / 80 kg con bridas y juntas): división automática por la longitud que cumple; **HVAC › Tendido › Máximos y unidades** (por ensamblaje), por proyecto en Proyectos (.fdp) › Opciones o en Archivo › Opciones.
- Aislamiento, cálculo y soportes: [[eng|Ingeniería]]. Espiral: [[spiro|Espirotubo]].
- **Unidades de montaje**: clic derecho › *Unidad de montaje ▸* para elegir piezas con el ratón; se ajustan solas a los máximos.
` },
  { id: 'spiro', group: 'HVAC', title: 'Espirotubo', body: `
**HVAC › Espirotubo** (o el grupo *Espirotubo comercial* de la cinta y del centro de contenido de **Añadir / Crear**): tubo helicoidal y accesorios por familias.
![Tubo espiral aislado Ø250 con la grapa helicoidal](spiro.webp)
## Familias
- **EN 1506 / EN 12237**: tubo Ø80–1250 (grapa helicoidal en el 3D y en los planos), codos prensados o por gajos, tes, cruces, tomas de silla, reducciones, manguitos macho y hembra, tapones, abrazaderas, compuertas y sombreretes. Accesorios con **extremo macho** (Ø − 1 mm) y junta EPDM opcional.
- **NWT** (hojas 4B–4H): reducciones concéntrica y excéntrica, manguito, codos 15–90° (90° radio largo R1 = 1,5·DN1 por defecto; radio corto solo si no cabe), derivaciones 45° (también cónicas) y te 90°. **e** y **a** según TABLE 4G-2; designación e ID de la TABLE 4G-1. Ver [[spironwt|Espirotubo NWT]].
- **Aislado** (hojas 4I–4T): tubo aislado y aislado acústico, codos 15–90°, te 90°, reducción, acoplamientos y tapas. Ver [[spiroins|Espirotubo aislado]].
- **Conducto estanco** (soldadura a tope, no es espirotubo): tubo TABLE 4U-2 y codos 90° / 45° de radio corto TABLE 4V-2. Ver [[spirotight|Conducto estanco]].
## Uniones
- Tubo = extremos **hembra**; accesorios = **macho**. Al colocar desde el centro de contenido, **Añadir** o la inserción espacial: hembra con hembra → se pone solo el **manguito macho**; macho con macho → **manguito hembra**. Si los Ø no casan sale un aviso (pon una reducción).
- Los espirotubos **no se dividen con bridas**: van en longitudes de catálogo y se unen con manguitos.
- **Tender hasta…** desde una boca de espirotubo tiende con tubos (≤ 3000 mm), codos del sistema y los manguitos necesarios, descontando sus longitudes.
## Operaciones de ramal
- **Cambiar Ø del ramal** (clic derecho › *Ramal ▸ Cambiar Ø del ramal (con reducción)…*): cambia el Ø de todas las piezas del ramal y pone la **reducción** (EN, NWT o aislada) en la unión con la pieza anterior, con el manguito si hace falta.
- **Convertir el ramal a** *Espirotubo EN 1506 / NWT / aislado* (clic derecho › *Ramal ▸*): sustituye cada pieza por su equivalente (codos, tes, reducciones, tapas), quita los manguitos que sobran y pone los que faltan. Lo que no tiene equivalente se indica.
- **Insertar derivación aquí…** (clic derecho sobre un tubo de espirotubo): elige te 90° o 45° (NWT: te 4H-1 o derivación 4E-2; aislado: te aislada), Ø de la derivación, posición y hacia dónde sale; el tubo se parte en dos y lo de detrás no se mueve.
- **Soportes** (HVAC › Ingeniería › Soportes): en los tubos de espirotubo pone **abrazadera con varilla** sobre el Ø exterior (camisa en los aislados); salen en la *Medición espirotubo*.
## Editar y medir
- **Doble clic** sobre una pieza de espirotubo: se abre su generador con sus valores (**Editar · pieza**); **Actualizar pieza** la regenera en su sitio y mantiene las uniones. También tiene la sección **Girar**.
- **HVAC › Ingeniería › Medición espirotubo**: metros de tubo por Ø, accesorios, COPIC, juntas y masas, con Excel y BC3. Ver [[spirotake|Medición de espirotubo]].
- El campo **Material** de la lista de materiales muestra el **COPIC** cuando la pieza lo tiene.
` },
  { id: 'eng', group: 'HVAC', title: 'Ingeniería: cálculo, soportes y aislamiento', body: `
**HVAC › Ingeniería**:
- **Calcular**: caudales desde los terminales (clic derecho › *Caudal de diseño…*), velocidad, pérdidas por pieza, circuito índice, ventilador; colores por velocidad, sistema o estado; CSV.
- **Soportes**: trapecios en horizontales y ménsulas en verticales cada X mm.
- **Aislamiento**: asociado a cada pieza (se rehace al cortar, dividir o mover); lana, lana + aluminio o chapa, espuma elastomérica o interior; mínimos RITE; **Ver** translúcido (transparencia ajustable), opaco u oculto; mediciones CSV y BC3. También desde **Propiedades** del componente.
![HVAC › Ingeniería › Aislamiento](ins-dlg.webp)
![Aislamiento translúcido al 75 % en el 3D](ins.webp)
- **Holguras**: aviso al insertar piezas a menos de 25 mm de otras.
- **Sistemas**: clic derecho › *Ramal ▸ Asignar sistema*; lista de materiales por sistema.
` },
  { id: 'mech', group: 'Mecánica', title: 'Mecánica: tubería y tornillería', body: `
Pestaña **Mecánica**.
- Tubo ASME B36.10/B36.19 y EN 10220; bridas B16.5, B16.47 y EN 1092-1; codos, tes, reducciones, casquetes, accesorios B16.11. Materiales ASME/EN.
- **Tendido › Añadir**: desde un extremo libre, con norma, tamaño, schedule y material del extremo.
- **Tornillería y juntas** (ASME/EN) y **Fijación** automática en los taladros de una brida.
- **Tuberías y presión**: red de tuberías, comprobación a presión, recipientes EN 13445.
- **Fabricación › Spools**: cortes en bridas, soldaduras W-001…, isométricos.
` },
  { id: 'fab', group: 'Fabricación', title: 'Fabricación', body: `
**HVAC › Ingeniería › Fabricación** (o Mecánica › Fabricación):
![Fabricación › Anidado](fab.webp)
- **Anidado**: desarrollos de todas las chapas en formatos 1000×2000, 1250×2500 o 1500×3000; DXF.
- **Spools**: numeración, soldaduras, isométrico SVG y CSV.
- **Unidades e izado**: medidas, peso, CdG y peso de izado.
- **Etiquetas QR**: PDF de piezas o unidades (A4 2×7 o etiquetadora 100×50).
- **Tornillería**: TDC, marco angular, juntas y bridas de tubería.
- **Presupuesto**: por kg, m², unidades y horas; CSV.
- **Estados**: diseñada, revisada, fabricada, enviada, montada (colores en el 3D; clic derecho › *Estado ▸*).
- **Revisiones**: guardar y comparar (nuevas, modificadas, eliminadas).
- **Planos**: plano de montaje y planos de taller por pieza. Ver [[fabdrw|Plano de fabricación automático]].
` },
  { id: 'fabdrw', group: 'Fabricación', title: 'Plano de fabricación automático', body: `
**HVAC › Ingeniería › Plano de fabricación** (con el ensamblaje abierto):
- **Hoja 1**: isométrica a la izquierda con globos de todas las piezas (flecha al centro visible de cada una), lista de piezas, símbolo del CdG y, junto al cajetín, **peso total** y **CdG**.
- **Hoja 2 «Desarrollos 1:1»** (sin formato): desarrollo de cada pieza de chapa con su globo (marca de la hoja 1) y texto multilínea con nombre, cantidad y espesor.
- **Hoja 3 «Nesting 1:1»**: anidado de todas las chapas en formato 2500×1250, **ordenado por espesor**; en el centro de cada pieza su **globo** (marca de la hoja 1) y el texto **item, cantidad y espesor**; encima de cada chapa, espesor, material y aprovechamiento.
- Las piezas que no tienen desarrollo (codos prensados, piezas que no son de chapa) se listan en la hoja 2 bajo **SIN DESARROLLO**.
- Al terminar se pide guardar el dibujo. Exporta a **DXF** a escala real.
![Hoja 1: isométrica con globos, lista de piezas, peso y CdG](fab1.webp)
![Hoja 2: desarrollos 1:1 con globo, nombre, cantidad y espesor](fab2.webp)
![Hoja 3: nesting de las chapas en formatos 2500×1250](fab3.webp)
Ver también [[drw|Dibujo (planos)]] y [[fab|Fabricación]].
` },
  { id: 'drw', group: 'Dibujo', title: 'Dibujo (planos)', body: `
![Entorno de dibujo: hojas en el árbol, plano y propiedades del cajetín](fab1.webp)
- **Colocar vistas**: base (escala automática), proyectada, sección, detalle, auxiliar, partida, recortada, corte parcial, desarrollo de chapa.
- **Mover vistas**: arrastra cualquier vista; las proyectadas se enganchan a la alineación cerca de ella (**Mayús**: sin enganche); **Ctrl + arrastrar** mueve en bloque. Globos, anotaciones y notas de la vista se mueven con ella.
- **Borrar una vista** (Supr) borra todo lo suyo: vistas hijas, cotas, globos, ejes, notas y la lista de piezas si depende de ella.
- **Anotar**: cotas, cotas recuperadas del modelo, tolerancias, símbolos, notas (multilínea), globos y **globos automáticos**, lista de piezas, tablas.
- Doble clic en una vista: propiedades (escala, aristas ocultas, marcas de centro…). Doble clic en el cajetín: su plantilla.
- **Exportar**: DXF (capas ISO), PDF y SVG. Plantillas A4–A0 y hojas libres a 1:1.
` },
  { id: 'struct', group: 'Otros entornos', title: 'Estructura, generadores y simulación', body: `
- **Estructura**: perfiles EN, ingletes, recortar/alargar; **Diseño › Cálculo** de pórticos 3D con comprobaciones EC3; uniones atornilladas y soldadas.
- **Diseño › Generadores**: ejes, chavetas, engranajes, rodamientos y muelles.
- **Inspeccionar › Análisis de tensiones** (FEM lineal) de piezas.
- **Presentación**: explosionados, animación y vídeo.
` },
  { id: 'ai', group: 'Otros entornos', title: 'Asistente IA', body: `
Botón **IA** de la barra superior (o **F1**).
- Proveedores: Gemini, OpenAI (ChatGPT), Anthropic (Claude), Perplexity o cualquier API compatible con OpenAI (⚙ del panel: clave y modelo, guardados solo en este navegador).
- Puede crear piezas y operaciones, cambiar parámetros, tender conductos y tubería («tiende un conducto 600×400 de 2 m en X, codo hacia arriba…»), revisar el ensamblaje.
![Panel del asistente IA](ai.webp)
- Dictado por voz con el 🎤. Cada cambio se confirma y se deshace con Ctrl+Z.
` },
  { id: 'files', group: 'Archivos', title: 'Proyectos, carpetas e intercambio', body: `
- **Archivo › Proyectos (.fdp)**: espacio de trabajo, subcarpetas, bibliotecas, opciones (versiones antiguas, máximos de tramo…).
- **Carpeta de trabajo** (Chrome/Edge): guardar y abrir sin diálogos; configuración en *inv3d-config.json*.
- **Importar**: STEP, DXF, DWG (visor), metadatos de .ipt/.iam/.idw/.ipn. **Exportar**: STEP, STL, 3MF, OBJ, glTF, IFC4, DXF, PDF.
- **Archivo › Opciones de la aplicación**: usuario, materiales, norma, tramos, inserción, aspecto, zoom…
` },
  { id: 'keys', group: 'Archivos', title: 'Atajos principales', body: `
- **Ctrl+N** nuevo · **Ctrl+O** abrir · **Ctrl+S** guardar · **Ctrl+Z / Ctrl+Y** deshacer / rehacer.
- **T / Inicio** zoom todo · **F6** vista inicial · **Esc** cancelar · **Supr** borrar lo seleccionado.
- Pieza: **S** boceto en la cara seleccionada · **Mayús+T** texto de boceto.
- Ensamblaje: **P** colocar · **R** restringir · **G** giro libre · **Mayús+R** rotar · **Mayús+F2** actualizar todo.
- **F1** asistente IA · **F3** referencias a objetos.
- Todos se cambian en **Herramientas › Atajos de teclado**.
` },
  { id: 'trouble', group: 'Archivos', title: 'Solución de problemas', body: `
- **Restricción no satisfecha / GDL**: revisa las uniones en el árbol (rojo); *Ensamblar › Conectar ePoints* une los pendientes; **Mayús+F2** recalcula todo.
- **Una vista del plano no coincide con el 3D**: el aislamiento no se dibuja en las vistas; regenera el plano o la vista.
- **No veo el aislamiento**: HVAC › Ingeniería › Aislamiento › **Ver** = translúcido.
- **Se cerró el navegador**: al volver se reabre la sesión; si no, *Recuperar documentos de una sesión interrumpida* en el cuadro de inicio.
- **Doble clic en una pieza de espirotubo abre Propiedades** en vez de su generador: es una pieza creada antes de la 0.73; vuelve a colocarla desde HVAC › Espirotubo para poder editarla.
- **No veo una función nueva** (p. ej. Girar en Propiedades): recarga la página con **Ctrl+F5**; el navegador puede tener la versión anterior.
- **Aviso «las secciones no casan»** al colocar espirotubo: los Ø de las dos bocas son distintos; pon una reducción (EN, NWT o aislada).
- **IGES** no está disponible: usa STEP.
- Código y novedades: README del proyecto en GitHub (Ayuda › Novedades).
` },
];

const GROUPS = ['Empezar', 'Modelado', 'Ensamblaje', 'HVAC', 'Mecánica', 'Fabricación', 'Dibujo', 'Otros entornos', 'Archivos'];
/** Orden de lectura dentro de cada grupo */
const ORDER = ['start', 'helpuse', 'whatsnew', 'quick', 'view', 'options', 'clip', 'sketch', 'skdraw', 'skcons', 'skmod', 'part', 'extrude', 'loft', 'partadv', 'hole', 'fillet', 'pattern', 'workfeat', 'surface', 'params', 'elogic', 'epoint', 'sheet', 'sheetfl', 'sheetstyle', 'flat',
  'asm', 'place', 'constrain', 'asmadv', 'create', 'asmmove', 'bom', 'interf', 'reps', 'present', 'hvac', 'hvacgen', 'routeto', 'cut', 'segunits', 'branch', 'spiro', 'spironwt', 'spiroins', 'spirotight', 'spirotake', 'eng', 'insulate', 'calc', 'supports', 'ductnet',
  'mech', 'pipegen', 'fastener', 'pressure', 'spools', 'fab', 'nest', 'labels', 'budget', 'status', 'fabdrw', 'autodrw', 'drw', 'drwviews', 'drwdims', 'drwbom', 'drwtb', 'drwexp',
  'struct', 'framecalc', 'fem', 'simadv', 'measure', 'ai', 'files', 'exchange', 'hvaclink', 'keys', 'trouble', 'drwauto', 'datamgmt', 'hvacx', 'mechx'];
const rank = (t: HelpTopic) => GROUPS.indexOf(t.group) * 1000 + (ORDER.indexOf(t.id) + 1 || 999);
export const HELP: HelpTopic[] = [...BASE, ...MORE].sort((a, b) => rank(a) - rank(b));
