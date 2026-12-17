# INV3D

CAD paramétrico 3D libre en el navegador.
Núcleo geométrico OpenCascade (vía [replicad](https://replicad.xyz)), visor Three.js, interfaz React.

## Versión 0.84.1

| Entorno | Qué hace |
| --- | --- |
| **Boceto 2D** | Línea, círculo (centro / 3 puntos), arco (3 puntos / centro / tangente), rectángulo (2 puntos / 3 puntos / centro), ranura, polígono, elipse, spline, punto, texto. **Restricciones geométricas** (coincidente, colineal, concéntrica, fija, paralela, perpendicular, horizontal, vertical, tangente, punto medio, simétrica, igual), aplicadas también solas al forzar el cursor. **Cotas** como restricciones (lineal, horizontal, vertical, radio, diámetro, ángulo, punto-línea, entre paralelas) con parámetros `d0, d1…` y expresiones, cotas de referencia. Grados de libertad y color de geometría totalmente restringida. Arrastre de puntos y curvas resuelto por el solver. Recortar, alargar, desfase, empalme y chaflán 2D, simetría, patrones, mover, copiar, girar, escalar y proyectar geometría del modelo |
| **Pieza** | Extrusión (distancia, a través de todo, dos direcciones, inclinación), revolución, solevación, barrido, nervio, bobina (muelles), relieve/grabado de texto, agujero (simple, refrentado, avellanado, roscado), empalme, chaflán, vaciado, inclinación de caras (desmoldeo), rosca cosmética, dividir, engrosar, patrón rectangular y circular (también sobre eje de trabajo), simetría, planos, ejes y puntos de trabajo, importar STEP. Parámetros fx, eProperties, masa, CdG y medición |
| **Superficies** | Superficie extruida, de revolución y solevada/reglada, **parche** (contorno plano o 3D), **coser** (si cierran volumen pasa a sólido), engrosar superficie. Se muestran translúcidas |
| **Boceto 3D** | Líneas, splines y hélices en el espacio con expresiones; trayectorias de barrido y contornos de parche |
| **eFamily / eOperaciones** | Tabla de familia de piezas (activar fila, generar miembros .i3p); extraer e insertar operaciones reutilizables con sus cotas como parámetros (biblioteca propia y ficheros .i3f) |
| **Chapa** | *Crear*: cara, pestaña, pestaña de contorno, **pestaña solevada** (desarrollo por triangulación), **rodillo de contorno**, dobladillo, **pliegue** entre dos caras, **plegado** por línea, derivar. *Modificar*: corte, **costura de esquina**, punzonado (redondo, cuadrado, rectangular, coliso), **rasgadura**, **desplegar / volver a plegar**, agujero, ranura, redondeo y chaflán de esquina, **marcar**. Operaciones de trabajo (plano, eje, punto, **SCU**), patrones (rectangular, circular, simetría, **controlado por boceto**), valores de chapa (t, R, K con valores DIN 6935 por espesor, desahogo de esquina) y *Patrón plano*: **definir cara A**, desarrollo con líneas de pliegue, cortes y marcas, DXF (capas CORTE, PLIEGUE, TEXTO, MARCADO), **crear pieza** y **crear componentes** |
| **Ensamblaje** | **ePoints** (Modelo 3D › ePoint en la pieza): puntos de conexión de **coincidencia** (cara plana: punto y normal), **inserción** (eje de un cilindro en su extremo, con radio) y **compuesto** (grupo de ePoints que se conectan a la vez); toda pieza tiene un **ePoint de inserción** por defecto (el origen o el que se defina), por el que se coge al colocarla. Al soltar una pieza, sus ePoints se unen solos con los del mismo nombre y tipo de otro componente; **Ensamblar › Conectar ePoints** une todos los pendientes. En el **árbol**, cada componente tiene un **+** que despliega sus operaciones y ePoints. **Colocar (P)**: piezas abiertas, del disco (.i3p, STEP) o de la carpeta de trabajo; el primer componente queda fijo en el origen y las copias siguen al cursor (clic para soltar, X/Y/Z giran 90°, Esc termina). **Arrastre libre** de componentes no fijos (respeta sus grados de libertad), crear pieza, mover/girar con gizmo, fijar. **Subensamblajes** (.i3a dentro de .i3a, restringibles por las caras de sus piezas). **Propiedades y cotas del componente** (doble clic sobre la pieza, en el árbol o clic derecho): masa, volumen, área, medidas, CdG y material, y **cotas geométricas editables** de la pieza (parámetros, cotas de boceto, anchos, altos, diámetros, longitudes de extrusión, espesores de vaciado/chapa/nervio, taladros, patrones…) con expresiones, vista previa en el ensamblaje y botones **Aceptar** / **Cancelar** (Cancelar o Esc deja la pieza como estaba); el cambio afecta a todas sus apariciones. **Edición en contexto** (clic derecho o Ensamblar › Editar): la pieza se edita viendo el resto del ensamblaje, con bocetos sobre caras de otros componentes y proyección de sus aristas; **Crear** hace la pieza nueva en contexto. **Estados de modelo** (supresiones y posiciones). **Lista de materiales estructurada** o solo piezas, exportable a **Excel**. **Detección de colisiones al mover** (Inspeccionar). Las piezas colocadas se cargan **en memoria sin pestaña** (se abren con doble clic y se cierran sin afectar al ensamblaje). **Restringir (J)** o **clic derecho sobre una cara/eje** con **vista previa** y **Aplicar** para encadenar: coincidir (caras o ejes), al ras, ángulo, **perpendicular**, tangente, insertar, **simetría** y rígida, contra otra pieza, los **planos/ejes de origen** del ensamblaje o de cada componente y **planos de trabajo** del ensamblaje (se mueve siempre el componente libre); **uniones** de rotación, corredera, cilíndrica, planar y bola (con bloqueo, **límites de recorrido** y **conducir** para animar mecanismos); **restricciones de movimiento** rotación-rotación (engranajes) y rotación-traslación (piñón-cremallera), resueltas a la vez (Gauss-Newton) con grados de libertad por componente. **Centro de contenido** (ISO 4017, ISO 4762, ISO 4032, ISO 7089, ISO 2338, rodamientos 60/62, chavetas DIN 6885). **Patrón de componentes** y **simetría de componente** asociativos, **sustituir componente**, **representaciones de vista**, análisis de interferencias, vista de corte 3D, lista de materiales y STEP |
| **Mecánica · Tubería** | Pestaña **Mecánica** (pieza y ensamblaje). ASME: tubo B36.10M/B36.19M (todos los NPS y schedules), bridas **B16.5** (WN, SO, ciega, loca, socket weld, roscada; clases 150–2500), **B16.47 Serie A y B** (26"–60"), codos B16.9 radio largo y corto 45/90/180°, tes, tes reducidas, cruces, reducciones concéntricas y excéntricas, casquetes, portabridas, manguitos y medios manguitos B16.11 (3000/6000, roscados NPT y socket weld). EN: tubo EN 10220, bridas **EN 1092-1** tipos 01, 05, 11, 12 y 13 (PN 6 a PN 100), accesorios EN 10253. Materiales ASTM/ASME (A106, A53, API 5L, A333, A312, A234, A403, A105, A350, A182…) y EN (P235GH, P265GH, P250GH, 16Mo3, 1.4301, 1.4404, 1.4571, dúplex…). Cada pieza lleva designación, norma y material en las iProperties |
| **HVAC** | Pestaña **HVAC** con selector EN/UNE (EN 1505/1506) o SMACNA. Los **conductos rectangulares** son piezas de **chapa plegada** (tres pliegues y cierre arista contra arista en la cuarta esquina) con desarrollo para corte. **Tuberías y presión** (Mecánica): **red de tuberías** (trazado con líneas 3D, dimensionado por velocidad, pérdidas Darcy-Weisbach, espesores B31.3 / EN 13480, categoría PED por línea, vanos entre soportes, generación de tubos, codos, tes, reducciones y bridas WN, isométrico y Excel); **comprobación a presión** (espesor de tubo, bridas P-T ASME B16.5 / EN 1092-1, refuerzo de derivaciones B31.3 §304.3.3 y vanos MSS SP-58); **recipiente EN 13445** (virola y fondos Klöpper, Korbbogen o elípticos, prueba hidráulica, categoría PED y modelo 3D con tubuladuras embridadas y patas, faldón o cunas). **Red de conductos** (HVAC › Red): trazado con líneas 3D del esqueleto, caudales por terminal, dimensionado por velocidad o pérdida unitaria (espirotubo o rectangular), cálculo de pérdidas (fricción Colebrook + singulares), circuito índice, **equilibrado** de terminales, **ventilador** necesario, **ruido** regenerado (VDI 2081, orientativo) con silenciador recomendado, **aislamiento según RITE** (espesor mínimo, pérdidas y temperatura en terminales), **mediciones** (Excel y **BC3**), **generación automática** de tubos, codos, tes, reducciones y manguitos en el ensamblaje y **plano isométrico** con lista de piezas y tabla de tramos. **Espirotubo comercial** (HVAC › Espirotubo, o Sección › Espirotubo en Conducto, Codo, Transición, Derivación, Manguito, Tapa, Compuerta y Soporte): tubo espiral Ø80–1250 en longitudes de catálogo y accesorios con extremo macho (con o sin junta EPDM): codos de 15, 30, 45, 60 y 90° prensados o por gajos (R = 1·D o 1,5·D), te 90°, te 45°, cruz y toma de silla (también reducidas), reducciones concéntricas y excéntricas, manguitos macho y hembra, tapones, abrazadera de suspensión, compuerta de regulación y sombrerete, con espesores comerciales (orientativos) seleccionables. **Conductos** rectangulares, circulares, **helicoidales (espiral, EN 12237)** y **ovales planos**: tramo recto (bridas TDC, marco angular o enchufe), **manguito de unión** para espiral, codos con radio, rectos con álabes, prensados, por gajos y ovales, transiciones rectangular/circular/oval en cualquier combinación, reducciones (también excéntricas) y desvíos con **desarrollo para corte**, te, toma de zapato, collarín, derivación a 45°, pantalón, tapas y plenums. **Terminales y equipos**: rejillas, difusores cuadrados y circulares, compuertas de regulación, cortafuegos, silenciadores, flexibles, UTA y fancoil. **Uniones, soportes y aislamiento**: bridas/marcos, soportes en trapecio o abrazadera con varilla, aislamiento. Espesor de chapa automático (UNE/EN 1507, EN 12237, calibres SMACNA). **Dimensionado** por pérdida de carga constante o velocidad (Darcy-Weisbach, Colebrook-White, Huebscher), pérdidas singulares y exportación CSV |
| **Estructura** | Perfiles EN: IPE, HEA, HEB, UPN, L, SHS, RHS, CHS, pletina, redondo. Inglete, recortar/alargar, longitudes y ángulos de corte en la lista de materiales. **Cálculo de la estructura** (Diseño › Cálculo): pórtico 3D por rigidez con apoyos (empotrado, articulado, rodillo), cargas en barras y nudos, peso propio, combinaciones ELU/ELS, comprobaciones **EC3** (axil, flexión, cortante, interacción, pandeo) y flechas, barras coloreadas por aprovechamiento y Excel. **Uniones EC3** (EN 1993-1-8): tornillos (cortante, aplastamiento, tracción, punzonamiento) y cordones en ángulo (método direccional) |
| **Simulación** | **Análisis de tensiones FEM lineal** de piezas (Inspeccionar › Análisis de tensiones): caras fijas, fuerzas o presiones sobre caras, malla de hexaedros por voxelizado con tamaño ajustable, σ von Mises y desplazamiento en color con leyenda y coeficiente de seguridad respecto al límite elástico |
| **Generadores** | (Diseño › Generadores) **ejes** escalonados con chaveteros y comprobación a torsión-flexión, **chavetas DIN 6885** con presión de contacto, **engranajes** rectos de evolvente (pareja colocada a la distancia entre centros, Lewis), **rodamientos** 62xx/63xx con vida L10h, **muelles** de compresión con rigidez y tensión |
| **Soldadura** | Cordón en ángulo entre dos caras, garganta *a*, símbolo ISO 2553 |
| **Tornillería** | Conexión atornillada con taladros y cálculo EN 1993-1-8 |
| **Dibujo** | **Plantillas ISO A4, A3, A2, A1 y A0** al crear un archivo nuevo. **Cajetín desde dibujos externos**: Colocar vistas › Cajetín › Importar DXF / DWG (2004 o posterior) / DGN (V7), con bloques expandidos y atributos convertidos en etiquetas; **etiquetas ilimitadas**, cada una con el campo al que hace referencia (del plano, propio o texto fijo), situables con un clic en la vista previa. **Cotas**: tras elegir los puntos la cota sigue al ratón hasta el clic que la suelta; el valor va siempre por encima de la línea de cota; **símbolos delante del valor** (Ø, □, R, SØ, SR, M, refrentado, avellanado, profundidad, ±, ≈, arco, t=), prefijo y sufijo libres. **Mover vistas** arrastrando: las proyectadas y auxiliares siempre alineadas con su vista padre, secciones, detalles e isométricas libres; **Ctrl + arrastrar** mueve en bloque la vista base con todas sus vistas. **Doble clic sobre una vista**: propiedades con escala (de la vista padre, normalizada o personalizada, p. ej. 1:7,5), etiqueta, aristas ocultas, marcas de centro y contorno del detalle (círculo discontinuo por defecto o continuo), con Aceptar/Cancelar. **Varias hojas**, vista base con escala automática, proyectadas (4 lados) e isométrica, **sección con rayado**, **detalle**, **auxiliar**, **partida**, **recortada**, **desarrollo de chapa** con tabla de pliegues, **sección escalonada** (línea quebrada), **corte parcial** (Break Out), aristas ocultas, marcas de centro automáticas. **Cotas recuperadas del modelo** (asociativas: siguen los cambios de la pieza), cotas lineales, **desde línea base**, **por coordenadas**, de radio, diámetro y ángulo con tolerancias (±, H7…), **tolerancias geométricas ISO 1101** y símbolos de referencia, **tabla de taladros**, **tabla de revisiones**, **plantillas de cajetín editables** (Colocar vistas › Cajetín: INV3D, ISO 7200 y compacto; celdas con campos del plano, campos propios o texto fijo; biblioteca, importar/exportar `.i3tb` y plantilla por defecto), notas de taladro/rosca, marcas y líneas de centro, texto con directriz, acabado superficial, símbolo de soldadura, globos y lista de piezas, **globos automáticos** (Anotar › Globos automáticos: uno por elemento de la lista de piezas, en columnas a los lados de la vista y con la misma numeración). **Gestor de estilos ISO / DIN / ANSI** (cotas, flechas, decimales, unidades, grosores, primer o tercer diedro). Exporta DXF (capas ISO), PDF de varias páginas y SVG |
| **Exportar** | STEP, STL, **3MF** (impresión 3D), **OBJ**, **glTF (.glb)** e **IFC4** para BIM (un elemento por componente: viga, pilar o barra, chapa, conducto y accesorio, terminal, compuerta, tubo y accesorio de tubería, tornillería; con material y propiedades) |
| **Configuración** | Se recuerda al entrar: ajustes (usuario, empresa, material, norma, hoja), materiales propios, proyecto, recientes y los documentos abiertos (autoguardado). **Carpeta de trabajo** local recordada (Chrome/Edge): Ctrl+S guarda en ella y la configuración se copia en `inv3d-config.json` para llevarla a otro PC. Archivo › Opciones de la aplicación |
| **Presentación** | Explosionado automático o manual, animación y vídeo WebM |
| **Intercambio** | Proyectos propios `.fdp` (directorio de trabajo y subdirectorios), lectura de `.ipj`, miniatura y propiedades de `.ipt/.iam/.idw/.ipn`, visor `.dwg` (LibreDWG) y `.dxf`, regla VB.NET de exportación a STEP/DWG |

**Barra de vista** en la parte superior del área gráfica de pieza y ensamblaje: zoom para ajustar, **zoom encuadre**, **vista anterior**, **vista de sección** (plano frontal, superior o lateral con desfase e inversión), orientación (6 vistas, isométrica, dimétrica, trimétrica, normal al boceto), **estilo de visualización** (sombreado con aristas, sombreado, sin líneas ocultas, líneas ocultas visibles, alámbrico), ocultar/mostrar (planos y ejes de trabajo, bocetos, triedro, cubo de vistas, aristas) y **escena** (fondo); se recuerda entre sesiones.

**Novedades 0.84.1**
- **Los cuadros de diálogo caben siempre en la pantalla** (cualquier monitor o resolución): altura limitada a la ventana con desplazamiento interior; *Crear componente* más ancho y compacto (más columnas). Al cambiar el tamaño de la ventana o arrastrar un cuadro, se recoloca para que no quede cortado.

**Novedades 0.84** — catálogo ampliado HVAC y Mecánica (*HVAC / Mecánica › Catálogo ampliado*, y en *Crear componente*)
- **HVAC**: difusor lineal de ranuras, rotacional, tobera, desplazamiento y viga fría; toma exterior antilluvia, rejilla de suelo y boca de extracción; caja VAV/CAV, compuertas antirretorno, de sobrepresión, motorizada y de control de humos (EN 12101-8); ventilador en línea, extractor de cubierta, recuperador de calor, UTA modular por secciones, batería, caja de filtros y campana de cocina; unidades split/VRF interiores y exteriores, línea frigorífica con coquilla y refnet; registro de inspección, lona antivibratoria, toma de medida, conducto de panel de lana de vidrio, textil y EI; naval: seta de ventilación, cuello de cisne, cierre estanco, compuerta A-60 y paso de cubierta. Todos con ePoints que casan con conductos de la misma sección y doble clic para editar.
- **Selección de VAV y difusores** por caudal y NC, **balance de presiones** por recinto (transferencias y rendijas).
- **Mecánica**: válvulas de compuerta, globo, bola, mariposa, retención, macho y aguja (ASME B16.10 / EN 558) con volante, palanca, reductor, actuador eléctrico o neumático; filtros en Y y de cesta, purgadores, mirillas y juntas de expansión; soportes (patín, guía, anclaje, abarcón, abrazadera, muelles variable y constante) y **soportes automáticos** por vanos; instrumentación (vaina, manómetro, termómetro, presostato, caudalímetros, válvula de seguridad); tubería de cobre, inox de prensar, PVC, PE, PP-R, multicapa y ranurado con accesorios; PCI (rociadores, BIE, hidrantes, columna seca, puesto de control).
- **Cálculos**: Hazen-Williams para rociadores/BIE (EN 12845), flexibilidad simplificada (L, Z, lira; B31.3 / EN 13480) y aislamiento RITE de tuberías asociado con medición.

**Novedades 0.83** — enlace con WebCAD Libre (CAD 2D/3D publicado en el mismo sitio, `…/CAD/`)
- **Boceto desde WebCAD**: en WebCAD, *Colaborar › INV3D › Enviar como boceto* (orden ENVIARBOCETO) manda los objetos elegidos (líneas, arcos, círculos, polilíneas, elipses, splines, puntos y textos; los bloques se descomponen) con un punto base como origen y en el plano XY, XZ o YZ. En INV3D llega como **boceto nuevo** de la pieza abierta (o de una pieza nueva), listo para restringir, acotar y extruir.
- **Plano a WebCAD**: en un plano, *Exportar › WebCAD › Editar en WebCAD* (o *Archivo › Editar el plano en WebCAD*) abre la hoja en WebCAD como dibujo DXF editable (capas MARCO, VISIBLES, OCULTAS, COTAS, EJES…), para retocarla, añadir P&ID o cajetín y guardarla en DWG/DXF.
- **Modelo a WebCAD**: en pieza o ensamblaje, *Herramientas › WebCAD › Enviar a WebCAD* (o *Archivo › Enviar a WebCAD*) inserta el modelo en WebCAD como **referencia 3D**: una malla por componente con el color de su material o aspecto, en la capa `INV3D_<nombre>` y agrupada, en vista isométrica.
- **Usuarios comunes**: WebCAD usa los usuarios de INV3D y la misma sesión (entrar o salir en una aplicación vale para las dos). INV3D publica en el navegador la dirección y la clave pública de su servidor de usuarios; basta abrir INV3D una vez.
- **Proyecto común**: WebCAD lee la carpeta de trabajo, el proyecto (.fdp) y los ajustes de INV3D (*Colaborar › INV3D › Guardar en el proyecto / Abrir del proyecto / Datos del proyecto*); los DXF que guarda en la subcarpeta de planos aparecen en la carpeta de trabajo de INV3D.
- Funcionamiento: las dos aplicaciones comparten origen (`jamanteiga.github.io`) y se hablan por el canal del navegador «cad-inv3d» con acuse de recibo a la última pestaña usada; si la otra no está abierta, el envío se deja en IndexedDB y se abre en una pestaña nueva (`#link=`).

**Novedades 0.82** — acceso con usuario y contraseña propios de INV3D
- **Usuarios propios** (tabla `inv3d_users` en Supabase, independiente de Supabase Auth y de otras apps): contraseñas cifradas (bcrypt), sesiones de 30 días, bloqueo de 5 min tras 5 intentos fallidos.
- **Primer acceso**: pide crear el **usuario administrador**. Después, *Archivo › Usuarios…* (solo administrador): alta, rol, activar/desactivar, poner contraseña y borrar. *Archivo › Cambiar mi contraseña…* y *Cerrar sesión*.
- **Puesta en marcha**: ejecutar `supabase/inv3d_users.sql` en Supabase (SQL Editor) y definir en GitHub (*Settings › Secrets and variables › Actions*) `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`. Sin ellos INV3D se abre sin pedir acceso.

**Novedades 0.81.2**
- **Juntas al añadir componentes de Mecánica** (Mecánica › Tendido › Añadir, o Ensamblar › Crear › Mecánica): grupo *Juntas* (plana EN 1514-1, espirometálica EN 1514-2, plana ASME B16.21, espirometálica ASME B16.20) que toma el tamaño de la brida elegida; grupo *Tornillería* con EN y ASME.
- **Junta apoyada en la brida**: las juntas tienen un ePoint en cada cara con el nombre de la cara de la brida; se colocan contra la cara (no dentro) y la brida siguiente se une a su otra cara.

**Novedades 0.81.1**
- **Tubo espiral con longitud libre** (HVAC › Espirotubo › Tubo espiral): cualquier longitud de 50 a 6000 mm escrita a mano; botones con las de catálogo (500, 1000, 1500, 2000, 3000, 6000).

**Novedades 0.81** — datos
- **Empaquetar (pack and go)** (Archivo): ZIP con el documento y todo lo que usa (y los planos abiertos que lo usan), prefijo/sufijo, carpetas por tipo, STEP opcional y LEEME.
- **Bóveda** (Archivo › Bóveda, o 🔒 en la barra de estado): check-in con comentario (versión y documento protegido, solo lectura), check-out, nueva revisión A→B… en eProperties, deshacer check-out, historial con apertura de versiones; en el navegador y en *_Boveda/* de la carpeta de trabajo.
- **Visor 3D (HTML)**: fichero único con el modelo y visor (vistas, alámbrico, sección, medir). **Ficha PDF 3D**: cuatro vistas y datos o lista de piezas. (Un PDF 3D U3D/PRC no se puede generar en el navegador.)

**Novedades 0.80** — cálculo
- **Tensiones en ensamblajes** (Inspeccionar › Simulación › Análisis de tensiones): voxelizado de todo el ensamblaje, piezas en contacto unidas (contacto pegado) y E de cada material; caras fijas y cargadas en cualquier componente.
- **Análisis modal** (pieza y ensamblaje): primeras frecuencias propias y formas modales animadas (iteración en subespacio con masa concentrada).
- **Simulación dinámica** (ensamblaje): una unión de rotación, corredera o trayectoria como motor, ley cicloidal/armónica/lineal, gravedad; posiciones, velocidades y aceleraciones de cada componente, par o fuerza y potencia del motor (dinámica inversa por energía), gráficas, reproducción y CSV.

**Novedades 0.79** — planos
- **Cotas automáticas** (Anotar › Cota › *Cotas automáticas*, o en las propiedades de la vista): totales, posición de taladros en línea base desde la esquina inferior izquierda, diámetros con número de taladros iguales (*4×Ø10*) y radios; al repetir se sustituyen.
- **Lista de cortes** de estructura (Anotar › Tabla › *Lista de cortes*): barras agrupadas con cantidad, perfil, longitud por el eje y de punta larga, ángulos de corte, material, masa y totales.
- **Vistas explosionadas** (propiedades de la vista de ensamblaje › *Vista explosionada*): con los desplazamientos de la presentación.

**Novedades 0.78** — pieza
- **Solevación con curva guía y línea central** (Modelo 3D › Solevación): con línea central las secciones se unen a lo largo de ella; con curva guía el tamaño de las secciones intermedias sigue a la guía.
- **Barrido con torsión y escala final** (Modelo 3D › Barrido).
- **Multicuerpo**: carpeta *Cuerpos sólidos* en el árbol con volumen por cuerpo; ocultar/mostrar, mostrar solo uno, renombrar, **pieza nueva con un cuerpo**, crear componentes y **Eliminar cuerpo** (operación del historial).
- **Vaciado con espesor distinto por cara** (Modelo 3D › Vaciado › Clic en cara › Espesor distinto).
- **Empalme cara a cara** (Modelo 3D › Empalme › Cara a cara): aristas comunes entre dos conjuntos de caras.

**Novedades 0.77** — ensamblaje avanzado
- **Restricciones nuevas** (Ensamblar › Restringir › *Avanzadas*): **Anchura** (dos caras de cada componente; planos medios coincidentes), **Leva** (superficie de leva muestreada y seguidor plano o de rodillo, siempre en contacto) y **Trayectoria** (arista con sus tangentes o líneas de esqueleto unidas; posición libre o conducida en mm; *Conducir* la anima).
- **Límites de recorrido** en *Coincidir*, *Al ras* y *Ángulo* (mínimo y máximo): se arrastra dentro del margen.
- **Alt + arrastrar**: de una cara de un componente a una cara, eje o plano de otro crea la restricción (Coincidir / Tangente), con aviso de lo que se va a crear.
- **Subensamblajes flexibles** (clic derecho en el árbol): sus piezas no fijas se mueven según sus restricciones internas y se pueden restringir y arrastrar; posiciones guardadas en el ensamblaje superior.
- **Modo ensamblaje grande** (barra de vista › Ocultar/mostrar): oculta piezas pequeñas, aristas y grapa de espirotubo; contador de piezas ocultas; se sugiere con más de 300 piezas.

**Novedades 0.76** — manejo rápido
- **Espacio**: caja de órdenes del contexto junto al cursor, con buscador (👁 enseña dónde está en la cinta, ＋ la añade a la caja). **Ctrl+K**: buscar orden.
- **Clic derecho en el 3D**: menú radial con 8 órdenes del contexto y *Repetir* la última (*Edición › Repetir*).
- **Cotas en el 3D**: al pulsar una cara de una operación sale su cota editable; en extrusiones, flecha naranja para arrastrar la distancia.

**Novedades 0.75** — enlace con la app HVAC
- **Componentes desde HVAC** (módulo 6 · Componentes › botón **Exportar a INV3D** en cada ficha con vista 3D):
  - **Espirotubo** EN/NWT, **aislado** y **estanco** (tubo, codos, derivaciones 45° y cónicas, te 90° normal y aislada, reducciones, acoplamientos, tapones) llegan como **piezas paramétricas** del generador de espirotubo, con bocas (ePoints), COPIC y masa de tabla. La Ød3 de la TABLE 4H-1 de HVAC (valor exterior) se pasa a la nominal de la 4I-1.
  - El resto (bridas, juntas, dampers, terminales, difusores, transiciones, válvulas, penetraciones…) llega con la **geometría de la ficha** reconstruida como sólido (placas con taladros, tubos, cilindros, revoluciones, troncos, solevaciones, codos rectangulares; codo por gajos con el generador). No se importan el conducto de muestra ni el mamparo de contexto; lo no reconstruible se indica.
  - Si INV3D está abierto en otra pestaña del mismo sitio se inserta en el **documento activo** (en un ensamblaje se coloca unido a la boca libre seleccionada; si no, pieza nueva). Si no está abierto, HVAC lo abre con el componente (`#hvac=` en la dirección).

**Novedades 0.74.1**
- **Tríada de orientación** en la esquina inferior izquierda del área 3D (pieza, chapa y ensamblaje): ejes **X** rojo, **Y** verde y **Z** azul con flechas y letras, que giran con la vista para saber en todo momento hacia dónde se mira. Se puede ocultar en la barra de vista › Ocultar/mostrar › *Tríada de orientación (esquina)*; el triedro del origen sigue aparte (*Triedro de ejes en el origen*).

**Novedades 0.74** — operaciones de ramal en espirotubo
- **Cambiar Ø del ramal** (clic derecho › *Ramal ▸ Cambiar Ø del ramal (con reducción)…*): cambia el Ø de las piezas del ramal (tubos, codos, tes, manguitos…) y pone la **reducción** EN, NWT o aislada en la unión con la pieza anterior, con el manguito si las bocas son del mismo género.
- **Convertir el ramal** a *espirotubo EN 1506*, *NWT* o *aislado* (clic derecho › *Ramal ▸*): cada pieza se sustituye por su equivalente (codo → codo NWT 1,5·DN1 o codo aislado, te → te 4H-1 o te aislada, reducción → 4B o 4Ñ, tapas…), se quitan los manguitos que sobran y se ponen los que faltan (acoplamientos aislados en el aislado). Lo que no tiene equivalente (o tubos > 3000 mm al pasar a aislado) se indica.
- **Insertar derivación aquí…** (clic derecho sobre un tubo de espirotubo): te 90° o 45° (NWT: te 4H-1 o derivación 4E-2; aislado: te aislada 4I-1), Ø de la derivación, posición y dirección de salida. El tubo se parte en dos y lo de detrás queda en su sitio.
- **Soportes de espirotubo** (HVAC › Ingeniería › Soportes): **abrazadera con varilla** en los tubos de espirotubo, sobre el Ø exterior (camisa en los aislados); en la *Medición espirotubo* (resumen, Excel y BC3).
- **Tender hasta con codos de 45°** (cuadro *Tender hasta…* › Codos: 90° / 45°): cada esquina se achaflana con dos codos de 45° y un tramo inclinado; vale para conductos, tubería y espirotubo.

**Novedades 0.73.2**
- Eliminadas las referencias a marcas comerciales de CAD de la aplicación, la ayuda, el asistente IA, la descripción de la página y este documento. El modo de inserción paramétrica se guarda ahora como `param`.
- Quitados del repositorio los ficheros de una compilación antigua (carpeta `assets/` de la raíz) y la función sin uso que creaba proyectos `.ipj`.

**Novedades 0.73.1** — ayuda actualizada (77 temas)
- Temas nuevos: **Novedades recientes**, **Espirotubo NWT**, **Espirotubo aislado**, **Conducto estanco** y **Medición de espirotubo por COPIC**; tema **Espirotubo** reescrito (familias, uniones macho/hembra y manguitos automáticos, editar con doble clic, medir).
- Actualizados: ensamblaje (doble clic en espirotubo, manguitos automáticos), **Mover, girar y ramales** (sección *Girar* en Propiedades y en el doble clic), *Tender hasta* (por sistema), aislamiento (piezas preaisladas), lista de materiales (COPIC en Material), ePoints (tamaño en pantalla), vistas y globos (recolocación al cambiar la escala), centro de contenido y solución de problemas.
- Ayuda dinámica, fichas de la cinta y Mayús+F1 enlazan con los temas nuevos; en **Ayuda › Temas** botones *Espirotubo*, *Espirotubo aislado* y *Medición espirotubo*; **Ayuda › Novedades** abre las novedades recientes.

**Novedades 0.73**
- **Doble clic sobre una pieza de espirotubo = editarla con su generador** (EN, NWT, aislado y estanco): se abre *Editar · pieza* con sus valores (tipo, Ø, Ø2/Ø3, ángulo, radio, longitud, junta, chapa, material) y **Actualizar pieza** la regenera en su sitio manteniendo sus uniones (lo de detrás se recoloca); también la sección **Girar**. Vale para las piezas creadas desde esta versión (las anteriores abren Propiedades).
- **Medición de espirotubo por COPIC** (HVAC › Ingeniería › *Medición espirotubo*): tubos en **metros** por sistema y Ø con su desglose (p. ej. 2 × 3000 + 1 × 1500), accesorios por **unidades**, código **COPIC** de cada partida (8 cifras, *CAT. ID n* de la TABLE 4G-1 o *(oculto)* en los codos aislados), manguitos y acoplamientos, **juntas EPDM** de labio por Ø y **masas**. Exporta a **Excel** (hojas *Medición* y *Resumen*) y **BC3** (un capítulo por sistema, una partida por COPIC).

**Novedades 0.72**
- **Girar también en el panel Propiedades** (a la derecha, al seleccionar un componente del ensamblaje): eje / plano, punto de giro, 15°, 30°, 45°, 90°, 180°, 270° y ángulo libre, igual que en la ventana del doble clic (sustituye a los antiguos botones *Girar 90° X Y Z*).
- **Revisión de la inserción de componentes de espirotubo** (comprobado colocando cadenas EN, NWT, aisladas y estancas):
  - **Manguitos automáticos**: al unir dos bocas **hembra** (tubo con tubo) se pone solo el **manguito macho** y, entre dos **macho** (codo con codo), el **manguito hembra**; en el sistema **aislado**, el **acoplamiento aislado macho / hembra**. Vale para el centro de contenido, Añadir / Crear y la inserción espacial. Antes se unían directamente.
  - **Aviso de secciones que no casan** al colocar (p. ej. codo Ø160 en un tubo Ø200): «pon una reducción».
  - **Tender hasta** desde una boca de espirotubo, espirotubo aislado o conducto estanco tiende **con piezas de ese sistema** (tubos ≤ 3000 mm / 6000 mm en estanco, codos del sistema y los manguitos o acoplamientos necesarios, con sus longitudes descontadas); antes ponía conducto circular con bridas TDC y juntas.
  - Acoplamiento aislado macho y tapa aislada macho: sus bocas son ahora **macho**.
  - Holguras: ya no avisa entre dos tubos unidos por un manguito.

**Novedades 0.71**
- **Girar desde la ventana de propiedades** (doble clic sobre un componente del ensamblaje: Propiedades del componente, y los cuadros de edición HVAC y de tubería): sección **Girar** con
  - **Eje / plano**: eje del ePoint de conexión, **ejes X, Y, Z de la pieza** (normales a sus planos YZ, XZ, XY), **ejes X, Y, Z globales** o el eje de **cualquier otro ePoint** de la pieza;
  - **Por**: el ePoint de conexión o el origen de la pieza (en los ejes de ePoint, ese ePoint);
  - **Ángulo**: botones **15°, 30°, 45°, 90°, 180°, 270°**, sentido **+ antihorario / − horario** y ángulo libre con *Girar* (o Intro).
  - Gira el componente y lo que arrastra detrás; sobre el eje de su unión sigue unido, sobre otro eje se suelta y queda fijo. Ctrl+Z deshace.

**Novedades 0.70.3**
- **Longitud del tubo espiral aislado editable** (HVAC › Espirotubo › Tubo espiral aislado / aislado acústico): se escribe libremente y se limita a 200–3000 mm al pulsar Intro o salir del campo (antes se corregía en cada tecla y no dejaba cambiarla). Igual en el conducto estanco (100–6000 mm).
- **Piezas preaisladas sin aislamiento adicional**: tubo aislado y aislado acústico, codos, te, reducción, acoplamientos y tapas aislados ya llevan su lana. *Aislamiento* (HVAC › Ingeniería) las omite y lo indica, Propiedades del componente no ofrece aislarlas y el clic derecho no muestra *Aislamiento…*; si tenían aislamiento añadido se quita.

**Novedades 0.70.2**
- **Tubo espiral aislado corregido según DET. 4S-1 / 4T-1**: tubo interior Ød y camisa ØD **a ras en los dos extremos** (L = 3000 máx.), d, D, M y COPIC de las tablas 4S-1 / 4T-1; espesor e y COPIC del tubo interior de la TABLE 4A-2. Masa = M de la tabla (Ø200 × 3000 → 20,6 kg).
- **Sistema aislado a tope**: codos, reducción y acoplamiento hembra tienen sus ePoints en las caras extremas (camisas a tope). El **acoplamiento macho** y la **tapa macho** llevan machos Ød − 1 de 50 mm que entran en el tubo interior; su ePoint está en la cara de la camisa. Masas iguales a las tablas 4O-1 / 4Q-1.

**Novedades 0.70.1**
- **Lista de materiales con el COPIC en «Material»** (ensamblaje, lista de piezas del plano, Excel y CSV): si la pieza tiene código COPIC en eProperties › Nº de existencias sale *COPIC 11281108*; las NWT de catálogo salen *COPIC CAT. ID n* (TABLE 4G-1); el resto, su material. Los COPIC ocultos (codos aislados) no se muestran.

**Novedades 0.70**
- **TABLE 4A-2 (SPYRODUCT SELECTION TABLE)** aplicada al **tubo espiral** (espesor e: Ø80–200 → 0,5; Ø224–315 → 0,8 mm; COPIC en eProperties › Nº de existencias; designación *SPYRODUCT HELICOIDAL NWT, GALVANISED STEEL*) y al **tubo interior de los tubos aislados y aislados acústicos** (DET. 4S-1 / 4T-1: Ød, ØD, M por 3 m y COPIC, ya según tablas; ahora con el e y el COPIC del tubo interior de 4A-2).
- **Conducto estanco (soldadura a tope)** — tubo de acero, no espirotubo — en HVAC › Espirotubo › *Estanco · soldadura a tope* (y *Conducto estanco* en la cinta y en Añadir / Crear):
  - **Conducto circular estanco (TABLE 4U-2)**: Ød 80–180 → ØD 88,9–193,7 × e 3,2–5,4, longitud libre, masa = M kg/m de la tabla, COPIC.
  - **Codo 90° y 45° radio corto para soldadura a tope (TABLE 4V-2)**: ØD × e, radio a, masa M y COPIC de la tabla.

**Novedades 0.69**
- **Espirotubo aislado**, en HVAC › Espirotubo › *Aislado · reducción, acoplamientos y tapas*, con medidas y **masa = m de cada tabla**:
  - **Reducción aislada hembra-hembra (DET. 4Ñ-1)**: zócalos ØD1/Ød1 y ØD2/Ød2 de 50 mm y cono L (TABLE 4Ñ-1, 45 combinaciones).
  - **Acoplamiento aislado macho (DET. 4O-1)**: tubo interior Ød1 saliente 50 mm a cada lado y tramo central con camisa ØD1.
  - **Acoplamiento aislado hembra (DET. 4P-1)**: camisa ØD1 y tubo Ød1 de longitud L (97/139) con nervio central.
  - **Tapa (end cap) aislada macho (DET. 4Q-1)**: fondo, camisa y macho de 50 mm, longitud L (60/80).
  - **Tapa aislada hembra (DET. 4R-1)**: la tapa existente toma ahora la masa de la TABLE 4R-1.
- **Catálogo de espirotubo reordenado** por familias: EN 1506, **NWT · codos y derivaciones (4D, 4E, 4H)**, **NWT · reducciones y manguitos (4B, 4C)**, **Aislado · tubo, codos y te (4I–4N)** y **Aislado · reducción, acoplamientos y tapas (4Ñ–4R)**. Accesos directos en la cinta (HVAC › Espirotubo comercial: *Codos NWT*, *Derivaciones NWT*, *Reducciones / manguito NWT*, *Codos y te aislados*, *Reducción aislada*, *Acoplamientos y tapas aisl.*) y en el centro de contenido de **Añadir / Crear** (grupos *Espirotubo NWT* y *Espirotubo aislado*).

**Novedades 0.68**
- **Codos aislados para espirotubo** (HVAC › Espirotubo › Codos › *Codo aislado 15–90° (DET. 4J…4N)*): **90° (DET. 4J-1), 60° (4K-1), 45° (4L-1), 30° (4M-1) y 15° (4N-1)**, Ød 80–300 con su ØD exterior, **L** (del vértice al collar) y **m** de las tablas **4J-1…4N-1**. Radio R = L / tan(θ/2), gajos con cordón en cada junta (2, 3 o 4 según el ángulo) y collar de 50 mm en cada boca (recibe el tubo interior del tubo aislado, que sobresale 50 mm: las camisas quedan a tope). **Masa del modelo = m de la tabla** (material equivalente). Código **COPIC** guardado pero **oculto** hasta nuevo aviso.

**Novedades 0.67**
- **Tes 90° NWT para espirotubo** (HVAC › Espirotubo › Derivaciones):
  - **Te 90° NWT (DET. 4H-1)**: tronco Ød1 con machos **a** y cordones, **L** entre cordones y derivación Ød3 hasta **H** (eje del tronco → cordón) con su macho; TABLE 4G-1 ID 14 *90° T BRANCH NWT, GALVANISED STEEL*.
  - **Te 90° NWT aislada (DET. 4I-1)**: además, camisa y aislamiento **ØD1** sobre L y **ØD3** en la derivación hasta H.
  - Medidas de **TABLE 4H-1 / 4I-1** (55 combinaciones Ød1 80–300 × Ød3 80–Ød1: L, H, ØD1, ØD3) y **masa del modelo = m de la tabla** (material equivalente por tamaño; ±5 %). **e** y **a** según TABLE 4G-2. Junta EPDM opcional, ePoints en los cordones.

**Novedades 0.66**
- **Derivaciones 45° NWT para espirotubo** (HVAC › Espirotubo › Derivaciones):
  - **Derivación 45° NWT con reducción (DET. 4E-2)**: tronco recto Ø DN1 y derivación Ø DN3 (TABLE 4G-1 ID 11 *BRANCHS 45° NWT, GALVANISED STEEL*).
  - **Derivación 45° cónica NWT con reducción (DET. 4E-3)**: tronco cónico excéntrico Ø DN1 → Ø DN2 con la generatriz plana del lado de la derivación, y derivación Ø DN3 (TABLE 4G-1 ID 13 *45° T BRANCH NWT, GALVANISED STEEL*).
  - **TABLE 4E-1**: **L2 = Ø DN3 × 1,4 + 60** (tronco entre cordones, derivación centrada) y **L3 = 0,7·Ø DN1 + 0,5·Ø DN3 + 30** (del eje del tronco al cordón de la derivación); **Ø DN1 ≥ Ø DN3**; DN1, DN2, DN3, **e** y **a** según **TABLE 4G-2**. Machos con cordón de 10 mm en las tres bocas, junta EPDM opcional, ePoints en los cordones.
  - **Nota de la hoja 4E**: cuando la derivación es reducida, el cuadro recuerda que se puede usar una **te 45° igual + la reducción de la hoja 4B**, con un botón que crea las dos piezas (en el ensamblaje coloca la derivación y deja la reducción NWT lista para ponerla en su boca).

**Novedades 0.65**
- **Codos NWT para espirotubo** (HVAC › Espirotubo › Codos › *Codo NWT 15–90° (DET. 4D)*): **15° (DET. 4D-1), 30° (4D-2), 45° (4D-3), 60° (4D-4)** con **R = Ø DN1**, **90° radio largo (4D-6) R1 = 1,5 × Ø DN1** (por defecto) y **90° radio corto (4D-5) R = Ø DN1** (solo cuando no cabe el largo). Curva prensada con macho **a** y cordón en cada extremo, **e** y **a** según **TABLE 4G-2**, junta EPDM opcional. Designación **TABLE 4G-1** ID 5 a 10 (*15° ELBOW R=DN1 FOR VENT. DUCT, GALVANISED STEEL*… *90° ELBOW R=1.5DN1…*, COPIC CATALOGUE). Parámetros DN1, R/R1, a y e; ePoints en los cordones.

**Novedades 0.64.1**
- **Manguito NWT para espirotubo (DET. 4C-1)** (HVAC › Espirotubo › Uniones y cierres): macho **a** · cordón central de 10 mm · macho **a** (longitud total 2a + 10), con **Ø DN1, e y a** según TABLE 4C-1 → **TABLE 4G-2** (Ø80–125: e 0,5 / a 30 → 70 mm; Ø160–300: e 0,8 / a 40 → 90 mm) y junta EPDM opcional en los dos extremos. Designación TABLE 4G-1 ID 4 *COUPLING FOR VENTILATION DUCT, GALVANISED STEEL* (COPIC CATALOGUE). ePoints en las dos caras del cordón: une dos tubos espirales.

**Novedades 0.64**
- **Reducciones NWT para espirotubo** (HVAC › Espirotubo › Reducciones): **Reducción concéntrica NWT (DET. 4B-1)** y **Reducción excéntrica NWT (DET. 4B-2)**, con generatriz plana en la excéntrica. Geometría: macho Ø DN1 de longitud **a** · cordón de 10 mm · cono **L = (Ø DN1 − Ø DN2) × 2** (TABLE 4B-1) · cordón de 10 mm · macho Ø DN2 de longitud **a**; espesor **e** y **a** por diámetro según **TABLE 4G-2** (Ø80–125: e 0,5 / a 30; Ø160–300: e 0,8 / a 40); junta EPDM opcional. Designación según **TABLE 4G-1** (ID 2 *REDUCER FOR VENT. DUCT, GALVANISED STEEL* e ID 3 *ECCENTRIC REDUCER…*, COPIC CATALOGUE en eProperties › Nº de existencias). Parámetros DN1, DN2, L, a1, a2 y e en la pieza; ePoints en los cordones (encajan con el tubo espiral).
- **ePoints más pequeños en el 3D**: tamaño fijo en pantalla (unos 8 px), sin pasar del tamaño anterior al alejarse; ya no tapan la pieza al acercarse.

**Novedades 0.63.1**
- Dibujo: **al cambiar la escala de una vista** (Propiedades › Escala o doble clic en la vista) todo lo suyo la sigue: los **globos automáticos se vuelven a colocar** (flecha al centro visible de cada componente y columnas a los lados, sin cruces), y las **cotas, anotaciones, notas, recorte, círculos de detalle y líneas de sección** se escalan desde el centro de la vista. Las vistas proyectadas conservan la alineación con separación proporcional y aplican lo mismo a sus elementos.

**Novedades 0.63** — ayuda interactiva
- **Tutoriales guiados** (Ayuda › *Tutoriales*): primera pieza (boceto y extrusión), primer tendido HVAC, cortar/dividir/cambiar longitudes, aislar el tendido, plano de fabricación y primer plano de una pieza. Resaltan el botón real o el punto del 3D donde actuar, explican el paso y **avanzan solos** cuando lo haces; *Hacerlo por mí*, *Atrás*, *Saltar* y *Salir*. Trabajan en documentos nuevos.
- **Muéstrame dónde / Hacerlo**: las rutas de menú de la ayuda son clicables: abren la pestaña y resaltan el botón (👁) o lo pulsan (▶). La ventana de ayuda se aparta si tapa el botón. En cada tema, botones *Muéstrame dónde*, *Hacerlo*, *Tutorial* y *Abrir ejemplo*.
- **Ejemplos para practicar**: ensamblaje HVAC (recto, codo, transición, espiral, te, codo prensado y difusor) y pieza de chapa, desde los temas o Ayuda › Aprender.
- **Pregunta a la ayuda**: caja ❓ en la ventana de ayuda; responde con los temas y renglones más relevantes; **Preguntar a la IA** abre el asistente con tu pregunta y esos temas.

**Novedades 0.62**
- **Pestaña Ayuda** en la cinta (pieza, ensamblaje y dibujo), como Presentación o Herramientas: *Ayuda de INV3D*, *Ayuda contextual* (Mayús+F1), *Ayuda dinámica* (panel), temas directos (primeros pasos, pieza, chapa, ensamblaje, HVAC, aislamiento, tubería, fabricación, plano de fabricación, dibujo), atajos, solución de problemas, novedades y Acerca de. En la barra superior queda solo el botón **?**.
- Plano de fabricación, **hoja 3 Nesting**: chapas **ordenadas por espesor**; en el **centro real de cada pieza** (el punto más interior: en las tapas de codo el centro del rectángulo cae fuera de la chapa) su **globo** con la marca de la hoja 1 y debajo el texto **item, cantidad y espesor**, con un tamaño que cabe dentro de la pieza.
- **Codos rectangulares en el desarrollo**: las piezas de codo guardadas sin especificación HVAC (creadas en versiones anteriores) ahora se reconocen por su nombre (*Codo 90 600×400 e=0.8*, *… AL* con álabes, *Codo 90 Ø250*) y salen en los desarrollos, el anidado y el nesting. Las piezas que no tienen desarrollo se listan en la hoja 2 bajo **SIN DESARROLLO** con el motivo.

**Novedades 0.61** — ayuda dinámica
- **Mayús+F1**: abre la ayuda de lo que estás haciendo: el cuadro abierto (Aislamiento, Fabricación y cada una de sus pestañas, Extrusión…), la orden activa (línea, cota, recortar, Tender hasta, unidad de montaje…), el modo (boceto, patrón plano, presentación) o la pestaña de la cinta. Con el ratón sobre un botón de la cinta, el tema de ese botón. También en Ayuda ▾ › *Ayuda de lo que estoy haciendo*.
- **Botón ?** en la barra de título de todos los cuadros de diálogo y de las operaciones del panel de propiedades.
- **Fichas ampliadas en la cinta**: al dejar el ratón sobre un botón, qué hace, su atajo y *Más información*.
- **Panel «Ayuda dinámica»** (Ayuda ▾ › *Ayuda dinámica (panel)*): bajo Propiedades, cambia solo con el contexto y muestra un consejo, los puntos clave y temas relacionados.
- **72 temas** (antes 20): boceto (dibujar, restricciones, modificar), extrusión, solevación, agujero, empalme, patrones, operaciones de trabajo, superficies, parámetros, eLogic, ePoints, chapa (pestañas, estilo, patrón plano), colocar, restringir, crear componente, lista de materiales, interferencias, generador HVAC, Tender hasta, cortar y dividir, máximos y unidades, ramal, aislamiento, calcular, soportes, red de conductos, tubería, tornillería, presión, spools, anidado, etiquetas, presupuesto, estados, planos, vistas, cotas, globos, cajetín, EC3, FEM, medir, importar/exportar…

**Novedades 0.60** — ayuda
- **Ventana de ayuda al estilo Windows** (Ayuda ▾ › *Ayuda de INV3D*, o Archivo › Ayuda de INV3D): ventana independiente que se mueve, cambia de tamaño, minimiza y maximiza, con barra *Ocultar · Atrás · Adelante · Inicio · Imprimir · Ventana aparte* y panel con **Contenido** (libros y temas), **Índice** (palabras clave) y **Buscar** (temas por nº de apariciones y coincidencias resaltadas, sin distinguir tildes).
- **20 temas con capturas reales** de la aplicación (clic para ampliar), enlaces entre temas y temas relacionados. *Ventana aparte* abre toda la ayuda en una ventana del navegador; *Imprimir* imprime el tema.
- Corregido: los **menús contextuales largos** se salían de la pantalla por abajo; ahora se recolocan dentro de la ventana y, si no caben, se desplazan con la rueda.

**Novedades 0.59.2**
- Menú **Ayuda** (barra superior, a la derecha de IA): *Ayuda de INV3D* con temas y buscador (primeros pasos, ratón y vista, boceto, pieza, chapa, ensamblaje, HVAC, espirotubo, ingeniería y aislamiento, mecánica, fabricación, plano de fabricación, dibujo, IA, archivos, atajos y solución de problemas), atajos de teclado, novedades y Acerca de. También en Archivo › Ayuda de INV3D y como orden asignable a un atajo.

**Novedades 0.59.1**
- Plano de fabricación: **hoja 3 «Nesting 1:1»** (libre, a escala real) con el **anidado de todas las chapas** en formatos de **2500 × 1250**: contorno de cada chapa, piezas colocadas (con giro de 90°), **globo con la marca** de cada pieza (la de la hoja 1) y, encima de cada chapa, texto con nº de chapa, formato, **espesor, material, nº de piezas, aprovechamiento y kg bruto/neto**. Separado por espesor y material; aviso si alguna pieza no cabe. Exportable a DXF a 1:1.

**Novedades 0.59** — espirotubo y aislamiento en propiedades
- **Espirotubo con su grapa helicoidal a la vista**: en el 3D y en las vistas del plano (con aristas ocultas) se dibuja la doble línea de la grapa con su paso (100 mm hasta Ø200, 137 mm por encima), sin geometría pesada.
- **Tubo espiral aislado** y **aislado acústico** (HVAC › Espirotubo › Tubo): doble pared, tubo interior **Ød**, lana y camisa espiral exterior **ØD**, el tubo interior sobresale 50 mm por cada extremo; **L máx. 3000 mm**. Tablas 4S-1 / 4T-1: Ød → ØD, **M** (kg por tubo de 3 m; la masa del modelo la reproduce) y **código COPIC** (en eProperties › Nº de existencias y en la descripción). **Tapa extremo aislado hembra** (detalle 4R-1, collar 30 mm) en Uniones y cierres.
- **Aislamiento en Propiedades del componente** (doble clic o clic derecho › Propiedades): tipo, espesor, *Aislar / Cambiar / Quitar*. Ahora se puede aislar cualquier pieza, también las que no tienen especificación HVAC (con funda sobre su envolvente).
- Los **espirotubos ya no se dividen** automáticamente con bridas (se unen con manguitos y van en longitudes de catálogo).
- Corregido: al cargar los materiales del usuario se borraban los materiales registrados por los catálogos.

**Novedades 0.58.5**
- Aislamiento en el 3D: translúcido al **75 % de transparencia** por defecto y con su color (lana mineral amarillenta, espuma elastomérica gris oscuro), con los bordes algo más marcados. **Deslizador de transparencia** (0–95 %) en HVAC › Ingeniería › Aislamiento › Ver: translúcido.

**Novedades 0.58.4**
- **Borrar una vista borra todo lo suyo**: sus vistas hijas, cotas, globos, anotaciones (ejes, marcas de centro…), notas, tablas y la lista de piezas si dependía de ella (Supr, árbol o propiedades de la vista). Las notas pueden ir ligadas a una vista: se mueven y se borran con ella.
- **El aislamiento no se dibuja en las vistas de ensamblaje** (la vista coincide con el 3D con el aislamiento oculto); antes la isométrica salía con las fundas de aislamiento y el conducto por dentro en líneas ocultas.
- Plano de fabricación: **peso total y CdG al lado del cajetín**; en la hoja de desarrollos el **globo va sin flecha** y el rótulo es **un solo texto multilínea** (nombre, cantidad, espesor), editable como una nota (Intro = nueva línea). **Notas multilínea** en general; al exportar a DXF cada renglón sale alineado como en el dibujo.

**Novedades 0.58.3**
- Plano de fabricación, hoja de desarrollos 1:1: **debajo de cada pieza** van un **globo con su marca** (la misma de la lista de piezas y de los globos de la hoja 1), con flecha a la pieza, y bajo él **nombre, cantidad y espesor**. Rótulos y globos escalados para leerse a 1:1, y las piezas se separan lo suficiente para que los rótulos no se pisen.

**Novedades 0.58.2**
- **Globos con flecha**: la directriz de los globos termina en **flecha** (antes un punto).
- **Los globos automáticos apuntan al medio de cada componente**: al punto visible más cercano al centro de la zona que se ve de la pieza (calculado sobre su malla, teniendo en cuenta lo que tapan las demás), no a una arista entre dos piezas.

**Novedades 0.58.1**
- Dibujo: ya no aparecen **ejes (líneas de trazo y punto) sueltos** atravesando la hoja: las marcas de centro automáticas no se ponen en vistas isométricas ni en «círculos» mayores que la propia vista.
- **Globos automáticos sin cruces**: si dos directrices se cruzan se intercambian sus globos en la columna hasta que no quede ninguno.

**Novedades 0.58** — plano de fabricación automático (ensamblaje: **HVAC › Ingeniería › Plano de fabricación**, **Mecánica › Fabricación › Plano de fabricación** o Fabricación › Planos)
- **Hoja 1** (A3): **isométrica** del conjunto colocada a la izquierda, **globos de todas las piezas** con su **lista de piezas**, símbolo del **centro de gravedad** en la vista y, debajo, **peso total del conjunto** y **CdG (X, Y, Z)**.
- **Hoja 2 «Desarrollos 1:1»**: hoja **libre, sin formato ni cajetín, a escala 1:1**, con el **desarrollo de cada pieza de chapa** (conductos rectangulares, transiciones, reducciones, piezas de chapa, y cada pieza de los codos: tapas, garganta, talón y gajos; virolas) colocados de izquierda a derecha con separación suficiente. En el centro de cada uno: **nombre de la pieza, cantidad y espesor**. Lista para exportar a **DXF** a escala real.
- Al terminar se pide **guardar el dibujo** (en la carpeta del proyecto si está definida).
- Hojas libres: el árbol las marca como «(libre)»; el encuadre se ajusta al cambiar de hoja.

**Novedades 0.57.2** — dibujo
- **Transiciones y superficies libres en las vistas**: las transiciones rectangular-circular, reducciones y desvíos (caras solevadas de chapa) y cualquier cara B-spline salen con su **contorno aparente** y sus aristas, visibles u ocultas según el resto del modelo (antes podían no dibujarse).
- **Mover cualquier vista**: todas las vistas se arrastran libremente; las proyectadas y auxiliares se **enganchan** a la alineación con su vista padre al acercarse a menos de 5 mm (**Mayús** al arrastrar: sin enganche). Los **globos y anotaciones** de una vista se mueven con ella (también Ctrl + arrastrar en bloque).

**Novedades 0.57.1**
- **eProperties** (antes iProperties) y **eLogic** (antes iLogic): reglas en Administrar con `eProp()` (sigue valiendo `iProp()`) y desencadenador **eTrigger**.
- Herramientas: quitados los ejemplos *Brida* y *Escalera*.

**Novedades 0.57** — aislamiento asociado (HVAC › Ingeniería › *Aislamiento*, clic derecho › *Aislamiento…* o *Ramal ▸ Aislar ramal…*)
- **Asociado a cada pieza**: se rehace solo al **cortar, dividir, cambiar longitud o sección, mover o borrar** la pieza, en el mismo paso de deshacer (antes quedaba como copia fija).
- **Todas las piezas**: rectos y codos con su forma; transiciones, tes, compuertas, plenums y codos con álabes con una **funda** sobre su envolvente. Casillas para elegir rectos, codos y accesorios.
- **Tipos**: lana mineral, lana + **aluminio**, lana + **chapa 0,6** (exterior), **espuma elastomérica** e **interior** (lana con velo; reduce la sección libre y *Calcular* usa la sección libre). Espesores rápidos 20–50 mm con los mínimos RITE a la vista.
- **Vista**: translúcido (por defecto), opaco u oculto.
- **Mediciones** por tipo y espesor: m² de superficie de conducto, m³, kg y m² de acabado; **CSV** y **BC3**. El presupuesto (Fabricación) las usa por tipo, con el precio del acabado.
- Corregido: *Longitud del tramo…* sobre un tramo con piezas detrás dejaba sus uniones de salida en la boca equivocada (restricciones no satisfechas).

**Novedades 0.56** — coordinación y tendido
- **Soportes en verticales**: HVAC › Ingeniería › *Soportes* pone también **ménsulas a pared** en los tramos verticales (cada ≥ 3000 mm, brazos hacia el lado W); los inclinados se avisan.
- **Aislamiento de codos**: *Aislamiento* aísla también los codos con radio, prensados y por gajos (misma línea de eje, con el espesor elegido); los codos rectos con álabes y accesorios se indican para aislar en obra.
- **Pasos por mamparo / cubierta** (clic derecho sobre un tramo recto › *Paso por mamparo aquí (estanco)* o *(A-60)…*): manguito con holgura de 10 mm, chapa de refuerzo de 6 mm (+100 mm) y, en A-60, aislamiento del espesor indicado; en la lista de materiales y etiquetas.
- **Plantillas de tendido**: clic derecho › *Ramal ▸ Guardar como plantilla…* (el ramal o las piezas resaltadas, con sus uniones); en cualquier boca libre, clic derecho sobre el ePoint › *Insertar plantilla* › nombre: se inserta orientada y unida a la boca, a 0 GDL. Se guardan en este navegador.
- **Revisiones** (Fabricación › *Revisiones*): *Guardar revisión actual* y *Comparar con la actual*: piezas **nuevas** (verde) y **modificadas** (naranja: otra pieza, movidas o giradas) en el 3D, lista de **eliminadas** y CSV de cambios.

**Novedades 0.55** — taller (HVAC › Ingeniería › *Fabricación*)
- **Unidades e izado**: por unidad de montaje, medidas de la caja envolvente, peso, **centro de gravedad** (X, Y, Z del ensamblaje) y **peso de izado** con suplemento de eslingas y útiles (10 % por defecto); CSV.
- **Etiquetas QR**: PDF de etiquetas de **piezas** o de **unidades** (código, descripción, medidas, material, peso, sistema, unidad, estado, proyecto) con QR `INV3D|proyecto|ensamblaje|pieza|unidad|peso`; A4 2×7 (105×42 mm) o etiquetadora 100×50 mm.
- **Tornillería**: material de unión de todas las uniones embridadas: TDC (esquineras, 4 tornillos M8, clips cada 300 mm, sellante), marco/aro angular (M8 cada 150 mm), juntas EPDM (también las no modeladas) y en tubería espárragos/tuercas/junta por par de bridas según su norma y clase; CSV.
- **Presupuesto** orientativo: chapa, tubería y otros por kg, aislamiento por m², soportes, juegos de unión, soldaduras y horas de taller y montaje por kg (precios editables, se recuerdan); CSV.
- **Estados** por pieza (diseñada, revisada, fabricada, enviada, montada) con **colores en el 3D**; clic derecho › *Estado ▸* (a la pieza o al ramal resaltado) o en la pestaña *Estados*, con recuento y %. También en Calcular › Colores › *Estado*.
- **Anidado**: kg de chapa comprada, neta y recorte.
- **Remate mínimo** al dividir tramos (300 mm por defecto, Archivo › Opciones › Tramos): si la última parte queda más corta, las dos últimas se reparten a partes iguales.

**Novedades 0.54** — unidades de montaje y máximos por proyecto
- **Unidades de montaje**: conjuntos de piezas que se fabrican y transportan juntos (codo con sus rectos, compuerta o silenciador con su tramo…). Clic derecho sobre una pieza › **Unidad de montaje ▸** *Nueva unidad: elegir piezas con el ratón…* (barra inferior: clic en cada pieza para añadirla o quitarla, con la longitud, el peso y ✓/✗ en directo; *Aceptar*) o *Nueva unidad con el ramal*; también *Editar piezas*, *Ver*, *Ajustar a los máximos*, *Quitar la pieza* y *Borrar la unidad*.
- Longitud de la unidad = lado mayor de su caja envolvente (con bridas y juntas); peso = tramos y juntas por cálculo + resto de piezas por volumen del modelo × densidad. Si pasa de los máximos se ajusta **sola** (actualización automática): se acorta el tramo recto del extremo más alineado con el lado mayor (por longitud) o el más largo (por peso); si al otro lado de su brida ya hay junta + tramo recto, **se le pasa la longitud que sobra**; si no, se corta con brida + junta y la parte cortada sale de la unidad (y se divide con las reglas normales). Los tramos de una unidad no se dividen por separado.
- **Máximos por proyecto**: Archivo › Proyectos (.fdp) › Opciones › *Tramos de conducto* (longitud y peso del proyecto) y **HVAC › Tendido › Máximos y unidades** (los de este ensamblaje, con la lista de unidades, su longitud, peso y estado). Orden: ensamblaje → proyecto → aplicación (Archivo › Opciones).

**Novedades 0.53.2**
- **División por la longitud que cumple**: el tramo se parte en piezas de la **longitud máxima que cumple a la vez 1500 mm y 80 kg** (cada pieza con sus bridas reales y la junta de su salida) y el **resto en la última**. Ejemplo: 2000×1000 e 1,2 de 4000 mm → 1331 (sin brida de entrada) + 1270 + 1270 + 117 mm, a 80 kg las completas. Archivo › Opciones de la aplicación › *Tramos rectos de conducto › Reparto*: *longitud máxima + resto* (por defecto) o *partes iguales*.
- **Actualización automática**: al cambiar el ensamblaje (insertar, *Longitud del tramo…*, cambiar sección, chapa o uniones, editar el componente) los tramos que pasen de los máximos se vuelven a dividir solos. Tras **deshacer** no se vuelve a dividir hasta el siguiente cambio. Se desactiva en la misma sección de Opciones.

**Novedades 0.53.1**
- **Tramos de longitud o peso máximos con bridas y juntas incluidas**: cada parte cuenta con sus **2 bridas y una junta**. Longitud = tramo con sus bridas + junta ≤ máximo (1500 mm); peso = chapa + 2 bridas (TDC o marco angular con su ala, con las medidas reales del modelo) + junta EPDM ≤ máximo (80 kg). Ejemplo: 2000×1000 e 1,2 de 4000 mm → 4 partes de 997 mm (con 3 partes saldrían ≈ 83 kg). Indicado en Archivo › Opciones de la aplicación › *Tramos rectos de conducto*.

**Novedades 0.53** — fabricación desde el ensamblaje
- **Desarrollo de codos** (clic derecho sobre el codo › *Desarrollo de chapa…*): codo rectangular con radio → **2 tapas** (corona Ri–Re) + **chapa de garganta** y **chapa de talón**; codo recto con álabes → tapas en L y chapas; **codo circular por gajos** → gajos extremos y centrales trazados desde la línea de talón; **virola** circular de costura longitudinal (π·(D+t) × L). Los codos prensados se indican como no desarrollables. Exportación DXF.
- **Anidado de chapa** (HVAC › Ingeniería › *Fabricación* › Anidado): todos los desarrollos del ensamblaje (codos, virolas y piezas de chapa como los conductos rectangulares) colocados en chapas de **1000×2000, 1250×2500 o 1500×3000** con separación ajustable y giro de 90°, separados por espesor y material; vista previa por chapa, % de aprovechamiento y **DXF** con capas HOJA, CORTE y TEXTO.
- **Spools de tubería** (Mecánica › Fabricación › *Spools*): la tubería se divide en cada unión embridada; numeración **S-01…**, **soldaduras W-001…** (BW/SW) entre piezas del mismo spool, lista de corte por spool, **isométrico** (Z arriba) con cotas de tubos, soldaduras y bridas, exportación **SVG** y **CSV**.
- **Planos automáticos** (Fabricación › Planos automáticos): **plano de montaje** (alzado, planta e isométrica del ensamblaje, **globos** y **lista de piezas**) y **planos de taller** por pieza distinta (alzado, perfil, planta, isométrica y hoja con el desarrollo si es de chapa).

**Novedades 0.52** — ingeniería sobre el ensamblaje (HVAC › Ingeniería)
- **Calcular**: caudales desde los terminales (clic derecho › *Caudal de diseño…*) sumados hasta el origen (UTA/fancoil o el componente fijo), **velocidad, pérdida por fricción (Darcy-Weisbach + Colebrook) y singular por pieza**, **circuito índice**, equilibrado de terminales y **ventilador** (+10 %), con avisos de velocidad y pérdida unitaria máximas (8 m/s y 1,5 Pa/m por defecto) y exportación CSV. Se recalcula al cambiar el ensamblaje. **Colores en el 3D**: por material, **por velocidad** o **por sistema**.
- **Soportes** automáticos cada X mm (2500 por defecto) en los tramos rectos horizontales: trapecio con carril 41×41 y 2 varillas (rectangular/oval) o abrazadera (circular). **Aislamiento** de los tramos rectos con el espesor elegido (mínimos RITE IT 1.2.4.2.1 indicados: 30/20 mm interior, 50/30 mm exterior para frío/calor). Ambos se rehacen al repetir la orden; también por ramal (clic derecho › *Ramal ▸ Soportes / Aislar ramal*).
- **Holguras al insertar** (botón *Holguras* y Archivo › Opciones): aviso si la pieza nueva queda a menos de 25 mm, o choca, con otra que no esté unida a ella.
- **Sistemas** (clic derecho › *Ramal ▸ Asignar sistema…*: impulsión, retorno, extracción…): las piezas nuevas heredan el sistema de la anterior; colores por sistema y **lista de materiales por sistema** (Lista de materiales › Vista › *Por sistema*).
- Materiales nuevos con su densidad: lana mineral 40 y 70 kg/m³, espuma elastomérica y junta EPDM.

**Novedades 0.51** — tendido de conductos
- **Cortar ducto** (clic derecho sobre un tramo recto › *Cortar aquí (bridas + junta)* en el punto pulsado, o *Cortar a…* con la distancia desde su entrada): dos tramos con **bridas TDC** (o marco angular) **solo en el corte** y una **junta** EPDM (4 mm) entre ellas; lo de detrás no se mueve. Nueva pieza *Junta de brida* en el centro de contenido HVAC.
- **Tramos de longitud o peso máximos** (por defecto **1500 mm / 80 kg**; Archivo › Opciones de la aplicación › *Tramos rectos de conducto*: longitudes, unión TDC o marco angular, espesor de junta): al insertar un recto más largo o pesado se **divide solo** en partes iguales con bridas y juntas; *Dividir en tramos* en el clic derecho de un tramo y **HVAC › Tendido › Dividir tramos** para todo el ensamblaje.
- **Insertar en línea** (clic derecho sobre un tramo › *Insertar en línea aquí…*): se elige compuerta, cortafuegos, silenciador, manguito, transición… en el centro de contenido (con la sección del tramo) y el tramo se parte solo a ambos lados, todo unido.
- **Tender hasta…** (clic derecho sobre una boca libre): tramos rectos y **codos de 90° ortogonales** hasta un punto X, Y, Z o hasta **otra boca** (*Elegir boca de destino…*, se une a ella); las longitudes descuentan lo que ocupa cada codo y los rectos largos se dividen según los máximos.
- **Longitud del tramo…** (clic derecho): cambia la longitud de un recto y lo de detrás se recoloca.
- **Ramal** (clic derecho › *Ramal ▸*: el componente y lo que arrastra detrás): *Seleccionar ramal* (resaltado), **Cambiar sección del ramal…** (todas las piezas con esa sección, codos con W/H cambiados incluidos, y **reducción de 300 mm** automática en la unión con la pieza anterior), *Copiar ramal…* desplazado y *Borrar ramal*.

**Novedades 0.50**
- **Doble clic sobre un componente = editarlo**: los conductos y accesorios HVAC y la tubería ASME/EN vuelven a abrir **su generador con sus valores** (sección, longitud, ángulo, chapa, uniones, norma, tamaño, schedule…); *Actualizar pieza* la regenera en su sitio, manteniendo sus uniones por ePoints (lo que cuelga detrás se recoloca) y cambia el nombre del componente según la nueva designación. Las demás piezas abren sus propiedades y cotas editables. También en el clic derecho › *Editar componente…*.
- **Ctrl + doble clic = editar en contexto**: la pieza se abre para modificarla en el 3D con el resto del ensamblaje **visible y difuminado**; *Volver al ensamblaje* termina.
- **Desarrollo de chapa desde el ensamblaje**: clic derecho sobre un componente de chapa (conductos rectangulares, transiciones, reducciones, desvíos, piezas de chapa) › *Desarrollo de chapa…*: patrón plano con líneas de pliegue, dimensiones y **DXF para corte** (capas CORTE, PLIEGUE, TEXTO, MARCADO), sin abrir la pieza.
- Las piezas HVAC guardan su especificación (las creadas antes de esta versión abren sus propiedades y cotas).

**Novedades 0.49.2**
- El modo de inserción pasa a llamarse **Inserción espacial** (la pieza nueva entra unida por ePoints a la boca libre; antes «Foran») e **Inserción paramétrica** (la pieza sigue al cursor y se restringe después). Botón en Ensamblar › Componente, HVAC › Tendido y Mecánica › Tendido, y en Archivo › Opciones de la aplicación.

**Novedades 0.49.1**
- **Girar como se quiera, siempre desde el ePoint**:
  - *Clic derecho › Girar ▸*: elige el **eje** (*ePoint* = eje de su unión, o **X, Y, Z** globales por el ePoint) y el ángulo (±15…±90° o personalizado).
  - *Clic derecho › Mover / girar con la tríada…*: la tríada lleva ahora **tres anillos** (X rojo, Y verde, Z azul). **Arrastra un anillo** para girar viendo la pieza en directo (pasos de 5°; **Mayús**: libre; Esc cancela) o **doble clic en el anillo** para escribir el ángulo exacto. Las flechas siguen moviendo (doble clic y mm).
  - Siempre gira lo que arrastra detrás. Sobre el eje de su unión la pieza sigue unida (giro guardado en la unión); sobre otro eje se suelta de la pieza anterior y queda fija en la nueva orientación.

**Novedades 0.49**
- **Componentes fijos de verdad**: un componente totalmente restringido (0 GDL) o fijo ya no se puede arrastrar (antes se movía y volvía a su sitio al soltar). Se mueve solo con el clic derecho.
- **Clic derecho › Girar ▸** (desde el ePoint): **±15°, ±30°, ±45°, ±60°, ±75°, ±90°** o *Ángulo personalizado…*. Gira el componente **y todo lo que arrastra detrás** sobre el eje de su ePoint: el de su unión con la pieza anterior o, en el componente raíz (fijo), su ePoint de conexión (ep1). El giro queda guardado en la unión y sigue a 0 GDL.
- **Clic derecho › Mover desde el ePoint (tríada)…**: aparece la tríada X (rojo), Y (verde), Z (azul) en el ePoint. **Doble clic en un eje** y se abre una caja flotante para escribir los **mm** (con **−** delante, en sentido negativo); Intro aplica. Se pueden encadenar varios movimientos; **Esc** o **clic derecho** terminan. El componente se mueve con todo lo que arrastra detrás; si está unido y el movimiento va a lo largo de la unión, es un desfase de la unión; en otra dirección se suelta de la pieza anterior y queda fijo en la nueva posición.
- En piezas unidas siguen: *Desplazar a lo largo de la unión…*, *Cambiar boca*, *Cambiar boca de destino…* y *Soltar (mover / girar libre)*.

**Novedades 0.48**
- **Asistente IA con varios proveedores** (panel IA o F1, desplegable junto al título): **Google Gemini**, **OpenAI (ChatGPT)**, **Anthropic (Claude)**, **Perplexity** y **cualquier otra con API compatible con OpenAI** (DeepSeek, Mistral, Groq, OpenRouter, xAI, Ollama o LM Studio en local…: se indica la URL base). Cada uno con su clave y modelo (lista de modelos del servicio o nombre escrito), guardados solo en este navegador. Gemini, ChatGPT, Claude y los compatibles usan todas las herramientas (piezas, ensamblajes HVAC y tubería); Perplexity responde con búsqueda web y fuentes, sin modificar el documento. Imágenes y PDF adjuntos en Gemini, ChatGPT y Claude.
- **Dictado por voz** 🎤 en el panel (castellano; Chrome, Edge y Safari): pulsa, habla y se envía al terminar (o queda en la caja para revisarlo: ⚙ › *Enviar al terminar de hablar*).

**Novedades 0.47**
- **Asistente IA en ensamblajes** (IA o F1): ahora tiende conductos y tuberías con los **generadores normalizados** en lugar de modelar a mano. Herramientas nuevas:
  - *insert_hvac*: conducto, codo, transición, derivación, compuerta, terminal, equipo… unido por ePoints a la boca libre (la seleccionada, la última o la que se indique), tomando la sección de la boca; en codos y tes se da la **dirección mundial de salida** (+X…−Z) y los rectangulares hacia el lado H se generan con W y H cambiados.
  - *insert_pipe*: tubo, brida, codo, te, reducción… ASME/EN tomando norma, tamaño, schedule y material del extremo de destino.
  - *insert_open_part*, *spin_component*, *offset_component*, *reconnect_component*, *delete_components*.
  - *list_free_ports* y *check_assembly*: bocas libres con su sección, punto y dirección; uniones cuyas secciones no casan (también W contra H), bocas separadas, componentes con GDL y restricciones con error.
  - El primer componente de un ensamblaje vacío se coloca con su ePoint, punto, orientación y giro. Ejemplo: «tiende un conducto 600×400 de 2 m en X, codo hacia arriba, 1,5 m, codo hacia +Y y 1 m».
  - El contexto que recibe la IA incluye las bocas libres del ensamblaje; cada cambio se confirma y se deshace con Ctrl+Z.

**Novedades 0.46.1**
- **Primer componente de un ensamblaje** (desde cualquier sitio: Colocar, HVAC › Conducto…, Mecánica › Tubo…, Crear): se abre *Colocar primer componente* con 1) el **ePoint de la pieza** que se conecta (primero sus bocas ep1, ep2…, después el de inserción y el origen), 2) el **punto de destino** (X, Y, Z; botones *Origen* y puntos de trabajo del ensamblaje), 3) la **orientación**: hacia dónde mira ese ePoint (como en la pieza, ±X, ±Y, ±Z) y **giro sobre su eje** (0/90/180/270° o un ángulo), y si queda fijo. En modo Foran no siguen copias al cursor: las piezas siguientes se conectan por sus ePoints a las bocas libres de esta.

**Novedades 0.46**
- **Modo de inserción de piezas en un ensamblaje** (botón **Inserción espacial / paramétrica** en Ensamblar › Componente, HVAC › Tendido y Mecánica › Tendido; también en Archivo › Opciones de la aplicación; por defecto **Foran**).
  - **Foran**: cualquier pieza que se coloca desde la cinta (HVAC › Conducto, Codo…, Mecánica › Tubo, Brida…, Colocar) entra **ya unida por ePoints** a la boca libre de la pieza **seleccionada** o, si no hay selección, de la **última insertada** (por su boca de salida: en un conducto, el otro extremo), encajada (W con W), con el giro bloqueado y 0 GDL. La pieza nueva queda seleccionada, así que se sigue encadenando.
  - **Clic derecho sobre una pieza unida**: *Girar sobre la boca* ±90° o un ángulo (gira también las piezas que cuelgan de ella), *Desplazar…* a lo largo del eje de la unión (0 = encajada), *Cambiar boca · usar otra boca de la pieza*, *Cambiar boca de destino…* (clic en otra boca libre) y *Mover / girar libre* (quita la unión y abre el gizmo). En piezas sueltas: *Unir por ePoint a una boca…*.
  - **Paramétrica**: como hasta ahora, la pieza sigue al cursor (con imán sobre los ePoints) y se restringe después.

**Novedades 0.45**
- **Recuperación ante cierres bruscos**: (1) la sesión (todos los documentos abiertos, con sus cambios) se guarda en el navegador menos de 1 s después de cada cambio y también al ocultar o cerrar la pestaña; al volver a entrar se reabre tal cual. Se pide al navegador almacenamiento persistente para que no la borre. (2) Con **carpeta de trabajo**, cada documento con cambios sin guardar se copia además, a los 4 s, en **`_Recuperacion/`** dentro de la carpeta (con la misma ruta que el original); la copia se borra sola al guardar. Si la sesión del navegador se hubiera perdido, el cuadro de inicio muestra **«Recuperar documentos de una sesión interrumpida»**: al abrir una copia queda con los cambios pendientes y Ctrl+S la guarda en su sitio original.

**Novedades 0.44**
- **Arranque**: si en la sesión anterior quedaron documentos abiertos, INV3D los vuelve a abrir (como hasta ahora). Si se cerraron todos, al entrar se pregunta **qué hacer**: *Abrir…* un archivo existente, la *Carpeta de trabajo*, los **recientes**, o crear uno nuevo (pieza normal o de chapa, ensamblaje Normal/HVAC/Mecánica/Soldadura, plano ISO A4–A0 o plantillas del proyecto). Lo mismo al cerrar el último documento. La pieza vacía que queda detrás se descarta sola al elegir; si se cierra el cuadro, se puede trabajar en ella.

**Novedades 0.43.1**
- Corregido: al colocar un codo (o cualquier pieza con dos bocas del mismo nombre) con el **imán** sobre la boca de un conducto, además de la unión buena se creaba otra entre la otra boca del codo y la otra boca del conducto; las dos quedaban «no satisfechas» y el codo no quedaba fijado. Ahora la conexión automática por nombre solo une ePoints que **quedan en el mismo sitio** y nunca crea dos uniones entre los mismos dos componentes. *Ensamblar › Conectar ePoints* tampoco duplica uniones entre dos componentes ya unidos.

**Novedades 0.43**
- **Añadir** (antes *Tender*) en **HVAC › Tendido › Añadir** y nuevo en **Mecánica › Tendido › Añadir** (ensamblaje): clic en un extremo libre (ePoint) de un tubo, accesorio o brida y se abre el centro de contenido de Mecánica. La pieza nueva toma la **norma, el tamaño del extremo elegido** (también el pequeño de reducciones y tes reducidas), **schedule/espesor y material**, y en bridas la norma, clase y tipo; se encaja por el extremo del mismo nombre (tubo con tubo, cara de brida con cara de brida), queda restringida por ePoints **con el giro bloqueado** y, con *Recursivo*, se sigue desde su extremo libre. Giro de codos y tes con los botones de dirección y *giro extra*. Clic derecho sobre un ePoint › *Añadir desde aquí…*.
- Grados de libertad: cálculo más robusto en conjuntos grandes (ya no se marcan como libres piezas totalmente restringidas en tendidos de varios metros).

**Novedades 0.42.1**
- **Crear componente / Tender**: la rejilla, el difusor, el plenum, la brida/marco, la UTA y el fancoil se unían por su **ePoint de inserción (origen)** porque no tenían bocas, y no encajaban. Ahora tienen sus **bocas (ePoints)** y encajan en la boca elegida: rejilla (cuello dentro del conducto, marco contra la boca), difusor (extremo del cuello), plenum (boca inferior W×H y boca circular superior o lateral), brida/marco (enrasado con la boca del conducto), UTA y fancoil (retorno e impulsión). Si una pieza no tiene bocas propias se avisa. Las piezas de estos tipos ya insertadas hay que volver a crearlas desde el centro de contenido.

**Novedades 0.42**
- **Cuadros de diálogo flotantes y no bloqueantes**: se mueven arrastrando su barra de título (doble clic en el título los devuelve a su sitio) y recuerdan su posición durante la sesión. Con un cuadro abierto se puede **girar, desplazar y hacer zoom** en el área gráfica, y siguen funcionando las órdenes de vista (T / Inicio = Zoom todo, F6 = vista inicial…). Solo las confirmaciones (Sí/Cancelar) siguen bloqueando.

**Novedades 0.41.1**
- **Tender / Crear componente**: ya no se muestran ni resaltan los planos y ejes de origen del ensamblaje, los planos de trabajo ni el origen de las piezas; solo las **bocas (ePoints)** de los componentes, para hacer clic en una y que salga directamente el centro de contenido HVAC/Mecánica. El ePoint de inserción (origen) se oculta si la pieza tiene bocas.

**Novedades 0.41**
- **Crear componente recursivo** (Ensamblar › Crear y **HVAC › Tendido › Tender**): clic en una boca libre (ePoint) **o sobre la pieza cerca de la boca**; se abre el centro de contenido (HVAC o Mecánica) con la **sección de la boca ya puesta** y el **giro** (Arriba/Abajo/Izquierda/Derecha) para codos y derivaciones. Al pulsar *Colocar* la pieza queda encajada (W con W) y restringida por ePoints; con **Recursivo** activado (casilla del cuadro) se vuelve a abrir desde la boca libre de la pieza nueva para elegir la siguiente; desactivado, se inserta pieza a pieza. *Terminar* acaba. Sustituye al panel de tendido de la 0.40. Clic derecho sobre una boca › *Tender conductos desde aquí*.
- Al elegir geometría en el ensamblaje (Crear, Restringir, Medir…) **arrastrar con el botón izquierdo gira la vista**; el clic sigue eligiendo.
- **Tipos de ensamblaje** (Archivo › Nuevo): *Normal* (general), *HVAC* (Mecánica desactivada) y *Mecánica* (HVAC desactivada). La pestaña desactivada se ve tachada y en gris; se activa o desactiva en **Herramientas › Entornos** o en **Archivo › Entorno HVAC / Entorno Mecánica**, para mezclar ambas.
- Uniones de bocas: el bloqueo de giro admite múltiplos de 90° (codos y tes con W y H cambiados ya no se giran solos).

**Novedades 0.40**
- **Tender conductos** (ensamblaje: HVAC › Tendido › Tender, o clic derecho sobre una boca › *Tender conductos desde aquí*): clic en una boca libre (ePoint) de un conducto o accesorio y, en el panel, **Recto, Codo, Transición/Reducción, Te/derivación, Manguito, Compuerta, Cortafuegos, Silenciador, Flexible y Tapa**. Cada pieza toma la sección de la boca, se coloca encajada (lado W con W) y queda **unida por ePoints con el giro bloqueado** (0 GDL); su boca de salida pasa a ser la activa. Solo se elige el **giro** (Arriba/Abajo/Izquierda/Derecha; en tramos verticales ±X/±Y, y giro extra en circulares), la longitud, el ángulo del codo y las medidas nuevas. En rectangular, los codos y tes hacia el lado H se generan con W y H intercambiados para que las bocas sigan encajando. **Espirotubo**: accesorios EN 12237 con extremos macho; entre tubo y tubo se pone solo un manguito macho y entre accesorio y accesorio un manguito hembra. Te: seguir por el recto o por la derivación (la otra boca queda libre). *Deshacer última* y Esc para terminar. Todos los tipos: rectangular, circular, espirotubo y oval plano (en oval los codos giran hacia el lado ancho).
- Las bocas de conductos y accesorios HVAC llevan su sección (y las derivaciones y accesorios de espirotubo, ePoints nuevos).
- **R con una pieza seleccionada**: la primera geometría de *Restringir* es de esa pieza, y las caras tienen prioridad sobre los planos de origen del ensamblaje (antes se iba a los planos de origen).

**Novedades 0.39.1**
- Ensamblaje: **R** abre **Restringir** (también sigue J). *Rotar* pasa a **Mayús+R**. Teclas cambiables en Herramientas › Atajos de teclado.

**Novedades 0.39**
- **Crear componente separado en HVAC y Mecánica** (Ensamblar › Crear ▾): *Crear*, *Crear HVAC* y *Crear Mecánica*. El cuadro tiene dos pestañas: **HVAC** (conductos y accesorios; regulación, terminales y equipos; espirotubo) y **Mecánica** (tubería ASME B16.5/B16.9/B16.11 y EN 1092-1/EN 10253; tornillería). Con *Crear* se abre la familia de la pieza elegida (un conducto o espirotubo → HVAC; un tubo, brida o tornillo → Mecánica); si no, la última usada.

**Novedades 0.38.4**
- **Clic derecho sobre un ePoint** (ensamblaje): una sola opción, *Restringir ePoint origen → ePoint destino…*. Ese ePoint queda como origen y el destino se elige **con clic en pantalla** sobre el ePoint de otro componente (o en la lista). En el menú de una cara, la lista de «Restringir por ePoint · …» se sustituye por esa misma opción.
- Restricción ePoint–ePoint más fiable: antes de resolver, el componente libre se coloca con su ePoint sobre el otro y en sentido opuesto; un ePoint de inserción con uno de coincidencia actúa como punto y normal (antes podía quedar «no satisfecha»).

**Novedades 0.38.3**
- Giro libre (G) y Rotar: los **ePoints** de la pieza acompañan al giro mientras se arrastra y quedan en su sitio al soltar (también en piezas restringidas, donde el giro es temporal).

**Novedades 0.38.2**
- **Giro libre (G)** rehecho: al pulsar G aparece un **círculo de giro** alrededor del componente seleccionado. **Arrastrar dentro** del círculo gira libremente; **arrastrar fuera** gira en el plano de la vista. Se puede arrastrar varias veces; el ratón sin pulsar ya no gira la pieza. **Esc** o **clic derecho** terminan; el botón central sigue orbitando la vista. Corregido el eje vertical del giro (antes giraba sobre el eje de la vista y parecía desplazarse).

**Novedades 0.38.1**
- **Giro libre con G** (ensamblaje): selecciona un componente y pulsa **G**; gira alrededor de su centro siguiendo al ratón sin pulsar botones. **Clic** acepta y **Esc** (o clic derecho) cancela. En piezas libres el giro se guarda; en piezas restringidas o fijas es temporal. Tecla cambiable en Herramientas › Atajos de teclado.

**Novedades 0.38**
- **Barras flotantes personalizadas**: clic derecho sobre cualquier botón de la cinta › *Añadir a…* una barra (o *Barra nueva…*). Las barras se arrastran por el asa ⋮⋮, se recuerdan y ejecutan el botón aunque esté en otra pestaña. **Vista › Ventanas › Barras flotantes** (o ⚙ en la barra): crear, renombrar, eliminar, mostrar/ocultar, vertical, iconos grandes con texto, ordenar botones y añadir desde *Cinta* (*Leer toda la cinta* lista todos los botones) o *Comandos* (los de los atajos de teclado).
- **Proyectos .fdp** (Archivo › Proyectos (.fdp)…): lista de proyectos (doble clic activa) y editor con *Proyecto* (nombre, tipo usuario único/Vault, ubicación, fichero incluido), *Espacio de trabajo*, *Subcarpetas del espacio de trabajo* (con su uso), *Rutas de búsqueda de grupo de trabajo*, *Bibliotecas* (solo lectura), *Subcarpetas de uso frecuente*, *Opciones de carpeta* (datos de diseño, plantillas, centro de contenido) y *Opciones* (versiones antiguas a conservar, nombres únicos, guardar el centro de contenido, acceso directo, propietario, ID de versión). Funciona: búsqueda de piezas al abrir ensamblajes en el orden espacio de trabajo → grupos → bibliotecas → centro de contenido; las bibliotecas no se sobrescriben; al guardar se copia la versión anterior a `OldVersions/nombre.0001.ext`; aviso de nombre repetido; plantillas del proyecto en Archivo › Nuevo; las piezas del centro de contenido se guardan en su carpeta al colocarlas; accesos ★ y 🔒 en Abrir desde carpeta.

**Novedades 0.37**
- **ePoints asociativos**: los creados en el *Centro de cara* o en el extremo de una cara cilíndrica siguen a la geometría (p. ej. al cambiar la longitud del conducto, el ePoint de la boca se va con ella). Los ePoints ya existentes que estén en el centro de una cara se anclan solos. Las **uniones entre ePoints** toman siempre la posición actual de sus ePoints, así que el ensamblaje se recoloca.
- **Actualizar todo (Mayús+F2)**: vuelve a calcular la pieza o el ensamblaje con todas sus piezas, ePoints y restricciones. También en Ensamblar › Gestión › Actualizar y Administrar › Reconstruir todo.
- **Proyectos .fdp** (Archivo › Crear proyecto .fdp / Proyectos (.fdp)…): nombre, **directorio de trabajo** (Elegir carpeta… o ruta escrita) y **subdirectorios** editables (añadir, quitar, anidados como `Piezas/Chapa`) con su uso: piezas, ensamblajes, planos, centro de contenido o exportados. Crea las carpetas y el `.fdp` en el directorio de trabajo; al guardar un documento nuevo se propone su subdirectorio. El proyecto activo se recuerda. Los `.ipj` se siguen pudiendo abrir (solo lectura).

**Novedades 0.36**
- **Crear componente** (Ensamblar › Crear): 1) clic en un **ePoint** o en una **cara** (plana o cilíndrica) de una pieza del ensamblaje (Esc: sin referencia); 2) se abre el **centro de contenido** con HVAC (conductos, codos, transiciones, derivaciones, compuertas, terminales, espirotubo…), Mecánica · Tubería ASME/EN y tornillería, o *Modelar pieza nueva en contexto*; 3) al pulsar **Colocar** la pieza queda **restringida** a esa geometría: ePoint–ePoint (insertar si los dos son de inserción) o su ePoint contra la cara (coincidir; insertar en caras cilíndricas). Se puede afinar después con Restringir (J).

**Novedades 0.35**
- **Crear pieza en el ensamblaje** (Ensamblar › Crear): la pieza se modela dentro del ensamblaje viendo el resto de componentes. Al pulsar *Volver al ensamblaje* pide **nombre y guardarla** (*Guardar…* o *Más tarde*) y queda **libre** (sin fijar) para restringirla donde interese. Si no tiene sólido se descarta.
- **Restricción ePoint – ePoint** (Ensamblar › Restringir, grupo *ePoints*): un ePoint de cada pieza, elegido en las listas (agrupadas por componente) o con clic en los ePoints del visor. Dos de inserción se insertan (ejes alineados y bocas coincidentes); en otro caso coinciden punto y dirección. Vista previa, desfase y se mueve el componente libre.

**Novedades 0.34.3**
- **Conducto rectangular**: la cuarta esquina cierra **arista contra arista**. Las dos paredes terminan en la esquina interior y ninguna solapa a la otra; la esquina exterior queda abierta, como en la chapa real antes de sellar. Los conductos ya creados se actualizan al abrirlos o al restaurar la sesión.

**Novedades 0.34.2**
- Corregido: los conductos rectangulares que se recuperaban de la sesión anterior (documentos abiertos al cerrar la aplicación) no se actualizaban y seguían con el hueco en la cuarta esquina. Ahora se actualizan también al restaurar la sesión: cierre a tope, arista contra arista.
- Árbol de chapa: muestra el espesor evaluado (t = 0,8 mm) aunque esté ligado al parámetro t.

**Novedades 0.34.1**
- **Medir** pasa a ser una pestaña propia junto a Mecánica y HVAC (pieza y ensamblaje).
- **Conducto rectangular** paramétrico: la sección, la longitud y el espesor siguen a los parámetros **W, H, L y t** (Herramientas › Parámetros). Los ePoints de las dos bocas se recolocan solos (posición, radio y nombre «Conducto W×H») al cambiar las medidas. Los conductos de versiones anteriores se actualizan al abrirlos: cierre a tope (aristas interiores en contacto) y ePoints ligados.

**Novedades 0.34** — pestaña Medir (pieza y ensamblaje) y conductos rectangulares con cierre a tope
- **Medir › Medir**: panel flotante. Clic en vértices, aristas o caras (filtro Auto / Vértice / Arista / Cara / Bucle).
  - 1 entidad: coordenadas del vértice; longitud, ΔX/ΔY/ΔZ, radio, diámetro, centro y ángulo de arco de aristas; área, perímetro, bucles, normal, radio (cilindro/esfera) y centroide de caras.
  - 2 entidades: distancia mínima, máxima o centro a centro con ΔX/ΔY/ΔZ, ángulo (recta-recta, plano-plano, recta-plano), distancia entre planos paralelos y entre ejes. 3 vértices: ángulo en el vértice central.
  - Precisión de 0 a 6 decimales, copiar, historial, propiedades físicas y de región. Cota amarilla y selecciones resaltadas en el visor.
- **Conducto rectangular (HVAC)**: la cuarta esquina cierra a tope; la pared apoya en la cara interior del fondo y las aristas interiores se tocan (antes quedaba una holgura).

**Novedades 0.33** — pestañas Anotar, Administrar y Entornos; Inspeccionar y Herramientas ampliadas (pieza)
- **Anotar** (anotaciones 3D): tolerancia de operación, SRD (referencias A/B/C), asesor de tolerancias, cota 3D, promover cotas, nota de taladro/rosca automática, textura superficial, símbolo de soldadura, identificador y objetivo de referencia, marco de control ISO 1101, texto con directriz, nota general y de perfil, escala de anotación, media sección, ocultar anotaciones, análisis de tolerancias (peor caso y RSS), PDF con vista y anotaciones, STEP y vistas compartidas.
- **Inspeccionar**: propiedades de región (área, perímetro, centroide), análisis de cebra, inclinación (desmoldeo) y curvatura, sección, análisis de tolerancias y **AutoLímites** (masa, volumen, área, medidas y distancias vigiladas).
- **Herramientas**: material, aspecto (presets, color, metálico, rugosidad, opacidad; borrar/ajustar), acabado, opciones, configuración del documento, personalizar, vínculos, complementos (ocultar pestañas), novedades, macros JavaScript, copiar/cortar/pegar operaciones entre piezas, buscar.
- **Administrar**: actualizar, reconstruir, masa, parámetros, limpiar, estilos, derivar, insertar objeto (adjuntos), eOperaciones, **nube de puntos** (XYZ/CSV/PLY, recorte, punto de trabajo en la nube), crear pieza/componentes, ePoint, exportar boceto a DXF, **forma estructural** (perfiles propios), **reglas** (JavaScript al cambiar parámetros, al guardar, manual o eTrigger) y publicación en una biblioteca de usuario del centro de contenido.
- **Entornos**: análisis de tensiones, **estudio de render** (entorno, sombras, captura ×2/×4), análisis de tolerancias, **diseño de molde** (macho y hembra con contracción), generador de formas, contenido BIM (clase y propiedades IFC), convertir a chapa, **impresión 3D** (comprobación de bandeja y 3MF) y complementos.

**Novedades 0.32** — Modelo 3D completo (cinta reorganizada)
- *Crear*: **Calcomanía** (imagen sobre cara plana), Importar, **Desenrollar** (caras planas, cilíndricas y cónicas a superficie plana).
- *Modificar*: Agujero, **Ranura** (por líneas o puntos, pasante o con profundidad), Empalme, Chaflán, Vaciado, Inclinación, Rosca, Combinar, Engrosar/Desfase, Dividir, **Directa** (empujar/tirar de caras planas), **Eliminar cara** (rellena taladros y cierra huecos, o deja superficie), **Marcar**, **Acabado** (color y tipo por cara), Mover cuerpo y booleanas.
- *Explorar*: **Generador de formas** (optimización topológica SIMP con caras fijas y cargas; forma en naranja, exportable a STL).
- *Operaciones de trabajo*: Plano, ePoint, Eje, Punto, **SCU**. *Patrón*: Rectangular, Circular, **Por boceto**, Simetría, Por trayectoria.
- *Forma libre*: **Caja** y **Cara** deformables por puntos de control (B-spline, clic en los puntos del visor) y **Convertir** (forma libre con la envolvente del sólido).
- *Superficie*: Extruir, Revolución, Solevación, Coser, Parche, **Esculpir** (añadir/quitar con superficies), **Superficie reglada** (normal, tangente, vector), **Recortar**, **Alargar**, **Sustituir cara**, **Reparar cuerpos**, **Ajustar a malla** (importa STL/OBJ y ajusta plano, cilindro o esfera a la zona pinchada), Engrosar sup.
- **Simplificar** (pieza nueva: caja o cilindro envolvente, o sin taladros pequeños), **Análisis de tensiones** y **Convertir a chapa** (la primera extrusión de placa pasa a cara de chapa).

**Novedades 0.31**
- **Fin de pieza arrastrable** (todas las piezas: pieza, chapa, tubería, HVAC, estructura…): en el árbol, arrastra *Fin de pieza* hacia arriba o hacia abajo; las operaciones que quedan debajo se ven atenuadas y no se calculan (tampoco en ensamblajes, planos ni desarrollo). Las operaciones nuevas se crean encima de *Fin de pieza*. Doble clic en *Fin de pieza*: al final. Clic derecho: al final, al principio, subir o bajar una operación; en una operación: *Mover Fin de pieza aquí*. Se guarda con la pieza y se deshace con Ctrl+Z.

**Novedades 0.30.1**
- Corregido: con el patrón plano en pantalla, *Iniciar boceto 2D* (o cualquier herramienta) no dejaba elegir cara. Ahora el visor vuelve solo al modelo plegado.

**Novedades 0.30**
- **Patrón plano**: *Chapa › Patrón plano › Desarrollo* crea el patrón plano y el visor muestra la chapa desarrollada en 3D (líneas de pliegue en rojo, marcas en azul). En el árbol aparecen **Modelo plegado** y **Patrón plano** (clic para cambiar; clic derecho: cotas y DXF, cara A, eliminar). Se vuelve con *Ir a pieza plegada* (cinta, barra del visor o árbol). Se actualiza solo al cambiar la pieza. *Cotas y DXF* abre el desarrollo 2D con rótulos y exportación.

**Novedades 0.29.2**
- Chapa: el botón **Desarrollo** vuelve a llamarse así y el grupo *Patrón plano* (Desarrollo, Definir cara A, Crear pieza, Crear componentes) pasa justo detrás de *Crear*, siempre visible. Cinta compactada.

**Novedades 0.29.1**
- Chapa: los **redondeos y chaflanes de esquina** (aristas en el espesor, en la cara base o en el tramo plano de cualquier pestaña) aparecen en el desarrollo, en el DXF y en la vista de desarrollo del plano.

**Novedades 0.29**
- **Chapa**: cinta reorganizada (Boceto · Crear · Modificar · Operaciones de trabajo · Patrón · Configuración · Patrón plano) y herramientas nuevas:
  - **Rodillo de contorno**: perfil abierto de líneas girado alrededor de un eje (virolas, conos, canales curvados); desarrollo con el radio neutro.
  - **Pliegue**: une dos caras de chapa eligiendo una arista de cada una (pliegue de radio R, doble pliegue si son paralelas y desplazadas, o tramo recto).
  - **Plegado**: pliega por una línea de boceto (eje del pliegue centrado, ángulo, sentido y lado). Las pestañas, cortes y taladros sobre el lado plegado van al desarrollo.
  - **Costura de esquina**: cierra la esquina entre dos pestañas contiguas (solape o solape inverso, con holgura).
  - **Rasgadura**: abre la chapa a lo largo de líneas de boceto.
  - **Desplegar / Volver a plegar**: corta sobre el desarrollo y lleva los cortes a la base y a las pestañas al replegar.
  - **Ranura**, **Marcar** (texto o geometría al desarrollo y al DXF en la capa MARCADO), **SCU** (origen, planos y ejes de usuario), **Patrón controlado por boceto**.
  - **Patrón plano**: **Definir cara A** (el desarrollo se ve desde esa cara), **Crear pieza** (derivada) y **Crear componentes** (una pieza por cuerpo y un ensamblaje).
- Corte, Punzonado, Plegado, Rasgadura y Marcar: con el cuadro abierto y sin boceto, clic en una cara para bocetar en ella y volver a la operación.

**Novedades 0.28.2**
- **Chapa › Estilo de chapa**: K por defecto **0,273** en chapas y conductos nuevos. Al cambiar el espesor, el radio pasa al **mínimo DIN 6935** (S235) para ese espesor; se muestra el R y K recomendados (K DIN 6935 = (0,65 + 0,5·log R/t)/2) con botón *Usar recomendados*, botón *K = 0,273*, aviso si R es menor que el mínimo y **tabla de valores recomendados** por espesor (0,5–15 mm). La biblioteca de estilos usa esos valores.

**Novedades 0.28.1**
- Chapa: **Corte** y **Punzonado** ya no reutilizan el boceto de la cara base. Con el cuadro abierto y sin boceto libre, haz clic en una cara plana: se abre un boceto en ella y al pulsar «Terminar boceto» vuelve la operación con ese boceto. También: clic en la cara + **S**.

**Novedades 0.28**
- **Chapa**: clic en una cara (base o pestaña) + **S** (o *Chapa › Iniciar boceto 2D*) para bocetar en ella, y con ese boceto **Corte**, **Punzonado** o **Agujero**.
- **Desarrollo de chapa con cortes, agujeros y punzonados**: se trasladan al desarrollo (y al DXF y a la vista de desarrollo del plano) si están sobre la cara base o sobre el tramo plano de cualquier pestaña. Los que caen en una zona de pliegue se avisan en el diálogo.

**Novedades 0.27.9**
- Tecla **T** = **Zoom › Todo** (como AutoCAD) en pieza, ensamblaje y plano (en el plano encuadra la hoja completa). Sigue también con **Inicio**. El texto de boceto pasa a **Mayús+T**. Se puede cambiar en Herramientas › Atajos de teclado.

**Novedades 0.27.8**
- **Desahogo de esquina en chapa**: cuando dos pestañas nacen en aristas contiguas, cada una se recorta en esa esquina R + t + holgura y los pliegues ya no se pisan; el desarrollo sale con la esquina desahogada. Holgura por defecto 0,5 mm, regulable o desactivable en **Chapa › Estilo de chapa › Desahogo de esquina**.

**Novedades 0.27.7**
- Desarrollo de chapa: los rótulos de pliegue (ARRIBA/ABAJO, ángulo, R) van **paralelos a su línea de pliegue**, centrados y legibles, en el diálogo, en el DXF exportado y en la vista de desarrollo del plano (P1, P2…).

**Novedades 0.27.6**
- **Chapa › Desarrollo**: ya desarrolla **pestañas sobre pestañas** (en el extremo o en el lateral de otra pestaña, a cualquier nivel), no solo sobre aristas de la cara base. Cada pestaña se despliega desde la posición plana de su pestaña madre con su desarrollo de pliegue (ángulo · (R + K·t)).

**Novedades 0.27.5**
- Materiales de tubería, accesorios y bridas con designación ASME Sección II: **SA-105N** (antes ASTM A105) y **SA-…** en lugar de ASTM A… (SA-106 Gr. B, SA-234 WPB, SA-182 F316L, SA-350 LF2…); tornillería SA-193 B7 / SA-194 2H. Los ficheros antiguos se actualizan solos al abrirlos. La arandela ASTM F436 no cambia (no tiene equivalente SA).

**Novedades 0.27.4**
- Ensamblaje: **Mayús + doble clic** sobre una pieza → la vista gira en torno a ella (se centra y se marca su centro). Mayús + doble clic en vacío vuelve a girar en torno a todo el ensamblaje.

**Novedades 0.27.3**
- En un boceto se puede seguir girando la pieza: **Mayús + botón central (o derecho) arrastrando**, o el ViewCube. **Re Pág** (Mirar al boceto) vuelve a ponerlo de frente.

**Novedades 0.27.2**
- **Boceto en una cara**: clic en una cara plana de la pieza (queda resaltada) y **S** o **Modelo 3D › Iniciar boceto 2D** abre el boceto en ella. Con *Iniciar boceto 2D* activo, la cara de la pieza bajo el cursor tiene prioridad sobre los planos de origen que la atraviesan. También: clic derecho sobre la cara › *Nuevo boceto*.

**Novedades 0.27.1**
- **ePoints automáticos en las piezas generadas**: cada extremo de tubos, codos, tes, cruces, reducciones, casquetes, portabridas, manguitos y bridas (ASME/EN), y de conductos, codos, transiciones, manguitos, tapas, compuertas, silenciadores y flexibles de HVAC lleva un ePoint de inserción en su centro, con la dirección hacia fuera. Las bridas llevan además el de la cara de junta (WN en el extremo del cuello, SO retranqueado espesor + 3 mm, SW en el fondo del encaje con 1,6 mm). Extremos con el mismo nombre (p. ej. «Tubo 4"», «Conducto Ø315», «Cara brida 4 Clase 150») se conectan solos al colocarlos.

**Novedades 0.27**
- **Asistente IA (Gemini)**: botón **IA** de la barra superior o **F1**. Panel a la derecha que conoce el documento abierto (operaciones y errores, parámetros, propiedades físicas, componentes, GDL y restricciones, vistas del plano) y puede actuar: crear piezas y operaciones, modificarlas o borrarlas, cambiar parámetros y eProperties, abrir órdenes. Cada cambio se confirma antes (o automático, opcional) y se deshace con Ctrl+Z. Admite adjuntar una imagen o PDF.
- Configuración en ⚙ del panel: clave de API de Gemini (Google AI Studio) guardada solo en el navegador y elección de modelo.

**Novedades 0.26.2**
- Zoom con la rueda el doble de rápido por defecto y regulable en **Archivo › Opciones de la aplicación… › General › Velocidad del zoom (rueda)** (0,5× a 6×), en 3D y en planos.

**Novedades 0.26.1**
- **Fijación** reconoce la brida del taladro (ASME B16.5/B16.47 o EN 1092-1: clase/PN, tamaño, tipo y nº × métrica de pernos) y elige montaje: ASME → espárrago + 2 tuercas + 2 arandelas (B16.5, rosca UNC/8UN); EN → tornillo + arandela + tuerca (EN 1515-1). Si entre las bridas solo hay el hueco de las caras realzadas, suma la junta (espirometálica B16.20 3,2 mm / plana EN 1514-1 2 mm); si la junta está modelada, la mide.
- Cada pieza de la fijación queda **restringida al agujero** (Insertar: coaxial y apoyada), con 1 GDL de giro sobre su eje.

**Novedades 0.26**
- **Mecánica › Tornillería y juntas (ASME · EN)**:
  - EN/ISO: tornillo ISO 4014/4017, espárrago DIN 976-1 / EN 1515-1, tuerca ISO 4032, arandela ISO 7089 (M6–M64).
  - ASME: tornillo hexagonal pesado B18.2.1, espárrago B18.31.2 para bridas B16.5, tuerca hexagonal pesada B18.2.2 2H y arandela ASTM F436 (1/2"–4"; UNC hasta 1", 8UN por encima).
  - Juntas planas EN 1514-1 IBC / ASME B16.21 y espirometálicas EN 1514-2 / ASME B16.20 por DN-PN o NPS-clase.
- **Mecánica › Fijación** (ensamblaje): tornillo + arandela + tuerca, o tuerca + arandela + espárrago + arandela + tuerca. Clic en la pared de un taladro: mide el espesor a abarcar (los huecos de junta de hasta 10 mm se suman), propone la métrica según el taladro y coloca el conjunto en todos los taladros iguales de la pieza. Opción de sumar la junta si no está modelada. Longitud comercial con saliente mínimo de **2 hilos (ASME)** o **10 mm (métrica)**.

**Novedades 0.25.2**
- **Bridas de cuello para soldar (WN)** ASME B16.5 / B16.47 / EN 1092 tipo 11: geometría corregida con acuerdo entre plato y cubo, cubo cónico de X a A, **tramo recto** de Ø A y **chaflán de soldadura** ASME B16.25 (37,5°, talón 1,6 mm). La longitud total Y no cambia.

**Novedades 0.25.1**
- **Ensamblar › Posición › Rotar** (tecla R): arrastrando una pieza se gira sola alrededor de su centro, para ver y elegir la geometría a restringir (funciona con el diálogo de restricción abierto). Pieza libre: el giro se guarda. Pieza restringida o fija: giro temporal, se restablece con Esc o al desactivar Rotar.

**Novedades 0.25**
- **Plano**: doble clic sobre el cajetín abre su plantilla. **Separadores de zona** en todos los formatos (1, 2, 3… y A, B, C…, a partes iguales: A4 6×4, A3 8×6, A2 12×8, A1 16×12, A0 24×16). **Colocar vistas › Plantillas de hoja**: importar desde DXF/DWG el **plano completo**, los **bordes**, el **cajetín de revisiones** y el **copyright** (en la esquina elegida); el cajetín principal sigue en *Cajetín*.
- **Estilos de dibujo**: estilos personalizados con nombre (guardar, cargar, por defecto para planos nuevos); cotas con nº de decimales, **pulgadas entre corchetes en fracciones** (25,4 [1"]) y **tolerancias +a/-b apiladas a la derecha** de la cota.
- **Anotación automática** en las vistas: marcas de centro de taladros, **ejes de simetría**, ejes longitudinales de cilindros y ejes de taladros vistos de perfil; **nota de taladro roscado** según ISO 6410 (p. ej. `M8x1,25-6H ↧12 / Ø6,8 ↧15`). Se quitan por vista (clic derecho o propiedades).
- **Agujero**: corta siempre hacia el material (antes podía quedarse en un círculo pintado) con *Invertir dirección*; colocación **en cara** (clic en la cara y distancias del centro a dos aristas).
- **Booleanas** (Modelo 3D › Booleanas): unión, diferencia e intersección entre cuerpos de la pieza.
- **Empalme**: arista a arista, cara plana (todas sus aristas), todas las aristas de la pieza y **radio variable**.
- **Boceto**: **Línea eje** (trazo y punto; eje de revolución y crea un eje de trabajo al terminar el boceto), **Construcción** fina y discontinua (con selección la convierte, sin selección se aplica a lo siguiente que se dibuje), **Proyectar ejes** principales y **Proyectar desde operación** (geometría de otro boceto).
- **Proyectar** (Modelo 3D › Proyectar): *Sobre cara/plano* (boceto nuevo con la geometría proyectada) y *Sobre superficie* (curvas 3D sobre la cara, en un boceto 3D).
- **Doble clic** en una cara, arista o curva del 3D abre la operación que la creó.
- **Ensamblaje**: clic derecho sobre un componente › *Restringir por ePoint · …* y después el ePoint del otro componente.

**Novedades 0.24**
- **Guardado**: tras el primer guardado (o al abrir un fichero con Archivo › Abrir) se guarda en el mismo fichero sin preguntar; *Guardar como* sigue preguntando. **Autoguardado** cada 2 min de los documentos ya guardados (Archivo › Opciones de la aplicación… › Carpeta y sesión: intervalo en minutos).
- **Pieza → ensamblaje**: al guardar una pieza se actualizan y guardan los ensamblajes y planos abiertos que la usan; con la carpeta de trabajo, al abrir un ensamblaje sus piezas se toman de su fichero.
- **Ensamblaje**: arrastrar sobre una pieza libre gira la vista; para moverla, selecciónala primero (o Mover). **ePoints visibles** (barra de vista o clic derecho › Ocultar ePoints): clic en un ePoint y en otro de otro componente → se conectan. Al colocar, el ePoint de la pieza nueva **se imanta** al ePoint cercano de otra y al soltar queda conectada. Con *Restringir* abierto los ePoints, y los planos y ejes de origen de cada pieza, se eligen en el 3D o en el árbol.
- **Origen de la pieza en el ensamblaje**: al desplegar «+» un componente aparecen *Origen* (planos XY/XZ/YZ y ejes X/Y/Z) y sus ePoints; clic derecho en el componente › *Mostrar origen de la pieza*.
- **ePoints**: creación por *Centro de cara*, *Punto de cara*, *Círculo* (arista circular: centro y eje), *3 aristas* (boca rectangular hueca) y *Oval* (2 aristas rectas). Menú contextual completo: conectar, restringir, activar/desactivar, ocultar, invertir dirección, renombrar, usar como inserción, copiar coordenadas, editar, eliminar.
- **Atajos de teclado personalizables** (Herramientas › Atajos de teclado, o «?» de la barra rápida): añadir (＋), cambiar (✎), quitar (✕), restablecer, buscar y filtrar por entorno; avisa de conflictos.

**Centro de gravedad (CDG)**: en pieza y ensamblaje, **Vista › Aspecto › Ver/ocultar CDG** (o la barra de vista › Ocultar/mostrar › Centro de gravedad): símbolo con coordenadas y masa según el material de cada pieza. En el dibujo, **clic derecho sobre una vista › Ver/ocultar CDG** (por vista).

**Novedades 0.23**
- **ePoints activables**: clic derecho sobre un ePoint en el árbol de la pieza (o dentro de la pieza en el árbol del ensamblaje) → *Activar / Desactivar*; los desactivados (gris) no se conectan ni se ofrecen al colocar. También *Nuevo ePoint*, *Duplicar* y *Usar como ePoint de inserción*; en la ventana de ePoints, casilla de activo, ⧉ duplicar y **＋ Nuevo**.
- **eFamily** (antes familia por tabla) y **eOperaciones** (operaciones reutilizables): Herramientas › Tabla eFamily / eOperaciones.
- **Auxiliares** con nombres automáticos: planos **P1, P2…**, ejes **E1, E2…**, puntos **pt1, pt2…** en pieza (Modelo 3D › Operaciones de trabajo) y en ensamblaje (Ensamblar › Geometría de trabajo › Plano / Eje / Punto; el eje se puede tomar de una arista circular y sirve para *Coaxial con E1*).
- **Boceto en auxiliar** (Modelo 3D › Boceto › Boceto en auxiliar, o clic derecho sobre P/E/pt en el árbol): por un punto auxiliar paralelo a XY/XZ/YZ, o por punto y eje (normal al eje). El boceto sigue al auxiliar.
- **Parámetros c1, c2…**: cada cota de boceto y cada valor de operación crea su parámetro de modelo; Herramientas › Parámetros los muestra (operación · valor), se editan y se usan en fórmulas (`c3 = c1/2`).
- **Referencias a objetos** tipo AutoCAD (Herramientas › Referencias a objetos, **F3** o botón **REFENT** de la barra de estado): punto final, medio, centro, nodo, cuadrante, intersección, perpendicular, tangente, cercano y origen 0,0,0, con su símbolo y nombre junto al cursor; en boceto y al designar puntos en el 3D.
- **Cotas flotantes** al dibujar (línea: longitud y ángulo; rectángulo: ancho y alto; círculo: Ø; arco: R): se escribe el valor, Tab cambia de cuadro, Intro crea la entidad y deja la cota (cN). Sin escribir, las medidas se cambian después en Propiedades (la línea muestra longitud y ángulo).
- **Asistente de taladro**: escariado, avellanado, taladro, taladro roscado, roscado cónico (NPT / R), heredado (simple, escariado, avellanado, abocardado), ranura, ranura escariada, ranura avellanada y taladro avanzado (escalonado). Tamaño de tornillo, ajuste ISO 273 (ajustado / normal / holgado), escariados DIN 974 y avellanados ISO 10642/7046/2009, ángulo de punta, avellanado del lado cercano.
- **Roscas**: ISO métrica gruesa y fina, UNC, UNF, G (BSP), R (BSPT), NPT, trapecial y Whitworth; clase, desfase y rosca a izquierdas. **Rosca cosmética** con textura helicoidal sobre la cara, también en los taladros roscados.
- **Clic derecho sobre una cara** de la pieza: nuevo boceto, extrusión, revolución, taladro aquí, rosca (cilíndrica), empalme, chaflán, vaciado, inclinación, engrosar, patrón, simetría, plano/eje/punto de trabajo, ePoint en la cara, mirar a y medir.

**Primer componente de un ensamblaje vacío** (Ensamblar › Colocar): tras elegir la pieza se indica qué punto suyo se lleva al destino (por defecto su **ePoint de inserción**, otro ePoint o su origen) y las **coordenadas de destino** (por defecto 0, 0, 0), y si queda fijo.

**Cerrar fichero**: aspa ✕ en la esquina superior derecha del área gráfica (pieza, ensamblaje o dibujo); pregunta si hay cambios sin guardar. Clic central en la pestaña inferior también cierra.

**Modo de recorte** (Vista › Vista de corte › Modo de recorte, o el botón «Modo de recorte» de la barra de vista): barra flotante, arrastrable por el asa, para cortar pieza o ensamblaje y ver el interior. **1.er botón (plano)**: oculta un lado; el deslizador de la izquierda lo mueve por el modelo. **2.º botón (franja)**: solo se ve la rodaja entre dos planos (espesor = paso). Planos **XYc/XZc/YZc** con **tapa** rellena, **XY/XZ/YZ** solo recorte y **\*** plano libre por el punto y el vector. **M**: plano perpendicular al eje; **−X/+X/−Y/+Y/−Z/+Z** eligen qué lado se oculta. El deslizador de la derecha es la **parte visible**: al 100 % no se oculta nada y al deslizar a la izquierda se va ocultando (y al revés). **⌖** designa directamente en el modelo el punto por el que pasa el plano (automático: vértice si está cerca, si no arista, si no cara); también **Shift+F** cara, **Shift+G** arista y **Shift+V** vértice; **Esc** cancela. Al cambiar −X/+X… o R el plano se queda en el punto designado. Las flechas ⬅ (menos) y ➡ (más) lo mueven el valor del **paso**. **R** invierte el lado oculto y **×** quita el recorte.

**Estilos de iconos** (Vista › Estilo de iconos, o Archivo › Opciones › General con vista previa): **Estilo 1** (línea, el original), **Estilo 2** (plano, gris azulado con la operación en azul y acentos naranja), **Estilo 3** (sombreado gris con degradados, operación en amarillo, bocetos en azul y sombra) y **Estilo 4** (brillante: protusiones amarillas, vaciados rojos, superficies verdes, bocetos azules, contorno negro y reflejos). Unos 70 iconos principales dibujados en perspectiva isométrica; el resto se adapta en color. Iconos un 20 % mayores.

Visualización nítida: supermuestreo en monitores 1x, aristas con grosor real en píxeles, mallado con tolerancia angular de 3,4°, iconos a color y planos con grosor de línea constante en pantalla.


### Límites conocidos

- La geometría de `.ipt/.iam/.idw` está en un formato cerrado: hay que exportarla a STEP/DWG (regla de exportación incluida).
- Perfiles de boceto: lazos de líneas, arcos y splines unidos por sus extremos; las líneas que se cruzan hay que recortarlas.
- La sección por línea quebrada se proyecta (escalonada); los tramos inclinados no se giran al plano como en una sección alineada.
- La geometría proyectada y los planos tomados de otros componentes en la edición en contexto no se actualizan solos si esos componentes cambian.
- Los miembros eFamily se generan como piezas independientes; no se elige miembro al colocar en un ensamblaje.
- Tubería: valores de referencia de catálogos públicos; verificar contra la edición vigente de la norma antes de fabricar. Las medidas M de tes reducidas que no están en la tabla se aproximan; los accesorios EN 10253 usan las medidas de referencia ISO 3419/B16.9 por DN.
- HVAC: la grapa helicoidal del conducto espiral se modela en relieve solo si se pide (es geometría pesada); derivaciones, compuertas y terminales ovales no están disponibles. Espesores de chapa y coeficientes ζ orientativos (práctica habitual); los equipos y terminales son bloques de implantación, no modelos de fabricante.
- IGES no está disponible: la versión de OpenCascade para web no incluye ese módulo (usa STEP).
- La carpeta de trabajo necesita Chrome o Edge en escritorio abriendo la web directamente; el navegador pide un clic de «Reconectar» en cada sesión.
- Desarrollo de chapa: no se desarrollan el pliegue entre caras ni una segunda cara base; el rodillo con tramos cónicos se desarrolla aproximado (radio neutro medio). Al volver a plegar, los cortes que cruzan una zona de pliegue no se aplican en ella.
- Uniones: el origen es el centro de la cara elegida (o el eje del cilindro).
- Empalme: sin retroceso (setback) en esquinas; el empalme cara a cara necesita caras contiguas. La curva guía de la solevación escala las secciones (no las deforma).
- FEM: contacto solo unido (sin separación ni rozamiento); simulación dinámica sin rozamiento ni choques, inercias aproximadas por la caja de cada pieza.
- Subensamblajes flexibles: solo se mueven sus piezas directas; un subensamblaje dentro de uno flexible se mueve como bloque.

## Desarrollo

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # genera dist/
```

`scripts/split-wasm.mjs` parte el WASM de OpenCascade (23 MB) en trozos de 12 MB en `public/oc/` y copia el de LibreDWG a `public/dwg/`.

## Despliegue en GitHub Pages

1. **Settings › Pages › Build and deployment › Source: GitHub Actions**.
2. Cada `push` a `main` ejecuta `.github/workflows/pages.yml` y publica `dist/`.

## Estructura

```
src/core/        modelo de datos (pieza, ensamblaje, plano), catálogos EN/ISO, cálculo EC3, E/S, DXF
src/worker/      núcleo OpenCascade: pieza y chapa (part.ts), ensamblaje y estructura (asm.ts)
src/ui/          cinta, navegador, visores 3D (pieza, ensamblaje), plano, paneles y diálogos
```

## Licencia

GPL-3.0-or-later, por el visor DWG (LibreDWG). Sin él (`src/core/files.ts`, función `dwgInfo`), el resto es compatible con LGPL-2.1 (OpenCascade, replicad).
