// Sopla el Barrilete, the small part the console's menu needs too: the palette, the kite and the
// menu's icon. Kept apart so the menu doesn't pull in the whole game's art. The drawing tools are
// Eco's (eco-icon.ts), which the menu already loads.
import { blitPixels, createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { disc, line, outline, put, rect } from './eco-icon';

export const SOPLO = {
    ink: '#1a1033',
    night: '#140f2e',
    violet: '#5b3f9e',
    lilac: '#b49cff',
    pink: '#ff5fa2',
    coral: '#ff8a5c',
    peach: '#ffc78a',
    cream: '#fff3dc',
    gold: '#ffd84a',
    teal: '#2ed3c3',
    mint: '#9ff2d0',
    sky: '#7fd4ff',
    stick: '#6b4226',
};

/** The colours of the kite's four panels: El Colibrí, made of papel de china. */
export const KITE_PANELS = [SOPLO.pink, SOPLO.teal, SOPLO.gold, SOPLO.violet];
/** The bows tied on the tail, in turn. */
export const BOW_COLORS = [SOPLO.pink, SOPLO.gold, SOPLO.teal, SOPLO.coral, SOPLO.lilac, SOPLO.mint];

/** The kite: a diamond 19 x 25, its nose at the top, the string tied at the cross (KITE_TIE). */
export const KITE_W = 19;
export const KITE_H = 25;
/** Where the string is tied, in drawKite()'s picture (which has a 1px hem all round). */
export const KITE_TIE = { x: 10, y: 10 };
export const drawKiteInto = (p: TPixels, ox: number, oy: number, torn = false) => {
    const cx = 9;
    const cy = 9;
    for (let y = 0; y < KITE_H; y++)
        for (let x = 0; x < KITE_W; x++) {
            const dx = Math.abs(x - cx);
            // the top half is short, the bottom long
            const inside = y <= cy ? dx <= (y / cy) * 9 : dx <= ((KITE_H - 1 - y) / (KITE_H - 1 - cy)) * 9;
            if (!inside) continue;
            const q = (y <= cy ? 0 : 2) + (x <= cx ? 0 : 1);
            let c = KITE_PANELS[q]!;
            if (torn && q === 3 && (x + y) % 5 < 2) continue;
            // a lighter fold on each panel
            put(p, ox + x, oy + y, c);
            if ((q === 0 && x === cx - 3 && y > 4) || (q === 1 && y === cy - 2 && x > cx + 1)) put(p, ox + x, oy + y, '#ffffff', 0.3);
        }
    // the frame of carrizo: the long stick and the bow across
    line(p, ox + cx, oy, ox + cx, oy + KITE_H - 1, SOPLO.stick);
    line(p, ox, oy + cy, ox + KITE_W - 1, oy + cy, SOPLO.stick);
    // a little hummingbird painted in the middle
    put(p, ox + cx + 2, oy + cy + 3, SOPLO.ink);
    put(p, ox + cx + 3, oy + cy + 3, SOPLO.ink);
    put(p, ox + cx + 4, oy + cy + 2, SOPLO.ink);
    put(p, ox + cx + 3, oy + cy + 4, SOPLO.cream);
};
export const drawKite = (torn = false) => {
    const p = createPixels(KITE_W, KITE_H);
    drawKiteInto(p, 0, 0, torn);
    // the paper's hem (drawn on its own, so it only rings the kite)
    const q = createPixels(KITE_W + 2, KITE_H + 2);
    blitPixels(q, p, 1, 1);
    outline(q, SOPLO.ink, 0.9);
    return q;
};

/** A bow on the tail, 7 x 5. */
export const drawBowInto = (p: TPixels, ox: number, oy: number, c: string) => {
    put(p, ox, oy, c);
    put(p, ox, oy + 4, c);
    rect(p, ox, oy + 1, 3, 3, c);
    rect(p, ox + 4, oy + 1, 3, 3, c);
    put(p, ox + 6, oy, c);
    put(p, ox + 6, oy + 4, c);
    rect(p, ox + 3, oy + 1.5, 1, 2, SOPLO.ink);
    put(p, ox + 1, oy + 1, '#ffffff', 0.45);
};

/** The menu's icon: El Colibrí high over a sunset, its tail of bows waving, the sun behind. */
export const drawSoploIcon = (): TPixels => {
    const p = createPixels(56, 40);
    // a sunset in dithered bands
    const stops = ['#3b2a6e', '#8a3f9e', '#ff6f91', '#ffb37a'].map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
    const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    for (let y = 2; y < 38; y++) {
        const f = ((y - 2) / 35) * 3;
        const i = Math.min(2, Math.floor(f));
        const kb = (f - i) * 6;
        for (let x = 4; x < 52; x++) {
            const band = Math.min(6, (kb - Math.floor(kb) > BAYER[(y & 3) * 4 + (x & 3)]! / 16 ? 1 : 0) + Math.floor(kb)) / 6;
            const c = [0, 1, 2].map((k) => Math.round(stops[i]![k]! + (stops[i + 1]![k]! - stops[i]![k]!) * band));
            put(p, x, y, [c[0]!, c[1]!, c[2]!]);
        }
    }
    disc(p, 13, 30, 7, '#fff0b0');
    disc(p, 13, 30, 5, '#ffe28a');
    // the sea's edge
    rect(p, 4, 33, 48, 5, '#4a3f9e');
    for (let x = 6; x < 50; x += 5) rect(p, x, 34 + (x % 2), 2, 1, '#ff9ac0');
    // the string, from the bottom left
    line(p, 4, 37, 27, 13, SOPLO.cream, 0.8);
    // the tail, a line of bows waving off to the right
    const tail: [number, number][] = [[28, 27], [33, 29], [38, 28], [43, 30]];
    let px = 27;
    let py = 26;
    for (const [i, [x, y]] of tail.entries()) {
        line(p, px, py, x + 3, y + 2, SOPLO.cream, 0.7);
        drawBowInto(p, x, y, BOW_COLORS[i]!);
        px = x + 3;
        py = y + 2;
    }
    blitPixels(p, drawKite(), 17, 1);
    // wind lines
    for (const [x, y, w] of [[6, 8, 8], [8, 13, 5], [40, 8, 9], [43, 13, 6]] as const) rect(p, x, y, w, 1, '#ffffff', 0.55);
    return p;
};
