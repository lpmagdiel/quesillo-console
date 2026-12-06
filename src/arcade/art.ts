// Pixel art for the console's other two games, drawn in code like the viruses.
import { createPixels, drawLine, fillCircle, fillEllipse, fillRect, outlinePixels, setPixel } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';

const INK = '#0b0710';

// ---------- Mitosis ----------

/** The cell types of Mitosis, one per piece: membrane, cytoplasm, light, nucleus. */
export const CELL_COLORS = [
    ['#1f6f8b', '#3fb6d8', '#b6f0ff', '#174a6a'], // I: plasma cell
    ['#a8780a', '#f0c419', '#fff2a0', '#7a5208'], // O: fat cell
    ['#6a2a8a', '#a65ad0', '#e6c2ff', '#3e1858'], // T: neuron
    ['#2a7a2a', '#5ad05a', '#c8ffc0', '#1a4a1a'], // S: plant cell
    ['#8a1f2a', '#e04a50', '#ffb0b0', '#5a1018'], // Z: red cell
    ['#1f3f9a', '#4a7ae0', '#c0d4ff', '#14286a'], // J: stem cell
    ['#a84a0a', '#f08a2a', '#ffd0a0', '#6a2a08'], // L: muscle cell
] as const;

export const drawCellBlock = (i: number): TPixels => {
    const [membrane, body, light, nucleus] = CELL_COLORS[i]!;
    const p = createPixels(10, 10);
    fillRect(p, 1, 0, 8, 10, membrane);
    fillRect(p, 0, 1, 10, 8, membrane);
    fillRect(p, 1, 1, 8, 8, body);
    fillRect(p, 1, 1, 7, 1, light);
    fillRect(p, 1, 1, 1, 6, light);
    fillCircle(p, 5, 5, 2, nucleus);
    setPixel(p, 4, 4, light);
    // little organelles
    setPixel(p, 7, 3, nucleus);
    setPixel(p, 3, 7, nucleus);
    return p;
};

/** Where the piece will land: an empty membrane. */
export const drawGhostBlock = (): TPixels => {
    const p = createPixels(10, 10);
    fillRect(p, 1, 0, 8, 1, '#ffffff');
    fillRect(p, 1, 9, 8, 1, '#ffffff');
    fillRect(p, 0, 1, 1, 8, '#ffffff');
    fillRect(p, 9, 1, 1, 8, '#ffffff');
    return p;
};

/** The petri dish behind the board: tissue with faint cells. */
export const drawDish = (w: number, h: number, seed: number): TPixels => {
    const p = createPixels(w, h, '#120a1c');
    let s = seed;
    const rnd = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
    for (let i = 0; i < (w * h) / 180; i++) {
        const x = Math.floor(rnd() * w);
        const y = Math.floor(rnd() * h);
        const r = 3 + Math.floor(rnd() * 6);
        fillCircle(p, x, y, r, rnd() < 0.5 ? '#1a1028' : '#170d24');
        fillCircle(p, x, y, 1, '#24163a');
    }
    return p;
};

// ---------- Tanquetas ----------

export type TTankLook = { body: string; dark: string; light: string; track: string };

export const TANK_LOOKS = {
    player: { body: '#3aa05a', dark: '#1e5e32', light: '#9af0a8', track: '#2a2a2a' },
    scout: { body: '#c8b8a0', dark: '#7a6a58', light: '#f4ece0', track: '#3a3030' },
    heavy: { body: '#a83a3a', dark: '#5a1a1e', light: '#f09090', track: '#2a1a1a' },
    gunner: { body: '#4a6ad0', dark: '#22347a', light: '#b0c4ff', track: '#1a1a2a' },
} satisfies Record<string, TTankLook>;

/** A tank seen from above, facing up; `frame` moves the tread marks. */
export const drawTank = (look: TTankLook, frame: number, heavy = false): TPixels => {
    const p = createPixels(16, 16);
    // treads
    fillRect(p, 1, 2, 4, 13, look.track);
    fillRect(p, 11, 2, 4, 13, look.track);
    for (let y = 2 + (frame % 2) * 2; y < 15; y += 4) {
        fillRect(p, 1, y, 4, 1, '#5a5a5a');
        fillRect(p, 11, y, 4, 1, '#5a5a5a');
    }
    // hull
    fillRect(p, 4, 4, 8, 10, look.body);
    fillRect(p, 4, 4, 8, 1, look.light);
    fillRect(p, 4, 13, 8, 1, look.dark);
    if (heavy) {
        fillRect(p, 3, 5, 1, 8, look.dark);
        fillRect(p, 12, 5, 1, 8, look.dark);
    }
    // turret and barrel
    fillCircle(p, 8, 9, 3, look.dark);
    fillCircle(p, 8, 9, 2, look.body);
    setPixel(p, 7, 8, look.light);
    fillRect(p, 7, 0, 2, 7, look.dark);
    setPixel(p, 7, 0, look.light);
    return outlinePixels(p, INK);
};

/** Adobe bricks: shells break them a quarter at a time. One 8x8 quarter. */
export const drawAdobe = (): TPixels => {
    const p = createPixels(8, 8, '#b0603a');
    fillRect(p, 0, 3, 8, 1, '#6a3420');
    fillRect(p, 0, 7, 8, 1, '#6a3420');
    fillRect(p, 3, 0, 1, 3, '#6a3420');
    fillRect(p, 7, 4, 1, 3, '#6a3420');
    fillRect(p, 0, 0, 3, 1, '#d88a5a');
    fillRect(p, 4, 4, 3, 1, '#d88a5a');
    return p;
};

/** Volcanic stone: nothing gets through it. */
export const drawStone = (): TPixels => {
    const p = createPixels(8, 8, '#5a5a6a');
    fillRect(p, 0, 0, 8, 1, '#9a9aaa');
    fillRect(p, 0, 0, 1, 8, '#9a9aaa');
    fillRect(p, 7, 0, 1, 8, '#2a2a36');
    fillRect(p, 0, 7, 8, 1, '#2a2a36');
    fillRect(p, 2, 2, 4, 4, '#7a7a8a');
    setPixel(p, 4, 3, '#3a3a48');
    return p;
};

/** River water: shells fly over it, tanks can't cross. */
export const drawWater = (frame: number): TPixels => {
    const p = createPixels(8, 8, '#1e4a9a');
    const o = frame % 2 ? 4 : 0;
    drawLine(p, (0 + o) % 8, 2, (2 + o) % 8, 2, '#5a8ae0');
    drawLine(p, (4 + o) % 8, 5, (6 + o) % 8, 5, '#5a8ae0');
    setPixel(p, (1 + o) % 8, 6, '#2a6ac0');
    return p;
};

/** A corn field: tanks hide under it. */
export const drawCorn = (): TPixels => {
    const p = createPixels(8, 8);
    for (const [x, y] of [[1, 1], [5, 0], [3, 4], [7, 3], [0, 6], [5, 6]]) {
        drawLine(p, x!, y! + 2, x! + 1, y!, '#3a8a2a');
        setPixel(p, x! + 1, y! + 1, '#6ad04a');
        setPixel(p, x!, y! + 1, '#e0c040');
    }
    return p;
};

/** The base everyone fights over: a nacatamal in its banana leaf, steaming. */
export const drawNacatamal = (broken: boolean): TPixels => {
    const p = createPixels(16, 16);
    if (broken) {
        fillEllipse(p, 8, 11, 7, 4, '#2a3a1a');
        fillEllipse(p, 6, 11, 3, 2, '#c89a3a');
        fillEllipse(p, 11, 12, 2, 1, '#a05a2a');
        setPixel(p, 9, 9, '#e0c040');
        return outlinePixels(p, INK);
    }
    // leaf
    fillRect(p, 1, 4, 14, 11, '#2a6a2a');
    fillRect(p, 2, 3, 12, 1, '#2a6a2a');
    drawLine(p, 1, 9, 14, 9, '#4aa03a');
    drawLine(p, 8, 3, 8, 14, '#1a4a1a');
    // the dough peeking out, with its string
    fillRect(p, 4, 5, 8, 7, '#f0c050');
    fillRect(p, 5, 6, 3, 2, '#fff0a0');
    setPixel(p, 9, 8, '#c84a2a');
    setPixel(p, 6, 10, '#c84a2a');
    fillRect(p, 1, 8, 14, 1, '#e8e0c8');
    // steam
    setPixel(p, 6, 0, '#e8e8f0');
    setPixel(p, 7, 1, '#e8e8f0');
    setPixel(p, 10, 0, '#e8e8f0');
    setPixel(p, 9, 1, '#e8e8f0');
    return outlinePixels(p, INK);
};

export const drawShell = (): TPixels => {
    const p = createPixels(4, 4);
    fillRect(p, 1, 0, 2, 4, '#fff0a0');
    fillRect(p, 0, 1, 4, 2, '#fff0a0');
    setPixel(p, 1, 1, '#ffffff');
    return p;
};

/** Where an enemy is about to appear: a twinkle. */
export const drawSpawn = (frame: number): TPixels => {
    const p = createPixels(16, 16);
    const r = [2, 4, 6, 4][frame % 4]!;
    drawLine(p, 8, 8 - r, 8, 8 + r, '#ffffff');
    drawLine(p, 8 - r, 8, 8 + r, 8, '#ffffff');
    drawLine(p, 8 - r / 2, 8 - r / 2, 8 + r / 2, 8 + r / 2, '#a0e0ff');
    drawLine(p, 8 - r / 2, 8 + r / 2, 8 + r / 2, 8 - r / 2, '#a0e0ff');
    return p;
};

/** A ring that flickers around the player just after it appears. */
export const drawShield = (): TPixels => {
    const p = createPixels(18, 18);
    for (let a = 0; a < 24; a++) {
        const t = (a / 24) * Math.PI * 2;
        if (a % 2) setPixel(p, Math.round(9 + Math.cos(t) * 8), Math.round(9 + Math.sin(t) * 8), '#ffffff');
    }
    return p;
};
