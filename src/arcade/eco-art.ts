// Eco's caves and art. The caves are grown from a seed (cellular automata, then only the biggest
// connected hollow is kept), so each one is the same every time; the endless cave uses a new seed
// for each. Everything is painted in code with the helpers from eco-icon.ts.
import { createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { createRng } from '../world/map';
import { ECO, arc, clamp, disc, drawConch, line, oval, outline, put, rect, rgb } from './eco-icon';
import type { TRGB } from './eco-icon';

export { ECO };
export const TILE = 8;
export const T = { floor: 0, wall: 1, water: 2 } as const;

export type TP = { x: number; y: number };
export type TCaveOpts = { shards: number; monsters: number; water: boolean; bats: boolean; drips: boolean };
export type TCave = {
    cols: number;
    rows: number;
    cells: Uint8Array;
    start: TP;
    shards: TP[];
    monsters: TP[];
    piles: TP[];
    bats: TP[];
    drips: TP[];
};

const N4 = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
] as const;
const N8 = [...N4, [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/**
 * Distances from (sx, sy) through the open tiles (floor and water), in tenths of a tile, out to
 * maxD tiles. Steps go 8 ways (a diagonal costs 1.4, and never cuts a rock corner), so the echo
 * spreads round in an open room. The walls that touch the hollow get a distance too, but sound
 * doesn't go through them. -1 where it never gets.
 */
export const flood = (cave: Pick<TCave, 'cols' | 'rows' | 'cells'>, sx: number, sy: number, maxD = 9999, out?: Int16Array) => {
    const { cols, rows, cells } = cave;
    const dist = out ?? new Int16Array(cols * rows);
    dist.fill(-1);
    if (sx < 0 || sy < 0 || sx >= cols || sy >= rows) return dist;
    const limit = Math.min(30000, maxD * 10);
    // a small binary heap of [distance, tile]
    const hd: number[] = [];
    const hi: number[] = [];
    const push = (d: number, i: number) => {
        let k = hd.length;
        hd.push(d);
        hi.push(i);
        while (k > 0) {
            const up = (k - 1) >> 1;
            if (hd[up]! <= d) break;
            hd[k] = hd[up]!;
            hi[k] = hi[up]!;
            k = up;
        }
        hd[k] = d;
        hi[k] = i;
    };
    const pop = () => {
        const d = hd[0]!;
        const i = hi[0]!;
        const ld = hd.pop()!;
        const li = hi.pop()!;
        if (hd.length) {
            let k = 0;
            for (;;) {
                let c = 2 * k + 1;
                if (c >= hd.length) break;
                if (c + 1 < hd.length && hd[c + 1]! < hd[c]!) c++;
                if (hd[c]! >= ld) break;
                hd[k] = hd[c]!;
                hi[k] = hi[c]!;
                k = c;
            }
            hd[k] = ld;
            hi[k] = li;
        }
        return [d, i] as const;
    };
    const s = sy * cols + sx;
    dist[s] = 0;
    if (cells[s] === T.wall) return dist;
    const done = new Uint8Array(cols * rows);
    push(0, s);
    const wall = (x: number, y: number) => x < 0 || y < 0 || x >= cols || y >= rows || cells[y * cols + x] === T.wall;
    while (hd.length) {
        const [d, i] = pop();
        if (done[i]) continue;
        done[i] = 1;
        if (d >= limit) continue;
        const x = i % cols;
        const y = (i - x) / cols;
        for (const [dx, dy] of N8) {
            const nx = x + dx;
            const ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
            const diag = dx !== 0 && dy !== 0;
            const j = ny * cols + nx;
            const isWall = cells[j] === T.wall;
            if (diag && !isWall && (wall(x + dx, y) || wall(x, y + dy))) continue;
            const nd = d + (diag ? 14 : 10);
            if (dist[j] !== -1 && dist[j]! <= nd) continue;
            dist[j] = nd;
            if (!isWall) push(nd, j);
        }
    }
    return dist;
};

/** Grows a cave from a seed. */
export const buildCave = (seed: number, cols: number, rows: number, opts: TCaveOpts): TCave => {
    let last: TCave | null = null;
    for (let attempt = 0; attempt < 40; attempt++) {
        const r = createRng(seed * 31 + attempt * 9973 + 7);
        let cells = new Uint8Array(cols * rows);
        const border = (x: number, y: number) => x === 0 || y === 0 || x === cols - 1 || y === rows - 1;
        for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) cells[y * cols + x] = border(x, y) || r.next() < 0.43 ? T.wall : T.floor;
        for (let it = 0; it < 5; it++) {
            const next = new Uint8Array(cells);
            for (let y = 1; y < rows - 1; y++)
                for (let x = 1; x < cols - 1; x++) {
                    let n = 0;
                    let far = 0;
                    for (let dy = -2; dy <= 2; dy++)
                        for (let dx = -2; dx <= 2; dx++) {
                            const xx = x + dx;
                            const yy = y + dy;
                            const wall = xx < 0 || yy < 0 || xx >= cols || yy >= rows || cells[yy * cols + xx] === T.wall;
                            if (!wall) continue;
                            if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1) n++;
                            far++;
                        }
                    // the second rule plants pillars in the big open rooms on the first passes
                    next[y * cols + x] = n >= 5 || (it < 3 && far <= 2) ? T.wall : T.floor;
                }
            cells = next;
        }
        // keep only the biggest hollow
        const region = new Int32Array(cols * rows).fill(-1);
        let best = -1;
        let bestSize = 0;
        let id = 0;
        for (let i = 0; i < cells.length; i++) {
            if (cells[i] !== T.floor || region[i] !== -1) continue;
            const stack = [i];
            region[i] = id;
            let size = 0;
            while (stack.length) {
                const k = stack.pop()!;
                size++;
                const x = k % cols;
                const y = (k - x) / cols;
                for (const [dx, dy] of N4) {
                    const j = (y + dy) * cols + x + dx;
                    if (cells[j] === T.floor && region[j] === -1) {
                        region[j] = id;
                        stack.push(j);
                    }
                }
            }
            if (size > bestSize) {
                bestSize = size;
                best = id;
            }
            id++;
        }
        for (let i = 0; i < cells.length; i++) if (cells[i] === T.floor && region[i] !== best) cells[i] = T.wall;
        const frac = bestSize / ((cols - 2) * (rows - 2));
        const base = { cols, rows, cells };
        const open = (x: number, y: number) => x > 0 && y > 0 && x < cols - 1 && y < rows - 1 && cells[y * cols + x] !== T.wall;
        // the rope comes down in the left part, somewhere roomy
        let start: TP = { x: 1, y: 1 };
        let roomy = -1;
        for (let y = 2; y < rows - 2; y++)
            for (let x = 2; x < Math.floor(cols * 0.28); x++) {
                if (!open(x, y)) continue;
                let n = 0;
                for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (open(x + dx, y + dy)) n++;
                const score = n + r.next() * 3;
                if (score > roomy) {
                    roomy = score;
                    start = { x, y };
                }
            }
        const dist = flood(base, start.x, start.y);
        const tiles: (TP & { d: number })[] = [];
        let maxD = 0;
        for (let y = 1; y < rows - 1; y++)
            for (let x = 1; x < cols - 1; x++) {
                const d = Math.floor(dist[y * cols + x]! / 10);
                if (open(x, y) && d >= 0) {
                    tiles.push({ x, y, d });
                    maxD = Math.max(maxD, d);
                }
            }
        const eu = (a: TP, b: TP) => Math.hypot(a.x - b.x, a.y - b.y);
        const roomyAt = (p: TP) => {
            let n = 0;
            for (const [dx, dy] of N4) if (open(p.x + dx, p.y + dy)) n++;
            return n;
        };
        /** Picks n tiles from the candidates, each as far as it can be from the ones already taken. */
        const spread = (cands: TP[], n: number, avoid: TP[], minSep: number) => {
            const out: TP[] = [];
            for (let k = 0; k < n; k++) {
                let pick: TP | null = null;
                let pd = -1;
                for (const c of cands) {
                    const near = Math.min(99, ...[...out, ...avoid].map((o) => eu(o, c)));
                    const s = near + r.next() * 2;
                    if (near >= minSep && s > pd) {
                        pd = s;
                        pick = c;
                    }
                }
                if (!pick) return null;
                out.push(pick);
            }
            return out;
        };
        const cave: TCave = { ...base, start, shards: [], monsters: [], piles: [], bats: [], drips: [] };
        last = cave;
        if (frac < 0.36 || frac > 0.7 || maxD < 34) continue;
        const shards = spread(tiles.filter((t) => t.d >= 12 && roomyAt(t) >= 3), opts.shards, [start], 7);
        if (!shards) continue;
        const monsters = spread(tiles.filter((t) => t.d >= 17 && roomyAt(t) >= 3), opts.monsters, [start, ...shards], 5);
        if (!monsters) continue;
        const piles = spread(tiles.filter((t) => t.d >= 6 && t.d <= 26), 2, [start, ...shards, ...monsters], 6);
        if (!piles) continue;
        const nextToWall = (t: TP) => roomyAt(t) < 4;
        const bats = opts.bats ? spread(tiles.filter((t) => t.d >= 9 && nextToWall(t)), 4, [start, ...shards, ...monsters, ...piles], 7) : [];
        if (!bats) continue;
        const drips = opts.drips ? spread(tiles.filter((t) => t.d >= 6), 4, [start, ...piles], 7) : [];
        if (!drips) continue;
        Object.assign(cave, { shards, monsters, piles, bats, drips });
        if (opts.water) {
            const seeds = spread(tiles.filter((t) => t.d >= 6), 7, [start], 5) ?? [];
            for (const s of seeds) {
                const rr = 1 + r.next() * 1.6;
                for (let dy = -3; dy <= 3; dy++)
                    for (let dx = -3; dx <= 3; dx++) {
                        const x = s.x + dx;
                        const y = s.y + dy;
                        if (!open(x, y) || Math.hypot(dx, dy * 1.3) > rr + r.next() * 0.8) continue;
                        if (eu({ x, y }, start) < 4) continue;
                        cells[y * cols + x] = T.water;
                    }
            }
        }
        return cave;
    }
    return last!;
};

// ---------- the caves' looks ----------

export type TLook = { name: string; floor: string; wall: string; rim: string; deep: string; water: string; speck: string };
export const LOOKS: TLook[] = [
    { name: 'Cueva del Faro', floor: '#2a3a58', wall: '#4b6688', rim: '#9fe6f5', deep: '#0d1424', water: '#2c6aa0', speck: '#5a7aa0' },
    { name: 'Grutas de la Marea', floor: '#21424c', wall: '#336a6e', rim: '#9af7de', deep: '#0a181c', water: '#2f86b8', speck: '#4f8c90' },
    { name: 'Galería de los Murciélagos', floor: '#33294a', wall: '#56457a', rim: '#d4b2ff', deep: '#120c1e', water: '#3b5aa8', speck: '#6e5a96' },
    { name: 'Pozo de las Goteras', floor: '#24383c', wall: '#3f5a52', rim: '#b4f5a8', deep: '#0b1612', water: '#2c7a8c', speck: '#5a7a6e' },
    { name: 'Cámara del Lente', floor: '#3a2840', wall: '#644258', rim: '#ffc09a', deep: '#170c14', water: '#38609a', speck: '#8a5a70' },
    { name: 'Cueva sin fin', floor: '#2a2e40', wall: '#4c5068', rim: '#e6ecff', deep: '#0c0e18', water: '#30609a', speck: '#666c8a' },
];

const mix = (a: TRGB, b: TRGB, t: number): TRGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const hash = (x: number, y: number, s: number) => {
    let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/**
 * Paints a cave into p (cols*8 by rows*8), with round rock edges: the walls are a smooth field
 * through the tiles' middles, cut at one half, so corners come out curved.
 */
export const paintCave = (p: TPixels, cave: TCave, look: TLook, seed: number) => {
    const { cols, rows, cells } = cave;
    const C = {
        floor: rgb(look.floor),
        wall: rgb(look.wall),
        rim: rgb(look.rim),
        deep: rgb(look.deep),
        water: rgb(look.water),
        speck: rgb(look.speck),
    };
    const at = (x: number, y: number, kind: number) => {
        x = clamp(x, 0, cols - 1);
        y = clamp(y, 0, rows - 1);
        return cells[y * cols + x] === kind ? 1 : 0;
    };
    // a blurred wall field (one tile around) to find how deep in the rock each pixel is
    const blur = new Float32Array(cols * rows);
    for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
            let s = 0;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += at(x + dx, y + dy, T.wall);
            blur[y * cols + x] = s / 9;
        }
    const field = (arr: (x: number, y: number) => number, u: number, v: number) => {
        const x0 = Math.floor(u);
        const y0 = Math.floor(v);
        const fx = u - x0;
        const fy = v - y0;
        return (arr(x0, y0) * (1 - fx) + arr(x0 + 1, y0) * fx) * (1 - fy) + (arr(x0, y0 + 1) * (1 - fx) + arr(x0 + 1, y0 + 1) * fx) * fy;
    };
    const wallAt = (x: number, y: number) => at(x, y, T.wall);
    const waterAt = (x: number, y: number) => at(x, y, T.water);
    const blurAt = (x: number, y: number) => blur[clamp(y, 0, rows - 1) * cols + clamp(x, 0, cols - 1)]!;
    const d = p.data;
    for (let y = 0; y < p.height; y++)
        for (let x = 0; x < p.width; x++) {
            const u = (x + 0.5) / TILE - 0.5;
            const v = (y + 0.5) / TILE - 0.5;
            const n1 = hash(x, y, seed);
            const n2 = hash(x >> 2, y >> 2, seed + 1);
            const w = field(wallAt, u, v) + (n2 - 0.5) * 0.22 + (n1 - 0.5) * 0.06;
            let c: TRGB;
            if (w > 0.5) {
                const depth = field(blurAt, u, v);
                if (w < 0.6) c = mix(C.rim, C.wall, (w - 0.5) / 0.1);
                else c = mix(C.wall, C.deep, clamp((depth - 0.45) / 0.45 + (w - 0.6) * 0.8));
                // cracks and grain
                if (n1 < 0.06) c = mix(c, C.deep, 0.5);
                else if (n1 > 0.96) c = mix(c, C.rim, 0.25);
            } else {
                const wet = field(waterAt, u, v) + (n2 - 0.5) * 0.15;
                if (wet > 0.5) {
                    c = mix(C.water, rgb('#bfefff'), Math.sin(x * 0.7 + y * 1.9 + n2 * 4) > 0.86 ? 0.45 : 0);
                    if (wet < 0.58) c = mix(c, rgb('#d8f8ff'), 0.5);
                } else {
                    // darker towards the walls, speckled
                    c = mix(C.floor, C.deep, clamp(w * 1.2));
                    if (n1 < 0.07) c = mix(c, C.speck, 0.7);
                    else if (n1 > 0.97) c = mix(c, C.deep, 0.6);
                    if (n2 > 0.86) c = mix(c, C.speck, 0.18);
                }
            }
            const i = (y * p.width + x) * 4;
            d[i] = c[0];
            d[i + 1] = c[1];
            d[i + 2] = c[2];
            d[i + 3] = 255;
        }
    return p;
};

// ---------- sprites ----------

/** Luci in her lighthouse raincoat, the conch in her hand. Faces right. 12 x 16. */
export const drawLuci = (frame: number, blow = false) => {
    const p = createPixels(14, 16);
    const step = frame === 1 ? 1 : frame === 2 ? -1 : 0;
    // legs and boots
    rect(p, 4, 12, 2, 3 + Math.max(0, step), '#2a3a5a');
    rect(p, 8, 12, 2, 3 + Math.max(0, -step), '#2a3a5a');
    rect(p, 3 + (step > 0 ? 1 : 0), 15, 3, 1, '#1a1a24');
    rect(p, 8 - (step < 0 ? 1 : 0), 15, 3, 1, '#1a1a24');
    // the raincoat
    rect(p, 3, 6, 8, 7, ECO.coat);
    rect(p, 3, 11, 8, 1, ECO.coatDark);
    rect(p, 6, 7, 1, 5, ECO.coatDark);
    // the hood and face
    disc(p, 7, 4, 3.6, ECO.coat);
    oval(p, 7.8, 4.4, 2.3, 2.4, ECO.skin);
    rect(p, 5, 1, 4, 2, ECO.hair);
    put(p, 9, 4, ECO.ink);
    put(p, 8.5, 6, ECO.skinDark);
    // the arm and the conch
    if (blow) {
        oval(p, 11, 5, 2.4, 1.6, ECO.shell);
        put(p, 13, 5, ECO.pink);
        put(p, 12, 4, ECO.shellDark);
    } else {
        rect(p, 9, 8, 2, 2, ECO.coat);
        oval(p, 11, 10 + (frame === 1 ? -1 : 0), 2, 1.5, ECO.shell);
        put(p, 12.5, 10, ECO.pink);
    }
    outline(p, ECO.ink);
    return p;
};

/** A cegatón: pale, eyeless, bat ears spread wide, a mouth full of needles. Faces right. 20 x 15. */
export const drawCegaton = (frame: number, alert = false) => {
    const p = createPixels(22, 16);
    const s = frame % 2 ? 1 : 0;
    const skin = '#b9b2bf';
    const dark = '#6a6074';
    // legs, long and bony, with claws
    for (const [x, dx] of [[4, s], [8, -s], [12, s], [15, -s]] as const) {
        line(p, x, 10, x + dx * 2 - 1, 14, dark);
        put(p, x + dx * 2 - 2, 15, '#e8e0f0');
        put(p, x + dx * 2, 15, '#e8e0f0');
    }
    // a hunched body with its spine showing
    oval(p, 9, 9, 7, 3.6, skin);
    oval(p, 9, 7.5, 5, 2.2, skin);
    oval(p, 9, 10.8, 6, 1.6, dark, 0.6);
    for (let k = 0; k < 5; k++) put(p, 5 + k * 2, 5.5 - Math.sin(k * 0.8) * 0.8, dark);
    // the head, low and flat
    oval(p, 16, 9, 3.8, 2.8, skin);
    // ears like a bat's, spread out (wider when it hears something)
    const spread = alert ? 3 : 1.5;
    for (const [bx, tx] of [[14, 12 - spread], [17, 20 + spread]] as const) {
        for (let k = 0; k <= 6; k++) {
            const f = k / 6;
            line(p, bx - 1.5 + f * 0, 8, bx + (tx - bx) * f, 7 - f * 6.5, dark);
            line(p, bx + 1.5, 8, bx + (tx - bx) * f, 7 - f * 6.5, dark);
        }
        line(p, bx, 7, bx + (tx - bx) * 0.8, 2, ECO.pink, 0.8);
    }
    // no eyes; a long mouth of needle teeth
    if (alert) {
        oval(p, 18, 10.5, 2.6, 1.6, '#3a0c18');
        for (const x of [16, 17.5, 19, 20]) put(p, x, 9.6, '#ffffff');
        for (const x of [16.8, 18.4]) put(p, x, 11.6, '#ffffff');
    } else {
        line(p, 15, 10.5, 19.5, 10.5, '#3a0c18');
        for (const x of [16, 18]) put(p, x, 11, '#ffffff');
    }
    // the tail
    line(p, 2, 9, 0, 7 + s, dark);
    outline(p, ECO.ink);
    return p;
};

/** A piece of the lighthouse's lens. 10 x 10, four frames of a glint. */
export const drawShard = (frame: number) => {
    const p = createPixels(11, 11);
    const pts = [
        [5, 0],
        [9, 4],
        [6, 10],
        [1, 6],
    ];
    for (let y = 0; y < 11; y++)
        for (let x = 0; x < 11; x++) {
            // inside the quad?
            let inside = true;
            for (let k = 0; k < 4; k++) {
                const [ax, ay] = pts[k]!;
                const [bx, by] = pts[(k + 1) % 4]!;
                if ((bx! - ax!) * (y + 0.5 - ay!) - (by! - ay!) * (x + 0.5 - ax!) < 0) inside = false;
            }
            if (inside) put(p, x, y, (x + y) % 5 === frame % 5 ? '#ffffff' : x < 5 ? '#9ff6ff' : '#5fd2f0');
        }
    line(p, 5, 1, 4, 8, '#ffffff', 0.7);
    if (frame === 0) {
        put(p, 8, 1, '#ffffff');
        put(p, 9, 0, '#ffffff', 0.6);
    }
    outline(p, '#103040');
    return p;
};

/** A remembered spot on the dark map: a small diamond outline. */
export const drawMark = () => {
    const p = createPixels(9, 9);
    for (let k = 0; k <= 4; k++) {
        put(p, 4 + k, k, '#ffffff');
        put(p, 4 - k, k, '#ffffff');
        put(p, 4 + k, 8 - k, '#ffffff');
        put(p, 4 - k, 8 - k, '#ffffff');
    }
    return p;
};

/** The rope Luci came down by. 10 x 22. */
export const drawRope = () => {
    const p = createPixels(10, 22);
    for (let y = 0; y < 20; y++) {
        const x = 5 + Math.sin(y * 0.5) * 0.6;
        put(p, x, y, '#c8a060');
        put(p, x + 1, y, y % 3 === 0 ? '#8a6a3a' : '#e0c080');
    }
    oval(p, 5.5, 18, 2.6, 2, '#8a6a3a');
    oval(p, 5.5, 17.6, 1.6, 1.2, '#e0c080');
    outline(p, ECO.ink, 0.8);
    return p;
};

/** The light from the hole above once every piece is found. 24 x 64, white for an additive sprite. */
export const drawBeam = () => {
    const p = createPixels(24, 64);
    for (let y = 0; y < 64; y++)
        for (let x = 0; x < 24; x++) {
            const half = 4 + (y / 64) * 8;
            const dx = Math.abs(x + 0.5 - 12);
            if (dx > half) continue;
            put(p, x, y, '#ffffff', (1 - dx / half) * (0.25 + 0.55 * (y / 64)));
        }
    return p;
};

/** A heap of pebbles to throw. 10 x 7. */
export const drawPile = () => {
    const p = createPixels(10, 7);
    for (const [x, y, r] of [[3, 4, 2], [7, 4.5, 1.8], [5, 2.5, 1.7], [2, 5.5, 1.3]] as const) {
        disc(p, x, y, r, '#8a8fa0');
        put(p, x - 0.5, y - 0.8, '#d0d4e0');
    }
    outline(p, ECO.ink);
    return p;
};

export const drawPebble = () => {
    const p = createPixels(4, 4);
    disc(p, 2, 2, 1.5, '#c8ccd8');
    put(p, 1, 1, '#ffffff');
    return p;
};

/** A bat: 0 asleep (hanging, folded), 1 and 2 flapping. 12 x 8. */
export const drawBat = (frame: number) => {
    const p = createPixels(12, 8);
    if (frame === 0) {
        oval(p, 6, 4, 2, 3.2, '#4a3a5a');
        put(p, 6, 0, '#2a2030');
    } else {
        const up = frame === 1;
        oval(p, 6, 4, 1.8, 2, '#4a3a5a');
        for (const sx of [-1, 1]) {
            line(p, 6 + sx * 1.5, 4, 6 + sx * 5.5, up ? 0.5 : 6.5, '#5a4a70');
            line(p, 6 + sx * 1.5, 5, 6 + sx * 4.5, up ? 2 : 6, '#5a4a70');
        }
        put(p, 5, 3, '#ff7070');
        put(p, 7, 3, '#ff7070');
    }
    outline(p, ECO.ink, 0.7);
    return p;
};

export const drawDrop = () => {
    const p = createPixels(3, 5);
    put(p, 1, 0, '#d8f8ff', 0.6);
    put(p, 1, 1, '#d8f8ff', 0.8);
    rect(p, 0, 2, 3, 2, '#9fe0ff');
    put(p, 1, 4, '#9fe0ff');
    put(p, 1, 2, '#ffffff');
    return p;
};

/** A ring, white with soft edges, for additive sprites tinted any colour. */
export const drawRing = (r: number, thick = 1.5) => {
    const s = Math.ceil(r * 2 + 4);
    const p = createPixels(s, s);
    const c = s / 2;
    for (let y = 0; y < s; y++)
        for (let x = 0; x < s; x++) {
            const d = Math.abs(Math.hypot(x + 0.5 - c, y + 0.5 - c) - r);
            if (d < thick) put(p, x, y, '#ffffff', 1 - d / thick);
        }
    return p;
};

export const drawGlow = (r: number) => {
    const s = r * 2;
    const p = createPixels(s, s);
    for (let y = 0; y < s; y++)
        for (let x = 0; x < s; x++) {
            const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r;
            if (d < 1) put(p, x, y, '#ffffff', Math.pow(1 - d, 2));
        }
    return p;
};

export const drawDot = (r = 1) => {
    const p = createPixels(r * 2, r * 2);
    rect(p, 0, 0, r * 2, r * 2, '#ffffff');
    return p;
};

/** Luci's head, for the lives in the HUD. 9 x 9. */
export const drawLifeIcon = () => {
    const p = createPixels(9, 9);
    disc(p, 4.5, 4.5, 4, ECO.coat);
    oval(p, 5, 5, 2.4, 2.6, ECO.skin);
    rect(p, 3, 1, 4, 2, ECO.hair);
    put(p, 6, 5, ECO.ink);
    outline(p, ECO.ink);
    return p;
};

/** A cegatón's alarm over its head when it hears something. */
export const drawAlarm = () => {
    const p = createPixels(5, 9);
    rect(p, 1, 0, 3, 5, ECO.coral);
    rect(p, 1, 7, 3, 2, ECO.coral);
    outline(p, ECO.ink);
    return p;
};

// ---------- faces for the story ----------

export type TMood = 'habla' | 'feliz';

/** Abuelo Tencho, the lighthouse keeper: white moustache, keeper's cap. 32 x 32. */
export const drawTencho = (mood: TMood, blink: boolean) => {
    const p = createPixels(32, 32);
    // shoulders, a navy sweater
    oval(p, 16, 31, 13, 7, '#26365a');
    rect(p, 13, 24, 6, 4, '#c8b89a');
    // face
    oval(p, 16, 16, 9, 10, ECO.skin);
    oval(p, 16, 19, 8, 7, ECO.skinDark, 0.25);
    // ears
    oval(p, 7, 16, 1.6, 2.6, ECO.skinDark);
    oval(p, 25, 16, 1.6, 2.6, ECO.skinDark);
    // the cap
    oval(p, 16, 7, 10, 4, '#1e2a48');
    rect(p, 6, 7, 20, 3, '#1e2a48');
    rect(p, 5, 10, 22, 2, '#11182c');
    disc(p, 16, 7, 1.6, ECO.gold);
    // white hair at the sides, eyebrows
    rect(p, 7, 11, 2, 5, '#e8e8f0');
    rect(p, 23, 11, 2, 5, '#e8e8f0');
    line(p, 10, 13, 14, 13.5, '#f0f0f8');
    line(p, 18, 13.5, 22, 13, '#f0f0f8');
    // eyes
    if (blink) {
        line(p, 11, 16, 13, 16, ECO.ink);
        line(p, 19, 16, 21, 16, ECO.ink);
    } else {
        rect(p, 11, 15, 2, 2, ECO.ink);
        rect(p, 19, 15, 2, 2, ECO.ink);
        put(p, 11, 15, '#ffffff');
        put(p, 19, 15, '#ffffff');
    }
    // nose and the big moustache
    oval(p, 16, 18.5, 1.8, 2.2, ECO.skinDark);
    oval(p, 13, 21.5, 4, 1.8, '#f4f4fa');
    oval(p, 19, 21.5, 4, 1.8, '#f4f4fa');
    if (mood === 'habla') oval(p, 16, 24.2, 2, 1.2, '#4a1a1a');
    else arc(p, 16, 22, 3, 0.5, Math.PI - 0.5, '#4a1a1a');
    outline(p, ECO.ink);
    return p;
};

/** Luci: yellow hood, black hair, big eyes. 32 x 32. */
export const drawLuciFace = (mood: TMood, blink: boolean) => {
    const p = createPixels(32, 32);
    oval(p, 16, 31, 12, 7, ECO.coat);
    // the hood behind
    oval(p, 16, 15, 12, 13, ECO.coat);
    oval(p, 16, 15, 12, 13, ECO.coatDark, 0.15);
    // face
    oval(p, 16, 17, 8, 9, ECO.skin);
    // fringe
    oval(p, 16, 9.5, 8, 3.5, ECO.hair);
    rect(p, 9, 9, 3, 6, ECO.hair);
    rect(p, 20, 9, 3, 6, ECO.hair);
    // eyes
    if (blink) {
        line(p, 11, 17, 14, 17, ECO.ink);
        line(p, 18, 17, 21, 17, ECO.ink);
    } else {
        oval(p, 12.5, 16.5, 1.8, 2.3, ECO.ink);
        oval(p, 19.5, 16.5, 1.8, 2.3, ECO.ink);
        put(p, 12, 15.5, '#ffffff');
        put(p, 19, 15.5, '#ffffff');
    }
    put(p, 10, 20, '#e07a6a', 0.6);
    put(p, 22, 20, '#e07a6a', 0.6);
    if (mood === 'habla') oval(p, 16, 22.5, 1.8, 1.4, '#4a1a1a');
    else arc(p, 16, 20.5, 2.6, 0.5, Math.PI - 0.5, '#4a1a1a');
    // the conch in front
    drawConch(p, 1, 20);
    outline(p, ECO.ink);
    return p;
};
