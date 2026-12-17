// LABERINTO DE LAVA: a tilting marble maze, original to this console. On the slopes of the Masaya,
// the volcano coughed and scattered the park museum's olivine crystals. Obsi, a little ball of
// obsidian, rolls through twelve boards to bring them back to Doña Tina, the park's volcanologist:
// tilt the phone (or use the d-pad, the stick or the arrows) and Obsi rolls that way. Holes have no
// bottom, lava melts obsidian, cracks open and close, fumaroles puff steam that pushes, slopes push
// and ash slows down. Each board gives up to three stars: reaching the way out, every crystal, and
// never losing Obsi.
import { createScene, createSprite, createText, getColor, useActions, useKeyboard, usePointer, useScene, useSound, useUpdate } from 'nacatamalon';
import type { TColor, TSprite, TText, TTexture } from 'nacatamalon';
import { bloom, usePostProcess } from 'nacatamalon/effects';
import { createPixelTexture, createPixels, updatePixelTexture } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { MOBILE, joystick } from '../layout';
import { MENU_PAD, SCREEN_H, SCREEN_W } from '../screen';
import {
    LOOKS, drawBackdrop, drawBall, drawBit, drawBoard, drawChevron, drawExitRing, drawGem, drawGlint, drawGlow, drawLava, drawLock, drawObsiBig, drawPuff, drawShadow, drawStar, drawTina,
} from '../arcade/lava-art';
import { COLS, LEVELS, PASSABLE, ROWS, TILE, ZONES } from '../arcade/lava-levels';
import { LAVA, bestTimeOf, lavaStore, starsOf } from '../arcade/lava-icon';
import { put } from '../arcade/fritanga-icon';
import { SFX, decay, sound, sweep } from '../arcade/synth';
import { apunte, armar, centrar, desarmar, haySensor, sensor } from '../arcade/tilt';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';
import { composeSong } from '../music';
import type { TTheme } from '../music';

const W = SCREEN_W;
const TOP = -MENU_PAD;
const BOTTOM = 216 + MENU_PAD;
const BW = COLS * TILE;
const BH = ROWS * TILE;
const HUD_H = 20;
/** Where the board sits on the screen (in the middle of what the HUD leaves). */
const BX = 0;
const BY = TOP + HUD_H + Math.floor((SCREEN_H - HUD_H - BH) / 2);
const HUD_Y = BY - HUD_H;
const TAU = Math.PI * 2;

// ---------- how Obsi rolls ----------
/** Obsi's radius for bumping into walls. */
const R = 5;
/** Push at full tilt, in pixels per second squared. */
const ACC = 270;
/** How much speed is lost each second, rolling, braking and on ash. */
const ROLL = 0.75;
const BRAKE = 4.5;
const ASH = 5.5;
const VMAX = 185;
/** How much of the speed comes back off a wall. */
const BOUNCE = 0.45;
const SLOPE = 190;
/** Holes pull from this far (from their middle) and swallow from this close. */
const HOLE_PULL = 8.5;
const HOLE_IN = 4.2;
const HOLE_FORCE = 950;
/** Cracks: closed, then glowing as a warning, then open (lava). */
const CRACK = { closed: 2.1, warn: 0.7, open: 1.3 };
/** Fumaroles: quiet, hissing as a warning, then the blast. */
const VENT = { quiet: 2.0, warn: 0.55, blast: 0.75, reach: 30, force: 1150 };

/** Degrees of tilt for a full push, for each sensitivity. */
const SENS = [
    { name: 'Baja', deg: 24 },
    { name: 'Media', deg: 16 },
    { name: 'Alta', deg: 10 },
];

const LAVA_THEME: TTheme = { root: 45, minor: true, tempo: 112, chords: [[0, 'm'], [8, 'M'], [5, 'm'], [7, 'M']], drums: 'groove', duty: 0.25 };

// test params: ?juego=lava&lab=5 starts on that board (1..12), &jugar skips the title and the
// story, &auto rolls by itself, &dios never dies, &todo opens every board
const QUERY = new URLSearchParams(location.search);
const FIRST = Math.max(0, Math.min(LEVELS.length - 1, (Math.floor(Number(QUERY.get('lab'))) || 1) - 1));
const AUTO = QUERY.has('auto');
const DIOS = QUERY.has('dios');
const JUGAR = QUERY.has('jugar');
const TODO = QUERY.has('todo');

const SOUNDS = {
    bump: () =>
        sound(
            { len: 0.07, freq: sweep(420, 160), wave: 'tri', env: decay(2), vol: 0.5 },
            { len: 0.04, noise: () => 1, noiseTone: () => 0.75, env: decay(3), vol: 0.25 },
        ),
    gem: () =>
        sound(
            { len: 0.1, freq: () => 1568, wave: 'sine', env: decay(1.3), vol: 0.22 },
            { len: 0.35, freq: (t) => (t < 0.2 ? 0 : 2349), wave: 'sine', env: (t) => (t < 0.2 ? 0 : Math.pow(1 - t, 1.2)), vol: 0.22 },
            { len: 0.2, freq: () => 3136, duty: 0.125, env: decay(3), vol: 0.04 },
        ),
    fall: () =>
        sound(
            { len: 0.8, freq: sweep(900, 90, 0.7), wave: 'tri', env: (t) => Math.pow(1 - t, 0.8), vol: 0.35 },
            { len: 0.3, freq: sweep(300, 60), wave: 'sine', env: decay(1), vol: 0.2 },
        ),
    burn: () =>
        sound(
            { len: 0.7, noise: () => 1, noiseTone: (t) => 0.9 - t * 0.5, env: (t) => (t < 0.05 ? t * 20 : Math.pow(1 - t, 1.4)), vol: 0.38 },
            { len: 0.35, freq: sweep(240, 50), wave: 'saw', env: decay(1.4), vol: 0.18 },
        ),
    hiss: () => sound({ len: 0.55, noise: () => 1, noiseTone: () => 0.92, env: (t) => Math.sin(t * Math.PI) * 0.6, vol: 0.12 }),
    blast: () =>
        sound(
            { len: 0.8, noise: () => 1, noiseTone: (t) => 0.55 - t * 0.35, env: (t) => (t < 0.06 ? t / 0.06 : Math.pow(1 - t, 1.2)), vol: 0.3 },
            { len: 0.3, freq: sweep(110, 50), wave: 'sine', env: decay(1.2), vol: 0.3 },
        ),
    crack: () => sound({ len: 0.4, noise: () => 1, noiseTone: (t) => 0.15 + t * 0.1, env: (t) => Math.sin(t * Math.PI), vol: 0.14 }),
    exit: () =>
        sound(
            { len: 0.5, freq: (t) => [523, 659, 784, 1047][Math.min(3, Math.floor(t * 4))]!, wave: 'square', duty: 0.25, env: (t) => Math.pow(1 - (t * 4) % 1, 1.5) * (1 - t * 0.5), vol: 0.12 },
            { len: 0.6, freq: sweep(300, 1200, 0.6), wave: 'sine', env: (t) => Math.sin(t * Math.PI), vol: 0.15 },
        ),
    star: () =>
        sound(
            { len: 0.18, freq: sweep(880, 1760, 0.4), wave: 'square', duty: 0.25, env: decay(1.5), vol: 0.12 },
            { len: 0.25, freq: () => 2637, wave: 'sine', env: decay(1.4), vol: 0.12 },
        ),
    pop: () => sound({ len: 0.12, freq: sweep(200, 700, 0.5), wave: 'sine', env: decay(1.5), vol: 0.3 }),
    go: () =>
        sound(
            { len: 0.12, freq: () => 880, duty: 0.25, env: decay(1.5), vol: 0.14 },
            { len: 0.3, freq: (t) => (t < 0.4 ? 0 : 1320), duty: 0.25, env: (t) => (t < 0.4 ? 0 : Math.pow(1 - t, 1.2)), vol: 0.14 },
        ),
    blip: () => sound({ len: 0.05, freq: () => 880, duty: 0.25, env: decay(2), vol: 0.12 }),
    clear: SFX.clear,
};

type TState = 'title' | 'permiso' | 'story' | 'select' | 'calib' | 'intro' | 'play' | 'lost' | 'exit' | 'win' | 'final';
type TPart = { s: TSprite; on: boolean; x: number; y: number; vx: number; vy: number; g: number; drag: number; life: number; max: number; spin: number; grow: number; a: number };
type TOverlay = { s: TSprite; x: number; y: number; ph: number };
type TVent = { x: number; y: number; ph: number; glow: TSprite; was: string };

export const Lava = () => {
    usePostProcess(bloom({ threshold: 0.78, intensity: 0.7, radius: 6 }));
    useScreenLook();
    useScreenOffset(MENU_PAD);
    const actions = useActions();
    const keys = useKeyboard();
    const pointer = usePointer();
    const scene = useScene();
    const music = useBackgroundMusic(composeSong(LAVA_THEME, 23));
    const snd = Object.fromEntries(Object.entries(SOUNDS).map(([k, f]) => [k, useSound(f(), { volume: 0.9 })])) as Record<keyof typeof SOUNDS, ReturnType<typeof useSound>>;
    const sfx = (name: keyof typeof SOUNDS, volume = 0.9) => {
        snd[name].setVolume(volume);
        snd[name].play();
    };

    // ---------- textures (all made here: they can't be made from an update) ----------
    const tx = (p: TPixels, key: string) => createPixelTexture(p, { key: 'lava-' + key });
    const boardPixels = createPixels(BW, BH);
    drawBoard(LEVELS[FIRST]!, Math.floor(FIRST / 4), boardPixels);
    const ring = createPixels(16, 16);
    for (let y = 0; y < 16; y++)
        for (let x = 0; x < 16; x++) {
            const d = Math.hypot(x + 0.5 - 8, y + 0.5 - 8);
            if (d < 7.5) put(ring, x, y, d > 6.3 ? '#ffffff' : '#1a1428', d > 6.3 ? 0.8 : 0.9);
        }
    const tex = {
        board: tx(boardPixels, 'board'),
        back: [0, 1, 2].map((z) => tx(drawBackdrop(W, SCREEN_H, z), 'back' + z)),
        lava: Array.from({ length: 24 }, (_, i) => tx(drawLava(i % 6, 6, Math.floor(i / 6)), 'lava' + i)),
        chevron: Array.from({ length: 8 }, (_, i) => tx(drawChevron(i), 'chev' + i)),
        ball: tx(drawBall(), 'ball'),
        glint: Array.from({ length: 8 }, (_, i) => tx(drawGlint(i), 'glint' + i)),
        shadow: tx(drawShadow(), 'shadow'),
        glow: tx(drawGlow(16), 'glow'),
        bigGlow: tx(drawGlow(48), 'bigglow'),
        gem: [0, 1].map((i) => tx(drawGem(i), 'gem' + i)),
        exit: tx(drawExitRing(), 'exit'),
        puff: tx(drawPuff(10), 'puff'),
        bit: tx(drawBit(2, 2), 'bit'),
        dot: tx(drawBit(1, 1), 'dot'),
        star: [false, true].map((f) => tx(drawStar(16, f), 'star' + f)),
        miniStar: [false, true].map((f) => tx(drawStar(9, f), 'ministar' + f)),
        lock: tx(drawLock(), 'lock'),
        tina: [false, true].map((f) => tx(drawTina(f), 'tina' + f)),
        obsi: [false, true].map((f) => tx(drawObsiBig(f), 'obsi' + f)),
        ring: tx(ring, 'ring'),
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
    const fmt = (tenths: number) => {
        const s = Math.floor(tenths / 10);
        return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0') + '.' + (tenths % 10);
    };

    // ---------- the board ----------
    const back = createSprite({ texture: tex.back[0]!, anchor: { x: 0, y: 0 }, transform: { y: TOP }, zIndex: -100 });
    const boardSprite = createSprite({ texture: tex.board, anchor: { x: 0, y: 0 }, transform: { x: BX, y: BY }, zIndex: -50 });
    const lavaPool: TOverlay[] = Array.from({ length: 170 }, () => ({ s: createSprite({ texture: tex.lava[0]!, anchor: { x: 0, y: 0 }, zIndex: -40, visible: false }), x: 0, y: 0, ph: 0 }));
    const crackPool: TOverlay[] = Array.from({ length: 40 }, () => ({ s: createSprite({ texture: tex.lava[0]!, anchor: { x: 0, y: 0 }, zIndex: -39, visible: false }), x: 0, y: 0, ph: 0 }));
    const slopePool: (TOverlay & { dx: number; dy: number })[] = Array.from({ length: 50 }, () => ({ s: createSprite({ texture: tex.chevron[0]!, zIndex: -38, visible: false }), x: 0, y: 0, ph: 0, dx: 0, dy: 0 }));
    const gemPool = Array.from({ length: 8 }, () => ({
        s: createSprite({ texture: tex.gem[0]!, zIndex: -20, visible: false }),
        glow: createSprite({ texture: tex.glow, blend: 'additive', zIndex: -21, visible: false, tint: 'rgba(140,255,106,0.4)' }),
        x: 0, y: 0, on: false, ph: 0,
    }));
    const ventPool: TVent[] = Array.from({ length: 8 }, () => ({ x: 0, y: 0, ph: 0, glow: createSprite({ texture: tex.glow, blend: 'additive', zIndex: -36, visible: false }), was: 'quiet' }));
    const exitGlow = createSprite({ texture: tex.bigGlow, blend: 'additive', zIndex: -36, tint: 'rgba(125,249,255,0.35)' });
    const exitRing = createSprite({ texture: tex.exit, blend: 'additive', zIndex: -35 });
    const exitRing2 = createSprite({ texture: tex.exit, blend: 'additive', zIndex: -35, transform: { scaleX: 0.55, scaleY: 0.55 } });

    // ---------- Obsi ----------
    const shadow = createSprite({ texture: tex.shadow, zIndex: 0 });
    const ballGlow = createSprite({ texture: tex.glow, blend: 'additive', zIndex: 1, tint: 'rgba(255,90,31,0)', transform: { scaleX: 2, scaleY: 2 } });
    const ball = createSprite({ texture: tex.ball, zIndex: 2 });
    const glint = createSprite({ texture: tex.glint[0]!, zIndex: 3 });

    // ---------- effects ----------
    const parts: TPart[] = Array.from({ length: 220 }, () => ({
        s: createSprite({ texture: tex.bit, zIndex: 8, visible: false }),
        on: false, x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 0, max: 1, spin: 0, grow: 0, a: 1,
    }));
    const part = (texture: TTexture, x: number, y: number, vx: number, vy: number, o: { g?: number; drag?: number; life?: number; color?: string; add?: boolean; z?: number; spin?: number; scale?: number; grow?: number; a?: number } = {}) => {
        const p = parts.find((q) => !q.on);
        if (!p) return;
        Object.assign(p, { on: true, x, y, vx, vy, g: o.g ?? 0, drag: o.drag ?? 0, life: o.life ?? 0.8, max: o.life ?? 0.8, spin: o.spin ?? 0, grow: o.grow ?? 0, a: o.a ?? 1 });
        p.s.texture = texture;
        p.s.blend = o.add ? 'additive' : 'alpha';
        p.s.zIndex = o.z ?? 8;
        p.s.transform.rotation = Math.random() * TAU;
        p.s.transform.scaleX = p.s.transform.scaleY = o.scale ?? 1;
        p.s.visible = true;
        tint(p.s, o.color ?? '#ffffff', p.a);
    };
    const flash = createSprite({ width: W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(255,255,255,0)', zIndex: 70 });
    let flashT = 0;
    let flashColor = '#ffffff';
    let shake = 0;

    // ---------- HUD ----------
    const hudBack = createSprite({ width: W, height: HUD_H, anchor: { x: 0, y: 0 }, transform: { y: HUD_Y }, tint: 'rgba(12,8,22,0.88)', zIndex: 38 });
    const hudLine = createSprite({ width: W, height: 1, anchor: { x: 0, y: 0 }, transform: { y: HUD_Y + HUD_H - 1 }, tint: LAVA.pink, zIndex: 39 });
    const lvBox = createSprite({ width: 30, height: 14, anchor: { x: 0, y: 0 }, transform: { x: 3, y: HUD_Y + 3 }, tint: LAVA.pink, zIndex: 40 });
    const lvText = createText({ text: '1-1', anchor: { x: 0.5, y: 0 }, transform: { x: 18, y: HUD_Y + 6 }, tint: LAVA.ink, zIndex: 41 });
    const nameText = createText({ text: '', anchor: { x: 0, y: 0 }, transform: { x: 38, y: HUD_Y + 6 }, tint: '#e8e0ff', zIndex: 41, font: 'nacatamalon:thin' });
    const hudGems = Array.from({ length: 6 }, (_, i) => createSprite({ texture: tex.gem[0]!, transform: { x: 196 + i * 11, y: HUD_Y + 10, scaleX: 0.8, scaleY: 0.8 }, zIndex: 41 }));
    const timeText = createText({ text: '0:00.0', anchor: { x: 1, y: 0 }, transform: { x: W - 62, y: HUD_Y + 6 }, tint: LAVA.gold, zIndex: 41 });
    const fallBall = createSprite({ texture: tex.ball, transform: { x: W - 52, y: HUD_Y + 10, scaleX: 0.75, scaleY: 0.75 }, zIndex: 41 });
    const fallText = createText({ text: '0', anchor: { x: 0, y: 0 }, transform: { x: W - 45, y: HUD_Y + 6 }, tint: '#e8e0ff', zIndex: 41 });
    // a spirit level: where the board is tilted now
    const level = createSprite({ texture: tex.ring, transform: { x: W - 14, y: HUD_Y + 10 }, zIndex: 41 });
    const bubble = createSprite({ width: 4, height: 4, transform: { x: W - 14, y: HUD_Y + 10 }, tint: LAVA.olive, zIndex: 42 });
    const hudBits: (TSprite | TText)[] = [hudBack, hudLine, lvBox, lvText, nameText, timeText, fallBall, fallText, level, bubble];

    // the banner at the start of a board, and Doña Tina's tip
    const banner = createText({ text: '', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: BY + 60 }, tint: '#ffffff', zIndex: 66, visible: false });
    const bannerShadow = createText({ text: '', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2 + 2, y: BY + 62 }, tint: LAVA.ink, zIndex: 65, visible: false });
    const banner2 = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: BY + 86 }, tint: LAVA.cream, zIndex: 66, visible: false });
    const banner2Shadow = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2 + 1, y: BY + 87 }, tint: LAVA.ink, zIndex: 65, visible: false });
    let bannerT = 0;
    const showBanner = (a: string, b: string, color: string, time = 1.8) => {
        banner.text = bannerShadow.text = a;
        banner2.text = banner2Shadow.text = b;
        tint(banner, color);
        bannerT = time;
    };
    const tipY = BY + BH - 44;
    const tipBox = createSprite({ width: W - 24, height: 38, anchor: { x: 0, y: 0 }, transform: { x: 12, y: tipY }, tint: 'rgba(12,8,22,0.92)', zIndex: 67, visible: false });
    const tipEdge = createSprite({ width: W - 24, height: 1, anchor: { x: 0, y: 0 }, transform: { x: 12, y: tipY }, tint: LAVA.pink, zIndex: 68, visible: false });
    const tipFace = createSprite({ texture: tex.tina[0]!, anchor: { x: 0, y: 0 }, transform: { x: 16, y: tipY + 4 }, zIndex: 68, visible: false });
    const tipText = createText({ text: '', style: { maxWidth: W - 80 }, anchor: { x: 0, y: 0 }, transform: { x: 52, y: tipY + 8 }, tint: LAVA.cream, zIndex: 68, font: 'nacatamalon:thin', visible: false });
    const tipBits = [tipBox, tipEdge, tipFace, tipText];

    // ---------- overlays ----------
    const shade = createSprite({ width: W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(12,8,22,0.6)', zIndex: 80, visible: false });
    const big = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 26 }, tint: LAVA.gold, zIndex: 84 });
    const sub = createText({ text: '', style: { maxWidth: 330, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 50 }, tint: LAVA.cream, zIndex: 84, font: 'nacatamalon:thin' });
    const info = createText({ text: '', style: { maxWidth: 330, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 100 }, tint: '#ffd9a0', zIndex: 84, font: 'nacatamalon:thin' });
    const prompt = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 176 }, tint: '#ffffff', zIndex: 84 });
    const prompt2 = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 204 }, tint: '#c8b8e8', zIndex: 84, font: 'nacatamalon:thin' });
    const menuLines = Array.from({ length: 7 }, (_, i) => createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 74 + i * 15 }, tint: '#ffffff', zIndex: 84, visible: false }));
    // the stars of the results
    const resStars = [0, 1, 2].map((i) => createSprite({ texture: tex.star[0]!, transform: { x: 118, y: 82 + i * 20 }, zIndex: 85, visible: false }));
    const resLines = [0, 1, 2].map((i) => createText({ text: '', anchor: { x: 0, y: 0.5 }, transform: { x: 134, y: 82 + i * 20 }, tint: LAVA.cream, zIndex: 85, visible: false }));

    // the title
    const titleShadow = createText({ text: 'LABERINTO', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 + 2, y: 18 }, tint: '#3a0a30', zIndex: 91 });
    const titleText = createText({ text: 'LABERINTO', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 16 }, tint: LAVA.pink, zIndex: 92 });
    const titleSub = createText({ text: 'd e   l a v a', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 46 }, tint: '#ff9a2e', zIndex: 92 });
    const titleObsi = createSprite({ texture: tex.obsi[0]!, transform: { x: W / 2, y: 96, scaleX: 1.4, scaleY: 1.4 }, zIndex: 92 });
    const titleObsiShadow = createSprite({ texture: tex.shadow, transform: { x: W / 2 + 3, y: 120, scaleX: 3, scaleY: 1 }, zIndex: 91 });
    const titleBits = [titleShadow, titleText, titleSub, titleObsi, titleObsiShadow];

    // the story box
    const storyY = BOTTOM - 74;
    const storyBox = createSprite({ width: W - 16, height: 64, anchor: { x: 0, y: 0 }, transform: { x: 8, y: storyY }, tint: 'rgba(14,10,26,0.95)', zIndex: 85, visible: false });
    const storyEdge = createSprite({ width: W - 16, height: 2, anchor: { x: 0, y: 0 }, transform: { x: 8, y: storyY }, tint: LAVA.pink, zIndex: 86, visible: false });
    const storyFace = createSprite({ texture: tex.tina[0]!, transform: { x: 40, y: storyY - 26, scaleX: 2, scaleY: 2 }, zIndex: 86, visible: false });
    const storyWho = createText({ text: '', transform: { x: 76, y: storyY - 12 }, tint: LAVA.gold, zIndex: 86, visible: false });
    const storySays = createText({ text: '', style: { maxWidth: W - 40 }, transform: { x: 18, y: storyY + 10 }, tint: LAVA.cream, zIndex: 86, font: 'nacatamalon:thin', visible: false });
    const storyMore = createText({ text: '▼', transform: { x: W - 22, y: storyY + 50 }, tint: LAVA.olive, zIndex: 86, font: 'nacatamalon:thin', visible: false });
    const storyBits = [storyBox, storyEdge, storyFace, storyWho, storySays, storyMore];

    // the board picker: a row of four cards for each place
    const CARD_W = 84;
    const CARD_H = 38;
    const cardX = (i: number) => 12 + (i % 4) * 92;
    const cardY = (i: number) => 38 + Math.floor(i / 4) * 54;
    const pickTitle = createText({ text: 'Elegí el laberinto', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 6 }, tint: LAVA.gold, zIndex: 84, visible: false });
    const zoneLabels = ZONES.map((z, r) => createText({ text: z.name, anchor: { x: 0, y: 0 }, transform: { x: 12, y: 27 + r * 54 }, tint: LOOKS[r]!.rim, zIndex: 84, font: 'nacatamalon:thin', visible: false }));
    const cards = LEVELS.map((_, i) => ({
        frame: createSprite({ width: CARD_W, height: CARD_H, anchor: { x: 0, y: 0 }, transform: { x: cardX(i), y: cardY(i) }, tint: '#3a3450', zIndex: 84, visible: false }),
        inside: createSprite({ width: CARD_W - 4, height: CARD_H - 4, anchor: { x: 0, y: 0 }, transform: { x: cardX(i) + 2, y: cardY(i) + 2 }, tint: '#1a1428', zIndex: 85, visible: false }),
        num: createText({ text: String((i % 4) + 1), style: { fontSize: 16 }, anchor: { x: 0, y: 0 }, transform: { x: cardX(i) + 8, y: cardY(i) + 6 }, tint: '#ffffff', zIndex: 86, visible: false }),
        stars: [0, 1, 2].map((k) => createSprite({ texture: tex.miniStar[0]!, transform: { x: cardX(i) + 52 + k * 11, y: cardY(i) + 12 }, zIndex: 86, visible: false })),
        lock: createSprite({ texture: tex.lock, transform: { x: cardX(i) + CARD_W / 2, y: cardY(i) + CARD_H / 2 }, zIndex: 86, visible: false }),
        time: createText({ text: '', anchor: { x: 1, y: 0 }, transform: { x: cardX(i) + CARD_W - 6, y: cardY(i) + 24 }, tint: '#a8a0c8', zIndex: 86, font: 'nacatamalon:thin', visible: false }),
    }));
    const pickName = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 192 }, tint: '#ffffff', zIndex: 84, visible: false });

    // ---------- the game ----------
    const st = lavaStore.state;
    let state: TState = 'title';
    let stateTime = 0;
    let t = 0;
    let paused = false;
    let pauseSel = 0;
    let titleSel = 0;
    let resSel = 0;
    let pickSel = Math.min(FIRST, LEVELS.length - 1);
    let panel = 0;
    let typed = 0;
    let afterCalib: 'intro' | 'pause' = 'intro';
    let calibFrom: TState = 'intro';
    let modo: 'tilt' | 'manual' = 'manual';

    let lvIndex = FIRST;
    let zone = Math.floor(FIRST / 4);
    let grid: string[][] = [];
    const ball$ = { x: 0, y: 0, vx: 0, vy: 0, roll: 0, dir: 0, scale: 1 };
    let startX = 0;
    let startY = 0;
    let exitX = 0;
    let exitY = 0;
    let gemsTotal = 0;
    let gemsGot = 0;
    let falls = 0;
    let time = 0;
    let lostKind: 'hoyo' | 'lava' = 'hoyo';
    let lostAt = { x: 0, y: 0 };
    let respawnT = 0;
    let bumpT = 0;
    let emberT = 0;
    let won = { stars: [false, false, false], time: 0, best: 0, record: false, shown: 0 };
    // the tilt now (-1..1 each way) and what the d-pad asks for
    const tilt = { x: 0, y: 0 };
    let lavaCount = 0;
    let crackCount = 0;
    let slopeCount = 0;
    let ventCount = 0;

    const tileAt = (x: number, y: number) => grid[y]?.[x] ?? '#';
    const tileOf = (px: number, py: number) => tileAt(Math.floor(px / TILE), Math.floor(py / TILE));
    const crackPhase = (x: number, y: number) => (x + y) * 0.22;
    const CRACK_CYCLE = CRACK.closed + CRACK.warn + CRACK.open;
    const crackState = (x: number, y: number, at = t) => {
        const c = (((at + crackPhase(x, y)) % CRACK_CYCLE) + CRACK_CYCLE) % CRACK_CYCLE;
        return c < CRACK.closed ? 'closed' : c < CRACK.closed + CRACK.warn ? 'warn' : 'open';
    };
    const VENT_CYCLE = VENT.quiet + VENT.warn + VENT.blast;
    const ventState = (v: TVent, at = t) => {
        const c = (at + v.ph) % VENT_CYCLE;
        return c < VENT.quiet ? 'quiet' : c < VENT.quiet + VENT.warn ? 'warn' : 'blast';
    };

    const loadLevel = (i: number) => {
        lvIndex = i;
        zone = Math.floor(i / 4);
        const lv = LEVELS[i]!;
        grid = lv.rows.map((r) => [...r]);
        drawBoard(lv, zone, boardPixels);
        updatePixelTexture(tex.board);
        back.texture = tex.back[zone]!;
        const rim = LOOKS[zone]!.rim;
        tint(hudLine, rim);
        tint(lvBox, rim);
        tint(tipEdge, rim);
        lavaCount = crackCount = slopeCount = ventCount = 0;
        gemsTotal = 0;
        for (const g of gemPool) g.on = g.s.visible = g.glow.visible = false;
        for (let y = 0; y < ROWS; y++)
            for (let x = 0; x < COLS; x++) {
                const c = tileAt(x, y);
                const px = x * TILE;
                const py = y * TILE;
                if (c === '~' && lavaCount < lavaPool.length) Object.assign(lavaPool[lavaCount++]!, { x: px, y: py, ph: (x % 2) + (y % 2) * 2 });
                else if (c === 'X' && crackCount < crackPool.length) Object.assign(crackPool[crackCount++]!, { x, y, ph: crackPhase(x, y) });
                else if ('<>^v'.includes(c) && slopeCount < slopePool.length) {
                    const d = c === '>' ? [1, 0] : c === '<' ? [-1, 0] : c === '^' ? [0, -1] : [0, 1];
                    Object.assign(slopePool[slopeCount++]!, { x: px + 8, y: py + 8, ph: 0, dx: d[0], dy: d[1] });
                } else if (c === 'F' && ventCount < ventPool.length) {
                    const v = ventPool[ventCount]!;
                    Object.assign(v, { x: px + 8, y: py + 8, ph: ventCount * 1.15, was: 'quiet' });
                    ventCount++;
                } else if (c === '*' && gemsTotal < gemPool.length) {
                    Object.assign(gemPool[gemsTotal]!, { x: px + 8, y: py + 8, on: true, ph: Math.random() * TAU });
                    gemsTotal++;
                } else if (c === 'S') {
                    startX = px + 8;
                    startY = py + 8;
                } else if (c === 'E') {
                    exitX = px + 8;
                    exitY = py + 8;
                }
            }
        lavaPool.forEach((o, k) => {
            o.s.visible = k < lavaCount;
            o.s.transform.x = BX + o.x;
            o.s.transform.y = BY + o.y;
        });
        crackPool.forEach((o, k) => {
            o.s.visible = k < crackCount;
            o.s.transform.x = BX + o.x * TILE;
            o.s.transform.y = BY + o.y * TILE;
        });
        slopePool.forEach((o, k) => {
            o.s.visible = k < slopeCount;
            o.s.transform.x = BX + o.x;
            o.s.transform.y = BY + o.y;
            o.s.transform.rotation = Math.atan2(o.dy, o.dx);
            tint(o.s, rim, 0.45);
        });
        ventPool.forEach((v, k) => (v.glow.visible = k < ventCount));
        exitGlow.transform.x = exitRing.transform.x = exitRing2.transform.x = BX + exitX;
        exitGlow.transform.y = exitRing.transform.y = exitRing2.transform.y = BY + exitY;
        lvText.text = zone + 1 + '-' + ((i % 4) + 1);
        nameText.text = lv.name;
        hudGems.forEach((g, k) => (g.visible = k < gemsTotal));
        gemsGot = 0;
        falls = 0;
        time = 0;
        resetBall();
        for (const p of parts) p.on = p.s.visible = false;
    };

    const resetBall = () => {
        Object.assign(ball$, { x: startX, y: startY, vx: 0, vy: 0, scale: 1 });
        tilt.x = tilt.y = 0;
    };

    const startLevel = (i: number) => {
        loadLevel(i);
        state = 'intro';
        stateTime = 0;
        paused = false;
        music.fade(1, 0.4);
        showBanner(zone + 1 + '-' + ((i % 4) + 1), LEVELS[i]!.name, LOOKS[zone]!.rim, 2.4);
    };

    // ---------- input: where the board is tilted ----------
    let autoPath: number[] = [];
    let autoT = 0;
    let autoTile = -1;
    const readTilt = (dt: number) => {
        if (AUTO) return autoTilt(dt);
        let ax = 0;
        let ay = 0;
        if (modo === 'tilt' && sensor.estado === 'listo') {
            const deg = SENS[st.sens]?.deg ?? 16;
            const a = apunte(deg, deg);
            ax = a.x;
            ay = -a.y;
            const m = Math.hypot(ax, ay);
            if (m < 0.05) ax = ay = 0;
            else if (m > 1) {
                ax /= m;
                ay /= m;
            }
            tilt.x = ax;
            tilt.y = ay;
        }
        // the d-pad, the keys and the stick tilt the board too (easing in, so a tap is gentle)
        let ix = (actions.isDown('right') ? 1 : 0) - (actions.isDown('left') ? 1 : 0);
        let iy = (actions.isDown('down') ? 1 : 0) - (actions.isDown('up') ? 1 : 0);
        let analog = false;
        if (joystick.active && Math.hypot(joystick.x, joystick.y) > 0.12) {
            ix = joystick.x;
            iy = joystick.y;
            analog = true;
        }
        if (modo === 'tilt' && sensor.estado === 'listo' && !ix && !iy) return;
        const m = Math.hypot(ix, iy);
        if (m > 1) {
            ix /= m;
            iy /= m;
        }
        const k = Math.min(1, dt * (analog ? 14 : 5));
        tilt.x += (ix - tilt.x) * k;
        tilt.y += (iy - tilt.y) * k;
    };

    // &auto: finds a way on the grid (crystals first, then the way out) and steers along it
    const autoTilt = (dt: number) => {
        const bx = Math.floor(ball$.x / TILE);
        const by = Math.floor(ball$.y / TILE);
        const here = by * COLS + bx;
        autoT -= dt;
        if (autoT <= 0 || here !== autoTile) {
            autoT = 0.3;
            autoTile = here;
            autoPath = findPath(bx, by);
        }
        // the next tile on the way, or the one after when the ball is already in it
        let target = autoPath[1] ?? autoPath[0] ?? here;
        const tx2 = (target % COLS) * TILE + 8;
        const ty2 = Math.floor(target / COLS) * TILE + 8;
        let wait = false;
        const nextC = tileAt(target % COLS, Math.floor(target / COLS));
        if (nextC === 'X' && [0, 0.4, 0.8].some((k) => crackState(target % COLS, Math.floor(target / COLS), t + k) !== 'closed')) wait = true;
        for (let k = 0; k < ventCount; k++) {
            const v = ventPool[k]!;
            if (Math.hypot(v.x - tx2, v.y - ty2) < VENT.reach + 6 && [0, 0.25, 0.5].some((k) => ventState(v, t + k) === 'blast')) wait = true;
        }
        if (wait && tileAt(bx, by) !== 'X') target = here;
        const gx = (target % COLS) * TILE + 8;
        const gy = Math.floor(target / COLS) * TILE + 8;
        let dx = gx - ball$.x;
        let dy = gy - ball$.y;
        const d = Math.hypot(dx, dy) || 1;
        const speed = Math.min(80, d * 4);
        dx = (dx / d) * speed - ball$.vx;
        dy = (dy / d) * speed - ball$.vy;
        // lean against the slope it is on
        const c = tileOf(ball$.x, ball$.y);
        const push = c === '>' ? [1, 0] : c === '<' ? [-1, 0] : c === '^' ? [0, -1] : c === 'v' ? [0, 1] : [0, 0];
        tilt.x = clamp(dx * 0.05 - (push[0]! * SLOPE) / ACC, -1, 1);
        tilt.y = clamp(dy * 0.05 - (push[1]! * SLOPE) / ACC, -1, 1);
    };
    const findPath = (sx: number, sy: number): number[] => {
        const goals = new Set<number>();
        for (let k = 0; k < gemsTotal; k++) {
            const g = gemPool[k]!;
            if (g.on) goals.add(Math.floor(g.y / TILE) * COLS + Math.floor(g.x / TILE));
        }
        if (!goals.size) goals.add(Math.floor(exitY / TILE) * COLS + Math.floor(exitX / TILE));
        const n = COLS * ROWS;
        const dist = new Float32Array(n).fill(1e9);
        const prev = new Int32Array(n).fill(-1);
        const done = new Uint8Array(n);
        const near = (x: number, y: number, chars: string) => [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([a, b]) => chars.includes(tileAt(x + a!, y + b!)));
        const cost = (x: number, y: number) => {
            const c = tileAt(x, y);
            let k = c === 'F' ? 8 : c === 'X' ? 2 : '<>^v'.includes(c) ? 1.6 : 1;
            if (near(x, y, 'O~')) k += 1.5;
            if (near(x, y, 'F')) k += 2;
            return k;
        };
        const s = sy * COLS + sx;
        dist[s] = 0;
        for (;;) {
            let u = -1;
            let best = 1e9;
            for (let i = 0; i < n; i++) if (!done[i] && dist[i]! < best) (best = dist[i]!), (u = i);
            if (u < 0 || goals.has(u)) {
                const path: number[] = [];
                for (let v = u; v >= 0; v = prev[v]!) path.unshift(v);
                return u < 0 ? [s] : path;
            }
            done[u] = 1;
            const ux = u % COLS;
            const uy = Math.floor(u / COLS);
            for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
                const vx = ux + a;
                const vy = uy + b;
                if (!PASSABLE.has(tileAt(vx, vy))) continue;
                const v = vy * COLS + vx;
                const nd = dist[u]! + cost(vx, vy);
                if (nd < dist[v]!) {
                    dist[v] = nd;
                    prev[v] = u;
                }
            }
        }
    };

    // ---------- rolling ----------
    const collide = () => {
        const cx = Math.floor(ball$.x / TILE);
        const cy = Math.floor(ball$.y / TILE);
        let hit = 0;
        for (let y = cy - 1; y <= cy + 1; y++)
            for (let x = cx - 1; x <= cx + 1; x++) {
                if (tileAt(x, y) !== '#') continue;
                const nx = clamp(ball$.x, x * TILE, x * TILE + TILE);
                const ny = clamp(ball$.y, y * TILE, y * TILE + TILE);
                let dx = ball$.x - nx;
                let dy = ball$.y - ny;
                const d = Math.hypot(dx, dy);
                if (d >= R) continue;
                if (d < 0.0001) {
                    dx = 0;
                    dy = -1;
                } else {
                    dx /= d;
                    dy /= d;
                }
                ball$.x += dx * (R - d);
                ball$.y += dy * (R - d);
                const vn = ball$.vx * dx + ball$.vy * dy;
                if (vn < 0) {
                    ball$.vx -= (1 + BOUNCE) * vn * dx;
                    ball$.vy -= (1 + BOUNCE) * vn * dy;
                    hit = Math.max(hit, -vn);
                }
            }
        return hit;
    };

    const lose = (kind: 'hoyo' | 'lava', x: number, y: number) => {
        if (DIOS) return;
        state = 'lost';
        stateTime = 0;
        lostKind = kind;
        lostAt = { x, y };
        falls++;
        if (kind === 'hoyo') sfx('fall');
        else {
            sfx('burn');
            flashT = 0.25;
            flashColor = '#ff5a1f';
            shake = 0.25;
            for (let i = 0; i < 26; i++) part(tex.bit, BX + ball$.x, BY + ball$.y, rnd(-70, 70), rnd(-110, -20), { g: 160, drag: 1, life: rnd(0.5, 1), add: true, color: pick(['#ff5a1f', '#ff9a2e', '#ffe066']) });
            for (let i = 0; i < 6; i++) part(tex.puff, BX + ball$.x + rnd(-4, 4), BY + ball$.y, rnd(-10, 10), rnd(-40, -20), { life: rnd(0.8, 1.3), color: '#5a5060', grow: 1.5, a: 0.5, z: 9 });
        }
    };

    const roll = (dt: number) => {
        const steps = 4;
        const h = dt / steps;
        const braking = actions.isDown('fire') || actions.isDown('dash');
        for (let s = 0; s < steps && state === 'play'; s++) {
            const c = tileOf(ball$.x, ball$.y);
            let ax = tilt.x * ACC;
            let ay = tilt.y * ACC;
            if (c === '>') ax += SLOPE;
            else if (c === '<') ax -= SLOPE;
            else if (c === '^') ay -= SLOPE;
            else if (c === 'v') ay += SLOPE;
            // holes pull Obsi in when it rolls close to the middle
            const tx0 = Math.floor(ball$.x / TILE);
            const ty0 = Math.floor(ball$.y / TILE);
            for (let y = ty0 - 1; y <= ty0 + 1; y++)
                for (let x = tx0 - 1; x <= tx0 + 1; x++) {
                    if (tileAt(x, y) !== 'O' || DIOS) continue;
                    const hx = x * TILE + 8;
                    const hy = y * TILE + 8;
                    const dx = hx - ball$.x;
                    const dy = hy - ball$.y;
                    const d = Math.hypot(dx, dy);
                    if (d < HOLE_IN) return lose('hoyo', hx, hy);
                    if (d < HOLE_PULL) {
                        const f = HOLE_FORCE * (1 - d / HOLE_PULL);
                        ax += (dx / d) * f;
                        ay += (dy / d) * f;
                    }
                }
            // fumaroles blow Obsi away
            for (let k = 0; k < ventCount; k++) {
                const v = ventPool[k]!;
                if (ventState(v) !== 'blast') continue;
                const dx = ball$.x - v.x;
                const dy = ball$.y - v.y;
                const d = Math.hypot(dx, dy);
                if (d < VENT.reach && d > 0.01) {
                    const f = VENT.force * (1 - d / VENT.reach);
                    ax += (dx / d) * f;
                    ay += (dy / d) * f;
                }
            }
            ball$.vx += ax * h;
            ball$.vy += ay * h;
            const fr = (c === 'A' ? ASH : 0) + (braking ? BRAKE : 0) + ROLL;
            const k = Math.max(0, 1 - fr * h);
            ball$.vx *= k;
            ball$.vy *= k;
            const sp = Math.hypot(ball$.vx, ball$.vy);
            if (sp > VMAX) {
                ball$.vx *= VMAX / sp;
                ball$.vy *= VMAX / sp;
            }
            ball$.x += ball$.vx * h;
            ball$.y += ball$.vy * h;
            const hit = collide();
            if (hit > 30 && bumpT <= 0) {
                sfx('bump', clamp(hit / 140, 0.25, 1));
                bumpT = 0.08;
                if (hit > 90) shake = Math.max(shake, 0.08);
            }
            // lava and open cracks melt it
            const lx = Math.floor(ball$.x / TILE);
            const ly = Math.floor(ball$.y / TILE);
            const here = tileAt(lx, ly);
            const inner = (m: number) => ball$.x > lx * TILE + m && ball$.x < lx * TILE + TILE - m && ball$.y > ly * TILE + m && ball$.y < ly * TILE + TILE - m;
            if (here === '~' && inner(2.5)) return lose('lava', ball$.x, ball$.y);
            if (here === 'X' && crackState(lx, ly) === 'open' && inner(3)) return lose('lava', ball$.x, ball$.y);
        }
        // how far it rolled turns the glints
        const sp = Math.hypot(ball$.vx, ball$.vy);
        ball$.roll += (sp * dt) / (TAU * 5.3);
        if (sp > 4) ball$.dir = Math.atan2(ball$.vy, ball$.vx);
        // crystals
        for (let k = 0; k < gemsTotal; k++) {
            const g = gemPool[k]!;
            if (!g.on || Math.hypot(g.x - ball$.x, g.y - ball$.y) > 10) continue;
            g.on = g.s.visible = g.glow.visible = false;
            gemsGot++;
            sfx('gem');
            for (let i = 0; i < 14; i++) {
                const a = (i / 14) * TAU;
                part(tex.bit, BX + g.x, BY + g.y, Math.cos(a) * 60, Math.sin(a) * 60, { drag: 3, life: 0.5, add: true, color: i % 2 ? LAVA.olive : '#e8ffd0' });
            }
            if (gemsGot === gemsTotal) showBanner('¡Todos!', 'olivinos ' + gemsGot + '/' + gemsTotal, LAVA.olive, 1.4);
        }
        // the way out
        if (Math.hypot(exitX - ball$.x, exitY - ball$.y) < 6.5) {
            state = 'exit';
            stateTime = 0;
            sfx('exit');
            music.fade(0.4, 0.5);
        }
        // sparks behind it when it goes fast
        if (sp > 110 && Math.random() < dt * 30) part(tex.dot, BX + ball$.x - ball$.vx * 0.03, BY + ball$.y - ball$.vy * 0.03, rnd(-10, 10), rnd(-10, 10), { life: 0.35, add: true, color: LOOKS[zone]!.rim, a: 0.8 });
    };

    const win = () => {
        const tenths = Math.max(1, Math.round(time * 10));
        const stars = [true, gemsGot === gemsTotal, falls === 0];
        const n = stars.filter(Boolean).length;
        const best = bestTimeOf(lvIndex);
        const record = !best || tenths < best;
        lavaStore.set((s) => {
            const e = [...s.estrellas.padEnd(LEVELS.length, '0')];
            e[lvIndex] = String(Math.max(Number(e[lvIndex]) || 0, n));
            s.estrellas = e.join('');
            const ts = s.tiempos.split(',');
            while (ts.length < LEVELS.length) ts.push('0');
            if (record) ts[lvIndex] = String(tenths);
            s.tiempos = ts.slice(0, LEVELS.length).join(',');
            s.abiertos = Math.max(s.abiertos, lvIndex + 1);
            if (lvIndex === LEVELS.length - 1) s.final = 1;
        });
        won = { stars, time: tenths, best: record ? tenths : best, record, shown: 0 };
        state = 'win';
        stateTime = 0;
        resSel = 0;
        sfx('clear');
        music.fade(0.6, 0.5);
    };

    // ---------- each frame ----------
    const updateBoard = (dt: number) => {
        const lavaFrame = Math.floor(t * 7) % 6;
        for (let k = 0; k < lavaCount; k++) lavaPool[k]!.s.texture = tex.lava[lavaFrame + lavaPool[k]!.ph * 6]!;
        for (let k = 0; k < crackCount; k++) {
            const o = crackPool[k]!;
            const s = crackState(o.x, o.y);
            o.s.texture = tex.lava[lavaFrame + ((o.x % 2) + (o.y % 2) * 2) * 6]!;
            const c = (((t + o.ph) % CRACK_CYCLE) + CRACK_CYCLE) % CRACK_CYCLE;
            if (s === 'closed') o.s.tint.a = 0;
            else if (s === 'warn') o.s.tint.a = 0.15 + 0.25 * ((c - CRACK.closed) / CRACK.warn) * (Math.floor(t * 10) % 2 ? 1 : 0.6);
            else o.s.tint.a = Math.min(1, (c - CRACK.closed - CRACK.warn) * 8);
            o.s.visible = s !== 'closed';
        }
        // a crack opening near Obsi rumbles
        if (state === 'play' && crackCount) {
            const bx = Math.floor(ball$.x / TILE);
            const by = Math.floor(ball$.y / TILE);
            for (let k = 0; k < crackCount; k++) {
                const o = crackPool[k]!;
                if (Math.abs(o.x - bx) + Math.abs(o.y - by) > 3) continue;
                if (crackState(o.x, o.y) === 'open' && crackState(o.x, o.y, t - dt) !== 'open') {
                    sfx('crack', 0.6);
                    break;
                }
            }
        }
        const chev = Math.floor(t * 10) % 8;
        for (let k = 0; k < slopeCount; k++) slopePool[k]!.s.texture = tex.chevron[chev]!;
        for (let k = 0; k < gemsTotal; k++) {
            const g = gemPool[k]!;
            g.s.visible = g.glow.visible = g.on;
            if (!g.on) continue;
            g.s.transform.x = g.glow.transform.x = BX + g.x;
            g.s.transform.y = BY + g.y + Math.sin(t * 3 + g.ph) * 1.2;
            g.glow.transform.y = BY + g.y;
            g.s.texture = tex.gem[Math.sin(t * 2.3 + g.ph) > 0.85 ? 1 : 0]!;
            g.glow.transform.scaleX = g.glow.transform.scaleY = 1.3 + Math.sin(t * 4 + g.ph) * 0.2;
        }
        // fumaroles
        for (let k = 0; k < ventCount; k++) {
            const v = ventPool[k]!;
            const s = ventState(v);
            v.glow.transform.x = BX + v.x;
            v.glow.transform.y = BY + v.y;
            v.glow.transform.scaleX = v.glow.transform.scaleY = s === 'blast' ? 3.5 : s === 'warn' ? 1.6 + Math.sin(t * 30) * 0.2 : 1;
            tint(v.glow, s === 'blast' ? '#fff0c0' : '#e8d84a', s === 'blast' ? 0.35 : s === 'warn' ? 0.35 : 0.12);
            const near = Math.hypot(v.x - ball$.x, v.y - ball$.y) < 90 && (state === 'play' || state === 'intro');
            if (s !== v.was) {
                if (s === 'warn' && near) sfx('hiss', 0.5);
                if (s === 'blast' && near) sfx('blast', 0.5);
                v.was = s;
            }
            if (s === 'warn' && Math.random() < dt * 14) part(tex.puff, BX + v.x + rnd(-3, 3), BY + v.y, rnd(-6, 6), rnd(-24, -12), { life: 0.6, color: '#e8e0f0', grow: 0.8, a: 0.35, z: 10 });
            if (s === 'blast' && Math.random() < dt * 70) {
                const a = rnd(0, TAU);
                const sp = rnd(50, 110);
                part(tex.puff, BX + v.x, BY + v.y, Math.cos(a) * sp, Math.sin(a) * sp, { drag: 3, life: rnd(0.5, 0.9), color: '#f0ecf8', grow: 1.6, a: 0.5, z: 10 });
            }
        }
        // the way out
        exitRing.transform.rotation += dt * 1.4;
        exitRing2.transform.rotation -= dt * 2.2;
        const pulse = 1 + Math.sin(t * 4) * 0.08;
        exitRing.transform.scaleX = exitRing.transform.scaleY = pulse;
        exitGlow.tint.a = 0.28 + Math.sin(t * 4) * 0.08;
        // embers rising off the lava now and then
        emberT -= dt;
        if (emberT <= 0 && lavaCount) {
            emberT = 0.12;
            const o = lavaPool[Math.floor(Math.random() * lavaCount)]!;
            part(tex.dot, BX + o.x + rnd(2, 14), BY + o.y + rnd(2, 14), rnd(-6, 6), rnd(-26, -12), { life: rnd(0.6, 1.2), add: true, color: pick(['#ff9a2e', '#ffe066']), z: -30 });
        }
    };

    const drawBallNow = () => {
        const show = state === 'play' || state === 'intro' || state === 'lost' || state === 'exit' || state === 'win';
        let x = ball$.x;
        let y = ball$.y;
        let sc = ball$.scale;
        let heat = 0;
        if (state === 'lost') {
            const k = Math.min(1, stateTime / 0.7);
            if (lostKind === 'hoyo') {
                x += (lostAt.x - x) * Math.min(1, k * 3);
                y += (lostAt.y - y) * Math.min(1, k * 3);
                sc = Math.max(0, 1 - k);
            } else {
                heat = 1;
                sc = stateTime < 0.25 ? 1 : 0;
            }
        } else if (state === 'exit' || state === 'win') {
            const k = Math.min(1, state === 'win' ? 1 : stateTime / 0.7);
            const a = k * TAU * 1.5;
            const r = (1 - k) * 6;
            x = exitX + Math.cos(a) * r + (ball$.x - exitX) * (1 - k) * (1 - k);
            y = exitY + Math.sin(a) * r + (ball$.y - exitY) * (1 - k) * (1 - k);
            sc = 1 - k;
        } else if (respawnT > 0) sc = 1 - respawnT / 0.35;
        // near the lava, the glass glows orange
        if (state === 'play') {
            const tx0 = Math.floor(x / TILE);
            const ty0 = Math.floor(y / TILE);
            for (let yy = ty0 - 1; yy <= ty0 + 1; yy++)
                for (let xx = tx0 - 1; xx <= tx0 + 1; xx++) {
                    const c = tileAt(xx, yy);
                    if (c === '~' || (c === 'X' && crackState(xx, yy) === 'open')) {
                        const d = Math.hypot(clamp(x, xx * TILE, xx * TILE + TILE) - x, clamp(y, yy * TILE, yy * TILE + TILE) - y);
                        heat = Math.max(heat, clamp(1 - d / 12, 0, 1) * 0.6);
                    }
                }
        }
        const sx = BX + x;
        const sy = BY + y;
        for (const s of [shadow, ball, glint, ballGlow]) s.visible = show && sc > 0.02;
        ball.transform.x = glint.transform.x = sx;
        ball.transform.y = glint.transform.y = sy;
        ball.transform.scaleX = ball.transform.scaleY = glint.transform.scaleX = glint.transform.scaleY = sc;
        shadow.transform.x = sx + 1.5 + tilt.x * 1.5;
        shadow.transform.y = sy + 2 + tilt.y * 1.5;
        shadow.transform.scaleX = shadow.transform.scaleY = sc;
        glint.texture = tex.glint[Math.floor(ball$.roll * 8) % 8]!;
        glint.transform.rotation = ball$.dir;
        ballGlow.transform.x = sx;
        ballGlow.transform.y = sy;
        if (heat > 0.02) tint(ballGlow, '#ff5a1f', heat * 0.6);
        else tint(ballGlow, LOOKS[zone]!.rim, 0.22);
        ballGlow.transform.scaleX = ballGlow.transform.scaleY = 1.6 * sc;
        tint(ball, heat > 0.95 ? '#ff6a2a' : '#ffffff');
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
            if (p.grow) p.s.transform.scaleX = p.s.transform.scaleY = p.s.transform.scaleX + p.grow * dt;
            p.s.tint.a = p.a * Math.min(1, (p.life / p.max) * 2.5);
        }
        flashT = Math.max(0, flashT - dt);
        tint(flash, flashColor, flashT * 1.4);
        shake = Math.max(0, shake - dt);
        const sx = shake > 0 ? Math.sin(t * 90) * shake * 6 : 0;
        boardSprite.transform.x = BX + sx;
    };

    const playing = () => state === 'intro' || state === 'play' || state === 'lost' || state === 'exit' || state === 'win';

    const drawHud = () => {
        const on = playing() || (paused && state !== 'calib');
        hudBits.forEach((s) => (s.visible = on));
        hudGems.forEach((g, k) => {
            g.visible = on && k < gemsTotal;
            tint(g, k < gemsGot ? '#ffffff' : '#3a3450');
        });
        timeText.text = fmt(Math.floor(time * 10));
        fallText.text = String(falls);
        tint(fallText, falls ? '#ff9a7a' : '#e8e0ff');
        bubble.transform.x = W - 14 + clamp(tilt.x, -1, 1) * 4.5;
        bubble.transform.y = HUD_Y + 10 + clamp(tilt.y, -1, 1) * 4.5;
        // the board and its pieces only show while a board is being played
        const board = on || state === 'calib';
        boardSprite.visible = board;
        for (let k = 0; k < lavaCount; k++) lavaPool[k]!.s.visible = board;
        if (!board) for (let k = 0; k < crackCount; k++) crackPool[k]!.s.visible = false;
        for (let k = 0; k < slopeCount; k++) slopePool[k]!.s.visible = board;
        for (let k = 0; k < gemsTotal; k++) gemPool[k]!.s.visible = gemPool[k]!.glow.visible = board && gemPool[k]!.on;
        for (let k = 0; k < ventCount; k++) ventPool[k]!.glow.visible = board;
        exitGlow.visible = exitRing.visible = exitRing2.visible = board;
        const showTip = state === 'intro' && stateTime > 0.4;
        tipBits.forEach((s) => (s.visible = showTip && !paused));
        if (showTip) {
            tipText.text = LEVELS[lvIndex]!.tip;
            tipFace.texture = tex.tina[Math.floor(t * 8) % 2 && stateTime < 2 ? 1 : 0]!;
        }
    };

    const titleOptions = () => (MOBILE ? ['Inclinando el teléfono', 'Con la cruceta'] : ['Jugar']);
    const pauseOptions = () => {
        const o: string[] = ['Seguir'];
        if (modo === 'tilt') o.push('Recalibrar el centro');
        if (MOBILE && haySensor()) o.push('Control: ' + (modo === 'tilt' ? 'inclinación' : 'cruceta'));
        if (modo === 'tilt') o.push('Sensibilidad: ' + SENS[st.sens]!.name);
        o.push('Reiniciar el laberinto', 'Elegir laberinto', 'Salir al menú');
        return o;
    };
    const resultOptions = () => (lvIndex < LEVELS.length - 1 ? ['Siguiente', 'Repetir', 'Elegir laberinto'] : ['Ver el final', 'Repetir', 'Elegir laberinto']);

    type TPanel = { who: 'tina' | 'obsi'; text: string };
    const storyPanels = (): TPanel[] => [
        { who: 'tina', text: '¡Obsi! ¡Qué susto! El Masaya tosió y se me regaron los olivinos del museo por toda la ladera.' },
        { who: 'obsi', text: '¡Yo se los traigo, Doña Tina! Para algo soy bolita: ruedo por donde sea.' },
        { who: 'tina', text: 'Ay, cuidado, mi amor: los hoyos no tienen fondo y la lava derrite la obsidiana. Salí siempre por el anillo de luz.' },
        {
            who: 'tina',
            text:
                (modo === 'tilt'
                    ? 'Incliná el teléfono y Obsi rueda para ese lado. '
                    : MOBILE
                      ? 'Con la cruceta inclinás el laberinto y Obsi rueda. '
                      : 'Con las flechas inclinás el laberinto y Obsi rueda. ') + (MOBILE ? 'Dejá apretado A o B para frenar.' : 'Espacio o Shift frenan.'),
        },
    ];
    const finalPanels = (): TPanel[] => [
        { who: 'tina', text: '¡Los olivinos del museo, todititos! Y vos sin un rayón. ¡Qué bolita más valiente!' },
        { who: 'obsi', text: 'El volcán ya se calmó. ¿Mañana rodamos otra vez?' },
        { who: 'tina', text: 'Cuando querás. Ahora vamos al mirador a ver el atardecer sobre la laguna.' },
    ];
    const panels = () => (state === 'final' ? finalPanels() : storyPanels());

    const drawPicker = () => {
        const on = state === 'select' && !paused;
        pickTitle.visible = pickName.visible = on;
        zoneLabels.forEach((z) => (z.visible = on));
        cards.forEach((c, i) => {
            const open = TODO || i <= st.abiertos;
            const selected = i === pickSel;
            const z = Math.floor(i / 4);
            for (const s of [c.frame, c.inside, c.lock, c.num, c.time, ...c.stars]) s.visible = on;
            if (!on) return;
            c.lock.visible = !open;
            c.num.visible = open;
            c.stars.forEach((s, k) => {
                s.visible = open;
                s.texture = tex.miniStar[k < starsOf(i) ? 1 : 0]!;
            });
            const best = bestTimeOf(i);
            c.time.text = open && best ? fmt(best) : '';
            const bob = selected ? Math.sin(t * 5) * 1 : 0;
            c.frame.transform.y = cardY(i) + bob;
            c.inside.transform.y = cardY(i) + 2 + bob;
            tint(c.frame, selected ? LOOKS[z]!.rim : open ? '#4a4460' : '#2a2638');
            tint(c.num, open ? (selected ? LOOKS[z]!.rim : '#ffffff') : '#6a6080');
        });
        if (on) {
            const open = TODO || pickSel <= st.abiertos;
            pickName.text = open ? LEVELS[pickSel]!.name : 'Terminá el anterior para abrirlo';
            tint(pickName, open ? '#ffffff' : '#8a80a8');
        }
    };

    const drawOverlay = () => {
        const title = state === 'title';
        const win$ = state === 'win' && stateTime > 0.2;
        const on = title || state === 'permiso' || state === 'calib' || paused || win$ || (state === 'select' && !paused);
        shade.visible = on;
        for (const s of [big, sub, info, prompt, prompt2]) s.visible = on;
        titleBits.forEach((s) => (s.visible = title));
        const story = state === 'story' || state === 'final';
        storyBits.forEach((s) => (s.visible = story));
        for (const s of [...resStars, ...resLines]) s.visible = win$ && !paused;
        const blink = Math.floor(t * 2) % 2 === 0;
        const opts = paused ? pauseOptions() : title ? titleOptions() : win$ && stateTime > 1.6 ? resultOptions() : [];
        const sel = paused ? pauseSel : title ? titleSel : resSel;
        menuLines.forEach((m, i) => {
            m.visible = on && i < opts.length;
            if (!m.visible) return;
            m.text = (i === sel ? '▶ ' : '   ') + opts[i]! + (i === sel ? ' ◀' : '   ');
            tint(m, i === sel ? LAVA.gold : '#d8d0f0');
            m.transform.y = (title ? 150 : win$ && !paused ? 158 : 64) + i * 14;
        });
        if (story) {
            const ps = panels();
            const p = ps[panel]!;
            storySays.text = p.text.slice(0, Math.floor(typed));
            storyMore.visible = typed >= p.text.length && blink;
            const talking = typed < p.text.length && Math.floor(t * 9) % 2 === 1;
            storyFace.texture = p.who === 'tina' ? tex.tina[talking ? 1 : 0]! : tex.obsi[Math.floor(t * 0.7) % 5 === 0 ? 1 : 0]!;
            storyWho.text = p.who === 'tina' ? 'Doña Tina' : 'Obsi';
            tint(storyWho, p.who === 'tina' ? LAVA.gold : '#b8a8ff');
            return;
        }
        if (!on) return;
        tint(shade, '#0c0816', title ? 0.2 : state === 'calib' && !paused ? 0.35 : state === 'select' ? 0.55 : 0.75);
        sub.transform.y = 50;
        info.transform.y = 100;
        prompt.transform.y = 176;
        prompt2.transform.y = 204;
        big.transform.y = 26;
        if (title) {
            big.text = '';
            titleText.transform.y = 16 + Math.sin(t * 3);
            titleShadow.transform.y = 18 + Math.sin(t * 3);
            titleObsi.transform.x = W / 2 + Math.sin(t * 1.3) * 60;
            titleObsi.transform.rotation = Math.sin(t * 1.3) * 0.25;
            titleObsi.texture = tex.obsi[Math.floor(t * 0.8) % 6 === 0 ? 1 : 0]!;
            titleObsiShadow.transform.x = titleObsi.transform.x + 3;
            sub.text = '';
            info.text = 'Ayudá a Obsi a juntar los olivinos del Masaya';
            info.transform.y = 126;
            prompt.text = '';
            const total = [...st.estrellas].reduce((a, c) => a + (Number(c) || 0), 0);
            prompt2.text = (total ? '★ ' + total + '/' + LEVELS.length * 3 + '   ·   ' : '') + (MOBILE ? 'A: jugar   ·   B: volver al menú' : 'Enter o clic: jugar   ·   Shift: menú');
        } else if (paused) {
            big.text = 'Pausa';
            sub.text = '';
            info.text = '';
            prompt.text = '';
            prompt2.text = MOBILE ? 'A: aceptar  ·  START: seguir  ·  B: menú' : 'Enter: aceptar  ·  P: seguir  ·  Shift: menú';
        } else if (state === 'select') {
            big.text = '';
            sub.text = '';
            info.text = '';
            prompt.text = '';
            prompt2.text = MOBILE ? 'A: jugar   ·   B: volver' : 'Enter: jugar   ·   Shift: volver';
        } else if (state === 'permiso') {
            big.text = 'Sensor de movimiento';
            sub.text =
                sensor.estado === 'negado'
                    ? 'No se pudo usar el sensor. Si tu teléfono preguntó, permite "Movimiento y orientación". Toca A para intentar otra vez.'
                    : sensor.estado === 'sin-sensor'
                      ? 'Este navegador no da el sensor de movimiento (hace falta una dirección https).'
                      : 'Si tu teléfono pregunta, toca "Permitir" para mover a Obsi inclinándolo.';
            info.text = '';
            prompt.text = '';
            prompt2.text = MOBILE ? 'B: jugar con la cruceta' : 'Shift: jugar con el teclado';
        } else if (state === 'calib') {
            big.text = '';
            sub.text = 'Sostené el teléfono como lo vas a jugar (acostado o un poco inclinado) y tocá A para fijar el centro.';
            sub.transform.y = BY + 50;
            info.text = '';
            prompt.text = blink ? 'A: centrar' : '';
            prompt.transform.y = BY + 96;
            prompt2.text = '';
        } else if (win$) {
            big.text = lvIndex === LEVELS.length - 1 ? '¡Llegaste al corazón del volcán!' : '¡Llegaste!';
            sub.text = LEVELS[lvIndex]!.name;
            sub.transform.y = 48;
            info.text = 'Tiempo ' + fmt(won.time) + (won.record ? '   ·   ¡récord!' : '   ·   mejor ' + fmt(won.best));
            info.transform.y = 136;
            prompt.text = '';
            prompt2.text = stateTime > 1.6 ? (MOBILE ? 'A: aceptar   ·   B: elegir laberinto' : 'Enter: aceptar   ·   Shift: elegir laberinto') : '';
            const labels = ['Llegaste a la salida', 'Olivinos ' + gemsGot + '/' + gemsTotal, falls ? 'Obsi se cayó ' + (falls === 1 ? 'una vez' : falls + ' veces') : 'Sin perder a Obsi'];
            const shown = Math.min(3, Math.floor((stateTime - 0.3) / 0.4) + 1);
            while (won.shown < shown) {
                const k = won.shown++;
                if (won.stars[k]) {
                    sfx('star');
                    for (let i = 0; i < 10; i++) {
                        const a = (i / 10) * TAU;
                        part(tex.bit, resStars[k]!.transform.x, resStars[k]!.transform.y, Math.cos(a) * 50, Math.sin(a) * 50, { drag: 3, life: 0.5, add: true, color: LAVA.gold, z: 86 });
                    }
                }
            }
            resStars.forEach((s, k) => {
                s.visible = k < shown;
                s.texture = tex.star[won.stars[k] ? 1 : 0]!;
                const age = stateTime - 0.3 - k * 0.4;
                const pop = won.stars[k] ? 1 + Math.max(0, 0.6 - age * 3) : 1;
                s.transform.scaleX = s.transform.scaleY = pop;
            });
            resLines.forEach((l, k) => {
                l.visible = k < shown;
                l.text = labels[k]!;
                tint(l, won.stars[k] ? LAVA.cream : '#8a80a8');
            });
        }
    };

    const beginStory = () => {
        panel = 0;
        typed = 0;
        state = 'story';
        stateTime = 0;
    };
    const toSelect = () => {
        state = 'select';
        stateTime = 0;
        back.texture = tex.back[Math.floor(pickSel / 4)]!;
        music.fade(0.8, 0.4);
    };
    const play = (i: number) => {
        if (modo === 'tilt') {
            loadLevel(i);
            afterCalib = 'intro';
            state = 'calib';
            stateTime = 0;
        } else startLevel(i);
    };
    const toManual = () => {
        modo = 'manual';
        desarmar();
    };
    const toMenu = () => {
        desarmar();
        scene.change('Menu');
    };

    // for headless tests: what is going on, without reading pixels
    (window as unknown as { __lava?: unknown }).__lava = {
        estado: () => state,
        nivel: () => lvIndex + 1,
        bola: () => ({ ...ball$ }),
        olivinos: () => [gemsGot, gemsTotal],
        caidas: () => falls,
        tilt: () => ({ ...tilt }),
        sensor: () => ({ ...sensor }),
    };

    if (MOBILE) armar();
    if (JUGAR) startLevel(FIRST);

    useUpdate((delta) => {
        const dt = Math.min(delta, 1 / 30);
        t += dt;
        stateTime += dt;
        bumpT = Math.max(0, bumpT - dt);
        const tap = pointer.justPressed() && (() => {
            const p = pointer.position();
            return !!p && p.worldX >= 0 && p.worldX <= W && p.worldY >= TOP && p.worldY <= BOTTOM;
        })();
        const a = actions.justPressed('fire') || (!MOBILE && keys.justPressed('Enter'));
        const backKey = actions.justPressed('dash');
        const pause = actions.justPressed('pause') && !keys.justPressed('Enter');
        const up = actions.justPressed('up');
        const down = actions.justPressed('down');
        const left = actions.justPressed('left');
        const right = actions.justPressed('right');

        updateEffects(dt);
        bannerT = Math.max(0, bannerT - dt);
        for (const s of [banner, bannerShadow, banner2, banner2Shadow]) s.visible = bannerT > 0 && !paused && playing();
        if (bannerT > 0) {
            const k = Math.min(1, bannerT * 3);
            banner.tint.a = banner2.tint.a = k;
            bannerShadow.tint.a = banner2Shadow.tint.a = k * 0.8;
        }
        if (playing() || state === 'calib') {
            if (!paused) updateBoard(dt);
        }

        if (state === 'title') {
            back.texture = tex.back[0]!;
            const n = titleOptions().length;
            if (up || down) {
                titleSel = (titleSel + (down ? 1 : n - 1)) % n;
                sfx('blip');
            }
            if (backKey) return toMenu();
            if (stateTime > 0.3 && (a || pause || (!MOBILE && tap))) {
                sfx('go');
                if (MOBILE && titleSel === 0) {
                    modo = 'tilt';
                    if (sensor.estado !== 'listo') armar();
                    state = 'permiso';
                    stateTime = 0;
                } else {
                    toManual();
                    beginStory();
                }
            }
        } else if (state === 'permiso') {
            if (sensor.estado === 'listo') beginStory();
            else if (backKey || (sensor.estado === 'sin-sensor' && stateTime > 2.5)) {
                toManual();
                beginStory();
            } else if (a && sensor.estado === 'negado') {
                sensor.estado = 'apagado';
                armar();
            }
        } else if (state === 'story' || state === 'final') {
            const ps = panels();
            const text = ps[panel]!.text;
            typed = Math.min(text.length, typed + dt * 55);
            const next = () => (state === 'final' ? toSelect() : toSelect());
            if (pause) next();
            else if (backKey && state === 'story') {
                state = 'title';
                stateTime = 0;
            } else if (a || tap) {
                if (typed < text.length) typed = text.length;
                else if (panel < ps.length - 1) {
                    panel++;
                    typed = 0;
                    sfx('blip');
                } else next();
            }
        } else if (state === 'select' && !paused) {
            const step = (right ? 1 : 0) - (left ? 1 : 0) + (down ? 4 : 0) - (up ? 4 : 0);
            if (step) {
                pickSel = (pickSel + step + LEVELS.length) % LEVELS.length;
                back.texture = tex.back[Math.floor(pickSel / 4)]!;
                sfx('blip');
            }
            if (backKey) {
                state = 'title';
                stateTime = 0;
            } else if (stateTime > 0.2 && (a || pause)) {
                if (TODO || pickSel <= st.abiertos) {
                    sfx('go');
                    play(pickSel);
                } else sfx('bump', 0.5);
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
            } else if (backKey) return toMenu();
            else if (a) {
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
                    lavaStore.set((s) => {
                        s.sens = (s.sens + 1) % SENS.length;
                    });
                } else if (o.startsWith('Reiniciar')) {
                    startLevel(lvIndex);
                } else if (o.startsWith('Elegir')) {
                    paused = false;
                    pickSel = lvIndex;
                    toSelect();
                } else return toMenu();
            }
            if (modo === 'tilt' && (sensor.estado === 'sin-sensor' || sensor.estado === 'negado') && !paused) toManual();
        } else if (state === 'calib') {
            if (pause) {
                paused = true;
                pauseSel = 0;
            } else if ((a || tap) && stateTime > 0.25) {
                centrar();
                sfx('go');
                if (afterCalib === 'intro') startLevel(lvIndex);
                else {
                    state = calibFrom;
                    stateTime = 0;
                }
            }
        } else if (pause && state !== 'win') {
            paused = true;
            pauseSel = 0;
            music.fade(0.3, 0.3);
        } else if (state === 'intro') {
            readTilt(dt);
            if (stateTime > 2.6 || ((a || tap) && stateTime > 0.5)) {
                state = 'play';
                stateTime = 0;
                bannerT = 0;
                showBanner('¡Ya!', '', LAVA.olive, 0.6);
                sfx('go');
            }
        } else if (state === 'play') {
            readTilt(dt);
            time += dt;
            respawnT = Math.max(0, respawnT - dt);
            roll(dt);
        } else if (state === 'lost') {
            time += dt;
            if (lostKind === 'hoyo' && stateTime < 0.6 && Math.random() < dt * 20) part(tex.dot, BX + lostAt.x + rnd(-5, 5), BY + lostAt.y + rnd(-5, 5), 0, 0, { life: 0.3, add: true, color: LOOKS[zone]!.rim, a: 0.7 });
            if (stateTime > 1.1) {
                resetBall();
                respawnT = 0.35;
                state = 'play';
                stateTime = 0;
                sfx('pop');
                for (let i = 0; i < 12; i++) {
                    const ang = (i / 12) * TAU;
                    part(tex.dot, BX + startX + Math.cos(ang) * 10, BY + startY + Math.sin(ang) * 10, -Math.cos(ang) * 30, -Math.sin(ang) * 30, { life: 0.33, add: true, color: LOOKS[zone]!.rim });
                }
            }
        } else if (state === 'exit') {
            if (stateTime < 0.7 && Math.random() < dt * 40) part(tex.dot, BX + exitX + rnd(-10, 10), BY + exitY + rnd(-10, 10), 0, -20, { life: 0.4, add: true, color: LAVA.neon });
            if (stateTime > 0.8) {
                flashT = 0.2;
                flashColor = LAVA.neon;
                win();
            }
        } else if (state === 'win') {
            if (stateTime > 1.6) {
                const opts = resultOptions();
                if (up || down) {
                    resSel = (resSel + (down ? 1 : opts.length - 1)) % opts.length;
                    sfx('blip');
                }
                if (backKey) {
                    pickSel = lvIndex;
                    toSelect();
                } else if (a || pause || tap) {
                    sfx('go');
                    if (resSel === 0) {
                        if (lvIndex < LEVELS.length - 1) {
                            pickSel = lvIndex + 1;
                            play(lvIndex + 1);
                        } else {
                            panel = 0;
                            typed = 0;
                            pickSel = lvIndex;
                            state = 'final';
                            stateTime = 0;
                            back.texture = tex.back[0]!;
                        }
                    } else if (resSel === 1) play(lvIndex);
                    else {
                        pickSel = lvIndex;
                        toSelect();
                    }
                }
            } else if ((a || tap) && stateTime > 0.4) stateTime = 1.6;
        }

        drawBallNow();
        drawHud();
        drawPicker();
        drawOverlay();
    });
    return createScene();
};
