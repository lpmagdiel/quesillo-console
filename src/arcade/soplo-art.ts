// Sopla el Barrilete's art, all drawn in code: the four afternoons' skies (dithered gradients),
// the layers that scroll behind (cliffs and sea, the town, the hills, the feria at night), the
// things in the way (palms, gulls, posts and cables, zopilotes, storm clouds, rockets), the ribbons
// to catch, Nayeli running with the string and the faces of the story.
//
// Every background layer is as wide as the screen and joins up with itself at the edges, so two
// copies side by side scroll forever.
import { blitPixels, createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { arc, clamp, disc, line, oval, outline, put, rect, rgb, rng } from './eco-icon';
import type { TRGB } from './eco-icon';
import { BOW_COLORS, SOPLO, drawBowInto } from './soplo-icon';

export { SOPLO };

export type TLook = {
    name: string;
    sky: [string, string, string, string];
    sun: string;
    sunY: number;
    far: string;
    near: string;
    ground: string;
    groundTop: string;
    cloud: string;
    night?: boolean;
};

/** The four afternoons of the story (the free flight goes round them). */
export const LOOKS: TLook[] = [
    { name: 'La playa', sky: ['#2e2466', '#8a3f9e', '#ff6f91', '#ffbe7a'], sun: '#fff0b0', sunY: 0.5, far: '#6a3f86', near: '#4a3f9e', ground: '#f0bf7e', groundTop: '#ffe0a8', cloud: '#ffb0c8' },
    { name: 'El pueblo', sky: ['#24306e', '#5b4fb8', '#d07ac8', '#ffb38a'], sun: '#ffe6a8', sunY: 0.52, far: '#5a4a9a', near: '#3a2f6e', ground: '#5a4a6e', groundTop: '#8a7a9e', cloud: '#e8a8e0' },
    { name: 'La loma', sky: ['#1d3f78', '#3f8fc0', '#7fd4d8', '#d8f4d0'], sun: '#fffbe0', sunY: 0.32, far: '#5aa88a', near: '#2f7a62', ground: '#3f8a4a', groundTop: '#7fc85a', cloud: '#ffffff' },
    { name: 'La feria', sky: ['#0b0926', '#1f1752', '#45227a', '#8a2f7e'], sun: '#fff6d8', sunY: 0.2, far: '#2a1f5a', near: '#1a1440', ground: '#2a2044', groundTop: '#4a3a6e', cloud: '#5a4a9a', night: true },
];

const mix = (a: TRGB, b: TRGB, k: number): TRGB => [0, 1, 2].map((i) => Math.round(a[i]! + (b[i]! - a[i]!) * k)) as TRGB;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

/** The sky: four colours top to bottom, in bands joined by an ordered dither (the retro way). */
export const drawSky = (w: number, h: number, look: TLook) => {
    const p = createPixels(w, h);
    const cs = look.sky.map(rgb);
    const BANDS = 18;
    for (let y = 0; y < h; y++) {
        const f = (y / (h - 1)) * 3;
        const i = Math.min(2, Math.floor(f));
        const k = f - i;
        // quantise into bands, then dither between neighbouring bands
        const kb = k * BANDS;
        const b0 = Math.floor(kb);
        const frac = kb - b0;
        for (let x = 0; x < w; x++) {
            const t = BAYER[(y & 3) * 4 + (x & 3)]! / 16;
            const band = frac > t ? b0 + 1 : b0;
            put(p, x, y, mix(cs[i]!, cs[i + 1]!, Math.min(1, band / BANDS)));
        }
    }
    if (look.night) {
        const r = rng(77);
        for (let n = 0; n < 90; n++) {
            const x = Math.floor(r() * w);
            const y = Math.floor(r() * h * 0.7);
            const big = r() < 0.12;
            put(p, x, y, '#ffffff', big ? 1 : 0.35 + r() * 0.5);
            if (big) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) put(p, x + dx, y + dy, '#ffffff', 0.35);
        }
    }
    return p;
};

/** The sun (or the moon), with a soft halo. */
export const drawSun = (r: number, color: string, moon = false) => {
    const s = Math.ceil(r * 3);
    const p = createPixels(s * 2, s * 2);
    for (let k = 3; k >= 1; k--) disc(p, s, s, r + k * r * 0.5, color, 0.08 * (4 - k));
    disc(p, s, s, r, color);
    if (moon) {
        disc(p, s + r * 0.35, s - r * 0.2, r * 0.22, '#d8d0e8', 0.7);
        disc(p, s - r * 0.3, s + r * 0.3, r * 0.15, '#d8d0e8', 0.6);
    } else {
        // the sun's stripes, like the eighties posters
        for (let k = 0; k < 4; k++) rect(p, s - r, s + r * 0.15 + k * r * 0.24, r * 2, Math.max(1, 1 + k * 0.4), '#000000', 0);
    }
    return p;
};

/** A soft cloud in a few lumps, lit from below. */
export const drawCloud = (seed: number, color: string, w = 56, h = 18) => {
    const p = createPixels(w, h);
    const r = rng(seed);
    const n = 4 + Math.floor(r() * 3);
    for (let i = 0; i < n; i++) {
        const rr = 4 + r() * (h * 0.32);
        const m = rr * 1.3 + 1;
        const x = m + (i / (n - 1)) * (w - m * 2);
        oval(p, x, h - rr - 2, rr * 1.3, rr, color, 0.9);
    }
    rect(p, 6, h - 5, w - 12, 3, color, 0.9);
    // a brighter belly
    for (let x = 6; x < w - 6; x++) put(p, x, h - 3, '#ffffff', 0.25);
    return p;
};

/** A periodic bumpy line (for a layer that joins up with itself): height at x, period w. */
const ridge = (w: number, seed: number, amp: number, rough: number) => {
    const r = rng(seed);
    const waves = Array.from({ length: 5 }, (_, k) => ({ f: k + 1 + Math.floor(r() * 2) * (k + 1), ph: r() * 6.283, a: amp / (k * rough + 1) }));
    return (x: number) => waves.reduce((s, v) => s + Math.sin((x / w) * 6.283 * v.f + v.ph) * v.a, 0);
};

/** Far hills or cliffs: a silhouette with a lighter rim, period = width. */
export const drawRidge = (w: number, h: number, seed: number, color: string, base: number, amp: number, rough = 1.3, rim = 0.18) => {
    const p = createPixels(w, h);
    const f = ridge(w, seed, amp, rough);
    for (let x = 0; x < w; x++) {
        const top = Math.round(base + f(x));
        rect(p, x, top, 1, h - top, color);
        put(p, x, top, '#ffffff', rim);
    }
    return p;
};

/** The sea at sunset: bands of colour and sparkles of the sun on the water. */
export const drawSea = (w: number, h: number, look: TLook) => {
    const p = createPixels(w, h);
    const top = rgb(look.sky[2]);
    const deep = rgb(look.near);
    for (let y = 0; y < h; y++) {
        const k = Math.pow(y / h, 0.6);
        for (let x = 0; x < w; x++) {
            const t = BAYER[(y & 3) * 4 + (x & 3)]! / 16;
            put(p, x, y, mix(top, deep, Math.round(k * 6 + (t - 0.5) * 0.9) / 6));
        }
    }
    const r = rng(9);
    for (let n = 0; n < 70; n++) {
        const y = Math.floor(r() * h);
        const x = Math.floor(r() * w);
        const len = 2 + Math.floor(r() * 6) * (1 - y / h);
        rect(p, x, y, len, 1, n % 3 ? look.cloud : '#fff4c8', 0.7);
    }
    return p;
};

/** A row of the town's houses: painted walls, clay-tile roofs, doors, a church tower now and then. */
export const drawTown = (w: number, h: number, seed: number, dark: boolean) => {
    const p = createPixels(w, h);
    const r = rng(seed);
    const walls = dark ? ['#3a2f6e', '#4a3a7e', '#2f2a5e', '#45307a'] : ['#ff9a8a', '#ffd38a', '#8ad8c8', '#b8a0f0', '#f4e4c8', '#ff8fb8'];
    const roof = dark ? '#2a1f48' : '#c8553a';
    let x = 0;
    while (x < w) {
        const hw = 22 + Math.floor(r() * 20);
        const tall = r() < 0.1 && x > 10 && x + hw < w - 10;
        const hh = tall ? h - 4 : 16 + Math.floor(r() * 10);
        const wall = walls[Math.floor(r() * walls.length)]!;
        const left = x;
        const right = Math.min(w, x + hw);
        rect(p, left, h - hh, right - left, hh, wall);
        rect(p, left, h - hh, right - left, 1, '#ffffff', 0.25);
        if (tall) {
            // a church tower with its bell and cross
            rect(p, left + hw / 2 - 1, h - hh - 8, 2, 6, '#ffffff', dark ? 0.4 : 0.9);
            rect(p, left + hw / 2 - 3, h - hh - 6, 6, 2, '#ffffff', dark ? 0.4 : 0.9);
            disc(p, left + hw / 2, h - hh + 10, 3, dark ? '#ffd84a' : '#5a3a2a');
        } else {
            // a clay-tile roof leaning out
            for (let k = 0; k < 5; k++) rect(p, left - 1 + k, h - hh - 5 + k, right - left + 2 - k * 2, 1, roof);
            for (let tx = left; tx < right; tx += 3) put(p, tx, h - hh - 2, '#000000', 0.2);
        }
        // a door and windows (lit at night)
        const lit = dark ? '#ffd84a' : '#3a2a4a';
        rect(p, left + 3, h - 9, 5, 9, dark ? '#1a1430' : '#6b4226');
        for (let wx = left + 11; wx < right - 5; wx += 8) rect(p, wx, h - hh + 6, 4, 4, lit, dark ? (r() < 0.7 ? 1 : 0.2) : 0.8);
        x = right + 1;
    }
    return p;
};

/** The ground strip: sand, a road with its kerb, grass, or the feria's trodden earth. */
export const drawGround = (w: number, h: number, look: TLook, kind: number) => {
    const p = createPixels(w, h);
    rect(p, 0, 0, w, h, look.ground);
    rect(p, 0, 0, w, 2, look.groundTop);
    const r = rng(31 + kind);
    for (let n = 0; n < w / 3; n++) {
        const x = Math.floor(r() * w);
        const y = 3 + Math.floor(r() * (h - 3));
        put(p, x, y, n % 2 ? '#ffffff' : '#000000', 0.12 + r() * 0.1);
    }
    if (kind === 1) for (let x = 0; x < w; x += 24) rect(p, x, Math.floor(h / 2), 12, 1, '#ffe08a', 0.6);
    if (kind === 2)
        for (let x = 0; x < w; x += 3) {
            const g = 1 + Math.floor(r() * 3);
            rect(p, x, 2 - g, 1, g, look.groundTop);
        }
    if (kind === 0)
        for (let x = 0; x < w; x += 2) if (r() < 0.2) put(p, x, 2, '#ffffff', 0.6);
    return p;
};

/** A palm tree (an obstacle on the beach): crown at the top, the trunk curving down. */
export const PALM_W = 46;
export const PALM_H = 96;
export const drawPalm = (seed: number) => {
    const p = createPixels(PALM_W, PALM_H);
    const r = rng(seed);
    const lean = (r() - 0.5) * 10;
    const cx = PALM_W / 2;
    for (let y = 12; y < PALM_H; y++) {
        const f = 1 - (y - 12) / (PALM_H - 12);
        const x = cx + lean * f * f;
        rect(p, x - 2.5, y, 5, 1, (y >> 2) % 2 ? '#8a5a3a' : '#6b4226');
        put(p, x - 2.5, y, '#3a2416', 0.6);
    }
    const tx = cx + lean;
    for (let k = 0; k < 7; k++) {
        const a = -Math.PI / 2 + ((k - 3) / 3) * 1.9 + (r() - 0.5) * 0.2;
        const len = 16 + r() * 6;
        for (let i = 0; i <= len; i++) {
            const f = i / len;
            const x = tx + Math.cos(a) * i;
            const y = 12 + Math.sin(a) * i + f * f * 10;
            disc(p, x, y, 2.2 * (1 - f * 0.6), k % 2 ? '#2f8a5a' : '#3fae6a');
        }
    }
    disc(p, tx - 2, 14, 2.4, '#5a3a1a');
    disc(p, tx + 2, 15, 2.4, '#6b4a22');
    outline(p, SOPLO.ink, 0.75);
    return p;
};

/** A bird seen from the side, two flaps: the gull (white) or the zopilote (black, bald grey head). */
export const drawBird = (kind: 'gaviota' | 'zopilote', frame: number) => {
    const z = kind === 'zopilote';
    const w = z ? 26 : 20;
    const p = createPixels(w, 14);
    const body = z ? '#2a2236' : '#f4f0f8';
    const wing = z ? '#1a1424' : '#c8c0d8';
    oval(p, w / 2, 8, z ? 7 : 5, 2.6, body);
    // wings up or down
    const up = frame === 0;
    for (const s of [-1, 1]) {
        for (let i = 0; i < (z ? 10 : 8); i++) {
            const x = w / 2 + s * (1 + i);
            const y = up ? 7 - i * 0.6 + (i > 6 ? (i - 6) * 0.5 : 0) : 8 + i * 0.45;
            rect(p, x, y, 1, z ? 2.5 - i * 0.12 : 2 - i * 0.1, wing);
        }
    }
    // head to the left (they fly towards Nayeli)
    if (z) {
        disc(p, 4, 7, 2.4, '#8a8090');
        put(p, 1, 7, '#e8c8a8');
        put(p, 2, 7, '#e8c8a8');
        put(p, 3, 6, '#ffffff');
    } else {
        disc(p, 5, 7, 2, '#ffffff');
        put(p, 2, 7, '#ffb84a');
        put(p, 3, 7, '#ffb84a');
        put(p, 4, 6, SOPLO.ink);
        rect(p, w - 6, 7, 3, 1, '#a8a0b8');
    }
    outline(p, SOPLO.ink, 0.7);
    return p;
};

/** A wooden power post with its crossbar, h tall. */
export const drawPost = (h: number, dark: boolean) => {
    const p = createPixels(14, h);
    rect(p, 6, 0, 3, h, dark ? '#3a2a4a' : '#6b4a3a');
    rect(p, 6, 0, 1, h, '#ffffff', 0.15);
    rect(p, 0, 3, 14, 2, dark ? '#2a1f38' : '#4a3226');
    for (const x of [1, 12]) rect(p, x, 1, 1, 2, '#c8e0f0');
    outline(p, SOPLO.ink, 0.7);
    return p;
};

/** A dark storm cloud with a flash of lightning (frame 1). */
export const drawStorm = (frame: number) => {
    const p = createPixels(60, 40);
    for (const [x, y, r] of [[14, 18, 10], [28, 13, 13], [44, 17, 11], [22, 22, 9], [38, 23, 9]] as const) oval(p, x, y, r * 1.1, r, '#3a3458');
    for (const [x, y, r] of [[26, 11, 8], [42, 15, 6]] as const) oval(p, x, y, r, r * 0.7, '#5a5280', 0.7);
    rect(p, 8, 26, 44, 3, '#2a2440');
    if (frame === 1) {
        let x = 30;
        for (let y = 28; y < 40; y += 2) {
            const nx = x + (y % 4 ? 2 : -2);
            line(p, x, y, nx, y + 2, '#fff7a0');
            x = nx;
        }
    }
    // two cross eyes: this one blows the kite down
    rect(p, 22, 18, 3, 1, '#1a1430');
    rect(p, 34, 18, 3, 1, '#1a1430');
    return p;
};

/** A rocket of the feria, flying up, with its tail of sparks. */
export const drawRocket = (frame: number) => {
    const p = createPixels(7, 20);
    rect(p, 2, 2, 3, 7, '#ff5f6a');
    put(p, 3, 1, '#ffd84a');
    put(p, 3, 0, '#ffd84a');
    rect(p, 2, 5, 3, 1, '#ffffff');
    line(p, 3, 9, 3, 19, '#8a6a4a');
    for (let y = 10; y < 20; y++) if ((y + frame) % 3 === 0) put(p, 3 + (y % 2 ? 1 : -1), y, '#ffd84a', 1 - (y - 10) / 10);
    return p;
};

/** A ribbon to catch: a bow with two long tails that flutter (four frames), in one of the tail's colours. */
export const drawRibbon = (color: string, frame: number) => {
    const p = createPixels(14, 16);
    // the two tails, waving
    for (let i = 0; i < 9; i++) {
        const w = Math.sin(frame * 1.57 + i * 0.8) * 1.2;
        rect(p, 5 - i * 0.25 + w, 6 + i, 1.5, 1, color);
        rect(p, 8 + i * 0.25 - w, 6 + i, 1.5, 1, color);
    }
    // the loops
    oval(p, 4, 4, 3.2, 2.6, color);
    oval(p, 10, 4, 3.2, 2.6, color);
    oval(p, 4, 4, 1.2, 0.9, '#000000', 0.25);
    oval(p, 10, 4, 1.2, 0.9, '#000000', 0.25);
    rect(p, 6, 3, 2, 3, '#ffffff');
    put(p, 2 + (frame % 2) * 9, 2, '#ffffff', 0.9);
    outline(p, SOPLO.ink, 0.8);
    return p;
};

/** A patch of paper and glue (an extra life). */
export const drawPatch = () => {
    const p = createPixels(14, 14);
    rect(p, 2, 2, 10, 10, SOPLO.cream);
    for (let k = 0; k < 10; k += 3) line(p, 2 + k, 2, 2, 2 + k, SOPLO.pink, 0.6);
    rect(p, 6, 4, 2, 6, SOPLO.coral);
    rect(p, 4, 6, 6, 2, SOPLO.coral);
    outline(p, SOPLO.ink);
    return p;
};

/** A gust's arrow (in a gust the air pushes the kite up or down). */
export const drawGust = () => {
    const p = createPixels(9, 12);
    for (let y = 0; y < 5; y++) rect(p, 4 - y, y, 1 + y * 2, 1, '#ffffff');
    rect(p, 3, 5, 3, 7, '#ffffff');
    return p;
};

/** One bow of the tail, alone (7 x 5). */
export const drawBow = (i: number) => {
    const p = createPixels(7, 5);
    drawBowInto(p, 0, 0, BOW_COLORS[i % BOW_COLORS.length]!);
    return p;
};

/** A dot, for the string and the wind lines. */
export const drawDot = (w = 1, h = 1) => {
    const p = createPixels(w, h);
    rect(p, 0, 0, w, h, '#ffffff');
    return p;
};

/** A round glow, for the sparks and the fireworks. */
export const drawGlow = (r: number) => {
    const p = createPixels(r * 2, r * 2);
    for (let y = 0; y < r * 2; y++)
        for (let x = 0; x < r * 2; x++) {
            const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r;
            if (d < 1) put(p, x, y, '#ffffff', Math.pow(1 - d, 2));
        }
    return p;
};

/** The feria's ferris wheel (the rueda de Chicago), lit, to turn in the background at night. */
export const drawWheel = (r: number, frame: number) => {
    const s = r * 2 + 4;
    const p = createPixels(s, s);
    const c = s / 2;
    arc(p, c, c, r, 0, Math.PI * 2, '#ff5fa2');
    arc(p, c, c, r - 1, 0, Math.PI * 2, '#8a2f7e');
    for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2 + frame * 0.1;
        line(p, c, c, c + Math.cos(a) * r, c + Math.sin(a) * r, '#6a3f9e');
        disc(p, c + Math.cos(a) * r, c + Math.sin(a) * r, 1.6, k % 2 ? '#ffd84a' : '#2ed3c3');
    }
    disc(p, c, c, 2, '#ffd84a');
    return p;
};

/** Nayeli running with the string in her hand, from the side, three frames (16 x 26). */
export const drawNayeli = (frame: number) => {
    const p = createPixels(18, 28);
    const skin = '#b5764a';
    const legs = [
        [[-3, 0], [3, 0]],
        [[-1, -1], [1, 1]],
        [[3, 0], [-3, 0]],
    ][frame % 3]!;
    // legs and sandals
    for (const [i, [dx]] of legs.entries()) {
        line(p, 8 + i, 19, 8 + i + dx!, 25, skin);
        rect(p, 7 + i + dx!, 25, 3, 1, '#2a1f38');
    }
    // a yellow dress
    for (let y = 12; y < 20; y++) rect(p, 8 - (y - 12) * 0.5, y, 4 + (y - 12), 1, '#ffd84a');
    rect(p, 6, 19, 8, 1, '#e8a82a');
    // arm reaching up and forward holding the string
    line(p, 11, 13, 15, 8, skin);
    disc(p, 15, 7.5, 1, skin);
    line(p, 8, 13, 6 + (frame % 2), 17, skin);
    // head and braid
    disc(p, 10, 7, 3.6, skin);
    oval(p, 9, 5, 4, 2.6, '#1c1218');
    rect(p, 5, 5, 2, 6, '#1c1218');
    put(p, 5, 11, SOPLO.pink);
    put(p, 12, 7, SOPLO.ink);
    put(p, 12, 9, '#7d3a28');
    rect(p, 7, 3, 4, 1, SOPLO.pink);
    outline(p, SOPLO.ink, 0.85);
    return p;
};

export type TWho = 'nayeli' | 'isidro' | 'jueza';
/** The faces of the story, 32 x 32: Nayeli, her grandfather Don Isidro (who made El Colibrí), Doña Meche the judge. */
export const drawFace = (who: TWho, talk: boolean, blink = false) => {
    const p = createPixels(32, 32);
    const skin = who === 'isidro' ? '#9a6440' : who === 'jueza' ? '#c88a5a' : '#b5764a';
    const dark = who === 'isidro' ? '#6e4228' : '#8a5232';
    // shoulders
    oval(p, 16, 31, 13, 7, who === 'isidro' ? '#f4f0e4' : who === 'jueza' ? '#5b3f9e' : '#ffd84a');
    if (who === 'isidro') rect(p, 15, 25, 2, 6, '#c8c0b0');
    // face
    oval(p, 16, 17, 8.5, 9.5, skin);
    oval(p, 7.5, 17, 1.6, 2.5, dark);
    oval(p, 24.5, 17, 1.6, 2.5, dark);
    if (who === 'nayeli') {
        oval(p, 16, 9, 9.5, 4.5, '#1c1218');
        rect(p, 6, 9, 3, 8, '#1c1218');
        rect(p, 23, 9, 3, 8, '#1c1218');
        rect(p, 9, 6, 14, 2, SOPLO.pink);
        disc(p, 25, 8, 2, SOPLO.pink);
    } else if (who === 'isidro') {
        // a straw hat
        oval(p, 16, 9, 14, 3, '#e8c878');
        oval(p, 16, 6, 8, 4, '#f0d488');
        rect(p, 8, 8, 16, 1, '#8a3a2a');
        line(p, 10, 13, 14, 13.5, '#e8e8f0');
        line(p, 18, 13.5, 22, 13, '#e8e8f0');
        oval(p, 16, 22, 5, 1.6, '#e8e8f0');
    } else {
        // grey bun and glasses
        oval(p, 16, 9, 9, 4.5, '#b8b0c0');
        disc(p, 16, 4, 3, '#b8b0c0');
        arc(p, 12, 16, 2.6, 0, Math.PI * 2, '#3a2a4a');
        arc(p, 20, 16, 2.6, 0, Math.PI * 2, '#3a2a4a');
        line(p, 14.6, 16, 17.4, 16, '#3a2a4a');
    }
    // eyes
    if (blink) {
        line(p, 11, 16, 13, 16, SOPLO.ink);
        line(p, 19, 16, 21, 16, SOPLO.ink);
    } else {
        rect(p, 11, 15, 2, 2, SOPLO.ink);
        rect(p, 19, 15, 2, 2, SOPLO.ink);
        put(p, 11, 15, '#ffffff');
        put(p, 19, 15, '#ffffff');
    }
    if (who === 'nayeli') {
        put(p, 10, 19, SOPLO.pink, 0.5);
        put(p, 22, 19, SOPLO.pink, 0.5);
    }
    oval(p, 16, 18.5, 1.4, 1.8, dark);
    if (talk) oval(p, 16, 23.5, 2, 1.3, '#4a1a1a');
    else arc(p, 16, 21.5, 3, 0.5, Math.PI - 0.5, '#4a1a1a');
    outline(p, SOPLO.ink);
    return p;
};

/** A soft vignette for the edges of the screen, darker at night. */
export const drawVignette = (w: number, h: number, a: number) => {
    const p = createPixels(w, h);
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const dx = (x - w / 2) / (w / 2);
            const dy = (y - h / 2) / (h / 2);
            const d = clamp(Math.hypot(dx * 0.8, dy) - 0.75, 0, 1);
            if (d > 0) put(p, x, y, '#0b0620', d * a);
        }
    return p;
};

/** A star for the results (on or off). */
export const drawStar = (on: boolean) => {
    const p = createPixels(15, 15);
    const pts: [number, number][] = [];
    for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k / 10) * Math.PI * 2;
        const r = k % 2 ? 3 : 7;
        pts.push([7.5 + Math.cos(a) * r, 7.5 + Math.sin(a) * r]);
    }
    for (let y = 0; y < 15; y++)
        for (let x = 0; x < 15; x++) {
            let inside = false;
            for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
                const [xi, yi] = pts[i]!;
                const [xj, yj] = pts[j]!;
                if (yi > y + 0.5 !== yj > y + 0.5 && x + 0.5 < ((xj - xi) * (y + 0.5 - yi)) / (yj - yi) + xi) inside = !inside;
            }
            if (inside) put(p, x, y, on ? SOPLO.gold : '#3a2f5e');
        }
    if (on) put(p, 6, 5, '#ffffff', 0.8);
    outline(p, SOPLO.ink);
    return p;
};

/** The microphone drawn for the HUD and the permission screen (16 x 20). */
export const drawMic = (on: boolean) => {
    const p = createPixels(16, 20);
    oval(p, 8, 6, 4, 5.5, on ? SOPLO.teal : '#6a6080');
    for (let y = 3; y < 10; y += 2) rect(p, 5, y, 6, 1, '#ffffff', 0.3);
    arc(p, 8, 8, 6, 0, Math.PI, '#ffffff');
    rect(p, 7.5, 14, 1, 3, '#ffffff');
    rect(p, 4, 17, 8, 1, '#ffffff');
    if (!on) line(p, 2, 2, 14, 16, SOPLO.coral);
    outline(p, SOPLO.ink, 0.8);
    return p;
};

export { blitPixels };
