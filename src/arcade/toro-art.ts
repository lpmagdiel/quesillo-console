// Pixel art for Toros Mecánicos: a night of fiestas patronales in a Nicaraguan town. The church
// lit up behind, a Ferris wheel turning, strings of bulbs, the crowd behind a wooden barrier, and in
// the middle the inflatable mattress with El Chúcaro, the feria's mechanical bull, seen from the
// front. Mayra rides it; Don Chilo calls the rides with his megaphone.
import { blitPixels, createPixels, drawLine, fillCircle, fillEllipse, fillGradient, fillPolygon, fillRect, outlinePixels, setPixel } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { createRng } from '../world/map';
import { mix, tone } from './vuelo-art';

const poly = (p: TPixels, pts: number[][], color: string) => fillPolygon(p, pts.map(([x, y]) => ({ x: x!, y: y! })), color);

export const TORO = {
    ink: '#1a0f1e',
    night: '#140c2a',
    gold: '#ffcf3f',
    red: '#ff4b4b',
    pink: '#ff6fa8',
    mint: '#45e0a0',
    sky: '#62c8ff',
    cream: '#fff1dc',
    orange: '#ff8a3c',
    wood: '#8a5a32',
};

const BULB_COLORS = ['#ffcf3f', '#ff6fa8', '#62c8ff', '#45e0a0', '#ff8a3c'];

// ---------- the sky and the town ----------

/** The night sky, with stars and a moon. */
export const drawSky = (w: number, h: number) => {
    const p = createPixels(w, h);
    fillGradient(p, { colors: ['#0a0620', '#1c1046', '#3b1b5c', '#6a2a62'], bands: 14, dither: true });
    const rng = createRng(31);
    for (let i = 0; i < 70; i++) {
        const x = rng.int(0, w - 1);
        const y = rng.int(0, Math.floor(h * 0.55));
        setPixel(p, x, y, rng.next() < 0.2 ? '#ffffff' : 'rgba(220,210,255,0.55)');
    }
    // the moon, a little worn
    const my = Math.floor(h * 0.3);
    fillCircle(p, w - 44, my, 8, '#f4e6b8');
    fillCircle(p, w - 45, my - 1, 7, '#fff8e0');
    setPixel(p, w - 47, my + 2, '#e6d49c');
    setPixel(p, w - 42, my - 3, '#e6d49c');
    setPixel(p, w - 41, my + 3, '#e6d49c');
    return p;
};

/** The church, the market stalls (chinamos) and the Ferris wheel's legs, standing on `h`. */
export const drawTown = (w: number, h: number) => {
    const p = createPixels(w, h);
    const wall = '#8a7090';
    const wallL = '#a48aa4';
    const lit = '#ffd36b';
    // the church in the middle, its two towers lit for the fiesta
    const cx = Math.floor(w / 2);
    const base = h;
    fillRect(p, cx - 46, base - 52, 92, 52, wall);
    poly(p, [[cx - 46, base - 52], [cx, base - 74], [cx + 46, base - 52]], wall);
    for (const s of [-1, 1]) {
        const tx = cx + s * 46 - (s > 0 ? 20 : 0);
        fillRect(p, tx, base - 86, 20, 86, wallL);
        fillRect(p, tx + 2, base - 96, 16, 10, wallL);
        poly(p, [[tx + 1, base - 96], [tx + 10, base - 110], [tx + 19, base - 96]], wall);
        // the cross
        fillRect(p, tx + 9, base - 117, 2, 8, lit);
        fillRect(p, tx + 7, base - 115, 6, 2, lit);
        // the bell windows
        fillRect(p, tx + 6, base - 80, 8, 10, '#120a1e');
        fillCircle(p, tx + 10, base - 80, 4, '#120a1e');
        fillRect(p, tx + 8, base - 76, 4, 4, '#c88a2a');
        // the lights along the tower's edges
        for (let y = base - 84; y < base; y += 5) {
            setPixel(p, tx, y, lit);
            setPixel(p, tx + 19, y, lit);
        }
    }
    // the door and the round window
    fillRect(p, cx - 9, base - 26, 18, 26, '#120a1e');
    fillCircle(p, cx, base - 26, 9, '#120a1e');
    fillRect(p, cx - 7, base - 24, 14, 24, '#7a3a1c');
    drawLine(p, cx, base - 33, cx, base, '#4a200e');
    fillCircle(p, cx, base - 52, 6, '#ffd36b');
    fillCircle(p, cx, base - 52, 4, '#ff8a3c');
    for (let a = 0; a < 8; a++) drawLine(p, cx, base - 52, cx + Math.round(Math.cos((a * Math.PI) / 4) * 5), base - 52 + Math.round(Math.sin((a * Math.PI) / 4) * 5), '#ffd36b');
    // lights along the roof
    for (let i = 0; i <= 12; i++) {
        const k = i / 12;
        const x = cx - 46 + k * 92;
        const y = base - 52 - (1 - Math.abs(k - 0.5) * 2) * 22;
        setPixel(p, Math.round(x), Math.round(y) - 1, BULB_COLORS[i % BULB_COLORS.length]!);
    }

    // the Ferris wheel's legs, on the left (the wheel itself turns, as its own sprite)
    const wx = 62;
    const wy = base - 66;
    for (const s of [-1, 1]) {
        drawLine(p, wx, wy, wx + s * 26, base, '#4a3a6a');
        drawLine(p, wx + s, wy, wx + s * 27, base, '#2e2448');
    }
    fillRect(p, wx - 30, base - 3, 60, 3, '#2e2448');

    // chinamos (market stalls) on the right: striped awnings, lit inside
    const stalls = [
        { x: w - 112, c: '#ff4b4b' },
        { x: w - 76, c: '#45e0a0' },
        { x: w - 40, c: '#ffcf3f' },
    ];
    for (const s of stalls) {
        fillRect(p, s.x, base - 24, 34, 24, '#2a1636');
        fillRect(p, s.x + 2, base - 20, 30, 12, '#ffb54a');
        fillRect(p, s.x + 2, base - 10, 30, 10, '#5a2a1a');
        // people at the counter
        for (let k = 0; k < 3; k++) fillCircle(p, s.x + 7 + k * 10, base - 13, 3, '#3a1a24');
        // the awning
        for (let i = 0; i < 34; i++) {
            const stripe = Math.floor(i / 4) % 2 ? s.c : '#fff1dc';
            drawLine(p, s.x + i, base - 32, s.x + i, base - 25, stripe);
        }
        for (let i = 0; i < 34; i += 4) fillCircle(p, s.x + i + 2, base - 25, 2, Math.floor(i / 4) % 2 ? s.c : '#fff1dc');
    }
    // a lamp post each side of the church
    for (const s of [-1, 1]) {
        const lx = cx + s * 66;
        fillRect(p, lx, base - 34, 2, 34, '#1a1028');
        fillCircle(p, lx + 1, base - 36, 3, '#ffe8a0');
    }
    return p;
};

/** The Ferris wheel (turned in the game), `r` its radius. Bulbs on the rim. */
export const drawWheel = (r: number) => {
    const s = r * 2 + 8;
    const p = createPixels(s, s);
    const c = s / 2;
    for (let a = 0; a < 12; a++) {
        const ang = (a / 12) * Math.PI * 2;
        drawLine(p, c, c, c + Math.cos(ang) * r, c + Math.sin(ang) * r, '#5a4a86');
    }
    for (let k = 0; k < 360; k++) {
        const ang = (k / 360) * Math.PI * 2;
        setPixel(p, c + Math.cos(ang) * r, c + Math.sin(ang) * r, '#8a7ac0');
        setPixel(p, c + Math.cos(ang) * (r - 1), c + Math.sin(ang) * (r - 1), '#5a4a86');
        setPixel(p, c + Math.cos(ang) * (r * 0.55), c + Math.sin(ang) * (r * 0.55), '#4a3a76');
    }
    for (let a = 0; a < 24; a++) {
        const ang = (a / 24) * Math.PI * 2;
        setPixel(p, c + Math.cos(ang) * r, c + Math.sin(ang) * r, BULB_COLORS[a % BULB_COLORS.length]!);
    }
    // the little cabins
    for (let a = 0; a < 8; a++) {
        const ang = (a / 8) * Math.PI * 2 + 0.2;
        const x = c + Math.cos(ang) * r;
        const y = c + Math.sin(ang) * r;
        fillRect(p, x - 2, y - 2, 5, 4, BULB_COLORS[(a + 2) % BULB_COLORS.length]!);
    }
    fillCircle(p, c, c, 3, '#ffcf3f');
    return p;
};

/** A string of bulbs hanging across the top, in a few swags. `on` picks which bulbs are lit. */
export const drawBulbs = (w: number, h: number, on: number) => {
    const p = createPixels(w, h);
    const swags = 4;
    const sw = w / swags;
    let n = 0;
    for (let s = 0; s < swags; s++) {
        for (let x = 0; x <= sw; x++) {
            const k = x / sw;
            const y = 2 + Math.sin(k * Math.PI) * (h - 8);
            setPixel(p, s * sw + x, y, '#2a1a30');
            if (x % 8 === 4) {
                const c = BULB_COLORS[n % BULB_COLORS.length]!;
                const lit = (n + on) % 3 !== 0;
                fillRect(p, s * sw + x - 1, y + 1, 3, 3, lit ? c : tone(c, 0.45));
                if (lit) setPixel(p, s * sw + x, y + 1, '#ffffff');
                n++;
            }
        }
    }
    return p;
};

/** The crowd behind the barrier: heads, hats and raised arms. `f` 0/1 is a cheer frame. */
export const drawCrowd = (w: number, h: number, f: number) => {
    const p = createPixels(w, h);
    const rng = createRng(77);
    const skins = ['#8a5634', '#6a3e24', '#a8703f', '#5a321c'];
    const shirts = ['#3a6ad0', '#d04a5a', '#e0b030', '#3aa070', '#8a4ad0', '#e07a30', '#f0f0f0'];
    for (let row = 0; row < 2; row++) {
        for (let x = 4 - row * 6; x < w; x += 11) {
            const jx = x + rng.int(-2, 2);
            const up = (rng.next() < 0.35 ? 1 : 0) * (f ? 1 : 0);
            const bob = f && rng.next() < 0.5 ? -2 : 0;
            const y = h - 6 - row * 8 + bob;
            const skin = skins[rng.int(0, skins.length - 1)]!;
            const shirt = row ? tone(shirts[rng.int(0, shirts.length - 1)]!, 0.55) : tone(shirts[rng.int(0, shirts.length - 1)]!, 0.75);
            fillRect(p, jx - 4, y, 9, 10, shirt);
            fillCircle(p, jx, y - 3, 3, row ? tone(skin, 0.6) : skin);
            if (rng.next() < 0.4) {
                // a straw hat
                fillRect(p, jx - 5, y - 5, 11, 1, row ? '#8a7438' : '#d8b860');
                fillRect(p, jx - 2, y - 8, 5, 3, row ? '#8a7438' : '#d8b860');
            } else fillRect(p, jx - 3, y - 6, 7, 2, '#1a0f14');
            if (up) {
                drawLine(p, jx + 4, y, jx + 7, y - 9, row ? tone(skin, 0.6) : skin);
                drawLine(p, jx - 4, y, jx - 7, y - 9, row ? tone(skin, 0.6) : skin);
            }
        }
    }
    return p;
};

/** The wooden barrier between the crowd and the ring. */
export const drawFence = (w: number, h: number) => {
    const p = createPixels(w, h);
    for (let x = 0; x < w; x += 16) {
        fillRect(p, x, 0, 4, h, '#5a3a20');
        fillRect(p, x, 0, 1, h, '#7a5030');
    }
    for (const y of [2, Math.floor(h / 2) + 1]) {
        fillRect(p, 0, y, w, 4, TORO.wood);
        fillRect(p, 0, y, w, 1, '#b07a48');
        fillRect(p, 0, y + 3, w, 1, '#5a3a20');
    }
    // a hand-painted sign: TORO
    const sx = Math.floor(w / 2) - 30;
    fillRect(p, sx, 0, 60, h, '#f0e0c0');
    fillRect(p, sx, 0, 60, 1, '#ffffff');
    fillRect(p, sx, h - 1, 60, 1, '#a08860');
    return p;
};

/** The inflatable mattress around the bull: red, with yellow seams and a blue rim. */
export const drawMattress = (w: number, h: number) => {
    const p = createPixels(w, h);
    fillEllipse(p, w / 2, h / 2 + 2, w / 2 - 1, h / 2 - 2, '#1e4ab8');
    fillEllipse(p, w / 2, h / 2, w / 2 - 3, h / 2 - 4, '#e0303c');
    fillEllipse(p, w / 2, h / 2 - 2, w / 2 - 12, h / 2 - 8, '#ff5560');
    for (let i = 1; i < 8; i++) {
        const x = (w / 8) * i;
        const dy = Math.sqrt(Math.max(0, 1 - Math.pow((x - w / 2) / (w / 2 - 4), 2))) * (h / 2 - 5);
        drawLine(p, x, h / 2 - dy + 1, x, h / 2 + dy - 1, '#ffcf3f');
    }
    fillEllipse(p, w / 2 - 50, h / 2 - 6, 40, 2, '#ff8a90');
    return p;
};

/** The bull's stand: a steel pole and a round base. */
export const drawStand = () => {
    const p = createPixels(36, 34);
    fillEllipse(p, 18, 29, 17, 4, '#3a3a4a');
    fillEllipse(p, 18, 28, 15, 3, '#6a6a80');
    fillRect(p, 14, 0, 8, 28, '#7a7a90');
    fillRect(p, 14, 0, 2, 28, '#b0b0c8');
    fillRect(p, 20, 0, 2, 28, '#4a4a5a');
    for (let y = 4; y < 26; y += 7) fillRect(p, 14, y, 8, 1, '#5a5a6e');
    return p;
};

// ---------- El Chúcaro, the mechanical bull ----------

const HIDE = { base: '#3a2418', dark: '#24140c', light: '#5e3a24', shine: '#8a5a38' };

/** The bull's barrel and its saddle blanket, from the front (behind the rider). */
export const drawBullBody = () => {
    const p = createPixels(80, 40);
    fillEllipse(p, 40, 22, 37, 16, HIDE.dark);
    fillEllipse(p, 40, 20, 35, 15, HIDE.base);
    fillEllipse(p, 33, 15, 20, 7, HIDE.light);
    fillEllipse(p, 28, 13, 8, 3, HIDE.shine);
    // the blanket over the back, red with a yellow band
    poly(p, [[22, 6], [58, 6], [64, 26], [16, 26]], '#c8202c');
    poly(p, [[22, 6], [58, 6], [59, 9], [21, 9]], '#ff4b4b');
    drawLine(p, 18, 22, 62, 22, '#ffcf3f');
    drawLine(p, 17, 24, 63, 24, '#ffcf3f');
    for (let x = 20; x < 62; x += 5) setPixel(p, x, 23, '#c8202c');
    // rivets: it is a machine under the hide
    for (const [x, y] of [[8, 22], [72, 22], [12, 30], [68, 30], [40, 34]] as const) {
        setPixel(p, x, y, '#b0b0c8');
        setPixel(p, x + 1, y + 1, '#4a4a5a');
    }
    outlinePixels(p, TORO.ink);
    return p;
};

/**
 * The bull's head, from the front: wide horns, red electric eyes, a brass nose ring.
 * `f` 0 is calm, 1 is snorting (eyes bright, nostrils steaming, head down for a buck).
 */
export const drawBullHead = (f: number) => {
    const p = createPixels(70, 44);
    const cx = 35;
    const top = f ? 9 : 7;
    // horns: thick at the head, curving out and up, pale tips
    for (const s of [-1, 1]) {
        for (let i = 0; i <= 20; i++) {
            const k = i / 20;
            const x = cx + s * (9 + k * 24);
            const y = top + 8 - Math.sin(k * Math.PI * 0.75) * 9 - k * k * 4;
            const r = 3.4 - k * 2.6;
            fillCircle(p, x, y, Math.max(1, r), k > 0.7 ? '#fff4dc' : k > 0.4 ? '#e8d8b0' : '#c8b088');
        }
    }
    // the head: broad forehead, narrowing to the muzzle
    poly(p, [[cx - 13, top + 2], [cx + 13, top + 2], [cx + 11, top + 22], [cx + 8, top + 32], [cx - 8, top + 32], [cx - 11, top + 22]], HIDE.base);
    poly(p, [[cx - 10, top + 3], [cx + 2, top + 3], [cx - 2, top + 20], [cx - 9, top + 20]], HIDE.light);
    // a white blaze down the face
    poly(p, [[cx - 3, top + 4], [cx + 3, top + 4], [cx + 1, top + 16], [cx - 1, top + 16]], '#e8dcc8');
    // ears
    for (const s of [-1, 1]) poly(p, [[cx + s * 12, top + 5], [cx + s * 21, top + 9], [cx + s * 13, top + 12]], HIDE.light);
    // the muzzle
    fillEllipse(p, cx, top + 30, 10, 6, '#5a3a30');
    fillEllipse(p, cx, top + 29, 8, 4, '#7a5444');
    fillCircle(p, cx - 4, top + 31, 2, '#1a0a08');
    fillCircle(p, cx + 4, top + 31, 2, '#1a0a08');
    // the brass ring
    for (let a = 0; a < 20; a++) {
        const ang = (a / 20) * Math.PI;
        setPixel(p, cx + Math.cos(ang) * 4, top + 34 + Math.sin(ang) * 4, a % 4 ? '#ffcf3f' : '#c8902a');
    }
    // eyes: lamps
    for (const s of [-1, 1]) {
        fillRect(p, cx + s * 7 - 2, top + 11, 5, 3, '#1a0a0a');
        fillRect(p, cx + s * 7 - 1, top + 12, 3, 1, f ? '#ffffff' : '#ff3a2a');
        if (f) {
            setPixel(p, cx + s * 7 - 2, top + 12, '#ff3a2a');
            setPixel(p, cx + s * 7 + 2, top + 12, '#ff3a2a');
        }
    }
    // a bolt in the forehead
    setPixel(p, cx, top + 6, '#b0b0c8');
    // steam from the nostrils when it snorts
    if (f)
        for (const s of [-1, 1]) {
            fillCircle(p, cx + s * 10, top + 36, 2, 'rgba(255,255,255,0.7)');
            fillCircle(p, cx + s * 14, top + 38, 2, 'rgba(255,255,255,0.45)');
            setPixel(p, cx + s * 17, top + 39, 'rgba(255,255,255,0.3)');
        }
    outlinePixels(p, TORO.ink);
    return p;
};

// ---------- Mayra, the rider ----------

export type TPose = 'ride' | 'grip' | 'hat' | 'fall';

const SKIN = { base: '#b0714a', dark: '#8a5434', light: '#c88a5e' };
const SHIRT = { base: '#2bb5c8', dark: '#1a8296', light: '#6ad8e4' };
const JEANS = { base: '#2a4a8a', dark: '#1a3060' };
const HAT = { base: '#e0bc62', dark: '#b08a3a', band: '#c8202c' };
/** The rider's size; her hips are at RIDER_HIP from the top. */
export const RIDER_W = 72;
export const RIDER_H = 62;
export const RIDER_HIP = 40;

const hatAt = (p: TPixels, x: number, y: number, tilt = 0) => {
    // a palm-straw hat: wide brim, round crown, red band
    poly(p, [[x - 10, y + 1 + tilt], [x + 10, y + 1 - tilt], [x + 9, y + 3 - tilt], [x - 9, y + 3 + tilt]], HAT.base);
    fillRect(p, x - 5, y - 5, 11, 6, HAT.base);
    fillRect(p, x - 4, y - 7, 9, 2, HAT.base);
    fillRect(p, x + 2, y - 6, 3, 7, HAT.dark);
    fillRect(p, x - 5, y - 1, 11, 2, HAT.band);
    drawLine(p, x - 10, y + 3 + tilt, x + 10, y + 3 - tilt, HAT.dark);
};

const arm = (p: TPixels, x0: number, y0: number, x1: number, y1: number, hand = true) => {
    drawLine(p, x0, y0, x1, y1, SHIRT.base);
    drawLine(p, x0 + 1, y0, x1 + 1, y1, SHIRT.dark);
    drawLine(p, x0, y0 + 1, x1, y1 + 1, SHIRT.base);
    if (hand) fillCircle(p, x1, y1, 2, SKIN.base);
};

/** Mayra, from the front, sitting on the bull. Her hips are the turning point. */
export const drawRider = (pose: TPose) => {
    const p = createPixels(RIDER_W, RIDER_H);
    const cx = RIDER_W / 2;
    const hip = RIDER_HIP;
    // legs, around the bull's barrel, boots hanging
    if (pose !== 'fall') {
        for (const s of [-1, 1]) {
            poly(p, [[cx + s * 3, hip - 2], [cx + s * 26, hip + 2], [cx + s * 30, hip + 12], [cx + s * 24, hip + 12], [cx + s * 3, hip + 5]], JEANS.base);
            drawLine(p, cx + s * 6, hip + 4, cx + s * 24, hip + 10, JEANS.dark);
            // boot
            poly(p, [[cx + s * 25, hip + 10], [cx + s * 31, hip + 10], [cx + s * 33, hip + 19], [cx + s * 26, hip + 19]], '#6a3a1a');
            fillRect(p, Math.min(cx + s * 25, cx + s * 34), hip + 18, 9, 2, '#3a1a0a');
            setPixel(p, cx + s * 28, hip + 13, '#c8a060');
        }
    } else {
        for (const s of [-1, 1]) {
            poly(p, [[cx + s * 2, hip - 2], [cx + s * 14, hip - 14], [cx + s * 18, hip - 10], [cx + s * 5, hip + 4]], JEANS.base);
            poly(p, [[cx + s * 14, hip - 14], [cx + s * 18, hip - 22], [cx + s * 22, hip - 18], [cx + s * 18, hip - 10]], '#6a3a1a');
        }
    }
    // belt and buckle
    fillRect(p, cx - 7, hip - 3, 14, 3, '#3a1a0a');
    fillRect(p, cx - 2, hip - 3, 4, 3, '#ffcf3f');
    // torso: hunched when gripping
    const lean = pose === 'grip' ? 3 : 0;
    const sh = hip - 18 + lean; // shoulders
    poly(p, [[cx - 7, hip - 3], [cx + 7, hip - 3], [cx + 9, sh + 2], [cx - 9, sh + 2]], SHIRT.base);
    poly(p, [[cx + 3, hip - 3], [cx + 7, hip - 3], [cx + 9, sh + 2], [cx + 4, sh + 2]], SHIRT.dark);
    poly(p, [[cx - 7, sh + 3], [cx - 3, sh + 3], [cx - 4, hip - 4], [cx - 6, hip - 4]], SHIRT.light);
    // the collar and buttons
    poly(p, [[cx - 3, sh + 1], [cx + 3, sh + 1], [cx, sh + 5]], '#fff1dc');
    for (let y = sh + 6; y < hip - 4; y += 3) setPixel(p, cx, y, '#fff1dc');
    // the bandana
    fillRect(p, cx - 3, sh, 7, 2, '#c8202c');
    // head, braid and face
    const hy = sh - 6;
    fillRect(p, cx - 1, sh - 2, 3, 3, SKIN.dark);
    fillEllipse(p, cx, hy, 5, 6, SKIN.base);
    fillRect(p, cx + 2, hy - 3, 3, 8, SKIN.dark);
    // hair either side and the braid over the shoulder
    fillRect(p, cx - 6, hy - 4, 2, 7, '#1a0f14');
    fillRect(p, cx + 5, hy - 4, 2, 7, '#1a0f14');
    for (let i = 0; i < 6; i++) fillRect(p, cx + 6 + (i % 2), sh + i * 2, 2, 2, i % 2 ? '#2a1a20' : '#1a0f14');
    setPixel(p, cx + 7, sh + 12, '#c8202c');
    // eyes and mouth (open and shouting when the hat is up, an "o" when falling)
    setPixel(p, cx - 2, hy - 1, '#1a0f14');
    setPixel(p, cx + 2, hy - 1, '#1a0f14');
    if (pose === 'hat') fillRect(p, cx - 1, hy + 2, 3, 2, '#6a1a1a');
    else if (pose === 'fall') fillCircle(p, cx, hy + 3, 1, '#6a1a1a');
    else if (pose === 'grip') fillRect(p, cx - 1, hy + 3, 3, 1, '#6a1a1a');
    else {
        setPixel(p, cx - 1, hy + 3, '#6a1a1a');
        setPixel(p, cx + 1, hy + 3, '#6a1a1a');
        setPixel(p, cx, hy + 3, '#8a2a2a');
    }
    // arms
    if (pose === 'ride') {
        // left hand on the rope, right arm out for balance
        arm(p, cx - 8, sh + 3, cx - 4, hip - 1);
        arm(p, cx + 8, sh + 3, cx + 18, sh - 6);
        hatAt(p, cx, hy - 6);
    } else if (pose === 'grip') {
        arm(p, cx - 8, sh + 3, cx - 3, hip - 1);
        arm(p, cx + 8, sh + 3, cx + 3, hip - 1);
        hatAt(p, cx, hy - 6, 1);
    } else if (pose === 'hat') {
        // waving the hat high: ¡yiiijaa!
        arm(p, cx - 8, sh + 3, cx - 4, hip - 1);
        arm(p, cx + 8, sh + 3, cx + 16, sh - 16);
        hatAt(p, cx + 20, sh - 21, 2);
        // her hair, now uncovered
        fillEllipse(p, cx, hy - 5, 5, 2, '#1a0f14');
    } else {
        arm(p, cx - 8, sh + 3, cx - 20, sh - 8);
        arm(p, cx + 8, sh + 3, cx + 20, sh - 10);
        fillEllipse(p, cx, hy - 5, 5, 2, '#1a0f14');
    }
    outlinePixels(p, TORO.ink);
    return p;
};

/** The hat on its own, flying off in a fall. */
export const drawHat = () => {
    const p = createPixels(24, 14);
    hatAt(p, 12, 8);
    outlinePixels(p, TORO.ink);
    return p;
};

// ---------- Don Chilo, the announcer ----------

export type TChilo = 'habla' | 'grita' | 'ay';

/** Don Chilo's bust: cap, grey moustache, megaphone. `b` 0/1 moves his mouth. */
export const drawChilo = (mood: TChilo, b: number) => {
    const p = createPixels(34, 32);
    // shirt
    fillRect(p, 6, 24, 22, 8, '#f0f0f0');
    fillRect(p, 14, 24, 6, 3, '#d0d0d0');
    // face
    fillEllipse(p, 15, 15, 8, 9, '#a8683e');
    fillRect(p, 18, 9, 4, 12, '#8a5030');
    // cap (red, of the fiesta) with a yellow front
    fillRect(p, 7, 4, 17, 6, '#c8202c');
    fillRect(p, 7, 9, 21, 2, '#a01020');
    fillRect(p, 12, 5, 6, 3, '#ffcf3f');
    // eyes
    const brow = mood === 'ay' ? -1 : 0;
    fillRect(p, 10, 12 + brow, 3, 1, '#d8d8d8');
    fillRect(p, 17, 12 + brow, 3, 1, '#d8d8d8');
    setPixel(p, 11, 14, '#1a0f14');
    setPixel(p, 18, 14, '#1a0f14');
    // moustache and mouth
    fillRect(p, 10, 18, 11, 2, '#d8d8d8');
    setPixel(p, 9, 19, '#d8d8d8');
    setPixel(p, 21, 19, '#d8d8d8');
    if (b || mood === 'grita') fillRect(p, 13, 20, 5, mood === 'grita' ? 3 : 2, '#4a0a0a');
    // the megaphone, in front of his mouth when he shouts
    if (mood !== 'ay') {
        const mx = mood === 'grita' ? 18 : 22;
        const my = mood === 'grita' ? 18 : 22;
        poly(p, [[mx, my - 2], [mx + 10, my - 6], [mx + 10, my + 6], [mx, my + 2]], '#ffcf3f');
        poly(p, [[mx, my - 2], [mx + 10, my - 6], [mx + 10, my - 3], [mx, my]], '#fff0a0');
        fillRect(p, mx + 9, my - 6, 2, 13, '#c8902a');
        fillRect(p, mx - 2, my + 2, 3, 5, '#3a3a3a');
    } else {
        // hands on his head
        fillCircle(p, 7, 8, 2, '#a8683e');
        fillCircle(p, 24, 8, 2, '#a8683e');
    }
    outlinePixels(p, TORO.ink);
    return p;
};

// ---------- the HUD ----------

/** The balance bar: green in the middle, yellow, red at the ends. */
export const drawLevelBar = (w: number) => {
    const p = createPixels(w, 10);
    fillRect(p, 0, 0, w, 10, TORO.ink);
    for (let x = 1; x < w - 1; x++) {
        const k = Math.abs((x - w / 2) / (w / 2));
        const c = k < 0.3 ? '#2fa874' : k < 0.55 ? '#c8a020' : k < 0.8 ? '#d0602a' : '#c0283a';
        fillRect(p, x, 1, 1, 8, c);
        setPixel(p, x, 1, tone(c, 1.3));
        setPixel(p, x, 8, tone(c, 0.7));
    }
    // ticks
    for (const k of [0.3, 0.55, 0.8]) for (const s of [-1, 1]) drawLine(p, w / 2 + s * k * (w / 2), 1, w / 2 + s * k * (w / 2), 3, TORO.ink);
    fillRect(p, w / 2, 1, 1, 8, 'rgba(255,255,255,0.6)');
    return p;
};

/** The bubble that slides along the balance bar. */
export const drawBubble = () => {
    const p = createPixels(10, 10);
    fillCircle(p, 5, 5, 4, '#ffffff');
    fillCircle(p, 5, 5, 3, '#e8f8ff');
    setPixel(p, 4, 3, '#ffffff');
    outlinePixels(p, TORO.ink);
    return p;
};

/** A tiny straw hat, for the lives. */
export const drawMiniHat = () => {
    const p = createPixels(14, 9);
    fillRect(p, 1, 6, 12, 2, HAT.base);
    fillRect(p, 4, 2, 6, 4, HAT.base);
    fillRect(p, 4, 4, 6, 1, HAT.band);
    fillRect(p, 8, 2, 2, 4, HAT.dark);
    outlinePixels(p, TORO.ink);
    return p;
};

/** A soft round glow, for lights and fireworks. */
export const drawGlow = (r: number) => {
    const s = r * 2 + 1;
    const p = createPixels(s, s);
    for (let y = 0; y < s; y++)
        for (let x = 0; x < s; x++) {
            const d = Math.hypot(x - r, y - r) / r;
            if (d < 1) setPixel(p, x, y, `rgba(255,255,255,${(Math.pow(1 - d, 2) * 0.9).toFixed(3)})`);
        }
    return p;
};

/** A square bit, for confetti, sparks and dust. */
export const drawBit = (w: number, h: number) => createPixels(w, h, '#ffffff');

/** The menu's icon: El Chúcaro's head on a red card. */
export const drawToroIcon = () => {
    const head = drawBullHead(0);
    const p = createPixels(70, 46);
    fillEllipse(p, 35, 26, 30, 18, '#5a1420');
    fillEllipse(p, 35, 26, 26, 15, mix('#5a1420', '#c8202c', 0.5));
    blitPixels(p, head, 0, 2);
    return p;
};
