// Eco, the small part the console's menu needs too: the drawing tools the rest of the game's art
// (eco-art.ts) uses, the palette and the menu's icon (the conch shell with its echo). Kept apart
// so the menu doesn't pull in the whole game's art.
import { createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';

export type TRGB = [number, number, number];
export const rgb = (hex: string): TRGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as TRGB;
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
/** An arc of a circle, from angle a0 to a1 (radians), 1px thick with soft edges. */
export const arc = (p: TPixels, cx: number, cy: number, r: number, a0: number, a1: number, c: TRGB | string, a = 1) => {
    const n = Math.max(8, Math.ceil(Math.abs(a1 - a0) * r * 2));
    for (let i = 0; i <= n; i++) {
        const t = a0 + ((a1 - a0) * i) / n;
        put(p, cx + Math.cos(t) * r, cy + Math.sin(t) * r, c, a);
    }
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

export const ECO = {
    ink: '#070912',
    night: '#0d1424',
    cream: '#f4f1e4',
    gold: '#ffd25a',
    coat: '#ffc93c',
    coatDark: '#c98a1a',
    cyan: '#5ff2ff',
    teal: '#2fb8c8',
    coral: '#ff6b6b',
    pink: '#ffb3c1',
    shell: '#f7c6a8',
    shellDark: '#d68a6e',
    pale: '#d9d2dc',
    paleDark: '#9a8fa3',
    skin: '#a8673e',
    skinDark: '#7d4528',
    hair: '#1c1218',
};

/** The conch: a spiral shell, mouth to the right. About 22 x 16. */
export const drawConch = (p: TPixels, ox: number, oy: number) => {
    oval(p, ox + 10, oy + 9, 9, 6.5, ECO.shellDark);
    oval(p, ox + 10, oy + 8.5, 8, 5.5, ECO.shell);
    // the spiral's turns
    for (let k = 0; k < 4; k++) oval(p, ox + 4 - k * 1.2, oy + 8 - k * 0.4, 3.2 - k * 0.6, 3 - k * 0.5, k % 2 ? ECO.shell : ECO.shellDark);
    put(p, ox, oy + 7, ECO.shellDark);
    // ridges
    for (let k = 0; k < 4; k++) line(p, ox + 7 + k * 3, oy + 3.5, ox + 6 + k * 3, oy + 13, ECO.shellDark, 0.55);
    // the pink mouth
    oval(p, ox + 17, oy + 9, 3.5, 4.5, ECO.pink);
    oval(p, ox + 17.5, oy + 9, 2, 3, '#ff8fa8');
    put(p, ox + 9, oy + 5, '#ffffff', 0.7);
    put(p, ox + 10, oy + 5, '#ffffff', 0.5);
};

/** The menu's icon: the conch and its echo rippling out to a blind cegatón's ears. */
export const drawEcoIcon = (): TPixels => {
    const p = createPixels(56, 40);
    // dark rock at the bottom
    for (let x = 0; x < 56; x++) {
        const h = 4 + Math.round(Math.sin(x * 0.4) * 1.5 + Math.sin(x * 1.3) * 0.8);
        rect(p, x, 40 - h, 1, h, '#1f2a40');
        put(p, x, 40 - h, '#3d5878');
    }
    drawConch(p, 2, 18);
    // the echo
    for (let k = 0; k < 4; k++) arc(p, 21, 26, 7 + k * 6, -0.75, 0.75, k % 2 ? ECO.teal : ECO.cyan, 1 - k * 0.18);
    // a blind cegatón listening at the right, bat ears spread wide
    for (const [bx, tx] of [[44, 38], [51, 56]] as const)
        for (let k = 0; k <= 8; k++) {
            const f = k / 8;
            line(p, bx - 2, 20, bx + (tx - bx) * f, 19 - f * 13, '#6a6074');
            line(p, bx + 2, 20, bx + (tx - bx) * f, 19 - f * 13, '#6a6074');
        }
    line(p, 44, 18, 39.5, 9, ECO.pink, 0.8);
    line(p, 51, 18, 55, 9, ECO.pink, 0.8);
    oval(p, 48, 23, 7, 4.5, '#b9b2bf');
    oval(p, 48, 26, 4, 1.6, '#3a0c18');
    for (const x of [45.5, 47.5, 49.5]) put(p, x, 25, '#ffffff');
    outline(p, ECO.ink, 0.8);
    return p;
};
