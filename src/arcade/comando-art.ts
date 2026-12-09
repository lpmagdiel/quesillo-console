// Pixel art for Comando Pitahaya: Itzel and her rifle against the Zánganos, a hive of bio-machines
// that fell in a meteor on the Mombacho volcano. A neon palette: deep violet nights, cyan, magenta,
// amber and lime glows.
import { createPixels, drawLine, drawText, fillCircle, fillEllipse, fillGradient, fillPolygon, fillRect, outlinePixels, setPixel } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { createRng } from '../world/map';

const INK = '#0d0718';
const poly = (p: TPixels, pts: number[][], color: string) => fillPolygon(p, pts.map(([x, y]) => ({ x: x!, y: y! })), color);
/** Darkens (k < 1) or lightens (k > 1) a #rrggbb colour. */
const toneCache = new Map<string, string>();
export const tone = (hex: string, k: number) => {
    const key = hex + k;
    const hit = toneCache.get(key);
    if (hit) return hit;
    const out = toneRaw(hex, k);
    toneCache.set(key, out);
    return out;
};
const toneRaw = (hex: string, k: number) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
    const v = c.map((x) => Math.max(0, Math.min(255, Math.round(k > 1 ? x + (255 - x) * (k - 1) : x * k))));
    return '#' + v.map((x) => x.toString(16).padStart(2, '0')).join('');
};
/** Between two #rrggbb colours. */
const mix = (a: string, b: string, t: number) => {
    const ca = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
    const cb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
    return '#' + ca.map((x, i) => Math.round(x + (cb[i]! - x) * t).toString(16).padStart(2, '0')).join('');
};
/** A line two pixels thick. */
const thick = (p: TPixels, x0: number, y0: number, x1: number, y1: number, c: string) => {
    drawLine(p, x0, y0, x1, y1, c);
    drawLine(p, x0 + 1, y0, x1 + 1, y1, c);
};
const thick3 = (p: TPixels, x0: number, y0: number, x1: number, y1: number, c: string) => {
    thick(p, x0, y0, x1, y1, c);
    drawLine(p, x0, y0 + 1, x1, y1 + 1, c);
};

export const NEON = {
    cyan: '#2de2e6',
    magenta: '#ff3864',
    pink: '#ff6ad5',
    violet: '#7b2ff7',
    amber: '#ffb84d',
    lime: '#b8f35d',
    white: '#f6f7ff',
    night: '#0d0718',
};

// ---------- Itzel ----------

const SKIN = '#e8a87c';
const HAIR = '#2a1b2e';
const BAND = '#ff3864';
const VEST = '#22c1b4';
const PANTS = '#34406b';
const BOOT = '#1c1726';
const GUN = '#cfd6e6';

/** Where she aims: ahead, up and ahead, straight up, down and ahead. */
export type TAim = 0 | 1 | 2 | 3;
export const LEGS = ['stand', 'run0', 'run1', 'run2', 'run3', 'jump'] as const;
export type TLegs = (typeof LEGS)[number];
/** The gun's muzzle for each aim, from her feet (the sprite's anchor), facing right. */
export const MUZZLE: Record<TAim, { x: number; y: number }> = {
    0: { x: 12, y: -15 },
    1: { x: 10, y: -27 },
    2: { x: 4, y: -31 },
    3: { x: 10, y: -6 },
};

/** Legs as hip, knee and foot for the back and the front leg. */
const LEG_POSES: Record<TLegs, number[][][]> = {
    stand: [[[10, 19], [10, 22], [9, 25]], [[13, 19], [14, 22], [14, 25]]],
    run0: [[[10, 19], [8, 22], [6, 25]], [[13, 19], [16, 21], [17, 24]]],
    run1: [[[10, 19], [11, 22], [10, 25]], [[13, 19], [15, 20], [13, 23]]],
    run2: [[[10, 19], [14, 21], [16, 24]], [[13, 19], [11, 22], [8, 25]]],
    run3: [[[10, 19], [12, 20], [11, 23]], [[13, 19], [13, 22], [13, 25]]],
    jump: [[[10, 19], [13, 21], [10, 24]], [[13, 19], [17, 20], [15, 24]]],
};

/** Itzel, facing right: 24 by 28, her feet on the bottom row. `wave` flutters the bandana. */
export const drawHero = (aim: TAim, legs: TLegs, wave: number): TPixels => {
    const p = createPixels(24, 28);
    // bandana tails behind her head
    const f = wave % 3;
    thick(p, 8, 4, 3, 3 + f, BAND);
    drawLine(p, 7, 5, 2, 6 + f, tone(BAND, 0.7));
    // legs (back one darker)
    LEG_POSES[legs].forEach((leg, i) => {
        const c = i === 0 ? tone(PANTS, 0.7) : PANTS;
        const [h, k, ft] = leg;
        thick(p, h![0]!, h![1]!, k![0]!, k![1]!, c);
        thick(p, k![0]!, k![1]!, ft![0]!, ft![1]!, c);
        fillRect(p, ft![0]! - 1, ft![1]!, 4, 2, i === 0 ? tone(BOOT, 0.8) : BOOT);
        setPixel(p, ft![0]! + 2, ft![1]!, '#3a3350');
    });
    // torso: tactical vest lit from the upper left
    fillRect(p, 8, 10, 8, 8, VEST);
    fillRect(p, 14, 10, 2, 8, tone(VEST, 0.68));
    fillRect(p, 9, 11, 3, 1, tone(VEST, 1.45));
    drawLine(p, 9, 10, 14, 16, tone(VEST, 0.5));
    fillRect(p, 10, 14, 2, 2, NEON.amber);
    fillRect(p, 8, 17, 8, 2, BOOT);
    setPixel(p, 12, 17, NEON.amber);
    // head
    fillRect(p, 11, 9, 3, 1, tone(SKIN, 0.75));
    fillRect(p, 9, 2, 7, 7, SKIN);
    fillRect(p, 9, 8, 7, 1, tone(SKIN, 0.78));
    fillRect(p, 9, 1, 6, 2, HAIR);
    fillRect(p, 9, 2, 2, 6, HAIR);
    fillRect(p, 8, 5, 2, 4, HAIR);
    fillRect(p, 9, 3, 7, 2, BAND);
    setPixel(p, 15, 3, tone(BAND, 1.4));
    setPixel(p, 14, 6, INK);
    setPixel(p, 15, 8, tone(SKIN, 0.6));
    // arm and rifle
    const gun = (x0: number, y0: number, x1: number, y1: number) => {
        thick3(p, x0, y0, x1, y1, GUN);
        drawLine(p, x0, y0 + 2, x1, y1 + 2, tone(GUN, 0.5));
        setPixel(p, x1 + 1, y1 + 1, NEON.cyan);
    };
    if (aim === 0) {
        thick(p, 11, 12, 15, 13, tone(VEST, 0.8));
        gun(14, 12, 22, 12);
        fillRect(p, 15, 15, 2, 2, tone(GUN, 0.5));
        fillRect(p, 15, 13, 2, 2, SKIN);
    } else if (aim === 1) {
        thick(p, 11, 12, 14, 10, tone(VEST, 0.8));
        gun(13, 11, 20, 4);
        fillRect(p, 14, 9, 2, 2, SKIN);
    } else if (aim === 2) {
        thick(p, 12, 11, 15, 7, tone(VEST, 0.8));
        fillRect(p, 15, 0, 2, 10, GUN);
        fillRect(p, 17, 2, 1, 7, tone(GUN, 0.5));
        setPixel(p, 15, 0, NEON.cyan);
        fillRect(p, 15, 6, 2, 2, SKIN);
    } else {
        thick(p, 11, 12, 14, 15, tone(VEST, 0.8));
        gun(13, 14, 20, 21);
        fillRect(p, 14, 15, 2, 2, SKIN);
    }
    return outlinePixels(p, INK);
};

/** Lying flat on her belly, rifle forward: 32 by 12. */
export const PRONE_MUZZLE = { x: 15, y: -6 };
export const drawHeroProne = (wave: number): TPixels => {
    const p = createPixels(32, 12);
    thick(p, 0, 8, 6, 9, PANTS);
    fillRect(p, 0, 8, 3, 3, BOOT);
    fillRect(p, 6, 6, 9, 5, VEST);
    fillRect(p, 6, 9, 9, 2, tone(VEST, 0.68));
    fillRect(p, 8, 6, 3, 1, tone(VEST, 1.45));
    fillRect(p, 15, 3, 6, 6, SKIN);
    fillRect(p, 15, 2, 6, 2, BAND);
    fillRect(p, 15, 3, 2, 4, HAIR);
    thick(p, 14, 3, 10, 1 + (wave % 2), BAND);
    setPixel(p, 19, 5, INK);
    fillRect(p, 20, 7, 11, 2, GUN);
    fillRect(p, 20, 9, 11, 1, tone(GUN, 0.5));
    fillRect(p, 21, 9, 2, 2, SKIN);
    setPixel(p, 31, 7, NEON.cyan);
    return outlinePixels(p, INK);
};

// ---------- the Zánganos ----------

type TBug = { shell: string; eye: string; glow: string };
export const BUGS: Record<'runner' | 'shooter', TBug> = {
    runner: { shell: '#7b2ff7', eye: '#b8f35d', glow: '#b8f35d' },
    shooter: { shell: '#e0245e', eye: '#ffb84d', glow: '#ffb84d' },
};

/** A Zángano soldier on two legs, facing right: 20 by 24. `armed` holds a bio-cannon. */
export const drawBug = (kind: 'runner' | 'shooter', frame: number, flash = false): TPixels => {
    const b = BUGS[kind];
    const p = createPixels(20, 24);
    const sh = flash ? '#ffffff' : b.shell;
    const dk = flash ? '#ffffff' : tone(b.shell, 0.55);
    const lt = flash ? '#ffffff' : tone(b.shell, 1.45);
    // legs: three-jointed insect legs
    const s = frame % 2 ? 3 : -3;
    drawLine(p, 8, 15, 6 - s, 19, dk);
    drawLine(p, 6 - s, 19, 7 - s, 23, dk);
    drawLine(p, 11, 15, 13 + s, 19, tone(dk, 0.8));
    drawLine(p, 13 + s, 19, 12 + s, 23, tone(dk, 0.8));
    // abdomen with its glow behind
    fillEllipse(p, 5, 13, 4, 3, dk);
    fillEllipse(p, 4, 14, 2, 2, flash ? '#ffffff' : b.glow);
    // thorax
    fillEllipse(p, 10, 11, 5, 5, sh);
    fillEllipse(p, 9, 9, 3, 2, lt);
    drawLine(p, 6, 13, 14, 13, dk);
    // head with mandibles and the big eye
    fillEllipse(p, 14, 5, 4, 4, sh);
    fillRect(p, 12, 2, 3, 1, lt);
    fillRect(p, 15, 4, 3, 2, flash ? '#ffffff' : b.eye);
    setPixel(p, 17, 4, '#ffffff');
    drawLine(p, 17, 8, 19, 9, dk);
    drawLine(p, 11, 1, 9, 0, dk);
    if (kind === 'shooter') {
        // a bio-cannon held forward, glowing at the mouth
        fillRect(p, 11, 10, 8, 3, flash ? '#ffffff' : '#3a2a4a');
        fillRect(p, 11, 10, 8, 1, flash ? '#ffffff' : '#6a5a7a');
        setPixel(p, 19, 11, b.glow);
    } else {
        // blade arms
        drawLine(p, 13, 10, 18, 14 - (frame % 2), lt);
        drawLine(p, 18, 14 - (frame % 2), 19, 11, lt);
    }
    return outlinePixels(p, INK);
};

/** A flying Zángano: 22 by 16, wings up or down. */
export const drawFly = (frame: number, flash = false): TPixels => {
    const p = createPixels(22, 16);
    const sh = flash ? '#ffffff' : '#2de2e6';
    const up = frame % 2 === 0;
    const wing = flash ? '#ffffff' : 'rgba(200,250,255,0.75)';
    if (up) {
        fillEllipse(p, 8, 4, 6, 3, wing);
        fillEllipse(p, 13, 3, 5, 3, wing);
    } else {
        fillEllipse(p, 8, 11, 6, 2, wing);
        fillEllipse(p, 13, 12, 5, 2, wing);
    }
    fillEllipse(p, 5, 9, 4, 3, flash ? '#ffffff' : '#ff6ad5');
    fillEllipse(p, 4, 9, 2, 1, '#ffffff');
    fillEllipse(p, 12, 8, 5, 3, sh);
    fillRect(p, 10, 6, 4, 1, tone('#2de2e6', 1.5));
    fillCircle(p, 18, 8, 3, flash ? '#ffffff' : tone('#2de2e6', 0.6));
    setPixel(p, 19, 7, NEON.magenta);
    setPixel(p, 20, 7, NEON.magenta);
    return outlinePixels(p, INK);
};

/** A turret's dome, set into the ground: 26 by 16. */
export const drawTurretBase = (flash = false): TPixels => {
    const p = createPixels(26, 16);
    const m = flash ? '#ffffff' : '#3a3f5c';
    fillEllipse(p, 13, 11, 12, 10, m);
    fillEllipse(p, 11, 8, 7, 5, flash ? '#ffffff' : '#5a6084');
    fillRect(p, 1, 12, 24, 4, flash ? '#ffffff' : '#23263a');
    for (let x = 2; x < 24; x += 4) fillRect(p, x, 13, 2, 2, NEON.amber);
    fillCircle(p, 13, 9, 3, flash ? '#ffffff' : NEON.magenta);
    setPixel(p, 12, 8, '#ffffff');
    return outlinePixels(p, INK);
};
/** Its cannon, pointing right from its pivot on the left. */
export const drawTurretGun = (flash = false): TPixels => {
    const p = createPixels(18, 8);
    fillRect(p, 1, 2, 15, 4, flash ? '#ffffff' : '#8d99ae');
    fillRect(p, 1, 5, 15, 1, flash ? '#ffffff' : '#4a5068');
    fillRect(p, 13, 1, 4, 6, flash ? '#ffffff' : '#5a6084');
    setPixel(p, 16, 3, NEON.magenta);
    setPixel(p, 16, 4, NEON.magenta);
    return outlinePixels(p, INK);
};

/** The weapon capsule that flies by: shoot it and it drops a weapon. 22 by 14. */
export const drawCapsule = (frame: number): TPixels => {
    const p = createPixels(24, 14);
    const w = frame % 2 ? 2 : 0;
    poly(p, [[2, 3 + w], [8, 6], [8, 8], [1, 8 - w]], '#8d99ae');
    poly(p, [[22, 3 + w], [16, 6], [16, 8], [23, 8 - w]], '#8d99ae');
    fillEllipse(p, 12, 7, 6, 5, '#cfd6e6');
    fillEllipse(p, 12, 9, 6, 3, '#8d99ae');
    fillRect(p, 8, 6, 9, 2, NEON.amber);
    setPixel(p, 12, 3, frame % 2 ? '#ffffff' : NEON.magenta);
    return outlinePixels(p, INK);
};

export const WEAPONS = {
    rifle: { letter: 'R', name: 'Rifle', color: '#f6f7ff' },
    abanico: { letter: 'A', name: 'Abanico', color: '#ff6ad5' },
    laser: { letter: 'L', name: 'Láser', color: '#2de2e6' },
    metralla: { letter: 'M', name: 'Metralla', color: '#ffb84d' },
} as const;
export type TWeapon = keyof typeof WEAPONS;

/** The weapon badge it drops: a winged chip with its letter. */
export const drawBadge = (w: TWeapon): TPixels => {
    const c = WEAPONS[w].color;
    const p = createPixels(20, 14);
    poly(p, [[0, 4], [4, 6], [4, 9], [1, 10]], tone(c, 0.7));
    poly(p, [[19, 4], [15, 6], [15, 9], [18, 10]], tone(c, 0.7));
    fillRect(p, 4, 1, 12, 12, tone(c, 0.45));
    fillRect(p, 5, 2, 10, 10, c);
    fillRect(p, 5, 2, 10, 2, tone(c, 1.4));
    drawText(p, WEAPONS[w].letter, 10, 7, { color: INK, anchor: { x: 0.5, y: 0.5 } });
    return outlinePixels(p, INK);
};

// ---------- shots and effects ----------

/** A round shot: a white-hot core in a coloured ring. */
export const drawOrb = (r: number, color: string): TPixels => {
    const p = createPixels(r * 2 + 2, r * 2 + 2);
    fillCircle(p, r + 1, r + 1, r, color);
    fillCircle(p, r + 1, r + 1, Math.max(1, r - 1), tone(color, 1.5));
    fillCircle(p, r + 1, r + 1, Math.max(0, r - 2), '#ffffff');
    return p;
};
/** A long bolt, for the laser and the machine gun: pointing right. */
export const drawBolt = (w: number, h: number, color: string): TPixels => {
    const p = createPixels(w, h);
    fillEllipse(p, w / 2, h / 2, w / 2, h / 2, color);
    fillRect(p, 2, Math.floor(h / 2) - (h > 3 ? 1 : 0), w - 4, h > 3 ? 2 : 1, '#ffffff');
    return p;
};
/** A soft round glow, for additive halos. */
export const drawGlow = (r: number): TPixels => {
    const p = createPixels(r * 2, r * 2);
    for (let k = r; k > 0; k -= 1) {
        const t = 1 - k / r;
        fillCircle(p, r, r, k, `rgba(255,255,255,${(0.02 + t * t * 0.09).toFixed(3)})`);
    }
    return p;
};
/** A muzzle flash: a star of light, two shapes. */
export const drawFlash = (frame: number): TPixels => {
    const p = createPixels(16, 16);
    const c = 8;
    const l = frame ? 6 : 8;
    poly(p, [[c - l, c], [c, c - 2], [c + l, c], [c, c + 2]], NEON.amber);
    poly(p, [[c, c - l + 2], [c + 2, c], [c, c + l - 2], [c - 2, c]], NEON.amber);
    fillCircle(p, c, c, frame ? 3 : 4, '#fff3b0');
    fillCircle(p, c, c, 2, '#ffffff');
    return p;
};

/** An explosion in six frames: a white flash, a fireball, then rolling smoke. */
export const drawBoom = (frame: number, seed: number): TPixels => {
    const S = 48;
    const p = createPixels(S, S);
    const rng = createRng(seed * 31 + 7);
    const c = S / 2;
    const r = [8, 13, 17, 19, 20, 21][frame]!;
    const blobs = 9;
    for (let i = 0; i < blobs; i++) {
        const a = (i / blobs) * Math.PI * 2 + rng.next() * 0.5;
        const d = r * (0.35 + rng.next() * 0.4);
        const br = r * (0.35 + rng.next() * 0.25);
        const x = c + Math.cos(a) * d;
        const y = c + Math.sin(a) * d - frame * 1.2;
        if (frame === 0) fillCircle(p, x, y, br, '#fff3b0');
        else if (frame === 1) fillCircle(p, x, y, br, '#ff8a3d');
        else if (frame === 2) fillCircle(p, x, y, br, '#e0245e');
        else fillCircle(p, x, y, br * (1 - (frame - 3) * 0.22), frame === 3 ? '#4a2a5a' : frame === 4 ? 'rgba(60,40,80,0.8)' : 'rgba(60,40,80,0.45)');
    }
    if (frame === 0) fillCircle(p, c, c, r * 0.7, '#ffffff');
    if (frame === 1) {
        fillCircle(p, c, c, r * 0.6, '#ffd36b');
        fillCircle(p, c, c, r * 0.3, '#ffffff');
    }
    if (frame === 2) fillCircle(p, c, c - 2, r * 0.45, '#ff8a3d');
    if (frame === 3) fillCircle(p, c, c - 3, r * 0.3, '#ff3864');
    return p;
};

// ---------- bosses ----------

/** Boss 1: the Rhino Beetle, an armoured bio-tank. Faces left. 112 by 72. */
export const drawBeetle = (frame: number, flash = false, hurt = 0): TPixels => {
    const p = createPixels(112, 72);
    const sh = flash ? '#ffffff' : '#2b1b5a';
    const lt = flash ? '#ffffff' : '#6c4ad9';
    const trim = flash ? '#ffffff' : NEON.cyan;
    // legs
    const s = frame % 2 ? 4 : -4;
    for (const [hx, k] of [[30, 1], [56, -1], [82, 1]] as const) {
        const o = s * k;
        thick3(p, hx, 46, hx - 8 + o, 58, tone(sh, 0.7));
        thick3(p, hx - 8 + o, 58, hx - 4 + o, 70, tone(sh, 0.7));
        fillRect(p, hx - 7 + o, 68, 6, 3, trim);
    }
    // shell
    fillEllipse(p, 64, 32, 44, 24, sh);
    fillEllipse(p, 58, 24, 32, 13, lt);
    fillEllipse(p, 54, 21, 18, 6, flash ? '#ffffff' : tone('#6c4ad9', 1.4));
    drawLine(p, 64, 9, 64, 55, tone(sh, 0.6));
    for (let x = 28; x < 104; x += 12) setPixel(p, x, 46, trim);
    // the glowing core on its back: brighter as it breaks
    const core = flash ? '#ffffff' : hurt > 0.66 ? NEON.magenta : hurt > 0.33 ? NEON.amber : NEON.lime;
    fillCircle(p, 78, 22, 7, tone(core, 0.5));
    fillCircle(p, 78, 22, 5, core);
    fillCircle(p, 77, 21, 2, '#ffffff');
    // head and the great horn
    fillEllipse(p, 22, 38, 14, 12, sh);
    fillEllipse(p, 19, 34, 8, 5, lt);
    poly(p, [[14, 32], [2, 6], [6, 4], [24, 28]], flash ? '#ffffff' : '#cfd6e6');
    poly(p, [[8, 18], [6, 4], [2, 6]], trim);
    fillRect(p, 10, 40, 6, 3, flash ? '#ffffff' : NEON.magenta);
    setPixel(p, 10, 40, '#ffffff');
    // mandibles
    thick(p, 10, 46, 4, 50, lt);
    thick(p, 16, 48, 12, 54, lt);
    return outlinePixels(p, INK);
};

/** Boss 2: the Mantis Crane, hanging from a rail. Body without arms: 80 by 72. */
export const drawMantis = (flash = false, hurt = 0): TPixels => {
    const p = createPixels(80, 72);
    const sh = flash ? '#ffffff' : '#ff6b35';
    const dk = flash ? '#ffffff' : '#7a2a10';
    const metal = flash ? '#ffffff' : '#3a3f5c';
    // the trolley on the rail
    fillRect(p, 22, 0, 36, 8, metal);
    for (let x = 24; x < 58; x += 8) fillCircle(p, x + 3, 4, 3, flash ? '#ffffff' : '#8d99ae');
    fillRect(p, 37, 8, 6, 10, metal);
    // thorax and abdomen
    fillEllipse(p, 40, 30, 16, 14, sh);
    fillEllipse(p, 36, 26, 9, 6, flash ? '#ffffff' : tone('#ff6b35', 1.4));
    for (let k = 0; k < 4; k++) fillRect(p, 26 + k * 7, 40, 5, 2, dk);
    fillEllipse(p, 40, 54, 10, 12, flash ? '#ffffff' : '#c4421a');
    fillEllipse(p, 40, 56, 5, 7, flash ? '#ffffff' : hurt > 0.5 ? NEON.magenta : NEON.amber);
    // triangular head with two eyes
    poly(p, [[26, 16], [54, 16], [40, 2 + 18]], dk);
    fillEllipse(p, 31, 18, 5, 4, flash ? '#ffffff' : NEON.lime);
    fillEllipse(p, 49, 18, 5, 4, flash ? '#ffffff' : NEON.lime);
    setPixel(p, 30, 17, '#ffffff');
    setPixel(p, 48, 17, '#ffffff');
    return outlinePixels(p, INK);
};
/** One scythe arm, hanging down from its shoulder at the top. */
export const drawScythe = (flash = false): TPixels => {
    const p = createPixels(16, 44);
    const c = flash ? '#ffffff' : '#ff6b35';
    thick3(p, 7, 0, 7, 22, c);
    poly(p, [[5, 20], [10, 20], [14, 43], [11, 43]], flash ? '#ffffff' : '#cfd6e6');
    drawLine(p, 11, 26, 13, 42, '#ffffff');
    return outlinePixels(p, INK);
};

/** Boss 3: the Queen's head, coming out of the hive wall. Faces left. 128 by 112. */
export const drawQueen = (open: number, flash = false, hurt = 0): TPixels => {
    const p = createPixels(128, 112);
    const sh = flash ? '#ffffff' : '#4a1460';
    const lt = flash ? '#ffffff' : '#c13cff';
    // the crown of horns
    for (let k = 0; k < 5; k++) poly(p, [[40 + k * 18, 30], [48 + k * 16, 0 + (k % 2) * 8], [56 + k * 18, 30]], flash ? '#ffffff' : tone('#c13cff', 0.7));
    // the head
    fillEllipse(p, 74, 60, 54, 44, sh);
    fillEllipse(p, 64, 46, 34, 18, flash ? '#ffffff' : tone('#4a1460', 1.5));
    // veins glowing lime
    const vein = flash ? '#ffffff' : NEON.lime;
    drawLine(p, 90, 24, 104, 60, vein);
    drawLine(p, 104, 60, 96, 98, vein);
    drawLine(p, 80, 100, 110, 82, vein);
    // the eye: a lid that opens over a huge pupil
    fillEllipse(p, 46, 60, 26, 20, flash ? '#ffffff' : '#1a0526');
    if (open > 0) {
        const h = Math.max(2, Math.round(18 * open));
        fillEllipse(p, 46, 60, 24, h, flash ? '#ffffff' : '#f6f7ff');
        fillEllipse(p, 42, 60, 11, Math.min(h, 12), flash ? '#ffffff' : hurt > 0.5 ? NEON.magenta : NEON.lime);
        fillEllipse(p, 40, 60, 4, Math.min(h, 9), INK);
        if (h > 6) fillRect(p, 35, 55, 3, 3, '#ffffff');
    } else {
        drawLine(p, 22, 60, 70, 60, lt);
        drawLine(p, 24, 62, 68, 62, tone('#c13cff', 0.6));
    }
    // mandibles
    poly(p, [[30, 84], [12, 104], [22, 108], [44, 92]], lt);
    poly(p, [[56, 92], [48, 110], [60, 110], [70, 96]], lt);
    return outlinePixels(p, INK);
};

/** A larva the Queen spits: 14 by 10. */
export const drawLarva = (frame: number): TPixels => {
    const p = createPixels(14, 10);
    for (let k = 0; k < 4; k++) fillCircle(p, 3 + k * 3, 5 + ((k + frame) % 2), 3, k % 2 ? '#c13cff' : '#e48cff');
    setPixel(p, 12, 4, NEON.lime);
    return outlinePixels(p, INK);
};

// ---------- the story ----------

const head = (p: TPixels, skin: string) => {
    fillCircle(p, 20, 21, 11, tone(skin, 0.72));
    fillCircle(p, 19, 20, 10, skin);
    fillCircle(p, 16, 16, 3, tone(skin, 1.18));
};
const eyes = (p: TPixels, color = INK) => {
    fillRect(p, 15, 19, 3, 3, color);
    fillRect(p, 23, 19, 3, 3, color);
    setPixel(p, 15, 19, '#ffffff');
    setPixel(p, 23, 19, '#ffffff');
};

/** Itzel's face for the story panels: 40 by 40. */
export const drawItzelFace = (talking: boolean): TPixels => {
    const p = createPixels(40, 40);
    fillRect(p, 8, 30, 24, 10, VEST);
    fillRect(p, 26, 30, 6, 10, tone(VEST, 0.68));
    fillRect(p, 8, 33, 24, 1, tone(VEST, 0.5));
    // hair down her back
    fillEllipse(p, 18, 18, 13, 14, HAIR);
    fillRect(p, 6, 18, 6, 16, HAIR);
    head(p, SKIN);
    fillRect(p, 8, 9, 24, 5, BAND);
    fillRect(p, 8, 9, 24, 1, tone(BAND, 1.4));
    poly(p, [[8, 11], [1, 6], [2, 14]], BAND);
    poly(p, [[8, 12], [0, 16], [4, 19]], tone(BAND, 0.7));
    eyes(p);
    drawLine(p, 14, 17, 18, 17, HAIR);
    drawLine(p, 22, 17, 26, 17, HAIR);
    // a scar on the cheek
    drawLine(p, 26, 24, 28, 22, tone(SKIN, 0.6));
    fillRect(p, 17, 27, 6, talking ? 3 : 1, talking ? '#7a2a3a' : tone(SKIN, 0.55));
    return outlinePixels(p, INK);
};

/** Doña Tere at the radio, with her headset: 40 by 40. */
export const drawTereFace = (talking: boolean): TPixels => {
    const p = createPixels(40, 40);
    fillRect(p, 8, 30, 24, 10, '#6c4ad9');
    fillRect(p, 26, 30, 6, 10, tone('#6c4ad9', 0.68));
    // grey bun
    fillCircle(p, 20, 6, 6, '#c8c8d8');
    fillEllipse(p, 19, 14, 12, 8, '#c8c8d8');
    const skin = '#b97a55';
    head(p, skin);
    fillRect(p, 9, 11, 22, 3, '#c8c8d8');
    // the headset
    drawLine(p, 7, 14, 20, 5, '#2b2d42');
    drawLine(p, 20, 5, 32, 14, '#2b2d42');
    fillRect(p, 5, 16, 4, 7, '#2b2d42');
    fillRect(p, 31, 16, 4, 7, '#2b2d42');
    drawLine(p, 33, 22, 27, 28, '#2b2d42');
    fillCircle(p, 26, 28, 1, NEON.magenta);
    // glasses
    fillRect(p, 13, 18, 6, 5, '#2de2e6');
    fillRect(p, 21, 18, 6, 5, '#2de2e6');
    fillRect(p, 14, 19, 4, 3, '#ffffff');
    fillRect(p, 22, 19, 4, 3, '#ffffff');
    fillRect(p, 15, 20, 2, 2, INK);
    fillRect(p, 23, 20, 2, 2, INK);
    fillRect(p, 17, 27, 6, talking ? 3 : 1, talking ? '#5a1a2a' : tone(skin, 0.55));
    return outlinePixels(p, INK);
};

// ---------- the stages' scenery ----------

export type TStageLook = {
    sky: string[];
    far: string;
    farRim: string;
    mid: string;
    midGlow: string;
    rock: string;
    rockDeep: string;
    top: string;
    topLight: string;
    ledge: string;
    ledgeTop: string;
    pit: string;
    accent: string;
};

export const STAGE_LOOKS: TStageLook[] = [
    // the Mombacho cloud forest at night
    { sky: ['#0b0a24', '#1d1450', '#4b1d6e', '#c0306e'], far: '#2c1a6a', farRim: '#ff3c8e', mid: '#120c33', midGlow: NEON.lime, rock: '#1d2147', rockDeep: '#141633', top: '#3ddc97', topLight: '#a6ffcf', ledge: '#3a2a5e', ledgeTop: '#3ddc97', pit: NEON.cyan, accent: NEON.cyan },
    // the coffee factory at dusk
    { sky: ['#1a0b2e', '#5a1f4f', '#d4483b', '#ffb84d'], far: '#3a1838', farRim: '#ffb84d', mid: '#1e1028', midGlow: '#ff3864', rock: '#2b2d42', rockDeep: '#1d1e2e', top: '#8d99ae', topLight: '#dfe6f2', ledge: '#3a3f5c', ledgeTop: NEON.amber, pit: '#ff6b35', accent: NEON.amber },
    // inside the hive
    { sky: ['#07020f', '#1f0530', '#3d0a4f', '#5a0f5f'], far: '#2a0c3d', farRim: NEON.lime, mid: '#1a0628', midGlow: NEON.lime, rock: '#3a0f4a', rockDeep: '#26082f', top: '#c13cff', topLight: '#f0b0ff', ledge: '#5a1a6a', ledgeTop: NEON.lime, pit: NEON.lime, accent: NEON.lime },
];

/** The sky behind everything, with stars and a moon (or a sun, or nothing in the hive). */
export const drawSky = (stage: number, w: number, h: number): TPixels => {
    const look = STAGE_LOOKS[stage]!;
    const p = createPixels(w, h);
    fillGradient(p, { colors: look.sky, bands: 10, dither: true });
    const rng = createRng(77 + stage);
    if (stage === 0) {
        for (let i = 0; i < 90; i++) setPixel(p, rng.int(0, w - 1), rng.int(0, Math.floor(h * 0.6)), rng.next() < 0.2 ? '#ffffff' : 'rgba(220,220,255,0.6)');
        // a big pale moon
        fillCircle(p, w * 0.74, h * 0.26, 22, '#ffd6ec');
        fillCircle(p, w * 0.74 + 6, h * 0.26 - 3, 19, '#ffe9f5');
        fillCircle(p, w * 0.74 - 8, h * 0.26 + 6, 4, '#f5c0dc');
        fillCircle(p, w * 0.74 + 8, h * 0.26 + 9, 3, '#f5c0dc');
    } else if (stage === 1) {
        // a huge setting sun cut by bands, synthwave style
        const cx = w * 0.3;
        const cy = h * 0.62;
        for (let y = -36; y <= 36; y++) {
            const half = Math.sqrt(36 * 36 - y * y);
            fillRect(p, cx - half, cy + y, half * 2, 1, mix('#ffe08a', '#ff3864', (y + 36) / 72));
        }
        for (let k = 0; k < 6; k++) fillRect(p, cx - 40, cy + 6 + k * 6, 80, 1 + Math.floor(k / 2), '#d4483b');
    } else {
        // spores drifting in the dark
        for (let i = 0; i < 60; i++) setPixel(p, rng.int(0, w - 1), rng.int(0, h - 1), rng.next() < 0.3 ? NEON.lime : 'rgba(184,243,93,0.4)');
    }
    return p;
};

/** The far layer: a volcano range, smokestacks or the hive's honeycomb. Tiles across. */
export const drawFar = (stage: number, w: number, h: number): TPixels => {
    const look = STAGE_LOOKS[stage]!;
    const p = createPixels(w, h);
    const rng = createRng(300 + stage);
    if (stage === 0) {
        // two volcano cones with a rim light, and mist
        const cone = (cx: number, top: number, half: number) => {
            poly(p, [[cx - half, h], [cx - 14, top], [cx + 14, top], [cx + half, h]], look.far);
            drawLine(p, cx - half, h, cx - 14, top, look.farRim);
            fillRect(p, cx - 14, top, 28, 1, look.farRim);
        };
        cone(w * 0.3, h * 0.18, 150);
        cone(w * 0.82, h * 0.42, 110);
        for (let y = Math.floor(h * 0.7); y < h; y += 3) fillRect(p, 0, y, w, 1, 'rgba(255,120,200,0.07)');
    } else if (stage === 1) {
        // a skyline of chimneys and silos
        let x = 0;
        while (x < w) {
            const bw = rng.int(18, 46);
            const bh = rng.int(30, Math.floor(h * 0.8));
            fillRect(p, x, h - bh, bw, bh, look.far);
            if (rng.next() < 0.5) {
                const cx = x + rng.int(2, bw - 8);
                const ch = rng.int(20, 50);
                fillRect(p, cx, h - bh - ch, 6, ch, look.far);
                fillRect(p, cx - 1, h - bh - ch, 8, 2, look.farRim);
            }
            for (let k = 0; k < 4; k++) if (rng.next() < 0.6) setPixel(p, x + rng.int(2, bw - 2), h - rng.int(4, bh - 2), look.farRim);
            x += bw + rng.int(0, 10);
        }
    } else {
        // honeycomb wall
        const r = 12;
        for (let row = 0; row * r * 1.5 < h + r; row++)
            for (let col = -1; col * r * 1.75 < w + r; col++) {
                const cx = col * r * 1.75 + (row % 2) * r * 0.875;
                const cy = row * r * 1.5;
                const hex = [0, 1, 2, 3, 4, 5].map((k) => [cx + Math.cos((k * Math.PI) / 3 + Math.PI / 6) * r, cy + Math.sin((k * Math.PI) / 3 + Math.PI / 6) * r]);
                poly(p, hex, look.far);
                const inner = hex.map(([x, y]) => [cx + (x! - cx) * 0.7, cy + (y! - cy) * 0.7]);
                poly(p, inner, rng.next() < 0.12 ? 'rgba(184,243,93,0.35)' : tone(look.far, 0.7));
            }
    }
    return p;
};

/** The near layer: jungle canopy, girders or stalactites. Tiles across. */
export const drawMid = (stage: number, w: number, h: number): TPixels => {
    const look = STAGE_LOOKS[stage]!;
    const p = createPixels(w, h);
    const rng = createRng(600 + stage);
    if (stage === 0) {
        for (let x = 0; x < w; x += rng.int(26, 44)) {
            const th = rng.int(50, h - 10);
            fillRect(p, x + 6, h - th, 4, th, look.mid);
            // palm fronds
            for (let k = 0; k < 6; k++) {
                const a = -Math.PI / 2 + (k - 2.5) * 0.55;
                thick(p, x + 8, h - th, x + 8 + Math.cos(a) * 20, h - th + Math.sin(a) * 10 + 8, look.mid);
            }
            fillEllipse(p, x + 8, h - th + 2, 14, 6, look.mid);
        }
        fillRect(p, 0, h - 20, w, 20, look.mid);
        // fireflies
        for (let i = 0; i < 26; i++) setPixel(p, rng.int(0, w - 1), rng.int(10, h - 4), rng.next() < 0.5 ? look.midGlow : 'rgba(184,243,93,0.5)');
    } else if (stage === 1) {
        // truss girders and pipes with warning lights
        fillRect(p, 0, 18, w, 4, look.mid);
        fillRect(p, 0, 40, w, 3, look.mid);
        for (let x = 0; x < w; x += 16) {
            drawLine(p, x, 22, x + 16, 40, look.mid);
            drawLine(p, x + 16, 22, x, 40, look.mid);
        }
        for (let x = 0; x < w; x += rng.int(50, 90)) {
            fillRect(p, x, 43, 8, h - 43, look.mid);
            setPixel(p, x + 3, 50, look.midGlow);
            setPixel(p, x + 4, 50, look.midGlow);
        }
        fillRect(p, 0, h - 26, w, 6, look.mid);
        fillRect(p, 0, h - 14, w, 14, look.mid);
    } else {
        // dripping stalactites and organic columns
        for (let x = 0; x < w; x += rng.int(14, 30)) {
            const l = rng.int(14, 60);
            poly(p, [[x, 0], [x + 12, 0], [x + 6, l]], look.mid);
            if (rng.next() < 0.4) setPixel(p, x + 6, l + 3, look.midGlow);
        }
        for (let x = 20; x < w; x += rng.int(60, 110)) {
            fillRect(p, x, 0, 10, h, look.mid);
            fillEllipse(p, x + 5, h - 6, 14, 8, look.mid);
        }
        fillRect(p, 0, h - 14, w, 14, look.mid);
    }
    return p;
};

/** A 16 by 16 piece of the ground's face, so chunks can be painted from it. */
export const groundColor = (stage: number, x: number, y: number, depth: number) => {
    const look = STAGE_LOOKS[stage]!;
    const n = ((x * 73856093) ^ (y * 19349663)) >>> 0;
    const d = (n % 97) / 97;
    if (stage === 1) {
        // riveted steel plates
        if (y % 16 === 0 || x % 32 === 0) return look.rockDeep;
        if ((x % 32 === 3 || x % 32 === 28) && y % 16 === 3) return look.top;
        return depth > 40 ? look.rockDeep : look.rock;
    }
    if (stage === 2) {
        // organic flesh with veins
        const v = Math.sin(x * 0.18 + Math.sin(y * 0.11) * 2.5) + Math.sin(y * 0.2 + x * 0.05);
        if (Math.abs(v) < 0.08) return look.top;
        return d < 0.12 ? look.rockDeep : depth > 40 ? tone(look.rock, 0.8) : look.rock;
    }
    // stone with moss specks
    if (d < 0.08) return look.rockDeep;
    if (d > 0.97 && depth < 30) return tone(look.top, 0.6);
    return depth > 40 ? look.rockDeep : look.rock;
};
