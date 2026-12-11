// ECO: a game in the dark, original to this console. A swell broke the lens of the lighthouse at
// Punta Caracol and its pieces rolled down into the sea caves below. Luci goes down a rope with
// her grandmother's conch: the caves are pitch black, and only when she blows it does the echo
// run along the rock and show the walls for a few seconds. But the cegatones live down there,
// blind and all ears, and every sound she makes brings them to look. Five caves, plus an endless
// one.
import { createScene, createSprite, createText, getColor, useActions, useKeyboard, useScene, useSound, useUpdate } from 'nacatamalon';
import type { TColor, TSprite, TText, TTexture } from 'nacatamalon';
import { bloom, usePostProcess } from 'nacatamalon/effects';
import { createPixelTexture, createPixels, updatePixelTexture } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { MOBILE, joystick } from '../layout';
import { MENU_PAD, SCREEN_H, SCREEN_W } from '../screen';
import {
    ECO, LOOKS, T, TILE, buildCave, drawAlarm, drawBat, drawBeam, drawCegaton, drawDot, drawDrop, drawGlow, drawLifeIcon, drawLuci, drawLuciFace, drawMark, drawPebble, drawPile, drawRing, drawRope, drawShard,
    drawTencho, flood, paintCave,
} from '../arcade/eco-art';
import type { TCave, TCaveOpts, TMood, TP } from '../arcade/eco-art';
import { SFX, decay, sound, sweep } from '../arcade/synth';
import { useArcadeInput } from '../arcade/input';
import { ecoStore } from '../arcade/eco-store';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';
import { composeSong } from '../music';
import type { TTheme } from '../music';

const ECO_THEME: TTheme = { root: 38, minor: true, tempo: 76, chords: [[0, 'm'], [8, 'M'], [5, 'm'], [7, 'M']], drums: 'none', duty: 0.5 };

const W = SCREEN_W;
const TOP = -MENU_PAD;
const HUD_H = 14;
const COLS = W / TILE;
const ROWS = Math.floor((SCREEN_H - HUD_H) / TILE);
const FX = 0;
const FY = TOP + HUD_H + Math.floor((SCREEN_H - HUD_H - ROWS * TILE) / 2);
/** The darkness is painted at 2 screen pixels a dot, 4 dots a tile. */
const SUB = 4;
const DW = COLS * SUB;
const DH = ROWS * SUB;
const TAU = Math.PI * 2;

/** How long a lit tile stays lit, then how long it takes to go dark, and what is left of a tile seen. */
const FADE = 1.7;
const MEMORY = 0.07;
const PULSE_SPEED = 22; // tiles a second
const LUCI_SPEED = 52;
const LUCI_R = 3;

type TStage = TCaveOpts & { hunt: number };
const CAVES: TStage[] = [
    { shards: 3, monsters: 1, hunt: 36, water: false, bats: false, drips: false },
    { shards: 4, monsters: 2, hunt: 40, water: true, bats: false, drips: false },
    { shards: 4, monsters: 3, hunt: 42, water: false, bats: true, drips: false },
    { shards: 5, monsters: 3, hunt: 45, water: false, bats: false, drips: true },
    { shards: 5, monsters: 4, hunt: 49, water: true, bats: true, drips: true },
];
const STAGES = CAVES.length;
const endless = (depth: number): TStage => ({
    shards: 4,
    monsters: Math.min(6, 2 + Math.floor(depth / 2)),
    hunt: Math.min(52, 40 + depth * 2),
    water: depth % 3 === 1,
    bats: depth % 3 === 2,
    drips: depth % 2 === 1,
});

// test params: ?juego=eco&cueva=3 starts there, &jugar skips the story, &sinfin the endless cave,
// &auto plays by itself, &dios can't be caught
const QUERY = new URLSearchParams(location.search);
const FIRST_STAGE = Math.min(STAGES, Math.max(0, Math.floor(Number(QUERY.get('cueva')) || 0)));
const AUTO = QUERY.has('auto');
const GOD = QUERY.has('dios');
const START_SINFIN = QUERY.has('sinfin');

type TWho = 'tencho' | 'luci';
type TPanel = [TWho, string];

const help = MOBILE
    ? 'Movete con la cruceta o el joystick. Dejá apretado A y soltalo para soplar: entre más lo cargués, más lejos llega el eco. B tira una piedrita para distraerlos.'
    : 'Movete con las flechas. Dejá apretado Espacio y soltalo para soplar: entre más lo cargués, más lejos llega el eco. Shift tira una piedrita para distraerlos.';
const STORY: TPanel[][] = [
    [
        ['tencho', '¡Luci, despertate! Anoche la marejada reventó el lente del faro y los pedazos se fueron rodando a las cuevas de abajo.'],
        ['luci', '¿Y las lanchas? Sin faro se van a estrellar contra Punta Caracol.'],
        ['tencho', 'Por eso hay que bajar. Allá no hay ni una lucecita, pero llevá el caracol de tu abuela: soplalo y el eco te enseña las paredes por un ratito.'],
        ['tencho', 'Ojo: ahí viven los cegatones. No tienen ojos... pero oyen hasta un suspiro. Cada vez que soplés, van a ir a ver qué fue.'],
        ['tencho', help],
        ['tencho', 'Juntá todos los pedazos y volvé a la cuerda, que yo te jalo.'],
        ['luci', 'Entonces soplo poquito y camino calladita. ¡Ahí voy!'],
    ],
    [
        ['tencho', 'Esta gruta se llena con la marea. Si chapoteás en los charcos, los cegatones te van a oír: rodealos si podés.'],
    ],
    [
        ['tencho', 'Aquí duermen los murciélagos. Si el eco los despierta, salen volando con un alboroto que se oye en toda la cueva.'],
        ['luci', 'Mejor que vuelen lejos de mí, pues.'],
    ],
    [
        ['tencho', 'En el pozo gotea a cada rato. Cada gota suena... y alumbra un poquito. Aprovechalas, que los cegatones también las oyen.'],
    ],
    [
        ['tencho', 'El último pedazo, el más grande, está en la cámara honda. Ahí abajo los cegatones son más rápidos. ¡Cuidate, mija!'],
        ['luci', 'Tranquilo, abuelo. Ya aprendí a hablarle a la oscuridad.'],
    ],
];
const ENDING: TPanel[] = [
    ['tencho', '¡Mirá, Luci! El faro alumbra otra vez hasta el horizonte.'],
    ['luci', 'Y allá vienen las lanchas de regreso. Esta noche nadie se pierde.'],
    ['tencho', 'Aprendiste lo que sabía tu abuela: en la oscuridad, el que sabe escuchar nunca anda solo.'],
];
const SINFIN_INTRO: TPanel[] = [['tencho', 'Dicen que debajo de las cuevas hay más cuevas, y más abajo, más. ¿Hasta dónde te atrevés a bajar?']];

// ---------- sounds ----------
/** The conch: a hollow horn, with its echo coming back twice. */
const horn = (len: number, f: number, vol: number) => {
    const voices = [];
    for (const [delay, k] of [[0, 1], [0.32, 0.4], [0.62, 0.16]] as const) {
        const total = len + delay;
        const at = (t: number) => t * total - delay;
        voices.push(
            {
                len: total,
                freq: (t: number) => (at(t) < 0 ? 0 : f * (1 + 0.012 * Math.sin(at(t) * 32)) * (1 - 0.05 * (at(t) / len))),
                wave: 'tri' as const,
                env: (t: number) => (at(t) < 0 ? 0 : Math.min(1, at(t) * 14) * Math.pow(Math.max(0, 1 - at(t) / len), 1.1)),
                vol: vol * k,
            },
            {
                len: total,
                freq: (t: number) => (at(t) < 0 ? 0 : f * 2.01),
                wave: 'sine' as const,
                env: (t: number) => (at(t) < 0 ? 0 : Math.min(1, at(t) * 10) * Math.pow(Math.max(0, 1 - at(t) / len), 1.5)),
                vol: vol * k * 0.35,
            },
            {
                len: total,
                noise: (t: number) => (at(t) < 0 ? 0 : 1),
                noiseTone: () => 0.08,
                env: (t: number) => (at(t) < 0 ? 0 : Math.min(1, at(t) * 8) * Math.pow(Math.max(0, 1 - at(t) / len), 2)),
                vol: vol * k * 0.25,
            },
        );
    }
    return sound(...voices);
};
const SOUNDS = {
    sopla0: () => horn(0.32, 392, 0.3),
    sopla1: () => horn(0.6, 294, 0.34),
    sopla2: () => horn(1, 220, 0.38),
    carga: () => sound({ len: 0.06, freq: () => 1200, wave: 'sine', env: decay(2), vol: 0.06 }),
    piedra: () =>
        sound(
            { len: 0.06, noise: () => 1, noiseTone: () => 0.9, env: decay(3), vol: 0.35 },
            { len: 0.05, freq: sweep(1800, 1200), duty: 0.125, env: decay(3), vol: 0.08 },
            { len: 0.2, noise: (t) => (t > 0.45 && t < 0.62 ? 1 : 0), noiseTone: () => 0.9, env: decay(1), vol: 0.2 },
        ),
    lanza: () => sound({ len: 0.1, noise: () => 1, noiseTone: (t) => 0.2 + t * 0.4, env: (t) => Math.sin(t * Math.PI), vol: 0.12 }),
    agua: () =>
        sound(
            { len: 0.25, noise: () => 1, noiseTone: (t) => 0.5 - t * 0.4, env: decay(1.4), vol: 0.3 },
            { len: 0.12, freq: sweep(300, 700), wave: 'sine', env: decay(1.5), vol: 0.15 },
        ),
    gota: () =>
        sound(
            { len: 0.12, freq: sweep(900, 2100, 0.5), wave: 'sine', env: decay(2), vol: 0.22 },
            { len: 0.5, freq: (t) => (t < 0.35 ? 0 : 1600 + t * 400), wave: 'sine', env: (t) => (t < 0.35 ? 0 : Math.pow(1 - t, 1.2) * 0.3), vol: 0.2 },
        ),
    vidrio: () =>
        sound(
            ...[0, 7, 12, 19, 24].map((k, i) => ({
                len: 0.05 * i + 0.5,
                freq: (t: number) => (t * (0.05 * i + 0.5) < 0.05 * i ? 0 : 1047 * Math.pow(2, k / 12)),
                wave: 'sine' as const,
                env: (t: number) => (t * (0.05 * i + 0.5) < 0.05 * i ? 0 : Math.pow(1 - t, 1.1)),
                vol: 0.12,
            })),
        ),
    gruñe: () =>
        sound(
            { len: 0.55, freq: (t) => 95 + Math.sin(t * 70) * 22 - t * 25, wave: 'saw', env: (t) => Math.min(1, t * 8) * Math.pow(1 - t, 0.8), vol: 0.22 },
            { len: 0.55, noise: () => 1, noiseTone: () => 0.15, env: (t) => Math.min(1, t * 8) * Math.pow(1 - t, 1), vol: 0.2 },
            { len: 0.3, freq: sweep(1400, 2600), wave: 'sine', env: decay(2), vol: 0.05 },
        ),
    latido: () =>
        sound(
            { len: 0.32, freq: (t) => (t < 0.5 ? 70 - t * 40 : 62 - (t - 0.5) * 40), wave: 'sine', env: (t) => (t < 0.5 ? Math.pow(1 - t * 2, 2) : Math.pow(1 - (t - 0.5) * 2, 2) * 0.7), vol: 0.55 },
        ),
    golpe: () =>
        sound(
            { len: 0.5, noise: () => 1, noiseTone: (t) => 0.6 - t * 0.5, env: decay(1.4), vol: 0.45 },
            { len: 0.4, freq: sweep(260, 50), wave: 'saw', env: decay(1), vol: 0.25 },
            { len: 0.6, freq: (t) => 120 + Math.sin(t * 60) * 30, wave: 'saw', env: (t) => Math.sin(t * Math.PI), vol: 0.15 },
        ),
    aleteo: () =>
        sound(
            { len: 0.9, noise: () => 1, noiseTone: () => 0.5, env: (t) => (0.5 + 0.5 * Math.sin(t * 90)) * Math.sin(t * Math.PI), vol: 0.3 },
            { len: 0.9, freq: (t) => 3200 + Math.sin(t * 50) * 600, wave: 'sine', env: (t) => (Math.floor(t * 14) % 3 === 0 ? 1 : 0) * (1 - t), vol: 0.05 },
        ),
    abre: () =>
        sound(
            ...[0, 4, 7, 12, 16, 19].map((k, i) => ({
                len: 0.09 * i + 0.6,
                freq: (t: number) => (t * (0.09 * i + 0.6) < 0.09 * i ? 0 : 523 * Math.pow(2, k / 12)),
                wave: 'sine' as const,
                env: (t: number) => (t * (0.09 * i + 0.6) < 0.09 * i ? 0 : Math.pow(1 - t, 0.8)),
                vol: 0.12,
            })),
        ),
    sube: () => sound({ len: 0.9, freq: sweep(300, 900, 0.7), duty: 0.25, env: (t) => Math.min(1, t * 10) * (1 - t), vol: 0.1 }),
    blip: () => sound({ len: 0.05, freq: () => 880, duty: 0.25, env: decay(2), vol: 0.12 }),
    go: () => sound({ len: 0.18, freq: () => 1320, duty: 0.25, env: decay(1.2), vol: 0.14 }),
    clear: SFX.clear,
    over: SFX.death,
};

type TState = 'title' | 'story' | 'ready' | 'play' | 'hit' | 'climb' | 'tally' | 'over' | 'ending';
type TKind = 'luci' | 'piedra' | 'agua' | 'murcielago' | 'gota' | 'vidrio' | 'demo';
type TPulse = { kind: TKind; tx: number; ty: number; dist: Int16Array; buckets: number[][]; next: number; radius: number; maxR: number; hold: number };
type TMonster = {
    s: TSprite;
    alarm: TSprite;
    x: number;
    y: number;
    gx: number;
    gy: number;
    from: number;
    state: 'wander' | 'hunt' | 'search' | 'chase';
    target: Int16Array | null;
    searchT: number;
    alarmT: number;
    anim: number;
    face: number;
};
type TPart = { s: TSprite; on: boolean; x: number; y: number; vx: number; vy: number; g: number; drag: number; life: number; max: number; color: string; grow: number; scale: number };

export const Eco = () => {
    usePostProcess(bloom({ threshold: 0.72, intensity: 0.7, radius: 6 }));
    useScreenLook();
    useScreenOffset(MENU_PAD);
    const actions = useActions();
    const keys = useKeyboard();
    const scene = useScene();
    const input = useArcadeInput();
    const music = useBackgroundMusic(composeSong(ECO_THEME, 13));
    const snd = Object.fromEntries(Object.entries(SOUNDS).map(([k, f]) => [k, useSound(f(), { volume: 0.9 })])) as Record<keyof typeof SOUNDS, ReturnType<typeof useSound>>;
    const sfx = (name: keyof typeof SOUNDS, vol = 0.9) => {
        snd[name].setVolume(vol);
        snd[name].play();
    };

    // ---------- textures (they can't be made from an update) ----------
    const tx = (p: TPixels) => createPixelTexture(p);
    const caveP = createPixels(COLS * TILE, ROWS * TILE);
    const caveTex = tx(caveP);
    const darkP = createPixels(DW, DH);
    const darkTex = tx(darkP);
    const tex = {
        luci: [0, 1, 2].map((f) => tx(drawLuci(f))),
        luciBlow: tx(drawLuci(0, true)),
        cegaton: [0, 1].map((f) => tx(drawCegaton(f))),
        cegatonAlert: [0, 1].map((f) => tx(drawCegaton(f, true))),
        shard: [0, 1, 2, 3].map((f) => tx(drawShard(f))),
        mark: tx(drawMark()),
        rope: tx(drawRope()),
        beam: tx(drawBeam()),
        pile: tx(drawPile()),
        pebble: tx(drawPebble()),
        bat: [0, 1, 2].map((f) => tx(drawBat(f))),
        drop: tx(drawDrop()),
        ring: tx(drawRing(64, 2)),
        ringSmall: tx(drawRing(12, 1.5)),
        glow: tx(drawGlow(16)),
        dot: tx(drawDot(1)),
        life: tx(drawLifeIcon()),
        alarm: tx(drawAlarm()),
        tencho: Object.fromEntries((['habla', 'feliz'] as TMood[]).map((m) => [m, [false, true].map((b) => tx(drawTencho(m, b)))])) as Record<TMood, TTexture[]>,
        luciFace: Object.fromEntries((['habla', 'feliz'] as TMood[]).map((m) => [m, [false, true].map((b) => tx(drawLuciFace(m, b)))])) as Record<TMood, TTexture[]>,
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

    // ---------- the cave and its darkness ----------
    createSprite({ width: W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: ECO.ink, zIndex: -60 });
    createSprite({ texture: caveTex, anchor: { x: 0, y: 0 }, transform: { x: FX, y: FY }, zIndex: -50 });
    createSprite({ texture: darkTex, anchor: { x: 0, y: 0 }, transform: { x: FX, y: FY, scaleX: TILE / SUB, scaleY: TILE / SUB }, zIndex: 20 });
    const N = COLS * ROWS;
    const hold = new Float32Array(N);
    const light = new Float32Array(N);
    const wave = new Float32Array(N);
    const seen = new Uint8Array(N);

    const rope = createSprite({ texture: tex.rope, anchor: { x: 0.5, y: 1 }, zIndex: -5 });
    const beam = createSprite({ texture: tex.beam, anchor: { x: 0.5, y: 1 }, blend: 'additive', zIndex: 23, visible: false, tint: 'rgba(255,240,190,0.9)' });
    const ropeMark = createSprite({ texture: tex.mark, zIndex: 22, visible: false });
    const shards = Array.from({ length: 6 }, () => ({ s: createSprite({ texture: tex.shard[0]!, zIndex: -3, visible: false }), mark: createSprite({ texture: tex.mark, zIndex: 22, visible: false }), on: false, seen: false, x: 0, y: 0, tx: 0, ty: 0 }));
    const piles = Array.from({ length: 2 }, () => ({ s: createSprite({ texture: tex.pile, zIndex: -4, visible: false }), mark: createSprite({ texture: tex.mark, zIndex: 22, visible: false }), on: false, seen: false, x: 0, y: 0, tx: 0, ty: 0 }));
    const bats = Array.from({ length: 4 }, () => ({
        s: [0, 1, 2].map(() => createSprite({ texture: tex.bat[0]!, zIndex: 3, visible: false })),
        on: false,
        state: 'sleep' as 'sleep' | 'wake' | 'fly' | 'gone',
        t: 0,
        x: 0,
        y: 0,
        tx: 0,
        ty: 0,
        v: [] as { x: number; y: number; vx: number; vy: number }[],
    }));
    const drips = Array.from({ length: 4 }, () => ({ s: createSprite({ texture: tex.drop, zIndex: 2, visible: false }), on: false, x: 0, y: 0, tx: 0, ty: 0, t: 0, fall: -1 }));
    const monsters: TMonster[] = Array.from({ length: 6 }, () => ({
        s: createSprite({ texture: tex.cegaton[0]!, zIndex: 5, visible: false }),
        alarm: createSprite({ texture: tex.alarm, zIndex: 25, visible: false }),
        x: 0,
        y: 0,
        gx: 0,
        gy: 0,
        from: -1,
        state: 'wander',
        target: null,
        searchT: 0,
        alarmT: 0,
        anim: 0,
        face: 1,
    }));
    let monsterCount = 0;

    const luci = {
        s: createSprite({ texture: tex.luci[0]!, zIndex: 6, visible: false }),
        x: 0,
        y: 0,
        fx: 1,
        fy: 0,
        anim: 0,
        blowT: 0,
        invuln: 0,
        moving: false,
    };
    const chargeRing = createSprite({ texture: tex.ring, blend: 'additive', zIndex: 24, visible: false });
    const pebble = { s: createSprite({ texture: tex.pebble, zIndex: 7, visible: false }), on: false, x: 0, y: 0, vx: 0, vy: 0, left: 0 };

    // ---------- effects ----------
    const parts: TPart[] = Array.from({ length: 120 }, () => ({
        s: createSprite({ texture: tex.dot, zIndex: 30, visible: false }),
        on: false, x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 0, max: 1, color: '#ffffff', grow: 0, scale: 1,
    }));
    const part = (texture: TTexture, x: number, y: number, vx: number, vy: number, o: { g?: number; drag?: number; life?: number; color?: string; add?: boolean; scale?: number; grow?: number } = {}) => {
        const p = parts.find((q) => !q.on);
        if (!p) return;
        Object.assign(p, { on: true, x, y, vx, vy, g: o.g ?? 0, drag: o.drag ?? 0, life: o.life ?? 0.8, max: o.life ?? 0.8, color: o.color ?? '#ffffff', grow: o.grow ?? 0, scale: o.scale ?? 1 });
        p.s.texture = texture;
        p.s.blend = o.add ? 'additive' : 'alpha';
        p.s.transform.scaleX = p.s.transform.scaleY = p.scale;
        p.s.visible = true;
        tint(p.s, p.color);
    };
    const sparkle = (x: number, y: number, color: string, n = 10) => {
        for (let i = 0; i < n; i++) {
            const a = (i / n) * TAU + rnd(-0.2, 0.2);
            part(tex.dot, x, y, Math.cos(a) * 60, Math.sin(a) * 60, { drag: 4, life: 0.5, add: true, color });
        }
        part(tex.glow, x, y, 0, 0, { life: 0.4, add: true, color, scale: 0.6, grow: 2.5 });
    };
    const flash = createSprite({ width: W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(255,255,255,0)', zIndex: 70 });
    let flashT = 0;
    let flashColor = '#ffffff';

    // ---------- HUD ----------
    const hudY = TOP + 2;
    const hudBack = createSprite({ width: W, height: HUD_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(7,9,18,0.92)', zIndex: 58 });
    const hudLine = createSprite({ width: W, height: 1, anchor: { x: 0, y: 0 }, transform: { y: TOP + HUD_H - 1 }, tint: ECO.teal, zIndex: 59 });
    const lifeIcons = [0, 1, 2].map((i) => createSprite({ texture: tex.life, transform: { x: 9 + i * 11, y: hudY + 5 }, zIndex: 60 }));
    const stageText = createText({ text: '', anchor: { x: 0, y: 0 }, transform: { x: 42, y: hudY + 1 }, tint: ECO.cyan, zIndex: 60, font: 'nacatamalon:thin' });
    const shardIcon = createSprite({ texture: tex.shard[1]!, transform: { x: 258, y: hudY + 5, scaleX: 0.8, scaleY: 0.8 }, zIndex: 60 });
    const shardText = createText({ text: '', anchor: { x: 0, y: 0 }, transform: { x: 265, y: hudY + 1 }, tint: '#ffffff', zIndex: 60 });
    const pebbleIcon = createSprite({ texture: tex.pile, transform: { x: 304, y: hudY + 5, scaleX: 0.8, scaleY: 0.8 }, zIndex: 60 });
    const pebbleText = createText({ text: '', anchor: { x: 0, y: 0 }, transform: { x: 312, y: hudY + 1 }, tint: '#ffffff', zIndex: 60 });
    const scoreText = createText({ text: '0', anchor: { x: 1, y: 0 }, transform: { x: W - 6, y: hudY + 1 }, tint: ECO.gold, zIndex: 60 });
    const hudBits: (TSprite | TText)[] = [hudBack, hudLine, stageText, shardIcon, shardText, pebbleIcon, pebbleText, scoreText];

    // ---------- overlays ----------
    const midY = FY + (ROWS * TILE) / 2;
    const banner = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: midY - 12 }, tint: '#ffffff', zIndex: 66, visible: false });
    const bannerShadow = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2 + 2, y: midY - 10 }, tint: ECO.ink, zIndex: 65, visible: false });
    const banner2 = createText({ text: '', anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: midY + 8 }, tint: ECO.cream, zIndex: 66, visible: false });
    const banner2Shadow = createText({ text: '', anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2 + 1, y: midY + 9 }, tint: ECO.ink, zIndex: 65, visible: false });
    let bannerT = 0;
    const showBanner = (a: string, b: string, color: string, time = 1.8) => {
        banner.text = bannerShadow.text = a;
        banner2.text = banner2Shadow.text = b;
        tint(banner, color);
        bannerT = time;
    };

    const shade = createSprite({ width: W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(7,9,18,0.7)', zIndex: 80, visible: false });
    const big = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 34 }, tint: ECO.gold, zIndex: 84 });
    const sub = createText({ text: '', style: { maxWidth: 330, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 62 }, tint: ECO.cream, zIndex: 84, font: 'nacatamalon:thin' });
    const info = createText({ text: '', style: { maxWidth: 330, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 96 }, tint: '#bfefff', zIndex: 84, font: 'nacatamalon:thin' });
    const prompt = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 172 }, tint: '#ffffff', zIndex: 84 });
    const prompt2 = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 190 }, tint: '#a8c0d8', zIndex: 84, font: 'nacatamalon:thin' });
    const menuLines = [0, 1].map(() => createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 0 }, tint: '#ffffff', zIndex: 92, visible: false }));

    const titleShadow = createText({ text: 'ECO', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 + 2, y: 26 }, tint: '#06303a', zIndex: 91 });
    const titleText = createText({ text: 'ECO', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 24 }, tint: ECO.cyan, zIndex: 92 });
    const titleSub = createText({ text: 'el faro apagado', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 56 }, tint: ECO.gold, zIndex: 92 });
    const titleRec = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 150 }, tint: '#ffe9a0', zIndex: 92, font: 'nacatamalon:thin' });
    const titleBits: (TSprite | TText)[] = [titleShadow, titleText, titleSub, titleRec];

    const SB_Y = FY + ROWS * TILE - 66;
    const storyBox = createSprite({ width: W - 16, height: 60, anchor: { x: 0, y: 0 }, transform: { x: 8, y: SB_Y }, tint: 'rgba(9,14,28,0.95)', zIndex: 85, visible: false });
    const storyEdge = createSprite({ width: W - 16, height: 2, anchor: { x: 0, y: 0 }, transform: { x: 8, y: SB_Y }, tint: ECO.cyan, zIndex: 86, visible: false });
    const storyFaceBack = createSprite({ width: 70, height: 70, transform: { x: 46, y: SB_Y - 30 }, tint: 'rgba(9,14,28,0.95)', zIndex: 85, visible: false });
    const storyFace = createSprite({ texture: tex.tencho.habla[0]!, transform: { x: 46, y: SB_Y - 30, scaleX: 2, scaleY: 2 }, zIndex: 86, visible: false });
    const storyWho = createText({ text: '', transform: { x: 90, y: SB_Y + 7 }, tint: ECO.gold, zIndex: 86, visible: false });
    const storySays = createText({ text: '', style: { maxWidth: W - 110 }, transform: { x: 90, y: SB_Y + 21 }, tint: ECO.cream, zIndex: 86, font: 'nacatamalon:thin', visible: false });
    const storyMore = createText({ text: '▼', transform: { x: W - 22, y: SB_Y + 46 }, tint: ECO.cyan, zIndex: 86, font: 'nacatamalon:thin', visible: false });
    const storyBits = [storyBox, storyEdge, storyFaceBack, storyFace, storyWho, storySays, storyMore];

    // ---------- the game's state ----------
    const st = ecoStore.state;
    let state: TState = 'title';
    let stateTime = 0;
    let paused = false;
    let pauseSel = 0;
    let titleSel = START_SINFIN ? 1 : 0;
    let sinFin = false;
    let depth = 0;
    let stage = 0;
    let lives = 3;
    let score = 0;
    let stageScore = 0;
    let pebbles = 2;
    let found = 0;
    let need = 0;
    let pulsesUsed = 0;
    let caveTime = 0;
    let charging = false;
    let charge = 0;
    let chargeTick = 0;
    let cooldown = 0;
    let splashT = 0;
    let beatT = 0;
    let danger = 0;
    let growlT = 0;
    let demoT = 0;
    let panels: TPanel[] = [];
    let panel = 0;
    let typed = 0;
    let afterStory: 'ready' | 'ending' = 'ready';
    let tally: string[] = [];
    let opened = false;
    let t = 0;
    let cave: TCave = buildCave(1000, COLS, ROWS, CAVES[0]!);
    let opts: TStage = CAVES[0]!;
    let pulses: TPulse[] = [];
    let playerDist = new Int16Array(N).fill(-1);
    let playerTile = -1;
    const startDist = new Int16Array(N);

    const idx = (x: number, y: number) => y * COLS + x;
    const tileOf = (px: number, py: number) => ({ x: Math.floor((px - FX) / TILE), y: Math.floor((py - FY) / TILE) });
    const cx = (x: number) => FX + x * TILE + TILE / 2;
    const cy = (y: number) => FY + y * TILE + TILE / 2;
    const cell = (x: number, y: number) => (x < 0 || y < 0 || x >= COLS || y >= ROWS ? T.wall : cave.cells[idx(x, y)]!);
    const solidAt = (px: number, py: number) => {
        const p = tileOf(px, py);
        return cell(p.x, p.y) === T.wall;
    };
    const blocked = (px: number, py: number, r: number) => solidAt(px - r, py - r) || solidAt(px + r, py - r) || solidAt(px - r, py + r) || solidAt(px + r, py + r);

    const saveRecord = () => {
        if (sinFin) {
            if (depth > st.sinFin)
                ecoStore.set((s) => {
                    s.sinFin = depth;
                });
        } else if (score > st.record || stage + (state === 'tally' ? 1 : 0) > st.cuevas)
            ecoStore.set((s) => {
                s.record = Math.max(s.record, score);
                if (state === 'tally') s.cuevas = Math.max(s.cuevas, stage + 1);
            });
    };

    // ---------- sound pulses ----------
    const makePulse = (tx0: number, ty0: number, maxR: number, kind: TKind, holdTime: number) => {
        const dist = flood(cave, tx0, ty0, maxR);
        const buckets: number[][] = Array.from({ length: maxR + 2 }, () => []);
        for (let i = 0; i < N; i++) {
            const d = dist[i]!;
            if (d < 0) continue;
            const b = Math.floor(d / 10);
            if (b <= maxR + 1) buckets[b]!.push(i);
        }
        pulses.push({ kind, tx: tx0, ty: ty0, dist, buckets, next: 0, radius: 0, maxR, hold: holdTime });
        if (kind !== 'demo') part(tex.ringSmall, cx(tx0), cy(ty0), 0, 0, { life: 0.35, add: true, color: kind === 'luci' ? ECO.cyan : '#ffffff', scale: 0.4, grow: maxR * 0.35 });
    };
    const hear = (m: TMonster, p: TPulse) => {
        if (p.kind === 'demo' || m.state === 'chase') return;
        m.state = 'hunt';
        m.target = p.dist;
        m.alarmT = 0.9;
        if (growlT <= 0) {
            const d = Math.hypot(m.x - luci.x, m.y - luci.y) / TILE;
            sfx('gruñe', Math.max(0.25, 0.9 - d * 0.03));
            growlT = 0.5;
        }
    };
    const advancePulses = (dt: number) => {
        for (const p of pulses) {
            p.radius += PULSE_SPEED * dt;
            while (p.next < p.buckets.length && p.next <= p.radius) {
                const d = p.next;
                const h = p.hold * (1 - 0.35 * (d / (p.maxR + 1)));
                const tiles = p.buckets[d]!;
                for (const i of tiles) {
                    if (hold[i]! < h) hold[i] = h;
                    light[i] = 1;
                    wave[i] = 1;
                    seen[i] = 1;
                }
                if (d <= p.maxR) {
                    for (let k = 0; k < monsterCount; k++) {
                        const m = monsters[k]!;
                        const mt = tileOf(m.x, m.y);
                        if (Math.floor(p.dist[idx(mt.x, mt.y)]! / 10) === d) hear(m, p);
                    }
                    for (const b of bats)
                        if (b.on && b.state === 'sleep' && p.kind !== 'murcielago' && p.kind !== 'demo' && Math.floor(p.dist[idx(b.tx, b.ty)]! / 10) === d) {
                            b.state = 'wake';
                            b.t = 0.35;
                        }
                }
                p.next++;
            }
        }
        pulses = pulses.filter((p) => p.next < p.buckets.length);
    };

    const updateLight = (dt: number) => {
        for (let i = 0; i < N; i++) {
            if (hold[i]! > 0) {
                hold[i]! -= dt;
                light[i] = 1;
            } else {
                const floor = seen[i] ? MEMORY : 0;
                light[i] = Math.max(floor, light[i]! - dt / FADE);
            }
            if (wave[i]! > 0) wave[i] = Math.max(0, wave[i]! - dt * 4.5);
        }
        if (opened) {
            // the light coming down the hole
            for (let dy = -3; dy <= 3; dy++)
                for (let dx = -3; dx <= 3; dx++) {
                    const x = cave.start.x + dx;
                    const y = cave.start.y + dy;
                    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
                    const v = 0.75 * (1 - Math.hypot(dx, dy) / 3.6);
                    const i = idx(x, y);
                    if (v > light[i]!) light[i] = v;
                    seen[i] = 1;
                }
        }
    };

    // per column of the darkness: which tiles it sits between, and how far
    const colA = new Int32Array(DW);
    const colB = new Int32Array(DW);
    const colF = new Float32Array(DW);
    for (let x = 0; x < DW; x++) {
        const u = (x + 0.5) / SUB - 0.5;
        const a = Math.floor(u);
        colA[x] = Math.max(0, Math.min(COLS - 1, a));
        colB[x] = Math.max(0, Math.min(COLS - 1, a + 1));
        colF[x] = u - a;
    }
    const CY_R = 0x5f;
    const CY_G = 0xf2;
    const CY_B = 0xff;
    const paintDark = (showLuci: boolean) => {
        const d = darkP.data;
        const lx = (luci.x - FX) / (TILE / SUB);
        const ly = (luci.y - FY) / (TILE / SUB);
        const gr = 8.5;
        const gr2 = gr * gr;
        const dr = Math.round(danger * 34);
        const db = Math.round(danger * 10);
        let o = 0;
        for (let y = 0; y < DH; y++) {
            const v = (y + 0.5) / SUB - 0.5;
            const a = Math.floor(v);
            const r0 = Math.max(0, Math.min(ROWS - 1, a)) * COLS;
            const r1 = Math.max(0, Math.min(ROWS - 1, a + 1)) * COLS;
            const fy = v - a;
            const gy = y - ly;
            for (let x = 0; x < DW; x++) {
                const ca = colA[x]!;
                const cb = colB[x]!;
                const fx = colF[x]!;
                const top = light[r0 + ca]! * (1 - fx) + light[r0 + cb]! * fx;
                const bot = light[r1 + ca]! * (1 - fx) + light[r1 + cb]! * fx;
                let L = top * (1 - fy) + bot * fy;
                const wt = wave[r0 + ca]! * (1 - fx) + wave[r0 + cb]! * fx;
                const wb = wave[r1 + ca]! * (1 - fx) + wave[r1 + cb]! * fx;
                const Wv = wt * (1 - fy) + wb * fy;
                if (showLuci) {
                    const gx = x - lx;
                    const g = 1 - (gx * gx + gy * gy) / gr2;
                    if (g > 0 && g * 0.8 > L) L = g * 0.8;
                }
                let A = 1 - L;
                const k = Wv > 1 ? 1 : Wv;
                if (k * 0.55 > A) A = k * 0.55;
                d[o] = dr + (CY_R - dr) * k;
                d[o + 1] = CY_G * k;
                d[o + 2] = db + (CY_B - db) * k;
                d[o + 3] = A * 255;
                o += 4;
            }
        }
        updatePixelTexture(darkTex);
    };

    // ---------- setting up a cave ----------
    const setupCave = () => {
        opts = sinFin ? endless(depth) : CAVES[stage]!;
        const seed = sinFin ? Math.floor(Math.random() * 1e6) : 1000 + stage * 77;
        cave = buildCave(seed, COLS, ROWS, opts);
        // a seed that grew a cave with no room for everything: another one
        for (let k = 1; k < 8 && cave.shards.length < opts.shards; k++) cave = buildCave(seed + k * 131, COLS, ROWS, opts);
        paintCave(caveP, cave, LOOKS[sinFin ? 5 : stage]!, seed);
        updatePixelTexture(caveTex);
        hold.fill(0);
        light.fill(0);
        wave.fill(0);
        seen.fill(0);
        pulses = [];
        flood(cave, cave.start.x, cave.start.y, 9999, startDist);
        rope.transform.x = cx(cave.start.x) - 7;
        rope.transform.y = cy(cave.start.y) + 4;
        beam.transform.x = rope.transform.x;
        beam.transform.y = rope.transform.y + 2;
        ropeMark.transform.x = rope.transform.x;
        ropeMark.transform.y = cy(cave.start.y) - 12;
        shards.forEach((s, i) => {
            const p = cave.shards[i];
            s.on = !!p;
            s.seen = false;
            if (p) Object.assign(s, { tx: p.x, ty: p.y, x: cx(p.x), y: cy(p.y) });
        });
        piles.forEach((s, i) => {
            const p = cave.piles[i];
            s.on = !!p;
            s.seen = false;
            if (p) Object.assign(s, { tx: p.x, ty: p.y, x: cx(p.x), y: cy(p.y) });
        });
        bats.forEach((b, i) => {
            const p = cave.bats[i];
            b.on = !!p;
            b.state = 'sleep';
            if (p) Object.assign(b, { tx: p.x, ty: p.y, x: cx(p.x), y: cy(p.y) });
            b.v = [0, 1, 2].map((k) => ({ x: b.x + (k - 1) * 4, y: b.y - 2 + (k % 2) * 2, vx: 0, vy: 0 }));
        });
        drips.forEach((d, i) => {
            const p = cave.drips[i];
            d.on = !!p;
            d.fall = -1;
            d.t = rnd(1, 6);
            if (p) Object.assign(d, { tx: p.x, ty: p.y, x: cx(p.x), y: cy(p.y) });
        });
        need = cave.shards.length;
        found = 0;
        opened = false;
        pebbles = 2;
        pulsesUsed = 0;
        caveTime = 0;
        stageScore = score;
        resetActors();
    };
    const resetActors = () => {
        luci.x = cx(cave.start.x);
        luci.y = cy(cave.start.y);
        luci.fx = 1;
        luci.fy = 0;
        luci.invuln = 0;
        playerTile = -1;
        charging = false;
        charge = 0;
        pebble.on = false;
        monsterCount = cave.monsters.length;
        monsters.forEach((m, i) => {
            const p = cave.monsters[i];
            if (!p) return;
            Object.assign(m, { x: cx(p.x), y: cy(p.y), gx: cx(p.x), gy: cy(p.y), from: -1, state: 'wander', target: null, searchT: 0, alarmT: 0, anim: Math.random() * 4, face: 1 });
        });
    };
    const resetCave = () => {
        setupCave();
        state = 'ready';
        stateTime = 0;
        showBanner(sinFin ? 'Cueva ' + (depth + 1) : LOOKS[stage]!.name, need + ' pedazos del lente', ECO.cyan);
        music.fade(0.55, 1);
    };
    const respawn = () => {
        resetActors();
        luci.invuln = 2.5;
        state = 'play';
        stateTime = 0;
        // a free little look around
        makePulse(cave.start.x, cave.start.y, 6, 'demo', 1.2);
    };
    const startStory = (list: TPanel[], after: 'ready' | 'ending') => {
        panels = list;
        panel = 0;
        typed = 0;
        afterStory = after;
        state = 'story';
        stateTime = 0;
    };
    const newGame = (endlessMode: boolean) => {
        sinFin = endlessMode;
        depth = 0;
        score = 0;
        lives = 3;
        stage = endlessMode ? 0 : Math.max(0, FIRST_STAGE - 1);
        if (!endlessMode) setupCave();
        startStory(endlessMode ? SINFIN_INTRO : STORY[stage]!, 'ready');
    };

    // ---------- Luci's sounds ----------
    const blow = (c: number) => {
        const lt = tileOf(luci.x, luci.y);
        const r = Math.round(5 + c * 13);
        makePulse(lt.x, lt.y, r, 'luci', 1.4 + c * 1.2);
        sfx(c < 0.34 ? 'sopla0' : c < 0.75 ? 'sopla1' : 'sopla2');
        pulsesUsed++;
        cooldown = 0.3;
        luci.blowT = 0.35;
    };
    const throwPebble = () => {
        if (pebbles <= 0 || pebble.on) return;
        pebbles--;
        const l = Math.hypot(luci.fx, luci.fy) || 1;
        Object.assign(pebble, { on: true, x: luci.x, y: luci.y - 3, vx: (luci.fx / l) * 150, vy: (luci.fy / l) * 150, left: TILE * 7.5 });
        sfx('lanza');
    };
    const landPebble = () => {
        pebble.on = false;
        const p = tileOf(pebble.x, pebble.y);
        makePulse(p.x, p.y, 6, 'piedra', 1.3);
        sfx('piedra', 0.8);
        for (let i = 0; i < 5; i++) part(tex.dot, pebble.x, pebble.y, rnd(-30, 30), rnd(-40, -10), { g: 160, life: 0.4, color: '#c8ccd8' });
    };

    // ---------- the cegatones ----------
    const neighbours = (x: number, y: number) =>
        [
            [x + 1, y],
            [x - 1, y],
            [x, y + 1],
            [x, y - 1],
        ].filter(([a, b]) => cell(a!, b!) !== T.wall) as [number, number][];
    const stepMonster = (m: TMonster, dt: number) => {
        const mt = tileOf(m.x, m.y);
        const pd = playerDist[idx(mt.x, mt.y)]!;
        // close enough to smell her
        if (luci.invuln <= 0 && pd >= 0 && pd <= 30 && state === 'play') {
            if (m.state !== 'chase') m.alarmT = 0.9;
            m.state = 'chase';
        } else if (m.state === 'chase' && (pd < 0 || pd > 50 || luci.invuln > 0)) {
            m.state = 'search';
            m.searchT = 2.5;
        }
        const speed = m.state === 'hunt' ? opts.hunt : m.state === 'chase' ? opts.hunt * 0.85 : m.state === 'search' ? 20 : 13;
        const dx = m.gx - m.x;
        const dy = m.gy - m.y;
        const dd = Math.hypot(dx, dy);
        const stepLen = speed * dt;
        if (dd > stepLen) {
            m.x += (dx / dd) * stepLen;
            m.y += (dy / dd) * stepLen;
            if (Math.abs(dx) > 0.3) m.face = dx > 0 ? 1 : -1;
        } else {
            m.x = m.gx;
            m.y = m.gy;
            // pick the next tile
            const here = tileOf(m.x, m.y);
            const ns = neighbours(here.x, here.y);
            let next: [number, number] | undefined;
            const down = (field: Int16Array) => {
                const cur = field[idx(here.x, here.y)]!;
                let bestD = cur < 0 ? 9999 : cur;
                let best: [number, number] | undefined;
                for (const n of ns) {
                    const v = field[idx(n[0], n[1])]!;
                    if (v >= 0 && v < bestD) {
                        bestD = v;
                        best = n;
                    }
                }
                return best;
            };
            if (m.state === 'hunt' && m.target) {
                next = down(m.target);
                if (!next) {
                    m.state = 'search';
                    m.searchT = 2.5;
                }
            } else if (m.state === 'chase') next = down(playerDist);
            if (!next) {
                const from = m.from;
                const fresh = ns.filter((n) => idx(n[0], n[1]) !== from);
                next = fresh.length ? pick(fresh) : ns[0];
            }
            m.from = idx(here.x, here.y);
            if (next) {
                m.gx = cx(next[0]);
                m.gy = cy(next[1]);
            }
        }
        if (m.state === 'search') {
            m.searchT -= dt;
            if (m.searchT <= 0) m.state = 'wander';
        }
        m.anim += dt * (speed / 6);
        m.alarmT -= dt;
    };

    // ---------- the auto player (for tests) ----------
    let botField: Int16Array | null = null;
    let botGoal = -1;
    let botT = 0;
    let botPulse = 1;
    const botMove = (dt: number) => {
        const lt = tileOf(luci.x, luci.y);
        let goal: TP | null = null;
        let gd = 99999;
        const here = flood(cave, lt.x, lt.y);
        for (const s of shards)
            if (s.on) {
                const d = here[idx(s.tx, s.ty)]!;
                if (d >= 0 && d < gd) {
                    gd = d;
                    goal = { x: s.tx, y: s.ty };
                }
            }
        if (!goal) goal = cave.start;
        const g = idx(goal.x, goal.y);
        botT -= dt;
        if (g !== botGoal || botT <= 0) {
            botField = flood(cave, goal.x, goal.y);
            botGoal = g;
            botT = 0.5;
        }
        botPulse -= dt;
        if (botPulse <= 0) {
            botPulse = 2.6;
            blow(0.15);
        }
        const f = botField!;
        const cur = f[idx(lt.x, lt.y)]!;
        let best: [number, number] | null = null;
        let bd = cur;
        for (const n of neighbours(lt.x, lt.y)) {
            const v = f[idx(n[0], n[1])]!;
            if (v >= 0 && v < bd) {
                bd = v;
                best = n;
            }
        }
        const tx0 = best ? cx(best[0]) : cx(goal.x);
        const ty0 = best ? cy(best[1]) : cy(goal.y);
        const mx = tx0 - luci.x;
        const my = ty0 - luci.y;
        const l = Math.hypot(mx, my);
        return l < 0.5 ? { x: 0, y: 0 } : { x: mx / l, y: my / l };
    };

    // ---------- the play ----------
    const play = (dt: number, fire: boolean, back: boolean) => {
        caveTime += dt;
        cooldown -= dt;
        growlT -= dt;
        luci.blowT -= dt;
        luci.invuln -= dt;
        // moving
        let mx = 0;
        let my = 0;
        if (AUTO) {
            const v = botMove(dt);
            mx = v.x;
            my = v.y;
        } else {
            if (joystick.active && Math.hypot(joystick.x, joystick.y) > 0.25) {
                mx = joystick.x;
                my = joystick.y;
            } else {
                mx = (input.held('right') ? 1 : 0) - (input.held('left') ? 1 : 0);
                my = (input.held('down') ? 1 : 0) - (input.held('up') ? 1 : 0);
            }
            const l = Math.hypot(mx, my);
            if (l > 1) {
                mx /= l;
                my /= l;
            }
        }
        luci.moving = Math.hypot(mx, my) > 0.1;
        if (luci.moving) {
            luci.fx = mx;
            luci.fy = my;
            const sp = LUCI_SPEED * (charging ? 0.6 : 1) * dt;
            const nx = luci.x + mx * sp;
            if (!blocked(nx, luci.y, LUCI_R)) luci.x = nx;
            const ny = luci.y + my * sp;
            if (!blocked(luci.x, ny, LUCI_R)) luci.y = ny;
            luci.anim += dt * 9;
        }
        const lt = tileOf(luci.x, luci.y);
        const li = idx(lt.x, lt.y);
        if (li !== playerTile) {
            playerTile = li;
            flood(cave, lt.x, lt.y, 8, playerDist);
        }
        // splashing through the pools
        if (cell(lt.x, lt.y) === T.water && luci.moving) {
            splashT -= dt;
            if (splashT <= 0) {
                splashT = 0.55;
                makePulse(lt.x, lt.y, 4, 'agua', 1);
                sfx('agua', 0.7);
                for (let i = 0; i < 4; i++) part(tex.dot, luci.x, luci.y + 5, rnd(-25, 25), rnd(-45, -15), { g: 180, life: 0.45, color: '#9fe0ff' });
            }
        } else splashT = 0;
        // the conch: hold to fill it, let go to blow
        if (!AUTO) {
            const holding = actions.isDown('fire');
            if (holding && !charging && cooldown <= 0 && fire) {
                charging = true;
                charge = 0;
                chargeTick = 0;
            }
            if (charging) {
                const before = charge;
                charge = Math.min(1, charge + dt / 1.1);
                chargeTick -= dt;
                if (charge < 1 && chargeTick <= 0) {
                    chargeTick = 0.12;
                    snd.carga.setVolume(0.5 + charge * 0.5);
                    snd.carga.play();
                }
                if (before < 1 && charge >= 1) sparkle(luci.x, luci.y - 4, ECO.cyan, 6);
                if (!holding) {
                    charging = false;
                    blow(charge);
                }
            }
            if (back) throwPebble();
        }
        // the pebble in the air
        if (pebble.on) {
            const nx = pebble.x + pebble.vx * dt;
            const ny = pebble.y + pebble.vy * dt;
            pebble.left -= Math.hypot(pebble.vx, pebble.vy) * dt;
            if (solidAt(nx, ny) || pebble.left <= 0) landPebble();
            else {
                pebble.x = nx;
                pebble.y = ny;
            }
        }
        // pieces of the lens and pebbles to pick up
        for (const s of shards) {
            if (!s.on) continue;
            if (light[idx(s.tx, s.ty)]! > 0.5) s.seen = true;
            if (Math.hypot(s.x - luci.x, s.y - luci.y) < 8) {
                s.on = false;
                found++;
                score += 100;
                sfx('vidrio');
                sparkle(s.x, s.y, ECO.cyan, 14);
                makePulse(s.tx, s.ty, 5, 'vidrio', 1.2);
                if (found >= need) {
                    opened = true;
                    sfx('abre');
                    showBanner('¡Todos los pedazos!', 'Volvé a la cuerda', ECO.gold, 2.2);
                }
            }
        }
        for (const p of piles) {
            if (!p.on) continue;
            if (light[idx(p.tx, p.ty)]! > 0.5) p.seen = true;
            if (Math.hypot(p.x - luci.x, p.y - luci.y) < 8) {
                p.on = false;
                pebbles += 3;
                sfx('piedra', 0.4);
                showBanner('', '+3 piedritas', '#d0d4e0', 1.2);
            }
        }
        // the bats
        for (const b of bats) {
            if (!b.on) continue;
            if (b.state === 'wake') {
                b.t -= dt;
                if (b.t <= 0) {
                    b.state = 'fly';
                    b.t = 2;
                    makePulse(b.tx, b.ty, 8, 'murcielago', 1.3);
                    sfx('aleteo', 0.8);
                    b.v.forEach((v) => {
                        const a = rnd(0, TAU);
                        v.vx = Math.cos(a) * rnd(50, 80);
                        v.vy = Math.sin(a) * rnd(50, 80) - 20;
                    });
                }
            } else if (b.state === 'fly') {
                b.t -= dt;
                b.v.forEach((v) => {
                    v.x += v.vx * dt;
                    v.y += v.vy * dt + Math.sin(t * 20 + v.vx) * 0.6;
                });
                if (b.t <= 0) b.state = 'gone';
            }
        }
        // the drips
        for (const d of drips) {
            if (!d.on) continue;
            if (d.fall >= 0) {
                d.fall += dt / 0.4;
                if (d.fall >= 1) {
                    d.fall = -1;
                    makePulse(d.tx, d.ty, 4, 'gota', 1.1);
                    const far = Math.hypot(d.x - luci.x, d.y - luci.y) / TILE;
                    sfx('gota', Math.max(0.15, 0.7 - far * 0.025));
                    for (let i = 0; i < 3; i++) part(tex.dot, d.x, d.y, rnd(-20, 20), rnd(-30, -10), { g: 140, life: 0.35, color: '#bfefff' });
                }
            } else {
                d.t -= dt;
                if (d.t <= 0) {
                    d.t = rnd(4, 8);
                    d.fall = 0;
                }
            }
        }
        // the cegatones
        let nearest = 99;
        for (let k = 0; k < monsterCount; k++) {
            const m = monsters[k]!;
            stepMonster(m, dt);
            const dd = Math.hypot(m.x - luci.x, m.y - luci.y);
            nearest = Math.min(nearest, dd / TILE);
            if (dd < 8 && luci.invuln <= 0 && !GOD && state === 'play') {
                caught();
                return;
            }
        }
        // the heartbeat when one is near
        danger += ((nearest < 9 ? 1 - nearest / 9 : 0) - danger) * Math.min(1, dt * 3);
        if (nearest < 9) {
            beatT -= dt;
            if (beatT <= 0) {
                beatT = 0.32 + (nearest / 9) * 0.9;
                sfx('latido', 0.35 + danger * 0.6);
            }
        } else beatT = 0;
        // home
        if (opened && Math.hypot(luci.x - cx(cave.start.x), luci.y - cy(cave.start.y)) < 9) {
            state = 'climb';
            stateTime = 0;
            charging = false;
            sfx('sube');
            music.fade(1, 1);
        }
    };
    const caught = () => {
        lives--;
        state = 'hit';
        stateTime = 0;
        charging = false;
        flashT = 0.5;
        flashColor = ECO.coral;
        sfx('golpe');
        for (let i = 0; i < 14; i++) part(tex.dot, luci.x, luci.y, rnd(-70, 70), rnd(-90, -10), { g: 150, life: 0.8, color: pick([ECO.coat, ECO.coral, '#ffffff']) });
    };
    const finishCave = () => {
        const secs = Math.floor(caveTime);
        const timeBonus = Math.max(0, 300 - secs * 2);
        const quiet = Math.max(0, 250 - pulsesUsed * 12);
        score += timeBonus + quiet;
        tally = [
            'Pedazos del lente: ' + found + '  ·  ' + found * 100,
            'Tiempo: ' + Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0') + '  ·  +' + timeBonus,
            'Soplidos: ' + pulsesUsed + '  ·  silencio +' + quiet,
            'Puntos: ' + score,
        ];
        state = 'tally';
        stateTime = 0;
        if (sinFin) depth++;
        saveRecord();
        sfx('clear');
    };

    // ---------- drawing ----------
    const render = (dt: number) => {
        const inCave = state !== 'title' && state !== 'ending' && !(state === 'story' && afterStory === 'ending');
        const showWorld = state !== 'title';
        // Luci
        const climbing = state === 'climb';
        luci.s.visible = inCave && showWorld && !(state === 'hit' && Math.floor(t * 12) % 2 === 0) && !(luci.invuln > 0 && Math.floor(t * 14) % 2 === 0);
        luci.s.texture = luci.blowT > 0 || charging ? tex.luciBlow : luci.moving ? tex.luci[[1, 0, 2, 0][Math.floor(luci.anim) % 4]!]! : tex.luci[0]!;
        luci.s.transform.x = luci.x;
        luci.s.transform.y = luci.y - 4 - (climbing ? Math.min(40, stateTime * 30) : 0);
        luci.s.transform.scaleX = luci.fx < -0.1 ? -1 : luci.fx > 0.1 ? 1 : luci.s.transform.scaleX || 1;
        if (climbing) luci.x = rope.transform.x;
        // the charge ring: how far this blow will reach
        chargeRing.visible = charging;
        if (charging) {
            const r = (5 + charge * 13) * TILE;
            chargeRing.transform.x = luci.x;
            chargeRing.transform.y = luci.y;
            chargeRing.transform.scaleX = chargeRing.transform.scaleY = r / 64;
            tint(chargeRing, charge >= 1 ? '#ffffff' : ECO.cyan, 0.22 + 0.12 * Math.sin(t * 14));
        }
        rope.visible = inCave;
        beam.visible = inCave && opened;
        if (opened) tint(beam, '#fff0be', 0.55 + 0.2 * Math.sin(t * 3));
        ropeMark.visible = inCave && !opened && seen[idx(cave.start.x, cave.start.y)] === 1 && state === 'play';
        tint(ropeMark, ECO.gold, 0.35);
        // the shards and their marks
        for (const s of shards) {
            s.s.visible = inCave && s.on;
            s.s.texture = tex.shard[Math.floor(t * 6 + s.x) % 8 < 4 ? Math.floor(t * 6 + s.x) % 4 : 1]!;
            s.s.transform.x = s.x;
            s.s.transform.y = s.y + Math.sin(t * 3 + s.x) * 1.2;
            s.mark.visible = inCave && s.on && s.seen && light[idx(s.tx, s.ty)]! < 0.5;
            s.mark.transform.x = s.x;
            s.mark.transform.y = s.y;
            tint(s.mark, ECO.cyan, 0.35 + 0.25 * Math.sin(t * 4 + s.x));
        }
        for (const p of piles) {
            p.s.visible = inCave && p.on;
            p.s.transform.x = p.x;
            p.s.transform.y = p.y;
            p.mark.visible = inCave && p.on && p.seen && light[idx(p.tx, p.ty)]! < 0.5;
            p.mark.transform.x = p.x;
            p.mark.transform.y = p.y;
            tint(p.mark, '#d0d4e0', 0.25);
        }
        for (const b of bats) {
            b.s.forEach((s, k) => {
                const v = b.v[k]!;
                s.visible = inCave && b.on && b.state !== 'gone';
                s.texture = b.state === 'fly' ? tex.bat[1 + (Math.floor(t * 14 + k) % 2)]! : tex.bat[0]!;
                s.transform.x = v.x;
                s.transform.y = v.y + (b.state === 'wake' ? Math.sin(t * 40) : 0);
            });
        }
        for (const d of drips) {
            d.s.visible = inCave && d.on && d.fall >= 0;
            d.s.transform.x = d.x;
            d.s.transform.y = d.y - 14 + Math.max(0, d.fall) * 14;
        }
        for (let k = 0; k < monsters.length; k++) {
            const m = monsters[k]!;
            const on = inCave && k < monsterCount;
            m.s.visible = on;
            const alert = m.state === 'hunt' || m.state === 'chase';
            m.s.texture = (alert ? tex.cegatonAlert : tex.cegaton)[Math.floor(m.anim) % 2]!;
            m.s.transform.x = m.x;
            m.s.transform.y = m.y - 3;
            m.s.transform.scaleX = m.face;
            m.alarm.visible = on && m.alarmT > 0;
            m.alarm.transform.x = m.x;
            m.alarm.transform.y = m.y - 16 - Math.max(0, m.alarmT - 0.6) * 20;
            tint(m.alarm, '#ffffff', Math.min(1, m.alarmT * 3));
        }
        pebble.s.visible = pebble.on;
        pebble.s.transform.x = pebble.x;
        pebble.s.transform.y = pebble.y;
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
            p.vx *= 1 - Math.min(1, p.drag * dt);
            p.vy *= 1 - Math.min(1, p.drag * dt);
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.scale += p.grow * dt;
            p.s.transform.x = p.x;
            p.s.transform.y = p.y;
            p.s.transform.scaleX = p.s.transform.scaleY = p.scale;
            tint(p.s, p.color, Math.min(1, (p.life / p.max) * 1.5));
        }
        // HUD
        hudBits.forEach((b) => (b.visible = inCave));
        lifeIcons.forEach((ic, i) => {
            ic.visible = inCave && i < lives;
            tint(ic, '#ffffff', 1);
            ic.transform.scaleX = ic.transform.scaleY = danger > 0.05 && beatT > 0 ? 1 + danger * 0.15 * Math.max(0, Math.sin(t * 9)) : 1;
        });
        stageText.text = sinFin ? 'Cueva sin fin · ' + (depth + 1) : stage + 1 + ' · ' + LOOKS[stage]!.name;
        shardText.text = found + '/' + need;
        tint(shardText, opened ? ECO.gold : '#ffffff');
        pebbleText.text = String(pebbles);
        scoreText.text = String(score);
        tint(hudLine, ECO.teal, 0.6 + danger * 0.4);
        if (danger > 0.3) tint(hudLine, ECO.coral, 0.5 + 0.5 * Math.sin(t * 10));
        // banner and flash
        bannerT -= dt;
        const bOn = bannerT > 0 && inCave;
        for (const b of [banner, bannerShadow, banner2, banner2Shadow]) b.visible = bOn;
        if (bOn) {
            const a = Math.min(1, bannerT * 2);
            tint(banner2, ECO.cream, a);
            banner.tint.a = a;
            bannerShadow.tint.a = banner2Shadow.tint.a = a;
        }
        flashT -= dt;
        tint(flash, flashColor, Math.max(0, flashT) * 0.8);
    };

    const overlay = () => {
        const title = state === 'title';
        titleBits.forEach((b) => (b.visible = title));
        const boxed = title || state === 'tally' || state === 'over' || state === 'ending' || paused;
        shade.visible = boxed;
        tint(shade, '#070912', title ? 0.35 : 0.72);
        big.visible = sub.visible = info.visible = prompt.visible = prompt2.visible = boxed && !title;
        menuLines.forEach((m) => (m.visible = title || paused));
        const blink = Math.floor(t * 2) % 2 === 0;
        if (title) {
            titleText.transform.y = 24 + Math.sin(t * 1.5) * 2;
            titleShadow.transform.y = titleText.transform.y + 2;
            tint(titleText, ECO.cyan, 0.75 + 0.25 * Math.sin(t * 3));
            const opts2 = ['Historia', 'Cueva sin fin'];
            menuLines.forEach((m, i) => {
                m.text = (i === titleSel ? '▶ ' : '   ') + opts2[i];
                m.transform.y = 96 + i * 18;
                tint(m, i === titleSel ? ECO.gold : '#c8d8f0');
            });
            titleRec.text = 'Récord: ' + (st.record || '-') + '  ·  Cuevas: ' + st.cuevas + '/5  ·  Más hondo: ' + (st.sinFin || '-');
            prompt.visible = prompt2.visible = true;
            prompt.text = blink ? (MOBILE ? 'A: bajar' : 'Enter o Espacio: bajar') : '';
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
                tint(m, i === pauseSel ? ECO.gold : '#c8d8f0');
            });
            prompt.text = '';
            prompt2.text = MOBILE ? 'START: seguir   ·   B: menú' : 'P: seguir   ·   Shift: menú';
        } else if (state === 'tally') {
            big.text = sinFin ? '¡Cueva ' + depth + ' superada!' : '¡Cueva superada!';
            tint(big, ECO.cyan);
            sub.text = 'Abuelo Tencho jaló la cuerda y Luci subió con los pedazos.';
            info.text = tally.join('\n\n');
            prompt.text = stateTime > 0.8 && blink ? (sinFin ? 'A: bajar más' : 'A: seguir') : '';
            prompt2.text = '';
        } else if (state === 'over') {
            big.text = 'Te oyeron los cegatones';
            tint(big, ECO.coral);
            sub.text = sinFin ? 'Llegaste a la cueva ' + (depth + 1) + '.' : 'Los pedazos te esperan en ' + LOOKS[stage]!.name + '.';
            info.text = 'Puntos: ' + score + '   ·   Récord: ' + Math.max(score, st.record);
            prompt.text = stateTime > 0.8 && blink ? (sinFin ? 'A: otra vez' : 'A: reintentar la cueva') : '';
            prompt2.text = MOBILE ? 'B: volver al menú' : 'Shift o L: volver al menú';
        } else if (state === 'ending') {
            big.text = '¡El faro alumbra otra vez!';
            tint(big, ECO.gold);
            sub.text = 'Luci juntó todo el lente y las lanchas volvieron a casa.';
            info.text = 'Puntos: ' + score + '   ·   Récord: ' + Math.max(score, st.record) + '\n\nAhora probá la cueva sin fin.';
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
        const faces = who === 'tencho' ? tex.tencho : tex.luciFace;
        storyFace.texture = faces[talking ? 'habla' : 'feliz']![blinkEye ? 1 : 0]!;
        storyWho.text = who === 'tencho' ? 'Abuelo Tencho' : 'Luci';
        tint(storyWho, who === 'tencho' ? ECO.gold : ECO.coat);
        tint(storyEdge, who === 'tencho' ? ECO.cyan : ECO.coat);
        storySays.text = text.slice(0, Math.floor(typed));
        storyMore.visible = typed >= text.length && Math.floor(t * 3) % 2 === 0;
    };

    // the title and story screens: echoes going off by themselves in the first cave
    const demo = (dt: number) => {
        demoT -= dt;
        if (demoT > 0) return;
        demoT = rnd(0.9, 1.6);
        for (let k = 0; k < 30; k++) {
            const x = Math.floor(rnd(1, COLS - 1));
            const y = Math.floor(rnd(1, ROWS - 1));
            if (cell(x, y) !== T.wall) {
                makePulse(x, y, Math.floor(rnd(6, 12)), 'demo', 1.2);
                break;
            }
        }
    };

    // ---------- the update ----------
    setupCave();
    if (FIRST_STAGE >= 1 || START_SINFIN) newGame(START_SINFIN);
    if ((FIRST_STAGE >= 1 || START_SINFIN) && QUERY.has('jugar')) resetCave();

    (window as unknown as { __eco: object }).__eco = {
        estado: () => state,
        fragmentos: () => found + '/' + need,
        vidas: () => lives,
        cueva: () => (sinFin ? 'sinfin ' + depth : stage + 1),
        puntos: () => score,
    };

    useUpdate((dt0) => {
        const dt = Math.min(dt0, 0.05);
        t += dt;
        stateTime += dt;
        input.poll();
        const fire = actions.justPressed('fire') || (!MOBILE && keys.justPressed('Enter') && state !== 'play');
        const back = actions.justPressed('dash');
        const pause = actions.justPressed('pause');

        if (paused) {
            if (input.pressed('up') || input.pressed('down')) {
                pauseSel = 1 - pauseSel;
                sfx('blip');
            }
            if (pause || (fire && pauseSel === 0)) {
                paused = false;
                music.fade(0.55, 0.3);
            } else if (back || (fire && pauseSel === 1)) {
                saveRecord();
                scene.change('Menu');
                return;
            }
            render(0);
            overlay();
            return;
        }

        if (state === 'title' || state === 'story') demo(dt);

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
            const done = () => {
                if (afterStory === 'ready') resetCave();
                else {
                    state = 'ending';
                    stateTime = 0;
                    sfx('clear');
                }
            };
            if (back) done();
            else if (fire || pause) {
                if (typed < text.length) typed = text.length;
                else {
                    panel++;
                    typed = 0;
                    sfx('blip');
                    if (panel >= panels.length) done();
                }
            }
        } else if (state === 'ready') {
            if (stateTime < dt * 1.5) makePulse(cave.start.x, cave.start.y, 7, 'demo', 1.5);
            if (stateTime >= 1.2) {
                state = 'play';
                stateTime = 0;
            }
        } else if (state === 'play') {
            if (pause) {
                paused = true;
                pauseSel = 0;
                charging = false;
                music.fade(0.2, 0.3);
            } else play(dt, fire, back);
        } else if (state === 'hit') {
            if (stateTime > 1.3) {
                if (lives > 0) respawn();
                else {
                    state = 'over';
                    stateTime = 0;
                    sfx('over');
                    saveRecord();
                }
            }
        } else if (state === 'climb') {
            if (stateTime > 1.5) finishCave();
        } else if (state === 'tally') {
            if (stateTime > 0.8 && (fire || pause)) {
                sfx('blip');
                if (sinFin) resetCave();
                else if (stage + 1 >= STAGES) startStory(ENDING, 'ending');
                else {
                    stage++;
                    setupCave();
                    startStory(STORY[stage]!, 'ready');
                }
            }
        } else if (state === 'over') {
            if (back) {
                scene.change('Menu');
                return;
            }
            if (stateTime > 0.8 && (fire || pause)) {
                lives = 3;
                if (sinFin) {
                    score = 0;
                    depth = 0;
                } else score = stageScore;
                resetCave();
            }
        } else if (state === 'ending') {
            if (Math.random() < dt * 3) sparkle(rnd(40, W - 40), rnd(FY + 20, FY + 90), pick([ECO.gold, ECO.cyan, ECO.coat]), 12);
            if (stateTime > 1 && (fire || pause || back)) {
                saveRecord();
                state = 'title';
                stateTime = 0;
                setupCave();
            }
        }

        // the world goes on under the story and the menus too, so the echoes keep moving
        if (state !== 'play' && state !== 'hit') {
            for (let k = 0; k < monsterCount; k++) if (state === 'ready' || state === 'climb') stepMonster(monsters[k]!, dt);
        }
        advancePulses(dt);
        updateLight(dt);
        paintDark(state !== 'title' && state !== 'story' && state !== 'ending');
        render(dt);
        overlay();
        storyRender(dt);
    });

    return createScene();
};
