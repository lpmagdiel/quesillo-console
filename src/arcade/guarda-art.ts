// Pixel art for Vuelo del Guardabarranco: Nicaragua from the coffee hills of Matagalpa to the
// cliffs of the Pacific coast, in eight places, each with its own obstacles (coffee branches,
// power poles, adobe walls with windows, laundry, storm clouds, the Chicago wheel and its
// piñatas, palms and rocks). Every scenery layer tiles across the screen's width, so two copies
// side by side scroll forever.
import { createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { disc, line, oval, put, rect, rgb, rng } from './eco-icon';

const TAU = Math.PI * 2;

/** Darkens (k < 1) or lightens (k > 1) a #rrggbb colour. */
export const tone = (hex: string, k: number) => {
    const c = rgb(hex);
    const v = c.map((x) => Math.max(0, Math.min(255, Math.round(k > 1 ? x + (255 - x) * (k - 1) : x * k))));
    return '#' + v.map((x) => x.toString(16).padStart(2, '0')).join('');
};
/** Between two #rrggbb colours. */
export const mix = (a: string, b: string, t: number) => {
    const ca = rgb(a);
    const cb = rgb(b);
    return '#' + ca.map((x, i) => Math.round(x + (cb[i]! - x) * t).toString(16).padStart(2, '0')).join('');
};

// ---------- the places ----------

export type TKind = 'cafeto' | 'poste' | 'adobe' | 'ropa' | 'isla' | 'chicago' | 'palma' | 'roca';
export type TLook = {
    name: string;
    /** The far silhouettes and the nearer band, day colours. */
    far: string;
    near: string;
    ground: string;
    /** Obstacles met here, in turn. */
    kinds: TKind[];
    /** The ground is water: a crash there splashes. */
    water?: boolean;
};
export const LOOKS: TLook[] = [
    { name: 'Matagalpa', far: '#6c9c94', near: '#3f7a3a', ground: '#4a8a32', kinds: ['cafeto'] },
    { name: 'Sébaco', far: '#8aa8b0', near: '#6a9a40', ground: '#8a6a40', kinds: ['poste', 'cafeto'] },
    { name: 'Ciudad Darío', far: '#9a9aa8', near: '#c8a07a', ground: '#a07a50', kinds: ['adobe', 'poste'] },
    { name: 'Tipitapa', far: '#8a90a8', near: '#7a9a58', ground: '#6a8a3a', kinds: ['ropa', 'adobe', 'poste'] },
    { name: 'El lago', far: '#7a88a0', near: '#3a8ab0', ground: '#2a78a8', kinds: ['isla'], water: true },
    { name: 'Granada', far: '#6a8a7a', near: '#e8b048', ground: '#8a7a70', kinds: ['chicago', 'adobe'] },
    { name: 'Costa de Rivas', far: '#7a90a0', near: '#4a9ac0', ground: '#e0c890', kinds: ['palma', 'isla'] },
    { name: 'Los acantilados', far: '#90a8c0', near: '#8a7a6a', ground: '#6a6058', kinds: ['roca'] },
];

/** The size of each obstacle's two halves: a cap at the end facing the gap, a shaft behind it. */
export type TPart = { capW: number; capH: number; shaftW: number };
export const PARTS: Record<TKind, { top: TPart; bot: TPart }> = {
    cafeto: { top: { capW: 30, capH: 16, shaftW: 12 }, bot: { capW: 32, capH: 22, shaftW: 10 } },
    poste: { top: { capW: 30, capH: 8, shaftW: 8 }, bot: { capW: 30, capH: 8, shaftW: 8 } },
    adobe: { top: { capW: 34, capH: 8, shaftW: 32 }, bot: { capW: 40, capH: 9, shaftW: 32 } },
    ropa: { top: { capW: 24, capH: 18, shaftW: 18 }, bot: { capW: 26, capH: 14, shaftW: 8 } },
    isla: { top: { capW: 40, capH: 12, shaftW: 38 }, bot: { capW: 30, capH: 14, shaftW: 26 } },
    chicago: { top: { capW: 22, capH: 20, shaftW: 4 }, bot: { capW: 34, capH: 22, shaftW: 14 } },
    palma: { top: { capW: 30, capH: 14, shaftW: 22 }, bot: { capW: 36, capH: 14, shaftW: 8 } },
    roca: { top: { capW: 36, capH: 14, shaftW: 30 }, bot: { capW: 36, capH: 12, shaftW: 32 } },
};
/** How tall each obstacle picture is: more than the tallest screen, so a half never ends in view. */
export const PIECE_H = 300;
export const pieceW = (kind: TKind) => Math.max(PARTS[kind].top.capW, PARTS[kind].bot.capW, PARTS[kind].top.shaftW, PARTS[kind].bot.shaftW) + 6;

/** A smooth bumpy line that wraps around the width w (integer periods only, so it tiles). */
const ridge = (w: number, seed: number, waves: [number, number][]) => {
    const r = rng(seed);
    const ph = waves.map(() => r() * TAU);
    return (x: number) => waves.reduce((s, [k, a], i) => s + Math.sin((x / w) * TAU * k + ph[i]!) * a, 0);
};
const column = (p: TPixels, x: number, y0: number, y1: number, c: string, a = 1) => {
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(p.height, y1); y++) put(p, x, y, c, a);
};

// ---------- sky ----------

export type TPhase = 0 | 1 | 2;
export const PHASE_NAMES = ['día', 'tarde', 'noche'];
const SKIES: [string, string, string][] = [
    ['#58b8f0', '#9ad8f8', '#d8f4ff'],
    ['#5a5aa8', '#e87a6a', '#ffd08a'],
    ['#060a20', '#141a44', '#2a2a5a'],
];
/** Layer tint for each phase of the day: the scenery is drawn in day colours and tinted. */
export const PHASE_TINT = ['#ffffff', '#ffc8a8', '#5a6aa8'];

export const drawSky = (phase: TPhase, w: number, h: number): TPixels => {
    const p = createPixels(w, h);
    const [a, b, c] = SKIES[phase]!;
    for (let y = 0; y < h; y++) {
        const t = y / (h - 1);
        const col = t < 0.6 ? mix(a, b, t / 0.6) : mix(b, c, (t - 0.6) / 0.4);
        for (let x = 0; x < w; x++) put(p, x, y, col);
    }
    const r = rng(77 + phase);
    if (phase === 2)
        for (let i = 0; i < 90; i++) {
            const x = Math.floor(r() * w);
            const y = Math.floor(r() * h * 0.7);
            put(p, x, y, '#ffffff', 0.3 + r() * 0.6);
            if (r() < 0.12) {
                put(p, x + 1, y, '#ffffff', 0.3);
                put(p, x - 1, y, '#ffffff', 0.3);
                put(p, x, y + 1, '#ffffff', 0.3);
                put(p, x, y - 1, '#ffffff', 0.3);
            }
        }
    else
        for (let i = 0; i < 5; i++) {
            // soft streaks of cloud
            const cx = r() * w;
            const cy = 18 + r() * h * 0.35;
            for (let k = 0; k < 5; k++) oval(p, cx + k * 9 - 18, cy + Math.sin(k) * 2, 12 + r() * 6, 3 + r() * 2, phase ? '#ffd8c0' : '#ffffff', 0.22);
        }
    return p;
};

/** The sun by day, low and orange in the afternoon, the moon at night. */
export const drawSun = (phase: TPhase): TPixels => {
    const p = createPixels(40, 40);
    if (phase === 2) {
        disc(p, 20, 20, 16, '#c8d8ff', 0.12);
        disc(p, 20, 20, 9, '#f0f0e0');
        disc(p, 24, 17, 8, '#000000', 0);
        disc(p, 17, 22, 2, '#c8c8b8', 0.6);
        disc(p, 23, 17, 1.4, '#c8c8b8', 0.6);
        disc(p, 21, 25, 1, '#c8c8b8', 0.6);
    } else {
        disc(p, 20, 20, 19, phase ? '#ff9a50' : '#fff4c0', 0.16);
        disc(p, 20, 20, 13, phase ? '#ffb060' : '#fff8d8', 0.3);
        disc(p, 20, 20, 9, phase ? '#ffc070' : '#fffce8');
    }
    return p;
};

// ---------- the far silhouettes (volcanoes, hills, the sea) ----------

export const FAR_H = 96;
export const drawFar = (look: number, w: number): TPixels => {
    const p = createPixels(w, FAR_H);
    const L = LOOKS[look]!;
    const col = L.far;
    const r = rng(200 + look);
    const volcano = (cx: number, base: number, top: number, half: number, c: string, smoke = false) => {
        for (let x = Math.floor(cx - half); x <= cx + half; x++) {
            const d = Math.abs(x - cx) / half;
            const y = top + (base - top) * Math.pow(d, 0.75);
            for (const xx of [x, x + w, x - w]) column(p, xx, y, FAR_H, c);
        }
        // a lighter face on the sunny side
        for (let x = Math.floor(cx - half * 0.9); x < cx; x++) {
            const d = Math.abs(x - cx) / half;
            const y = top + (base - top) * Math.pow(d, 0.75);
            for (const xx of [x, x + w]) column(p, xx, y + 1, y + 6 + (1 - d) * 10, tone(c, 1.12), 0.5);
        }
        if (smoke) for (let k = 0; k < 6; k++) oval(p, cx + k * 6, top - 4 - k * 4, 4 + k * 1.5, 2.5 + k, '#e8e8f0', 0.35 - k * 0.04);
    };
    const hills = (base: number, amp: number, seed: number, waves: [number, number][], c: string) => {
        const f = ridge(w, seed, waves);
        for (let x = 0; x < w; x++) column(p, x, base + f(x) * amp, FAR_H, c);
    };
    if (look === 0) {
        hills(30, 12, 1, [[2, 1], [5, 0.5], [9, 0.25]], tone(col, 1.15));
        hills(48, 10, 2, [[3, 1], [7, 0.5], [13, 0.3]], col);
        // the mist of the cloud forest
        for (let i = 0; i < 8; i++) {
            const x = r() * w;
            const y = 44 + r() * 12;
            for (const ox of [0, w, -w]) oval(p, x + ox, y, 30, 4, '#e8f4f0', 0.3);
        }
    } else if (look === 1) {
        hills(56, 10, 3, [[2, 1], [4, 0.6], [11, 0.2]], tone(col, 1.1));
        hills(74, 4, 4, [[3, 1], [8, 0.4]], col);
    } else if (look === 2) {
        hills(44, 12, 5, [[2, 1], [5, 0.5], [12, 0.3]], tone(col, 1.1));
        hills(62, 8, 6, [[3, 1], [9, 0.4]], col);
    } else if (look === 3) {
        hills(70, 5, 7, [[2, 1], [6, 0.3]], tone(col, 1.1));
        volcano(w * 0.62, 72, 18, 70, col, true);
        volcano(w * 0.62 + 70, 74, 52, 26, tone(col, 0.92));
    } else if (look === 4) {
        volcano(w * 0.3, 82, 14, 74, col, true);
        volcano(w * 0.3 + 88, 84, 58, 30, tone(col, 0.92));
        hills(80, 2, 8, [[4, 1]], tone(col, 0.9));
    } else if (look === 5) {
        volcano(w * 0.55, 80, 22, 110, col);
        // Mombacho's broken crater
        for (let x = Math.floor(w * 0.55 - 10); x < w * 0.55 + 12; x++) column(p, x, 22, 26 + Math.sin(x) * 2, '#000000', 0);
        hills(78, 3, 9, [[3, 1], [7, 0.5]], tone(col, 0.9));
    } else if (look === 6) {
        // Ometepe: Concepción and Maderas over the lake
        volcano(w * 0.35, 80, 12, 64, col, true);
        volcano(w * 0.35 + 104, 82, 36, 48, tone(col, 0.94));
        hills(82, 1.5, 10, [[5, 1]], tone(col, 0.88));
    } else {
        // the open sea's horizon, with a far headland
        volcano(w * 0.8, 86, 60, 60, col);
        for (let i = 0; i < 6; i++) {
            const x = r() * w;
            const y = 20 + r() * 30;
            for (const ox of [0, w, -w]) oval(p, x + ox, y, 26, 5, '#ffffff', 0.18);
        }
    }
    return p;
};

// ---------- the near band (fields, towns, water) ----------

export const NEAR_H = 80;
export const drawNear = (look: number, w: number): TPixels => {
    const p = createPixels(w, NEAR_H);
    const L = LOOKS[look]!;
    const c = L.near;
    const r = rng(300 + look);
    const fill = (base: number, amp: number, seed: number, waves: [number, number][], col: string) => {
        const f = ridge(w, seed, waves);
        for (let x = 0; x < w; x++) column(p, x, base + f(x) * amp, NEAR_H, col);
        return f;
    };
    const house = (x: number, y: number, hw: number, hh: number, wall: string, roof = '#b8502a') => {
        for (const ox of [0, w, -w]) {
            rect(p, x + ox, y, hw, hh, wall);
            rect(p, x + ox, y + hh - 3, hw, 3, tone(wall, 0.8));
            for (let k = 0; k < 4; k++) rect(p, x + ox - 2 + k * 0.5, y - 4 + k, hw + 4 - k, 1, k % 2 ? roof : tone(roof, 0.85));
            rect(p, x + ox + Math.floor(hw / 2) - 2, y + hh - 9, 4, 9, '#5a3420');
            if (hw > 16) rect(p, x + ox + 3, y + 4, 4, 4, '#3a2a30');
        }
    };
    if (look === 0) {
        // coffee hills: rows of bushes on the slopes, shade trees
        const f = fill(26, 8, 11, [[2, 1], [5, 0.4]], c);
        for (let x = 0; x < w; x += 5)
            for (let y = Math.floor(30 + f(x) * 8); y < NEAR_H; y += 6) disc(p, x + ((y / 6) % 2) * 2.5, y, 2.2, tone(c, 0.8), 0.9);
        for (let i = 0; i < 7; i++) {
            const x = Math.floor((i / 7) * w + r() * 20);
            const y = 22 + f(x) * 8;
            column(p, x, y, y + 14, '#4a3020');
            oval(p, x, y, 9, 5, tone(c, 0.75));
            oval(p, x - 1, y - 1, 7, 3.5, tone(c, 1.1));
        }
    } else if (look === 1) {
        // Sébaco's onion fields and a line of power poles
        fill(40, 3, 12, [[3, 1], [7, 0.4]], c);
        for (let y = 44; y < NEAR_H; y += 4) for (let x = 0; x < w; x += 3) put(p, x + (y % 8 ? 1 : 0), y, y % 8 ? '#9a6aa8' : tone(c, 1.15), 0.9);
        for (let x = 20; x < w; x += 96) {
            column(p, x, 14, 44, '#5a4028');
            rect(p, x - 6, 16, 13, 1, '#5a4028');
        }
        for (let x = 0; x < w; x++) put(p, x, 18 + Math.abs(Math.sin(((x - 20) / 96) * Math.PI)) * 5, '#2a2a2a', 0.7);
    } else if (look === 2) {
        // Ciudad Darío: white houses with red tile roofs and the church
        fill(46, 2, 13, [[2, 1]], tone(c, 0.9));
        for (let x = 4; x < w; x += 34 + Math.floor(r() * 10)) house(x, 30 + Math.floor(r() * 8), 22 + Math.floor(r() * 8), 18, r() < 0.5 ? '#f0e8d8' : '#e8d0a8');
        const cx = Math.floor(w * 0.5);
        rect(p, cx, 8, 14, 40, '#f4f0e8');
        rect(p, cx + 3, 2, 8, 8, '#f4f0e8');
        rect(p, cx + 6, 0, 2, 3, '#c8a040');
        rect(p, cx + 5, 12, 4, 6, '#5a4a40');
        rect(p, cx + 4, 34, 6, 14, '#6a4028');
    } else if (look === 3) {
        // Tipitapa: the river, its bank, little houses with laundry out
        fill(38, 3, 14, [[3, 1], [6, 0.4]], c);
        for (let x = 0; x < w; x++) column(p, x, 58 + Math.sin((x / w) * TAU * 4) * 1.5, 70, '#5aa0c0');
        for (let x = 0; x < w; x += 7) put(p, x + (r() * 4) | 0, 62 + ((r() * 6) | 0), '#c8f0ff', 0.6);
        for (let x = 10; x < w; x += 64) {
            house(x, 26, 20, 16, r() < 0.5 ? '#d8b0e0' : '#a8d8c0', '#8a5a3a');
            for (let k = 0; k < 4; k++) rect(p, x + 26 + k * 5, 32, 3, 5, ['#ff5a5a', '#5a8aff', '#ffd040', '#ffffff'][k]!);
            line(p, x + 24, 31, x + 46, 31, '#3a3a3a');
        }
    } else if (look === 4) {
        // the lake: waves and pangas
        for (let y = 30; y < NEAR_H; y++) for (let x = 0; x < w; x++) put(p, x, y, mix(tone(c, 1.15), c, (y - 30) / 50));
        for (let y = 34; y < NEAR_H; y += 5) for (let x = 0; x < w; x += 9) line(p, x + (y % 2) * 4, y, x + (y % 2) * 4 + 4, y, '#d8f4ff', 0.45);
        for (let x = 30; x < w; x += 128) {
            line(p, x, 40, x + 18, 40, '#a84a2a');
            line(p, x + 1, 41, x + 17, 41, '#7a3020');
            line(p, x + 3, 42, x + 15, 42, '#7a3020');
            column(p, x + 9, 30, 40, '#4a3020');
            disc(p, x + 9, 35, 1.5, '#3a3a3a');
        }
    } else if (look === 5) {
        // Granada: colourful colonial fronts and the yellow cathedral
        const fronts = ['#e8b048', '#5ac8b0', '#e85a6a', '#6a9ae8', '#f0e0c0', '#c86ad0'];
        let x = 0;
        while (x < w) {
            const fw = 26 + Math.floor(r() * 12);
            const fh = 22 + Math.floor(r() * 10);
            const fc = fronts[Math.floor(r() * fronts.length)]!;
            rect(p, x, NEAR_H - fh, Math.min(fw, w - x), fh, fc);
            rect(p, x, NEAR_H - fh, Math.min(fw, w - x), 2, '#a8402a');
            for (let k = 4; k < fw - 6 && x + k + 4 < w; k += 10) rect(p, x + k, NEAR_H - fh + 7, 5, 9, '#4a3a3a');
            x += fw;
        }
        const cx = Math.floor(w * 0.3);
        rect(p, cx, 20, 46, 40, '#f0c040');
        rect(p, cx + 2, 8, 10, 14, '#f0c040');
        rect(p, cx + 34, 8, 10, 14, '#f0c040');
        disc(p, cx + 7, 8, 5, '#d84a3a');
        disc(p, cx + 39, 8, 5, '#d84a3a');
        disc(p, cx + 23, 18, 8, '#d84a3a');
        rect(p, cx + 19, 40, 8, 20, '#6a3a20');
        rect(p, cx, 20, 46, 2, '#ffffff');
    } else if (look === 6) {
        // the coast: sea, beach and palms
        for (let y = 26; y < 60; y++) for (let x = 0; x < w; x++) put(p, x, y, mix(tone(c, 1.2), c, (y - 26) / 34));
        for (let y = 30; y < 60; y += 6) for (let x = 0; x < w; x += 11) line(p, x + (y % 4), y, x + (y % 4) + 5, y, '#ffffff', 0.4);
        for (let x = 0; x < w; x++) column(p, x, 58 + Math.sin((x / w) * TAU * 6) * 1.2, NEAR_H, '#e8d098');
        for (let x = 0; x < w; x++) put(p, x, 58 + Math.sin((x / w) * TAU * 6) * 1.2, '#ffffff', 0.8);
        for (let x = 20; x < w; x += 70) {
            for (let k = 0; k < 34; k++) put(p, x + Math.sin(k / 12) * 5, 70 - k, '#8a6a40');
            const tx = x + Math.sin(34 / 12) * 5;
            for (let a = 0; a < 6; a++) {
                const ang = -Math.PI + (a / 5) * Math.PI;
                for (let k = 0; k < 12; k++) put(p, tx + Math.cos(ang) * k, 36 + Math.sin(ang) * k * 0.5 + (k * k) / 30, '#2a7a3a');
            }
        }
    } else {
        // the cliffs: tall rock walls above the surf, nests in the cracks
        const f = fill(12, 10, 15, [[3, 1], [7, 0.6], [15, 0.3]], c);
        for (let x = 0; x < w; x += 2) for (let y = Math.floor(14 + f(x) * 10); y < NEAR_H; y += 7) put(p, x, y + (x % 6 ? 0 : 2), tone(c, 0.75), 0.8);
        for (let i = 0; i < 6; i++) {
            const x = (r() * w) | 0;
            const y = 30 + ((r() * 30) | 0);
            oval(p, x, y, 4, 2, '#5a4028');
            oval(p, x, y - 1, 3, 1.2, '#7a5a38');
        }
        for (let x = 0; x < w; x++) for (let y = 72; y < NEAR_H; y++) put(p, x, y, (x + y) % 5 ? '#e8f4ff' : '#a8d8f0', 0.8);
    }
    return p;
};

// ---------- the ground strip ----------

export const GROUND_H = 18;
export const drawGround = (look: number, w: number): TPixels => {
    const p = createPixels(w, GROUND_H);
    const L = LOOKS[look]!;
    const c = L.ground;
    const r = rng(400 + look);
    for (let y = 0; y < GROUND_H; y++) for (let x = 0; x < w; x++) put(p, x, y, tone(c, 1 - y * 0.015));
    if (L.water) {
        for (let y = 2; y < GROUND_H; y += 3) for (let x = 0; x < w; x += 8) line(p, x + (y % 2) * 4, y, x + (y % 2) * 4 + 3, y, '#c8ecff', 0.55);
        for (let x = 0; x < w; x++) put(p, x, 0, '#e8f8ff', 0.8);
    } else if (look === 0 || look === 3) {
        for (let x = 0; x < w; x++) {
            put(p, x, 0, tone(c, 1.3));
            if (x % 3 === 0) put(p, x, 1 + (x % 2), tone(c, 1.2));
        }
        for (let i = 0; i < 60; i++) put(p, (r() * w) | 0, 3 + ((r() * 14) | 0), tone(c, 0.7));
        for (let i = 0; i < 10; i++) {
            const x = (r() * w) | 0;
            put(p, x, 1, '#ffd84a');
            put(p, x + 1, 1, '#ff8a3a');
        }
    } else if (look === 5 || look === 2) {
        // cobbles
        for (let y = 1; y < GROUND_H; y += 4)
            for (let x = (y % 8) * 2; x < w + 6; x += 7) {
                oval(p, x % w, y + 1.5, 2.8, 1.5, tone(c, 1.15));
                put(p, (x + 1) % w, y, tone(c, 1.3), 0.6);
            }
        for (let x = 0; x < w; x++) put(p, x, 0, tone(c, 0.7));
    } else if (look === 6) {
        for (let i = 0; i < 120; i++) put(p, (r() * w) | 0, 1 + ((r() * 17) | 0), r() < 0.5 ? '#f8e8b8' : '#c8a870');
        for (let i = 0; i < 5; i++) {
            const x = (r() * w) | 0;
            disc(p, x, 6 + r() * 8, 1.2, '#ffffff', 0.8);
        }
        for (let x = 0; x < w; x++) put(p, x, 0, '#fff4d8');
    } else if (look === 7) {
        for (let i = 0; i < 40; i++) oval(p, r() * w, 4 + r() * 12, 3 + r() * 3, 1.5 + r(), tone(c, 0.8 + r() * 0.4));
        for (let x = 0; x < w; x++) put(p, x, 0, tone(c, 1.3));
    } else {
        // dirt road with ruts
        for (let x = 0; x < w; x++) {
            put(p, x, 0, '#6a9a40');
            put(p, x, 1, '#5a8a38', 0.8);
            put(p, x, 7, tone(c, 0.8));
            put(p, x, 12, tone(c, 0.8));
        }
        for (let i = 0; i < 70; i++) put(p, (r() * w) | 0, 3 + ((r() * 14) | 0), tone(c, 1.2));
    }
    return p;
};

// ---------- the obstacles ----------

/**
 * One half of an obstacle, PIECE_H tall: `bot` grows up from the ground with its cap on top,
 * `top` hangs from the sky with its cap at the bottom. The picture's middle column is the
 * obstacle's middle.
 */
export const drawPiece = (kind: TKind, half: 'top' | 'bot'): TPixels => {
    const pw = pieceW(kind);
    const p = createPixels(pw, PIECE_H);
    const d = PARTS[kind][half];
    const mid = pw / 2;
    const r = rng(kind.length * 31 + (half === 'top' ? 7 : 3));
    // draw as if it were the bottom half (cap at y = 0), then flip if it hangs
    const shaft = (col: string, edge: string) => {
        const x0 = Math.round(mid - d.shaftW / 2);
        rect(p, x0, d.capH - 2, d.shaftW, PIECE_H, col);
        for (let y = d.capH; y < PIECE_H; y++) {
            put(p, x0, y, edge);
            put(p, x0 + d.shaftW - 1, y, edge);
        }
        return x0;
    };
    if (kind === 'cafeto') {
        if (half === 'bot') {
            // a coffee bush: a woody trunk and a round crown full of red cherries
            const x0 = shaft('#6a4628', '#3a2414');
            for (let y = d.capH; y < PIECE_H; y += 5) line(p, x0 + 2, y, x0 + d.shaftW - 3, y + 2, '#56381e', 0.7);
            for (let k = 0; k < 7; k++) oval(p, mid + (r() - 0.5) * 20, 6 + r() * 12, 7 + r() * 4, 5, '#1e5a24');
            for (let k = 0; k < 9; k++) oval(p, mid + (r() - 0.5) * 22, 4 + r() * 12, 4 + r() * 2, 2.5, '#3a8a32');
            for (let k = 0; k < 14; k++) disc(p, mid + (r() - 0.5) * 24, 6 + r() * 14, 1.2, r() < 0.7 ? '#d02a20' : '#f06a20');
        } else {
            // a shade tree's branch hanging down, with leaf clumps along it
            const x0 = shaft('#5a3a22', '#2e1c10');
            for (let y = d.capH + 10; y < PIECE_H; y += 28) {
                oval(p, mid + (r() - 0.5) * 6, y, 11, 5, '#1e5a24');
                oval(p, mid + (r() - 0.5) * 6, y - 1, 8, 3, '#3a8a32');
            }
            for (let y = d.capH; y < PIECE_H; y += 6) put(p, x0 + 3, y, '#7a5a3a');
            for (let k = 0; k < 8; k++) oval(p, mid + (r() - 0.5) * 18, 5 + r() * 10, 6 + r() * 3, 4, '#1e5a24');
            for (let k = 0; k < 8; k++) oval(p, mid + (r() - 0.5) * 18, 4 + r() * 9, 3.5, 2.2, '#4a9a3a');
            for (let k = 0; k < 4; k++) {
                // guaba pods
                const x = mid + (r() - 0.5) * 18;
                line(p, x, 4, x + 1, 12, '#8ab040');
            }
        }
    } else if (kind === 'poste') {
        // a wooden power pole with its crossbar and glass insulators
        shaft('#7a5434', '#4a301c');
        for (let y = d.capH; y < PIECE_H; y += 9) put(p, mid - 1, y, '#5a3a22');
        rect(p, mid - d.capW / 2, 2, d.capW, 4, '#5a3a22');
        rect(p, mid - d.capW / 2, 2, d.capW, 1, '#8a6440');
        for (const ox of [-12, -5, 5, 12]) {
            rect(p, mid + ox - 1, 0, 3, 2, '#7ad0c0');
            put(p, mid + ox, 0, '#d8fff8');
        }
        if (half === 'top') {
            // a transformer drum hung on it
            rect(p, mid - 6, 14, 12, 14, '#8a9098');
            rect(p, mid - 6, 14, 2, 14, '#b8c0c8');
            rect(p, mid - 7, 13, 14, 2, '#6a7078');
        } else {
            // a street lamp
            line(p, mid, 12, mid + 9, 10, '#3a3a3a');
            rect(p, mid + 7, 10, 5, 2, '#3a3a3a');
            put(p, mid + 9, 12, '#ffe8a0');
        }
    } else if (kind === 'adobe') {
        // a whitewashed adobe wall, bricks showing where the lime fell off, a blue base stripe
        const x0 = shaft('#ece0c8', '#b8a080');
        for (let k = 0; k < 9; k++) {
            const y = d.capH + 6 + r() * 220;
            const x = x0 + 3 + r() * (d.shaftW - 12);
            for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) rect(p, x + i * 5 + (j % 2) * 2, y + j * 3, 4, 2, '#b8784a');
        }
        if (half === 'bot') {
            // the clay tile roof over the gap
            for (let k = 0; k < d.capH; k++) rect(p, mid - d.capW / 2 + (d.capH - k) * 0.3, k, d.capW - (d.capH - k) * 0.6, 1, k % 3 === 2 ? '#7a2e18' : '#b84a28');
            for (let x = mid - d.capW / 2 + 2; x < mid + d.capW / 2 - 2; x += 4) line(p, x, 0, x, d.capH - 1, '#d86a40', 0.6);
            rect(p, x0, 120, d.shaftW, 16, '#3a7ac0');
        } else {
            // the window's lintel and an open wooden shutter each side
            rect(p, mid - d.capW / 2, 0, d.capW, d.capH, '#6a4028');
            rect(p, mid - d.capW / 2, 0, d.capW, 1, '#8a5a38');
            for (const s of [-1, 1]) {
                rect(p, mid + s * (d.shaftW / 2 - 1) - (s < 0 ? 3 : 0), d.capH, 3, 18, '#2a8a5a');
                for (let y = d.capH + 1; y < d.capH + 18; y += 3) put(p, mid + s * (d.shaftW / 2) - (s < 0 ? 2 : 0), y, '#1a5a3a');
            }
            // a flowerpot on the sill
            rect(p, mid + 5, 14, 6, 4, '#c8582a');
            disc(p, mid + 8, 12, 2.5, '#ff5a8a');
        }
    } else if (kind === 'ropa') {
        if (half === 'top') {
            // laundry pinned along a hanging rope: shirts, a skirt, a towel
            column(p, Math.round(mid), 0, PIECE_H, '#c8b898');
            const cloth = ['#ff5a5a', '#4a8aff', '#ffd040', '#ffffff', '#5ad08a', '#ff8ad8'];
            for (let y = 0; y < PIECE_H; y += 22) {
                const c = cloth[(y / 22) % cloth.length]!;
                const ww = y === 0 ? d.capW : d.shaftW;
                rect(p, mid - ww / 2, y + 2, ww, 16, c);
                rect(p, mid - ww / 2, y + 2, ww, 2, tone(c, 0.75));
                if (y > 0 && (y / 22) % 2) {
                    rect(p, mid - ww / 2 - 3, y + 2, 3, 6, c);
                    rect(p, mid + ww / 2, y + 2, 3, 6, c);
                }
                for (let k = 0; k < ww; k += 4) put(p, mid - ww / 2 + k, y + 15, tone(c, 0.8));
                rect(p, mid - 3, y + 1, 2, 3, '#8a6a40');
                rect(p, mid + 2, y + 1, 2, 3, '#8a6a40');
            }
            // the bottom of the last garment is the cap: drip a little water
            put(p, mid - 4, 0, '#bfe8ff');
            put(p, mid + 3, 0, '#bfe8ff');
        } else {
            // the clothesline post with a basket of washing on top
            shaft('#8a6440', '#5a3e24');
            for (let k = 0; k < d.capH - 2; k++) rect(p, mid - d.capW / 2 + k * 0.2, k + 2, d.capW - k * 0.4, 1, k % 2 ? '#c8984a' : '#a87a38');
            oval(p, mid - 4, 2, 6, 3, '#ffffff');
            oval(p, mid + 5, 2, 5, 3, '#4a8aff');
            oval(p, mid, 1, 4, 2, '#ff5a5a');
        }
    } else if (kind === 'isla') {
        if (half === 'bot') {
            // a rocky islet rising from the water, with a little palm
            const x0 = Math.round(mid - d.shaftW / 2);
            for (let y = d.capH - 2; y < PIECE_H; y++) {
                const wv = d.shaftW + Math.sin(y * 0.3) * 2;
                rect(p, mid - wv / 2, y, wv, 1, y % 9 < 2 ? '#4a5048' : '#5a6458');
            }
            for (let y = d.capH; y < PIECE_H; y += 4) put(p, x0 + 4 + (y % 12), y, '#7a8678');
            oval(p, mid, d.capH, d.capW / 2, 6, '#4a8a3a');
            oval(p, mid - 2, d.capH - 2, d.capW / 2 - 4, 4, '#6aaa48');
            for (let k = 0; k < 10; k++) put(p, mid + 5 + Math.sin(k / 4) * 2, d.capH - 1 - k, '#7a5a38');
            for (let a = 0; a < 5; a++) {
                const ang = -Math.PI + (a / 4) * Math.PI;
                for (let k = 0; k < 8; k++) put(p, mid + 6 + Math.cos(ang) * k, 0 + Math.sin(ang) * k * 0.4 + (k * k) / 20, '#2a7a3a');
            }
        } else {
            // a heavy storm cloud hanging low, rain falling from it
            for (let y = 0; y < PIECE_H; y++) {
                const wv = d.shaftW + Math.sin(y * 0.18) * 3;
                rect(p, mid - wv / 2, y, wv, 1, mix('#6a7084', '#4a5064', Math.min(1, y / 120)));
            }
            for (let k = 0; k < 5; k++) disc(p, mid - 16 + k * 8, 8 + (k % 2) * 2, 7, '#7a8094');
            for (let k = 0; k < 5; k++) disc(p, mid - 16 + k * 8, 6 + (k % 2) * 2, 5, '#9098a8');
            for (let k = 0; k < 7; k++) line(p, mid - 15 + k * 5, 0, mid - 17 + k * 5, -6, '#a8c8f0', 0.5);
        }
    } else if (kind === 'chicago') {
        if (half === 'bot') {
            // the Chicago wheel of the fiestas: a lattice tower with a gondola and a piece of rim
            for (let y = d.capH; y < PIECE_H; y++) {
                const k = y % 10;
                put(p, mid - 6, y, '#d8d8e0');
                put(p, mid + 6, y, '#d8d8e0');
                put(p, mid - 6 + (k * 12) / 10, y, '#a8a8b8');
                put(p, mid + 6 - (k * 12) / 10, y, '#a8a8b8');
            }
            for (let a = -2.6; a < -0.5; a += 0.02) {
                put(p, mid + Math.cos(a) * 17, d.capH + 6 + Math.sin(a) * 6, '#ff4a6a');
                put(p, mid + Math.cos(a) * 17, d.capH + 7 + Math.sin(a) * 6, '#ffd040');
            }
            for (let k = -2; k <= 2; k++) put(p, mid + k * 6, d.capH + 2 - Math.abs(k), '#ffffa0');
            rect(p, mid - 8, 4, 16, 10, '#3a9ae8');
            rect(p, mid - 8, 4, 16, 2, '#ffffff');
            rect(p, mid - 6, 8, 12, 2, '#1a5aa8');
            line(p, mid, 0, mid, 4, '#a8a8b8');
        } else {
            // a piñata hung on a rope over the street: a star with paper points
            column(p, Math.round(mid), 0, PIECE_H, '#d8c8a0');
            disc(p, mid, 9, 7, '#ff5ab0');
            const pts = 5;
            for (let k = 0; k < pts; k++) {
                const a = (k / pts) * TAU - Math.PI / 2;
                for (let j = 0; j < 9; j++) {
                    const s = j / 9;
                    disc(p, mid + Math.cos(a) * (6 + j), 9 + Math.sin(a) * (6 + j) * 0.9, 2.2 * (1 - s) + 0.4, ['#ffd040', '#3ad0ff', '#ff6a3a', '#8aff5a', '#c86aff'][k]!);
                }
            }
            disc(p, mid, 9, 4, '#ff8ad0');
            put(p, mid - 1, 8, '#ffffff');
            for (let k = 0; k < 6; k++) line(p, mid - 5 + k * 2, 16, mid - 5 + k * 2, 19 + (k % 2), ['#ff5a5a', '#ffd040', '#3ad0ff'][k % 3]!);
        }
    } else if (kind === 'palma') {
        if (half === 'bot') {
            // a coconut palm, its crown the cap
            for (let y = 6; y < PIECE_H; y++) rect(p, mid - 4 + Math.sin(y / 40) * 2, y, 8, 1, y % 5 ? '#9a7a4a' : '#7a5a34');
            for (let a = 0; a < 7; a++) {
                const ang = -Math.PI - 0.1 + (a / 6) * (Math.PI + 0.2);
                for (let k = 0; k < 17; k++) {
                    const x = mid + Math.cos(ang) * k;
                    const y = 6 + Math.sin(ang) * k * 0.45 + (k * k) / 40;
                    put(p, x, y, '#2a7a3a');
                    put(p, x, y + 1, '#1a5a2a');
                }
            }
            disc(p, mid - 2, 8, 2, '#6a4a20');
            disc(p, mid + 2, 9, 2, '#7a5a28');
        } else {
            // fronds of a leaning palm hanging into the sky's gap, coconuts at the end
            for (let y = 0; y < PIECE_H; y++) {
                const wv = d.shaftW + Math.sin(y * 0.25) * 4;
                for (let x = Math.round(mid - wv / 2); x < mid + wv / 2; x++) if ((x + y) % 3) put(p, x, y, (x + y) % 7 ? '#2a7a3a' : '#4a9a48');
            }
            for (let k = 0; k < 3; k++) disc(p, mid - 6 + k * 6, 5, 3, k === 1 ? '#7a5a28' : '#5a4018');
            for (let k = 0; k < 9; k++) line(p, mid - 14 + k * 3.5, 0, mid - 15 + k * 3.5, 8, '#2a7a3a', 0.9);
        }
    } else {
        // the cliffs' rock pillars, ledges with grass and guano
        for (let y = 0; y < PIECE_H; y++) {
            const wv = (y < d.capH ? d.capW : d.shaftW) + Math.sin(y * 0.4 + (half === 'top' ? 1 : 0)) * 2 + Math.sin(y * 0.13) * 2;
            for (let x = Math.round(mid - wv / 2); x < mid + wv / 2; x++) put(p, x, y, (x * 3 + y) % 11 < 2 ? '#5a5048' : (y % 17 < 2 ? '#7a6e60' : '#8a7e70'));
        }
        for (let y = d.capH + 10; y < PIECE_H; y += 30) rect(p, mid - d.shaftW / 2, y, d.shaftW, 2, '#5a5048');
        for (let x = Math.round(mid - d.capW / 2); x < mid + d.capW / 2; x++) {
            put(p, x, 0, '#5aa040');
            if (x % 3) put(p, x, 1, '#3a8030');
        }
        for (let k = 0; k < 6; k++) put(p, mid - 12 + k * 5, 3 + (k % 2), '#f0f0e8');
    }
    if (half === 'top') {
        // flip: the cap goes to the bottom
        const q = createPixels(pw, PIECE_H);
        for (let y = 0; y < PIECE_H; y++) q.data.set(p.data.subarray((PIECE_H - 1 - y) * pw * 4, (PIECE_H - y) * pw * 4), y * pw * 4);
        return q;
    }
    return p;
};

// ---------- small things ----------

/** A ripe jocote: red and orange, a shine and a leaf. */
export const drawJocote = (): TPixels => {
    const p = createPixels(12, 12);
    disc(p, 6, 7, 4.2, '#a82a18');
    disc(p, 6, 7, 3.6, '#e84a20');
    oval(p, 7, 8, 2.4, 2, '#ff8a2a', 0.8);
    put(p, 4, 5, '#ffe0b0');
    put(p, 5, 5, '#ffd090', 0.6);
    line(p, 6, 3, 7, 1, '#5a3a20');
    oval(p, 8.5, 2, 2, 1, '#4a9a30');
    return p;
};
/** A leaf blown by the December wind. */
export const drawLeaf = (): TPixels => {
    const p = createPixels(8, 6);
    oval(p, 4, 3, 3.5, 1.8, '#ffffff');
    line(p, 1, 3, 7, 3, '#c8c8c8');
    return p;
};
/** A soft round glow (fireflies, the jocote's shine), white so it can be tinted. */
export const drawGlow = (r: number): TPixels => {
    const s = r * 2 + 2;
    const p = createPixels(s, s);
    for (let y = 0; y < s; y++)
        for (let x = 0; x < s; x++) {
            const d = Math.hypot(x + 0.5 - s / 2, y + 0.5 - s / 2) / r;
            if (d < 1) put(p, x, y, '#ffffff', Math.pow(1 - d, 2));
        }
    return p;
};
export const drawDot = (): TPixels => {
    const p = createPixels(3, 3);
    put(p, 1, 1, '#ffffff');
    put(p, 0, 1, '#ffffff', 0.5);
    put(p, 2, 1, '#ffffff', 0.5);
    put(p, 1, 0, '#ffffff', 0.5);
    put(p, 1, 2, '#ffffff', 0.5);
    return p;
};
/** A feather, for the crash. */
export const drawFeather = (): TPixels => {
    const p = createPixels(7, 3);
    oval(p, 3.5, 1.5, 3.2, 1.2, '#ffffff');
    line(p, 0, 1, 6, 1, '#c0c0c0');
    return p;
};
/** The twig Chepito carries for the nest. */
export const drawTwig = (): TPixels => {
    const p = createPixels(18, 6);
    line(p, 0, 4, 17, 2, '#7a5430');
    line(p, 0, 5, 17, 3, '#5a3a1e');
    line(p, 6, 3, 9, 0, '#7a5430');
    line(p, 12, 2, 15, 5, '#7a5430');
    oval(p, 9, 0.5, 1.5, 0.8, '#5aa040');
    return p;
};
/** A town's road sign: the end of a stretch of the Ruta al Nido. */
export const drawSign = (): TPixels => {
    const p = createPixels(100, 60);
    for (const x of [24, 72]) {
        rect(p, x, 18, 4, 42, '#8a8a90');
        rect(p, x, 18, 1, 42, '#b8b8c0');
    }
    rect(p, 0, 0, 100, 20, '#e8f0e8');
    rect(p, 1, 1, 98, 18, '#1a6a3a');
    rect(p, 2, 2, 96, 16, '#2a8a4a');
    return p;
};
/** Where the nest's hole sits in its cliff picture (the sprite's anchor). */
export const NEST_W = 96;
export const NEST_HOLE_Y = 64;
/** The family's nest in a hole of a cliff that rises from the ground, the parents peeking out. */
export const drawNest = (): TPixels => {
    const p = createPixels(NEST_W, PIECE_H);
    const r = rng(808);
    for (let y = 8; y < PIECE_H; y++) {
        const half = 40 + Math.sin(y * 0.09) * 4 + Math.sin(y * 0.31) * 2 + Math.min(8, y * 0.2) - 8;
        for (let x = Math.round(48 - half); x < 48 + half; x++) put(p, x, y, (x * 3 + y) % 13 < 2 ? '#6a5e52' : y % 23 < 2 ? '#7a6e60' : '#8a7e70');
    }
    for (let i = 0; i < 40; i++) oval(p, 14 + r() * 68, 20 + r() * 270, 3 + r() * 4, 1.2, '#6a5e52', 0.8);
    for (let x = 12; x < 84; x++) {
        put(p, x, 8 + Math.sin(x / 5) * 1.5, '#5aa040');
        put(p, x, 9 + Math.sin(x / 5) * 1.5, '#3a8030');
    }
    const cy = NEST_HOLE_Y;
    oval(p, 48, cy, 18, 13, '#1a1410');
    oval(p, 48, cy + 1, 15, 10, '#2a2018');
    // mamá and papá peeking out, brows shining
    for (const [hx, dir] of [[42, -1], [54, 1]] as const) {
        disc(p, hx, cy - 1, 4, '#3f6a28');
        disc(p, hx, cy - 1.4, 3.4, '#6aa040');
        line(p, hx - 3, cy - 3, hx + 3, cy - 3, '#4ef0f0');
        line(p, hx - 3, cy - 1.5, hx + 3, cy - 1.5, '#121418');
        put(p, hx + dir, cy - 1.5, '#c8401a');
        line(p, hx + dir * 3, cy - 1, hx + dir * 7, cy + 0.5, '#1a1c20');
        oval(p, hx + dir * 1.5, cy + 2, 1.2, 1.3, '#101214');
    }
    // the twigs of the nest at the hole's lip
    oval(p, 48, cy + 10, 20, 4, '#7a5430');
    for (let k = 0; k < 20; k++) line(p, 29 + k * 2, cy + 8 + (k % 3), 31 + k * 2, cy + 13 - (k % 2), k % 2 ? '#5a3a1e' : '#9a7448');
    return p;
};
/** A medal: bronze, silver or gold, with a ribbon in the flag's blue and white. */
export const MEDAL_COLORS = ['#3a3448', '#c87a3a', '#c8d0d8', '#ffd040'];
export const drawMedal = (level: number): TPixels => {
    const p = createPixels(14, 18);
    rect(p, 3, 0, 3, 7, '#2a6ad0');
    rect(p, 6, 0, 2, 7, '#ffffff');
    rect(p, 8, 0, 3, 7, '#2a6ad0');
    const c = MEDAL_COLORS[level]!;
    disc(p, 7, 11.5, 5.5, tone(c, 0.7));
    disc(p, 7, 11.5, 4.6, c);
    disc(p, 7, 11.5, 2.4, tone(c, level ? 1.25 : 1.1));
    if (level) put(p, 5, 9, '#ffffff', 0.8);
    return p;
};
/** A strip across the screen's top or bottom for the HUD. */
export const drawVignette = (w: number, h: number): TPixels => {
    const p = createPixels(w, h);
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const dx = (x - w / 2) / (w / 2);
            const dy = (y - h / 2) / (h / 2);
            const d = Math.sqrt(dx * dx * 0.6 + dy * dy);
            if (d > 0.75) put(p, x, y, '#000010', Math.min(0.55, (d - 0.75) * 1.2));
        }
    return p;
};
