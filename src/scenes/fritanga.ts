// FRITANGA EXPRESS: cooking against the clock, original to this console. Doña Tina hurt her wrist
// and leaves her fritanga stall to you for a week: five nights in five places (a Managua barrio,
// the Calzada in Granada, the malecón, the Santo Domingo fiestas and the Gritería), each with a
// takings goal. Customers come up to the counter with an order in a bubble (the pieces of the
// plate as pictures); you put each piece on the plate from its pot, fryer, comal or grill (those
// take time, and burn if you forget them) and hand the plate over before their patience runs out.
// Three customers leaving angry closes the stall for the night. There is also an endless night.
import { createScene, createSprite, createText, getColor, measureText, useActions, useKeyboard, usePointer, useScene, useSound, useUpdate } from 'nacatamalon';
import type { TColor, TSprite, TText, TTexture } from 'nacatamalon';
import { bloom, usePostProcess } from 'nacatamalon/effects';
import { createPixelTexture } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { MOBILE } from '../layout';
import { MENU_PAD, SCREEN_H, SCREEN_W } from '../screen';
import { FRITANGA as C, drawItem, drawPlate } from '../arcade/fritanga-icon';
import type { TItem } from '../arcade/fritanga-icon';
import { ABUELA, BULB_COLORS, bubbleWidth, bulbs, drawAwning, drawBubble, drawCloth, drawCoin, drawCounter, drawDot, drawGlow, drawKitchen, drawPerson, drawPuff, drawStation, drawStreet, makeLook } from '../arcade/fritanga-art';
import type { TLook, TMood, TStation } from '../arcade/fritanga-art';
import { SFX, decay, sound, sweep } from '../arcade/synth';
import { useArcadeInput } from '../arcade/input';
import { fritangaStore } from '../arcade/fritanga-store';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';
import { composeSong } from '../music';
import type { TTheme } from '../music';

/** A street-party cumbia feel: bright, quick and a little hurried. */
const FRITANGA_THEME: TTheme = { root: 45, minor: false, tempo: 150, chords: [[0, 'M'], [5, 'M'], [7, 'M'], [5, 'M']], drums: 'groove', duty: 0.25 };

const W = SCREEN_W;
const H = SCREEN_H;
const TOP = -MENU_PAD;
const TALL = H >= 256;
/** The top of the counter. */
const CT = TOP + (TALL ? 134 : 110);
const COUNTER_H = 16;
/** The top of the kitchen, under the counter. */
const KY = CT + COUNTER_H;
const KH = TOP + H - KY;
const SHELF = KY + Math.round(KH * 0.68);
const STATION_Y = SHELF - 18;
const TAU = Math.PI * 2;

// test params: ?juego=fritanga&noche=N (1 to 5) starts the story at that night, &jugar skips the
// talk, &libre the endless night, &auto plays by itself, &dios customers never leave angry,
// &corta makes each night 25 seconds
const QUERY = new URLSearchParams(location.search);
const START_NIGHT = QUERY.has('noche') ? Math.min(5, Math.max(1, Math.floor(Number(QUERY.get('noche')) || 1))) - 1 : -1;
const START_PLAY = QUERY.has('jugar');
const START_LIBRE = QUERY.has('libre');
const AUTO = QUERY.has('auto');
const DIOS = QUERY.has('dios');
const CORTA = QUERY.has('corta');

// ---------- what's on the menu ----------

type TDish = { name: string; items: TItem[]; price: number; from: number; weight: number };
const DISHES: TDish[] = [
    { name: 'Gallo pinto con queso', items: ['pinto', 'queso'], price: 60, from: 0, weight: 3 },
    { name: 'Tajadas con queso', items: ['tajadas', 'queso'], price: 70, from: 0, weight: 3 },
    { name: 'Plato típico', items: ['pinto', 'tajadas', 'queso'], price: 100, from: 0, weight: 2 },
    { name: 'Vigorón', items: ['yuca', 'chicharron', 'repollo'], price: 90, from: 1, weight: 4 },
    { name: 'Tajadas con chicharrón', items: ['tajadas', 'chicharron', 'repollo'], price: 90, from: 1, weight: 2 },
    { name: 'Carne asada', items: ['carne', 'pinto', 'tajadas'], price: 140, from: 2, weight: 4 },
    { name: 'Carne con yuca', items: ['carne', 'yuca', 'repollo'], price: 130, from: 2, weight: 2 },
    { name: 'La Completa', items: ['carne', 'pinto', 'tajadas', 'queso'], price: 180, from: 3, weight: 3 },
];

type TStationInfo = { id: TStation; name: string; from: number; cook?: { time: number; burn: number } };
const STATIONS: TStationInfo[] = [
    { id: 'pinto', name: 'Pinto', from: 0 },
    { id: 'tajadas', name: 'Tajadas', from: 0, cook: { time: 4, burn: 7 } },
    { id: 'queso', name: 'Queso', from: 0, cook: { time: 3, burn: 6 } },
    { id: 'yuca', name: 'Yuca', from: 1 },
    { id: 'chicharron', name: 'Cerdo', from: 1 },
    { id: 'repollo', name: 'Repollo', from: 1 },
    { id: 'carne', name: 'Carne', from: 2, cook: { time: 5.5, burn: 7 } },
    { id: 'basura', name: 'Botar', from: 0 },
];
const NS = STATIONS.length;
const SW = W / NS;
const stationX = (i: number) => Math.round(SW * (i + 0.5));
const NSPOTS = 4;
const spotX = (i: number) => Math.round((W / NSPOTS) * (i + 0.5));

type TNight = { place: string; goal: number; length: number; spawn: [number, number]; patience: number; extra?: string };
const NIGHTS: TNight[] = [
    { place: 'Barrio San Judas, Managua', goal: 1300, length: 100, spawn: [5.5, 8], patience: 34 },
    { place: 'La Calzada, Granada', goal: 1700, length: 110, spawn: [5, 7.2], patience: 32 },
    { place: 'Malecón de Managua', goal: 1900, length: 115, spawn: [4.6, 6.8], patience: 31 },
    { place: 'Fiestas de Santo Domingo', goal: 2400, length: 120, spawn: [4, 6], patience: 29 },
    { place: 'La Gritería, León', goal: 2800, length: 125, spawn: [3.6, 5.4], patience: 27, extra: 'Más clientes que nunca' },
];

type TPage = { text: string; abuela: boolean };
const say = (text: string): TPage => ({ text, abuela: true });
const tell = (text: string): TPage => ({ text, abuela: false });
const STORY: TPage[][] = [
    [
        tell('Doña Tina lleva treinta años vendiendo fritanga en la esquina del barrio. Esta semana se torció la muñeca volteando tajadas.'),
        say('Mirá, mi amor: la fritanga no puede cerrar, los vecinos cuentan con nosotros. Esta semana te toca a vos.'),
        say('Yo te voy diciendo desde la silla. Vos cociná, servile a cada quien lo que pidió y que nadie se vaya enojado.'),
    ],
    [
        say('¡Nos fue bien, pues! Hoy llevamos el carretón a Granada, a la Calzada, que se llena de gente.'),
        say('Allá todo mundo pide vigorón: yuca, chicharrón y su ensaladita de repollo. Ya te destapé las ollas.'),
    ],
    [
        say('Te compré una parrilla, ¿ves? Esta noche nos vamos al malecón de Managua, frente al lago.'),
        say('La carne tarda en asarse. Ponela antes de que te la pidan... pero no la dejés quemar, que sale cara.'),
    ],
    [
        say('¡Fiestas de Santo Domingo! Los promesantes vienen cansados y con un hambre...'),
        say('Hoy sale La Completa: carne, gallo pinto, tajadas y queso. Viene mucha gente: andá ligero.'),
    ],
    [
        say('Llegó la Purísima. Nos vamos a León: esta noche es la Gritería y la calle se llena hasta la madrugada.'),
        say('¿Quién causa tanta alegría? ¡La fritanga de Doña Tina! Bueno... la tuya. Dale, que yo te miro.'),
    ],
];
const ENDING: TPage[] = [
    say('¡Mirá nada más! Toda la semana y la clientela más contenta que nunca.'),
    say('Ya tengo la muñeca buena, pero ¿sabés qué? La fritanga ahora es tuya. Yo me quedo de cajera.'),
    tell('FIN. ¡Gracias por jugar Fritanga Express!'),
];

const HAPPY = ['¡Riquísimo!', '¡Gracias, pues!', '¡Qué rico!', '¡Eso es!', '¡Chocho, qué bueno!', '¡Va pues!', '¡Mmm!'];
const ANGRY = ['¡Ideay, qué lento!', '¡Me voy, pues!', '¡Púchica, ya me voy!', '¡Mejor ceno en casa!'];
const WRONG = ['¡Eso no pedí!', '¿Y eso qué es?', '¡Yo no pedí eso!'];
const HURRY = ['¿Ya mero?', '¡Apurate, pues!', '¿Ideay?', 'Tengo hambre...'];

const SOUNDS = {
    sizzle: () =>
        sound(
            { len: 0.55, noise: () => 1, noiseTone: () => 0.9, env: (t) => (Math.sin(t * 220) > 0.2 ? 1 : 0.35) * Math.pow(1 - t, 1.4), vol: 0.16 },
            { len: 0.08, freq: sweep(500, 220), wave: 'tri', env: decay(2), vol: 0.2 },
        ),
    plop: () => sound({ len: 0.11, freq: sweep(520, 180, 0.6), wave: 'sine', env: decay(1.6), vol: 0.4 }, { len: 0.04, noise: () => 1, noiseTone: () => 0.4, env: decay(2), vol: 0.12 }),
    ding: () =>
        sound(
            { len: 0.6, freq: () => 1568, wave: 'sine', env: decay(2.2), vol: 0.16 },
            { len: 0.6, freq: () => 2349, wave: 'sine', env: decay(3), vol: 0.08 },
        ),
    bell: () => sound({ len: 0.3, freq: () => 2093, wave: 'sine', env: decay(2.5), vol: 0.08 }, { len: 0.3, freq: () => 2637, wave: 'sine', env: decay(3), vol: 0.05 }),
    burn: () =>
        sound(
            { len: 0.7, noise: () => 1, noiseTone: (t) => 0.95 - t * 0.6, env: (t) => (t < 0.05 ? t / 0.05 : Math.pow(1 - t, 1.2)), vol: 0.2 },
            { len: 0.4, freq: sweep(220, 90), wave: 'saw', env: decay(1.5), vol: 0.08 },
        ),
    cash: () =>
        sound(
            { len: 0.05, noise: () => 1, noiseTone: () => 0.9, env: decay(2), vol: 0.2 },
            { len: 0.32, freq: (t) => (t < 0.25 ? 1318 : 1760), duty: 0.25, env: (t) => Math.pow(1 - t, 0.8), vol: 0.1 },
            { len: 0.32, freq: (t) => (t < 0.25 ? 2637 : 3520), wave: 'sine', env: decay(1.5), vol: 0.06 },
        ),
    angry: () => sound({ len: 0.4, freq: sweep(300, 110), wave: 'saw', env: decay(1.2), vol: 0.14 }, { len: 0.4, freq: sweep(305, 112), wave: 'saw', env: decay(1.2), vol: 0.1 }),
    bin: () =>
        sound(
            { len: 0.25, noise: () => 1, noiseTone: () => 0.7, env: (t) => (Math.sin(t * 90) > 0 ? 1 : 0.3) * Math.pow(1 - t, 1.5), vol: 0.22 },
            { len: 0.15, freq: sweep(900, 600), wave: 'square', duty: 0.125, env: decay(2), vol: 0.05 },
        ),
    wrong: () =>
        sound(
            { len: 0.1, freq: () => 220, duty: 0.5, env: decay(1), vol: 0.12 },
            { len: 0.26, freq: (t) => (t < 0.55 ? 0 : 196), duty: 0.5, env: (t) => (t < 0.55 ? 0 : 1 - t), vol: 0.12 },
        ),
    win: SFX.clear,
    lose: () =>
        sound(
            ...[7, 5, 3, 0].map((k, i) => ({
                len: 0.16 * (i + 1) + (i === 3 ? 0.5 : 0.1),
                freq: (t: number) => (t * (0.16 * (i + 1) + (i === 3 ? 0.5 : 0.1)) < 0.16 * i ? 0 : 392 * Math.pow(2, k / 12)),
                wave: 'tri' as const,
                env: (t: number) => (t * (0.16 * (i + 1) + (i === 3 ? 0.5 : 0.1)) < 0.16 * i ? 0 : Math.pow(1 - t, 0.6)),
                vol: 0.22,
            })),
        ),
    blip: () => sound({ len: 0.05, freq: () => 880, duty: 0.25, env: decay(2), vol: 0.12 }),
    tick: () => sound({ len: 0.03, freq: () => 1200, duty: 0.25, env: decay(3), vol: 0.06 }),
    go: () => sound({ len: 0.18, freq: () => 1320, duty: 0.25, env: decay(1.2), vol: 0.14 }),
    nope: () => sound({ len: 0.12, freq: () => 140, duty: 0.5, env: decay(1.5), vol: 0.14 }),
};

type TState = 'title' | 'story' | 'intro' | 'play' | 'closing' | 'results' | 'ending';
type TSlot = { state: 'empty' | 'cooking' | 'ready' | 'burnt'; t: number; s: TSprite; glow: TSprite; barBack: TSprite; bar: TSprite; smokeT: number };
type TCust = {
    on: boolean;
    look: number;
    spot: number;
    x: number;
    tx: number;
    state: 'in' | 'wait' | 'out';
    happy: boolean;
    dish: number;
    pat: number;
    max: number;
    pop: number;
    hurried: boolean;
    sayT: number;
    eatT: number;
    s: TSprite;
    bubble: TSprite;
    icons: TSprite[];
    barBack: TSprite;
    bar: TSprite;
    say: TText;
    sayBack: TSprite;
};
type TPart = { s: TSprite; on: boolean; x: number; y: number; vx: number; vy: number; g: number; drag: number; life: number; max: number; grow: number; color: string; a: number };
type TFloat = { t: TText; on: boolean; y: number; life: number };

const N_LOOKS = 16;
const MOODS: TMood[] = ['normal', 'feliz', 'enojado', 'contento'];

export const Fritanga = () => {
    usePostProcess(bloom({ threshold: 0.82, intensity: 0.5, radius: 6 }));
    useScreenLook();
    useScreenOffset(MENU_PAD);
    const actions = useActions();
    const keys = useKeyboard();
    const pointer = usePointer();
    const scene = useScene();
    const input = useArcadeInput();
    const music = useBackgroundMusic(composeSong(FRITANGA_THEME, 61));
    const snd = Object.fromEntries(Object.entries(SOUNDS).map(([k, f]) => [k, useSound(f(), { volume: 0.9 })])) as Record<keyof typeof SOUNDS, ReturnType<typeof useSound>>;
    const sfx = (name: keyof typeof SOUNDS) => snd[name].play();
    // a key tapped between two frames never shows as held, so its press counts too
    const pressed = (d: 'left' | 'right' | 'up' | 'down') => input.pressed(d) || (actions.justPressed(d) && !input.held(d));

    // ---------- every texture (they can't be made from an update) ----------
    const tx = (p: TPixels, key: string) => createPixelTexture(p, { key: 'fritanga-' + key + '-' + H });
    const ITEMS: TItem[] = ['pinto', 'tajadas', 'queso', 'yuca', 'chicharron', 'repollo', 'carne'];
    const looks: TLook[] = Array.from({ length: N_LOOKS }, (_, i) => makeLook(i + 1));
    const tex = {
        streets: NIGHTS.map((_, i) => tx(drawStreet(W, CT - TOP + 8, CT - TOP, i), 'street' + i)),
        awning: tx(drawAwning(W), 'awning'),
        counter: tx(drawCounter(W, COUNTER_H), 'counter'),
        kitchen: tx(drawKitchen(W, KH), 'kitchen'),
        plate: tx(drawPlate(), 'plate'),
        item: Object.fromEntries(ITEMS.map((it) => [it, tx(drawItem(it), 'item-' + it)])) as Record<TItem, TTexture>,
        raw: Object.fromEntries(ITEMS.map((it) => [it, tx(drawItem(it, 'crudo'), 'raw-' + it)])) as Record<TItem, TTexture>,
        station: STATIONS.map((s) => tx(drawStation(s.id), 'station-' + s.id)),
        cloth: tx(drawCloth(), 'cloth'),
        bubble: [2, 3, 4].map((n) => tx(drawBubble(n), 'bubble' + n)),
        people: looks.map((l, i) => Object.fromEntries(MOODS.map((m) => [m, tx(drawPerson(l, m), 'person' + i + m)])) as Record<TMood, TTexture>),
        abuela: Object.fromEntries(MOODS.map((m) => [m, tx(drawPerson(ABUELA, m), 'abuela' + m)])) as Record<TMood, TTexture>,
        glow: tx(drawGlow(16), 'glow'),
        dot: tx(drawDot(), 'dot'),
        puff: tx(drawPuff(), 'puff'),
        coin: tx(drawCoin(), 'coin'),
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

    // ---------- the stall ----------
    const street = createSprite({ texture: tex.streets[0]!, anchor: { x: 0, y: 0 }, transform: { y: TOP }, zIndex: -50 });
    const lights = bulbs(W).map((b, i) => ({
        s: createSprite({ texture: tex.glow, blend: 'additive', transform: { x: b.x, y: TOP + b.y, scaleX: 0.55, scaleY: 0.55 }, zIndex: 61 }),
        dot: createSprite({ width: 3, height: 4, transform: { x: b.x, y: TOP + b.y + 1 }, zIndex: 62 }),
        color: BULB_COLORS[i % BULB_COLORS.length]!,
        phase: Math.random() * TAU,
    }));
    lights.forEach((l) => tint(l.dot, l.color));
    // the wire the bulbs hang from
    bulbs(W).forEach((b, i, all) => {
        const next = all[i + 1];
        if (!next) return;
        const len = Math.hypot(next.x - b.x, next.y - b.y);
        createSprite({ width: len, height: 1, anchor: { x: 0, y: 0.5 }, transform: { x: b.x, y: TOP + b.y - 1, rotation: Math.atan2(next.y - b.y, next.x - b.x) }, tint: '#2a1a20', zIndex: 60 });
    });
    createSprite({ texture: tex.awning, anchor: { x: 0, y: 0 }, transform: { y: TOP + 9 }, zIndex: 60 });
    createSprite({ texture: tex.counter, anchor: { x: 0, y: 0 }, transform: { y: CT }, zIndex: 0 });
    createSprite({ texture: tex.kitchen, anchor: { x: 0, y: 0 }, transform: { y: KY }, zIndex: -2 });

    // ---------- the stations ----------
    const stations = STATIONS.map((info, i) => {
        const x = stationX(i);
        const s = createSprite({ texture: tex.station[i]!, transform: { x, y: STATION_Y }, zIndex: 5 });
        const cloth = createSprite({ texture: tex.cloth, transform: { x, y: STATION_Y }, zIndex: 9, visible: false });
        const label = createText({ text: info.name, anchor: { x: 0.5, y: 0 }, transform: { x, y: SHELF + 4 }, tint: '#f4ece0', zIndex: 8, font: 'nacatamalon:thin' });
        const key = MOBILE ? null : createText({ text: String(i + 1), anchor: { x: 0, y: 0 }, transform: { x: x - SW / 2 + 3, y: KY + 3 }, tint: '#8a8098', zIndex: 8, font: 'nacatamalon:thin' });
        const slots: TSlot[] = info.cook
            ? [-1, 1].map((k) => ({
                  state: 'empty' as const,
                  t: 0,
                  s: createSprite({ texture: tex.raw[info.id as TItem], transform: { x: x + k * 10, y: STATION_Y - (info.id === 'carne' ? 4 : 1) }, zIndex: 6, visible: false }),
                  glow: createSprite({ texture: tex.glow, blend: 'additive', transform: { x: x + k * 10, y: STATION_Y - 2, scaleX: 0.7, scaleY: 0.7 }, zIndex: 7, visible: false }),
                  barBack: createSprite({ width: 16, height: 3, anchor: { x: 0, y: 0.5 }, transform: { x: x + k * 10 - 8, y: STATION_Y + 9 }, tint: '#1a1018', zIndex: 7, visible: false }),
                  bar: createSprite({ width: 1, height: 1, anchor: { x: 0, y: 0.5 }, transform: { x: x + k * 10 - 7, y: STATION_Y + 9 }, zIndex: 8, visible: false }),
                  smokeT: 0,
              }))
            : [];
        return { info, x, s, cloth, label, key, slots, bump: 0 };
    });
    const cursorGlow = createSprite({ width: SW - 2, height: KH - 2, anchor: { x: 0.5, y: 0 }, transform: { y: KY + 1 }, blend: 'additive', zIndex: 4 });
    const cursorArrow = createText({ text: '▼', anchor: { x: 0.5, y: 0.5 }, zIndex: 9 });

    // ---------- the plate ----------
    const PLATE_X = W / 2;
    const PLATE_Y = CT + 4;
    const plateSprite = createSprite({ texture: tex.plate, transform: { x: PLATE_X, y: PLATE_Y }, zIndex: 2 });
    const OFFS: [number, number][] = [
        [-14, -3],
        [0, -5],
        [14, -3],
        [0, 1],
    ];
    const plateItems = OFFS.map(([dx, dy]) => createSprite({ texture: tex.item.pinto, transform: { x: PLATE_X + dx, y: PLATE_Y + dy - 2 }, zIndex: 3, visible: false }));
    const plateHint = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: PLATE_X, y: PLATE_Y + 6 }, tint: '#fff8ec', zIndex: 4, font: 'nacatamalon:thin' });
    // the plate on its way to a customer
    const flyPlate = createSprite({ texture: tex.plate, zIndex: 30, visible: false });
    const flyItems = OFFS.map(() => createSprite({ texture: tex.item.pinto, zIndex: 31, visible: false }));
    let fly = { t: -1, x0: 0, y0: 0, x1: 0, y1: 0, n: 0 };

    // ---------- the customers ----------
    const custs: TCust[] = Array.from({ length: NSPOTS + 2 }, () => {
        const icons = [0, 1, 2, 3].map(() => createSprite({ texture: tex.item.pinto, zIndex: -8, visible: false }));
        return {
            on: false, look: 0, spot: 0, x: 0, tx: 0, state: 'in' as const, happy: false, dish: 0, pat: 1, max: 1, pop: 0, hurried: false, sayT: 0, eatT: 0,
            s: createSprite({ texture: tex.people[0]!.normal, anchor: { x: 0.5, y: 1 }, zIndex: -20, visible: false }),
            bubble: createSprite({ texture: tex.bubble[0]!, anchor: { x: 0.5, y: 1 }, zIndex: -10, visible: false }),
            icons,
            barBack: createSprite({ width: 1, height: 3, anchor: { x: 0, y: 0.5 }, tint: '#3a2a2a', zIndex: -9, visible: false }),
            bar: createSprite({ width: 1, height: 3, anchor: { x: 0, y: 0.5 }, zIndex: -8, visible: false }),
            say: createText({ text: '', anchor: { x: 0.5, y: 1 }, tint: C.ink, zIndex: -6, visible: false, font: 'nacatamalon:thin' }),
            sayBack: createSprite({ width: 1, height: 11, anchor: { x: 0.5, y: 1 }, tint: '#fff8ec', zIndex: -7, visible: false }),
        };
    });

    // ---------- effects ----------
    const parts: TPart[] = Array.from({ length: 160 }, () => ({
        s: createSprite({ texture: tex.dot, zIndex: 40, visible: false }),
        on: false, x: 0, y: 0, vx: 0, vy: 0, g: 0, drag: 0, life: 0, max: 1, grow: 0, color: '#ffffff', a: 1,
    }));
    const part = (texture: TTexture, x: number, y: number, vx: number, vy: number, o: { g?: number; drag?: number; life?: number; color?: string; add?: boolean; scale?: number; grow?: number; z?: number; a?: number } = {}) => {
        const p = parts.find((q) => !q.on);
        if (!p) return;
        Object.assign(p, { on: true, x, y, vx, vy, g: o.g ?? 0, drag: o.drag ?? 0, life: o.life ?? 0.8, max: o.life ?? 0.8, grow: o.grow ?? 0, color: o.color ?? '#ffffff', a: o.a ?? 1 });
        p.s.texture = texture;
        p.s.blend = o.add ? 'additive' : 'alpha';
        p.s.zIndex = o.z ?? 40;
        p.s.transform.scaleX = p.s.transform.scaleY = o.scale ?? 1;
        p.s.visible = true;
        tint(p.s, p.color, p.a);
    };
    const floats: TFloat[] = Array.from({ length: 8 }, () => ({
        t: createText({ text: '', anchor: { x: 0.5, y: 0.5 }, zIndex: 50, visible: false }),
        on: false, y: 0, life: 0,
    }));
    const float = (text: string, x: number, y: number, color: string) => {
        const f = floats.find((q) => !q.on) ?? floats[0]!;
        f.on = true;
        f.life = 1.1;
        f.y = y;
        f.t.text = text;
        f.t.transform.x = Math.max(measureText(text).width / 2 + 2, Math.min(W - measureText(text).width / 2 - 2, x));
        f.t.visible = true;
        tint(f.t, color);
    };
    let shake = 0;

    // ---------- the HUD ----------
    createSprite({ width: W, height: 11, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: '#160a10', zIndex: 70 });
    const hudMoney = createText({ text: '', anchor: { x: 0, y: 0 }, transform: { x: 4, y: TOP + 2 }, tint: C.gold, zIndex: 71 });
    const hudGoal = createText({ text: '', anchor: { x: 0, y: 0 }, transform: { x: 60, y: TOP + 2 }, tint: '#c8b8a8', zIndex: 71, font: 'nacatamalon:thin' });
    const hudClock = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: TOP + 2 }, tint: '#ffffff', zIndex: 71 });
    const hudStars = createText({ text: '', anchor: { x: 1, y: 0 }, transform: { x: W - 4, y: TOP + 2 }, tint: C.gold, zIndex: 71 });
    const hudStreak = createText({ text: '', anchor: { x: 1, y: 0 }, transform: { x: W - 40, y: TOP + 2 }, tint: C.mint, zIndex: 71, font: 'nacatamalon:thin' });
    const hint = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: CT - 12 }, tint: '#ffffff', zIndex: 72, font: 'nacatamalon:thin' });
    const hintBack = createSprite({ width: 1, height: 11, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: CT - 13 }, tint: 'rgba(22,10,16,0.8)', zIndex: 71 });
    const hudBits: (TSprite | TText)[] = [hudMoney, hudGoal, hudClock, hudStars, hudStreak];

    // ---------- overlays ----------
    const MID = TOP + H / 2;
    const shade = createSprite({ width: W, height: H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(10,6,18,0.7)', zIndex: 80, visible: false });
    const big = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: TOP + 40 }, tint: C.gold, zIndex: 84 });
    const bigShadow = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 + 2, y: TOP + 42 }, tint: C.ink, zIndex: 83 });
    const sub = createText({ text: '', style: { maxWidth: 320, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: TOP + 64 }, tint: C.cream, zIndex: 84 });
    const info = createText({ text: '', style: { maxWidth: 330, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: TOP + 90 }, tint: '#ffd9a0', zIndex: 84, font: 'nacatamalon:thin' });
    const prompt2 = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: TOP + H - 14 }, tint: '#c8b8e0', zIndex: 84, font: 'nacatamalon:thin' });
    const menuLines = [0, 1, 2, 3].map(() => createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 0 }, tint: '#ffffff', zIndex: 92, visible: false }));
    // icons of new dishes (night card) or of every dish (the recipes)
    const recipeRows = DISHES.map(() => ({
        icons: [0, 1, 2, 3].map(() => createSprite({ texture: tex.item.pinto, zIndex: 90, visible: false })),
        name: createText({ text: '', anchor: { x: 0, y: 0.5 }, tint: '#ffffff', zIndex: 90, visible: false, font: 'nacatamalon:thin' }),
        price: createText({ text: '', anchor: { x: 1, y: 0.5 }, tint: C.gold, zIndex: 90, visible: false, font: 'nacatamalon:thin' }),
    }));

    // the title
    const titleShadow = createText({ text: 'FRITANGA', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 + 2, y: 0 }, tint: '#3a0a08', zIndex: 91 });
    const titleText = createText({ text: 'FRITANGA', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 0 }, tint: C.orange, zIndex: 92 });
    const titleSub = createText({ text: 'express', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 0 }, tint: C.gold, zIndex: 92 });
    const titleBlurb = createText({
        text: 'Doña Tina se torció la muñeca y te deja su fritanga una semana. Cociná, serví y que nadie se vaya con hambre.',
        style: { maxWidth: 300, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 0 }, tint: '#f0e0d0', zIndex: 92, font: 'nacatamalon:thin',
    });
    const titleRec = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 0 }, tint: '#ffe9a0', zIndex: 92, font: 'nacatamalon:thin' });
    const titleFood = (['carne', 'pinto', 'tajadas', 'queso', 'yuca', 'chicharron', 'repollo'] as TItem[]).map((it) => createSprite({ texture: tex.item[it], zIndex: 92 }));
    const titleBits: (TSprite | TText)[] = [titleShadow, titleText, titleSub, titleBlurb, titleRec, ...titleFood];

    // the abuela talking
    const storyFace = createSprite({ texture: tex.abuela.feliz, anchor: { x: 0.5, y: 1 }, transform: { x: 64, y: 0, scaleX: 2, scaleY: 2 }, zIndex: 90 });
    const storyBox = createSprite({ width: W - 20, height: 64, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 0 }, tint: 'rgba(24,12,20,0.94)', zIndex: 89 });
    const storyEdge = createSprite({ width: W - 16, height: 68, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 0 }, tint: C.orange, zIndex: 88 });
    const storyName = createText({ text: 'Doña Tina', anchor: { x: 0, y: 0 }, transform: { x: 20, y: 0 }, tint: C.orange, zIndex: 91 });
    const storyText = createText({ text: '', style: { maxWidth: W - 40 }, anchor: { x: 0, y: 0 }, transform: { x: 20, y: 0 }, tint: C.cream, zIndex: 91 });
    const storyBits: (TSprite | TText)[] = [storyFace, storyBox, storyEdge, storyName, storyText];

    // ---------- the game ----------
    const st = fritangaStore.state;
    let state: TState = 'title';
    let stateTime = 0;
    let t = 0;
    let paused = false;
    let recipes = false;
    let pauseSel = 0;
    let titleSel = 0;
    let titleNight = Math.min(4, st.noches);
    let night = 0;
    let libre = false;
    let pages: TPage[] = [];
    let page = 0;
    let typed = 0;
    let afterStory: () => void = () => {};

    let cursor = 0;
    let plate: TItem[] = [];
    let plateBump = 0;
    let money = 0;
    let tips = 0;
    let served = 0;
    let angry = 0;
    let stars = 3;
    let streak = 0;
    let bestStreak = 0;
    let clock = 0;
    let spawnT = 0;
    let lookBag: number[] = [];
    let passed = false;
    let hintT = 0;
    let lastMouse = { x: -1, y: -1 };
    let botT = 0;

    const nightInfo = (): TNight => (libre ? { place: 'Noche libre', goal: 0, length: 0, spawn: [4.5, 6.5], patience: 30 } : NIGHTS[night]!);
    /** The night whose stations and dishes are open (the endless night has them all). */
    const level = () => (libre ? 4 : night);
    const unlocked = (i: number) => STATIONS[i]!.from <= level();
    const nightLen = () => (CORTA ? 25 : nightInfo().length);

    const resetStations = () => {
        for (const s of stations) {
            for (const sl of s.slots) {
                sl.state = 'empty';
                sl.t = 0;
            }
            s.cloth.visible = !unlocked(STATIONS.indexOf(s.info));
            s.label.tint.a = s.cloth.visible ? 0.4 : 1;
        }
    };
    const clearCustomers = () => {
        for (const c of custs) {
            c.on = false;
            c.s.visible = c.bubble.visible = c.bar.visible = c.barBack.visible = c.say.visible = c.sayBack.visible = false;
            c.icons.forEach((i) => (i.visible = false));
        }
    };

    const startNight = () => {
        state = 'play';
        stateTime = 0;
        street.texture = tex.streets[libre ? 3 : night]!;
        plate = [];
        money = tips = served = angry = streak = bestStreak = 0;
        stars = 3;
        clock = 0;
        spawnT = 0.6;
        cursor = 0;
        passed = false;
        hintT = !libre && night === 0 ? 9 : 0;
        fly.t = -1;
        resetStations();
        clearCustomers();
        music.fade(1, 0.4);
        sfx('go');
    };

    const showStory = (list: TPage[], then: () => void) => {
        state = 'story';
        stateTime = 0;
        pages = list;
        page = 0;
        typed = 0;
        afterStory = then;
    };
    const showIntro = () => {
        state = 'intro';
        stateTime = 0;
        street.texture = tex.streets[night]!;
        resetStations();
        clearCustomers();
    };
    const beginStory = (n: number) => {
        libre = false;
        night = n;
        street.texture = tex.streets[n]!;
        resetStations();
        if (START_PLAY) startNight();
        else showStory(STORY[n]!, showIntro);
    };

    // ---------- customers ----------
    const dishesNow = () => DISHES.map((d, i) => ({ d, i })).filter(({ d }) => d.from <= level());
    const pickDish = () => {
        const list = dishesNow();
        const w = list.map(({ d }) => d.weight * (d.from === level() && level() > 0 ? 1.6 : 1));
        let r = Math.random() * w.reduce((a, b) => a + b, 0);
        for (let k = 0; k < list.length; k++) {
            r -= w[k]!;
            if (r <= 0) return list[k]!.i;
        }
        return list[0]!.i;
    };
    const nextLook = () => {
        if (!lookBag.length) lookBag = Array.from({ length: N_LOOKS }, (_, i) => i).sort(() => Math.random() - 0.5);
        return lookBag.pop()!;
    };
    /** Patience in seconds for a new customer (the endless night gets less and less patient). */
    const patienceNow = () => (libre ? Math.max(17, 30 - stateTime / 18) : nightInfo().patience);
    const spawnGap = () => {
        const [a, b] = nightInfo().spawn;
        if (libre) {
            const k = Math.max(0.42, 1 - stateTime / 240);
            return rnd(a, b) * k;
        }
        // the rush hour, in the middle of the night
        const f = clock / nightLen();
        return rnd(a, b) * (f > 0.35 && f < 0.75 ? 0.72 : 1);
    };
    const spawn = () => {
        const used = custs.filter((c) => c.on && c.state !== 'out').map((c) => c.spot);
        const free = [0, 1, 2, 3].filter((s) => !used.includes(s) && !custs.some((c) => c.on && c.state === 'out' && Math.abs(c.x - spotX(s)) < 30));
        const c = custs.find((q) => !q.on);
        if (!free.length || !c) return false;
        const spot = pick(free);
        const fromLeft = spot < 2;
        Object.assign(c, {
            on: true, look: nextLook(), spot, x: fromLeft ? -24 : W + 24, tx: spotX(spot), state: 'in', happy: false, dish: pickDish(),
            pat: patienceNow(), max: patienceNow(), pop: 0, hurried: false, sayT: 0, eatT: 0,
        });
        const n = DISHES[c.dish]!.items.length;
        c.bubble.texture = tex.bubble[n - 2]!;
        c.s.visible = true;
        c.say.visible = c.sayBack.visible = false;
        return true;
    };
    const talk = (c: TCust, text: string, time = 1.6) => {
        c.say.text = text;
        c.sayT = time;
    };
    const leave = (c: TCust, happy: boolean) => {
        c.state = 'out';
        c.happy = happy;
        c.tx = c.spot < 2 ? -30 : W + 30;
        c.eatT = happy ? 0.5 : 0.35;
    };

    const goal = () => nightInfo().goal;

    // ---------- the plate and the stoves ----------
    const bump = (i: number) => (stations[i]!.bump = 0.15);
    const nope = (text: string, x: number) => {
        sfx('nope');
        float(text, x, STATION_Y - 26, '#ff9a8a');
    };
    const addToPlate = (it: TItem, x: number) => {
        plate.push(it);
        plateBump = 0.18;
        sfx('plop');
        for (let k = 0; k < 5; k++) part(tex.dot, x + rnd(-6, 6), STATION_Y - 6, rnd(-20, 20), rnd(-50, -20), { g: 90, life: 0.4, color: '#fff0c0', add: true });
    };
    const use = (i: number) => {
        const s = stations[i]!;
        bump(i);
        if (!unlocked(i)) return nope('Cerrado', s.x);
        if (s.info.id === 'basura') {
            // a burnt piece is thrown out first, then the plate
            if (!plate.length) return nope('Plato vacío', s.x);
            plate = [];
            sfx('bin');
            streak = 0;
            float('¡A la basura!', s.x, STATION_Y - 26, '#c8b8a8');
            return;
        }
        const it = s.info.id as TItem;
        if (!s.info.cook) {
            if (plate.includes(it)) return nope('Ya tiene', s.x);
            if (plate.length >= 4) return nope('Plato lleno', s.x);
            addToPlate(it, s.x);
            return;
        }
        const ready = s.slots.find((q) => q.state === 'ready');
        const burnt = s.slots.find((q) => q.state === 'burnt');
        const empty = s.slots.find((q) => q.state === 'empty');
        if (ready && !plate.includes(it) && plate.length < 4) {
            ready.state = 'empty';
            addToPlate(it, ready.s.transform.x);
        } else if (burnt) {
            burnt.state = 'empty';
            sfx('bin');
            float('¡Quemado!', s.x, STATION_Y - 26, '#c8b8a8');
            for (let k = 0; k < 6; k++) part(tex.puff, burnt.s.transform.x + rnd(-4, 4), STATION_Y - 4, rnd(-10, 10), rnd(-30, -10), { life: 0.8, color: '#3a3038', grow: 1, a: 0.8 });
        } else if (empty) {
            empty.state = 'cooking';
            empty.t = 0;
            sfx('sizzle');
            for (let k = 0; k < 6; k++) part(tex.dot, empty.s.transform.x + rnd(-6, 6), STATION_Y - 4, rnd(-30, 30), rnd(-60, -20), { g: 160, life: 0.35, color: '#ffe080', add: true });
        } else if (ready && plate.includes(it)) nope('Ya tiene', s.x);
        else if (ready) nope('Plato lleno', s.x);
        else nope('Esperá...', s.x);
    };

    const sameSet = (a: TItem[], b: TItem[]) => a.length === b.length && a.every((x) => b.includes(x));
    const serveTo = (c: TCust) => {
        const d = DISHES[c.dish]!;
        const frac = Math.max(0, c.pat / c.max);
        streak++;
        bestStreak = Math.max(bestStreak, streak);
        const tip = Math.round((d.price * 0.4 * frac) / 5) * 5 + Math.min(5, streak - 1) * 5;
        money += d.price + tip;
        tips += tip;
        served++;
        // the plate flies over to them
        fly = { t: 0, x0: PLATE_X, y0: PLATE_Y, x1: c.x, y1: CT - 30, n: plate.length };
        plate.forEach((it, k) => (flyItems[k]!.texture = tex.item[it]));
        plate = [];
        leave(c, true);
        talk(c, pick(HAPPY), 1.4);
        sfx('cash');
        float('+C$' + (d.price + tip), c.x, CT - 66, C.gold);
        if (streak >= 3) float('¡Racha x' + streak + '!', c.x, CT - 78, C.mint);
        for (let k = 0; k < 8; k++) part(tex.coin, c.x + rnd(-6, 6), CT - 40, rnd(-50, 50), rnd(-110, -60), { g: 300, life: 0.8, z: 45 });
    };
    const serve = (target?: TCust) => {
        if (!plate.length) {
            if (target) return;
            return nope('Plato vacío', PLATE_X);
        }
        const waiting = custs.filter((c) => c.on && c.state === 'wait');
        if (target) {
            if (sameSet(plate, DISHES[target.dish]!.items)) serveTo(target);
            else {
                sfx('wrong');
                target.pat -= target.max * 0.12;
                talk(target, pick(WRONG), 1.4);
                streak = 0;
            }
            return;
        }
        const ok = waiting.filter((c) => sameSet(plate, DISHES[c.dish]!.items)).sort((a, b) => a.pat - b.pat);
        if (!ok.length) {
            sfx('wrong');
            float('Nadie pidió eso', PLATE_X, PLATE_Y - 16, '#ff9a8a');
            return;
        }
        serveTo(ok[0]!);
    };

    const endNight = () => {
        state = 'results';
        stateTime = 0;
        clearCustomers();
        if (libre) {
            passed = false;
            if (!AUTO && money > st.libre)
                fritangaStore.set((s) => {
                    s.libre = money;
                });
            sfx('lose');
        } else {
            passed = stars > 0 && money >= goal();
            if (!AUTO)
                fritangaStore.set((s) => {
                    if (passed) s.noches = Math.max(s.noches, night + 1);
                    s.record = Math.max(s.record, money);
                });
            sfx(passed ? 'win' : 'lose');
        }
        music.fade(0.35, 0.4);
    };

    // ---------- the computer playing (for tests) ----------
    const bot = (dt: number) => {
        botT -= dt;
        if (botT > 0) return;
        // about as quick as a person: a step takes a moment, a choice a little more
        botT = 0.34;
        const goTo = (i: number, then: () => void) => {
            if (cursor !== i) {
                cursor += Math.sign(i - cursor);
                sfx('tick');
                botT = 0.15;
                return;
            }
            then();
        };
        const stationOf = (it: TItem) => STATIONS.findIndex((s) => s.id === it);
        // throw out what has burnt
        const burnt = stations.findIndex((s) => s.slots.some((q) => q.state === 'burnt'));
        const waiting = custs.filter((c) => c.on && c.state === 'wait').sort((a, b) => a.pat - b.pat);
        const target = waiting[0];
        if (!target) {
            if (burnt >= 0) goTo(burnt, () => use(burnt));
            return;
        }
        const want = DISHES[target.dish]!.items;
        if (plate.some((it) => !want.includes(it))) {
            // maybe someone else wants exactly this
            if (waiting.some((c) => sameSet(plate, DISHES[c.dish]!.items))) return serve();
            return goTo(NS - 1, () => use(NS - 1));
        }
        const missing = want.filter((it) => !plate.includes(it));
        if (!missing.length) return serve();
        if (burnt >= 0) return goTo(burnt, () => use(burnt));
        // what's ready, or can just be scooped
        const now = missing.find((it) => !STATIONS[stationOf(it)]!.cook || stations[stationOf(it)]!.slots.some((q) => q.state === 'ready'));
        // start what everybody waiting needs from the stove
        for (const c of waiting)
            for (const it of DISHES[c.dish]!.items) {
                const i = stationOf(it);
                const s = stations[i]!;
                if (!s.info.cook) continue;
                const need = waiting.filter((w) => DISHES[w.dish]!.items.includes(it)).length - (plate.includes(it) ? 1 : 0);
                const going = s.slots.filter((q) => q.state === 'cooking' || q.state === 'ready').length;
                if (going < Math.min(2, need) && s.slots.some((q) => q.state === 'empty') && (!now || Math.abs(i - cursor) <= 1)) return goTo(i, () => use(i));
            }
        if (now) {
            const i = stationOf(now);
            return goTo(i, () => use(i));
        }
        // wait by the stove that's needed next
        const next = stationOf(missing[0]!);
        if (cursor !== next) goTo(next, () => {});
    };

    // ---------- drawing ----------
    const updateParts = (dt: number) => {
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
            p.s.transform.x = p.x;
            p.s.transform.y = p.y;
            if (p.grow) p.s.transform.scaleX = p.s.transform.scaleY = 1 + (1 - p.life / p.max) * p.grow;
            const v = col(p.color);
            p.s.tint.a = v.a * p.a * Math.min(1, (p.life / p.max) * 2.5);
        }
        for (const f of floats) {
            if (!f.on) continue;
            f.life -= dt;
            f.y -= dt * 18;
            f.t.transform.y = f.y;
            f.t.tint.a = Math.min(1, f.life * 2.5);
            if (f.life <= 0) {
                f.on = false;
                f.t.visible = false;
            }
        }
    };

    const updateStations = (dt: number, live: boolean) => {
        stations.forEach((s, i) => {
            s.bump = Math.max(0, s.bump - dt);
            const k = 1 + Math.sin((s.bump / 0.15) * Math.PI) * 0.08;
            s.s.transform.scaleX = s.s.transform.scaleY = k;
            const on = unlocked(i);
            // steam from the pots
            if (on && (s.info.id === 'pinto' || s.info.id === 'yuca') && Math.random() < dt * 3) part(tex.puff, s.x + rnd(-10, 10), STATION_Y - 8, rnd(-4, 4), rnd(-22, -12), { life: 1.2, grow: 1.2, a: 0.35, z: 20 });
            for (const sl of s.slots) {
                const cook = s.info.cook!;
                if (live && (sl.state === 'cooking' || sl.state === 'ready')) {
                    sl.t += dt;
                    if (sl.state === 'cooking' && sl.t >= cook.time) {
                        sl.state = 'ready';
                        sfx('ding');
                        for (let n = 0; n < 6; n++) part(tex.dot, sl.s.transform.x, STATION_Y - 4, rnd(-40, 40), rnd(-60, -20), { drag: 4, life: 0.5, color: '#fff4a0', add: true });
                    } else if (sl.state === 'ready' && sl.t >= cook.time + cook.burn) {
                        sl.state = 'burnt';
                        sfx('burn');
                        shake = Math.max(shake, 0.12);
                    }
                }
                const shown = sl.state !== 'empty';
                sl.s.visible = shown;
                sl.barBack.visible = sl.bar.visible = sl.state === 'cooking' || sl.state === 'ready';
                sl.glow.visible = sl.state === 'ready';
                if (!shown) continue;
                const it = s.info.id as TItem;
                const f = sl.t / cook.time;
                sl.s.texture = sl.state === 'cooking' && f < 0.6 ? tex.raw[it] : tex.item[it];
                // sizzling: the piece jitters a little on the heat
                sl.s.transform.y = STATION_Y - (it === 'carne' ? 4 : 1) + (sl.state === 'cooking' || sl.state === 'ready' ? Math.sin(t * 30 + sl.s.transform.x) * 0.4 : 0);
                if (sl.state === 'burnt') tint(sl.s, '#3a2a24');
                else if (sl.state === 'cooking' && f >= 0.6) tint(sl.s, '#ffe8c8');
                else tint(sl.s, '#ffffff');
                if (sl.state === 'cooking') {
                    sl.bar.transform.scaleX = Math.max(1, 14 * f);
                    tint(sl.bar, '#6ae07a');
                } else if (sl.state === 'ready') {
                    const left = 1 - (sl.t - cook.time) / cook.burn;
                    sl.bar.transform.scaleX = Math.max(1, 14 * left);
                    const danger = left < 0.4;
                    tint(sl.bar, danger ? (Math.floor(t * 8) % 2 ? '#ff3a2a' : '#ffd23f') : '#ffd23f');
                    tint(sl.glow, danger ? '#ff6a3a' : '#fff0a0', 0.35 + Math.sin(t * 8) * 0.15);
                }
                // smoke: thin while cooking, thick and dark when it burns
                sl.smokeT -= dt;
                if (sl.smokeT <= 0) {
                    const burning = sl.state === 'burnt' || (sl.state === 'ready' && sl.t > cook.time + cook.burn * 0.6);
                    sl.smokeT = burning ? 0.1 : 0.35;
                    part(tex.puff, sl.s.transform.x + rnd(-4, 4), STATION_Y - 8, rnd(-5, 5), rnd(-28, -14), { life: 1, grow: 1.4, color: burning ? '#4a4048' : '#e8e0e0', a: burning ? 0.7 : 0.3, z: 20 });
                }
            }
        });
        const cx = stationX(cursor);
        const inPlay = state === 'play' || state === 'closing';
        cursorGlow.visible = cursorArrow.visible = inPlay && !paused;
        cursorGlow.transform.x = cx;
        tint(cursorGlow, unlocked(cursor) ? '#ffd23f' : '#8a8098', 0.12 + Math.sin(t * 6) * 0.04);
        cursorArrow.transform.x = cx;
        cursorArrow.transform.y = KY + 6 + Math.sin(t * 7) * 1.5;
        tint(cursorArrow, C.gold);
    };

    const renderPlate = (dt: number) => {
        plateBump = Math.max(0, plateBump - dt);
        const k = 1 + Math.sin((plateBump / 0.18) * Math.PI) * 0.1;
        plateSprite.transform.scaleX = plateSprite.transform.scaleY = k;
        plateItems.forEach((s, i) => {
            const it = plate[i];
            s.visible = !!it;
            if (it) {
                s.texture = tex.item[it];
                s.transform.scaleX = s.transform.scaleY = k;
            }
        });
        const inPlay = state === 'play' || state === 'closing';
        plateSprite.visible = inPlay || state === 'intro';
        // a plate that matches someone's order sparkles
        const match = plate.length > 0 && custs.some((c) => c.on && c.state === 'wait' && sameSet(plate, DISHES[c.dish]!.items));
        plateHint.visible = inPlay && match && !paused;
        plateHint.text = MOBILE ? '¡Listo! B: servir' : '¡Listo! Shift o ↑: servir';
        plateHint.transform.y = PLATE_Y + 6;
        tint(plateHint, Math.floor(t * 4) % 2 ? '#ffffff' : C.gold);
        if (match && Math.random() < dt * 8) part(tex.dot, PLATE_X + rnd(-20, 20), PLATE_Y + rnd(-6, 2), 0, -12, { life: 0.5, color: '#fff4a0', add: true, z: 4 });
        // the plate flying to a customer
        if (fly.t >= 0) {
            fly.t += dt / 0.28;
            const f = Math.min(1, fly.t);
            const x = fly.x0 + (fly.x1 - fly.x0) * f;
            const y = fly.y0 + (fly.y1 - fly.y0) * f - Math.sin(f * Math.PI) * 18;
            const s = 1 - f * 0.4;
            flyPlate.visible = true;
            flyPlate.transform.x = x;
            flyPlate.transform.y = y;
            flyPlate.transform.scaleX = flyPlate.transform.scaleY = s;
            flyItems.forEach((it, i) => {
                it.visible = i < fly.n;
                it.transform.x = x + OFFS[i]![0] * s;
                it.transform.y = y + (OFFS[i]![1] - 2) * s;
                it.transform.scaleX = it.transform.scaleY = s;
            });
            if (fly.t >= 1) {
                fly.t = -1;
                flyPlate.visible = false;
                flyItems.forEach((it) => (it.visible = false));
            }
        }
    };

    const updateCustomers = (dt: number, live: boolean) => {
        for (const c of custs) {
            if (!c.on) continue;
            const d = DISHES[c.dish]!;
            if (c.state === 'in') {
                c.x += Math.sign(c.tx - c.x) * Math.min(Math.abs(c.tx - c.x), 150 * dt);
                if (Math.abs(c.x - c.tx) < 0.5) {
                    c.state = 'wait';
                    c.pop = 0.25;
                    sfx('bell');
                }
            } else if (c.state === 'wait') {
                if (live && !DIOS) c.pat -= dt;
                if (!c.hurried && c.pat < c.max * 0.3) {
                    c.hurried = true;
                    talk(c, pick(HURRY), 1.5);
                }
                if (c.pat <= 0) {
                    leave(c, false);
                    talk(c, pick(ANGRY), 1.6);
                    sfx('angry');
                    shake = 0.25;
                    stars = Math.max(0, stars - 1);
                    angry++;
                    streak = 0;
                    for (let k = 0; k < 6; k++) part(tex.puff, c.x + rnd(-8, 8), CT - 40, rnd(-20, 20), rnd(-30, -10), { life: 0.7, color: '#ff5a3c', grow: 0.8, a: 0.8 });
                    if (!libre) float('-★', c.x, CT - 60, '#ff5a3c');
                }
            } else {
                c.eatT -= dt;
                if (c.eatT <= 0) c.x += Math.sign(c.tx - c.x) * 130 * dt;
                if (c.x < -30 || c.x > W + 30) {
                    c.on = false;
                    c.s.visible = c.bubble.visible = c.bar.visible = c.barBack.visible = c.say.visible = c.sayBack.visible = false;
                    c.icons.forEach((i) => (i.visible = false));
                    continue;
                }
            }
            // the person
            const walking = c.state === 'in' || (c.state === 'out' && c.eatT <= 0);
            const frac = c.pat / c.max;
            const mood: TMood = c.state === 'out' ? (c.happy ? 'contento' : 'enojado') : c.state === 'in' ? 'normal' : frac > 0.6 ? 'feliz' : frac > 0.3 ? 'normal' : 'enojado';
            c.s.texture = tex.people[c.look]![mood];
            c.s.transform.x = c.x + (mood === 'enojado' && c.state === 'wait' ? Math.sin(t * 40) * 0.6 : 0);
            c.s.transform.y = CT + 8 - (walking ? Math.abs(Math.sin(t * 12 + c.spot)) * 3 : c.happy && c.state === 'out' ? Math.abs(Math.sin(t * 10)) * 4 : 0);
            // the order bubble
            const showBubble = c.state === 'wait' && c.sayT <= 0;
            c.pop = Math.max(0, c.pop - dt);
            const bs = 1 - c.pop * 2 + Math.sin((1 - c.pop / 0.25) * Math.PI) * (c.pop > 0 ? 0.2 : 0);
            const by = CT - 44;
            c.bubble.visible = showBubble;
            c.bubble.transform.x = c.x;
            c.bubble.transform.y = by;
            c.bubble.transform.scaleX = c.bubble.transform.scaleY = Math.max(0.1, bs);
            const n = d.items.length;
            const bw = bubbleWidth(n);
            c.icons.forEach((ic, k) => {
                ic.visible = showBubble && k < n;
                if (k >= n) return;
                ic.texture = tex.item[d.items[k]!];
                ic.transform.x = c.x + (k - (n - 1) / 2) * 17 * bs;
                ic.transform.y = by - 30 + 13 * bs;
                ic.transform.scaleX = ic.transform.scaleY = Math.max(0.1, bs);
                // what's already on the plate shows faded
                ic.tint.a = plate.includes(d.items[k]!) ? 0.45 : 1;
            });
            c.barBack.visible = c.bar.visible = showBubble && c.pop <= 0;
            c.barBack.transform.x = c.x - bw / 2 + 4;
            c.barBack.transform.y = c.bar.transform.y = by - 9;
            c.barBack.transform.scaleX = bw - 8;
            c.bar.transform.x = c.barBack.transform.x;
            c.bar.transform.scaleX = Math.max(1, (bw - 8) * frac);
            tint(c.bar, frac > 0.6 ? '#4ad06a' : frac > 0.3 ? '#ffc83d' : Math.floor(t * 6) % 2 ? '#ff3a2a' : '#ff8a5a');
            // what they say
            c.sayT -= dt;
            const talking = c.sayT > 0;
            c.say.visible = c.sayBack.visible = talking;
            if (talking) {
                const w = measureText(c.say.text, { font: 'nacatamalon:thin' }).width;
                const x = Math.max(w / 2 + 4, Math.min(W - w / 2 - 4, c.x));
                c.say.transform.x = c.sayBack.transform.x = x;
                c.say.transform.y = by - 7;
                c.sayBack.transform.y = by - 6;
                c.sayBack.transform.scaleX = w + 6;
                tint(c.sayBack, c.state === 'out' && !c.happy ? '#ffd8d0' : '#fff8ec');
            }
        }
    };

    const renderHud = () => {
        const inPlay = state === 'play' || state === 'closing';
        hudBits.forEach((b) => (b.visible = inPlay));
        if (!inPlay) return;
        hudMoney.text = 'C$' + money;
        hudGoal.visible = !libre;
        hudGoal.transform.x = 6 + measureText(hudMoney.text).width;
        hudGoal.text = ' / ' + goal();
        tint(hudMoney, !libre && money >= goal() ? C.mint : C.gold);
        if (libre) hudClock.text = 'Servidos: ' + served;
        else if (state === 'closing') {
            hudClock.text = '¡Cerramos!';
            tint(hudClock, Math.floor(t * 3) % 2 ? '#ffffff' : C.orange);
        } else {
            const mins = 18 * 60 + Math.floor((clock / nightLen()) * 240);
            const hh = Math.floor(mins / 60) - 12;
            const mm = mins % 60;
            hudClock.text = hh + ':' + String(mm).padStart(2, '0') + ' pm';
            tint(hudClock, clock > nightLen() - 10 && Math.floor(t * 3) % 2 ? C.orange : '#ffffff');
        }
        hudStars.text = Array.from({ length: 3 }, (_, i) => (i < stars ? '★' : '·')).join('');
        hudStreak.visible = streak >= 2;
        hudStreak.text = 'racha x' + streak;
        // the hint for the first night
        hint.visible = hintBack.visible = inPlay && hintT > 0 && !paused;
        if (hint.visible) {
            hint.text = MOBILE ? '◀ ▶ elegir   ·   A: usar   ·   B: servir' : '← → o 1-8: elegir   ·   Espacio: usar   ·   Shift o ↑: servir';
            hintBack.transform.scaleX = measureText(hint.text, { font: 'nacatamalon:thin' }).width + 10;
        }
    };

    const renderRecipes = (y0: number, list: number[], visible: boolean) => {
        recipeRows.forEach((r, i) => {
            const k = list.indexOf(i);
            const on = visible && k >= 0;
            r.name.visible = r.price.visible = on;
            r.icons.forEach((ic) => (ic.visible = false));
            if (!on) return;
            const d = DISHES[i]!;
            const y = y0 + k * 18;
            d.items.forEach((it, j) => {
                const ic = r.icons[j]!;
                ic.visible = true;
                ic.texture = tex.item[it];
                ic.transform.x = 44 + j * 17;
                ic.transform.y = y;
            });
            r.name.text = d.name;
            r.name.transform.x = 118;
            r.name.transform.y = y;
            r.price.text = 'C$' + d.price;
            r.price.transform.x = W - 30;
            r.price.transform.y = y;
        });
    };

    const overlay = () => {
        const title = state === 'title';
        const story = state === 'story' || state === 'ending';
        const intro = state === 'intro';
        const results = state === 'results';
        titleBits.forEach((b) => (b.visible = title));
        storyBits.forEach((b) => (b.visible = story));
        shade.visible = title || story || intro || results || paused;
        tint(shade, '#0a0612', title ? 0.55 : story ? 0.45 : recipes ? 0.92 : paused ? 0.8 : 0.75);
        big.visible = bigShadow.visible = intro || results || (paused && !recipes);
        sub.visible = info.visible = intro || results;
        prompt2.visible = title || story || intro || results || paused;
        menuLines.forEach((m) => (m.visible = false));
        renderRecipes(0, [], false);
        const blink = Math.floor(t * 2) % 2 === 0;
        prompt2.transform.y = TOP + H - 12;
        tint(prompt2, '#c8b8e0');
        if (title) {
            const y0 = MID - 96;
            titleText.transform.y = y0 + Math.sin(t * 2) * 2;
            titleShadow.transform.y = titleText.transform.y + 2;
            titleSub.transform.y = y0 + 26;
            titleFood.forEach((s, i) => {
                s.transform.x = W / 2 + (i - 3) * 22;
                s.transform.y = y0 + 54 + Math.max(0, Math.sin(t * 4 - i * 0.6)) * -4;
            });
            titleBlurb.transform.y = y0 + 70;
            const opts = ['Historia  ◀ Noche ' + (titleNight + 1) + ' ▶', 'Noche libre'];
            if (st.noches === 0) opts[0] = 'Historia';
            menuLines.forEach((m, i) => {
                m.visible = i < 2;
                m.text = (i === titleSel ? '▶ ' : '   ') + (opts[i] ?? '');
                m.transform.y = y0 + 112 + i * 16;
                tint(m, i === titleSel ? C.gold : '#e0d0c0');
            });
            titleRec.transform.y = y0 + 148;
            titleRec.text = 'Récord: ' + (st.record ? 'C$' + st.record : '-') + '   ·   Noches: ' + st.noches + '/5   ·   Libre: ' + (st.libre ? 'C$' + st.libre : '-');
            prompt2.text = MOBILE ? 'A: elegir   ·   B: volver al menú' : 'Enter: elegir   ·   Shift: volver al menú';
            return;
        }
        if (story) {
            const p = pages[page]!;
            const boxY = TOP + H - 82;
            storyBox.transform.y = boxY;
            storyEdge.transform.y = boxY - 2;
            storyFace.visible = p.abuela;
            storyName.visible = p.abuela;
            storyFace.transform.y = boxY + 1;
            storyFace.texture = tex.abuela[typed < p.text.length && Math.floor(t * 10) % 2 ? 'contento' : 'feliz'];
            storyFace.transform.y = boxY - 1 + (typed < p.text.length ? Math.sin(t * 20) * 0.5 : 0);
            storyName.transform.y = boxY + 6;
            storyText.transform.y = p.abuela ? boxY + 20 : boxY + 10;
            const shown = measureText(p.text, { maxWidth: W - 40 }).lines.join('\n');
            storyText.text = shown.slice(0, Math.floor(typed));
            prompt2.transform.y = TOP + H - 12;
            prompt2.text = typed >= p.text.length ? (blink ? (MOBILE ? 'A: seguir   ·   START: saltar' : 'Enter: seguir   ·   P: saltar') : '') : '';
            tint(prompt2, '#ffffff');
            return;
        }
        if (intro) {
            const n = nightInfo();
            big.text = bigShadow.text = 'Noche ' + (night + 1);
            big.transform.y = TOP + 22;
            bigShadow.transform.y = big.transform.y + 2;
            tint(big, C.orange);
            sub.text = n.place;
            sub.transform.y = TOP + 44;
            info.text = 'Meta: C$' + n.goal + '   ·   Abierto de 6 a 10 pm';
            info.transform.y = TOP + 58;
            const fresh = DISHES.map((d, i) => ({ d, i })).filter(({ d }) => (night === 0 ? d.from === 0 : d.from === night)).map(({ i }) => i);
            if (fresh.length) {
                menuLines[0]!.visible = true;
                menuLines[0]!.text = night === 0 ? 'En el menú:' : '¡Nuevo en el menú!';
                menuLines[0]!.transform.y = TOP + 76;
                tint(menuLines[0]!, C.gold);
                renderRecipes(TOP + 98, fresh, true);
            } else {
                menuLines[0]!.visible = true;
                menuLines[0]!.text = n.extra ?? '';
                menuLines[0]!.transform.y = TOP + 86;
                tint(menuLines[0]!, C.gold);
            }
            prompt2.text = blink ? (MOBILE ? 'A: ¡abrir la fritanga!' : 'Enter: ¡abrir la fritanga!') : '';
            tint(prompt2, '#ffffff');
            return;
        }
        if (results) {
            big.transform.y = TOP + 26;
            bigShadow.transform.y = big.transform.y + 2;
            if (libre) {
                big.text = bigShadow.text = '¡Fin de la noche!';
                tint(big, C.orange);
                sub.text = 'Ganaste C$' + money + (money >= st.libre && money > 0 && !AUTO ? '   ¡Récord!' : '');
            } else {
                big.text = bigShadow.text = passed ? '¡Meta cumplida!' : stars <= 0 ? '¡Sin clientes!' : '¡No alcanzó!';
                tint(big, passed ? C.mint : '#ff8a6a');
                sub.text = 'Ganancia: C$' + money + '   (meta C$' + goal() + ')';
            }
            sub.transform.y = TOP + 56;
            info.transform.y = TOP + 76;
            info.text =
                'Clientes servidos: ' + served + '\nSe fueron enojados: ' + angry + '\nPropinas: C$' + tips + '   ·   Mejor racha: ' + bestStreak +
                (!libre && passed ? '\n' + (night === 4 ? '"¡Lo lograste, mi amor! Toda la semana."' : '"¡Así se hace! Mañana nos vamos a ' + NIGHTS[night + 1]!.place.split(',')[0] + '."') : '') +
                (!libre && !passed ? '\n' + (stars <= 0 ? '"No te aflijás, que mañana es otro día. Probá otra vez."' : '"Casi, casi. Otra vez, que vos podés."') : '');
            prompt2.text =
                stateTime < 1 ? '' : libre ? (MOBILE ? 'A: otra vez   ·   B: salir' : 'Enter: otra vez   ·   Shift: salir') : passed ? (MOBILE ? 'A: seguir   ·   B: salir' : 'Enter: seguir   ·   Shift: salir') : MOBILE ? 'A: intentar otra vez   ·   B: salir' : 'Enter: intentar otra vez   ·   Shift: salir';
            tint(prompt2, blink ? '#ffffff' : '#c8b8e0');
            return;
        }
        if (paused) {
            if (recipes) {
                big.visible = bigShadow.visible = false;
                menuLines[0]!.visible = true;
                menuLines[0]!.text = 'Recetas';
                menuLines[0]!.transform.y = TOP + 8;
                tint(menuLines[0]!, C.gold);
                const list = dishesNow().map(({ i }) => i);
                renderRecipes(TOP + 32, list, true);
                prompt2.text = MOBILE ? 'A o B: volver' : 'Enter o Shift: volver';
                return;
            }
            big.text = bigShadow.text = 'PAUSA';
            big.transform.y = MID - 60;
            bigShadow.transform.y = big.transform.y + 2;
            tint(big, '#ffffff');
            const opts = ['Seguir', 'Ver recetas', libre ? 'Empezar de nuevo' : 'Empezar la noche de nuevo', 'Salir al menú del juego'];
            menuLines.forEach((m, i) => {
                m.visible = true;
                m.text = (i === pauseSel ? '▶ ' : '   ') + opts[i];
                m.transform.y = MID - 24 + i * 16;
                tint(m, i === pauseSel ? C.gold : '#e0d0c0');
            });
            prompt2.text = MOBILE ? 'START: seguir' : 'P: seguir';
        }
    };

    const renderScene = (dt: number) => {
        lights.forEach((l, i) => {
            const k = 0.55 + Math.sin(t * 2 + l.phase) * 0.25 + (Math.sin(t * 13 + i) > 0.97 ? -0.4 : 0);
            tint(l.s, l.color, Math.max(0.1, k) * 0.7);
        });
        shake = Math.max(0, shake - dt);
    };

    // for tests: what the game is doing
    (window as unknown as { __fritanga?: object }).__fritanga = {
        estado: () => state,
        tiempo: () => stateTime,
        dinero: () => money,
        servidos: () => served,
        enojados: () => angry,
        noche: () => night,
        paso: () => passed,
    };

    const toTitle = () => {
        state = 'title';
        stateTime = 0;
        paused = false;
        recipes = false;
        clearCustomers();
        plate = [];
        resetStations();
        music.fade(1, 0.3);
    };
    const startLibre = () => {
        libre = true;
        night = 0;
        startNight();
    };

    // ---------- the update ----------
    if (START_LIBRE) startLibre();
    else if (START_NIGHT >= 0) beginStory(START_NIGHT);

    useUpdate((delta) => {
        const dt = Math.min(delta, 0.05);
        t += dt;
        stateTime += dt;
        input.poll();
        const fire = actions.justPressed('fire') || (!MOBILE && keys.justPressed('Enter'));
        const back = actions.justPressed('dash');
        const pause = actions.justPressed('pause') && !keys.justPressed('Enter');
        const tap = pointer.justPressed();

        if (paused) {
            if (recipes) {
                if (fire || back || pause || tap) {
                    recipes = false;
                    sfx('blip');
                }
            } else {
                if (pressed('up')) {
                    pauseSel = (pauseSel + 3) % 4;
                    sfx('blip');
                }
                if (pressed('down')) {
                    pauseSel = (pauseSel + 1) % 4;
                    sfx('blip');
                }
                if (pause || back || (fire && pauseSel === 0)) {
                    paused = false;
                    music.fade(1, 0.3);
                } else if (fire && pauseSel === 1) {
                    recipes = true;
                    sfx('blip');
                } else if (fire && pauseSel === 2) {
                    paused = false;
                    startNight();
                } else if (fire && pauseSel === 3) toTitle();
            }
            updateParts(0);
            updateStations(0, false);
            updateCustomers(0, false);
            renderPlate(0);
            renderHud();
            overlay();
            return;
        }

        if (state === 'title') {
            if (pressed('up') || pressed('down')) {
                titleSel = 1 - titleSel;
                sfx('blip');
            }
            if (titleSel === 0 && st.noches > 0) {
                const max = Math.min(4, st.noches);
                if (pressed('left') && titleNight > 0) {
                    titleNight--;
                    sfx('tick');
                }
                if (pressed('right') && titleNight < max) {
                    titleNight++;
                    sfx('tick');
                }
            }
            if (back) {
                scene.change('Menu');
                return;
            }
            if (fire || pause) {
                sfx('go');
                if (titleSel === 0) beginStory(st.noches === 0 ? 0 : titleNight);
                else startLibre();
            }
        } else if (state === 'story' || state === 'ending') {
            const p = pages[page]!;
            typed = Math.min(p.text.length, typed + dt * 45);
            if (pause) {
                if (state === 'ending') toTitle();
                else afterStory();
            } else if (fire || tap || back) {
                if (typed < p.text.length) typed = p.text.length;
                else if (page < pages.length - 1) {
                    page++;
                    typed = 0;
                    sfx('blip');
                } else if (state === 'ending') toTitle();
                else afterStory();
            }
        } else if (state === 'intro') {
            if ((fire || pause || tap) && stateTime > 0.3) startNight();
            else if (back) toTitle();
        } else if (state === 'play' || state === 'closing') {
            if (pause) {
                paused = true;
                pauseSel = 0;
                music.fade(0.3, 0.3);
            } else {
                hintT -= dt;
                if (state === 'play') {
                    clock += dt;
                    spawnT -= dt;
                    if (spawnT <= 0) {
                        // the first customers come one after another, so the stall is never empty long
                        const waiting = custs.filter((c) => c.on && c.state !== 'out').length;
                        if (spawn()) spawnT = waiting === 0 ? 1.2 : spawnGap();
                        else spawnT = 0.5;
                    }
                    if (!libre && clock >= nightLen()) {
                        state = 'closing';
                        stateTime = 0;
                        sfx('ding');
                    }
                    if (stars <= 0 && !DIOS) {
                        endNight();
                    }
                }
                if (state === 'closing' && (!custs.some((c) => c.on) || stars <= 0)) endNight();
                if (state === 'play' || state === 'closing') {
                    if (AUTO) bot(dt);
                    else {
                        // the cursor along the stoves
                        const step = (d: 'left' | 'right') => input.repeat(d, dt, 0.22, 0.09) || (actions.justPressed(d) && !input.held(d));
                        if (step('left') && cursor > 0) {
                            cursor--;
                            sfx('tick');
                        }
                        if (step('right') && cursor < NS - 1) {
                            cursor++;
                            sfx('tick');
                        }
                        for (let i = 0; i < NS; i++)
                            if (!MOBILE && keys.justPressed(String(i + 1))) {
                                cursor = i;
                                use(i);
                            }
                        if (fire || pressed('down')) use(cursor);
                        if (back || pressed('up')) serve();
                        const p = pointer.position();
                        if (p) {
                            const moved = p.screenX !== lastMouse.x || p.screenY !== lastMouse.y;
                            lastMouse = { x: p.screenX, y: p.screenY };
                            const inKitchen = p.worldY >= KY && p.worldY < TOP + H;
                            const i = Math.max(0, Math.min(NS - 1, Math.floor(p.worldX / SW)));
                            if (!MOBILE && moved && inKitchen && cursor !== i) cursor = i;
                            if (tap) {
                                if (inKitchen) {
                                    cursor = i;
                                    use(i);
                                } else if (Math.abs(p.worldX - PLATE_X) < 28 && Math.abs(p.worldY - PLATE_Y) < 14) serve();
                                else if (p.worldY < CT && p.worldY > TOP + 12) {
                                    const spot = Math.max(0, Math.min(NSPOTS - 1, Math.floor(p.worldX / (W / NSPOTS))));
                                    const c = custs.find((q) => q.on && q.state === 'wait' && q.spot === spot);
                                    if (c) serve(c);
                                }
                            }
                        }
                    }
                }
            }
        } else if (state === 'results') {
            if (stateTime > 1 && (fire || pause || tap)) {
                sfx('blip');
                if (libre) startLibre();
                else if (passed && night === 4) {
                    showStory(ENDING, toTitle);
                    state = 'ending';
                }
                else if (passed) {
                    night++;
                    titleNight = Math.min(4, Math.max(titleNight, night));
                    showStory(STORY[night]!, showIntro);
                } else startNight();
            } else if (stateTime > 1 && back) toTitle();
        }

        const live = state === 'play' || state === 'closing';
        updateStations(dt, live);
        updateCustomers(dt, live);
        updateParts(dt);
        renderPlate(dt);
        renderHud();
        renderScene(dt);
        overlay();
    });
    return createScene();
};
