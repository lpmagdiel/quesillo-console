// CARRETA NAHUALT: after the Nicaraguan legend of the death cart that roams the streets at
// midnight. Top-down, the camera follows Chema through a town of colonial houses at night while
// the cart hunts him down the streets. Grab the Joyita bottles from the drunks asleep on the
// pavement and throw them to slow it, and find the one house with its door open to hide in.
// Three towns (Sutiaba, Masaya, Granada) with story panels in between.
import { createScene, createSprite, createText, destroy, getColor, useActions, useKeyboard, useScene, useSound, useSpawn, useUpdate } from 'nacatamalon';
import type { TGameObject, TSprite, TText, TTexture } from 'nacatamalon';
import { blitPixels, createPixelTexture, createPixels, fillCircle, fillPolygon, fillRect, outlinePixels, setPixel } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { MOBILE, joystick } from '../layout';
import { MENU_PAD, SCREEN_H, SCREEN_W } from '../screen';
import {
    drawAbuela, drawBottle, drawCarreta, drawChema, drawChemaFace, drawDark, drawDoor, drawDrunk, drawGlow, drawLamp, drawMuerte, drawNightStreet, drawSenora, drawTio,
} from '../arcade/cart-art';
import { useArcadeInput } from '../arcade/input';
import { arcadeStore } from '../arcade/store';
import { createRng } from '../world/map';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';
import { CARRETA_THEME, composeSong } from '../music';

const W = SCREEN_W;
const TOP = -MENU_PAD;
const BOTTOM = 216 + MENU_PAD;
const VH = BOTTOM - TOP;
const TS = 16;
const STREET = 0;
const ROOF = 1;
const GRASS = 2;
const TREE = 3;
const CHURCH = 4;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Darkens (k < 1) or lightens (k > 1) a #rrggbb colour. */
const shade = (hex: string, k: number) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    return '#' + c.map((x) => Math.max(0, Math.min(255, Math.round(k > 1 ? x + (255 - x) * (k - 1) : x * k))).toString(16).padStart(2, '0')).join('');
};
const solid = (t: number) => t === ROOF || t === TREE || t === CHURCH;
const MAX_BOTTLES = 5;

type TLevel = { name: string; nx: number; ny: number; speed: number; drunks: number; church: boolean };
const LEVELS: TLevel[] = [
    { name: 'Sutiaba, León', nx: 4, ny: 3, speed: 50, drunks: 6, church: false },
    { name: 'Masaya', nx: 5, ny: 4, speed: 56, drunks: 7, church: false },
    { name: 'Granada', nx: 6, ny: 4, speed: 62, drunks: 8, church: true },
];

type TDoorSpot = { x: number; y: number; face: 1 | -1; tx: number; ty: number; church: boolean };
type TTown = { w: number; h: number; tiles: Uint8Array; doors: TDoorSpot[]; lamps: { x: number; y: number }[]; start: { x: number; y: number } };

const ROOFS = ['#7a3226', '#8a4030', '#6e2e2e', '#7a4a30', '#5a3a3a'];
const WALLS = ['#c8a07a', '#8ab0a0', '#d8c080', '#b88aa0', '#a0b0d0', '#d8a0a0'];

/** A town: streets two tiles wide between blocks of houses, a plaza, lamps at the corners. */
const buildTown = (lv: TLevel, seed: number): TTown & { paint: TPixels } => {
    const rng = createRng(seed);
    const segX: { street: boolean; from: number; len: number }[] = [];
    const segY: { street: boolean; from: number; len: number }[] = [];
    const lay = (n: number, segs: typeof segX, lo: number, hi: number) => {
        let at = 1;
        for (let i = 0; i < n; i++) {
            segs.push({ street: true, from: at, len: 2 });
            at += 2;
            const len = Math.floor(rng.range(lo, hi + 1));
            segs.push({ street: false, from: at, len });
            at += len;
        }
        segs.push({ street: true, from: at, len: 2 });
        return at + 3;
    };
    const w = lay(lv.nx, segX, 5, 7);
    const h = lay(lv.ny, segY, 4, 5);
    const tiles = new Uint8Array(w * h).fill(STREET);
    const set = (x: number, y: number, v: number) => (tiles[y * w + x] = v);
    for (let x = 0; x < w; x++) {
        set(x, 0, TREE);
        set(x, h - 1, TREE);
    }
    for (let y = 0; y < h; y++) {
        set(0, y, TREE);
        set(w - 1, y, TREE);
    }
    const blocksX = segX.filter((s) => !s.street);
    const blocksY = segY.filter((s) => !s.street);
    const plaza = { bx: Math.floor(blocksX.length / 2), by: Math.floor(blocksY.length / 2) };
    const houses: { x0: number; y0: number; x1: number; y1: number; face: 1 | -1; color: number }[] = [];
    const doors: TDoorSpot[] = [];
    blocksY.forEach((by, j) =>
        blocksX.forEach((bx, i) => {
            if (i === plaza.bx && j === plaza.by) {
                for (let y = by.from; y < by.from + by.len; y++) for (let x = bx.from; x < bx.from + bx.len; x++) set(x, y, GRASS);
                for (const [x, y] of [[bx.from, by.from], [bx.from + bx.len - 1, by.from], [bx.from, by.from + by.len - 1], [bx.from + bx.len - 1, by.from + by.len - 1]]) set(x!, y!, TREE);
                if (lv.church) {
                    const cx0 = bx.from + 1;
                    const cx1 = bx.from + bx.len - 2;
                    for (let y = by.from; y < by.from + by.len - 1; y++) for (let x = cx0; x <= cx1; x++) set(x, y, CHURCH);
                    const tx = Math.floor((cx0 + cx1) / 2);
                    const ty = by.from + by.len - 2;
                    doors.push({ x: (tx + 0.5) * TS, y: (ty + 1) * TS - 2, face: 1, tx, ty, church: true });
                }
                return;
            }
            const topRows = Math.floor(by.len / 2);
            for (const [y0, y1, face] of [[by.from, by.from + topRows - 1, -1], [by.from + topRows, by.from + by.len - 1, 1]] as [number, number, 1 | -1][]) {
                let x = bx.from;
                while (x < bx.from + bx.len) {
                    let hw = rng.next() < 0.5 ? 2 : 3;
                    if (bx.from + bx.len - (x + hw) < 2) hw = bx.from + bx.len - x;
                    const house = { x0: x, y0, x1: x + hw - 1, y1, face, color: Math.floor(rng.next() * 100) };
                    houses.push(house);
                    for (let yy = y0; yy <= y1; yy++) for (let xx = x; xx < x + hw; xx++) set(xx, yy, ROOF);
                    const tx = x + Math.floor((hw - 1) / 2);
                    doors.push({ x: (tx + (hw % 2 ? 0.5 : 1)) * TS, y: face < 0 ? y0 * TS + 2 : (y1 + 1) * TS - 2, face, tx, ty: face < 0 ? y0 : y1, church: false });
                    x += hw;
                }
            }
        }),
    );
    const lamps: { x: number; y: number }[] = [];
    segX.filter((s) => s.street).forEach((sx, i) =>
        segY.filter((s) => s.street).forEach((sy, j) => {
            if ((i + j) % 2 === 0) lamps.push({ x: (sx.from + 1) * TS, y: (sy.from + 1) * TS });
        }),
    );

    // paint it, in the Linfocito way: few colours, ordered dither, dark outlines, a lit edge
    const p = createPixels(w * TS, h * TS, '#241f3a');
    const solidT = (x: number, y: number) => x < 0 || y < 0 || x >= w || y >= h || solid(tiles[y * w + x]!);
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const t = tiles[y * w + x]!;
            const px = x * TS;
            const py = y * TS;
            if (t === STREET) {
                // cobbles: a staggered grid of stones with a light top and a dark joint
                for (let yy = 0; yy < TS; yy++)
                    for (let xx = 0; xx < TS; xx++) {
                        const sx = (xx + (Math.floor(yy / 8) % 2) * 4) % 8;
                        const sy = yy % 8;
                        let c = '#28223f';
                        if (sx === 0 || sy === 7) c = (x * 7 + y * 3 + xx + yy) % 3 ? '#231e38' : '#28223f';
                        else if (sy === 1 && sx === 2 && (x + y + xx) % 3 === 0) c = '#3a3458';
                        // the shadow the houses cast on the street, dithered
                        const sh = (solidT(x - 1, y) ? Math.max(0, 1 - xx / 5) : 0) + (solidT(x, y - 1) ? Math.max(0, 1 - yy / 6) : 0);
                        if (sh > 0 && BAYER[(yy & 3) * 4 + (xx & 3)]! / 16 < sh * 0.9) c = '#15111f';
                        setPixel(p, px + xx, py + yy, c);
                    }
            } else if (t === GRASS || t === TREE) {
                for (let yy = 0; yy < TS; yy++)
                    for (let xx = 0; xx < TS; xx++) setPixel(p, px + xx, py + yy, BAYER[(yy & 3) * 4 + (xx & 3)]! / 16 < 0.25 ? '#24402e' : '#1a3024');
                for (let k = 0; k < 3; k++) {
                    const gx = px + Math.floor(rng.next() * 14) + 1;
                    const gy = py + Math.floor(rng.next() * 14) + 1;
                    setPixel(p, gx, gy, '#3a6a44');
                    setPixel(p, gx, gy + 1, '#2a5034');
                }
            } else if (t === CHURCH) fillRect(p, px, py, TS, TS, '#d8ccaa');
        }
    // trees: round canopies with an outline, three tones and a glint
    const tree = createPixels(18, 18);
    fillCircle(tree, 9, 9, 8, '#14301e');
    fillCircle(tree, 8, 8, 6, '#24502e');
    fillCircle(tree, 6, 6, 3, '#3a7a44');
    setPixel(tree, 5, 5, '#6ab070');
    const treeO = outlinePixels(tree, '#0b0710');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (tiles[y * w + x] === TREE) blitPixels(p, treeO, x * TS - 1, y * TS - 1);
    for (const hs of houses) {
        const x0 = hs.x0 * TS;
        const y0 = hs.y0 * TS;
        const ww = (hs.x1 - hs.x0 + 1) * TS;
        const hh = (hs.y1 - hs.y0 + 1) * TS;
        const roof = ROOFS[hs.color % ROOFS.length]!;
        const ridge = Math.floor(hh / 2);
        // clay tiles: rows of half-round tiles, lit on the upper slope, shadowed on the lower one
        for (let yy = 0; yy < hh; yy++)
            for (let xx = 0; xx < ww; xx++) {
                const lower = yy >= ridge;
                const col = xx % 4;
                let c = lower ? shade(roof, 0.75) : roof;
                if (col === 0) c = shade(roof, lower ? 0.5 : 0.62);
                else if (col === 1) c = lower ? roof : shade(roof, 1.25);
                if ((yy + (lower ? 0 : 2)) % 6 === 0) c = shade(roof, 0.55);
                setPixel(p, x0 + xx, y0 + yy, c);
            }
        fillRect(p, x0, y0 + ridge - 1, ww, 2, shade(roof, 1.35));
        // the front wall on the street side, lit at the top, a window with bars
        const wall = WALLS[hs.color % WALLS.length]!;
        const wy = hs.face < 0 ? y0 : y0 + hh - 5;
        fillRect(p, x0, wy, ww, 5, wall);
        fillRect(p, x0, wy + (hs.face < 0 ? 4 : 0), ww, 1, shade(wall, hs.face < 0 ? 0.7 : 1.2));
        if (ww >= 48) {
            fillRect(p, x0 + 4, wy + 1, 6, 3, '#2a2440');
            setPixel(p, x0 + 6, wy + 2, '#0b0710');
            setPixel(p, x0 + 8, wy + 2, '#0b0710');
        }
        // the outline that every Linfocito shape has
        fillRect(p, x0, y0, ww, 1, '#0b0710');
        fillRect(p, x0, y0 + hh - 1, ww, 1, '#0b0710');
        fillRect(p, x0, y0, 1, hh, '#0b0710');
        fillRect(p, x0 + ww - 1, y0, 1, hh, '#0b0710');
    }
    // the church: whitewashed, a shaded right side, an outline
    const ct = [] as number[][];
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (tiles[y * w + x] === CHURCH) ct.push([x, y]);
    if (ct.length) {
        const xs = ct.map((c) => c[0]!);
        const ys = ct.map((c) => c[1]!);
        const cx0 = Math.min(...xs) * TS;
        const cy0 = Math.min(...ys) * TS;
        const cw = (Math.max(...xs) + 1) * TS - cx0;
        const chh = (Math.max(...ys) + 1) * TS - cy0;
        fillRect(p, cx0, cy0, cw, chh, '#d8ccaa');
        fillRect(p, cx0 + cw - 8, cy0, 8, chh, '#b0a484');
        fillRect(p, cx0, cy0, 3, chh, '#f0e8d0');
        for (let y = cy0 + 8; y < cy0 + chh; y += 8) fillRect(p, cx0 + 3, y, cw - 11, 1, '#c4b894');
        fillRect(p, cx0, cy0, cw, 1, '#0b0710');
        fillRect(p, cx0, cy0 + chh - 1, cw, 1, '#0b0710');
        fillRect(p, cx0, cy0, 1, chh, '#0b0710');
        fillRect(p, cx0 + cw - 1, cy0, 1, chh, '#0b0710');
    }
    const ch = doors.find((d) => d.church);
    if (ch) {
        fillRect(p, ch.x - 3, ch.y - 41, 6, 20, '#0b0710');
        fillRect(p, ch.x - 8, ch.y - 35, 16, 6, '#0b0710');
        fillRect(p, ch.x - 2, ch.y - 40, 4, 18, '#a08a5a');
        fillRect(p, ch.x - 7, ch.y - 34, 14, 4, '#a08a5a');
        fillRect(p, ch.x - 2, ch.y - 40, 1, 18, '#d8c088');
    }
    const start = { x: (segX[0]!.from + 1) * TS, y: (segY[0]!.from + 1) * TS };
    return { w, h, tiles, doors, lamps, start, paint: p };
};

// ---------- the story ----------

type TWho = 'chema' | 'abuela' | 'muerte' | 'senora' | 'tio';
type TPanel = { who?: TWho; church?: boolean; cart?: boolean; text: string };
const NAMES: Record<TWho, string> = { chema: 'Chema', abuela: 'Abuela Tula', muerte: '...', senora: 'Doña Mercedes', tio: 'Tío Juancho' };
const STORY: Record<'intro' | 'after1' | 'after2' | 'ending' | 'caught', TPanel[]> = {
    intro: [
        { text: 'Medianoche en Sutiaba, el barrio indígena de León. Chema vuelve tarde de las fiestas, con la guitarra al hombro y el sombrero ladeado.' },
        { who: 'abuela', text: 'Mijo, si a medianoche oís ruedas que crujen y cadenas que arrastran, no te asomés: es la Carreta Nahualt, que viene por las almas.' },
        { cart: true, text: 'Un rechinar de ruedas sin aceite. Olor a tierra de panteón. Dos bueyes flacos, puro hueso... y la Muerte arreando con su guadaña.' },
        { who: 'chema', text: '¡Ay, mamita! Todas las casas están cerradas... ¡tengo que encontrar una puerta abierta!' },
        { text: 'Muévete con la cruceta o el joystick y corre con B. Recoge la Joyita de los borrachos dormidos y lánzala con A para frenar la carreta. Busca la casa con la puerta abierta y la luz encendida.' },
    ],
    after1: [
        { who: 'senora', text: '¡Entrá rápido, muchacho, y cerrá! ...Ay, pero la carreta da vueltas hasta que canta el gallo. Aquí no estás seguro.' },
        { who: 'senora', text: 'Andate a Masaya, donde tu tío Juancho. Llevate esta estampita... y no mirés para atrás.' },
        { cart: true, text: 'Chema salió por el patio. Detrás, en la calle, las ruedas volvieron a crujir.' },
    ],
    after2: [
        { who: 'tio', text: '¡Chema! ¿La carreta? Esa no descansa. Solo hay un lugar donde no entra: la iglesia de Granada.' },
        { who: 'chema', text: '¿Granada? ¡Tío, eso queda lejísimos!' },
        { who: 'tio', text: 'Entonces corré, sobrino. El padre deja la puerta abierta toda la noche. Buscá la iglesia en la plaza.' },
    ],
    ending: [
        { church: true, text: 'Las campanas de Granada anunciaron el alba. La carreta se detuvo frente al atrio... y se deshizo en la neblina, rechinando hacia el lago.' },
        { who: 'abuela', text: '¿Ya ves que no era cuento, mijo?' },
        { who: 'chema', text: 'Nunca más vuelvo tarde de la fiesta, abuela... bueno, casi nunca.' },
    ],
    caught: [{ who: 'muerte', text: 'La carreta se detuvo a tu lado. Una mano huesuda te señaló... pero todavía no es tu hora. Corré otra vez.' }],
};

// ---------- pieces ----------

const Piece = ({ texture, z, blend }: { texture: TTexture; z: number; blend?: 'additive' }) => ({ sprite: createSprite({ texture, zIndex: z, ...(blend ? { blend } : {}) }) });
const Spark = ({ x, y, color }: { x: number; y: number; color: string }) => ({ sprite: createSprite({ width: 2, height: 2, tint: color, transform: { x, y }, zIndex: 30 }) });
const Zzz = ({ x, y }: { x: number; y: number }) => ({ label: createText({ text: 'z', transform: { x, y }, tint: '#a8c8ff', zIndex: 8, font: 'nacatamalon:thin' }) });

type TObj = { obj: TGameObject<{ sprite: TSprite }>; x: number; y: number };
type TDrunk = TObj & { bottle: boolean; zzz: TGameObject<{ label: TText }> };
type TFly = TObj & { vx: number; vy: number; life: number };
type TSpark = { obj: TGameObject<{ sprite: TSprite }>; x: number; y: number; vx: number; vy: number; life: number };

export const Carreta = () => {
    useScreenLook();
    useScreenOffset(MENU_PAD);
    const actions = useActions();
    const keys = useKeyboard();
    const scene = useScene();
    const input = useArcadeInput();
    const music = useBackgroundMusic(composeSong(CARRETA_THEME, 13));
    const sfx = {
        creak: useSound({ sfx: { preset: 'bat', pitch: 0.35, seed: 3, volume: 0.25 } }),
        grab: useSound({ sfx: { preset: 'coin', pitch: 0.9, seed: 5, volume: 0.35 } }),
        throw: useSound({ sfx: { preset: 'jump', pitch: 1.6, seed: 7, volume: 0.25 } }),
        glass: useSound({ sfx: { preset: 'hit', pitch: 2.4, seed: 2, volume: 0.35 } }),
        slow: useSound({ sfx: { preset: 'explosion', pitch: 1.4, seed: 4, volume: 0.3 } }),
        hurt: useSound({ sfx: { preset: 'hit', pitch: 0.5, seed: 9, volume: 0.25 } }),
        safe: useSound({ sfx: { preset: 'cheer', length: 1.6, volume: 0.35 } }),
        bark: useSound({ sfx: { preset: 'hit', pitch: 1.1, seed: 12, volume: 0.3 } }),
    };
    const makePiece = useSpawn(Piece, { name: 'Obj', parent: 'scene' });
    const makeSpark = useSpawn(Spark, { name: 'Spark', parent: 'scene' });
    const makeZzz = useSpawn(Zzz, { name: 'Zzz', parent: 'scene' });

    // every town is built and painted up front: textures can only be made in the scene body
    const towns = LEVELS.map((lv, i) => {
        const t = buildTown(lv, 9000 + i * 131 + Math.floor(Math.random() * 1000));
        return { ...t, texture: createPixelTexture(t.paint, { key: 'cn-town' + i + '-' + Math.random() }) };
    });
    const arrowPx = createPixels(12, 12);
    fillPolygon(arrowPx, [{ x: 11, y: 6 }, { x: 1, y: 1 }, { x: 4, y: 6 }, { x: 1, y: 11 }], '#ffd870');
    const tex = {
        chema: [0, 1].map((f) => createPixelTexture(drawChema(f), { key: 'cn-chema' + f })),
        cart: [0, 1].map((f) => createPixelTexture(drawCarreta(f), { key: 'cn-cart' + f })),
        drunk: [false, true].map((b) => createPixelTexture(drawDrunk(b), { key: 'cn-drunk' + b })),
        bottle: createPixelTexture(drawBottle(), { key: 'cn-bottle' }),
        door: [false, true].map((o) => createPixelTexture(drawDoor(o), { key: 'cn-door' + o })),
        glow: createPixelTexture(drawGlow(40), { key: 'cn-glow40' }),
        glowBig: createPixelTexture(drawGlow(60), { key: 'cn-glow60' }),
        lamp: createPixelTexture(drawLamp(), { key: 'cn-lamp' }),
        dark: createPixelTexture(drawDark(W * 2, VH * 2, 46), { key: 'cn-dark' + VH }),
        arrow: createPixelTexture(arrowPx, { key: 'cn-arrow' }),
        street: [false, true].map((c) => createPixelTexture(drawNightStreet(c), { key: 'cn-street' + c })),
        faces: {
            chema: [false, true].map((t) => createPixelTexture(drawChemaFace(t), { key: 'cn-f-chema' + t })),
            abuela: [false, true].map((t) => createPixelTexture(drawAbuela(t), { key: 'cn-f-abuela' + t })),
            muerte: [false, true].map((t) => createPixelTexture(drawMuerte(t), { key: 'cn-f-muerte' + t })),
            senora: [false, true].map((t) => createPixelTexture(drawSenora(t), { key: 'cn-f-senora' + t })),
            tio: [false, true].map((t) => createPixelTexture(drawTio(t), { key: 'cn-f-tio' + t })),
        } as Record<TWho, TTexture[]>,
    };

    // ---------- the world ----------
    const map = createSprite({ texture: towns[0]!.texture, anchor: { x: 0, y: 0 }, zIndex: -10 });
    const player = createSprite({ texture: tex.chema[0]!, zIndex: 6 });
    const playerGlow = createSprite({ texture: tex.glow, tint: 'rgba(150,170,255,0.5)', blend: 'additive', zIndex: 22 });
    const cart = createSprite({ texture: tex.cart[0]!, zIndex: 5, visible: false });
    const cartGlow = createSprite({ texture: tex.glow, tint: 'rgba(120,255,160,0.35)', blend: 'additive', zIndex: 22, visible: false });
    const dark = createSprite({ texture: tex.dark, zIndex: 20 });
    const arrow = createSprite({ texture: tex.arrow, zIndex: 45, visible: false });

    // HUD
    const hudBg = createSprite({ width: W, height: 16, anchor: { x: 0, y: 0 }, transform: { y: 0 }, tint: 'rgba(8,6,16,0.85)', zIndex: 50 });
    const lifeLabel = createText({ text: 'VIDA', transform: { x: 6, y: 4 }, tint: '#e8a0a0', zIndex: 51, font: 'nacatamalon:thin' });
    const lifeBg = createSprite({ width: 70, height: 5, anchor: { x: 0, y: 0 }, transform: { x: 34, y: 5 }, tint: '#3a1a22', zIndex: 51 });
    const lifeBar = createSprite({ width: 1, height: 5, anchor: { x: 0, y: 0 }, transform: { x: 34, y: 5 }, tint: '#e04a50', zIndex: 52 });
    const runBar = createSprite({ width: 1, height: 2, anchor: { x: 0, y: 0 }, transform: { x: 34, y: 11 }, tint: '#88c0d0', zIndex: 52 });
    const bottleIcons = [0, 1, 2, 3, 4].map((i) => createSprite({ texture: tex.bottle, transform: { x: 118 + i * 8, y: 8 }, zIndex: 51 }));
    const townText = createText({ text: '', anchor: { x: 1, y: 0 }, transform: { x: W - 6, y: 4 }, tint: '#ffd870', zIndex: 51, font: 'nacatamalon:thin' });
    const banner = createText({ text: '', style: { maxWidth: W - 40, align: 'center' }, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: 190 }, tint: '#ffffff', zIndex: 61, font: 'nacatamalon:thin', visible: false });
    const bannerBg = createSprite({ width: W - 24, height: 22, transform: { x: W / 2, y: 190 }, tint: 'rgba(8,6,16,0.85)', zIndex: 60, visible: false });
    const hurtFlash = createSprite({ width: W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(160,0,20,0)', zIndex: 40 });

    // story panel
    const pStreet = createSprite({ texture: tex.street[0]!, anchor: { x: 0, y: 0 }, transform: { x: 0, y: 30 }, zIndex: 81 });
    const panelBg = createSprite({ width: W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: '#07050c', zIndex: 80 });
    const pCart = createSprite({ texture: tex.cart[0]!, zIndex: 82 });
    const pFace = createSprite({ texture: tex.faces.chema[0]!, transform: { scaleX: 2, scaleY: 2 }, zIndex: 83 });
    const boxEdge = createSprite({ width: W - 12, height: 54, anchor: { x: 0, y: 0 }, transform: { x: 6, y: 156 }, tint: '#6a5aa0', zIndex: 83 });
    const box = createSprite({ width: W - 16, height: 50, anchor: { x: 0, y: 0 }, transform: { x: 8, y: 158 }, tint: '#100c1a', zIndex: 84 });
    const who = createText({ text: '', transform: { x: 16, y: 162 }, tint: '#ffd870', zIndex: 85 });
    const says: TText = createText({ text: '', style: { maxWidth: W - 36 }, transform: { x: 16, y: 174 }, tint: '#e8e4f4', zIndex: 85, font: 'nacatamalon:thin' });
    const more = createText({ text: '▼', transform: { x: W - 22, y: 198 }, tint: '#ffd870', zIndex: 85, font: 'nacatamalon:thin' });

    // overlays
    const shade = createSprite({ width: W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(7,5,12,0.85)', zIndex: 90 });
    const big = createText({ text: '', style: { fontSize: 24, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 16 }, tint: '#a0e0b0', zIndex: 91 });
    const sub = createText({ text: '', style: { maxWidth: 340, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 48 }, tint: '#e8e4f4', font: 'nacatamalon:thin', zIndex: 91 });
    const prompt = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 176 }, tint: '#ffffff', zIndex: 91 });
    const prompt2 = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 194 }, tint: '#8a84b0', font: 'nacatamalon:thin', zIndex: 91 });
    const titleCart = createSprite({ texture: tex.cart[0]!, transform: { x: W / 2, y: 152, scaleX: 1.5, scaleY: 1.5, rotation: Math.PI / 2 }, zIndex: 92 });

    // ---------- state ----------
    let state: 'title' | 'story' | 'play' | 'safe' | 'caught' = 'title';
    let paused = false;
    let level = 0;
    let town = towns[0]!;
    let px = 0;
    let py = 0;
    let face = { x: 0, y: 1 };
    let walk = 0;
    let hp = 100;
    let stamina = 100;
    let bottles = 0;
    let cx = 0;
    let cy = 0;
    let ctx = 0; // the tile the cart is heading for
    let cty = 0;
    let cartOn = false;
    let cartIn = 0;
    let slow = 0;
    let creakIn = 0;
    let field = new Int32Array(0);
    let fieldIn = 0;
    let goal: TDoorSpot | null = null;
    let stateTime = 0;
    let hintShown = false;
    let camX = 0;
    let camY = 0;
    let shake = 0;
    let doors: TObj[] = [];
    let goalGlow: TObj | null = null;
    let lamps: TObj[] = [];
    let drunks: TDrunk[] = [];
    let flying: TFly[] = [];
    const sparks: TSpark[] = [];
    let story: TPanel[] = [];
    let panel = 0;
    let typed = 0;
    let afterStory: () => void = () => {};

    const tileAt = (x: number, y: number) => {
        const tx = Math.floor(x / TS);
        const ty = Math.floor(y / TS);
        if (tx < 0 || ty < 0 || tx >= town.w || ty >= town.h) return TREE;
        return town.tiles[ty * town.w + tx]!;
    };
    const blocked = (x: number, y: number, r = 4) => solid(tileAt(x - r, y - r)) || solid(tileAt(x + r, y - r)) || solid(tileAt(x - r, y + r)) || solid(tileAt(x + r, y + r));
    const place = (s: TSprite, x: number, y: number) => {
        s.transform.x = x - camX;
        s.transform.y = y - camY + TOP;
    };
    const burst = (x: number, y: number, cols: string[], n: number, sp = 60) => {
        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2;
            const s = sp * (0.3 + Math.random());
            sparks.push({ obj: makeSpark({ x: 0, y: 0, color: cols[i % cols.length]! }), x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.3 + Math.random() * 0.4 });
        }
    };

    /** Distance in steps from every street tile to Chema, for the cart to follow. */
    const computeField = () => {
        const n = town.w * town.h;
        if (field.length !== n) field = new Int32Array(n);
        field.fill(1e9);
        const sx = Math.floor(px / TS);
        const sy = Math.floor(py / TS);
        const q = [sy * town.w + sx];
        field[q[0]!] = 0;
        for (let h = 0; h < q.length; h++) {
            const i = q[h]!;
            const x = i % town.w;
            const y = Math.floor(i / town.w);
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nx = x + dx!;
                const ny = y + dy!;
                if (nx < 0 || ny < 0 || nx >= town.w || ny >= town.h) continue;
                const j = ny * town.w + nx;
                if (field[j]! <= field[i]! + 1 || solid(town.tiles[j]!)) continue;
                field[j] = field[i]! + 1;
                q.push(j);
            }
        }
    };

    const clearLevel = () => {
        for (const o of [...doors, ...lamps, ...drunks, ...flying]) destroy(o.obj);
        for (const d of drunks) destroy(d.zzz);
        if (goalGlow) destroy(goalGlow.obj);
        doors = [];
        lamps = [];
        drunks = [];
        flying = [];
        goalGlow = null;
    };

    const startLevel = (n: number) => {
        clearLevel();
        level = n;
        town = towns[n]!;
        map.texture = town.texture;
        px = town.start.x;
        py = town.start.y;
        face = { x: 0, y: 1 };
        hp = 100;
        stamina = 100;
        bottles = 0;
        slow = 0;
        cartOn = false;
        cartIn = 2.5;
        hintShown = false;
        computeField();
        // the open door: far from the start (the church in Granada)
        const lv = LEVELS[n]!;
        const reach = (d: TDoorSpot) => field[(d.ty + d.face) * town.w + d.tx] ?? 1e9;
        const candidates = town.doors.filter((d) => !d.church && reach(d) < 1e9);
        const far = Math.max(...candidates.map(reach));
        const pool = candidates.filter((d) => reach(d) > far * 0.6);
        goal = lv.church ? town.doors.find((d) => d.church)! : pool[Math.floor(Math.random() * pool.length)]!;
        for (const d of town.doors) {
            const o = makePiece({ texture: tex.door[d === goal ? 1 : 0]!, z: 1 });
            o.api.sprite.transform.scaleY = d.face < 0 ? 1 : -1;
            doors.push({ obj: o, x: d.x, y: d.y });
        }
        goalGlow = { obj: makePiece({ texture: tex.glowBig, z: 23, blend: 'additive' }), x: goal.x, y: goal.y + goal.face * 12 };
        goalGlow.obj.api.sprite.tint = getColor('rgba(255,210,110,0.7)');
        for (const l of town.lamps) {
            const o = makePiece({ texture: tex.glow, z: 21, blend: 'additive' });
            o.api.sprite.tint = getColor('rgba(255,200,110,0.45)');
            lamps.push({ obj: o, x: l.x, y: l.y });
            const post = makePiece({ texture: tex.lamp, z: 4 });
            lamps.push({ obj: post, x: l.x, y: l.y });
        }
        // drunks asleep on the street, away from the start
        const streets: number[] = [];
        town.tiles.forEach((t, i) => {
            if (t === STREET && field[i]! > 6 && field[i]! < 1e9) streets.push(i);
        });
        for (let k = 0; k < lv.drunks && streets.length; k++) {
            const i = streets.splice(Math.floor(Math.random() * streets.length), 1)[0]!;
            const x = (i % town.w) * TS + 8;
            const y = Math.floor(i / town.w) * TS + 8;
            drunks.push({ obj: makePiece({ texture: tex.drunk[1]!, z: 2 }), x, y, bottle: true, zzz: makeZzz({ x: 0, y: 0 }) });
        }
        state = 'play';
        stateTime = 0;
        showBanner('Se oyen ruedas que crujen a lo lejos... ¡busca una puerta abierta!');
        music.fade(1, 0.3);
    };

    let bannerTime = 0;
    const showBanner = (text: string) => {
        banner.text = text;
        bannerTime = 3;
    };

    const spawnCart = () => {
        // somewhere around ten to fourteen steps away along the streets
        const spots: number[] = [];
        field.forEach((d, i) => {
            if (d >= 16 && d <= 22) spots.push(i);
        });
        const i = spots.length ? spots[Math.floor(Math.random() * spots.length)]! : 0;
        ctx = i % town.w;
        cty = Math.floor(i / town.w);
        cx = (ctx + 0.5) * TS;
        cy = (cty + 0.5) * TS;
        cartOn = true;
    };

    const tell = (key: keyof typeof STORY, then: () => void) => {
        story = STORY[key];
        panel = 0;
        typed = 0;
        state = 'story';
        afterStory = then;
    };

    const throwBottle = () => {
        if (!bottles) return;
        bottles--;
        sfx.throw.play();
        const o = makePiece({ texture: tex.bottle, z: 7 });
        flying.push({ obj: o, x: px + face.x * 6, y: py + face.y * 6, vx: face.x * 170, vy: face.y * 170, life: 0.8 });
    };

    const play = (delta: number, t: number) => {
        const lv = LEVELS[level]!;
        stateTime += delta;
        bannerTime -= delta;
        // moving: the stick in any direction, or the d-pad
        let mx = (input.held('right') ? 1 : 0) - (input.held('left') ? 1 : 0);
        let my = (input.held('down') ? 1 : 0) - (input.held('up') ? 1 : 0);
        if (joystick.active && Math.hypot(joystick.x, joystick.y) > 0.2) {
            mx = joystick.x;
            my = joystick.y;
        }
        const len = Math.hypot(mx, my);
        const running = actions.isDown('dash') && stamina > 0 && len > 0;
        stamina = Math.max(0, Math.min(100, stamina + (running ? -35 : 18) * delta));
        if (len > 0) {
            const sp = (running ? 100 : 64) * Math.min(1, len) * delta;
            const dx = (mx / len) * sp;
            const dy = (my / len) * sp;
            if (!blocked(px + dx, py)) px += dx;
            if (!blocked(px, py + dy)) py += dy;
            face = { x: mx / len, y: my / len };
            walk += sp;
        }
        if (actions.justPressed('fire')) throwBottle();

        // the drunks' bottles
        for (const d of drunks) {
            if (d.bottle && bottles < MAX_BOTTLES && Math.hypot(d.x - px, d.y - py) < 13) {
                d.bottle = false;
                d.obj.api.sprite.texture = tex.drunk[0]!;
                bottles++;
                sfx.grab.play();
                if (bottles === 1 && stateTime < 60) showBanner('¡Una Joyita! Lánzala con A cuando la carreta se acerque.');
            }
        }

        // the cart
        fieldIn -= delta;
        if (fieldIn <= 0) {
            computeField();
            fieldIn = 0.25;
        }
        if (!cartOn) {
            cartIn -= delta;
            if (cartIn <= 0) spawnCart();
        } else {
            slow -= delta;
            const speed = lv.speed * (slow > 0 ? 0.3 : 1) * Math.min(1, 0.5 + stateTime / 10);
            const tx = (ctx + 0.5) * TS;
            const ty = (cty + 0.5) * TS;
            const dx = tx - cx;
            const dy = ty - cy;
            const d = Math.hypot(dx, dy);
            if (d < 1) {
                // pick the neighbouring street tile closest to Chema
                let best = field[cty * town.w + ctx]!;
                let nx = ctx;
                let ny = cty;
                for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                    const j = (cty + ay!) * town.w + ctx + ax!;
                    if ((field[j] ?? 1e9) < best) {
                        best = field[j]!;
                        nx = ctx + ax!;
                        ny = cty + ay!;
                    }
                }
                ctx = nx;
                cty = ny;
            } else {
                const step = Math.min(d, speed * delta);
                cx += (dx / d) * step;
                cy += (dy / d) * step;
                cart.transform.rotation = Math.atan2(dx, -dy);
            }
            // when it is on the same tile as Chema, it rolls straight at him
            if (field[cty * town.w + ctx]! <= 1) {
                const ex = px - cx;
                const ey = py - cy;
                const e = Math.hypot(ex, ey);
                if (e > 6) {
                    cx += (ex / e) * speed * delta * 0.6;
                    cy += (ey / e) * speed * delta * 0.6;
                }
            }
            const near = Math.hypot(px - cx, py - cy);
            creakIn -= delta;
            if (creakIn <= 0 && near < 260) {
                sfx.creak.play();
                creakIn = 0.35 + near / 300;
            }
            if (near < 30) {
                hp -= 20 * delta;
                shake = 0.2;
                if (Math.random() < 0.1) sfx.hurt.play();
            } else if (near > 150) hp = Math.min(100, hp + 2 * delta);
            if (hp <= 0) {
                hp = 0;
                state = 'caught';
                stateTime = 0;
                music.fade(0.3, 0.6);
            }
        }

        // flying bottles
        for (const f of flying) {
            f.life -= delta;
            f.x += f.vx * delta;
            f.y += f.vy * delta;
            f.obj.api.sprite.transform.rotation += delta * 14;
            const hitCart = cartOn && Math.hypot(f.x - cx, f.y - cy) < 18;
            if (hitCart) {
                slow = 3.5;
                sfx.slow.play();
                burst(f.x, f.y, ['#5aa06a', '#f0e0a0', '#ffffff'], 16, 80);
                showBanner('¡La Joyita frenó la carreta!');
                f.life = 0;
            } else if (solid(tileAt(f.x, f.y)) || f.life <= 0) {
                sfx.glass.play();
                burst(f.x, f.y, ['#5aa06a', '#a0e0b0'], 8, 50);
                f.life = 0;
            }
        }
        for (const f of flying.filter((q) => q.life <= 0)) destroy(f.obj);
        flying = flying.filter((q) => q.life > 0);

        // a dog barks near the open door after a while
        if (!hintShown && stateTime > 16) {
            hintShown = true;
            sfx.bark.play();
            showBanner('¡Un perro ladra! Sigue la flecha hacia la puerta abierta.');
        }

        // home free?
        if (goal) {
            const gx = goal.x;
            const gy = goal.y + goal.face * 8;
            if (Math.abs(px - gx) < 10 && Math.abs(py - gy) < 10) {
                state = 'safe';
                stateTime = 0;
                sfx.safe.play();
                showBanner(goal.church ? '¡Llegaste a la iglesia!' : '¡A salvo! La puerta se cerró detrás de ti.');
                arcadeStore.set((s) => {
                    s.carretaStage = Math.max(s.carretaStage, level + 1);
                });
            }
        }
        void t;
    };

    // ---------- drawing ----------
    const draw = (delta: number, t: number) => {
        const showWorld = state !== 'story';
        // camera on Chema, kept inside the town
        camX = Math.max(0, Math.min(town.w * TS - W, px - W / 2)) + (shake > 0 ? (Math.random() - 0.5) * 4 : 0);
        camY = Math.max(0, Math.min(town.h * TS - VH, py - VH / 2));
        shake -= delta;
        map.visible = showWorld;
        map.transform.x = -camX;
        map.transform.y = TOP - camY;
        place(player, px, py);
        player.texture = tex.chema[Math.floor(walk / 8) % 2]!;
        player.transform.rotation = Math.atan2(face.x, -face.y);
        player.visible = showWorld && state !== 'title';
        place(playerGlow, px, py);
        playerGlow.visible = player.visible;
        cart.visible = cartGlow.visible = showWorld && cartOn && state !== 'title';
        place(cart, cx, cy);
        place(cartGlow, cx, cy);
        cart.texture = tex.cart[Math.floor(t * (slow > 0 ? 2 : 6)) % 2]!;
        cart.tint = getColor(slow > 0 ? '#a0ffb0' : '#ffffff');
        dark.visible = showWorld;
        place(dark, px, py);
        for (const d of doors) place(d.obj.api.sprite, d.x, d.y);
        for (const l of lamps) place(l.obj.api.sprite, l.x, l.y);
        if (goalGlow) {
            place(goalGlow.obj.api.sprite, goalGlow.x, goalGlow.y);
            goalGlow.obj.api.sprite.transform.scaleX = goalGlow.obj.api.sprite.transform.scaleY = 0.9 + Math.sin(t * 3) * 0.1;
        }
        for (const d of drunks) {
            place(d.obj.api.sprite, d.x, d.y);
            const z = d.zzz.api.label;
            const k = (t * 0.7 + d.x * 0.01) % 1;
            place(z as unknown as TSprite, d.x + 4 + k * 6, d.y - 8 - k * 10);
            z.tint = getColor(`rgba(168,200,255,${(1 - k).toFixed(2)})`);
        }
        for (const f of flying) place(f.obj.api.sprite, f.x, f.y);
        for (let i = sparks.length - 1; i >= 0; i--) {
            const s = sparks[i]!;
            s.life -= delta;
            s.x += s.vx * delta;
            s.y += s.vy * delta;
            s.vx *= 0.92;
            s.vy *= 0.92;
            place(s.obj.api.sprite, s.x, s.y);
            if (s.life <= 0) {
                destroy(s.obj);
                sparks.splice(i, 1);
            }
        }
        // the dog's arrow points at the open door from the edge of the screen
        arrow.visible = state === 'play' && hintShown && !!goal;
        if (goal && arrow.visible) {
            const gx = goal.x - camX;
            const gy = goal.y - camY + TOP;
            const onScreen = gx > 10 && gx < W - 10 && gy > 20 && gy < BOTTOM - 10;
            const a = Math.atan2(gy - (py - camY + TOP), gx - (px - camX));
            arrow.transform.rotation = a;
            if (onScreen) {
                arrow.transform.x = gx - Math.cos(a) * 18;
                arrow.transform.y = gy - Math.sin(a) * 18;
            } else {
                arrow.transform.x = Math.max(14, Math.min(W - 14, W / 2 + Math.cos(a) * 170));
                arrow.transform.y = Math.max(28, Math.min(BOTTOM - 14, (TOP + BOTTOM) / 2 + Math.sin(a) * 100));
            }
            arrow.transform.scaleX = arrow.transform.scaleY = 1 + Math.sin(t * 6) * 0.15;
        }
        // HUD
        const hud = state === 'play' || state === 'safe' || state === 'caught';
        hudBg.visible = lifeLabel.visible = lifeBg.visible = lifeBar.visible = runBar.visible = townText.visible = hud;
        lifeBar.transform.scaleX = Math.max(0.01, (hp / 100) * 70);
        runBar.transform.scaleX = Math.max(0.01, (stamina / 100) * 70);
        bottleIcons.forEach((b, i) => {
            b.visible = hud;
            b.tint = getColor(i < bottles ? '#ffffff' : 'rgba(255,255,255,0.18)');
        });
        townText.text = 'Pueblo ' + (level + 1) + '/3 · ' + LEVELS[level]!.name;
        const nearAlpha = cartOn ? Math.max(0, 1 - Math.hypot(px - cx, py - cy) / 30) : 0;
        const weak = hp < 40 ? (0.5 + Math.sin(t * 8) * 0.5) * 0.15 : 0;
        const red = Math.max(nearAlpha * 0.35, weak);
        hurtFlash.visible = state === 'play' && red > 0.02;
        if (hurtFlash.visible) hurtFlash.tint = getColor(`rgba(160,0,20,${red.toFixed(2)})`);
        banner.visible = bannerBg.visible = hud && bannerTime > 0;
    };

    const drawStory = (delta: number, t: number) => {
        const on = state === 'story';
        panelBg.visible = pStreet.visible = box.visible = boxEdge.visible = who.visible = says.visible = on;
        if (!on) {
            pFace.visible = pCart.visible = more.visible = false;
            return;
        }
        const p = story[panel]!;
        typed = Math.min(p.text.length, typed + delta * 45);
        says.text = p.text.slice(0, Math.floor(typed));
        more.visible = typed >= p.text.length && Math.floor(t * 3) % 2 === 0;
        who.text = p.who ? NAMES[p.who] : '';
        pStreet.texture = tex.street[p.church ? 1 : 0]!;
        pCart.visible = !!p.cart;
        if (p.cart) {
            pCart.texture = tex.cart[Math.floor(t * 4) % 2]!;
            pCart.transform.x = W + 40 - ((t * 30) % (W + 120));
            pCart.transform.y = 110;
            pCart.transform.rotation = -Math.PI / 2;
            pCart.transform.scaleX = pCart.transform.scaleY = 2;
        }
        pFace.visible = !!p.who;
        if (p.who) {
            const talking = typed < p.text.length && Math.floor(t * 10) % 2 === 0;
            pFace.texture = tex.faces[p.who][talking ? 1 : 0]!;
            const right = p.who === 'abuela' || p.who === 'senora' || p.who === 'tio' || p.who === 'muerte';
            pFace.transform.x = right ? W - 70 : 70;
            pFace.transform.y = 104;
            pFace.transform.scaleX = right ? -2 : 2;
        }
    };

    const drawOverlay = (t: number) => {
        const on = state === 'title' || (state === 'caught' && stateTime > 1.2) || paused;
        shade.visible = big.visible = sub.visible = prompt.visible = prompt2.visible = on;
        titleCart.visible = state === 'title';
        if (!on) return;
        const blink = Math.floor(t * 2) % 2 === 0;
        prompt2.text = MOBILE ? 'B: volver al menú' : 'Shift o L: volver al menú';
        if (state === 'title') {
            big.text = 'Carreta\nNahualt';
            big.transform.y = 4;
            sub.transform.y = 64;
            big.tint = getColor('#a0e0b0');
            sub.text = 'Una leyenda de Nicaragua. A medianoche, la carreta de la Muerte recorre el pueblo buscando almas. Huye, frénala con Joyita y escóndete en una casa con la puerta abierta.\nPueblos superados: ' + arcadeStore.state.carretaStage + '/3';
            titleCart.texture = tex.cart[Math.floor(t * 3) % 2]!;
            titleCart.transform.x = W / 2 + Math.sin(t * 0.8) * 40;
            prompt.text = blink ? (MOBILE ? 'PULSA START O A' : 'PULSA ENTER PARA EMPEZAR') : '';
        } else if (state === 'caught') {
            big.text = 'Te alcanzó';
            big.transform.y = 16;
            sub.transform.y = 48;
            big.tint = getColor('#e04a50');
            sub.text = 'La carreta se llevó tu aliento en ' + LEVELS[level]!.name + '.';
            prompt.text = blink ? 'A: intentar otra vez' : '';
        } else {
            big.text = 'PAUSA';
            big.transform.y = 16;
            sub.transform.y = 48;
            big.tint = getColor('#ffffff');
            sub.text = '';
            prompt.text = MOBILE ? 'START: seguir' : 'P: seguir';
        }
    };

    useUpdate((delta, t) => {
        input.poll();
        const a = actions.justPressed('fire');
        const back = actions.justPressed('dash');
        const pause = actions.justPressed('pause') || (!MOBILE && keys.justPressed('Enter') && state !== 'play');
        if (state === 'title') {
            stateTime += delta;
            px = town.start.x + Math.sin(t * 0.2) * 100 + 100;
            py = town.start.y + 80;
            if (back) scene.change('Menu');
            else if (stateTime > 0.3 && (a || pause)) tell('intro', () => startLevel(0));
        } else if (state === 'story') {
            if (pause) afterStory();
            else if (back) scene.change('Menu');
            else if (a) {
                const p = story[panel]!;
                if (typed < p.text.length) typed = p.text.length;
                else if (panel + 1 < story.length) {
                    panel++;
                    typed = 0;
                } else afterStory();
            }
        } else if (paused) {
            if (pause) {
                paused = false;
                music.fade(1, 0.3);
            } else if (back) scene.change('Menu');
        } else if (state === 'safe') {
            stateTime += delta;
            bannerTime -= delta;
            if (stateTime > 1.8) {
                if (level === 0) tell('after1', () => startLevel(1));
                else if (level === 1) tell('after2', () => startLevel(2));
                else {
                    arcadeStore.set((s) => {
                        s.carreta = 1;
                    });
                    tell('ending', () => {
                        clearLevel();
                        cartOn = false;
                        state = 'title';
                        stateTime = 0;
                    });
                }
            }
        } else if (state === 'caught') {
            stateTime += delta;
            if (stateTime > 1.2 && back) scene.change('Menu');
            else if (stateTime > 1.2 && a) tell('caught', () => startLevel(level));
        } else if (pause) {
            paused = true;
            music.fade(0.25, 0.3);
        } else play(delta, t);

        draw(delta, t);
        drawStory(delta, t);
        drawOverlay(t);
    });

    return createScene();
};
