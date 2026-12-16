// Agitá la Chicha, the small part the console's menu needs too: the palette, the drinks, the jar,
// the bag of chicha and the menu's icon. Kept apart so the menu doesn't pull in the whole game.
import { createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { disc, line, oval, outline, put, rect } from './fritanga-icon';

export const CHICHA = {
    ink: '#160c22',
    night: '#1b1036',
    cream: '#fff4e2',
    mint: '#7cf5d0',
    gold: '#ffd75e',
    pink: '#ff5c8a',
    violet: '#b98cff',
    sky: '#8ad8ff',
    peach: '#ffb38a',
    wood: '#8a5432',
    woodL: '#b5773f',
    woodD: '#5a3220',
    glass: '#d8f4ff',
};

/** The drinks of the five tandas, then the ones the endless verbena adds. */
export const BEBIDAS = [
    { name: 'Chicha de maíz', color: '#ff8fb1', dark: '#c8466e', pale: '#ffe0e8' },
    { name: 'Pinolillo', color: '#c08a5a', dark: '#7a4a26', pale: '#f0dcc4' },
    { name: 'Cacao', color: '#8a5234', dark: '#4a2414', pale: '#e8cdb8' },
    { name: 'Fresco de pitahaya', color: '#e8247e', dark: '#8a0c44', pale: '#ffc4dc' },
    { name: 'Semilla de jícaro', color: '#d8b48a', dark: '#8a6a44', pale: '#f8ecdc' },
    { name: 'Tamarindo', color: '#a8642a', dark: '#5a3010', pale: '#f0d4b0' },
    { name: 'Cebada', color: '#ffa6c8', dark: '#d0608a', pale: '#ffe8f0' },
    { name: 'Calala', color: '#ffb02e', dark: '#c06a00', pale: '#ffe8bc' },
] as const;

/** Where the inside of the jar is, in the jar's picture: what the liquid fills. */
export const JAR = { w: 44, h: 62, left: 5, right: 39, top: 14, bottom: 57 };

/**
 * The glass jar with its tin lid. The inside is see-through, so the liquid (sprites behind it)
 * shows; only the glass's edges and shine are painted.
 */
export const drawJar = () => {
    const p = createPixels(JAR.w, JAR.h);
    const { left, right, top, bottom } = JAR;
    // the glass: a faint tint over the inside, solid edges
    rect(p, left, top - 2, right - left, bottom - top + 2, CHICHA.glass, 0.12);
    for (let y = top - 3; y <= bottom; y++) {
        put(p, left - 1, y, CHICHA.glass, 0.95);
        put(p, left - 2, y, '#8ab4c8', 0.9);
        put(p, right, y, CHICHA.glass, 0.7);
        put(p, right + 1, y, '#8ab4c8', 0.9);
    }
    // the rounded bottom
    for (let x = left - 1; x <= right; x++) {
        put(p, x, bottom + 1, CHICHA.glass, 0.9);
        put(p, x, bottom + 2, '#8ab4c8', 0.9);
    }
    put(p, left - 1, bottom + 1, '#8ab4c8', 0.9);
    put(p, right, bottom + 1, '#8ab4c8', 0.9);
    // the neck and the thread under the lid
    rect(p, left + 1, top - 5, right - left - 2, 2, CHICHA.glass, 0.6);
    // the lid: red tin, a gold rim
    rect(p, left - 1, 3, right - left + 2, 7, '#d8283c');
    rect(p, left - 1, 3, right - left + 2, 2, '#ff6a6a');
    rect(p, left - 2, 8, right - left + 4, 2, '#ffd75e');
    rect(p, left - 2, 9, right - left + 4, 1, '#b8901e');
    for (let x = left + 1; x < right - 1; x += 3) put(p, x, 6, '#a01428');
    // the shine down the glass
    for (let y = top + 2; y < bottom - 4; y++) {
        put(p, left + 2, y, '#ffffff', 0.55);
        if (y % 7 < 4) put(p, left + 3, y, '#ffffff', 0.35);
    }
    for (let y = top + 6; y < top + 16; y++) put(p, right - 3, y, '#ffffff', 0.4);
    outline(p, CHICHA.ink, 0.9);
    return p;
};

/** A bag of chicha, knotted, with a straw: its liquid is white, to be tinted (`drawBagShine` over it). */
export const drawBagFill = () => {
    const p = createPixels(14, 20);
    oval(p, 7, 13, 6, 6, '#ffffff');
    rect(p, 2, 7, 10, 7, '#ffffff');
    for (let x = 4; x <= 9; x++) put(p, x, 6, '#ffffff');
    return p;
};
/** The plastic over the bag's liquid: the knot, the shine and the straw. */
export const drawBagShine = () => {
    const p = createPixels(14, 20);
    // the knot and its ears
    rect(p, 5, 3, 4, 3, '#f4f4ff', 0.9);
    put(p, 4, 2, '#f4f4ff', 0.9);
    put(p, 9, 2, '#f4f4ff', 0.9);
    put(p, 3, 1, '#f4f4ff', 0.8);
    put(p, 10, 1, '#f4f4ff', 0.8);
    // shine on the plastic
    for (let y = 8; y < 16; y++) put(p, 3, y, '#ffffff', 0.7);
    put(p, 4, 9, '#ffffff', 0.5);
    // the straw, red and white
    for (let i = 0; i < 9; i++) {
        put(p, 10 + Math.floor(i / 4), 9 - i, i % 2 ? '#ffffff' : '#ff3a4a');
    }
    return p;
};

/** The menu's icon: the jar of chicha shaking, ripples around it, a bag beside it. */
export const drawChichaIcon = () => {
    const p = createPixels(60, 44);
    // ripples
    for (const [r, a] of [[20, 0.9], [16, 0.6]] as const) {
        for (let k = 0; k < 120; k++) {
            const t = (k / 120) * Math.PI * 2;
            put(p, 24 + Math.cos(t) * r, 23 + Math.sin(t) * r * 0.9, CHICHA.mint, a);
        }
    }
    // the jar, small
    const x0 = 14;
    const y0 = 6;
    rect(p, x0, y0 + 8, 20, 22, '#ff8fb1');
    rect(p, x0, y0 + 8, 20, 4, '#ffe0e8');
    rect(p, x0, y0 + 22, 20, 8, '#c8466e', 0.6);
    for (let y = y0 + 7; y < y0 + 31; y++) {
        put(p, x0 - 1, y, CHICHA.glass);
        put(p, x0 + 20, y, CHICHA.glass);
    }
    rect(p, x0, y0 + 31, 20, 1, CHICHA.glass);
    rect(p, x0 - 1, y0 + 2, 22, 4, '#d8283c');
    rect(p, x0 - 2, y0 + 5, 24, 2, '#ffd75e');
    for (let y = y0 + 10; y < y0 + 28; y++) put(p, x0 + 2, y, '#ffffff', 0.6);
    // motion lines either side
    for (const s of [-1, 1]) {
        line(p, 24 + s * 15, 8, 24 + s * 17, 12, '#ffffff', 0.9);
        line(p, 24 + s * 16, 28, 24 + s * 18, 32, '#ffffff', 0.9);
    }
    // a bag of chicha
    oval(p, 49, 32, 6, 6, '#ff8fb1');
    rect(p, 44, 25, 10, 8, '#ff8fb1');
    rect(p, 47, 22, 4, 3, '#f4f4ff');
    for (let i = 0; i < 9; i++) put(p, 52 + Math.floor(i / 4), 27 - i, i % 2 ? '#ffffff' : '#ff3a4a');
    put(p, 46, 27, '#ffffff', 0.8);
    put(p, 46, 28, '#ffffff', 0.8);
    // a few drops
    disc(p, 8, 10, 1.2, '#ff8fb1');
    disc(p, 40, 6, 1.2, '#ff8fb1');
    outline(p, CHICHA.ink, 0.9);
    return p;
};
