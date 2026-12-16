// SOPLA EL BARRILETE: an arcade glider, original to this console, played by blowing into the
// phone's microphone. The summer kite festival of San Juan del Sur and the wind has died: Nayeli
// keeps El Colibrí, the kite her grandfather made, in the air by blowing at it. Blow (or hold A)
// to lift it, stop to let it sink, catch ribbons for its tail (the longer the tail, the more each
// one is worth) and keep clear of palms, gulls, power cables, zopilotes, storm clouds and the
// feria's rockets. Four afternoons of story and an endless free flight.
import { createScene, createSprite, createText, getColor, useActions, useCleanup, useKeyboard, usePointer, useScene, useSound, useUpdate } from 'nacatamalon';
import type { TColor, TSprite, TText, TTexture } from 'nacatamalon';
import { bloom, usePostProcess } from 'nacatamalon/effects';
import { createPixelTexture, createPixels } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { MOBILE, SX, SY, sobreControl } from '../layout';
import { MENU_PAD, SCREEN_H, SCREEN_W } from '../screen';
import {
    LOOKS, PALM_H, SOPLO, drawBird, drawBow, drawCloud, drawDot, drawFace, drawGlow, drawGround, drawGust, drawMic, drawNayeli, drawPalm, drawPatch, drawPost, drawRibbon, drawRidge, drawRocket, drawSea, drawSky, drawStar, drawStorm, drawSun,
    drawTown, drawVignette, drawWheel,
} from '../arcade/soplo-art';
import type { TWho } from '../arcade/soplo-art';
import { BOW_COLORS, KITE_TIE, drawKite } from '../arcade/soplo-icon';
import { line as pxLine } from '../arcade/eco-icon';
import { SFX, decay, sound, sweep } from '../arcade/synth';
import { apagar, armar, desarmar, hayMic, mic } from '../arcade/soplo-mic';
import { soploStore } from '../arcade/soplo-store';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';
import { composeSong } from '../music';
import type { TTheme } from '../music';

const SOPLO_THEME: TTheme = { root: 45, minor: false, tempo: 116, chords: [[0, 'M'], [9, 'm'], [5, 'M'], [7, 'M']], drums: 'groove', duty: 0.25 };

const W = SCREEN_W;
const TOP = -MENU_PAD;
const BOTTOM = 216 + MENU_PAD;
const HUD_H = 20;
const GROUND_H = 18;
const GROUND_Y = BOTTOM - GROUND_H;
/** The highest the string lets the kite go, and the lowest before it drags on the ground. */
const SKY_TOP = TOP + HUD_H + 14;
const FLOOR = GROUND_Y - 13;
/** Where the kite flies across the screen, and where Nayeli runs. */
const KITE_X = 150;
const NAY_X = 40;
const TAU = Math.PI * 2;
/** Length of each afternoon, in pixels flown. */
const LEN = 2700;
const TARDES = LOOKS.length;
const LIVES = 3;
const MAX_TAIL = 16;
const SPAN = 112;
/** The kite's physics: what pulls it down, what a full breath lifts. */
const GRAVITY = 160;
const LIFT = 360;

// test params: ?juego=soplo&tarde=3 starts in that afternoon, &jugar skips the title and the
// story, &libre the free flight, &auto flies by itself, &dios never breaks, &mudo no music
const QUERY = new URLSearchParams(location.search);
const FIRST = Math.max(1, Math.min(TARDES, Math.floor(Number(QUERY.get('tarde')) || 1))) - 1;
const AUTO = QUERY.has('auto');
const DIOS = QUERY.has('dios');
const JUGAR = QUERY.has('jugar');
const LIBRE = QUERY.has('libre');

type TState = 'title' | 'permiso' | 'calib' | 'story' | 'intro' | 'fly' | 'fall' | 'done' | 'over' | 'fin';
type TKind = 'ribbon' | 'patch' | 'palm' | 'bird' | 'cable' | 'storm' | 'gust' | 'rocket';
type TThing = {
    on: boolean;
    kind: TKind;
    wx: number;
    y: number;
    vx: number;
    vy: number;
    t: number;
    /** Kind's own numbers: ribbon colour, bird type, post height, cable sag, gust direction, rocket fuse. */
    a: number;
    b: number;
    done: boolean;
    s: TSprite;
    s2: TSprite;
    s3: TSprite;
    arrows: TSprite[];
};
type TPart = { s: TSprite; on: boolean; x: number; y: number; vx: number; vy: number; g: number; drag: number; life: number; max: number; spin: number };
type TPop = { label: TText; on: boolean; life: number; x: number; y: number };
type TLine = { who: TWho; text: string };

const STORY: TLine[][] = [
    [
        { who: 'isidro', text: 'Nayeli, mañana es el Festival de Barriletes de San Juan del Sur. El Colibrí está listo: carrizo, papel de china y engrudo.' },
        { who: 'nayeli', text: '¡Abuelo, mirá el mar! El viento se calmó. Así no sube ni un zopilote.' },
        { who: 'isidro', text: 'Cuando yo era chavalo y no había viento, le soplábamos. Soplale fuerte y no lo soltés.' },
        { who: 'isidro', text: 'Juntá cintas para la cola: entre más larga, más vale cada una. Y ojo con las palmeras y las gaviotas.' },
    ],
    [
        { who: 'jueza', text: 'Soy Doña Meche, la jueza. Para llegar a la final hay que cruzar el pueblo volando, sin enredarse.' },
        { who: 'isidro', text: 'En el pueblo están los cables de la luz. Pasá por arriba o por abajo, pero no los toqués.' },
        { who: 'nayeli', text: 'Y los zopilotes están sentados en los cables... ¡ya me vieron!' },
    ],
    [
        { who: 'isidro', text: 'En la loma del Cristo sí hay viento, pero loco: ráfagas que suben y ráfagas que bajan.' },
        { who: 'isidro', text: 'Las flechas te dicen para dónde jala el aire. Y esas nubes negras soplan para abajo: no te les metás.' },
        { who: 'nayeli', text: 'Ya casi no tengo aire, abuelo... ¡pero no lo suelto!' },
    ],
    [
        { who: 'nayeli', text: '¡Ya es de noche y empezó la feria! Están tirando cohetes.' },
        { who: 'jueza', text: 'La final es sobre la feria. El barrilete que llegue con la cola más bonita, gana.' },
        { who: 'isidro', text: 'Donde veás la marca roja en el suelo va a salir un cohete. Soplá con calma, chavala.' },
    ],
];
const FINAL: TLine[] = [
    { who: 'jueza', text: '¡Damas y caballeros! El premio del festival es para El Colibrí... ¡y para Nayeli!' },
    { who: 'nayeli', text: '¡Abuelo! ¡Ganamos soplando!' },
    { who: 'isidro', text: 'Ya ves, chavala: cuando no hay viento, el viento lo ponés vos.' },
];
const WHO_NAME: Record<TWho, string> = { nayeli: 'Nayeli', isidro: 'Don Isidro', jueza: 'Doña Meche' };
const WHO_COLOR: Record<TWho, string> = { nayeli: SOPLO.gold, isidro: SOPLO.mint, jueza: SOPLO.lilac };

const SOUNDS = {
    ribbon: () => sound({ len: 0.12, freq: sweep(900, 1500), wave: 'square', duty: 0.25, env: decay(1.4), vol: 0.14 }, { len: 0.12, freq: (t) => (t < 0.4 ? 0 : 1800), wave: 'sine', env: decay(1), vol: 0.1 }),
    patch: () => sound({ len: 0.4, freq: (t) => [660, 880, 1100, 1320][Math.min(3, Math.floor(t * 4))]!, wave: 'square', duty: 0.25, env: (t) => 1 - t * 0.6, vol: 0.14 }),
    rip: () => sound({ len: 0.3, noise: () => 1, noiseTone: (t) => 0.9 - t * 0.6, env: (t) => Math.pow(1 - t, 1.4) * (0.6 + Math.sin(t * 90) * 0.4), vol: 0.35 }, { len: 0.2, freq: sweep(400, 120), wave: 'saw', env: decay(1.5), vol: 0.12 }),
    flap: () => sound({ len: 0.12, noise: () => 1, noiseTone: () => 0.25, env: (t) => Math.sin(t * Math.PI), vol: 0.2 }),
    caw: () => sound({ len: 0.25, freq: (t) => 380 - t * 120 + Math.sin(t * 80) * 40, wave: 'saw', env: (t) => Math.sin(t * Math.PI), vol: 0.1 }),
    zap: () => sound({ len: 0.35, noise: () => 1, noiseTone: () => 0.95, env: decay(2), vol: 0.3 }, { len: 0.2, freq: sweep(1800, 200), wave: 'square', duty: 0.125, env: decay(2), vol: 0.1 }),
    launch: () => sound({ len: 0.45, noise: () => 1, noiseTone: (t) => 0.2 + t * 0.6, env: (t) => Math.min(1, t * 8) * (1 - t), vol: 0.2 }),
    boom: () => sound({ len: 0.5, noise: () => 1, noiseTone: (t) => 0.5 - t * 0.4, env: decay(1.6), vol: 0.32 }, { len: 0.3, freq: sweep(120, 40), wave: 'sine', env: decay(1.5), vol: 0.4 }),
    whoosh: () => sound({ len: 0.5, noise: () => 1, noiseTone: (t) => 0.1 + Math.sin(t * Math.PI) * 0.35, env: (t) => Math.sin(t * Math.PI), vol: 0.22 }),
    blip: () => sound({ len: 0.05, freq: () => 880, duty: 0.25, env: decay(2), vol: 0.12 }),
    tick: () => sound({ len: 0.04, freq: () => 1320, duty: 0.25, env: decay(2.5), vol: 0.1 }),
    clear: SFX.clear,
    over: SFX.death,
};

export const Soplo = () => {
    usePostProcess(bloom({ threshold: 0.8, intensity: 0.55, radius: 6 }));
    useScreenLook();
    useScreenOffset(MENU_PAD);
    const actions = useActions();
    const keys = useKeyboard();
    const pointer = usePointer();
    const scene = useScene();
    const music = useBackgroundMusic(composeSong(SOPLO_THEME, 23));
    if (QUERY.has('mudo')) music.fade(0, 0);
    const snd = Object.fromEntries(Object.entries(SOUNDS).map(([k, f]) => [k, useSound(f(), { volume: 0.9 })])) as Record<keyof typeof SOUNDS, ReturnType<typeof useSound>>;
    const sfx = (name: keyof typeof SOUNDS, vol = 0.9) => {
        snd[name].setVolume(vol);
        snd[name].play();
    };

    // ---------- textures (they can't be made from an update) ----------
    const tx = (p: TPixels) => createPixelTexture(p);
    const looks = LOOKS.map((look, i) => ({
        sky: tx(drawSky(W, SCREEN_H, look)),
        sun: tx(drawSun(look.night ? 9 : 14, look.sun, look.night)),
        clouds: [0, 1, 2].map((k) => tx(drawCloud(i * 10 + k, look.cloud, 48 + k * 10, 16 + k * 2))),
        far: tx(i === 0 ? drawRidge(W, 70, 3, look.far, 34, 10, 1.6, 0.25) : i === 2 ? drawRidge(W, 90, 8, look.far, 30, 16, 1.2, 0.3) : drawRidge(W, 70, 5 + i, look.far, 36, 9, 1.4, 0.15)),
        near: tx(i === 0 ? drawSea(W, 34, look) : i === 1 ? drawTown(W, 46, 4, false) : i === 2 ? drawRidge(W, 50, 12, look.near, 18, 8, 1.4, 0.2) : drawTown(W, 46, 7, true)),
        ground: tx(drawGround(W, GROUND_H, look, i)),
    }));
    const cableTex = [10, 16, 22].map((sag) => {
        const p = createPixels(SPAN + 2, sag + 12);
        for (let x = 0; x <= SPAN; x++) {
            const f = x / SPAN;
            const y = sag * 4 * f * (1 - f);
            pxLine(p, x, y + 1, x + 1, sag * 4 * ((x + 1) / SPAN) * (1 - (x + 1) / SPAN) + 1, '#1a1033');
            pxLine(p, x, y + 7, x + 1, sag * 4 * ((x + 1) / SPAN) * (1 - (x + 1) / SPAN) + 7, '#1a1033', 0.85);
        }
        return tx(p);
    });
    const POST_H = [64, 80, 96];
    const tex = {
        kite: tx(drawKite()),
        kiteTorn: tx(drawKite(true)),
        bows: BOW_COLORS.map((_, i) => tx(drawBow(i))),
        nayeli: [0, 1, 2].map((f) => tx(drawNayeli(f))),
        palms: [1, 2, 3].map((s) => tx(drawPalm(s))),
        gull: [0, 1].map((f) => tx(drawBird('gaviota', f))),
        zop: [0, 1].map((f) => tx(drawBird('zopilote', f))),
        posts: [false, true].map((dark) => POST_H.map((h) => tx(drawPost(h, dark)))),
        storm: [0, 1].map((f) => tx(drawStorm(f))),
        rocket: [0, 1, 2].map((f) => tx(drawRocket(f))),
        ribbon: BOW_COLORS.map((c) => [0, 1, 2, 3].map((f) => tx(drawRibbon(c, f)))),
        patch: tx(drawPatch()),
        gust: tx(drawGust()),
        dot: tx(drawDot()),
        bit: tx(drawDot(2, 2)),
        glow: tx(drawGlow(8)),
        wheel: [0, 1].map((f) => tx(drawWheel(34, f))),
        vignette: tx(drawVignette(W, SCREEN_H, 0.55)),
        star: [false, true].map((on) => tx(drawStar(on))),
        mic: [false, true].map((on) => tx(drawMic(on))),
        faces: Object.fromEntries((['nayeli', 'isidro', 'jueza'] as TWho[]).map((w) => [w, [false, true].map((talk) => tx(drawFace(w, talk)))])) as Record<TWho, TTexture[]>,
        miniKite: tx((() => {
            const p = createPixels(9, 11);
            for (let y = 0; y < 11; y++) {
                const hw = y <= 4 ? (y / 4) * 4 : ((10 - y) / 6) * 4;
                for (let x = 0; x < 9; x++) if (Math.abs(x - 4) <= hw) pxLine(p, x, y, x, y, y <= 4 ? (x < 4 ? SOPLO.pink : SOPLO.teal) : x < 4 ? SOPLO.gold : SOPLO.violet);
            }
            return p;
        })()),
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

    // ---------- the scenery: two copies of each layer side by side, scrolling ----------
    const sky = createSprite({ texture: looks[0]!.sky, anchor: { x: 0, y: 0 }, transform: { y: TOP }, zIndex: -100 });
    const sun = createSprite({ texture: looks[0]!.sun, anchor: { x: 0.5, y: 0.5 }, zIndex: -96 });
    const cloudS = Array.from({ length: 5 }, (_, i) => ({ s: createSprite({ texture: looks[0]!.clouds[i % 3]!, anchor: { x: 0.5, y: 0.5 }, zIndex: -92 }), x: rnd(0, W), y: TOP + 30 + i * 14 + rnd(0, 8), k: 0.06 + i * 0.025 }));
    const wheel = createSprite({ texture: tex.wheel[0]!, anchor: { x: 0.5, y: 1 }, zIndex: -82, visible: false });
    const layer = (z: number, h: number) => [0, 1].map(() => createSprite({ texture: looks[0]!.far, anchor: { x: 0, y: 1 }, transform: { y: h }, zIndex: z }));
    const far = layer(-85, GROUND_Y - 22);
    const near = layer(-80, GROUND_Y);
    const ground = layer(-15, BOTTOM);
    const vignette = createSprite({ texture: tex.vignette, anchor: { x: 0, y: 0 }, transform: { y: TOP }, zIndex: 30, tint: 'rgba(255,255,255,0.6)' });
    let lookI = -1;
    const setLook = (i: number) => {
        if (i === lookI) return;
        lookI = i;
        const L = looks[i]!;
        sky.texture = L.sky;
        sun.texture = L.sun;
        sun.transform.x = LOOKS[i]!.night ? W * 0.8 : W * 0.7;
        sun.transform.y = TOP + SCREEN_H * LOOKS[i]!.sunY;
        cloudS.forEach((c, k) => (c.s.texture = L.clouds[k % 3]!));
        for (const s of far) s.texture = L.far;
        for (const s of near) s.texture = L.near;
        for (const s of ground) s.texture = L.ground;
        wheel.visible = !!LOOKS[i]!.night;
        tint(vignette, '#ffffff', LOOKS[i]!.night ? 1 : 0.45);
    };
    setLook(0);
    const scrollLayer = (pair: TSprite[], x: number) => {
        const o = -(((x % W) + W) % W);
        pair[0]!.transform.x = Math.round(o);
        pair[1]!.transform.x = Math.round(o) + W;
    };

    // ---------- the things in the sky ----------
    const things: TThing[] = Array.from({ length: 70 }, () => ({
        on: false, kind: 'ribbon', wx: 0, y: 0, vx: 0, vy: 0, t: 0, a: 0, b: 0, done: false,
        s: createSprite({ texture: tex.dot, anchor: { x: 0.5, y: 0.5 }, visible: false }),
        s2: createSprite({ texture: tex.dot, anchor: { x: 0.5, y: 1 }, visible: false }),
        s3: createSprite({ texture: tex.dot, anchor: { x: 0.5, y: 1 }, visible: false }),
        arrows: Array.from({ length: 5 }, () => createSprite({ texture: tex.gust, anchor: { x: 0.5, y: 0.5 }, zIndex: -5, visible: false, tint: 'rgba(255,255,255,0.5)' })),
    }));
    const add = (kind: TKind, wx: number, y: number, a = 0, b = 0) => {
        const o = things.find((q) => !q.on);
        if (!o) return null;
        Object.assign(o, { on: true, kind, wx, y, vx: 0, vy: 0, t: Math.random() * 10, a, b, done: false });
        const s = o.s;
        s.visible = true;
        s.transform.rotation = 0;
        s.transform.scaleX = s.transform.scaleY = 1;
        s.blend = 'alpha';
        tint(s, '#ffffff');
        s.anchor = { x: 0.5, y: 0.5 };
        o.s2.visible = o.s3.visible = false;
        for (const ar of o.arrows) ar.visible = false;
        if (kind === 'ribbon') {
            s.texture = tex.ribbon[a]![0]!;
            s.zIndex = 7;
        } else if (kind === 'patch') {
            s.texture = tex.patch;
            s.zIndex = 7;
        } else if (kind === 'palm') {
            s.texture = tex.palms[a]!;
            s.anchor = { x: 0.5, y: 1 };
            s.zIndex = -18;
        } else if (kind === 'bird') {
            s.texture = (a ? tex.zop : tex.gull)[0]!;
            s.zIndex = 9;
            o.vx = -(a ? rnd(18, 34) : rnd(28, 46));
        } else if (kind === 'cable') {
            s.texture = cableTex[b]!;
            s.anchor = { x: 0, y: 0 };
            s.zIndex = -16;
            const dark = lookI === 3 ? 1 : 0;
            for (const p of [o.s2, o.s3]) {
                p.texture = tex.posts[dark]![a]!;
                p.zIndex = -17;
                p.visible = true;
            }
        } else if (kind === 'storm') {
            s.texture = tex.storm[0]!;
            s.zIndex = 10;
        } else if (kind === 'gust') {
            s.visible = false;
            o.arrows.forEach((ar, k) => {
                ar.visible = true;
                ar.transform.rotation = a > 0 ? 0 : Math.PI;
                ar.transform.y = SKY_TOP + ((k + 0.5) / o.arrows.length) * (FLOOR - SKY_TOP);
            });
        } else if (kind === 'rocket') {
            s.texture = tex.rocket[0]!;
            s.zIndex = 9;
            s.visible = false;
            // the red mark on the ground where it will come out
            o.s2.texture = tex.bit;
            o.s2.zIndex = -14;
            o.s2.visible = true;
            o.s2.transform.scaleX = 4;
            o.s2.transform.scaleY = 1.5;
            tint(o.s2, '#ff3a5a');
        }
        return o;
    };
    const drop = (o: TThing) => {
        o.on = false;
        o.s.visible = o.s2.visible = o.s3.visible = false;
        for (const ar of o.arrows) ar.visible = false;
    };
    /** Where a cable span's wire is at world x (top wire), and the post height. */
    const cableAt = (o: TThing, wx: number) => {
        const f = (wx - o.wx) / SPAN;
        const sag = [10, 16, 22][o.b]!;
        return GROUND_Y - POST_H[o.a]! + 4 + sag * 4 * f * (1 - f);
    };
    /** Whether a thing would hit the kite at (wx, y), with a margin (bigger for the autopilot). */
    const hits = (o: TThing, wx: number, y: number, m = 0) => {
        const dx = wx - o.wx;
        switch (o.kind) {
            case 'palm': {
                const crownY = GROUND_Y - PALM_H + 16;
                if (Math.hypot(dx, (y - crownY) * 1.3) < 18 + m) return true;
                return Math.abs(dx) < 5 + m && y > crownY;
            }
            case 'bird':
                return Math.hypot(dx, y - o.y) < (o.a ? 11 : 9) + m;
            case 'cable': {
                if (Math.abs(dx) < 5 + m && y > GROUND_Y - POST_H[o.a]! - m) return true;
                if (Math.abs(dx - SPAN) < 5 + m && y > GROUND_Y - POST_H[o.a]! - m) return true;
                if (dx < 0 || dx > SPAN) return false;
                const cy = cableAt(o, wx);
                return y > cy - 6 - m && y < cy + 12 + m;
            }
            case 'storm':
                return Math.hypot(dx, (y - o.y) * 1.4) < 24 + m;
            case 'rocket':
                return o.b === 1 && Math.hypot(dx, y - o.y) < 7 + m;
            default:
                return false;
        }
    };

    // ---------- the kite, its tail and its string ----------
    const kite = createSprite({ texture: tex.kite, anchor: { x: KITE_TIE.x / 21, y: KITE_TIE.y / 27 }, zIndex: 8 });
    const bows = Array.from({ length: MAX_TAIL }, (_, i) => createSprite({ texture: tex.bows[i % tex.bows.length]!, anchor: { x: 0.5, y: 0.5 }, zIndex: 7, visible: false }));
    const tailPts = Array.from({ length: MAX_TAIL + 1 }, () => ({ x: KITE_X, y: 100 }));
    const stringDots = Array.from({ length: 44 }, () => createSprite({ texture: tex.dot, anchor: { x: 0.5, y: 0.5 }, zIndex: 6, tint: 'rgba(255,243,220,0.8)' }));
    const nayeli = createSprite({ texture: tex.nayeli[0]!, anchor: { x: 0.5, y: 1 }, transform: { x: NAY_X, y: GROUND_Y + 1 }, zIndex: 5 });
    const nayShadow = createSprite({ width: 14, height: 2, anchor: { x: 0.5, y: 0.5 }, transform: { x: NAY_X, y: GROUND_Y + 1 }, tint: 'rgba(0,0,0,0.25)', zIndex: 4 });

    // the breath you can see: wind lines streaming from the left to the kite
    const winds = Array.from({ length: 26 }, () => ({ s: createSprite({ texture: tex.dot, anchor: { x: 0, y: 0.5 }, zIndex: 3, visible: false }), on: false, x: 0, y: 0, v: 0, len: 0 }));
    let windAcc = 0;
    const blowLine = (strength: number, y0: number) => {
        const w = winds.find((q) => !q.on);
        if (!w) return;
        Object.assign(w, { on: true, x: -20, y: y0 + rnd(-30, 30), v: 260 + strength * 220, len: 6 + strength * 14 });
        w.s.visible = true;
        w.s.transform.scaleX = w.len;
        tint(w.s, '#ffffff', 0.25 + strength * 0.45);
    };

    // ---------- effects ----------
    const parts: TPart[] = Array.from({ length: 150 }, () => ({
        s: createSprite({ texture: tex.bit, anchor: { x: 0.5, y: 0.5 }, zIndex: 12, visible: false }),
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
    const FIRE = [SOPLO.pink, SOPLO.gold, SOPLO.teal, SOPLO.mint, SOPLO.lilac, '#ffffff'];
    const firework = (x: number, y: number, n = 26) => {
        const c = pick(FIRE);
        for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + rnd(-0.05, 0.05);
            const v = rnd(45, 70);
            part(tex.bit, x, y, Math.cos(a) * v, Math.sin(a) * v, { g: 30, drag: 1.4, life: rnd(0.9, 1.4), add: true, color: c, z: 11 });
        }
        part(tex.glow, x, y, 0, 0, { life: 0.35, add: true, color: c, z: 11, scale: 2.4 });
    };
    const pops: TPop[] = Array.from({ length: 8 }, () => ({ label: createText({ text: '', anchor: { x: 0.5, y: 0.5 }, tint: '#ffffff', zIndex: 60, visible: false, font: 'nacatamalon:thin' }), on: false, life: 0, x: 0, y: 0 }));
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
    let flashColor = '#ffffff';
    let shake = 0;

    // ---------- HUD ----------
    const hudY = TOP + 4;
    const hudBack = createSprite({ width: W, height: HUD_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(20,15,46,0.7)', zIndex: 38 });
    const hudLine = createSprite({ width: W, height: 1, anchor: { x: 0, y: 0 }, transform: { y: TOP + HUD_H }, tint: 'rgba(255,95,162,0.6)', zIndex: 38 });
    const lifeIcons = Array.from({ length: 5 }, (_, i) => createSprite({ texture: tex.miniKite, anchor: { x: 0, y: 0 }, transform: { x: 5 + i * 11, y: hudY + 1 }, zIndex: 41 }));
    const micIcon = createSprite({ texture: tex.mic[1]!, anchor: { x: 0, y: 0 }, transform: { x: 62, y: hudY - 1, scaleX: 0.7, scaleY: 0.7 }, zIndex: 41 });
    const BREATH_X = 76;
    const BREATH_W = 70;
    const breathBack = createSprite({ width: BREATH_W + 2, height: 7, anchor: { x: 0, y: 0 }, transform: { x: BREATH_X - 1, y: hudY + 3 }, tint: '#0b0620', zIndex: 40 });
    const breathFill = createSprite({ width: 1, height: 5, anchor: { x: 0, y: 0 }, transform: { x: BREATH_X, y: hudY + 4 }, tint: SOPLO.teal, zIndex: 41 });
    // where the kite stays level
    const breathMark = createSprite({ width: 1, height: 9, anchor: { x: 0, y: 0 }, transform: { x: BREATH_X + Math.round(BREATH_W * (GRAVITY / LIFT)), y: hudY + 2 }, tint: SOPLO.cream, zIndex: 42 });
    const breathLabel = createText({ text: 'aire', anchor: { x: 0, y: 0 }, transform: { x: BREATH_X, y: hudY + 11 }, tint: '#b8a8e0', zIndex: 41, font: 'nacatamalon:thin' });
    const PROG_X = 172;
    const PROG_W = 112;
    const progBack = createSprite({ width: PROG_W, height: 3, anchor: { x: 0, y: 0.5 }, transform: { x: PROG_X, y: hudY + 6 }, tint: '#3a2f5e', zIndex: 40 });
    const progFill = createSprite({ width: 1, height: 3, anchor: { x: 0, y: 0.5 }, transform: { x: PROG_X, y: hudY + 6 }, tint: SOPLO.pink, zIndex: 41 });
    const progKite = createSprite({ texture: tex.miniKite, anchor: { x: 0.5, y: 0.5 }, transform: { x: PROG_X, y: hudY + 6 }, zIndex: 42 });
    const progLabel = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: PROG_X + PROG_W / 2, y: hudY + 9 }, tint: '#b8a8e0', zIndex: 41, font: 'nacatamalon:thin' });
    const scoreText = createText({ text: '0', anchor: { x: 1, y: 0 }, transform: { x: W - 5, y: hudY - 1 }, tint: '#ffffff', zIndex: 41 });
    const tailText = createText({ text: '', anchor: { x: 1, y: 0 }, transform: { x: W - 5, y: hudY + 9 }, tint: SOPLO.gold, zIndex: 41, font: 'nacatamalon:thin' });
    const hudBits: (TSprite | TText)[] = [hudBack, hudLine, breathBack, breathMark, micIcon, breathFill, breathLabel, progBack, progFill, progKite, progLabel, scoreText, tailText];

    // ---------- overlays ----------
    const banner = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: TOP + 62 }, tint: '#ffffff', zIndex: 66, visible: false });
    const bannerShadow = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2 + 2, y: TOP + 64 }, tint: SOPLO.ink, zIndex: 65, visible: false });
    const banner2 = createText({ text: '', anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: TOP + 82 }, tint: SOPLO.cream, zIndex: 66, visible: false });
    const banner2Shadow = createText({ text: '', anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2 + 1, y: TOP + 83 }, tint: SOPLO.ink, zIndex: 65, visible: false });
    let bannerT = 0;
    const showBanner = (a: string, b: string, color: string, time = 2) => {
        banner.text = bannerShadow.text = a;
        banner2.text = banner2Shadow.text = b;
        tint(banner, color);
        bannerT = time;
    };

    const shade = createSprite({ width: W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(20,15,46,0.6)', zIndex: 80, visible: false });
    const big = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 26 }, tint: SOPLO.gold, zIndex: 84 });
    const sub = createText({ text: '', style: { maxWidth: 330, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 50 }, tint: SOPLO.cream, zIndex: 84, font: 'nacatamalon:thin' });
    const info = createText({ text: '', style: { maxWidth: 330, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 118 }, tint: SOPLO.peach, zIndex: 84, font: 'nacatamalon:thin' });
    const prompt = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 178 }, tint: '#ffffff', zIndex: 84 });
    const prompt2 = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 195 }, tint: '#b8a8e0', zIndex: 84, font: 'nacatamalon:thin' });
    const menuLines = Array.from({ length: 6 }, (_, i) => createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 96 + i * 15 }, tint: '#ffffff', zIndex: 84, visible: false }));
    const stars = [0, 1, 2].map((i) => createSprite({ texture: tex.star[0]!, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2 + (i - 1) * 24, y: 96, scaleX: 1.3, scaleY: 1.3 }, zIndex: 85, visible: false }));
    // the big breath meter of the microphone test
    const meterBack = createSprite({ width: 182, height: 14, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: 128 }, tint: '#0b0620', zIndex: 84, visible: false });
    const meterFill = createSprite({ width: 1, height: 10, anchor: { x: 0, y: 0.5 }, transform: { x: W / 2 - 89, y: 128 }, tint: SOPLO.teal, zIndex: 85, visible: false });
    const meterMark = createSprite({ width: 2, height: 18, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2 - 89 + 178 * (GRAVITY / LIFT), y: 128 }, tint: SOPLO.cream, zIndex: 86, visible: false });
    const bigMic = createSprite({ texture: tex.mic[1]!, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: 96, scaleX: 2, scaleY: 2 }, zIndex: 85, visible: false });
    const meterBits = [meterBack, meterFill, meterMark];

    // the title
    const titleSmallShadow = createText({ text: 'SOPLA EL', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 + 1, y: 15 }, tint: SOPLO.ink, zIndex: 91 });
    const titleSmall = createText({ text: 'SOPLA EL', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 14 }, tint: SOPLO.cream, zIndex: 92 });
    const titleShadow = createText({ text: 'BARRILETE', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 + 2, y: 34 }, tint: '#6a1f5e', zIndex: 91 });
    const titleText = createText({ text: 'BARRILETE', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 32 }, tint: SOPLO.pink, zIndex: 92 });
    const titleBits = [titleSmallShadow, titleSmall, titleShadow, titleText];

    // the story box
    const storyY = BOTTOM - 76;
    const storyBox = createSprite({ width: W - 16, height: 66, anchor: { x: 0, y: 0 }, transform: { x: 8, y: storyY }, tint: 'rgba(20,15,46,0.94)', zIndex: 85, visible: false });
    const storyEdge = createSprite({ width: W - 16, height: 2, anchor: { x: 0, y: 0 }, transform: { x: 8, y: storyY }, tint: SOPLO.pink, zIndex: 86, visible: false });
    const storyFace = createSprite({ texture: tex.faces.isidro[0]!, anchor: { x: 0.5, y: 0.5 }, transform: { x: 40, y: storyY - 22, scaleX: 2, scaleY: 2 }, zIndex: 86, visible: false });
    const storyWho = createText({ text: '', anchor: { x: 0, y: 0 }, transform: { x: 74, y: storyY - 12 }, tint: SOPLO.gold, zIndex: 86, visible: false });
    const storySays = createText({ text: '', style: { maxWidth: W - 40 }, anchor: { x: 0, y: 0 }, transform: { x: 18, y: storyY + 10 }, tint: SOPLO.cream, zIndex: 86, font: 'nacatamalon:thin', visible: false });
    const storyMore = createText({ text: '▼', anchor: { x: 0, y: 0 }, transform: { x: W - 22, y: storyY + 52 }, tint: SOPLO.mint, zIndex: 86, font: 'nacatamalon:thin', visible: false });
    const storyBits = [storyBox, storyEdge, storyFace, storyWho, storySays, storyMore];

    // ---------- the game ----------
    const st = soploStore.state;
    mic.sens = st.sens;
    let state: TState = 'title';
    let stateTime = 0;
    let t = 0;
    let paused = false;
    let pauseSel = 0;
    let titleSel = 0;
    let titleTarde = Math.min(st.tardes, TARDES - 1);
    let calibThen: 'play' | 'pause' = 'play';
    let lines: TLine[] = [];
    let lineI = 0;
    let typed = 0;
    let afterStory: () => void = () => undefined;

    let libre = LIBRE;
    let tarde = FIRST;
    let dist = 0;
    let speed = 70;
    let ky = (SKY_TOP + FLOOR) / 2;
    let vy = 0;
    let angle = 0;
    let breath = 0;
    let lives = LIVES;
    let tail = 3;
    let score = 0;
    let runScore = 0;
    let caught = 0;
    let spawned = 0;
    let hitsTaken = 0;
    let hurtT = 0;
    let nextX = 0;
    let gustPush = 0;
    let lastTarde = -1;
    let runFrame = 0;
    let finishShown = false;
    let newRecord = false;
    /** Where the kite is across the screen: KITE_X in flight, off to the right on the title. */
    let kx = W - 60;

    const tardeOf = () => (libre ? Math.floor(dist / LEN) % TARDES : tarde);
    const mult = () => 1 + Math.floor(tail / 4);

    const resetFlight = () => {
        for (const o of things) if (o.on) drop(o);
        for (const p of parts) {
            p.on = false;
            p.s.visible = false;
        }
        dist = 0;
        ky = (SKY_TOP + FLOOR) / 2 - 10;
        vy = 0;
        lives = LIVES;
        tail = 3;
        runScore = 0;
        caught = 0;
        spawned = 0;
        hitsTaken = 0;
        hurtT = 0;
        nextX = W + 60;
        finishShown = false;
        lastTarde = -1;
        for (const p of tailPts) {
            p.x = KITE_X;
            p.y = ky;
        }
        setLook(tardeOf());
    };

    // ---------- making the course ahead ----------
    const ribbonArc = (x0: number, n: number, yMid: number, amp: number, step = 22) => {
        const c = Math.floor(Math.random() * BOW_COLORS.length);
        for (let i = 0; i < n; i++) {
            const y = clamp(yMid - Math.sin((i / Math.max(1, n - 1)) * Math.PI) * amp, SKY_TOP + 4, FLOOR - 4);
            if (add('ribbon', x0 + i * step, y, c)) spawned++;
        }
    };
    /** Lays the next piece of the course at nextX; returns how wide it was. */
    const layChunk = () => {
        const look = tardeOf();
        const prog = libre ? Math.min(1, dist / 12000) : dist / LEN;
        const x = nextX;
        const mid = rnd(SKY_TOP + 20, FLOOR - 30);
        type TChunk = 'ribbons' | 'palms' | 'gulls' | 'zops' | 'cables' | 'storm' | 'gust' | 'rockets' | 'patch';
        const pools: TChunk[][] = [
            ['ribbons', 'palms', 'palms', 'gulls', 'gulls'],
            ['ribbons', 'cables', 'cables', 'zops', 'zops'],
            ['ribbons', 'gust', 'gust', 'storm', 'storm', 'zops'],
            ['ribbons', 'rockets', 'rockets', 'cables', 'storm'],
        ];
        let kind = pick(pools[look]!);
        if (lives < LIVES && Math.random() < 0.07) kind = 'patch';
        if (libre && Math.random() < 0.25) kind = pick(pools.flat());
        let w = 120;
        switch (kind) {
            case 'ribbons':
                ribbonArc(x, 5, mid + 20, rnd(10, 40));
                w = 120;
                break;
            case 'patch':
                add('patch', x + 20, mid);
                ribbonArc(x + 50, 3, mid, 0);
                w = 110;
                break;
            case 'palms': {
                const n = 1 + (Math.random() < 0.35 + prog * 0.4 ? 1 : 0);
                for (let i = 0; i < n; i++) {
                    add('palm', x + 30 + i * 96, 0, Math.floor(Math.random() * 3));
                    ribbonArc(x + 10 + i * 96, 3, GROUND_Y - PALM_H - 14, 10, 20);
                }
                if (n === 2) ribbonArc(x + 70, 2, FLOOR - 16, 0, 16);
                w = 60 + n * 96;
                break;
            }
            case 'gulls':
            case 'zops': {
                const n = 2 + (Math.random() < 0.3 + prog * 0.5 ? 1 : 0);
                const ys = [SKY_TOP + 16, (SKY_TOP + FLOOR) / 2, FLOOR - 16].sort(() => Math.random() - 0.5);
                for (let i = 0; i < n; i++) {
                    // birds fly at you, so they start farther ahead
                    const b = add('bird', x + 70 + i * 70 + 160, ys[i]! + rnd(-8, 8), kind === 'zops' ? 1 : 0, rnd(6, 16));
                    if (b) b.vy = ys[i]!;
                }
                ribbonArc(x + 40, 4, ys[n]! ?? mid, 0);
                w = 120 + n * 50;
                break;
            }
            case 'cables': {
                const n = 2 + Math.floor(Math.random() * 2);
                const h = Math.floor(Math.random() * 3);
                const sag = Math.floor(Math.random() * 3);
                for (let i = 0; i < n; i++) add('cable', x + i * SPAN, 0, h, sag);
                // ribbons above the wires, and some daring ones under them
                const top = GROUND_Y - POST_H[h]!;
                ribbonArc(x + 20, n * 3, top - 22, 8, (n * SPAN - 40) / (n * 3 - 1));
                if (Math.random() < 0.5 && top + 30 < FLOOR - 8) ribbonArc(x + SPAN / 2 - 10, 2, FLOOR - 8, 0, 20);
                w = n * SPAN + 60;
                break;
            }
            case 'storm': {
                const y = rnd(SKY_TOP + 10, SKY_TOP + 50);
                const s = add('storm', x + 60, y);
                if (s) s.vy = y;
                ribbonArc(x + 20, 4, FLOOR - 34, 6, 26);
                w = 170;
                break;
            }
            case 'gust': {
                const up = Math.random() < 0.55 ? 1 : -1;
                add('gust', x + 40, 0, up);
                ribbonArc(x + 10, 4, up > 0 ? SKY_TOP + 12 : (SKY_TOP + FLOOR) / 2, 0, 22);
                w = 150;
                break;
            }
            case 'rockets': {
                const n = 2 + (Math.random() < 0.4 + prog * 0.4 ? 1 : 0);
                for (let i = 0; i < n; i++) add('rocket', x + 30 + i * 80, GROUND_Y, 0, 0);
                for (let i = 0; i < n - 1; i++) ribbonArc(x + 62 + i * 80, 1, mid, 0);
                w = 60 + n * 80;
                break;
            }
        }
        const gap = (libre ? 60 - prog * 30 : 70 - tarde * 8 - prog * 20) + rnd(0, 30);
        nextX += w + Math.max(24, gap);
    };

    // ---------- flow ----------
    const say = (list: TLine[], then: () => void) => {
        lines = list;
        lineI = 0;
        typed = 0;
        afterStory = then;
        state = 'story';
        stateTime = 0;
    };
    const startFlight = () => {
        resetFlight();
        state = 'intro';
        stateTime = 0;
        const L = LOOKS[tardeOf()]!;
        if (libre) showBanner('VUELO LIBRE', '¿Hasta dónde llega El Colibrí?', SOPLO.mint, 2.2);
        else showBanner('Tarde ' + (tarde + 1) + ': ' + L.name, ['San Juan del Sur', 'Cruzando el pueblo', 'La loma del Cristo', 'La noche de la feria'][tarde]!, SOPLO.gold, 2.2);
    };
    const needMic = () => !AUTO && st.usarMic && hayMic() && mic.estado !== 'listo' && mic.estado !== 'negado' && mic.estado !== 'sin-mic';
    /** From the title (or the next afternoon): asks for the mic if wanted, then the story, then the flight. */
    const begin = () => {
        if (needMic()) {
            state = 'permiso';
            stateTime = 0;
            armar();
            return;
        }
        afterPermission();
    };
    const afterPermission = () => {
        if (libre || JUGAR) startFlight();
        else say(STORY[tarde]!, startFlight);
    };
    const toCalib = (then: 'play' | 'pause') => {
        calibThen = then;
        state = 'calib';
        stateTime = 0;
    };

    const hurt = (why: string) => {
        if (hurtT > 0 || DIOS) return;
        hitsTaken++;
        lives--;
        hurtT = 1.6;
        shake = 0.35;
        flashT = 0.25;
        flashColor = '#ff5f6a';
        sfx('rip');
        // paper bits and a few bows torn off the tail
        for (let i = 0; i < 18; i++) part(tex.bit, KITE_X, ky, rnd(-80, 80), rnd(-90, 30), { g: 120, drag: 1, life: rnd(0.6, 1.1), color: pick([SOPLO.pink, SOPLO.teal, SOPLO.gold, SOPLO.violet]), spin: rnd(-8, 8) });
        const lost = Math.min(tail, 3);
        for (let i = 0; i < lost; i++) {
            const p = tailPts[tail - i]!;
            part(tex.bows[(tail - i - 1) % tex.bows.length]!, p.x, p.y, rnd(-40, 10), rnd(-60, -20), { g: 140, life: 1.2, spin: rnd(-6, 6) });
        }
        tail -= lost;
        pop(KITE_X, ky - 20, why, SOPLO.coral);
        if (lives <= 0) {
            state = 'fall';
            stateTime = 0;
            sfx('over');
            music.fade(0.3, 0.6);
        }
    };

    const finishTarde = () => {
        state = 'done';
        stateTime = 0;
        sfx('clear');
        const frac = spawned ? caught / spawned : 0;
        const n = (frac >= 0.4 ? 1 : 0) + (frac >= 0.65 ? 1 : 0) + (frac >= 0.85 && hitsTaken === 0 ? 1 : 0);
        const bonus = lives * 100 + (hitsTaken === 0 ? 250 : 0);
        runScore += bonus;
        score += runScore;
        newRecord = tarde === TARDES - 1 && score > st.record;
        soploStore.set((s) => {
            s.tardes = Math.max(s.tardes, tarde + 1);
            s.estrellas[tarde] = Math.max(s.estrellas[tarde] ?? 0, n);
            if (tarde === TARDES - 1) s.record = Math.max(s.record, score);
        });
        stars.forEach((s, i) => (s.texture = tex.star[i < n ? 1 : 0]!));
        info.text = 'Cintas: ' + caught + ' de ' + spawned + '   ·   Remiendos: ' + lives + '\n' + (hitsTaken === 0 ? '¡Sin un rasguño! +250\n' : '\n') + 'Puntos de la tarde: ' + runScore + '   ·   Total: ' + score;
        runScore = 0;
        for (let i = 0; i < 4; i++) firework(rnd(60, W - 60), rnd(TOP + 40, TOP + 110), 20);
    };

    useCleanup(() => apagar());

    // for headless tests: what is going on, without reading pixels
    (window as unknown as { __soplo?: unknown }).__soplo = {
        estado: () => state,
        tarde: () => tardeOf(),
        dist: () => dist,
        y: () => ky,
        vidas: () => lives,
        cola: () => tail,
        puntos: () => score + runScore,
        cintas: () => [caught, spawned],
        mic: () => ({ ...mic }),
        aire: () => breath,
    };

    if (JUGAR || LIBRE) {
        libre = LIBRE;
        tarde = FIRST;
        score = 0;
        begin();
    }

    // ---------- the autopilot (for tests): picks the safest height ahead and blows to reach it ----------
    const autoBreath = () => {
        const kwx = dist + KITE_X;
        let best = (SKY_TOP + FLOOR) / 2;
        let bestScore = -1e9;
        for (let y = SKY_TOP + 2; y <= FLOOR - 4; y += 4) {
            let sc = -Math.abs(y - ky) * 0.15 - Math.abs(y - (SKY_TOP + FLOOR) / 2) * 0.02;
            for (const o of things) {
                if (!o.on) continue;
                const ahead = o.wx - kwx;
                if (ahead < -30 || ahead > 150) continue;
                if (o.kind === 'ribbon' || o.kind === 'patch') {
                    if (ahead > 0 && ahead < 90) sc += Math.max(0, 30 - Math.abs(o.y - y)) * 0.4;
                    continue;
                }
                if (o.kind === 'gust') continue;
                // look at where it will be when the kite gets there
                const tt = Math.max(0, ahead) / Math.max(1, speed - o.vx);
                const ox = o.wx + o.vx * tt;
                let hit = false;
                if (o.kind === 'rocket') {
                    if (o.b === 2) continue;
                    // a rocket rises at 200 px/s from when it is lit
                    const lit = o.b === 1 ? 0 : Math.max(0, (o.wx - dist - KITE_X - (70 + speed * 0.4)) / speed);
                    for (const dt2 of [-0.12, 0, 0.12]) {
                        const up = Math.max(0, tt + dt2 - lit) * 200;
                        const ry = (o.b === 1 ? o.y : GROUND_Y) - up;
                        if (Math.abs(ry - y) < 22 && Math.abs(ahead) < 40) hit = true;
                    }
                    if (Math.abs(ahead) < 26 && y > (o.b === 1 ? o.y : GROUND_Y) - Math.max(0, tt - lit) * 200 - 30) hit = true;
                } else for (const dx of [-14, -6, 0, 6, 14]) if (hits({ ...o, wx: ox }, ox + dx, y, 8)) hit = true;
                if (hit) sc -= 1000 - ahead * 2;
            }
            if (sc > bestScore) {
                bestScore = sc;
                best = y;
            }
        }
        const need = (GRAVITY - gustPush) / LIFT + (ky - best) * 0.012 + vy * 0.0035;
        return clamp(need, 0, 1);
    };

    // ---------- the menus ----------
    const titleOptions = () => {
        const L = LOOKS[titleTarde]!;
        const open = Math.min(st.tardes, TARDES - 1);
        return [
            (open > 0 ? '◀ ' : '') + 'Historia · tarde ' + (titleTarde + 1) + ': ' + L.name + (open > 0 ? ' ▶' : ''),
            'Vuelo libre',
            'Micrófono: ' + (st.usarMic ? 'sí' : 'no, solo A'),
            'Volver al menú',
        ];
    };
    const pauseOptions = () => ['Seguir', 'Micrófono: ' + (st.usarMic ? 'sí' : 'no, solo A'), 'Sensibilidad: ' + ['baja', 'media', 'alta'][st.sens], 'Probar el micrófono', 'Salir al menú'];

    const leave = () => {
        apagar();
        desarmar();
        scene.change('Menu');
    };

    const toggleMic = () => {
        soploStore.set((s) => {
            s.usarMic = !s.usarMic;
        });
        if (!st.usarMic) apagar();
        else if (mic.estado === 'negado' || mic.estado === 'sin-mic') mic.estado = 'apagado';
    };

    // ---------- updates ----------
    const updateScenery = (dt: number) => {
        const look = tardeOf();
        setLook(look);
        scrollLayer(far, dist * 0.15);
        scrollLayer(near, dist * (look === 0 ? 0.3 : 0.45));
        scrollLayer(ground, dist);
        for (const c of cloudS) {
            c.x -= (c.k * speed + 3) * dt * (state === 'fly' || state === 'intro' || state === 'title' ? 1 : 0.3);
            if (c.x < -40) {
                c.x = W + 40;
                c.y = TOP + 30 + Math.random() * 60;
            }
            c.s.transform.x = Math.round(c.x);
            c.s.transform.y = Math.round(c.y);
        }
        if (wheel.visible) {
            wheel.texture = tex.wheel[Math.floor(t * 2) % 2]!;
            wheel.transform.x = Math.round(W * 0.82 - ((dist * 0.2) % (W + 120)) + 60);
            if (wheel.transform.x < -60) wheel.transform.x += W + 120;
            wheel.transform.y = GROUND_Y - 6;
        }
    };

    const updateKite = (dt: number) => {
        // where the tail and the string hang from
        const ca = Math.cos(angle);
        const sa = Math.sin(angle);
        kx += ((state === 'title' || state === 'done' || state === 'fin' ? W - 36 : KITE_X) - kx) * Math.min(1, dt * 3);
        kite.transform.x = Math.round(kx);
        kite.transform.y = Math.round(ky);
        kite.transform.rotation = angle;
        kite.texture = lives === 1 ? tex.kiteTorn : tex.kite;
        kite.visible = hurtT <= 0 || Math.floor(hurtT * 14) % 2 === 0;
        const tip = { x: kx - sa * 15, y: ky + ca * 15 };
        tailPts[0]!.x = tip.x;
        tailPts[0]!.y = tip.y;
        const drift = 40 + speed * 0.5;
        for (let i = 1; i <= MAX_TAIL; i++) {
            const p = tailPts[i]!;
            const q = tailPts[i - 1]!;
            p.x -= drift * dt;
            p.y += (26 + Math.sin(t * 6 - i * 0.7) * 30) * dt;
            const dx = p.x - q.x;
            const dy = p.y - q.y;
            const d = Math.hypot(dx, dy) || 1;
            const L = 6;
            p.x = q.x + (dx / d) * L;
            p.y = q.y + (dy / d) * L;
        }
        bows.forEach((b, i) => {
            b.visible = i < tail && kite.visible && state !== 'title' ? true : state === 'title' && i < 6;
            const p = tailPts[i + 1]!;
            b.transform.x = Math.round(p.x);
            b.transform.y = Math.round(p.y);
        });
        // the string: from Nayeli's hand to the kite, sagging less the harder you blow
        const hx = NAY_X + 6;
        const hy = GROUND_Y - 20;
        const sag = 26 * (1 - breath * 0.7);
        stringDots.forEach((s, i) => {
            const f = (i + 1) / (stringDots.length + 1);
            const cx = (hx + kx) / 2 + 10;
            const cy = (hy + ky) / 2 + sag;
            const x = (1 - f) * (1 - f) * hx + 2 * (1 - f) * f * cx + f * f * kx;
            const y = (1 - f) * (1 - f) * hy + 2 * (1 - f) * f * cy + f * f * ky;
            s.transform.x = Math.round(x);
            s.transform.y = Math.round(y);
            s.visible = state !== 'fall' || stateTime < 0.1;
        });
        // Nayeli runs (faster with the speed); in the fall she stops
        if (state === 'fly' || state === 'intro' || state === 'title') runFrame += dt * speed * 0.12;
        nayeli.texture = tex.nayeli[Math.floor(runFrame) % 3]!;
    };

    const updateThings = (dt: number) => {
        const kwx = dist + KITE_X;
        gustPush = 0;
        for (const o of things) {
            if (!o.on) continue;
            o.t += dt;
            o.wx += o.vx * dt;
            const sx = o.wx - dist;
            if (sx < -SPAN - 80) {
                drop(o);
                continue;
            }
            const vis = sx < W + 60;
            switch (o.kind) {
                case 'ribbon':
                    o.s.texture = tex.ribbon[o.a]![Math.floor(o.t * 8) % 4]!;
                    o.s.transform.x = Math.round(sx);
                    o.s.transform.y = Math.round(o.y + Math.sin(o.t * 3) * 2);
                    o.s.visible = vis;
                    if (state === 'fly' && Math.hypot(kwx - o.wx, ky - o.y) < 13) {
                        caught++;
                        tail = Math.min(MAX_TAIL, tail + 1);
                        const pts = 10 * mult();
                        runScore += pts;
                        sfx('ribbon', 0.7);
                        pop(sx, o.y - 10, '+' + pts, BOW_COLORS[o.a]!);
                        for (let i = 0; i < 6; i++) part(tex.bit, sx, o.y, rnd(-40, 40), rnd(-40, 40), { drag: 3, life: 0.4, add: true, color: BOW_COLORS[o.a]! });
                        drop(o);
                    }
                    break;
                case 'patch':
                    o.s.transform.x = Math.round(sx);
                    o.s.transform.y = Math.round(o.y + Math.sin(o.t * 2.5) * 3);
                    o.s.transform.rotation = Math.sin(o.t * 2) * 0.2;
                    o.s.visible = vis;
                    if (state === 'fly' && Math.hypot(kwx - o.wx, ky - o.y) < 14) {
                        lives = Math.min(5, lives + 1);
                        sfx('patch');
                        pop(sx, o.y - 12, '¡Remiendo!', SOPLO.mint);
                        drop(o);
                    }
                    break;
                case 'palm':
                    o.s.transform.x = Math.round(sx);
                    o.s.transform.y = GROUND_Y + 2;
                    o.s.transform.rotation = Math.sin(t * 1.2 + o.wx) * 0.015;
                    o.s.visible = vis;
                    break;
                case 'bird': {
                    const frames = o.a ? tex.zop : tex.gull;
                    o.s.texture = frames[Math.floor(o.t * (o.a ? 4 : 7)) % 2]!;
                    o.y = o.vy + Math.sin(o.t * (o.a ? 1.4 : 2.4)) * o.b;
                    o.s.transform.x = Math.round(sx);
                    o.s.transform.y = Math.round(o.y);
                    o.s.visible = vis;
                    if (!o.done && sx < W - 10 && vis) {
                        o.done = true;
                        sfx(o.a ? 'caw' : 'flap', 0.5);
                    }
                    break;
                }
                case 'cable':
                    o.s.transform.x = Math.round(sx);
                    o.s.transform.y = GROUND_Y - POST_H[o.a]! + 3;
                    o.s2.transform.x = Math.round(sx);
                    o.s3.transform.x = Math.round(sx + SPAN);
                    o.s2.transform.y = o.s3.transform.y = GROUND_Y + 1;
                    o.s.visible = o.s2.visible = o.s3.visible = vis;
                    break;
                case 'storm': {
                    const flashOn = Math.sin(o.t * 2.2) > 0.93;
                    o.s.texture = tex.storm[flashOn ? 1 : 0]!;
                    o.y = o.vy + Math.sin(o.t * 0.9) * 4;
                    o.s.transform.x = Math.round(sx);
                    o.s.transform.y = Math.round(o.y);
                    o.s.visible = vis;
                    if (flashOn && !o.done && vis) {
                        o.done = true;
                        sfx('zap', 0.4);
                    }
                    if (!flashOn) o.done = false;
                    // under it the air falls
                    if (Math.abs(kwx - o.wx) < 30 && ky > o.y) gustPush -= 140;
                    if (vis && Math.random() < dt * 20) part(tex.dot, sx + rnd(-22, 22), o.y + 14, 0, rnd(80, 120), { life: 0.6, color: '#a8c8ff', z: 9 });
                    break;
                }
                case 'gust': {
                    o.arrows.forEach((ar, k) => {
                        const span = FLOOR - SKY_TOP;
                        const ph = ((k / o.arrows.length + o.t * 0.7 * (o.a > 0 ? -1 : 1)) % 1 + 1) % 1;
                        ar.transform.y = Math.round(SKY_TOP + ph * span);
                        ar.transform.x = Math.round(sx + Math.sin(k * 2.1) * 18);
                        ar.visible = vis;
                        tint(ar, o.a > 0 ? '#c8fff0' : '#ffc8d8', 0.35 + Math.sin(ph * Math.PI) * 0.4);
                    });
                    if (Math.abs(kwx - o.wx) < 34) gustPush += o.a * 170;
                    break;
                }
                case 'rocket': {
                    o.s2.transform.x = Math.round(sx);
                    o.s2.transform.y = GROUND_Y + 1;
                    if (o.b === 0) {
                        o.s2.visible = vis && Math.floor(t * 6) % 2 === 0;
                        // launch when the kite is close enough for it to matter
                        if (sx - KITE_X < 70 + speed * 0.4) {
                            o.b = 1;
                            o.y = GROUND_Y;
                            o.vy = -200;
                            o.s.visible = true;
                            sfx('launch', 0.5);
                        }
                    } else if (o.b === 1) {
                        o.s2.visible = false;
                        o.y += o.vy * dt;
                        o.s.texture = tex.rocket[Math.floor(o.t * 12) % 3]!;
                        o.s.transform.x = Math.round(sx);
                        o.s.transform.y = Math.round(o.y);
                        if (Math.random() < dt * 30) part(tex.bit, sx, o.y + 10, rnd(-10, 10), rnd(20, 40), { life: 0.4, add: true, color: SOPLO.gold, z: 8 });
                        if (o.y < SKY_TOP + 6) {
                            o.b = 2;
                            o.s.visible = false;
                            firework(sx, o.y);
                            sfx('boom', 0.6);
                        }
                    }
                    break;
                }
            }
            if (state === 'fly' && hurtT <= 0 && hits(o, kwx, ky)) {
                const why = { palm: '¡La palmera!', bird: o.a ? '¡Zopilote!' : '¡Gaviota!', cable: '¡Los cables!', storm: '¡La nube!', rocket: '¡Cohete!' } as Record<TKind, string>;
                hurt(why[o.kind] ?? '¡Ay!');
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
            p.vy += p.g * dt;
            const k = Math.max(0, 1 - p.drag * dt);
            p.vx *= k;
            p.vy *= k;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.s.transform.x = Math.round(p.x);
            p.s.transform.y = Math.round(p.y);
            p.s.transform.rotation += p.spin * dt;
            p.s.tint.a = Math.min(1, (p.life / p.max) * 2);
        }
        for (const p of pops) {
            if (!p.on) continue;
            p.life -= dt * 1.2;
            p.y -= 20 * dt;
            p.label.transform.x = Math.round(p.x);
            p.label.transform.y = Math.round(p.y);
            p.label.tint.a = Math.min(1, p.life * 2);
            if (p.life <= 0) {
                p.on = false;
                p.label.visible = false;
            }
        }
        for (const w of winds) {
            if (!w.on) continue;
            w.x += w.v * dt;
            w.s.transform.x = Math.round(w.x);
            w.s.transform.y = Math.round(w.y);
            if (w.x > kx + 10) {
                w.on = false;
                w.s.visible = false;
            }
        }
        flashT = Math.max(0, flashT - dt);
        tint(flash, flashColor, flashT * 1.6);
        shake = Math.max(0, shake - dt);
    };

    const updateHud = () => {
        const on = state === 'fly' || state === 'intro' || state === 'fall' || state === 'done' || paused;
        for (const b of hudBits) b.visible = on;
        lifeIcons.forEach((s, i) => (s.visible = on && i < lives));
        micIcon.texture = tex.mic[st.usarMic && mic.estado === 'listo' ? 1 : 0]!;
        breathFill.transform.scaleX = Math.max(1, Math.round(BREATH_W * breath));
        tint(breathFill, breath > GRAVITY / LIFT ? SOPLO.mint : SOPLO.teal);
        breathLabel.text = st.usarMic && mic.estado === 'listo' ? 'soplá' : 'apretá A';
        const f = libre ? (dist % LEN) / LEN : clamp(dist / LEN, 0, 1);
        progFill.transform.scaleX = Math.max(1, Math.round(PROG_W * f));
        progKite.transform.x = Math.round(PROG_X + PROG_W * f);
        progLabel.text = libre ? Math.floor(dist / 8) + ' m' : LOOKS[tarde]!.name;
        scoreText.text = String(score + runScore);
        tailText.text = 'cola ' + tail + '  x' + mult();
    };

    const updateOverlay = () => {
        const title = state === 'title';
        for (const b of titleBits) b.visible = title;
        const story = state === 'story';
        for (const b of storyBits) b.visible = story;
        const on = title || state === 'permiso' || state === 'calib' || state === 'done' || state === 'over' || state === 'fin' || paused;
        shade.visible = on;
        big.visible = sub.visible = info.visible = prompt.visible = prompt2.visible = on && !title;
        if (title) prompt.visible = prompt2.visible = true;
        for (const b of meterBits) b.visible = state === 'calib' && !paused;
        bigMic.visible = (state === 'permiso' || state === 'calib') && !paused;
        for (const s of stars) s.visible = state === 'done' && !paused;
        const opts = paused ? pauseOptions() : title ? titleOptions() : [];
        menuLines.forEach((m, i) => {
            m.visible = i < opts.length;
            if (!m.visible) return;
            const sel = paused ? pauseSel : titleSel;
            m.text = (i === sel ? '▶ ' : '   ') + opts[i]! + (i === sel ? '' : '   ');
            tint(m, i === sel ? SOPLO.gold : '#ffffff');
            m.transform.y = (title ? 92 : 70) + i * 16;
        });
        tint(shade, '#140f2e', title ? 0.25 : state === 'done' ? 0.5 : 0.72);
        if (title) {
            prompt.text = MOBILE ? 'A: elegir' : 'Enter / espacio: elegir';
            prompt2.text = 'Soplá al micrófono para que suba El Colibrí' + (st.record ? '   ·   Récord: ' + st.record : '');
            prompt.transform.y = 170;
            prompt2.transform.y = 188;
            return;
        }
        prompt.transform.y = 178;
        prompt2.transform.y = 195;
        info.transform.y = 118;
        if (paused) {
            big.text = 'PAUSA';
            sub.text = '';
            info.text = '';
            prompt.text = '';
            prompt2.text = 'START: seguir   ·   B: menú';
        } else if (state === 'permiso') {
            big.text = 'El micrófono';
            sub.text = 'El Colibrí sube cuando le soplás al micrófono del teléfono (o de la compu).';
            info.transform.y = 124;
            info.text =
                mic.estado === 'pidiendo' ? 'Esperando el permiso...'
                : mic.estado === 'negado' ? 'No hubo permiso: se juega igual, manteniendo A apretado.'
                : mic.estado === 'sin-mic' ? 'Aquí no hay micrófono (o la página no es https): se juega con A.'
                : 'Tocá A y aceptá el permiso del micrófono.\nNo se graba nada: solo se escucha qué tan fuerte soplás.';
            prompt.text = mic.estado === 'negado' || mic.estado === 'sin-mic' ? 'A: jugar con el botón' : 'A: dar permiso';
            prompt2.text = 'B: jugar sin micrófono';
        } else if (state === 'calib') {
            big.text = 'Probá el soplido';
            sub.text = 'Soplá al micrófono como si apagaras una vela. Pasando la rayita, El Colibrí sube.';
            info.transform.y = 140;
            info.text = 'Sensibilidad: ◀ ' + ['baja', 'media', 'alta'][st.sens] + ' ▶' + (mic.nivel > 0.6 ? '   ·   ¡Eso!' : '');
            prompt.text = 'A: listo';
            prompt2.text = 'B: jugar sin micrófono';
        } else if (state === 'done') {
            big.text = '¡Tarde ' + (tarde + 1) + ' completa!';
            sub.text = ['Pasaste la playa sin enredarte.', 'Cruzaste el pueblo entre los cables.', 'Domaste el viento loco de la loma.', '¡Llegaste a la feria!'][tarde]!;
            prompt.text = stateTime > 1 ? 'A: seguir' : '';
            prompt2.text = '';
        } else if (state === 'over') {
            big.text = 'Se rompió El Colibrí';
            sub.text = libre ? 'Llegaste a ' + Math.floor(dist / 8) + ' m.' + (newRecord ? '   ¡Récord!' : '   Récord: ' + st.libre + ' m') : 'Don Isidro lo remienda con engrudo. ¿Otra vez?';
            info.text = 'Puntos: ' + (score + runScore) + '   ·   Cintas: ' + caught;
            prompt.text = stateTime > 1 ? 'A: otra vez' : '';
            prompt2.text = stateTime > 1 ? 'B: salir' : '';
        } else if (state === 'fin') {
            big.text = '¡Ganó El Colibrí!';
            sub.text = 'Cuatro tardes soplando. Puntos: ' + score + (newRecord ? '   ·   ¡Récord!' : '   ·   Récord: ' + st.record);
            info.text = 'Ahora probá el vuelo libre: ¿hasta dónde llegás?';
            prompt.text = stateTime > 1 ? 'A: volver a la portada' : '';
            prompt2.text = '';
        }
    };

    useUpdate((delta) => {
        const dt = Math.min(delta, 1 / 30);
        t += dt;
        stateTime += dt;
        const a = actions.justPressed('fire') || (!MOBILE && keys.justPressed('Enter'));
        const back = actions.justPressed('dash');
        const pause = actions.justPressed('pause') && !keys.justPressed('Enter');
        const up = actions.justPressed('up');
        const down = actions.justPressed('down');
        const left = actions.justPressed('left');
        const right = actions.justPressed('right');

        // the breath: the mic, A held, a finger on the screen, the mouse held
        let held = actions.isDown('fire');
        if (MOBILE) held ||= pointer.touches().some((f) => !sobreControl(f.screenX, f.screenY) && f.screenX > SX && f.screenX < SX + W && f.screenY > SY && f.screenY < SY + SCREEN_H);
        else {
            const p = pointer.position();
            held ||= pointer.isDown() && !!p && p.worldX >= 0 && p.worldX <= W && p.worldY >= TOP && p.worldY <= BOTTOM;
        }
        const micB = st.usarMic && mic.estado === 'listo' ? mic.nivel : 0;
        let want = Math.max(micB, held ? 0.85 : 0);
        if (AUTO && state === 'fly') want = autoBreath();
        if (state === 'title') want = 0.45 + Math.sin(t * 1.3) * 0.15;
        breath += (want - breath) * Math.min(1, dt * 14);
        if (state === 'calib') breath = mic.nivel;

        updateScenery(dt);
        updateEffects(dt);
        bannerT = Math.max(0, bannerT - dt);
        for (const s of [banner, bannerShadow, banner2, banner2Shadow]) s.visible = bannerT > 0 && !paused;
        if (bannerT > 0) {
            const k = Math.min(1, bannerT * 3);
            banner.tint.a = banner2.tint.a = k;
            bannerShadow.tint.a = banner2Shadow.tint.a = k * 0.8;
        }

        // wind lines while blowing
        if ((state === 'fly' || state === 'intro' || state === 'calib') && !paused && breath > 0.12) {
            windAcc += dt * breath * 34;
            while (windAcc > 1) {
                windAcc -= 1;
                blowLine(breath, state === 'calib' ? 128 : ky);
            }
        }

        if (state === 'title') {
            speed = 50;
            dist += speed * dt;
            ky = SKY_TOP + 12 + Math.sin(t * 0.9) * 6;
            angle = Math.sin(t * 1.7) * 0.12;
            const opts = titleOptions();
            if (up || down) {
                titleSel = (titleSel + (down ? 1 : opts.length - 1)) % opts.length;
                sfx('blip');
            }
            const open = Math.min(st.tardes, TARDES - 1);
            if (titleSel === 0 && (left || right) && open > 0) {
                titleTarde = (titleTarde + (right ? 1 : open)) % (open + 1);
                sfx('tick');
            }
            if (back && stateTime > 0.3) return leave();
            if (a && stateTime > 0.3) {
                sfx('blip');
                if (titleSel === 0) {
                    libre = false;
                    tarde = titleTarde;
                    score = 0;
                    begin();
                } else if (titleSel === 1) {
                    libre = true;
                    score = 0;
                    begin();
                } else if (titleSel === 2) toggleMic();
                else return leave();
            }
        } else if (state === 'permiso') {
            if (mic.estado === 'listo') toCalib('play');
            else if (back) {
                desarmar();
                afterPermission();
            } else if (a && (mic.estado === 'negado' || mic.estado === 'sin-mic') && stateTime > 0.3) afterPermission();
            else if (mic.estado === 'apagado') armar();
        } else if (state === 'calib') {
            mic.sens = st.sens;
            if (left || right) {
                soploStore.set((s) => {
                    s.sens = clamp(s.sens + (right ? 1 : -1), 0, 2);
                });
                sfx('tick');
            }
            meterFill.transform.scaleX = Math.max(1, Math.round(178 * mic.nivel));
            tint(meterFill, mic.nivel > GRAVITY / LIFT ? SOPLO.mint : SOPLO.teal);
            bigMic.transform.scaleX = bigMic.transform.scaleY = 2 + mic.nivel * 0.4;
            if (mic.estado !== 'listo' && mic.estado !== 'pidiendo') {
                // lost the mic (the page was hidden): ask again
                if (calibThen === 'play') begin();
                else paused = true;
            } else if (back && stateTime > 0.3) {
                soploStore.set((s) => {
                    s.usarMic = false;
                });
                apagar();
                if (calibThen === 'play') afterPermission();
                else {
                    state = 'fly';
                    paused = true;
                }
            } else if (a && stateTime > 0.3) {
                sfx('blip');
                if (calibThen === 'play') afterPermission();
                else {
                    state = 'fly';
                    paused = true;
                }
            }
        } else if (state === 'story') {
            const line = lines[lineI]!;
            typed = Math.min(line.text.length, typed + dt * 55);
            storyFace.texture = tex.faces[line.who][typed < line.text.length && Math.floor(t * 8) % 2 === 0 ? 1 : 0]!;
            storyWho.text = WHO_NAME[line.who];
            tint(storyWho, WHO_COLOR[line.who]);
            tint(storyEdge, WHO_COLOR[line.who]);
            storySays.text = line.text.slice(0, Math.floor(typed));
            storyMore.visible = typed >= line.text.length && Math.floor(t * 3) % 2 === 0;
            if (Math.floor(typed) % 3 === 1 && typed < line.text.length && Math.floor(typed) !== Math.floor(typed - dt * 55)) sfx('tick', 0.25);
            if (pause) afterStory();
            else if (a || back) {
                if (typed < line.text.length) typed = line.text.length;
                else if (++lineI >= lines.length) afterStory();
                else typed = 0;
            }
            // the kite idles behind the story
            dist += 30 * dt;
            ky = (SKY_TOP + FLOOR) / 2 + Math.sin(t) * 10;
            angle = Math.sin(t * 1.7) * 0.1;
        } else if (paused) {
            const opts = pauseOptions();
            if (up || down) {
                pauseSel = (pauseSel + (down ? 1 : opts.length - 1)) % opts.length;
                sfx('blip');
            }
            if (pauseSel === 2 && (left || right)) {
                soploStore.set((s) => {
                    s.sens = clamp(s.sens + (right ? 1 : -1), 0, 2);
                });
                mic.sens = st.sens;
                sfx('tick');
            }
            if (pause) paused = false;
            else if (back) return leave();
            else if (a) {
                sfx('blip');
                if (pauseSel === 0) paused = false;
                else if (pauseSel === 1) {
                    toggleMic();
                    if (st.usarMic && hayMic()) {
                        paused = false;
                        state = 'permiso';
                        stateTime = 0;
                        armar();
                    }
                } else if (pauseSel === 2) {
                    soploStore.set((s) => {
                        s.sens = (s.sens + 1) % 3;
                    });
                    mic.sens = st.sens;
                } else if (pauseSel === 3) {
                    if (mic.estado === 'listo') {
                        paused = false;
                        toCalib('pause');
                    } else if (hayMic()) {
                        soploStore.set((s) => {
                            s.usarMic = true;
                        });
                        if (mic.estado === 'negado' || mic.estado === 'sin-mic') mic.estado = 'apagado';
                        paused = false;
                        state = 'permiso';
                        stateTime = 0;
                        armar();
                    }
                } else return leave();
            }
        } else if (state === 'intro' || state === 'fly') {
            if (pause) {
                paused = true;
                pauseSel = 0;
            } else {
                if (state === 'intro' && stateTime > 1.2) state = 'fly';
                const look = tardeOf();
                if (libre && look !== lastTarde && lastTarde >= 0) {
                    flashT = 0.5;
                    flashColor = '#ffffff';
                    sfx('whoosh');
                    showBanner(LOOKS[look]!.name, Math.floor(dist / 8) + ' m', SOPLO.mint, 1.6);
                }
                lastTarde = look;
                speed = libre ? Math.min(150, 70 + dist / 90) : 68 + tarde * 7 + (dist / LEN) * 10;
                if (state === 'fly') dist += speed * dt;
                // lay the course ahead (not past the finish of an afternoon)
                while (nextX < dist + W + 160 && (libre || nextX < LEN - 40)) layChunk();
                // the kite's flight
                const lift = breath * LIFT + gustPush;
                vy += (GRAVITY - lift) * dt;
                vy *= Math.max(0, 1 - 1.8 * dt);
                vy = clamp(vy, -150, 150);
                ky += vy * dt;
                if (ky < SKY_TOP) {
                    ky = SKY_TOP;
                    vy = Math.max(0, vy);
                }
                if (ky > FLOOR) {
                    ky = FLOOR;
                    if (state === 'fly' && hurtT <= 0) {
                        hurt('¡Al suelo!');
                        for (let i = 0; i < 10; i++) part(tex.bit, KITE_X + rnd(-10, 10), GROUND_Y, rnd(-50, 50), rnd(-60, -20), { g: 120, life: 0.6, color: LOOKS[look]!.groundTop });
                    }
                    vy = -110;
                }
                const wantAngle = clamp(vy * 0.004, -0.45, 0.45) + Math.sin(t * 7) * 0.04 * (0.4 + breath);
                angle += (wantAngle - angle) * Math.min(1, dt * 8);
                hurtT = Math.max(0, hurtT - dt);
                updateThings(dt);
                if (state === 'fly' && !libre && dist >= LEN) finishTarde();
                if (!libre && !finishShown && dist > LEN - 240) {
                    finishShown = true;
                    showBanner('¡Ya casi!', 'Se ve la meta del festival', SOPLO.gold, 1.6);
                }
            }
        } else if (state === 'fall') {
            // the kite spins down to the ground
            vy += 220 * dt;
            ky += vy * dt;
            angle += dt * 9;
            if (ky > GROUND_Y - 4) {
                ky = GROUND_Y - 4;
                vy = 0;
            }
            updateThings(dt);
            if (stateTime > 1.4) {
                state = 'over';
                stateTime = 0;
                newRecord = libre && Math.floor(dist / 8) > st.libre;
                if (libre)
                    soploStore.set((s) => {
                        s.libre = Math.max(s.libre, Math.floor(dist / 8));
                    });
            }
        } else if (state === 'done') {
            angle = Math.sin(t * 2) * 0.15;
            ky += (SKY_TOP + 40 - ky) * Math.min(1, dt * 2);
            if (Math.random() < dt * 1.5) firework(rnd(40, W - 40), rnd(TOP + 30, TOP + 100), 18);
            if (a && stateTime > 1) {
                sfx('blip');
                if (tarde < TARDES - 1) {
                    tarde++;
                    say(STORY[tarde]!, startFlight);
                } else
                    say(FINAL, () => {
                        state = 'fin';
                        stateTime = 0;
                        music.fade(1, 0.5);
                    });
            }
        } else if (state === 'over') {
            if (stateTime > 1 && a) {
                sfx('blip');
                music.fade(1, 0.4);
                startFlight();
            } else if (stateTime > 1 && back) {
                state = 'title';
                stateTime = 0;
                music.fade(1, 0.4);
            }
        } else if (state === 'fin') {
            if (Math.random() < dt * 2) firework(rnd(40, W - 40), rnd(TOP + 30, TOP + 100), 22);
            if (stateTime > 1 && (a || back)) {
                state = 'title';
                stateTime = 0;
                titleTarde = 0;
            }
        }

        updateKite(dt);
        updateHud();
        updateOverlay();

        // a little shake when the kite tears
        const sh = shake > 0 ? Math.sin(t * 90) * shake * 6 : 0;
        kite.transform.x += Math.round(sh);
        nayShadow.transform.x = NAY_X;
    });

    return createScene();
};
