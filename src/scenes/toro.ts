// TOROS MECÁNICOS: a balance game, original to this console. Fiestas patronales de San Jerónimo,
// Masaya, at night. Don Chilo calls the rides and Mayra climbs on El Chúcaro, the feria's mechanical
// bull. Keep her upright by tilting the phone the other way to the bull (or with the d-pad, the
// keys or the mouse), grab on with A when it snorts before a buck, and hold B to wave the hat for
// double points. Each ride lasts 15 seconds and the bull gets faster.
import { createScene, createSprite, createText, getColor, useActions, useKeyboard, usePointer, useScene, useSound, useUpdate } from 'nacatamalon';
import type { TColor, TSprite, TText, TTexture } from 'nacatamalon';
import { bloom, usePostProcess } from 'nacatamalon/effects';
import { createPixelTexture } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { MOBILE, joystick } from '../layout';
import { MENU_PAD, SCREEN_H, SCREEN_W } from '../screen';
import {
    RIDER_H, RIDER_HIP, TORO, drawBit, drawBubble, drawBulbs, drawBullBody, drawBullHead, drawChilo, drawCrowd, drawFence, drawGlow, drawHat, drawLevelBar, drawMattress, drawMiniHat, drawRider, drawSky, drawStand, drawTown, drawWheel,
} from '../arcade/toro-art';
import type { TChilo, TPose } from '../arcade/toro-art';
import { SFX, decay, sound, sweep } from '../arcade/synth';
import { apunte, armar, centrar, desarmar, haySensor, sensor } from '../arcade/tilt';
import { arcadeStore } from '../arcade/store';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';
import { TORO_THEME, composeSong } from '../music';

const W = SCREEN_W;
const TOP = -MENU_PAD;
const BOTTOM = 216 + MENU_PAD;
const HORIZON = BOTTOM - 70;
const FLOOR = BOTTOM - 14;
const PIVOT_X = W / 2;
const PIVOT_Y = FLOOR - 24;
const TAU = Math.PI * 2;
/** Seconds a ride lasts. */
const RIDE = 15;
const MAX_VEL = 10;
const LIVES = 3;
/** The lean past which she starts to slip, and the one where she is thrown off at once. */
const SAFE = 0.32;
const LIMIT = 1.15;
/** How far she can lean on the bull. */
const LEAN_MAX = 0.8;

// test params: ?juego=toro&vel=5 starts at that speed, &jugar skips the title and the story,
// &auto rides by itself, &dios never falls
const QUERY = new URLSearchParams(location.search);
const FIRST_VEL = Math.max(1, Math.min(MAX_VEL, Math.floor(Number(QUERY.get('vel')) || 1)));
const AUTO = QUERY.has('auto');
const DIOS = QUERY.has('dios');
const JUGAR = QUERY.has('jugar');

/** Degrees of tilt for a full lean, for each sensitivity. */
const SENS = [
    { name: 'Baja', k: 0.7 },
    { name: 'Media', k: 1 },
    { name: 'Alta', k: 1.45 },
];
const RANGE_X = 24;

const LINES = {
    start: ['¡Arrancó El Chúcaro!', '¡Agarrate, Mayra!', '¡Ahí va!', '¡Que suene la chicheya!'],
    good: ['¡Eso, chavala!', '¡Derechita!', '¡Qué jinete!', '¡Tuanis!', '¡Así se monta!'],
    slip: ['¡Se resbala!', '¡Ay, ay, ay!', '¡Enderezate!', '¡Púchica!'],
    buck: ['¡Bien agarrada!', '¡Ni se movió!', '¡Aguantó el corcoveo!'],
    hat: ['¡Yiiijaa!', '¡Sacudí ese sombrero!', '¡Puntos dobles!'],
    fall: ['¡Al colchón!', '¡Uyyy, se cayó!', '¡Ideay! ¡Voló!', '¡Ese toro no perdona!'],
    done: ['¡Aguantó! ¡Aplausos!', '¡Quince segundos, señores!', '¡Domó al Chúcaro!'],
};

const SOUNDS = {
    snort: () =>
        sound(
            { len: 0.45, noise: () => 1, noiseTone: (t) => 0.08 + Math.sin(t * Math.PI) * 0.18, env: (t) => Math.sin(t * Math.PI) * (t < 0.5 ? 1 : 0.8), vol: 0.45 },
            { len: 0.3, freq: (t) => 70 + t * 30, wave: 'saw', env: (t) => Math.sin(t * Math.PI), vol: 0.15 },
        ),
    buck: () =>
        sound(
            { len: 0.22, freq: sweep(160, 45), wave: 'sine', env: decay(1.2), vol: 0.6 },
            { len: 0.18, noise: () => 1, noiseTone: (t) => 0.7 - t * 0.5, env: decay(1.8), vol: 0.3 },
            { len: 0.06, freq: sweep(1800, 1200), wave: 'square', duty: 0.125, env: decay(3), vol: 0.08 },
        ),
    hiss: () => sound({ len: 0.35, noise: () => 1, noiseTone: () => 0.95, env: (t) => (t < 0.1 ? t * 10 : Math.pow(1 - t, 1.5)), vol: 0.14 }),
    ding: () =>
        sound(
            { len: 0.09, freq: () => 1318, wave: 'sine', env: decay(1.2), vol: 0.22 },
            { len: 0.3, freq: (t) => (t < 0.25 ? 0 : 1760), wave: 'sine', env: (t) => (t < 0.25 ? 0 : Math.pow(1 - t, 1.2)), vol: 0.22 },
        ),
    creak: () => sound({ len: 0.16, freq: (t) => 300 + Math.sin(t * 50) * 80, duty: 0.125, env: (t) => Math.sin(t * Math.PI), vol: 0.1 }),
    whoosh: () => sound({ len: 0.4, noise: () => 1, noiseTone: (t) => 0.1 + Math.sin(t * Math.PI) * 0.4, env: (t) => Math.sin(t * Math.PI), vol: 0.3 }),
    boing: () =>
        sound(
            { len: 0.35, freq: (t) => 90 + Math.sin(t * Math.PI) * 140, wave: 'sine', env: decay(1), vol: 0.5 },
            { len: 0.1, noise: () => 1, noiseTone: () => 0.15, env: decay(2), vol: 0.35 },
        ),
    ooh: () => sound({ len: 0.9, noise: () => 1, noiseTone: (t) => 0.22 - t * 0.15, env: (t) => Math.min(1, t * 6) * Math.pow(1 - t, 1.3), vol: 0.32 }),
    cheer: () =>
        sound(
            { len: 1.1, noise: () => 1, noiseTone: (t) => 0.35 + Math.sin(t * 40) * 0.08, env: (t) => Math.min(1, t * 5) * Math.pow(1 - t, 0.9), vol: 0.3 },
            { len: 0.5, freq: (t) => 1500 + Math.sin(t * 30) * 300, wave: 'sine', env: (t) => Math.sin(t * Math.PI), vol: 0.06 },
        ),
    whistle: () =>
        sound({ len: 0.45, freq: (t) => (t < 0.4 ? 2100 : t < 0.5 ? 0 : 2400) + Math.sin(t * 160) * 60, wave: 'sine', env: (t) => (t > 0.4 && t < 0.5 ? 0 : 1 - t * 0.5), vol: 0.18 }),
    tick: () => sound({ len: 0.05, freq: () => 1400, duty: 0.25, env: decay(2.5), vol: 0.12 }),
    blip: () => sound({ len: 0.05, freq: () => 880, duty: 0.25, env: decay(2), vol: 0.12 }),
    cohete: () => sound({ len: 0.5, noise: () => 1, noiseTone: (t) => 0.3 - t * 0.25, env: (t) => (t < 0.02 ? t / 0.02 : Math.pow(1 - t, 2)), vol: 0.16 }),
    clear: SFX.clear,
    over: SFX.death,
};

type TState = 'title' | 'permiso' | 'story' | 'calib' | 'intro' | 'ride' | 'done' | 'fall' | 'over';
type TMove = { kind: 'vaiven' | 'remolino' | 'tiron' | 'corcoveo' | 'pausa'; t: number; dur: number; dir: number; hits: number; next: number; warned: boolean };
type TPart = { s: TSprite; on: boolean; x: number; y: number; vx: number; vy: number; g: number; drag: number; life: number; max: number; spin: number };
type TPop = { label: TText; on: boolean; life: number; x: number; y: number };

export const Toro = () => {
    usePostProcess(bloom({ threshold: 0.82, intensity: 0.6, radius: 6 }));
    useScreenLook();
    useScreenOffset(MENU_PAD);
    const actions = useActions();
    const keys = useKeyboard();
    const pointer = usePointer();
    const scene = useScene();
    const music = useBackgroundMusic(composeSong(TORO_THEME, 41));
    const snd = Object.fromEntries(Object.entries(SOUNDS).map(([k, f]) => [k, useSound(f(), { volume: 0.9 })])) as Record<keyof typeof SOUNDS, ReturnType<typeof useSound>>;
    const sfx = (name: keyof typeof SOUNDS) => snd[name].play();

    // ---------- textures (all made here: they can't be made from an update) ----------
    const tx = (p: TPixels, key: string) => createPixelTexture(p, { key: 'toro-' + key });
    const POSES: TPose[] = ['ride', 'grip', 'hat', 'fall'];
    const tex = {
        sky: tx(drawSky(W, SCREEN_H), 'sky'),
        town: tx(drawTown(W, 120), 'town'),
        wheel: tx(drawWheel(34), 'wheel'),
        bulbs: [0, 1, 2].map((i) => tx(drawBulbs(W, 22, i), 'bulbs' + i)),
        crowd: [0, 1].map((i) => tx(drawCrowd(W, 30, i), 'crowd' + i)),
        fence: tx(drawFence(W, 18), 'fence'),
        mattress: tx(drawMattress(300, 40), 'mattress'),
        stand: tx(drawStand(), 'stand'),
        body: tx(drawBullBody(), 'body'),
        head: [0, 1].map((i) => tx(drawBullHead(i), 'head' + i)),
        rider: Object.fromEntries(POSES.map((k) => [k, tx(drawRider(k), 'rider-' + k)])) as Record<TPose, TTexture>,
        hat: tx(drawHat(), 'hat'),
        chilo: Object.fromEntries((['habla', 'grita', 'ay'] as TChilo[]).map((m) => [m, [0, 1].map((b) => tx(drawChilo(m, b), m + b))])) as Record<TChilo, TTexture[]>,
        bar: tx(drawLevelBar(150), 'bar'),
        bubble: tx(drawBubble(), 'bubble'),
        miniHat: tx(drawMiniHat(), 'minihat'),
        glow: tx(drawGlow(16), 'glow'),
        bit: tx(drawBit(3, 2), 'bit'),
        dust: tx(drawBit(2, 2), 'dust'),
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

    // ---------- the fiesta ----------
    createSprite({ texture: tex.sky, anchor: { x: 0, y: 0 }, transform: { y: TOP }, zIndex: -60 });
    const wheel = createSprite({ texture: tex.wheel, transform: { x: 62, y: HORIZON - 66 }, zIndex: -52 });
    createSprite({ texture: tex.town, anchor: { x: 0, y: 1 }, transform: { y: HORIZON }, zIndex: -50 });
    const bulbs = createSprite({ texture: tex.bulbs[0]!, anchor: { x: 0, y: 0 }, transform: { y: TOP + 24 }, zIndex: -40 });
    const crowd = createSprite({ texture: tex.crowd[0]!, anchor: { x: 0, y: 1 }, transform: { y: HORIZON + 14 }, zIndex: -30 });
    createSprite({ texture: tex.fence, anchor: { x: 0, y: 1 }, transform: { y: HORIZON + 22 }, zIndex: -29 });
    createText({ text: 'TORO', anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: HORIZON + 13 }, tint: '#c8202c', zIndex: -28 });
    // the ring's ground, between the barrier and the mattress
    createSprite({ width: W, height: BOTTOM - HORIZON - 22, anchor: { x: 0, y: 0 }, transform: { y: HORIZON + 22 }, tint: '#3a2416', zIndex: -27 });
    createSprite({ width: W, height: 2, anchor: { x: 0, y: 0 }, transform: { y: HORIZON + 22 }, tint: '#24140c', zIndex: -26 });
    createSprite({ texture: tex.mattress, anchor: { x: 0.5, y: 1 }, transform: { x: PIVOT_X, y: BOTTOM + 6 }, zIndex: -20 });
    createSprite({ texture: tex.stand, anchor: { x: 0.5, y: 1 }, transform: { x: PIVOT_X, y: FLOOR + 6 }, zIndex: -10 });

    // ---------- El Chúcaro and Mayra ----------
    const body = createSprite({ texture: tex.body, zIndex: 0 });
    const rider = createSprite({ texture: tex.rider.ride, anchor: { x: 0.5, y: RIDER_HIP / RIDER_H }, zIndex: 2 });
    const head = createSprite({ texture: tex.head[0]!, zIndex: 4 });
    const eyeGlow = [0, 1].map(() => createSprite({ texture: tex.glow, blend: 'additive', zIndex: 5, tint: 'rgba(255,60,40,0.5)', transform: { scaleX: 0.45, scaleY: 0.45 } }));
    const flyingHat = { s: createSprite({ texture: tex.hat, zIndex: 6, visible: false }), on: false, x: 0, y: 0, vx: 0, vy: 0, spin: 0 };
    const warn = createText({ text: '¡!', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, tint: TORO.red, zIndex: 50, visible: false });
    const arrows = createText({ text: '', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0.5 }, tint: TORO.gold, zIndex: 50, visible: false });
    const grabHint = createText({ text: '', anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: HORIZON - 4 }, tint: '#ffffff', zIndex: 50, visible: false });

    // ---------- effects ----------
    const parts: TPart[] = Array.from({ length: 160 }, () => ({
        s: createSprite({ texture: tex.bit, zIndex: 12, visible: false }),
        on: false, x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 0, max: 1, spin: 0,
    }));
    const part = (texture: TTexture, x: number, y: number, vx: number, vy: number, o: { g?: number; drag?: number; life?: number; color?: string; add?: boolean; z?: number; spin?: number; scale?: number } = {}) => {
        const p = parts.find((q) => !q.on);
        if (!p) return;
        Object.assign(p, { on: true, x, y, vx, vy, g: o.g ?? 0, drag: o.drag ?? 0, life: o.life ?? 0.8, max: o.life ?? 0.8, spin: o.spin ?? 0 });
        p.s.texture = texture;
        p.s.blend = o.add ? 'additive' : 'alpha';
        p.s.zIndex = o.z ?? 12;
        p.s.transform.rotation = Math.random() * TAU;
        p.s.transform.scaleX = p.s.transform.scaleY = o.scale ?? 1;
        p.s.visible = true;
        tint(p.s, o.color ?? '#ffffff');
    };
    const CONFETTI = [TORO.pink, TORO.gold, TORO.mint, TORO.sky, TORO.orange, '#ffffff'];
    const confetti = () => {
        for (let i = 0; i < 50; i++) part(tex.bit, rnd(0, W), TOP - 4, rnd(-20, 20), rnd(20, 80), { g: 40, drag: 0.6, life: rnd(2, 3.2), color: pick(CONFETTI), spin: rnd(-10, 10), z: 40 });
    };
    const dust = (x: number, y: number, n = 10) => {
        for (let i = 0; i < n; i++) part(tex.dust, x + rnd(-14, 14), y, rnd(-60, 60), rnd(-50, -10), { g: 80, drag: 2, life: rnd(0.4, 0.8), color: '#d8b890', z: -5 });
    };
    const firework = () => {
        const x = rnd(40, W - 40);
        const y = rnd(TOP + 30, HORIZON - 70);
        const c = pick(CONFETTI);
        for (let i = 0; i < 26; i++) {
            const a = (i / 26) * TAU + rnd(-0.05, 0.05);
            const v = rnd(50, 70);
            part(tex.dust, x, y, Math.cos(a) * v, Math.sin(a) * v, { g: 35, drag: 1.4, life: rnd(0.9, 1.4), add: true, color: c, z: -55 });
        }
        part(tex.glow, x, y, 0, 0, { life: 0.35, add: true, color: c, z: -55, scale: 2.2 });
        sfx('cohete');
    };
    const pops: TPop[] = Array.from({ length: 6 }, () => ({ label: createText({ text: '', anchor: { x: 0.5, y: 0.5 }, tint: '#ffffff', zIndex: 60, visible: false }), on: false, life: 0, x: 0, y: 0 }));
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

    // ---------- HUD ----------
    const hudY = TOP + 3;
    createSprite({ width: W, height: 24, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(16,8,28,0.72)', zIndex: 38 });
    const velBox = createSprite({ width: 44, height: 18, anchor: { x: 0, y: 0 }, transform: { x: 3, y: hudY }, tint: '#c8202c', zIndex: 40 });
    const velText = createText({ text: 'VEL 1', anchor: { x: 0.5, y: 0 }, transform: { x: 25, y: hudY + 5 }, tint: '#ffffff', zIndex: 41 });
    const hats = Array.from({ length: LIVES }, (_, i) => createSprite({ texture: tex.miniHat, anchor: { x: 0, y: 0 }, transform: { x: 52 + i * 15, y: hudY + 5 }, zIndex: 41 }));
    const BAR_X = W / 2 - 75;
    const bar = createSprite({ texture: tex.bar, anchor: { x: 0, y: 0 }, transform: { x: BAR_X, y: hudY }, zIndex: 40 });
    const bubble = createSprite({ texture: tex.bubble, transform: { x: W / 2, y: hudY + 5 }, zIndex: 42 });
    // the grip (how long her hands hold on) and the strength for grabbing with A
    const gripBack = createSprite({ width: 150, height: 5, anchor: { x: 0, y: 0 }, transform: { x: BAR_X, y: hudY + 12 }, tint: TORO.ink, zIndex: 40 });
    const gripFill = createSprite({ width: 148, height: 3, anchor: { x: 0, y: 0 }, transform: { x: BAR_X + 1, y: hudY + 13 }, tint: TORO.mint, zIndex: 41 });
    const strengthFill = createSprite({ width: 148, height: 1, anchor: { x: 0, y: 0 }, transform: { x: BAR_X + 1, y: hudY + 17 }, tint: TORO.sky, zIndex: 41 });
    const scoreText = createText({ text: '0', anchor: { x: 1, y: 0 }, transform: { x: W - 34, y: hudY }, tint: '#ffffff', zIndex: 41 });
    const bestText = createText({ text: '', anchor: { x: 1, y: 0 }, transform: { x: W - 34, y: hudY + 11 }, tint: '#c8b8e8', zIndex: 41, font: 'nacatamalon:thin' });
    const timeBack = createSprite({ width: 26, height: 18, anchor: { x: 0, y: 0 }, transform: { x: W - 29, y: hudY }, tint: TORO.ink, zIndex: 40 });
    const timeText = createText({ text: '15', anchor: { x: 0.5, y: 0 }, transform: { x: W - 16, y: hudY + 5 }, tint: TORO.gold, zIndex: 41 });
    const hudBits: (TSprite | TText)[] = [velBox, velText, bar, bubble, gripBack, gripFill, strengthFill, scoreText, bestText, timeBack, timeText, ...hats];

    // Don Chilo, bottom left, with his speech bubble
    const chiloBack = createSprite({ width: 36, height: 34, anchor: { x: 0, y: 1 }, transform: { x: 2, y: BOTTOM - 2 }, tint: 'rgba(16,8,28,0.75)', zIndex: 42 });
    const chilo = createSprite({ texture: tex.chilo.habla[0]!, anchor: { x: 0, y: 1 }, transform: { x: 3, y: BOTTOM - 3 }, zIndex: 43 });
    const bubbleBox = createSprite({ width: 10, height: 14, anchor: { x: 0, y: 1 }, transform: { x: 42, y: BOTTOM - 14 }, tint: TORO.cream, zIndex: 44, visible: false });
    const bubbleTail = createSprite({ width: 5, height: 5, transform: { x: 42, y: BOTTOM - 16, rotation: Math.PI / 4 }, tint: TORO.cream, zIndex: 44, visible: false });
    const bubbleText = createText({ text: '', anchor: { x: 0, y: 0.5 }, transform: { x: 46, y: BOTTOM - 21 }, tint: TORO.ink, zIndex: 45, font: 'nacatamalon:thin', visible: false });
    let mood: TChilo = 'habla';
    let sayT = 0;
    const say = (text: string, m: TChilo = 'habla', time = 1.6) => {
        mood = m;
        sayT = time;
        bubbleText.text = text;
    };

    // ---------- overlays ----------
    const banner = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: TOP + 50 }, tint: '#ffffff', zIndex: 66, visible: false });
    const bannerShadow = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2 + 2, y: TOP + 52 }, tint: TORO.ink, zIndex: 65, visible: false });
    const banner2 = createText({ text: '', anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: TOP + 70 }, tint: TORO.cream, zIndex: 66, visible: false });
    const banner2Shadow = createText({ text: '', anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2 + 1, y: TOP + 71 }, tint: TORO.ink, zIndex: 65, visible: false });
    let bannerT = 0;
    const showBanner = (a: string, b: string, color: string, time = 1.8) => {
        banner.text = bannerShadow.text = a;
        banner2.text = banner2Shadow.text = b;
        tint(banner, color);
        bannerT = time;
    };

    const shade = createSprite({ width: W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(16,8,28,0.6)', zIndex: 80, visible: false });
    const big = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 30 }, tint: TORO.gold, zIndex: 84 });
    const sub = createText({ text: '', style: { maxWidth: 330, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 58 }, tint: TORO.cream, zIndex: 84, font: 'nacatamalon:thin' });
    const info = createText({ text: '', style: { maxWidth: 330, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 100 }, tint: '#ffd9a0', zIndex: 84, font: 'nacatamalon:thin' });
    const prompt = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 176 }, tint: '#ffffff', zIndex: 84 });
    const prompt2 = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 194 }, tint: '#c8b8e8', zIndex: 84, font: 'nacatamalon:thin' });
    const menuLines = Array.from({ length: 7 }, (_, i) => createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 74 + i * 15 }, tint: '#ffffff', zIndex: 84, visible: false }));

    // the title
    const titleShadow = createText({ text: 'TOROS', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 + 2, y: 14 }, tint: '#7a1020', zIndex: 91 });
    const titleText = createText({ text: 'TOROS', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 12 }, tint: TORO.gold, zIndex: 92 });
    const titleSub = createText({ text: 'm e c á n i c o s', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 40 }, tint: TORO.red, zIndex: 92 });
    const titleBits = [titleShadow, titleText, titleSub];

    // the story box
    const storyY = BOTTOM - 74;
    const storyBox = createSprite({ width: W - 16, height: 64, anchor: { x: 0, y: 0 }, transform: { x: 8, y: storyY }, tint: 'rgba(26,16,36,0.94)', zIndex: 85, visible: false });
    const storyEdge = createSprite({ width: W - 16, height: 2, anchor: { x: 0, y: 0 }, transform: { x: 8, y: storyY }, tint: TORO.red, zIndex: 86, visible: false });
    const storyFace = createSprite({ texture: tex.chilo.grita[0]!, transform: { x: 40, y: storyY - 24, scaleX: 2, scaleY: 2 }, zIndex: 86, visible: false });
    const storyWho = createText({ text: 'Don Chilo', transform: { x: 72, y: storyY - 12 }, tint: TORO.gold, zIndex: 86, visible: false });
    const storySays = createText({ text: '', style: { maxWidth: W - 40 }, transform: { x: 18, y: storyY + 10 }, tint: TORO.cream, zIndex: 86, font: 'nacatamalon:thin', visible: false });
    const storyMore = createText({ text: '▼', transform: { x: W - 22, y: storyY + 50 }, tint: TORO.mint, zIndex: 86, font: 'nacatamalon:thin', visible: false });
    const storyBits = [storyBox, storyEdge, storyFace, storyWho, storySays, storyMore];

    // ---------- the game ----------
    const st = arcadeStore.state;
    let state: TState = 'title';
    let stateTime = 0;
    let t = 0;
    let paused = false;
    let pauseSel = 0;
    let titleSel = 0;
    let panel = 0;
    let typed = 0;
    let afterCalib: 'intro' | 'pause' = 'intro';
    let calibFrom: TState = 'intro';
    let modo: 'tilt' | 'manual' = 'manual';
    let mouseOn = false;
    let lastMouse = { x: -1, y: -1 };

    let vel = FIRST_VEL;
    let lives = LIVES;
    let score = 0;
    let rideLeft = RIDE;
    let slipped = false;
    // the bull's roll and how fast it bumps; her lean on it, and the push she can't control
    let roll = 0;
    let rollTarget = 0;
    let rollRate = 6;
    let lean = 0;
    let wobble = 0;
    let wobbleV = 0;
    let bump = 0;
    let bumpV = 0;
    let nod = 0;
    let grip = 1;
    let strength = 1;
    let gripping = false;
    let hatUp = false;
    let hatT = 0;
    let goodT = 0;
    let slipSoundT = 0;
    let lastTick = 99;
    let crowdT = 0;
    let rocketT = 1;
    // the fall
    const fall = { x: 0, y: 0, vx: 0, vy: 0, rot: 0, spin: 0, landed: false };
    let move: TMove = { kind: 'pausa', t: 0, dur: 1, dir: 1, hits: 0, next: 0, warned: false };

    const theta = () => roll + lean + wobble;
    const amp = () => 0.2 + 0.045 * Math.min(vel, MAX_VEL);
    const omega = () => 1.5 + 0.22 * Math.min(vel, MAX_VEL);
    const warnTime = () => Math.max(0.42, 0.8 - vel * 0.035);

    const newMove = () => {
        const pool: TMove['kind'][] = ['vaiven', 'vaiven'];
        if (vel >= 2) pool.push('corcoveo');
        if (vel >= 3) pool.push('tiron', 'corcoveo');
        if (vel >= 4) pool.push('remolino');
        if (vel >= 6) pool.push('tiron', 'remolino');
        if (vel <= 5) pool.push('pausa');
        let kind = pick(pool);
        if (kind === move.kind && kind !== 'vaiven') kind = 'vaiven';
        const dur = kind === 'vaiven' ? rnd(2.2, 3.6) : kind === 'remolino' ? rnd(2.5, 3.5) : kind === 'pausa' ? rnd(0.6, 1.1) : kind === 'tiron' ? warnTime() + 0.9 : 99;
        const hits = kind === 'corcoveo' ? 1 + (vel >= 5 ? Math.floor(Math.random() * 2) : 0) + (vel >= 8 ? 1 : 0) : 0;
        move = { kind, t: 0, dur, dir: Math.random() < 0.5 ? -1 : 1, hits, next: warnTime(), warned: false };
        if (kind === 'tiron' || kind === 'corcoveo') sfx('snort');
    };

    const updateBull = (dt: number) => {
        move.t += dt;
        const a = amp();
        const w = omega();
        rollRate = 6;
        if (move.kind === 'vaiven') rollTarget = a * Math.sin(w * t);
        else if (move.kind === 'remolino') rollTarget = a * (0.7 * Math.sin(w * t) + 0.5 * Math.sin(2.3 * w * t + 1));
        else if (move.kind === 'pausa') rollTarget = 0.03 * Math.sin(t * 9);
        else if (move.kind === 'tiron') {
            const wt = warnTime();
            if (move.t < wt) rollTarget = -move.dir * 0.08 + Math.sin(t * 30) * 0.02;
            else if (move.t < wt + 0.5) {
                if (!move.warned) {
                    move.warned = true;
                    sfx('hiss');
                    shake = 0.15;
                }
                rollTarget = move.dir * a * 1.9;
                rollRate = 14;
            } else rollTarget = 0;
        } else {
            // corcoveo: one buck after another, each warned by a snort
            rollTarget = Math.sin(t * 7) * 0.04;
            move.next -= dt;
            if (move.next <= 0) {
                buck();
                move.hits--;
                move.next = warnTime() + 0.35;
                if (move.hits > 0) sfx('snort');
                else move.dur = move.t + 0.45;
            }
        }
        roll += (rollTarget - roll) * Math.min(1, dt * rollRate);
        if (move.t >= move.dur) newMove();
        // the bump: a spring, kicked by each buck
        bumpV += (-bump * 180 - bumpV * 10) * dt;
        bump += bumpV * dt;
        nod = Math.max(0, nod - dt * 4);
    };

    const buck = () => {
        sfx('buck');
        bumpV = -150 - vel * 8;
        nod = 1;
        shake = 0.25;
        dust(PIVOT_X, FLOOR - 4, 12);
        const holding = gripping && strength > 0.05;
        if (holding) {
            wobbleV += (Math.random() < 0.5 ? -1 : 1) * 0.3;
            const pts = 25 * vel;
            score += pts;
            sfx('ding');
            pop(PIVOT_X, PIVOT_Y - 90, '+' + pts, TORO.mint);
            say(pick(LINES.buck), 'grita', 1.2);
        } else {
            const side = Math.abs(theta()) > 0.05 ? Math.sign(theta()) : Math.random() < 0.5 ? -1 : 1;
            wobbleV += side * (1.4 + vel * 0.1) * (hatUp ? 1.3 : 1);
            if (!DIOS) grip = Math.max(0, grip - 0.22);
            slipped = true;
            say(pick(LINES.slip), 'ay', 1.2);
        }
    };

    const leanInput = (dt: number) => {
        // gripping with both hands, she can't lean as well
        const k = gripping ? 0.5 : 1;
        if (AUTO) {
            const want = clamp(-roll - wobble * 1.1, -LEAN_MAX, LEAN_MAX);
            lean += (want - lean) * Math.min(1, dt * 9);
            return;
        }
        if (modo === 'tilt' && sensor.estado === 'listo') {
            const s = SENS[st.toroSens]?.k ?? 1;
            const a = apunte(RANGE_X / s, 30);
            const want = clamp(a.x, -1.2, 1.2) * LEAN_MAX;
            lean += (want - lean) * Math.min(1, dt * 10 * k);
        }
        // the d-pad, the keys and the stick lean her at a steady speed (and nudge a tilt)
        let ix = (actions.isDown('right') ? 1 : 0) - (actions.isDown('left') ? 1 : 0);
        if (joystick.active && Math.abs(joystick.x) > 0.15) ix = joystick.x;
        if (ix) mouseOn = false;
        // the mouse: across the screen is how far she leans
        const p = pointer.position();
        if (!MOBILE && p && p.worldX >= 0 && p.worldX <= W && p.worldY >= TOP && p.worldY <= BOTTOM) {
            if (p.screenX !== lastMouse.x || p.screenY !== lastMouse.y) {
                if (lastMouse.x >= 0) mouseOn = true;
                lastMouse = { x: p.screenX, y: p.screenY };
            }
            if (mouseOn && !ix) {
                const want = clamp((p.worldX - W / 2) / (W * 0.36), -1.2, 1.2) * LEAN_MAX;
                lean += (want - lean) * Math.min(1, dt * 9 * k);
            }
        }
        if (ix) lean += ix * 2.5 * k * dt;
        else if (modo === 'manual' && !mouseOn) lean -= lean * 0.7 * dt;
        lean = clamp(lean, -LEAN_MAX * 1.2, LEAN_MAX * 1.2);
    };

    const updateBalance = (dt: number) => {
        // her own sway: a spring that comes back, but gets worse the further she leans
        const th = theta();
        const drift = Math.abs(th) > 0.25 ? (1.4 + vel * 0.1 + (hatUp ? 0.5 : 0)) * th : 0;
        wobbleV += (-wobble * 7 + drift * 4 - wobbleV * 3.2) * dt;
        wobble += wobbleV * dt;
        const a = Math.abs(theta());
        if (a > SAFE) {
            if (!DIOS) grip -= (a - SAFE) * (2.4 + vel * 0.12) * dt;
            slipped = true;
            slipSoundT -= dt;
            if (slipSoundT <= 0) {
                slipSoundT = 0.35;
                sfx('creak');
            }
            if (sayT <= 0) say(pick(LINES.slip), 'ay', 1);
        } else if (a < 0.2) grip = Math.min(1, grip + 0.14 * dt);
        if (DIOS) grip = Math.max(grip, 0.05);
        // grabbing with both hands spends strength
        if (gripping) strength = Math.max(0, strength - 0.5 * dt);
        else strength = Math.min(1, strength + 0.32 * dt);
        if (strength <= 0) gripping = false;
        if ((grip <= 0 || a > LIMIT) && !DIOS) throwOff();
    };

    const throwOff = () => {
        state = 'fall';
        stateTime = 0;
        const side = Math.sign(theta()) || 1;
        const hips = riderPos();
        Object.assign(fall, { x: hips.x, y: hips.y, vx: side * rnd(110, 150), vy: -rnd(150, 190), rot: theta(), spin: side * rnd(7, 10), landed: false });
        Object.assign(flyingHat, { on: true, x: hips.x, y: hips.y - 30, vx: side * rnd(30, 60) * -1, vy: -rnd(170, 220), spin: rnd(-8, 8) });
        flyingHat.s.visible = true;
        lives--;
        sfx('whoosh');
        sfx('ooh');
        say(pick(LINES.fall), 'ay', 2.2);
        music.fade(0.35, 0.4);
        saveRecord();
    };

    const rot = (x: number, y: number, a: number) => ({ x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) });
    const pivot = () => ({ x: PIVOT_X + (shake > 0 ? Math.sin(t * 80) * shake * 8 : 0), y: PIVOT_Y + bump });
    const riderPos = () => {
        const p = pivot();
        const o = rot(0, -32, roll);
        return { x: p.x + o.x, y: p.y + o.y };
    };

    const drawBull = () => {
        const p = pivot();
        const b = rot(0, -20, roll);
        body.transform.x = p.x + b.x;
        body.transform.y = p.y + b.y;
        body.transform.rotation = roll;
        const h = rot(0, -12 + nod * 5, roll);
        head.transform.x = p.x + h.x;
        head.transform.y = p.y + h.y;
        head.transform.rotation = roll;
        head.transform.scaleY = 1 - nod * 0.08;
        const snorting = (move.kind === 'corcoveo' && move.next < warnTime() && move.hits > 0) || (move.kind === 'tiron' && move.t < warnTime());
        head.texture = tex.head[snorting && (state === 'ride' || state === 'intro') ? 1 : 0]!;
        eyeGlow.forEach((g, i) => {
            const e = rot((i ? 1 : -1) * 7, -12 + nod * 5 - 7, roll);
            g.transform.x = p.x + e.x;
            g.transform.y = p.y + e.y;
            tint(g, snorting ? '#ff3a2a' : '#ff5a3a', snorting ? 0.75 + Math.sin(t * 30) * 0.2 : 0.35);
        });
        if (state === 'fall' || state === 'over') {
            rider.transform.x = fall.x;
            rider.transform.y = fall.y;
            rider.transform.rotation = fall.rot;
            rider.texture = tex.rider.fall;
            rider.zIndex = 6;
        } else {
            const r = riderPos();
            rider.transform.x = r.x;
            rider.transform.y = r.y;
            rider.transform.rotation = clamp(theta(), -1.3, 1.3);
            rider.texture = tex.rider[gripping ? 'grip' : hatUp ? 'hat' : 'ride'];
            rider.zIndex = 2;
            rider.visible = true;
        }
        // warnings: "¡!" over the head before a buck, arrows to the side of a pull
        const ride = state === 'ride' && !paused;
        const buckSoon = ride && move.kind === 'corcoveo' && move.hits > 0 && move.next < warnTime();
        warn.visible = buckSoon && Math.floor(t * 10) % 2 === 0;
        warn.transform.x = p.x;
        warn.transform.y = p.y - 104;
        const pullSoon = ride && move.kind === 'tiron' && move.t < warnTime();
        arrows.visible = pullSoon && Math.floor(t * 8) % 2 === 0;
        arrows.text = move.dir > 0 ? '▶▶' : '◀◀';
        arrows.transform.x = PIVOT_X + move.dir * 80;
        arrows.transform.y = PIVOT_Y - 60;
        grabHint.visible = buckSoon;
        grabHint.text = gripping ? '¡Agarrada!' : MOBILE ? '¡Agarrate! (A)' : '¡Agarrate! (Espacio)';
        tint(grabHint, gripping ? TORO.mint : Math.floor(t * 8) % 2 ? '#ffffff' : TORO.gold);
    };

    const updateFall = (dt: number) => {
        if (!fall.landed) {
            fall.vy += 520 * dt;
            fall.x += fall.vx * dt;
            fall.y += fall.vy * dt;
            fall.rot += fall.spin * dt;
            if (fall.y > FLOOR - 8 && fall.vy > 0) {
                if (Math.abs(fall.vy) > 120) {
                    fall.vy = -fall.vy * 0.35;
                    fall.vx *= 0.5;
                    fall.spin *= 0.4;
                    sfx('boing');
                    dust(fall.x, FLOOR - 6, 14);
                } else {
                    fall.landed = true;
                    fall.y = FLOOR - 8;
                    fall.rot = Math.sign(fall.vx || 1) * Math.PI / 2;
                }
            }
            fall.x = clamp(fall.x, 70, W - 40);
        }
        // the bull keeps going, slowing down
        rollTarget = 0;
        roll += (0 - roll) * Math.min(1, dt * 2);
        bumpV += (-bump * 180 - bumpV * 10) * dt;
        bump += bumpV * dt;
    };

    const updateHat = (dt: number) => {
        if (!flyingHat.on) return;
        flyingHat.vy += 380 * dt;
        flyingHat.x += flyingHat.vx * dt;
        flyingHat.y += flyingHat.vy * dt;
        flyingHat.s.transform.rotation += flyingHat.spin * dt;
        if (flyingHat.y > FLOOR - 4) {
            flyingHat.y = FLOOR - 4;
            flyingHat.vy = 0;
            flyingHat.vx *= 0.9;
            flyingHat.spin = 0;
            flyingHat.s.transform.rotation *= 0.9;
        }
        flyingHat.s.transform.x = flyingHat.x;
        flyingHat.s.transform.y = flyingHat.y;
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
        flashT = Math.max(0, flashT - dt);
        flash.tint.a = flashT * 1.2;
        shake = Math.max(0, shake - dt);
    };

    const updateScenery = (dt: number) => {
        wheel.transform.rotation += dt * 0.35;
        bulbs.texture = tex.bulbs[Math.floor(t * 3) % 3]!;
        crowdT = Math.max(0, crowdT - dt);
        crowd.texture = tex.crowd[crowdT > 0 ? Math.floor(t * 6) % 2 : Math.floor(t * 1.2) % 5 === 0 ? 1 : 0]!;
        crowd.transform.y = HORIZON + 14 + (crowdT > 0 ? -Math.abs(Math.sin(t * 12)) * 1.5 : 0);
        rocketT -= dt;
        if (rocketT <= 0) {
            rocketT = state === 'done' ? rnd(0.2, 0.5) : rnd(2.5, 5);
            firework();
        }
    };

    const drawHud = () => {
        const on = state !== 'title' && state !== 'permiso' && state !== 'story';
        hudBits.forEach((s) => (s.visible = on));
        velText.text = vel >= MAX_VEL ? 'VEL ¡!' : 'VEL ' + vel;
        tint(velBox, vel >= MAX_VEL ? (Math.floor(t * 6) % 2 ? '#c8202c' : '#ff6a3a') : '#c8202c');
        hats.forEach((h, i) => tint(h, '#ffffff', i < lives ? 1 : 0.18));
        const th = theta();
        bubble.transform.x = W / 2 + clamp(th / LIMIT, -1, 1) * 70;
        tint(bubble, Math.abs(th) > SAFE ? (Math.floor(t * 12) % 2 ? '#ff8080' : '#ffffff') : '#ffffff');
        gripFill.width = Math.max(0, 148 * grip);
        tint(gripFill, grip > 0.6 ? TORO.mint : grip > 0.3 ? TORO.gold : TORO.red);
        strengthFill.width = Math.max(0, 148 * strength);
        tint(strengthFill, gripping ? '#ffffff' : TORO.sky);
        scoreText.text = String(Math.floor(score));
        bestText.text = 'récord ' + Math.max(st.toro, Math.floor(score));
        const secs = Math.ceil(rideLeft);
        timeText.text = String(secs);
        tint(timeText, secs <= 3 && state === 'ride' ? (Math.floor(t * 8) % 2 ? '#ffffff' : TORO.red) : TORO.gold);
        // Don Chilo
        const showChilo = on || state === 'story';
        chilo.visible = chiloBack.visible = showChilo && state !== 'story';
        const talking = sayT > 0 && state !== 'story';
        chilo.texture = tex.chilo[talking ? mood : 'habla'][talking && Math.floor(t * 9) % 2 ? 1 : 0]!;
        for (const s of [bubbleBox, bubbleTail, bubbleText]) s.visible = talking && chilo.visible;
        if (talking) {
            bubbleBox.width = bubbleText.text.length * 7.2 + 10;
        }
    };

    const titleOptions = () => (MOBILE ? ['Inclinando el teléfono', 'Con la cruceta'] : ['Jugar']);
    const pauseOptions = () => {
        const o: string[] = ['Seguir'];
        if (modo === 'tilt') o.push('Recalibrar el centro');
        if (MOBILE && haySensor()) o.push('Control: ' + (modo === 'tilt' ? 'inclinación' : 'cruceta'));
        if (modo === 'tilt') o.push('Sensibilidad: ' + SENS[st.toroSens]!.name);
        o.push('Salir al menú');
        return o;
    };

    const storyPanels = () => [
        '¡Buenas noches, Masaya! Bienvenidos a las fiestas patronales de San Jerónimo. ¡Llegó la hora del toro mecánico!',
        'Les presento a El Chúcaro: tres quintales de hierro y cuero que nadie ha domado. ¿Quién se anima? ¡Mayra, la de Nindirí!',
        (modo === 'tilt'
            ? 'Incliná el teléfono al revés del toro para que Mayra no se caiga. '
            : MOBILE
              ? 'Inclinala con la cruceta, al revés del toro, para que no se caiga. '
              : 'Inclinala con las flechas o con el ratón, al revés del toro. ') +
            'Cuando resople, agarrate con A. Y si sos valiente, mantené B y sacudí el sombrero: ¡puntos dobles!',
    ];

    const drawOverlay = () => {
        const title = state === 'title';
        const on = title || state === 'permiso' || state === 'calib' || (state === 'over' && stateTime > 1.6) || paused;
        shade.visible = on;
        for (const s of [big, sub, info, prompt, prompt2]) s.visible = on;
        titleBits.forEach((s) => (s.visible = title));
        const story = state === 'story';
        storyBits.forEach((s) => (s.visible = story));
        const blink = Math.floor(t * 2) % 2 === 0;
        const opts = paused ? pauseOptions() : title ? titleOptions() : [];
        menuLines.forEach((m, i) => {
            m.visible = on && i < opts.length;
            if (!m.visible) return;
            const sel = paused ? pauseSel : titleSel;
            m.text = (i === sel ? '▶ ' : '   ') + opts[i]! + (i === sel ? ' ◀' : '   ');
            tint(m, i === sel ? TORO.gold : '#d8d0f0');
            m.transform.y = (title ? 122 : 70) + i * 15;
        });
        if (story) {
            const text = storyPanels()[panel]!;
            storySays.text = text.slice(0, Math.floor(typed));
            storyMore.visible = typed >= text.length && blink;
            storyFace.texture = tex.chilo[panel === 1 ? 'grita' : 'habla'][typed < text.length && Math.floor(t * 9) % 2 ? 1 : 0]!;
            return;
        }
        if (!on) return;
        tint(shade, '#10081c', title ? 0.35 : state === 'calib' && !paused ? 0.3 : 0.72);
        sub.transform.y = 58;
        prompt.transform.y = 176;
        prompt2.transform.y = 194;
        if (title) {
            big.text = '';
            titleText.transform.y = 12 + Math.sin(t * 3);
            info.text = 'Aguantá en El Chúcaro de las fiestas';
            info.transform.y = 64;
            sub.text = 'Récord: ' + (st.toro || '-') + '   ·   Velocidad domada: ' + (st.toroVel || '-');
            sub.transform.y = 160;
            prompt.text = '';
            prompt2.text = MOBILE ? 'A: jugar   ·   B: volver al menú' : 'Enter o clic: jugar   ·   Shift: menú';
            prompt2.transform.y = 196;
        } else if (paused) {
            big.text = 'Pausa';
            sub.text = '';
            info.text = '';
            prompt.text = '';
            prompt2.text = MOBILE ? 'A: aceptar  ·  START: seguir  ·  B: menú' : 'Enter: aceptar  ·  P: seguir  ·  Shift: menú';
        } else if (state === 'permiso') {
            big.text = 'Sensor de movimiento';
            sub.text =
                sensor.estado === 'negado'
                    ? 'No se pudo usar el sensor. Si tu teléfono preguntó, permite "Movimiento y orientación". Toca A para intentar otra vez.'
                    : sensor.estado === 'sin-sensor'
                      ? 'Este navegador no da el sensor de movimiento (hace falta una dirección https).'
                      : 'Si tu teléfono pregunta, toca "Permitir" para equilibrar inclinándolo.';
            info.text = '';
            prompt.text = '';
            prompt2.text = MOBILE ? 'B: jugar con la cruceta' : 'Shift: jugar con el teclado';
        } else if (state === 'calib') {
            big.text = '';
            sub.text = 'Sostené el teléfono derecho, como lo vas a jugar, y tocá A para fijar el centro.';
            sub.transform.y = TOP + 34;
            info.text = '';
            prompt.text = blink ? 'A: centrar' : '';
            prompt.transform.y = TOP + 70;
            prompt2.text = '';
        } else {
            big.text = '¡Se acabaron los sombreros!';
            sub.text = 'Llegaste a la velocidad ' + vel + (vel >= MAX_VEL ? ' (¡la máxima!)' : '') + '.';
            info.text = 'Puntos: ' + Math.floor(score) + '\nRécord: ' + Math.max(st.toro, Math.floor(score)) + '\nVelocidad domada: ' + Math.max(st.toroVel, vel - 1);
            info.transform.y = 90;
            prompt.text = blink ? (MOBILE ? 'A: otra vez' : 'Enter: otra vez') : '';
            prompt2.text = MOBILE ? 'B: volver al menú' : 'Shift: volver al menú';
        }
    };

    const saveRecord = () => {
        const s = Math.floor(score);
        const done = vel - (state === 'done' ? 0 : 1);
        if (s > st.toro || done > st.toroVel)
            arcadeStore.set((x) => {
                x.toro = Math.max(x.toro, s);
                x.toroVel = Math.max(x.toroVel, done);
            });
    };

    const resetRider = () => {
        roll = rollTarget = lean = wobble = wobbleV = bump = bumpV = nod = 0;
        grip = 1;
        strength = 1;
        gripping = hatUp = false;
        slipped = false;
        flyingHat.on = false;
        flyingHat.s.visible = false;
        move = { kind: 'pausa', t: 0, dur: 0.8, dir: 1, hits: 0, next: 0, warned: false };
    };
    const newGame = () => {
        vel = FIRST_VEL;
        lives = LIVES;
        score = 0;
    };
    const startRide = () => {
        resetRider();
        rideLeft = RIDE;
        lastTick = 99;
        state = 'intro';
        stateTime = 0;
        music.fade(1, 0.4);
        const name = vel >= MAX_VEL ? '¡Velocidad máxima!' : 'Velocidad ' + vel;
        showBanner(name, 'aguantá ' + RIDE + ' segundos', TORO.gold, 2);
        say(vel === 1 ? '¡Suave para empezar!' : vel === 2 ? 'Ojo: cuando resople, ¡agarrate!' : vel === 3 ? 'Mirá las flechas: ¡te jala de lado!' : vel === 4 ? '¡Ahora se pone loco!' : vel >= MAX_VEL ? '¡A todo lo que da!' : '¡Más rápido, señores!', 'grita', 2);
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
        } else startRide();
    };
    const toManual = () => {
        modo = 'manual';
        desarmar();
    };

    // for headless tests: what is going on, without reading pixels
    (window as unknown as { __toro?: unknown }).__toro = { estado: () => state, lean: () => lean, roll: () => roll, theta, sensor: () => ({ ...sensor }), vel: () => vel, vidas: () => lives };

    if (MOBILE) armar();
    if (JUGAR) {
        newGame();
        startRide();
    }

    useUpdate((delta) => {
        const dt = Math.min(delta, 1 / 30);
        t += dt;
        stateTime += dt;
        const tap = pointer.justPressed() && (() => {
            const p = pointer.position();
            return !!p && p.worldX >= 0 && p.worldX <= W && p.worldY >= TOP && p.worldY <= BOTTOM;
        })();
        const a = actions.justPressed('fire') || (!MOBILE && keys.justPressed('Enter'));
        const back = actions.justPressed('dash');
        const pause = actions.justPressed('pause') && !keys.justPressed('Enter');
        const up = actions.justPressed('up');
        const down = actions.justPressed('down');

        updateScenery(dt);
        updateEffects(dt);
        updateHat(dt);
        sayT = Math.max(0, sayT - dt);
        bannerT = Math.max(0, bannerT - dt);
        for (const s of [banner, bannerShadow, banner2, banner2Shadow]) s.visible = bannerT > 0 && !paused;
        if (bannerT > 0) {
            const k = Math.min(1, bannerT * 3);
            banner.tint.a = banner2.tint.a = k;
            bannerShadow.tint.a = banner2Shadow.tint.a = k * 0.8;
        }

        if (state === 'title') {
            // the bull idles under the title
            roll = Math.sin(t * 1.4) * 0.12;
            lean = -roll * 0.8;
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
                sfx('whistle');
                if (MOBILE && titleSel === 0) {
                    modo = 'tilt';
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
            roll = Math.sin(t * 1.4) * 0.12;
            lean = -roll * 0.8;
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
                } else if (o.startsWith('Control')) {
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
                        s.toroSens = (s.toroSens + 1) % SENS.length;
                    });
                } else {
                    saveRecord();
                    desarmar();
                    return scene.change('Menu');
                }
            }
            if (modo === 'tilt' && (sensor.estado === 'sin-sensor' || sensor.estado === 'negado') && !paused) toManual();
        } else if (state === 'calib') {
            if (pause) {
                paused = true;
                pauseSel = 0;
            } else if ((a || tap) && stateTime > 0.25) {
                centrar();
                sfx('ding');
                if (afterCalib === 'intro') startRide();
                else {
                    state = calibFrom;
                    stateTime = 0;
                }
            }
        } else if (state === 'over') {
            updateFall(dt);
            if (stateTime > 1.6 && back) return scene.change('Menu');
            if (stateTime > 1.6 && (a || tap)) {
                newGame();
                startRide();
            }
        } else if (pause) {
            paused = true;
            pauseSel = 0;
            music.fade(0.3, 0.3);
        } else if (state === 'fall') {
            updateFall(dt);
            if (stateTime > 2.2 && (fall.landed || stateTime > 3.5)) {
                if (lives > 0) startRide();
                else {
                    state = 'over';
                    stateTime = 0;
                    sfx('over');
                    saveRecord();
                }
            }
        } else if (state === 'intro') {
            leanInput(dt);
            roll += (Math.sin(t * 9) * 0.02 - roll) * Math.min(1, dt * 6);
            if (stateTime > 2) {
                state = 'ride';
                stateTime = 0;
                sfx('whistle');
                crowdT = 1;
                say(pick(LINES.start), 'grita', 1.4);
                newMove();
            }
        } else if (state === 'ride') {
            gripping = (actions.isDown('fire') || (AUTO && move.kind === 'corcoveo' && move.next < warnTime() + 0.1)) && strength > 0;
            hatUp = !gripping && (actions.isDown('dash') || (AUTO && Math.abs(theta()) < 0.15 && move.kind !== 'tiron'));
            if (hatUp && hatT <= 0) {
                hatT = 2.5;
                say(pick(LINES.hat), 'grita', 1);
                crowdT = Math.max(crowdT, 0.8);
            }
            hatT -= dt;
            leanInput(dt);
            updateBull(dt);
            updateBalance(dt);
            if (state === 'ride') {
                // points: for every second up there, more when she is straight and with the hat up
                const straight = Math.abs(theta()) < 0.2;
                score += 10 * vel * dt * (straight ? 2 : 1) * (hatUp ? 2 : 1);
                goodT = straight ? goodT + dt : 0;
                if (goodT > 3 && sayT <= 0) {
                    goodT = 0;
                    say(pick(LINES.good), 'grita', 1.2);
                    crowdT = 1;
                }
                rideLeft -= dt;
                const secs = Math.ceil(rideLeft);
                if (secs <= 3 && secs < lastTick && secs > 0) sfx('tick');
                lastTick = secs;
                if (rideLeft <= 0) {
                    rideLeft = 0;
                    state = 'done';
                    stateTime = 0;
                    gripping = hatUp = false;
                    const bonus = 300 * vel;
                    const clean = !slipped ? 500 * vel : 0;
                    score += bonus + clean;
                    sfx('clear');
                    sfx('cheer');
                    crowdT = 3;
                    flashT = 0.3;
                    confetti();
                    rocketT = 0;
                    showBanner(clean ? '¡Monta limpia!' : '¡Aguantaste!', '+' + (bonus + clean) + ' puntos', clean ? TORO.mint : TORO.gold, 2.6);
                    say(pick(LINES.done), 'grita', 2.4);
                    saveRecord();
                }
            }
        } else if (state === 'done') {
            roll += (0 - roll) * Math.min(1, dt * 2);
            lean += (0 - lean) * Math.min(1, dt * 2);
            wobble += (0 - wobble) * Math.min(1, dt * 3);
            hatUp = stateTime < 2;
            bumpV += (-bump * 180 - bumpV * 10) * dt;
            bump += bumpV * dt;
            if (stateTime > 3) {
                vel = Math.min(MAX_VEL, vel + 1);
                startRide();
            }
        }

        drawBull();
        drawHud();
        drawOverlay();
        warn.visible &&= !paused;
    });
    return createScene();
};
