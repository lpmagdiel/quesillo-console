// SAL Y CENIZA: a first-person zombie game in 3D, original to this console, made to push the
// engine and the device as far as they go without a single stutter.
//
// Masaya, the night of the Day of the Dead. The Santiago volcano, which the Spanish called the
// Mouth of Hell and crossed on its rim, breathes a green smoke over the old cemetery and the dead
// rise, made of ash and wax. Doña Chepa, who sells salt at the market, hands you her double-barrel
// shotgun loaded with salt: salt melts them. Hold out from midnight to dawn, five hours, in the
// cemetery, and the sun finishes the rest.
//
// The 3D is drawn into a picture (a view of the world) at a resolution the game picks every
// moment: twice the console's pixels (supersampled, smooth edges) when the device has room, down
// to half of them (big chunky pixels) when it does not. Shadows, bloom, the grass, the lamps and
// the particles step down and up with it (src/arcade/calidad.ts), so the frame is always on time.
import {
    createMaterial, createMesh, createMeshInstances, createScene, createSprite, createSpriteTexture, createText, mergeGeometries, resizeSpriteTexture,
    useActions, useAmbientLight, useCamera3d, useCleanup, useConeGeometry, useCubeGeometry, useCylinderGeometry, useDirectionalLight, useFog, useGame, useKeyboard,
    usePlaneGeometry, usePointLight, usePointer, useScene, useScreenSpace, useSelf, useSound, useSpawn, useSpotLight, useUpdate, useWorldOffScreen, getColor,
} from 'nacatamalon';
import type { TCamera3d, TGeometry, TMeshInstancePlacement, TMeshInstances, TPointLight, TSprite, TText } from 'nacatamalon';
import { bloom, useFilter } from 'nacatamalon/effects';
import {
    compileShader, composerAdd, composerCarry, composerCellularNoise, composerEmissive, composerInstanceData, composerInstanceOrigin, composerLength, composerLight, composerMix, composerMul,
    composerSimplexNoise, composerSin, composerDiv, composerSmoothstep, composerStep, composerSub, composerSurface, composerSwizzle, composerTime, composerVec3, composerVec4, composerVertexNormal,
    composerVertexPosition, composerWorldPos, composerX, composerY, composerZ, composerSaturate, composerVec2, unlitLighting,
} from 'nacatamalon/shader';
import { createPixelTexture, normalsFromHeight } from 'nacatamalon/pixels';
import { CANVAS_W, LANDSCAPE, MOBILE, SX, SY, joystick, sobreControl } from '../layout';
import { exigirHorizontal, salirAlMenu } from '../orientacion';
import { SCREEN_H, SCREEN_W } from '../screen';
import {
    SKY_H, SKY_HORIZON, SKY_W, MOON_AT, ZOMBIE_UV, loftGeometry, paintBark, paintChapel, paintCrosshair, paintGround, paintHeart, paintHurt, paintLeaves, paintPath,
    paintShell, paintSky, paintSpot, paintSteel, paintStone, paintWall, paintWood, paintZombie,
} from '../arcade/ceniza-art';
import { createAdaptive, createMonitor } from '../arcade/calidad';
import type { TResumen } from '../arcade/calidad';
import { decay, sound, sweep } from '../arcade/synth';
import { arcadeStore } from '../arcade/store';
import { useBackgroundMusic } from './bgm';
import { SALCENIZA_THEME, composeSong } from '../music';

const SW = SCREEN_W;
const SH = SCREEN_H;
const TAU = Math.PI * 2;
const QUERY = new URLSearchParams(location.search);
// test params: ?juego=salceniza&ronda=3 starts there (no story), &auto plays by itself, &perf shows
// the frame times, &calidad=0..6 fixes the quality, &dios never dies
const FIRST_ROUND = Math.max(0, Math.min(5, Math.floor(Number(QUERY.get('ronda')) || 0)));
const AUTO = QUERY.has('auto');
const GOD = QUERY.has('dios');
/** For pictures: three zombies standing in front of you, melted 0, a third and two thirds. */
const VITRINA = QUERY.has('vitrina');
const NOPART = QUERY.has('sinpart');
const NOZ = QUERY.has('sinz');
const FIXED_Q = QUERY.has('calidad') ? Math.max(0, Math.min(7, Math.floor(Number(QUERY.get('calidad'))))) : -1;

/** Pixels of the screen per radian at its middle: the sky panorama is painted at this rate. */
const FOCAL = SKY_W / TAU;
/** The vertical field of view that makes the world turn at the sky's rate. */
const FOV_Y = (2 * Math.atan(SH / 2 / FOCAL) * 180) / Math.PI;

// ---------------------------------------------------------------- the quality ladder

type TQuality = { name: string; scale: number; shadows: boolean; bloom: boolean; grass: number; perPixel: boolean; lamps: number; particles: number; far: number; ash: number };
const QUALITY: TQuality[] = [
    { name: 'mínima', scale: 0.5, shadows: false, bloom: false, grass: 0.1, perPixel: false, lamps: 0.4, particles: 0.35, far: 26, ash: 0.2 },
    { name: 'baja', scale: 0.625, shadows: false, bloom: false, grass: 0.25, perPixel: false, lamps: 0.6, particles: 0.5, far: 30, ash: 0.35 },
    { name: 'media', scale: 0.75, shadows: false, bloom: true, grass: 0.45, perPixel: false, lamps: 0.8, particles: 0.7, far: 34, ash: 0.5 },
    { name: 'alta', scale: 1, shadows: true, bloom: true, grass: 0.7, perPixel: true, lamps: 1, particles: 0.85, far: 38, ash: 0.75 },
    { name: 'muy alta', scale: 1, shadows: true, bloom: true, grass: 1, perPixel: true, lamps: 1, particles: 1, far: 42, ash: 1 },
    { name: 'ultra', scale: 1.5, shadows: true, bloom: true, grass: 1, perPixel: true, lamps: 1, particles: 1, far: 44, ash: 1 },
    { name: 'máxima', scale: 2, shadows: true, bloom: true, grass: 1, perPixel: true, lamps: 1, particles: 1, far: 46, ash: 1 },
    // EXPERIMENTAL: every number of máxima doubled (pixels per side, grass, lamps, particles, how
    // far you see, falling ash). Only chosen by hand in the pause menu (or ?calidad=7), never by
    // the automatic ladder and never saved as the starting level: it is there to try out how far
    // the graphics go, whatever the frame rate.
    { name: 'EXPERIMENTAL', scale: 4, shadows: true, bloom: true, grass: 2, perPixel: true, lamps: 2, particles: 2, far: 92, ash: 2 },
];
/** The highest level the automatic ladder may pick; the one after it is EXPERIMENTAL. */
const TOP_Q = QUALITY.length - 2;
const EXP_Q = QUALITY.length - 1;

// ---------------------------------------------------------------- the world's plan

/** The cemetery is a square, walled, this far from the middle each way. */
const A = 22;
const WALL_H = 2.4;
type TBox = { x0: number; z0: number; x1: number; z1: number; y1: number };
const obstacles: TBox[] = [];
const block = (x: number, z: number, w: number, d: number, h: number) => obstacles.push({ x0: x - w / 2, z0: z - d / 2, x1: x + w / 2, z1: z + d / 2, y1: h });

/** The rounds: what time it is, how many come, and of which kind (walkers, runners, big ones). */
const ROUNDS = [
    { hour: '12:00 a.m.', count: 8, runners: 0, big: 0, at: 3 },
    { hour: '1:00 a.m.', count: 12, runners: 2, big: 0, at: 4 },
    { hour: '2:00 a.m.', count: 16, runners: 4, big: 1, at: 5 },
    { hour: '3:00 a.m.', count: 20, runners: 6, big: 2, at: 6 },
    { hour: '4:00 a.m.', count: 26, runners: 8, big: 3, at: 8 },
];

const STORY = [
    { who: '', text: 'Masaya, noche de Difuntos. Dicen que el volcán Santiago es la Boca del Infierno, y que por eso los españoles le clavaron una cruz en el borde.' },
    { who: '', text: 'A medianoche el volcán soltó un humo verde. Bajó por las calles hasta el cementerio viejo... y los muertos se levantaron, hechos de ceniza y cera.' },
    { who: 'Doña Chepa', text: '¡Tomá mi escopeta, va cargada con sal de Poneloya! Con la sal se derriten como candelas. Aguantá hasta que salga el sol, que con la luz se acaban.' },
    { who: 'Doña Chepa', text: 'Son cinco horas, de medianoche al amanecer. Cuidá los cartuchos: son dos, y recargar cuesta.' },
];
const ENDING = [
    { who: '', text: 'Salió el sol sobre Masaya. Los últimos se derritieron en charcos de cera, como las velas de la misa de Difuntos.' },
    { who: 'Doña Chepa', text: '¡Te lo dije! Sal y sol: no hay muerto que aguante. Ahora ayudame a barrer, que esto parece una iglesia después de la procesión.' },
];

// ---------------------------------------------------------------- sounds

const SOUNDS = {
    blast: () =>
        sound(
            { len: 0.5, noise: () => 1, noiseTone: (t) => 0.75 - t * 0.6, env: (t) => (t < 0.01 ? t / 0.01 : Math.pow(1 - t, 2.2)), vol: 0.55 },
            { len: 0.32, freq: sweep(130, 38, 0.6), wave: 'sine', env: decay(1.3), vol: 0.75 },
            { len: 0.06, noise: () => 1, noiseTone: () => 1, env: decay(2), vol: 0.35 },
        ),
    open: () => sound({ len: 0.06, freq: sweep(1800, 900), wave: 'square', duty: 0.125, env: decay(3), vol: 0.14 }, { len: 0.05, noise: () => 1, noiseTone: () => 0.9, env: decay(3), vol: 0.2 }),
    insert: () => sound({ len: 0.08, freq: sweep(500, 380), wave: 'tri', env: decay(2), vol: 0.3 }, { len: 0.04, noise: () => 1, noiseTone: () => 0.5, env: decay(3), vol: 0.2 }),
    close: () => sound({ len: 0.1, freq: sweep(900, 300), wave: 'square', duty: 0.25, env: decay(2.5), vol: 0.16 }, { len: 0.07, noise: () => 1, noiseTone: () => 0.7, env: decay(2.5), vol: 0.3 }),
    dry: () => sound({ len: 0.05, freq: () => 2100, wave: 'square', duty: 0.125, env: decay(3), vol: 0.12 }),
    sizzle: () => sound({ len: 0.35, noise: () => 1, noiseTone: (t) => 0.95 - t * 0.3, env: (t) => Math.min(1, t * 30) * Math.pow(1 - t, 1.5), vol: 0.22 }),
    melt: () =>
        sound(
            { len: 1.4, noise: () => 1, noiseTone: (t) => 0.9 - t * 0.6, env: (t) => Math.min(1, t * 10) * Math.pow(1 - t, 1.2), vol: 0.24 },
            { len: 1.2, freq: (t) => 120 - t * 70 + Math.sin(t * 60) * 12, wave: 'saw', env: (t) => Math.sin(t * Math.PI) * 0.8, vol: 0.2 },
        ),
    groan: () => sound({ len: 0.9, freq: (t) => 95 + Math.sin(t * 9) * 14 - t * 25, wave: 'saw', env: (t) => Math.sin(t * Math.PI), vol: 0.28 }, { len: 0.9, noise: () => 1, noiseTone: () => 0.06, env: (t) => Math.sin(t * Math.PI), vol: 0.25 }),
    groan2: () => sound({ len: 1.2, freq: (t) => 70 + Math.sin(t * 5) * 10 + t * 30, wave: 'saw', env: (t) => Math.sin(t * Math.PI), vol: 0.3 }, { len: 1.2, noise: () => 1, noiseTone: () => 0.05, env: (t) => Math.sin(t * Math.PI), vol: 0.28 }),
    bite: () => sound({ len: 0.18, noise: () => 1, noiseTone: () => 0.4, env: decay(1.5), vol: 0.4 }, { len: 0.15, freq: sweep(220, 70), wave: 'square', duty: 0.5, env: decay(1.5), vol: 0.22 }),
    rise: () => sound({ len: 0.9, noise: () => 1, noiseTone: (t) => 0.12 + t * 0.1, env: (t) => Math.sin(t * Math.PI), vol: 0.3 }),
    bell: () =>
        sound(
            { len: 2.6, freq: () => 196, wave: 'sine', env: (t) => Math.min(1, t * 80) * Math.pow(1 - t, 1.6), vol: 0.4 },
            { len: 2.4, freq: () => 392 * 1.19, wave: 'sine', env: (t) => Math.min(1, t * 80) * Math.pow(1 - t, 2.4), vol: 0.18 },
            { len: 1.6, freq: () => 196 * 2.76, wave: 'sine', env: (t) => Math.min(1, t * 80) * Math.pow(1 - t, 3), vol: 0.12 },
        ),
    step: () => sound({ len: 0.07, noise: () => 1, noiseTone: () => 0.15, env: decay(2), vol: 0.18 }),
    heart: () => sound({ len: 0.4, freq: (t) => (t < 0.25 ? 60 : t > 0.45 && t < 0.7 ? 55 : 0), wave: 'sine', env: (t) => (t < 0.25 ? Math.sin((t / 0.25) * Math.PI) : t > 0.45 && t < 0.7 ? Math.sin(((t - 0.45) / 0.25) * Math.PI) * 0.7 : 0), vol: 0.6 }),
    blip: () => sound({ len: 0.05, freq: () => 1320, duty: 0.25, env: decay(2), vol: 0.12 }),
};

// ---------------------------------------------------------------- small maths

/** Turns a point by `yaw` about y (the engine's rotationY), after tipping it by `pitch` about x. */
const turn = (yaw: number, pitch: number, x: number, y: number, z: number, out: { x: number; y: number; z: number }) => {
    const cp = Math.cos(pitch);
    const sp = Math.sin(pitch);
    const y1 = y * cp - z * sp;
    const z1 = y * sp + z * cp;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    out.x = x * cy + z1 * sy;
    out.y = y1;
    out.z = -x * sy + z1 * cy;
    return out;
};
/** The same with a roll about z first (the engine's order: z, then x, then y). */
const turn3 = (yaw: number, pitch: number, roll: number, x: number, y: number, z: number, out: { x: number; y: number; z: number }) => {
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);
    return turn(yaw, pitch, x * cr - y * sr, x * sr + y * cr, z, out);
};
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const wrapAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
let rngSeed = 1234567;
const rnd = () => {
    rngSeed = (rngSeed * 1664525 + 1013904223) >>> 0;
    return rngSeed / 4294967296;
};
const range = (a: number, b: number) => a + (b - a) * rnd();

/** Pushes a circle out of the boxes; true if it touched one. */
const collide = (p: { x: number; z: number }, r: number) => {
    let hit = false;
    for (const b of obstacles) {
        const cx = clamp(p.x, b.x0, b.x1);
        const cz = clamp(p.z, b.z0, b.z1);
        const dx = p.x - cx;
        const dz = p.z - cz;
        const d2 = dx * dx + dz * dz;
        if (d2 < r * r) {
            hit = true;
            if (d2 > 1e-8) {
                const d = Math.sqrt(d2);
                p.x = cx + (dx / d) * r;
                p.z = cz + (dz / d) * r;
            } else {
                // inside: out through the nearest side
                const l = p.x - b.x0;
                const rr = b.x1 - p.x;
                const t = p.z - b.z0;
                const bt = b.z1 - p.z;
                const m = Math.min(l, rr, t, bt);
                if (m === l) p.x = b.x0 - r;
                else if (m === rr) p.x = b.x1 + r;
                else if (m === t) p.z = b.z0 - r;
                else p.z = b.z1 + r;
            }
        }
    }
    p.x = clamp(p.x, -A + 0.3 + r, A - 0.3 - r);
    p.z = clamp(p.z, -A + 0.3 + r, A - 0.3 - r);
    return hit;
};

/** How far along a ray it first meets a box (and under its top), or Infinity. */
const rayBoxes = (ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, maxT: number) => {
    let best = maxT;
    for (const b of obstacles) {
        let t0 = 0;
        let t1 = best;
        const slab = (o: number, d: number, lo: number, hi: number) => {
            if (Math.abs(d) < 1e-9) return o >= lo && o <= hi;
            let a = (lo - o) / d;
            let c = (hi - o) / d;
            if (a > c) [a, c] = [c, a];
            t0 = Math.max(t0, a);
            t1 = Math.min(t1, c);
            return t0 <= t1;
        };
        if (slab(ox, dx, b.x0, b.x1) && slab(oz, dz, b.z0, b.z1) && slab(oy, dy, -1, b.y1)) best = Math.min(best, t0);
    }
    // the walls all round
    for (const [o, d, lim] of [[ox, dx, A - 0.3], [oz, dz, A - 0.3]] as const) {
        if (d > 0) best = Math.min(best, (lim - o) / d);
        if (d < 0) best = Math.min(best, (-lim - o) / d);
    }
    // the ground
    if (dy < 0) best = Math.min(best, -oy / dy);
    return best;
};

// ---------------------------------------------------------------- the scene

export const SalCeniza = () => {
    const actions = useActions();
    const keys = useKeyboard();
    const pointer = usePointer();
    const scene = useScene();
    const game = useGame();
    rngSeed = 98765;

    const monitor = createMonitor();
    /** What happened last frame, for finding what makes a slow frame (with &auto). */
    const lastEvents: string[] = [];
    const startQ = FIXED_Q >= 0 ? FIXED_Q : clamp(arcadeStore.state.salcenizaCal ?? 3, 0, 4);
    let q = QUALITY[startQ]!;
    let showPerf = QUERY.has('perf') || !!arcadeStore.state.salcenizaPerf;

    // ---------- the 3D view, at the resolution the quality asks
    useWorldOffScreen();
    const eye: { cam: TCamera3d | null } = { cam: null };
    const Eye = () => {
        eye.cam = useCamera3d({ projection: 'perspective', fov: FOV_Y, near: 0.05, far: q.far + 4, transform: { x: 0, y: 1.6, z: 18 } });
    };
    const viewW = (s: number) => Math.round(SW * s);
    const viewH = (s: number) => Math.round(SH * s);
    const view = createSpriteTexture({ width: viewW(q.scale), height: viewH(q.scale), sees: 'world', background: 'rgba(0,0,0,0)', key: 'salceniza-view' }, Eye);

    // ---------- pictures
    const T = {
        ground: createPixelTexture(paintGround(), { key: 'sc-ground', mipmaps: true }),
        path: createPixelTexture(paintPath(), { key: 'sc-path', mipmaps: true }),
        wood: createPixelTexture(paintWood(), { key: 'sc-wood' }),
        darkWood: createPixelTexture(paintWood(true), { key: 'sc-wood-dark' }),
        bark: createPixelTexture(paintBark(), { key: 'sc-bark' }),
        leaves: createPixelTexture(paintLeaves(), { key: 'sc-leaves' }),
        steel: createPixelTexture(paintSteel(), { key: 'sc-steel' }),
        skyNight: createPixelTexture(paintSky(false), { key: 'sc-sky-night' }),
        skyDawn: createPixelTexture(paintSky(true), { key: 'sc-sky-dawn' }),
        cross: createPixelTexture(paintCrosshair(), { key: 'sc-cross' }),
        heart: createPixelTexture(paintHeart(), { key: 'sc-heart' }),
        shell: createPixelTexture(paintShell(false), { key: 'sc-shell' }),
        shellEmpty: createPixelTexture(paintShell(true), { key: 'sc-shell-empty' }),
        spot: createPixelTexture(paintSpot(32, 2), { key: 'sc-spot' }),
        hurt: createPixelTexture(paintHurt(SW / 2, SH / 2), { key: 'sc-hurt-' + SH }),
    };
    const stone = paintStone();
    const stoneTex = createPixelTexture(stone.p, { key: 'sc-stone' });
    const stoneNormal = createPixelTexture(normalsFromHeight(stone.h, { depth: 2, wrap: true }), { key: 'sc-stone-n' });
    const wall = paintWall();
    const wallTex = createPixelTexture(wall.p, { key: 'sc-wall', mipmaps: true });
    const wallNormal = createPixelTexture(normalsFromHeight(wall.h, { depth: 3, wrap: true }), { key: 'sc-wall-n' });
    const chapel = paintChapel();
    const chapelTex = createPixelTexture(chapel.p, { key: 'sc-chapel' });
    const chapelGlow = createPixelTexture(chapel.glow, { key: 'sc-chapel-glow' });
    const zAtlas = paintZombie();
    const zombieTex = createPixelTexture(zAtlas.p, { key: 'sc-zombie' });
    const zombieGlow = createPixelTexture(zAtlas.glow, { key: 'sc-zombie-glow' });

    // ---------- light and air
    const FOG = '#141e2b';
    const fog = useFog({ color: FOG, near: 5, far: q.far, height: { top: 0.7, bottom: -0.8 } });
    const ambient = useAmbientLight({ color: '#41557a', ground: '#1d2a1d', intensity: 0.55 });
    // the moon, from where it is painted in the sky; the one light that casts shadows
    const moonAz = MOON_AT * TAU;
    const moonEl = 0.85;
    // shadowArea is the square the shadow map covers in front of the camera: 54 m reaches the far
    // corners of the cemetery wall from the gate (46 left them out, with a warning); over a 2048
    // map that is still under 3 cm a texel, far finer than the game's pixels.
    const moon = useDirectionalLight({
        color: '#9fb6e0', intensity: 0.75, ambient: 0.2, castShadow: q.shadows, shadowArea: 54, shadowDistance: 60, shadowStrength: 0.75,
        transform: { rotationY: Math.PI - moonAz, rotationX: -moonEl },
    });
    // the torch under the barrels
    const torch = useSpotLight({ color: '#ffe9c2', intensity: 1.7, range: 20, angle: 0.42, penumbra: 0.55, ambient: 0 });
    const flash = usePointLight({ color: '#ffd27a', intensity: 0, range: 9, ambient: 0 });
    // the lamps along the paths and the candles' glow, flickering
    type TLamp = { light: TPointLight; base: number; seed: number; x: number; z: number; y: number };
    const lamps: TLamp[] = [];
    const lamp = (x: number, y: number, z: number, color: string, base: number, range: number) => {
        lamps.push({ light: usePointLight({ color, intensity: base, range, ambient: 0, transform: { x, y, z } }), base, seed: rnd() * 100, x, y, z });
    };

    // ---------- materials
    const pp = q.perPixel;
    const groundMat = createMaterial({ shader: 'mesh3d', texture: T.ground, uvTransform: { scale: (A * 2) / 4 / 4 } });
    const pathMat = createMaterial({ shader: 'mesh3d', texture: T.path, uvTransform: { scale: { x: 0.75, y: 1 } } });
    const wallMat = createMaterial({ shader: 'mesh3d', texture: wallTex, normalMap: { texture: wallNormal, strength: 1 }, perPixel: pp, uvTransform: { scale: { x: 2, y: 1.2 } } });
    const chapelWallMat = createMaterial({ shader: 'mesh3d', texture: wallTex, normalMap: { texture: wallNormal, strength: 1 }, perPixel: pp, uvTransform: { scale: { x: 3, y: 2 } } });
    const stoneMat = createMaterial({ shader: 'mesh3d', texture: stoneTex, normalMap: { texture: stoneNormal, strength: 0.8 }, perPixel: pp, specular: '#3a3d44', shininess: 18 });
    const plainStone = createMaterial({ shader: 'mesh3d', texture: stoneTex, tint: '#d8d4cc' });
    const woodMat = createMaterial({ shader: 'mesh3d', texture: T.darkWood });
    const barkMat = createMaterial({ shader: 'mesh3d', texture: T.bark });
    const perPixelMats = [wallMat, stoneMat, chapelWallMat];
    // the canopy: cut-out leaves that sway in the wind (their corners move in the shader)
    const sway = composerSin(composerAdd(composerMul(composerTime(), 1.6), composerMul(composerX(composerInstanceOrigin()), 0.7)));
    const leavesMat = createMaterial({
        texture: T.leaves, alphaCutoff: 0.5, cull: 'none',
        ...compileShader({ shader: 'mesh3d', position: composerAdd(composerVertexPosition(), composerVec3(composerMul(sway, 0.06), 0, composerMul(sway, 0.04))) }),
    });
    // grass blades, bending more at the tip
    const grassMat = createMaterial({
        tint: '#ffffff',
        ...compileShader({
            shader: 'mesh3d',
            position: composerAdd(
                composerVertexPosition(),
                composerMul(
                    composerVec3(composerSin(composerAdd(composerMul(composerTime(), 2.1), composerAdd(composerMul(composerX(composerInstanceOrigin()), 0.9), composerMul(composerZ(composerInstanceOrigin()), 0.6)))), 0, 0.3),
                    composerMul(composerY(composerVertexPosition()), 0.35),
                ),
            ),
        }),
    });
    // things that give light: flames, sparks, salt, the volcano's smoke (added, not lit)
    const glowMat = createMaterial({ shader: 'mesh3d', blend: 'additive', lighting: unlitLighting() });
    // the zombies: waxy skin that melts away from the top, with a burning green rim where it goes
    const zData = composerCarry();
    const melt = composerX(zData);
    const hitFlash = composerY(zData);
    const wp = composerWorldPos();
    // stretched up and down, so the holes run like drips of wax
    const noise = composerSimplexNoise(composerAdd(composerMul(wp, composerVec3(6.5, 2.2, 6.5)), composerVec3(composerZ(zData), composerMul(composerTime(), 0.35), 0)));
    const heightK = composerSaturate(composerMul(composerSub(composerY(wp), composerW4(zData)), 0.55));
    const value = composerAdd(composerMul(noise, 0.62), composerMul(composerSub(1, heightK), 0.38));
    const cut = composerSub(composerMul(melt, 1.18), 0.1);
    const keep = composerStep(cut, value);
    const rim = composerMul(composerSub(1, composerSmoothstep(0, 0.09, composerSub(value, cut))), composerStep(0.001, melt));
    const lit = composerMul(composerSwizzle(composerSurface(), 'rgb'), composerLight());
    const waxy = composerMix(lit, composerMul(composerVec3(0.42, 0.52, 0.3), composerAdd(composerLight(), 0.25)), composerMul(melt, 0.85));
    const zombieColor = composerVec4(
        composerAdd(composerAdd(composerAdd(waxy, composerEmissive()), composerMul(composerVec3(0.8, 1.6, 0.35), rim)), composerMul(composerVec3(1, 0.95, 0.8), hitFlash)),
        keep,
    );
    const bubble = composerMul(composerMul(composerX(composerInstanceData()), 0.035), composerAdd(composerSin(composerAdd(composerMul(composerTime(), 9), composerMul(composerY(composerVertexPosition()), 30))), 1));
    const zombieMat = createMaterial({
        texture: zombieTex, emissiveTexture: zombieGlow, emissive: '#ffffff', alphaCutoff: 0.5, perPixel: false,
        ...compileShader({
            shader: 'mesh3d',
            color: zombieColor,
            position: composerAdd(composerVertexPosition(), composerMul(composerVertexNormal(), bubble)),
            carry: composerInstanceData(),
        }),
    });
    // the puddles they leave: black-green wax, glossy, with glowing bubbles
    const pData = composerCarry();
    // the corner's place from the puddle's middle, over its radius (corners arrive already placed)
    const local = composerDiv(composerSwizzle(pData, 'xz'), composerY(pData));
    const edgeNoise = composerSimplexNoise(composerMul(composerSwizzle(composerWorldPos(), 'xz'), 2.2));
    const inside = composerStep(composerAdd(composerLength(local), composerMul(composerSub(edgeNoise, 0.5), 0.5)), 0.82);
    const cells = composerCellularNoise(composerAdd(composerMul(composerSwizzle(composerWorldPos(), 'xz'), 5), composerVec2(composerMul(composerTime(), 0.4), 0)));
    const glowAmt = composerMul(composerSmoothstep(0.75, 1, composerSub(1, cells)), composerW4(pData));
    const puddleMat = createMaterial({
        tint: '#1d2a14', specular: '#9fd07a', shininess: 60, perPixel: true, alphaCutoff: 0.5,
        ...compileShader({
            shader: 'mesh3d',
            color: composerVec4(composerAdd(composerMul(composerSwizzle(composerSurface(), 'rgb'), composerLight()), composerMul(composerVec3(0.45, 1.1, 0.2), glowAmt)), inside),
            carry: composerVec4(composerSub(composerX(composerVertexPosition()), composerX(composerInstanceOrigin())), composerY(composerInstanceData()), composerSub(composerZ(composerVertexPosition()), composerZ(composerInstanceOrigin())), composerX(composerInstanceData())),
        }),
    });

    // ---------- the ground, the paths, the walls
    const GROUND_PIECES = 4;
    const piece = (A * 2) / GROUND_PIECES;
    for (let i = 0; i < GROUND_PIECES; i++)
        for (let j = 0; j < GROUND_PIECES; j++) {
            // a floor of pieces, so each takes the lamps near it, and lit at enough corners
            const g = usePlaneGeometry({ width: piece, depth: piece, widthSegments: 8, depthSegments: 8, key: 'sc-ground-geo' });
            createMesh({ geometry: g, material: groundMat, castShadow: false, transform: { x: -A + piece * (i + 0.5), z: -A + piece * (j + 0.5), rotationY: ((i * 3 + j) % 4) * (Math.PI / 2) } });
        }
    for (const [x, z, w, d] of [[0, 0, 3, A * 2 - 1], [0, 0, A * 2 - 1, 3]] as const) {
        const segs = 11;
        const long = Math.max(w, d);
        for (let k = 0; k < segs; k++) {
            const off = -long / 2 + (long / segs) * (k + 0.5);
            const g = usePlaneGeometry({ width: 3, depth: long / segs, widthSegments: 3, depthSegments: 3, key: 'sc-path-geo' });
            createMesh({ geometry: g, material: pathMat, castShadow: false, transform: { x: w === 3 ? x : off, y: 0.012, z: w === 3 ? off : z, rotationY: w === 3 ? 0 : Math.PI / 2 } });
        }
    }
    // the walls, in pieces too, with the gate's gap in the south
    const wallGeo = useCubeGeometry({ width: 4, height: WALL_H, depth: 0.5, key: 'sc-wall-geo' });
    for (let k = -A; k < A; k += 4) {
        for (const side of [0, 1, 2, 3]) {
            const along = k + 2;
            if (side === 2 && Math.abs(along) < 3) continue;
            const x = side === 0 ? -A : side === 1 ? A : along;
            const z = side === 0 || side === 1 ? along : side === 2 ? A : -A;
            createMesh({ geometry: wallGeo, material: wallMat, transform: { x, y: WALL_H / 2, z, rotationY: side < 2 ? Math.PI / 2 : 0 } });
            // a cap of lime on top
            createMesh({ geometry: useCubeGeometry({ width: 4.04, height: 0.14, depth: 0.62, key: 'sc-wall-cap' }), material: plainStone, transform: { x, y: WALL_H + 0.07, z, rotationY: side < 2 ? Math.PI / 2 : 0 } });
        }
    }
    // the iron gate (bars) in the south gap: you came in through it, they lock it behind you
    const barGeo = mergeGeometries(
        Array.from({ length: 13 }, (_, i) => ({ geometry: useCylinderGeometry({ radius: 0.03, height: 2.6, segments: 4, key: 'sc-bar' }), x: -3 + i * 0.5, y: 1.3 })).concat([
            { geometry: useCubeGeometry({ width: 6, height: 0.08, depth: 0.06, key: 'sc-bar-h' }), x: 0, y: 0.4 } as never,
            { geometry: useCubeGeometry({ width: 6, height: 0.08, depth: 0.06, key: 'sc-bar-h' }), x: 0, y: 2.3 } as never,
        ]),
    );
    createMesh({ geometry: barGeo, material: createMaterial({ shader: 'mesh3d', texture: T.steel, specular: '#556070', shininess: 40 }), transform: { z: A } });
    for (const gx of [-3.3, 3.3]) createMesh({ geometry: useCubeGeometry({ width: 0.7, height: 3.2, depth: 0.7, key: 'sc-pillar' }), material: wallMat, transform: { x: gx, y: 1.6, z: A } });

    // ---------- the chapel at the north end, its bell and its lit door
    const CH_Z = -A + 3.5;
    block(0, CH_Z, 9, 7, 7);
    createMesh({ geometry: useCubeGeometry({ width: 9, height: 7, depth: 7, key: 'sc-chapel-body' }), material: chapelWallMat, transform: { y: 3.5, z: CH_Z } });
    createMesh({
        geometry: usePlaneGeometry({ width: 9, depth: 7, key: 'sc-chapel-front' }), texture: chapelTex, emissiveTexture: chapelGlow, emissive: '#ffffff', castShadow: false,
        transform: { y: 3.5, z: CH_Z + 3.52, rotationX: Math.PI / 2 },
    });
    // a gable roof of tiles and a little bell tower
    const roofMat = createMaterial({ shader: 'mesh3d', tint: '#6a2d1f', texture: T.wood });
    for (const s of [-1, 1]) createMesh({ geometry: useCubeGeometry({ width: 5.4, height: 0.25, depth: 7.6, key: 'sc-roof' }), material: roofMat, transform: { x: s * 2.25, y: 8.1, z: CH_Z, rotation: s * -0.55 } });
    createMesh({ geometry: useCubeGeometry({ width: 2.2, height: 3, depth: 2.2, key: 'sc-tower' }), material: wallMat, transform: { y: 9.5, z: CH_Z + 2.4 } });
    createMesh({ geometry: useConeGeometry({ radius: 1.7, height: 1.6, segments: 4, key: 'sc-tower-top' }), material: roofMat, transform: { y: 11.8, z: CH_Z + 2.4, rotationY: Math.PI / 4 } });
    const bell = createMesh({ geometry: useConeGeometry({ radius: 0.55, height: 0.8, segments: 8, key: 'sc-bell' }), tint: '#b08a3a', specular: '#ffe2a0', shininess: 40, transform: { y: 9.4, z: CH_Z + 3.3 } });
    createMesh({ geometry: useCubeGeometry({ width: 0.12, height: 1.2, depth: 0.12, key: 'sc-cross-a' }), material: woodMat, transform: { y: 13.1, z: CH_Z + 2.4 } });
    createMesh({ geometry: useCubeGeometry({ width: 0.7, height: 0.12, depth: 0.12, key: 'sc-cross-b' }), material: woodMat, transform: { y: 13.3, z: CH_Z + 2.4 } });
    lamp(0, 1.6, CH_Z + 4.6, '#ffb45a', 1.6, 7);

    // ---------- mausoleums: four little houses of the rich dead
    const mausoleums = [[-12, -9], [12, -9], [-12, 9.5], [12, 9.5]] as const;
    for (const [mx, mz] of mausoleums) {
        block(mx, mz, 3.2, 3.2, 3.4);
        createMesh({ geometry: useCubeGeometry({ width: 3.2, height: 3, depth: 3.2, key: 'sc-maus' }), material: stoneMat, transform: { x: mx, y: 1.5, z: mz } });
        createMesh({ geometry: useConeGeometry({ radius: 2.6, height: 1.4, segments: 4, key: 'sc-maus-roof' }), material: stoneMat, transform: { x: mx, y: 3.7, z: mz, rotationY: Math.PI / 4 } });
        createMesh({ geometry: useCubeGeometry({ width: 1.1, height: 1.9, depth: 0.1, key: 'sc-maus-door' }), material: woodMat, transform: { x: mx, y: 0.95, z: mz + (mz < 0 ? 1.62 : -1.62) } });
        // an angel on top: a little figure of stone
        createMesh({ geometry: useCubeGeometry({ width: 0.3, height: 0.7, depth: 0.25, key: 'sc-angel' }), material: plainStone, transform: { x: mx, y: 4.6, z: mz } });
        createMesh({ geometry: useCubeGeometry({ width: 0.9, height: 0.3, depth: 0.08, key: 'sc-angel-w' }), material: plainStone, transform: { x: mx, y: 4.75, z: mz - 0.12, rotation: 0.15 } });
    }

    // ---------- trees: a trunk of bark and a canopy of leafy blocks that sway
    const trees = [[-17, -16], [17, -15], [-6, 15], [16, 16], [-18, 3], [7, -14]] as const;
    const leafGeo = useCubeGeometry({ width: 1.6, height: 1.1, depth: 1.6, key: 'sc-leaf' });
    for (const [tx, tz] of trees) {
        block(tx, tz, 0.9, 0.9, 6);
        createMesh({ geometry: useCylinderGeometry({ radius: 0.45, height: 5, segments: 7, key: 'sc-trunk' }), material: barkMat, transform: { x: tx, y: 2.5, z: tz } });
        for (const s of [-1, 1]) createMesh({ geometry: useCylinderGeometry({ radius: 0.16, height: 2.4, segments: 5, key: 'sc-branch' }), material: barkMat, transform: { x: tx + s * 0.8, y: 4.6, z: tz, rotation: s * -0.7 } });
        const canopy = createMeshInstances({ geometry: leafGeo, material: leavesMat, capacity: 40, boundsMargin: 0.2 });
        let n = 0;
        for (let k = 0; k < 34; k++) {
            const a = rnd() * TAU;
            const r = Math.sqrt(rnd()) * 2.8;
            const y = 5 + rnd() * 2.2 - r * 0.25;
            canopy.set(n++, { x: tx + Math.cos(a) * r, y, z: tz + Math.sin(a) * r, rotationY: rnd() * TAU, scale: 0.8 + rnd() * 0.6 });
        }
    }

    // ---------- the graves, row after row, in four groups (each drawn in one go)
    const slabGeo = useCubeGeometry({ width: 0.95, height: 0.32, depth: 1.95, key: 'sc-slab' });
    const headGeo = useCubeGeometry({ width: 0.8, height: 1.05, depth: 0.2, bevel: { size: 0.05, segments: 1 }, key: 'sc-headstone' });
    const roundTop = useCylinderGeometry({ radius: 0.4, height: 0.2, segments: 10, key: 'sc-headstone-top' });
    const graveGeo = mergeGeometries([
        { geometry: slabGeo, y: 0.16 },
        { geometry: headGeo, y: 0.6, z: -0.88 },
        { geometry: roundTop, y: 1.12, z: -0.88, rotationX: Math.PI / 2 },
    ]);
    const crossGeo = mergeGeometries([
        { geometry: useCubeGeometry({ width: 0.12, height: 1.3, depth: 0.12, key: 'sc-wcross-a' }), y: 0.65 },
        { geometry: useCubeGeometry({ width: 0.7, height: 0.12, depth: 0.12, key: 'sc-wcross-b' }), y: 0.95 },
        { geometry: useCubeGeometry({ width: 0.8, height: 0.12, depth: 1.7, key: 'sc-wcross-mound' }), y: 0.06, z: 0.8 },
    ]);
    // in 16 groups of 11 m squares: a group is culled, and judged for the moon's shadow, as a whole
    // (four quarters of the cemetery each had one beside the camera that was mostly out of view)
    const TILES = 4;
    const tileOf = (x: number, z: number) => {
        const t = (v: number) => Math.max(0, Math.min(TILES - 1, Math.floor(((v + A) / (2 * A)) * TILES)));
        return t(x) + t(z) * TILES;
    };
    const graveGroups = Array.from({ length: TILES * TILES }, () => createMeshInstances({ geometry: graveGeo, material: stoneMat, capacity: 30 }));
    const crossGroups = Array.from({ length: TILES * TILES }, () => createMeshInstances({ geometry: crossGeo, material: woodMat, capacity: 16 }));
    /** Where the dead can come up from: in front of each grave. */
    const graves: { x: number; z: number }[] = [];
    const candleSpots: { x: number; z: number }[] = [];
    const freeOf = (x: number, z: number, r: number) =>
        Math.abs(x) > 2.4 && Math.abs(z) > 2.4 && !mausoleums.some(([mx, mz]) => Math.abs(x - mx) < 2.6 + r && Math.abs(z - mz) < 2.6 + r) && !trees.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 1.6 + r) && z > CH_Z + 5 && Math.abs(x) < A - 1.5 && Math.abs(z) < A - 1.5 && !(z > A - 4 && Math.abs(x) < 5);
    for (let gx = -A + 2.6; gx < A - 1.5; gx += 2.3) {
        for (let gz = -A + 8; gz < A - 1.5; gz += 3.1) {
            const x = gx + range(-0.15, 0.15);
            const z = gz + range(-0.2, 0.2);
            if (!freeOf(x, z, 0.6) || rnd() < 0.16) continue;
            const tile = tileOf(x, z);
            const tilt = range(-0.08, 0.08);
            if (rnd() < 0.72) {
                const grp = graveGroups[tile]!;
                grp.set(grp.count, { x, y: 0, z, rotationY: range(-0.06, 0.06), rotation: tilt, tint: rnd() < 0.3 ? '#c8c0b0' : '#ffffff' });
                block(x, z, 0.95, 1.95, 1.2);
                graves.push({ x, z: z + 1.35 });
            } else {
                const grp = crossGroups[tile]!;
                grp.set(grp.count, { x, y: 0, z, rotationY: range(-0.1, 0.1), rotation: tilt * 2, tint: '#ffffff' });
                block(x, z - 0.1, 0.4, 0.4, 1.3);
                graves.push({ x, z: z + 0.6 });
            }
            if (rnd() < 0.22) candleSpots.push({ x: x + range(-0.3, 0.3), z: z + range(-0.5, 0.5) });
        }
    }
    // squares with no graves (the chapel's side, the walls): nothing to draw or shade
    for (const g of [...graveGroups, ...crossGroups]) if (g.count === 0) g.visible = g.castShadow = false;

    // ---------- candles and lamp posts
    const waxGeo = useCylinderGeometry({ radius: 0.035, height: 0.18, segments: 6, key: 'sc-wax' });
    // candles are too small for a shadow worth drawing
    const candles = createMeshInstances({ geometry: waxGeo, tint: '#efe6cf', capacity: 120, castShadow: false });
    const flames = createMeshInstances({ geometry: useCubeGeometry({ width: 0.035, height: 0.07, depth: 0.035, key: 'sc-flame' }), material: glowMat, capacity: 120, castShadow: false });
    const flameAt: { x: number; y: number; z: number; s: number }[] = [];
    for (const c of candleSpots) {
        const n = 2 + Math.floor(rnd() * 3);
        for (let k = 0; k < n; k++) {
            const x = c.x + range(-0.15, 0.15);
            const z = c.z + range(-0.15, 0.15);
            const h = range(0.6, 1.2);
            const y = 0.32 + 0.09 * h;
            candles.set(candles.count, { x, y, z, scaleY: h });
            flameAt.push({ x, y: 0.32 + 0.18 * h + 0.04, z, s: rnd() * 10 });
        }
    }
    // lamp posts on the paths: an iron pole and a lantern
    const poleGeo = mergeGeometries([
        { geometry: useCylinderGeometry({ radius: 0.06, height: 3, segments: 6, key: 'sc-pole' }), y: 1.5 },
        { geometry: useCubeGeometry({ width: 0.34, height: 0.06, depth: 0.34, key: 'sc-lantern-cap' }), y: 3.25 },
    ]);
    // each pole a model of its own: one group spread over the whole cemetery was judged for the
    // moon's shadow by its middle, often out of the shadow square while poles in view were in it
    const lanterns = createMeshInstances({ geometry: useCubeGeometry({ width: 0.24, height: 0.3, depth: 0.24, key: 'sc-lantern' }), material: glowMat, capacity: 12, castShadow: false });
    const posts = [[2.4, 8], [-2.4, -8], [2.4, -14], [-2.4, 14], [8, 2.4], [-8, -2.4], [-15, 2.4], [15, -2.4]] as const;
    posts.forEach(([x, z], i) => {
        block(x, z, 0.2, 0.2, 3);
        createMesh({ geometry: poleGeo, tint: '#1e2228', specular: '#30343a', transform: { x, z } });
        lanterns.set(i, { x, y: 3.05, z, tint: '#ffcf73' });
        lamp(x, 2.9, z, '#ffb45a', 1.25, 8.5);
    });
    // the candles' own warm glow, a few lamps low over the biggest clusters
    for (const c of candleSpots.slice(0, 8)) lamp(c.x, 0.7, c.z, '#ff9c3a', 0.9, 3.2);
    // lamps 1 lights these; lamps 2 (EXPERIMENTAL) adds lamps over the next candle clusters, as
    // many again as the engine allows (a scene holds 32 lights: moon, torch and shot flash too)
    const BASE_LAMPS = lamps.length;
    for (const c of candleSpots.slice(8, 8 + Math.min(BASE_LAMPS, 31 - 3 - BASE_LAMPS))) lamp(c.x, 0.7, c.z, '#ff9c3a', 0.9, 3.2);

    // ---------- grass, thousands of blades, in four groups
    const bladeGeo = useConeGeometry({ radius: 0.045, height: 0.42, segments: 3, key: 'sc-blade' });
    const GRASS_PER = 1100;
    /** Blades planted in each group: twice GRASS_PER, for EXPERIMENTAL's thicker grass. */
    const GRASS_ROOM = GRASS_PER * 2;
    const grass = [0, 1, 2, 3].map(() => createMeshInstances({ geometry: bladeGeo, material: grassMat, capacity: GRASS_ROOM, boundsMargin: 0.3, castShadow: false }));
    const grassCount = [0, 0, 0, 0];
    const GREENS = ['#2f4a2c', '#3b5a33', '#4a6a3a', '#2a4228', '#56703f', '#6b6a3a'];
    for (let k = 0; k < GRASS_ROOM * 4 * 3 && grassCount.some((c) => c < GRASS_ROOM); k++) {
        const x = range(-A + 0.6, A - 0.6);
        const z = range(-A + 0.6, A - 0.6);
        if (Math.abs(x) < 1.7 || Math.abs(z) < 1.7) continue;
        if (obstacles.some((b) => x > b.x0 - 0.1 && x < b.x1 + 0.1 && z > b.z0 - 0.1 && z < b.z1 + 0.1)) continue;
        const quad = (x < 0 ? 0 : 1) + (z < 0 ? 0 : 2);
        if (grassCount[quad]! >= GRASS_ROOM) continue;
        const h = range(0.6, 1.4);
        grass[quad]!.set(grassCount[quad]!++, { x, y: 0.2 * h, z, rotationY: rnd() * TAU, scaleY: h, rotation: range(-0.25, 0.25), tint: GREENS[Math.floor(rnd() * GREENS.length)]! });
    }
    const applyGrass = (k: number) => grass.forEach((g, i) => (g.count = Math.min(grassCount[i]!, Math.floor(Math.min(grassCount[i]!, GRASS_PER) * k))));

    // ---------- the zombies: four groups of parts (heads, bodies, arms, legs), shared by all
    const U = ZOMBIE_UV;
    // sculpted parts, lofted through rings (rounded, tapering, with a jaw, shoulders, hands and
    // feet), in six groups: elbows and knees bend
    const L = (rings: [number, number, number, number?, number?][]) => rings.map(([y, rx, rz, cx, cz]) => ({ y, rx, rz, cx, cz }));
    const R = (r: readonly [number, number, number, number], a: number, b: number): readonly [number, number, number, number] => [r[0], r[1] + (r[3] - r[1]) * a, r[2], r[1] + (r[3] - r[1]) * b];
    const headGeoZ = loftGeometry(
        L([[0, 0.055, 0.055, 0, -0.01], [0.03, 0.085, 0.09, 0, 0.01], [0.07, 0.115, 0.12, 0, 0.02], [0.12, 0.135, 0.14, 0, 0.01], [0.19, 0.15, 0.15], [0.25, 0.148, 0.148], [0.3, 0.13, 0.13], [0.335, 0.09, 0.09], [0.35, 0.03, 0.03]]),
        U.face, U.hair, U.headTop, 64, 6, 2.4,
    );
    const torsoGeo = loftGeometry(
        L([[0, 0.17, 0.11], [0.08, 0.19, 0.12], [0.18, 0.18, 0.13, 0, 0.01], [0.3, 0.2, 0.14, 0, 0.015], [0.42, 0.23, 0.145, 0, 0.01], [0.52, 0.26, 0.13], [0.58, 0.22, 0.11], [0.62, 0.1, 0.075], [0.66, 0.06, 0.055]]),
        U.shirtFront, U.shirtBack, U.dark, 64, 6, 2.8,
    );
    const upperArmGeo = loftGeometry(L([[-0.32, 0.045, 0.045], [-0.2, 0.055, 0.055], [-0.06, 0.065, 0.06], [0, 0.06, 0.055], [0.03, 0.04, 0.04]]), R(U.sleeve, 0, 0.5), R(U.sleeve, 0, 0.5), U.dark, 64, 4, 2.2);
    const forearmGeo = loftGeometry(
        L([[-0.4, 0.012, 0.01, 0, 0.01], [-0.37, 0.04, 0.018, 0, 0.012], [-0.31, 0.05, 0.022], [-0.27, 0.035, 0.03], [-0.15, 0.045, 0.045], [0, 0.05, 0.05], [0.02, 0.035, 0.035]]),
        U.skin, U.skin, U.skin, 64, 4, 2.2,
    );
    const thighGeo = loftGeometry(L([[-0.43, 0.06, 0.06], [-0.3, 0.07, 0.075], [-0.12, 0.085, 0.09], [0, 0.09, 0.085], [0.03, 0.06, 0.06]]), R(U.pants, 0, 0.5), R(U.pants, 0, 0.5), U.dark, 64, 4, 2.4);
    const shinGeo = loftGeometry(
        L([[-0.4, 0.05, 0.05, 0, 0.04], [-0.37, 0.055, 0.11, 0, 0.05], [-0.33, 0.048, 0.08, 0, 0.03], [-0.29, 0.045, 0.05], [-0.16, 0.055, 0.06, 0, -0.005], [0, 0.06, 0.06], [0.02, 0.045, 0.045]]),
        R(U.pants, 0.5, 1), R(U.pants, 0.5, 1), U.sole, 64, 4, 2.4,
    );
    const MAXZ = 34;
    const part = (geometry: TGeometry, per: number) => createMeshInstances({ geometry, material: zombieMat, capacity: MAXZ * per, boundsMargin: 0.1 });
    const zParts = {
        head: part(headGeoZ, 1),
        torso: part(torsoGeo, 1),
        arm: part(upperArmGeo, 2),
        fore: part(forearmGeo, 2),
        leg: part(thighGeo, 2),
        shin: part(shinGeo, 2),
    };
    const zGroups = Object.values(zParts);
    const puddles = createMeshInstances({ geometry: usePlaneGeometry({ width: 2, depth: 2, key: 'sc-puddle' }), material: QUERY.has('pdebug') ? createMaterial({ shader: 'mesh3d', tint: '#ff00ff' }) : puddleMat, capacity: 40, castShadow: false });

    // ---------- particles: glowing ones (sparks, salt, smoke, flames) and solid ones (earth, ash)
    const cubeGeo = useCubeGeometry({ width: 1, height: 1, depth: 1, key: 'sc-unit' });
    const MAXG = 520;
    const MAXS = 260;
    // particles cast no shadow: specks too small to see one, and always sent to the shadow pass
    // room for twice the particles (EXPERIMENTAL); `cap` stays what particles 1 may use
    const glowP = createMeshInstances({ geometry: cubeGeo, material: glowMat, capacity: MAXG * 2, alwaysDrawn: true, castShadow: false });
    const solidP = createMeshInstances({ geometry: cubeGeo, tint: '#ffffff', capacity: MAXS * 2, alwaysDrawn: true, castShadow: false });
    type TPool = { x: Float32Array; y: Float32Array; z: Float32Array; vx: Float32Array; vy: Float32Array; vz: Float32Array; life: Float32Array; max: Float32Array; size: Float32Array; grow: Float32Array; r: Float32Array; g: Float32Array; b: Float32Array; grav: Float32Array; drag: Float32Array; spin: Float32Array; n: number; cap: number };
    const pool = (cap: number, room = cap * 2): TPool => ({
        x: new Float32Array(room), y: new Float32Array(room), z: new Float32Array(room), vx: new Float32Array(room), vy: new Float32Array(room), vz: new Float32Array(room),
        life: new Float32Array(room), max: new Float32Array(room), size: new Float32Array(room), grow: new Float32Array(room), r: new Float32Array(room), g: new Float32Array(room), b: new Float32Array(room),
        grav: new Float32Array(room), drag: new Float32Array(room), spin: new Float32Array(room), n: 0, cap,
    });
    const gp = pool(MAXG);
    const sp = pool(MAXS);
    const emit = (P: TPool, x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, r: number, g: number, b: number, grav = 0, drag = 0, grow = 0) => {
        if (P.n >= Math.floor(P.cap * q.particles) || NOPART) return;
        const i = P.n++;
        P.x[i] = x; P.y[i] = y; P.z[i] = z; P.vx[i] = vx; P.vy[i] = vy; P.vz[i] = vz;
        P.life[i] = life; P.max[i] = life; P.size[i] = size; P.grow[i] = grow; P.r[i] = r; P.g[i] = g; P.b[i] = b; P.grav[i] = grav; P.drag[i] = drag; P.spin[i] = rnd() * TAU;
    };
    // falling ash in the air round the player: the volcano never stops
    const ASH = 260;
    const ash = createMeshInstances({ geometry: cubeGeo, material: glowMat, capacity: ASH * 2, alwaysDrawn: true, castShadow: false });
    const ashP = Array.from({ length: ASH * 2 }, () => ({ x: range(-12, 12), y: range(0, 8), z: range(-12, 12), s: range(0.015, 0.04), w: rnd() * TAU }));

    // ---------- the shotgun in your hands: blued barrels, a wooden stock, the torch taped under
    const flashMat = createMaterial({ shader: 'mesh3d', blend: 'additive', lighting: unlitLighting(), tint: 'rgba(255,190,90,0.85)' });
    const steelMat = createMaterial({ shader: 'mesh3d', texture: T.steel, specular: '#c8d2e0', shininess: 50, perPixel: true });
    const gunWood = createMaterial({ shader: 'mesh3d', texture: T.wood, specular: '#5a3a20', shininess: 12, perPixel: true });
    const steelGeo = mergeGeometries([
        { geometry: useCylinderGeometry({ radius: 0.019, height: 0.62, segments: 8, key: 'sc-barrel' }), x: -0.021, z: -0.33, rotationX: Math.PI / 2 },
        { geometry: useCylinderGeometry({ radius: 0.019, height: 0.62, segments: 8, key: 'sc-barrel' }), x: 0.021, z: -0.33, rotationX: Math.PI / 2 },
        { geometry: useCubeGeometry({ width: 0.075, height: 0.06, depth: 0.12, key: 'sc-receiver' }), y: -0.012, z: 0.02 },
        { geometry: useCylinderGeometry({ radius: 0.022, height: 0.07, segments: 8, key: 'sc-torch' }), y: -0.05, z: -0.42, rotationX: Math.PI / 2 },
    ]);
    const woodGeo = mergeGeometries([
        { geometry: useCubeGeometry({ width: 0.06, height: 0.05, depth: 0.22, key: 'sc-forend' }), y: -0.035, z: -0.16 },
        { geometry: useCubeGeometry({ width: 0.058, height: 0.075, depth: 0.3, key: 'sc-stock' }), y: -0.05, z: 0.22, rotationX: 0.16 },
    ]);
    const handGeo = mergeGeometries([
        { geometry: useCubeGeometry({ width: 0.08, height: 0.05, depth: 0.1, key: 'sc-hand' }), y: -0.06, z: -0.17 },
        { geometry: useCubeGeometry({ width: 0.09, height: 0.08, depth: 0.32, key: 'sc-sleeve' }), x: 0.04, y: -0.1, z: -0.0, rotationY: -0.35 },
    ]);
    const gun = {
        steel: createMesh({ geometry: steelGeo, material: steelMat, castShadow: false, alwaysDrawn: true }),
        wood: createMesh({ geometry: woodGeo, material: gunWood, castShadow: false, alwaysDrawn: true }),
        hand: createMesh({ geometry: handGeo, tint: '#a07a5a', castShadow: false, alwaysDrawn: true }),
        flash: createMesh({ geometry: mergeGeometries([0, 1, 2, 3].map((k) => ({ geometry: useCubeGeometry({ width: 0.13, height: 0.012, depth: 0.012, key: 'sc-flash-ray' }), rotation: (k * Math.PI) / 4 + 0.2 }))), material: flashMat, castShadow: false, alwaysDrawn: true }),
    };
    const gunParts = [gun.steel, gun.wood, gun.hand];

    // ---------- the bloom (a filter on the 3D and the sky together), the HUD
    const hud: {
        sky?: TSprite; skyDawn?: TSprite; view?: TSprite; cross?: TSprite; hit?: TSprite; hurt?: TSprite; fade?: TSprite; heart?: TSprite; bar?: TSprite; barBack?: TSprite;
        shells?: TSprite[]; topLeft?: TText; topRight?: TText; banner?: TText; banner2?: TText; banner3?: TText; perf?: TText; perfBack?: TSprite; hint?: TText;
        box?: TSprite; boxEdge?: TSprite; who?: TText; say?: TText; next?: TText; title?: TText; title2?: TText; title3?: TText; menu?: TText[]; menuBack?: TSprite;
    } = {};
    let bloomFilter: { enabled: boolean } | null = null;
    useSpawn(() => {
        useScreenSpace();
        const f = useFilter({ effects: [bloom({ threshold: 0.62, intensity: 0.85, radius: 3 })] });
        f.add(useSelf());
        f.enabled = q.bloom;
        bloomFilter = f;
        // the sky: a panorama scrolled by where you look, behind the 3D
        hud.sky = createSprite({ texture: T.skyNight, anchor: { x: 0, y: 0 }, width: SW, height: SH, tile: true, transform: { x: SX, y: SY }, zIndex: 0 });
        hud.skyDawn = createSprite({ texture: T.skyDawn, anchor: { x: 0, y: 0 }, width: SW, height: SH, tile: true, transform: { x: SX, y: SY }, zIndex: 1, tint: 'rgba(255,255,255,0)' });
        hud.view = createSprite({ texture: view, anchor: { x: 0, y: 0 }, transform: { x: SX, y: SY, scaleX: 1 / q.scale, scaleY: 1 / q.scale }, smooth: q.scale > 1, zIndex: 2 });
    })();
    useSpawn(() => {
        useScreenSpace();
        const t = (text: string, x: number, y: number, tint = '#e8e8dc', size = 8, anchor = { x: 0, y: 0 }, thin = false) =>
            createText({ text, style: { fontSize: size }, anchor, transform: { x: SX + x, y: SY + y }, tint, zIndex: 20, ...(thin ? { font: 'nacatamalon:thin' } : {}) });
        hud.hurt = createSprite({ texture: T.hurt, anchor: { x: 0, y: 0 }, transform: { x: SX, y: SY, scaleX: 2, scaleY: 2 }, tint: 'rgba(255,255,255,0)', zIndex: 10 });
        hud.cross = createSprite({ texture: T.cross, transform: { x: SX + SW / 2, y: SY + SH / 2 }, zIndex: 20 });
        hud.hit = createSprite({ texture: T.spot, transform: { x: SX + SW / 2, y: SY + SH / 2, scaleX: 0.5, scaleY: 0.5 }, zIndex: 19, blend: 'additive', tint: 'rgba(255,255,255,0)' });
        hud.heart = createSprite({ texture: T.heart, anchor: { x: 0, y: 0 }, transform: { x: SX + 8, y: SY + SH - 16, scaleX: 1.4, scaleY: 1.4 }, zIndex: 20 });
        hud.barBack = createSprite({ width: 62, height: 6, anchor: { x: 0, y: 0 }, tint: '#1a0c10', transform: { x: SX + 21, y: SY + SH - 14 }, zIndex: 20 });
        hud.bar = createSprite({ width: 60, height: 4, anchor: { x: 0, y: 0 }, tint: '#e03131', transform: { x: SX + 22, y: SY + SH - 13 }, zIndex: 21 });
        hud.shells = [0, 1].map((i) => createSprite({ texture: T.shell, anchor: { x: 0, y: 0 }, transform: { x: SX + SW - 26 + i * 10, y: SY + SH - 20, scaleX: 1.3, scaleY: 1.3 }, zIndex: 20 }));
        hud.topLeft = t('', 6, 5);
        hud.topRight = t('', SW - 6, 5, '#c6ff4a', 8, { x: 1, y: 0 });
        hud.hint = t('', SW - 30, SH - 15, '#b8b0a0', 8, { x: 1, y: 0 });
        hud.banner = t('', SW / 2, SH / 2 - 44, '#f2e6c8', 16, { x: 0.5, y: 0.5 });
        hud.banner2 = t('', SW / 2, SH / 2 - 26, '#c6ff4a', 8, { x: 0.5, y: 0.5 });
        hud.banner3 = t('', SW / 2, SH / 2 - 14, '#d8d2c0', 8, { x: 0.5, y: 0.5 }, true);
        hud.perfBack = createSprite({ width: 156, height: 30, anchor: { x: 1, y: 0 }, tint: 'rgba(0,0,0,0.55)', transform: { x: SX + SW - 3, y: SY + 16 }, zIndex: 24 });
        hud.perf = t('', SW - 6, 19, '#9fe0ff', 8, { x: 1, y: 0 }, true);
        hud.perf.zIndex = 25;
        hud.fade = createSprite({ width: SW, height: SH, anchor: { x: 0, y: 0 }, tint: '#000000', transform: { x: SX, y: SY }, zIndex: 30 });
        // the story's box
        hud.boxEdge = createSprite({ width: SW - 16, height: 62, anchor: { x: 0, y: 1 }, tint: '#c6ff4a', transform: { x: SX + 8, y: SY + SH - 8 }, zIndex: 31 });
        hud.box = createSprite({ width: SW - 18, height: 60, anchor: { x: 0, y: 1 }, tint: 'rgba(8,12,10,0.92)', transform: { x: SX + 9, y: SY + SH - 9 }, zIndex: 32 });
        hud.who = t('', 16, SH - 66, '#ffcf73', 8);
        hud.say = createText({ text: '', style: { fontSize: 8, maxWidth: SW - 36, lineSpacing: 3 }, anchor: { x: 0, y: 0 }, transform: { x: SX + 16, y: SY + SH - 55 }, tint: '#f2efe6', zIndex: 33 });
        hud.next = t('', SW - 16, SH - 20, '#c6ff4a', 8, { x: 1, y: 0 });
        hud.title = t('Sal y Ceniza', SW / 2, 34, '#f2e6c8', 16, { x: 0.5, y: 0.5 });
        hud.title2 = t('una noche de Difuntos en Masaya', SW / 2, 52, '#c6ff4a', 8, { x: 0.5, y: 0.5 });
        hud.title3 = t('START salta la historia', SW / 2, 64, '#a8a898', 8, { x: 0.5, y: 0.5 }, true);
        hud.menuBack = createSprite({ width: 220, height: 120, anchor: { x: 0.5, y: 0.5 }, tint: 'rgba(6,10,8,0.88)', transform: { x: SX + SW / 2, y: SY + SH / 2 }, zIndex: 34 });
        hud.menu = Array.from({ length: 7 }, (_, i) => t('', SW / 2, SH / 2 - 48 + i * 14, '#e8e8dc', 8, { x: 0.5, y: 0 }));
        for (const m of hud.menu) m.zIndex = 35;
        for (const s of [hud.who, hud.next, hud.title, hud.title2, hud.title3]) s.zIndex = 33;
    })();

    // ---------- sounds and music
    const snd = Object.fromEntries(Object.entries(SOUNDS).map(([k, f]) => [k, [0, 1, 2].map(() => useSound(f(), { volume: 0.9 }))])) as Record<keyof typeof SOUNDS, ReturnType<typeof useSound>[]>;
    const turnOf: Record<string, number> = {};
    const sfx = (name: keyof typeof SOUNDS, volume = 1, pan = 0) => {
        if (QUERY.has('mudo')) return;
        const list = snd[name];
        const k = (turnOf[name] = ((turnOf[name] ?? 0) + 1) % list.length);
        const h = list[k]!;
        h.setVolume(clamp(volume, 0, 1.2) * 0.9);
        h.setPan(clamp(pan, -1, 1));
        h.play();
    };
    const music = useBackgroundMusic(composeSong(SALCENIZA_THEME, 31));

    // ---------- the player
    const me = { x: 0, z: 17, y: 1.62, yaw: 0, pitch: -0.02, hp: 100, bob: 0, step: 0, kick: 0, roll: 0, hurtT: 0, shells: 2, reload: 0, reloadStep: 0, fireCd: 0, flashT: 0, swayX: 0, swayY: 0 };
    const RELOAD = 1.25;
    const stats = { killed: 0, shots: 0, hits: 0, heads: 0, time: 0 };
    let record = arcadeStore.state.salceniza ?? 0;

    // ---------- zombies' state
    type TZ = {
        on: boolean; state: 'rise' | 'walk' | 'attack' | 'melt'; kind: 0 | 1 | 2; x: number; z: number; y: number; yaw: number; speed: number; hp: number; t: number; phase: number; melt: number; flash: number;
        seed: number; cd: number; scale: number; lean: number; stagger: number; tint: string; groanT: number; puddle: number; headX: number; headY: number; headZ: number; dirX: number; dirZ: number;
    };
    const zs: TZ[] = Array.from({ length: MAXZ }, () => ({
        on: false, state: 'walk', kind: 0, x: 0, z: 0, y: 0, yaw: 0, speed: 1, hp: 1, t: 0, phase: 0, melt: 0, flash: 0, seed: 0, cd: 0, scale: 1, lean: 0.2, stagger: 0, tint: '#ffffff', groanT: 0, puddle: -1, headX: 0, headY: 0, headZ: 0, dirX: 0, dirZ: 0,
    }));
    const TINTS = ['#ffffff', '#e8f0e0', '#f0e8f8', '#dfe8ff', '#fff0dc'];
    type TPuddle = { on: boolean; x: number; z: number; r: number; target: number; age: number; glow: number; rot: number };
    const pud: TPuddle[] = Array.from({ length: 40 }, () => ({ on: false, x: 0, z: 0, r: 0, target: 1, age: 0, glow: 1, rot: 0 }));
    let pudNext = 0;

    // ---------- the flow field: how far each square metre is from the player, round the graves
    const N = A * 2;
    const blocked = new Uint8Array(N * N);
    for (let j = 0; j < N; j++)
        for (let i = 0; i < N; i++) {
            const x = -A + i + 0.5;
            const z = -A + j + 0.5;
            blocked[j * N + i] = obstacles.some((b) => x > b.x0 - 0.35 && x < b.x1 + 0.35 && z > b.z0 - 0.35 && z < b.z1 + 0.35) ? 1 : 0;
        }
    const dist = new Uint16Array(N * N);
    const queue = new Int32Array(N * N);
    const cellOf = (x: number, z: number) => clamp(Math.floor(z + A), 0, N - 1) * N + clamp(Math.floor(x + A), 0, N - 1);
    const flow = () => {
        dist.fill(65535);
        let head = 0;
        let tail = 0;
        const start = cellOf(me.x, me.z);
        dist[start] = 0;
        queue[tail++] = start;
        while (head < tail) {
            const c = queue[head++]!;
            const ci = c % N;
            const cj = (c / N) | 0;
            const d = dist[c]! + 1;
            for (let k = 0; k < 4; k++) {
                const ni = ci + (k === 0 ? 1 : k === 1 ? -1 : 0);
                const nj = cj + (k === 2 ? 1 : k === 3 ? -1 : 0);
                if (ni < 0 || nj < 0 || ni >= N || nj >= N) continue;
                const nc = nj * N + ni;
                if (blocked[nc] || dist[nc]! <= d) continue;
                dist[nc] = d;
                queue[tail++] = nc;
            }
        }
    };
    let flowT = 0;

    // ---------- game state
    type TState = 'historia' | 'ronda' | 'juego' | 'respiro' | 'amanecer' | 'final' | 'muerto';
    let state: TState = FIRST_ROUND > 0 ? 'ronda' : 'historia';
    let stateT = 0;
    let round = Math.max(0, FIRST_ROUND - 1);
    let toSpawn = 0;
    let spawnT = 0;
    let runnersLeft = 0;
    let bigLeft = 0;
    let page = 0;
    let pageT = 0;
    let paused = false;
    let pauseSel = 0;
    let warm = 0;
    let time = 0;
    let lookFinger: number | null = null;
    let lookLast = { x: 0, y: 0 };
    let mouseDX = 0;
    let mouseDY = 0;
    let sens = 1;
    let heartT = 0;
    let deadT = 0;
    let lastReport: TResumen | null = null;

    // ---------- the quality: applied now and whenever the monitor moves it
    const applyQuality = (level: number) => {
        q = QUALITY[level]!;
        resizeSpriteTexture(view, viewW(q.scale), viewH(q.scale));
        if (hud.view) {
            hud.view.transform.scaleX = hud.view.transform.scaleY = 1 / q.scale;
            hud.view.smooth = q.scale > 1;
        }
        moon.castShadow = q.shadows;
        if (bloomFilter) bloomFilter.enabled = q.bloom;
        for (const m of perPixelMats) m.perPixel = q.perPixel;
        applyGrass(q.grass);
        fog.far = q.far;
        if (eye.cam) eye.cam.far = q.far + 4;
        const lit = Math.min(lamps.length, Math.ceil(BASE_LAMPS * q.lamps));
        lamps.forEach((l, i) => (l.light.intensity = i < lit ? l.base : 0));
        ash.count = Math.min(ASH * 2, Math.floor(ASH * q.ash));
        if (FIXED_Q < 0) arcadeStore.set((s) => void (s.salcenizaCal = Math.min(level, 4)));
        monitor.skip();
    };
    const adaptive = createAdaptive({ top: TOP_Q, max: EXP_Q, start: startQ, apply: applyQuality, fixed: FIXED_Q >= 0 });
    applyQuality(startQ);

    // the test harness reads this
    const api = {
        report: () => monitor.report(),
        record: () => monitor.record(),
        get level() {
            return adaptive.level;
        },
        get changes() {
            return adaptive.changes;
        },
        get refresh() {
            return monitor.refresh;
        },
        get state() {
            return state;
        },
        get logic() {
            return logicMs;
        },
        get round() {
            return round;
        },
        get alive() {
            return zs.filter((z) => z.on).length;
        },
        get look() {
            return { yaw: me.yaw, pitch: me.pitch, x: me.x, z: me.z };
        },
        backend: () => game.getBackend(),
    };
    (window as unknown as { __salceniza: typeof api }).__salceniza = api;
    // on a phone it only plays on its side (PSP style): two thumbs, one each side
    const giro = exigirHorizontal('salceniza', () => scene.change('Menu'));
    const toMenu = () => salirAlMenu(() => scene.change('Menu'));
    let joyWas = 0;
    useCleanup(() => {
        giro.cerrar();
        delete (window as unknown as { __salceniza?: unknown }).__salceniza;
        if (pointer.isLocked()) pointer.unlock();
    });

    // ---------- input: mouse look on the desktop (locked pointer), dragging on a phone
    pointer.onDown((info) => {
        if (MOBILE || paused) return;
        if (!pointer.isLocked() && (state === 'juego' || state === 'ronda' || state === 'respiro')) void pointer.lock();
        void info;
    });
    pointer.onMove((info) => {
        if (pointer.isLocked()) {
            mouseDX += info.movementX;
            mouseDY += info.movementY;
        }
    });

    // ---------- spawning
    const spawn = () => {
        const z = zs.find((s) => !s.on);
        if (!z) return false;
        // a grave far enough from you, and better in front of you than behind
        let g = graves[0]!;
        for (let k = 0; k < 12; k++) {
            g = graves[Math.floor(rnd() * graves.length)]!;
            const d = Math.hypot(g.x - me.x, g.z - me.z);
            if (d > 9 && d < 26) break;
        }
        lastEvents.push('spawn');
        const kind: 0 | 1 | 2 = bigLeft > 0 && rnd() < 0.3 ? 2 : runnersLeft > 0 && rnd() < 0.45 ? 1 : 0;
        if (kind === 2) bigLeft--;
        if (kind === 1) runnersLeft--;
        Object.assign(z, {
            on: true, state: 'rise', kind, x: g.x + range(-0.3, 0.3), z: g.z + range(-0.2, 0.2), y: -1.9, yaw: Math.atan2(me.x - g.x, me.z - g.z), t: 0, phase: rnd() * TAU, melt: 0, flash: 0, seed: rnd() * 40,
            cd: 0.8, stagger: 0, groanT: range(1, 5), puddle: -1, dirX: 0, dirZ: 0,
            speed: kind === 1 ? range(2.6, 3.1) : kind === 2 ? range(0.75, 0.9) : range(0.95, 1.35),
            hp: kind === 1 ? 4 : kind === 2 ? 18 : 7,
            scale: kind === 2 ? 1.28 : kind === 1 ? 0.94 : range(0.95, 1.06),
            lean: kind === 1 ? 0.5 : kind === 2 ? 0.12 : range(0.15, 0.3),
            tint: kind === 2 ? '#d8e8c8' : TINTS[Math.floor(rnd() * TINTS.length)]!,
        });
        for (let k = 0; k < 14; k++) emit(sp, z.x + range(-0.4, 0.4), 0.05, z.z + range(-0.4, 0.4), range(-1, 1), range(2, 4.5), range(-1, 1), range(0.6, 1.1), range(0.05, 0.11), 0.24, 0.18, 0.12, 9, 0.5);
        const d = Math.hypot(z.x - me.x, z.z - me.z);
        sfx('rise', clamp(1.4 - d / 18, 0.1, 1), clamp((z.x - me.x) * Math.cos(me.yaw) - (z.z - me.z) * Math.sin(me.yaw), -1, 1) * 0.6);
        return true;
    };

    const startRound = () => {
        const r = ROUNDS[round]!;
        toSpawn = r.count;
        runnersLeft = r.runners;
        bigLeft = r.big;
        spawnT = 1;
        state = 'ronda';
        stateT = 0;
        sfx('bell', 0.8);
    };

    if (FIRST_ROUND > 0) startRound();
    if (QUERY.has('amanecer')) {
        // straight to the dawn (for pictures): a few zombies about, then the sun
        round = 4;
        state = 'juego';
        toSpawn = 0;
        for (let k = 0; k < 6; k++) spawn();
        for (const z of zs) if (z.on) Object.assign(z, { state: 'walk', y: 0, t: 2 });
        setTimeout(() => {
            state = 'amanecer';
            stateT = 0;
        }, 1500);
    }
    if (VITRINA) {
        state = 'respiro';
        stateT = -9999;
        me.pitch = Number(QUERY.get('mirar') ?? -0.02);
        [-1.3, 0, 1.3].forEach((x, i) => {
            Object.assign(zs[i]!, { on: true, state: 'walk', kind: i === 1 ? 2 : 0, x, z: 13.2 - (i === 1 ? 0.6 : 0), y: 0, yaw: 0, speed: 0, hp: 99, t: 0, phase: 1, melt: [0, 0.4, 0.7][i]!, flash: 0, seed: i * 7, cd: 99, scale: i === 1 ? 1.2 : 1, lean: 0.2, stagger: 0, tint: '#ffffff', groanT: 99, puddle: -1, dirX: 0, dirZ: 0 });
            if (i > 0) Object.assign(pud[i]!, { on: true, x, z: 13.2, r: [0, 0.7, 0.9][i]!, target: 1, age: 2, glow: 1, rot: i });
        });
    }

    // ---------- shooting: nine grains of salt in a cone, each one a ray against heads and bodies
    const v3 = { x: 0, y: 0, z: 0 };
    const kill = (z: TZ) => {
        z.state = 'melt';
        z.t = 0;
        stats.killed++;
        lastEvents.push('kill');
        sfx('melt', 0.9);
        // a puddle of wax where it falls
        const p = pud[pudNext]!;
        pudNext = (pudNext + 1) % pud.length;
        Object.assign(p, { on: true, x: z.x, z: z.z, r: 0.1, target: 0.55 * z.scale + 0.25, age: 0, glow: 1, rot: rnd() * TAU });
        z.puddle = pud.indexOf(p);
    };
    const fire = () => {
        if (me.reload > 0 || me.fireCd > 0) return;
        if (me.shells <= 0) {
            sfx('dry');
            me.fireCd = 0.25;
            startReload();
            return;
        }
        me.shells--;
        me.fireCd = 0.28;
        me.kick = 1;
        me.flashT = 0.07;
        stats.shots++;
        lastEvents.push('fire');
        sfx('blast', 1);
        const cp = Math.cos(me.pitch);
        const fx = -Math.sin(me.yaw) * cp;
        const fy = Math.sin(me.pitch);
        const fz = -Math.cos(me.yaw) * cp;
        const rx = Math.cos(me.yaw);
        const rz = -Math.sin(me.yaw);
        // up = right x forward
        const ux = -rz * fy;
        const uy = rz * fx - rx * fz;
        const uz = rx * fy;
        const ox = me.x + fx * 0.3;
        const oy = me.y + fy * 0.3 - 0.06;
        const oz = me.z + fz * 0.3;
        // the muzzle: sparks of salt and a puff of smoke
        const mx = me.x + fx * 0.75 + rx * 0.12;
        const my = me.y + fy * 0.75 - 0.13;
        const mz = me.z + fz * 0.75 + rz * 0.12;
        for (let k = 0; k < 18; k++) emit(gp, mx, my, mz, fx * range(5, 14) + range(-1.2, 1.2), fy * range(5, 14) + range(-1, 1.4), fz * range(5, 14) + range(-1.2, 1.2), range(0.08, 0.25), range(0.015, 0.035), 1, 0.85, 0.5, -2, 2.5);
        // a thin haze of smoke ahead of the barrels (added light, so kept faint)
        for (let k = 0; k < 4; k++) emit(gp, mx + fx * 0.4, my + fy * 0.4, mz + fz * 0.4, fx * range(0.8, 2) + range(-0.3, 0.3), range(0.2, 0.6), fz * range(0.8, 2) + range(-0.3, 0.3), range(0.4, 0.7), range(0.04, 0.07), 0.05, 0.05, 0.06, 0, 2, 0.18);
        let anyHit = false;
        let killed = false;
        const hitThis = new Set<TZ>();
        for (let pellet = 0; pellet < 9; pellet++) {
            const a = pellet === 0 ? 0 : range(0, TAU);
            const s = pellet === 0 ? 0 : Math.sqrt(rnd()) * 0.075;
            let dx = fx + (rx * Math.cos(a) + ux * Math.sin(a)) * s;
            let dy = fy + uy * Math.sin(a) * s;
            let dz = fz + (rz * Math.cos(a) + uz * Math.sin(a)) * s;
            const l = Math.hypot(dx, dy, dz);
            dx /= l;
            dy /= l;
            dz /= l;
            const wallT = rayBoxes(ox, oy, oz, dx, dy, dz, 40);
            let best = wallT;
            let who: TZ | null = null;
            let head = false;
            for (const z of zs) {
                if (!z.on || z.state === 'melt' || (z.state === 'rise' && z.y < -1)) continue;
                // the head: a sphere
                const hr = 0.2 * z.scale;
                const hx = ox - z.headX;
                const hy = oy - z.headY;
                const hz = oz - z.headZ;
                const b = hx * dx + hy * dy + hz * dz;
                const c = hx * hx + hy * hy + hz * hz - hr * hr;
                const disc = b * b - c;
                if (disc > 0) {
                    const t = -b - Math.sqrt(disc);
                    if (t > 0 && t < best) {
                        best = t;
                        who = z;
                        head = true;
                    }
                }
                // the body: an upright cylinder from the feet to the shoulders
                const br = 0.3 * z.scale;
                const px = ox - z.x;
                const pz = oz - z.z;
                const aa = dx * dx + dz * dz;
                const bb = px * dx + pz * dz;
                const cc = px * px + pz * pz - br * br;
                const dd = bb * bb - aa * cc;
                if (dd > 0 && aa > 1e-6) {
                    const t = (-bb - Math.sqrt(dd)) / aa;
                    const y = oy + dy * t;
                    if (t > 0 && t < best && y > z.y && y < z.y + 1.42 * z.scale) {
                        best = t;
                        who = z;
                        head = false;
                    }
                }
            }
            const hx = ox + dx * best;
            const hy = oy + dy * best;
            const hz = oz + dz * best;
            if (who) {
                anyHit = true;
                const fall = best < 7 ? 1 : Math.max(0.35, 1 - (best - 7) / 22);
                who.hp -= (head ? 3 : 1) * fall;
                who.flash = 1;
                who.stagger = Math.max(who.stagger, 0.12);
                who.x += dx * 0.05;
                who.z += dz * 0.05;
                if (head) stats.heads++;
                if (!hitThis.has(who)) {
                    hitThis.add(who);
                    stats.hits++;
                }
                // salt sizzles on wax: white and pale green sparks, a wisp of steam
                for (let k = 0; k < 5; k++) emit(gp, hx, hy, hz, -dx * range(0.5, 2.5) + range(-1.5, 1.5), range(0.5, 2.5), -dz * range(0.5, 2.5) + range(-1.5, 1.5), range(0.2, 0.45), range(0.015, 0.03), 0.9, 1, 0.75, 4, 1.5);
                emit(gp, hx, hy, hz, range(-0.2, 0.2), range(0.6, 1.1), range(-0.2, 0.2), range(0.6, 1), range(0.06, 0.1), 0.15, 0.25, 0.12, 0, 1, 0.3);
                if (who.hp <= 0 && who.state !== 'melt') {
                    kill(who);
                    killed = true;
                }
            } else if (best < 40) {
                // dust where the salt hits stone or earth
                for (let k = 0; k < 3; k++) emit(sp, hx, hy, hz, range(-1, 1) - dx, range(0.5, 2), range(-1, 1) - dz, range(0.3, 0.6), range(0.02, 0.05), 0.45, 0.42, 0.38, 9, 1);
                emit(gp, hx, hy, hz, 0, 0, 0, 0.12, 0.03, 1, 0.9, 0.6, 0, 0);
            }
        }
        if (anyHit) {
            sfx('sizzle', 0.8);
            hitMark = killed ? 1.4 : 1;
            hitKill = killed;
        }
        if (me.shells === 0) startReload(0.35);
    };
    let hitMark = 0;
    let hitKill = false;
    const startReload = (delay = 0) => {
        if (me.reload > 0 || me.shells === 2) return;
        me.reload = RELOAD + delay;
        me.reloadStep = 0;
    };

    // ---------- the cinematic camera while the story is told: from the volcano's side down to the gate
    const storyCam = (t: number) => {
        const k = clamp(t / 26, 0, 1);
        const e = k * k * (3 - 2 * k);
        const a = 0.9 - e * 0.9 + Math.sin(t * 0.15) * 0.05;
        const r = 30 - e * 12;
        return { x: Math.sin(a) * r * 0.6, y: 16 - e * 13.4, z: 6 + Math.cos(a) * r * 0.55 - e * 4, yaw: a * 0.55, pitch: -0.55 + e * 0.5 };
    };

    // ---------- a frame of the zombies: placing the four groups of parts
    const place: TMeshInstancePlacement = {};
    const tintBox = { r: 1, g: 1, b: 1, a: 1 };
    const dataBox = [0, 0, 0, 0];
    const setPart = (grp: TMeshInstances, i: number, x: number, y: number, z: number, yaw: number, pitch: number, roll: number, sx: number, sy: number, sz: number, tint: string, d0: number, d1: number, d2: number, d3: number) => {
        place.x = x;
        place.y = y;
        place.z = z;
        place.rotationY = yaw;
        place.rotationX = pitch;
        place.rotation = roll;
        place.scaleX = sx;
        place.scaleY = sy;
        place.scaleZ = sz;
        place.tint = tint;
        dataBox[0] = d0;
        dataBox[1] = d1;
        dataBox[2] = d2;
        dataBox[3] = d3;
        place.data = dataBox;
        grp.set(i, place);
    };
    const drawZombies = () => {
        let n = 0;
        for (const z of zs) {
            if (!z.on) continue;
            const m = z.melt;
            const s = z.scale;
            const walk = z.state === 'walk' ? 1 : z.state === 'attack' ? 0.25 : 0;
            const swing = Math.sin(z.phase) * 0.55 * walk;
            const legK = 1 - 0.78 * m;
            const hip = 0.8 * s * legK + z.y - m * m * 0.25;
            const lean = z.lean + m * 0.9 + z.stagger * 2.5 * 0 + (z.state === 'attack' ? Math.sin(z.t * 9) * 0.08 : 0);
            const bob = Math.abs(Math.sin(z.phase)) * 0.04 * walk;
            const yaw = z.yaw + Math.sin(z.phase * 0.5) * 0.08 * walk;
            const fl = z.flash;
            const ground = Math.max(0, z.y);
            // the body
            setPart(zParts.torso, n, z.x, hip + bob, z.z, yaw, lean, Math.sin(z.phase * 0.5) * 0.06 * walk, s * (1 + m * 0.45), s * (1 - m * 0.55), s * (1 + m * 0.45), z.tint, m, fl, z.seed, ground);
            // the head on its neck
            turn(yaw, lean, 0, 0.62 * s * (1 - m * 0.55), 0.02, v3);
            const hx = z.x + v3.x;
            const hy = hip + bob + v3.y;
            const hz = z.z + v3.z;
            setPart(zParts.head, n, hx, hy, hz, yaw + Math.sin(z.t * 1.3 + z.seed) * 0.15, lean * 0.4 + Math.sin(z.t * 0.9) * 0.1, 0.25 * Math.sin(z.seed) + m * 0.6, s * (1 - m * 0.3), s * (1 - m * 0.45), s * (1 - m * 0.3), z.tint, m, fl, z.seed, ground);
            z.headX = hx;
            z.headY = hy + 0.16 * s;
            z.headZ = hz;
            // the arms, held out in front, elbows bent, falling as it melts
            const reach = z.state === 'rise' ? -2.6 + clamp(z.t / 1.6, 0, 1) * 1.2 : z.state === 'attack' ? -1.35 + Math.sin(z.t * 9) * 0.45 : -1.25;
            const bend = z.state === 'attack' ? -0.5 - Math.sin(z.t * 9) * 0.35 : -0.35;
            const i0 = n * 2;
            for (const side of [-1, 1]) {
                const k = i0 + (side < 0 ? 0 : 1);
                turn(yaw, lean, side * 0.25 * s * (1 + m * 0.45), 0.55 * s * (1 - m * 0.55), 0, v3);
                const sx = z.x + v3.x;
                const sy = hip + bob + v3.y;
                const sz = z.z + v3.z;
                const armPitch = reach * (1 - m) + side * Math.sin(z.phase + side) * 0.12 * walk + m * -0.2;
                const armRoll = side * (0.12 + m * 0.9);
                const sk = s * (1 - m * 0.4);
                setPart(zParts.arm, k, sx, sy, sz, yaw, armPitch, armRoll, s, sk, s, z.tint, m, fl, z.seed + side, ground);
                turn3(yaw, armPitch, armRoll, 0, -0.31 * sk, 0, v3);
                setPart(zParts.fore, k, sx + v3.x, sy + v3.y, sz + v3.z, yaw, armPitch + bend * (1 - m) + side * 0.08, armRoll, s, sk, s, z.tint, m, fl, z.seed + side * 2, ground);
                // the legs: a thigh and a shin, the knee bending as the foot comes forward
                turn(yaw, 0, side * 0.11 * s, 0, 0, v3);
                const hx2 = z.x + v3.x;
                const hz2 = z.z + v3.z;
                const thigh = swing * side - (z.state === 'rise' ? 0.4 : 0);
                const legRoll = side * m * 0.4;
                setPart(zParts.leg, k, hx2, hip, hz2, yaw, thigh, legRoll, s * (1 + m * 0.4), s * legK, s * (1 + m * 0.4), z.tint, m, fl, z.seed - side, ground);
                turn3(yaw, thigh, legRoll, 0, -0.42 * s * legK, 0, v3);
                const knee = Math.max(0, Math.sin(z.phase * side + 0.8)) * 0.75 * walk + m * 0.9 + 0.05;
                setPart(zParts.shin, k, hx2 + v3.x, hip + v3.y, hz2 + v3.z, yaw, thigh + knee, legRoll, s * (1 + m * 0.4), s * legK, s * (1 + m * 0.4), z.tint, m, fl, z.seed - side * 2, ground);
            }
            n++;
        }
        if (NOZ) n = 0;
        zParts.torso.count = n;
        zParts.head.count = n;
        for (const g of [zParts.arm, zParts.fore, zParts.leg, zParts.shin]) g.count = n * 2;
        // an empty group still counted for the shadows, placed at the origin
        if (zGroups[0]!.castShadow !== n > 0) for (const g of zGroups) g.castShadow = n > 0;
    };

    // ---------- particles' frame
    const drawParticles = (P: TPool, grp: TMeshInstances, dt: number, additive: boolean) => {
        let i = 0;
        while (i < P.n) {
            P.life[i]! -= dt;
            if (P.life[i]! <= 0) {
                // the last one takes its place
                const last = --P.n;
                if (i !== last) {
                    P.x[i] = P.x[last]!; P.y[i] = P.y[last]!; P.z[i] = P.z[last]!; P.vx[i] = P.vx[last]!; P.vy[i] = P.vy[last]!; P.vz[i] = P.vz[last]!;
                    P.life[i] = P.life[last]!; P.max[i] = P.max[last]!; P.size[i] = P.size[last]!; P.grow[i] = P.grow[last]!; P.r[i] = P.r[last]!; P.g[i] = P.g[last]!; P.b[i] = P.b[last]!;
                    P.grav[i] = P.grav[last]!; P.drag[i] = P.drag[last]!; P.spin[i] = P.spin[last]!;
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
            if (P.y[i]! < 0.02 && P.vy[i]! < 0) {
                P.y[i] = 0.02;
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
            place.rotationY = P.spin[i]!;
            place.rotationX = P.spin[i]! * 0.7;
            place.rotation = 0;
            place.scaleX = place.scaleY = place.scaleZ = s;
            const a = additive ? Math.min(1, f * 1.6) : 1;
            tintBox.r = P.r[i]!;
            tintBox.g = P.g[i]!;
            tintBox.b = P.b[i]!;
            tintBox.a = a;
            place.tint = tintBox;
            place.data = undefined;
            grp.set(i, place);
            i++;
        }
        grp.count = P.n;
    };

    // ---------- the frame
    const placeGun = (dt: number) => {
        const c = eye.cam!;
        const k = me.kick;
        const reloadK = me.reload > 0 ? Math.sin(clamp(1 - me.reload / RELOAD, 0, 1) * Math.PI) : 0;
        const bx = Math.sin(me.bob) * 0.012 + me.swayX;
        const by = Math.abs(Math.cos(me.bob)) * 0.01 + me.swayY;
        turn(me.yaw, me.pitch, 0.13 + bx, -0.15 + by - reloadK * 0.05, -0.3 + k * 0.07 + reloadK * 0.04, v3);
        const yaw = me.yaw + reloadK * 0.5;
        const pitch = me.pitch + k * 0.22 - reloadK * 0.3;
        for (const part of gunParts) {
            part.transform.x = c.transform.x + v3.x;
            part.transform.y = c.transform.y + v3.y;
            part.transform.z = c.transform.z + v3.z;
            part.transform.rotationY = yaw;
            part.transform.rotationX = pitch;
            part.transform.rotation = reloadK * 0.4;
        }
        turn(me.yaw, me.pitch + k * 0.22, 0.13 + bx, -0.15 + by, -0.97, v3);
        gun.flash.transform.x = c.transform.x + v3.x;
        gun.flash.transform.y = c.transform.y + v3.y;
        gun.flash.transform.z = c.transform.z + v3.z;
        gun.flash.transform.rotationY = me.yaw;
        gun.flash.transform.rotationX = me.pitch;
        gun.flash.transform.rotation += dt * 40;
        const fl = me.flashT > 0 ? 1 : 0;
        gun.flash.visible = fl > 0;
        gun.flash.transform.scaleX = gun.flash.transform.scaleY = gun.flash.transform.scaleZ = 0.8 + rnd() * 0.5;
        flash.intensity = me.flashT > 0 ? 2.2 * (me.flashT / 0.07) : 0;
        flash.transform.x = c.transform.x + v3.x;
        flash.transform.y = c.transform.y + v3.y;
        flash.transform.z = c.transform.z + v3.z;
        // the torch shines where the barrels point
        turn(me.yaw, me.pitch, 0.13, -0.2, -0.8, v3);
        torch.transform.x = c.transform.x + v3.x;
        torch.transform.y = c.transform.y + v3.y;
        torch.transform.z = c.transform.z + v3.z;
        torch.transform.rotationY = me.yaw;
        torch.transform.rotationX = me.pitch + 0.03;
    };

    const setText = (t: TText | undefined, s: string) => {
        if (t && t.text !== s) t.text = s;
    };
    const showBox = (on: boolean) => {
        for (const s of [hud.box, hud.boxEdge, hud.who, hud.say, hud.next]) if (s) s.visible = on;
    };

    let warmFrames = 0;
    const WARM = 10;
    // A shader is made ready the first time something wearing it is drawn, and on many devices
    // that takes long enough to drop frames. So in the first frames one of everything is drawn,
    // tiny, right in front of the camera: with shadows and light at every pixel, then without
    // them, so every version the quality levels use is ready before the game starts.
    const warmUp = () => {
        const c = eye.cam!;
        turn(me.yaw, me.pitch, 0, 0, -1.2, v3);
        place.x = c.transform.x + v3.x; place.y = c.transform.y + v3.y; place.z = c.transform.z + v3.z;
        place.rotationY = me.yaw; place.rotationX = 0; place.rotation = 0;
        place.scaleX = place.scaleY = place.scaleZ = 0.03; place.tint = '#ffffff';
        dataBox[0] = 0.5; dataBox[1] = 0.5; dataBox[2] = 0; dataBox[3] = 1; place.data = dataBox;
        for (const g of [...zGroups, puddles, glowP, solidP]) g.set(0, place);
        gun.flash.visible = true;
        const rich = warmFrames <= WARM / 2;
        moon.castShadow = rich;
        for (const m of perPixelMats) m.perPixel = rich;
        if (bloomFilter) bloomFilter.enabled = rich;
        if (warmFrames === WARM) {
            for (const g of [...zGroups, puddles, glowP, solidP]) g.count = 0;
            applyQuality(adaptive.level);
        }
    };

    /** How long the game's own logic takes a frame (ms, smoothed): the rest is drawing. */
    let logicMs = 0;
    useUpdate((delta) => {
        const t0 = performance.now();
        const frameMs = monitor.tick();
        if (frameMs > 120 && QUERY.has('auto')) {
            const w = window as unknown as { __stalls?: string[] };
            (w.__stalls ??= []).push(`${time.toFixed(2)}s ${frameMs.toFixed(0)}ms state=${state} glow=${gp.n} solid=${sp.n} pud=${puddles.count} z=${zParts.torso.count} ev=${lastEvents.join(',')}`);
        }
        lastEvents.length = 0;
        const dt = Math.min(delta, 1 / 20);
        time += dt;
        stateT += dt;
        const cam = eye.cam;
        if (!cam) return;
        const busy = warmFrames < WARM + 20 || paused;
        if (warmFrames < WARM + 20) warmFrames++;
        adaptive.update(frameMs, monitor.budget, busy);

        // ---------- pause menu (turning the phone upright pauses too)
        if (giro.girando() && !paused && state !== 'historia' && state !== 'final' && state !== 'muerto') {
            paused = true;
            pauseSel = 0;
        }
        // the stick moves through menus too: an edge each time it is pushed past half way
        const joyNow = joystick.y < -0.5 ? -1 : joystick.y > 0.5 ? 1 : 0;
        const joyStep = joyNow !== joyWas ? joyNow : 0;
        joyWas = joyNow;
        if (actions.justPressed('pause') && state !== 'historia' && state !== 'final' && state !== 'muerto') {
            paused = !paused;
            pauseSel = 0;
            if (paused && pointer.isLocked()) pointer.unlock();
            sfx('blip');
        }
        const menuItems = paused
            ? ['Continuar', 'Calidad: ' + (adaptive.fixed ? QUALITY[adaptive.level]!.name : 'automática (' + QUALITY[adaptive.level]!.name + ')'), 'Ver rendimiento: ' + (showPerf ? 'sí' : 'no'), 'Sensibilidad: ' + ['baja', 'media', 'alta'][Math.round((sens - 0.6) / 0.4)], 'Volver al menú']
            : state === 'muerto' && stateT > 1.2
              ? ['Otra vez esta ronda', 'Volver al menú']
              : state === 'final' && page >= ENDING.length
                ? ['Jugar otra vez', 'Volver al menú']
                : [];
        if (menuItems.length) {
            const up = actions.justPressed('up') || keys.justPressed('w') || joyStep < 0;
            const down = actions.justPressed('down') || keys.justPressed('s') || joyStep > 0;
            if (up) pauseSel = (pauseSel + menuItems.length - 1) % menuItems.length;
            if (down) pauseSel = (pauseSel + 1) % menuItems.length;
            if (up || down) sfx('blip');
            const pick = actions.justPressed('fire') || (keys.justPressed('Enter') && !actions.justPressed('pause'));
            const leftRight = actions.justPressed('left') ? -1 : actions.justPressed('right') ? 1 : 0;
            if (paused) {
                if (pauseSel === 1 && (pick || leftRight)) {
                    // automatic, then each level fixed
                    const opts = [-1, 0, 1, 2, 3, 4, 5, 6, EXP_Q];
                    const cur = adaptive.fixed ? adaptive.level + 1 : 0;
                    const next = opts[(cur + (leftRight || 1) + opts.length) % opts.length]!;
                    adaptive.fixed = next >= 0;
                    if (next >= 0) adaptive.force(next);
                    else if (adaptive.level > TOP_Q) adaptive.force(TOP_Q); // back to automatic from EXPERIMENTAL
                    sfx('blip');
                } else if (pauseSel === 2 && (pick || leftRight)) {
                    showPerf = !showPerf;
                    arcadeStore.set((s) => void (s.salcenizaPerf = showPerf ? 1 : 0));
                } else if (pauseSel === 3 && (pick || leftRight)) {
                    sens = sens >= 1.39 ? 0.6 : sens + 0.4;
                } else if (pick && pauseSel === 0) paused = false;
                else if (pick && pauseSel === 4) return toMenu();
                if (actions.justPressed('dash')) paused = false;
            } else if (pick) {
                if (pauseSel === 1) return toMenu();
                if (state === 'muerto') {
                    // the same round again, with a full life
                    for (const z of zs) z.on = false;
                    gp.n = sp.n = 0;
                    me.hp = 100;
                    me.shells = 2;
                    me.reload = 0;
                    me.x = 0;
                    me.z = 17;
                    me.yaw = 0;
                    me.pitch = -0.02;
                    startRound();
                } else return scene.restart('SalCeniza');
            }
        }

        // ---------- looking and moving
        const playing = !paused && (state === 'juego' || state === 'ronda' || state === 'respiro');
        if (playing && me.hp > 0) {
            let turnX = 0;
            let turnY = 0;
            // the mouse
            turnX += mouseDX * 0.0024 * sens;
            turnY += mouseDY * 0.0024 * sens;
            // a finger dragged on the screen (not the one on the stick)
            const fingers = pointer.touches();
            let finger = lookFinger === null ? undefined : fingers.find((f) => f.pointerId === lookFinger);
            if (!finger) {
                lookFinger = null;
                // on the screen, or (on its side) anywhere on the right half that is not a button
                const f = fingers.find(
                    (ff) => !sobreControl(ff.screenX, ff.screenY) && ((ff.screenX > SX && ff.screenX < SX + SW && ff.screenY > SY && ff.screenY < SY + SH) || (LANDSCAPE && ff.screenX > CANVAS_W / 2)),
                );
                if (f) {
                    lookFinger = f.pointerId;
                    lookLast = { x: f.screenX, y: f.screenY };
                }
            } else {
                turnX += (finger.screenX - lookLast.x) * 0.012 * sens;
                turnY += (finger.screenY - lookLast.y) * 0.012 * sens;
                lookLast = { x: finger.screenX, y: finger.screenY };
            }
            // keys and the d-pad turn too (on a phone the d-pad is for looking)
            const kl = keys.isDown('ArrowLeft') || (MOBILE && actions.isDown('left')) || keys.isDown('q') ? 1 : 0;
            const kr = keys.isDown('ArrowRight') || (MOBILE && actions.isDown('right')) || keys.isDown('e') ? 1 : 0;
            turnX += (kr - kl) * 2.4 * dt * sens;
            if (MOBILE) turnY += ((actions.isDown('down') ? 1 : 0) - (actions.isDown('up') ? 1 : 0)) * 1.6 * dt * sens;
            mouseDX = mouseDY = 0;
            // a little help aiming on a phone: the sight is drawn to a head near it
            if (MOBILE || AUTO) {
                let best = AUTO ? 0.9 : 0.09;
                let target: TZ | null = null;
                for (const z of zs) {
                    if (!z.on || z.state === 'melt' || z.y < -0.8) continue;
                    const dx = z.headX - me.x;
                    const dz = z.headZ - me.z;
                    const d = Math.hypot(dx, dz);
                    if (d > 22) continue;
                    const ang = Math.abs(wrapAngle(Math.atan2(-dx, -dz) - me.yaw));
                    if (ang < best && rayBoxes(me.x, me.y, me.z, dx / d, (z.headY - me.y) / d, dz / d, d) >= d - 0.3) {
                        best = ang;
                        target = z;
                    }
                }
                if (target) {
                    const dx = target.headX - me.x;
                    const dz = target.headZ - me.z;
                    const want = Math.atan2(-dx, -dz);
                    const wantP = Math.atan2(target.headY - 0.08 - me.y, Math.hypot(dx, dz));
                    const pull = AUTO ? 6 : turnX !== 0 || joystick.active ? 2.2 : 0.8;
                    me.yaw += wrapAngle(want - me.yaw) * Math.min(1, pull * dt);
                    me.pitch += (wantP - me.pitch) * Math.min(1, pull * dt);
                    if (AUTO && Math.abs(wrapAngle(want - me.yaw)) < 0.05 && Math.hypot(dx, dz) < 15) fire();
                }
                if (AUTO && !target) turnX += 0.9 * dt;
            }
            me.yaw -= turnX;
            me.pitch = clamp(me.pitch - turnY, -1.2, 1.2);
            me.swayX = clamp(me.swayX * 0.85 + turnX * 0.08, -0.03, 0.03);
            me.swayY = clamp(me.swayY * 0.85 - turnY * 0.08, -0.03, 0.03);

            // moving: WASD, or the stick (up the stick walks forward)
            let mf = 0;
            let ms = 0;
            if (keys.isDown('w') || keys.isDown('W') || (!MOBILE && keys.isDown('ArrowUp'))) mf += 1;
            if (keys.isDown('s') || keys.isDown('S') || (!MOBILE && keys.isDown('ArrowDown'))) mf -= 1;
            if (keys.isDown('a') || keys.isDown('A')) ms -= 1;
            if (keys.isDown('d') || keys.isDown('D')) ms += 1;
            if (joystick.active) {
                mf = -joystick.y;
                ms = joystick.x;
            }
            const len = Math.hypot(mf, ms);
            if (len > 1) {
                mf /= len;
                ms /= len;
            }
            const run = !MOBILE && keys.isDown('Shift') ? 1.5 : 1;
            const speed = 3.6 * run * (me.reload > 0 ? 0.8 : 1);
            const fwdX = -Math.sin(me.yaw);
            const fwdZ = -Math.cos(me.yaw);
            me.x += (fwdX * mf + Math.cos(me.yaw) * ms) * speed * dt;
            me.z += (fwdZ * mf - Math.sin(me.yaw) * ms) * speed * dt;
            collide(me, 0.38);
            const moving = Math.hypot(mf, ms);
            me.bob += moving * dt * 9 * run;
            me.step += moving * dt * 9 * run;
            if (me.step > Math.PI) {
                me.step -= Math.PI;
                sfx('step', 0.45);
            }

            // shooting and reloading
            if (actions.justPressed('fire') || (pointer.isLocked() && pointer.justPressed())) fire();
            if (actions.justPressed('dash') || keys.justPressed('r') || keys.justPressed('R')) startReload();
        }
        me.fireCd = Math.max(0, me.fireCd - dt);
        me.kick = Math.max(0, me.kick - dt * 6);
        me.flashT = Math.max(0, me.flashT - dt);
        if (me.reload > 0 && !paused) {
            me.reload -= dt;
            const p = 1 - me.reload / RELOAD;
            if (me.reloadStep === 0 && p > 0.12) {
                me.reloadStep = 1;
                sfx('open');
            }
            if (me.reloadStep === 1 && p > 0.45) {
                me.reloadStep = 2;
                sfx('insert');
            }
            if (me.reloadStep === 2 && p > 0.65) {
                me.reloadStep = 3;
                sfx('insert');
            }
            if (me.reload <= 0) {
                me.reload = 0;
                me.shells = 2;
                sfx('close');
            }
        }

        // ---------- the story and the rounds
        if (!paused) {
            if (state === 'historia') {
                const c = storyCam(stateT);
                me.x = c.x;
                me.z = c.z;
                me.y = c.y;
                me.yaw = c.yaw;
                me.pitch = c.pitch;
                pageT += dt;
                const go = actions.justPressed('fire') || keys.justPressed('Enter') || pointer.justPressed();
                if (go && pageT > 0.3) {
                    const full = Math.floor(pageT * 45) >= STORY[page]!.text.length;
                    if (!full) pageT = 99;
                    else {
                        page++;
                        pageT = 0;
                        sfx('blip');
                    }
                }
                if (actions.justPressed('pause') || page >= STORY.length) {
                    me.x = 0;
                    me.z = 17;
                    me.y = 1.62;
                    me.yaw = 0;
                    me.pitch = -0.02;
                    round = 0;
                    page = 0;
                    startRound();
                }
            } else if (state === 'ronda') {
                if (stateT > 2.6) {
                    state = 'juego';
                    stateT = 0;
                }
            } else if (state === 'juego') {
                stats.time += dt;
                const r = ROUNDS[round]!;
                spawnT -= dt;
                const alive = zs.filter((z) => z.on && z.state !== 'melt').length;
                if (toSpawn > 0 && spawnT <= 0 && alive < r.at + round) {
                    if (spawn()) toSpawn--;
                    spawnT = range(0.6, 1.6) - round * 0.1;
                }
                if (toSpawn === 0 && alive === 0) {
                    if (round >= ROUNDS.length - 1) {
                        state = 'amanecer';
                        stateT = 0;
                        sfx('bell', 1);
                        if (pointer.isLocked()) pointer.unlock();
                    } else {
                        state = 'respiro';
                        stateT = 0;
                        me.hp = Math.min(100, me.hp + 30);
                    }
                }
            } else if (state === 'respiro') {
                if (stateT > 4) {
                    round++;
                    startRound();
                }
            } else if (state === 'amanecer') {
                for (const z of zs) if (z.on && z.state !== 'melt') kill(z);
                if (stateT > 8) {
                    state = 'final';
                    stateT = 0;
                    page = 0;
                    pageT = 0;
                    if (stats.killed > record) {
                        record = stats.killed;
                        arcadeStore.set((s) => void (s.salceniza = record));
                    }
                    lastReport = monitor.recent();
                }
            } else if (state === 'final') {
                pageT += dt;
                if (page < ENDING.length && (actions.justPressed('fire') || keys.justPressed('Enter') || pointer.justPressed()) && pageT > 0.3) {
                    const full = Math.floor(pageT * 45) >= ENDING[page]!.text.length;
                    if (!full) pageT = 99;
                    else {
                        page++;
                        pageT = 0;
                        pauseSel = 0;
                    }
                }
            } else if (state === 'muerto') {
                deadT += dt;
            }
        }

        // ---------- zombies think and move
        if (!paused) {
            flowT -= dt;
            if (flowT <= 0) {
                flow();
                flowT = 0.25;
            }
            for (const z of zs) {
                if (!z.on || VITRINA) continue;
                z.t += dt;
                z.flash = Math.max(0, z.flash - dt * 6);
                z.stagger = Math.max(0, z.stagger - dt);
                const dx = me.x - z.x;
                const dz = me.z - z.z;
                const d = Math.hypot(dx, dz);
                if (z.state === 'rise') {
                    z.y = Math.min(0, -1.9 + (z.t / 1.6) * 1.9);
                    if (rnd() < dt * 12) emit(sp, z.x + range(-0.35, 0.35), 0.03, z.z + range(-0.35, 0.35), range(-0.6, 0.6), range(1, 2.5), range(-0.6, 0.6), range(0.4, 0.8), range(0.04, 0.08), 0.22, 0.17, 0.11, 9, 0.5);
                    z.yaw += wrapAngle(Math.atan2(dx, dz) - z.yaw) * Math.min(1, dt * 2);
                    if (z.t > 1.6) {
                        z.state = 'walk';
                        z.y = 0;
                    }
                } else if (z.state === 'melt') {
                    z.melt = Math.min(1, z.melt + dt / (z.kind === 2 ? 2.4 : 1.8));
                    // steam rising, embers of salt
                    if (rnd() < dt * 26 * q.particles) emit(gp, z.x + range(-0.3, 0.3) * z.scale, range(0.1, 1.4) * (1 - z.melt) * z.scale + 0.1, z.z + range(-0.3, 0.3) * z.scale, range(-0.2, 0.2), range(0.5, 1.3), range(-0.2, 0.2), range(0.7, 1.3), range(0.04, 0.08), 0.12, 0.3, 0.1, -0.3, 0.6, 0.18);
                    if (rnd() < dt * 18 * q.particles) emit(gp, z.x + range(-0.3, 0.3), range(0.2, 1.4) * (1 - z.melt), z.z + range(-0.3, 0.3), range(-0.6, 0.6), range(0.4, 1.6), range(-0.6, 0.6), range(0.3, 0.7), range(0.015, 0.03), 0.7, 1, 0.3, 1.5, 0.8);
                    if (rnd() < dt * 8 * q.particles) emit(sp, z.x + range(-0.25, 0.25), range(0.4, 1.2) * (1 - z.melt), z.z + range(-0.25, 0.25), range(-0.4, 0.4), range(-0.2, 0.5), range(-0.4, 0.4), range(0.5, 0.9), range(0.03, 0.07), 0.25, 0.32, 0.18, 9, 0.2);
                    const p = pud[z.puddle];
                    if (p) p.r = Math.max(p.r, p.target * Math.min(1, z.melt * 1.3));
                    if (z.melt >= 1) z.on = false;
                } else {
                    // to you, along the field round the graves (straight when it can see you)
                    let tx = dx;
                    let tz = dz;
                    if (d > 2.2) {
                        const c = cellOf(z.x, z.z);
                        const ci = c % N;
                        const cj = (c / N) | 0;
                        let bestD = dist[c]!;
                        let bx = 0;
                        let bz = 0;
                        for (let oj = -1; oj <= 1; oj++)
                            for (let oi = -1; oi <= 1; oi++) {
                                const ni = ci + oi;
                                const nj = cj + oj;
                                if ((!oi && !oj) || ni < 0 || nj < 0 || ni >= N || nj >= N) continue;
                                const nd = dist[nj * N + ni]!;
                                // no cutting a corner between two blocked squares
                                if (oi && oj && (blocked[cj * N + ni] || blocked[nj * N + ci])) continue;
                                if (nd < bestD) {
                                    bestD = nd;
                                    bx = -A + ni + 0.5 - z.x;
                                    bz = -A + nj + 0.5 - z.z;
                                }
                            }
                        if (bx || bz) {
                            tx = bx;
                            tz = bz;
                        }
                    }
                    const tl = Math.hypot(tx, tz) || 1;
                    z.dirX += (tx / tl - z.dirX) * Math.min(1, dt * 5);
                    z.dirZ += (tz / tl - z.dirZ) * Math.min(1, dt * 5);
                    const want = Math.atan2(dx, dz);
                    z.yaw += wrapAngle((d < 3 ? want : Math.atan2(z.dirX, z.dirZ)) - z.yaw) * Math.min(1, dt * 4);
                    if (z.state === 'walk') {
                        const sp2 = z.stagger > 0 ? 0.15 : z.speed;
                        if (d > 0.95 * z.scale) {
                            const l = Math.hypot(z.dirX, z.dirZ) || 1;
                            z.x += (z.dirX / l) * sp2 * dt;
                            z.z += (z.dirZ / l) * sp2 * dt;
                            z.phase += dt * sp2 * (z.kind === 1 ? 4.2 : 5);
                        } else {
                            z.state = 'attack';
                            z.t = 0;
                            z.cd = 0.45;
                        }
                    } else if (z.state === 'attack') {
                        z.cd -= dt;
                        if (d > 1.35 * z.scale) z.state = 'walk';
                        else if (z.cd <= 0 && me.hp > 0 && (state === 'juego' || state === 'respiro')) {
                            z.cd = z.kind === 1 ? 0.8 : 1.1;
                            const dmg = z.kind === 2 ? 22 : z.kind === 1 ? 8 : 12;
                            if (!GOD) me.hp -= dmg;
                            me.hurtT = 1;
                            me.roll = (rnd() < 0.5 ? -1 : 1) * 0.08;
                            sfx('bite', 1);
                            if (me.hp <= 0) {
                                me.hp = 0;
                                state = 'muerto';
                                stateT = 0;
                                deadT = 0;
                                pauseSel = 0;
                                if (pointer.isLocked()) pointer.unlock();
                            }
                        }
                    }
                    collide(z, 0.3 * z.scale);
                    // groans, louder when near
                    z.groanT -= dt;
                    if (z.groanT <= 0) {
                        z.groanT = range(3, 7);
                        if (d < 20) sfx(rnd() < 0.5 ? 'groan' : 'groan2', clamp(1.1 - d / 18, 0.08, 1), clamp((dx * Math.cos(me.yaw) - dz * Math.sin(me.yaw)) / -Math.max(1, d), -1, 1) * 0.7);
                    }
                }
            }
            // they keep apart from each other
            for (let i = 0; i < MAXZ; i++) {
                const a = zs[i]!;
                if (!a.on || a.state === 'melt' || a.state === 'rise') continue;
                for (let j = i + 1; j < MAXZ; j++) {
                    const b = zs[j]!;
                    if (!b.on || b.state === 'melt' || b.state === 'rise') continue;
                    const dx = b.x - a.x;
                    const dz = b.z - a.z;
                    const r = 0.62 * (a.scale + b.scale) * 0.5;
                    const d2 = dx * dx + dz * dz;
                    if (d2 < r * r && d2 > 1e-6) {
                        const d = Math.sqrt(d2);
                        const push = (r - d) * 0.5;
                        a.x -= (dx / d) * push;
                        a.z -= (dz / d) * push;
                        b.x += (dx / d) * push;
                        b.z += (dz / d) * push;
                    }
                }
                // and from you
                const dx = a.x - me.x;
                const dz = a.z - me.z;
                const d = Math.hypot(dx, dz);
                const r = 0.75 * a.scale;
                if (d < r && d > 1e-4) {
                    a.x = me.x + (dx / d) * r;
                    a.z = me.z + (dz / d) * r;
                }
            }
        }

        // ---------- the camera
        me.hurtT = Math.max(0, me.hurtT - dt * 1.6);
        me.roll *= Math.max(0, 1 - dt * 5);
        if (state === 'muerto') {
            // you fall
            const k = clamp(deadT / 1.2, 0, 1);
            cam.transform.y = me.y - k * 1.25;
            cam.transform.rotation = k * 0.9;
            me.pitch += (0.25 - me.pitch) * dt * 2;
        } else {
            cam.transform.y = state === 'historia' ? me.y : me.y + Math.abs(Math.cos(me.bob)) * 0.035;
            cam.transform.rotation = me.roll + Math.sin(me.bob) * 0.004;
        }
        cam.transform.x = me.x + (state === 'historia' ? 0 : Math.sin(me.bob) * 0.02 * Math.cos(me.yaw));
        cam.transform.z = me.z;
        cam.transform.rotationY = me.yaw;
        cam.transform.rotationX = me.pitch + me.kick * 0.05;
        placeGun(dt);
        if (warmFrames <= WARM) warmUp();
        const showGun = warmFrames <= WARM || (state !== 'historia' && state !== 'muerto' && !(state === 'final' && stateT > 1));
        for (const part of gunParts) part.visible = showGun;
        if (!showGun) gun.flash.visible = false;
        for (const k of (QUERY.get('ocultar') ?? '').split(',')) if (k in gun) gun[k as keyof typeof gun].visible = false;

        // ---------- the world moves: lamps flicker, candles, the bell, the dawn
        for (const l of lamps) if (l.light.intensity > 0) l.light.intensity = Math.max(0.001, l.base * (0.82 + 0.18 * Math.sin(time * 13 + l.seed) * Math.sin(time * 7.3 + l.seed * 2)) * (1 - warm * 0.85));
        if (flameAt.length && warmFrames > WARM) {
            for (let i = 0; i < flameAt.length; i++) {
                const f = flameAt[i]!;
                const fl = 0.8 + 0.4 * Math.sin(time * 17 + f.s) * Math.sin(time * 11 + f.s * 3);
                place.x = f.x; place.y = f.y; place.z = f.z; place.rotationY = time + f.s; place.rotationX = 0; place.rotation = 0;
                place.scaleX = place.scaleZ = fl; place.scaleY = fl * 1.3; place.tint = '#ffb84d'; place.data = undefined;
                flames.set(i, place);
            }
            flames.count = flameAt.length;
        }
        bell.transform.rotation = Math.sin(time * 2.2) * (state === 'amanecer' ? 0.35 : 0.03);
        warm += ((state === 'amanecer' || state === 'final' ? 1 : 0) - warm) * Math.min(1, dt * 0.3);
        if (warm > 0.001) {
            moon.color = getColor(lerpHex('#9fb6e0', '#ffcf9a', warm));
            moon.intensity = 0.75 + warm * 0.75;
            ambient.intensity = 0.55 + warm * 0.55;
            ambient.color = getColor(lerpHex('#41557a', '#9a8aa0', warm));
            fog.color = getColor(lerpHex(FOG, '#a8908a', warm));
            fog.near = 5 + warm * 10;
            torch.intensity = 1.7 * (1 - warm);
            if (hud.skyDawn) hud.skyDawn.tint = rgba(1, 1, 1, warm);
        }

        // ---------- the sky follows the camera
        const skyX = ((-cam.transform.rotationY / TAU) * SKY_W - SW / 2) % SKY_W;
        const skyY = SKY_HORIZON - SH / 2 - Math.tan(clamp(cam.transform.rotationX, -1.3, 1.3)) * FOCAL;
        for (const s of [hud.sky, hud.skyDawn]) {
            if (!s) continue;
            s.tileOffset = { x: skyX, y: clamp(skyY, 0, SKY_H - SH) };
        }

        // ---------- the air: ash falling round you
        for (let i = 0; i < ash.count; i++) {
            const a = ashP[i]!;
            a.y -= dt * 0.35;
            a.w += dt;
            a.x += Math.sin(a.w) * dt * 0.2;
            if (a.y < 0) a.y += 8;
            // keep it in a box round the camera
            const rx = ((a.x - me.x + 12) % 24 + 24) % 24 - 12;
            const rz = ((a.z - me.z + 12) % 24 + 24) % 24 - 12;
            // never right in front of the eye, where a flake would be a blot
            const near = rx * rx + rz * rz < 2.2 ? 0 : 1;
            place.x = me.x + rx; place.y = a.y; place.z = me.z + rz; place.rotationY = a.w; place.rotationX = a.w * 0.6; place.rotation = 0;
            place.scaleX = place.scaleY = place.scaleZ = a.s * near; place.data = undefined;
            tintBox.r = warm > 0.5 ? 0.47 : 0.43; tintBox.g = warm > 0.5 ? 0.43 : 0.55; tintBox.b = warm > 0.5 ? 0.39 : 0.47; tintBox.a = 0.45;
            place.tint = tintBox;
            ash.set(i, place);
        }

        // ---------- puddles evaporate slowly
        let pn = 0;
        for (const p of pud) {
            if (!p.on) continue;
            p.age += paused ? 0 : dt;
            const shrink = p.age > 14 ? Math.max(0, 1 - (p.age - 14) / 6) : 1;
            if (shrink <= 0) {
                p.on = false;
                continue;
            }
            place.x = p.x; place.y = 0.02 + pn * 0.0005; place.z = p.z; place.rotationY = p.rot; place.rotationX = 0; place.rotation = 0;
            place.scaleX = place.scaleZ = p.r * shrink; place.scaleY = 1; place.tint = '#ffffff'; dataBox[0] = Math.max(0.15, 1 - p.age / 10); dataBox[1] = Math.max(0.01, p.r * shrink); dataBox[2] = dataBox[3] = 0; place.data = dataBox;
            puddles.set(pn++, place);
        }
        if (warmFrames > WARM) {
            puddles.count = pn;
            drawZombies();
            drawParticles(gp, glowP, paused ? 0 : dt, true);
            drawParticles(sp, solidP, paused ? 0 : dt, false);
        }

        // ---------- the HUD
        const fade = state === 'historia' ? Math.max(0, 1 - stateT * 0.8) : state === 'muerto' ? clamp((deadT - 0.6) * 0.6, 0, 0.75) : 0;
        if (hud.fade) hud.fade.tint = rgba(0, 0, 0, fade);
        const inGame = state === 'juego' || state === 'ronda' || state === 'respiro';
        for (const s of [hud.cross, hud.heart, hud.bar, hud.barBack, ...(hud.shells ?? [])]) if (s) s.visible = inGame && !paused;
        if (hud.bar) hud.bar.width = Math.max(0, (me.hp / 100) * 60);
        if (hud.bar) hud.bar.tint = getColor(me.hp < 30 ? (Math.floor(time * 4) % 2 ? '#ff6b6b' : '#a01818') : '#e03131');
        hud.shells?.forEach((s, i) => (s.texture = i < me.shells ? T.shell : T.shellEmpty));
        hitMark = Math.max(0, hitMark - dt * 5);
        if (hud.hit) {
            hud.hit.tint = hitKill ? rgba(198 / 255, 1, 74 / 255, hitMark * 0.8) : rgba(1, 1, 1, hitMark * 0.6);
            hud.hit.transform.scaleX = hud.hit.transform.scaleY = 0.4 + (1 - Math.min(1, hitMark)) * 0.5;
        }
        if (hud.hurt) hud.hurt.tint = rgba(1, 1, 1, clamp(me.hurtT * 0.9 + (me.hp < 30 && inGame ? 0.25 + Math.sin(time * 5) * 0.12 : 0), 0, 1));
        if (me.hp < 30 && inGame && !paused) {
            heartT -= dt;
            if (heartT <= 0) {
                heartT = 0.9;
                sfx('heart', 0.8);
            }
        }
        const r = ROUNDS[Math.min(round, ROUNDS.length - 1)]!;
        const left = toSpawn + zs.filter((z) => z.on && z.state !== 'melt').length;
        setText(hud.topLeft, inGame ? `Ronda ${round + 1}/5  ·  ${r.hour}` : '');
        setText(hud.topRight, inGame && state === 'juego' ? `quedan ${left}` : '');
        setText(hud.hint, inGame && me.shells === 0 && me.reload <= 0 ? (MOBILE ? 'B: recargar' : 'R: recargar') : me.reload > 0 && inGame ? 'recargando…' : '');
        // banners
        let b1 = '';
        let b2 = '';
        let b3 = '';
        if (state === 'ronda') {
            b1 = `Ronda ${round + 1}`;
            b2 = `${r.hour}  ·  vienen ${r.count}`;
            b3 = r.big ? 'unos corren, y los gordos aguantan más sal' : r.runners ? 'y algunos corren' : '';
            if (round === 0) b3 = LANDSCAPE ? 'joystick: caminar · pulgar derecho: arrastrá para mirar · A: disparar · B: recargar' : MOBILE ? 'joystick: caminar · arrastrá en la pantalla para mirar · A: disparar · B: recargar' : pointer.isLocked() ? 'WASD: caminar · ratón: mirar · clic: disparar · R: recargar' : 'hacé clic para apuntar con el ratón';
        } else if (state === 'respiro') {
            b1 = 'Ronda superada';
            b2 = stateT > 1.5 ? `ya son las ${ROUNDS[round + 1]!.hour}` : '';
            b3 = stateT > 1.5 ? 'respirá... +30 de vida' : '';
        } else if (state === 'amanecer') {
            b1 = stateT > 2 ? 'Amanece' : '';
            b2 = stateT > 3 ? '5:00 a.m. · la luz los derrite' : '';
        } else if (state === 'muerto' && stateT > 0.8) {
            b1 = 'Te alcanzaron';
            b2 = `Ronda ${round + 1} · derretiste ${stats.killed}`;
        } else if (state === 'final' && page >= ENDING.length) {
            b1 = '¡Sobreviviste!';
            const acc = stats.shots ? Math.round((stats.hits / stats.shots) * 100) : 0;
            b2 = `derretidos ${stats.killed} · récord ${record}`;
            b3 = `tiros a la cabeza ${stats.heads} · puntería ${acc}%`;
        }
        if (VITRINA || paused) b1 = b2 = b3 = '';
        setText(hud.banner, b1);
        setText(hud.banner3, b3);
        setText(hud.banner2, b2);
        // the story's box
        const tale = state === 'historia' ? STORY : state === 'final' && page < ENDING.length ? ENDING : null;
        showBox(!!tale && !!tale[page]);
        if (tale && tale[page]) {
            const p = tale[page]!;
            setText(hud.who, p.who);
            setText(hud.say, p.text.slice(0, Math.floor(pageT * 45)));
            setText(hud.next, Math.floor(pageT * 45) >= p.text.length ? (Math.floor(time * 2) % 2 ? 'A >' : 'A  >') : '');
        }
        const titleOn = state === 'historia' && page === 0;
        if (hud.title) hud.title.visible = titleOn;
        if (hud.title2) hud.title2.visible = titleOn;
        if (hud.title3) hud.title3.visible = titleOn;
        // menus
        const menuOn = menuItems.length > 0;
        if (hud.menuBack) {
            hud.menuBack.visible = menuOn;
            hud.menuBack.height = 20 + menuItems.length * 14 + (paused ? 14 : 0);
            hud.menuBack.transform.y = SY + SH / 2 + (paused ? 0 : 30);
        }
        hud.menu?.forEach((m, i) => {
            const item = i === 0 && paused ? 'Pausa' : menuItems[i - (paused ? 1 : 0)];
            m.visible = menuOn && !!item;
            m.transform.y = SY + SH / 2 + (paused ? -48 + i * 14 : 30 - menuItems.length * 7 + 4 + i * 14);
            if (item) {
                const sel = i - (paused ? 1 : 0) === pauseSel && !(paused && i === 0);
                setText(m, sel ? '> ' + item + ' <' : item);
                m.tint = getColor(paused && i === 0 ? '#c6ff4a' : sel ? '#ffcf73' : '#e8e8dc');
            }
        });
        // the frame times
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
        void lastReport;
        void music;
        // the HUD's see-through pictures are drawn once too, faintly, while everything warms up
        if (warmFrames <= WARM) for (const sp2 of [hud.hit, hud.hurt, hud.skyDawn]) if (sp2) sp2.tint = rgba(1, 1, 1, 0.01);
        logicMs += (performance.now() - t0 - logicMs) * 0.05;
    });
    return createScene();
};

/** A colour with alpha, 0 to 1 each. */
const rgba = (r: number, g: number, b: number, a: number) => ({ r, g, b, a });

/** Blends two colours given as #rrggbb. */
const lerpHex = (a: string, b: string, t: number) => {
    const pa = parseInt(a.slice(1), 16);
    const pb = parseInt(b.slice(1), 16);
    const ch = (s: number) => Math.round(((pa >> s) & 255) + (((pb >> s) & 255) - ((pa >> s) & 255)) * t);
    return '#' + ((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1);
};

/** The w of a vec4 node (the composer names x, y and z; w by swizzle). */
function composerW4(v: ReturnType<typeof composerCarry>) {
    return composerSwizzle(v, 'w');
}
