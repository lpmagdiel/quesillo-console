// Art for SAL Y CENIZA: every picture is painted here in code, pixel by pixel (the engine's pixel
// look, at the console's resolution), and the shapes are boxes with their own picture on each
// face, built by hand so a zombie's face is only on the front of its head.
import { createGeometry } from 'nacatamalon';
import type { TGeometry } from 'nacatamalon';
import { createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';

// ---------------------------------------------------------------- painting helpers

type RGB = [number, number, number];

export const hex = (h: string): RGB => {
    const n = parseInt(h.replace('#', ''), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** A cheap repeatable hash noise, 0 to 1. */
export const hash = (x: number, y: number, s = 0) => {
    let h = (x * 374761393 + y * 668265263 + s * 2246822519) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967295;
};

/** Smooth value noise, tiling every `period` pixels. */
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

const put = (p: TPixels, x: number, y: number, c: RGB, a = 255) => {
    if (x < 0 || y < 0 || x >= p.width || y >= p.height) return;
    const i = (y * p.width + x) * 4;
    p.data[i] = c[0];
    p.data[i + 1] = c[1];
    p.data[i + 2] = c[2];
    p.data[i + 3] = a;
};
const get = (p: TPixels, x: number, y: number): RGB => {
    const i = (y * p.width + x) * 4;
    return [p.data[i]!, p.data[i + 1]!, p.data[i + 2]!];
};
const rect = (p: TPixels, x: number, y: number, w: number, h: number, c: RGB, a = 255) => {
    for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) put(p, i, j, c, a);
};
const mix = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** A colour from a ramp (darkest to lightest) at 0 to 1, in steps: the pixel-art way. */
const ramp = (r: RGB[], t: number): RGB => r[Math.max(0, Math.min(r.length - 1, Math.floor(t * r.length)))]!;
const shade = (c: RGB, k: number): RGB => [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];

// ---------------------------------------------------------------- the ground

const GRASS: RGB[] = ['#16241a', '#1d3021', '#253d27', '#2f4a2c', '#3b5a33'].map(hex);
const DIRT: RGB[] = ['#2a2119', '#3a2e22', '#4a3a2a', '#5b4934', '#6d5a40'].map(hex);

/** The cemetery's grass and earth, tiling. */
export const paintGround = () => {
    const S = 64;
    const p = createPixels(S, S);
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const n = vnoise(x, y, 16, S, 3) * 0.6 + vnoise(x, y, 4, S, 4) * 0.3 + hash(x, y, 5) * 0.25;
            const bare = vnoise(x, y, 32, S, 9);
            put(p, x, y, bare > 0.66 ? ramp(DIRT, n * 0.9) : ramp(GRASS, n * 0.95));
        }
    // pebbles and fallen petals of flor de muerto
    for (let k = 0; k < 26; k++) {
        const x = Math.floor(hash(k, 1, 7) * S);
        const y = Math.floor(hash(k, 2, 7) * S);
        const petal = k % 5 === 0;
        put(p, x, y, petal ? hex('#c98a1c') : hex('#5d5a55'));
        if (!petal) put(p, x + 1, y, hex('#3d3a36'));
    }
    return p;
};

/** The paths between the graves: beaten earth, tiling. */
export const paintPath = () => {
    const S = 64;
    const p = createPixels(S, S);
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const n = vnoise(x, y, 8, S, 11) * 0.5 + hash(x, y, 12) * 0.45;
            put(p, x, y, ramp(DIRT, n));
        }
    for (let k = 0; k < 30; k++) {
        const x = Math.floor(hash(k, 3, 13) * S);
        const y = Math.floor(hash(k, 4, 13) * S);
        put(p, x, y, hex('#7a6a55'));
        put(p, x, y + 1, hex('#2a2119'));
    }
    return p;
};

// ---------------------------------------------------------------- stone and walls

const STONE: RGB[] = ['#3c3d42', '#4f5057', '#64656c', '#7b7c82', '#94959a', '#aeaeb2'].map(hex);
const MOSS: RGB[] = ['#26361f', '#324829', '#405c31'].map(hex);

/** Old tombstone stone, with moss and cracks. Also its heights, for the normal map. */
export const paintStone = () => {
    const S = 32;
    const p = createPixels(S, S);
    const h = createPixels(S, S);
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const n = vnoise(x, y, 8, S, 21) * 0.55 + hash(x, y, 22) * 0.35;
            const moss = vnoise(x, y, 10, S, 23) + (y / S) * 0.35;
            put(p, x, y, moss > 0.95 ? ramp(MOSS, n) : ramp(STONE, n * 0.85 + 0.1));
            const v = Math.floor(n * 200);
            put(h, x, y, [v, v, v]);
        }
    // a crack
    let cx = 9;
    for (let y = 4; y < 26; y++) {
        cx += hash(y, 0, 24) > 0.5 ? 1 : -1;
        put(p, cx, y, hex('#24252a'));
        put(h, cx, y, [0, 0, 0]);
    }
    return { p, h };
};

/** Adobe wall with lime plaster falling off and bricks showing through. */
export const paintWall = () => {
    const S = 64;
    const p = createPixels(S, S);
    const h = createPixels(S, S);
    const PLASTER: RGB[] = ['#6f6a5e', '#857f71', '#9c9584', '#b3ab98', '#c6bea9'].map(hex);
    const BRICK: RGB[] = ['#4a2a1e', '#5e3524', '#73422b', '#874f32'].map(hex);
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const peel = vnoise(x, y, 14, S, 31) + vnoise(x, y, 5, S, 32) * 0.25;
            const n = hash(x, y, 33);
            if (peel > 0.78) {
                // bricks: 16 x 8 with a half offset every row, mortar lines between
                const row = Math.floor(y / 8);
                const bx = (x + (row % 2) * 8) % 16;
                const mortar = y % 8 === 7 || bx === 15;
                put(p, x, y, mortar ? hex('#3a332b') : ramp(BRICK, n * 0.6 + vnoise(x, y, 4, S, 34) * 0.4));
                const v = mortar ? 10 : 90 + n * 30;
                put(h, x, y, [v, v, v]);
            } else {
                const stain = Math.max(0, (y / S) * 0.5 - 0.1) * vnoise(x, y, 6, S, 35);
                put(p, x, y, shade(ramp(PLASTER, vnoise(x, y, 6, S, 36) * 0.5 + n * 0.4), 1 - stain));
                const v = 170 + n * 40;
                put(h, x, y, [v, v, v]);
            }
        }
    return { p, h };
};

/** A wooden cross or the gun's stock: grain running along. */
export const paintWood = (dark = false) => {
    const S = 32;
    const p = createPixels(S, S);
    const W: RGB[] = (dark ? ['#24140c', '#311c10', '#3f2516', '#4d2f1c'] : ['#3d2414', '#52311b', '#673f23', '#7d4f2c', '#94603a']).map(hex);
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const g = Math.sin((x + vnoise(x, y, 8, S, 41) * 10) * 0.9) * 0.5 + 0.5;
            put(p, x, y, ramp(W, g * 0.7 + hash(x, y, 42) * 0.3));
        }
    return p;
};

/** Tree bark. */
export const paintBark = () => {
    const S = 32;
    const p = createPixels(S, S);
    const B: RGB[] = ['#1c1611', '#2a2119', '#3a2f24', '#4a3d2f', '#5b4c3b'].map(hex);
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const ridge = Math.abs(Math.sin(x * 0.8 + vnoise(x, y, 6, S, 51) * 4));
            put(p, x, y, ramp(B, ridge * 0.7 + hash(x, y, 52) * 0.3));
        }
    return p;
};

/** Leaves of a big tree, with holes (cut out), for the canopy's blocks. */
export const paintLeaves = () => {
    const S = 32;
    const p = createPixels(S, S);
    const L: RGB[] = ['#0f1d12', '#16291a', '#1f3822', '#2a4a2c', '#375c36'].map(hex);
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const n = vnoise(x, y, 4, S, 61) * 0.7 + hash(x, y, 62) * 0.3;
            if (n < 0.3) put(p, x, y, [0, 0, 0], 0);
            else put(p, x, y, ramp(L, (n - 0.3) / 0.7));
        }
    return p;
};

/** Plain metal for the barrels: blued steel with a lighter band. */
export const paintSteel = () => {
    const p = createPixels(16, 16);
    const M: RGB[] = ['#15171c', '#22252c', '#30343d', '#40454f', '#555b66'].map(hex);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) put(p, x, y, ramp(M, (Math.sin(x * 0.4) * 0.5 + 0.5) * 0.7 + hash(x, y, 71) * 0.3));
    return p;
};

// ---------------------------------------------------------------- the chapel

/** The chapel's front: lime plaster, an arched door lit from inside, a round window. */
export const paintChapel = () => {
    const W = 64;
    const H = 64;
    const p = createPixels(W, H);
    const glow = createPixels(W, H, '#000000');
    const PL: RGB[] = ['#8d8a80', '#a39f93', '#b8b4a6', '#ccc7b8', '#dcd7c8'].map(hex);
    for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
            const n = vnoise(x, y, 8, W, 81) * 0.6 + hash(x, y, 82) * 0.4;
            const dirt = Math.max(0, y / H - 0.6) * 1.2;
            put(p, x, y, shade(ramp(PL, n), 1 - dirt * 0.5));
        }
    // the arched door, lit from inside (candles)
    const dx = 24;
    const dw = 16;
    const dy = 30;
    for (let y = dy; y < H; y++)
        for (let x = dx; x < dx + dw; x++) {
            const r = dw / 2;
            const cx = dx + r - 0.5;
            if (y < dy + r && Math.hypot(x - cx, y - (dy + r)) > r) continue;
            const warm = mix(hex('#ffcf73'), hex('#c8641c'), (y - dy) / (H - dy));
            put(p, x, y, warm);
            put(glow, x, y, warm);
        }
    // door frame
    for (let y = dy - 2; y < H; y++) {
        put(p, dx - 1, y, hex('#5e5a50'));
        put(p, dx + dw, y, hex('#5e5a50'));
    }
    // the round window
    for (let y = 8; y < 22; y++)
        for (let x = 25; x < 39; x++) {
            const d = Math.hypot(x - 31.5, y - 14.5);
            if (d < 6.5) {
                const c = (Math.floor(Math.atan2(y - 14.5, x - 31.5) * 2.5) & 1) === 0 ? hex('#ffb84d') : hex('#d46a1f');
                put(p, x, y, d > 5.5 ? hex('#4a463e') : c);
                if (d <= 5.5) put(glow, x, y, shade(c, 0.8));
            }
        }
    return { p, glow };
};

// ---------------------------------------------------------------- zombies

/**
 * The zombies' atlas, 64 x 64: the face, the back of the head and its sides, the shirt front,
 * back and sides, the trousers, the arms' skin and the soles. Waxy grey-green skin, rotten
 * Sunday clothes: they rose from their own graves.
 */
export const ZOMBIE_UV = {
    face: [0, 0, 16, 16],
    hair: [16, 0, 32, 16],
    headSide: [32, 0, 48, 16],
    headTop: [48, 0, 64, 16],
    shirtFront: [0, 16, 24, 40],
    shirtBack: [24, 16, 48, 40],
    shirtSide: [48, 16, 56, 40],
    pants: [0, 40, 16, 64],
    skin: [16, 40, 32, 64],
    sleeve: [32, 40, 48, 64],
    sole: [48, 40, 56, 48],
    dark: [56, 56, 64, 64],
} as const;
export type TUvRect = readonly [number, number, number, number];

export const paintZombie = () => {
    const S = 64;
    const p = createPixels(S, S);
    const glow = createPixels(S, S, '#000000');
    const SKIN: RGB[] = ['#3b4a3a', '#4f604b', '#647660', '#7c8c72', '#94a286'].map(hex);
    const SHIRT: RGB[] = ['#2b2a33', '#3a3946', '#4b4a5a', '#5e5d6e'].map(hex);
    const PANTS: RGB[] = ['#1d1b1a', '#2a2724', '#37332f', '#454039'].map(hex);
    const HAIR: RGB[] = ['#121010', '#1d1917', '#2a2421'].map(hex);
    const area = (r: TUvRect, f: (x: number, y: number, u: number, v: number) => RGB | null) => {
        for (let y = r[1]; y < r[3]; y++)
            for (let x = r[0]; x < r[2]; x++) {
                const c = f(x, y, (x - r[0]) / (r[2] - r[0]), (y - r[1]) / (r[3] - r[1]));
                if (c) put(p, x, y, c);
            }
    };
    const skinAt = (x: number, y: number) => ramp(SKIN, vnoise(x, y, 4, 64, 91) * 0.6 + hash(x, y, 92) * 0.4);
    // the face: sunken eyes that glow, a jaw hanging open
    area(ZOMBIE_UV.face, (x, y, u, v) => {
        if (v < 0.22) return ramp(HAIR, hash(x, y, 93));
        let c = skinAt(x, y);
        if (v > 0.32 && v < 0.5 && ((u > 0.16 && u < 0.4) || (u > 0.6 && u < 0.84))) c = hex('#141a12'); // sockets
        if (v > 0.66 && v < 0.86 && u > 0.3 && u < 0.7) c = hex('#1a0d0d'); // open mouth
        if (v > 0.66 && v < 0.72 && u > 0.34 && u < 0.66 && (x & 1)) c = hex('#b9b59a'); // teeth
        if (v > 0.52 && v < 0.6 && u > 0.45 && u < 0.55) c = shade(c, 0.7); // nose
        return c;
    });
    // the eyes' glow, the green of the volcano's smoke
    for (const ex of [4, 11]) {
        put(p, ex, 6, hex('#c6ff4a'));
        put(glow, ex, 6, hex('#9cff2a'));
        put(p, ex, 7, hex('#7fd62a'));
        put(glow, ex, 7, hex('#4f9a10'));
    }
    area(ZOMBIE_UV.hair, (x, y, u, v) => (v < 0.75 || hash(x, y, 94) > 0.6 ? ramp(HAIR, hash(x, y, 95)) : skinAt(x, y)));
    area(ZOMBIE_UV.headSide, (x, y, u, v) => (v < 0.25 || (u > 0.6 && v < 0.6) ? ramp(HAIR, hash(x, y, 96)) : u < 0.3 && v > 0.4 && v < 0.6 ? shade(skinAt(x, y), 0.75) : skinAt(x, y)));
    area(ZOMBIE_UV.headTop, (x, y) => ramp(HAIR, hash(x, y, 97) * (hash(x >> 1, y >> 1, 98) > 0.8 ? 0.2 : 1)));
    // a funeral shirt: buttoned, torn, with a stain of earth
    const torn = (x: number, y: number) => vnoise(x, y, 3, 64, 99) > 0.72;
    area(ZOMBIE_UV.shirtFront, (x, y, u, v) => {
        if (torn(x, y)) return skinAt(x, y);
        let c = ramp(SHIRT, vnoise(x, y, 5, 64, 100) * 0.6 + hash(x, y, 101) * 0.4);
        if (Math.abs(u - 0.5) < 0.05) c = shade(c, 0.7);
        if (Math.abs(u - 0.5) < 0.05 && Math.floor(v * 24) % 6 === 2) c = hex('#a8a48e');
        if (v < 0.12 && Math.abs(u - 0.5) < 0.2) c = hex('#c9c3ad'); // collar
        if (vnoise(x, y, 6, 64, 102) > 0.7) c = mix(c, hex('#3a2e22'), 0.6);
        return c;
    });
    area(ZOMBIE_UV.shirtBack, (x, y) => (torn(x + 7, y) ? skinAt(x, y) : mix(ramp(SHIRT, vnoise(x, y, 5, 64, 103) * 0.6 + hash(x, y, 104) * 0.4), hex('#3a2e22'), vnoise(x, y, 7, 64, 105) > 0.6 ? 0.5 : 0)));
    area(ZOMBIE_UV.shirtSide, (x, y) => ramp(SHIRT, hash(x, y, 106) * 0.8));
    area(ZOMBIE_UV.pants, (x, y, u, v) => (v > 0.9 ? hex('#141210') : torn(x, y + 3) && v > 0.5 ? skinAt(x, y) : ramp(PANTS, vnoise(x, y, 4, 64, 107) * 0.5 + hash(x, y, 108) * 0.5)));
    area(ZOMBIE_UV.skin, (x, y, u, v) => (v > 0.85 ? shade(skinAt(x, y), 0.8) : (x + y) % 9 === 0 ? hex('#2d3a2a') : skinAt(x, y)));
    area(ZOMBIE_UV.sleeve, (x, y, u, v) => (v > 0.55 ? skinAt(x, y) : ramp(SHIRT, hash(x, y, 109))));
    area(ZOMBIE_UV.sole, () => hex('#0d0b0a'));
    area(ZOMBIE_UV.dark, () => hex('#161816'));
    return { p, glow };
};

// ---------------------------------------------------------------- the sky

/**
 * The sky all the way round (a panorama the 2D draws behind the 3D, scrolled by where the camera
 * looks, the old way): stars, the moon, and the Masaya volcano to the north with its glowing
 * crater, the cross on its rim and a plume of green smoke. `dawn` paints the same at sunrise.
 */
export const SKY_W = 1440;
export const SKY_H = 480;
/** The horizon's row in the panorama. */
export const SKY_HORIZON = 300;
/** Where the volcano and the moon are, as fractions of the way round (0 = north, clockwise). */
export const VOLCANO_AT = 0.0;
export const MOON_AT = 0.62;

export const paintSky = (dawn: boolean) => {
    const p = createPixels(SKY_W, SKY_H);
    const top = hex(dawn ? '#3a5a8c' : '#04060d');
    const mid = hex(dawn ? '#c9877a' : '#0d1626');
    const hor = hex(dawn ? '#ffcf8a' : '#1d2b3a');
    const sunAt = 0.27; // the east
    for (let y = 0; y < SKY_H; y++) {
        const t = y / SKY_HORIZON;
        const base = t < 0.6 ? mix(top, mid, t / 0.6) : mix(mid, hor, Math.min(1, (t - 0.6) / 0.4));
        for (let x = 0; x < SKY_W; x++) {
            // dithered bands, the console way
            const d = hash(x, y, 201) * 0.06 - 0.03;
            let c = shade(base, 1 + d);
            if (dawn) {
                const dx = Math.min(Math.abs(x / SKY_W - sunAt), 1 - Math.abs(x / SKY_W - sunAt)) * SKY_W;
                const near = Math.max(0, 1 - Math.hypot(dx, (y - SKY_HORIZON) * 1.6) / 420);
                c = mix(c, hex('#fff1c2'), near * near * 0.8);
            }
            put(p, x, y, c);
        }
    }
    if (!dawn) {
        // stars, a few brighter, a band of the milky way
        for (let k = 0; k < 900; k++) {
            const x = Math.floor(hash(k, 1, 202) * SKY_W);
            const band = Math.sin((x / SKY_W) * Math.PI * 2) * 60 + 120;
            const y = Math.floor(k % 3 === 0 ? band + (hash(k, 3, 202) - 0.5) * 60 : hash(k, 2, 202) * (SKY_HORIZON - 40));
            const b = hash(k, 4, 202);
            put(p, x, y, b > 0.95 ? hex('#ffffff') : b > 0.7 ? hex('#a9b8d8') : hex('#56627e'));
            if (b > 0.985) {
                put(p, x + 1, y, hex('#6d7da0'));
                put(p, x - 1, y, hex('#6d7da0'));
                put(p, x, y + 1, hex('#6d7da0'));
                put(p, x, y - 1, hex('#6d7da0'));
            }
        }
        // the moon, waning, with a halo
        const mx = Math.floor(MOON_AT * SKY_W);
        const my = 110;
        for (let y = my - 60; y < my + 60; y++)
            for (let x = mx - 60; x < mx + 60; x++) {
                const d = Math.hypot(x - mx, y - my);
                if (d < 17) {
                    const lit = Math.hypot(x - mx + 7, y - my + 3) < 17;
                    const crater = vnoise(x, y, 5, 64, 203) > 0.62;
                    if (lit) put(p, x, y, crater ? hex('#b8c0c8') : hex('#e8ecef'));
                    else put(p, x, y, hex('#1e2a3c'));
                } else if (d < 58) {
                    const c = get(p, x, y);
                    const k = Math.pow(1 - d / 58, 2) * 0.35;
                    if (hash(x, y, 204) < 0.85 || d < 40) put(p, x, y, mix(c, hex('#5a7090'), k));
                }
            }
    }
    // far hills all round, then the volcano to the north
    for (let x = 0; x < SKY_W; x++) {
        const u = x / SKY_W;
        const hill = SKY_HORIZON - 14 - Math.sin(u * 31) * 5 - Math.sin(u * 13 + 1) * 8 - vnoise(x, 0, 24, SKY_W, 205) * 10;
        const vd = Math.min(Math.abs(u - VOLCANO_AT), 1 - Math.abs(u - VOLCANO_AT)) * SKY_W;
        // a wide cone with a flat top: the Santiago crater
        const cone = vd < 30 ? SKY_HORIZON - 104 : SKY_HORIZON - 104 + (vd - 30) * 0.5 + vnoise(x, 0, 6, SKY_W, 206) * 6;
        const ridge = Math.min(hill, cone);
        for (let y = Math.max(0, Math.floor(ridge)); y < SKY_H; y++) {
            const far = cone <= hill;
            const depth = (y - ridge) / 60;
            const c = dawn ? mix(hex(far ? '#5a4a5a' : '#3a3444'), hex('#241e2a'), Math.min(1, depth)) : mix(hex(far ? '#121821' : '#0b1017'), hex('#05080c'), Math.min(1, depth));
            put(p, x, y, c);
        }
        // the lights of Masaya, low down between the hills
        if (!dawn && vd > 90 && hash(x, 7, 207) > 0.93) put(p, x, Math.floor(hill) + 4 + Math.floor(hash(x, 8, 207) * 6), hash(x, 9, 207) > 0.5 ? hex('#ffcf73') : hex('#ff9c3a'));
    }
    // the crater's glow, the cross of the rim, the plume of green smoke
    const vx = Math.floor(VOLCANO_AT * SKY_W);
    const vy = SKY_HORIZON - 104;
    const plume = (x: number, y: number, c: RGB, a: number) => {
        const xx = ((x % SKY_W) + SKY_W) % SKY_W;
        if (y < 0 || y >= SKY_H) return;
        put(p, xx, y, mix(get(p, xx, y), c, a));
    };
    for (let y = vy - 150; y < vy; y++) {
        const k = (vy - y) / 150;
        const cx = vx + Math.sin(k * 5) * 14 + k * k * 70;
        const w = 10 + k * 46;
        for (let x = Math.floor(cx - w); x < cx + w; x++) {
            const n = vnoise(x + 4000, y, 9, 4096, 208);
            const edge = 1 - Math.abs(x - cx) / w;
            if (n * edge > 0.22) plume(x, y, dawn ? hex('#8a9a7a') : hex('#3c8a2c'), Math.min(0.7, (n * edge - 0.22) * 2.2) * (1 - k * 0.6));
        }
    }
    for (let y = vy - 18; y < vy + 4; y++)
        for (let x = vx - 30; x < vx + 30; x++) {
            const d = Math.hypot((x - vx) * 0.8, (y - vy) * 2);
            if (d < 26) plume(x, y, dawn ? hex('#ff9c5a') : hex('#ff5a1c'), Math.pow(1 - d / 26, 1.5) * 0.9);
        }
    // the cross on the rim
    const crx = ((vx + 30) % SKY_W + SKY_W) % SKY_W;
    for (let y = vy - 12; y < vy + 1; y++) put(p, crx, y, hex('#05080c'));
    for (let x = crx - 3; x <= crx + 3; x++) put(p, x, vy - 9, hex('#05080c'));
    return p;
};

// ---------------------------------------------------------------- the HUD

export const paintCrosshair = () => {
    const p = createPixels(13, 13);
    const c = hex('#f2f2e8');
    const s = hex('#101010');
    for (const [x, y] of [[6, 0], [6, 1], [6, 2], [6, 10], [6, 11], [6, 12], [0, 6], [1, 6], [2, 6], [10, 6], [11, 6], [12, 6]] as const) put(p, x, y, c);
    put(p, 6, 6, hex('#c6ff4a'));
    for (const [x, y] of [[5, 0], [7, 0], [5, 12], [7, 12], [0, 5], [0, 7], [12, 5], [12, 7]] as const) put(p, x, y, s, 160);
    return p;
};

export const paintHeart = () => {
    const rows = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'];
    const p = createPixels(7, 6);
    rows.forEach((r, y) => [...r].forEach((ch, x) => ch === '#' && put(p, x, y, y === 0 || x === 0 ? hex('#ff8a8a') : hex('#e03131'))));
    return p;
};

/** A shotgun shell full of salt. */
export const paintShell = (empty: boolean) => {
    const p = createPixels(5, 11);
    rect(p, 0, 0, 5, 8, empty ? hex('#4a3438') : hex('#c92a2a'));
    rect(p, 1, 0, 1, 8, empty ? hex('#5a4448') : hex('#ff6b6b'));
    rect(p, 0, 8, 5, 3, empty ? hex('#5a5040') : hex('#d9a520'));
    rect(p, 1, 8, 1, 3, hex('#ffe08a'));
    if (!empty) rect(p, 1, 0, 3, 1, hex('#f8f8f0'));
    return p;
};

/** A soft round spot (vignette, glows), white, alpha falling to the edge. */
export const paintSpot = (size: number, power = 2) => {
    const p = createPixels(size, size);
    const r = size / 2;
    for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
            const d = Math.min(1, Math.hypot(x + 0.5 - r, y + 0.5 - r) / r);
            put(p, x, y, [255, 255, 255], Math.round(Math.pow(1 - d, power) * 255));
        }
    return p;
};

/** The red rim of the screen when they bite: clear in the middle, red at the edges. */
export const paintHurt = (w: number, h: number) => {
    const p = createPixels(w, h);
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const dx = Math.abs(x + 0.5 - w / 2) / (w / 2);
            const dy = Math.abs(y + 0.5 - h / 2) / (h / 2);
            const d = Math.max(0, Math.hypot(dx * 0.9, dy) - 0.55) / 0.6;
            const a = Math.min(1, d) * (0.85 + hash(x >> 1, y >> 1, 301) * 0.15);
            put(p, x, y, [150, 10, 10], Math.round(a * 230));
        }
    return p;
};

// ---------------------------------------------------------------- shapes

/**
 * A box with its own part of an atlas on each face (u0, v0, u1, v1 in the atlas' pixels), its
 * origin at `origin` (as a fraction of each side: `{ y: 1 }` hangs it from its top, for a limb).
 */
export const boxGeometry = (
    w: number,
    h: number,
    d: number,
    faces: { front: TUvRect; back: TUvRect; left: TUvRect; right: TUvRect; top: TUvRect; bottom: TUvRect },
    atlas: number,
    origin: { x?: number; y?: number; z?: number } = {},
): TGeometry => {
    const ox = (origin.x ?? 0.5) * w;
    const oy = (origin.y ?? 0.5) * h;
    const oz = (origin.z ?? 0.5) * d;
    const positions: number[] = [];
    const normals: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    type V = [number, number, number];
    const face = (c: V, u: V, v: V, n: V, r: TUvRect) => {
        const base = positions.length / 3;
        const corners: [number, number, number, number][] = [
            [-1, -1, r[0], r[3]],
            [1, -1, r[2], r[3]],
            [1, 1, r[2], r[1]],
            [-1, 1, r[0], r[1]],
        ];
        for (const [a, b, uu, vv] of corners) {
            positions.push(c[0] + u[0] * a + v[0] * b - ox, c[1] + u[1] * a + v[1] * b - oy, c[2] + u[2] * a + v[2] * b - oz);
            normals.push(...n);
            // a hair inside each pixel's edge, so the neighbours in the atlas never bleed in
            uvs.push((uu + (a < 0 ? 0.02 : -0.02)) / atlas, (vv + (b < 0 ? -0.02 : 0.02)) / atlas);
        }
        indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    };
    const hw = w / 2;
    const hh = h / 2;
    const hd = d / 2;
    face([hw, hh, d], [hw, 0, 0], [0, hh, 0], [0, 0, 1], faces.front);
    face([hw, hh, 0], [-hw, 0, 0], [0, hh, 0], [0, 0, -1], faces.back);
    face([w, hh, hd], [0, 0, -hd], [0, hh, 0], [1, 0, 0], faces.right);
    face([0, hh, hd], [0, 0, hd], [0, hh, 0], [-1, 0, 0], faces.left);
    face([hw, h, hd], [hw, 0, 0], [0, 0, -hd], [0, 1, 0], faces.top);
    face([hw, 0, hd], [hw, 0, 0], [0, 0, hd], [0, -1, 0], faces.bottom);
    return createGeometry({ positions, normals, uvs, indices });
};

/** The same box with one picture on every face. */
export const allFaces = (r: TUvRect) => ({ front: r, back: r, left: r, right: r, top: r, bottom: r });

/** One cross-section of a lofted shape: its height, half-widths and where its middle sits. */
export type TRing = { y: number; rx: number; rz: number; cx?: number; cz?: number };

/**
 * A rounded body part lofted through rings (a squarish ellipse each), like a sculpted limb: its
 * front half wears `front` of the atlas and its back half `back`, top to bottom along the rings.
 * More polygons than a box: `around` sides each half, with soft corners.
 */
export const loftGeometry = (rings: TRing[], front: TUvRect, back: TUvRect, cap: TUvRect, atlas: number, around = 5, squareness = 2.6): TGeometry => {
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];
    const y0 = rings[0]!.y;
    const y1 = rings[rings.length - 1]!.y;
    const at = (r: TRing, a: number) => {
        // a = 0 is the front (+z); a squarish ellipse: |cos|^(2/n)
        const c = Math.cos(a);
        const s = Math.sin(a);
        const k = 2 / squareness;
        return [(r.cx ?? 0) + r.rx * Math.sign(s) * Math.pow(Math.abs(s), k), (r.cz ?? 0) + r.rz * Math.sign(c) * Math.pow(Math.abs(c), k)] as const;
    };
    for (const [half, rect] of [[0, front], [1, back]] as const) {
        const base = positions.length / 3;
        for (let i = 0; i < rings.length; i++) {
            const r = rings[i]!;
            const v = rect[1] + ((y1 - r.y) / (y1 - y0 || 1)) * (rect[3] - rect[1]);
            for (let j = 0; j <= around; j++) {
                // the front half goes from the right side (+x) round to the left; the back from left to right
                const a = half === 0 ? Math.PI / 2 - (j / around) * Math.PI : -Math.PI / 2 - (j / around) * Math.PI;
                const [x, z] = at(r, a);
                positions.push(x, r.y, z);
                const u = rect[0] + (1 - j / around) * (rect[2] - rect[0]);
                uvs.push((u + (j === 0 ? -0.02 : j === around ? 0.02 : 0)) / atlas, Math.min(rect[3] - 0.02, Math.max(rect[1] + 0.02, v)) / atlas);
            }
        }
        const row = around + 1;
        for (let i = 0; i < rings.length - 1; i++)
            for (let j = 0; j < around; j++) {
                const a = base + i * row + j;
                const b = a + row;
                indices.push(a, b + 1, a + 1, a, b, b + 1);
            }
    }
    // caps, top and bottom
    for (const [r, up] of [[rings[0]!, false], [rings[rings.length - 1]!, true]] as const) {
        const centre = positions.length / 3;
        positions.push(r.cx ?? 0, r.y, r.cz ?? 0);
        uvs.push((cap[0] + cap[2]) / 2 / atlas, (cap[1] + cap[3]) / 2 / atlas);
        const n = around * 2;
        for (let j = 0; j < n; j++) {
            const [x, z] = at(r, (j / n) * Math.PI * 2);
            positions.push(x, r.y, z);
            uvs.push((cap[0] + 0.5) / atlas, (cap[1] + 0.5) / atlas);
        }
        for (let j = 0; j < n; j++) {
            const a = centre + 1 + j;
            const b = centre + 1 + ((j + 1) % n);
            if (up) indices.push(centre, a, b);
            else indices.push(centre, b, a);
        }
    }
    return createGeometry({ positions, uvs, indices });
};
