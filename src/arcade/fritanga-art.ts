// Pixel art for Fritanga Express: the street at night behind the stall (a different one each
// night), the stall's awning and counter, the stoves and pots, the customers and the abuela.
import { createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { clamp, disc, lerp, line, outline, oval, put, rect, rgb, rng } from './fritanga-icon';
import type { TRGB } from './fritanga-icon';

// ---------- small things ----------

export const drawDot = (): TPixels => createPixels(2, 2, '#ffffff');
export const drawGlow = (r: number): TPixels => {
    const p = createPixels(r * 2, r * 2);
    for (let y = 0; y < r * 2; y++)
        for (let x = 0; x < r * 2; x++) {
            const d = Math.hypot(x + 0.5 - r, y + 0.5 - r) / r;
            if (d < 1) put(p, x, y, [255, 255, 255], Math.pow(1 - d, 2));
        }
    return p;
};
export const drawPuff = (): TPixels => {
    const p = createPixels(8, 8);
    disc(p, 4, 4, 3.5, '#ffffff', 0.55);
    disc(p, 3.5, 3.5, 2.2, '#ffffff', 0.45);
    return p;
};
export const drawCoin = (): TPixels => {
    const p = createPixels(9, 9);
    disc(p, 4.5, 4.5, 4, '#b07a10');
    disc(p, 4.3, 4.3, 3.3, '#ffcc33');
    rect(p, 4, 2, 1, 5, '#b07a10');
    put(p, 3, 3, '#fff3a0');
    return p;
};

// ---------- the stall ----------

/** The awning's edge, red and white stripes with scallops, across the top of the screen. */
export const drawAwning = (W: number): TPixels => {
    const p = createPixels(W, 16);
    for (let x = 0; x < W; x++) {
        const stripe = Math.floor(x / 16) % 2 === 0;
        const scallop = 11 + Math.round(Math.sin(((x % 16) / 16) * Math.PI) * 4);
        for (let y = 0; y < scallop; y++) {
            const c = stripe ? (y < 2 ? '#8a1a1a' : '#e8402e') : y < 2 ? '#a8a0a0' : '#fff4e8';
            put(p, x, y, c);
        }
        put(p, x, scallop, stripe ? '#7a1410' : '#b8a8a0');
        put(p, x, scallop + 1, '#000000', 0.25);
    }
    return p;
};

/** The front of the counter, painted wood with the stall's name. */
export const drawCounter = (W: number, h: number): TPixels => {
    const p = createPixels(W, h);
    const r = rng(41);
    rect(p, 0, 0, W, 4, '#d89a5a');
    rect(p, 0, 0, W, 1, '#ffd29a');
    rect(p, 0, 3, W, 1, '#8a4a20');
    for (let y = 4; y < h; y++)
        for (let x = 0; x < W; x++) {
            const plank = Math.floor(x / 24);
            const k = 0.85 + ((plank * 37) % 7) * 0.02 + Math.sin(x * 0.6 + plank + y * 0.08) * 0.03;
            put(p, x, y, lerp(rgb('#1f7a8c'), rgb('#2aa0b0'), clamp((k - 0.8) * 4)));
            if (x % 24 === 0) put(p, x, y, '#145060');
        }
    // a painted yellow trim and little flowers, like the carts painted by hand
    rect(p, 0, 5, W, 1, '#ffd23f');
    rect(p, 0, h - 2, W, 1, '#ffd23f');
    for (let x = 12; x < W; x += 48) {
        for (let k = 0; k < 5; k++) {
            const a = (k / 5) * Math.PI * 2;
            disc(p, x + Math.cos(a) * 2, 9 + Math.sin(a) * 2, 1.2, k % 2 ? '#ff7eb6' : '#ff5a3c');
        }
        put(p, x, 9, '#ffd23f');
        line(p, x + 5, 10, x + 14, 10, '#4caf50');
        put(p, x + 9, 9, '#6fd36f');
    }
    for (let i = 0; i < 40; i++) put(p, r() * W, 6 + r() * (h - 8), '#0e3a48', 0.5);
    return p;
};

/** The kitchen behind the counter: tiles on the wall, a steel shelf. */
export const drawKitchen = (W: number, h: number): TPixels => {
    const p = createPixels(W, h);
    for (let y = 0; y < h; y++)
        for (let x = 0; x < W; x++) {
            const tx = Math.floor(x / 12);
            const ty = Math.floor(y / 12);
            const odd = (tx + ty) % 2 === 0;
            let c = odd ? rgb('#f2ead8') : rgb('#7ec8c0');
            if (x % 12 === 0 || y % 12 === 0) c = rgb('#b8a890');
            const shade = 0.55 + 0.25 * (y / h);
            put(p, x, y, lerp(rgb('#1a1220'), c, shade));
        }
    // the shelf the stoves sit on
    const sy = Math.round(h * 0.62);
    rect(p, 0, sy, W, h - sy, '#6a6a78');
    rect(p, 0, sy, W, 2, '#c8c8d8');
    rect(p, 0, sy + 2, W, 1, '#3a3a48');
    for (let x = 0; x < W; x += 3) put(p, x, sy + 5 + (x % 2), '#80808e');
    // shadow under the counter
    for (let y = 0; y < 6; y++) rect(p, 0, y, W, 1, '#000000', 0.4 - y * 0.06);
    return p;
};

// ---------- the stoves ----------

export type TStation = 'pinto' | 'tajadas' | 'queso' | 'yuca' | 'chicharron' | 'repollo' | 'carne' | 'basura';

/** Each station, 46 by 40, standing on the shelf. */
export const drawStation = (s: TStation): TPixels => {
    const p = createPixels(46, 40);
    const r = rng(s.length * 31 + 5);
    if (s === 'pinto' || s === 'yuca') {
        // an aluminium pot, its lid leaning on it
        oval(p, 23, 37, 18, 3, '#000000', 0.35);
        rect(p, 7, 14, 32, 22, '#8e93a0');
        for (let y = 14; y < 36; y++) {
            put(p, 7, y, '#5a5e6a');
            put(p, 38, y, '#5a5e6a');
            put(p, 10, y, '#c8ccd8');
            put(p, 11, y, '#b0b4c0');
        }
        oval(p, 23, 36, 16, 2.5, '#6a6e7a');
        rect(p, 3, 18, 4, 3, '#4a4e5a');
        rect(p, 39, 18, 4, 3, '#4a4e5a');
        oval(p, 23, 14, 16, 5, '#5a5e6a');
        oval(p, 23, 14, 14.5, 4, s === 'pinto' ? '#8a4a2e' : '#e8dcb0');
        for (let i = 0; i < 60; i++) {
            const a = r() * Math.PI * 2;
            const d = Math.sqrt(r());
            const k = r();
            const x = 23 + Math.cos(a) * d * 13;
            const y = 14 + Math.sin(a) * d * 3.3;
            if (s === 'pinto') put(p, x, y, k < 0.35 ? '#3a1410' : k < 0.75 ? '#e8c8a0' : '#b07050');
            else put(p, x, y, k < 0.5 ? '#fff8e0' : '#c8b880');
        }
        // the label painted on the pot
        rect(p, 15, 24, 16, 6, s === 'pinto' ? '#c83a2a' : '#3a8a3a');
        rect(p, 16, 26, 14, 1, '#ffffff', 0.7);
    } else if (s === 'tajadas') {
        // a deep black paila of oil on a burner
        oval(p, 23, 37, 19, 3, '#000000', 0.35);
        rect(p, 12, 30, 22, 6, '#2a2a30');
        for (let i = 0; i < 5; i++) disc(p, 15 + i * 4, 32, 1.2, i % 2 ? '#3a8aff' : '#7ac0ff', 0.9);
        oval(p, 23, 22, 21, 9, '#1a1a20');
        oval(p, 23, 21, 20, 8, '#3a3a44');
        oval(p, 23, 21, 17, 6.2, '#b07810');
        oval(p, 23, 20.5, 16, 5.5, '#e0a820');
        for (let i = 0; i < 14; i++) put(p, 9 + r() * 28, 17 + r() * 7, '#fff0a0', 0.8);
        rect(p, 0, 19, 4, 3, '#1a1a20');
        rect(p, 42, 19, 4, 3, '#1a1a20');
    } else if (s === 'queso') {
        // a round clay comal on three stones and a small fire
        oval(p, 23, 37, 19, 3, '#000000', 0.35);
        for (const x of [9, 23, 37]) oval(p, x, 32, 4, 3.5, '#7a7068');
        for (let i = 0; i < 8; i++) put(p, 14 + r() * 18, 30 + r() * 4, r() < 0.5 ? '#ff8a20' : '#ffd040');
        oval(p, 23, 24, 21, 7, '#4a2210');
        oval(p, 23, 23, 20, 6, '#8a4a28');
        oval(p, 23, 22.5, 17, 4.5, '#a85c30');
        for (let i = 0; i < 12; i++) put(p, 8 + r() * 30, 20 + r() * 5, '#6a3418');
    } else if (s === 'carne') {
        // a grill over glowing charcoal
        oval(p, 23, 37, 20, 3, '#000000', 0.35);
        rect(p, 3, 22, 40, 13, '#2a2a30');
        rect(p, 3, 22, 40, 2, '#4a4a54');
        for (let i = 0; i < 40; i++) {
            const x = 5 + r() * 36;
            const y = 25 + r() * 8;
            disc(p, x, y, 1.6, r() < 0.4 ? '#ff5a10' : r() < 0.7 ? '#c83008' : '#3a1a10');
        }
        for (let i = 0; i < 10; i++) put(p, 5 + r() * 36, 25 + r() * 8, '#ffd060');
        for (let x = 4; x < 43; x += 4) rect(p, x, 17, 1, 7, '#9a9aa8');
        rect(p, 2, 17, 42, 1, '#c8c8d8');
        rect(p, 2, 23, 42, 1, '#6a6a78');
        rect(p, 4, 35, 3, 4, '#2a2a30');
        rect(p, 39, 35, 3, 4, '#2a2a30');
    } else if (s === 'chicharron') {
        // a woven basket of chicharrón
        oval(p, 23, 37, 18, 3, '#000000', 0.35);
        for (let y = 18; y < 36; y++) {
            const w = 15 + (36 - y) * 0.2;
            for (let x = Math.round(23 - w); x <= 23 + w; x++) put(p, x, y, (x + y * 2) % 4 < 2 ? '#c89048' : '#9a6a2a');
        }
        oval(p, 23, 18, 18.5, 4.5, '#7a4a1a');
        for (let i = 0; i < 16; i++) {
            const x = 9 + r() * 28;
            const y = 14 + r() * 5;
            oval(p, x, y, 3, 2, '#c8682a');
            put(p, x - 1, y - 1, '#ffd090');
        }
    } else if (s === 'repollo') {
        // a white enamel bowl with a blue rim, full of salad
        oval(p, 23, 37, 18, 3, '#000000', 0.35);
        for (let y = 20; y < 36; y++) {
            const w = 18 - ((y - 20) / 16) * 6;
            for (let x = Math.round(23 - w); x <= 23 + w; x++) put(p, x, y, x < 23 - w + 3 ? '#c8d0e0' : '#f0f4fa');
        }
        rect(p, 6, 24, 34, 2, '#3a6ac8');
        oval(p, 23, 20, 18, 4.5, '#3a6ac8');
        oval(p, 23, 19, 16.5, 3.8, '#9ad060');
        for (let i = 0; i < 40; i++) {
            const x = 8 + r() * 30;
            const y = 15 + r() * 6;
            line(p, x, y, x + 2, y + (r() - 0.5) * 2, r() < 0.6 ? '#e8f8c0' : '#b8e070');
        }
        for (let i = 0; i < 6; i++) disc(p, 10 + r() * 26, 16 + r() * 4, 1.2, '#e8302a');
    } else if (s === 'basura') {
        // a green bucket for the scraps, lid half open
        oval(p, 23, 37, 14, 3, '#000000', 0.35);
        for (let y = 16; y < 36; y++) {
            const w = 11 - ((y - 16) / 20) * 2;
            for (let x = Math.round(23 - w); x <= 23 + w; x++) put(p, x, y, x < 23 - w + 3 ? '#2a6a3a' : x > 23 + w - 3 ? '#1a4a2a' : '#3a8a4a');
        }
        for (let y = 20; y < 36; y += 5) rect(p, 13, y, 21, 1, '#1a4a2a');
        oval(p, 23, 16, 11.5, 3, '#1a3a20');
        for (let x = 0; x < 24; x++) put(p, 12 + x, 12 - x * 0.25, '#4aa05a');
        for (let x = 0; x < 24; x++) put(p, 12 + x, 13 - x * 0.25, '#2a7a3a');
        rect(p, 21, 6, 5, 2, '#2a6a3a');
    }
    outline(p, '#120810', 0.5);
    return p;
};

/** A checked cloth thrown over a station the abuela hasn't opened yet. */
export const drawCloth = (): TPixels => {
    const p = createPixels(46, 40);
    for (let y = 8; y < 38; y++)
        for (let x = 2; x < 44; x++) {
            const wave = Math.sin(x * 0.4) * 1.5;
            if (y < 10 + wave) continue;
            const check = (Math.floor(x / 5) + Math.floor((y - wave) / 5)) % 2 === 0;
            const k = 0.75 + 0.25 * Math.sin(x * 0.4 + 1);
            put(p, x, y, lerp(rgb('#401010'), rgb(check ? '#d83a3a' : '#f4ece0'), k));
        }
    outline(p, '#120810', 0.5);
    return p;
};

// ---------- the people ----------

export type TMood = 'normal' | 'feliz' | 'enojado' | 'contento';
export type TLook = {
    skin: string;
    hair: string;
    style: 'corto' | 'largo' | 'moño' | 'gorra' | 'sombrero' | 'rizos' | 'calvo';
    shirt: string;
    glasses?: boolean;
    beard?: boolean;
    earrings?: boolean;
    apron?: boolean;
    cap?: string;
};

const SKINS = ['#f2c8a0', '#dca070', '#bd7c50', '#8c5a38', '#e8b48a', '#a86c44'];
const HAIRS = ['#1a1010', '#2e1c12', '#4a2c18', '#6a4020', '#c8c0b8', '#1a1010'];
const SHIRTS = ['#ff5a5a', '#3a8aff', '#ffd23f', '#5ad07a', '#c86aff', '#ff9a2e', '#2ac0c0', '#f4f0e8', '#ff7eb6', '#7a5af0'];
const STYLES: TLook['style'][] = ['corto', 'largo', 'moño', 'gorra', 'sombrero', 'rizos', 'calvo', 'largo', 'corto'];

/** A customer's look, made up from a number. */
export const makeLook = (seed: number): TLook => {
    const r = rng(seed * 7919 + 13);
    const pick = <T,>(l: readonly T[]) => l[Math.floor(r() * l.length)]!;
    const style = pick(STYLES);
    const hair = pick(HAIRS);
    return {
        skin: pick(SKINS),
        hair,
        style,
        shirt: pick(SHIRTS),
        glasses: r() < 0.22,
        beard: (style === 'corto' || style === 'gorra' || style === 'sombrero' || style === 'calvo') && r() < 0.35,
        earrings: (style === 'largo' || style === 'moño' || style === 'rizos') && r() < 0.6,
        cap: pick(['#d83a3a', '#2a5ad8', '#1a1a1a', '#f4f0e8']),
    };
};

export const ABUELA: TLook = { skin: '#c88a5a', hair: '#e4e0dc', style: 'moño', shirt: '#3a7ad8', glasses: true, earrings: true, apron: true };

/** A person from the waist up, 34 by 50, facing us. */
export const drawPerson = (L: TLook, mood: TMood): TPixels => {
    const p = createPixels(34, 50);
    const skin = rgb(L.skin);
    const skinDark = lerp(skin, rgb('#3a1a10'), 0.3);
    const shirt = rgb(L.shirt);
    const shirtDark = lerp(shirt, rgb('#100818'), 0.35);
    const cx = 17;
    const hy = 15;
    // the body: shoulders and arms
    for (let y = 27; y < 50; y++) {
        const w = Math.min(15, 8 + (y - 27) * 1.4);
        for (let x = Math.round(cx - w); x <= cx + w; x++) put(p, x, y, Math.abs(x - cx) > w - 3 ? shirtDark : shirt);
    }
    if (L.apron) {
        rect(p, cx - 7, 32, 15, 18, '#f4f0e8');
        rect(p, cx - 7, 32, 15, 1, '#c8c0b8');
        for (let x = cx - 6; x < cx + 8; x += 3) put(p, x, 40, '#ff7eb6');
        line(p, cx - 6, 32, cx - 3, 27, '#f4f0e8');
        line(p, cx + 7, 32, cx + 4, 27, '#f4f0e8');
    }
    // collar and neck
    rect(p, cx - 3, 23, 7, 5, skinDark);
    for (let x = cx - 4; x <= cx + 4; x++) put(p, x, 28 + Math.abs(x - cx) * -0.3, lerp(shirt, rgb('#ffffff'), 0.25));
    // long hair falls behind the head
    const hair = rgb(L.hair);
    const hairDark = lerp(hair, rgb('#000000'), 0.35);
    if (L.style === 'largo') {
        rect(p, cx - 10, hy - 2, 21, 18, hairDark);
        oval(p, cx, hy + 14, 10, 4, hairDark);
    }
    if (L.style === 'rizos') for (let i = 0; i < 14; i++) disc(p, cx + Math.cos(i * 0.9) * 10, hy + Math.sin(i * 0.9) * 9 - 1, 3.2, i % 2 ? hair : hairDark);
    // the head
    oval(p, cx, hy, 9, 10, skin);
    oval(p, cx + 2, hy + 2, 6, 7, lerp(skin, rgb('#ffffff'), 0.08));
    disc(p, cx - 9, hy + 1, 2, skinDark);
    disc(p, cx + 9, hy + 1, 2, skinDark);
    if (L.earrings) {
        put(p, cx - 9, hy + 4, '#ffd23f');
        put(p, cx + 9, hy + 4, '#ffd23f');
    }
    // hair on top
    if (L.style === 'corto' || L.style === 'largo' || L.style === 'moño') {
        oval(p, cx, hy - 6, 9.5, 5, hair);
        rect(p, cx - 9, hy - 6, 3, 7, hair);
        rect(p, cx + 7, hy - 6, 3, 6, hair);
        line(p, cx - 4, hy - 9, cx + 4, hy - 8, lerp(hair, rgb('#ffffff'), 0.25));
        if (L.style === 'moño') {
            disc(p, cx, hy - 12, 4.5, hair);
            put(p, cx - 1, hy - 14, lerp(hair, rgb('#ffffff'), 0.3));
        }
    } else if (L.style === 'rizos') {
        for (let i = 0; i < 9; i++) disc(p, cx - 8 + i * 2, hy - 7 + Math.sin(i) * 1.5, 2.6, i % 2 ? hair : hairDark);
    } else if (L.style === 'gorra') {
        const cap = rgb(L.cap ?? '#d83a3a');
        oval(p, cx, hy - 6, 9.5, 5.5, cap);
        rect(p, cx - 9, hy - 5, 19, 3, cap);
        rect(p, cx - 2, hy - 3, 14, 2, lerp(cap, rgb('#000000'), 0.35));
        put(p, cx, hy - 10, lerp(cap, rgb('#ffffff'), 0.4));
    } else if (L.style === 'sombrero') {
        // a straw hat
        oval(p, cx, hy - 5, 15, 3, '#c8a050');
        oval(p, cx, hy - 9, 8, 5.5, '#e0bc68');
        rect(p, cx - 8, hy - 8, 17, 2, '#7a3a1a');
        for (let i = 0; i < 6; i++) put(p, cx - 12 + i * 5, hy - 5, '#a8803a');
    } else if (L.style === 'calvo') {
        put(p, cx - 3, hy - 7, lerp(skin, rgb('#ffffff'), 0.4));
        put(p, cx - 2, hy - 7, lerp(skin, rgb('#ffffff'), 0.3));
        rect(p, cx - 9, hy - 2, 2, 5, hair);
        rect(p, cx + 8, hy - 2, 2, 5, hair);
    }
    // the face
    const eye = '#1a0e10';
    const ey = hy + 1;
    if (mood === 'contento') {
        line(p, cx - 5, ey, cx - 3, ey - 1, eye);
        line(p, cx - 3, ey - 1, cx - 1, ey, eye);
        line(p, cx + 2, ey, cx + 4, ey - 1, eye);
        line(p, cx + 4, ey - 1, cx + 6, ey, eye);
    } else {
        rect(p, cx - 4, ey - 1, 2, 2, eye);
        rect(p, cx + 3, ey - 1, 2, 2, eye);
        put(p, cx - 4, ey - 1, '#ffffff', 0.7);
        put(p, cx + 3, ey - 1, '#ffffff', 0.7);
    }
    // brows
    const bc = lerp(hair, rgb('#000000'), 0.4);
    if (mood === 'enojado') {
        line(p, cx - 6, ey - 4, cx - 2, ey - 2, bc);
        line(p, cx + 7, ey - 4, cx + 3, ey - 2, bc);
        disc(p, cx - 6, ey + 4, 1.6, '#ff3a3a', 0.5);
        disc(p, cx + 7, ey + 4, 1.6, '#ff3a3a', 0.5);
    } else if (mood === 'feliz' || mood === 'contento') {
        line(p, cx - 6, ey - 3, cx - 2, ey - 4, bc);
        line(p, cx + 7, ey - 3, cx + 3, ey - 4, bc);
        disc(p, cx - 6, ey + 4, 1.6, '#ff8a8a', 0.4);
        disc(p, cx + 7, ey + 4, 1.6, '#ff8a8a', 0.4);
    } else {
        line(p, cx - 6, ey - 3, cx - 2, ey - 3, bc);
        line(p, cx + 3, ey - 3, cx + 7, ey - 3, bc);
    }
    put(p, cx, ey + 3, skinDark);
    put(p, cx + 1, ey + 3, skinDark);
    // the mouth
    const my = hy + 7;
    if (mood === 'contento') {
        oval(p, cx + 0.5, my, 3.5, 2, '#5a1018');
        rect(p, cx - 2, my - 2, 6, 1, '#ffffff');
    } else if (mood === 'feliz') {
        line(p, cx - 3, my - 1, cx - 1, my, '#5a1018');
        line(p, cx - 1, my, cx + 2, my, '#5a1018');
        line(p, cx + 2, my, cx + 4, my - 1, '#5a1018');
    } else if (mood === 'enojado') {
        line(p, cx - 3, my + 1, cx - 1, my, '#5a1018');
        line(p, cx - 1, my, cx + 2, my, '#5a1018');
        line(p, cx + 2, my, cx + 4, my + 1, '#5a1018');
    } else line(p, cx - 2, my, cx + 3, my, '#5a1018');
    if (L.beard) {
        line(p, cx - 3, my - 2, cx + 4, my - 2, lerp(hair, rgb('#000000'), 0.2));
        put(p, cx - 4, my - 1, lerp(hair, rgb('#000000'), 0.2));
        put(p, cx + 5, my - 1, lerp(hair, rgb('#000000'), 0.2));
    }
    if (L.glasses) {
        for (const gx of [cx - 3, cx + 4]) {
            rect(p, gx - 3, ey - 2, 5, 1, '#20202a');
            rect(p, gx - 3, ey + 2, 5, 1, '#20202a');
            rect(p, gx - 3, ey - 2, 1, 4, '#20202a');
            rect(p, gx + 1, ey - 2, 1, 4, '#20202a');
        }
        put(p, cx, ey - 1, '#20202a');
        put(p, cx + 1, ey - 1, '#20202a');
    }
    outline(p, '#120810', 0.6);
    return p;
};

/** An order's speech bubble, wide enough for n pieces of food (plus the patience bar under them). */
export const bubbleWidth = (n: number) => n * 17 + 9;
export const drawBubble = (n: number): TPixels => {
    const w = bubbleWidth(n);
    const p = createPixels(w, 30);
    for (let y = 0; y < 25; y++)
        for (let x = 0; x < w; x++) {
            const cx = Math.min(x, w - 1 - x);
            const cy = Math.min(y, 24 - y);
            if (cx + cy < 3 && Math.hypot(Math.max(0, 3 - cx), Math.max(0, 3 - cy)) > 3) continue;
            put(p, x, y, cx === 0 || cy === 0 ? '#5a3a2a' : '#fff8ec');
        }
    // the tail, down towards the person
    for (let y = 25; y < 30; y++) {
        const k = 30 - y;
        for (let x = Math.round(w / 2 - k / 2); x <= w / 2 + k / 2 - 1; x++) put(p, x, y - 1, '#fff8ec');
        put(p, Math.round(w / 2 - k / 2) - 1, y - 1, '#5a3a2a');
        put(p, Math.round(w / 2 + k / 2), y - 1, '#5a3a2a');
    }
    return p;
};

// ---------- the street, a different one each night ----------

const SKY: [string, string][] = [
    ['#0e0a2a', '#3a2a5a'],
    ['#0a1230', '#4a3060'],
    ['#06122a', '#2a4a70'],
    ['#140a2a', '#5a2a5a'],
    ['#0a0a22', '#2a2058'],
];

const house = (p: TPixels, x: number, y: number, w: number, h: number, color: string, r: () => number, colonial: boolean) => {
    const base = rgb(color);
    for (let j = 0; j < h; j++)
        for (let i = 0; i < w; i++) put(p, x + i, y + j, lerp(base, rgb('#0a0612'), 0.55 + (r() < 0.05 ? 0.05 : 0) + (j / h) * 0.15));
    // a tiled roof or a flat top with a cornice
    if (colonial) {
        rect(p, x - 2, y - 4, w + 4, 4, lerp(rgb('#a8442a'), rgb('#0a0612'), 0.55));
        for (let i = 0; i < w + 4; i += 3) put(p, x - 2 + i, y - 4, lerp(rgb('#d86a40'), rgb('#0a0612'), 0.5));
    } else {
        rect(p, x - 1, y - 2, w + 2, 2, lerp(rgb('#8a8a9a'), rgb('#0a0612'), 0.5));
        for (let i = 0; i < w; i += 2) put(p, x + i, y - 3, lerp(rgb('#aaaabc'), rgb('#0a0612'), 0.6));
    }
    // a door and windows, some lit
    const dw = colonial ? 8 : 6;
    const dx = x + Math.round(w / 2 - dw / 2);
    rect(p, dx, y + h - (colonial ? 16 : 12), dw, colonial ? 16 : 12, r() < 0.5 ? '#ffb850' : '#3a2010', 0.9);
    for (const wx of [x + 3, x + w - 9]) {
        if (wx + 6 > dx && wx < dx + dw) continue;
        const lit = r() < 0.6;
        rect(p, wx, y + 6, 6, 8, lit ? '#ffd27a' : '#1a1428');
        if (lit) rect(p, wx, y + 6, 6, 8, '#ff9a40', 0.3);
        rect(p, wx + 2, y + 6, 1, 8, '#2a1a10', 0.8);
        if (colonial) for (let k = 0; k < 6; k += 2) rect(p, wx + k, y + 6, 1, 8, '#2a1a10', 0.6);
    }
};

/** The street behind the customers, W by H; ground is the row where the counter starts. */
export const drawStreet = (W: number, H: number, ground: number, night: number): TPixels => {
    const p = createPixels(W, H);
    const r = rng(night * 131 + 7);
    const [top, bottom] = SKY[night % SKY.length]!;
    for (let y = 0; y < H; y++) {
        const c = lerp(rgb(top), rgb(bottom), clamp(y / ground));
        rect(p, 0, y, W, 1, c);
    }
    for (let i = 0; i < 70; i++) put(p, r() * W, r() * ground * 0.6, '#ffffff', 0.3 + r() * 0.6);
    // the moon
    disc(p, W - 60, 30, 7, '#fff4d0');
    disc(p, W - 57, 28, 6, lerp(rgb(top), rgb(bottom), 0.2));
    const hz = ground - 44;
    if (night === 2) {
        // the malecón: the lake, and Momotombo across the water
        for (let x = 0; x < W; x++) {
            const h = Math.max(0, 26 - Math.abs(x - 90) * 0.55);
            for (let y = 0; y < h; y++) put(p, x, hz + 4 - y, lerp(rgb('#1a1a3a'), rgb('#2a2a50'), y / 26));
        }
        for (let y = hz + 4; y < ground; y++) rect(p, 0, y, W, 1, lerp(rgb('#1a2a50'), rgb('#0a1428'), (y - hz) / 44));
        for (let i = 0; i < 40; i++) {
            const y = hz + 6 + r() * 30;
            rect(p, W - 70 + (r() - 0.5) * 20, y, 4 + r() * 8, 1, '#fff4d0', 0.5);
        }
        // palm trees and the railing
        for (const x of [40, 170, 300]) {
            for (let y = 0; y < 40; y++) put(p, x + Math.sin(y * 0.08) * 3, ground - y, '#2a1a14');
            for (let k = 0; k < 6; k++) {
                const a = (k / 6) * Math.PI * 2;
                for (let i = 0; i < 12; i++) put(p, x + Math.cos(a) * i + 3, ground - 40 + Math.sin(a) * i * 0.45 + i * i * 0.04, '#1a3a24');
            }
        }
        rect(p, 0, ground - 10, W, 2, '#6a6a7a');
        for (let x = 0; x < W; x += 8) rect(p, x, ground - 10, 1, 10, '#5a5a6a');
    } else {
        // a church behind the houses: the yellow cathedral in Granada, others elsewhere
        if (night === 1) {
            const cx = W / 2 - 40;
            const c = '#e8b830';
            house(p, cx - 30, hz - 26, 60, 56, c, r, false);
            for (const tx of [cx - 34, cx + 20]) {
                rect(p, tx, hz - 52, 14, 40, lerp(rgb(c), rgb('#0a0612'), 0.45));
                rect(p, tx + 4, hz - 46, 6, 8, '#ffd27a');
                oval(p, tx + 7, hz - 53, 7, 5, lerp(rgb('#c83a2a'), rgb('#0a0612'), 0.45));
            }
            oval(p, cx, hz - 30, 12, 10, lerp(rgb('#c83a2a'), rgb('#0a0612'), 0.45));
            rect(p, cx - 1, hz - 46, 2, 8, '#d8d0c0');
            rect(p, cx - 3, hz - 43, 6, 2, '#d8d0c0');
        } else {
            const cx = night === 4 ? W / 2 + 40 : 70;
            rect(p, cx - 9, hz - 40, 18, 40, lerp(rgb('#e8e0d0'), rgb('#0a0612'), 0.5));
            rect(p, cx - 1, hz - 52, 2, 10, '#d8d0c0');
            rect(p, cx - 4, hz - 49, 8, 2, '#d8d0c0');
            rect(p, cx - 3, hz - 32, 6, 8, '#ffd27a');
        }
        const colors = night === 0 ? ['#7a9ab0', '#c8a080', '#8ab08a', '#b08aa0', '#a0a0b0'] : ['#3ab0d8', '#ff6a5a', '#ffd23f', '#5ad07a', '#ff7eb6', '#c86aff', '#f4f0e8'];
        let x = -6;
        while (x < W) {
            const w = 36 + Math.floor(r() * 30);
            const h = 30 + Math.floor(r() * 14);
            house(p, x, ground - h, w, h, colors[Math.floor(r() * colors.length)]!, r, night !== 0);
            x += w + 2;
        }
        // a mango tree and a power pole in the barrio
        if (night === 0) {
            for (let k = 0; k < 18; k++) disc(p, 300 + (r() - 0.5) * 50, ground - 56 + (r() - 0.5) * 24, 9 + r() * 5, lerp(rgb('#14301c'), rgb('#20482a'), r()));
            rect(p, 298, ground - 40, 5, 40, '#2a1a14');
            rect(p, 140, ground - 80, 3, 80, '#3a3040');
            rect(p, 130, ground - 76, 23, 2, '#3a3040');
            for (let x2 = 0; x2 < W; x2++) put(p, x2, ground - 74 + Math.pow((x2 - 141) / 140, 2) * 10, '#1a1420');
        }
        // fiesta flags strung across the street
        if (night === 3) {
            for (const [y0, sag] of [
                [hz - 8, 10],
                [hz + 6, 8],
            ] as const) {
                for (let x2 = 0; x2 < W; x2++) {
                    const y = y0 + Math.sin((x2 / W) * Math.PI * 2) * sag * 0.3 + Math.pow(((x2 % 96) - 48) / 48, 2) * -sag + sag;
                    put(p, x2, y, '#2a2030');
                    if (x2 % 8 === 0) {
                        const c = ['#ff5a5a', '#ffd23f', '#3a8aff', '#5ad07a', '#ff7eb6'][(x2 / 8) % 5]!;
                        for (let k = 0; k < 5; k++) rect(p, x2 + 1 + k * 0.5, y + 1 + k, 5 - k, 1, c, 0.9);
                    }
                }
            }
        }
        // the Purísima: altars lit in blue and white, and fireworks
        if (night === 4) {
            for (const ax of [60, 190, 320]) {
                rect(p, ax - 12, ground - 24, 24, 24, '#f4f0e8', 0.9);
                for (let i = 0; i < 24; i += 3) {
                    put(p, ax - 12 + i, ground - 25, i % 2 ? '#3a8aff' : '#ffffff');
                    put(p, ax - 13, ground - 24 + i, i % 2 ? '#3a8aff' : '#ffffff');
                    put(p, ax + 12, ground - 24 + i, i % 2 ? '#3a8aff' : '#ffffff');
                }
                oval(p, ax, ground - 12, 4, 7, '#7ac0ff');
                disc(p, ax, ground - 20, 2.5, '#f2c8a0');
            }
            for (const [fx, fy, c] of [
                [80, 30, '#ff7eb6'],
                [250, 22, '#7ac0ff'],
                [330, 48, '#ffd23f'],
            ] as const) {
                for (let k = 0; k < 14; k++) {
                    const a = (k / 14) * Math.PI * 2;
                    for (let i = 3; i < 12; i++) put(p, fx + Math.cos(a) * i, fy + Math.sin(a) * i, c, 1 - i / 12);
                }
            }
        }
    }
    // the pavement in front, where the customers stand
    for (let y = ground; y < H; y++) rect(p, 0, y, W, 1, lerp(rgb('#3a3040'), rgb('#1a1420'), (y - ground) / 20));
    return p;
};

/** String lights hung under the awning: where each bulb is. */
export const bulbs = (W: number) => Array.from({ length: 13 }, (_, i) => {
    const x = 10 + i * ((W - 20) / 12);
    return { x, y: 22 + Math.pow(((x % ((W - 20) / 3)) / ((W - 20) / 3)) - 0.5, 2) * -12 + 3 };
});
export const BULB_COLORS = ['#ff5a6e', '#ffd23f', '#6ee7ff', '#8cff8c', '#ff9ef0'];
