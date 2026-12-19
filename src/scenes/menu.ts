import { marcarJuego } from '../orientacion';
import { createScene, createSprite, createText, getColor, useActions, useKeyboard, useScene, useSound, useUpdate } from 'nacatamalon';
import { blitPixels, createPixelTexture, createPixels } from 'nacatamalon/pixels';
import { MOBILE } from '../layout';
import { MENU_PAD, SCREEN_H, SCREEN_W } from '../screen';
import { makeTextures } from '../art/textures';
import { TANK_LOOKS, drawCellBlock, drawDish, drawNacatamal, drawTank } from '../arcade/art';
import { drawBikeSide } from '../arcade/race-art';
import { drawVolcano } from '../arcade/volcano-art';
import { drawCarreta } from '../arcade/cart-art';
import { drawHero } from '../arcade/comando-art';
import { drawFood } from '../arcade/vuelo-art';
import { drawCenizaIcon } from '../arcade/ceniza-icon';
import { drawChocoyosIcon } from '../arcade/chocoyo-art';
import { drawRayaIcon } from '../arcade/raya-art';
import { drawToroIcon } from '../arcade/toro-art';
import { drawFritangaIcon } from '../arcade/fritanga-icon';
import { fritangaStore } from '../arcade/fritanga-store';
import { drawAscensorIcon } from '../arcade/ascensor-icon';
import { ascensorStore } from '../arcade/ascensor-store';
import { drawCorreoIcon } from '../arcade/correo-icon';
import { correoStore } from '../arcade/correo-store';
import { drawEcoIcon } from '../arcade/eco-icon';
import { ecoStore } from '../arcade/eco-store';
import { drawCadejoIcon } from '../arcade/cadejo-icon';
import { cadejoStore } from '../arcade/cadejo-store';
import { drawBloquesIcon } from '../arcade/bloques-art';
import { bloquesStore } from '../arcade/bloques-store';
import { drawSoploIcon } from '../arcade/soplo-icon';
import { soploStore } from '../arcade/soplo-store';
import { drawLavaIcon, lavaStore, totalStars } from '../arcade/lava-icon';
import { drawChichaIcon } from '../arcade/chicha-icon';
import { chichaStore } from '../arcade/chicha-store';
import { drawBrujulaIcon } from '../arcade/brujula-icon';
import { brujulaStore } from '../arcade/brujula-store';
import { drawTuaniIcon } from '../arcade/tuani-icon';
import { tuaniStore } from '../arcade/tuani-store';
import { drawDiscoIcon } from '../arcade/disco-icon';
import { discoStore } from '../arcade/disco-store';
import { drawGuardaIcon } from '../arcade/guarda-icon';
import { guardaStore } from '../arcade/guarda-store';
import { useArcadeInput } from '../arcade/input';
import { arcadeStore, menuChoice } from '../arcade/store';
import { memoryStore } from '../store';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';
import { MENU_THEME, composeSong } from '../music';
import { abrirJuego, cargarCartucho, cartuchoDe } from '../cartuchos';

/** Mitosis' icon: a few pieces stacked in a corner of the dish. */
const drawMitosisIcon = () => {
    const p = createPixels(40, 40);
    const cells: [number, number, number][] = [
        [0, 3, 0], [1, 3, 0], [2, 3, 0], [3, 3, 0],
        [0, 2, 4], [1, 2, 4], [1, 1, 4], [2, 1, 4],
        [3, 2, 2], [2, 2, 2], [3, 1, 2], [3, 0, 2],
    ];
    for (const [x, y, c] of cells) blitPixels(p, drawCellBlock(c), x * 10, y * 10);
    return p;
};

const GAMES = [
    { scene: 'Title', name: 'Linfocito', blurb: 'Encoge virus a disparos y absórbelos', color: '#e8f6ff' },
    { scene: 'Mitosis', name: 'Mitosis', blurb: 'Encaja las células y completa filas de tejido', color: '#8cff8c' },
    { scene: 'Tanquetas', name: 'Tanquetas', blurb: 'Defiende el nacatamal de las oleadas de tanques', color: '#ffd43b' },
    { scene: 'Robanavidad', name: 'Robanavidad', blurb: 'Persigue a Santa en bici y roba sus regalos', color: '#ff6b6b' },
    { scene: 'Volcanazo', name: 'Volcanazo', blurb: 'Baja el Cerro Negro de León en tabla', color: '#ff8c1a' },
    { scene: 'Carreta', name: 'Carreta Nahualt', blurb: 'Huye de la carreta de la Muerte y escóndete', color: '#a0e0b0' },
    { scene: 'Comando', name: 'Comando Pitahaya', blurb: 'Corre y dispara contra la colmena de los Zánganos', color: '#2de2e6' },
    { scene: 'AlVuelo', name: 'Nacatamales al Vuelo', blurb: 'Inclina el teléfono y baja la comida voladora', color: '#b197fc' },
    { scene: 'SalCeniza', name: 'Sal y Ceniza', blurb: 'Derrite zombies con sal hasta el amanecer (3D)', color: '#c6ff4a' },
    { scene: 'Chocoyos', name: 'Chocoyos en Fila', blurb: 'Junta a los chocoyitos en fila y llévalos al nido', color: '#ff6fae' },
    { scene: 'Raya', name: 'Jocotes en Raya', blurb: 'Cuatro en raya contra la compu o contra un amigo', color: '#ff4d6d' },
    { scene: 'Toro', name: 'Toros Mecánicos', blurb: 'Aguanta en el toro mecánico de las fiestas', color: '#ff8a3c' },
    { scene: 'Fritanga', name: 'Fritanga Express', blurb: 'Cociná contra el reloj y que nadie se vaya con hambre', color: '#ff9a2e' },
    { scene: 'Ascensor', name: 'El último ascensor', blurb: 'Subí 50 pisos con el tiempo congelado', color: '#e8bc5a' },
    { scene: 'Correo', name: 'Correo Fantasma', blurb: 'Repartí cartas a los fantasmas y descubrí qué pasó', color: '#7fe3d4' },
    { scene: 'Eco', name: 'Eco', blurb: 'Soplá el caracol para ver, sin que te oigan', color: '#5ff2ff' },
    { scene: 'Cadejo', name: 'Noche de Cadejos', blurb: 'Corré del Cadejo Negro hasta que amanezca (3D)', color: '#ff5a3c' },
    { scene: 'Bloques', name: 'Bloques del Mercado', blurb: 'Acomodá sacos y cajas y despachá los pedidos', color: '#ffb4a2' },
    { scene: 'Soplo', name: 'Sopla el Barrilete', blurb: 'Soplá al micrófono y subí el barrilete en la feria', color: '#ff5fa2' },
    { scene: 'Lava', name: 'Laberinto de Lava', blurb: 'Inclina el teléfono y rueda a Obsi por el Masaya', color: '#5dffa0' },
    { scene: 'Chicha', name: 'Agitá la Chicha', blurb: 'Agitá el teléfono al son de la marimba', color: '#ff8fd0' },
    { scene: 'Brujula', name: 'Brújula del Corsario', blurb: 'Girá con el teléfono y buscá cofres en el lago', color: '#38d9a9' },
    { scene: 'Tuani', name: 'Copa Tuani', blurb: 'Carreras de karts: derrapá, reventá piñatas y ganá (3D)', color: '#ffd040' },
    { scene: 'Disco', name: 'Disco de Tortilla', blurb: 'Hockey de mesa con una tortilla, para dos', color: '#ff9a50' },
    { scene: 'Guardabarranco', name: 'Guardabarranco', blurb: 'Vuelo de un toque: llevá a Chepito hasta el nido', color: '#4ef0f0' },
] as const;

export const Menu = () => {
    marcarJuego(null);
    useScreenLook();
    useScreenOffset(MENU_PAD);
    const actions = useActions();
    const keys = useKeyboard();
    const scene = useScene();
    const input = useArcadeInput();
    const tex = makeTextures();
    useBackgroundMusic(composeSong(MENU_THEME, 5));
    const blip = useSound({ sfx: { preset: 'coin', pitch: 2.2, seed: 11, volume: 0.3 } });
    const go = useSound({ sfx: { preset: 'jump', pitch: 1.2, seed: 4, volume: 0.4 } });

    createSprite({ texture: createPixelTexture(drawDish(SCREEN_W, SCREEN_H, 7), { key: 'menu-bg' }), anchor: { x: 0, y: 0 }, transform: { y: -MENU_PAD } });
    createText({ text: 'QUESILLO', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2 + 2, y: 12 }, tint: '#3a1030' });
    const title = createText({ text: 'QUESILLO', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 10 }, tint: '#ffd43b' });
    createText({ text: 'console  ·  elige un juego', anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 38 }, tint: '#a8c8dc' });

    const icons = [
        { texture: tex.tcell, scale: 2 },
        { texture: createPixelTexture(drawMitosisIcon(), { key: 'menu-mitosis' }), scale: 1 },
        { texture: createPixelTexture(drawTank(TANK_LOOKS.player, 0), { key: 'menu-tank' }), scale: 2 },
        { texture: createPixelTexture(drawBikeSide(0), { key: 'menu-bike' }), scale: 1 },
        { texture: createPixelTexture(drawVolcano(1), { key: 'menu-volcano' }), scale: 0.3 },
        { texture: createPixelTexture(drawCarreta(0), { key: 'menu-carreta' }), scale: 0.75 },
        { texture: createPixelTexture(drawHero(1, 'run0', 0), { key: 'menu-comando' }), scale: 1.7 },
        { texture: createPixelTexture(drawFood('nacatamal', 0), { key: 'menu-alvuelo' }), scale: 1.6 },
        { texture: createPixelTexture(drawCenizaIcon(), { key: 'menu-salceniza' }), scale: 2.2 },
        { texture: createPixelTexture(drawChocoyosIcon(), { key: 'menu-chocoyos' }), scale: 1.25 },
        { texture: createPixelTexture(drawRayaIcon(), { key: 'menu-raya' }), scale: 0.95 },
        { texture: createPixelTexture(drawToroIcon(), { key: 'menu-toro' }), scale: 0.95 },
        { texture: createPixelTexture(drawFritangaIcon(), { key: 'menu-fritanga' }), scale: 1 },
        { texture: createPixelTexture(drawAscensorIcon(), { key: 'menu-ascensor' }), scale: 1 },
        { texture: createPixelTexture(drawCorreoIcon(), { key: 'menu-correo' }), scale: 0.95 },
        { texture: createPixelTexture(drawEcoIcon(), { key: 'menu-eco' }), scale: 1 },
        { texture: createPixelTexture(drawCadejoIcon(), { key: 'menu-cadejo' }), scale: 1 },
        { texture: createPixelTexture(drawBloquesIcon(), { key: 'menu-bloques' }), scale: 0.9 },
        { texture: createPixelTexture(drawSoploIcon(), { key: 'menu-soplo' }), scale: 1 },
        { texture: createPixelTexture(drawLavaIcon(), { key: 'menu-lava' }), scale: 0.95 },
        { texture: createPixelTexture(drawChichaIcon(), { key: 'menu-chicha' }), scale: 1 },
        { texture: createPixelTexture(drawBrujulaIcon(), { key: 'menu-brujula' }), scale: 0.95 },
        { texture: createPixelTexture(drawTuaniIcon(), { key: 'menu-tuani' }), scale: 1 },
        { texture: createPixelTexture(drawDiscoIcon(), { key: 'menu-disco' }), scale: 1 },
        { texture: createPixelTexture(drawGuardaIcon(), { key: 'menu-guardabarranco' }), scale: 1 },
    ];
    // a carousel: one game at a time in the middle, its neighbours peeking in at the sides
    const CW = 132;
    const CH = 92;
    const CY = 98;
    const STEP = 150;
    const cards = GAMES.map((g, i) => {
        const frame = createSprite({ width: CW, height: CH, tint: g.color });
        const inside = createSprite({ width: CW - 8, height: CH - 8, tint: '#1a1428' });
        const icon = createSprite({ texture: icons[i]!.texture });
        return { frame, inside, icon, scale: icons[i]!.scale * 1.6 };
    });
    const base = createSprite({ texture: createPixelTexture(drawNacatamal(false), { key: 'menu-nacatamal' }) });
    const arrows = ['◀', '▶'].map((t, i) => createText({ text: t, anchor: { x: 0.5, y: 0.5 }, transform: { x: SCREEN_W / 2 + (i ? 1 : -1) * (CW / 2 + 14), y: CY }, tint: '#ffd43b', zIndex: 5 }));
    const dots = GAMES.map((_, i) => createSprite({ width: 4, height: 4, transform: { x: SCREEN_W / 2 + (i - (GAMES.length - 1) / 2) * 10, y: 150 }, tint: '#4a4460' }));
    const name = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 157 }, tint: '#ffffff' });
    const blurb = createText({ text: '', style: { maxWidth: SCREEN_W - 24, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 176 }, tint: '#ffffff', font: 'nacatamalon:thin' });
    const best = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: SCREEN_W / 2, y: 188 }, tint: '#fff070', font: 'nacatamalon:thin' });
    const press = createText({ text: MOBILE ? '◀ ▶ elegir   ·   A: jugar' : '◀ ▶ elegir   ·   Enter: jugar', anchor: { x: 0, y: 0 }, transform: { x: 6, y: 205 }, tint: '#a8c8dc', font: 'nacatamalon:thin' });

    createText({ text: 'powered by: NacatamalOn', anchor: { x: 1, y: 0 }, transform: { x: SCREEN_W - 6, y: 205 }, tint: '#6a6080', font: 'nacatamalon:thin' });

    let sel = menuChoice.index;
    let target = sel; // keeps counting past the ends, so the carousel always turns the short way
    let view = sel;
    let leaving = 0;
    const show = () => {
        name.text = GAMES[sel]!.name;
        name.tint = getColor(GAMES[sel]!.color);
        blurb.text = GAMES[sel]!.blurb;
        best.text =
            GAMES[sel]!.scene === 'Soplo'
                ? 'Récord: ' + (soploStore.state.record || '-') + '   ·   Tardes: ' + soploStore.state.tardes + '/4   ·   Vuelo libre: ' + (soploStore.state.libre ? soploStore.state.libre + ' m' : '-')
                : sel === 0
                ? 'Mejor nivel: ' + (memoryStore.state.bestLevel || '-')
                : sel === 1
                  ? 'Récord: ' + (arcadeStore.state.mitosis || '-')
                  : sel === 2
                    ? 'Récord: ' + (arcadeStore.state.tanquetas || '-') + '   ·   Nivel: ' + (arcadeStore.state.tanquetasLevel || '-')
                    : sel === 3
                      ? 'Récord: ' + (arcadeStore.state.robanavidad || '-') + ' regalos' + (arcadeStore.state.robanavidadStage > 3 ? '   ·   ¡Historia completa!' : '')
                      : sel === 4
                        ? 'Récord: ' + (arcadeStore.state.volcanazo || '-') + '   ·   Obsidianas: ' + arcadeStore.state.obsidianas
                        : sel === 5
                          ? 'Pueblos superados: ' + arcadeStore.state.carretaStage + '/3' + (arcadeStore.state.carreta ? '   ·   ¡Leyenda vencida!' : '')
                          : sel === 6
                            ? 'Récord: ' + (arcadeStore.state.comando || '-') + '   ·   Misiones: ' + arcadeStore.state.comandoStage + '/3'
                            : sel === 7
                              ? 'Récord: ' + (arcadeStore.state.alvuelo || '-') + '   ·   Mejor ronda: ' + (arcadeStore.state.alvueloRonda || '-')
                              : sel === 8
                                ? 'Zombies derretidos: ' + (arcadeStore.state.salceniza || '-')
                                : sel === 9
                                  ? 'Récord: ' + (arcadeStore.state.chocoyos || '-') + '   ·   Etapas: ' + arcadeStore.state.chocoyosEtapa + '/5'
                                  : sel === 10
                                    ? 'Victorias: ' + (arcadeStore.state.raya || '-') + '   ·   Rivales vencidos: ' + arcadeStore.state.rayaNivel + '/4'
                                    : sel === 11
                                      ? 'Récord: ' + (arcadeStore.state.toro || '-') + '   ·   Velocidad domada: ' + (arcadeStore.state.toroVel || '-') + '/10'
                                      : sel === 12
                                        ? 'Récord: ' + (fritangaStore.state.record ? 'C$' + fritangaStore.state.record : '-') + '   ·   Noches: ' + fritangaStore.state.noches + '/5'
                                        : sel === 13
                                          ? 'Mejor piso: ' + (ascensorStore.state.record || '-') + '/50' + (ascensorStore.state.final ? '   ·   ¡Reloj con cuerda!' : '')
                                          : sel === 14
                                            ? 'Cartas: ' + correoStore.state.cartas + '/9   ·   Noches: ' + correoStore.state.noches + '/4' + (correoStore.state.noches >= 4 ? '   ·   ¡Misterio resuelto!' : '')
                                            : sel === 15
                                              ? 'Récord: ' + (ecoStore.state.record || '-') + '   ·   Cuevas: ' + ecoStore.state.cuevas + '/5'
                                              : sel === 16
                                                ? 'Récord: ' + (cadejoStore.state.record || '-') + '   ·   Más lejos: ' + (cadejoStore.state.metros ? cadejoStore.state.metros + ' m' : '-') + '   ·   Noches: ' + cadejoStore.state.noches
                                                : GAMES[sel]!.scene === 'Bloques'
                                                  ? 'Récord: ' + (bloquesStore.state.record ? 'C$ ' + bloquesStore.state.record : '-') + '   ·   Pedidos: ' + (bloquesStore.state.pedidos || '-')
                                                  : GAMES[sel]!.scene === 'Lava'
                                                    ? 'Estrellas: ' + totalStars() + '/36   ·   Laberintos: ' + Math.min(12, lavaStore.state.abiertos) + '/12'
                                                    : GAMES[sel]!.scene === 'Chicha'
                                                      ? 'Récord: ' + (chichaStore.state.record || '-') + '   ·   Tandas: ' + chichaStore.state.tandas + '/5' + (chichaStore.state.sinFin ? '   ·   Sin fin: ' + chichaStore.state.sinFin : '')
                                                      : GAMES[sel]!.scene === 'Tuani'
                                                        ? 'Copas: ' + tuaniStore.state.copas.reduce((a, b) => a + b, 0) + '   ·   Victorias: ' + (tuaniStore.state.victorias || '-')
                                                        : GAMES[sel]!.scene === 'Disco'
                                                          ? 'Rivales vencidos: ' + discoStore.state.vencidos.filter(Boolean).length + '/3   ·   Partidas: ' + (discoStore.state.partidas || '-')
                                                        : GAMES[sel]!.scene === 'Guardabarranco'
                                                          ? 'Récord: ' + (guardaStore.state.record || '-') + '   ·   Ruta: ' + guardaStore.state.medallas.filter((x) => x > 0).length + '/8   ·   Oros: ' + guardaStore.state.medallas.filter((x) => x >= 3).length
                                                        : 'Récord: ' + (brujulaStore.state.record || '-') + '   ·   Islas: ' + brujulaStore.state.etapas + '/5' + (brujulaStore.state.etapas >= 5 ? '   ·   ¡Campana encontrada!' : '');
        dots.forEach((d, i) => (d.tint = getColor(i === sel ? GAMES[sel]!.color : '#4a4460')));
    };
    show();

    const n = GAMES.length;
    useUpdate((delta, time) => {
        input.poll();
        title.tint = getColor(Math.sin(time * 3) > 0.92 ? '#ffffff' : '#ffd43b');
        view += (target - view) * Math.min(1, delta * 10);
        cards.forEach((c, i) => {
            // where this card sits relative to the middle, wrapped around
            let slot = (((i - view) % n) + n) % n;
            if (slot > n / 2) slot -= n;
            const away = Math.min(1, Math.abs(slot));
            const k = 1 - away * 0.35;
            const x = SCREEN_W / 2 + slot * STEP;
            const bob = away < 0.1 ? Math.sin(time * 4) * 1.5 : 0;
            const on = Math.abs(slot) < 1.6;
            for (const sp of [c.frame, c.inside, c.icon]) {
                sp.visible = on;
                sp.transform.x = x;
                sp.zIndex = away < 0.5 ? 3 : 1;
            }
            c.frame.transform.y = c.inside.transform.y = CY + bob;
            c.frame.transform.scaleX = c.frame.transform.scaleY = k;
            c.inside.transform.scaleX = c.inside.transform.scaleY = k;
            c.icon.transform.y = CY + bob + (away < 0.1 ? Math.sin(time * 6) * 2 : 0);
            c.icon.transform.scaleX = c.icon.transform.scaleY = c.scale * k;
            c.icon.zIndex = away < 0.5 ? 4 : 2;
            c.frame.tint = getColor(away < 0.5 ? GAMES[i]!.color : '#3a3450');
            c.icon.tint = getColor(away < 0.5 ? '#ffffff' : '#6a6080');
            if (i === 2) {
                base.visible = on;
                base.transform.x = x + 26 * k;
                base.transform.y = CY + bob + 14 * k;
                base.transform.scaleX = base.transform.scaleY = 1.6 * k;
                base.tint = c.icon.tint;
                base.zIndex = c.icon.zIndex + 1;
            }
        });
        arrows.forEach((a, i) => (a.transform.x = SCREEN_W / 2 + (i ? 1 : -1) * (CW / 2 + 12 + Math.max(0, Math.sin(time * 5)) * 2)));
        press.visible = leaving > 0 || Math.floor(time * 2) % 2 === 0;
        if (leaving > 0) {
            leaving -= delta;
            if (leaving <= 0) abrirJuego(scene, GAMES[sel]!.scene, { nombre: GAMES[sel]!.name, color: GAMES[sel]!.color });
            return;
        }
        const step = (input.pressed('right') || input.pressed('down') ? 1 : 0) - (input.pressed('left') || input.pressed('up') ? 1 : 0);
        if (step) {
            target += step;
            sel = ((target % n) + n) % n;
            menuChoice.index = sel;
            blip.play();
            show();
        }
        if (actions.justPressed('fire') || actions.justPressed('pause') || keys.justPressed('Enter')) {
            go.play();
            leaving = 0.25;
            // start downloading the game now: often it has arrived before the menu is gone
            const id = cartuchoDe(GAMES[sel]!.scene);
            if (id) cargarCartucho(id).catch(() => {});
        }
    });
    return createScene();
};
