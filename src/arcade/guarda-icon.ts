// Vuelo del Guardabarranco, the small part the console's menu needs too: Chepito himself (the
// turquoise-browed motmot, Nicaragua's national bird, with his racket tail) and the menu's icon.
// Kept apart so the menu doesn't pull in the whole game's art.
import { createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { disc, line, oval, put, rgb } from './eco-icon';

const tone = (hex: string, k: number) => '#' + rgb(hex).map((x) => Math.max(0, Math.min(255, Math.round(k > 1 ? x + (255 - x) * (k - 1) : x * k))).toString(16).padStart(2, '0')).join('');

/** Chepito's colours, and his cousin Chepita's for the duel (a warmer, golden brow). */
export type TPlumaje = {
    back: string;
    backDark: string;
    rufous: string;
    belly: string;
    brow: string;
    wing: string;
    wingDark: string;
    racket: string;
};
export const PLUMAJES: TPlumaje[] = [
    { back: '#6aa040', backDark: '#3f6a28', rufous: '#c8642a', belly: '#e08a44', brow: '#4ef0f0', wing: '#2ab0d0', wingDark: '#1a5e8e', racket: '#38d8f0' },
    { back: '#8aa838', backDark: '#5a6a20', rufous: '#d8502a', belly: '#f0a050', brow: '#ffd84a', wing: '#e0a020', wingDark: '#8a4a1a', racket: '#ffc840' },
];

export const BIRD_W = 40;
export const BIRD_H = 26;
/** Where the body's middle sits in the picture (the sprite's anchor). */
export const BIRD_CX = 25;
export const BIRD_CY = 12;

/**
 * Chepito facing right. `wing` 0 = up, 1 = level, 2 = down; `tail` swings the racket tail like a
 * pendulum (radians, 0 = straight back and a little down), the way guardabarrancos wag it.
 */
export const drawBird = (wing: number, tail = 0, look: TPlumaje = PLUMAJES[0]!, blink = false): TPixels => {
    const p = createPixels(BIRD_W, BIRD_H);
    const cx = BIRD_CX;
    const cy = BIRD_CY;
    // the tail: two bare shafts with a racket at the end
    const ta = Math.PI + 0.35 + tail;
    const dx = Math.cos(ta);
    const dy = -Math.sin(ta);
    const len = 15;
    const bx = cx - 6;
    const by = cy + 2;
    const tx = bx + dx * len;
    const ty = by + dy * len;
    line(p, bx, by, bx + dx * 5, by + dy * 5, look.backDark);
    line(p, bx, by + 1, bx + dx * 5, by + 1 + dy * 5, look.wingDark);
    line(p, bx + dx * 5, by + dy * 5, tx, ty, '#2a3440');
    // the racket: a teardrop of turquoise with a dark tip
    oval(p, tx, ty, 2.2, 2.6, look.racket);
    disc(p, tx + dx * 2, ty + dy * 2, 1.2, '#14202a');
    put(p, tx - 0.5, ty - 1.5, '#ffffff', 0.5);
    // the body
    oval(p, cx - 1, cy + 1, 8.5, 6, look.backDark);
    oval(p, cx - 1, cy + 0.5, 7.5, 5.2, look.back);
    // breast and rufous belly
    oval(p, cx + 2, cy + 3, 5, 3.6, look.belly);
    oval(p, cx + 0, cy + 4.5, 5.5, 2.4, look.rufous, 0.8);
    // the head
    disc(p, cx + 6, cy - 3, 5.2, look.backDark);
    disc(p, cx + 6, cy - 3.3, 4.6, look.back);
    // rufous nape
    oval(p, cx + 3.2, cy - 5, 2.4, 1.8, look.rufous, 0.85);
    // the turquoise brow over a black mask
    line(p, cx + 4, cy - 5.5, cx + 10, cy - 4.5, look.brow);
    line(p, cx + 5, cy - 6, cx + 9, cy - 5.6, look.brow, 0.6);
    line(p, cx + 3.5, cy - 3, cx + 10.5, cy - 2.5, '#121418');
    line(p, cx + 4.5, cy - 2.2, cx + 9.5, cy - 1.6, '#121418');
    // eye
    if (blink) line(p, cx + 7, cy - 3, cx + 8.4, cy - 3, '#5a2a10');
    else {
        put(p, cx + 7.5, cy - 3, '#c8401a');
        put(p, cx + 8, cy - 3, '#ffd0a0', 0.6);
    }
    // the black throat patch with its turquoise border
    oval(p, cx + 8.4, cy + 0.6, 1.5, 1.6, look.brow, 0.8);
    oval(p, cx + 8.5, cy + 0.5, 1, 1.2, '#101214');
    // the bill: long, dark, a little curved
    line(p, cx + 10, cy - 3, cx + 15, cy - 1.5, '#1a1c20');
    line(p, cx + 10, cy - 2, cx + 14.5, cy - 0.8, '#2a2c32');
    put(p, cx + 15.5, cy - 1, '#1a1c20');
    // the wing: a turquoise blade with dark flight feathers, up, level or down
    const tipX = cx - 9;
    const tipY = cy + (wing === 0 ? -9 : wing === 1 ? -2 : 6);
    const rootX = cx + 2;
    const rootY = cy - 1;
    for (let k = -2; k <= 2; k++) {
        const ox = wing === 1 ? 0 : k * 0.6;
        const oy = wing === 1 ? k * 0.7 : k * 0.3;
        line(p, rootX + ox * 0.3, rootY + oy * 0.4, tipX + ox, tipY + oy, k > 0 ? look.wingDark : look.wing);
    }
    line(p, rootX, rootY - 1, tipX, tipY - (wing === 1 ? 1.5 : 0.5), tone(look.wing, 1.35));
    put(p, tipX, tipY, '#e0ffff', 0.7);
    // a dark edge all round, for a crisp silhouette
    const edge = createPixels(BIRD_W, BIRD_H);
    for (let y = 0; y < BIRD_H; y++)
        for (let x = 0; x < BIRD_W; x++) {
            const i = (y * BIRD_W + x) * 4;
            if (p.data[i + 3]! > 90) continue;
            const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => {
                const nx = x + dx!;
                const ny = y + dy!;
                return nx >= 0 && ny >= 0 && nx < BIRD_W && ny < BIRD_H && p.data[(ny * BIRD_W + nx) * 4 + 3]! > 160;
            });
            if (near) put(edge, x, y, '#10181c', 0.75);
        }
    for (let i = 0; i < p.data.length; i += 4)
        if (edge.data[i + 3]! > 0) {
            p.data[i] = edge.data[i]!;
            p.data[i + 1] = edge.data[i + 1]!;
            p.data[i + 2] = edge.data[i + 2]!;
            p.data[i + 3] = Math.max(p.data[i + 3]!, edge.data[i + 3]!);
        }
    return p;
};

/** The menu's icon: Chepito mid-flap through a gap in two coffee branches, a jocote ahead. */
export const drawGuardaIcon = (): TPixels => {
    const p = createPixels(56, 40);
    // sky
    for (let y = 0; y < 40; y++) for (let x = 0; x < 56; x++) put(p, x, y, y < 20 ? '#7fd0f0' : '#a8e0f0', 0.9);
    oval(p, 10, 34, 18, 9, '#4a8a3a');
    oval(p, 46, 36, 16, 8, '#3a7a30');
    // a branch from the top and a bush from the bottom, the gap between
    for (let y = 0; y < 11; y++) put(p, 44, y, '#5a3a22');
    oval(p, 44, 9, 6, 4, '#2e6a2a');
    oval(p, 45, 8, 4, 3, '#4a9a3a');
    put(p, 42, 11, '#d03a2a');
    put(p, 46, 12, '#e04a2a');
    for (let y = 30; y < 40; y++) put(p, 44, y, '#5a3a22');
    oval(p, 44, 31, 7, 4, '#2e6a2a');
    oval(p, 45, 30, 5, 3, '#5aaa40');
    put(p, 41, 30, '#d03a2a');
    // a jocote
    disc(p, 51, 20, 2.4, '#e04a20');
    put(p, 50, 19, '#ffd080');
    put(p, 51, 17, '#3a7a20');
    // Chepito
    const bird = drawBird(0, 0.25);
    for (let y = 0; y < BIRD_H; y++)
        for (let x = 0; x < BIRD_W; x++) {
            const i = (y * BIRD_W + x) * 4;
            const a = bird.data[i + 3]! / 255;
            if (a <= 0) continue;
            put(p, x + 2, y + 8, [bird.data[i]!, bird.data[i + 1]!, bird.data[i + 2]!], a);
        }
    return p;
};
