// Pixel art for Volcanazo: volcano boarding down Cerro Negro, near León, Nicaragua.
import { createPixels, drawLine, fillCircle, fillEllipse, fillPolygon, fillRect, outlinePixels, setPixel } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';

const INK = '#0b0710';
const poly = (p: TPixels, pts: number[][], color: string) => fillPolygon(p, pts.map(([x, y]) => ({ x: x!, y: y! })), color);

/** The boards: plywood, formica, lava. */
export const BOARDS = [
    { name: 'Tabla de plywood', top: '#c8a070', edge: '#8a6a40', speed: 150, turn: 2.6, need: 'inicial' },
    { name: 'Tabla de formica', top: '#5e81ac', edge: '#3b4f70', speed: 168, turn: 3.2, need: '25 obsidianas' },
    { name: 'Tabla de lava', top: '#ff6a2a', edge: '#a8301a', speed: 185, turn: 3.0, need: 'terminar la historia' },
] as const;

/** The rider seen from above, heading down the screen, in the orange overalls and goggles. */
export const drawRider = (board: number, crouch: boolean): TPixels => {
    const b = BOARDS[board]!;
    const p = createPixels(24, 24);
    // the board, across the direction of travel
    fillRect(p, 2, 13, 20, 5, b.top);
    fillRect(p, 2, 17, 20, 1, b.edge);
    fillRect(p, 1, 14, 1, 3, b.top);
    fillRect(p, 22, 14, 1, 3, b.top);
    // feet and legs
    fillRect(p, 6, 13, 3, 3, '#2e3440');
    fillRect(p, 15, 13, 3, 3, '#2e3440');
    // body in orange overalls, arms out for balance
    fillEllipse(p, 12, crouch ? 11 : 10, 5, 4, '#ff8c1a');
    fillRect(p, 3, 9, 5, 2, '#ff8c1a');
    fillRect(p, 16, 9, 5, 2, '#ff8c1a');
    fillRect(p, 2, 9, 2, 2, '#e0b080');
    fillRect(p, 20, 9, 2, 2, '#e0b080');
    // backpack strap, helmet, goggles
    drawLine(p, 9, 8, 15, 12, '#d8dee9');
    fillCircle(p, 12, 5, 3, '#eceff4');
    fillRect(p, 10, 6, 5, 1, '#88c0d0');
    return outlinePixels(p, INK);
};

export const drawRock = (i: number): TPixels => {
    const p = createPixels(18, 14);
    const pts = i % 2 ? [[1, 12], [3, 4], [8, 1], [14, 3], [17, 10], [12, 13]] : [[0, 11], [5, 2], [11, 0], [16, 6], [15, 13], [4, 13]];
    poly(p, pts, '#1e1e26');
    poly(p, pts.map(([x, y]) => [x! * 0.7 + 2, y! * 0.6 + 1]), '#3a3a48');
    setPixel(p, 7, 4, '#6a6a7a');
    return outlinePixels(p, INK);
};

export const drawBoulder = (frame: number): TPixels => {
    const p = createPixels(16, 16);
    fillCircle(p, 8, 8, 7, '#3a2e2a');
    fillCircle(p, 6, 6, 4, '#5a4a40');
    const a = frame * 0.8;
    for (let k = 0; k < 3; k++) setPixel(p, Math.round(8 + Math.cos(a + k * 2.1) * 4), Math.round(8 + Math.sin(a + k * 2.1) * 4), '#1e1814');
    return outlinePixels(p, INK);
};

/** A fumarole: a yellow sulphur crust around a vent. */
export const drawVent = (hot: boolean): TPixels => {
    const p = createPixels(22, 14);
    fillEllipse(p, 11, 7, 10, 6, hot ? '#e8c840' : '#b89a30');
    fillEllipse(p, 11, 7, 7, 4, hot ? '#fff080' : '#d8c060');
    fillEllipse(p, 11, 7, 3, 2, '#2a2010');
    if (hot) setPixel(p, 11, 7, '#ff6a2a');
    return p;
};

export const drawPuff = (): TPixels => {
    const p = createPixels(12, 12);
    fillCircle(p, 6, 6, 5, 'rgba(240,240,230,0.75)');
    fillCircle(p, 4, 4, 2, 'rgba(255,255,255,0.9)');
    return p;
};

/** A crack glowing with heat; `w` wide. */
export const drawCrack = (w: number, frame: number): TPixels => {
    const p = createPixels(w, 10);
    let y = 5;
    for (let x = 0; x < w; x++) {
        if (x % 4 === 0) y = Math.max(2, Math.min(7, y + ((x * 7 + 3) % 3) - 1));
        fillRect(p, x, y - 2, 1, 5, '#14080a');
        setPixel(p, x, y, (x + frame) % 6 < 3 ? '#ff5a1a' : '#ffb040');
        if ((x + frame) % 9 === 0) setPixel(p, x, y - 1, '#ff8a2a');
    }
    return p;
};

/** A ramp of loose ash: ride over it to fly. */
export const drawRamp = (): TPixels => {
    const p = createPixels(30, 16);
    fillEllipse(p, 15, 9, 14, 6, '#4a4450');
    fillEllipse(p, 15, 7, 11, 4, '#625a6a');
    drawLine(p, 6, 6, 24, 6, '#7a7284');
    return p;
};

/** Obsidian: black volcanic glass, shiny. */
export const drawObsidian = (frame: number): TPixels => {
    const p = createPixels(12, 12);
    poly(p, [[6, 0], [11, 5], [6, 11], [1, 5]], '#1a1028');
    poly(p, [[6, 1], [9, 5], [6, 9], [3, 5]], '#4a2a6a');
    const s = frame % 4;
    setPixel(p, 4 + (s % 2), 3 + (s > 1 ? 1 : 0), '#e0c8ff');
    setPixel(p, 5, 2, '#b48ead');
    return outlinePixels(p, INK);
};

export const drawFlag = (red: boolean): TPixels => {
    const p = createPixels(10, 18);
    fillRect(p, 1, 0, 1, 18, '#d8dee9');
    poly(p, [[2, 1], [9, 4], [2, 7]], red ? '#bf616a' : '#5e81ac');
    return outlinePixels(p, INK);
};

export const drawHelmet = (): TPixels => {
    const p = createPixels(10, 9);
    fillEllipse(p, 5, 5, 4, 4, '#eceff4');
    fillRect(p, 1, 6, 8, 3, 'rgba(0,0,0,0)');
    fillRect(p, 2, 5, 6, 1, '#88c0d0');
    return outlinePixels(p, INK);
};

/** The volcanic slope: black gravel with grey and rust specks; tiles vertically. */
export const drawSlope = (w: number, h: number, seed: number, tint: [string, string, string]): TPixels => {
    const p = createPixels(w, h, tint[0]);
    let s = seed;
    const rnd = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
    for (let i = 0; i < (w * h) / 14; i++) setPixel(p, Math.floor(rnd() * w), Math.floor(rnd() * h), rnd() < 0.7 ? tint[1] : tint[2]);
    // ripples of ash running down the hill
    for (let i = 0; i < 12; i++) {
        const x = Math.floor(rnd() * w);
        const y = Math.floor(rnd() * h);
        drawLine(p, x, y, x + 6 + Math.floor(rnd() * 10), y + 1, tint[1]);
    }
    return p;
};

// ---------- story ----------

/** León's cathedral: the big white baroque front with its two towers. */
export const drawCathedral = (): TPixels => {
    const p = createPixels(140, 76);
    const white = '#f4f1e8';
    const shade = '#d8d2c2';
    fillRect(p, 20, 30, 100, 46, white);
    fillRect(p, 4, 18, 26, 58, white);
    fillRect(p, 110, 18, 26, 58, white);
    // tower tops: lanterns and domes
    for (const x of [17, 123]) {
        fillRect(p, x - 9, 8, 18, 10, white);
        fillCircle(p, x, 7, 6, white);
        fillRect(p, x - 1, -1, 2, 4, shade);
        fillRect(p, x - 5, 10, 3, 6, '#5a6070');
        fillRect(p, x + 2, 10, 3, 6, '#5a6070');
    }
    // central pediment and dome behind
    fillCircle(p, 70, 22, 14, shade);
    poly(p, [[40, 30], [70, 12], [100, 30]], white);
    fillRect(p, 68, 2, 4, 10, shade);
    // columns and doors
    for (let x = 26; x < 116; x += 12) fillRect(p, x, 34, 2, 40, shade);
    fillRect(p, 62, 50, 16, 26, '#6a4a30');
    poly(p, [[62, 50], [70, 44], [78, 50]], '#6a4a30');
    fillRect(p, 36, 56, 10, 20, '#6a4a30');
    fillRect(p, 94, 56, 10, 20, '#6a4a30');
    for (const x of [12, 124]) fillRect(p, x, 30, 8, 10, '#5a6070');
    return outlinePixels(p, '#8a8478');
};

/** Cerro Negro: a black cone of loose ash, steaming, with the other Maribios volcanoes behind. */
export const drawVolcano = (frame: number): TPixels => {
    const p = createPixels(200, 80);
    poly(p, [[0, 80], [36, 30], [70, 80]], '#4a6a5a');
    poly(p, [[140, 80], [176, 22], [200, 50], [200, 80]], '#4a6a5a');
    poly(p, [[40, 80], [92, 18], [108, 18], [160, 80]], '#1e1e26');
    poly(p, [[92, 18], [108, 18], [124, 40], [100, 32], [80, 38]], '#2e2e3a');
    drawLine(p, 100, 20, 70, 80, '#2a2a34');
    drawLine(p, 104, 20, 130, 80, '#2a2a34');
    for (let i = 0; i < 4; i++) {
        const y = 14 - i * 4 - (frame % 4);
        fillCircle(p, 98 + i * 3 + (frame % 2), y, 3 + i, 'rgba(230,230,220,0.7)');
    }
    return p;
};

/** A quesillo: tortilla, soft cheese, pickled onion and cream, in its little bag. */
export const drawQuesillo = (): TPixels => {
    const p = createPixels(36, 28);
    poly(p, [[4, 6], [32, 6], [28, 27], [8, 27]], 'rgba(230,240,255,0.55)');
    fillEllipse(p, 18, 12, 13, 7, '#e8c890');
    fillEllipse(p, 18, 10, 10, 4, '#fff8e8');
    for (const [x, y] of [[12, 9], [20, 8], [24, 11], [15, 12]]) drawLine(p, x!, y!, x! + 3, y! - 1, '#c878b8');
    fillEllipse(p, 18, 9, 6, 1, '#ffffff');
    return outlinePixels(p, INK);
};

/** Luna, the traveller: goggles up, orange overalls. */
export const drawLuna = (talking: boolean): TPixels => {
    const p = createPixels(40, 48);
    fillRect(p, 6, 34, 28, 14, '#ff8c1a');
    fillRect(p, 12, 34, 3, 14, '#d86a0a');
    fillRect(p, 25, 34, 3, 14, '#d86a0a');
    fillCircle(p, 20, 21, 11, '#d8a070');
    fillEllipse(p, 20, 12, 12, 6, '#2a1a10');
    fillRect(p, 8, 14, 4, 18, '#2a1a10');
    fillRect(p, 28, 14, 4, 18, '#2a1a10');
    fillRect(p, 9, 10, 22, 4, '#88c0d0');
    fillRect(p, 9, 10, 22, 1, '#d8dee9');
    fillRect(p, 15, 19, 3, 3, INK);
    fillRect(p, 23, 19, 3, 3, INK);
    setPixel(p, 16, 19, '#ffffff');
    setPixel(p, 24, 19, '#ffffff');
    if (talking) fillEllipse(p, 20, 27, 3, 2, '#5a1a1a');
    else drawLine(p, 17, 27, 23, 27, '#5a1a1a');
    return outlinePixels(p, INK);
};

/** Don Chepe, the guide from León: straw hat, moustache. */
export const drawChepe = (talking: boolean): TPixels => {
    const p = createPixels(44, 48);
    fillRect(p, 6, 36, 32, 12, '#5e81ac');
    fillRect(p, 20, 36, 4, 12, '#eceff4');
    fillCircle(p, 22, 23, 11, '#a86a42');
    fillEllipse(p, 22, 12, 20, 4, '#e0c070');
    fillEllipse(p, 22, 9, 10, 5, '#e0c070');
    fillRect(p, 12, 11, 20, 2, '#8a5a2a');
    fillRect(p, 16, 20, 3, 2, INK);
    fillRect(p, 25, 20, 3, 2, INK);
    fillEllipse(p, 22, 27, 6, 2, '#3a2a20');
    if (talking) fillEllipse(p, 22, 30, 3, 1, '#5a1a1a');
    return outlinePixels(p, INK);
};
