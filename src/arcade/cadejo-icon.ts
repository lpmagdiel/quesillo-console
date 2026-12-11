// Noche de Cadejos' menu icon: the Black Cadejo's head with its ember eyes, under the moon, and
// Lupe's candil swinging below. Kept apart so the menu doesn't pull in the game's art.
import { createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { disc, line, oval, put, rect } from './eco-icon';

export const drawCadejoIcon = (): TPixels => {
    const p = createPixels(56, 40);
    // the moon and its halo
    disc(p, 44, 9, 9, '#3a4a78', 0.35);
    disc(p, 44, 9, 5.5, '#e8ecff');
    disc(p, 42.5, 8, 1.4, '#b8c0e0', 0.7);
    // the mountain ridge and the road
    for (let x = 0; x < 56; x++) {
        const h = 9 + Math.round(Math.sin(x * 0.17) * 3 + Math.sin(x * 0.5) * 1.2);
        rect(p, x, 40 - h, 1, h, '#141c2c');
        put(p, x, 40 - h, '#2a3a58');
    }
    for (let y = 33; y < 40; y++) rect(p, 26 - (y - 33) * 2, y, 8 + (y - 33) * 4, 1, '#5a4430');
    // the cadejo's head: shaggy, black, horns, snarling
    oval(p, 18, 21, 11, 9, '#1c1a22');
    oval(p, 18, 27, 7, 4.5, '#1c1a22');
    for (const [x0, y0, x1, y1] of [[10, 15, 6, 4], [26, 15, 30, 4], [12, 14, 9, 6], [24, 14, 27, 6]] as const) line(p, x0, y0, x1, y1, '#3a3430');
    for (let k = 0; k < 8; k++) line(p, 8 + k * 3, 13 + (k % 2), 7 + k * 3 + (k % 3), 9 + (k % 2) * 2, '#2a2830');
    oval(p, 18, 30, 5, 1.5, '#5a0c10');
    for (const x of [14.5, 16.5, 19.5, 21.5]) put(p, x, 29, '#f0e8d8');
    // the ember eyes
    for (const x of [13.5, 22.5]) {
        disc(p, x, 21, 3.5, '#ff3a10', 0.35);
        oval(p, x, 21, 2, 1.2, '#ff5a20');
        put(p, x, 21, '#fff0a0');
    }
    // the candil at the right
    line(p, 41, 20, 41, 23, '#2a2420');
    rect(p, 38, 23, 7, 1, '#2a2420');
    rect(p, 38, 31, 7, 1, '#2a2420');
    disc(p, 41.5, 27.5, 7, '#ffb040', 0.25);
    rect(p, 39, 24, 5, 7, '#ffcf6a');
    oval(p, 41.5, 27.5, 1.2, 2, '#fff6d0');
    for (const x of [38, 44]) rect(p, x, 24, 1, 7, '#2a2420');
    // fireflies
    for (const [x, y] of [[33, 14], [50, 22], [30, 26], [52, 30]] as const) {
        disc(p, x, y, 1.8, '#c8ff3a', 0.3);
        put(p, x, y, '#eaff9a');
    }
    return p;
};
