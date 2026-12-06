// Pixel art for Carreta Nahualt, after the Nicaraguan legend of the death cart.
import { createPixels, drawLine, fillCircle, fillEllipse, fillPolygon, fillRect, outlinePixels, setPixel } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';

const INK = '#07050c';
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
            const a = Math.round(Math.sqrt(t) * 0.86 * 255);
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
    fillRect(p, 6, 34, 28, 14, '#e8e0d0');
    fillCircle(p, 20, 21, 11, '#a86a42');
    fillEllipse(p, 20, 11, 18, 3, '#d8b860');
    fillEllipse(p, 20, 8, 9, 5, '#d8b860');
    fillRect(p, 11, 10, 18, 2, '#8a6a2a');
    fillRect(p, 15, 19, 3, 3, INK);
    fillRect(p, 23, 19, 3, 3, INK);
    if (talking) fillEllipse(p, 20, 27, 3, 2, '#5a1a1a');
    else drawLine(p, 17, 27, 23, 27, '#5a1a1a');
    return outlinePixels(p, INK);
};

export const drawAbuela = (talking: boolean): TPixels => {
    const p = face('#b8805a');
    fillRect(p, 4, 32, 32, 16, '#6a4a8a');
    fillCircle(p, 20, 21, 11, '#b8805a');
    fillEllipse(p, 20, 12, 12, 6, '#e8e8f0');
    fillRect(p, 8, 12, 4, 10, '#e8e8f0');
    fillRect(p, 28, 12, 4, 10, '#e8e8f0');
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
    fillEllipse(p, 20, 22, 8, 10, '#e8e0cc');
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
    fillRect(p, 6, 34, 28, 14, '#d86a8a');
    fillCircle(p, 20, 21, 11, '#c8905a');
    fillEllipse(p, 20, 11, 12, 5, '#1a1010');
    fillCircle(p, 30, 10, 4, '#1a1010');
    fillCircle(p, 11, 15, 2, '#ff6a6a');
    fillRect(p, 15, 19, 3, 3, INK);
    fillRect(p, 23, 19, 3, 3, INK);
    if (talking) fillEllipse(p, 20, 27, 3, 2, '#7a1a2a');
    else drawLine(p, 17, 27, 23, 27, '#7a1a2a');
    return outlinePixels(p, INK);
};

export const drawTio = (talking: boolean): TPixels => {
    const p = face('#9a5a32');
    fillRect(p, 6, 34, 28, 14, '#4a6a4a');
    fillCircle(p, 20, 21, 11, '#9a5a32');
    fillEllipse(p, 20, 10, 11, 4, '#3a2a20');
    fillRect(p, 15, 19, 3, 2, INK);
    fillRect(p, 23, 19, 3, 2, INK);
    fillEllipse(p, 20, 26, 7, 2, '#2a2a2a');
    if (talking) fillEllipse(p, 20, 29, 2, 1, '#5a1a1a');
    return outlinePixels(p, INK);
};

/** A night street for the story panels: colonial fronts, a church, a moon. */
export const drawNightStreet = (church: boolean): TPixels => {
    const p = createPixels(384, 96, '#0e0c22');
    fillCircle(p, 320, 22, 12, '#f0ecd0');
    fillCircle(p, 326, 18, 11, '#0e0c22');
    for (let i = 0; i < 40; i++) setPixel(p, (i * 97) % 384, (i * 37) % 60, '#8a88b0');
    const walls = ['#c8a07a', '#8ab0a0', '#d8c080', '#b88aa0', '#a0b0d0'];
    for (let x = 0, i = 0; x < 384; i++) {
        const w = 52 + ((i * 13) % 24);
        fillRect(p, x, 52, w, 44, walls[i % walls.length]!);
        poly(p, [[x - 3, 54], [x + w / 2, 44], [x + w + 3, 54]], '#7a3a2a');
        fillRect(p, x + w / 2 - 5, 70, 10, 26, '#4a3020');
        fillRect(p, x + 6, 62, 8, 10, '#2a2440');
        x += w;
    }
    if (church) {
        fillRect(p, 150, 18, 84, 78, '#e8d8b0');
        poly(p, [[146, 20], [192, 4], [238, 20]], '#e8d8b0');
        fillRect(p, 182, 64, 20, 32, '#4a3020');
        fillCircle(p, 192, 34, 6, '#a07a40');
    }
    fillRect(p, 0, 92, 384, 4, '#2a2638');
    return p;
};
