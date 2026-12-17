// BRÚJULA DEL CORSARIO: a treasure hunt across Lake Cocibolca, original to this console. Three
// hundred years ago pirates sacked Granada and took the church's golden bell; a corsair from the
// town stole it back and hid it in chests among the islands. Chela, a boat girl from the Isletas,
// finds his brass compass in Abuelo Moncho's trunk and sails out for it, with Capitán Garrobo's
// smugglers after the same gold.
//
// On a phone the boat is steered by turning round on the spot with the phone: the compass heading
// is the boat's heading, on a map seen from above. The d-pad, the keys, the stick or a finger on
// the screen steer too. A holds the sail full, B fires the little cannon.
import { createScene, createSprite, createText, getColor, useActions, useKeyboard, usePointer, useScene, useSound, useUpdate } from 'nacatamalon';
import type { TColor, TSprite, TText, TTexture } from 'nacatamalon';
import { bloom, usePostProcess } from 'nacatamalon/effects';
import { createPixelTexture, createPixels, updatePixelTexture } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { MOBILE, joystick, sobreControl } from '../layout';
import { SCREEN_H, SCREEN_W } from '../screen';
import { BRU, drawBarco, drawRosa } from '../arcade/brujula-icon';
import type { TBarco } from '../arcade/brujula-icon';
import { ISLAS, MH, MW, T, WORLD_H, WORLD_W, bajo, crearLago, islaLibre, pintarCarta, pintarLago, pintarOlas, solido } from '../arcade/brujula-map';
import type { TIsla, TLago, TPunto } from '../arcade/brujula-map';
import {
    drawAleta, drawAnillo, drawBala, drawBarril, drawBolita, drawCampana, drawCara, drawCascoIcon, drawCinta, drawCofre, drawFlecha, drawMoneda, drawOscuro, drawPunto, drawRemolino, drawSolIcon, drawSombra,
} from '../arcade/brujula-art';
import { armarBrujula, brujula, desarmarBrujula, giroCorto, hayBrujula } from '../arcade/brujula-sensor';
import { brujulaStore } from '../arcade/brujula-store';
import { SFX, decay, sound, sweep } from '../arcade/synth';
import { useArcadeInput } from '../arcade/input';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';
import { composeSong } from '../music';
import type { TTheme } from '../music';

const BRUJULA_THEME: TTheme = { root: 45, minor: true, tempo: 128, chords: [[0, 'm'], [8, 'M'], [10, 'M'], [7, 'M']], drums: 'groove', duty: 0.25 };

const W = SCREEN_W;
const H = SCREEN_H;
const HUD_H = 14;
const TAPE_W = 100;
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

// test params: ?juego=brujula&etapa=3&jugar starts that island, &libre the open sea, &auto sails by
// itself, &dios can't be hurt, &brujula steers with the compass even on a computer (send it
// deviceorientation events)
const QUERY = new URLSearchParams(location.search);
const AUTO = QUERY.has('auto');
const GOD = QUERY.has('dios');
const FORCE_COMPASS = QUERY.has('brujula');
const START_NOW = QUERY.has('jugar') || QUERY.has('etapa') || QUERY.has('libre') || AUTO;
const START_STAGE = Math.max(1, Math.min(5, Math.floor(Number(QUERY.get('etapa')) || 1)));
const START_LIBRE = QUERY.has('libre');

const SPEED = { cruise: 46, full: 78, slow: 16, shallow: 30 };
const HULL = 3;
const BOAT_R = 5;
const REVEAL = 96;
/** The fog: 2 x 2 cells to a tile. */
const FS = 2;
const FW = MW * FS;
const FH = MH * FS;
const CELL = T / FS;

type TQuien = 'abuelo' | 'garrobo' | 'chela';
type TLinea = [TQuien, string];

const NOMBRE: Record<TQuien, string> = { abuelo: 'Abuelo Moncho', garrobo: 'Capitán Garrobo', chela: 'Chela' };

const HISTORIA: TLinea[] = [
    ['abuelo', 'Hace más de trescientos años los piratas saquearon Granada. Se llevaron hasta la campana de oro de la iglesia.'],
    ['abuelo', 'Un corsario granadino se la quitó de vuelta y la escondió en el lago, repartida en cofres entre las islas. Nunca dijo dónde.'],
    ['abuelo', 'Esta es su brújula, Chela. No apunta al norte: apunta al oro. Girá con ella en la mano y la panga gira con vos.'],
    ['garrobo', '¡Ja! El Capitán Garrobo también anda tras ese oro, chavala. Mis pangas te van a estar esperando.'],
    ['chela', 'Ya veremos, Garrobo. ¡Zarpamos, abuelo, antes de que se ponga el sol!'],
];
const FINAL: TLinea[] = [
    ['chela', '¡Abuelo! ¡La campana del corsario! Estaba en el último cofre.'],
    ['abuelo', 'Trescientos años esperó en el fondo del lago. Mañana vuelve a sonar en Granada.'],
    ['garrobo', '...Bueno, chavala. Ganaste vos. ¿Me dejás tocarla aunque sea una vez?'],
    ['chela', 'Solo si venís a misa el domingo, Garrobo.'],
];
const INTRO: TLinea[] = [
    ['abuelo', 'Buscá los cofres entre las isletas. La flecha dorada te dice para dónde. Volvé al muelle antes de que oscurezca.'],
    ['abuelo', 'En Zapatera andan las pangas de Garrobo. Con B disparás el cañoncito y las dejás mareadas.'],
    ['abuelo', 'Cuidado con los tiburones del lago, mija: dan vueltas y se tiran de golpe. Un cañonazo los espanta.'],
    ['abuelo', 'Se vino la tormenta. Solo ves lo que alumbra tu farol, y los remolinos jalan fuerte.'],
    ['garrobo', '¡Saqué el galeón, chavala! Ese último cofre es mío. (Tres cañonazos lo hunden, mija.)'],
];

const SOUNDS = {
    splash: () => sound({ len: 0.35, noise: () => 1, noiseTone: (t) => 0.5 - t * 0.4, env: decay(1.4), vol: 0.32 }, { len: 0.2, freq: sweep(300, 90), wave: 'sine', env: decay(1.5), vol: 0.25 }),
    cannon: () => sound({ len: 0.4, noise: () => 1, noiseTone: (t) => 0.6 - t * 0.5, env: decay(1.8), vol: 0.45 }, { len: 0.22, freq: sweep(160, 45), wave: 'sine', env: decay(1.2), vol: 0.55 }),
    coin: () => sound({ len: 0.05, freq: () => 1568, duty: 0.25, env: decay(1.5), vol: 0.14 }, { len: 0.2, freq: (t) => (t < 0.25 ? 0 : 2093), duty: 0.25, env: (t) => (t < 0.25 ? 0 : Math.pow(1 - t, 1.2)), vol: 0.14 }),
    chest: SFX.powerup,
    clear: SFX.clear,
    bump: () => sound({ len: 0.18, noise: () => 1, noiseTone: () => 0.25, env: decay(2), vol: 0.35 }, { len: 0.12, freq: sweep(130, 60), wave: 'tri', env: decay(1.5), vol: 0.4 }),
    crack: () => sound({ len: 0.3, noise: () => 1, noiseTone: (t) => 0.8 - t * 0.6, env: decay(1.6), vol: 0.4 }, { len: 0.25, freq: sweep(220, 50, 0.6), duty: 0.5, env: decay(1.3), vol: 0.22 }),
    thunder: () => sound({ len: 1.6, noise: () => 1, noiseTone: (t) => 0.3 - t * 0.27, env: (t) => (t < 0.02 ? t / 0.02 : Math.pow(1 - t, 1.6)) * (0.7 + Math.sin(t * 40) * 0.3), vol: 0.5 }),
    shark: () => sound({ len: 0.5, freq: (t) => 140 + Math.sin(t * 30) * 30, wave: 'saw', env: (t) => Math.sin(t * Math.PI), vol: 0.22 }),
    dive: () => sound({ len: 0.6, freq: (t) => 500 - 380 * t + Math.sin(t * 90) * 50, wave: 'sine', env: (t) => Math.sin(t * Math.PI), vol: 0.2 }),
    repair: () => sound({ len: 0.08, freq: () => 880, duty: 0.25, env: decay(2), vol: 0.14 }, { len: 0.25, freq: (t) => (t < 0.3 ? 0 : 1320), duty: 0.25, env: (t) => (t < 0.3 ? 0 : 1 - t), vol: 0.14 }),
    sink: SFX.death,
    boom: SFX.boomBig,
    blip: () => sound({ len: 0.05, freq: () => 880, duty: 0.25, env: decay(2), vol: 0.12 }),
    pick: () => sound({ len: 0.1, freq: sweep(600, 1200), duty: 0.25, env: decay(1.4), vol: 0.16 }),
    horn: () => sound({ len: 0.7, freq: (t) => 196 + (t > 0.5 ? 0 : 0) , wave: 'saw', env: (t) => Math.min(1, t * 10) * (1 - t), vol: 0.18 }, { len: 0.7, freq: () => 247, wave: 'saw', env: (t) => Math.min(1, t * 10) * (1 - t), vol: 0.12 }),
};

type TState = 'title' | 'story' | 'permiso' | 'calib' | 'intro' | 'play' | 'clear' | 'over' | 'final';

type TPanga = { s: TSprite; x: number; y: number; h: number; v: number; home: TPunto; tx: number; ty: number; mode: 'patrol' | 'chase' | 'back' | 'stun'; t: number; retarget: number; alive: boolean };
type TShark = { fin: TSprite; body: TSprite; x: number; y: number; home: TPunto; a: number; mode: 'circle' | 'dash' | 'rest' | 'gone'; t: number; vx: number; vy: number; cd: number };
type TBall = { s: TSprite; on: boolean; x: number; y: number; vx: number; vy: number; life: number; enemy: boolean };
type TPart = { s: TSprite; on: boolean; x: number; y: number; vx: number; vy: number; life: number; max: number; grow: number; size: number; color: string; a: number; screen: boolean; drag: number };
type TPop = { t: TText; on: boolean; x: number; y: number; life: number };

export const Brujula = () => {
    usePostProcess(bloom({ threshold: 0.82, intensity: 0.55, radius: 6 }));
    useScreenLook();
    useScreenOffset();
    const actions = useActions();
    const keys = useKeyboard();
    const pointer = usePointer();
    const scene = useScene();
    const input = useArcadeInput();
    const music = useBackgroundMusic(composeSong(BRUJULA_THEME, 31));
    const snd = Object.fromEntries(Object.entries(SOUNDS).map(([k, f]) => [k, useSound(f(), { volume: 0.9 })])) as Record<keyof typeof SOUNDS, ReturnType<typeof useSound>>;
    const sfx = (name: keyof typeof SOUNDS, vol = 0.9) => {
        snd[name].setVolume(vol);
        snd[name].play();
    };
    const st = brujulaStore.state;

    // ---------- colours ----------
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
    const clamp = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v));

    // ---------- textures (all made here: they can't be made from an update) ----------
    const tx = (p: TPixels) => createPixelTexture(p);
    const ANG = 32;
    const barcos = (k: TBarco, frames = 1) => Array.from({ length: frames }, (_, f) => Array.from({ length: ANG }, (_, a) => tx(drawBarco(k, (a / ANG) * TAU, f))));
    const tex = {
        chela: barcos('chela', 2),
        panga: barcos('panga', 2),
        galeon: barcos('galeon')[0]!,
        cofre: tx(drawCofre(false)),
        cofreAbierto: tx(drawCofre(true)),
        moneda: [0, 1, 2, 3].map((f) => tx(drawMoneda(f))),
        barril: tx(drawBarril()),
        aleta: [0, 1].map((f) => tx(drawAleta(f))),
        sombra: tx(drawSombra()),
        remolino: [0, 1, 2, 3].map((f) => tx(drawRemolino(f))),
        bala: tx(drawBala()),
        bolita: tx(drawBolita(4)),
        bolitaG: tx(drawBolita(10)),
        anillo: tx(drawAnillo(8)),
        punto: tx(drawPunto()),
        flecha: tx(drawFlecha()),
        casco: [tx(drawCascoIcon(false)), tx(drawCascoIcon(true))],
        sol: tx(drawSolIcon()),
        cinta: tx(drawCinta(TAPE_W)),
        oscuro: tx(drawOscuro(192, 128, 27)),
        cara: Object.fromEntries((['abuelo', 'garrobo', 'chela'] as TQuien[]).map((q) => [q, [false, true].map((b) => tx(drawCara(q, b)))])) as Record<TQuien, TTexture[]>,
        campana: tx(drawCampana()),
        olas: [tx(pintarOlas(false)), tx(pintarOlas(true))],
    };
    const rosaP = createPixels(96, 96);
    drawRosa(rosaP, 48, 48, 40);
    const rosaTex = tx(rosaP);
    // the lake's pictures are repainted for each island into the same textures
    let lagoP = createPixels(WORLD_W, WORLD_H);
    const lagoTex = tx(lagoP);
    let cartaP = createPixels(MW / 2, MH / 2);
    const cartaTex = tx(cartaP);
    const fogP = createPixels(FW, FH);
    const fogTex = tx(fogP);
    const fogMiniP = createPixels(MW / 2, MH / 2);
    const fogMiniTex = tx(fogMiniP);

    // ---------- the world ----------
    const olas = createSprite({ texture: tex.olas[0]!, width: W + 64, height: H + 64, tile: true, anchor: { x: 0, y: 0 }, zIndex: -60 });
    const mapa = createSprite({ texture: lagoTex, anchor: { x: 0, y: 0 }, zIndex: -50 });
    const fogS = createSprite({ texture: fogTex, smooth: true, anchor: { x: 0, y: 0 }, transform: { scaleX: CELL, scaleY: CELL }, zIndex: 10 });
    const nombres = Array.from({ length: 4 }, () => createText({ text: '', anchor: { x: 0.5, y: 0.5 }, tint: 'rgba(255,255,255,0.55)', zIndex: -44, font: 'nacatamalon:thin', visible: false }));

    let lago: TLago = crearLago(ISLAS[0]!);
    const fog = new Float32Array(FW * FH);
    let fogDirty = false;
    let fogMiniT = 0;

    // ---------- the boat ----------
    const boat = { x: 0, y: 0, h: 0, ht: 0, v: 0, kx: 0, ky: 0, frame: 0 };
    const boatS = createSprite({ texture: tex.chela[0]![0]!, zIndex: -10 });
    const boatShadow = createSprite({ texture: tex.bolitaG, zIndex: -12, tint: 'rgba(4,16,30,0.35)', transform: { scaleX: 0.9, scaleY: 0.9 } });
    const flecha = createSprite({ texture: tex.flecha, zIndex: 18 });
    let casco = HULL;
    let invul = 0;
    let cannonCd = 0;
    let sinking = 0;
    let diving = 0;
    let divingCofre = -1;

    // ---------- things in the water ----------
    const cofres: { p: TPunto; found: boolean; s: TSprite; glint: TSprite; ringT: number }[] = Array.from({ length: 6 }, () => ({
        p: { x: 0, y: 0 },
        found: true,
        s: createSprite({ texture: tex.cofreAbierto, zIndex: -28, visible: false }),
        glint: createSprite({ texture: tex.bolita, blend: 'additive', zIndex: -27, tint: BRU.gold, visible: false }),
        ringT: 0,
    }));
    const monedas: { p: TPunto; on: boolean; s: TSprite; ph: number }[] = Array.from({ length: 44 }, () => ({ p: { x: 0, y: 0 }, on: false, s: createSprite({ texture: tex.moneda[0]!, zIndex: -29, visible: false }), ph: Math.random() * TAU }));
    const barriles: { p: TPunto; on: boolean; s: TSprite }[] = Array.from({ length: 3 }, () => ({ p: { x: 0, y: 0 }, on: false, s: createSprite({ texture: tex.barril, zIndex: -29, visible: false }) }));
    const remolinos: { p: TPunto; s: TSprite }[] = Array.from({ length: 3 }, () => ({ p: { x: 0, y: 0 }, s: createSprite({ texture: tex.remolino[0]!, zIndex: -38, blend: 'additive', tint: 'rgba(200,240,255,0.7)', visible: false }) }));
    let nRemolinos = 0;
    const pangas: TPanga[] = Array.from({ length: 4 }, () => ({
        s: createSprite({ texture: tex.panga[0]![0]!, zIndex: -20, visible: false }),
        x: 0, y: 0, h: 0, v: 0, home: { x: 0, y: 0 }, tx: 0, ty: 0, mode: 'patrol' as const, t: 0, retarget: 0, alive: false,
    }));
    const sharks: TShark[] = Array.from({ length: 4 }, () => ({
        fin: createSprite({ texture: tex.aleta[0]!, zIndex: -24, visible: false }),
        body: createSprite({ texture: tex.sombra, zIndex: -26, visible: false }),
        x: 0, y: 0, home: { x: 0, y: 0 }, a: 0, mode: 'gone' as const, t: 0, vx: 0, vy: 0, cd: 0,
    }));
    const galeon = { s: createSprite({ texture: tex.galeon[0]!, zIndex: -19, visible: false }), x: 0, y: 0, h: 0, hp: 0, alive: false, fireT: 3, stun: 0, sinkT: 0, hitT: 0 };
    const balls: TBall[] = Array.from({ length: 16 }, () => ({ s: createSprite({ texture: tex.bala, zIndex: -5, visible: false }), on: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, enemy: false }));

    // ---------- effects ----------
    const parts: TPart[] = Array.from({ length: 220 }, () => ({
        s: createSprite({ texture: tex.bolita, zIndex: 0, visible: false }),
        on: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, grow: 0, size: 1, color: '#ffffff', a: 1, screen: false, drag: 0,
    }));
    const part = (texture: TTexture, x: number, y: number, vx: number, vy: number, o: { life?: number; color?: string; size?: number; grow?: number; add?: boolean; z?: number; a?: number; screen?: boolean; drag?: number } = {}) => {
        const p = parts.find((q) => !q.on);
        if (!p) return;
        Object.assign(p, { on: true, x, y, vx, vy, life: o.life ?? 0.6, max: o.life ?? 0.6, size: o.size ?? 1, grow: o.grow ?? 0, color: o.color ?? '#ffffff', a: o.a ?? 1, screen: o.screen ?? false, drag: o.drag ?? 0 });
        p.s.texture = texture;
        p.s.blend = o.add ? 'additive' : 'alpha';
        p.s.zIndex = o.z ?? 0;
        p.s.visible = true;
    };
    const splash = (x: number, y: number, n = 10, color = BRU.foam) => {
        for (let i = 0; i < n; i++) {
            const a = rnd(0, TAU);
            const v = rnd(20, 70);
            part(tex.punto, x, y, Math.cos(a) * v, Math.sin(a) * v, { life: rnd(0.3, 0.6), color, drag: 3 });
        }
        part(tex.anillo, x, y, 0, 0, { life: 0.5, size: 0.4, grow: 2.4, color, a: 0.8, z: -35 });
    };
    const humo = (x: number, y: number, n = 6, color = BRU.smoke) => {
        for (let i = 0; i < n; i++) part(tex.bolita, x + rnd(-4, 4), y + rnd(-4, 4), rnd(-12, 12), rnd(-22, -6), { life: rnd(0.6, 1.1), size: rnd(0.8, 1.4), grow: 1.2, color, a: 0.7 });
    };
    const chispas = (x: number, y: number, n: number, color: string) => {
        for (let i = 0; i < n; i++) {
            const a = rnd(0, TAU);
            const v = rnd(30, 110);
            part(tex.punto, x, y, Math.cos(a) * v, Math.sin(a) * v - 20, { life: rnd(0.4, 0.9), color, add: true, drag: 2, z: 2 });
        }
    };
    const pops: TPop[] = Array.from({ length: 8 }, () => ({ t: createText({ text: '', anchor: { x: 0.5, y: 0.5 }, zIndex: 25, visible: false }), on: false, x: 0, y: 0, life: 0 }));
    const pop = (x: number, y: number, text: string, color: string) => {
        const p = pops.find((q) => !q.on);
        if (!p) return;
        Object.assign(p, { on: true, x, y, life: 1 });
        p.t.text = text;
        tint(p.t, color);
        p.t.visible = true;
    };

    // the storm and the dusk
    const oscuro = createSprite({ texture: tex.oscuro, transform: { scaleX: 4, scaleY: 4 }, zIndex: 12, visible: false });
    const rain = Array.from({ length: 70 }, () => ({ s: createSprite({ width: 1, height: 7, zIndex: 14, tint: 'rgba(170,210,255,0.45)', visible: false, transform: { rotation: 0.35 } }), x: rnd(0, W), y: rnd(0, H), v: rnd(220, 300) }));
    const flash = createSprite({ width: W, height: H, anchor: { x: 0, y: 0 }, tint: 'rgba(255,255,255,0)', zIndex: 16 });
    const dusk = createSprite({ width: W, height: H, anchor: { x: 0, y: 0 }, tint: 'rgba(255,120,60,0)', zIndex: 15 });
    let flashT = 0;
    let rayoT = 6;
    let shake = 0;
    let viento = { x: 0, y: 0, a: 0 };

    // ---------- HUD ----------
    createSprite({ width: W, height: HUD_H, anchor: { x: 0, y: 0 }, tint: 'rgba(8,19,31,0.86)', zIndex: 30 });
    createSprite({ width: W, height: 1, anchor: { x: 0, y: 0 }, transform: { y: HUD_H }, tint: 'rgba(56,217,169,0.5)', zIndex: 30 });
    const hullIcons = [0, 1, 2].map((i) => createSprite({ texture: tex.casco[1]!, anchor: { x: 0, y: 0 }, transform: { x: 4 + i * 12, y: 3 }, zIndex: 31 }));
    const cofreIcon = createSprite({ texture: tex.cofre, anchor: { x: 0, y: 0 }, transform: { x: 42, y: 0, scaleX: 0.75, scaleY: 0.75 }, zIndex: 31 });
    const cofreText = createText({ text: '0/3', anchor: { x: 0, y: 0 }, transform: { x: 57, y: 3 }, tint: BRU.gold, zIndex: 31 });
    const monedaIcon = createSprite({ texture: tex.moneda[0]!, anchor: { x: 0, y: 0 }, transform: { x: 84, y: 3 }, zIndex: 31 });
    const puntosText = createText({ text: '0', anchor: { x: 0, y: 0 }, transform: { x: 96, y: 3 }, tint: '#ffffff', zIndex: 31 });
        const tape = createSprite({ texture: tex.cinta, width: TAPE_W, height: 11, uvOffset: { x: 0, y: 0 }, uvScale: { x: TAPE_W / (720 + TAPE_W), y: 1 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 1 }, zIndex: 31 });
    const tapeMark = createSprite({ width: 1, height: 13, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 0 }, tint: BRU.gold, zIndex: 32 });
    const tapeEdgeL = createSprite({ width: 12, height: HUD_H, anchor: { x: 0, y: 0 }, transform: { x: W / 2 - TAPE_W / 2, y: 0 }, tint: 'rgba(8,19,31,0.6)', zIndex: 32 });
    const tapeEdgeR = createSprite({ width: 12, height: HUD_H, anchor: { x: 1, y: 0 }, transform: { x: W / 2 + TAPE_W / 2, y: 0 }, tint: 'rgba(8,19,31,0.6)', zIndex: 32 });
    const solBar = createSprite({ width: 44, height: 2, anchor: { x: 0, y: 0.5 }, transform: { x: W - 80, y: 7 }, tint: 'rgba(255,210,90,0.35)', zIndex: 31 });
    const solIcon = createSprite({ texture: tex.sol, zIndex: 32, transform: { x: W - 80, y: 7 } });
    const tiempoText = createText({ text: '', anchor: { x: 1, y: 0 }, transform: { x: W - 4, y: 3 }, tint: '#ffffff', zIndex: 31 });
    // the little chart in the corner
    const MINI_X = W - MW / 2 - 4;
    const MINI_Y = H - MH / 2 - 4;
    const miniFrame = createSprite({ width: MW / 2 + 2, height: MH / 2 + 2, anchor: { x: 0, y: 0 }, transform: { x: MINI_X - 1, y: MINI_Y - 1 }, tint: 'rgba(56,217,169,0.7)', zIndex: 30 });
    const mini = createSprite({ texture: cartaTex, anchor: { x: 0, y: 0 }, transform: { x: MINI_X, y: MINI_Y }, zIndex: 31 });
    const miniFog = createSprite({ texture: fogMiniTex, anchor: { x: 0, y: 0 }, transform: { x: MINI_X, y: MINI_Y }, zIndex: 32 });
    const miniDock = createSprite({ width: 3, height: 3, zIndex: 33, tint: BRU.mint });
    const miniBoat = createSprite({ width: 2, height: 2, zIndex: 34, tint: '#ffffff' });
    const miniX = cofres.map(() => createSprite({ width: 2, height: 2, zIndex: 33, tint: BRU.gold, visible: false }));
    const hudParts = [miniFrame, mini, miniFog, miniDock, miniBoat];
    // the dialogue box
    const DLG_W = W - MW / 2 - 14;
    const dlgBox = createSprite({ width: DLG_W, height: 32, anchor: { x: 0, y: 0 }, transform: { x: 4, y: H - 36 }, tint: 'rgba(8,19,31,0.92)', zIndex: 40, visible: false });
    const dlgEdge = createSprite({ width: DLG_W, height: 1, anchor: { x: 0, y: 0 }, transform: { x: 4, y: H - 36 }, tint: BRU.mint, zIndex: 41, visible: false });
    const dlgFace = createSprite({ texture: tex.cara.abuelo[0]!, anchor: { x: 0, y: 0 }, transform: { x: 8, y: H - 32 }, zIndex: 41, visible: false });
    const dlgName = createText({ text: '', anchor: { x: 0, y: 0 }, transform: { x: 37, y: H - 33 }, tint: BRU.gold, zIndex: 41, font: 'nacatamalon:thin', visible: false });
    const dlgText = createText({ text: '', style: { maxWidth: DLG_W - 40 }, anchor: { x: 0, y: 0 }, transform: { x: 37, y: H - 24 }, tint: '#ffffff', zIndex: 41, font: 'nacatamalon:thin', visible: false });
    let dlgT = 0;
    let dlgWho: TQuien = 'abuelo';
    const decir = (who: TQuien, text: string, time = 3.2) => {
        dlgWho = who;
        dlgT = time;
        dlgName.text = NOMBRE[who];
        dlgText.text = text;
        tint(dlgName, who === 'garrobo' ? BRU.coral : who === 'chela' ? BRU.mint : BRU.gold);
    };
    // banners
    const banner = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: H / 2 - 30 }, tint: BRU.gold, zIndex: 60, visible: false });
    const bannerSh = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2 + 1, y: H / 2 - 29 }, tint: BRU.ink, zIndex: 59, visible: false });
    const banner2 = createText({ text: '', anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2, y: H / 2 - 12 }, tint: '#ffffff', zIndex: 60, visible: false });
    const banner2Sh = createText({ text: '', anchor: { x: 0.5, y: 0.5 }, transform: { x: W / 2 + 1, y: H / 2 - 11 }, tint: BRU.ink, zIndex: 59, visible: false });
    let bannerT = 0;
    const mostrarBanner = (a: string, b: string, color: string = BRU.gold, t = 2.2) => {
        banner.text = bannerSh.text = a;
        banner2.text = banner2Sh.text = b;
        tint(banner, color);
        bannerT = t;
    };

    // ---------- screens over everything: title, story, pause, results ----------
    const shade = createSprite({ width: W, height: H, anchor: { x: 0, y: 0 }, tint: 'rgba(8,19,31,0.7)', zIndex: 80, visible: false });
    const rosa = createSprite({ texture: rosaTex, zIndex: 81, visible: false });
    const rosaBoat = createSprite({ texture: tex.chela[0]![0]!, zIndex: 82, visible: false, transform: { scaleX: 1.5, scaleY: 1.5 } });
    const big = createText({ text: '', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 16 }, tint: BRU.gold, zIndex: 84 });
    const bigSh = createText({ text: '', style: { fontSize: 24 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 + 2, y: 18 }, tint: BRU.ink, zIndex: 83 });
    const mid = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 30 }, tint: BRU.gold, zIndex: 84 });
    const midSh = createText({ text: '', style: { fontSize: 16 }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2 + 1, y: 31 }, tint: BRU.ink, zIndex: 83 });
    const sub = createText({ text: '', style: { maxWidth: W - 40, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 44 }, tint: BRU.chart, zIndex: 84, font: 'nacatamalon:thin' });
    const info = createText({ text: '', style: { maxWidth: W - 60, align: 'center' }, anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 120 }, tint: '#ffffff', zIndex: 84, font: 'nacatamalon:thin' });
    const prompt = createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: H - 18 }, tint: '#c8e8ff', zIndex: 84, font: 'nacatamalon:thin' });
    const menuLines = Array.from({ length: 7 }, (_, i) => createText({ text: '', anchor: { x: 0.5, y: 0 }, transform: { x: W / 2, y: 0 }, tint: '#ffffff', zIndex: 84, visible: false }));
    const storyFace = createSprite({ texture: tex.cara.abuelo[0]!, zIndex: 84, visible: false, transform: { scaleX: 2, scaleY: 2 } });
    const storyName = createText({ text: '', anchor: { x: 0, y: 0 }, tint: BRU.gold, zIndex: 84, visible: false });
    const storyText = createText({ text: '', style: { maxWidth: W - 110 }, anchor: { x: 0, y: 0 }, tint: '#ffffff', zIndex: 84, font: 'nacatamalon:thin', visible: false });
    const campana = createSprite({ texture: tex.campana, zIndex: 84, visible: false, transform: { scaleX: 2, scaleY: 2 } });

    // ---------- game state ----------
    let state: TState = 'title';
    let stateT = 0;
    let paused = false;
    let pauseSel = 0;
    let titleSel = 0;
    let etapa = Math.min(st.etapas + 1, 5);
    let libre = false;
    let ronda = 1;
    let isla: TIsla = ISLAS[0]!;
    let puntos = 0;
    let puntosInicio = 0;
    let recogidas = 0;
    let tiempo = 0;
    let found = 0;
    let nCofres = 0;
    let storyPage = 0;
    let story: TLinea[] = HISTORIA;
    let afterStory: () => void = () => {};
    let overReason = '';
    let tally: string[] = [];
    let galeonHundido = false;
    let modo: 'brujula' | 'cruceta' = (MOBILE || FORCE_COMPASS) && hayBrujula() ? st.modo : 'cruceta';
    if (FORCE_COMPASS) modo = 'brujula';
    let calib = 0;
    let nudge = 0;
    let rumboSuave = 0;
    let garroboDijo = false;
    let afterCalib: 'intro' | 'pause' = 'intro';

    const enBrujula = () => modo === 'brujula' && brujula.estado === 'listo';

    // ---------- fog ----------
    const FOG_RGB = [10, 22, 40];
    const pintarFog = (i: number) => {
        const o = i * 4;
        fogP.data[o] = FOG_RGB[0]!;
        fogP.data[o + 1] = FOG_RGB[1]!;
        fogP.data[o + 2] = FOG_RGB[2]!;
        fogP.data[o + 3] = Math.round(fog[i]! * (isla.tormenta ? 200 : 178));
    };
    const revelar = (x: number, y: number, r = REVEAL) => {
        const c0x = Math.max(0, Math.floor((x - r) / CELL)), c1x = Math.min(FW - 1, Math.floor((x + r) / CELL));
        const c0y = Math.max(0, Math.floor((y - r) / CELL)), c1y = Math.min(FH - 1, Math.floor((y + r) / CELL));
        for (let cy = c0y; cy <= c1y; cy++)
            for (let cx = c0x; cx <= c1x; cx++) {
                const d = Math.hypot(cx * CELL + CELL / 2 - x, cy * CELL + CELL / 2 - y);
                const t = clamp((d - (r - 28)) / 28);
                const i = cy * FW + cx;
                if (t < fog[i]! - 0.02) {
                    fog[i] = t;
                    pintarFog(i);
                    fogDirty = true;
                }
            }
    };
    const pintarFogMini = () => {
        const w = MW / 2;
        for (let y = 0; y < MH / 2; y++)
            for (let x = 0; x < w; x++) {
                const f = fog[(y * 4 + 2) * FW + x * 4 + 2]!;
                const o = (y * w + x) * 4;
                fogMiniP.data[o] = 12;
                fogMiniP.data[o + 1] = 24;
                fogMiniP.data[o + 2] = 40;
                fogMiniP.data[o + 3] = Math.round(f * 225);
            }
        updatePixelTexture(fogMiniTex);
    };

    // ---------- setting up an island ----------
    const prepararIsla = () => {
        isla = libre ? islaLibre(ronda, 1000 + ronda * 97 + Math.floor(Math.random() * 9000)) : ISLAS[etapa - 1]!;
        lago = crearLago(isla);
        lagoP = pintarLago(lago, isla.seed, isla.tormenta);
        cartaP = pintarCarta(lago, isla.tormenta);
        olas.texture = tex.olas[isla.tormenta ? 1 : 0]!;
        fog.fill(1);
        for (let i = 0; i < fog.length; i++) pintarFog(i);
        fogDirty = true;
        boat.x = lago.muelle.x;
        boat.y = lago.muelle.y;
        boat.h = boat.ht = 0;
        boat.v = 0;
        boat.kx = boat.ky = 0;
        nudge = 0;
        casco = libre && ronda > 1 ? Math.min(HULL, casco + 1) : HULL;
        invul = 0;
        sinking = 0;
        diving = 0;
        divingCofre = -1;
        tiempo = isla.tiempo;
        found = 0;
        recogidas = 0;
        galeonHundido = false;
        garroboDijo = false;
        nCofres = lago.cofres.length;
        puntosInicio = puntos;
        cofres.forEach((c, i) => {
            const p = lago.cofres[i];
            c.found = !p;
            if (p) c.p = p;
            c.s.visible = c.glint.visible = false;
            c.s.texture = tex.cofreAbierto;
            c.ringT = Math.random() * 1.5;
        });
        miniX.forEach((m) => (m.visible = false));
        monedas.forEach((m, i) => {
            const p = lago.monedas[i];
            m.on = !!p;
            if (p) m.p = { ...p };
            m.s.visible = false;
        });
        barriles.forEach((b, i) => {
            const p = lago.barriles[i];
            b.on = !!p;
            if (p) b.p = p;
            b.s.visible = false;
        });
        nRemolinos = lago.remolinos.length;
        remolinos.forEach((r, i) => {
            const p = lago.remolinos[i];
            if (p) r.p = p;
            r.s.visible = false;
        });
        pangas.forEach((g, i) => {
            const p = lago.pangas[i];
            g.alive = !!p;
            g.s.visible = false;
            if (!p) return;
            Object.assign(g, { x: p.x, y: p.y, h: Math.random() * 360, v: 0, home: p, tx: p.x, ty: p.y, mode: 'patrol', t: 0, retarget: 0 });
        });
        sharks.forEach((k, i) => {
            const p = lago.tiburones[i];
            k.fin.visible = k.body.visible = false;
            k.mode = p ? 'circle' : 'gone';
            if (!p) return;
            Object.assign(k, { x: p.x + 26, y: p.y, home: p, a: Math.random() * TAU, t: 0, vx: 0, vy: 0, cd: 1 });
        });
        galeon.alive = !!lago.galeon;
        galeon.s.visible = false;
        if (lago.galeon) Object.assign(galeon, { x: lago.galeon.x, y: lago.galeon.y, h: 180, hp: 3, fireT: 3, stun: 0, sinkT: 0, hitT: 0 });
        balls.forEach((b) => {
            b.on = false;
            b.s.visible = false;
        });
        parts.forEach((p) => {
            p.on = false;
            p.s.visible = false;
        });
        nombres.forEach((n, i) => {
            const l = lago.nombres[i];
            n.visible = !!l;
            if (l) n.text = l.t;
        });
        revelar(boat.x, boat.y, REVEAL + 30);
        flashT = 0;
        rayoT = 5;
        viento = { x: 0, y: 0, a: Math.random() * TAU };
        dlgT = 0;
    };
    // The textures were made once, from the first pixels; createPixelTexture keeps those and
    // updatePixelTexture sends them again, so each island's pictures are copied into them.
    const lagoBase = lagoP;
    const cartaBase = cartaP;
    const subir = () => {
        if (lagoP !== lagoBase) lagoBase.data.set(lagoP.data);
        if (cartaP !== cartaBase) cartaBase.data.set(cartaP.data);
        updatePixelTexture(lagoTex);
        updatePixelTexture(cartaTex);
    };

    const empezarIsla = () => {
        prepararIsla();
        subir();
        updatePixelTexture(fogTex);
        pintarFogMini();
        state = 'intro';
        stateT = 0;
        mostrarBanner(libre ? 'Mar libre · ronda ' + ronda : 'Isla ' + etapa + ' · ' + isla.nombre, isla.sub, BRU.gold, 2.6);
        const l = libre ? (['abuelo', ronda === 1 ? 'Mar abierto, mija: cofres nuevos en cada ronda. Volvé siempre al muelle.' : '¡Otra ronda! Cada vez hay más pangas.'] as TLinea) : INTRO[etapa - 1]!;
        decir(l[0], l[1], 4.5);
        sfx('horn', 0.6);
        music.fade(1, 0.5);
    };

    const zarpar = () => {
        // the compass needs a tap to be allowed (iPhone) and a reading before calibrating
        if (modo === 'brujula' && !AUTO) {
            afterCalib = 'intro';
            if (brujula.estado === 'listo') {
                prepararIsla();
                subir();
                state = 'calib';
            } else {
                armarBrujula();
                prepararIsla();
                subir();
                state = 'permiso';
            }
            stateT = 0;
            return;
        }
        empezarIsla();
    };

    const verHistoria = (lines: TLinea[], after: () => void) => {
        story = lines;
        storyPage = 0;
        afterStory = after;
        state = 'story';
        stateT = 0;
    };

    // ---------- the boat's helpers ----------
    const choca = (x: number, y: number, r = BOAT_R) => {
        if (solido(lago, x, y)) return true;
        for (let k = 0; k < 8; k++) {
            const a = (k / 8) * TAU;
            if (solido(lago, x + Math.cos(a) * r, y + Math.sin(a) * r)) return true;
        }
        return false;
    };
    const herir = (motivo: string, who: TQuien = 'chela') => {
        if (invul > 0 || GOD || sinking > 0 || state !== 'play') return;
        casco--;
        invul = 1.8;
        shake = 0.35;
        sfx('crack');
        for (let i = 0; i < 8; i++) part(tex.punto, boat.x, boat.y, rnd(-60, 60), rnd(-60, 60), { life: 0.6, color: BRU.wood, drag: 2 });
        if (casco <= 0) {
            sinking = 1.6;
            sfx('sink');
            music.fade(0.2, 1);
            overReason = 'Se hundió la panga';
        } else decir(who, motivo, 2.2);
    };
    const dispararBala = (x: number, y: number, ang: number, speed: number, enemy: boolean, life = 0.9) => {
        const b = balls.find((q) => !q.on);
        if (!b) return;
        Object.assign(b, { on: true, x, y, vx: Math.sin(ang) * speed, vy: -Math.cos(ang) * speed, life, enemy });
        b.s.visible = true;
    };

    // the bot's way home: a breadth-first field from a target tile over the tiles boats can sail
    let botField: Int16Array | null = null;
    let botAtasco = 0;
    let botEscape = 0;
    let botEscapeH = 0;
    let botTarget = -1;
    const campo = (tx0: number, ty0: number) => {
        const f = new Int16Array(MW * MH).fill(-1);
        const s = ty0 * MW + tx0;
        f[s] = 0;
        const q = [s];
        for (let h = 0; h < q.length; h++) {
            const c = q[h]!;
            const cx = c % MW, cy = (c / MW) | 0;
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
                const nx = cx + dx, ny = cy + dy;
                if (nx < 0 || ny < 0 || nx >= MW || ny >= MH) continue;
                const ni = ny * MW + nx;
                if (!lago.nav[ni] || f[ni]! >= 0) continue;
                if (dx && dy && (!lago.nav[cy * MW + nx] || !lago.nav[ny * MW + cx])) continue;
                f[ni] = f[c]! + 1;
                q.push(ni);
            }
        }
        return f;
    };

    /** Where the brass needle points: the nearest chest still hidden, or the pier once all are found. */
    const objetivo = (): TPunto => {
        let best: TPunto | null = null;
        let bd = Infinity;
        for (const c of cofres) {
            if (c.found) continue;
            const d = Math.hypot(c.p.x - boat.x, c.p.y - boat.y);
            if (d < bd) {
                bd = d;
                best = c.p;
            }
        }
        return best ?? lago.muelle;
    };

    // ---------- the camera ----------
    let camX = 0;
    let camY = 0;
    let lookX = 0;
    let lookY = 0;
    const PLAY_H = H - HUD_H;
    const colocarCamara = (dt: number, snap = false) => {
        const f = Math.sin(boat.h * DEG), g = -Math.cos(boat.h * DEG);
        const k = snap ? 1 : Math.min(1, dt * 1.6);
        lookX += (f * 46 * (boat.v / SPEED.full) - lookX) * k;
        lookY += (g * 34 * (boat.v / SPEED.full) - lookY) * k;
        const sx = shake > 0 ? rnd(-2, 2) * shake * 6 : 0;
        const sy = shake > 0 ? rnd(-2, 2) * shake * 6 : 0;
        camX = Math.round(clamp(boat.x + lookX - W / 2, 0, WORLD_W - W) + sx);
        camY = Math.round(clamp(boat.y + lookY - HUD_H - PLAY_H / 2, -HUD_H, WORLD_H - H) + sy);
    };
    const enPantalla = (x: number, y: number, m = 30) => x > camX - m && x < camX + W + m && y > camY - m && y < camY + H + m;
    const ponerEn = (s: TSprite, x: number, y: number) => {
        s.transform.x = Math.round(x - camX);
        s.transform.y = Math.round(y - camY);
    };

    /** Whether a straight line between two points stays on the water (for the bot). */
    const libre_de = (x0: number, y0: number, x1: number, y1: number) => {
        const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 3);
        for (let i = 1; i <= n; i++) if (choca(x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, 7)) return false;
        return true;
    };

    // ---------- input ----------
    const insideScreen = (p: { worldX: number; worldY: number }) => p.worldX >= 0 && p.worldX <= W && p.worldY >= HUD_H && p.worldY <= H && !(p.worldX > MINI_X - 4 && p.worldY > MINI_Y - 4);
    const leerTimon = (dt: number) => {
        let full = actions.isDown('fire') || actions.isDown('up');
        const slow = actions.isDown('down');
        const turn = (actions.isDown('right') ? 1 : 0) - (actions.isDown('left') ? 1 : 0);
        if (enBrujula()) {
            rumboSuave += giroCorto(rumboSuave, brujula.rumbo) * Math.min(1, dt * 9);
            // the d-pad nudges the compass's north, to correct it without turning round
            nudge += turn * 70 * dt;
            boat.ht = rumboSuave - calib + nudge;
        } else {
            boat.ht += turn * 150 * dt;
            if (turn) boat.ht = boat.h + clamp(giroCorto(boat.h, boat.ht), -40, 40);
            if (joystick.active && Math.hypot(joystick.x, joystick.y) > 0.45) {
                boat.ht = Math.atan2(joystick.x, -joystick.y) / DEG;
                full = full || Math.hypot(joystick.x, joystick.y) > 0.95;
            }
        }
        const p = pointer.position();
        if (p && pointer.isDown() && insideScreen(p) && !sobreControl(p.screenX, p.screenY)) {
            const bx = boat.x - camX, by = boat.y - camY;
            if (Math.hypot(p.worldX - bx, p.worldY - by) > 10) boat.ht = Math.atan2(p.worldX - bx, -(p.worldY - by)) / DEG;
        }
        if (AUTO) {
            const t = objetivo();
            const tt = Math.floor(t.y / T) * MW + Math.floor(t.x / T);
            if (tt !== botTarget) {
                botTarget = tt;
                botField = campo(Math.floor(t.x / T), Math.floor(t.y / T));
            }
            let wx = t.x, wy = t.y;
            if (botField && Math.hypot(t.x - boat.x, t.y - boat.y) > 20) {
                // the tile nearby closest to the target along the field, a few steps ahead
                let bi = -1, bv = 1e9;
                const bx = Math.floor(boat.x / T), by = Math.floor(boat.y / T);
                for (let dy = -3; dy <= 3; dy++)
                    for (let dx = -3; dx <= 3; dx++) {
                        const nx = bx + dx, ny = by + dy;
                        if (nx < 0 || ny < 0 || nx >= MW || ny >= MH) continue;
                        const v = botField[ny * MW + nx]!;
                        if (v >= 0 && v + Math.hypot(dx, dy) * 0.3 < bv && libre_de(boat.x, boat.y, nx * T + T / 2, ny * T + T / 2)) {
                            bv = v + Math.hypot(dx, dy) * 0.3;
                            bi = ny * MW + nx;
                        }
                    }
                if (bi >= 0) {
                    wx = (bi % MW) * T + T / 2;
                    wy = ((bi / MW) | 0) * T + T / 2;
                }
            }
            boat.ht = Math.atan2(wx - boat.x, -(wy - boat.y)) / DEG;
            full = Math.abs(giroCorto(boat.h, boat.ht)) < 35;
            // stuck against something: back off a moment in another direction
            botAtasco = boat.v < 8 && diving <= 0 ? botAtasco + dt : 0;
            if (botAtasco > 0.8) {
                botEscape = 0.9;
                botEscapeH = boat.h + 180 + rnd(-50, 50);
                botAtasco = 0;
            }
            if (botEscape > 0) {
                botEscape -= dt;
                boat.ht = botEscapeH;
            }
        }
        return { full, slow };
    };

    // ---------- the update ----------
    const playUpdate = (dt: number, time: number) => {
        const { full, slow } = leerTimon(dt);
        const shallow = bajo(lago, boat.x, boat.y);
        let target = full ? SPEED.full : slow ? SPEED.slow : SPEED.cruise;
        if (shallow > 0.4) target = Math.min(target, SPEED.shallow);
        if (diving > 0 || sinking > 0) target = 0;
        boat.v += clamp(target - boat.v, -110 * dt, 60 * dt);
        const rate = boat.v > 60 ? 120 : 175;
        boat.h += clamp(giroCorto(boat.h, boat.ht), -rate * dt, rate * dt);
        boat.h = ((boat.h % 360) + 360) % 360;
        const fx = Math.sin(boat.h * DEG), fy = -Math.cos(boat.h * DEG);
        let vx = fx * boat.v + boat.kx;
        let vy = fy * boat.v + boat.ky;
        boat.kx *= Math.pow(0.04, dt);
        boat.ky *= Math.pow(0.04, dt);
        if (isla.tormenta) {
            viento.a += dt * 0.15;
            viento.x = Math.cos(viento.a) * 13;
            viento.y = Math.sin(viento.a) * 13;
            vx += viento.x;
            vy += viento.y;
        }
        for (let i = 0; i < nRemolinos; i++) {
            const r = remolinos[i]!;
            const dx = r.p.x - boat.x, dy = r.p.y - boat.y;
            const d = Math.hypot(dx, dy);
            if (d < 80 && d > 0.1) {
                const k = 1 - d / 80;
                vx += (dx / d) * k * 62 - (dy / d) * k * 40;
                vy += (dy / d) * k * 62 + (dx / d) * k * 40;
                if (d < 12 && invul <= 0) {
                    herir('¡El remolino me tragó la panga!');
                    boat.kx = (-dx / d) * 160;
                    boat.ky = (-dy / d) * 160;
                }
            }
        }
        // move, one axis at a time, bumping off the land
        const impact = Math.hypot(vx, vy);
        let bumped = false;
        const nx = boat.x + vx * dt;
        if (!choca(nx, boat.y)) boat.x = nx;
        else {
            bumped = true;
            boat.kx = -vx * 0.5;
        }
        const ny = boat.y + vy * dt;
        if (!choca(boat.x, ny)) boat.y = ny;
        else {
            bumped = true;
            boat.ky = -vy * 0.5;
        }
        if (bumped) {
            if (impact > 62 && invul <= 0) herir('¡Encallé! Más despacio cerca de la costa.');
            else if (boat.v > 20) sfx('bump', 0.5);
            boat.v *= 0.35;
            // unstick, if the bump left the boat inside
            if (choca(boat.x, boat.y)) {
                for (let r = 1; r < 14; r++) {
                    let done = false;
                    for (let k = 0; k < 12 && !done; k++) {
                        const a = (k / 12) * TAU;
                        if (!choca(boat.x + Math.cos(a) * r, boat.y + Math.sin(a) * r)) {
                            boat.x += Math.cos(a) * r;
                            boat.y += Math.sin(a) * r;
                            done = true;
                        }
                    }
                    if (done) break;
                }
            }
        }
        // the wake
        boat.frame += dt * (boat.v / 12);
        if (boat.v > 12 && Math.random() < dt * (boat.v / 4)) {
            part(tex.punto, boat.x - fx * 9 + rnd(-2, 2), boat.y - fy * 9 + rnd(-2, 2), -fx * 8 + rnd(-6, 6), -fy * 8 + rnd(-6, 6), { life: rnd(0.6, 1.2), color: shallow > 0.4 ? '#fff4d8' : BRU.foam, a: 0.85, z: -40 });
        }
        revelar(boat.x, boat.y);

        if (invul > 0) invul -= dt;
        if (cannonCd > 0) cannonCd -= dt;
        if ((actions.justPressed('dash') || (AUTO && autoShoot())) && cannonCd <= 0 && sinking <= 0 && diving <= 0) {
            cannonCd = 0.75;
            dispararBala(boat.x + fx * 10, boat.y + fy * 10, boat.h * DEG, 175 + boat.v * 0.5, false);
            sfx('cannon', 0.7);
            humo(boat.x + fx * 11, boat.y + fy * 11, 5, '#ffffff');
            boat.kx -= fx * 18;
            boat.ky -= fy * 18;
        }

        if (sinking > 0) {
            sinking -= dt;
            if (Math.random() < dt * 20) splash(boat.x + rnd(-6, 6), boat.y + rnd(-6, 6), 3);
            if (sinking <= 0) terminar(overReason);
        }

        // chests: sail over the spot and Chela dives for it
        if (diving > 0) {
            diving -= dt;
            if (Math.random() < dt * 14) part(tex.punto, boat.x + rnd(-8, 8), boat.y + rnd(-8, 8), 0, -14, { life: 0.7, color: BRU.foam, a: 0.9 });
            if (diving <= 0 && divingCofre >= 0) {
                const c = cofres[divingCofre]!;
                c.found = true;
                found++;
                c.s.visible = true;
                c.s.texture = tex.cofreAbierto;
                puntos += 500;
                pop(c.p.x - camX, c.p.y - camY - 16, '+500', BRU.gold);
                chispas(c.p.x, c.p.y, 26, BRU.gold);
                splash(c.p.x, c.p.y, 14);
                sfx('chest');
                miniX[divingCofre]!.visible = true;
                divingCofre = -1;
                if (found >= nCofres) {
                    decir('abuelo', libre ? '¡Todos los cofres! Volvé al muelle para la otra ronda.' : etapa === 5 ? '¡Esa es la campana, Chela! ¡Traela al muelle!' : '¡Ya están todos! Volvé al muelle antes de que oscurezca.', 3.6);
                    mostrarBanner('¡Todos los cofres!', 'la flecha apunta al muelle', BRU.mint, 2.2);
                } else decir('chela', ['¡Un cofre! Lleno de doblones.', '¡Otro más! La brújula no miente.', '¡Oro del corsario!'][found % 3]!, 2);
            }
        } else if (sinking <= 0) {
            cofres.forEach((c, i) => {
                if (c.found) return;
                if (Math.hypot(c.p.x - boat.x, c.p.y - boat.y) < 12) {
                    diving = 1.1;
                    divingCofre = i;
                    sfx('dive', 0.7);
                    splash(boat.x, boat.y, 10);
                }
            });
        }
        // home
        if (found >= nCofres && Math.hypot(lago.muelle.x - boat.x, lago.muelle.y - boat.y) < 24 && sinking <= 0) {
            ganar();
            return;
        }

        // coins and barrels
        for (const m of monedas) {
            if (!m.on) continue;
            if (Math.hypot(m.p.x - boat.x, m.p.y - boat.y) < 11) {
                m.on = false;
                m.s.visible = false;
                puntos += 20;
                recogidas++;
                sfx('coin', 0.5);
                chispas(m.p.x, m.p.y, 6, BRU.gold);
            }
        }
        for (const b of barriles) {
            if (!b.on) continue;
            if (Math.hypot(b.p.x - boat.x, b.p.y - boat.y) < 12) {
                b.on = false;
                b.s.visible = false;
                if (casco < HULL) {
                    casco++;
                    pop(b.p.x - camX, b.p.y - camY - 12, 'casco +1', BRU.mint);
                } else {
                    puntos += 100;
                    pop(b.p.x - camX, b.p.y - camY - 12, '+100', BRU.mint);
                }
                sfx('repair');
            }
        }

        actualizarEnemigos(dt, time);

        // the sun
        if (!AUTO || tiempo > 5) tiempo -= dt;
        if (tiempo <= 0 && sinking <= 0) {
            tiempo = 0;
            overReason = 'Cayó la noche en el lago';
            sinking = 0.01;
        }
        if (isla.tormenta) tormenta(dt);
    };

    let autoShootT = 0;
    const autoShoot = () => {
        autoShootT -= 1 / 60;
        if (autoShootT > 0) return false;
        const fx = Math.sin(boat.h * DEG), fy = -Math.cos(boat.h * DEG);
        const aim = (x: number, y: number) => {
            const dx = x - boat.x, dy = y - boat.y;
            const d = Math.hypot(dx, dy);
            return d < 120 && (dx * fx + dy * fy) / d > 0.93;
        };
        const ok = pangas.some((g) => g.alive && g.mode !== 'stun' && aim(g.x, g.y)) || sharks.some((k) => k.mode !== 'gone' && aim(k.x, k.y)) || (galeon.alive && galeon.sinkT <= 0 && aim(galeon.x, galeon.y));
        if (ok) autoShootT = 0.5;
        return ok;
    };

    const tormenta = (dt: number) => {
        rayoT -= dt;
        if (rayoT <= 0) {
            rayoT = rnd(4.5, 9);
            flashT = 0.35;
            sfx('thunder', 0.7);
        }
    };

    const actualizarEnemigos = (dt: number, time: number) => {
        const safe = Math.hypot(lago.muelle.x - boat.x, lago.muelle.y - boat.y) < 70;
        const k = libre ? 1 + Math.min(0.4, ronda * 0.05) : 1;
        for (const g of pangas) {
            if (!g.alive) continue;
            const d = Math.hypot(boat.x - g.x, boat.y - g.y);
            g.t -= dt;
            if (g.mode === 'stun') {
                g.h += 400 * dt;
                g.v *= Math.pow(0.1, dt);
                if (Math.random() < dt * 6) humo(g.x, g.y - 4, 1, '#ffffff');
                if (g.t <= 0) g.mode = 'back';
            } else if (g.mode === 'back') {
                if (g.t <= -1.5) g.mode = 'patrol';
                g.tx = g.home.x;
                g.ty = g.home.y;
            } else if (d < 115 && !safe && sinking <= 0 && state === 'play') {
                if (g.mode !== 'chase' && !garroboDijo) {
                    garroboDijo = true;
                    decir('garrobo', ['¡Agarren a esa chavala!', '¡Ese oro es mío, chavala!', '¡Rodéenla, muchachos!'][Math.floor(Math.random() * 3)]!, 2.2);
                }
                g.mode = 'chase';
                g.tx = boat.x;
                g.ty = boat.y;
            } else {
                if (g.mode === 'chase') g.mode = 'patrol';
                g.retarget -= dt;
                if (g.retarget <= 0 || Math.hypot(g.tx - g.x, g.ty - g.y) < 14) {
                    g.retarget = rnd(3, 6);
                    for (let n = 0; n < 10; n++) {
                        const x = g.home.x + rnd(-130, 130), y = g.home.y + rnd(-100, 100);
                        if (!choca(x, y, 8)) {
                            g.tx = x;
                            g.ty = y;
                            break;
                        }
                    }
                }
            }
            if (g.mode !== 'stun') {
                // steer to the target, feeling ahead for land
                let want = Math.atan2(g.tx - g.x, -(g.ty - g.y)) / DEG;
                for (const off of [0, 30, -30, 60, -60, 95, -95, 140, -140]) {
                    const a = (want + off) * DEG;
                    if (!choca(g.x + Math.sin(a) * 20, g.y - Math.cos(a) * 20, 6)) {
                        want += off;
                        break;
                    }
                }
                g.h += clamp(giroCorto(g.h, want), -150 * dt, 150 * dt);
                const sp = (g.mode === 'chase' ? 54 : 30) * k;
                g.v += clamp(sp - g.v, -80 * dt, 50 * dt);
            }
            const nx = g.x + Math.sin(g.h * DEG) * g.v * dt;
            const ny = g.y - Math.cos(g.h * DEG) * g.v * dt;
            if (!choca(nx, g.y, 6)) g.x = nx;
            else g.h += 90 * dt;
            if (!choca(g.x, ny, 6)) g.y = ny;
            else g.h += 90 * dt;
            if (g.v > 15 && Math.random() < dt * 10) part(tex.punto, g.x - Math.sin(g.h * DEG) * 9, g.y + Math.cos(g.h * DEG) * 9, rnd(-5, 5), rnd(-5, 5), { life: 0.8, color: BRU.foam, a: 0.7, z: -40 });
            if (g.mode !== 'stun' && d < 14) {
                herir(['¡Ay, me chocaron!', '¡Garrobo, salvaje!', '¡Se me rajó el casco!'][Math.floor(Math.random() * 3)]!);
                const a = Math.atan2(boat.y - g.y, boat.x - g.x);
                boat.kx = Math.cos(a) * 90;
                boat.ky = Math.sin(a) * 90;
                g.mode = 'back';
                g.t = 0;
                g.v = -20;
            }
        }
        for (const s of sharks) {
            if (s.mode === 'gone') {
                if (s.t > 0) {
                    s.t -= dt;
                    if (s.t <= 0) s.mode = 'circle';
                }
                continue;
            }
            const d = Math.hypot(boat.x - s.x, boat.y - s.y);
            s.cd -= dt;
            if (s.mode === 'circle') {
                s.a += dt * 1.3;
                const tx = s.home.x + Math.cos(s.a) * 28, ty = s.home.y + Math.sin(s.a) * 22;
                s.vx = (tx - s.x) * 3;
                s.vy = (ty - s.y) * 3;
                if (d < 78 && s.cd <= 0 && sinking <= 0 && !safe) {
                    s.mode = 'dash';
                    s.t = 0.75;
                    const lead = 0.3;
                    const ax = boat.x + Math.sin(boat.h * DEG) * boat.v * lead - s.x;
                    const ay = boat.y - Math.cos(boat.h * DEG) * boat.v * lead - s.y;
                    const n = Math.hypot(ax, ay) || 1;
                    s.vx = (ax / n) * 112 * k;
                    s.vy = (ay / n) * 112 * k;
                    sfx('shark', 0.6);
                }
            } else if (s.mode === 'dash') {
                s.t -= dt;
                if (s.t <= 0) {
                    s.mode = 'rest';
                    s.t = 1.8;
                }
                if (d < 12) {
                    herir('¡Un tiburón! ¡Me mordió la panga!');
                    s.mode = 'rest';
                    s.t = 2;
                    boat.kx = (s.vx / 112) * 70;
                    boat.ky = (s.vy / 112) * 70;
                }
            } else {
                s.t -= dt;
                s.vx = (s.home.x - s.x) * 0.8;
                s.vy = (s.home.y - s.y) * 0.8;
                if (s.t <= 0) {
                    s.mode = 'circle';
                    s.cd = 1.2;
                }
            }
            const nx = s.x + s.vx * dt, ny = s.y + s.vy * dt;
            if (!choca(nx, ny, 4)) {
                s.x = nx;
                s.y = ny;
            } else if (s.mode === 'dash') {
                s.mode = 'rest';
                s.t = 1.5;
            }
        }
        if (galeon.alive) {
            const g = galeon;
            const d = Math.hypot(boat.x - g.x, boat.y - g.y);
            if (g.sinkT > 0) {
                g.sinkT -= dt;
                if (Math.random() < dt * 16) splash(g.x + rnd(-12, 12), g.y + rnd(-12, 12), 3);
                if (Math.random() < dt * 8) humo(g.x + rnd(-8, 8), g.y + rnd(-8, 8), 1, '#5a5a6a');
                if (g.sinkT <= 0) g.alive = false;
            } else {
                if (g.hitT > 0) g.hitT -= dt;
                // keeps its distance and turns its side to the boat
                let want = Math.atan2(boat.x - g.x, -(boat.y - g.y)) / DEG + (d < 90 ? 90 : 0);
                if (d > 230) want = Math.atan2(lago.galeon!.x - g.x, -(lago.galeon!.y - g.y)) / DEG;
                for (const off of [0, 30, -30, 70, -70, 120, -120]) {
                    const a = (want + off) * DEG;
                    if (!choca(g.x + Math.sin(a) * 30, g.y - Math.cos(a) * 30, 12)) {
                        want += off;
                        break;
                    }
                }
                g.h += clamp(giroCorto(g.h, want), -60 * dt, 60 * dt);
                const sp = d > 230 && Math.hypot(lago.galeon!.x - g.x, lago.galeon!.y - g.y) < 20 ? 0 : 26;
                const nx = g.x + Math.sin(g.h * DEG) * sp * dt, ny = g.y - Math.cos(g.h * DEG) * sp * dt;
                if (!choca(nx, ny, 12)) {
                    g.x = nx;
                    g.y = ny;
                } else g.h += 60 * dt;
                g.fireT -= dt;
                if (g.fireT <= 0 && d < 170 && !safe && sinking <= 0) {
                    g.fireT = 2.6;
                    const a = Math.atan2(boat.x - g.x, -(boat.y - g.y));
                    for (const off of [-0.18, 0, 0.18]) dispararBala(g.x + Math.sin(a) * 14, g.y - Math.cos(a) * 14, a + off, 95, true, 2);
                    sfx('cannon', 0.5);
                    humo(g.x + Math.sin(a) * 14, g.y - Math.cos(a) * 14, 6, '#ffffff');
                }
                if (d < 20) {
                    herir('¡El galeón me embistió!', 'chela');
                    const a = Math.atan2(boat.y - g.y, boat.x - g.x);
                    boat.kx = Math.cos(a) * 120;
                    boat.ky = Math.sin(a) * 120;
                }
            }
        }
        // cannonballs
        for (const b of balls) {
            if (!b.on) continue;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.life -= dt;
            let end = b.life <= 0;
            if (solido(lago, b.x, b.y)) {
                end = true;
                humo(b.x, b.y, 3, '#d8c8a8');
            } else if (b.life <= 0) splash(b.x, b.y, 6);
            if (b.enemy) {
                if (Math.hypot(b.x - boat.x, b.y - boat.y) < 9) {
                    herir('¡Me pegó una bala del galeón!');
                    end = true;
                    splash(b.x, b.y, 8);
                }
            } else {
                for (const g of pangas) {
                    if (g.alive && g.mode !== 'stun' && Math.hypot(b.x - g.x, b.y - g.y) < 13) {
                        g.mode = 'stun';
                        g.t = 3.5;
                        end = true;
                        puntos += 50;
                        pop(g.x - camX, g.y - camY - 12, 'mareada', '#ffffff');
                        chispas(b.x, b.y, 10, '#ffe0a0');
                        sfx('bump', 0.7);
                    }
                }
                for (const s of sharks) {
                    if (s.mode !== 'gone' && Math.hypot(b.x - s.x, b.y - s.y) < 12) {
                        s.mode = 'gone';
                        s.t = 4.5;
                        s.x = s.home.x;
                        s.y = s.home.y;
                        end = true;
                        puntos += 50;
                        splash(b.x, b.y, 12);
                        sfx('splash', 0.7);
                    }
                }
                if (galeon.alive && galeon.sinkT <= 0 && Math.hypot(b.x - galeon.x, b.y - galeon.y) < 18) {
                    end = true;
                    galeon.hp--;
                    galeon.hitT = 0.3;
                    chispas(b.x, b.y, 14, '#ffb060');
                    humo(b.x, b.y, 4, '#5a5a6a');
                    sfx('boom', 0.5);
                    if (galeon.hp <= 0) {
                        galeon.sinkT = 2.2;
                        galeonHundido = true;
                        puntos += 1500;
                        pop(galeon.x - camX, galeon.y - camY - 20, '+1500', BRU.gold);
                        decir('garrobo', '¡Mi galeón! ¡Esto no se queda así, chavala!', 3);
                        // its gold spills on the water
                        for (let i = 0; i < 8; i++) {
                            const m = monedas.find((q) => !q.on);
                            if (!m) break;
                            m.on = true;
                            m.p = { x: galeon.x + rnd(-30, 30), y: galeon.y + rnd(-30, 30) };
                            if (choca(m.p.x, m.p.y, 2)) m.on = false;
                        }
                    }
                }
            }
            if (end) {
                b.on = false;
                b.s.visible = false;
            }
        }
        void time;
    };

    const ganar = () => {
        state = 'clear';
        stateT = 0;
        sfx('clear');
        music.fade(0.4, 0.5);
        const cofresP = nCofres * 500;
        const t = Math.ceil(tiempo) * 5;
        const c = casco * 300;
        const bonus = t + c;
        puntos += bonus;
        tally = [
            'Cofres: ' + found + ' x 500 = ' + cofresP,
            'Monedas: ' + recogidas + ' x 20 = ' + recogidas * 20,
            'Sol que quedaba: ' + Math.ceil(tiempo) + ' s x 5 = ' + t,
            'Casco sano: ' + casco + ' x 300 = ' + c,
        ];
        if (galeonHundido) tally.push('Galeón de Garrobo hundido: 1500');
        brujulaStore.set((s) => {
            if (!libre) s.etapas = Math.max(s.etapas, etapa);
            else s.libre = Math.max(s.libre, ronda);
            s.record = Math.max(s.record, puntos);
        });
    };
    const terminar = (reason: string) => {
        overReason = reason;
        state = 'over';
        stateT = 0;
        brujulaStore.set((s) => {
            s.record = Math.max(s.record, puntos);
            if (libre) s.libre = Math.max(s.libre, ronda - 1);
        });
    };

    // ---------- drawing the world ----------
    const dibujar = (dt: number, time: number) => {
        olas.transform.x = -(((camX * 0.5 + time * 6) % 64) + 64) % 64 - 32;
        olas.transform.y = -(((camY * 0.5 + time * 3) % 64) + 64) % 64 - 32;
        olas.transform.x = Math.round(olas.transform.x);
        olas.transform.y = Math.round(olas.transform.y);
        mapa.transform.x = -camX;
        mapa.transform.y = -camY;
        fogS.transform.x = -camX;
        fogS.transform.y = -camY;
        lago.nombres.forEach((l, i) => {
            const n = nombres[i];
            if (n) ponerEn(n as unknown as TSprite, l.x, l.y);
        });
        // the boat
        const a = Math.round((boat.h / 360) * ANG) % ANG;
        const fr = Math.floor(boat.frame) % 2;
        boatS.texture = tex.chela[fr]![a]!;
        const sinkK = sinking > 0 ? 1 - sinking / 1.6 : 0;
        ponerEn(boatS, boat.x, boat.y + sinkK * 4);
        ponerEn(boatShadow, boat.x + 2, boat.y + 3);
        boatS.visible = state !== 'title' && !(invul > 0 && Math.floor(time * 14) % 2 === 0);
        boatShadow.visible = boatS.visible;
        tint(boatS, '#ffffff', diving > 0 ? 0.75 : 1 - sinkK * 0.9);
        boatS.transform.scaleX = boatS.transform.scaleY = 1 - sinkK * 0.4;
        // the needle
        const t = objetivo();
        const allFound = found >= nCofres;
        const dist = Math.hypot(t.x - boat.x, t.y - boat.y);
        const wob = allFound ? 0 : clamp((dist - 80) / 400) * 0.6 * Math.sin(time * 7) + clamp((dist - 80) / 400) * 0.25 * Math.sin(time * 17);
        const ang = Math.atan2(t.x - boat.x, -(t.y - boat.y)) + wob;
        const r = 22 + Math.sin(time * 5) * 1.5;
        ponerEn(flecha, boat.x + Math.sin(ang) * r, boat.y - Math.cos(ang) * r);
        flecha.transform.rotation = ang;
        flecha.visible = state === 'play' && sinking <= 0 && dist > 18;
        tint(flecha, allFound ? BRU.mint : dist < 80 ? '#fff3a0' : BRU.gold, 0.6 + 0.4 * Math.abs(Math.sin(time * (dist < 80 ? 10 : 4))));

        // chests: a glint and ripples where they lie, once seen
        cofres.forEach((c) => {
            const on = enPantalla(c.p.x, c.p.y);
            if (c.found) {
                c.glint.visible = false;
                c.s.visible = false;
                return;
            }
            c.s.visible = false;
            c.glint.visible = on;
            if (!on) return;
            ponerEn(c.glint, c.p.x, c.p.y);
            const g = 0.6 + Math.sin(time * 6 + c.p.x) * 0.4;
            c.glint.transform.scaleX = c.glint.transform.scaleY = 0.8 + g * 0.5;
            tint(c.glint, BRU.gold, 0.35 + g * 0.4);
            c.ringT -= dt;
            if (c.ringT <= 0) {
                c.ringT = 1.4;
                part(tex.anillo, c.p.x, c.p.y, 0, 0, { life: 1.2, size: 0.3, grow: 1.3, color: BRU.gold, a: 0.7, z: -34 });
                if (Math.random() < 0.6) part(tex.punto, c.p.x + rnd(-3, 3), c.p.y + rnd(-3, 3), 0, -10, { life: 0.8, color: BRU.foam });
            }
        });
        for (const m of monedas) {
            m.s.visible = m.on && enPantalla(m.p.x, m.p.y);
            if (!m.s.visible) continue;
            m.s.texture = tex.moneda[Math.floor(time * 8 + m.ph * 3) % 4]!;
            ponerEn(m.s, m.p.x, m.p.y + Math.sin(time * 3 + m.ph) * 1.5);
        }
        for (const b of barriles) {
            b.s.visible = b.on && enPantalla(b.p.x, b.p.y);
            if (!b.s.visible) continue;
            ponerEn(b.s, b.p.x, b.p.y + Math.sin(time * 2.5 + b.p.x) * 1.5);
            b.s.transform.rotation = Math.sin(time * 1.7 + b.p.y) * 0.3;
        }
        for (let i = 0; i < remolinos.length; i++) {
            const r = remolinos[i]!;
            r.s.visible = i < nRemolinos && enPantalla(r.p.x, r.p.y, 60);
            if (!r.s.visible) continue;
            ponerEn(r.s, r.p.x, r.p.y);
            r.s.texture = tex.remolino[Math.floor(time * 10) % 4]!;
            r.s.transform.rotation = time * 2.2;
            r.s.transform.scaleX = r.s.transform.scaleY = 1.3;
        }
        for (const g of pangas) {
            g.s.visible = g.alive && enPantalla(g.x, g.y);
            if (!g.s.visible) continue;
            const ga = ((Math.round((g.h / 360) * ANG) % ANG) + ANG) % ANG;
            g.s.texture = tex.panga[Math.floor(time * 10) % 2]![ga]!;
            ponerEn(g.s, g.x, g.y);
            tint(g.s, g.mode === 'stun' ? '#c8d8ff' : '#ffffff');
        }
        for (const s of sharks) {
            const on = s.mode !== 'gone' && enPantalla(s.x, s.y);
            s.fin.visible = on;
            s.body.visible = on && s.mode === 'dash';
            if (!on) continue;
            const a = Math.atan2(s.vx, -s.vy);
            ponerEn(s.fin, s.x, s.y);
            s.fin.texture = tex.aleta[Math.floor(time * 6) % 2]!;
            s.fin.transform.rotation = a;
            ponerEn(s.body, s.x - Math.sin(a) * 6, s.y + Math.cos(a) * 6);
            s.body.transform.rotation = a;
        }
        if (galeon.alive) {
            galeon.s.visible = enPantalla(galeon.x, galeon.y, 40);
            const ga = ((Math.round((galeon.h / 360) * ANG) % ANG) + ANG) % ANG;
            galeon.s.texture = tex.galeon[ga]!;
            ponerEn(galeon.s, galeon.x, galeon.y);
            const sk = galeon.sinkT > 0 ? galeon.sinkT / 2.2 : 1;
            tint(galeon.s, galeon.hitT > 0 ? '#ffb0a0' : '#ffffff', sk);
            galeon.s.transform.scaleX = galeon.s.transform.scaleY = 0.6 + sk * 0.4;
        } else galeon.s.visible = false;
        for (const b of balls) if (b.on) ponerEn(b.s, b.x, b.y);
        for (const p of parts) {
            if (!p.on) continue;
            p.life -= dt;
            if (p.life <= 0) {
                p.on = false;
                p.s.visible = false;
                continue;
            }
            const k = p.life / p.max;
            if (p.drag) {
                p.vx *= Math.pow(1 / (1 + p.drag), dt * 3);
                p.vy *= Math.pow(1 / (1 + p.drag), dt * 3);
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (p.screen) {
                p.s.transform.x = p.x;
                p.s.transform.y = p.y;
            } else ponerEn(p.s, p.x, p.y);
            const sc = p.size + (1 - k) * p.grow;
            p.s.transform.scaleX = p.s.transform.scaleY = sc;
            tint(p.s, p.color, p.a * Math.min(1, k * 1.6));
        }
        for (const p of pops) {
            if (!p.on) continue;
            p.life -= dt;
            p.y -= dt * 18;
            p.t.transform.x = p.x;
            p.t.transform.y = Math.round(p.y);
            p.t.visible = p.life > 0;
            if (p.life <= 0) p.on = false;
        }
        // storm
        oscuro.visible = isla.tormenta && state !== 'title';
        if (oscuro.visible) {
            ponerEn(oscuro, boat.x, boat.y);
            tint(oscuro, '#ffffff', flashT > 0 ? 0.25 : 0.94);
        }
        for (const d of rain) {
            d.s.visible = isla.tormenta && state !== 'title';
            if (!d.s.visible) continue;
            d.y += d.v * dt;
            d.x -= d.v * 0.35 * dt;
            if (d.y > H) {
                d.y -= H + 10;
                d.x = rnd(0, W + 60);
            }
            if (d.x < -10) d.x += W + 20;
            d.s.transform.x = d.x;
            d.s.transform.y = d.y;
        }
        if (flashT > 0) flashT -= dt;
        tint(flash, '#ffffff', flashT > 0 ? flashT * 1.6 : 0);
        // dusk: the last forty seconds go orange, then dark
        const duskK = state === 'play' || state === 'over' ? clamp((40 - tiempo) / 40) : 0;
        tint(dusk, duskK > 0.6 ? '#3a1850' : '#ff7a3c', duskK * (isla.tormenta ? 0.1 : 0.32));
        if (shake > 0) shake -= dt;
    };

    const dibujarHud = (time: number) => {
        hullIcons.forEach((s, i) => (s.texture = tex.casco[i < casco ? 1 : 0]!));
        cofreText.text = found + '/' + nCofres;
        puntosText.text = String(puntos);
        // the window on the tape: the heading in the middle
        const start = ((Math.round(boat.h * 2 - TAPE_W / 2) % 720) + 720) % 720;
        if (tape.uvOffset) tape.uvOffset.x = start / (720 + TAPE_W);
        tint(tapeMark, enBrujula() ? BRU.mint : BRU.gold);
        const frac = isla.tiempo ? clamp(tiempo / isla.tiempo) : 0;
        solIcon.transform.x = W - 80 + (1 - frac) * 44;
        solIcon.transform.y = 7 - Math.sin(frac * Math.PI) * 2;
        const s = Math.max(0, Math.ceil(tiempo));
        tiempoText.text = Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
        tint(tiempoText, s <= 30 && Math.floor(time * 3) % 2 === 0 ? BRU.coral : '#ffffff');
        // the little chart
        miniBoat.transform.x = MINI_X + Math.round(boat.x / 16);
        miniBoat.transform.y = MINI_Y + Math.round(boat.y / 16);
        miniBoat.visible = Math.floor(time * 4) % 2 === 0;
        miniDock.transform.x = MINI_X + Math.round(lago.muelle.x / 16);
        miniDock.transform.y = MINI_Y + Math.round(lago.muelle.y / 16);
        cofres.forEach((c, i) => {
            miniX[i]!.transform.x = MINI_X + Math.round(c.p.x / 16);
            miniX[i]!.transform.y = MINI_Y + Math.round(c.p.y / 16);
        });
        // dialogue
        const talking = dlgT > 0;
        for (const s of [dlgBox, dlgEdge, dlgFace, dlgName, dlgText]) s.visible = talking;
        if (talking) dlgFace.texture = tex.cara[dlgWho][Math.floor(time * 8) % 2]!;
        for (const s of [banner, bannerSh, banner2, banner2Sh]) s.visible = bannerT > 0;
    };

    // ---------- the screens ----------
    const titleOptions = () => {
        const o = ['Zarpar:  ◀ ' + etapa + '. ' + ISLAS[etapa - 1]!.nombre + ' ▶', 'Mar libre'];
        if ((MOBILE || FORCE_COMPASS) && hayBrujula()) o.push('Timón: ' + (modo === 'brujula' ? 'brújula (girá vos)' : 'cruceta'));
        o.push('Volver al menú');
        return o;
    };
    const pauseOptions = () => {
        const o = ['Seguir'];
        if (modo === 'brujula') o.push('Recalibrar el norte');
        if ((MOBILE || FORCE_COMPASS) && hayBrujula()) o.push('Timón: ' + (modo === 'brujula' ? 'brújula' : 'cruceta'));
        if (modo === 'brujula') o.push('Norte del mapa: ' + (st.norte === 'real' ? 'el real' : 'donde mirás'));
        o.push(libre ? 'Empezar de nuevo' : 'Reiniciar la isla');
        o.push('Salir al título');
        return o;
    };

    const pantallas = (time: number) => {
        const title = state === 'title';
        const over = state === 'over' && stateT > 1.2;
        const clear = state === 'clear' && stateT > 0.8;
        const calibOn = state === 'calib' && !paused;
        const on = title || state === 'story' || state === 'permiso' || calibOn || over || clear || paused || state === 'final';
        shade.visible = on;
        tint(shade, BRU.navy, title ? 0.55 : state === 'story' || state === 'final' ? 0.86 : calibOn ? 0.75 : 0.8);
        for (const s of [big, bigSh, sub, info, prompt]) s.visible = on;
        mid.visible = midSh.visible = on && (paused || over || clear);
        if (paused || over || clear) big.visible = bigSh.visible = false;
        rosa.visible = title || calibOn || state === 'permiso';
        rosaBoat.visible = title;
        const storyOn = state === 'story' || state === 'final';
        storyFace.visible = storyName.visible = storyText.visible = state === 'story';
        campana.visible = state === 'final';
        const opts = paused ? pauseOptions() : title ? titleOptions() : [];
        const sel = paused ? pauseSel : titleSel;
        const y0 = paused ? 70 : MOBILE ? 150 : 128;
        menuLines.forEach((m, i) => {
            m.visible = i < opts.length;
            if (!m.visible) return;
            m.text = (i === sel ? '› ' : '  ') + opts[i]! + (i === sel ? ' ‹' : '  ');
            m.transform.y = y0 + i * 14;
            tint(m, i === sel ? BRU.gold : '#d8ecff');
        });
        prompt.visible = on && !storyOn;
        if (!on) return;
        if (title) {
            big.text = bigSh.text = 'Brújula';
            big.transform.y = bigSh.transform.y = 14;
            tint(big, BRU.gold);
            sub.text = 'del Corsario';
            sub.transform.y = 42;
            info.text = st.record ? 'Récord: ' + st.record + '   ·   Islas: ' + st.etapas + '/5' + (st.libre ? '   ·   Mar libre: ronda ' + st.libre : '') : '';
            info.transform.y = MOBILE ? 132 : 112;
            rosa.transform.x = W / 2;
            rosa.transform.y = MOBILE ? 92 : 80;
            rosa.transform.rotation = Math.sin(time * 0.5) * 0.25;
            rosa.transform.scaleX = rosa.transform.scaleY = MOBILE ? 0.95 : 0.65;
            const ba = time * 0.8;
            const rr = MOBILE ? 58 : 44;
            rosaBoat.transform.x = W / 2 + Math.cos(ba) * rr;
            rosaBoat.transform.y = rosa.transform.y + Math.sin(ba) * rr * 0.8;
            rosaBoat.texture = tex.chela[Math.floor(time * 4) % 2]![((Math.round(((ba + Math.PI / 2) / TAU) * ANG + ANG / 4) % ANG) + ANG) % ANG]!;
            prompt.text = MOBILE ? 'A: aceptar  ·  B: volver al menú' : 'Enter: aceptar  ·  Shift: volver al menú';
        } else if (state === 'story' || state === 'final') {
            const l = story[storyPage]!;
            big.text = bigSh.text = state === 'final' ? '¡Fin!' : '';
            sub.text = '';
            info.text = '';
            if (state === 'story') {
                storyFace.texture = tex.cara[l[0]][Math.floor(time * 6) % 2]!;
                storyFace.transform.x = 50;
                storyFace.transform.y = H / 2 - 10;
                storyName.text = NOMBRE[l[0]];
                tint(storyName, l[0] === 'garrobo' ? BRU.coral : l[0] === 'chela' ? BRU.mint : BRU.gold);
                storyName.transform.x = 86;
                storyName.transform.y = H / 2 - 34;
                storyText.text = l[1];
                storyText.transform.x = 86;
                storyText.transform.y = H / 2 - 18;
            } else {
                big.transform.y = bigSh.transform.y = 20;
                sub.text = 'La campana de oro vuelve a Granada.';
                sub.transform.y = 52;
                campana.transform.x = W / 2;
                campana.transform.y = H / 2 + Math.sin(time * 2) * 3;
                campana.transform.rotation = Math.sin(time * 3) * 0.18;
                info.text = 'Puntos: ' + puntos + '   ·   Récord: ' + st.record;
                info.transform.y = H - 50;
                prompt.visible = true;
                prompt.text = stateT > 1.5 ? 'A: volver al título' : '';
            }
            if (state === 'story') {
                prompt.visible = true;
                prompt.text = (storyPage + 1) + '/' + story.length + '   ·   A: seguir   ·   Start: saltar';
            }
        } else if (paused) {
            mid.text = midSh.text = 'Pausa';
            mid.transform.y = 24;
            midSh.transform.y = 25;
            tint(mid, BRU.gold);
            sub.text = libre ? 'Mar libre · ronda ' + ronda : 'Isla ' + etapa + ' · ' + isla.nombre;
            sub.transform.y = 48;
            info.text = enBrujula() ? 'Brújula: ' + Math.round(brujula.rumbo) + '°' + (brujula.absoluto ? ' (norte real)' : '') : '';
            info.transform.y = H - 46;
            prompt.text = 'A: elegir  ·  Start: seguir';
        } else if (state === 'permiso') {
            big.text = bigSh.text = 'Brújula';
            big.transform.y = bigSh.transform.y = 16;
            sub.text = '';
            rosa.transform.x = W / 2;
            rosa.transform.y = H / 2 - 6;
            rosa.transform.scaleX = rosa.transform.scaleY = 0.6;
            rosa.transform.rotation = time;
            info.transform.y = H / 2 + 36;
            info.text =
                brujula.estado === 'negado'
                    ? 'No se pudo usar la brújula. Si el teléfono preguntó, permití "Movimiento y orientación". A: intentar otra vez · B: usar la cruceta'
                    : brujula.estado === 'sin-sensor'
                      ? 'Este aparato no tiene brújula (o la página no es https). Vamos con la cruceta.'
                      : 'Tocá la pantalla o A para activar la brújula del teléfono...';
            prompt.text = 'B: usar la cruceta';
        } else if (state === 'calib') {
            big.text = bigSh.text = 'El norte';
            big.transform.y = bigSh.transform.y = 14;
            const rel = rumboSuave;
            rosa.transform.x = W / 2;
            rosa.transform.y = H / 2 - 4;
            rosa.transform.scaleX = rosa.transform.scaleY = MOBILE ? 0.9 : 0.7;
            // the rose turns as the player does, like a real compass in the hand
            rosa.transform.rotation = -rel * DEG;
            sub.text = st.norte === 'real' && brujula.absoluto ? 'El mapa apunta al norte de verdad: girá hacia la N para ir hacia arriba.' : 'Parate mirando hacia donde querés que quede el norte del mapa.';
            sub.transform.y = 42;
            info.text = 'Después, girá con el teléfono en la mano y la panga gira con vos. A: vela llena · B: cañón';
            info.transform.y = H - 52;
            prompt.text = 'A: listo, ¡zarpar!';
        } else if (over) {
            mid.text = midSh.text = overReason;
            mid.transform.y = 44;
            midSh.transform.y = 45;
            tint(mid, BRU.coral);
            sub.text = libre ? 'Llegaste a la ronda ' + ronda + '   ·   Puntos: ' + puntos : 'Isla ' + etapa + ' · ' + isla.nombre + '   ·   Cofres: ' + found + '/' + nCofres;
            sub.transform.y = 76;
            info.text = 'Récord: ' + st.record;
            info.transform.y = 100;
            prompt.text = 'A: intentar otra vez  ·  B: al título';
        } else if (clear) {
            mid.text = midSh.text = libre ? '¡Ronda ' + ronda + ' superada!' : etapa === 5 ? '¡El cofre del corsario!' : '¡Isla superada!';
            mid.transform.y = 24;
            midSh.transform.y = 25;
            tint(mid, BRU.mint);
            const shown = Math.min(tally.length, Math.floor((stateT - 0.8) / 0.35) + 1);
            sub.text = tally.slice(0, shown).join('\n');
            sub.transform.y = 58;
            info.text = shown >= tally.length ? 'Puntos: ' + puntos + (puntos >= st.record ? '   ·   ¡récord!' : '') : '';
            info.transform.y = 58 + tally.length * 11 + 14;
            prompt.text = libre ? 'A: otra ronda  ·  B: al título' : etapa === 5 ? 'A: ver el final' : 'A: siguiente isla  ·  B: al título';
        }
    };

    // ---------- the main loop ----------
    // the very first tap can be the one iPhone needs, so start listening for it now
    if (modo === 'brujula') armarBrujula();
    if (START_NOW) {
        if (START_LIBRE) libre = true;
        etapa = START_STAGE;
        zarpar();
    } else {
        prepararIsla();
        subir();
        updatePixelTexture(fogTex);
        pintarFogMini();
    }
    colocarCamara(0, true);

    const aTitulo = () => {
        state = 'title';
        stateT = 0;
        paused = false;
        titleSel = 0;
        etapa = Math.min(st.etapas + 1, 5);
        music.fade(1, 0.5);
    };
    const salir = () => {
        desarmarBrujula();
        scene.change('Menu');
    };

    useUpdate((delta, time) => {
        const dt = Math.min(delta, 1 / 20);
        input.poll();
        stateT += dt;
        if (bannerT > 0) bannerT -= dt;
        if (dlgT > 0 && !paused) dlgT -= dt;
        const a = actions.justPressed('fire') || keys.justPressed('Enter');
        const pause = actions.justPressed('pause') && !keys.justPressed('Enter');
        const back = actions.justPressed('dash');
        const up = input.pressed('up');
        const down = input.pressed('down');
        const left = input.pressed('left');
        const right = input.pressed('right');
        const tap = pointer.justPressed() && (() => {
            const p = pointer.position();
            return !!p && p.worldX >= 0 && p.worldX <= W && p.worldY >= 0 && p.worldY <= H && !sobreControl(p.screenX, p.screenY);
        })();

        if (state === 'title') {
            // the boat drifts round the islands behind the title
            boat.h += dt * 12;
            boat.x = lago.muelle.x + Math.sin(time * 0.1) * 160;
            boat.y = lago.muelle.y - 120 + Math.cos(time * 0.13) * 90;
            const opts = titleOptions();
            if (up || down) {
                titleSel = (titleSel + (down ? 1 : opts.length - 1)) % opts.length;
                sfx('blip');
            }
            if (back && stateT > 0.2) return salir();
            const o = opts[titleSel]!;
            if ((left || right) && o.startsWith('Zarpar')) {
                const max = Math.min(st.etapas + 1, 5);
                etapa = ((etapa - 1 + (right ? 1 : max - 1)) % max) + 1;
                sfx('blip');
            }
            if ((left || right || a) && o.startsWith('Timón')) {
                modo = modo === 'brujula' ? 'cruceta' : 'brujula';
                brujulaStore.set((s) => {
                    s.modo = modo;
                });
                if (modo === 'brujula') armarBrujula();
                sfx('pick');
            } else if (a && stateT > 0.25) {
                if (o.startsWith('Zarpar')) {
                    libre = false;
                    puntos = 0;
                    sfx('pick');
                    if (etapa === 1 && st.etapas === 0) verHistoria(HISTORIA, zarpar);
                    else zarpar();
                } else if (o === 'Mar libre') {
                    libre = true;
                    ronda = 1;
                    puntos = 0;
                    casco = HULL;
                    sfx('pick');
                    zarpar();
                } else if (o === 'Volver al menú') return salir();
            }
            colocarCamara(dt, true);
        } else if (state === 'story' || state === 'final') {
            if (state === 'final') {
                if (stateT > 1.5 && (a || tap)) aTitulo();
            } else if (pause) afterStory();
            else if ((a || tap) && stateT > 0.25) {
                storyPage++;
                stateT = 0;
                sfx('blip');
                if (storyPage >= story.length) afterStory();
            }
        } else if (state === 'permiso') {
            if (brujula.estado === 'listo') {
                prepararIsla();
                subir();
                state = 'calib';
                stateT = 0;
            } else if (back || (brujula.estado === 'sin-sensor' && stateT > 2.5)) {
                modo = 'cruceta';
                empezarIsla();
            } else if (a && brujula.estado === 'negado') {
                brujula.estado = 'apagado';
                armarBrujula();
            }
        } else if (state === 'calib') {
            rumboSuave += giroCorto(rumboSuave, brujula.rumbo) * Math.min(1, dt * 9);
            if ((a || tap) && stateT > 0.3) {
                calib = st.norte === 'real' && brujula.absoluto ? 0 : rumboSuave;
                nudge = 0;
                boat.h = boat.ht = rumboSuave - calib;
                sfx('pick');
                if (afterCalib === 'pause') {
                    state = 'play';
                    paused = false;
                } else empezarIsla();
            } else if (back) {
                modo = 'cruceta';
                if (afterCalib === 'pause') state = 'play';
                else empezarIsla();
            }
        } else if (paused) {
            const opts = pauseOptions();
            if (up || down) {
                pauseSel = (pauseSel + (down ? 1 : opts.length - 1)) % opts.length;
                sfx('blip');
            }
            if (pause || back) paused = false;
            else if (a || left || right) {
                const o = opts[pauseSel]!;
                if (o === 'Seguir' && a) paused = false;
                else if (o === 'Recalibrar el norte' && a) {
                    paused = false;
                    afterCalib = 'pause';
                    state = 'calib';
                    stateT = 0;
                } else if (o.startsWith('Timón')) {
                    modo = modo === 'brujula' ? 'cruceta' : 'brujula';
                    brujulaStore.set((s) => {
                        s.modo = modo;
                    });
                    if (modo === 'brujula') {
                        paused = false;
                        afterCalib = 'pause';
                        if (brujula.estado !== 'listo') {
                            brujula.estado = brujula.estado === 'negado' ? 'apagado' : brujula.estado;
                            armarBrujula();
                        }
                        state = 'calib';
                        stateT = 0;
                    }
                    pauseSel = Math.min(pauseSel, pauseOptions().length - 1);
                } else if (o.startsWith('Norte')) {
                    brujulaStore.set((s) => {
                        s.norte = s.norte === 'real' ? 'mirada' : 'real';
                    });
                    calib = st.norte === 'real' && brujula.absoluto ? 0 : rumboSuave - boat.h;
                    nudge = 0;
                } else if (a && (o === 'Reiniciar la isla' || o === 'Empezar de nuevo')) {
                    paused = false;
                    puntos = libre ? 0 : puntosInicio;
                    if (libre) {
                        ronda = 1;
                        casco = HULL;
                    }
                    empezarIsla();
                } else if (a && o === 'Salir al título') aTitulo();
                if (a || left || right) sfx('pick');
            }
            // a compass chosen that never came through falls back to the d-pad
        } else if (state === 'intro') {
            playUpdate(dt, time);
            if (stateT > 2.2) state = 'play';
            if (pause) {
                paused = true;
                pauseSel = 0;
            }
        } else if (state === 'play') {
            if (pause) {
                paused = true;
                pauseSel = 0;
            } else playUpdate(dt, time);
            if (modo === 'brujula' && (brujula.estado === 'sin-sensor' || brujula.estado === 'negado')) modo = 'cruceta';
        } else if (state === 'clear') {
            if (stateT > 1.2 && a) {
                if (libre) {
                    ronda++;
                    empezarIsla();
                } else if (etapa === 5) {
                    verHistoria(FINAL, () => {
                        state = 'final';
                        stateT = 0;
                        sfx('clear');
                    });
                } else {
                    etapa++;
                    empezarIsla();
                }
            } else if (stateT > 1.2 && back) aTitulo();
        } else if (state === 'over') {
            if (stateT > 1.2 && a) {
                puntos = libre ? 0 : puntosInicio;
                if (libre) {
                    ronda = 1;
                    casco = HULL;
                }
                empezarIsla();
            } else if (stateT > 1.2 && back) aTitulo();
        }

        if (state === 'play' || state === 'intro' || state === 'clear' || state === 'over') colocarCamara(dt);
        if (fogDirty) {
            updatePixelTexture(fogTex);
            fogDirty = false;
        }
        fogMiniT -= dt;
        if (fogMiniT <= 0) {
            fogMiniT = 0.4;
            pintarFogMini();
        }
        dibujar(state === 'title' || paused ? (paused ? 0 : dt) : dt, time);
        const hudOn = state === 'play' || state === 'intro' || paused || state === 'clear' || state === 'over';
        for (const s of [...hullIcons, cofreIcon, cofreText, monedaIcon, puntosText, tape, tapeMark, tapeEdgeL, tapeEdgeR, solBar, solIcon, tiempoText, ...hudParts]) s.visible = hudOn;
        miniX.forEach((m, i) => (m.visible = hudOn && cofres[i]!.found && i < nCofres));
        if (!hudOn) miniBoat.visible = false;
        dibujarHud(time);
        if (!hudOn) for (const s of [dlgBox, dlgEdge, dlgFace, dlgName, dlgText]) s.visible = false;
        pantallas(time);
    });

    // for tests: window.__brujula
    (window as unknown as { __brujula: object }).__brujula = {
        estado: () => state,
        cofres: () => found + '/' + nCofres,
        casco: () => casco,
        puntos: () => puntos,
        tiempo: () => tiempo,
        barco: () => ({ x: Math.round(boat.x), y: Math.round(boat.y), h: Math.round(boat.h), ht: Math.round(boat.ht), v: Math.round(boat.v) }),
        brujula: () => ({ ...brujula }),
        modo: () => modo,
        lago: () => ({ cofres: lago.cofres, muelle: lago.muelle }),
        herir: () => {
            invul = 0;
            herir('¡Ay!');
        },
        ir: (x: number, y: number) => {
            boat.x = x;
            boat.y = y;
        },
    };
    return createScene();
};
