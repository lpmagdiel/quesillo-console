// DISCO DE TORTILLA: table hockey for two, original to this console. Two stall-keepers of the
// market play on a giant comal with a hot tortilla for a puck: first to 3, 5 or 7 goals wins.
//
// On a phone lying flat on a table each player drags their mallet in their own half (several
// fingers at once), and each half's writing faces its player. On a computer the red player uses
// W A S D and the blue one the arrows, or two gamepads. Alone, three rivals from the market play
// the other side. Four tables (the comal, the malecón of Granada with wind, the Masaya volcano
// with lava that speeds the tortilla up, the raspado cart's ice that slides), and ingredients that
// appear in the middle: chile (a hot shot), cuajada (a bigger mallet), frijol (two tortillas) and
// achiote (the rival's goal shrinks).
import { createScene, createSprite, createText, getColor, useActions, useCleanup, useGamepad, useKeyboard, usePointer, useScene, useSound, useUpdate } from 'nacatamalon';
import type { TColor, TSprite, TText, TTexture } from 'nacatamalon';
import { bloom, usePostProcess } from 'nacatamalon/effects';
import { createPixelTexture } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { MOBILE, joystick, sobreControl } from '../layout';
import { SCREEN_H, SCREEN_W } from '../screen';
import { marcarJuego, salirAlMenu } from '../orientacion';
import {
    ITEMS, ITEM_INFO, PLAYER_COLORS, drawConfetti, drawDot, drawFace, drawFlag, drawGlow, drawItem, drawLava, drawMallet, drawStreak, drawTable, drawTableThumb, drawTortilla, geometry, lavaPools,
} from '../arcade/disco-art';
import type { TItem, TMesa, TRivalFace } from '../arcade/disco-art';
import { decay, sound, sweep } from '../arcade/synth';
import { useArcadeInput } from '../arcade/input';
import { discoStore } from '../arcade/disco-store';
import { discoSong } from '../arcade/disco-music';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';

const W = SCREEN_W;
const H = SCREEN_H;
const G = geometry(W, H);
const TAU = Math.PI * 2;
const R_PUCK = 8;
const R_MALLET = 13;

// test params: ?juego=disco&jugar starts a match against the rival (&rival=0..2), &dos a match for
// two, &mesa=0..3, &goles=3|5|7, &sin (no ingredients), &item=chile|cuajada|frijol|achiote (that
// one, soon), &auto (the computer plays the red side too), &fin (straight to the end), &mudo
const QUERY = new URLSearchParams(location.search);
const qnum = (k: string, lo: number, hi: number) => (QUERY.has(k) ? Math.min(hi, Math.max(lo, Math.floor(Number(QUERY.get(k)) || 0))) : -1);
const START_RIVAL = qnum('rival', 0, 2);
const START_MESA = qnum('mesa', 0, 3);
const START_GOLES = QUERY.has('goles') ? [3, 5, 7].indexOf(Number(QUERY.get('goles'))) : -1;
const START_PLAY = QUERY.has('jugar');
const START_DOS = QUERY.has('dos');
const START_FIN = QUERY.has('fin');
const NO_ITEMS = QUERY.has('sin');
const FORCE_ITEM = ITEMS.find((i) => i === QUERY.get('item')) ?? null;
const AUTO = QUERY.has('auto');
const MUTE = QUERY.has('mudo');

type TMesaInfo = { id: TMesa; name: string; short: string; does: string; friction: number; wall: number; color: string };
const MESAS: TMesaInfo[] = [
    { id: 'comal', name: 'Comal del mercado', short: 'Comal', does: 'La mesa de siempre, bien caliente.', friction: 0.32, wall: 0.86, color: '#ff9a50' },
    { id: 'malecon', name: 'Malecón de Granada', short: 'Malecón', does: 'El viento del lago desvía la tortilla.', friction: 0.32, wall: 0.86, color: '#5fc8ff' },
    { id: 'volcan', name: 'Volcán Masaya', short: 'Volcán', does: 'Las pozas de lava la aceleran.', friction: 0.3, wall: 0.88, color: '#ff5a2a' },
    { id: 'hielo', name: 'Hielo de raspado', short: 'Hielo', does: 'Resbala muchísimo: mazos y tortilla.', friction: 0.03, wall: 0.95, color: '#a8e8ff' },
];
const METAS = [3, 5, 7];

type TRivalInfo = {
    id: TRivalFace;
    name: string;
    role: string;
    level: string;
    color: string;
    /** Fastest the mallet moves, px/s. */
    speed: number;
    /** Seconds between new decisions. */
    react: number;
    /** How far off the aim is, px. */
    err: number;
    /** Plays off the side walls sometimes, and reads where the tortilla will go. */
    smart: boolean;
    intro: string;
    win: string;
    lose: string;
};
const RIVALS: TRivalInfo[] = [
    {
        id: 'chepito', name: 'Chepito', role: 'el de los raspados', level: 'Fácil', color: '#7fd1ff', speed: 250, react: 0.24, err: 22, smart: false,
        intro: '¡Juguemos, pues! Si gano me comprás un raspado.',
        win: '¡Gané! ¡Ahora sí me tenés que comprar el raspado!',
        lose: 'Ideay... se me derritió el hielo. ¿Otra?',
    },
    {
        id: 'tere', name: 'Doña Tere', role: 'la tortillera', level: 'Normal', color: '#ff9ef0', speed: 380, react: 0.13, err: 10, smart: false,
        intro: 'Mi amor, yo volteo tortillas desde los seis años.',
        win: '¡Ay, qué rico! Te volteé como tortilla.',
        lose: '¡Púchica! Se me quemó la tortilla. Te felicito.',
    },
    {
        id: 'chema', name: 'Don Chema', role: 'el campeón del mercado', level: 'Difícil', color: '#ffd040', speed: 540, react: 0.06, err: 4, smart: true,
        intro: 'Treinta años invicto en este comal. Andá con cuidado, chavalo.',
        win: 'Así se juega, muchacho. Volvé cuando querás.',
        lose: '¡Hombré! Me ganaste limpio. El comal es tuyo.',
    },
];

const GOAL_LINES = [
    '¡Goool! ¡Qué tortillazo!',
    '¡Ideay! ¡Hasta el fondo del canasto!',
    '¡Púchica, qué golazo!',
    '¡Calientita la tortilla, y adentro!',
    '¡Chocho, qué tiro más tuani!',
    '¡Se le quemó la tortilla al portero!',
    '¡Qué bárbaro, ni la vio pasar!',
    '¡De vuelta y vuelta, como la tortilla! ¡Gol!',
    '¡Va pues! ¡Gol, gol, gol!',
    '¡Directo del comal a la red!',
];
const BANK_LINES = ['¡De banda! ¡Qué jugadón!', '¡Por la orilla, como los meros meros!'];
const FIRE_LINES = ['¡Picante, picante! ¡Gol con chile!', '¡Ese tiro llevaba chile de la casa!'];
const OWN_LINES = ['¡Autogol! ¡Se la metió solito!', '¡Ay no! ¡En su propio canasto!'];

const SOUNDS = {
    hit: () => sound({ len: 0.08, freq: sweep(320, 120), wave: 'sine', env: decay(2), vol: 0.5 }, { len: 0.04, noise: () => 1, noiseTone: () => 0.5, env: decay(3), vol: 0.35 }),
    wall: () => sound({ len: 0.05, freq: sweep(700, 380), wave: 'tri', env: decay(2.5), vol: 0.28 }, { len: 0.03, noise: () => 1, noiseTone: () => 0.8, env: decay(3), vol: 0.15 }),
    goal: () =>
        sound(
            { len: 1.1, noise: () => 1, noiseTone: (t) => 0.25 + t * 0.1, env: (t) => (t < 0.1 ? t / 0.1 : Math.pow(1 - t, 1.3)), vol: 0.22 },
            ...[0, 4, 7, 12].map((k, i) => ({
                len: 0.12 * i + 0.3,
                freq: (t: number) => (t * (0.12 * i + 0.3) < 0.12 * i ? 0 : 523 * Math.pow(2, k / 12)),
                duty: 0.25,
                env: (t: number) => (t * (0.12 * i + 0.3) < 0.12 * i ? 0 : Math.pow(1 - t, 0.7)),
                vol: 0.13,
            })),
        ),
    item: () => sound({ len: 0.3, freq: (t) => 1400 + Math.sin(t * 50) * 300, wave: 'sine', env: decay(1.2), vol: 0.12 }),
    pick: () =>
        sound(
            ...[0, 7, 12].map((k, i) => ({
                len: 0.07 * (i + 1) + 0.1,
                freq: (t: number) => (t * (0.07 * (i + 1) + 0.1) < 0.07 * i ? 0 : 660 * Math.pow(2, k / 12)),
                duty: 0.25,
                env: (t: number) => (t * (0.07 * (i + 1) + 0.1) < 0.07 * i ? 0 : Math.pow(1 - t, 0.6)),
                vol: 0.15,
            })),
        ),
    fire: () => sound({ len: 0.35, noise: () => 1, noiseTone: (t) => 0.6 - t * 0.5, env: decay(1.2), vol: 0.35 }, { len: 0.2, freq: sweep(200, 60), wave: 'saw', env: decay(1.5), vol: 0.2 }),
    sizzle: () => sound({ len: 0.25, noise: () => 1, noiseTone: () => 0.95, env: (t) => Math.sin(t * Math.PI), vol: 0.12 }),
    split: () => sound({ len: 0.18, freq: sweep(300, 900), duty: 0.5, env: decay(1), vol: 0.15 }),
    blip: () => sound({ len: 0.05, freq: () => 880, duty: 0.25, env: decay(2), vol: 0.12 }),
    go: () => sound({ len: 0.18, freq: () => 1320, duty: 0.25, env: decay(1.2), vol: 0.14 }),
    tick: () => sound({ len: 0.08, freq: () => 660, duty: 0.25, env: decay(1.5), vol: 0.14 }),
    win: () =>
        sound(
            ...[0, 4, 7, 12, 7, 12, 16].map((k, i) => ({
                len: 0.12 * (i + 1) + (i === 6 ? 0.5 : 0.1),
                freq: (t: number) => (t * (0.12 * (i + 1) + (i === 6 ? 0.5 : 0.1)) < 0.12 * i ? 0 : 392 * Math.pow(2, k / 12)),
                duty: 0.25,
                env: (t: number) => (t * (0.12 * (i + 1) + (i === 6 ? 0.5 : 0.1)) < 0.12 * i ? 0 : Math.pow(1 - t, 0.5)),
                vol: 0.15,
            })),
        ),
};

type TState = 'title' | 'rival' | 'setup' | 'play' | 'end';
type TPuck = {
    s: TSprite;
    trail: TSprite[];
    on: boolean;
    x: number;
    y: number;
    vx: number;
    vy: number;
    rot: number;
    spin: number;
    /** The side that touched it last, -1 for nobody. */
    last: number;
    /** Wall bounces since a mallet last touched it. */
    banks: number;
    /** Seconds of chile left: faster, with a fire trail. */
    fire: number;
    inLava: boolean;
    hist: { x: number; y: number }[];
};
type TMallet = {
    s: TSprite;
    glow: TSprite;
    x: number;
    y: number;
    vx: number;
    vy: number;
    r: number;
    /** Seconds of cuajada left. */
    big: number;
    /** Chile ready for the next hit (seconds it lasts). */
    chile: number;
    finger: number | null;
    /** A finger that started outside the screen moves the mallet like a trackpad. */
    rel: { fx: number; fy: number; mx: number; my: number } | null;
    hitCool: number;
    /** The computer's plan. */
    ai: { t: number; tx: number; ty: number; aimY: number; mode: string };
};
type TPart = { s: TSprite; on: boolean; x: number; y: number; vx: number; vy: number; g: number; drag: number; life: number; max: number; spin: number; color: string };

export const Disco = () => {
    marcarJuego('disco');
    usePostProcess(bloom({ threshold: 0.82, intensity: 0.5, radius: 6 }));
    useScreenLook();
    useScreenOffset();
    const actions = useActions();
    const keys = useKeyboard();
    const pointer = usePointer();
    const pads = [useGamepad(0), useGamepad(1)];
    const scene = useScene();
    const input = useArcadeInput();
    const music = useBackgroundMusic(discoSong());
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

    // ---------- the phone's buzz (Android: navigator.vibrate; Safari has none) ----------
    let buzzAt = 0;
    const buzz = (pattern: number | number[], force = false) => {
        if (!MOBILE || typeof navigator.vibrate !== 'function') return;
        const now = performance.now();
        if (!force && now - buzzAt < 70) return;
        buzzAt = now;
        try {
            navigator.vibrate(pattern);
        } catch {
            /* refused: no buzz */
        }
    };

    // ---------- the narrator's voice (where the browser can speak Spanish) ----------
    const synth = typeof speechSynthesis !== 'undefined' ? speechSynthesis : null;
    let voice: SpeechSynthesisVoice | null = null;
    const findVoice = () => {
        if (!synth) return;
        const all = synth.getVoices().filter((v) => v.lang.toLowerCase().startsWith('es'));
        voice = all.find((v) => /mx|419|us|ni|cr|hn|gt|sv|co/i.test(v.lang)) ?? all[0] ?? null;
    };
    findVoice();
    if (synth) synth.onvoiceschanged = findVoice;
    // Safari on the iPhone only lets a page speak once speech has started inside a tap (not from
    // the game loop, a frame later): the first touch or key says a silent word to unlock it.
    let unlocked = false;
    const unlock = () => {
        if (unlocked || !synth) return;
        unlocked = true;
        try {
            const u = new SpeechSynthesisUtterance(' ');
            u.volume = 0;
            u.lang = 'es-MX';
            synth.speak(u);
        } catch {
            /* nothing to unlock */
        }
    };
    const gesture = { capture: true, passive: true } as const;
    for (const type of ['touchend', 'click', 'keydown'] as const) addEventListener(type, unlock, gesture);
    /** The words being said: kept so Safari doesn't drop them before they end. */
    let saying: SpeechSynthesisUtterance | null = null;
    let sayTimer = 0;
    const speak = (text: string) => {
        if (!synth || MUTE || !discoStore.state.voz) return;
        // Safari fills its list of voices late and doesn't always say so
        if (!voice) findVoice();
        try {
            const u = new SpeechSynthesisUtterance(text.replace(/¡|!/g, ''));
            u.lang = voice?.lang ?? 'es-MX';
            if (voice) u.voice = voice;
            u.rate = 1.15;
            u.pitch = 1.15;
            u.volume = 1;
            u.onend = () => saying === u && (saying = null);
            saying = u;
            // Safari drops words spoken right after cancel(), and can be left paused
            clearTimeout(sayTimer);
            const go = () => {
                synth.resume();
                synth.speak(u);
            };
            if (synth.speaking || synth.pending) {
                synth.cancel();
                sayTimer = window.setTimeout(go, 80);
            } else go();
        } catch {
            /* no voice here: the words still show */
        }
    };
    useCleanup(() => {
        marcarJuego(null);
        for (const type of ['touchend', 'click', 'keydown'] as const) removeEventListener(type, unlock, gesture);
        clearTimeout(sayTimer);
        if (synth) {
            synth.onvoiceschanged = null;
            synth.cancel();
        }
        delete (window as unknown as { __disco?: unknown }).__disco;
    });

    // ---------- textures (they can't be made from an update) ----------
    const tx = (p: TPixels, key: string) => createPixelTexture(p, { key: 'disco-' + key });
    const tex = {
        tables: Object.fromEntries(MESAS.map((m) => [m.id, tx(drawTable(G, m.id), 'table-' + m.id + H)])) as Record<TMesa, TTexture>,
        thumbs: Object.fromEntries(MESAS.map((m) => [m.id, tx(drawTableThumb(m.id), 'thumb-' + m.id)])) as Record<TMesa, TTexture>,
        tortilla: tx(drawTortilla(R_PUCK), 'tortilla'),
        tortillaBig: tx(drawTortilla(14), 'tortilla-big'),
        mallets: [tx(drawMallet(R_MALLET, 0), 'mallet0'), tx(drawMallet(R_MALLET, 1), 'mallet1')],
        items: Object.fromEntries(ITEMS.map((i) => [i, tx(drawItem(i), 'item-' + i)])) as Record<TItem, TTexture>,
        glow: tx(drawGlow(20), 'glow'),
        lavaBig: tx(drawLava(17), 'lava17'),
        lavaSmall: tx(drawLava(12), 'lava12'),
        dot: tx(drawDot(), 'dot'),
        confetti: tx(drawConfetti(), 'confetti'),
        streak: tx(drawStreak(), 'streak'),
        flag: tx(drawFlag(), 'flag'),
        faces: Object.fromEntries(RIVALS.map((r) => [r.id, [tx(drawFace(r.id), 'face-' + r.id), tx(drawFace(r.id, true), 'face-' + r.id + '-b')]])) as Record<TRivalFace, TTexture[]>,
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

    // ---------- choices ----------
    let state: TState = 'title';
    let stateTime = 0;
    let t = 0;
    let mode: 'cpu' | 'dos' = 'cpu';
    let rivalSel = START_RIVAL >= 0 ? START_RIVAL : 0;
    let titleSel = 0;
    let setupSel = 4;
    let endSel = 0;
    let paused = false;
    let pauseSel = 0;
    const st = discoStore.state;
    let mesaIdx = START_MESA >= 0 ? START_MESA : clamp(st.mesa, 0, 3);
    let metaIdx = START_GOLES >= 0 ? START_GOLES : clamp(st.meta, 0, 2);
    let itemsOn = NO_ITEMS ? false : !!st.ingredientes;
    const mesa = () => MESAS[mesaIdx]!;
    const meta = () => METAS[metaIdx]!;
    /** On a phone flat on a table, two players face each other: each half's writing turns to its player. */
    const facing = () => MOBILE && mode === 'dos';

    // ---------- the table ----------
    const table = createSprite({ texture: tex.tables.comal, anchor: { x: 0, y: 0 }, zIndex: -50 });
    const pools = lavaPools(G).map((l) => ({
        ...l,
        s: createSprite({ texture: l.r > 14 ? tex.lavaBig : tex.lavaSmall, transform: { x: l.x, y: l.y }, zIndex: -40, visible: false }),
        g: createSprite({ texture: tex.glow, blend: 'additive', transform: { x: l.x, y: l.y, scaleX: l.r / 14, scaleY: l.r / 14 }, zIndex: -39, visible: false }),
        phase: Math.random() * TAU,
    }));
    pools.forEach((p) => tint(p.g, '#ff6a1a', 0.6));
    const flags = [G.X0 + 30, G.X1 - 30].map((x) => createSprite({ texture: tex.flag, anchor: { x: 0, y: 0.5 }, transform: { x, y: G.Y0 - 4 }, zIndex: 5, visible: false }));
    // the achiote: orange plates that close part of a goal's mouth
    const plates = [0, 1].map((side) =>
        [-1, 1].map((s) => createSprite({ width: 6, height: 1, anchor: { x: 0.5, y: s < 0 ? 0 : 1 }, transform: { x: side ? G.X1 + 3 : G.X0 - 3, y: G.CY + s * G.GOAL }, tint: '#ff6a1a', zIndex: 6, visible: false })),
    );
    // the score painted on the table, and the labels along the top
    const scoreTexts = [0, 1].map((side) =>
        createText({ text: '0', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: G.MID + (side ? 34 : -34), y: G.CY }, zIndex: 1 }),
    );
    scoreTexts.forEach((s, i) => tint(s, PLAYER_COLORS[i]!.main, 0.55));
    const topBand = createSprite({ width: W, height: 10, anchor: { x: 0, y: 0 }, tint: 'rgba(16,8,14,0.6)', zIndex: 29, visible: false });
    const metaText = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: G.MID, y: 1 }, tint: '#fff4d0', zIndex: 30, font: 'nacatamalon:thin' });
    const nameTexts = [0, 1].map((side) => createText({ text: '', anchor: { x: side ? 1 : 0, y: 0 }, transform: { x: side ? W - 4 : 4, y: 1 }, zIndex: 30, font: 'nacatamalon:thin' }));
    nameTexts.forEach((s, i) => tint(s, PLAYER_COLORS[i]!.light));
    const itemBanner = [0, 1].map(() => createText({ text: '', anchor: { x: 0.5, y: 0.5 }, zIndex: 70, visible: false }));
    const itemBannerT = [0, 0];

    // ---------- pucks, mallets, item ----------
    const pucks: TPuck[] = [0, 1, 2].map(() => ({
        s: createSprite({ texture: tex.tortilla, zIndex: 10, visible: false }),
        trail: [0, 1, 2, 3].map(() => createSprite({ texture: tex.glow, blend: 'additive', zIndex: 9, visible: false })),
        on: false, x: 0, y: 0, vx: 0, vy: 0, rot: 0, spin: 0, last: -1, banks: 0, fire: 0, inLava: false, hist: [],
    }));
    const mallets: TMallet[] = [0, 1].map((side) => ({
        s: createSprite({ texture: tex.mallets[side]!, zIndex: 12, visible: false }),
        glow: createSprite({ texture: tex.glow, blend: 'additive', zIndex: 11, visible: false }),
        x: 0, y: 0, vx: 0, vy: 0, r: R_MALLET, big: 0, chile: 0, finger: null, rel: null, hitCool: 0,
        ai: { t: 0, tx: 0, ty: 0, aimY: 0, mode: 'defend' },
    }));
    const item = { s: createSprite({ texture: tex.items.chile, zIndex: 8, visible: false }), glow: createSprite({ texture: tex.glow, blend: 'additive', zIndex: 7, visible: false }), on: false, kind: 'chile' as TItem, x: 0, y: 0, life: 0, wait: 0 };
    const achiote = [0, 0];
    const goalHalf = (side: number) => (achiote[side]! > 0 ? Math.round(G.GOAL * 0.55) : G.GOAL);

    // ---------- particles ----------
    const parts: TPart[] = Array.from({ length: 220 }, () => ({
        s: createSprite({ texture: tex.dot, zIndex: 40, visible: false }),
        on: false, x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 0, max: 1, spin: 0, color: '#ffffff',
    }));
    const part = (texture: TTexture, x: number, y: number, vx: number, vy: number, o: { g?: number; drag?: number; life?: number; color?: string; add?: boolean; spin?: number; scale?: number; z?: number } = {}) => {
        const p = parts.find((q) => !q.on);
        if (!p) return;
        Object.assign(p, { on: true, x, y, vx, vy, g: o.g ?? 0, drag: o.drag ?? 0, life: o.life ?? 0.6, max: o.life ?? 0.6, spin: o.spin ?? 0, color: o.color ?? '#ffffff' });
        p.s.texture = texture;
        p.s.blend = o.add ? 'additive' : 'alpha';
        p.s.zIndex = o.z ?? 40;
        p.s.transform.rotation = texture === tex.streak ? Math.atan2(vy, vx) : Math.random() * TAU;
        p.s.transform.scaleX = p.s.transform.scaleY = o.scale ?? 1;
        p.s.visible = true;
        tint(p.s, p.color);
    };
    const crumbs = (x: number, y: number, n: number, color = '#f8e0a0') => {
        for (let i = 0; i < n; i++) {
            const a = rnd(0, TAU);
            const v = rnd(30, 110);
            part(tex.dot, x, y, Math.cos(a) * v, Math.sin(a) * v, { drag: 5, life: rnd(0.25, 0.5), color, add: true, z: 14 });
        }
    };
    const confetti = (side: number, n: number) => {
        const palette = [PLAYER_COLORS[side]!.main, PLAYER_COLORS[side]!.light, '#ffd040', '#ffffff'];
        const gx = side === 0 ? G.X1 : G.X0;
        for (let i = 0; i < n; i++)
            part(tex.confetti, gx + rnd(-6, 6), G.CY + rnd(-G.GOAL, G.GOAL), (side === 0 ? -1 : 1) * rnd(40, 220), rnd(-120, 120), { drag: 1.8, life: rnd(0.9, 1.6), color: pick(palette), spin: rnd(-10, 10), scale: rnd(1, 1.6), z: 60 });
    };
    let shake = 0;

    // ---------- overlays: menus, messages ----------
    const shade = createSprite({ width: W, height: H, anchor: { x: 0, y: 0 }, tint: 'rgba(12,6,10,0.74)', zIndex: 80, visible: false });
    const big = [0, 1, 2].map(() => createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, zIndex: 86, visible: false }));
    const bigSub = [0, 1, 2].map(() => createText({ text: '', style: { maxWidth: 180, align: 'center' }, anchor: { x: 0.5, y: 0 }, zIndex: 86, visible: false, font: 'nacatamalon:thin' }));
    const lines = Array.from({ length: 6 }, () => createText({ text: '', anchor: { x: 0.5, y: 0 }, zIndex: 92, visible: false }));
    const hints = [0, 1, 2].map(() => createText({ text: '', style: { maxWidth: W - 24, align: 'center' }, anchor: { x: 0.5, y: 0 }, zIndex: 92, visible: false, font: 'nacatamalon:thin' }));
    const bars = Array.from({ length: 6 }, () => createSprite({ width: 10, height: 10, anchor: { x: 0.5, y: 0.5 }, zIndex: 89, visible: false }));

    // title
    const titleA = createText({ text: 'DISCO', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 0 }, tint: '#ffd040', zIndex: 92 });
    const titleShadow = createText({ text: 'DISCO', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 + 2, y: 0 }, tint: '#4a1808', zIndex: 91 });
    const titleB = createText({ text: 'de  tortilla', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 0 }, tint: '#fff0c8', zIndex: 92 });
    const titleTortilla = createSprite({ texture: tex.tortillaBig, zIndex: 92 });
    const titleMallets = [0, 1].map((s) => createSprite({ texture: tex.mallets[s]!, zIndex: 92 }));
    const titleBits: (TSprite | TText)[] = [titleA, titleShadow, titleB, titleTortilla, ...titleMallets];

    // rivals
    const rivalRows = RIVALS.map((rv) => ({
        face: createSprite({ texture: tex.faces[rv.id][0]!, zIndex: 91 }),
        name: createText({ text: rv.name, anchor: { x: 0, y: 0.5 }, tint: '#ffffff', zIndex: 91 }),
        role: createText({ text: rv.role, anchor: { x: 0, y: 0.5 }, tint: '#c8b8c0', zIndex: 91, font: 'nacatamalon:thin' }),
        level: createText({ text: rv.level, anchor: { x: 1, y: 0.5 }, tint: rv.color, zIndex: 91, font: 'nacatamalon:thin' }),
    }));
    const rivalBits: (TSprite | TText)[] = rivalRows.flatMap((r) => [r.face, r.name, r.role, r.level]);
    const thumb = createSprite({ texture: tex.thumbs.comal, zIndex: 91, visible: false });
    const thumbFrame = createSprite({ width: 100, height: 60, zIndex: 90, visible: false });

    const show = (s: TSprite | TText, on: boolean) => (s.visible = on);
    const setText = (s: TText, text: string, x: number, y: number, color: string, a = 1) => {
        s.text = text;
        s.transform.x = x;
        s.transform.y = y;
        s.visible = true;
        tint(s, color, a);
    };

    // ---------- serving, starting ----------
    const resetMallets = () => {
        mallets.forEach((m, side) => {
            m.x = side ? G.X1 - 34 : G.X0 + 34;
            m.y = G.CY;
            m.vx = m.vy = 0;
            m.big = 0;
            m.chile = 0;
            m.r = R_MALLET;
            m.finger = null;
            m.rel = null;
            m.ai.t = 0;
        });
    };
    const placePuck = (p: TPuck, x: number, y: number, vx = 0, vy = 0) => {
        Object.assign(p, { on: true, x, y, vx, vy, last: -1, banks: 0, fire: 0, spin: 0, hist: [] });
        p.s.visible = true;
    };
    /** Serves to the side that let the goal in (or the middle at the start). */
    let serveTo = -1;
    let serveT = 0;
    let countdown = 0;
    let score = [0, 0];
    let winner = -1;
    let endT = 0;
    let lastGoalBy = -1;
    let wind = { x: 0, y: 0, tx: 0, ty: 0, t: 0 };
    let matchT = 0;
    const serve = () => {
        const x = serveTo < 0 ? G.MID : serveTo === 0 ? G.X0 + (G.X1 - G.X0) * 0.25 : G.X1 - (G.X1 - G.X0) * 0.25;
        placePuck(pucks[0]!, x, G.CY);
        crumbs(x, G.CY, 10);
        sfx('blip');
    };
    const startMatch = () => {
        state = 'play';
        stateTime = 0;
        score = [0, 0];
        winner = -1;
        lastGoalBy = -1;
        matchT = 0;
        pucks.forEach((p) => {
            p.on = false;
            p.s.visible = false;
        });
        resetMallets();
        item.on = false;
        item.wait = FORCE_ITEM ? 1.2 : rnd(5, 8);
        achiote[0] = achiote[1] = 0;
        serveTo = -1;
        serveT = 0;
        countdown = 2.4;
        wind = { x: 0, y: 0, tx: 0, ty: 0, t: 0 };
        table.texture = tex.tables[mesa().id];
        discoStore.set((s) => {
            s.mesa = mesaIdx;
            s.meta = metaIdx;
            s.ingredientes = itemsOn ? 1 : 0;
        });
        speak(mode === 'cpu' ? RIVALS[rivalSel]!.name + ' contra vos, en ' + mesa().name : 'Rojo contra Azul, en ' + mesa().name);
        sfx('go');
    };
    const toTitle = () => {
        state = 'title';
        stateTime = 0;
        paused = false;
        pucks.forEach((p) => (p.on = false));
        item.on = false;
        music.fade(1, 0.4);
    };

    // ---------- the narrator's words on the table ----------
    let sayT = 0;
    const announce = (title: string, sub: string, color: string, seconds = 1.8) => {
        sayT = seconds;
        const copies = facing() ? 2 : 1;
        for (let i = 0; i < 3; i++) {
            big[i]!.visible = bigSub[i]!.visible = i < copies;
            if (i >= copies) continue;
            big[i]!.text = title;
            bigSub[i]!.text = sub;
            tint(big[i]!, color);
            tint(bigSub[i]!, '#fff4d0');
            const rot = copies === 2 ? (i === 0 ? Math.PI / 2 : -Math.PI / 2) : 0;
            // each copy sits in its player's half, turned to them
            const x = copies === 2 ? (i === 0 ? G.MID - 74 : G.MID + 74) : G.MID;
            const y = G.CY;
            big[i]!.transform.rotation = bigSub[i]!.transform.rotation = rot;
            if (copies === 2) {
                const dx = i === 0 ? 1 : -1;
                big[i]!.transform.x = x + dx * 12;
                big[i]!.transform.y = y;
                bigSub[i]!.transform.x = x - dx * 2;
                bigSub[i]!.transform.y = y;
            } else {
                big[i]!.transform.x = x;
                big[i]!.transform.y = y - 52;
                bigSub[i]!.transform.x = x;
                bigSub[i]!.transform.y = y - 40;
            }
        }
    };
    const banner = (side: number, text: string, color: string) => {
        const b = itemBanner[side]!;
        b.text = text;
        tint(b, color);
        itemBannerT[side] = 1.6;
        b.visible = true;
    };
    const sideName = (side: number) => (mode === 'cpu' ? (side === 0 ? (AUTO ? 'Rojo' : 'Vos') : RIVALS[rivalSel]!.name) : side === 0 ? 'Rojo' : 'Azul');

    // ---------- goals ----------
    const goal = (p: TPuck, scorer: number) => {
        p.on = false;
        p.s.visible = false;
        p.trail.forEach((s) => (s.visible = false));
        score[scorer]!++;
        lastGoalBy = scorer;
        if (scorer === 0 && !(mode === 'cpu' && AUTO)) discoStore.set((s) => void (s.goles += 1));
        confetti(scorer, 46);
        shake = 0.35;
        sfx('goal');
        buzz([70, 50, 140], true);
        const conceder = 1 - scorer;
        const own = p.last === conceder;
        const line = own ? pick(OWN_LINES) : p.fire > 0 ? pick(FIRE_LINES) : p.banks >= 1 && Math.random() < 0.6 ? pick(BANK_LINES) : pick(GOAL_LINES);
        const done = score[scorer]! >= meta();
        const matchPoint = !done && score[scorer] === meta() - 1;
        const who = sideName(scorer);
        announce(done ? '¡SE ACABÓ!' : '¡GOOOL!', done ? (mode === 'cpu' && scorer === 0 && !AUTO ? '¡Ganaste!' : '¡Ganó ' + who + '!') : line, PLAYER_COLORS[scorer]!.main, done ? 2.2 : 1.8);
        speak(done ? line + ' ¡Se acabó! ¡Ganó ' + (mode === 'cpu' && scorer === 0 && !AUTO ? 'usted' : who) + '!' : line + (matchPoint ? ' ¡Un gol más y se acaba!' : ''));
        if (done) {
            winner = scorer;
            endT = 2.2;
            item.on = false;
            pucks.forEach((q) => {
                q.on = false;
                q.s.visible = false;
                q.trail.forEach((s) => (s.visible = false));
            });
            return;
        }
        if (!pucks.some((q) => q.on)) {
            serveTo = conceder;
            serveT = 1.3;
        }
    };

    // ---------- items ----------
    const spawnItem = () => {
        item.kind = FORCE_ITEM && matchT < 30 ? FORCE_ITEM : pick(ITEMS);
        item.x = G.MID;
        item.y = G.CY + rnd(-0.28, 0.28) * (G.Y1 - G.Y0);
        item.life = 9;
        item.on = true;
        item.s.texture = tex.items[item.kind];
        sfx('item');
        crumbs(item.x, item.y, 8, ITEM_INFO[item.kind].color);
    };
    const takeItem = (p: TPuck) => {
        const o = p.last;
        item.on = false;
        item.wait = rnd(7, 12);
        sfx('pick');
        crumbs(item.x, item.y, 14, ITEM_INFO[item.kind].color);
        const info = ITEM_INFO[item.kind];
        banner(o, info.name + ': ' + info.does, info.color);
        const m = mallets[o]!;
        if (item.kind === 'chile') m.chile = 12;
        else if (item.kind === 'cuajada') m.big = 10;
        else if (item.kind === 'achiote') achiote[1 - o] = 10;
        else {
            // the bean splits the tortilla in two
            const free = pucks.find((q) => !q.on);
            if (free) {
                const sp = Math.max(240, Math.hypot(p.vx, p.vy));
                const a = Math.atan2(p.vy, p.vx);
                placePuck(free, p.x, p.y, Math.cos(a + 0.45) * sp, Math.sin(a + 0.45) * sp);
                free.last = o;
                p.vx = Math.cos(a - 0.45) * sp;
                p.vy = Math.sin(a - 0.45) * sp;
                sfx('split');
            }
        }
        if (item.kind === 'chile') speak('¡Chile para ' + sideName(o) + '!');
    };

    // ---------- the physics ----------
    const MAX = 560;
    const MAX_FIRE = 780;
    const halfBounds = (side: number, r: number) => ({
        x0: side ? G.MID + r * 0.5 : G.X0 + r,
        x1: side ? G.X1 - r : G.MID - r * 0.5,
        y0: G.Y0 + r,
        y1: G.Y1 - r,
    });
    /** Keeps a circle inside the table's rounded corners; returns the outward normal if it pushed. */
    const corner = (o: { x: number; y: number }, r: number) => {
        const cx = o.x < G.X0 + G.CR ? G.X0 + G.CR : o.x > G.X1 - G.CR ? G.X1 - G.CR : null;
        const cy = o.y < G.Y0 + G.CR ? G.Y0 + G.CR : o.y > G.Y1 - G.CR ? G.Y1 - G.CR : null;
        if (cx === null || cy === null) return null;
        const dx = o.x - cx;
        const dy = o.y - cy;
        const d = Math.hypot(dx, dy);
        const lim = G.CR - r;
        if (d <= lim || d === 0) return null;
        o.x = cx + (dx / d) * lim;
        o.y = cy + (dy / d) * lim;
        return { nx: dx / d, ny: dy / d };
    };
    const bounceWall = (p: TPuck, nx: number, ny: number, e: number) => {
        const vn = p.vx * nx + p.vy * ny;
        if (vn <= 0) return;
        p.vx -= (1 + e) * vn * nx;
        p.vy -= (1 + e) * vn * ny;
        p.banks++;
        const sp = Math.abs(vn);
        if (sp > 40) {
            sfx('wall', Math.min(0.9, 0.2 + sp / 500), rnd(0.9, 1.1));
            if (sp > 300) crumbs(p.x + nx * R_PUCK, p.y + ny * R_PUCK, 3);
        }
        p.spin += (p.vx * -ny + p.vy * nx) * 0.02;
    };
    const stepPuck = (p: TPuck, dt: number) => {
        const m = mesa();
        // wind and lava
        if (m.id === 'malecon') {
            p.vx += wind.x * dt;
            p.vy += wind.y * dt;
        }
        let lava = false;
        if (m.id === 'volcan')
            for (const l of pools) {
                const dx = p.x - l.x;
                const dy = p.y - l.y;
                const d = Math.hypot(dx, dy);
                if (d < l.r) {
                    lava = true;
                    const sp = Math.hypot(p.vx, p.vy);
                    if (sp < 90) {
                        // a bubble pushes a slow tortilla out
                        const a = d > 0.5 ? Math.atan2(dy, dx) : rnd(0, TAU);
                        p.vx += Math.cos(a) * 260 * dt;
                        p.vy += Math.sin(a) * 260 * dt;
                    } else if (sp < MAX * 1.12) {
                        const k = 1 + 1.6 * dt;
                        p.vx *= k;
                        p.vy *= k;
                    }
                    if (Math.random() < dt * 30) part(tex.dot, p.x + rnd(-4, 4), p.y + rnd(-4, 4), rnd(-20, 20), rnd(-50, -15), { drag: 2, life: 0.4, color: pick(['#ff8a1a', '#ffd040']), add: true, z: 14 });
                }
            }
        if (lava && !p.inLava) sfx('sizzle', 0.6, rnd(0.9, 1.2));
        p.inLava = lava;
        const f = Math.exp(-m.friction * dt);
        p.vx *= f;
        p.vy *= f;
        const sp = Math.hypot(p.vx, p.vy);
        const top = p.fire > 0 ? MAX_FIRE : lava ? MAX * 1.12 : MAX;
        if (sp > top) {
            p.vx *= top / sp;
            p.vy *= top / sp;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const r = R_PUCK;
        // top and bottom walls
        if (p.y - r < G.Y0 && p.x > G.X0 && p.x < G.X1) {
            p.y = G.Y0 + r;
            bounceWall(p, 0, -1, m.wall);
        }
        if (p.y + r > G.Y1 && p.x > G.X0 && p.x < G.X1) {
            p.y = G.Y1 - r;
            bounceWall(p, 0, 1, m.wall);
        }
        // side walls, except the goal mouths
        for (const side of [0, 1]) {
            const gh = goalHalf(side);
            const inMouth = Math.abs(p.y - G.CY) < gh;
            const wx = side ? G.X1 : G.X0;
            const dir = side ? 1 : -1;
            const past = side ? p.x + r - wx : wx - (p.x - r);
            if (past > 0 && !inMouth && Math.abs(p.x - wx) < r + 6) {
                p.x = wx - dir * r;
                bounceWall(p, dir, 0, m.wall);
            }
            // inside the mouth: its sides are walls
            if ((side ? p.x > wx : p.x < wx) && inMouth) {
                if (p.y - r < G.CY - gh) {
                    p.y = G.CY - gh + r;
                    bounceWall(p, 0, -1, 0.5);
                }
                if (p.y + r > G.CY + gh) {
                    p.y = G.CY + gh - r;
                    bounceWall(p, 0, 1, 0.5);
                }
            }
            // the posts
            for (const s of [-1, 1]) {
                const px = wx;
                const py = G.CY + s * gh;
                const dx = p.x - px;
                const dy = p.y - py;
                const d = Math.hypot(dx, dy);
                const lim = r + 2;
                if (d < lim && d > 0) {
                    p.x = px + (dx / d) * lim;
                    p.y = py + (dy / d) * lim;
                    bounceWall(p, -dx / d, -dy / d, m.wall);
                }
            }
            // in!
            if (side ? p.x - r > wx + 2 : p.x + r < wx - 2) {
                goal(p, 1 - side);
                return;
            }
        }
        const c = corner(p, r);
        if (c) bounceWall(p, c.nx, c.ny, m.wall);
        if (p.fire > 0) p.fire -= dt;
        p.rot += p.spin * dt;
        p.spin *= Math.exp(-1.5 * dt);
    };
    const hitPuck = (m: TMallet, side: number, p: TPuck) => {
        const dx = p.x - m.x;
        const dy = p.y - m.y;
        const d = Math.hypot(dx, dy);
        const lim = m.r + R_PUCK;
        if (d >= lim || d === 0) return;
        const nx = dx / d;
        const ny = dy / d;
        p.x = m.x + nx * lim;
        p.y = m.y + ny * lim;
        const rvx = p.vx - m.vx;
        const rvy = p.vy - m.vy;
        const vn = rvx * nx + rvy * ny;
        if (vn >= 0) return;
        p.vx -= 1.9 * vn * nx;
        p.vy -= 1.9 * vn * ny;
        p.spin += (rvx * -ny + rvy * nx) * 0.03;
        const wasLast = p.last;
        p.last = side;
        p.banks = 0;
        const power = -vn;
        if (m.chile > 0) {
            m.chile = 0;
            const sp = Math.max(Math.hypot(p.vx, p.vy), 720);
            const a = Math.atan2(p.vy, p.vx);
            p.vx = Math.cos(a) * sp;
            p.vy = Math.sin(a) * sp;
            p.fire = 1.4;
            sfx('fire');
            shake = 0.2;
            for (let i = 0; i < 16; i++) part(tex.dot, p.x, p.y, Math.cos(a + rnd(-0.6, 0.6)) * rnd(60, 220), Math.sin(a + rnd(-0.6, 0.6)) * rnd(60, 220), { drag: 4, life: 0.5, color: pick(['#ff3a1a', '#ffb020', '#ffe060']), add: true, z: 14 });
        }
        if (m.hitCool <= 0 || wasLast !== side) {
            sfx('hit', Math.min(1, 0.3 + power / 600), clamp(0.85 + power / 1500, 0.85, 1.25));
            if (power > 220) crumbs(p.x - nx * R_PUCK, p.y - ny * R_PUCK, Math.min(10, Math.round(power / 80)));
            if (isHuman(side)) buzz(power > 400 ? 28 : 16);
            m.hitCool = 0.08;
        }
    };
    const puckPair = (a: TPuck, b: TPuck) => {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        const lim = R_PUCK * 2;
        if (d >= lim || d === 0) return;
        const nx = dx / d;
        const ny = dy / d;
        const push = (lim - d) / 2;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
        const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (vn >= 0) return;
        a.vx += vn * nx;
        a.vy += vn * ny;
        b.vx -= vn * nx;
        b.vy -= vn * ny;
        sfx('wall', 0.4);
    };

    // ---------- who moves each mallet ----------
    const isCpu = (side: number) => (mode === 'cpu' && side === 1) || AUTO;
    const isHuman = (side: number) => !isCpu(side);
    let mouseLast = { x: -1, y: -1 };
    let mouseOn = false;

    /** The computer's mallet: where it wants to be. */
    const think = (m: TMallet, side: number, dt: number) => {
        const rv = RIVALS[mode === 'cpu' ? rivalSel : 2]!;
        const ai = m.ai;
        ai.t -= dt;
        const sgn = side === 0 ? 1 : -1;
        const ownX = side === 0 ? G.X0 : G.X1;
        const oppX = side === 0 ? G.X1 : G.X0;
        const live = pucks.filter((p) => p.on);
        if (ai.t > 0) return;
        ai.t = rv.react * rnd(0.7, 1.3);
        const err = () => rnd(-rv.err, rv.err);
        // the tortilla that matters most: the nearest one coming at us, or in our half
        const mine = (p: TPuck) => (side === 0 ? p.x < G.MID + 4 : p.x > G.MID - 4);
        const threat = live
            .slice()
            .sort((a, b) => Math.abs(a.x - ownX) - Math.abs(b.x - ownX))
            .find((p) => mine(p) || p.vx * sgn < 0);
        const homeX = ownX + sgn * 30;
        if (!threat) {
            ai.mode = 'home';
            ai.tx = homeX + sgn * 20;
            ai.ty = G.CY + err() * 0.5;
            return;
        }
        const p = threat;
        const sp = Math.hypot(p.vx, p.vy);
        const coming = p.vx * sgn < -40;
        if (mine(p) && (!coming || sp < 220)) {
            // attack: get behind the tortilla, then hit it toward their goal
            if (ai.mode !== 'attack') ai.aimY = rv.smart && Math.random() < 0.35 ? (Math.random() < 0.5 ? 2 * G.Y0 - G.CY : 2 * G.Y1 - G.CY) : G.CY + rnd(-0.6, 0.6) * G.GOAL;
            ai.mode = 'attack';
            const lead = rv.smart ? 0.08 : 0.03;
            const px = p.x + p.vx * lead;
            const py = p.y + p.vy * lead;
            let ax = oppX - px;
            let ay = ai.aimY - py;
            const al = Math.hypot(ax, ay) || 1;
            ax /= al;
            ay /= al;
            const reach = m.r + R_PUCK;
            const front = (m.x - px) * ax + (m.y - py) * ay;
            if (front > -reach * 0.5) {
                // we are on the wrong side: go round it
                const up = m.y < py ? -1 : 1;
                ai.tx = px - ax * (reach + 8);
                ai.ty = py + up * (reach + 8);
            } else {
                const bx = px - ax * (reach + 2);
                const by = py - ay * (reach + 2);
                if (Math.hypot(m.x - bx, m.y - by) > 7) {
                    ai.tx = bx;
                    ai.ty = by;
                } else {
                    ai.tx = px + ax * 40 + err() * 0.3;
                    ai.ty = py + ay * 40 + err() * 0.3;
                }
            }
            return;
        }
        // defend: stand between it and our goal, where it will come
        ai.mode = 'defend';
        const defX = ownX + sgn * 34;
        let y = p.y;
        if (coming && rv.smart) {
            const tt = (defX - p.x) / p.vx;
            if (tt > 0 && tt < 2) {
                const span = G.Y1 - G.Y0 - R_PUCK * 2;
                let yy = p.y + p.vy * tt - (G.Y0 + R_PUCK);
                yy = ((yy % (2 * span)) + 2 * span) % (2 * span);
                y = G.Y0 + R_PUCK + (yy > span ? 2 * span - yy : yy);
            }
        }
        ai.tx = defX;
        ai.ty = clamp(G.CY + (y - G.CY) * 0.75 + err(), G.CY - G.GOAL - 8, G.CY + G.GOAL + 8);
    };

    /** Where each mallet wants to go this frame: from fingers, the mouse, keys, pads or the computer. */
    const drive = (dt: number) => {
        // fingers: one per side, by where they land (vs the computer, any finger is the red side's)
        const fingers = pointer.touches().filter((f) => f.pointerType !== 'mouse' && !(MOBILE && sobreControl(f.screenX, f.screenY)));
        for (const m of mallets) if (m.finger !== null && !fingers.some((f) => f.pointerId === m.finger)) {
            m.finger = null;
            m.rel = null;
        }
        for (const f of fingers) {
            if (mallets.some((m) => m.finger === f.pointerId)) continue;
            const side = mode === 'cpu' ? 0 : f.worldX < G.MID ? 0 : 1;
            const m = mallets[side]!;
            if (m.finger !== null || isCpu(side)) continue;
            m.finger = f.pointerId;
            const onScreen = f.worldX >= 0 && f.worldX <= W && f.worldY >= 0 && f.worldY <= H;
            m.rel = onScreen ? null : { fx: f.worldX, fy: f.worldY, mx: m.x, my: m.y };
        }
        // the mouse, against the computer on a computer: the red mallet follows it
        const mp = pointer.position();
        if (!MOBILE && mode === 'cpu' && mp) {
            if (mp.screenX !== mouseLast.x || mp.screenY !== mouseLast.y) {
                if (mouseLast.x >= 0) mouseOn = mp.worldX >= 0 && mp.worldX <= W && mp.worldY >= 0 && mp.worldY <= H;
                mouseLast = { x: mp.screenX, y: mp.screenY };
            }
        }
        const ice = mesa().id === 'hielo';
        mallets.forEach((m, side) => {
            let tx: number | null = null;
            let ty = 0;
            let vx = 0;
            let vy = 0;
            let topSpeed = 1500;
            if (isCpu(side)) {
                think(m, side, dt);
                tx = m.ai.tx;
                ty = m.ai.ty;
                topSpeed = RIVALS[mode === 'cpu' ? rivalSel : 2]!.speed;
            } else {
                const f = m.finger === null ? null : fingers.find((q) => q.pointerId === m.finger);
                if (f) {
                    if (m.rel) {
                        tx = m.rel.mx + (f.worldX - m.rel.fx) * 1.3;
                        ty = m.rel.my + (f.worldY - m.rel.fy) * 1.3;
                    } else {
                        tx = f.worldX;
                        ty = f.worldY;
                    }
                } else {
                    // keys: W A S D for red, the arrows for blue (both for red against the computer)
                    const k = (a: string, b: string) => (keys.isDown(a) || keys.isDown(b) ? 1 : 0);
                    const wasd = { x: k('d', 'D') - k('a', 'A'), y: k('s', 'S') - k('w', 'W') };
                    const arrows = { x: (keys.isDown('ArrowRight') ? 1 : 0) - (keys.isDown('ArrowLeft') ? 1 : 0), y: (keys.isDown('ArrowDown') ? 1 : 0) - (keys.isDown('ArrowUp') ? 1 : 0) };
                    const mine = side === 0 ? (mode === 'cpu' ? { x: wasd.x + arrows.x, y: wasd.y + arrows.y } : wasd) : arrows;
                    // pads: the first for red, the second for blue (any pad for red against the computer)
                    const padDir = (i: number) => {
                        const pad = pads[i]!;
                        if (!pad.connected) return { x: 0, y: 0 };
                        const s = pad.leftStick();
                        return { x: s.x + (pad.isDown('right') ? 1 : 0) - (pad.isDown('left') ? 1 : 0), y: s.y + (pad.isDown('down') ? 1 : 0) - (pad.isDown('up') ? 1 : 0) };
                    };
                    const pd = side === 0 ? (mode === 'cpu' ? [padDir(0), padDir(1)] : [padDir(0)]) : [padDir(1)];
                    let dx = mine.x + pd.reduce((a, b) => a + b.x, 0);
                    let dy = mine.y + pd.reduce((a, b) => a + b.y, 0);
                    // the console's d-pad and stick drive red
                    if (side === 0 && MOBILE) {
                        dx += (actions.isDown('right') ? 1 : 0) - (actions.isDown('left') ? 1 : 0) + (joystick.active ? joystick.x : 0);
                        dy += (actions.isDown('down') ? 1 : 0) - (actions.isDown('up') ? 1 : 0) + (joystick.active ? joystick.y : 0);
                    }
                    const len = Math.hypot(dx, dy);
                    if (len > 0.1) {
                        mouseOn = side === 0 ? false : mouseOn;
                        vx = (dx / Math.max(1, len)) * 380;
                        vy = (dy / Math.max(1, len)) * 380;
                    } else if (side === 0 && mouseOn && mp) {
                        tx = mp.worldX;
                        ty = mp.worldY;
                    }
                }
            }
            let wantX: number;
            let wantY: number;
            if (tx !== null) {
                const b = halfBounds(side, m.r);
                tx = clamp(tx, b.x0, b.x1);
                ty = clamp(ty, b.y0, b.y1);
                wantX = (tx - m.x) * 28;
                wantY = (ty - m.y) * 28;
                const l = Math.hypot(wantX, wantY);
                if (l > topSpeed) {
                    wantX *= topSpeed / l;
                    wantY *= topSpeed / l;
                }
            } else {
                wantX = vx;
                wantY = vy;
            }
            // on ice everything slides: the mallet takes time to speed up and to stop
            const accel = ice ? (tx !== null ? 2600 : 1100) : tx !== null ? 60000 : 4200;
            const ddx = wantX - m.vx;
            const ddy = wantY - m.vy;
            const dl = Math.hypot(ddx, ddy);
            const most = accel * dt;
            if (dl > most) {
                m.vx += (ddx / dl) * most;
                m.vy += (ddy / dl) * most;
            } else {
                m.vx = wantX;
                m.vy = wantY;
            }
        });
    };

    const physics = (dt: number) => {
        const N = 6;
        const h = dt / N;
        for (let i = 0; i < N; i++) {
            mallets.forEach((m, side) => {
                m.x += m.vx * h;
                m.y += m.vy * h;
                const b = halfBounds(side, m.r);
                if (m.x < b.x0) (m.x = b.x0), (m.vx = Math.max(0, m.vx));
                if (m.x > b.x1) (m.x = b.x1), (m.vx = Math.min(0, m.vx));
                if (m.y < b.y0) (m.y = b.y0), (m.vy = Math.max(0, m.vy));
                if (m.y > b.y1) (m.y = b.y1), (m.vy = Math.min(0, m.vy));
                corner(m, m.r);
            });
            for (const p of pucks) {
                if (!p.on) continue;
                stepPuck(p, h);
                if (!p.on) continue;
                mallets.forEach((m, side) => hitPuck(m, side, p));
            }
            const live = pucks.filter((p) => p.on);
            for (let a = 0; a < live.length; a++) for (let b = a + 1; b < live.length; b++) puckPair(live[a]!, live[b]!);
            // a tortilla pinned against the wall pushes the mallet back, never through
            for (const p of live)
                mallets.forEach((m) => {
                    const dx = m.x - p.x;
                    const dy = m.y - p.y;
                    const d = Math.hypot(dx, dy);
                    const lim = m.r + R_PUCK - 0.5;
                    if (d < lim && d > 0) {
                        m.x = p.x + (dx / d) * lim;
                        m.y = p.y + (dy / d) * lim;
                    }
                });
        }
        mallets.forEach((m) => (m.hitCool -= dt));
    };

    // ---------- drawing the table each frame ----------
    const renderPlay = (dt: number) => {
        const m = mesa();
        const sx = shake > 0 ? rnd(-2, 2) * (shake / 0.35) : 0;
        const sy = shake > 0 ? rnd(-2, 2) * (shake / 0.35) : 0;
        table.transform.x = sx;
        table.transform.y = sy;
        pools.forEach((l) => {
            l.s.visible = l.g.visible = m.id === 'volcan' && state === 'play';
            const k = 0.5 + Math.sin(t * 2.2 + l.phase) * 0.15;
            l.g.tint.a = k;
            l.s.transform.rotation = Math.sin(t * 0.5 + l.phase) * 0.2;
        });
        // the wind's flags
        const windy = m.id === 'malecon' && state === 'play';
        flags.forEach((f) => {
            f.visible = windy;
            const ang = Math.atan2(wind.y, wind.x);
            f.transform.rotation = ang;
            const k = Math.min(1.2, 0.5 + Math.hypot(wind.x, wind.y) / 90);
            f.transform.scaleX = k;
            f.transform.scaleY = 0.9 + Math.sin(t * 12 + f.transform.x) * 0.1;
        });
        if (windy && Math.random() < dt * (6 + Math.hypot(wind.x, wind.y) / 8)) {
            const wl = Math.hypot(wind.x, wind.y) || 1;
            part(tex.streak, rnd(G.X0, G.X1), rnd(G.Y0, G.Y1), (wind.x / wl) * 140, (wind.y / wl) * 140, { life: 0.8, color: '#ffffff', z: 3, scale: 1 });
            parts.forEach((q) => q.on && q.s.texture === tex.streak && (q.s.tint.a = 0.35));
        }
        if (m.id === 'hielo' && Math.random() < dt * 3) part(tex.dot, rnd(G.X0, G.X1), rnd(G.Y0, G.Y1), 0, 0, { life: 0.6, color: '#ffffff', add: true, z: 2 });
        // goals closed by achiote
        plates.forEach((pair, side) => {
            const on = achiote[side]! > 0 && state === 'play';
            const gap = G.GOAL - goalHalf(side);
            pair.forEach((pl, i) => {
                pl.visible = on;
                pl.height = gap;
                pl.transform.y = G.CY + (i ? 1 : -1) * G.GOAL + sy;
                pl.transform.x = (side ? G.X1 + 3 : G.X0 - 3) + sx;
                pl.tint.a = achiote[side]! < 2 && Math.floor(t * 8) % 2 ? 0.4 : 1;
            });
        });
        // pucks and their trails
        for (const p of pucks) {
            p.s.visible = p.on;
            if (!p.on) {
                p.trail.forEach((s) => (s.visible = false));
                continue;
            }
            p.s.transform.x = p.x + sx;
            p.s.transform.y = p.y + sy;
            p.s.transform.rotation = p.rot;
            p.hist.unshift({ x: p.x, y: p.y });
            if (p.hist.length > 12) p.hist.pop();
            const sp = Math.hypot(p.vx, p.vy);
            const showTrail = p.fire > 0 || sp > 330;
            p.trail.forEach((s, i) => {
                const hpt = p.hist[(i + 1) * 2];
                s.visible = showTrail && !!hpt;
                if (!hpt) return;
                s.transform.x = hpt.x + sx;
                s.transform.y = hpt.y + sy;
                const k = (1 - i / 4) * (p.fire > 0 ? 0.75 : 0.45);
                s.transform.scaleX = s.transform.scaleY = k;
                tint(s, p.fire > 0 ? '#ff5a1a' : '#fff0c0', p.fire > 0 ? 0.9 : 0.35);
            });
            if (p.fire > 0 && Math.random() < dt * 40) part(tex.dot, p.x, p.y, rnd(-30, 30), rnd(-30, 30), { drag: 3, life: 0.35, color: pick(['#ff3a1a', '#ffb020']), add: true, z: 9 });
        }
        mallets.forEach((ml, side) => {
            ml.s.visible = state === 'play' || state === 'end';
            ml.s.transform.x = ml.x + sx;
            ml.s.transform.y = ml.y + sy;
            const k = ml.r / R_MALLET;
            ml.s.transform.scaleX = ml.s.transform.scaleY = k;
            const glowOn = ml.chile > 0 || ml.big > 0;
            ml.glow.visible = glowOn && ml.s.visible;
            ml.glow.transform.x = ml.x + sx;
            ml.glow.transform.y = ml.y + sy;
            ml.glow.transform.scaleX = ml.glow.transform.scaleY = k * (1 + Math.sin(t * 10) * 0.08);
            tint(ml.glow, ml.chile > 0 ? '#ff3a1a' : '#fff8d0', ml.big > 0 && ml.big < 2 && Math.floor(t * 8) % 2 ? 0.2 : 0.7);
            if (ml.chile > 0 && Math.random() < dt * 14) part(tex.dot, ml.x + rnd(-ml.r, ml.r) * 0.6, ml.y + rnd(-ml.r, ml.r) * 0.6, 0, rnd(-40, -10), { life: 0.4, color: '#ff6a1a', add: true, z: 13 });
            void side;
        });
        item.s.visible = item.glow.visible = item.on;
        if (item.on) {
            const bob = Math.sin(t * 5) * 1.5;
            item.s.transform.x = item.x + sx;
            item.s.transform.y = item.y + bob + sy;
            item.s.tint.a = item.life < 2 && Math.floor(t * 10) % 2 ? 0.35 : 1;
            item.glow.transform.x = item.x + sx;
            item.glow.transform.y = item.y + sy;
            item.glow.transform.scaleX = item.glow.transform.scaleY = 0.7 + Math.sin(t * 6) * 0.1;
            tint(item.glow, ITEM_INFO[item.kind].color, 0.5);
        }
        // the score painted on the table: each turned to its player on a phone flat between them
        scoreTexts.forEach((s, side) => {
            s.visible = state === 'play' || state === 'end';
            s.text = String(score[side]);
            s.transform.rotation = facing() ? (side === 0 ? Math.PI / 2 : -Math.PI / 2) : 0;
            s.transform.x = G.MID + (side ? 30 : -30) + sx;
            s.transform.y = G.CY + sy;
            const flash = lastGoalBy === side && sayT > 0 && Math.floor(t * 8) % 2 === 0;
            tint(s, flash ? '#ffffff' : PLAYER_COLORS[side]!.main, flash ? 0.9 : 0.5);
        });
        const top = (state === 'play' || state === 'end') && !facing();
        metaText.visible = topBand.visible = top;
        metaText.text = 'a ' + meta() + ' goles  ·  ' + m.name;
        nameTexts.forEach((s, side) => {
            s.visible = top;
            s.text = sideName(side) + (mallets[side]!.chile > 0 ? '  · chile' : mallets[side]!.big > 0 ? '  · cuajada' : achiote[1 - side]! > 0 ? '  · achiote' : '');
        });
        itemBanner.forEach((b, side) => {
            itemBannerT[side] = Math.max(0, itemBannerT[side]! - dt);
            b.visible = itemBannerT[side]! > 0 && state === 'play';
            const rot = facing() ? (side === 0 ? Math.PI / 2 : -Math.PI / 2) : 0;
            b.transform.rotation = rot;
            if (facing()) {
                b.anchor = { x: 0.5, y: 0.5 };
                b.transform.x = side === 0 ? G.X0 + 40 : G.X1 - 40;
                b.transform.y = G.CY;
            } else {
                b.anchor = { x: side, y: 0.5 };
                b.transform.x = side === 0 ? G.X0 + 6 : G.X1 - 6;
                b.transform.y = G.Y1 - 14 - (1.6 - itemBannerT[side]!) * 6;
            }
            b.tint.a = Math.min(1, itemBannerT[side]! * 3);
        });
    };

    const updateParts = (dt: number) => {
        for (const p of parts) {
            if (!p.on) continue;
            p.life -= dt;
            if (p.life <= 0) {
                p.on = false;
                p.s.visible = false;
                continue;
            }
            p.vy += p.g * dt;
            const dr = Math.exp(-p.drag * dt);
            p.vx *= dr;
            p.vy *= dr;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.s.transform.x = p.x;
            p.s.transform.y = p.y;
            p.s.transform.rotation += p.spin * dt;
            const a = Math.min(1, p.life / (p.max * 0.5));
            p.s.tint.a = p.s.texture === tex.streak ? a * 0.35 : a;
        }
    };

    // ---------- menus ----------
    type TButton = { x: number; y: number; w: number; h: number; on: () => void; left?: () => void; right?: () => void };
    let buttons: TButton[] = [];
    const hideMenus = () => {
        [...titleBits, ...rivalBits, thumb, thumbFrame, ...lines, ...hints, ...bars, ...setupLabels, ...setupValues, playLabel, setupDoes, setupHelp].forEach((s) => (s.visible = false));
        buttons = [];
    };
    const menuLine = (i: number, text: string, y: number, selected: boolean, color = '#ffffff', w = 200, onTap?: TButton) => {
        const l = lines[i]!;
        setText(l, (selected ? '▶ ' : '') + text + (selected ? ' ◀' : ''), W / 2, y, selected ? '#ffd040' : color);
        const b = bars[i]!;
        b.visible = true;
        b.width = w;
        b.height = 14;
        b.transform.x = W / 2;
        b.transform.y = y + 4;
        tint(b, selected ? '#5a2a1a' : '#24141c', selected ? 0.95 : 0.75);
        if (onTap) buttons.push(onTap);
    };
    const hint = (i: number, text: string, y: number, color = '#c8b8c0') => setText(hints[i]!, text, W / 2, y, color);

    const drawMenus = () => {
        hideMenus();
        shade.visible = state !== 'play' || paused;
        if (state === 'play' && !paused) return;
        if (state === 'title') {
            shade.tint.a = 0.55;
            const y0 = H / 2 - 100;
            titleBits.forEach((s) => (s.visible = true));
            titleA.transform.y = y0 + 8;
            titleShadow.transform.y = y0 + 10;
            titleB.transform.y = y0 + 36;
            titleTortilla.transform.x = W / 2;
            titleTortilla.transform.y = y0 + 72;
            titleTortilla.transform.rotation = t * 3;
            titleTortilla.transform.x = W / 2 + Math.sin(t * 2.4) * 46;
            titleMallets[0]!.transform.x = W / 2 - 72;
            titleMallets[1]!.transform.x = W / 2 + 72;
            titleMallets.forEach((m, i) => (m.transform.y = y0 + 72 + Math.sin(t * 2.4 + (i ? Math.PI : 0)) * 6));
            const opts = ['Contra la compu', 'Dos jugadores', 'Salir'];
            opts.forEach((o, i) =>
                menuLine(i, o, y0 + 98 + i * 18, titleSel === i, '#ffffff', 170, {
                    x: W / 2, y: y0 + 102 + i * 18, w: 170, h: 16,
                    on: () => {
                        titleSel = i;
                        chooseTitle();
                    },
                }),
            );
            const rec = 'Rivales vencidos: ' + st.vencidos.filter(Boolean).length + '/3   ·   Partidas: ' + st.partidas;
            hint(0, MOBILE ? 'Dos jugadores: el teléfono acostado en la mesa, cada quien arrastra su mazo en su mitad.' : 'Rojo: WASD  ·  Azul: flechas  ·  o dos mandos', y0 + 156);
            hint(1, rec, y0 + 182, '#ffe9a0');
        } else if (state === 'rival') {
            shade.tint.a = 0.8;
            setText(lines[5]!, 'Elegí a tu rival', W / 2, 12, '#ffd040');
            const rowH = Math.min(46, (H - 64) / 3);
            RIVALS.forEach((rv, i) => {
                const y = 40 + i * rowH + rowH / 2;
                const r = rivalRows[i]!;
                [r.face, r.name, r.role, r.level].forEach((s) => (s.visible = true));
                r.face.transform.x = W / 2 - 110;
                r.face.transform.y = y;
                r.face.texture = tex.faces[rv.id][Math.floor(t * 1.3 + i) % 7 === 0 && (t * 1.3) % 1 < 0.15 ? 1 : 0]!;
                r.face.transform.scaleX = r.face.transform.scaleY = rivalSel === i ? 1.2 : 1;
                r.name.text = rv.name + (st.vencidos[i] ? '  ★' : '');
                r.name.transform.x = W / 2 - 88;
                r.name.transform.y = y - 6;
                tint(r.name, rivalSel === i ? '#ffd040' : '#ffffff');
                r.role.transform.x = W / 2 - 88;
                r.role.transform.y = y + 7;
                r.level.transform.x = W / 2 + 128;
                r.level.transform.y = y;
                const b = bars[i]!;
                b.visible = true;
                b.width = 270;
                b.height = rowH - 6;
                b.transform.x = W / 2;
                b.transform.y = y;
                tint(b, rivalSel === i ? '#5a2a1a' : '#24141c', 0.9);
                buttons.push({ x: W / 2, y, w: 270, h: rowH - 4, on: () => (rivalSel === i ? chooseRival() : ((rivalSel = i), sfx('blip'))) });
            });
            hint(0, '"' + RIVALS[rivalSel]!.intro + '"', H - 34, RIVALS[rivalSel]!.color);
            hint(1, MOBILE ? 'A: elegir   ·   B: volver' : 'Enter: elegir   ·   Shift: volver', H - 14, '#8a7a88');
        } else if (state === 'setup') {
            shade.tint.a = 0.8;
            setText(lines[5]!, mode === 'cpu' ? 'Contra ' + RIVALS[rivalSel]!.name : 'Dos jugadores', W / 2, 8, '#ffd040');
            const rows = [
                { label: 'Mesa', value: mesa().short, cycle: (d: number) => (mesaIdx = (mesaIdx + d + 4) % 4) },
                { label: 'Goles para ganar', value: String(meta()), cycle: (d: number) => (metaIdx = (metaIdx + d + 3) % 3) },
                { label: 'Ingredientes', value: itemsOn ? 'Sí' : 'No', cycle: () => (itemsOn = !itemsOn) },
                { label: 'Narrador', value: st.voz ? 'Con voz' : 'Solo letras', cycle: () => discoStore.set((s) => void (s.voz = s.voz ? 0 : 1)) },
            ];
            const lx = 28;
            const y0 = 34;
            const rowH = H > 220 ? 26 : 22;
            rows.forEach((r, i) => {
                const y = y0 + i * rowH;
                const sel = setupSel === i;
                setText(setupLabels[i]!, r.label, lx, y + 4, sel ? '#ffd040' : '#c8b8c0');
                setText(setupValues[i]!, '◀ ' + r.value + ' ▶', lx + 176, y + 4, sel ? '#ffffff' : '#e8d8e0');
                const b = bars[i]!;
                b.visible = true;
                b.width = 236;
                b.height = rowH - 4;
                b.transform.x = lx + 112;
                b.transform.y = y + 9;
                tint(b, sel ? '#5a2a1a' : '#24141c', 0.9);
                const cycle = (d: number) => {
                    setupSel = i;
                    r.cycle(d);
                    sfx('blip');
                };
                buttons.push({ x: lx + 112, y: y + 9, w: 236, h: rowH - 2, on: () => cycle(1), left: () => cycle(-1), right: () => cycle(1) });
            });
            // play
            const py = y0 + 4 * rowH + 6;
            const pb = bars[4]!;
            pb.visible = true;
            pb.width = 120;
            pb.height = 16;
            pb.transform.x = lx + 112;
            pb.transform.y = py + 5;
            tint(pb, setupSel === 4 ? '#c8401a' : '#5a2a1a', 1);
            buttons.push({ x: lx + 112, y: py + 5, w: 120, h: 18, on: () => ((setupSel = 4), startMatch()) });
            playLabel.visible = true;
            playLabel.transform.x = lx + 112;
            playLabel.transform.y = py;
            tint(playLabel, setupSel === 4 ? '#ffffff' : '#ffd040');
            // the table's picture and what it does
            thumb.visible = thumbFrame.visible = true;
            thumb.texture = tex.thumbs[mesa().id];
            thumb.transform.x = thumbFrame.transform.x = W - 64;
            thumb.transform.y = thumbFrame.transform.y = 70;
            tint(thumbFrame, mesa().color);
            setupDoes.visible = true;
            setupDoes.text = mesa().name + ': ' + mesa().does;
            setupDoes.transform.x = W - 64;
            setupDoes.transform.y = 104;
            setupHelp.visible = true;
            setupHelp.text = MOBILE ? '▲▼ elegir · ◀▶ cambiar · A: ¡a jugar!' : '▲▼ elegir · ◀▶ cambiar · Enter: ¡a jugar!';
            setupHelp.transform.y = H - 14;
        } else if (state === 'end') {
            shade.tint.a = 0.7;
            const rv = RIVALS[rivalSel]!;
            const humanWon = mode === 'cpu' && winner === 0 && !AUTO;
            const title = mode === 'cpu' && !AUTO ? (humanWon ? '¡GANASTE!' : '¡PERDISTE!') : '¡GANÓ ' + sideName(winner).toUpperCase() + '!';
            if (facing()) {
                // each player reads their own result, turned to them
                [0, 1].forEach((side) => {
                    const b = big[side]!;
                    b.visible = true;
                    b.text = side === winner ? '¡GANASTE!' : 'PERDISTE';
                    tint(b, side === winner ? '#ffd040' : '#c8b8c0');
                    b.transform.rotation = side === 0 ? Math.PI / 2 : -Math.PI / 2;
                    b.transform.x = side === 0 ? G.X0 + 50 : G.X1 - 50;
                    b.transform.y = G.CY;
                    const s = bigSub[side]!;
                    s.visible = true;
                    s.text = score[side] + ' a ' + score[1 - side];
                    tint(s, '#fff4d0');
                    s.transform.rotation = b.transform.rotation;
                    s.transform.x = side === 0 ? G.X0 + 38 : G.X1 - 38;
                    s.transform.y = G.CY;
                });
            } else {
                big[0]!.visible = true;
                big[0]!.text = title;
                big[0]!.transform.rotation = 0;
                big[0]!.transform.x = W / 2;
                big[0]!.transform.y = 34;
                tint(big[0]!, winner >= 0 ? PLAYER_COLORS[winner]!.main : '#ffffff');
                bigSub[0]!.visible = true;
                bigSub[0]!.transform.rotation = 0;
                bigSub[0]!.text = score[0] + '  a  ' + score[1];
                bigSub[0]!.transform.x = W / 2;
                bigSub[0]!.transform.y = 48;
                tint(bigSub[0]!, '#fff4d0');
                if (mode === 'cpu') hint(0, '"' + (humanWon ? rv.lose : rv.win) + '"', 66, rv.color);
            }
            big[2]!.visible = bigSub[2]!.visible = false;
            const opts = ['Revancha', 'Cambiar mesa', 'Salir'];
            const w = facing() ? 120 : 160;
            const y0 = facing() ? G.CY - 26 : 96;
            opts.forEach((o, i) =>
                menuLine(i, o, y0 + i * 20, endSel === i, '#ffffff', w, {
                    x: W / 2, y: y0 + i * 20 + 4, w, h: 18,
                    on: () => {
                        endSel = i;
                        chooseEnd();
                    },
                }),
            );
        }
        if (paused) {
            shade.tint.a = 0.7;
            setText(lines[5]!, 'Pausa', W / 2, H / 2 - 50, '#ffd040');
            ['Seguir', 'Reiniciar partido', 'Salir al inicio'].forEach((o, i) =>
                menuLine(i, o, H / 2 - 22 + i * 20, pauseSel === i, '#ffffff', 170, {
                    x: W / 2, y: H / 2 - 18 + i * 20, w: 170, h: 18,
                    on: () => {
                        pauseSel = i;
                        choosePause();
                    },
                }),
            );
        }
    };
    const setupLabels = [0, 1, 2, 3].map(() => createText({ text: '', anchor: { x: 0, y: 0 }, zIndex: 93, visible: false }));
    const setupValues = [0, 1, 2, 3].map(() => createText({ text: '', anchor: { x: 0.5, y: 0 }, zIndex: 93, visible: false, font: 'nacatamalon:thin' }));
    const playLabel = createText({ text: '¡A jugar!', anchor: { x: 0.5, y: 0 }, zIndex: 93, visible: false });
    const setupDoes = createText({ text: '', style: { maxWidth: 110, align: 'center' }, anchor: { x: 0.5, y: 0 }, tint: '#e8d8e0', zIndex: 93, visible: false, font: 'nacatamalon:thin' });
    const setupHelp = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 }, tint: '#8a7a88', zIndex: 93, visible: false, font: 'nacatamalon:thin' });

    const chooseTitle = () => {
        sfx('go');
        if (titleSel === 2) {
            salirAlMenu(() => scene.change('Menu'));
            return;
        }
        mode = titleSel === 0 ? 'cpu' : 'dos';
        state = titleSel === 0 ? 'rival' : 'setup';
        setupSel = 4;
        stateTime = 0;
    };
    const chooseRival = () => {
        sfx('go');
        state = 'setup';
        setupSel = 4;
        stateTime = 0;
    };
    const chooseEnd = () => {
        sfx('go');
        if (endSel === 0) startMatch();
        else if (endSel === 1) {
            state = 'setup';
            setupSel = 0;
            stateTime = 0;
        } else toTitle();
    };
    const choosePause = () => {
        sfx('go');
        paused = false;
        if (pauseSel === 1) startMatch();
        else if (pauseSel === 2) toTitle();
    };
    const finish = () => {
        state = 'end';
        stateTime = 0;
        endSel = 0;
        sfx('win');
        discoStore.set((s) => {
            s.partidas += 1;
            if (mode === 'cpu' && winner === 0 && !AUTO) {
                s.victorias += 1;
                s.vencidos[rivalSel] = 1;
            }
        });
    };

    // ---------- for tests ----------
    const api = {
        estado: () => (paused ? 'pausa' : state),
        marcador: () => [...score],
        tortillas: () => pucks.filter((p) => p.on).map((p) => ({ x: Math.round(p.x), y: Math.round(p.y), vx: Math.round(p.vx), vy: Math.round(p.vy), fuego: p.fire > 0 })),
        mazos: () => mallets.map((m) => ({ x: Math.round(m.x), y: Math.round(m.y), r: m.r, chile: m.chile > 0 })),
        item: () => (item.on ? item.kind : null),
        achiote: () => [...achiote],
        viento: () => ({ x: Math.round(wind.x), y: Math.round(wind.y) }),
        /** Puts a tortilla somewhere, moving. */
        lanzar: (x: number, y: number, vx: number, vy: number) => {
            countdown = 0;
            placePuck(pucks[0]!, x, y, vx, vy);
        },
        mesa: () => mesa().id,
    };
    (window as unknown as { __disco: typeof api }).__disco = api;

    // ---------- start ----------
    resetMallets();
    if (START_DOS) {
        mode = 'dos';
        startMatch();
    } else if (START_PLAY) {
        mode = 'cpu';
        startMatch();
    } else if (START_RIVAL >= 0) {
        mode = 'cpu';
        state = 'setup';
    }
    if (START_FIN) {
        if ((state as TState) !== 'play') {
            mode = START_DOS ? 'dos' : 'cpu';
            startMatch();
        }
        score = [meta(), Math.max(0, meta() - 2)];
        winner = 0;
        finish();
    }

    const tapAt = () => {
        if (!pointer.justPressed()) return null;
        const p = pointer.position();
        if (!p || (MOBILE && sobreControl(p.screenX, p.screenY))) return null;
        return { x: p.worldX, y: p.worldY };
    };

    useUpdate((delta) => {
        const dt = Math.min(delta, 1 / 30);
        t += dt;
        stateTime += dt;
        input.poll();
        const fire = actions.justPressed('fire') || (!MOBILE && keys.justPressed('Enter'));
        const back = actions.justPressed('dash') || (!MOBILE && keys.justPressed('Escape') && state !== 'play');
        const pause = actions.justPressed('pause') && !keys.justPressed('Enter');
        const tap = tapAt();
        const tapped = () => {
            if (!tap) return false;
            const b = buttons.find((q) => Math.abs(tap.x - q.x) <= q.w / 2 && Math.abs(tap.y - q.y) <= q.h / 2);
            if (!b) return false;
            if (b.left && tap.x < b.x - b.w / 2 + 70) b.left();
            else if (b.right && tap.x > b.x + b.w / 2 - 70) b.right();
            else b.on();
            return true;
        };
        shake = Math.max(0, shake - dt);
        sayT = Math.max(0, sayT - dt);

        if (paused) {
            if (pressed('up')) (pauseSel = (pauseSel + 2) % 3), sfx('blip');
            if (pressed('down')) (pauseSel = (pauseSel + 1) % 3), sfx('blip');
            if (pause || back) {
                paused = false;
                music.fade(1, 0.3);
            } else if (fire) choosePause();
            else tapped();
            if (!paused) music.fade(1, 0.3);
            drawMenus();
            renderPlay(0);
            return;
        }

        if (state === 'title') {
            if (pressed('up')) (titleSel = (titleSel + 2) % 3), sfx('blip');
            if (pressed('down')) (titleSel = (titleSel + 1) % 3), sfx('blip');
            if (back) salirAlMenu(() => scene.change('Menu'));
            else if (fire || pause) chooseTitle();
            else tapped();
        } else if (state === 'rival') {
            if (pressed('up')) (rivalSel = (rivalSel + 2) % 3), sfx('blip');
            if (pressed('down')) (rivalSel = (rivalSel + 1) % 3), sfx('blip');
            if (back) (state = 'title'), sfx('blip');
            else if (fire || pause) chooseRival();
            else tapped();
        } else if (state === 'setup') {
            if (pressed('up')) (setupSel = (setupSel + 4) % 5), sfx('blip');
            if (pressed('down')) (setupSel = (setupSel + 1) % 5), sfx('blip');
            const d = (pressed('right') ? 1 : 0) - (pressed('left') ? 1 : 0);
            const cycle = (dd: number) => {
                if (setupSel === 0) mesaIdx = (mesaIdx + dd + 4) % 4;
                else if (setupSel === 1) metaIdx = (metaIdx + dd + 3) % 3;
                else if (setupSel === 2) itemsOn = !itemsOn;
                else if (setupSel === 3) discoStore.set((s) => void (s.voz = s.voz ? 0 : 1));
                sfx('blip');
            };
            if (d && setupSel < 4) cycle(d);
            if (back) (state = mode === 'cpu' ? 'rival' : 'title'), sfx('blip');
            else if (fire || pause) {
                if (setupSel === 4) startMatch();
                else cycle(1);
            } else tapped();
            table.texture = tex.tables[mesa().id];
        } else if (state === 'play') {
            if (pause || (!MOBILE && keys.justPressed('Escape'))) {
                paused = true;
                pauseSel = 0;
                music.fade(0.4, 0.3);
                sfx('blip');
            }
            matchT += dt;
            // the countdown, then the first serve in the middle
            if (countdown > 0) {
                const before = Math.ceil(countdown / 0.8);
                countdown -= dt;
                const now = Math.ceil(countdown / 0.8);
                if (countdown <= 0) {
                    serve();
                    announce('¡YA!', '', '#ffd040', 0.6);
                } else {
                    if (now !== before || stateTime < dt * 1.5) sfx('tick');
                    if (sayT <= 0 || now !== before) announce(String(now), mode === 'cpu' ? RIVALS[rivalSel]!.name : 'Rojo contra Azul', '#ffffff', 0.8);
                }
            }
            if (serveT > 0) {
                serveT -= dt;
                if (serveT <= 0) serve();
            }
            // the wind on the malecón changes every few seconds
            if (mesa().id === 'malecon') {
                wind.t -= dt;
                if (wind.t <= 0) {
                    wind.t = rnd(5, 8);
                    const a = Math.random() < 0.7 ? (Math.random() < 0.5 ? -Math.PI / 2 : Math.PI / 2) + rnd(-0.5, 0.5) : rnd(0, TAU);
                    const s = rnd(40, 95);
                    wind.tx = Math.cos(a) * s;
                    wind.ty = Math.sin(a) * s;
                }
                wind.x += (wind.tx - wind.x) * Math.min(1, dt * 1.5);
                wind.y += (wind.ty - wind.y) * Math.min(1, dt * 1.5);
            }
            // ingredients
            if (itemsOn && winner < 0 && countdown <= 0) {
                if (!item.on) {
                    item.wait -= dt;
                    if (item.wait <= 0) spawnItem();
                } else {
                    item.life -= dt;
                    if (item.life <= 0) {
                        item.on = false;
                        item.wait = rnd(6, 10);
                    } else
                        for (const p of pucks)
                            if (p.on && p.last >= 0 && Math.hypot(p.x - item.x, p.y - item.y) < R_PUCK + 8) {
                                takeItem(p);
                                break;
                            }
                }
            }
            mallets.forEach((m) => {
                m.big = Math.max(0, m.big - dt);
                if (m.chile > 0) m.chile = Math.max(0, m.chile - dt);
                const want = m.big > 0 ? R_MALLET * 1.5 : R_MALLET;
                m.r += (want - m.r) * Math.min(1, dt * 8);
            });
            achiote[0] = Math.max(0, achiote[0]! - dt);
            achiote[1] = Math.max(0, achiote[1]! - dt);
            if (!paused) {
                drive(dt);
                if (winner < 0) physics(dt);
                else
                    mallets.forEach((m) => {
                        m.vx *= 0.8;
                        m.vy *= 0.8;
                    });
            }
            if (winner >= 0) {
                endT -= dt;
                if (endT <= 0) finish();
            }
        } else if (state === 'end') {
            if (pressed('up')) (endSel = (endSel + 2) % 3), sfx('blip');
            if (pressed('down')) (endSel = (endSel + 1) % 3), sfx('blip');
            if (back) toTitle();
            else if ((fire || pause) && stateTime > 0.4) chooseEnd();
            else if (stateTime > 0.4) tapped();
        }
        // the announcer's words fade out (not in the end screen, which uses the same texts)
        if (state === 'play' && !paused) {
            for (let i = 0; i < 3; i++) {
                const on = sayT > 0 && big[i]!.text !== '';
                if (!on) big[i]!.visible = bigSub[i]!.visible = false;
                else {
                    big[i]!.tint.a = Math.min(1, sayT * 3);
                    bigSub[i]!.tint.a = Math.min(1, sayT * 3);
                }
            }
        } else if (state !== 'end') for (let i = 0; i < 3; i++) big[i]!.visible = bigSub[i]!.visible = false;
        drawMenus();
        updateParts(dt);
        renderPlay(dt);
    });
    return createScene();
};
