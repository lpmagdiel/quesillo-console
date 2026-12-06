// Pixel art for Carreta Nahualt, after the Nicaraguan legend of the death cart.
import { createPixels, drawLine, fillCircle, fillEllipse, fillPolygon, fillRect, outlinePixels, setPixel } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';

const INK = '#0b0710';
/** Darkens (k < 1) or lightens (k > 1) a #rrggbb colour, for three-tone shading. */
const tone = (hex: string, k: number) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const v = c.map((x) => Math.max(0, Math.min(255, Math.round(k > 1 ? x + (255 - x) * (k - 1) : x * k))));
    return '#' + v.map((x) => x.toString(16).padStart(2, '0')).join('');
};
// 4x4 ordered dither, the same one the Linfocito tissue uses
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const bayer = (x: number, y: number) => BAYER[(y & 3) * 4 + (x & 3)]! / 16;
/** A round head lit from the upper left: shadow side, mid tone and a highlight. */
const head = (p: TPixels, skin: string) => {
    fillCircle(p, 20, 21, 11, tone(skin, 0.72));
    fillCircle(p, 19, 20, 10, skin);
    fillCircle(p, 16, 16, 3, tone(skin, 1.18));
    setPixel(p, 15, 15, tone(skin, 1.4));
};
/** Shoulders with a shaded right side and a collar line. */
const shirt = (p: TPixels, x: number, y: number, w: number, h: number, color: string) => {
    fillRect(p, x, y, w, h, color);
    fillRect(p, x + w - 6, y, 6, h, tone(color, 0.72));
    fillRect(p, x + 2, y, 6, 2, tone(color, 1.2));
    drawLine(p, 17, y, 20, y + 4, tone(color, 0.6));
    drawLine(p, 23, y, 20, y + 4, tone(color, 0.6));
};
/** Eyes with a white glint, like the faces in Linfocito. */
const eyes = (p: TPixels, h = 3) => {
    fillRect(p, 15, 19, 3, h, INK);
    fillRect(p, 23, 19, 3, h, INK);
    setPixel(p, 15, 19, '#ffffff');
    setPixel(p, 23, 19, '#ffffff');
};
const poly = (p: TPixels, pts: number[][], color: string) => fillPolygon(p, pts.map(([x, y]) => ({ x: x!, y: y! })), color);

/** Chema seen from above, walking up the screen; `frame` swings the legs. */
export const drawChema = (frame: number): TPixels => {
    const p = createPixels(14, 16);
    const s = frame % 2 ? 2 : -2;
    fillRect(p, 4, 9 + s / 2, 2, 5, '#2e3a5a');
    fillRect(p, 8, 9 - s / 2, 2, 5, '#2e3a5a');
    fillEllipse(p, 7, 8, 5, 3, '#e8e0d0');
    fillRect(p, 1, 7 + s / 2, 2, 3, '#a86a42');
    fillRect(p, 11, 7 - s / 2, 2, 3, '#a86a42');
    // the straw hat from above
    fillCircle(p, 7, 6, 5, '#d8b860');
    fillCircle(p, 7, 6, 3, '#b8963a');
    setPixel(p, 7, 2, '#8a6a2a');
    return outlinePixels(p, INK);
};

/** The death cart from above, heading up: two bony oxen, the cart, Death with her scythe. */
export const drawCarreta = (frame: number): TPixels => {
    const p = createPixels(30, 48);
    const b = frame % 2;
    for (const x of [9, 21]) {
        // oxen: ribs and skull
        fillEllipse(p, x, 13, 4, 7, '#3a3440');
        for (let y = 8; y < 19; y += 2) drawLine(p, x - 3, y, x + 3, y, '#e8e0cc');
        drawLine(p, x, 6, x, 19, '#d8d0bc');
        fillEllipse(p, x, 4, 2, 3, '#f0ead8');
        setPixel(p, x - 1, 3, INK);
        setPixel(p, x + 1, 3, INK);
        drawLine(p, x - 2, 2, x - 4, 0, '#d8d0bc');
        drawLine(p, x + 2, 2, x + 4, 0, '#d8d0bc');
        setPixel(p, x - 3 - b, 10, '#d8d0bc');
        setPixel(p, x + 3 + b, 16, '#d8d0bc');
    }
    drawLine(p, 15, 6, 15, 24, '#5a4030');
    // wheels: big, wooden, creaking
    fillRect(p, 2, 28, 3, 14, '#3a2a1a');
    fillRect(p, 25, 28, 3, 14, '#3a2a1a');
    setPixel(p, 3, 30 + b * 4, '#7a5a3a');
    setPixel(p, 26, 34 - b * 4, '#7a5a3a');
    // the cart bed
    fillRect(p, 5, 24, 20, 22, '#4a3424');
    for (let y = 26; y < 46; y += 4) drawLine(p, 6, y, 24, y, '#3a2618');
    // Death: black hood, bone hand, scythe
    fillCircle(p, 15, 31, 5, '#14101a');
    fillCircle(p, 15, 30, 3, '#221a2a');
    setPixel(p, 15, 27, '#e8e0cc');
    drawLine(p, 20, 26, 22, 40, '#8a7a6a');
    poly(p, [[20, 25], [27, 21], [24, 26]], '#c8c8d8');
    setPixel(p, 19, 31, '#e8e0cc');
    return outlinePixels(p, INK);
};

/** A drunk asleep on the street, his bottle of Joyita beside him. */
export const drawDrunk = (hasBottle: boolean): TPixels => {
    const p = createPixels(22, 12);
    fillRect(p, 3, 4, 10, 5, '#6a7a9a');
    fillRect(p, 13, 5, 5, 3, '#3a3a4a');
    fillCircle(p, 3, 6, 3, '#a86a42');
    fillRect(p, 0, 3, 3, 2, '#2a1a10');
    drawLine(p, 8, 9, 9, 11, '#a86a42');
    if (hasBottle) {
        fillRect(p, 18, 2, 3, 8, '#5aa06a');
        fillRect(p, 19, 0, 1, 2, '#5aa06a');
        fillRect(p, 18, 5, 3, 2, '#f0e0a0');
    }
    return outlinePixels(p, INK);
};

/** A bottle of Joyita, flying. */
export const drawBottle = (): TPixels => {
    const p = createPixels(5, 9);
    fillRect(p, 1, 3, 3, 6, '#5aa06a');
    fillRect(p, 2, 0, 1, 3, '#5aa06a');
    fillRect(p, 1, 5, 3, 2, '#f0e0a0');
    setPixel(p, 1, 3, '#a0e0b0');
    return outlinePixels(p, INK);
};

/** A door in a house wall, closed or open with the light spilling out. */
export const drawDoor = (open: boolean): TPixels => {
    const p = createPixels(10, 5);
    if (open) {
        fillRect(p, 0, 0, 10, 5, '#ffd870');
        fillRect(p, 1, 0, 8, 2, '#fff4c0');
    } else {
        fillRect(p, 0, 0, 10, 5, '#5a3a22');
        drawLine(p, 5, 0, 5, 4, '#3a2414');
        setPixel(p, 7, 2, '#c8a040');
    }
    return p;
};

/** A soft round light, drawn additively. */
export const drawGlow = (r: number): TPixels => {
    const p = createPixels(r * 2, r * 2);
    for (let k = r; k > 0; k -= 2) {
        const a = 0.05 + (1 - k / r) * 0.12;
        fillCircle(p, r, r, k, `rgba(255,255,255,${a.toFixed(3)})`);
    }
    return p;
};

/** The night around the player: dark at the edges, clear in the middle. */
export const drawDark = (w: number, h: number, inner: number): TPixels => {
    const p = createPixels(w, h);
    const cx = w / 2;
    const cy = h / 2;
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const d = Math.hypot(x - cx, y - cy);
            const t = Math.max(0, Math.min(1, (d - inner) / 150));
            // three dithered steps of darkness instead of a smooth gradient, for a pixel-art night
            const a = Math.round((Math.min(3, Math.floor(Math.sqrt(t) * 3 + bayer(x, y))) / 3) * 0.84 * 255);
            const i = (y * w + x) * 4;
            p.data[i] = 4;
            p.data[i + 1] = 3;
            p.data[i + 2] = 14;
            p.data[i + 3] = a;
        }
    return p;
};

export const drawLamp = (): TPixels => {
    const p = createPixels(6, 6);
    fillCircle(p, 3, 3, 2, '#fff0a0');
    return outlinePixels(p, INK);
};

export const drawTree = (): TPixels => {
    const p = createPixels(16, 16);
    fillCircle(p, 8, 8, 7, '#1e3a2a');
    fillCircle(p, 6, 6, 4, '#2a4e36');
    return p;
};

// ---------- the story ----------

const face = (skin: string) => {
    const p = createPixels(40, 48);
    fillCircle(p, 20, 21, 11, skin);
    return p;
};

export const drawChemaFace = (talking: boolean): TPixels => {
    const p = face('#a86a42');
    shirt(p, 6, 34, 28, 14, '#e8e0d0');
    head(p, '#a86a42');
    fillEllipse(p, 20, 11, 18, 3, '#b8963a');
    fillEllipse(p, 20, 10, 17, 2, '#d8b860');
    fillEllipse(p, 20, 8, 9, 5, '#b8963a');
    fillEllipse(p, 19, 7, 8, 4, '#d8b860');
    fillRect(p, 14, 5, 3, 2, '#f0d890');
    fillRect(p, 11, 10, 18, 2, '#8a6a2a');
    eyes(p);
    if (talking) fillEllipse(p, 20, 27, 3, 2, '#5a1a1a');
    else drawLine(p, 17, 27, 23, 27, '#5a1a1a');
    return outlinePixels(p, INK);
};

export const drawAbuela = (talking: boolean): TPixels => {
    const p = face('#b8805a');
    shirt(p, 4, 32, 32, 16, '#6a4a8a');
    head(p, '#b8805a');
    fillEllipse(p, 20, 12, 12, 6, '#a8a8c0');
    fillEllipse(p, 19, 11, 11, 5, '#e8e8f0');
    fillRect(p, 8, 12, 4, 10, '#c8c8d8');
    fillRect(p, 28, 12, 4, 10, '#a8a8c0');
    drawLine(p, 14, 9, 19, 8, '#ffffff');
    drawLine(p, 14, 20, 18, 20, INK);
    drawLine(p, 22, 20, 26, 20, INK);
    drawLine(p, 15, 24, 17, 25, '#8a5a3a');
    drawLine(p, 23, 25, 25, 24, '#8a5a3a');
    if (talking) fillEllipse(p, 20, 28, 2, 1, '#5a1a1a');
    else drawLine(p, 18, 28, 22, 28, '#5a1a1a');
    return outlinePixels(p, INK);
};

export const drawMuerte = (talking: boolean): TPixels => {
    const p = createPixels(40, 48);
    poly(p, [[4, 48], [8, 14], [20, 2], [32, 14], [36, 48]], '#14101a');
    poly(p, [[8, 48], [10, 18], [20, 6], [14, 20], [12, 48]], '#2a2234');
    fillEllipse(p, 20, 22, 8, 10, '#a8a090');
    fillEllipse(p, 19, 21, 7, 9, '#e8e0cc');
    setPixel(p, 16, 15, '#ffffff');
    fillCircle(p, 16, 20, 2, INK);
    fillCircle(p, 24, 20, 2, INK);
    setPixel(p, 16, 20, '#ff3030');
    setPixel(p, 24, 20, '#ff3030');
    poly(p, [[19, 25], [21, 25], [20, 27]], INK);
    for (let x = 15; x < 26; x += 2) drawLine(p, x, 29, x, talking ? 32 : 30, INK);
    return outlinePixels(p, '#000000');
};

export const drawSenora = (talking: boolean): TPixels => {
    const p = face('#c8905a');
    shirt(p, 6, 34, 28, 14, '#d86a8a');
    head(p, '#c8905a');
    fillEllipse(p, 20, 11, 12, 5, '#1a1010');
    fillCircle(p, 30, 10, 4, '#1a1010');
    drawLine(p, 13, 9, 18, 8, '#4a3a3a');
    fillCircle(p, 11, 15, 2, '#ff6a6a');
    setPixel(p, 10, 14, '#ffc0c0');
    eyes(p);
    if (talking) fillEllipse(p, 20, 27, 3, 2, '#7a1a2a');
    else drawLine(p, 17, 27, 23, 27, '#7a1a2a');
    return outlinePixels(p, INK);
};

export const drawTio = (talking: boolean): TPixels => {
    const p = face('#9a5a32');
    shirt(p, 6, 34, 28, 14, '#4a6a4a');
    head(p, '#9a5a32');
    fillEllipse(p, 20, 10, 11, 4, '#3a2a20');
    drawLine(p, 14, 8, 18, 7, '#5a4a3a');
    eyes(p, 2);
    fillEllipse(p, 20, 26, 7, 2, '#2a2a2a');
    if (talking) fillEllipse(p, 20, 29, 2, 1, '#5a1a1a');
    return outlinePixels(p, INK);
};

/** A night street for the story panels: colonial fronts, a church, a moon, all outlined and
 * shaded like the Linfocito sprites, with a dithered sky. */
export const drawNightStreet = (church: boolean): TPixels => {
    const W = 384;
    const H = 96;
    const p = createPixels(W, H);
    const sky = ['#0b0710', '#141030', '#1e1840', '#2a2250'];
    for (let y = 0; y < H; y++)
        for (let x = 0; x < W; x++) {
            const t = (y / 60) * 3;
            const k = Math.min(3, Math.floor(t + bayer(x, y)));
            setPixel(p, x, y, sky[k]!);
        }
    for (let i = 0; i < 46; i++) setPixel(p, (i * 97) % W, (i * 37) % 44, i % 5 ? '#6a68a0' : '#e8e4f4');
    for (const [x, y] of [[40, 10], [250, 6], [120, 20]]) {
        setPixel(p, x!, y!, '#ffffff');
        setPixel(p, x! - 1, y!, '#8a88c0');
        setPixel(p, x! + 1, y!, '#8a88c0');
        setPixel(p, x!, y! - 1, '#8a88c0');
        setPixel(p, x!, y! + 1, '#8a88c0');
    }
    // the moon: a shaded crescent with an outline
    const moon = createPixels(28, 28);
    fillCircle(moon, 14, 14, 12, '#c8c0a0');
    fillCircle(moon, 13, 13, 11, '#f0ecd0');
    fillCircle(moon, 10, 10, 3, '#fffff0');
    for (let y = 0; y < 28; y++)
        for (let x = 0; x < 28; x++) if (Math.hypot(x - 20, y - 10) < 11) moon.data[(y * 28 + x) * 4 + 3] = 0;
    drawPixelsOver(p, outlinePixels(moon, INK), 306, 6);
    const walls = ['#c8a07a', '#8ab0a0', '#d8c080', '#b88aa0', '#a0b0d0'];
    const houses = createPixels(W + 8, H);
    for (let x = -2, i = 0; x < W; i++) {
        const w = 52 + ((i * 13) % 24);
        const wall = walls[i % walls.length]!;
        fillRect(houses, x, 54, w, 42, wall);
        fillRect(houses, x, 54, 3, 42, tone(wall, 1.15));
        fillRect(houses, x + w - 4, 54, 4, 42, tone(wall, 0.78));
        fillRect(houses, x, 55, w, 3, tone(wall, 0.62)); // shadow under the eaves
        // clay roof tiles in rows
        poly(houses, [[x - 3, 56], [x + w / 2, 45], [x + w + 3, 56]], '#8a3a2a');
        for (let y = 48; y < 56; y += 3) drawLine(houses, x - 3, y, x + w + 3, y, '#6a2a20');
        drawLine(houses, x + 4, 52, x + w / 2, 46, '#b85a40');
        // door with a frame and a window with bars
        fillRect(houses, x + w / 2 - 6, 69, 12, 27, tone(wall, 0.7));
        fillRect(houses, x + w / 2 - 5, 70, 10, 26, '#5a3a22');
        fillRect(houses, x + w / 2 - 5, 70, 2, 26, '#7a5232');
        drawLine(houses, x + w / 2, 70, x + w / 2, 95, '#3a2414');
        setPixel(houses, x + w / 2 + 3, 83, '#e8c050');
        const lit = i % 3 === 1;
        fillRect(houses, x + 6, 62, 10, 12, tone(wall, 0.7));
        fillRect(houses, x + 7, 63, 8, 10, lit ? '#ffd870' : '#2a2440');
        if (lit) fillRect(houses, x + 7, 63, 8, 3, '#fff4c0');
        for (let k = 0; k < 3; k++) drawLine(houses, x + 8 + k * 3, 63, x + 8 + k * 3, 72, INK);
        drawLine(houses, x, 54, x, 95, INK);
        x += w;
    }
    if (church) {
        const c = '#e8d8b0';
        fillRect(houses, 150, 22, 84, 74, c);
        fillRect(houses, 150, 22, 6, 74, tone(c, 1.12));
        fillRect(houses, 224, 22, 10, 74, tone(c, 0.78));
        poly(houses, [[146, 24], [192, 6], [238, 24]], c);
        poly(houses, [[192, 6], [238, 24], [228, 24]], tone(c, 0.78));
        fillRect(houses, 186, 0, 12, 10, c);
        fillRect(houses, 190, 2, 4, 6, '#3a2a20');
        fillRect(houses, 180, 62, 24, 34, tone(c, 0.7));
        fillRect(houses, 182, 64, 20, 32, '#5a3a22');
        drawLine(houses, 192, 64, 192, 95, '#3a2414');
        fillCircle(houses, 192, 38, 7, '#8a6a30');
        fillCircle(houses, 191, 37, 5, '#c8a050');
        setPixel(houses, 189, 35, '#fff0b0');
        for (const x of [162, 214]) {
            fillRect(houses, x, 46, 8, 14, tone(c, 0.7));
            fillRect(houses, x + 1, 47, 6, 12, '#ffd870');
        }
    }
    drawPixelsOver(p, outlinePixels(houses, INK), 0, 0);
    // the cobbled street
    for (let x = 0; x < W; x++)
        for (let y = 92; y < H; y++) setPixel(p, x, y, (x + (y % 2) * 3) % 6 === 0 ? '#1a1628' : bayer(x, y) < 0.5 ? '#2e2840' : '#3a3352');
    return p;
};

/** Copies the opaque pixels of `src` onto `dst` at (ox, oy). */
const drawPixelsOver = (dst: TPixels, src: TPixels, ox: number, oy: number) => {
    for (let y = 0; y < src.height; y++)
        for (let x = 0; x < src.width; x++) {
            const i = (y * src.width + x) * 4;
            if (src.data[i + 3]! < 128) continue;
            const dx = x + ox;
            const dy = y + oy;
            if (dx < 0 || dy < 0 || dx >= dst.width || dy >= dst.height) continue;
            const j = (dy * dst.width + dx) * 4;
            for (let k = 0; k < 4; k++) dst.data[j + k] = src.data[i + k]!;
        }
};
