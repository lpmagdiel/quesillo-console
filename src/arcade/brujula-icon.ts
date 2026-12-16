// Brújula del Corsario, the small part the console's menu needs too: the palette, the boats drawn at
// any heading and the compass rose, with the menu's icon. Kept apart so the menu doesn't pull in
// the rest of the game. The drawing helpers are Eco's.
import { createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { disc, line, oval, outline, put, rect, rgb } from './eco-icon';
import type { TRGB } from './eco-icon';

export const BRU = {
    ink: '#08131f',
    navy: '#0d1b2e',
    deep: '#123a63',
    sea: '#1d5d93',
    water: '#2a7bb5',
    shallow: '#3cbfcf',
    shallow2: '#79e0d6',
    foam: '#eafcff',
    sand: '#f4d89c',
    sand2: '#d8b06c',
    grass: '#62c96d',
    grass2: '#3f9e55',
    jungle: '#2a7448',
    rock: '#8a93a6',
    rock2: '#58607a',
    wood: '#a8633a',
    wood2: '#6e3c22',
    gold: '#ffd25a',
    gold2: '#e89a2c',
    coral: '#ff6b6b',
    pink: '#ff8fb1',
    sail: '#fff6e0',
    stripe: '#ff5d73',
    mint: '#38d9a9',
    chart: '#9fe0ff',
    roof: '#ff8a5c',
    roof2: '#e0567a',
    wall: '#fbeed2',
    yellow: '#ffd84d',
    smoke: '#cfd6e4',
};

/** Which boat: the player's sailing panga, Garrobo's motor pangas, his galleon. */
export type TBarco = 'chela' | 'panga' | 'galeon';

type TPaint = (u: number, v: number) => TRGB | null;

/**
 * Draws a shape seen from above, turned to a heading (radians, 0 = up/north, clockwise): every pixel
 * is turned back into the boat's own frame (u to starboard, v towards the bow) and asked what is
 * there. Gives crisp pixels at every angle, unlike turning one drawing.
 */
const girado = (size: number, angle: number, paint: TPaint) => {
    const p = createPixels(size, size);
    const fx = Math.sin(angle), fy = -Math.cos(angle);
    const rx = Math.cos(angle), ry = Math.sin(angle);
    const c = size / 2;
    for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
            const px = x + 0.5 - c, py = y + 0.5 - c;
            const col = paint(px * rx + py * ry, px * fx + py * fy);
            if (col) put(p, x, y, col);
        }
    return p;
};

const C = Object.fromEntries(Object.entries(BRU).map(([k, v]) => [k, rgb(v)])) as Record<keyof typeof BRU, TRGB>;

/** Half the hull's width at a point along it: a pointed bow, a round belly and a flat stern. */
const casco = (v: number, len: number, wide: number, stern: number) => {
    if (v > len || v < stern) return -1;
    if (v > len * 0.25) return wide * Math.pow(1 - (v - len * 0.25) / (len * 0.75), 0.75);
    const t = (v - len * 0.25) / (len * 0.25 - stern * 1.25);
    return wide * Math.sqrt(Math.max(0, 1 - t * t));
};

export const drawBarco = (kind: TBarco, angle: number, frame = 0): TPixels => {
    if (kind === 'chela') {
        const p = girado(24, angle, (u, v) => {
            // the sail, full of wind and swung to starboard, over everything
            if (v > -5.5 && v < 4) {
                const t = (4 - v) / 9.5;
                const bulge = 6.2 * Math.sin(Math.PI * Math.min(1, t * 1.05)) * (0.55 + t * 0.45) + (frame ? 0.4 : 0);
                if (u > 0.3 && u < bulge) {
                    if (u > bulge - 1.1) return C.ink;
                    const stripe = v < -1.2 && v > -2.8;
                    return stripe ? C.stripe : u < 1.6 ? [228, 218, 196] : C.sail;
                }
            }
            const w = casco(v, 9.5, 4.4, -7);
            if (w < 0 || Math.abs(u) > w) return null;
            if (Math.abs(u) > w - 1.1 || v < -6.1) return C.wood2;
            if (Math.abs(u) < 0.6 && v > 3.5 && v < 4.6) return C.ink; // the mast
            if (v < -4 && v > -5.4 && Math.abs(u) < 1.6) return C.mint; // the corsair's flag
            return Math.floor(v + 20) % 3 === 0 ? [154, 88, 50] : C.wood;
        });
        outline(p, BRU.ink, 0.9);
        return p;
    }
    if (kind === 'panga') {
        const p = girado(22, angle, (u, v) => {
            // the outboard motor behind the stern
            if (v < -6.4 && v > -8.6 && Math.abs(u) < 1.2) return frame ? C.rock : C.rock2;
            const w = casco(v, 8.5, 3.6, -6.5);
            if (w < 0 || Math.abs(u) > w) return null;
            if (Math.abs(u) > w - 1.1) return [46, 92, 56];
            if (v > 1 && v < 3 && Math.abs(u) < 2.2) return C.coral; // a smuggler in a red cap
            if (v < -3.5 && v > -5.6) return [190, 168, 118]; // the cargo
            return [72, 140, 84];
        });
        outline(p, BRU.ink, 0.9);
        return p;
    }
    const p = girado(36, angle, (u, v) => {
        for (const [mv, size] of [[4.5, 7.8], [-4, 6.8]] as const) {
            const t = Math.abs(v - mv);
            if (t < 2 && Math.abs(u) < size - t * 0.6) {
                if (Math.abs(u) > size - t * 0.6 - 1 || t > 1.4) return [90, 20, 34];
                return Math.abs(u) < 1.4 ? C.ink : [196, 40, 60];
            }
        }
        const w = casco(v, 15, 6.5, -12);
        if (w < 0 || Math.abs(u) > w) return null;
        if (Math.abs(u) > w - 1.3 || v < -11) return [52, 30, 22];
        if (Math.abs(u) > w - 2.6 && Math.floor(v + 40) % 4 === 0) return C.ink; // gun ports
        return Math.floor(v + 40) % 3 === 0 ? [96, 58, 36] : [122, 74, 44];
    });
    outline(p, BRU.ink, 0.9);
    return p;
};

/** A compass rose, r pixels to the tip of the north point, with N in coral. */
export const drawRosa = (p: TPixels, cx: number, cy: number, r: number, pale = false) => {
    disc(p, cx, cy, r + 2, pale ? BRU.navy : BRU.ink, pale ? 0.7 : 1);
    for (let a = 0; a < 32; a++) {
        const t = (a / 32) * Math.PI * 2;
        const k = a % 8 === 0 ? 0.78 : a % 4 === 0 ? 0.86 : 0.93;
        line(p, cx + Math.sin(t) * r * k, cy - Math.cos(t) * r * k, cx + Math.sin(t) * (r + 1), cy - Math.cos(t) * (r + 1), BRU.chart, a % 4 === 0 ? 0.9 : 0.45);
    }
    // the four long points and four short ones, each half light and half shade
    for (let k = 0; k < 8; k++) {
        const t = (k / 8) * Math.PI * 2;
        const len = k % 2 ? r * 0.55 : r * 0.92;
        const wide = k % 2 ? r * 0.12 : r * 0.17;
        const tip: [number, number] = [cx + Math.sin(t) * len, cy - Math.cos(t) * len];
        for (const side of [-1, 1]) {
            const base: [number, number] = [cx + Math.sin(t + (side * Math.PI) / 2) * wide, cy - Math.cos(t + (side * Math.PI) / 2) * wide];
            const col = k === 0 ? (side < 0 ? BRU.coral : '#c23f4f') : k % 2 ? (side < 0 ? BRU.chart : '#5a9bc0') : side < 0 ? BRU.sail : BRU.sand2;
            const n = Math.ceil(len * 2);
            for (let i = 0; i <= n; i++) {
                const f = i / n;
                line(p, base[0] + (tip[0] - base[0]) * f, base[1] + (tip[1] - base[1]) * f, cx + (tip[0] - cx) * f, cy + (tip[1] - cy) * f, col);
            }
        }
    }
    disc(p, cx, cy, Math.max(1.2, r * 0.12), BRU.gold);
};

/** The menu's icon: the brass compass on a sea chart, the corsair's sailing panga beside it. */
export const drawBrujulaIcon = (): TPixels => {
    const p = createPixels(60, 42);
    // the chart: sea with grid lines and an islet
    rect(p, 2, 4, 56, 36, BRU.sea);
    for (let x = 2; x < 58; x += 9) rect(p, x, 4, 1, 36, BRU.chart, 0.18);
    for (let y = 4; y < 40; y += 9) rect(p, 2, y, 56, 1, BRU.chart, 0.18);
    oval(p, 49, 33, 9, 5, BRU.shallow);
    oval(p, 49, 33, 6.5, 3.2, BRU.sand);
    oval(p, 49.5, 32.5, 4, 2, BRU.grass);
    put(p, 48, 31, BRU.jungle);
    put(p, 51, 32, BRU.jungle);
    // the treasure's X
    for (let k = -2; k <= 2; k++) {
        put(p, 44 + k, 13 + k, BRU.coral);
        put(p, 44 + k, 13 - k, BRU.coral);
        put(p, 45 + k, 13 + k, BRU.coral, 0.6);
        put(p, 45 + k, 13 - k, BRU.coral, 0.6);
    }
    // a dashed course from the compass to the X
    for (let i = 0; i < 9; i++) if (i % 2 === 0) put(p, 24 + i * 2.2, 22 - i * 0.95, BRU.foam, 0.9);
    // the brass compass
    disc(p, 17, 22, 15, BRU.gold2);
    disc(p, 17, 22, 13.5, BRU.gold);
    drawRosa(p, 17, 22, 10);
    disc(p, 17, 7, 2.4, BRU.gold2);
    disc(p, 17, 7, 1.2, BRU.ink);
    // the panga
    const b = drawBarco('chela', 0.7);
    for (let y = 0; y < b.height; y++)
        for (let x = 0; x < b.width; x++) {
            const i = (y * b.width + x) * 4;
            if (b.data[i + 3]! > 0) put(p, 34 + x, 16 + y, [b.data[i]!, b.data[i + 1]!, b.data[i + 2]!], b.data[i + 3]! / 255);
        }
    outline(p, BRU.ink, 0.8);
    return p;
};
