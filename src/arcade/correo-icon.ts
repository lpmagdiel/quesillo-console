// Correo Fantasma, the part the console's menu needs: its icon (a letter with a little ghost
// peeking out of it) and the ghosts' drawing, which the icon shares with the game. Kept apart so
// the menu doesn't pull in the whole game's art.
import { createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { clamp, disc, line, outline, oval, put, rect, rgb } from './fritanga-icon';
import type { TRGB } from './fritanga-icon';

export const CORREO = {
    ink: '#0c0a18',
    paper: '#f4ead2',
    ghost: '#d8f4ff',
    glow: '#7fe3d4',
    lamp: '#ffcf7a',
    red: '#e8483a',
    night: '#141830',
    mist: '#b8c8e8',
};

export type TGhostLook = {
    /** The ghost's pale colour. */
    tone: string;
    /** What makes them who they are. */
    extra: 'moño' | 'sombrero' | 'trenzas' | 'guitarra' | 'pañuelo' | 'cura' | 'flor' | 'visera' | 'casco' | 'copa' | 'gorra';
    small?: boolean;
    bigote?: boolean;
    lentes?: boolean;
};

/**
 * A ghost, 20 by 26: a round head, a sheet-like body with a wavy hem that waves with `frame`
 * (0 to 3), see-through towards the hem, and whatever they wore in life.
 */
export const drawGhost = (L: TGhostLook, frame: number): TPixels => {
    const p = createPixels(20, 26);
    const tone = rgb(L.tone);
    const dark: TRGB = [tone[0] * 0.55, tone[1] * 0.6, tone[2] * 0.75];
    const s = L.small ? 0.82 : 1;
    const cx = 10;
    const headY = L.small ? 10 : 8;
    const hr = 5.4 * s;
    // the body: wider towards the hem, fading out
    const top = headY;
    const bottom = 24;
    for (let y = top; y <= bottom; y++) {
        const k = (y - top) / (bottom - top);
        const half = (4.5 + k * 3.2) * s;
        for (let x = 0; x < 20; x++) {
            const dx = x + 0.5 - cx;
            const wave = Math.sin((x * 0.9 + frame * 1.6)) * 1.4;
            if (Math.abs(dx) > half) continue;
            if (y > bottom - 2.5 + wave) continue;
            const edge = Math.abs(dx) > half - 1 ? 0.15 : 0;
            put(p, x, y, tone, clamp(1 - k * 0.55 + edge));
        }
    }
    // a soft fold down the middle
    for (let y = top + 6; y < bottom - 3; y++) put(p, cx + 1 + Math.sin(y * 0.5 + frame) * 0.6, y, dark, 0.25);
    // the head
    disc(p, cx, headY, hr, tone);
    // arms, raised a little, swaying
    const sway = Math.sin(frame * 1.57) * 0.8;
    oval(p, cx - 6.2 * s, 15 + sway, 1.6, 3, tone, 0.85);
    oval(p, cx + 6.2 * s, 15 - sway, 1.6, 3, tone, 0.85);
    // hollow eyes and a small round mouth
    const ey = headY - 0.5;
    rect(p, cx - 3, ey, 2, 3, CORREO.ink);
    rect(p, cx + 1, ey, 2, 3, CORREO.ink);
    put(p, cx - 3, ey, '#ffffff', 0.7);
    put(p, cx + 1, ey, '#ffffff', 0.7);
    if (!L.bigote) rect(p, cx - 0.5, ey + 4, 1, 1, dark);
    // what they wore
    switch (L.extra) {
        case 'moño':
            disc(p, cx, headY - 6, 2.6, '#c8d0e0');
            line(p, cx - 4, headY - 3.5, cx + 4, headY - 3.5, '#c8d0e0');
            rect(p, cx - 7, 14, 3, 2, '#e8e0c8'); // a clothes peg in her hand
            break;
        case 'sombrero':
            oval(p, cx, headY - 4, 8.5, 1.8, '#d8c890');
            oval(p, cx, headY - 6, 4.2, 2.6, '#d8c890');
            line(p, cx - 4, headY - 4.6, cx + 4, headY - 4.6, '#8a6a3a');
            line(p, cx + 7, 13, cx + 9, 2, '#a88a5a'); // fishing rod
            break;
        case 'trenzas':
            line(p, cx - 5, headY, cx - 6, headY + 6, '#5a4a6a');
            line(p, cx + 5, headY, cx + 6, headY + 6, '#5a4a6a');
            disc(p, cx - 6, headY + 6.5, 1, '#ff7eb6');
            disc(p, cx + 6, headY + 6.5, 1, '#ff7eb6');
            rect(p, cx - 4, headY - 5.5, 8, 2, '#5a4a6a');
            break;
        case 'guitarra':
            oval(p, cx + 4, 18, 3.4, 4, '#c8884a');
            disc(p, cx + 4, 18, 1, '#3a2010');
            line(p, cx + 3, 14, cx - 3, 8, '#8a5a2a');
            rect(p, cx - 4, headY - 6, 8, 2, '#3a3a4a');
            oval(p, cx, headY - 4, 7, 1.2, '#3a3a4a');
            break;
        case 'pañuelo':
            for (let x = -5; x <= 5; x++) put(p, cx + x, headY - 4 + Math.abs(x) * 0.25, '#ff7a5a');
            rect(p, cx - 5, headY - 5, 10, 2, '#ff7a5a');
            put(p, cx + 6, headY - 3, '#ff7a5a');
            put(p, cx + 7, headY - 2, '#ff7a5a');
            rect(p, cx - 8, 15, 4, 3, '#c8884a'); // a cajeta in her hand
            break;
        case 'cura':
            rect(p, cx - 3, headY + 4, 6, 2, '#2a2a3a');
            rect(p, cx - 1, headY + 4, 2, 2, '#ffffff');
            for (let y = top + 8; y < bottom - 4; y++) put(p, cx, y, '#ffd86a', 0.6); // a gold cross on the chest
            line(p, cx - 1.5, 16, cx + 1.5, 16, '#ffd86a', 0.6);
            break;
        case 'flor':
            disc(p, cx + 4, headY - 4, 2, '#ff3a5a');
            put(p, cx + 4, headY - 4, '#ffe060');
            line(p, cx - 5, headY - 2, cx - 6, headY + 7, '#3a2a3a');
            line(p, cx + 5, headY - 2, cx + 6, headY + 7, '#3a2a3a');
            break;
        case 'visera':
            rect(p, cx - 5, headY - 5, 10, 2, '#5a8a5a');
            rect(p, cx - 6, headY - 3, 12, 1, '#5a8a5a');
            break;
        case 'casco':
            oval(p, cx, headY - 3.5, 6, 3, '#ffd23f');
            line(p, cx - 7, headY - 1.5, cx + 7, headY - 1.5, '#d8a82a');
            rect(p, cx + 6, 15, 3, 5, '#e8e0c8'); // rolled-up plans
            break;
        case 'copa':
            rect(p, cx - 3.5, headY - 11, 7, 6, '#2a2a3a');
            rect(p, cx - 6, headY - 5, 12, 1, '#2a2a3a');
            rect(p, cx - 3.5, headY - 7, 7, 1, '#8a2a3a');
            line(p, cx - 4, 14, cx + 4, 20, '#e8483a'); // a sash
            line(p, cx - 4, 15, cx + 4, 21, '#3a7ad8');
            break;
        case 'gorra':
            rect(p, cx - 5, headY - 6, 10, 3, '#2a4a8a');
            rect(p, cx - 6, headY - 3, 7, 1, '#1a2a5a');
            put(p, cx, headY - 5, '#ffd86a');
            break;
    }
    if (L.bigote) {
        line(p, cx - 3, ey + 4, cx - 1, ey + 3.5, CORREO.ink);
        line(p, cx + 1, ey + 3.5, cx + 3, ey + 4, CORREO.ink);
    }
    if (L.lentes) {
        rect(p, cx - 4, ey - 1, 4, 1, '#3a3a4a');
        rect(p, cx, ey - 1, 4, 1, '#3a3a4a');
    }
    outline(p, '#4a90a8', 0.55);
    return p;
};

/** The menu's icon: a letter with a red seal and a ghost rising out of it. */
export const drawCorreoIcon = (): TPixels => {
    const p = createPixels(44, 44);
    // the ghost behind the letter
    const g = drawGhost({ tone: CORREO.ghost, extra: 'gorra' }, 1);
    for (let y = 0; y < g.height; y++)
        for (let x = 0; x < g.width; x++) {
            const i = (y * g.width + x) * 4;
            const a = g.data[i + 3]! / 255;
            if (a > 0) put(p, x + 12, y + 2, [g.data[i]!, g.data[i + 1]!, g.data[i + 2]!], a);
        }
    // the envelope
    const ex = 5;
    const ey = 22;
    rect(p, ex, ey, 34, 20, CORREO.paper);
    rect(p, ex, ey + 19, 34, 1, '#c8b890');
    for (let i = 0; i <= 17; i++) {
        put(p, ex + i, ey + i * 0.62, '#c8b890');
        put(p, ex + 33 - i, ey + i * 0.62, '#c8b890');
    }
    line(p, ex, ey + 19, ex + 13, ey + 9, '#d8c8a0');
    line(p, ex + 33, ey + 19, ex + 20, ey + 9, '#d8c8a0');
    disc(p, ex + 17, ey + 11, 3.2, CORREO.red);
    put(p, ex + 16, ey + 10, '#ff9a8a');
    // a stamp
    rect(p, ex + 26, ey + 2, 6, 6, '#7fe3d4');
    rect(p, ex + 27, ey + 3, 4, 4, '#3a8a9a');
    outline(p, CORREO.ink);
    return p;
};
