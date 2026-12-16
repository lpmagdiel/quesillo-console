// Pixel art for Bloques del Mercado: the Mercado Oriental of Managua in soft pastel colours. Sacks
// and crates of goods (frijoles, arroz, maíz, tomates, plátanos, cebollas) fall from the truck's
// chute onto Doña Chepa's stall, and the customers wait their turn at the counter.
import { blitPixels, createPixels, drawLine, fillCircle, fillEllipse, fillGradient, fillPolygon, fillRect, setPixel } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { createRng } from '../world/map';
import { mix, tone } from './vuelo-art';

/** One square of the board, in pixels. */
export const CELL = 12;

export const MERCADO = {
    ink: '#2a2238',
    night: '#1c1830',
    cream: '#fff6e8',
    paper: '#fdf1dc',
    mint: '#8ee6c4',
    peach: '#ffc4a3',
    pink: '#ffa8c5',
    lilac: '#c9b4ff',
    sky: '#9fd8ff',
    butter: '#ffe39a',
    coral: '#ff8f8f',
    salmon: '#ffb4a2',
    gold: '#ffd34d',
    wood: '#c99566',
    shadow: '#463a5c',
};

export type TGood = { name: string; plural: string; kind: 'saco' | 'caja' | 'malla'; base: string; dot: string };

/** The goods, one colour each: what a piece is made of and what the customers ask for. */
export const GOODS: TGood[] = [
    { name: 'frijoles', plural: 'frijoles', kind: 'saco', base: '#f2a7a0', dot: '#a8323e' },
    { name: 'arroz', plural: 'arroz', kind: 'saco', base: '#fbf3dc', dot: '#d8ccb0' },
    { name: 'maíz', plural: 'maíz', kind: 'saco', base: '#ffe08a', dot: '#e0a21e' },
    { name: 'tomates', plural: 'tomates', kind: 'caja', base: '#e6b88c', dot: '#ff5a5a' },
    { name: 'plátanos', plural: 'plátanos', kind: 'caja', base: '#bfe7a8', dot: '#f4d23a' },
    { name: 'cebollas', plural: 'cebollas', kind: 'malla', base: '#cdb6ff', dot: '#8a5ad0' },
];

const poly = (p: TPixels, pts: number[][], color: string) => fillPolygon(p, pts.map(([x, y]) => ({ x: x!, y: y! })), color);

/** A rectangle with its corners cut round. */
export const roundRect = (p: TPixels, x: number, y: number, w: number, h: number, r: number, color: string) => {
    fillRect(p, x + r, y, w - r * 2, h, color);
    fillRect(p, x, y + r, w, h - r * 2, color);
    fillCircle(p, x + r, y + r, r, color);
    fillCircle(p, x + w - 1 - r, y + r, r, color);
    fillCircle(p, x + r, y + h - 1 - r, r, color);
    fillCircle(p, x + w - 1 - r, y + h - 1 - r, r, color);
};

// ---------- the goods ----------

/** One square of a piece: a sack tied at the top, a crate with its slats, or a net bag. */
export const drawGood = (i: number) => {
    const g = GOODS[i]!;
    const p = createPixels(CELL, CELL);
    const dark = tone(g.base, 0.72);
    const light = tone(g.base, 1.35);
    const line = tone(g.base, 0.5);
    if (g.kind === 'saco') {
        // the sack's body, bulging, with the tie at the top
        roundRect(p, 0, 2, 12, 10, 3, line);
        roundRect(p, 1, 3, 10, 8, 3, g.base);
        fillRect(p, 2, 4, 2, 5, light);
        fillRect(p, 8, 9, 3, 1, dark);
        fillRect(p, 1, 10, 10, 1, dark);
        // the gathered neck and the string
        fillRect(p, 4, 0, 4, 3, line);
        fillRect(p, 5, 0, 2, 3, g.base);
        fillRect(p, 4, 2, 4, 1, '#c84a4a');
        // the grains spilling at the top, and a stitched patch
        setPixel(p, 5, 0, g.dot);
        setPixel(p, 6, 1, g.dot);
        for (const [x, y] of [[4, 6], [7, 5], [6, 8], [8, 7]] as const) setPixel(p, x, y, g.dot);
    } else if (g.kind === 'caja') {
        // a wooden crate, produce showing at the top
        const wood = '#e6c39a';
        fillRect(p, 0, 3, 12, 9, '#8a5a3a');
        fillRect(p, 1, 4, 10, 7, wood);
        fillRect(p, 1, 7, 10, 1, '#b8875e');
        fillRect(p, 1, 10, 10, 1, '#b8875e');
        fillRect(p, 1, 4, 1, 7, '#f4dcbc');
        fillRect(p, 5, 4, 2, 7, '#cfa478');
        if (g.name === 'tomates') {
            for (const x of [2, 6, 9]) {
                fillCircle(p, x, 2, 2, g.dot);
                setPixel(p, x - 1, 1, '#ffb0a0');
                setPixel(p, x, 0, '#4caf50');
            }
        } else {
            // a hand of plátanos, curved
            for (let k = 0; k < 3; k++) {
                fillRect(p, 1 + k * 3, 1 + (k % 2), 4, 2, g.dot);
                setPixel(p, 1 + k * 3, 1 + (k % 2), '#7a9a2a');
                setPixel(p, 3 + k * 3, 1 + (k % 2), '#fff3a0');
            }
        }
    } else {
        // a net bag of onions
        roundRect(p, 0, 1, 12, 11, 4, line);
        roundRect(p, 1, 2, 10, 9, 4, g.base);
        fillCircle(p, 4, 5, 2, light);
        fillCircle(p, 8, 7, 2, tone(g.base, 1.15));
        fillCircle(p, 5, 8, 2, tone(g.base, 1.08));
        for (let k = 0; k < 12; k += 3) {
            drawLine(p, k, 1, k + 4, 11, 'rgba(255,255,255,0.45)');
            drawLine(p, k + 4, 1, k, 11, 'rgba(90,50,150,0.35)');
        }
        fillRect(p, 5, 0, 2, 2, '#c84a4a');
    }
    return p;
};

/** Where the piece will land: a dashed outline. */
export const drawGhost = () => {
    const p = createPixels(CELL, CELL);
    for (let i = 0; i < CELL; i++) {
        if (i % 3 === 2) continue;
        setPixel(p, i, 0, '#ffffff');
        setPixel(p, i, CELL - 1, '#ffffff');
        setPixel(p, 0, i, '#ffffff');
        setPixel(p, CELL - 1, i, '#ffffff');
    }
    fillRect(p, 2, 2, CELL - 4, CELL - 4, 'rgba(255,255,255,0.18)');
    return p;
};

/** The good's little mark for the order card. */
export const drawGoodIcon = (i: number) => {
    const p = createPixels(CELL + 2, CELL + 2);
    blitPixels(p, drawGood(i), 1, 1);
    return p;
};

// ---------- the market ----------

/** The Mercado Oriental behind the stall: zinc roofs, stalls with striped awnings, goods hanging. */
export const drawMarket = (w: number, h: number) => {
    const p = createPixels(w, h);
    fillGradient(p, { colors: ['#bfe6ff', '#d9efff', '#ffe9dc', '#ffd8cc'], bands: 12, dither: true });
    const rng = createRng(77);
    // the far buildings of Managua, soft
    for (let x = 0; x < w; ) {
        const bw = rng.int(18, 40);
        const bh = rng.int(30, 60);
        fillRect(p, x, Math.floor(h * 0.42) - bh, bw, bh, mix('#c8d8f0', '#e8d4e8', rng.next()));
        for (let wy = Math.floor(h * 0.42) - bh + 4; wy < h * 0.42 - 4; wy += 6) for (let wx = x + 3; wx < x + bw - 3; wx += 5) setPixel(p, wx, wy, 'rgba(255,255,255,0.7)');
        x += bw + rng.int(0, 4);
    }
    // the market hall's zinc roof, wavy
    const roofY = Math.floor(h * 0.42);
    fillRect(p, 0, roofY, w, 10, '#b9c4d6');
    for (let x = 0; x < w; x += 4) fillRect(p, x, roofY, 2, 10, '#a3afc4');
    fillRect(p, 0, roofY + 10, w, 2, '#7d879c');
    // the stalls, each with a striped awning and its goods
    const awnings = [
        ['#ffb4c8', '#fff4f7'],
        ['#9fe3c8', '#f2fff9'],
        ['#ffd98a', '#fffaf0'],
        ['#b8c8ff', '#f4f6ff'],
        ['#ffb89a', '#fff6f0'],
    ];
    const sy = roofY + 12;
    for (let i = 0, x = -6; x < w; i++) {
        const sw = rng.int(52, 70);
        const [a, b] = awnings[i % awnings.length]!;
        // the stall's back and counter
        fillRect(p, x, sy, sw, h - sy, mix('#f4e2d0', '#e8d2c0', (i % 2) * 0.5));
        fillRect(p, x, sy, 2, h - sy, '#c8a888');
        // shelves with goods
        for (let sh = sy + 22; sh < h - 30; sh += 18) {
            fillRect(p, x + 4, sh, sw - 8, 2, '#b88a62');
            for (let gx = x + 6; gx < x + sw - 10; gx += rng.int(7, 10)) {
                const c = pickGoodColor(rng.int(0, 5));
                fillRect(p, gx, sh - rng.int(5, 8), 6, 8, c);
                fillRect(p, gx, sh - 2, 6, 2, tone(c, 0.8));
            }
        }
        // the awning, scalloped
        for (let k = 0; k < sw; k++) {
            const c = Math.floor(k / 6) % 2 ? a : b;
            fillRect(p, x + k, sy, 1, 14, c);
            const sc = Math.floor(k / 6) % 2 ? 2 : 0;
            fillRect(p, x + k, sy + 14, 1, 2 + sc, c);
        }
        fillRect(p, x, sy + 13, sw, 1, 'rgba(120,80,90,0.15)');
        // hanging things: piñatas, bunches of plátanos, baskets
        for (let k = 0; k < 2; k++) {
            const hx = x + 10 + k * Math.floor(sw / 2);
            drawLine(p, hx, sy + 16, hx, sy + 22, '#8a6a4a');
            const kind = rng.int(0, 2);
            if (kind === 0) {
                fillCircle(p, hx, sy + 26, 4, ['#ff8fb8', '#8fd8ff', '#ffe066'][rng.int(0, 2)]!);
                for (let r = 0; r < 4; r++) setPixel(p, hx - 2 + r, sy + 31 + (r % 2), ['#ff5a8a', '#5ac8ff', '#ffd000', '#80e080'][r]!);
            } else if (kind === 1) {
                fillEllipse(p, hx, sy + 26, 4, 5, '#f4d23a');
                setPixel(p, hx, sy + 21, '#7a9a2a');
            } else {
                fillEllipse(p, hx, sy + 25, 5, 3, '#c89a5a');
                drawLine(p, hx - 5, sy + 25, hx + 5, sy + 25, '#a8783a');
            }
        }
        x += sw + 2;
    }
    // the floor and the crowd's soft shadows
    fillRect(p, 0, h - 18, w, 18, '#e8d6c4');
    for (let x = 0; x < w; x += 16) fillRect(p, x, h - 18, 1, 18, '#dcc8b4');
    fillRect(p, 0, h - 18, w, 1, '#d2bca6');
    return p;
};

const pickGoodColor = (i: number) => GOODS[i]!.base;

/** A string of bulbs across the hall, lit at night. */
export const drawBulbs = (w: number, on: number) => {
    const p = createPixels(w, 14);
    const colors = ['#ffe39a', '#ffa8c5', '#9fd8ff', '#8ee6c4', '#ffc4a3'];
    for (let x = 0; x < w; x++) setPixel(p, x, 3 + Math.round(Math.sin((x / w) * Math.PI * 6) * 2 + 2), '#6a5a70');
    for (let x = 6, k = 0; x < w; x += 14, k++) {
        const y = 4 + Math.round(Math.sin((x / w) * Math.PI * 6) * 2 + 2);
        const lit = (k + on) % 3 !== 0;
        fillCircle(p, x, y + 2, 2, lit ? colors[k % colors.length]! : '#5a5068');
        if (lit) setPixel(p, x - 1, y + 1, '#ffffff');
    }
    return p;
};

/** The truck's chute over the board, where the goods come down. */
export const drawChute = (w: number) => {
    const p = createPixels(w, 14);
    poly(p, [[0, 0], [w - 1, 0], [w - 1 - 10, 9], [10, 9]], '#9aa6bc');
    poly(p, [[2, 1], [w - 3, 1], [w - 3 - 9, 8], [11, 8]], '#c6d0e0');
    fillRect(p, 10, 9, w - 20, 4, '#7d879c');
    fillRect(p, 12, 10, w - 24, 2, '#3a3450');
    for (let x = 6; x < w - 6; x += 8) setPixel(p, x, 3, '#ffffff');
    // a sign: "La Bendición"
    return p;
};

/** The wheelbarrow at the side of the stall, where a finished row goes off to its customer. */
export const drawCarretilla = () => {
    const p = createPixels(34, 22);
    fillCircle(p, 8, 16, 5, '#3a3450');
    fillCircle(p, 8, 16, 3, '#8a90a8');
    fillCircle(p, 8, 16, 1, '#3a3450');
    poly(p, [[2, 4], [28, 4], [24, 13], [6, 13]], '#5aa88a');
    poly(p, [[4, 5], [26, 5], [23, 11], [7, 11]], '#8ee6c4');
    fillRect(p, 4, 4, 24, 1, '#c8fff0');
    drawLine(p, 24, 12, 33, 8, '#8a5a3a');
    drawLine(p, 24, 13, 33, 9, '#8a5a3a');
    drawLine(p, 20, 13, 22, 21, '#6a4a3a');
    return p;
};

/** A rounded card for the side panels. */
export const drawCard = (w: number, h: number, fill: string, edge: string) => {
    const p = createPixels(w, h);
    roundRect(p, 0, 2, w, h - 2, 5, 'rgba(60,40,80,0.25)');
    roundRect(p, 0, 0, w, h - 2, 5, edge);
    roundRect(p, 1, 1, w - 2, h - 4, 4, fill);
    fillRect(p, 5, 1, w - 10, 1, 'rgba(255,255,255,0.7)');
    return p;
};

/** A star of the stall's good name (three of them: lose all three and the stall closes). */
export const drawStar = () => {
    const p = createPixels(11, 11);
    const pts: number[][] = [];
    for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const r = i % 2 ? 2.4 : 5.4;
        pts.push([5 + Math.cos(a) * r, 5.5 + Math.sin(a) * r]);
    }
    poly(p, pts, '#ffffff');
    return p;
};

/** A soft round glow. */
export const drawGlow = (r: number) => {
    const p = createPixels(r * 2 + 1, r * 2 + 1);
    for (let y = -r; y <= r; y++)
        for (let x = -r; x <= r; x++) {
            const d = Math.hypot(x, y) / r;
            if (d <= 1) setPixel(p, x + r, y + r, `rgba(255,255,255,${(Math.pow(1 - d, 2) * 0.9).toFixed(3)})`);
        }
    return p;
};

export const drawBit = (w: number, h: number) => createPixels(w, h, '#ffffff');

// ---------- people ----------

export type TCliente = { name: string; skin: string; hair: string; style: 'moño' | 'corto' | 'gorra' | 'largo' | 'canas' | 'sombrero'; shirt: string };

export const CLIENTES: TCliente[] = [
    { name: 'Doña Tencha', skin: '#c88a62', hair: '#3a2a2a', style: 'moño', shirt: '#ffa8c5' },
    { name: 'Don Beto', skin: '#a8704a', hair: '#e8e8f0', style: 'sombrero', shirt: '#9fd8ff' },
    { name: 'La Niña Rosa', skin: '#e0a882', hair: '#2a1a1a', style: 'largo', shirt: '#c9b4ff' },
    { name: 'Profe Mauricio', skin: '#b87a52', hair: '#2a2228', style: 'corto', shirt: '#8ee6c4' },
    { name: 'Chayito', skin: '#d89a70', hair: '#4a2a1a', style: 'gorra', shirt: '#ffe39a' },
    { name: 'Doña Mercedes', skin: '#9a6040', hair: '#d0d0dc', style: 'canas', shirt: '#ffc4a3' },
];

/** A customer's face: 0 waiting, 1 happy, 2 cross. */
export const drawCliente = (i: number, mood: number) => {
    const c = CLIENTES[i]!;
    const p = createPixels(24, 26);
    const skinD = tone(c.skin, 0.82);
    // shoulders
    roundRect(p, 3, 19, 18, 7, 3, c.shirt);
    fillRect(p, 10, 19, 4, 2, skinD);
    // hair behind
    if (c.style === 'largo') roundRect(p, 4, 4, 16, 17, 5, c.hair);
    if (c.style === 'moño') fillCircle(p, 12, 3, 4, c.hair);
    // the face
    roundRect(p, 6, 5, 12, 14, 5, c.skin);
    fillRect(p, 6, 15, 12, 1, skinD);
    setPixel(p, 5, 11, c.skin);
    setPixel(p, 18, 11, c.skin);
    // hair on top
    if (c.style === 'corto' || c.style === 'moño' || c.style === 'largo' || c.style === 'canas') {
        roundRect(p, 6, 4, 12, 5, 2, c.hair);
        if (c.style === 'largo') fillRect(p, 6, 6, 2, 8, c.hair);
        if (c.style === 'canas') {
            fillRect(p, 5, 6, 2, 6, c.hair);
            fillRect(p, 17, 6, 2, 6, c.hair);
        }
    } else if (c.style === 'gorra') {
        roundRect(p, 6, 3, 12, 5, 2, '#ff6f6f');
        fillRect(p, 13, 7, 8, 2, '#d84a4a');
    } else {
        // a straw hat
        fillEllipse(p, 12, 6, 10, 2, '#e8c870');
        roundRect(p, 7, 1, 10, 6, 2, '#f4d888');
        fillRect(p, 7, 5, 10, 1, '#a8703a');
    }
    // eyes, brows and mouth by mood
    const eye = '#2a2238';
    if (mood === 1) {
        drawLine(p, 8, 11, 10, 10, eye);
        drawLine(p, 10, 10, 10, 10, eye);
        drawLine(p, 14, 10, 16, 11, eye);
        fillRect(p, 9, 14, 6, 1, '#8a2a3a');
        fillRect(p, 10, 15, 4, 1, '#ff8a9a');
        setPixel(p, 7, 13, '#ff9aa8');
        setPixel(p, 17, 13, '#ff9aa8');
    } else {
        fillRect(p, 9, 10, 1, 2, eye);
        fillRect(p, 14, 10, 1, 2, eye);
        if (mood === 2) {
            drawLine(p, 8, 8, 10, 9, eye);
            drawLine(p, 16, 8, 14, 9, eye);
            fillRect(p, 10, 15, 4, 1, '#6a2a3a');
            setPixel(p, 9, 16, '#6a2a3a');
            setPixel(p, 14, 16, '#6a2a3a');
        } else {
            fillRect(p, 10, 15, 4, 1, '#8a3a4a');
        }
    }
    return p;
};

/** Doña Chepa, the stall's owner: head scarf, earrings, apron. `talk` opens her mouth. */
export const drawChepa = (talk: number, mood: 'feliz' | 'apurada' = 'feliz') => {
    const p = createPixels(30, 32);
    const skin = '#b87a56';
    const skinD = tone(skin, 0.82);
    // apron over her blouse
    roundRect(p, 3, 23, 24, 9, 4, '#ff9ab8');
    roundRect(p, 9, 24, 12, 8, 2, '#fff6e8');
    fillRect(p, 13, 23, 4, 2, skinD);
    // the face
    roundRect(p, 7, 7, 16, 17, 6, skin);
    fillRect(p, 7, 19, 16, 1, skinD);
    // the scarf, mint with dots
    roundRect(p, 5, 2, 20, 9, 4, '#7fd8b8');
    fillRect(p, 5, 8, 20, 2, '#5ab898');
    for (const [x, y] of [[9, 4], [14, 3], [19, 5], [11, 7], [17, 7]] as const) setPixel(p, x, y, '#ffffff');
    fillCircle(p, 25, 9, 2, '#7fd8b8');
    // earrings
    setPixel(p, 6, 16, '#ffd34d');
    setPixel(p, 23, 16, '#ffd34d');
    // eyes and brows
    const eye = '#2a2238';
    fillRect(p, 11, 13, 2, 2, eye);
    fillRect(p, 17, 13, 2, 2, eye);
    if (mood === 'apurada') {
        drawLine(p, 10, 11, 13, 12, eye);
        drawLine(p, 20, 11, 17, 12, eye);
    } else {
        fillRect(p, 10, 11, 3, 1, '#4a2a2a');
        fillRect(p, 17, 11, 3, 1, '#4a2a2a');
    }
    setPixel(p, 9, 17, '#ff8a9a');
    setPixel(p, 21, 17, '#ff8a9a');
    // the mouth
    if (talk) {
        roundRect(p, 13, 18, 5, 4, 1, '#7a2a3a');
        fillRect(p, 14, 20, 3, 1, '#ff8a9a');
    } else if (mood === 'apurada') fillRect(p, 13, 19, 4, 1, '#7a2a3a');
    else {
        fillRect(p, 12, 19, 6, 1, '#7a2a3a');
        setPixel(p, 12, 18, '#7a2a3a');
        setPixel(p, 17, 18, '#7a2a3a');
    }
    return p;
};

/** A speech bubble's tail. */
export const drawTail = () => {
    const p = createPixels(6, 6);
    poly(p, [[0, 0], [5, 0], [0, 5]], MERCADO.cream);
    return p;
};

/** The menu's icon: a small stack of the market's goods, one row about to be completed. */
export const drawBloquesIcon = () => {
    const p = createPixels(52, 52);
    roundRect(p, 0, 0, 52, 52, 6, '#3a3058');
    roundRect(p, 2, 2, 48, 48, 5, '#4a4070');
    const cells: [number, number, number][] = [
        [0, 3, 0], [1, 3, 0], [2, 3, 3], [3, 3, 3],
        [0, 2, 1], [1, 2, 4], [3, 2, 5],
        [1, 1, 4], [2, 0, 2], [2, 1, 2],
    ];
    for (const [x, y, g] of cells) blitPixels(p, drawGood(g), 2 + x * CELL, 2 + y * CELL);
    return p;
};
