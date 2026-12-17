// BLOQUES DEL MERCADO: a falling-pieces puzzle, original to this console. In the Mercado Oriental of
// Managua, the truck unloads sacks and crates down a chute onto Doña Chepa's stall, and her nephew
// Juanchi stacks them. Tilt the phone to slide the piece (or use the d-pad, the keys, or drag a
// finger), tap the screen to turn it, swipe down or press B to drop it. Every full row is sent off
// in the wheelbarrow; the customers' orders ask for rows with their goods before they lose patience.
import { createScene, createSprite, createText, getColor, useActions, useKeyboard, usePointer, useScene, useSound, useUpdate } from 'nacatamalon';
import type { TColor, TSprite, TText, TTexture } from 'nacatamalon';
import { createPixelTexture, createPixels, fillRect, setPixel } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { MOBILE, joystick } from '../layout';
import { MENU_PAD, SCREEN_H, SCREEN_W } from '../screen';
import {
    CELL, CLIENTES, GOODS, MERCADO, drawBit, drawBulbs, drawCard, drawCarretilla, drawChepa, drawChute, drawCliente, drawGhost, drawGlow, drawGood, drawGoodIcon, drawMarket, drawStar, drawTail,
} from '../arcade/bloques-art';
import { SFX, decay, sound, sweep } from '../arcade/synth';
import { useArcadeInput } from '../arcade/input';
import { apunte, armar, centrar, desarmar, haySensor, sensor } from '../arcade/tilt';
import { bloquesStore } from '../arcade/bloques-store';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';
import { BLOQUES_THEME, composeSong } from '../music';

const W = SCREEN_W;
const TOP = -MENU_PAD;
const BOTTOM = 216 + MENU_PAD;
const C = CELL;
const COLS = 8;
const ROWS = Math.floor((SCREEN_H - 22) / C);
const BW = COLS * C;
const BH = ROWS * C;
const BX = Math.round((W - BW) / 2);
const BY = TOP + Math.round((SCREEN_H - BH) / 2) + 4;
const TAU = Math.PI * 2;
/** Rows sent off to move on to the next day of the week. */
const ROWS_PER_DAY = 8;
const STARS = 3;
const DAYS = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

// test params: ?juego=bloques&jugar skips the title and the story, &dia=N starts on that day,
// &auto plays by itself, &dios never loses, &lleno=N starts with N rows of goods already stacked
const QUERY = new URLSearchParams(location.search);
const FIRST_DAY = Math.max(1, Math.min(30, Math.floor(Number(QUERY.get('dia')) || 1)));
const AUTO = QUERY.has('auto');
const DIOS = QUERY.has('dios');
const JUGAR = QUERY.has('jugar');
const LLENO = Math.max(0, Math.min(ROWS - 4, Math.floor(Number(QUERY.get('lleno')) || 0)));

/** Degrees of tilt for full speed, for each sensitivity. */
const SENS = [
    { name: 'Baja', k: 0.7 },
    { name: 'Media', k: 1 },
    { name: 'Alta', k: 1.45 },
];
const RANGE_X = 22;
/** Columns a second at full tilt. */
const TILT_SPEED = 13;
const DEADZONE = 0.14;

/**
 * The stall's own pieces: two, three and four goods. Each turns in its box (`n`). Their names are
 * how Doña Chepa calls them.
 */
const SHAPES: { name: string; cells: [number, number][]; n: number; weight: number }[] = [
    { name: 'dúo', cells: [[0, 0], [1, 0]], n: 2, weight: 1.6 },
    { name: 'tarima', cells: [[0, 1], [1, 1], [2, 1]], n: 3, weight: 1.6 },
    { name: 'codo', cells: [[0, 0], [0, 1], [1, 1]], n: 2, weight: 1.8 },
    { name: 'caja', cells: [[0, 0], [1, 0], [0, 1], [1, 1]], n: 2, weight: 1.2 },
    { name: 'carretón', cells: [[1, 0], [0, 1], [1, 1], [2, 1]], n: 3, weight: 1.2 },
    { name: 'gancho', cells: [[0, 0], [0, 1], [1, 1], [2, 1]], n: 3, weight: 0.9 },
    { name: 'garfio', cells: [[2, 0], [0, 1], [1, 1], [2, 1]], n: 3, weight: 0.9 },
    { name: 'escalón', cells: [[0, 0], [1, 0], [1, 1], [2, 1]], n: 3, weight: 0.7 },
];
const KICKS: [number, number][] = [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0], [0, 1]];
/** Córdobas for 1, 2, 3 or 4 rows at once (times the day). */
const ROW_PAY = [0, 10, 25, 45, 70];

const LINES = {
    good: ['¡Eso, Juanchi!', '¡Así se acomoda!', '¡Qué ordenadito!', '¡Tuanis!', '¡Va pa\' fuera!'],
    multi: ['¡Despachá, despachá!', '¡Ve qué maña!', '¡Ni yo lo hago así!', '¡Carretilla llena!'],
    pure: ['¡Fila de una sola cosa!', '¡Purita!', '¡Eso es tramo ordenado!'],
    done: ['¡Despachado! Gracias, mi amor.', '¡Ahí va su pedido!', '¡Cliente feliz, tramo feliz!', '¡Vuelva pronto!'],
    late: ['¡Ay, se fue enojado!', '¡Púchica, lo dejamos esperando!', '¡Apurate, Juanchi!'],
    high: ['¡Se está llenando el tramo!', '¡Cuidado, que no cabe!', '¡Ideay, bajá eso!'],
};

const SOUNDS = {
    move: () => sound({ len: 0.03, freq: () => 620, duty: 0.25, env: decay(2), vol: 0.08 }),
    turn: () => sound({ len: 0.07, freq: sweep(520, 980), duty: 0.25, env: decay(1.4), vol: 0.12 }),
    land: () =>
        sound(
            { len: 0.12, freq: sweep(170, 70), wave: 'sine', env: decay(1.3), vol: 0.45 },
            { len: 0.08, noise: () => 1, noiseTone: () => 0.25, env: decay(2), vol: 0.25 },
        ),
    drop: () =>
        sound(
            { len: 0.12, noise: () => 1, noiseTone: (t) => 0.15 + t * 0.5, env: (t) => Math.sin(t * Math.PI), vol: 0.22 },
            { len: 0.18, freq: sweep(220, 60), wave: 'sine', env: decay(1.1), vol: 0.5 },
        ),
    clear: () =>
        sound(
            { len: 0.32, freq: (t) => (t < 0.25 ? 784 : t < 0.5 ? 988 : t < 0.75 ? 1175 : 1568), duty: 0.25, env: decay(0.8), vol: 0.13 },
            { len: 0.32, freq: (t) => (t < 0.25 ? 392 : t < 0.5 ? 494 : t < 0.75 ? 587 : 784), wave: 'tri', env: decay(0.8), vol: 0.2 },
        ),
    big: () =>
        sound(
            { len: 0.6, freq: (t) => [523, 659, 784, 1047, 784, 1047, 1319, 1568][Math.min(7, Math.floor(t * 8))]!, duty: 0.25, env: decay(0.6), vol: 0.13 },
            { len: 0.6, freq: (t) => [262, 330, 392, 523][Math.min(3, Math.floor(t * 4))]!, wave: 'tri', env: decay(0.6), vol: 0.2 },
        ),
    cash: () =>
        sound(
            { len: 0.08, freq: () => 1976, duty: 0.25, env: decay(1.5), vol: 0.12 },
            { len: 0.35, freq: (t) => (t < 0.2 ? 0 : 2637), duty: 0.125, env: (t) => (t < 0.2 ? 0 : Math.pow(1 - t, 1.3)), vol: 0.12 },
            { len: 0.15, noise: () => 1, noiseTone: () => 0.9, env: decay(3), vol: 0.1 },
        ),
    sad: () => sound({ len: 0.5, freq: (t) => 440 - t * 220 + Math.sin(t * 40) * 10, wave: 'tri', env: decay(0.9), vol: 0.25 }),
    arrive: () => sound({ len: 0.18, freq: (t) => (t < 0.5 ? 1320 : 1760), wave: 'sine', env: decay(1.2), vol: 0.16 }),
    blip: () => sound({ len: 0.05, freq: () => 880, duty: 0.25, env: decay(2), vol: 0.12 }),
    tick: () => sound({ len: 0.05, freq: () => 1400, duty: 0.25, env: decay(2.5), vol: 0.1 }),
    day: SFX.clear,
    over: SFX.death,
};

type TState = 'title' | 'permiso' | 'story' | 'calib' | 'play' | 'over';
type TPiece = { shape: number; rot: number; x: number; y: number; good: number };
type TOrder = { cliente: number; good: number; need: number; got: number; time: number; max: number; mood: number; leaving: number; done: boolean };
type TPart = {
    s: TSprite; on: boolean; x: number; y: number; vx: number; vy: number; g: number; drag: number; life: number; max: number; spin: number;
    // goods that fly along a curve to the wheelbarrow
    path: boolean; delay: number; x0: number; y0: number; x1: number; y1: number; t: number; dur: number;
};
type TPop = { label: TText; on: boolean; life: number; x: number; y: number };

const cellsOf = (p: TPiece): [number, number][] => {
    const s = SHAPES[p.shape]!;
    return s.cells.map(([x, y]) => {
        let cx = x;
        let cy = y;
        for (let r = 0; r < p.rot; r++) [cx, cy] = [s.n - 1 - cy, cx];
        return [p.x + cx, p.y + cy];
    });
};

/** The board as rows of numbers: 0 empty, else the good + 1. */
type TBoard = number[][];
const emptyBoard = (): TBoard => Array.from({ length: ROWS }, () => new Array<number>(COLS).fill(0));
const fits = (b: TBoard, p: TPiece) => cellsOf(p).every(([x, y]) => x >= 0 && x < COLS && y < ROWS && (y < 0 || b[y]![x] === 0));

/** For the robot (demo and &auto): how good a board is after a piece lands. */
const judge = (b: TBoard) => {
    const heights = new Array<number>(COLS).fill(0);
    let holes = 0;
    for (let x = 0; x < COLS; x++) {
        let seen = false;
        for (let y = 0; y < ROWS; y++) {
            if (b[y]![x]) {
                if (!seen) heights[x] = ROWS - y;
                seen = true;
            } else if (seen) holes++;
        }
    }
    let bump = 0;
    for (let x = 1; x < COLS; x++) bump += Math.abs(heights[x]! - heights[x - 1]!);
    const total = heights.reduce((a, h) => a + h, 0);
    const top = Math.max(...heights);
    return -0.51 * total - 0.36 * holes * 2 - 0.18 * bump - (top > ROWS - 5 ? (top - ROWS + 5) * 4 : 0);
};

export const Bloques = () => {
    useScreenLook();
    useScreenOffset(MENU_PAD);
    const actions = useActions();
    const keys = useKeyboard();
    const pointer = usePointer();
    const scene = useScene();
    const input = useArcadeInput();
    const music = useBackgroundMusic(composeSong(BLOQUES_THEME, 53));
    const snd = Object.fromEntries(Object.entries(SOUNDS).map(([k, f]) => [k, useSound(f(), { volume: 0.9 })])) as Record<keyof typeof SOUNDS, ReturnType<typeof useSound>>;
    let demo = true;
    const sfx = (name: keyof typeof SOUNDS) => {
        if (!demo || name === 'blip') snd[name].play();
    };

    // ---------- textures (all made here: they can't be made from an update) ----------
    const tx = (p: TPixels, key: string) => createPixelTexture(p, { key: 'bloques-' + key });
    const boardBack = () => {
        const p = createPixels(BW, BH, '#4a4070');
        for (let y = 0; y < ROWS; y++)
            for (let x = 0; x < COLS; x++) {
                if ((x + y) % 2) fillRect(p, x * C, y * C, C, C, '#463c6a');
                setPixel(p, x * C, y * C, '#5a5084');
            }
        return p;
    };
    const tex = {
        market: tx(drawMarket(W, SCREEN_H), 'market'),
        bulbs: [0, 1, 2].map((i) => tx(drawBulbs(W, i), 'bulbs' + i)),
        goods: GOODS.map((_, i) => tx(drawGood(i), 'good' + i)),
        icons: GOODS.map((_, i) => tx(drawGoodIcon(i), 'icon' + i)),
        ghost: tx(drawGhost(), 'ghost'),
        back: tx(boardBack(), 'back'),
        frame: tx(drawCard(BW + 10, BH + 12, '#3a3058', '#fff6e8'), 'frame'),
        chute: tx(drawChute(BW + 20), 'chute'),
        cart: tx(drawCarretilla(), 'cart'),
        cardL: tx(drawCard(128, 70, MERCADO.cream, MERCADO.lilac), 'cardL'),
        cardN: tx(drawCard(128, 48, MERCADO.cream, MERCADO.mint), 'cardN'),
        cardR: tx(drawCard(128, 44, MERCADO.cream, MERCADO.pink), 'cardR'),
        cardD: tx(drawCard(128, 62, MERCADO.cream, MERCADO.butter), 'cardD'),
        clientes: CLIENTES.map((_, i) => [0, 1, 2].map((m) => tx(drawCliente(i, m), `cli${i}-${m}`))),
        chepa: { feliz: [0, 1].map((t) => tx(drawChepa(t, 'feliz'), 'chepa-f' + t)), apurada: [0, 1].map((t) => tx(drawChepa(t, 'apurada'), 'chepa-a' + t)) },
        star: tx(drawStar(), 'star'),
        glow: tx(drawGlow(14), 'glow'),
        bit: tx(drawBit(3, 3), 'bit'),
        dust: tx(drawBit(2, 2), 'dust'),
        tail: tx(drawTail(), 'tail'),
    };

    const colors = new Map<string, TColor>();
    const col = (c: string) => {
        let v = colors.get(c);
        if (!v) colors.set(c, (v = getColor(c)));
        return v;
    };
    const tint = (s: TSprite | TText, c: string, a = 1) => {
        const v = col(c);
        s.tint.r = v.r;
        s.tint.g = v.g;
        s.tint.b = v.b;
        s.tint.a = a * v.a;
    };
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;
    const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
    const lerpColor = (a: string, b: string, k: number) => {
        const ca = col(a);
        const cb = col(b);
        return { r: ca.r + (cb.r - ca.r) * k, g: ca.g + (cb.g - ca.g) * k, b: ca.b + (cb.b - ca.b) * k };
    };

    // ---------- the market ----------
    createSprite({ texture: tex.market, anchor: { x: 0, y: 0 }, transform: { y: TOP }, zIndex: -60 });
    const daylight = createSprite({ width: W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(0,0,0,0)', zIndex: -55 });
    const bulbs = createSprite({ texture: tex.bulbs[0]!, anchor: { x: 0, y: 0 }, transform: { y: TOP + Math.round(SCREEN_H * 0.42) + 12 }, zIndex: -54 });
    const bulbGlow = createSprite({ texture: tex.bulbs[0]!, anchor: { x: 0, y: 0 }, transform: { y: TOP + Math.round(SCREEN_H * 0.42) + 12 }, blend: 'additive', zIndex: -53 });

    // ---------- the board ----------
    const frame = createSprite({ texture: tex.frame, anchor: { x: 0, y: 0 }, transform: { x: BX - 5, y: BY - 5 }, zIndex: -10 });
    const back = createSprite({ texture: tex.back, anchor: { x: 0, y: 0 }, transform: { x: BX, y: BY }, zIndex: -9 });
    createSprite({ texture: tex.chute, anchor: { x: 0.5, y: 1 }, transform: { x: BX + BW / 2, y: BY + 4 }, zIndex: 8 });
    const danger = createSprite({ width: BW, height: C * 3, anchor: { x: 0, y: 0 }, transform: { x: BX, y: BY }, tint: 'rgba(255,90,110,0)', zIndex: -8 });
    const grid: TSprite[][] = [];
    for (let y = 0; y < ROWS; y++) {
        grid.push([]);
        for (let x = 0; x < COLS; x++) grid[y]!.push(createSprite({ texture: tex.goods[0]!, anchor: { x: 0, y: 0 }, transform: { x: BX + x * C, y: BY + y * C }, zIndex: 0, visible: false }));
    }
    const rowFlash = Array.from({ length: 4 }, () => ({ s: createSprite({ width: BW, height: C, anchor: { x: 0, y: 0 }, tint: 'rgba(255,255,255,0)', zIndex: 3, blend: 'additive' }), t: 0 }));
    const pieceS = Array.from({ length: 4 }, () => createSprite({ texture: tex.goods[0]!, anchor: { x: 0, y: 0 }, zIndex: 2, visible: false }));
    const ghostS = Array.from({ length: 4 }, () => createSprite({ texture: tex.ghost, anchor: { x: 0, y: 0 }, zIndex: 1, visible: false }));
    const landGlow = createSprite({ texture: tex.glow, blend: 'additive', zIndex: 4, tint: 'rgba(255,255,255,0)', transform: { scaleX: 3, scaleY: 1 } });

    // ---------- left: the order and the next pieces ----------
    const LX = 8;
    const ordY = TOP + 8;
    const orderCard = createSprite({ texture: tex.cardL, anchor: { x: 0, y: 0 }, transform: { x: LX, y: ordY }, zIndex: 20 });
    const orderTitle = createText({ text: 'PEDIDO', anchor: { x: 0, y: 0 }, transform: { x: LX + 8, y: ordY + 5 }, tint: '#8a6ad8', zIndex: 21, font: 'nacatamalon:thin' });
    const orderFace = createSprite({ texture: tex.clientes[0]![0]!, anchor: { x: 0, y: 0 }, transform: { x: LX + 6, y: ordY + 16 }, zIndex: 21 });
    const orderName = createText({ text: '', anchor: { x: 0, y: 0 }, transform: { x: LX + 34, y: ordY + 16 }, tint: MERCADO.ink, zIndex: 21, font: 'nacatamalon:thin' });
    const orderIcon = createSprite({ texture: tex.icons[0]!, anchor: { x: 0, y: 0 }, transform: { x: LX + 32, y: ordY + 27 }, zIndex: 21 });
    const orderNeed = createText({ text: '', anchor: { x: 0, y: 0 }, transform: { x: LX + 50, y: ordY + 30 }, tint: MERCADO.ink, zIndex: 21 });
    const gotText = createText({ text: '', anchor: { x: 1, y: 0 }, transform: { x: LX + 120, y: ordY + 5 }, tint: '#8a6ad8', zIndex: 21, font: 'nacatamalon:thin' });
    const patBack = createSprite({ width: 114, height: 6, anchor: { x: 0, y: 0 }, transform: { x: LX + 7, y: ordY + 47 }, tint: '#e8dcc8', zIndex: 21 });
    const patFill = createSprite({ width: 112, height: 4, anchor: { x: 0, y: 0 }, transform: { x: LX + 8, y: ordY + 48 }, tint: MERCADO.mint, zIndex: 22 });
    const patText = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: LX + 64, y: ordY + 55 }, tint: '#8a7a90', zIndex: 21, font: 'nacatamalon:thin' });
    const waitText = createText({ text: '', style: { maxWidth: 112, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: LX + 64, y: ordY + 28 }, tint: '#8a7a90', zIndex: 21, font: 'nacatamalon:thin' });
    const orderBits: (TSprite | TText)[] = [orderFace, orderName, orderIcon, orderNeed, gotText, patBack, patFill, patText];

    const nextY = ordY + 76;
    const nextCard = createSprite({ texture: tex.cardN, anchor: { x: 0, y: 0 }, transform: { x: LX, y: nextY }, zIndex: 20 });
    const nextTitle = createText({ text: 'SIGUE', anchor: { x: 0, y: 0 }, transform: { x: LX + 8, y: nextY + 5 }, tint: '#3aa880', zIndex: 21, font: 'nacatamalon:thin' });
    const nextS = Array.from({ length: 4 }, () => createSprite({ texture: tex.goods[0]!, anchor: { x: 0, y: 0 }, zIndex: 21 }));
    const afterS = Array.from({ length: 4 }, () => createSprite({ texture: tex.goods[0]!, anchor: { x: 0, y: 0 }, zIndex: 21, transform: { scaleX: 0.6, scaleY: 0.6 } }));

    // Doña Chepa, bottom left, with her speech bubble
    const chepa = createSprite({ texture: tex.chepa.feliz[0]!, anchor: { x: 0, y: 1 }, transform: { x: LX + 2, y: BOTTOM - 2 }, zIndex: 30 });
    const bubbleBox = createSprite({ width: 96, height: 24, anchor: { x: 0, y: 1 }, transform: { x: LX + 36, y: BOTTOM - 12 }, tint: MERCADO.cream, zIndex: 30, visible: false });
    const bubbleTail = createSprite({ texture: tex.tail, anchor: { x: 1, y: 0 }, transform: { x: LX + 36, y: BOTTOM - 16, scaleX: -1 }, zIndex: 30, visible: false });
    const bubbleText = createText({ text: '', style: { maxWidth: 90 }, anchor: { x: 0, y: 1 }, transform: { x: LX + 40, y: BOTTOM - 15 }, tint: MERCADO.ink, zIndex: 31, font: 'nacatamalon:thin', visible: false });
    let chepaMood: 'feliz' | 'apurada' = 'feliz';
    let sayT = 0;
    const say = (text: string, mood: 'feliz' | 'apurada' = 'feliz', time = 2) => {
        if (demo) return;
        chepaMood = mood;
        sayT = time;
        bubbleText.text = text;
    };

    // ---------- right: money, the day, the stars, the wheelbarrow ----------
    const RX = W - 8 - 128;
    const monY = TOP + 8;
    const moneyCard = createSprite({ texture: tex.cardR, anchor: { x: 0, y: 0 }, transform: { x: RX, y: monY }, zIndex: 20 });
    const moneyLabel = createText({ text: 'VENTAS', anchor: { x: 0, y: 0 }, transform: { x: RX + 8, y: monY + 5 }, tint: '#e0608a', zIndex: 21, font: 'nacatamalon:thin' });
    const moneyText = createText({ text: 'C$ 0', style: { fontSize: 16 }, anchor: { x: 0, y: 0 }, transform: { x: RX + 8, y: monY + 15 }, tint: MERCADO.ink, zIndex: 21 });
    const bestText = createText({ text: '', anchor: { x: 0, y: 0 }, transform: { x: RX + 8, y: monY + 32 }, tint: '#a8909a', zIndex: 21, font: 'nacatamalon:thin' });
    const dayY = monY + 50;
    const dayCard = createSprite({ texture: tex.cardD, anchor: { x: 0, y: 0 }, transform: { x: RX, y: dayY }, zIndex: 20 });
    const dayText = createText({ text: 'Lunes', anchor: { x: 0, y: 0 }, transform: { x: RX + 8, y: dayY + 6 }, tint: MERCADO.ink, zIndex: 21 });
    const hourText = createText({ text: '', anchor: { x: 0, y: 0 }, transform: { x: RX + 8, y: dayY + 39 }, tint: '#b8902a', zIndex: 21, font: 'nacatamalon:thin' });
    const dayBack = createSprite({ width: 112, height: 5, anchor: { x: 0, y: 0 }, transform: { x: RX + 8, y: dayY + 19 }, tint: '#efe4cc', zIndex: 21 });
    const dayFill = createSprite({ width: 0, height: 5, anchor: { x: 0, y: 0 }, transform: { x: RX + 8, y: dayY + 19 }, tint: MERCADO.gold, zIndex: 22 });
    const rowsText = createText({ text: '', anchor: { x: 0, y: 0 }, transform: { x: RX + 8, y: dayY + 28 }, tint: '#8a7a90', zIndex: 21, font: 'nacatamalon:thin' });
    const stars = Array.from({ length: STARS }, (_, i) => createSprite({ texture: tex.star, anchor: { x: 0, y: 0 }, transform: { x: RX + 85 + i * 12, y: dayY + 26 }, zIndex: 21 }));
    const ordersText = createText({ text: '', anchor: { x: 0, y: 0 }, transform: { x: RX + 8, y: dayY + 49 }, tint: '#8a7a90', zIndex: 21, font: 'nacatamalon:thin' });
    const CART_X = RX + 64;
    const CART_Y = BOTTOM - 16;
    const cart = createSprite({ texture: tex.cart, anchor: { x: 0.5, y: 1 }, transform: { x: CART_X, y: CART_Y + 11 }, zIndex: 25 });
    const cartLoad = Array.from({ length: 3 }, (_, i) => createSprite({ texture: tex.goods[0]!, anchor: { x: 0.5, y: 1 }, transform: { x: CART_X - 6 + i * 7, y: CART_Y - 3, scaleX: 0.6, scaleY: 0.6 }, zIndex: 24, visible: false }));
    let cartBump = 0;
    let cartGo = 0;
    const hudBits: (TSprite | TText)[] = [orderCard, orderTitle, waitText, nextCard, nextTitle, ...nextS, ...afterS, moneyCard, moneyLabel, moneyText, bestText, dayCard, dayText, hourText, dayBack, dayFill, rowsText, ...stars, ordersText];

    // ---------- effects ----------
    const parts: TPart[] = Array.from({ length: 140 }, () => ({
        s: createSprite({ texture: tex.bit, zIndex: 12, visible: false }),
        on: false, x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 0, max: 1, spin: 0, path: false, delay: 0, x0: 0, y0: 0, x1: 0, y1: 0, t: 0, dur: 1,
    }));
    const part = (texture: TTexture, x: number, y: number, vx: number, vy: number, o: { g?: number; drag?: number; life?: number; color?: string; add?: boolean; z?: number; spin?: number; scale?: number } = {}) => {
        const p = parts.find((q) => !q.on);
        if (!p) return null;
        Object.assign(p, { on: true, path: false, delay: 0, x, y, vx, vy, g: o.g ?? 0, drag: o.drag ?? 0, life: o.life ?? 0.8, max: o.life ?? 0.8, spin: o.spin ?? 0 });
        p.s.texture = texture;
        p.s.blend = o.add ? 'additive' : 'alpha';
        p.s.zIndex = o.z ?? 12;
        p.s.transform.rotation = o.spin ? Math.random() * TAU : 0;
        p.s.transform.scaleX = p.s.transform.scaleY = o.scale ?? 1;
        p.s.visible = true;
        tint(p.s, o.color ?? '#ffffff');
        return p;
    };
    /** A good flying off the board to the wheelbarrow, along an arc. */
    const sendOff = (good: number, x: number, y: number, delay: number) => {
        const p = part(tex.goods[good]!, x, y, 0, 0, { z: 26, life: 9 });
        if (!p) return;
        Object.assign(p, { path: true, delay, x0: x, y0: y, x1: CART_X + rnd(-8, 8), y1: CART_Y - 6, t: 0, dur: rnd(0.5, 0.7) });
        p.s.visible = delay <= 0;
        p.s.transform.rotation = 0;
    };
    const CONFETTI = [MERCADO.pink, MERCADO.mint, MERCADO.butter, MERCADO.sky, MERCADO.lilac, MERCADO.peach];
    const confetti = (n = 40) => {
        for (let i = 0; i < n; i++) part(tex.bit, rnd(0, W), TOP - 4, rnd(-20, 20), rnd(20, 80), { g: 40, drag: 0.6, life: rnd(1.8, 2.8), color: pick(CONFETTI), spin: rnd(-10, 10), z: 60 });
    };
    const dust = (x: number, y: number, n = 6) => {
        for (let i = 0; i < n; i++) part(tex.dust, x + rnd(-6, 6), y, rnd(-50, 50), rnd(-40, -10), { g: 90, drag: 2, life: rnd(0.3, 0.6), color: '#f4e6d4', z: 5 });
    };
    const pops: TPop[] = Array.from({ length: 6 }, () => ({ label: createText({ text: '', anchor: { x: 0.5, y: 0.5 }, tint: '#ffffff', zIndex: 62, visible: false }), on: false, life: 0, x: 0, y: 0 }));
    const popShadows = pops.map(() => createText({ text: '', anchor: { x: 0.5, y: 0.5 }, tint: MERCADO.ink, zIndex: 61, visible: false }));
    const pop = (x: number, y: number, text: string, color: string) => {
        if (demo) return;
        const i = pops.findIndex((q) => !q.on);
        if (i < 0) return;
        const p = pops[i]!;
        Object.assign(p, { on: true, life: 1.2, x, y });
        p.label.text = popShadows[i]!.text = text;
        tint(p.label, color);
        p.label.visible = popShadows[i]!.visible = true;
    };
    let thump = 0;
    let shake = 0;

    // ---------- overlays ----------
    const banner = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: BX + BW / 2, y: BY + BH * 0.35 }, tint: '#ffffff', zIndex: 66, visible: false });
    const bannerShadow = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: BX + BW / 2 + 1, y: BY + BH * 0.35 + 2 }, tint: MERCADO.ink, zIndex: 65, visible: false });
    const banner2 = createText({ text: '', style: { maxWidth: BW + 30, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: BX + BW / 2, y: BY + BH * 0.35 + 14 }, tint: MERCADO.cream, zIndex: 66, font: 'nacatamalon:thin', visible: false });
    const banner2Shadow = createText({ text: '', style: { maxWidth: BW + 30, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: BX + BW / 2 + 1, y: BY + BH * 0.35 + 15 }, tint: MERCADO.ink, zIndex: 65, font: 'nacatamalon:thin', visible: false });
    let bannerT = 0;
    const showBanner = (a: string, b: string, color: string, time = 1.6) => {
        if (demo) return;
        banner.text = bannerShadow.text = a;
        banner2.text = banner2Shadow.text = b;
        tint(banner, color);
        bannerT = time;
    };

    const shade = createSprite({ width: W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(28,24,48,0.6)', zIndex: 80, visible: false });
    const big = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 30 }, tint: MERCADO.butter, zIndex: 84 });
    const sub = createText({ text: '', style: { maxWidth: 330, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 58 }, tint: MERCADO.cream, zIndex: 84, font: 'nacatamalon:thin' });
    const info = createText({ text: '', style: { maxWidth: 330, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 100 }, tint: '#ffd9c0', zIndex: 84, font: 'nacatamalon:thin' });
    const prompt = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 176 }, tint: '#ffffff', zIndex: 84 });
    const prompt2 = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 194 }, tint: '#d8c8f0', zIndex: 84, font: 'nacatamalon:thin' });
    const menuLines = Array.from({ length: 7 }, (_, i) => createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 74 + i * 15 }, tint: '#ffffff', zIndex: 84, visible: false }));

    // the title: a pastel sign over the stall
    const titleCard = createSprite({ texture: tx(drawCard(250, 62, MERCADO.cream, MERCADO.pink), 'title-card'), anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 8 }, zIndex: 90 });
    const titleShadow = createText({ text: 'BLOQUES', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 + 2, y: 16 }, tint: '#ffb4c8', zIndex: 91 });
    const titleText = createText({ text: 'BLOQUES', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 14 }, tint: '#6a4ac8', zIndex: 92 });
    const titleSub = createText({ text: 'd e l   M e r c a d o', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 46 }, tint: '#e0608a', zIndex: 92 });
    const titleIcons = [0, 3, 4, 5].map((g, i) => createSprite({ texture: tex.goods[g]!, transform: { x: W / 2 + (i < 2 ? -112 + i * 14 : 98 + (i - 2) * 14), y: 54 }, zIndex: 92 }));
    const titleBits: (TSprite | TText)[] = [titleCard, titleShadow, titleText, titleSub, ...titleIcons];

    // the story box
    const storyY = BOTTOM - 74;
    const storyBox = createSprite({ texture: tx(drawCard(W - 16, 66, '#2e2848', MERCADO.mint), 'story'), anchor: { x: 0, y: 0 }, transform: { x: 8, y: storyY }, zIndex: 85, visible: false });
    const storyFace = createSprite({ texture: tex.chepa.feliz[0]!, anchor: { x: 0, y: 1 }, transform: { x: 14, y: storyY + 2, scaleX: 1.5, scaleY: 1.5 }, zIndex: 86, visible: false });
    const storyWho = createText({ text: 'Doña Chepa', transform: { x: 66, y: storyY - 12 }, tint: '#2e8a6a', zIndex: 86, visible: false });
    const storySays = createText({ text: '', style: { maxWidth: W - 40 }, transform: { x: 18, y: storyY + 9 }, tint: MERCADO.cream, zIndex: 86, font: 'nacatamalon:thin', visible: false });
    const storyMore = createText({ text: '▼', transform: { x: W - 22, y: storyY + 50 }, tint: MERCADO.mint, zIndex: 86, font: 'nacatamalon:thin', visible: false });
    const storyBits = [storyBox, storyFace, storyWho, storySays, storyMore];

    // ---------- the game ----------
    const st = bloquesStore.state;
    let state: TState = 'title';
    let stateTime = 0;
    let t = 0;
    let paused = false;
    let pauseSel = 0;
    let titleSel = 0;
    let panel = 0;
    let typed = 0;
    let afterCalib: 'play' | 'pause' = 'play';
    let modo: 'tilt' | 'manual' = 'manual';

    let board = emptyBoard();
    /** How far each row is drawn above its place, while the rows above a sent-off one come down. */
    const rowOff = new Array<number>(ROWS).fill(0);
    let piece: TPiece | null = null;
    let queue: number[][] = [];
    let fx = 0;
    let rx = 0;
    let ry = 0;
    let fallT = 0;
    let lockT = 0;
    let lockMoves = 0;
    let spawnWait = 0;
    let day = FIRST_DAY;
    let rows = 0;
    let money = 0;
    let shown = 0;
    let lives = STARS;
    let served = 0;
    let order: TOrder | null = null;
    let orderWait = 2;
    let lastCliente = -1;
    let highWarned = 0;
    let tickT = 0;
    // the finger on the screen: tap turns, swipe down drops, a sideways drag moves
    let touch: { x: number; y: number; lastX: number; t: number; moved: boolean; dropped: boolean } | null = null;
    // the robot's plan for the piece
    let plan: { rot: number; x: number } | null = null;
    let botT = 0;

    const dayName = (d: number) => DAYS[(d - 1) % 7]! + (d > 7 ? ' ' + (Math.floor((d - 1) / 7) + 1) : '');
    const fallEvery = () => (AUTO && !demo ? 0.05 : Math.max(0.06, 0.82 * Math.pow(0.85, day - 1)));
    const dayPhase = () => (rows % ROWS_PER_DAY) / ROWS_PER_DAY;

    /** A new piece: shape by weight; its good leans to what the customer wants. */
    const makePiece = (): number[] => {
        const total = SHAPES.reduce((a, s) => a + s.weight, 0);
        let r = Math.random() * total;
        let shape = 0;
        for (let i = 0; i < SHAPES.length; i++) {
            r -= SHAPES[i]!.weight;
            if (r <= 0) {
                shape = i;
                break;
            }
        }
        const good = order && !order.done && Math.random() < 0.3 ? order.good : Math.floor(Math.random() * GOODS.length);
        return [shape, good];
    };
    const spawn = () => {
        while (queue.length < 3) queue.push(makePiece());
        const [shape, good] = queue.shift()!;
        queue.push(makePiece());
        const s = SHAPES[shape!]!;
        const minY = Math.min(...s.cells.map(([, y]) => y));
        const maxX = Math.max(...s.cells.map(([x]) => x));
        const p: TPiece = { shape: shape!, rot: 0, x: Math.floor((COLS - maxX - 1) / 2), y: -minY, good: good! };
        piece = p;
        fx = p.x;
        rx = BX + p.x * C;
        ry = BY + (p.y - 1) * C;
        fallT = 0;
        lockT = 0;
        lockMoves = 0;
        plan = null;
        botT = 0;
        if (!fits(board, p)) topOut();
    };

    const ghostY = (p: TPiece) => {
        const g = { ...p };
        while (fits(board, { ...g, y: g.y + 1 })) g.y++;
        return g.y;
    };
    const grounded = () => !!piece && !fits(board, { ...piece, y: piece.y + 1 });
    const tryMove = (dx: number) => {
        if (!piece) return false;
        const n = { ...piece, x: piece.x + dx };
        if (!fits(board, n)) return false;
        piece = n;
        if (grounded() && lockMoves < 14) {
            lockT = 0;
            lockMoves++;
        }
        sfx('move');
        return true;
    };
    const tryTurn = (dir: number) => {
        if (!piece || SHAPES[piece.shape]!.name === 'caja') {
            if (piece) sfx('turn');
            return;
        }
        const rot = (piece.rot + (dir > 0 ? 1 : 3)) % 4;
        for (const [kx, ky] of KICKS) {
            const n = { ...piece, rot, x: piece.x + kx, y: piece.y + ky };
            if (fits(board, n)) {
                piece = n;
                fx = n.x;
                if (grounded() && lockMoves < 14) {
                    lockT = 0;
                    lockMoves++;
                }
                sfx('turn');
                return;
            }
        }
    };
    const hardDrop = () => {
        if (!piece) return;
        const y = ghostY(piece);
        const fell = y - piece.y;
        piece = { ...piece, y };
        ry = Math.min(ry, BY + y * C - 2);
        if (!demo) money += Math.floor(fell / 3);
        lock(true);
    };

    const lock = (hard = false) => {
        if (!piece) return;
        const p = piece;
        const cells = cellsOf(p);
        let above = false;
        for (const [x, y] of cells) {
            if (y < 0) above = true;
            else board[y]![x] = p.good + 1;
        }
        piece = null;
        sfx(hard ? 'drop' : 'land');
        thump = hard ? 1 : 0.5;
        const minX = Math.min(...cells.map(([x]) => x));
        const maxX = Math.max(...cells.map(([x]) => x));
        const bottom = Math.max(...cells.map(([, y]) => y));
        landGlow.transform.x = BX + ((minX + maxX + 1) / 2) * C;
        landGlow.transform.y = BY + (bottom + 1) * C;
        landGlow.transform.scaleX = ((maxX - minX + 1) * C) / 20;
        landGlow.tint.a = hard ? 0.7 : 0.4;
        if (hard) for (let x = minX; x <= maxX; x++) dust(BX + x * C + C / 2, BY + (bottom + 1) * C - 1, 2);
        if (above) return topOut();
        clearRows();
        spawnWait = 0.12;
    };

    const clearRows = () => {
        const full: number[] = [];
        for (let y = 0; y < ROWS; y++) if (board[y]!.every((v) => v)) full.push(y);
        if (!full.length) return;
        // what went off: count each good, for the order and for a row of only one good
        const count = new Array<number>(GOODS.length).fill(0);
        let pure = 0;
        full.forEach((y, k) => {
            const row = board[y]!;
            if (row.every((v) => v === row[0])) pure++;
            row.forEach((v, x) => {
                count[v - 1]!++;
                sendOff(v - 1, BX + x * C, BY + y * C, 0.06 + k * 0.05 + x * 0.025);
            });
            const f = rowFlash[k]!;
            f.s.transform.x = BX;
            f.s.transform.y = BY + y * C;
            f.t = 1;
        });
        // the rows come down, drawn from where they were so they slide into place
        const keep = board.filter((_, y) => !full.includes(y));
        const shift: number[] = [];
        for (let y = ROWS - 1, below = 0; y >= 0; y--) {
            if (full.includes(y)) below++;
            else shift[y] = below;
        }
        const newOff = new Array<number>(ROWS).fill(0);
        for (let y = 0; y < ROWS; y++) if (!full.includes(y) && shift[y]! > 0) newOff[y + shift[y]!] = rowOff[y]! - shift[y]! * C;
        board = [...Array.from({ length: full.length }, () => new Array<number>(COLS).fill(0)), ...keep];
        for (let y = 0; y < ROWS; y++) rowOff[y] = newOff[y]!;
        for (let y = 0; y < full.length; y++) rowOff[y] = -full.length * C;

        const n = full.length;
        const before = rows;
        rows += n;
        if (demo) return;
        const pay = ROW_PAY[Math.min(4, n)]! * day + pure * 50 * day;
        money += pay;
        sfx(n >= 3 ? 'big' : 'clear');
        cartBump = 1;
        shake = n >= 3 ? 0.2 : 0;
        const midY = BY + full[0]! * C;
        if (pure) {
            pop(BX + BW / 2, midY - 6, '¡Purita! +C$' + pure * 50 * day, MERCADO.butter);
            say(pick(LINES.pure), 'feliz', 1.8);
        } else pop(BX + BW / 2, midY - 6, '+C$' + pay, '#ffffff');
        if (n >= 3) {
            showBanner(n >= 4 ? '¡CUATRO!' : '¡TRES!', 'filas despachadas', MERCADO.pink, 1.3);
            say(pick(LINES.multi), 'feliz', 1.6);
        } else if (!pure && sayT <= 0 && Math.random() < 0.4) say(pick(LINES.good), 'feliz', 1.4);
        // the order
        if (order && !order.done) {
            const got = count[order.good]!;
            if (got) {
                order.got = Math.min(order.need, order.got + got);
                pop(BX + BW / 2, midY + 8, '+' + got + ' ' + GOODS[order.good]!.plural, MERCADO.lilac);
                if (order.got >= order.need) deliver();
            }
        }
        // a new day
        if (Math.floor(before / ROWS_PER_DAY) < Math.floor(rows / ROWS_PER_DAY)) newDay();
    };

    const newDay = () => {
        day++;
        sfx('day');
        confetti(30);
        const back = lives < STARS;
        if (back) lives++;
        showBanner('¡' + dayName(day) + '!', (back ? 'recuperás una estrella · ' : '') + 'caen más rápido', MERCADO.mint, 2.2);
        say(day === 2 ? '¡Ya amaneció otra vez! Hoy viene más gente.' : day === 6 ? '¡Sábado! El mercado se llena.' : day === 7 ? '¡Domingo de feria, Juanchi!' : '¡Otro día en el Oriental!', 'feliz', 2.4);
        saveRecord();
    };

    // ---------- the customers ----------
    const newOrder = () => {
        let c = Math.floor(Math.random() * CLIENTES.length);
        if (c === lastCliente) c = (c + 1) % CLIENTES.length;
        lastCliente = c;
        const need = Math.min(12, 3 + Math.floor(day / 2) + Math.floor(Math.random() * 3));
        const max = Math.max(28, 42 + need * 5 - Math.min(18, (day - 1) * 3));
        order = { cliente: c, good: Math.floor(Math.random() * GOODS.length), need, got: 0, time: max, max, mood: 0, leaving: 0, done: false };
        sfx('arrive');
        say(CLIENTES[c]!.name + ' quiere ' + need + ' de ' + GOODS[order.good]!.plural + '.', 'feliz', 2.4);
        // the next pieces lean to what she asked for too
        queue = queue.map((q, i) => (i > 0 && Math.random() < 0.3 ? [q[0]!, order!.good] : q));
    };
    const deliver = () => {
        if (!order) return;
        order.done = true;
        order.mood = 1;
        order.leaving = 1.6;
        const tip = Math.floor(order.time) * 2;
        const pay = 15 * order.need + tip;
        money += pay;
        served++;
        sfx('cash');
        pop(BX + BW / 2, BY + BH * 0.3, '¡Pedido! +C$' + pay, MERCADO.mint);
        say(pick(LINES.done), 'feliz', 2);
        cartGo = 1;
        for (let i = 0; i < 10; i++) part(tex.bit, LX + 18, ordY + 28, rnd(-60, 60), rnd(-90, -30), { g: 160, life: rnd(0.6, 1), color: pick(CONFETTI), spin: rnd(-8, 8), z: 40 });
    };
    const updateOrder = (dt: number) => {
        if (demo) return;
        if (!order) {
            orderWait -= dt;
            if (orderWait <= 0) newOrder();
            return;
        }
        if (order.leaving > 0) {
            order.leaving -= dt;
            if (order.leaving <= 0) {
                order = null;
                orderWait = 1.5;
            }
            return;
        }
        order.time -= dt;
        if (order.time < 6 && order.time > 0) {
            tickT -= dt;
            if (tickT <= 0) {
                tickT = 1;
                sfx('tick');
            }
        }
        if (order.time <= 0) {
            order.time = 0;
            order.mood = 2;
            order.leaving = 1.8;
            order.done = true;
            if (!DIOS) lives--;
            sfx('sad');
            shake = 0.15;
            say(CLIENTES[order.cliente]!.name + ': ' + pick(['¡Ya me voy, pues!', '¡Qué lentitud!', '¡Me voy a otro tramo!']), 'apurada', 2.2);
            if (lives <= 0) gameOver('Se fueron tres clientes enojados', 'Doña Chepa cerró el tramo por hoy.');
        }
    };

    const topOut = () => {
        if (demo || DIOS) {
            // the demo (or &dios) just sweeps the stall clean
            for (let y = 0; y < ROWS; y++)
                for (let x = 0; x < COLS; x++) {
                    const v = board[y]![x]!;
                    if (v && Math.random() < 0.35) sendOff(v - 1, BX + x * C, BY + y * C, rnd(0, 0.4));
                }
            board = emptyBoard();
            rowOff.fill(0);
            piece = null;
            spawnWait = 0.4;
            return;
        }
        gameOver('¡Se llenó el tramo!', 'Ya no cabe ni un saco más.');
    };
    let overTitle = '';
    let overSub = '';
    const gameOver = (a: string, b: string) => {
        overTitle = a;
        overSub = b;
        piece = null;
        state = 'over';
        stateTime = 0;
        sfx('over');
        music.fade(0.3, 0.6);
        // the stall goes grey from the bottom up
        saveRecord();
    };

    const saveRecord = () => {
        if (demo) return;
        if (money > st.record || day > st.dia || served > st.pedidos)
            bloquesStore.set((s) => {
                s.record = Math.max(s.record, money);
                s.dia = Math.max(s.dia, day);
                s.pedidos = Math.max(s.pedidos, served);
            });
    };

    // ---------- the robot ----------
    const makePlan = () => {
        if (!piece) return;
        let best = -Infinity;
        let choice = { rot: 0, x: piece.x };
        for (let rot = 0; rot < 4; rot++)
            for (let x = -2; x < COLS + 1; x++) {
                const p = { ...piece, rot, x, y: piece.y };
                if (!fits(board, p)) continue;
                while (fits(board, { ...p, y: p.y + 1 })) p.y++;
                const b = board.map((r) => [...r]);
                let ok = true;
                for (const [cx, cy] of cellsOf(p)) {
                    if (cy < 0) ok = false;
                    else b[cy]![cx] = 1;
                }
                if (!ok) continue;
                const lines = b.filter((r) => r.every((v) => v)).length;
                const left = b.filter((r) => !r.every((v) => v));
                const after = [...Array.from({ length: lines }, () => new Array<number>(COLS).fill(0)), ...left];
                const score = judge(after) + lines * 3.4 + Math.random() * 0.01;
                if (score > best) {
                    best = score;
                    choice = { rot, x };
                }
            }
        plan = choice;
    };
    const robot = (dt: number) => {
        if (!piece) return;
        if (!plan) makePlan();
        botT -= dt;
        if (botT > 0 || !plan) return;
        botT = demo ? 0.11 : 0.03;
        if (piece.rot !== plan.rot) {
            const before = piece.rot;
            tryTurn(1);
            if (piece.rot === before) plan.rot = piece.rot;
        } else if (piece.x !== plan.x) {
            if (!tryMove(Math.sign(plan.x - piece.x))) plan.x = piece.x;
            fx = piece.x;
        } else if (!demo) hardDrop();
        else botT = 0.3 + Math.random() * 0.2;
    };

    // ---------- moving the piece ----------
    const steer = (dt: number) => {
        if (!piece) return;
        let moved = false;
        if (input.repeat('left', dt, 0.16, 0.05)) {
            tryMove(-1);
            moved = true;
        }
        if (input.repeat('right', dt, 0.16, 0.05)) {
            tryMove(1);
            moved = true;
        }
        if (moved) fx = piece.x;
        if (modo === 'tilt' && sensor.estado === 'listo' && !moved) {
            const s = SENS[st.sens]?.k ?? 1;
            const a = apunte(RANGE_X / s, 30).x;
            const m = Math.abs(a);
            if (m > DEADZONE) {
                const v = Math.sign(a) * Math.min(1, (m - DEADZONE) / (1 - DEADZONE)) * TILT_SPEED;
                fx += v * dt;
            } else fx += (piece.x - fx) * Math.min(1, dt * 6);
            // step a column each time the tilt has carried it past one
            while (fx > piece.x + 0.5 && tryMove(1));
            while (fx < piece.x - 0.5 && tryMove(-1));
            fx = clamp(fx, piece.x - 0.5, piece.x + 0.5);
        }
        if (actions.justPressed('fire')) tryTurn(1);
        if (actions.justPressed('dash') || input.pressed('up')) hardDrop();
    };

    /** The finger on the game's screen: tap to turn, swipe down to drop, drag sideways to move. */
    const touchInput = () => {
        const pos = pointer.position();
        const inside = !!pos && pos.worldX >= 0 && pos.worldX <= W && pos.worldY >= TOP && pos.worldY <= BOTTOM;
        if (pointer.justPressed() && inside && pos) touch = { x: pos.worldX, y: pos.worldY, lastX: pos.worldX, t, moved: false, dropped: false };
        if (!touch) return;
        if (pos && pointer.isDown()) {
            const dy = pos.worldY - touch.y;
            const dx = pos.worldX - touch.lastX;
            if (!touch.dropped && dy > 24 && Math.abs(pos.worldX - touch.x) < dy) {
                touch.dropped = true;
                hardDrop();
            }
            if (!touch.dropped && Math.abs(dx) >= 14) {
                touch.moved = true;
                tryMove(Math.sign(dx));
                if (piece) fx = piece.x;
                touch.lastX += Math.sign(dx) * 14;
            }
            if (Math.abs(pos.worldX - touch.x) > 6 || Math.abs(dy) > 6) touch.moved = true;
        }
        if (pointer.justReleased() || !pointer.isDown()) {
            if (!touch.moved && !touch.dropped && t - touch.t < 0.4) tryTurn(1);
            touch = null;
        }
    };

    const play = (dt: number) => {
        if (spawnWait > 0) {
            spawnWait -= dt;
            if (spawnWait <= 0 && state !== 'over') spawn();
            return;
        }
        if (!piece) return;
        if (demo || AUTO) robot(dt);
        else {
            steer(dt);
            touchInput();
        }
        if (!piece) return;
        // falling, faster while down is held
        const soft = !demo && input.held('down');
        fallT += dt * (soft ? 12 : 1);
        const every = fallEvery();
        while (fallT >= every && piece) {
            fallT -= every;
            if (fits(board, { ...piece, y: piece.y + 1 })) piece = { ...piece, y: piece.y + 1 };
            else break;
        }
        if (piece && grounded()) {
            lockT += dt;
            if (lockT > (soft ? 0.12 : 0.45)) lock();
        }
    };

    // ---------- drawing ----------
    const drawBoard = (dt: number) => {
        thump = Math.max(0, thump - dt * 5);
        shake = Math.max(0, shake - dt);
        const sx = shake > 0 ? Math.sin(t * 70) * shake * 6 : 0;
        const sy = thump * 1.5;
        frame.transform.x = BX - 5 + sx;
        back.transform.x = BX + sx;
        frame.transform.y = BY - 5 + sy * 0.5;
        back.transform.y = BY + sy * 0.5;
        for (let y = 0; y < ROWS; y++) {
            rowOff[y] = rowOff[y]! * Math.max(0, 1 - dt * 14);
            if (Math.abs(rowOff[y]!) < 0.3) rowOff[y] = 0;
            const yy = BY + y * C + rowOff[y]! + sy;
            for (let x = 0; x < COLS; x++) {
                const s = grid[y]![x]!;
                const v = board[y]![x]!;
                s.visible = v > 0 && yy > BY - C;
                if (!v) continue;
                s.texture = tex.goods[v - 1]!;
                s.transform.x = BX + x * C + sx;
                s.transform.y = yy;
                if (state === 'over') {
                    // the stall fades to grey after a lost game, from the bottom up
                    const k = clamp(stateTime * 1.4 - (ROWS - 1 - y) * 0.06, 0, 1);
                    s.tint.r = s.tint.g = s.tint.b = 1 - k * 0.55;
                } else s.tint.r = s.tint.g = s.tint.b = 1;
            }
        }
        for (const f of rowFlash) {
            f.t = Math.max(0, f.t - dt * 3.5);
            f.s.tint.a = f.t * 0.85;
            f.s.visible = f.t > 0;
        }
        landGlow.tint.a = Math.max(0, landGlow.tint.a - dt * 3);
        // the danger glow at the top when the stack gets high
        let top = ROWS;
        for (let y = 0; y < ROWS && top === ROWS; y++) if (board[y]!.some((v) => v)) top = y;
        const high = top < 5 && state === 'play' && !demo;
        danger.tint.a = high ? 0.18 + Math.sin(t * 8) * 0.1 : Math.max(0, danger.tint.a - dt);
        if (high && highWarned <= 0) {
            highWarned = 8;
            say(pick(LINES.high), 'apurada', 1.8);
        }
        highWarned -= dt;
        // the falling piece, slid smoothly to its square, and where it will land
        const cells = piece ? cellsOf(piece) : [];
        const gy = piece ? ghostY(piece) : 0;
        if (piece) {
            const tx0 = BX + piece.x * C;
            const ty0 = BY + piece.y * C;
            rx += (tx0 - rx) * Math.min(1, dt * 30);
            ry += (ty0 - ry) * Math.min(1, dt * 26);
            if (Math.abs(tx0 - rx) > C * 2.5) rx = tx0 - Math.sign(tx0 - rx) * C * 2.5;
            if (ty0 - ry > C * 2) ry = ty0 - C * 2;
        }
        pieceS.forEach((s, i) => {
            const c = cells[i];
            s.visible = !!c && !!piece;
            if (!c || !piece) return;
            s.texture = tex.goods[piece.good]!;
            s.transform.x = rx + (c[0] - piece.x) * C + sx;
            s.transform.y = ry + (c[1] - piece.y) * C + sy * 0.5;
            s.visible = s.transform.y > BY - C + 1;
            // a soft pulse while it sits on the stack before locking
            const k = grounded() ? 0.85 + Math.sin(t * 20) * 0.15 : 1;
            s.tint.r = s.tint.g = s.tint.b = k;
        });
        ghostS.forEach((s, i) => {
            const c = cells[i];
            s.visible = !!c && !!piece && gy > piece.y && c[1] + gy - piece.y >= 0 && !demo;
            if (!s.visible || !c || !piece) return;
            s.transform.x = BX + c[0] * C + sx;
            s.transform.y = BY + (c[1] + gy - piece.y) * C;
            const g = col(GOODS[piece.good]!.dot);
            s.tint.r = 0.6 + g.r * 0.4;
            s.tint.g = 0.6 + g.g * 0.4;
            s.tint.b = 0.6 + g.b * 0.4;
            s.tint.a = 0.75;
        });
    };

    const drawPreview = (sprites: TSprite[], q: number[] | undefined, cx: number, cy: number, k: number) => {
        sprites.forEach((s) => (s.visible = false));
        if (!q) return;
        const shape = SHAPES[q[0]!]!;
        const xs = shape.cells.map(([x]) => x);
        const ys = shape.cells.map(([, y]) => y);
        const w = (Math.max(...xs) - Math.min(...xs) + 1) * C * k;
        const h = (Math.max(...ys) - Math.min(...ys) + 1) * C * k;
        shape.cells.forEach(([x, y], i) => {
            const s = sprites[i]!;
            s.visible = true;
            s.texture = tex.goods[q[1]!]!;
            s.transform.x = cx - w / 2 + (x - Math.min(...xs)) * C * k;
            s.transform.y = cy - h / 2 + (y - Math.min(...ys)) * C * k;
        });
    };

    const DAYLIGHT: [number, string, number][] = [
        [0, '#fff4c0', 0],
        [0.4, '#fff0b0', 0.05],
        [0.65, '#ff9a6a', 0.22],
        [0.82, '#a04a8a', 0.35],
        [1, '#1c1a48', 0.55],
    ];
    let phaseShown = 0;
    const drawHud = (dt: number) => {
        const on = state === 'play' || state === 'over' || state === 'calib';
        hudBits.forEach((s) => (s.visible = on));
        // the light of the day: morning to night as the day's rows go off
        const target = demo ? 0.15 + Math.sin(t * 0.15) * 0.1 : dayPhase();
        phaseShown += ((target < phaseShown - 0.5 ? target + 1 : target) - phaseShown) * Math.min(1, dt * 1.5);
        if (phaseShown >= 1) phaseShown -= 1;
        const ph = phaseShown;
        let i = 0;
        while (i < DAYLIGHT.length - 2 && ph > DAYLIGHT[i + 1]![0]) i++;
        const [p0, c0, a0] = DAYLIGHT[i]!;
        const [p1, c1, a1] = DAYLIGHT[i + 1]!;
        const k = clamp((ph - p0) / (p1 - p0), 0, 1);
        const c = lerpColor(c0, c1, k);
        daylight.tint.r = c.r;
        daylight.tint.g = c.g;
        daylight.tint.b = c.b;
        daylight.tint.a = a0 + (a1 - a0) * k;
        const night = clamp((ph - 0.6) / 0.3, 0, 1);
        bulbs.texture = bulbGlow.texture = tex.bulbs[Math.floor(t * 2) % 3]!;
        bulbs.tint.a = 0.35 + night * 0.65;
        bulbGlow.tint.a = night * 0.8;
        const hours = ['mañana', 'media mañana', 'mediodía', 'tarde', 'tarde', 'atardecer', 'noche', 'noche'];
        hourText.text = 'Hora: ' + hours[Math.min(7, Math.floor(ph * 8))]!;

        shown += (money - shown) * Math.min(1, dt * 8);
        if (Math.abs(money - shown) < 0.5) shown = money;
        moneyText.text = 'C$' + Math.round(shown);
        bestText.text = 'récord ' + Math.max(st.record, money);
        dayText.text = dayName(day);
        dayFill.width = 112 * ((rows % ROWS_PER_DAY) / ROWS_PER_DAY);
        rowsText.text = 'Filas: ' + rows;
        stars.forEach((s, j) => tint(s, j < lives ? MERCADO.gold : '#d8ccd8', 1));
        ordersText.text = 'Despachados: ' + served;

        // the order card
        const o = order;
        orderBits.forEach((s) => (s.visible = on && !!o));
        waitText.visible = on && !o;
        waitText.text = 'Esperando al próximo cliente…';
        if (o) {
            orderFace.texture = tex.clientes[o.cliente]![o.mood]!;
            orderFace.transform.y = ordY + 16 + (o.mood === 1 ? -Math.abs(Math.sin(t * 12)) * 2 : o.mood === 2 ? Math.sin(t * 40) * 0.8 : 0);
            orderName.text = CLIENTES[o.cliente]!.name;
            orderIcon.texture = tex.icons[o.good]!;
            orderNeed.text = o.done && o.mood === 1 ? '¡Listo!' : o.done ? '¡Se fue!' : o.got + ' de ' + o.need;
            gotText.text = GOODS[o.good]!.plural;
            tint(orderNeed, o.done ? (o.mood === 1 ? '#2a9a70' : '#d0405a') : MERCADO.ink);
            const k2 = o.time / o.max;
            patFill.width = Math.max(0, 112 * k2);
            tint(patFill, k2 > 0.5 ? MERCADO.mint : k2 > 0.25 ? MERCADO.butter : Math.floor(t * 6) % 2 ? MERCADO.coral : '#ff5a6a');
            patText.text = o.done ? '' : 'paciencia: ' + Math.ceil(o.time) + ' s';
        }
        drawPreview(nextS, on ? queue[0] : undefined, LX + 50, nextY + 28, 1);
        drawPreview(afterS, on ? queue[1] : undefined, LX + 108, nextY + 30, 0.6);

        // the wheelbarrow bounces when a row lands in it, and runs off with a finished order
        cartBump = Math.max(0, cartBump - dt * 4);
        cartGo = Math.max(0, cartGo - dt * 0.8);
        const run = cartGo > 0 ? Math.sin((1 - cartGo) * Math.PI) * 50 : 0;
        cart.transform.x = CART_X + run;
        cart.transform.y = CART_Y + 11 - Math.abs(Math.sin(cartBump * Math.PI * 2)) * 3;
        cart.visible = on;
        cartLoad.forEach((s, j) => {
            s.visible = cart.visible && rows % 4 > j;
            s.transform.x = cart.transform.x - 7 + j * 7;
            s.transform.y = cart.transform.y - 12;
            s.texture = tex.goods[(j * 2 + rows) % GOODS.length]!;
        });

        // Doña Chepa
        sayT = Math.max(0, sayT - dt);
        const talking = sayT > 0 && on;
        chepa.visible = on;
        chepa.texture = tex.chepa[chepaMood][talking && Math.floor(t * 9) % 2 ? 1 : 0]!;
        chepa.transform.y = BOTTOM - 2 - (talking ? Math.abs(Math.sin(t * 9)) : 0);
        for (const s of [bubbleBox, bubbleTail, bubbleText]) s.visible = talking;
        if (talking) {
            const lines = Math.ceil((bubbleText.text.length * 5.2) / 90);
            bubbleBox.height = Math.min(4, Math.max(1, lines)) * 9 + 8;
        }
    };

    const titleOptions = () => (MOBILE ? ['Inclinando el teléfono', 'Con la cruceta'] : ['Jugar']);
    const pauseOptions = () => {
        const o: string[] = ['Seguir'];
        if (modo === 'tilt') o.push('Recalibrar el centro');
        if (MOBILE && haySensor()) o.push('Control: ' + (modo === 'tilt' ? 'inclinación' : 'cruceta'));
        if (modo === 'tilt') o.push('Sensibilidad: ' + SENS[st.sens]!.name);
        o.push('Empezar de nuevo');
        o.push('Salir al menú');
        return o;
    };

    const storyPanels = () => [
        '¡Buenos días, Juanchi! Bienvenido al Mercado Oriental, el más grande de Centroamérica. Hoy me ayudás en el tramo: Abarrotes La Bendición.',
        'El camión descarga por la tolva y los sacos y las cajas caen al tramo. Acomodalos bien: cada fila llena se va en la carretilla y es plata para la casa.',
        (modo === 'tilt'
            ? 'Incliná el teléfono para correr la pieza, tocá la pantalla para girarla y deslizá hacia abajo para soltarla. '
            : MOBILE
              ? 'Mové la pieza con la cruceta o arrastrando el dedo; A o un toque la gira, B o deslizar abajo la suelta. '
              : 'Flechas para mover, Espacio para girar, ↑ o Shift para soltar. ') +
            'Los clientes piden productos: despachá filas con lo que piden antes que se aburran. ¡Si se van tres enojados, cerramos!',
    ];

    const drawOverlay = () => {
        const title = state === 'title';
        const on = title || state === 'permiso' || state === 'calib' || (state === 'over' && stateTime > 1.4) || paused;
        shade.visible = on;
        for (const s of [big, sub, info, prompt, prompt2]) s.visible = on;
        titleBits.forEach((s) => (s.visible = title));
        const story = state === 'story';
        storyBits.forEach((s) => (s.visible = story));
        const blink = Math.floor(t * 2) % 2 === 0;
        const opts = paused ? pauseOptions() : title ? titleOptions() : [];
        menuLines.forEach((m, i) => {
            m.visible = on && i < opts.length;
            if (!m.visible) return;
            const sel = paused ? pauseSel : titleSel;
            m.text = (i === sel ? '▶ ' : '   ') + opts[i]! + (i === sel ? ' ◀' : '   ');
            tint(m, i === sel ? MERCADO.butter : '#e0d8f4');
            m.transform.y = (title ? 112 : 66) + i * 15;
        });
        if (story) {
            const text = storyPanels()[panel]!;
            storySays.text = text.slice(0, Math.floor(typed));
            storyMore.visible = typed >= text.length && blink;
            storyFace.texture = tex.chepa.feliz[typed < text.length && Math.floor(t * 9) % 2 ? 1 : 0]!;
            return;
        }
        if (!on) return;
        tint(shade, '#1c1830', title ? 0.4 : state === 'calib' && !paused ? 0.3 : 0.72);
        sub.transform.y = 58;
        prompt.transform.y = 176;
        prompt2.transform.y = 194;
        if (title) {
            big.text = '';
            titleText.transform.y = 14 + Math.sin(t * 3);
            titleShadow.transform.y = 16 + Math.sin(t * 3);
            titleIcons.forEach((s, i) => (s.transform.y = 52 + Math.sin(t * 4 + i) * 2));
            info.text = 'Acomodá la mercadería en el Mercado Oriental';
            info.transform.y = 82;
            sub.text = 'Récord: ' + (st.record ? 'C$ ' + st.record : '-') + '   ·   Hasta el ' + (st.dia ? dayName(st.dia).toLowerCase() : '-') + '   ·   Pedidos: ' + (st.pedidos || '-');
            sub.transform.y = 162;
            prompt.text = '';
            prompt2.text = MOBILE ? 'A: jugar   ·   B: volver al menú' : 'Enter o clic: jugar   ·   Shift: menú';
            prompt2.transform.y = 196;
        } else if (paused) {
            big.text = 'Pausa';
            sub.text = '';
            info.text = '';
            prompt.text = '';
            prompt2.text = MOBILE ? 'A: aceptar  ·  START: seguir  ·  B: menú' : 'Enter: aceptar  ·  P: seguir  ·  Shift: menú';
        } else if (state === 'permiso') {
            big.text = 'Sensor de movimiento';
            sub.text =
                sensor.estado === 'negado'
                    ? 'No se pudo usar el sensor. Si tu teléfono preguntó, permite "Movimiento y orientación". Toca A para intentar otra vez.'
                    : sensor.estado === 'sin-sensor'
                      ? 'Este navegador no da el sensor de movimiento (hace falta una dirección https).'
                      : 'Si tu teléfono pregunta, toca "Permitir" para mover las piezas inclinándolo.';
            info.text = '';
            prompt.text = '';
            prompt2.text = MOBILE ? 'B: jugar con la cruceta' : 'Shift: jugar con el teclado';
        } else if (state === 'calib') {
            big.text = '';
            sub.text = 'Sostené el teléfono como lo vas a jugar y tocá A para fijar el centro.';
            sub.transform.y = TOP + 34;
            info.text = '';
            prompt.text = blink ? 'A: centrar' : '';
            prompt.transform.y = TOP + 70;
            prompt2.text = '';
        } else {
            big.text = overTitle;
            sub.text = overSub;
            info.text = 'Ventas: C$ ' + money + '\nLlegaste al ' + dayName(day).toLowerCase() + '  ·  Filas: ' + rows + '  ·  Pedidos: ' + served + '\nRécord: C$ ' + Math.max(st.record, money);
            info.transform.y = 92;
            prompt.text = blink ? (MOBILE ? 'A: otra vez' : 'Enter: otra vez') : '';
            prompt2.text = MOBILE ? 'B: volver al menú' : 'Shift: volver al menú';
        }
    };

    const updateEffects = (dt: number) => {
        for (const p of parts) {
            if (!p.on) continue;
            if (p.path) {
                if (p.delay > 0) {
                    p.delay -= dt;
                    p.s.visible = p.delay <= 0;
                    p.s.transform.x = p.x0;
                    p.s.transform.y = p.y0;
                    continue;
                }
                p.t += dt / p.dur;
                const k = Math.min(1, p.t);
                const e = k * k * (3 - 2 * k);
                p.x = p.x0 + (p.x1 - p.x0) * e;
                p.y = p.y0 + (p.y1 - p.y0) * e - Math.sin(k * Math.PI) * 40;
                p.s.transform.x = p.x;
                p.s.transform.y = p.y;
                p.s.transform.rotation = k * 4;
                p.s.transform.scaleX = p.s.transform.scaleY = 1 - k * 0.45;
                if (k >= 1) {
                    p.on = false;
                    p.s.visible = false;
                    cartBump = 1;
                }
                continue;
            }
            p.life -= dt;
            if (p.life <= 0) {
                p.on = false;
                p.s.visible = false;
                continue;
            }
            p.vx *= 1 - p.drag * dt;
            p.vy *= 1 - p.drag * dt;
            p.vy += p.g * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.s.transform.x = p.x;
            p.s.transform.y = p.y;
            p.s.transform.rotation += p.spin * dt;
            p.s.tint.a = Math.min(1, (p.life / p.max) * 2.5);
        }
        pops.forEach((p, i) => {
            if (!p.on) return;
            p.life -= dt;
            p.y -= dt * 22;
            const sh = popShadows[i]!;
            p.label.transform.x = p.x;
            p.label.transform.y = p.y;
            sh.transform.x = p.x + 1;
            sh.transform.y = p.y + 1;
            p.label.tint.a = sh.tint.a = Math.min(1, p.life * 2.5);
            if (p.life <= 0) {
                p.on = false;
                p.label.visible = sh.visible = false;
            }
        });
        bannerT = Math.max(0, bannerT - dt);
        for (const s of [banner, bannerShadow, banner2, banner2Shadow]) s.visible = bannerT > 0 && !paused;
        if (bannerT > 0) {
            const k = Math.min(1, bannerT * 3);
            const pop2 = 1 + Math.min(0.12, Math.max(0, bannerT - 1.2) * 0.4);
            banner.transform.scaleX = banner.transform.scaleY = bannerShadow.transform.scaleX = bannerShadow.transform.scaleY = pop2;
            banner.tint.a = banner2.tint.a = k;
            bannerShadow.tint.a = banner2Shadow.tint.a = k * 0.8;
        }
    };

    const resetBoard = () => {
        board = emptyBoard();
        rowOff.fill(0);
        piece = null;
        queue = [];
        spawnWait = 0.3;
    };
    const newGame = () => {
        demo = false;
        resetBoard();
        day = FIRST_DAY;
        rows = (FIRST_DAY - 1) * ROWS_PER_DAY;
        money = 0;
        shown = 0;
        lives = STARS;
        served = 0;
        order = null;
        orderWait = 2.5;
        highWarned = 0;
        phaseShown = 0;
        touch = null;
        // ?lleno=N: some rows already stacked, each with one gap
        for (let y = ROWS - LLENO; y < ROWS; y++) {
            const gap = Math.floor(Math.random() * COLS);
            for (let x = 0; x < COLS; x++) if (x !== gap) board[y]![x] = 1 + Math.floor(Math.random() * GOODS.length);
        }
        state = 'play';
        stateTime = 0;
        music.fade(1, 0.4);
        showBanner(dayName(day), 'abre el tramo', MERCADO.butter, 1.8);
        say(day === 1 ? '¡A trabajar, Juanchi! Ya viene el camión.' : '¡Abrimos el ' + dayName(day).toLowerCase() + '!', 'feliz', 2.2);
    };
    const beginPlay = () => {
        panel = 0;
        typed = 0;
        state = 'story';
        stateTime = 0;
    };
    const afterStory = () => {
        if (modo === 'tilt') {
            demo = false;
            resetBoard();
            piece = null;
            spawnWait = 999;
            afterCalib = 'play';
            state = 'calib';
            stateTime = 0;
        } else newGame();
    };
    const toManual = () => {
        modo = 'manual';
        desarmar();
    };
    const leave = () => {
        saveRecord();
        desarmar();
        scene.change('Menu');
    };

    // for headless tests: what is going on, without reading pixels
    (window as unknown as { __bloques?: unknown }).__bloques = {
        estado: () => state,
        ventas: () => money,
        filas: () => rows,
        dia: () => day,
        estrellas: () => lives,
        pedido: () => (order ? { ...order } : null),
        tablero: () => board.map((r) => r.join('')).join('\n'),
        pieza: () => (piece ? { ...piece } : null),
        sensor: () => ({ ...sensor }),
    };

    if (MOBILE) armar();
    spawnWait = 0.5;
    if (JUGAR) newGame();

    useUpdate((delta) => {
        const dt = Math.min(delta, 1 / 30);
        t += dt;
        stateTime += dt;
        input.poll();
        const tapped = pointer.justPressed() && (() => {
            const p = pointer.position();
            return !!p && p.worldX >= 0 && p.worldX <= W && p.worldY >= TOP && p.worldY <= BOTTOM;
        })();
        const a = actions.justPressed('fire') || (!MOBILE && keys.justPressed('Enter'));
        const back = actions.justPressed('dash');
        const pause = actions.justPressed('pause') && !keys.justPressed('Enter');
        const up = actions.justPressed('up');
        const down = actions.justPressed('down');

        updateEffects(dt);

        if (state === 'title') {
            demo = true;
            play(dt);
            const n = titleOptions().length;
            if (up || down) {
                titleSel = (titleSel + (down ? 1 : n - 1)) % n;
                sfx('blip');
            }
            if (back) return leave();
            if (stateTime > 0.3 && (a || pause || (!MOBILE && tapped))) {
                sfx('blip');
                demo = false;
                sfx('arrive');
                if (MOBILE && titleSel === 0) {
                    modo = 'tilt';
                    if (sensor.estado !== 'listo') armar();
                    state = 'permiso';
                    stateTime = 0;
                } else {
                    toManual();
                    beginPlay();
                }
                resetBoard();
                spawnWait = 999;
            }
        } else if (state === 'permiso') {
            if (sensor.estado === 'listo') beginPlay();
            else if (back || (sensor.estado === 'sin-sensor' && stateTime > 2.5)) {
                toManual();
                beginPlay();
            } else if (a && sensor.estado === 'negado') {
                sensor.estado = 'apagado';
                armar();
            }
        } else if (state === 'story') {
            const text = storyPanels()[panel]!;
            typed = Math.min(text.length, typed + dt * 55);
            if (pause) afterStory();
            else if (back) {
                state = 'title';
                stateTime = 0;
                demo = true;
                spawnWait = 0.3;
            } else if (a || tapped) {
                if (typed < text.length) typed = text.length;
                else if (panel < 2) {
                    panel++;
                    typed = 0;
                    sfx('blip');
                } else afterStory();
            }
        } else if (paused) {
            const opts = pauseOptions();
            if (up || down) {
                pauseSel = (pauseSel + (down ? 1 : opts.length - 1)) % opts.length;
                sfx('blip');
            }
            if (pause) {
                paused = false;
                music.fade(1, 0.3);
            } else if (back) return leave();
            else if (a) {
                const o = opts[pauseSel]!;
                sfx('blip');
                if (o === 'Seguir') {
                    paused = false;
                    music.fade(1, 0.3);
                } else if (o.startsWith('Recalibrar')) {
                    paused = false;
                    afterCalib = 'pause';
                    state = 'calib';
                    stateTime = 0;
                } else if (o.startsWith('Control')) {
                    if (modo === 'tilt') toManual();
                    else {
                        modo = 'tilt';
                        if (sensor.estado !== 'listo') {
                            sensor.estado = sensor.estado === 'negado' ? 'apagado' : sensor.estado;
                            armar();
                        }
                    }
                    pauseSel = Math.min(pauseSel, pauseOptions().length - 1);
                } else if (o.startsWith('Sensibilidad')) {
                    bloquesStore.set((s) => {
                        s.sens = (s.sens + 1) % SENS.length;
                    });
                } else if (o.startsWith('Empezar')) {
                    paused = false;
                    saveRecord();
                    newGame();
                } else return leave();
            }
            if (modo === 'tilt' && (sensor.estado === 'sin-sensor' || sensor.estado === 'negado') && !paused) toManual();
        } else if (state === 'calib') {
            if (pause) {
                paused = true;
                pauseSel = 0;
            } else if ((a || tapped) && stateTime > 0.25) {
                centrar();
                sfx('arrive');
                if (afterCalib === 'play') newGame();
                else {
                    state = 'play';
                    stateTime = 0;
                }
            }
        } else if (state === 'over') {
            if (stateTime > 1.4 && back) return leave();
            if (stateTime > 1.4 && (a || tapped)) newGame();
        } else if (pause) {
            paused = true;
            pauseSel = 0;
            music.fade(0.3, 0.3);
        } else if (state === 'play') {
            play(dt);
            updateOrder(dt);
        }

        drawBoard(dt);
        drawHud(dt);
        drawOverlay();
        if (joystick.active) touch = null;
    });
    return createScene();
};
