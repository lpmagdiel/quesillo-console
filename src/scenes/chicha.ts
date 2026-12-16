// AGITÁ LA CHICHA: a rhythm game, original to this console. Jueves de Verbena at the old market of
// Masaya: Doña Cande's blender burnt out, so Yari mixes every drink by shaking the jar, to the son
// Don Eusebio plays on his marimba. Rings close in on the jar on the marimba's notes: shake the
// phone when one reaches it, as hard as its colour says (green soft, yellow medium, pink hard), keep
// shaking through a violet roll, and hold still on a blue square. Without the sensor, B is soft, A
// medium and A+B (or up) hard.
import { createScene, createSprite, createText, getColor, useActions, useKeyboard, usePointer, useScene, useSong, useSound, useUpdate } from 'nacatamalon';
import type { TColor, TSongHandle, TSprite, TText, TTexture } from 'nacatamalon';
import { bloom, usePostProcess } from 'nacatamalon/effects';
import { createPixelTexture, createPixels, updatePixelTexture } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { MOBILE } from '../layout';
import { MENU_PAD, SCREEN_H, SCREEN_W } from '../screen';
import { BEBIDAS, CHICHA, JAR, drawBagFill, drawBagShine, drawJar } from '../arcade/chicha-icon';
import {
    CUSTOMER_LOOKS, MARIMBA, drawBit, drawBulbs, drawCounter, drawCustomer, drawEusebio, drawFace, drawGlow, drawHand, drawKeyGlow, drawMallet, drawMarimba, drawMarket, drawOrderBubble, drawPapel, drawStar, drawYari,
} from '../arcade/chicha-art';
import type { TCara, TQuien } from '../arcade/chicha-art';
import { TITLE_RECETA, componerTanda } from '../arcade/chicha-music';
import type { TCue, TGolpe, TReceta, TTanda } from '../arcade/chicha-music';
import { armarMovimiento, desarmarMovimiento, enfriar, haySensorMovimiento, movimiento, sacudidaFalsa, tomarSacudidas } from '../arcade/sacudida';
import { chichaStore } from '../arcade/chicha-store';
import { SFX, decay, sound, sweep } from '../arcade/synth';
import { memoryStore } from '../store';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';

const W = SCREEN_W;
const TOP = -MENU_PAD;
const BOTTOM = 216 + MENU_PAD;
const FLOOR = BOTTOM - 10;
const COUNTER_TOP = BOTTOM - 52;
const JX = W / 2;
const JAR_BOTTOM = COUNTER_TOP + 2;
const JY = JAR_BOTTOM - JAR.h / 2;
/** The ring a cue has to reach (around the jar) and where cues appear. */
const R_HIT = 34;
const R0 = 80;
/** How many beats before its moment a ring appears. */
const LEAD = 2;
/** Judging windows, in seconds. */
const EXACTO = 0.075;
const BIEN = 0.16;
/** How late a shake from the sensor can still arrive (it is caught at its peak, after it ends). */
const SENSOR_LAG = 0.2;
/** Mix points a jar needs before it is poured into a bag. */
const MIX = 5;
const MUSIC_VOL = 0.7;

// test params: ?juego=chicha&tanda=3 picks that tanda, &jugar skips the title and story (buttons),
// &auto plays by itself, &dios never loses customers, &sinfin the endless verbena, &sensor shows
// the shake meter as if the phone's sensor were on
const QUERY = new URLSearchParams(location.search);
const FIRST_TANDA = Math.max(0, Math.min(4, (Math.floor(Number(QUERY.get('tanda'))) || 1) - 1));
const JUGAR = QUERY.has('jugar');
const AUTO = QUERY.has('auto');
const DIOS = QUERY.has('dios');
const SINFIN = QUERY.has('sinfin');
const FAKE_SENSOR = QUERY.has('sensor');

/** The five tandas of the story: a drink, a son in its key and tempo, the kinds of shake it asks. */
const RECETAS: TReceta[] = [
    { root: 65, minor: false, tempo: 126, nivel: 0, seed: 3 },
    { root: 67, minor: false, tempo: 134, nivel: 1, seed: 11 },
    { root: 62, minor: false, tempo: 142, nivel: 2, seed: 23 },
    { root: 62, minor: true, tempo: 148, nivel: 3, seed: 5 },
    { root: 60, minor: false, tempo: 158, nivel: 4, seed: 41 },
];
/** The endless verbena: these sones over and over, a little faster each time, each with its drink. */
const RECETAS_SIN_FIN: TReceta[] = [
    { root: 64, minor: false, tempo: 140, nivel: 4, seed: 101 },
    { root: 69, minor: true, tempo: 140, nivel: 4, seed: 202 },
    { root: 65, minor: false, tempo: 140, nivel: 4, seed: 303 },
];

const LINES = {
    exacto: ['¡Exacto!', '¡Sabroso!', '¡Eso!', '¡Al son!'],
    bien: ['¡Bien!', 'Bien', '¡Va!'],
    flojo: ['Flojo', 'Más fuerte', 'Suavecito'],
    duro: ['¡Muy duro!', 'Más suave', '¡Despacio!'],
    rego: ['¡Se regó!', '¡Uy, se riega!'],
    tarde: ['¡Se pasó!', 'Tarde', '¡Ay!'],
    quieto: ['¡Quietita!', '¡Se asentó!'],
    redoble: ['¡Redoble!', '¡Qué redoble!'],
};

const SOUNDS = {
    shake: () =>
        sound(
            { len: 0.12, noise: () => 1, noiseTone: (t) => 0.6 + t * 0.3, env: (t) => Math.sin(t * Math.PI), vol: 0.22 },
            { len: 0.08, freq: sweep(500, 260), wave: 'tri', env: decay(2), vol: 0.12 },
        ),
    slosh: () =>
        sound(
            { len: 0.22, noise: () => 1, noiseTone: (t) => 0.12 + Math.sin(t * Math.PI) * 0.25, env: (t) => Math.sin(t * Math.PI), vol: 0.3 },
            { len: 0.2, freq: (t) => 180 + Math.sin(t * 30) * 60, wave: 'sine', env: (t) => Math.sin(t * Math.PI), vol: 0.12 },
        ),
    splash: () =>
        sound(
            { len: 0.4, noise: () => 1, noiseTone: (t) => 0.5 - t * 0.4, env: (t) => (t < 0.05 ? t * 20 : Math.pow(1 - t, 1.4)), vol: 0.38 },
            { len: 0.15, freq: sweep(900, 300), wave: 'sine', env: decay(2), vol: 0.1 },
        ),
    pour: () => sound({ len: 0.5, noise: () => 1, noiseTone: (t) => 0.2 + Math.sin(t * 40) * 0.06, env: (t) => Math.sin(t * Math.PI), vol: 0.22 }),
    ding: () =>
        sound(
            { len: 0.09, freq: () => 1568, wave: 'sine', env: decay(1.2), vol: 0.2 },
            { len: 0.3, freq: (t) => (t < 0.25 ? 0 : 2093), wave: 'sine', env: (t) => (t < 0.25 ? 0 : Math.pow(1 - t, 1.2)), vol: 0.2 },
        ),
    coin: () =>
        sound(
            { len: 0.08, freq: () => 988, duty: 0.25, env: decay(1), vol: 0.14 },
            { len: 0.3, freq: (t) => (t < 0.25 ? 0 : 1319), duty: 0.25, env: (t) => (t < 0.25 ? 0 : Math.pow(1 - t, 1.5)), vol: 0.14 },
        ),
    miss: () => sound({ len: 0.18, freq: sweep(220, 110), wave: 'square', duty: 0.5, env: decay(1.2), vol: 0.1 }),
    tick: () => sound({ len: 0.05, freq: () => 1200, wave: 'sine', env: decay(2.5), vol: 0.2 }),
    tock: () => sound({ len: 0.08, freq: () => 1800, wave: 'sine', env: decay(2), vol: 0.24 }),
    blip: () => sound({ len: 0.05, freq: () => 880, duty: 0.25, env: decay(2), vol: 0.12 }),
    cheer: () =>
        sound(
            { len: 1.1, noise: () => 1, noiseTone: (t) => 0.35 + Math.sin(t * 40) * 0.08, env: (t) => Math.min(1, t * 5) * Math.pow(1 - t, 0.9), vol: 0.3 },
            { len: 0.5, freq: (t) => 1500 + Math.sin(t * 30) * 300, wave: 'sine', env: (t) => Math.sin(t * Math.PI), vol: 0.06 },
        ),
    boo: () => sound({ len: 0.8, noise: () => 1, noiseTone: (t) => 0.12 - t * 0.06, env: (t) => Math.min(1, t * 6) * Math.pow(1 - t, 1.2), vol: 0.32 }),
    clear: SFX.clear,
    over: SFX.death,
};

type TState = 'title' | 'permiso' | 'calib' | 'tandas' | 'story' | 'play' | 'result';
type TJudge = 'exacto' | 'bien' | 'flojo' | 'duro' | 'rego' | 'tarde';
type TCueState = TCue & { done: boolean; acc: number; total: number; failed: boolean };
type TPart = { s: TSprite; on: boolean; x: number; y: number; vx: number; vy: number; g: number; drag: number; life: number; max: number; spin: number };
type TPop = { label: TText; on: boolean; life: number; x: number; y: number };
type TWave = { on: boolean; r: number; life: number; rgb: [number, number, number]; speed: number };
type TPanel = { who: TQuien; text: string };
type TCustomer = { look: number; want: number; got: number; x: number; to: number; state: 'in' | 'wait' | 'out' | 'none'; t: number; happy: number };
type TBagFly = { fill: TSprite; shine: TSprite; on: boolean; t: number; x0: number; y0: number; x1: number; y1: number };

const RGB = (hex: string): [number, number, number] => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const CUE_COLOR: Record<TCue['kind'], string> = { suave: CHICHA.mint, media: CHICHA.gold, fuerte: CHICHA.pink, tremolo: CHICHA.violet, quieto: CHICHA.sky };
const CUE_RGB = Object.fromEntries(Object.entries(CUE_COLOR).map(([k, v]) => [k, RGB(v)])) as Record<TCue['kind'], [number, number, number]>;
const RANK: Record<TGolpe, number> = { suave: 0, media: 1, fuerte: 2 };

export const Chicha = () => {
    usePostProcess(bloom({ threshold: 0.8, intensity: 0.55, radius: 6 }));
    useScreenLook();
    useScreenOffset(MENU_PAD);
    const actions = useActions();
    const keys = useKeyboard();
    const pointer = usePointer();
    const scene = useScene();
    const st = chichaStore.state;
    const music = useBackgroundMusic(componerTanda(TITLE_RECETA).doc);
    const snd = Object.fromEntries(Object.entries(SOUNDS).map(([k, f]) => [k, useSound(f(), { volume: 0.9 })])) as Record<keyof typeof SOUNDS, ReturnType<typeof useSound>>;
    const sfx = (name: keyof typeof SOUNDS) => snd[name].play();

    // every son, composed up front (a song can't be made from an update)
    const tandas: TTanda[] = RECETAS.map(componerTanda);
    const sinFin: TTanda[] = RECETAS_SIN_FIN.map(componerTanda);
    const vol = () => (memoryStore.state.music ? MUSIC_VOL : 0);
    const songs: TSongHandle[] = [...tandas, ...sinFin].map((t) => useSong(t.doc, { volume: vol() }));

    // ---------- textures ----------
    const tx = (p: TPixels, key: string) => createPixelTexture(p, { key: 'chicha-' + key });
    const tex = {
        market: tx(drawMarket(W, SCREEN_H, COUNTER_TOP - 12 - TOP), 'market'),
        papel: [0, 1].map((i) => tx(drawPapel(W, i), 'papel' + i)),
        bulbs: [0, 1, 2].map((i) => tx(drawBulbs(W, i), 'bulbs' + i)),
        counter: tx(drawCounter(156, BOTTOM - COUNTER_TOP + 2), 'counter'),
        marimba: tx(drawMarimba(), 'marimba'),
        key: tx(drawKeyGlow(), 'key'),
        mallet: tx(drawMallet(), 'mallet'),
        eusebio: [0, 1].map((i) => tx(drawEusebio(i), 'eusebio' + i)),
        yari: {
            calma: [tx(drawYari('calma', false), 'yari-c0'), tx(drawYari('calma', true), 'yari-c1')],
            feliz: [tx(drawYari('feliz', false), 'yari-f0'), tx(drawYari('feliz', true), 'yari-f1')],
            ay: [tx(drawYari('ay', false), 'yari-a0'), tx(drawYari('ay', true), 'yari-a1')],
        },
        hand: [tx(drawHand(false), 'hand0'), tx(drawHand(true), 'hand1')],
        jar: tx(drawJar(), 'jar'),
        bagFill: tx(drawBagFill(), 'bagfill'),
        bagShine: tx(drawBagShine(), 'bagshine'),
        customers: Array.from({ length: CUSTOMER_LOOKS }, (_, l) =>
            Object.fromEntries((['espera', 'feliz', 'enojo'] as TCara[]).map((c) => [c, [0, 1].map((s) => tx(drawCustomer(l, c, s), `c${l}-${c}${s}`))])) as Record<TCara, TTexture[]>,
        ),
        bubble: tx(drawOrderBubble(), 'bubble'),
        faces: Object.fromEntries((['cande', 'eusebio', 'yari'] as TQuien[]).map((w) => [w, [0, 1].map((b) => tx(drawFace(w, b), 'face-' + w + b))])) as Record<TQuien, TTexture[]>,
        star: [tx(drawStar(false), 'star0'), tx(drawStar(true), 'star1')],
        glow: tx(drawGlow(16), 'glow'),
        bit: tx(drawBit(2, 2), 'bit'),
        dot: tx(drawBit(3, 3), 'dot'),
    };
    // the rings, painted into one picture each frame around the jar
    const OW = R0 * 2 + 16;
    const rings: TPixels = createPixels(OW, OW);
    const ringsTex = createPixelTexture(rings, { key: 'chicha-rings' });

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
    const tintMix = (s: TSprite, a: string, b: string, k: number) => {
        const ca = col(a);
        const cb = col(b);
        s.tint.r = ca.r + (cb.r - ca.r) * k;
        s.tint.g = ca.g + (cb.g - ca.g) * k;
        s.tint.b = ca.b + (cb.b - ca.b) * k;
        s.tint.a = 1;
    };
    const rnd = (a: number, b: number) => a + Math.random() * (b - a);
    const pick = <T,>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;
    const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

    // ---------- the market ----------
    createSprite({ texture: tex.market, anchor: { x: 0, y: 0 }, transform: { y: TOP }, zIndex: -60 });
    const papel = createSprite({ texture: tex.papel[0]!, anchor: { x: 0, y: 0 }, transform: { y: TOP + 24 }, zIndex: -50 });
    const bulbs = createSprite({ texture: tex.bulbs[0]!, anchor: { x: 0, y: 0 }, transform: { y: TOP + 44 }, zIndex: -49 });

    // Don Eusebio at his marimba
    const MX = 8;
    const MY = FLOOR - MARIMBA.h + 2;
    const eusebio = createSprite({ texture: tex.eusebio[0]!, anchor: { x: 0.5, y: 0 }, transform: { x: MX + MARIMBA.w / 2, y: MY - 10 - 42 + 4 }, zIndex: -20 });
    createSprite({ texture: tex.marimba, anchor: { x: 0, y: 0 }, transform: { x: MX, y: MY }, zIndex: -18 });
    const keyX = (i: number) => MX + MARIMBA.keyX0 + i * (MARIMBA.keyW + MARIMBA.keyGap) + MARIMBA.keyW / 2;
    const KEY_Y = MY + MARIMBA.keyY + 1;
    const keyGlows = Array.from({ length: MARIMBA.keys }, (_, i) =>
        createSprite({ texture: tex.key, anchor: { x: 0.5, y: 0.5 }, transform: { x: keyX(i), y: KEY_Y + 1 }, blend: 'additive', tint: 'rgba(255,215,94,0)', zIndex: -17 }),
    );
    const keyLight = new Array<number>(MARIMBA.keys).fill(0);
    const hands = [
        { x: eusebio.transform.x - 24 + 7, y: eusebio.transform.y + 42 },
        { x: eusebio.transform.x - 24 + 41, y: eusebio.transform.y + 42 },
    ];
    const mallets = hands.map((h, i) => ({
        s: createSprite({ texture: tex.mallet, anchor: { x: 0.5, y: 1 }, transform: { x: h.x, y: h.y }, zIndex: -16 }),
        key: i ? 9 : 4,
        hit: 0,
    }));

    // the counter, Yari and her jar
    const yari = createSprite({ texture: tex.yari.calma[0]!, anchor: { x: 0.5, y: 1 }, transform: { x: JX, y: JY - 10 }, zIndex: -12 });
    createSprite({ texture: tex.counter, anchor: { x: 0.5, y: 0 }, transform: { x: JX, y: COUNTER_TOP - 30 }, zIndex: -5 });
    const signText = createText({ text: 'Doña Cande', anchor: { x: 0.5, y: 0.5 }, transform: { x: JX, y: COUNTER_TOP + 19 }, tint: CHICHA.cream, zIndex: -4, font: 'nacatamalon:thin' });
    const IN_L = JAR.left;
    const IN_W = JAR.right - JAR.left;
    const IN_H = JAR.bottom - JAR.top;
    const liquidLow = createSprite({ width: IN_W, height: 10, anchor: { x: 0, y: 1 }, zIndex: 1 });
    const liquidTop = createSprite({ width: IN_W, height: 10, anchor: { x: 0, y: 1 }, zIndex: 1 });
    const foam = createSprite({ width: IN_W, height: 3, anchor: { x: 0, y: 1 }, tint: 'rgba(255,250,240,0.9)', zIndex: 2 });
    const bubbles = Array.from({ length: 6 }, () => ({ s: createSprite({ texture: tex.bit, zIndex: 2, tint: 'rgba(255,255,255,0.7)' }), x: 0, y: 0, v: 0 }));
    const jar = createSprite({ texture: tex.jar, anchor: { x: 0.5, y: 1 }, zIndex: 3 });
    const handSprites = [0, 1].map((i) => createSprite({ texture: tex.hand[i]!, anchor: { x: 0.5, y: 0.5 }, zIndex: 4 }));

    // the customer at the end of the counter, and the bags flying to them
    const CUST_X = W - 52;
    const customer = createSprite({ texture: tex.customers[0]!.espera[0]!, anchor: { x: 0.5, y: 1 }, transform: { x: W + 40, y: FLOOR + 4 }, zIndex: -8 });
    const orderBubble = createSprite({ texture: tex.bubble, anchor: { x: 0.5, y: 1 }, zIndex: 20, visible: false });
    const slots = [0, 1, 2].map(() => ({
        fill: createSprite({ texture: tex.bagFill, anchor: { x: 0.5, y: 0.5 }, zIndex: 21, visible: false }),
        shine: createSprite({ texture: tex.bagShine, anchor: { x: 0.5, y: 0.5 }, zIndex: 22, visible: false }),
    }));
    const flying: TBagFly[] = [0, 1, 2].map(() => ({
        fill: createSprite({ texture: tex.bagFill, anchor: { x: 0.5, y: 0.5 }, zIndex: 23, visible: false }),
        shine: createSprite({ texture: tex.bagShine, anchor: { x: 0.5, y: 0.5 }, zIndex: 24, visible: false }),
        on: false, t: 0, x0: 0, y0: 0, x1: 0, y1: 0,
    }));

    // the rings over everything in the middle
    createSprite({ texture: ringsTex, anchor: { x: 0.5, y: 0.5 }, transform: { x: JX, y: JY }, zIndex: 30 });
    const cueLabel = createText({ text: '', anchor: { x: 0.5, y: 1 }, tint: '#ffffff', zIndex: 31, font: 'nacatamalon:thin', visible: false });
    const hitGlow = createSprite({ texture: tex.glow, blend: 'additive', anchor: { x: 0.5, y: 0.5 }, transform: { x: JX, y: JY, scaleX: 3, scaleY: 3 }, tint: 'rgba(255,255,255,0)', zIndex: 29 });

    // ---------- effects ----------
    const parts: TPart[] = Array.from({ length: 140 }, () => ({
        s: createSprite({ texture: tex.bit, zIndex: 25, visible: false }),
        on: false, x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 0, max: 1, spin: 0,
    }));
    const part = (texture: TTexture, x: number, y: number, vx: number, vy: number, o: { g?: number; drag?: number; life?: number; color?: string; add?: boolean; z?: number; spin?: number; scale?: number } = {}) => {
        const p = parts.find((q) => !q.on);
        if (!p) return;
        Object.assign(p, { on: true, x, y, vx, vy, g: o.g ?? 0, drag: o.drag ?? 0, life: o.life ?? 0.8, max: o.life ?? 0.8, spin: o.spin ?? 0 });
        p.s.texture = texture;
        p.s.blend = o.add ? 'additive' : 'alpha';
        p.s.zIndex = o.z ?? 25;
        p.s.transform.rotation = 0;
        p.s.transform.scaleX = p.s.transform.scaleY = o.scale ?? 1;
        p.s.visible = true;
        tint(p.s, o.color ?? '#ffffff');
    };
    const CONFETTI = [CHICHA.pink, CHICHA.gold, CHICHA.mint, CHICHA.sky, CHICHA.violet, '#ffffff'];
    const confetti = (n = 50) => {
        for (let i = 0; i < n; i++) part(tex.bit, rnd(0, W), TOP - 4, rnd(-20, 20), rnd(20, 80), { g: 40, drag: 0.6, life: rnd(2, 3.2), color: pick(CONFETTI), spin: rnd(-10, 10), z: 45 });
    };
    const splash = (n: number, color: string) => {
        for (let i = 0; i < n; i++) part(tex.dot, JX + rnd(-14, 14), JAR_BOTTOM - JAR.h + 12, rnd(-90, 90), rnd(-150, -60), { g: 380, drag: 0.4, life: rnd(0.5, 0.9), color, z: 26 });
    };
    const sparkle = (color: string) => {
        for (let i = 0; i < 10; i++) {
            const a = rnd(0, Math.PI * 2);
            part(tex.bit, JX + Math.cos(a) * R_HIT, JY + Math.sin(a) * R_HIT, Math.cos(a) * 60, Math.sin(a) * 60, { drag: 3, life: 0.45, color, add: true, z: 32 });
        }
    };
    const pops: TPop[] = Array.from({ length: 6 }, () => ({ label: createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, tint: '#ffffff', zIndex: 60, visible: false }), on: false, life: 0, x: 0, y: 0 }));
    const popShadows = pops.map(() => createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, tint: CHICHA.ink, zIndex: 59, visible: false }));
    const pop = (text: string, color: string, x = JX, y = JY - R_HIT - 14) => {
        // one judgement at a time over the jar: the newest replaces the oldest
        const i = pops.findIndex((q) => !q.on);
        const k = i >= 0 ? i : pops.reduce((b, q, j) => (q.life < pops[b]!.life ? j : b), 0);
        const p = pops[k]!;
        for (const q of pops) if (q.on && Math.abs(q.y - y) < 12 && q !== p) q.y -= 10;
        Object.assign(p, { on: true, life: 1, x, y });
        p.label.text = popShadows[k]!.text = text;
        tint(p.label, color);
        p.label.visible = popShadows[k]!.visible = true;
    };
    const waves: TWave[] = Array.from({ length: 10 }, () => ({ on: false, r: 0, life: 0, rgb: [255, 255, 255], speed: 0 }));
    const wave = (hex: string, speed = 120, r = R_HIT) => {
        const w = waves.find((q) => !q.on) ?? waves[0]!;
        Object.assign(w, { on: true, r, life: 1, rgb: RGB(hex), speed });
    };

    // ---------- HUD ----------
    const hudY = TOP + 3;
    createSprite({ width: W, height: 22, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(16,8,30,0.72)', zIndex: 38 });
    const drinkDot = createSprite({ texture: tex.bagFill, anchor: { x: 0, y: 0 }, transform: { x: 4, y: hudY, scaleX: 0.85, scaleY: 0.85 }, zIndex: 41 });
    const drinkShine = createSprite({ texture: tex.bagShine, anchor: { x: 0, y: 0 }, transform: { x: 4, y: hudY, scaleX: 0.85, scaleY: 0.85 }, zIndex: 42 });
    const drinkText = createText({ text: '', anchor: { x: 0, y: 0 }, transform: { x: 19, y: hudY + 1 }, tint: '#ffffff', zIndex: 41, font: 'nacatamalon:thin' });
    const progBack = createSprite({ width: 96, height: 3, anchor: { x: 0, y: 0 }, transform: { x: 19, y: hudY + 12 }, tint: '#3a2a50', zIndex: 40 });
    const progFill = createSprite({ width: 1, height: 3, anchor: { x: 0, y: 0 }, transform: { x: 19, y: hudY + 12 }, tint: CHICHA.mint, zIndex: 41 });
    const scoreText = createText({ text: '0', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: hudY }, tint: '#ffffff', zIndex: 41 });
    const comboText = createText({ text: '', anchor: { x: 0, y: 0 }, transform: { x: W / 2 + 40, y: hudY + 4 }, tint: CHICHA.gold, zIndex: 41 });
    const lifeLabel = createText({ text: 'clientela', anchor: { x: 1, y: 0 }, transform: { x: W - 4, y: hudY - 1 }, tint: '#c8b8e8', zIndex: 41, font: 'nacatamalon:thin' });
    const lifeBack = createSprite({ width: 72, height: 5, anchor: { x: 1, y: 0 }, transform: { x: W - 4, y: hudY + 10 }, tint: '#3a2a50', zIndex: 40 });
    const lifeFill = createSprite({ width: 70, height: 3, anchor: { x: 0, y: 0 }, transform: { x: W - 75, y: hudY + 11 }, tint: CHICHA.mint, zIndex: 41 });
    const hudBits: (TSprite | TText)[] = [drinkDot, drinkShine, drinkText, progBack, progFill, scoreText, comboText, lifeLabel, lifeBack, lifeFill];

    // the shake meter, beside the jar (with the sensor)
    const METER_X = JX + 88;
    const METER_H = 56;
    const meterBits: (TSprite | TText)[] = [];
    const meterBack = createSprite({ width: 6, height: METER_H, anchor: { x: 0.5, y: 1 }, transform: { x: METER_X, y: JY + METER_H / 2 }, tint: 'rgba(16,8,30,0.8)', zIndex: 33 });
    const meterFill = createSprite({ width: 4, height: 1, anchor: { x: 0.5, y: 1 }, transform: { x: METER_X, y: JY + METER_H / 2 - 1 }, tint: CHICHA.mint, zIndex: 34 });
    const meterMarks = [0, 1].map(() => createSprite({ width: 10, height: 1, anchor: { x: 0.5, y: 0.5 }, transform: { x: METER_X }, tint: '#ffffff', zIndex: 35 }));
    const meterLabel = createText({ text: 'fuerza', anchor: { x: 0.5, y: 0 }, transform: { x: METER_X, y: JY + METER_H / 2 + 2 }, tint: '#c8b8e8', zIndex: 34, font: 'nacatamalon:thin' });
    meterBits.push(meterBack, meterFill, ...meterMarks, meterLabel);
    let meterPeak = 0;
    const METER_MAX = 45;

    // the buttons' legend, at the bottom while playing without the sensor
    const legend = createText({ text: '', anchor: { x: 0.5, y: 1 }, transform: { x: JX, y: BOTTOM - 1 }, tint: '#ffe8c8', zIndex: 36, font: 'nacatamalon:thin', visible: false });
    const legendBack = createSprite({ width: W, height: 11, anchor: { x: 0, y: 1 }, transform: { y: BOTTOM }, tint: 'rgba(16,8,30,0.7)', zIndex: 35, visible: false });

    // ---------- overlays ----------
    const banner = createText({ text: '', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: TOP + 58 }, tint: '#ffffff', zIndex: 66, visible: false });
    const bannerShadow = createText({ text: '', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2 + 2, y: TOP + 60 }, tint: CHICHA.ink, zIndex: 65, visible: false });
    const banner2 = createText({ text: '', anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: TOP + 80 }, tint: CHICHA.cream, zIndex: 66, visible: false });
    const banner2Shadow = createText({ text: '', anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2 + 1, y: TOP + 81 }, tint: CHICHA.ink, zIndex: 65, visible: false });
    let bannerT = 0;
    const showBanner = (a: string, b: string, color: string, time = 1.6) => {
        banner.text = bannerShadow.text = a;
        banner2.text = banner2Shadow.text = b;
        tint(banner, color);
        bannerT = time;
    };

    const shade = createSprite({ width: W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(16,8,30,0.6)', zIndex: 80, visible: false });
    const big = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 26 }, tint: CHICHA.gold, zIndex: 84 });
    const sub = createText({ text: '', style: { maxWidth: 340, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 50 }, tint: CHICHA.cream, zIndex: 84, font: 'nacatamalon:thin' });
    const info = createText({ text: '', style: { maxWidth: 340, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 100 }, tint: '#ffd9a0', zIndex: 84, font: 'nacatamalon:thin' });
    const prompt = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 178 }, tint: '#ffffff', zIndex: 84 });
    const prompt2 = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 196 }, tint: '#c8b8e8', zIndex: 84, font: 'nacatamalon:thin' });
    const centerLines = Array.from({ length: 8 }, (_, i) => createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 60 + i * 15 }, tint: '#ffffff', zIndex: 84, visible: false }));
    const listLines = Array.from({ length: 8 }, (_, i) => createText({ text: '', anchor: { x: 0, y: 0 }, transform: { x: 86, y: 60 + i * 15 }, tint: '#ffffff', zIndex: 84, visible: false }));
    const menuStars = Array.from({ length: 6 * 3 }, () => createSprite({ texture: tex.star[0]!, anchor: { x: 0.5, y: 0 }, zIndex: 85, visible: false }));
    const resultStars = [0, 1, 2].map((i) => createSprite({ texture: tex.star[0]!, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2 + (i - 1) * 26, y: 84, scaleX: 2, scaleY: 2 }, zIndex: 85, visible: false }));

    // the title
    const titleShadow = createText({ text: 'Agitá', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 + 2, y: 16 }, tint: '#7a1040', zIndex: 91 });
    const titleText = createText({ text: 'Agitá', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 14 }, tint: CHICHA.gold, zIndex: 92 });
    const titleSub = createText({ text: 'la  chicha', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 42 }, tint: '#ff8fb1', zIndex: 92 });
    const titleBits = [titleShadow, titleText, titleSub];

    // the story box
    const storyY = BOTTOM - 74;
    const storyBox = createSprite({ width: W - 16, height: 64, anchor: { x: 0, y: 0 }, transform: { x: 8, y: storyY }, tint: 'rgba(26,16,40,0.95)', zIndex: 85, visible: false });
    const storyEdge = createSprite({ width: W - 16, height: 2, anchor: { x: 0, y: 0 }, transform: { x: 8, y: storyY }, tint: '#ff8fb1', zIndex: 86, visible: false });
    const storyFace = createSprite({ texture: tex.faces.cande[0]!, transform: { x: 36, y: storyY - 22, scaleX: 2, scaleY: 2 }, zIndex: 86, visible: false });
    const storyWho = createText({ text: '', transform: { x: 70, y: storyY - 12 }, tint: CHICHA.gold, zIndex: 86, visible: false });
    const storySays = createText({ text: '', style: { maxWidth: W - 40 }, transform: { x: 18, y: storyY + 10 }, tint: CHICHA.cream, zIndex: 86, font: 'nacatamalon:thin', visible: false });
    const storyMore = createText({ text: '▼', transform: { x: W - 22, y: storyY + 50 }, tint: CHICHA.mint, zIndex: 86, font: 'nacatamalon:thin', visible: false });
    const storyBits = [storyBox, storyEdge, storyFace, storyWho, storySays, storyMore];
    const NAMES: Record<TQuien, string> = { cande: 'Doña Cande', eusebio: 'Don Eusebio', yari: 'Yari' };

    // ---------- the game ----------
    let state: TState = 'title';
    let stateTime = 0;
    let t = 0;
    let paused = false;
    let pauseSel = 0;
    let titleSel = 0;
    let menuSel = 0;
    let modo: 'sensor' | 'botones' = FAKE_SENSOR ? 'sensor' : 'botones';
    let story: TPanel[] = [];
    let panel = 0;
    let typed = 0;
    let afterStory: () => void = () => {};
    // calibration: 0 soft shakes, 1 hard shakes, 2 done
    let calStep = 0;
    let calSoft: number[] = [];
    let calHard: number[] = [];
    let afterCalib: () => void = () => {};

    // the tanda being played
    let tandaIdx = FIRST_TANDA;
    let endless = SINFIN;
    let endlessRound = 0;
    let tanda: TTanda = tandas[0]!;
    let song: TSongHandle = songs[0]!;
    let cues: TCueState[] = [];
    let melody: { start: number; pitch: number }[] = [];
    let melodyLo = 60;
    let melodyHi = 84;
    let nextNote = 0;
    let lastBeat = -1;
    let started = false;
    let finished = false;
    let failed = false;
    let bebida: (typeof BEBIDAS)[number] = BEBIDAS[0];

    let score = 0;
    let combo = 0;
    let bestCombo = 0;
    let life = 1;
    const counts = { exacto: 0, bien: 0, flojo: 0, tarde: 0 };
    let bags = 0;
    let stars = 0;
    let newRecord = false;
    let mixPts = 0;
    let jolt = 0;
    let joltV = 0;
    let slosh = 0;
    let sloshV = 0;
    let yariMood: 'calma' | 'feliz' | 'ay' = 'calma';
    let yariMoodT = 0;
    let lastPress = -99;
    // a press of A or B waiting a moment for the other one (A+B together is a hard shake)
    let pending: { golpe: TGolpe; at: number; born: number; btn: 'a' | 'b' } | null = null;

    const cust: TCustomer = { look: 0, want: 1, got: 0, x: W + 40, to: CUST_X, state: 'none', t: 0, happy: 0 };
    let custWait = 0.5;
    let lookBag: number[] = [];

    const tandaName = () => (endless ? 'Verbena sin fin · ' + (endlessRound + 1) : 'Tanda ' + (tandaIdx + 1));

    const newCustomer = () => {
        if (!lookBag.length) lookBag = Array.from({ length: CUSTOMER_LOOKS }, (_, i) => i).sort(() => Math.random() - 0.5);
        Object.assign(cust, { look: lookBag.pop()!, want: 1 + Math.floor(Math.random() * (tandaIdx >= 2 || endless ? 3 : 2)), got: 0, x: W + 40, to: CUST_X, state: 'in', t: 0, happy: 0 });
    };

    const beatNow = () => song.beat;
    const secsPerBeat = () => 60 / song.tempo;
    const beatAt = (secs: number) => {
        const pos = song.positionAt(secs);
        return pos === null ? null : (pos * song.tempo) / 60;
    };

    const addScore = (base: number) => {
        const mult = Math.min(3, 1 + Math.floor(combo / 10) * 0.5);
        score += Math.round(base * mult);
    };
    const hurt = (k: number) => {
        if (DIOS) return;
        life = Math.max(0, life - k);
    };
    const mood = (m: 'feliz' | 'ay', time = 0.5) => {
        yariMood = m;
        yariMoodT = time;
    };
    const addMix = (k: number) => {
        mixPts += k;
        if (mixPts >= MIX) {
            mixPts = 0;
            pourBag();
        }
    };
    const pourBag = () => {
        bags++;
        sfx('pour');
        const f = flying.find((q) => !q.on);
        if (!f) return;
        const target = cust.state === 'wait' || cust.state === 'in' ? cust : null;
        const slot = target ? Math.min(target.got, 2) : 0;
        Object.assign(f, { on: true, t: 0, x0: JX, y0: JAR_BOTTOM - JAR.h, x1: target ? slotX(slot) : W + 20, y1: target ? slotY() : JY });
        tint(f.fill, bebida.color);
        f.fill.visible = f.shine.visible = true;
    };
    const slotX = (i: number) => cust.x - 14 + i * 14 - (cust.want - 1) * 0 + (3 - cust.want) * 7;
    const kidH = () => (cust.look === 2 ? 20 : 0);
    const slotY = () => FLOOR - 76 - 16 + kidH();

    // ---------- judging ----------
    const judge = (c: TCueState, j: TJudge) => {
        c.done = true;
        const color = j === 'exacto' ? CHICHA.gold : j === 'bien' ? CHICHA.mint : j === 'flojo' || j === 'duro' ? CHICHA.peach : '#ff6a6a';
        if (j === 'exacto' || j === 'bien') {
            combo++;
            bestCombo = Math.max(bestCombo, combo);
            counts[j]++;
            addScore(j === 'exacto' ? 100 : 60);
            life = Math.min(1, life + (j === 'exacto' ? 0.025 : 0.015));
            addMix(j === 'exacto' ? 1 : 0.7);
            wave(CUE_COLOR[c.kind], j === 'exacto' ? 150 : 110);
            if (j === 'exacto') {
                hitFlash(CUE_COLOR[c.kind]);
                sparkle(CUE_COLOR[c.kind]);
            }
            pop(pick(LINES[j]), color);
            mood('feliz');
        } else if (j === 'flojo' || j === 'duro') {
            counts.flojo++;
            addScore(30);
            hurt(0.03);
            addMix(0.4);
            wave(CHICHA.peach, 90);
            pop(pick(LINES[j]), color);
        } else {
            combo = 0;
            counts.tarde++;
            hurt(j === 'rego' ? 0.1 : 0.09);
            if (j === 'rego') {
                spill();
                pop(pick(LINES.rego), color);
            } else {
                sfx('miss');
                pop(pick(LINES.tarde), color);
            }
            mood('ay', 0.7);
        }
    };
    const spill = () => {
        sfx('splash');
        splash(22, bebida.color);
        mixPts = Math.max(0, mixPts - 1);
        sloshV += 6;
        mood('ay', 0.8);
    };
    let flashT = 0;
    let flashColor = '#ffffff';
    const hitFlash = (c: string) => {
        flashT = 0.25;
        flashColor = c;
    };

    /** A shake (or a press), at `b` beats into the song. */
    const shakeAt = (golpe: TGolpe, b: number, silent = false) => {
        // the jar moves either way
        joltV -= 60 + RANK[golpe] * 50;
        sloshV += (Math.random() < 0.5 ? -1 : 1) * (2 + RANK[golpe] * 2);
        if (!silent) sfx(golpe === 'suave' ? 'shake' : 'slosh');
        if (!started || finished || state !== 'play') return;
        const spb = secsPerBeat();
        // the nearest cue still waiting for a shake
        let best: TCueState | null = null;
        let bestD = 99;
        for (const c of cues) {
            if (c.done || c.kind === 'tremolo' || c.kind === 'quieto') continue;
            const d = Math.abs(c.beat - b) * spb;
            if (d < bestD) {
                bestD = d;
                best = c;
            }
            if (c.beat - b > 2) break;
        }
        if (best && bestD <= BIEN) {
            const diff = RANK[golpe] - RANK[best.kind as TGolpe];
            if (diff === 0) judge(best, bestD <= EXACTO ? 'exacto' : 'bien');
            else if (diff >= 2) judge(best, 'rego');
            else if (diff <= -2) judge(best, 'flojo');
            else judge(best, diff > 0 ? 'duro' : 'flojo');
            return;
        }
        // holding still? a shake now spills it
        for (const c of cues) {
            if (c.kind !== 'quieto' || c.done || c.failed) continue;
            if (b >= c.beat + 0.3 && b <= c.beat + c.len) {
                c.failed = true;
                combo = 0;
                counts.tarde++;
                hurt(0.1);
                spill();
                pop(pick(LINES.rego), '#ff6a6a');
                return;
            }
        }
    };

    const updateCues = (b: number, dt: number) => {
        const spb = secsPerBeat();
        const lagBeats = (BIEN + (modo === 'sensor' ? SENSOR_LAG : 0.03)) / spb;
        const moving = AUTO || t - lastPress < 0.22 || (modo === 'sensor' && performance.now() / 1000 - movimiento.ultimoMovimiento < 0.14 && movimiento.nivel > 5);
        for (const c of cues) {
            if (c.done) continue;
            if (c.beat > b + LEAD + 1) break;
            if (c.kind === 'tremolo') {
                if (b >= c.beat && b <= c.beat + c.len) {
                    c.total += dt;
                    if (moving) {
                        c.acc += dt;
                        if (Math.floor(t * 12) % 2 === 0) sloshV += (Math.random() - 0.5) * 3;
                        if (Math.random() < dt * 12) part(tex.bit, JX + rnd(-R_HIT, R_HIT), JY + rnd(-R_HIT, R_HIT), 0, -30, { life: 0.4, color: CHICHA.violet, add: true, z: 32 });
                    }
                } else if (b > c.beat + c.len) {
                    const k = c.total > 0 ? c.acc / c.total : 0;
                    c.done = true;
                    if (k >= 0.6 || AUTO) {
                        combo++;
                        bestCombo = Math.max(bestCombo, combo);
                        counts.exacto++;
                        addScore(250);
                        addMix(2.5);
                        wave(CHICHA.violet, 160);
                        wave(CHICHA.violet, 110);
                        sparkle(CHICHA.violet);
                        hitFlash(CHICHA.violet);
                        pop(pick(LINES.redoble), CHICHA.violet);
                        mood('feliz', 0.8);
                    } else if (k >= 0.3) {
                        combo++;
                        counts.bien++;
                        addScore(150);
                        addMix(1.5);
                        wave(CHICHA.violet, 110);
                        pop('Redoble flojo', CHICHA.mint);
                    } else {
                        combo = 0;
                        counts.tarde++;
                        hurt(0.09);
                        sfx('miss');
                        pop('¡Agitá sin parar!', '#ff6a6a');
                        mood('ay', 0.7);
                    }
                }
            } else if (c.kind === 'quieto') {
                if (b > c.beat + c.len) {
                    c.done = true;
                    if (!c.failed) {
                        combo++;
                        bestCombo = Math.max(bestCombo, combo);
                        counts.exacto++;
                        addScore(120);
                        addMix(1);
                        wave(CHICHA.sky, 70);
                        pop(pick(LINES.quieto), CHICHA.sky);
                    }
                }
            } else {
                if (AUTO && b >= c.beat) shakeAt(c.kind as TGolpe, c.beat + 0.01);
                // (a press still waiting to see if it is A+B is not late yet)
                else if (b - c.beat > lagBeats && !pending) judge(c, 'tarde');
            }
        }
    };

    // ---------- the rings ----------
    const plot = (x: number, y: number, c: [number, number, number], a: number) => {
        x = x | 0;
        y = y | 0;
        if (x < 0 || y < 0 || x >= OW || y >= OW) return;
        const i = (y * OW + x) * 4;
        const d = rings.data;
        const da = d[i + 3]! / 255;
        const oa = a + da * (1 - a);
        if (oa <= 0) return;
        d[i] = (c[0] * a + d[i]! * da * (1 - a)) / oa;
        d[i + 1] = (c[1] * a + d[i + 1]! * da * (1 - a)) / oa;
        d[i + 2] = (c[2] * a + d[i + 2]! * da * (1 - a)) / oa;
        d[i + 3] = oa * 255;
    };
    const circle = (r: number, c: [number, number, number], a: number, thick = 1, dash = 0, from = 0, to = 1) => {
        const o = OW / 2;
        for (let k = 0; k < thick; k++) {
            const rr = r - k;
            if (rr <= 0) break;
            const n = Math.ceil(rr * 6.4);
            for (let i = Math.floor(n * from); i < n * to; i++) {
                if (dash && Math.floor(i / dash) % 2) continue;
                const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
                plot(o + Math.cos(ang) * rr, o + Math.sin(ang) * rr, c, a);
            }
        }
    };
    const square = (r: number, c: [number, number, number], a: number, thick = 2) => {
        const o = OW / 2;
        const s = r * 0.86;
        for (let k = 0; k < thick; k++) {
            const h = s - k;
            for (let i = -h; i <= h; i++) {
                plot(o + i, o - h, c, a);
                plot(o + i, o + h, c, a);
                plot(o - h, o + i, c, a);
                plot(o + h, o + i, c, a);
            }
        }
    };
    const WHITE: [number, number, number] = [255, 255, 255];
    const drawRings = (b: number | null) => {
        rings.data.fill(0);
        const playing = state === 'play' && b !== null && started && !finished;
        // the target around the jar, breathing on the beat
        const onBeat = b !== null ? 1 - (((b % 1) + 1) % 1) : 0;
        if (state === 'play' || state === 'title' || state === 'tandas') circle(R_HIT + (playing ? Math.pow(onBeat, 3) * 2 : 0), WHITE, playing ? 0.35 + onBeat * 0.25 : 0.25, 1, 3);
        for (const w of waves) {
            if (!w.on) continue;
            circle(w.r, w.rgb, w.life * 0.8, 1);
        }
        cueLabel.visible = false;
        if (!playing) return;
        let labelled = false;
        for (const c of cues) {
            const d = c.beat - b!;
            if (d > LEAD) break;
            if (c.done && !(c.kind === 'quieto' && c.failed && b! < c.beat + c.len)) continue;
            const rgb = CUE_RGB[c.kind];
            const active = (c.kind === 'tremolo' || c.kind === 'quieto') && d <= 0 && b! <= c.beat + c.len;
            const r = active ? R_HIT : R_HIT + (R0 - R_HIT) * Math.max(0, d / LEAD);
            const fade = d < 0 && !active ? Math.max(0, 1 + d * 4) : Math.min(1, (LEAD - d) * 3);
            if (c.kind === 'quieto') {
                square(r, c.failed ? [255, 106, 106] : rgb, fade * 0.95, 2);
                if (active) circle(R_HIT + 6, rgb, 0.9, 2, 0, 0, 1 - (b! - c.beat) / c.len);
            } else if (c.kind === 'tremolo') {
                circle(r, rgb, fade * 0.95, 2, 4);
                if (active) {
                    const k = c.total > 0 ? c.acc / c.total : 0;
                    circle(R_HIT + 6, [80, 60, 110], 0.8, 3);
                    circle(R_HIT + 6, rgb, 1, 3, 0, 0, (b! - c.beat) / c.len);
                    circle(R_HIT + 10, k >= 0.6 ? [124, 245, 208] : [255, 215, 94], 0.9, 1, 0, 0, k);
                }
            } else {
                const thick = c.kind === 'suave' ? 1 : c.kind === 'media' ? 2 : 3;
                circle(r, rgb, fade, thick);
                if (c.kind === 'fuerte') circle(r + 3, rgb, fade * 0.6, 1);
            }
            // the next cue says what it wants
            if (!labelled && (d > -0.1 || active)) {
                labelled = true;
                cueLabel.visible = true;
                cueLabel.text = c.kind === 'suave' ? 'suave' : c.kind === 'media' ? 'medio' : c.kind === 'fuerte' ? '¡fuerte!' : c.kind === 'tremolo' ? '¡sin parar!' : 'quieto';
                cueLabel.transform.x = JX;
                cueLabel.transform.y = JY - r - 2 - (c.kind === 'fuerte' ? 3 : 0) - (active ? 12 : 0);
                tint(cueLabel, CUE_COLOR[c.kind], fade);
            }
        }
    };

    // ---------- the band ----------
    const updateBand = (b: number | null, dt: number) => {
        const playing = state === 'play' && b !== null && started;
        if (playing) {
            while (nextNote < melody.length && melody[nextNote]!.start <= b!) {
                const n = melody[nextNote]!;
                nextNote++;
                if (b! - n.start > 0.5) continue;
                const k = Math.round(((n.pitch - melodyLo) / Math.max(1, melodyHi - melodyLo)) * (MARIMBA.keys - 1));
                const key = clamp(k, 0, MARIMBA.keys - 1);
                // the left mallet takes the low half, the right the high half (and whichever is free)
                const m = mallets[key < MARIMBA.keys / 2 ? 0 : 1]!;
                m.key = key;
                m.hit = 1;
                keyLight[key] = 1;
            }
        } else {
            // idle: a soft swing of the mallets to the title's tune
            const beat = t * 2.3;
            const i = Math.floor(beat);
            if (Math.floor(beat - dt * 2.3) !== i) {
                const m = mallets[i % 2]!;
                m.key = i % 2 ? 7 + ((i * 5) % 7) : (i * 3) % 7;
                m.hit = 1;
                keyLight[m.key] = 0.7;
            }
        }
        mallets.forEach((m, i) => {
            const h = hands[i]!;
            const kx = keyX(m.key);
            const dx = kx - h.x;
            const dy = KEY_Y - 1 - h.y;
            const lift = m.hit > 0.6 ? 0 : (1 - m.hit) * 7;
            const len = Math.hypot(dx, dy - lift);
            m.s.transform.rotation = Math.atan2(dx, -(dy - lift));
            m.s.transform.scaleY = clamp(len / 14, 0.6, 2.2);
            m.hit = Math.max(0, m.hit - dt * 6);
        });
        keyGlows.forEach((g, i) => {
            keyLight[i] = Math.max(0, keyLight[i]! - dt * 5);
            g.tint.a = keyLight[i]! * 0.9;
        });
        eusebio.texture = tex.eusebio[Math.floor(t * 0.7) % 6 === 0 ? 1 : 0]!;
        eusebio.transform.y = MY - 48 + (mallets[0]!.hit + mallets[1]!.hit > 0.8 ? 1 : 0);
    };

    // ---------- the jar ----------
    const updateJar = (dt: number) => {
        // the jar jumps with each shake (a spring) and the drink sloshes inside
        joltV += (-jolt * 260 - joltV * 14) * dt;
        jolt += joltV * dt;
        if (modo === 'sensor' && movimiento.vivo) jolt += (Math.random() - 0.5) * Math.min(3, movimiento.nivel * 0.06);
        sloshV += (-slosh * 60 - sloshV * 5) * dt;
        slosh += sloshV * dt;
        const jx = JX + (Math.random() - 0.5) * Math.min(2, Math.abs(joltV) * 0.01);
        const jy = JAR_BOTTOM + clamp(jolt, -10, 4);
        jar.transform.x = jx;
        jar.transform.y = jy;
        jar.transform.rotation = clamp(slosh * 0.02, -0.12, 0.12);
        const top = jy - JAR.h;
        const x0 = jx - JAR.w / 2 + IN_L;
        const m = clamp(mixPts / MIX, 0, 1);
        // unmixed: the syrup sits at the bottom, pale water on top; mixed: one colour all through
        const fill = IN_H - 6;
        const lowH = Math.round(fill * (0.35 + 0.65 * m));
        liquidLow.transform.x = liquidTop.transform.x = foam.transform.x = x0;
        liquidLow.transform.y = top + JAR.bottom;
        liquidLow.height = lowH;
        liquidLow.width = IN_W;
        tintMix(liquidLow, bebida.dark, bebida.color, m);
        liquidTop.transform.y = top + JAR.bottom - lowH;
        liquidTop.height = Math.max(0, fill - lowH);
        tintMix(liquidTop, bebida.pale, bebida.color, m);
        const surface = top + JAR.bottom - fill;
        foam.transform.y = surface + 1;
        foam.height = 2 + Math.round(m * 3 + Math.abs(slosh) * 0.3);
        foam.transform.rotation = clamp(slosh * 0.04, -0.25, 0.25);
        for (const s of [liquidLow, liquidTop]) s.transform.rotation = jar.transform.rotation;
        bubbles.forEach((bb, i) => {
            bb.y -= bb.v * dt;
            if (bb.y < surface + 3 || bb.v === 0) {
                bb.y = top + JAR.bottom - rnd(0, 8);
                bb.x = rnd(3, IN_W - 3);
                bb.v = rnd(8, 20) * (0.3 + m);
            }
            bb.s.transform.x = x0 + bb.x;
            bb.s.transform.y = bb.y;
            bb.s.visible = m > 0.15 && i < 2 + m * 4;
        });
        handSprites[0]!.transform.x = jx - JAR.w / 2 + 2;
        handSprites[1]!.transform.x = jx + JAR.w / 2 - 2;
        handSprites[0]!.transform.y = handSprites[1]!.transform.y = top + 34;
        yari.transform.y = JY - 10 + clamp(jolt * 0.3, -3, 2);
        yariMoodT = Math.max(0, yariMoodT - dt);
        if (yariMoodT <= 0) yariMood = 'calma';
        yari.texture = tex.yari[yariMood][Math.floor(t * 0.8) % 5 === 0 && Math.floor(t * 8) % 2 === 0 ? 1 : 0]!;
        flashT = Math.max(0, flashT - dt);
        tint(hitGlow, flashColor, flashT * 2);
    };

    const updateCustomer = (dt: number) => {
        const playing = state === 'play' && started && !finished;
        if (cust.state === 'none') {
            custWait -= dt;
            if (custWait <= 0 && (playing || state === 'title' || state === 'tandas')) newCustomer();
        } else if (cust.state === 'in') {
            cust.x += (cust.to - cust.x) * Math.min(1, dt * 3);
            if (Math.abs(cust.x - cust.to) < 1) cust.state = 'wait';
        } else if (cust.state === 'out') {
            cust.x += dt * 70;
            if (cust.x > W + 40) {
                cust.state = 'none';
                custWait = 0.8;
            }
        }
        cust.happy = Math.max(0, cust.happy - dt);
        cust.t += dt;
        const walking = cust.state === 'in' || cust.state === 'out';
        const cara: TCara = cust.happy > 0 || cust.state === 'out' ? 'feliz' : life < 0.35 && state === 'play' ? 'enojo' : 'espera';
        customer.texture = tex.customers[cust.look]![cara][walking && Math.floor(cust.t * 6) % 2 ? 1 : 0]!;
        customer.transform.x = cust.x;
        customer.transform.y = FLOOR + 4 - (walking ? Math.abs(Math.sin(cust.t * 9)) * 2 : 0);
        const showOrder = cust.state === 'wait' && (state === 'play' || state === 'title' || state === 'tandas');
        orderBubble.visible = showOrder;
        orderBubble.transform.x = cust.x;
        orderBubble.transform.y = FLOOR - 76 - 2 + kidH();
        slots.forEach((s, i) => {
            const on = showOrder && i < cust.want;
            s.fill.visible = s.shine.visible = on;
            if (!on) return;
            s.fill.transform.x = s.shine.transform.x = slotX(i);
            s.fill.transform.y = s.shine.transform.y = slotY();
            tint(s.fill, i < cust.got ? bebida.color : '#c8b8c8', i < cust.got ? 1 : 0.45);
            s.shine.tint.a = i < cust.got ? 1 : 0.5;
        });
        // bags flying from the jar to the customer
        for (const f of flying) {
            if (!f.on) continue;
            f.t += dt * 2.2;
            const k = Math.min(1, f.t);
            f.fill.transform.x = f.shine.transform.x = f.x0 + (f.x1 - f.x0) * k;
            f.fill.transform.y = f.shine.transform.y = f.y0 + (f.y1 - f.y0) * k - Math.sin(k * Math.PI) * 40;
            f.fill.transform.rotation = f.shine.transform.rotation = k * Math.PI * 2;
            if (k >= 1) {
                f.on = false;
                f.fill.visible = f.shine.visible = false;
                if (cust.state === 'wait' || cust.state === 'in') {
                    cust.got++;
                    sfx('coin');
                    if (cust.got >= cust.want) {
                        cust.state = 'out';
                        cust.happy = 1;
                        score += 150 * cust.want;
                        pop('+' + 150 * cust.want, CHICHA.gold, cust.x, FLOOR - 92);
                    }
                }
            }
        }
    };

    const updateEffects = (dt: number) => {
        for (const p of parts) {
            if (!p.on) continue;
            p.life -= dt;
            if (p.life <= 0) {
                p.on = false;
                p.s.visible = false;
                continue;
            }
            p.vx *= 1 - p.drag * dt;
            p.vy *= 1 - p.drag * dt;
            p.vy += p.g * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.s.transform.x = p.x;
            p.s.transform.y = p.y;
            p.s.transform.rotation += p.spin * dt;
            p.s.tint.a = Math.min(1, (p.life / p.max) * 2.5);
        }
        pops.forEach((p, i) => {
            const sh = popShadows[i]!;
            if (!p.on) return;
            p.life -= dt * 1.5;
            p.y -= dt * 14;
            const s = 1 + Math.max(0, p.life - 0.85) * 2;
            p.label.transform.x = p.x;
            p.label.transform.y = p.y;
            sh.transform.x = p.x + 1;
            sh.transform.y = p.y + 1;
            p.label.transform.scaleX = p.label.transform.scaleY = sh.transform.scaleX = sh.transform.scaleY = s;
            p.label.tint.a = Math.min(1, p.life * 3);
            sh.tint.a = p.label.tint.a * 0.8;
            if (p.life <= 0) {
                p.on = false;
                p.label.visible = sh.visible = false;
            }
        });
        for (const w of waves) {
            if (!w.on) continue;
            w.r += w.speed * dt;
            w.life -= dt * 1.6;
            if (w.life <= 0 || w.r > OW / 2) w.on = false;
        }
        papel.texture = tex.papel[Math.floor(t * 1.5) % 2]!;
        bulbs.texture = tex.bulbs[Math.floor(t * 2.5) % 3]!;
    };

    const drawHud = (b: number | null) => {
        const on = state === 'play' || (state === 'result' && stateTime < 0.6);
        hudBits.forEach((s) => (s.visible = on));
        tint(drinkDot, bebida.color);
        drinkText.text = bebida.name;
        progBack.width = 96;
        progFill.width = Math.max(1, 96 * clamp((b ?? 0) / tanda.beats, 0, 1));
        scoreText.text = String(score);
        comboText.text = combo >= 3 ? 'x' + combo : '';
        tint(comboText, combo >= 30 ? CHICHA.pink : combo >= 10 ? CHICHA.gold : '#ffffff');
        lifeFill.width = Math.max(0, 70 * life);
        tint(lifeFill, life > 0.6 ? CHICHA.mint : life > 0.3 ? CHICHA.gold : Math.floor(t * 8) % 2 ? '#ff6a6a' : '#ffffff');
        // the shake meter
        const meterOn = modo === 'sensor' && (state === 'play' || state === 'calib') && !paused;
        meterBits.forEach((s) => (s.visible = meterOn));
        if (meterOn) {
            meterPeak = Math.max(movimiento.nivel, meterPeak - 40 * (1 / 60));
            const k = clamp(meterPeak / METER_MAX, 0, 1);
            meterFill.height = Math.max(1, (METER_H - 2) * k);
            tint(meterFill, meterPeak < st.suave ? CHICHA.mint : meterPeak < st.fuerte ? CHICHA.gold : CHICHA.pink);
            meterMarks[0]!.transform.y = JY + METER_H / 2 - 1 - (METER_H - 2) * clamp(st.suave / METER_MAX, 0, 1);
            meterMarks[1]!.transform.y = JY + METER_H / 2 - 1 - (METER_H - 2) * clamp(st.fuerte / METER_MAX, 0, 1);
            const calib = state === 'calib';
            for (const s of meterBits) s.transform.x = calib ? W / 2 : METER_X;
        }
        const legendOn = state === 'play' && modo === 'botones' && !paused && !AUTO;
        legend.visible = legendBack.visible = legendOn;
        legend.text = MOBILE ? 'B suave  ·  A medio  ·  A+B fuerte  ·  redoble: A A A…' : 'Shift suave  ·  Espacio medio  ·  Arriba fuerte';
    };

    // ---------- story ----------
    const instructions = (): TPanel[] => [
        modo === 'sensor'
            ? { who: 'cande', text: 'Cuando el anillo llegue al pichel, ¡agitá el teléfono! Verde es suave, amarillo medio y rosado fuerte. Si te pasás de fuerza, se riega.' }
            : { who: 'cande', text: MOBILE ? 'Cuando el anillo llegue al pichel, agitá: B es suave, A es medio y A con B juntos (o arriba) es fuerte. El color te dice cuál.' : 'Cuando el anillo llegue al pichel, agitá: Shift es suave, Espacio es medio y Arriba (o los dos juntos) es fuerte. El color te dice cuál.' },
    ];
    const introStory = (): TPanel[] => [
        { who: 'cande', text: '¡Yari, mi\'jita! Es Jueves de Verbena en el mercado de Masaya y se me quemó la licuadora. ¡Con toda la gente que viene!' },
        { who: 'yari', text: 'Tranquila, abuela. Yo agito la chicha a mano, en el pichel. ¿Qué tan difícil puede ser?' },
        { who: 'eusebio', text: 'Muchachita, la chicha agitada sale más sabrosa al son de la marimba. Agitá cuando suene la tecla: yo te llevo el ritmo.' },
        ...instructions(),
    ];
    const tandaStory = (i: number): TPanel[] =>
        i === 1
            ? [{ who: 'cande', text: 'El pinolillo pide carácter: unas suaves, otras fuertes. Fijate bien en el color del anillo.' }]
            : i === 2
              ? [{ who: 'eusebio', text: 'Este son lleva redoble. Cuando veás el anillo morado, ¡agitá sin parar hasta que se acabe la vuelta!' }]
              : i === 3
                ? [{ who: 'cande', text: 'El fresco de pitahaya es delicado. Cuando salga el cuadro celeste, ¡quietita, que se asienta!' }]
                : i === 4
                  ? [{ who: 'eusebio', text: 'La última tanda, la más alegre de la noche. Ahora sí, mi\'jita: ¡a darle con todo!' }]
                  : [];
    const endingStory = (): TPanel[] => [
        { who: 'cande', text: '¡Se acabó todo, Yari! No queda ni una bolsa de chicha en todo el mercado.' },
        { who: 'eusebio', text: 'Y la gente bailando frente al puesto. Hacía años que no tocaba así, muchachita.' },
        { who: 'yari', text: 'Abuela... ¿y si el otro jueves tampoco usamos la licuadora?' },
        { who: 'cande', text: '¡Ideay! Desde hoy es la Chicha Agitada de Doña Cande. ¡Con marimba incluida! (Abriste la Verbena sin fin.)' },
    ];
    const tellStory = (panels: TPanel[], then: () => void) => {
        if (!panels.length) return then();
        story = panels;
        panel = 0;
        typed = 0;
        afterStory = then;
        state = 'story';
        stateTime = 0;
    };

    // ---------- the flow ----------
    const stopSongs = () => {
        for (const s of songs) if (s.playing) s.stop({ fade: 0.4 });
    };
    const startTanda = () => {
        stopSongs();
        music.song.stop({ fade: 0.3 });
        if (endless) {
            const k = endlessRound % sinFin.length;
            tanda = sinFin[k]!;
            song = songs[tandas.length + k]!;
            song.setTempo(140 + Math.min(60, endlessRound * 6));
            bebida = BEBIDAS[(endlessRound + 5) % BEBIDAS.length]!;
        } else {
            tanda = tandas[tandaIdx]!;
            song = songs[tandaIdx]!;
            bebida = BEBIDAS[tandaIdx]!;
        }
        cues = tanda.cues.map((c) => ({ ...c, done: false, acc: 0, total: 0, failed: false }));
        melody = song.notes.filter((n) => n.voice === 's1').map((n) => ({ start: n.start, pitch: n.pitch }));
        if (melody.length) {
            melodyLo = Math.min(...melody.map((n) => n.pitch));
            melodyHi = Math.max(...melody.map((n) => n.pitch));
        }
        nextNote = 0;
        lastBeat = -1;
        started = false;
        finished = false;
        failed = false;
        combo = 0;
        bestCombo = 0;
        if (!endless || endlessRound === 0) {
            score = 0;
            life = 1;
            bags = 0;
        }
        counts.exacto = counts.bien = counts.flojo = counts.tarde = 0;
        mixPts = 0;
        pending = null;
        tomarSacudidas();
        song.setVolume(vol());
        song.play();
        state = 'play';
        stateTime = 0;
        paused = false;
        showBanner(endless ? 'Ronda ' + (endlessRound + 1) : 'Tanda ' + (tandaIdx + 1), bebida.name, bebida.color, 1.8);
        if (cust.state === 'none') custWait = 0.3;
    };
    const endTanda = (ok: boolean) => {
        finished = true;
        failed = !ok;
        song.stop({ fade: ok ? 1.2 : 0.4 });
        const judged = counts.exacto + counts.bien + counts.flojo + counts.tarde;
        const acc = judged ? (counts.exacto + counts.bien * 0.7 + counts.flojo * 0.4) / judged : 0;
        stars = !ok ? 0 : acc >= 0.92 ? 3 : acc >= 0.78 ? 2 : 1;
        newRecord = score > st.record;
        if (ok) {
            sfx('clear');
            sfx('cheer');
            confetti();
        } else {
            sfx('boo');
            sfx('over');
        }
        chichaStore.set((s) => {
            s.record = Math.max(s.record, score);
            if (endless) {
                if (ok) s.sinFin = Math.max(s.sinFin, endlessRound + 1);
            } else if (ok) {
                const e = [...s.estrellas];
                e[tandaIdx] = Math.max(e[tandaIdx] ?? 0, stars);
                s.estrellas = e;
                s.tandas = Math.max(s.tandas, tandaIdx + 1);
            }
        });
        state = 'result';
        stateTime = 0;
        resultAcc = acc;
    };
    let resultAcc = 0;

    const tandaOptions = () => {
        const o: { label: string; ok: boolean; kind: 'tanda' | 'sinfin' | 'calib' | 'historia'; i: number }[] = [];
        for (let i = 0; i < 5; i++) o.push({ label: i <= st.tandas ? i + 1 + '  ' + BEBIDAS[i]!.name : i + 1 + '  ? ? ?', ok: i <= st.tandas, kind: 'tanda', i });
        o.push({ label: st.tandas >= 5 || SINFIN ? '·  Verbena sin fin' : '·  ? ? ?', ok: st.tandas >= 5 || SINFIN, kind: 'sinfin', i: 5 });
        if (modo === 'sensor') o.push({ label: '·  Medir mi sacudida', ok: true, kind: 'calib', i: 6 });
        o.push({ label: '·  Ver la historia', ok: true, kind: 'historia', i: 7 });
        return o;
    };
    const pauseOptions = () => {
        const o = ['Seguir', 'Empezar la tanda otra vez'];
        if (modo === 'sensor') o.push('Medir mi sacudida');
        if (MOBILE && haySensorMovimiento()) o.push('Control: ' + (modo === 'sensor' ? 'agitando' : 'botones'));
        o.push('Elegir otra tanda', 'Salir al menú');
        return o;
    };
    const titleOptions = () => (MOBILE ? ['Agitando el teléfono', 'Con los botones'] : ['Jugar']);

    const goTandas = () => {
        stopSongs();
        if (!music.song.playing) music.song.play({ fade: 0.6 });
        state = 'tandas';
        stateTime = 0;
        menuSel = Math.min(st.tandas, 4);
    };
    const startCalib = (then: () => void) => {
        calStep = 0;
        calSoft = [];
        calHard = [];
        afterCalib = then;
        tomarSacudidas();
        state = 'calib';
        stateTime = 0;
    };
    const finishCalib = () => {
        const avg = (a: number[]) => a.reduce((s, x) => s + x, 0) / Math.max(1, a.length);
        const s = avg(calSoft);
        let f = avg(calHard);
        if (f < s * 1.4) f = s * 1.8;
        chichaStore.set((x) => {
            x.suave = Math.round(s + (f - s) * 0.33);
            x.fuerte = Math.round(s + (f - s) * 0.72);
            x.calibrado = true;
        });
    };
    const playTanda = (i: number) => {
        endless = i === 5;
        endlessRound = 0;
        if (!endless) tandaIdx = i;
        const panels = endless ? [] : i === 0 && st.tandas === 0 ? introStory() : st.tandas <= i ? tandaStory(i) : [];
        tellStory(panels, startTanda);
    };
    const toBotones = () => {
        modo = 'botones';
        desarmarMovimiento();
    };

    // for headless tests: what is going on, without reading pixels
    (window as unknown as { __chicha?: unknown }).__chicha = {
        estado: () => state,
        beat: () => song.beat,
        puntos: () => score,
        combo: () => combo,
        clientela: () => life,
        cuenta: () => ({ ...counts }),
        estrellas: () => stars,
        bolsas: () => bags,
        cues: () => cues.map((c) => ({ beat: c.beat, kind: c.kind, len: c.len, done: c.done })),
        sacudir: (f: number) => sacudidaFalsa(f),
        errores: () => songs.map((s) => s.errors.length),
    };

    if (MOBILE && !JUGAR) armarMovimiento();
    if (JUGAR) {
        tandaIdx = FIRST_TANDA;
        startTanda();
    }

    useUpdate((delta) => {
        const dt = Math.min(delta, 1 / 30);
        t += dt;
        stateTime += dt;
        enfriar(dt);
        const tap = pointer.justPressed() && (() => {
            const p = pointer.position();
            return !!p && p.worldX >= 0 && p.worldX <= W && p.worldY >= TOP && p.worldY <= BOTTOM;
        })();
        const a = actions.justPressed('fire') || (!MOBILE && keys.justPressed('Enter'));
        const back = actions.justPressed('dash');
        const pause = actions.justPressed('pause') && !keys.justPressed('Enter');
        const up = actions.justPressed('up');
        const down = actions.justPressed('down');
        // (the background music's own update has just switched memoryStore.music)
        if (actions.justPressed('music')) for (const s of songs) s.setVolume(vol(), 0.2);

        const b = state === 'play' ? beatNow() : null;
        updateEffects(dt);
        updateJar(dt);
        updateBand(b, dt);
        updateCustomer(dt);
        bannerT = Math.max(0, bannerT - dt);
        for (const s of [banner, bannerShadow, banner2, banner2Shadow]) s.visible = bannerT > 0 && !paused;
        if (bannerT > 0) {
            const k = Math.min(1, bannerT * 3);
            banner.tint.a = banner2.tint.a = k;
            bannerShadow.tint.a = banner2Shadow.tint.a = k * 0.8;
        }

        if (state === 'title') {
            // Yari shakes along with the title's tune
            if (Math.floor(t * 2.3) !== Math.floor((t - dt) * 2.3)) shakeAt(Math.floor(t * 2.3) % 3 === 0 ? 'fuerte' : 'suave', 0, true);
            if (Math.floor(t * 2.3) % 6 === 0 && Math.floor((t - dt) * 2.3) % 6 !== 0) wave(pick([CHICHA.mint, CHICHA.gold, CHICHA.pink]), 70);
            const n = titleOptions().length;
            if (up || down) {
                titleSel = (titleSel + (down ? 1 : n - 1)) % n;
                sfx('blip');
            }
            if (back) {
                desarmarMovimiento();
                return scene.change('Menu');
            }
            if (stateTime > 0.3 && (a || pause || (!MOBILE && tap))) {
                sfx('tock');
                if (MOBILE && titleSel === 0) {
                    modo = 'sensor';
                    if (movimiento.estado !== 'listo') armarMovimiento();
                    state = 'permiso';
                    stateTime = 0;
                } else {
                    toBotones();
                    goTandas();
                }
            }
        } else if (state === 'permiso') {
            if (movimiento.estado === 'listo') {
                if (!st.calibrado) startCalib(goTandas);
                else goTandas();
            } else if (back || (movimiento.estado === 'sin-sensor' && stateTime > 2.5)) {
                toBotones();
                goTandas();
            } else if (a && movimiento.estado === 'negado') {
                movimiento.estado = 'apagado';
                armarMovimiento();
            }
        } else if (state === 'calib') {
            const shakes = tomarSacudidas();
            for (const s of shakes) {
                if (calStep === 0) {
                    calSoft.push(s.fuerza);
                    wave(CHICHA.mint, 120);
                    sfx('shake');
                    if (calSoft.length >= 3) {
                        calStep = 1;
                        stateTime = 0;
                        sfx('ding');
                    }
                } else if (calStep === 1 && stateTime > 0.5) {
                    calHard.push(s.fuerza);
                    wave(CHICHA.pink, 160);
                    sfx('slosh');
                    if (calHard.length >= 3) {
                        calStep = 2;
                        stateTime = 0;
                        finishCalib();
                        sfx('clear');
                    }
                }
                joltV -= 60 + Math.min(150, s.fuerza * 3);
            }
            if (calStep === 2 && stateTime > 1.8) afterCalib();
            else if (back) afterCalib();
        } else if (state === 'tandas') {
            if (Math.floor(t * 2.3) !== Math.floor((t - dt) * 2.3) && Math.floor(t * 2.3) % 2 === 0) shakeAt('suave', 0, true);
            const opts = tandaOptions();
            if (up || down) {
                menuSel = (menuSel + (down ? 1 : opts.length - 1)) % opts.length;
                sfx('blip');
            }
            if (back) {
                state = 'title';
                stateTime = 0;
            } else if ((a || pause) && stateTime > 0.2) {
                const o = opts[menuSel]!;
                if (!o.ok) sfx('miss');
                else {
                    sfx('tock');
                    if (o.kind === 'calib') startCalib(goTandas);
                    else if (o.kind === 'historia') tellStory([...introStory(), ...(st.tandas >= 5 ? endingStory() : [])], goTandas);
                    else playTanda(o.i);
                }
            }
        } else if (state === 'story') {
            const text = story[panel]!.text;
            typed = Math.min(text.length, typed + dt * 55);
            if (pause) afterStory();
            else if (back) goTandas();
            else if (a || tap) {
                if (typed < text.length) typed = text.length;
                else if (panel < story.length - 1) {
                    panel++;
                    typed = 0;
                    sfx('blip');
                } else afterStory();
            }
        } else if (state === 'result') {
            if (stateTime > 1.2) {
                if (back) goTandas();
                else if (a || tap) {
                    if (endless) {
                        if (failed) endlessRound = 0;
                        else endlessRound++;
                        startTanda();
                    } else if (failed) startTanda();
                    else if (tandaIdx === 4 && st.tandas >= 5 && stars > 0 && !seenEnding) {
                        seenEnding = true;
                        tellStory(endingStory(), goTandas);
                    } else if (tandaIdx < 4) playTanda(tandaIdx + 1);
                    else goTandas();
                }
            }
        } else if (paused) {
            const opts = pauseOptions();
            if (up || down) {
                pauseSel = (pauseSel + (down ? 1 : opts.length - 1)) % opts.length;
                sfx('blip');
            }
            const o = a ? opts[pauseSel]! : pause ? 'Seguir' : back ? 'Salir al menú' : '';
            if (o) sfx('blip');
            if (o === 'Seguir') {
                paused = false;
                song.resume();
                tomarSacudidas();
            } else if (o.startsWith('Empezar')) startTanda();
            else if (o.startsWith('Medir')) {
                paused = false;
                song.stop();
                startCalib(startTanda);
            } else if (o.startsWith('Control')) {
                if (modo === 'sensor') toBotones();
                else {
                    modo = 'sensor';
                    if (movimiento.estado !== 'listo') {
                        movimiento.estado = movimiento.estado === 'negado' ? 'apagado' : movimiento.estado;
                        armarMovimiento();
                    }
                }
                pauseSel = Math.min(pauseSel, pauseOptions().length - 1);
            } else if (o.startsWith('Elegir')) {
                paused = false;
                goTandas();
            } else if (o === 'Salir al menú') {
                desarmarMovimiento();
                stopSongs();
                return scene.change('Menu');
            }
            if (modo === 'sensor' && (movimiento.estado === 'sin-sensor' || movimiento.estado === 'negado')) toBotones();
        } else if (pause) {
            paused = true;
            pauseSel = 0;
            song.pause();
        } else if (state === 'play') {
            if (b !== null && song.playing) {
                if (!started) started = true;
                if (!melody.length && song.notes.length) {
                    melody = song.notes.filter((n) => n.voice === 's1').map((n) => ({ start: n.start, pitch: n.pitch }));
                    melodyLo = Math.min(...melody.map((n) => n.pitch));
                    melodyHi = Math.max(...melody.map((n) => n.pitch));
                    nextNote = melody.findIndex((n) => n.start >= b);
                    if (nextNote < 0) nextNote = melody.length;
                }
                // the count-in: three, two, one, over the band's first bars
                const bi = Math.floor(b);
                if (bi !== Math.floor(lastBeat) && bi < tanda.intro) {
                    const left = tanda.intro - bi;
                    if (left <= 3) {
                        showBanner(left === 1 ? '¡Agitá!' : String(left - 1 || ''), '', left === 1 ? CHICHA.pink : CHICHA.cream, 0.4);
                        sfx(left === 1 ? 'tock' : 'tick');
                    }
                }
                // shakes from the sensor, each at the beat it peaked on
                const shakes = tomarSacudidas();
                if (modo === 'sensor') {
                    for (const s of shakes) {
                        const at = beatAt(s.t);
                        const golpe: TGolpe = s.fuerza < st.suave ? 'suave' : s.fuerza < st.fuerte ? 'media' : 'fuerte';
                        if (at !== null) shakeAt(golpe, at);
                    }
                }
                // presses: B soft, A medium, A+B or up hard
                const nowS = performance.now() / 1000;
                const press = (btn: 'a' | 'b' | 'up', name: 'fire' | 'dash' | 'up') => {
                    const at = actions.pressedAt(name) ?? nowS;
                    lastPress = t;
                    if (btn === 'up') return shakeAt('fuerte', beatAt(at) ?? b);
                    if (pending && pending.btn !== btn && at - pending.at < 0.09) {
                        const first = pending.at;
                        pending = null;
                        return shakeAt('fuerte', beatAt(first) ?? b);
                    }
                    if (pending) resolvePending();
                    pending = { golpe: btn === 'a' ? 'media' : 'suave', at, born: nowS, btn };
                };
                const resolvePending = () => {
                    if (!pending) return;
                    const p = pending;
                    pending = null;
                    shakeAt(p.golpe, beatAt(p.at) ?? b);
                };
                if (actions.justPressed('fire')) press('a', 'fire');
                if (actions.justPressed('dash')) press('b', 'dash');
                if (up) press('up', 'up');
                if (pending && nowS - pending.born > 0.09) resolvePending();
                updateCues(b, dt);
                // the end of the son (or a song that went round)
                if (!finished && (b >= tanda.beats - 2.2 || b < lastBeat - 1)) endTanda(true);
                else if (!finished && life <= 0) endTanda(false);
                lastBeat = b;
            }
        }

        signText.visible = state !== 'title';
        drawRings(b);
        updatePixelTexture(ringsTex);
        drawHud(b);
        drawOverlay();
    });
    let seenEnding = st.tandas >= 5;

    const drawOverlay = () => {
        const title = state === 'title';
        const list = state === 'tandas';
        const result = state === 'result' && stateTime > 0.6;
        const on = title || list || state === 'permiso' || state === 'calib' || result || paused;
        shade.visible = on;
        for (const s of [big, sub, info, prompt, prompt2]) s.visible = on;
        titleBits.forEach((s) => (s.visible = title));
        const storyOn = state === 'story';
        storyBits.forEach((s) => (s.visible = storyOn));
        resultStars.forEach((s, i) => {
            s.visible = result && !endless;
            s.texture = tex.star[i < stars ? 1 : 0]!;
            const pop = Math.max(0, 1 - (stateTime - 0.8 - i * 0.25) * 4);
            s.transform.scaleX = s.transform.scaleY = 2 + (i < stars ? pop : 0);
        });
        const blink = Math.floor(t * 2) % 2 === 0;
        const opts = paused ? pauseOptions() : title ? titleOptions() : list ? tandaOptions().map((o) => o.label) : [];
        const listOk = list ? tandaOptions().map((o) => o.ok) : [];
        menuStars.forEach((s) => (s.visible = false));
        (list ? centerLines : listLines).forEach((m) => (m.visible = false));
        (list ? listLines : centerLines).forEach((m, i) => {
            m.visible = on && i < opts.length;
            if (!m.visible) return;
            const sel = paused ? pauseSel : title ? titleSel : menuSel;
            m.text = (i === sel ? '▶ ' : '   ') + opts[i]!;
            tint(m, i === sel ? CHICHA.gold : list && !listOk[i] ? '#6a6080' : '#e8e0f8');
            m.transform.y = (title ? 166 : list ? 40 : 66) + i * (list ? 17 : 15);
            if (list && i < 5 && listOk[i])
                for (let k = 0; k < 3; k++) {
                    const s = menuStars[i * 3 + k]!;
                    s.visible = true;
                    s.texture = tex.star[k < (st.estrellas[i] ?? 0) ? 1 : 0]!;
                    s.transform.x = 270 + k * 12;
                    s.transform.y = m.transform.y - 1;
                }
        });
        if (storyOn) {
            const p = story[panel]!;
            storySays.text = p.text.slice(0, Math.floor(typed));
            storyMore.visible = typed >= p.text.length && blink;
            storyWho.text = NAMES[p.who];
            storyFace.texture = tex.faces[p.who][typed < p.text.length && Math.floor(t * 9) % 2 ? 1 : 0]!;
            tint(storyEdge, p.who === 'cande' ? '#ff8fb1' : p.who === 'eusebio' ? CHICHA.gold : CHICHA.mint);
            return;
        }
        if (!on) return;
        tint(shade, '#10081e', title ? 0.35 : state === 'calib' ? 0.55 : 0.75);
        big.transform.y = 26;
        sub.transform.y = 50;
        info.transform.y = 100;
        prompt.transform.y = 178;
        prompt2.transform.y = 196;
        if (title) {
            big.text = '';
            titleText.transform.y = 14 + Math.sin(t * 4.6) * 1.5;
            titleText.transform.rotation = Math.sin(t * 14.4) * 0.03;
            info.text = 'Agitá el pichel al son de la marimba';
            info.transform.y = 66;
            sub.text = 'Récord: ' + (st.record || '-') + '   ·   Tandas: ' + st.tandas + '/5';
            sub.transform.y = 84;
            prompt.text = '';
            prompt2.text = MOBILE ? 'A: jugar   ·   B: volver al menú' : 'Enter o clic: jugar   ·   Shift: menú';
            prompt2.transform.y = 200;
        } else if (list) {
            big.text = 'Jueves de Verbena';
            big.transform.y = 14;
            sub.text = '';
            info.text = '';
            prompt.text = '';
            prompt2.text = (MOBILE ? 'A: elegir   ·   B: volver' : 'Enter: elegir   ·   Shift: volver') + (modo === 'sensor' ? '   ·   agitando' : '   ·   con botones');
        } else if (paused) {
            big.text = 'Pausa';
            sub.text = '';
            info.text = '';
            prompt.text = '';
            prompt2.text = MOBILE ? 'A: aceptar  ·  START: seguir  ·  B: menú' : 'Enter: aceptar  ·  P: seguir  ·  Shift: menú';
        } else if (state === 'permiso') {
            big.text = 'Sensor de movimiento';
            sub.text =
                movimiento.estado === 'negado'
                    ? 'No se pudo usar el sensor. Si tu teléfono preguntó, permití "Movimiento y orientación". Tocá A para intentar otra vez.'
                    : movimiento.estado === 'sin-sensor'
                      ? 'Este navegador no da el sensor de movimiento (hace falta una dirección https). Vas a jugar con los botones.'
                      : 'Si tu teléfono pregunta, tocá "Permitir" para agitarlo de verdad.';
            info.text = '';
            prompt.text = '';
            prompt2.text = MOBILE ? 'B: jugar con los botones' : 'Shift: jugar con el teclado';
        } else if (state === 'calib') {
            big.text = calStep === 2 ? '¡Listo!' : 'Medir tu sacudida';
            sub.text =
                calStep === 0
                    ? 'Agitá el teléfono SUAVE, como para mezclar despacito (' + calSoft.length + ' de 3).'
                    : calStep === 1
                      ? 'Ahora agitalo FUERTE, con ganas (' + calHard.length + ' de 3).'
                      : 'Suave hasta ' + st.suave + ', fuerte desde ' + st.fuerte + '. La barra de fuerza te lo muestra mientras jugás.';
            info.text = '';
            prompt.text = '';
            prompt2.text = calStep === 2 ? '' : MOBILE ? 'B: saltar (usa la medida de siempre)' : 'Shift: saltar';
        } else if (result) {
            big.text = failed ? '¡Se fueron los clientes!' : endless ? '¡Ronda ' + (endlessRound + 1) + ' superada!' : '¡Tanda ' + (tandaIdx + 1) + ' lista!';
            tint(big, failed ? '#ff8a8a' : CHICHA.gold);
            sub.text = failed ? 'Mucha chicha regada. Don Eusebio te vuelve a tocar el son.' : endless ? 'El son va a ir más rápido.' : bebida.name + ' para todo el mercado.';
            sub.transform.y = 46;
            info.text =
                'Puntos: ' + score + (newRecord ? '   ¡récord!' : '') +
                '\nExactos ' + counts.exacto + '  ·  Bien ' + counts.bien + '  ·  Flojos ' + counts.flojo + '  ·  Fallos ' + counts.tarde +
                '\nPrecisión ' + Math.round(resultAcc * 100) + '%  ·  Combo ' + bestCombo + '  ·  Bolsas ' + bags;
            info.transform.y = 108;
            prompt.text = stateTime > 1.2 && blink ? (MOBILE ? 'A: ' : 'Enter: ') + (failed ? 'otra vez' : endless ? 'siguiente ronda' : tandaIdx < 4 ? 'siguiente tanda' : 'seguir') : '';
            prompt2.text = MOBILE ? 'B: elegir tanda' : 'Shift: elegir tanda';
        }
    };

    return createScene();
};
