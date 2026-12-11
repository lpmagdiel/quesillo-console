// Fritanga Express, the small part the console's menu needs too: the food (each piece of a plate,
// raw and cooked), the plate on its banana leaf and the menu's icon, plus the drawing tools the
// rest of the game's art (fritanga-art.ts) uses. Kept apart so the menu doesn't pull in the
// whole game's art.
import { createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';

export type TRGB = [number, number, number];
export const rgb = (hex: string): TRGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as TRGB;
export const lerp = (a: TRGB, b: TRGB, t: number): TRGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** Paints a pixel over what's there, with alpha 0 to 1. */
export const put = (p: TPixels, x: number, y: number, c: TRGB | string, a = 1) => {
    const col = typeof c === 'string' ? rgb(c) : c;
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= p.width || y >= p.height || a <= 0) return;
    const i = (y * p.width + x) * 4;
    const d = p.data;
    const da = d[i + 3]! / 255;
    const oa = a + da * (1 - a);
    if (oa <= 0) return;
    for (let k = 0; k < 3; k++) d[i + k] = Math.round((col[k]! * a + d[i + k]! * da * (1 - a)) / oa);
    d[i + 3] = Math.round(oa * 255);
};
export const rect = (p: TPixels, x: number, y: number, w: number, h: number, c: TRGB | string, a = 1) => {
    const col = typeof c === 'string' ? rgb(c) : c;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(p, x + i, y + j, col, a);
};
/** A filled ellipse with a soft edge. */
export const oval = (p: TPixels, cx: number, cy: number, rx: number, ry: number, c: TRGB | string, a = 1) => {
    const col = typeof c === 'string' ? rgb(c) : c;
    for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++)
        for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) {
            const d = Math.hypot((x + 0.5 - cx) / Math.max(0.5, rx), (y + 0.5 - cy) / Math.max(0.5, ry));
            const edge = (1 - d) * Math.min(rx, ry) + 0.5;
            if (edge > 0) put(p, x, y, col, a * clamp(edge));
        }
};
export const disc = (p: TPixels, cx: number, cy: number, r: number, c: TRGB | string, a = 1) => oval(p, cx, cy, r, r, c, a);
export const line = (p: TPixels, x0: number, y0: number, x1: number, y1: number, c: TRGB | string, a = 1) => {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) put(p, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, c, a);
};
export const rng = (seed: number) => {
    let s = seed >>> 0 || 1;
    return () => {
        s ^= s << 13;
        s ^= s >>> 17;
        s ^= s << 5;
        return (s >>> 0) / 4294967296;
    };
};
/** Draws a dark 1px outline around everything not transparent. */
export const outline = (p: TPixels, c: TRGB | string, a = 1) => {
    const src = new Uint8ClampedArray(p.data);
    const at = (x: number, y: number) => (x < 0 || y < 0 || x >= p.width || y >= p.height ? 0 : src[(y * p.width + x) * 4 + 3]!);
    for (let y = 0; y < p.height; y++)
        for (let x = 0; x < p.width; x++) {
            if (at(x, y) > 40) continue;
            if (at(x - 1, y) > 120 || at(x + 1, y) > 120 || at(x, y - 1) > 120 || at(x, y + 1) > 120) put(p, x, y, c, a);
        }
};

export const FRITANGA = {
    ink: '#160a10',
    cream: '#fff1dc',
    gold: '#ffc83d',
    red: '#ff5a3c',
    orange: '#ff9a2e',
    mint: '#7ef0c0',
    leaf: '#4caf50',
    sky: '#7fd1ff',
    pink: '#ff7eb6',
    night: '#1a1030',
};

// ---------- the food ----------

export type TItem = 'pinto' | 'tajadas' | 'queso' | 'yuca' | 'chicharron' | 'repollo' | 'carne';
/** What a piece of food looks like on the stove: raw, done, or done for too long. */
export type TCook = 'crudo' | 'listo';

/** One piece of food, 16 by 16. */
export const drawItem = (item: TItem, cook: TCook = 'listo'): TPixels => {
    const p = createPixels(16, 16);
    const r = rng(item.length * 97 + (cook === 'crudo' ? 7 : 1));
    if (item === 'pinto') {
        // a mound of rice and red beans, fried together
        oval(p, 8, 10, 7, 4.5, '#6e3422');
        oval(p, 8, 9.5, 6.5, 4, '#9a5434');
        for (let i = 0; i < 46; i++) {
            const a = r() * Math.PI * 2;
            const d = Math.sqrt(r());
            const x = 8 + Math.cos(a) * d * 6;
            const y = 9.5 + Math.sin(a) * d * 3.6;
            const k = r();
            put(p, x, y, k < 0.34 ? '#3a1410' : k < 0.75 ? '#e8c8a0' : '#c08058');
        }
        put(p, 6, 7, '#fff0d8');
        put(p, 9, 6.5, '#fff0d8');
        // a sprig of cilantro
        put(p, 10, 7, '#4caf50');
        put(p, 11, 6, '#6fd36f');
    } else if (item === 'tajadas') {
        // long slices of green plantain, fried crisp (pale and soft while raw)
        const raw = cook === 'crudo';
        const base = raw ? '#efe2a2' : '#e8b030';
        const dark = raw ? '#c8b870' : '#a8620e';
        const light = raw ? '#fffbe0' : '#ffe080';
        for (let s = 0; s < 3; s++) {
            const ox = 2 + s * 3.2;
            const oy = 12 - s * 1.5;
            for (let i = 0; i < 11; i++) {
                const x = ox + i * 0.9;
                const y = oy - i * 0.75;
                disc(p, x, y, 1.6, dark);
            }
            for (let i = 0; i < 11; i++) {
                const x = ox + i * 0.9;
                const y = oy - i * 0.75;
                disc(p, x - 0.2, y - 0.3, 1.05, base);
            }
            line(p, ox + 1, oy - 1.5, ox + 7, oy - 6.4, light, 0.9);
            if (!raw) for (let i = 0; i < 3; i++) put(p, ox + 2 + r() * 6, oy - 2 - r() * 4, '#c07018');
        }
    } else if (item === 'queso') {
        // two slabs of white cheese: plain while raw, a golden crust once fried
        const raw = cook === 'crudo';
        for (let s = 0; s < 2; s++) {
            const x = 2 + s * 5;
            const y = 4 + s * 4;
            rect(p, x, y + 2, 9, 5, raw ? '#d8d2c0' : '#b8641a');
            rect(p, x, y, 9, 3, raw ? '#fbf8ee' : '#f0b040');
            rect(p, x + 1, y, 7, 1, raw ? '#ffffff' : '#ffe08a');
            if (!raw) {
                put(p, x + 2, y + 1, '#d08020');
                put(p, x + 6, y + 1, '#d08020');
                put(p, x + 4, y + 4, '#8a400e');
                put(p, x + 7, y + 5, '#8a400e');
            } else {
                put(p, x + 3, y + 3, '#c8c0a8');
                put(p, x + 6, y + 4, '#c8c0a8');
            }
        }
    } else if (item === 'yuca') {
        // chunks of boiled cassava, soft and white with a thread down the middle
        for (const [x, y, rot] of [
            [5, 10, -0.3],
            [10, 9, 0.4],
            [8, 6, -0.1],
        ] as const) {
            for (let i = -3; i <= 3; i++) disc(p, x + Math.cos(rot) * i, y + Math.sin(rot) * i, 2.1, '#d8ca98');
            for (let i = -3; i <= 3; i++) disc(p, x + Math.cos(rot) * i - 0.2, y + Math.sin(rot) * i - 0.4, 1.5, '#f6eecc');
            line(p, x - Math.cos(rot) * 2.5, y - Math.sin(rot) * 2.5, x + Math.cos(rot) * 2.5, y + Math.sin(rot) * 2.5, '#c8b878');
        }
    } else if (item === 'chicharron') {
        // fried pork rind: a crackly, puffed skin over a strip of meat
        for (const [x, y] of [
            [5, 10],
            [11, 9],
            [8, 5],
        ] as const) {
            oval(p, x, y + 1, 4, 2.6, '#7a3418');
            oval(p, x, y, 3.6, 2.2, '#c8682a');
            for (let i = 0; i < 6; i++) put(p, x - 3 + r() * 6, y - 1.6 + r() * 2.4, r() < 0.5 ? '#f4a858' : '#ffd090');
            put(p, x - 1, y - 1, '#fff0c0');
        }
    } else if (item === 'repollo') {
        // the salad that goes on top: shredded cabbage, tomato and a little chile
        oval(p, 8, 10, 7, 4.5, '#7aa848');
        for (let i = 0; i < 40; i++) {
            const x = 2 + r() * 12;
            const y = 7 + r() * 6;
            const k = r();
            line(p, x, y, x + 2 + r() * 2, y + (r() - 0.5) * 2, k < 0.5 ? '#dff4b0' : k < 0.85 ? '#b8e070' : '#ffffff');
        }
        for (const [x, y] of [
            [5, 8],
            [10, 9],
            [8, 11],
        ] as const) {
            disc(p, x, y, 1.3, '#e8302a');
            put(p, x - 0.5, y - 0.5, '#ff9080');
        }
        put(p, 12, 7, '#ff4020');
        put(p, 4, 11, '#ff4020');
    } else if (item === 'carne') {
        // a strip of beef: red and raw, or seared brown with the grill's lines
        const raw = cook === 'crudo';
        const base = raw ? '#c83a44' : '#7a3a1e';
        const dark = raw ? '#8a1e2a' : '#4a1e0c';
        for (let i = 0; i < 13; i++) {
            const x = 2 + i;
            const y = 9 + Math.sin(i * 0.7) * 1.5;
            rect(p, x, y - 3, 1, 7, dark);
            rect(p, x, y - 3, 1, 5, base);
            put(p, x, y + 3, raw ? '#f4d8d0' : '#d8a070');
        }
        if (raw) {
            for (let i = 0; i < 5; i++) put(p, 3 + r() * 10, 7 + r() * 3, '#f0a0a8');
        } else {
            for (let g = 0; g < 4; g++) line(p, 3 + g * 3, 5 + 2, 5 + g * 3, 12, '#2a0e04');
            for (let i = 0; i < 4; i++) put(p, 3 + r() * 10, 6 + r() * 2, '#b06030');
        }
    }
    outline(p, '#1a0a08', 0.55);
    return p;
};

/** The plate: enamel with a blue rim, and a piece of banana leaf on it. */
export const drawPlate = (): TPixels => {
    const p = createPixels(52, 20);
    oval(p, 26, 12, 25, 7.5, '#1a1420', 0.35);
    oval(p, 26, 10, 25, 8, '#3a6ac8');
    oval(p, 26, 9.5, 23.5, 7, '#e8f0f8');
    oval(p, 26, 10, 19, 5.5, '#c8d4e0');
    // the leaf
    oval(p, 26, 9.5, 18, 5, '#2e8a3a');
    oval(p, 25, 9, 16, 4, '#46b04e');
    line(p, 9, 10, 43, 9, '#2a7030');
    for (let i = 0; i < 7; i++) line(p, 13 + i * 4, 9.5, 11 + i * 4, 6, '#3a9a44');
    put(p, 20, 7, '#8ae08a');
    put(p, 30, 7, '#8ae08a');
    return p;
};

/** The menu's icon: a full plate of fritanga. */
export const drawFritangaIcon = (): TPixels => {
    const p = createPixels(56, 40);
    const plate = drawPlate();
    const paste = (src: TPixels, ox: number, oy: number) => {
        for (let y = 0; y < src.height; y++)
            for (let x = 0; x < src.width; x++) {
                const i = (y * src.width + x) * 4;
                const a = src.data[i + 3]! / 255;
                if (a > 0) put(p, ox + x, oy + y, [src.data[i]!, src.data[i + 1]!, src.data[i + 2]!], a);
            }
    };
    paste(plate, 2, 18);
    paste(drawItem('carne'), 6, 13);
    paste(drawItem('pinto'), 18, 12);
    paste(drawItem('tajadas'), 30, 12);
    paste(drawItem('queso'), 22, 18);
    paste(drawItem('repollo'), 36, 18);
    // steam
    for (const x of [16, 28, 40]) for (let i = 0; i < 9; i++) put(p, x + Math.sin(i * 0.9) * 1.5, 10 - i, '#ffffff', 0.5 - i * 0.05);
    return p;
};
