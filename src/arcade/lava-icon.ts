// Laberinto de Lava, the small part the console's menu needs too: the menu's icon (a corner of a
// board with Obsi, a hole and a lava crack) and the saved records. Kept apart so the menu doesn't
// pull in the whole game's art. The drawing tools are Fritanga's, which the menu loads anyway.
import { createGameStore, localStorageAdapter } from 'nacatamalon';
import { createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { clamp, disc, lerp, put, rect, rgb } from './fritanga-icon';

/**
 * Laberinto de Lava's records, in a store of its own (not arcadeStore) so it can be added or
 * changed without touching the other games' saves.
 */
export const lavaStore = createGameStore({
    key: 'nacatamalon-lava',
    state: {
        /** Stars won on each board, one digit 0 to 3 per board ('' = none played). */
        estrellas: '',
        /** Best time on each board in tenths of a second, comma separated (0 = not finished). */
        tiempos: '',
        /** Boards finished (the next one is open). */
        abiertos: 0,
        /** Sensitivity of the tilt: 0 low, 1 medium, 2 high. */
        sens: 1,
        /** Whether the ending was seen. */
        final: 0,
    },
    persist: { adapter: localStorageAdapter() },
});

void lavaStore.load();

export const starsOf = (i: number) => Number(lavaStore.state.estrellas[i] ?? 0) || 0;
export const totalStars = () => [...lavaStore.state.estrellas].reduce((a, c) => a + (Number(c) || 0), 0);
export const bestTimeOf = (i: number) => Number(lavaStore.state.tiempos.split(',')[i] ?? 0) || 0;

export const LAVA = {
    ink: '#0c0816',
    cream: '#fff4e6',
    olive: '#8cff6a',
    oliveDark: '#2e8a3a',
    neon: '#7df9ff',
    pink: '#ff7edb',
    amber: '#ffb347',
    lava: '#ff5a1f',
    gold: '#ffd84a',
    menu: '#5dffa0',
};

/** The obsidian ball, `r` pixels across the middle, lit from the top left. */
export const paintBall = (p: TPixels, cx: number, cy: number, r: number) => {
    const dark = rgb('#120e1c');
    const lit = rgb('#4e4378');
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++)
        for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
            const dx = x + 0.5 - cx;
            const dy = y + 0.5 - cy;
            const d = Math.hypot(dx, dy) / r;
            if (d > 1.04) continue;
            const a = clamp((1.04 - d) * r);
            // brighter towards the top left, a lava-orange rim at the bottom right
            const l = clamp(1 - Math.hypot(dx + r * 0.45, dy + r * 0.45) / (r * 1.5));
            let c = lerp(dark, lit, l * 0.8);
            if (d > 0.72 && dx + dy > r * 0.4) c = lerp(c, rgb('#ff6a2a'), 0.45 * clamp((d - 0.72) * 4));
            put(p, x, y, c, a);
        }
    const s = Math.max(1, Math.round(r / 3));
    rect(p, Math.round(cx - r * 0.5), Math.round(cy - r * 0.5), s, s, '#efe8ff');
    put(p, Math.round(cx - r * 0.5) + s + 1, Math.round(cy - r * 0.55), '#b8a8ff', 0.8);
};

/** The menu's icon. */
export const drawLavaIcon = () => {
    const p = createPixels(52, 40);
    // the board, with its neon edge
    rect(p, 0, 0, 52, 40, '#2a1b48');
    for (let y = 0; y < 40; y += 8) for (let x = 0; x < 52; x += 8) put(p, x, y, '#4a3a78');
    const wall = (x: number, y: number, w: number, h: number) => {
        rect(p, x, y, w, h, '#4a3a78');
        rect(p, x, y + h - 2, w, 2, '#21163a');
        rect(p, x, y, w, 1, LAVA.pink);
        rect(p, x, y, 1, h - 2, LAVA.pink);
        rect(p, x + w - 1, y, 1, h - 2, LAVA.pink);
    };
    wall(0, 0, 52, 5);
    wall(0, 0, 5, 40);
    wall(47, 0, 5, 40);
    wall(0, 35, 52, 5);
    wall(18, 5, 5, 18);
    // the lava crack
    for (let y = 26; y < 34; y++)
        for (let x = 24; x < 46; x++) {
            const v = 0.5 + 0.3 * Math.sin(x * 0.9 + y * 0.4) + 0.2 * Math.sin(y * 1.7 - x * 0.3);
            put(p, x, y, v > 0.8 ? '#ffe066' : v > 0.5 ? '#ff9a2e' : '#ff4d1a');
        }
    // a hole
    disc(p, 36, 14, 5.5, '#000000');
    disc(p, 36.5, 14.5, 4, '#05030a');
    // a crystal
    const g = [[0, 2], [1, 1], [1, 2], [1, 3], [2, 0], [2, 1], [2, 2], [2, 3], [2, 4], [3, 1], [3, 2], [3, 3], [4, 2]];
    for (const [x, y] of g) put(p, 9 + x!, 26 + y!, x! < 2 ? '#c8ff9a' : LAVA.olive);
    // Obsi
    disc(p, 12.5, 15.5, 5, '#000000', 0.35);
    paintBall(p, 11, 13, 5.5);
    return p;
};
