// Pixel art for Robanavidad, drawn in code.
import { createPixels, drawLine, fillCircle, fillEllipse, fillPolygon, fillRect, outlinePixels, setPixel } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';

const INK = '#0b0710';
const poly = (p: TPixels, pts: number[][], color: string) => fillPolygon(p, pts.map(([x, y]) => ({ x: x!, y: y! })), color);

/** La Chispa, Toña's little car, seen from behind; `lean` -1, 0 or 1 when steering. */
export const drawKart = (lean: number): TPixels => {
    const p = createPixels(44, 28);
    const o = lean;
    // wheels
    fillRect(p, 2, 18, 8, 9, '#1a1a22');
    fillRect(p, 34, 18, 8, 9, '#1a1a22');
    fillRect(p, 3, 19, 6, 1, '#4a4a58');
    fillRect(p, 35, 19, 6, 1, '#4a4a58');
    // body
    fillRect(p, 5, 12, 34, 12, '#d83a3a');
    fillRect(p, 5, 12, 34, 2, '#ff7a6a');
    fillRect(p, 5, 22, 34, 2, '#8a1a24');
    // cabin
    poly(p, [[10 + o, 3], [34 + o, 3], [37, 12], [7, 12]], '#c02a32');
    poly(p, [[12 + o, 5], [32 + o, 5], [34, 11], [10, 11]], '#3a5a8a');
    drawLine(p, 13 + o, 6, 18 + o, 6, '#9ac0ff');
    // the driver's head and cap through the glass
    fillCircle(p, 22 + o, 9, 3, '#5a3020');
    fillRect(p, 19 + o, 5, 7, 2, '#f0c419');
    // tail lights, plate, exhaust
    fillRect(p, 6, 15, 5, 3, '#ffcf40');
    fillRect(p, 33, 15, 5, 3, '#ffcf40');
    fillRect(p, 17, 17, 10, 4, '#f4ece0');
    drawLine(p, 19, 19, 25, 19, '#3a3a48');
    fillRect(p, 8, 24, 3, 2, '#5a5a6a');
    // the sack for the presents on the roof
    fillEllipse(p, 22 + o, 2, 7, 3, '#a87a3a');
    setPixel(p, 22 + o, 0, '#e0b060');
    return outlinePixels(p, INK);
};

/** Santa's sleigh from behind, as Toña sees it on the road. */
export const drawSleighBack = (frame: number): TPixels => {
    const p = createPixels(64, 40);
    // reindeer ahead: antlers and backs bobbing
    for (const [x, d] of [[18, 0], [46, 1]]) {
        const b = (frame + d!) % 2;
        fillEllipse(p, x!, 9 + b, 6, 4, '#8a5a32');
        drawLine(p, x! - 3, 4 + b, x! - 6, 0 + b, '#d8b080');
        drawLine(p, x! + 3, 4 + b, x! + 6, 0 + b, '#d8b080');
        drawLine(p, x! - 5, 2 + b, x! - 7, 3 + b, '#d8b080');
        drawLine(p, x! + 5, 2 + b, x! + 7, 3 + b, '#d8b080');
        drawLine(p, x!, 12 + b, 32, 20, '#c8a040');
    }
    // the sack
    fillEllipse(p, 40, 17, 11, 9, '#7a4a2a');
    fillEllipse(p, 38, 15, 8, 6, '#9a6a3a');
    fillRect(p, 34, 9, 5, 5, '#3aa05a');
    fillRect(p, 43, 10, 5, 4, '#4a7ae0');
    // Santa's back and hat
    fillEllipse(p, 24, 20, 8, 7, '#d82a2a');
    fillCircle(p, 24, 12, 5, '#d82a2a');
    fillRect(p, 19, 15, 11, 2, '#f4f4f4');
    fillCircle(p, 28, 8, 2, '#f4f4f4');
    // the sleigh
    fillRect(p, 6, 24, 52, 11, '#b8202a');
    fillRect(p, 6, 24, 52, 2, '#f0c419');
    fillRect(p, 6, 33, 52, 2, '#7a1018');
    for (let x = 10; x < 56; x += 8) setPixel(p, x, 29, '#f0c419');
    // runners
    fillRect(p, 8, 36, 4, 3, '#c8c8d8');
    fillRect(p, 52, 36, 4, 3, '#c8c8d8');
    return outlinePixels(p, INK);
};

/** The sleigh side on, flying, for the story panels. */
export const drawSleighSide = (frame: number): TPixels => {
    const p = createPixels(96, 36);
    for (const [x, d] of [[58, 0], [80, 1]]) {
        const leg = (frame + d!) % 2 ? 2 : -2;
        fillEllipse(p, x!, 18, 8, 4, '#8a5a32');
        fillCircle(p, x! + 8, 13, 3, '#8a5a32');
        drawLine(p, x! + 8, 10, x! + 6, 5, '#d8b080');
        drawLine(p, x! + 7, 7, x! + 4, 6, '#d8b080');
        drawLine(p, x! - 5, 21, x! - 5 - leg, 26, '#5a3a20');
        drawLine(p, x! + 5, 21, x! + 5 + leg, 26, '#5a3a20');
        setPixel(p, x! + 11, 13, x === 80 ? '#ff3030' : '#2a1a10');
    }
    drawLine(p, 36, 22, 52, 18, '#c8a040');
    drawLine(p, 52, 18, 74, 18, '#c8a040');
    // sleigh body
    poly(p, [[2, 16], [40, 16], [42, 28], [8, 30]], '#b8202a');
    fillRect(p, 2, 16, 38, 2, '#f0c419');
    drawLine(p, 4, 33, 44, 33, '#c8c8d8');
    drawLine(p, 44, 33, 46, 29, '#c8c8d8');
    // sack and Santa
    fillEllipse(p, 10, 12, 8, 7, '#9a6a3a');
    fillCircle(p, 28, 10, 6, '#d82a2a');
    fillCircle(p, 32, 4, 3, '#f4c8a0');
    fillEllipse(p, 33, 7, 3, 2, '#f4f4f4');
    poly(p, [[29, 2], [35, 2], [26, -2]], '#d82a2a');
    return outlinePixels(p, INK);
};

export const GIFT_COLORS = [['#3aa05a', '#f0c419'], ['#4a7ae0', '#ff6b6b'], ['#d83a3a', '#f4f4f4'], ['#9775fa', '#8cff8c']] as const;

export const drawGift = (i: number): TPixels => {
    const [box, ribbon] = GIFT_COLORS[i % GIFT_COLORS.length]!;
    const p = createPixels(14, 14);
    fillRect(p, 1, 4, 12, 9, box);
    fillRect(p, 0, 3, 14, 3, box);
    fillRect(p, 6, 3, 2, 10, ribbon);
    fillRect(p, 0, 4, 14, 1, ribbon);
    fillCircle(p, 4, 1, 1, ribbon);
    fillCircle(p, 9, 1, 1, ribbon);
    return outlinePixels(p, INK);
};

/** Explosive coal: a lump with a lit fuse; `hot` when it is about to blow. */
export const drawCoal = (hot: boolean): TPixels => {
    const p = createPixels(14, 14);
    fillCircle(p, 7, 8, 5, hot ? '#5a1a1a' : '#2a2a30');
    fillCircle(p, 6, 7, 3, hot ? '#a83a2a' : '#3e3e48');
    setPixel(p, 5, 6, hot ? '#ffb040' : '#6a6a78');
    drawLine(p, 9, 3, 11, 1, '#c8a040');
    setPixel(p, 12, 0, hot ? '#ffffff' : '#ffcf40');
    setPixel(p, 11, 0, '#ff6a20');
    return outlinePixels(p, INK);
};

export const drawShadow = (): TPixels => {
    const p = createPixels(16, 6);
    fillEllipse(p, 8, 3, 7, 2, 'rgba(0,0,0,0.45)');
    return p;
};

// ---------- the roadside ----------

export const drawHouse = (seed: number): TPixels => {
    const walls = ['#e8a0b0', '#a0d8e8', '#f0d070', '#b0e0a0'][seed % 4]!;
    const p = createPixels(36, 34);
    fillRect(p, 2, 12, 32, 22, walls);
    poly(p, [[0, 13], [18, 2], [36, 13]], '#a83a2a');
    fillRect(p, 14, 22, 8, 12, '#5a3020');
    fillRect(p, 5, 17, 7, 6, '#ffe080');
    fillRect(p, 24, 17, 7, 6, '#ffe080');
    // Christmas lights along the roof
    for (let x = 2; x < 34; x += 3) setPixel(p, x, 13, ['#ff4040', '#40ff60', '#40a0ff', '#ffd040'][(x + seed) % 4]!);
    return outlinePixels(p, INK);
};

export const drawLamp = (): TPixels => {
    const p = createPixels(12, 40);
    fillRect(p, 5, 6, 2, 34, '#4a4a58');
    fillRect(p, 2, 3, 8, 4, '#2a2a36');
    fillRect(p, 3, 6, 6, 2, '#fff0a0');
    return outlinePixels(p, INK);
};

export const drawCactus = (): TPixels => {
    const p = createPixels(22, 36);
    fillRect(p, 8, 4, 6, 32, '#3a8a3a');
    fillRect(p, 2, 12, 4, 10, '#3a8a3a');
    fillRect(p, 2, 20, 8, 4, '#3a8a3a');
    fillRect(p, 16, 8, 4, 10, '#3a8a3a');
    fillRect(p, 12, 16, 8, 4, '#3a8a3a');
    drawLine(p, 10, 6, 10, 34, '#6ac05a');
    return outlinePixels(p, INK);
};

export const drawPine = (snow: boolean): TPixels => {
    const p = createPixels(28, 40);
    fillRect(p, 12, 32, 4, 8, '#5a3a20');
    for (let i = 0; i < 3; i++) {
        const y = 4 + i * 9;
        poly(p, [[14, y - 4], [3 - i, y + 12], [25 + i, y + 12]], '#1e6a3a');
        if (snow) drawLine(p, 9 - i, y + 8, 19 + i, y + 8, '#f4f8ff');
    }
    if (snow) fillCircle(p, 14, 1, 1, '#f4f8ff');
    return outlinePixels(p, INK);
};

export const drawRock = (): TPixels => {
    const p = createPixels(24, 14);
    fillEllipse(p, 12, 9, 11, 5, '#a86a3a');
    fillEllipse(p, 10, 7, 6, 3, '#d0904a');
    return outlinePixels(p, INK);
};

/** The far background of a stage: a strip that slides with the curves. */
export const drawSkyline = (stage: number, w: number): TPixels => {
    const p = createPixels(w, 60);
    let s = 7 + stage * 31;
    const rnd = () => ((s = (s * 1103515245 + 12345) >>> 0) / 4294967296);
    if (stage === 0) {
        // the town at night: roofs, a church, lit windows
        for (let x = 0; x < w; ) {
            const bw = 14 + Math.floor(rnd() * 22);
            const bh = 14 + Math.floor(rnd() * 26);
            fillRect(p, x, 60 - bh, bw, bh, '#1a1430');
            for (let wy = 60 - bh + 4; wy < 56; wy += 6) for (let wx = x + 3; wx < x + bw - 3; wx += 5) if (rnd() < 0.35) fillRect(p, wx, wy, 2, 2, '#ffd870');
            x += bw + Math.floor(rnd() * 4);
        }
        fillRect(p, Math.floor(w * 0.3), 8, 14, 52, '#1a1430');
        poly(p, [[Math.floor(w * 0.3) - 2, 9], [Math.floor(w * 0.3) + 7, -2], [Math.floor(w * 0.3) + 16, 9]], '#1a1430');
    } else if (stage === 1) {
        // desert mesas
        for (let x = 0; x < w; ) {
            const bw = 30 + Math.floor(rnd() * 60);
            const bh = 10 + Math.floor(rnd() * 30);
            poly(p, [[x, 60], [x + 6, 60 - bh], [x + bw - 6, 60 - bh], [x + bw, 60]], '#6a3a4a');
            x += bw + Math.floor(rnd() * 30);
        }
    } else {
        // snowy peaks
        for (let x = -40; x < w; ) {
            const bw = 50 + Math.floor(rnd() * 60);
            const bh = 25 + Math.floor(rnd() * 33);
            poly(p, [[x, 60], [x + bw / 2, 60 - bh], [x + bw, 60]], '#3a4a7a');
            poly(p, [[x + bw / 2 - bh / 5, 60 - bh + 8], [x + bw / 2, 60 - bh], [x + bw / 2 + bh / 5, 60 - bh + 8]], '#e8f0ff');
            x += bw - 20;
        }
    }
    return p;
};

// ---------- story portraits ----------

/** Toña, the driver: cap, goggles, scarf. */
export const drawTona = (talking: boolean): TPixels => {
    const p = createPixels(40, 48);
    fillRect(p, 8, 34, 24, 14, '#d83a3a');
    fillRect(p, 6, 30, 28, 5, '#3aa05a');
    fillCircle(p, 20, 20, 11, '#a86a42');
    fillRect(p, 8, 16, 4, 14, '#2a1a10');
    fillRect(p, 28, 16, 4, 14, '#2a1a10');
    fillEllipse(p, 20, 10, 13, 5, '#f0c419');
    fillRect(p, 20, 9, 14, 3, '#d8a010');
    // goggles up on the cap
    fillCircle(p, 15, 7, 3, '#6ac0e0');
    fillCircle(p, 25, 7, 3, '#6ac0e0');
    fillRect(p, 15, 18, 3, 3, INK);
    fillRect(p, 23, 18, 3, 3, INK);
    setPixel(p, 16, 18, '#ffffff');
    setPixel(p, 24, 18, '#ffffff');
    if (talking) fillEllipse(p, 20, 26, 3, 2, '#5a1a1a');
    else drawLine(p, 17, 26, 23, 25, '#5a1a1a');
    return outlinePixels(p, INK);
};

/** Santa, cross. */
export const drawSanta = (talking: boolean): TPixels => {
    const p = createPixels(44, 48);
    fillRect(p, 4, 36, 36, 12, '#d82a2a');
    fillCircle(p, 22, 22, 11, '#f4c8a0');
    fillEllipse(p, 22, 32, 14, 10, '#f4f4f4');
    fillEllipse(p, 22, 27, 6, 2, '#f4f4f4');
    poly(p, [[9, 14], [35, 14], [30, 2], [42, 6]], '#d82a2a');
    fillRect(p, 8, 13, 28, 4, '#f4f4f4');
    fillCircle(p, 42, 7, 2, '#f4f4f4');
    // angry brows
    drawLine(p, 14, 18, 19, 20, INK);
    drawLine(p, 30, 18, 25, 20, INK);
    fillRect(p, 16, 21, 2, 2, INK);
    fillRect(p, 26, 21, 2, 2, INK);
    fillCircle(p, 22, 25, 2, '#e08070');
    if (talking) fillEllipse(p, 22, 30, 3, 2, '#5a1a1a');
    return outlinePixels(p, INK);
};

/** A kid from the neighbourhood. */
export const drawKid = (i: number): TPixels => {
    const p = createPixels(16, 24);
    const shirt = ['#4a7ae0', '#9775fa', '#3aa05a', '#ffa94d'][i % 4]!;
    fillRect(p, 3, 12, 10, 9, shirt);
    fillRect(p, 4, 21, 3, 3, '#3a3a48');
    fillRect(p, 9, 21, 3, 3, '#3a3a48');
    fillCircle(p, 8, 7, 5, ['#a86a42', '#d8a070', '#7a4a2a', '#c08050'][i % 4]!);
    fillRect(p, 3, 1, 10, 3, '#2a1a10');
    setPixel(p, 6, 7, INK);
    setPixel(p, 10, 7, INK);
    drawLine(p, 6, 10, 10, 10, '#5a1a1a');
    return outlinePixels(p, INK);
};

// ---------- top-down view ----------

/** Toña on her bike seen from above, riding up the screen; `frame` pedals, `lean` -1/0/1. */
export const drawBikeTop = (frame: number, lean: number): TPixels => {
    const p = createPixels(16, 26);
    const o = lean;
    // wheels
    fillRect(p, 7, 0, 2, 7, '#2e3440');
    fillRect(p, 7, 19, 2, 7, '#2e3440');
    setPixel(p, 7, frame % 2 ? 2 : 4, '#88c0d0');
    setPixel(p, 8, frame % 2 ? 22 : 24, '#88c0d0');
    // frame and handlebar
    fillRect(p, 7, 6, 2, 14, '#5e81ac');
    fillRect(p, 3 + o, 6, 10, 2, '#d8dee9');
    // pedals going round
    fillRect(p, frame % 2 ? 4 : 10, 13, 2, 2, '#4c566a');
    // rider: legs, back, scarf, cap
    fillRect(p, frame % 2 ? 5 : 9, 11, 2, 5, '#4c566a');
    fillRect(p, frame % 2 ? 9 : 5, 13, 2, 3, '#4c566a');
    fillEllipse(p, 8 + o, 12, 4, 4, '#bf616a');
    fillRect(p, 4 + o, 8, 2, 3, '#a86a42');
    fillRect(p, 10 + o, 8, 2, 3, '#a86a42');
    fillCircle(p, 8 + o, 8, 3, '#ebcb8b');
    fillRect(p, 6 + o, 6, 5, 2, '#d8a010');
    fillRect(p, 9 + o, 13, 1, 6, '#a3be8c');
    // the sack of presents on the rack
    fillRect(p, 5, 18, 6, 4, '#d08770');
    setPixel(p, 8, 19, '#ebcb8b');
    return outlinePixels(p, INK);
};

/** The bike side on, for the story panels. */
export const drawBikeSide = (frame: number): TPixels => {
    const p = createPixels(44, 34);
    for (const cx of [9, 34]) {
        fillCircle(p, cx, 25, 7, '#2e3440');
        fillCircle(p, cx, 25, 5, 'rgba(0,0,0,0)');
        for (let a = 0; a < 4; a++) {
            const t = a * Math.PI / 4 + frame * 0.4;
            drawLine(p, cx - Math.round(Math.cos(t) * 5), 25 - Math.round(Math.sin(t) * 5), cx + Math.round(Math.cos(t) * 5), 25 + Math.round(Math.sin(t) * 5), '#81a1c1');
        }
    }
    // frame
    drawLine(p, 9, 25, 19, 25, '#5e81ac');
    drawLine(p, 19, 25, 30, 15, '#5e81ac');
    drawLine(p, 9, 25, 16, 15, '#5e81ac');
    drawLine(p, 16, 15, 30, 15, '#5e81ac');
    drawLine(p, 30, 15, 34, 25, '#5e81ac');
    drawLine(p, 30, 15, 31, 10, '#d8dee9');
    drawLine(p, 29, 10, 33, 10, '#d8dee9');
    fillRect(p, 13, 13, 5, 2, '#2e3440');
    // the sack on the rack
    fillEllipse(p, 7, 16, 5, 4, '#d08770');
    // Toña
    const k = frame % 2;
    drawLine(p, 16, 13, 19 + k * 2, 21, '#4c566a');
    drawLine(p, 19 + k * 2, 21, 19 - k, 26, '#4c566a');
    fillRect(p, 15, 4, 6, 9, '#bf616a');
    drawLine(p, 20, 6, 29, 10, '#a86a42');
    fillCircle(p, 20, 2, 3, '#a86a42');
    fillRect(p, 17, -1, 7, 2, '#d8a010');
    fillRect(p, 14, 5, 3, 2, '#a3be8c');
    return outlinePixels(p, INK);
};

/** Santa's sleigh from above, flying up the road. */
export const drawSleighTop = (frame: number): TPixels => {
    const p = createPixels(30, 52);
    // reindeer in front, legs moving
    for (const [x, d] of [[9, 0], [21, 1]]) {
        const b = (frame + d!) % 2;
        fillEllipse(p, x!, 10, 3, 6, '#8a5a32');
        fillCircle(p, x!, 3, 2, '#8a5a32');
        drawLine(p, x! - 2, 2, x! - 4, 0, '#e5d0a8');
        drawLine(p, x! + 2, 2, x! + 4, 0, '#e5d0a8');
        setPixel(p, x! - 3 - b, 7, '#5a3a20');
        setPixel(p, x! + 3 + b, 13, '#5a3a20');
        drawLine(p, x!, 16, 15, 24, '#ebcb8b');
    }
    setPixel(p, 21, 1, '#ff4040');
    // sleigh
    fillRect(p, 4, 24, 22, 26, '#bf3a46');
    fillRect(p, 4, 24, 22, 2, '#ebcb8b');
    fillRect(p, 2, 26, 2, 24, '#d8dee9');
    fillRect(p, 26, 26, 2, 24, '#d8dee9');
    // Santa (hat and shoulders) and the sack
    fillEllipse(p, 15, 31, 7, 4, '#d8293a');
    fillCircle(p, 15, 30, 3, '#d8293a');
    setPixel(p, 15, 27, '#ffffff');
    fillRect(p, 11, 32, 9, 2, '#eceff4');
    fillEllipse(p, 15, 42, 8, 6, '#a3714a');
    fillRect(p, 10, 38, 4, 4, '#a3be8c');
    fillRect(p, 17, 39, 4, 3, '#88c0d0');
    return outlinePixels(p, INK);
};

/** Roadside scenery seen from above. */
export const drawTreeTop = (i: number): TPixels => {
    const p = createPixels(22, 22);
    const greens = [['#4f7a4a', '#6c9a5e', '#8fbc6b'], ['#3f6a52', '#5a8a66', '#7cae7e']][i % 2]!;
    fillCircle(p, 11, 11, 10, greens[0]);
    fillCircle(p, 9, 9, 7, greens[1]);
    fillCircle(p, 7, 7, 3, greens[2]);
    return p;
};

export const drawRoofTop = (i: number): TPixels => {
    const roof = ['#d08770', '#bf616a', '#b48ead', '#5e81ac'][i % 4]!;
    const p = createPixels(30, 26);
    fillRect(p, 0, 0, 30, 26, roof);
    fillRect(p, 0, 12, 30, 2, 'rgba(0,0,0,0.25)');
    fillRect(p, 0, 0, 30, 1, 'rgba(255,255,255,0.3)');
    fillRect(p, 22, 3, 4, 5, '#4c566a');
    for (let x = 1; x < 30; x += 3) setPixel(p, x, 25, ['#ff5a5a', '#5aff7a', '#5ab0ff', '#ffd45a'][(x + i) % 4]!);
    return p;
};

export const drawCactusTop = (): TPixels => {
    const p = createPixels(14, 14);
    fillCircle(p, 7, 7, 5, '#6a9a4a');
    fillCircle(p, 6, 6, 3, '#8fbc6b');
    for (const [x, y] of [[7, 1], [1, 7], [13, 7], [7, 13], [3, 3], [11, 11]]) setPixel(p, x!, y!, '#eceff4');
    setPixel(p, 7, 7, '#ff8ab0');
    return p;
};

export const drawStoneTop = (): TPixels => {
    const p = createPixels(16, 12);
    fillEllipse(p, 8, 6, 7, 5, '#a0785a');
    fillEllipse(p, 6, 5, 4, 3, '#c09878');
    return p;
};

export const drawPineTop = (): TPixels => {
    const p = createPixels(22, 22);
    for (let r = 10; r > 0; r -= 3) fillCircle(p, 11, 11, r, r % 2 ? '#3f6a52' : '#4f7a5a');
    for (const [x, y] of [[6, 5], [14, 7], [9, 14], [16, 15], [4, 12]]) setPixel(p, x!, y!, '#eceff4');
    fillCircle(p, 11, 11, 1, '#eceff4');
    return p;
};
