// Brújula del Corsario's lake: islands made from a seed, the mainland shore with Granada and its
// pier at the bottom, and the whole map painted once into one picture (a sea chart in pixels).
//
// The land is decided pixel by pixel (a smooth field plus fine noise), so the coast is round and
// the boat bumps exactly where the picture shows sand: `solido(x, y)` reads the same mask.
import { createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { clamp, rgb, rng } from './eco-icon';
import type { TRGB } from './eco-icon';
import { BRU } from './brujula-icon';

export const T = 8;
export const MW = 112;
export const MH = 84;
export const WORLD_W = MW * T;
export const WORLD_H = MH * T;

export type TTipo = 'isletas' | 'zapatera' | 'ometepe' | 'tormenta' | 'solentiname' | 'libre';

export type TIsla = {
    nombre: string;
    sub: string;
    tipo: TTipo;
    seed: number;
    cofres: number;
    pangas: number;
    tiburones: number;
    galeon: boolean;
    remolinos: number;
    tormenta: boolean;
    /** Seconds until the sun sets. */
    tiempo: number;
};

export const ISLAS: TIsla[] = [
    { nombre: 'Las Isletas', sub: 'Granada', tipo: 'isletas', seed: 11, cofres: 3, pangas: 0, tiburones: 0, galeon: false, remolinos: 0, tormenta: false, tiempo: 170 },
    { nombre: 'Isla Zapatera', sub: 'las piedras del corsario', tipo: 'zapatera', seed: 23, cofres: 4, pangas: 2, tiburones: 0, galeon: false, remolinos: 0, tormenta: false, tiempo: 180 },
    { nombre: 'Ometepe', sub: 'la isla de los dos volcanes', tipo: 'ometepe', seed: 37, cofres: 4, pangas: 2, tiburones: 3, galeon: false, remolinos: 0, tormenta: false, tiempo: 190 },
    { nombre: 'La tormenta', sub: 'noche en el Cocibolca', tipo: 'tormenta', seed: 41, cofres: 4, pangas: 2, tiburones: 2, galeon: false, remolinos: 3, tormenta: true, tiempo: 190 },
    { nombre: 'Solentiname', sub: 'el cofre del corsario', tipo: 'solentiname', seed: 59, cofres: 5, pangas: 3, tiburones: 2, galeon: true, remolinos: 0, tormenta: false, tiempo: 220 },
];

/** The open sea: a new lake every round, a little harder each time. */
export const islaLibre = (ronda: number, seed: number): TIsla => ({
    nombre: 'Mar libre',
    sub: 'ronda ' + ronda,
    tipo: 'libre',
    seed,
    cofres: Math.min(6, 3 + Math.floor(ronda / 2)),
    pangas: Math.min(4, Math.floor((ronda + 1) / 2)),
    tiburones: Math.min(4, Math.floor(ronda / 2)),
    galeon: ronda >= 4 && ronda % 2 === 0,
    remolinos: ronda >= 3 ? Math.min(3, ronda - 2) : 0,
    tormenta: ronda % 4 === 3,
    tiempo: 170 + Math.min(60, ronda * 6),
});

/** What a pixel of the world is. */
export const enum K {
    agua = 0,
    tierra = 1,
    roca = 2,
    muelle = 3,
    pueblo = 4,
}

export type TPunto = { x: number; y: number };

export type TLago = {
    /** One byte a pixel: K. */
    kind: Uint8Array;
    /** Pixels to the nearest land, for water (capped at 255). */
    hondo: Uint8Array;
    /** Tiles the boats can cross (for paths), and how far from the pier each is (-1 = unreachable). */
    nav: Uint8Array;
    dist: Int16Array;
    /** In pixels. */
    muelle: TPunto;
    cofres: TPunto[];
    monedas: TPunto[];
    barriles: TPunto[];
    pangas: TPunto[];
    tiburones: TPunto[];
    remolinos: TPunto[];
    galeon: TPunto | null;
    volcanes: { x: number; y: number; r: number }[];
    casas: TPunto[];
    palmas: TPunto[];
    nombres: { x: number; y: number; t: string }[];
    costa: Int16Array;
};

/** Smooth value noise, about 0 to 1. */
const ruido = (seed: number) => {
    const h = (x: number, y: number) => {
        let n = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0;
        n = Math.imul(n ^ (n >>> 13), 1274126177);
        return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
    };
    const s = (t: number) => t * t * (3 - 2 * t);
    return (x: number, y: number) => {
        const x0 = Math.floor(x), y0 = Math.floor(y);
        const fx = s(x - x0), fy = s(y - y0);
        const a = h(x0, y0), b = h(x0 + 1, y0), c = h(x0, y0 + 1), d = h(x0 + 1, y0 + 1);
        return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    };
};

type TBlob = { x: number; y: number; r: number; sx: number; sy: number };

export const crearLago = (isla: TIsla): TLago => {
    const R = rng(isla.seed * 7919 + 3);
    const between = (a: number, b: number) => a + R() * (b - a);
    const n1 = ruido(isla.seed * 13 + 1);
    const n2 = ruido(isla.seed * 17 + 5);
    const n3 = ruido(isla.seed * 19 + 9);
    const tipo: TTipo = isla.tipo === 'libre' ? (['isletas', 'zapatera', 'ometepe', 'solentiname'] as const)[Math.floor(R() * 4)]! : isla.tipo === 'tormenta' ? 'isletas' : isla.tipo;

    // the mainland: Granada's shore along the bottom, with the pier in the middle
    const costa = new Int16Array(WORLD_W);
    for (let x = 0; x < WORLD_W; x++) costa[x] = Math.round(WORLD_H - 46 - n1(x / 60, 0.5) * 26 - n2(x / 17, 3.1) * 7);
    const PX = Math.round(WORLD_W / 2);
    for (let x = PX - 60; x < PX + 60; x++) costa[x] = Math.round(costa[x]! * 0.25 + (WORLD_H - 52) * 0.75);
    const pierTop = WORLD_H - 52 - 30;
    const muelle = { x: PX, y: pierTop - 12 };

    // islands, as stretched blobs
    const blobs: TBlob[] = [];
    const lejosDelMuelle = (x: number, y: number, r: number) => Math.hypot(x - muelle.x, (y - muelle.y) * 1.2) > r * T + 70;
    const tryBlob = (x: number, y: number, r: number, sx = 1, sy = 1) => {
        if (!lejosDelMuelle(x, y, r)) return false;
        if (y + r * T * sy > WORLD_H - 110) return false;
        blobs.push({ x, y, r, sx, sy });
        return true;
    };
    const volcanes: { x: number; y: number; r: number }[] = [];
    const scatter = (n: number, rmin: number, rmax: number, area = { x0: 40, y0: 40, x1: WORLD_W - 40, y1: WORLD_H - 130 }) => {
        for (let i = 0, k = 0; i < n && k < n * 30; k++) {
            if (tryBlob(between(area.x0, area.x1), between(area.y0, area.y1), between(rmin, rmax), between(0.8, 1.3), between(0.8, 1.3))) i++;
        }
    };
    if (tipo === 'isletas') {
        // the Isletas cluster in the lower half, near Granada, plus a few out in the lake
        scatter(isla.tipo === 'tormenta' ? 24 : 30, 1.3, 3.6, { x0: 60, y0: WORLD_H * 0.35, x1: WORLD_W - 60, y1: WORLD_H - 140 });
        scatter(10, 1.5, 4.5);
    } else if (tipo === 'zapatera') {
        tryBlob(WORLD_W * between(0.4, 0.6), WORLD_H * 0.36, 13, 1.25, 0.9);
        scatter(4, 3, 5.5);
        scatter(10, 1.2, 2.4);
    } else if (tipo === 'ometepe') {
        const cx = WORLD_W * between(0.45, 0.55);
        const cy = WORLD_H * 0.36;
        const a = { x: cx - 64, y: cy - 10 };
        const b = { x: cx + 70, y: cy + 16 };
        tryBlob(a.x, a.y, 10.5);
        tryBlob(b.x, b.y, 8.5);
        tryBlob(cx, cy + 4, 6, 1.6, 0.7);
        volcanes.push({ x: a.x, y: a.y, r: 62 }, { x: b.x, y: b.y, r: 48 });
        scatter(5, 1.4, 3);
    } else {
        scatter(7, 4.5, 7.5);
        scatter(12, 1.3, 2.6);
    }

    // the land mask, pixel by pixel
    const kind = new Uint8Array(WORLD_W * WORLD_H);
    const field = (x: number, y: number) => {
        let f = -1;
        for (const b of blobs) {
            const dx = (x - b.x) / (b.r * T * b.sx);
            const dy = (y - b.y) / (b.r * T * b.sy);
            if (Math.abs(dx) > 1.8 || Math.abs(dy) > 1.8) continue;
            f = Math.max(f, 1 - Math.hypot(dx, dy));
        }
        return f;
    };
    for (let y = 0; y < WORLD_H; y++)
        for (let x = 0; x < WORLD_W; x++) {
            const i = y * WORLD_W + x;
            if (y >= costa[x]!) {
                kind[i] = y > costa[x]! + 14 ? K.pueblo : K.tierra;
                continue;
            }
            const f = field(x, y);
            if (f < -0.5) continue;
            const wob = (n1(x / 22, y / 22) - 0.5) * 0.5 + (n3(x / 6, y / 6) - 0.5) * 0.12;
            if (f + wob > 0) kind[i] = K.tierra;
        }
    // rocks: little clusters out in the water
    const rocas = tipo === 'zapatera' ? 16 : tipo === 'solentiname' ? 12 : isla.tipo === 'tormenta' ? 14 : 7;
    for (let i = 0, k = 0; i < rocas && k < 400; k++) {
        const x = between(30, WORLD_W - 30), y = between(30, WORLD_H - 140);
        if (Math.hypot(x - muelle.x, y - muelle.y) < 90) continue;
        i++;
        const n = 1 + Math.floor(R() * 3);
        for (let j = 0; j < n; j++) {
            const rx = x + between(-8, 8), ry = y + between(-6, 6), rr = between(2.5, 4.5);
            for (let yy = Math.floor(ry - rr); yy <= ry + rr; yy++)
                for (let xx = Math.floor(rx - rr); xx <= rx + rr; xx++) {
                    if (xx < 0 || yy < 0 || xx >= WORLD_W || yy >= WORLD_H) continue;
                    if (Math.hypot(xx - rx, (yy - ry) * 1.2) <= rr && kind[yy * WORLD_W + xx] === K.agua) kind[yy * WORLD_W + xx] = K.roca;
                }
        }
    }
    // the pier
    for (let y = pierTop; y < WORLD_H - 40; y++) for (let x = PX - 3; x <= PX + 3; x++) if (kind[y * WORLD_W + x] === K.agua || y < costa[x]! + 4) kind[y * WORLD_W + x] = K.muelle;
    // keep the water round the pier clear
    for (let y = muelle.y - 24; y < pierTop; y++) for (let x = muelle.x - 30; x < muelle.x + 30; x++) if (kind[y * WORLD_W + x] !== K.muelle) kind[y * WORLD_W + x] = K.agua;

    // how far each water pixel is from land (two-pass chamfer, in pixels)
    const hondo = new Uint8Array(WORLD_W * WORLD_H);
    const big = 255;
    for (let i = 0; i < kind.length; i++) hondo[i] = kind[i] === K.agua ? big : 0;
    for (let y = 0; y < WORLD_H; y++)
        for (let x = 0; x < WORLD_W; x++) {
            const i = y * WORLD_W + x;
            if (!hondo[i]) continue;
            let v = hondo[i]!;
            if (x > 0) v = Math.min(v, hondo[i - 1]! + 1);
            if (y > 0) v = Math.min(v, hondo[i - WORLD_W]! + 1);
            if (x > 0 && y > 0) v = Math.min(v, hondo[i - WORLD_W - 1]! + 1);
            if (x < WORLD_W - 1 && y > 0) v = Math.min(v, hondo[i - WORLD_W + 1]! + 1);
            hondo[i] = v;
        }
    for (let y = WORLD_H - 1; y >= 0; y--)
        for (let x = WORLD_W - 1; x >= 0; x--) {
            const i = y * WORLD_W + x;
            if (!hondo[i]) continue;
            let v = hondo[i]!;
            if (x < WORLD_W - 1) v = Math.min(v, hondo[i + 1]! + 1);
            if (y < WORLD_H - 1) v = Math.min(v, hondo[i + WORLD_W]! + 1);
            if (x < WORLD_W - 1 && y < WORLD_H - 1) v = Math.min(v, hondo[i + WORLD_W + 1]! + 1);
            if (x > 0 && y < WORLD_H - 1) v = Math.min(v, hondo[i + WORLD_W - 1]! + 1);
            hondo[i] = v;
        }

    // tiles the boats can sail: open water at the tile's middle, not hugging the coast
    const nav = new Uint8Array(MW * MH);
    for (let ty = 0; ty < MH; ty++)
        for (let tx = 0; tx < MW; tx++) {
            const h = hondo[(ty * T + 4) * WORLD_W + tx * T + 4]!;
            nav[ty * MW + tx] = h >= 7 && tx > 0 && ty > 0 && tx < MW - 1 ? 1 : 0;
        }
    const dist = new Int16Array(MW * MH).fill(-1);
    const start = Math.floor(muelle.y / T) * MW + Math.floor(muelle.x / T);
    nav[start] = 1;
    const q = [start];
    dist[start] = 0;
    for (let h = 0; h < q.length; h++) {
        const c = q[h]!;
        const cx = c % MW, cy = (c / MW) | 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
            const nx = cx + dx, ny = cy + dy;
            if (nx < 0 || ny < 0 || nx >= MW || ny >= MH) continue;
            const ni = ny * MW + nx;
            if (!nav[ni] || dist[ni]! >= 0) continue;
            dist[ni] = dist[c]! + 1;
            q.push(ni);
        }
    }
    const reach = q.slice(1);
    const centro = (i: number): TPunto => ({ x: (i % MW) * T + T / 2, y: ((i / MW) | 0) * T + T / 2 });
    const hondoEn = (p: TPunto) => hondo[Math.round(p.y) * WORLD_W + Math.round(p.x)]!;
    const shuffled = reach.slice().sort(() => R() - 0.5);

    const elegir = (n: number, ok: (p: TPunto) => boolean, gap: number, also: TPunto[] = []) => {
        const out: TPunto[] = [];
        for (let relax = 0; relax < 4 && out.length < n; relax++)
            for (const i of shuffled) {
                if (out.length >= n) break;
                const p = centro(i);
                if (!ok(p)) continue;
                const g = gap * (1 - relax * 0.25);
                if ([...out, ...also].some((o) => Math.hypot(o.x - p.x, o.y - p.y) < g)) continue;
                out.push(p);
            }
        return out;
    };
    const lejos = (p: TPunto, d: number) => Math.hypot(p.x - muelle.x, p.y - muelle.y) > d;
    // treasure hides close to the islands, far from the pier
    const cofres = elegir(isla.cofres, (p) => lejos(p, 200) && hondoEn(p) < 28, 150);
    const monedas = elegir(34, (p) => lejos(p, 60), 36, cofres);
    const barriles = elegir(3, (p) => lejos(p, 140), 200, [...cofres]);
    const pangas = elegir(isla.pangas, (p) => lejos(p, 230) && hondoEn(p) > 14, 120, cofres);
    const tiburones = elegir(isla.tiburones, (p) => lejos(p, 200) && hondoEn(p) > 22, 130, cofres);
    const remolinos = elegir(isla.remolinos, (p) => lejos(p, 180) && hondoEn(p) > 26, 160, [...cofres, ...barriles]);
    const galeon = isla.galeon ? (elegir(1, (p) => lejos(p, 320) && hondoEn(p) > 30, 0, cofres)[0] ?? null) : null;

    // what's drawn on the land
    const casas: TPunto[] = [];
    const palmas: TPunto[] = [];
    const R2 = rng(isla.seed * 31 + 7);
    for (const b of blobs) {
        if (kind[Math.round(b.y) * WORLD_W + Math.round(b.x)] === K.tierra && b.r >= 1.8 && (tipo === 'isletas' || R2() < 0.5) && !volcanes.some((v) => Math.hypot(v.x - b.x, v.y - b.y) < v.r)) casas.push({ x: b.x, y: b.y });
    }
    for (let k = 0; k < 2600; k++) {
        const x = Math.floor(R2() * WORLD_W), y = Math.floor(R2() * (WORLD_H - 60));
        if (kind[y * WORLD_W + x] !== K.tierra || y >= costa[x]! - 2) continue;
        // inland a little, away from houses and volcano tops
        let inland = true;
        for (const [dx, dy] of [[4, 0], [-4, 0], [0, 4], [0, -4]]) if (kind[(y + dy) * WORLD_W + x + dx] !== K.tierra) inland = false;
        if (!inland) continue;
        if (casas.some((c) => Math.abs(c.x - x) < 7 && Math.abs(c.y - y) < 7)) continue;
        if (volcanes.some((v) => Math.hypot(v.x - x, v.y - y) < v.r * 0.55)) continue;
        if (palmas.some((c) => Math.abs(c.x - x) < 6 && Math.abs(c.y - y) < 6)) continue;
        palmas.push({ x, y });
    }
    // the mainland's own palms, along the shore
    for (let x = 12; x < WORLD_W; x += 14 + Math.floor(R2() * 10)) if (Math.abs(x - PX) > 40) palmas.push({ x, y: costa[x]! + 6 + Math.floor(R2() * 5) });

    const nombres: { x: number; y: number; t: string }[] = [{ x: PX + 78, y: WORLD_H - 22, t: 'Granada' }];
    const mayor = blobs.slice().sort((a, b) => b.r - a.r)[0];
    if (tipo === 'zapatera' && mayor) nombres.push({ x: mayor.x, y: mayor.y + mayor.r * T * mayor.sy + 14, t: 'Isla Zapatera' });
    if (tipo === 'ometepe' && volcanes.length === 2) nombres.push({ x: volcanes[0]!.x, y: volcanes[0]!.y + 92, t: 'Concepción' }, { x: volcanes[1]!.x, y: volcanes[1]!.y + 76, t: 'Maderas' });
    if (tipo === 'isletas') nombres.push({ x: WORLD_W * 0.5, y: WORLD_H * 0.3, t: 'Las Isletas' });
    if (tipo === 'solentiname') nombres.push({ x: WORLD_W * 0.5, y: 34, t: 'Archipiélago de Solentiname' });

    return { kind, hondo, nav, dist, muelle, cofres, monedas, barriles, pangas, tiburones, remolinos, galeon, volcanes, casas, palmas, nombres, costa };
};

/** Whether a world point is land, rock, pier or outside the lake. */
export const solido = (lago: TLago, x: number, y: number) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    if (ix < 2 || iy < 2 || ix >= WORLD_W - 2 || iy >= WORLD_H - 2) return true;
    return lago.kind[iy * WORLD_W + ix] !== K.agua;
};

/** How shallow the water is under a point: 1 on the sandbanks right by the shore, 0 out in the lake. */
export const bajo = (lago: TLago, x: number, y: number) => {
    const ix = Math.floor(x), iy = Math.floor(y);
    if (ix < 0 || iy < 0 || ix >= WORLD_W || iy >= WORLD_H) return 0;
    const h = lago.hondo[iy * WORLD_W + ix]!;
    return h === 0 ? 1 : clamp((9 - h) / 6);
};

// ---------- painting ----------

const mix = (a: TRGB, b: TRGB, t: number): TRGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const C = Object.fromEntries(Object.entries(BRU).map(([k, v]) => [k, rgb(v)])) as Record<keyof typeof BRU, TRGB>;
/** A Bayer 4x4 matrix, for the dithered bands between colours. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
const dith = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)]!;

/**
 * The whole lake in one picture. Water is a little see-through, so the moving waves drawn under it
 * show; land is solid. `noche` darkens it all for the storm.
 */
export const pintarLago = (lago: TLago, seed: number, noche: boolean): TPixels => {
    const p = createPixels(WORLD_W, WORLD_H);
    const d = p.data;
    const nz = ruido(seed * 23 + 11);
    const nz2 = ruido(seed * 29 + 3);
    const { kind, hondo, costa } = lago;
    const landDist = new Uint8Array(WORLD_W * WORLD_H);
    // how far into the land each land pixel is (for the beach), a short chamfer
    for (let i = 0; i < kind.length; i++) landDist[i] = kind[i] === K.agua ? 0 : 20;
    for (let pass = 0; pass < 2; pass++) {
        const fwd = pass === 0;
        for (let yy = 0; yy < WORLD_H; yy++) {
            const y = fwd ? yy : WORLD_H - 1 - yy;
            for (let xx = 0; xx < WORLD_W; xx++) {
                const x = fwd ? xx : WORLD_W - 1 - xx;
                const i = y * WORLD_W + x;
                if (!landDist[i]) continue;
                const s = fwd ? -1 : 1;
                let v = landDist[i]!;
                if (x + s >= 0 && x + s < WORLD_W) v = Math.min(v, landDist[i + s]! + 1);
                if (y + s >= 0 && y + s < WORLD_H) v = Math.min(v, landDist[i + s * WORLD_W]! + 1);
                landDist[i] = v;
            }
        }
    }
    const put = (i: number, c: TRGB, a = 255) => {
        d[i * 4] = c[0];
        d[i * 4 + 1] = c[1];
        d[i * 4 + 2] = c[2];
        d[i * 4 + 3] = a;
    };
    for (let y = 0; y < WORLD_H; y++)
        for (let x = 0; x < WORLD_W; x++) {
            const i = y * WORLD_W + x;
            const k = kind[i]!;
            const t = dith(x, y);
            if (k === K.agua) {
                const h = hondo[i]!;
                const blot = nz(x / 40, y / 40) * 0.6 + nz2(x / 11, y / 11) * 0.4;
                let c: TRGB;
                let a = 222;
                if (h <= 1) {
                    c = C.foam;
                    a = 240;
                } else if (h <= 7) c = (h - 2) / 6 > t * 0.9 + 0.1 ? C.shallow : C.shallow2;
                else if (h <= 13) c = (h - 7) / 6 > t ? C.water : C.shallow;
                else {
                    const deep = clamp((h - 16) / 70 + (blot - 0.5) * 0.35);
                    c = deep > t * 0.5 + 0.5 ? C.deep : deep > t * 0.5 ? C.sea : (h - 13) / 8 > t ? C.sea : C.water;
                    a = 205;
                }
                // the chart's grid
                if (h > 6 && (x % 64 === 0 || y % 64 === 0)) c = mix(c, C.chart, 0.22);
                put(i, c, a);
            } else if (k === K.roca) {
                const top = kind[i - WORLD_W] === K.agua;
                put(i, top ? C.rock : (x + y) % 5 === 0 ? C.rock2 : mix(C.rock, C.rock2, 0.45));
            } else if (k === K.muelle) {
                const plank = y % 3 === 0;
                const edge = kind[i - 1] !== K.muelle || kind[i + 1] !== K.muelle;
                put(i, edge ? C.wood2 : plank ? mix(C.wood, C.wood2, 0.5) : C.wood);
            } else {
                const ld = landDist[i]!;
                const n = nz(x / 9, y / 9);
                let c: TRGB;
                if (ld <= 4 + n * 2) c = ld <= 1 ? C.sand2 : C.sand;
                else if (ld <= 6 + n * 2) c = t < 0.5 ? C.sand : C.grass;
                else c = n + t * 0.35 > 0.78 ? C.jungle : n + t * 0.25 > 0.45 ? C.grass2 : C.grass;
                if (k === K.pueblo) c = mix(C.grass2, C.sand, 0.35);
                put(i, c);
            }
        }

    const px = (x: number, y: number, c: TRGB | string, a = 1) => {
        x = Math.round(x);
        y = Math.round(y);
        if (x < 0 || y < 0 || x >= WORLD_W || y >= WORLD_H) return;
        const col = typeof c === 'string' ? rgb(c) : c;
        const i = (y * WORLD_W + x) * 4;
        for (let k = 0; k < 3; k++) d[i + k] = Math.round(d[i + k]! * (1 - a) + col[k]! * a);
        d[i + 3] = Math.max(d[i + 3]!, Math.round(a * 255));
    };
    const box = (x: number, y: number, w: number, h: number, c: TRGB | string, a = 1) => {
        for (let j = 0; j < h; j++) for (let k = 0; k < w; k++) px(x + k, y + j, c, a);
    };

    // volcanoes: brown rings up to a grey top and a crater
    for (const v of lago.volcanes) {
        for (let y = Math.floor(v.y - v.r); y <= v.y + v.r; y++)
            for (let x = Math.floor(v.x - v.r); x <= v.x + v.r; x++) {
                if (x < 0 || y < 0 || x >= WORLD_W || y >= WORLD_H || kind[y * WORLD_W + x] !== K.tierra) continue;
                const r = Math.hypot(x - v.x, y - v.y) / v.r + (nz(x / 5, y / 5) - 0.5) * 0.12;
                if (r > 1) continue;
                const t = dith(x, y);
                const lit = (x - v.x) * -0.6 + (y - v.y) * -0.8 > 0;
                let c: TRGB =
                    r > 0.75 ? (r - 0.75) / 0.25 > t ? C.grass2 : C.jungle
                    : r > 0.45 ? (lit ? [150, 110, 80] : [112, 80, 62])
                    : r > 0.16 ? (lit ? [176, 170, 168] : [128, 124, 132])
                    : r > 0.1 ? [80, 70, 76]
                    : [176, 64, 40];
                if (r > 0.16 && r < 0.75 && Math.floor(Math.atan2(y - v.y, x - v.x) * 9 + r * 3) % 3 === 0) c = mix(c, C.ink, 0.25);
                px(x, y, c);
            }
    }
    // the town on the mainland: streets and coloured roofs, and the yellow cathedral by the pier
    const PX = Math.round(WORLD_W / 2);
    const R = rng(seed * 41 + 1);
    const roofs: TRGB[] = [C.roof, C.roof2, [255, 196, 92], [126, 200, 220], [196, 132, 230], C.wall];
    for (let by = WORLD_H - 32; by < WORLD_H; by += 14)
        for (let bx = 4 + ((by / 14) % 2) * 7; bx < WORLD_W - 4; bx += 13) {
            if (Math.abs(bx + 5 - PX) < 16) continue;
            if (bx > PX - 70 && bx < PX - 30 && by < WORLD_H - 14) continue;
            const ok = [0, 9].every((dx) => [0, 8].every((dy) => kind[(by + dy) * WORLD_W + bx + dx] === K.pueblo));
            if (!ok) continue;
            const c = roofs[Math.floor(R() * roofs.length)]!;
            box(bx, by + 1, 10, 9, C.ink, 0.4);
            box(bx, by, 10, 8, c);
            box(bx, by + 3, 10, 1, mix(c, C.ink, 0.35));
            box(bx, by, 10, 1, mix(c, [255, 255, 255], 0.3));
        }
    // the cathedral
    const cx = PX - 50;
    const cy = WORLD_H - 30;
    box(cx - 12, cy - 2, 26, 26, C.ink, 0.4);
    box(cx - 13, cy - 4, 26, 26, C.yellow);
    box(cx - 13, cy - 4, 26, 2, [255, 240, 170]);
    for (const [dx, dy, r] of [[-9, 0, 3], [9, 0, 3], [0, 9, 5]] as const)
        for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r) px(cx + dx + x, cy + dy + y, x + y < -r * 0.5 ? [255, 120, 110] : [214, 60, 64]);
    px(cx, cy + 4, C.gold);
    // the pier's posts and a red lamp at its end
    for (let y = WORLD_H - 82; y < WORLD_H - 46; y += 6) {
        px(PX - 4, y, C.wood2);
        px(PX + 4, y, C.wood2);
    }
    box(PX - 1, WORLD_H - 83, 3, 3, C.coral);

    // houses on the islets, palms everywhere
    for (const h of lago.casas) {
        const c = roofs[Math.floor(R() * 4)]!;
        box(h.x - 4, h.y - 2, 9, 7, C.ink, 0.35);
        box(h.x - 5, h.y - 4, 9, 7, c);
        box(h.x - 5, h.y - 1, 9, 1, mix(c, C.ink, 0.35));
        box(h.x - 5, h.y - 4, 9, 1, mix(c, [255, 255, 255], 0.35));
        // a little dock and a boat
        box(h.x + 4, h.y + 2, 6, 2, C.wood);
    }
    for (const pl of lago.palmas) {
        // shadow, then the crown as a star of fronds
        for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2 + (pl.x % 7);
            for (let r = 0; r < 4; r++) px(pl.x + 2 + Math.cos(a) * r, pl.y + 2 + Math.sin(a) * r, C.ink, 0.25);
        }
        for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2 + (pl.x % 7);
            for (let r = 0; r < 4; r++) px(pl.x + Math.cos(a) * r, pl.y + Math.sin(a) * r, r > 2 ? C.grass : C.jungle);
        }
        px(pl.x, pl.y, [120, 84, 40]);
    }
    // the shore line of the mainland gets a foam edge already (it's water-side); a road along it
    for (let x = 0; x < WORLD_W; x++) {
        const y = costa[x]! + 13;
        if (kind[y * WORLD_W + x] === K.tierra || kind[y * WORLD_W + x] === K.pueblo) px(x, y, mix(C.sand, C.sand2, 0.5), 0.8);
    }

    if (noche) {
        for (let i = 0; i < d.length; i += 4) {
            const g = (d[i]! * 0.3 + d[i + 1]! * 0.5 + d[i + 2]! * 0.2) / 255;
            d[i] = Math.round(d[i]! * 0.34 + g * 18);
            d[i + 1] = Math.round(d[i + 1]! * 0.4 + g * 30);
            d[i + 2] = Math.round(d[i + 2]! * 0.52 + g * 58);
        }
    }
    return p;
};

/** The small chart in the corner: one pixel for every 2 x 2 tiles. */
export const pintarCarta = (lago: TLago, noche: boolean): TPixels => {
    const w = MW / 2, h = MH / 2;
    const p = createPixels(w, h);
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            let land = 0;
            let rock = 0;
            for (let j = 0; j < 4; j++)
                for (let i = 0; i < 4; i++) {
                    const k = lago.kind[(y * 16 + j * 4 + 2) * WORLD_W + x * 16 + i * 4 + 2]!;
                    if (k === K.roca) rock++;
                    else if (k !== K.agua) land++;
                }
            const c: TRGB = land >= 6 ? (noche ? [70, 110, 90] : C.sand) : land >= 2 || rock >= 2 ? (noche ? [60, 100, 110] : C.shallow) : noche ? [18, 40, 70] : C.deep;
            const o = (y * w + x) * 4;
            p.data[o] = c[0];
            p.data[o + 1] = c[1];
            p.data[o + 2] = c[2];
            p.data[o + 3] = 235;
        }
    return p;
};

/** The waves under the water: soft light strokes on a tile that repeats. */
export const pintarOlas = (noche: boolean): TPixels => {
    const S = 64;
    const p = createPixels(S, S);
    const base: TRGB = noche ? [10, 22, 44] : C.deep;
    const hi: TRGB = noche ? [60, 90, 130] : [140, 214, 240];
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const w = Math.sin((x / S) * Math.PI * 4 + Math.sin((y / S) * Math.PI * 2) * 1.5) * 0.5 + 0.5;
            const band = Math.abs(((y + w * 6) % 16) - 8) < 1 ? 1 : 0;
            const c = band ? hi : base;
            const o = (y * S + x) * 4;
            p.data[o] = c[0];
            p.data[o + 1] = c[1];
            p.data[o + 2] = c[2];
            p.data[o + 3] = 255;
        }
    return p;
};
