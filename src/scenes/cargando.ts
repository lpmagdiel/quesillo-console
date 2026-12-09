// The loading screen between the menu and a game: a cartridge going in and a bar that fills as
// the game's code downloads. Once the game has arrived it changes to it.
import { createScene, createSprite, createText, getColor, useActions, useKeyboard, useScene, useUpdate } from 'nacatamalon';
import { createPixelTexture } from 'nacatamalon/pixels';
import { MENU_PAD, SCREEN_H, SCREEN_W } from '../screen';
import { drawDish } from '../arcade/art';
import { avance, cargarCartucho, estaListo } from '../cartuchos';
import type { TCartuchoId, TPortada } from '../cartuchos';
import { useScreenLook, useScreenOffset } from './look';

export type TCargandoProps = TPortada & { id: TCartuchoId; escena: string; props?: Record<string, unknown> };

/** Blocks in the bar, like the old consoles' loading bars. */
const BLOQUES = 20;
const BW = 9;
const GAP = 2;

export const Cargando = (p: object) => {
    const { id, escena, props, nombre = '', color = '#ffd43b' } = p as TCargandoProps;
    useScreenLook();
    useScreenOffset(MENU_PAD);
    const scene = useScene();
    const actions = useActions();
    const keys = useKeyboard();
    const tinte = getColor(color);

    createSprite({ texture: createPixelTexture(drawDish(SCREEN_W, SCREEN_H, 7), { key: 'menu-bg' }), anchor: { x: 0, y: 0 }, transform: { y: -MENU_PAD } });

    const cx = SCREEN_W / 2;
    // the cartridge, sliding down into the console
    const cart = createSprite({ width: 56, height: 46, tint: '#4a4460', transform: { x: cx, y: 70 } });
    const label = createSprite({ width: 44, height: 24, tint: color, transform: { x: cx, y: 66 } });
    const ranuras = [0, 1, 2, 3, 4].map((i) => createSprite({ width: 4, height: 6, tint: '#2c283c', transform: { x: cx - 16 + i * 8, y: 88 } }));
    createSprite({ width: 96, height: 6, tint: '#2c283c', transform: { x: cx, y: 96 }, zIndex: 2 });

    createText({ text: nombre, style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: cx, y: 110 }, tint: color });
    const estado = createText({ text: 'Cargando cartucho', anchor: { x: 0.5, y: 0 }, transform: { x: cx, y: 130 }, tint: '#a8c8dc' });

    // the bar: a dark frame and blocks that light up one by one
    const ancho = BLOQUES * (BW + GAP) + GAP;
    const by = 152;
    createSprite({ width: ancho + 4, height: 14, tint: '#a8c8dc', transform: { x: cx, y: by } });
    createSprite({ width: ancho, height: 10, tint: '#1a1428', transform: { x: cx, y: by } });
    const bloques = Array.from({ length: BLOQUES }, (_, i) =>
        createSprite({ width: BW, height: 6, tint: '#2c283c', transform: { x: cx - ancho / 2 + GAP + BW / 2 + i * (BW + GAP), y: by } }),
    );
    const pct = createText({ text: '0%', anchor: { x: 0.5, y: 0 }, transform: { x: cx, y: 164 }, tint: '#ffffff', font: 'nacatamalon:thin' });
    const ayuda = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: cx, y: 186 }, tint: '#fff070', font: 'nacatamalon:thin' });

    let fallo = false;
    const empezar = () => {
        fallo = false;
        estado.text = 'Cargando cartucho';
        estado.tint = getColor('#a8c8dc');
        ayuda.text = '';
        cargarCartucho(id).catch(() => {
            fallo = true;
            estado.text = 'No se pudo cargar el juego';
            estado.tint = getColor('#ff6b6b');
            ayuda.text = 'A: reintentar   ·   B: volver al menú';
        });
    };
    empezar();

    let visto = 0; // what the bar shows: it catches up with the real progress, never jumps back
    let lleno = 0; // time spent full, so the last blocks are seen before the game starts
    useUpdate((delta, time) => {
        const real = avance[id] ?? 0;
        visto = Math.max(visto, visto + (real - visto) * Math.min(1, delta * 12));
        if (real >= 1 && visto > 0.98) visto = 1;
        const on = Math.round(visto * BLOQUES);
        bloques.forEach((b, i) => {
            const brillo = i === on - 1 && visto < 1 && Math.sin(time * 18) > 0;
            b.tint = i < on ? (brillo ? getColor('#ffffff') : tinte) : getColor('#2c283c');
        });
        pct.text = Math.floor(visto * 100) + '%';
        // the cartridge slides in as it loads
        const y = 64 + visto * 14;
        cart.transform.y = y + 4;
        label.transform.y = y;
        ranuras.forEach((r) => (r.transform.y = y + 22));
        if (!fallo) estado.text = 'Cargando cartucho' + '.'.repeat(Math.floor(time * 3) % 4);

        if (fallo) {
            if (actions.justPressed('fire') || keys.justPressed('Enter')) empezar();
            else if (actions.justPressed('dash') || keys.justPressed('Escape')) scene.change('Menu');
            return;
        }
        if (visto >= 1 && estaListo(id)) {
            lleno += delta;
            if (lleno > 0.2) scene.change(escena, props ? { props } : undefined);
        }
    });
    return createScene();
};
