// COMANDO PITAHAYA: a run-and-gun side-scroller, original to this console. A meteor fell on the
// Mombacho volcano and out came the Zánganos, a hive of bio-machines. Itzel, with her rifle and
// her pitahaya-pink bandana, goes in alone: the cloud forest, the coffee factory and the hive.
// Run, jump, aim in eight directions, shoot capsules for weapons, and beat a boss at each stage's end.
import { createScene, createSprite, createText, getColor, useActions, useKeyboard, useScene, useSound, useUpdate } from 'nacatamalon';
import type { TColor, TSprite, TText, TTexture } from 'nacatamalon';
import { bloom, usePostProcess } from 'nacatamalon/effects';
import { createPixelTexture, createPixels, fillRect, fillGradient, drawLine, setPixel, updatePixelTexture } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { MOBILE, joystick } from '../layout';
import { MENU_PAD, SCREEN_H, SCREEN_W } from '../screen';
import {
    LEGS, MUZZLE, NEON, PRONE_MUZZLE, STAGE_LOOKS, WEAPONS, drawBadge, drawBeetle, drawBolt, drawBoom, drawBug, drawCapsule, drawFar, drawFlash, drawFly, drawGlow, drawHero, drawHeroProne, drawItzelFace, drawLarva, drawMantis, drawMid, drawOrb, drawQueen, drawScythe, drawSky, drawTereFace, drawTurretBase, drawTurretGun, groundColor, tone,
} from '../arcade/comando-art';
import type { TAim, TWeapon } from '../arcade/comando-art';
import { SFX } from '../arcade/synth';
import { arcadeStore } from '../arcade/store';
import { createRng } from '../world/map';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';
import { COMANDO_THEME, composeSong } from '../music';

const W = SCREEN_W;
const TOP = -MENU_PAD;
const BOTTOM = 216 + MENU_PAD;
const CELL = 16;
const GY0 = -24;
const ROWS = 18;
const CHUNK = 256;
const CHUNK_H = ROWS * CELL;
const FLOOR = 13;
const PIT_Y = 206;
const G = 820;
const RUN = 86;
const JUMP = 330;
const TAU = Math.PI * 2;

// ---------- levels ----------

type TKind = 'runner' | 'shooter' | 'turret' | 'fly' | 'capsule' | 'wave' | 'larva';
type TSpawn = { kind: TKind; x: number; y: number; weapon?: TWeapon; done: boolean };
type TLevel = { cols: number; tiles: Uint8Array; spawns: TSpawn[]; arena: number; pits: [number, number][] };

type TBuilder = {
    ground: (n: number, row?: number) => number;
    pit: (n: number) => number;
    ledge: (c: number, w: number, row: number) => void;
    spawn: (kind: TKind, c: number, row?: number, weapon?: TWeapon) => void;
    fly: (kind: 'fly' | 'capsule', c: number, y: number, weapon?: TWeapon) => void;
};

const buildLevel = (design: (b: TBuilder) => number): TLevel => {
    const ground: (number | null)[] = [];
    const ledges: [number, number, number][] = [];
    const raw: { kind: TKind; c: number; row?: number; y?: number; weapon?: TWeapon }[] = [];
    const b: TBuilder = {
        ground(n, row = FLOOR) {
            const at = ground.length;
            for (let i = 0; i < n; i++) ground.push(row);
            return at;
        },
        pit(n) {
            const at = ground.length;
            for (let i = 0; i < n; i++) ground.push(null);
            return at;
        },
        ledge: (c, w, row) => ledges.push([c, w, row]),
        spawn: (kind, c, row, weapon) => raw.push({ kind, c, row, weapon }),
        fly: (kind, c, y, weapon) => raw.push({ kind, c, y, weapon }),
    };
    const arena = design(b);
    const cols = ground.length;
    const tiles = new Uint8Array(cols * ROWS);
    ground.forEach((g, c) => {
        if (g !== null) for (let r = g; r < ROWS; r++) tiles[c * ROWS + r] = 1;
    });
    for (const [c, w, row] of ledges) for (let i = c; i < c + w && i < cols; i++) if (!tiles[i * ROWS + row]) tiles[i * ROWS + row] = 2;
    const pits: [number, number][] = [];
    ground.forEach((g, c) => {
        if (g === null) {
            const last = pits[pits.length - 1];
            if (last && last[1] === c) last[1] = c + 1;
            else pits.push([c, c + 1]);
        }
    });
    const topAt = (c: number, row?: number) => {
        if (row !== undefined) return GY0 + row * CELL;
        for (let r = 0; r < ROWS; r++) if (tiles[c * ROWS + r] === 1) return GY0 + r * CELL;
        return GY0 + FLOOR * CELL;
    };
    const spawns: TSpawn[] = raw.map((s) => ({ kind: s.kind, x: s.c * CELL + CELL / 2, y: s.y ?? topAt(s.c, s.row), weapon: s.weapon, done: false }));
    spawns.sort((a, b2) => a.x - b2.x);
    return { cols, tiles, spawns, arena: arena * CELL, pits };
};

const LEVELS: TLevel[] = [
    // 1: the cloud forest of the Mombacho
    buildLevel((b) => {
        let c = b.ground(24);
        b.spawn('runner', 20);
        b.spawn('runner', 23);
        c = b.ground(16);
        b.ledge(c + 2, 6, 10);
        b.spawn('shooter', c + 4, 10);
        b.spawn('runner', c + 12);
        b.fly('capsule', c + 6, 60, 'abanico');
        c = b.pit(3);
        c = b.ground(10);
        b.spawn('runner', c + 8);
        c = b.ground(8, 12);
        b.spawn('shooter', c + 6, 12);
        c = b.ground(14);
        b.ledge(c + 1, 4, 10);
        b.ledge(c + 7, 5, 8);
        b.spawn('turret', c + 9, 8);
        b.fly('fly', c + 8, 70);
        b.spawn('wave', c + 12);
        c = b.pit(4);
        b.ledge(c, 4, 11);
        c = b.ground(16);
        b.spawn('turret', c + 10);
        b.fly('fly', c + 6, 60);
        b.fly('fly', c + 9, 90);
        c = b.ground(5, 12);
        c = b.ground(5, 11);
        b.spawn('shooter', c + 3, 11);
        c = b.ground(10);
        b.spawn('wave', c + 6);
        b.fly('capsule', c + 2, 56, 'metralla');
        c = b.pit(3);
        c = b.ground(16);
        b.ledge(c + 3, 5, 10);
        b.ledge(c + 9, 5, 8);
        b.spawn('shooter', c + 5, 10);
        b.spawn('shooter', c + 11, 8);
        b.spawn('runner', c + 14);
        c = b.pit(2);
        c = b.ground(12);
        b.spawn('turret', c + 6);
        b.fly('fly', c + 4, 50);
        b.spawn('wave', c + 10);
        return b.ground(26);
    }),
    // 2: the coffee factory
    buildLevel((b) => {
        let c = b.ground(20);
        b.spawn('runner', 18);
        c = b.ground(14);
        b.ledge(c + 1, 12, 9);
        b.spawn('turret', c + 4, 9);
        b.spawn('shooter', c + 9, 9);
        b.spawn('runner', c + 12);
        b.fly('capsule', c + 2, 50, 'laser');
        c = b.pit(4);
        b.ledge(c + 1, 2, 11);
        c = b.ground(6, 12);
        c = b.ground(12);
        b.spawn('turret', c + 3);
        b.spawn('turret', c + 9);
        b.spawn('wave', c + 6);
        c = b.pit(3);
        c = b.ground(18);
        b.ledge(c + 2, 4, 10);
        b.ledge(c + 7, 4, 8);
        b.ledge(c + 12, 4, 10);
        b.spawn('shooter', c + 3, 10);
        b.spawn('shooter', c + 8, 8);
        b.spawn('shooter', c + 13, 10);
        b.fly('fly', c + 10, 60);
        b.fly('fly', c + 14, 90);
        c = b.ground(6, 11);
        b.spawn('turret', c + 3, 11);
        c = b.pit(4);
        b.ledge(c, 4, 10);
        c = b.ground(14);
        b.spawn('wave', c + 4);
        b.fly('capsule', c + 2, 60, 'abanico');
        b.spawn('runner', c + 10);
        b.spawn('runner', c + 12);
        c = b.ground(12);
        b.ledge(c + 2, 8, 9);
        b.spawn('turret', c + 4, 9);
        b.spawn('turret', c + 8, 9);
        b.fly('fly', c + 6, 70);
        c = b.pit(3);
        c = b.ground(10);
        b.spawn('wave', c + 6);
        return b.ground(26);
    }),
    // 3: the hive
    buildLevel((b) => {
        let c = b.ground(20);
        b.spawn('wave', 16);
        b.fly('capsule', 8, 60, 'metralla');
        c = b.ground(12);
        b.ledge(c + 2, 4, 10);
        b.spawn('shooter', c + 3, 10);
        b.fly('fly', c + 6, 60);
        b.fly('fly', c + 8, 100);
        c = b.pit(3);
        c = b.ground(8, 12);
        b.spawn('runner', c + 6, 12);
        c = b.ground(8, 11);
        b.spawn('turret', c + 5, 11);
        c = b.pit(4);
        b.ledge(c + 1, 2, 10);
        c = b.ground(16);
        b.spawn('wave', c + 4);
        b.spawn('wave', c + 12);
        b.fly('fly', c + 8, 50);
        b.fly('fly', c + 10, 80);
        b.fly('capsule', c + 3, 50, 'laser');
        c = b.ground(14);
        b.ledge(c + 1, 5, 10);
        b.ledge(c + 8, 5, 8);
        b.spawn('shooter', c + 3, 10);
        b.spawn('turret', c + 10, 8);
        b.spawn('runner', c + 12);
        c = b.pit(3);
        c = b.ground(12);
        b.fly('fly', c + 4, 60);
        b.fly('fly', c + 6, 90);
        b.fly('fly', c + 8, 70);
        b.spawn('wave', c + 9);
        b.fly('capsule', c + 2, 56, 'abanico');
        return b.ground(26);
    }),
];

const STAGES = [
    { name: 'Selva del Mombacho', boss: 'Escarabajo Rinoceronte', bossHp: 110, ambush: 4.2 },
    { name: 'La fábrica de café', boss: 'Grúa Mantis', bossHp: 150, ambush: 3.6 },
    { name: 'La Colmena', boss: 'La Reina Zángana', bossHp: 170, ambush: 2.8 },
];

const ENEMY: Record<Exclude<TKind, 'wave'>, { hp: number; score: number; w: number; h: number }> = {
    runner: { hp: 1, score: 100, w: 12, h: 20 },
    shooter: { hp: 3, score: 200, w: 12, h: 20 },
    turret: { hp: 8, score: 500, w: 22, h: 14 },
    fly: { hp: 2, score: 200, w: 16, h: 10 },
    capsule: { hp: 1, score: 300, w: 18, h: 10 },
    larva: { hp: 1, score: 50, w: 12, h: 8 },
};

// ---------- the story ----------

type TPanel = { stage: number; who?: 'itzel' | 'tere'; text: string };
const NAMES = { itzel: 'Itzel', tere: 'Doña Tere (radio)' };
const STORY: Record<'intro' | 'after1' | 'after2' | 'ending', TPanel[]> = {
    intro: [
        { stage: 0, text: 'Noche en el volcán Mombacho. Un meteorito cae en el cráter y la selva se enciende de luz verde.' },
        { stage: 0, who: 'tere', text: 'Itzel, aquí la base. De la roca salieron bichos de metal: los Zánganos. Ya tomaron la fábrica de café y cavaron una colmena bajo el volcán.' },
        { stage: 0, who: 'itzel', text: 'Entendido, Doña Tere. Voy sola: mi rifle y mi pañuelo de la suerte.' },
        { stage: 0, text: MOBILE ? 'Cruceta: correr y apuntar en 8 direcciones (abajo te tiras al suelo). A dispara, mantenlo pulsado. B salta; abajo + B baja de una plataforma.' : 'Flechas: correr y apuntar en 8 direcciones (abajo te tiras al suelo). Espacio o J dispara, mantenlo pulsado. Z, Shift o L saltan; abajo + saltar baja de una plataforma.' },
        { stage: 0, who: 'tere', text: 'Disparale a las cápsulas que pasan volando: sueltan armas. A es el abanico, L el láser, M la metralla. ¡Cuidate, mija!' },
    ],
    after1: [
        { stage: 1, who: 'tere', text: '¡Cayó el escarabajo! Los Zánganos se llevan el café a la fábrica de la ladera. Cortales el paso.' },
        { stage: 1, who: 'itzel', text: 'Ahí voy. Que alguien me guarde un café, que esta noche va larga.' },
    ],
    after2: [
        { stage: 2, who: 'itzel', text: 'La fábrica está parada. Hay un túnel que baja directo al volcán...' },
        { stage: 2, who: 'tere', text: 'La Reina está ahí abajo. Si cae ella, caen todos. Ojo: solo es débil cuando abre el ojo.' },
    ],
    ending: [
        { stage: 0, text: 'La colmena se apaga. El volcán respira tranquilo y las luciérnagas vuelven a la selva.' },
        { stage: 0, who: 'tere', text: 'Bien hecho, comandante. Te guardé un vaso de cacao bien frío.' },
        { stage: 0, who: 'itzel', text: 'Que sean dos. Mañana hay que limpiar la fábrica.' },
    ],
};

// ---------- runtime types ----------

type TPart = { s: TSprite; on: boolean; x: number; y: number; vx: number; vy: number; life: number; max: number; g: number; size: number; drag: number; world: boolean };
type TBoom = { s: TSprite; glow: TSprite; on: boolean; x: number; y: number; t: number; scale: number; seed: number };
type TShot = { s: TSprite; glow: TSprite; on: boolean; x: number; y: number; vx: number; vy: number; life: number; dmg: number; pierce: boolean; hit: Set<TEnemy>; kind: TWeapon | 'enemy' | 'bomb' | 'wave' };
type TEnemy = {
    on: boolean;
    kind: Exclude<TKind, 'wave'>;
    body: TSprite;
    extra: TSprite;
    glow: TSprite;
    x: number;
    y: number;
    vx: number;
    vy: number;
    hp: number;
    t: number;
    cd: number;
    burst: number;
    onGround: boolean;
    face: number;
    flash: number;
    angle: number;
    baseY: number;
    seen: boolean;
    weapon?: TWeapon;
    swoop: boolean;
};
type TBadge = { s: TSprite; glow: TSprite; on: boolean; x: number; y: number; vy: number; w: TWeapon; t: number };
type TPop = { label: TText; on: boolean; life: number; x: number; y: number };

export const Comando = () => {
    usePostProcess(bloom({ threshold: 0.62, intensity: 0.85, radius: 8 }));
    useScreenLook();
    useScreenOffset(MENU_PAD);
    const actions = useActions();
    const keys = useKeyboard();
    const scene = useScene();
    const music = useBackgroundMusic(composeSong(COMANDO_THEME, 41));
    const snd = Object.fromEntries(Object.entries(SFX).map(([k, f]) => [k, useSound(f(), { volume: 0.9 })])) as Record<keyof typeof SFX, ReturnType<typeof useSound>>;
    const sfx = (name: keyof typeof SFX) => snd[name].play();

    // ---------- textures (all made here: they can't be made from an update) ----------
    const tx = (p: TPixels, key: string) => createPixelTexture(p, { key: 'cm-' + key });
    const AIMS: TAim[] = [0, 1, 2, 3];
    const tex = {
        hero: AIMS.map((a) => LEGS.map((l) => [0, 1].map((w) => tx(drawHero(a, l, w), `hero${a}${l}${w}`)))),
        prone: [0, 1].map((w) => tx(drawHeroProne(w), 'prone' + w)),
        bug: {
            runner: [0, 1].map((f) => [false, true].map((fl) => tx(drawBug('runner', f, fl), `run${f}${fl}`))),
            shooter: [0, 1].map((f) => [false, true].map((fl) => tx(drawBug('shooter', f, fl), `sho${f}${fl}`))),
        },
        fly: [0, 1].map((f) => [false, true].map((fl) => tx(drawFly(f, fl), `fly${f}${fl}`))),
        larva: [0, 1].map((f) => tx(drawLarva(f), 'larva' + f)),
        turret: [false, true].map((fl) => tx(drawTurretBase(fl), 'tb' + fl)),
        turretGun: [false, true].map((fl) => tx(drawTurretGun(fl), 'tg' + fl)),
        capsule: [0, 1].map((f) => tx(drawCapsule(f), 'cap' + f)),
        badge: Object.fromEntries((Object.keys(WEAPONS) as TWeapon[]).map((w) => [w, tx(drawBadge(w), 'badge' + w)])) as Record<TWeapon, TTexture>,
        orb: { rifle: tx(drawOrb(2, '#ffe66d'), 'o-rifle'), abanico: tx(drawOrb(3, NEON.pink), 'o-ab'), enemy: tx(drawOrb(3, NEON.magenta), 'o-en'), bomb: tx(drawOrb(4, NEON.amber), 'o-bomb'), wave: tx(drawOrb(4, NEON.cyan), 'o-wave') },
        laser: tx(drawBolt(20, 5, NEON.cyan), 'laser'),
        metralla: tx(drawBolt(9, 3, NEON.amber), 'metr'),
        glow: tx(drawGlow(16), 'glow'),
        flash: [0, 1].map((f) => tx(drawFlash(f), 'flash' + f)),
        boom: [0, 1].map((seed) => [0, 1, 2, 3, 4, 5].map((f) => tx(drawBoom(f, seed), `boom${seed}${f}`))),
        beetle: [0, 1].map((f) => [false, true].map((fl) => [0, 0.5, 0.8].map((h) => tx(drawBeetle(f, fl, h), `beetle${f}${fl}${h}`)))),
        mantis: [false, true].map((fl) => [0, 0.7].map((h) => tx(drawMantis(fl, h), `mantis${fl}${h}`))),
        scythe: [false, true].map((fl) => tx(drawScythe(fl), 'scythe' + fl)),
        queen: [0, 0.25, 0.5, 0.75, 1].map((o) => [false, true].map((fl) => [0, 0.7].map((h) => tx(drawQueen(o, fl, h), `queen${o}${fl}${h}`)))),
        faces: { itzel: [false, true].map((t) => tx(drawItzelFace(t), 'fi' + t)), tere: [false, true].map((t) => tx(drawTereFace(t), 'ft' + t)) },
        sky: [0, 1, 2].map((s) => tx(drawSky(s, W, SCREEN_H), 'sky' + s)),
        far: [0, 1, 2].map((s) => tx(drawFar(s, 512, 150), 'far' + s)),
        mid: [0, 1, 2].map((s) => tx(drawMid(s, 512, 130), 'mid' + s)),
        life: tx(drawLifeIcon(), 'life'),
        rail: tx(drawRail(), 'rail'),
    };
    // the ground is painted into three chunk pictures as the level scrolls by
    const chunkPix = [0, 1, 2].map(() => createPixels(CHUNK, CHUNK_H));
    const chunkTex = chunkPix.map((p, i) => createPixelTexture(p, { key: 'cm-chunk' + i }));
    const chunkHas = [-1, -1, -1];
    const colors = new Map<string, TColor>();
    const col = (c: string) => {
        let v = colors.get(c);
        if (!v) colors.set(c, (v = getColor(c)));
        return v;
    };
    const tint = (s: TSprite, c: string, a = 1) => {
        const v = col(c);
        s.tint.r = v.r;
        s.tint.g = v.g;
        s.tint.b = v.b;
        s.tint.a = a * v.a;
    };

    // ---------- the scene ----------
    const sky = createSprite({ texture: tex.sky[0]!, anchor: { x: 0, y: 0 }, transform: { y: TOP }, zIndex: -40 });
    const far = [0, 1].map(() => createSprite({ texture: tex.far[0]!, anchor: { x: 0, y: 1 }, zIndex: -35 }));
    const mid = [0, 1].map(() => createSprite({ texture: tex.mid[0]!, anchor: { x: 0, y: 1 }, zIndex: -30 }));
    const motes = Array.from({ length: 24 }, () => ({ s: createSprite({ width: 2, height: 2, blend: 'additive', zIndex: -25 }), x: Math.random() * W, y: Math.random() * 200, ph: Math.random() * TAU }));
    const pitGlow = Array.from({ length: 6 }, () => createSprite({ width: 16, height: 40, anchor: { x: 0, y: 0 }, blend: 'additive', zIndex: -8, visible: false }));
    const chunks = [0, 1, 2].map((i) => createSprite({ texture: chunkTex[i]!, anchor: { x: 0, y: 0 }, zIndex: -10, visible: false }));
    const rail = createSprite({ texture: tex.rail, anchor: { x: 0, y: 0 }, zIndex: -9, visible: false });

    const heroGlow = createSprite({ texture: tex.glow, blend: 'additive', tint: 'rgba(255,56,100,0.25)', transform: { scaleX: 1.4, scaleY: 1.4 }, zIndex: 18 });
    const hero = createSprite({ texture: tex.hero[0]![0]![0]!, anchor: { x: 0.5, y: 1 }, zIndex: 20 });
    const muzzle = createSprite({ texture: tex.flash[0]!, blend: 'additive', zIndex: 26, visible: false });
    const muzzleGlow = createSprite({ texture: tex.glow, blend: 'additive', tint: 'rgba(255,200,120,0.6)', zIndex: 25, visible: false });

    const glowParts: TPart[] = Array.from({ length: 200 }, () => ({ s: createSprite({ width: 1, height: 1, blend: 'additive', zIndex: 40, visible: false }), on: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, g: 0, size: 1, drag: 1, world: true }));
    const solidParts: TPart[] = Array.from({ length: 140 }, () => ({ s: createSprite({ width: 1, height: 1, zIndex: 22, visible: false }), on: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, g: 0, size: 1, drag: 1, world: true }));
    const booms: TBoom[] = Array.from({ length: 28 }, () => ({
        s: createSprite({ texture: tex.boom[0]![0]!, zIndex: 35, visible: false }),
        glow: createSprite({ texture: tex.glow, blend: 'additive', zIndex: 36, visible: false }),
        on: false, x: 0, y: 0, t: 0, scale: 1, seed: 0,
    }));
    const mkShot = (z: number): TShot => ({
        s: createSprite({ texture: tex.orb.rifle, zIndex: z, visible: false }),
        glow: createSprite({ texture: tex.glow, blend: 'additive', zIndex: z - 1, visible: false }),
        on: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, dmg: 1, pierce: false, hit: new Set(), kind: 'rifle',
    });
    const shots: TShot[] = Array.from({ length: 48 }, () => mkShot(30));
    const enemyShots: TShot[] = Array.from({ length: 64 }, () => mkShot(32));
    const enemies: TEnemy[] = Array.from({ length: 30 }, () => ({
        on: false, kind: 'runner' as const,
        body: createSprite({ texture: tex.bug.runner[0]![0]!, anchor: { x: 0.5, y: 1 }, zIndex: 12, visible: false }),
        extra: createSprite({ texture: tex.turretGun[0]!, anchor: { x: 0.1, y: 0.5 }, zIndex: 11, visible: false }),
        glow: createSprite({ texture: tex.glow, blend: 'additive', zIndex: 10, visible: false }),
        x: 0, y: 0, vx: 0, vy: 0, hp: 1, t: 0, cd: 0, burst: 0, onGround: false, face: -1, flash: 0, angle: Math.PI, baseY: 0, seen: false, swoop: false,
    }));
    const badges: TBadge[] = Array.from({ length: 4 }, () => ({
        s: createSprite({ texture: tex.badge.abanico, zIndex: 15, visible: false }),
        glow: createSprite({ texture: tex.glow, blend: 'additive', zIndex: 14, visible: false }),
        on: false, x: 0, y: 0, vy: 0, w: 'abanico' as TWeapon, t: 0,
    }));
    const pops: TPop[] = Array.from({ length: 10 }, () => ({ label: createText({ text: '', anchor: { x: 0.5, y: 0.5 }, tint: '#ffffff', zIndex: 60, font: 'nacatamalon:thin', visible: false }), on: false, life: 0, x: 0, y: 0 }));

    // the boss: a body, two arms (the mantis' scythes) and its glow
    const bossGlow = createSprite({ texture: tex.glow, blend: 'additive', zIndex: 13, visible: false, transform: { scaleX: 4, scaleY: 4 } });
    const bossBody = createSprite({ texture: tex.beetle[0]![0]![0]!, anchor: { x: 0.5, y: 1 }, zIndex: 14, visible: false });
    const arms = [0, 1].map(() => createSprite({ texture: tex.scythe[0]!, anchor: { x: 0.5, y: 0.04 }, zIndex: 13, visible: false }));

    // HUD
    const hudBg = createSprite({ width: W, height: 17, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(13,7,24,0.72)', zIndex: 70 });
    const hudLine = createSprite({ width: W, height: 1, anchor: { x: 0, y: 0 }, transform: { y: TOP + 17 }, tint: 'rgba(45,226,230,0.5)', zIndex: 70 });
    // health: two halves of the current life, then the spare lives
    const pips = [0, 1].map((i) => createSprite({ width: 4, height: 9, anchor: { x: 0, y: 0 }, transform: { x: 5 + i * 6, y: TOP + 4 }, zIndex: 71 }));
    const lifeIcons = Array.from({ length: 5 }, (_, i) => createSprite({ texture: tex.life, transform: { x: 25 + i * 11, y: TOP + 8 }, zIndex: 71 }));
    const weaponBadge = createSprite({ texture: tex.badge.rifle, transform: { x: 84, y: TOP + 8 }, zIndex: 71 });
    const weaponText = createText({ text: '', transform: { x: 96, y: TOP + 4 }, tint: '#ffffff', zIndex: 71, font: 'nacatamalon:thin' });
    const stageText = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: 236, y: TOP + 5 }, tint: NEON.cyan, zIndex: 71, font: 'nacatamalon:thin' });
    const scoreText = createText({ text: '', anchor: { x: 1, y: 0 }, transform: { x: W - 6, y: TOP + 4 }, tint: '#ffffff', zIndex: 71 });
    const bossBarBg = createSprite({ width: 200, height: 6, anchor: { x: 0, y: 0 }, transform: { x: W / 2 - 100, y: TOP + 22 }, tint: 'rgba(13,7,24,0.85)', zIndex: 70, visible: false });
    const bossBar = createSprite({ width: 196, height: 2, anchor: { x: 0, y: 0 }, transform: { x: W / 2 - 98, y: TOP + 24 }, tint: NEON.magenta, zIndex: 71, visible: false });
    const bossName = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: TOP + 30 }, tint: NEON.magenta, zIndex: 71, font: 'nacatamalon:thin', visible: false });
    const bannerBg = createSprite({ width: W, height: 34, transform: { x: W / 2, y: 92 }, tint: 'rgba(13,7,24,0.8)', zIndex: 72, visible: false });
    const bannerLines = [0, 1].map((i) => createSprite({ width: W, height: 1, transform: { x: W / 2, y: 92 + (i ? 17 : -17) }, tint: NEON.magenta, zIndex: 73, visible: false }));
    const banner = createText({ text: '', anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: 86 }, tint: '#ffffff', zIndex: 73, visible: false });
    const banner2 = createText({ text: '', anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: 100 }, tint: NEON.cyan, zIndex: 73, font: 'nacatamalon:thin', visible: false });
    const whiteout = createSprite({ width: W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(255,255,255,0)', zIndex: 75 });

    // story panel
    const pSky = createSprite({ texture: tex.sky[0]!, anchor: { x: 0, y: 0 }, transform: { y: TOP }, zIndex: 80 });
    const pFar = createSprite({ texture: tex.far[0]!, anchor: { x: 0, y: 1 }, transform: { x: -60, y: 150 }, zIndex: 81 });
    const pMid = createSprite({ texture: tex.mid[0]!, anchor: { x: 0, y: 1 }, transform: { x: -100, y: 160 }, zIndex: 81 });
    const pFace = createSprite({ texture: tex.faces.itzel[0]!, transform: { x: 50, y: 118, scaleX: 2, scaleY: 2 }, zIndex: 83 });
    const pHero = createSprite({ texture: tex.hero[0]![0]![0]!, anchor: { x: 0.5, y: 1 }, transform: { x: W / 2, y: 150, scaleX: 2, scaleY: 2 }, zIndex: 83 });
    const boxEdge = createSprite({ width: W - 12, height: 56, anchor: { x: 0, y: 0 }, transform: { x: 6, y: 154 }, tint: NEON.magenta, zIndex: 84 });
    const box = createSprite({ width: W - 16, height: 52, anchor: { x: 0, y: 0 }, transform: { x: 8, y: 156 }, tint: '#120a22', zIndex: 85 });
    const who = createText({ text: '', transform: { x: 16, y: 160 }, tint: NEON.magenta, zIndex: 86 });
    const says = createText({ text: '', style: { maxWidth: W - 36 }, transform: { x: 16, y: 173 }, tint: '#f6f7ff', zIndex: 86, font: 'nacatamalon:thin' });
    const more = createText({ text: '▼', transform: { x: W - 22, y: 198 }, tint: NEON.cyan, zIndex: 86, font: 'nacatamalon:thin' });

    // title and menus
    const shade = createSprite({ width: W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(13,7,24,0.55)', zIndex: 90 });
    const titleA = ['#2de2e6', '#ff3864', '#ffffff'].map((c, i) =>
        createText({ text: 'COMANDO', style: { fontSize: 32 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 + (i === 0 ? -2 : i === 1 ? 2 : 0), y: 16 }, tint: c, zIndex: 91 + i }),
    );
    const titleB = createText({ text: 'P I T A H A Y A', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 52 }, tint: NEON.pink, zIndex: 93 });
    const titleLine = createSprite({ width: 180, height: 1, transform: { x: W / 2, y: 74 }, tint: NEON.cyan, zIndex: 93 });
    const titleHero = createSprite({ texture: tex.hero[1]![0]![0]!, anchor: { x: 0.5, y: 1 }, transform: { x: 92, y: 172, scaleX: 3, scaleY: 3 }, zIndex: 93 });
    const titleHeroGlow = createSprite({ texture: tex.glow, blend: 'additive', tint: 'rgba(255,56,100,0.5)', transform: { x: 92, y: 130, scaleX: 3.5, scaleY: 3.5 }, zIndex: 92 });
    const big = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 24 }, tint: NEON.magenta, zIndex: 94 });
    const sub = createText({ text: '', style: { maxWidth: 340, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 58 }, tint: '#f6f7ff', font: 'nacatamalon:thin', zIndex: 94 });
    const info = createText({ text: '', style: { maxWidth: 230, align: 'left' }, anchor: { x: 0, y: 0 }, transform: { x: 150, y: 92 }, tint: NEON.amber, zIndex: 94, font: 'nacatamalon:thin' });
    const prompt = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 180 }, tint: '#ffffff', zIndex: 94 });
    const prompt2 = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 198 }, tint: '#a8a0d0', font: 'nacatamalon:thin', zIndex: 94 });

    // ---------- state ----------
    // ?mision=2 in the address starts straight in that mission; with &jefe, at its boss; &dios (for testing) never dies
    const q = new URLSearchParams(location.search);
    const jump = Number(q.get('mision'));
    const god = q.has('dios');
    let state: 'title' | 'story' | 'play' | 'clear' | 'over' | 'end' = 'title';
    let paused = false;
    let stage = 0;
    let level = LEVELS[0]!;
    let camX = 0;
    let shake = 0;
    let freeze = 0;
    let slow = 1;
    let flashWhite = 0;
    let stateTime = 0;
    let t = 0;
    let score = 0;
    let lives = 3;
    let weapon: TWeapon = 'rifle';
    let ambushT = 0;
    let bannerT = 0;
    let stageKills = 0;
    let stageShots = 0;
    let stageHits = 0;
    let stageTime = 0;
    const P = { x: 40, y: 0, vx: 0, vy: 0, onGround: false, face: 1, aim: 0 as TAim, prone: false, drop: 0, cd: 0, run: 0, inv: 0, dead: 0, coyote: 0, wasGround: false, spin: 0, hp: 2 };
    const B = { on: false, intro: 0, hp: 1, max: 1, x: 0, y: 0, vx: 0, vy: 0, t: 0, mode: 'idle', modeT: 0, flash: 0, dying: 0, open: 0, armA: 0, side: 1, onGround: true, hops: 0 };
    let story: TPanel[] = [];
    let panel = 0;
    let typed = 0;
    let afterStory: () => void = () => {};

    // ---------- the level grid ----------
    const tileAt = (c: number, r: number) => (c < 0 || c >= level.cols || r < 0 ? 0 : r >= ROWS ? (level.tiles[c * ROWS + ROWS - 1] === 1 ? 1 : 0) : level.tiles[c * ROWS + r]!);
    const tileXY = (x: number, y: number) => tileAt(Math.floor(x / CELL), Math.floor((y - GY0) / CELL));
    const solid = (x: number, y: number) => tileXY(x, y) === 1;
    const levelW = () => level.cols * CELL;

    const rgbCache = new Map<string, number[]>();
    const rgbOf = (hex: string) => {
        let v = rgbCache.get(hex);
        if (!v) rgbCache.set(hex, (v = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))));
        return v;
    };
    const paintChunk = (slot: number, idx: number) => {
        const p = chunkPix[slot]!;
        const look = STAGE_LOOKS[stage]!;
        p.data.fill(0);
        const c0 = idx * (CHUNK / CELL);
        for (let ci = 0; ci < CHUNK / CELL; ci++) {
            const c = c0 + ci;
            if (c >= level.cols) break;
            const x0 = ci * CELL;
            for (let r = 0; r < ROWS; r++) {
                const tl = tileAt(c, r);
                const y0 = r * CELL;
                if (tl === 1) {
                    const above = tileAt(c, r - 1) === 1;
                    // depth below the surface, for the darker bottom
                    let depth = 0;
                    for (let k = r - 1; k >= 0 && tileAt(c, k) === 1; k--) depth += CELL;
                    // written straight into the picture: thousands of pixels per chunk
                    for (let y = 0; y < CELL; y++)
                        for (let x = 0; x < CELL; x++) {
                            const rgb = rgbOf(groundColor(stage, c * CELL + x, y0 + y, depth + y));
                            const i = ((y0 + y) * CHUNK + x0 + x) * 4;
                            p.data[i] = rgb[0]!;
                            p.data[i + 1] = rgb[1]!;
                            p.data[i + 2] = rgb[2]!;
                            p.data[i + 3] = 255;
                        }
                    if (!above) {
                        // the lit top edge: moss, a steel lip or a glowing membrane
                        fillRect(p, x0, y0, CELL, 3, look.top);
                        fillRect(p, x0, y0, CELL, 1, look.topLight);
                        fillRect(p, x0, y0 + 3, CELL, 1, tone(look.top, 0.55));
                        const rng = createRng(c * 131 + stage * 7);
                        if (stage === 0) {
                            for (let k = 0; k < 4; k++) {
                                const gx = x0 + rng.int(0, CELL - 1);
                                drawLine(p, gx, y0, gx + rng.int(-1, 1), y0 - rng.int(1, 4), look.top);
                            }
                            if (rng.next() < 0.18) {
                                const mx = x0 + rng.int(3, 12);
                                fillRect(p, mx, y0 - 3, 1, 3, '#cfd6e6');
                                fillRect(p, mx - 2, y0 - 5, 5, 2, NEON.cyan);
                            }
                        } else if (stage === 1) {
                            for (let x = 0; x < CELL; x += 4) fillRect(p, x0 + x, y0 + 4, 2, 2, (c * CELL + x) % 8 === 0 ? NEON.amber : '#1d1e2e');
                        } else {
                            for (let k = 0; k < 3; k++) if (rng.next() < 0.5) fillRect(p, x0 + rng.int(1, 14), y0 - 1, 1, 2, NEON.lime);
                        }
                    }
                    // edges facing a pit get a rim
                    if (tileAt(c - 1, r) !== 1) fillRect(p, x0, y0, 1, CELL, tone(look.rock, 0.6));
                    if (tileAt(c + 1, r) !== 1) fillRect(p, x0 + CELL - 1, y0, 1, CELL, tone(look.rock, 0.5));
                } else if (tl === 2) {
                    // a one-way ledge: a slab, a catwalk or a membrane
                    fillRect(p, x0, y0, CELL, 6, look.ledge);
                    fillRect(p, x0, y0, CELL, 2, look.ledgeTop);
                    fillRect(p, x0, y0 + 5, CELL, 1, tone(look.ledge, 0.5));
                    if (stage === 1) for (let x = 1; x < CELL; x += 3) fillRect(p, x0 + x, y0 + 2, 1, 3, '#1d1e2e');
                    if (stage === 0 && (c * 7) % 3 === 0) drawLine(p, x0 + 8, y0 + 6, x0 + 6, y0 + 14, '#3ddc97');
                    if (tileAt(c + 1, r) !== 2) fillRect(p, x0 + CELL - 1, y0, 1, 6, tone(look.ledge, 0.4));
                }
            }
            // the liquid at the bottom of a pit
            if (tileAt(c, ROWS - 1) !== 1) {
                const py = PIT_Y - GY0;
                fillGradient(p, { from: tone(look.pit, 0.45), to: '#05020a', region: { x: x0, y: py, width: CELL, height: CHUNK_H - py } });
                fillRect(p, x0, py, CELL, 1, look.pit);
                fillRect(p, x0, py + 3, CELL, 1, tone(look.pit, 0.7));
                for (let x = 0; x < CELL; x += 5) setPixel(p, x0 + x + (c % 3), py + 6, look.pit);
            }
        }
        updatePixelTexture(chunkTex[slot]!);
        chunkHas[slot] = idx;
    };

    // ---------- helpers ----------
    const sxw = (x: number) => Math.round(x - camX + shakeX);
    const syw = (y: number) => Math.round(y + shakeY);
    let shakeX = 0;
    let shakeY = 0;
    const kick = (amount: number) => (shake = Math.max(shake, amount));
    const onScreen = (x: number, m = 0) => x > camX - m && x < camX + W + m;

    const part = (pool: TPart[], x: number, y: number, vx: number, vy: number, life: number, color: string, size: number, g = 0, drag = 0.9) => {
        const p = pool.find((q) => !q.on);
        if (!p) return;
        Object.assign(p, { on: true, x, y, vx, vy, life, max: life, g, size, drag, world: true });
        tint(p.s, color);
        p.s.visible = true;
    };
    const sparks = (x: number, y: number, colors: string[], n: number, speed = 90, g = 0) => {
        for (let i = 0; i < n; i++) {
            const a = Math.random() * TAU;
            const s = speed * (0.3 + Math.random());
            part(glowParts, x, y, Math.cos(a) * s, Math.sin(a) * s, 0.25 + Math.random() * 0.35, colors[i % colors.length]!, Math.random() < 0.3 ? 3 : 2, g);
        }
    };
    const debris = (x: number, y: number, color: string, n: number) => {
        for (let i = 0; i < n; i++) {
            const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
            const s = 60 + Math.random() * 120;
            part(solidParts, x, y, Math.cos(a) * s, Math.sin(a) * s, 0.6 + Math.random() * 0.5, Math.random() < 0.5 ? color : tone(color, 0.6), Math.random() < 0.4 ? 3 : 2, 500, 0.99);
        }
    };
    const boom = (x: number, y: number, scale = 1, sound = true) => {
        const b = booms.find((q) => !q.on);
        if (b) {
            Object.assign(b, { on: true, x, y, t: 0, scale, seed: Math.random() < 0.5 ? 0 : 1 });
            b.s.visible = b.glow.visible = true;
        }
        sparks(x, y, [NEON.amber, '#fff3b0', NEON.magenta], Math.round(10 * scale), 130 * scale, 120);
        for (let i = 0; i < 4 * scale; i++) part(solidParts, x + (Math.random() - 0.5) * 16 * scale, y + (Math.random() - 0.5) * 10 * scale, (Math.random() - 0.5) * 30, -20 - Math.random() * 30, 0.8 + Math.random() * 0.6, '#3a2a4a', 4, -10, 0.96);
        kick(2 + 2.5 * scale);
        if (sound) sfx(scale > 1.4 ? 'boomBig' : 'boomSmall');
    };
    const pop = (x: number, y: number, text: string, color = '#ffffff') => {
        const p = pops.find((q) => !q.on);
        if (!p) return;
        Object.assign(p, { on: true, life: 0.9, x, y });
        p.label.text = text;
        p.label.tint = getColor(color);
        p.label.visible = true;
    };
    const addScore = (n: number, x?: number, y?: number) => {
        score += n;
        if (x !== undefined && y !== undefined) pop(x, y, '+' + n, NEON.amber);
    };

    const shoot = (pool: TShot[], kind: TShot['kind'], x: number, y: number, vx: number, vy: number, dmg = 1, pierce = false, life = 1.6) => {
        const s = pool.find((q) => !q.on);
        if (!s) return;
        Object.assign(s, { on: true, x, y, vx, vy, life, dmg, pierce, kind });
        s.hit.clear();
        s.s.texture = kind === 'laser' ? tex.laser : kind === 'metralla' ? tex.metralla : kind === 'abanico' ? tex.orb.abanico : kind === 'enemy' ? tex.orb.enemy : kind === 'bomb' ? tex.orb.bomb : kind === 'wave' ? tex.orb.wave : tex.orb.rifle;
        s.s.transform.rotation = kind === 'laser' || kind === 'metralla' ? Math.atan2(vy, vx) : 0;
        const gc = kind === 'laser' || kind === 'wave' ? NEON.cyan : kind === 'abanico' ? NEON.pink : kind === 'enemy' ? NEON.magenta : NEON.amber;
        tint(s.glow, gc, kind === 'enemy' || kind === 'bomb' ? 0.55 : 0.4);
        const gs = kind === 'laser' ? 1.1 : kind === 'bomb' || kind === 'wave' ? 1 : 0.6;
        s.glow.transform.scaleX = s.glow.transform.scaleY = gs;
        s.s.visible = s.glow.visible = true;
    };
    const enemyShot = (x: number, y: number, tx2: number, ty: number, speed: number) => {
        const a = Math.atan2(ty - y, tx2 - x);
        shoot(enemyShots, 'enemy', x, y, Math.cos(a) * speed, Math.sin(a) * speed, 1, false, 4);
    };

    const spawnEnemy = (kind: Exclude<TKind, 'wave'>, x: number, y: number, weapon2?: TWeapon) => {
        const e = enemies.find((q) => !q.on);
        if (!e) return null;
        const d = ENEMY[kind];
        Object.assign(e, { on: true, kind, x, y, vx: 0, vy: 0, hp: d.hp, t: Math.random() * 3, cd: 1 + Math.random(), burst: 0, onGround: false, face: P.x < x ? -1 : 1, flash: 0, angle: Math.PI, baseY: y, seen: false, weapon: weapon2, swoop: false });
        e.body.visible = true;
        e.extra.visible = kind === 'turret';
        e.glow.visible = kind !== 'larva';
        e.body.transform.rotation = 0;
        e.body.anchor = { x: 0.5, y: kind === 'fly' || kind === 'capsule' ? 0.5 : 1 };
        if (kind === 'runner') e.vx = e.face * 72;
        if (kind === 'capsule') e.vx = 64;
        if (kind === 'fly') e.vx = -55;
        const gc = kind === 'runner' ? NEON.lime : kind === 'shooter' ? NEON.amber : kind === 'turret' ? NEON.magenta : kind === 'fly' ? NEON.pink : NEON.amber;
        tint(e.glow, gc, 0.35);
        e.glow.transform.scaleX = e.glow.transform.scaleY = kind === 'turret' ? 1.2 : 0.8;
        return e;
    };
    const killEnemy = (e: TEnemy, big = false) => {
        e.on = false;
        e.body.visible = e.extra.visible = e.glow.visible = false;
        const cy = e.kind === 'fly' || e.kind === 'capsule' ? e.y : e.y - ENEMY[e.kind].h / 2;
        boom(e.x, cy, big || e.kind === 'turret' ? 1.3 : 0.8);
        debris(e.x, cy, e.kind === 'shooter' ? '#e0245e' : e.kind === 'turret' ? '#5a6084' : e.kind === 'fly' ? NEON.cyan : '#7b2ff7', 8);
        addScore(ENEMY[e.kind].score, e.x, cy - 10);
        stageKills++;
        if (e.kind === 'capsule' && e.weapon) {
            const b = badges.find((q) => !q.on);
            if (b) {
                Object.assign(b, { on: true, x: e.x, y: e.y, vy: -160, w: e.weapon, t: 0 });
                b.s.texture = tex.badge[e.weapon];
                tint(b.glow, WEAPONS[e.weapon].color, 0.5);
                b.s.visible = b.glow.visible = true;
            }
        }
    };
    const removeEnemy = (e: TEnemy) => {
        e.on = false;
        e.body.visible = e.extra.visible = e.glow.visible = false;
    };

    const clearWorld = () => {
        for (const p of [...glowParts, ...solidParts]) (p.on = false), (p.s.visible = false);
        for (const b of booms) (b.on = false), (b.s.visible = b.glow.visible = false);
        for (const s of [...shots, ...enemyShots]) (s.on = false), (s.s.visible = s.glow.visible = false);
        for (const e of enemies) removeEnemy(e);
        for (const b of badges) (b.on = false), (b.s.visible = b.glow.visible = false);
        for (const p of pops) (p.on = false), (p.label.visible = false);
    };

    const groundBelow = (x: number) => {
        for (let r = 0; r < ROWS; r++) if (tileAt(Math.floor(x / CELL), r) === 1) return GY0 + r * CELL;
        return null;
    };

    const startStage = (n: number) => {
        stage = n;
        level = LEVELS[n]!;
        for (const s of level.spawns) s.done = false;
        clearWorld();
        state = 'play';
        stateTime = 0;
        camX = 0;
        chunkHas.fill(-1);
        Object.assign(P, { x: 48, y: GY0 + FLOOR * CELL, vx: 0, vy: 0, onGround: true, face: 1, aim: 0, prone: false, drop: 0, cd: 0, inv: 1.5, dead: 0, hp: 2 });
        Object.assign(B, { on: false, intro: 0, dying: 0, flash: 0, hp: 1, max: 1 });
        ambushT = 3;
        bannerT = 3;
        stageKills = stageShots = stageHits = 0;
        stageTime = 0;
        slow = 1;
        flashWhite = 0;
        sky.texture = tex.sky[n]!;
        far.forEach((s) => (s.texture = tex.far[n]!));
        mid.forEach((s) => (s.texture = tex.mid[n]!));
        music.fade(1, 0.5);
    };

    const tell = (key: keyof typeof STORY, then: () => void) => {
        clearWorld();
        story = STORY[key];
        panel = 0;
        typed = 0;
        state = 'story';
        afterStory = then;
    };

    const newGame = () => {
        score = 0;
        lives = 3;
        weapon = 'rifle';
    };

    const saveRecord = () =>
        arcadeStore.set((s) => {
            s.comando = Math.max(s.comando, score);
        });

    // ---------- the player ----------
    const input = () => {
        const j = joystick.active && Math.hypot(joystick.x, joystick.y) > 0.3;
        const left = actions.isDown('left') || (j && joystick.x < -0.38);
        const right = actions.isDown('right') || (j && joystick.x > 0.38);
        const up = actions.isDown('up') || (j && joystick.y < -0.42);
        const down = actions.isDown('down') || (j && joystick.y > 0.42);
        const fire = actions.isDown('fire');
        const jump = actions.justPressed('dash') || keys.justPressed('z') || keys.justPressed('Z') || keys.justPressed('x') || keys.justPressed('X');
        const jumpHeld = actions.isDown('dash') || keys.isDown('z') || keys.isDown('Z') || keys.isDown('x') || keys.isDown('X');
        return { left, right, up, down, fire, jump, jumpHeld };
    };

    /** A hit takes half a life: the first one leaves her hurt, the second one kills her. */
    const die = () => {
        if (P.dead > 0 || P.inv > 0 || god) return;
        if (P.hp > 1) {
            P.hp--;
            P.inv = 1.6;
            P.vy = Math.min(P.vy, -150);
            P.onGround = false;
            sfx('hit');
            sfx('land');
            sparks(P.x, P.y - 12, [NEON.magenta, '#ffffff'], 14, 120);
            kick(4);
            freeze = 0.06;
            flashWhite = 0.25;
            return;
        }
        kill();
    };
    const kill = () => {
        if (P.dead > 0 || god) return;
        P.hp = 0;
        P.dead = 1.8;
        P.vy = -240;
        P.vx = -P.face * 60;
        P.prone = false;
        sfx('death');
        sparks(P.x, P.y - 12, [NEON.magenta, '#ffffff', NEON.cyan], 26, 150);
        kick(6);
        freeze = 0.12;
        weapon = 'rifle';
    };

    const respawn = () => {
        lives--;
        if (lives < 0) {
            lives = 0;
            state = 'over';
            stateTime = 0;
            saveRecord();
            music.fade(0.3, 0.6);
            return;
        }
        // drop in from the sky on the first solid ground near the left of the screen
        let x = camX + 50;
        for (let k = 0; k < 20 && groundBelow(x) === null; k++) x += CELL;
        Object.assign(P, { x, y: TOP - 10, vx: 0, vy: 0, onGround: false, inv: 2.6, dead: 0, prone: false, drop: 0, hp: 2 });
    };

    const fireWeapon = () => {
        const m = P.prone ? PRONE_MUZZLE : MUZZLE[P.aim];
        const mx = P.x + m.x * P.face;
        const my = P.y + m.y;
        const ang = P.prone || P.aim === 0 ? 0 : P.aim === 1 ? -Math.PI / 4 : P.aim === 2 ? -Math.PI / 2 : Math.PI / 4;
        const dir = (a: number) => ({ x: Math.cos(a) * P.face, y: Math.sin(a) });
        const d = dir(ang);
        stageShots++;
        if (weapon === 'rifle') {
            shoot(shots, 'rifle', mx, my, d.x * 330, d.y * 330);
            P.cd = 0.15;
            sfx('rifle');
        } else if (weapon === 'abanico') {
            for (const k of [-2, -1, 0, 1, 2]) {
                const dd = dir(ang + k * 0.13);
                shoot(shots, 'abanico', mx, my, dd.x * 290, dd.y * 290);
            }
            P.cd = 0.3;
            sfx('abanico');
        } else if (weapon === 'laser') {
            shoot(shots, 'laser', mx, my, d.x * 420, d.y * 420, 3, true);
            P.cd = 0.34;
            sfx('laser');
        } else {
            const j = (Math.random() - 0.5) * 0.08;
            const dd = dir(ang + j);
            shoot(shots, 'metralla', mx, my, dd.x * 380, dd.y * 380);
            P.cd = 0.075;
            sfx('metralla');
        }
        // the flash at the muzzle and a shell casing out of the side
        muzzle.visible = muzzleGlow.visible = true;
        muzzle.texture = tex.flash[Math.random() < 0.5 ? 0 : 1]!;
        muzzle.transform.x = mx;
        muzzle.transform.y = my;
        muzzle.transform.rotation = Math.atan2(d.y, d.x);
        muzzleT = 0.05;
        part(solidParts, P.x, my + 2, -P.face * (30 + Math.random() * 30), -90 - Math.random() * 40, 0.5, NEON.amber, 2, 600, 0.99);
        // the rifle kicks a little
        P.x -= P.face * 0.6;
    };
    let muzzleT = 0;

    const updatePlayer = (dt: number) => {
        if (P.dead > 0) {
            P.dead -= dt;
            P.vy += G * dt;
            P.x += P.vx * dt;
            P.y += P.vy * dt;
            P.spin += dt * 14 * -P.face;
            if (P.dead <= 0) respawn();
            return;
        }
        P.inv = Math.max(0, P.inv - dt);
        P.drop = Math.max(0, P.drop - dt);
        P.cd -= dt;
        const k = input();
        const moving = k.left !== k.right;
        if (k.left && !k.right) P.face = -1;
        if (k.right && !k.left) P.face = 1;
        P.prone = P.onGround && k.down && !moving && !k.up;
        P.vx = P.prone ? 0 : moving ? P.face * RUN : 0;
        P.aim = k.up ? (moving ? 1 : 2) : k.down && (moving || !P.onGround) ? 3 : 0;
        if (P.onGround) P.coyote = 0.08;
        else P.coyote -= dt;
        if (k.jump && P.coyote > 0) {
            const standingRow = Math.floor((P.y - GY0) / CELL);
            const onLedge = tileAt(Math.floor(P.x / CELL), standingRow) === 2;
            if (k.down && onLedge) {
                P.drop = 0.25;
                P.onGround = false;
                P.y += 1;
            } else {
                P.vy = -JUMP;
                P.onGround = false;
                P.coyote = 0;
                sfx('jump');
                for (let i = 0; i < 5; i++) part(solidParts, P.x + (Math.random() - 0.5) * 10, P.y, (Math.random() - 0.5) * 60, -Math.random() * 30, 0.35, tone(STAGE_LOOKS[stage]!.top, 0.8), 2, 100);
            }
        }
        if (!k.jumpHeld && P.vy < -150) P.vy = -150;
        const wasGround = P.onGround;
        moveBody(P, dt, 5, P.prone ? 8 : 22, P.drop > 0);
        if (!wasGround && P.onGround) {
            sfx('land');
            for (let i = 0; i < 6; i++) part(solidParts, P.x + (Math.random() - 0.5) * 12, P.y - 1, (Math.random() - 0.5) * 80, -Math.random() * 25, 0.3, '#a8a0d0', 2, 60);
        }
        // the screen only scrolls forward, and never lets her past its left edge
        if (P.x < camX + 8) P.x = camX + 8;
        if (P.x > Math.min(levelW(), camX + W) - 10) P.x = Math.min(levelW(), camX + W) - 10;
        if (P.y > PIT_Y + 6 && god) P.vy = -460;
        else if (P.y > PIT_Y + 6) {
            sparks(P.x, PIT_Y, [STAGE_LOOKS[stage]!.pit, '#ffffff'], 16, 100);
            kill();
            P.vy = -360;
        }
        if (moving && P.onGround) P.run += dt * 11;
        if (k.fire && P.cd <= 0) fireWeapon();
        // dust while running
        if (moving && P.onGround && Math.random() < dt * 10) part(solidParts, P.x - P.face * 4, P.y - 1, -P.face * 20, -10, 0.3, '#6a6090', 2, 0);
    };

    /** Moves a body standing on its feet through the tiles. */
    function moveBody(b: { x: number; y: number; vx: number; vy: number; onGround: boolean }, dt: number, half: number, h: number, drop: boolean) {
        b.x += b.vx * dt;
        let wall = false;
        for (const yy of [b.y - 2, b.y - h / 2, b.y - h + 1]) {
            if (b.vx > 0 && solid(b.x + half, yy)) {
                b.x = Math.floor((b.x + half) / CELL) * CELL - half - 0.01;
                wall = true;
            } else if (b.vx < 0 && solid(b.x - half, yy)) {
                b.x = Math.floor((b.x - half) / CELL) * CELL + CELL + half + 0.01;
                wall = true;
            }
        }
        b.vy = Math.min(b.vy + G * dt, 440);
        const ny = b.y + b.vy * dt;
        b.onGround = false;
        if (b.vy >= 0) {
            const r0 = Math.floor((b.y - GY0) / CELL);
            const r1 = Math.floor((ny - GY0) / CELL);
            outer: for (let r = r0; r <= r1; r++) {
                const top = GY0 + r * CELL;
                if (b.y > top + 0.5) continue;
                for (const fx of [b.x - half + 1, b.x + half - 1]) {
                    const tl = tileAt(Math.floor(fx / CELL), r);
                    if (tl === 1 || (tl === 2 && !drop)) {
                        b.y = top;
                        b.vy = 0;
                        b.onGround = true;
                        break outer;
                    }
                }
            }
            if (!b.onGround) b.y = ny;
        } else {
            if (solid(b.x, ny - h)) {
                b.vy = 0;
            } else b.y = ny;
        }
        return wall;
    }

    // ---------- enemies ----------
    const updateEnemies = (dt: number) => {
        const px = P.x;
        const py = P.y - (P.prone ? 4 : 12);
        for (const e of enemies) {
            if (!e.on) continue;
            e.t += dt;
            e.flash = Math.max(0, e.flash - dt);
            if (onScreen(e.x, -4)) e.seen = true;
            const visible = onScreen(e.x, 0);
            if (e.kind === 'runner' || e.kind === 'larva') {
                const wall = moveBody(e, dt, 5, e.kind === 'larva' ? 8 : 20, false);
                if (e.onGround) {
                    // jump over walls, and sometimes across gaps
                    const ahead = e.x + e.face * 10;
                    if (wall) e.vy = -260;
                    else if (groundBelow(ahead) === null && Math.random() < 0.5) e.vy = -280;
                    if (e.kind === 'larva' && Math.random() < dt * 1.2) e.vy = -200;
                }
                e.vx = e.face * (e.kind === 'larva' ? 60 : 72);
                if (e.y > PIT_Y + 4) {
                    sparks(e.x, PIT_Y, [STAGE_LOOKS[stage]!.pit], 8, 60);
                    removeEnemy(e);
                    continue;
                }
            } else if (e.kind === 'shooter') {
                moveBody(e, dt, 5, 20, false);
                e.face = px < e.x ? -1 : 1;
                e.cd -= dt;
                if (visible && e.cd <= 0 && P.dead <= 0) {
                    enemyShot(e.x + e.face * 10, e.y - 12, px, py, 120 + stage * 15);
                    sfx('enemyShot');
                    part(glowParts, e.x + e.face * 10, e.y - 12, 0, 0, 0.12, NEON.amber, 5);
                    e.cd = 1.7 - stage * 0.2 + Math.random() * 0.6;
                }
            } else if (e.kind === 'turret') {
                const want = Math.atan2(py - (e.y - 10), px - e.x);
                let d = want - e.angle;
                while (d > Math.PI) d -= TAU;
                while (d < -Math.PI) d += TAU;
                e.angle += Math.max(-1.6 * dt, Math.min(1.6 * dt, d));
                e.cd -= dt;
                if (visible && e.cd <= 0 && Math.abs(d) < 0.3 && P.dead <= 0) {
                    e.burst = 3;
                    e.cd = 2.4 - stage * 0.3;
                }
                if (e.burst > 0 && e.t > 0.18) {
                    e.t = 0;
                    e.burst--;
                    const gx = e.x + Math.cos(e.angle) * 16;
                    const gy = e.y - 10 + Math.sin(e.angle) * 16;
                    shoot(enemyShots, 'enemy', gx, gy, Math.cos(e.angle) * 140, Math.sin(e.angle) * 140, 1, false, 4);
                    part(glowParts, gx, gy, 0, 0, 0.1, NEON.magenta, 6);
                    sfx('enemyShot');
                }
            } else if (e.kind === 'fly') {
                if (!e.swoop && Math.abs(e.x - px) < 70 && e.seen) {
                    e.swoop = true;
                    const a = Math.atan2(py - e.y, px - e.x);
                    e.vx = Math.cos(a) * 120;
                    e.vy = Math.sin(a) * 120;
                }
                if (e.swoop) {
                    e.x += e.vx * dt;
                    e.y += e.vy * dt;
                    e.vy -= 60 * dt;
                } else {
                    e.x += e.vx * dt;
                    e.y = e.baseY + Math.sin(e.t * 3) * 18;
                }
                e.face = e.vx < 0 ? -1 : 1;
                if (e.y < TOP - 30 || e.y > BOTTOM + 20) removeEnemy(e);
            } else if (e.kind === 'capsule') {
                e.x += e.vx * dt;
                e.y = e.baseY + Math.sin(e.t * 2.5) * 14;
                if (Math.random() < dt * 20) part(glowParts, e.x - 12, e.y + 2, -40, 10, 0.3, NEON.amber, 2);
                if (e.x > camX + W + 30) removeEnemy(e);
                continue;
            }
            if (!e.on) continue;
            // gone off the left of the screen
            if (e.seen && e.x < camX - 40) removeEnemy(e);
            else if (e.x > camX + W + 140) removeEnemy(e);
            if (!e.on) continue;
            // touching her
            if (P.dead <= 0 && P.inv <= 0 && e.kind !== 'turret') {
                const d = ENEMY[e.kind];
                const ey = e.kind === 'fly' ? e.y : e.y - d.h / 2;
                const ph = P.prone ? 8 : 20;
                if (Math.abs(e.x - P.x) < d.w / 2 + 4 && Math.abs(ey - (P.y - ph / 2)) < d.h / 2 + ph / 2 - 2) die();
            }
        }
    };

    const hitEnemies = (s: TShot) => {
        for (const e of enemies) {
            if (!e.on || s.hit.has(e)) continue;
            const d = ENEMY[e.kind];
            const ey = e.kind === 'fly' || e.kind === 'capsule' ? e.y : e.y - d.h / 2;
            if (Math.abs(s.x - e.x) < d.w / 2 + 3 && Math.abs(s.y - ey) < d.h / 2 + 3) {
                e.hp -= s.dmg;
                e.flash = 0.06;
                stageHits++;
                sparks(s.x, s.y, ['#ffffff', NEON.amber], 4, 70);
                if (e.hp <= 0) killEnemy(e);
                else sfx('hit');
                if (!s.pierce) return true;
                s.hit.add(e);
            }
        }
        return false;
    };

    // ---------- the boss ----------
    const bossHitbox = () => {
        if (stage === 0) return { x0: B.x - 50, x1: B.x + 50, y0: B.y - 62, y1: B.y - 14 };
        if (stage === 1) return { x0: B.x - 22, x1: B.x + 22, y0: B.y + 10, y1: B.y + 70 };
        return { x0: B.x - 50, x1: B.x + 10, y0: B.y - 40, y1: B.y + 40 };
    };
    const startBoss = () => {
        const s = STAGES[stage]!;
        Object.assign(B, { on: true, intro: 2.2, hp: s.bossHp, max: s.bossHp, t: 0, mode: 'idle', modeT: 1.5, flash: 0, dying: 0, open: 0, armA: 0, vx: 0, vy: 0, hops: 0, onGround: true });
        const ax = level.arena;
        if (stage === 0) Object.assign(B, { x: ax + W + 70, y: GY0 + FLOOR * CELL });
        else if (stage === 1) Object.assign(B, { x: ax + W / 2, y: -120 });
        else Object.assign(B, { x: ax + W + 60, y: 112 });
        sfx('siren');
        bannerT = 2.2;
        music.fade(0.6, 0.5);
    };
    const bossHurt = (dmg: number, x: number, y: number) => {
        if (stage === 2 && B.open < 0.6) {
            sfx('clank');
            sparks(x, y, ['#ffffff', NEON.lime], 4, 80);
            return;
        }
        B.hp -= god ? dmg * 8 : dmg;
        B.flash = 0.06;
        stageHits++;
        sparks(x, y, ['#ffffff', NEON.amber, NEON.magenta], 5, 90);
        sfx('hit');
        if (B.hp <= 0) {
            B.dying = 2.2;
            slow = 0.3;
            freeze = 0.2;
            flashWhite = 1;
            kick(10);
            sfx('boomBig');
            sfx('roar');
            for (const s of enemyShots) (s.on = false), (s.s.visible = s.glow.visible = false);
            for (const e of enemies) if (e.on && e.kind === 'larva') killEnemy(e);
        }
    };

    const updateBoss = (dt: number) => {
        if (!B.on) return;
        B.t += dt;
        B.flash = Math.max(0, B.flash - dt);
        const ax = level.arena;
        const px = P.x;
        const py = P.y - 12;
        if (B.dying > 0) {
            B.dying -= dt;
            slow = Math.min(1, slow + dt * 0.9);
            if (Math.random() < dt * 14) {
                const hb = bossHitbox();
                boom(hb.x0 + Math.random() * (hb.x1 - hb.x0), hb.y0 + Math.random() * (hb.y1 - hb.y0), 0.8 + Math.random() * 0.9, Math.random() < 0.5);
            }
            if (stage === 1) B.y += dt * 20;
            if (B.dying <= 0) {
                const hb = bossHitbox();
                for (let i = 0; i < 6; i++) boom((hb.x0 + hb.x1) / 2 + (Math.random() - 0.5) * 60, (hb.y0 + hb.y1) / 2 + (Math.random() - 0.5) * 40, 2, i === 0);
                debris((hb.x0 + hb.x1) / 2, hb.y0, stage === 0 ? '#6c4ad9' : stage === 1 ? '#ff6b35' : '#c13cff', 30);
                flashWhite = 1;
                kick(12);
                B.on = false;
                addScore(5000 * (stage + 1), (hb.x0 + hb.x1) / 2, hb.y0);
                slow = 1;
                state = 'clear';
                stateTime = 0;
                sfx('clear');
                arcadeStore.set((s) => {
                    s.comandoStage = Math.max(s.comandoStage, stage + 1);
                });
                saveRecord();
            }
            return;
        }
        if (B.intro > 0) {
            B.intro -= dt;
            if (stage === 0) {
                B.x = Math.max(ax + W - 90, B.x - 70 * dt);
                if (Math.random() < dt * 6) kick(1.5);
            } else if (stage === 1) B.y = Math.min(30, B.y + 110 * dt);
            else B.x = Math.max(ax + W - 64, B.x - 60 * dt);
            if (B.intro <= 0) sfx('roar');
            return;
        }
        B.modeT -= dt;
        const rage = 1 - B.hp / B.max;
        if (stage === 0) {
            // the beetle: walks, fires a fan from its horn, charges, or stomps a shockwave
            if (B.mode === 'idle') {
                B.x += Math.sin(B.t * 1.3) * 30 * dt;
                if (B.modeT <= 0) {
                    const r = Math.random();
                    B.mode = r < 0.4 ? 'fan' : r < 0.7 ? 'charge' : 'stomp';
                    B.modeT = B.mode === 'fan' ? 1.2 : B.mode === 'charge' ? 2.6 : 1.4;
                    B.hops = 0;
                    if (B.mode === 'charge') sfx('roar');
                }
            } else if (B.mode === 'fan') {
                if (B.hops < 2 && B.modeT < 1.1 - B.hops * 0.45) {
                    B.hops++;
                    const hx = B.x - 52;
                    const hy = B.y - 66;
                    for (let k = -2; k <= 2; k++) {
                        const a = Math.atan2(py - hy, px - hx) + k * 0.3 + (B.hops === 2 ? 0.15 : 0);
                        shoot(enemyShots, 'enemy', hx, hy, Math.cos(a) * (115 + rage * 35), Math.sin(a) * (115 + rage * 35), 1, false, 4);
                    }
                    sfx('enemyShot');
                    part(glowParts, hx, hy, 0, 0, 0.15, NEON.magenta, 10);
                }
                if (B.modeT <= 0) (B.mode = 'idle'), (B.modeT = 1.4 - rage * 0.6);
            } else if (B.mode === 'charge') {
                if (B.modeT > 1.8) {
                    B.x += Math.sin(B.t * 60) * 0.8;
                } else if (B.modeT > 0.9) {
                    B.x = Math.max(ax + 80, B.x - (260 + rage * 80) * dt);
                    if (Math.random() < dt * 20) part(solidParts, B.x + 40, B.y - 2, 40, -30, 0.5, '#6a6090', 3, 100);
                    kick(2);
                } else B.x = Math.min(ax + W - 90, B.x + 180 * dt);
                if (B.modeT <= 0) (B.mode = 'idle'), (B.modeT = 1.2);
            } else if (B.mode === 'stomp') {
                if (B.hops === 0) {
                    B.vy = -320;
                    B.hops = 1;
                    B.onGround = false;
                }
                if (!B.onGround) {
                    B.vy += G * dt;
                    B.y += B.vy * dt;
                    const floor = GY0 + FLOOR * CELL;
                    if (B.y >= floor) {
                        B.y = floor;
                        B.onGround = true;
                        kick(7);
                        sfx('boomSmall');
                        debris(B.x - 30, floor, '#6a6090', 8);
                        debris(B.x + 30, floor, '#6a6090', 8);
                        // shockwaves run along the ground both ways
                        for (const d of [-1, 1]) shoot(enemyShots, 'wave', B.x + d * 50, floor - 5, d * 170, 0, 1, false, 3);
                    }
                }
                if (B.onGround && B.modeT <= 0) (B.mode = 'idle'), (B.modeT = 1.2);
            }
            B.x = Math.max(ax + 70, Math.min(ax + W - 60, B.x));
            if (P.dead <= 0 && P.inv <= 0) {
                const hb = bossHitbox();
                if (P.x > hb.x0 + 6 && P.x < hb.x1 && P.y > hb.y0 + 8 && P.y - 20 < B.y) die();
            }
        } else if (stage === 1) {
            // the mantis crane: rides the rail, drops bombs, and swings its scythes when above her
            const target = B.mode === 'swing' ? B.x : px;
            const want = Math.max(ax + 60, Math.min(ax + W - 60, target + Math.sin(B.t * 0.9) * 90));
            B.x += Math.max(-110 * dt, Math.min(110 * dt, (want - B.x) * 1.5 * dt * 2));
            B.armA *= Math.pow(0.02, dt);
            if (B.mode === 'idle') {
                B.y += (30 - B.y) * dt * 3;
                if (B.modeT <= 0) {
                    B.mode = Math.random() < 0.55 ? 'bombs' : 'swing';
                    B.modeT = B.mode === 'bombs' ? 1.6 : 1.8;
                    B.hops = 0;
                }
            } else if (B.mode === 'bombs') {
                if (B.hops < 4 && B.modeT < 1.5 - B.hops * 0.3) {
                    B.hops++;
                    shoot(enemyShots, 'bomb', B.x, B.y + 70, (Math.random() - 0.5) * 120, -40, 1, false, 4);
                    sfx('enemyShot');
                }
                if (B.modeT <= 0) (B.mode = 'idle'), (B.modeT = 1.1 - rage * 0.5);
            } else if (B.mode === 'swing') {
                // drops down and slashes
                const k = B.modeT > 1.2 ? 0 : B.modeT > 0.5 ? 1 : 2;
                if (k === 0) B.y += (30 - B.y) * dt * 3;
                else if (k === 1) {
                    B.y += (78 - B.y) * dt * 8;
                    B.armA = Math.sin((1.2 - B.modeT) * 9) * 1.1;
                    if (Math.random() < dt * 30) part(glowParts, B.x + (Math.random() - 0.5) * 60, B.y + 90, 0, 0, 0.12, '#ffffff', 2);
                } else B.y += (30 - B.y) * dt * 4;
                if (B.modeT <= 0) (B.mode = 'idle'), (B.modeT = 1.2 - rage * 0.5);
                if (k === 1 && P.dead <= 0 && P.inv <= 0 && Math.abs(P.x - B.x) < 40 && P.y - (P.prone ? 8 : 22) < B.y + 110) die();
            }
            if (P.dead <= 0 && P.inv <= 0 && Math.abs(P.x - B.x) < 22 && P.y - 22 < B.y + 72 && P.y > B.y + 10) die();
        } else {
            // the queen: the eye opens (her weak spot) and fires; closed, she spits larvae and spirals
            const cycle = 5.2 - rage * 1.4;
            const ph = (B.t % cycle) / cycle;
            const wantOpen = ph > 0.45 ? 1 : 0;
            B.open += (wantOpen - B.open) * dt * 5;
            B.y = 110 + Math.sin(B.t * 0.8) * 22;
            B.x = ax + W - 64 + Math.sin(B.t * 1.7) * 4;
            if (B.modeT <= 0) {
                if (wantOpen) {
                    const ex = B.x - 28;
                    const ey = B.y;
                    for (let k = -1; k <= 1; k++) {
                        const a = Math.atan2(py - ey, px - ex) + k * 0.22;
                        shoot(enemyShots, 'enemy', ex, ey, Math.cos(a) * 125, Math.sin(a) * 125, 1, false, 4);
                    }
                    sfx('enemyShot');
                    B.modeT = 0.9 - rage * 0.3;
                } else {
                    if (Math.random() < 0.5) {
                        const l = spawnEnemy('larva', B.x - 50, B.y + 40);
                        if (l) {
                            l.face = -1;
                            l.vy = -200;
                            l.seen = true;
                        }
                        sfx('hit');
                    } else {
                        for (let k = 0; k < 6; k++) {
                            const a = B.t * 1.3 + (k / 6) * TAU;
                            shoot(enemyShots, 'enemy', B.x - 30, B.y, Math.cos(a) * 90, Math.sin(a) * 90, 1, false, 4);
                        }
                        sfx('enemyShot');
                    }
                    B.modeT = 1.1 - rage * 0.4;
                }
            }
            if (P.dead <= 0 && P.inv <= 0 && P.x > B.x - 60) die();
        }
    };

    // ---------- each frame ----------
    const updateWorld = (dt: number) => {
        stageTime += dt;
        updatePlayer(dt);
        // camera: forward only, locked at the arena
        const want = Math.min(level.arena, P.x - W * 0.4);
        if (want > camX && P.dead <= 0) camX += Math.min(want - camX, 240 * dt);
        if (!B.on && camX >= level.arena - 0.5 && state === 'play' && B.hp > 0) startBoss();

        // spawns as the screen reaches them
        for (const s of level.spawns) {
            if (s.done) continue;
            const reach = s.kind === 'capsule' ? s.x : s.x - 24;
            if (camX + W < reach) break;
            s.done = true;
            if (s.kind === 'wave') {
                for (let i = 0; i < 3; i++) waveQ.push({ at: stageTime + i * 0.55 });
            } else if (s.kind === 'capsule') {
                const e = spawnEnemy('capsule', camX - 16, s.y, s.weapon);
                if (e) e.seen = true;
                sfx('capsule');
            } else if (s.kind === 'fly') {
                spawnEnemy('fly', camX + W + 16, s.y);
            } else spawnEnemy(s.kind, s.x, s.y);
        }
        // waves and ambushes: soldiers running in from the right edge
        for (let i = waveQ.length - 1; i >= 0; i--) {
            if (stageTime >= waveQ[i]!.at) {
                waveQ.splice(i, 1);
                spawnRunnerAtEdge();
            }
        }
        if (!B.on && camX < level.arena - W) {
            ambushT -= dt;
            if (ambushT <= 0) {
                ambushT = STAGES[stage]!.ambush * (0.7 + Math.random() * 0.6);
                spawnRunnerAtEdge();
            }
        }

        updateEnemies(dt);
        updateBoss(dt);

        // her shots
        for (const s of shots) {
            if (!s.on) continue;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.life -= dt;
            let gone = s.life <= 0 || s.x < camX - 10 || s.x > camX + W + 10 || s.y < TOP - 10 || s.y > BOTTOM + 10;
            if (!gone && solid(s.x, s.y)) {
                gone = true;
                sparks(s.x, s.y, ['#ffffff', NEON.amber], 3, 50);
            }
            if (!gone && hitEnemies(s)) gone = true;
            if (!gone && B.on && B.intro <= 0 && B.dying <= 0 && !s.hit.has(bossToken)) {
                const hb = bossHitbox();
                if (s.x > hb.x0 && s.x < hb.x1 && s.y > hb.y0 && s.y < hb.y1) {
                    bossHurt(s.dmg, s.x, s.y);
                    if (s.pierce) s.hit.add(bossToken);
                    else gone = true;
                }
            }
            if (gone) (s.on = false), (s.s.visible = s.glow.visible = false);
        }
        // theirs
        for (const s of enemyShots) {
            if (!s.on) continue;
            if (s.kind === 'bomb') s.vy += 380 * dt;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.life -= dt;
            if (s.kind === 'wave' && Math.random() < dt * 40) part(glowParts, s.x, s.y + 3, (Math.random() - 0.5) * 30, -40 - Math.random() * 40, 0.3, NEON.cyan, 2, 100);
            let gone = s.life <= 0 || s.x < camX - 20 || s.x > camX + W + 20 || s.y > BOTTOM + 10 || s.y < TOP - 40;
            if (!gone && s.kind !== 'wave' && solid(s.x, s.y)) {
                gone = true;
                if (s.kind === 'bomb') {
                    boom(s.x, s.y - 6, 0.9);
                    for (const d of [-1, 1]) shoot(enemyShots, 'enemy', s.x, s.y - 6, d * 80, -120, 1, false, 1);
                } else sparks(s.x, s.y, [NEON.magenta], 3, 40);
            }
            if (!gone && P.dead <= 0 && P.inv <= 0) {
                const ph = P.prone ? 7 : 17;
                const hw = P.prone ? 10 : 3;
                if (Math.abs(s.x - P.x) < hw + 2 && s.y > P.y - ph && s.y < P.y) {
                    gone = true;
                    die();
                }
            }
            if (gone) (s.on = false), (s.s.visible = s.glow.visible = false);
        }
        // weapon badges: fall, bounce, get picked up
        for (const b of badges) {
            if (!b.on) continue;
            b.t += dt;
            b.vy = Math.min(b.vy + 500 * dt, 200);
            b.y += b.vy * dt;
            b.x += 30 * dt;
            const gb = groundBelow(b.x);
            if (gb !== null && b.y > gb - 8 && b.vy > 0 && b.y < gb + 4) {
                b.y = gb - 8;
                b.vy = b.vy > 60 ? -b.vy * 0.4 : 0;
            }
            if (b.y > BOTTOM + 10 || b.x < camX - 20) (b.on = false), (b.s.visible = b.glow.visible = false);
            if (b.on && P.dead <= 0 && Math.abs(b.x - P.x) < 14 && Math.abs(b.y - (P.y - 12)) < 18) {
                weapon = b.w;
                b.on = false;
                b.s.visible = b.glow.visible = false;
                sfx('powerup');
                addScore(500);
                pop(P.x, P.y - 34, WEAPONS[b.w].name, WEAPONS[b.w].color);
                sparks(P.x, P.y - 12, [WEAPONS[b.w].color, '#ffffff'], 20, 110);
            }
        }
    };
    const bossToken = {} as TEnemy;
    const waveQ: { at: number }[] = [];
    const spawnRunnerAtEdge = () => {
        const x = camX + W + 12;
        const gy = groundBelow(x);
        if (gy === null) return;
        const e = spawnEnemy('runner', x, gy);
        if (e) {
            e.face = -1;
            e.vx = -72;
        }
    };

    const updateEffects = (dt: number) => {
        for (const pool of [glowParts, solidParts]) {
            for (const p of pool) {
                if (!p.on) continue;
                p.life -= dt;
                if (p.life <= 0) {
                    p.on = false;
                    p.s.visible = false;
                    continue;
                }
                p.vy += p.g * dt;
                p.vx *= Math.pow(p.drag, dt * 60);
                p.vy *= Math.pow(p.drag, dt * 60);
                p.x += p.vx * dt;
                p.y += p.vy * dt;
            }
        }
        for (const b of booms) {
            if (!b.on) continue;
            b.t += dt;
            if (b.t > 0.6) {
                b.on = false;
                b.s.visible = b.glow.visible = false;
            }
        }
        for (const p of pops) {
            if (!p.on) continue;
            p.life -= dt;
            p.y -= 24 * dt;
            if (p.life <= 0) (p.on = false), (p.label.visible = false);
        }
    };

    // ---------- drawing ----------
    const drawWorld = () => {
        const look = STAGE_LOOKS[stage]!;
        // parallax backdrops
        far.forEach((s, i) => {
            s.transform.x = Math.round(-((camX * 0.15) % 512) + i * 512 + shakeX * 0.3);
            s.transform.y = 168 + shakeY * 0.3;
        });
        mid.forEach((s, i) => {
            s.transform.x = Math.round(-((camX * 0.4) % 512) + i * 512 + shakeX * 0.6);
            s.transform.y = 190 + shakeY * 0.6;
        });
        motes.forEach((m) => {
            const x = (((m.x - camX * 0.7) % W) + W) % W;
            const y = m.y + Math.sin(t * 0.8 + m.ph) * 6;
            m.s.transform.x = x;
            m.s.transform.y = y;
            tint(m.s, look.accent, 0.35 + 0.35 * Math.sin(t * 3 + m.ph));
        });
        // ground chunks
        const first = Math.floor(camX / CHUNK);
        for (let k = 0; k < 3; k++) {
            const idx = first + k;
            const slot = idx % 3;
            if (idx * CHUNK >= levelW()) {
                chunks[slot]!.visible = false;
                continue;
            }
            if (chunkHas[slot] !== idx) paintChunk(slot, idx);
            const s = chunks[slot]!;
            s.visible = true;
            s.transform.x = sxw(idx * CHUNK);
            s.transform.y = syw(GY0);
        }
        // pits shimmer
        let gi = 0;
        for (const [c0, c1] of level.pits) {
            const x0 = c0 * CELL;
            const x1 = c1 * CELL;
            if (x1 < camX || x0 > camX + W || gi >= pitGlow.length) continue;
            const g = pitGlow[gi++]!;
            g.visible = true;
            g.transform.x = sxw(x0);
            g.transform.y = syw(PIT_Y - 6);
            g.transform.scaleX = (x1 - x0) / 16;
            g.transform.scaleY = 0.3 + Math.sin(t * 4 + c0) * 0.05;
            tint(g, look.pit, 0.22 + Math.sin(t * 3 + c0) * 0.08);
            if (Math.random() < 0.3) part(glowParts, x0 + Math.random() * (x1 - x0), PIT_Y + 1, 0, -12 - Math.random() * 18, 0.6, look.pit, 2, 0, 0.98);
        }
        for (; gi < pitGlow.length; gi++) pitGlow[gi]!.visible = false;
        rail.visible = state === 'play' && stage === 1 && camX >= level.arena - W;
        if (rail.visible) {
            rail.transform.x = sxw(level.arena);
            rail.transform.y = syw(18);
        }

        // her
        const dead = P.dead > 0;
        hero.visible = !(P.inv > 0 && Math.floor(t * 20) % 2 === 0) || dead;
        heroGlow.visible = hero.visible && !dead;
        const wave = Math.floor(t * 8) % 2;
        if (P.prone && !dead) hero.texture = tex.prone[wave]!;
        else {
            const legs = !P.onGround || dead ? 5 : Math.abs(P.vx) > 0 ? 1 + (Math.floor(P.run) % 4) : 0;
            hero.texture = tex.hero[dead ? 0 : P.aim]![legs]![wave]!;
        }
        hero.transform.x = sxw(P.x);
        hero.transform.y = syw(dead ? P.y - 14 : P.y);
        hero.anchor = { x: 0.5, y: dead ? 0.5 : 1 };
        hero.transform.scaleX = P.face;
        hero.transform.rotation = dead ? P.spin : 0;
        heroGlow.transform.x = sxw(P.x);
        heroGlow.transform.y = syw(P.y - 12);

        if (muzzleT > 0) {
            const m = P.prone ? PRONE_MUZZLE : MUZZLE[P.aim];
            muzzle.transform.x = sxw(P.x + m.x * P.face);
            muzzle.transform.y = syw(P.y + m.y);
            muzzleGlow.transform.x = muzzle.transform.x;
            muzzleGlow.transform.y = muzzle.transform.y;
            muzzleGlow.transform.scaleX = muzzleGlow.transform.scaleY = 0.9;
        } else muzzle.visible = muzzleGlow.visible = false;

        for (const p of [...glowParts, ...solidParts]) {
            if (!p.on) continue;
            p.s.transform.x = sxw(p.x);
            p.s.transform.y = syw(p.y);
            const k = p.life / p.max;
            const sz = p.size * (p.g < 0 ? 2 - k : 0.4 + 0.6 * k);
            p.s.transform.scaleX = p.s.transform.scaleY = sz;
            p.s.tint.a = p.g < 0 ? k * 0.7 : Math.min(1, k * 2);
        }
        for (const b of booms) {
            if (!b.on) continue;
            const f = Math.min(5, Math.floor(b.t / 0.1));
            b.s.texture = tex.boom[b.seed]![f]!;
            b.s.transform.x = sxw(b.x);
            b.s.transform.y = syw(b.y);
            b.s.transform.scaleX = b.s.transform.scaleY = b.scale;
            b.glow.transform.x = b.s.transform.x;
            b.glow.transform.y = b.s.transform.y;
            b.glow.transform.scaleX = b.glow.transform.scaleY = b.scale * (2.4 - b.t * 2);
            tint(b.glow, NEON.amber, Math.max(0, 0.9 - b.t * 2));
        }
        for (const s of [...shots, ...enemyShots]) {
            if (!s.on) continue;
            s.s.transform.x = s.glow.transform.x = sxw(s.x);
            s.s.transform.y = s.glow.transform.y = syw(s.y);
            if (s.kind === 'enemy' || s.kind === 'bomb') s.s.transform.scaleX = s.s.transform.scaleY = 1 + Math.sin(t * 30) * 0.15;
        }
        for (const e of enemies) {
            if (!e.on) continue;
            const fl = e.flash > 0 ? 1 : 0;
            const fr = Math.floor(e.t * 8) % 2;
            if (e.kind === 'runner' || e.kind === 'shooter') e.body.texture = tex.bug[e.kind][e.kind === 'shooter' ? (e.cd > 1.5 ? 1 : 0) : fr]![fl]!;
            else if (e.kind === 'fly') e.body.texture = tex.fly[Math.floor(e.t * 16) % 2]![fl]!;
            else if (e.kind === 'larva') e.body.texture = tex.larva[fr]!;
            else if (e.kind === 'capsule') e.body.texture = tex.capsule[Math.floor(e.t * 10) % 2]!;
            else e.body.texture = tex.turret[fl]!;
            e.body.transform.x = sxw(e.x);
            e.body.transform.y = syw(e.y);
            e.body.transform.scaleX = e.kind === 'turret' || e.kind === 'capsule' ? 1 : e.face;
            if (e.kind === 'larva' && e.flash > 0) tint(e.body, '#ffffff');
            else if (e.kind === 'turret' && stage === 2) tint(e.body, '#ffb0ff');
            else tint(e.body, '#ffffff');
            const cy = e.kind === 'fly' || e.kind === 'capsule' ? e.y : e.y - ENEMY[e.kind].h / 2;
            e.glow.transform.x = sxw(e.x - e.face * 4);
            e.glow.transform.y = syw(cy);
            if (e.kind === 'turret') {
                e.extra.texture = tex.turretGun[fl]!;
                e.extra.transform.x = sxw(e.x);
                e.extra.transform.y = syw(e.y - 9);
                e.extra.transform.rotation = e.angle;
                e.glow.transform.y = syw(e.y - 8);
            }
        }
        for (const b of badges) {
            if (!b.on) continue;
            b.s.transform.x = b.glow.transform.x = sxw(b.x);
            b.s.transform.y = syw(b.y + Math.sin(b.t * 5) * (b.vy === 0 ? 2 : 0));
            b.glow.transform.y = b.s.transform.y;
            b.glow.transform.scaleX = b.glow.transform.scaleY = 0.9 + Math.sin(b.t * 6) * 0.15;
        }
        for (const p of pops) {
            if (!p.on) continue;
            p.label.transform.x = sxw(p.x);
            p.label.transform.y = syw(p.y);
            p.label.tint.a = Math.min(1, p.life * 2);
        }

        // the boss
        const showBoss = B.on && state === 'play';
        bossBody.visible = bossGlow.visible = showBoss;
        arms.forEach((a) => (a.visible = showBoss && stage === 1));
        if (showBoss) {
            const fl = B.flash > 0 || (B.dying > 0 && Math.floor(t * 20) % 2 === 0);
            const hurt = 1 - B.hp / B.max;
            if (stage === 0) {
                bossBody.texture = tex.beetle[Math.floor(B.t * (B.mode === 'charge' ? 12 : 5)) % 2]![fl ? 1 : 0]![hurt > 0.66 ? 2 : hurt > 0.33 ? 1 : 0]!;
                bossBody.anchor = { x: 0.5, y: 1 };
                bossBody.transform.x = sxw(B.x);
                bossBody.transform.y = syw(B.y + 1);
                bossGlow.transform.x = sxw(B.x + 14);
                bossGlow.transform.y = syw(B.y - 50);
                tint(bossGlow, hurt > 0.66 ? NEON.magenta : hurt > 0.33 ? NEON.amber : NEON.lime, 0.35 + Math.sin(t * (4 + hurt * 10)) * 0.15);
                bossGlow.transform.scaleX = bossGlow.transform.scaleY = 1.6;
            } else if (stage === 1) {
                bossBody.texture = tex.mantis[fl ? 1 : 0]![hurt > 0.5 ? 1 : 0]!;
                bossBody.anchor = { x: 0.5, y: 0 };
                bossBody.transform.x = sxw(B.x);
                bossBody.transform.y = syw(B.y);
                arms.forEach((a, i) => {
                    a.texture = tex.scythe[fl ? 1 : 0]!;
                    a.transform.x = sxw(B.x + (i ? 16 : -16));
                    a.transform.y = syw(B.y + 32);
                    a.transform.scaleX = i ? -1 : 1;
                    a.transform.rotation = (i ? -1 : 1) * (0.35 + B.armA);
                });
                bossGlow.transform.x = sxw(B.x);
                bossGlow.transform.y = syw(B.y + 56);
                tint(bossGlow, hurt > 0.5 ? NEON.magenta : NEON.amber, 0.4 + Math.sin(t * 6) * 0.15);
                bossGlow.transform.scaleX = bossGlow.transform.scaleY = 1.2;
            } else {
                const o = Math.round(Math.max(0, Math.min(1, B.open)) * 4);
                bossBody.texture = tex.queen[o]![fl ? 1 : 0]![hurt > 0.5 ? 1 : 0]!;
                bossBody.anchor = { x: 0.5, y: 0.5 };
                bossBody.transform.x = sxw(B.x);
                bossBody.transform.y = syw(B.y);
                bossGlow.transform.x = sxw(B.x - 28);
                bossGlow.transform.y = syw(B.y);
                tint(bossGlow, B.open > 0.5 ? NEON.lime : NEON.violet, 0.3 + B.open * 0.3);
                bossGlow.transform.scaleX = bossGlow.transform.scaleY = 2.2;
            }
        }
    };

    const drawHud = () => {
        const on = state === 'play' || state === 'clear' || (state === 'over' && stateTime < 1.2);
        for (const s of [hudBg, hudLine, weaponBadge, weaponText, stageText, scoreText]) s.visible = on;
        lifeIcons.forEach((s, i) => (s.visible = on && i < lives));
        pips.forEach((s, i) => {
            s.visible = on;
            const full = i < P.hp;
            tint(s, full ? (P.hp === 1 && Math.floor(t * 4) % 2 ? '#ffffff' : NEON.magenta) : '#3a2a4a');
        });
        weaponBadge.texture = tex.badge[weapon];
        weaponText.text = WEAPONS[weapon].name;
        tint(weaponText as unknown as TSprite, WEAPONS[weapon].color);
        stageText.text = STAGES[stage]!.name;
        scoreText.text = String(score).padStart(6, '0');
        const showBar = on && B.on && B.intro <= 0;
        bossBarBg.visible = bossBar.visible = bossName.visible = showBar;
        if (showBar) {
            bossBar.transform.scaleX = Math.max(0, B.hp / B.max);
            bossName.text = STAGES[stage]!.boss;
        }
        const showBanner = state === 'play' && bannerT > 0;
        bannerBg.visible = banner.visible = banner2.visible = showBanner;
        bannerLines.forEach((l) => (l.visible = showBanner));
        if (showBanner) {
            const k = Math.min(1, bannerT * 3, (3 - bannerT) * 4);
            const bossTime = B.on;
            banner.text = bossTime ? '¡PELIGRO!' : 'Misión ' + (stage + 1);
            banner2.text = bossTime ? STAGES[stage]!.boss : STAGES[stage]!.name;
            tint(banner as unknown as TSprite, bossTime ? (Math.floor(t * 8) % 2 ? NEON.magenta : '#ffffff') : '#ffffff', k);
            tint(banner2 as unknown as TSprite, bossTime ? NEON.amber : NEON.cyan, k);
            bannerBg.transform.scaleY = k;
            bannerLines.forEach((l) => tint(l, NEON.magenta, k));
        }
        whiteout.tint.a = flashWhite * 0.8;
    };

    const drawStory = (dt: number) => {
        const on = state === 'story';
        for (const s of [pSky, pFar, pMid, boxEdge, box, who, says, more]) s.visible = on;
        pFace.visible = pHero.visible = false;
        if (!on) return;
        const p = story[panel]!;
        pSky.texture = tex.sky[p.stage]!;
        pFar.texture = tex.far[p.stage]!;
        pMid.texture = tex.mid[p.stage]!;
        pFar.transform.x = -((t * 4) % 128);
        pMid.transform.x = -((t * 10) % 128);
        typed = Math.min(p.text.length, typed + dt * 55);
        says.text = p.text.slice(0, Math.floor(typed));
        who.text = p.who ? NAMES[p.who] : '';
        const talking = typed < p.text.length && Math.floor(t * 10) % 2 === 0;
        if (p.who) {
            pFace.visible = true;
            pFace.texture = tex.faces[p.who][talking ? 1 : 0]!;
            pFace.transform.x = p.who === 'itzel' ? 56 : W - 56;
        } else {
            pHero.visible = true;
            pHero.texture = tex.hero[0]![0]![Math.floor(t * 6) % 2]!;
        }
        more.visible = typed >= p.text.length && Math.floor(t * 3) % 2 === 0;
        says.transform.y = p.who ? 173 : 165;
    };

    const drawOverlay = () => {
        const on = state === 'title' || state === 'clear' || state === 'end' || (state === 'over' && stateTime > 1) || paused;
        shade.visible = on;
        for (const s of [big, sub, info, prompt, prompt2]) s.visible = on;
        const title = state === 'title';
        titleA.forEach((s) => (s.visible = title));
        titleB.visible = titleLine.visible = titleHero.visible = titleHeroGlow.visible = title;
        info.transform.x = title ? 150 : W / 2;
        info.anchor = { x: title ? 0 : 0.5, y: 0 };
        info.style.align = title ? 'left' : 'center';
        if (!on) return;
        const blink = Math.floor(t * 2) % 2 === 0;
        tint(shade, '#0d0718', title ? 0.35 : 0.72);
        if (title) {
            big.text = '';
            sub.text = '';
            const g = Math.sin(t * 2) * 1.5;
            titleA[0]!.transform.x = W / 2 - 2 + g;
            titleA[1]!.transform.x = W / 2 + 2 - g;
            titleHero.texture = tex.hero[1]![0]![Math.floor(t * 6) % 2]!;
            titleHeroGlow.tint.a = 0.35 + Math.sin(t * 3) * 0.12;
            const st = arcadeStore.state;
            info.text =
                'Un meteorito cayó en el Mombacho y de él salieron los Zánganos. Itzel va sola a detenerlos: selva, fábrica y colmena.\n\n' +
                'Récord: ' + (st.comando || '-') + '\nMisiones superadas: ' + st.comandoStage + '/3';
            prompt.text = blink ? (MOBILE ? 'A: empezar' : 'Enter o Espacio: empezar') : '';
            prompt2.text = MOBILE ? 'B: volver al menú' : 'Shift o L: volver al menú';
            info.transform.y = 92;
        } else if (paused) {
            big.text = 'Pausa';
            sub.text = MOBILE ? 'Cruceta: correr y apuntar · A: disparar · B: saltar · abajo + B: bajar de una plataforma' : 'Flechas: correr y apuntar · Espacio/J: disparar · Z/Shift/L: saltar · abajo + saltar: bajar de una plataforma';
            info.text = 'Récord: ' + Math.max(arcadeStore.state.comando, score);
            prompt.text = MOBILE ? 'START: seguir' : 'P o Esc: seguir';
            prompt2.text = MOBILE ? 'B: volver al menú' : 'L: volver al menú';
            info.transform.y = 120;
        } else if (state === 'clear') {
            big.text = '¡Misión ' + (stage + 1) + ' cumplida!';
            sub.text = STAGES[stage]!.boss + ' destruido.';
            const acc = stageShots ? Math.round((Math.min(stageHits, stageShots) / stageShots) * 100) : 0;
            info.text = 'Zánganos eliminados: ' + stageKills + '\nPuntería: ' + acc + '%\nTiempo: ' + Math.floor(stageTime / 60) + ':' + String(Math.floor(stageTime % 60)).padStart(2, '0') + '\nPuntos: ' + score;
            prompt.text = stateTime > 1.2 && blink ? (MOBILE ? 'A: seguir' : 'Enter: seguir') : '';
            prompt2.text = '';
            info.transform.y = 100;
        } else if (state === 'end') {
            big.text = '¡Victoria!';
            sub.text = 'Los Zánganos han caído y el Mombacho vuelve a dormir.';
            info.text = 'Puntos: ' + score + '\nRécord: ' + arcadeStore.state.comando;
            prompt.text = blink ? (MOBILE ? 'A: volver a jugar' : 'Enter: volver a jugar') : '';
            prompt2.text = MOBILE ? 'B: volver al menú' : 'L: volver al menú';
            info.transform.y = 110;
        } else {
            big.text = 'Fin de la misión';
            sub.text = 'Itzel cayó, pero la selva todavía la necesita.';
            info.text = 'Puntos: ' + score + '\nRécord: ' + arcadeStore.state.comando;
            prompt.text = blink ? (MOBILE ? 'A: continuar' : 'Enter: continuar') : '';
            prompt2.text = 'Vuelves al inicio de la misión  ·  ' + (MOBILE ? 'B: menú' : 'L: menú');
            info.transform.y = 110;
        }
    };

    let skipTo = jump >= 1 && jump <= 3 ? jump - 1 : -1;

    useUpdate((delta, time) => {
        t = time;
        if (skipTo >= 0) {
            newGame();
            startStage(skipTo);
            if (q.has('jefe')) {
                camX = level.arena;
                P.x = camX + 80;
                P.y = GY0 + FLOOR * CELL;
                chunkHas.fill(-1);
                for (const s of level.spawns) s.done = true;
            }
            skipTo = -1;
        }
        const dt = Math.min(delta, 1 / 30);
        const a = actions.justPressed('fire') || (!MOBILE && keys.justPressed('Enter'));
        const back = actions.justPressed('dash') && state !== 'play';
        const pause = actions.justPressed('pause') && !(state !== 'play' && keys.justPressed('Enter'));

        if (state === 'title') {
            stateTime += dt;
            camX += dt * 40;
            if (back) return scene.change('Menu');
            if (stateTime > 0.3 && (a || pause)) {
                newGame();
                tell('intro', () => startStage(0));
            }
        } else if (state === 'story') {
            if (pause) afterStory();
            else if (back) return scene.change('Menu');
            else if (a) {
                const p = story[panel]!;
                if (typed < p.text.length) typed = p.text.length;
                else if (panel + 1 < story.length) {
                    panel++;
                    typed = 0;
                } else afterStory();
            }
        } else if (state === 'clear') {
            stateTime += dt;
            updateEffects(dt);
            if (stateTime > 1.2 && (a || pause)) {
                if (stage === 0) tell('after1', () => startStage(1));
                else if (stage === 1) tell('after2', () => startStage(2));
                else
                    tell('ending', () => {
                        clearWorld();
                        state = 'end';
                        stateTime = 0;
                        camX = 0;
                    });
            }
        } else if (state === 'end') {
            stateTime += dt;
            camX += dt * 30;
            if (back) return scene.change('Menu');
            if (stateTime > 0.8 && a) {
                state = 'title';
                stateTime = 0;
            }
        } else if (state === 'over') {
            stateTime += dt;
            updateEffects(dt);
            if (stateTime > 1 && back) return scene.change('Menu');
            if (stateTime > 1 && a) {
                newGame();
                startStage(stage);
            }
        } else if (paused) {
            if (pause) {
                paused = false;
                music.fade(1, 0.3);
            } else if (actions.justPressed('dash')) {
                saveRecord();
                return scene.change('Menu');
            }
        } else if (pause) {
            paused = true;
            music.fade(0.25, 0.3);
        } else {
            // play
            bannerT = Math.max(0, bannerT - dt);
            flashWhite = Math.max(0, flashWhite - dt * 2.5);
            muzzleT -= dt;
            if (freeze > 0) freeze -= dt;
            else {
                const wdt = dt * slow;
                updateWorld(wdt);
                updateEffects(wdt);
            }
        }

        // the screen shakes and settles
        shake = Math.max(0, shake - dt * 18);
        shakeX = (Math.random() * 2 - 1) * shake;
        shakeY = (Math.random() * 2 - 1) * shake * 0.6;

        const showWorld = state !== 'story';
        if (state === 'title' || state === 'end') {
            // an empty stage scrolling behind the title
            level = LEVELS[0]!;
            stage = state === 'end' ? 0 : stage;
            if (camX > level.arena - W) camX = 0;
            P.dead = 0;
        }
        for (const s of [sky, ...far, ...mid, ...motes.map((m) => m.s)]) s.visible = showWorld;
        if (!showWorld) for (const s of [...chunks, ...pitGlow, rail]) s.visible = false;
        hero.visible = heroGlow.visible = false;
        if (showWorld) drawWorld();
        if (state === 'title' || state === 'end') hero.visible = heroGlow.visible = false;
        drawHud();
        drawStory(dt);
        drawOverlay();
    });

    return createScene();
};

/** Itzel's bandana, as a life in the HUD. */
function drawLifeIcon(): TPixels {
    const p = createPixels(9, 9);
    fillRect(p, 1, 2, 7, 4, '#ff3864');
    fillRect(p, 1, 2, 7, 1, '#ff8aa8');
    fillRect(p, 0, 5, 2, 3, '#b8204a');
    fillRect(p, 7, 5, 2, 2, '#b8204a');
    fillRect(p, 3, 3, 3, 2, '#ffd36b');
    return p;
}

/** The overhead rail the Mantis Crane rides, across the arena. */
function drawRail(): TPixels {
    const p = createPixels(W, 10);
    fillRect(p, 0, 2, W, 4, '#3a3f5c');
    fillRect(p, 0, 2, W, 1, '#8d99ae');
    for (let x = 0; x < W; x += 24) {
        fillRect(p, x, 0, 3, 10, '#2b2d42');
        setPixel(p, x + 1, 8, NEON.amber);
    }
    return p;
}
