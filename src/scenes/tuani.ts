// COPA TUANI: a 3D kart race, original to this console.
//
// The patron saint festivities, and for the first time a cup of kart races across Nicaragua: the
// beach of San Juan del Sur, the streets of Granada, the coffee farms of Matagalpa and the crater of
// the Masaya at night. Six drivers, three laps a track, and the prize is a giant quesillo. Hold B
// in a bend to drift and charge a turbo (blue sparks, then orange); burst the piñatas hanging
// across the road for a power: a chilli that burns rubber, jocotes to throw, a festival rocket that
// finds the kart ahead, cooking oil left on the road.
//
// The 3D is drawn the way Noche de Cadejos draws it (src/arcade/calidad.ts): into a picture whose
// size follows what the device can do, with shadows, bloom and scenery stepping with it. Each track
// is built when the scene starts (the race between tracks restarts the scene with what comes next).
import {
    createGeometry, createMaterial, createMesh, createMeshInstances, createScene, createSprite, createSpriteTexture, createText, getColor, mergeGeometries, resizeSpriteTexture,
    useActions, useAmbientLight, useCamera3d, useCleanup, useConeGeometry, useCubeGeometry, useCylinderGeometry, useDirectionalLight, useFog, useGame, useKeyboard,
    usePlaneGeometry, usePointLight, usePointer, useScene, useScreenSpace, useSelf, useSong, useSound, useSpawn, useSphereGeometry, useUpdate, useWorldOffScreen,
} from 'nacatamalon';
import type { TCamera3d, TGeometry, TMeshInstancePlacement, TMeshInstances, TMeshMaterial, TPointLight, TSprite, TText } from 'nacatamalon';
import { bloom, useFilter } from 'nacatamalon/effects';
import { compileShader, composerFbm, composerMix, composerMul, composerAdd, composerSmoothstep, composerSwizzle, composerTime, composerVec2, composerVec3, composerVec4, composerWorldPos, composerSin, composerX, composerZ, unlitLighting } from 'nacatamalon/shader';
import { createPixelTexture, normalsFromHeight } from 'nacatamalon/pixels';
import { MOBILE, SX, SY, joystick, sobreControl } from '../layout';
import { salirAlMenu, marcarJuego } from '../orientacion';
import { SCREEN_H, SCREEN_W } from '../screen';
import {
    ITEM_NAMES, SKY_H, SKY_HORIZON, SKY_W, SUN, paintAsh, paintAsphalt, paintBanner, paintBasalt, paintChecker, paintCobbles, paintDirtRoad, paintFace, paintGrass,
    paintItem, paintKerb, paintMap, paintPad, paintSand, paintSidewalk, paintSky, paintSpot, paintVignette, paintWall,
} from '../arcade/tuani-art';
import type { TFace, TItem } from '../arcade/tuani-art';
import { TRACKS, buildTrack, nearest } from '../arcade/tuani-tracks';
import type { TTrack } from '../arcade/tuani-tracks';
import { LAYER, TRACK_MUSIC, tuaniSong } from '../arcade/tuani-music';
import { createAdaptive, createMonitor } from '../arcade/calidad';
import { decay, sound, sweep } from '../arcade/synth';
import { tuaniStore } from '../arcade/tuani-store';
import { memoryStore } from '../store';

const SW = SCREEN_W;
const SH = SCREEN_H;
const TAU = Math.PI * 2;
const QUERY = new URLSearchParams(location.search);
// test params: ?juego=tuani&jugar starts a race at once (&pista=0..3, &piloto=0..5, &cc=0..2),
// &auto lets the computer drive you, &vueltas=N laps, &calidad=0..7, &perf, &mudo, &dios (nothing
// hits you), &resultado (straight to a race's results), &podio (the cup's end)
const AUTO = QUERY.has('auto');
const GOD = QUERY.has('dios');
const MUTE = QUERY.has('mudo');
const FIXED_Q = QUERY.has('calidad') ? Math.max(0, Math.min(7, Math.floor(Number(QUERY.get('calidad'))))) : -1;
const qNum = (k: string, max: number) => (QUERY.has(k) ? Math.max(0, Math.min(max, Math.floor(Number(QUERY.get(k)) || 0))) : -1);

/** Pixels of the sky picture per radian: the world turns at the sky's rate at this field of view. */
const FOCAL = SKY_W / TAU;
const FOV_BASE = (2 * Math.atan(SH / 2 / FOCAL) * 180) / Math.PI;

// ---------------------------------------------------------------- the quality ladder (as Noche de Cadejos)

type TQuality = { name: string; scale: number; shadows: boolean; bloom: boolean; perPixel: boolean; veg: number; particles: number; far: number; shadowArea: number };
const QUALITY: TQuality[] = [
    { name: 'mínima', scale: 0.5, shadows: false, bloom: false, perPixel: false, veg: 0.35, particles: 0.35, far: 120, shadowArea: 40 },
    { name: 'baja', scale: 0.625, shadows: false, bloom: false, perPixel: false, veg: 0.5, particles: 0.5, far: 150, shadowArea: 40 },
    { name: 'media', scale: 0.75, shadows: false, bloom: true, perPixel: false, veg: 0.7, particles: 0.7, far: 180, shadowArea: 40 },
    { name: 'alta', scale: 1, shadows: true, bloom: true, perPixel: true, veg: 0.85, particles: 0.85, far: 210, shadowArea: 40 },
    { name: 'muy alta', scale: 1, shadows: true, bloom: true, perPixel: true, veg: 1, particles: 1, far: 240, shadowArea: 48 },
    { name: 'ultra', scale: 1.5, shadows: true, bloom: true, perPixel: true, veg: 1, particles: 1, far: 260, shadowArea: 56 },
    { name: 'máxima', scale: 2, shadows: true, bloom: true, perPixel: true, veg: 1, particles: 1, far: 280, shadowArea: 60 },
    // EXPERIMENTAL, as in the other 3D games: máxima doubled, only chosen by hand, never saved
    { name: 'EXPERIMENTAL', scale: 4, shadows: true, bloom: true, perPixel: true, veg: 1, particles: 2, far: 500, shadowArea: 120 },
];
const TOP_Q = QUALITY.length - 2;
const EXP_Q = QUALITY.length - 1;

// ---------------------------------------------------------------- the drivers

type TPilot = TFace & { name: string; who: string; body: string; speed: number; accel: number; turn: number };
const PILOTS: TPilot[] = [
    { name: 'Mincho', who: 'Vende raspados en el parque central.', body: '#e8302a', shirt: '#2a6ad8', skin: '#c88a5a', hair: '#2a1a14', hat: '#e8302a', kind: 'gorra', speed: 3, accel: 3, turn: 3 },
    { name: 'Doña Leti', who: 'La reina de la fritanga del barrio.', body: '#ff8a1a', shirt: '#f0e0c0', skin: '#b87a4a', hair: '#1a1210', hat: '#e8384a', kind: 'moño', speed: 4, accel: 2, turn: 3 },
    { name: 'Chayo', who: 'Taxista de Masaya. Nunca frena.', body: '#f0c020', shirt: '#2a2a30', skin: '#a86a40', hair: '#3a2418', hat: '#e0cc8a', kind: 'sombrero', speed: 4, accel: 3, turn: 2 },
    { name: 'Profe Fermín', who: 'Enseña física, y la aplica en las curvas.', body: '#2a8ae8', shirt: '#e8e8e0', skin: '#d8a070', hair: '#c8c8c8', hat: '#2a2a2a', kind: 'lentes', speed: 2, accel: 4, turn: 4 },
    { name: 'Tito', who: 'Mecánico. Armó su kart con chatarra.', body: '#8a4ae0', shirt: '#3a5a8a', skin: '#9a6040', hair: '#1a1a1a', hat: '#2ab0a0', kind: 'casco', speed: 3, accel: 4, turn: 2 },
    { name: 'La Gigantona', who: 'Bailó en León toda su vida. Ahora corre.', body: '#f07ab0', shirt: '#f8f0f8', skin: '#f6ece6', hair: '#1a1210', hat: '#f0c020', kind: 'gigantona', speed: 5, accel: 1, turn: 3 },
];
const SPEEDS = [
    { name: 'Tranquilo', top: 20, ai: 0.86, drift: 0.25 },
    { name: 'Rápido', top: 24, ai: 0.94, drift: 0.55 },
    { name: 'Tuani', top: 28, ai: 1.0, drift: 0.85 },
];
const POINTS = [10, 8, 6, 4, 2, 1];
const KARTS = 6;

// ---------------------------------------------------------------- the story

const STORY = [
    { who: '', text: 'Fiestas patronales. Por primera vez, en Nicaragua se corre la Copa Tuani: cuatro carreras de karts, de la playa al volcán.' },
    { who: '', text: 'El premio está en la tarima, bajo una manta: un quesillo gigante, del tamaño de una llanta, con su crema y su cebolla.' },
    { who: 'El locutor, por la radio', text: '¡Buenas, buenas, Nicaragua! Seis pilotos, cuatro pistas y un solo quesillo. ¡Que se arme la Copa Tuani!' },
    { who: 'El locutor', text: 'Reventá las piñatas para sacar poderes. Y en las curvas, derrapá con B: entre más largo el derrape, más turbo al soltarlo.' },
];

// ---------------------------------------------------------------- what goes from one race to the next

/** The scene restarts for every race; this carries the cup along (and the choices made). */
const session = {
    mode: 'titulo' as 'titulo' | 'copa' | 'libre',
    track: 0,
    pilot: 0,
    cc: 0,
    /** Points so far in the cup, by driver. */
    points: [0, 0, 0, 0, 0, 0],
    /** The race to open with: the title screen, or straight onto the grid. */
    next: 'titulo' as 'titulo' | 'carrera' | 'podio' | 'pilotos',
    first: true,
};

// ---------------------------------------------------------------- sounds (worked out sample by sample)

const SOUNDS = {
    beep: () => sound({ len: 0.22, freq: () => 660, wave: 'square', duty: 0.5, env: decay(1.2), vol: 0.22 }),
    go: () => sound({ len: 0.6, freq: () => 1320, wave: 'square', duty: 0.5, env: decay(0.8), vol: 0.22 }, { len: 0.6, freq: () => 660, wave: 'square', duty: 0.25, env: decay(0.9), vol: 0.12 }),
    blip: () => sound({ len: 0.05, freq: () => 1320, duty: 0.25, env: decay(2), vol: 0.12 }),
    tick: () => sound({ len: 0.03, freq: () => 2400, wave: 'square', duty: 0.125, env: decay(3), vol: 0.07 }),
    pop: () => sound({ len: 0.25, noise: () => 1, noiseTone: (t) => 0.8 - t * 0.6, env: decay(2.4), vol: 0.45 }, { len: 0.3, freq: sweep(500, 1400, 0.4), wave: 'tri', env: decay(1.6), vol: 0.15 }),
    got: () => sound(...[0, 4, 7, 12].map((k, i) => ({ len: 0.08 * (i + 1) + 0.12, freq: (t: number) => (t * (0.08 * (i + 1) + 0.12) < 0.08 * i ? 0 : 880 * Math.pow(2, k / 12)), wave: 'sine' as const, env: (t: number) => (t * (0.08 * (i + 1) + 0.12) < 0.08 * i ? 0 : Math.pow(1 - t, 0.8)), vol: 0.14 }))),
    boost: () => sound({ len: 0.8, noise: () => 1, noiseTone: (t) => 0.15 + t * 0.5, env: (t) => Math.min(1, t * 8) * Math.pow(1 - t, 1.2), vol: 0.45 }, { len: 0.8, freq: sweep(180, 520, 0.6), wave: 'saw', env: (t) => Math.min(1, t * 8) * (1 - t), vol: 0.12 }),
    miniturbo: () => sound({ len: 0.4, noise: () => 1, noiseTone: (t) => 0.3 + t * 0.4, env: decay(1.6), vol: 0.38 }, { len: 0.25, freq: sweep(400, 900), wave: 'square', duty: 0.25, env: decay(1.8), vol: 0.1 }),
    hop: () => sound({ len: 0.12, freq: sweep(300, 520), wave: 'tri', env: decay(2), vol: 0.18 }),
    throw: () => sound({ len: 0.25, noise: () => 1, noiseTone: (t) => 0.5 - t * 0.3, env: (t) => Math.sin(t * Math.PI), vol: 0.3 }),
    rocket: () => sound({ len: 1.2, noise: () => 1, noiseTone: (t) => 0.6 + Math.sin(t * 40) * 0.1, env: (t) => Math.min(1, t * 10) * (1 - t), vol: 0.32 }, { len: 1.2, freq: (t) => 900 + t * 900, wave: 'square', duty: 0.125, env: (t) => (1 - t) * 0.5, vol: 0.08 }),
    boom: () => sound({ len: 0.9, noise: () => 1, noiseTone: (t) => 0.5 - t * 0.45, env: decay(1.3), vol: 0.6 }, { len: 0.5, freq: sweep(140, 35), wave: 'sine', env: decay(1.2), vol: 0.6 }),
    splat: () => sound({ len: 0.3, noise: () => 1, noiseTone: (t) => 0.2 + t * 0.2, env: decay(2), vol: 0.4 }, { len: 0.2, freq: sweep(200, 90), wave: 'sine', env: decay(1.5), vol: 0.3 }),
    spin: () => sound({ len: 0.9, freq: (t) => 700 - t * 500 + Math.sin(t * 60) * 80, wave: 'tri', env: (t) => Math.min(1, t * 10) * (1 - t), vol: 0.22 }, { len: 0.9, noise: () => 1, noiseTone: () => 0.6, env: (t) => (1 - t) * 0.6, vol: 0.2 }),
    bump: () => sound({ len: 0.18, noise: () => 1, noiseTone: () => 0.2, env: decay(2.2), vol: 0.45 }, { len: 0.12, freq: sweep(120, 60), wave: 'sine', env: decay(1.5), vol: 0.4 }),
    lap: () => sound(...[0, 7, 12].map((k, i) => ({ len: 0.5, freq: (t: number) => (t * 0.5 < 0.1 * i ? 0 : 784 * Math.pow(2, k / 12)), wave: 'square' as const, duty: 0.25, env: (t: number) => (t * 0.5 < 0.1 * i ? 0 : Math.pow(1 - t, 1.2)), vol: 0.09 }))),
    fanfare: () =>
        sound(
            ...[0, 4, 7, 12, 7, 12, 16].map((k, i) => ({
                len: 1.6,
                freq: (t: number) => (t * 1.6 < 0.14 * i ? 0 : t * 1.6 > 0.14 * i + (i === 6 ? 0.8 : 0.13) ? 0 : 523 * Math.pow(2, k / 12)),
                wave: 'square' as const,
                duty: 0.25,
                env: () => 1,
                vol: 0.08,
            })),
        ),
    cheer: () => sound({ len: 1.8, noise: () => 1, noiseTone: (t) => 0.35 + Math.sin(t * 30) * 0.05, env: (t) => Math.min(1, t * 5) * Math.pow(1 - t, 0.7), vol: 0.35 }),
    wrong: () => sound({ len: 0.3, freq: () => 220, wave: 'square', duty: 0.5, env: decay(1.5), vol: 0.15 }),
};

/** A loop: the engine's hum (a two-stroke putt-putt), or wind / screech noise. */
const engineLoop = () => {
    const rate = 22050;
    const n = Math.floor(rate * 0.5);
    const s = new Float32Array(n);
    const f = 90; // fits a whole number of cycles in 0.5 s
    let seed = 99;
    for (let i = 0; i < n; i++) {
        const t = i / rate;
        const ph = (t * f) % 1;
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        const nz = (seed / 0x7fffffff) * 2 - 1;
        const pulse = Math.pow(1 - ph, 6);
        s[i] = (ph * 2 - 1) * 0.35 + Math.sin(TAU * f * 2 * t) * 0.15 + pulse * nz * 0.5;
    }
    return { samples: s, sampleRate: rate };
};
const noiseLoop = (seconds: number, tone: number) => {
    const rate = 22050;
    const n = Math.floor(seconds * rate);
    const samples = new Float32Array(n);
    let lp = 0;
    let seed = 777;
    for (let i = 0; i < n; i++) {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        lp += ((seed / 0x7fffffff) * 2 - 1 - lp) * tone;
        samples[i] = lp * (1.2 + (1 - tone) * 2);
    }
    const f = 1500;
    for (let i = 0; i < f; i++) {
        const t = i / f;
        samples[i] = samples[i]! * t + samples[n - f + i]! * (1 - t);
    }
    return { samples: samples.subarray(0, n - f), sampleRate: rate };
};
const screechLoop = () => {
    const rate = 22050;
    const n = Math.floor(rate * 0.6);
    const s = new Float32Array(n);
    let seed = 5;
    let lp = 0;
    for (let i = 0; i < n; i++) {
        const t = i / rate;
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        lp += ((seed / 0x7fffffff) * 2 - 1 - lp) * 0.5;
        s[i] = Math.sin(TAU * (1500 + Math.sin(t * TAU * 5) * 60) * t) * 0.25 + lp * 0.35;
    }
    return { samples: s, sampleRate: rate };
};

// ---------------------------------------------------------------- small maths

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
let rngSeed = 1;
const rnd = () => {
    rngSeed = (rngSeed * 1664525 + 1013904223) >>> 0;
    return rngSeed / 4294967296;
};
const range = (a: number, b: number) => a + (b - a) * rnd();
const rgba = (r: number, g: number, b: number, a: number) => ({ r, g, b, a });
/** 1ro, 2do, 3ro, 4to... (the console's letters have no º). */
const ordinal = (k: number) => k + (k === 1 || k === 3 ? 'ro' : k === 2 ? 'do' : 'to');
const clock = (t: number) => {
    const m = Math.floor(t / 60);
    const s = t - m * 60;
    return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2);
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
const TMPQ1 = qNew();
const TMPQ2 = qNew();
/** A turn of `yaw` about y, then `pitch` about x, then `roll` about z, in the body's own axes. */
const qYPR = (out: Q, yaw: number, pitch: number, roll: number) => {
    qMul(out, qAxis(TMPQ1, 0, 1, 0, yaw), qAxis(TMPQ2, 1, 0, 0, pitch));
    return qMul(out, out, qAxis(TMPQ1, 0, 0, 1, roll));
};

/** A 3D material (the engine's createMaterial also makes sprite materials, so its type is wider). */
const mat = (o: Record<string, unknown>) => createMaterial({ shader: 'mesh3d', ...o } as Parameters<typeof createMaterial>[0]) as TMeshMaterial;

// ---------------------------------------------------------------- the scene

type TKart = {
    id: number;
    pilot: number;
    ai: boolean;
    x: number;
    y: number;
    z: number;
    /** Heading: the kart faces (sin h, cos h). */
    h: number;
    vx: number;
    vz: number;
    speed: number;
    steer: number;
    drift: number;
    charge: number;
    boost: number;
    spin: number;
    spinDir: number;
    hop: number;
    idx: number;
    side: number;
    lap: number;
    half: boolean;
    prog: number;
    finished: boolean;
    finishT: number;
    place: number;
    item: TItem | null;
    count: number;
    roulette: number;
    itemT: number;
    lapT: number;
    best: number;
    wheel: number;
    pitch: number;
    lean: number;
    offroad: boolean;
    kerb: boolean;
    bodyYaw: number;
    // the computer's driving
    line: number;
    lineT: number;
    aiDrift: number;
    wantBoxes: boolean;
    wrongT: number;
    stuckT: number;
};

type TShot = { kind: 'jocote' | 'cohete'; x: number; y: number; z: number; vx: number; vz: number; idx: number; life: number; bounces: number; owner: number; target: number; side: number };
type TOil = { x: number; y: number; z: number; life: number; owner: number };
type TBox = { idx: number; side: number; x: number; y: number; z: number; out: number; spin: number };
type TPart = { x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; r: number; g: number; b: number; grav: number; drag: number };

export const Tuani = () => {
    const actions = useActions();
    const keys = useKeyboard();
    const pointer = usePointer();
    const scene = useScene();
    const game = useGame();
    marcarJuego('tuani');
    rngSeed = 20261217;

    // ---------- what this run of the scene is: test params first, then the session
    if (session.first) {
        session.first = false;
        session.pilot = tuaniStore.state.piloto ?? 0;
        session.cc = tuaniStore.state.cc ?? 0;
        if (QUERY.has('jugar') || AUTO || QUERY.has('pista') || QUERY.has('resultado') || QUERY.has('podio')) {
            session.mode = 'libre';
            session.next = QUERY.has('podio') ? 'podio' : 'carrera';
            if (QUERY.has('podio')) {
                session.mode = 'copa';
                session.points = [34, 28, 22, 16, 9, 5];
            }
        }
        if (qNum('pista', 3) >= 0) session.track = qNum('pista', 3);
        if (qNum('piloto', 5) >= 0) session.pilot = qNum('piloto', 5);
        if (qNum('cc', 2) >= 0) session.cc = qNum('cc', 2);
    }
    const LAPS = QUERY.has('vueltas') ? Math.max(1, Math.min(9, Number(QUERY.get('vueltas')) || 3)) : 3;
    const track: TTrack = buildTrack(TRACKS[session.track]!);
    const look = track.def.look;
    const N = track.n;
    const HALF = track.half;
    const KERB = HALF + 1.4;
    const WALL = HALF + 6.5;
    const SPD = SPEEDS[session.cc]!;

    const monitor = createMonitor();
    const startQ = FIXED_Q >= 0 ? FIXED_Q : clamp(tuaniStore.state.cal ?? 3, 0, 4);
    let q = QUALITY[startQ]!;
    let showPerf = QUERY.has('perf') || !!tuaniStore.state.perf;

    // ---------- the 3D view, at the resolution the quality asks
    useWorldOffScreen();
    const eye: { cam: TCamera3d | null } = { cam: null };
    const Eye = () => {
        eye.cam = useCamera3d({ projection: 'perspective', fov: FOV_BASE, near: 0.1, far: q.far + 20, transform: { x: 0, y: 3, z: -6 } });
    };
    const viewW = (s: number) => Math.round(SW * s);
    const viewH = (s: number) => Math.round(SH * s);
    const view = createSpriteTexture({ width: viewW(q.scale), height: viewH(q.scale), sees: 'world', background: 'rgba(0,0,0,0)', key: 'tuani-view' }, Eye);

    // ---------- pictures
    const tex = (p: Parameters<typeof createPixelTexture>[0], key: string, mipmaps = false) => createPixelTexture(p, { key: 'tu-' + key, mipmaps });
    const road = look === 'playa' ? paintAsphalt(true) : look === 'granada' ? paintCobbles() : look === 'cafetal' ? paintDirtRoad() : paintBasalt();
    const kerb = look === 'volcan' ? paintKerb('#f0c020', '#1a1a1a') : look === 'cafetal' ? paintKerb('#f0f0e8', '#2a8a3a') : paintKerb('#e8302a', '#f4f2ea');
    const wall = paintWall(look === 'playa' ? 'llantas' : look === 'granada' ? 'adobe' : look === 'cafetal' ? 'cerca' : 'roca');
    const T = {
        road: tex(road.p, look + '-road', true),
        roadN: tex(normalsFromHeight(road.h, { depth: 2, wrap: true }), look + '-road-n'),
        roadG: 'g' in road ? tex((road as { g: Parameters<typeof createPixelTexture>[0] }).g, look + '-road-g') : null,
        kerb: tex(kerb.p, look + '-kerb', true),
        kerbN: tex(normalsFromHeight(kerb.h, { depth: 2, wrap: true }), look + '-kerb-n'),
        wall: tex(wall.p, look + '-wall', true),
        wallN: tex(normalsFromHeight(wall.h, { depth: 2, wrap: true }), look + '-wall-n'),
        ground: tex(look === 'playa' ? paintSand() : look === 'granada' ? paintGrass('seco') : look === 'cafetal' ? paintGrass('monte') : paintAsh(), look + '-ground', true),
        verge: tex(look === 'playa' ? paintSand(true) : look === 'granada' ? paintSidewalk() : look === 'cafetal' ? paintGrass('verde') : paintAsh(), look + '-verge', true),
        sky: tex(paintSky(look), 'sky-' + look),
        checker: tex(paintChecker(), 'checker'),
        banner: tex(paintBanner(), 'banner'),
        pad: tex(paintPad(), 'pad'),
        spot: tex(paintSpot(32, 1.6), 'spot'),
        vignette: tex(paintVignette(SW / 2, SH / 2), 'vignette-' + SH),
        items: Object.fromEntries((['chile', 'jocote', 'triple', 'cohete', 'aceite', 'nada'] as const).map((k) => [k, tex(paintItem(k), 'item-' + k)])) as Record<TItem | 'nada', ReturnType<typeof tex>>,
        faces: PILOTS.map((p, i) => tex(paintFace(p), 'face-' + i)),
        maps: TRACKS.map((d, i) => {
            const m = paintMap(i === session.track ? track : buildTrack(d), 56);
            return { t: tex(m.p, 'map-' + d.id), k: m.k, cx: m.cx, cz: m.cz };
        }),
    };
    const MAP = T.maps[session.track]!;

    // ---------- light and air
    const LIGHT = {
        playa: { fog: '#a8d0ec', fogNear: 150, sun: '#fff4dc', sunI: 1.15, amb: '#8ab0d8', ground: '#c8b088', ambI: 0.75, el: 0.95 },
        granada: { fog: '#e8a080', fogNear: 70, sun: '#ffc890', sunI: 1.05, amb: '#8a78a8', ground: '#a08060', ambI: 0.7, el: 0.38 },
        cafetal: { fog: '#c8d0d0', fogNear: 45, sun: '#f0f0e8', sunI: 0.85, amb: '#9aaab8', ground: '#5a7040', ambI: 0.85, el: 0.8 },
        volcan: { fog: '#1a0c0c', fogNear: 30, sun: '#ff9a6a', sunI: 0.6, amb: '#6a5a7a', ground: '#4a2214', ambI: 0.75, el: 0.5 },
    }[look];
    const fog = useFog({ color: LIGHT.fog, near: LIGHT.fogNear, far: q.far });
    useAmbientLight({ color: LIGHT.amb, ground: LIGHT.ground, intensity: LIGHT.ambI });
    const sunAz = SUN[look][0] * TAU;
    const sun = useDirectionalLight({
        color: LIGHT.sun, intensity: LIGHT.sunI, ambient: 0.1, castShadow: q.shadows, shadowArea: q.shadowArea, shadowDistance: 60, shadowStrength: look === 'volcan' ? 0.5 : 0.65,
        transform: { rotationY: Math.PI - sunAz, rotationX: -LIGHT.el },
    });
    // at night: a lamp on the player's kart, and a pool of lights moved to the nearest lava
    const kartLamp = usePointLight({ color: '#ffd8a0', intensity: look === 'volcan' ? 2.2 : 0, range: 24, ambient: 0 });
    const LAVA_LIGHTS = 6;
    const lavaLights: TPointLight[] = Array.from({ length: LAVA_LIGHTS }, () => usePointLight({ color: '#ff5a1a', intensity: 0, range: 18, ambient: 0 }));
    const boomLight = usePointLight({ color: '#ffb040', intensity: 0, range: 12, ambient: 0 });

    // ---------- materials
    const pp = q.perPixel;
    const M = (o: Record<string, unknown>) => mat(o);
    const roadMat = M({ texture: T.road, normalMap: { texture: T.roadN, strength: 1 }, perPixel: pp, ...(T.roadG ? { emissiveTexture: T.roadG, emissive: '#8a3410' } : {}), specular: look === 'granada' ? '#302820' : '#202020', shininess: 12 });
    const kerbMat = M({ texture: T.kerb, normalMap: { texture: T.kerbN, strength: 1 }, perPixel: pp });
    const wallMat = M({ texture: T.wall, normalMap: { texture: T.wallN, strength: 1 }, perPixel: pp, cull: 'none' });
    const vergeMat = M({ texture: T.verge });
    const groundMat = M({ texture: T.ground });
    const plainMat = M({ tint: '#ffffff' });
    const shinyMat = M({ tint: '#ffffff', specular: '#c0c0c0', shininess: 40, perPixel: pp });
    const checkerMat = M({ texture: T.checker });
    const bannerMat = M({ texture: T.banner, cull: 'none' });
    const padMat = M({ texture: T.pad, emissiveTexture: T.pad, emissive: '#ffffff', lighting: unlitLighting() });
    const glowMat = M({ blend: 'additive', lighting: unlitLighting() });
    const blobMat = M({ texture: T.spot, tint: '#000000', transparent: true, depthWrite: false, lighting: unlitLighting(), alpha: look === 'volcan' ? 0.35 : 0.5 });
    const puffMat = M({ tint: '#ffffff', transparent: true, depthWrite: false });
    const perPixelMats = [roadMat, kerbMat, wallMat, shinyMat];
    // the sea, the lava: noise moving over a flat
    const wp = composerWorldPos();
    const waveN = composerFbm(composerAdd(composerMul(composerSwizzle(wp, 'xz'), composerVec2(0.05, 0.09)), composerVec2(composerMul(composerTime(), 0.05), composerMul(composerTime(), -0.12))), 4);
    const seaMat = mat({
        tint: '#ffffff', specular: '#ffffff', shininess: 60,
        ...compileShader({ shader: 'mesh3d', color: composerVec4(composerMix(composerVec3(0.04, 0.22, 0.38), composerVec3(0.5, 0.66, 0.72), composerSmoothstep(0.68, 0.86, waveN)), 1) }),
    });
    const lavaN = composerFbm(composerAdd(composerMul(composerSwizzle(wp, 'xz'), composerVec2(0.12, 0.12)), composerVec2(composerMul(composerTime(), 0.08), composerMul(composerSin(composerMul(composerTime(), 0.3)), 0.4))), 4);
    const lavaMat = mat({
        tint: '#ffffff',
        ...compileShader({ shader: 'mesh3d', color: composerVec4(composerMix(composerVec3(0.5, 0.05, 0.0), composerVec3(1.0, 0.75, 0.2), composerSmoothstep(0.35, 0.75, lavaN)), 1) }),
    });
    void composerX;
    void composerZ;

    // ---------- the track, laid as ribbons along the samples in stretches (so the engine can skip
    // the ones out of view)
    const RX = (i: number) => -track.tz[i]!;
    const RZ = (i: number) => track.tx[i]!;
    const STEP = 2;
    const CHUNK = 80;
    const meshes: { mesh: ReturnType<typeof createMesh>; cx: number; cz: number }[] = [];
    type TStrip = { a: number; b: number; ya: number; yb: number; u0: number; u1: number; vScale: number; planar?: number; up?: number };
    const buildStrip = (i0: number, i1: number, strips: TStrip[]) => {
        const positions: number[] = [];
        const normals: number[] = [];
        const uvs: number[] = [];
        const indices: number[] = [];
        for (const s of strips) {
            const base = positions.length / 3;
            let rows = 0;
            for (let i = i0; i <= i1; i += STEP) {
                const k = i % N;
                const rx = RX(k);
                const rz = RZ(k);
                const cy = track.y[k]!;
                // the inside of a tight bend: offsets are kept inside its radius, so nothing folds
                const bend = track.bend[k]!;
                const inner = Math.abs(bend) > 1e-4 ? 1 / Math.abs(bend) - 1.5 : 999;
                const innerSide = bend > 0 ? 1 : -1; // + bends to the left: the left (-right) is inside
                for (const [off, yOff, u] of [[s.a, s.ya, s.u0], [s.b, s.yb, s.u1]] as const) {
                    let o = off;
                    if (Math.sign(o) === -innerSide && Math.abs(o) > inner) o = Math.sign(o) * Math.max(inner, 0);
                    const x = track.x[k]! + rx * o;
                    const z = track.z[k]! + rz * o;
                    const y = s.up !== undefined ? cy + yOff : yOff === -99 ? -0.3 : cy + yOff;
                    positions.push(x, y, z);
                    if (s.up !== undefined) normals.push(-rx * Math.sign(off), 0, -rz * Math.sign(off));
                    else normals.push(0, 1, 0);
                    if (s.planar) uvs.push(x / s.planar, z / s.planar);
                    else uvs.push(u, i / s.vScale);
                }
                rows++;
            }
            for (let r = 0; r < rows - 1; r++) {
                const a = base + r * 2;
                // wound so the faces look up (or inward, for walls)
                indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
            }
        }
        return createGeometry({ positions, normals, uvs, indices });
    };
    const fixWinding = (g: TGeometry) => g;
    for (let i0 = 0; i0 < N; i0 += CHUNK) {
        const i1 = i0 + CHUNK;
        const mid = (i0 + CHUNK / 2) % N;
        const add = (geometry: TGeometry, material: TMeshMaterial) => meshes.push({ mesh: createMesh({ geometry: fixWinding(geometry), material, castShadow: false }), cx: track.x[mid]!, cz: track.z[mid]! });
        add(buildStrip(i0, i1, [{ a: -HALF, b: HALF, ya: 0, yb: 0, u0: 0, u1: 1, vScale: HALF * 2 }]), roadMat);
        add(buildStrip(i0, i1, [
            { a: -KERB, b: -HALF, ya: 0.04, yb: 0.04, u0: 0, u1: 1, vScale: 6 },
            { a: HALF, b: KERB, ya: 0.04, yb: 0.04, u0: 1, u1: 0, vScale: 6 },
        ]), kerbMat);
        add(buildStrip(i0, i1, [
            { a: -WALL - 0.6, b: -KERB, ya: 0, yb: 0, u0: 0, u1: 0, vScale: 1, planar: 6 },
            { a: KERB, b: WALL + 0.6, ya: 0, yb: 0, u0: 0, u1: 0, vScale: 1, planar: 6 },
            // the bank down to the ground, outside the walls
            { a: -WALL - 18, b: -WALL - 0.6, ya: -99, yb: 0, u0: 0, u1: 0, vScale: 1, planar: 8 },
            { a: WALL + 0.6, b: WALL + 18, ya: 0, yb: -99, u0: 0, u1: 0, vScale: 1, planar: 8 },
        ]), vergeMat);
        add(buildStrip(i0, i1, [
            { a: -WALL - 0.4, b: -WALL - 0.4, ya: 0, yb: 1.15, u0: 0, u1: 1, vScale: 2.3, up: 1 },
            { a: WALL + 0.4, b: WALL + 0.4, ya: 0, yb: 1.15, u0: 0, u1: 1, vScale: 2.3, up: 1 },
        ]), wallMat);
    }
    // the ground all round, under everything
    const span = Math.max(track.maxX - track.minX, track.maxZ - track.minZ) + 800;
    const CX = (track.minX + track.maxX) / 2;
    const CZ = (track.minZ + track.maxZ) / 2;
    createMesh({ geometry: usePlaneGeometry({ width: span, depth: span, uvs: 'planar', uvScale: 1 / 8, key: 'tu-ground-' + Math.round(span) }), material: groundMat, castShadow: false, transform: { x: CX, y: -0.3, z: CZ } });
    if (look === 'playa') createMesh({ geometry: usePlaneGeometry({ width: span, depth: 500, key: 'tu-sea' }), material: seaMat, castShadow: false, transform: { x: CX, y: -0.18, z: track.minZ - 46 - 250 } });

    // ---------- the start: the chequered line and the banner over it
    const s0 = 0;
    const startYaw = Math.atan2(-track.tx[s0]!, -track.tz[s0]!);
    createMesh({ geometry: usePlaneGeometry({ width: HALF * 2, depth: 1.6, key: 'tu-checker-' + HALF }), material: checkerMat, castShadow: false, transform: { x: track.x[s0]!, y: track.y[s0]! + 0.03, z: track.z[s0]!, rotationY: startYaw } });
    const cube = useCubeGeometry({ width: 1, height: 1, depth: 1, key: 'tu-unit' });
    const archGeo = mergeGeometries([
        { geometry: cube, x: -WALL, y: 3, scaleX: 0.5, scaleY: 6, scaleZ: 0.5, tint: '#d8d8d8' },
        { geometry: cube, x: WALL, y: 3, scaleX: 0.5, scaleY: 6, scaleZ: 0.5, tint: '#d8d8d8' },
        { geometry: cube, y: 6.1, scaleX: WALL * 2 + 0.5, scaleY: 0.3, scaleZ: 0.4, tint: '#c8c8c8' },
    ]);
    createMesh({ geometry: archGeo, material: shinyMat, transform: { x: track.x[s0]!, y: track.y[s0]!, z: track.z[s0]!, rotationY: startYaw } });
    createMesh({ geometry: usePlaneGeometry({ width: 12, depth: 2.2, key: 'tu-banner' }), material: bannerMat, castShadow: false, transform: { x: track.x[s0]!, y: track.y[s0]! + 5, z: track.z[s0]!, rotationY: startYaw, rotationX: Math.PI / 2 } });

    // ---------- turbo pads
    const pads = track.def.pads.map(([f, side]) => {
        const idx = Math.floor(f * N);
        const o = side * HALF * 0.55;
        const x = track.x[idx]! + RX(idx) * o;
        const z = track.z[idx]! + RZ(idx) * o;
        createMesh({ geometry: usePlaneGeometry({ width: 3.4, depth: 5, key: 'tu-pad' }), material: padMat, castShadow: false, transform: { x, y: track.y[idx]! + 0.05, z, rotationY: Math.atan2(-track.tx[idx]!, -track.tz[idx]!) + Math.PI } });
        return { idx, side: o };
    });

    // ---------- scenery: shapes made of a few pieces each, placed off the road by kind
    const cyl = (r: number, h: number, seg: number, key: string) => useCylinderGeometry({ radius: r, height: h, segments: seg, key: 'tu-' + key });
    const cone = (r: number, h: number, seg: number, key: string) => useConeGeometry({ radius: r, height: h, segments: seg, key: 'tu-' + key });
    const ball = (seg: number, key: string) => useSphereGeometry({ radius: 0.5, segments: seg, rings: Math.max(3, seg - 2), key: 'tu-' + key });
    const SHAPES = {
        // a palm: a leaning trunk in rings, fronds drooping all round, coconuts
        palm: mergeGeometries([
            ...Array.from({ length: 6 }, (_, i) => ({ geometry: cyl(0.22 - i * 0.015, 1.3, 6, 'ptrunk'), x: Math.pow(i / 6, 2) * 1.4, y: 0.65 + i * 1.25, rotation: -0.06 - i * 0.04, tint: i % 2 ? '#8a6a48' : '#a07a52' })),
            ...Array.from({ length: 8 }, (_, i) => ({ geometry: cube, x: 1.45 + Math.cos((i / 8) * TAU) * 1.4, y: 7.4, z: Math.sin((i / 8) * TAU) * 1.4, rotationY: -(i / 8) * TAU, rotation: -0.45, scaleX: 3.2, scaleY: 0.06, scaleZ: 0.8, tint: i % 2 ? '#3a9a3a' : '#2e8a34' })),
            ...[0, 1, 2].map((i) => ({ geometry: ball(5, 'coco'), x: 1.4 + Math.cos(i * 2.1) * 0.35, y: 7.1, z: Math.sin(i * 2.1) * 0.35, scale: 0.4, tint: '#5a4a2a' })),
        ]),
        // a beach hut: a frame of poles and a thatched roof
        hut: mergeGeometries([
            ...[[-1.8, -1.8], [1.8, -1.8], [-1.8, 1.8], [1.8, 1.8]].map(([x, z]) => ({ geometry: cyl(0.1, 2.4, 5, 'pole'), x, z, y: 1.2, tint: '#8a6a48' })),
            { geometry: cone(3.2, 2, 4, 'thatch'), y: 3.3, rotationY: Math.PI / 4, tint: '#c8a060' },
            { geometry: cube, y: 0.45, z: 1.2, scaleX: 3, scaleY: 0.9, scaleZ: 0.6, tint: '#e8e0d0' },
        ]),
        // a beach umbrella, its colour from the instance
        umbrella: mergeGeometries([
            { geometry: cyl(0.05, 2.4, 4, 'upole'), y: 1.2, tint: '#f0f0f0' },
            { geometry: cone(1.5, 0.6, 8, 'ucap'), y: 2.5 },
        ]),
        // a fishing boat pulled up on the sand
        boat: mergeGeometries([
            { geometry: cube, y: 0.45, scaleX: 1.6, scaleY: 0.7, scaleZ: 5 },
            { geometry: cube, y: 0.8, scaleX: 1.7, scaleY: 0.12, scaleZ: 5.1, tint: '#f0f0f0' },
            { geometry: cone(0.8, 1.4, 4, 'bow'), y: 0.45, z: -3, rotationX: -Math.PI / 2, rotationY: Math.PI / 4, scaleX: 1, scaleZ: 0.5 },
        ]),
        rock: mergeGeometries([{ geometry: ball(6, 'rock'), y: 0.2, scaleX: 1.6, scaleY: 1, scaleZ: 1.3 }, { geometry: ball(5, 'rock2'), x: 0.7, y: 0.1, z: 0.4, scale: 0.8 }]),
        // a colonial house: a box of a wall, a door, windows, a roof of tiles
        house: mergeGeometries([
            { geometry: cube, y: 2.4, scaleX: 9, scaleY: 4.8, scaleZ: 7 },
            { geometry: cube, y: 0.25, scaleX: 9.1, scaleY: 0.5, scaleZ: 7.1, tint: '#6a5a4a' },
            { geometry: cube, y: 1.3, z: -3.52, scaleX: 1.6, scaleY: 2.6, scaleZ: 0.1, tint: '#5a3a22' },
            ...[-3, 3].map((x) => ({ geometry: cube, x, y: 2.5, z: -3.52, scaleX: 1.3, scaleY: 1.8, scaleZ: 0.1, tint: '#3a2a1e' })),
            ...[-3, 3].map((x) => ({ geometry: cube, x, y: 1.55, z: -3.65, scaleX: 1.6, scaleY: 0.12, scaleZ: 0.3, tint: '#2a2a2a' })),
            { geometry: cube, y: 5.2, z: -1.8, rotationX: 0.42, scaleX: 9.6, scaleY: 0.2, scaleZ: 4.4, tint: '#b8502a' },
            { geometry: cube, y: 5.2, z: 1.8, rotationX: -0.42, scaleX: 9.6, scaleY: 0.2, scaleZ: 4.4, tint: '#a8462a' },
        ]),
        lamp: mergeGeometries([
            { geometry: cyl(0.08, 4, 6, 'lpole'), y: 2, tint: '#2a2a2a' },
            { geometry: cube, y: 4.1, scaleX: 0.4, scaleY: 0.5, scaleZ: 0.4, tint: '#2a2a2a' },
            { geometry: cube, y: 4.1, scaleX: 0.3, scaleY: 0.38, scaleZ: 0.3, tint: '#fff0b0' },
        ]),
        // a malinche: a wide flat crown of red flowers
        malinche: mergeGeometries([
            { geometry: cyl(0.25, 3, 6, 'mtrunk'), y: 1.5, tint: '#6a4a32' },
            { geometry: ball(7, 'mcrown'), y: 3.8, scaleX: 5.5, scaleY: 2, scaleZ: 5.5, tint: '#e8402a' },
            { geometry: ball(6, 'mcrown2'), y: 3.4, x: 1.2, scaleX: 3.5, scaleY: 1.6, scaleZ: 3.5, tint: '#3a7a2a' },
        ]),
        // a horse carriage waiting by the road
        carriage: mergeGeometries([
            { geometry: cube, y: 1.1, scaleX: 1.6, scaleY: 0.8, scaleZ: 2.2, tint: '#2a2a3a' },
            { geometry: cube, y: 2.1, scaleX: 1.7, scaleY: 0.1, scaleZ: 2.4, tint: '#e8e0d0' },
            ...[[-0.9, 0.7], [0.9, 0.7], [-0.9, -0.7], [0.9, -0.7]].map(([x, z]) => ({ geometry: cyl(0.55, 0.08, 10, 'cwheel'), x, z, y: 0.55, rotation: Math.PI / 2, tint: '#c8a040' })),
            { geometry: cube, y: 1.1, z: -2.8, scaleX: 0.7, scaleY: 0.8, scaleZ: 1.8, tint: '#8a5a3a' },
            { geometry: cube, y: 1.7, z: -3.8, rotationX: 0.6, scaleX: 0.4, scaleY: 0.9, scaleZ: 0.4, tint: '#8a5a3a' },
            ...[[-0.25, -2.2], [0.25, -2.2], [-0.25, -3.4], [0.25, -3.4]].map(([x, z]) => ({ geometry: cube, x, z, y: 0.35, scaleX: 0.15, scaleY: 0.7, scaleZ: 0.15, tint: '#6a4028' })),
        ]),
        // a coffee bush, green with red berries
        coffee: mergeGeometries([
            { geometry: ball(6, 'cb1'), y: 0.7, scaleX: 1.4, scaleY: 1.4, scaleZ: 1.4, tint: '#2a6a2a' },
            { geometry: ball(5, 'cb2'), y: 1.3, x: 0.2, scale: 0.9, tint: '#357a30' },
            ...[0, 1, 2, 3].map((i) => ({ geometry: cube, x: Math.cos(i * 1.7) * 0.66, y: 0.6 + (i % 2) * 0.5, z: Math.sin(i * 1.7) * 0.66, scale: 0.12, tint: '#d02a1a' })),
        ]),
        banana: mergeGeometries([
            { geometry: cyl(0.16, 2.4, 6, 'bstem'), y: 1.2, tint: '#7a8a3a' },
            ...Array.from({ length: 6 }, (_, i) => ({ geometry: cube, x: Math.cos((i / 6) * TAU) * 1.1, y: 2.7, z: Math.sin((i / 6) * TAU) * 1.1, rotationY: -(i / 6) * TAU, rotation: -0.6, scaleX: 2.4, scaleY: 0.05, scaleZ: 0.7, tint: i % 2 ? '#4aa03a' : '#3a902e' })),
        ]),
        tree: mergeGeometries([
            { geometry: cyl(0.3, 4, 6, 'ttrunk'), y: 2, tint: '#5a4030' },
            { geometry: ball(7, 'tc1'), y: 5, scaleX: 4.4, scaleY: 3.4, scaleZ: 4.4, tint: '#2e6a2a' },
            { geometry: ball(6, 'tc2'), y: 6.4, x: 0.6, scaleX: 3, scaleY: 2.4, scaleZ: 3, tint: '#3a7a32' },
        ]),
        farmhouse: mergeGeometries([
            { geometry: cube, y: 1.6, scaleX: 6, scaleY: 3.2, scaleZ: 5, tint: '#e8dcc0' },
            { geometry: cube, y: 0.6, scaleX: 6.05, scaleY: 1.2, scaleZ: 5.05, tint: '#2a6a8a' },
            { geometry: cube, y: 3.6, z: -1.3, rotationX: 0.5, scaleX: 6.8, scaleY: 0.18, scaleZ: 3.2, tint: '#b04a2a' },
            { geometry: cube, y: 3.6, z: 1.3, rotationX: -0.5, scaleX: 6.8, scaleY: 0.18, scaleZ: 3.2, tint: '#a0422a' },
            { geometry: cube, y: 1.1, z: -2.52, scaleX: 1.2, scaleY: 2.2, scaleZ: 0.1, tint: '#5a3a22' },
        ]),
        hill: mergeGeometries([{ geometry: cone(1, 1, 9, 'hill'), y: 0.5 }]),
        deadtree: mergeGeometries([
            { geometry: cyl(0.14, 3, 5, 'dtrunk'), y: 1.5, tint: '#2a2220' },
            { geometry: cyl(0.07, 1.6, 4, 'dbranch'), y: 2.6, x: 0.5, rotation: -0.8, tint: '#2a2220' },
            { geometry: cyl(0.06, 1.2, 4, 'dbranch2'), y: 2.2, x: -0.4, rotation: 0.9, tint: '#2a2220' },
        ]),
        vent: mergeGeometries([{ geometry: cone(1.8, 1.4, 7, 'vent'), y: 0.7, tint: '#2a2224' }, { geometry: cyl(0.6, 0.1, 7, 'ventmouth'), y: 1.42, tint: '#ff7a2a' }]),
        // a stand of seats by the start, people come from `crowd`
        stand: mergeGeometries([
            ...[0, 1, 2, 3].map((r) => ({ geometry: cube, y: 0.35 + r * 0.7, z: r * 1.1, scaleX: 16, scaleY: 0.7 + r * 1.4, scaleZ: 1.1, tint: r % 2 ? '#c8c8c8' : '#b0b0b0' })),
            { geometry: cube, y: 5, z: 1.6, scaleX: 16.4, scaleY: 0.2, scaleZ: 5, tint: '#2a6ad8' },
            ...[-8, 8].map((x) => ({ geometry: cube, x, y: 2.5, z: 3.8, scaleX: 0.2, scaleY: 5, scaleZ: 0.2, tint: '#888888' })),
        ]),
    };
    type TShape = keyof typeof SHAPES;
    // where the road is, in 16 m cells, to keep scenery off it
    const roadCells = new Map<number, number[]>();
    const cellKey = (cx: number, cz: number) => (cx + 1000) * 4000 + (cz + 1000);
    for (let i = 0; i < N; i += 2) {
        const key = cellKey(Math.floor(track.x[i]! / 16), Math.floor(track.z[i]! / 16));
        const list = roadCells.get(key) ?? [];
        list.push(i);
        roadCells.set(key, list);
    }
    const roadDist = (x: number, z: number) => {
        let best = Infinity;
        const cx = Math.floor(x / 16);
        const cz = Math.floor(z / 16);
        for (let a = -2; a <= 2; a++)
            for (let b = -2; b <= 2; b++) {
                const list = roadCells.get(cellKey(cx + a, cz + b));
                if (!list) continue;
                for (const i of list) best = Math.min(best, Math.hypot(x - track.x[i]!, z - track.z[i]!));
            }
        return best;
    };
    // placements, gathered by shape and by 96 m tile, then made into groups
    type TPlace = { x: number; y: number; z: number; rotY: number; s: number; sy: number; tint: string };
    const placed = new Map<string, TPlace[]>();
    const TILE = 48;
    const scatterAt = (shape: TShape, x: number, y: number, z: number, rotY: number, s: number, tint = '#ffffff', sy = s) => {
        const key = shape + ':' + Math.floor(x / TILE) + ':' + Math.floor(z / TILE);
        const list = placed.get(key) ?? [];
        list.push({ x, y, z, rotY, s, sy, tint });
        placed.set(key, list);
    };
    /** Scatter `count` of a shape between `near` and `far` metres from the road's middle. */
    const scatter = (shape: TShape, count: number, near: number, far: number, size: [number, number], tints: string[] = ['#ffffff'], facing = false, clearance = WALL + 2) => {
        let made = 0;
        for (let tries = 0; tries < count * 6 && made < count; tries++) {
            const i = Math.floor(rnd() * N);
            const side = rnd() < 0.5 ? -1 : 1;
            const off = side * range(near, far);
            const x = track.x[i]! + RX(i) * off + range(-2, 2);
            const z = track.z[i]! + RZ(i) * off + range(-2, 2);
            if (roadDist(x, z) < clearance) continue;
            const y = Math.abs(off) < WALL + 18 ? track.y[i]! * (1 - clamp((Math.abs(off) - WALL) / 18, 0, 1)) - 0.3 * clamp((Math.abs(off) - WALL) / 18, 0, 1) : -0.3;
            const s = range(size[0], size[1]);
            const rotY = facing ? Math.atan2(-RX(i) * side, -RZ(i) * side) + Math.PI : rnd() * TAU;
            scatterAt(shape, x, y, z, rotY, s, tints[Math.floor(rnd() * tints.length)]!);
            made++;
        }
    };
    /** Far hills (or the crater's walls) in a ring round the whole track. */
    const ring = (shape: TShape, count: number, dist: number, size: [number, number], height: [number, number], tints: string[]) => {
        for (let k = 0; k < count; k++) {
            const a = (k / count) * TAU + range(-0.1, 0.1);
            const r = dist + range(-30, 40);
            const x = CX + Math.cos(a) * r;
            const z = CZ + Math.sin(a) * r;
            if (look === 'playa' && z < track.minZ - 30) continue; // the sea side stays open
            const s = range(size[0], size[1]);
            scatterAt(shape, x, -0.3, z, rnd() * TAU, s, tints[k % tints.length]!, range(height[0], height[1]));
        }
    };
    const R = Math.max(track.maxX - track.minX, track.maxZ - track.minZ) / 2;
    if (look === 'playa') {
        scatter('palm', 150, WALL + 3, 40, [0.8, 1.15]);
        scatter('hut', 14, WALL + 8, 34, [0.9, 1.1], ['#ffffff'], true);
        scatter('umbrella', 30, WALL + 4, 26, [0.9, 1.1], ['#e8302a', '#f0c020', '#2a8ae8', '#f07ab0', '#46b04a']);
        scatter('boat', 10, WALL + 6, 30, [0.9, 1.1], ['#2a8ae8', '#e8302a', '#f0c020', '#46b04a']);
        scatter('rock', 40, WALL + 2, 50, [0.6, 1.6], ['#8a8278', '#a09888']);
    } else if (look === 'granada') {
        scatter('house', 120, WALL + 6, 16, [0.95, 1.1], ['#f0d8a0', '#a8d8e8', '#f4b8a8', '#c8e8b0', '#f8e890', '#dcc0ec', '#f0f0e8', '#f0a860'], true, WALL + 4);
        scatter('lamp', 70, WALL + 1, WALL + 2.5, [1, 1], ['#ffffff'], false, WALL);
        scatter('malinche', 40, WALL + 18, 50, [0.8, 1.2]);
        scatter('carriage', 8, WALL + 2, WALL + 4, [1, 1], ['#ffffff'], true, WALL + 1);
    } else if (look === 'cafetal') {
        scatter('coffee', 520, WALL + 2, 46, [0.7, 1.2]);
        scatter('banana', 90, WALL + 4, 40, [0.8, 1.2]);
        scatter('tree', 110, WALL + 6, 70, [0.8, 1.5]);
        scatter('farmhouse', 8, WALL + 10, 30, [0.9, 1.1], ['#ffffff'], true);
        ring('hill', 30, R + 90, [40, 70], [22, 44], ['#3a6a3a', '#2e5e34', '#4a7a42']);
    } else {
        scatter('rock', 160, WALL + 1, 50, [0.6, 2.2], ['#2a2426', '#3a3234', '#221c1e']);
        scatter('deadtree', 50, WALL + 4, 50, [0.8, 1.3]);
        scatter('vent', 26, WALL + 8, 40, [0.8, 1.6]);
        ring('hill', 26, R + 180, [60, 110], [50, 90], ['#1a1416', '#221a1c', '#140e10']);
    }
    // the stand of people at the start, on its left
    {
        const i = 6;
        const off = -(WALL + 5);
        const x = track.x[i]! + RX(i) * off;
        const z = track.z[i]! + RZ(i) * off;
        scatterAt('stand', x, track.y[i]! - 0.1, z, Math.atan2(RX(i), RZ(i)) + Math.PI, 1);
    }
    // lava pools in the volcano, the lights are moved to the nearest
    const lavaSpots: { x: number; z: number; r: number }[] = [];
    if (look === 'volcan') {
        for (let k = 0, tries = 0; k < 30 && tries < 400; tries++) {
            const i = Math.floor(rnd() * N);
            const side = rnd() < 0.5 ? -1 : 1;
            const off = side * range(WALL + 8, 34);
            const x = track.x[i]! + RX(i) * off;
            const z = track.z[i]! + RZ(i) * off;
            const r = range(3, 7);
            if (roadDist(x, z) < WALL + 4 + r) continue;
            lavaSpots.push({ x, z, r });
            k++;
        }
        const disc = useCylinderGeometry({ radius: 1, height: 0.1, segments: 14, key: 'tu-lava' });
        const lava = createMeshInstances({ geometry: disc, material: lavaMat, capacity: lavaSpots.length, castShadow: false });
        lavaSpots.forEach((s, k) => lava.set(k, { x: s.x, y: -0.12, z: s.z, scaleX: s.r, scaleZ: s.r * range(0.7, 1) }));
    }
    /** Only the tall shapes cast shadows: the small ones' would hardly show, and cost a draw each tile. */
    const TALL: TShape[] = ['palm', 'hut', 'house', 'malinche', 'tree', 'banana', 'farmhouse', 'lamp', 'stand', 'deadtree', 'carriage'];
    const sceneryGroups: { g: TMeshInstances; n: number }[] = [];
    for (const [key, list] of placed) {
        const shape = key.split(':')[0] as TShape;
        const material = shape === 'lamp' ? shinyMat : plainMat;
        const g = createMeshInstances({ geometry: SHAPES[shape], material, capacity: list.length, castShadow: TALL.includes(shape), boundsMargin: 2 } as Parameters<typeof createMeshInstances>[0]);
        // shuffled, so a lower quality drawing fewer still spreads them evenly
        for (let k = list.length - 1; k > 0; k--) {
            const j = Math.floor(rnd() * (k + 1));
            [list[k], list[j]] = [list[j]!, list[k]!];
        }
        list.forEach((p, k) => g.set(k, { x: p.x, y: p.y, z: p.z, rotationY: p.rotY, scaleX: p.s, scaleY: p.sy, scaleZ: p.s, tint: p.tint }));
        sceneryGroups.push({ g, n: list.length });
    }
    // the crowd in the stand: little people jumping
    const CROWD = 48;
    const crowdGeo = mergeGeometries([
        { geometry: cyl(0.22, 0.7, 6, 'cbody'), y: 0.35 },
        { geometry: ball(6, 'chead'), y: 0.9, scale: 0.36, tint: '#c8905a' },
    ]);
    const crowd = createMeshInstances({ geometry: crowdGeo, material: plainMat, capacity: CROWD, castShadow: false, alwaysDrawn: false, boundsMargin: 2 } as Parameters<typeof createMeshInstances>[0]);
    const crowdP = Array.from({ length: CROWD }, (_, k) => {
        const i = 6;
        const row = k % 4;
        const along = (Math.floor(k / 4) / (CROWD / 4 - 1) - 0.5) * 14;
        const off = -(WALL + 5) - 0.6 - row * 1.1;
        return {
            x: track.x[i]! + RX(i) * off + track.tx[i]! * along,
            z: track.z[i]! + RZ(i) * off + track.tz[i]! * along,
            y: track.y[i]! + 0.75 + row * 1.4 - 0.1,
            tint: ['#e8302a', '#2a8ae8', '#f0c020', '#46b04a', '#f07ab0', '#ffffff', '#ff8a1a'][Math.floor(rnd() * 7)]!,
            ph: rnd() * TAU,
        };
    });

    // ---------- the karts' parts: one group per part, an instance per kart
    const part = (geometry: TGeometry, material: TMeshMaterial, capacity = KARTS, castShadow = true) =>
        createMeshInstances({ geometry, material, capacity, boundsMargin: 0.6, alwaysDrawn: true, castShadow } as Parameters<typeof createMeshInstances>[0]);
    // the body, in the kart's colour (white pieces take the instance's tint): the kart faces -z
    const bodyGeo = mergeGeometries([
        { geometry: cube, y: 0.28, scaleX: 1.1, scaleY: 0.16, scaleZ: 1.9 },
        { geometry: cube, y: 0.4, z: -0.95, rotationX: 0.35, scaleX: 0.9, scaleY: 0.2, scaleZ: 0.7 },
        { geometry: cube, y: 0.42, x: -0.62, z: 0.05, scaleX: 0.22, scaleY: 0.3, scaleZ: 1.1 },
        { geometry: cube, y: 0.42, x: 0.62, z: 0.05, scaleX: 0.22, scaleY: 0.3, scaleZ: 1.1 },
        { geometry: cube, y: 0.9, z: 0.98, scaleX: 1.2, scaleY: 0.06, scaleZ: 0.32 },
        { geometry: cube, y: 0.68, z: 0.98, x: -0.45, scaleX: 0.06, scaleY: 0.4, scaleZ: 0.1, tint: '#2a2a2a' },
        { geometry: cube, y: 0.68, z: 0.98, x: 0.45, scaleX: 0.06, scaleY: 0.4, scaleZ: 0.1, tint: '#2a2a2a' },
        // the number plate on the nose
        { geometry: cube, y: 0.5, z: -1.12, rotationX: 0.35, scaleX: 0.42, scaleY: 0.28, scaleZ: 0.04, tint: '#f8f8f0' },
    ]);
    const trimGeo = mergeGeometries([
        // the seat, the engine and its exhausts, the bumpers, the steering column
        { geometry: cube, y: 0.5, z: 0.35, scaleX: 0.6, scaleY: 0.32, scaleZ: 0.5, tint: '#1a1a1a' },
        { geometry: cube, y: 0.72, z: 0.58, rotationX: -0.25, scaleX: 0.6, scaleY: 0.5, scaleZ: 0.12, tint: '#1a1a1a' },
        { geometry: cube, y: 0.5, z: 0.82, scaleX: 0.5, scaleY: 0.36, scaleZ: 0.34, tint: '#5a5a60' },
        { geometry: cyl(0.06, 0.4, 6, 'exh'), y: 0.48, z: 1.08, x: -0.18, rotationX: Math.PI / 2, tint: '#a0a0a8' },
        { geometry: cyl(0.06, 0.4, 6, 'exh'), y: 0.48, z: 1.08, x: 0.18, rotationX: Math.PI / 2, tint: '#a0a0a8' },
        { geometry: cube, y: 0.26, z: -1.25, scaleX: 1.3, scaleY: 0.12, scaleZ: 0.14, tint: '#2a2a2a' },
        { geometry: cube, y: 0.26, z: 1.12, scaleX: 1.3, scaleY: 0.12, scaleZ: 0.14, tint: '#2a2a2a' },
        { geometry: cyl(0.03, 0.55, 4, 'column'), y: 0.58, z: -0.32, rotationX: -0.9, tint: '#3a3a3a' },
        { geometry: cyl(0.16, 0.04, 10, 'wheelrim'), y: 0.76, z: -0.18, rotationX: -0.9 + Math.PI / 2, tint: '#2a2a2a' },
    ]);
    // a wheel: its axle along x
    const wheelGeo = mergeGeometries([
        { geometry: cyl(0.27, 0.26, 10, 'tyre'), rotation: Math.PI / 2, tint: '#1a1a1c' },
        { geometry: cyl(0.14, 0.28, 6, 'hub'), rotation: Math.PI / 2, tint: '#c8c8d0' },
    ]);
    const torsoGeo = mergeGeometries([
        { geometry: cyl(0.26, 0.55, 7, 'torso'), y: 0.85, z: 0.25, rotationX: 0.25 },
        { geometry: ball(6, 'shoulder'), y: 1.08, z: 0.18, scaleX: 0.62, scaleY: 0.3, scaleZ: 0.42 },
    ]);
    const armGeo = mergeGeometries([{ geometry: cyl(0.07, 0.5, 5, 'arm'), y: -0.25 }]);
    const headGeo = mergeGeometries([
        { geometry: ball(9, 'head'), scale: 0.42 },
        { geometry: cube, x: -0.08, y: 0.03, z: -0.2, scaleX: 0.05, scaleY: 0.07, scaleZ: 0.03, tint: '#1a1420' },
        { geometry: cube, x: 0.08, y: 0.03, z: -0.2, scaleX: 0.05, scaleY: 0.07, scaleZ: 0.03, tint: '#1a1420' },
        { geometry: cube, y: -0.08, z: -0.2, scaleX: 0.1, scaleY: 0.02, scaleZ: 0.03, tint: '#7a2a20' },
    ]);
    const hatGeos: Record<TFace['kind'], TGeometry> = {
        gorra: mergeGeometries([
            { geometry: ball(8, 'cap'), y: 0.06, scaleX: 0.46, scaleY: 0.3, scaleZ: 0.46 },
            { geometry: cube, y: 0.07, z: -0.26, scaleX: 0.34, scaleY: 0.03, scaleZ: 0.22, tint: '#d8d8d8' },
        ]),
        moño: mergeGeometries([
            { geometry: ball(7, 'bun'), y: 0.24, z: 0.08, scale: 0.26, tint: '#1a1210' },
            { geometry: ball(6, 'flower'), x: 0.16, y: 0.2, scale: 0.12 },
            { geometry: ball(6, 'flower'), x: -0.12, y: 0.24, z: 0.08, scale: 0.1, tint: '#f8f0f0' },
            { geometry: ball(6, 'hairback'), y: 0.04, z: 0.05, scaleX: 0.44, scaleY: 0.36, scaleZ: 0.4, tint: '#1a1210' },
        ]),
        sombrero: mergeGeometries([
            { geometry: cyl(0.52, 0.03, 12, 'brim'), y: 0.12 },
            { geometry: cyl(0.22, 0.22, 10, 'crown'), y: 0.24 },
            { geometry: cyl(0.225, 0.05, 10, 'band'), y: 0.16, tint: '#c03a2a' },
        ]),
        lentes: mergeGeometries([
            { geometry: cube, y: 0.04, z: -0.21, scaleX: 0.36, scaleY: 0.03, scaleZ: 0.02, tint: '#1a1a1a' },
            { geometry: cube, x: -0.09, y: 0.03, z: -0.215, scaleX: 0.13, scaleY: 0.1, scaleZ: 0.01, tint: '#a0c0d0' },
            { geometry: cube, x: 0.09, y: 0.03, z: -0.215, scaleX: 0.13, scaleY: 0.1, scaleZ: 0.01, tint: '#a0c0d0' },
            { geometry: cube, y: -0.05, z: -0.21, scaleX: 0.16, scaleY: 0.04, scaleZ: 0.03, tint: '#e8e8e8' },
            { geometry: ball(6, 'greyhair'), y: -0.02, z: 0.08, scaleX: 0.44, scaleY: 0.22, scaleZ: 0.34, tint: '#c8c8c8' },
        ]),
        casco: mergeGeometries([
            { geometry: ball(9, 'helmet'), y: 0.03, scale: 0.5 },
            { geometry: cube, y: 0.03, z: -0.2, scaleX: 0.36, scaleY: 0.12, scaleZ: 0.12, tint: '#1a2a3a' },
            { geometry: cube, y: 0.2, scaleX: 0.06, scaleY: 0.04, scaleZ: 0.5, tint: '#f0f0f0' },
        ]),
        gigantona: mergeGeometries([
            { geometry: ball(9, 'gface'), y: 0.12, scaleX: 0.56, scaleY: 0.66, scaleZ: 0.52, tint: '#f6ece6' },
            { geometry: cyl(0.3, 0.16, 10, 'gcrown'), y: 0.5 },
            ...[0, 1, 2, 3, 4, 5].map((i) => ({ geometry: ball(5, 'gflower'), x: Math.cos(i * 1.05) * 0.3, y: 0.6, z: Math.sin(i * 1.05) * 0.3, scale: 0.12, tint: ['#e8384a', '#3aa0d8', '#46b04a', '#f07ab0', '#f0c020', '#ffffff'][i] })),
            { geometry: cube, x: -0.11, y: 0.15, z: -0.26, scaleX: 0.07, scaleY: 0.08, scaleZ: 0.02, tint: '#1a1420' },
            { geometry: cube, x: 0.11, y: 0.15, z: -0.26, scaleX: 0.07, scaleY: 0.08, scaleZ: 0.02, tint: '#1a1420' },
            { geometry: cube, x: -0.16, y: 0.02, z: -0.25, scaleX: 0.08, scaleY: 0.06, scaleZ: 0.02, tint: '#f07a8a' },
            { geometry: cube, x: 0.16, y: 0.02, z: -0.25, scaleX: 0.08, scaleY: 0.06, scaleZ: 0.02, tint: '#f07a8a' },
            { geometry: cube, y: -0.08, z: -0.25, scaleX: 0.12, scaleY: 0.03, scaleZ: 0.02, tint: '#c0202a' },
        ]),
    };
    // Two of each part: the karts near the camera go in the set that casts shadows, the rest in the
    // one that doesn't. The engine sends a group to the shadow map whole, judged by the middle of
    // all its instances, and six karts spread round a lap would put that middle anywhere.
    const kartSet = (cast: boolean) => ({
        body: part(bodyGeo, shinyMat, KARTS, cast),
        trim: part(trimGeo, plainMat, KARTS, cast),
        wheel: part(wheelGeo, plainMat, KARTS * 4, cast),
        torso: part(torsoGeo, plainMat, KARTS, cast),
        arm: part(armGeo, plainMat, KARTS * 2, cast),
        head: part(headGeo, plainMat, KARTS, cast),
        hats: Object.fromEntries(Object.entries(hatGeos).map(([k, g]) => [k, part(g, plainMat, KARTS, cast)])) as Record<TFace['kind'], TMeshInstances>,
    });
    const KS = [kartSet(true), kartSet(false)];
    const blobs = part(usePlaneGeometry({ width: 1, depth: 1, key: 'tu-blob' }), blobMat, KARTS, false);

    // ---------- the powers in the world
    const pinataGeo = mergeGeometries([
        { geometry: ball(8, 'pcore'), scale: 0.9 },
        ...[0, 1, 2, 3, 4, 5].map((i) => {
            const a = (i / 6) * TAU;
            const ax = [Math.cos(a), Math.sin(a), 0];
            return { geometry: cone(0.16, 0.6, 6, 'pspike'), x: ax[0]! * 0.55, y: ax[1]! * 0.55, rotation: a - Math.PI / 2, tint: ['#f0c020', '#e8384a', '#3aa0d8', '#46b04a', '#f07ab0', '#ff8a1a'][i] };
        }),
        { geometry: cone(0.16, 0.6, 6, 'pspike'), z: 0.55, rotationX: Math.PI / 2, tint: '#ffffff' },
        { geometry: cone(0.16, 0.6, 6, 'pspike'), z: -0.55, rotationX: -Math.PI / 2, tint: '#ffffff' },
    ]);
    const pinatas = createMeshInstances({ geometry: pinataGeo, material: shinyMat, capacity: 24, castShadow: false, alwaysDrawn: true } as Parameters<typeof createMeshInstances>[0]);
    const strings = createMeshInstances({ geometry: cube, material: plainMat, capacity: 24, castShadow: false, alwaysDrawn: true } as Parameters<typeof createMeshInstances>[0]);
    const jocoteGeo = mergeGeometries([{ geometry: ball(7, 'joc'), scale: 0.5, tint: '#e8401a' }, { geometry: ball(5, 'joc2'), x: -0.08, y: 0.08, z: -0.08, scale: 0.28, tint: '#ffb030' }]);
    const jocotes = createMeshInstances({ geometry: jocoteGeo, material: shinyMat, capacity: 30, castShadow: false, alwaysDrawn: true } as Parameters<typeof createMeshInstances>[0]);
    const rocketGeo = mergeGeometries([
        { geometry: cyl(0.14, 0.9, 7, 'rbody'), rotationX: Math.PI / 2, tint: '#e83a8a' },
        { geometry: cone(0.15, 0.35, 7, 'rtip'), z: -0.62, rotationX: -Math.PI / 2, tint: '#f0f0f0' },
        { geometry: cyl(0.02, 1.4, 4, 'rstick'), z: 0.9, rotationX: Math.PI / 2, tint: '#c8a060' },
    ]);
    const rockets = createMeshInstances({ geometry: rocketGeo, material: shinyMat, capacity: 8, castShadow: false, alwaysDrawn: true } as Parameters<typeof createMeshInstances>[0]);
    const oilGeo = mergeGeometries([{ geometry: useCylinderGeometry({ radius: 1, height: 0.02, segments: 12, key: 'tu-oil' }), tint: '#3a2a08' }, { geometry: useCylinderGeometry({ radius: 0.5, height: 0.03, segments: 10, key: 'tu-oil2' }), x: 0.3, z: 0.2, tint: '#c8a020' }]);
    const oils = createMeshInstances({ geometry: oilGeo, material: M({ tint: '#ffffff', specular: '#ffffff', shininess: 80 }), capacity: 16, castShadow: false, alwaysDrawn: true } as Parameters<typeof createMeshInstances>[0]);
    const sparks = createMeshInstances({ geometry: cube, material: glowMat, capacity: 500, castShadow: false, alwaysDrawn: true } as Parameters<typeof createMeshInstances>[0]);
    const puffs = createMeshInstances({ geometry: ball(5, 'puff'), material: puffMat, capacity: 260, castShadow: false, alwaysDrawn: true } as Parameters<typeof createMeshInstances>[0]);
    const confetti = createMeshInstances({ geometry: usePlaneGeometry({ width: 0.18, depth: 0.12, key: 'tu-conf' }), material: M({ tint: '#ffffff', cull: 'none', lighting: unlitLighting() }), capacity: 300, castShadow: false, alwaysDrawn: true } as Parameters<typeof createMeshInstances>[0]);

    const boxes: TBox[] = [];
    for (const f of track.def.boxes) {
        const idx = Math.floor(f * N);
        for (let k = 0; k < 5; k++) {
            const side = (k - 2) * HALF * 0.36;
            boxes.push({ idx, side, x: track.x[idx]! + RX(idx) * side, y: track.y[idx]! + 1.25, z: track.z[idx]! + RZ(idx) * side, out: 0, spin: rnd() * TAU });
        }
    }
    const shots: TShot[] = [];
    const oilList: TOil[] = [];
    const parts: TPart[] = [];
    const puffList: TPart[] = [];
    const confList: (TPart & { rot: number })[] = [];

    // ---------- the bloom, the sky and the HUD
    const hud: {
        sky?: TSprite; view?: TSprite; vignette?: TSprite; flash?: TSprite; fade?: TSprite;
        lap?: TText; time?: TText; place?: TText; placeOf?: TText; itemBack?: TSprite; itemEdge?: TSprite; item?: TSprite; itemN?: TText; itemName?: TText;
        map?: TSprite; mapDots?: TSprite[]; banner?: TText; banner2?: TText; hint?: TText; perf?: TText; perfBack?: TSprite; lights?: TSprite[]; lightsBack?: TSprite;
        box?: TSprite; boxEdge?: TSprite; who?: TText; say?: TText; next?: TText; title?: TText; title2?: TText; title3?: TText;
        menuBack?: TSprite; menu?: TText[]; head?: TText[]; panel?: TSprite; panelEdge?: TSprite; rows?: { face: TSprite; place: TText; name: TText; a: TText; b: TText }[];
        faces?: TSprite[]; facesEdge?: TSprite; pback?: TSprite; pname?: TText; pwho?: TText; stats?: { label: TText; bars: TSprite[] }[]; tracks?: { map: TSprite; name: TText; edge: TSprite }[];
        wrong?: TText; speedo?: TSprite; speedoBack?: TSprite; charge?: TSprite;
    } = {};
    let bloomFilter: { enabled: boolean } | null = null;
    useSpawn(() => {
        useScreenSpace();
        const f = useFilter({ effects: [bloom({ threshold: look === 'volcan' ? 0.55 : 0.78, intensity: look === 'volcan' ? 1 : 0.6, radius: 3 })] });
        f.add(useSelf());
        f.enabled = q.bloom;
        bloomFilter = f;
        hud.sky = createSprite({ texture: T.sky, anchor: { x: 0, y: 0 }, width: SW, height: SH, tile: true, transform: { x: SX, y: SY }, zIndex: 0 });
        hud.view = createSprite({ texture: view, anchor: { x: 0, y: 0 }, transform: { x: SX, y: SY, scaleX: 1 / q.scale, scaleY: 1 / q.scale }, smooth: q.scale > 1, zIndex: 2 });
    })();
    useSpawn(() => {
        useScreenSpace();
        const t = (text: string, x: number, y: number, tint = '#f8f4e8', size = 8, anchor = { x: 0, y: 0 }, thin = false, z = 20) =>
            createText({ text, style: { fontSize: size }, anchor, transform: { x: SX + x, y: SY + y }, tint, zIndex: z, ...(thin ? { font: 'nacatamalon:thin' } : {}) });
        const box = (x: number, y: number, w: number, h: number, tint: string, z: number, anchor = { x: 0, y: 0 }) => createSprite({ width: w, height: h, anchor, tint, transform: { x: SX + x, y: SY + y }, zIndex: z });
        hud.vignette = createSprite({ texture: T.vignette, anchor: { x: 0, y: 0 }, transform: { x: SX, y: SY, scaleX: 2, scaleY: 2 }, tint: 'rgba(0,0,0,0.45)', zIndex: 10 });
        hud.flash = box(0, 0, SW, SH, 'rgba(255,255,255,0)', 11);
        // the race: lap and time at the left, the place at the right, the power in the middle
        hud.lap = t('', 6, 5, '#ffe9a8', 8);
        hud.time = t('', 6, 16, '#e8f0ff', 8, { x: 0, y: 0 }, true);
        hud.place = t('', SW - 21, 3, '#ffffff', 16, { x: 1, y: 0 });
        hud.placeOf = t('', SW - 5, 9, '#c8d0e0', 8, { x: 1, y: 0 });
        hud.itemEdge = box(SW / 2, 4, 28, 28, '#ffd040', 20, { x: 0.5, y: 0 });
        hud.itemBack = box(SW / 2, 6, 24, 24, 'rgba(20,16,30,0.85)', 21, { x: 0.5, y: 0 });
        hud.item = createSprite({ texture: T.items.nada, anchor: { x: 0.5, y: 0.5 }, transform: { x: SX + SW / 2, y: SY + 18 }, zIndex: 22 });
        hud.itemN = t('', SW / 2 + 12, 22, '#ffffff', 8, { x: 1, y: 0 }, false, 23);
        hud.itemName = t('', SW / 2, 34, '#ffe9a8', 8, { x: 0.5, y: 0 }, true);
        hud.map = createSprite({ texture: MAP.t, anchor: { x: 1, y: 1 }, transform: { x: SX + SW - 4, y: SY + SH - 4 }, tint: 'rgba(255,255,255,0.85)', zIndex: 20 });
        hud.mapDots = PILOTS.map((_, i) => box(0, 0, i === 0 ? 4 : 3, i === 0 ? 4 : 3, '#ffffff', 21 + (i === 0 ? 1 : 0), { x: 0.5, y: 0.5 }));
        hud.speedoBack = box(6, SH - 10, 66, 5, 'rgba(10,8,16,0.7)', 20);
        hud.speedo = box(7, SH - 9, 64, 3, '#ffd040', 21);
        hud.charge = box(7, SH - 15, 0, 3, '#5ab8ff', 21);
        hud.banner = t('', SW / 2, SH / 2 - 40, '#ffffff', 16, { x: 0.5, y: 0.5 }, false, 26);
        hud.banner2 = t('', SW / 2, SH / 2 - 22, '#ffe9a8', 8, { x: 0.5, y: 0.5 }, false, 26);
        hud.hint = t('', SW / 2, SH - 28, '#f8f4e8', 8, { x: 0.5, y: 0 }, true, 26);
        hud.wrong = t('', SW / 2, SH / 2 + 10, '#ff6a5a', 16, { x: 0.5, y: 0.5 }, false, 26);
        hud.lightsBack = box(SW / 2, 44, 70, 26, 'rgba(16,14,20,0.9)', 26, { x: 0.5, y: 0 });
        hud.lights = [0, 1, 2].map((k) => createSprite({ texture: T.spot, anchor: { x: 0.5, y: 0.5 }, tint: '#401010', transform: { x: SX + SW / 2 + (k - 1) * 22, y: SY + 57, scaleX: 0.55, scaleY: 0.55 }, zIndex: 27 }));
        hud.perfBack = box(SW - 3, 40, 236, 34, 'rgba(0,0,0,0.55)', 24, { x: 1, y: 0 });
        hud.perf = t('', SW - 6, 43, '#9fe0ff', 8, { x: 1, y: 0 }, true, 25);
        hud.fade = box(0, 0, SW, SH, '#000000', 30);
        // the story's box
        hud.boxEdge = box(8, SH - 8, SW - 16, 62, '#ffd040', 31, { x: 0, y: 1 });
        hud.box = box(9, SH - 9, SW - 18, 60, 'rgba(14,10,24,0.94)', 32, { x: 0, y: 1 });
        hud.who = t('', 16, SH - 66, '#ffd040', 8, { x: 0, y: 0 }, false, 33);
        hud.say = createText({ text: '', style: { fontSize: 8, maxWidth: SW - 36, lineSpacing: 3 }, anchor: { x: 0, y: 0 }, transform: { x: SX + 16, y: SY + SH - 55 }, tint: '#f2efe6', zIndex: 33 });
        hud.next = t('', SW - 16, SH - 20, '#ffb060', 8, { x: 1, y: 0 }, false, 33);
        // the title, the menus
        hud.title = t('COPA TUANI', SW / 2, 26, '#ffd040', 16, { x: 0.5, y: 0.5 }, false, 33);
        hud.title2 = t('carreras de karts por Nicaragua', SW / 2, 44, '#ffffff', 8, { x: 0.5, y: 0.5 }, false, 33);
        hud.title3 = t('', SW / 2, SH - 12, '#e8e0d0', 8, { x: 0.5, y: 0.5 }, true, 33);
        hud.menuBack = box(SW / 2, SH / 2 + 18, 230, 92, 'rgba(10,8,20,0.86)', 34, { x: 0.5, y: 0.5 });
        hud.menu = Array.from({ length: 6 }, (_, i) => t('', SW / 2, SH / 2 - 20 + i * 14, '#e8e8dc', 8, { x: 0.5, y: 0 }, false, 35));
        // the results' table
        hud.panelEdge = box(SW / 2, 18, 316, 136, '#ffd040', 36, { x: 0.5, y: 0 });
        hud.panel = box(SW / 2, 19, 314, 134, 'rgba(12,10,22,0.95)', 37, { x: 0.5, y: 0 });
        hud.head = [t('', SW / 2 - 140, 42, '#a8a0c0', 8, { x: 0, y: 0 }, true, 38), t('', SW / 2 + 140, 42, '#a8a0c0', 8, { x: 1, y: 0 }, true, 38)];
        hud.rows = Array.from({ length: KARTS }, (_, r) => {
            const y = 54 + r * 16;
            return {
                face: createSprite({ texture: T.faces[0]!, anchor: { x: 0.5, y: 0.5 }, transform: { x: SX + SW / 2 - 116, y: SY + y + 4, scaleX: 0.5, scaleY: 0.5 }, zIndex: 38 }),
                place: t('', SW / 2 - 129, y, '#ffd040', 8, { x: 1, y: 0 }, false, 38),
                name: t('', SW / 2 - 100, y, '#ffffff', 8, { x: 0, y: 0 }, false, 38),
                a: t('', SW / 2 + 62, y, '#c8d8f0', 8, { x: 1, y: 0 }, true, 38),
                b: t('', SW / 2 + 140, y, '#ffe9a8', 8, { x: 1, y: 0 }, true, 38),
            };
        });
        // choosing a driver: their faces in a row, the chosen one's name, words and numbers
        hud.pback = box(0, SH - 94, SW, 94, 'rgba(10,8,20,0.62)', 37);
        hud.facesEdge = box(0, 0, 32, 32, '#ffd040', 38, { x: 0.5, y: 0.5 });
        hud.faces = PILOTS.map((_, i) => createSprite({ texture: T.faces[i]!, anchor: { x: 0.5, y: 0.5 }, transform: { x: SX + SW / 2 + (i - 2.5) * 40, y: SY + SH - 74 }, zIndex: 39 }));
        hud.pname = t('', SW / 2, SH - 52, '#ffffff', 8, { x: 0.5, y: 0 }, false, 39);
        hud.pwho = t('', SW / 2, SH - 40, '#d8d0c0', 8, { x: 0.5, y: 0 }, true, 39);
        hud.stats = ['Velocidad', 'Arranque', 'Manejo'].map((label, k) => ({
            label: t(label, SW / 2 + (k - 1) * 100, SH - 26, '#ffe9a8', 8, { x: 0.5, y: 0 }, true, 39),
            bars: [0, 1, 2, 3, 4].map((b) => box(SW / 2 + (k - 1) * 100 - 22 + b * 9, SH - 15, 7, 4, '#ffd040', 39)),
        }));
        hud.tracks = TRACKS.map((d, i) => ({
            edge: box(SW / 2 + (i - 1.5) * 86, 92, 64, 64, '#ffd040', 38, { x: 0.5, y: 0.5 }),
            map: createSprite({ texture: T.maps[i]!.t, anchor: { x: 0.5, y: 0.5 }, transform: { x: SX + SW / 2 + (i - 1.5) * 86, y: SY + 92 }, zIndex: 39 }),
            name: t(String(i + 1), SW / 2 + (i - 1.5) * 86, 128, '#ffffff', 8, { x: 0.5, y: 0 }, false, 39),
        }));
        for (const s of [hud.panel, hud.panelEdge]) s.visible = false;
    })();

    // ---------- sounds and music
    const snd = Object.fromEntries(Object.entries(SOUNDS).map(([k, f]) => [k, [0, 1].map(() => useSound(f(), { volume: 0.9 }))])) as Record<keyof typeof SOUNDS, ReturnType<typeof useSound>[]>;
    const turnOf: Record<string, number> = {};
    const sfx = (name: keyof typeof SOUNDS, volume = 1, pan = 0, rate = 1) => {
        if (MUTE || volume <= 0.02) return;
        const list = snd[name];
        const k = (turnOf[name] = ((turnOf[name] ?? 0) + 1) % list.length);
        const h = list[k]!;
        h.setVolume(clamp(volume, 0, 1.3) * 0.9);
        h.setPan(clamp(pan, -1, 1));
        h.setRate(rate);
        h.play();
    };
    const loop = (src: { samples: Float32Array; sampleRate: number }) => useSound(src, { loop: true, volume: 0, autoplay: !MUTE });
    const engine = loop(engineLoop());
    const engine2 = loop(engineLoop());
    const screech = loop(screechLoop());
    const wind = loop(noiseLoop(2.2, look === 'playa' ? 0.06 : 0.04));
    const MUSIC_VOL = 0.5;
    const tm = TRACK_MUSIC[look]!;
    const song = useSong(tuaniSong(), { autoplay: !MUTE, fadeIn: 1, fadeOut: 0.8, volume: memoryStore.state.music ? MUSIC_VOL : 0 });
    song.setTranspose(tm.key);
    song.setTempo(tm.tempo);
    const setLayer = (k: keyof typeof LAYER, v: number, fade = 0.6) => song.setVoice(LAYER[k], v, fade);

    // ---------- the karts on the grid
    const order = [0, 1, 2, 3, 4, 5].filter((p) => p !== session.pilot);
    // the computer's drivers: the cup's leaders start in front in later races
    const karts: TKart[] = [];
    const lineup = [...order];
    if (session.mode === 'copa' && session.points.some((p) => p > 0)) lineup.sort((a, b) => session.points[b]! - session.points[a]!);
    const gridOf = (slot: number) => {
        // two columns, 6 m between rows, behind the line
        const back = 6 + slot * 5;
        const idx = (N - back + N) % N;
        const side = (slot % 2 ? 1 : -1) * HALF * 0.38;
        return { idx, side };
    };
    for (let slot = 0; slot < KARTS; slot++) {
        const isPlayer = slot === KARTS - 1;
        const pilot = isPlayer ? session.pilot : lineup[slot]!;
        const { idx, side } = gridOf(slot);
        const h = Math.atan2(track.tx[idx]!, track.tz[idx]!);
        karts.push({
            id: slot, pilot, ai: !isPlayer || AUTO,
            x: track.x[idx]! + RX(idx) * side, y: track.y[idx]!, z: track.z[idx]! + RZ(idx) * side, h, vx: 0, vz: 0, speed: 0, steer: 0, drift: 0, charge: 0, boost: 0, spin: 0, spinDir: 1, hop: 0,
            idx, side, lap: 0, half: true, prog: idx, finished: false, finishT: 0, place: slot, item: null, count: 0, roulette: 0, itemT: 0, lapT: 0, best: 0, wheel: 0, pitch: 0, lean: 0,
            offroad: false, kerb: false, bodyYaw: 0, line: range(-0.5, 0.5), lineT: range(1, 4), aiDrift: 0, wantBoxes: false, wrongT: 0, stuckT: 0,
        });
    }
    const me = karts[KARTS - 1]!;
    me.ai = AUTO;
    // &resultado: everyone on their last lap, so the race ends as they cross the line
    if (QUERY.has('resultado')) for (const k of karts) k.lap = LAPS;

    // ---------- the game's states
    type TState = 'titulo' | 'historia' | 'pilotos' | 'pistas' | 'previa' | 'cuenta' | 'carrera' | 'meta' | 'resultados' | 'podio';
    let state: TState =
        session.next === 'carrera' ? 'previa'
        : session.next === 'podio' ? 'podio'
        : session.next === 'pilotos' ? 'pilotos'
        : 'titulo';
    let stateT = 0;
    let time = 0;
    let raceT = 0;
    let menuSel = 0;
    let paused = false;
    let page = 0;
    let pageT = 0;
    let pick = session.pilot;
    let trackPick = session.track;
    let bannerT = 0;
    let banner: [string, string] = ['', ''];
    let finalLap = false;
    let wrongWay = 0;
    let shake = 0;
    let flashK = 0;
    let fovK = 1;
    let warm = 0;
    const WARM = 8;
    let hintT = 6;
    let lastCount = 4;
    const cam = { x: me.x - Math.sin(me.h) * 6, y: me.y + 3, z: me.z - Math.cos(me.h) * 6, yaw: me.h, orbit: 0 };
    /** The race's final order (indices into karts), once it is known. */
    let finalOrder: number[] = [];
    let raceDone = false;

    // ---------- the quality: applied now and whenever the monitor moves it
    const applyQuality = (level: number) => {
        q = QUALITY[level]!;
        resizeSpriteTexture(view, viewW(q.scale), viewH(q.scale));
        if (hud.view) {
            hud.view.transform.scaleX = hud.view.transform.scaleY = 1 / q.scale;
            hud.view.smooth = q.scale > 1;
        }
        sun.castShadow = q.shadows;
        sun.shadowArea = q.shadowArea;
        if (bloomFilter) bloomFilter.enabled = q.bloom;
        for (const m of perPixelMats) m.perPixel = q.perPixel;
        for (const s of sceneryGroups) s.g.count = Math.max(1, Math.ceil(s.n * Math.min(1, q.veg)));
        fog.far = q.far;
        if (eye.cam) eye.cam.far = q.far + 20;
        if (FIXED_Q < 0) tuaniStore.set((s) => void (s.cal = Math.min(level, 4)));
        monitor.skip();
    };
    const adaptive = createAdaptive({ top: TOP_Q, max: EXP_Q, start: startQ, apply: applyQuality, fixed: FIXED_Q >= 0 });
    applyQuality(startQ);

    // ---------- particles
    const spark = (x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, col: [number, number, number], grav = 9) => {
        if (parts.length >= 500 * Math.min(1, q.particles + 0.2)) return;
        parts.push({ x, y, z, vx, vy, vz, life, max: life, size, r: col[0], g: col[1], b: col[2], grav, drag: 2 });
    };
    const puff = (x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, col: [number, number, number]) => {
        if (puffList.length >= 260 * Math.min(1, q.particles + 0.2)) return;
        puffList.push({ x, y, z, vx, vy, vz, life, max: life, size, r: col[0], g: col[1], b: col[2], grav: -0.5, drag: 1.5 });
    };
    const CONF = [[0.95, 0.25, 0.3], [0.95, 0.8, 0.15], [0.25, 0.65, 0.9], [0.3, 0.75, 0.35], [0.95, 0.5, 0.75], [1, 1, 1]] as const;
    const burstConfetti = (x: number, y: number, z: number, n: number) => {
        for (let k = 0; k < n && confList.length < 300; k++) {
            const c = CONF[k % CONF.length]!;
            confList.push({ x, y, z, vx: range(-4, 4), vy: range(2, 6), vz: range(-4, 4), life: range(0.8, 1.6), max: 1.6, size: 1, r: c[0], g: c[1], b: c[2], grav: 6, drag: 1.2, rot: rnd() * TAU });
        }
    };
    const DUST: Record<string, [number, number, number]> = { playa: [0.92, 0.85, 0.7], granada: [0.75, 0.68, 0.6], cafetal: [0.6, 0.42, 0.3], volcan: [0.25, 0.22, 0.22] };

    // ---------- powers
    const placeOf = (k: TKart) => k.place;
    const rollItem = (k: TKart): TItem => {
        const p = placeOf(k);
        const r = rnd();
        if (p === 0) return r < 0.45 ? 'aceite' : r < 0.9 ? 'jocote' : 'chile';
        if (p >= 4) return r < 0.4 ? 'chile' : r < 0.75 ? 'cohete' : 'triple';
        return r < 0.3 ? 'jocote' : r < 0.45 ? 'triple' : r < 0.65 ? 'cohete' : r < 0.9 ? 'chile' : 'aceite';
    };
    const hit = (k: TKart, hard: boolean) => {
        if (k.spin > 0 || (k === me && GOD)) return;
        stats.hits++;
        k.spin = hard ? 1.4 : 1.0;
        k.spinDir = rnd() < 0.5 ? -1 : 1;
        k.speed *= hard ? 0.15 : 0.35;
        k.drift = 0;
        k.charge = 0;
        k.boost = 0;
        const near = Math.hypot(k.x - me.x, k.z - me.z);
        sfx('spin', k === me ? 1 : clamp(1 - near / 40, 0, 0.7));
        if (k === me) shake = 0.8;
    };
    const useItem = (k: TKart, backwards = false) => {
        if (!k.item || k.roulette > 0) return;
        const it = k.item;
        stats.items++;
        const fx = Math.sin(k.h);
        const fz = Math.cos(k.h);
        const near = clamp(1 - Math.hypot(k.x - me.x, k.z - me.z) / 50, 0, 1);
        if (it === 'chile') {
            k.boost = Math.max(k.boost, 1.4);
            sfx('boost', k === me ? 1 : near * 0.6);
        } else if (it === 'jocote' || it === 'triple') {
            const dir = backwards ? -1 : 1;
            const sp = backwards ? 6 : Math.max(k.speed + 16, 32);
            shots.push({ kind: 'jocote', x: k.x + fx * 1.6 * dir, y: k.y + 0.5, z: k.z + fz * 1.6 * dir, vx: fx * sp * dir, vz: fz * sp * dir, idx: k.idx, life: 5, bounces: 0, owner: k.id, target: -1, side: k.side });
            sfx('throw', k === me ? 1 : near * 0.7);
        } else if (it === 'cohete') {
            // it goes for the kart one place ahead
            const ahead = karts.find((o) => o.place === k.place - 1 && !o.finished);
            shots.push({ kind: 'cohete', x: k.x + fx * 1.6, y: k.y + 1, z: k.z + fz * 1.6, vx: fx * 38, vz: fz * 38, idx: k.idx, life: 9, bounces: 0, owner: k.id, target: ahead ? ahead.id : -1, side: k.side });
            sfx('rocket', k === me ? 1 : near * 0.7);
        } else if (it === 'aceite') {
            if (oilList.length >= 16) oilList.shift();
            oilList.push({ x: k.x - fx * 2.4, y: k.y + 0.03, z: k.z - fz * 2.4, life: 45, owner: k.id });
            sfx('splat', k === me ? 0.8 : near * 0.6);
        }
        k.count--;
        if (k.count <= 0) {
            k.item = null;
            k.count = 0;
        } else if (it === 'triple') k.item = 'triple';
        k.itemT = 0;
    };

    /** Counts for the test harness: drifts let go with a turbo, powers used, karts hit. */
    const stats = { turbos: 0, items: 0, hits: 0, bumps: 0 };

    // ---------- moving a kart
    const tmpV: V3 = { x: 0, y: 0, z: 0 };
    const stepKart = (k: TKart, dt: number, input: { steer: number; brake: boolean; drift: boolean; driftPressed: boolean }) => {
        const P = PILOTS[k.pilot]!;
        const racing = state === 'carrera' || state === 'meta';
        const lead = k.ai && racing ? aiPace(k) : 1;
        const topBase = SPD.top * (0.94 + P.speed * 0.02) * (k.ai && k !== me ? SPD.ai * lead : 1);
        const top = topBase * (k.offroad && k.boost <= 0 ? 0.55 : 1) * (k.boost > 0 ? 1.32 : 1);
        const accel = 0.32 + P.accel * 0.07;
        const go = racing && !k.finished ? 1 : k.finished ? 0.55 : 0;
        if (k.spin > 0) {
            k.spin -= dt;
            k.speed *= Math.pow(0.3, dt);
        } else {
            const target = input.brake ? (k.speed > 1 ? 0 : -6) : top * go;
            const rate = k.speed < target ? accel * (k.speed < 6 ? 2.2 : 1) : input.brake ? 2.4 : 1.2;
            k.speed += (target - k.speed) * Math.min(1, rate * dt);
            if (k.boost > 0) k.speed = Math.max(k.speed, topBase * 1.25);
        }
        k.boost = Math.max(0, k.boost - dt);
        k.hop = Math.max(0, k.hop - dt);
        // steering, and drifting
        k.steer += (input.steer - k.steer) * Math.min(1, dt * (k.ai ? 6 : 10));
        const sp = Math.abs(k.speed);
        const grip = clamp(sp / 7, 0, 1) * (1 - 0.22 * clamp((sp - 16) / 14, 0, 1));
        const turn = (1.55 + P.turn * 0.12) * grip;
        if (k.spin <= 0) {
            if (input.driftPressed && k.drift === 0 && sp > 9 && Math.abs(input.steer) > 0.25 && !k.offroad) {
                k.drift = Math.sign(input.steer);
                k.charge = 0;
                k.hop = 0.18;
                if (k === me) sfx('hop', 0.8);
            }
            if (k.drift !== 0 && (!input.drift || sp < 7)) {
                // let go: the turbo the drift charged
                const lvl = k.charge > 2.1 ? 2 : k.charge > 1 ? 1 : 0;
                if (lvl > 0) {
                    stats.turbos++;
                    k.boost = Math.max(k.boost, lvl === 2 ? 1.1 : 0.55);
                    if (k === me) sfx('miniturbo', 1, 0, lvl === 2 ? 1.2 : 1);
                }
                k.drift = 0;
                k.charge = 0;
            }
        }
        let yaw: number;
        if (k.drift !== 0) {
            const into = k.steer * k.drift; // -1 (opening out) .. 1 (tucking in)
            yaw = k.drift * turn * (0.78 + 0.42 * into);
            k.charge += dt * (0.7 + 0.5 * Math.max(0, into));
        } else yaw = k.steer * turn;
        if (k.spin <= 0) k.h -= yaw * dt * (k.speed >= 0 ? 1 : -1);
        else k.h += k.spinDir * dt * 11 * clamp(k.spin, 0, 1);
        // the body leans out into a drift
        k.bodyYaw += ((k.drift !== 0 ? -k.drift * 0.5 : 0) - k.bodyYaw) * Math.min(1, dt * 8);
        k.lean += ((k.drift !== 0 ? -k.drift * 0.08 : -k.steer * 0.05 * grip) - k.lean) * Math.min(1, dt * 6);
        // the velocity follows the nose, less tightly in a drift
        const fx = Math.sin(k.h);
        const fz = Math.cos(k.h);
        const hold = k.drift !== 0 ? 3.2 : k.spin > 0 ? 1.5 : k.offroad ? 7 : 9;
        k.vx += (fx * k.speed - k.vx) * Math.min(1, hold * dt);
        k.vz += (fz * k.speed - k.vz) * Math.min(1, hold * dt);
        k.x += k.vx * dt;
        k.z += k.vz * dt;
        // where on the track, the walls
        const prevIdx = k.idx;
        const n = nearest(track, k.x, k.z, k.idx);
        k.idx = n.i;
        k.side = n.side;
        if (Math.abs(k.side) > WALL) {
            const over = Math.abs(k.side) - WALL;
            const sgn = Math.sign(k.side);
            const rx = RX(k.idx);
            const rz = RZ(k.idx);
            k.x -= rx * over * sgn;
            k.z -= rz * over * sgn;
            k.side = sgn * WALL;
            const lat = k.vx * rx + k.vz * rz;
            if (lat * sgn > 0) {
                k.vx -= rx * lat * 1.5;
                k.vz -= rz * lat * 1.5;
                if (Math.abs(lat) > 3) {
                    k.speed *= 0.72;
                    const near = Math.hypot(k.x - me.x, k.z - me.z);
                    sfx('bump', k === me ? clamp(Math.abs(lat) / 10, 0.3, 1) : clamp(1 - near / 30, 0, 0.5));
                    if (k === me) shake = Math.max(shake, 0.35);
                    for (let s = 0; s < 6; s++) spark(k.x + rx * sgn, k.y + 0.4, k.z + rz * sgn, range(-3, 3), range(1, 4), range(-3, 3), 0.35, 0.08, [1, 0.8, 0.4]);
                }
            }
        }
        k.offroad = Math.abs(k.side) > KERB;
        k.kerb = !k.offroad && Math.abs(k.side) > HALF;
        // up and down with the road
        const ty = track.y[k.idx]!;
        k.y += (ty - k.y) * Math.min(1, dt * 14);
        const a = (k.idx + 4) % N;
        const b = (k.idx - 4 + N) % N;
        const slope = (track.y[a]! - track.y[b]!) / 8;
        const along = fx * track.tx[k.idx]! + fz * track.tz[k.idx]!;
        k.pitch += (Math.atan(slope * along) - k.pitch) * Math.min(1, dt * 8);
        k.wheel += (k.speed * dt) / 0.27;
        // laps: over the line forwards (having been halfway round), or back over it
        if (prevIdx > N * 0.85 && k.idx < N * 0.15) {
            if (k.half) {
                k.lap++;
                k.half = false;
                if (k.lap > 1) {
                    const lapTime = raceT - k.lapT;
                    if (!k.best || lapTime < k.best) k.best = lapTime;
                }
                k.lapT = raceT;
                if (k.lap > LAPS && !k.finished) finish(k);
                else if (k === me && k.lap > 1) {
                    if (k.lap === LAPS) {
                        say('¡Última vuelta!', '', 2.2);
                        finalLap = true;
                        song.setTempo(tm.tempo * 1.1);
                        sfx('lap', 1, 0, 1.25);
                    } else {
                        say('Vuelta ' + k.lap, clock(raceT - (raceT - (k.best || 0))), 1.5);
                        sfx('lap');
                    }
                }
            }
        } else if (prevIdx < N * 0.15 && k.idx > N * 0.85) {
            k.lap--;
            k.half = true;
        }
        if (k.idx > N * 0.4 && k.idx < N * 0.6) k.half = true;
        k.prog = k.lap * N + k.idx;
        // turbo pads
        for (const p of pads) {
            const d = (k.idx - p.idx + N) % N;
            if ((d < 3 || d > N - 2) && Math.abs(k.side - p.side) < 1.9) {
                if (k.boost < 0.5 && k === me) sfx('boost', 0.8);
                k.boost = Math.max(k.boost, 1);
            }
        }
        // dust off the road, sparks of a drift, flames of a turbo
        if (q.particles > 0.3) {
            const bx = k.x - fx * 1.1;
            const bz = k.z - fz * 1.1;
            const rx = -fz;
            const rz = fx;
            if ((k.offroad || look === 'cafetal') && sp > 6 && rnd() < dt * 30 * q.particles) {
                const c = DUST[look]!;
                puff(bx + rx * range(-0.5, 0.5), k.y + 0.2, bz + rz * range(-0.5, 0.5), range(-1, 1) - k.vx * 0.1, range(0.5, 1.5), range(-1, 1) - k.vz * 0.1, range(0.5, 1), range(0.4, 0.8), c);
            }
            if (k.drift !== 0) {
                // sparks from the back wheels, white, then blue, then orange as the turbo charges
                const col: [number, number, number] = k.charge > 2.1 ? [1, 0.55, 0.15] : k.charge > 1 ? [0.35, 0.7, 1] : [0.9, 0.9, 0.9];
                if (k.charge > 0.35)
                    for (const s of [-1, 1])
                        for (let e = 0; e < 2; e++)
                            if (rnd() < dt * 45 * q.particles) spark(bx + rx * s * 0.66, k.y + 0.14, bz + rz * s * 0.66, range(-2.5, 2.5) - fx * 3 + rx * s * 2, range(1.5, 4), range(-2.5, 2.5) - fz * 3 + rz * s * 2, range(0.2, 0.4), k.charge > 1 ? 0.16 : 0.09, col);
                // and the tyres smoke
                if (rnd() < dt * 14 * q.particles) puff(bx + rx * k.drift * 0.6, k.y + 0.2, bz + rz * k.drift * 0.6, range(-0.5, 0.5), range(0.3, 0.9), range(-0.5, 0.5), range(0.5, 0.9), 0.5, [0.85, 0.85, 0.85]);
            }
            if (k.boost > 0 && rnd() < dt * 50 * q.particles) {
                for (const s of [-1, 1]) spark(k.x - fx * 1.3 + rx * s * 0.18, k.y + 0.48, k.z - fz * 1.3 + rz * s * 0.18, -fx * 5 + range(-1, 1), range(0, 1), -fz * 5 + range(-1, 1), 0.22, 0.12, [1, range(0.4, 0.8), 0.1], -2);
            }
        }
        // the computer drives round others' oil and out of the way of walls
        void tmpV;
    };

    /** How fast the computer's drivers go next to you: closer behind, faster; far ahead, slower. */
    const aiPace = (k: TKart) => {
        if (k === me) return 1;
        const d = k.prog - me.prog;
        if (d < -40) return 1 + clamp((-d - 40) / 300, 0, 1) * 0.1;
        if (d > 80) return 1 - clamp((d - 80) / 300, 0, 1) * 0.08;
        return 1;
    };

    // the computer at the wheel: a point ahead on its own line, drifts in the long bends, powers used
    const aiInput = (k: TKart, dt: number) => {
        const sp = Math.abs(k.speed);
        k.lineT -= dt;
        if (k.lineT <= 0) {
            k.lineT = range(2, 5);
            k.line = range(-0.55, 0.55);
            k.wantBoxes = !k.item && rnd() < 0.7;
        }
        let line = k.line;
        // to the piñatas ahead, if it has no power
        if (k.wantBoxes && !k.item) {
            for (const b of boxes) {
                const d = (b.idx - k.idx + N) % N;
                if (d > 4 && d < 50 && b.out <= 0) {
                    line = b.side / HALF;
                    break;
                }
            }
        }
        // round oil on the road
        for (const o of oilList) {
            const n = nearest(track, o.x, o.z, k.idx, 30);
            const d = (n.i - k.idx + N) % N;
            if (d > 2 && d < 30 && Math.abs(n.side - line * HALF) < 2.2) line = clamp((n.side + (n.side > 0 ? -3.4 : 3.4)) / HALF, -0.8, 0.8);
        }
        const ahead = Math.round(7 + sp * 0.45);
        const t = (k.idx + ahead) % N;
        const tx = track.x[t]! + RX(t) * line * HALF;
        const tz = track.z[t]! + RZ(t) * line * HALF;
        const want = Math.atan2(tx - k.x, tz - k.z);
        const diff = wrapAngle(want - k.h);
        let steer = clamp(-diff * 2.6, -1, 1);
        // the bend ahead: drift through the long ones
        let bend = 0;
        for (let s = 6; s < 30; s += 3) bend += track.bend[(k.idx + s) % N]!;
        bend /= 8;
        let drift = k.drift !== 0;
        let pressed = false;
        if (k.drift === 0 && Math.abs(bend) > 0.022 && sp > 12 && rnd() < SPD.drift * dt * 4) {
            pressed = true;
            drift = true;
            steer = bend > 0 ? -1 : 1;
        }
        if (k.drift !== 0) {
            // hold it while the bend lasts; steer to keep on the line
            if (Math.abs(bend) < 0.008 || Math.abs(diff) > 0.9 || k.charge > 2.6) drift = false;
            steer = clamp(-diff * 2 + k.drift * 0.3, -1, 1);
        }
        // stuck against a wall: back off
        if (sp < 2 && (state === 'carrera')) k.stuckT += dt;
        else k.stuckT = 0;
        const brake = k.stuckT > 1.2 && k.stuckT < 2.2;
        if (brake) steer = -steer;
        // powers
        if (k.item && k.roulette <= 0) {
            k.itemT += dt;
            const it = k.item;
            if (it === 'chile' && k.itemT > 0.6 && Math.abs(bend) < 0.012) useItem(k);
            else if (it === 'cohete' && k.itemT > 1.2) useItem(k);
            else if (it === 'jocote' || it === 'triple') {
                const target = karts.find((o) => o !== k && !o.finished && ((o.idx - k.idx + N) % N) < 40 && ((o.idx - k.idx + N) % N) > 3 && Math.abs(wrapAngle(Math.atan2(o.x - k.x, o.z - k.z) - k.h)) < 0.12);
                const behind = karts.find((o) => o !== k && ((k.idx - o.idx + N) % N) < 12 && ((k.idx - o.idx + N) % N) > 1);
                if (target && k.itemT > 0.5) useItem(k);
                else if (behind && k.itemT > 2 && rnd() < dt) useItem(k, true);
                else if (k.itemT > 8) useItem(k);
            } else if (it === 'aceite') {
                const behind = karts.find((o) => o !== k && ((k.idx - o.idx + N) % N) < 16 && ((k.idx - o.idx + N) % N) > 2);
                if ((behind && k.itemT > 1) || k.itemT > 7) useItem(k);
            }
        }
        return { steer, brake, drift, driftPressed: pressed };
    };

    const finish = (k: TKart) => {
        k.finished = true;
        k.finishT = raceT;
        k.drift = 0;
        if (k === me) {
            state = 'meta';
            stateT = 0;
            const place = karts.filter((o) => o.finished).length;
            say(place === 1 ? '¡GANASTE!' : ordinal(place) + ' lugar', clock(raceT), 4);
            sfx(place <= 3 ? 'fanfare' : 'lap', 1);
            sfx('cheer', place <= 3 ? 1 : 0.5);
            setLayer('strings', 1);
            if (place === 1) burstConfetti(me.x, me.y + 2, me.z, 120);
        }
    };

    // ---------- the computer's karts that have not finished when you do: their times worked out
    const settleRace = () => {
        if (raceDone) return;
        raceDone = true;
        for (const k of karts) {
            if (k.finished) continue;
            const left = (LAPS + 1) * N - k.prog;
            k.finished = true;
            k.finishT = raceT + left / Math.max(10, SPD.top * 0.85);
        }
        finalOrder = [...karts].sort((a, b) => a.finishT - b.finishT).map((k) => k.id);
        // the records
        const myPlace = finalOrder.indexOf(me.id);
        tuaniStore.set((s) => {
            if (myPlace === 0) s.victorias = (s.victorias ?? 0) + 1;
            const id = track.def.id;
            if (me.best && (!s.vueltas[id] || me.best < s.vueltas[id]!)) s.vueltas = { ...s.vueltas, [id]: Math.round(me.best * 100) / 100 };
        });
        if (session.mode === 'copa') finalOrder.forEach((kid, place) => (session.points[karts[kid]!.pilot] = (session.points[karts[kid]!.pilot] ?? 0) + POINTS[place]!));
    };

    // ---------- messages
    const say = (a: string, b: string, t: number) => {
        banner = [a, b];
        bannerT = t;
    };
    const showBox = (on: boolean) => {
        for (const s of [hud.box, hud.boxEdge, hud.who, hud.say, hud.next]) if (s) s.visible = on;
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
        get raceT() {
            return raceT;
        },
        get logic() {
            return logicMs;
        },
        stats: () => ({ ...stats }),
        karts: () => karts.map((k) => ({ id: k.id, pilot: PILOTS[k.pilot]!.name, lap: k.lap, idx: k.idx, side: +k.side.toFixed(2), speed: +k.speed.toFixed(1), place: k.place, item: k.item, finished: k.finished, t: +k.finishT.toFixed(2), best: +k.best.toFixed(2), drift: k.drift, boost: +k.boost.toFixed(2) })),
        me: () => ({ x: me.x, z: me.z, h: me.h, idx: me.idx, lap: me.lap, place: me.place, speed: me.speed, drift: me.drift, charge: me.charge, shots: shots.length }),
        order: () => finalOrder,
        points: () => [...session.points],
        song: () => song.errors,
        backend: () => game.getBackend(),
        /** Puts the player near the end of the race (for testing the finish). */
        toEnd: () => {
            for (const k of karts) k.lap = LAPS;
        },
    };
    (window as unknown as { __tuani: typeof api }).__tuani = api;
    const toMenu = () => salirAlMenu(() => scene.change('Menu'));
    useCleanup(() => {
        marcarJuego(null);
        delete (window as unknown as { __tuani?: unknown }).__tuani;
    });
    /** The next race, or another screen: the scene starts again with it. */
    const restartWith = (next: typeof session.next) => {
        session.next = next;
        scene.restart('Tuani');
    };

    // ---------- taps on the screen, for the menus on a phone
    let tapId: number | null = null;
    let tapStart = { x: 0, y: 0, t: 0 };
    let tapDone = false;
    const swipe = { left: false, right: false, up: false, down: false, tap: false };
    const readSwipes = () => {
        swipe.left = swipe.right = swipe.up = swipe.down = swipe.tap = false;
        const fingers = pointer.touches();
        const f = tapId === null ? undefined : fingers.find((ff) => ff.pointerId === tapId);
        if (!f) {
            if (tapId !== null && !tapDone && performance.now() - tapStart.t < 300) swipe.tap = true;
            tapId = null;
            const nf = fingers.find((ff) => !sobreControl(ff.screenX, ff.screenY) && ff.screenX > SX && ff.screenX < SX + SW && ff.screenY > SY && ff.screenY < SY + SH);
            if (nf) {
                tapId = nf.pointerId;
                tapStart = { x: nf.screenX, y: nf.screenY, t: performance.now() };
                tapDone = false;
            }
            return;
        }
        if (tapDone) return;
        const dx = f.screenX - tapStart.x;
        const dy = f.screenY - tapStart.y;
        if (Math.hypot(dx, dy) > 16) {
            tapDone = true;
            if (Math.abs(dx) > Math.abs(dy)) {
                if (dx < 0) swipe.left = true;
                else swipe.right = true;
            } else if (dy < 0) swipe.up = true;
            else swipe.down = true;
        }
    };

    // ---------- drawing a kart
    const place: TMeshInstancePlacement = {};
    const kq = qNew();
    const pq = qNew();
    const wq = qNew();
    const at: V3 = { x: 0, y: 0, z: 0 };
    const used = new Map<TMeshInstances, number>();
    const tint = { r: 1, g: 1, b: 1, a: 1 };
    const putPart = (g: TMeshInstances, k: { x: number; y: number; z: number }, lx: number, ly: number, lz: number, q0: Q, s: number, col: string | null) => {
        qRot(kq, lx, ly, lz, at);
        place.x = k.x + at.x;
        place.y = k.y + at.y;
        place.z = k.z + at.z;
        place.quaternion = q0;
        place.scaleX = place.scaleY = place.scaleZ = s;
        place.tint = col ?? '#ffffff';
        place.data = undefined;
        place.rotationX = place.rotationY = place.rotation = 0;
        const i = used.get(g) ?? 0;
        used.set(g, i + 1);
        g.set(i, place);
    };
    const drawKarts = (camX: number, camZ: number) => {
        used.clear();
        let nb = 0;
        for (const k of karts) {
            const P = PILOTS[k.pilot]!;
            const near = (q.shadows || warm <= WARM) && Math.hypot(k.x - camX, k.z - camZ) < q.shadowArea * 0.4;
            const S = KS[near ? 0 : 1]!;
            const yaw = k.h + Math.PI + k.bodyYaw;
            const hopY = k.hop > 0 ? Math.sin((k.hop / 0.18) * Math.PI) * 0.22 : 0;
            const rumble = k.kerb || k.offroad ? Math.sin(time * 60 + k.id) * 0.02 : 0;
            qYPR(kq, yaw, k.pitch, k.lean + rumble);
            const base = { x: k.x, y: k.y + hopY, z: k.z };
            putPart(S.body, base, 0, 0.02, 0, kq, 1, P.body);
            putPart(S.trim, base, 0, 0.02, 0, kq, 1, null);
            // the wheels: the front ones turn with the steering
            for (let w = 0; w < 4; w++) {
                const front = w < 2;
                const sx = w % 2 ? 0.66 : -0.66;
                const sz = front ? -0.72 : 0.72;
                qYPR(wq, yaw + (front ? -k.steer * 0.4 : 0), k.pitch, k.lean);
                qMul(pq, wq, qAxis(TMPQ1, 1, 0, 0, -k.wheel));
                putPart(S.wheel, base, sx, 0.27, sz, pq, front ? 0.92 : 1.05, null);
            }
            // the driver
            const tall = P.kind === 'gigantona' ? 1.25 : 1;
            putPart(S.torso, base, 0, 0.02, 0, kq, 1, P.shirt);
            for (const s of [-1, 1]) {
                qMul(pq, kq, qAxis(TMPQ1, 1, 0, 0, -1.05));
                putPart(S.arm, base, s * 0.28, 1.02, 0.12, pq, 1, P.shirt);
            }
            const headY = 1.32 + (tall - 1) * 0.5;
            qMul(pq, kq, qAxis(TMPQ1, 0, 1, 0, -k.steer * 0.25));
            if (P.kind !== 'gigantona') putPart(S.head, base, 0, headY, 0.18, pq, 1, P.skin);
            putPart(S.hats[P.kind], base, 0, headY, 0.18, pq, 1, P.hat);
            // a soft shadow under it, where the sun's doesn't reach
            if (!near) {
                place.x = k.x;
                place.y = track.y[k.idx]! + 0.06;
                place.z = k.z;
                place.quaternion = null;
                place.rotationX = 0;
                place.rotationY = yaw;
                place.rotation = 0;
                place.scaleX = 1.7;
                place.scaleZ = 2.6;
                place.scaleY = 1;
                place.tint = '#ffffff';
                blobs.set(nb++, place);
            }
        }
        blobs.count = nb;
        for (const S of KS) for (const g of [S.body, S.trim, S.wheel, S.torso, S.arm, S.head, ...Object.values(S.hats)]) g.count = used.get(g) ?? 0;
    };

    // ---------- the frame
    let logicMs = 0;
    useUpdate((delta) => {
        const t0 = performance.now();
        const frameMs = monitor.tick();
        const dt = Math.min(delta, 1 / 20);
        time += dt;
        stateT += dt;
        const c3 = eye.cam;
        if (!c3) return;
        warm++;
        const busy = warm < WARM + 30 || paused;
        adaptive.update(frameMs, monitor.budget, busy);
        readSwipes();
        const A = actions.justPressed('fire') || swipe.tap || (keys.justPressed('Enter') && !actions.justPressed('pause'));
        const B = actions.justPressed('dash');
        const UP = actions.justPressed('up') || swipe.up;
        const DOWN = actions.justPressed('down') || swipe.down;
        const LEFT = actions.justPressed('left') || swipe.left;
        const RIGHT = actions.justPressed('right') || swipe.right;

        if (actions.justPressed('music')) {
            memoryStore.set((s) => void (s.music = !s.music));
            song.setVolume(memoryStore.state.music ? MUSIC_VOL : 0);
        }

        // ---------- pause
        if (actions.justPressed('pause') && (state === 'carrera' || state === 'cuenta' || state === 'meta')) {
            paused = !paused;
            menuSel = 0;
            sfx('blip');
        }
        let menuItems: string[] = [];
        if (paused) menuItems = ['Continuar', 'Calidad: ' + (adaptive.fixed ? QUALITY[adaptive.level]!.name : 'automática (' + QUALITY[adaptive.level]!.name + ')'), 'Ver rendimiento: ' + (showPerf ? 'sí' : 'no'), 'Reiniciar carrera', session.mode === 'copa' ? 'Dejar la copa' : 'Salir al título', 'Volver al menú'];
        else if (state === 'titulo') menuItems = ['Copa Tuani (4 pistas)', 'Carrera libre', 'Velocidad: ' + SPEEDS[session.cc]!.name, 'Volver al menú'];
        else if (state === 'resultados' && stateT > 1) menuItems = session.mode === 'copa' ? (session.track < 3 ? ['Siguiente pista', 'Dejar la copa'] : ['Ver el podio']) : ['Correr otra vez', 'Otra pista', 'Volver al título'];
        else if (state === 'podio' && stateT > 2.5) menuItems = ['Volver al título', 'Volver al menú'];
        if (menuItems.length) {
            if (UP) menuSel = (menuSel + menuItems.length - 1) % menuItems.length;
            if (DOWN) menuSel = (menuSel + 1) % menuItems.length;
            if (UP || DOWN) sfx('blip');
            const lr = LEFT ? -1 : RIGHT ? 1 : 0;
            if (paused) {
                if (menuSel === 1 && (A || lr)) {
                    const opts = [-1, 0, 1, 2, 3, 4, 5, 6, EXP_Q];
                    const cur = adaptive.fixed ? opts.indexOf(adaptive.level) : 0;
                    const next = opts[(cur + (lr || 1) + opts.length) % opts.length]!;
                    adaptive.fixed = next >= 0;
                    if (next >= 0) adaptive.force(next);
                    else if (adaptive.level > TOP_Q) adaptive.force(TOP_Q);
                    sfx('blip');
                } else if (menuSel === 2 && (A || lr)) {
                    showPerf = !showPerf;
                    tuaniStore.set((s) => void (s.perf = showPerf ? 1 : 0));
                } else if (A && menuSel === 0) paused = false;
                else if (A && menuSel === 3) return restartWith('carrera');
                else if (A && menuSel === 4) {
                    session.mode = 'titulo';
                    return restartWith('titulo');
                } else if (A && menuSel === 5) return toMenu();
                if (B) paused = false;
            } else if (state === 'titulo') {
                if (menuSel === 2 && (A || lr)) {
                    session.cc = (session.cc + (lr || 1) + 3) % 3;
                    tuaniStore.set((s) => void (s.cc = session.cc));
                    sfx('blip');
                } else if (A && menuSel === 0) {
                    session.mode = 'copa';
                    session.points = [0, 0, 0, 0, 0, 0];
                    sfx('got');
                    if (!tuaniStore.state.historia) {
                        state = 'historia';
                        page = 0;
                        pageT = 0;
                    } else state = 'pilotos';
                    stateT = 0;
                    menuSel = 0;
                } else if (A && menuSel === 1) {
                    session.mode = 'libre';
                    sfx('got');
                    state = 'pilotos';
                    stateT = 0;
                } else if (A && menuSel === 3) return toMenu();
            } else if (state === 'resultados' && A) {
                sfx('got');
                if (session.mode === 'copa') {
                    if (session.track >= 3) {
                        // the podium is on the beach, in the sun
                        session.track = 0;
                        return restartWith('podio');
                    }
                    if (menuSel === 0) {
                        session.track++;
                        return restartWith('carrera');
                    }
                    session.mode = 'titulo';
                    return restartWith('titulo');
                }
                if (menuSel === 0) return restartWith('carrera');
                if (menuSel === 1) {
                    state = 'pistas';
                    stateT = 0;
                    return;
                }
                session.mode = 'titulo';
                return restartWith('titulo');
            } else if (state === 'podio' && A) {
                session.mode = 'titulo';
                session.track = 0;
                if (menuSel === 0) return restartWith('titulo');
                return toMenu();
            }
        }

        // ---------- the story, choosing a driver and a track
        if (state === 'historia') {
            pageT += dt;
            const p = STORY[page]!;
            const shown = Math.floor(pageT * 45) >= p.text.length;
            if (A || B) {
                if (!shown) pageT = 99;
                else {
                    page++;
                    pageT = 0;
                    sfx('blip');
                }
            }
            if (actions.justPressed('pause') || page >= STORY.length) {
                tuaniStore.set((s) => void (s.historia = 1));
                state = 'pilotos';
                stateT = 0;
            }
        } else if (state === 'pilotos') {
            if (LEFT) pick = (pick + KARTS - 1) % KARTS;
            if (RIGHT) pick = (pick + 1) % KARTS;
            if (LEFT || RIGHT) sfx('blip');
            // the kart on show changes with the choice
            me.pilot = pick;
            if (A && stateT > 0.2) {
                session.pilot = pick;
                tuaniStore.set((s) => void (s.piloto = pick));
                sfx('got');
                if (session.mode === 'copa') {
                    session.track = 0;
                    return restartWith('carrera');
                }
                state = 'pistas';
                stateT = 0;
            } else if (B) {
                state = 'titulo';
                stateT = 0;
                menuSel = session.mode === 'copa' ? 0 : 1;
            }
        } else if (state === 'pistas') {
            if (LEFT) trackPick = (trackPick + 3) % 4;
            if (RIGHT) trackPick = (trackPick + 1) % 4;
            if (LEFT || RIGHT) sfx('blip');
            if (A && stateT > 0.2) {
                session.track = trackPick;
                sfx('got');
                return restartWith('carrera');
            } else if (B) {
                state = 'pilotos';
                stateT = 0;
            }
        } else if (state === 'previa') {
            // a look round the track while its name shows; A skips it
            if ((A || B || stateT > 4.2) && warm > WARM) {
                state = 'cuenta';
                stateT = 0;
                lastCount = 4;
                if (MOBILE) hintT = 7;
            }
        } else if (state === 'cuenta') {
            const c = Math.ceil(3 - stateT);
            if (c !== lastCount && c > 0) {
                lastCount = c;
                sfx('beep');
            }
            if (stateT >= 3) {
                state = 'carrera';
                stateT = 0;
                raceT = 0;
                sfx('go');
                say('¡YA!', '', 0.9);
                setLayer('second', 1);
                setLayer('strings', 0.25, 2);
                for (const k of karts) k.lapT = 0;
            }
        } else if (state === 'meta' && (stateT > 5 || karts.every((k) => k.finished))) {
            settleRace();
            state = 'resultados';
            stateT = 0;
            menuSel = 0;
            sfx('blip');
        }

        // ---------- the race
        const running = (state === 'carrera' || state === 'meta' || state === 'cuenta' || state === 'pilotos' || state === 'titulo' || state === 'previa' || state === 'historia' || state === 'pistas') && !paused;
        if (running) {
            if (state === 'carrera' || state === 'meta') raceT += dt;
            // the player's input
            let steer = 0;
            if (actions.isDown('left')) steer -= 1;
            if (actions.isDown('right')) steer += 1;
            if (joystick.active && Math.abs(joystick.x) > 0.12) steer = clamp(joystick.x * 1.25, -1, 1);
            const driftHeld = actions.isDown('dash');
            const playerInput = { steer, brake: actions.isDown('down'), drift: driftHeld, driftPressed: actions.justPressed('dash') || (driftHeld && me.drift === 0 && Math.abs(steer) > 0.5) };
            if (state === 'carrera' && !me.ai) {
                if (A && me.item && me.roulette <= 0) useItem(me, actions.isDown('down'));
            }
            for (const k of karts) {
                const inp = state === 'carrera' || state === 'meta' ? (k.ai || k.finished ? aiInput(k, dt) : playerInput) : { steer: 0, brake: false, drift: false, driftPressed: false };
                stepKart(k, dt, inp);
                // the roulette of a new power
                if (k.roulette > 0) {
                    k.roulette -= dt;
                    if (k === me && Math.floor(k.roulette * 14) !== Math.floor((k.roulette + dt) * 14)) sfx('tick', 0.7);
                    if (k.roulette <= 0 && k === me) sfx('got', 0.8);
                }
            }
            // karts bump each other
            for (let i = 0; i < KARTS; i++)
                for (let j = i + 1; j < KARTS; j++) {
                    const a = karts[i]!;
                    const b = karts[j]!;
                    const dx = b.x - a.x;
                    const dz = b.z - a.z;
                    const d = Math.hypot(dx, dz);
                    if (d > 1.9 || d < 1e-4) continue;
                    const nx = dx / d;
                    const nz = dz / d;
                    const push = (1.9 - d) / 2;
                    a.x -= nx * push;
                    a.z -= nz * push;
                    b.x += nx * push;
                    b.z += nz * push;
                    const rel = (b.vx - a.vx) * nx + (b.vz - a.vz) * nz;
                    if (rel < 0) {
                        const wa = 1 + (PILOTS[b.pilot]!.speed - PILOTS[a.pilot]!.speed) * 0.08;
                        a.vx += nx * rel * 0.6 * wa;
                        a.vz += nz * rel * 0.6 * wa;
                        b.vx -= nx * rel * 0.6 * (2 - wa);
                        b.vz -= nz * rel * 0.6 * (2 - wa);
                        if ((a === me || b === me) && rel < -2) {
                            sfx('bump', 0.6);
                            shake = Math.max(shake, 0.25);
                        }
                    }
                }
            // places
            if (state === 'carrera' || state === 'meta') {
                const byPlace = [...karts].sort((a, b) => (a.finished && b.finished ? a.finishT - b.finishT : a.finished ? -1 : b.finished ? 1 : b.prog - a.prog));
                byPlace.forEach((k, i) => (k.place = i));
            }
            // the piñatas
            for (const b of boxes) {
                b.spin += dt * 1.6;
                if (b.out > 0) {
                    b.out -= dt;
                    continue;
                }
                for (const k of karts) {
                    if (Math.abs(k.x - b.x) > 1.8 || Math.abs(k.z - b.z) > 1.8) continue;
                    if (Math.hypot(k.x - b.x, k.z - b.z) > 1.7) continue;
                    b.out = 2.5;
                    burstConfetti(b.x, b.y, b.z, k === me ? 40 : 16);
                    const near = Math.hypot(k.x - me.x, k.z - me.z);
                    sfx('pop', k === me ? 1 : clamp(1 - near / 40, 0, 0.6));
                    if (!k.item) {
                        k.item = rollItem(k);
                        k.count = k.item === 'triple' ? 3 : 1;
                        k.roulette = k === me ? 1.1 : 0.4;
                        k.itemT = 0;
                    }
                    break;
                }
            }
            // the jocotes and rockets
            for (let s = shots.length - 1; s >= 0; s--) {
                const sh = shots[s]!;
                sh.life -= dt;
                if (sh.kind === 'cohete') {
                    // along the road, then straight at its target when close
                    const tgt = sh.target >= 0 ? karts[sh.target]! : null;
                    let tx: number;
                    let tz: number;
                    if (tgt && Math.hypot(tgt.x - sh.x, tgt.z - sh.z) < 16) {
                        tx = tgt.x;
                        tz = tgt.z;
                    } else {
                        const ahead = (sh.idx + 10) % N;
                        const side = tgt ? tgt.side * 0.8 : 0;
                        tx = track.x[ahead]! + RX(ahead) * side;
                        tz = track.z[ahead]! + RZ(ahead) * side;
                    }
                    const d = Math.hypot(tx - sh.x, tz - sh.z) || 1;
                    const sp = 40;
                    sh.vx += ((tx - sh.x) / d * sp - sh.vx) * Math.min(1, dt * 6);
                    sh.vz += ((tz - sh.z) / d * sp - sh.vz) * Math.min(1, dt * 6);
                    if (q.particles > 0.3) {
                        spark(sh.x, sh.y, sh.z, range(-1, 1), range(0, 1), range(-1, 1), 0.25, 0.12, [1, range(0.5, 0.9), 0.2], -1);
                        if (rnd() < 0.5) puff(sh.x, sh.y, sh.z, range(-0.3, 0.3), 0.6, range(-0.3, 0.3), 0.8, 0.5, [0.8, 0.8, 0.8]);
                    }
                }
                sh.x += sh.vx * dt;
                sh.z += sh.vz * dt;
                const n = nearest(track, sh.x, sh.z, sh.idx);
                sh.idx = n.i;
                sh.y += (track.y[n.i]! + (sh.kind === 'cohete' ? 0.9 : 0.4) - sh.y) * Math.min(1, dt * 10);
                if (Math.abs(n.side) > WALL - 0.4) {
                    if (sh.kind === 'cohete') sh.life = 0;
                    else {
                        // a jocote bounces off the wall
                        const rx = RX(n.i);
                        const rz = RZ(n.i);
                        const lat = sh.vx * rx + sh.vz * rz;
                        if (lat * Math.sign(n.side) > 0) {
                            sh.vx -= 2 * lat * rx;
                            sh.vz -= 2 * lat * rz;
                            sh.bounces++;
                            if (sh.bounces > 4) sh.life = 0;
                        }
                    }
                }
                let gone = sh.life <= 0;
                for (const k of karts) {
                    if (gone) break;
                    if (k.id === sh.owner && sh.life > (sh.kind === 'cohete' ? 8.6 : 4.6)) continue;
                    if (Math.hypot(k.x - sh.x, k.z - sh.z) < (sh.kind === 'cohete' ? 1.6 : 1.3)) {
                        hit(k, sh.kind === 'cohete');
                        gone = true;
                        if (sh.kind === 'cohete') {
                            sfx('boom', clamp(1 - Math.hypot(k.x - me.x, k.z - me.z) / 60, 0.1, 1));
                            boomLight.transform.x = sh.x;
                            boomLight.transform.y = sh.y + 1;
                            boomLight.transform.z = sh.z;
                            boomLight.intensity = 3;
                            for (let p = 0; p < 30; p++) spark(sh.x, sh.y, sh.z, range(-7, 7), range(2, 9), range(-7, 7), range(0.4, 0.9), 0.14, [1, range(0.4, 0.9), 0.15]);
                            for (let p = 0; p < 10; p++) puff(sh.x, sh.y, sh.z, range(-2, 2), range(1, 3), range(-2, 2), 1.2, 1, [0.35, 0.33, 0.3]);
                        } else for (let p = 0; p < 10; p++) spark(sh.x, sh.y, sh.z, range(-3, 3), range(1, 4), range(-3, 3), 0.4, 0.1, [1, 0.6, 0.2]);
                    }
                }
                // two shots meet: both gone
                if (!gone)
                    for (const o of shots)
                        if (o !== sh && Math.hypot(o.x - sh.x, o.z - sh.z) < 1) {
                            o.life = 0;
                            gone = true;
                        }
                if (gone) shots.splice(s, 1);
            }
            // the oil
            for (let o = oilList.length - 1; o >= 0; o--) {
                const oil = oilList[o]!;
                oil.life -= dt;
                let gone = oil.life <= 0;
                for (const k of karts)
                    if (!gone && Math.hypot(k.x - oil.x, k.z - oil.z) < 1.4 && !(k.id === oil.owner && oil.life > 43.5)) {
                        hit(k, false);
                        sfx('splat', k === me ? 1 : 0.3);
                        gone = true;
                    }
                if (gone) oilList.splice(o, 1);
            }
            // wrong way
            if (state === 'carrera') {
                const along = Math.sin(me.h) * track.tx[me.idx]! + Math.cos(me.h) * track.tz[me.idx]!;
                wrongWay = along < -0.3 && Math.abs(me.speed) > 3 ? wrongWay + dt : 0;
                if (wrongWay > 0.8 && Math.floor(wrongWay * 2) !== Math.floor((wrongWay - dt) * 2)) sfx('wrong', 0.6);
            }
        }

        // ---------- particles move
        boomLight.intensity = Math.max(0, boomLight.intensity - dt * 8);
        for (const list of [parts, puffList, confList] as TPart[][]) {
            for (let i = list.length - 1; i >= 0; i--) {
                const p = list[i]!;
                p.life -= dt;
                if (p.life <= 0) {
                    list.splice(i, 1);
                    continue;
                }
                p.vy -= p.grav * dt;
                const dr = Math.pow(1 / (1 + p.drag), dt);
                p.vx *= dr;
                p.vz *= dr;
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.z += p.vz * dt;
            }
        }

        // ---------- the camera
        const fx = Math.sin(me.h);
        const fz = Math.cos(me.h);
        let camX: number, camY: number, camZ: number, lookX: number, lookY: number, lookZ: number;
        if (state === 'titulo' || state === 'previa' || state === 'historia' || state === 'pistas') {
            // gliding round the track, high
            const along = (time * (state === 'previa' ? 34 : 14)) % N;
            const i = Math.floor(along);
            const j = (i + 30) % N;
            const side = Math.sin(time * 0.2) * 10;
            camX = track.x[i]! + RX(i) * side;
            camZ = track.z[i]! + RZ(i) * side;
            camY = track.y[i]! + (state === 'previa' ? 6 : 9);
            lookX = track.x[j]!;
            lookZ = track.z[j]!;
            lookY = track.y[j]! + 1;
            cam.x = camX;
            cam.y = camY;
            cam.z = camZ;
        } else if (state === 'pilotos' || state === 'podio') {
            // round the player's kart on the grid
            cam.orbit += dt * 0.5;
            const r = state === 'pilotos' ? 4.6 : 5.4;
            camX = me.x + Math.sin(me.h + 0.6 + Math.sin(cam.orbit) * 0.7) * r;
            camZ = me.z + Math.cos(me.h + 0.6 + Math.sin(cam.orbit) * 0.7) * r;
            camY = me.y + 2.1;
            lookX = me.x;
            lookZ = me.z;
            // looking under the kart puts it high on the screen, over the faces (or the table)
            lookY = me.y - (state === 'pilotos' ? 0.45 : 0);
            cam.x = camX;
            cam.y = camY;
            cam.z = camZ;
        } else {
            // behind the kart, swinging after it, further out at speed
            const meta = state === 'meta' || state === 'resultados';
            cam.yaw += wrapAngle((meta ? me.h + Math.min(stateT * 0.5, 2.6) : me.h + me.bodyYaw * 0.35) - cam.yaw) * Math.min(1, dt * (meta ? 2 : 5));
            const back = 4.6 + clamp(me.speed / SPD.top, 0, 1.4) * 1.1;
            const cx = Math.sin(cam.yaw);
            const cz = Math.cos(cam.yaw);
            const tx = me.x - cx * back;
            const tz = me.z - cz * back;
            const ty = me.y + 2.05;
            const k = Math.min(1, dt * 12);
            cam.x += (tx - cam.x) * k;
            cam.z += (tz - cam.z) * k;
            cam.y += (ty - cam.y) * Math.min(1, dt * 6);
            camX = cam.x;
            camY = cam.y;
            camZ = cam.z;
            lookX = me.x + fx * 4;
            lookZ = me.z + fz * 4;
            lookY = me.y + 0.9;
        }
        shake = Math.max(0, shake - dt * 2);
        const sk = shake * shake * 0.25;
        c3.transform.x = camX + (rnd() - 0.5) * sk;
        c3.transform.y = camY + (rnd() - 0.5) * sk;
        c3.transform.z = camZ + (rnd() - 0.5) * sk;
        const ddx = lookX - c3.transform.x;
        const ddz = lookZ - c3.transform.z;
        c3.transform.rotationY = Math.atan2(-ddx, -ddz);
        c3.transform.rotationX = Math.atan2(lookY - c3.transform.y, Math.hypot(ddx, ddz));
        c3.transform.rotation = 0;
        fovK += ((state === 'carrera' ? 1 + clamp((me.speed - SPD.top * 0.6) / SPD.top, 0, 0.5) * 0.25 + (me.boost > 0 ? 0.08 : 0) : 1) - fovK) * Math.min(1, dt * 3);
        c3.fov = FOV_BASE * fovK;
        // the sky follows the camera (scaled with the field of view)
        const kf = 1 / fovK;
        const skyX = ((-c3.transform.rotationY / TAU) * SKY_W - (SW / kf) / 2) % SKY_W;
        const skyY = SKY_HORIZON - (SH / kf) / 2 - Math.tan(clamp(c3.transform.rotationX, -1.3, 1.3)) * FOCAL;
        if (hud.sky) {
            hud.sky.width = SW / kf;
            hud.sky.height = SH / kf;
            hud.sky.transform.scaleX = hud.sky.transform.scaleY = kf;
            hud.sky.tileOffset = { x: skyX, y: clamp(skyY, 0, SKY_H - SH / kf) };
        }
        // lights at night
        if (look === 'volcan') {
            kartLamp.transform.x = me.x + fx * 6;
            kartLamp.transform.y = me.y + 3;
            kartLamp.transform.z = me.z + fz * 6;
            if (Math.floor(time * 4) !== Math.floor((time - dt) * 4) || warm < 3) {
                const sorted = lavaSpots.map((s) => ({ s, d: Math.hypot(s.x - c3.transform.x - fx * 30, s.z - c3.transform.z - fz * 30) })).sort((a, b) => a.d - b.d);
                lavaLights.forEach((L, i) => {
                    const s = sorted[i];
                    if (!s) {
                        L.intensity = 0;
                        return;
                    }
                    L.transform.x = s.s.x;
                    L.transform.y = 1.5;
                    L.transform.z = s.s.z;
                    L.range = 10 + s.s.r * 2;
                });
            }
            lavaLights.forEach((L, i) => (L.intensity = 1.6 + Math.sin(time * 3 + i * 1.7) * 0.3));
        }

        // ---------- drawing what moves
        drawKarts(c3.transform.x, c3.transform.z);
        let n = 0;
        for (const b of boxes) {
            if (b.out > 0) continue;
            const bob = Math.sin(time * 2 + b.spin) * 0.12;
            place.x = b.x; place.y = b.y + bob; place.z = b.z; place.quaternion = null;
            place.rotationY = b.spin; place.rotationX = 0.3; place.rotation = Math.sin(time * 1.3 + b.spin) * 0.3;
            place.scaleX = place.scaleY = place.scaleZ = 0.9; place.tint = '#ffffff'; place.data = undefined;
            pinatas.set(n, place);
            // the string it hangs from
            place.y = b.y + bob + 2.2; place.rotationX = 0; place.rotation = 0; place.rotationY = 0;
            place.scaleX = 0.03; place.scaleY = 3.6; place.scaleZ = 0.03; place.tint = '#e8e0c8';
            strings.set(n, place);
            n++;
        }
        pinatas.count = n;
        strings.count = n;
        let nj = 0;
        let nr = 0;
        for (const sh of shots) {
            place.x = sh.x; place.y = sh.y; place.z = sh.z; place.quaternion = null; place.tint = '#ffffff'; place.data = undefined;
            if (sh.kind === 'jocote' && nj < jocotes.capacity) {
                place.rotationY = time * 9; place.rotationX = time * 7; place.rotation = 0; place.scaleX = place.scaleY = place.scaleZ = 1;
                jocotes.set(nj++, place);
            } else if (sh.kind === 'cohete' && nr < rockets.capacity) {
                place.rotationY = Math.atan2(-sh.vx, -sh.vz); place.rotationX = 0; place.rotation = time * 12; place.scaleX = place.scaleY = place.scaleZ = 1;
                rockets.set(nr++, place);
            }
        }
        // the player's held jocotes ride on the back of the kart
        if (me.item && (me.item === 'jocote' || me.item === 'triple') && me.roulette <= 0 && nj < jocotes.capacity) {
            for (let c = 0; c < me.count; c++) {
                place.x = me.x - fx * (1.5 + c * 0.55); place.y = me.y + 0.5; place.z = me.z - fz * (1.5 + c * 0.55);
                place.rotationY = time * 3 + c; place.rotationX = 0; place.rotation = 0; place.scaleX = place.scaleY = place.scaleZ = 0.9;
                jocotes.set(nj++, place);
            }
        }
        jocotes.count = nj;
        rockets.count = nr;
        oilList.forEach((o, i) => oils.set(i, { x: o.x, y: o.y, z: o.z, scaleX: 1.3, scaleZ: 1.1, scaleY: 1, rotationY: i * 1.3 }));
        oils.count = oilList.length;
        // sparks, smoke, confetti
        let ns = 0;
        for (const p of parts) {
            if (ns >= sparks.capacity) break;
            const f = p.life / p.max;
            tint.r = p.r * f; tint.g = p.g * f; tint.b = p.b * f; tint.a = 1;
            place.x = p.x; place.y = p.y; place.z = p.z; place.quaternion = null;
            place.rotationY = p.x * 7; place.rotationX = p.z * 5; place.rotation = 0;
            place.scaleX = place.scaleY = place.scaleZ = p.size * (0.5 + f * 0.5);
            place.tint = tint as unknown as string; place.data = undefined;
            sparks.set(ns++, place);
        }
        sparks.count = ns;
        let np = 0;
        for (const p of puffList) {
            if (np >= puffs.capacity) break;
            const f = p.life / p.max;
            tint.r = p.r; tint.g = p.g; tint.b = p.b; tint.a = f * 0.6;
            place.x = p.x; place.y = p.y; place.z = p.z; place.quaternion = null; place.rotationX = place.rotationY = place.rotation = 0;
            place.scaleX = place.scaleY = place.scaleZ = p.size * (1.6 - f * 0.8);
            place.tint = tint as unknown as string; place.data = undefined;
            puffs.set(np++, place);
        }
        puffs.count = np;
        let nc = 0;
        for (const p of confList) {
            if (nc >= confetti.capacity) break;
            p.rot += dt * 8;
            tint.r = p.r; tint.g = p.g; tint.b = p.b; tint.a = 1;
            place.x = p.x; place.y = Math.max(p.y, track.y[me.idx]! + 0.05); place.z = p.z; place.quaternion = null;
            place.rotationY = p.rot; place.rotationX = p.rot * 1.3; place.rotation = 0;
            place.scaleX = place.scaleY = place.scaleZ = 1;
            place.tint = tint as unknown as string; place.data = undefined;
            confetti.set(nc++, place);
        }
        confetti.count = nc;
        // the crowd jumps
        crowdP.forEach((c, i) => {
            const excited = state === 'cuenta' || state === 'meta' || (state === 'carrera' && Math.hypot(me.x - c.x, me.z - c.z) < 40) ? 1 : 0.3;
            crowd.set(i, { x: c.x, y: c.y + Math.max(0, Math.sin(time * 9 + c.ph)) * 0.25 * excited, z: c.z, tint: c.tint, rotationY: c.ph });
        });

        // ---------- sounds that follow the race
        if (!MUTE) {
            const spr = Math.abs(me.speed) / SPD.top;
            const racing = state === 'carrera' || state === 'meta' || state === 'cuenta';
            engine.setVolume(racing && !paused ? 0.22 + spr * 0.18 : 0);
            engine.setRate(0.7 + spr * 1.1 + (me.boost > 0 ? 0.2 : 0));
            // the nearest other engine
            let nearK: TKart | null = null;
            let nd = 1e9;
            for (const k of karts) if (k !== me && Math.hypot(k.x - me.x, k.z - me.z) < nd) {
                nd = Math.hypot(k.x - me.x, k.z - me.z);
                nearK = k;
            }
            engine2.setVolume(racing && !paused && nearK ? clamp(1 - nd / 30, 0, 1) * 0.16 : 0);
            if (nearK) engine2.setRate(0.75 + (Math.abs(nearK.speed) / SPD.top) * 1.05);
            screech.setVolume(racing && !paused && me.drift !== 0 ? 0.12 + Math.min(me.charge, 2.5) * 0.04 : 0);
            wind.setVolume(racing && !paused ? 0.04 + spr * 0.1 : 0.03);
        }

        // ---------- the HUD
        const raceHud = (state === 'carrera' || state === 'meta' || state === 'cuenta') && !paused;
        const lapShown = clamp(me.lap, 1, LAPS);
        if (hud.lap) {
            hud.lap.text = raceHud ? 'VUELTA ' + lapShown + '/' + LAPS : '';
            hud.time!.text = raceHud ? clock(state === 'cuenta' ? 0 : me.finished ? me.finishT : raceT) : '';
            hud.place!.text = raceHud && state !== 'cuenta' ? ordinal(me.place + 1) : '';
            hud.place!.tint = getColor(me.place === 0 ? '#ffd040' : me.place < 3 ? '#ffffff' : '#ffb0a0');
            hud.placeOf!.text = raceHud && state !== 'cuenta' ? '/' + KARTS : '';
            for (const s of [hud.itemEdge, hud.itemBack, hud.item]) s!.visible = raceHud && state !== 'meta';
            const showItem = me.roulette > 0 ? (['chile', 'jocote', 'cohete', 'aceite', 'triple'] as TItem[])[Math.floor(time * 14) % 5]! : me.item ?? 'nada';
            hud.item!.texture = T.items[showItem];
            hud.item!.tint = getColor(me.item || me.roulette > 0 ? '#ffffff' : 'rgba(255,255,255,0.25)');
            hud.itemN!.text = raceHud && me.item === 'triple' && me.roulette <= 0 && me.count > 1 ? 'x' + me.count : '';
            hud.itemName!.text = raceHud && me.item && me.roulette <= 0 && me.itemT < 1.6 ? ITEM_NAMES[me.item] : '';
            if (me.item && me.roulette <= 0) me.itemT += paused ? 0 : dt * (me.ai ? 0 : 1);
            hud.map!.visible = raceHud;
            karts.forEach((k, i) => {
                const d = hud.mapDots![i]!;
                d.visible = raceHud;
                d.transform.x = SX + SW - 4 - 56 + 28 + (k.x - MAP.cx) * MAP.k;
                d.transform.y = SY + SH - 4 - 56 + 28 - (k.z - MAP.cz) * MAP.k;
                d.tint = getColor(k === me ? '#ffffff' : PILOTS[k.pilot]!.body);
                d.zIndex = k === me ? 23 : 21;
            });
            hud.speedoBack!.visible = hud.speedo!.visible = raceHud;
            hud.speedo!.width = 64 * clamp(Math.abs(me.speed) / (SPD.top * 1.3), 0, 1);
            hud.speedo!.tint = getColor(me.boost > 0 ? '#ff8a2a' : '#ffd040');
            hud.charge!.visible = raceHud && me.drift !== 0;
            hud.charge!.width = 64 * clamp(me.charge / 2.1, 0, 1);
            hud.charge!.tint = getColor(me.charge > 2.1 ? '#ff8a2a' : me.charge > 1 ? '#5ab8ff' : '#c8c8c8');
            // the starting lights
            const lightsOn = state === 'cuenta';
            hud.lightsBack!.visible = lightsOn;
            hud.lights!.forEach((s, i) => {
                s.visible = lightsOn;
                const lit = stateT >= i + 0.0 && stateT < 3;
                s.tint = getColor(stateT >= 3 ? '#40ff60' : lit ? '#ff3a2a' : '#401010');
            });
            // banners
            bannerT = Math.max(0, bannerT - dt);
            const showBanner = bannerT > 0 && !paused && state !== 'resultados' && !(state === 'podio' && stateT > 2.5);
            hud.banner!.text = showBanner ? banner[0] : '';
            hud.banner2!.text = showBanner ? banner[1] : '';
            hud.banner!.tint = getColor(Math.sin(time * 12) > 0 ? '#ffffff' : '#ffd040');
            hud.wrong!.text = wrongWay > 0.8 && Math.sin(time * 8) > -0.3 ? '¡AL REVÉS!' : '';
            hintT = Math.max(0, hintT - (state === 'carrera' ? dt : 0));
            hud.hint!.text =
                state === 'cuenta' ? (MOBILE ? 'B: derrapar en las curvas   ·   A: usar el poder' : 'B (Shift): derrapar   ·   A (Espacio): usar el poder')
                : state === 'carrera' && hintT > 0 && raceT < 8 ? 'Mantené B en la curva para derrapar' : '';
            // title, story, menus
            const titleOn = state === 'titulo' || state === 'previa';
            hud.title!.visible = titleOn;
            hud.title!.text = state === 'previa' ? track.def.name : 'COPA TUANI';
            hud.title!.tint = getColor(state === 'previa' ? '#ffffff' : Math.sin(time * 3) > 0.9 ? '#ffffff' : '#ffd040');
            hud.title2!.visible = titleOn;
            hud.title2!.text =
                state === 'previa'
                    ? track.def.place + (session.mode === 'copa' ? '   ·   carrera ' + (session.track + 1) + ' de 4' : '') + '   ·   ' + SPD.name
                    : 'carreras de karts por Nicaragua';
            hud.title3!.text =
                state === 'titulo'
                    ? 'Copas: ' + tuaniStore.state.copas.join(' / ') + '   ·   Victorias: ' + (tuaniStore.state.victorias || 0)
                    : state === 'previa' ? (tuaniStore.state.vueltas[track.def.id] ? 'Tu mejor vuelta aquí: ' + clock(tuaniStore.state.vueltas[track.def.id]!) : '') : '';
            hud.title3!.visible = titleOn;
            showBox(state === 'historia');
            if (state === 'historia') {
                const p = STORY[Math.min(page, STORY.length - 1)]!;
                hud.who!.text = p.who;
                hud.say!.text = p.text.slice(0, Math.floor(pageT * 45));
                hud.next!.text = Math.floor(pageT * 45) >= p.text.length ? (Math.sin(time * 6) > 0 ? 'A ▶' : '') : '';
            }
            const menuOn = menuItems.length > 0;
            hud.menuBack!.visible = menuOn;
            const menuY = paused ? SH / 2 - 40 : state === 'titulo' ? SH / 2 - 14 : SH - 8 - menuItems.length * 14;
            hud.menuBack!.height = menuItems.length * 14 + 12;
            hud.menuBack!.width = paused ? 250 : 210;
            hud.menuBack!.transform.y = SY + menuY + (menuItems.length * 14) / 2 - 1;
            hud.menuBack!.zIndex = state === 'resultados' || state === 'podio' ? 40 : 34;
            hud.menu!.forEach((m, i) => {
                m.text = menuItems[i] ? (i === menuSel ? '▶ ' + menuItems[i] + ' ◀' : menuItems[i]!) : '';
                m.tint = getColor(i === menuSel ? '#ffd040' : '#e8e8dc');
                m.transform.y = SY + menuY + i * 14;
                m.zIndex = state === 'resultados' || state === 'podio' ? 41 : 35;
            });
            // choosing the driver
            const choosing = state === 'pilotos';
            hud.facesEdge!.visible = hud.pback!.visible = choosing;
            hud.faces!.forEach((f, i) => {
                f.visible = choosing;
                f.transform.scaleX = f.transform.scaleY = i === pick ? 1.1 : 0.9;
            });
            hud.facesEdge!.transform.x = SX + SW / 2 + (pick - 2.5) * 40;
            hud.facesEdge!.transform.y = SY + SH - 74;
            const P = PILOTS[pick]!;
            hud.pname!.text = choosing ? '◀  ' + P.name + '  ▶' : '';
            hud.pwho!.text = choosing ? P.who : '';
            hud.stats!.forEach((s, k) => {
                s.label.visible = choosing;
                const v = [P.speed, P.accel, P.turn][k]!;
                s.bars.forEach((b, i) => {
                    b.visible = choosing;
                    b.tint = getColor(i < v ? '#ffd040' : '#3a3450');
                });
            });
            if (choosing) {
                hud.title!.visible = true;
                hud.title!.text = 'Elegí tu piloto';
                hud.title!.tint = getColor('#ffd040');
                hud.title2!.visible = true;
                hud.title2!.text = session.mode === 'copa' ? 'Copa Tuani   ·   ' + SPD.name : 'Carrera libre   ·   ' + SPD.name;
            }
            // choosing the track
            const tracking = state === 'pistas';
            hud.tracks!.forEach((tr, i) => {
                for (const s of [tr.map, tr.name, tr.edge]) s.visible = tracking;
                tr.edge.tint = getColor(i === trackPick ? '#ffd040' : '#3a3450');
                tr.name.tint = getColor(i === trackPick ? '#ffd040' : '#c8c8d0');
            });
            if (tracking) {
                hud.title!.visible = true;
                hud.title!.text = TRACKS[trackPick]!.name;
                hud.title!.tint = getColor('#ffd040');
                hud.title2!.visible = true;
                hud.title2!.text = 'Elegí la pista   ·   ' + TRACKS[trackPick]!.place;
                hud.title3!.visible = true;
                const best = tuaniStore.state.vueltas[TRACKS[trackPick]!.id];
                hud.title3!.text = best ? 'Tu mejor vuelta: ' + clock(best) : 'Todavía no la has corrido';
            }
            // results and the cup's podium
            const table = (state === 'resultados' && stateT > 0.3) || (state === 'podio' && stateT > 2.5);
            hud.panel!.visible = hud.panelEdge!.visible = table;
            if (table) {
                let rows: { pilot: number; a: string; b: string }[];
                if (state === 'podio') {
                    const byPts = [0, 1, 2, 3, 4, 5].sort((a, b) => session.points[b]! - session.points[a]!);
                    rows = byPts.map((p) => ({ pilot: p, a: '', b: session.points[p] + ' pts' }));
                } else {
                    rows = finalOrder.map((kid, i) => {
                        const k = karts[kid]!;
                        return { pilot: k.pilot, a: clock(k.finishT), b: session.mode === 'copa' ? '+' + POINTS[i] + '   ' + session.points[k.pilot] + ' pts' : k.best ? clock(k.best) : '-' };
                    });
                }
                hud.rows!.forEach((r, i) => {
                    const row = rows[i];
                    const on = !!row && stateT > (state === 'podio' ? 2.6 : 0.3) + i * 0.12;
                    for (const s of [r.face, r.place, r.name, r.a, r.b]) s.visible = on;
                    if (!row) return;
                    r.face.texture = T.faces[row.pilot]!;
                    r.place.text = ordinal(i + 1);
                    r.name.text = PILOTS[row.pilot]!.name;
                    r.name.tint = getColor(row.pilot === session.pilot ? '#ffd040' : '#ffffff');
                    r.a.text = row.a;
                    r.b.text = row.b;
                });
                hud.head![1]!.text = state === 'podio' ? 'Puntos' : session.mode === 'copa' ? 'Puntos' : 'Mejor vuelta';
                for (const h of hud.head!) h.visible = true;
                hud.title!.visible = true;
                hud.title!.zIndex = 39;
                hud.title!.transform.y = SY + 30;
                hud.title2!.visible = false;
                const myPos = state === 'podio' ? [0, 1, 2, 3, 4, 5].sort((a, b) => session.points[b]! - session.points[a]!).indexOf(session.pilot) : finalOrder.indexOf(me.id);
                hud.title!.text = state === 'podio' ? (myPos === 0 ? '¡Campeón!' : 'Copa: ' + ordinal(myPos + 1) + ' lugar') : myPos === 0 ? '¡Ganaste!' : ordinal(myPos + 1) + ' lugar';
                hud.head![0]!.text = state === 'podio' ? (myPos === 0 ? 'El quesillo gigante es tuyo' : 'El quesillo se lo lleva ' + PILOTS[[0, 1, 2, 3, 4, 5].sort((a, b) => session.points[b]! - session.points[a]!)[0]!]!.name) : track.def.name;
                hud.title!.tint = getColor(myPos === 0 ? '#ffd040' : '#ffffff');
            } else {
                hud.title!.transform.y = SY + 26;
                hud.title!.zIndex = 33;
                for (const h of hud.head!) h.visible = false;
                for (const r of hud.rows!) for (const s of [r.face, r.place, r.name, r.a, r.b]) s.visible = false;
            }
            // the fade in
            const fadeIn = warm < WARM ? 1 : clamp(1 - (warm - WARM) / 20, 0, 1);
            hud.fade!.tint = rgba(0, 0, 0, fadeIn);
            flashK = Math.max(0, flashK - dt * 3);
            hud.flash!.tint = rgba(1, 0.95, 0.8, flashK + (me.boost > 0 && state === 'carrera' ? 0.05 : 0));
            hud.vignette!.tint = rgba(0, 0, 0, 0.3 + (me.boost > 0 ? 0.25 : 0));
            // the frame times
            hud.perf!.visible = hud.perfBack!.visible = showPerf;
            if (showPerf) {
                const s = monitor.recent(120);
                hud.perf!.text = `${s.fps.toFixed(0)} fps  p95 ${s.p95.toFixed(1)} ms  ${QUALITY[adaptive.level]!.name}\nlógica ${logicMs.toFixed(1)} ms  ${Math.round(1000 / monitor.refresh)} Hz`;
            }
        }
        // the podium: the winner's place lit, confetti
        if (state === 'podio') {
            if (stateT < 0.05) {
                const byPts = [0, 1, 2, 3, 4, 5].sort((a, b) => session.points[b]! - session.points[a]!);
                const won = byPts[0] === session.pilot;
                if (won) tuaniStore.set((s) => void (s.copas = s.copas.map((c, i) => (i === session.cc ? c + 1 : c))));
                sfx(won ? 'fanfare' : 'lap');
                sfx('cheer', 1);
                me.pilot = session.pilot;
            }
            if (rnd() < dt * 3) burstConfetti(me.x + range(-3, 3), me.y + 4, me.z + range(-3, 3), 20);
            if (stateT < 2.5) {
                const byPts = [0, 1, 2, 3, 4, 5].sort((a, b) => session.points[b]! - session.points[a]!);
                say(byPts[0] === session.pilot ? '¡Campeón de la Copa Tuani!' : 'Fin de la Copa Tuani', byPts[0] === session.pilot ? 'El quesillo gigante es tuyo' : 'Ganó ' + PILOTS[byPts[0]!]!.name, 0.1);
            }
        }
        // the warm-up: one of each moving thing in front of the camera, with and without shadows
        if (warm <= WARM) {
            sun.castShadow = warm < WARM / 2 ? true : q.shadows;
            const wx = c3.transform.x - Math.sin(c3.transform.rotationY) * 6;
            const wz = c3.transform.z - Math.cos(c3.transform.rotationY) * 6;
            for (const g of [jocotes, rockets, oils, sparks, puffs, confetti, pinatas]) {
                g.set(0, { x: wx, y: c3.transform.y - 1, z: wz, scale: 0.3, tint: '#ffffff' });
                if (g.count < 1) g.count = 1;
            }
        }
        logicMs += (performance.now() - t0 - logicMs) * 0.1;
    });

    return createScene();
};
