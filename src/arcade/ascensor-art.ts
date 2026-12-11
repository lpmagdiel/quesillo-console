// Pixel art for El Último Ascensor: Torre Aurora, a 50-floor building in Managua where time stopped
// at 11:59 on New Year's Eve. Lía (the elevator operator's granddaughter, red cap) rides Doña Polea,
// the old talking brass elevator, up to the clock on the roof. Every floor is a room frozen in the
// moment: confetti hanging in the air, people stuck mid-step as grey shadows.
import { createPixels, fillGradient, pixelsFromRows } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { disc, line, outline, oval, put, rect, rng } from './fritanga-icon';

export const ASC = {
    ink: '#1a0f1e',
    night: '#120c26',
    brass: '#d8a848',
    brassDark: '#9a6e24',
    brassLight: '#ffe08a',
    red: '#ff4b4b',
    mint: '#45e0a0',
    sky: '#62c8ff',
    gold: '#ffcf3f',
    cream: '#fff1dc',
    pink: '#ff6fa8',
    violet: '#b197fc',
    grey: '#8a84a0',
};

export const CONFETTI = ['#ffcf3f', '#ff6fa8', '#62c8ff', '#45e0a0', '#ff8a3c', '#b197fc'];

// ---------- Lía ----------

const LIA_PAL = {
    c: '#e8403a', C: '#a02028', y: '#ffcf3f', k: '#2a1a14', s: '#f0b48a', S: '#c88a64', e: '#1a0f1e', r: '#c0504a',
    j: '#2c4a9c', J: '#1c2e6a', b: '#ffcf3f', p: '#1a2450', o: '#3a2018', w: '#ffffff',
};
const LIA_TOP = [
    '....cccccc....',
    '...cyyyyyyc...',
    '..CCCCCCCCCC..',
    '...kkkkkkkk...',
    '..kkssssssk...',
    '..ksweswessk..',
    '..kssssssssk..',
    '..kkssrrssk...',
    '....ssssss....',
    '...jjjjjjjj...',
];
const LIA_BODY: Record<string, string[]> = {
    stand: [
        '..jjjjbjjjjj..',
        '.sjjjjjjjjjjs.',
        '.sJjjjbjjjjJs.',
        '..jjjjjjjjjj..',
        '...pppppppp...',
        '...pppppppp...',
        '...pp....pp...',
        '...ss....ss...',
        '...oo....oo...',
        '..ooo....ooo..',
    ],
    walk: [
        '..jjjjbjjjjj..',
        '.sjjjjjjjjjjs.',
        '..JjjjbjjjjJs.',
        '.sjjjjjjjjjj..',
        '...pppppppp...',
        '...pppppppp...',
        '..pp......pp..',
        '..ss.......ss.',
        '..oo.......oo.',
        '.ooo........oo',
    ],
    jump: [
        's.jjjjbjjjj.s.',
        'sjjjjjjjjjjjs.',
        '..JjjjbjjjjJ..',
        '..jjjjjjjjjj..',
        '...pppppppp...',
        '...pppppppp...',
        '...pp...pp....',
        '..ss.....ss...',
        '..oo.....oo...',
        '.oo.......oo..',
    ],
    win: [
        's.jjjjbjjjj.s.',
        'sjjjjjjjjjjjs.',
        '..JjjjbjjjjJ..',
        '..jjjjjjjjjj..',
        '...pppppppp...',
        '...pppppppp...',
        '...pp....pp...',
        '...ss....ss...',
        '...oo....oo...',
        '..ooo....ooo..',
    ],
};
export type TLiaPose = 'stand' | 'walk' | 'jump' | 'win';
export const drawLia = (pose: TLiaPose) => {
    const rows = ['..............', ...LIA_TOP, ...LIA_BODY[pose]!, '..............'];
    const p = pixelsFromRows(rows.map((r) => '.' + r + '.'), LIA_PAL);
    outline(p, ASC.ink);
    return p;
};

// ---------- Doña Polea, the elevator, as a face for the story ----------

/** The brass call panel that talks: two lamps for eyes, a speaker grille for a mouth. */
export const drawPolea = (talk: number) => {
    const p = createPixels(34, 34);
    rect(p, 2, 2, 30, 30, ASC.brassDark);
    rect(p, 3, 3, 28, 28, ASC.brass);
    rect(p, 3, 3, 28, 2, ASC.brassLight);
    for (const [x, y] of [[5, 5], [28, 5], [5, 28], [28, 28]]) put(p, x!, y!, ASC.brassDark);
    // eyes: the up and down lamps
    disc(p, 11, 12, 4, '#5a3a10');
    disc(p, 23, 12, 4, '#5a3a10');
    disc(p, 11, 12, 3, '#ffe08a');
    disc(p, 23, 12, 3, '#ffe08a');
    put(p, 10, 11, '#ffffff');
    put(p, 22, 11, '#ffffff');
    // the grille, open or shut
    const h = talk ? 7 : 3;
    rect(p, 9, 21, 16, h, '#3a2410');
    for (let x = 10; x < 25; x += 3) rect(p, x, 21, 1, h, '#7a5428');
    // a little bow on top: she is a lady
    rect(p, 14, 0, 6, 3, ASC.red);
    rect(p, 16, 0, 2, 3, '#a02028');
    outline(p, ASC.ink);
    return p;
};

// ---------- the doors and the dial ----------

/** One door panel, brass with an art-deco sunburst; the right one is the left mirrored. */
export const drawDoor = (w: number, h: number, right: boolean) => {
    const p = createPixels(w, h);
    fillGradient(p, { colors: ['#e8bc5a', '#c8962e', '#a87a22'], bands: 6, dither: true });
    const r = rng(right ? 7 : 3);
    // the sunburst, from the middle of the meeting edge
    const cx = right ? 0 : w - 1;
    const cy = Math.floor(h * 0.42);
    for (let k = 0; k < 9; k++) {
        const a = -Math.PI / 2 + (k / 8) * Math.PI;
        const dx = Math.cos(a) * (right ? 1 : -1);
        const dy = Math.sin(a);
        for (let s = 18; s < Math.min(w, h) * 0.9; s++) put(p, cx + dx * s, cy + dy * s, '#fff0b0', 0.35);
    }
    for (let y = -16; y <= 16; y++)
        for (let x = 0; x <= 16; x++) {
            const d = Math.hypot(x, y);
            if (d < 16 && d > 12) put(p, right ? x : w - 1 - x, cy + y, '#fff0b0', 0.55);
            if (d <= 8) put(p, right ? x : w - 1 - x, cy + y, '#ffe08a', 0.5);
        }
    // frames and rivets
    rect(p, 0, 0, w, 3, '#7a5418');
    rect(p, 0, h - 4, w, 4, '#5a3a10');
    rect(p, right ? 0 : w - 2, 0, 2, h, '#6a4614');
    rect(p, right ? w - 3 : 0, 0, 3, h, '#7a5418');
    for (let y = 10; y < h - 6; y += 22) {
        put(p, right ? w - 6 : 5, y, ASC.brassLight);
        put(p, right ? w - 6 : 5, y + 1, '#5a3a10');
    }
    for (let i = 0; i < 40; i++) put(p, r() * w, r() * h, '#ffffff', 0.08);
    // a band of panels low on the door
    rect(p, 8, h - 40, w - 16, 26, '#a87a22');
    rect(p, 10, h - 38, w - 20, 22, '#c8962e');
    return p;
};

/** The half-moon floor dial over the doors (the needle is drawn as its own sprite). */
export const drawDial = () => {
    const p = createPixels(90, 50);
    oval(p, 45, 46, 44, 44, '#5a3a10');
    oval(p, 45, 46, 41, 41, ASC.brass);
    oval(p, 45, 46, 36, 36, '#2a1a2e');
    rect(p, 0, 46, 90, 4, '#5a3a10');
    for (let i = 0; i <= 10; i++) {
        const a = Math.PI + (i / 10) * Math.PI;
        const big = i % 5 === 0;
        for (let s = big ? 26 : 29; s <= 33; s++) put(p, 45 + Math.cos(a) * s, 46 + Math.sin(a) * s, big ? ASC.gold : ASC.brassLight);
    }
    disc(p, 45, 46, 4, ASC.brassLight);
    for (let y = 0; y < 50; y++) for (let x = 0; x < 90; x++) if (y > 46) put(p, x, y, '#5a3a10');
    return p;
};

// ---------- the floors ----------

export type TRoom = { wall: string; wall2: string; floor: string; floor2: string; trim: string; pattern: 'stripes' | 'diamonds' | 'dots' | 'tiles' | 'wood' };

/** A floor of the tower, frozen: wallpaper, a tiled floor, grey people stuck mid-step, confetti in the air. */
export const drawRoom = (w: number, h: number, room: TRoom, seed: number) => {
    const p = createPixels(w, h);
    const r = rng(seed * 31 + 5);
    const floorY = h - 34;
    rect(p, 0, 0, w, floorY, room.wall);
    for (let y = 0; y < floorY; y++)
        for (let x = 0; x < w; x++) {
            let on = false;
            if (room.pattern === 'stripes') on = x % 16 < 5;
            else if (room.pattern === 'diamonds') on = (Math.abs((x % 20) - 10) + Math.abs((y % 20) - 10)) < 5;
            else if (room.pattern === 'dots') on = (x % 12 === 6 && y % 12 === 6) || (x % 12 === 0 && y % 12 === 0);
            else if (room.pattern === 'tiles') on = x % 24 === 0 || y % 24 === 0;
            else on = (x + Math.floor(y / 30) * 7) % 22 === 0;
            if (on) put(p, x, y, room.wall2);
        }
    // windows with the frozen night outside, fireworks stuck open
    for (let wx = 30; wx < w - 40; wx += 110) {
        rect(p, wx, 30, 40, 48, room.trim);
        rect(p, wx + 3, 33, 34, 42, '#160e30');
        for (let i = 0; i < 6; i++) put(p, wx + 4 + r() * 32, 34 + r() * 20, '#ffffff', 0.7);
        const fx = wx + 20 + (r() - 0.5) * 10;
        const fy = 46;
        const fc = CONFETTI[Math.floor(r() * CONFETTI.length)]!;
        for (let k = 0; k < 12; k++) {
            const a = (k / 12) * Math.PI * 2;
            for (let s = 3; s < 10; s += 2) put(p, fx + Math.cos(a) * s, fy + Math.sin(a) * s, fc, 1 - s / 12);
        }
        rect(p, wx + 19, 33, 2, 42, room.trim);
        rect(p, wx + 3, 53, 34, 2, room.trim);
    }
    // the baseboard and the floor
    rect(p, 0, floorY - 4, w, 4, room.trim);
    for (let y = floorY; y < h; y++)
        for (let x = 0; x < w; x++) {
            const check = (Math.floor(x / 16) + Math.floor((y - floorY) / 8)) % 2 === 0;
            put(p, x, y, check ? room.floor : room.floor2);
        }
    rect(p, 0, floorY, w, 1, '#000000', 0.25);
    // people frozen mid-step, as grey shadows against the wall
    for (let i = 0; i < 3; i++) {
        const px = 20 + r() * (w - 40);
        const hgt = 26 + r() * 10;
        const base = floorY;
        oval(p, px, base - hgt + 4, 4, 4, '#000000', 0.18);
        rect(p, px - 5, base - hgt + 9, 10, hgt - 18, '#000000', 0.18);
        rect(p, px - 5, base - 9, 3, 9, '#000000', 0.18);
        rect(p, px + 2, base - 9, 3, 9, '#000000', 0.18);
        // a raised glass, toasting
        rect(p, px + 6, base - hgt + 6, 2, 8, '#000000', 0.18);
    }
    // confetti hanging in the air: time stopped
    for (let i = 0; i < 70; i++) {
        const c = CONFETTI[Math.floor(r() * CONFETTI.length)]!;
        const x = r() * w;
        const y = r() * (floorY - 10);
        put(p, x, y, c, 0.75);
        if (r() < 0.5) put(p, x + 1, y, c, 0.75);
        else put(p, x, y + 1, c, 0.75);
    }
    return p;
};

export const ROOMS: TRoom[] = [
    { wall: '#3a2a5c', wall2: '#46346c', floor: '#d8c8a8', floor2: '#b8a888', trim: '#6a4a2a', pattern: 'stripes' },
    { wall: '#24485a', wall2: '#2c5468', floor: '#e8e0d0', floor2: '#2a2a3a', trim: '#8a6a3a', pattern: 'diamonds' },
    { wall: '#5a2a3a', wall2: '#6a3446', floor: '#c8a070', floor2: '#a88050', trim: '#3a2418', pattern: 'dots' },
    { wall: '#2a4a3a', wall2: '#345a46', floor: '#d0d0c8', floor2: '#a8a8a0', trim: '#5a4a2a', pattern: 'tiles' },
    { wall: '#4a3a2a', wall2: '#5a4834', floor: '#8a5a32', floor2: '#7a4e2a', trim: '#2a1a10', pattern: 'wood' },
    { wall: '#2c2c54', wall2: '#383866', floor: '#c8b8e8', floor2: '#a898c8', trim: '#c8962e', pattern: 'diamonds' },
];

// ---------- things in the minigames ----------

export const drawGear = (r0: number, color = ASC.brass) => {
    const s = r0 * 2 + 4;
    const p = createPixels(s, s);
    const c = s / 2;
    for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        disc(p, c + Math.cos(a) * r0, c + Math.sin(a) * r0, Math.max(1.5, r0 * 0.28), color);
    }
    disc(p, c, c, r0 * 0.85, color);
    disc(p, c, c, r0 * 0.5, '#7a5418');
    disc(p, c, c, r0 * 0.25, color);
    put(p, c - r0 * 0.4, c - r0 * 0.5, '#ffffff', 0.6);
    outline(p, ASC.ink);
    return p;
};

export const drawNail = () => {
    const p = pixelsFromRows(
        ['.......', '.ggggg.', '..hgh..', '...g...', '...g...', '...g...', '...g...', '...g...', '...h...', '...h...', '.......'],
        { g: '#c8c8d8', h: '#7a7a8a' },
    );
    outline(p, ASC.ink);
    return p;
};

export const drawDrop = () => {
    const p = pixelsFromRows(
        ['.......', '...b...', '...b...', '..bbb..', '..bwb..', '.bbbbb.', '.bwbbb.', '.bbbbb.', '..bbb..', '.......'],
        { b: '#62c8ff', w: '#e8f8ff' },
    );
    outline(p, '#1a3a6a');
    return p;
};

export const drawSuitcase = (seed: number) => {
    const r = rng(seed + 3);
    const p = createPixels(24, 22);
    const body = ['#a0522d', '#5a7a3a', '#3a5a8a', '#8a3a5a'][seed % 4]!;
    rect(p, 9, 1, 6, 2, '#3a2418');
    rect(p, 9, 1, 1, 4, '#3a2418');
    rect(p, 14, 1, 1, 4, '#3a2418');
    rect(p, 1, 4, 22, 16, body);
    rect(p, 1, 4, 22, 2, '#ffffff', 0.25);
    rect(p, 6, 4, 2, 16, '#2a1a10', 0.5);
    rect(p, 16, 4, 2, 16, '#2a1a10', 0.5);
    for (let i = 0; i < 2; i++) rect(p, 3 + r() * 14, 8 + r() * 8, 4, 3, CONFETTI[Math.floor(r() * 6)]!);
    disc(p, 5, 20, 1.5, '#1a1a1a');
    disc(p, 19, 20, 1.5, '#1a1a1a');
    outline(p, ASC.ink);
    return p;
};

export const drawRoach = (frame: number) => {
    const p = pixelsFromRows(
        frame
            ? ['...........', '.a.......a.', '..a.....a..', '...bbbbb...', '.lbBBBBBbl.', '..bBBBBBb..', '.lbBBBBBbl.', '..bbBBBbb..', '.l.bbbbb.l.', '...........']
            : ['...........', '..a.....a..', '...a...a...', '...bbbbb...', 'l.bBBBBBb.l', '.lbBBBBBbl.', 'l.bBBBBBb.l', '..bbBBBbb..', '...bbbbb...', '...........'],
        { a: '#5a3010', b: '#5a3010', B: '#8a4a1a', l: '#3a2010' },
    );
    outline(p, ASC.ink);
    return p;
};

export const drawHole = () => {
    const p = createPixels(30, 16);
    oval(p, 15, 8, 14, 7, '#2a1a10');
    oval(p, 15, 9, 12, 5, '#0a0608');
    return p;
};

export const drawClock = (color = '#fff1dc') => {
    const p = createPixels(18, 20);
    rect(p, 7, 0, 4, 2, ASC.brass);
    disc(p, 9, 11, 8, ASC.brass);
    disc(p, 9, 11, 6.5, color);
    line(p, 9, 11, 9, 6, ASC.ink);
    line(p, 9, 11, 12, 11, ASC.ink);
    put(p, 9, 11, ASC.red);
    outline(p, ASC.ink);
    return p;
};

/** Decoys for the counting floor: a cup, a hat, a plate (not clocks!). */
export const drawDecoy = (kind: number) => {
    const p = createPixels(18, 20);
    if (kind === 0) {
        rect(p, 3, 7, 10, 10, '#ffffff');
        rect(p, 13, 9, 3, 1, '#ffffff');
        rect(p, 15, 9, 1, 5, '#ffffff');
        rect(p, 13, 13, 3, 1, '#ffffff');
        rect(p, 4, 8, 8, 2, '#8a4a1a');
    } else if (kind === 1) {
        oval(p, 9, 15, 8, 3, '#2a2a3a');
        rect(p, 4, 5, 10, 10, '#2a2a3a');
        rect(p, 4, 11, 10, 2, ASC.red);
    } else {
        disc(p, 9, 11, 8, '#ffcf3f');
        disc(p, 9, 11, 5, '#ffe08a');
        put(p, 7, 9, '#ffffff');
    }
    outline(p, ASC.ink);
    return p;
};

export const drawBob = () => {
    const p = createPixels(22, 22);
    disc(p, 11, 11, 10, ASC.brassDark);
    disc(p, 11, 11, 8.5, ASC.brass);
    disc(p, 8, 8, 3, ASC.brassLight);
    outline(p, ASC.ink);
    return p;
};

/** One of the elevator's call buttons: an arrow in a brass ring, lit or dark. */
export const drawButton = (dir: number, lit: boolean) => {
    const p = createPixels(30, 30);
    disc(p, 15, 15, 14, ASC.brassDark);
    disc(p, 15, 15, 12, ASC.brass);
    disc(p, 15, 15, 9.5, lit ? '#fff4c0' : '#4a3020');
    if (lit) disc(p, 15, 15, 7, '#ffe08a');
    const col = lit ? ASC.red : '#8a6a4a';
    // an up arrow, then turned
    const pts: [number, number][] = [];
    for (let y = 0; y < 7; y++) for (let x = -y; x <= y; x++) pts.push([x, y - 5]);
    for (let y = 2; y < 7; y++) for (let x = -2; x <= 2; x++) pts.push([x, y]);
    for (const [x, y] of pts) {
        const [rx, ry] = dir === 0 ? [x, y] : dir === 1 ? [-y, x] : dir === 2 ? [x, -y] : [y, -x];
        put(p, 15 + rx, 15 + ry, col);
    }
    return p;
};

/** The stuck door of a floor, pried open a bit at a time. */
export const drawStuckDoor = (w: number, h: number) => {
    const p = createPixels(w, h);
    fillGradient(p, { colors: ['#6a4a2a', '#4a3018'], bands: 4 });
    rect(p, 4, 4, w - 8, h / 2 - 8, '#7a5634');
    rect(p, 4, h / 2 + 4, w - 8, h / 2 - 8, '#7a5634');
    rect(p, w - 10, h / 2 - 2, 5, 4, ASC.brass);
    outline(p, ASC.ink);
    return p;
};

// ---------- the items Lía can carry (three at most) ----------

export type TItem = 'llave' | 'arena' | 'paraguas' | 'cuerda' | 'lupa' | 'dado';
export const ITEMS: Record<TItem, { name: string; info: string; color: string }> = {
    llave: { name: 'Llave maestra', info: 'Saltás el piso sin jugarlo.', color: '#ffcf3f' },
    arena: { name: 'Reloj de arena', info: 'El piso donde lo usés va más despacio.', color: '#ff8a3c' },
    paraguas: { name: 'Paraguas', info: 'Si fallás el piso donde lo usés, no perdés cuerda.', color: '#ff6fa8' },
    cuerda: { name: 'Llave de cuerda', info: 'Te da una cuerda más (una vida).', color: '#45e0a0' },
    lupa: { name: 'Lupa', info: 'El piso donde lo usés es más fácil.', color: '#62c8ff' },
    dado: { name: 'Dado', info: 'Cambia el juego de este piso por otro.', color: '#b197fc' },
};

const ITEM_ROWS: Record<TItem, string[]> = {
    llave: [
        '..............',
        '..yyyy........',
        '.yYYYYy.......',
        '.yY..Yy.......',
        '.yY..Yyyyyyyy.',
        '.yYYYYYYYYYYy.',
        '..yyyy..y.y.y.',
        '........y.y...',
        '..............',
    ],
    arena: [
        '.bbbbbbbbbb.',
        '..g......g..',
        '..gsssssg...',
        '...gsssg....',
        '....gsg.....',
        '....gsg.....',
        '...g.s.g....',
        '..g..s..g...',
        '..gsssssg...',
        '.bbbbbbbbbb.',
    ],
    paraguas: [
        '......k......',
        '...ppppppp...',
        '..pPpPpPpPp..',
        '.pPPpPPPpPPp.',
        'ppppppppppppp',
        '......k......',
        '......k......',
        '......k......',
        '......k..k...',
        '.......kk....',
    ],
    cuerda: [
        '.mm......mm.',
        'mMMm....mMMm',
        'mMMMmyymMMMm',
        'mMMm.yy.mMMm',
        '.mm..yy..mm.',
        '.....yy.....',
        '.....yy.....',
        '....yyyy....',
        '....y..y....',
        '....yyyy....',
    ],
    lupa: [
        '...gggg.....',
        '..gwwwwg....',
        '.gwwccwwg...',
        '.gwcwwwwg...',
        '.gwwwwwwg...',
        '..gwwwwg....',
        '...ggggkk...',
        '.......kkk..',
        '........kkk.',
        '.........kk.',
    ],
    dado: [
        '.vvvvvvvvv.',
        'vVVVVVVVVVv',
        'vVwVVVVVwVv',
        'vVVVVVVVVVv',
        'vVVVVwVVVVv',
        'vVVVVVVVVVv',
        'vVwVVVVVwVv',
        'vVVVVVVVVVv',
        '.vvvvvvvvv.',
    ],
};
const ITEM_PAL = {
    y: '#c8962e', Y: '#ffcf3f', b: '#8a5a2a', g: '#c8e8ff', s: '#ffcf3f', k: '#3a2418', p: '#c8306a', P: '#ff6fa8',
    m: '#2a8a5a', M: '#45e0a0', w: '#d8f0ff', c: '#ffffff', v: '#6a4ab8', V: '#b197fc',
};
export const drawItem = (item: TItem) => {
    const rows = ITEM_ROWS[item];
    const w = Math.max(...rows.map((r) => r.length));
    const p = pixelsFromRows(['.'.repeat(w + 2), ...rows.map((r) => '.' + r.padEnd(w, '.') + '.'), '.'.repeat(w + 2)], ITEM_PAL);
    outline(p, ASC.ink);
    return p;
};

/** A small wind-up key, one per life ("cuerda"). */
export const drawLife = (on: boolean) => {
    const p = pixelsFromRows(
        ['.mm.mm.', 'mMMmMMm', '.mmymm.', '...y...', '...y...', '..yyy..', '..y.y..', '..yyy..'],
        on ? { m: '#2a8a5a', M: '#45e0a0', y: '#ffcf3f' } : { m: '#3a3450', M: '#4a4460', y: '#4a4460' },
    );
    return p;
};

export const drawSlot = (sel: boolean) => {
    const p = createPixels(26, 26);
    rect(p, 0, 0, 26, 26, sel ? ASC.gold : '#5a3a10');
    rect(p, 2, 2, 22, 22, '#1e1428');
    rect(p, 2, 2, 22, 1, '#ffffff', 0.08);
    return p;
};

// ---------- the title: Torre Aurora at night ----------

export const drawTower = (w: number, h: number) => {
    const p = createPixels(w, h);
    fillGradient(p, { colors: ['#06041a', '#140c3a', '#2c1650', '#5a2a5c'], bands: 12, dither: true });
    const r = rng(77);
    for (let i = 0; i < 90; i++) put(p, r() * w, r() * h * 0.7, '#ffffff', 0.3 + r() * 0.6);
    // the city below
    for (let x = 0; x < w; ) {
        const bw = 14 + r() * 26;
        const bh = 16 + r() * 34;
        rect(p, x, h - bh, bw, bh, '#140c26');
        for (let wy = h - bh + 4; wy < h - 4; wy += 6) for (let wx = x + 3; wx < x + bw - 3; wx += 5) if (r() < 0.35) rect(p, wx, wy, 2, 3, '#ffcf3f', 0.5);
        x += bw + 1;
    }
    // the tower in the middle, tall, with its clock
    const tw = 70;
    const tx = Math.floor(w / 2 - tw / 2);
    const top = 50;
    rect(p, tx, top, tw, h - top, '#2a1e44');
    rect(p, tx, top, 4, h - top, '#3a2c58');
    rect(p, tx + tw - 4, top, 4, h - top, '#1c1430');
    for (let wy = top + 30; wy < h - 6; wy += 7)
        for (let wx = tx + 7; wx < tx + tw - 7; wx += 8) rect(p, wx, wy, 4, 4, r() < 0.55 ? '#ffd970' : '#3a2c58', r() < 0.55 ? 0.8 : 1);
    // the elevator shaft lit up the middle
    rect(p, w / 2 - 3, top + 28, 6, h - top - 28, '#ffe08a', 0.18);
    // the roof and the clock
    rect(p, tx - 4, top - 4, tw + 8, 6, '#3a2c58');
    disc(p, w / 2, top - 16, 18, ASC.brass);
    disc(p, w / 2, top - 16, 15, '#fff1dc');
    for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        put(p, w / 2 + Math.cos(a) * 12, top - 16 + Math.sin(a) * 12, ASC.ink);
    }
    // 11:59, stuck
    line(p, w / 2, top - 16, w / 2 - 3, top - 24, ASC.ink);
    line(p, w / 2, top - 16, w / 2 - 1, top - 29, ASC.red);
    // confetti frozen in the air
    for (let i = 0; i < 80; i++) {
        const c = CONFETTI[Math.floor(r() * CONFETTI.length)]!;
        put(p, r() * w, 20 + r() * (h - 60), c, 0.8);
    }
    return p;
};

/** A soft round glow, for lamps and fireworks. */
export const drawGlow = (r0: number) => {
    const s = r0 * 2;
    const p = createPixels(s, s);
    for (let y = 0; y < s; y++)
        for (let x = 0; x < s; x++) {
            const d = Math.hypot(x + 0.5 - r0, y + 0.5 - r0) / r0;
            if (d < 1) put(p, x, y, '#ffffff', Math.pow(1 - d, 2));
        }
    return p;
};

export const drawBit = (w: number, h: number) => createPixels(w, h, '#ffffff');
