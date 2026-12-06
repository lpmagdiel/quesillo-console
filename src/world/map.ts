// Procedural tissue: a cave grown by a cellular automaton, smoothed so its walls are round,
// and painted into one big picture.
import { createPixels, fillCircle } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import type { TZone } from '../data';

export const TILE = 8;

/** Small seeded generator, so a level number always grows the same tissue. */
export const createRng = (seed: number) => {
    let a = seed >>> 0;
    const next = () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    return {
        next,
        range: (min: number, max: number) => min + next() * (max - min),
        int: (min: number, max: number) => Math.floor(min + next() * (max - min + 1)),
        pick: <T>(list: readonly T[]) => list[Math.floor(next() * list.length)]!,
    };
};
export type TRng = ReturnType<typeof createRng>;

export type TMap = {
    cols: number;
    rows: number;
    width: number;
    height: number;
    grid: Uint8Array;
    /** 0 (open) to 1 (solid), smooth between cell centres. */
    solidAt: (x: number, y: number) => number;
    isWall: (x: number, y: number) => boolean;
    /** Whether a circle at (x, y) touches a wall. */
    hits: (x: number, y: number, r: number) => boolean;
    open: Array<{ x: number; y: number }>;
};

const grow = (rng: TRng, cols: number, rows: number): Uint8Array => {
    let grid = new Uint8Array(cols * rows);
    const at = (g: Uint8Array, x: number, y: number) => (x < 0 || y < 0 || x >= cols || y >= rows ? 1 : g[y * cols + x]!);
    for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
            const edge = x < 2 || y < 2 || x >= cols - 2 || y >= rows - 2;
            grid[y * cols + x] = edge || rng.next() < 0.46 ? 1 : 0;
        }
    }
    for (let step = 0; step < 6; step++) {
        const next = new Uint8Array(cols * rows);
        for (let y = 0; y < rows; y++) {
            for (let x = 0; x < cols; x++) {
                let n = 0;
                for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) n += at(grid, x + dx, y + dy);
                // the first passes also fill big empty areas, so the cave keeps pillars
                let far = 0;
                if (step < 3) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) far += at(grid, x + dx, y + dy);
                next[y * cols + x] = n >= 5 || (step < 3 && far <= 2) ? 1 : 0;
            }
        }
        grid = next;
    }
    // keep the largest connected space; seal the rest
    const region = new Int32Array(cols * rows).fill(-1);
    let best = -1;
    let bestSize = 0;
    let id = 0;
    for (let i = 0; i < grid.length; i++) {
        if (grid[i] || region[i]! >= 0) continue;
        const stack = [i];
        region[i] = id;
        let size = 0;
        while (stack.length) {
            const j = stack.pop()!;
            size++;
            const x = j % cols;
            const y = (j / cols) | 0;
            for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
                if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
                const k = ny * cols + nx;
                if (!grid[k] && region[k]! < 0) {
                    region[k] = id;
                    stack.push(k);
                }
            }
        }
        if (size > bestSize) {
            bestSize = size;
            best = id;
        }
        id++;
    }
    for (let i = 0; i < grid.length; i++) if (!grid[i] && region[i] !== best) grid[i] = 1;
    return grid;
};

export const generateMap = (rng: TRng, cols: number, rows: number): TMap => {
    let grid = grow(rng, cols, rows);
    for (let tries = 0; tries < 12; tries++) {
        let open = 0;
        for (let i = 0; i < grid.length; i++) open += grid[i] ? 0 : 1;
        if (open / grid.length > 0.42) break;
        grid = grow(rng, cols, rows);
    }
    const cell = (x: number, y: number) => (x < 0 || y < 0 || x >= cols || y >= rows ? 1 : grid[y * cols + x]!);
    const solidAt = (px: number, py: number) => {
        const gx = px / TILE - 0.5;
        const gy = py / TILE - 0.5;
        const ix = Math.floor(gx);
        const iy = Math.floor(gy);
        const fx = gx - ix;
        const fy = gy - iy;
        const a = cell(ix, iy) * (1 - fx) + cell(ix + 1, iy) * fx;
        const b = cell(ix, iy + 1) * (1 - fx) + cell(ix + 1, iy + 1) * fx;
        return a * (1 - fy) + b * fy;
    };
    const isWall = (x: number, y: number) => solidAt(x, y) > 0.5;
    const hits = (x: number, y: number, r: number) => {
        if (isWall(x, y)) return true;
        for (let i = 0; i < 8; i++) {
            const a = (i * Math.PI) / 4;
            if (isWall(x + Math.cos(a) * r, y + Math.sin(a) * r)) return true;
        }
        return false;
    };
    // places roomy enough to put something in
    const open: Array<{ x: number; y: number }> = [];
    for (let y = 2; y < rows - 2; y++) {
        for (let x = 2; x < cols - 2; x++) {
            let clear = true;
            for (let dy = -2; dy <= 2 && clear; dy++) for (let dx = -2; dx <= 2 && clear; dx++) if (cell(x + dx, y + dy)) clear = false;
            if (clear) open.push({ x: x * TILE + TILE / 2, y: y * TILE + TILE / 2 });
        }
    }
    return { cols, rows, width: cols * TILE, height: rows * TILE, grid, solidAt, isWall, hits, open };
};

const hex = (c: string): [number, number, number] => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const hash = (x: number, y: number, s: number) => {
    let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
// 4x4 ordered dither
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** Paints the tissue: the plasma, the membrane at the edge and cells packed inside the walls. */
export const paintMap = (map: TMap, zone: TZone, seed: number): TPixels => {
    const p = createPixels(map.width, map.height);
    const floor = hex(zone.floor);
    const floorLight = hex(zone.floorLight);
    const wall = hex(zone.wall);
    const edge = hex(zone.wallEdge);
    const deep = hex(zone.wallDeep);
    const d = p.data;
    for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
            const wobble = (hash(x >> 2, y >> 2, seed) - 0.5) * 0.08;
            const v = map.solidAt(x + 0.5, y + 0.5) + wobble;
            const bayer = BAYER[(y & 3) * 4 + (x & 3)]! / 16;
            let c: [number, number, number];
            if (v > 0.82) c = deep;
            else if (v > 0.66) c = bayer < (v - 0.66) / 0.16 ? deep : wall;
            else if (v > 0.56) c = wall;
            else if (v > 0.5) c = edge;
            else if (v > 0.4) c = bayer < (v - 0.4) / 0.1 ? floorLight : floor;
            else c = hash(x, y, seed + 7) > 0.985 ? floorLight : floor;
            const i = (y * map.width + x) * 4;
            d[i] = c[0];
            d[i + 1] = c[1];
            d[i + 2] = c[2];
            d[i + 3] = 255;
        }
    }
    // nuclei of the tissue's own cells, deep in the walls
    const rng = createRng(seed ^ 0x5bd1e995);
    const count = Math.floor((map.width * map.height) / 260);
    for (let n = 0; n < count; n++) {
        const x = rng.int(0, map.width - 1);
        const y = rng.int(0, map.height - 1);
        if (map.solidAt(x, y) > 0.9) {
            fillCircle(p, x, y, rng.int(1, 2), zone.nucleus);
        }
    }
    return p;
};
