// Copa Tuani's menu icon: a red kart sliding sideways in a drift, sparks under its wheels, the
// chequered flag behind. Kept apart so the menu doesn't pull in the game's art.
import { createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { disc, line, oval, put, rect } from './eco-icon';

export const drawTuaniIcon = (): TPixels => {
    const p = createPixels(56, 40);
    // the chequered flag, waving
    for (let y = 0; y < 14; y++)
        for (let x = 0; x < 20; x++) {
            const wy = y + Math.round(Math.sin(x * 0.4) * 1.5);
            put(p, 34 + x, 2 + wy, (Math.floor(x / 3) + Math.floor(y / 3)) % 2 ? '#f4f4f0' : '#1a1a1a');
        }
    line(p, 33, 1, 33, 30, '#8a8a90');
    // the road
    rect(p, 0, 30, 56, 10, '#4a4650');
    for (let x = 2; x < 56; x += 10) rect(p, x, 35, 5, 1, '#f0e8c0');
    // the shadow and the kart
    oval(p, 22, 33, 17, 3, '#1a1420', 0.6);
    rect(p, 8, 22, 30, 7, '#e8302a');
    rect(p, 8, 22, 30, 2, '#ff6a50');
    rect(p, 36, 24, 6, 5, '#c0201a');
    rect(p, 4, 20, 6, 3, '#e8302a');
    rect(p, 4, 19, 6, 1, '#1a1a1a');
    // the wheels
    for (const x of [10, 33]) {
        disc(p, x, 30, 4.5, '#141414');
        disc(p, x, 30, 1.8, '#a0a0a8');
    }
    // the driver: body, head, red cap
    rect(p, 18, 14, 8, 8, '#2a6ad8');
    disc(p, 22, 10, 4.5, '#c88a5a');
    oval(p, 22, 7, 5, 2.5, '#e8302a');
    rect(p, 24, 7, 5, 2, '#b01a14');
    put(p, 24, 10, '#1a1420');
    // drift sparks and dust
    for (const [x, y, c] of [[3, 33, '#ffb020'], [1, 31, '#ffe060'], [5, 36, '#ff7020'], [0, 35, '#ffe060'], [44, 33, '#5ab8ff'], [47, 31, '#c8f0ff']] as const) {
        disc(p, x, y, 1.4, c, 0.9);
        put(p, x, y, '#ffffff');
    }
    oval(p, 44, 30, 6, 3, '#d8d0c0', 0.35);
    return p;
};
