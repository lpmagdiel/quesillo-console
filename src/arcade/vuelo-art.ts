// Pixel art for Nacatamales al Vuelo: a feria in a colonial Nicaraguan town, the Mombacho behind
// it, papel picado across the sky, and the food of Doña Lencha's pot flying off on banana-leaf
// wings. Soft modern skies that turn from morning to the night of the Gritería.
import { createPixels, drawLine, fillCircle, fillEllipse, fillGradient, fillPolygon, fillRect, getPixel, outlinePixels, setPixel } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { createRng } from '../world/map';

const poly = (p: TPixels, pts: number[][], color: string) => fillPolygon(p, pts.map(([x, y]) => ({ x: x!, y: y! })), color);

/** Darkens (k < 1) or lightens (k > 1) a #rrggbb colour. */
export const tone = (hex: string, k: number) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const v = c.map((x) => Math.max(0, Math.min(255, Math.round(k > 1 ? x + (255 - x) * (k - 1) : x * k))));
    return '#' + v.map((x) => x.toString(16).padStart(2, '0')).join('');
};
/** Between two #rrggbb colours. */
export const mix = (a: string, b: string, t: number) => {
    const ca = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
    const cb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
    return '#' + ca.map((x, i) => Math.round(x + (cb[i]! - x) * t).toString(16).padStart(2, '0')).join('');
};

/** A soft halo: blends the pixels already there towards a colour, strongest in the middle. */
const halo = (p: TPixels, cx: number, cy: number, r: number, hex: string, strength: number) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    for (let y = Math.floor(cy - r); y <= cy + r; y++)
        for (let x = Math.floor(cx - r); x <= cx + r; x++) {
            const d = Math.hypot(x - cx, y - cy) / r;
            if (d >= 1 || x < 0 || y < 0 || x >= p.width || y >= p.height) continue;
            const k = strength * (1 - d) * (1 - d);
            const o = getPixel(p, x, y);
            const v = [o.r, o.g, o.b].map((ch, i) => Math.round((ch + (c[i]! - ch) * k) * 255));
            setPixel(p, x, y, '#' + v.map((n) => n.toString(16).padStart(2, '0')).join(''));
        }
};

export const COLORS = {
    ink: '#1a1024',
    pink: '#ff5d8f',
    mint: '#3ddc97',
    gold: '#ffd23f',
    violet: '#b197fc',
    sky: '#5fd3ff',
    cream: '#fff4e0',
};

// ---------- the food ----------

export type TFood = 'nacatamal' | 'rosquilla' | 'vigoron' | 'quesillo' | 'dorado';

export const FOODS: Record<TFood, { name: string; points: number; speed: number; radius: number; turn: number }> = {
    nacatamal: { name: 'Nacatamal', points: 500, speed: 1, radius: 12, turn: 1 },
    quesillo: { name: 'Quesillo', points: 400, speed: 0.85, radius: 12, turn: 0.8 },
    vigoron: { name: 'Vigorón', points: 700, speed: 1.05, radius: 12, turn: 1.2 },
    rosquilla: { name: 'Rosquilla', points: 1000, speed: 1.35, radius: 9, turn: 1.9 },
    dorado: { name: 'Nacatamal dorado', points: 3000, speed: 1.6, radius: 11, turn: 2.2 },
};

export const FOOD_W = 36;
export const FOOD_H = 28;

const LEAF = { base: '#4fae45', dark: '#2e7a33', light: '#8ddd63', rib: '#2a6a2c' };
const GOLD_LEAF = { base: '#f2b632', dark: '#c47f12', light: '#ffe78a', rib: '#a5650c' };

/** A banana-leaf wing from (ax, ay) out to one side; frame 0 up, 1 level, 2 down. */
const wing = (p: TPixels, ax: number, ay: number, side: 1 | -1, frame: number, leaf = LEAF, len = 11) => {
    const dy = [-8, -1, 6][frame]!;
    const tx = ax + side * len;
    const ty = ay + dy;
    // perpendicular, for the leaf's width
    const nx = -(ty - ay);
    const ny = tx - ax;
    const nl = Math.hypot(nx, ny) || 1;
    const w = 3.2;
    const mx = (ax + tx) / 2;
    const my = (ay + ty) / 2;
    poly(p, [[ax, ay - 1], [mx + (nx / nl) * w, my + (ny / nl) * w], [tx, ty], [mx - (nx / nl) * w, my - (ny / nl) * w], [ax, ay + 1]], leaf.base);
    // the lit half of the leaf
    poly(p, [[ax, ay - 1], [mx + (nx / nl) * w * (side * (frame === 2 ? -1 : 1) > 0 ? 1 : -1), my + (ny / nl) * w * (side * (frame === 2 ? -1 : 1) > 0 ? 1 : -1)], [tx, ty]], leaf.light);
    drawLine(p, ax, ay, tx, ty, leaf.rib);
    // a couple of the leaf's cross veins
    for (const k of [0.35, 0.65]) {
        const cx = ax + (tx - ax) * k;
        const cy = ay + (ty - ay) * k;
        setPixel(p, cx + (nx / nl) * 1.5, cy + (ny / nl) * 1.5, leaf.dark);
        setPixel(p, cx - (nx / nl) * 1.5, cy - (ny / nl) * 1.5, leaf.dark);
    }
};

const nacatamalBody = (p: TPixels, cx: number, cy: number, leaf = LEAF, gold = false) => {
    const x0 = cx - 10;
    const y0 = cy - 8;
    // the parcel, a little rounded
    fillRect(p, x0 + 1, y0, 18, 16, leaf.base);
    fillRect(p, x0, y0 + 1, 20, 14, leaf.base);
    // shade on the right and the bottom, light on the top left
    fillRect(p, x0 + 14, y0 + 1, 6, 14, leaf.dark);
    fillRect(p, x0 + 1, y0 + 12, 18, 3, leaf.dark);
    fillRect(p, x0 + 2, y0 + 1, 7, 2, leaf.light);
    fillRect(p, x0 + 1, y0 + 2, 2, 7, leaf.light);
    // the leaf's veins
    for (const vx of [5, 9, 13, 17]) drawLine(p, x0 + vx, y0 + 3, x0 + vx - 1, y0 + 12, vx > 13 ? tone(leaf.dark, 0.8) : leaf.rib);
    // the folded flap on top
    poly(p, [[x0 + 2, y0 + 1], [x0 + 18, y0 + 1], [x0 + 14, y0 + 6], [x0 + 6, y0 + 6]], tone(leaf.base, 0.86));
    drawLine(p, x0 + 6, y0 + 6, x0 + 14, y0 + 6, leaf.rib);
    // the masa peeking out of a corner
    if (!gold) {
        fillRect(p, x0 + 16, y0 + 5, 3, 3, '#f5b53d');
        setPixel(p, x0 + 16, y0 + 5, '#ffd77a');
        setPixel(p, x0 + 18, y0 + 7, '#d9822b');
    }
    // the string (cabuya), tied in a cross
    const rope = gold ? '#fff6c8' : '#efe0b4';
    const ropeD = gold ? '#e0b44a' : '#b9a578';
    drawLine(p, x0, cy, x0 + 19, cy, rope);
    drawLine(p, x0 + 1, cy + 1, x0 + 19, cy + 1, ropeD);
    drawLine(p, cx, y0, cx, y0 + 15, rope);
    drawLine(p, cx + 1, y0, cx + 1, y0 + 15, ropeD);
    // the knot and its loose ends
    fillRect(p, cx - 1, cy - 1, 3, 3, rope);
    setPixel(p, cx + 1, cy + 1, ropeD);
    drawLine(p, cx + 1, cy - 1, cx + 4, cy - 4, rope);
    drawLine(p, cx, cy - 1, cx - 2, cy - 5, rope);
};

const rosquillaBody = (p: TPixels, cx: number, cy: number) => {
    fillCircle(p, cx, cy, 8, '#d38d34');
    fillCircle(p, cx - 1, cy - 1, 7, '#e8a848');
    fillCircle(p, cx - 2, cy - 2, 4, '#f6c870');
    // the hole
    fillCircle(p, cx, cy, 3, 'rgba(0,0,0,0)');
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y <= 9) setPixel(p, cx + x, cy + y, 'rgba(0,0,0,0)');
    // the hole's inner shadow
    setPixel(p, cx - 3, cy + 1, '#a8661f');
    setPixel(p, cx - 2, cy + 3, '#a8661f');
    setPixel(p, cx + 1, cy - 3, '#f6c870');
    // the toasted rim and the dots of the mould
    for (let a = 0; a < Math.PI * 2; a += 0.35) {
        const r = 7.4;
        setPixel(p, cx + Math.cos(a) * r, cy + Math.sin(a) * r, a > 0.2 && a < 2.6 ? '#9b5a1c' : '#c27a2a');
    }
    const rng = createRng(5);
    for (let i = 0; i < 9; i++) {
        const a = rng.next() * Math.PI * 2;
        const r = 4.5 + rng.next() * 2;
        setPixel(p, cx + Math.cos(a) * r, cy + Math.sin(a) * r, '#8a4a16');
    }
};

const vigoronBody = (p: TPixels, cx: number, cy: number) => {
    // the banana-leaf plate
    fillEllipse(p, cx, cy + 4, 13, 5, LEAF.dark);
    fillEllipse(p, cx, cy + 3, 13, 4, LEAF.base);
    drawLine(p, cx - 11, cy + 3, cx + 11, cy + 3, LEAF.light);
    // yuca sticks
    fillRect(p, cx - 9, cy - 2, 9, 4, '#f6ebcd');
    fillRect(p, cx - 9, cy + 1, 9, 1, '#d9c79a');
    fillRect(p, cx - 2, cy - 4, 4, 7, '#efe1bb');
    fillRect(p, cx + 1, cy - 4, 1, 7, '#d4c08e');
    // chicharrón: golden crackling with a pink edge
    fillEllipse(p, cx + 6, cy - 1, 5, 3, '#c4702f');
    fillEllipse(p, cx + 5, cy - 2, 4, 2, '#e09a52');
    for (const [x, y] of [[3, -2], [6, -3], [8, -1], [5, 0]]) setPixel(p, cx + x!, cy + y!, '#f6c98b');
    drawLine(p, cx + 2, cy + 1, cx + 10, cy + 1, '#e7a0a0');
    // the cabbage salad with tomato
    fillEllipse(p, cx - 3, cy - 4, 5, 2, '#c9ec8c');
    for (const [x, y] of [[-7, -4], [-4, -6], [-1, -5], [-5, -3], [0, -3]]) setPixel(p, cx + x!, cy + y!, '#e9fbb8');
    for (const [x, y] of [[-5, -5], [-2, -4], [1, -6]]) setPixel(p, cx + x!, cy + y!, '#ff4d3d');
};

const quesilloBody = (p: TPixels, cx: number, cy: number) => {
    // the tortilla rolled round the cheese
    fillEllipse(p, cx, cy + 1, 12, 6, '#e8cf94');
    fillEllipse(p, cx - 1, cy, 11, 5, '#f6e2b0');
    for (const [x, y] of [[-7, 1], [-3, 3], [2, -1], [6, 2], [8, -1], [-5, -2]]) {
        setPixel(p, cx + x!, cy + y!, '#c99a58');
        setPixel(p, cx + x! + 1, cy + y!, '#dbb377');
    }
    // the cheese stretching out of both ends
    fillEllipse(p, cx - 12, cy + 1, 2, 3, '#fffaf0');
    fillEllipse(p, cx + 12, cy + 1, 2, 3, '#fffaf0');
    drawLine(p, cx + 13, cy + 3, cx + 14, cy + 6, '#fffaf0');
    // the cream on top, dripping
    fillEllipse(p, cx, cy - 4, 9, 2, '#fffdf8');
    for (const x of [-6, -1, 4, 7]) drawLine(p, cx + x, cy - 3, cx + x, cy - 1 + (x % 3 === 0 ? 2 : 1), '#fffdf8');
    // pickled onion
    for (const x of [-4, 2]) {
        setPixel(p, cx + x, cy - 5, '#e86aa8');
        setPixel(p, cx + x + 1, cy - 6, '#e86aa8');
        setPixel(p, cx + x + 2, cy - 5, '#e86aa8');
    }
};

/** One food with its wings: frame 0, 1 or 2 of the flap. */
export const drawFood = (kind: TFood, frame: number): TPixels => {
    const p = createPixels(FOOD_W, FOOD_H);
    const cx = FOOD_W / 2;
    const cy = FOOD_H / 2 + 2;
    const leaf = kind === 'dorado' ? GOLD_LEAF : LEAF;
    const spread = kind === 'rosquilla' ? 7 : kind === 'vigoron' ? 11 : kind === 'quesillo' ? 11 : 9;
    const len = kind === 'rosquilla' ? 9 : 11;
    // the far wing first, a shade darker
    wing(p, cx - spread, cy - 2, -1, frame, leaf, len);
    wing(p, cx + spread, cy - 2, 1, frame, leaf, len);
    if (kind === 'nacatamal') nacatamalBody(p, cx, cy);
    else if (kind === 'dorado') nacatamalBody(p, cx, cy, GOLD_LEAF, true);
    else if (kind === 'rosquilla') rosquillaBody(p, cx, cy);
    else if (kind === 'vigoron') vigoronBody(p, cx, cy);
    else quesilloBody(p, cx, cy);
    outlinePixels(p, kind === 'dorado' ? '#6b3a06' : COLORS.ink);
    if (kind === 'dorado') {
        // glints
        for (const [x, y] of [[cx - 6, cy - 5], [cx + 4, cy + 3]]) {
            setPixel(p, x!, y!, '#ffffff');
            setPixel(p, x! + 1, y!, '#fff8d0');
        }
    }
    return p;
};

/** A small food for the HUD's row of the round's ten. */
export const drawMini = (): TPixels => {
    const p = createPixels(11, 10);
    fillRect(p, 1, 1, 9, 8, '#5cc04f');
    fillRect(p, 6, 1, 4, 8, '#3a8f3a');
    fillRect(p, 1, 1, 4, 2, '#9de77a');
    drawLine(p, 1, 5, 9, 5, '#f2e5bd');
    drawLine(p, 5, 1, 5, 8, '#f2e5bd');
    outlinePixels(p, COLORS.ink);
    return p;
};

// ---------- the aim, the cork and the sparks ----------

/** The crosshair: a ring with four ticks and a dot, outlined so it reads on any sky. */
export const drawCrosshair = (): TPixels => {
    const S = 25;
    const c = 12;
    const p = createPixels(S, S);
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const d = Math.hypot(x - c, y - c);
            if (d >= 7.5 && d <= 9.5) setPixel(p, x, y, '#ffffff');
        }
    // gaps in the ring where the ticks go in
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
        for (let k = 7; k <= 10; k++) {
            setPixel(p, c + dx! * k + dy!, c + dy! * k + dx!, 'rgba(0,0,0,0)');
            setPixel(p, c + dx! * k - dy!, c + dy! * k - dx!, 'rgba(0,0,0,0)');
        }
        for (let k = 4; k <= 11; k++) setPixel(p, c + dx! * k, c + dy! * k, '#ffffff');
    }
    setPixel(p, c, c, '#ffffff');
    outlinePixels(p, 'rgba(20,10,30,0.85)');
    return p;
};

export const drawRing = (r: number): TPixels => {
    const S = r * 2 + 2;
    const p = createPixels(S, S);
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const d = Math.hypot(x - S / 2 + 0.5, y - S / 2 + 0.5);
            if (d <= r && d >= r - 2) setPixel(p, x, y, '#ffffff');
        }
    return p;
};

export const drawGlow = (r: number): TPixels => {
    const p = createPixels(r * 2, r * 2);
    for (let k = r; k > 0; k -= 1) {
        const t = 1 - k / r;
        fillCircle(p, r, r, k, `rgba(255,255,255,${(0.02 + t * t * 0.09).toFixed(3)})`);
    }
    return p;
};

export const drawCork = (): TPixels => {
    const p = createPixels(7, 8);
    poly(p, [[1, 0], [6, 0], [5, 7], [2, 7]], '#d9a865');
    fillRect(p, 1, 0, 5, 2, '#f0c88a');
    fillRect(p, 4, 2, 2, 5, '#b98446');
    setPixel(p, 3, 4, '#a8763c');
    setPixel(p, 2, 2, '#a8763c');
    outlinePixels(p, COLORS.ink);
    return p;
};

/** A four-pointed star of light. */
export const drawSpark = (): TPixels => {
    const p = createPixels(9, 9);
    drawLine(p, 4, 0, 4, 8, 'rgba(255,255,255,0.7)');
    drawLine(p, 0, 4, 8, 4, 'rgba(255,255,255,0.7)');
    fillRect(p, 3, 3, 3, 3, '#ffffff');
    return p;
};

/** A confetti strip or a crumb: a small block tinted when used. */
export const drawBit = (w: number, h: number): TPixels => createPixels(w, h, '#ffffff');

/** A torn bit of banana leaf. */
export const drawLeafBit = (): TPixels => {
    const p = createPixels(6, 4);
    poly(p, [[0, 2], [3, 0], [6, 1], [4, 4]], LEAF.base);
    drawLine(p, 1, 2, 5, 1, LEAF.light);
    return p;
};

// ---------- Doña Lencha ----------

export type TMood = 'feliz' | 'habla' | 'brava';

/** Doña Lencha's face: a grey-streaked bun, gold hoops, an embroidered blouse. */
export const drawLencha = (mood: TMood, blink = false): TPixels => {
    const p = createPixels(30, 32);
    const SKIN = '#b97a52';
    const SKIN_L = '#d69c70';
    const SKIN_D = '#8f5a3a';
    const HAIR = '#2b1d1f';
    // the bun and hair
    fillCircle(p, 15, 5, 5, HAIR);
    fillEllipse(p, 15, 11, 10, 7, HAIR);
    drawLine(p, 12, 2, 17, 1, '#8b8396');
    drawLine(p, 9, 8, 13, 6, '#8b8396');
    // the face
    fillEllipse(p, 15, 16, 8, 9, SKIN);
    fillEllipse(p, 13, 14, 5, 6, SKIN_L);
    fillRect(p, 20, 12, 3, 10, SKIN_D);
    // hair over the forehead
    poly(p, [[7, 12], [9, 7], [15, 6], [21, 7], [23, 12], [19, 9], [12, 9]], HAIR);
    // the eyebrows and the eyes
    const brow = mood === 'brava' ? [[10, 11, 13, 12], [20, 11, 17, 12]] : [[10, 11, 13, 10], [17, 10, 20, 11]];
    for (const [a, b, c, d] of brow) drawLine(p, a!, b!, c!, d!, HAIR);
    if (blink) {
        drawLine(p, 11, 14, 13, 14, HAIR);
        drawLine(p, 17, 14, 19, 14, HAIR);
    } else if (mood === 'feliz') {
        // smiling eyes
        for (const x of [11, 17]) {
            setPixel(p, x, 14, HAIR);
            setPixel(p, x + 1, 13, HAIR);
            setPixel(p, x + 2, 14, HAIR);
        }
    } else {
        for (const x of [11, 17]) {
            fillRect(p, x, 13, 2, 2, '#ffffff');
            setPixel(p, x + 1, 14, HAIR);
            setPixel(p, x + 1, 13, HAIR);
        }
    }
    // the nose and the cheeks
    setPixel(p, 15, 16, SKIN_D);
    setPixel(p, 15, 17, SKIN_D);
    setPixel(p, 14, 18, SKIN_D);
    fillRect(p, 9, 17, 2, 1, mood === 'brava' ? '#e0504a' : '#e08a7a');
    fillRect(p, 19, 17, 2, 1, mood === 'brava' ? '#e0504a' : '#e08a7a');
    // the mouth
    if (mood === 'feliz') {
        fillRect(p, 12, 20, 6, 2, '#7a1f2c');
        fillRect(p, 13, 20, 4, 1, '#ffffff');
        setPixel(p, 11, 19, SKIN_D);
        setPixel(p, 18, 19, SKIN_D);
    } else if (mood === 'habla') {
        fillEllipse(p, 15, 21, 2, 1, '#7a1f2c');
    } else {
        drawLine(p, 12, 22, 14, 21, '#5a1620');
        drawLine(p, 15, 21, 18, 22, '#5a1620');
    }
    // gold hoops
    for (const x of [6, 23]) {
        setPixel(p, x, 18, '#ffd23f');
        setPixel(p, x, 20, '#ffd23f');
        setPixel(p, x - 1, 19, '#ffd23f');
        setPixel(p, x + 1, 19, '#c9961a');
    }
    // the neck and the blouse with embroidered flowers
    fillRect(p, 12, 24, 6, 3, SKIN_D);
    fillEllipse(p, 15, 31, 14, 5, '#fbf6ee');
    poly(p, [[10, 27], [15, 30], [20, 27], [21, 28], [15, 31], [9, 28]], '#e9ddcf');
    for (const [x, y, c] of [[6, 29, '#ff5d8f'], [10, 29, '#3ddc97'], [15, 31, '#ffd23f'], [20, 29, '#5fd3ff'], [24, 29, '#ff5d8f']] as const) {
        setPixel(p, x, y, c);
        setPixel(p, x + 1, y, c);
        setPixel(p, x, y + 1, c);
    }
    outlinePixels(p, COLORS.ink);
    return p;
};

// ---------- the feria ----------

export type TLook = {
    name: string;
    sky: string[];
    /** The far volcano and the haze at its foot. */
    far: string;
    haze: string;
    /** How lit the town is (1 full day). */
    light: number;
    warm: string;
    bush: string;
    night: boolean;
};

export const LOOKS: TLook[] = [
    { name: 'Mañana', sky: ['#6cc4f5', '#a6dcf7', '#d8f0fa', '#ffe9cf'], far: '#7fa9c9', haze: '#d8ecf5', light: 1, warm: '#ffffff', bush: '#3f9e4a', night: false },
    { name: 'Mediodía', sky: ['#2f9be6', '#5fb8f0', '#9ad6f7', '#c9ecfb'], far: '#6a9cc2', haze: '#bfe3f5', light: 1.05, warm: '#ffffff', bush: '#43a64c', night: false },
    { name: 'Tarde', sky: ['#4a7fd6', '#8aa6e0', '#f2b98a', '#ffd88a'], far: '#7d86b8', haze: '#f5d2b0', light: 0.95, warm: '#ffe2b8', bush: '#3d8f46', night: false },
    { name: 'Atardecer', sky: ['#2c2b6e', '#6b3a92', '#d1497f', '#ff7a59', '#ffc46b'], far: '#5a3f7a', haze: '#f08a7a', light: 0.72, warm: '#ffb08a', bush: '#2f6e45', night: false },
    { name: 'Noche de Gritería', sky: ['#090d2b', '#141a4d', '#2a2369', '#4a2f7a'], far: '#231d4a', haze: '#3a2c6a', light: 0.38, warm: '#8a7ad0', bush: '#173a35', night: true },
];

export const drawSky = (look: TLook, w: number, h: number, index: number): TPixels => {
    const p = createPixels(w, h);
    fillGradient(p, { colors: look.sky, bands: 14, dither: true });
    const rng = createRng(31 + index);
    if (look.night) {
        for (let i = 0; i < 120; i++) setPixel(p, rng.int(0, w - 1), rng.int(0, Math.floor(h * 0.7)), rng.next() < 0.2 ? '#ffffff' : 'rgba(210,210,255,0.55)');
        // the moon, with a soft halo
        halo(p, w * 0.82, h * 0.2, 30, '#c8c8ff', 0.35);
        fillCircle(p, w * 0.82, h * 0.2, 10, '#fff6dc');
        fillCircle(p, w * 0.82 + 4, h * 0.2 - 3, 9, look.sky[1]!);
    } else {
        const sx = index === 3 ? w * 0.22 : index === 2 ? w * 0.18 : w * 0.8;
        const sy = index === 3 ? h * 0.52 : index === 2 ? h * 0.32 : index === 1 ? h * 0.12 : h * 0.22;
        const sun = index === 3 ? '#ffe08a' : '#fff6cf';
        halo(p, sx, sy, index === 3 ? 60 : 44, index === 3 ? '#ffc878' : '#fffbe0', 0.6);
        fillCircle(p, sx, sy, 13, sun);
        fillCircle(p, sx - 3, sy - 3, 8, '#fffdf2');
    }
    return p;
};

export const drawCloud = (seed: number, night: boolean): TPixels => {
    const p = createPixels(72, 24);
    const rng = createRng(seed);
    const base = night ? 'rgba(120,110,190,0.45)' : 'rgba(255,255,255,0.92)';
    const shade = night ? 'rgba(80,70,150,0.45)' : 'rgba(214,232,246,0.95)';
    for (let i = 0; i < 6; i++) fillCircle(p, 12 + i * 9 + rng.int(-2, 2), 14 - Math.sin((i / 5) * Math.PI) * 5, 6 + rng.int(0, 4), base);
    fillRect(p, 8, 16, 56, 5, shade);
    return p;
};

/** The Mombacho, with its broken crater, and the lake's edge. */
export const drawFar = (look: TLook, w: number, h: number): TPixels => {
    const p = createPixels(w, h);
    const pts: number[][] = [[0, h], [0, h * 0.82]];
    const rng = createRng(9);
    for (let x = 0; x <= w; x += 6) {
        const t = x / w;
        // a broad cone with two peaks round the crater
        const cone = Math.max(0, 1 - Math.abs(t - 0.36) * 2.6);
        const crater = Math.abs(t - 0.36) < 0.05 ? 0.12 : 0;
        const y = h * (0.86 - cone * 0.72 + crater) + rng.range(-1.5, 1.5);
        pts.push([x, y]);
    }
    pts.push([w, h * 0.84], [w, h]);
    poly(p, pts, look.far);
    // the sunlit slope: a lighter face from the crater down the left side
    poly(p, [[w * 0.33, h * 0.3], [w * 0.36, h * 0.27], [w * 0.3, h * 0.86], [w * 0.12, h * 0.86]], tone(look.far, look.night ? 1.12 : 1.1));
    // haze at the foot
    fillGradient(p, { colors: ['rgba(0,0,0,0)', look.haze], region: { x: 0, y: Math.floor(h * 0.62), width: w, height: Math.ceil(h * 0.38) } });
    return p;
};

const WALLS = ['#f7cf6a', '#f2a0a0', '#93d3c2', '#a9b9f2', '#f5b46e', '#efe6d2', '#c9a7f0', '#8fd3f0'];

/** The town: colonial houses with tile roofs and a yellow church with two towers. */
export const drawTown = (look: TLook, w: number, h: number): TPixels => {
    const p = createPixels(w, h);
    const rng = createRng(77);
    const lit = (c: string) => (look.light >= 1 ? tone(c, look.light) : mix(tone(c, look.light), look.warm, look.night ? 0.12 : 0.18));
    const winC = look.night ? '#ffd27a' : lit('#3a2b3a');
    const church = { x: 222, w: 78 };
    const house = (x: number, hw: number, hh: number) => {
        const wall = WALLS[rng.int(0, WALLS.length - 1)]!;
        const y0 = h - hh;
        fillRect(p, x, y0, hw, hh, lit(wall));
        fillRect(p, x + hw - 3, y0, 3, hh, lit(tone(wall, 0.85)));
        // the white plinth
        fillRect(p, x, h - 4, hw, 4, lit('#f4efe6'));
        // a tile roof overhang, or a flat parapet
        if (rng.next() < 0.7) {
            poly(p, [[x - 2, y0 + 1], [x + 3, y0 - 6], [x + hw - 3, y0 - 6], [x + hw + 2, y0 + 1]], lit('#c4573f'));
            for (let k = x; k < x + hw; k += 3) drawLine(p, k, y0 - 5, k - 1, y0, lit('#97402e'));
            drawLine(p, x - 2, y0 + 1, x + hw + 2, y0 + 1, lit('#7e3426'));
        } else {
            fillRect(p, x - 1, y0 - 3, hw + 2, 3, lit(tone(wall, 1.15)));
        }
        // a tall wooden door and barred windows
        const dx = x + rng.int(3, Math.max(3, hw - 10));
        fillRect(p, dx, h - 15, 6, 11, lit('#6b3d2a'));
        fillRect(p, dx + 3, h - 15, 1, 11, lit('#4d2a1d'));
        for (let wx = x + 3; wx < x + hw - 6; wx += 10) {
            if (wx + 5 > dx - 1 && wx < dx + 7) continue;
            fillRect(p, wx, y0 + 6, 5, 7, winC);
            if (!look.night) for (let k = 1; k < 5; k += 2) drawLine(p, wx + k, y0 + 6, wx + k, y0 + 12, lit('#1f1820'));
            fillRect(p, wx - 1, y0 + 13, 7, 1, lit('#f4efe6'));
        }
    };
    let x = -4;
    while (x < w) {
        if (x + 30 > church.x && x < church.x + church.w) {
            x = church.x + church.w + 2;
            continue;
        }
        const hw = rng.int(28, 46);
        house(x, Math.min(hw, x < church.x ? church.x - x - 2 : hw), rng.int(22, 32));
        x += hw + rng.int(0, 2);
    }
    // the church
    const cx = church.x;
    const Y = '#f2c14e';
    const YD = '#d9a336';
    const R = '#c8463a';
    const Wt = '#fbf4e4';
    const top = h - 46;
    fillRect(p, cx, top, church.w, 46, lit(Y));
    // the towers, with domed caps and crosses
    for (const tx of [cx, cx + church.w - 18]) {
        fillRect(p, tx, top - 22, 18, 22, lit(Y));
        fillRect(p, tx + 14, top - 22, 4, 68, lit(YD));
        fillRect(p, tx, top - 23, 18, 2, lit(Wt));
        fillRect(p, tx + 5, top - 18, 8, 10, look.night ? '#ffcf6e' : lit('#3a2b3a'));
        fillCircle(p, tx + 9, top - 18, 4, look.night ? '#ffcf6e' : lit('#3a2b3a'));
        fillCircle(p, tx + 9, top - 25, 7, lit(R));
        fillRect(p, tx + 2, top - 25, 15, 3, lit(R));
        fillRect(p, tx + 8, top - 37, 2, 6, lit(Wt));
        fillRect(p, tx + 6, top - 35, 6, 2, lit(Wt));
    }
    // the pediment, the door, the round window and the trim
    poly(p, [[cx + 18, top], [cx + church.w / 2, top - 16], [cx + church.w - 18, top]], lit(Y));
    drawLine(p, cx + 18, top, cx + church.w / 2, top - 16, lit(Wt));
    drawLine(p, cx + church.w / 2, top - 16, cx + church.w - 18, top, lit(Wt));
    fillCircle(p, cx + church.w / 2, top - 5, 3, look.night ? '#ffcf6e' : lit(R));
    fillRect(p, cx, top, church.w, 2, lit(Wt));
    fillRect(p, cx, top + 20, church.w, 2, lit(Wt));
    for (const px of [cx + 18, cx + 30, cx + church.w - 32, cx + church.w - 20]) fillRect(p, px, top + 2, 2, 44, lit(Wt));
    fillRect(p, cx + church.w / 2 - 6, h - 20, 12, 20, lit('#5a3322'));
    fillCircle(p, cx + church.w / 2, h - 20, 6, lit('#5a3322'));
    fillRect(p, cx + church.w / 2, h - 24, 1, 24, lit('#3d2016'));
    for (const wx of [cx + 22, cx + church.w - 26]) fillRect(p, wx, top + 26, 5, 9, winC);
    fillRect(p, cx, h - 4, church.w, 4, lit(Wt));
    return p;
};

/** Strings of papel picado sagging across the sky. */
export const drawPapel = (w: number, h: number, seed: number): TPixels => {
    const p = createPixels(w, h);
    const colors = ['#ff5d8f', '#ffd23f', '#3ddc97', '#5fd3ff', '#b197fc', '#ff8a4c'];
    const rng = createRng(seed);
    const span = w + 20;
    const sag = 9;
    const yAt = (x: number) => 3 + sag * (1 - Math.pow(((x + 10) / span) * 2 - 1, 2));
    for (let x = 0; x < w; x++) setPixel(p, x, yAt(x), 'rgba(40,30,50,0.8)');
    let k = rng.int(0, 5);
    for (let x = 2; x < w - 8; x += 13) {
        const y = Math.round(yAt(x + 4));
        const c = colors[k++ % colors.length]!;
        const fw = 10;
        const fh = 12;
        fillRect(p, x, y, fw, fh, c);
        fillRect(p, x + fw - 2, y, 2, fh, tone(c, 0.82));
        // a zigzag bottom edge
        for (let i = 0; i < fw; i++) if (i % 2 === 0) setPixel(p, x + i, y + fh - 1, 'rgba(0,0,0,0)');
        // the cut-out pattern: a flower and little holes
        const hole = 'rgba(0,0,0,0)';
        setPixel(p, x + 4, y + 4, hole);
        setPixel(p, x + 5, y + 4, hole);
        setPixel(p, x + 4, y + 5, hole);
        setPixel(p, x + 5, y + 5, hole);
        for (const [dx, dy] of [[4, 2], [2, 4], [7, 4], [4, 7], [5, 7], [7, 5], [2, 5], [5, 2]]) setPixel(p, x + dx!, y + dy!, hole);
        for (let i = 1; i < fw - 1; i += 2) setPixel(p, x + i, y + 9, hole);
        fillRect(p, x, y, fw, 1, tone(c, 0.7));
    }
    return p;
};

/** Bushes and sacuanjoche flowers along the bottom of the sky, where the food comes up from. */
export const drawBushes = (look: TLook, w: number, h: number): TPixels => {
    const p = createPixels(w, h);
    const rng = createRng(13);
    const dark = tone(look.bush, 0.72);
    const light = tone(look.bush, look.night ? 1.08 : 1.25);
    for (let x = -8; x < w + 8; x += rng.int(10, 16)) {
        const r = rng.int(8, 13);
        fillCircle(p, x, h - r + 4, r, dark);
    }
    for (let x = -4; x < w + 8; x += rng.int(12, 18)) {
        const r = rng.int(7, 11);
        const y = h - r + 6;
        fillCircle(p, x, y, r, look.bush);
        fillCircle(p, x - 2, y - 3, r - 4, light);
    }
    fillRect(p, 0, h - 5, w, 5, dark);
    // grass blades
    for (let x = 0; x < w; x += 3) drawLine(p, x, h - 5, x + rng.int(-1, 1), h - 8 - rng.int(0, 3), rng.next() < 0.5 ? look.bush : light);
    // sacuanjoche: five pale petals round a yellow heart
    for (let i = 0; i < 16; i++) {
        const fx = rng.int(4, w - 4);
        const fy = rng.int(h - 18, h - 8);
        const petal = look.night ? '#d8d0f0' : '#fff7e8';
        for (const [dx, dy] of [[0, -2], [2, -1], [1, 2], [-1, 2], [-2, -1]]) setPixel(p, fx + dx!, fy + dy!, petal);
        setPixel(p, fx, fy, '#ffcf3d');
    }
    return p;
};

/** The stall's wooden counter, where the HUD sits. */
export const drawCounter = (w: number, h: number): TPixels => {
    const p = createPixels(w, h);
    fillRect(p, 0, 0, w, h, '#5a3726');
    // planks
    for (let y = 6; y < h; y += 8) fillRect(p, 0, y, w, 1, '#43281b');
    const rng = createRng(4);
    for (let i = 0; i < 70; i++) {
        const x = rng.int(0, w - 12);
        const y = rng.int(7, h - 2);
        drawLine(p, x, y, x + rng.int(4, 12), y, '#6a432f');
    }
    // the top rail, lit
    fillRect(p, 0, 0, w, 5, '#a8693f');
    fillRect(p, 0, 0, w, 1, '#e0a066');
    fillRect(p, 0, 4, w, 1, '#6e4128');
    // a striped valance hanging off the rail
    for (let x = 0; x < w; x += 12) {
        const c = (x / 12) % 2 ? '#fff1dc' : '#ff5d8f';
        poly(p, [[x, 5], [x + 12, 5], [x + 12, 8], [x + 6, 10], [x, 8]], c);
    }
    return p;
};

/** A firework's spark (tinted and fading at runtime). */
export const drawEmber = (): TPixels => {
    const p = createPixels(3, 3);
    setPixel(p, 1, 0, 'rgba(255,255,255,0.6)');
    setPixel(p, 0, 1, 'rgba(255,255,255,0.6)');
    setPixel(p, 2, 1, 'rgba(255,255,255,0.6)');
    setPixel(p, 1, 2, 'rgba(255,255,255,0.6)');
    setPixel(p, 1, 1, '#ffffff');
    return p;
};
