// ROBANAVIDAD: a top-down chase with a story. Santa skipped Toña's neighbourhood again, so she
// rides her bike after his sleigh to grab the presents he drops, dodging the explosive coal he
// throws back. Three stages (town, desert, snowy mountains) with story panels in between.
import { createScene, createSprite, createText, destroy, getColor, useActions, useKeyboard, useScene, useSound, useSpawn, useUpdate } from 'nacatamalon';
import type { TGameObject, TSprite, TText, TTexture } from 'nacatamalon';
import { createPixelTexture } from 'nacatamalon/pixels';
import { MOBILE } from '../layout';
import { MENU_PAD, SCREEN_H, SCREEN_W } from '../screen';
import {
    drawBikeSide, drawBikeTop, drawCactusTop, drawCoal, drawGift, drawKid, drawPineTop, drawRoofTop, drawSanta, drawShadow, drawSleighSide, drawSleighTop, drawStoneTop, drawTona, drawTreeTop,
} from '../arcade/race-art';
import { useArcadeInput } from '../arcade/input';
import { arcadeStore } from '../arcade/store';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';
import { ROBANAVIDAD_THEME, composeSong } from '../music';

const W = SCREEN_W;
const TOP = -MENU_PAD;
const BOTTOM = 216 + MENU_PAD;
// the play field in the middle, the progress strip on the left, the panel on the right
const FX0 = 34;
const FX1 = 278;
const FW = FX1 - FX0;
const FCX = (FX0 + FX1) / 2;
const ROW = 8;
const ROWS = Math.ceil((BOTTOM - TOP) / ROW) + 1;
const BIKE_Y = 176;
const MAX_SPEED = 130; // pixels a second
const KMH = 0.42;

type TStage = { name: string; target: number; time: number; grass: [string, string]; road: string; edge: string; curb: [string, string]; lane: string; half: number };
const STAGES: TStage[] = [
    { name: 'El barrio', target: 8, time: 70, grass: ['#8fbc6b', '#86b363'], road: '#434c5e', edge: '#3b4252', curb: ['#bf616a', '#eceff4'], lane: '#eceff4', half: 56 },
    { name: 'El desierto', target: 11, time: 75, grass: ['#ebcb8b', '#e3c27f'], road: '#5c5a66', edge: '#4c4a56', curb: ['#eceff4', '#d08770'], lane: '#fff3d0', half: 50 },
    { name: 'La montaña', target: 14, time: 80, grass: ['#e5e9f0', '#d8dee9'], road: '#4c566a', edge: '#434c5e', curb: ['#5e81ac', '#eceff4'], lane: '#ffffff', half: 46 },
];

/** Where the road's centre is at a distance along the stage: gentle bends that tighten each stage. */
const roadCx = (y: number, stage: number) => FCX + Math.sin(y * 0.0045) * (22 + stage * 8) + Math.sin(y * 0.0013 + 1) * 18;

// ---------- the story ----------

type TPanel = {
    stage: number;
    who?: 'tona' | 'santa';
    name?: string;
    text: string;
    sleigh?: boolean;
    kart?: boolean;
    kids?: boolean;
    coal?: boolean;
};
const STORY: Record<'intro' | 'after1' | 'after2' | 'ending' | 'escape', TPanel[]> = {
    intro: [
        { stage: 0, sleigh: true, text: 'Nochebuena en el barrio. Como cada año, el trineo de Santa pasó volando... y otra vez no dejó ni un regalo.' },
        { stage: 0, kids: true, text: 'Los niños del barrio miraron el cielo vacío. Ni un juguete, ni una carta de respuesta.' },
        { stage: 0, who: 'tona', name: 'Toña', kart: true, text: '¡Ya estuvo! Este año los regalos son para todo el barrio, quiera Santa o no. ¡Vámonos, Chispa!' },
        { stage: 0, who: 'santa', name: 'Santa', coal: true, text: '¡Jo, jo... NO! Al que me siga le toca carbón. ¡Y este carbón explota!' },
        { stage: 0, kart: true, text: 'Pedalea con A (o arriba), frena con B y esquiva el carbón. Atrapa los regalos que se le caigan del trineo.' },
    ],
    after1: [
        { stage: 1, who: 'santa', name: 'Santa', coal: true, text: '¿Todavía me sigues? ¡En el desierto no hay dónde esconderse de mi carbón!' },
        { stage: 1, who: 'tona', name: 'Toña', kart: true, text: 'Ya llevo un costal lleno. Pero falta para todos... ¡no te me escapas!' },
    ],
    after2: [
        { stage: 2, who: 'tona', name: 'Toña', text: '¡Va hacia las montañas! Con nieve el camino resbala, pero la Chispa aguanta.' },
        { stage: 2, who: 'santa', name: 'Santa', coal: true, text: '¡Última advertencia! ¡Carbón doble para la niña de la bici!' },
    ],
    ending: [
        { stage: 2, sleigh: true, text: 'En la cima, el trineo por fin se detuvo. Los renos ya no podían más.' },
        { stage: 2, who: 'santa', name: 'Santa', text: 'Está bien, está bien... Me rindo. El año que viene paso por tu barrio. Lo prometo.' },
        { stage: 0, kids: true, kart: true, text: 'Esa Navidad, cada niño del barrio abrió un regalo. Y Toña se quedó con el mejor: el carbón que no explotó.' },
    ],
    escape: [{ stage: 0, who: 'santa', name: 'Santa', text: '¡Jo, jo, jo! ¡Muy lenta! Nos vemos el año que viene... o nunca.' }],
};


// ---------- pieces ----------

const Piece = ({ texture, z }: { texture: TTexture; z: number }) => ({ sprite: createSprite({ texture, zIndex: z }) });
const Spark = ({ x, y, color, size }: { x: number; y: number; color: string; size: number }) => ({ sprite: createSprite({ width: size, height: size, tint: color, transform: { x, y }, zIndex: 60 }) });

type TThing = { obj: TGameObject<{ sprite: TSprite }>; shadow: TGameObject<{ sprite: TSprite }>; kind: 'gift' | 'coal'; y: number; x: number; h: number; vh: number; fuse: number; dead: boolean };
type TSpark = { obj: TGameObject<{ sprite: TSprite }>; x: number; y: number; vx: number; vy: number; life: number };

export const Robanavidad = () => {
    useScreenLook();
    useScreenOffset(MENU_PAD);
    const actions = useActions();
    const keys = useKeyboard();
    const scene = useScene();
    const input = useArcadeInput();
    const music = useBackgroundMusic(composeSong(ROBANAVIDAD_THEME, 25));
    const sfx = {
        gift: useSound({ sfx: { preset: 'coin', seed: 7, volume: 0.45 } }),
        throw: useSound({ sfx: { preset: 'jump', pitch: 0.7, seed: 5, volume: 0.25 } }),
        boom: useSound({ sfx: { preset: 'explosion', seed: 4, volume: 0.45 } }),
        hit: useSound({ sfx: { preset: 'explosion', pitch: 0.6, seed: 8, volume: 0.6 } }),
        win: useSound({ sfx: { preset: 'cheer', length: 2, volume: 0.4 } }),
        ho: useSound({ sfx: { preset: 'crowd', pitch: 0.5, length: 0.6, volume: 0.25 } }),
    };
    const makePiece = useSpawn(Piece, { name: 'Thing', parent: 'scene' });
    const makeSpark = useSpawn(Spark, { name: 'Spark', parent: 'scene' });

    const tex = {
        bike: [0, 1].map((f) => [-1, 0, 1].map((l) => createPixelTexture(drawBikeTop(f, l), { key: 'rn-bike' + f + l }))),
        bikeSide: [0, 1, 2, 3].map((f) => createPixelTexture(drawBikeSide(f), { key: 'rn-bikeside' + f })),
        sleigh: [0, 1].map((f) => createPixelTexture(drawSleighTop(f), { key: 'rn-sleightop' + f })),
        side: [0, 1].map((f) => createPixelTexture(drawSleighSide(f), { key: 'rn-side' + f })),
        gift: [0, 1, 2, 3].map((i) => createPixelTexture(drawGift(i), { key: 'rn-gift' + i })),
        coal: [false, true].map((h) => createPixelTexture(drawCoal(h), { key: 'rn-coal' + h })),
        shadow: createPixelTexture(drawShadow(), { key: 'rn-shadow' }),
        tree: [0, 1].map((i) => createPixelTexture(drawTreeTop(i), { key: 'rn-tree' + i })),
        roof: [0, 1, 2, 3].map((i) => createPixelTexture(drawRoofTop(i), { key: 'rn-roof' + i })),
        cactus: createPixelTexture(drawCactusTop(), { key: 'rn-cactustop' }),
        stone: createPixelTexture(drawStoneTop(), { key: 'rn-stonetop' }),
        pine: createPixelTexture(drawPineTop(), { key: 'rn-pinetop' }),
        tona: [false, true].map((t) => createPixelTexture(drawTona(t), { key: 'rn-tona' + t })),
        santa: [false, true].map((t) => createPixelTexture(drawSanta(t), { key: 'rn-santa' + t })),
        kid: [0, 1, 2, 3].map((i) => createPixelTexture(drawKid(i), { key: 'rn-kid' + i })),
    };
    const C = (c: string) => getColor(c);
    const colors = STAGES.map((s) => ({ grass: s.grass.map(C), road: C(s.road), edge: C(s.edge), curb: s.curb.map(C), lane: C(s.lane) }));

    // ---------- the field ----------
    type TRow = { grass: TSprite; edge: TSprite; road: TSprite; cl: TSprite; cr: TSprite; lane: TSprite };
    const bar = (z: number, h = ROW) => createSprite({ width: 1, height: h, anchor: { x: 0, y: 0 }, tint: '#000000', zIndex: z });
    const rows: TRow[] = [];
    for (let i = 0; i < ROWS; i++) {
        const r = { grass: bar(-10), edge: bar(-9), road: bar(-8), cl: bar(-7), cr: bar(-7), lane: bar(-6, ROW / 2) };
        r.grass.transform.x = FX0;
        r.grass.transform.scaleX = FW;
        rows.push(r);
    }
    const decor: { s: TSprite; sh: TSprite }[] = [];
    for (let i = 0; i < 40; i++)
        decor.push({ sh: createSprite({ texture: tex.tree[0]!, tint: 'rgba(0,0,0,0.22)', zIndex: 1, visible: false }), s: createSprite({ texture: tex.tree[0]!, zIndex: 2, visible: false }) });
    const flakes: { s: TSprite; x: number; y: number; v: number }[] = [];
    for (let i = 0; i < 40; i++) flakes.push({ s: createSprite({ width: 2, height: 2, tint: '#ffffff', zIndex: 40, visible: false }), x: FX0 + Math.random() * FW, y: TOP + Math.random() * (BOTTOM - TOP), v: 20 + Math.random() * 30 });
    const santaShadow = createSprite({ texture: tex.sleigh[0]!, tint: 'rgba(0,0,0,0.25)', zIndex: 18, visible: false });
    const santa = createSprite({ texture: tex.sleigh[0]!, zIndex: 20, visible: false });
    const bikeShadow = createSprite({ texture: tex.bike[0]![1]!, tint: 'rgba(0,0,0,0.25)', zIndex: 9, visible: false });
    const bike = createSprite({ texture: tex.bike[0]![1]!, zIndex: 10, visible: false });

    // side panels (drawn over the field's edges)
    const leftPanel = createSprite({ width: FX0, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { x: 0, y: TOP }, tint: '#2e3440', zIndex: 50 });
    const rightPanel = createSprite({ width: W - FX1, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { x: FX1, y: TOP }, tint: '#2e3440', zIndex: 50 });
    // progress: Toña climbs the strip towards Santa as she collects presents
    const trackLine = createSprite({ width: 3, height: 170, anchor: { x: 0.5, y: 0 }, transform: { x: FX0 / 2, y: 26 }, tint: '#4c566a', zIndex: 51 });
    const trackFill = createSprite({ width: 3, height: 1, anchor: { x: 0.5, y: 1 }, transform: { x: FX0 / 2, y: 196 }, tint: '#a3be8c', zIndex: 52 });
    const flagSanta = createSprite({ texture: tex.sleigh[0]!, transform: { x: FX0 / 2, y: 18, scaleX: 0.45, scaleY: 0.45 }, zIndex: 53 });
    const flagTona = createSprite({ texture: tex.bike[0]![1]!, transform: { x: FX0 / 2, y: 196, scaleX: 0.7, scaleY: 0.7 }, zIndex: 53 });
    const PX = FX1 + (W - FX1) / 2;
    const label = (text: string, y: number) => createText({ text, anchor: { x: 0.5, y: 0 }, transform: { x: PX, y }, tint: '#81a1c1', font: 'nacatamalon:thin', zIndex: 51 });
    const value = (y: number, color = '#eceff4') => createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: PX, y }, tint: color, zIndex: 51 });
    const titleText = createText({ text: 'ROBANAVIDAD', anchor: { x: 0.5, y: 0 }, transform: { x: PX, y: 8 }, tint: '#bf616a', zIndex: 51, font: 'nacatamalon:thin' });
    const stageText = value(22, '#ebcb8b');
    const panelLabels = [label('REGALOS', 44), label('VELOCIDAD', 78), label('TIEMPO', 112), label('SANTA', 146)];
    const giftText = value(54);
    const speedText = value(88);
    const timeText = value(122);
    const gapText = value(156, '#bf616a');
    const recordText = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: PX, y: 186 }, tint: '#ebcb8b', font: 'nacatamalon:thin', zIndex: 51 });
    const banner = createText({ text: '', anchor: { x: 0.5, y: 0.5 }, transform: { x: FCX, y: 96 }, tint: '#ffffff', zIndex: 70, visible: false });
    const bannerBg = createSprite({ width: FW, height: 26, transform: { x: FCX, y: 96 }, tint: 'rgba(46,52,64,0.85)', zIndex: 69, visible: false });

    // story panel
    const panelBg = createSprite({ width: W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(30,34,44,0.72)', zIndex: 80 });
    const pSide = createSprite({ texture: tex.side[0]!, zIndex: 81 });
    const pBike = createSprite({ texture: tex.bikeSide[0]!, zIndex: 81 });
    const pKids = [0, 1, 2, 3].map((i) => createSprite({ texture: tex.kid[i]!, transform: { scaleX: 2, scaleY: 2 }, zIndex: 81 }));
    const pCoal = [0, 1, 2].map(() => createSprite({ texture: tex.coal[1]!, transform: { scaleX: 2, scaleY: 2 }, zIndex: 82 }));
    const pFace = createSprite({ texture: tex.tona[0]!, transform: { scaleX: 2, scaleY: 2 }, zIndex: 82 });
    const boxEdge = createSprite({ width: W - 12, height: 54, anchor: { x: 0, y: 0 }, transform: { x: 6, y: 156 }, tint: '#ebcb8b', zIndex: 82 });
    const box = createSprite({ width: W - 16, height: 50, anchor: { x: 0, y: 0 }, transform: { x: 8, y: 158 }, tint: '#2e3440', zIndex: 83 });
    const who = createText({ text: '', transform: { x: 16, y: 162 }, tint: '#ebcb8b', zIndex: 84 });
    const says: TText = createText({ text: '', style: { maxWidth: W - 36 }, transform: { x: 16, y: 174 }, tint: '#eceff4', zIndex: 84, font: 'nacatamalon:thin' });
    const more = createText({ text: '▼', transform: { x: W - 22, y: 198 }, tint: '#ebcb8b', zIndex: 84, font: 'nacatamalon:thin' });

    // overlays
    const shade = createSprite({ width: W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(30,34,44,0.85)', zIndex: 90 });
    const big = createText({ text: '', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 18 }, tint: '#bf616a', zIndex: 91 });
    const sub = createText({ text: '', style: { maxWidth: 330, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 50 }, tint: '#eceff4', font: 'nacatamalon:thin', zIndex: 91 });
    const prompt = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 172 }, tint: '#ffffff', zIndex: 91 });
    const prompt2 = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 190 }, tint: '#81a1c1', font: 'nacatamalon:thin', zIndex: 91 });
    const titleSleigh = createSprite({ texture: tex.side[0]!, transform: { x: W / 2 + 70, y: 124, scaleX: -1.5, scaleY: 1.5 }, zIndex: 92 });
    const titleBike = createSprite({ texture: tex.bikeSide[0]!, transform: { x: W / 2 - 80, y: 140, scaleX: 1.6, scaleY: 1.6 }, zIndex: 92 });

    // ---------- state ----------
    let state: 'title' | 'story' | 'race' | 'catch' | 'over' = 'title';
    let paused = false;
    let stage = 0;
    let pos = 0; // how far the bike has ridden, in pixels
    let speed = 0;
    let bx = FCX;
    let spin = 0;
    let gifts = 0;
    let total = 0;
    let time = 0;
    // Santa stays near the top of the road; the bike only rides up to him at the end
    const gap = 140; // pixels from the bike's line up to Santa
    let away = 0; // Santa flying off when he escapes
    let lift = 0; // how far the bike has ridden up the screen to catch him
    let santaX = FCX;
    let throwIn = 2;
    let stateTime = 0;
    let shake = 0;
    let pedal = 0;
    let things: TThing[] = [];
    const sparks: TSpark[] = [];
    let story: TPanel[] = [];
    let panel = 0;
    let typed = 0;
    let afterStory: () => void = () => {};

    /** Screen y of a point at world distance `y` (further along = higher up the screen). */
    const sy = (y: number) => BIKE_Y - (y - pos);

    const burst = (x: number, y: number, cols: string[], n: number, sp = 80) => {
        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2;
            const s = sp * (0.3 + Math.random());
            sparks.push({ obj: makeSpark({ x, y, color: cols[i % cols.length]!, size: Math.random() < 0.3 ? 3 : 2 }), x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.35 + Math.random() * 0.4 });
        }
    };
    const clearThings = () => {
        for (const t of things) {
            destroy(t.obj);
            destroy(t.shadow);
        }
        things = [];
    };

    const startStage = (n: number) => {
        stage = n;
        pos = 0;
        speed = 0;
        bx = roadCx(0, n);
        spin = 0;
        gifts = 0;
        time = STAGES[n]!.time;
        lift = 0;
        away = 0;
        throwIn = 2.5;
        clearThings();
        state = 'race';
        stateTime = 0;
        banner.text = 'Etapa ' + (n + 1) + ': ' + STAGES[n]!.name;
        music.fade(1, 0.3);
    };
    const tell = (key: keyof typeof STORY, then: () => void) => {
        story = STORY[key];
        panel = 0;
        typed = 0;
        state = 'story';
        afterStory = then;
        clearThings();
        showPanel();
    };
    const showPanel = () => {
        const p = story[panel]!;
        stage = p.stage;
        typed = 0;
        who.text = p.name ?? '';
    };

    // ---------- drawing the field ----------
    const drawField = (delta: number, t: number) => {
        const st = STAGES[stage]!;
        const col = colors[stage]!;
        const off = ((pos % ROW) + ROW) % ROW;
        for (let i = 0; i < ROWS; i++) {
            const y = TOP - ROW + off + i * ROW;
            const wy = pos + (BIKE_Y - y);
            const cx = roadCx(wy, stage);
            const k = Math.floor(wy / ROW);
            const stripe = ((Math.floor(wy / 32) % 2) + 2) % 2;
            const r = rows[i]!;
            for (const s of [r.grass, r.edge, r.road, r.cl, r.cr]) s.transform.y = y;
            r.grass.tint = col.grass[stripe]!;
            r.edge.tint = col.edge;
            r.edge.transform.x = cx - st.half - 6;
            r.edge.transform.scaleX = st.half * 2 + 12;
            r.road.tint = col.road;
            r.road.transform.x = cx - st.half;
            r.road.transform.scaleX = st.half * 2;
            const curb = col.curb[((k % 2) + 2) % 2]!;
            r.cl.tint = r.cr.tint = curb;
            r.cl.transform.x = cx - st.half - 4;
            r.cr.transform.x = cx + st.half;
            r.cl.transform.scaleX = r.cr.transform.scaleX = 4;
            r.lane.visible = ((Math.floor(wy / 16) % 2) + 2) % 2 === 0;
            r.lane.tint = col.lane;
            r.lane.transform.x = cx - 1;
            r.lane.transform.y = y;
            r.lane.transform.scaleX = 2;
        }
        // scenery along both sides, fixed in the world so it scrolls by
        const step = 26;
        let n = 0;
        const k0 = Math.floor((pos - (BOTTOM - BIKE_Y) - 30) / step);
        const k1 = Math.ceil((pos + (BIKE_Y - TOP) + 30) / step);
        for (let k = k0; k <= k1 && n < decor.length; k++) {
            for (const side of [-1, 1]) {
                if (n >= decor.length) break;
                const h = ((k * 2654435761) ^ (side > 0 ? 0x9e3779b9 : 0)) >>> 0;
                if (h % 5 === 0) continue;
                const wy = k * step + (h % 9);
                const cx = roadCx(wy, stage);
                const dist = st.half + 18 + (h % 30);
                const x = cx + side * dist;
                if (x < FX0 - 10 || x > FX1 + 10) continue;
                const d = decor[n++]!;
                let texture: TTexture;
                if (stage === 0) texture = h % 3 === 0 ? tex.roof[h % 4]! : tex.tree[h % 2]!;
                else if (stage === 1) texture = h % 4 === 0 ? tex.stone : tex.cactus;
                else texture = h % 5 === 1 ? tex.tree[1]! : tex.pine;
                d.s.texture = d.sh.texture = texture;
                d.s.visible = d.sh.visible = true;
                d.s.transform.x = x;
                d.s.transform.y = sy(wy);
                d.sh.transform.x = x + 3;
                d.sh.transform.y = sy(wy) + 3;
            }
        }
        for (; n < decor.length; n++) decor[n]!.s.visible = decor[n]!.sh.visible = false;
        flakes.forEach((f) => {
            f.s.visible = stage === 2;
            if (stage !== 2) return;
            f.y += (f.v + speed * 0.6) * delta;
            f.x += Math.sin(t + f.v) * 10 * delta;
            if (f.y > BOTTOM) f.y = TOP;
            if (f.x < FX0) f.x += FW;
            if (f.x > FX1) f.x -= FW;
            f.s.transform.x = f.x;
            f.s.transform.y = f.y;
        });
    };

    // ---------- the race ----------
    const throwSomething = () => {
        const coal = Math.random() < 0.58 + stage * 0.04;
        const texture = coal ? tex.coal[0]! : tex.gift[Math.floor(Math.random() * 4)]!;
        const y = pos + gap - 14;
        const half = STAGES[stage]!.half;
        const cx = roadCx(y, stage);
        const x = Math.max(cx - half + 8, Math.min(cx + half - 8, santaX + (Math.random() - 0.5) * 50));
        things.push({ obj: makePiece({ texture, z: 15 }), shadow: makePiece({ texture: tex.shadow, z: 5 }), kind: coal ? 'coal' : 'gift', y, x, h: 10, vh: 50, fuse: 1.7 + Math.random() * 0.8, dead: false });
        if (coal) sfx.throw.play();
    };

    const explode = (th: TThing, hit: boolean) => {
        th.dead = true;
        burst(th.x, sy(th.y), ['#ebcb8b', '#d08770', '#2e3440', '#ffffff'], 26, 110);
        if (hit) {
            sfx.hit.play();
            spin = 1.1;
            speed *= 0.3;
            shake = 0.4;
            const lost = Math.min(gifts, 2);
            gifts -= lost;
            if (lost) burst(bx, BIKE_Y, ['#a3be8c', '#88c0d0', '#bf616a', '#ebcb8b'], 14, 90);
        } else sfx.boom.play();
    };

    const saveBest = (won = false) =>
        arcadeStore.set((s) => {
            s.robanavidad = Math.max(s.robanavidad, total);
            s.robanavidadStage = Math.max(s.robanavidadStage, won ? 4 : stage + 1);
        });

    const race = (delta: number, t: number) => {
        const st = STAGES[stage]!;
        stateTime += delta;
        const gas = actions.isDown('fire') || input.held('up');
        const brake = actions.isDown('dash') || input.held('down');
        const cx = roadCx(pos, stage);
        const off = Math.abs(bx - cx) > st.half - 4;
        const top = off ? MAX_SPEED * 0.4 : MAX_SPEED;
        if (state === 'catch') speed += (MAX_SPEED * 0.8 - speed) * delta * 2;
        else if (spin > 0) speed *= 1 - delta * 1.5;
        else if (brake) speed -= 220 * delta;
        else if (gas) speed += (speed < top ? 70 : -120) * delta;
        else speed -= 30 * delta;
        if (off && speed > top) speed -= 160 * delta;
        speed = Math.max(0, Math.min(MAX_SPEED, speed));
        const steer = (input.held('left') ? -1 : 0) + (input.held('right') ? 1 : 0);
        if (spin <= 0 && state !== 'catch') bx += steer * delta * (60 + speed * 0.5);
        if (state === 'catch') bx += (santaX - bx) * delta * 2;
        // a little drift on the snow
        if (stage === 2 && spin <= 0) bx += Math.sin(t * 1.3) * delta * 6;
        bx = Math.max(FX0 + 8, Math.min(FX1 - 8, bx));
        pos += speed * delta;
        pedal += speed * delta;

        if (state === 'catch') lift = Math.min(gap - 34, lift + 75 * delta);
        santaX = roadCx(pos + gap, stage) + Math.sin(t * 0.9) * (st.half - 16) * 0.8;
        if (state === 'race') {
            throwIn -= delta;
            if (throwIn <= 0) {
                throwSomething();
                throwIn = Math.max(0.6, 1.7 - stage * 0.3) + Math.random() * 0.9;
            }
            time -= delta;
            if (time <= 0) {
                time = 0;
                state = 'over';
                stateTime = 0;
                music.fade(0.3, 0.5);
                sfx.ho.play();
                saveBest();
            }
        }

        for (const th of things) {
            if (th.dead) continue;
            if (th.h > 0 || th.vh > 0) {
                th.vh -= 160 * delta;
                th.h = Math.max(0, th.h + th.vh * delta);
                if (th.h === 0) th.vh = 0;
            }
            if (th.kind === 'coal') {
                if (th.h === 0) th.fuse -= delta;
                const hot = th.fuse < 0.6 && Math.floor(t * 16) % 2 === 0;
                th.obj.api.sprite.texture = tex.coal[hot ? 1 : 0]!;
            }
            const dy = sy(th.y) - BIKE_Y;
            const dx = th.x - bx;
            const near = Math.abs(dy) < 12 && Math.abs(dx) < (th.kind === 'gift' ? 13 : 10) && th.h < 4;
            if (th.kind === 'coal') {
                if (near && spin <= 0) explode(th, true);
                else if (th.fuse <= 0) explode(th, Math.hypot(dx, dy) < 22 && spin <= 0);
            } else if (near && state === 'race') {
                th.dead = true;
                gifts++;
                total++;
                sfx.gift.play();
                burst(bx, BIKE_Y - 6, ['#ebcb8b', '#ffffff', '#a3be8c'], 10, 60);
                if (gifts >= st.target) {
                    state = 'catch';
                    stateTime = 0;
                    banner.text = '¡Ya casi lo alcanzas!';
                    sfx.win.play();
                    for (const o of things) if (o.kind === 'coal') o.dead = true;
                }
            }
            if (sy(th.y) > BOTTOM + 16) th.dead = true;
        }
        for (const th of things.filter((q) => q.dead)) {
            destroy(th.obj);
            destroy(th.shadow);
        }
        things = things.filter((q) => !q.dead);

        if (state === 'catch' && lift >= gap - 34) {
            if (stage < 2) tell(stage === 0 ? 'after1' : 'after2', () => startStage(stage + 1));
            else {
                saveBest(true);
                tell('ending', () => {
                    state = 'title';
                    stateTime = 0;
                });
            }
        }
        spin -= delta;
    };

    const drawRacers = (t: number) => {
        const racing = state === 'race' || state === 'catch' || state === 'over';
        bike.visible = bikeShadow.visible = racing;
        santa.visible = santaShadow.visible = racing;
        for (const th of things) {
            const s = th.obj.api.sprite;
            const y = sy(th.y);
            s.transform.x = th.x;
            s.transform.y = y - th.h;
            const grow = 1 + th.h / 30;
            s.transform.scaleX = s.transform.scaleY = grow * (th.kind === 'coal' ? 0.9 : 0.85);
            const sh = th.shadow.api.sprite;
            sh.transform.x = th.x + 1;
            sh.transform.y = y + 5;
            sh.transform.scaleX = sh.transform.scaleY = 0.8;
        }
        if (!racing) return;
        const steer = (input.held('left') ? -1 : 0) + (input.held('right') ? 1 : 0);
        const frame = Math.floor(pedal / 10) % 2;
        bike.texture = bikeShadow.texture = tex.bike[frame]![steer + 1]!;
        const x = bx + (shake > 0 ? Math.sin(t * 60) * 2 : 0);
        const off = Math.abs(bx - roadCx(pos, stage)) > STAGES[stage]!.half - 4;
        bike.transform.x = x + (off && speed > 10 ? Math.sin(t * 40) * 0.8 : 0);
        bike.transform.y = BIKE_Y - lift;
        bike.transform.scaleX = bike.transform.scaleY = bikeShadow.transform.scaleX = bikeShadow.transform.scaleY = 1.3;
        bike.transform.rotation = spin > 0 ? Math.sin(spin * 16) * 0.8 : steer * 0.12;
        bikeShadow.transform.x = bike.transform.x + 3;
        bikeShadow.transform.y = BIKE_Y - lift + 3;
        bikeShadow.transform.rotation = bike.transform.rotation;
        santa.texture = santaShadow.texture = tex.sleigh[Math.floor(t * 6) % 2]!;
        const hover = 6 + Math.sin(t * 3) * 2;
        santa.transform.x = santaX;
        santa.transform.y = BIKE_Y - gap - hover - away;
        santa.transform.rotation = Math.cos(t * 0.9) * -0.15;
        santaShadow.transform.x = santaX + 8;
        santaShadow.transform.y = BIKE_Y - gap + 8 - away;
        santaShadow.transform.rotation = santa.transform.rotation;
        if (off && speed > 20 && Math.random() < 0.4) burst(bx, BIKE_Y + 10, [STAGES[stage]!.grass[0]], 1, 30);
    };

    const drawHud = () => {
        const racing = state === 'race' || state === 'catch' || state === 'over';
        const st = STAGES[stage]!;
        stageText.text = 'Etapa ' + (stage + 1);
        giftText.text = gifts + '/' + st.target;
        speedText.text = Math.round(speed * KMH) + ' km/h';
        timeText.text = racing ? String(Math.ceil(time)) : '-';
        timeText.tint = getColor(racing && time < 10 && Math.floor(time * 4) % 2 === 0 ? '#bf616a' : '#eceff4');
        const near = Math.max(0, Math.min(5, Math.floor((gifts / st.target) * 5)));
        gapText.text = '■'.repeat(near) + '·'.repeat(5 - near);
        recordText.text = 'Récord: ' + (arcadeStore.state.robanavidad || 0);
        const prog = Math.min(1, gifts / st.target);
        trackFill.transform.scaleY = Math.max(1, prog * 170);
        flagTona.transform.y = 196 - prog * 170;
        flagTona.texture = tex.bike[Math.floor(pedal / 10) % 2]![1]!;
        bannerBg.visible = banner.visible = (state === 'race' && stateTime < 1.8) || state === 'catch';
        void titleText;
        void panelLabels;
        void leftPanel;
        void rightPanel;
        void trackLine;
        void flagSanta;
    };

    const drawStory = (delta: number, t: number) => {
        const on = state === 'story';
        panelBg.visible = box.visible = boxEdge.visible = who.visible = says.visible = on;
        if (!on) {
            pSide.visible = pBike.visible = pFace.visible = more.visible = false;
            pKids.forEach((k) => (k.visible = false));
            pCoal.forEach((k) => (k.visible = false));
            return;
        }
        bannerBg.visible = banner.visible = false;
        const p = story[panel]!;
        typed = Math.min(p.text.length, typed + delta * 45);
        says.text = p.text.slice(0, Math.floor(typed));
        more.visible = typed >= p.text.length && Math.floor(t * 3) % 2 === 0;
        pSide.visible = !!p.sleigh;
        if (p.sleigh) {
            pSide.texture = tex.side[Math.floor(t * 5) % 2]!;
            pSide.transform.x = W + 60 - ((t * 60) % (W + 160));
            pSide.transform.y = 60 + Math.sin(t * 2) * 6;
            pSide.transform.scaleX = -1.5;
            pSide.transform.scaleY = 1.5;
        }
        pFace.visible = !!p.who;
        if (p.who) {
            const talking = typed < p.text.length && Math.floor(t * 10) % 2 === 0;
            pFace.texture = (p.who === 'tona' ? tex.tona : tex.santa)[talking ? 1 : 0]!;
            pFace.transform.x = p.who === 'tona' ? 70 : W - 80;
            pFace.transform.y = 100;
            pFace.transform.scaleX = p.who === 'santa' ? -2 : 2;
        }
        pBike.visible = !!p.kart;
        if (p.kart) {
            pBike.texture = tex.bikeSide[Math.floor(t * 8) % 4]!;
            pBike.transform.x = p.who === 'tona' ? 250 : p.kids ? 310 : W / 2;
            pBike.transform.y = 114;
            pBike.transform.scaleX = pBike.transform.scaleY = p.kids ? 1.6 : 2.2;
        }
        pKids.forEach((k, i) => {
            k.visible = !!p.kids;
            k.transform.x = 60 + i * 44;
            k.transform.y = 120 + (p.kart ? Math.abs(Math.sin(t * 6 + i)) * -6 : 0);
        });
        pCoal.forEach((c, i) => {
            c.visible = !!p.coal;
            c.texture = tex.coal[Math.floor(t * 8 + i) % 2]!;
            c.transform.x = (p.who === 'santa' ? 90 : 200) + i * 36;
            c.transform.y = 70 + Math.sin(t * 3 + i * 2) * 8;
        });
    };

    const drawOverlay = (t: number) => {
        const on = state === 'title' || (state === 'over' && stateTime > 1) || paused;
        shade.visible = big.visible = sub.visible = prompt.visible = prompt2.visible = on;
        titleSleigh.visible = titleBike.visible = state === 'title';
        if (!on) return;
        const blink = Math.floor(t * 2) % 2 === 0;
        prompt2.text = MOBILE ? 'B: volver al menú' : 'Shift o L: volver al menú';
        if (state === 'title') {
            big.text = 'ROBANAVIDAD';
            big.tint = getColor('#bf616a');
            sub.text = 'Santa volvió a saltarse tu barrio. Persigue su trineo en tu bici, atrapa los regalos que se le caen y esquiva su carbón explosivo.\nRécord: ' + (arcadeStore.state.robanavidad || 0) + ' regalos';
            prompt.text = blink ? (MOBILE ? 'PULSA START O A' : 'PULSA ENTER PARA EMPEZAR') : '';
            titleSleigh.texture = tex.side[Math.floor(t * 5) % 2]!;
            titleSleigh.transform.y = 124 + Math.sin(t * 2) * 4;
            titleBike.texture = tex.bikeSide[Math.floor(t * 8) % 4]!;
        } else if (state === 'over') {
            big.text = '¡Se escapó!';
            big.tint = getColor('#d08770');
            sub.text = 'Se acabó el tiempo en la etapa ' + (stage + 1) + '. Regalos: ' + total + '.';
            prompt.text = blink ? 'A: reintentar la etapa' : '';
        } else {
            big.text = 'PAUSA';
            big.tint = getColor('#ffffff');
            sub.text = '';
            prompt.text = MOBILE ? 'START: seguir' : 'P: seguir';
        }
    };

    useUpdate((delta, t) => {
        input.poll();
        const a = actions.justPressed('fire');
        const back = actions.justPressed('dash');
        const pause = actions.justPressed('pause') || (!MOBILE && keys.justPressed('Enter') && state !== 'race');
        for (let i = sparks.length - 1; i >= 0; i--) {
            const s = sparks[i]!;
            s.life -= delta;
            s.x += s.vx * delta;
            s.y += s.vy * delta;
            s.vx *= 0.93;
            s.vy *= 0.93;
            s.obj.api.sprite.transform.x = s.x;
            s.obj.api.sprite.transform.y = s.y;
            if (s.life <= 0) {
                destroy(s.obj);
                sparks.splice(i, 1);
            }
        }
        shake -= delta;

        if (state === 'title') {
            stateTime += delta;
            pos += delta * 40;
            if (back) scene.change('Menu');
            else if (stateTime > 0.3 && (a || pause)) {
                total = 0;
                tell('intro', () => startStage(0));
            }
        } else if (state === 'story') {
            pos += delta * 40;
            if (pause) afterStory();
            else if (back) scene.change('Menu');
            else if (a) {
                const p = story[panel]!;
                if (typed < p.text.length) typed = p.text.length;
                else if (panel + 1 < story.length) {
                    panel++;
                    showPanel();
                } else afterStory();
            }
        } else if (paused) {
            if (pause) {
                paused = false;
                music.fade(1, 0.3);
            } else if (back) scene.change('Menu');
        } else if (state === 'over') {
            stateTime += delta;
            speed *= 1 - delta * 2;
            away += delta * 120;
            pos += speed * delta;
            if (stateTime > 1 && back) scene.change('Menu');
            else if (stateTime > 1 && a) tell('escape', () => startStage(stage));
        } else if (pause) {
            paused = true;
            music.fade(0.25, 0.3);
        } else race(delta, t);

        drawField(delta, t);
        drawRacers(t);
        drawHud();
        drawStory(delta, t);
        drawOverlay(t);
    });

    return createScene();
};
