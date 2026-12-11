// EL ÚLTIMO ASCENSOR: original to this console. 31 de diciembre, 11:59 p.m.: the clock on the roof
// of Torre Aurora, in Managua, jammed and time froze. Only Lía (the elevator operator's
// granddaughter) and Doña Polea (the oldest elevator in the tower, who talks) still move. They go up
// the 50 floors to wind the clock. Every floor is a short minigame (nine kinds, harder the higher you
// go); every tenth floor is a checkpoint. Items found on the way help, but the cabin only holds three:
// when a fourth turns up you choose what to leave behind.
import { createScene, createSprite, createText, getColor, useActions, useKeyboard, useScene, useSound, useUpdate } from 'nacatamalon';
import type { TColor, TSprite, TText, TTexture } from 'nacatamalon';
import { bloom, usePostProcess } from 'nacatamalon/effects';
import { createPixelTexture } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { MOBILE } from '../layout';
import { MENU_PAD, SCREEN_H, SCREEN_W } from '../screen';
import {
    ASC, CONFETTI, ITEMS, ROOMS, drawBit, drawBob, drawButton, drawClock, drawDecoy, drawDial, drawDoor, drawDrop, drawGear, drawGlow, drawHole, drawItem, drawLia, drawLife, drawNail,
    drawPolea, drawRoach, drawRoom, drawSlot, drawStuckDoor, drawSuitcase, drawTower,
} from '../arcade/ascensor-art';
import type { TItem, TLiaPose } from '../arcade/ascensor-art';
import { SFX, decay, sound, sweep } from '../arcade/synth';
import { ascensorStore } from '../arcade/ascensor-store';
import { useArcadeInput } from '../arcade/input';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';
import { composeSong } from '../music';
import type { TTheme } from '../music';

const ASCENSOR_THEME: TTheme = { root: 45, minor: true, tempo: 118, chords: [[0, 'm'], [5, 'm'], [10, 'M'], [3, 'M']], drums: 'groove', duty: 0.25 };

const W = SCREEN_W;
const H = SCREEN_H;
const TOP = -MENU_PAD;
const BOTTOM = 216 + MENU_PAD;
const HUD_H = 22;
/** Top of the play area, under the HUD. */
const PT = TOP + HUD_H + 4;
/** Where Lía's feet are. */
const FLOOR_Y = BOTTOM - 22;
const FLOORS = 50;
const LIVES = 3;
const MAX_LIVES = 5;
const SLOTS = 3;
const TAU = Math.PI * 2;
const A_KEY = MOBILE ? 'A' : 'Espacio';

// test params: ?juego=ascensor&piso=12 starts on that floor, &jugar skips the title and the story,
// &mini=pasillo always plays that minigame, &objetos=llave,dado starts with those items, &auto plays
// by itself, &dios never loses a life
const QUERY = new URLSearchParams(location.search);
const FIRST_FLOOR = Math.max(1, Math.min(FLOORS, Math.floor(Number(QUERY.get('piso')) || 1)));
const JUGAR = QUERY.has('jugar') || QUERY.has('piso');
const AUTO = QUERY.has('auto');
const DIOS = QUERY.has('dios');

type TMini = 'engranajes' | 'goteras' | 'botonera' | 'pendulo' | 'puerta' | 'pasillo' | 'cucarachas' | 'maletas' | 'relojes';
const MINIS: Record<TMini, { name: string; hint: string }> = {
    engranajes: { name: 'Engranajes', hint: '¡Atrapá los engranajes y esquivá los clavos!' },
    goteras: { name: 'Goteras', hint: '¡Esquivá las gotas hasta que se acabe el tiempo!' },
    botonera: { name: 'Botonera', hint: 'Mirá la secuencia de botones y repetila con la cruceta.' },
    pendulo: { name: 'Péndulo', hint: `Pulsá ${A_KEY} cuando el péndulo pase por lo verde.` },
    puerta: { name: 'Puerta trabada', hint: `¡Machacá ${A_KEY} para abrir la puerta!` },
    pasillo: { name: 'Pasillo', hint: 'Llegá a la puerta del laberinto antes de que se acabe el tiempo.' },
    cucarachas: { name: 'Cucarachas', hint: 'Pulsá hacia el hoyo donde salga la cucaracha.' },
    maletas: { name: 'Maletas', hint: `¡${A_KEY} para saltar las maletas que vienen rodando!` },
    relojes: { name: 'Relojes', hint: 'Contá los relojes. ¡Las tazas y los sombreros no cuentan!' },
};
const MINI_LIST = Object.keys(MINIS) as TMini[];
const FORCED = MINI_LIST.find((m) => m === QUERY.get('mini'));
const ITEM_LIST = Object.keys(ITEMS) as TItem[];
/** &objetos=llave,dado,lupa starts with those items. */
const START_ITEMS = (QUERY.get('objetos') ?? '').split(',').filter((i): i is TItem => ITEM_LIST.includes(i as TItem)).slice(0, 3);

const LINES = {
    win: ['¡Eso, Lía!', '¡Tuanis!', '¡Así se hace, chavala!', '¡Arriba, arriba!', '¡Pan comido!', '¡Qué viva!'],
    lose: ['¡Ay, no!', '¡Púchica!', 'Otra vez, mija.', '¡Ideay! Probemos de nuevo.', 'No pasa nada, respirá.'],
    ride: ['Agarrate del pasamanos...', 'Subiendo, subiendo...', 'Ya casi llegamos.', 'Mis poleas crujen, pero aguantan.', 'Este piso me da mala espina.'],
    item: ['¡Mirá lo que encontraste!', '¡Eso nos va a servir!', 'Guardalo bien.'],
    check: ['¡Piso de descanso! Si te cansás, seguimos desde aquí.', '¡Otros diez pisos! Ya no empezamos desde abajo.'],
};

const STORY: { who: 'narra' | 'polea' | 'lia'; text: string }[] = [
    { who: 'narra', text: '31 de diciembre, 11:59 de la noche. En la Torre Aurora de Managua todo el mundo esperaba el año nuevo con el vaso en alto...' },
    { who: 'narra', text: '...y el reloj del techo se trabó. El tiempo se congeló: la gente quieta, el confeti colgando en el aire, los cohetes abiertos en el cielo.' },
    { who: 'polea', text: '¡Ideay, Lía! Solo vos y yo nos movemos. Soy Doña Polea, el ascensor más viejo de la torre. Tu abuelo me cuidó cuarenta años.' },
    { who: 'polea', text: 'Hay que subir los cincuenta pisos y darle cuerda al reloj del techo. Cada piso tiene su maña: los tenés que pasar uno por uno.' },
    { who: 'polea', text: 'Y ojo: en mi cabina solo caben tres cositas. Lo que encontrés en el camino, escogé bien qué llevar. ¿Lista? ¡Arriba!' },
];
const ENDING: { who: 'narra' | 'polea' | 'lia'; text: string }[] = [
    { who: 'polea', text: '¡Piso cincuenta, el techo! Ahí está el reloj, Lía. Dale cuerda con todas tus fuerzas...' },
    { who: 'narra', text: 'Tic... tac... ¡Las doce! El confeti volvió a caer, los cohetes tronaron y la torre entera gritó: ¡Feliz año nuevo!' },
    { who: 'polea', text: 'Nadie supo lo que pasó esta noche. Pero vos y yo sí, chavala. ¡Feliz año, Lía!' },
];

const SOUNDS = {
    ding: () =>
        sound(
            { len: 0.6, freq: () => 1046, wave: 'sine', env: decay(1.3), vol: 0.24 },
            { len: 0.9, freq: (t) => (t < 0.18 ? 0 : 784), wave: 'sine', env: (t) => (t < 0.18 ? 0 : Math.pow(1 - t, 1.1)), vol: 0.24 },
        ),
    door: () => sound({ len: 0.45, noise: () => 1, noiseTone: (t) => 0.06 + Math.sin(t * Math.PI) * 0.12, env: (t) => Math.sin(t * Math.PI), vol: 0.35 }),
    hum: () => sound({ len: 1.0, freq: (t) => 70 + t * 30, wave: 'saw', env: (t) => Math.sin(t * Math.PI) * 0.8, vol: 0.12 }, { len: 1.0, noise: () => 1, noiseTone: () => 0.05, env: (t) => Math.sin(t * Math.PI), vol: 0.15 }),
    blip: () => sound({ len: 0.05, freq: () => 880, duty: 0.25, env: decay(2), vol: 0.12 }),
    good: () => sound({ len: 0.18, freq: sweep(660, 1320, 0.5), duty: 0.25, env: decay(1.2), vol: 0.16 }),
    bad: () => sound({ len: 0.3, freq: sweep(300, 110), wave: 'saw', env: decay(1), vol: 0.2 }),
    catch: () => sound({ len: 0.12, freq: sweep(900, 1500), duty: 0.25, env: decay(1.5), vol: 0.15 }),
    clank: () => sound({ len: 0.16, freq: () => 220, wave: 'square', duty: 0.125, env: decay(3), vol: 0.14 }, { len: 0.1, noise: () => 1, noiseTone: () => 0.8, env: decay(3), vol: 0.2 }),
    splat: () => sound({ len: 0.14, noise: () => 1, noiseTone: (t) => 0.4 - t * 0.3, env: decay(1.6), vol: 0.35 }),
    pry: () => sound({ len: 0.07, freq: (t) => 160 + Math.sin(t * 60) * 40, duty: 0.25, env: decay(2), vol: 0.12 }),
    tick: () => sound({ len: 0.04, freq: () => 1600, duty: 0.25, env: decay(3), vol: 0.1 }),
    cohete: () => sound({ len: 0.5, noise: () => 1, noiseTone: (t) => 0.3 - t * 0.25, env: (t) => (t < 0.02 ? t / 0.02 : Math.pow(1 - t, 2)), vol: 0.16 }),
    jump: SFX.jump,
    powerup: SFX.powerup,
    clear: SFX.clear,
    over: SFX.death,
};

type TState = 'title' | 'story' | 'elevador' | 'subiendo' | 'abriendo' | 'intro' | 'juego' | 'resultado' | 'elegir' | 'cerrando' | 'over' | 'final';
type TObj = { s: TSprite; on: boolean; x: number; y: number; vx: number; vy: number; k: number; t: number };
type TPart = { s: TSprite; on: boolean; x: number; y: number; vx: number; vy: number; g: number; life: number; max: number; spin: number };
type TIo = { l: boolean; r: boolean; u: boolean; d: boolean; pl: boolean; pr: boolean; pu: boolean; pd: boolean; a: boolean; b: boolean };

export const Ascensor = () => {
    usePostProcess(bloom({ threshold: 0.85, intensity: 0.5, radius: 5 }));
    useScreenLook();
    useScreenOffset(MENU_PAD);
    const actions = useActions();
    const keys = useKeyboard();
    const scene = useScene();
    const input = useArcadeInput();
    useBackgroundMusic(composeSong(ASCENSOR_THEME, 50));
    const snd = Object.fromEntries(Object.entries(SOUNDS).map(([k, f]) => [k, useSound(f(), { volume: 0.9 })])) as Record<keyof typeof SOUNDS, ReturnType<typeof useSound>>;
    const sfx = (name: keyof typeof SOUNDS) => snd[name].play();

    // ---------- textures (all made here: they can't be made from an update) ----------
    const tx = (p: TPixels, key: string) => createPixelTexture(p, { key: 'asc-' + key });
    const POSES: TLiaPose[] = ['stand', 'walk', 'jump', 'win'];
    const tex = {
        rooms: ROOMS.map((r, i) => tx(drawRoom(W, H, r, i), 'room' + i)),
        tower: tx(drawTower(W, H), 'tower'),
        doorL: tx(drawDoor(W / 2, H, false), 'doorL'),
        doorR: tx(drawDoor(W / 2, H, true), 'doorR'),
        dial: tx(drawDial(), 'dial'),
        lia: Object.fromEntries(POSES.map((k) => [k, tx(drawLia(k), 'lia-' + k)])) as Record<TLiaPose, TTexture>,
        polea: [0, 1].map((i) => tx(drawPolea(i), 'polea' + i)),
        gear: tx(drawGear(7), 'gear'),
        nail: tx(drawNail(), 'nail'),
        drop: tx(drawDrop(), 'drop'),
        suitcase: [0, 1, 2, 3].map((i) => tx(drawSuitcase(i), 'case' + i)),
        roach: [0, 1].map((i) => tx(drawRoach(i), 'roach' + i)),
        hole: tx(drawHole(), 'hole'),
        clock: tx(drawClock(), 'clock'),
        decoy: [0, 1, 2].map((i) => tx(drawDecoy(i), 'decoy' + i)),
        bob: tx(drawBob(), 'bob'),
        button: [0, 1, 2, 3].map((d) => [tx(drawButton(d, false), 'btn' + d), tx(drawButton(d, true), 'btnlit' + d)] as const),
        stuck: tx(drawStuckDoor(70, 120), 'stuck'),
        items: Object.fromEntries(ITEM_LIST.map((k) => [k, tx(drawItem(k), 'item-' + k)])) as Record<TItem, TTexture>,
        life: [tx(drawLife(false), 'life0'), tx(drawLife(true), 'life1')],
        slot: [tx(drawSlot(false), 'slot0'), tx(drawSlot(true), 'slot1')],
        glow: tx(drawGlow(12), 'glow'),
        bit: tx(drawBit(2, 2), 'bit'),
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

    // ---------- the room behind the doors ----------
    const room = createSprite({ texture: tex.rooms[0]!, anchor: { x: 0, y: 0 }, transform: { y: TOP }, zIndex: -50 });
    const lia = createSprite({ texture: tex.lia.stand, anchor: { x: 0.5, y: 1 }, transform: { x: W / 2, y: FLOOR_Y, scaleX: 2, scaleY: 2 }, zIndex: 10, visible: false });

    // generic pieces every minigame borrows
    const objs: TObj[] = Array.from({ length: 70 }, () => ({ s: createSprite({ texture: tex.gear, zIndex: 8, visible: false }), on: false, x: 0, y: 0, vx: 0, vy: 0, k: 0, t: 0 }));
    const spawn = (texture: TTexture, x: number, y: number, k = 0, z = 8) => {
        const o = objs.find((q) => !q.on);
        if (!o) return null;
        Object.assign(o, { on: true, x, y, vx: 0, vy: 0, k, t: 0 });
        o.s.texture = texture;
        o.s.zIndex = z;
        o.s.visible = true;
        o.s.transform.rotation = 0;
        o.s.transform.scaleX = o.s.transform.scaleY = 1;
        tint(o.s, '#ffffff');
        o.s.transform.x = x;
        o.s.transform.y = y;
        return o;
    };
    const kill = (o: TObj) => {
        o.on = false;
        o.s.visible = false;
    };
    // the maze's walls
    const walls = Array.from({ length: 360 }, () => createSprite({ width: 2, height: 2, anchor: { x: 0, y: 0 }, tint: '#3a2418', zIndex: 6, visible: false }));
    const mazeFloor = createSprite({ width: 10, height: 10, anchor: { x: 0, y: 0 }, tint: 'rgba(255,241,220,0.88)', zIndex: 4, visible: false });
    const exitGlow = createSprite({ texture: tex.glow, blend: 'additive', tint: 'rgba(255,224,138,0.8)', zIndex: 5, visible: false });
    const exitDoor = createSprite({ width: 10, height: 10, tint: ASC.brass, zIndex: 6, visible: false });
    // the elevator panel
    const buttons = [0, 1, 2, 3].map((d) => createSprite({ texture: tex.button[d]![0], transform: { scaleX: 1.6, scaleY: 1.6 }, zIndex: 8, visible: false }));
    const panelBack = createSprite({ width: 150, height: 150, tint: '#5a3a10', zIndex: 7, visible: false });
    const panelFace = createSprite({ width: 144, height: 144, tint: '#c8962e', zIndex: 7, visible: false });
    // the pendulum
    const rod = createSprite({ width: 3, height: 10, anchor: { x: 0.5, y: 0 }, tint: '#c8962e', zIndex: 8, visible: false });
    const bob = createSprite({ texture: tex.bob, transform: { scaleX: 1.4, scaleY: 1.4 }, zIndex: 9, visible: false });
    const pivotDot = createSprite({ width: 8, height: 8, tint: '#5a3a10', zIndex: 9, visible: false });
    const zoneDots = Array.from({ length: 9 }, () => createSprite({ texture: tex.glow, blend: 'additive', tint: 'rgba(69,224,160,0.9)', transform: { scaleX: 0.5, scaleY: 0.5 }, zIndex: 7, visible: false }));
    const arcDots = Array.from({ length: 25 }, () => createSprite({ width: 2, height: 2, tint: 'rgba(255,241,220,0.35)', zIndex: 6, visible: false }));
    // the stuck door
    const stuckL = createSprite({ texture: tex.stuck, anchor: { x: 1, y: 1 }, zIndex: 6, visible: false });
    const stuckR = createSprite({ texture: tex.stuck, anchor: { x: 0, y: 1 }, transform: { scaleX: -1 }, zIndex: 6, visible: false });
    const stuckGap = createSprite({ width: 2, height: 120, anchor: { x: 0.5, y: 1 }, tint: '#fff2b0', zIndex: 5, visible: false });
    const progBack = createSprite({ width: 160, height: 8, anchor: { x: 0, y: 0 }, tint: ASC.ink, zIndex: 20, visible: false });
    const progFill = createSprite({ width: 156, height: 4, anchor: { x: 0, y: 0 }, tint: ASC.mint, zIndex: 21, visible: false });
    // the holes
    const HOLES = [
        { x: W / 2, y: PT + 26 },
        { x: W / 2 + 120, y: (PT + FLOOR_Y) / 2 },
        { x: W / 2, y: FLOOR_Y - 10 },
        { x: W / 2 - 120, y: (PT + FLOOR_Y) / 2 },
    ];
    const holes = HOLES.map((h) => createSprite({ texture: tex.hole, transform: { x: h.x, y: h.y + 4, scaleX: 1.4, scaleY: 1.4 }, zIndex: 6, visible: false }));
    const holeArrows = HOLES.map((h, i) => createText({ text: ['▲', '▶', '▼', '◀'][i]!, anchor: { x: 0.5, y: 0.5 }, transform: { x: h.x + [0, 30, 0, -30][i]!, y: h.y + [-2, 4, 14, 4][i]! + (i === 0 ? -18 : 0) }, tint: '#fff1dc', zIndex: 7, visible: false }));
    const roach = createSprite({ texture: tex.roach[0]!, transform: { scaleX: 2, scaleY: 2 }, zIndex: 9, visible: false });
    // the counting floor's answer
    const countBig = createText({ text: '', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: 120 }, tint: ASC.gold, zIndex: 30, visible: false });
    const countHint = createText({ text: '', anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: 150 }, tint: ASC.cream, zIndex: 30, font: 'nacatamalon:thin', visible: false });
    const countBack = createSprite({ width: 220, height: 80, transform: { x: W / 2, y: 128 }, tint: 'rgba(16,8,28,0.85)', zIndex: 29, visible: false });
    const goalText = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: PT + 2 }, tint: '#ffffff', zIndex: 30, visible: false });

    // ---------- effects ----------
    const parts: TPart[] = Array.from({ length: 160 }, () => ({ s: createSprite({ texture: tex.bit, zIndex: 40, visible: false }), on: false, x: 0, y: 0, vx: 0, vy: 0, g: 0, life: 0, max: 1, spin: 0 }));
    const part = (x: number, y: number, vx: number, vy: number, o: { g?: number; life?: number; color?: string; add?: boolean; z?: number; scale?: number; texture?: TTexture } = {}) => {
        const p = parts.find((q) => !q.on);
        if (!p) return;
        Object.assign(p, { on: true, x, y, vx, vy, g: o.g ?? 0, life: o.life ?? 0.8, max: o.life ?? 0.8, spin: rnd(-8, 8) });
        p.s.texture = o.texture ?? tex.bit;
        p.s.blend = o.add ? 'additive' : 'alpha';
        p.s.zIndex = o.z ?? 40;
        p.s.transform.scaleX = p.s.transform.scaleY = o.scale ?? 1;
        p.s.visible = true;
        tint(p.s, o.color ?? '#ffffff');
    };
    const burst = (x: number, y: number, color: string, n = 12) => {
        for (let i = 0; i < n; i++) part(x, y, rnd(-90, 90), rnd(-120, -20), { g: 260, life: rnd(0.4, 0.8), color });
    };
    const confetti = () => {
        for (let i = 0; i < 60; i++) part(rnd(0, W), TOP - 4, rnd(-20, 20), rnd(30, 90), { g: 30, life: rnd(2, 3.4), color: pick(CONFETTI), z: 160 });
    };
    const firework = () => {
        const x = rnd(40, W - 40);
        const y = rnd(TOP + 20, 90);
        const c = pick(CONFETTI);
        for (let i = 0; i < 28; i++) {
            const a = (i / 28) * TAU;
            const v = rnd(50, 75);
            part(x, y, Math.cos(a) * v, Math.sin(a) * v, { g: 30, life: rnd(0.9, 1.4), add: true, color: c, z: 160 });
        }
        part(x, y, 0, 0, { life: 0.3, add: true, color: c, z: 160, scale: 2, texture: tex.glow });
        sfx('cohete');
    };
    let shake = 0;

    // ---------- HUD ----------
    const hudBack = createSprite({ width: W, height: HUD_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(16,8,28,0.8)', zIndex: 125 });
    const floorBox = createSprite({ width: 66, height: 16, anchor: { x: 0, y: 0 }, transform: { x: 3, y: TOP + 3 }, tint: ASC.brassDark, zIndex: 126 });
    const floorText = createText({ text: 'PISO 1', anchor: { x: 0.5, y: 0 }, transform: { x: 36, y: TOP + 7 }, tint: ASC.brassLight, zIndex: 127 });
    const lives = Array.from({ length: MAX_LIVES }, (_, i) => createSprite({ texture: tex.life[1]!, anchor: { x: 0, y: 0 }, transform: { x: 74 + i * 10, y: TOP + 7 }, zIndex: 127 }));
    const timeBack = createSprite({ width: 124, height: 8, anchor: { x: 0, y: 0 }, transform: { x: W / 2 - 62, y: TOP + 7 }, tint: ASC.ink, zIndex: 126 });
    const timeFill = createSprite({ width: 120, height: 4, anchor: { x: 0, y: 0 }, transform: { x: W / 2 - 60, y: TOP + 9 }, tint: ASC.gold, zIndex: 127 });
    const miniName = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: TOP + 7 }, tint: ASC.cream, zIndex: 52, font: 'nacatamalon:thin' });
    const hudItems = Array.from({ length: SLOTS }, (_, i) => createSprite({ texture: tex.items.llave, transform: { x: W - 14 - (SLOTS - 1 - i) * 20, y: TOP + 11 }, zIndex: 127 }));
    const hudSlots = Array.from({ length: SLOTS }, (_, i) => createSprite({ width: 18, height: 18, transform: { x: W - 14 - (SLOTS - 1 - i) * 20, y: TOP + 11 }, tint: 'rgba(255,255,255,0.08)', zIndex: 126 }));
    const armedText = createText({ text: '', anchor: { x: 1, y: 0 }, transform: { x: W - 72, y: TOP + 7 }, tint: ASC.mint, zIndex: 52, font: 'nacatamalon:thin' });
    const hudBits: (TSprite | TText)[] = [hudBack, floorBox, floorText, timeBack, timeFill, miniName, armedText, ...lives, ...hudItems, ...hudSlots];

    // ---------- the doors, and what is shown on them in the cabin ----------
    const doorL = createSprite({ texture: tex.doorL, anchor: { x: 0, y: 0 }, transform: { x: 0, y: TOP }, zIndex: 100 });
    const doorR = createSprite({ texture: tex.doorR, anchor: { x: 0, y: 0 }, transform: { x: W / 2, y: TOP }, zIndex: 100 });
    const dial = createSprite({ texture: tex.dial, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: TOP + 24 }, zIndex: 110 });
    const needle = createSprite({ width: 2, height: 30, anchor: { x: 0.5, y: 1 }, transform: { x: W / 2, y: TOP + 70 }, tint: ASC.red, zIndex: 111 });
    const cabBack = createSprite({ width: 300, height: 118, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 80 }, tint: 'rgba(20,12,30,0.86)', zIndex: 110 });
    const cabNext = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 87 }, tint: ASC.gold, zIndex: 112 });
    const cabHint = createText({ text: '', style: { maxWidth: 286, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 100 }, tint: ASC.cream, zIndex: 112, font: 'nacatamalon:thin' });
    const cabSlots = Array.from({ length: SLOTS }, (_, i) => createSprite({ texture: tex.slot[0]!, transform: { x: W / 2 + (i - 1) * 34, y: 134 }, zIndex: 111 }));
    const cabItems = Array.from({ length: SLOTS }, (_, i) => createSprite({ texture: tex.items.llave, transform: { x: W / 2 + (i - 1) * 34, y: 134 }, zIndex: 112 }));
    const cabItemName = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 151 }, tint: '#ffffff', zIndex: 112 });
    const cabItemInfo = createText({ text: '', style: { maxWidth: 286, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 163 }, tint: '#c8b8e8', zIndex: 112, font: 'nacatamalon:thin' });
    const cabPrompt = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 184 }, tint: '#ffffff', zIndex: 112, font: 'nacatamalon:thin' });
    const cabBits: (TSprite | TText)[] = [dial, needle, cabBack, cabNext, cabHint, cabItemName, cabItemInfo, cabPrompt, ...cabSlots, ...cabItems];
    // Doña Polea talking, bottom left
    const poleaFace = createSprite({ texture: tex.polea[0]!, anchor: { x: 0, y: 1 }, transform: { x: 4, y: BOTTOM - 4 }, zIndex: 120, visible: false });
    const bubbleBox = createSprite({ width: 10, height: 14, anchor: { x: 0, y: 1 }, transform: { x: 42, y: BOTTOM - 14 }, tint: ASC.cream, zIndex: 120, visible: false });
    const bubbleText = createText({ text: '', anchor: { x: 0, y: 0.5 }, transform: { x: 46, y: BOTTOM - 21 }, tint: ASC.ink, zIndex: 121, font: 'nacatamalon:thin', visible: false });
    let sayT = 0;
    const say = (text: string, time = 2) => {
        sayT = time;
        bubbleText.text = text;
    };

    // ---------- overlays ----------
    const banner = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: 70 }, tint: '#ffffff', zIndex: 140, visible: false });
    const bannerShadow = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2 + 2, y: 72 }, tint: ASC.ink, zIndex: 139, visible: false });
    const banner2 = createText({ text: '', style: { maxWidth: 330, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 86 }, tint: ASC.cream, zIndex: 140, visible: false });
    const bannerBack = createSprite({ width: W, height: 50, transform: { x: W / 2, y: 84 }, tint: 'rgba(16,8,28,0.75)', zIndex: 138, visible: false });
    let bannerT = 0;
    const showBanner = (a: string, b: string, color: string, time = 1.4) => {
        banner.text = bannerShadow.text = a;
        banner2.text = b;
        tint(banner, color);
        bannerT = time;
    };

    const shade = createSprite({ width: W, height: H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(16,8,28,0.6)', zIndex: 150, visible: false });
    const titleBg = createSprite({ texture: tex.tower, anchor: { x: 0, y: 0 }, transform: { y: TOP }, zIndex: 145, visible: false });
    const big = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 30 }, tint: ASC.gold, zIndex: 154 });
    const sub = createText({ text: '', style: { maxWidth: 330, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 58 }, tint: ASC.cream, zIndex: 154, font: 'nacatamalon:thin' });
    const prompt2 = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 198 }, tint: '#c8b8e8', zIndex: 154, font: 'nacatamalon:thin' });
    const menuLines = Array.from({ length: 5 }, (_, i) => createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 120 + i * 15 }, tint: '#ffffff', zIndex: 154, visible: false }));
    const titleSmall = createText({ text: 'e l  ú l t i m o', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 92 }, tint: ASC.cream, zIndex: 156 });
    const titleShadow = createText({ text: 'ASCENSOR', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 + 2, y: 112 }, tint: '#5a2a10', zIndex: 155 });
    const titleText = createText({ text: 'ASCENSOR', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 110 }, tint: ASC.gold, zIndex: 156 });
    const titleBits = [titleSmall, titleShadow, titleText];
    // the choice of what to leave behind
    const pickBack = createSprite({ width: 320, height: 130, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 44 }, tint: 'rgba(20,12,30,0.94)', zIndex: 150, visible: false });
    const pickNew = createSprite({ texture: tex.items.llave, transform: { x: W / 2, y: 82, scaleX: 2, scaleY: 2 }, zIndex: 152, visible: false });
    const pickSlots = Array.from({ length: SLOTS + 1 }, (_, i) => createSprite({ texture: tex.slot[0]!, transform: { x: W / 2 + (i - 1.5) * 40, y: 134 }, zIndex: 151, visible: false }));
    const pickItems = Array.from({ length: SLOTS + 1 }, (_, i) => createSprite({ texture: tex.items.llave, transform: { x: W / 2 + (i - 1.5) * 40, y: 134 }, zIndex: 152, visible: false }));
    const pickBits: (TSprite | TText)[] = [pickBack, pickNew, ...pickSlots, ...pickItems];

    // the story box
    const storyY = BOTTOM - 74;
    const storyBox = createSprite({ width: W - 16, height: 64, anchor: { x: 0, y: 0 }, transform: { x: 8, y: storyY }, tint: 'rgba(26,16,36,0.94)', zIndex: 160, visible: false });
    const storyEdge = createSprite({ width: W - 16, height: 2, anchor: { x: 0, y: 0 }, transform: { x: 8, y: storyY }, tint: ASC.brass, zIndex: 161, visible: false });
    const storyFace = createSprite({ texture: tex.polea[0]!, transform: { x: 34, y: storyY - 22, scaleX: 1.4, scaleY: 1.4 }, zIndex: 161, visible: false });
    const storyWho = createText({ text: '', transform: { x: 62, y: storyY - 12 }, tint: ASC.gold, zIndex: 161, visible: false });
    const storySays = createText({ text: '', style: { maxWidth: W - 40 }, transform: { x: 18, y: storyY + 10 }, tint: ASC.cream, zIndex: 161, font: 'nacatamalon:thin', visible: false });
    const storyMore = createText({ text: '▼', transform: { x: W - 22, y: storyY + 50 }, tint: ASC.mint, zIndex: 161, font: 'nacatamalon:thin', visible: false });
    const storyBits = [storyBox, storyEdge, storyFace, storyWho, storySays, storyMore];

    // ---------- the game ----------
    const store = ascensorStore.state;
    let state: TState = 'title';
    let stateTime = 0;
    let t = 0;
    let paused = false;
    let pauseSel = 0;
    let titleSel = 0;
    let panel = 0;
    let typed = 0;
    let story = STORY;

    let floor = FIRST_FLOOR;
    let shownFloor = FIRST_FLOOR;
    let life = LIVES;
    let items: TItem[] = [];
    let slot = 0;
    let armed = { arena: false, paraguas: false, lupa: false };
    let mini: TMini = 'puerta';
    const recent: TMini[] = [];
    let won = false;
    let newItem: TItem | null = null;
    let pickSel = 0;
    let fwT = 0;
    let liaPose: TLiaPose = 'stand';

    const io: TIo = { l: false, r: false, u: false, d: false, pl: false, pr: false, pu: false, pd: false, a: false, b: false };

    // the minigame's own state (each one uses what it needs)
    const mg = {
        timeLeft: 0, timeMax: 1, survive: false, d: 0,
        need: 0, got: 0, miss: 0, missMax: 0, spawnT: 0, x: W / 2, vx: 0, y: FLOOR_Y, vy: 0, air: false,
        seq: [] as number[], step: 0, showing: true, lit: -1, litT: 0,
        ang: 0, amp: 1, w: 2, zone: 0, zoneW: 0.2, phase: 0, rodLen: 100, px: W / 2, py: PT + 6,
        prog: 0,
        cols: 0, rows: 0, cs: 0, ox: 0, oy: 0, cx: 0, cy: 0, wall: [] as number[], path: [] as number[], moveT: 0,
        hole: -1, holeT: 0, gap: 0, window: 1,
        count: 0, guess: 5, looking: true,
        botT: 0,
    };

    const difficulty = () => clamp((floor - 1) / (FLOORS - 1) - (armed.lupa ? 0.35 : 0), 0, 1);
    const timeScale = () => (armed.arena ? 0.62 : 1);

    // ---------- choosing the next floor's minigame ----------
    const pickMini = (not?: TMini): TMini => {
        if (FORCED) return FORCED;
        if (floor === FLOORS) return 'pendulo';
        if (floor === 1 && !not) return 'puerta';
        const pool = MINI_LIST.filter((m) => m !== not && !recent.slice(-4).includes(m));
        return pick(pool.length ? pool : MINI_LIST.filter((m) => m !== not));
    };

    const hideMini = () => {
        objs.forEach(kill);
        walls.forEach((s) => (s.visible = false));
        for (const s of [mazeFloor, exitGlow, exitDoor, panelBack, panelFace, rod, bob, pivotDot, stuckL, stuckR, stuckGap, progBack, progFill, roach, countBig, countHint, countBack, goalText, ...buttons, ...zoneDots, ...arcDots, ...holes, ...holeArrows]) s.visible = false;
        lia.visible = false;
        lia.transform.rotation = 0;
        lia.transform.scaleX = lia.transform.scaleY = 2;
    };

    // ---------- the minigames: start ----------
    const startMini = () => {
        hideMini();
        const d = (mg.d = difficulty());
        mg.miss = 0;
        mg.got = 0;
        mg.survive = false;
        mg.botT = 0;
        room.texture = tex.rooms[floor % tex.rooms.length]!;
        goalText.visible = true;
        goalText.text = '';
        if (mini === 'engranajes' || mini === 'goteras') {
            lia.visible = true;
            mg.x = W / 2;
            mg.need = mini === 'engranajes' ? 4 + Math.round(d * 4) : 0;
            mg.survive = mini === 'goteras';
            mg.timeMax = mini === 'engranajes' ? 10 : 7;
            mg.spawnT = 0.4;
        } else if (mini === 'botonera') {
            panelBack.visible = panelFace.visible = true;
            const cy = (PT + FLOOR_Y) / 2 + 6;
            panelBack.transform.x = panelFace.transform.x = W / 2;
            panelBack.transform.y = panelFace.transform.y = cy;
            buttons.forEach((b, i) => {
                b.visible = true;
                b.texture = tex.button[i]![0];
                b.transform.x = W / 2 + [0, 44, 0, -44][i]!;
                b.transform.y = cy + [-44, 0, 44, 0][i]!;
            });
            mg.seq = Array.from({ length: 3 + Math.round(d * 4) }, () => Math.floor(Math.random() * 4));
            mg.step = 0;
            mg.showing = true;
            mg.litT = -0.4;
            mg.lit = -1;
            mg.timeMax = 99;
        } else if (mini === 'pendulo') {
            const final = floor === FLOORS;
            mg.need = final ? 5 : 3;
            mg.missMax = final ? 2 : 1;
            mg.amp = 1.05;
            mg.w = 2.1 + d * 2.0;
            mg.zoneW = Math.max(0.09, 0.22 - d * 0.11);
            mg.phase = 0;
            mg.px = W / 2;
            mg.py = PT + 4;
            mg.rodLen = Math.min(120, FLOOR_Y - PT - 34);
            mg.zone = rnd(-0.6, 0.6);
            mg.timeMax = final ? 16 : 12;
            rod.visible = bob.visible = pivotDot.visible = true;
            rod.height = mg.rodLen;
            rod.transform.x = pivotDot.transform.x = mg.px;
            rod.transform.y = pivotDot.transform.y = mg.py;
            arcDots.forEach((s, i) => {
                const a = -mg.amp + (i / (arcDots.length - 1)) * mg.amp * 2;
                s.visible = true;
                s.transform.x = mg.px + Math.sin(a) * mg.rodLen;
                s.transform.y = mg.py + Math.cos(a) * mg.rodLen;
            });
            placeZone();
        } else if (mini === 'puerta') {
            mg.prog = 0;
            mg.timeMax = 6.5;
            lia.visible = true;
            mg.x = W / 2;
            stuckL.visible = stuckR.visible = stuckGap.visible = true;
            progBack.visible = progFill.visible = true;
            progBack.transform.x = W / 2 - 80;
            progBack.transform.y = PT + 18;
            progFill.transform.x = W / 2 - 78;
            progFill.transform.y = PT + 20;
        } else if (mini === 'pasillo') {
            buildMaze(d);
            lia.visible = true;
        } else if (mini === 'cucarachas') {
            holes.forEach((h) => (h.visible = true));
            lia.visible = true;
            lia.transform.x = W / 2;
            lia.transform.y = (PT + FLOOR_Y) / 2 + 24;
            holeArrows.forEach((h) => (h.visible = true));
            mg.need = 6 + Math.round(d * 4);
            mg.missMax = 2;
            mg.window = 1.15 - d * 0.55;
            mg.hole = -1;
            mg.holeT = 0.5;
            mg.timeMax = mg.need * (mg.window + 0.55) + 3;
        } else if (mini === 'maletas') {
            lia.visible = true;
            mg.x = 90;
            mg.y = FLOOR_Y;
            mg.vy = 0;
            mg.air = false;
            mg.survive = true;
            mg.timeMax = 8;
            mg.spawnT = 0.8;
        } else if (mini === 'relojes') {
            mg.looking = true;
            mg.count = 3 + Math.floor(Math.random() * 3) + Math.round(d * 4);
            const decoys = 2 + Math.round(d * 4);
            const spots: { x: number; y: number }[] = [];
            const total = mg.count + decoys;
            for (let i = 0; i < total; i++) {
                let x = 0;
                let y = 0;
                for (let tries = 0; tries < 60; tries++) {
                    x = rnd(30, W - 30);
                    y = rnd(PT + 26, FLOOR_Y - 14);
                    if (spots.every((s) => Math.hypot(s.x - x, s.y - y) > 34)) break;
                }
                spots.push({ x, y });
                const o = spawn(i < mg.count ? tex.clock : tex.decoy[i % 3]!, x, y, i < mg.count ? 1 : 0);
                if (o) {
                    o.s.transform.scaleX = o.s.transform.scaleY = 1.5;
                    o.t = rnd(0, TAU);
                }
            }
            mg.timeMax = 2.8 - d * 1.2;
            mg.guess = 5;
        }
        mg.timeLeft = mg.timeMax;
    };

    const placeZone = () => {
        zoneDots.forEach((s, i) => {
            const a = mg.zone - mg.zoneW + (i / (zoneDots.length - 1)) * mg.zoneW * 2;
            s.visible = true;
            s.transform.x = mg.px + Math.sin(a) * mg.rodLen;
            s.transform.y = mg.py + Math.cos(a) * mg.rodLen;
        });
    };

    // a maze: walls between cells, carved with a depth-first walk
    const buildMaze = (d: number) => {
        const cols = (mg.cols = 9 + 2 * Math.round(d * 3));
        const rows = (mg.rows = 5 + 2 * Math.round(d * 2));
        const cs = (mg.cs = Math.floor(Math.min((W - 24) / cols, (FLOOR_Y - PT - 14) / rows)));
        mg.ox = Math.floor((W - cols * cs) / 2);
        mg.oy = Math.floor(PT + 14 + (FLOOR_Y - PT - 14 - rows * cs) / 2);
        // wall bits per cell: 1 = east wall, 2 = south wall
        const wall = (mg.wall = new Array(cols * rows).fill(3));
        const seen = new Array(cols * rows).fill(false);
        const stack = [0];
        seen[0] = true;
        while (stack.length) {
            const c = stack[stack.length - 1]!;
            const x = c % cols;
            const y = Math.floor(c / cols);
            const next = [
                [x + 1, y],
                [x - 1, y],
                [x, y + 1],
                [x, y - 1],
            ].filter(([nx, ny]) => nx! >= 0 && ny! >= 0 && nx! < cols && ny! < rows && !seen[ny! * cols + nx!]);
            if (!next.length) {
                stack.pop();
                continue;
            }
            const [nx, ny] = pick(next) as [number, number];
            const n = ny * cols + nx;
            if (nx > x) wall[c] &= ~1;
            else if (nx < x) wall[n] &= ~1;
            else if (ny > y) wall[c] &= ~2;
            else wall[n] &= ~2;
            seen[n] = true;
            stack.push(n);
        }
        let wi = 0;
        const put = (x: number, y: number, w: number, h: number) => {
            const s = walls[wi++];
            if (!s) return;
            s.visible = true;
            s.transform.x = x;
            s.transform.y = y;
            s.width = w;
            s.height = h;
        };
        const { ox, oy } = mg;
        mazeFloor.visible = true;
        mazeFloor.transform.x = ox - 4;
        mazeFloor.transform.y = oy - 4;
        mazeFloor.width = cols * cs + 8;
        mazeFloor.height = rows * cs + 8;
        put(ox - 1, oy - 1, cols * cs + 3, 3);
        put(ox - 1, oy - 1, 3, rows * cs + 3);
        for (let y = 0; y < rows; y++)
            for (let x = 0; x < cols; x++) {
                const c = wall[y * cols + x]!;
                if (c & 1) put(ox + (x + 1) * cs - 1, oy + y * cs - 1, 3, cs + 3);
                if (c & 2) put(ox + x * cs - 1, oy + (y + 1) * cs - 1, cs + 3, 3);
            }
        mg.cx = 0;
        mg.cy = 0;
        exitDoor.visible = exitGlow.visible = true;
        exitDoor.width = cs - 6;
        exitDoor.height = cs - 6;
        exitDoor.transform.x = exitGlow.transform.x = ox + (cols - 0.5) * cs;
        exitDoor.transform.y = exitGlow.transform.y = oy + (rows - 0.5) * cs;
        lia.transform.scaleX = lia.transform.scaleY = Math.max(0.8, (cs - 2) / 24);
        mg.path = mazePath(0, 0);
        mg.timeMax = 2.5 + mg.path.length * (0.42 - d * 0.14);
        mg.moveT = 0;
    };
    const open = (x: number, y: number, dir: number) => {
        const { cols, rows, wall } = mg;
        if (dir === 0) return y > 0 && !(wall[(y - 1) * cols + x]! & 2);
        if (dir === 1) return x < cols - 1 && !(wall[y * cols + x]! & 1);
        if (dir === 2) return y < rows - 1 && !(wall[y * cols + x]! & 2);
        return x > 0 && !(wall[y * cols + x - 1]! & 1);
    };
    const DX = [0, 1, 0, -1];
    const DY = [-1, 0, 1, 0];
    /** The directions from a cell to the exit, by breadth-first search. */
    const mazePath = (sx: number, sy: number) => {
        const { cols, rows } = mg;
        const from = new Array(cols * rows).fill(-1);
        const q = [sy * cols + sx];
        from[q[0]!] = q[0]!;
        while (q.length) {
            const c = q.shift()!;
            const x = c % cols;
            const y = Math.floor(c / cols);
            for (let dir = 0; dir < 4; dir++) {
                if (!open(x, y, dir)) continue;
                const n = (y + DY[dir]!) * cols + x + DX[dir]!;
                if (from[n] !== -1) continue;
                from[n] = c;
                q.push(n);
            }
        }
        const dirs: number[] = [];
        let c = cols * rows - 1;
        while (c !== sy * cols + sx && from[c] !== -1) {
            const p = from[c]!;
            const dx = (c % cols) - (p % cols);
            const dy = Math.floor(c / cols) - Math.floor(p / cols);
            dirs.unshift(dx === 1 ? 1 : dx === -1 ? 3 : dy === 1 ? 2 : 0);
            c = p;
        }
        return dirs;
    };

    // ---------- the minigames: the bot (for &auto) ----------
    const bot = (dt: number) => {
        mg.botT -= dt;
        const go = mg.botT <= 0;
        const set = (k: keyof TIo) => (io[k] = true);
        if (mini === 'engranajes' || mini === 'goteras') {
            // dodge what's bad and close, chase the lowest gear
            let target = mg.x;
            const danger = objs.filter((o) => o.on && o.k === 1 && o.y > FLOOR_Y - 120 && Math.abs(o.x - mg.x) < 28);
            if (danger.length) {
                const left = danger.reduce((s, o) => s + Math.sign(mg.x - o.x || 1), 0);
                target = mg.x + (left >= 0 ? 40 : -40);
                if (target < 20 || target > W - 20) target = mg.x - Math.sign(target - mg.x) * 40;
            } else if (mini === 'engranajes') {
                const g = objs.filter((o) => o.on && o.k === 0).sort((a, b) => b.y - a.y)[0];
                if (g) target = g.x;
            } else target = W / 2;
            if (target < mg.x - 6) set('l');
            if (target > mg.x + 6) set('r');
        } else if (mini === 'botonera') {
            if (!mg.showing && go) {
                set((['pu', 'pr', 'pd', 'pl'] as const)[mg.seq[mg.step]!]!);
                mg.botT = 0.3;
            }
        } else if (mini === 'pendulo') {
            if (Math.abs(mg.ang - mg.zone) < mg.zoneW * 0.5 && go) {
                set('a');
                mg.botT = 0.3;
            }
        } else if (mini === 'puerta') {
            if (go) {
                set('a');
                mg.botT = 0.11;
            }
        } else if (mini === 'pasillo') {
            const p = mazePath(mg.cx, mg.cy);
            if (p.length && go) {
                set((['pu', 'pr', 'pd', 'pl'] as const)[p[0]!]!);
                mg.botT = 0.16;
            }
        } else if (mini === 'cucarachas') {
            if (mg.hole >= 0 && mg.holeT > 0.25 && go) {
                set((['pu', 'pr', 'pd', 'pl'] as const)[mg.hole]!);
                mg.botT = 0.2;
            }
        } else if (mini === 'maletas') {
            const v = 150 + mg.d * 130;
            if (!mg.air && objs.some((o) => o.on && o.x - mg.x > 0 && o.x - mg.x < v * 0.2 + 18)) set('a');
        } else if (mini === 'relojes') {
            if (!mg.looking && go) {
                if (mg.guess < mg.count) set('pu');
                else if (mg.guess > mg.count) set('pd');
                else set('a');
                mg.botT = 0.15;
            }
        }
    };

    // ---------- the minigames: update. Returns true (won), false (lost) or null (still playing) ----------
    const updateMini = (dt: number): boolean | null => {
        const d = mg.d;
        if (mini === 'engranajes' || mini === 'goteras') {
            const sp = 200;
            const ix = (io.r ? 1 : 0) - (io.l ? 1 : 0);
            mg.x = clamp(mg.x + ix * sp * dt, 16, W - 16);
            liaPose = ix ? (Math.floor(t * 10) % 2 ? 'walk' : 'stand') : 'stand';
            lia.transform.scaleX = ix < 0 ? -2 : ix > 0 ? 2 : lia.transform.scaleX;
            mg.spawnT -= dt;
            if (mg.spawnT <= 0) {
                if (mini === 'engranajes') {
                    mg.spawnT = rnd(0.55, 0.85) - d * 0.3;
                    const bad = Math.random() < 0.3 + d * 0.15;
                    const o = spawn(bad ? tex.nail : tex.gear, rnd(20, W - 20), PT, bad ? 1 : 0);
                    if (o) {
                        o.vy = rnd(70, 95) + d * 90;
                        if (bad) o.s.transform.scaleX = o.s.transform.scaleY = 1.5;
                    }
                } else {
                    mg.spawnT = rnd(0.36, 0.55) - d * 0.2;
                    const aimed = Math.random() < 0.3;
                    const o = spawn(tex.drop, aimed ? clamp(mg.x + rnd(-20, 20), 10, W - 10) : rnd(10, W - 10), PT, 1);
                    if (o) {
                        o.vy = rnd(110, 140) + d * 120;
                        o.s.transform.scaleX = o.s.transform.scaleY = 1.5;
                    }
                }
            }
            for (const o of objs) {
                if (!o.on) continue;
                o.y += o.vy * dt;
                if (o.k === 0) o.s.transform.rotation += dt * 3;
                const hitY = o.y > FLOOR_Y - 44 && o.y < FLOOR_Y - 6;
                if (hitY && Math.abs(o.x - mg.x) < (o.k === 0 ? 18 : 11)) {
                    kill(o);
                    if (o.k === 0) {
                        mg.got++;
                        sfx('catch');
                        burst(o.x, o.y, ASC.gold, 8);
                        if (mg.got >= mg.need) return true;
                    } else {
                        burst(o.x, o.y, o.s.texture === tex.drop ? ASC.sky : '#c8c8d8', 10);
                        return false;
                    }
                    continue;
                }
                if (o.y > FLOOR_Y) {
                    if (o.k === 1 && o.s.texture === tex.drop) burst(o.x, FLOOR_Y - 2, ASC.sky, 4);
                    kill(o);
                }
            }
            goalText.text = mini === 'engranajes' ? 'Engranajes: ' + mg.got + ' / ' + mg.need : '¡Aguantá!';
            lia.transform.x = mg.x;
            lia.transform.y = FLOOR_Y;
        } else if (mini === 'botonera') {
            const cy = (PT + FLOOR_Y) / 2 + 6;
            if (mg.showing) {
                mg.litT += dt;
                const on = Math.max(0.2, 0.48 - d * 0.22);
                const per = on + 0.14;
                const i = Math.floor(mg.litT / per);
                const lit = mg.litT >= 0 && mg.litT % per < on && i < mg.seq.length ? mg.seq[i]! : -1;
                if (lit !== mg.lit && lit >= 0) sfx('blip');
                mg.lit = lit;
                if (i >= mg.seq.length) {
                    mg.showing = false;
                    mg.timeMax = mg.timeLeft = mg.seq.length * 1.2 + 2;
                    mg.lit = -1;
                }
                goalText.text = 'Mirá bien...';
            } else {
                mg.litT -= dt;
                if (mg.litT <= 0) mg.lit = -1;
                const pressed = io.pu ? 0 : io.pr ? 1 : io.pd ? 2 : io.pl ? 3 : -1;
                if (pressed >= 0) {
                    mg.lit = pressed;
                    mg.litT = 0.18;
                    if (pressed !== mg.seq[mg.step]) return false;
                    sfx('blip');
                    mg.step++;
                    if (mg.step >= mg.seq.length) return true;
                }
                goalText.text = '¡Tu turno! ' + mg.step + ' / ' + mg.seq.length;
            }
            buttons.forEach((b, i) => {
                b.texture = tex.button[i]![i === mg.lit ? 1 : 0];
                b.transform.y = cy + [-44, 0, 44, 0][i]! + (i === mg.lit ? 1 : 0);
            });
            // only the input part has a clock
            if (mg.showing) mg.timeLeft = mg.timeMax;
        } else if (mini === 'pendulo') {
            mg.phase += mg.w * dt;
            mg.ang = mg.amp * Math.sin(mg.phase);
            rod.transform.rotation = -mg.ang;
            bob.transform.x = mg.px + Math.sin(mg.ang) * mg.rodLen;
            bob.transform.y = mg.py + Math.cos(mg.ang) * mg.rodLen;
            const inZone = Math.abs(mg.ang - mg.zone) < mg.zoneW;
            zoneDots.forEach((s) => tint(s, inZone ? '#a0ffd0' : ASC.mint, 0.9));
            if (io.a) {
                if (inZone) {
                    mg.got++;
                    sfx('good');
                    burst(bob.transform.x, bob.transform.y, ASC.mint, 12);
                    if (mg.got >= mg.need) return true;
                    mg.zone = clamp(-mg.zone + rnd(-0.25, 0.25), -0.7, 0.7);
                    mg.w *= 1.08;
                    placeZone();
                } else {
                    mg.miss++;
                    sfx('clank');
                    shake = 0.2;
                    if (mg.miss > mg.missMax) return false;
                }
            }
            goalText.text = (floor === FLOORS ? '¡Dale cuerda al reloj! ' : 'Aciertos: ') + mg.got + ' / ' + mg.need + '   ·   fallos: ' + mg.miss + ' / ' + mg.missMax;
        } else if (mini === 'puerta') {
            if (io.a) {
                mg.prog += 0.062;
                sfx('pry');
                shake = 0.06;
            }
            mg.prog = Math.max(0, mg.prog - (0.08 + d * 0.16) * dt);
            const gap = 2 + mg.prog * 60;
            stuckL.transform.x = W / 2 - gap / 2;
            stuckR.transform.x = W / 2 + gap / 2;
            stuckL.transform.y = stuckR.transform.y = stuckGap.transform.y = FLOOR_Y;
            stuckGap.transform.x = W / 2;
            stuckGap.width = gap;
            progFill.width = Math.max(0, 156 * Math.min(1, mg.prog));
            lia.transform.x = W / 2 - 60 + (io.a ? 3 : 0);
            lia.transform.y = FLOOR_Y;
            lia.transform.scaleX = 2;
            liaPose = io.a || Math.floor(t * 6) % 2 ? 'walk' : 'stand';
            goalText.text = '¡' + A_KEY + ', ' + A_KEY + ', ' + A_KEY + '!';
            if (mg.prog >= 1) return true;
        } else if (mini === 'pasillo') {
            const dir = io.pu ? 0 : io.pr ? 1 : io.pd ? 2 : io.pl ? 3 : -1;
            let want = dir;
            // holding a direction keeps walking
            mg.moveT -= dt;
            if (want < 0 && mg.moveT <= 0) want = io.u ? 0 : io.r ? 1 : io.d ? 2 : io.l ? 3 : -1;
            if (want >= 0 && (dir >= 0 || mg.moveT <= 0)) {
                if (open(mg.cx, mg.cy, want)) {
                    mg.cx += DX[want]!;
                    mg.cy += DY[want]!;
                    sfx('tick');
                    if (want === 1) lia.transform.scaleX = Math.abs(lia.transform.scaleX);
                    if (want === 3) lia.transform.scaleX = -Math.abs(lia.transform.scaleX);
                }
                mg.moveT = dir >= 0 ? 0.2 : 0.1;
            }
            const tx0 = mg.ox + (mg.cx + 0.5) * mg.cs;
            const ty0 = mg.oy + (mg.cy + 0.9) * mg.cs;
            lia.transform.x += (tx0 - lia.transform.x) * Math.min(1, dt * 18);
            lia.transform.y += (ty0 - lia.transform.y) * Math.min(1, dt * 18);
            liaPose = Math.abs(tx0 - lia.transform.x) + Math.abs(ty0 - lia.transform.y) > 1 ? 'walk' : 'stand';
            exitGlow.transform.scaleX = exitGlow.transform.scaleY = (mg.cs / 14) * (1 + Math.sin(t * 6) * 0.15);
            goalText.text = '';
            if (mg.cx === mg.cols - 1 && mg.cy === mg.rows - 1) return true;
        } else if (mini === 'cucarachas') {
            mg.holeT -= dt;
            if (mg.hole < 0) {
                if (mg.holeT <= 0) {
                    mg.hole = Math.floor(Math.random() * 4);
                    mg.holeT = mg.window;
                    sfx('tick');
                }
            } else if (mg.holeT <= 0) {
                // it got away
                mg.hole = -1;
                mg.holeT = rnd(0.25, 0.5);
                mg.miss++;
                sfx('bad');
                if (mg.miss > mg.missMax) return false;
            }
            const pressed = io.pu ? 0 : io.pr ? 1 : io.pd ? 2 : io.pl ? 3 : -1;
            if (pressed >= 0) {
                if (pressed === mg.hole) {
                    mg.got++;
                    sfx('splat');
                    burst(HOLES[pressed]!.x, HOLES[pressed]!.y, '#8a4a1a', 14);
                    shake = 0.12;
                    mg.hole = -1;
                    mg.holeT = rnd(0.2, 0.45) - d * 0.1;
                    if (mg.got >= mg.need) return true;
                } else {
                    mg.miss++;
                    sfx('clank');
                    if (mg.miss > mg.missMax) return false;
                }
            }
            roach.visible = mg.hole >= 0;
            if (mg.hole >= 0) {
                const h = HOLES[mg.hole]!;
                const k = Math.min(1, (mg.window - mg.holeT) * 8);
                roach.texture = tex.roach[Math.floor(t * 12) % 2]!;
                roach.transform.x = h.x + Math.sin(t * 30) * 1.5;
                roach.transform.y = h.y - 8 * k;
            }
            holeArrows.forEach((a, i) => tint(a, i === mg.hole ? ASC.gold : '#fff1dc', i === mg.hole ? 1 : 0.6));
            liaPose = mg.hole >= 0 ? 'jump' : 'stand';
            goalText.text = 'Aplastadas: ' + mg.got + ' / ' + mg.need + '   ·   fallos: ' + mg.miss + ' / ' + mg.missMax;
        } else if (mini === 'maletas') {
            const v = 150 + d * 130;
            if (io.a && !mg.air) {
                mg.vy = -330;
                mg.air = true;
                sfx('jump');
            }
            if (mg.air) {
                mg.vy += 900 * dt;
                mg.y += mg.vy * dt;
                if (mg.y >= FLOOR_Y) {
                    mg.y = FLOOR_Y;
                    mg.air = false;
                }
            }
            liaPose = mg.air ? 'jump' : Math.floor(t * 10) % 2 ? 'walk' : 'stand';
            mg.spawnT -= dt;
            if (mg.spawnT <= 0) {
                mg.spawnT = Math.max(0.85, rnd(1.0, 1.7) - d * 0.45);
                const o = spawn(tex.suitcase[Math.floor(Math.random() * 4)]!, W + 20, FLOOR_Y - 11, 1);
                if (o) {
                    o.vx = -v;
                    // a stack of two, higher up
                    o.k = d > 0.35 && Math.random() < 0.3 ? 2 : 1;
                    o.s.transform.scaleY = o.k === 2 ? 2 : 1;
                    o.y = o.k === 2 ? FLOOR_Y - 22 : FLOOR_Y - 11;
                }
            }
            for (const o of objs) {
                if (!o.on) continue;
                o.x += o.vx * dt;
                if (o.x < -30) {
                    kill(o);
                    continue;
                }
                const top = FLOOR_Y - 22 * o.k + 3;
                if (Math.abs(o.x - mg.x) < 18 && mg.y > top) {
                    burst(mg.x, mg.y - 20, ASC.red, 10);
                    shake = 0.25;
                    return false;
                }
            }
            lia.transform.x = mg.x;
            lia.transform.y = mg.y;
            lia.transform.scaleX = 2;
            goalText.text = '¡Aguantá!';
        } else if (mini === 'relojes') {
            if (mg.looking) {
                goalText.text = '¡Contá los relojes!';
                for (const o of objs) if (o.on) o.s.transform.rotation = Math.sin(t * 3 + o.t) * 0.15;
                if (mg.timeLeft <= 0) {
                    mg.looking = false;
                    objs.forEach(kill);
                    mg.timeMax = mg.timeLeft = 7;
                    countBack.visible = countBig.visible = countHint.visible = true;
                    countHint.text = '▲▼ cambiar   ·   ' + A_KEY + ': listo';
                }
            } else {
                const step = (io.pu || io.pr ? 1 : 0) - (io.pd || io.pl ? 1 : 0);
                if (step) {
                    mg.guess = clamp(mg.guess + step, 0, 15);
                    sfx('blip');
                }
                countBig.text = '◀ ' + mg.guess + ' ▶';
                goalText.text = '¿Cuántos relojes había?';
                if (io.a) {
                    goalText.text = 'Había ' + mg.count;
                    return mg.guess === mg.count;
                }
            }
        }
        // the clock
        if (!(mini === 'relojes' && mg.looking)) {
            mg.timeLeft -= dt;
            if (mg.timeLeft <= 0) return mg.survive;
        } else mg.timeLeft -= dt;
        return null;
    };

    // ---------- the flow between floors ----------
    const resetRun = (from: number) => {
        floor = shownFloor = from;
        life = LIVES;
        items = START_ITEMS.length ? [...START_ITEMS] : from > 1 ? [pick(ITEM_LIST.filter((i) => i !== 'llave'))] : ['paraguas'];
        slot = 0;
        armed = { arena: false, paraguas: false, lupa: false };
        recent.length = 0;
        mini = pickMini();
    };

    const toElevator = (ride: boolean) => {
        hideMini();
        state = ride ? 'subiendo' : 'elevador';
        stateTime = 0;
        if (ride) {
            sfx('hum');
            say(pick(LINES.ride), 1.4);
        }
    };

    const openDoors = () => {
        state = 'abriendo';
        stateTime = 0;
        sfx('door');
        startMini();
    };

    const endMini = (ok: boolean) => {
        won = ok;
        state = 'resultado';
        stateTime = 0;
        recent.push(mini);
        liaPose = ok ? 'win' : 'stand';
        if (ok) {
            sfx('good');
            showBanner('¡Piso ' + floor + ' superado!', pick(LINES.win), ASC.mint, 1.2);
            if (floor > store.record)
                ascensorStore.set((s) => {
                    s.record = floor;
                });
            if (floor % 10 === 0 && floor < FLOORS && floor > store.checkpoint)
                ascensorStore.set((s) => {
                    s.checkpoint = floor;
                });
        } else {
            sfx('bad');
            if (armed.paraguas) showBanner('¡Fallaste!', '¡El paraguas te salvó! No perdés cuerda.', ASC.pink, 1.6);
            else {
                if (!DIOS) life--;
                showBanner('¡Fallaste!', life > 0 ? pick(LINES.lose) : 'Se te acabó la cuerda...', ASC.red, 1.4);
            }
        }
        // the items were for this floor only
        armed = { arena: false, paraguas: false, lupa: false };
    };

    const afterResult = () => {
        if (won && floor === FLOORS) {
            state = 'final';
            stateTime = 0;
            story = ENDING;
            panel = 0;
            typed = 0;
            sfx('clear');
            ascensorStore.set((s) => {
                s.final++;
                s.checkpoint = 0;
            });
            return;
        }
        if (!won && life <= 0) {
            state = 'over';
            stateTime = 0;
            sfx('over');
            return;
        }
        // something to take along?
        if (won && (floor % 10 === 0 || Math.random() < 0.35)) {
            newItem = pick(ITEM_LIST);
            if (items.length < SLOTS) {
                items.push(newItem);
                sfx('powerup');
                showBanner('Encontraste: ' + ITEMS[newItem].name, ITEMS[newItem].info, ITEMS[newItem].color, 1.8);
                newItem = null;
            } else {
                state = 'elegir';
                stateTime = 0;
                pickSel = SLOTS;
                sfx('powerup');
                return;
            }
        }
        closeDoors();
    };

    const closeDoors = () => {
        state = 'cerrando';
        stateTime = 0;
        sfx('door');
    };

    const afterClose = () => {
        if (won) {
            if (floor % 10 === 0) say(pick(LINES.check), 2.6);
            floor++;
            mini = pickMini();
            toElevator(true);
        } else {
            mini = pickMini(mini);
            toElevator(false);
            say('Probemos otra vez este piso.', 1.6);
        }
    };

    const useItem = () => {
        const it = items[slot];
        if (!it) return;
        const spend = () => {
            items.splice(slot, 1);
            slot = Math.min(slot, Math.max(0, items.length - 1));
            sfx('powerup');
        };
        if (it === 'llave') {
            if (floor === FLOORS) return say('Ese reloj no se salta, mija. Hay que darle cuerda.', 2);
            spend();
            say('¡Llave maestra! Nos saltamos este piso.', 2);
            recent.push(mini);
            if (floor > store.record)
                ascensorStore.set((s) => {
                    s.record = floor;
                });
            if (floor % 10 === 0 && floor > store.checkpoint)
                ascensorStore.set((s) => {
                    s.checkpoint = floor;
                });
            floor++;
            mini = pickMini();
            toElevator(true);
        } else if (it === 'cuerda') {
            if (life >= MAX_LIVES) return say('Ya tenés toda la cuerda que cabe.', 1.6);
            spend();
            life++;
            say('¡Una cuerda más! Ahora tenés ' + life + '.', 1.8);
        } else if (it === 'dado') {
            if (FORCED || floor === FLOORS) return say('Este piso no se puede cambiar.', 1.6);
            spend();
            mini = pickMini(mini);
            say('¡Dado! Ahora el piso es: ' + MINIS[mini].name + '.', 2);
        } else {
            if (armed[it]) return say('Ya está activo para este piso.', 1.4);
            spend();
            armed[it] = true;
            say(it === 'arena' ? 'El tiempo va a ir más despacio aquí.' : it === 'paraguas' ? 'Si fallás este piso, no perdés cuerda.' : 'Este piso va a ser más fácil.', 2);
        }
    };

    const startGame = (from: number, withStory: boolean) => {
        resetRun(from);
        if (withStory) {
            state = 'story';
            story = STORY;
            panel = 0;
            typed = 0;
            stateTime = 0;
            return;
        }
        toElevator(from > 1);
        if (from === 1) say('¡Arriba, Lía! Primer piso.', 1.6);
    };

    // ---------- drawing ----------
    const drawHud = () => {
        goalText.visible = state === 'juego' || state === 'intro' || state === 'resultado';
        const inGame = state === 'juego' || state === 'intro' || state === 'resultado' || state === 'abriendo' || state === 'elegir' || state === 'cerrando';
        const on = inGame || state === 'elevador' || state === 'subiendo';
        hudBits.forEach((s) => (s.visible = on));
        if (!on) return;
        floorText.text = 'PISO ' + (state === 'subiendo' ? Math.round(shownFloor) : floor);
        lives.forEach((s, i) => {
            s.visible = i < Math.max(LIVES, life);
            s.texture = tex.life[i < life ? 1 : 0]!;
        });
        const timer = state === 'juego' && !(mini === 'botonera' && mg.showing) && !(mini === 'relojes' && mg.looking);
        timeBack.visible = timeFill.visible = timer;
        miniName.visible = !timer;
        miniName.text = inGame ? MINIS[mini].name : 'Doña Polea';
        if (timer) {
            const k = clamp(mg.timeLeft / mg.timeMax, 0, 1);
            timeFill.width = 120 * k;
            tint(timeFill, mg.survive ? ASC.mint : k < 0.3 ? ASC.red : ASC.gold);
        }
        hudItems.forEach((s, i) => {
            const it = items[i];
            s.visible = !!it;
            if (it) s.texture = tex.items[it];
        });
        const act = [armed.arena ? 'arena' : '', armed.paraguas ? 'paraguas' : '', armed.lupa ? 'lupa' : ''].filter(Boolean);
        armedText.text = act.length ? 'activo: ' + act.join(', ') : '';
        armedText.visible = act.length > 0 && !timer;
    };

    const drawDoors = (dt: number) => {
        let k = 0;
        if (state === 'abriendo') k = Math.min(1, stateTime / 0.45);
        else if (state === 'cerrando') k = 1 - Math.min(1, stateTime / 0.45);
        else if (state === 'intro' || state === 'juego' || state === 'resultado' || state === 'elegir') k = 1;
        const ease = k * k * (3 - 2 * k);
        const sx = shake > 0 ? Math.sin(t * 70) * shake * 6 : 0;
        doorL.transform.x = -(W / 2) * ease + sx;
        doorR.transform.x = W / 2 + (W / 2) * ease + sx;
        const doorsOn = state !== 'title' && state !== 'story' && state !== 'over' && state !== 'final' && ease < 1;
        doorL.visible = doorR.visible = doorsOn;
        const cab = state === 'elevador' || state === 'subiendo';
        cabBits.forEach((s) => (s.visible = cab));
        if (cab) {
            if (state === 'subiendo') shownFloor = Math.min(floor, shownFloor + dt * 1.2);
            else shownFloor = floor;
            const f = state === 'subiendo' ? shownFloor : floor;
            needle.transform.rotation = -Math.PI / 2 + (f / FLOORS) * Math.PI;
            const rideShake = state === 'subiendo' ? Math.sin(t * 40) * 0.8 : 0;
            doorL.transform.y = doorR.transform.y = TOP + rideShake;
            cabNext.text = state === 'subiendo' ? 'Subiendo...' : 'Piso ' + floor + ': ' + MINIS[mini].name + (floor === FLOORS ? ' · ¡el Gran Reloj!' : floor % 10 === 0 ? ' · descanso' : '');
            cabHint.text = state === 'subiendo' ? '' : floor === FLOORS ? `Dale cuerda al reloj: pulsá ${A_KEY} cuando el péndulo pase por lo verde, cinco veces.` : MINIS[mini].hint;
            cabSlots.forEach((s, i) => (s.texture = tex.slot[i === slot && items.length && state === 'elevador' ? 1 : 0]!));
            cabItems.forEach((s, i) => {
                const it = items[i];
                s.visible = !!it;
                if (it) {
                    s.texture = tex.items[it];
                    s.transform.y = 134 + (i === slot && state === 'elevador' ? Math.sin(t * 5) * 1.5 : 0);
                }
            });
            const it = items[slot];
            cabItemName.text = it ? ITEMS[it].name : 'Sin objetos';
            tint(cabItemName, it ? ITEMS[it].color : '#8a84a0');
            cabItemInfo.text = it ? ITEMS[it].info : 'Los objetos aparecen al pasar pisos. Solo caben tres.';
            const blink = Math.floor(t * 2) % 2 === 0 || state === 'subiendo';
            cabPrompt.text = state === 'subiendo' ? '' : (items.length ? `◀ ▶ objeto   ·   ${MOBILE ? 'B' : 'Shift'}: usar   ·   ` : '') + `${A_KEY}: abrir las puertas`;
            cabPrompt.visible = blink;
        } else doorL.transform.y = doorR.transform.y = TOP;
        // Doña Polea's bubble, in the cabin and on the floors
        const talk = sayT > 0 && (cab || state === 'resultado' || state === 'cerrando' || state === 'abriendo');
        poleaFace.visible = talk;
        bubbleBox.visible = bubbleText.visible = talk;
        if (talk) {
            poleaFace.texture = tex.polea[Math.floor(t * 8) % 2]!;
            bubbleBox.width = bubbleText.text.length * 5.6 + 10;
        }
    };

    const titleOptions = () => {
        const o = ['Empezar'];
        if (store.checkpoint > 0) o.push('Seguir desde el piso ' + (store.checkpoint + 1));
        o.push('Salir al menú');
        return o;
    };
    const pauseOptions = () => ['Seguir', 'Volver al título', 'Salir al menú'];

    const drawOverlay = () => {
        const title = state === 'title';
        const over = state === 'over' && stateTime > 1;
        const fin = state === 'final';
        titleBg.visible = title || fin;
        const on = title || over || paused;
        shade.visible = on || state === 'elegir';
        for (const s of [big, sub, prompt2]) s.visible = on || state === 'elegir';
        titleBits.forEach((s) => (s.visible = title));
        const inStory = state === 'story' || fin;
        storyBits.forEach((s) => (s.visible = inStory));
        pickBits.forEach((s) => (s.visible = state === 'elegir'));
        const blink = Math.floor(t * 2) % 2 === 0;
        const opts = paused ? pauseOptions() : title ? titleOptions() : [];
        menuLines.forEach((m, i) => {
            m.visible = (on && i < opts.length) || false;
            if (!m.visible) return;
            const sel = paused ? pauseSel : titleSel;
            m.text = (i === sel ? '▶ ' : '   ') + opts[i]! + (i === sel ? ' ◀' : '   ');
            tint(m, i === sel ? ASC.gold : '#d8d0f0');
            m.transform.y = (title ? 146 : 80) + i * 15;
        });
        for (const s of [banner, bannerShadow, banner2, bannerBack]) s.visible = bannerT > 0 && !paused && !on;
        if (inStory) {
            const panelData = story[Math.min(panel, story.length - 1)]!;
            storySays.text = panelData.text.slice(0, Math.floor(typed));
            storyMore.visible = typed >= panelData.text.length && blink;
            storyFace.visible = panelData.who !== 'narra';
            storyFace.texture = panelData.who === 'lia' ? tex.lia.stand : tex.polea[typed < panelData.text.length && Math.floor(t * 9) % 2 ? 1 : 0]!;
            storyWho.text = panelData.who === 'narra' ? '' : panelData.who === 'lia' ? 'Lía' : 'Doña Polea';
            // the tower, the clock stuck at 11:59, or moving again at the end
            if (fin) {
                titleBits.forEach((s) => (s.visible = false));
            }
        }
        if (state === 'elegir') {
            tint(shade, '#10081c', 0.5);
            big.text = ITEMS[newItem!].name;
            tint(big, ITEMS[newItem!].color);
            big.transform.y = 48;
            sub.text = ITEMS[newItem!].info + ' Solo caben tres cosas: ¿qué dejás?';
            sub.transform.y = 96;
            pickNew.texture = tex.items[newItem!];
            pickNew.transform.y = 79 + Math.sin(t * 4) * 1.5;
            const all: TItem[] = [...items, newItem!];
            pickSlots.forEach((s, i) => (s.texture = tex.slot[i === pickSel ? 1 : 0]!));
            pickItems.forEach((s, i) => (s.texture = tex.items[all[i]!]));
            prompt2.text = '◀ ▶   ·   ' + A_KEY + ': dejar ' + ITEMS[all[pickSel]!].name.toLowerCase();
            prompt2.transform.y = 156;
            return;
        }
        if (!on) return;
        tint(shade, '#10081c', title ? 0 : 0.75);
        big.transform.y = 30;
        sub.transform.y = 58;
        prompt2.transform.y = 198;
        tint(big, ASC.gold);
        if (title) {
            big.text = '';
            titleText.transform.y = 110 + Math.sin(t * 2.5) * 1.5;
            sub.text = 'Mejor piso: ' + (store.record || '-') + ' / 50' + (store.final ? '   ·   Relojes con cuerda: ' + store.final : '');
            sub.transform.y = 200;
            prompt2.text = '';
        } else if (paused) {
            big.text = 'Pausa';
            sub.text = 'Piso ' + floor + '   ·   ' + MINIS[mini].name;
            prompt2.text = '▲▼ elegir   ·   ' + A_KEY + ': aceptar';
        } else if (over) {
            big.text = 'Se acabó la cuerda';
            tint(big, ASC.red);
            sub.text = 'Llegaste al piso ' + floor + '. Doña Polea te espera abajo.' + (store.checkpoint ? ' Podés seguir desde el piso ' + (store.checkpoint + 1) + '.' : '');
            prompt2.text = blink ? (store.checkpoint ? A_KEY + ': seguir desde el piso ' + (store.checkpoint + 1) : A_KEY + ': otra vez') + '   ·   ' + (MOBILE ? 'B' : 'Shift') + ': título' : '';
        }
    };

    // ---------- start ----------
    if (JUGAR) startGame(FIRST_FLOOR, false);

    (window as unknown as { __ascensor?: unknown }).__ascensor = {
        estado: () => state,
        piso: () => floor,
        vidas: () => life,
        mini: () => mini,
        gano: () => won,
        objetos: () => [...items],
        record: () => ({ ...store }),
    };

    useUpdate((delta) => {
        const dt = Math.min(delta, 1 / 20);
        t += dt;
        stateTime += dt;
        input.poll();
        const enter = !MOBILE && keys.justPressed('Enter');
        const a = actions.justPressed('fire') || enter;
        const b = actions.justPressed('dash');
        const pause = actions.justPressed('pause') && !keys.justPressed('Enter');
        Object.assign(io, {
            l: input.held('left'), r: input.held('right'), u: input.held('up'), d: input.held('down'),
            pl: input.pressed('left'), pr: input.pressed('right'), pu: input.pressed('up'), pd: input.pressed('down'),
            a, b,
        });
        sayT -= dt;
        bannerT -= dt;
        shake = Math.max(0, shake - dt);

        if (state === 'title') {
            const n = titleOptions().length;
            if (io.pu || io.pd) {
                titleSel = (titleSel + (io.pd ? 1 : n - 1)) % n;
                sfx('blip');
            }
            if (b && stateTime > 0.3) return scene.change('Menu');
            if (stateTime > 0.3 && (a || pause)) {
                const opt = titleOptions()[titleSel]!;
                sfx('ding');
                if (opt === 'Salir al menú') return scene.change('Menu');
                if (opt.startsWith('Seguir')) startGame(store.checkpoint + 1, false);
                else startGame(1, true);
            }
        } else if (state === 'story' || state === 'final') {
            const text = story[panel]?.text ?? '';
            typed = Math.min(text.length, typed + dt * 45);
            if (state === 'final') {
                fwT -= dt;
                if (fwT <= 0 && panel >= 1) {
                    fwT = rnd(0.3, 0.7);
                    firework();
                }
                if (panel >= 1 && stateTime < 0.1) confetti();
            }
            if (pause && state === 'story') {
                toElevator(false);
                say('¡Arriba, Lía! Primer piso.', 1.6);
            } else if (a || (AUTO && stateTime > (state === 'final' ? 1.6 : 0.4))) {
                stateTime = 0;
                if (typed < text.length) typed = text.length;
                else if (panel < story.length - 1) {
                    panel++;
                    typed = 0;
                    if (state === 'final' && panel === 1) {
                        confetti();
                        sfx('ding');
                    }
                } else if (state === 'story') {
                    toElevator(false);
                    say('¡Arriba, Lía! Primer piso.', 1.6);
                } else {
                    state = 'title';
                    stateTime = 0;
                    titleSel = 0;
                }
            }
        } else if (paused) {
            const opts = pauseOptions();
            if (io.pu || io.pd) {
                pauseSel = (pauseSel + (io.pd ? 1 : opts.length - 1)) % opts.length;
                sfx('blip');
            }
            if (pause || b) paused = false;
            else if (a) {
                const o = opts[pauseSel]!;
                paused = false;
                if (o === 'Volver al título') {
                    hideMini();
                    state = 'title';
                    stateTime = 0;
                    titleSel = 0;
                } else if (o === 'Salir al menú') return scene.change('Menu');
            }
        } else if (pause && state !== 'over' && state !== 'elegir') {
            paused = true;
            pauseSel = 0;
            sfx('blip');
        } else if (state === 'subiendo') {
            if (stateTime > 1.1 && shownFloor >= floor) {
                state = 'elevador';
                stateTime = 0;
                sfx('ding');
            }
        } else if (state === 'elevador') {
            if (items.length && (io.pl || io.pr)) {
                slot = (slot + (io.pr ? 1 : items.length - 1)) % items.length;
                sfx('blip');
            }
            if (b) useItem();
            else if ((a && stateTime > 0.15) || (AUTO && stateTime > 0.5)) openDoors();
        } else if (state === 'abriendo') {
            if (stateTime > 0.45) {
                state = 'intro';
                stateTime = 0;
                showBanner(MINIS[mini].name, MINIS[mini].hint, ASC.gold, 1.5);
            }
        } else if (state === 'intro') {
            // the first moment of the floor, still (the hint is read); A starts it sooner
            // lay the floor out as it will start
            for (const k of Object.keys(io) as (keyof TIo)[]) io[k] = false;
            updateMini(0);
            if (stateTime > 1.5 || (a && stateTime > 0.3)) {
                state = 'juego';
                stateTime = 0;
                bannerT = 0;
            }
            if (mini === 'relojes') mg.timeLeft = mg.timeMax;
        } else if (state === 'juego') {
            if (AUTO) bot(dt);
            const r = updateMini(dt * timeScale());
            if (r !== null) endMini(r);
        } else if (state === 'resultado') {
            if (stateTime > 1.3) afterResult();
        } else if (state === 'elegir') {
            if (io.pl || io.pr) {
                pickSel = (pickSel + (io.pr ? 1 : SLOTS)) % (SLOTS + 1);
                sfx('blip');
            }
            if (a || (AUTO && stateTime > 0.5)) {
                if (pickSel < SLOTS) {
                    const left = items[pickSel]!;
                    items[pickSel] = newItem!;
                    say('Dejaste: ' + ITEMS[left].name + '.', 1.6);
                } else say('Lo dejaste ahí.', 1.4);
                newItem = null;
                sfx('blip');
                closeDoors();
            }
        } else if (state === 'cerrando') {
            if (stateTime > 0.5) afterClose();
        } else if (state === 'over') {
            if (stateTime > 1) {
                if (a) startGame(store.checkpoint > 0 ? store.checkpoint + 1 : 1, false);
                else if (b) {
                    state = 'title';
                    stateTime = 0;
                    titleSel = 0;
                }
            }
        }

        // ---------- draw ----------
        lia.texture = tex.lia[liaPose];
        for (const p of parts) {
            if (!p.on) continue;
            p.life -= dt;
            if (p.life <= 0) {
                p.on = false;
                p.s.visible = false;
                continue;
            }
            p.vy += p.g * dt;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.s.transform.x = p.x;
            p.s.transform.y = p.y;
            p.s.transform.rotation += p.spin * dt;
            p.s.tint.a = Math.min(1, (p.life / p.max) * 2);
        }
        // the clocks to count only show once the floor starts
        const objsOn = !(mini === 'relojes' && state !== 'juego');
        for (const o of objs) {
            if (!o.on) continue;
            o.s.visible = objsOn;
            o.s.transform.x = o.x;
            o.s.transform.y = o.y;
        }
        const sx = shake > 0 ? Math.sin(t * 70) * shake * 8 : 0;
        room.transform.x = sx;
        drawHud();
        drawDoors(dt);
        drawOverlay();
    });
    return createScene();
};
