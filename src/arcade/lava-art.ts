// Laberinto de Lava's art, all painted in code: the boards (baked into one picture each), the lava
// that flows, Obsi the obsidian ball, the crystals, the way out, Doña Tina and the backdrop.
import { createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { clamp, disc, lerp, line, oval, put, rect, rgb, rng } from './fritanga-icon';
import type { TRGB } from './fritanga-icon';
import { LAVA, paintBall } from './lava-icon';
import { COLS, ROWS, TILE } from './lava-levels';
import type { TLavaLevel } from './lava-levels';

export type TZoneLook = {
    floor: string;
    dot: string;
    top: string;
    side: string;
    rim: string;
    sky: [string, string];
    hill: string;
};

/** The colours of each place: dusk pastel on the slopes, cold teal in the tubes, red in the crater. */
export const LOOKS: TZoneLook[] = [
    { floor: '#2a1b48', dot: '#46336f', top: '#4f3d80', side: '#20153a', rim: '#ff7edb', sky: ['#3a1d5c', '#ff8fa3'], hill: '#1a0f2e' },
    { floor: '#0f1f2a', dot: '#1f3a4a', top: '#2b4a58', side: '#0b161e', rim: '#5ff2ff', sky: ['#04121a', '#123a48'], hill: '#061016' },
    { floor: '#2a1212', dot: '#4a2420', top: '#55302a', side: '#1c0b0a', rim: '#ffb347', sky: ['#1c0606', '#a8301a'], hill: '#140404' },
];

const W = COLS * TILE;
const H = ROWS * TILE;

/** Every pixel, a little lighter or darker, so flat colours look like rock. */
const grain = (c: TRGB, r: () => number, k = 8): TRGB => {
    const n = (r() - 0.5) * k;
    return [c[0] + n, c[1] + n, c[2] + n];
};

/**
 * One board, baked: floor, walls with their neon edge and shadows, holes, the dark bed of the
 * lava, cracks, vents, ash and the start. What moves (lava, slopes, crystals, the way out) goes on
 * top as sprites.
 */
export const drawBoard = (lv: TLavaLevel, zone: number, out = createPixels(W, H)) => {
    const look = LOOKS[zone]!;
    const p = out;
    p.data.fill(0);
    const r = rng(zone * 977 + lv.name.length * 31 + 7);
    const at = (x: number, y: number) => lv.rows[y]?.[x] ?? '#';
    const isWall = (x: number, y: number) => at(x, y) === '#';
    const floor = rgb(look.floor);
    const dot = rgb(look.dot);
    const top = rgb(look.top);
    const side = rgb(look.side);
    const rim = rgb(look.rim);
    const black: TRGB = [0, 0, 0];

    // the floor everywhere, with its grid of dots
    for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
            let c = grain(floor, r, 6);
            if (x % TILE === 0 && y % TILE === 0) c = dot;
            else if ((x % TILE === 0 && (y % TILE === 1 || y % TILE === 15)) || (y % TILE === 0 && (x % TILE === 1 || x % TILE === 15))) c = lerp(c, dot, 0.5);
            put(p, x, y, c);
        }

    // the glow of the lava on the floor around it
    const glow = new Float32Array(W * H);
    for (let ty = 0; ty < ROWS; ty++)
        for (let tx = 0; tx < COLS; tx++) {
            if (at(tx, ty) !== '~') continue;
            const x0 = tx * TILE;
            const y0 = ty * TILE;
            for (let y = Math.max(0, y0 - 7); y < Math.min(H, y0 + TILE + 7); y++)
                for (let x = Math.max(0, x0 - 7); x < Math.min(W, x0 + TILE + 7); x++) {
                    const dx = Math.max(x0 - x, 0, x - (x0 + TILE - 1));
                    const dy = Math.max(y0 - y, 0, y - (y0 + TILE - 1));
                    const d = Math.hypot(dx, dy);
                    glow[y * W + x] = Math.max(glow[y * W + x]!, clamp(1 - d / 7));
                }
        }
    for (let i = 0; i < W * H; i++) if (glow[i]! > 0) put(p, i % W, Math.floor(i / W), '#ff5a1f', glow[i]! * glow[i]! * 0.45);

    for (let ty = 0; ty < ROWS; ty++)
        for (let tx = 0; tx < COLS; tx++) {
            const c = at(tx, ty);
            const x0 = tx * TILE;
            const y0 = ty * TILE;
            const cx = x0 + 8;
            const cy = y0 + 8;
            if (c === '#') {
                const front = !isWall(tx, ty + 1);
                const faceH = front ? TILE - 4 : TILE;
                for (let y = 0; y < TILE; y++)
                    for (let x = 0; x < TILE; x++) {
                        let col = y < faceH ? grain(top, r, 10) : lerp(side, black, y === TILE - 1 ? 0.4 : 0);
                        // little cracks and bubbles in the basalt
                        if (y < faceH && r() < 0.04) col = lerp(col, side, 0.6);
                        put(p, x0 + x, y0 + y, col);
                    }
                // the neon edge, where the wall meets the floor
                if (!isWall(tx, ty - 1)) rect(p, x0, y0, TILE, 1, rim, 0.9);
                if (!isWall(tx - 1, ty)) rect(p, x0, y0, 1, faceH, rim, 0.9);
                if (!isWall(tx + 1, ty)) rect(p, x0 + TILE - 1, y0, 1, faceH, rim, 0.9);
                if (front) rect(p, x0, y0 + faceH - 1, TILE, 1, rim, 0.6);
                continue;
            }
            // shadows of the walls, falling down and to the right
            if (isWall(tx - 1, ty)) for (let y = 0; y < TILE; y++) for (let x = 0; x < 3; x++) put(p, x0 + x, y0 + y, black, 0.32 - x * 0.08);
            if (isWall(tx, ty - 1)) for (let y = 0; y < 3; y++) for (let x = 0; x < TILE; x++) put(p, x0 + x, y0 + y, black, 0.28 - y * 0.08);

            if (c === 'O') {
                disc(p, cx, cy, 7.2, lerp(floor, black, 0.5));
                // the far wall of the hole catches the light
                for (let y = -7; y <= 7; y++)
                    for (let x = -7; x <= 7; x++) {
                        const d = Math.hypot(x + 0.5, y + 0.5);
                        if (d > 6.6 || d < 4.6) continue;
                        if (x + y > 1) put(p, cx + x, cy + y, lerp(floor, rim, 0.25), 0.8);
                    }
                disc(p, cx - 0.5, cy - 0.5, 5.2, '#050309');
                disc(p, cx - 1, cy - 1, 3.2, '#000000');
            } else if (c === '~') {
                rect(p, x0, y0, TILE, TILE, '#3a0a04');
            } else if (c === 'X') {
                // a dark crack, glowing a little in the middle
                let x = 0;
                let y = 2 + r() * 12;
                const horizontal = r() < 0.5;
                const pts: [number, number][] = [];
                while (x <= TILE) {
                    pts.push(horizontal ? [x, y] : [y, x]);
                    x += 3 + r() * 3;
                    y = clamp(y + (r() - 0.5) * 8, 3, 13);
                }
                for (let i = 1; i < pts.length; i++) {
                    const [a, b] = pts[i - 1]!;
                    const [c2, d] = pts[i]!;
                    for (const o of [-1, 0, 1]) line(p, x0 + a + (horizontal ? 0 : o), y0 + b + (horizontal ? o : 0), x0 + c2 + (horizontal ? 0 : o), y0 + d + (horizontal ? o : 0), '#120604');
                    line(p, x0 + a, y0 + b, x0 + c2, y0 + d, '#ff4d1a', 0.45);
                }
                for (let k = 0; k < 6; k++) put(p, x0 + r() * 16, y0 + r() * 16, '#120604', 0.7);
            } else if (c === 'F') {
                disc(p, cx, cy, 6.5, '#5a4a40');
                disc(p, cx, cy, 5, '#3a2e28');
                disc(p, cx + 0.5, cy + 0.5, 3.4, '#0c0808');
                for (let k = 0; k < 7; k++) {
                    const a = r() * Math.PI * 2;
                    const d = 6 + r() * 2;
                    put(p, cx + Math.cos(a) * d, cy + Math.sin(a) * d, '#e8d84a', 0.8);
                }
            } else if (c === 'A') {
                for (let y = 0; y < TILE; y++)
                    for (let x = 0; x < TILE; x++) {
                        const n = r();
                        put(p, x0 + x, y0 + y, n < 0.15 ? '#9a94a0' : n > 0.9 ? '#2a2630' : '#6a6470', 0.55);
                    }
            } else if ('<>^v'.includes(c)) {
                rect(p, x0, y0, TILE, TILE, rim, 0.06);
            } else if (c === 'S') {
                for (let k = 0; k < 16; k++) {
                    const a = (k / 16) * Math.PI * 2;
                    if (k % 2) put(p, cx + Math.cos(a) * 6.5, cy + Math.sin(a) * 6.5, rim, 0.7);
                }
            } else if (c === 'E') {
                disc(p, cx, cy, 7, '#03060c');
                disc(p, cx, cy, 4.5, '#000000');
            }
        }
    return p;
};

/**
 * Lava, one of `n` frames that loop, for one of the four tiles of a 2x2 block (`part` 0..3). The
 * pattern repeats every two tiles both ways, so tiles side by side join without a seam and it
 * doesn't look like a checkerboard.
 */
export const drawLava = (frame: number, n = 6, part = 0) => {
    const p = createPixels(TILE, TILE);
    const t = frame / n;
    const ramp: [number, string][] = [
        [0.0, '#4a0e05'],
        [0.28, '#a01c08'],
        [0.45, '#e8380f'],
        [0.62, '#ff7a22'],
        [0.8, '#ffc23a'],
        [0.93, '#fff0a0'],
    ];
    const T = Math.PI * 2;
    const ox = (part % 2) * TILE;
    const oy = Math.floor(part / 2) * TILE;
    for (let y = 0; y < TILE; y++)
        for (let x = 0; x < TILE; x++) {
            const u = (x + ox) / (TILE * 2);
            const v = (y + oy) / (TILE * 2);
            // slow wide currents, with a finer ripple riding on them
            const k = clamp(
                0.5 + 0.24 * Math.sin(T * (u + v + t)) + 0.18 * Math.sin(T * (2 * v - u + 0.3 - t)) + 0.12 * Math.sin(T * (3 * u + 2 * v + 2 * t)) + 0.08 * Math.cos(T * (4 * v - 2 * u - t)),
            );
            let col = ramp[0]![1];
            for (const [s, c] of ramp) if (k >= s) col = c;
            put(p, x, y, col);
        }
    return p;
};

/** Obsi on the board: 12 pixels across. */
export const drawBall = () => {
    const p = createPixels(12, 12);
    paintBall(p, 6, 6, 5.3);
    return p;
};

/**
 * The glints of the glass as Obsi rolls: frame 0..7 slides them across, the sprite turns to where
 * Obsi goes, so it looks like rolling.
 */
export const drawGlint = (frame: number) => {
    const p = createPixels(12, 12);
    for (const k of [0, 0.5]) {
        const o = (((frame / 8 + k) % 1) * 2 - 1) * 5.5;
        for (let y = -5; y <= 5; y++) {
            const x = o + Math.sin(y * 0.5) * 1.2;
            const d = Math.hypot(x, y);
            if (d > 4.4) continue;
            put(p, 6 + x, 6 + y, '#8a7acc', 0.55 * (1 - d / 5));
        }
    }
    return p;
};

/** A soft dark disc under Obsi. */
export const drawShadow = () => {
    const p = createPixels(14, 14);
    for (let y = 0; y < 14; y++)
        for (let x = 0; x < 14; x++) {
            const d = Math.hypot(x + 0.5 - 7, y + 0.5 - 7) / 6.5;
            if (d < 1) put(p, x, y, '#000000', 0.5 * (1 - d * d));
        }
    return p;
};

/** A soft round light for additive glows. */
export const drawGlow = (size: number) => {
    const p = createPixels(size, size);
    const c = size / 2;
    for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
            const d = Math.hypot(x + 0.5 - c, y + 0.5 - c) / c;
            if (d < 1) put(p, x, y, '#ffffff', Math.pow(1 - d, 2));
        }
    return p;
};

/** An olivine crystal: green glass, a facet catching the light. Frame 1 adds a sparkle. */
export const drawGem = (frame = 0) => {
    const p = createPixels(12, 12);
    const cx = 6;
    const cy = 6;
    for (let y = 0; y < 12; y++)
        for (let x = 0; x < 12; x++) {
            const dx = x + 0.5 - cx;
            const dy = y + 0.5 - cy;
            const d = Math.abs(dx) / 4 + Math.abs(dy) / 5.5;
            if (d > 1) continue;
            const edge = d > 0.8;
            let c = dx < 0 ? (dy < 0 ? '#d6ffb0' : '#8cff6a') : dy < 0 ? '#5fd35a' : '#2e8a3a';
            if (edge) c = '#1e5a2a';
            put(p, x, y, c);
        }
    put(p, 4, 4, '#ffffff');
    if (frame) {
        put(p, 8, 2, '#ffffff');
        put(p, 7, 2, '#ffffff', 0.6);
        put(p, 9, 2, '#ffffff', 0.6);
        put(p, 8, 1, '#ffffff', 0.6);
        put(p, 8, 3, '#ffffff', 0.6);
    }
    return p;
};

/** The way out: a ring of cool light (drawn additive and turned). */
export const drawExitRing = () => {
    const p = createPixels(24, 24);
    for (let y = 0; y < 24; y++)
        for (let x = 0; x < 24; x++) {
            const dx = x + 0.5 - 12;
            const dy = y + 0.5 - 12;
            const d = Math.hypot(dx, dy);
            const a = Math.atan2(dy, dx);
            if (d > 7.5 && d < 10.5) {
                const dash = Math.sin(a * 6) > -0.2 ? 1 : 0.25;
                put(p, x, y, LAVA.neon, dash * (1 - Math.abs(d - 9) / 1.6));
            }
        }
    return p;
};

/** A chevron pointing right, sliding with `frame` (0..3), for the slopes. */
export const drawChevron = (frame: number) => {
    const p = createPixels(TILE, TILE);
    for (const base of [0, 8]) {
        const o = (base + frame * 2) % 16;
        for (let k = -4; k <= 4; k++) {
            const x = o - Math.abs(k) * 0.9;
            for (const dx of [0, 1]) {
                const xx = Math.round(x + dx);
                if (xx >= 0 && xx < TILE) put(p, xx, 8 + k, '#ffffff', 0.5 - Math.abs(k) * 0.04);
            }
        }
    }
    return p;
};

/** A puff of steam or ash (soft and grey). */
export const drawPuff = (size: number) => {
    const p = createPixels(size, size);
    const c = size / 2;
    const r = rng(size * 13);
    for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
            const d = Math.hypot(x + 0.5 - c, y + 0.5 - c) / c;
            if (d < 1) put(p, x, y, '#ffffff', (1 - d) * (0.6 + r() * 0.4));
        }
    return p;
};

export const drawBit = (w: number, h: number) => {
    const p = createPixels(w, h);
    rect(p, 0, 0, w, h, '#ffffff');
    return p;
};

/** A five-point star, filled or empty. */
export const drawStar = (size: number, filled: boolean) => {
    const p = createPixels(size, size);
    const c = size / 2;
    const pts: [number, number][] = [];
    for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 ? c * 0.45 : c * 0.98;
        pts.push([c + Math.cos(a) * rr, c + Math.sin(a) * rr]);
    }
    const inside = (x: number, y: number) => {
        let ok = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
            const [xi, yi] = pts[i]!;
            const [xj, yj] = pts[j]!;
            if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) ok = !ok;
        }
        return ok;
    };
    for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
            if (!inside(x + 0.5, y + 0.5)) continue;
            const edge = !inside(x - 0.5, y + 0.5) || !inside(x + 1.5, y + 0.5) || !inside(x + 0.5, y - 0.5) || !inside(x + 0.5, y + 1.5);
            if (filled) put(p, x, y, edge ? '#c07a10' : y < c ? '#fff1a0' : LAVA.gold);
            else put(p, x, y, edge ? '#8a80a8' : '#2a2440', edge ? 1 : 0.8);
        }
    return p;
};

/** A small padlock for boards not open yet. */
export const drawLock = () => {
    const p = createPixels(9, 11);
    for (let y = 0; y < 5; y++)
        for (let x = 0; x < 9; x++) {
            const d = Math.hypot(x + 0.5 - 4.5, y + 0.5 - 4.5);
            if (d > 2.4 && d < 3.9 && y < 5) put(p, x, y, '#a8a0c8');
        }
    rect(p, 0, 4, 9, 7, '#a8a0c8');
    rect(p, 1, 5, 7, 5, '#6a6088');
    rect(p, 4, 6, 1, 2, '#1a1428');
    return p;
};

/** Doña Tina, the park's volcanologist: hard hat, goggles, orange vest. `talk` opens her mouth. */
export const drawTina = (talk: boolean) => {
    const p = createPixels(30, 30);
    const skin = '#b97a4e';
    // braid and hair
    oval(p, 15, 15, 9, 9, '#2a1810');
    rect(p, 22, 16, 3, 10, '#2a1810');
    disc(p, 23.5, 26, 2, '#2a1810');
    // face
    oval(p, 15, 16, 7, 7.5, skin);
    rect(p, 12, 22, 6, 3, skin);
    // vest and shirt
    oval(p, 15, 30, 12, 6, '#ff7a1a');
    rect(p, 5, 27, 20, 1, '#e8f0ff');
    rect(p, 13, 24, 4, 4, '#3a6ea5');
    // hard hat
    oval(p, 15, 9, 9.5, 6, '#ffd43b');
    rect(p, 4, 10, 22, 2, '#e0b020');
    rect(p, 14, 3, 2, 7, '#ffe680');
    // goggles up on the hat
    oval(p, 11.5, 8, 2.6, 2, '#7df9ff');
    oval(p, 18.5, 8, 2.6, 2, '#7df9ff');
    rect(p, 13, 8, 3, 1, '#3a3050');
    // eyes, cheeks, mouth
    rect(p, 11, 15, 2, 2, '#1a0f0a');
    rect(p, 17, 15, 2, 2, '#1a0f0a');
    put(p, 11, 15, '#ffffff');
    put(p, 17, 15, '#ffffff');
    put(p, 10, 18, '#e07a6a', 0.7);
    put(p, 20, 18, '#e07a6a', 0.7);
    if (talk) {
        oval(p, 15, 20.5, 2, 1.4, '#5a1a1a');
        rect(p, 14, 20, 2, 1, '#ffffff');
    } else rect(p, 13, 20, 4, 1, '#5a2a1a');
    return p;
};

/** Obsi, close up for the story: a glossy black ball with big eyes. */
export const drawObsiBig = (blink: boolean) => {
    const p = createPixels(30, 30);
    paintBall(p, 15, 16, 12);
    if (blink) {
        rect(p, 9, 16, 4, 1, '#ffffff');
        rect(p, 17, 16, 4, 1, '#ffffff');
    } else {
        oval(p, 11, 15, 2.4, 3, '#ffffff');
        oval(p, 19, 15, 2.4, 3, '#ffffff');
        rect(p, 11, 15, 2, 2, '#120e1c');
        rect(p, 19, 15, 2, 2, '#120e1c');
    }
    line(p, 13, 21, 17, 21, '#ffffff', 0.8);
    put(p, 12, 20, '#ffffff', 0.6);
    put(p, 18, 20, '#ffffff', 0.6);
    return p;
};

/**
 * The backdrop: the sky of the place, the Masaya with its plume of gas, and a neon grid going
 * away at the bottom.
 */
export const drawBackdrop = (w: number, h: number, zone: number) => {
    const look = LOOKS[zone]!;
    const p = createPixels(w, h);
    const a = rgb(look.sky[0]);
    const b = rgb(look.sky[1]);
    const r = rng(zone * 31 + 5);
    const horizon = Math.round(h * 0.68);
    for (let y = 0; y < h; y++) {
        const k = clamp(y / horizon);
        // banded, like an old screen's gradient
        const band = Math.floor(k * 10) / 10;
        rect(p, 0, y, w, 1, lerp(a, b, band * band));
    }
    for (let i = 0; i < 60; i++) put(p, r() * w, r() * horizon * 0.7, '#ffffff', 0.3 + r() * 0.6);
    // the sun or the glow behind the volcano
    disc(p, w * 0.5, horizon - 18, 26, lerp(b, rgb('#fff0c0'), 0.5), 0.5);
    for (let y = horizon - 44; y < horizon; y += 4) rect(p, 0, y, w, 1, a, 0.25);
    // far hills and the volcano
    for (let x = 0; x < w; x++) {
        const hill = horizon - 10 - Math.sin(x * 0.03) * 5 - Math.sin(x * 0.011 + 2) * 7;
        for (let y = Math.floor(hill); y < horizon; y++) put(p, x, y, lerp(rgb(look.hill), a, 0.4));
        const dx = Math.abs(x - w * 0.5);
        const cone = horizon - Math.max(0, 62 - Math.max(0, dx - 14) * 0.75);
        for (let y = Math.floor(cone); y < horizon; y++) put(p, x, y, look.hill);
    }
    // the plume of gas from the crater
    for (let i = 0; i < 40; i++) {
        const t = i / 40;
        oval(p, w * 0.5 + Math.sin(t * 5) * 8 + t * 40, horizon - 64 - t * 50, 6 + t * 16, 4 + t * 8, '#c8c0d0', 0.06);
    }
    // a red glow at the crater's lip
    oval(p, w * 0.5, horizon - 62, 12, 3, '#ff6a2a', 0.6);
    // the ground: a neon grid going into the distance
    rect(p, 0, horizon, w, h - horizon, look.hill);
    const rim = rgb(look.rim);
    for (let i = 1; i < 12; i++) {
        const y = horizon + Math.pow(i / 11, 2) * (h - horizon);
        rect(p, 0, Math.round(y), w, 1, rim, 0.15 + (i / 11) * 0.3);
    }
    for (let i = -12; i <= 12; i++) line(p, w / 2 + i * 6, horizon, w / 2 + i * 60, h, rim, 0.25);
    return p;
};
