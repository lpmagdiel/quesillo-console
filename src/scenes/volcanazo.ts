// VOLCANAZO: volcano boarding down Cerro Negro, the young black volcano near León, Nicaragua.
// A downhill in the spirit of the old snowboard games: steer, tuck, jump off ash mounds, spin in
// the air, and dodge rocks, fumaroles, glowing cracks, rolling boulders and gusts of wind.
// Three runs with story panels in between; obsidian, medals and boards to unlock.
import { createScene, createSprite, createText, destroy, getColor, useActions, useKeyboard, useScene, useSound, useSpawn, useUpdate } from 'nacatamalon';
import type { TGameObject, TSprite, TText, TTexture } from 'nacatamalon';
import { createPixelTexture } from 'nacatamalon/pixels';
import { MOBILE } from '../layout';
import { MENU_PAD, SCREEN_H, SCREEN_W } from '../screen';
import {
    BOARDS, drawBoulder, drawCathedral, drawChepe, drawCrack, drawFlag, drawHelmet, drawLuna, drawObsidian, drawPuff, drawQuesillo, drawRamp, drawRider, drawRock, drawSlope, drawVent, drawVolcano,
} from '../arcade/volcano-art';
import { useArcadeInput } from '../arcade/input';
import { arcadeStore } from '../arcade/store';
import { createRng } from '../world/map';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';
import { VOLCANAZO_THEME, composeSong } from '../music';

const W = SCREEN_W;
const TOP = -MENU_PAD;
const BOTTOM = 216 + MENU_PAD;
const X0 = 14;
const X1 = W - 14;
const RIDER_Y = 70;
const TAU = Math.PI * 2;
const FORMICA_AT = 25;

type TKind = 'rock' | 'ramp' | 'obsidian' | 'gate' | 'vent' | 'crack' | 'boulder';
type TStage = { name: string; len: number; weights: Partial<Record<TKind, number>>; wind: boolean; slope: [string, string, string] };
const STAGES: TStage[] = [
    { name: 'Ladera norte', len: 2800, weights: { rock: 4, ramp: 2, obsidian: 3, gate: 1.6 }, wind: false, slope: ['#26262e', '#3a3a46', '#5a3a2e'] },
    { name: 'La grieta caliente', len: 3400, weights: { rock: 3, ramp: 2, obsidian: 3, gate: 1, vent: 2.5, crack: 2 }, wind: false, slope: ['#2e2426', '#463438', '#7a4a2a'] },
    { name: 'Tormenta de ceniza', len: 4000, weights: { rock: 3, ramp: 2, obsidian: 3, gate: 1, vent: 1.5, crack: 1.5, boulder: 2.2 }, wind: true, slope: ['#2a2a30', '#4a4a52', '#6a6a72'] },
];
/** Times for gold, silver and bronze. */
const par = (s: TStage) => [s.len / 150, s.len / 125, s.len / 105];
const MEDALS = [
    { name: 'oro', color: '#ebcb8b', bonus: 500 },
    { name: 'plata', color: '#d8dee9', bonus: 300 },
    { name: 'bronce', color: '#d08770', bonus: 150 },
];

// ---------- the story ----------

type TPanel = { bg: 'leon' | 'volcano' | 'quesillo'; who?: 'luna' | 'chepe'; text: string };
const NAMES = { luna: 'Luna', chepe: 'Don Chepe' };
const STORY: Record<'intro' | 'after1' | 'after2' | 'ending' | 'crash', TPanel[]> = {
    intro: [
        { bg: 'leon', text: 'León, Nicaragua. Calles coloniales, calor de mediodía y una catedral enorme, blanca como un quesillo.' },
        { bg: 'leon', who: 'luna', text: 'Desde el techo de la catedral se ven los volcanes de los Maribios. Uno es negro como el carbón...' },
        { bg: 'leon', who: 'chepe', text: 'Ese es el Cerro Negro, el volcán más joven de por aquí: nació en 1850 y todavía humea. Mañana lo bajamos en tabla.' },
        { bg: 'volcano', text: 'Una hora de subida cargando la tabla por la ceniza. Arriba el suelo quema, huele a azufre y el viento sopla fuerte.' },
        { bg: 'volcano', who: 'chepe', text: 'Ponete el overol y los lentes. Ojo con las rocas, las fumarolas y las grietas. Si querés volar, buscá los montículos de ceniza.' },
        { bg: 'volcano', text: 'Gira con la cruceta. A salta; en el aire gira o pulsa arriba para hacer trucos. B frena y abajo te agacha para ir más rápido.' },
    ],
    after1: [
        { bg: 'volcano', who: 'chepe', text: '¡Bajaste como un rayo! Ahora por el lado sur: ahí el suelo está más caliente y se abren grietas.' },
        { bg: 'volcano', who: 'luna', text: '¿Grietas? ¿Calientes? ...Bueno, ¡vamos! Saltaré por encima.' },
    ],
    after2: [
        { bg: 'volcano', who: 'chepe', text: 'Se viene una tormenta de ceniza. El viento te va a empujar y las piedras se sueltan solas. ¡Agarrá fuerte la tabla!' },
    ],
    ending: [
        { bg: 'leon', text: 'De regreso en León, con ceniza hasta en las orejas y una sonrisa que no se quita.' },
        { bg: 'quesillo', who: 'chepe', text: 'Te ganaste un quesillo, volcanera. Y esta tabla de lava: es la más rápida del Cerro Negro.' },
        { bg: 'quesillo', who: 'luna', text: '¡Voy a volver! Todavía quiero bajar más rápido... y probar el pinolillo.' },
    ],
    crash: [{ bg: 'volcano', who: 'chepe', text: '¡Uy, mucho golpe! Sacudite la ceniza y probá otra vez. El volcán no se va a ningún lado.' }],
};

// ---------- pieces ----------

const Piece = ({ texture, z }: { texture: TTexture; z: number }) => ({ sprite: createSprite({ texture, zIndex: z, visible: false }) });
const Spark = ({ x, y, color, size }: { x: number; y: number; color: string; size: number }) => ({ sprite: createSprite({ width: size, height: size, tint: color, transform: { x, y }, zIndex: 60 }) });
const Pop = ({ x, y, text, color }: { x: number; y: number; text: string; color: string }) => ({ label: createText({ text, anchor: { x: 0.5, y: 0.5 }, transform: { x, y }, tint: color, zIndex: 62, font: 'nacatamalon:thin' }) });

type TObj = {
    kind: TKind;
    x: number;
    y: number;
    half: number;
    obj: TGameObject<{ sprite: TSprite }>;
    extra: TGameObject<{ sprite: TSprite }>[];
    phase: number;
    vx: number;
    done: boolean;
};
type TSpark = { obj: TGameObject<{ sprite: TSprite }>; x: number; y: number; vx: number; vy: number; life: number };
type TPop = { obj: TGameObject<{ label: TText }>; life: number };

export const Volcanazo = () => {
    useScreenLook();
    useScreenOffset(MENU_PAD);
    const actions = useActions();
    const keys = useKeyboard();
    const scene = useScene();
    const input = useArcadeInput();
    const music = useBackgroundMusic(composeSong(VOLCANAZO_THEME, 33));
    const sfx = {
        jump: useSound({ sfx: { preset: 'jump', pitch: 1.1, seed: 3, volume: 0.3 } }),
        land: useSound({ sfx: { preset: 'hit', pitch: 0.8, seed: 6, volume: 0.25 } }),
        trick: useSound({ sfx: { preset: 'coin', pitch: 1.4, seed: 9, volume: 0.4 } }),
        gem: useSound({ sfx: { preset: 'coin', pitch: 2, seed: 4, volume: 0.35 } }),
        crash: useSound({ sfx: { preset: 'explosion', pitch: 0.7, seed: 2, volume: 0.5 } }),
        win: useSound({ sfx: { preset: 'cheer', length: 2, volume: 0.4 } }),
        wind: useSound({ sfx: { preset: 'whistle', pitch: 0.5, length: 0.8, volume: 0.12 } }),
    };
    const makePiece = useSpawn(Piece, { name: 'Obj', parent: 'scene' });
    const makeSpark = useSpawn(Spark, { name: 'Spark', parent: 'scene' });
    const makePop = useSpawn(Pop, { name: 'Pop', parent: 'scene' });

    const tex = {
        rider: BOARDS.map((_, b) => [false, true].map((c) => createPixelTexture(drawRider(b, c), { key: 'vz-rider' + b + c }))),
        rock: [0, 1].map((i) => createPixelTexture(drawRock(i), { key: 'vz-rock' + i })),
        boulder: [0, 1, 2, 3].map((f) => createPixelTexture(drawBoulder(f), { key: 'vz-boulder' + f })),
        vent: [false, true].map((h) => createPixelTexture(drawVent(h), { key: 'vz-vent' + h })),
        puff: createPixelTexture(drawPuff(), { key: 'vz-puff' }),
        crack: new Map<number, TTexture[]>(),
        ramp: createPixelTexture(drawRamp(), { key: 'vz-ramp' }),
        gem: [0, 1, 2, 3].map((f) => createPixelTexture(drawObsidian(f), { key: 'vz-gem' + f })),
        flag: [true, false].map((r) => createPixelTexture(drawFlag(r), { key: 'vz-flag' + r })),
        helmet: createPixelTexture(drawHelmet(), { key: 'vz-helmet' }),
        slope: STAGES.map((s, i) => createPixelTexture(drawSlope(W, 128, 11 + i, s.slope), { key: 'vz-slope' + i })),
        cathedral: createPixelTexture(drawCathedral(), { key: 'vz-cathedral' }),
        volcano: [0, 1, 2, 3].map((f) => createPixelTexture(drawVolcano(f), { key: 'vz-volcano' + f })),
        quesillo: createPixelTexture(drawQuesillo(), { key: 'vz-quesillo' }),
        luna: [false, true].map((t) => createPixelTexture(drawLuna(t), { key: 'vz-luna' + t })),
        chepe: [false, true].map((t) => createPixelTexture(drawChepe(t), { key: 'vz-chepe' + t })),
    };
    // cracks come in a few widths, made up front (textures can only be built in the scene body)
    for (let k = 70; k <= 150; k += 10) tex.crack.set(k, [0, 1, 2].map((f) => createPixelTexture(drawCrack(k, f * 2), { key: 'vz-crack' + k + '-' + f })));
    const crackTex = (w: number) => tex.crack.get(Math.max(70, Math.min(150, Math.round(w / 10) * 10)))!;

    // ---------- the slope ----------
    const slopes = [0, 1, 2, 3].map(() => createSprite({ texture: tex.slope[0]!, anchor: { x: 0, y: 0 }, zIndex: -20 }));
    const ropes = [X0 - 4, X1 + 4].map((x) => createSprite({ width: 2, height: SCREEN_H, anchor: { x: 0.5, y: 0 }, transform: { x, y: TOP }, tint: '#ff8c1a', zIndex: -15 }));
    const posts: TSprite[] = [];
    for (let i = 0; i < 16; i++) posts.push(createSprite({ width: 4, height: 4, tint: '#eceff4', zIndex: -14 }));
    const streaks: { s: TSprite; x: number; y: number }[] = [];
    for (let i = 0; i < 36; i++) streaks.push({ s: createSprite({ width: 8, height: 1, tint: 'rgba(230,230,240,0.6)', zIndex: 30, visible: false }), x: Math.random() * W, y: TOP + Math.random() * (BOTTOM - TOP) });
    const finish = [0, 1].map((r) => createSprite({ width: X1 - X0, height: 4, anchor: { x: 0, y: 0 }, tint: r ? '#eceff4' : '#bf616a', zIndex: -12, visible: false }));
    const shadow = createSprite({ texture: tex.rider[0]![0]!, tint: 'rgba(0,0,0,0.35)', zIndex: 19 });
    const rider = createSprite({ texture: tex.rider[0]![0]!, zIndex: 20 });

    // HUD
    const hudBg = createSprite({ width: W, height: 16, anchor: { x: 0, y: 0 }, transform: { y: 0 }, tint: 'rgba(20,20,26,0.8)', zIndex: 50 });
    const helmets = [0, 1, 2].map((i) => createSprite({ texture: tex.helmet, transform: { x: 10 + i * 12, y: 8 }, zIndex: 51 }));
    const gemIcon = createSprite({ texture: tex.gem[0]!, transform: { x: 56, y: 8 }, zIndex: 51 });
    const gemText = createText({ text: '', transform: { x: 64, y: 4 }, tint: '#b48ead', zIndex: 51 });
    const stageText = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 4 }, tint: '#ff8c1a', zIndex: 51, font: 'nacatamalon:thin' });
    const scoreText = createText({ text: '', anchor: { x: 1, y: 0 }, transform: { x: W - 66, y: 4 }, tint: '#eceff4', zIndex: 51 });
    const timeText = createText({ text: '', anchor: { x: 1, y: 0 }, transform: { x: W - 6, y: 4 }, tint: '#ebcb8b', zIndex: 51 });
    const progBg = createSprite({ width: W, height: 2, anchor: { x: 0, y: 0 }, transform: { y: 16 }, tint: '#3b4252', zIndex: 50 });
    const progFill = createSprite({ width: 1, height: 2, anchor: { x: 0, y: 0 }, transform: { y: 16 }, tint: '#ff8c1a', zIndex: 51 });
    const banner = createText({ text: '', anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: 120 }, tint: '#ffffff', zIndex: 70, visible: false });
    const bannerBg = createSprite({ width: 240, height: 20, transform: { x: W / 2, y: 120 }, tint: 'rgba(20,20,26,0.85)', zIndex: 69, visible: false });

    // story panel
    const panelBg = createSprite({ width: W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: '#6a9ad0', zIndex: 80 });
    const ground = createSprite({ width: W, height: 70, anchor: { x: 0, y: 0 }, transform: { y: 96 }, tint: '#c8a070', zIndex: 80 });
    const pBack = createSprite({ texture: tex.cathedral, zIndex: 81 });
    const pFace = createSprite({ texture: tex.luna[0]!, transform: { scaleX: 2, scaleY: 2 }, zIndex: 82 });
    const boxEdge = createSprite({ width: W - 12, height: 54, anchor: { x: 0, y: 0 }, transform: { x: 6, y: 156 }, tint: '#ff8c1a', zIndex: 82 });
    const box = createSprite({ width: W - 16, height: 50, anchor: { x: 0, y: 0 }, transform: { x: 8, y: 158 }, tint: '#22222a', zIndex: 83 });
    const who = createText({ text: '', transform: { x: 16, y: 162 }, tint: '#ff8c1a', zIndex: 84 });
    const says: TText = createText({ text: '', style: { maxWidth: W - 36 }, transform: { x: 16, y: 174 }, tint: '#eceff4', zIndex: 84, font: 'nacatamalon:thin' });
    const more = createText({ text: '▼', transform: { x: W - 22, y: 198 }, tint: '#ff8c1a', zIndex: 84, font: 'nacatamalon:thin' });

    // overlays
    const shade = createSprite({ width: W, height: SCREEN_H, anchor: { x: 0, y: 0 }, transform: { y: TOP }, tint: 'rgba(20,20,26,0.82)', zIndex: 90 });
    const big = createText({ text: '', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 14 }, tint: '#ff8c1a', zIndex: 91 });
    const sub = createText({ text: '', style: { maxWidth: 340, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 46 }, tint: '#eceff4', font: 'nacatamalon:thin', zIndex: 91 });
    const info = createText({ text: '', style: { maxWidth: 340, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 112 }, tint: '#ebcb8b', zIndex: 91 });
    const info2 = createText({ text: '', style: { maxWidth: 340, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 128 }, tint: '#81a1c1', font: 'nacatamalon:thin', zIndex: 91 });
    const prompt = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 176 }, tint: '#ffffff', zIndex: 91 });
    const prompt2 = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 194 }, tint: '#81a1c1', font: 'nacatamalon:thin', zIndex: 91 });
    const titleVolcano = createSprite({ texture: tex.volcano[0]!, transform: { x: W / 2, y: 90 }, zIndex: 91 });
    const titleBoard = createSprite({ texture: tex.rider[0]![0]!, transform: { x: W / 2, y: 150, scaleX: 2, scaleY: 2 }, zIndex: 92 });

    // ---------- state ----------
    let state: 'title' | 'story' | 'run' | 'result' | 'over' = 'title';
    let paused = false;
    let stage = 0;
    let board = Math.min(arcadeStore.state.tabla, unlocked() - 1);
    let pos = 0;
    let x = W / 2;
    let angle = 0;
    let speed = 0;
    let air = 0;
    let airTime = 0;
    let peak = 0;
    let spin = 0;
    let grab = 0;
    let tumble = 0;
    let lives = 3;
    let score = 0;
    let runGems = 0;
    let runTime = 0;
    let stateTime = 0;
    let medal = -1;
    let unlockedNow = '';
    let objs: TObj[] = [];
    let winds: { y0: number; y1: number; dir: number }[] = [];
    const sparks: TSpark[] = [];
    const pops: TPop[] = [];
    let story: TPanel[] = [];
    let panel = 0;
    let typed = 0;
    let afterStory: () => void = () => {};

    function unlocked(): number {
        const s = arcadeStore.state;
        return s.volcanStory ? 3 : s.obsidianas >= FORMICA_AT ? 2 : 1;
    }

    const sy = (wy: number) => RIDER_Y + (wy - pos);
    const burst = (bx: number, by: number, cols: string[], n: number, sp = 70) => {
        for (let i = 0; i < n; i++) {
            const a = Math.random() * TAU;
            const s = sp * (0.3 + Math.random());
            sparks.push({ obj: makeSpark({ x: bx, y: by, color: cols[i % cols.length]!, size: Math.random() < 0.3 ? 3 : 2 }), x: bx, y: by, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.3 + Math.random() * 0.4 });
        }
    };
    const pop = (text: string, color = '#ffffff') => pops.push({ obj: makePop({ x, y: RIDER_Y - 20, text, color }), life: 1 });

    const clearObjs = () => {
        for (const o of objs) {
            destroy(o.obj);
            o.extra.forEach((e) => destroy(e));
        }
        objs = [];
    };

    const build = (n: number) => {
        clearObjs();
        const st = STAGES[n]!;
        const rng = createRng(500 + n * 31 + Math.floor(Math.random() * 1000));
        const kinds = Object.keys(st.weights) as TKind[];
        const total = kinds.reduce((s, k) => s + st.weights[k]!, 0);
        const add = (kind: TKind, ox: number, oy: number, texture: TTexture, half: number, z = 5) => {
            const o: TObj = { kind, x: ox, y: oy, half, obj: makePiece({ texture, z }), extra: [], phase: rng.next() * 3, vx: 0, done: false };
            objs.push(o);
            return o;
        };
        for (let y = 260; y < st.len - 160; ) {
            y += rng.range(30, 62) * (1 - n * 0.08);
            let r = rng.next() * total;
            let kind = kinds[0]!;
            for (const k of kinds) {
                r -= st.weights[k]!;
                if (r <= 0) {
                    kind = k;
                    break;
                }
            }
            const ox = rng.range(X0 + 30, X1 - 30);
            if (kind === 'rock') add('rock', ox, y, tex.rock[rng.next() < 0.5 ? 0 : 1]!, 9);
            else if (kind === 'ramp') add('ramp', ox, y, tex.ramp, 14, 3);
            else if (kind === 'obsidian') for (let k = 0; k < 3; k++) add('obsidian', ox + (rng.next() - 0.5) * 10 * k, y + k * 18, tex.gem[0]!, 10, 6);
            else if (kind === 'gate') {
                const g = add('gate', Math.max(X0 + 40, Math.min(X1 - 40, ox)), y, tex.flag[0]!, 30, 8);
                g.extra.push(makePiece({ texture: tex.flag[1]!, z: 8 }));
            } else if (kind === 'vent') {
                const v = add('vent', ox, y, tex.vent[0]!, 11, 4);
                for (let k = 0; k < 3; k++) v.extra.push(makePiece({ texture: tex.puff, z: 25 }));
            } else if (kind === 'crack') {
                const w = rng.range(70, 150);
                add('crack', Math.max(X0 + w / 2, Math.min(X1 - w / 2, ox)), y, crackTex(w)[0]!, w / 2, 2);
            } else if (kind === 'boulder') {
                const b = add('boulder', rng.next() < 0.5 ? X0 - 10 : X1 + 10, y, tex.boulder[0]!, 8, 9);
                b.vx = (b.x < W / 2 ? 1 : -1) * rng.range(55, 85);
            }
        }
        winds = [];
        if (st.wind) for (let y = 500; y < st.len - 300; y += rng.range(450, 700)) winds.push({ y0: y, y1: y + rng.range(180, 280), dir: rng.next() < 0.5 ? -1 : 1 });
    };

    const startStage = (n: number) => {
        stage = n;
        build(n);
        pos = 0;
        x = W / 2;
        angle = 0;
        speed = 20;
        air = 0;
        tumble = 0;
        lives = 3;
        runGems = 0;
        runTime = 0;
        state = 'run';
        stateTime = 0;
        banner.text = 'Bajada ' + (n + 1) + ': ' + STAGES[n]!.name;
        music.fade(1, 0.3);
    };
    const tell = (key: keyof typeof STORY, then: () => void) => {
        story = STORY[key];
        panel = 0;
        typed = 0;
        state = 'story';
        afterStory = then;
    };

    const crash = (why: string) => {
        if (tumble > 0) return;
        sfx.crash.play();
        tumble = 1.1;
        air = 0;
        lives--;
        burst(x, RIDER_Y, ['#3a3a46', '#ff8c1a', '#6a6a7a'], 18, 90);
        pop(why, '#ff6a6a');
        if (lives <= 0) {
            state = 'over';
            stateTime = 0;
            music.fade(0.3, 0.5);
        }
    };

    const land = () => {
        const rot = ((spin % TAU) + TAU) % TAU;
        const off = Math.min(rot, TAU - rot);
        if (off > 0.7) {
            crash('¡Mala caída!');
            return;
        }
        sfx.land.play();
        const turns = Math.round(Math.abs(spin) / TAU);
        let pts = 0;
        const names: string[] = [];
        if (turns > 0) {
            pts += turns * 150;
            names.push(turns * 360 + '°');
        }
        if (grab > 0.25) {
            pts += 100;
            names.push('agarre');
        }
        if (airTime > 0.8) {
            pts += 50;
            names.push('vuelo');
        }
        if (pts) {
            score += pts;
            sfx.trick.play();
            pop(names.join(' + ') + '  +' + pts, '#ebcb8b');
        }
        burst(x, RIDER_Y + 4, ['#4a4a56', '#6a6a7a'], 6, 40);
    };

    const jump = (big: boolean) => {
        air = big ? 0.95 : 0.55;
        airTime = 0;
        peak = big ? 20 : 11;
        spin = 0;
        grab = 0;
        sfx.jump.play();
    };

    const finishStage = () => {
        state = 'result';
        stateTime = 0;
        sfx.win.play();
        const p = par(STAGES[stage]!);
        medal = runTime <= p[0]! ? 0 : runTime <= p[1]! ? 1 : runTime <= p[2]! ? 2 : -1;
        if (medal >= 0) score += MEDALS[medal]!.bonus;
        const before = unlocked();
        arcadeStore.set((s) => {
            s.obsidianas += runGems;
            if (stage === 2) s.volcanStory = 1;
            s.volcanazo = Math.max(s.volcanazo, score);
        });
        unlockedNow = unlocked() > before ? BOARDS[unlocked() - 1]!.name : '';
    };

    const run = (delta: number, t: number) => {
        const st = STAGES[stage]!;
        const bd = BOARDS[board]!;
        stateTime += delta;
        runTime += delta;
        const steer = (input.held('left') ? -1 : 0) + (input.held('right') ? 1 : 0);
        const prevPos = pos;
        let wind = 0;
        for (const z of winds) if (pos > z.y0 && pos < z.y1) wind = z.dir * 70;
        if (tumble > 0) {
            tumble -= delta;
            speed *= 1 - delta * 2.5;
            if (tumble <= 0) {
                angle = 0;
                speed = 30;
            }
        } else if (air > 0) {
            airTime += delta;
            spin += steer * 8 * delta;
            if (input.held('up')) grab += delta;
            air -= delta;
            if (air <= 0) {
                air = 0;
                land();
            }
        } else {
            angle += steer * bd.turn * delta;
            if (!steer) angle *= 1 - delta * 1.2;
            angle = Math.max(-1.35, Math.min(1.35, angle));
            let target = bd.speed * (0.25 + 0.75 * Math.cos(angle));
            if (actions.isDown('dash')) target *= 0.3;
            else if (input.held('down')) target *= 1.12;
            speed += (target - speed) * delta * (speed < target ? 0.9 : 2.4);
            if (actions.justPressed('fire')) jump(false);
        }
        const vx = Math.sin(angle) * speed + (tumble > 0 ? 0 : wind);
        const vy = Math.cos(angle) * speed;
        x += vx * delta;
        pos += vy * delta;
        if (x < X0 + 8 || x > X1 - 8) {
            x = Math.max(X0 + 8, Math.min(X1 - 8, x));
            speed *= 1 - delta * 3;
            angle *= 0.9;
        }
        const h = air > 0 ? peak * 4 * (1 - air / (peak > 15 ? 0.95 : 0.55)) * (air / (peak > 15 ? 0.95 : 0.55)) : 0;

        for (const o of objs) {
            if (o.done) continue;
            const dy = o.y - pos;
            if (dy < -60) continue;
            if (dy > 260) break;
            if (o.kind === 'boulder') {
                if (pos > o.y - 170) o.x += o.vx * delta;
                if (o.x < X0 - 30 || o.x > X1 + 30) {
                    if (pos > o.y - 170) o.done = true;
                    continue;
                }
            }
            const dx = o.x - x;
            const crossed = prevPos < o.y && pos >= o.y;
            if (tumble > 0) continue;
            if (o.kind === 'rock' && Math.abs(dx) < o.half + 2 && Math.abs(dy) < 7 && h < 6) crash('¡Roca!');
            else if (o.kind === 'boulder' && Math.hypot(dx, dy) < 13 && h < 8) crash('¡Piedra rodante!');
            else if (o.kind === 'vent') {
                const hot = (t + o.phase) % 2.6 < 1;
                if (hot && Math.abs(dx) < 12 && Math.abs(dy) < 9 && h < 6) crash('¡Fumarola!');
            } else if (o.kind === 'crack' && crossed && Math.abs(dx) < o.half && h < 3) crash('¡A la grieta!');
            else if (o.kind === 'ramp' && air === 0 && Math.abs(dx) < 14 && Math.abs(dy) < 7) jump(true);
            else if (o.kind === 'obsidian' && Math.hypot(dx, dy) < 12 && h < 14) {
                o.done = true;
                destroy(o.obj);
                runGems++;
                score += 50;
                sfx.gem.play();
                burst(o.x, sy(o.y), ['#b48ead', '#e0c8ff'], 6, 40);
            } else if (o.kind === 'gate' && crossed) {
                o.done = true;
                if (Math.abs(dx) < o.half - 2) {
                    score += 100;
                    pop('¡Puerta!  +100', '#88c0d0');
                }
            }
        }
        if (pos >= st.len) finishStage();
        void t;
    };

    // ---------- drawing ----------
    const showSlope = (t: number) => {
        const st = STAGES[stage]!;
        const off = ((pos % 128) + 128) % 128;
        slopes.forEach((s, i) => {
            s.texture = tex.slope[stage]!;
            s.transform.y = TOP - off + i * 128 - 32;
        });
        posts.forEach((p, i) => {
            const k = Math.floor((pos - RIDER_Y + TOP) / 40) + Math.floor(i / 2);
            p.transform.x = i % 2 ? X1 + 4 : X0 - 4;
            p.transform.y = sy(k * 40);
        });
        ropes.forEach((r) => (r.visible = true));
        const fy = sy(st.len);
        finish.forEach((f, i) => {
            f.visible = fy > TOP && fy < BOTTOM;
            f.transform.x = X0;
            f.transform.y = fy + i * 4;
        });
        const vis = (o: TObj) => {
            const y = sy(o.y);
            return y > TOP - 30 && y < BOTTOM + 30;
        };
        const frame = Math.floor(t * 8);
        for (const o of objs) {
            if (o.done && o.kind !== 'gate') {
                o.obj.api.sprite.visible = false;
                o.extra.forEach((e) => (e.api.sprite.visible = false));
                continue;
            }
            const v = vis(o);
            const s = o.obj.api.sprite;
            s.visible = v;
            o.extra.forEach((e) => (e.api.sprite.visible = v));
            if (!v) continue;
            const y = sy(o.y);
            s.transform.x = o.x;
            s.transform.y = y;
            if (o.kind === 'obsidian') s.texture = tex.gem[frame % 4]!;
            else if (o.kind === 'boulder') {
                s.texture = tex.boulder[Math.abs(Math.floor(o.x / 6)) % 4]!;
            } else if (o.kind === 'crack') s.texture = crackTex(o.half * 2)[frame % 3]!;
            else if (o.kind === 'gate') {
                s.transform.x = o.x - o.half;
                const e = o.extra[0]!.api.sprite;
                e.transform.x = o.x + o.half;
                e.transform.y = y;
            } else if (o.kind === 'vent') {
                const c = (t + o.phase) % 2.6;
                const hot = c < 1;
                const warn = c > 2.1;
                s.texture = tex.vent[hot ? 1 : 0]!;
                o.extra.forEach((e, k) => {
                    const p = e.api.sprite;
                    p.visible = hot || warn;
                    const rise = ((c * 30 + k * 10) % 30);
                    p.transform.x = o.x + Math.sin(t * 3 + k) * 4;
                    p.transform.y = y - rise - 4;
                    p.transform.scaleX = p.transform.scaleY = warn && !hot ? 0.5 : 0.8 + rise / 40;
                });
            }
        }
        // the wind, drawn as streaks of ash
        let wind = 0;
        for (const z of winds) if (pos > z.y0 - 80 && pos < z.y1) wind = z.dir;
        streaks.forEach((k) => {
            k.s.visible = wind !== 0 && (state === 'run' || state === 'over');
            if (!wind) return;
            k.x += wind * 240 * (1 / 60);
            if (k.x > W + 10) k.x = -10;
            if (k.x < -10) k.x = W + 10;
            k.s.transform.x = k.x;
            k.s.transform.y = k.y;
        });
    };

    const showRider = (t: number) => {
        const showing = state === 'run' || state === 'over' || state === 'result' || state === 'title';
        rider.visible = shadow.visible = showing && state !== 'title';
        const h = air > 0 ? peak * 4 * (1 - air / (peak > 15 ? 0.95 : 0.55)) * (air / (peak > 15 ? 0.95 : 0.55)) : 0;
        const crouch = input.held('down') && air === 0;
        rider.texture = shadow.texture = tex.rider[board]![crouch ? 1 : 0]!;
        rider.transform.x = x;
        rider.transform.y = RIDER_Y - h;
        const rot = tumble > 0 ? tumble * 14 : -angle + spin;
        rider.transform.rotation = rot;
        rider.transform.scaleX = rider.transform.scaleY = 1 + h / 40 + (grab > 0 && air > 0 && input.held('up') ? 0.1 : 0);
        shadow.transform.x = x + 2 + h * 0.4;
        shadow.transform.y = RIDER_Y + 3 + h * 0.3;
        shadow.transform.rotation = rot;
        shadow.transform.scaleX = shadow.transform.scaleY = 1 - h / 60;
        if (state === 'run' && air === 0 && tumble <= 0 && speed > 60 && Math.random() < 0.6)
            burst(x - Math.sin(angle) * 8, RIDER_Y - 8, ['#4a4a56', '#5a5a66'], 1, 25);
        void t;
    };

    const drawHud = () => {
        const on = state === 'run' || state === 'over' || state === 'result';
        hudBg.visible = gemIcon.visible = gemText.visible = stageText.visible = scoreText.visible = timeText.visible = progBg.visible = progFill.visible = on;
        helmets.forEach((hm, i) => (hm.visible = on && i < lives));
        if (!on) return;
        gemText.text = String(runGems);
        stageText.text = STAGES[stage]!.name;
        scoreText.text = String(score);
        timeText.text = runTime.toFixed(1) + 's';
        progFill.transform.scaleX = Math.max(1, Math.min(1, pos / STAGES[stage]!.len) * W);
        bannerBg.visible = banner.visible = state === 'run' && stateTime < 1.8;
    };

    const drawStory = (delta: number, t: number) => {
        const on = state === 'story';
        panelBg.visible = ground.visible = pBack.visible = box.visible = boxEdge.visible = who.visible = says.visible = on;
        if (!on) {
            pFace.visible = more.visible = false;
            return;
        }
        bannerBg.visible = banner.visible = false;
        const p = story[panel]!;
        typed = Math.min(p.text.length, typed + delta * 45);
        says.text = p.text.slice(0, Math.floor(typed));
        more.visible = typed >= p.text.length && Math.floor(t * 3) % 2 === 0;
        who.text = p.who ? NAMES[p.who] : '';
        panelBg.tint = getColor(p.bg === 'volcano' ? '#8ab0d8' : p.bg === 'quesillo' ? '#f0b070' : '#6a9ad0');
        ground.tint = getColor(p.bg === 'volcano' ? '#2a2a32' : p.bg === 'quesillo' ? '#a8784a' : '#c8a070');
        if (p.bg === 'leon') {
            pBack.texture = tex.cathedral;
            pBack.transform.x = p.who ? (p.who === 'luna' ? 250 : 140) : W / 2;
            pBack.transform.y = 70;
            pBack.transform.scaleX = pBack.transform.scaleY = 1;
        } else if (p.bg === 'volcano') {
            pBack.texture = tex.volcano[Math.floor(t * 4) % 4]!;
            pBack.transform.x = p.who === 'luna' ? 250 : p.who ? 150 : W / 2;
            pBack.transform.y = 70;
            pBack.transform.scaleX = pBack.transform.scaleY = 1.2;
        } else {
            pBack.texture = tex.quesillo;
            pBack.transform.x = p.who === 'luna' ? 260 : 130;
            pBack.transform.y = 100 + Math.sin(t * 2) * 2;
            pBack.transform.scaleX = pBack.transform.scaleY = 3;
        }
        pFace.visible = !!p.who;
        if (p.who) {
            const talking = typed < p.text.length && Math.floor(t * 10) % 2 === 0;
            pFace.texture = (p.who === 'luna' ? tex.luna : tex.chepe)[talking ? 1 : 0]!;
            pFace.transform.x = p.who === 'luna' ? 70 : W - 70;
            pFace.transform.y = 104;
            pFace.transform.scaleX = p.who === 'chepe' ? -2 : 2;
        }
    };

    const drawOverlay = (t: number) => {
        const on = state === 'title' || state === 'result' || (state === 'over' && stateTime > 1) || paused;
        shade.visible = big.visible = sub.visible = info.visible = info2.visible = prompt.visible = prompt2.visible = on;
        titleVolcano.visible = titleBoard.visible = state === 'title';
        if (!on) return;
        const blink = Math.floor(t * 2) % 2 === 0;
        prompt2.text = MOBILE ? 'B: volver al menú' : 'Shift o L: volver al menú';
        if (state === 'title') {
            big.text = 'VOLCANAZO';
            big.tint = getColor('#ff8c1a');
            sub.text = 'Volcano boarding en el Cerro Negro, León\nRécord: ' + (arcadeStore.state.volcanazo || 0) + '   ·   Obsidianas: ' + arcadeStore.state.obsidianas;
            titleVolcano.texture = tex.volcano[Math.floor(t * 4) % 4]!;
            titleVolcano.transform.y = 96;
            titleBoard.texture = tex.rider[board]![0]!;
            titleBoard.transform.rotation = Math.sin(t * 2) * 0.3;
            titleBoard.transform.y = 118;
            const n = unlocked();
            info.text = '◀  ' + BOARDS[board]!.name + '  ▶';
            info.transform.y = 138;
            info2.text = n < 3 ? 'Siguiente: ' + BOARDS[n]!.name + ' (' + BOARDS[n]!.need + ')' : 'Todas las tablas desbloqueadas';
            info2.transform.y = 152;
            prompt.text = blink ? (MOBILE ? 'PULSA START O A' : 'PULSA ENTER PARA EMPEZAR') : '';
        } else if (state === 'result') {
            big.text = '¡Abajo!';
            big.tint = getColor('#a3be8c');
            const p = par(STAGES[stage]!);
            sub.text = 'Tiempo: ' + runTime.toFixed(1) + 's   ·   Obsidianas: ' + runGems + '\nOro ' + p[0]!.toFixed(0) + 's · Plata ' + p[1]!.toFixed(0) + 's · Bronce ' + p[2]!.toFixed(0) + 's';
            info.transform.y = 100;
            info.text = medal >= 0 ? 'Medalla de ' + MEDALS[medal]!.name + '  +' + MEDALS[medal]!.bonus : 'Sin medalla esta vez';
            info.tint = getColor(medal >= 0 ? MEDALS[medal]!.color : '#81a1c1');
            info2.transform.y = 120;
            info2.text = 'Puntos: ' + score + (unlockedNow ? '\n¡Desbloqueaste la ' + unlockedNow + '!' : '');
            prompt.text = blink ? 'A: seguir' : '';
        } else if (state === 'over') {
            big.text = 'Sin cascos';
            big.tint = getColor('#bf616a');
            sub.text = 'Demasiados golpes en ' + STAGES[stage]!.name + '.';
            info.text = '';
            info2.text = '';
            prompt.text = blink ? 'A: intentar otra vez' : '';
        } else {
            big.text = 'PAUSA';
            big.tint = getColor('#ffffff');
            sub.text = '';
            info.text = '';
            info2.text = '';
            prompt.text = MOBILE ? 'START: seguir' : 'P: seguir';
        }
    };

    useUpdate((delta, t) => {
        input.poll();
        const a = actions.justPressed('fire');
        const back = actions.justPressed('dash');
        const pause = actions.justPressed('pause') || (!MOBILE && keys.justPressed('Enter') && state !== 'run');
        for (let i = sparks.length - 1; i >= 0; i--) {
            const s = sparks[i]!;
            s.life -= delta;
            s.x += s.vx * delta;
            s.y += s.vy * delta;
            s.vx *= 0.92;
            s.vy *= 0.92;
            s.obj.api.sprite.transform.x = s.x;
            s.obj.api.sprite.transform.y = s.y;
            if (s.life <= 0) {
                destroy(s.obj);
                sparks.splice(i, 1);
            }
        }
        for (let i = pops.length - 1; i >= 0; i--) {
            const p = pops[i]!;
            p.life -= delta;
            p.obj.api.label.transform.y -= 20 * delta;
            if (p.life <= 0) {
                destroy(p.obj);
                pops.splice(i, 1);
            }
        }

        if (state === 'title') {
            stateTime += delta;
            pos += delta * 60;
            const n = unlocked();
            if (input.pressed('left')) board = (board + n - 1) % n;
            if (input.pressed('right')) board = (board + 1) % n;
            if (back) scene.change('Menu');
            else if (stateTime > 0.3 && (a || pause)) {
                arcadeStore.set((s) => {
                    s.tabla = board;
                });
                score = 0;
                tell('intro', () => startStage(0));
            }
        } else if (state === 'story') {
            pos += delta * 30;
            if (pause) afterStory();
            else if (back) scene.change('Menu');
            else if (a) {
                const p = story[panel]!;
                if (typed < p.text.length) typed = p.text.length;
                else if (panel + 1 < story.length) {
                    panel++;
                    typed = 0;
                } else afterStory();
            }
        } else if (state === 'result') {
            stateTime += delta;
            if (stateTime > 0.8 && (a || pause)) {
                if (stage === 0) tell('after1', () => startStage(1));
                else if (stage === 1) tell('after2', () => startStage(2));
                else
                    tell('ending', () => {
                        clearObjs();
                        state = 'title';
                        stateTime = 0;
                        board = unlocked() - 1;
                    });
            }
        } else if (paused) {
            if (pause) {
                paused = false;
                music.fade(1, 0.3);
            } else if (back) scene.change('Menu');
        } else if (state === 'over') {
            stateTime += delta;
            if (stateTime > 1 && back) scene.change('Menu');
            else if (stateTime > 1 && a) tell('crash', () => startStage(stage));
        } else if (pause) {
            paused = true;
            music.fade(0.25, 0.3);
        } else run(delta, t);

        showSlope(t);
        showRider(t);
        drawHud();
        drawStory(delta, t);
        drawOverlay(t);
    });

    return createScene();
};
