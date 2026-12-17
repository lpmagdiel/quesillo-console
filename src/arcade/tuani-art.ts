// Art for COPA TUANI: every picture painted here in code, pixel by pixel: the roads, kerbs,
// sand, grass and walls of the four tracks, the skies all round each one, the turbo arrows, the
// starting banner, the powers' icons, the drivers' faces for the choosing screen and each
// track's little map.
import { createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import type { TTrack } from './tuani-tracks';

type RGB = [number, number, number];

const hex = (h: string): RGB => {
    const n = parseInt(h.replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const hash = (x: number, y: number, s = 0) => {
    let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967295;
};
/** Smooth value noise that tiles every `period` pixels across (and down, with `periodY`). */
const vnoise = (x: number, y: number, scale: number, period: number, s = 0, periodY = period) => {
    const px = Math.max(1, Math.round(period / scale));
    const py = Math.max(1, Math.round(periodY / scale));
    const fx = x / scale;
    const fy = y / scale;
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const tx = fx - x0;
    const ty = fy - y0;
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const wx = (a: number) => ((a % px) + px) % px;
    const wy = (a: number) => ((a % py) + py) % py;
    const a = hash(wx(x0), wy(y0), s);
    const b = hash(wx(x0 + 1), wy(y0), s);
    const c = hash(wx(x0), wy(y0 + 1), s);
    const d = hash(wx(x0 + 1), wy(y0 + 1), s);
    return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
};
const fbm = (x: number, y: number, scale: number, period: number, s: number, periodY = period) =>
    vnoise(x, y, scale, period, s, periodY) * 0.55 + vnoise(x, y, scale / 2, period, s + 1, periodY) * 0.3 + vnoise(x, y, scale / 4, period, s + 2, periodY) * 0.15;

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
/** Paints over what's there, a = 0..1. */
const blend = (p: TPixels, x: number, y: number, c: RGB, a: number) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= p.width || y >= p.height || a <= 0) return;
    const i = (y * p.width + x) * 4;
    const da = p.data[i + 3]! / 255;
    const oa = a + da * (1 - a);
    for (let k = 0; k < 3; k++) p.data[i + k] = Math.round((c[k]! * a + p.data[i + k]! * da * (1 - a)) / Math.max(1e-6, oa));
    p.data[i + 3] = Math.round(oa * 255);
};
const rect = (p: TPixels, x: number, y: number, w: number, h: number, c: RGB, a = 255) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) put(p, i, j, c, a);
};
const disc = (p: TPixels, cx: number, cy: number, r: number, c: RGB, a = 1) => {
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++)
        for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
            const e = r - Math.hypot(x + 0.5 - cx, y + 0.5 - cy) + 0.5;
            if (e > 0) blend(p, x, y, c, a * Math.min(1, e));
        }
};
const line = (p: TPixels, x0: number, y0: number, x1: number, y1: number, c: RGB, a = 1, w = 0) => {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    for (let i = 0; i <= n; i++) {
        const x = x0 + ((x1 - x0) * i) / n;
        const y = y0 + ((y1 - y0) * i) / n;
        if (w > 0) disc(p, x, y, w, c, a);
        else blend(p, x, y, c, a);
    }
};
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const shade = (c: RGB, k: number): RGB => [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];
const ramp = (r: RGB[], t: number): RGB => r[Math.max(0, Math.min(r.length - 1, Math.floor(t * r.length)))]!;
const pal = (...h: string[]) => h.map(hex);
const grey = (v: number): RGB => [v, v, v];
/** A height map's grey at a point, written next to a picture for its normal map. */
const H = (h: TPixels, x: number, y: number, v: number) => put(h, x, y, grey(Math.max(0, Math.min(255, Math.round(v)))));

// ---------------------------------------------------------------- roads (64 wide: across the road)

/** The beach road: grey asphalt washed with sand, a broken white line down the middle. */
export const paintAsphalt = (sandy: boolean) => {
    const W = 64;
    const L = 64;
    const p = createPixels(W, L);
    const h = createPixels(W, L);
    const A = sandy ? pal('#5a5652', '#65605a', '#6e6862', '#78716a', '#837b72') : pal('#2c2a2e', '#343236', '#3c393e', '#454247', '#4e4b50');
    for (let y = 0; y < L; y++)
        for (let x = 0; x < W; x++) {
            const n = fbm(x, y, 10, 64, 3) * 0.55 + hash(x, y, 4) * 0.45;
            let c = ramp(A, n);
            // the racing line, darker where the tyres run
            const lane = Math.abs(x - 22) < 5 || Math.abs(x - 42) < 5 ? 0.9 : 1;
            c = shade(c, lane);
            if (sandy && fbm(x, y, 8, 64, 7) > 0.66) c = mix(c, hex('#c8b48a'), 0.45);
            put(p, x, y, c);
            H(h, x, y, 120 + n * 60 - (hash(x, y, 9) > 0.92 ? 50 : 0));
        }
    // the middle line, broken
    for (let y = 0; y < L; y++) if (y % 32 < 18) for (let x = 31; x < 33; x++) put(p, x, y, sandy ? hex('#e8e2d0') : hex('#f2d24a'));
    // the edge lines
    for (let y = 0; y < L; y++) for (const x of [2, 61]) put(p, x, y, hex('#e8e6e0'));
    return { p, h };
};

/** Granada's street: rounded cobbles in rows, worn smooth in the middle. */
export const paintCobbles = () => {
    const W = 64;
    const p = createPixels(W, W);
    const h = createPixels(W, W);
    const C = pal('#5a5048', '#6a5e54', '#7a6c60', '#8a7c6e', '#9a8a7a', '#aa9a88');
    for (let y = 0; y < W; y++)
        for (let x = 0; x < W; x++) {
            const row = Math.floor(y / 6);
            const ox = (row % 2) * 4;
            const cx = Math.floor((x + ox) / 8);
            const lx = ((x + ox) % 8) - 3.5;
            const ly = (y % 6) - 2.5;
            const d = Math.hypot(lx / 4, ly / 3);
            const stone = hash(cx, row, 21);
            const worn = 1 - Math.min(1, Math.abs(x - 32) / 32) * 0.15;
            if (d > 0.92) {
                put(p, x, y, hex('#3a322c'));
                H(h, x, y, 40);
            } else {
                const c = shade(ramp(C, stone * 0.7 + hash(x, y, 22) * 0.3), (1.1 - d * 0.3) * worn);
                put(p, x, y, c);
                H(h, x, y, 200 - d * 120);
            }
        }
    return { p, h };
};

/** The coffee farm's track: red packed earth with two ruts and pebbles. */
export const paintDirtRoad = () => {
    const W = 64;
    const p = createPixels(W, W);
    const h = createPixels(W, W);
    const D = pal('#6a3a22', '#7a4428', '#8a4e2e', '#9a5a36', '#a8663e', '#b87448');
    for (let y = 0; y < W; y++)
        for (let x = 0; x < W; x++) {
            const n = fbm(x, y, 12, 64, 31) * 0.6 + hash(x, y, 32) * 0.4;
            const rut = Math.max(0, 1 - Math.abs(x - 20) / 5) + Math.max(0, 1 - Math.abs(x - 44) / 5);
            put(p, x, y, shade(ramp(D, n), 1 - rut * 0.14));
            H(h, x, y, 140 + n * 50 - rut * 40);
        }
    for (let k = 0; k < 40; k++) {
        const x = Math.floor(hash(k, 1, 33) * W);
        const y = Math.floor(hash(k, 2, 33) * W);
        putW(p, x, y, hex('#c8a888'));
        putW(p, x + 1, y, hex('#8a7058'));
        H(h, x, y, 230);
    }
    return { p, h };
};

/** The volcano's road: black basalt, cracked, with a glow of lava in some cracks (its glow map). */
export const paintBasalt = () => {
    const W = 64;
    const p = createPixels(W, W);
    const h = createPixels(W, W);
    const g = createPixels(W, W);
    const B = pal('#141216', '#1c191e', '#242026', '#2c282e', '#363038', '#403a42');
    for (let y = 0; y < W; y++)
        for (let x = 0; x < W; x++) {
            const n = fbm(x, y, 10, 64, 41) * 0.6 + hash(x, y, 42) * 0.4;
            put(p, x, y, ramp(B, n));
            H(h, x, y, 120 + n * 90);
            put(g, x, y, [0, 0, 0]);
        }
    // cracks: random walks, a few of them hot
    for (let k = 0; k < 9; k++) {
        let x = hash(k, 1, 43) * W;
        let y = hash(k, 2, 43) * W;
        let a = hash(k, 3, 43) * Math.PI * 2;
        const hot = k === 0 || k === 5;
        for (let s = 0; s < 40; s++) {
            a += (hash(k, s, 44) - 0.5) * 1.2;
            x += Math.cos(a);
            y += Math.sin(a);
            putW(p, Math.round(x), Math.round(y), hot ? hex('#ff6a1a') : hex('#0a080a'));
            if (hot) putW(g, Math.round(x), Math.round(y), hex('#ff5a10'));
            const xi = ((Math.round(x) % W) + W) % W;
            const yi = ((Math.round(y) % W) + W) % W;
            H(h, xi, yi, 30);
        }
    }
    for (let y = 0; y < W; y++) for (const x of [2, 61]) put(p, x, y, hex('#d8c8a8'));
    return { p, h, g };
};

/** The kerbs: red and white blocks, 32 pixels a block along. */
export const paintKerb = (a: string, b: string) => {
    const p = createPixels(16, 64);
    const h = createPixels(16, 64);
    for (let y = 0; y < 64; y++)
        for (let x = 0; x < 16; x++) {
            const c = y < 32 ? hex(a) : hex(b);
            const edge = y % 32 === 0 || x === 0 ? 0.75 : 1;
            put(p, x, y, shade(c, edge * (0.92 + hash(x, y, 51) * 0.08)));
            H(h, x, y, edge < 1 ? 60 : 180 - x * 4);
        }
    return { p, h };
};

// ---------------------------------------------------------------- ground beside the road

export const paintSand = (wet = false) => {
    const S = 64;
    const p = createPixels(S, S);
    const A = wet ? pal('#a08a62', '#ac9670', '#b8a27c', '#c2ac86') : pal('#d8c08c', '#e2ca96', '#eAD4a0', '#f0dcaa', '#f6e4b6');
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const ripple = Math.sin((x + fbm(x, y, 16, 64, 61) * 18) * 0.4) * 0.08;
            put(p, x, y, ramp(A, fbm(x, y, 12, 64, 62) * 0.6 + hash(x, y, 63) * 0.4 + ripple));
        }
    for (let k = 0; k < 10; k++) putW(p, Math.floor(hash(k, 1, 64) * S), Math.floor(hash(k, 2, 64) * S), k % 2 ? hex('#f8f0e0') : hex('#c06a5a'));
    return p;
};

export const paintGrass = (tone: 'verde' | 'seco' | 'monte') => {
    const S = 64;
    const p = createPixels(S, S);
    const G =
        tone === 'seco' ? pal('#6a7a3a', '#7a8a42', '#8a984a', '#9aa654', '#a8b25e')
        : tone === 'monte' ? pal('#24502a', '#2c5e30', '#346c36', '#3e7a3c', '#4a8844')
        : pal('#3a7a2e', '#448a34', '#4e983a', '#5aa642', '#68b44a');
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const streak = hash(x, y >> 2, 73) > 0.75 ? 0.15 : 0;
            put(p, x, y, ramp(G, fbm(x, y, 12, 64, 71) * 0.6 + hash(x, y, 72) * 0.4 + streak));
        }
    for (let k = 0; k < 14; k++) {
        const c = [hex('#f8f0d0'), hex('#f06a9a'), hex('#f8c840'), hex('#ffffff')][k % 4]!;
        putW(p, Math.floor(hash(k, 1, 74) * S), Math.floor(hash(k, 2, 74) * S), c);
    }
    return p;
};

/** Volcanic ash and cinders round the crater. */
export const paintAsh = () => {
    const S = 64;
    const p = createPixels(S, S);
    const A = pal('#1e1a1c', '#262124', '#2e282b', '#383034', '#423a3c');
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) put(p, x, y, ramp(A, fbm(x, y, 14, 64, 81) * 0.55 + hash(x, y, 82) * 0.45));
    for (let k = 0; k < 24; k++) putW(p, Math.floor(hash(k, 1, 83) * S), Math.floor(hash(k, 2, 83) * S), k % 5 ? hex('#4a3e3a') : hex('#8a3a1a'));
    return p;
};

/** A plaza's paving, for Granada's sidewalks. */
export const paintSidewalk = () => {
    const S = 32;
    const p = createPixels(S, S);
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const joint = x % 16 === 0 || y % 16 === 0;
            const t = ((Math.floor(x / 16) + Math.floor(y / 16)) % 2) * 0.06;
            put(p, x, y, joint ? hex('#7a6a5a') : shade(hex('#c8a888'), 0.94 + t + hash(x, y, 91) * 0.06));
        }
    return p;
};

// ---------------------------------------------------------------- the walls along the track (64 along x 32 up)

export const paintWall = (kind: 'llantas' | 'adobe' | 'cerca' | 'roca') => {
    const p = createPixels(64, 32);
    const h = createPixels(64, 32);
    for (let y = 0; y < 32; y++)
        for (let x = 0; x < 64; x++) {
            let c: RGB;
            let v = 128;
            if (kind === 'llantas') {
                // stacked tyres painted in turns: rows of rubber rounds
                const col = Math.floor(x / 8);
                const row = Math.floor(y / 8);
                const lx = (x % 8) - 3.5;
                const ly = (y % 8) - 3.5;
                const d = Math.hypot(lx, ly * 1.4) / 4;
                const paint = (col + row) % 2 ? hex('#f0f0e8') : hex('#e03a3a');
                c = d > 0.95 ? hex('#141414') : d < 0.42 ? hex('#1a1a1a') : shade(paint, 1.05 - d * 0.35);
                v = d > 0.95 ? 30 : d < 0.42 ? 60 : 200 - d * 60;
            } else if (kind === 'adobe') {
                // whitewashed adobe with a painted band along the bottom
                const n = fbm(x, y, 8, 64, 101, 32);
                c = y > 22 ? shade(hex('#2a8a8a'), 0.9 + n * 0.15) : shade(hex('#f0e8d8'), 0.86 + n * 0.16);
                if (y === 22) c = hex('#1a5a5a');
                if (hash(x >> 2, y >> 2, 102) > 0.94 && y < 22) c = shade(hex('#c8a07a'), 0.9);
                v = 120 + n * 50;
            } else if (kind === 'cerca') {
                // a wooden fence of posts and three rails, the green behind
                const post = x % 16 < 3;
                const rail = y % 10 < 3;
                const wood = shade(hex('#8a6038'), 0.85 + hash(x, y >> 1, 103) * 0.2);
                c = post ? shade(wood, 0.85) : rail ? wood : mix(hex('#2c5a28'), hex('#3a6a30'), hash(x, y, 104));
                v = post ? 200 : rail ? 170 : 60;
            } else {
                const n = fbm(x, y, 7, 64, 105, 32);
                c = mix(hex('#2a2426'), hex('#5a4c48'), n);
                if (n > 0.62 && hash(x, y, 106) > 0.6) c = hex('#6a5a52');
                v = 60 + n * 170;
            }
            put(p, x, y, c);
            H(h, x, y, v);
        }
    return { p, h };
};

// ---------------------------------------------------------------- the start, the arrows

/** The chequered line across the road. */
export const paintChecker = () => {
    const p = createPixels(32, 8);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 32; x++) put(p, x, y, (Math.floor(x / 2) + Math.floor(y / 2)) % 2 ? hex('#f4f4f0') : hex('#141414'));
    return p;
};

/** The banner over the start: the cup's name on a cloth of the flag's blue and white. */
export const paintBanner = () => {
    const p = createPixels(128, 24);
    for (let y = 0; y < 24; y++)
        for (let x = 0; x < 128; x++) {
            const band = y < 6 || y >= 18 ? hex('#1a5ab8') : hex('#f4f2ea');
            put(p, x, y, shade(band, 0.94 + hash(x, y, 111) * 0.06));
        }
    // the letters, drawn with blocks: C O P A  T U A N I
    const G: Record<string, string[]> = {
        C: ['111', '100', '100', '100', '111'], O: ['111', '101', '101', '101', '111'], P: ['111', '101', '111', '100', '100'], A: ['111', '101', '111', '101', '101'],
        T: ['111', '010', '010', '010', '010'], U: ['101', '101', '101', '101', '111'], N: ['101', '111', '111', '111', '101'], I: ['111', '010', '010', '010', '111'], ' ': ['000', '000', '000', '000', '000'],
    };
    const word = 'COPA TUANI';
    let x0 = Math.round((128 - word.length * 8) / 2) + 1;
    for (const ch of word) {
        const g = G[ch]!;
        for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (g[r]![c] === '1') rect(p, x0 + c * 2, 7 + r * 2, 2, 2, hex('#e8a010'));
        x0 += 8;
    }
    return p;
};

/** A turbo pad: bright chevrons pointing ahead (its glow map is the same picture). */
export const paintPad = () => {
    const p = createPixels(32, 32);
    for (let y = 0; y < 32; y++)
        for (let x = 0; x < 32; x++) {
            const cx = Math.abs(x - 15.5);
            const v = (y + cx * 0.9) % 12;
            const on = v < 5 && cx < 14;
            put(p, x, y, on ? mix(hex('#ffe040'), hex('#ff7a10'), cx / 14) : hex('#3a2a10'));
        }
    for (let y = 0; y < 32; y++) for (const x of [0, 31]) put(p, x, y, hex('#ffb020'));
    return p;
};

/** A round soft spot (the karts' shadow blobs, halos). */
export const paintSpot = (size: number, power = 2) => {
    const p = createPixels(size, size);
    for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
            const d = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2) / (size / 2);
            const a = Math.pow(Math.max(0, 1 - d), power);
            put(p, x, y, [255, 255, 255], Math.round(a * 255));
        }
    return p;
};

// ---------------------------------------------------------------- skies, all the way round

export const SKY_W = 1152;
export const SKY_H = 420;
export const SKY_HORIZON = 262;

export type TSkyKind = 'playa' | 'granada' | 'cafetal' | 'volcan';
/** Where the sun (or the glow) is round the panorama, 0..1, and how high (rows). */
export const SUN = { playa: [0.18, 70], granada: [0.62, 222], cafetal: [0.4, 120], volcan: [0.05, 250] } as const;

export const paintSky = (kind: TSkyKind) => {
    const p = createPixels(SKY_W, SKY_H);
    const C = {
        playa: ['#2a78d8', '#62a8ec', '#b8dcf4'],
        granada: ['#3a2a6a', '#c8587a', '#ffb860'],
        cafetal: ['#6a7a90', '#9aa8b4', '#d0d6d4'],
        volcan: ['#04040a', '#140a14', '#5a1a10'],
    }[kind].map(hex) as [RGB, RGB, RGB];
    const [sunAt, sunRow] = SUN[kind];
    for (let y = 0; y < SKY_H; y++) {
        const t = Math.min(1, y / SKY_HORIZON);
        const base = t < 0.6 ? mix(C[0], C[1], t / 0.6) : mix(C[1], C[2], (t - 0.6) / 0.4);
        for (let x = 0; x < SKY_W; x++) {
            let c = shade(base, 1 + (hash(x, y, 201) * 0.03 - 0.015));
            const dx = Math.min(Math.abs(x / SKY_W - sunAt), 1 - Math.abs(x / SKY_W - sunAt)) * SKY_W;
            const near = Math.max(0, 1 - Math.hypot(dx * (kind === 'volcan' ? 0.5 : 1), (y - sunRow) * 1.6) / (kind === 'granada' ? 420 : kind === 'volcan' ? 360 : 300));
            const glow = kind === 'playa' ? hex('#fffbe0') : kind === 'granada' ? hex('#ffe0a0') : kind === 'cafetal' ? hex('#f4f4ec') : hex('#ff5a1a');
            c = mix(c, glow, near * near * (kind === 'cafetal' ? 0.4 : 0.75));
            put(p, x, y, c);
        }
    }
    // stars at night
    if (kind === 'volcan')
        for (let k = 0; k < 900; k++) {
            const x = Math.floor(hash(k, 1, 211) * SKY_W);
            const y = Math.floor(hash(k, 2, 211) ** 1.5 * (SKY_HORIZON - 60));
            const b = hash(k, 3, 211);
            put(p, x, y, b > 0.95 ? hex('#ffffff') : b > 0.75 ? hex('#b0b8d0') : hex('#505870'));
        }
    // the sun itself
    if (kind === 'playa' || kind === 'granada') {
        const mx = Math.floor(sunAt * SKY_W);
        disc(p, mx, sunRow, kind === 'granada' ? 22 : 14, kind === 'granada' ? hex('#ffd890') : hex('#fffff0'));
    }
    // clouds: soft fbm puffs, wrapped round
    const cloudy = kind === 'cafetal' ? 0.38 : kind === 'playa' ? 0.6 : kind === 'granada' ? 0.58 : 0.66;
    for (let y = 10; y < SKY_HORIZON - 10; y++)
        for (let x = 0; x < SKY_W; x++) {
            const band = kind === 'cafetal' ? 1 : Math.max(0, 1 - Math.abs(y - (kind === 'playa' ? 130 : 160)) / 90);
            const n = fbm(x, y * 2.2, 70, SKY_W, 221, 9999) * band;
            if (n < cloudy * band * 0.98 || n < 0.2) continue;
            const k = Math.min(1, (n - cloudy * band) * 6);
            const lit = fbm(x, y * 2.2 - 6, 70, SKY_W, 221, 9999) * band < n ? 1 : 0.82;
            const col =
                kind === 'playa' ? hex('#ffffff')
                : kind === 'granada' ? mix(hex('#ff9a7a'), hex('#ffd8a0'), y / SKY_HORIZON)
                : kind === 'cafetal' ? hex('#e8ecec')
                : hex('#5a2a22');
            blend(p, x, y, shade(col, lit), k * (kind === 'volcan' ? 0.6 : 0.9));
        }
    // the land on the horizon: ridges in layers, nearer ones darker
    const ridge = (seed: number, base: number, amp: number, col: RGB, mistK: number, cone?: { at: number; w: number; h: number }) => {
        for (let x = 0; x < SKY_W; x++) {
            let hgt = base + (fbm(x, 0, 90, SKY_W, seed, 9999) - 0.5) * amp * 2 + (vnoise(x, 0, 20, SKY_W, seed + 5, 9999) - 0.5) * amp * 0.4;
            if (cone) {
                const d = Math.min(Math.abs(x / SKY_W - cone.at), 1 - Math.abs(x / SKY_W - cone.at)) * SKY_W;
                hgt = Math.max(hgt, cone.h * Math.max(0, 1 - d / cone.w) ** 1.2 + base * 0.6);
            }
            const top = Math.round(SKY_HORIZON - hgt);
            for (let y = top; y < SKY_H; y++) {
                const mistY = Math.max(0, 1 - (y - top) / 40) * 0;
                put(p, x, y, mix(col, C[2], Math.min(1, mistK + mistY)));
            }
        }
    };
    if (kind === 'playa') {
        // the hills round the bay, green, with the sea's line in front
        ridge(231, 34, 26, hex('#3a7a52'), 0.45);
        ridge(232, 14, 12, hex('#2a6a3a'), 0.2);
        for (let y = SKY_HORIZON - 4; y < SKY_H; y++) for (let x = 0; x < SKY_W; x++) if (x / SKY_W > 0.35 && x / SKY_W < 0.85) put(p, x, y, mix(hex('#2a7ab8'), hex('#8ac8e8'), Math.max(0, 1 - (y - SKY_HORIZON + 4) / 30) * 0.5));
    } else if (kind === 'granada') {
        // the Mombacho, its cone over the lake
        ridge(241, 10, 8, hex('#5a3a5a'), 0.5, { at: 0.12, w: 300, h: 58 });
        ridge(242, 6, 4, hex('#3a2440'), 0.15);
    } else if (kind === 'cafetal') {
        ridge(251, 70, 40, hex('#4a6a5a'), 0.62);
        ridge(252, 48, 34, hex('#3a5e44'), 0.42);
        ridge(253, 26, 22, hex('#2c5034'), 0.2);
    } else {
        // the crater's rim, and the glow of the lava lake behind it
        ridge(261, 40, 22, hex('#0e0a0c'), 0.1, { at: 0.05, w: 300, h: 70 });
        ridge(262, 18, 10, hex('#08060a'), 0.04);
        // the plume of gas rising from the crater
        for (let y = 0; y < SKY_HORIZON - 40; y++)
            for (let x = 0; x < SKY_W; x++) {
                const d = Math.min(Math.abs(x / SKY_W - 0.05 - (SKY_HORIZON - y) * 0.0004), 1 - Math.abs(x / SKY_W - 0.05)) * SKY_W;
                const w = 40 + (SKY_HORIZON - y) * 0.6;
                if (d > w) continue;
                const n = fbm(x, y, 30, SKY_W, 263, 9999);
                const k = Math.max(0, 1 - d / w) * n * 0.9 * Math.min(1, (SKY_HORIZON - 40 - y) / 40);
                blend(p, x, y, mix(hex('#6a3a2a'), hex('#2a1a1a'), 1 - y / SKY_HORIZON), k);
            }
    }
    return p;
};

// ---------------------------------------------------------------- the HUD: powers and faces

export type TItem = 'chile' | 'jocote' | 'cohete' | 'aceite' | 'triple';
export const ITEM_NAMES: Record<TItem, string> = {
    chile: 'Chile turbo',
    jocote: 'Jocotazo',
    triple: 'Tres jocotes',
    cohete: 'Cohete',
    aceite: 'Aceite de fritanga',
};

/** A power's icon, 20 x 20. */
export const paintItem = (item: TItem | 'nada') => {
    const p = createPixels(20, 20);
    if (item === 'chile') {
        // a red chili, its green stem, a spark of heat
        for (let i = 0; i < 12; i++) disc(p, 5 + i, 14 - Math.sin(i / 11 * 2.4) * 7 + i * 0.1, 3.2 - i * 0.18, mix(hex('#ff2a1a'), hex('#b80a0a'), i / 12));
        line(p, 15, 6, 17, 3, hex('#3a8a2a'), 1, 1);
        disc(p, 7, 11, 1, hex('#ffb0a0'));
        line(p, 3, 4, 5, 6, hex('#ffd040'));
        line(p, 6, 2, 7, 5, hex('#ffd040'));
    } else if (item === 'jocote' || item === 'triple') {
        const at = item === 'triple' ? [[6, 13], [14, 13], [10, 6]] : [[10, 11]];
        for (const [x, y] of at) {
            disc(p, x!, y!, item === 'triple' ? 4.2 : 6.5, hex('#e8401a'));
            disc(p, x! - 1.5, y! - 1.5, item === 'triple' ? 1.6 : 2.6, hex('#ffb030'), 0.8);
            put(p, x!, y! - (item === 'triple' ? 5 : 7), hex('#5a3a1a'));
        }
    } else if (item === 'cohete') {
        // a festival rocket on its stick, lit
        line(p, 4, 18, 12, 9, hex('#c8a060'));
        for (let i = 0; i < 6; i++) disc(p, 11 + i * 0.9, 9 - i * 0.9, 2.6, i < 4 ? hex('#e83a8a') : hex('#f0f0f0'));
        disc(p, 17, 3, 1.5, hex('#ffd040'));
        line(p, 8, 14, 5, 15, hex('#ffb020'));
        line(p, 7, 12, 3, 11, hex('#ff7020'));
    } else if (item === 'aceite') {
        // a bottle of cooking oil, and the puddle
        disc(p, 10, 16, 7, hex('#6a5010'), 0.85);
        rect(p, 7, 5, 6, 10, hex('#e8c030'));
        rect(p, 8, 2, 4, 3, hex('#e8c030'));
        rect(p, 8, 1, 4, 1, hex('#c03a1a'));
        rect(p, 8, 8, 4, 3, hex('#f8f0d0'));
        rect(p, 8, 6, 1, 7, hex('#fff0a0'));
    } else {
        // the empty slot: a question mark
        for (const [x, y] of [[7, 5], [8, 4], [9, 4], [10, 4], [11, 4], [12, 5], [12, 6], [12, 7], [11, 8], [10, 9], [10, 10], [10, 11], [10, 14], [10, 15]] as const) rect(p, x - 0.5 | 0, y, 2, 1, hex('#f0e8c8'));
    }
    return p;
};

export type TFace = { skin: string; hair: string; hat: string; shirt: string; kind: 'gorra' | 'moño' | 'sombrero' | 'lentes' | 'casco' | 'gigantona' };

/** A driver's face, 28 x 28, for the choosing screen and the results. */
export const paintFace = (f: TFace) => {
    const p = createPixels(28, 28);
    const skin = hex(f.skin);
    const hair = hex(f.hair);
    const hat = hex(f.hat);
    // shoulders
    for (let y = 22; y < 28; y++) for (let x = 4; x < 24; x++) if (Math.abs(x - 13.5) < 6 + (y - 22)) put(p, x, y, hex(f.shirt));
    if (f.kind === 'gigantona') {
        // the giant doll of León: a tall white face, red cheeks, a crown of paper flowers
        for (let y = 5; y < 24; y++) for (let x = 6; x < 22; x++) if (Math.hypot((x - 13.5) / 7, (y - 14) / 9.5) < 1) put(p, x, y, hex('#f6ece6'));
        disc(p, 9, 17, 1.8, hex('#f07a8a'), 0.8);
        disc(p, 18, 17, 1.8, hex('#f07a8a'), 0.8);
        for (let x = 6; x < 22; x++) put(p, x, 5 + (x % 3 === 0 ? -2 : 0), hex('#f0c020'));
        for (const [x, c] of [[8, '#e8384a'], [12, '#3aa0d8'], [16, '#46b04a'], [20, '#f07ab0']] as const) disc(p, x, 4, 1.6, hex(c));
        rect(p, 9, 13, 2, 2, hex('#1a1420'));
        rect(p, 17, 13, 2, 2, hex('#1a1420'));
        rect(p, 11, 20, 6, 1, hex('#c0202a'));
        return p;
    }
    // the head
    for (let y = 6; y < 23; y++) for (let x = 6; x < 22; x++) if (Math.hypot((x - 13.5) / 7.5, (y - 14.5) / 8.2) < 1) put(p, x, y, shade(skin, x > 17 ? 0.9 : 1));
    // hair
    for (let y = 5; y < 12; y++) for (let x = 5; x < 23; x++) if (Math.hypot((x - 13.5) / 8.5, (y - 11) / 6) < 1 && y < 10 + (x < 8 || x > 19 ? 4 : 0)) put(p, x, y, hair);
    // eyes, mouth
    rect(p, 9, 14, 2, 2, hex('#1a1420'));
    rect(p, 17, 14, 2, 2, hex('#1a1420'));
    put(p, 9, 14, hex('#ffffff'));
    put(p, 17, 14, hex('#ffffff'));
    rect(p, 11, 19, 6, 1, hex('#7a2a20'));
    put(p, 10, 18, hex('#7a2a20'));
    put(p, 17, 18, hex('#7a2a20'));
    if (f.kind === 'gorra') {
        for (let y = 3; y < 10; y++) for (let x = 5; x < 23; x++) if (Math.hypot((x - 13.5) / 8.5, (y - 9) / 6) < 1 && y < 10) put(p, x, y, hat);
        rect(p, 12, 9, 14, 2, shade(hat, 0.8));
        rect(p, 12, 5, 3, 2, hex('#ffffff'));
    } else if (f.kind === 'moño') {
        disc(p, 13.5, 4, 4.5, hair);
        disc(p, 9, 5, 2, hex(f.hat));
        disc(p, 18, 4, 2, hex('#f8f0f0'));
        disc(p, 14, 1.5, 1.6, hex('#f0c020'));
        rect(p, 6, 16, 1, 3, hex('#f0c020'));
        rect(p, 21, 16, 1, 3, hex('#f0c020'));
    } else if (f.kind === 'sombrero') {
        rect(p, 1, 8, 26, 2, hat);
        for (let y = 2; y < 8; y++) rect(p, 8, y, 12, 1, shade(hat, 0.9 + (y % 2) * 0.1));
        rect(p, 8, 7, 12, 1, hex('#c03a2a'));
    } else if (f.kind === 'lentes') {
        // bald on top, grey at the sides, glasses and a moustache
        for (let y = 6; y < 11; y++) for (let x = 7; x < 21; x++) if (Math.hypot((x - 13.5) / 7, (y - 13) / 7.5) < 1) put(p, x, y, shade(skin, 1.08));
        for (const x0 of [7, 15]) {
            rect(p, x0, 13, 6, 1, hex('#2a2a2a'));
            rect(p, x0, 16, 6, 1, hex('#2a2a2a'));
            rect(p, x0, 13, 1, 4, hex('#2a2a2a'));
            rect(p, x0 + 5, 13, 1, 4, hex('#2a2a2a'));
        }
        rect(p, 10, 18, 8, 2, hex('#e8e8e8'));
    } else if (f.kind === 'casco') {
        for (let y = 2; y < 16; y++) for (let x = 4; x < 24; x++) if (Math.hypot((x - 13.5) / 9.5, (y - 12) / 9.5) < 1 && y < 13) put(p, x, y, shade(hat, y < 6 ? 1.1 : 1));
        rect(p, 6, 11, 16, 2, hex('#f0f0f0'));
        rect(p, 9, 19, 10, 2, hex('#2a1a14'));
    }
    return p;
};

// ---------------------------------------------------------------- the map in the corner

/** A track seen from above, `size` pixels square: the road drawn thick, the start marked. */
export const paintMap = (t: TTrack, size: number) => {
    const p = createPixels(size, size);
    const span = Math.max(t.maxX - t.minX, t.maxZ - t.minZ) + 40;
    const k = (size - 4) / span;
    const cx = (t.minX + t.maxX) / 2;
    const cz = (t.minZ + t.maxZ) / 2;
    const at = (i: number) => [size / 2 + (t.x[i]! - cx) * k, size / 2 - (t.z[i]! - cz) * k] as const;
    for (let pass = 0; pass < 2; pass++)
        for (let i = 0; i < t.n; i += 2) {
            const [x, y] = at(i);
            disc(p, x, y, pass ? 1.5 : 2.6, pass ? hex('#e8e4d8') : hex('#1a1420'));
        }
    const [sx, sy] = at(0);
    disc(p, sx, sy, 2.4, hex('#ff3a3a'));
    return { p, k, cx, cz };
};

export const paintVignette = (w: number, h: number) => {
    const p = createPixels(w, h);
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const d = Math.hypot((x + 0.5 - w / 2) / (w / 2), (y + 0.5 - h / 2) / (h / 2));
            put(p, x, y, [0, 0, 0], Math.round(Math.max(0, Math.min(1, (d - 0.7) / 0.6)) ** 1.6 * 255));
        }
    return p;
};

void get;
