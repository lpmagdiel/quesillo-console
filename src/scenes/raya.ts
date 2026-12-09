// JOCOTES EN RAYA: four in a row, original to this console. In the Masaya market at dusk the
// stall-keepers play on a mahogany board, red jocotes against golden nancites: each piece drops
// to the lowest free hole of its column, and the first to line up four (across, up or slanted)
// wins. Play against the computer (four rivals from the market, from easy to expert) or against
// another person on the same console.
import { createScene, createSprite, createText, getColor, useActions, useKeyboard, usePointer, useScene, useSound, useUpdate } from 'nacatamalon';
import type { TColor, TSprite, TText, TTexture } from 'nacatamalon';
import { bloom, usePostProcess } from 'nacatamalon/effects';
import { createPixelTexture } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { MOBILE } from '../layout';
import { MENU_PAD, SCREEN_H, SCREEN_W } from '../screen';
import { BULB_COLORS, RAYA, boardLook, bulbs, drawBackPlate, drawBoard, drawConfetti, drawDot, drawFace, drawGlow, drawMarket, drawPiece, drawShadow, drawSpark } from '../arcade/raya-art';
import type { TMood, TRival } from '../arcade/raya-art';
import { Board, COLS, DIFFICULTIES, ROWS, Thinker } from '../arcade/raya-ai';
import type { TPlayer } from '../arcade/raya-ai';
import { SFX, decay, sound, sweep } from '../arcade/synth';
import { useArcadeInput } from '../arcade/input';
import { arcadeStore } from '../arcade/store';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';
import { RAYA_THEME, composeSong } from '../music';

const W = SCREEN_W;
const H = SCREEN_H;
const TOP = -MENU_PAD;
const CS = H >= 256 ? 30 : 26;
const PR = Math.round(CS * 0.42);
const L = boardLook(CS);
const BX = Math.round((W - L.width) / 2);
const BY = TOP + H - L.height - L.feet - 3;
const HOVER_Y = BY - CS / 2 - 2;
const TAU = Math.PI * 2;
const hx = (c: number) => BX + L.margin + c * CS + CS / 2;
/** Row 0 is the bottom one. */
const hy = (r: number) => BY + L.margin + (ROWS - 1 - r) * CS + CS / 2;

// test params: ?juego=raya&rival=N&jugar starts a game against that rival, &dos a game for two,
// &auto=N lets the computer (level N) play the first player's moves too
const QUERY = new URLSearchParams(location.search);
const START_RIVAL = QUERY.has('rival') ? Math.min(3, Math.max(0, Math.floor(Number(QUERY.get('rival')) || 0))) : -1;
const START_PLAY = QUERY.has('jugar');
const START_DOS = QUERY.has('dos');
const AUTO = QUERY.has('auto') ? Math.min(3, Math.max(0, Math.floor(Number(QUERY.get('auto')) || 0))) : -1;

type TRivalInfo = {
    id: TRival;
    name: string;
    level: string;
    color: string;
    intro: string;
    win: string;
    lose: string;
    draw: string;
    think: string[];
    /** What they say when you block a line of theirs, or make a line of three. */
    worried: string[];
};
const RIVALS: TRivalInfo[] = [
    {
        id: 'tavito',
        name: 'Tavito',
        level: 'Fácil',
        color: '#7fd1ff',
        intro: '¡Juguemos! Mi abuela dice que soy bueno pa\' esto.',
        win: '¡Gané, gané! ¡Le voy a contar a mi mamá!',
        lose: 'Ideay... ¿otra, va?',
        draw: '¡Nadie ganó! Qué chiva.',
        think: ['Mmm...', '¿Aquí? No... ¡aquí!', 'Ya sé, ya sé.'],
        worried: ['¡Ey, no se vale!', '¡Ay, no la vi!'],
    },
    {
        id: 'chayo',
        name: 'Doña Chayo',
        level: 'Normal',
        color: '#ff9ef0',
        intro: 'Mientras no llegan clientes, echemos una partidita, mi amor.',
        win: '¡Ay, qué lindo! Te gané como a los marchantes.',
        lose: '¡Púchica! Me distraje con los jocotes.',
        draw: 'Empate, pues. Ni vos ni yo.',
        think: ['A ver, a ver...', 'Ajá...', 'Dejame ver...'],
        worried: ['¡Mirá vos, qué viva!', 'Ah, ¿con esas andás?'],
    },
    {
        id: 'moncho',
        name: 'Don Moncho',
        level: 'Difícil',
        color: '#ffc83d',
        intro: 'Cuarenta años jugando en el parque central. Andá con cuidado, muchacho.',
        win: 'Así se juega, chavalo. Volvé cuando querás.',
        lose: '¡Hombré! Me ganaste limpio. Te felicito.',
        draw: 'Tablas. Sos más mañoso de lo que pensaba.',
        think: ['Hmm...', 'Dejame pensar...', 'Ajá, ya veo...'],
        worried: ['¡Ve qué jugadita!', 'No está mal, no está mal...'],
    },
    {
        id: 'profe',
        name: 'La Profe',
        level: 'Experto',
        color: '#7ef0c0',
        intro: 'Calculo cada jugada hasta el final. Salí vos primero, si querés.',
        win: 'Lo vi venir desde hace rato. Estudiá, pues.',
        lose: '¡Increíble! Nadie me ganaba desde 1998.',
        draw: 'Empate. Nada mal, nada mal.',
        think: ['Calculando...', 'Interesante...', 'Mmm, ya veo.'],
        worried: ['Vaya, vaya...', 'Eso no lo esperaba.'],
    },
];

const SOUNDS = {
    tick: () =>
        sound(
            { len: 0.03, noise: () => 1, noiseTone: () => 0.85, env: decay(3), vol: 0.12 },
            { len: 0.035, freq: () => 1700, wave: 'sine', env: decay(3), vol: 0.06 },
        ),
    whoosh: () => sound({ len: 0.16, noise: () => 1, noiseTone: (t) => 0.05 + t * 0.25, env: (t) => Math.sin(t * Math.PI), vol: 0.16 }),
    clack: () =>
        sound(
            { len: 0.09, freq: sweep(1150, 520), wave: 'tri', env: decay(2.2), vol: 0.36 },
            { len: 0.05, noise: () => 1, noiseTone: () => 0.55, env: decay(2.2), vol: 0.32 },
            { len: 0.14, freq: () => 170, wave: 'sine', env: decay(1.6), vol: 0.34 },
        ),
    clackSoft: () =>
        sound(
            { len: 0.06, freq: sweep(1400, 700), wave: 'tri', env: decay(2.5), vol: 0.2 },
            { len: 0.04, noise: () => 1, noiseTone: () => 0.6, env: decay(2.5), vol: 0.14 },
        ),
    rattle: () =>
        sound(
            { len: 0.7, noise: () => 1, noiseTone: () => 0.5, env: (t) => (Math.sin(t * 140) > 0.4 ? 1 : 0.15) * Math.pow(1 - t, 1.2), vol: 0.28 },
            { len: 0.7, freq: (t) => 900 + Math.sin(t * 160) * 300, wave: 'tri', env: (t) => (Math.sin(t * 140 + 1) > 0.6 ? 0.8 : 0) * Math.pow(1 - t, 1.3), vol: 0.1 },
        ),
    win: SFX.clear,
    lose: () =>
        sound(
            ...[7, 5, 3, 0].map((k, i) => ({
                len: 0.16 * (i + 1) + (i === 3 ? 0.5 : 0.1),
                freq: (t: number) => (t * (0.16 * (i + 1) + (i === 3 ? 0.5 : 0.1)) < 0.16 * i ? 0 : 392 * Math.pow(2, k / 12)),
                wave: 'tri' as const,
                env: (t: number) => (t * (0.16 * (i + 1) + (i === 3 ? 0.5 : 0.1)) < 0.16 * i ? 0 : Math.pow(1 - t, 0.6)),
                vol: 0.22,
            })),
        ),
    draw: () =>
        sound(
            { len: 0.5, freq: () => 523, duty: 0.25, env: (t) => (t < 0.4 ? Math.pow(1 - t / 0.4, 0.5) : 0), vol: 0.12 },
            { len: 0.8, freq: (t) => (t < 0.35 ? 0 : 523), duty: 0.25, env: (t) => (t < 0.35 ? 0 : Math.pow(1 - t, 0.6)), vol: 0.12 },
        ),
    sparkle: () => sound({ len: 0.25, freq: (t) => 2400 + Math.sin(t * 70) * 500, wave: 'sine', env: decay(1.4), vol: 0.07 }),
    blip: () => sound({ len: 0.05, freq: () => 880, duty: 0.25, env: decay(2), vol: 0.12 }),
    go: () => sound({ len: 0.18, freq: () => 1320, duty: 0.25, env: decay(1.2), vol: 0.14 }),
    nope: () => sound({ len: 0.12, freq: () => 140, duty: 0.5, env: decay(1.5), vol: 0.14 }),
};

type TState = 'title' | 'rivals' | 'play' | 'drop' | 'end' | 'clear';
type TPiece = { s: TSprite; on: boolean; who: TPlayer; c: number; r: number; y: number; vy: number; vx: number; x: number; rot: number; spin: number; settled: boolean; bounces: number };
type TPart = { s: TSprite; on: boolean; x: number; y: number; vx: number; vy: number; g: number; drag: number; life: number; max: number; spin: number; color: string; flutter: number };

export const Raya = () => {
    usePostProcess(bloom({ threshold: 0.8, intensity: 0.55, radius: 6 }));
    useScreenLook();
    useScreenOffset(MENU_PAD);
    const actions = useActions();
    const keys = useKeyboard();
    const pointer = usePointer();
    const scene = useScene();
    const input = useArcadeInput();
    const music = useBackgroundMusic(composeSong(RAYA_THEME, 47));
    const snd = Object.fromEntries(Object.entries(SOUNDS).map(([k, f]) => [k, useSound(f(), { volume: 0.9 })])) as Record<keyof typeof SOUNDS, ReturnType<typeof useSound>>;
    const sfx = (name: keyof typeof SOUNDS) => snd[name].play();
    // a key tapped between two frames never shows as held, so its press counts too
    const pressed = (d: 'left' | 'right' | 'up' | 'down') => input.pressed(d) || (actions.justPressed(d) && !input.held(d));

    // ---------- every texture (they can't be made from an update) ----------
    const tx = (p: TPixels, key: string) => createPixelTexture(p, { key: 'raya-' + key + '-' + CS });
    const FACES: TRival[] = ['tavito', 'chayo', 'moncho', 'profe', 'jugador1', 'jugador2'];
    const MOODS: TMood[] = ['feliz', 'habla', 'triste'];
    const tex = {
        market: tx(drawMarket(W, H), 'market'),
        board: tx(drawBoard(L, PR + 1), 'board'),
        back: tx(drawBackPlate(L), 'back'),
        shadow: tx(drawShadow(L.width + 40, 16), 'shadow'),
        piece: { 1: tx(drawPiece(1, PR), 'p1'), 2: tx(drawPiece(2, PR), 'p2') } as Record<TPlayer, TTexture>,
        small: { 1: tx(drawPiece(1, 6), 'p1s'), 2: tx(drawPiece(2, 6), 'p2s') } as Record<TPlayer, TTexture>,
        glow: tx(drawGlow(16), 'glow'),
        spark: tx(drawSpark(), 'spark'),
        dot: tx(drawDot(), 'dot'),
        confetti: tx(drawConfetti(), 'confetti'),
        face: Object.fromEntries(FACES.map((f) => [f, Object.fromEntries(MOODS.map((m) => [m, [false, true].map((b) => tx(drawFace(f, m, b), 'face-' + f + m + b))]))])) as Record<TRival, Record<TMood, TTexture[]>>,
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

    // ---------- the market and the board ----------
    createSprite({ texture: tex.market, anchor: { x: 0, y: 0 }, transform: { y: TOP }, zIndex: -50 });
    const lights = bulbs(W).map((b, i) => ({
        s: createSprite({ texture: tex.glow, blend: 'additive', transform: { x: b.x, y: TOP + b.y, scaleX: 0.5, scaleY: 0.5 }, zIndex: -40 }),
        dot: createSprite({ width: 3, height: 3, transform: { x: b.x, y: TOP + b.y + 1 }, zIndex: -39 }),
        color: BULB_COLORS[i % BULB_COLORS.length]!,
        phase: Math.random() * TAU,
    }));
    lights.forEach((l) => tint(l.dot, l.color));
    createSprite({ texture: tex.shadow, transform: { x: W / 2, y: BY + L.height + L.feet - 2 }, zIndex: -5 });
    createSprite({ texture: tex.back, anchor: { x: 0, y: 0 }, transform: { x: BX, y: BY }, zIndex: 0 });
    createSprite({ texture: tex.board, anchor: { x: 0, y: 0 }, transform: { x: BX - 8, y: BY }, zIndex: 10 });
    // the column under the hand lights up a little
    const colLight = createSprite({ width: CS - 2, height: ROWS * CS, anchor: { x: 0.5, y: 0 }, blend: 'additive', transform: { y: BY + L.margin }, zIndex: 11, visible: false });

    // ---------- the pieces ----------
    const pieces: TPiece[] = Array.from({ length: COLS * ROWS }, () => ({
        s: createSprite({ texture: tex.piece[1], zIndex: 5, visible: false }),
        on: false, who: 1, c: 0, r: 0, y: 0, vy: 0, vx: 0, x: 0, rot: 0, spin: 0, settled: true, bounces: 0,
    }));
    const hand = createSprite({ texture: tex.piece[1], zIndex: 12, visible: false });
    const handGlow = createSprite({ texture: tex.glow, blend: 'additive', zIndex: 11, visible: false, transform: { scaleX: 1.1, scaleY: 1.1 } });
    const ghost = createSprite({ texture: tex.piece[1], zIndex: 4, visible: false });
    const arrow = createText({ text: '▼', anchor: { x: 0.5, y: 0.5 }, zIndex: 12, visible: false });
    const winGlows = [0, 1, 2, 3, 4, 5, 6].map(() => createSprite({ texture: tex.glow, blend: 'additive', zIndex: 11, visible: false }));
    const winLine = createSprite({ width: 1, height: 3, anchor: { x: 0, y: 0.5 }, blend: 'additive', zIndex: 13, visible: false });

    // ---------- effects ----------
    const parts: TPart[] = Array.from({ length: 220 }, () => ({
        s: createSprite({ texture: tex.dot, zIndex: 40, visible: false }),
        on: false, x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 0, max: 1, spin: 0, color: '#ffffff', flutter: 0,
    }));
    const part = (texture: TTexture, x: number, y: number, vx: number, vy: number, o: { g?: number; drag?: number; life?: number; color?: string; add?: boolean; spin?: number; scale?: number; flutter?: number; z?: number } = {}) => {
        const p = parts.find((q) => !q.on);
        if (!p) return;
        Object.assign(p, { on: true, x, y, vx, vy, g: o.g ?? 0, drag: o.drag ?? 0, life: o.life ?? 0.8, max: o.life ?? 0.8, spin: o.spin ?? 0, color: o.color ?? '#ffffff', flutter: o.flutter ?? 0 });
        p.s.texture = texture;
        p.s.blend = o.add ? 'additive' : 'alpha';
        p.s.zIndex = o.z ?? 40;
        p.s.transform.rotation = Math.random() * TAU;
        p.s.transform.scaleX = p.s.transform.scaleY = o.scale ?? 1;
        p.s.visible = true;
        tint(p.s, p.color);
    };
    const dust = (x: number, y: number, n: number) => {
        for (let i = 0; i < n; i++) part(tex.dot, x + rnd(-PR, PR), y + PR - 2, rnd(-30, 30), rnd(-40, -10), { g: 60, drag: 3, life: rnd(0.3, 0.6), color: '#ffe0b0', add: true, z: 14 });
    };
    const sparkle = (x: number, y: number, color: string, n = 10) => {
        for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + rnd(-0.2, 0.2);
            part(tex.spark, x, y, Math.cos(a) * 80, Math.sin(a) * 80, { drag: 5, life: 0.5, add: true, color, z: 15 });
        }
    };
    const confetti = (colorsList: string[], n: number) => {
        for (let i = 0; i < n; i++)
            part(tex.confetti, rnd(0, W), TOP - rnd(0, 60), rnd(-20, 20), rnd(20, 70), { g: 25, drag: 0.6, life: rnd(2.5, 4), color: pick(colorsList), spin: rnd(-8, 8), flutter: rnd(20, 50), scale: rnd(1, 1.6), z: 60 });
    };
    let shake = 0;

    // ---------- the players' cards ----------
    const CW = BX - 12;
    const cardTop = TOP + 6;
    const cardH = Math.min(H - 12, BY + L.height - cardTop + 2);
    const makeCard = (side: 0 | 1) => {
        const x = side === 0 ? BX / 2 : W - BX / 2;
        const frame = createSprite({ width: CW, height: cardH, anchor: { x: 0.5, y: 0 }, transform: { x, y: cardTop }, zIndex: 30 });
        const inside = createSprite({ width: CW - 4, height: cardH - 4, anchor: { x: 0.5, y: 0 }, transform: { x, y: cardTop + 2 }, tint: 'rgba(18,10,26,0.86)', zIndex: 31 });
        const faceBack = createSprite({ width: 40, height: 40, anchor: { x: 0.5, y: 0 }, transform: { x, y: cardTop + 6 }, zIndex: 32 });
        const face = createSprite({ texture: tex.face.tavito.feliz[0]!, anchor: { x: 0.5, y: 0 }, transform: { x, y: cardTop + 6, scaleX: 1.25, scaleY: 1.25 }, zIndex: 33 });
        const name = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x, y: cardTop + 50 }, tint: '#ffffff', zIndex: 33 });
        // a long name ("Doña Chayo") in the narrow letters, so it fits the card
        const nameThin = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x, y: cardTop + 51 }, tint: '#ffffff', zIndex: 33, font: 'nacatamalon:thin' });
        const level = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x, y: cardTop + 62 }, tint: '#c8b8e0', zIndex: 33, font: 'nacatamalon:thin' });
        const piece = createSprite({ texture: tex.small[side === 0 ? 1 : 2], transform: { x: x - 10, y: cardTop + 80 }, zIndex: 33 });
        const wins = createText({ text: '0', anchor: { x: 0, y: 0.5 }, transform: { x: x - 1, y: cardTop + 80 }, tint: RAYA.gold, zIndex: 33 });
        const status = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x, y: cardTop + 92 }, tint: '#ffffff', zIndex: 33, font: 'nacatamalon:thin' });
        const say = createText({ text: '', style: { maxWidth: CW - 8, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x, y: cardTop + 106 }, tint: RAYA.cream, zIndex: 33, font: 'nacatamalon:thin' });
        return { x, frame, inside, faceBack, face, name, nameThin, level, piece, wins, status, say, text: '', sayT: 0, typed: 0, who: 'jugador1' as TRival, mood: 'feliz' as TMood, moodT: 0 };
    };
    const cards = [makeCard(0), makeCard(1)];
    const cardBits = cards.flatMap((c) => [c.frame, c.inside, c.faceBack, c.face, c.name, c.nameThin, c.level, c.piece, c.wins, c.status, c.say]);

    // ---------- overlays ----------
    const shade = createSprite({ width: W, height: H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(10,6,18,0.7)', zIndex: 80, visible: false });
    const big = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: TOP + 40 }, tint: RAYA.gold, zIndex: 84 });
    const bigShadow = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 + 2, y: TOP + 42 }, tint: RAYA.ink, zIndex: 83 });
    const sub = createText({ text: '', style: { maxWidth: 300, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: TOP + 64 }, tint: RAYA.cream, zIndex: 84, font: 'nacatamalon:thin' });
    const prompt = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: TOP + H - 40 }, tint: '#ffffff', zIndex: 84 });
    const prompt2 = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: TOP + H - 22 }, tint: '#c8b8e0', zIndex: 84, font: 'nacatamalon:thin' });
    const menuLines = [0, 1, 2].map(() => createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 0 }, tint: '#ffffff', zIndex: 92, visible: false }));
    const MID = TOP + H / 2;
/** Seconds after a game ends before its result shows over the board. */
const END_BOX = 1.6;

    // the title
    const titleShadow = createText({ text: 'JOCOTES', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 + 2, y: 0 }, tint: '#3a0a18', zIndex: 91 });
    const titleText = createText({ text: 'JOCOTES', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 0 }, tint: RAYA.red, zIndex: 92 });
    const titleSub = createText({ text: 'en  raya', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 0 }, tint: RAYA.nance, zIndex: 92 });
    const titleBlurb = createText({
        text: 'Mercado de Masaya, al caer la tarde. Los marchantes juegan cuatro en raya con jocotes y nancites: el primero que junta cuatro en línea gana.',
        style: { maxWidth: 300, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 0 }, tint: '#e8d8f0', zIndex: 92, font: 'nacatamalon:thin',
    });
    const titleRec = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 0 }, tint: '#ffe9a0', zIndex: 92, font: 'nacatamalon:thin' });
    const titlePieces = [1, 2, 1, 2].map((w, i) => createSprite({ texture: tex.piece[w as TPlayer], zIndex: 92, transform: { x: W / 2 + (i - 1.5) * (PR * 2 + 4), y: 0 } }));
    const titleBits: (TSprite | TText)[] = [titleShadow, titleText, titleSub, titleBlurb, titleRec, ...titlePieces];

    // choosing a rival
    const RROW = Math.min(34, (H - 70) / 4);
    const RY0 = MID - (RROW * 4) / 2 + 8;
    const rivalRows = RIVALS.map((rv, i) => {
        const y = RY0 + i * RROW;
        return {
            bar: createSprite({ width: 250, height: RROW - 4, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y }, zIndex: 85 }),
            face: createSprite({ texture: tex.face[rv.id].feliz[0]!, transform: { x: W / 2 - 104, y, scaleX: 0.85, scaleY: 0.85 }, zIndex: 87 }),
            name: createText({ text: rv.name, anchor: { x: 0, y: 0.5 }, transform: { x: W / 2 - 84, y: y - 5 }, tint: '#ffffff', zIndex: 87 }),
            level: createText({ text: rv.level, anchor: { x: 0, y: 0.5 }, transform: { x: W / 2 - 84, y: y + 7 }, tint: rv.color, zIndex: 87, font: 'nacatamalon:thin' }),
            star: createText({ text: '', anchor: { x: 1, y: 0.5 }, transform: { x: W / 2 + 118, y }, tint: RAYA.gold, zIndex: 87, font: 'nacatamalon:thin' }),
        };
    });
    const rivalTitle = createText({ text: 'Elegí a tu rival', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: TOP + 8 }, tint: RAYA.gold, zIndex: 87 });
    const rivalBits: (TSprite | TText)[] = [rivalTitle, ...rivalRows.flatMap((r) => [r.bar, r.face, r.name, r.level, r.star])];

    // ---------- the game ----------
    const st = arcadeStore.state;
    const board = new Board();
    let state: TState = 'title';
    let stateTime = 0;
    let t = 0;
    let paused = false;
    let pauseSel = 0;
    let titleSel = 0;
    let rivalSel = Math.min(3, st.rayaNivel);
    /** 0: two players; 1 to 4: against that rival (index + 1). */
    let rival = -1;
    let turn: TPlayer = 1;
    let starter: TPlayer = 1;
    let handCol = 3;
    let handX = hx(3);
    let lastMouse = { x: -1, y: -1 };
    let thinker: Thinker | null = null;
    let thinkT = 0;
    let cpuTarget = -1;
    let cpuStepT = 0;
    let falling: TPiece | null = null;
    let winner: TPlayer | 0 = 0;
    let winCells: [number, number][] = [];
    let score = { 1: 0, 2: 0, draws: 0 };
    let used = 0;
    let lastThreat = 0;

    const vsCpu = () => rival >= 0;
    const cpuSide = (): TPlayer | 0 => (vsCpu() ? 2 : 0);
    const isCpu = (p: TPlayer) => (vsCpu() && p === 2) || (AUTO >= 0 && p === 1);
    const levelOf = (p: TPlayer) => (p === 2 ? DIFFICULTIES[rival]! : DIFFICULTIES[AUTO]!);

    const say = (side: 0 | 1, text: string, mood: TMood = 'habla', time = 3) => {
        const c = cards[side]!;
        c.say.text = '';
        c.typed = 0;
        c.text = text;
        c.sayT = time;
        c.mood = mood;
        c.moodT = time;
    };
    const setupCards = () => {
        cards.forEach((c, i) => {
            const p = (i + 1) as TPlayer;
            if (vsCpu() && p === 2) {
                const rv = RIVALS[rival]!;
                c.who = rv.id;
                c.name.text = c.nameThin.text = rv.name;
                c.level.text = rv.level;
                tint(c.level, rv.color);
            } else {
                c.who = p === 1 ? 'jugador1' : 'jugador2';
                c.name.text = c.nameThin.text = vsCpu() ? 'Vos' : 'Jugador ' + p;
                c.level.text = p === 1 ? 'jocotes' : 'nancites';
                tint(c.level, p === 1 ? RAYA.red : RAYA.nance);
            }
            c.say.text = '';
            c.sayT = 0;
            c.mood = 'feliz';
        });
    };

    const saveWin = () => {
        if (!vsCpu() || winner !== 1 || AUTO >= 0) return;
        arcadeStore.set((s) => {
            s.raya = s.raya + 1;
            s.rayaNivel = Math.max(s.rayaNivel, rival + 1);
        });
    };

    const placeHand = (c: number) => {
        if (c === handCol) return;
        handCol = Math.max(0, Math.min(COLS - 1, c));
        sfx('tick');
    };

    const beginTurn = () => {
        state = 'play';
        stateTime = 0;
        thinker = null;
        cpuTarget = -1;
        if (isCpu(turn)) {
            thinker = new Thinker(board, turn, levelOf(turn));
            thinkT = rnd(0.45, 0.8) + (rival === 3 ? 0.3 : 0);
            if (vsCpu() && turn === 2 && board.moves > 2 && Math.random() < 0.3) say(1, pick(RIVALS[rival]!.think), 'habla', 1.6);
        } else if (!board.canPlay(handCol)) {
            // start over a free column
            handCol = [3, 2, 4, 1, 5, 0, 6].find((c) => board.canPlay(c)) ?? 3;
        }
    };

    const newGame = () => {
        board.cells.fill(0);
        board.heights.fill(0);
        board.moves = 0;
        board.za = board.zb = 0;
        for (const p of pieces) {
            p.on = false;
            p.s.visible = false;
        }
        used = 0;
        winner = 0;
        winCells = [];
        winGlows.forEach((g) => (g.visible = false));
        winLine.visible = false;
        turn = starter;
        handCol = 3;
        handX = hx(3);
        lastThreat = 0;
        beginTurn();
        music.fade(1, 0.4);
    };

    const startMatch = (r: number) => {
        rival = r;
        score = { 1: 0, 2: 0, draws: 0 };
        starter = 1;
        setupCards();
        newGame();
        if (vsCpu()) say(1, RIVALS[rival]!.intro, 'habla', 4.5);
        else {
            say(0, '¡A jugar!', 'habla', 2);
        }
        sfx('go');
    };

    /** Counts the open lines of three a player has (to react when one appears or gets blocked). */
    const threats = (p: TPlayer) => {
        let n = 0;
        for (let c = 0; c < COLS; c++) if (board.wins(c, p)) n++;
        return n;
    };

    const drop = (c: number) => {
        if (!board.canPlay(c)) {
            sfx('nope');
            shake = 0.1;
            return;
        }
        const r = board.play(c, turn);
        const p = pieces[used++]!;
        Object.assign(p, { on: true, who: turn, c, r, x: hx(c), y: HOVER_Y, vy: 60, vx: 0, rot: 0, spin: 0, settled: false, bounces: 0 });
        p.s.texture = tex.piece[turn];
        p.s.visible = true;
        p.s.zIndex = 5;
        p.s.transform.rotation = 0;
        tint(p.s, '#ffffff');
        falling = p;
        state = 'drop';
        stateTime = 0;
        sfx('whoosh');
    };

    const afterDrop = (p: TPiece) => {
        const line = board.lineAt(p.c, p.r);
        if (line) {
            winner = p.who;
            winCells = line;
            score[p.who]++;
            state = 'end';
            stateTime = 0;
            const human = !isCpu(p.who) || !vsCpu();
            sfx(human || !vsCpu() ? 'win' : 'lose');
            music.fade(0.2, 0.3);
            shake = 0.3;
            const color = p.who === 1 ? RAYA.red : RAYA.nance;
            confetti(human ? [color, RAYA.gold, '#ffffff', RAYA.mint, RAYA.sky] : [color, RAYA.gold], human ? 90 : 30);
            winCells.forEach(([c, r]) => sparkle(hx(c), hy(r), color, 8));
            if (vsCpu()) {
                const rv = RIVALS[rival]!;
                if (p.who === 2) {
                    say(1, rv.win, 'feliz', 6);
                    cards[0]!.mood = 'triste';
                    cards[0]!.moodT = 6;
                } else {
                    say(1, rv.lose, 'triste', 6);
                    cards[0]!.mood = 'feliz';
                    cards[0]!.moodT = 6;
                }
                saveWin();
            } else {
                say((p.who - 1) as 0 | 1, pick(['¡Gané!', '¡Cuatro en raya!', '¡Eso!']), 'feliz', 5);
                const other = cards[2 - p.who]!;
                other.mood = 'triste';
                other.moodT = 6;
            }
            return;
        }
        if (board.full()) {
            winner = 0;
            score.draws++;
            state = 'end';
            stateTime = 0;
            sfx('draw');
            music.fade(0.3, 0.3);
            if (vsCpu()) say(1, RIVALS[rival]!.draw, 'habla', 5);
            else say(0, '¡Empate!', 'habla', 3);
            return;
        }
        // the rival reacts to a line of three you made, or to a line of theirs you blocked
        if (vsCpu() && p.who === 1) {
            const mine = threats(1);
            const before = lastThreat;
            lastThreat = threats(2);
            if ((mine > 0 || lastThreat < before) && cards[1]!.sayT <= 0 && Math.random() < 0.6) say(1, pick(RIVALS[rival]!.worried), 'triste', 2);
        } else if (vsCpu()) lastThreat = threats(2);
        turn = (3 - turn) as TPlayer;
        beginTurn();
    };

    const clearBoard = () => {
        // the board's bottom opens and the pieces fall out
        state = 'clear';
        stateTime = 0;
        for (const p of pieces)
            if (p.on) {
                p.settled = false;
                p.vy = rnd(-40, 10) - p.r * 6;
                p.vx = rnd(-25, 25);
                p.spin = rnd(-4, 4);
                p.s.zIndex = 9;
            }
        winGlows.forEach((g) => (g.visible = false));
        winLine.visible = false;
        if (used > 0) sfx('rattle');
        cards.forEach((c) => {
            c.mood = 'feliz';
            c.moodT = 0;
        });
    };

    const nextGame = () => {
        starter = (3 - starter) as TPlayer;
        clearBoard();
    };

    const toTitle = () => {
        clearBoard();
        state = 'title';
        stateTime = 0;
        rival = -1;
        for (const p of pieces) {
            p.on = false;
            p.s.visible = false;
        }
        music.fade(1, 0.3);
    };

    // the column under a finger or the mouse, or -1 when it's off the board
    const pointerCol = () => {
        const p = pointer.position();
        if (!p) return { col: -1, moved: false };
        const inside = p.worldX >= BX && p.worldX < BX + L.width && p.worldY >= TOP && p.worldY <= BY + L.height;
        const moved = p.screenX !== lastMouse.x || p.screenY !== lastMouse.y;
        lastMouse = { x: p.screenX, y: p.screenY };
        if (!inside) return { col: -1, moved };
        return { col: Math.max(0, Math.min(COLS - 1, Math.floor((p.worldX - BX - L.margin) / CS))), moved };
    };

    // ---------- drawing ----------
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
            p.vx *= 1 - Math.min(1, p.drag * dt);
            p.vy *= 1 - Math.min(1, p.drag * dt);
            p.x += (p.vx + (p.flutter ? Math.sin(t * 6 + p.max * 9) * p.flutter : 0)) * dt;
            p.y += p.vy * dt;
            p.s.transform.x = p.x;
            p.s.transform.y = p.y;
            p.s.transform.rotation += p.spin * dt;
            if (p.flutter) p.s.transform.scaleY = Math.abs(Math.sin(t * 8 + p.max * 5)) * 1.4 + 0.2;
            const v = col(p.color);
            p.s.tint.a = v.a * Math.min(1, (p.life / p.max) * 2.5);
        }
    };

    const updatePieces = (dt: number) => {
        for (const p of pieces) {
            if (!p.on) continue;
            if (state === 'clear') {
                p.vy += 900 * dt;
                p.y += p.vy * dt;
                p.x += p.vx * dt;
                p.rot += p.spin * dt;
                if (p.y > TOP + H + 30) {
                    p.on = false;
                    p.s.visible = false;
                }
            } else if (!p.settled) {
                const target = hy(p.r);
                p.vy += 1500 * dt;
                p.y += p.vy * dt;
                if (p.y >= target) {
                    p.y = target;
                    const hit = p.vy;
                    if (p.bounces < 2 && hit > 120) {
                        p.vy = -hit * (p.bounces === 0 ? 0.28 : 0.2);
                        p.bounces++;
                        if (p.bounces === 1) {
                            sfx('clack');
                            dust(p.x, p.y, 4);
                            shake = Math.max(shake, 0.06);
                        } else sfx('clackSoft');
                    } else {
                        p.vy = 0;
                        p.settled = true;
                        if (p === falling) {
                            falling = null;
                            afterDrop(p);
                        }
                    }
                }
            }
            p.s.transform.x = p.x;
            p.s.transform.y = p.y;
            p.s.transform.rotation = p.rot;
        }
    };

    const renderHand = (dt: number) => {
        const show = state === 'play' && !paused;
        hand.visible = handGlow.visible = arrow.visible = show;
        ghost.visible = colLight.visible = show && !isCpu(turn) && board.canPlay(handCol);
        if (!show) return;
        const target = hx(handCol);
        handX += (target - handX) * Math.min(1, dt * 18);
        const thinking = isCpu(turn) && cpuTarget < 0;
        const bob = Math.sin(t * 4) * 1.5;
        hand.texture = tex.piece[turn];
        hand.transform.x = handX + (thinking ? Math.sin(t * 2.2) * CS * 0.6 : 0);
        hand.transform.y = HOVER_Y + bob;
        handGlow.transform.x = hand.transform.x;
        handGlow.transform.y = hand.transform.y;
        tint(handGlow, turn === 1 ? RAYA.red : RAYA.nance, 0.35 + Math.sin(t * 5) * 0.1);
        arrow.transform.x = hand.transform.x;
        arrow.transform.y = HOVER_Y - PR - 6 + Math.sin(t * 6) * 1.5;
        arrow.visible = !thinking && HOVER_Y - PR - 6 > TOP + 2;
        tint(arrow, turn === 1 ? RAYA.red : RAYA.nance);
        if (ghost.visible) {
            ghost.texture = tex.piece[turn];
            ghost.transform.x = hx(handCol);
            ghost.transform.y = hy(board.heights[handCol]!);
            ghost.tint.a = 0.22 + Math.sin(t * 5) * 0.06;
            colLight.transform.x = hx(handCol);
            tint(colLight, turn === 1 ? RAYA.red : RAYA.nance, 0.07);
        }
    };

    const renderWin = () => {
        if (state !== 'end' || !winner) return;
        const k = Math.min(1, stateTime * 2.5);
        // once the result shows, the line stays bright above the dimmed board
        const lifted = stateTime > END_BOX;
        winGlows.forEach((g) => (g.zIndex = lifted ? 81 : 11));
        winLine.zIndex = lifted ? 83 : 13;
        const color = winner === 1 ? RAYA.red : RAYA.nance;
        winCells.slice(0, winGlows.length).forEach(([c, r], i) => {
            const g = winGlows[i]!;
            g.visible = true;
            g.transform.x = hx(c);
            g.transform.y = hy(r);
            const s = 1 + Math.sin(t * 6 - i * 0.8) * 0.15;
            g.transform.scaleX = g.transform.scaleY = s * (PR / 11);
            tint(g, color, 0.6 * k);
        });
        const [a, b] = [winCells[0]!, winCells[winCells.length - 1]!];
        const x0 = hx(a[0]);
        const y0 = hy(a[1]);
        const x1 = hx(b[0]);
        const y1 = hy(b[1]);
        winLine.visible = true;
        winLine.transform.x = x0;
        winLine.transform.y = y0;
        winLine.transform.rotation = Math.atan2(y1 - y0, x1 - x0);
        winLine.transform.scaleX = Math.hypot(x1 - x0, y1 - y0) * Math.min(1, stateTime * 3);
        tint(winLine, '#ffffff', 0.75 + Math.sin(t * 10) * 0.2);
        // the winning pieces bounce a little, one after another
        for (const p of pieces)
            if (p.on && winCells.some(([c, r]) => c === p.c && r === p.r)) {
                const i = winCells.findIndex(([c, r]) => c === p.c && r === p.r);
                p.s.transform.y = hy(p.r) - Math.max(0, Math.sin(t * 7 - i * 0.7)) * 2;
                p.s.zIndex = lifted ? 82 : 5;
            }
        if (Math.random() < 0.08) {
            const [c, r] = pick(winCells);
            part(tex.spark, hx(c) + rnd(-PR, PR), hy(r) + rnd(-PR, PR), 0, -10, { life: 0.5, add: true, color: '#ffffff', z: 15 });
        }
    };

    const renderCards = (dt: number) => {
        const show = state === 'play' || state === 'drop' || state === 'end' || state === 'clear';
        cardBits.forEach((b) => (b.visible = show));
        if (!show) return;
        for (const c of cards) {
            const wide = c.name.text.length * 9 > CW - 6;
            c.name.visible = !wide;
            c.nameThin.visible = wide;
        }
        cards.forEach((c, i) => {
            const p = (i + 1) as TPlayer;
            const active = (state === 'play' || state === 'drop') && turn === p;
            const won = state === 'end' && winner === p;
            const color = p === 1 ? RAYA.red : RAYA.nance;
            tint(c.frame, active || won ? color : '#4a3a5a', active ? 0.75 + Math.sin(t * 6) * 0.25 : 1);
            tint(c.faceBack, active || won ? color : '#2a1e38', active || won ? 0.35 : 1);
            // the face: talking while the words come out, then the mood
            c.moodT = Math.max(0, c.moodT - dt);
            const text = c.text;
            if (c.sayT > 0) {
                c.sayT -= dt;
                c.typed = Math.min(text.length, c.typed + dt * 40);
                c.say.text = text.slice(0, Math.floor(c.typed));
                c.say.visible = true;
            } else c.say.visible = false;
            const talking = c.sayT > 0 && c.typed < text.length && Math.floor(t * 10) % 2 === 0;
            const mood: TMood = talking ? 'habla' : c.moodT > 0 && c.mood !== 'habla' ? c.mood : 'feliz';
            const blink = Math.floor(t * 10 + i * 7) % 41 === 0;
            c.face.texture = tex.face[c.who][mood][blink ? 1 : 0]!;
            c.face.transform.y = cardTop + 6 + (won ? -Math.abs(Math.sin(t * 8)) * 3 : 0);
            c.wins.text = String(score[p]);
            // the status line
            if (state === 'end') {
                c.status.text = won ? '¡Ganó!' : winner === 0 ? 'Empate' : '';
                tint(c.status, RAYA.gold);
            } else if (active && isCpu(p)) {
                c.status.text = 'piensa' + '.'.repeat(Math.floor(t * 3) % 4);
                tint(c.status, '#c8b8e0');
            } else if (active) {
                c.status.text = '¡Te toca!';
                tint(c.status, Math.floor(t * 3) % 2 ? '#ffffff' : color);
            } else c.status.text = '';
        });
    };

    const overlay = () => {
        const title = state === 'title';
        const rivals = state === 'rivals';
        titleBits.forEach((b) => (b.visible = title));
        rivalBits.forEach((b) => (b.visible = rivals && !paused));
        const endBox = state === 'end' && stateTime > END_BOX && !paused;
        shade.visible = title || rivals || paused || endBox;
        tint(shade, '#0a0612', title ? 0.55 : rivals ? 0.78 : endBox ? 0.5 : 0.72);
        big.visible = bigShadow.visible = sub.visible = paused || endBox;
        prompt.visible = prompt2.visible = title || rivals || paused || endBox;
        menuLines.forEach((m) => (m.visible = title || paused));
        const blink = Math.floor(t * 2) % 2 === 0;
        if (title) {
            const y0 = MID - 92;
            titleText.transform.y = y0 + Math.sin(t * 2) * 2;
            titleShadow.transform.y = titleText.transform.y + 2;
            titleSub.transform.y = y0 + 28;
            titlePieces.forEach((s, i) => {
                s.transform.y = y0 + 58 + Math.max(0, Math.sin(t * 4 - i * 0.6)) * -4;
            });
            titleBlurb.transform.y = y0 + 76;
            const opts = ['Contra la compu', 'Dos jugadores'];
            menuLines.forEach((m, i) => {
                m.visible = i < 2;
                m.text = (i === titleSel ? '▶ ' : '   ') + (opts[i] ?? '');
                m.transform.y = y0 + 116 + i * 16;
                tint(m, i === titleSel ? RAYA.gold : '#d8c8e8');
            });
            titleRec.transform.y = y0 + 152;
            titleRec.text = 'Victorias: ' + (st.raya || '-') + '   ·   Rivales vencidos: ' + st.rayaNivel + '/4';
            prompt.visible = false;
            prompt2.transform.y = TOP + H - 14;
            prompt2.text = MOBILE ? 'A: elegir   ·   B: volver al menú' : 'Enter: elegir   ·   Shift: volver al menú';
            return;
        }
        prompt2.transform.y = TOP + H - 22;
        tint(prompt2, '#c8b8e0');
        if (rivals) {
            rivalRows.forEach((r, i) => {
                const on = i === rivalSel;
                tint(r.bar, on ? RIVALS[i]!.color : '#2a1e38', on ? 0.28 + Math.sin(t * 5) * 0.06 : 0.8);
                r.face.texture = tex.face[RIVALS[i]!.id][on && Math.floor(t * 6) % 2 ? 'habla' : 'feliz'][0]!;
                r.star.text = st.rayaNivel > i ? '★ vencido' : '';
                tint(r.name, on ? '#ffffff' : '#b8a8c8');
            });
            prompt.text = '';
            prompt2.text = MOBILE ? '▲▼ elegir   ·   A: jugar   ·   B: atrás' : '▲▼ elegir   ·   Enter: jugar   ·   Shift: atrás';
            return;
        }
        big.transform.y = paused ? MID - 60 : TOP + 3;
        bigShadow.transform.y = big.transform.y + 2;
        sub.transform.y = MID - 36;
        if (paused) {
            big.text = bigShadow.text = 'PAUSA';
            tint(big, '#ffffff');
            sub.text = '';
            const opts = ['Seguir', 'Empezar de nuevo', 'Salir al menú del juego'];
            menuLines.forEach((m, i) => {
                m.visible = true;
                m.text = (i === pauseSel ? '▶ ' : '   ') + opts[i];
                m.transform.y = MID - 14 + i * 16;
                tint(m, i === pauseSel ? RAYA.gold : '#d8c8e8');
            });
            prompt.text = '';
            prompt2.text = MOBILE ? 'START: seguir' : 'P: seguir';
        } else if (endBox) {
            const color = winner === 1 ? RAYA.red : winner === 2 ? RAYA.nance : RAYA.cream;
            big.text = bigShadow.text =
                winner === 0 ? '¡Empate!' : vsCpu() ? (winner === 1 ? '¡Ganaste!' : '¡Ganó ' + RIVALS[rival]!.name + '!') : '¡Ganó el Jugador ' + winner + '!';
            tint(big, color);
            sub.text = '';
            // above the board, so nothing covers the winning line
            prompt.text = '';
            prompt2.transform.y = big.transform.y + 19;
            prompt2.text = (MOBILE ? 'A: otra partida · B: ' : 'Enter: otra partida · Shift: ') + (vsCpu() ? 'otro rival' : 'salir');
            tint(prompt2, blink ? '#ffffff' : '#c8b8e0');
        }
    };

    const renderScene = (dt: number) => {
        lights.forEach((l, i) => {
            const k = 0.55 + Math.sin(t * 2 + l.phase) * 0.25 + (Math.sin(t * 13 + i) > 0.97 ? -0.4 : 0);
            tint(l.s, l.color, Math.max(0.1, k) * 0.7);
        });
        shake = Math.max(0, shake - dt);
        const sx = shake > 0 ? rnd(-2, 2) * shake * 6 : 0;
        const sy = shake > 0 ? rnd(-2, 2) * shake * 6 : 0;
        for (const p of pieces) if (p.on) {
            p.s.transform.x += sx;
            p.s.transform.y += sy;
        }
    };

    // for tests: what the game is doing
    (window as unknown as { __raya?: object }).__raya = { estado: () => state, tiempo: () => stateTime, ganador: () => winner, jugadas: () => board.moves };

    // ---------- the update ----------
    if (START_DOS) startMatch(-1);
    else if (START_RIVAL >= 0 && START_PLAY) startMatch(START_RIVAL);
    else if (START_RIVAL >= 0) {
        state = 'rivals';
        rivalSel = START_RIVAL;
    }

    useUpdate((delta) => {
        const dt = Math.min(delta, 0.05);
        t += dt;
        stateTime += dt;
        input.poll();
        const fire = actions.justPressed('fire') || (!MOBILE && keys.justPressed('Enter'));
        const back = actions.justPressed('dash');
        const pause = actions.justPressed('pause') && !keys.justPressed('Enter');
        const tap = pointer.justPressed();

        if (paused) {
            if (pressed('up')) {
                pauseSel = (pauseSel + 2) % 3;
                sfx('blip');
            }
            if (pressed('down')) {
                pauseSel = (pauseSel + 1) % 3;
                sfx('blip');
            }
            if (pause || back || (fire && pauseSel === 0)) {
                paused = false;
                music.fade(1, 0.3);
            } else if (fire && pauseSel === 1) {
                paused = false;
                score = { 1: 0, 2: 0, draws: 0 };
                starter = 1;
                clearBoard();
            } else if (fire && pauseSel === 2) {
                paused = false;
                toTitle();
            }
            updateParts(dt);
            renderHand(dt);
            renderCards(0);
            overlay();
            return;
        }

        if (state === 'title') {
            if (pressed('up') || pressed('down')) {
                titleSel = 1 - titleSel;
                sfx('blip');
            }
            if (back) {
                scene.change('Menu');
                return;
            }
            if (fire || pause) {
                sfx('go');
                if (titleSel === 0) {
                    state = 'rivals';
                    stateTime = 0;
                } else startMatch(-1);
            }
        } else if (state === 'rivals') {
            if (pressed('up')) {
                rivalSel = (rivalSel + 3) % 4;
                sfx('blip');
            }
            if (pressed('down')) {
                rivalSel = (rivalSel + 1) % 4;
                sfx('blip');
            }
            if (tap) {
                const p = pointer.position();
                if (p) {
                    const i = rivalRows.findIndex((r) => Math.abs(p.worldY - r.bar.transform.y) < RROW / 2 && Math.abs(p.worldX - W / 2) < 125);
                    if (i >= 0) {
                        if (i === rivalSel) startMatch(i);
                        else {
                            rivalSel = i;
                            sfx('blip');
                        }
                    }
                }
            }
            if (back) {
                state = 'title';
                stateTime = 0;
            } else if (state === 'rivals' && (fire || pause)) startMatch(rivalSel);
        } else if (state === 'play') {
            if (pause) {
                paused = true;
                pauseSel = 0;
                music.fade(0.3, 0.3);
            } else if (isCpu(turn)) {
                thinkT -= dt;
                if (thinker && !thinker.done) thinker.step(12);
                if (thinker?.done && cpuTarget < 0 && thinkT <= 0) {
                    cpuTarget = thinker.move;
                    cpuStepT = 0.12;
                }
                if (cpuTarget >= 0) {
                    cpuStepT -= dt;
                    if (cpuStepT <= 0) {
                        if (handCol !== cpuTarget) {
                            placeHand(handCol + Math.sign(cpuTarget - handCol));
                            cpuStepT = 0.11;
                        } else if (Math.abs(handX - hx(handCol)) < 1.5) drop(handCol);
                    }
                }
            } else {
                if (input.repeat('left', dt, 0.22, 0.09) || (actions.justPressed('left') && !input.held('left'))) placeHand(handCol - 1);
                if (input.repeat('right', dt, 0.22, 0.09) || (actions.justPressed('right') && !input.held('right'))) placeHand(handCol + 1);
                const pc = pointerCol();
                if (pc.col >= 0) {
                    if (MOBILE) {
                        // a tap picks the column; a tap on the column already picked drops the piece
                        if (tap) {
                            if (pc.col === handCol) drop(handCol);
                            else placeHand(pc.col);
                        }
                    } else {
                        if (pc.moved) placeHand(pc.col);
                        if (tap) {
                            placeHand(pc.col);
                            drop(handCol);
                        }
                    }
                }
                if (state === 'play' && (fire || pressed('down'))) drop(handCol);
            }
        } else if (state === 'end') {
            if (stateTime > END_BOX) {
                if (fire || pause || (tap && stateTime > END_BOX + 0.3)) {
                    sfx('blip');
                    nextGame();
                } else if (back) {
                    if (vsCpu()) {
                        clearBoard();
                        state = 'rivals';
                        rivalSel = rival;
                        rival = -1;
                    } else toTitle();
                    for (const p of pieces) {
                        p.on = false;
                        p.s.visible = false;
                    }
                }
            }
        } else if (state === 'clear') {
            if (!pieces.some((p) => p.on) || stateTime > 1.4) {
                for (const p of pieces) {
                    p.on = false;
                    p.s.visible = false;
                }
                newGame();
            }
        }

        updatePieces(dt);
        updateParts(dt);
        renderHand(dt);
        renderWin();
        renderScene(dt);
        renderCards(dt);
        overlay();
    });
    return createScene();
};
