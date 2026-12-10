// NACATAMALES AL VUELO: a shooting gallery at a Nicaraguan feria, original to this console. Doña
// Lencha put too much achiote in the pot and her nacatamales flew off on banana-leaf wings, with the
// quesillos, the vigorones, the rosquillas and one golden nacatamal. Aim by tilting the phone (or
// with the d-pad, the mouse or a finger on the screen) and knock them down with the feria's cork
// gun, ten to a round, from morning to the night of the Gritería.
import { createScene, createSprite, createText, getColor, useActions, useKeyboard, usePointer, useScene, useSound, useUpdate } from 'nacatamalon';
import type { TColor, TSprite, TText, TTexture } from 'nacatamalon';
import { bloom, usePostProcess } from 'nacatamalon/effects';
import { createPixelTexture } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { MOBILE, joystick } from '../layout';
import { MENU_PAD, SCREEN_H, SCREEN_W } from '../screen';
import {
    COLORS, FOODS, LOOKS, drawBit, drawBushes, drawCloud, drawCork, drawCounter, drawCrosshair, drawEmber, drawFar, drawFood, drawGlow, drawLeafBit, drawLencha, drawMini, drawPapel, drawRing, drawSky, drawSpark, drawTown,
} from '../arcade/vuelo-art';
import type { TFood, TMood } from '../arcade/vuelo-art';
import { SFX, decay, sound, sweep } from '../arcade/synth';
import { apunte, armar, centrar, desarmar, haySensor, sensor } from '../arcade/tilt';
import { arcadeStore } from '../arcade/store';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';
import { ALVUELO_THEME, composeSong } from '../music';

const W = SCREEN_W;
const TOP = -MENU_PAD;
const BOTTOM = 216 + MENU_PAD;
const HUD_H = 34;
/** The top of the counter: the food comes up from the bushes just above it. */
const GROUND = BOTTOM - HUD_H;
const PLAY_TOP = TOP + 14;
const PLAY_BOTTOM = GROUND - 30;
const PER_ROUND = 10;
const CORKS = 3;
const TAU = Math.PI * 2;
// test params: ?juego=alvuelo&ronda=9 starts at that round, &auto aims by itself
const QUERY = new URLSearchParams(location.search);
const FIRST_ROUND = Math.max(1, Math.floor(Number(QUERY.get('ronda')) || 1));
const AUTO = QUERY.has('auto');

/** Degrees of tilt from the middle to the edge, for each sensitivity. */
const SENS = [
    { name: 'Baja', k: 0.7 },
    { name: 'Media', k: 1 },
    { name: 'Alta', k: 1.45 },
];
const RANGE_X = 22;
const RANGE_Y = 15;

const LINES = {
    hit: ['¡Eso, chavalo!', '¡Tuanis!', '¡Bajado!', '¡Qué puntería!', '¡A la canasta!', '¡Ese va pa la Gritería!', '¡Bien tirado!'],
    miss: ['¡Ideay! ¡Se te voló!', '¡Ay, mi nacatamal!', '¡Apuntá bien, hombre!', '¡Se fue pa Masaya!', '¡Púchica, se escapó!'],
    dorado: ['¡El dorado! ¡Qué suerte la tuya!'],
    corks: ['¡Se acabaron los corchos!'],
};

const SOUNDS = {
    pop: () =>
        sound(
            { len: 0.07, freq: sweep(950, 260, 0.5), duty: 0.25, env: decay(1.6), vol: 0.2 },
            { len: 0.05, noise: () => 1, noiseTone: () => 0.75, env: decay(2.5), vol: 0.25 },
            { len: 0.09, freq: sweep(180, 70), wave: 'sine', env: decay(1.4), vol: 0.45 },
        ),
    paf: () =>
        sound(
            { len: 0.16, noise: () => 1, noiseTone: (t) => 0.55 - t * 0.4, env: decay(1.5), vol: 0.38 },
            { len: 0.14, freq: sweep(520, 110, 0.6), wave: 'tri', env: decay(1.2), vol: 0.35 },
        ),
    ding: () =>
        sound(
            { len: 0.09, freq: () => 1318, wave: 'sine', env: decay(1.2), vol: 0.25 },
            { len: 0.32, freq: (t) => (t < 0.25 ? 0 : 1760), wave: 'sine', env: (t) => (t < 0.25 ? 0 : Math.pow(1 - t, 1.2)), vol: 0.25 },
        ),
    whoosh: () => sound({ len: 0.32, noise: () => 1, noiseTone: (t) => 0.1 + Math.sin(t * Math.PI) * 0.35, env: (t) => Math.sin(t * Math.PI), vol: 0.22 }),
    escape: () => sound({ len: 0.55, freq: (t) => 520 + 1300 * Math.pow(t, 0.8) + Math.sin(t * 70) * 40, wave: 'sine', env: (t) => Math.min(1, t * 8) * (1 - t), vol: 0.22 }),
    plop: () => sound({ len: 0.12, freq: sweep(260, 90), wave: 'sine', env: decay(1.4), vol: 0.4 }, { len: 0.06, noise: () => 1, noiseTone: () => 0.2, env: decay(2), vol: 0.2 }),
    click: () => sound({ len: 0.04, freq: () => 1900, duty: 0.125, env: decay(3), vol: 0.12 }),
    golden: () =>
        sound(
            ...[0, 4, 7, 12, 16, 19, 24].map((k, i) => ({
                len: 0.05 * (i + 1) + 0.18,
                freq: (t: number) => (t * (0.05 * (i + 1) + 0.18) < 0.05 * i ? 0 : 1046 * Math.pow(2, k / 12)),
                wave: 'sine' as const,
                env: (t: number) => (t * (0.05 * (i + 1) + 0.18) < 0.05 * i ? 0 : Math.pow(1 - t, 0.8)),
                vol: 0.14,
            })),
        ),
    cohete: () => sound({ len: 0.5, noise: () => 1, noiseTone: (t) => 0.3 - t * 0.25, env: (t) => (t < 0.02 ? t / 0.02 : Math.pow(1 - t, 2)), vol: 0.16 }),
    blip: () => sound({ len: 0.05, freq: () => 880, duty: 0.25, env: decay(2), vol: 0.12 }),
    clear: SFX.clear,
    over: SFX.death,
};

type TState = 'title' | 'permiso' | 'story' | 'calib' | 'intro' | 'wave' | 'waveEnd' | 'tally' | 'over';
type TFlyer = {
    s: TSprite;
    glow: TSprite;
    kind: TFood;
    on: boolean;
    mode: 'fly' | 'hit' | 'fall' | 'escape';
    x: number;
    y: number;
    vx: number;
    vy: number;
    heading: number;
    turnT: number;
    t: number;
    life: number;
    slot: number;
    spin: number;
};
type TPart = { s: TSprite; on: boolean; x: number; y: number; vx: number; vy: number; g: number; drag: number; life: number; max: number; spin: number; color: string; a: number };
type TPop = { label: TText; on: boolean; life: number; x: number; y: number };
type TSlot = 'pending' | 'flying' | 'hit' | 'escaped';

export const AlVuelo = () => {
    usePostProcess(bloom({ threshold: 0.8, intensity: 0.7, radius: 7 }));
    useScreenLook();
    useScreenOffset(MENU_PAD);
    const actions = useActions();
    const keys = useKeyboard();
    const pointer = usePointer();
    const scene = useScene();
    const music = useBackgroundMusic(composeSong(ALVUELO_THEME, 23));
    const snd = Object.fromEntries(Object.entries(SOUNDS).map(([k, f]) => [k, useSound(f(), { volume: 0.9 })])) as Record<keyof typeof SOUNDS, ReturnType<typeof useSound>>;
    const sfx = (name: keyof typeof SOUNDS) => snd[name].play();

    // ---------- textures (all made here: they can't be made from an update) ----------
    const tx = (p: TPixels, key: string) => createPixelTexture(p, { key: 'av-' + key });
    const KINDS = Object.keys(FOODS) as TFood[];
    const tex = {
        food: Object.fromEntries(KINDS.map((k) => [k, [0, 1, 2].map((f) => tx(drawFood(k, f), k + f))])) as Record<TFood, TTexture[]>,
        sky: LOOKS.map((l, i) => tx(drawSky(l, W, SCREEN_H, i), 'sky' + i)),
        far: LOOKS.map((l, i) => tx(drawFar(l, W, 96), 'far' + i)),
        town: LOOKS.map((l, i) => tx(drawTown(l, W, 84), 'town' + i)),
        bushes: LOOKS.map((l, i) => tx(drawBushes(l, W, 30), 'bush' + i)),
        cloud: [false, true].map((n) => [1, 2].map((s) => tx(drawCloud(s * 7, n), `cloud${n}${s}`))),
        papel: [tx(drawPapel(W, 26, 3), 'papel0'), tx(drawPapel(W, 26, 8), 'papel1')],
        counter: tx(drawCounter(W, HUD_H), 'counter'),
        cross: tx(drawCrosshair(), 'cross'),
        ring: tx(drawRing(14), 'ring'),
        glow: tx(drawGlow(16), 'glow'),
        cork: tx(drawCork(), 'cork'),
        spark: tx(drawSpark(), 'spark'),
        bit: tx(drawBit(3, 2), 'bit'),
        crumb: tx(drawBit(2, 2), 'crumb'),
        leaf: tx(drawLeafBit(), 'leaf'),
        ember: tx(drawEmber(), 'ember'),
        mini: tx(drawMini(), 'mini'),
        lencha: Object.fromEntries((['feliz', 'habla', 'brava'] as TMood[]).map((m) => [m, [false, true].map((b) => tx(drawLencha(m, b), m + b))])) as Record<TMood, TTexture[]>,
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

    // ---------- the feria ----------
    const sky = createSprite({ texture: tex.sky[0]!, anchor: { x: 0, y: 0 }, transform: { y: TOP }, zIndex: -50 });
    const clouds = [0, 1, 2].map((i) => ({ s: createSprite({ texture: tex.cloud[0]![i % 2]!, zIndex: -46 }), x: i * 150 + 40, y: TOP + 26 + i * 17, v: 4 + i * 2.5 }));
    const far = createSprite({ texture: tex.far[0]!, anchor: { x: 0, y: 1 }, transform: { y: GROUND - 12 }, zIndex: -40 });
    const town = createSprite({ texture: tex.town[0]!, anchor: { x: 0, y: 1 }, transform: { y: GROUND - 6 }, zIndex: -30 });
    const papel = [
        createSprite({ texture: tex.papel[0]!, anchor: { x: 0, y: 0 }, transform: { y: TOP - 2 }, zIndex: -20 }),
        createSprite({ texture: tex.papel[1]!, anchor: { x: 0, y: 0 }, transform: { x: -30, y: TOP + 16, scaleX: 1, scaleY: 1 }, zIndex: -21 }),
    ];
    const bushes = createSprite({ texture: tex.bushes[0]!, anchor: { x: 0, y: 1 }, transform: { y: GROUND + 2 }, zIndex: 20 });
    createSprite({ texture: tex.counter, anchor: { x: 0, y: 0 }, transform: { y: GROUND }, zIndex: 30 });
    let lookIndex = -1;
    const setLook = (i: number) => {
        if (i === lookIndex) return;
        lookIndex = i;
        sky.texture = tex.sky[i]!;
        far.texture = tex.far[i]!;
        town.texture = tex.town[i]!;
        bushes.texture = tex.bushes[i]!;
        clouds.forEach((c, k) => (c.s.texture = tex.cloud[LOOKS[i]!.night ? 1 : 0]![k % 2]!));
        papel.forEach((p) => tint(p, '#ffffff', LOOKS[i]!.night ? 0.7 : 1));
    };

    // ---------- the flyers ----------
    const flyers: TFlyer[] = Array.from({ length: 3 }, () => ({
        s: createSprite({ texture: tex.food.nacatamal[0]!, zIndex: 10, visible: false }),
        glow: createSprite({ texture: tex.glow, blend: 'additive', zIndex: 9, visible: false, transform: { scaleX: 1.8, scaleY: 1.8 } }),
        kind: 'nacatamal' as TFood,
        on: false,
        mode: 'fly' as const,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        heading: 0,
        turnT: 0,
        t: 0,
        life: 0,
        slot: 0,
        spin: 0,
    }));

    // ---------- effects ----------
    const parts: TPart[] = Array.from({ length: 180 }, () => ({
        s: createSprite({ texture: tex.bit, zIndex: 12, visible: false }),
        on: false, x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 0, max: 1, spin: 0, color: '#ffffff', a: 1,
    }));
    const part = (texture: TTexture, x: number, y: number, vx: number, vy: number, o: { g?: number; drag?: number; life?: number; color?: string; add?: boolean; z?: number; spin?: number; scale?: number } = {}) => {
        const p = parts.find((q) => !q.on);
        if (!p) return;
        Object.assign(p, { on: true, x, y, vx, vy, g: o.g ?? 0, drag: o.drag ?? 0, life: o.life ?? 0.8, max: o.life ?? 0.8, spin: o.spin ?? 0, color: o.color ?? '#ffffff', a: 1 });
        p.s.texture = texture;
        p.s.blend = o.add ? 'additive' : 'alpha';
        p.s.zIndex = o.z ?? 12;
        p.s.transform.rotation = Math.random() * TAU;
        p.s.transform.scaleX = p.s.transform.scaleY = o.scale ?? 1;
        p.s.visible = true;
        tint(p.s, p.color);
    };
    const CONFETTI = [COLORS.pink, COLORS.gold, COLORS.mint, COLORS.sky, COLORS.violet, '#ff8a4c', '#ffffff'];
    const burst = (x: number, y: number, kind: TFood) => {
        for (let i = 0; i < 26; i++) {
            const a = rnd(0, TAU);
            const v = rnd(50, 170);
            part(tex.bit, x, y, Math.cos(a) * v, Math.sin(a) * v - 40, { g: 220, drag: 1.6, life: rnd(0.7, 1.3), color: pick(CONFETTI), spin: rnd(-12, 12) });
        }
        for (let i = 0; i < 7; i++) {
            const a = rnd(0, TAU);
            part(tex.leaf, x, y, Math.cos(a) * rnd(40, 110), Math.sin(a) * rnd(40, 110) - 30, { g: 260, drag: 1, life: 1, spin: rnd(-8, 8), color: kind === 'dorado' ? '#ffe27a' : '#ffffff' });
        }
        const crumb = kind === 'rosquilla' ? '#e8a848' : kind === 'quesillo' ? '#fff6dc' : kind === 'vigoron' ? '#c9ec8c' : '#f5b53d';
        for (let i = 0; i < 8; i++) part(tex.crumb, x, y, rnd(-70, 70), rnd(-110, -20), { g: 320, life: 0.9, color: crumb });
        for (let i = 0; i < 6; i++) {
            const a = (i / 6) * TAU;
            part(tex.spark, x, y, Math.cos(a) * 90, Math.sin(a) * 90, { drag: 5, life: 0.45, add: true, color: kind === 'dorado' ? COLORS.gold : '#fff4d0', z: 13 });
        }
    };
    const rings: { s: TSprite; on: boolean; life: number; max: number; size: number }[] = Array.from({ length: 6 }, () => ({ s: createSprite({ texture: tex.ring, blend: 'additive', zIndex: 14, visible: false }), on: false, life: 0, max: 0.3, size: 1 }));
    const ring = (x: number, y: number, size: number, color: string, life = 0.3) => {
        const r = rings.find((q) => !q.on);
        if (!r) return;
        Object.assign(r, { on: true, life, max: life, size });
        r.s.transform.x = x;
        r.s.transform.y = y;
        r.s.visible = true;
        tint(r.s, color);
    };
    const pops: TPop[] = Array.from({ length: 8 }, () => ({ label: createText({ text: '', anchor: { x: 0.5, y: 0.5 }, tint: '#ffffff', zIndex: 60, visible: false }), on: false, life: 0, x: 0, y: 0 }));
    const pop = (x: number, y: number, text: string, color: string) => {
        const p = pops.find((q) => !q.on);
        if (!p) return;
        Object.assign(p, { on: true, life: 1, x, y });
        p.label.text = text;
        tint(p.label, color);
        p.label.visible = true;
    };
    const flash = createSprite({ width: W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(255,255,255,0)', zIndex: 70 });
    let flashT = 0;
    let shake = 0;
    // the cork flying from the gun to the aim
    const shot = { s: createSprite({ texture: tex.cork, zIndex: 48, visible: false }), t: 1, x0: 0, y0: 0, x1: 0, y1: 0 };

    // ---------- the aim ----------
    const crossGlow = createSprite({ texture: tex.glow, blend: 'additive', zIndex: 49, tint: 'rgba(255,255,255,0.35)', transform: { scaleX: 1.2, scaleY: 1.2 } });
    const cross = createSprite({ texture: tex.cross, zIndex: 50 });
    let aimX = W / 2;
    let aimY = (PLAY_TOP + PLAY_BOTTOM) / 2;
    let kick = 0;
    // auto-fire: how long the aim has rested on a target, and the wait after a shot
    let lockT = 0;
    let autoWait = 0;
    let modo: 'tilt' | 'manual' = 'manual';
    let lastMouse = { x: -1, y: -1 };

    // ---------- HUD ----------
    const hudY = GROUND + 9;
    const roundBox = createSprite({ width: 32, height: 18, anchor: { x: 0, y: 0 }, transform: { x: 3, y: hudY + 1 }, tint: '#2a1810', zIndex: 40 });
    const roundText = createText({ text: 'R1', anchor: { x: 0.5, y: 0 }, transform: { x: 19, y: hudY + 6 }, tint: COLORS.gold, zIndex: 41 });
    const corkIcons = [0, 1, 2].map((i) => createSprite({ texture: tex.cork, transform: { x: 44 + i * 11, y: hudY + 10, scaleX: 1.4, scaleY: 1.4 }, zIndex: 41 }));
    const autoLabel = createText({ text: 'auto', anchor: { x: 0.5, y: 0 }, transform: { x: 55, y: hudY - 6 }, tint: COLORS.mint, zIndex: 41, font: 'nacatamalon:thin', visible: false });
    const SLOT_X = 82;
    const slotBox = createSprite({ width: PER_ROUND * 13 + 6, height: 18, anchor: { x: 0, y: 0 }, transform: { x: SLOT_X - 4, y: hudY + 1 }, tint: '#2a1810', zIndex: 40 });
    const slotIcons = Array.from({ length: PER_ROUND }, (_, i) => createSprite({ texture: tex.mini, anchor: { x: 0, y: 0 }, transform: { x: SLOT_X + i * 13, y: hudY + 5 }, zIndex: 41 }));
    // the goal: how many of the ten must end in the basket
    const needMark = createSprite({ width: 2, height: 22, anchor: { x: 0.5, y: 0 }, transform: { x: 0, y: hudY - 1 }, tint: COLORS.pink, zIndex: 42 });
    const scoreText = createText({ text: '0', anchor: { x: 1, y: 0 }, transform: { x: W - 40, y: hudY + 1 }, tint: '#ffffff', zIndex: 41 });
    const bestText = createText({ text: '', anchor: { x: 1, y: 0 }, transform: { x: W - 40, y: hudY + 13 }, tint: '#f0c8a0', zIndex: 41, font: 'nacatamalon:thin' });
    const face = createSprite({ texture: tex.lencha.habla[0]!, transform: { x: W - 19, y: GROUND + 14 }, zIndex: 43 });
    const faceBack = createSprite({ width: 32, height: 30, transform: { x: W - 19, y: GROUND + 16 }, tint: '#3a2318', zIndex: 42 });
    // the speech bubble
    const bubbleEdge = createSprite({ width: 10, height: 18, anchor: { x: 1, y: 1 }, transform: { x: W - 30, y: GROUND - 3 }, tint: COLORS.ink, zIndex: 44, visible: false });
    const bubble = createSprite({ width: 8, height: 16, anchor: { x: 1, y: 1 }, transform: { x: W - 31, y: GROUND - 4 }, tint: COLORS.cream, zIndex: 45, visible: false });
    const bubbleTail = createSprite({ width: 5, height: 5, transform: { x: W - 33, y: GROUND - 1, rotation: Math.PI / 4 }, tint: COLORS.cream, zIndex: 45, visible: false });
    const bubbleText = createText({ text: '', anchor: { x: 1, y: 0.5 }, transform: { x: W - 36, y: GROUND - 12 }, tint: COLORS.ink, zIndex: 46, font: 'nacatamalon:thin', visible: false });
    let mood: TMood = 'habla';
    let sayT = 0;
    const say = (text: string, m: TMood, time = 1.8) => {
        mood = m;
        sayT = time;
        bubbleText.text = text;
    };

    // ---------- overlays: banners, title, story, pause ----------
    const banner = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: (PLAY_TOP + PLAY_BOTTOM) / 2 - 12 }, tint: '#ffffff', zIndex: 66, visible: false });
    const bannerShadow = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2 + 2, y: (PLAY_TOP + PLAY_BOTTOM) / 2 - 10 }, tint: COLORS.ink, zIndex: 65, visible: false });
    const banner2 = createText({ text: '', anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: (PLAY_TOP + PLAY_BOTTOM) / 2 + 8 }, tint: COLORS.cream, zIndex: 66, visible: false });
    const banner2Shadow = createText({ text: '', anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2 + 1, y: (PLAY_TOP + PLAY_BOTTOM) / 2 + 9 }, tint: COLORS.ink, zIndex: 65, visible: false });
    let bannerT = 0;
    const showBanner = (a: string, b: string, color: string, time = 1.6) => {
        banner.text = bannerShadow.text = a;
        banner2.text = banner2Shadow.text = b;
        tint(banner, color);
        bannerT = time;
    };

    const shade = createSprite({ width: W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(16,8,28,0.6)', zIndex: 80, visible: false });
    const big = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 30 }, tint: COLORS.gold, zIndex: 84 });
    const sub = createText({ text: '', style: { maxWidth: 330, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 58 }, tint: COLORS.cream, zIndex: 84, font: 'nacatamalon:thin' });
    const info = createText({ text: '', style: { maxWidth: 330, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 100 }, tint: '#ffd9a0', zIndex: 84, font: 'nacatamalon:thin' });
    const prompt = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 176 }, tint: '#ffffff', zIndex: 84 });
    const prompt2 = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 194 }, tint: '#c8b8e8', zIndex: 84, font: 'nacatamalon:thin' });
    const menuLines = Array.from({ length: 8 }, (_, i) => createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 74 + i * 15 }, tint: '#ffffff', zIndex: 84, visible: false }));

    // the title
    const titleShadow = createText({ text: 'NACATAMALES', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 + 2, y: 18 }, tint: '#7a1f4a', zIndex: 91 });
    const titleText = createText({ text: 'NACATAMALES', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 16 }, tint: COLORS.gold, zIndex: 92 });
    const titleSub = createText({ text: 'a l   v u e l o', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 46 }, tint: COLORS.mint, zIndex: 92 });
    const titleFood = createSprite({ texture: tex.food.nacatamal[0]!, transform: { x: 44, y: 120, scaleX: 2, scaleY: 2 }, zIndex: 92 });
    const titleGlow = createSprite({ texture: tex.glow, blend: 'additive', tint: 'rgba(255,210,63,0.35)', transform: { x: 44, y: 120, scaleX: 3.5, scaleY: 3.5 }, zIndex: 91 });
    const titleFood2 = createSprite({ texture: tex.food.rosquilla[0]!, transform: { x: 346, y: 104, scaleX: 1.4, scaleY: 1.4 }, zIndex: 92 });
    const titleFood3 = createSprite({ texture: tex.food.quesillo[0]!, transform: { x: 344, y: 150, scaleX: 1.4, scaleY: 1.4 }, zIndex: 92 });
    const titleBits = [titleShadow, titleText, titleSub, titleFood, titleGlow, titleFood2, titleFood3];

    // the story box
    const storyBox = createSprite({ width: W - 16, height: 64, anchor: { x: 0, y: 0 }, transform: { x: 8, y: GROUND - 70 }, tint: 'rgba(26,16,36,0.92)', zIndex: 85, visible: false });
    const storyEdge = createSprite({ width: W - 16, height: 2, anchor: { x: 0, y: 0 }, transform: { x: 8, y: GROUND - 70 }, tint: COLORS.pink, zIndex: 86, visible: false });
    const storyFace = createSprite({ texture: tex.lencha.habla[0]!, transform: { x: 44, y: GROUND - 100, scaleX: 2, scaleY: 2 }, zIndex: 86, visible: false });
    const storyWho = createText({ text: 'Doña Lencha', transform: { x: 18, y: GROUND - 62 }, tint: COLORS.pink, zIndex: 86, visible: false });
    const storySays = createText({ text: '', style: { maxWidth: W - 40 }, transform: { x: 18, y: GROUND - 48 }, tint: COLORS.cream, zIndex: 86, font: 'nacatamalon:thin', visible: false });
    const storyMore = createText({ text: '▼', transform: { x: W - 22, y: GROUND - 18 }, tint: COLORS.mint, zIndex: 86, font: 'nacatamalon:thin', visible: false });
    const storyBits = [storyBox, storyEdge, storyFace, storyWho, storySays, storyMore];

    // the calibration target
    const calibRing = createSprite({ texture: tex.ring, transform: { x: W / 2, y: (PLAY_TOP + PLAY_BOTTOM) / 2, scaleX: 1.4, scaleY: 1.4 }, tint: COLORS.mint, zIndex: 47, visible: false });

    // ---------- fireworks, for the night of the Gritería ----------
    let rocketT = 1;
    const firework = () => {
        const x = rnd(30, W - 30);
        const y = rnd(PLAY_TOP + 10, PLAY_TOP + 70);
        const c = pick(CONFETTI);
        const n = 28;
        for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + rnd(-0.05, 0.05);
            const v = rnd(55, 75);
            part(tex.ember, x, y, Math.cos(a) * v, Math.sin(a) * v, { g: 40, drag: 1.4, life: rnd(1, 1.5), add: true, color: c, z: -44 });
        }
        part(tex.glow, x, y, 0, 0, { life: 0.35, add: true, color: c, z: -44, scale: 2.5 });
        sfx('cohete');
    };

    // ---------- the game ----------
    const st = arcadeStore.state;
    let state: TState = 'title';
    let stateTime = 0;
    let t = 0;
    let paused = false;
    let pauseSel = 0;
    let titleSel = 0;
    let round = 1;
    let score = 0;
    let corks = CORKS;
    let slots: TSlot[] = [];
    let nextSlot = 0;
    let waveDone = 0;
    let corksOutT = -1;
    let afterCalib: 'intro' | 'pause' = 'intro';
    let calibFrom: TState = 'intro';
    let waveFirst = 0;
    let panel = 0;
    let typed = 0;

    const need = () => Math.min(9, 5 + Math.floor((round - 1) / 2));
    const lookFor = (r: number) => Math.floor((r - 1) / 2) % LOOKS.length;
    const speedFor = () => Math.min(230, 74 + round * 8);
    const flyTimeFor = () => Math.max(3.4, 7 - round * 0.3);
    const kindFor = (): TFood => {
        if (round >= 5 && Math.random() < 0.08) return 'dorado';
        const pool: TFood[] = ['nacatamal', 'nacatamal'];
        if (round >= 2) pool.push('quesillo');
        if (round >= 3) pool.push('vigoron');
        if (round >= 4) pool.push('rosquilla', 'rosquilla');
        return pick(pool);
    };

    const storyPanels = () => [
        '¡Ay, Dios mío! Le eché demasiado achiote a la olla y los nacatamales me salieron volando, con todo y hoja.',
        'Y no solo ellos: quesillos, vigorones, rosquillas... ¡y dicen que anda uno dorado! Los necesito para repartir en la Gritería.',
        'Agarrá la escopeta de corcho del chinamo. Cada uno que bajés cae derechito en la canasta. ' +
            (modo === 'tilt'
                ? 'Inclina el teléfono para apuntar y tocá A para disparar.'
                : MOBILE
                  ? 'Apuntá con la cruceta o tocando la pantalla, y disparás con A.'
                  : 'Apuntá con el ratón y hacé clic, o con las flechas y Espacio.'),
    ];

    const saveRecord = () => {
        if (score > st.alvuelo || round - 1 > st.alvueloRonda)
            arcadeStore.set((s) => {
                s.alvuelo = Math.max(s.alvuelo, score);
                s.alvueloRonda = Math.max(s.alvueloRonda, round - 1);
            });
    };
    const clearFlyers = () => {
        for (const f of flyers) {
            f.on = false;
            f.s.visible = f.glow.visible = false;
        }
    };
    const newGame = () => {
        round = FIRST_ROUND;
        score = 0;
        clearFlyers();
    };
    const startRound = () => {
        slots = Array.from({ length: PER_ROUND }, () => 'pending' as TSlot);
        nextSlot = 0;
        setLook(lookFor(round));
        state = 'intro';
        stateTime = 0;
        showBanner('Ronda ' + round, LOOKS[lookFor(round)]!.name + '  ·  bajá ' + need() + ' de ' + PER_ROUND, COLORS.gold, 1.9);
        say(round === 1 ? '¡Ahí vienen!' : round === 3 ? 'Ojo, los vigorones zigzaguean.' : round === 4 ? 'Las rosquillas son ligeritas.' : round === 5 ? 'Si ves uno dorado, ¡no lo dejés ir!' : lookFor(round) === 4 && round % 2 === 1 ? '¡Ya es la Gritería!' : '¡Otra tanda!', 'habla', 1.9);
    };
    const launch = (f: TFlyer, slot: number, delay: number) => {
        f.kind = kindFor();
        f.on = true;
        f.mode = 'fly';
        f.slot = slot;
        f.x = rnd(50, W - 50);
        f.y = GROUND + 6;
        const sp = speedFor() * FOODS[f.kind].speed;
        f.heading = -Math.PI / 2 + rnd(-0.7, 0.7);
        f.vx = Math.cos(f.heading) * sp;
        f.vy = -sp * 1.2;
        f.turnT = rnd(0.4, 0.8);
        f.t = -delay;
        f.life = flyTimeFor() + delay;
        f.spin = 0;
        f.s.visible = false;
        f.s.transform.rotation = 0;
        slots[slot] = 'flying';
    };
    const startWave = () => {
        const left = PER_ROUND - nextSlot;
        const n = Math.min(left, round <= 2 ? 1 : 2);
        waveFirst = nextSlot;
        for (let i = 0; i < n; i++) launch(flyers[i]!, nextSlot++, i * 0.45);
        corks = CORKS;
        waveDone = 0;
        corksOutT = -1;
        state = 'wave';
        stateTime = 0;
    };
    const escapeAll = () => {
        for (const f of flyers) if (f.on && f.mode === 'fly') toEscape(f);
    };
    const toEscape = (f: TFlyer) => {
        f.mode = 'escape';
        f.t = 0;
        sfx('escape');
    };

    const shoot = () => {
        if (corks <= 0) {
            sfx('click');
            return;
        }
        corks--;
        sfx('pop');
        kick = 1;
        shot.t = 0;
        shot.x0 = W / 2 + (aimX - W / 2) * 0.25;
        shot.y0 = GROUND + 8;
        shot.x1 = aimX;
        shot.y1 = aimY;
        ring(aimX, aimY, 0.6, '#ffffff', 0.18);
        // the nearest flyer under the aim (a little forgiving: the hand that tilts is never still)
        let best: TFlyer | null = null;
        let bestD = Infinity;
        for (const f of flyers) {
            if (!f.on || f.mode !== 'fly' || f.t < 0) continue;
            const d = Math.hypot(f.x - aimX, f.y - aimY);
            if (d < FOODS[f.kind].radius + (modo === 'tilt' ? 7 : 4) && d < bestD) {
                best = f;
                bestD = d;
            }
        }
        if (best) hit(best);
        else {
            for (let i = 0; i < 5; i++) part(tex.crumb, aimX, aimY, rnd(-40, 40), rnd(-40, 10), { g: 200, life: 0.4, color: '#d9a865' });
            if (corks === 0 && flyers.some((f) => f.on && f.mode === 'fly')) corksOutT = 0.35;
        }
    };
    const hit = (f: TFlyer) => {
        f.mode = 'hit';
        f.t = 0;
        f.vx = 0;
        f.vy = 0;
        const pts = Math.round((FOODS[f.kind].points * (1 + (round - 1) * 0.15)) / 10) * 10;
        score += pts;
        sfx('paf');
        if (f.kind === 'dorado') {
            sfx('golden');
            flashT = 0.5;
            say(pick(LINES.dorado), 'feliz', 1.6);
        } else {
            sfx('ding');
            say(pick(LINES.hit), 'feliz', 1.1);
        }
        burst(f.x, f.y, f.kind);
        ring(f.x, f.y, 1.4, f.kind === 'dorado' ? COLORS.gold : COLORS.pink, 0.35);
        pop(f.x, f.y - 16, '+' + pts, f.kind === 'dorado' ? COLORS.gold : '#ffffff');
        shake = 0.18;
        slots[f.slot] = 'hit';
        if (corks === 0 && flyers.some((q) => q.on && q.mode === 'fly')) corksOutT = 0.35;
    };

    const updateFlyers = (dt: number) => {
        for (const f of flyers) {
            if (!f.on) continue;
            const info = FOODS[f.kind];
            f.t += dt;
            if (f.t < 0) continue;
            if (!f.s.visible) {
                f.s.visible = true;
                sfx('whoosh');
            }
            const sp = speedFor() * info.speed;
            if (f.mode === 'fly') {
                f.turnT -= dt;
                if (f.turnT <= 0) {
                    // a new heading, mostly sideways and up, now and then a dive
                    f.heading = Math.random() < 0.25 ? rnd(0.3, Math.PI - 0.3) : rnd(-Math.PI + 0.2, -0.2);
                    f.turnT = rnd(0.5, 1.3) / info.turn;
                }
                const k = Math.min(1, dt * (2.2 + info.turn));
                f.vx += (Math.cos(f.heading) * sp - f.vx) * k;
                f.vy += (Math.sin(f.heading) * sp - f.vy) * k;
                f.x += f.vx * dt;
                f.y += f.vy * dt + Math.sin(f.t * 7 + f.slot) * dt * 26;
                if (f.x < 18) { f.x = 18; f.vx = Math.abs(f.vx); f.heading = Math.PI - f.heading; }
                if (f.x > W - 18) { f.x = W - 18; f.vx = -Math.abs(f.vx); f.heading = Math.PI - f.heading; }
                if (f.y < PLAY_TOP + 6) { f.y = PLAY_TOP + 6; f.vy = Math.abs(f.vy); f.heading = -f.heading; }
                if (f.y > PLAY_BOTTOM && f.t > 0.8) { f.y = PLAY_BOTTOM; f.vy = -Math.abs(f.vy); f.heading = -Math.abs(f.heading); }
                if (f.t > f.life) toEscape(f);
                f.s.texture = tex.food[f.kind][[0, 1, 2, 1][Math.floor(f.t * (10 + info.turn * 3)) % 4]!]!;
                f.s.transform.rotation = Math.max(-0.35, Math.min(0.35, f.vx / 400));
                f.s.transform.scaleX = f.vx < -10 ? -1 : f.vx > 10 ? 1 : f.s.transform.scaleX || 1;
                f.s.transform.scaleY = 1;
                tint(f.s, '#ffffff');
            } else if (f.mode === 'escape') {
                f.vy += (-300 - f.vy) * Math.min(1, dt * 4);
                f.vx *= 1 - dt * 2;
                f.x += f.vx * dt;
                f.y += f.vy * dt;
                f.s.texture = tex.food[f.kind][[0, 1, 2, 1][Math.floor(f.t * 22) % 4]!]!;
                if (f.y < TOP - 30) {
                    f.on = false;
                    slots[f.slot] = 'escaped';
                    waveDone++;
                }
            } else if (f.mode === 'hit') {
                // frozen for a beat, flashing white
                tint(f.s, Math.floor(f.t * 20) % 2 ? '#ffffff' : '#ffb0c8');
                f.s.transform.scaleX = Math.sign(f.s.transform.scaleX || 1) * (1 + Math.sin(Math.min(1, f.t / 0.3) * Math.PI) * 0.35);
                f.s.transform.scaleY = Math.abs(f.s.transform.scaleX);
                if (f.t > 0.32) {
                    f.mode = 'fall';
                    f.t = 0;
                    f.vy = -70;
                    f.vx = rnd(-30, 30);
                    f.spin = rnd(-9, 9);
                    tint(f.s, '#ffffff');
                    f.s.transform.scaleY = 1;
                    f.s.transform.scaleX = Math.sign(f.s.transform.scaleX || 1);
                }
            } else {
                f.vy += 520 * dt;
                f.x += f.vx * dt;
                f.y += f.vy * dt;
                f.s.transform.rotation += f.spin * dt;
                f.s.texture = tex.food[f.kind][2]!;
                if (f.y > GROUND + 14) {
                    f.on = false;
                    sfx('plop');
                    waveDone++;
                    for (let i = 0; i < 4; i++) part(tex.leaf, f.x, GROUND - 4, rnd(-40, 40), rnd(-80, -30), { g: 260, life: 0.6, z: 21 });
                }
            }
            f.s.transform.x = f.x;
            f.s.transform.y = f.y;
            f.s.visible = f.on;
            f.glow.visible = f.on && f.kind === 'dorado';
            if (f.glow.visible) {
                f.glow.transform.x = f.x;
                f.glow.transform.y = f.y;
                tint(f.glow, COLORS.gold, 0.45 + Math.sin(t * 10) * 0.15);
                if (Math.random() < dt * 12) part(tex.spark, f.x + rnd(-12, 12), f.y + rnd(-10, 10), 0, rnd(-10, 10), { life: 0.4, add: true, color: COLORS.gold, scale: 0.6 });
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
            p.y -= dt * 26;
            p.label.transform.x = p.x;
            p.label.transform.y = p.y;
            p.label.tint.a = Math.min(1, p.life * 2.5);
            if (p.life <= 0) {
                p.on = false;
                p.label.visible = false;
            }
        }
        if (shot.t < 1) {
            shot.t = Math.min(1, shot.t + dt / 0.08);
            const k = shot.t;
            shot.s.visible = shot.t < 1;
            shot.s.transform.x = shot.x0 + (shot.x1 - shot.x0) * k;
            shot.s.transform.y = shot.y0 + (shot.y1 - shot.y0) * k - Math.sin(k * Math.PI) * 10;
            shot.s.transform.scaleX = shot.s.transform.scaleY = 2.2 - k * 1.6;
        }
        flashT = Math.max(0, flashT - dt);
        flash.tint.a = flashT * 1.2;
        shake = Math.max(0, shake - dt);
    };

    const updateScenery = (dt: number) => {
        for (const c of clouds) {
            c.x += c.v * dt;
            if (c.x > W + 40) c.x = -40;
            c.s.transform.x = c.x;
            c.s.transform.y = c.y;
        }
        const sx = shake > 0 ? Math.sin(t * 90) * shake * 10 : 0;
        papel[0]!.transform.y = TOP - 2 + Math.sin(t * 1.3) * 1.2;
        papel[1]!.transform.y = TOP + 16 + Math.sin(t * 1.1 + 1) * 1.5;
        papel[0]!.transform.x = sx * 0.5;
        papel[1]!.transform.x = -30 + sx * 0.5;
        far.transform.x = sx * 0.2;
        town.transform.x = sx * 0.4;
        bushes.transform.x = sx;
        if (LOOKS[lookIndex]?.night) {
            rocketT -= dt;
            if (rocketT <= 0) {
                rocketT = rnd(0.7, 2.2);
                firework();
            }
        }
    };

    // where the aim goes, from the tilt, the d-pad, the stick, the mouse or a finger
    const insideScreen = (p: { worldX: number; worldY: number }) => p.worldX >= 0 && p.worldX <= W && p.worldY >= TOP && p.worldY <= BOTTOM;
    const updateAim = (dt: number) => {
        const midY = (PLAY_TOP + PLAY_BOTTOM) / 2;
        if (modo === 'tilt' && sensor.estado === 'listo') {
            const k = SENS[st.vueloSens]?.k ?? 1;
            const a = apunte(RANGE_X / k, RANGE_Y / k, !!st.vueloInv);
            const tx2 = W / 2 + a.x * (W / 2 - 12);
            const ty2 = midY + a.y * ((PLAY_BOTTOM - PLAY_TOP) / 2 + 10);
            const s = Math.min(1, dt * 16);
            aimX += (tx2 - aimX) * s;
            aimY += (ty2 - aimY) * s;
        }
        // the d-pad and the stick always nudge it (and are the whole aim without the sensor)
        let mx = (actions.isDown('right') ? 1 : 0) - (actions.isDown('left') ? 1 : 0);
        let my = (actions.isDown('down') ? 1 : 0) - (actions.isDown('up') ? 1 : 0);
        if (joystick.active && Math.hypot(joystick.x, joystick.y) > 0.15) {
            mx = joystick.x;
            my = joystick.y;
        }
        if (modo === 'manual' || mx || my) {
            const v = 210;
            aimX += mx * v * dt;
            aimY += my * v * dt;
        }
        const p = pointer.position();
        if (p && modo === 'manual' && insideScreen(p)) {
            const moved = p.screenX !== lastMouse.x || p.screenY !== lastMouse.y;
            lastMouse = { x: p.screenX, y: p.screenY };
            if (moved || pointer.justPressed()) {
                aimX = p.worldX;
                aimY = p.worldY;
            }
        }
        if (AUTO) {
            const f = flyers.find((q) => q.on && q.mode === 'fly' && q.t > 0.4);
            if (f) {
                aimX += (f.x - aimX) * Math.min(1, dt * 12);
                aimY += (f.y - aimY) * Math.min(1, dt * 12);
            }
        }
        aimX = Math.max(6, Math.min(W - 6, aimX));
        aimY = Math.max(PLAY_TOP - 8, Math.min(GROUND - 6, aimY));
    };
    const onTarget = () => flyers.some((f) => f.on && f.mode === 'fly' && f.t >= 0 && Math.hypot(f.x - aimX, f.y - aimY) < FOODS[f.kind].radius + (modo === 'tilt' ? 7 : 4));
    const drawAim = (dt: number, on: boolean) => {
        kick = Math.max(0, kick - dt * 6);
        const locked = onTarget();
        cross.visible = crossGlow.visible = on;
        cross.transform.x = crossGlow.transform.x = aimX;
        cross.transform.y = crossGlow.transform.y = aimY;
        const s = 1 + kick * 0.5 - (locked ? 0.12 : 0);
        cross.transform.scaleX = cross.transform.scaleY = s;
        cross.transform.rotation = locked ? t * 3 : kick * 0.6;
        tint(cross, locked ? COLORS.pink : '#ffffff');
        tint(crossGlow, locked ? COLORS.pink : '#ffffff', locked ? 0.55 : 0.25);
    };

    const drawHud = () => {
        const hudOn = state !== 'title' && state !== 'permiso';
        for (const s of [roundBox, roundText, slotBox, needMark, scoreText, bestText, face, faceBack, ...corkIcons, ...slotIcons]) s.visible = hudOn;
        autoLabel.visible = hudOn && !!st.vueloAuto;
        roundText.text = 'R' + round;
        corkIcons.forEach((c, i) => tint(c, '#ffffff', i < corks ? 1 : 0.22));
        slotIcons.forEach((s, i) => {
            const v = slots[i] ?? 'pending';
            if (v === 'hit') tint(s, '#ffffff');
            else if (v === 'escaped') tint(s, '#7a2a3a', 0.9);
            else if (v === 'flying') tint(s, '#ffe27a', 0.35 + Math.abs(Math.sin(t * 5)) * 0.45);
            else tint(s, '#2a1a14', 0.8);
        });
        needMark.transform.x = SLOT_X + need() * 13 - 2;
        scoreText.text = String(score);
        bestText.text = 'récord ' + Math.max(st.alvuelo, score);
        const talking = sayT > 0;
        face.texture = tex.lencha[talking ? mood : 'habla'][Math.floor(t * 1.2) % 5 === 0 && t % 0.83 < 0.12 ? 1 : 0]!;
        face.transform.y = GROUND + 14 + (talking && mood === 'feliz' ? -Math.abs(Math.sin(t * 12)) * 2 : 0);
        for (const s of [bubble, bubbleEdge, bubbleTail, bubbleText]) s.visible = talking;
        if (talking) {
            const w = bubbleText.text.length * 7.2 + 10;
            bubble.width = w;
            bubbleEdge.width = w + 2;
            bubble.height = 14;
            bubbleEdge.height = 16;
        }
    };

    const titleOptions = () => (MOBILE ? ['Inclinando el teléfono', 'Con cruceta o toque'] : ['Jugar']);
    const pauseOptions = () => {
        const o: string[] = ['Seguir'];
        if (modo === 'tilt') o.push('Recalibrar el centro');
        if (MOBILE && haySensor()) o.push('Apuntar con: ' + (modo === 'tilt' ? 'inclinación' : 'cruceta y toque'));
        o.push('Disparo automático: ' + (st.vueloAuto ? 'sí' : 'no'));
        if (modo === 'tilt') o.push('Sensibilidad: ' + SENS[st.vueloSens]!.name, 'Invertir arriba y abajo: ' + (st.vueloInv ? 'sí' : 'no'));
        o.push('Salir al menú');
        return o;
    };

    const drawOverlay = () => {
        const title = state === 'title';
        const on = title || state === 'permiso' || state === 'calib' || (state === 'over' && stateTime > 1) || paused;
        shade.visible = on;
        for (const s of [big, sub, info, prompt, prompt2]) s.visible = on;
        titleBits.forEach((s) => (s.visible = title));
        const story = state === 'story';
        storyBits.forEach((s) => (s.visible = story));
        calibRing.visible = state === 'calib' && !paused;
        const blink = Math.floor(t * 2) % 2 === 0;
        const opts = paused ? pauseOptions() : title ? titleOptions() : [];
        menuLines.forEach((m, i) => {
            m.visible = on && i < opts.length;
            if (!m.visible) return;
            const sel = paused ? pauseSel : titleSel;
            m.text = (i === sel ? '▶ ' : '   ') + opts[i]! + (i === sel ? ' ◀' : '   ');
            tint(m, i === sel ? COLORS.gold : '#d8d0f0');
            m.transform.y = (title ? 112 : 70) + i * 15;
        });
        if (story) {
            const lines = storyPanels();
            const text = lines[panel]!;
            storySays.text = text.slice(0, Math.floor(typed));
            storyMore.visible = typed >= text.length && blink;
            storyFace.texture = tex.lencha[panel === 2 ? 'feliz' : 'habla'][Math.floor(t * 8) % 2 && typed < text.length ? 0 : 0]!;
            storyFace.transform.y = GROUND - 100 + (typed < text.length ? Math.sin(t * 20) * 0.8 : 0);
            return;
        }
        if (!on) return;
        tint(shade, '#10081c', title ? 0.42 : state === 'calib' && !paused ? 0.35 : 0.7);
        if (title) {
            big.text = '';
            const g = Math.sin(t * 2.4) * 4;
            titleFood.texture = tex.food.nacatamal[[0, 1, 2, 1][Math.floor(t * 10) % 4]!]!;
            titleFood.transform.y = 122 + g;
            titleGlow.transform.y = 122 + g;
            titleFood2.texture = tex.food.rosquilla[[0, 1, 2, 1][Math.floor(t * 14) % 4]!]!;
            titleFood2.transform.y = 100 + Math.sin(t * 3 + 1) * 6;
            titleFood3.texture = tex.food.quesillo[[0, 1, 2, 1][Math.floor(t * 9) % 4]!]!;
            titleFood3.transform.y = 150 + Math.sin(t * 2 + 2) * 5;
            titleText.transform.y = 16 + Math.sin(t * 3) * 1;
            info.text = '¡La comida de Doña Lencha se voló!';
            info.transform.y = 70;
            prompt.text = '';
            sub.text = 'Récord: ' + (st.alvuelo || '-') + '   ·   Mejor ronda: ' + (st.alvueloRonda || '-');
            prompt2.text = MOBILE ? 'A: jugar   ·   B: volver al menú' : 'Enter o clic: jugar   ·   Shift: menú';
            prompt2.transform.y = 196;
        } else if (paused) {
            big.text = 'Pausa';
            sub.text = '';
            info.text = '';
            prompt.text = '';
            prompt2.text = MOBILE ? 'A: aceptar  ·  START: seguir  ·  B: menú' : 'Enter: aceptar  ·  P: seguir  ·  Shift: menú';
            prompt2.transform.y = 194;
        } else if (state === 'permiso') {
            big.text = 'Sensor de movimiento';
            sub.text =
                sensor.estado === 'negado'
                    ? 'No se pudo usar el sensor. Si tu teléfono preguntó, permite "Movimiento y orientación". Toca A para intentar otra vez.'
                    : sensor.estado === 'sin-sensor'
                      ? 'Este navegador no da el sensor de movimiento (hace falta una dirección https).'
                      : 'Si tu teléfono pregunta, toca "Permitir" para apuntar inclinándolo.';
            info.text = '';
            prompt.text = '';
            prompt2.text = MOBILE ? 'B: jugar con la cruceta' : 'Shift: jugar con el teclado';
        } else if (state === 'calib') {
            big.text = '';
            sub.text = 'Sostén el teléfono cómodo, apuntando al centro de la pantalla, y toca A para fijar el centro.';
            sub.transform.y = PLAY_TOP + 34;
            info.text = '';
            prompt.text = blink ? 'A: centrar' : '';
            prompt.transform.y = PLAY_BOTTOM - 4;
            prompt2.text = '';
        } else {
            big.text = '¡Se volaron!';
            sub.text = 'Necesitabas ' + need() + ' en la canasta y bajaste ' + slots.filter((s) => s === 'hit').length + '.';
            info.text = 'Puntos: ' + score + '\nRonda: ' + round + '\nRécord: ' + Math.max(st.alvuelo, score);
            info.transform.y = 96;
            prompt.text = blink ? (MOBILE ? 'A: otra vez' : 'Enter: otra vez') : '';
            prompt2.text = MOBILE ? 'B: volver al menú' : 'Shift: volver al menú';
            prompt2.transform.y = 194;
        }
        if (state !== 'calib') {
            sub.transform.y = title ? 180 : 58;
            prompt.transform.y = 176;
        }
    };

    const beginPlay = () => {
        panel = 0;
        typed = 0;
        state = 'story';
        stateTime = 0;
    };
    const afterStory = () => {
        newGame();
        if (modo === 'tilt') {
            afterCalib = 'intro';
            state = 'calib';
            stateTime = 0;
        } else startRound();
    };
    const toManual = () => {
        modo = 'manual';
        desarmar();
    };

    // the sensor is asked for at the first tap (iPhone wants a tap for it)
    if (MOBILE) armar();
    setLook(3);
    aimX = W / 2;

    useUpdate((delta) => {
        const dt = Math.min(delta, 1 / 30);
        t += dt;
        stateTime += dt;
        const tap = pointer.justPressed() && (() => {
            const p = pointer.position();
            return !!p && insideScreen(p);
        })();
        const a = actions.justPressed('fire') || (!MOBILE && keys.justPressed('Enter'));
        const back = actions.justPressed('dash');
        const pause = actions.justPressed('pause') && !keys.justPressed('Enter');
        const up = actions.justPressed('up');
        const down = actions.justPressed('down');

        updateScenery(dt);
        updateEffects(dt);
        sayT = Math.max(0, sayT - dt);
        bannerT = Math.max(0, bannerT - dt);
        for (const s of [banner, bannerShadow, banner2, banner2Shadow]) s.visible = bannerT > 0 && !paused;
        if (bannerT > 0) {
            const k = Math.min(1, bannerT * 3);
            banner.tint.a = banner2.tint.a = k;
            bannerShadow.tint.a = banner2Shadow.tint.a = k * 0.8;
        }

        if (state === 'title') {
            const n = titleOptions().length;
            if (up || down) {
                titleSel = (titleSel + (down ? 1 : n - 1)) % n;
                sfx('blip');
            }
            if (back) {
                desarmar();
                return scene.change('Menu');
            }
            if (stateTime > 0.3 && (a || pause || (!MOBILE && tap))) {
                sfx('pop');
                if (MOBILE && titleSel === 0) {
                    modo = 'tilt';
                    // this tap is the one the phone wants: ask for the sensor as it lifts
                    if (sensor.estado !== 'listo') armar();
                    state = 'permiso';
                    stateTime = 0;
                } else {
                    toManual();
                    beginPlay();
                }
            }
        } else if (state === 'permiso') {
            if (sensor.estado === 'listo') beginPlay();
            else if (back || (sensor.estado === 'sin-sensor' && stateTime > 2.5)) {
                toManual();
                beginPlay();
            } else if (a && sensor.estado === 'negado') {
                sensor.estado = 'apagado';
                armar();
            }
        } else if (state === 'story') {
            const text = storyPanels()[panel]!;
            typed = Math.min(text.length, typed + dt * 55);
            if (pause) afterStory();
            else if (back) {
                state = 'title';
                stateTime = 0;
            } else if (a || tap) {
                if (typed < text.length) typed = text.length;
                else if (panel < 2) {
                    panel++;
                    typed = 0;
                    sfx('blip');
                } else afterStory();
            }
            if (state !== 'story') {
                updateAim(dt);
            }
        } else if (paused) {
            const opts = pauseOptions();
            if (up || down) {
                pauseSel = (pauseSel + (down ? 1 : opts.length - 1)) % opts.length;
                sfx('blip');
            }
            if (pause) {
                paused = false;
                music.fade(1, 0.3);
            } else if (back) {
                saveRecord();
                desarmar();
                return scene.change('Menu');
            } else if (a) {
                const o = opts[pauseSel]!;
                sfx('blip');
                if (o === 'Seguir') {
                    paused = false;
                    music.fade(1, 0.3);
                } else if (o.startsWith('Recalibrar')) {
                    paused = false;
                    afterCalib = 'pause';
                    calibFrom = state;
                    state = 'calib';
                    stateTime = 0;
                } else if (o.startsWith('Apuntar')) {
                    if (modo === 'tilt') toManual();
                    else {
                        modo = 'tilt';
                        if (sensor.estado !== 'listo') {
                            sensor.estado = sensor.estado === 'negado' ? 'apagado' : sensor.estado;
                            armar();
                        }
                    }
                    pauseSel = Math.min(pauseSel, pauseOptions().length - 1);
                } else if (o.startsWith('Sensibilidad')) {
                    arcadeStore.set((s) => {
                        s.vueloSens = (s.vueloSens + 1) % SENS.length;
                    });
                } else if (o.startsWith('Disparo')) {
                    arcadeStore.set((s) => {
                        s.vueloAuto = s.vueloAuto ? 0 : 1;
                    });
                } else if (o.startsWith('Invertir')) {
                    arcadeStore.set((s) => {
                        s.vueloInv = s.vueloInv ? 0 : 1;
                    });
                } else {
                    saveRecord();
                    desarmar();
                    return scene.change('Menu');
                }
            }
            // a tilt chosen in the pause that never came through falls back to the d-pad
            if (modo === 'tilt' && (sensor.estado === 'sin-sensor' || sensor.estado === 'negado') && !paused) toManual();
        } else if (state === 'calib') {
            updateAim(dt);
            if (pause) {
                paused = true;
                pauseSel = 0;
            } else if ((a || tap) && stateTime > 0.25) {
                centrar();
                aimX = W / 2;
                aimY = (PLAY_TOP + PLAY_BOTTOM) / 2;
                sfx('ding');
                if (afterCalib === 'intro') startRound();
                else {
                    state = calibFrom;
                    stateTime = 0;
                }
            }
        } else if (state === 'over') {
            if (stateTime > 1 && back) return scene.change('Menu');
            if (stateTime > 1 && (a || tap)) {
                newGame();
                startRound();
            }
        } else if (pause) {
            paused = true;
            pauseSel = 0;
            music.fade(0.3, 0.3);
        } else {
            // play: intro, wave, waveEnd, tally
            updateAim(dt);
            updateFlyers(dt);
            if (state === 'intro') {
                if (stateTime > 2) startWave();
            } else if (state === 'wave') {
                if ((a || tap) && flyers.some((f) => f.on && f.t >= 0)) shoot();
                // auto-fire: once the aim has rested on a target for a moment, the gun fires by itself
                autoWait = Math.max(0, autoWait - dt);
                lockT = onTarget() ? lockT + dt : 0;
                if (st.vueloAuto && corks > 0 && lockT >= 0.12 && autoWait <= 0) {
                    shoot();
                    autoWait = 0.4;
                    lockT = 0;
                }
                if (corksOutT >= 0) {
                    corksOutT -= dt;
                    if (corksOutT < 0) {
                        if (flyers.some((f) => f.on && f.mode === 'fly')) say(pick(LINES.corks), 'brava', 1.3);
                        escapeAll();
                    }
                }
                if (!flyers.some((f) => f.on)) {
                    // the wave is over: what Doña Lencha thinks of it
                    const escaped = slots.slice(waveFirst, nextSlot).some((s) => s === 'escaped');
                    if (escaped) say(pick(LINES.miss), 'brava', 1.3);
                    if (!escaped) score += corks * 100;
                    if (corks > 0 && !escaped) pop(57, GROUND - 6, '+' + corks * 100, COLORS.mint);
                    state = 'waveEnd';
                    stateTime = 0;
                }
            } else if (state === 'waveEnd') {
                if (stateTime > 1.1) {
                    if (nextSlot < PER_ROUND) startWave();
                    else {
                        state = 'tally';
                        stateTime = 0;
                        const hits = slots.filter((s) => s === 'hit').length;
                        if (hits >= need()) {
                            sfx('clear');
                            if (hits === PER_ROUND) {
                                const bonus = 2000 * round;
                                score += bonus;
                                showBanner('¡Ronda perfecta!', '+' + bonus + ' puntos', COLORS.mint, 2.2);
                                say('¡Ni uno se escapó!', 'feliz', 2.2);
                            } else {
                                showBanner('¡Ronda ' + round + ' superada!', hits + ' de ' + PER_ROUND + ' en la canasta', COLORS.gold, 2.2);
                                say('¡Ya casi lleno la canasta!', 'feliz', 2);
                            }
                        } else {
                            sfx('over');
                            music.fade(0.3, 0.6);
                            say('Se volaron demasiados...', 'brava', 3);
                        }
                    }
                }
            } else if (state === 'tally') {
                const hits = slots.filter((s) => s === 'hit').length;
                if (stateTime > 2.4) {
                    if (hits >= need()) {
                        round++;
                        saveRecord();
                        startRound();
                    } else {
                        saveRecord();
                        state = 'over';
                        stateTime = 0;
                    }
                }
            }
        }

        const playing = state === 'intro' || state === 'wave' || state === 'waveEnd' || state === 'tally' || state === 'calib';
        drawAim(dt, playing && !paused);
        drawHud();
        drawOverlay();
    });
    return createScene();
};
