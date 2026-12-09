// Pixel art for Jocotes en Raya: a board carved in Masaya mahogany, glossy pieces (red jocotes and
// golden nancites), the market at dusk behind it with the volcano smoking, and the faces of the
// rivals from the market.
import { createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';

type TRGB = [number, number, number];
const rgb = (hex: string): TRGB => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as TRGB;
const lerp = (a: TRGB, b: TRGB, t: number): TRGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/** Paints a pixel over what's there, with alpha 0 to 1. */
const put = (p: TPixels, x: number, y: number, c: TRGB, a = 1) => {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= p.width || y >= p.height || a <= 0) return;
    const i = (y * p.width + x) * 4;
    const d = p.data;
    const da = d[i + 3]! / 255;
    const oa = a + da * (1 - a);
    if (oa <= 0) return;
    for (let k = 0; k < 3; k++) d[i + k] = Math.round((c[k]! * a + d[i + k]! * da * (1 - a)) / oa);
    d[i + 3] = Math.round(oa * 255);
};
const rect = (p: TPixels, x: number, y: number, w: number, h: number, c: TRGB, a = 1) => {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(p, x + i, y + j, c, a);
};
const disc = (p: TPixels, cx: number, cy: number, r: number, c: TRGB, a = 1) => {
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++)
        for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
            const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
            if (d < r + 0.5) put(p, x, y, c, a * clamp(r + 0.5 - d));
        }
};
/** Clears a round hole (with a soft edge). */
const cut = (p: TPixels, cx: number, cy: number, r: number) => {
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++)
        for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
            if (x < 0 || y < 0 || x >= p.width || y >= p.height) continue;
            const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
            const k = clamp(d - r + 0.5);
            const i = (y * p.width + x) * 4 + 3;
            p.data[i] = Math.round(p.data[i]! * k);
        }
};
const rng = (seed: number) => {
    let s = seed >>> 0 || 1;
    return () => {
        s ^= s << 13;
        s ^= s >>> 17;
        s ^= s << 5;
        return (s >>> 0) / 4294967296;
    };
};

export const RAYA = {
    ink: '#120c18',
    cream: '#fff1dc',
    gold: '#ffc83d',
    red: '#ff4d6d',
    redDark: '#a3122f',
    nance: '#ffcf33',
    mint: '#7ef0c0',
    sky: '#7fd1ff',
    wood: '#7a3a1c',
    dusk: '#2a1840',
};

// ---------- the pieces ----------

const PIECES = {
    1: { base: '#d81f3f', light: '#ff8a96', dark: '#6e0a1f', rim: '#9c1230' },
    2: { base: '#f5b316', light: '#fff4a8', dark: '#8a5300', rim: '#c27f0a' },
};

/** A piece, R pixels across the radius: a domed disc with a lip, a groove and a shine. */
export const drawPiece = (who: 1 | 2, R: number): TPixels => {
    const S = R * 2 + 2;
    const p = createPixels(S, S);
    const K = PIECES[who];
    const base = rgb(K.base);
    const light = rgb(K.light);
    const dark = rgb(K.dark);
    const rim = rgb(K.rim);
    const c = S / 2;
    const L = [-0.5, -0.65, 0.58]; // light from the top left
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const dx = (x + 0.5 - c) / R;
            const dy = (y + 0.5 - c) / R;
            const d = Math.hypot(dx, dy);
            if (d > 1 + 0.5 / R) continue;
            const edge = clamp((1 - d) * R + 0.5);
            // a low dome, a raised lip at the edge and a groove inside it
            let nz = Math.sqrt(Math.max(0.05, 1 - d * d * 0.55));
            let nx = dx * 0.55;
            let ny = dy * 0.55;
            const lip = d > 0.8;
            const groove = d > 0.66 && d < 0.74;
            if (lip) {
                nx = dx * 1.4;
                ny = dy * 1.4;
                nz = 0.5;
            }
            if (groove) {
                nx = -dx * 0.9;
                ny = -dy * 0.9;
            }
            const n = Math.hypot(nx, ny, nz);
            const lam = clamp((nx * L[0]! + ny * L[1]! + nz * L[2]!) / n);
            let col: TRGB = lam > 0.6 ? lerp(base, light, (lam - 0.6) / 0.4 * 0.75) : lerp(dark, base, lam / 0.6);
            if (lip) col = lerp(col, rim, 0.25);
            if (d > 0.95) col = lerp(col, dark, 0.6);
            put(p, x, y, col, edge);
        }
    // the shine
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const dx = (x + 0.5 - (c - R * 0.36)) / (R * 0.32);
            const dy = (y + 0.5 - (c - R * 0.42)) / (R * 0.17);
            const d = dx * dx + dy * dy;
            if (d < 1) put(p, x, y, [255, 255, 255], 0.55 * (1 - d));
        }
    put(p, c + R * 0.45, c + R * 0.5, [255, 255, 255], 0.35);
    // what's in the middle: a jocote's little stem and leaf, or a nancite's star
    const u = R / 12;
    if (who === 1) {
        const stem = rgb('#5a2a10');
        rect(p, c - u, c - 3 * u, Math.max(1, 2 * u), 3 * u, stem);
        const leaf = rgb('#46c25a');
        for (let k = 0; k < 5 * u; k++) {
            const w = Math.sin((k / (5 * u)) * Math.PI) * 1.6 * u;
            for (let j = -w; j <= w; j++) put(p, c + u + k, c - 2.5 * u - k * 0.45 + j, leaf, 0.95);
        }
        put(p, c + 2 * u, c - 3 * u, rgb('#a6f0a0'), 0.8);
    } else {
        const star = rgb('#7a4a00');
        for (let k = 0; k < 5; k++) {
            const a = -Math.PI / 2 + (k / 5) * Math.PI * 2;
            for (let t = 0; t <= 2.6 * u; t += 0.5) put(p, c + Math.cos(a) * t, c + Math.sin(a) * t, star, 0.85);
        }
        disc(p, c, c, Math.max(1, u * 0.9), rgb('#5a3200'));
    }
    return p;
};

/** A soft round glow, for additive sprites. */
export const drawGlow = (r: number): TPixels => {
    const S = r * 2;
    const p = createPixels(S, S);
    for (let y = 0; y < S; y++)
        for (let x = 0; x < S; x++) {
            const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r;
            if (d < 1) put(p, x, y, [255, 255, 255], Math.pow(1 - d, 2));
        }
    return p;
};

export const drawSpark = (): TPixels => {
    const p = createPixels(7, 7);
    const w: TRGB = [255, 255, 255];
    for (let i = 0; i < 7; i++) {
        const a = 1 - Math.abs(i - 3) / 4;
        put(p, i, 3, w, a);
        put(p, 3, i, w, a);
    }
    return p;
};
export const drawDot = (): TPixels => createPixels(2, 2, '#ffffff');
export const drawConfetti = (): TPixels => createPixels(3, 2, '#ffffff');

// ---------- the board ----------

export type TBoardLook = { cell: number; margin: number; width: number; height: number; feet: number };
export const boardLook = (cell: number): TBoardLook => {
    const margin = Math.round(cell * 0.3);
    return { cell, margin, width: cell * 7 + margin * 2, height: cell * 6 + margin * 2, feet: Math.round(cell * 0.45) };
};

/** The mahogany board with its 42 holes (cut through), a carved trim and two feet. */
export const drawBoard = (L: TBoardLook, holeR: number): TPixels => {
    const { cell, margin, width, height, feet } = L;
    const p = createPixels(width + 16, height + feet);
    const ox = 8;
    const r = rng(77);
    const woodA = rgb('#8a4421');
    const woodB = rgb('#5e2a12');
    const woodC = rgb('#a65a2c');
    // the feet: wide blocks on both sides, set into the ground
    for (const fx of [0, width + 16 - 22]) {
        for (let y = height - 10; y < height + feet; y++)
            for (let x = 0; x < 22; x++) {
                const k = (x / 22) * 0.6 + 0.3;
                put(p, fx + x, y, lerp(woodB, woodA, k));
            }
        rect(p, fx, height + feet - 2, 22, 2, rgb('#3a160a'));
        rect(p, fx, height - 10, 22, 1, woodC);
    }
    // the face of the board: grain running across, with knots
    const grain: number[] = [];
    for (let y = 0; y < height; y++) grain.push(Math.sin(y * 0.9 + r() * 2) * 0.5 + Math.sin(y * 0.23) * 0.5);
    const knots = Array.from({ length: 5 }, () => ({ x: r() * width, y: r() * height, s: 3 + r() * 5 }));
    for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
            let w = grain[y]! * 0.5 + Math.sin(x * 0.05 + y * 0.31 + Math.sin(x * 0.02) * 3) * 0.25;
            for (const k of knots) {
                const d = Math.hypot((x - k.x) / 2, y - k.y);
                if (d < k.s * 2) w += Math.sin(d * 1.6) * 0.35 * (1 - d / (k.s * 2));
            }
            let col = lerp(woodB, woodA, clamp(0.55 + w * 0.4));
            // the bevel: light on the top and left edges, dark on the others
            const edge = Math.min(x, y, width - 1 - x, height - 1 - y);
            if (edge < 3) {
                const lit = x < 3 || y < 3 ? (x < y ? x : y) === edge : false;
                col = lerp(col, lit ? woodC : rgb('#3a160a'), 0.6 - edge * 0.15);
            }
            put(p, ox + x, y, col);
        }
    // carved trim: little diamonds along the top and bottom rails
    const trim = rgb('#d9904a');
    for (const ty of [Math.round(margin / 2), height - Math.round(margin / 2) - 1])
        for (let x = margin; x < width - margin; x += 8) {
            put(p, ox + x + 2, ty - 1, trim, 0.6);
            put(p, ox + x + 1, ty, trim, 0.6);
            put(p, ox + x + 3, ty, trim, 0.6);
            put(p, ox + x + 2, ty + 1, trim, 0.6);
            put(p, ox + x + 2, ty, rgb('#3a160a'), 0.5);
        }
    // the holes: a dark lip inside on the top-left (the hole's wall in shadow), a lit rim below
    for (let c = 0; c < 7; c++)
        for (let row = 0; row < 6; row++) {
            const cx = ox + margin + c * cell + cell / 2;
            const cy = margin + row * cell + cell / 2;
            for (let y = Math.floor(cy - holeR - 3); y <= cy + holeR + 3; y++)
                for (let x = Math.floor(cx - holeR - 3); x <= cx + holeR + 3; x++) {
                    const dx = x + 0.5 - cx;
                    const dy = y + 0.5 - cy;
                    const d = Math.hypot(dx, dy);
                    if (d < holeR || d > holeR + 2.5) continue;
                    const side = (dx + dy) / (d || 1); // + towards the bottom right
                    put(p, x, y, side > 0 ? woodC : rgb('#2c1006'), 0.55 * (1 - (d - holeR) / 2.5));
                }
            cut(p, cx, cy, holeR);
        }
    return p;
};

/** What shows through the holes behind the pieces: the board's dark back. */
export const drawBackPlate = (L: TBoardLook): TPixels => {
    const p = createPixels(L.width, L.height);
    const a = rgb('#1c0f22');
    const b = rgb('#2c1830');
    for (let y = 0; y < L.height; y++)
        for (let x = 0; x < L.width; x++) put(p, x, y, lerp(b, a, y / L.height));
    return p;
};

/** A soft shadow under the board. */
export const drawShadow = (w: number, h: number): TPixels => {
    const p = createPixels(w, h);
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const d = Math.hypot((x + 0.5 - w / 2) / (w / 2), (y + 0.5 - h / 2) / (h / 2));
            if (d < 1) put(p, x, y, [10, 4, 16], 0.55 * (1 - d * d));
        }
    return p;
};

// ---------- the market at dusk ----------

/** The background: the sky going dark over the Masaya market, the volcano smoking far off. */
export const drawMarket = (W: number, H: number): TPixels => {
    const p = createPixels(W, H);
    const r = rng(5);
    const sky: TRGB[] = [rgb('#1b1236'), rgb('#4a2358'), rgb('#a8445a'), rgb('#ff8f5a'), rgb('#ffc477')];
    const horizon = Math.round(H * 0.62);
    for (let y = 0; y < H; y++) {
        const t = clamp(y / horizon) * (sky.length - 1);
        const i = Math.min(sky.length - 2, Math.floor(t));
        const col = lerp(sky[i]!, sky[i + 1]!, t - i);
        for (let x = 0; x < W; x++) {
            // a little dither between the bands
            const dth = ((x + y) & 1) * 0.015;
            put(p, x, y, lerp(col, [0, 0, 0], dth));
        }
    }
    // stars up high
    for (let i = 0; i < 70; i++) {
        const y = r() * H * 0.35;
        put(p, r() * W, y, [255, 240, 220], (1 - y / (H * 0.35)) * (0.4 + r() * 0.6));
    }
    // the moon, thin
    disc(p, W * 0.82, H * 0.14, 7, rgb('#fff0d0'));
    disc(p, W * 0.82 + 3, H * 0.14 - 2, 7, rgb('#2a1840'));
    // the volcano: Masaya's wide cone, with its smoke drifting
    const vx = W * 0.3;
    const vtop = horizon - H * 0.2;
    const far = rgb('#5a2c58');
    for (let x = 0; x < W; x++) {
        const d = Math.abs(x - vx);
        const crater = 16;
        let top = d < crater ? vtop + 2 : vtop + Math.pow((d - crater) / (W * 0.32), 1.3) * (horizon - vtop) * 1.4;
        top = Math.min(top, horizon + 4);
        for (let y = Math.round(top); y < horizon + 6; y++) put(p, x, y, lerp(far, rgb('#3a1d44'), clamp((y - top) / 30)));
    }
    for (let i = 0; i < 26; i++) {
        const t = i / 26;
        disc(p, vx + t * 70 + Math.sin(t * 6) * 6, vtop - 4 - t * 40, 4 + t * 9, rgb('#d9a0b8'), 0.16 * (1 - t));
    }
    // the town's roofs and its church, dark against the sky
    const roof = rgb('#24122c');
    let x = 0;
    while (x < W) {
        const w = 14 + Math.floor(r() * 22);
        const h = 8 + Math.floor(r() * 12);
        const base = horizon + 4;
        for (let i = 0; i < w; i++) {
            const peak = Math.round(h + 4 - Math.abs(i - w / 2) * (8 / w));
            for (let y = base - peak; y < H; y++) put(p, x + i, y, roof);
        }
        // a lit window or two
        if (r() < 0.7) rect(p, x + 3 + Math.floor(r() * (w - 6)), base - h + 6, 2, 2, rgb('#ffcf6a'), 0.9);
        x += w;
    }
    const ch = W * 0.68;
    rect(p, ch - 7, horizon - 30, 14, 40, roof);
    rect(p, ch - 3, horizon - 38, 6, 8, roof);
    rect(p, ch - 1, horizon - 44, 2, 6, roof);
    rect(p, ch - 3, horizon - 42, 6, 1, roof);
    rect(p, ch - 2, horizon - 24, 4, 5, rgb('#ffcf6a'), 0.6);
    // the market's ground: worn tiles
    const g = horizon + 14;
    for (let y = g; y < H; y++)
        for (let xx = 0; xx < W; xx++) {
            const k = (y - g) / (H - g);
            const tile = ((Math.floor(xx / 16) + Math.floor((y - g) / 8)) & 1) * 0.06;
            put(p, xx, y, lerp(rgb('#3a2030'), rgb('#20101c'), k + tile));
        }
    // the striped awnings of the stalls on both sides
    const stripes: TRGB[][] = [
        [rgb('#e8455a'), rgb('#f4e6d0')],
        [rgb('#2f9ad8'), rgb('#f4e6d0')],
        [rgb('#f0a020'), rgb('#7a2a8a')],
        [rgb('#38b06a'), rgb('#f4e6d0')],
    ];
    const awning = (ax: number, ay: number, aw: number, kind: number) => {
        const [a, b] = stripes[kind % stripes.length]!;
        for (let y = 0; y < 10; y++)
            for (let i = 0; i < aw; i++) {
                const s = Math.floor((i + y * 0.3) / 5) & 1 ? a : b;
                put(p, ax + i, ay + y, lerp(s, [20, 8, 20], 0.35 + y * 0.03));
            }
        for (let i = 0; i < aw; i += 5) disc(p, ax + i + 2, ay + 10, 2, lerp(stripes[kind % 4]![0]!, [20, 8, 20], 0.4));
        rect(p, ax + 1, ay + 10, 2, H, rgb('#1a0c18'));
        rect(p, ax + aw - 3, ay + 10, 2, H, rgb('#1a0c18'));
        // the counter with fruit heaped on it
        const cy = ay + 30;
        rect(p, ax, cy, aw, H - cy, rgb('#2a1420'));
        rect(p, ax, cy, aw, 2, rgb('#5a3040'));
        for (let i = 0; i < aw / 4; i++) {
            const fruit = [rgb('#c8203a'), rgb('#f0b020'), rgb('#5ab84a'), rgb('#ff7a2a')][Math.floor(r() * 4)]!;
            disc(p, ax + 3 + r() * (aw - 6), cy - 1 - r() * 3, 1.6, lerp(fruit, [30, 10, 30], 0.3));
        }
    };
    awning(-6, horizon - 2, 64, 0);
    awning(W - 58, horizon - 2, 64, 1);
    awning(54, horizon + 8, 40, 2);
    awning(W - 94, horizon + 8, 40, 3);
    // the string of bulbs (their glow is added by the scene)
    const wire = rgb('#140a12');
    for (let xx = 0; xx < W; xx++) {
        const y = 7 + Math.sin((xx / W) * Math.PI * 3) * 4 + Math.abs(Math.sin((xx / W) * Math.PI * 3)) * 3;
        put(p, xx, y, wire, 0.9);
    }
    return p;
};
/** Where the bulbs hang, for the scene's glows. */
export const bulbs = (W: number) =>
    Array.from({ length: 16 }, (_, i) => {
        const x = ((i + 0.5) / 16) * W;
        return { x, y: 9 + Math.sin((x / W) * Math.PI * 3) * 4 + Math.abs(Math.sin((x / W) * Math.PI * 3)) * 3 };
    });
export const BULB_COLORS = ['#ff5a6e', '#ffd23f', '#6ee7ff', '#8cff8c', '#ff9ef0'];

// ---------- faces ----------

export type TRival = 'tavito' | 'chayo' | 'moncho' | 'profe' | 'jugador1' | 'jugador2';
export type TMood = 'feliz' | 'habla' | 'triste';

/** A rival's face, 32 by 32, looking out of their card. */
export const drawFace = (who: TRival, mood: TMood, blink: boolean): TPixels => {
    const p = createPixels(32, 32);
    const ink = rgb('#1a0c14');
    if (who === 'jugador1' || who === 'jugador2') {
        // in a game between two people, their card shows their piece, big
        const pc = drawPiece(who === 'jugador1' ? 1 : 2, 13);
        for (let y = 0; y < pc.height; y++)
            for (let x = 0; x < pc.width; x++) {
                const i = (y * pc.width + x) * 4;
                if (pc.data[i + 3]) put(p, x + 2, y + 2, [pc.data[i]!, pc.data[i + 1]!, pc.data[i + 2]!], pc.data[i + 3]! / 255);
            }
        // a little face on it
        if (!blink) {
            rect(p, 11, 13, 2, 3, ink);
            rect(p, 19, 13, 2, 3, ink);
        } else {
            rect(p, 11, 15, 2, 1, ink);
            rect(p, 19, 15, 2, 1, ink);
        }
        if (mood === 'triste') rect(p, 13, 21, 6, 1, ink);
        else if (mood === 'habla') rect(p, 14, 19, 4, 3, ink);
        else {
            rect(p, 13, 20, 6, 1, ink);
            put(p, 12, 19, ink);
            put(p, 19, 19, ink);
        }
        return p;
    }
    const look = {
        tavito: { skin: '#c98a5a', hair: '#1a1210', shirt: '#2b7ad4', trim: '#ffffff' },
        chayo: { skin: '#b47548', hair: '#1c1412', shirt: '#f4ecdc', trim: '#e8455a' },
        moncho: { skin: '#a5683e', hair: '#e8e4dc', shirt: '#efe2c0', trim: '#b89a5a' },
        profe: { skin: '#d49c6c', hair: '#a8a4b0', shirt: '#7a4ab8', trim: '#f4ecdc' },
    }[who];
    const skin = rgb(look.skin);
    const shade = lerp(skin, [60, 20, 20], 0.3);
    const hair = rgb(look.hair);
    const hairD = lerp(hair, [0, 0, 0], 0.35);
    const shirt = rgb(look.shirt);
    const kid = who === 'tavito';
    const hy = kid ? 17 : 16; // the middle of the head
    // shoulders
    for (let y = 26; y < 32; y++)
        for (let x = 0; x < 32; x++) {
            const d = Math.abs(x - 16) - (y - 24) * 2.2;
            if (d < 9) put(p, x, y, lerp(shirt, [0, 0, 0], x > 16 ? 0.12 : 0));
        }
    rect(p, 13, 24, 6, 3, shade);
    // the collar or the trim of the blouse
    const trim = rgb(look.trim);
    if (who === 'chayo') for (let x = 6; x < 26; x += 2) put(p, x, 27 + ((x / 2) & 1), trim);
    else if (who === 'moncho') {
        put(p, 13, 27, trim);
        put(p, 18, 27, trim);
        for (let y = 28; y < 32; y += 2) put(p, 16, y, trim);
    } else if (who === 'profe') for (let x = 11; x < 22; x++) if ((x & 1) === 0) put(p, x, 27 + Math.round(Math.abs(x - 16) * -0.2 + 1), rgb('#f8f4ff'));
    else rect(p, 12, 26, 8, 1, trim);
    // hair behind the head
    if (who === 'chayo') {
        disc(p, 16, hy - 1, 10, hair);
        disc(p, 16, hy - 11, 4.5, hair); // the bun
        disc(p, 21, hy - 12, 2.6, rgb('#fff2c0')); // a sacuanjoche flower
        disc(p, 21, hy - 12, 1, rgb('#ffb020'));
    }
    if (who === 'profe') disc(p, 16, hy - 1, 10, hair);
    // the head
    for (let y = hy - 10; y <= hy + 9; y++)
        for (let x = 6; x < 27; x++) {
            const dx = (x + 0.5 - 16) / (kid ? 8.4 : 8);
            const dy = (y + 0.5 - hy) / 9.5;
            if (dx * dx + dy * dy < 1) put(p, x, y, dx > 0.45 ? shade : skin);
        }
    // ears
    disc(p, 7.5, hy + 1, 2, skin);
    disc(p, 24.5, hy + 1, 2, shade);
    if (who === 'chayo') {
        disc(p, 7.5, hy + 4, 1.2, rgb('#ffd23f'));
        disc(p, 24.5, hy + 4, 1.2, rgb('#ffd23f'));
    }
    // hair on top
    if (kid) {
        for (let x = 7; x < 26; x++) {
            const top = hy - 10 + Math.abs(x - 16) * 0.25;
            const h = 5 - (x % 3 === 0 ? 1 : 0);
            for (let y = Math.round(top); y < top + h; y++) put(p, x, y, (x + y) % 4 === 0 ? hairD : hair);
        }
        put(p, 14, hy - 12, hair);
        put(p, 15, hy - 11, hair);
        put(p, 13, hy - 13, hair); // the cowlick
    } else if (who === 'chayo') {
        for (let x = 7; x < 26; x++) {
            const top = hy - 10 + Math.abs(x - 16) * 0.2;
            for (let y = Math.round(top); y < top + 4 + (x < 16 ? (16 - x) * 0.25 : (x - 16) * 0.25); y++) put(p, x, y, (x === 16 ? hairD : hair));
        }
    } else if (who === 'profe') {
        for (let x = 7; x < 26; x++) {
            const top = hy - 10 + Math.abs(x - 16) * 0.2;
            for (let y = Math.round(top); y < top + 4 + Math.max(0, 6 - Math.abs(x - 16)) * 0.15; y++) put(p, x, y, (x + y) % 3 === 0 ? lerp(hair, [255, 255, 255], 0.3) : hair);
        }
        rect(p, 6, hy - 6, 2, 8, hair);
        rect(p, 24, hy - 6, 2, 8, hair);
    } else if (who === 'moncho') {
        // the straw hat
        const straw = rgb('#d8b264');
        const strawD = rgb('#9a7232');
        for (let x = 1; x < 31; x++) for (let y = hy - 7; y < hy - 4; y++) put(p, x, y, Math.abs(x - 16) > 13 ? strawD : (x + y) % 3 ? straw : lerp(straw, strawD, 0.4));
        for (let y = hy - 14; y < hy - 6; y++) for (let x = 9; x < 24; x++) put(p, x, y, (x * 2 + y) % 5 === 0 ? strawD : straw);
        rect(p, 9, hy - 8, 15, 2, rgb('#3a2414'));
        rect(p, 7, hy - 4, 2, 4, hair);
        rect(p, 23, hy - 4, 2, 4, hair);
    }
    // the eyes and brows
    const ey = hy + 1;
    const eyes = [12, 19];
    for (const ex of eyes) {
        if (blink) rect(p, ex, ey + 1, 3, 1, ink);
        else {
            rect(p, ex, ey, 3, 2, [250, 246, 240]);
            rect(p, ex + 1, ey, 2, 2, ink);
            put(p, ex + 1, ey, [255, 255, 255], 0.7);
        }
        const brow = who === 'moncho' ? hair : who === 'profe' ? rgb('#6a6070') : ink;
        const sad = mood === 'triste';
        put(p, ex, ey - 2 + (sad && ex > 16 ? 0 : sad ? 1 : 0), brow);
        put(p, ex + 1, ey - 2, brow);
        put(p, ex + 2, ey - 2 + (sad && ex < 16 ? 0 : sad ? 1 : 0), brow);
    }
    if (who === 'profe') {
        const frame = rgb('#2a1a40');
        for (const ex of eyes) {
            rect(p, ex - 1, ey - 1, 5, 1, frame);
            rect(p, ex - 1, ey + 2, 5, 1, frame);
            rect(p, ex - 1, ey - 1, 1, 4, frame);
            rect(p, ex + 3, ey - 1, 1, 4, frame);
        }
        rect(p, 15, ey, 4, 1, frame);
        put(p, 13, ey - 1, [255, 255, 255], 0.5);
    }
    // nose and cheeks
    put(p, 16, ey + 3, shade);
    put(p, 17, ey + 4, shade);
    put(p, 10, ey + 4, rgb('#ff7a8a'), 0.35);
    put(p, 22, ey + 4, rgb('#ff7a8a'), 0.35);
    // the mouth
    const my = ey + 6;
    if (who === 'moncho') {
        rect(p, 12, my - 1, 9, 2, hair); // the moustache
        put(p, 11, my, hair);
        put(p, 21, my, hair);
    }
    const lip = kid || who === 'chayo' ? rgb('#8a2a30') : ink;
    if (mood === 'habla') {
        rect(p, 14, my + 1, 5, 3, rgb('#5a1018'));
        rect(p, 15, my + 3, 3, 1, rgb('#e86a7a'));
    } else if (mood === 'triste') {
        rect(p, 14, my + 2, 5, 1, lip);
        put(p, 13, my + 3, lip);
        put(p, 19, my + 3, lip);
    } else {
        rect(p, 14, my + 2, 5, 1, lip);
        put(p, 13, my + 1, lip);
        put(p, 19, my + 1, lip);
        if (kid) rect(p, 15, my + 2, 3, 1, [255, 255, 255]); // a toothy grin
    }
    return p;
};

/** The menu's icon: a corner of the board with a line of four jocotes. */
export const drawRayaIcon = (): TPixels => {
    const cell = 14;
    const L = { cell, margin: 3, width: cell * 4 + 6, height: cell * 3 + 6, feet: 0 };
    const p = createPixels(L.width, L.height);
    const back = rgb('#24132a');
    rect(p, 0, 0, L.width, L.height, back);
    const pieces: (0 | 1 | 2)[][] = [
        [0, 0, 0, 1],
        [0, 2, 1, 2],
        [2, 1, 2, 2],
    ];
    const tiles = { 1: drawPiece(1, 6), 2: drawPiece(2, 6) };
    const woodA = rgb('#8a4421');
    const woodB = rgb('#5e2a12');
    for (let y = 0; y < L.height; y++) for (let x = 0; x < L.width; x++) put(p, x, y, lerp(woodB, woodA, 0.5 + Math.sin(y * 0.9 + x * 0.05) * 0.3));
    for (let row = 0; row < 3; row++)
        for (let c = 0; c < 4; c++) {
            const cx = 3 + c * cell + cell / 2;
            const cy = 3 + row * cell + cell / 2;
            disc(p, cx, cy, 6, back);
            const v = pieces[row]![c]!;
            if (!v) continue;
            const t = tiles[v];
            for (let y = 0; y < t.height; y++)
                for (let x = 0; x < t.width; x++) {
                    const i = (y * t.width + x) * 4;
                    if (t.data[i + 3]) put(p, cx - 7 + x, cy - 7 + y, [t.data[i]!, t.data[i + 1]!, t.data[i + 2]!], t.data[i + 3]! / 255);
                }
        }
    return p;
};
