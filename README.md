# Quesillo Console · 25 juegos

Emulación de una consola retro usando el motor de juegos [NacatamalOn](https://github.com/nacatamalcore/nacatamalon).

Quesillo Console ([quesilloconsole.com](https://quesilloconsole.com)): una consola de bolsillo en pixel art
hecha con el motor [NacatamalOn](https://nacatamalon.com/).
Al encenderla aparece un menú para elegir entre veinticinco juegos:

- **Linfocito T**: eres un linfocito T que recorre el cuerpo humano eliminando virus (todo lo de abajo).
- **Mitosis**: puzle de bloques que caen, hechos de células. Cada fila completa es tejido que se divide.
  Cruceta o joystick para mover, arriba suelta la pieza, abajo acelera, A gira, B gira al revés.
- **Tanquetas**: batalla de tanques vista desde arriba. Defiende el nacatamal de las oleadas enemigas
  en mapas procedurales de adobe (se rompe), piedra, ríos y milpas (te esconden). A o B disparan.
- **Robanavidad**: carreras vistas desde arriba, con historia. Santa se saltó el barrio otra vez y
  Toña lo persigue en su bici, la Chispa, para quitarle los regalos. Tres etapas (barrio, desierto,
  montaña nevada) con escenas entre ellas. A o arriba pedalea, B o abajo frena; atrapa los regalos
  que se le caen y esquiva el carbón explosivo. En las escenas, A avanza y START las salta.
- **Volcanazo**: volcano boarding en el Cerro Negro, cerca de León (Nicaragua). Luna llega a León,
  Don Chepe la guía y bajan el volcán en tabla en tres bajadas (ladera norte, la grieta caliente y
  una tormenta de ceniza). Peligros: rocas, fumarolas, grietas, piedras rodantes y viento. Cruceta
  gira, A salta (en el aire, gira o pulsa arriba para trucos), B frena y abajo te agacha. Junta
  obsidianas, gana medallas por tiempo y desbloquea tablas (formica con 25 obsidianas, lava al
  terminar la historia).
- **Carreta Nahualt**: basada en la leyenda nicaragüense. Medianoche, Chema vuelve de las fiestas y
  la carreta de la Muerte (bueyes flacos, ruedas que crujen) lo persigue por las calles, vista desde
  arriba. Tres pueblos: Sutiaba (León), Masaya y Granada, con escenas entre ellos. Cruceta o joystick
  para moverte, B corre (gasta aliento), A lanza una botella de Joyita: se la quitas a los borrachos
  dormidos y, si le das a la carreta, la frena unos segundos. Cuando la carreta está cerca te roba la
  vida. Gana encontrando la casa con la puerta abierta (en Granada, la iglesia). Si tardas, un perro
  ladra y aparece una flecha hacia la puerta.

- **Comando Pitahaya**: acción de correr y disparar con scroll lateral. Un meteorito cayó en el
  volcán Mombacho y de él salieron los Zánganos, una colmena de bichos de metal. Itzel, con su rifle
  y su pañuelo color pitahaya, entra sola en tres misiones (la selva del Mombacho, la fábrica de café
  y la Colmena), con escenas de radio con Doña Tere entre ellas. Cada misión termina con un jefe: el
  Escarabajo Rinoceronte, la Grúa Mantis y la Reina Zángana (solo es débil con el ojo abierto).
  Cruceta o joystick para correr y apuntar en 8 direcciones (abajo te tiras al suelo), A dispara
  (mantenlo pulsado), B salta y abajo + B baja de una plataforma. En el teclado: flechas, Espacio o J
  para disparar, Z, X, Shift o L para saltar. Disparale a las cápsulas que pasan volando para soltar
  armas: A (abanico), L (láser que atraviesa) y M (metralla). Cada golpe quita media vida (las dos barritas
  junto a las vidas); caer al vacío quita la vida entera. Paleta neón, partículas, destellos en el
  cañón, explosiones, temblor de pantalla, brillo (bloom) y efectos de sonido sintetizados en código
  (`src/arcade/synth.ts`). `?juego=comando&mision=2` empieza en la misión 2 y `&jefe` en su jefe.

- **Nacatamales al Vuelo**: galería de tiro de feria que se apunta inclinando el teléfono. Doña Lencha le
  echó demasiado achiote a la olla y sus nacatamales salieron volando con alas de hoja de plátano, junto
  con quesillos, vigorones, rosquillas (rápidas) y a veces un nacatamal dorado. Con la escopeta de corcho
  del chinamo tienes 3 corchos por tanda y 10 comidas por ronda; hay que bajar la meta (de 5 a 9) para
  pasar. Las rondas van de la mañana a la noche de la Gritería, con cohetes. En el teléfono, el menú del
  juego deja elegir entre inclinar el teléfono o apuntar con la cruceta, el joystick o tocando la
  pantalla; A dispara. En el iPhone el permiso de "Movimiento y orientación" se pide al tocar A, y el
  sensor solo funciona con una dirección https (no con `--host` por http en la red local). En la pausa
  (START): recalibrar el centro, cambiar el control, sensibilidad, invertir arriba y abajo y
  disparo automático (dispara solo cuando la mira se queda sobre una comida). En el
  escritorio se apunta con el ratón (clic dispara) o con las flechas y Espacio.
  `?juego=alvuelo&ronda=9` empieza en esa ronda y `&auto` apunta solo (para probar).

- **Sal y Ceniza** (3D, primera persona): Masaya, noche de Difuntos. El volcán Santiago, la Boca del
  Infierno, suelta un humo verde y los muertos del cementerio viejo se levantan hechos de ceniza y cera.
  Doña Chepa te da su escopeta de dos cañones cargada con sal de Poneloya: con la sal se derriten. Hay
  que aguantar cinco rondas, de medianoche a las 5:00 a.m., y al amanecer el sol termina con los que
  quedan. Los zombies salen de sus tumbas, caminan (algunos corren, los gordos aguantan más sal) y
  rodean las tumbas para llegar a vos; al morir se derriten desde la cabeza con un borde verde que
  quema, gotean y dejan un charco de cera que brilla y se evapora. Un tiro a la cabeza vale el triple.
  En el teléfono se juega en horizontal, con la consola tumbada como una PSP (en vertical pide
  girar el teléfono, o se puede jugar igual en vertical): joystick para caminar, el pulgar derecho arrastra en la mitad derecha (o la
  cruceta) para mirar, A dispara, B recarga, con una ayuda suave para apuntar. En el escritorio: WASD, ratón (clic para
  capturarlo), clic o Espacio dispara, R recarga, Shift corre. START pausa (calidad, ver rendimiento,
  sensibilidad).
  Es la prueba de fuerza de la consola: el 3D se dibuja en una vista cuya resolución cambia sola, del
  doble de los píxeles de la pantalla (supermuestreo) a la mitad (píxeles gordos), y con ella las
  sombras de la luna, el brillo (bloom), la luz por píxel con mapas de normales, el pasto (hasta 4.400
  briznas que se mecen con el viento), los faroles y velas que titilan (17 luces), las partículas y la
  distancia de la niebla. `src/arcade/calidad.ts` mide cada cuadro, baja un nivel en cuanto se pierden
  cuadros y sube con cuidado cuando sobra tiempo (un nivel que falló queda vetado un rato), y los
  shaders se preparan todos al empezar para que nada se compile en medio del juego. El cielo es un
  panorama 2D detrás del 3D (luna, estrellas, el volcán con su cruz y su humo verde) que se mueve con la
  cámara, a la misma escala con la que gira el mundo.
  `?juego=salceniza&ronda=3` empieza en esa ronda sin historia, `&calidad=0` a `&calidad=6` fija la
  calidad, `&perf` muestra los tiempos de cuadro, `&auto` juega solo (para medir), `&dios` no muere,
  `&vitrina` pone tres zombies a medio derretir delante y `&amanecer` salta al amanecer.
- **Chocoyos en Fila**: del género de la serpiente, con historia. Anoche el volcán Masaya tosió y el
  ventarrón regó a los chocoyitos por todo el valle. Chela, una chocoyo con su banda rosada, vuela
  sobre los campos y cada chocoyito que toca se le pega atrás, en fila; Doña Lapa, la lapa vieja, le
  habla en voseo. Con suficientes chocoyitos se abre el nido y hay que llevar a toda la fila a casa
  sin chocar con nada ni con la propia fila. Cinco etapas: la Laguna de Masaya (un estanque), los
  viveros de Catarina (macetas), el mercado de Masaya (el gavilán marca con una sombra dónde va a
  caer: si agarra a Chela pierde una pluma, si agarra la fila los chocoyitos se riegan otra vez), el
  humo del volcán (nubes de azufre que flotan) y el cráter Santiago (fumarolas que burbujean y luego
  soplan). Frutas que aparecen un rato: jocote, mango, marañón y pitahaya. También hay un vuelo libre
  sin fin que se acelera mientras la fila crece. Cruceta o joystick para girar (se pueden encadenar
  dos giros), A o B apretado para volar más rápido (la fruta vale el doble). Funciona en vertical y
  en horizontal. `?juego=chocoyos&etapa=3` empieza en esa etapa, `&libre` el vuelo libre, `&auto`
  vuela solo y `&dios` no choca.

- **Jocotes en Raya**: cuatro en raya en el mercado de Masaya, al caer la tarde, sobre un tablero de
  caoba tallada: jocotes rojos contra nancites amarillos. Cada ficha cae al hueco libre más bajo de su
  columna y gana el primero que junta cuatro en línea (de lado, de pie o en diagonal). Se juega
  contra la compu o entre dos personas en la misma consola. Contra la compu hay cuatro rivales del
  mercado, cada uno con su nivel y sus dichos en voseo: Tavito (fácil), Doña Chayo (normal), Don
  Moncho (difícil) y La Profe (experta). La compu busca las jugadas por adelantado (negamax con poda
  alfa-beta y tabla de transposición, en `src/arcade/raya-ai.ts`) unos milisegundos en cada cuadro,
  así que el juego nunca se congela mientras piensa. Las partidas se van contando y quien empieza se
  alterna. Cruceta, joystick o flechas para elegir la columna, A (o abajo) suelta la ficha; en el
  teléfono también se puede tocar una columna para elegirla y tocarla otra vez para soltar; en el
  escritorio, el ratón elige y el clic suelta. START pausa. Funciona en vertical y en horizontal.
  `?juego=raya&rival=2&jugar` empieza contra ese rival (0 a 3), `&dos` una partida para dos y
  `&auto=3` hace que la compu juegue también por vos (para probar).

- **Toros Mecánicos**: juego de equilibrio en las fiestas patronales de San Jerónimo, en Masaya, de
  noche: la iglesia iluminada, la rueda de Chicago girando, los chinamos y el público detrás de la
  barrera. Don Chilo anuncia con su megáfono y Mayra se monta en El Chúcaro, el toro mecánico de la
  feria. Cada monta dura 15 segundos y el toro va subiendo de velocidad (de 1 a 10): se mece, se pone
  loco (remolino), jala de lado (las flechas avisan para dónde) y corcovea (resopla antes y sale un
  "¡!"). Hay que inclinar a Mayra al revés del toro para que no se caiga: la barra de arriba muestra
  cuánto se ladea, y si se pasa a lo amarillo-rojo se va resbalando y se gasta su agarre (la barra
  verde). A la agarra con las dos manos para aguantar un corcoveo, pero gasta fuerza (la línea
  celeste) y así se inclina menos. Con B sacude el sombrero: puntos dobles, pero el toro la tira más
  fácil. Tres sombreros (vidas); cada caída es al colchón inflable. En el teléfono se elige entre
  inclinar el teléfono (el sensor, con el mismo permiso de "Movimiento y orientación" que Nacatamales
  al Vuelo, y con https) o la cruceta y el joystick. En el escritorio: flechas o el ratón para
  inclinarla, Espacio para agarrarse, Shift para el sombrero. En la pausa: recalibrar el centro,
  cambiar el control y la sensibilidad. `?juego=toro&vel=5` empieza en esa velocidad, `&jugar` se
  salta la portada y la historia, `&auto` monta solo y `&dios` no se cae (para probar).

- **Fritanga Express**: cocina contra el reloj. Doña Tina se torció la muñeca y te deja su fritanga una
  semana: cinco noches en cinco lugares (un barrio de Managua, la Calzada de Granada, el malecón, las
  fiestas de Santo Domingo y la Gritería en León), cada una con su meta de córdobas. Los clientes llegan
  al mostrador con su pedido en un globito (las piezas del plato en dibujitos: gallo pinto, tajadas,
  queso frito, yuca, chicharrón, repollo, carne asada) y una barra de paciencia. El pinto, la yuca, el
  chicharrón y el repollo se sirven al toque; las tajadas, el queso y la carne se ponen en la freidora,
  el comal o la parrilla, tardan en estar y se queman si se olvidan. Cada noche abre platos nuevos
  (vigorón en Granada, carne asada en el malecón, La Completa en las fiestas). Servir rápido da
  propina y rachas; tres clientes que se van enojados cierran la fritanga esa noche. También hay una
  noche libre sin fin que se va llenando de gente. Cruceta o joystick para elegir la estación (en el
  escritorio también el ratón o las teclas 1 a 8), A la usa, B o arriba sirve el plato a quien lo
  pidió, y "Botar" tira el plato. En el teléfono se puede tocar la estación, el plato o al cliente.
  En la pausa están las recetas. Los récords se guardan aparte (`src/arcade/fritanga-store.ts`).
  `?juego=fritanga&noche=3` empieza en esa noche, `&jugar` salta la historia, `&libre` la noche libre,
  `&auto` juega solo, `&dios` nadie se enoja y `&corta` hace las noches de 25 segundos.

- **El Último Ascensor**: 31 de diciembre, 11:59 de la noche. El reloj del techo de la Torre Aurora, en
  Managua, se trabó y el tiempo se congeló: la gente quieta con el vaso en alto, el confeti colgando en
  el aire. Solo se mueven Lía (la nieta del ascensorista, con su gorra roja) y Doña Polea, el ascensor
  más viejo de la torre, que habla. Hay que subir los 50 pisos y darle cuerda al reloj. Cada piso es un
  minijuego corto, más difícil cuanto más arriba: engranajes que caen (atrapalos y esquivá los clavos),
  goteras, la botonera (repetir una secuencia), el péndulo (A en lo verde), la puerta trabada (machacar
  A), un laberinto, cucarachas (la dirección del hoyo donde salen), maletas que vienen rodando (saltar
  con A) y contar relojes. En la cabina se ve qué juego toca antes de abrir las puertas. Cada diez
  pisos hay un descanso desde donde se puede seguir después. En el camino aparecen objetos (llave
  maestra, reloj de arena, paraguas, llave de cuerda, lupa y dado), pero en la cabina solo caben tres:
  si encontrás un cuarto, escogés cuál dejar. En la cabina, ◀ ▶ elige un objeto y B lo usa; A abre las
  puertas. Se empieza con tres cuerdas (vidas). `?juego=ascensor&piso=25` empieza en ese piso,
  `&mini=pasillo` juega siempre ese minijuego, `&objetos=llave,dado` da esos objetos, `&auto` juega solo
  y `&dios` no pierde cuerda. Los récords se guardan aparte (`src/arcade/ascensor-store.ts`).

- **Correo Fantasma**: aventura de misterio vista desde arriba. Medianoche en San Telmo del Lago: Tito, el
  cartero nuevo, se baja del último bus y descubre que en el pueblo no queda nadie vivo. La gente son
  fantasmas que llevan cincuenta años esperando sus cartas, y Don Cipriano, el jefe de correos, le da la
  bolsa cada noche. Cada sobre trae una pista de a quién buscar ("la casa de la ropa tendida", "pesca en la
  punta del muelle") y cada entrega cuenta un pedazo de lo que pasó la noche de la fiesta. Cuatro noches:
  la niebla abre un barrio por noche (el muelle, la plaza, la loma con el telégrafo y la represa rajada) y
  la última noche solo queda un telegrama urgente. El pueblo está a oscuras: lo que se ve es lo que alumbra
  la lámpara (luces 2D del motor), y los fantasmas solo aparecen bajo la luz. El aceite se gasta; los
  faroles se encienden con A y la rellenan, y las sombras que vagan en lo oscuro no entran a su luz. Si una
  sombra te toca se apaga una vela (tres velas); B alza la lámpara: alumbra más, espanta y deshace las
  sombras, pero gasta aceite rápido. Los sobres de arriba laten más rápido cuanto más cerca está su fantasma.
  Cruceta o joystick para caminar, A habla, entrega o enciende, START pausa (ver las cartas, diario de
  pistas). Los avances se guardan aparte (`src/arcade/correo-store.ts`). `?juego=correo&noche=3` empieza
  en esa noche, `&jugar` salta la historia, `&auto` reparte solo y `&dios` sin daño y sin gastar aceite.

- **Eco**: un juego a oscuras. Una marejada reventó el lente del faro de Punta Caracol y los pedazos
  rodaron a las cuevas de abajo. Luci baja por una cuerda con el caracol de su abuela: la cueva está
  negra, y solo cuando sopla el eco corre por la roca (siguiendo los túneles, no a través de las
  paredes) y enseña el mapa unos segundos. Pero ahí viven los cegatones, ciegos y todo orejas: cada
  sonido los atrae a ver qué fue, y si te huelen de cerca te persiguen. Dejá apretado A para cargar el
  soplido (entre más lo cargás, más lejos llega, y más lejos te oyen), B tira una piedrita para
  distraerlos. Cinco cuevas generadas desde una semilla (la Cueva del Faro, las Grutas de la Marea con
  charcos que chapotean, la Galería de los Murciélagos que salen volando con alboroto, el Pozo de las
  Goteras y la Cámara del Lente), con el Abuelo Tencho contando la historia entre ellas, más una cueva
  sin fin. Juntá todos los pedazos y volvé a la cuerda; menos soplidos dan bono de silencio. Los
  récords se guardan aparte (`src/arcade/eco-store.ts`). `?juego=eco&cueva=3` empieza en esa cueva,
  `&jugar` salta la historia, `&sinfin` la cueva sin fin, `&auto` juega solo y `&dios` no te atrapan.

- **Noche de Cadejos**: una carrera en 3D sin fin por la montaña de Matagalpa. Lupe vuelve de noche
  por el camino real con un candil y se le olvida lo que siempre le dijo su abuela: nunca silbar. Le
  sale el Cadejo Negro, con ojos de brasa y arrastrando su cadena, y hay que correr hasta que
  amanezca: por los cafetales en terrazas, el bosque nublado con sus árboles gigantes y puentes
  colgantes sobre el río, la mina vieja con vetas de oro y faroles, y las calles de San Ramón con
  casas de colores y banderines. ← → cambian de carril, o doblan en las curvas (si no doblás a tiempo
  te estrellás); ↑ o A salta, ↓ o B se agacha; en el teléfono también se desliza el dedo en la
  pantalla. Tropezar acerca al Cadejo Negro, y dos tropiezos seguidos te alcanza. Las luciérnagas dan
  puntos; el Cadejo Blanco te cuida de un golpe y el candil de luz atrae las luciérnagas. Cada 2800 m
  amanece (bono) y la noche siguiente es más rápida. La música son capas que se suman con la
  velocidad y el peligro, cambia de tono en cada lugar, y los pasos suenan distinto en tierra, piedra,
  madera o grava. Usa la misma calidad adaptativa que Sal y Ceniza (`src/arcade/calidad.ts`): la
  imagen 3D va de la mitad al doble de pixeles, con sombras, bloom, plantas y partículas según lo que
  aguante el aparato; en la pausa se puede fijar y ver el rendimiento. Los récords se guardan aparte
  (`src/arcade/cadejo-store.ts`). `?juego=cadejo&jugar` salta la historia, `&zona=0..3` empieza en
  ese lugar, `&auto` corre solo, `&dios` no se cae, `&calidad=0..6` fija la calidad, `&perf` muestra
  los tiempos, `&cerca` deja al Cadejo Negro pegado y `&mudo` sin sonido.
- **Bloques del Mercado**: puzle de piezas que caen, en el Mercado Oriental de Managua, con colores
  pastel. Doña Chepa tiene el tramo "Abarrotes La Bendición" y su sobrino Juanchi acomoda la
  mercadería que baja por la tolva del camión: sacos de frijoles, arroz y maíz, cajas de tomates y
  plátanos y mallas de cebollas, en piezas propias de dos, tres y cuatro bultos (dúo, tarima, codo,
  caja, carretón, gancho, garfio y escalón). Cada fila llena se va volando en la carretilla. Los
  clientes (Doña Tencha, Don Beto, la Niña Rosa...) piden cierta cantidad de un producto: hay que
  despachar filas que lo lleven antes de que se les acabe la paciencia; si se van tres enojados, o si
  se llena el tramo, se cierra. Cada 8 filas pasa un día de la semana (la luz va de la mañana a la
  noche con foquitos) y las piezas caen más rápido. En el teléfono se inclina para correr la pieza
  (mismo sensor que Nacatamales al Vuelo), se toca la pantalla para girarla y se desliza hacia abajo
  para soltarla; también con la cruceta o arrastrando el dedo. A gira, B o ↑ la suelta, ↓ acelera.
  En el escritorio: flechas, Espacio y ↑ o Shift. Los récords se guardan aparte
  (`src/arcade/bloques-store.ts`). `?juego=bloques&jugar` salta la portada y la historia, `&dia=N`
  empieza en ese día, `&auto` juega solo, `&dios` no pierde y `&lleno=N` empieza con N filas llenas.
- **Sopla el Barrilete**: un planeador de arcade que se juega soplando al micrófono. Es el Festival de
  Barriletes de San Juan del Sur y el viento se calmó: Nayeli mantiene en el aire a El Colibrí, el
  barrilete de carrizo y papel de china que le hizo su abuelo, Don Isidro, soplándole. Entre más
  fuerte soplás, más sube; si dejás de soplar, baja (la rayita de la barra de "aire" es donde se queda
  quieto). Hay que juntar cintas para la cola (cada cuatro cintas vale más cada una) y no chocar con
  nada. Cuatro tardes: la playa (palmeras y gaviotas), el pueblo (los postes y cables de la luz y los
  zopilotes), la loma del Cristo (ráfagas que suben o bajan, marcadas con flechas, y nubes negras que
  soplan para abajo) y la noche de la feria (cohetes que salen donde parpadea la marca roja, con la
  rueda de Chicago atrás). Cada golpe rompe un remiendo (tres) y arranca cintas de la cola; los
  remiendos que flotan reponen uno. Al final de cada tarde hay estrellas según las cintas juntadas, y
  también hay un vuelo libre sin fin que pasa por los cuatro lugares cada vez más rápido. El micrófono
  se escucha con la Web Audio API (no se graba nada): se pide permiso al tocar A, se prueba el soplido
  con una barra y se elige la sensibilidad. Si no hay permiso, no hay micrófono o la página no es https
  (el micrófono, como el sensor, solo funciona con https o en localhost), se juega igual manteniendo A
  apretado, tocando la pantalla o con el clic; en la pausa se puede apagar o volver a probar. En el
  iPhone, mientras el micrófono está abierto el sonido del juego puede salir un poco más bajito, y se
  cierra al salir del juego. Los récords se guardan aparte (`src/arcade/soplo-store.ts`).
  `?juego=soplo&tarde=3` empieza en esa tarde, `&jugar` salta la portada y la historia, `&libre` el
  vuelo libre, `&auto` vuela solo (sin micrófono), `&dios` no se rompe y `&mudo` sin música.
- **Laberinto de Lava**: un laberinto de canicas que se juega inclinando el teléfono. El Masaya tosió
  y se le regaron a Doña Tina, la vulcanóloga del parque, los olivinos del museo por toda la ladera.
  Obsi, una bolita de obsidiana, rueda a traerlos por doce laberintos en tres lugares (Las Laderas al
  atardecer, los Tubos de Lava y el Cráter Santiago). Los hoyos no tienen fondo y jalan si pasás
  cerca, la lava derrite a Obsi, las grietas se abren y se cierran, las fumarolas soplan vapor que
  empuja, las rampas empujan para un lado y la ceniza frena. Cada laberinto da hasta tres estrellas:
  llegar a la salida, juntar todos los olivinos y no perder a Obsi; se guardan el mejor tiempo y las
  estrellas, y cada laberinto abre el siguiente. En el teléfono se elige al empezar entre inclinarlo
  (pide el permiso del sensor en el iPhone y se fija el centro como lo vas a sostener) o la cruceta;
  en la computadora, las flechas. A o B frenan. Pixel art y luces neón sobre fondo oscuro. Los
  récords se guardan aparte (`src/arcade/lava-icon.ts`) y los laberintos están dibujados como texto
  en `src/arcade/lava-levels.ts` (`pnpm check:lava` revisa que la salida y cada olivino se puedan
  alcanzar). `?juego=lava&lab=5` empieza en ese laberinto, `&jugar` salta la historia, `&auto` juega
  solo, `&dios` no se muere y `&todo` abre todos los laberintos.
- **Agitá la Chicha**: juego de ritmo y reflejos en un Jueves de Verbena del mercado viejo de
  Masaya. A Doña Cande se le quemó la licuadora y su nieta Yari tiene que mezclar cada bebida
  agitando el pichel, al son que Don Eusebio toca en su marimba de arco. Unos anillos se cierran
  sobre el pichel en las notas de la marimba: cuando llegan, se agita el teléfono (o se aprieta un
  botón) con la fuerza que dice su color: verde suave, amarillo medio, rosado fuerte. Pasarse de
  fuerza riega la chicha; quedarse corto la deja floja. El anillo morado es un redoble (agitar sin
  parar hasta que se cierre la vuelta) y el cuadro celeste pide quedarse quieta para que se asiente.
  Cinco tandas (chicha de maíz, pinolillo, cacao, fresco de pitahaya y semilla de jícaro), cada una
  un son nuevo y más rápido, más la Verbena sin fin al terminar la historia. La sacudida se mide con
  el acelerómetro (`DeviceMotionEvent`, `src/arcade/sacudida.ts`; en el iPhone pide permiso con el
  primer toque y hace falta https) y se puede calibrar con "Medir mi sacudida"; sin sensor, B es
  suave, A medio y A+B juntos (o arriba) fuerte; en el teclado Shift, Espacio y flecha arriba. Los
  sones se componen en código para marimba en 3/4, con la melodía en terceras, bajo y guitarra
  (`src/arcade/chicha-music.ts`), con el sintetizador SNES del motor, y cada sacudida cae en una nota
  que se oye; los golpes se juzgan contra el reloj del audio (`song.positionAt`). Los récords se
  guardan aparte (`src/arcade/chicha-store.ts`). `?juego=chicha&jugar` empieza directo con botones,
  `&tanda=1..5` elige la tanda, `&auto` juega solo, `&dios` no pierde clientela, `&sinfin` abre la
  verbena sin fin y `&sensor` muestra la barra de fuerza.

- **Brújula del Corsario**: una búsqueda de tesoros en el lago Cocibolca, con el mapa visto desde
  arriba como una carta náutica en pixeles. Hace trescientos años los piratas saquearon Granada y se
  llevaron la campana de oro de la iglesia; un corsario granadino se la quitó y la escondió en cofres
  entre las islas. Chela encuentra su brújula en el baúl del Abuelo Moncho y sale en su panga de vela,
  con las pangas del Capitán Garrobo detrás del mismo oro. En el teléfono el timón es la brújula:
  girás sobre vos mismo con el teléfono en la mano y la panga gira con vos (sirve plano o de pie,
  porque el rumbo sale de la orientación completa del teléfono, `src/arcade/brujula-sensor.ts`). Al
  empezar se elige el norte del mapa: hacia donde mirás, o el norte real. En iPhone se pide el permiso
  de "Movimiento y orientación" con un toque, y todo necesita https; sin brújula se juega con la
  cruceta, el joystick o tocando la pantalla hacia donde querés ir. A llena la vela (más rápido), B
  dispara el cañoncito (marea las pangas, espanta los tiburones). La flecha dorada apunta al cofre más
  cercano y tiembla si está lejos; pasá encima y Chela se tira a bucear. Con todos los cofres, volvé
  al muelle antes de que se ponga el sol. Cinco islas generadas desde una semilla: Las Isletas,
  Zapatera (pangas), Ometepe con sus dos volcanes (tiburones del lago), la tormenta de noche (solo ves
  lo que alumbra el farol, viento y remolinos) y Solentiname, con el galeón de Garrobo (tres
  cañonazos lo hunden). Más "Mar libre", rondas sin fin. La niebla de lo no explorado se va abriendo
  en el mapa y en la carta de la esquina. Los récords se guardan aparte
  (`src/arcade/brujula-store.ts`). `?juego=brujula&etapa=3` empieza en esa isla, `&jugar` salta la
  historia, `&libre` el mar libre, `&auto` navega solo, `&dios` sin daño y `&brujula` usa la brújula
  en una compu (para probar con eventos `deviceorientation`).
- **Copa Tuani**: carreras de karts en 3D por Nicaragua. En las fiestas patronales se corre por primera
  vez la Copa Tuani, y el premio es un quesillo gigante. Seis pilotos (Mincho el de los raspados, Doña
  Leti la de la fritanga, Chayo la taxista, el Profe Fermín, Tito el mecánico y La Gigantona), cada uno
  con su velocidad, arranque y manejo, y cuatro pistas de tres vueltas: la Bahía de San Juan del Sur
  (playa, palmeras y lanchas), las Calles de Granada (adoquines, casas de colores, coches de caballo,
  al atardecer), el Cafetal de Matagalpa (tierra roja, lomas y neblina) y el Cráter del Masaya de noche
  (basalto con grietas de lava). El kart acelera solo: cruceta o joystick para girar, abajo frena,
  B mantenido en una curva derrapa y carga un turbo (chispas azules, luego anaranjadas: soltá B para
  salir disparado), A usa el poder. Las piñatas colgadas sobre la pista dan poderes según tu lugar:
  Chile turbo, Jocotazo (uno o tres, rebotan en las paredes; con abajo se tiran hacia atrás), Cohete
  (busca al kart de adelante) y Aceite de fritanga (charco que hace girar al que lo pisa). Flechas de
  turbo en el piso. Los rivales manejan solos: siguen su línea, derrapan, buscan piñatas, esquivan el
  aceite y usan sus poderes. La Copa suma puntos en las cuatro pistas (10, 8, 6, 4, 2, 1) y termina en
  el podio; también hay Carrera libre y tres velocidades (Tranquilo, Rápido y Tuani). La música es una
  marimba en terceras sobre bajo de cumbia, en la tonalidad y el tempo de cada pista, más rápida en la
  última vuelta. Calidad automática como Noche de Cadejos. Las pistas se revisan con
  `npm run check:tuani`. Los récords se guardan aparte (`src/arcade/tuani-store.ts`).
  `?juego=tuani&jugar` empieza una carrera, `&pista=0..3`, `&piloto=0..5`, `&cc=0..2`, `&auto`
  maneja solo, `&vueltas=N`, `&dios` sin golpes, `&calidad=0..7`, `&perf`, `&mudo`, `&resultado`
  (directo a los resultados) y `&podio`.
- **Disco de Tortilla**: hockey de mesa para dos. Dos vendedores del mercado juegan en un comal
  gigante con una tortilla caliente de disco; gana el primero que mete 3, 5 o 7 goles. En el teléfono
  acostado sobre la mesa cada quien arrastra su mazo en su mitad (multitoque: los dos a la vez; un dedo
  que empieza fuera de la pantalla mueve el mazo como un touchpad), y en partidas de dos los marcadores
  y los mensajes de cada mitad están girados hacia su jugador. En la compu Rojo usa W A S D y Azul las
  flechas, o dos mandos; contra la compu también se juega con el mouse. El mazo tiene física: la
  velocidad del dedo da la fuerza del golpe y las bandas permiten tiros de efecto. Cuatro mesas: Comal
  del mercado, Malecón de Granada (viento que cambia y desvía la tortilla, banderas que lo muestran),
  Volcán Masaya (pozas de lava que la aceleran) y Hielo de raspado (resbalan la tortilla y los mazos).
  Ingredientes opcionales en el centro, para el último que tocó la tortilla: Chile (el próximo golpe
  sale picante y rapidísimo), Cuajada (mazo grande), Frijol (la tortilla se divide en dos y cada una
  cuenta) y Achiote (la portería rival se achica). Modo solo contra tres rivales: Chepito el de los
  raspados (fácil), Doña Tere la tortillera (normal) y Don Chema, el campeón del mercado (difícil, lee
  los rebotes y tira de banda). Revancha rápida al terminar. El teléfono vibra en cada golpe y cada gol
  (Android), suena marimba y un narrador canta los goles con frases nicas (con la voz del navegador
  cuando la tiene, o solo en letras). Los récords se guardan aparte (`src/arcade/disco-store.ts`).
  `?juego=disco&jugar` empieza contra la compu, `&rival=0..2`, `&dos` para dos, `&mesa=0..3`,
  `&goles=3|5|7`, `&sin` sin ingredientes, `&item=chile|cuajada|frijol|achiote` lo saca pronto,
  `&auto` la compu juega los dos lados, `&fin` directo al final y `&mudo`.
- **Vuelo del Guardabarranco**: de un solo toque. Chepito, un guardabarranco joven (el ave nacional,
  con su cola de raquetas), se cayó del nido en un cafetal de Matagalpa y su familia ya bajó a la costa
  del Pacífico. Cada toque (o A, Espacio, flecha arriba) es un aletazo; la gravedad tira hacia abajo y
  chocar con algo o tocar el suelo acaba el vuelo. Los obstáculos cambian con el lugar: ramas de cafeto
  y guaba, postes de luz con transformador, paredes de adobe con ventana, ropa tendida, nubes de
  tormenta e isletas en el lago, la Chicago de las fiestas con piñatas, palmeras y las rocas de los
  acantilados. Las brisas de diciembre empujan hacia arriba o hacia abajo y se anuncian con hojas que
  vuelan; los jocotes sueltos valen +2; cada 50 puntos pasa de día a tarde y a noche, y de noche las
  luciérnagas alumbran los huecos. Tres modos: Clásico (infinito, solo récord, reinicio con un toque),
  Ruta al Nido (8 tramos con final: Matagalpa, Sébaco, Ciudad Darío, Tipitapa, el lago, Granada, la
  costa de Rivas y los acantilados; en tres de ellos Chepito lleva una ramita que pesa y lo hace caer
  más rápido; medalla de bronce al llegar, plata con 3 jocotes y oro con los 5) y Duelo de Ramas (dos
  en un teléfono: cada quien toca su mitad de la pantalla, mismos obstáculos, gana el que llega más
  lejos; en la compu W/Espacio contra flecha arriba/L, o dos mandos). Los récords se guardan aparte
  (`src/arcade/guarda-store.ts`). `?juego=guardabarranco&jugar` empieza en Clásico, `&ruta=1..8` ese
  tramo, `&duelo`, `&auto` vuela solo, `&dios` sin choques, `&puntos=N` empieza con esos puntos,
  `&brisa` brisa en cada obstáculo, `&fin` directo al final de la partida, `&final` el final de la
  historia y `&mudo`.

El LED de energía de la consola muestra la batería real del teléfono (rojo, naranja, amarillo,
verde; parpadea suave mientras carga) con la Battery Status API. Safari (iPhone, Mac) y Firefox no
la tienen: ahí el LED se queda verde.

En cada juego, START pausa y B en la pausa o en su portada vuelve al menú. `?juego=mitosis`,
`?juego=tanquetas`, `?juego=robanavidad`, `?juego=volcanazo`, `?juego=carreta`, `?juego=comando`, `?juego=alvuelo`, `?juego=salceniza`, `?juego=chocoyos`, `?juego=raya`, `?juego=toro`, `?juego=fritanga`, `?juego=ascensor`, `?juego=correo`, `?juego=eco`, `?juego=cadejo`, `?juego=bloques`, `?juego=soplo`, `?juego=lava`, `?juego=chicha`, `?juego=brujula`, `?juego=tuani`, `?juego=disco`, `?juego=guardabarranco` o `?juego=linfocito` en la dirección saltan el menú.

## Cómo jugar

```bash
npm install
npm run dev
```

Abre la dirección que muestra Vite (normalmente http://localhost:5173).

- **Mover:** WASD o flechas
- **Disparar granzimas:** clic del ratón (apunta al cursor) o Espacio / J (hacia donde miras)
- **Impulso:** Shift o L
- **Pausa:** P, Esc o Enter
- **Música:** M la apaga o la enciende (en cualquier pantalla)
- En el título: **C** activa el efecto CRT, **B** borra la memoria inmunológica
- `?nivel=3` en la dirección empieza directamente en ese nivel

## En el móvil

Abre la misma dirección en el teléfono (con `pnpm dev --host` o `npm run dev -- --host`, Vite muestra
una dirección de tu red local). En pantallas táctiles el juego aparece dentro de una consola portátil
dibujada con el motor, en vertical:

- **Cruceta o joystick:** moverse (el joystick, debajo de la cruceta, es analógico: si lo empujas poco, vas despacio)
- **A:** disparar (apunta solo al virus más cercano)
- **B:** impulso
- **START:** pausa · **SELECT:** música · **horizontal / vertical:** gira la consola (se recuerda; la página se recarga en el mismo juego)

`?movil` en la dirección fuerza la consola en el escritorio y `?escritorio` la quita en el teléfono.
También funciona con un mando (cruceta/stick, A, B, Start, Select).

## Reglas

1. Cada disparo **encoge** al virus. Si lo dejas en paz, vuelve a crecer, y si es grande **se replica**.
2. Cuando es **más pequeño que tú** aparece un anillo verde: tócalo para **absorberlo**.
3. Lo absorbido queda en tu **memoria inmunológica**: contra ese tipo haces x2 de daño (hasta x3) y te hace la mitad de daño al tocarte.
4. Absorber te cura un poco y te hace crecer, así puedes absorber virus más grandes.
5. La memoria se guarda en el navegador entre partidas, como una vacuna.

## Patógenos (dibujados según su forma real)

| Patógeno | Forma | Comportamiento |
|---|---|---|
| Coronavirus (SARS-CoV-2) | esfera con corona de espículas S | deriva lenta |
| Influenza | envoltura con hemaglutinina y neuraminidasa | se tambalea rápido |
| Bacteriófago T4 | cabeza icosaédrica, cola y patas | salta hacia ti |
| VIH | esfera con gp120 y cápside cónica | te persigue (ataca a los T CD4) |
| Ébola | filamento enroscado | serpentea |
| Adenovirus | icosaedro con fibras | deriva |
| E. coli | bastón con flagelos | nada y gira (run & tumble) |
| Rotavirus | rueda de tres capas | deriva |

## Niveles procedurales

Cada nivel genera un tejido nuevo con un autómata celular (cuevas suavizadas) y recorre zonas:
torrente sanguíneo, pulmones, intestino, ganglio linfático y cerebro. Cada zona tiene su paleta,
sus patógenos típicos, su corriente y células flotando. Cada tercer nivel aparece un virus gigante.

## Música

Chiptune generada en código con el sintetizador NES del motor (`src/music.ts`). Cada zona del cuerpo
tiene su tonalidad, acordes, tempo y batería, y la melodía se compone de forma procedural a partir del
número de nivel, así que cada nivel suena distinto. También hay tema de título y de fin de partida.

## Código

- `src/art/sprites.ts`: todo el pixel art, dibujado en código
- `src/data.ts`: tipos de virus y zonas del cuerpo
- `src/world/map.ts`: generación y pintado del tejido
- `src/scenes/level.ts`: el juego (disparos, encoger, absorber, memoria, replicación)
- `src/scenes/hud.ts`, `title.ts`, `gameover.ts`: pantallas
- `src/store.ts`: memoria inmunológica (guardada) y la partida actual
- `src/scenes/menu.ts`: el menú de la consola
- `src/scenes/mitosis.ts`, `src/scenes/tanquetas.ts`, `src/scenes/robanavidad.ts`, `src/scenes/volcanazo.ts`, `src/scenes/carreta.ts`, `src/scenes/comando.ts`, `src/scenes/alvuelo.ts`, `src/scenes/salceniza.ts`, `src/scenes/chocoyos.ts`: los otros juegos
- `src/arcade/`: su pixel art, los controles de cuadrícula y sus récords

## Carga por partes (cartuchos)

La web abre solo con el motor, el menú y la carcasa; cada juego es un "cartucho" que se descarga al
elegirlo, con una barra de progreso real (cuenta los bytes que llegan).

- `src/boot.ts`: lo primero que carga la página; muestra la barra de `index.html` mientras baja el resto
- `src/cartuchos.ts`: la lista de juegos y cómo se cargan. Para agregar un juego: crea
  `src/cartuchos/<id>.ts` que exporte sus escenas, agrégalo a `CARTUCHOS` y ábrelo desde el menú con
  `abrirJuego(...)`. No importes sus escenas en `main.ts` ni en el menú, o vuelven a la carga inicial
- `src/scenes/cargando.ts`: la pantalla "Cargando cartucho" entre el menú y el juego
- `vite.config.ts` escribe en `index.html` qué archivos necesita cada parte y cuánto pesan

## App instalable (PWA)

La consola es una PWA: `public/manifest.webmanifest` más un service worker (`src/sw-template.js`,
que `vite.config.ts` completa al hacer el build con la lista de archivos y lo guarda en `dist/sw.js`).
Después de la primera visita funciona sin conexión. En el iPhone, Safari → Compartir →
"Agregar a inicio"; en Android/Chrome aparece "Instalar app". Cada despliegue genera un caché nuevo
y el viejo se borra solo.

## Despliegue con Docker (Dokploy)

`Dockerfile` compila con pnpm y sirve `dist` con nginx (`nginx.conf`: caché larga para `/assets`,
sin caché para `sw.js`, `index.html` y el manifest, y respaldo a `index.html`).

```bash
docker build -t quesillo-console .
docker run -p 8080:80 quesillo-console   # http://localhost:8080
```

En Dokploy: crear una aplicación, origen GitHub `lpmagdiel/quesillo-console` rama `main`,
tipo de build **Dockerfile**, puerto del contenedor **80**, dominio `quesilloconsole.com` con
HTTPS (Let's Encrypt) y Deploy. Activa "Auto Deploy" para desplegar en cada push.

## Panel de visitas (`/admin`)

`quesilloconsole.com/admin` muestra cuántos visitantes entran, de qué país, qué juegos abren, desde
qué dispositivo, sistema y navegador, si tienen la consola instalada, WebGPU o WebGL2, idioma, de
dónde llegan y a qué hora, por día (hoy, 7, 30, 90 días o un año) y cuántas visitas hubo en los
últimos 15 minutos.

- **Sin costo para la consola**: después de que la consola aparece en pantalla, en un momento libre
  del navegador, se manda un único aviso con `navigator.sendBeacon` (unos 150 bytes, en segundo
  plano, nunca hace esperar a nada) y otro cuando se abre un juego (`src/estadisticas.ts`). El panel
  es una página aparte que la consola no descarga ni guarda en el service worker.
- **Anónimo**: el servidor (`server/estadisticas.mjs`, Node sin dependencias, en el mismo contenedor
  que nginx) solo guarda conteos por día en `/data/estadisticas.json`. La IP solo se usa en memoria
  para saber el país (base gratuita de [DB-IP](https://db-ip.com), CC BY 4.0, que se descarga al
  construir la imagen) y no se guarda nunca. No usa cookies. No cuenta bots conocidos ni navegadores
  con "no rastrear" activado.

En Dokploy, en la aplicación:

1. **Environment**: `ADMIN_PASSWORD=<una contraseña>` (sin ella el panel queda cerrado). Opcional:
   `TZ_ESTADISTICAS` (zona horaria de los días y las horas, por defecto `America/Managua`).
2. **Advanced > Volumes**: un volumen montado en `/data`, para que los conteos sobrevivan a cada deploy.
3. Deploy. El panel pide usuario y contraseña: el usuario puede ser cualquiera.

En desarrollo: `pnpm estadisticas` en otra terminal (con `ADMIN_PASSWORD=...`) y `pnpm dev`; Vite
le pasa `/api` y `/admin`. La consola en desarrollo solo cuenta con `?estadisticas` en la dirección.
Para ver países en local, pon `dbip-country.mmdb` (de `npm pack @ip-location-db/dbip-country-mmdb`)
en `server/geo/`.
