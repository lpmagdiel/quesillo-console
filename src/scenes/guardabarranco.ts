// VUELO DEL GUARDABARRANCO: a one-tap flyer, original to this console. Chepito, a young
// guardabarranco (Nicaragua's national bird, with his racket tail), fell out of the nest in a
// coffee farm in Matagalpa before he could fly well, and his family has gone down to the Pacific
// for the dry season. One tap is one flap: gravity pulls him down, every flap lifts him a little,
// and touching anything ends the flight. December breezes push him up or down (leaves blowing
// warn of them), loose jocotes are worth extra, the day turns to afternoon and night every 50
// points, and at night fireflies light the gaps.
//
// Three modes: Clásico (endless, the record is all there is), Ruta al Nido (eight short stretches
// across the country with an end, some carrying a heavy twig for the nest, medals by jocotes) and
// Duelo de Ramas (two players on one phone: each taps their half of the screen; same obstacles,
// whoever gets further wins).
import { createScene, createSprite, createText, getColor, useActions, useCleanup, useGamepad, useKeyboard, usePointer, useScene, useSound, useUpdate } from 'nacatamalon';
import type { TColor, TSprite, TText, TTexture } from 'nacatamalon';
import { bloom, usePostProcess } from 'nacatamalon/effects';
import { createPixelTexture } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { MOBILE, sobreControl } from '../layout';
import { SCREEN_H, SCREEN_W } from '../screen';
import { marcarJuego, salirAlMenu } from '../orientacion';
import {
    GROUND_H, LOOKS, MEDAL_COLORS, NEST_HOLE_Y, PARTS, PHASE_TINT, PIECE_H, drawDot, drawFar, drawFeather, drawGlow, drawGround, drawJocote, drawLeaf, drawMedal, drawNear, drawNest, drawPiece, drawSign, drawSky,
    drawSun, drawTwig, drawVignette, mix, pieceW,
} from '../arcade/guarda-art';
import type { TKind, TPhase } from '../arcade/guarda-art';
import { BIRD_CX, BIRD_CY, PLUMAJES, drawBird } from '../arcade/guarda-icon';
import { decay, sound, sweep } from '../arcade/synth';
import { useArcadeInput } from '../arcade/input';
import { guardaStore } from '../arcade/guarda-store';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';
import { composeSong } from '../music';
import type { TTheme } from '../music';

const GUARDA_THEME: TTheme = { root: 50, minor: false, tempo: 128, chords: [[0, 'M'], [7, 'M'], [9, 'm'], [5, 'M']], drums: 'groove', duty: 0.25 };

const W = SCREEN_W;
const H = SCREEN_H;
const GROUND_Y = H - GROUND_H;
/** Where Chepito flies across the screen. */
const BX = 104;
const BIRD_R = 5.5;
const TAU = Math.PI * 2;
/** The flight: what pulls him down, what a flap gives, the fastest fall. */
const GRAV = 820;
const FLAP = -238;
const MAX_FALL = 340;
/** The twig for the nest: heavier. */
const GRAV_TWIG = 950;
const FLAP_TWIG = -232;
/** What a breeze pushes, px/s². */
const WIND = 340;
const JOCOTES_TRAMO = 5;

// test params: ?juego=guardabarranco&jugar starts Clásico, &ruta=1..8 that stretch of the Ruta al
// Nido, &duelo the duel, &auto flies by itself (both birds in the duel), &dios never crashes,
// &puntos=N starts Clásico with that score (day/afternoon/night), &brisa a breeze on every
// obstacle, &fin straight to the end screen, &final the story's ending, &mudo no sound
const QUERY = new URLSearchParams(location.search);
const qnum = (k: string, lo: number, hi: number) => (QUERY.has(k) ? Math.min(hi, Math.max(lo, Math.floor(Number(QUERY.get(k)) || 0))) : -1);
const START_RUTA = qnum('ruta', 1, 8);
const START_PLAY = QUERY.has('jugar');
const START_DUEL = QUERY.has('duelo');
const START_POINTS = qnum('puntos', 0, 999);
const AUTO = QUERY.has('auto');
const DIOS = QUERY.has('dios');
const ALL_WIND = QUERY.has('brisa');
const START_FIN = QUERY.has('fin');
const START_FINAL = QUERY.has('final');
const MUTE = QUERY.has('mudo');

type TTramo = { look: number; phase: TPhase; n: number; speed: number; gap: number; spacing: number; brisa: number; ramita: boolean; line: string };
const TRAMOS: TTramo[] = [
    { look: 0, phase: 0, n: 10, speed: 84, gap: 78, spacing: 172, brisa: 0, ramita: false, line: 'Entre cafetos y guabas. Despacio, que apenas está aprendiendo.' },
    { look: 1, phase: 0, n: 12, speed: 88, gap: 74, spacing: 166, brisa: 0, ramita: false, line: 'El valle de las cebollas y sus postes de luz.' },
    { look: 2, phase: 0, n: 12, speed: 90, gap: 75, spacing: 166, brisa: 0, ramita: true, line: 'Las paredes de adobe del pueblo del poeta. Lleva una ramita para el nido: pesa.' },
    { look: 3, phase: 1, n: 14, speed: 93, gap: 72, spacing: 162, brisa: 0.35, ramita: false, line: 'Ropa tendida junto al río, y las primeras brisas de diciembre.' },
    { look: 4, phase: 1, n: 14, speed: 95, gap: 70, spacing: 160, brisa: 0.3, ramita: false, line: 'El Xolotlán con nubes de tormenta, y el Momotombo mirando.' },
    { look: 5, phase: 2, n: 16, speed: 98, gap: 69, spacing: 156, brisa: 0.2, ramita: true, line: 'Noche de fiestas: la Chicago y las piñatas. Otra ramita, y las luciérnagas alumbran.' },
    { look: 6, phase: 0, n: 16, speed: 101, gap: 66, spacing: 152, brisa: 0.4, ramita: false, line: 'Palmeras y viento del mar frente a Ometepe.' },
    { look: 7, phase: 1, n: 18, speed: 104, gap: 65, spacing: 150, brisa: 0.3, ramita: true, line: 'El último tramo, con la ramita más grande. ¡La familia lo espera!' },
];

const HISTORIA = [
    'En un cafetal de Matagalpa, Chepito el guardabarranco se cayó del nido antes de aprender a volar bien.',
    'Su familia ya bajó al Pacífico a pasar el verano, en los acantilados de la costa.',
    'Chepito tiene que cruzar el país a puro aletazo: cafetales, pueblos, cables, el lago... ¡hasta el nido!',
];
const FINAL = [
    '¡Chepito llegó al nido! Su mamá le alisa la cola de raquetas y su papá acomoda las ramitas que trajo.',
    'Desde los acantilados se ve todo el camino: el lago, los volcanes y, allá lejos, los cafetales.',
    'Ya sabe volar. El próximo verano, el que va a enseñar es él.',
];
const CRASH_LINES = ['¡Ay, Chepito!', '¡Púchica!', '¡Ideay!', '¡Se dio duro!', '¡Otra vez, otra vez!', '¡Casi, casi!'];

const SOUNDS = {
    flap: () =>
        sound(
            { len: 0.11, noise: () => 1, noiseTone: (t) => 0.12 + (1 - t) * 0.25, env: (t) => Math.sin(Math.min(1, t * 3) * Math.PI * 0.5) * Math.pow(1 - t, 1.5), vol: 0.5 },
            { len: 0.05, freq: sweep(2100, 2600), wave: 'sine', env: decay(2), vol: 0.06 },
        ),
    point: () =>
        sound(
            { len: 0.12, freq: () => 784, wave: 'sine', env: decay(3), vol: 0.3 },
            { len: 0.22, freq: (t) => (t < 0.35 ? 0 : 1175), wave: 'sine', env: (t) => (t < 0.35 ? 0 : Math.pow(1 - (t - 0.35) / 0.65, 3)), vol: 0.26 },
        ),
    jocote: () =>
        sound(
            ...[0, 4, 7, 12].map((k, i) => ({
                len: 0.05 * (i + 1) + 0.08,
                freq: (t: number) => (t * (0.05 * (i + 1) + 0.08) < 0.05 * i ? 0 : 988 * Math.pow(2, k / 12)),
                duty: 0.25,
                env: (t: number) => (t * (0.05 * (i + 1) + 0.08) < 0.05 * i ? 0 : Math.pow(1 - t, 0.7)),
                vol: 0.12,
            })),
        ),
    crash: () => sound({ len: 0.3, freq: sweep(240, 50), wave: 'sine', env: decay(1.6), vol: 0.6 }, { len: 0.14, noise: () => 1, noiseTone: () => 0.5, env: decay(2), vol: 0.4 }),
    splash: () => sound({ len: 0.45, noise: () => 1, noiseTone: (t) => 0.7 - t * 0.6, env: (t) => (t < 0.08 ? t / 0.08 : Math.pow(1 - t, 1.4)), vol: 0.45 }),
    fall: () => sound({ len: 0.45, freq: sweep(900, 180), wave: 'tri', env: decay(1), vol: 0.14 }),
    wind: () => sound({ len: 1.2, noise: () => 1, noiseTone: (t) => 0.05 + Math.sin(t * Math.PI) * 0.12, env: (t) => Math.sin(t * Math.PI), vol: 0.5 }),
    blip: () => sound({ len: 0.05, freq: () => 880, duty: 0.25, env: decay(2), vol: 0.12 }),
    go: () => sound({ len: 0.18, freq: () => 1320, duty: 0.25, env: decay(1.2), vol: 0.14 }),
    win: () =>
        sound(
            ...[0, 4, 7, 12, 7, 12, 16].map((k, i) => ({
                len: 0.11 * (i + 1) + (i === 6 ? 0.5 : 0.1),
                freq: (t: number) => (t * (0.11 * (i + 1) + (i === 6 ? 0.5 : 0.1)) < 0.11 * i ? 0 : 523 * Math.pow(2, k / 12)),
                duty: 0.25,
                env: (t: number) => (t * (0.11 * (i + 1) + (i === 6 ? 0.5 : 0.1)) < 0.11 * i ? 0 : Math.pow(1 - t, 0.5)),
                vol: 0.14,
            })),
        ),
    record: () =>
        sound(
            ...[0, 7, 12, 16, 19].map((k, i) => ({
                len: 0.07 * (i + 1) + 0.25,
                freq: (t: number) => (t * (0.07 * (i + 1) + 0.25) < 0.07 * i ? 0 : 659 * Math.pow(2, k / 12)),
                wave: 'tri' as const,
                env: (t: number) => (t * (0.07 * (i + 1) + 0.25) < 0.07 * i ? 0 : Math.pow(1 - t, 0.6)),
                vol: 0.2,
            })),
        ),
};

type TMode = 'clasico' | 'ruta' | 'duelo';
type TState = 'title' | 'historia' | 'rutas' | 'tramo' | 'listo' | 'vuelo' | 'fin' | 'meta' | 'final';
type TObs = {
    on: boolean;
    /** Where its middle is, in the world (px flown). */
    x: number;
    kind: TKind;
    /** The gap's middle and height. */
    gy: number;
    gap: number;
    top: TSprite;
    bot: TSprite;
    passed: [boolean, boolean];
    index: number;
};
type TJocote = { on: boolean; x: number; y: number; s: TSprite; glow: TSprite; t: number };
type TBreeze = { x0: number; x1: number; dir: number; warned: boolean };
type TBird = {
    s: TSprite;
    twig: TSprite;
    tag: TText;
    on: boolean;
    alive: boolean;
    y: number;
    vy: number;
    /** Seconds since the last flap: the wing's frame. */
    flapT: number;
    /** Where it lies once down (in the duel the world keeps going and carries it away). */
    x: number;
    rot: number;
    score: number;
    dist: number;
    jocotes: number;
    landed: boolean;
    autoT: number;
};
type TPart = { s: TSprite; on: boolean; x: number; y: number; vx: number; vy: number; g: number; drag: number; life: number; max: number; spin: number };

export const Guardabarranco = () => {
    marcarJuego('guardabarranco');
    usePostProcess(bloom({ threshold: 0.86, intensity: 0.45, radius: 5 }));
    useScreenLook();
    useScreenOffset();
    const actions = useActions();
    const keys = useKeyboard();
    const pointer = usePointer();
    const pads = [useGamepad(0), useGamepad(1)];
    const scene = useScene();
    const input = useArcadeInput();
    const music = useBackgroundMusic(composeSong(GUARDA_THEME, 25));
    if (MUTE) music.fade(0, 0);
    const snd = Object.fromEntries(Object.entries(SOUNDS).map(([k, f]) => [k, [0, 1, 2].map(() => useSound(f(), { volume: MUTE ? 0 : 0.9 }))])) as Record<keyof typeof SOUNDS, ReturnType<typeof useSound>[]>;
    const sndTurn: Record<string, number> = {};
    const sfx = (name: keyof typeof SOUNDS, volume = 0.9, rate = 1) => {
        if (MUTE) return;
        const k = (sndTurn[name] = ((sndTurn[name] ?? 0) + 1) % 3);
        const s = snd[name][k]!;
        s.setVolume(volume);
        s.setRate(rate);
        s.play();
    };
    const pressed = (d: 'left' | 'right' | 'up' | 'down') => input.pressed(d) || (actions.justPressed(d) && !input.held(d));

    // the phone's buzz on a crash (Android: navigator.vibrate; Safari has none)
    const buzz = (pattern: number | number[]) => {
        if (!MOBILE || typeof navigator.vibrate !== 'function') return;
        try {
            navigator.vibrate(pattern);
        } catch {
            /* refused: no buzz */
        }
    };

    // every press of a finger or the mouse, kept until the update reads it (two thumbs at once in the duel)
    const presses: { x: number; y: number }[] = [];
    const stopDown = pointer.onDown((p) => {
        if (MOBILE && sobreControl(p.screenX, p.screenY)) return;
        if (p.button !== 'main') return;
        presses.push({ x: p.worldX, y: p.worldY });
    });
    useCleanup(() => {
        stopDown();
        marcarJuego(null);
        delete (window as unknown as { __guarda?: unknown }).__guarda;
    });

    // ---------- textures (they can't be made from an update) ----------
    const tx = (p: TPixels, key: string) => createPixelTexture(p, { key: 'guarda-' + key });
    const TAILS = [-0.45, -0.22, 0, 0.22, 0.45];
    const tex = {
        skies: ([0, 1, 2] as TPhase[]).map((ph) => tx(drawSky(ph, W, H), 'sky' + ph + '-' + H)),
        suns: ([0, 1, 2] as TPhase[]).map((ph) => tx(drawSun(ph), 'sun' + ph)),
        far: LOOKS.map((_, i) => tx(drawFar(i, W), 'far' + i)),
        near: LOOKS.map((_, i) => tx(drawNear(i, W), 'near' + i)),
        ground: LOOKS.map((_, i) => tx(drawGround(i, W), 'ground' + i)),
        pieces: Object.fromEntries((Object.keys(PARTS) as TKind[]).map((k) => [k, { top: tx(drawPiece(k, 'top'), 'top-' + k), bot: tx(drawPiece(k, 'bot'), 'bot-' + k) }])) as Record<TKind, { top: TTexture; bot: TTexture }>,
        birds: PLUMAJES.map((look, i) => [0, 1, 2].map((wing) => TAILS.map((tail, j) => tx(drawBird(wing, tail, look), 'bird' + i + wing + j)))),
        jocote: tx(drawJocote(), 'jocote'),
        leaf: tx(drawLeaf(), 'leaf'),
        glow: tx(drawGlow(8), 'glow'),
        bigGlow: tx(drawGlow(20), 'glow20'),
        dot: tx(drawDot(), 'dot'),
        feather: tx(drawFeather(), 'feather'),
        twig: tx(drawTwig(), 'twig'),
        sign: tx(drawSign(), 'sign'),
        nest: tx(drawNest(), 'nest'),
        medals: [0, 1, 2, 3].map((m) => tx(drawMedal(m), 'medal' + m)),
        vignette: tx(drawVignette(W, H), 'vignette' + H),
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
    const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

    // ---------- the scenery: sky, sun, far and near bands, ground; a second set fades in on a change of place ----------
    const skies = [0, 1].map((i) => createSprite({ texture: tex.skies[0]!, anchor: { x: 0, y: 0 }, zIndex: -100 + i }));
    const sun = createSprite({ texture: tex.suns[0]!, zIndex: -97 });
    const pair = (z: number, y: number, t: TTexture) => [0, 1].map(() => createSprite({ texture: t, anchor: { x: 0, y: 1 }, transform: { y }, zIndex: z }));
    const FAR_Y = GROUND_Y - 34;
    const sets = [0, 1].map((k) => ({
        far: pair(-90 + k, FAR_Y, tex.far[0]!),
        near: pair(-80 + k, GROUND_Y, tex.near[0]!),
        ground: pair(-10 + k, H, tex.ground[0]!),
    }));
    let lookCur = 0;
    let lookNext = 0;
    let lookFade = 1;
    let phaseCur: TPhase = 0;
    let phaseNext: TPhase = 0;
    let phaseFade = 1;
    const setLook = (look: number, now = false) => {
        if (now) {
            lookCur = lookNext = look;
            lookFade = 1;
        } else if (look !== lookNext) {
            lookCur = lookNext;
            lookNext = look;
            lookFade = 0;
        }
    };
    const setPhase = (ph: TPhase, now = false) => {
        if (now) {
            phaseCur = phaseNext = ph;
            phaseFade = 1;
        } else if (ph !== phaseNext) {
            phaseCur = phaseNext;
            phaseNext = ph;
            phaseFade = 0;
        }
    };
    /** The tint everything in the world takes for the time of day. */
    let dayTint = '#ffffff';
    const night = () => (phaseFade >= 0.5 ? phaseNext : phaseCur) === 2;
    const scroll = (list: TSprite[], x: number) => {
        const o = -(((x % W) + W) % W);
        list[0]!.transform.x = Math.floor(o);
        list[1]!.transform.x = Math.floor(o) + W;
    };
    const drawScenery = (dt: number, dist: number) => {
        lookFade = Math.min(1, lookFade + dt / 1.6);
        phaseFade = Math.min(1, phaseFade + dt / 2.2);
        skies[0]!.texture = tex.skies[phaseCur]!;
        skies[1]!.texture = tex.skies[phaseNext]!;
        skies[1]!.tint.a = phaseFade;
        dayTint = mix(PHASE_TINT[phaseCur]!, PHASE_TINT[phaseNext]!, phaseFade);
        const ph = phaseFade < 0.5 ? phaseCur : phaseNext;
        sun.texture = tex.suns[ph]!;
        const sunA = phaseFade < 0.5 ? 1 - phaseFade * 2 : (phaseFade - 0.5) * 2;
        sun.transform.x = ph === 0 ? W * 0.78 : ph === 1 ? W * 0.2 : W * 0.7;
        sun.transform.y = ph === 0 ? 34 : ph === 1 ? FAR_Y - 70 : 30;
        tint(sun, '#ffffff', sunA);
        sets.forEach((s, k) => {
            const look = k === 0 ? lookCur : lookNext;
            const a = k === 0 ? 1 : lookFade;
            const on = k === 0 || lookFade < 1 || lookCur !== lookNext;
            s.far.forEach((sp) => ((sp.texture = tex.far[look]!), (sp.visible = on), tint(sp, dayTint, a)));
            s.near.forEach((sp) => ((sp.texture = tex.near[look]!), (sp.visible = on), tint(sp, dayTint, a)));
            s.ground.forEach((sp) => ((sp.texture = tex.ground[look]!), (sp.visible = on), tint(sp, dayTint, a)));
            scroll(s.far, dist * 0.12);
            scroll(s.near, dist * 0.4);
            scroll(s.ground, dist);
        });
        if (lookFade >= 1) lookCur = lookNext;
        if (phaseFade >= 1) phaseCur = phaseNext;
    };
    const vignette = createSprite({ texture: tex.vignette, anchor: { x: 0, y: 0 }, zIndex: 50, visible: false });

    // ---------- obstacles, jocotes, breezes ----------
    const obs: TObs[] = Array.from({ length: 8 }, () => ({
        on: false, x: 0, kind: 'cafeto' as TKind, gy: 0, gap: 0, index: 0,
        top: createSprite({ texture: tex.pieces.cafeto.top, anchor: { x: 0.5, y: 1 }, zIndex: 5, visible: false }),
        bot: createSprite({ texture: tex.pieces.cafeto.bot, anchor: { x: 0.5, y: 0 }, zIndex: 5, visible: false }),
        passed: [false, false],
    }));
    const jocotes: TJocote[] = Array.from({ length: 8 }, () => ({
        on: false, x: 0, y: 0, t: 0,
        s: createSprite({ texture: tex.jocote, zIndex: 8, visible: false }),
        glow: createSprite({ texture: tex.glow, blend: 'additive', zIndex: 7, visible: false }),
    }));
    const breezes: TBreeze[] = [];
    const leaves = Array.from({ length: 26 }, () => ({ s: createSprite({ texture: tex.leaf, zIndex: 9, visible: false }), on: false, x: 0, y: 0, vy: 0, ph: 0, b: null as TBreeze | null }));
    const flies = Array.from({ length: 24 }, (_, i) => ({ s: createSprite({ texture: tex.glow, blend: 'additive', zIndex: 11, visible: false }), ph: Math.random() * TAU, sp: rnd(1.5, 3), slot: i % 3 }));
    const flyCore = flies.map(() => createSprite({ texture: tex.dot, zIndex: 12, visible: false }));
    const sign = createSprite({ texture: tex.sign, anchor: { x: 0.5, y: 1 }, zIndex: 4, visible: false });
    const signText = createText({ text: '', anchor: { x: 0.5, y: 0.5 }, tint: '#ffffff', zIndex: 4, visible: false, font: 'nacatamalon:thin' });
    const nest = createSprite({ texture: tex.nest, anchor: { x: 0.5, y: NEST_HOLE_Y / PIECE_H }, zIndex: 4, visible: false });

    // ---------- birds ----------
    const birds: TBird[] = [0, 1].map((i) => ({
        s: createSprite({ texture: tex.birds[i]![1]![2]!, anchor: { x: BIRD_CX / 40, y: BIRD_CY / 26 }, zIndex: 20 - i, visible: false }),
        twig: createSprite({ texture: tex.twig, anchor: { x: 0.2, y: 0.6 }, zIndex: 21 - i, visible: false }),
        tag: createText({ text: String(i + 1), anchor: { x: 0.5, y: 1 }, zIndex: 22, visible: false, font: 'nacatamalon:thin' }),
        on: i === 0, alive: true, y: H * 0.45, vy: 0, flapT: 1, x: BX, rot: 0, score: 0, dist: 0, jocotes: 0, landed: false, autoT: 0,
    }));
    tint(birds[0]!.tag, PLUMAJES[0]!.brow);
    tint(birds[1]!.tag, PLUMAJES[1]!.brow);

    // ---------- particles ----------
    const parts: TPart[] = Array.from({ length: 90 }, () => ({ s: createSprite({ texture: tex.dot, zIndex: 30, visible: false }), on: false, x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 0, max: 1, spin: 0 }));
    const part = (texture: TTexture, x: number, y: number, vx: number, vy: number, color: string, o: { g?: number; drag?: number; life?: number; add?: boolean; spin?: number } = {}) => {
        const p = parts.find((q) => !q.on);
        if (!p) return;
        Object.assign(p, { on: true, x, y, vx, vy, g: o.g ?? 0, drag: o.drag ?? 0, life: o.life ?? 0.6, max: o.life ?? 0.6, spin: o.spin ?? 0 });
        p.s.texture = texture;
        p.s.blend = o.add ? 'additive' : 'alpha';
        p.s.transform.rotation = Math.random() * TAU;
        p.s.visible = true;
        tint(p.s, color);
    };
    const feathers = (x: number, y: number, look: number) => {
        const pal = PLUMAJES[look]!;
        for (let i = 0; i < 12; i++) part(tex.feather, x, y, rnd(-90, 90), rnd(-130, 20), pick([pal.back, pal.rufous, pal.wing, pal.brow]), { g: 160, drag: 2.5, life: rnd(0.7, 1.3), spin: rnd(-8, 8) });
    };
    const sparkle = (x: number, y: number, c: string, n: number) => {
        for (let i = 0; i < n; i++) {
            const a = rnd(0, TAU);
            const v = rnd(30, 100);
            part(tex.dot, x, y, Math.cos(a) * v, Math.sin(a) * v, c, { drag: 4, life: rnd(0.3, 0.6), add: true });
        }
    };
    const splash = (x: number) => {
        for (let i = 0; i < 18; i++) part(tex.dot, x + rnd(-6, 6), GROUND_Y, rnd(-70, 70), rnd(-200, -60), '#d8f4ff', { g: 500, life: rnd(0.5, 0.9) });
    };

    // ---------- HUD and menus ----------
    const scoreShadow = createText({ text: '0', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 + 2, y: 10 }, tint: '#10202a', zIndex: 60, visible: false });
    const scoreText = createText({ text: '0', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 8 }, tint: '#ffffff', zIndex: 61, visible: false });
    const hudL = createText({ text: '', anchor: { x: 0, y: 0 }, transform: { x: 6, y: 4 }, tint: '#ffffff', zIndex: 61, visible: false, font: 'nacatamalon:thin' });
    const hudR = createText({ text: '', anchor: { x: 1, y: 0 }, transform: { x: W - 6, y: 4 }, tint: '#ffffff', zIndex: 61, visible: false, font: 'nacatamalon:thin' });
    const duelScores = [0, 1].map((i) => createText({ text: '', anchor: { x: i ? 1 : 0, y: 0 }, transform: { x: i ? W - 8 : 8, y: 6 }, zIndex: 61, visible: false }));
    duelScores.forEach((s, i) => tint(s, PLUMAJES[i]!.brow));
    const progBack = createSprite({ width: 120, height: 3, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 6 }, tint: 'rgba(0,0,0,0.45)', zIndex: 60, visible: false });
    const progFill = createSprite({ width: 1, height: 3, anchor: { x: 0, y: 0 }, transform: { x: W / 2 - 60, y: 6 }, tint: '#ffd040', zIndex: 61, visible: false });
    const breezeHint = createText({ text: '', anchor: { x: 1, y: 0.5 }, transform: { x: W - 8, y: 0 }, zIndex: 61, visible: false });
    const half = [0, 1].map((i) => createSprite({ width: W / 2, height: H, anchor: { x: 0, y: 0 }, transform: { x: i * (W / 2) }, zIndex: 55, visible: false }));
    half.forEach((s, i) => tint(s, PLUMAJES[i]!.wing, 0.14));
    const divider = createSprite({ width: 1, height: H, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 }, tint: 'rgba(255,255,255,0.35)', zIndex: 56, visible: false });

    const shade = createSprite({ width: W, height: H, anchor: { x: 0, y: 0 }, tint: 'rgba(8,16,24,0.6)', zIndex: 80, visible: false });
    const panel = createSprite({ width: 220, height: 100, tint: 'rgba(14,30,40,0.85)', zIndex: 81, visible: false });
    const panelEdge = createSprite({ width: 224, height: 104, zIndex: 80.5, visible: false });
    const big = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, zIndex: 90, visible: false });
    const sub = createText({ text: '', style: { maxWidth: 270, align: 'center' }, anchor: { x: 0.5, y: 0 }, zIndex: 90, visible: false, font: 'nacatamalon:thin' });
    const lines = Array.from({ length: 10 }, () => createText({ text: '', anchor: { x: 0.5, y: 0 }, zIndex: 92, visible: false }));
    const smalls = Array.from({ length: 10 }, () => createText({ text: '', anchor: { x: 0.5, y: 0 }, zIndex: 92, visible: false, font: 'nacatamalon:thin' }));
    const bars = Array.from({ length: 10 }, () => createSprite({ width: 10, height: 10, anchor: { x: 0.5, y: 0.5 }, zIndex: 89, visible: false }));
    const medals = Array.from({ length: 9 }, () => createSprite({ texture: tex.medals[0]!, zIndex: 93, visible: false }));
    const storyBird = createSprite({ texture: tex.birds[0]![0]![2]!, zIndex: 93, visible: false });

    const titleA = createText({ text: 'VUELO DEL', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 }, tint: '#ffffff', zIndex: 92, visible: false });
    const titleB = createText({ text: 'GUARDABARRANCO', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 }, tint: '#4ef0f0', zIndex: 92, visible: false });
    const titleBS = createText({ text: 'GUARDABARRANCO', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 + 2 }, tint: '#0a2a3a', zIndex: 91, visible: false });

    type TButton = { x: number; y: number; w: number; h: number; on: () => void };
    let buttons: TButton[] = [];
    const hideMenus = () => {
        buttons = [];
        for (const s of [shade, panel, panelEdge, big, sub, titleA, titleB, titleBS, storyBird, ...lines, ...smalls, ...bars, ...medals]) s.visible = false;
    };
    const setText = (s: TText, text: string, x: number, y: number, color: string, a = 1) => {
        s.text = text;
        s.transform.x = x;
        s.transform.y = y;
        s.visible = true;
        tint(s, color, a);
    };
    const menuLine = (i: number, text: string, y: number, selected: boolean, w: number, onTap?: () => void, color = '#ffffff', x = W / 2) => {
        setText(lines[i]!, (selected ? '▶ ' : '') + text, x, y, selected ? '#ffd040' : color);
        const b = bars[i]!;
        b.visible = true;
        b.width = w;
        b.height = 15;
        b.transform.x = x;
        b.transform.y = y + 4;
        tint(b, selected ? '#1a5a6a' : '#0e2430', selected ? 0.95 : 0.75);
        if (onTap) buttons.push({ x, y: y + 4, w, h: 15, on: onTap });
    };

    // ---------- the game's state ----------
    const st = guardaStore.state;
    let state: TState = 'title';
    let stateTime = 0;
    let t = 0;
    let mode: TMode = 'clasico';
    let tramo = 0;
    let titleSel = 0;
    let rutaSel = Math.min(7, Math.max(0, st.abiertos - 1));
    let pageI = 0;
    let paused = false;
    let pauseSel = 0;
    let dist = 0;
    let speed = 90;
    let nextAt = 0;
    let spawned = 0;
    let lastGy = H / 2;
    let finT = 0;
    let crashLine = '';
    let newRecord = false;
    let medalWon = 0;
    let signX = -1;
    let worldStopped = false;
    let breezeSound = 0;
    let rng = Math.random;
    /** Which obstacles of a stretch carry its five jocotes. */
    let jocoteSlots: number[] = [];
    const seeded = (seed: number) => {
        let s = seed >>> 0 || 1;
        return () => {
            s ^= s << 13;
            s ^= s >>> 17;
            s ^= s << 5;
            return (s >>> 0) / 4294967296;
        };
    };

    const T = () => TRAMOS[tramo]!;
    const twig = () => mode === 'ruta' && T().ramita;
    const level = () => Math.max(birds[0]!.score, mode === 'duelo' ? birds[1]!.score : 0);
    /** How hard the endless modes are, from the score. */
    const endless = () => {
        const s = level();
        return { speed: 92 + Math.min(32, s * 0.55), gap: Math.max(56, 74 - s * 0.3), spacing: Math.max(134, 166 - s * 0.6), brisa: s < 12 ? 0 : Math.min(0.32, 0.12 + s * 0.003) };
    };

    const resetWorld = () => {
        dist = 0;
        obs.forEach((o) => ((o.on = false), (o.top.visible = o.bot.visible = false)));
        jocotes.forEach((j) => ((j.on = false), (j.s.visible = j.glow.visible = false)));
        leaves.forEach((l) => ((l.on = false), (l.s.visible = false)));
        breezes.length = 0;
        spawned = 0;
        lastGy = (GROUND_Y + 16) / 2;
        signX = -1;
        sign.visible = signText.visible = nest.visible = false;
        worldStopped = false;
        nextAt = W + 30;
    };
    const resetBirds = () => {
        birds.forEach((b, i) => {
            b.on = i === 0 || mode === 'duelo';
            b.alive = true;
            b.y = mode === 'duelo' ? H * (i ? 0.56 : 0.38) : H * 0.45;
            b.vy = 0;
            b.flapT = 1;
            b.x = BX;
            b.rot = 0;
            b.score = 0;
            b.dist = 0;
            b.jocotes = 0;
            b.landed = false;
            b.s.visible = b.on;
            b.s.tint.a = 1;
        });
    };
    /** A new try: straight to the bird hovering, waiting for the first flap. */
    const newRun = () => {
        state = 'listo';
        stateTime = 0;
        paused = false;
        resetWorld();
        resetBirds();
        newRecord = false;
        if (mode === 'ruta') {
            rng = Math.random;
            speed = T().speed;
            jocoteSlots = Array.from({ length: JOCOTES_TRAMO }, (_, k) => Math.floor(((k + 0.5) * T().n) / JOCOTES_TRAMO));
            setLook(T().look, true);
            setPhase(T().phase, true);
        } else {
            // the duel's course is the same for both: one seed per duel
            rng = mode === 'duelo' ? seeded(1 + Math.floor(Math.random() * 1e6)) : Math.random;
            speed = endless().speed;
            if (START_POINTS > 0 && mode === 'clasico') birds[0]!.score = START_POINTS;
            setLook(Math.floor(level() / 20) % LOOKS.length, true);
            setPhase((Math.floor(level() / 50) % 3) as TPhase, true);
        }
        guardaStore.set((s) => void (s.intentos += 1));
        music.fade(1, 0.3);
    };
    const toTitle = () => {
        state = 'title';
        stateTime = 0;
        paused = false;
        resetWorld();
        birds.forEach((b) => (b.s.visible = b.twig.visible = b.tag.visible = false));
        setLook(0, true);
        setPhase(0, true);
        music.fade(1, 0.4);
    };

    // ---------- building the course ----------
    const spawnJocote = (x: number, y: number) => {
        const j = jocotes.find((q) => !q.on);
        if (!j) return;
        Object.assign(j, { on: true, x, y, t: Math.random() * TAU });
        j.s.visible = j.glow.visible = true;
    };
    const spawnObstacle = () => {
        const o = obs.find((q) => !q.on);
        if (!o) return;
        const ruta = mode === 'ruta';
        const p = ruta ? T() : endless();
        const look = ruta ? T().look : lookNext;
        const kinds = LOOKS[look]!.kinds;
        o.kind = kinds[spawned % kinds.length]!;
        // a breeze here? it gets a slightly wider gap, and never at the very start
        const windy = spawned >= 2 && (ALL_WIND || rng() < p.brisa);
        o.gap = p.gap + (windy ? 8 : 0);
        const lo = 26 + o.gap / 2;
        const hi = GROUND_Y - 14 - o.gap / 2;
        const reach = spawned === 0 ? 30 : 74;
        o.gy = clamp(lastGy + (rng() * 2 - 1) * reach, lo, hi);
        lastGy = o.gy;
        o.x = nextAt;
        o.on = true;
        o.index = spawned;
        o.passed = [false, false];
        o.top.texture = tex.pieces[o.kind].top;
        o.bot.texture = tex.pieces[o.kind].bot;
        o.top.visible = o.bot.visible = true;
        if (windy) {
            const dir = rng() < 0.5 ? -1 : 1;
            breezes.push({ x0: o.x - p.spacing * 0.55, x1: o.x + p.spacing * 0.9, dir, warned: false });
        }
        // jocotes: by the gap's edge (risky), or loose between two obstacles
        if (ruta) {
            const slot = jocoteSlots.indexOf(spawned);
            if (slot >= 0) {
                if (slot % 2) spawnJocote(o.x, o.gy + (rng() < 0.5 ? -1 : 1) * (o.gap / 2 - 10));
                else spawnJocote(o.x + p.spacing / 2, clamp(o.gy + (rng() * 2 - 1) * 40, 30, GROUND_Y - 24));
            }
        } else if (spawned > 0 && rng() < 0.32) {
            if (rng() < 0.5) spawnJocote(o.x, o.gy + (rng() < 0.5 ? -1 : 1) * (o.gap / 2 - 10));
            else spawnJocote(o.x + p.spacing / 2, clamp(o.gy + (rng() * 2 - 1) * 44, 30, GROUND_Y - 24));
        }
        spawned++;
        nextAt += p.spacing * (0.94 + rng() * 0.12);
        if (ruta && spawned >= T().n) signX = nextAt + 30;
    };

    // ---------- collisions ----------
    const circleRect = (cx: number, cy: number, r: number, x0: number, y0: number, x1: number, y1: number) => {
        const nx = clamp(cx, x0, x1);
        const ny = clamp(cy, y0, y1);
        return (cx - nx) ** 2 + (cy - ny) ** 2 < r * r;
    };
    const hits = (b: TBird) => {
        const cx = BX;
        const cy = b.y;
        for (const o of obs) {
            if (!o.on) continue;
            const sx = o.x - dist;
            if (Math.abs(sx - cx) > 40) continue;
            const k = PARTS[o.kind];
            const top = o.gy - o.gap / 2;
            const bot = o.gy + o.gap / 2;
            // a pixel and a half of mercy all round
            const m = 1.5;
            if (circleRect(cx, cy, BIRD_R, sx - k.top.capW / 2 + m, top - k.top.capH, sx + k.top.capW / 2 - m, top - m)) return true;
            if (circleRect(cx, cy, BIRD_R, sx - k.top.shaftW / 2 + m, -400, sx + k.top.shaftW / 2 - m, top - k.top.capH)) return true;
            if (circleRect(cx, cy, BIRD_R, sx - k.bot.capW / 2 + m, bot + m, sx + k.bot.capW / 2 - m, bot + k.bot.capH)) return true;
            if (circleRect(cx, cy, BIRD_R, sx - k.bot.shaftW / 2 + m, bot + k.bot.capH, sx + k.bot.shaftW / 2 - m, H + 50)) return true;
        }
        return false;
    };

    // ---------- flying ----------
    const flap = (b: TBird) => {
        if (!b.alive) return;
        b.vy = twig() ? FLAP_TWIG : FLAP;
        b.flapT = 0;
        sfx('flap', 0.7, rnd(0.92, 1.08));
        part(tex.dot, BX - 6, b.y + 4, rnd(-50, -20), rnd(20, 50), '#ffffff', { drag: 3, life: 0.25 });
    };
    const crash = (b: TBird, i: number) => {
        if (!b.alive) return;
        b.alive = false;
        b.vy = Math.min(b.vy, -60);
        sfx('crash');
        sfx('fall', 0.6);
        feathers(BX, b.y, i);
        buzz(60);
        shake = 0.25;
        flash = 0.12;
        if (mode !== 'duelo') worldStopped = true;
    };
    const land = (b: TBird) => {
        b.landed = true;
        b.y = GROUND_Y - 4;
        b.vy = 0;
        if (LOOKS[lookNext]!.water) {
            sfx('splash');
            splash(b.x);
        }
    };
    const breezeAt = (x: number) => breezes.find((z) => x >= z.x0 && x <= z.x1) ?? null;

    /** A little pilot for &auto: flaps when it sinks under the next gap's middle. */
    const autopilot = (b: TBird, i: number, dt: number) => {
        b.autoT -= dt;
        const next = obs.filter((o) => o.on && o.x - dist + 20 > BX).sort((a, c) => a.x - c.x)[0];
        const target = (next ? next.gy + 8 : H * 0.5) + (i ? 6 : 0);
        if (b.y > target && b.vy > -40 && b.autoT <= 0) {
            flap(b);
            b.autoT = 0.18;
        }
    };

    const endRun = () => {
        state = 'fin';
        stateTime = 0;
        finT = 0;
        if (mode === 'clasico') {
            const s = birds[0]!.score;
            if (s > st.record && !AUTO) {
                newRecord = true;
                guardaStore.set((x) => void (x.record = s));
                sfx('record');
            }
        } else if (mode === 'duelo') {
            guardaStore.set((x) => void (x.duelos += 1));
            sfx('win');
        }
        crashLine = pick(CRASH_LINES);
    };
    const reachGoal = () => {
        state = 'meta';
        stateTime = 0;
        const j = birds[0]!.jocotes;
        medalWon = j >= JOCOTES_TRAMO ? 3 : j >= 3 ? 2 : 1;
        sfx('win');
        guardaStore.set((s) => {
            s.medallas[tramo] = Math.max(s.medallas[tramo] ?? 0, medalWon);
            s.abiertos = Math.max(s.abiertos, Math.min(8, tramo + 2));
            if (tramo === 7) s.nido = 1;
        });
        sparkle(BX, birds[0]!.y, '#ffd040', 24);
    };

    let shake = 0;
    let flash = 0;
    const flashSprite = createSprite({ width: W, height: H, anchor: { x: 0, y: 0 }, tint: '#ffffff', zIndex: 70, visible: false });

    const step = (dt: number) => {
        const ruta = mode === 'ruta';
        if (!ruta) {
            const e = endless();
            speed += (e.speed - speed) * Math.min(1, dt);
            // the place changes every 20 points, the time of day every 50
            setLook(Math.floor(level() / 20) % LOOKS.length);
            setPhase((Math.floor(level() / 50) % 3) as TPhase);
        }
        const anyAlive = birds.some((b) => b.on && b.alive);
        if (!worldStopped && anyAlive) dist += speed * dt;
        // the course ahead
        if (!worldStopped) while (nextAt - dist < W + 40 && (!ruta || spawned < T().n)) spawnObstacle();
        for (const o of obs) if (o.on && o.x - dist < -60) ((o.on = false), (o.top.visible = o.bot.visible = false));
        for (let i = breezes.length - 1; i >= 0; i--) if (breezes[i]!.x1 - dist < -20) breezes.splice(i, 1);
        // the birds
        birds.forEach((b, i) => {
            if (!b.on) return;
            if (b.alive) {
                if (AUTO) autopilot(b, i, dt);
                const z = breezeAt(dist + BX);
                const g = (twig() ? GRAV_TWIG : GRAV) + (z ? z.dir * WIND : 0);
                b.vy = Math.min(MAX_FALL, b.vy + g * dt);
                b.y += b.vy * dt;
                b.flapT += dt;
                if (b.y < 6) {
                    b.y = 6;
                    b.vy = Math.max(0, b.vy);
                }
                b.dist = dist;
                // points: one per obstacle passed
                for (const o of obs)
                    if (o.on && !o.passed[i] && o.x - dist + pieceW(o.kind) / 2 < BX - BIRD_R) {
                        o.passed[i] = true;
                        b.score++;
                        if (i === 0 || mode === 'duelo') sfx('point', 0.7, i ? 1.12 : 1);
                    }
                // jocotes
                for (const j of jocotes)
                    if (j.on && Math.hypot(j.x - dist - BX, j.y - b.y) < BIRD_R + 5) {
                        j.on = false;
                        j.s.visible = j.glow.visible = false;
                        b.jocotes++;
                        if (!ruta) b.score += 2;
                        sfx('jocote');
                        sparkle(BX, j.y, '#ffb040', 10);
                        popText(BX + 8, j.y - 10, ruta ? '●' : '+2');
                    }
                if (!DIOS && hits(b)) crash(b, i);
                if (b.y + BIRD_R >= GROUND_Y) {
                    if (DIOS) {
                        b.y = GROUND_Y - BIRD_R;
                        b.vy = FLAP;
                    } else {
                        crash(b, i);
                        land(b);
                    }
                }
                // the end of a stretch: past the town's sign (or into the nest)
                if (ruta && signX > 0 && b.alive && dist + BX > signX + (tramo === 7 ? -70 : 10)) reachGoal();
            } else if (!b.landed) {
                b.vy = Math.min(MAX_FALL * 1.3, b.vy + GRAV * 1.2 * dt);
                b.y += b.vy * dt;
                if (b.y >= GROUND_Y - 4) land(b);
            } else if (mode === 'duelo') b.x -= speed * dt * (anyAlive ? 1 : 0);
        });
        // a breeze coming: leaves blow in it a moment before, and a whoosh
        for (const z of breezes) {
            const sx = z.x0 - dist;
            if (!z.warned && sx < W + 20) {
                z.warned = true;
                if (breezeSound <= 0) {
                    sfx('wind', 0.8);
                    breezeSound = 0.8;
                }
            }
            if (sx < W + 10 && z.x1 - dist > -10 && Math.random() < dt * 22) {
                const l = leaves.find((q) => !q.on);
                if (l) {
                    Object.assign(l, { on: true, x: rnd(Math.max(sx, 0), Math.min(z.x1 - dist, W + 10)) + dist, y: z.dir < 0 ? GROUND_Y - rnd(0, 30) : rnd(20, 50), vy: z.dir * rnd(50, 90), ph: rnd(0, TAU), b: z });
                    l.s.visible = true;
                    tint(l.s, pick(['#8ac040', '#c8a040', '#e07a30', '#6aa040']));
                }
            }
        }
        if (!anyAlive && birds.every((b) => !b.on || b.landed) && state === 'vuelo') endRun();
    };

    // little floating words: +2, ●
    const pops = Array.from({ length: 6 }, () => ({ s: createText({ text: '', anchor: { x: 0.5, y: 0.5 }, zIndex: 40, visible: false, font: 'nacatamalon:thin' }), t: 0 }));
    const popText = (x: number, y: number, text: string) => {
        const p = pops.find((q) => q.t <= 0) ?? pops[0]!;
        p.t = 0.8;
        setText(p.s, text, x, y, '#ffd060');
    };

    // ---------- drawing the world ----------
    const render = (dt: number) => {
        drawScenery(dt, dist);
        const sh = shake > 0 ? Math.round(rnd(-2, 2)) : 0;
        const dark = night();
        const objTint = mix(dayTint, '#ffffff', 0.25);
        for (const o of obs) {
            if (!o.on) {
                o.top.visible = o.bot.visible = false;
                continue;
            }
            const sx = Math.round(o.x - dist) + sh;
            o.top.transform.x = o.bot.transform.x = sx;
            o.top.transform.y = Math.round(o.gy - o.gap / 2);
            o.bot.transform.y = Math.round(o.gy + o.gap / 2);
            tint(o.top, objTint);
            tint(o.bot, objTint);
        }
        // fireflies at night, three in every gap on screen, lighting its edges
        let fi = 0;
        const onScreen = obs.filter((o) => o.on && o.x - dist > -30 && o.x - dist < W + 30);
        if (dark)
            for (const o of onScreen)
                for (let k = 0; k < 3 && fi < flies.length; k++, fi++) {
                    const f = flies[fi]!;
                    const edge = k === 0 ? -1 : k === 1 ? 1 : 0;
                    const x = o.x - dist + Math.sin(t * f.sp + f.ph) * 14;
                    const y = o.gy + edge * (o.gap / 2 - 6) + Math.cos(t * f.sp * 1.3 + f.ph) * 5;
                    const a = 0.55 + Math.sin(t * 7 + f.ph) * 0.35;
                    f.s.visible = flyCore[fi]!.visible = true;
                    f.s.transform.x = flyCore[fi]!.transform.x = x;
                    f.s.transform.y = flyCore[fi]!.transform.y = y;
                    f.s.transform.scaleX = f.s.transform.scaleY = 1.6;
                    tint(f.s, '#c8ff50', a * 0.8);
                    tint(flyCore[fi]!, '#f8ffc0', a);
                }
        for (; fi < flies.length; fi++) flies[fi]!.s.visible = flyCore[fi]!.visible = false;
        // jocotes bob and shine
        for (const j of jocotes) {
            if (!j.on) continue;
            j.t += dt;
            const sx = j.x - dist;
            if (sx < -20) {
                j.on = false;
                j.s.visible = j.glow.visible = false;
                continue;
            }
            j.s.transform.x = j.glow.transform.x = sx + sh;
            j.s.transform.y = j.glow.transform.y = j.y + Math.sin(j.t * 4) * 2;
            j.s.transform.rotation = Math.sin(j.t * 3) * 0.2;
            tint(j.glow, '#ffa040', dark ? 0.8 : 0.45);
            tint(j.s, dark ? '#d8c8c0' : '#ffffff');
        }
        // leaves in the breezes
        for (const l of leaves) {
            if (!l.on) continue;
            l.ph += dt * 8;
            l.x += Math.sin(l.ph) * 20 * dt - 30 * dt;
            l.y += l.vy * dt;
            const sx = l.x - dist;
            if (sx < -10 || l.y < -10 || l.y > GROUND_Y + 4 || (l.b && (l.x < l.b.x0 - 30 || l.x > l.b.x1 + 30))) {
                l.on = false;
                l.s.visible = false;
                continue;
            }
            l.s.transform.x = sx;
            l.s.transform.y = l.y;
            l.s.transform.rotation = l.ph * 0.6;
            l.s.transform.scaleY = Math.abs(Math.sin(l.ph));
        }
        // the end of a stretch: a town sign, or the nest in the cliff
        if (mode === 'ruta' && signX > 0 && state !== 'title') {
            const sx = signX - dist;
            const last = tramo === 7;
            sign.visible = !last && sx < W + 40;
            signText.visible = sign.visible;
            nest.visible = last && sx < W + 60;
            sign.transform.x = signText.transform.x = sx;
            sign.transform.y = GROUND_Y + 2;
            signText.transform.y = GROUND_Y - 48;
            signText.text = TRAMOS[tramo + 1] ? LOOKS[TRAMOS[tramo + 1]!.look]!.name : '';
            nest.transform.x = sx + 20;
            nest.transform.y = H * 0.45;
            tint(sign, objTint);
            tint(nest, objTint);
        } else sign.visible = signText.visible = nest.visible = false;
        // the birds
        const showBirds = state === 'listo' || state === 'vuelo' || state === 'fin' || state === 'meta' || (paused && state !== 'title');
        birds.forEach((b, i) => {
            const on = b.on && showBirds && b.x > -30;
            b.s.visible = on;
            b.twig.visible = on && twig() && b.alive;
            b.tag.visible = on && mode === 'duelo';
            if (!on) return;
            let y = b.y;
            if (state === 'listo') y = b.y + Math.sin(t * 5 + i * 2) * 4;
            // nose up after a flap, down as he falls
            const want = b.alive ? clamp(b.vy / 380, -0.42, 1.1) : b.landed ? 1.35 : clamp(b.vy / 200, 0, 1.5);
            b.rot += (want - b.rot) * Math.min(1, dt * (b.vy < 0 ? 18 : 6));
            const wing = !b.alive ? 1 : state === 'listo' ? Math.floor(t * 9) % 3 : b.flapT < 0.06 ? 0 : b.flapT < 0.14 ? 2 : b.flapT < 0.24 ? 1 : b.vy > 150 ? 0 : Math.floor(t * 8) % 3 === 0 ? 2 : 1;
            // the tail swings like a pendulum, lagging the flaps
            const tail = clamp(Math.sin(t * 5 + i) * 0.3 - b.vy * 0.0012, -0.45, 0.45);
            const ti = Math.round((tail + 0.45) / 0.225);
            b.s.texture = tex.birds[i]![wing]![clamp(ti, 0, 4)]!;
            b.s.transform.x = b.x + sh;
            b.s.transform.y = y;
            b.s.transform.rotation = b.rot;
            tint(b.s, dark ? '#c8d0f0' : '#ffffff', mode === 'duelo' && i === 1 ? 0.92 : 1);
            if (b.twig.visible) {
                const c = Math.cos(b.rot);
                const s = Math.sin(b.rot);
                b.twig.transform.x = b.x + c * 12 - s * -1;
                b.twig.transform.y = y + s * 12 + c * -1;
                b.twig.transform.rotation = b.rot;
                tint(b.twig, dark ? '#c8d0f0' : '#ffffff');
            }
            b.tag.transform.x = b.x;
            b.tag.transform.y = y - 10;
        });
        // particles
        for (const p of parts) {
            if (!p.on) continue;
            p.life -= dt;
            if (p.life <= 0) {
                p.on = false;
                p.s.visible = false;
                continue;
            }
            p.vy += p.g * dt;
            const f = Math.exp(-p.drag * dt);
            p.vx *= f;
            p.vy *= f;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.s.transform.x = p.x;
            p.s.transform.y = p.y;
            p.s.transform.rotation += p.spin * dt;
            p.s.tint.a = Math.min(1, (p.life / p.max) * 2);
        }
        for (const p of pops) {
            if (p.t <= 0) {
                p.s.visible = false;
                continue;
            }
            p.t -= dt;
            p.s.transform.y -= 20 * dt;
            p.s.tint.a = Math.min(1, p.t * 3);
        }
        flash = Math.max(0, flash - dt);
        flashSprite.visible = flash > 0;
        flashSprite.tint.a = flash * 4;
        vignette.visible = state === 'vuelo' || state === 'listo' || state === 'fin';
        vignette.tint.a = dark ? 1 : 0.5;
    };

    // ---------- HUD ----------
    const drawHud = () => {
        const play = state === 'listo' || state === 'vuelo' || state === 'fin' || state === 'meta';
        const solo = mode !== 'duelo';
        scoreText.visible = scoreShadow.visible = play && solo && mode === 'clasico';
        scoreText.text = scoreShadow.text = String(birds[0]!.score);
        hudL.visible = hudR.visible = play && mode === 'ruta';
        progBack.visible = progFill.visible = play && mode === 'ruta';
        duelScores.forEach((s, i) => {
            s.visible = play && mode === 'duelo';
            s.text = (i === 0 ? 'Chepito: ' : 'Chepita: ') + birds[i]!.score;
        });
        if (mode === 'ruta') {
            hudL.text = 'Tramo ' + (tramo + 1) + ': ' + LOOKS[T().look]!.name;
            hudR.text = '● ' + birds[0]!.jocotes + '/' + JOCOTES_TRAMO;
            tint(hudR, birds[0]!.jocotes >= JOCOTES_TRAMO ? '#ffd040' : '#ffb080');
            const pr = Math.min(1, birds[0]!.score / T().n);
            progFill.width = Math.max(1, 120 * pr);
            progBack.transform.y = progFill.transform.y = 16;
        }
        // a breeze ahead: an arrow at the right edge
        const z = breezes.find((q) => q.x0 - dist < W && q.x1 - dist > BX);
        breezeHint.visible = play && state === 'vuelo' && !!z;
        if (z) {
            breezeHint.text = z.dir < 0 ? '↑ brisa' : '↓ brisa';
            breezeHint.transform.y = z.dir < 0 ? GROUND_Y - 12 : 30;
            tint(breezeHint, '#e8ffd0', 0.6 + Math.sin(t * 10) * 0.3);
        }
        const showHalves = mode === 'duelo' && state === 'listo';
        half.forEach((s) => (s.visible = showHalves));
        divider.visible = showHalves;
    };

    // ---------- menus ----------
    const box = (w: number, h: number, y: number, edge = '#4ef0f0') => {
        panel.visible = panelEdge.visible = true;
        panel.width = w;
        panel.height = h;
        panelEdge.width = w + 4;
        panelEdge.height = h + 4;
        panel.transform.x = panelEdge.transform.x = W / 2;
        panel.transform.y = panelEdge.transform.y = y;
        tint(panelEdge, edge, 0.8);
    };
    const tapHint = (text: string, y: number) => setText(smalls[9]!, text, W / 2, y, '#c8e8f0', 0.6 + Math.sin(t * 5) * 0.35);
    const TAP = MOBILE ? 'Tocá la pantalla o A' : 'Espacio, flecha arriba o clic';
    const drawMenus = () => {
        hideMenus();
        if (state === 'title') {
            shade.visible = true;
            shade.tint.a = 0.35;
            const y0 = Math.round(H / 2 - 100);
            titleA.visible = titleB.visible = titleBS.visible = true;
            titleA.transform.y = y0 + 6;
            titleB.transform.y = y0 + 24;
            titleBS.transform.y = y0 + 26;
            storyBird.visible = true;
            storyBird.texture = tex.birds[0]![Math.floor(t * 8) % 3]![Math.round((Math.sin(t * 4) * 0.3 + 0.45) / 0.225)]!;
            storyBird.transform.x = W / 2 + Math.sin(t * 0.9) * 120;
            storyBird.transform.y = y0 + 64 + Math.sin(t * 3) * 6;
            storyBird.transform.scaleX = Math.cos(t * 0.9) >= 0 ? 1 : -1;
            const opts = ['Clásico', 'Ruta al Nido', 'Duelo de Ramas', 'Salir'];
            opts.forEach((o, i) => menuLine(i, o, y0 + 90 + i * 18, titleSel === i, 160, () => ((titleSel = i), chooseTitle())));
            const desc = ['Infinito: solo el récord.', 'Ocho tramos hasta el nido de la familia.', 'Dos en un teléfono: cada quien toca su mitad.', 'Volver a la consola.'][titleSel]!;
            setText(smalls[0]!, desc, W / 2, y0 + 164, '#c8e8f0');
            const oros = st.medallas.filter((m) => m >= 3).length;
            setText(smalls[1]!, 'Récord: ' + (st.record || '-') + '   ·   Ruta: ' + st.medallas.filter((m) => m > 0).length + '/8   ·   Oros: ' + oros + (st.nido ? '   ·   ¡En el nido!' : ''), W / 2, y0 + 180, '#ffe9a0');
        } else if (state === 'historia' || state === 'final') {
            shade.visible = true;
            shade.tint.a = 0.55;
            const pages = state === 'historia' ? HISTORIA : FINAL;
            box(300, 96, H / 2 + 6);
            storyBird.visible = true;
            storyBird.texture = tex.birds[0]![state === 'final' ? 1 : Math.floor(t * 8) % 3]![Math.round((Math.sin(t * 4) * 0.3 + 0.45) / 0.225)]!;
            storyBird.transform.x = W / 2;
            storyBird.transform.y = H / 2 - 66 + Math.sin(t * 3) * 3;
            storyBird.transform.scaleX = 1.5;
            storyBird.transform.scaleY = 1.5;
            setText(lines[0]!, state === 'historia' ? 'Chepito se cayó del nido' : '¡En el nido!', W / 2, H / 2 - 34, '#4ef0f0');
            sub.visible = true;
            sub.text = pages[pageI]!;
            sub.transform.x = W / 2;
            sub.transform.y = H / 2 - 16;
            tint(sub, '#ffffff');
            setText(smalls[0]!, pageI + 1 + ' / ' + pages.length, W / 2, H / 2 + 28, '#8ab0c0');
            tapHint(TAP + ' para seguir' + (state === 'historia' && st.historia ? '  ·  B: saltar' : ''), H / 2 + 41);
            buttons.push({ x: W / 2, y: H / 2, w: W, h: H, on: nextPage });
        } else if (state === 'rutas') {
            shade.visible = true;
            shade.tint.a = 0.7;
            setText(lines[9]!, 'Ruta al Nido', W / 2, 8, '#4ef0f0');
            const rowH = Math.min(22, (H - 60) / 8);
            TRAMOS.forEach((tr, i) => {
                const y = 28 + i * rowH;
                const open = i < st.abiertos;
                const name = (i + 1) + '. ' + LOOKS[tr.look]!.name + (tr.ramita ? '  (ramita)' : '');
                menuLine(i, open ? name : (i + 1) + '. ???', y, rutaSel === i, 220, open ? () => ((rutaSel = i), chooseRuta()) : undefined, open ? '#ffffff' : '#6a7a88');
                const m = medals[i]!;
                m.visible = true;
                m.texture = tex.medals[st.medallas[i] ?? 0]!;
                m.transform.x = W / 2 + 124;
                m.transform.y = y + 4;
            });
            setText(smalls[0]!, TRAMOS[rutaSel]!.line, W / 2, 28 + 8 * rowH + 2, '#c8e8f0');
            setText(smalls[1]!, 'Medallas: bronce al llegar · plata con 3 jocotes · oro con los 5', W / 2, H - 14, '#8ab0c0');
        } else if (state === 'tramo') {
            shade.visible = true;
            shade.tint.a = 0.5;
            const tr = T();
            box(300, 110, H / 2);
            setText(smalls[0]!, 'Tramo ' + (tramo + 1) + ' de 8', W / 2, H / 2 - 50, '#8ab0c0');
            setText(lines[0]!, LOOKS[tr.look]!.name, W / 2, H / 2 - 38, '#4ef0f0');
            sub.visible = true;
            sub.text = tr.line;
            sub.transform.x = W / 2;
            sub.transform.y = H / 2 - 20;
            tint(sub, '#ffffff');
            const m = medals[8]!;
            m.visible = true;
            m.texture = tex.medals[st.medallas[tramo] ?? 0]!;
            m.transform.x = W / 2;
            m.transform.y = H / 2 + 14;
            setText(smalls[1]!, ['Sin medalla todavía', 'Bronce', 'Plata', 'Oro'][st.medallas[tramo] ?? 0]!, W / 2, H / 2 + 25, MEDAL_COLORS[st.medallas[tramo] ?? 0] === '#3a3448' ? '#8ab0c0' : MEDAL_COLORS[st.medallas[tramo] ?? 0]!);
            tapHint(TAP + ' para volar', H / 2 + 40);
            buttons.push({ x: W / 2, y: H / 2, w: W, h: H, on: () => newRun() });
        } else if (state === 'listo') {
            if (mode === 'duelo') {
                setText(lines[0]!, '¡Duelo de Ramas!', W / 2, 26, '#ffffff');
                setText(smalls[0]!, MOBILE ? 'Chepito: tocá acá' : 'Chepito: W o Espacio', W / 4, H - 46, PLUMAJES[0]!.brow);
                setText(smalls[1]!, MOBILE ? 'Chepita: tocá acá' : 'Chepita: flecha ↑ o L', (W * 3) / 4, H - 46, PLUMAJES[1]!.brow);
                tapHint('El que llega más lejos gana', H - 32);
            } else {
                setText(lines[0]!, mode === 'ruta' ? LOOKS[T().look]!.name : '¡A volar!', W / 2, H / 2 - 62, '#ffffff');
                tapHint(TAP + ' para aletear', H / 2 + 36);
                if (twig()) setText(smalls[0]!, 'Con la ramita cae más rápido', W / 2, H / 2 + 50, '#ffd8a0');
            }
        } else if (state === 'fin') {
            const ready = finT > 0.45;
            if (mode === 'duelo') {
                const [a, b] = birds;
                const win = a!.score !== b!.score ? (a!.score > b!.score ? 0 : 1) : a!.dist !== b!.dist ? (a!.dist > b!.dist ? 0 : 1) : -1;
                box(240, 80, H / 2);
                setText(lines[0]!, win < 0 ? '¡Empate!' : win === 0 ? '¡Ganó Chepito!' : '¡Ganó Chepita!', W / 2, H / 2 - 30, win < 0 ? '#ffffff' : PLUMAJES[win]!.brow);
                setText(smalls[0]!, 'Chepito ' + a!.score + '   ·   Chepita ' + b!.score, W / 2, H / 2 - 12, '#ffffff');
                if (ready) tapHint('Toquen para la revancha   ·   B: salir', H / 2 + 14);
            } else if (mode === 'clasico') {
                box(220, 88, H / 2 + 4);
                setText(lines[0]!, crashLine, W / 2, H / 2 - 32, '#ffd040');
                setText(smalls[0]!, 'Puntos: ' + birds[0]!.score + '     Récord: ' + st.record, W / 2, H / 2 - 12, '#ffffff');
                if (newRecord) setText(lines[1]!, '¡Nuevo récord!', W / 2, H / 2 + 2, '#4ef0f0', 0.7 + Math.sin(t * 8) * 0.3);
                if (ready) tapHint('Tocá para volver a volar   ·   B: menú', H / 2 + 26);
            } else {
                box(240, 88, H / 2 + 4);
                setText(lines[0]!, crashLine, W / 2, H / 2 - 32, '#ffd040');
                setText(smalls[0]!, LOOKS[T().look]!.name + ': ' + birds[0]!.score + ' de ' + T().n + '   ·   Jocotes: ' + birds[0]!.jocotes, W / 2, H / 2 - 12, '#ffffff');
                if (ready) tapHint('Tocá para intentar otra vez   ·   B: tramos', H / 2 + 22);
            }
            buttons.push({ x: W / 2, y: H / 2, w: W, h: H, on: () => ready && afterFin() });
        } else if (state === 'meta' && (tramo < 7 || stateTime > 1.8)) {
            const ready = stateTime > (tramo === 7 ? 2.4 : 0.8);
            box(260, 104, H / 2 + 4, MEDAL_COLORS[medalWon]);
            setText(lines[0]!, tramo === 7 ? '¡Llegó al nido!' : '¡Llegó a ' + LOOKS[TRAMOS[tramo + 1]!.look]!.name + '!', W / 2, H / 2 - 38, '#ffffff');
            const m = medals[8]!;
            m.visible = true;
            m.texture = tex.medals[medalWon]!;
            m.transform.x = W / 2;
            m.transform.y = H / 2 - 6;
            m.transform.scaleX = m.transform.scaleY = 1.5 + Math.max(0, (tramo === 7 ? 2.4 : 0.6) - stateTime) * 2;
            setText(smalls[0]!, ['', 'Medalla de bronce', 'Medalla de plata', '¡Medalla de oro!'][medalWon]! + '   ·   Jocotes: ' + birds[0]!.jocotes + '/' + JOCOTES_TRAMO, W / 2, H / 2 + 12, MEDAL_COLORS[medalWon]!);
            if (ready) tapHint(tramo === 7 ? 'Tocá para ver el final' : 'Tocá para el siguiente tramo   ·   B: tramos', H / 2 + 34);
            buttons.push({ x: W / 2, y: H / 2, w: W, h: H, on: () => ready && afterMeta() });
        }
        if (paused) {
            hideMenus();
            shade.visible = true;
            shade.tint.a = 0.65;
            setText(lines[9]!, 'Pausa', W / 2, H / 2 - 48, '#4ef0f0');
            ['Seguir', 'Volver a empezar', mode === 'ruta' ? 'Elegir tramo' : 'Salir al inicio'].forEach((o, i) => menuLine(i, o, H / 2 - 22 + i * 20, pauseSel === i, 170, () => ((pauseSel = i), choosePause())));
        }
        if (medals[8]!.visible === false) medals[8]!.transform.scaleX = medals[8]!.transform.scaleY = 1;
        if (state !== 'historia' && state !== 'final') storyBird.transform.scaleY = 1;
    };

    // ---------- choices ----------
    const chooseTitle = () => {
        sfx('go');
        if (titleSel === 3) {
            salirAlMenu(() => scene.change('Menu'));
            return;
        }
        mode = titleSel === 0 ? 'clasico' : titleSel === 1 ? 'ruta' : 'duelo';
        if (mode === 'ruta') {
            if (!st.historia) {
                state = 'historia';
                pageI = 0;
            } else state = 'rutas';
            stateTime = 0;
        } else newRun();
    };
    const nextPage = () => {
        sfx('blip');
        pageI++;
        const pages = state === 'historia' ? HISTORIA : FINAL;
        if (pageI < pages.length) return;
        if (state === 'historia') {
            guardaStore.set((s) => void (s.historia = 1));
            state = 'tramo';
            tramo = 0;
            rutaSel = 0;
        } else toTitle();
        stateTime = 0;
    };
    const chooseRuta = () => {
        if (rutaSel >= st.abiertos) return;
        sfx('go');
        tramo = rutaSel;
        state = 'tramo';
        stateTime = 0;
        setLook(T().look, true);
        setPhase(T().phase, true);
    };
    const afterFin = () => {
        sfx('go');
        newRun();
    };
    const afterMeta = () => {
        sfx('go');
        if (tramo === 7) {
            state = 'final';
            pageI = 0;
        } else {
            tramo++;
            rutaSel = tramo;
            state = 'tramo';
            setLook(T().look);
            setPhase(T().phase);
        }
        stateTime = 0;
    };
    const choosePause = () => {
        sfx('go');
        paused = false;
        if (pauseSel === 1) newRun();
        else if (pauseSel === 2) {
            if (mode === 'ruta') {
                state = 'rutas';
                stateTime = 0;
                resetWorld();
            } else toTitle();
        }
        music.fade(1, 0.3);
    };
    const back = () => {
        sfx('blip');
        if (state === 'rutas') toTitle();
        else if (state === 'tramo' || (mode === 'ruta' && (state === 'fin' || state === 'meta'))) {
            state = 'rutas';
            stateTime = 0;
            resetWorld();
            setLook(T().look, true);
        } else if (state === 'historia') {
            guardaStore.set((s) => void (s.historia = 1));
            state = 'rutas';
            stateTime = 0;
        } else toTitle();
    };

    // ---------- for tests ----------
    const api = {
        estado: () => (paused ? 'pausa' : state),
        modo: () => mode,
        puntos: () => birds.map((b) => b.score),
        pajaros: () => birds.filter((b) => b.on).map((b) => ({ y: Math.round(b.y), vy: Math.round(b.vy), vivo: b.alive, jocotes: b.jocotes })),
        obstaculos: () => obs.filter((o) => o.on).map((o) => ({ x: Math.round(o.x - dist), gy: Math.round(o.gy), gap: Math.round(o.gap), kind: o.kind })),
        brisas: () => breezes.map((z) => ({ x0: Math.round(z.x0 - dist), x1: Math.round(z.x1 - dist), dir: z.dir })),
        lugar: () => LOOKS[lookNext]!.name,
        hora: () => ['día', 'tarde', 'noche'][phaseNext],
        tramo: () => tramo + 1,
        aletear: (i = 0) => flap(birds[i]!),
    };
    (window as unknown as { __guarda: typeof api }).__guarda = api;

    // ---------- start ----------
    toTitle();
    if (START_DUEL) {
        mode = 'duelo';
        newRun();
    } else if (START_RUTA > 0) {
        mode = 'ruta';
        tramo = START_RUTA - 1;
        rutaSel = tramo;
        if (START_PLAY || AUTO) newRun();
        else {
            state = 'tramo';
            setLook(T().look, true);
            setPhase(T().phase, true);
        }
    } else if (START_PLAY || START_POINTS > 0 || AUTO) {
        mode = 'clasico';
        newRun();
    }
    if (START_FINAL) {
        mode = 'ruta';
        tramo = 7;
        state = 'final';
        pageI = 0;
        setLook(7, true);
        setPhase(1, true);
    }
    if (START_FIN && (state as TState) === 'listo') {
        state = 'vuelo';
        birds.forEach((b) => b.on && crash(b, birds.indexOf(b)));
        birds.forEach((b) => b.on && land(b));
        endRun();
        finT = 1;
    }

    useUpdate((delta) => {
        const dt = Math.min(delta, 1 / 30);
        t += dt;
        stateTime += dt;
        input.poll();
        breezeSound = Math.max(0, breezeSound - dt);
        shake = Math.max(0, shake - dt);
        const taps = presses.splice(0);
        // one flap: A, the space bar, up, or a tap anywhere on the screen
        const kb = (k: string) => keys.justPressed(k);
        const fire = actions.justPressed('fire') || actions.justPressed('up') || taps.length > 0 || pads.some((p) => p.connected && p.justPressed('a'));
        const startKey = actions.justPressed('pause') && !kb('Enter');
        const enter = !MOBILE && kb('Enter');
        const backKey = actions.justPressed('dash') || (!MOBILE && kb('Escape'));
        const tapped = () => {
            const tap = taps[0];
            if (!tap) return false;
            const b = buttons.find((q) => Math.abs(tap.x - q.x) <= q.w / 2 && Math.abs(tap.y - q.y) <= q.h / 2);
            if (!b) return false;
            b.on();
            return true;
        };

        if (paused) {
            if (pressed('up')) (pauseSel = (pauseSel + 2) % 3), sfx('blip');
            if (pressed('down')) (pauseSel = (pauseSel + 1) % 3), sfx('blip');
            if (startKey || backKey) {
                paused = false;
                music.fade(1, 0.3);
            } else if (actions.justPressed('fire') || enter) choosePause();
            else tapped();
            drawMenus();
            drawHud();
            render(0);
            return;
        }

        if (state === 'title') {
            dist += 30 * dt;
            if (pressed('up')) (titleSel = (titleSel + 3) % 4), sfx('blip');
            if (pressed('down')) (titleSel = (titleSel + 1) % 4), sfx('blip');
            if (backKey) salirAlMenu(() => scene.change('Menu'));
            else if (actions.justPressed('fire') || startKey || enter) chooseTitle();
            else tapped();
        } else if (state === 'historia' || state === 'final') {
            dist += 30 * dt;
            if (backKey && state === 'historia' && st.historia) back();
            else if (stateTime > 0.3 && (actions.justPressed('fire') || startKey || enter || taps.length)) nextPage();
        } else if (state === 'rutas') {
            dist += 30 * dt;
            if (pressed('up')) (rutaSel = (rutaSel + 7) % 8), sfx('blip');
            if (pressed('down')) (rutaSel = (rutaSel + 1) % 8), sfx('blip');
            setLook(TRAMOS[rutaSel]!.look);
            setPhase(TRAMOS[rutaSel]!.phase);
            if (backKey) back();
            else if (actions.justPressed('fire') || startKey || enter) chooseRuta();
            else tapped();
        } else if (state === 'tramo') {
            dist += 30 * dt;
            if (backKey) back();
            else if (stateTime > 0.25 && (actions.justPressed('fire') || startKey || enter || taps.length)) newRun();
        } else if (state === 'listo' || state === 'vuelo') {
            if (startKey || (backKey && state === 'vuelo')) {
                paused = true;
                pauseSel = 0;
                music.fade(0.4, 0.3);
                sfx('blip');
            } else if (backKey && state === 'listo') back();
            else {
                // who flapped: in the duel each player has their keys, pad and half of the screen
                const flaps = [false, false];
                if (mode === 'duelo') {
                    flaps[0] = kb('w') || kb('W') || kb('Space') || kb(' ') || kb('j') || (actions.justPressed('fire') && !(pads[1]!.connected && pads[1]!.justPressed('a'))) || (pads[0]!.connected && pads[0]!.justPressed('a')) || taps.some((p) => p.x < W / 2);
                    flaps[1] = kb('ArrowUp') || kb('l') || kb('L') || (pads[1]!.connected && pads[1]!.justPressed('a')) || taps.some((p) => p.x >= W / 2);
                } else flaps[0] = fire;
                if (state === 'listo') {
                    // the ground keeps rolling while he hovers; the first flap starts the run
                    dist += speed * dt * 0.5;
                    nextAt = dist + W + 30;
                    if ((flaps[0] || flaps[1] || (AUTO && stateTime > 0.6)) && stateTime > 0.15) {
                        state = 'vuelo';
                        stateTime = 0;
                        birds.forEach((b, i) => {
                            b.y = b.y + Math.sin(t * 5 + i * 2) * 4;
                            if (b.on && (flaps[i] || mode !== 'duelo' || AUTO)) flap(b);
                        });
                    }
                } else {
                    birds.forEach((b, i) => flaps[i] && b.on && flap(b));
                    step(dt);
                }
            }
        } else if (state === 'fin') {
            finT += dt;
            step(dt);
            if (backKey && finT > 0.3) back();
            else if (finT > 0.45 && (fire || startKey || enter)) afterFin();
        } else if (state === 'meta') {
            // he flies on a little past the goal; at the end of the road, into the nest
            const b = birds[0]!;
            let ty = H * 0.42;
            if (tramo === 7) {
                const stopAt = signX + 20 - W * 0.62;
                dist += Math.max(0, Math.min(speed * dt, (stopAt - dist) * dt * 2));
                const nx = signX + 20 - dist;
                b.x += (nx - 4 - b.x) * Math.min(1, dt * 1.6);
                ty = H * 0.45 + 3;
            } else dist += speed * dt;
            b.vy += ((ty - b.y) * 3 - b.vy) * Math.min(1, dt * 3);
            b.y += b.vy * dt;
            if (Math.random() < dt * 3) b.flapT = 0;
            b.flapT += dt;
            if (backKey && stateTime > 0.5) back();
            else if (stateTime > (tramo === 7 ? 2.4 : 0.8) && (fire || startKey || enter)) afterMeta();
        }
        drawMenus();
        drawHud();
        render(dt);
    });
    return createScene();
};
