// El Último Ascensor, the small part the console's menu needs: the menu icon (the old elevator's
// brass doors with the floor dial over them). Kept apart so the menu doesn't pull in the game's art.
import { createPixels } from 'nacatamalon/pixels';
import { disc, line, outline, rect } from './fritanga-icon';

export const drawAscensorIcon = () => {
    const p = createPixels(40, 44);
    // the frame and the dial
    rect(p, 3, 9, 34, 34, '#5a3a22');
    rect(p, 4, 10, 32, 32, '#7a5030');
    disc(p, 20, 9, 8, '#c89a3a');
    disc(p, 20, 9, 6, '#2a1a2e');
    for (let i = 0; i <= 6; i++) {
        const a = Math.PI + (i / 6) * Math.PI;
        rect(p, Math.round(20 + Math.cos(a) * 5), Math.round(9 + Math.sin(a) * 5), 1, 1, '#ffe08a');
    }
    line(p, 20, 9, 24, 5, '#ff4b4b');
    // the two doors, a little open, light coming through
    rect(p, 6, 17, 13, 24, '#d8a848');
    rect(p, 21, 17, 13, 24, '#d8a848');
    rect(p, 19, 17, 2, 24, '#fff2b0');
    for (const x of [8, 23]) {
        rect(p, x, 19, 9, 9, '#b07e2a');
        rect(p, x + 1, 20, 7, 7, '#e8c070');
        rect(p, x, 30, 9, 9, '#b07e2a');
        rect(p, x + 1, 31, 7, 7, '#e8c070');
    }
    // the up arrow
    rect(p, 19, 13, 2, 3, '#45e0a0');
    rect(p, 18, 14, 4, 1, '#45e0a0');
    outline(p, '#1a0f1e');
    return p;
};
