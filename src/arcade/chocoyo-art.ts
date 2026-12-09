// Pixel art and level layouts for Chocoyos en Fila: Chela the chocoyo (a green Pacific parakeet,
// the bird that nests inside the Masaya volcano's crater) leading her flock in a line across the
// valley. Everything is seen from above; the birds are drawn facing right and turned by the sprite.
import { createPixels, drawLine, fillCircle, fillEllipse, fillPolygon, fillRect, getPixel, outlinePixels, setPixel } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { createRng } from '../world/map';

const poly = (p: TPixels, pts: number[][], color: string) => fillPolygon(p, pts.map(([x, y]) => ({ x: x!, y: y! })), color);

/** Darkens (k < 1) or lightens (k > 1) a #rrggbb colour. */
export const tone = (hex: string, k: number) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const v = c.map((x) => Math.max(0, Math.min(255, Math.round(k > 1 ? x + (255 - x) * (k - 1) : x * k))));
    return '#' + v.map((x) => x.toString(16).padStart(2, '0')).join('');
};
export const mix = (a: string, b: string, t: number) => {
    const ca = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
    const cb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
    return '#' + ca.map((x, i) => Math.round(x + (cb[i]! - x) * t).toString(16).padStart(2, '0')).join('');
};
/** Blends the pixels already there towards a colour, strongest in the middle. */
const halo = (p: TPixels, cx: number, cy: number, r: number, hex: string, strength: number) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
    for (let y = Math.floor(cy - r); y <= cy + r; y++)
        for (let x = Math.floor(cx - r); x <= cx + r; x++) {
            const d = Math.hypot(x - cx, y - cy) / r;
            if (d >= 1 || x < 0 || y < 0 || x >= p.width || y >= p.height) continue;
            const k = strength * (1 - d) * (1 - d);
            const o = getPixel(p, x, y);
            if (o.a === 0) continue;
            const v = [o.r, o.g, o.b].map((ch, i) => Math.round((ch + (c[i]! - ch) * k) * 255));
            setPixel(p, x, y, '#' + v.map((n) => n.toString(16).padStart(2, '0')).join(''));
        }
};

export const COLORS = {
    ink: '#10151f',
    pink: '#ff5da2',
    green: '#46d66a',
    mint: '#7ef0a8',
    gold: '#ffd23f',
    sky: '#5fd3ff',
    cream: '#fff4e0',
    coral: '#ff7a59',
    red: '#ff4d5e',
};

export const CELL = 12;

// ---------- the birds ----------

const BIRD = { body: '#3fcf5a', light: '#8af59a', dark: '#1f8a3e', tip: '#1b6b5a', line: '#0c3320', beak: '#f6e6bf', beakD: '#b8976a' };
const CHICK = { body: '#6fe07c', light: '#b6ffb8', dark: '#35a552', tip: '#2f8a6c', line: '#123d26', beak: '#fff1cc', beakD: '#c7a777' };

/**
 * A chocoyo from above, facing right. frame 0: wings folded, 1: half open, 2: spread.
 * 'chela' is the leader (bigger, with her pink band), 'chick' one of the chocoyitos.
 */
export const drawBird = (kind: 'chela' | 'chick', frame: number): TPixels => {
    const big = kind === 'chela';
    const S = big ? 20 : 16;
    const K = big ? BIRD : CHICK;
    const p = createPixels(S, S);
    const cx = S / 2 - 1;
    const cy = S / 2;
    const u = S / 16;
    // the long pointed tail
    poly(p, [[cx - 2 * u, cy - 2 * u], [1, cy - 0.5], [1, cy + 0.5], [cx - 2 * u, cy + 2 * u]], K.dark);
    drawLine(p, Math.round(cx - 2 * u), cy, 2, cy, K.tip);
    // the wings
    const wing = (side: 1 | -1) => {
        const sy = (y: number) => cy + side * y;
        if (frame === 0) poly(p, [[cx + 2 * u, sy(2 * u)], [cx - 4 * u, sy(3.2 * u)], [cx - 5.5 * u, sy(1)]], K.dark);
        else if (frame === 1) {
            poly(p, [[cx + 2 * u, sy(1.5 * u)], [cx - 1 * u, sy(6.2 * u)], [cx - 4 * u, sy(6.4 * u)], [cx - 5 * u, sy(1.5 * u)]], K.dark);
            drawLine(p, Math.round(cx + 1.5 * u), Math.round(sy(1.8 * u)), Math.round(cx - 1 * u), Math.round(sy(6 * u)), K.light);
            drawLine(p, Math.round(cx - 4 * u), Math.round(sy(6.2 * u)), Math.round(cx - 2 * u), Math.round(sy(6.2 * u)), K.tip);
        } else {
            poly(p, [[cx + 2 * u, sy(1.5 * u)], [cx + 1 * u, sy(7.2 * u)], [cx - 3 * u, sy(7.4 * u)], [cx - 5 * u, sy(1.5 * u)]], K.dark);
            drawLine(p, Math.round(cx + 1.6 * u), Math.round(sy(1.8 * u)), Math.round(cx + 1 * u), Math.round(sy(7 * u)), K.light);
            drawLine(p, Math.round(cx - 3 * u), Math.round(sy(7.2 * u)), Math.round(cx), Math.round(sy(7.2 * u)), K.tip);
        }
    };
    wing(-1);
    wing(1);
    // the body and the head
    fillEllipse(p, cx - 0.5 * u, cy, 4.2 * u, 3 * u, K.body);
    fillEllipse(p, cx - 0.5 * u, cy - 1 * u, 3 * u, 1.3 * u, K.light);
    const hx = cx + 4 * u;
    const hr = 2.6 * u;
    fillCircle(p, hx, cy, hr, K.body);
    fillCircle(p, hx - 0.4 * u, cy - 0.8 * u, hr * 0.55, K.light);
    // the beak, hooked and pale
    fillRect(p, Math.round(hx + hr - 1), cy - 1, Math.max(2, Math.round(1.6 * u)), 2, K.beak);
    setPixel(p, Math.round(hx + hr - 1 + Math.max(2, Math.round(1.6 * u))), cy, K.beakD);
    // the eyes, one each side of the head, with the pale ring parakeets have
    for (const side of [-1, 1]) {
        const ey = Math.round(cy + side * (hr - 0.6));
        setPixel(p, Math.round(hx), ey, '#fff6e0');
        setPixel(p, Math.round(hx) + 1, ey, '#141018');
    }
    if (big) {
        // Chela's pink band across the crown, its ends flying behind
        drawLine(p, Math.round(hx - 1), Math.round(cy - hr), Math.round(hx - 1), Math.round(cy + hr), COLORS.pink);
        drawLine(p, Math.round(hx - 2), Math.round(cy - hr + 1), Math.round(hx - 2), Math.round(cy + hr - 1), '#ff9ccb');
        setPixel(p, Math.round(hx - 3), cy - 1, COLORS.pink);
        setPixel(p, Math.round(hx - 4), cy - 2, COLORS.pink);
        // a few orange-red feathers on the face, like the real ones
        setPixel(p, Math.round(hx + 1), cy, '#ff7a3a');
    }
    outlinePixels(p, K.line);
    return p;
};

/** A chocoyito waiting to be picked up: sitting, wings folded, looking up. */
export const drawWaiting = (): TPixels => {
    const p = createPixels(14, 14);
    const K = CHICK;
    fillEllipse(p, 7, 8, 4, 4, K.body);
    fillEllipse(p, 6, 7, 2, 2, K.light);
    fillEllipse(p, 7, 5, 3, 3, K.body);
    fillCircle(p, 6, 4, 1, K.light);
    fillRect(p, 3, 8, 2, 3, K.dark);
    fillRect(p, 9, 8, 2, 3, K.dark);
    setPixel(p, 5, 5, '#141018');
    setPixel(p, 9, 5, '#141018');
    fillRect(p, 7, 6, 1, 2, K.beak);
    setPixel(p, 6, 6, K.beak);
    outlinePixels(p, K.line);
    return p;
};

/** A soft dark ellipse under a bird, drawn on the ground. */
export const drawShadow = (w: number, h: number): TPixels => {
    const p = createPixels(w, h);
    fillEllipse(p, w / 2 - 0.5, h / 2 - 0.5, w / 2 - 0.5, h / 2 - 0.5, 'rgba(0,0,0,0.22)');
    fillEllipse(p, w / 2 - 0.5, h / 2 - 0.5, w / 2 - 2.5, h / 2 - 1.5, 'rgba(0,0,0,0.14)');
    return p;
};

// ---------- the fruit ----------

export type TFruit = 'jocote' | 'mango' | 'pitahaya' | 'marañon';
export const FRUITS: Record<TFruit, { name: string; points: number; color: string }> = {
    jocote: { name: 'Jocote', points: 150, color: '#ff6a3d' },
    mango: { name: 'Mango', points: 250, color: '#ffc23a' },
    marañon: { name: 'Marañón', points: 350, color: '#ff4d5e' },
    pitahaya: { name: 'Pitahaya', points: 500, color: '#ff4fa3' },
};

export const drawFruit = (kind: TFruit): TPixels => {
    const p = createPixels(14, 14);
    if (kind === 'jocote') {
        fillEllipse(p, 7, 8, 4, 3.5, '#e8452a');
        fillEllipse(p, 6, 9, 3, 2.5, '#ff7a3a');
        fillEllipse(p, 8, 7, 2, 1.5, '#ffb13b');
        setPixel(p, 5, 6, '#fff0c0');
        drawLine(p, 7, 4, 8, 2, '#5a3a1a');
        poly(p, [[8, 3], [12, 1], [11, 4]], '#4fae45');
    } else if (kind === 'mango') {
        fillEllipse(p, 7, 7, 5, 4, '#ff8a2a');
        fillEllipse(p, 6, 8, 4, 3, '#ffb02e');
        fillEllipse(p, 5, 6, 2, 1.5, '#ffe27a');
        fillCircle(p, 10, 6, 2, '#e85a2a');
        poly(p, [[10, 3], [13, 1], [12, 4]], '#3f9e3a');
        setPixel(p, 4, 5, '#fff6d0');
    } else if (kind === 'marañon') {
        // the cashew apple with its grey nut hanging below
        fillEllipse(p, 7, 6, 4, 4, '#e8323e');
        fillEllipse(p, 6, 5, 3, 3, '#ff6a4a');
        fillEllipse(p, 8, 7, 2, 2, '#ffbf3a');
        setPixel(p, 5, 4, '#fff0c0');
        poly(p, [[5, 10], [8, 9], [10, 11], [9, 13], [6, 13]], '#9a8a7a');
        drawLine(p, 6, 12, 9, 12, '#7a6a5a');
    } else {
        // pitahaya: magenta with green-tipped scales
        fillEllipse(p, 7, 7, 4.5, 5, '#e8257e');
        fillEllipse(p, 6, 6, 3, 3.5, '#ff4fa3');
        for (const [x, y] of [[3, 4], [11, 5], [4, 10], [10, 10], [7, 2], [7, 12]]) {
            setPixel(p, x!, y!, '#8ae05a');
            setPixel(p, x! + (x! < 7 ? -1 : 1), y! - 1, '#4fae45');
        }
        setPixel(p, 5, 5, '#ffd0e8');
    }
    outlinePixels(p, '#2a1018');
    return p;
};

// ---------- small effects ----------

export const drawGlow = (r: number): TPixels => {
    const p = createPixels(r * 2, r * 2);
    for (let k = r; k > 0; k -= 1) {
        const t = 1 - k / r;
        fillCircle(p, r, r, k, `rgba(255,255,255,${(0.02 + t * t * 0.09).toFixed(3)})`);
    }
    return p;
};
export const drawRing = (r: number): TPixels => {
    const S = r * 2 + 2;
    const p = createPixels(S, S);
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const d = Math.hypot(x - S / 2 + 0.5, y - S / 2 + 0.5);
            if (d <= r && d >= r - 1.6) setPixel(p, x, y, '#ffffff');
        }
    return p;
};
export const drawSpark = (): TPixels => {
    const p = createPixels(7, 7);
    drawLine(p, 3, 0, 3, 6, 'rgba(255,255,255,0.7)');
    drawLine(p, 0, 3, 6, 3, 'rgba(255,255,255,0.7)');
    fillRect(p, 2, 2, 3, 3, '#ffffff');
    return p;
};
export const drawFeather = (): TPixels => {
    const p = createPixels(7, 3);
    poly(p, [[0, 1], [3, 0], [6, 1], [3, 2]], '#ffffff');
    drawLine(p, 0, 1, 6, 1, 'rgba(255,255,255,0.6)');
    return p;
};
export const drawDot = (s: number): TPixels => createPixels(s, s, '#ffffff');

/** A sulphur cloud from the volcano, soft and lumpy. Tinted when used. */
export const drawCloud = (r: number, seed: number): TPixels => {
    const S = r * 2 + 4;
    const p = createPixels(S, S);
    const rng = createRng(seed);
    const blobs = Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * Math.PI * 2 + rng.next() * 0.5;
        const d = i === 0 ? 0 : r * 0.45;
        return { x: S / 2 + Math.cos(a) * d, y: S / 2 + Math.sin(a) * d, r: r * (i === 0 ? 0.6 : 0.45 + rng.next() * 0.12) };
    });
    for (const b of blobs) fillCircle(p, b.x, b.y, b.r, 'rgba(255,255,255,0.45)');
    for (const b of blobs) fillCircle(p, b.x - b.r * 0.2, b.y - b.r * 0.25, b.r * 0.65, 'rgba(255,255,255,0.35)');
    return p;
};

/** The circle the hawk aims at, shrinking as it comes. */
export const drawReticle = (): TPixels => {
    const p = createPixels(26, 26);
    for (let y = 0; y < 26; y++)
        for (let x = 0; x < 26; x++) {
            const d = Math.hypot(x - 12.5, y - 12.5);
            if (d <= 12 && d >= 10.5) setPixel(p, x, y, '#ffffff');
        }
    for (const [x, y, w, h] of [[12, 0, 2, 6], [12, 20, 2, 6], [0, 12, 6, 2], [20, 12, 6, 2]]) fillRect(p, x!, y!, w!, h!, '#ffffff');
    return p;
};

/** The gavilán diving, seen from above: dark brown, wings spread, facing down. */
export const drawHawk = (frame: number): TPixels => {
    const p = createPixels(40, 26);
    const B = '#5a3a24';
    const D = '#3a2216';
    const L = '#9a6a3e';
    const sweep = frame === 0 ? 0 : 3;
    for (const side of [-1, 1]) {
        const x = (v: number) => 20 + side * v;
        poly(p, [[x(2), 8], [x(18), 4 + sweep], [x(19), 8 + sweep], [x(14), 12 + sweep], [x(3), 14]], B);
        drawLine(p, x(4), 9, x(17), 5 + sweep, L);
        for (let i = 0; i < 4; i++) drawLine(p, x(12 + i * 2), 9 + sweep, x(13 + i * 2), 12 + sweep - i, D);
    }
    fillEllipse(p, 20, 12, 4, 7, B);
    fillEllipse(p, 20, 10, 2, 4, L);
    poly(p, [[17, 18], [23, 18], [24, 24], [16, 24]], D);
    fillCircle(p, 20, 6, 3, '#6a4a2e');
    setPixel(p, 18, 6, '#ffd23f');
    setPixel(p, 22, 6, '#ffd23f');
    fillRect(p, 19, 8, 2, 2, '#f0c040');
    outlinePixels(p, '#1a0e08');
    return p;
};

/** A fumarole's vent: a dark mouth in the crater floor with a hot rim. */
export const drawVent = (hot: boolean): TPixels => {
    const p = createPixels(CELL, CELL);
    fillCircle(p, 5.5, 5.5, 5.5, '#2a2024');
    fillCircle(p, 5.5, 5.5, 4, hot ? '#ff8a2a' : '#4a3a36');
    fillCircle(p, 5.5, 5.5, 2.5, hot ? '#ffe27a' : '#1a1214');
    return p;
};

/** The nest: a hollow in the rock, glowing once it opens. */
export const drawNest = (open: boolean): TPixels => {
    const p = createPixels(CELL + 6, CELL + 6);
    fillCircle(p, 8.5, 8.5, 8.5, '#7a5a3a');
    fillCircle(p, 8.5, 8, 7, '#a07a4e');
    // the twigs around it
    for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        drawLine(p, Math.round(8.5 + Math.cos(a) * 5), Math.round(8.5 + Math.sin(a) * 5), Math.round(8.5 + Math.cos(a + 0.6) * 8), Math.round(8.5 + Math.sin(a + 0.6) * 8), '#5a3a1e');
    }
    fillCircle(p, 8.5, 8.5, 4.5, open ? '#ffe9a0' : '#2a1a10');
    if (open) fillCircle(p, 8.5, 8.5, 2.5, '#ffffff');
    else fillCircle(p, 8.5, 9.5, 3, '#140a06');
    return p;
};

/** A plume of sulphur bursting out of a vent. */
export const drawPlume = (): TPixels => {
    const p = createPixels(36, 36);
    const rng = createRng(77);
    for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2;
        const d = i === 0 ? 0 : 8 + rng.next() * 3;
        const r = i === 0 ? 10 : 6 + rng.next() * 3;
        fillCircle(p, 18 + Math.cos(a) * d, 18 + Math.sin(a) * d, r, 'rgba(255,255,255,0.55)');
    }
    for (let i = 0; i < 6; i++) fillCircle(p, 15 + rng.next() * 6, 14 + rng.next() * 6, 3 + rng.next() * 3, 'rgba(255,255,255,0.35)');
    return p;
};

// ---------- portraits for the story ----------

export type TMood = 'habla' | 'feliz';

/** Doña Lapa, the old scarlet macaw who looks after the valley's birds. */
export const drawLapa = (mood: TMood, blink = false): TPixels => {
    const p = createPixels(32, 32);
    const R = '#e8322e';
    const RL = '#ff6a4a';
    const RD = '#a81e22';
    // the head and the crown
    fillEllipse(p, 15, 15, 12, 13, R);
    fillEllipse(p, 12, 10, 7, 6, RL);
    fillRect(p, 23, 8, 3, 14, RD);
    // the bare white face with its thin lines
    fillEllipse(p, 16, 17, 7, 6, '#f6efe6');
    for (let i = 0; i < 3; i++) drawLine(p, 11, 15 + i * 2, 15, 16 + i * 2, '#c8b8b0');
    // the eye
    if (blink) drawLine(p, 13, 15, 17, 15, '#2a1418');
    else {
        fillCircle(p, 15, 15, 2, '#ffd23f');
        fillRect(p, 15, 14, 1, 2, '#1a0e10');
    }
    // the great hooked beak: pale on top, black below
    poly(p, [[20, 12], [28, 14], [30, 20], [27, 25], [26, 20], [20, 19]], '#f2e2c8');
    poly(p, [[21, 19], [26, 20], [25, 25], [21, 23]], '#1e1a1c');
    if (mood === 'habla') poly(p, [[21, 21], [25, 21], [24, 24], [21, 23]], '#6a1a26');
    drawLine(p, 22, 13, 27, 15, '#ffffff');
    // the blue and yellow of the wing peeking in below
    fillRect(p, 4, 27, 10, 4, '#ffd23f');
    fillRect(p, 14, 27, 12, 4, '#2a7ae8');
    if (mood === 'feliz') {
        setPixel(p, 9, 19, '#ff9ab0');
        setPixel(p, 10, 19, '#ff9ab0');
    }
    outlinePixels(p, '#2a0e10');
    return p;
};

/** Chela, close up. */
export const drawChela = (mood: TMood, blink = false): TPixels => {
    const p = createPixels(32, 32);
    const K = BIRD;
    fillEllipse(p, 15, 17, 11, 12, K.body);
    fillEllipse(p, 12, 12, 7, 6, K.light);
    fillRect(p, 22, 12, 3, 12, K.dark);
    // the pink band
    poly(p, [[5, 8], [24, 5], [25, 9], [6, 12]], COLORS.pink);
    drawLine(p, 6, 9, 24, 6, '#ff9ccb');
    poly(p, [[4, 9], [0, 6], [1, 12]], COLORS.pink);
    // the eye with its pale ring
    fillCircle(p, 15, 16, 3, '#fff6e0');
    if (blink) drawLine(p, 13, 16, 17, 16, '#141018');
    else fillCircle(p, 15.5, 16, 1.5, '#141018');
    setPixel(p, 14, 15, '#ffffff');
    // the beak
    poly(p, [[20, 15], [27, 17], [28, 22], [25, 24], [21, 22]], K.beak);
    poly(p, [[21, 22], [25, 23], [24, 26], [21, 25]], mood === 'habla' ? '#5a2a2a' : K.beakD);
    drawLine(p, 21, 16, 26, 18, '#ffffff');
    // red-orange feathers on the cheek
    setPixel(p, 10, 20, '#ff7a3a');
    setPixel(p, 11, 21, '#ff7a3a');
    if (mood === 'feliz') {
        setPixel(p, 9, 22, '#ff9ab0');
        setPixel(p, 10, 22, '#ff9ab0');
    }
    outlinePixels(p, K.line);
    return p;
};

/** The menu's icon: Chela and two chocoyitos in a line. */
export const drawChocoyosIcon = (): TPixels => {
    const p = createPixels(48, 24);
    const chick = drawBird('chick', 1);
    const chela = drawBird('chela', 2);
    const put = (src: TPixels, x: number, y: number) => {
        for (let j = 0; j < src.height; j++)
            for (let i = 0; i < src.width; i++) {
                const c = getPixel(src, i, j);
                if (c.a > 0) setPixel(p, x + i, y + j, c);
            }
    };
    put(chick, 0, 6);
    put(chick, 13, 4);
    put(chela, 27, 2);
    return p;
};

// ---------- the stages ----------

/** What a cell of the field holds. */
export const T = {
    libre: 0,
    roca: 1,
    agua: 2,
    maceta: 3,
    puesto: 4,
    lava: 5,
    arbol: 6,
    fumarola: 7,
    /** Free, but no bird can get there: nothing is ever put in it. */
    cerrado: 8,
} as const;

export type TLook = {
    name: string;
    short: string;
    grass: [string, string];
    speck: string[];
    hedge: string[];
    /** Volcanic ash in place of grass. */
    ash?: boolean;
    night?: boolean;
};

export const LOOKS: TLook[] = [
    { name: 'La Laguna de Masaya', short: 'Laguna', grass: ['#2f7457', '#2b6c51'], speck: ['#3f8a66', '#ffe27a', '#d8f0e0', '#235a44'], hedge: ['#1f6a3a', '#2e8a48', '#46a85a', '#7ad884'] },
    { name: 'Los viveros de Catarina', short: 'Catarina', grass: ['#5c6e3a', '#566836'], speck: ['#6e8248', '#ff8ac0', '#ffd23f', '#465a2c'], hedge: ['#2a6a2a', '#3e8a36', '#62ac48', '#a0e070'] },
    { name: 'El mercado de Masaya', short: 'Mercado', grass: ['#a8835e', '#a07c58'], speck: ['#b8946e', '#8a6a4a', '#e8d4b8', '#7a5c40'], hedge: ['#7a3a2a', '#a8523a', '#d0744a', '#f0a070'] },
    { name: 'El humo del volcán', short: 'Humo', grass: ['#5e6248', '#585c44'], speck: ['#6e7254', '#c8c06a', '#4a4e38', '#7a7e60'], hedge: ['#3a3a3a', '#545050', '#6e6862', '#8e867a'] },
    { name: 'El cráter Santiago', short: 'Cráter', grass: ['#4a3c3e', '#443638'], speck: ['#5e4c4c', '#ff8a2a', '#34282a', '#6a5656'], hedge: ['#1e1416', '#2e2224', '#4a3436', '#ff6a2a'], ash: true, night: true },
    { name: 'Vuelo libre', short: 'Libre', grass: ['#2a5f6e', '#275867'], speck: ['#36707e', '#ffe27a', '#d0eef0', '#1e4a56'], hedge: ['#1e5a5a', '#2a7a6e', '#40a088', '#86e0bc'] },
];

export type TLayout = {
    cells: Uint8Array;
    nest: { x: number; y: number };
    vents: { x: number; y: number }[];
    start: { x: number; y: number };
    /** Free cells a bird can reach from the start. */
    open: number[];
};

/** The field of a stage (0 to 4, 5 is the free flight), for any number of rows. */
export const buildLayout = (stage: number, cols: number, rows: number): TLayout => {
    const cells = new Uint8Array(cols * rows);
    const set = (x: number, y: number, t: number) => {
        if (x >= 0 && y >= 0 && x < cols && y < rows) cells[y * cols + x] = t;
    };
    const rect = (x: number, y: number, w: number, h: number, t: number) => {
        for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) set(x + i, y + j, t);
    };
    const mid = Math.floor(rows / 2);
    const start = { x: 3, y: mid };
    let nest = { x: cols - 3, y: mid };
    const vents: { x: number; y: number }[] = [];
    const rng = createRng(stage * 7919 + 13);

    if (stage === 0) {
        // the lagoon's shore: a pond and a few rocks
        const px = Math.round(cols * 0.6);
        const py = mid;
        for (let y = 0; y < rows; y++)
            for (let x = 0; x < cols; x++) if (((x - px) / 4.4) ** 2 + ((y - py) / 2.9) ** 2 <= 1) set(x, y, T.agua);
        for (const [x, y] of [[8, 2], [9, rows - 3], [cols - 6, 2], [cols - 7, rows - 3], [Math.round(cols * 0.35), mid - 4], [Math.round(cols * 0.35), mid + 4]]) set(x!, y!, T.roca);
        nest = { x: cols - 2, y: 1 };
    } else if (stage === 1) {
        // the nurseries: rows of flower pots with gaps to slip through
        for (const y of [Math.round(rows * 0.27), Math.round(rows * 0.73) - 1])
            for (let x = 7; x < cols - 5; x++) if ((x - 7) % 7 < 4) set(x, y, T.maceta);
        for (let y = mid - 1; y <= mid + 1; y++) set(Math.round(cols * 0.5), y, T.arbol);
        nest = { x: cols - 2, y: mid };
    } else if (stage === 2) {
        // the market: stalls in blocks, with aisles between them
        const top = 2;
        const bottom = rows - 4;
        for (let bx = 7; bx + 3 < cols - 2; bx += 6) {
            rect(bx, top, 3, 2, T.puesto);
            rect(bx, bottom, 3, 2, T.puesto);
            if (((bx - 7) / 6) % 2 === 1) rect(bx, mid - 1, 3, 2, T.puesto);
        }
        nest = { x: cols - 2, y: rows - 2 };
    } else if (stage === 3) {
        // the volcano's slope: lava rocks lying about
        for (let i = 0; i < 16; i++) {
            const x = 7 + Math.floor(rng.next() * (cols - 10));
            const y = 1 + Math.floor(rng.next() * (rows - 2));
            set(x, y, T.lava);
            if (rng.next() < 0.5) set(x + 1, y, T.lava);
            else if (rng.next() < 0.5) set(x, y + 1, T.lava);
        }
        nest = { x: cols - 2, y: 1 };
    } else if (stage === 4) {
        // the crater: a ring of lava rock with four gaps, fumaroles around, the nest in the middle
        const x0 = 6;
        const x1 = cols - 7;
        const y0 = 2;
        const y1 = rows - 3;
        const cxm = Math.floor((x0 + x1) / 2);
        for (let x = x0; x <= x1; x++) {
            if (Math.abs(x - cxm) > 1) {
                set(x, y0, T.lava);
                set(x, y1, T.lava);
            }
        }
        for (let y = y0; y <= y1; y++) {
            if (Math.abs(y - mid) > 1) {
                set(x0, y, T.lava);
                set(x1, y, T.lava);
            }
        }
        for (const [x, y] of [[x0 + 3, y0 + 3], [x1 - 3, y0 + 3], [x0 + 3, y1 - 3], [x1 - 3, y1 - 3], [Math.round(cols * 0.12), 1], [Math.round(cols * 0.12), rows - 2], [cols - 3, Math.round(rows * 0.25)], [cols - 3, Math.round(rows * 0.75)]]) {
            set(x!, y!, T.fumarola);
            vents.push({ x: x!, y: y! });
        }
        nest = { x: cxm, y: mid };
    } else {
        // free flight: open grass with four trees
        for (const [x, y] of [[Math.round(cols * 0.3), Math.round(rows * 0.3)], [Math.round(cols * 0.7), Math.round(rows * 0.3)], [Math.round(cols * 0.3), Math.round(rows * 0.7)], [Math.round(cols * 0.7), Math.round(rows * 0.7)]]) set(x!, y!, T.arbol);
        nest = { x: -1, y: -1 };
    }
    // keep the start clear
    for (let x = 1; x < 9; x++) set(x, start.y, T.libre);
    if (nest.x >= 0) set(nest.x, nest.y, T.libre);
    // every free cell the flock can't reach is closed, so nothing waits there
    const seen = new Uint8Array(cols * rows);
    const queue = [start.y * cols + start.x];
    seen[queue[0]!] = 1;
    while (queue.length) {
        const i = queue.pop()!;
        const x = i % cols;
        const y = (i / cols) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx!;
            const ny = y + dy!;
            if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
            const j = ny * cols + nx;
            if (!seen[j] && cells[j] === T.libre) {
                seen[j] = 1;
                queue.push(j);
            }
        }
    }
    const open: number[] = [];
    for (let i = 0; i < cells.length; i++) {
        if (cells[i] !== T.libre) continue;
        if (seen[i]) open.push(i);
        else cells[i] = T.cerrado;
    }
    return { cells, nest, vents, start, open };
};

/**
 * The whole screen for a stage: the hedge around, the ground in soft squares, and the stage's
 * obstacles painted in. fx, fy: where the field's top-left corner is, in this picture.
 */
export const drawField = (look: TLook, layout: TLayout, w: number, h: number, fx: number, fy: number, cols: number, rows: number, seed: number): TPixels => {
    const p = createPixels(w, h, look.hedge[0]);
    const rng = createRng(seed);
    const r = () => rng.next();
    const C = CELL;
    // the hedge (or the crater's rock): overlapping blobs
    for (let i = 0; i < (w * h) / 40; i++) {
        const x = r() * w;
        const y = r() * h;
        const k = Math.floor(r() * 3);
        fillCircle(p, x, y, 2 + r() * 4, look.hedge[k]!);
        if (!look.ash) fillCircle(p, x - 1, y - 1, 1 + r(), look.hedge[Math.min(3, k + 1)]!);
    }
    if (look.ash) for (let i = 0; i < 40; i++) halo(p, r() * w, r() * h, 3 + r() * 5, '#ff6a2a', 0.5);
    // a dark rim where the hedge meets the field
    fillRect(p, fx - 2, fy - 2, cols * C + 4, rows * C + 4, tone(look.hedge[0]!, 0.6));
    // the ground
    for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) fillRect(p, fx + x * C, fy + y * C, C, C, look.grass[(x + y) % 2]!);
    for (let i = 0; i < cols * rows * 0.9; i++) {
        const x = fx + Math.floor(r() * cols * C);
        const y = fy + Math.floor(r() * rows * C);
        const c = look.speck[Math.floor(r() * look.speck.length)]!;
        setPixel(p, x, y, c);
        if (!look.ash && r() < 0.35) setPixel(p, x, y - 1, look.speck[0]!);
    }
    // a soft light from the top-left, and a darker edge under the hedge
    halo(p, fx + cols * C * 0.3, fy + rows * C * 0.25, rows * C * 0.9, look.night ? '#ff8a4a' : '#ffffff', look.night ? 0.12 : 0.1);
    for (let i = 0; i < 4; i++) {
        const c = `rgba(0,0,0,${0.14 - i * 0.03})`;
        fillRect(p, fx, fy + i, cols * C, 1, c);
        fillRect(p, fx + i, fy, 1, rows * C, c);
    }

    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= cols || y >= rows ? -1 : layout.cells[y * cols + x]!);
    for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
            const t = at(x, y);
            const X = fx + x * C;
            const Y = fy + y * C;
            if (t === T.agua) {
                fillRect(p, X, Y, C, C, '#2f8fd0');
                if (at(x, y - 1) !== T.agua) fillRect(p, X, Y, C, 2, '#9adcf8');
                if (at(x, y + 1) !== T.agua) fillRect(p, X, Y + C - 2, C, 2, '#1f6aa0');
                if (at(x - 1, y) !== T.agua) fillRect(p, X, Y, 2, C, '#7ac8f0');
                if (at(x + 1, y) !== T.agua) fillRect(p, X + C - 2, Y, 2, C, '#1f6aa0');
                // round off the outer corners of the pond
                const g = look.grass[(x + y) % 2]!;
                const corner = (ox: number, oy: number, dx: number, dy: number) => {
                    if (at(x + dx, y) === T.agua || at(x, y + dy) === T.agua) return;
                    for (let k = 0; k < 4; k++) for (let m = 0; m < 4 - k; m++) setPixel(p, X + ox + dx * -k * 0 + (dx < 0 ? k : C - 1 - k), Y + oy + (dy < 0 ? m : C - 1 - m), g);
                };
                corner(0, 0, -1, -1);
                corner(0, 0, 1, -1);
                corner(0, 0, -1, 1);
                corner(0, 0, 1, 1);
                if (r() < 0.35) {
                    fillEllipse(p, X + 3 + r() * 5, Y + 3 + r() * 5, 2.5, 2, '#4fbe5a');
                    if (r() < 0.4) setPixel(p, X + 6, Y + 6, '#ffb0d0');
                } else drawLine(p, X + 2, Y + 4 + Math.floor(r() * 4), X + 6, Y + 4 + Math.floor(r() * 4), '#6ac0ee');
            } else if (t === T.roca || t === T.lava) {
                const lava = t === T.lava;
                fillEllipse(p, X + 6.5, Y + 8, 6, 4, 'rgba(0,0,0,0.25)');
                fillEllipse(p, X + 5.5, Y + 6, 5.5, 5, lava ? '#2a2226' : '#7a7a86');
                fillEllipse(p, X + 4.5, Y + 4.5, 3.5, 3, lava ? '#3e3438' : '#a0a0ae');
                setPixel(p, X + 3, Y + 3, lava ? '#5a4c50' : '#d0d0dc');
                if (lava) {
                    drawLine(p, X + 3, Y + 7, X + 7, Y + 6, '#ff6a2a');
                    setPixel(p, X + 8, Y + 8, '#ffb03a');
                } else fillRect(p, X + 6, Y + 2, 3, 1, '#6aae5a');
            } else if (t === T.maceta) {
                fillEllipse(p, X + 6.5, Y + 8.5, 5.5, 3.5, 'rgba(0,0,0,0.25)');
                fillCircle(p, X + 5.5, Y + 5.5, 5, '#b8562e');
                fillCircle(p, X + 5.5, Y + 5.5, 4, '#5a3a22');
                const flower = ['#ff5da2', '#ffd23f', '#ff7a59', '#b197fc', '#ffffff'][Math.floor(r() * 5)]!;
                fillCircle(p, X + 5.5, Y + 5, 3, '#3e9e3a');
                for (const [dx, dy] of [[-2, -1], [1, -2], [2, 1], [-1, 2], [0, 0]]) setPixel(p, X + 5 + dx!, Y + 5 + dy!, flower);
            } else if (t === T.puesto) {
                // a striped awning, the stripes running across the whole stall
                const stripe = ['#ff5d5d', '#ffd23f', '#3ddc97', '#5fd3ff'][Math.floor((x - 1) / 6) % 4]!;
                for (let i = 0; i < C; i++) fillRect(p, X + i, Y, 1, C, (X + i) % 6 < 3 ? stripe : '#fff4e0');
                if (at(x, y + 1) !== T.puesto) {
                    fillRect(p, X, Y + C - 2, C, 2, tone(stripe, 0.7));
                    fillRect(p, X, Y + C, C, 2, 'rgba(0,0,0,0.25)');
                }
                if (at(x, y - 1) !== T.puesto) fillRect(p, X, Y, C, 1, '#ffffff');
            } else if (t === T.arbol) {
                fillEllipse(p, X + 7, Y + 8, 7, 5, 'rgba(0,0,0,0.28)');
                fillCircle(p, X + 5.5, Y + 5.5, 6.5, '#1f7a3a');
                fillCircle(p, X + 4.5, Y + 4.5, 4.5, '#3aa452');
                fillCircle(p, X + 3.5, Y + 3.5, 2, '#7ad884');
                if (look.short === 'Catarina') setPixel(p, X + 8, Y + 3, '#ff5da2');
            } else if (t === T.cerrado) {
                // a little tuft so the hole doesn't look like a cell to fly into
                fillCircle(p, X + 5.5, Y + 5.5, 3, tone(look.grass[0], 0.85));
            }
        }
    return p;
};
