// NOCHE DE CADEJOS: a 3D endless runner, original to this console.
//
// The mountains of Matagalpa, at night. Lupe walks home alone along the old camino real after her
// aunt's wake, with a candil in her hand, and forgets what her grandmother always said: never
// whistle on the camino real at night. Two red eyes light up among the coffee bushes and a chain
// drags: the Black Cadejo. She runs, through the coffee farms, the cloud forest and its hanging
// bridges, the old gold mine and the streets of San Ramón, until the sun comes up. The White
// Cadejo, who looks after people out at night, comes running beside her now and then.
//
// The 3D is drawn into a picture whose size the game chooses every moment, like Sal y Ceniza's
// (src/arcade/calidad.ts): up to twice the console's pixels when the device has room, down to
// half when it does not, with shadows, bloom, plants and particles stepping with it. The music
// is written as notes and played in layers that follow the run (src/arcade/cadejo-music.ts).
import {
    createMaterial, createMeshInstances, createScene, createSprite, createSpriteTexture, createText, getColor, mergeGeometries, resizeSpriteTexture,
    useActions, useAmbientLight, useCamera3d, useCleanup, useConeGeometry, useCubeGeometry, useCylinderGeometry, useDirectionalLight, useFog, useGame, useKeyboard,
    usePlaneGeometry, usePointLight, usePointer, useScene, useScreenSpace, useSelf, useSong, useSound, useSpawn, useSphereGeometry, useUpdate, useWorldOffScreen,
    transformForward,
} from 'nacatamalon';
import type { TMeshMaterial, TCamera3d, TGeometry, TMeshInstancePlacement, TMeshInstances, TPointLight, TSprite, TText } from 'nacatamalon';
import { bloom, useFilter } from 'nacatamalon/effects';
import {
    compileShader, composerAdd, composerFbm, composerFresnel, composerInstanceOrigin, composerLight, composerMix, composerMul, composerSin, composerSmoothstep,
    composerSub, composerSurface, composerSwizzle, composerTime, composerVec2, composerVec3, composerVec4, composerVertexPosition, composerWorldPos, composerX,
    composerY, composerZ, composerEmissive, composerSaturate, unlitLighting,
} from 'nacatamalon/shader';
import { createPixelTexture, normalsFromHeight } from 'nacatamalon/pixels';
import { MOBILE, SX, SY, sobreControl } from '../layout';
import { salirAlMenu, marcarJuego } from '../orientacion';
import { SCREEN_H, SCREEN_W } from '../screen';
import {
    LUPE_ATLAS, LUPE_UV, MOON_AT, MOON_ROW, SKY_H, SKY_HORIZON, SKY_W, paintAdobe, paintBananaLeaf, paintBark, paintBeard, paintBurlap, paintCobbles, paintCoffee,
    paintDirt, paintFacade, paintFern, paintFireflyIcon, paintFlagstones, paintForestFloor, paintFur, paintGrass, paintHeart, paintLupe, paintPaving, paintPennant,
    paintPlanks, paintRails, paintRiser, paintRock, paintRoof, paintRope, paintSky, paintSoil, paintSpot, paintTimber, paintVignette, paintVine,
} from '../arcade/cadejo-art';
import type { TUv } from '../arcade/cadejo-art';
import { boxGeometry, allFaces, loftGeometry } from '../arcade/ceniza-art';
import type { TRing } from '../arcade/ceniza-art';
import { BIOME_NAMES, CELL, DX, DZ, LANE, ZONE_LEN, cellHash, createWorld, segPoint, yawOf } from '../arcade/cadejo-world';
import type { TCell, TObstacle, TSeg } from '../arcade/cadejo-world';
import { BIOME_KEY, CADEJO_TEMPO, LAYER, cadejoSong } from '../arcade/cadejo-music';
import { createAdaptive, createMonitor } from '../arcade/calidad';
import { decay, sound, sweep } from '../arcade/synth';
import { cadejoStore } from '../arcade/cadejo-store';
import { memoryStore } from '../store';

const SW = SCREEN_W;
const SH = SCREEN_H;
const TAU = Math.PI * 2;
const QUERY = new URLSearchParams(location.search);
// test params: ?juego=cadejo&jugar skips the story, &zona=N starts in that place, &auto runs by
// itself, &dios never falls, &calidad=0..6 fixes the quality, &perf shows the frame times, &mudo
const AUTO = QUERY.has('auto');
const GOD = QUERY.has('dios');
const SKIP = QUERY.has('jugar') || AUTO || QUERY.has('zona');
const ZONE0 = Math.max(0, Math.min(7, Math.floor(Number(QUERY.get('zona')) || 0)));
const FIXED_Q = QUERY.has('calidad') ? Math.max(0, Math.min(7, Math.floor(Number(QUERY.get('calidad'))))) : -1;
const MUTE = QUERY.has('mudo');
/** &cerca keeps the Black Cadejo close behind (for looking at it). */
const NEAR = QUERY.has('cerca');

/** Pixels of the sky picture per radian: the world turns at the sky's rate at this field of view. */
const FOCAL = SKY_W / TAU;
const FOV_BASE = (2 * Math.atan(SH / 2 / FOCAL) * 180) / Math.PI;

// ---------------------------------------------------------------- the quality ladder

type TQuality = { name: string; scale: number; shadows: boolean; bloom: boolean; perPixel: boolean; veg: number; particles: number; far: number; lamps: number; shadowArea: number };
const QUALITY: TQuality[] = [
    { name: 'mínima', scale: 0.5, shadows: false, bloom: false, perPixel: false, veg: 0.3, particles: 0.35, far: 46, lamps: 3, shadowArea: 34 },
    { name: 'baja', scale: 0.625, shadows: false, bloom: false, perPixel: false, veg: 0.5, particles: 0.5, far: 52, lamps: 4, shadowArea: 34 },
    { name: 'media', scale: 0.75, shadows: false, bloom: true, perPixel: false, veg: 0.7, particles: 0.7, far: 58, lamps: 5, shadowArea: 34 },
    { name: 'alta', scale: 1, shadows: true, bloom: true, perPixel: true, veg: 0.85, particles: 0.85, far: 64, lamps: 6, shadowArea: 34 },
    { name: 'muy alta', scale: 1, shadows: true, bloom: true, perPixel: true, veg: 1, particles: 1, far: 72, lamps: 7, shadowArea: 34 },
    { name: 'ultra', scale: 1.5, shadows: true, bloom: true, perPixel: true, veg: 1, particles: 1, far: 76, lamps: 7, shadowArea: 34 },
    { name: 'máxima', scale: 2, shadows: true, bloom: true, perPixel: true, veg: 1, particles: 1, far: 80, lamps: 7, shadowArea: 34 },
    // EXPERIMENTAL: every number of máxima doubled (pixels per side, plants, particles, how far you
    // see, lamps lit, the shadows' square). Only chosen by hand in the pause menu (or ?calidad=7),
    // never by the automatic ladder and never saved as the starting level: it is there to try out
    // how far the graphics go, whatever the frame rate.
    { name: 'EXPERIMENTAL', scale: 4, shadows: true, bloom: true, perPixel: true, veg: 2, particles: 2, far: 160, lamps: 14, shadowArea: 68 },
];
/** The highest level the automatic ladder may pick; the one after it is EXPERIMENTAL. */
const TOP_Q = QUALITY.length - 2;
const EXP_Q = QUALITY.length - 1;

// ---------------------------------------------------------------- the story

const STORY = [
    { who: '', text: 'Matagalpa, en lo alto de la montaña. Lupe vuelve sola de la vela de su tía por el camino real, con un candil en la mano.' },
    { who: '', text: 'Su abuela siempre se lo dijo: de noche, por el camino real, nunca hay que silbar.' },
    { who: 'Lupe', text: 'Fiu, fiuu... ¡Ay, no! Se me olvidó.' },
    { who: '', text: 'Entre los cafetales se encendieron dos ojos rojos como brasas, y se oyó arrastrar una cadena. Era el Cadejo Negro.' },
    { who: 'La abuela, en el recuerdo', text: 'Si te sale el Cadejo Negro no te parés. Corré hasta que salga el sol. Y si ves al Cadejo Blanco, seguilo: él cuida a los que andan de noche.' },
    { who: '', text: '¡Corré, Lupe, hasta que amanezca!' },
];
const NIGHT_LINES = [
    'El Cadejo Negro huyó con la luz. Pero en la montaña siempre vuelve a anochecer...',
    'Otra noche, otro camino. La cadena se oye más cerca.',
];
const HOURS = ['11:00 p.m.', '12:00 a.m.', '1:00 a.m.', '2:00 a.m.', '3:00 a.m.', '4:00 a.m.', '5:00 a.m.'];

// ---------------------------------------------------------------- sounds (worked out sample by sample)

const SOUNDS = {
    stepDirt: () => sound({ len: 0.08, noise: () => 1, noiseTone: () => 0.12, env: decay(2.2), vol: 0.32 }, { len: 0.05, freq: sweep(120, 60), wave: 'sine', env: decay(2), vol: 0.25 }),
    stepStone: () => sound({ len: 0.06, noise: () => 1, noiseTone: () => 0.45, env: decay(3), vol: 0.26 }, { len: 0.04, freq: sweep(900, 500), wave: 'tri', env: decay(3), vol: 0.08 }),
    stepWood: () => sound({ len: 0.12, freq: sweep(180, 120), wave: 'tri', env: decay(2.5), vol: 0.32 }, { len: 0.06, noise: () => 1, noiseTone: () => 0.3, env: decay(3), vol: 0.18 }),
    stepGravel: () => sound({ len: 0.11, noise: (t) => (Math.sin(t * 90) > 0 ? 1 : 0.4), noiseTone: () => 0.6, env: decay(1.8), vol: 0.24 }),
    jump: () => sound({ len: 0.22, noise: () => 1, noiseTone: (t) => 0.2 + t * 0.4, env: (t) => Math.sin(t * Math.PI), vol: 0.22 }, { len: 0.12, freq: sweep(300, 520, 0.7), wave: 'tri', env: decay(1.5), vol: 0.12 }),
    land: () => sound({ len: 0.12, noise: () => 1, noiseTone: () => 0.15, env: decay(2), vol: 0.38 }, { len: 0.09, freq: sweep(110, 50), wave: 'sine', env: decay(1.5), vol: 0.3 }),
    slide: () => sound({ len: 0.5, noise: () => 1, noiseTone: (t) => 0.35 - t * 0.2, env: (t) => Math.min(1, t * 12) * Math.pow(1 - t, 1.2), vol: 0.3 }),
    turn: () => sound({ len: 0.3, noise: () => 1, noiseTone: (t) => 0.15 + Math.sin(t * Math.PI) * 0.5, env: (t) => Math.sin(t * Math.PI), vol: 0.22 }),
    fly: () => sound({ len: 0.28, freq: () => 1568, wave: 'sine', env: decay(1.8), vol: 0.22 }, { len: 0.22, freq: () => 2349, wave: 'sine', env: decay(2.5), vol: 0.1 }, { len: 0.1, freq: () => 3136, wave: 'tri', env: decay(3), vol: 0.05 }),
    power: () =>
        sound(
            ...[0, 4, 7, 12, 16, 19].map((k, i) => ({
                len: 0.06 * (i + 1) + 0.25,
                freq: (t: number) => (t * (0.06 * (i + 1) + 0.25) < 0.06 * i ? 0 : 659 * Math.pow(2, k / 12)),
                wave: 'sine' as const,
                env: (t: number) => (t * (0.06 * (i + 1) + 0.25) < 0.06 * i ? 0 : Math.pow(1 - t, 0.8)),
                vol: 0.14,
            })),
        ),
    stumble: () => sound({ len: 0.25, noise: () => 1, noiseTone: () => 0.2, env: decay(1.5), vol: 0.45 }, { len: 0.2, freq: sweep(260, 140), wave: 'tri', env: (t) => Math.sin(t * Math.PI), vol: 0.2 }),
    crash: () => sound({ len: 0.7, noise: () => 1, noiseTone: (t) => 0.4 - t * 0.35, env: decay(1.4), vol: 0.55 }, { len: 0.4, freq: sweep(130, 35), wave: 'sine', env: decay(1.1), vol: 0.6 }),
    fall: () => sound({ len: 1.4, freq: (t) => 900 * Math.pow(0.15, t), wave: 'tri', env: (t) => Math.min(1, t * 10) * (1 - t), vol: 0.2 }, { len: 1.4, noise: () => 1, noiseTone: (t) => 0.1 + t * 0.3, env: (t) => t * (1 - t) * 3, vol: 0.2 }),
    growl: () => sound({ len: 0.9, freq: (t) => 62 + Math.sin(t * 50) * 9 + Math.sin(t * 7) * 6, wave: 'saw', env: (t) => Math.sin(t * Math.PI) ** 0.6, vol: 0.32 }, { len: 0.9, noise: () => 1, noiseTone: () => 0.07, env: (t) => Math.sin(t * Math.PI), vol: 0.32 }),
    howl: () =>
        sound(
            { len: 2.4, freq: (t) => 300 + Math.sin(Math.min(1, t * 1.4) * Math.PI) * 260 + Math.sin(t * 40) * 6, wave: 'sine', env: (t) => Math.min(1, t * 4) * Math.pow(1 - t, 0.8), vol: 0.32 },
            { len: 2.4, freq: (t) => 600 + Math.sin(Math.min(1, t * 1.4) * Math.PI) * 520, wave: 'tri', env: (t) => Math.min(1, t * 4) * Math.pow(1 - t, 1.2), vol: 0.07 },
            { len: 2.4, noise: () => 1, noiseTone: () => 0.3, env: (t) => Math.min(1, t * 3) * (1 - t) * 0.3, vol: 0.12 },
        ),
    chain: () =>
        sound(
            ...[0, 1, 2, 3, 4].map((i) => ({
                len: 0.32,
                freq: (t: number) => (t * 0.32 < i * 0.055 ? 0 : 2600 + i * 310 + Math.sin(t * 300) * 80),
                wave: 'square' as const,
                duty: 0.125,
                env: (t: number) => (t * 0.32 < i * 0.055 ? 0 : Math.pow(Math.max(0, 1 - (t * 0.32 - i * 0.055) / 0.06), 3)),
                vol: 0.05,
            })),
            { len: 0.32, noise: () => 1, noiseTone: () => 0.9, env: (t) => (Math.sin(t * 90) > 0.6 ? 0.6 : 0.1) * (1 - t), vol: 0.12 },
        ),
    heart: () => sound({ len: 0.42, freq: (t) => (t < 0.25 ? 58 : t > 0.45 && t < 0.7 ? 52 : 0), wave: 'sine', env: (t) => (t < 0.25 ? Math.sin((t / 0.25) * Math.PI) : t > 0.45 && t < 0.7 ? Math.sin(((t - 0.45) / 0.25) * Math.PI) * 0.7 : 0), vol: 0.65 }),
    thunder: () => sound({ len: 2.6, noise: () => 1, noiseTone: (t) => 0.25 - t * 0.2, env: (t) => (t < 0.02 ? t / 0.02 : Math.pow(1 - t, 1.3) * (0.7 + 0.3 * Math.sin(t * 23))), vol: 0.55 }, { len: 1.2, freq: sweep(60, 30), wave: 'sine', env: decay(1), vol: 0.4 }),
    rooster: () =>
        sound({
            len: 1.3,
            freq: (t) => (t < 0.12 ? 520 + t * 1500 : t < 0.3 ? 700 : t < 0.85 ? 760 - (t - 0.3) * 120 : 560 - (t - 0.85) * 600),
            wave: 'saw',
            env: (t) => (t < 0.1 ? t * 10 : t < 0.12 ? 0.3 : t < 0.85 ? 0.9 : (1 - t) * 6),
            vol: 0.16,
        }, { len: 1.3, noise: () => 1, noiseTone: () => 0.6, env: (t) => (t < 0.85 && t > 0.12 ? 0.25 : 0), vol: 0.06 }),
    bark: () => sound({ len: 0.18, freq: sweep(520, 300, 0.5), wave: 'saw', env: decay(1.6), vol: 0.28 }, { len: 0.12, noise: () => 1, noiseTone: () => 0.5, env: decay(2), vol: 0.2 }),
    shield: () => sound({ len: 0.6, freq: (t) => 1200 + Math.sin(t * 60) * 300, wave: 'sine', env: decay(1.2), vol: 0.2 }, { len: 0.4, noise: () => 1, noiseTone: () => 0.9, env: decay(2), vol: 0.25 }),
    blip: () => sound({ len: 0.05, freq: () => 1320, duty: 0.25, env: decay(2), vol: 0.12 }),
    drip: () => sound({ len: 0.18, freq: (t) => 1400 + t * 900, wave: 'sine', env: decay(3), vol: 0.14 }),
    creak: () => sound({ len: 0.5, freq: (t) => 210 + Math.sin(t * 30) * 40 + t * 60, wave: 'saw', env: (t) => Math.sin(t * Math.PI) * (0.6 + 0.4 * Math.sin(t * 80)), vol: 0.07 }),
};

/** A loop of noise (wind, river): its samples, worked out once. */
const noiseLoop = (seconds: number, tone: number, wobble: number) => {
    const rate = 22050;
    const n = Math.floor(seconds * rate);
    const samples = new Float32Array(n);
    let lp = 0;
    let seed = 777;
    for (let i = 0; i < n; i++) {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        const r = (seed / 0x7fffffff) * 2 - 1;
        const k = tone * (1 + Math.sin((i / n) * TAU * 3) * wobble);
        lp += (r - lp) * k;
        samples[i] = lp * (1.2 + (1 - tone) * 2);
    }
    // the ends meet with no click
    const f = 2000;
    for (let i = 0; i < f; i++) {
        const t = i / f;
        samples[i] = samples[i]! * t + samples[n - f + i]! * (1 - t);
    }
    return { samples: samples.subarray(0, n - f), sampleRate: rate };
};
/** The night's crickets: chirps in pairs, looped. */
const cricketLoop = () => {
    const rate = 22050;
    const n = rate * 3;
    const samples = new Float32Array(n);
    for (let c = 0; c < 3; c++) {
        const f = 4200 + c * 380;
        for (let k = 0; k < 10; k++) {
            const at = Math.floor(((k * 0.29 + c * 0.11) % 3) * rate);
            for (let i = 0; i < rate * 0.05 && at + i < n; i++) {
                const t = i / rate;
                samples[at + i]! += Math.sin(TAU * f * t) * Math.sin((t / 0.05) * Math.PI) * (Math.sin(TAU * 60 * t) > 0 ? 0.08 : 0.02);
            }
        }
    }
    return { samples, sampleRate: rate };
};

// ---------------------------------------------------------------- small maths

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const smooth = (a: number, b: number, v: number) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
};
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
let rngSeed = 424242;
const rnd = () => {
    rngSeed = (rngSeed * 1664525 + 1013904223) >>> 0;
    return rngSeed / 4294967296;
};
const range = (a: number, b: number) => a + (b - a) * rnd();
const rgba = (r: number, g: number, b: number, a: number) => ({ r, g, b, a });
const lerpHex = (a: string, b: string, t: number) => {
    const pa = parseInt(a.slice(1), 16);
    const pb = parseInt(b.slice(1), 16);
    const ch = (s: number) => Math.round(((pa >> s) & 255) + (((pb >> s) & 255) - ((pa >> s) & 255)) * t);
    return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
};

// quaternions, [x, y, z, w], written into boxes so nothing is made every frame
type Q = [number, number, number, number];
const qAxis = (out: Q, ax: number, ay: number, az: number, a: number): Q => {
    const s = Math.sin(a / 2);
    out[0] = ax * s;
    out[1] = ay * s;
    out[2] = az * s;
    out[3] = Math.cos(a / 2);
    return out;
};
const qMul = (out: Q, a: Q, b: Q): Q => {
    const x = a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1];
    const y = a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0];
    const z = a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3];
    const w = a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2];
    out[0] = x;
    out[1] = y;
    out[2] = z;
    out[3] = w;
    return out;
};
type V3 = { x: number; y: number; z: number };
const qRot = (q: Q, x: number, y: number, z: number, out: V3) => {
    const [qx, qy, qz, qw] = q;
    const tx = 2 * (qy * z - qz * y);
    const ty = 2 * (qz * x - qx * z);
    const tz = 2 * (qx * y - qy * x);
    out.x = x + qw * tx + (qy * tz - qz * ty);
    out.y = y + qw * ty + (qz * tx - qx * tz);
    out.z = z + qw * tz + (qx * ty - qy * tx);
    return out;
};
const qNew = (): Q => [0, 0, 0, 1];
/** A turn of `yaw` about y, then `pitch` about x, then `roll` about z, all in the body's own axes. */
const qYPR = (out: Q, yaw: number, pitch: number, roll: number) => {
    const a = qAxis(TMPQ1, 0, 1, 0, yaw);
    const b = qAxis(TMPQ2, 1, 0, 0, pitch);
    qMul(out, a, b);
    const c = qAxis(TMPQ1, 0, 0, 1, roll);
    return qMul(out, out, c);
};
const TMPQ1 = qNew();
const TMPQ2 = qNew();

/** A part's shape turned to face -z (the loft puts its front picture on +z). */
const facing = (g: TGeometry) => mergeGeometries([{ geometry: g, rotationY: Math.PI }]);
const rings = (r: [number, number, number, number?, number?][]): TRing[] => r.map(([y, rx, rz, cx, cz]) => ({ y, rx, rz, cx, cz }));

/** A 3D material (the engine's createMaterial also makes sprite materials, so its type is wider). */
const mat = (o: Record<string, unknown>) => createMaterial({ shader: 'mesh3d', ...o } as Parameters<typeof createMaterial>[0]) as TMeshMaterial;

// ---------------------------------------------------------------- the scene

export const Cadejo = () => {
    const actions = useActions();
    const keys = useKeyboard();
    const pointer = usePointer();
    const scene = useScene();
    const game = useGame();
    marcarJuego('cadejo');
    rngSeed = 424242;

    const monitor = createMonitor();
    const startQ = FIXED_Q >= 0 ? FIXED_Q : clamp(cadejoStore.state.cal ?? 3, 0, 4);
    let q = QUALITY[startQ]!;
    let showPerf = QUERY.has('perf') || !!cadejoStore.state.perf;

    // ---------- the 3D view, at the resolution the quality asks
    useWorldOffScreen();
    const eye: { cam: TCamera3d | null } = { cam: null };
    const Eye = () => {
        eye.cam = useCamera3d({ projection: 'perspective', fov: FOV_BASE, near: 0.08, far: q.far + 6, transform: { x: 0, y: 2.4, z: 4 } });
    };
    const viewW = (s: number) => Math.round(SW * s);
    const viewH = (s: number) => Math.round(SH * s);
    const view = createSpriteTexture({ width: viewW(q.scale), height: viewH(q.scale), sees: 'world', background: 'rgba(0,0,0,0)', key: 'cadejo-view' }, Eye);

    // ---------- pictures
    const tex = (p: Parameters<typeof createPixelTexture>[0], key: string, mipmaps = false) => createPixelTexture(p, { key: 'cj-' + key, mipmaps });
    const dirt = paintDirt();
    const flags = paintFlagstones();
    const planks = paintPlanks();
    const rails = paintRails();
    const rock = paintRock();
    const cobble = paintCobbles();
    const riser = paintRiser();
    const adobe = paintAdobe();
    const roof = paintRoof();
    const facades = [0, 1].map((v) => paintFacade(v));
    const T = {
        dirt: tex(dirt.p, 'dirt', true),
        dirtN: tex(normalsFromHeight(dirt.h, { depth: 2, wrap: true }), 'dirt-n'),
        flag: tex(flags.p, 'flag', true),
        flagN: tex(normalsFromHeight(flags.h, { depth: 3, wrap: true }), 'flag-n'),
        plank: tex(planks.p, 'plank', true),
        plankN: tex(normalsFromHeight(planks.h, { depth: 2, wrap: true }), 'plank-n'),
        rail: tex(rails.p, 'rail', true),
        railN: tex(normalsFromHeight(rails.h, { depth: 2, wrap: true }), 'rail-n'),
        rock: tex(rock.p, 'rock', true),
        rockN: tex(normalsFromHeight(rock.h, { depth: 3, wrap: true }), 'rock-n'),
        rockGlow: tex(rock.g, 'rock-g'),
        cobble: tex(cobble.p, 'cobble', true),
        cobbleN: tex(normalsFromHeight(cobble.h, { depth: 3, wrap: true }), 'cobble-n'),
        riser: tex(riser.p, 'riser', true),
        riserN: tex(normalsFromHeight(riser.h, { depth: 3, wrap: true }), 'riser-n'),
        adobe: tex(adobe.p, 'adobe', true),
        adobeN: tex(normalsFromHeight(adobe.h, { depth: 2, wrap: true }), 'adobe-n'),
        roof: tex(roof.p, 'roof', true),
        roofN: tex(normalsFromHeight(roof.h, { depth: 3, wrap: true }), 'roof-n'),
        facade0: tex(facades[0]!.p, 'facade0'),
        facade0G: tex(facades[0]!.g, 'facade0-g'),
        facade1: tex(facades[1]!.p, 'facade1'),
        facade1G: tex(facades[1]!.g, 'facade1-g'),
        grass: tex(paintGrass(false), 'grass', true),
        grassCool: tex(paintGrass(true), 'grass-cool', true),
        soil: tex(paintSoil(), 'soil', true),
        forest: tex(paintForestFloor(), 'forest', true),
        paving: tex(paintPaving(), 'paving', true),
        bark: tex(paintBark(false), 'bark'),
        barkPale: tex(paintBark(true), 'bark-pale'),
        timber: tex(paintTimber(), 'timber'),
        burlap: tex(paintBurlap(), 'burlap'),
        rope: tex(paintRope(), 'rope'),
        coffee: tex(paintCoffee(), 'coffee'),
        banana: tex(paintBananaLeaf(), 'banana'),
        fern: tex(paintFern(), 'fern'),
        vine: tex(paintVine(), 'vine'),
        beard: tex(paintBeard(), 'beard'),
        pennant: tex(paintPennant(), 'pennant'),
        lupe: tex(paintLupe(), 'lupe'),
        fur: tex(paintFur(), 'fur'),
        skyNight: tex(paintSky(false), 'sky-night'),
        skyDawn: tex(paintSky(true), 'sky-dawn'),
        firefly: tex(paintFireflyIcon(), 'firefly'),
        heart: tex(paintHeart(), 'heart'),
        spot: tex(paintSpot(32, 2), 'spot'),
        vignette: tex(paintVignette(SW / 2, SH / 2), 'vignette-' + SH),
    };

    // ---------- light and air
    const fog = useFog({ color: '#0b1220', near: 8, far: q.far, height: { top: -2, bottom: -26 } });
    const ambient = useAmbientLight({ color: '#4a5a88', ground: '#2a3024', intensity: 0.8 });
    const moonAz = MOON_AT * TAU;
    const moonEl = Math.atan((SKY_HORIZON - MOON_ROW) / FOCAL);
    const moon = useDirectionalLight({
        color: '#a8bce8', intensity: 0.7, ambient: 0.15, castShadow: q.shadows, shadowArea: q.shadowArea, shadowDistance: 40, shadowStrength: 0.7,
        transform: { rotationY: Math.PI - moonAz, rotationX: -moonEl },
    });
    // Lupe's candil: warm, flickering, carried in her hand
    const candil = usePointLight({ color: '#ffb35a', intensity: 1.6, range: 9, ambient: 0 });
    // a pool of lamps, moved to the nearest lanterns, street lamps and lit windows
    /** Lights in the pool: máxima lights 7 of them, EXPERIMENTAL all 14. */
    const LAMPS = 14;
    const lampPool: TPointLight[] = Array.from({ length: LAMPS }, () => usePointLight({ color: '#ffb45a', intensity: 0, range: 8, ambient: 0 }));
    // the White Cadejo's own glow
    const roadLight = usePointLight({ color: '#c8d6ff', intensity: 1.3, range: 15, ambient: 0 });
    const ghostLight = usePointLight({ color: '#bfe0ff', intensity: 0, range: 6, ambient: 0 });
    // the Black Cadejo's ember glow, red on the road round it
    const emberLight = usePointLight({ color: '#ff3a14', intensity: 0, range: 4.5, ambient: 0 });

    // ---------- materials
    const pp = q.perPixel;
    const M = (o: Record<string, unknown>) => mat({ shader: 'mesh3d', ...o });
    const dirtMat = M({ texture: T.dirt, normalMap: { texture: T.dirtN, strength: 1 }, perPixel: pp });
    const flagMat = M({ texture: T.flag, normalMap: { texture: T.flagN, strength: 1 }, perPixel: pp, specular: '#2a3a30', shininess: 14 });
    const plankMat = M({ texture: T.plank, normalMap: { texture: T.plankN, strength: 1 }, perPixel: pp });
    const railMat = M({ texture: T.rail, normalMap: { texture: T.railN, strength: 1 }, perPixel: pp, specular: '#605850', shininess: 30 });
    const rockMat = M({ texture: T.rock, normalMap: { texture: T.rockN, strength: 1 }, emissiveTexture: T.rockGlow, emissive: '#ffffff', perPixel: pp, specular: '#3a3028', shininess: 10 });
    const mossRockMat = M({ texture: T.riser, normalMap: { texture: T.riserN, strength: 1 }, perPixel: pp, tint: '#9aa890' });
    const cobbleMat = M({ texture: T.cobble, normalMap: { texture: T.cobbleN, strength: 1 }, perPixel: pp, specular: '#484038', shininess: 20 });
    const riserMat = M({ texture: T.riser, normalMap: { texture: T.riserN, strength: 1 }, perPixel: pp });
    const adobeMat = M({ texture: T.adobe, normalMap: { texture: T.adobeN, strength: 0.8 }, perPixel: pp });
    const roofMat = M({ texture: T.roof, normalMap: { texture: T.roofN, strength: 1 }, perPixel: pp });
    const facadeMats = [M({ texture: T.facade0, emissiveTexture: T.facade0G, emissive: '#ffffff', cull: 'none' }), M({ texture: T.facade1, emissiveTexture: T.facade1G, emissive: '#ffffff', cull: 'none' })];
    const grassTileMat = M({ texture: T.grass });
    const grassCoolMat = M({ texture: T.grassCool });
    const soilMat = M({ texture: T.soil });
    const forestMat = M({ texture: T.forest });
    const pavingMat = M({ texture: T.paving, tint: '#a8988a' });
    const barkMat = M({ texture: T.bark });
    const paleBarkMat = M({ texture: T.barkPale });
    const timberMat = M({ texture: T.timber });
    const burlapMat = M({ texture: T.burlap });
    const ropeMat = M({ texture: T.rope });
    const plainMat = M({ tint: '#ffffff' });
    const metalMat = M({ tint: '#ffffff', specular: '#a0a8b0', shininess: 40, perPixel: pp });
    const perPixelMats = [dirtMat, flagMat, plankMat, railMat, rockMat, mossRockMat, cobbleMat, riserMat, adobeMat, roofMat, metalMat];

    // plants: cut-out leaves that sway, more at their tips (their corners move in the shader)
    const localY = composerSub(composerY(composerVertexPosition()), composerY(composerInstanceOrigin()));
    const swayed = (speed: number, amount: number) => {
        const s = composerSin(composerAdd(composerMul(composerTime(), speed), composerAdd(composerMul(composerX(composerInstanceOrigin()), 0.8), composerMul(composerZ(composerInstanceOrigin()), 0.5))));
        return compileShader({
            shader: 'mesh3d',
            position: composerAdd(composerVertexPosition(), composerMul(composerVec3(composerMul(s, amount), 0, composerMul(s, amount * 0.7)), composerSaturate(localY))),
        });
    };
    const leafMat = (texture: unknown, speed: number, amount: number, tint = '#ffffff') => mat({ texture, alphaCutoff: 0.5, cull: 'none', tint, ...swayed(speed, amount) });
    const coffeeMat = leafMat(T.coffee, 1.7, 0.05);
    const canopyMat = leafMat(T.coffee, 1.2, 0.08, '#8aa080');
    const bananaMat = leafMat(T.banana, 1.3, 0.12);
    const fernMat = leafMat(T.fern, 1.9, 0.07);
    const vineMat = leafMat(T.vine, 0.9, 0.18);
    const beardMat = leafMat(T.beard, 0.8, 0.1);
    const pennantMat = leafMat(T.pennant, 3.1, 0.06);
    const tuftMat = mat({ tint: '#ffffff', cull: 'none', ...swayed(2.3, 0.08) });
    // things that give light: flames, fireflies, glass, glowing fungi, sparks (added, not lit)
    const glowMat = M({ blend: 'additive', lighting: unlitLighting() });
    const haloMat = mat({ texture: T.spot, blend: 'additive', lighting: unlitLighting(), cull: 'none', depthWrite: false });
    // the holes in the road: the dark of the drop, not lit
    const pitMat = M({ lighting: unlitLighting(), tint: '#ffffff' });
    // the river down in the gorge: moving foam on dark water
    const wp = composerWorldPos();
    const flowN = composerFbm(composerAdd(composerMul(composerSwizzle(wp, 'xz'), composerVec2(0.08, 0.25)), composerVec2(0, composerMul(composerTime(), -0.6))), 4);
    const foam = composerSmoothstep(0.55, 0.8, flowN);
    const waterMat = mat({
        tint: '#ffffff',
        ...compileShader({ shader: 'mesh3d', color: composerVec4(composerMix(composerVec3(0.02, 0.06, 0.09), composerVec3(0.45, 0.6, 0.7), foam), 1) }),
    });
    // the waterfalls: a curtain of falling streaks
    const fallN = composerFbm(composerVec2(composerMul(composerAdd(composerX(wp), composerZ(wp)), 1.6), composerAdd(composerMul(composerY(wp), 0.35), composerMul(composerTime(), 2.4))), 3);
    const fallMat = mat({
        tint: '#ffffff', blend: 'additive', cull: 'none', depthWrite: false,
        ...compileShader({ shader: 'mesh3d', color: composerVec4(composerMul(composerVec3(0.55, 0.7, 0.8), composerSmoothstep(0.35, 0.75, fallN)), 1) }),
    });
    // Lupe and the cadejos: lit by the candil and the moon, with a cold rim of moonlight
    const rim = composerMul(composerFresnel(2.5), 0.55);
    const charColor = (rimColor: [number, number, number]) =>
        composerVec4(composerAdd(composerAdd(composerMul(composerSwizzle(composerSurface(), 'rgb'), composerLight()), composerEmissive()), composerMul(composerVec3(...rimColor), rim)), 1);
    const lupeMat = mat({ texture: T.lupe, ...compileShader({ shader: 'mesh3d', color: charColor([0.35, 0.45, 0.7]) }) });
    const furMat = mat({ texture: T.fur, ...compileShader({ shader: 'mesh3d', color: charColor([0.5, 0.15, 0.12]) }) });

    // ---------- shapes
    const cube = useCubeGeometry({ width: 1, height: 1, depth: 1, key: 'cj-unit' });
    const tile = usePlaneGeometry({ width: CELL, depth: CELL, widthSegments: 4, depthSegments: 4, key: 'cj-tile' });
    const cyl = (r: number, h: number, seg: number, key: string) => useCylinderGeometry({ radius: r, height: h, segments: seg, key: 'cj-' + key });
    const cone = (r: number, h: number, seg: number, key: string) => useConeGeometry({ radius: r, height: h, segments: seg, key: 'cj-' + key });
    const ball = useSphereGeometry({ radius: 0.5, segments: 7, rings: 5, key: 'cj-ball' });
    const quadV = usePlaneGeometry({ width: 1, depth: 1, key: 'cj-quad' });
    /** A standing quad, 1 x 1, its foot at the origin (for leaves). */
    const stand = mergeGeometries([{ geometry: quadV, rotationX: Math.PI / 2, y: 0.5 }]);
    const crossed = (n: number, key: string) => mergeGeometries(Array.from({ length: n }, (_, i) => ({ geometry: stand, rotationY: (i * Math.PI) / n }))) as TGeometry & { k?: string };
    void crossed;
    // a coffee bush: four cut-out cards round, one on top
    const bushGeo = mergeGeometries([
        ...[0, 1, 2, 3].map((i) => ({ geometry: stand, rotationY: (i * Math.PI) / 4, scaleX: 1.3, scaleY: 1.4 })),
        { geometry: quadV, y: 1.1, scale: 1.1 },
        { geometry: quadV, y: 0.7, scale: 1.25, rotationY: 0.6 },
    ]);
    // a banana plant's leaves: long cards arching out from the top of the stem
    const bananaGeo = mergeGeometries(
        Array.from({ length: 7 }, (_, i) => ({ geometry: stand, rotationY: (i / 7) * TAU, rotationX: -0.75 - (i % 2) * 0.25, scaleX: 0.7, scaleY: 2.2, y: 2.1, z: 0 })),
    );
    const fernGeo = mergeGeometries(Array.from({ length: 6 }, (_, i) => ({ geometry: stand, rotationY: (i / 6) * TAU, rotationX: -0.55, scaleX: 0.55, scaleY: 1.1 })));
    const tuftGeo = mergeGeometries(
        Array.from({ length: 9 }, (_, i) => ({ geometry: cone(0.03, 0.35, 3, 'blade'), x: Math.cos(i * 2.4) * 0.25 * ((i % 3) / 3 + 0.3), z: Math.sin(i * 2.4) * 0.25 * ((i % 3) / 3 + 0.3), y: 0.15, rotation: (i % 2 ? 1 : -1) * 0.2, scaleY: 0.7 + (i % 4) * 0.2, tint: ['#3c5a26', '#4a6a2e', '#2c4a1e', '#5a7a34'][i % 4] })),
    );
    const mushGeo = mergeGeometries([0, 1, 2, 3, 4].map((i) => ({ geometry: cone(0.07, 0.06, 6, 'mcap'), x: Math.cos(i * 1.3) * 0.18, z: Math.sin(i * 1.7) * 0.15, y: 0.08 + (i % 3) * 0.03, scale: 0.7 + (i % 2) * 0.5 })));
    // trees: a trunk, three branches; the canopy is leafy blocks round the top
    const trunkGeo = mergeGeometries([
        { geometry: cyl(0.5, 1, 8, 'trunk'), y: 0.5 },
        { geometry: cyl(0.2, 1, 6, 'branch'), y: 0.82, x: 0.35, rotation: -0.9, scaleY: 0.5 },
        { geometry: cyl(0.2, 1, 6, 'branch'), y: 0.78, x: -0.3, rotation: 0.8, scaleY: 0.45, rotationY: 0.6 },
    ]);
    // the cloud forest's giants: a pale trunk on buttress roots
    const giantGeo = mergeGeometries([
        { geometry: cyl(0.5, 1, 9, 'giant'), y: 0.5 },
        ...[0, 1, 2, 3].map((i) => ({ geometry: cube, y: 0.06, rotationY: (i * Math.PI) / 2 + 0.4, x: Math.cos((i * Math.PI) / 2 + 0.4) * 0.55, z: -Math.sin((i * Math.PI) / 2 + 0.4) * 0.55, scaleX: 0.9, scaleY: 0.16, scaleZ: 0.12, rotation: 0.5 })),
    ]);
    const leafBlock = useCubeGeometry({ width: 1.6, height: 1.1, depth: 1.6, key: 'cj-leafblock' });
    const vineGeo = stand;
    // the hanging bridge: a post, and the ropes along at hand height
    const postGeo = mergeGeometries([{ geometry: useCubeGeometry({ width: 0.16, height: 1.4, depth: 0.16, key: 'cj-post' }), y: 0.5 }]);
    const ropeGeo = useCubeGeometry({ width: 0.05, height: 0.05, depth: 1, key: 'cj-rope' });
    // the mine's frames: two posts and a beam
    const frameGeo = mergeGeometries([
        { geometry: useCubeGeometry({ width: 0.24, height: 3.4, depth: 0.24, key: 'cj-fpost' }), x: -2.05, y: 1.7 },
        { geometry: useCubeGeometry({ width: 0.24, height: 3.4, depth: 0.24, key: 'cj-fpost' }), x: 2.05, y: 1.7 },
        { geometry: useCubeGeometry({ width: 4.5, height: 0.28, depth: 0.28, key: 'cj-fbeam' }), y: 3.45 },
        { geometry: useCubeGeometry({ width: 0.9, height: 0.16, depth: 0.16, key: 'cj-fbrace' }), x: -1.75, y: 3.1, rotation: 0.7 },
        { geometry: useCubeGeometry({ width: 0.9, height: 0.16, depth: 0.16, key: 'cj-fbrace' }), x: 1.75, y: 3.1, rotation: -0.7 },
    ]);
    const lampGlassGeo = useCubeGeometry({ width: 0.16, height: 0.22, depth: 0.16, key: 'cj-lampglass' });
    // a street lamp: an iron pole with an arm
    const streetLampGeo = mergeGeometries([
        { geometry: cyl(0.06, 3.8, 6, 'pole'), y: 1.9 },
        { geometry: useCubeGeometry({ width: 0.06, height: 0.06, depth: 0.7, key: 'cj-arm' }), y: 3.7, z: -0.3 },
        { geometry: cone(0.22, 0.2, 4, 'lampcap'), y: 3.62, z: -0.62, rotationY: Math.PI / 4 },
    ]);
    // a string of paper pennants across the street, sagging, every colour
    const PENN = ['#e8384a', '#f0c020', '#3aa0d8', '#46b04a', '#f07ab0', '#ffffff', '#ff8a2a'];
    const pennantGeo = mergeGeometries(
        Array.from({ length: 22 }, (_, i) => {
            const u = i / 21;
            const x = -6 + u * 12;
            const sag = Math.sin(u * Math.PI) * 0.7;
            return { geometry: stand, x, y: -sag - 0.42, z: 0, scaleX: 0.36, scaleY: 0.42, tint: PENN[i % PENN.length], rotationX: 0 };
        }).concat([{ geometry: useCubeGeometry({ width: 12, height: 0.02, depth: 0.02, key: 'cj-pstring' }), x: 0, y: -0.35, z: 0, scaleX: 1, scaleY: 1, tint: '#2a2a2a', rotationX: 0 }]),
    );
    // houses: a box of adobe, a roof of two slopes, an eave
    const roofGeo = mergeGeometries([
        { geometry: cube, x: -1.1, y: 0.42, rotation: 0.42, scaleX: 2.6, scaleY: 0.12, scaleZ: 4.4 },
        { geometry: cube, x: 1.1, y: 0.42, rotation: -0.42, scaleX: 2.6, scaleY: 0.12, scaleZ: 4.4 },
    ]);
    const facadeGeo = mergeGeometries([{ geometry: quadV, rotationX: Math.PI / 2, y: 0.5 }]);

    // ---------- Lupe's parts
    const U = LUPE_UV;
    const LA = LUPE_ATLAS;
    const torsoGeo = facing(loftGeometry(rings([[0, 0.12, 0.085], [0.08, 0.125, 0.09], [0.2, 0.135, 0.1, 0, 0.012], [0.3, 0.15, 0.095], [0.36, 0.15, 0.085], [0.4, 0.07, 0.06], [0.44, 0.045, 0.045]]), U.blouseFront, U.blouseBack, U.skin, LA, 6, 2.4));
    const skirtGeo = facing(loftGeometry(rings([[-0.42, 0.27, 0.24], [-0.32, 0.235, 0.205], [-0.18, 0.185, 0.155], [-0.05, 0.14, 0.11], [0.03, 0.125, 0.09]]), U.skirtFront, U.skirtBack, U.dark, LA, 7, 2.2));
    const headGeo = facing(loftGeometry(rings([[0, 0.045, 0.045], [0.03, 0.07, 0.075, 0, 0.01], [0.07, 0.1, 0.105, 0, 0.015], [0.12, 0.112, 0.115, 0, 0.01], [0.18, 0.118, 0.118], [0.23, 0.11, 0.11], [0.27, 0.085, 0.085], [0.3, 0.04, 0.04]]), U.face, U.hairBack, U.hairTop, LA, 7, 2.3));
    const braidGeo = mergeGeometries([
        { geometry: loftGeometry(rings([[-0.3, 0.014, 0.014], [-0.27, 0.026, 0.026], [-0.2, 0.03, 0.03], [-0.1, 0.032, 0.032], [0, 0.032, 0.032]]), U.braid, U.braid, U.dark, LA, 4, 2) },
        { geometry: boxGeometry(0.07, 0.04, 0.03, allFaces(U.ribbon), LA), y: -0.3 },
    ]);
    const upperArmGeo = loftGeometry(rings([[-0.22, 0.032, 0.032], [-0.11, 0.042, 0.042], [-0.02, 0.055, 0.05], [0.02, 0.04, 0.04]]), U.sleeve, U.sleeve, U.dark, LA, 5, 2.2);
    const forearmGeo = loftGeometry(rings([[-0.24, 0.014, 0.012, 0, -0.008], [-0.21, 0.032, 0.022], [-0.17, 0.028, 0.024], [-0.09, 0.03, 0.03], [0, 0.034, 0.034]]), U.skin, U.skin, U.skin, LA, 5, 2.2);
    const thighGeo = loftGeometry(rings([[-0.36, 0.045, 0.045], [-0.2, 0.055, 0.058], [-0.05, 0.068, 0.068], [0.02, 0.05, 0.05]]), U.leg, U.leg, U.dark, LA, 5, 2.2);
    const shinGeo = mergeGeometries([
        { geometry: loftGeometry(rings([[-0.36, 0.034, 0.034], [-0.28, 0.034, 0.038], [-0.14, 0.042, 0.045], [0, 0.045, 0.045]]), U.leg, U.leg, U.dark, LA, 5, 2.2) },
        { geometry: boxGeometry(0.075, 0.04, 0.17, allFaces(U.sandal), LA), y: -0.38, z: -0.045 },
    ]);
    const lanternGeo = mergeGeometries([
        { geometry: boxGeometry(0.12, 0.03, 0.12, allFaces(U.dark), LA), y: -0.06 },
        { geometry: boxGeometry(0.13, 0.03, 0.13, allFaces(U.dark), LA), y: -0.25 },
        { geometry: boxGeometry(0.012, 0.18, 0.012, allFaces(U.dark), LA), y: -0.16, x: 0.055, z: 0.055 },
        { geometry: boxGeometry(0.012, 0.18, 0.012, allFaces(U.dark), LA), y: -0.16, x: -0.055, z: 0.055 },
        { geometry: boxGeometry(0.012, 0.18, 0.012, allFaces(U.dark), LA), y: -0.16, x: 0.055, z: -0.055 },
        { geometry: boxGeometry(0.012, 0.18, 0.012, allFaces(U.dark), LA), y: -0.16, x: -0.055, z: -0.055 },
        { geometry: boxGeometry(0.01, 0.06, 0.01, allFaces(U.dark), LA), y: -0.02 },
    ]);
    const part = (geometry: TGeometry, material: unknown, capacity = 1) => createMeshInstances({ geometry, material, capacity, boundsMargin: 0.4, alwaysDrawn: true } as Parameters<typeof createMeshInstances>[0]);
    const lupe = {
        torso: part(torsoGeo, lupeMat),
        skirt: part(skirtGeo, lupeMat),
        head: part(headGeo, lupeMat),
        braid: part(braidGeo, lupeMat, 2),
        arm: part(upperArmGeo, lupeMat, 2),
        fore: part(forearmGeo, lupeMat, 2),
        thigh: part(thighGeo, lupeMat, 2),
        shin: part(shinGeo, lupeMat, 2),
        lantern: part(lanternGeo, lupeMat),
        flame: createMeshInstances({ geometry: useCubeGeometry({ width: 0.08, height: 0.13, depth: 0.08, key: 'cj-flame' }), material: glowMat, capacity: 1, alwaysDrawn: true, castShadow: false }),
    };

    // ---------- the cadejos' parts (two of each: the black one and the white one)
    const FA = 32;
    const FUR: TUv = [0, 0, 32, 27];
    const HOOF: TUv = [0, 28, 32, 32];
    const dogBodyGeo = mergeGeometries([
        { geometry: loftGeometry(rings([[0, 0.12, 0.13], [0.1, 0.17, 0.2], [0.32, 0.19, 0.23], [0.58, 0.2, 0.27], [0.8, 0.21, 0.3], [0.95, 0.16, 0.24], [1.04, 0.09, 0.14]]), FUR, FUR, FUR, FA, 6, 2.1), rotationX: -Math.PI / 2 },
        // the shaggy ridge along the back
        ...[0.2, 0.42, 0.64, 0.86].map((t, i) => ({ geometry: cone(0.07, 0.2, 4, 'mane'), y: 0.26 + (i > 1 ? 0.04 : 0), z: -t, rotationX: -0.9, scale: 1 + i * 0.15 })),
    ]);
    const dogHeadGeo = mergeGeometries([
        { geometry: loftGeometry(rings([[0, 0.12, 0.14], [0.12, 0.14, 0.15], [0.22, 0.12, 0.12, 0, -0.01], [0.32, 0.07, 0.075, 0, -0.03], [0.44, 0.055, 0.055, 0, -0.04], [0.48, 0.03, 0.035, 0, -0.04]]), FUR, FUR, HOOF, FA, 6, 2.2), rotationX: -Math.PI / 2 },
        { geometry: cone(0.06, 0.17, 4, 'ear'), x: 0.08, y: 0.17, z: -0.1, rotation: -0.25 },
        { geometry: cone(0.06, 0.17, 4, 'ear'), x: -0.08, y: 0.17, z: -0.1, rotation: 0.25 },
        // horns: the legend's cadejo has the hooves and horns of a goat
        { geometry: cone(0.025, 0.16, 4, 'horn'), x: 0.06, y: 0.16, z: -0.2, rotationX: -0.7, rotation: -0.3, tint: '#3a3430' },
        { geometry: cone(0.025, 0.16, 4, 'horn'), x: -0.06, y: 0.16, z: -0.2, rotationX: -0.7, rotation: 0.3, tint: '#3a3430' },
    ]);
    const dogThighGeo = loftGeometry(rings([[-0.3, 0.045, 0.05], [-0.18, 0.07, 0.08], [-0.05, 0.09, 0.1], [0.04, 0.07, 0.08]]), FUR, FUR, FUR, FA, 5, 2.2);
    const dogShinGeo = loftGeometry(rings([[-0.34, 0.035, 0.045, 0, -0.01], [-0.3, 0.035, 0.04], [-0.26, 0.028, 0.03], [-0.1, 0.035, 0.035], [0, 0.045, 0.045]]), HOOF, FUR, HOOF, FA, 5, 2.2);
    const dogTailGeo = loftGeometry(rings([[0, 0.045, 0.045], [0.18, 0.04, 0.04], [0.38, 0.03, 0.03], [0.5, 0.05, 0.05], [0.56, 0.01, 0.01]]), FUR, FUR, FUR, FA, 5, 2);
    const dog = {
        body: part(dogBodyGeo, furMat, 2),
        head: part(dogHeadGeo, furMat, 2),
        thigh: part(dogThighGeo, furMat, 8),
        shin: part(dogShinGeo, furMat, 8),
        tail: part(dogTailGeo, furMat, 2),
        eyes: createMeshInstances({ geometry: useCubeGeometry({ width: 0.04, height: 0.03, depth: 0.02, key: 'cj-eye' }), material: glowMat, capacity: 4, alwaysDrawn: true, castShadow: false }),
        chain: createMeshInstances({ geometry: useCubeGeometry({ width: 0.035, height: 0.035, depth: 0.12, key: 'cj-link' }), material: metalMat, capacity: 14, alwaysDrawn: true, castShadow: false }),
    };

    // ---------- the world's models: one group per shape and surface, refilled when the road grows
    // A group that casts shadows comes in two: `g` casts and `far` doesn't. The moon's shadow map
    // only covers SHADOW_AREA metres in front of the camera, but the engine sends a group to it
    // whole as soon as any of it is inside, and these groups span the whole road laid (well over
    // 100 m): most of what went into the map fell outside it. So the pieces near Lupe live in `g`
    // and the rest in `far`, and a few are moved each frame as she runs (see sweepShadows). Both
    // draw the same, so the picture doesn't change; only the shadow pass draws less.
    type TPiece = { x: number; y: number; z: number; rotY: number; sx: number; sy: number; sz: number; tint: string | null; rotX: number; rotZ: number; near: boolean; slot: number };
    type TG = { g: TMeshInstances; n: number; far: TMeshInstances | null; pieces: TPiece[]; nearSlots: TPiece[]; farSlots: TPiece[]; cursor: number; reach: number };
    const groups: TG[] = [];
    /** `reach`: how far outside the shadow square a tall model still shades into it, in metres. */
    const G = (geometry: TGeometry, material: unknown, capacity: number, castShadow = true, reach = 0): TG => {
        // room for EXPERIMENTAL's doubled plants (veg 2)
        const room = capacity * 2;
        const make = (cast: boolean) => createMeshInstances({ geometry, material, capacity: room, castShadow: cast, boundsMargin: 1 } as Parameters<typeof createMeshInstances>[0]);
        const r: TG = { g: make(castShadow), n: 0, far: castShadow ? make(false) : null, pieces: [], nearSlots: [], farSlots: [], cursor: 0, reach };
        groups.push(r);
        return r;
    };
    const W = {
        dirt: G(tile, dirtMat, 120, false),
        flag: G(tile, flagMat, 120, false),
        rail: G(tile, railMat, 120, false),
        cobble: G(tile, cobbleMat, 120, false),
        grass: G(tile, grassTileMat, 400, false),
        grassCool: G(tile, grassCoolMat, 400, false),
        soil: G(tile, soilMat, 900, false),
        forest: G(tile, forestMat, 900, false),
        paving: G(cube, pavingMat, 300, false),
        riser: G(cube, riserMat, 1200, false),
        rockBox: G(cube, rockMat, 700),
        mossRock: G(cube, mossRockMat, 500),
        plank: G(cube, plankMat, 160),
        post: G(postGeo, timberMat, 200, true, 3),
        rope: G(ropeGeo, ropeMat, 400, false),
        frame: G(frameGeo, timberMat, 80, true, 3),
        lampGlass: G(lampGlassGeo, glowMat, 120, false),
        streetLamp: G(streetLampGeo, metalMat, 80, true, 4),
        bush: G(bushGeo, coffeeMat, 4200),
        banana: G(bananaGeo, bananaMat, 300, true, 4),
        bananaStem: G(cyl(0.12, 1, 6, 'bstem'), barkMat, 300, true, 4),
        trunk: G(trunkGeo, barkMat, 200, true, 14),
        canopy: G(leafBlock, canopyMat, 2600, true, 14),
        giant: G(giantGeo, paleBarkMat, 220, true, 18),
        vine: G(vineGeo, vineMat, 900, false),
        beard: G(stand, beardMat, 600, false),
        fern: G(fernGeo, fernMat, 2400, false),
        tuft: G(tuftGeo, tuftMat, 2400, false),
        mush: G(mushGeo, glowMat, 300, false),
        stone: G(ball, mossRockMat, 900),
        house: G(cube, adobeMat, 160, true, 6),
        roof: G(roofGeo, roofMat, 160, true, 8),
        facade0: G(facadeGeo, facadeMats[0], 160, false),
        facade1: G(facadeGeo, facadeMats[1], 160, false),
        pennant: G(pennantGeo, pennantMat, 60, false),
        fence: G(cube, timberMat, 500),
        river: G(usePlaneGeometry({ width: 1, depth: 1, key: 'cj-river' }), waterMat, 80, false),
        fall: G(stand, fallMat, 40, false),
    };
    // obstacles: their own models
    const logGeo = mergeGeometries([{ geometry: cyl(0.32, 4.4, 9, 'log'), rotation: Math.PI / 2, y: 0.3 }, ...[-1.6, 0.4, 1.7].map((x) => ({ geometry: cyl(0.08, 0.5, 5, 'twig'), x, y: 0.55, rotation: 0.5 + x * 0.1 }))]);
    const highLogGeo = mergeGeometries([
        { geometry: cyl(0.26, 4.8, 9, 'hlog'), rotation: Math.PI / 2 + 0.05, y: 1.32 },
        { geometry: cyl(0.3, 1.5, 8, 'hstump'), x: -2.25, y: 0.75 },
        { geometry: cyl(0.3, 1.5, 8, 'hstump'), x: 2.25, y: 0.75 },
    ]);
    const highBarGeo = mergeGeometries([
        { geometry: useCubeGeometry({ width: 0.2, height: 1.6, depth: 0.2, key: 'cj-hpost' }), x: -2.15, y: 0.8 },
        { geometry: useCubeGeometry({ width: 0.2, height: 1.6, depth: 0.2, key: 'cj-hpost' }), x: 2.15, y: 0.8 },
        { geometry: useCubeGeometry({ width: 4.6, height: 0.22, depth: 0.18, key: 'cj-hbar' }), y: 1.32 },
        { geometry: useCubeGeometry({ width: 4.6, height: 0.12, depth: 0.14, key: 'cj-hbar2' }), y: 1.62 },
    ]);
    const sacksGeo = mergeGeometries([
        { geometry: ball, x: -0.3, y: 0.22, scaleX: 0.62, scaleY: 0.45, scaleZ: 0.85 },
        { geometry: ball, x: 0.3, y: 0.22, scaleX: 0.62, scaleY: 0.45, scaleZ: 0.85 },
        { geometry: ball, x: 0, y: 0.52, scaleX: 0.6, scaleY: 0.4, scaleZ: 0.8, rotationY: 0.3 },
    ]);
    const rootsGeo = mergeGeometries([-1.4, 0, 1.4].map((x, i) => ({ geometry: cyl(0.14, 1.9, 6, 'root'), x, y: 0.2, rotation: Math.PI / 2 + (i - 1) * 0.25, rotationY: (i - 1) * 0.3, scaleX: 1.4 })));
    const rockPileGeo = mergeGeometries([
        { geometry: ball, x: -0.25, y: 0.2, scale: 0.55 },
        { geometry: ball, x: 0.28, y: 0.18, scale: 0.5 },
        { geometry: ball, x: 0, y: 0.45, scale: 0.42 },
    ]);
    const barrierGeo = mergeGeometries([
        { geometry: useCubeGeometry({ width: 0.14, height: 0.7, depth: 0.14, key: 'cj-bpost' }), x: -1.9, y: 0.35 },
        { geometry: useCubeGeometry({ width: 0.14, height: 0.7, depth: 0.14, key: 'cj-bpost' }), x: 1.9, y: 0.35 },
        ...[-1.5, -0.5, 0.5, 1.5].map((x, i) => ({ geometry: useCubeGeometry({ width: 1, height: 0.26, depth: 0.08, key: 'cj-bplank' }), x, y: 0.5, tint: i % 2 ? '#d8c040' : '#2a2420' })),
    ]);
    const cartGeo = mergeGeometries([
        { geometry: cube, y: 0.85, scaleX: 1.15, scaleY: 0.5, scaleZ: 1.7 },
        { geometry: cube, y: 1.25, x: -0.55, scaleX: 0.06, scaleY: 0.5, scaleZ: 1.7 },
        { geometry: cube, y: 1.25, x: 0.55, scaleX: 0.06, scaleY: 0.5, scaleZ: 1.7 },
        { geometry: cyl(0.48, 0.1, 10, 'wheel'), x: -0.65, y: 0.48, rotation: Math.PI / 2, tint: '#6a5038' },
        { geometry: cyl(0.48, 0.1, 10, 'wheel'), x: 0.65, y: 0.48, rotation: Math.PI / 2, tint: '#6a5038' },
        { geometry: cube, y: 0.6, z: -1.3, scaleX: 0.08, scaleY: 0.08, scaleZ: 1.2, tint: '#8a6a48' },
        // the load: sacks of coffee
        { geometry: ball, y: 1.35, z: 0.3, scaleX: 0.9, scaleY: 0.5, scaleZ: 0.8, tint: '#b8a070' },
        { geometry: ball, y: 1.35, z: -0.4, scaleX: 0.9, scaleY: 0.5, scaleZ: 0.8, tint: '#a89060' },
    ]);
    const minecartGeo = mergeGeometries([
        { geometry: cube, y: 0.75, scaleX: 1.1, scaleY: 0.8, scaleZ: 1.5, tint: '#5a5048' },
        { geometry: cube, y: 1.16, scaleX: 1.16, scaleY: 0.06, scaleZ: 1.56, tint: '#3a3430' },
        ...[-0.45, 0.45].flatMap((x) => [-0.5, 0.5].map((z) => ({ geometry: cyl(0.2, 0.08, 8, 'mwheel'), x: x * 1.15, y: 0.22, z, rotation: Math.PI / 2, tint: '#2a2624' }))),
        { geometry: ball, y: 1.2, scaleX: 0.9, scaleY: 0.35, scaleZ: 1.2, tint: '#3a3028' },
    ]);
    const barrelsGeo = mergeGeometries([
        { geometry: cyl(0.32, 0.9, 10, 'barrel'), x: -0.28, y: 0.45 },
        { geometry: cyl(0.32, 0.9, 10, 'barrel'), x: 0.3, y: 0.45, z: 0.1 },
        { geometry: cyl(0.32, 0.9, 10, 'barrel'), x: 0, y: 0.45, z: -0.45 },
        { geometry: cyl(0.33, 0.05, 10, 'hoop'), x: -0.28, y: 0.25, tint: '#2a2622' },
        { geometry: cyl(0.33, 0.05, 10, 'hoop'), x: 0.3, y: 0.65, z: 0.1, tint: '#2a2622' },
    ]);
    const stallGeo = mergeGeometries([
        { geometry: cube, y: 0.6, scaleX: 1.1, scaleY: 0.7, scaleZ: 1.3, tint: '#3a8ac8' },
        { geometry: cube, y: 0.98, scaleX: 1.14, scaleY: 0.06, scaleZ: 1.34, tint: '#e8e0d0' },
        { geometry: cyl(0.03, 1.3, 5, 'upole'), y: 1.6 },
        { geometry: cone(0.95, 0.4, 8, 'umbrella'), y: 2.3, tint: '#e83a4a' },
        { geometry: cyl(0.25, 0.08, 10, 'swheel'), x: -0.58, y: 0.25, rotation: Math.PI / 2, tint: '#2a2622' },
        { geometry: cyl(0.25, 0.08, 10, 'swheel'), x: 0.58, y: 0.25, rotation: Math.PI / 2, tint: '#2a2622' },
        ...[0, 1, 2].map((i) => ({ geometry: cyl(0.06, 0.18, 6, 'jar'), x: -0.35 + i * 0.35, y: 1.1, tint: ['#ff5a7a', '#ffd040', '#5ae0a0'][i] })),
    ]);
    const ropeHighGeo = mergeGeometries([
        { geometry: useCubeGeometry({ width: 4.8, height: 0.06, depth: 0.06, key: 'cj-hrope' }), y: 1.32 },
        ...[-1.2, 0, 1.2].map((x, i) => ({ geometry: cube, x, y: 1.05, scaleX: 0.5, scaleY: 0.5, scaleZ: 0.02, tint: ['#c83a2a', '#e8c040', '#3a7ac8'][i] })),
    ]);
    const pitGeo = usePlaneGeometry({ width: 1, depth: 1, key: 'cj-pit' });
    const O = {
        log: G(logGeo, barkMat, 30),
        highLog: G(highLogGeo, barkMat, 30),
        highBar: G(highBarGeo, timberMat, 30),
        sacks: G(sacksGeo, burlapMat, 60),
        roots: G(rootsGeo, barkMat, 30),
        rockPile: G(rockPileGeo, rockMat, 60),
        barrier: G(barrierGeo, timberMat, 30),
        cart: G(cartGeo, timberMat, 40),
        boulder: G(ball, mossRockMat, 60),
        minecart: G(minecartGeo, metalMat, 40),
        barrels: G(barrelsGeo, timberMat, 40),
        stall: G(stallGeo, plainMat, 40),
        ropeHigh: G(ropeHighGeo, ropeMat, 30),
        pit: G(pitGeo, pitMat, 40, false),
        pitLip: G(cube, timberMat, 80),
    };

    // ---------- fireflies, power-ups and particles (moved every frame)
    const flyCore = createMeshInstances({ geometry: useCubeGeometry({ width: 0.09, height: 0.09, depth: 0.09, key: 'cj-fly' }), material: glowMat, capacity: 400, alwaysDrawn: true, castShadow: false });
    const flyHalo = createMeshInstances({ geometry: mergeGeometries([{ geometry: quadV, rotationX: Math.PI / 2 }]), material: haloMat, capacity: 400, alwaysDrawn: true, castShadow: false });
    const powerCore = createMeshInstances({ geometry: useCubeGeometry({ width: 0.3, height: 0.3, depth: 0.3, key: 'cj-power' }), material: glowMat, capacity: 6, alwaysDrawn: true, castShadow: false });
    const MAXG = 600;
    const MAXS = 240;
    // room for twice the particles (EXPERIMENTAL); `cap` stays what particles 1 may use
    const glowP = createMeshInstances({ geometry: cube, material: glowMat, capacity: MAXG * 2, alwaysDrawn: true, castShadow: false });
    const solidP = createMeshInstances({ geometry: cube, tint: '#ffffff', capacity: MAXS * 2, alwaysDrawn: true, castShadow: false });
    type TPool = { x: Float32Array; y: Float32Array; z: Float32Array; vx: Float32Array; vy: Float32Array; vz: Float32Array; life: Float32Array; max: Float32Array; size: Float32Array; grow: Float32Array; r: Float32Array; g: Float32Array; b: Float32Array; grav: Float32Array; drag: Float32Array; spin: Float32Array; floor: Float32Array; stretch: Float32Array; n: number; cap: number };
    const pool = (cap: number, room = cap * 2): TPool => ({
        x: new Float32Array(room), y: new Float32Array(room), z: new Float32Array(room), vx: new Float32Array(room), vy: new Float32Array(room), vz: new Float32Array(room),
        life: new Float32Array(room), max: new Float32Array(room), size: new Float32Array(room), grow: new Float32Array(room), r: new Float32Array(room), g: new Float32Array(room), b: new Float32Array(room),
        grav: new Float32Array(room), drag: new Float32Array(room), spin: new Float32Array(room), floor: new Float32Array(room), stretch: new Float32Array(room), n: 0, cap,
    });
    const gp = pool(MAXG);
    const sp = pool(MAXS);
    const emit = (P: TPool, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, r: number, g: number, b: number, grav = 0, drag = 0, grow = 0, floor = 0, stretch = 0) => {
        if (P.n >= Math.floor(P.cap * q.particles)) return;
        const i = P.n++;
        P.x[i] = x; P.y[i] = y; P.z[i] = z; P.vx[i] = vx; P.vy[i] = vy; P.vz[i] = vz;
        P.life[i] = life; P.max[i] = life; P.size[i] = size; P.grow[i] = grow; P.r[i] = r; P.g[i] = g; P.b[i] = b; P.grav[i] = grav; P.drag[i] = drag; P.spin[i] = rnd() * TAU;
        P.floor[i] = floor; P.stretch[i] = stretch;
    };
    // fireflies drifting over the coffee and mist in the forest: always round the player
    const AMBIENT = 90;
    const amb = createMeshInstances({ geometry: cube, material: glowMat, capacity: AMBIENT * 2, alwaysDrawn: true, castShadow: false });
    const ambP = Array.from({ length: AMBIENT * 2 }, () => ({ x: range(-14, 14), y: range(0.3, 4), z: range(-14, 14), s: range(0.025, 0.05), w: rnd() * TAU, blink: rnd() * TAU }));

    // ---------- the bloom, the sky and the HUD
    const hud: {
        sky?: TSprite; skyDawn?: TSprite; view?: TSprite; vignette?: TSprite; flash?: TSprite; fade?: TSprite; flyIcon?: TSprite; powerBar?: TSprite; powerBack?: TSprite;
        dist?: TText; flies?: TText; score?: TText; place?: TText; banner?: TText; banner2?: TText; banner3?: TText; perf?: TText; perfBack?: TSprite; hint?: TText;
        box?: TSprite; boxEdge?: TSprite; who?: TText; say?: TText; next?: TText; title?: TText; title2?: TText; title3?: TText; menu?: TText[]; menuBack?: TSprite; powerName?: TText;
    } = {};
    let bloomFilter: { enabled: boolean } | null = null;
    useSpawn(() => {
        useScreenSpace();
        const f = useFilter({ effects: [bloom({ threshold: 0.6, intensity: 0.95, radius: 3 })] });
        f.add(useSelf());
        f.enabled = q.bloom;
        bloomFilter = f;
        hud.sky = createSprite({ texture: T.skyNight, anchor: { x: 0, y: 0 }, width: SW, height: SH, tile: true, transform: { x: SX, y: SY }, zIndex: 0 });
        hud.skyDawn = createSprite({ texture: T.skyDawn, anchor: { x: 0, y: 0 }, width: SW, height: SH, tile: true, transform: { x: SX, y: SY }, zIndex: 1, tint: 'rgba(255,255,255,0)' });
        hud.view = createSprite({ texture: view, anchor: { x: 0, y: 0 }, transform: { x: SX, y: SY, scaleX: 1 / q.scale, scaleY: 1 / q.scale }, smooth: q.scale > 1, zIndex: 2 });
    })();
    useSpawn(() => {
        useScreenSpace();
        const t = (text: string, x: number, y: number, tint = '#f2ecd8', size = 8, anchor = { x: 0, y: 0 }, thin = false) =>
            createText({ text, style: { fontSize: size }, anchor, transform: { x: SX + x, y: SY + y }, tint, zIndex: 20, ...(thin ? { font: 'nacatamalon:thin' } : {}) });
        hud.vignette = createSprite({ texture: T.vignette, anchor: { x: 0, y: 0 }, transform: { x: SX, y: SY, scaleX: 2, scaleY: 2 }, tint: 'rgba(0,0,0,0)', zIndex: 10 });
        hud.flash = createSprite({ width: SW, height: SH, anchor: { x: 0, y: 0 }, tint: 'rgba(255,255,255,0)', transform: { x: SX, y: SY }, zIndex: 11 });
        hud.dist = t('', 6, 4, '#f2ecd8', 16);
        hud.flyIcon = createSprite({ texture: T.firefly, anchor: { x: 0, y: 0 }, transform: { x: SX + 6, y: SY + 23 }, zIndex: 20 });
        hud.flies = t('', 18, 24, '#d8ff5a');
        hud.score = t('', SW - 6, 4, '#ffd27a', 8, { x: 1, y: 0 });
        hud.place = t('', SW - 6, 15, '#a8c0e0', 8, { x: 1, y: 0 }, true);
        hud.powerBack = createSprite({ width: 64, height: 5, anchor: { x: 0.5, y: 0 }, tint: '#10141c', transform: { x: SX + SW / 2, y: SY + SH - 12 }, zIndex: 20 });
        hud.powerBar = createSprite({ width: 62, height: 3, anchor: { x: 0, y: 0 }, tint: '#bfe0ff', transform: { x: SX + SW / 2 - 31, y: SY + SH - 11 }, zIndex: 21 });
        hud.powerName = t('', SW / 2, SH - 22, '#bfe0ff', 8, { x: 0.5, y: 0 }, true);
        hud.hint = t('', SW / 2, 30, '#e8e0c8', 8, { x: 0.5, y: 0 }, true);
        hud.banner = t('', SW / 2, SH / 2 - 44, '#f2ecd8', 16, { x: 0.5, y: 0.5 });
        hud.banner2 = t('', SW / 2, SH / 2 - 26, '#ffd27a', 8, { x: 0.5, y: 0.5 });
        hud.banner3 = t('', SW / 2, SH / 2 - 14, '#d8d2c0', 8, { x: 0.5, y: 0.5 }, true);
        hud.perfBack = createSprite({ width: 236, height: 34, anchor: { x: 1, y: 0 }, tint: 'rgba(0,0,0,0.55)', transform: { x: SX + SW - 3, y: SY + 26 }, zIndex: 24 });
        hud.perf = t('', SW - 6, 29, '#9fe0ff', 8, { x: 1, y: 0 }, true);
        hud.perf.zIndex = 25;
        hud.fade = createSprite({ width: SW, height: SH, anchor: { x: 0, y: 0 }, tint: '#000000', transform: { x: SX, y: SY }, zIndex: 30 });
        hud.boxEdge = createSprite({ width: SW - 16, height: 62, anchor: { x: 0, y: 1 }, tint: '#ff5a3c', transform: { x: SX + 8, y: SY + SH - 8 }, zIndex: 31 });
        hud.box = createSprite({ width: SW - 18, height: 60, anchor: { x: 0, y: 1 }, tint: 'rgba(10,8,14,0.92)', transform: { x: SX + 9, y: SY + SH - 9 }, zIndex: 32 });
        hud.who = t('', 16, SH - 66, '#ffd27a', 8);
        hud.say = createText({ text: '', style: { fontSize: 8, maxWidth: SW - 36, lineSpacing: 3 }, anchor: { x: 0, y: 0 }, transform: { x: SX + 16, y: SY + SH - 55 }, tint: '#f2efe6', zIndex: 33 });
        hud.next = t('', SW - 16, SH - 20, '#ff8a6a', 8, { x: 1, y: 0 });
        hud.title = t('Noche de Cadejos', SW / 2, 30, '#f2ecd8', 16, { x: 0.5, y: 0.5 });
        hud.title2 = t('por el camino real de Matagalpa', SW / 2, 48, '#ff8a6a', 8, { x: 0.5, y: 0.5 });
        hud.title3 = t('START salta la historia', SW / 2, 60, '#a8a0b8', 8, { x: 0.5, y: 0.5 }, true);
        hud.menuBack = createSprite({ width: 230, height: 120, anchor: { x: 0.5, y: 0.5 }, tint: 'rgba(8,8,14,0.9)', transform: { x: SX + SW / 2, y: SY + SH / 2 }, zIndex: 34 });
        hud.menu = Array.from({ length: 7 }, (_, i) => t('', SW / 2, SH / 2 - 48 + i * 14, '#e8e8dc', 8, { x: 0.5, y: 0 }));
        for (const m of hud.menu) m.zIndex = 35;
        for (const s of [hud.who, hud.next, hud.title, hud.title2, hud.title3]) s.zIndex = 33;
        for (const s of [hud.banner, hud.banner2, hud.banner3]) s.zIndex = 33;
    })();

    // ---------- sounds and music
    const snd = Object.fromEntries(Object.entries(SOUNDS).map(([k, f]) => [k, [0, 1, 2].map(() => useSound(f(), { volume: 0.9 }))])) as Record<keyof typeof SOUNDS, ReturnType<typeof useSound>[]>;
    const turnOf: Record<string, number> = {};
    const sfx = (name: keyof typeof SOUNDS, volume = 1, pan = 0, rate = 1) => {
        if (MUTE) return;
        const list = snd[name];
        const k = (turnOf[name] = ((turnOf[name] ?? 0) + 1) % list.length);
        const h = list[k]!;
        h.setVolume(clamp(volume, 0, 1.3) * 0.9);
        h.setPan(clamp(pan, -1, 1));
        h.setRate(rate);
        h.play();
    };
    const loop = (src: { samples: Float32Array; sampleRate: number }) => useSound(src, { loop: true, volume: 0, autoplay: !MUTE });
    const wind = loop(noiseLoop(2.5, 0.08, 0.6));
    const river = loop(noiseLoop(3, 0.035, 0.2));
    const crickets = loop(cricketLoop());
    const breath = loop(noiseLoop(1.6, 0.05, 0.9));
    const MUSIC_VOL = 0.62;
    const song = useSong(cadejoSong(), { autoplay: !MUTE, fadeIn: 1, fadeOut: 0.8, volume: memoryStore.state.music ? MUSIC_VOL : 0 });
    const layer: Record<string, number> = { bass: 0.6, drums: 0, guitar: 0, lead: 0, strings: 1, brass: 0, bells: 0, echo: 0 };
    for (const [k, v] of Object.entries(layer)) song.setVoice(LAYER[k as keyof typeof LAYER], v);
    let musicKey = 0;

    // ---------- the world
    const world = createWorld(20261211);
    const startDist = ZONE0 * ZONE_LEN;
    world.extend(0, 60);
    // a run that starts further on starts where that place begins (the road is laid from there)
    if (startDist > 0) {
        // walk the generator forward: stretches before the start are laid and dropped at once
        world.extend(startDist, 10);
        while (world.segs.length > 1 && world.segs[1]!.start <= startDist) world.prune(world.segs[1]!.id + 1);
    }

    // ---------- the player
    const firstSeg = world.segs.find((s) => s.start <= startDist && s.start + s.n * CELL > startDist) ?? world.segs[0]!;
    const me = {
        seg: firstSeg, s: Math.max(4, startDist - firstSeg.start + 4), x: 0, lane: 0, prevLane: 0, y: 0, vy: 0, air: false, slide: 0, speed: 0, dist: startDist, phase: 0, yaw: yawOf(firstSeg.dir),
        turnWant: 0 as -1 | 0 | 1, turnT: 0, stumbleT: 0, slow: 0, shield: 0, candil: 0, deadT: 0, lean: 0, land: 0, bob: 0, stepWas: 0, fallY: 0, roll: 0,
    };
    const world0 = { x: 0, z: 0 };
    let danger = 0.9;
    let dogGone = 0;
    const stats = { flies: 0, score: 0, nights: 0, streak: 0, streakT: 0 };
    let causeOfDeath = '';
    /** Where Lupe has been, so the cadejo follows round the corners. */
    const TRAIL = 240;
    const trail = Array.from({ length: TRAIL }, () => ({ x: 0, z: 0, yaw: 0, y: 0 }));
    let trailHead = 0;
    let trailN = 0;

    // ---------- game state
    type TState = 'historia' | 'corriendo' | 'caido' | 'resultado';
    let state: TState = SKIP ? 'corriendo' : 'historia';
    let stateT = 0;
    let page = 0;
    let pageT = 0;
    let paused = false;
    let menuSel = 0;
    let time = 0;
    let runT = 0;
    let lastNight = Math.floor(startDist / (ZONE_LEN * 4));
    let bannerT = 0;
    let banner = ['', '', ''];
    let lightningT = 4 + rnd() * 8;
    let flashK = 0;
    let shake = 0;
    let hintT = 0;
    const camYaw = { v: me.yaw };
    let fovK = 1;
    let storyOrbit = 0.5;
    let record = cadejoStore.state.record ?? 0;

    // ---------- the quality: applied now and whenever the monitor moves it
    let needRebuild = true;
    let vegK = q.veg;
    const applyQuality = (level: number) => {
        q = QUALITY[level]!;
        resizeSpriteTexture(view, viewW(q.scale), viewH(q.scale));
        if (hud.view) {
            hud.view.transform.scaleX = hud.view.transform.scaleY = 1 / q.scale;
            hud.view.smooth = q.scale > 1;
        }
        moon.castShadow = q.shadows;
        moon.shadowArea = q.shadowArea;
        if (bloomFilter) bloomFilter.enabled = q.bloom;
        for (const m of perPixelMats) m.perPixel = q.perPixel;
        if (q.veg !== vegK) {
            vegK = q.veg;
            needRebuild = true;
        }
        fog.far = q.far;
        if (eye.cam) eye.cam.far = q.far + 6;
        if (FIXED_Q < 0) cadejoStore.set((s) => void (s.cal = Math.min(level, 4)));
        monitor.skip();
    };
    const adaptive = createAdaptive({ top: TOP_Q, max: EXP_Q, start: startQ, apply: applyQuality, fixed: FIXED_Q >= 0 });
    applyQuality(startQ);

    // ---------- filling the world's models from the cells
    const place: TMeshInstancePlacement = {};
    const tintBox = { r: 1, g: 1, b: 1, a: 1 };
    const putI = (grp: TG, x: number, y: number, z: number, rotY = 0, sx = 1, sy = 1, sz = 1, tint: string | null = null, rotX = 0, rotZ = 0) => {
        if (grp.n >= grp.g.capacity) return;
        if (grp.far) {
            // kept until the rebuild ends, then shared out between near and far
            const p = (grp.pieces[grp.n++] ??= { x: 0, y: 0, z: 0, rotY: 0, sx: 1, sy: 1, sz: 1, tint: null, rotX: 0, rotZ: 0, near: false, slot: 0 });
            p.x = x; p.y = y; p.z = z; p.rotY = rotY; p.sx = sx; p.sy = sy; p.sz = sz; p.tint = tint; p.rotX = rotX; p.rotZ = rotZ;
            return;
        }
        place.x = x; place.y = y; place.z = z; place.rotationY = rotY; place.rotationX = rotX; place.rotation = rotZ;
        place.scaleX = sx; place.scaleY = sy; place.scaleZ = sz; place.tint = tint ?? '#ffffff'; place.quaternion = null; place.data = undefined;
        grp.g.set(grp.n++, place);
    };
    type TLampSpot = { x: number; y: number; z: number; color: string; power: number; range: number };
    const lampSpots: TLampSpot[] = [];
    type TFlyWorld = { x: number; y: number; z: number; ref: { taken: boolean; t: number }; seg: TSeg; s: number; lane: number };
    let flyList: TFlyWorld[] = [];
    type TPowerWorld = { x: number; y: number; z: number; ref: { taken: boolean; kind: string }; seg: TSeg };
    let powerList: TPowerWorld[] = [];
    /** The edge cells of the gorge under the bridges: the river is laid along them. */
    const HOUSE_TINTS = ['#f0d8b0', '#b8d8e8', '#f4b8a8', '#d0e8b0', '#f8e8a0', '#dcc0ec', '#f0f0e8', '#a8e0d0'];
    const pt = { x: 0, z: 0 };

    const heightOf = (c: TCell | undefined): number => {
        if (!c) return -999;
        if (c.kind === 'path') return c.road === 'puente' ? -30 : 0;
        if (c.wall) return c.biome === 2 ? 4.6 : c.biome === 3 ? 4 : 2.6;
        if (c.biome === 0) return c.dist === 1 ? 0 : (c.dist - 1) * 0.85;
        if (c.biome === 1) return c.road === 'puente' ? (c.dist >= 5 ? 3 : -30) : c.dist === 1 ? 0 : (c.dist - 1) * 0.32;
        if (c.biome === 2) return 4.6;
        return c.dist === 1 ? 0.15 : 4;
    };
    const voidish = (c: TCell | undefined) => !c || heightOf(c) < -20;

    const emitCell = (c: TCell) => {
        const x = c.i * CELL;
        const z = c.j * CELL;
        const h = (k: number) => cellHash(c.i, c.j, k);
        const veg = vegK;
        const yawD = yawOf(c.dir);
        if (c.kind === 'path') {
            const corner = c.corner;
            if (c.road === 'tierra' && c.biome === 0) putI(W.dirt, x, 0, z, yawD);
            else if (c.road === 'tierra') putI(W.flag, x, 0, z, yawD);
            else if (c.road === 'tunel') {
                putI(W.rail, x, 0, z, yawD);
                putI(W.rockBox, x, 4.15, z, 0, CELL, 1.3, CELL);
                putI(W.frame, x, 0, z, yawD + (corner ? Math.PI / 4 : 0));
                if ((c.i + c.j) % 2 === 0) {
                    // a lantern hanging from the beam
                    const lx = x + Math.cos(yawD) * 1.7;
                    const lz = z - Math.sin(yawD) * 1.7;
                    putI(W.lampGlass, lx, 2.95, lz, 0, 1, 1, 1, '#ffc060');
                    lampSpots.push({ x: lx, y: 2.8, z: lz, color: '#ffa848', power: 1.5, range: 9 });
                }
            } else if (c.road === 'calle') {
                putI(W.cobble, x, 0, z, yawD);
                if ((c.i * 3 + c.j * 7) % 2 === 0 && !corner) putI(W.pennant, x, 4.1, z, yawD + Math.PI / 2 + Math.PI / 2, 1, 1, 1);
            } else if (c.road === 'puente') {
                // the deck: planks on two beams, posts and ropes each side
                const fx = DX[c.dir];
                const fz = DZ[c.dir];
                for (let k = 0; k < 4; k++) {
                    const along = -1.5 + k;
                    putI(W.plank, x + fx * along, -0.08, z + fz * along, yawD, 3.6, 0.12, 0.94);
                }
                for (const side of [-1, 1]) {
                    const px = x - fz * side * 1.95;
                    const pz = z + fx * side * 1.95;
                    putI(W.post, px - fx * 2, -0.2, pz - fz * 2, yawD);
                    putI(W.rope, px, 1.02, pz, yawD, 1, 1, CELL);
                    putI(W.rope, px, 0.55, pz, yawD, 1, 1, CELL);
                    // beams under the deck
                    putI(W.fence, x - fz * side * 1.6, -0.22, z + fx * side * 1.6, yawD, 0.18, 0.18, CELL);
                }
            }
            if (c.gate && c.road === 'tunel') {
                // the mine's mouth: a heavy frame and the mountain over it
                putI(W.frame, x, 0, z, yawD, 1.1, 1.1, 1.6);
                for (const side of [-1, 1]) for (const up of [0, 1]) putI(W.rockBox, x - DZ[c.dir] * side * 4, 4.6 + up * 4.6, z + DX[c.dir] * side * 4, 0, CELL * 1.02, 4.6, CELL * 1.02);
                putI(W.rockBox, x, 7.5, z, 0, CELL * 1.04, 5, CELL * 1.04);
            }
            return;
        }
        // ---------------- the land beside the road
        const ht = heightOf(c);
        // the faces of the terraces and cliffs, where a neighbour is lower
        if (ht > -20) {
            for (let k = 0; k < 4; k++) {
                const n = world.cellAt(c.i + DX[k], c.j + DZ[k]);
                const nh = heightOf(n);
                if (n && nh < ht - 0.05 && (n.kind !== 'path' || c.biome !== 3)) {
                    const lo = Math.max(nh, -30);
                    const ex = x + DX[k] * CELL * 0.5;
                    const ez = z + DZ[k] * CELL * 0.5;
                    const deep = lo < -20;
                    const grp = c.biome === 0 && !deep ? W.riser : c.biome === 2 ? W.rockBox : W.mossRock;
                    if (c.biome === 2 || c.biome === 3) continue;
                    putI(grp, ex - DX[k] * 0.15, (ht + lo) / 2, ez - DZ[k] * 0.15, k % 2 ? Math.PI / 2 : 0, CELL, ht - lo, 0.3);
                }
            }
        }
        if (c.biome === 0) {
            // ------ the coffee farms: a grassy verge, then terraces of coffee up the hill
            if (c.wall) {
                // the end of the road: a terrace wall of stone, coffee on top
                putI(W.riser, x, 0.9, z, 0, CELL, 1.8, CELL);
                putI(W.soil, x, 1.805, z);
                for (let k = 0; k < 4; k++) putI(W.bush, x + (k % 2 ? 1 : -1), 1.8, z + (k < 2 ? 1 : -1), h(3 + k) * TAU, 1.1, 1.2, 1.1);
                putI(W.stone, x + (h(8) - 0.5) * 2, 0.15, z + (h(9) - 0.5) * 2, h(2) * TAU, 0.7, 0.4, 0.6);
                return;
            }
            if (c.dist === 1) {
                putI(W.grass, x, 0.005, z);
                const tufts = Math.floor((2 + h(4) * 3) * veg);
                for (let k = 0; k < tufts; k++) putI(W.tuft, x + (h(10 + k) - 0.5) * 3.6, 0, z + (h(20 + k) - 0.5) * 3.6, h(30 + k) * TAU, 1, 0.8 + h(40 + k) * 0.6, 1);
                if (h(5) < 0.35) putI(W.stone, x + (h(6) - 0.5) * 2.4, 0.08, z + (h(7) - 0.5) * 2.4, h(8) * TAU, 0.35 + h(9) * 0.3, 0.22, 0.35);
                // a fence of posts and two rails on the far edge of the verge
                if (h(11) < 0.5) {
                    const nb = [0, 1, 2, 3].find((k) => (world.cellAt(c.i + DX[k], c.j + DZ[k])?.dist ?? 0) === 2);
                    if (nb !== undefined) {
                        const ex = x + DX[nb] * 1.7;
                        const ez = z + DZ[nb] * 1.7;
                        const along = nb % 2 ? 0 : Math.PI / 2;
                        for (const o of [-1.6, 0, 1.6]) putI(W.fence, ex + (nb % 2 ? 0 : o), 0.55, ez + (nb % 2 ? o : 0), 0, 0.12, 1.1, 0.12);
                        putI(W.fence, ex, 0.75, ez, along, 0.06, 0.08, CELL);
                        putI(W.fence, ex, 0.4, ez, along, 0.06, 0.08, CELL);
                    }
                }
                if (h(12) < 0.12 * veg) {
                    putI(W.bananaStem, x + (h(13) - 0.5) * 2, 1, z + (h(14) - 0.5) * 2, 0, 1, 2.2, 1);
                    putI(W.banana, x + (h(13) - 0.5) * 2, 0, z + (h(14) - 0.5) * 2, h(15) * TAU, 1, 1, 1);
                }
                return;
            }
            putI(W.soil, x, ht + 0.005, z, ((c.i + c.j) % 4) * (Math.PI / 2));
            if (h(16) < 0.05 && c.dist >= 3) {
                // a shade tree over the coffee
                const tx = x + (h(17) - 0.5) * 2;
                const tz = z + (h(18) - 0.5) * 2;
                const th = 5 + h(19) * 3;
                putI(W.trunk, tx, ht, tz, h(20) * TAU, 0.6, th, 0.6);
                const leaves = Math.floor(14 * Math.max(0.5, veg));
                for (let k = 0; k < leaves; k++) {
                    const a = h(30 + k) * TAU;
                    const r = Math.sqrt(h(50 + k)) * 2.6;
                    putI(W.canopy, tx + Math.cos(a) * r, ht + th - 0.4 + h(70 + k) * 1.8 - r * 0.25, tz + Math.sin(a) * r, h(90 + k) * TAU, 1, 1, 1);
                }
                return;
            }
            if (h(21) < 0.07 * veg) {
                putI(W.bananaStem, x, ht + 1, z, 0, 1, 2.2, 1);
                putI(W.banana, x, ht, z, h(22) * TAU, 1.1, 1.1, 1.1);
                return;
            }
            // the coffee: rows along the terrace, bushes a metre and a half apart
            const n = world.cellAt(c.i + 1, c.j);
            const alongX = !!n && n.dist === c.dist;
            for (let r = 0; r < 2; r++)
                for (let k = 0; k < 3; k++) {
                    if (h(100 + r * 3 + k) > veg * 0.95 + 0.05) continue;
                    const a = -1.33 + k * 1.33 + (h(110 + r * 3 + k) - 0.5) * 0.4;
                    const b = r ? 0.9 : -0.9;
                    const s = 0.8 + h(120 + r * 3 + k) * 0.35;
                    putI(W.bush, x + (alongX ? a : b), ht, z + (alongX ? b : a), h(130 + r * 3 + k) * TAU, s, s * (0.9 + h(140 + k) * 0.3), s);
                }
            return;
        }
        if (c.biome === 1) {
            // ------ the cloud forest: ferns, moss, glowing fungi, and the giants overhead
            if (ht < -20) return;
            if (c.road === 'puente') {
                // the far wall of the gorge, and a waterfall down it now and then
                putI(W.mossRock, x, (ht - 30) / 2, z, 0, CELL, ht + 30, CELL);
                if (c.dist === 5 && h(1) < 0.2) {
                    const toPath = [0, 1, 2, 3].find((k) => (world.cellAt(c.i + DX[k], c.j + DZ[k])?.dist ?? 9) === 4) ?? 0;
                    putI(W.fall, x + DX[toPath] * 2.1, -30, z + DZ[toPath] * 2.1, toPath % 2 ? Math.PI / 2 : 0, 2.6, 33, 1);
                }
            }
            // a cliff under land that stands over the gorge
            const overVoid = c.road !== 'puente' && [0, 1, 2, 3].some((k) => voidish(world.cellAt(c.i + DX[k], c.j + DZ[k])));
            if (overVoid) putI(W.mossRock, x, (ht - 30) / 2 - 0.01, z, 0, CELL * 0.999, ht + 30, CELL * 0.999);
            putI(W.forest, x, ht + 0.005, z, ((c.i + c.j) % 4) * (Math.PI / 2));
            if (c.wall) {
                putI(W.giant, x, ht, z, h(1) * TAU, 3, 16, 3);
                putI(W.stone, x + 1, ht + 0.6, z + 1, h(2) * TAU, 2, 1.4, 2);
                return;
            }
            const ferns = Math.floor((c.dist === 1 ? 3 : 2) * veg + h(2) * 1.5);
            for (let k = 0; k < ferns; k++) {
                const s = 0.7 + h(30 + k) * 0.7;
                putI(W.fern, x + (h(10 + k) - 0.5) * 3.4, ht, z + (h(20 + k) - 0.5) * 3.4, h(40 + k) * TAU, s, s, s);
            }
            if (h(3) < 0.18) {
                const mx = x + (h(4) - 0.5) * 3;
                const mz = z + (h(5) - 0.5) * 3;
                putI(W.mush, mx, ht, mz, h(6) * TAU, 1, 1, 1, h(7) < 0.5 ? '#5affd8' : '#7ab8ff');
                if (h(8) < 0.35) lampSpots.push({ x: mx, y: ht + 0.4, z: mz, color: '#4ae8c8', power: 0.7, range: 4 });
            }
            if (h(9) < 0.15) putI(W.stone, x + (h(11) - 0.5) * 2.4, ht + 0.12, z + (h(12) - 0.5) * 2.4, h(13) * TAU, 0.6 + h(14) * 0.6, 0.4, 0.6 + h(15) * 0.5);
            if (c.dist >= 2 && h(16) < 0.32) {
                // a giant: buttress roots, a pale trunk to the canopy, lianas and old man's beard
                const gx = x + (h(17) - 0.5) * 1.6;
                const gz = z + (h(18) - 0.5) * 1.6;
                const r = 1.6 + h(19) * 1.4;
                const th = 13 + h(20) * 6;
                putI(W.giant, gx, ht, gz, h(21) * TAU, r, th, r);
                const leaves = Math.floor(16 * Math.max(0.5, veg));
                for (let k = 0; k < leaves; k++) {
                    const a = h(30 + k) * TAU;
                    const rr = 1.5 + Math.sqrt(h(50 + k)) * 4;
                    putI(W.canopy, gx + Math.cos(a) * rr, ht + th - 1 + h(70 + k) * 2.5, gz + Math.sin(a) * rr, h(90 + k) * TAU, 1.5, 1.2, 1.5, '#7a9a80');
                }
                const vines = Math.floor(5 * veg);
                for (let k = 0; k < vines; k++) {
                    const a = h(110 + k) * TAU;
                    const rr = 1.2 + h(120 + k) * 3.2;
                    const len = 5 + h(130 + k) * 7;
                    putI(W.vine, gx + Math.cos(a) * rr, ht + th - len, gz + Math.sin(a) * rr, h(140 + k) * TAU, 0.7, len, 1);
                }
                for (let k = 0; k < 3; k++) {
                    const a = h(150 + k) * TAU;
                    putI(W.beard, gx + Math.cos(a) * 2.5, ht + th - 4.5 - h(160 + k) * 3, gz + Math.sin(a) * 2.5, h(170 + k) * TAU, 2.2, -2.4, 1);
                }
            }
            return;
        }
        if (c.biome === 2) {
            // ------ the mine: walls of rock either side, nothing past them
            if (c.dist === 1 || c.wall) {
                putI(W.rockBox, x, 2.3, z, 0, CELL, 4.6, CELL);
                if (h(1) < 0.3 && !c.wall) {
                    // crates and barrels against the wall
                    const toPath = [0, 1, 2, 3].find((k) => world.cellAt(c.i + DX[k], c.j + DZ[k])?.kind === 'path') ?? 0;
                    putI(W.fence, x + DX[toPath] * 2.3, 0.3, z + DZ[toPath] * 2.3, h(2), 0.6, 0.6, 0.6);
                }
            }
            return;
        }
        // ------ San Ramón: pavements, houses wall to wall, street lamps
        const toPath = [0, 1, 2, 3].find((k) => {
            const n = world.cellAt(c.i + DX[k], c.j + DZ[k]);
            return !!n && n.dist === c.dist - 1;
        });
        if (c.dist === 1 && !c.wall) {
            putI(W.paving, x, 0.075, z, 0, CELL, 0.15, CELL);
            if (toPath !== undefined && (c.i + c.j) % 3 === 0) {
                const lx = x + DX[toPath] * 1.5;
                const lz = z + DZ[toPath] * 1.5;
                const yaw = toPath === 0 ? 0 : toPath === 1 ? -Math.PI / 2 : toPath === 2 ? Math.PI : Math.PI / 2;
                putI(W.streetLamp, lx, 0.15, lz, yaw);
                const gx = lx + DX[toPath] * 0.62;
                const gz = lz + DZ[toPath] * 0.62;
                putI(W.lampGlass, gx, 3.42, gz, 0, 1.3, 1, 1.3, '#ffe0a0');
                lampSpots.push({ x: gx, y: 3.3, z: gz, color: '#ffc878', power: 1.6, range: 11 });
            }
            return;
        }
        if (c.dist === 2 || c.wall) {
            const hh = 3.2 + h(1) * 1.2;
            const tint = HOUSE_TINTS[Math.floor(h(2) * HOUSE_TINTS.length)]!;
            putI(W.house, x, hh / 2, z, 0, CELL, hh, CELL, tint);
            const face = toPath ?? 0;
            const yaw = face === 0 ? 0 : face === 1 ? -Math.PI / 2 : face === 2 ? Math.PI : Math.PI / 2;
            putI(W.roof, x, hh, z, yaw + Math.PI / 2, 1, 1, 1);
            putI(h(3) < 0.5 ? W.facade0 : W.facade1, x + DX[face] * 2.02, 0, z + DZ[face] * 2.02, yaw, CELL, hh, 1, tint);
            if (h(4) < 0.18) lampSpots.push({ x: x + DX[face] * 2.6, y: 1.6, z: z + DZ[face] * 2.6, color: '#ffb060', power: 0.8, range: 5 });
        }
    };

    const emitObstacles = (seg: TSeg) => {
        const yaw = yawOf(seg.dir);
        const b = seg.biome;
        for (const o of seg.obs) {
            if (o.hit && o.type !== 'gap') continue;
            const all = o.lanes[0] && o.lanes[1] && o.lanes[2];
            segPoint(seg, o.s, 0, pt);
            if (o.type === 'gap') {
                const tint = seg.kind === 'puente' ? '#03060a' : b === 2 ? '#1a0604' : b === 3 ? '#050505' : '#03070a';
                putI(O.pit, pt.x, 0.012, pt.z, yaw, 4.02, 1, o.len, tint);
                if (seg.kind !== 'puente') {
                    // the lips of the hole
                    for (const e of [-1, 1]) {
                        const ex = pt.x + DX[seg.dir] * e * o.len * 0.5;
                        const ez = pt.z + DZ[seg.dir] * e * o.len * 0.5;
                        putI(O.pitLip, ex, 0.02, ez, yaw, 4.1, 0.1, 0.16);
                    }
                }
                if (b === 2) lampSpots.push({ x: pt.x, y: -0.6, z: pt.z, color: '#ff5a1a', power: 1.2, range: 4 });
                continue;
            }
            if (o.type === 'high') {
                const grp = seg.kind === 'puente' ? O.ropeHigh : b === 0 ? (o.model % 2 ? O.highLog : O.highBar) : b === 1 ? O.highLog : O.highBar;
                const tint = b === 2 ? '#a08060' : b === 3 ? '#c87a40' : null;
                putI(grp, pt.x, 0, pt.z, yaw, 1, 1, 1, tint);
                continue;
            }
            if (o.type === 'low' && all) {
                const grp = b === 0 || b === 1 ? (b === 1 && o.model % 2 ? O.roots : O.log) : b === 2 ? O.barrier : O.barrier;
                putI(grp, pt.x, 0, pt.z, yaw + (b < 2 ? 0 : 0), 1, 1, 1, b === 3 ? '#c8c0b0' : null);
                continue;
            }
            for (let l = 0; l < 3; l++) {
                if (!o.lanes[l]) continue;
                segPoint(seg, o.s, (l - 1) * LANE, pt);
                const r = cellHash(seg.id, Math.floor(o.s), l);
                if (o.type === 'low') {
                    const grp = b === 2 ? O.rockPile : b === 1 ? O.rockPile : O.sacks;
                    putI(grp, pt.x, 0, pt.z, yaw + r * 0.6, 1, 1, 1, b === 3 ? '#c8a878' : null);
                } else {
                    // blocks
                    if (b === 0) {
                        if (o.model % 2) putI(O.cart, pt.x, 0, pt.z, yaw + (r - 0.5) * 0.2);
                        else putI(O.boulder, pt.x, 0.6, pt.z, r * TAU, 1.25, 1.3, 1.3);
                    } else if (b === 1) putI(O.boulder, pt.x, 0.65, pt.z, r * TAU, 1.3, 1.45, 1.3, '#a8c0a0');
                    else if (b === 2) {
                        if (o.model % 2) putI(O.minecart, pt.x, 0, pt.z, yaw);
                        else putI(O.barrels, pt.x, 0, pt.z, yaw + r);
                    } else {
                        if (o.model % 2) putI(O.stall, pt.x, 0, pt.z, yaw + (r - 0.5) * 0.3);
                        else putI(O.cart, pt.x, 0, pt.z, yaw + (r - 0.5) * 0.2);
                    }
                }
            }
        }
    };

    // ---------- shadows only from what the moon's shadow map covers
    // The map is a square shadowArea wide, facing the moon, centred half of it in front of the
    // camera (placed as the engine places it). A piece casts while its place is inside that square
    // seen from the moon (as the engine judges it), or a tall model's reach outside it; it joins
    // a metre inside, so one on the edge doesn't swap groups every check.
    let half = q.shadowArea / 2;
    const NEAR_IN = -1;
    const focus = { x: 0, y: 0, z: 0 };
    const toMoon = { x: 0, y: 0, z: -1 };
    const lightRight = { x: 1, y: 0, z: 0 };
    const lightUp = { x: 0, y: 1, z: 0 };
    /** Where the shadow square is now, and which way the moon shines. */
    const aimShadows = () => {
        const c = eye.cam;
        if (!c) return;
        const f = transformForward({ ...c.transform, quaternion: null });
        half = q.shadowArea / 2;
        focus.x = c.transform.x + f.x * half;
        focus.y = c.transform.y + f.y * half;
        focus.z = c.transform.z + f.z * half;
        const l = transformForward({ ...moon.transform, quaternion: null });
        toMoon.x = l.x; toMoon.y = l.y; toMoon.z = l.z;
        // the engine's own axes for the square: right = up × light, up = light × right
        const k = Math.hypot(l.z, l.x) || 1;
        lightRight.x = l.z / k; lightRight.y = 0; lightRight.z = -l.x / k;
        lightUp.x = l.y * lightRight.z - l.z * lightRight.y;
        lightUp.y = l.z * lightRight.x - l.x * lightRight.z;
        lightUp.z = l.x * lightRight.y - l.y * lightRight.x;
    };
    /** The moon casts while the quality has shadows, and in the warm-up, which tries both. */
    const wantSplit = () => q.shadows || warmFrames <= WARM;
    let splitShadows = false;
    const writePiece = (into: TMeshInstances, slot: number, p: TPiece) => {
        place.x = p.x; place.y = p.y; place.z = p.z; place.rotationY = p.rotY; place.rotationX = p.rotX; place.rotation = p.rotZ;
        place.scaleX = p.sx; place.scaleY = p.sy; place.scaleZ = p.sz; place.tint = p.tint ?? '#ffffff'; place.quaternion = null; place.data = undefined;
        into.set(slot, place);
    };
    /** How far outside the shadow square a piece is (negative inside), its reach counted. */
    const gap = (p: TPiece, reach: number) => {
        const vx = p.x - focus.x;
        const vy = p.y - focus.y;
        const vz = p.z - focus.z;
        const a = Math.abs(vx * lightRight.x + vy * lightRight.y + vz * lightRight.z);
        const b = Math.abs(vx * lightUp.x + vy * lightUp.y + vz * lightUp.z);
        return Math.max(a, b) - half - reach;
    };
    /** Shares a group's pieces out after a rebuild: all near while the moon casts no shadow. */
    const settle = (grp: TG) => {
        const far = grp.far!;
        let a = 0;
        let b = 0;
        for (let i = 0; i < grp.n; i++) {
            const p = grp.pieces[i]!;
            p.near = !splitShadows || gap(p, grp.reach) < 0;
            if (p.near) {
                grp.nearSlots[a] = p;
                p.slot = a;
                writePiece(grp.g, a++, p);
            } else {
                grp.farSlots[b] = p;
                p.slot = b;
                writePiece(far, b++, p);
            }
        }
        grp.g.count = a;
        far.count = b;
        grp.cursor = 0;
    };
    /** Moves a piece from near to far or back: the last of its old group takes its slot. */
    const movePiece = (grp: TG, p: TPiece) => {
        const fromG = p.near ? grp.g : grp.far!;
        const toG = p.near ? grp.far! : grp.g;
        const fromS = p.near ? grp.nearSlots : grp.farSlots;
        const toS = p.near ? grp.farSlots : grp.nearSlots;
        const lastSlot = fromG.count - 1;
        const last = fromS[lastSlot]!;
        if (last !== p) {
            fromS[p.slot] = last;
            last.slot = p.slot;
            writePiece(fromG, p.slot, last);
        }
        fromG.count = lastSlot;
        const k = toG.count;
        toS[k] = p;
        p.slot = k;
        writePiece(toG, k, p);
        toG.count = k + 1;
        p.near = !p.near;
    };
    /** Each frame checks a sixth of every group's pieces: at full speed Lupe runs about 2 m meanwhile. */
    const sweepShadows = () => {
        if (wantSplit() !== splitShadows) {
            needRebuild = true;
            return;
        }
        if (!splitShadows) return;
        aimShadows();
        for (const grp of groups) {
            if (!grp.far || grp.n === 0) continue;
            const step = Math.ceil(grp.n / 6);
            for (let k = 0; k < step; k++) {
                const p = grp.pieces[grp.cursor]!;
                grp.cursor = (grp.cursor + 1) % grp.n;
                const d = gap(p, grp.reach);
                if (p.near ? d > 0 : d < NEAR_IN) movePiece(grp, p);
            }
        }
    };

    let builtVersion = -1;
    let lastBuildMs = 0;
    const rebuild = () => {
        const t0 = performance.now();
        for (const g of groups) g.n = 0;
        lampSpots.length = 0;
        flyList = [];
        powerList = [];
        for (const c of world.cells.values()) emitCell(c);
        for (const seg of world.segs) {
            emitObstacles(seg);
            for (const f of seg.flies) {
                if (f.taken) continue;
                segPoint(seg, f.s, (f.lane - 1) * LANE, pt);
                flyList.push({ x: pt.x, y: f.y, z: pt.z, ref: f, seg, s: f.s, lane: f.lane });
            }
            for (const p of seg.powers) {
                if (p.taken) continue;
                segPoint(seg, p.s, (p.lane - 1) * LANE, pt);
                powerList.push({ x: pt.x, y: 1, z: pt.z, ref: p, seg });
            }
            if (seg.kind === 'puente') {
                // the river at the bottom of the gorge, under the whole bridge
                segPoint(seg, (seg.n * CELL) / 2, 0, pt);
                const along = seg.n * CELL + 40;
                putI(W.river, pt.x, -29, pt.z, yawOf(seg.dir), 44, 1, along);
                for (const side of [-1, 1]) {
                    segPoint(seg, (seg.n * CELL) / 2, side * 21, pt);
                    putI(W.mossRock, pt.x, -16, pt.z, yawOf(seg.dir), 2, 28, along);
                }
            }
        }
        splitShadows = wantSplit();
        aimShadows();
        for (const g of groups) {
            if (g.far) settle(g);
            else g.g.count = g.n;
        }
        builtVersion = world.version;
        needRebuild = false;
        lastBuildMs = performance.now() - t0;
    };

    // the lamps: the nearest lamp spots get the pool's lights
    const lampScore = new Float32Array(400);
    const placeLamps = (px: number, pz: number, fx: number, fz: number) => {
        const n = Math.min(lampSpots.length, lampScore.length);
        for (let i = 0; i < n; i++) {
            const l = lampSpots[i]!;
            const dx = l.x - px;
            const dz = l.z - pz;
            const ahead = dx * fx + dz * fz;
            lampScore[i] = Math.hypot(dx, dz) - (ahead > -3 ? 6 : 0);
        }
        const used: number[] = [];
        const lit = Math.min(LAMPS, q.lamps);
        for (let k = 0; k < LAMPS; k++) {
            const L = lampPool[k]!;
            if (k >= lit) {
                L.intensity = 0;
                continue;
            }
            let best = -1;
            let bestS = 40;
            for (let i = 0; i < n; i++) if (lampScore[i]! < bestS && !used.includes(i)) {
                best = i;
                bestS = lampScore[i]!;
            }
            if (best < 0) {
                L.intensity = 0;
                continue;
            }
            used.push(best);
            const s = lampSpots[best]!;
            L.transform.x = s.x;
            L.transform.y = s.y;
            L.transform.z = s.z;
            L.color = getColor(s.color);
            L.range = s.range;
            L.intensity = s.power * (0.85 + 0.15 * Math.sin(time * 11 + best) * Math.sin(time * 7.7 + best * 3));
        }
    };

    // ---------- the test harness reads this
    const api = {
        report: () => monitor.report(),
        record: () => monitor.record(),
        get level() {
            return adaptive.level;
        },
        get state() {
            return state;
        },
        get dist() {
            return me.dist;
        },
        get speed() {
            return me.speed;
        },
        get build() {
            return lastBuildMs;
        },
        get logic() {
            return logicMs;
        },
        get danger() {
            return danger;
        },
        get flies() {
            return stats.flies;
        },
        get cause() {
            return causeOfDeath;
        },
        me: () => ({ seg: me.seg.id, segStart: me.seg.start, n: me.seg.n, biome: me.seg.biome, kind: me.seg.kind, s: me.s, x: me.x, pos: { ...pos }, segs: world.segs.map((g) => [g.id, g.start, g.n, g.dir, g.biome]), cells: world.cells.size, here: world.cellAt(Math.round(pos.x / CELL), Math.round(pos.z / CELL)) }),
        counts: () => Object.fromEntries(Object.entries({ ...W, ...O }).map(([k, g]) => [k, g.n])),
        songErrors: () => song.errors,
        backend: () => game.getBackend(),
    };
    (window as unknown as { __cadejo: typeof api }).__cadejo = api;
    const toMenu = () => salirAlMenu(() => scene.change('Menu'));
    useCleanup(() => {
        marcarJuego(null);
        delete (window as unknown as { __cadejo?: unknown }).__cadejo;
    });

    // ---------- input: keys, the console's buttons, and swipes on the screen
    let swipeId: number | null = null;
    let swipeStart = { x: 0, y: 0, t: 0 };
    let swipeDone = false;
    const swipe = { left: false, right: false, up: false, down: false, tap: false };
    const readSwipes = () => {
        swipe.left = swipe.right = swipe.up = swipe.down = swipe.tap = false;
        const fingers = pointer.touches();
        let f = swipeId === null ? undefined : fingers.find((ff) => ff.pointerId === swipeId);
        if (!f) {
            if (swipeId !== null && !swipeDone && performance.now() - swipeStart.t < 300) swipe.tap = true;
            swipeId = null;
            const nf = fingers.find((ff) => !sobreControl(ff.screenX, ff.screenY) && ff.screenX > SX && ff.screenX < SX + SW && ff.screenY > SY && ff.screenY < SY + SH);
            if (nf) {
                swipeId = nf.pointerId;
                swipeStart = { x: nf.screenX, y: nf.screenY, t: performance.now() };
                swipeDone = false;
            }
            return;
        }
        if (swipeDone) return;
        const dx = f.screenX - swipeStart.x;
        const dy = f.screenY - swipeStart.y;
        if (Math.hypot(dx, dy) > 16) {
            swipeDone = true;
            if (Math.abs(dx) > Math.abs(dy)) {
                if (dx < 0) swipe.left = true;
                else swipe.right = true;
            } else if (dy < 0) swipe.up = true;
            else swipe.down = true;
        }
    };

    // ---------- moving through the world
    const laneX = (l: number) => l * LANE;
    const nextSeg = (s: TSeg) => world.seg(s.id + 1);
    const fwdOf = (s: TSeg) => ({ x: DX[s.dir], z: DZ[s.dir] });
    const pos = { x: 0, z: 0 };
    const updatePos = () => segPoint(me.seg, me.s, me.x, pos);

    const jump = () => {
        if (me.air) return;
        me.air = true;
        me.vy = 7.4;
        me.slide = 0;
        sfx('jump', 0.8);
    };
    const slide = () => {
        if (me.air) {
            me.vy = Math.min(me.vy, -14);
            me.slide = 0.62;
            return;
        }
        if (me.slide <= 0) sfx('slide', 0.7);
        me.slide = 0.72;
    };
    const lane = (d: -1 | 1) => {
        const to = clamp(me.lane + d, -1, 1);
        if (to === me.lane) {
            shake = Math.max(shake, 0.15);
            return;
        }
        me.prevLane = me.lane;
        me.lane = to;
        sfx('turn', 0.35, d * 0.5, 1.4);
    };
    /** Left or right: a turn when a corner is close and goes that way, a change of lane if not. */
    const sideways = (d: -1 | 1) => {
        const len = me.seg.n * CELL;
        if (me.s > len - 11 && d === me.seg.turn) {
            me.turnWant = d;
            me.turnT = 0.9;
            return;
        }
        lane(d);
    };
    const doTurn = () => {
        const nxt = nextSeg(me.seg);
        if (!nxt) return;
        const len = me.seg.n * CELL;
        const d = me.seg.turn;
        const sOld = me.s;
        const xOld = me.x;
        me.s = d === 1 ? xOld : -xOld;
        me.x = d === 1 ? -(sOld - len) : sOld - len;
        me.seg = nxt;
        me.lane = clamp(Math.round(me.x / LANE), -1, 1);
        me.prevLane = me.lane;
        me.turnWant = 0;
        sfx('turn', 0.7, d * 0.6);
        // a puff of dust thrown out on the corner
        updatePos();
        for (let k = 0; k < 10; k++) emit(sp, pos.x, 0.1, pos.z, range(-2, 2), range(0.5, 2), range(-2, 2), range(0.3, 0.6), range(0.04, 0.08), 0.35, 0.3, 0.24, 6, 2, 0.05);
        world.prune(me.seg.id);
    };

    const die = (cause: string) => {
        if (state !== 'corriendo') return;
        if (GOD) {
            shake = 0.5;
            return 'saved';
        }
        if (me.shield > 0) {
            // the White Cadejo takes it
            me.shield = 0;
            sfx('shield', 1);
            sfx('bark', 0.8);
            flashK = 0.6;
            danger = Math.max(0, danger - 0.3);
            updatePos();
            for (let k = 0; k < 40; k++) emit(gp, pos.x, 1, pos.z, range(-4, 4), range(-1, 5), range(-4, 4), range(0.3, 0.8), range(0.03, 0.07), 0.75, 0.88, 1, 4, 1.5);
            return 'saved';
        }
        causeOfDeath = cause;
        state = 'caido';
        stateT = 0;
        me.deadT = 0;
        shake = 1;
        if (cause === 'caida') sfx('fall', 1);
        else sfx('crash', 1);
        cadejoStore.set((s) => {
            s.luciernagas += stats.flies;
            s.metros = Math.max(s.metros, Math.floor(me.dist));
            s.noches = Math.max(s.noches, stats.nights);
        });
        return 'dead';
    };
    const stumble = () => {
        if (GOD) return;
        if (me.shield > 0) {
            die('choque');
            return;
        }
        if (danger > 0.42) {
            danger = 1;
            die('alcanzada');
            return;
        }
        danger = Math.min(1, danger + 0.58);
        me.stumbleT = 0.55;
        me.slow = 0.35;
        shake = 0.6;
        sfx('stumble', 0.9);
        sfx('growl', 0.9);
        hintT = 0;
    };

    /** Checks the stretch's obstacles against Lupe, a frame's worth of running. */
    const collide = () => {
        const seg = me.seg;
        for (const o of seg.obs) {
            if (o.hit) continue;
            const ds = me.s - o.s;
            const half = o.len / 2;
            if (o.type === 'gap') {
                if (ds > -half + 0.35 && ds < half - 0.35 && me.y < 0.05) {
                    o.hit = true;
                    if (die('caida') === 'saved') {
                        // the White Cadejo throws her over the hole
                        me.air = true;
                        me.vy = 7;
                    } else {
                        me.fallY = 0;
                    }
                }
                continue;
            }
            if (ds < -half - 0.32 || ds > half + 0.1) continue;
            // which lanes she touches
            let touches = false;
            let side = false;
            for (let l = 0; l < 3; l++) {
                if (!o.lanes[l]) continue;
                const over = Math.abs(me.x - laneX(l - 1));
                if (over < 0.78) {
                    touches = true;
                    // coming in from the side, mid-change of lane
                    if (o.type === 'block' && me.lane !== l - 1 && Math.abs(me.x - laneX(me.lane)) > 0.15) side = true;
                }
            }
            if (!touches) continue;
            if (o.type === 'low') {
                if (me.y > 0.5) continue;
                o.hit = true;
                needRebuild = true;
                stumble();
                // she kicks it over
                updatePos();
                for (let k = 0; k < 12; k++) emit(sp, pos.x, 0.3, pos.z, range(-2, 2), range(1, 3), range(-2, 2), range(0.4, 0.8), range(0.05, 0.1), 0.4, 0.3, 0.2, 9, 1);
            } else if (o.type === 'high') {
                if (me.slide > 0 && me.y < 0.3) continue;
                o.hit = true;
                if (die('choque') === 'saved') needRebuild = true;
            } else {
                o.hit = true;
                if (side) {
                    o.hit = false;
                    me.lane = me.prevLane;
                    stumble();
                } else if (die('choque') === 'saved') needRebuild = true;
            }
        }
    };

    // ---------- the run's music: layers by speed and danger, the key by place
    const musicUpdate = (dt: number) => {
        const running = state === 'corriendo' && !paused;
        const sp = me.speed;
        const want = {
            bass: state === 'historia' ? 0.45 : 1,
            drums: running ? smooth(0, 2.5, runT) : state === 'historia' ? 0 : 0.4,
            strings: state === 'historia' ? 1 : running ? 0.25 + 0.75 * (1 - smooth(11, 16, sp)) : 0.8,
            guitar: running ? smooth(10.5, 13.5, sp) : 0,
            lead: running ? smooth(3, 6, runT) : 0,
            echo: running ? smooth(13, 16, sp) : 0,
            bells: running ? Math.max(smooth(16, 19, sp), me.candil > 0 ? 1 : 0) : 0,
            brass: running ? smooth(0.15, 0.6, danger) : state === 'caido' ? 1 : 0,
        };
        for (const k of Object.keys(want) as (keyof typeof want)[]) {
            const v = want[k];
            if (Math.abs(v - layer[k]!) > 0.02) {
                layer[k] = layer[k]! + (v - layer[k]!) * Math.min(1, dt * 2.5);
                song.setVoice(LAYER[k], layer[k]!);
            }
        }
        const tempo = Math.round(CADEJO_TEMPO + (running ? clamp((sp - 9) * 3.6, 0, 44) + danger * 8 : state === 'caido' ? -30 : -14));
        if (Math.abs(tempo - song.tempo) >= 2) song.setTempo(tempo);
        const key = BIOME_KEY[me.seg.biome]!;
        if (key !== musicKey) {
            musicKey = key;
            song.setTranspose(key);
        }
        if (actions.justPressed('music')) {
            memoryStore.set((s) => void (s.music = !s.music));
        }
        song.setVolume(memoryStore.state.music ? (paused ? MUSIC_VOL * 0.35 : state === 'resultado' ? MUSIC_VOL * 0.5 : MUSIC_VOL) : 0, 0.3);
    };

    // ---------- drawing Lupe and the cadejos
    const qBody = qNew();
    const qA = qNew();
    const qB = qNew();
    const qC = qNew();
    const vA: V3 = { x: 0, y: 0, z: 0 };
    const vB: V3 = { x: 0, y: 0, z: 0 };
    const setPart = (grp: TMeshInstances, i: number, x: number, y: number, z: number, qq: Q, tint: string | { r: number; g: number; b: number; a: number } = '#ffffff', s = 1) => {
        place.x = x; place.y = y; place.z = z; place.quaternion = qq; place.scaleX = place.scaleY = place.scaleZ = s; place.tint = tint; place.data = undefined;
        place.rotationX = place.rotationY = place.rotation = 0;
        grp.set(i, place);
    };
    /** A limb: its upper part turned by `a` (forward swing) and `spread`, the lower bent by `bend`. */
    const limb = (
        upper: TMeshInstances, lower: TMeshInstances, idx: number, root: Q, jx: number, jy: number, jz: number, bx: number, by: number, bz: number, swing: number, spread: number, bend: number,
        upperLen: number, tint: string | { r: number; g: number; b: number; a: number }, scale: number,
    ) => {
        qRot(root, jx * scale, jy * scale, jz * scale, vA);
        const ux = bx + vA.x;
        const uy = by + vA.y;
        const uz = bz + vA.z;
        qMul(qA, root, qAxis(qB, 1, 0, 0, swing));
        qMul(qA, qA, qAxis(qB, 0, 0, 1, spread));
        setPart(upper, idx, ux, uy, uz, qA.slice() as Q, tint, scale);
        qRot(qA, 0, -upperLen * scale, 0, vB);
        qMul(qC, qA, qAxis(qB, 1, 0, 0, bend));
        setPart(lower, idx, ux + vB.x, uy + vB.y, uz + vB.z, qC.slice() as Q, tint, scale);
        return { x: ux + vB.x, y: uy + vB.y, z: uz + vB.z, q: qC };
    };

    const drawLupe = (dt: number) => {
        updatePos();
        const run = state === 'corriendo' || (state === 'caido' && me.deadT < 0.15);
        const sp = me.speed;
        if (run) me.phase += dt * (sp / 2.6) * Math.PI;
        const ph = me.phase;
        const slideK = me.slide > 0 ? Math.min(1, me.slide * 6, (0.72 - me.slide) * 10 + 0.2) : 0;
        const airK = me.air ? 1 : 0;
        const dead = state === 'caido' || state === 'resultado' ? clamp(me.deadT * 2.2, 0, 1) : 0;
        const idle = state === 'historia';
        // the body: leans into the run, back for the slide, round on a corner
        const lean = idle ? 0.02 : 0.22 + sp * 0.006 - slideK * 1.25 + dead * (causeOfDeath === 'caida' ? 0.3 : 1.25) + (me.stumbleT > 0 ? 0.35 : 0);
        const bob = run && !me.air ? Math.abs(Math.sin(ph)) * 0.06 : 0;
        const hip = idle ? 0.8 : 0.78 - slideK * 0.42 - dead * 0.55 + bob;
        const by = me.y + hip - (causeOfDeath === 'caida' ? me.fallY : 0);
        qYPR(qBody, me.yaw, -lean, me.roll + (run ? Math.sin(ph) * 0.05 : 0));
        const scale = 1;
        const skin = '#ffffff';
        // torso and skirt from the waist
        setPart(lupe.torso, 0, pos.x, by, pos.z, qBody.slice() as Q, skin);
        qMul(qA, qBody, qAxis(qB, 1, 0, 0, slideK * 0.6 + (run ? Math.sin(ph * 2) * 0.03 : 0)));
        setPart(lupe.skirt, 0, pos.x, by, pos.z, qA.slice() as Q, skin);
        // the head, a little steadier than the body; she looks back now and then when it is close
        qRot(qBody, 0, 0.43, 0, vA);
        const look = idle ? Math.sin(time * 0.7) * 0.4 : danger > 0.75 && run ? Math.sin(time * 3) * 0.35 : 0;
        qMul(qA, qBody, qAxis(qB, 0, 1, 0, look));
        qMul(qA, qA, qAxis(qB, 1, 0, 0, lean * 0.6 - slideK * 0.2));
        const hx = pos.x + vA.x;
        const hy = by + vA.y;
        const hz = pos.z + vA.z;
        setPart(lupe.head, 0, hx, hy, hz, qA.slice() as Q, skin);
        // the braids swing behind the head
        for (let i = 0; i < 2; i++) {
            const side = i ? 1 : -1;
            qRot(qA, side * 0.07, 0.2, 0.08, vB);
            const sw = (run ? 0.6 + Math.sin(ph * 2 + i) * 0.25 : 0.1) + airK * 0.5 + slideK * 0.9;
            qMul(qC, qA, qAxis(qB, 1, 0, 0, -sw));
            qMul(qC, qC, qAxis(qB, 0, 0, 1, side * (0.15 + (run ? Math.sin(ph + i) * 0.12 : 0))));
            setPart(lupe.braid, i, hx + vB.x, hy + vB.y, hz + vB.z, qC.slice() as Q, skin);
        }
        // the legs: a run, tucked in a jump, out in front in a slide
        for (let i = 0; i < 2; i++) {
            const side = i ? 1 : -1;
            const p = ph + i * Math.PI;
            let swing = idle ? 0.05 * side : run ? Math.sin(p) * (0.75 + sp * 0.015) : 0;
            let bend = idle ? -0.08 : run ? -Math.max(0, -Math.cos(p)) * 1.5 - 0.15 : -0.2;
            if (me.air) {
                swing = i ? 0.9 : -0.2;
                bend = i ? -1.4 : -0.9;
            }
            if (slideK > 0) {
                swing = swing * (1 - slideK) + (i ? 1.45 : 1.15) * slideK;
                bend = bend * (1 - slideK) + (i ? -0.1 : -0.6) * slideK;
            }
            if (dead > 0) {
                swing = swing * (1 - dead) + (i ? 0.3 : -0.2) * dead;
                bend = bend * (1 - dead) - 0.5 * dead;
            }
            limb(lupe.thigh, lupe.shin, i, qBody, side * 0.075, -0.02, 0, pos.x, by, pos.z, swing - lean * 0.7, side * 0.03, bend, 0.36, skin, scale);
        }
        // the arms swing against the legs; the right one carries the candil
        let lanternAt = { x: pos.x, y: by + 0.2, z: pos.z };
        for (let i = 0; i < 2; i++) {
            const side = i ? 1 : -1;
            const p = ph + i * Math.PI + Math.PI;
            let swing = idle ? (i ? 0.35 : 0.05) : run ? Math.sin(p) * 0.85 : 0.3;
            let bend = idle ? (i ? 0.9 : 0.3) : run ? 0.9 + Math.sin(p) * 0.4 : 0.6;
            let spread = side * (0.12 + airK * 0.6 + slideK * 0.5);
            if (i === 1) {
                // the lantern arm is steadier, held out a little
                swing = swing * 0.45 + 0.35;
                bend = 0.75;
                spread = 0.18 + airK * 0.3;
            }
            if (dead > 0) {
                swing = swing * (1 - dead) + 1.6 * dead;
                bend = bend * (1 - dead) + 0.2 * dead;
            }
            const hand = limb(lupe.arm, lupe.fore, i, qBody, side * 0.165, 0.38, 0, pos.x, by, pos.z, swing + lean * 0.3, spread, bend, 0.24, skin, scale);
            if (i === 1) {
                qRot(hand.q, 0, -0.25, 0, vA);
                lanternAt = { x: hand.x + vA.x, y: hand.y + vA.y, z: hand.z + vA.z };
            }
        }
        // the candil hangs from the hand, swinging on its handle
        const swingL = run ? Math.sin(ph + 0.6) * 0.3 : Math.sin(time * 2) * 0.05;
        qYPR(qA, me.yaw, swingL, Math.sin(ph * 0.5) * 0.1);
        setPart(lupe.lantern, 0, lanternAt.x, lanternAt.y, lanternAt.z, qA.slice() as Q, '#ffffff');
        qRot(qA, 0, -0.16, 0, vB);
        const flick = 0.85 + 0.15 * Math.sin(time * 23) * Math.sin(time * 13.3);
        const fl = { x: lanternAt.x + vB.x, y: lanternAt.y + vB.y, z: lanternAt.z + vB.z };
        place.x = fl.x; place.y = fl.y; place.z = fl.z; place.quaternion = null; place.rotationY = time * 3; place.rotationX = 0; place.rotation = 0;
        place.scaleX = place.scaleZ = flick; place.scaleY = flick * 1.1; place.tint = me.candil > 0 ? '#fff0c0' : '#ffb848';
        lupe.flame.set(0, place);
        candil.transform.x = fl.x;
        candil.transform.y = fl.y + 0.1;
        candil.transform.z = fl.z;
        candil.intensity = (2 + (me.candil > 0 ? 1.2 : 0)) * flick * (dead > 0.9 ? 0.6 : 1);
        candil.range = me.candil > 0 ? 16 : 12;
        return fl;
    };

    /** Where along the trail, `back` metres behind her. */
    const trailAt = (back: number, out: { x: number; z: number; yaw: number }) => {
        let acc = 0;
        let i = (trailHead - 1 + TRAIL) % TRAIL;
        let prev = trail[i]!;
        for (let k = 1; k < trailN; k++) {
            const j = (trailHead - 1 - k + TRAIL * 2) % TRAIL;
            const p = trail[j]!;
            const d = Math.hypot(p.x - prev.x, p.z - prev.z);
            if (acc + d >= back) {
                const t = (back - acc) / Math.max(1e-4, d);
                out.x = prev.x + (p.x - prev.x) * t;
                out.z = prev.z + (p.z - prev.z) * t;
                out.yaw = Math.atan2(-(prev.x - p.x), -(prev.z - p.z));
                return out;
            }
            acc += d;
            prev = p;
            i = j;
        }
        out.x = prev.x;
        out.z = prev.z;
        out.yaw = me.yaw;
        return out;
    };
    const dogPos = { x: 0, z: 0, yaw: 0 };
    const dogPhase = [0, 0];
    const DOG_TINT = ['#26232c', '#f4f6ff'];
    /** One cadejo: 0 the black one, 1 the white. */
    const drawDog = (i: number, x: number, y: number, z: number, yaw: number, speed: number, dt: number, leap = 0) => {
        dogPhase[i]! += dt * (speed / 3.2) * Math.PI;
        const ph = dogPhase[i]!;
        const scale = i === 0 ? 1.18 : 0.95;
        const gallop = speed > 0.5 ? 1 : 0;
        const pitch = gallop * Math.sin(ph) * 0.08 + leap * -0.4;
        qYPR(qBody, yaw, pitch, 0);
        const by = y + (0.55 + gallop * Math.abs(Math.sin(ph)) * 0.08 + leap * 0.6) * scale;
        // the body is lofted from its rear (at the hips) forward
        qRot(qBody, 0, 0, 0.5 * scale, vA);
        const rx = x + vA.x;
        const rz = z + vA.z;
        const ry = by + vA.y;
        const tint = DOG_TINT[i]!;
        setPart(dog.body, i, rx, ry, rz, qBody.slice() as Q, tint, scale);
        // the head, out of the chest, low and forward, snarling
        qRot(qBody, 0, 0.12, -0.92, vA);
        const hx = rx + vA.x * scale;
        const hy = ry + vA.y * scale;
        const hz = rz + vA.z * scale;
        qMul(qA, qBody, qAxis(qB, 1, 0, 0, -0.2 + gallop * Math.sin(ph + 1) * 0.12));
        setPart(dog.head, i, hx, hy, hz, qA.slice() as Q, tint, scale);
        // the eyes: coals in the black one, ice in the white
        for (let e = 0; e < 2; e++) {
            qRot(qA, (e ? 1 : -1) * 0.065, 0.1, -0.24, vB);
            place.x = hx + vB.x * scale; place.y = hy + vB.y * scale; place.z = hz + vB.z * scale; place.quaternion = qA.slice() as Q;
            place.scaleX = place.scaleY = place.scaleZ = scale * (1 + Math.sin(time * 9) * 0.1); place.tint = i === 0 ? '#ff2a10' : '#9ae0ff';
            dog.eyes.set(i * 2 + e, place);
        }
        // four legs in a gallop: the front pair and the back pair a beat apart
        for (let l = 0; l < 4; l++) {
            const front = l < 2;
            const side = l % 2 ? 1 : -1;
            const p = ph + (front ? 0 : Math.PI * 0.9) + (side > 0 ? 0.35 : 0);
            const swing = gallop * Math.sin(p) * 0.85 + leap * (front ? 0.9 : -0.7);
            const bend = front ? -Math.max(0, Math.cos(p)) * 1.1 * gallop + leap * -0.8 : Math.max(0, -Math.cos(p)) * 1.2 * gallop + 0.25 + leap * 0.6;
            limb(dog.thigh, dog.shin, i * 4 + l, qBody, side * 0.14, front ? 0.02 : 0.05, front ? -0.82 : -0.1, rx, ry, rz, swing, 0, bend, 0.3, tint, scale);
        }
        // the tail, up and wagging (the black one's lashes)
        qRot(qBody, 0, 0.12, 0.05, vA);
        qMul(qA, qBody, qAxis(qB, 1, 0, 0, -0.9 + Math.sin(ph) * 0.2));
        qMul(qA, qA, qAxis(qB, 0, 0, 1, Math.sin(time * (i ? 6 : 11)) * 0.4));
        setPart(dog.tail, i, rx + vA.x * scale, ry + vA.y * scale, rz + vA.z * scale, qA.slice() as Q, tint, scale);
        return { hx, hy, hz };
    };
    const hideDog = (i: number) => {
        place.x = 0; place.y = -50; place.z = 0; place.quaternion = null; place.scaleX = place.scaleY = place.scaleZ = 0.001; place.tint = '#000000';
        for (const g of [dog.body, dog.head, dog.tail]) g.set(i, place);
        for (let l = 0; l < 4; l++) {
            dog.thigh.set(i * 4 + l, place);
            dog.shin.set(i * 4 + l, place);
        }
        dog.eyes.set(i * 2, place);
        dog.eyes.set(i * 2 + 1, place);
    };
    /** The chain the black cadejo drags: links from its neck down to the road behind. */
    const drawChain = (hx: number, hy: number, hz: number, yaw: number, ground: number) => {
        const bx = -Math.sin(yaw);
        const bz = -Math.cos(yaw);
        for (let k = 0; k < 14; k++) {
            const t = k / 13;
            const back = t * 1.9;
            const y = hy - 0.2 + (ground + 0.03 - (hy - 0.2)) * Math.min(1, t * 1.6) + Math.sin(time * 18 + k) * 0.015;
            place.x = hx - bx * (back - 0.1) + Math.sin(time * 7 + k * 0.7) * 0.04;
            place.y = y;
            place.z = hz - bz * (back - 0.1);
            place.quaternion = null;
            place.rotationY = yaw + (k % 2 ? 0 : 0.5);
            place.rotationX = 0;
            place.rotation = k % 2 ? Math.PI / 2 : 0;
            place.scaleX = place.scaleY = place.scaleZ = 1;
            place.tint = '#6a6460';
            dog.chain.set(k, place);
        }
        dog.chain.count = 14;
    };

    // ---------- particles
    const drawParticles = (P: TPool, grp: TMeshInstances, dt: number, additive: boolean) => {
        let i = 0;
        while (i < P.n) {
            P.life[i]! -= dt;
            if (P.life[i]! <= 0) {
                const last = --P.n;
                if (i !== last) {
                    P.x[i] = P.x[last]!; P.y[i] = P.y[last]!; P.z[i] = P.z[last]!; P.vx[i] = P.vx[last]!; P.vy[i] = P.vy[last]!; P.vz[i] = P.vz[last]!;
                    P.life[i] = P.life[last]!; P.max[i] = P.max[last]!; P.size[i] = P.size[last]!; P.grow[i] = P.grow[last]!; P.r[i] = P.r[last]!; P.g[i] = P.g[last]!; P.b[i] = P.b[last]!;
                    P.grav[i] = P.grav[last]!; P.drag[i] = P.drag[last]!; P.spin[i] = P.spin[last]!; P.floor[i] = P.floor[last]!; P.stretch[i] = P.stretch[last]!;
                }
                continue;
            }
            const k = Math.max(0, 1 - P.drag[i]! * dt);
            P.vx[i]! *= k;
            P.vy[i] = P.vy[i]! * k - P.grav[i]! * dt;
            P.vz[i]! *= k;
            P.x[i]! += P.vx[i]! * dt;
            P.y[i]! += P.vy[i]! * dt;
            P.z[i]! += P.vz[i]! * dt;
            if (P.y[i]! < P.floor[i]! && P.vy[i]! < 0) {
                P.y[i] = P.floor[i]!;
                P.vy[i] = -P.vy[i]! * 0.3;
                P.vx[i]! *= 0.6;
                P.vz[i]! *= 0.6;
            }
            P.size[i]! += P.grow[i]! * dt;
            P.spin[i]! += dt * 3;
            const f = P.life[i]! / P.max[i]!;
            const s = P.size[i]! * (additive ? 1 : Math.min(1, f * 3));
            place.x = P.x[i]!;
            place.y = P.y[i]!;
            place.z = P.z[i]!;
            place.quaternion = null;
            if (P.stretch[i]! > 0) {
                // streaks (rain, wind): long along their speed
                place.rotationY = Math.atan2(P.vx[i]!, P.vz[i]!);
                place.rotationX = Math.atan2(-P.vy[i]!, Math.hypot(P.vx[i]!, P.vz[i]!)) - Math.PI / 2;
                place.rotation = 0;
                place.scaleX = place.scaleZ = s;
                place.scaleY = P.stretch[i]!;
            } else {
                place.rotationY = P.spin[i]!;
                place.rotationX = P.spin[i]! * 0.7;
                place.rotation = 0;
                place.scaleX = place.scaleY = place.scaleZ = s;
            }
            const a = additive ? Math.min(1, f * 1.6) : 1;
            tintBox.r = P.r[i]! * a;
            tintBox.g = P.g[i]! * a;
            tintBox.b = P.b[i]! * a;
            tintBox.a = 1;
            place.tint = tintBox;
            place.data = undefined;
            grp.set(i, place);
            i++;
        }
        grp.count = P.n;
    };

    // ---------- the warm-up: draw one of everything once, so no shader is compiled mid-run
    let warmFrames = 0;
    const WARM = 10;

    const setText = (t: TText | undefined, s: string) => {
        if (t && t.text !== s) t.text = s;
    };
    const showBox = (on: boolean) => {
        for (const s of [hud.box, hud.boxEdge, hud.who, hud.say, hud.next]) if (s) s.visible = on;
    };
    const say = (a: string, b = '', c = '', seconds = 3) => {
        banner = [a, b, c];
        bannerT = seconds;
    };

    // ---------- the bot (?auto): reads the road ahead and plays
    const bot = () => {
        const len = me.seg.n * CELL;
        if (me.s > len - 6 && me.turnWant === 0) sideways(me.seg.turn);
        let threat: TObstacle | null = null;
        for (const o of me.seg.obs) {
            if (o.hit) continue;
            const ahead = o.s - o.len / 2 - me.s;
            const reach = 4 + me.speed * 0.32;
            if (ahead > -0.2 && ahead < reach && (threat === null || o.s < threat.s)) threat = o;
        }
        if (!threat) return;
        const ahead = threat.s - threat.len / 2 - me.s;
        if (threat.type === 'block') {
            if (threat.lanes[me.lane + 1]) {
                const free = [0, 1, 2].filter((l) => !threat!.lanes[l]);
                const best = free.sort((a, b) => Math.abs(a - 1 - me.lane) - Math.abs(b - 1 - me.lane))[0];
                if (best !== undefined) lane(best - 1 > me.lane ? 1 : -1);
            }
        } else if (threat.type === 'low' || threat.type === 'gap') {
            if (!threat.lanes[me.lane + 1]) return;
            if (ahead < me.speed * (threat.type === 'gap' ? 0.2 : 0.17) + 0.4) jump();
        } else if (threat.type === 'high') {
            if (ahead < me.speed * 0.12 + 0.5) slide();
        }
    };

    /** How long the game's own logic takes a frame (ms, smoothed): the rest is drawing. */
    let logicMs = 0;
    let lastPlace = -1;
    let nextStep = 0;
    useUpdate((delta) => {
        const t0 = performance.now();
        const frameMs = monitor.tick();
        const dt = Math.min(delta, 1 / 20);
        time += dt;
        stateT += dt;
        const cam = eye.cam;
        if (!cam) return;
        const busy = warmFrames < WARM + 20 || paused || needRebuild;
        if (warmFrames < WARM + 20) warmFrames++;
        adaptive.update(frameMs, monitor.budget, busy);
        readSwipes();

        // ---------- menus: pause, results
        if (actions.justPressed('pause') && (state === 'corriendo' || state === 'caido')) {
            paused = !paused;
            menuSel = 0;
            sfx('blip');
        }
        const menuItems = paused
            ? ['Continuar', 'Calidad: ' + (adaptive.fixed ? QUALITY[adaptive.level]!.name : 'automática (' + QUALITY[adaptive.level]!.name + ')'), 'Ver rendimiento: ' + (showPerf ? 'sí' : 'no'), 'Volver al menú']
            : state === 'resultado' && stateT > 0.8
              ? ['Correr otra vez', 'Volver al menú']
              : [];
        if (menuItems.length) {
            const up = actions.justPressed('up') || swipe.up;
            const down = actions.justPressed('down') || swipe.down;
            if (up) menuSel = (menuSel + menuItems.length - 1) % menuItems.length;
            if (down) menuSel = (menuSel + 1) % menuItems.length;
            if (up || down) sfx('blip');
            const pick = actions.justPressed('fire') || swipe.tap || (keys.justPressed('Enter') && !actions.justPressed('pause'));
            const leftRight = actions.justPressed('left') || swipe.left ? -1 : actions.justPressed('right') || swipe.right ? 1 : 0;
            if (paused) {
                if (menuSel === 1 && (pick || leftRight)) {
                    const opts = [-1, 0, 1, 2, 3, 4, 5, 6, EXP_Q];
                    const cur = adaptive.fixed ? adaptive.level + 1 : 0;
                    const next = opts[(cur + (leftRight || 1) + opts.length) % opts.length]!;
                    adaptive.fixed = next >= 0;
                    if (next >= 0) adaptive.force(next);
                    else if (adaptive.level > TOP_Q) adaptive.force(TOP_Q); // back to automatic from EXPERIMENTAL
                    sfx('blip');
                } else if (menuSel === 2 && (pick || leftRight)) {
                    showPerf = !showPerf;
                    cadejoStore.set((s) => void (s.perf = showPerf ? 1 : 0));
                } else if (pick && menuSel === 0) paused = false;
                else if (pick && menuSel === 3) return toMenu();
                if (actions.justPressed('dash')) paused = false;
            } else if (pick) {
                if (menuSel === 1) return toMenu();
                return scene.restart('Cadejo');
            }
        }

        // ---------- the story
        if (state === 'historia') {
            pageT += dt;
            const p = STORY[page]!;
            const shown = Math.floor(pageT * 45) >= p.text.length;
            const advance = actions.justPressed('fire') || actions.justPressed('dash') || swipe.tap || keys.justPressed('Enter');
            if (advance && !actions.justPressed('pause')) {
                if (!shown) pageT = 99;
                else {
                    page++;
                    pageT = 0;
                    sfx('blip');
                    if (page === 2) sfx('blip', 0.5, 0, 1.5);
                    if (page === 3) {
                        sfx('howl', 1);
                        setTimeout(() => sfx('chain', 0.8), 900);
                    }
                }
            }
            if (actions.justPressed('pause') || page >= STORY.length) {
                state = 'corriendo';
                stateT = 0;
                showBox(false);
            }
        }

        const running = state === 'corriendo' && !paused;
        if (state === 'corriendo' && stateT < dt * 1.5 && !paused) {
            // the start: the howl, the chain, and she runs
            sfx('howl', 0.9);
            setTimeout(() => sfx('growl', 0.7), 500);
            danger = 0.85;
            say('', '', '', 0);
        }

        // ---------- running
        if (running) {
            runT += dt;
            if (AUTO) bot();
            // input
            if (actions.justPressed('left') || swipe.left) sideways(-1);
            if (actions.justPressed('right') || swipe.right) sideways(1);
            if (actions.justPressed('up') || actions.justPressed('fire') || swipe.up) jump();
            if (actions.justPressed('down') || actions.justPressed('dash') || swipe.down) slide();
            // speed: faster the further, a little more each night
            const night = Math.floor(me.dist / (ZONE_LEN * 4));
            const top = 19 + Math.min(5, night * 1.5);
            const target = Math.min(top, 9.5 + (me.dist - startDist * 0.6) * 0.0042 + night * 1.5);
            me.slow = Math.max(0, me.slow - dt * 0.35);
            me.speed += (target * (1 - me.slow) - me.speed) * Math.min(1, dt * (runT < 1 ? 1.2 : 3));
            world.hardness = (me.speed - 9) / 10;
            const step = me.speed * dt;
            me.s += step;
            me.dist += step;
            // lanes
            const tx = laneX(me.lane);
            const dx = tx - me.x;
            const lat = Math.min(Math.abs(dx), dt * (9 + me.speed * 0.25));
            me.x += Math.sign(dx) * lat;
            me.roll += ((-Math.sign(dx) * Math.min(1, Math.abs(dx) * 2) * 0.22) - me.roll) * Math.min(1, dt * 10);
            // jumping and falling
            if (me.air) {
                me.vy -= 23 * dt;
                me.y += me.vy * dt;
                if (me.y <= 0) {
                    me.y = 0;
                    me.vy = 0;
                    me.air = false;
                    sfx('land', 0.6);
                    updatePos();
                    for (let k = 0; k < 8; k++) emit(sp, pos.x, 0.05, pos.z, range(-1.2, 1.2), range(0.4, 1.4), range(-1.2, 1.2), range(0.3, 0.6), range(0.04, 0.07), 0.36, 0.3, 0.24, 5, 2, 0.06);
                }
            }
            if (me.slide > 0) me.slide = Math.max(0, me.slide - dt);
            me.stumbleT = Math.max(0, me.stumbleT - dt);
            me.turnT = Math.max(0, me.turnT - dt);
            if (me.turnT <= 0) me.turnWant = 0;
            // the corner: turn if asked, crash if not
            const len = me.seg.n * CELL;
            if (me.turnWant !== 0 && me.s >= len - 0.7) doTurn();
            else if (me.s > len + 1.5) {
                if (die(me.seg.kind === 'puente' ? 'caida' : 'esquina') === 'saved') doTurn();
            }
            collide();
            // fireflies and power-ups near her
            updatePos();
            const fy = me.y + (me.slide > 0 ? 0.4 : 0.9);
            for (const f of flyList) {
                if (f.ref.taken) continue;
                const reach = me.candil > 0 ? 3.2 : 0.95;
                const d = Math.hypot(f.x - pos.x, f.z - pos.z);
                if (d < reach && Math.abs(f.y - fy) < (me.candil > 0 ? 3 : 0.9)) {
                    f.ref.taken = true;
                    stats.flies++;
                    stats.streak++;
                    stats.streakT = 0.6;
                    stats.score += me.candil > 0 ? 20 : 10;
                    sfx('fly', 0.55, 0, 1 + Math.min(12, stats.streak) * 0.045);
                    for (let k = 0; k < 6; k++) emit(gp, f.x, f.y, f.z, range(-1.5, 1.5), range(-0.5, 2), range(-1.5, 1.5), range(0.2, 0.45), range(0.02, 0.04), 0.85, 1, 0.4, 2, 2);
                }
            }
            stats.streakT -= dt;
            if (stats.streakT <= 0) stats.streak = 0;
            for (const p of powerList) {
                if (p.ref.taken) continue;
                if (Math.hypot(p.x - pos.x, p.z - pos.z) < 1.2 && me.y < 1.6) {
                    p.ref.taken = true;
                    sfx('power', 0.9);
                    if (p.ref.kind === 'blanco') {
                        me.shield = 15;
                        danger = 0;
                        sfx('bark', 0.9);
                        say('¡El Cadejo Blanco!', 'te cuida de un golpe', '', 2.5);
                    } else {
                        me.candil = 12;
                        say('¡Candil de luz!', 'atrae las luciérnagas y valen doble', '', 2.5);
                    }
                    needRebuild = true;
                }
            }
            me.shield = Math.max(0, me.shield - dt);
            me.candil = Math.max(0, me.candil - dt);
            // the cadejo: falls back while she runs clean, closes in when she stumbles
            danger = Math.max(0, danger - dt * (runT < 3 ? 0.18 : 0.075));
            if (me.shield > 0) danger = 0;
            if (NEAR) danger = Math.max(danger, 0.55);
            // footsteps, by what she runs on
            if (!me.air && me.slide <= 0) {
                const st = Math.floor(me.phase / Math.PI);
                if (st !== nextStep) {
                    nextStep = st;
                    const k = me.seg.kind;
                    const name = k === 'puente' ? 'stepWood' : k === 'tunel' ? 'stepGravel' : k === 'calle' || me.seg.biome === 1 ? 'stepStone' : 'stepDirt';
                    sfx(name, 0.45 + me.speed * 0.012, (st % 2 ? 0.15 : -0.15), 0.9 + rnd() * 0.2);
                    if (k === 'tierra' || k === 'tunel') emit(sp, pos.x + range(-0.1, 0.1), 0.03, pos.z + range(-0.1, 0.1), range(-0.4, 0.4), range(0.3, 0.9), range(-0.4, 0.4), range(0.25, 0.5), range(0.03, 0.06), me.seg.biome === 0 ? 0.42 : 0.3, me.seg.biome === 0 ? 0.3 : 0.27, 0.22, 3, 2.5, 0.07);
                    if (k === 'puente' && rnd() < 0.12) sfx('creak', 0.5, range(-0.5, 0.5));
                }
            }
            // a night is over when the sun comes up
            const nightNow = Math.floor(me.dist / (ZONE_LEN * 4));
            if (nightNow > lastNight) {
                lastNight = nightNow;
                stats.nights++;
                stats.score += 500;
                sfx('rooster', 0.8);
                danger = 0;
                dogGone = 6;
                say('¡Amaneció!', `Noche ${stats.nights} superada · +500`, NIGHT_LINES[(stats.nights - 1) % NIGHT_LINES.length]!, 5);
            }
            dogGone = Math.max(0, dogGone - dt);
            // the place's name when she gets there
            const placeNow = me.seg.biome;
            if (placeNow !== lastPlace) {
                if (lastPlace >= 0) say(BIOME_NAMES[placeNow]!, '', '', 2.2);
                lastPlace = placeNow;
            }
            stats.score += step;
        }
        if (state === 'caido') {
            me.deadT += dt;
            if (causeOfDeath === 'caida') me.fallY += dt * dt * 60 + me.deadT * dt * 14;
            // she slides on a little and stops
            me.speed = Math.max(0, me.speed - dt * 30);
            me.s += me.speed * dt * 0.3;
            if (causeOfDeath !== 'caida') danger = Math.min(1, danger + dt * 1.2);
            if (stateT > 2.4) {
                state = 'resultado';
                stateT = 0;
                menuSel = 0;
                const total = Math.floor(stats.score);
                if (total > record) {
                    record = total;
                    cadejoStore.set((s) => void (s.record = total));
                }
            }
        }

        // ---------- the road grows ahead, falls away behind; the models follow
        world.extend(me.seg.start + me.s, q.far + 40);
        world.prune(me.seg.id);
        if (world.version !== builtVersion || needRebuild) rebuild();
        else sweepShadows();

        // ---------- the trail, for the cadejo
        updatePos();
        const last = trail[(trailHead - 1 + TRAIL) % TRAIL]!;
        if (trailN === 0 || Math.hypot(pos.x - last.x, pos.z - last.z) > 0.3) {
            const tp = trail[trailHead]!;
            tp.x = pos.x;
            tp.z = pos.z;
            tp.yaw = me.yaw;
            trailHead = (trailHead + 1) % TRAIL;
            trailN = Math.min(TRAIL, trailN + 1);
        }

        // ---------- Lupe turns to face the road; the camera swings after her
        const want = yawOf(me.seg.dir);
        me.yaw += wrapAngle(want - me.yaw) * Math.min(1, dt * 14);
        camYaw.v += wrapAngle(want - camYaw.v) * Math.min(1, dt * (state === 'historia' ? 2 : 7));
        const flame = drawLupe(paused ? 0 : dt);

        // ---------- the cadejos
        const dogBack = 0.9 + (1 - danger) * 3.2 + dogGone * 4;
        if ((danger > 0.08 && dogBack < 4.2) || state === 'caido' || state === 'historia') {
            const back = state === 'historia' ? 6 : state === 'caido' && causeOfDeath !== 'caida' ? Math.max(0.6, dogBack - me.deadT * 6) : dogBack;
            if (state === 'historia') {
                const f = fwdOf(me.seg);
                dogPos.x = pos.x - f.x * back;
                dogPos.z = pos.z - f.z * back;
                dogPos.yaw = me.yaw;
            } else trailAt(back, dogPos);
            const leap = state === 'caido' && causeOfDeath !== 'caida' ? clamp(me.deadT * 2 - 0.4, 0, 1) * (1 - clamp(me.deadT - 1.2, 0, 1)) : 0;
            const head = drawDog(0, dogPos.x, 0, dogPos.z, dogPos.yaw, state === 'historia' ? 0 : paused ? 0 : Math.max(me.speed, state === 'caido' ? 4 : 0), paused ? 0 : dt, leap);
            drawChain(head.hx, head.hy, head.hz, dogPos.yaw, 0);
            emberLight.transform.x = head.hx;
            emberLight.transform.y = head.hy + 0.3;
            emberLight.transform.z = head.hz;
            emberLight.intensity = 1.1 * (0.8 + 0.2 * Math.sin(time * 9));
            // the chain throws sparks on stone
            if (running && rnd() < 0.3) emit(gp, dogPos.x + Math.sin(dogPos.yaw) * 1.4, 0.05, dogPos.z + Math.cos(dogPos.yaw) * 1.4, range(-1, 1), range(0.5, 2), range(-1, 1), range(0.1, 0.3), range(0.012, 0.022), 1, 0.6, 0.2, 9, 1, 0, 0.02);
            // embers and smoke rise off its back
            if (!paused && rnd() < 0.5) emit(gp, dogPos.x + range(-0.3, 0.3), 0.9, dogPos.z + range(-0.3, 0.3), range(-0.3, 0.3), range(0.6, 1.4), range(-0.3, 0.3), range(0.4, 0.9), range(0.015, 0.03), 0.9, 0.25, 0.08, -0.5, 1, 0, -10);
        } else {
            hideDog(0);
            dog.chain.count = 0;
            emberLight.intensity = 0;
        }
        if (me.shield > 0 && state === 'corriendo') {
            // the White Cadejo runs at her side, on the lane beside hers
            const sideLane = me.lane === 1 ? -1 : 1;
            const sx = segPoint(me.seg, me.s + 0.4 + Math.sin(time * 1.3) * 0.3, laneX(me.lane + sideLane) * 0.9, { x: 0, z: 0 });
            drawDog(1, sx.x, 0, sx.z, me.yaw, me.speed, paused ? 0 : dt);
            ghostLight.transform.x = sx.x;
            ghostLight.transform.y = 1.2;
            ghostLight.transform.z = sx.z;
            ghostLight.intensity = 1.2 * Math.min(1, me.shield);
            if (!paused && rnd() < 0.6) emit(gp, sx.x + range(-0.3, 0.3), range(0.3, 1), sx.z + range(-0.3, 0.3), range(-0.2, 0.2), range(0.2, 0.8), range(-0.2, 0.2), range(0.4, 0.8), range(0.015, 0.03), 0.7, 0.85, 1, -0.3, 1);
        } else {
            hideDog(1);
            ghostLight.intensity = 0;
        }

        // ---------- the light on the road ahead: what is coming is never in the dark
        {
            const ahead = Math.min(9, me.seg.n * CELL - me.s + 1.5);
            const ap = segPoint(me.seg, me.s + Math.max(3, ahead), 0, { x: 0, z: 0 });
            roadLight.transform.x = ap.x;
            roadLight.transform.y = 3.2;
            roadLight.transform.z = ap.z;
            roadLight.color = getColor(me.seg.biome === 2 ? '#ffc890' : '#c8d6ff');
            roadLight.intensity = state === 'historia' ? 0.6 : 1.3;
        }
        // ---------- the camera: behind and above, swinging round the corners
        const cy = camYaw.v;
        const fx = -Math.sin(cy);
        const fz = -Math.cos(cy);
        const slideDip = me.slide > 0 ? 0.35 : 0;
        const deadLift = state === 'caido' || state === 'resultado' ? clamp(me.deadT, 0, 1.5) : 0;
        const camBack = state === 'historia' ? 3.4 : 4.4 + me.speed * 0.03 + deadLift * 1.5;
        const camUp = state === 'historia' ? 1.7 : 2.45 + me.y * 0.55 - slideDip + deadLift * 1.4;
        shake = Math.max(0, shake - dt * 2);
        const sk = shake * shake * 0.18;
        storyOrbit += ((state === 'historia' ? (page >= 3 ? 2.75 : Math.sin(time * 0.15) * 0.6 + 0.5) : 0) - storyOrbit) * Math.min(1, dt * 1.5);
        const orbit = storyOrbit;
        const ox = Math.sin(orbit) * camBack;
        cam.transform.x = pos.x - fx * camBack * Math.cos(orbit) + -fz * ox + (rnd() - 0.5) * sk;
        cam.transform.z = pos.z - fz * camBack * Math.cos(orbit) + fx * ox + (rnd() - 0.5) * sk;
        cam.transform.y = camUp + (rnd() - 0.5) * sk - (causeOfDeath === 'caida' ? Math.min(me.fallY, 3) * 0.3 : 0);
        const lookAhead = state === 'historia' ? 0 : 3.8;
        const lx = pos.x + fx * lookAhead;
        const lz = pos.z + fz * lookAhead;
        const ly = state === 'historia' ? 1.05 : 0.95 + me.y * 0.4;
        const ddx = lx - cam.transform.x;
        const ddz = lz - cam.transform.z;
        cam.transform.rotationY = Math.atan2(-ddx, -ddz);
        cam.transform.rotationX = Math.atan2(ly - cam.transform.y, Math.hypot(ddx, ddz));
        cam.transform.rotation = -me.roll * 0.25;
        // a wider view at speed
        fovK += ((state === 'corriendo' ? 1 + clamp((me.speed - 9) / 10, 0, 1) * 0.14 : 1) - fovK) * Math.min(1, dt * 2);
        cam.fov = FOV_BASE * fovK;

        // ---------- the night: the sky turns to dawn near five, and back to night after
        const nightPos = (me.dist % (ZONE_LEN * 4)) / (ZONE_LEN * 4);
        const dawn = Math.max(smooth(0.8, 0.97, nightPos), me.dist > ZONE_LEN * 4 ? 1 - smooth(0, 0.05, nightPos) : 0);
        const biome = me.seg.biome;
        const inMine = biome === 2;
        const mist = biome === 1 ? 1 : 0;
        const fogCol = inMine ? '#0a0806' : lerpHex(mist ? '#1a2630' : '#0b1220', '#c89a8a', dawn * 0.85);
        fog.color = getColor(fogCol);
        fog.near = inMine ? 8 : mist ? 7 : 12 + dawn * 10;
        fog.far = inMine ? Math.min(q.far, 46) : mist ? q.far * 0.82 : q.far;
        moon.color = getColor(lerpHex('#a8bce8', '#ffc890', dawn));
        moon.intensity = inMine ? 0.05 : 1.05 + dawn * 0.5;
        ambient.color = getColor(inMine ? '#4a3828' : lerpHex(mist ? '#4a6080' : '#46588a', '#a89098', dawn));
        ambient.intensity = inMine ? 0.62 : 0.8 + dawn * 0.35;
        if (hud.skyDawn) hud.skyDawn.tint = rgba(1, 1, 1, dawn);
        // lightning over the cloud forest
        lightningT -= dt;
        if (lightningT <= 0) {
            lightningT = 9 + rnd() * 14;
            if (biome === 1 && running) {
                flashK = 0.9;
                setTimeout(() => sfx('thunder', 0.9, range(-0.6, 0.6)), 300 + rnd() * 900);
            }
        }
        flashK = Math.max(0, flashK - dt * 2.4);
        if (flashK > 0) {
            moon.intensity += flashK * 2.4;
            ambient.intensity += flashK * 0.8;
        }

        // ---------- the sky follows the camera (scaled with the field of view)
        const k = 1 / fovK;
        const skyX = ((-cam.transform.rotationY / TAU) * SKY_W - (SW / k) / 2) % SKY_W;
        const skyY = SKY_HORIZON - (SH / k) / 2 - Math.tan(clamp(cam.transform.rotationX, -1.3, 1.3)) * FOCAL;
        for (const s of [hud.sky, hud.skyDawn]) {
            if (!s) continue;
            s.width = SW / k;
            s.height = SH / k;
            s.transform.scaleX = s.transform.scaleY = k;
            s.tileOffset = { x: skyX, y: clamp(skyY, 0, SKY_H - SH / k) };
            s.visible = !inMine;
        }

        // ---------- lamps, fireflies, power-ups, the air
        const fw = fwdOf(me.seg);
        if (Math.floor(time * 8) !== Math.floor((time - dt) * 8) || needRebuild) placeLamps(pos.x, pos.z, fw.x, fw.z);
        let fn = 0;
        const viewR2 = (q.far + 6) ** 2;
        for (const f of flyList) {
            if (f.ref.taken) continue;
            const dx = f.x - pos.x;
            const dz = f.z - pos.z;
            if (dx * dx + dz * dz > viewR2 || fn >= flyCore.capacity) continue;
            f.ref.t += dt;
            let x = f.x;
            let y = f.y + Math.sin(time * 3 + f.ref.t) * 0.08;
            let z = f.z;
            if (me.candil > 0 && dx * dx + dz * dz < 36) {
                // drawn to the bright candil
                const pull = 1 - Math.sqrt(dx * dx + dz * dz) / 6;
                x += (flame.x - x) * pull * 0.5;
                y += (flame.y - y) * pull * 0.5;
                z += (flame.z - z) * pull * 0.5;
            }
            const blink = 0.75 + 0.25 * Math.sin(time * 6 + f.ref.t * 3);
            place.x = x; place.y = y; place.z = z; place.quaternion = null; place.rotationY = time * 2 + f.ref.t; place.rotationX = 0.6; place.rotation = 0;
            place.scaleX = place.scaleY = place.scaleZ = blink; place.tint = '#e8ff7a'; place.data = undefined;
            flyCore.set(fn, place);
            place.rotationY = cam.transform.rotationY; place.rotationX = cam.transform.rotationX; place.rotation = 0;
            place.scaleX = place.scaleY = place.scaleZ = 0.7 * blink;
            tintBox.r = 0.55 * blink; tintBox.g = 0.8 * blink; tintBox.b = 0.15 * blink; tintBox.a = 1;
            place.tint = tintBox;
            flyHalo.set(fn, place);
            fn++;
        }
        flyCore.count = fn;
        flyHalo.count = fn;
        let pn = 0;
        for (const p of powerList) {
            if (p.ref.taken || pn >= powerCore.capacity) continue;
            place.x = p.x; place.y = 1 + Math.sin(time * 2.5) * 0.15; place.z = p.z; place.quaternion = null;
            place.rotationY = time * 2; place.rotationX = 0.6; place.rotation = time;
            place.scaleX = place.scaleY = place.scaleZ = 1 + Math.sin(time * 6) * 0.1;
            place.tint = p.ref.kind === 'blanco' ? '#cfe8ff' : '#ffd060';
            powerCore.set(pn++, place);
            if (!paused && rnd() < 0.4) emit(gp, p.x + range(-0.3, 0.3), 1 + range(-0.3, 0.3), p.z + range(-0.3, 0.3), 0, range(0.3, 0.9), 0, range(0.4, 0.8), range(0.015, 0.03), p.ref.kind === 'blanco' ? 0.7 : 1, p.ref.kind === 'blanco' ? 0.85 : 0.8, p.ref.kind === 'blanco' ? 1 : 0.3, -0.2, 1);
        }
        powerCore.count = pn;
        // the air round her: fireflies over the coffee, motes in the mine, drizzle in the forest
        const ambN = Math.floor(AMBIENT * q.particles);
        for (let i = 0; i < ambP.length; i++) {
            const a = ambP[i]!;
            if (i >= ambN) continue;
            a.w += dt * 0.6;
            a.blink += dt * (1.5 + (i % 5) * 0.4);
            const rx = (((a.x - pos.x + 14) % 28) + 28) % 28 - 14;
            const rz = (((a.z - pos.z + 14) % 28) + 28) % 28 - 14;
            a.x += Math.sin(a.w) * dt * 0.3;
            a.z += Math.cos(a.w * 0.8) * dt * 0.3;
            const near = rx * rx + rz * rz < 3 ? 0 : 1;
            let s = a.s * near;
            let r = 0.75;
            let g = 1;
            let b = 0.3;
            let yy = a.y + Math.sin(a.w * 1.3) * 0.3;
            if (biome === 0 || biome === 3) {
                const on = Math.max(0, Math.sin(a.blink));
                s *= on * (1 - dawn);
                r = 0.8 * on;
                g = 1 * on;
                b = 0.25 * on;
            } else if (biome === 1) {
                // mist motes, pale and slow
                s *= 1.6;
                r = 0.18;
                g = 0.22;
                b = 0.26;
            } else {
                s *= 0.5;
                r = 0.5;
                g = 0.38;
                b = 0.22;
                yy = Math.min(yy, 3.2);
            }
            place.x = pos.x + rx; place.y = yy; place.z = pos.z + rz; place.quaternion = null; place.rotationY = a.w; place.rotationX = a.w; place.rotation = 0;
            place.scaleX = place.scaleY = place.scaleZ = s;
            tintBox.r = r; tintBox.g = g; tintBox.b = b; tintBox.a = 1;
            place.tint = tintBox; place.data = undefined;
            amb.set(i, place);
        }
        amb.count = ambN;
        if (running && biome === 1 && me.seg.kind !== 'puente') {
            // drizzle: streaks falling round the camera
            for (let k = 0; k < 2; k++) emit(gp, cam.transform.x + range(-8, 8) + fx * 6, range(4, 7), cam.transform.z + range(-8, 8) + fz * 6, range(-0.3, 0.3), -9, range(-0.3, 0.3), 0.7, 0.008, 0.16, 0.2, 0.25, 0, 0, 0, -50, 0.35);
        }
        if (running && me.speed > 14) {
            // wind streaks past the eye at speed
            const n = me.speed > 17 ? 2 : 1;
            for (let k = 0; k < n; k++) {
                const side = rnd() < 0.5 ? -1 : 1;
                emit(gp, pos.x + fx * 12 - fz * side * range(1.5, 3.5), range(0.4, 2.6), pos.z + fz * 12 + fx * side * range(1.5, 3.5), -fx * me.speed * 1.6, 0, -fz * me.speed * 1.6, 0.35, 0.006, 0.18, 0.2, 0.25, 0, 0, 0, -50, 0.9);
            }
        }
        if (warmFrames > WARM) {
            drawParticles(gp, glowP, paused ? 0 : dt, true);
            drawParticles(sp, solidP, paused ? 0 : dt, false);
        } else {
            // warm-up: one of each drawn in front of the camera
            place.x = cam.transform.x + fx * 1.5; place.y = cam.transform.y - 0.3; place.z = cam.transform.z + fz * 1.5; place.quaternion = null;
            place.scaleX = place.scaleY = place.scaleZ = 0.02; place.tint = '#ffffff'; place.rotationX = place.rotationY = place.rotation = 0;
            glowP.set(0, place);
            solidP.set(0, place);
            const rich = warmFrames <= WARM / 2;
            moon.castShadow = rich;
            for (const m of perPixelMats) m.perPixel = rich;
            if (bloomFilter) bloomFilter.enabled = rich;
            if (warmFrames === WARM) {
                glowP.count = solidP.count = 0;
                applyQuality(adaptive.level);
            }
        }

        // ---------- sound: the wind with the speed, the river under the bridges, crickets at night
        if (!MUTE) {
            const vol = paused ? 0 : 1;
            wind.setVolume(vol * (running ? 0.05 + smooth(8, 20, me.speed) * 0.4 : 0.06));
            wind.setRate(0.8 + me.speed * 0.025);
            river.setVolume(vol * (me.seg.kind === 'puente' ? 0.5 : nextSeg(me.seg)?.kind === 'puente' ? 0.2 : 0));
            crickets.setVolume(vol * (biome === 0 ? 0.35 : biome === 3 ? 0.15 : 0) * (1 - dawn));
            breath.setVolume(vol * (state === 'corriendo' ? smooth(0.3, 0.9, danger) * 0.5 : 0));
            breath.setRate(0.6 + danger * 0.3);
            if (running && danger > 0.55) {
                heartT -= dt;
                if (heartT <= 0) {
                    heartT = 0.75 - danger * 0.25;
                    sfx('heart', 0.7 * danger);
                }
                chainT -= dt;
                if (chainT <= 0) {
                    chainT = 0.45 + rnd() * 0.4;
                    sfx('chain', 0.6 * danger, range(-0.3, 0.3), 0.9 + rnd() * 0.2);
                }
                growlT -= dt;
                if (growlT <= 0) {
                    growlT = 2 + rnd() * 2;
                    sfx('growl', 0.8 * danger);
                }
            }
            if (running && inMine) {
                dripT -= dt;
                if (dripT <= 0) {
                    dripT = 0.8 + rnd() * 2.5;
                    sfx('drip', 0.5, range(-0.8, 0.8), 0.8 + rnd() * 0.5);
                }
            }
        }
        musicUpdate(dt);

        // ---------- the HUD
        const fade = state === 'historia' ? Math.max(0.15, 1 - stateT * 0.6) * (page === 0 ? 1 : 0.4) : state === 'resultado' ? 0.55 : state === 'caido' ? clamp((stateT - 1) * 0.5, 0, 0.55) : 0;
        if (hud.fade) hud.fade.tint = rgba(0, 0, 0, state === 'historia' ? Math.min(0.55, fade) : fade);
        const inRun = state === 'corriendo' && !paused;
        for (const s of [hud.dist, hud.flyIcon, hud.flies, hud.score, hud.place]) if (s) s.visible = inRun || state === 'caido';
        setText(hud.dist, `${Math.floor(me.dist)} m`);
        setText(hud.flies, `${stats.flies}`);
        setText(hud.score, `${Math.floor(stats.score)} pts`);
        const hour = HOURS[Math.min(6, Math.floor(nightPos * 6.0))]!;
        setText(hud.place, `${BIOME_NAMES[biome]} · ${hour}`);
        const power = me.shield > 0 ? me.shield / 15 : me.candil > 0 ? me.candil / 12 : 0;
        for (const s of [hud.powerBack, hud.powerBar, hud.powerName]) if (s) s.visible = inRun && power > 0;
        if (hud.powerBar) {
            hud.powerBar.width = 62 * power;
            hud.powerBar.tint = getColor(me.shield > 0 ? '#cfe8ff' : '#ffd060');
        }
        setText(hud.powerName, me.shield > 0 ? 'Cadejo Blanco' : me.candil > 0 ? 'Candil de luz' : '');
        // the cadejo close: the screen's edge goes red and dark
        if (hud.vignette) {
            const d = inRun || state === 'caido' ? smooth(0.2, 1, danger) : 0;
            hud.vignette.tint = rgba(0.55 + d * 0.45, 0.05, 0.05, d * (0.75 + Math.sin(time * 7) * 0.15) + (inMine ? 0.25 : 0.12));
        }
        if (hud.flash) hud.flash.tint = rgba(0.85, 0.9, 1, flashK * 0.55);
        // hints, the first time a corner comes
        hintT += dt;
        const len = me.seg.n * CELL;
        const nearCorner = inRun && me.s > len - 12 && me.s < len;
        setText(hud.hint, nearCorner && runT < 40 ? (me.seg.turn === 1 ? 'curva a la derecha →' : '← curva a la izquierda') : '');
        bannerT -= dt;
        let b1 = bannerT > 0 && inRun ? banner[0]! : '';
        let b2 = bannerT > 0 && inRun ? banner[1]! : '';
        let b3 = bannerT > 0 && inRun ? banner[2]! : '';
        if (state === 'caido' && stateT > 0.5) {
            b1 = causeOfDeath === 'alcanzada' ? '¡Te alcanzó el Cadejo!' : causeOfDeath === 'caida' ? '¡Te caíste!' : causeOfDeath === 'esquina' ? '¡No doblaste a tiempo!' : '¡Chocaste!';
            b2 = '';
            b3 = '';
        }
        if (state === 'resultado') {
            const total = Math.floor(stats.score);
            b1 = total >= record && total > 0 ? '¡Nuevo récord!' : 'Fin de la carrera';
            b2 = `${Math.floor(me.dist)} m · ${stats.flies} luciérnagas · ${total} pts`;
            b3 = `récord ${record} pts · noches superadas ${stats.nights}`;
        }
        if (paused) b1 = b2 = b3 = '';
        const top = state === 'corriendo';
        if (hud.banner && hud.banner2 && hud.banner3) {
            hud.banner.transform.y = SY + (top ? 44 : SH / 2 - 44);
            hud.banner2.transform.y = SY + (top ? 60 : SH / 2 - 26);
            hud.banner3.transform.y = SY + (top ? 71 : SH / 2 - 14);
        }
        setText(hud.banner, b1);
        setText(hud.banner2, b2);
        setText(hud.banner3, b3);
        // the story's box
        const tale = state === 'historia' ? STORY : null;
        showBox(!!tale && !!tale[page]);
        if (tale && tale[page]) {
            const p = tale[page]!;
            setText(hud.who, p.who);
            setText(hud.say, p.text.slice(0, Math.floor(pageT * 45)));
            setText(hud.next, Math.floor(pageT * 45) >= p.text.length ? (Math.floor(time * 2) % 2 ? 'A >' : 'A  >') : '');
        }
        const titleOn = state === 'historia' && page === 0;
        for (const s of [hud.title, hud.title2, hud.title3]) if (s) s.visible = titleOn;
        const menuOn = menuItems.length > 0;
        if (hud.menuBack) {
            hud.menuBack.visible = menuOn;
            hud.menuBack.height = 20 + menuItems.length * 14 + (paused ? 14 : 0);
            hud.menuBack.transform.y = SY + SH / 2 + (paused ? 0 : 34);
        }
        hud.menu?.forEach((m, i) => {
            const item = i === 0 && paused ? 'Pausa' : menuItems[i - (paused ? 1 : 0)];
            m.visible = menuOn && !!item;
            m.transform.y = SY + SH / 2 + (paused ? -42 + i * 14 : 34 - menuItems.length * 7 + 4 + i * 14);
            if (item) {
                const sel = i - (paused ? 1 : 0) === menuSel && !(paused && i === 0);
                setText(m, sel ? '> ' + item + ' <' : item);
                m.tint = getColor(paused && i === 0 ? '#ff8a6a' : sel ? '#ffd27a' : '#e8e8dc');
            }
        });
        if (hud.perf && hud.perfBack) {
            hud.perf.visible = hud.perfBack.visible = showPerf;
            if (showPerf && Math.floor(time * 4) !== Math.floor((time - dt) * 4)) {
                const s = monitor.recent(120);
                const hz = Math.round(1000 / monitor.refresh);
                setText(
                    hud.perf,
                    `${s.fps.toFixed(0)} fps  ${s.media.toFixed(1)} ms (${hz} Hz) · lógica ${logicMs.toFixed(1)} ms\np95 ${s.p95.toFixed(1)}  p99 ${s.p99.toFixed(1)}  tirones ${s.tirones.toFixed(1)}%\n${QUALITY[adaptive.level]!.name} ${adaptive.fixed ? '(fija)' : '(auto)'} · ${viewW(q.scale)}x${viewH(q.scale)} · ${game.getBackend() === 'WEBGPU' ? 'WebGPU' : 'WebGL2'}`,
                );
            }
        }
        if (warmFrames <= WARM) for (const s2 of [hud.skyDawn, hud.flash, hud.vignette]) if (s2) s2.tint = rgba(1, 1, 1, 0.01);
        logicMs += (performance.now() - t0 - logicMs) * 0.05;
    });
    let heartT = 0;
    let chainT = 0;
    let growlT = 2;
    let dripT = 1;
    return createScene();
};
