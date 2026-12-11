// Art for NOCHE DE CADEJOS: every picture is painted here in code, pixel by pixel, at the
// console's grain: the roads of each place, the walls, the leaves, the night sky all round, and
// the atlases Lupe and the cadejos are cut from.
import { createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';

type RGB = [number, number, number];

export const hex = (h: string): RGB => {
    const n = parseInt(h.replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const hash = (x: number, y: number, s = 0) => {
    let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967295;
};
/** Smooth value noise that tiles every `period` pixels. */
const vnoise = (x: number, y: number, scale: number, period: number, s = 0) => {
    const px = Math.max(1, Math.round(period / scale));
    const fx = x / scale;
    const fy = y / scale;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = fx - x0;
    const ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const w = (a: number) => ((a % px) + px) % px;
    const a = hash(w(x0), w(y0), s);
    const b = hash(w(x0 + 1), w(y0), s);
    const c = hash(w(x0), w(y0 + 1), s);
    const d = hash(w(x0 + 1), w(y0 + 1), s);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
};
const fbm = (x: number, y: number, scale: number, period: number, s: number) => vnoise(x, y, scale, period, s) * 0.55 + vnoise(x, y, scale / 2, period, s + 1) * 0.3 + vnoise(x, y, scale / 4, period, s + 2) * 0.15;

const put = (p: TPixels, x: number, y: number, c: RGB, a = 255) => {
    if (x < 0 || y < 0 || x >= p.width || y >= p.height) return;
    const i = (y * p.width + x) * 4;
    p.data[i] = c[0];
    p.data[i + 1] = c[1];
    p.data[i + 2] = c[2];
    p.data[i + 3] = a;
};
const putW = (p: TPixels, x: number, y: number, c: RGB, a = 255) => put(p, ((x % p.width) + p.width) % p.width, ((y % p.height) + p.height) % p.height, c, a);
const get = (p: TPixels, x: number, y: number): RGB => {
    const i = (y * p.width + x) * 4;
    return [p.data[i]!, p.data[i + 1]!, p.data[i + 2]!];
};
const rect = (p: TPixels, x: number, y: number, w: number, h: number, c: RGB, a = 255) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) put(p, i, j, c, a);
};
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const ramp = (r: RGB[], t: number): RGB => r[Math.max(0, Math.min(r.length - 1, Math.floor(t * r.length)))]!;
const shade = (c: RGB, k: number): RGB => [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];
const grey = (v: number): RGB => [v, v, v];
const pal = (...h: string[]) => h.map(hex);

/** A height map's grey at a point (0 to 255), written alongside a picture for its normal map. */
const H = (h: TPixels, x: number, y: number, v: number) => put(h, x, y, grey(Math.max(0, Math.min(255, Math.round(v)))));

// ---------------------------------------------------------------- roads and ground

const DIRT = pal('#2b2016', '#3a2c1f', '#4a3928', '#5b4732', '#6e573d', '#83694a');
const GRASS = pal('#13210f', '#1a2c14', '#223a19', '#2c4a1f', '#385a26', '#476b2e');

/** The coffee farms' road: beaten red earth with two ruts from the carts, stones and leaves. */
export const paintDirt = () => {
    const S = 64;
    const p = createPixels(S, S);
    const h = createPixels(S, S);
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const n = fbm(x, y, 16, S, 3) * 0.65 + hash(x, y, 4) * 0.3;
            // the ruts run along the road (v): two darker grooves
            const rut = Math.min(Math.abs(x - 18), Math.abs(x - 46));
            const r = rut < 4 ? (4 - rut) / 4 : 0;
            const edge = Math.min(x, S - 1 - x);
            const g = edge < 6 ? (6 - edge) / 6 : 0;
            const c = mix(ramp(DIRT, n * 0.9 + 0.1 - r * 0.35), ramp(GRASS, n), g * g * 0.8 * vnoise(x, y, 6, S, 9));
            put(p, x, y, c);
            H(h, x, y, 120 + n * 60 - r * 50);
        }
    // pebbles with a lit top and a shadow under
    for (let k = 0; k < 34; k++) {
        const x = Math.floor(hash(k, 1, 5) * S);
        const y = Math.floor(hash(k, 2, 5) * S);
        const big = hash(k, 3, 5) > 0.7;
        const c = hex(hash(k, 4, 5) > 0.5 ? '#8a8072' : '#6d665c');
        putW(p, x, y, shade(c, 1.2));
        putW(p, x + 1, y, c);
        if (big) {
            putW(p, x, y + 1, c);
            putW(p, x + 1, y + 1, shade(c, 0.8));
        }
        putW(p, x, y + (big ? 2 : 1), hex('#1d150e'));
        H(h, ((x % S) + S) % S, y % S, 230);
    }
    // fallen coffee leaves and a few red cherries
    for (let k = 0; k < 14; k++) {
        const x = Math.floor(hash(k, 6, 5) * S);
        const y = Math.floor(hash(k, 7, 5) * S);
        if (k % 4 === 0) putW(p, x, y, hex('#a3201c'));
        else {
            putW(p, x, y, hex('#3f5a24'));
            putW(p, x + 1, y + 1, hex('#2c4219'));
        }
    }
    return { p, h };
};

/** Grass on the verge: tufts, clover, a flower here and there. */
export const paintGrass = (cool = false) => {
    const S = 64;
    const p = createPixels(S, S);
    const G = cool ? pal('#0f1e14', '#15291a', '#1c3621', '#244328', '#2e5232', '#3c633b') : GRASS;
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const n = fbm(x, y, 12, S, 11) * 0.6 + hash(x, y, 12) * 0.4;
            // blades: short vertical streaks lighter on top
            const streak = hash(x, y >> 2, 13) > 0.75 ? 0.15 : 0;
            put(p, x, y, ramp(G, n * 0.95 + streak));
        }
    for (let k = 0; k < 18; k++) {
        const x = Math.floor(hash(k, 1, 14) * S);
        const y = Math.floor(hash(k, 2, 14) * S);
        const c = [hex('#e8e0b0'), hex('#d86a9a'), hex('#f0c040'), hex('#b0c8f0')][k % 4]!;
        putW(p, x, y, c);
        if (k % 3 === 0) putW(p, x + 1, y, shade(c, 0.8));
    }
    return p;
};

/** The terraces' soil: dark earth under the coffee, covered in dry leaves. */
export const paintSoil = () => {
    const S = 64;
    const p = createPixels(S, S);
    const SOIL = pal('#1a120c', '#241a11', '#2f2216', '#3b2b1b');
    const LEAF = pal('#4a3a1a', '#5e4a20', '#6f5a2a', '#3a4a1c');
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const n = fbm(x, y, 8, S, 21) * 0.6 + hash(x, y, 22) * 0.4;
            put(p, x, y, ramp(SOIL, n));
        }
    for (let k = 0; k < 90; k++) {
        const x = Math.floor(hash(k, 1, 23) * S);
        const y = Math.floor(hash(k, 2, 23) * S);
        const c = LEAF[k % LEAF.length]!;
        putW(p, x, y, c);
        putW(p, x + 1, y, shade(c, 0.85));
        if (k % 2) putW(p, x, y + 1, shade(c, 0.7));
    }
    return p;
};

const STONE = pal('#2c2b2a', '#3a3936', '#4a4843', '#5c5952', '#6f6b62', '#858074');
const MOSS = pal('#1c2c14', '#253a1a', '#2f4a20', '#3c5c28');

/** Dry-stone walls holding up the terraces: rounded stones with mortar and moss. */
export const paintRiser = () => {
    const W = 64;
    const S = 32;
    const p = createPixels(W, S);
    const h = createPixels(W, S);
    for (let y = 0; y < S; y++)
        for (let x = 0; x < W; x++) {
            // rows of stones offset like brickwork, each a rounded blob
            const row = Math.floor(y / 8);
            const off = row % 2 ? 6 : 0;
            const cx = Math.floor((x + off) / 12);
            const lx = ((x + off) % 12) - 6 + (hash(cx, row, 31) - 0.5) * 2;
            const ly = (y % 8) - 4;
            const d = Math.hypot(lx / 6, ly / 4);
            const n = fbm(x, y, 6, W, 32);
            if (d < 0.95) {
                const t = (1 - d) * 0.6 + n * 0.4 + (hash(cx, row, 33) - 0.5) * 0.3 - ly * 0.04;
                const mossy = vnoise(x, y, 10, W, 34) + (1 - y / S) * 0.25 > 0.85;
                put(p, x, y, mossy ? ramp(MOSS, t) : ramp(STONE, t));
                H(h, x, y, 140 + (1 - d) * 110);
            } else {
                put(p, x, y, hex('#17130f'));
                H(h, x, y, 40);
            }
        }
    return { p, h };
};

/** The cloud forest's old road: big flagstones, worn, with moss in the joints. */
export const paintFlagstones = () => {
    const S = 64;
    const p = createPixels(S, S);
    const h = createPixels(S, S);
    const FL = pal('#2a2d2c', '#363a38', '#444945', '#525752', '#606660', '#71776f');
    // a few stones of different sizes by a jittered grid (Voronoi)
    const pts: [number, number][] = [];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) pts.push([i * 16 + 3 + hash(i, j, 41) * 10, j * 16 + 3 + hash(i, j, 42) * 10]);
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            let d1 = 1e9;
            let d2 = 1e9;
            let id = 0;
            pts.forEach(([px, py], k) => {
                for (const ox of [-S, 0, S])
                    for (const oy of [-S, 0, S]) {
                        const d = Math.hypot(x - px - ox, y - py - oy);
                        if (d < d1) {
                            d2 = d1;
                            d1 = d;
                            id = k;
                        } else if (d < d2) d2 = d;
                    }
            });
            const edge = d2 - d1;
            const n = fbm(x, y, 8, S, 43);
            if (edge < 1.6) {
                put(p, x, y, ramp(MOSS, n + hash(x, y, 44) * 0.3));
                H(h, x, y, 50);
            } else {
                const t = n * 0.55 + hash(id, 0, 45) * 0.35 + Math.min(1, edge / 8) * 0.15;
                const mossy = vnoise(x, y, 7, S, 46) > 0.78;
                put(p, x, y, mossy ? ramp(MOSS, t + 0.3) : ramp(FL, t));
                H(h, x, y, 150 + Math.min(1, edge / 5) * 70 + n * 30);
            }
        }
    return { p, h };
};

/** The forest floor: moss, rotting leaves, twigs. */
export const paintForestFloor = () => {
    const S = 64;
    const p = createPixels(S, S);
    const F = pal('#0d160d', '#132013', '#1a2a17', '#22361c', '#2b4322');
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const n = fbm(x, y, 10, S, 51) * 0.6 + hash(x, y, 52) * 0.4;
            put(p, x, y, ramp(F, n));
        }
    for (let k = 0; k < 40; k++) {
        const x = Math.floor(hash(k, 1, 53) * S);
        const y = Math.floor(hash(k, 2, 53) * S);
        const len = 2 + Math.floor(hash(k, 3, 53) * 4);
        const c = k % 3 ? hex('#3a2c1c') : hex('#4a5a2a');
        for (let t = 0; t < len; t++) putW(p, x + t, y + (k % 2 ? t : 0), c);
    }
    return p;
};

/** The hanging bridges' planks: grey weathered boards, nails, rope lashings at the ends. */
export const paintPlanks = () => {
    const S = 64;
    const p = createPixels(S, S);
    const h = createPixels(S, S);
    const WD = pal('#2a2018', '#3a2c20', '#4a3a2a', '#5c4a36', '#6e5a44', '#806c54');
    for (let y = 0; y < S; y++) {
        const board = Math.floor(y / 8);
        const ly = y % 8;
        for (let x = 0; x < S; x++) {
            const grain = vnoise(x * 0.25, y * 3, 2, S, 61 + board) * 0.5 + hash(x >> 2, y, 62) * 0.15;
            const t = 0.25 + grain * 0.6 + (hash(board, 0, 63) - 0.5) * 0.3 - (ly === 0 || ly === 7 ? 0.25 : 0);
            put(p, x, y, ly === 7 ? hex('#120d09') : ramp(WD, t));
            H(h, x, y, ly === 7 ? 20 : ly === 0 ? 120 : 180 + grain * 40);
        }
        // nails over the stringers
        for (const nx of [10, 53]) {
            put(p, nx, board * 8 + 3, hex('#8c8a86'));
            put(p, nx, board * 8 + 4, hex('#3a3836'));
        }
    }
    return { p, h };
};

/** The mine's floor: gravel, with sleepers and two rails for the ore carts. */
export const paintRails = () => {
    const S = 64;
    const p = createPixels(S, S);
    const h = createPixels(S, S);
    const GR = pal('#1c1814', '#26211b', '#322b23', '#3e362c', '#4c4236');
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const n = hash(x, y, 71) * 0.6 + fbm(x, y, 6, S, 72) * 0.4;
            put(p, x, y, ramp(GR, n));
            H(h, x, y, 90 + n * 70);
        }
    // sleepers across
    for (let k = 0; k < 4; k++) {
        const y0 = k * 16 + 4;
        for (let y = y0; y < y0 + 6; y++)
            for (let x = 8; x < 56; x++) {
                const g = vnoise(x, y * 3, 3, S, 73 + k);
                put(p, x, y, y === y0 + 5 ? hex('#140f0b') : mix(hex('#3a2a1c'), hex('#5a4430'), g));
                H(h, x, y, 170);
            }
    }
    // rails along
    for (const rx of [20, 43]) {
        for (let y = 0; y < S; y++) {
            put(p, rx, y, hex('#3a3634'));
            put(p, rx + 1, y, hex('#9a948c'));
            put(p, rx + 2, y, hex('#5c5650'));
            H(h, rx, y, 220);
            H(h, rx + 1, y, 255);
            H(h, rx + 2, y, 220);
        }
    }
    return { p, h };
};

/** The mine's rock: dark stone, seams of quartz, glints of gold (a glow picture too). */
export const paintRock = () => {
    const S = 64;
    const p = createPixels(S, S);
    const h = createPixels(S, S);
    const g = createPixels(S, S);
    const RK = pal('#15120f', '#1f1a15', '#2a231c', '#362d24', '#43382c', '#52453a');
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const n = fbm(x, y, 16, S, 81);
            const cr = Math.abs(vnoise(x, y, 12, S, 82) - 0.5);
            const t = n * 0.75 + hash(x, y, 83) * 0.25 - (cr < 0.03 ? 0.4 : 0);
            put(p, x, y, ramp(RK, t));
            put(g, x, y, [0, 0, 0]);
            H(h, x, y, n * 220 - (cr < 0.03 ? 80 : 0));
            // a quartz seam
            const seam = Math.abs(y - 40 - Math.sin(x * 0.2) * 6 - vnoise(x, 0, 8, S, 84) * 6);
            if (seam < 1.2) put(p, x, y, mix(hex('#8a8478'), hex('#c8c0a8'), hash(x, y, 85)));
        }
    for (let k = 0; k < 16; k++) {
        const x = Math.floor(hash(k, 1, 86) * S);
        const y = 34 + Math.floor(hash(k, 2, 86) * 14);
        put(p, x, y, hex('#ffd860'));
        put(g, x, y, hex('#b08a20'));
    }
    return { p, h, g };
};

/** San Ramón's street: round river cobbles, a gutter down the middle. */
export const paintCobbles = () => {
    const S = 64;
    const p = createPixels(S, S);
    const h = createPixels(S, S);
    const CB = pal('#25221f', '#33302b', '#423e37', '#524d44', '#635d52', '#766f62');
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const row = Math.floor(y / 6);
            const off = row % 2 ? 3 : 0;
            const ci = Math.floor((x + off) / 6);
            const lx = ((x + off) % 6) - 2.5;
            const ly = (y % 6) - 2.5;
            const d = Math.hypot(lx, ly) / 3;
            const n = hash(ci, row, 91);
            if (d < 0.9) {
                const t = 0.25 + n * 0.45 + (1 - d) * 0.25 - ly * 0.04;
                put(p, x, y, ramp(CB, t));
                H(h, x, y, 130 + (1 - d) * 120);
            } else {
                put(p, x, y, hex('#141210'));
                H(h, x, y, 50);
            }
        }
    for (let y = 0; y < S; y++) for (const x of [31, 32]) put(p, x, y, hex('#1a1714'));
    return { p, h };
};

/** Plain paving for the town's narrow pavements. */
export const paintPaving = () => {
    const S = 32;
    const p = createPixels(S, S);
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const joint = x % 16 === 0 || y % 16 === 0;
            put(p, x, y, joint ? hex('#2a241e') : mix(hex('#6a5a48'), hex('#80705a'), hash(x, y, 95) * 0.6 + fbm(x, y, 8, S, 96) * 0.4));
        }
    return p;
};

// ---------------------------------------------------------------- walls and houses

/** Adobe plaster, painted white so a tint gives each house its colour; bare patches show adobe. */
export const paintAdobe = () => {
    const S = 64;
    const p = createPixels(S, S);
    const h = createPixels(S, S);
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const n = fbm(x, y, 12, S, 101);
            const bare = vnoise(x, y, 14, S, 102);
            const base = y > 54 ? hex('#7a6a5c') : grey(205 + n * 40);
            if (bare > 0.78 && y < 54) {
                // adobe bricks showing through
                const brick = (y % 6 === 0 || (x + (Math.floor(y / 6) % 2) * 5) % 10 === 0) ? hex('#4a3020') : mix(hex('#8a5a3a'), hex('#a06a44'), hash(x, y, 103));
                put(p, x, y, brick);
                H(h, x, y, 80);
            } else {
                put(p, x, y, shade(base, 0.92 + hash(x, y, 104) * 0.1));
                H(h, x, y, 150 + n * 50);
            }
        }
    return { p, h };
};

/** Clay roof tiles in rows (barrel tiles), with lichen. */
export const paintRoof = () => {
    const S = 32;
    const p = createPixels(S, S);
    const h = createPixels(S, S);
    const RF = pal('#3a1a10', '#5a2a18', '#7a3a22', '#94482a', '#aa5a36');
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const lx = x % 8;
            const curve = Math.sin((lx / 8) * Math.PI);
            const ly = y % 8;
            const t = curve * 0.7 + hash(Math.floor(x / 8), Math.floor(y / 8), 111) * 0.3 - (ly > 6 ? 0.4 : 0);
            const lichen = vnoise(x, y, 6, S, 112) > 0.8;
            put(p, x, y, lichen ? hex('#6a7a4a') : ramp(RF, t));
            H(h, x, y, curve * 200 + 30 - (ly > 6 ? 60 : 0));
        }
    return { p, h };
};

/**
 * The front of a house of San Ramón (a picture 64 x 64 for a 4 m front): a door of planks, a
 * window with bars and a lit pane. Also its glow (the lit window), for the night.
 */
export const paintFacade = (variant: number) => {
    const S = 64;
    const p = createPixels(S, S);
    const g = createPixels(S, S);
    const ad = paintAdobe().p;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(p, x, y, get(ad, x, y));
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(g, x, y, [0, 0, 0]);
    const wood = variant % 2 ? pal('#2a3a5a', '#3a4c70', '#4a5e86') : pal('#3a2414', '#54341c', '#6a4426');
    // the door: two leaves of planks, a frame, a step
    const dx = variant % 3 === 0 ? 8 : 38;
    for (let y = 22; y < 56; y++)
        for (let x = dx; x < dx + 18; x++) {
            const edge = x === dx || x === dx + 17 || y === 22;
            put(p, x, y, edge ? hex('#1a120c') : ramp(wood, vnoise(x * 0.3, y, 3, S, 121) * 0.8 + (x === dx + 9 ? -0.4 : 0.1)));
        }
    put(p, dx + 7, 40, hex('#d8b860'));
    put(p, dx + 11, 40, hex('#d8b860'));
    // the window, lit from inside, with iron bars
    const wx = dx === 8 ? 36 : 8;
    const lit = variant % 4 !== 3;
    for (let y = 18; y < 42; y++)
        for (let x = wx; x < wx + 20; x++) {
            const frame = x === wx || x === wx + 19 || y === 18 || y === 41;
            const bar = (x - wx) % 5 === 2;
            if (frame) put(p, x, y, hex('#1a120c'));
            else if (bar) {
                put(p, x, y, hex('#141414'));
                put(g, x, y, [0, 0, 0]);
            } else {
                const warm = lit ? mix(hex('#ffcf7a'), hex('#ff9a3a'), (y - 18) / 24 + hash(x, y, 122) * 0.15) : hex('#141820');
                put(p, x, y, warm);
                if (lit) put(g, x, y, shade(warm, 0.85));
            }
        }
    // the sill and a flower pot
    rect(p, wx - 1, 42, 22, 2, hex('#c8bca8'));
    rect(p, wx + 2, 39, 4, 3, hex('#8a3a1a'));
    put(p, wx + 3, 38, hex('#d8304a'));
    put(p, wx + 4, 37, hex('#3a8a2a'));
    return { p, g };
};

/** Bark: deep vertical cracks; the ceiba's is paler. */
export const paintBark = (pale = false) => {
    const W = 32;
    const S = 64;
    const p = createPixels(W, S);
    const B = pale ? pal('#2a2620', '#3c362e', '#4e473c', '#62594c', '#766c5c') : pal('#1a120c', '#261a12', '#33241a', '#422f22', '#523c2c');
    for (let y = 0; y < S; y++)
        for (let x = 0; x < W; x++) {
            const crack = Math.abs(Math.sin((x + vnoise(x, y, 8, S, 131) * 6) * 0.8));
            const t = crack * 0.6 + hash(x, y, 132) * 0.25 + vnoise(x, y, 4, S, 133) * 0.2;
            const moss = vnoise(x, y, 9, S, 134) + (y / S) * 0.3 > 0.95;
            put(p, x, y, moss ? ramp(MOSS, t) : ramp(B, t));
        }
    return p;
};

/** Squared timber for the mine's props and the bridges' posts. */
export const paintTimber = () => {
    const W = 16;
    const S = 64;
    const p = createPixels(W, S);
    const T = pal('#22170e', '#2e2014', '#3c2a1a', '#4c3622', '#5c432c');
    for (let y = 0; y < S; y++)
        for (let x = 0; x < W; x++) {
            const g = vnoise(x * 4, y * 0.3, 3, S, 141) * 0.7 + hash(x, y, 142) * 0.3;
            put(p, x, y, ramp(T, g * 0.9 + (x === 0 || x === W - 1 ? -0.3 : 0.1)));
        }
    return p;
};

/** Burlap of the coffee sacks, with a stencil. */
export const paintBurlap = () => {
    const S = 32;
    const p = createPixels(S, S);
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const weave = (x + y) % 2 ? 0.92 : 1.05;
            put(p, x, y, shade(mix(hex('#8a7450'), hex('#a08a60'), hash(x, y, 151)), weave));
        }
    // "CAFÉ" in a stamp-ish band
    for (let x = 6; x < 26; x++) for (const y of [12, 18]) put(p, x, y, hex('#6a2a1a'));
    for (let x = 9; x < 23; x += 3) for (let y = 14; y < 17; y++) put(p, x, y, hex('#6a2a1a'));
    return p;
};

/** Rope, twisted. */
export const paintRope = () => {
    const S = 8;
    const p = createPixels(S, 32);
    for (let y = 0; y < 32; y++) for (let x = 0; x < S; x++) put(p, x, y, (x + y) % 4 < 2 ? hex('#9a8460') : hex('#6a5638'));
    return p;
};

// ---------------------------------------------------------------- leaves (cut out)

/** A cluster of coffee leaves: glossy dark ovals, with red and green cherries along the twigs. */
export const paintCoffee = () => {
    const S = 32;
    const p = createPixels(S, S);
    for (let k = 0; k < 26; k++) {
        const cx = 3 + hash(k, 1, 161) * 26;
        const cy = 3 + hash(k, 2, 161) * 26;
        const a = hash(k, 3, 161) * Math.PI;
        const L = 3.5 + hash(k, 4, 161) * 2.5;
        for (let y = -7; y <= 7; y++)
            for (let x = -7; x <= 7; x++) {
                const u = x * Math.cos(a) + y * Math.sin(a);
                const v = -x * Math.sin(a) + y * Math.cos(a);
                const d = (u / L) ** 2 + (v / (L * 0.45)) ** 2;
                if (d < 1) {
                    const vein = Math.abs(v) < 0.5;
                    const lit = 0.5 - v * 0.08 + (1 - d) * 0.3 + hash(k, 5, 161) * 0.2;
                    put(p, Math.round(cx + x), Math.round(cy + y), vein ? hex('#1a3010') : ramp(pal('#10200c', '#183014', '#22421a', '#2e5622', '#3e6c2c'), lit));
                }
            }
    }
    // cherries in little bunches
    for (let k = 0; k < 9; k++) {
        const x = Math.floor(4 + hash(k, 6, 161) * 24);
        const y = Math.floor(4 + hash(k, 7, 161) * 24);
        const ripe = k % 3 !== 0;
        const c = ripe ? hex('#b01c1a') : hex('#7aa02a');
        put(p, x, y, shade(c, 1.25));
        put(p, x + 1, y, c);
        put(p, x, y + 1, c);
        put(p, x + 1, y + 1, shade(c, 0.7));
    }
    return p;
};

/** A banana leaf, long and torn, the midrib down the middle (cut out). */
export const paintBananaLeaf = () => {
    const W = 32;
    const S = 64;
    const p = createPixels(W, S);
    for (let y = 0; y < S; y++) {
        const t = y / S;
        const half = Math.sin(t * Math.PI) * 15 * (0.6 + t * 0.4);
        for (let x = 0; x < W; x++) {
            const d = Math.abs(x - 16);
            if (d > half) continue;
            // tears run out from the rib
            if (d > 2 && hash(y >> 1, x > 16 ? 1 : 0, 171) > 0.84 && (y % 4) < 1) continue;
            const c = d < 1 ? hex('#a8b860') : mix(hex('#1e4a14'), hex('#4a8a2c'), (1 - d / 16) * 0.7 + hash(x, y, 172) * 0.2);
            put(p, x, y, c);
        }
    }
    return p;
};

/** A fern frond (cut out): leaflets in pairs along a curved stalk. */
export const paintFern = () => {
    const W = 32;
    const S = 64;
    const p = createPixels(W, S);
    for (let y = 2; y < S; y++) {
        const t = y / S;
        const sx = 16 + Math.sin(t * 2) * 2;
        put(p, Math.round(sx), y, hex('#2a4a1a'));
        if (y % 3 === 0) {
            const L = Math.sin(t * Math.PI) * 13 + 2;
            for (let k = 1; k < L; k++) {
                const c = mix(hex('#1c3a14'), hex('#3c7a2a'), k / L + hash(y, k, 181) * 0.2);
                put(p, Math.round(sx + k), y + Math.floor(k / 4), c);
                put(p, Math.round(sx - k), y + Math.floor(k / 4), c);
                if (k < L - 2) {
                    put(p, Math.round(sx + k), y + Math.floor(k / 4) + 1, shade(c, 0.8));
                    put(p, Math.round(sx - k), y + Math.floor(k / 4) + 1, shade(c, 0.8));
                }
            }
        }
    }
    return p;
};

/** A hanging liana with moss and small leaves (cut out). */
export const paintVine = () => {
    const W = 16;
    const S = 64;
    const p = createPixels(W, S);
    for (let y = 0; y < S; y++) {
        const x0 = 8 + Math.sin(y * 0.15) * 2;
        for (let x = 0; x < W; x++) {
            const d = Math.abs(x - x0);
            if (d < 1.2) put(p, x, y, mix(hex('#2a3a1a'), hex('#4a5a2a'), hash(x, y, 191)));
            else if (d < 5 && hash(x, y >> 1, 192) > 0.72) put(p, x, y, mix(hex('#1c3a14'), hex('#3a6a24'), hash(x, y, 193)));
            else if (d < 3 && hash(x, y, 194) > 0.6) put(p, x, y, hex('#5a7a3a'));
        }
    }
    return p;
};

/** Spanish moss / old man's beard, pale strands hanging from the branches (cut out). */
export const paintBeard = () => {
    const W = 32;
    const S = 32;
    const p = createPixels(W, S);
    for (let x = 0; x < W; x++) {
        const len = 8 + hash(x, 0, 201) * 22;
        for (let y = 0; y < len; y++) if (hash(x, y, 202) > 0.25) put(p, x + (y % 5 === 0 ? 1 : 0), y, mix(hex('#7a8a6a'), hex('#a8b49a'), hash(x, y, 203)));
    }
    return p;
};

/** A string of paper pennants (cut out): white so each string gets its colours by tint. */
export const paintPennant = () => {
    const W = 16;
    const S = 16;
    const p = createPixels(W, S);
    for (let y = 0; y < S; y++)
        for (let x = 0; x < W; x++) {
            const half = (1 - y / S) * 7;
            if (Math.abs(x - 7.5) < half) put(p, x, y, grey(220 + hash(x, y, 211) * 35));
        }
    return p;
};

// ---------------------------------------------------------------- the sky

export const SKY_W = 1152;
export const SKY_H = 420;
export const SKY_HORIZON = 262;
/** Where the moon is, as a fraction of the way round (0 north, clockwise) and how high. */
export const MOON_AT = 0.9;
export const MOON_ROW = 96;
export const SUN_AT = 0.25;

/**
 * The night all round, or the dawn: stars and the milky way, the moon, clouds, and the mountains
 * of Matagalpa one behind another, with the lights of farms and of San Ramón down in the valleys.
 */
export const paintSky = (dawn: boolean) => {
    const p = createPixels(SKY_W, SKY_H);
    const top = hex(dawn ? '#24305a' : '#03050c');
    const mid = hex(dawn ? '#7a5a8a' : '#0a1324');
    const hor = hex(dawn ? '#ffb070' : '#1a2a40');
    for (let y = 0; y < SKY_H; y++) {
        const t = y / SKY_HORIZON;
        const base = t < 0.62 ? mix(top, mid, t / 0.62) : mix(mid, hor, Math.min(1, (t - 0.62) / 0.38));
        for (let x = 0; x < SKY_W; x++) {
            let c = shade(base, 1 + (hash(x, y, 221) * 0.05 - 0.025));
            if (dawn) {
                const dx = Math.min(Math.abs(x / SKY_W - SUN_AT), 1 - Math.abs(x / SKY_W - SUN_AT)) * SKY_W;
                const near = Math.max(0, 1 - Math.hypot(dx, (y - SKY_HORIZON) * 1.8) / 380);
                c = mix(c, hex('#fff0c0'), near * near * 0.85);
            } else {
                // a faint glow over the valley where the moon is
                const dx = Math.min(Math.abs(x / SKY_W - MOON_AT), 1 - Math.abs(x / SKY_W - MOON_AT)) * SKY_W;
                const near = Math.max(0, 1 - Math.hypot(dx, (y - MOON_ROW) * 1.2) / 260);
                c = mix(c, hex('#2a3c5c'), near * near * 0.6);
            }
            put(p, x, y, c);
        }
    }
    if (!dawn) {
        // the milky way: a band of fine dust across the sky
        for (let y = 0; y < SKY_HORIZON - 20; y++)
            for (let x = 0; x < SKY_W; x++) {
                const band = Math.sin((x / SKY_W) * Math.PI * 2 + 0.6) * 70 + 120;
                const d = Math.abs(y - band) / 46;
                if (d > 1) continue;
                const n = fbm(x, y, 22, SKY_W, 222);
                const k = (1 - d) * Math.max(0, n - 0.35) * 1.2;
                if (k > 0) put(p, x, y, mix(get(p, x, y), hex('#5a6a90'), Math.min(0.5, k)));
                // the dark lanes of dust
                if (vnoise(x, y, 10, SKY_W, 223) > 0.72 && d < 0.4) put(p, x, y, shade(get(p, x, y), 0.7));
            }
        for (let k = 0; k < 1300; k++) {
            const x = Math.floor(hash(k, 1, 224) * SKY_W);
            const y = Math.floor(hash(k, 2, 224) ** 1.4 * (SKY_HORIZON - 30));
            const b = hash(k, 4, 224);
            const c = b > 0.96 ? hex('#ffffff') : b > 0.8 ? hex('#c0cce8') : b > 0.5 ? hex('#7a88aa') : hex('#3e4a66');
            put(p, x, y, c);
            if (b > 0.988) {
                for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(p, x + ox!, y + oy!, hex('#7080a8'));
            }
        }
        // the moon, nearly full, with a wide halo
        const mx = Math.floor(MOON_AT * SKY_W);
        const my = MOON_ROW;
        for (let y = my - 70; y < my + 70; y++)
            for (let x = mx - 70; x < mx + 70; x++) {
                const d = Math.hypot(x - mx, y - my);
                const xx = ((x % SKY_W) + SKY_W) % SKY_W;
                if (y < 0) continue;
                if (d < 15) {
                    const lit = Math.hypot(x - mx + 3, y - my + 1) < 15;
                    const crater = vnoise(x, y, 4, 64, 225) > 0.6;
                    put(p, xx, y, lit ? (crater ? hex('#c4cad0') : hex('#f2f4f0')) : hex('#2a3448'));
                } else if (d < 68) {
                    const k = Math.pow(1 - d / 68, 2.2) * 0.45;
                    put(p, xx, y, mix(get(p, xx, y), hex('#7a90b8'), k));
                }
            }
    }
    // thin clouds, lit from below at dawn, silver near the moon at night
    for (let y = 40; y < SKY_HORIZON - 30; y++)
        for (let x = 0; x < SKY_W; x++) {
            const n = fbm(x * 0.35, y * 1.6, 30, SKY_W * 0.35, 226);
            const k = Math.max(0, n - 0.6) * 2.6 * Math.sin(((y - 40) / (SKY_HORIZON - 70)) * Math.PI);
            if (k <= 0) continue;
            const c = dawn ? mix(hex('#c07080'), hex('#ffd0a0'), y / SKY_HORIZON) : hex('#2c3a52');
            put(p, x, y, mix(get(p, x, y), c, Math.min(0.75, k)));
        }
    // the mountains: four ridges, the far ones paler (air between)
    const ridges = [
        { base: SKY_HORIZON - 70, amp: 34, f: 5, s: 231, far: hex(dawn ? '#8a6a8a' : '#18243a'), near: hex(dawn ? '#6a4a6a' : '#121c2e') },
        { base: SKY_HORIZON - 42, amp: 26, f: 9, s: 232, far: hex(dawn ? '#5a3a5a' : '#0f1828'), near: hex(dawn ? '#4a2e4a' : '#0b1220') },
        { base: SKY_HORIZON - 18, amp: 18, f: 15, s: 233, far: hex(dawn ? '#3a2438' : '#080e18'), near: hex(dawn ? '#2e1c2c' : '#060a12') },
        { base: SKY_HORIZON + 6, amp: 10, f: 26, s: 234, far: hex(dawn ? '#24141e' : '#04070c'), near: hex(dawn ? '#1c1018' : '#030508') },
    ];
    ridges.forEach((r, ri) => {
        for (let x = 0; x < SKY_W; x++) {
            const u = x / SKY_W;
            const top = r.base - (vnoise(x, 0, SKY_W / r.f, SKY_W, r.s) * 0.75 + vnoise(x, 0, SKY_W / r.f / 4, SKY_W, r.s + 1) * 0.25) * r.amp * 2;
            for (let y = Math.max(0, Math.floor(top)); y < SKY_H; y++) {
                const depth = Math.min(1, (y - top) / 50);
                let c = mix(r.far, r.near, depth);
                // the moon's light on the ridges' tops
                if (!dawn && y - top < 2) c = mix(c, hex('#3a4a6a'), 0.5);
                if (dawn && y - top < 2) c = mix(c, hex('#ffb07a'), 0.35 * (1 - ri / 4));
                put(p, x, y, c);
            }
            // the lights of farms on the near slopes, and San Ramón in the valley to the north
            if (!dawn && ri >= 2) {
                const town = Math.min(Math.abs(u - 0.02), 1 - Math.abs(u - 0.02)) < 0.05;
                if (hash(x, ri, 235) > (town ? 0.6 : 0.985)) {
                    const y = Math.floor(top + 4 + hash(x, ri + 5, 235) * (town ? 10 : 20));
                    put(p, x, y, hash(x, 9, 235) > 0.4 ? hex('#ffcf73') : hex('#ff9c3a'));
                }
            }
        }
    });
    // the valley mist, a pale band at the foot of the ridges
    for (let y = SKY_HORIZON - 30; y < SKY_HORIZON + 30; y++)
        for (let x = 0; x < SKY_W; x++) {
            const n = fbm(x * 0.5, y * 2, 24, SKY_W * 0.5, 236);
            const k = Math.max(0, n - 0.45) * (1 - Math.abs(y - SKY_HORIZON) / 30) * 0.9;
            if (k > 0) put(p, x, y, mix(get(p, x, y), hex(dawn ? '#d0a0a0' : '#2a3a50'), Math.min(0.6, k)));
        }
    return p;
};

// ---------------------------------------------------------------- Lupe and the cadejos

export const LUPE_ATLAS = 64;
export type TUv = readonly [number, number, number, number];
export const LUPE_UV = {
    face: [0, 0, 16, 16] as TUv,
    hairBack: [16, 0, 32, 16] as TUv,
    hairTop: [32, 0, 40, 8] as TUv,
    skin: [40, 0, 48, 8] as TUv,
    ribbon: [48, 0, 56, 8] as TUv,
    dark: [56, 0, 64, 8] as TUv,
    blouseFront: [0, 16, 16, 32] as TUv,
    blouseBack: [16, 16, 32, 32] as TUv,
    sleeve: [32, 16, 40, 32] as TUv,
    leg: [40, 16, 48, 32] as TUv,
    sandal: [48, 16, 56, 24] as TUv,
    skirtFront: [0, 32, 16, 48] as TUv,
    skirtBack: [16, 32, 32, 48] as TUv,
    braid: [32, 32, 40, 48] as TUv,
    lantern: [40, 32, 48, 48] as TUv,
};

/** Lupe's atlas: a girl of the mountains with braids and a red ribbon, an embroidered blouse and a folk skirt. */
export const paintLupe = () => {
    const S = LUPE_ATLAS;
    const p = createPixels(S, S);
    const SKIN = pal('#6a3e26', '#8a5434', '#a86a44', '#c08456');
    const HAIR = pal('#0c0806', '#1a110c', '#2a1c14', '#3a2a1e');
    const fill = (r: TUv, f: (x: number, y: number) => RGB) => {
        for (let y = r[1]; y < r[3]; y++) for (let x = r[0]; x < r[2]; x++) put(p, x, y, f(x - r[0], y - r[1]));
    };
    const U = LUPE_UV;
    fill(U.skin, (x, y) => ramp(SKIN, 0.55 + hash(x, y, 241) * 0.2));
    fill(U.leg, (x, y) => ramp(SKIN, 0.45 + hash(x, y, 242) * 0.2 + (x > 2 && x < 6 ? 0.15 : 0)));
    fill(U.hairBack, (x, y) => ramp(HAIR, 0.3 + hash(x, y, 243) * 0.3 + (x === 7 || x === 8 ? -0.3 : 0) + ((x + y) % 3 === 0 ? 0.25 : 0)));
    fill(U.hairTop, (x, y) => ramp(HAIR, 0.35 + hash(x, y, 244) * 0.35));
    fill(U.ribbon, (x, y) => (y % 3 === 0 ? hex('#ff5a4a') : hex('#c81e2c')));
    fill(U.dark, () => hex('#140e0a'));
    // the face: the loft maps the top of the picture to the top of the head
    fill(U.face, (x, y) => {
        if (y < 5) return y < 3 || x < 2 || x > 13 || (y === 4 && (x < 4 || x > 11)) ? ramp(HAIR, 0.3 + hash(x, y, 245) * 0.3) : ramp(SKIN, 0.7);
        if (x < 1 || x > 14) return ramp(HAIR, 0.3);
        return ramp(SKIN, 0.62 + hash(x, y, 246) * 0.12 - (y > 13 ? 0.15 : 0));
    });
    const fx = U.face[0];
    const fy = U.face[1];
    // brows, eyes with a catchlight, cheeks, mouth
    for (const ex of [4, 10]) {
        put(p, fx + ex, fy + 6, hex('#2a1810'));
        put(p, fx + ex + 1, fy + 6, hex('#2a1810'));
        put(p, fx + ex, fy + 8, hex('#120a06'));
        put(p, fx + ex + 1, fy + 8, hex('#120a06'));
        put(p, fx + ex, fy + 7, hex('#f4ece0'));
        put(p, fx + ex + 1, fy + 7, hex('#3a2416'));
        put(p, fx + ex + (ex < 8 ? -1 : 2), fy + 10, hex('#c86a5a'));
    }
    put(p, fx + 7, fy + 10, ramp(SKIN, 0.4));
    put(p, fx + 7, fy + 12, hex('#7a2a24'));
    put(p, fx + 8, fy + 12, hex('#7a2a24'));
    // the blouse: white cotton, embroidered flowers round the neck and down the front
    const EMB = pal('#e8384a', '#f0a020', '#3aa0d8', '#46b04a', '#c84ab0');
    fill(U.blouseFront, (x, y) => {
        const base = mix(hex('#d8d4ca'), hex('#f2efe6'), hash(x, y, 247) * 0.5 + 0.3);
        if (y < 4 && x > 3 && x < 12) return y < 2 && x > 5 && x < 10 ? ramp(SKIN, 0.6) : EMB[(x + y) % 5]!;
        if (y > 5 && y < 9 && (x === 3 || x === 12)) return EMB[(y + 2) % 5]!;
        if (y > 12) return y % 2 ? hex('#b8b0a2') : base;
        return base;
    });
    fill(U.blouseBack, (x, y) => (y > 12 ? (y % 2 ? hex('#b8b0a2') : hex('#e2ded4')) : mix(hex('#cfcbc0'), hex('#ebe7dc'), hash(x, y, 248) * 0.6)));
    fill(U.sleeve, (x, y) => (y < 10 ? mix(hex('#d8d4ca'), hex('#f4f0e6'), hash(x, y, 249)) : y < 11 ? EMB[x % 5]! : ramp(SKIN, 0.55)));
    fill(U.sandal, (x, y) => (y < 3 ? ramp(SKIN, 0.5) : y < 6 ? hex('#5a3620') : hex('#2a1a10')));
    // the skirt: deep indigo with ribbons of colour near the hem (folk dance skirt)
    const skirt = (x: number, y: number): RGB => {
        const band = y === 9 || y === 12 ? EMB[(x >> 2) % 5]! : y === 14 ? hex('#f0d060') : null;
        if (band) return band;
        const fold = Math.sin(x * 1.4) * 0.15;
        return mix(hex('#1a2a6a'), hex('#3a4ab0'), 0.4 + fold + hash(x, y, 250) * 0.15);
    };
    fill(U.skirtFront, skirt);
    fill(U.skirtBack, skirt);
    fill(U.braid, (x, y) => ramp(HAIR, ((y + (x > 3 ? 2 : 0)) % 4) / 4 * 0.5 + 0.2));
    fill(U.lantern, (x, y) => (y < 3 || y > 12 ? hex('#3a3632') : x === 0 || x === 7 ? hex('#5a544c') : mix(hex('#ffd890'), hex('#ffb040'), y / 16)));
    return p;
};

/** The cadejos' fur: shaggy grey (tinted black or white), coarse, with a sheen. */
export const paintFur = () => {
    const S = 32;
    const p = createPixels(S, S);
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const strand = vnoise(x * 2, y * 0.5, 3, S, 261);
            put(p, x, y, grey(70 + strand * 110 + hash(x, y, 262) * 40));
        }
    // hooves and claws (the bottom rows): dark horn
    for (let y = 28; y < 32; y++) for (let x = 0; x < S; x++) put(p, x, y, grey(26 + hash(x, y, 263) * 20));
    return p;
};

// ---------------------------------------------------------------- the HUD

/** A firefly for the HUD: a green-gold spark. */
export const paintFireflyIcon = () => {
    const p = createPixels(9, 9);
    for (let y = 0; y < 9; y++)
        for (let x = 0; x < 9; x++) {
            const d = Math.hypot(x - 4, y - 4);
            if (d < 1.5) put(p, x, y, hex('#fffbd0'));
            else if (d < 3) put(p, x, y, hex('#d8ff5a'), 200);
            else if (d < 4.5) put(p, x, y, hex('#7ab82a'), 90);
        }
    return p;
};

/** A soft round spot (for glows and halos). */
export const paintSpot = (size: number, power = 2) => {
    const p = createPixels(size, size);
    for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
            const d = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
            put(p, x, y, [255, 255, 255], Math.round(Math.pow(Math.max(0, 1 - d), power) * 255));
        }
    return p;
};

/** The edge of the screen going dark (and red, by tint) as the cadejo closes in. */
export const paintVignette = (w: number, h: number) => {
    const p = createPixels(w, h);
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const dx = Math.abs(x + 0.5 - w / 2) / (w / 2);
            const dy = Math.abs(y + 0.5 - h / 2) / (h / 2);
            const d = Math.max(0, Math.hypot(dx * 0.85, dy) - 0.5) / 0.7;
            const a = Math.min(1, d) * (0.85 + hash(x >> 1, y >> 1, 271) * 0.15);
            put(p, x, y, [255, 255, 255], Math.round(a * 235));
        }
    return p;
};

/** Two pawprints of hooves for the menu and HUD: the cadejo's mark. */
export const paintHeart = () => {
    const rows = ['.RR.RR.', 'RRRRRRR', 'RRRRRRR', '.RRRRR.', '..RRR..', '...R...'];
    const p = createPixels(7, rows.length);
    rows.forEach((r, y) => [...r].forEach((ch, x) => ch === 'R' && put(p, x, y, y < 2 && x % 3 === 1 ? hex('#ff8a8a') : hex('#e02a3a'))));
    return p;
};
