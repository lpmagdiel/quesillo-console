// Brújula del Corsario's small pictures: chests, coins, barrels, the lake shark's fin, whirlpools,
// cannonballs and smoke, the HUD's icons and compass tape, the storm's dark, and the faces of
// Abuelo Moncho and Capitán Garrobo.
import { createPixels, drawText } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { arc, clamp, disc, line, oval, outline, put, rect } from './eco-icon';
import { BRU } from './brujula-icon';

/** A treasure chest, closed or open with gold showing. About 16 x 13. */
export const drawCofre = (open = false): TPixels => {
    const p = createPixels(18, 16);
    rect(p, 2, 6, 14, 8, BRU.wood);
    rect(p, 2, 6, 14, 1, BRU.wood2);
    rect(p, 2, 13, 14, 1, BRU.wood2);
    for (const x of [2, 8, 15]) rect(p, x, 6, 1, 8, BRU.gold2);
    if (open) {
        rect(p, 2, 1, 14, 4, BRU.wood2);
        rect(p, 3, 4, 12, 3, BRU.gold);
        for (const x of [4, 7, 10, 13]) put(p, x, 4, '#fff6c0');
        put(p, 8, 3, '#ffffff');
    } else {
        oval(p, 9, 5.5, 7, 3.2, BRU.wood);
        rect(p, 2, 5, 14, 1, BRU.wood2);
        for (const x of [2, 8, 15]) rect(p, x, 2, 1, 4, BRU.gold2);
        rect(p, 8, 6, 2, 3, BRU.gold);
    }
    outline(p, BRU.ink, 0.9);
    return p;
};

/** A gold coin turning: frame 0 face on, 1 and 3 half, 2 edge on. */
export const drawMoneda = (f: number): TPixels => {
    const p = createPixels(9, 9);
    const w = [3.6, 2.4, 0.9, 2.4][f % 4]!;
    oval(p, 4.5, 4.5, w, 3.6, BRU.gold2);
    oval(p, 4.5 - (f === 1 ? 0.4 : 0), 4.5, Math.max(0.5, w - 0.9), 2.8, BRU.gold);
    if (f === 0) {
        put(p, 4, 3, '#fff6c0');
        put(p, 4, 4, '#fff6c0');
    }
    outline(p, BRU.ink, 0.7);
    return p;
};

/** A floating barrel of tar and nails, to mend the hull. */
export const drawBarril = (): TPixels => {
    const p = createPixels(12, 12);
    disc(p, 6, 6, 4.6, BRU.wood);
    arc(p, 6, 6, 3, 0, Math.PI * 2, BRU.wood2);
    arc(p, 6, 6, 4.4, 0, Math.PI * 2, '#3a2a20');
    disc(p, 6, 6, 1.3, BRU.mint);
    put(p, 4, 4, '#ffd7a8');
    outline(p, BRU.ink, 0.8);
    return p;
};

/** The lake shark's fin with its little wake, pointing up (the sprite is turned). */
export const drawAleta = (f: number): TPixels => {
    const p = createPixels(12, 14);
    for (let k = 0; k < 3; k++) put(p, 6 + (k % 2 ? 2 : -2) * (k + f) * 0.6, 10 + k, BRU.foam, 0.8 - k * 0.2);
    for (let y = 2; y < 10; y++) {
        const w = (y - 2) * 0.45;
        rect(p, 6 - w, y, Math.max(1, w * 2), 1, y < 5 ? '#9aa4b8' : '#6c7690');
    }
    put(p, 6, 2, '#dfe6f2');
    rect(p, 2, 10, 8, 1, BRU.foam, 0.9);
    outline(p, BRU.ink, 0.7);
    return p;
};

/** The shark's dark body under the water when it charges. */
export const drawSombra = (): TPixels => {
    const p = createPixels(14, 30);
    oval(p, 7, 14, 4.5, 11, '#0a1830', 0.55);
    line(p, 2, 24, 12, 24, '#0a1830', 0.5);
    line(p, 3, 27, 7, 22, '#0a1830', 0.45);
    line(p, 11, 27, 7, 22, '#0a1830', 0.45);
    return p;
};

/** A whirlpool, spiral arms turned by frame. */
export const drawRemolino = (f: number): TPixels => {
    const S = 56;
    const p = createPixels(S, S);
    for (let k = 0; k < 3; k++)
        for (let t = 0; t < 1; t += 0.004) {
            const a = t * Math.PI * 4.2 + (k / 3) * Math.PI * 2 + (f / 4) * ((Math.PI * 2) / 3);
            const r = 3 + t * 23;
            put(p, S / 2 + Math.cos(a) * r, S / 2 + Math.sin(a) * r, BRU.foam, clamp(0.25 + (1 - t) * 0.6));
        }
    disc(p, S / 2, S / 2, 3.5, '#06101e', 0.85);
    return p;
};

export const drawBala = (): TPixels => {
    const p = createPixels(6, 6);
    disc(p, 3, 3, 2.2, '#2a2e3a');
    put(p, 2, 2, '#9aa4b8');
    outline(p, BRU.ink, 0.6);
    return p;
};

/** A soft round blob (smoke, foam, glow), white so it can be tinted. */
export const drawBolita = (r: number): TPixels => {
    const s = Math.ceil(r * 2 + 2);
    const p = createPixels(s, s);
    for (let y = 0; y < s; y++)
        for (let x = 0; x < s; x++) {
            const d = Math.hypot(x + 0.5 - s / 2, y + 0.5 - s / 2) / r;
            if (d < 1) put(p, x, y, '#ffffff', clamp((1 - d) * 1.6));
        }
    return p;
};

/** A ring, white, for splashes and the treasure's ripples. */
export const drawAnillo = (r: number): TPixels => {
    const s = Math.ceil(r * 2 + 3);
    const p = createPixels(s, s);
    arc(p, s / 2, s / 2, r, 0, Math.PI * 2, '#ffffff');
    arc(p, s / 2, s / 2, r - 0.7, 0, Math.PI * 2, '#ffffff', 0.4);
    return p;
};

export const drawPunto = (): TPixels => {
    const p = createPixels(2, 2);
    rect(p, 0, 0, 2, 2, '#ffffff');
    return p;
};

/** The treasure needle: an arrow pointing up (the sprite is turned to the target). */
export const drawFlecha = (): TPixels => {
    const p = createPixels(9, 11);
    for (let y = 0; y < 7; y++) rect(p, 4.5 - y * 0.6, y + 1, Math.max(1, y * 1.2), 1, '#ffffff');
    rect(p, 3.5, 8, 2, 2, '#ffffff');
    outline(p, BRU.ink, 0.9);
    return p;
};

/** The hull's health: a little boat icon, full or broken. */
export const drawCascoIcon = (full: boolean): TPixels => {
    const p = createPixels(11, 9);
    const c = full ? BRU.sail : '#4a5670';
    for (let y = 0; y < 5; y++) rect(p, 4, y, Math.max(1, 4 - y * 0.7), 1, full ? c : '#3a4660');
    rect(p, 4, 0, 1, 6, full ? BRU.wood2 : '#2a3348');
    rect(p, 1, 6, 9, 2, full ? BRU.coral : '#3a4660');
    rect(p, 2, 8, 7, 1, full ? '#c23f4f' : '#2a3348');
    if (!full) line(p, 2, 1, 9, 8, '#ff6b6b', 0.7);
    outline(p, BRU.ink, 0.9);
    return p;
};

export const drawSolIcon = (): TPixels => {
    const p = createPixels(9, 9);
    for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        put(p, 4.5 + Math.cos(a) * 4, 4.5 + Math.sin(a) * 4, BRU.gold2);
    }
    disc(p, 4.5, 4.5, 2.6, BRU.gold);
    return p;
};

/**
 * The compass tape: ticks and the eight points' letters, 2 pixels a degree, once round and then
 * `extra` pixels more of the start again, so any window `extra` wide fits without wrapping.
 */
export const drawCinta = (extra: number): TPixels => {
    const p = createPixels(720 + extra, 11);
    const letras = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
    for (let d = 0; d * 2 < 720 + extra + 10; d += 5) {
        const x = d * 2;
        const dd = d % 360;
        if (dd % 45 === 0) {
            drawText(p, letras[dd / 45]!, x, 2, { color: dd === 0 ? BRU.coral : dd % 90 === 0 ? BRU.sail : BRU.chart, anchor: { x: 0.5, y: 0 } });
            continue;
        }
        const h = dd % 15 === 0 ? 5 : 8;
        rect(p, x, h, 1, 11 - h, BRU.chart, dd % 15 === 0 ? 0.85 : 0.5);
    }
    return p;
};

/** The storm's dark: black all over except a soft hole in the middle, the boat's lantern. */
export const drawOscuro = (w: number, h: number, r: number): TPixels => {
    const p = createPixels(w, h);
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const d = Math.hypot(x + 0.5 - w / 2, y + 0.5 - h / 2) / r;
            const a = clamp((d - 0.55) / 0.6);
            if (a > 0) put(p, x, y, '#020610', a);
        }
    return p;
};

/** Faces for the dialogue box, 24 x 24. */
export const drawCara = (quien: 'abuelo' | 'garrobo' | 'chela', boca = false): TPixels => {
    const p = createPixels(24, 24);
    if (quien === 'abuelo') {
        // a palm hat, a brown face, a white moustache
        oval(p, 12, 15, 7, 7.5, '#a8673e');
        oval(p, 12, 6, 11, 3.2, '#e8c878');
        rect(p, 6, 3, 12, 4, '#e8c878');
        rect(p, 6, 6, 12, 1, '#b8904a');
        rect(p, 8, 12, 3, 1, BRU.ink);
        rect(p, 14, 12, 3, 1, BRU.ink);
        oval(p, 12, 17, 5, 1.6, '#f4f1e4');
        if (boca) rect(p, 11, 19, 3, 2, '#5a2020');
        rect(p, 5, 22, 14, 2, '#3e7ac8');
    } else if (quien === 'garrobo') {
        // a red cap turned back, sunglasses, a gold tooth
        oval(p, 12, 14, 7, 8, '#c88a5a');
        oval(p, 12, 7, 7.5, 4, BRU.coral);
        rect(p, 15, 6, 6, 2, '#c23f4f');
        rect(p, 6, 11, 12, 3, BRU.ink);
        put(p, 8, 11, '#5ad8ff');
        put(p, 15, 11, '#5ad8ff');
        rect(p, 9, 18, 6, boca ? 3 : 1, '#3a1010');
        put(p, 13, 18, BRU.gold);
        rect(p, 4, 22, 16, 2, '#2a5a3a');
    } else {
        // Chela: dark braids, a mint bandana
        oval(p, 12, 14, 7, 8, '#b87850');
        oval(p, 12, 8, 8, 4.5, '#2a1a18');
        rect(p, 4, 8, 3, 12, '#2a1a18');
        rect(p, 17, 8, 3, 12, '#2a1a18');
        rect(p, 5, 6, 14, 3, BRU.mint);
        rect(p, 8, 12, 2, 2, BRU.ink);
        rect(p, 14, 12, 2, 2, BRU.ink);
        rect(p, 10, 18, 4, boca ? 2 : 1, '#7a2a2a');
        rect(p, 5, 22, 14, 2, BRU.sail);
    }
    outline(p, BRU.ink, 0.9);
    return p;
};

/** The golden bell of the old church, the corsair's real treasure. */
export const drawCampana = (): TPixels => {
    const p = createPixels(28, 30);
    for (let y = 4; y < 24; y++) {
        const t = (y - 4) / 20;
        const w = 4 + t * t * 9;
        rect(p, 14 - w, y, w * 2, 1, t < 0.4 ? BRU.gold : y % 3 === 0 ? BRU.gold2 : '#ffc23a');
    }
    rect(p, 2, 24, 24, 2, BRU.gold2);
    disc(p, 14, 3, 2.5, BRU.gold2);
    disc(p, 14, 27, 2.4, '#b8701a');
    line(p, 9, 8, 7, 20, '#fff6c0', 0.8);
    outline(p, BRU.ink, 0.9);
    return p;
};
