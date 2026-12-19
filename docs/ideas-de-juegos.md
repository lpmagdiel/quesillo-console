# Ideas de juegos para Quesillo Console

Lista de ideas para próximos juegos de la consola, con un guion por idea. Cada guion toma el
**género** y lo que hace divertido a un clásico, pero el juego es **original**: historia, personajes,
arte, música, niveles y nombres propios, con el tema nicaragüense de la consola. No se copia nada de
los juegos de referencia (ni nombres, ni personajes, ni escenarios, ni sonidos).

Controles comunes de la consola (para todos los guiones):

- **Táctil (móvil):** cruceta o joystick analógico, botones **A** y **B**, **START** (pausa) y
  **SELECT** (música). En vertical u horizontal.
- **Teclado:** flechas o WASD para mover, **Espacio / J** = A, **Z / X / Shift / L** = B,
  **P / Esc / Enter** = pausa, **M** = música.
- **Mando:** cruceta o stick, A, B, Start, Select.

| # | Idea | Género | Referencia |
|---|------|--------|------------|
| 1 | [Chayules sobre el Xolotlán](#1-chayules-sobre-el-xolotlán) | Disparos fijos contra formaciones | Galaga |
| 2 | [Vuelo del Guardabarranco](#2-vuelo-del-guardabarranco) | Un toque, esquivar obstáculos | Flappy Bird |
| 3 | [Chatarra Brava](#3-chatarra-brava) | Correr y disparar con vehículos y rescates | Metal Slug |
| 4 | [Torneo de Espantos](#4-torneo-de-espantos) | Peleas uno contra uno | Mortal Kombat |
| 5 | [Nacatamalazo](#5-nacatamalazo) | Plataformas de una pantalla: envolver y rodar | Snow Bros |
| 6 | [Espiral de Ometepe](#6-espiral-de-ometepe) | Lanzar bolas a una cadena que avanza | Zum-Zum (Java) |
| 7 | [Volcanes en Guerra](#7-volcanes-en-guerra) | Estrategia por turnos en casillas | Ancient Empires II (Java) |

---

## 1. Chayules sobre el Xolotlán

**Referencia:** Galaga (Namco, 1981).

**Qué hace divertido al género:** las oleadas entran haciendo curvas y se acomodan en formación; desde
ahí bajan en picada de una en una o en grupos. El jefe puede atrapar tu nave con un rayo, y si luego
lo derribas recuperas la nave y disparas doble (más fuerza, pero el doble de blanco). Cada pocas fases
hay una ronda de bonificación donde los enemigos no atacan y solo cuenta la puntería.

**Premisa e historia.** Cada año, al empezar las lluvias, nubes de chayules suben del lago Xolotlán y
cubren los postes de Managua. Este año algo es distinto: los chayules brillan verde y se organizan como
un ejército, guiados por la **Reina Chayul**, que quiere apagar todas las luces de la ciudad para que
el enjambre sea dueño de la noche. **Maryuri**, mecánica de lanchas del malecón, arma la *Garza*, una
lancha voladora con un foco de faro y una pistola de agua a presión. Su hermanito **Cheyo** sube con
una linterna para ayudar... y en la primera noche la Reina se lo lleva.

**Mecánicas.**

- La *Garza* se mueve de lado a lado al pie de la pantalla y dispara chorros de agua hacia arriba
  (los chayules mojados caen).
- Los enemigos entran por oleadas con trayectorias distintas, se acomodan en una formación que respira
  (se abre y se cierra) y bajan en picada. Tipos: chayul común, zancudo (baja zigzagueando), mayate
  acorazado (dos golpes), polilla de foco (persigue tu luz) y la Reina.
- **El foco (mecánica propia).** Con B prendes el foco de la *Garza*: los insectos se sienten atraídos
  y bajan antes y más juntos. Es un riesgo a propósito: atraerlos te da más puntos por picada (x2 si
  los derribas mientras bajan) y te deja armar combos, pero se te vienen encima. El foco tiene batería
  y se recarga con el foco apagado.
- **Rescatar a Cheyo.** La Reina no captura tu nave: se lleva a Cheyo en su red de seda y lo tiene en
  la formación. Si derribas a la Reina mientras lo lleva, Cheyo cae y se sube a tu lancha con su
  linterna: desde ese momento disparas en abanico de tres chorros. Si un chayul toca a Cheyo, se pierde
  otra vez y hay que volver a rescatarlo.
- **Noche de luciérnagas** (ronda de bonificación, cada 4 fases): luciérnagas pasan dibujando figuras
  (un barrilete, una carreta, el Árbol de la Vida). No atacan; si apagas las 40 hay premio.
- Vidas, récord guardado y puntos por formación limpia.

**Controles.**

- Táctil: cruceta o joystick a los lados; A dispara (mantener = ráfaga corta); B prende o apaga el foco.
  También se puede deslizar el dedo en la mitad baja para mover la lancha.
- Teclado: flechas o A/D para moverte, Espacio o J dispara, Z o L el foco.
- Mando: cruceta o stick, A dispara, B el foco.

**Fases.** 24 fases en 4 noches: *Malecón* (postes y luces de la feria), *Puerto Salvador Allende*
(barcos que tapan el paso), *Tiscapa* (la laguna refleja los disparos y algunos rebotan) y *La Loma*
(la Reina y su colmena final, con jefa de tres partes: alas, red y corona). Modo **Arcade** sin fin
con récord.

**Lo distinto.** El foco convierte el ritmo de "esperar la picada" en una decisión de riesgo; el
rescate es de un personaje y no de tu nave; y las fases cambian el escenario (reflejos, barcos).

---

## 2. Vuelo del Guardabarranco

**Referencia:** Flappy Bird (Dong Nguyen, 2013).

**Qué hace divertido al género:** un solo toque, gravedad que no perdona y huecos estrechos. Cada
partida dura segundos, se reinicia al instante y el siguiente intento siempre parece que va a salir.
La dificultad es alta pero justa, y el récord es la única meta.

**Premisa e historia.** **Chepito**, un guardabarranco joven (el ave nacional, con su cola de
raquetas), se cayó del nido en un cafetal de Matagalpa antes de saber volar bien. Su familia ya bajó a
pasar la temporada seca en el Pacífico. Chepito tiene que cruzar el país a puro aletazo: cafetales,
pueblos, cables de luz, el lago y, al final, los acantilados donde anida su familia.

**Mecánicas.**

- **Un toque = un aletazo.** La gravedad tira de Chepito hacia abajo; cada toque lo sube un poco. Si
  choca con algo o toca el suelo, se acaba la partida.
- Obstáculos de dos alturas con un hueco: ramas de cafeto, postes con cables, tendederos con ropa,
  ruedas de la Chicago de las fiestas, paredes de adobe con ventanas.
- **Brisas de diciembre:** algunos tramos tienen ráfagas que empujan hacia arriba o hacia abajo y se
  anuncian con hojas que vuelan; hay que corregir el ritmo del aletazo.
- **Jocotes** sueltos dan puntos extra (meterte por ellos sale caro en riesgo).
- Ciclo de día, tarde y noche cada 50 puntos, con luciérnagas que iluminan los huecos de noche.
- Reinicio inmediato con un toque, sin menús entre intento e intento.

**Modos.**

- **Clásico:** infinito, solo récord. Es el modo principal y no tiene nada más que el toque.
- **Ruta al Nido:** 8 tramos cortos con final (Matagalpa, Sébaco, Ciudad Darío, Tipitapa, el lago,
  Granada, la costa de Rivas y los acantilados). En algunos Chepito lleva una ramita para el nido, que
  pesa y lo hace caer más rápido. Medallas por tramo según los jocotes.
- **Duelo de Ramas (dos jugadores en un teléfono):** la pantalla se parte en dos; cada uno toca su
  mitad. Mismos obstáculos para los dos; gana el que llega más lejos.

**Controles.**

- Táctil: tocar cualquier parte de la pantalla, o A.
- Teclado: Espacio, J o flecha arriba.
- Mando: A.
- (B, START y SELECT quedan para pausa y música; no hacen falta para jugar.)

**Lo distinto.** La ruta con final y el peso de la ramita dan una meta además del récord; las brisas
cambian el ritmo sin romper el control de un toque; y el duelo en un solo teléfono.

---

## 3. Chatarra Brava

**Referencia:** Metal Slug (Nazca / SNK, 1996).

**Qué hace divertido al género:** correr y disparar en scroll lateral con muchísima animación y humor;
rehenes atados que, al soltarlos, te dan armas o comida; vehículos que puedes tomar y que aguantan
varios golpes antes de explotar (y puedes saltar fuera antes); un golpe te mata, pero tienes créditos;
jefes enormes que se desarman por partes; cooperativo de dos.

> Nota: la consola ya tiene **Comando Pitahaya** (correr y disparar, misiones con jefes). Esta idea se
> separa a propósito: aquí el centro son los **vehículos**, los **rescates** y el **cooperativo**, con
> tono de comedia.

**Premisa e historia.** **Don Fulgencio Chatarra**, el dueño del deshuesadero más grande de Managua, se
cansó de comprar chatarra y decidió robarla: con un ejército de robots armados con piezas de buses,
licuadoras y planchas, está desarmando la ciudad pieza por pieza, y se llevó a los vendedores del
mercado para que le clasifiquen tornillos. **Kenia** y **Yader**, dos mecánicos de un taller de
barrio, agarran sus soldadoras, una caja de herramientas y lo que encuentren con ruedas.

**Mecánicas.**

- Correr, saltar y disparar en 8 direcciones (el arma básica es la soldadora, que dispara chispas).
  Además hay **bujías** que se lanzan como granadas, con pocas unidades (ver controles).
- **Rescates.** Vendedores amarrados en el camino (la de los vigorones, el de las cajetas, la del
  pinolillo, el sorbetero). Al soltarlos te dan cosas: armas (remachadora, lanzaclavos, pistola de
  pintura que pega a los robots), comida que te cura un golpe extra, o bujías. Al final de cada misión
  se cuentan los rescatados y suben tu puntaje.
- **Vehículos (lo central).** Cada misión tiene al menos uno; aguantan 3 o 4 golpes y puedes saltar
  fuera antes de que exploten (si explota contigo adentro, pierdes la vida):
  - **El Ruletero:** un bus pintado de colores con un cañón en el techo que gira.
  - **La Yunta:** una carreta de bueyes de metal que camina, salta alto y patea.
  - **La Panga:** lancha con ametralladora de agua, para la misión del lago.
  - **La Moto Ruteada:** rápida, embiste y salta rampas.
- **Un golpe y pierdes la vida** (como manda el género), pero con 3 vidas, continuaciones y un
  contador de golpes evitados para medallas. En modo fácil, dos golpes por vida.
- **Cooperativo de dos** en la misma pantalla (dos mandos, o teclado + mando). Si uno va en vehículo,
  el otro puede subirse atrás como artillero.
- Jefes enormes que se desarman por partes: la **Planchadora** (una aplanadora con brazos de plancha),
  el **Trompo** (un camión de cemento que gira y lanza mezcla), el **Ferry Pirata** en el lago y el
  **Chatarrón**, el robot gigante de Don Fulgencio hecho con toda la chatarra robada.

**Controles.**

- Táctil: cruceta o joystick para correr y apuntar; A dispara (mantener = automático); B salta;
  **abajo + B** baja de una plataforma; **mantener B medio segundo** sube o baja del vehículo; las
  bujías se lanzan tocando dos veces A.
- Teclado: flechas, Espacio o J dispara, Z o L salta, **K** lanza bujía, **E** sube o baja del
  vehículo.
- Mando: cruceta o stick, A dispara, B salta, X/Y lanza bujía, el gatillo derecho sube o baja.

**Misiones.** 5 misiones con escenas cómicas entre ellas: *El Mercado* (techos de zinc, puestos que se
rompen), *La Carretera Norte* (persecución en el Ruletero), *El Lago* (en la Panga), *Las Sierritas*
(lluvia, barro, la Yunta) y *El Deshuesadero* (la fábrica de robots y el Chatarrón).

**Lo distinto.** Los vehículos son de la cultura del país y cada uno cambia cómo se juega; el
artillero del cooperativo; los rescates son personajes del mercado; tono de comedia de barrio.

---

## 4. Torneo de Espantos

**Referencia:** Mortal Kombat (Midway, 1992).

**Qué hace divertido al género:** peleas uno contra uno a dos rondas ganadas; personajes con poderes
propios que salen con combinaciones de cruceta + botón; un botón de bloqueo; agarres; un remate final
secreto contra el rival derrotado; una escalera de rivales hasta un jefe; y personajes ocultos.

**Premisa e historia.** Cada cien años, en la noche del 1 al 2 de noviembre, los espantos de las
leyendas nicaragüenses se juntan en las ruinas de León Viejo para decidir quién se queda con la noche
del país durante el siguiente siglo. Esta vez se cuela **Rosita**, una muchacha de Sutiaba que solo
quería sacar a su abuelo del cementerio antes de que lo agarrara la noche, y ahora tiene que pelear
para salir de ahí.

**Luchadores (8 + 2 ocultos).** Todos inspirados en leyendas de dominio popular, con diseño propio:

- **Rosita:** humana, rápida, pelea con un rosario de semillas de jícaro y una vela.
- **La Cegua:** cara de caballo, embestida y relincho que aturde.
- **El Cadejo Negro:** perro de cadenas; agarra y arrastra.
- **El Padre sin Cabeza:** lanza su propia cabeza como proyectil que rebota.
- **La Mocuana:** se mueve entre la neblina, se teletransporta detrás del rival.
- **El Punche de Oro:** cangrejo dorado, cuerpo pequeño y pinzas de largo alcance.
- **La Carreta Nahualt:** lenta y pesada, atropella de lado a lado de la pantalla.
- **El Duende:** pequeñito, roba la barra de energía del rival a mordidas.
- Ocultos: **El Cadejo Blanco** (protector, cura poco a poco) y **la Llorona del río** (jefa final,
  que inunda el escenario).

**Mecánicas.**

- Golpe (A) y patada (B). **Bloqueo** manteniendo la dirección contraria al rival (atrás), así no se
  gasta botón; bloquear agachado tapa ataques bajos.
- **Poderes:** combinaciones cortas y fáciles (↓→ + A, ←→ + B, ↓↓ + A). En móvil, además, un botón
  de poder que aparece cuando la barra de **Ánima** está llena y lanza el poder sin combinación (para
  que el táctil no sea injusto).
- **Agarre:** A + B juntos cerca del rival.
- **Ánima:** barra que se llena al pegar y al recibir golpes; se gasta en poderes reforzados.
- **El Susto Final** (el remate). Al ganar la segunda ronda, la pantalla dice "¡Asustalo!" y hay unos
  segundos para meter la combinación del personaje. No hay sangre: el rival sale volando con una
  animación de susto propia (la Cegua le relincha y lo deja blanco, el Padre sin Cabeza le presta la
  cabeza, el Duende le hace cosquillas hasta que se rinde). Es humor de miedo, para todas las edades.
- **Medianoche:** a las 12 en el reloj del escenario la luz cambia, la música sube y por 20 segundos
  todos los poderes cuestan la mitad de Ánima.

**Modos.** *Torneo* (escalera de 8 rivales con escenas de final para cada luchador), *Versus* de dos
jugadores (dos mandos, o en el teléfono horizontal con controles a cada lado como en Disco de
Tortilla), *Práctica* (muestra las combinaciones en pantalla).

**Escenarios.** Las ruinas de León Viejo, el puente de Tipitapa de noche, el cementerio de Sutiaba,
un cañaveral en llamas, la laguna de Masaya con humo, y la orilla del río para la Llorona.

**Controles.**

- Táctil (horizontal recomendado): cruceta o joystick, A golpe, B patada, A+B agarre, botón de poder
  cuando la Ánima está llena.
- Teclado: flechas, J golpe, K patada, J+K agarre, L poder. Segundo jugador: WASD, F, G, H.
- Mando: cruceta o stick, A golpe, B patada, X agarre, Y poder.

**Lo distinto.** El elenco son leyendas nicaragüenses con poderes que salen de su propia historia; el
remate es un susto cómico sin sangre; la medianoche cambia el ritmo de la pelea; y el botón de poder
hace justo el juego en táctil.

---

## 5. Nacatamalazo

**Referencia:** Snow Bros (Toaplan, 1990; también en NES).

**Qué hace divertido al género:** pantallas fijas con plataformas; disparas nieve a los enemigos hasta
que quedan convertidos en bola; empujas la bola y rueda, rebota contra las paredes y arrastra a los
otros enemigos (cuantos más, más premio); pociones de colores que mejoran el disparo o la velocidad;
un jefe cada 10 pisos; un fantasma que aparece si tardas demasiado; cooperativo de dos.

**Premisa e historia.** Es 23 de diciembre y en la casa de **Doña Chema** se hacen los nacatamales
para toda la cuadra. Pero el **Brujo Tacaño** (que nunca invita a nada) les echó un maleficio a los
ingredientes: los chanchos de la manteca, las gallinas, las ollas y hasta los chiles salieron
corriendo con piernas por toda la casa. **Chilo y Mincha**, los nietos, agarran cucharones con masa y
tienen que envolver todo en hoja de plátano antes de la Nochebuena, subiendo piso por piso hasta la
azotea donde está el Brujo.

**Mecánicas.**

- Cada piso es una pantalla fija con plataformas. Los enemigos caminan, saltan y algunos disparan.
- **Envolver:** cada tiro de **masa** con A cubre un poco al enemigo; al cuarto tiro queda envuelto en
  hoja de plátano como un nacatamal, y si lo dejas mucho rato se suelta.
- **Rodar:** empuja el nacatamal con A o caminando contra él: rueda, rebota en paredes, baja por las
  plataformas y arrastra a todos los enemigos que toca. Si atrapa a todos los del piso de una vez,
  llueven cosas (bonificación grande).
- **Amarrar:** con B, antes de empujarlo, le das la vuelta al nacatamal con el mecate: así rueda el
  doble de lejos pero tardas un momento en el que eres vulnerable (decisión propia de esta idea).
- **Ingredientes que caen** (mejoras que se pierden al morir): **chile** (masa más rápida), **achiote**
  (más alcance), **pasas** (más velocidad), **chiltoma** (te deja flotar un rato), **la hoja grande**
  (envuelves en dos tiros).
- **El humo del fogón:** si tardas más de 60 segundos en un piso, el fogón se pasa y sale una nube de
  humo que te persigue y no se puede envolver.
- **Cooperativo de dos** en la misma pantalla; los nacatamales de uno también arrastran a los del otro.

**Pisos y jefes.** 40 pisos en 4 partes de la casa, cada una con su jefe:

1. *El patio* (pisos 1–10): jefe **El Chancho Gordo**, que salta y hace temblar las plataformas.
2. *La cocina* (11–20): jefa **La Olla de Presión**, que silba y lanza frijoles.
3. *El tapanco* (21–30): jefe **El Gallo Pinto**, que pica y vuela.
4. *La azotea* (31–40): jefe **el Brujo Tacaño**, que deshace los nacatamales con un soplo.

Al terminar, escena de la cuadra comiendo nacatamales con café en Nochebuena.

**Controles.**

- Táctil: cruceta o joystick para moverte, arriba o B salta, A tira masa y empuja.
  *(B amarra cuando estás pegado a un nacatamal quieto; si no, B salta.)*
- Teclado: flechas, Espacio o J tira masa, Z o L salta y amarra.
- Mando: cruceta o stick, A masa, B salta y amarra.

**Lo distinto.** La idea del nacatamal (envolver en hoja y amarrar) le da un tema propio y un paso
extra de decisión; los ingredientes son mejoras; el humo del fogón en lugar de un fantasma; la casa
como torre.

---

## 6. Espiral de Ometepe

**Referencia:** Zum-Zum (juego Java para celulares, de *Antilogov*).

**Lo que encontramos:** la ficha de descarga del juego lo describe así: se destruyen cadenas de bolas
de colores formando grupos de al menos tres del mismo color, antes de que un escarabajo, guardián de
una pirámide, arrastre la cadena hasta su guarida; tiene 35 niveles-laberinto, varios modos y
bonificaciones, y un acertijo sobre un artefacto mágico. No encontramos manual ni videos; el resto de
lo que sigue sobre el género (la rana o tirador fijo en el centro, los combos por cadena que se vuelve
a juntar, las bolas especiales) es lo que **inferimos** de esa descripción y de otros juegos del mismo
género que salieron en esos años.

**Qué hace divertido al género:** un tirador en el centro gira y dispara bolas a una cadena que avanza
por un camino hacia un agujero; tres o más del mismo color desaparecen; si al quitar un tramo la cadena
se vuelve a juntar y se forman nuevos grupos, hay combos en cadena; la presión crece cuando la cadena
está cerca del final.

**Premisa e historia.** En la isla de Ometepe, entre los volcanes Concepción y Maderas, hay piedras con
espirales talladas hace siglos. **Marbelí**, una niña de Altagracia, encuentra una piedra que gira y
dispara semillas de colores. Esa noche, el **Garrobo de Piedra** despierta y empieza a arrastrar
collares de cuentas de colores por las espirales talladas hacia su cueva en el volcán: cada collar que
mete en la cueva hace que el Concepción tiemble más. Marbelí tiene que deshacer los collares antes de que
lleguen.

**Mecánicas.**

- **La piedra que dispara** está fija en un punto del tablero (el punto cambia por nivel). Gira hacia
  donde apuntas y lanza la cuenta que tiene cargada; abajo se ve la siguiente.
- **El collar** avanza por un camino con la forma de una espiral o figura tallada (espirales, el mono,
  la serpiente, el sol). Si la primera cuenta entra en la cueva, se pierde el nivel.
- **Tres iguales** desaparecen. Si los extremos que quedan son del mismo color, se juntan solos y
  hacen combo. Los combos y los tiros por huecos dan puntos extra.
- **Intercambio:** B cambia la cuenta cargada por la siguiente.
- **Cuentas especiales:** *jícaro* (frena el collar unos segundos), *obsidiana* (rompe todo un tramo
  recto), *ceniza* (empuja el collar hacia atrás), *chocoyo* (la siguiente cuenta sale del color que
  más ayude).
- **El lago sube (mecánica propia).** En los niveles de la orilla, el nivel del Cocibolca sube con las
  olas y tapa partes del camino: bajo el agua las cuentas solo se ven como sombras, y hay que recordar
  los colores o esperar a que baje.
- **Accesibilidad:** cada color tiene además un símbolo tallado (punto, raya, espiral, ola, sol), para
  jugadores que no distinguen bien los colores.

**Modos y niveles.**

- **Aventura:** 36 niveles en 6 lugares de la isla (Altagracia, Moyogalpa, Charco Verde, Ojo de Agua,
  la Laguna de Maderas y el cráter del Concepción), con un jefe final: el Garrobo de Piedra, que tiene
  dos collares a la vez.
- **Sin fin:** un solo camino largo; la velocidad sube cada minuto.
- **Reto diario:** el mismo tablero para todos ese día, con récord local.

**Controles.**

- Táctil: tocar el punto del tablero adonde quieres disparar (la piedra gira y lanza); B o tocar la
  piedra cambia la cuenta. El joystick también apunta (girar) y A dispara.
- Teclado: flechas izquierda/derecha giran (o apuntar con el ratón y hacer clic), Espacio o J dispara,
  Z o L cambia la cuenta.
- Mando: stick o cruceta gira, A dispara, B cambia.

**Lo distinto.** Los caminos son petroglifos reales de la isla (formas de espiral que ya son del
género, pero con significado local); el agua que sube y tapa colores; los símbolos para daltónicos;
las cuentas especiales con temas de la isla.

---

## 7. Volcanes en Guerra

**Referencia:** Ancient Empires II (Macrospace, 2005; juego Java para celulares).

**Lo que encontramos:** es un juego de estrategia por turnos en un mapa de casillas (pasto, bosque,
montañas, ríos, caminos). El terreno cambia cuánto se mueven las tropas y cuánto se defienden; los
ataques cuerpo a cuerpo son a casillas vecinas y el atacado responde, los de distancia no reciben
respuesta. Solo algunas tropas capturan pueblos y castillos, que dan oro y curan, y en los castillos se
compran tropas. Cada tropa tiene un truco propio (una aumenta el ataque de las vecinas, otra levanta
esqueletos de las tumbas, otra envenena, otra es más fuerte en el agua, la más cara vuela) y suben de
nivel al pelear. El comandante puede volver a comprarse si muere, cada vez más caro. Hay campaña con
historia y partidas libres.

**Qué hace divertido al género:** pocas tropas, cada una con un papel claro, y un mapa pequeño donde
el terreno importa; la economía de capturar pueblos obliga a avanzar; partidas cortas que caben en un
celular.

**Premisa e historia.** Una leyenda cuenta que el Momotombo y el Momotombito eran hermanos que se
pelearon y por eso uno quedó en la orilla y el otro dentro del lago. En este juego los volcanes de
Nicaragua son reinos vivos, cada uno con su gente y su espíritu: el **Momotombo**, el **Concepción**,
el **Masaya** y el **Mombacho**. Cuando el joven **Cerro Negro** (el volcán más nuevo, impaciente y
ambicioso) empieza a echar ceniza sobre todos para quedarse con la tierra, los volcanes viejos tienen
que dejar sus pleitos y unirse. Juegas como **Yaosca Momotombo**, la heredera del reino del Momotombo,
que primero pelea contra su primo Momotombito y después los junta a todos.

**Mecánicas.**

- Mapa de casillas con terreno: milpa, monte, cafetal (esconde), cerro, río, laguna, camino, playa de
  arena negra y **lava** (no se puede pisar).
- **Moneda: cacao.** Cada pueblo capturado da cacao cada turno; las haciendas dan más pero se pueden
  quemar. Las tropas se compran en tu **fortaleza** (y el comandante puede comprar donde esté).
- **Tropas:**
  - **Milicia:** barata, débil, captura pueblos y fortalezas (junto con el comandante).
  - **Hondero:** ataca a dos casillas con honda; no recibe respuesta.
  - **Lancero de obsidiana:** fuerte contra animales grandes.
  - **Chocoyo:** volador barato, se mueve mucho, ve lejos (despeja la niebla del mapa), poco daño.
  - **Curandera:** no ataca; cura a las tropas vecinas un poco cada turno.
  - **Garrobo gigante:** anfibio, cruza ríos y lagunas sin frenarse.
  - **Mocuana:** espíritu que atraviesa el monte y el cafetal sin gastar movimiento; asusta (baja la
    defensa del atacado por un turno).
  - **Carretón de piedras:** catapulta lenta, ataca muy lejos pero no a las casillas pegadas; rompe
    fortalezas.
  - **Toro de fuego:** la tropa más cara y fuerte; embiste dos casillas en línea.
  - **Comandante:** el heredero de cada volcán; si muere, se puede volver a llamar, más caro cada vez.
- Combate cuerpo a cuerpo con respuesta, a distancia sin respuesta; las tropas ganan experiencia y
  suben 3 niveles (con nombre nuevo).
- **La ira del volcán (mecánica propia).** Cada reino tiene una barra de ira que sube al perder
  tropas. Llena, su volcán **erupciona**: lava nueva en algunas casillas cerca de él (cambia el mapa
  para siempre), lluvia de ceniza que tapa la vista de todos por dos turnos, y una bonificación de
  ataque para sus tropas. Puede salvar una partida perdida o quemar tus propias haciendas.
- **Clima:** temporada de lluvia (los ríos crecen y cortan caminos) y seca (el monte se puede quemar).

**Modos.**

- **Campaña:** 12 misiones con escenas entre ellas (pelear contra Momotombito, cruzar el lago hacia
  Ometepe, aliarse con el Concepción, escoltar a la anciana sabia que conoce el camino al Cerro Negro,
  defender Masaya de la ceniza, y la batalla final con el Cerro Negro erupcionando cada pocos turnos).
- **Escaramuza:** mapa al azar o elegido, contra la consola (fácil, normal, difícil).
- **Dos jugadores en el mismo aparato:** se pasan el teléfono o el mando por turnos; la pantalla se
  tapa entre turnos para no ver la niebla del otro.

**Controles.**

- Táctil: tocar una tropa y luego la casilla adonde va (se ven en color las casillas alcanzables y las
  atacables); también se puede usar la cruceta para mover el cursor, A elegir y B cancelar. START abre
  el menú (terminar turno, ver objetivos, guardar).
- Teclado: flechas mueven el cursor, Espacio o J elige, Z o L cancela, Enter termina el turno; ratón
  también funciona.
- Mando: cruceta o stick para el cursor, A elegir, B cancelar, Start menú, Select ver el mapa entero.

**Lo distinto.** Reinos de volcanes con su leyenda; la ira que cambia el mapa con lava; el clima que
corta caminos; el cacao como moneda; tropas con animales y espantos del país.

---

## Fuentes consultadas

- Galaga: [Wikipedia](https://en.wikipedia.org/wiki/Galaga), [TV Tropes](https://www.tvtropes.org/pmwiki/pmwiki.php/VideoGame/Galaga).
- Flappy Bird: [Scientific American](https://www.scientificamerican.com/article/be-one-with-flappy-bird-the-science-of-flow-in-game-design/), [The Conversation](https://theconversation.com/flappy-bird-and-the-eight-secrets-to-optimal-gameplay-25603).
- Metal Slug: [Wikipedia](https://en.wikipedia.org/wiki/Metal_Slug_(1996_video_game)), [Metal Slug Wiki: Gameplay Elements](https://metalslug.fandom.com/wiki/Gameplay_Elements).
- Mortal Kombat: [Wikipedia](https://en.wikipedia.org/wiki/Mortal_Kombat_(1992_video_game)), [Fatality](https://en.wikipedia.org/wiki/Fatality_(Mortal_Kombat)).
- Snow Bros: [Wikipedia](https://www.wikipedia.org/wiki/Snow_Bros), [Giant Bomb](https://giantbomb.com/wiki/Games/Snow_Bros_Nick_And_Tom).
- Zum-Zum: [ficha en Mobiles24](https://www.mobiles24.co/downloads/s/406989-109-zum-zum_240x320_samsung) (única descripción encontrada).
- Ancient Empires II: [Wikipedia](https://en.wikipedia.org/wiki/Ancient_Empires_(series)), [TV Tropes](https://www.tvtropes.org/pmwiki/pmwiki.php/VideoGame/AncientEmpires).
