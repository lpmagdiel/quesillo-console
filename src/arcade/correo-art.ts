// Correo Fantasma's art, all drawn in code: the town (ground, streets, the lake, the houses with
// their tiled roofs, the church, the kiosk, the dam) baked into one picture, and the things that
// stand in it (trees, tombs, lamp posts), the carrier with his lantern, the shadows and the fog.
// The scene lights it all with 2D lamps, so it is painted in its daytime colours.
import { createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { clamp, disc, lerp, line, outline, oval, put, rect, rgb, rng } from './fritanga-icon';
import type { TRGB } from './fritanga-icon';
import { BUILDINGS, MH, MW, T, Ter } from './correo-map';
import type { TBuilding, TProp } from './correo-map';
import { CORREO } from './correo-icon';

const hash = (x: number, y: number, s = 0) => {
    let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const shade = (c: TRGB, k: number): TRGB => [c[0] * k, c[1] * k, c[2] * k];

// ---------- the ground ----------

const GRASS = rgb('#4f7a4a');
const GRASS2 = rgb('#5f8a52');
const YARD = rgb('#5a6a48');
const STONE = rgb('#9a9088');
const STONE_D = rgb('#6a625e');
const DIRT = rgb('#9a7a52');
const PLAZA = rgb('#b8a890');
const PLAZA_D = rgb('#8a7c6a');
const WATER = rgb('#2c5a8a');
const WATER_D = rgb('#1e4070');
const SAND = rgb('#c8b080');
const PLANK = rgb('#8a6a42');

const groundPixel = (t: Ter, x: number, y: number, tx: number, ty: number): TRGB => {
    const n = hash(x, y);
    switch (t) {
        case Ter.Grass:
        case Ter.Yard: {
            const base = t === Ter.Yard ? YARD : lerp(GRASS, GRASS2, hash(tx >> 1, ty >> 1, 3) * 0.7);
            if (n > 0.93) return shade(base, 1.25);
            if (n < 0.06) return shade(base, 0.8);
            return shade(base, 0.95 + hash(x >> 2, y >> 2, 9) * 0.1);
        }
        case Ter.Street: {
            // cobbles, in staggered rows
            const row = Math.floor(y / 5);
            const off = row % 2 ? 3 : 0;
            const cx = (x + off) % 6;
            const cy = y % 5;
            if (cx === 0 || cy === 0) return STONE_D;
            const k = 0.9 + hash(Math.floor((x + off) / 6), row, 5) * 0.2;
            return shade(STONE, cx === 1 || cy === 1 ? k * 1.12 : k);
        }
        case Ter.Dirt:
            return shade(DIRT, n > 0.9 ? 0.82 : n < 0.08 ? 1.12 : 1);
        case Ter.Plaza: {
            const cx = x % 8;
            const cy = y % 8;
            if (cx === 0 || cy === 0) return PLAZA_D;
            const k = ((x >> 3) + (y >> 3)) % 2 ? 1 : 0.92;
            return shade(PLAZA, k);
        }
        case Ter.Water: {
            const w = Math.sin(x * 0.35 + Math.sin(y * 0.6) * 2) + Math.sin(y * 0.9);
            if (w > 1.6 && n > 0.4) return shade(WATER, 1.35);
            return lerp(WATER, WATER_D, clamp((y - 34 * T) / (6 * T)) * 0.8 + (w < -1.2 ? 0.2 : 0));
        }
        case Ter.Sand:
            return shade(SAND, n > 0.9 ? 0.85 : 1);
        case Ter.Pier: {
            if (x % 16 === 0) return shade(PLANK, 0.6);
            if (y % 4 === 0) return shade(PLANK, 0.72);
            return shade(PLANK, 0.92 + hash(x >> 4, y >> 2, 2) * 0.16);
        }
    }
    return GRASS;
};

// ---------- buildings ----------

const drawRoof = (p: TPixels, x0: number, y0: number, w: number, h: number, color: string) => {
    const c = rgb(color);
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            // clay tiles in rows, the ridge on top lighter, darker towards the eaves
            const row = Math.floor(y / 4);
            const off = row % 2 ? 2 : 0;
            let k = 0.85 + (1 - y / h) * 0.25;
            if (y % 4 === 3) k *= 0.72;
            else if ((x + off) % 4 === 0) k *= 0.85;
            if (y < 2) k = 1.2;
            put(p, x0 + x, y0 + y, shade(c, k));
        }
    // the eaves' shadow
    rect(p, x0, y0 + h, w, 1, '#000000', 0.35);
};

const drawFacade = (p: TPixels, b: TBuilding, x0: number, y0: number, h: number) => {
    const wall = rgb(b.wall);
    const w = b.w * T;
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const n = hash(x0 + x, y0 + y, 7);
            put(p, x0 + x, y0 + y, shade(wall, (y > h - 4 ? 0.7 : 1) * (0.96 + n * 0.06)));
        }
    // the door
    const dx = x0 + (b.door - b.x) * T + 3;
    rect(p, dx, y0 + h - 15, 10, 15, '#5a3420');
    rect(p, dx + 1, y0 + h - 14, 8, 14, '#7a4a2a');
    line(p, dx + 5, y0 + h - 14, dx + 5, y0 + h - 1, '#5a3420');
    put(p, dx + 7, y0 + h - 7, '#e8c860');
    rect(p, dx - 1, y0 + h - 16, 12, 1, shade(wall, 0.6));
    // windows with wooden bars, either side of the door
    for (let tx = b.x; tx < b.x + b.w; tx++) {
        if (tx === b.door) continue;
        const wx = x0 + (tx - b.x) * T + 4;
        const wy = y0 + 4;
        if (h < 14) continue;
        rect(p, wx - 1, wy - 1, 10, 10, shade(wall, 0.65));
        rect(p, wx, wy, 8, 8, '#1a1a2e');
        for (let i = 1; i < 8; i += 2) line(p, wx + i, wy, wx + i, wy + 7, '#6a4a2a');
        rect(p, wx - 2, wy + 8, 12, 1, shade(wall, 0.55));
    }
};

const drawBuilding = (p: TPixels, b: TBuilding) => {
    const x0 = b.x * T;
    const y0 = b.y * T;
    const w = b.w * T;
    const h = b.h * T;
    if (b.kind === 'kiosko') {
        // a round bandstand: steps, columns, a red roof seen from above
        oval(p, x0 + w / 2, y0 + h - 12, w / 2, 12, '#c8c0b0');
        oval(p, x0 + w / 2, y0 + h - 13, w / 2 - 3, 10, '#e0d8c8');
        for (let i = 0; i < 5; i++) {
            const cx = x0 + 6 + (i * (w - 12)) / 4;
            rect(p, cx - 1, y0 + h - 30, 3, 20, '#f0e8d8');
            rect(p, cx + 1, y0 + h - 30, 1, 20, '#b8b0a0');
        }
        oval(p, x0 + w / 2, y0 + 20, w / 2 + 2, 18, b.roof);
        oval(p, x0 + w / 2, y0 + 18, w / 2 - 6, 13, shade(rgb(b.roof), 1.15));
        oval(p, x0 + w / 2, y0 + 16, 6, 5, shade(rgb(b.roof), 1.3));
        for (let a = 0; a < 8; a++) {
            const ang = (a / 8) * Math.PI * 2;
            line(p, x0 + w / 2, y0 + 18, x0 + w / 2 + Math.cos(ang) * (w / 2), y0 + 20 + Math.sin(ang) * 17, shade(rgb(b.roof), 0.75));
        }
        disc(p, x0 + w / 2, y0 + 12, 2, '#ffd86a');
        return;
    }
    if (b.kind === 'iglesia') {
        const facadeH = 40;
        drawRoof(p, x0 + 12, y0 + 4, w - 24, h - facadeH - 4, b.roof);
        // two bell towers, the facade between them
        for (const tx of [x0, x0 + w - 18]) {
            rect(p, tx, y0, 18, h, '#e8e4d8');
            rect(p, tx, y0, 18, 3, '#c8c4b8');
            rect(p, tx + 5, y0 + 8, 8, 12, '#1a1a2e');
            disc(p, tx + 9, y0 + 8, 4, '#1a1a2e');
            disc(p, tx + 9, y0 + 14, 3, '#c8a040'); // the bell
            rect(p, tx + 2, y0 - 0, 14, 2, '#9a8a7a');
            rect(p, tx + 8, y0 + 24, 2, 8, '#c8c4b8');
        }
        rect(p, x0 + 18, y0 + h - facadeH, w - 36, facadeH, '#f0ece0');
        // the round window and the arched door
        disc(p, x0 + w / 2, y0 + h - facadeH + 10, 5, '#3a4a8a');
        disc(p, x0 + w / 2, y0 + h - facadeH + 10, 3, '#8a5ab8');
        const dx = x0 + (b.door - b.x) * T;
        rect(p, dx + 1, y0 + h - 18, 14, 18, '#5a3420');
        disc(p, dx + 8, y0 + h - 18, 7, '#5a3420');
        rect(p, dx + 2, y0 + h - 17, 12, 17, '#7a4a2a');
        line(p, dx + 8, y0 + h - 22, dx + 8, y0 + h - 1, '#5a3420');
        rect(p, x0 + 18, y0 + h - 3, w - 36, 3, '#b8b0a0');
        // the cross over the facade
        rect(p, x0 + w / 2 - 1, y0 + 4, 3, 12, '#3a3a4a');
        rect(p, x0 + w / 2 - 4, y0 + 7, 9, 3, '#3a3a4a');
        return;
    }
    const facadeH = b.h >= 5 ? 28 : 24;
    drawRoof(p, x0, y0, w, h - facadeH, b.roof);
    drawFacade(p, b, x0, y0 + h - facadeH, facadeH);
    if (b.sign) {
        // a board over the door with the name in tiny letters (blocks of ink)
        const sw = b.sign.length * 4 + 4;
        const sx = x0 + (b.door - b.x) * T + 8 - sw / 2;
        const sy = y0 + h - facadeH - 3;
        rect(p, sx, sy, sw, 7, '#3a2a1a');
        rect(p, sx + 1, sy + 1, sw - 2, 5, '#e8dcc0');
        for (let i = 0; i < b.sign.length; i++) rect(p, sx + 3 + i * 4, sy + 2, 3, 3, b.kind === 'correos' ? '#b8453a' : '#3a3a5a');
    }
    if (b.kind === 'correos') {
        // a red mailbox by the door
        const mx = x0 + (b.door - b.x) * T - 10;
        rect(p, mx, y0 + h - 14, 7, 10, '#c8382a');
        rect(p, mx, y0 + h - 14, 7, 2, '#e8584a');
        rect(p, mx + 1, y0 + h - 11, 5, 1, '#3a1010');
        rect(p, mx + 3, y0 + h - 4, 1, 4, '#3a3a3a');
    }
};

/** The whole town, ground and buildings, as one picture of MW*T by MH*T. */
export const drawTown = (town: { terAt: (x: number, y: number) => Ter }): TPixels => {
    const p = createPixels(MW * T, MH * T);
    const d = p.data;
    for (let ty = 0; ty < MH; ty++)
        for (let tx = 0; tx < MW; tx++) {
            const t = town.terAt(tx, ty);
            for (let j = 0; j < T; j++)
                for (let i = 0; i < T; i++) {
                    const x = tx * T + i;
                    const y = ty * T + j;
                    const c = groundPixel(t, x, y, tx, ty);
                    const k = (y * p.width + x) * 4;
                    d[k] = c[0];
                    d[k + 1] = c[1];
                    d[k + 2] = c[2];
                    d[k + 3] = 255;
                }
        }
    // soft edges: grass bleeds a little over the street, the shore foams
    for (let ty = 0; ty < MH; ty++)
        for (let tx = 0; tx < MW; tx++) {
            const t = town.terAt(tx, ty);
            if (t === Ter.Water && town.terAt(tx, ty - 1) !== Ter.Water && town.terAt(tx, ty - 1) !== Ter.Pier)
                for (let i = 0; i < T; i++) {
                    put(p, tx * T + i, ty * T, '#e8f0ff', 0.6);
                    if (hash(tx * T + i, ty, 4) > 0.5) put(p, tx * T + i, ty * T + 1, '#c8e0ff', 0.4);
                }
            if ((t === Ter.Street || t === Ter.Dirt) && town.terAt(tx, ty - 1) === Ter.Grass)
                for (let i = 0; i < T; i++) if (hash(tx * T + i, ty, 6) > 0.4) put(p, tx * T + i, ty * T, GRASS2);
        }
    // the pier's posts in the water
    for (let y = 34; y < MH; y += 2) {
        rect(p, 9 * T - 2, y * T + 4, 3, 6, '#4a3420');
        rect(p, 11 * T - 1, y * T + 4, 3, 6, '#4a3420');
    }
    // the dam: a concrete wall with a crack running down it
    rect(p, 40 * T, 2 * T, 20 * T, T, '#8a8a92');
    for (let x = 40 * T; x < MW * T; x += 12) rect(p, x, 2 * T, 1, T, '#6a6a72');
    rect(p, 40 * T, 2 * T, 20 * T, 2, '#b8b8c0');
    rect(p, 40 * T, 3 * T - 2, 20 * T, 2, '#5a5a62');
    let cx = 51 * T;
    for (let y = 2 * T; y < 3 * T; y++) {
        cx += hash(y, 1, 3) > 0.5 ? 1 : -1;
        put(p, cx, y, '#2a2a32');
        put(p, cx + 1, y, '#3a3a42', 0.6);
    }
    // the cemetery's low wall
    for (let x = 1; x <= 15; x++) {
        if (x === 8 || x === 9) continue;
        rect(p, x * T, 10 * T + 4, T, 10, '#c8c0b0');
        rect(p, x * T, 10 * T + 4, T, 2, '#e8e0d0');
    }
    for (let y = 0; y <= 10; y++) {
        rect(p, T + 4, y * T, 8, T, '#c8c0b0');
        rect(p, 15 * T + 4, y * T, 8, T, '#c8c0b0');
    }
    rect(p, T, 0, 15 * T, 8, '#c8c0b0');
    for (const b of BUILDINGS) drawBuilding(p, b);
    return p;
};

// ---------- things standing in the town ----------

/** A prop's picture and where its foot is inside it (the bottom middle of its tile). */
export const drawProp = (pr: TProp): { p: TPixels; footY: number } => {
    const r = rng(pr.v * 31 + 7);
    switch (pr.kind) {
        case 'arbol':
        case 'malinche': {
            const big = pr.kind === 'malinche';
            const w = big ? 44 : 30;
            const h = big ? 46 : 36;
            const p = createPixels(w, h);
            const trunkH = big ? 12 : 9;
            rect(p, w / 2 - 2, h - trunkH - 2, 4, trunkH, '#5a3a22');
            rect(p, w / 2 - 2, h - trunkH - 2, 1, trunkH, '#7a5232');
            oval(p, w / 2, h - 3, w / 3, 2.5, '#000000', 0.3);
            const leaf = rgb(big ? '#2f6a2a' : r() > 0.5 ? '#2f6a3a' : '#3a7a34');
            const cy = h - trunkH - (big ? 15 : 11);
            const blobs = big ? 9 : 6;
            for (let i = 0; i < blobs; i++) {
                const a = (i / blobs) * Math.PI * 2;
                disc(p, w / 2 + Math.cos(a) * (w * 0.24), cy + Math.sin(a) * (h * 0.14), big ? 9 : 7, shade(leaf, 0.85));
            }
            disc(p, w / 2, cy, big ? 13 : 9.5, leaf);
            for (let i = 0; i < (big ? 30 : 14); i++) {
                const x = w / 2 + (r() - 0.5) * w * 0.7;
                const y = cy + (r() - 0.7) * h * 0.4;
                disc(p, x, y, 1.6, shade(leaf, 1.3), 0.7);
                // the malinche's red flowers
                if (big && r() > 0.3) disc(p, x + 1, y + 2, 1.2, r() > 0.5 ? '#ff4a2a' : '#ff8a2a');
            }
            outline(p, '#10180e', 0.8);
            return { p, footY: h - 3 };
        }
        case 'palmera': {
            const p = createPixels(34, 40);
            for (let y = 12; y < 38; y++) rect(p, 16 + Math.sin(y * 0.15) * 2, y, 3, 1, y % 3 ? '#8a6a42' : '#6a4a2a');
            oval(p, 17, 38, 7, 2, '#000000', 0.3);
            for (let i = 0; i < 7; i++) {
                const a = -Math.PI + (i / 6) * Math.PI + (r() - 0.5) * 0.3;
                for (let k = 0; k < 14; k++) {
                    const x = 17 + Math.cos(a) * k;
                    const y = 11 + Math.sin(a) * k * 0.6 + (k * k) / 28;
                    disc(p, x, y, 1.6 - k * 0.06, k % 2 ? '#3a8a3a' : '#2f7a34');
                }
            }
            disc(p, 17, 12, 2, '#6a4a2a');
            outline(p, '#10180e', 0.8);
            return { p, footY: 38 };
        }
        case 'tumba': {
            const p = createPixels(14, 18);
            rect(p, 2, 4, 10, 12, '#a8a8b0');
            disc(p, 7, 5, 5, '#a8a8b0');
            rect(p, 3, 4, 8, 11, '#c0c0c8');
            disc(p, 7, 5, 4, '#c0c0c8');
            rect(p, 5, 7, 4, 1, '#7a7a88');
            rect(p, 5, 9, 4, 1, '#7a7a88');
            rect(p, 1, 15, 12, 2, '#6a6a72');
            if (r() > 0.5) disc(p, 3, 15, 1.5, r() > 0.5 ? '#ffd23f' : '#ff7eb6');
            outline(p, '#1a1a22', 0.8);
            return { p, footY: 16 };
        }
        case 'cruz': {
            const p = createPixels(14, 20);
            rect(p, 6, 2, 3, 16, '#e8e4e0');
            rect(p, 2, 6, 11, 3, '#e8e4e0');
            rect(p, 8, 2, 1, 16, '#b8b4b0');
            rect(p, 3, 17, 9, 2, '#6a5a4a');
            outline(p, '#1a1a22', 0.8);
            return { p, footY: 18 };
        }
        case 'puesto': {
            const p = createPixels(34, 30);
            rect(p, 2, 12, 30, 14, '#8a5a32');
            rect(p, 2, 12, 30, 3, '#a87a4a');
            for (let i = 0; i < 6; i++) disc(p, 6 + i * 4.5, 11, 2, ['#ffd23f', '#ff7a3a', '#8ad84a', '#e8c890'][i % 4]!);
            // a striped awning on poles
            rect(p, 3, 2, 1, 12, '#5a3a22');
            rect(p, 30, 2, 1, 12, '#5a3a22');
            for (let x = 0; x < 34; x++) rect(p, x, 0, 1, 5, Math.floor(x / 4) % 2 ? '#f0e8d8' : '#3a9a7a');
            for (let x = 0; x < 34; x += 4) disc(p, x + 2, 5, 2, Math.floor(x / 4) % 2 ? '#f0e8d8' : '#3a9a7a');
            outline(p, '#1a1018', 0.8);
            return { p, footY: 26 };
        }
        case 'banca': {
            const p = createPixels(16, 12);
            rect(p, 1, 3, 14, 3, '#7a5a3a');
            rect(p, 1, 7, 14, 2, '#8a6a42');
            rect(p, 2, 9, 2, 3, '#3a3a3a');
            rect(p, 12, 9, 2, 3, '#3a3a3a');
            outline(p, '#1a1018', 0.8);
            return { p, footY: 11 };
        }
        case 'pozo': {
            const p = createPixels(20, 26);
            oval(p, 10, 18, 8, 5, '#8a8a92');
            oval(p, 10, 17, 6, 3.5, '#1a2a4a');
            rect(p, 2, 18, 16, 6, '#8a8a92');
            for (let x = 2; x < 18; x += 4) rect(p, x, 18, 1, 6, '#6a6a72');
            rect(p, 3, 4, 2, 15, '#5a3a22');
            rect(p, 15, 4, 2, 15, '#5a3a22');
            rect(p, 1, 2, 18, 3, '#a8603a');
            line(p, 10, 5, 10, 13, '#c8b890');
            rect(p, 8, 12, 4, 3, '#7a5a3a');
            outline(p, '#1a1018', 0.8);
            return { p, footY: 24 };
        }
        case 'tendedero': {
            const p = createPixels(70, 26);
            rect(p, 2, 4, 2, 21, '#5a3a22');
            rect(p, 66, 4, 2, 21, '#5a3a22');
            for (let x = 3; x < 67; x++) put(p, x, 5 + Math.sin(((x - 3) / 64) * Math.PI) * 3, '#d8d0c0');
            const clothes = ['#e8e0f0', '#ff9a8a', '#8ab8e8', '#f0e090', '#a8e0a8'];
            for (let i = 0; i < 5; i++) {
                const x = 9 + i * 11;
                const y = 6 + Math.sin(((x - 3) / 64) * Math.PI) * 3;
                rect(p, x, y, 8, 9 + (i % 2) * 3, clothes[i]!);
                rect(p, x, y, 8, 1, '#ffffff', 0.5);
            }
            outline(p, '#1a1018', 0.6);
            return { p, footY: 24 };
        }
        case 'bote': {
            const p = createPixels(30, 14);
            oval(p, 15, 7, 13, 5, '#a84a3a');
            oval(p, 15, 6, 11, 3.5, '#5a3a22');
            rect(p, 13, 3, 4, 7, '#7a5a3a');
            outline(p, '#0a1020', 0.8);
            return { p, footY: 10 };
        }
    }
};

/** A lamp post, 12 by 36: its foot at the bottom, the lamp's glass at (6, 6). */
export const drawFarola = (): TPixels => {
    const p = createPixels(12, 36);
    rect(p, 5, 10, 2, 24, '#2a2a34');
    rect(p, 6, 10, 1, 24, '#4a4a58');
    rect(p, 3, 32, 6, 3, '#2a2a34');
    rect(p, 2, 1, 8, 2, '#2a2a34');
    rect(p, 3, 3, 6, 6, '#8a8a7a');
    rect(p, 4, 4, 4, 4, '#c8c0a0');
    rect(p, 4, 9, 4, 1, '#2a2a34');
    rect(p, 5, 0, 2, 1, '#2a2a34');
    return p;
};

/** The lit glass of a lamp, drawn unlit over the post. */
export const drawFlame = (): TPixels => {
    const p = createPixels(6, 6);
    rect(p, 0, 0, 6, 6, '#ffe8a0');
    rect(p, 1, 1, 4, 4, '#fff8e0');
    disc(p, 3, 3, 1.4, '#ffffff');
    return p;
};

/** A round soft glow, white, for tinting. */
export const drawGlow = (r: number): TPixels => {
    const p = createPixels(r * 2, r * 2);
    for (let y = 0; y < r * 2; y++)
        for (let x = 0; x < r * 2; x++) {
            const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r;
            if (d < 1) put(p, x, y, '#ffffff', Math.pow(1 - d, 2));
        }
    return p;
};

/** A wisp of fog, soft and wide. */
export const drawFog = (seed: number): TPixels => {
    const p = createPixels(48, 30);
    const r = rng(seed);
    for (let i = 0; i < 9; i++) {
        const cx = 10 + r() * 28;
        const cy = 10 + r() * 10;
        const rr = 6 + r() * 7;
        for (let y = 0; y < 30; y++)
            for (let x = 0; x < 48; x++) {
                const d = Math.hypot(x - cx, (y - cy) * 1.4) / rr;
                if (d < 1) put(p, x, y, '#ffffff', (1 - d) * 0.22);
            }
    }
    return p;
};

export type TDir = 'down' | 'up' | 'left' | 'right';

/**
 * The carrier, 16 by 22: a blue cap, a khaki shirt, a brown bag across his chest and the lantern in
 * his hand. Four directions, walking frames 0 to 3 (0 and 2 standing).
 */
export const drawCarrier = (dir: TDir, frame: number): TPixels => {
    const p = createPixels(16, 22);
    const skin = '#c88a5a';
    const shirt = '#c8b078';
    const shirtD = '#9a8858';
    const pants = '#2a3a5a';
    const cap = '#2a4a8a';
    const bag = '#7a4a22';
    const step = frame % 2 === 1 ? (frame === 1 ? 1 : -1) : 0;
    oval(p, 8, 20.5, 5, 1.5, '#000000', 0.35);
    const side = dir === 'left' || dir === 'right';
    const flip = dir === 'left';
    const X = (x: number) => (flip ? 15 - x : x);
    if (side) {
        // legs, one forward, one back
        rect(p, X(6) - (flip ? 1 : 0), 15, 2, 5 - Math.max(0, step), pants);
        rect(p, X(8) - (flip ? 1 : 0), 15, 2, 5 - Math.max(0, -step), pants);
        rect(p, X(6 + step) - (flip ? 1 : 0), 19, 3, 1, '#1a1a1a');
        rect(p, X(8 - step) - (flip ? 1 : 0), 19, 3, 1, '#1a1a1a');
        rect(p, 5, 8, 6, 8, shirt);
        rect(p, flip ? 5 : 10, 8, 1, 8, shirtD);
        // the bag on his far hip
        rect(p, X(4) - (flip ? 2 : 0), 11, 3, 5, bag);
        line(p, X(5), 8, X(9), 12, bag);
        // head
        rect(p, 5, 2, 6, 6, skin);
        rect(p, X(10) - (flip ? 0 : 0), 4, 1, 2, skin);
        rect(p, X(9), 4, 1, 1, '#1a1a1a');
        rect(p, 5, 1, 6, 2, cap);
        rect(p, X(10), 3, 3, 1, cap);
        rect(p, X(5) - (flip ? 0 : 0), 3, 1, 3, '#2a1a10');
        // the arm with the lantern, held out in front
        rect(p, X(10), 9, 2, 4, shirt);
        rect(p, X(12) - (flip ? 1 : 0), 12, 2, 1, '#2a2a2a');
        rect(p, X(12) - (flip ? 2 : 0), 13, 3, 4, '#ffcf7a');
        rect(p, X(12) - (flip ? 2 : 0), 13, 3, 1, '#3a3a3a');
    } else {
        const up = dir === 'up';
        rect(p, 5, 15, 2, 5 - Math.max(0, step), pants);
        rect(p, 9, 15, 2, 5 - Math.max(0, -step), pants);
        rect(p, 5, 19 - Math.max(0, step), 2, 1, '#1a1a1a');
        rect(p, 9, 19 - Math.max(0, -step), 2, 1, '#1a1a1a');
        rect(p, 4, 8, 8, 8, shirt);
        rect(p, 4, 15, 8, 1, shirtD);
        // the bag's strap across the chest, the bag on the hip
        line(p, up ? 11 : 4, 8, up ? 5 : 11, 13, bag);
        rect(p, up ? 3 : 10, 12, 4, 4, bag);
        if (!up) rect(p, 11, 13, 1, 1, '#e8d8a0');
        // arms
        rect(p, 3, 9, 1, 5 + step, shirt);
        rect(p, 12, 9, 1, 5 - step, shirt);
        // head
        rect(p, 5, 2, 6, 6, skin);
        if (!up) {
            rect(p, 6, 4, 1, 1, '#1a1a1a');
            rect(p, 9, 4, 1, 1, '#1a1a1a');
            rect(p, 7, 6, 2, 1, '#a86a4a');
        } else rect(p, 5, 3, 6, 4, '#2a1a10');
        rect(p, 5, 1, 6, 2, cap);
        if (!up) rect(p, 4, 3, 8, 1, cap);
        put(p, 8, 1, '#ffd86a');
        // the lantern in his right hand
        const lx = up ? 2 : 12;
        rect(p, lx, 13 - step, 3, 4, '#ffcf7a');
        rect(p, lx, 13 - step, 3, 1, '#3a3a3a');
    }
    outline(p, '#0c0a18', 0.9);
    return p;
};

/** A shadow: a ragged black shape, 18 by 18, that ripples with `frame` (0 to 3). Eyes are separate. */
export const drawShadow = (frame: number): TPixels => {
    const p = createPixels(18, 18);
    for (let y = 0; y < 18; y++)
        for (let x = 0; x < 18; x++) {
            const dx = (x + 0.5 - 9) / 7.5;
            const dy = (y + 0.5 - 8) / 7.5;
            const wob = Math.sin(Math.atan2(dy, dx) * 5 + frame * 1.57) * 0.12;
            const d = Math.hypot(dx, dy * (y > 8 ? 0.75 : 1));
            if (d < 1 + wob) put(p, x, y, '#06040e', clamp((1 + wob - d) * 4) * 0.92);
        }
    // tattered strands below
    for (let i = 0; i < 4; i++) {
        const x = 4 + i * 3.4;
        const len = 3 + ((i + frame) % 3);
        for (let k = 0; k < len; k++) put(p, x + Math.sin(k + frame + i) * 0.8, 14 + k, '#06040e', 0.8 - k * 0.15);
    }
    return p;
};

export const drawEyes = (): TPixels => {
    const p = createPixels(8, 3);
    rect(p, 0, 0, 2, 3, '#ff5a6a');
    rect(p, 6, 0, 2, 3, '#ff5a6a');
    put(p, 0, 0, '#ffd0d0');
    put(p, 6, 0, '#ffd0d0');
    return p;
};

// ---------- the HUD's little pictures ----------

export const drawCandle = (lit: boolean): TPixels => {
    const p = createPixels(7, 12);
    rect(p, 1, 5, 5, 7, lit ? '#f0e8d8' : '#5a5a6a');
    rect(p, 1, 5, 1, 7, lit ? '#ffffff' : '#6a6a7a');
    rect(p, 3, 3, 1, 2, '#2a2a2a');
    if (lit) {
        oval(p, 3.5, 2, 1.6, 2.4, '#ffb03a');
        oval(p, 3.5, 2.5, 0.8, 1.4, '#fff8c0');
    }
    return p;
};

export const drawEnvelope = (red = false): TPixels => {
    const p = createPixels(13, 9);
    rect(p, 0, 0, 13, 9, red ? '#f0d8c8' : CORREO.paper);
    line(p, 0, 0, 6, 5, '#b8a880');
    line(p, 12, 0, 6, 5, '#b8a880');
    rect(p, 0, 8, 13, 1, '#b8a880');
    if (red) {
        rect(p, 0, 0, 13, 2, CORREO.red);
        disc(p, 6, 5, 1.6, CORREO.red);
    } else disc(p, 6, 5, 1.4, '#c8483a');
    return p;
};

/** A white 1px dot to stretch into bars and boxes. */
export const drawDot = (): TPixels => createPixels(2, 2, '#ffffff');
