// Disco de Tortilla's art, painted in code: the four tables (the market's comal, the malecón of
// Granada, the Masaya volcano and the raspado cart's ice), the tortilla, the mallets, the
// ingredients and the three rivals' faces.
import { createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { arc, clamp, disc, line, oval, put, rect, rgb, rng } from './eco-icon';
import type { TRGB } from './eco-icon';

/** Where everything is on the table, for a screen of W×H. */
export const geometry = (W: number, H: number) => {
    const X0 = 14;
    const X1 = W - 14;
    const Y0 = 10;
    const Y1 = H - 10;
    return {
        W,
        H,
        X0,
        X1,
        Y0,
        Y1,
        MID: W / 2,
        CY: H / 2,
        /** Radius of the table's rounded corners. */
        CR: 22,
        /** Half the height of a goal's mouth. */
        GOAL: Math.round((Y1 - Y0) * 0.21),
    };
};
export type TGeo = ReturnType<typeof geometry>;

export type TMesa = 'comal' | 'malecon' | 'volcan' | 'hielo';

/** Lava pools on the volcano's table: same on both halves. */
export const lavaPools = (g: TGeo) => {
    const dx = (g.X1 - g.X0) * 0.2;
    const dy = (g.Y1 - g.Y0) * 0.27;
    return [
        { x: g.MID - dx, y: g.CY - dy, r: 17 },
        { x: g.MID + dx, y: g.CY + dy, r: 17 },
        { x: g.MID - dx, y: g.CY + dy, r: 12 },
        { x: g.MID + dx, y: g.CY - dy, r: 12 },
    ];
};

const mix = (a: TRGB, b: TRGB, t: number): TRGB => [0, 1, 2].map((i) => Math.round(a[i]! + (b[i]! - a[i]!) * clamp(t))) as TRGB;

/** Is (x, y) on the table's surface (inside its rounded rectangle)? Returns the distance inside. */
const inside = (g: TGeo, x: number, y: number) => {
    const cx = clamp(x, g.X0 + g.CR, g.X1 - g.CR);
    const cy = clamp(y, g.Y0 + g.CR, g.Y1 - g.CR);
    const dx = x - cx;
    const dy = y - cy;
    const d = Math.hypot(dx, dy);
    if (d > 0 && (x < g.X0 + g.CR || x > g.X1 - g.CR) && (y < g.Y0 + g.CR || y > g.Y1 - g.CR)) return g.CR - d;
    return Math.min(x - g.X0, g.X1 - x, y - g.Y0, g.Y1 - y);
};

type TLook = {
    out: (x: number, y: number, r: () => number) => TRGB;
    surface: (x: number, y: number, r: () => number) => TRGB;
    rim: TRGB;
    rimLight: TRGB;
    lines: string;
    linesA: number;
};

const LOOKS = (g: TGeo): Record<TMesa, TLook> => ({
    comal: {
        // the market's wooden counter around a big iron comal, hot in the middle
        out: (x, y, r) => {
            const plank = Math.floor(y / 9);
            const base = mix(rgb('#6a4128'), rgb('#7d4e30'), (plank % 3) / 2);
            const grain = Math.sin(x * 0.21 + plank * 7) * 0.5 + r() * 0.5;
            return mix(base, rgb('#4a2a18'), grain * 0.35 + (y % 9 === 0 ? 0.6 : 0));
        },
        surface: (x, y, r) => {
            const d = Math.hypot((x - g.MID) / (g.W * 0.5), (y - g.CY) / (g.H * 0.6));
            const heat = clamp(1 - d) ** 2;
            const base = mix(rgb('#232022'), rgb('#4a2a22'), heat * 0.9);
            return mix(base, rgb('#141214'), r() * 0.25);
        },
        rim: rgb('#46403c'),
        rimLight: rgb('#7a706a'),
        lines: '#c09070',
        linesA: 0.35,
    },
    malecon: {
        // the lake around the boardwalk
        out: (x, y, r) => {
            const wave = Math.sin(x * 0.3 + Math.sin(y * 0.4) * 2) * 0.5 + 0.5;
            return mix(rgb('#1f5f86'), rgb('#3f8fb6'), wave * 0.5 + r() * 0.15);
        },
        surface: (x, y, r) => {
            const plank = Math.floor((y - g.Y0) / 12);
            const seam = (y - g.Y0) % 12 === 0;
            const base = mix(rgb('#b48858'), rgb('#c89c68'), (plank * 37) % 5 / 4);
            const grain = Math.sin(x * 0.12 + plank * 3.1) * 0.5 + 0.5;
            return seam ? rgb('#7a5838') : mix(base, rgb('#9a7048'), grain * 0.25 + r() * 0.12);
        },
        rim: rgb('#2a6e9a'),
        rimLight: rgb('#e8f0f0'),
        lines: '#ffffff',
        linesA: 0.55,
    },
    volcan: {
        out: (x, y, r) => {
            const crack = Math.abs(Math.sin(x * 0.13 + Math.sin(y * 0.11) * 3) * Math.sin(y * 0.17 + x * 0.05)) < 0.04;
            return crack ? rgb('#ff6a1a') : mix(rgb('#1c1418'), rgb('#2e2228'), r() * 0.6);
        },
        surface: (x, y, r) => {
            const crack = Math.abs(Math.sin(x * 0.07 + Math.sin(y * 0.09) * 2.5) * Math.cos(y * 0.06 - x * 0.03)) < 0.02;
            const base = mix(rgb('#2c2230'), rgb('#3a2c38'), r() * 0.5);
            return crack ? mix(base, rgb('#a83a1a'), 0.6) : base;
        },
        rim: rgb('#4a3030'),
        rimLight: rgb('#ff8a3a'),
        lines: '#ff9a50',
        linesA: 0.3,
    },
    hielo: {
        // the raspado cart: candy stripes around a block of shaved ice with syrup on it
        out: (x, y) => {
            const s = Math.floor((x + y) / 8) % 4;
            return rgb(['#ff6b9a', '#fff4e8', '#5fd0ff', '#fff4e8'][s]!);
        },
        surface: (x, y, r) => {
            const scratch = Math.abs(Math.sin(x * 0.05 + y * 0.31) + Math.sin(x * 0.27 - y * 0.08)) < 0.03;
            const base = mix(rgb('#cfeefa'), rgb('#e8f8ff'), (Math.sin(x * 0.02 + y * 0.03) * 0.5 + 0.5) * 0.6 + r() * 0.1);
            return scratch ? rgb('#ffffff') : base;
        },
        rim: rgb('#8ab8d0'),
        rimLight: rgb('#ffffff'),
        lines: '#e83a5a',
        linesA: 0.45,
    },
});

/** The whole table for one place, W×H: around it, the rim, the surface, its lines and the goals. */
export const drawTable = (g: TGeo, mesa: TMesa): TPixels => {
    const p = createPixels(g.W, g.H);
    const look = LOOKS(g)[mesa];
    const r = rng(mesa.length * 977 + 13);
    for (let y = 0; y < g.H; y++)
        for (let x = 0; x < g.W; x++) {
            const d = inside(g, x + 0.5, y + 0.5);
            let c: TRGB;
            if (d >= 0) c = look.surface(x, y, r);
            else if (d > -4) c = d > -1.5 ? look.rimLight : look.rim;
            else if (d > -5.5) c = mix(look.rim, rgb('#000000'), 0.5);
            else c = look.out(x, y, r);
            put(p, x, y, c);
        }
    // syrup splashes on the ice
    if (mesa === 'hielo') {
        const syrups = ['#ff2a5a', '#3ad04a', '#ffd020', '#ff8a1a'];
        for (let i = 0; i < 14; i++) {
            const x = g.X0 + 20 + r() * (g.X1 - g.X0 - 40);
            const y = g.Y0 + 14 + r() * (g.Y1 - g.Y0 - 28);
            if (Math.abs(x - g.MID) < 24) continue;
            const c = syrups[i % 4]!;
            for (let k = 0; k < 5; k++) oval(p, x + (r() - 0.5) * 10, y + (r() - 0.5) * 6, 2 + r() * 4, 1.5 + r() * 2.5, c, 0.35);
        }
    }
    // a few boats on the lake, flags on the rail
    if (mesa === 'malecon') {
        for (let x = g.X0 + 30; x < g.X1 - 20; x += 46) {
            line(p, x, g.Y0 - 5, x, g.Y0 - 1, '#e8f0f0');
            line(p, x, g.Y1 + 1, x, g.Y1 + 5, '#e8f0f0');
        }
    }
    // the lines: middle line, the centre circle, the goal creases
    const lc = look.lines;
    const la = look.linesA;
    for (let y = g.Y0 + 2; y < g.Y1 - 1; y++) if (Math.floor(y / 4) % 2 === 0) put(p, g.MID, y, lc, la), put(p, g.MID - 1, y, lc, la);
    const cr = Math.min(26, (g.Y1 - g.Y0) * 0.14);
    arc(p, g.MID, g.CY, cr, 0, Math.PI * 2, lc, la);
    arc(p, g.MID, g.CY, cr - 1, 0, Math.PI * 2, lc, la * 0.6);
    disc(p, g.MID, g.CY, 3, lc, la);
    for (const side of [0, 1]) {
        const gx = side ? g.X1 : g.X0;
        const dir = side ? -1 : 1;
        arc(p, gx, g.CY, g.GOAL + Math.min(6, g.GOAL * 0.3), side ? Math.PI / 2 : -Math.PI / 2, side ? Math.PI * 1.5 : Math.PI / 2, lc, la);
        // the serving spots
        disc(p, gx + dir * (g.X1 - g.X0) * 0.25, g.CY, 1.6, lc, la);
    }
    // the goals: dark slots through the rim
    for (const side of [0, 1]) {
        const x0 = side ? g.X1 - 1 : 0;
        const w = side ? g.W - g.X1 + 1 : g.X0 + 1;
        rect(p, x0, g.CY - g.GOAL, w, g.GOAL * 2, '#0a0608');
        rect(p, x0, g.CY - g.GOAL, w, 1, '#3a3038');
        // the posts
        for (const s of [-1, 1]) disc(p, side ? g.X1 : g.X0, g.CY + s * g.GOAL, 2.5, look.rimLight);
    }
    return p;
};

/** A lava pool, glowing; it pulses when drawn with different alpha. */
export const drawLava = (r: number): TPixels => {
    const s = r * 2 + 8;
    const p = createPixels(s, s);
    const c = s / 2;
    const rr = rng(r * 31);
    disc(p, c, c, r + 3, '#ff4a10', 0.35);
    disc(p, c, c, r, '#c8280a');
    for (let i = 0; i < r * 3; i++) {
        const a = rr() * Math.PI * 2;
        const d = rr() * (r - 2);
        disc(p, c + Math.cos(a) * d, c + Math.sin(a) * d, 1 + rr() * 2.5, rr() < 0.5 ? '#ff8a1a' : '#ffd040', 0.8);
    }
    disc(p, c, c, r * 0.4, '#fff0a0', 0.5);
    return p;
};

/** A soft round glow, for additive light. */
export const drawGlow = (r: number): TPixels => {
    const s = r * 2 + 2;
    const p = createPixels(s, s);
    for (let y = 0; y < s; y++)
        for (let x = 0; x < s; x++) {
            const d = Math.hypot(x + 0.5 - s / 2, y + 0.5 - s / 2) / r;
            if (d < 1) put(p, x, y, '#ffffff', (1 - d) ** 2);
        }
    return p;
};

/** The tortilla, seen from above: pale, toasted spots, a slightly darker edge. */
export const drawTortilla = (r: number): TPixels => {
    const s = r * 2 + 2;
    const p = createPixels(s, s);
    const c = s / 2;
    disc(p, c, c + 1, r, '#000000', 0.35);
    disc(p, c, c, r, '#d4b070');
    disc(p, c, c, r - 1.2, '#f0d898');
    const rr = rng(4242);
    for (let i = 0; i < 9; i++) {
        const a = rr() * Math.PI * 2;
        const d = rr() * (r - 3);
        oval(p, c + Math.cos(a) * d, c + Math.sin(a) * d, 1 + rr() * 1.4, 0.8 + rr(), rr() < 0.3 ? '#8a5a28' : '#c08a48', 0.8);
    }
    arc(p, c, c, r - 2.5, -2.4, -0.9, '#fff4d0', 0.7);
    return p;
};

export const PLAYER_COLORS = [
    { main: '#ff4d5e', dark: '#a8202e', light: '#ffa0a8', name: 'Rojo' },
    { main: '#3fb6ff', dark: '#1a5ea8', light: '#a8e0ff', name: 'Azul' },
];

/** A mallet seen from above: a wide coloured base, a ring, a knob to hold it by. */
export const drawMallet = (r: number, side: 0 | 1): TPixels => {
    const s = r * 2 + 4;
    const p = createPixels(s, s);
    const c = s / 2;
    const col = PLAYER_COLORS[side]!;
    disc(p, c + 1, c + 2, r, '#000000', 0.4);
    disc(p, c, c, r, col.dark);
    disc(p, c, c, r - 1.5, col.main);
    arc(p, c, c, r - 2, -2.6, -0.6, col.light, 0.8);
    disc(p, c, c, r * 0.55, col.dark);
    disc(p, c - 0.5, c - 0.5, r * 0.45, col.main);
    disc(p, c - r * 0.15, c - r * 0.18, r * 0.18, col.light);
    return p;
};

export type TItem = 'chile' | 'cuajada' | 'frijol' | 'achiote';
export const ITEMS: TItem[] = ['chile', 'cuajada', 'frijol', 'achiote'];
export const ITEM_INFO: Record<TItem, { name: string; does: string; color: string }> = {
    chile: { name: 'Chile', does: 'tiro picante', color: '#ff3a2a' },
    cuajada: { name: 'Cuajada', does: 'mazo grande', color: '#fff8e0' },
    frijol: { name: 'Frijol', does: '¡dos tortillas!', color: '#c07848' },
    achiote: { name: 'Achiote', does: 'portería chiquita', color: '#ff7a1a' },
};

/** An ingredient, 18×18, on a little banana-leaf plate. */
export const drawItem = (item: TItem): TPixels => {
    const p = createPixels(18, 18);
    disc(p, 9, 10, 8.5, '#000000', 0.35);
    disc(p, 9, 9, 8.5, '#2f8a3a');
    disc(p, 9, 9, 7, '#46b050');
    line(p, 3, 9, 15, 9, '#2f8a3a', 0.7);
    if (item === 'chile') {
        for (let i = 0; i < 9; i++) {
            const t = i / 8;
            disc(p, 4 + t * 9, 12 - Math.sin(t * 2.6) * 6 + t * 2, 2.2 - t * 0.9, '#e02020');
        }
        put(p, 6, 9, '#ff9a8a');
        put(p, 7, 8, '#ff9a8a');
        line(p, 3, 12, 2, 13, '#1a6a20');
        rect(p, 3, 11, 2, 2, '#1a6a20');
    } else if (item === 'cuajada') {
        rect(p, 4, 5, 10, 8, '#e8e0c8');
        rect(p, 4, 5, 10, 2, '#ffffff');
        rect(p, 4, 12, 10, 1, '#c8bca0');
        put(p, 7, 9, '#d8ceb0');
        put(p, 11, 8, '#d8ceb0');
    } else if (item === 'frijol') {
        for (const [x, y] of [[6, 7], [11, 8], [8, 12]] as const) {
            oval(p, x, y, 3, 2.2, '#6a2a1a');
            put(p, x - 1, y - 1, '#b8684a');
            put(p, x, y + 1, '#3a1208');
        }
    } else {
        disc(p, 9, 9, 5, '#c8281a');
        for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2;
            line(p, 9 + Math.cos(a) * 4, 9 + Math.sin(a) * 4, 9 + Math.cos(a) * 7, 9 + Math.sin(a) * 7, '#e04020');
        }
        disc(p, 9, 9, 2.4, '#ff8a1a');
        put(p, 8, 8, '#ffd080');
    }
    return p;
};

/** A small spark / crumb. */
export const drawDot = (): TPixels => {
    const p = createPixels(3, 3);
    rect(p, 1, 0, 1, 3, '#ffffff');
    rect(p, 0, 1, 3, 1, '#ffffff');
    return p;
};

export const drawConfetti = (): TPixels => {
    const p = createPixels(3, 2);
    rect(p, 0, 0, 3, 2, '#ffffff');
    return p;
};

/** A streak of wind. */
export const drawStreak = (): TPixels => {
    const p = createPixels(14, 1);
    for (let x = 0; x < 14; x++) put(p, x, 0, '#ffffff', Math.sin((x / 13) * Math.PI));
    return p;
};

/** A flag on a pole, for the wind on the malecón (it is turned to point where the wind blows). */
export const drawFlag = (): TPixels => {
    const p = createPixels(16, 9);
    for (let x = 0; x < 13; x++) {
        const w = Math.round(Math.sin(x * 0.6) * 1);
        rect(p, 2 + x, 2 + w, 1, 3, '#1a5eb8');
        rect(p, 2 + x, 5 + w, 1, 1, '#ffffff');
        rect(p, 2 + x, 6 + w, 1, 2, '#1a5eb8');
    }
    rect(p, 0, 0, 2, 9, '#e8e0d0');
    return p;
};

export type TRivalFace = 'chepito' | 'tere' | 'chema';

/** A rival's face, 26×26. */
export const drawFace = (who: TRivalFace, blink = false): TPixels => {
    const p = createPixels(26, 26);
    const skin = who === 'chepito' ? '#e0a070' : who === 'tere' ? '#b87850' : '#9a6440';
    // body / shirt
    oval(p, 13, 27, 11, 6, who === 'chepito' ? '#3ab0ff' : who === 'tere' ? '#ff6fae' : '#f0f0e8');
    disc(p, 13, 13, 8.5, skin);
    // hair and hats
    if (who === 'chepito') {
        // a cap turned backwards
        oval(p, 13, 7, 8.5, 4.5, '#e83030');
        rect(p, 5, 7, 17, 2, '#e83030');
        rect(p, 18, 8, 6, 2, '#b01818');
    } else if (who === 'tere') {
        oval(p, 13, 7, 9, 5, '#2a1810');
        disc(p, 6, 10, 3, '#2a1810');
        disc(p, 20, 10, 3, '#2a1810');
        // a flower in her hair
        disc(p, 21, 6, 2, '#ffd040');
        put(p, 21, 6, '#ff4040');
    } else {
        // a straw hat
        oval(p, 13, 7, 13, 3, '#e8c870');
        oval(p, 13, 4, 7, 4, '#e8c870');
        rect(p, 6, 6, 14, 1, '#8a3a1a');
        // moustache
        rect(p, 9, 16, 8, 2, '#3a2a20');
    }
    // eyes
    if (blink) {
        rect(p, 9, 12, 3, 1, '#1a1010');
        rect(p, 15, 12, 3, 1, '#1a1010');
    } else {
        rect(p, 10, 11, 2, 2, '#1a1010');
        rect(p, 15, 11, 2, 2, '#1a1010');
        put(p, 10, 11, '#ffffff');
        put(p, 15, 11, '#ffffff');
    }
    // mouth
    if (who === 'chepito') rect(p, 11, 17, 5, 1, '#8a2a2a'), put(p, 10, 16, '#8a2a2a'), put(p, 16, 16, '#8a2a2a');
    else if (who === 'tere') rect(p, 11, 17, 5, 1, '#c03050');
    else rect(p, 11, 19, 5, 1, '#5a2a1a');
    // cheeks
    put(p, 8, 15, '#ff8a8a', 0.6);
    put(p, 18, 15, '#ff8a8a', 0.6);
    return p;
};

/** A small picture of each table, for the setup screen: the table painted small. */
export const drawTableThumb = (mesa: TMesa): TPixels => {
    const g = geometry(96, 56);
    const small: TGeo = { ...g, CR: 8, GOAL: 10, X0: 6, X1: 90, Y0: 5, Y1: 51 };
    const p = drawTable(small, mesa);
    if (mesa === 'volcan') for (const l of lavaPools(small)) disc(p, l.x, l.y, l.r * 0.3, '#ff6a1a');
    return p;
};
