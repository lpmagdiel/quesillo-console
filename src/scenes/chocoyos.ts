// CHOCOYOS EN FILA: a game in the snake genre, original to this console. The Masaya volcano coughed
// in the night and the wind scattered the chocoyitos (baby Pacific parakeets) all over the valley.
// Chela flies over the fields and each one she passes joins the line behind her. With enough of
// them the nest opens; she has to lead the whole line home without crashing into anything, or
// into her own flock. Five stages from the lagoon to the Santiago crater, plus a free flight.
import { createScene, createSprite, createText, getColor, useActions, useKeyboard, useScene, useSound, useUpdate } from 'nacatamalon';
import type { TColor, TSprite, TText, TTexture } from 'nacatamalon';
import { bloom, usePostProcess } from 'nacatamalon/effects';
import { createPixelTexture } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { MOBILE } from '../layout';
import { MENU_PAD, SCREEN_H, SCREEN_W } from '../screen';
import {
    CELL, COLORS, FRUITS, LOOKS, T, buildLayout, drawBird, drawChela, drawCloud, drawDot, drawFeather, drawField, drawFruit, drawGlow, drawHawk, drawLapa, drawNest, drawPlume, drawReticle, drawRing, drawShadow, drawSpark, drawVent, drawWaiting,
} from '../arcade/chocoyo-art';
import type { TFruit, TLayout, TMood } from '../arcade/chocoyo-art';
import { SFX, decay, sound, sweep } from '../arcade/synth';
import { useArcadeInput } from '../arcade/input';
import type { TDir } from '../arcade/input';
import { arcadeStore } from '../arcade/store';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';
import { CHOCOYOS_THEME, composeSong } from '../music';

const W = SCREEN_W;
const TOP = -MENU_PAD;
const C = CELL;
const HUD_H = 15;
const COLS = 30;
const ROWS = Math.floor((SCREEN_H - HUD_H - 8) / C);
const FX = Math.round((W - COLS * C) / 2);
const FY = TOP + HUD_H + Math.floor((SCREEN_H - HUD_H - ROWS * C) / 2);
const STAGES = 5;
const NEED = [6, 8, 10, 12, 14];
const TICK = [0.16, 0.15, 0.14, 0.135, 0.13];
const TAU = Math.PI * 2;
const DIRS: Record<TDir, { x: number; y: number }> = { left: { x: -1, y: 0 }, right: { x: 1, y: 0 }, up: { x: 0, y: -1 }, down: { x: 0, y: 1 } };
const OPPOSITE: Record<TDir, TDir> = { left: 'right', right: 'left', up: 'down', down: 'up' };
const ANGLE: Record<TDir, number> = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 };
const MAX_SEG = 180;

// test params: ?juego=chocoyos&etapa=3 starts there, &libre the free flight, &auto flies by
// itself, &dios never crashes
const QUERY = new URLSearchParams(location.search);
const FIRST_STAGE = Math.min(STAGES, Math.max(0, Math.floor(Number(QUERY.get('etapa')) || 0)));
const AUTO = QUERY.has('auto');
const GOD = QUERY.has('dios');
const START_LIBRE = QUERY.has('libre');

const cx = (x: number) => FX + x * C + C / 2;
const cy = (y: number) => FY + y * C + C / 2;

type TWho = 'lapa' | 'chela';
type TPanel = [TWho, string];

const help = MOBILE ? 'Girá con la cruceta o el joystick, y dejá apretado A para volar más rápido.' : 'Girá con las flechas, y dejá apretado Espacio para volar más rápido.';
const STORY: TPanel[][] = [
    [
        ['lapa', '¡Chela, despertate! Anoche el volcán Masaya tosió tan fuerte que el ventarrón regó a los chocoyitos por todo el valle.'],
        ['chela', '¿A todos? ¡Si apenas están aprendiendo a volar! Solitos se van a perder.'],
        ['lapa', 'Por eso vos los vas a juntar. Pasá volando junto a cada uno y se te pega atrás, en fila.'],
        ['lapa', 'Cuando tengás los suficientes se abre el nido. No choqués con nada... ¡ni con tu propia fila! ' + help],
    ],
    [['lapa', 'Unos cayeron en los viveros de Catarina. Volá entre las macetas... ¡y no me quebrés ninguna!']],
    [
        ['lapa', 'Otros andan por el mercado de Masaya. Cuidado con el gavilán: si ves su sombra en el suelo, ¡apartate!'],
        ['chela', 'Y si me agarra la fila, los chocoyitos se me riegan otra vez. ¡Ni lo mande Dios!'],
    ],
    [['lapa', 'Ya vamos subiendo al volcán. Esas nubes amarillas son puro azufre: no te metás en ellas.']],
    [
        ['lapa', 'El nido está en el mero cráter Santiago, como siempre. Las fumarolas soplan a cada rato: esperá tu momento.'],
        ['chela', '¡Vamos, chocoyitos, que ya casi llegamos a casa!'],
    ],
];
const ENDING: TPanel[] = [
    ['lapa', '¡Todos en casa, sanos y salvos! Y mirá: hasta el volcán dejó de toser.'],
    ['chela', 'Mañana les enseño a volar en fila sin que nadie se pierda. ¡Palabra de chocoyo!'],
];
const LINES = {
    crash: ['¡Auch!', '¡Púchica!', '¡Ay, mis plumas!', '¡Ideay!'],
    cut: ['¡El gavilán!', '¡Se me regaron!', '¡Volvé, chavalo!'],
    gas: ['¡Cof, cof!', '¡Qué azufre!'],
    hot: ['¡Quema!', '¡Uy, la fumarola!'],
};

const SOUNDS = {
    pio: () =>
        sound(
            { len: 0.07, freq: sweep(1900, 2900, 0.6), wave: 'sine', env: decay(0.8), vol: 0.22 },
            { len: 0.16, freq: (t) => (t < 0.5 ? 0 : 2300 + 900 * (t - 0.5) * 2), wave: 'sine', env: (t) => (t < 0.5 ? 0 : Math.pow(1 - (t - 0.5) * 2, 0.8)), vol: 0.2 },
        ),
    pioAlto: () =>
        sound(
            { len: 0.06, freq: sweep(2600, 3600, 0.6), wave: 'sine', env: decay(0.8), vol: 0.2 },
            { len: 0.14, freq: (t) => (t < 0.45 ? 0 : 3000 + 1000 * t), wave: 'sine', env: (t) => (t < 0.45 ? 0 : Math.pow(1 - t, 0.7)), vol: 0.18 },
        ),
    fruta: () =>
        sound(
            ...[0, 7, 12, 19].map((k, i) => ({
                len: 0.045 * (i + 1) + 0.12,
                freq: (t: number) => (t * (0.045 * (i + 1) + 0.12) < 0.045 * i ? 0 : 880 * Math.pow(2, k / 12)),
                duty: 0.25 as const,
                env: (t: number) => (t * (0.045 * (i + 1) + 0.12) < 0.045 * i ? 0 : Math.pow(1 - t, 0.9)),
                vol: 0.12,
            })),
        ),
    giro: () => sound({ len: 0.03, freq: () => 1400, duty: 0.125, env: decay(3), vol: 0.06 }),
    turbo: () => sound({ len: 0.3, noise: () => 1, noiseTone: (t) => 0.12 + t * 0.3, env: (t) => Math.sin(t * Math.PI), vol: 0.2 }),
    choque: () =>
        sound(
            { len: 0.25, freq: sweep(260, 60), wave: 'sine', env: decay(1.2), vol: 0.55 },
            { len: 0.2, noise: () => 1, noiseTone: (t) => 0.6 - t * 0.5, env: decay(1.5), vol: 0.35 },
            { len: 0.5, freq: (t) => 1500 * Math.pow(0.35, t) + Math.sin(t * 120) * 90, wave: 'tri', env: decay(1), vol: 0.14 },
        ),
    chillido: () =>
        sound(
            { len: 0.75, freq: (t) => 2600 - 1300 * t + Math.sin(t * 110) * 160, wave: 'saw', env: (t) => Math.min(1, t * 12) * Math.pow(1 - t, 1.3), vol: 0.1 },
            { len: 0.75, freq: (t) => 1300 - 650 * t + Math.sin(t * 110) * 80, wave: 'sine', env: (t) => Math.min(1, t * 12) * Math.pow(1 - t, 1.3), vol: 0.14 },
        ),
    picada: () => sound({ len: 0.28, noise: () => 1, noiseTone: (t) => 0.1 + t * 0.6, env: (t) => t * t, vol: 0.32 }),
    garra: () =>
        sound(
            { len: 0.12, noise: () => 1, noiseTone: () => 0.7, env: decay(2), vol: 0.3 },
            { len: 0.2, freq: sweep(500, 140), duty: 0.25, env: decay(1.3), vol: 0.14 },
        ),
    nido: () =>
        sound(
            ...[0, 4, 7, 11, 14].map((k, i) => ({
                len: 0.07 * (i + 1) + 0.35,
                freq: (t: number) => (t * (0.07 * (i + 1) + 0.35) < 0.07 * i ? 0 : 784 * Math.pow(2, k / 12)),
                wave: 'sine' as const,
                env: (t: number) => (t * (0.07 * (i + 1) + 0.35) < 0.07 * i ? 0 : Math.pow(1 - t, 0.7)),
                vol: 0.13,
            })),
        ),
    soplo: () =>
        sound(
            { len: 1.1, noise: () => 1, noiseTone: (t) => 0.08 + Math.sin(t * Math.PI) * 0.25, env: (t) => Math.min(1, t * 10) * Math.pow(1 - t, 0.8), vol: 0.3 },
            { len: 0.5, freq: sweep(90, 40), wave: 'sine', env: decay(1), vol: 0.3 },
        ),
    burbuja: () => sound({ len: 0.08, freq: sweep(200, 420), wave: 'sine', env: decay(1.5), vol: 0.18 }),
    blip: () => sound({ len: 0.05, freq: () => 880, duty: 0.25, env: decay(2), vol: 0.12 }),
    go: () => sound({ len: 0.18, freq: () => 1320, duty: 0.25, env: decay(1.2), vol: 0.14 }),
    clear: SFX.clear,
    over: SFX.death,
};

type TState = 'title' | 'story' | 'ready' | 'play' | 'crash' | 'nest' | 'tally' | 'over' | 'ending';
type TCell = { x: number; y: number };
type TPart = { s: TSprite; on: boolean; x: number; y: number; vx: number; vy: number; g: number; drag: number; life: number; max: number; spin: number; color: string; grow: number; scale: number };
type TPop = { label: TText; on: boolean; life: number; x: number; y: number };

export const Chocoyos = () => {
    usePostProcess(bloom({ threshold: 0.78, intensity: 0.65, radius: 6 }));
    useScreenLook();
    useScreenOffset(MENU_PAD);
    const actions = useActions();
    const keys = useKeyboard();
    const scene = useScene();
    const input = useArcadeInput();
    const music = useBackgroundMusic(composeSong(CHOCOYOS_THEME, 31));
    const snd = Object.fromEntries(Object.entries(SOUNDS).map(([k, f]) => [k, useSound(f(), { volume: 0.9 })])) as Record<keyof typeof SOUNDS, ReturnType<typeof useSound>>;
    const sfx = (name: keyof typeof SOUNDS) => snd[name].play();

    // ---------- the stages and every texture (they can't be made from an update) ----------
    const layouts: TLayout[] = LOOKS.map((_, i) => buildLayout(i, COLS, ROWS));
    const tx = (p: TPixels, key: string) => createPixelTexture(p, { key: 'ch-' + key });
    const FRUIT_KINDS = Object.keys(FRUITS) as TFruit[];
    const tex = {
        field: LOOKS.map((l, i) => tx(drawField(l, layouts[i]!, W, SCREEN_H, FX, FY - TOP, COLS, ROWS, 100 + i), 'field' + i)),
        chela: [0, 1, 2].map((f) => tx(drawBird('chela', f), 'chela' + f)),
        chick: [0, 1, 2].map((f) => tx(drawBird('chick', f), 'chick' + f)),
        waiting: tx(drawWaiting(), 'waiting'),
        shadow: tx(drawShadow(14, 8), 'shadow'),
        shadowBig: tx(drawShadow(30, 14), 'shadowBig'),
        fruit: Object.fromEntries(FRUIT_KINDS.map((k) => [k, tx(drawFruit(k), 'fruit-' + k)])) as Record<TFruit, TTexture>,
        glow: tx(drawGlow(16), 'glow'),
        ring: tx(drawRing(12), 'ring'),
        spark: tx(drawSpark(), 'spark'),
        feather: tx(drawFeather(), 'feather'),
        dot: tx(drawDot(2), 'dot'),
        cloud: [0, 1, 2].map((i) => tx(drawCloud(17, 40 + i), 'cloud' + i)),
        reticle: tx(drawReticle(), 'reticle'),
        hawk: [0, 1].map((f) => tx(drawHawk(f), 'hawk' + f)),
        vent: [false, true].map((h) => tx(drawVent(h), 'vent' + h)),
        nest: [false, true].map((o) => tx(drawNest(o), 'nest' + o)),
        plume: tx(drawPlume(), 'plume'),
        lapa: Object.fromEntries((['habla', 'feliz'] as TMood[]).map((m) => [m, [false, true].map((b) => tx(drawLapa(m, b), 'lapa' + m + b))])) as Record<TMood, TTexture[]>,
        chelaFace: Object.fromEntries((['habla', 'feliz'] as TMood[]).map((m) => [m, [false, true].map((b) => tx(drawChela(m, b), 'chelaf' + m + b))])) as Record<TMood, TTexture[]>,
    };

    const colors = new Map<string, TColor>();
    const col = (c: string) => {
        let v = colors.get(c);
        if (!v) colors.set(c, (v = getColor(c)));
        return v;
    };
    const tint = (s: TSprite | TText, c: string, a = 1) => {
        const v = col(c);
        s.tint.r = v.r;
        s.tint.g = v.g;
        s.tint.b = v.b;
        s.tint.a = a * v.a;
    };
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;

    // ---------- the field ----------
    const field = createSprite({ texture: tex.field[0]!, anchor: { x: 0, y: 0 }, transform: { y: TOP }, zIndex: -50 });
    const nestGlow = createSprite({ texture: tex.glow, blend: 'additive', zIndex: -9, visible: false, transform: { scaleX: 1.6, scaleY: 1.6 } });
    const nest = createSprite({ texture: tex.nest[0]!, zIndex: -8, visible: false });
    const vents = Array.from({ length: 8 }, () => ({
        s: createSprite({ texture: tex.vent[0]!, zIndex: -7, visible: false }),
        plume: createSprite({ texture: tex.plume, zIndex: 31, visible: false }),
        x: 0,
        y: 0,
        phase: 0,
        state: 'idle' as 'idle' | 'warn' | 'erupt',
        bubbleT: 0,
    }));

    // ---------- the flock ----------
    const shadows = Array.from({ length: MAX_SEG }, () => createSprite({ texture: tex.shadow, zIndex: 4, visible: false }));
    const birds = Array.from({ length: MAX_SEG }, (_, i) => createSprite({ texture: tex.chick[0]!, zIndex: i === 0 ? 12 : 10, visible: false }));
    const headGlow = createSprite({ texture: tex.glow, blend: 'additive', zIndex: 11, visible: false, transform: { scaleX: 1.3, scaleY: 1.3 } });
    let seg: TCell[] = [];
    let prev: TCell[] = [];
    let angs: number[] = [];
    let dir: TDir = 'right';
    let queue: TDir[] = [];
    let grow = 0;
    let headIn = true;

    // ---------- the chocoyitos waiting, and the fruit ----------
    const waiting = Array.from({ length: 30 }, () => ({
        s: createSprite({ texture: tex.waiting, zIndex: 2, visible: false }),
        glow: createSprite({ texture: tex.glow, blend: 'additive', zIndex: 1, visible: false, tint: 'rgba(126,240,168,0.5)' }),
        sh: createSprite({ texture: tex.shadow, zIndex: 1, visible: false }),
        on: false,
        x: 0,
        y: 0,
        t: 0,
    }));
    const fruit = {
        s: createSprite({ texture: tex.fruit.mango, zIndex: 2, visible: false }),
        glow: createSprite({ texture: tex.glow, blend: 'additive', zIndex: 1, visible: false }),
        on: false,
        kind: 'mango' as TFruit,
        x: 0,
        y: 0,
        life: 0,
        wait: 8,
    };

    // ---------- the hazards ----------
    const clouds = [0, 1, 2].map((i) => ({ s: createSprite({ texture: tex.cloud[i]!, zIndex: 30, visible: false }), x: 0, y: 0, vx: 0, vy: 0, on: false }));
    const hawk = {
        s: createSprite({ texture: tex.hawk[0]!, zIndex: 40, visible: false }),
        shadow: createSprite({ texture: tex.shadowBig, zIndex: 6, visible: false }),
        reticle: createSprite({ texture: tex.reticle, zIndex: 35, visible: false }),
        phase: 'off' as 'off' | 'aim' | 'dive' | 'leave',
        t: 0,
        wait: 6,
        x: 0,
        y: 0,
    };

    // ---------- effects ----------
    const parts: TPart[] = Array.from({ length: 200 }, () => ({
        s: createSprite({ texture: tex.dot, zIndex: 45, visible: false }),
        on: false, x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 0, max: 1, spin: 0, color: '#ffffff', grow: 0, scale: 1,
    }));
    const part = (texture: TTexture, x: number, y: number, vx: number, vy: number, o: { g?: number; drag?: number; life?: number; color?: string; add?: boolean; z?: number; spin?: number; scale?: number; grow?: number } = {}) => {
        const p = parts.find((q) => !q.on);
        if (!p) return;
        Object.assign(p, { on: true, x, y, vx, vy, g: o.g ?? 0, drag: o.drag ?? 0, life: o.life ?? 0.8, max: o.life ?? 0.8, spin: o.spin ?? 0, color: o.color ?? '#ffffff', grow: o.grow ?? 0, scale: o.scale ?? 1 });
        p.s.texture = texture;
        p.s.blend = o.add ? 'additive' : 'alpha';
        p.s.zIndex = o.z ?? 45;
        p.s.transform.rotation = Math.random() * TAU;
        p.s.transform.scaleX = p.s.transform.scaleY = p.scale;
        p.s.visible = true;
        tint(p.s, p.color);
    };
    const feathers = (x: number, y: number, n: number, colorsList = ['#46d66a', '#8af59a', '#1f8a3e', '#ffffff']) => {
        for (let i = 0; i < n; i++) {
            const a = rnd(0, TAU);
            const v = rnd(30, 110);
            part(tex.feather, x, y, Math.cos(a) * v, Math.sin(a) * v, { g: 40, drag: 2.2, life: rnd(0.8, 1.4), color: pick(colorsList), spin: rnd(-6, 6) });
        }
    };
    const sparkle = (x: number, y: number, color: string, n = 8) => {
        for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + rnd(-0.2, 0.2);
            part(tex.spark, x, y, Math.cos(a) * 70, Math.sin(a) * 70, { drag: 5, life: 0.45, add: true, color });
        }
        part(tex.glow, x, y, 0, 0, { life: 0.35, add: true, color, scale: 1, grow: 3 });
    };
    const rings = Array.from({ length: 8 }, () => ({ s: createSprite({ texture: tex.ring, blend: 'additive', zIndex: 44, visible: false }), on: false, life: 0, max: 0.3, size: 1 }));
    const ring = (x: number, y: number, size: number, color: string, life = 0.35) => {
        const r = rings.find((q) => !q.on);
        if (!r) return;
        Object.assign(r, { on: true, life, max: life, size });
        r.s.transform.x = x;
        r.s.transform.y = y;
        r.s.visible = true;
        tint(r.s, color);
    };
    const pops: TPop[] = Array.from({ length: 10 }, () => ({ label: createText({ text: '', anchor: { x: 0.5, y: 0.5 }, tint: '#ffffff', zIndex: 62, visible: false }), on: false, life: 0, x: 0, y: 0 }));
    const pop = (x: number, y: number, text: string, color: string) => {
        const p = pops.find((q) => !q.on) ?? pops[0]!;
        Object.assign(p, { on: true, life: 1, x: Math.max(30, Math.min(W - 30, x)), y });
        p.label.text = text;
        tint(p.label, color);
        p.label.visible = true;
    };
    const flash = createSprite({ width: W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(255,255,255,0)', zIndex: 70 });
    let flashT = 0;
    let flashColor = '#ffffff';
    let shake = 0;

    // ---------- HUD ----------
    const hudY = TOP + 2;
    createSprite({ width: W, height: HUD_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(10,14,24,0.72)', zIndex: 58 });
    createSprite({ width: W, height: 1, anchor: { x: 0, y: 0 }, transform: { y: TOP + HUD_H - 1 }, tint: 'rgba(255,93,162,0.55)', zIndex: 59 });
    const lifeIcons = [0, 1, 2].map((i) => createSprite({ texture: tex.chela[0]!, transform: { x: 12 + i * 15, y: hudY + 5, scaleX: 0.7, scaleY: 0.7, rotation: -Math.PI / 2 }, zIndex: 60 }));
    const stageText = createText({ text: '', anchor: { x: 0, y: 0 }, transform: { x: 52, y: hudY + 2 }, tint: COLORS.mint, zIndex: 60 });
    const chickIcon = createSprite({ texture: tex.waiting, transform: { x: 160, y: hudY + 5, scaleX: 0.8, scaleY: 0.8 }, zIndex: 60 });
    const countText = createText({ text: '', anchor: { x: 0, y: 0 }, transform: { x: 169, y: hudY + 2 }, tint: '#ffffff', zIndex: 60 });
    const barBack = createSprite({ width: 64, height: 4, anchor: { x: 0, y: 0 }, transform: { x: 212, y: hudY + 4 }, tint: '#2a3040', zIndex: 60 });
    const bar = createSprite({ width: 64, height: 4, anchor: { x: 0, y: 0 }, transform: { x: 212, y: hudY + 4 }, tint: COLORS.mint, zIndex: 61 });
    const scoreText = createText({ text: '0', anchor: { x: 1, y: 0 }, transform: { x: W - 8, y: hudY + 2 }, tint: COLORS.gold, zIndex: 60 });
    const turboText = createText({ text: '»', anchor: { x: 0.5, y: 0 }, transform: { x: 292, y: hudY + 2 }, tint: COLORS.sky, zIndex: 60, visible: false });

    // ---------- overlays ----------
    const banner = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: FY + (ROWS * C) / 2 - 12 }, tint: '#ffffff', zIndex: 66, visible: false });
    const bannerShadow = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2 + 2, y: FY + (ROWS * C) / 2 - 10 }, tint: COLORS.ink, zIndex: 65, visible: false });
    const banner2 = createText({ text: '', anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: FY + (ROWS * C) / 2 + 8 }, tint: COLORS.cream, zIndex: 66, visible: false });
    const banner2Shadow = createText({ text: '', anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2 + 1, y: FY + (ROWS * C) / 2 + 9 }, tint: COLORS.ink, zIndex: 65, visible: false });
    let bannerT = 0;
    const showBanner = (a: string, b: string, color: string, time = 1.6) => {
        banner.text = bannerShadow.text = a;
        banner2.text = banner2Shadow.text = b;
        tint(banner, color);
        bannerT = time;
    };

    const shade = createSprite({ width: W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(8,12,24,0.66)', zIndex: 80, visible: false });
    const big = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 34 }, tint: COLORS.gold, zIndex: 84 });
    const sub = createText({ text: '', style: { maxWidth: 330, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 62 }, tint: COLORS.cream, zIndex: 84, font: 'nacatamalon:thin' });
    const info = createText({ text: '', style: { maxWidth: 330, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 104 }, tint: '#ffd9a0', zIndex: 84, font: 'nacatamalon:thin' });
    const prompt = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 172 }, tint: '#ffffff', zIndex: 84 });
    const prompt2 = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 190 }, tint: '#b8c8e8', zIndex: 84, font: 'nacatamalon:thin' });
    const menuLines = [0, 1].map((i) => createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 0 }, tint: '#ffffff', zIndex: 92, visible: false }));

    // the title: the flock flying loops behind it
    const titleShadow = createText({ text: 'CHOCOYOS', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 + 2, y: 24 }, tint: '#0c3320', zIndex: 91 });
    const titleText = createText({ text: 'CHOCOYOS', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 22 }, tint: COLORS.green, zIndex: 92 });
    const titleSub = createText({ text: 'en  fila', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 52 }, tint: COLORS.pink, zIndex: 92 });
    const titleRec = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 150 }, tint: '#ffe9a0', zIndex: 92, font: 'nacatamalon:thin' });
    const titleBits: (TSprite | TText)[] = [titleShadow, titleText, titleSub, titleRec];

    // the story box
    const SB_Y = FY + ROWS * C - 66;
    const storyBox = createSprite({ width: W - 16, height: 60, anchor: { x: 0, y: 0 }, transform: { x: 8, y: SB_Y }, tint: 'rgba(12,18,32,0.93)', zIndex: 85, visible: false });
    const storyEdge = createSprite({ width: W - 16, height: 2, anchor: { x: 0, y: 0 }, transform: { x: 8, y: SB_Y }, tint: COLORS.pink, zIndex: 86, visible: false });
    const storyFaceBack = createSprite({ width: 70, height: 70, transform: { x: 46, y: SB_Y - 30 }, tint: 'rgba(12,18,32,0.93)', zIndex: 85, visible: false });
    const storyFace = createSprite({ texture: tex.lapa.habla[0]!, transform: { x: 46, y: SB_Y - 30, scaleX: 2, scaleY: 2 }, zIndex: 86, visible: false });
    const storyWho = createText({ text: '', transform: { x: 90, y: SB_Y + 7 }, tint: COLORS.pink, zIndex: 86, visible: false });
    const storySays = createText({ text: '', style: { maxWidth: W - 110 }, transform: { x: 90, y: SB_Y + 21 }, tint: COLORS.cream, zIndex: 86, font: 'nacatamalon:thin', visible: false });
    const storyMore = createText({ text: '▼', transform: { x: W - 22, y: SB_Y + 46 }, tint: COLORS.mint, zIndex: 86, font: 'nacatamalon:thin', visible: false });
    const storyBits = [storyBox, storyEdge, storyFaceBack, storyFace, storyWho, storySays, storyMore];

    // ---------- the game ----------
    const st = arcadeStore.state;
    let state: TState = 'title';
    let stateTime = 0;
    let paused = false;
    let pauseSel = 0;
    let titleSel = START_LIBRE ? 1 : 0;
    let libre = false;
    let stage = 0;
    let lives = 3;
    let score = 0;
    let tickAcc = 0;
    let tickLen = TICK[0]!;
    let turbo = false;
    let nestOpen = false;
    let panels: TPanel[] = [];
    let panel = 0;
    let typed = 0;
    let afterStory: 'ready' | 'ending' = 'ready';
    let crashT = 0;
    let tally: string[] = [];
    let best = 0;
    let t = 0;

    const layout = () => layouts[libre ? 5 : stage]!;
    const need = () => (libre ? Infinity : NEED[stage]!);
    const count = () => seg.length - 1 + grow;
    const cellAt = (x: number, y: number) => (x < 0 || y < 0 || x >= COLS || y >= ROWS ? T.roca : layout().cells[y * COLS + x]!);

    const saveRecord = () => {
        if (score > st.chocoyos || (!libre && stage > st.chocoyosEtapa) || (libre && best > st.chocoyosLibre))
            arcadeStore.set((s) => {
                s.chocoyos = Math.max(s.chocoyos, score);
                if (!libre) s.chocoyosEtapa = Math.max(s.chocoyosEtapa, stage);
                else s.chocoyosLibre = Math.max(s.chocoyosLibre, best);
            });
    };

    const occupied = (x: number, y: number) => seg.some((s) => s.x === x && s.y === y) || waiting.some((w) => w.on && w.x === x && w.y === y) || (fruit.on && fruit.x === x && fruit.y === y);
    const nearVent = (x: number, y: number) => !libre && stage === 4 && vents.some((v) => v.s.visible && Math.abs(v.x - x) <= 1 && Math.abs(v.y - y) <= 1);
    const nearCloud = (x: number, y: number) => clouds.some((c) => c.on && Math.hypot(c.x - cx(x), c.y - cy(y)) < 26);
    const freeCell = (minDist = 4): TCell | null => {
        const L = layout();
        const h = seg[0] ?? L.start;
        const nestCell = L.nest;
        for (let k = 0; k < 200; k++) {
            const i = L.open[Math.floor(Math.random() * L.open.length)]!;
            const x = i % COLS;
            const y = (i / COLS) | 0;
            if (Math.abs(x - h.x) + Math.abs(y - h.y) < minDist) continue;
            if (x === nestCell.x && y === nestCell.y) continue;
            if (occupied(x, y) || nearVent(x, y) || nearCloud(x, y)) continue;
            return { x, y };
        }
        return null;
    };
    const addWaiting = (at?: TCell) => {
        const w = waiting.find((q) => !q.on);
        const c = at ?? freeCell();
        if (!w || !c) return;
        Object.assign(w, { on: true, x: c.x, y: c.y, t: 0 });
        w.s.visible = w.glow.visible = w.sh.visible = true;
        ring(cx(c.x), cy(c.y), 0.8, COLORS.mint, 0.4);
    };

    const placeNest = () => {
        const n = layout().nest;
        const on = n.x >= 0;
        nest.visible = on;
        nestGlow.visible = false;
        nest.texture = tex.nest[0]!;
        if (on) {
            nest.transform.x = nestGlow.transform.x = cx(n.x);
            nest.transform.y = nestGlow.transform.y = cy(n.y);
        }
        const L = layout();
        vents.forEach((v, i) => {
            const at = L.vents[i];
            v.s.visible = !!at;
            v.plume.visible = false;
            v.state = 'idle';
            if (at) {
                v.x = at.x;
                v.y = at.y;
                v.phase = i * 1.3;
                v.s.transform.x = cx(at.x);
                v.s.transform.y = cy(at.y);
                v.plume.transform.x = cx(at.x);
                v.plume.transform.y = cy(at.y);
            }
        });
    };

    const resetStage = () => {
        const L = layout();
        field.texture = tex.field[libre ? 5 : stage]!;
        seg = [{ ...L.start }];
        prev = [{ x: L.start.x - 1, y: L.start.y }];
        angs = [0];
        dir = 'right';
        queue = [];
        grow = 0;
        headIn = true;
        nestOpen = false;
        tickAcc = 0;
        for (const w of waiting) {
            w.on = false;
            w.s.visible = w.glow.visible = w.sh.visible = false;
        }
        fruit.on = false;
        fruit.s.visible = fruit.glow.visible = false;
        fruit.wait = rnd(6, 9);
        hawk.phase = 'off';
        hawk.wait = rnd(5, 7);
        hawk.s.visible = hawk.shadow.visible = hawk.reticle.visible = false;
        const cloudy = !libre && stage === 3;
        clouds.forEach((c, i) => {
            c.on = cloudy;
            c.s.visible = cloudy;
            if (cloudy) {
                c.x = FX + COLS * C * (0.45 + i * 0.2);
                c.y = FY + ROWS * C * (0.25 + i * 0.25);
                const a = rnd(0, TAU);
                const v = 9 + i * 3;
                c.vx = Math.cos(a) * v;
                c.vy = Math.sin(a) * v;
            }
        });
        placeNest();
        addWaiting();
        if (!libre && stage >= 2) addWaiting();
        state = 'ready';
        stateTime = 0;
        showBanner(libre ? 'Vuelo libre' : 'Etapa ' + (stage + 1), libre ? '¿Qué tan larga se hace tu fila?' : LOOKS[stage]!.name + '  ·  juntá ' + need(), COLORS.gold, 1.5);
        music.fade(1, 0.3);
    };

    const startStory = (list: TPanel[], then: 'ready' | 'ending') => {
        panels = list;
        panel = 0;
        typed = 0;
        afterStory = then;
        state = 'story';
        stateTime = 0;
        field.texture = tex.field[libre ? 5 : stage]!;
        placeNest();
        seg = [];
        for (const w of waiting) {
            w.on = false;
            w.s.visible = w.glow.visible = w.sh.visible = false;
        }
        fruit.on = false;
        fruit.s.visible = fruit.glow.visible = false;
        clouds.forEach((c) => (c.on = c.s.visible = false));
    };

    const beginStage = (n: number) => {
        stage = n;
        if (STORY[n]) startStory(STORY[n]!, 'ready');
        else resetStage();
    };
    const newGame = (asLibre: boolean) => {
        libre = asLibre;
        score = 0;
        best = 0;
        lives = asLibre ? 1 : 3;
        if (asLibre) resetStage();
        else beginStage(FIRST_STAGE >= 1 ? FIRST_STAGE - 1 : 0);
    };

    const crash = (why: keyof typeof LINES = 'crash') => {
        if (GOD) return false;
        const h = seg[0]!;
        state = 'crash';
        crashT = 1.5;
        shake = 0.35;
        flashT = 0.35;
        flashColor = '#ff4d5e';
        sfx('choque');
        feathers(cx(h.x), cy(h.y), 22);
        for (let i = 1; i < seg.length; i++) feathers(cx(seg[i]!.x), cy(seg[i]!.y), 2, ['#6fe07c', '#b6ffb8']);
        pop(cx(h.x), cy(h.y) - 14, pick(LINES[why]), COLORS.red);
        lives--;
        music.fade(0.3, 0.3);
        return true;
    };

    const openNest = (on: boolean) => {
        if (on === nestOpen || layout().nest.x < 0) return;
        nestOpen = on;
        nest.texture = tex.nest[on ? 1 : 0]!;
        nestGlow.visible = on;
        if (on) {
            sfx('nido');
            showBanner('¡El nido se abrió!', 'Llevá a la fila a casa', COLORS.mint, 1.6);
            ring(nest.transform.x, nest.transform.y, 1.4, COLORS.gold, 0.6);
        }
    };

    const cutAt = (i: number) => {
        const lost = seg.slice(i);
        seg.length = i;
        prev.length = i;
        angs.length = i;
        sfx('garra');
        shake = 0.2;
        pop(cx(lost[0]!.x), cy(lost[0]!.y) - 12, pick(LINES.cut), COLORS.coral);
        for (const c of lost) feathers(cx(c.x), cy(c.y), 3, ['#6fe07c', '#b6ffb8', '#ffffff']);
        // the scattered chocoyitos land somewhere else in the field, to be found again
        for (let k = 0; k < lost.length; k++) addWaiting();
        if (count() < need()) openNest(false);
    };

    const fruitPoints = (k: TFruit) => FRUITS[k].points * (turbo ? 2 : 1);

    /** One step of the flock. */
    const step = () => {
        // take the next turn from the queue
        while (queue.length) {
            const d = queue.shift()!;
            if (d !== dir && d !== OPPOSITE[dir]) {
                dir = d;
                break;
            }
        }
        const h = seg[0]!;
        const nx = h.x + DIRS[dir].x;
        const ny = h.y + DIRS[dir].y;
        const L = layout();
        const intoNest = nestOpen && nx === L.nest.x && ny === L.nest.y;
        const closedNest = !nestOpen && nx === L.nest.x && ny === L.nest.y;
        const cell = cellAt(nx, ny);
        const growing = grow > 0;
        const hitsSelf = seg.some((s, i) => i > 0 && (growing || i < seg.length - 1) && s.x === nx && s.y === ny);
        if (!intoNest && ((cell !== T.libre && cell !== T.cerrado) || closedNest || hitsSelf)) {
            if (crash()) return;
        }
        if (GOD && (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS)) return;
        prev = seg.map((s) => ({ ...s }));
        const oldTail = seg[seg.length - 1]!;
        for (let i = seg.length - 1; i > 0; i--) seg[i] = { ...seg[i - 1]! };
        seg[0] = { x: nx, y: ny };
        for (let i = 0; i < seg.length; i++) {
            const dx = seg[i]!.x - prev[i]!.x;
            const dy = seg[i]!.y - prev[i]!.y;
            if (dx || dy) angs[i] = Math.atan2(dy, dx);
        }
        if (grow > 0) {
            seg.push({ ...oldTail });
            prev.push({ ...oldTail });
            angs.push(angs[angs.length - 1] ?? 0);
            grow--;
        }
        if (intoNest) {
            state = 'nest';
            stateTime = 0;
            headIn = false;
            for (const w of waiting) {
                w.on = false;
                w.s.visible = w.glow.visible = w.sh.visible = false;
            }
            fruit.on = false;
            fruit.s.visible = fruit.glow.visible = false;
            sfx('pio');
            sparkle(cx(nx), cy(ny), COLORS.gold, 10);
            return;
        }
        // a chocoyito waiting here joins the line
        for (const w of waiting) {
            if (!w.on || w.x !== nx || w.y !== ny) continue;
            w.on = false;
            w.s.visible = w.glow.visible = w.sh.visible = false;
            grow++;
            const pts = libre ? 100 + count() * 10 : 100 * (stage + 1);
            score += pts;
            sfx(count() % 5 === 0 ? 'pioAlto' : 'pio');
            sparkle(cx(nx), cy(ny), COLORS.mint, 8);
            pop(cx(nx), cy(ny) - 12, '+' + pts, COLORS.mint);
            best = Math.max(best, count());
            if (!waiting.some((q) => q.on)) addWaiting();
            if (count() >= need()) openNest(true);
        }
        if (fruit.on && fruit.x === nx && fruit.y === ny) {
            fruit.on = false;
            fruit.s.visible = fruit.glow.visible = false;
            const pts = fruitPoints(fruit.kind);
            score += pts;
            sfx('fruta');
            sparkle(cx(nx), cy(ny), FRUITS[fruit.kind].color, 12);
            pop(cx(nx), cy(ny) - 12, FRUITS[fruit.kind].name + ' +' + pts, COLORS.gold);
            fruit.wait = rnd(7, 11);
        }
    };

    /** The flock pouring into the nest, one bird per step. */
    const nestStep = () => {
        if (!seg.length) return;
        prev = seg.slice(1).map((s) => ({ ...s }));
        seg = seg.slice(0, seg.length - 1);
        angs = angs.slice(1);
        // every bird moves into the place of the one ahead
        const n = layout().nest;
        score += 50;
        sfx(seg.length % 2 ? 'pio' : 'pioAlto');
        sparkle(cx(n.x), cy(n.y), seg.length % 2 ? COLORS.mint : COLORS.gold, 5);
        if (!seg.length) {
            const extra = Math.max(0, prev.length - need());
            const bonus = 1000 * (stage + 1);
            score += bonus + extra * 200;
            tally = ['Bono de etapa: ' + bonus, extra ? 'Chocoyitos de más: ' + extra + ' x 200' : '', 'Puntos: ' + score];
            sfx('clear');
            state = 'tally';
            stateTime = 0;
            stage++;
            saveRecord();
            stage--;
        }
    };

    // ---------- the bot (?auto): flies to the nearest chocoyito, or home ----------
    const botDir = (): TDir | null => {
        const h = seg[0]!;
        const L = layout();
        const blocked = new Uint8Array(COLS * ROWS);
        for (let i = 0; i < blocked.length; i++) blocked[i] = L.cells[i] !== T.libre && L.cells[i] !== T.cerrado ? 1 : 0;
        if (!nestOpen && L.nest.x >= 0) blocked[L.nest.y * COLS + L.nest.x] = 1;
        seg.forEach((s, i) => i > 0 && i < seg.length - 1 && (blocked[s.y * COLS + s.x] = 1));
        for (const v of vents) if (v.s.visible && v.state !== 'idle') for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) blocked[(v.y + dy) * COLS + v.x + dx] = 1;
        for (const c of clouds) if (c.on) for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (Math.hypot(c.x - cx(x), c.y - cy(y)) < 22) blocked[y * COLS + x] = 1;
        const goals = new Set<number>();
        if (nestOpen) goals.add(L.nest.y * COLS + L.nest.x);
        else for (const w of waiting) if (w.on) goals.add(w.y * COLS + w.x);
        const from = new Int32Array(COLS * ROWS).fill(-1);
        const start = h.y * COLS + h.x;
        from[start] = start;
        const q = [start];
        let found = -1;
        for (let qi = 0; qi < q.length && found < 0; qi++) {
            const i = q[qi]!;
            const x = i % COLS;
            const y = (i / COLS) | 0;
            for (const d of ['right', 'down', 'left', 'up'] as TDir[]) {
                if (i === start && d === OPPOSITE[dir]) continue;
                const nx = x + DIRS[d].x;
                const ny = y + DIRS[d].y;
                if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
                const j = ny * COLS + nx;
                if (from[j] >= 0 || blocked[j]) continue;
                from[j] = i;
                if (goals.has(j)) {
                    found = j;
                    break;
                }
                q.push(j);
            }
        }
        const toDir = (j: number): TDir => {
            const dx = (j % COLS) - h.x;
            const dy = ((j / COLS) | 0) - h.y;
            return dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up';
        };
        if (found >= 0) {
            let j = found;
            while (from[j] !== start) j = from[j]!;
            return toDir(j);
        }
        // nowhere to go: any free neighbour
        for (const d of [dir, 'up', 'down', 'left', 'right'] as TDir[]) {
            if (d === OPPOSITE[dir]) continue;
            const nx = h.x + DIRS[d].x;
            const ny = h.y + DIRS[d].y;
            if (nx >= 0 && ny >= 0 && nx < COLS && ny < ROWS && !blocked[ny * COLS + nx]) return d;
        }
        return null;
    };

    // ---------- updates of the hazards ----------
    const updateHazards = (dt: number) => {
        const L = layout();
        const h = seg[0];
        // the sulphur clouds drift and bounce off the hedge
        for (const c of clouds) {
            if (!c.on) continue;
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            if (c.x < FX + 16 || c.x > FX + COLS * C - 16) c.vx *= -1;
            if (c.y < FY + 16 || c.y > FY + ROWS * C - 16) c.vy *= -1;
            c.x = Math.max(FX + 16, Math.min(FX + COLS * C - 16, c.x));
            c.y = Math.max(FY + 16, Math.min(FY + ROWS * C - 16, c.y));
            if (state === 'play' && h && headIn && Math.hypot(c.x - cx(h.x), c.y - cy(h.y)) < 13) crash('gas');
        }
        // the fumaroles: quiet, bubbling, then a burst of sulphur over the cells around them
        for (const v of vents) {
            if (!v.s.visible) continue;
            const cyc = (t + v.phase) % 5;
            const s = cyc < 2.6 ? 'idle' : cyc < 3.7 ? 'warn' : 'erupt';
            if (s !== v.state) {
                if (s === 'erupt') {
                    sfx('soplo');
                    shake = Math.max(shake, 0.1);
                }
                v.state = s;
            }
            v.s.texture = tex.vent[s === 'idle' ? 0 : 1]!;
            if (s === 'warn') {
                v.bubbleT -= dt;
                if (v.bubbleT <= 0) {
                    v.bubbleT = 0.18;
                    part(tex.dot, cx(v.x) + rnd(-4, 4), cy(v.y) + rnd(-4, 4), rnd(-8, 8), rnd(-30, -14), { life: 0.5, color: pick(['#ffe27a', '#ff8a2a', '#e8e070']), add: true });
                    if (Math.random() < 0.3) sfx('burbuja');
                }
            }
            v.plume.visible = s === 'erupt';
            if (s === 'erupt') {
                const k = (cyc - 3.7) / 1.3;
                const sc = 0.6 + Math.sin(Math.min(1, k * 3) * Math.PI * 0.5) * 0.6 - k * 0.15;
                v.plume.transform.scaleX = v.plume.transform.scaleY = sc;
                tint(v.plume, '#f0e070', 0.9 * (1 - k * 0.7));
                if (Math.random() < 0.5) part(tex.dot, cx(v.x) + rnd(-10, 10), cy(v.y) + rnd(-10, 10), rnd(-20, 20), rnd(-40, -10), { life: 0.6, color: '#fff2a0', add: true, scale: 1.5 });
                if (state === 'play' && h && headIn && Math.abs(h.x - v.x) <= 1 && Math.abs(h.y - v.y) <= 1) crash('hot');
            }
        }
        // the gavilán
        const hawkOn = (!libre && stage >= 2) || (libre && count() >= 10);
        if (hawk.phase === 'off') {
            if (!hawkOn || state !== 'play') return;
            hawk.wait -= dt;
            if (hawk.wait <= 0 && h) {
                // aim ahead of Chela, or at the middle of the line
                let tx = h.x + DIRS[dir].x * 5;
                let ty = h.y + DIRS[dir].y * 5;
                if (seg.length > 4 && Math.random() < 0.45) {
                    const s = seg[Math.floor(seg.length / 2)]!;
                    tx = s.x;
                    ty = s.y;
                }
                hawk.x = Math.max(0, Math.min(COLS - 1, tx));
                hawk.y = Math.max(0, Math.min(ROWS - 1, ty));
                hawk.phase = 'aim';
                hawk.t = 0;
                hawk.reticle.visible = hawk.shadow.visible = true;
                sfx('chillido');
            }
        } else {
            hawk.t += dt;
            const X = cx(hawk.x);
            const Y = cy(hawk.y);
            if (hawk.phase === 'aim') {
                const k = Math.min(1, hawk.t / 1.6);
                hawk.reticle.transform.x = X;
                hawk.reticle.transform.y = Y;
                hawk.reticle.transform.scaleX = hawk.reticle.transform.scaleY = 2 - k;
                hawk.reticle.transform.rotation = hawk.t * 2;
                tint(hawk.reticle, Math.floor(hawk.t * 8) % 2 ? COLORS.red : '#ffffff', 0.9);
                hawk.shadow.transform.x = X;
                hawk.shadow.transform.y = Y + 2;
                hawk.shadow.transform.scaleX = hawk.shadow.transform.scaleY = 0.4 + k * 0.9;
                tint(hawk.shadow, '#000000', 0.3 + k * 0.7);
                if (hawk.t >= 1.6) {
                    hawk.phase = 'dive';
                    hawk.t = 0;
                    hawk.s.visible = true;
                    sfx('picada');
                }
            } else if (hawk.phase === 'dive') {
                const k = Math.min(1, hawk.t / 0.28);
                hawk.s.texture = tex.hawk[1]!;
                hawk.s.transform.x = X;
                hawk.s.transform.y = Y - (1 - k) * 120;
                hawk.s.transform.scaleX = hawk.s.transform.scaleY = 2.2 - k * 1.2;
                hawk.s.transform.rotation = 0;
                if (k >= 1) {
                    // the claws come down: the cell and the four around it
                    hawk.reticle.visible = false;
                    ring(X, Y, 1.4, COLORS.coral, 0.4);
                    for (let i = 0; i < 6; i++) part(tex.dot, X, Y, rnd(-60, 60), rnd(-60, 60), { drag: 4, life: 0.4, color: '#e8d0a0' });
                    const inArea = (s: TCell) => Math.abs(s.x - hawk.x) + Math.abs(s.y - hawk.y) <= 1;
                    if ((state === 'play' || state === 'ready') && seg.length) {
                        if (headIn && inArea(seg[0]!)) crash('cut');
                        else {
                            const i = seg.findIndex((s, j) => j > 0 && inArea(s));
                            if (i > 0) cutAt(i);
                        }
                    }
                    hawk.phase = 'leave';
                    hawk.t = 0;
                }
            } else {
                const k = Math.min(1, hawk.t / 0.7);
                hawk.s.texture = tex.hawk[Math.floor(t * 10) % 2]!;
                hawk.s.transform.x = X + k * 160;
                hawk.s.transform.y = Y - k * 150;
                hawk.s.transform.scaleX = hawk.s.transform.scaleY = 1 + k * 0.8;
                hawk.s.transform.rotation = Math.PI + 0.8;
                tint(hawk.shadow, '#000000', 1 - k);
                hawk.shadow.transform.x = X + k * 40;
                if (k >= 1) {
                    hawk.phase = 'off';
                    hawk.s.visible = hawk.shadow.visible = false;
                    hawk.wait = !libre && stage === 4 ? rnd(5, 7) : rnd(6, 9);
                }
            }
        }
        void L;
    };

    const updateFruit = (dt: number) => {
        if (state !== 'play') return;
        if (!fruit.on) {
            fruit.wait -= dt;
            if (fruit.wait <= 0) {
                const c = freeCell(3);
                if (!c) return;
                const pool: TFruit[] = ['jocote', 'jocote', 'mango', 'mango', 'marañon'];
                if (libre || stage >= 2) pool.push('pitahaya');
                fruit.kind = pick(pool);
                Object.assign(fruit, { on: true, x: c.x, y: c.y, life: 7 });
                fruit.s.texture = tex.fruit[fruit.kind];
                fruit.s.visible = fruit.glow.visible = true;
                tint(fruit.glow, FRUITS[fruit.kind].color, 0.6);
                ring(cx(c.x), cy(c.y), 0.8, FRUITS[fruit.kind].color);
            }
        } else {
            fruit.life -= dt;
            if (fruit.life <= 0) {
                fruit.on = false;
                fruit.s.visible = fruit.glow.visible = false;
                part(tex.glow, cx(fruit.x), cy(fruit.y), 0, 0, { life: 0.3, add: true, color: FRUITS[fruit.kind].color, grow: 1 });
                fruit.wait = rnd(7, 11);
            }
        }
    };

    // ---------- drawing ----------
    const render = (dt: number) => {
        shake = Math.max(0, shake - dt);
        const sx = shake > 0 ? Math.sin(t * 90) * shake * 8 : 0;
        const sy = shake > 0 ? Math.cos(t * 77) * shake * 5 : 0;
        field.transform.x = sx;
        field.transform.y = TOP + sy;
        const moving = state === 'play' || state === 'nest';
        const f = moving ? Math.min(1, tickAcc / tickLen) : 1;
        // smooth: ease the step so the line glides
        const e = f;
        const L = seg.length;
        for (let i = 0; i < MAX_SEG; i++) {
            const b = birds[i]!;
            const sh = shadows[i]!;
            const on = i < L && state !== 'title' && state !== 'story';
            b.visible = sh.visible = on;
            if (!on) continue;
            const a = seg[i]!;
            const p = prev[i] ?? a;
            const x = cx(p.x + (a.x - p.x) * e) + sx;
            const y = cy(p.y + (a.y - p.y) * e) + sy;
            const isHead = i === 0 && headIn;
            const flap = [0, 1, 2, 1][Math.floor(t * (turbo ? 18 : 11) + i * 0.8) % 4]!;
            b.texture = isHead ? tex.chela[flap]! : tex.chick[flap]!;
            b.zIndex = isHead ? 12 : 10;
            const bob = Math.sin(t * 6 + i * 0.7) * 1;
            b.transform.x = x;
            b.transform.y = y - 3 + bob;
            b.transform.rotation = angs[i] ?? 0;
            sh.transform.x = x + 2;
            sh.transform.y = y + 4;
            sh.texture = isHead ? tex.shadowBig : tex.shadow;
            sh.transform.scaleX = isHead ? 0.6 : 1;
            sh.transform.scaleY = isHead ? 0.75 : 1;
            if (state === 'crash') tint(b, Math.floor(t * 16) % 2 ? '#ffffff' : '#ff8080', 1);
            else tint(b, '#ffffff');
        }
        headGlow.visible = L > 0 && headIn && state !== 'title' && state !== 'story';
        if (headGlow.visible) {
            headGlow.transform.x = birds[0]!.transform.x;
            headGlow.transform.y = birds[0]!.transform.y;
            tint(headGlow, turbo ? COLORS.sky : COLORS.pink, turbo ? 0.55 : 0.28);
        }
        for (const w of waiting) {
            if (!w.on) continue;
            w.t += dt;
            const X = cx(w.x) + sx;
            const Y = cy(w.y) + sy;
            const hop = Math.abs(Math.sin(w.t * 5 + w.x)) * 3;
            w.s.transform.x = X;
            w.s.transform.y = Y - 1 - hop;
            w.sh.transform.x = X;
            w.sh.transform.y = Y + 4;
            w.glow.transform.x = X;
            w.glow.transform.y = Y;
            w.glow.transform.scaleX = w.glow.transform.scaleY = 0.9 + Math.sin(w.t * 4) * 0.15;
        }
        if (fruit.on) {
            const X = cx(fruit.x) + sx;
            const Y = cy(fruit.y) + sy;
            fruit.s.transform.x = X;
            fruit.s.transform.y = Y + Math.sin(t * 4) * 1.2;
            fruit.s.visible = fruit.life > 2 || Math.floor(t * 10) % 2 === 0;
            fruit.glow.transform.x = X;
            fruit.glow.transform.y = Y;
        }
        if (nestOpen) {
            nestGlow.transform.scaleX = nestGlow.transform.scaleY = 1.5 + Math.sin(t * 4) * 0.25;
            tint(nestGlow, COLORS.gold, 0.6);
            if (Math.random() < 0.15) part(tex.spark, nest.transform.x + rnd(-8, 8), nest.transform.y + rnd(-8, 8), 0, -12, { life: 0.5, add: true, color: COLORS.gold, scale: 0.6 });
        }
        for (const c of clouds) {
            if (!c.on) continue;
            c.s.transform.x = c.x + sx;
            c.s.transform.y = c.y + sy;
            c.s.transform.rotation = Math.sin(t * 0.5 + c.vx) * 0.2;
            const s = 1 + Math.sin(t * 2 + c.vy) * 0.06;
            c.s.transform.scaleX = c.s.transform.scaleY = s;
            tint(c.s, '#e8e070', 0.8);
        }
        // particles
        for (const p of parts) {
            if (!p.on) continue;
            p.life -= dt;
            if (p.life <= 0) {
                p.on = false;
                p.s.visible = false;
                continue;
            }
            const k = Math.exp(-p.drag * dt);
            p.vx *= k;
            p.vy = p.vy * k + p.g * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.scale += p.grow * dt;
            p.s.transform.x = p.x;
            p.s.transform.y = p.y;
            p.s.transform.rotation += p.spin * dt;
            p.s.transform.scaleX = p.s.transform.scaleY = p.scale;
            tint(p.s, p.color, Math.min(1, (p.life / p.max) * 2));
        }
        for (const r of rings) {
            if (!r.on) continue;
            r.life -= dt;
            if (r.life <= 0) {
                r.on = false;
                r.s.visible = false;
                continue;
            }
            const k = 1 - r.life / r.max;
            r.s.transform.scaleX = r.s.transform.scaleY = r.size * (0.4 + k * 1.2);
            r.s.tint.a = 1 - k;
        }
        for (const p of pops) {
            if (!p.on) continue;
            p.life -= dt;
            p.label.transform.x = p.x;
            p.label.transform.y = p.y - (1 - p.life) * 14;
            p.label.tint.a = Math.min(1, p.life * 2.5);
            if (p.life <= 0) {
                p.on = false;
                p.label.visible = false;
            }
        }
        flashT = Math.max(0, flashT - dt);
        tint(flash, flashColor, flashT * 0.8);
        // HUD
        lifeIcons.forEach((s, i) => {
            s.visible = !libre && state !== 'title';
            tint(s, i < lives ? '#ffffff' : '#2a3040', i < lives ? 1 : 0.8);
            s.texture = tex.chela[i < lives ? [0, 1, 2, 1][Math.floor(t * 6 + i) % 4]! : 0]!;
        });
        const inGame = state !== 'title';
        stageText.visible = chickIcon.visible = countText.visible = scoreText.visible = inGame;
        stageText.text = libre ? 'Vuelo libre' : stage + 1 + ' · ' + LOOKS[Math.min(stage, 4)]!.short;
        stageText.transform.x = libre ? 8 : 54;
        const n = Math.max(0, count());
        countText.text = libre ? 'x ' + n + '   (récord ' + Math.max(best, st.chocoyosLibre) + ')' : n + '/' + need();
        barBack.visible = bar.visible = inGame && !libre;
        bar.transform.scaleX = libre ? 0 : Math.min(1, n / need());
        tint(bar, n >= need() ? COLORS.gold : COLORS.mint);
        scoreText.text = String(score);
        turboText.visible = inGame && turbo && state === 'play';
        // banners
        bannerT = Math.max(0, bannerT - dt);
        const showB = bannerT > 0 && state !== 'title' && state !== 'story';
        banner.visible = bannerShadow.visible = banner2.visible = banner2Shadow.visible = showB;
        if (showB) {
            const a = Math.min(1, bannerT * 3);
            banner.tint.a = banner2.tint.a = a;
            bannerShadow.tint.a = banner2Shadow.tint.a = a * 0.8;
        }
    };

    const overlay = () => {
        const title = state === 'title';
        titleBits.forEach((b) => (b.visible = title));
        const boxed = title || state === 'tally' || state === 'over' || state === 'ending' || paused;
        shade.visible = boxed;
        tint(shade, '#080c18', title ? 0.45 : 0.68);
        big.visible = sub.visible = info.visible = prompt.visible = prompt2.visible = boxed && !title;
        menuLines.forEach((m) => (m.visible = title || paused));
        const blink = Math.floor(t * 2) % 2 === 0;
        if (title) {
            titleText.transform.y = 22 + Math.sin(t * 2) * 2;
            titleShadow.transform.y = titleText.transform.y + 2;
            const opts = ['Historia', 'Vuelo libre'];
            menuLines.forEach((m, i) => {
                m.text = (i === titleSel ? '▶ ' : '   ') + opts[i];
                m.transform.y = 96 + i * 18;
                tint(m, i === titleSel ? COLORS.gold : '#c8d8f0');
            });
            titleRec.text =
                'Récord: ' + (st.chocoyos || '-') + '  ·  Etapas: ' + st.chocoyosEtapa + '/5  ·  Fila más larga: ' + (st.chocoyosLibre || '-');
            prompt.visible = prompt2.visible = true;
            prompt.text = blink ? (MOBILE ? 'A: volar' : 'Enter o Espacio: volar') : '';
            prompt2.text = MOBILE ? 'B: volver al menú' : 'Shift o L: volver al menú';
            return;
        }
        if (paused) {
            big.text = 'PAUSA';
            tint(big, '#ffffff');
            sub.text = '';
            info.text = '';
            menuLines.forEach((m, i) => {
                m.text = (i === pauseSel ? '▶ ' : '   ') + ['Seguir', 'Volver al menú'][i];
                m.transform.y = 84 + i * 18;
                tint(m, i === pauseSel ? COLORS.gold : '#c8d8f0');
            });
            prompt.text = '';
            prompt2.text = MOBILE ? 'START: seguir   ·   B: menú' : 'P: seguir   ·   Shift: menú';
        } else if (state === 'tally') {
            big.text = '¡Etapa superada!';
            tint(big, COLORS.mint);
            sub.text = 'Toda la fila llegó al nido.';
            info.text = tally.filter(Boolean).join('\n\n');
            prompt.text = stateTime > 0.8 && blink ? 'A: seguir' : '';
            prompt2.text = '';
        } else if (state === 'over') {
            big.text = libre ? 'Fin del vuelo' : 'Se acabaron las plumas';
            tint(big, COLORS.coral);
            sub.text = libre ? 'Tu fila llegó a ' + best + ' chocoyitos.' : 'Los chocoyitos te esperan en ' + LOOKS[stage]!.name + '.';
            info.text = 'Puntos: ' + score + '   ·   Récord: ' + Math.max(score, st.chocoyos);
            prompt.text = stateTime > 0.8 && blink ? (libre ? 'A: otra vez' : 'A: reintentar la etapa') : '';
            prompt2.text = MOBILE ? 'B: volver al menú' : 'Shift o L: volver al menú';
        } else if (state === 'ending') {
            big.text = '¡Todos en casa!';
            tint(big, COLORS.gold);
            sub.text = 'Chela llevó a todos los chocoyitos de vuelta al cráter Santiago.';
            info.text = 'Puntos: ' + score + '   ·   Récord: ' + Math.max(score, st.chocoyos) + '\n\nAhora probá el vuelo libre.';
            prompt.text = stateTime > 1 && blink ? 'A: terminar' : '';
            prompt2.text = '';
        }
    };

    const storyRender = (dt: number) => {
        const on = state === 'story';
        storyBits.forEach((b) => (b.visible = on));
        if (!on) return;
        const [who, text] = panels[panel]!;
        typed = Math.min(text.length, typed + dt * 55);
        const talking = typed < text.length && Math.floor(t * 10) % 2 === 0;
        const blinkEye = Math.floor(t * 10) % 37 === 0;
        const faces = who === 'lapa' ? tex.lapa : tex.chelaFace;
        storyFace.texture = faces[talking ? 'habla' : 'feliz']![blinkEye ? 1 : 0]!;
        storyWho.text = who === 'lapa' ? 'Doña Lapa' : 'Chela';
        tint(storyWho, who === 'lapa' ? COLORS.coral : COLORS.mint);
        tint(storyEdge, who === 'lapa' ? COLORS.coral : COLORS.mint);
        storySays.text = text.slice(0, Math.floor(typed));
        storyMore.visible = typed >= text.length && Math.floor(t * 3) % 2 === 0;
    };

    // the flock on the title screen, flying a loop
    const trail: TCell[] = [];
    const titleFlock = (dt: number) => {
        if (state !== 'title' && state !== 'story') return;
        const tt = t * 0.9;
        const hx = W / 2 + Math.sin(tt) * 150;
        const hy = FY + (ROWS * C) / 2 + 10 + Math.sin(tt * 2) * 40;
        trail.unshift({ x: hx, y: hy });
        if (trail.length > 200) trail.pop();
        const n = state === 'title' ? 9 : 0;
        for (let i = 0; i < MAX_SEG; i++) {
            const b = birds[i]!;
            const sh = shadows[i]!;
            const on = i < n;
            b.visible = sh.visible = on;
            if (!on) continue;
            const p = trail[Math.min(trail.length - 1, i * 7)]!;
            const q = trail[Math.min(trail.length - 1, i * 7 + 2)]!;
            b.texture = i === 0 ? tex.chela[[0, 1, 2, 1][Math.floor(t * 11 + i) % 4]!]! : tex.chick[[0, 1, 2, 1][Math.floor(t * 11 + i * 0.8) % 4]!]!;
            b.transform.x = p.x;
            b.transform.y = p.y;
            b.transform.rotation = Math.atan2(p.y - q.y, p.x - q.x);
            b.zIndex = 89;
            tint(b, '#ffffff');
            sh.transform.x = p.x + 3;
            sh.transform.y = p.y + 8;
            sh.zIndex = 88;
        }
        void dt;
    };

    // ---------- the update ----------
    if (FIRST_STAGE >= 1 || START_LIBRE) newGame(START_LIBRE);
    if (FIRST_STAGE >= 1 && !START_LIBRE && QUERY.has('jugar')) resetStage();

    useUpdate((dt) => {
        dt = Math.min(dt, 0.05);
        t += dt;
        stateTime += dt;
        input.poll();
        const fire = actions.justPressed('fire') || (!MOBILE && keys.justPressed('Enter'));
        const back = actions.justPressed('dash');
        const pause = actions.justPressed('pause');

        if (paused) {
            if (input.pressed('up') || input.pressed('down')) {
                pauseSel = 1 - pauseSel;
                sfx('blip');
            }
            if (pause || (fire && pauseSel === 0)) {
                paused = false;
                music.fade(1, 0.3);
            } else if (back || (fire && pauseSel === 1)) {
                saveRecord();
                scene.change('Menu');
                return;
            }
            render(0);
            overlay();
            return;
        }

        if (state === 'title') {
            if (input.pressed('up') || input.pressed('down')) {
                titleSel = 1 - titleSel;
                sfx('blip');
            }
            if (back) {
                scene.change('Menu');
                return;
            }
            if (fire || pause) {
                sfx('go');
                newGame(titleSel === 1);
            }
        } else if (state === 'story') {
            const text = panels[panel]![1];
            if (back) {
                // skip the rest of the story
                if (afterStory === 'ready') resetStage();
                else {
                    state = 'ending';
                    stateTime = 0;
                }
            } else if (fire || pause) {
                if (typed < text.length) typed = text.length;
                else {
                    panel++;
                    typed = 0;
                    sfx('blip');
                    if (panel >= panels.length) {
                        if (afterStory === 'ready') resetStage();
                        else {
                            state = 'ending';
                            stateTime = 0;
                            sfx('clear');
                        }
                    }
                }
            }
        } else if (state === 'ready') {
            if (pause) {
                paused = true;
                pauseSel = 0;
            }
            if (stateTime >= 1.3) {
                state = 'play';
                sfx('go');
            }
            // a turn pressed early counts
            for (const d of ['left', 'right', 'up', 'down'] as TDir[]) if (input.pressed(d) && d !== 'left') queue = [d];
            updateHazards(dt);
        } else if (state === 'play') {
            if (pause) {
                paused = true;
                pauseSel = 0;
                music.fade(0.25, 0.3);
            } else {
                // turns are queued, so two quick presses make a tight U
                for (const d of ['left', 'right', 'up', 'down'] as TDir[]) {
                    if (!input.pressed(d)) continue;
                    const last = queue[queue.length - 1] ?? dir;
                    if (d !== last && d !== OPPOSITE[last] && queue.length < 2) {
                        queue.push(d);
                        sfx('giro');
                    }
                }
                if (AUTO && queue.length === 0) {
                    const d = botDir();
                    if (d && d !== dir) queue.push(d);
                }
                const wasTurbo = turbo;
                turbo = actions.isDown('fire') || actions.isDown('dash');
                if (turbo && !wasTurbo) sfx('turbo');
                const base = libre ? Math.max(0.085, 0.16 - count() * 0.0025) : TICK[stage]!;
                tickLen = turbo ? base * 0.55 : base;
                tickAcc += dt;
                if (turbo && Math.random() < 0.5 && seg[0]) part(tex.dot, birds[0]!.transform.x, birds[0]!.transform.y, rnd(-10, 10), rnd(-10, 10), { life: 0.3, color: COLORS.sky, add: true });
                while (tickAcc >= tickLen && state === 'play') {
                    tickAcc -= tickLen;
                    step();
                }
                if ((state as TState) === 'nest') tickAcc = 0;
                updateHazards(dt);
                updateFruit(dt);
            }
        } else if (state === 'crash') {
            crashT -= dt;
            updateHazards(dt);
            if (crashT <= 0) {
                if (lives > 0) resetStage();
                else {
                    state = 'over';
                    stateTime = 0;
                    sfx('over');
                    saveRecord();
                }
            }
        } else if (state === 'nest') {
            tickLen = 0.07;
            tickAcc += dt;
            while (tickAcc >= tickLen && state === 'nest') {
                tickAcc -= tickLen;
                nestStep();
            }
            updateHazards(dt);
        } else if (state === 'tally') {
            if (stateTime > 0.8 && (fire || pause)) {
                sfx('blip');
                if (stage + 1 >= STAGES) {
                    stage = STAGES - 1;
                    startStory(ENDING, 'ending');
                } else beginStage(stage + 1);
            }
        } else if (state === 'over') {
            if (back) {
                scene.change('Menu');
                return;
            }
            if (stateTime > 0.8 && (fire || pause)) {
                score = 0;
                best = 0;
                lives = libre ? 1 : 3;
                resetStage();
            }
        } else if (state === 'ending') {
            if (Math.random() < dt * 3) {
                const x = rnd(40, W - 40);
                const y = rnd(FY + 20, FY + 90);
                sparkle(x, y, pick([COLORS.gold, COLORS.mint, COLORS.pink, COLORS.sky]), 14);
            }
            if (stateTime > 1 && (fire || pause)) {
                saveRecord();
                state = 'title';
                stateTime = 0;
            }
        }

        render(dt);
        titleFlock(dt);
        storyRender(dt);
        overlay();
    });
    return createScene();
};
