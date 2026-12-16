// Pixel art for Agitá la Chicha: a Jueves de Verbena at the old market of Masaya, at night. The
// stone wall with its pointed arches lit warm, papel picado and strings of bulbs, Doña Cande's
// chichería (a wooden counter, clay tinajas, bags of chicha hanging), Don Eusebio at his marimba de
// arco, Yari shaking the jar, and the customers who come to the counter.
import { createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { CHICHA } from './chicha-icon';
import { disc, line, oval, outline, put, rect, rng } from './fritanga-icon';
import { mix, tone } from './vuelo-art';

const PAPEL = ['#ff5c8a', '#ffd75e', '#7cf5d0', '#8ad8ff', '#b98cff', '#ffb38a'];
const BULBS = ['#ffd75e', '#ff8fb1', '#8ad8ff', '#7cf5d0', '#ffb38a'];

// ---------- the market at night ----------

/** The sky, the market's stone wall with its arches and towers, and the tiled floor. */
export const drawMarket = (w: number, h: number, floorY: number) => {
    const p = createPixels(w, h);
    // the sky: deep violet into a warm glow over the town
    const sky = ['#120a2a', '#1b1040', '#2a1652', '#3e1d60', '#5a2668'];
    const wallTop = Math.floor(h * 0.3);
    for (let y = 0; y < wallTop + 10; y++) {
        const k = y / (wallTop + 10);
        const i = Math.min(sky.length - 1, Math.floor(k * sky.length + (((y * 7) % 3) - 1) * 0.15));
        rect(p, 0, y, w, 1, sky[Math.max(0, i)]!);
    }
    const r = rng(17);
    for (let i = 0; i < 60; i++) put(p, Math.floor(r() * w), Math.floor(r() * wallTop * 0.9), '#ffffff', r() < 0.3 ? 0.9 : 0.4);
    // the wall: stone blocks, battlements on top, a tower at each side
    const stone = '#6a5a7a';
    const stoneL = '#7e6c8e';
    const stoneD = '#4a3e5a';
    rect(p, 0, wallTop, w, floorY - wallTop, stone);
    for (let x = 0; x < w; x += 12) rect(p, x, wallTop - 6, 7, 6, stone);
    for (const tx of [10, w - 40]) {
        rect(p, tx, wallTop - 26, 30, 26, stoneL);
        for (let x = tx; x < tx + 30; x += 8) rect(p, x, wallTop - 32, 5, 6, stoneL);
        rect(p, tx + 11, wallTop - 18, 8, 12, '#2a1a3a');
        oval(p, tx + 15, wallTop - 18, 4, 4, '#2a1a3a');
        rect(p, tx + 12, wallTop - 15, 6, 9, '#ffb84a', 0.9);
    }
    // block lines
    for (let y = wallTop + 4; y < floorY; y += 7) {
        rect(p, 0, y, w, 1, stoneD, 0.6);
        const off = ((y / 7) | 0) % 2 ? 0 : 7;
        for (let x = off; x < w; x += 14) rect(p, x, y - 6, 1, 6, stoneD, 0.5);
    }
    // the pointed arches, each lit warm from inside
    const archW = 34;
    const archTop = wallTop + 18;
    for (let ax = 6; ax + archW < w; ax += archW + 14) {
        const cx = ax + archW / 2;
        for (let y = archTop; y < floorY; y++) {
            let half = archW / 2;
            if (y < archTop + 16) {
                const k = (y - archTop) / 16;
                half = (archW / 2) * Math.sqrt(1 - (1 - k) * (1 - k));
            }
            const k = (y - archTop) / (floorY - archTop);
            rect(p, Math.round(cx - half), y, Math.round(half * 2), 1, mix('#ffb84a', '#c8603a', k));
        }
        // the frame of the arch
        for (let y = archTop; y < floorY; y++) {
            let half = archW / 2;
            if (y < archTop + 16) {
                const k = (y - archTop) / 16;
                half = (archW / 2) * Math.sqrt(1 - (1 - k) * (1 - k));
            }
            put(p, cx - half - 1, y, stoneL);
            put(p, cx + half, y, stoneL);
        }
        // people far away inside, in silhouette
        const n = 1 + Math.floor(r() * 3);
        for (let i = 0; i < n; i++) {
            const px = ax + 6 + Math.floor(r() * (archW - 12));
            const ph = 14 + Math.floor(r() * 6);
            rect(p, px - 2, floorY - ph + 5, 5, ph - 5, '#5a2a2a', 0.8);
            disc(p, px, floorY - ph + 3, 2.2, '#5a2a2a', 0.8);
        }
    }
    // the floor: big clay tiles
    for (let y = floorY; y < h; y++) {
        const k = (y - floorY) / Math.max(1, h - floorY);
        rect(p, 0, y, w, 1, mix('#7a3c2a', '#4a2018', k));
    }
    for (let y = floorY + 4; y < h; y += 8) rect(p, 0, y, w, 1, '#3a1810', 0.5);
    for (let x = 0; x < w; x += 16) rect(p, x, floorY, 1, h - floorY, '#3a1810', 0.35);
    return p;
};

/** A row of papel picado across the top, swaying in two frames. */
export const drawPapel = (w: number, f: number) => {
    const p = createPixels(w, 18);
    for (let x = 0; x < w; x++) put(p, x, 2 + Math.round(Math.sin((x / w) * Math.PI) * 3), '#2a1a3a');
    let i = 0;
    for (let x = 2; x < w - 10; x += 13, i++) {
        const y = 3 + Math.round(Math.sin((x / w) * Math.PI) * 3);
        const c = PAPEL[i % PAPEL.length]!;
        const sway = f ? (i % 2 ? 1 : -1) : 0;
        for (let yy = 0; yy < 11; yy++) {
            const half = yy < 8 ? 5 : 5 - (yy - 7) * 2;
            if (half <= 0) continue;
            for (let xx = -half; xx < half; xx++) {
                // little cut-outs
                if (yy > 2 && yy < 7 && (xx + yy) % 4 === 0) continue;
                put(p, x + 5 + xx + (yy > 5 ? sway : 0), y + yy, c, 0.95);
            }
        }
    }
    return p;
};

/** A string of bulbs that sags across, `on` picks which ones glow. */
export const drawBulbs = (w: number, on: number) => {
    const p = createPixels(w, 16);
    let i = 0;
    for (let x = 0; x < w; x++) {
        const y = 3 + Math.round(Math.sin(((x % 96) / 96) * Math.PI) * 8);
        put(p, x, y, '#1a1028');
        if (x % 12 === 6) {
            const c = BULBS[i % BULBS.length]!;
            const lit = (i + on) % 3 !== 0;
            disc(p, x, y + 3, lit ? 2.2 : 1.6, lit ? c : tone(c, 0.45));
            if (lit) put(p, x - 1, y + 2, '#ffffff', 0.8);
            i++;
        }
    }
    return p;
};

/** A soft round glow, for lights and hits. */
export const drawGlow = (r: number) => {
    const s = r * 2 + 1;
    const p = createPixels(s, s);
    for (let y = 0; y < s; y++)
        for (let x = 0; x < s; x++) {
            const d = Math.hypot(x - r, y - r) / r;
            if (d < 1) put(p, x, y, '#ffffff', Math.pow(1 - d, 2) * 0.9);
        }
    return p;
};

/** A square bit, for drops, confetti and sparks. */
export const drawBit = (w: number, h: number) => createPixels(w, h, '#ffffff');

// ---------- the chichería ----------

/** Doña Cande's counter: planks, a painted sign, clay tinajas and bags hanging from a pole. */
export const drawCounter = (w: number, h: number) => {
    const p = createPixels(w, h + 30);
    const top = 30;
    // the pole the bags hang from (it stands at each end)
    rect(p, 2, 0, 3, top, CHICHA.woodD);
    rect(p, w - 5, 0, 3, top, CHICHA.woodD);
    rect(p, 2, 2, w - 4, 2, CHICHA.woodD);
    const bags = ['#ff8fb1', '#c08a5a', '#e8247e', '#d8b48a', '#ffb02e', '#8a5234'];
    for (let i = 0; i < 6; i++) {
        const x = 16 + i * Math.floor((w - 32) / 5);
        if (Math.abs(x - w / 2) < 30) continue;
        line(p, x, 4, x, 9, '#e8e8f0');
        oval(p, x, 17, 4, 5, bags[i]!);
        rect(p, x - 3, 11, 7, 5, bags[i]!);
        put(p, x - 2, 13, '#ffffff', 0.7);
        put(p, x - 2, 14, '#ffffff', 0.7);
    }
    // the counter's top
    rect(p, 0, top, w, 5, CHICHA.woodL);
    rect(p, 0, top, w, 1, '#e0a060');
    rect(p, 0, top + 5, w, 2, CHICHA.woodD);
    // the front: planks
    for (let x = 0; x < w; x += 9) {
        rect(p, x, top + 7, 8, h - 7, x % 18 ? CHICHA.wood : tone(CHICHA.wood, 0.9));
        rect(p, x + 8, top + 7, 1, h - 7, CHICHA.woodD);
    }
    // the sign, painted in bright letters on a board
    const sx = Math.floor(w / 2) - 40;
    rect(p, sx, top + 11, 80, 15, '#2a7a6a');
    rect(p, sx + 1, top + 12, 78, 13, '#38a08a');
    // flowers painted at the corners of the sign
    for (const fx of [sx + 4, sx + 75]) {
        for (let k = 0; k < 5; k++) disc(p, fx + Math.cos(k * 1.26) * 2, top + 18 + Math.sin(k * 1.26) * 2, 1.2, '#ff8fb1');
        put(p, fx, top + 18, '#ffd75e');
    }
    // clay tinajas at the ends of the counter
    for (const cx of [12, w - 12]) {
        oval(p, cx, top - 8, 9, 9, '#b8582e');
        rect(p, cx - 4, top - 19, 9, 4, '#a04a26');
        oval(p, cx, top - 8, 9, 9, '#b8582e');
        line(p, cx - 7, top - 10, cx + 7, top - 10, '#e8d0a0');
        line(p, cx - 7, top - 7, cx + 7, top - 7, '#5a2a14');
        put(p, cx - 5, top - 12, '#ffffff', 0.4);
        put(p, cx - 5, top - 11, '#ffffff', 0.4);
    }
    return p;
};

// ---------- Don Eusebio's marimba ----------

/** Keys on the marimba, left (low) to right (high). */
export const MARIMBA = { w: 108, h: 58, keys: 14, keyX0: 6, keyW: 6, keyGap: 1, keyY: 10 };

/** The marimba de arco: wooden keys on a frame, gourds hanging under them, the arch to hold it. */
export const drawMarimba = () => {
    const p = createPixels(MARIMBA.w, MARIMBA.h);
    const { keys, keyX0, keyW, keyGap, keyY } = MARIMBA;
    // the arch (it rests on the player's waist)
    for (let k = 0; k <= 40; k++) {
        const t = k / 40;
        const x = 4 + t * (MARIMBA.w - 8);
        const y = keyY + 12 + Math.sin(t * Math.PI) * 30;
        put(p, x, y, CHICHA.woodD);
        put(p, x, y + 1, CHICHA.woodD);
    }
    // the frame
    rect(p, 2, keyY + 6, MARIMBA.w - 4, 4, CHICHA.woodD);
    rect(p, 2, keyY - 1, MARIMBA.w - 4, 2, CHICHA.woodD);
    // the gourds, longer under the low keys
    for (let i = 0; i < keys; i++) {
        const x = keyX0 + i * (keyW + keyGap) + keyW / 2;
        const len = 26 - i * 1.3;
        rect(p, x - 2, keyY + 10, 4, len, '#c89a4a');
        oval(p, x, keyY + 10 + len, 3, 3, '#a8782a');
        put(p, x - 1, keyY + 12, '#e8c070');
        rect(p, x - 2, keyY + 10 + len * 0.5, 4, 1, '#6a4a1a');
    }
    // the keys
    for (let i = 0; i < keys; i++) {
        const x = keyX0 + i * (keyW + keyGap);
        const hgt = 9 - Math.floor(i / 5);
        rect(p, x, keyY - hgt + 6, keyW, hgt, '#d08a48');
        rect(p, x, keyY - hgt + 6, keyW, 1, '#f0b878');
        rect(p, x, keyY + 5, keyW, 1, '#8a4a20');
    }
    outline(p, CHICHA.ink, 0.85);
    return p;
};

/** One key lit, to be placed over the struck one. */
export const drawKeyGlow = () => createPixels(MARIMBA.keyW, 9, '#ffffff');

/** A mallet: a cane stick with a rubber ball; held by its bottom end. */
export const drawMallet = () => {
    const p = createPixels(5, 16);
    rect(p, 2, 3, 1, 13, '#e8c890');
    disc(p, 2.5, 2.5, 2.2, '#3a2a44');
    put(p, 1, 1, '#8a7aa0');
    return p;
};

/** Don Eusebio, the old marimbero: straw hat, white guayabera, arms forward to the keys. */
export const drawEusebio = (f: number) => {
    const p = createPixels(48, 46);
    const skin = '#b8784a';
    const skinD = '#8a5230';
    // body
    rect(p, 12, 26, 24, 20, '#f0ece0');
    rect(p, 12, 26, 24, 2, '#d8d0c0');
    for (const x of [16, 31]) rect(p, x, 30, 1, 16, '#d8d0c0');
    // arms reaching forward and down
    rect(p, 6, 28, 7, 6, '#f0ece0');
    rect(p, 35, 28, 7, 6, '#f0ece0');
    rect(p, 4, 33, 6, 8, '#f0ece0');
    rect(p, 38, 33, 6, 8, '#f0ece0');
    disc(p, 7, 42, 2.6, skin);
    disc(p, 41, 42, 2.6, skin);
    // head
    oval(p, 24, 18, 7, 8, skin);
    rect(p, 18, 21, 12, 3, '#e8e8e8');
    // mustache, white
    rect(p, 20, 21, 8, 2, '#f4f4f4');
    // eyes, half closed (he plays by ear)
    rect(p, 20, 17, 2, 1, f ? CHICHA.ink : skinD);
    rect(p, 26, 17, 2, 1, f ? CHICHA.ink : skinD);
    put(p, 24, 19, skinD);
    // the straw hat
    oval(p, 24, 11, 15, 3, '#e8c870');
    oval(p, 24, 8, 8, 5, '#e8c870');
    rect(p, 16, 9, 16, 2, '#7a3a2a');
    rect(p, 14, 11, 20, 1, '#c8a050');
    outline(p, CHICHA.ink, 0.9);
    return p;
};

// ---------- Yari ----------

/** Yari, behind the counter: braids, a ribbon, an embroidered blouse. Her hands are apart. */
export const drawYari = (mood: 'calma' | 'feliz' | 'ay', blink: boolean) => {
    const p = createPixels(56, 60);
    const skin = '#c88a5a';
    const skinD = '#9a5e38';
    const hair = '#2a1410';
    // shoulders and blouse
    rect(p, 12, 36, 32, 24, '#fff4e2');
    rect(p, 12, 36, 32, 3, '#ff5c8a');
    for (let x = 14; x < 42; x += 4) {
        put(p, x, 40, '#7cf5d0');
        put(p, x + 2, 41, '#ffd75e');
    }
    // the arms, down towards the jar
    rect(p, 6, 38, 7, 14, '#fff4e2');
    rect(p, 43, 38, 7, 14, '#fff4e2');
    rect(p, 5, 50, 6, 10, skin);
    rect(p, 45, 50, 6, 10, skin);
    // neck and head
    rect(p, 24, 30, 8, 7, skinD);
    oval(p, 28, 21, 10, 11, skin);
    // hair: a parting, two braids
    oval(p, 28, 14, 11, 7, hair);
    rect(p, 17, 14, 3, 12, hair);
    rect(p, 36, 14, 3, 12, hair);
    for (const bx of [15, 39]) {
        for (let y = 24; y < 44; y += 3) oval(p, bx + 1, y, 2, 2, hair);
        disc(p, bx + 1, 45, 2, '#ff5c8a');
    }
    // a ribbon
    disc(p, 36, 9, 2.5, '#ffd75e');
    disc(p, 40, 10, 2, '#ffd75e');
    // face
    if (blink) {
        rect(p, 22, 21, 3, 1, CHICHA.ink);
        rect(p, 31, 21, 3, 1, CHICHA.ink);
    } else {
        rect(p, 22, 20, 3, 3, '#ffffff');
        rect(p, 31, 20, 3, 3, '#ffffff');
        rect(p, 23, 20, 2, 3, CHICHA.ink);
        rect(p, 32, 20, 2, 3, CHICHA.ink);
    }
    disc(p, 21, 25, 1.5, '#ff8fa0', 0.6);
    disc(p, 35, 25, 1.5, '#ff8fa0', 0.6);
    if (mood === 'feliz') {
        rect(p, 25, 26, 6, 1, CHICHA.ink);
        rect(p, 26, 27, 4, 1, '#c83a4a');
    } else if (mood === 'ay') {
        oval(p, 28, 27, 2, 2, CHICHA.ink);
    } else rect(p, 26, 27, 4, 1, skinD);
    outline(p, CHICHA.ink, 0.9);
    return p;
};

/** One of Yari's hands, holding the jar's side. */
export const drawHand = (flip: boolean) => {
    const p = createPixels(8, 9);
    const skin = '#c88a5a';
    oval(p, 4, 4, 3.4, 3.6, skin);
    for (let y = 2; y < 8; y += 2) put(p, flip ? 1 : 6, y, '#9a5e38');
    outline(p, CHICHA.ink, 0.9);
    return p;
};

// ---------- the customers ----------

export type TCara = 'espera' | 'feliz' | 'enojo';

const LOOKS = [
    // a farmer with a cap
    { skin: '#b07040', shirt: '#4a8ad8', pants: '#3a3050', hat: 'gorra', hair: '#1a1010', hatColor: '#ff5c3a' },
    // a señora with a shawl
    { skin: '#c88a5a', shirt: '#b04a8a', pants: '#4a2a3a', hat: 'rebozo', hair: '#3a2018', hatColor: '#7cf5d0' },
    // a boy
    { skin: '#d49a6a', shirt: '#ffd75e', pants: '#2a5a8a', hat: 'nada', hair: '#1a1010', hatColor: '' },
    // a young woman with flowers in her hair
    { skin: '#a8683a', shirt: '#38a08a', pants: '#2a2a4a', hat: 'flor', hair: '#120808', hatColor: '#ff8fb1' },
    // an old man with a sombrero
    { skin: '#9a6038', shirt: '#f0ece0', pants: '#5a4a3a', hat: 'sombrero', hair: '#d8d8d8', hatColor: '#e8c870' },
] as const;
export const CUSTOMER_LOOKS = LOOKS.length;

/** A customer at the end of the counter, `look` 0..4, with a face for how the order is going. */
export const drawCustomer = (look: number, cara: TCara, step: number) => {
    const L = LOOKS[look % LOOKS.length]!;
    const kid = L.hat === 'nada';
    const p = createPixels(40, 76);
    const top = kid ? 20 : 0;
    const bob = step ? 1 : 0;
    // legs
    rect(p, 14, 54 + top / 3, 5, 22 - top / 3, L.pants);
    rect(p, 22, 54 + top / 3, 5, 22 - top / 3, L.pants);
    rect(p, 13, 74, 7, 2, CHICHA.ink);
    rect(p, 21, 74, 7, 2, CHICHA.ink);
    // body
    rect(p, 10, 28 + top + bob, 21, 28 - top + 2, L.shirt);
    rect(p, 6, 30 + top + bob, 5, 16, L.shirt);
    rect(p, 30, 30 + top + bob, 5, 16, L.shirt);
    disc(p, 8, 47 + top + bob, 2.4, L.skin);
    disc(p, 32, 47 + top + bob, 2.4, L.skin);
    if (L.hat === 'rebozo') {
        rect(p, 8, 28 + bob, 25, 8, L.hatColor);
        for (let x = 9; x < 32; x += 3) put(p, x, 36 + bob, tone(L.hatColor, 0.7));
    }
    // head
    const hy = 18 + top + bob;
    oval(p, 20, hy, 8, 9, L.skin);
    // hair
    oval(p, 20, hy - 6, 8, 4, L.hair);
    if (L.hat === 'gorra') {
        rect(p, 12, hy - 10, 16, 5, L.hatColor);
        rect(p, 20, hy - 6, 11, 2, L.hatColor);
    } else if (L.hat === 'sombrero') {
        oval(p, 20, hy - 6, 14, 3, L.hatColor);
        oval(p, 20, hy - 9, 7, 4, L.hatColor);
        rect(p, 13, hy - 8, 14, 1, '#7a3a2a');
    } else if (L.hat === 'flor') {
        rect(p, 11, hy - 4, 3, 14, L.hair);
        disc(p, 27, hy - 6, 2.5, L.hatColor);
        put(p, 27, hy - 6, '#ffd75e');
    }
    // face
    const eye = cara === 'enojo' ? '#7a1010' : CHICHA.ink;
    rect(p, 16, hy, 2, 2, eye);
    rect(p, 23, hy, 2, 2, eye);
    if (cara === 'enojo') {
        line(p, 15, hy - 2, 18, hy - 1, CHICHA.ink);
        line(p, 25, hy - 2, 22, hy - 1, CHICHA.ink);
        rect(p, 18, hy + 5, 5, 1, CHICHA.ink);
        put(p, 17, hy + 6, CHICHA.ink);
        put(p, 23, hy + 6, CHICHA.ink);
    } else if (cara === 'feliz') {
        rect(p, 17, hy + 4, 7, 1, CHICHA.ink);
        rect(p, 18, hy + 5, 5, 1, '#c83a4a');
        disc(p, 14, hy + 3, 1.4, '#ff8fa0', 0.6);
        disc(p, 26, hy + 3, 1.4, '#ff8fa0', 0.6);
    } else rect(p, 18, hy + 5, 4, 1, tone(L.skin, 0.6));
    if (L.hat === 'sombrero') rect(p, 16, hy + 3, 9, 2, '#e8e8e8');
    outline(p, CHICHA.ink, 0.9);
    return p;
};

/** The order bubble over a customer: room for up to three bags. */
export const drawOrderBubble = () => {
    const p = createPixels(46, 26);
    rect(p, 2, 1, 42, 19, CHICHA.cream);
    rect(p, 1, 2, 44, 17, CHICHA.cream);
    for (let i = 0; i < 5; i++) rect(p, 8 + i, 20 + i, 5 - i, 1, CHICHA.cream);
    outline(p, CHICHA.ink, 0.9);
    return p;
};

// ---------- faces for the story ----------

export type TQuien = 'cande' | 'eusebio' | 'yari';

/** A face for the story's box, `b` 0/1 for the mouth while talking. */
export const drawFace = (who: TQuien, b: number) => {
    const p = createPixels(28, 28);
    if (who === 'cande') {
        const skin = '#b8784a';
        oval(p, 14, 15, 10, 11, skin);
        // grey hair in a bun, a flower
        oval(p, 14, 7, 11, 6, '#c8c0c8');
        disc(p, 14, 2, 4, '#c8c0c8');
        rect(p, 3, 8, 3, 9, '#c8c0c8');
        rect(p, 22, 8, 3, 9, '#c8c0c8');
        disc(p, 21, 4, 2.6, '#ff5c8a');
        put(p, 21, 4, '#ffd75e');
        // glasses
        for (const ex of [9, 19]) {
            disc(p, ex, 14, 3, '#ffffff', 0.7);
            put(p, ex, 14, CHICHA.ink);
            put(p, ex + 1, 14, CHICHA.ink);
        }
        line(p, 12, 13, 16, 13, '#8a6a3a');
        disc(p, 7, 19, 1.6, '#ff8fa0', 0.6);
        disc(p, 21, 19, 1.6, '#ff8fa0', 0.6);
        rect(p, 11, 21, 6, b ? 2 : 1, b ? '#7a2a2a' : '#7a4a2a');
        rect(p, 4, 25, 20, 3, '#38a08a');
    } else if (who === 'eusebio') {
        const skin = '#b8784a';
        oval(p, 14, 16, 9, 10, skin);
        oval(p, 14, 7, 14, 3, '#e8c870');
        oval(p, 14, 4, 7, 4, '#e8c870');
        rect(p, 7, 5, 14, 2, '#7a3a2a');
        rect(p, 9, 14, 3, 1, CHICHA.ink);
        rect(p, 17, 14, 3, 1, CHICHA.ink);
        rect(p, 9, 19, 11, 2, '#f4f4f4');
        rect(p, 11, 22, 7, b ? 2 : 1, b ? '#7a2a2a' : '#7a4a2a');
        rect(p, 5, 25, 18, 3, '#f0ece0');
    } else {
        const skin = '#c88a5a';
        oval(p, 14, 15, 10, 11, skin);
        oval(p, 14, 7, 11, 6, '#2a1410');
        rect(p, 3, 8, 3, 14, '#2a1410');
        rect(p, 22, 8, 3, 14, '#2a1410');
        disc(p, 22, 3, 2.5, '#ffd75e');
        rect(p, 8, 13, 3, 3, '#ffffff');
        rect(p, 17, 13, 3, 3, '#ffffff');
        rect(p, 9, 13, 2, 3, CHICHA.ink);
        rect(p, 18, 13, 2, 3, CHICHA.ink);
        disc(p, 7, 19, 1.6, '#ff8fa0', 0.6);
        disc(p, 21, 19, 1.6, '#ff8fa0', 0.6);
        rect(p, 11, 21, 6, b ? 2 : 1, b ? '#c83a4a' : '#9a5e38');
        rect(p, 4, 25, 20, 3, '#fff4e2');
        rect(p, 4, 25, 20, 1, '#ff5c8a');
    }
    outline(p, CHICHA.ink, 0.9);
    return p;
};

/** A small star for the results (filled or empty). */
export const drawStar = (full: boolean) => {
    const p = createPixels(11, 11);
    const pts: [number, number][] = [];
    for (let k = 0; k < 10; k++) {
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        const r = k % 2 ? 2.2 : 5;
        pts.push([5 + Math.cos(a) * r, 5.4 + Math.sin(a) * r]);
    }
    for (let y = 0; y < 11; y++)
        for (let x = 0; x < 11; x++) {
            // point in polygon
            let inside = false;
            for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
                const [xi, yi] = pts[i]!;
                const [xj, yj] = pts[j]!;
                if (yi > y + 0.5 !== yj > y + 0.5 && x + 0.5 < ((xj - xi) * (y + 0.5 - yi)) / (yj - yi) + xi) inside = !inside;
            }
            if (inside) put(p, x, y, full ? '#ffd75e' : '#4a3a5a');
        }
    outline(p, CHICHA.ink, 0.9);
    return p;
};
