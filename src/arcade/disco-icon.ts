// Disco de Tortilla's menu icon: a red and a blue mallet on a hot comal, the tortilla flying
// between them. Kept apart so the menu doesn't pull in the game's art.
import { createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { arc, disc, oval, put } from './eco-icon';

export const drawDiscoIcon = (): TPixels => {
    const p = createPixels(56, 40);
    // the comal, hot in the middle
    oval(p, 28, 21, 27, 18, '#5a524c');
    oval(p, 28, 21, 25, 16, '#262224');
    oval(p, 28, 21, 15, 9, '#4a2a22', 0.8);
    oval(p, 28, 21, 7, 4, '#6a3424', 0.7);
    for (let y = 6; y < 37; y += 3) put(p, 28, y, '#c09070', 0.5);
    // the mallets
    const mallet = (x: number, y: number, main: string, dark: string, light: string) => {
        disc(p, x + 1, y + 2, 7, '#000000', 0.4);
        disc(p, x, y, 7, dark);
        disc(p, x, y, 6, main);
        arc(p, x, y, 5.5, -2.6, -0.6, light);
        disc(p, x, y, 3.5, dark);
        disc(p, x - 0.5, y - 0.5, 2.8, main);
        put(p, x - 1, y - 1, light);
    };
    mallet(12, 25, '#ff4d5e', '#a8202e', '#ffa0a8');
    mallet(45, 15, '#3fb6ff', '#1a5ea8', '#a8e0ff');
    // the tortilla, with a trail
    for (let i = 1; i <= 3; i++) disc(p, 27 - i * 4, 22 + i * 1.5, 4 - i * 0.6, '#f0d898', 0.25);
    disc(p, 28, 22, 5.5, '#000000', 0.3);
    disc(p, 28, 21, 5.5, '#d4b070');
    disc(p, 28, 21, 4.5, '#f0d898');
    put(p, 26, 20, '#c08a48');
    put(p, 30, 22, '#8a5a28');
    put(p, 29, 19, '#c08a48');
    return p;
};
