// CORREO FANTASMA: original to this console. Tito, the new mail carrier, gets off the last bus in
// San Telmo del Lago at midnight. Nobody is alive in the town: the people are ghosts, and they
// have been waiting fifty years for their letters. With a lantern (its oil runs out; lamp posts
// refill it) he walks the dark streets, finds each ghost from the clue on the envelope and hands
// it over, and every delivery tells a piece of what happened the night of the fiesta. The fog
// opens one part of the town a night. Shadows drift in the dark and chase him; they hate light.
import { createScene, createSprite, createText, getColor, measureText, useActions, useAmbientLight2d, useKeyboard, useLight2d, usePointer, useScene, useSound, useSpawn, useUnlit2d, useUpdate } from 'nacatamalon';
import type { TColor, TSprite, TText, TTexture } from 'nacatamalon';
import { bloom, usePostProcess } from 'nacatamalon/effects';
import { createPixelTexture } from 'nacatamalon/pixels';
import type { TPixels } from 'nacatamalon/pixels';
import { MOBILE, joystick } from '../layout';
import { SCREEN_H, SCREEN_W } from '../screen';
import { BUILDINGS, DISTRICT_NAMES, FAROLAS, GHOST_SPOTS, MH, MW, POST_DOOR, T, buildTown, districtAt } from '../arcade/correo-map';
import { drawCandle, drawCarrier, drawDot, drawEnvelope, drawEyes, drawFarola, drawFlame, drawFog, drawGlow, drawProp, drawShadow, drawTown } from '../arcade/correo-art';
import type { TDir } from '../arcade/correo-art';
import { CORREO as C, drawGhost } from '../arcade/correo-icon';
import type { TGhostLook } from '../arcade/correo-icon';
import { SFX, decay, sound, sweep } from '../arcade/synth';
import { useArcadeInput } from '../arcade/input';
import { correoStore } from '../arcade/correo-store';
import { useScreenLook, useScreenOffset } from './look';
import { useBackgroundMusic } from './bgm';
import { composeSong } from '../music';
import type { TTheme } from '../music';

/** A slow minor waltz-like tune, a little music box in an empty town. */
const CORREO_THEME: TTheme = { root: 45, minor: true, tempo: 92, chords: [[0, 'm'], [5, 'm'], [7, 'M'], [0, 'm']], drums: 'sparse', duty: 0.5 };

const W = SCREEN_W;
const H = SCREEN_H;
const WORLD_W = MW * T;
const WORLD_H = MH * T;
const TAU = Math.PI * 2;

// test params: ?juego=correo&noche=N (1 to 4) starts the story at that night, &jugar skips the
// talk, &auto walks and delivers by itself, &dios shadows never hurt and the oil never runs out
const QUERY = new URLSearchParams(location.search);
const START_NIGHT = QUERY.has('noche') ? Math.min(4, Math.max(1, Math.floor(Number(QUERY.get('noche')) || 1))) - 1 : -1;
const START_PLAY = QUERY.has('jugar');
const AUTO = QUERY.has('auto');
const DIOS = QUERY.has('dios');

// ---------- who gets a letter ----------

type TWho = 'cip' | 'alcalde' | 'rosa' | null;
type TPage = { who: TWho | number; text: string };
type TLetter = { name: string; clue: string; look: TGhostLook; night: number; pages: string[]; diary: string };

const LETTERS: TLetter[] = [
    {
        name: 'Doña Amparo',
        clue: 'La casa de la ropa tendida, en el muelle.',
        look: { tone: '#d8f0ff', extra: 'moño' },
        night: 0,
        pages: ['¡Una carta de mi hermana de Granada! Ay, muchacho, tanto que la esperé...', 'Esa semana llovió nueve días seguidos. La ropa no se secaba nunca, y el lago se subía y se subía.'],
        diary: 'Amparo: llovió nueve días seguidos y el lago crecía.',
    },
    {
        name: 'Chepe el pescador',
        clue: 'Pesca en la punta del muelle, sobre el lago.',
        look: { tone: '#d0ffe8', extra: 'sombrero', bigote: true },
        night: 0,
        pages: ['¿Carta para mí? Si yo nunca recibo nada... Ah, es de la cooperativa de pescadores.', 'La última noche el lago estaba quieto, demasiado quieto. Los peces se fueron. Yo debí darme cuenta.'],
        diary: 'Chepe: esa noche el lago quedó quieto y los peces se fueron.',
    },
    {
        name: 'La niña Lucía',
        clue: 'Una niña que juega junto al pozo, cerca del lago.',
        look: { tone: '#ffe8f4', extra: 'trenzas', small: true },
        night: 0,
        pages: ['¡Una carta de mi papá! Trabaja en la represa, allá arriba en la loma.', 'Mi mamá dijo que el cartero iba a traer una noticia importante esa noche. Lo esperamos despiertas... y no llegó.'],
        diary: 'Lucía: esperaban al cartero con una noticia importante. No llegó.',
    },
    {
        name: 'Don Lencho',
        clue: 'El músico que toca en el kiosko de la plaza.',
        look: { tone: '#e8e8ff', extra: 'guitarra', bigote: true },
        night: 1,
        pages: ['¡La invitación para tocar en las fiestas de Masaya! Qué lástima, ya no llego a tiempo.', 'Esa noche tocamos hasta tarde en la fiesta de San Telmo. Nadie se quería ir a dormir... ni el cartero.'],
        diary: 'Lencho: la fiesta duró hasta tarde y el cartero estaba ahí.',
    },
    {
        name: 'Doña Chayo',
        clue: 'Vende cajetas en un puesto del mercado.',
        look: { tone: '#fff0dc', extra: 'pañuelo' },
        night: 1,
        pages: ['¡Un pedido de cien cajetas de coco! Mirá qué letra tan bonita, es de la panadería de Diriomo.', 'Yo vi al cartero bailando con la Rosa, con la bolsa de cartas al hombro. Se veía tan contento...'],
        diary: 'Chayo: el cartero bailaba con Rosa con la bolsa al hombro.',
    },
    {
        name: 'Padre Anselmo',
        clue: 'Espera en las gradas de la iglesia.',
        look: { tone: '#f0f0f0', extra: 'cura' },
        night: 1,
        pages: ['Del obispo... me mandaban a otra parroquia. Ya no importa, hijo.', 'Cuando vi bajar el agua toqué la campana con todas mis fuerzas. Pero ya era medianoche. Ya era tarde.'],
        diary: 'Padre Anselmo: tocó la campana a medianoche. Ya era tarde.',
    },
    {
        name: 'Rosa',
        clue: 'Te espera bajo el malinche florido de la loma.',
        look: { tone: '#ffe0e8', extra: 'flor' },
        night: 2,
        pages: ['Esta letra... es tuya, Tito. Me la diste esa noche, en el baile.', '"Rosa, ¿te casás conmigo?" Te dije que sí. Después me preguntaste la hora... y te pusiste pálido.'],
        diary: 'Rosa: Tito le pidió matrimonio en el baile y se olvidó de la hora.',
    },
    {
        name: 'Don Isidro',
        clue: 'El telegrafista, en la puerta del telégrafo.',
        look: { tone: '#e0f0e0', extra: 'visera', lentes: true },
        night: 2,
        pages: ['Un recibo del telégrafo nacional... Ah, ¡el telegrama de esa noche!', 'A las ocho llegó un aviso urgente del ingeniero. Lo metí en un sobre rojo y se lo di al cartero. A vos, Tito.'],
        diary: 'Isidro: a las ocho le dio a Tito un telegrama urgente, en sobre rojo.',
    },
    {
        name: 'El ingeniero Molina',
        clue: 'Vigila la represa, al final del camino de la loma.',
        look: { tone: '#fff8d8', extra: 'casco' },
        night: 2,
        pages: ['La respuesta de Managua: "Reparación aprobada para el próximo mes." El próximo mes...', 'La represa se rajó con tanta lluvia. Mandé el aviso para que sacaran a la gente. Esperé y esperé. Nadie bajó.'],
        diary: 'Molina: la represa se rajó; mandó el aviso y nadie bajó.',
    },
    {
        name: 'El señor Alcalde',
        clue: 'TELEGRAMA URGENTE. La alcaldía, al lado de la plaza.',
        look: { tone: '#f0e8ff', extra: 'copa', bigote: true },
        night: 3,
        pages: [],
        diary: '',
    },
];
const CIP_LOOK: TGhostLook = { tone: '#e0e8ff', extra: 'gorra', bigote: true, lentes: true };

const cip = (text: string): TPage => ({ who: 'cip', text });
const tell = (text: string): TPage => ({ who: null, text });
const STORY: TPage[][] = [
    [
        tell('San Telmo del Lago. Medianoche. El último bus te deja en la parada y se va sin hacer ruido.'),
        tell('El pueblo está a oscuras. No hay perros, no hay radios. No hay nadie.'),
        cip('Por fin llegaste, muchacho. Soy Don Cipriano, el jefe de correos. Hace años que nadie reparte las cartas.'),
        cip('Aquí la gente ya no sale de día. Sale de noche... y está esperando sus cartas. Vos sabés de esto, ¿verdad?'),
        cip('Llevá la lámpara. Si se te acaba el aceite, buscá un farol y encendelo. Y cuidate de las sombras: no les gusta la luz.'),
    ],
    [
        cip('Ya les llegaron sus cartas a los del muelle. Hacía cincuenta años que las esperaban.'),
        cip('Esta noche la niebla se abrió hacia la plaza. Ahí fue la fiesta de San Telmo... la última.'),
        tell('Te asomás al vidrio de la puerta para arreglarte la gorra, pero está tan sucio que no ves nada.'),
    ],
    [
        cip('¿Ya te diste cuenta? Todas las cartas son de la misma noche. La noche de la fiesta.'),
        cip('La niebla subió a la loma. Allá está el telégrafo... y la represa.'),
        cip('Y una de estas cartas tiene tu letra, muchacho. Fijate bien.'),
    ],
    [
        cip('Queda una sola carta en la bolsa. Un telegrama. Nunca se entregó.'),
        tell('El sobre es rojo y dice URGENTE: "Señor Alcalde: la represa no aguanta. Saquen a la gente antes de medianoche."'),
        cip('Esa noche vos lo llevabas en la bolsa, Tito. Andá. Todavía podés entregarlo.'),
        tell('Las sombras saben lo que llevás. Esta noche no te van a dejar pasar tan fácil.'),
    ],
];
const ENDING: TPage[] = [
    { who: 'alcalde', text: '¿Un telegrama, a esta hora, hijo? "La represa no aguanta. Saquen a la gente antes de medianoche."' },
    { who: 'alcalde', text: 'Llegó tarde, Tito. Cincuenta años tarde. Pero llegó.' },
    tell('Te mirás en el vidrio de la alcaldía. Se ve la luna, el kiosko, los faroles... pero a vos no.'),
    tell('Esa noche bailaste con Rosa y el sobre rojo se quedó en la bolsa. A medianoche el agua bajó de la loma y se llevó al pueblo entero. A vos también.'),
    cip('Todos te esperábamos, muchacho. No para culparte: para que pudieras descansar con nosotros.'),
    { who: 'rosa', text: 'Ya está, Tito. Ya entregaste todas.' },
    tell('Suenan las campanas de la iglesia. Por primera vez en cincuenta años, en San Telmo del Lago amanece.'),
    tell('FIN. ¡Gracias por jugar Correo Fantasma!'),
];

const WRONG = ['No, mi amor, esa carta no es para mí.', 'Para mí no es, muchacho.', 'Uy, esa no es mía.'];
const THANKS = ['Gracias por la carta, muchacho.', 'Ya puedo descansar tranquilo.', 'Que Dios te lo pague, Tito.', 'Andá, que otros te esperan.'];
const WAITING = ['¿Y mi carta? Todavía no me toca...', 'Esperé tanto... puedo esperar otra noche.', 'Mañana, quizás, ¿verdad?'];

type TNight = { shadows: number; speed: number; district: number };
const NIGHTS: TNight[] = [
    { shadows: 3, speed: 30, district: 1 },
    { shadows: 5, speed: 34, district: 2 },
    { shadows: 7, speed: 38, district: 3 },
    { shadows: 10, speed: 43, district: 3 },
];

const SOUNDS = {
    deliver: () =>
        sound(
            ...[0, 4, 7, 12, 16].map((k, i) => ({
                len: 0.12 * i + 0.5,
                freq: (t: number) => 880 * Math.pow(2, k / 12) * (t * (0.12 * i + 0.5) < 0.12 * i ? 0 : 1),
                wave: 'sine' as const,
                env: (t: number) => (t * (0.12 * i + 0.5) < 0.12 * i ? 0 : Math.pow(1 - t, 1.2)),
                vol: 0.14,
            })),
        ),
    hello: () => sound({ len: 0.7, freq: (t) => 520 + Math.sin(t * 18) * 30 + t * 120, wave: 'sine', env: (t) => Math.sin(t * Math.PI) * 0.9, vol: 0.14 }, { len: 0.7, freq: (t) => 780 + t * 160, wave: 'tri', env: (t) => Math.sin(t * Math.PI) * 0.5, vol: 0.05 }),
    light: () =>
        sound(
            { len: 0.35, noise: () => 1, noiseTone: (t) => 0.3 + t * 0.6, env: (t) => (t < 0.2 ? t * 5 : 1 - t), vol: 0.2 },
            { len: 0.5, freq: () => 1318, wave: 'sine', env: (t) => (t < 0.3 ? 0 : Math.pow(1 - t, 1.5)), vol: 0.1 },
        ),
    hurt: () => sound({ len: 0.4, freq: sweep(300, 70), wave: 'saw', env: decay(1.2), vol: 0.18 }, { len: 0.3, noise: () => 1, noiseTone: () => 0.3, env: decay(2), vol: 0.2 }),
    wrong: () => sound({ len: 0.3, freq: sweep(330, 260), wave: 'tri', env: decay(1.5), vol: 0.16 }),
    flee: () => sound({ len: 0.35, freq: sweep(900, 200, 0.5), wave: 'sine', env: decay(1.2), vol: 0.1 }, { len: 0.3, noise: () => 1, noiseTone: () => 0.6, env: decay(2), vol: 0.08 }),
    bell: () =>
        sound(
            { len: 2.2, freq: () => 392, wave: 'sine', env: decay(1.4), vol: 0.22 },
            { len: 2.2, freq: () => 784 * 1.01, wave: 'sine', env: decay(2), vol: 0.1 },
            { len: 1.2, freq: () => 1176, wave: 'sine', env: decay(3), vol: 0.06 },
        ),
    faint: () =>
        sound(
            ...[7, 3, 0, -5].map((k, i) => ({
                len: 0.25 * (i + 1) + 0.3,
                freq: (t: number) => (t * (0.25 * (i + 1) + 0.3) < 0.25 * i ? 0 : 330 * Math.pow(2, k / 12)),
                wave: 'tri' as const,
                env: (t: number) => (t * (0.25 * (i + 1) + 0.3) < 0.25 * i ? 0 : Math.pow(1 - t, 0.7)),
                vol: 0.2,
            })),
        ),
    low: () => sound({ len: 0.12, freq: () => 660, duty: 0.25, env: decay(2), vol: 0.08 }, { len: 0.24, freq: (t) => (t < 0.5 ? 0 : 520), duty: 0.25, env: (t) => (t < 0.5 ? 0 : 1 - t), vol: 0.08 }),
    win: SFX.clear,
    blip: () => sound({ len: 0.05, freq: () => 880, duty: 0.25, env: decay(2), vol: 0.12 }),
    tick: () => sound({ len: 0.03, freq: () => 1200, duty: 0.25, env: decay(3), vol: 0.06 }),
    go: () => sound({ len: 0.18, freq: () => 1320, duty: 0.25, env: decay(1.2), vol: 0.14 }),
};

type TState = 'title' | 'diary' | 'story' | 'intro' | 'play' | 'talk' | 'faint' | 'dawn' | 'ending';
type TShadow = { s: TSprite; eyes: TSprite; x: number; y: number; vx: number; vy: number; mode: 'wander' | 'chase' | 'flee' | 'gone'; t: number; a: number; phase: number };
type TGhost = { s: TSprite; glow: TSprite; x: number; y: number; phase: number; a: number };
type TLamp = { x: number; y: number; lit: boolean; k: number; flame: TSprite; halo: TSprite; light: ReturnType<typeof useLight2d> };
type TFog = { s: TSprite; x: number; y: number; phase: number };

/** A piece left out of the 2D lights: what glows by itself (ghosts, flames, fog) and the HUD. */
const Unlit = (build: () => unknown) => {
    useUnlit2d();
    return build();
};

export const Correo = () => {
    usePostProcess(bloom({ threshold: 0.78, intensity: 0.55, radius: 6 }));
    useScreenLook();
    useScreenOffset();
    const actions = useActions();
    const keys = useKeyboard();
    const pointer = usePointer();
    const scene = useScene();
    const input = useArcadeInput();
    const music = useBackgroundMusic(composeSong(CORREO_THEME, 23));
    const snd = Object.fromEntries(Object.entries(SOUNDS).map(([k, f]) => [k, useSound(f(), { volume: 0.9 })])) as Record<keyof typeof SOUNDS, ReturnType<typeof useSound>>;
    const sfx = (name: keyof typeof SOUNDS) => snd[name].play();
    const pressed = (d: 'left' | 'right' | 'up' | 'down') => input.pressed(d) || (actions.justPressed(d) && !input.held(d));
    const unlit = useSpawn(Unlit);
    const st = correoStore.state;

    // ---------- the lights ----------
    const NIGHT_SKY = getColor('#6a78c8');
    const DAWN_SKY = getColor('#ffd8b0');
    const ambient = useAmbientLight2d({ color: '#6a78c8', intensity: 0.22 });
    const lantern = useLight2d({ color: '#ffcf7a', radius: 90, intensity: 1.15, falloff: 1 });
    const lampLight = () => useLight2d({ color: '#ffd890', radius: 0, intensity: 1, falloff: 1 });

    // ---------- textures (they can't be made from an update) ----------
    const tx = (p: TPixels, key: string) => createPixelTexture(p, { key: 'correo-' + key });
    const town = buildTown();
    const DIRS: TDir[] = ['down', 'up', 'left', 'right'];
    const tex = {
        town: tx(drawTown(town), 'town'),
        carrier: Object.fromEntries(DIRS.map((d) => [d, [0, 1, 2, 3].map((f) => tx(drawCarrier(d, f), 'carrier-' + d + f))])) as Record<TDir, TTexture[]>,
        ghosts: LETTERS.map((l, i) => [0, 1, 2, 3].map((f) => tx(drawGhost(l.look, f), 'ghost' + i + '-' + f))),
        cip: [0, 1, 2, 3].map((f) => tx(drawGhost(CIP_LOOK, f), 'cip' + f)),
        shadow: [0, 1, 2, 3].map((f) => tx(drawShadow(f), 'shadow' + f)),
        eyes: tx(drawEyes(), 'eyes'),
        farola: tx(drawFarola(), 'farola'),
        flame: tx(drawFlame(), 'flame'),
        glow: tx(drawGlow(24), 'glow'),
        fog: [1, 2, 3].map((s) => tx(drawFog(s * 97), 'fog' + s)),
        candle: [tx(drawCandle(false), 'candle0'), tx(drawCandle(true), 'candle1')],
        envelope: tx(drawEnvelope(), 'envelope'),
        telegram: tx(drawEnvelope(true), 'telegram'),
        dot: tx(drawDot(), 'dot'),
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

    // ---------- the town (lit) ----------
    const ground = createSprite({ texture: tex.town, anchor: { x: 0, y: 0 }, zIndex: -10000 });
    const props = town.props
        .filter((p) => p.kind !== 'tendedero' || true)
        .map((pr) => {
            const d = drawProp(pr);
            const wx = pr.kind === 'tendedero' ? pr.x * T + d.p.width / 2 : pr.kind === 'puesto' ? (pr.x + 1) * T : pr.x * T + T / 2;
            const wy = pr.kind === 'bote' ? pr.y * T + 8 : (pr.y + 1) * T - 1;
            const texture = tx(d.p, 'prop-' + pr.kind + pr.x + '-' + pr.y);
            const s = createSprite({ texture, anchor: { x: 0.5, y: d.footY / d.p.height }, zIndex: wy });
            return { s, x: wx, y: wy };
        });
    const posts = FAROLAS.map(([fx, fy]) => {
        const x = fx * T + T / 2;
        const y = (fy + 1) * T - 2;
        return { s: createSprite({ texture: tex.farola, anchor: { x: 0.5, y: 1 }, zIndex: y }), x, y };
    });
    const playerS = createSprite({ texture: tex.carrier.down[0]!, anchor: { x: 0.5, y: 20 / 22 }, zIndex: 0 });
    const shadowSprites = Array.from({ length: 12 }, () => createSprite({ texture: tex.shadow[0]!, anchor: { x: 0.5, y: 0.8 }, visible: false }));

    // ---------- what glows by itself ----------
    const glowParts = unlit(() => {
        const lamps = FAROLAS.map(([fx, fy], i) => ({
            flame: createSprite({ texture: tex.flame, anchor: { x: 0.5, y: 0.5 }, visible: false, zIndex: 5000 }),
            halo: createSprite({ texture: tex.glow, blend: 'additive', anchor: { x: 0.5, y: 0.5 }, visible: false, zIndex: 5001, transform: { scaleX: 0.9, scaleY: 0.9 } }),
            i,
            fx,
            fy,
        }));
        const ghosts = LETTERS.map((_, i) => ({
            glow: createSprite({ texture: tex.glow, blend: 'additive', anchor: { x: 0.5, y: 0.5 }, visible: false, zIndex: 4000, transform: { scaleX: 0.8, scaleY: 0.6 } }),
            s: createSprite({ texture: tex.ghosts[i]![0]!, anchor: { x: 0.5, y: 1 }, visible: false, zIndex: 4001 }),
        }));
        const eyes = shadowSprites.map(() => createSprite({ texture: tex.eyes, anchor: { x: 0.5, y: 0.5 }, visible: false, zIndex: 4500 }));
        const fogs: TSprite[] = [];
        for (let i = 0; i < 160; i++) fogs.push(createSprite({ texture: tex.fog[i % 3]!, anchor: { x: 0.5, y: 0.5 }, visible: false, zIndex: 6000 }));
        const sparkles = Array.from({ length: 24 }, () => createSprite({ texture: tex.dot, visible: false, zIndex: 3000 }));
        const lanternGlow = createSprite({ texture: tex.glow, blend: 'additive', anchor: { x: 0.5, y: 0.5 }, zIndex: 3500, transform: { scaleX: 0.25, scaleY: 0.25 } });
        return { lamps, ghosts, eyes, fogs, sparkles, lanternGlow };
    }).api as {
        lamps: { flame: TSprite; halo: TSprite }[];
        ghosts: { glow: TSprite; s: TSprite }[];
        eyes: TSprite[];
        fogs: TSprite[];
        sparkles: TSprite[];
        lanternGlow: TSprite;
    };

    const lamps: TLamp[] = FAROLAS.map(([fx, fy], i) => ({
        x: fx * T + T / 2,
        y: (fy + 1) * T - 2,
        lit: i === 0,
        k: i === 0 ? 1 : 0,
        flame: glowParts.lamps[i]!.flame,
        halo: glowParts.lamps[i]!.halo,
        light: lampLight(),
    }));
    const LAMP_R = 66;

    const ghosts: TGhost[] = LETTERS.map((_, i) => ({ s: glowParts.ghosts[i]!.s, glow: glowParts.ghosts[i]!.glow, x: GHOST_SPOTS[i]!.x * T, y: GHOST_SPOTS[i]!.y * T, phase: Math.random() * TAU, a: 0 }));
    const shadows: TShadow[] = shadowSprites.map((s, i) => ({ s, eyes: glowParts.eyes[i]!, x: 0, y: 0, vx: 0, vy: 0, mode: 'gone', t: 999, a: 0, phase: Math.random() * TAU }));

    // sparkles on the lake: the moon on the water
    const sparkles = glowParts.sparkles.map((s) => ({ s, x: rnd(0, WORLD_W), y: rnd(34.5 * T, WORLD_H - 8), phase: rnd(0, TAU) }));

    // ---------- the HUD and the screens over the game ----------
    const ui = unlit(() => {
        const z = 9000;
        const text = (o: Partial<{ x: number; y: number; ax: number; ay: number; size: number; thin: boolean; max: number; color: string; z: number }>) =>
            createText({
                text: '',
                style: { ...(o.size ? { fontSize: o.size } : {}), ...(o.max ? { maxWidth: o.max, align: 'center' as const } : {}) },
                anchor: { x: o.ax ?? 0, y: o.ay ?? 0 },
                transform: { x: o.x ?? 0, y: o.y ?? 0 },
                tint: o.color ?? '#ffffff',
                zIndex: o.z ?? z + 2,
                ...(o.thin ? { font: 'nacatamalon:thin' } : {}),
            });
        const box = (z2 = z) => createSprite({ texture: tex.dot, anchor: { x: 0, y: 0 }, tint: '#000000', zIndex: z2 });
        const hudBack = box();
        hudBack.transform.scaleX = W / 2;
        hudBack.transform.scaleY = 8;
        const candles = [0, 1, 2].map((i) => createSprite({ texture: tex.candle[1]!, anchor: { x: 0, y: 0 }, transform: { x: 4 + i * 9, y: 2 }, zIndex: z + 1 }));
        const oilLabel = text({ x: 34, y: 3, thin: true, color: '#ffcf7a' });
        oilLabel.text = 'aceite';
        const oilX = 34 + measureText('aceite', { font: 'nacatamalon:thin' }).width + 4;
        const oilBack = box(z + 1);
        oilBack.transform.x = oilX;
        oilBack.transform.y = 6;
        oilBack.transform.scaleX = 26;
        oilBack.transform.scaleY = 2.5;
        const oilBar = box(z + 2);
        oilBar.transform.x = oilX + 1;
        oilBar.transform.y = 7;
        oilBar.transform.scaleY = 1.5;
        const envelopes = [0, 1, 2].map((i) => createSprite({ texture: tex.envelope, anchor: { x: 1, y: 0 }, transform: { x: W - 4 - i * 16, y: 3 }, zIndex: z + 1 }));
        const where = text({ x: W / 2, y: 3, ax: 0.5, thin: true, color: '#b8c8e8' });
        const hintBack = box(z);
        const hint = text({ x: W / 2, y: H - 12, ax: 0.5, thin: true });
        const banner = text({ x: W / 2, y: 40, ax: 0.5, size: 16, color: C.lamp, z: z + 6 });
        const bannerShadow = text({ x: W / 2 + 2, y: 42, ax: 0.5, size: 16, color: C.ink, z: z + 5 });
        const sub = text({ x: W / 2, y: 62, ax: 0.5, max: 340, color: '#e8e8ff', z: z + 6 });
        const arrow = text({ x: 0, y: 0, ax: 0.5, ay: 0.5, color: C.lamp, z: z + 3 });
        arrow.text = '▶';
        // a full-screen cover for fades, titles and menus
        const cover = box(z + 4);
        cover.transform.scaleX = W / 2;
        cover.transform.scaleY = H / 2;
        // the talk box
        const talkBox = box(z + 7);
        talkBox.transform.scaleX = (W - 16) / 2;
        const talkEdge = box(z + 7);
        talkEdge.transform.scaleX = (W - 16) / 2;
        talkEdge.transform.scaleY = 0.5;
        const face = createSprite({ texture: tex.cip[0]!, anchor: { x: 0.5, y: 1 }, transform: { scaleX: 2, scaleY: 2 }, zIndex: z + 8 });
        const talkName = text({ thin: false, color: C.glow, z: z + 8 });
        const talkText = text({ thin: false, color: '#f4f0ff', z: z + 8 });
        const prompt = text({ x: W / 2, y: H - 12, ax: 0.5, thin: true, color: '#c8c8e8', z: z + 9 });
        // titles and menus
        const title = text({ x: W / 2, y: 0, ax: 0.5, size: 24, color: C.glow, z: z + 8 });
        const titleShadow = text({ x: W / 2 + 2, y: 0, ax: 0.5, size: 24, color: C.ink, z: z + 7 });
        const titleSub = text({ x: W / 2, y: 0, ax: 0.5, size: 16, color: C.lamp, z: z + 8 });
        const titleGhost = createSprite({ texture: tex.cip[0]!, anchor: { x: 0.5, y: 0.5 }, transform: { scaleX: 2, scaleY: 2 }, zIndex: z + 8 });
        const lines = Array.from({ length: 12 }, (_, i) => text({ x: W / 2, y: 0, ax: 0.5, z: z + 8, thin: i > 0 && i % 2 === 0 && i < 7 }));
        const small = text({ x: W / 2, y: 0, ax: 0.5, thin: true, color: '#d8d0ff', z: z + 8, max: W - 30 });
        return { hudBack, candles, oilLabel, oilBack, oilBar, envelopes, where, hintBack, hint, banner, bannerShadow, sub, arrow, cover, talkBox, talkEdge, face, talkName, talkText, prompt, title, titleShadow, titleSub, titleGhost, lines, small };
    }).api as {
        hudBack: TSprite; candles: TSprite[]; oilLabel: TText; oilBack: TSprite; oilBar: TSprite; envelopes: TSprite[]; where: TText; hintBack: TSprite; hint: TText;
        banner: TText; bannerShadow: TText; sub: TText; arrow: TText; cover: TSprite; talkBox: TSprite; talkEdge: TSprite; face: TSprite; talkName: TText; talkText: TText; prompt: TText;
        title: TText; titleShadow: TText; titleSub: TText; titleGhost: TSprite; lines: TText[]; small: TText;
    };
    tint(ui.hudBack, '#000000', 0.45);
    tint(ui.hintBack, '#000000', 0.5);
    tint(ui.oilBack, '#2a2030');
    tint(ui.talkBox, '#0c0a1e', 0.92);
    tint(ui.talkEdge, C.glow, 0.8);

    // ---------- the fog where the town is still closed ----------
    const fogs: TFog[] = [];
    const placeFog = (district: number) => {
        fogs.length = 0;
        const locked = (tx: number, ty: number) => districtAt(tx, ty) > district;
        for (let ty = 1; ty < MH - 1; ty++)
            for (let tx = 1; tx < MW - 1; tx++) {
                if (!locked(tx, ty) || town.isSolid(tx, ty)) continue;
                const edge = !locked(tx - 1, ty) || !locked(tx + 1, ty) || !locked(tx, ty - 1) || !locked(tx, ty + 1);
                if (!edge) continue;
                for (const k of [0, 1]) fogs.push({ s: glowParts.fogs[fogs.length % glowParts.fogs.length]!, x: tx * T + 8 + k * 6, y: ty * T + 8 - k * 5, phase: Math.random() * TAU });
            }
        glowParts.fogs.forEach((s) => (s.visible = false));
    };

    // ---------- the game's state ----------
    let state: TState = 'title';
    let stateTime = 0;
    let t = 0;
    let night = 0;
    let titleSel = 0;
    let titleNight = Math.min(3, st.noches);
    let paused = false;
    let pauseSel = 0;
    let pausePage: 'menu' | 'cartas' | 'diario' = 'menu';
    const delivered = LETTERS.map(() => false);
    let px = POST_DOOR.x * T;
    let py = POST_DOOR.y * T;
    let dir: TDir = 'down';
    let walkT = 0;
    let oil = 100;
    let velas = 3;
    let hurtT = 0;
    let shake = 0;
    let raised = false;
    let camX = 0;
    let camY = 0;
    let bannerT = 0;
    let lowWarned = false;
    let complete = false;
    let deliveredTonight = 0;
    let nightTime = 0;
    // the story and talk boxes
    let pages: TPage[] = [];
    let page = 0;
    let typed = 0;
    let afterPages: () => void = () => {};
    let talkGhost = -1;
    let dawnT = 0;

    const unlocked = () => NIGHTS[night]!.district;
    const bag = () => LETTERS.map((l, i) => ({ l, i })).filter(({ l, i }) => l.night === night && !delivered[i]);
    const tonight = () => LETTERS.map((l, i) => ({ l, i })).filter(({ l }) => l.night === night);
    const ghostHere = (i: number) => LETTERS[i]!.night <= night && districtAt(Math.floor(GHOST_SPOTS[i]!.x), Math.floor(GHOST_SPOTS[i]!.y)) <= unlocked() && (i !== 9 || night === 3);
    const blocked = (wx: number, wy: number) => {
        const tx = Math.floor(wx / T);
        const ty = Math.floor(wy / T);
        return town.isSolid(tx, ty) || districtAt(tx, ty) > unlocked();
    };
    const lit = (x: number, y: number, r = LAMP_R) => lamps.some((l) => l.lit && Math.hypot(l.x - x, l.y - 10 - y) < r * l.k);
    const lanternR = () => (oil > 0 ? 50 + oil * 0.45 : 24 + Math.sin(t * 30) * 3) + (raised ? 34 : 0);

    const showBanner = (big: string, small = '', time = 2.6) => {
        ui.banner.text = ui.bannerShadow.text = big;
        ui.sub.text = small;
        bannerT = time;
    };

    // ---------- shadows ----------
    const spawnShadow = (s: TShadow) => {
        for (let tries = 0; tries < 60; tries++) {
            const tx = Math.floor(rnd(1, MW - 1));
            const ty = Math.floor(rnd(1, MH - 1));
            if (town.isSolid(tx, ty) || districtAt(tx, ty) > unlocked()) continue;
            const x = tx * T + 8;
            const y = ty * T + 8;
            if (Math.hypot(x - px, y - py) < 150 || lit(x, y, LAMP_R + 30) || Math.hypot(x - POST_DOOR.x * T, y - POST_DOOR.y * T) < 120) continue;
            s.x = x;
            s.y = y;
            s.mode = 'wander';
            s.t = rnd(1, 3);
            s.a = 0;
            const a = rnd(0, TAU);
            s.vx = Math.cos(a);
            s.vy = Math.sin(a);
            return;
        }
        s.mode = 'gone';
        s.t = 2;
    };
    const resetShadows = () => {
        shadows.forEach((s, i) => {
            if (i < NIGHTS[night]!.shadows) spawnShadow(s);
            else {
                s.mode = 'gone';
                s.t = 1e9;
            }
        });
    };

    const updateShadows = (dt: number, live: boolean) => {
        const n = NIGHTS[night]!;
        const R = lanternR();
        const safe = lit(px, py - 6) || Math.hypot(px - POST_DOOR.x * T, py - POST_DOOR.y * T) < 40;
        for (const s of shadows) {
            if (s.mode === 'gone') {
                s.s.visible = s.eyes.visible = false;
                if (!live) continue;
                s.t -= dt;
                if (s.t <= 0) spawnShadow(s);
                continue;
            }
            const dx = px - s.x;
            const dy = py - 8 - s.y;
            const d = Math.hypot(dx, dy) || 1;
            if (live) {
                s.t -= dt;
                const inBeam = oil > 0 && raised && d < R * 0.85;
                if (inBeam) s.mode = 'flee';
                else if (s.mode === 'flee' && d > R + 20) s.mode = 'wander';
                else if (s.mode !== 'flee') s.mode = !safe && d < (night === 3 ? 130 : 105) ? 'chase' : 'wander';
                let sp = n.speed;
                if (s.mode === 'chase') {
                    s.vx += (dx / d - s.vx) * dt * 3;
                    s.vy += (dy / d - s.vy) * dt * 3;
                } else if (s.mode === 'flee') {
                    s.vx += (-dx / d - s.vx) * dt * 6;
                    s.vy += (-dy / d - s.vy) * dt * 6;
                    sp = 60;
                    s.a -= dt * 1.4;
                    if (s.a <= 0.05) {
                        sfx('flee');
                        s.mode = 'gone';
                        s.t = rnd(5, 8);
                        continue;
                    }
                } else {
                    sp *= 0.5;
                    if (s.t <= 0) {
                        const a = rnd(0, TAU);
                        s.vx = Math.cos(a);
                        s.vy = Math.sin(a);
                        s.t = rnd(1.5, 3.5);
                    }
                }
                const nx = s.x + s.vx * sp * dt;
                const ny = s.y + s.vy * sp * dt;
                // they never go into the light of a lit lamp, nor past the fog
                const ntx = Math.floor(nx / T);
                const nty = Math.floor(ny / T);
                if (lit(nx, ny + 10, LAMP_R * 0.9) || districtAt(ntx, nty) > unlocked() || nx < 8 || ny < 8 || nx > WORLD_W - 8 || ny > WORLD_H - 8) {
                    s.vx = -s.vx;
                    s.vy = -s.vy;
                } else {
                    s.x = nx;
                    s.y = ny;
                }
                if (s.mode !== 'flee') s.a = Math.min(1, s.a + dt * 1.5);
                // a touch
                if (d < 10 && hurtT <= 0 && s.mode !== 'flee') {
                    s.mode = 'gone';
                    s.t = rnd(4, 6);
                    if (!DIOS) {
                        velas--;
                        hurtT = 2;
                        shake = 0.35;
                        sfx('hurt');
                        // a push away from it
                        for (let k = 0; k < 8; k++) {
                            const bx = px + (dx / d) * 2;
                            const by = py + (dy / d) * 2;
                            if (!blocked(bx - 4, by) && !blocked(bx + 4, by) && !blocked(bx, by - 3)) {
                                px = bx;
                                py = by;
                            }
                        }
                        if (velas <= 0) faint();
                    }
                }
            }
            // how much of it shows: the eyes always, the body only near light
            const vis = clamp(1.2 - d / (R + 10), 0.15, 1);
            s.s.visible = s.eyes.visible = true;
            s.s.texture = tex.shadow[Math.floor(t * 6 + s.phase) % 4]!;
            s.s.transform.x = Math.round(s.x - camX);
            s.s.transform.y = Math.round(s.y - camY + Math.sin(t * 3 + s.phase) * 2);
            s.s.zIndex = s.y + 30;
            tint(s.s, '#ffffff', s.a * vis);
            s.eyes.transform.x = s.s.transform.x + (s.vx > 0.2 ? 1 : s.vx < -0.2 ? -1 : 0);
            s.eyes.transform.y = s.s.transform.y - 8;
            const blink = Math.sin(t * 2 + s.phase * 3) > 0.97;
            tint(s.eyes, s.mode === 'chase' ? '#ffffff' : '#c8a0ff', blink ? 0 : s.a * (s.mode === 'chase' ? 1 : 0.7));
        }
    };

    // ---------- the night ----------
    const startNight = () => {
        state = 'play';
        stateTime = 0;
        paused = false;
        px = POST_DOOR.x * T;
        py = POST_DOOR.y * T;
        dir = 'down';
        oil = 100;
        velas = 3;
        hurtT = 1;
        complete = false;
        deliveredTonight = 0;
        nightTime = 0;
        lowWarned = false;
        LETTERS.forEach((l, i) => (delivered[i] = l.night < night));
        lamps.forEach((l, i) => {
            l.lit = i === 0;
            l.k = l.lit ? 1 : 0;
        });
        placeFog(unlocked());
        resetShadows();
        ambient.color = NIGHT_SKY;
        ambient.intensity = 0.22;
        music.fade(1, 0.5);
        showBanner('Noche ' + (night + 1), DISTRICT_NAMES[night === 3 ? 2 : unlocked()]!, 3);
    };
    const showPages = (list: TPage[], then: () => void, as: TState = 'story') => {
        pages = list;
        page = 0;
        typed = 0;
        afterPages = then;
        state = as;
        stateTime = 0;
    };
    const showIntro = () => {
        state = 'intro';
        stateTime = 0;
    };
    const beginStory = (n: number) => {
        night = n;
        LETTERS.forEach((l, i) => (delivered[i] = l.night < night));
        placeFog(unlocked());
        if (START_PLAY) startNight();
        else showPages(STORY[n]!, showIntro);
    };
    const faint = () => {
        state = 'faint';
        stateTime = 0;
        sfx('faint');
        music.fade(0.2, 0.5);
    };
    const endNight = () => {
        sfx('win');
        correoStore.set((s) => {
            s.noches = Math.max(s.noches, night + 1);
            s.cartas = Math.max(s.cartas, LETTERS.filter((l, i) => delivered[i] && l.night <= 2).length);
        });
        night++;
        titleNight = Math.min(3, Math.max(titleNight, night));
        showPages(STORY[night]!, showIntro);
    };
    const toTitle = () => {
        state = 'title';
        stateTime = 0;
        paused = false;
        ambient.color = NIGHT_SKY;
        ambient.intensity = 0.22;
        titleNight = Math.min(3, st.noches);
        music.fade(1, 0.4);
    };

    const talkTo = (i: number) => {
        talkGhost = i;
        const l = LETTERS[i]!;
        const mine = l.night === night && !delivered[i];
        if (mine && i === 9) {
            // the telegram: the end of the story
            delivered[i] = true;
            sfx('deliver');
            state = 'dawn';
            stateTime = 0;
            music.fade(0, 2);
            return;
        }
        if (mine) {
            delivered[i] = true;
            deliveredTonight++;
            sfx('deliver');
            const list: TPage[] = l.pages.map((text) => ({ who: i, text }));
            showPages(list, () => {
                state = 'play';
                stateTime = 0;
                if (!bag().length) {
                    complete = true;
                    showBanner('¡Todas entregadas!', 'Volvé a la oficina de correos.', 3.5);
                } else showBanner('Carta entregada', 'Te quedan ' + bag().length + '.', 2);
            }, 'talk');
            return;
        }
        sfx(delivered[i] ? 'hello' : 'wrong');
        const list: TPage[] = [];
        if (delivered[i]) list.push({ who: i, text: pick(THANKS) });
        else if (l.night > night) list.push({ who: i, text: pick(WAITING) });
        else list.push({ who: i, text: pick(WRONG) });
        const next = bag()[0];
        if (next && !delivered[i]) list.push({ who: i, text: '¿Buscás a ' + next.l.name + '? ' + next.l.clue });
        showPages(list, () => {
            state = 'play';
            stateTime = 0;
        }, 'talk');
    };
    const atPostOffice = () => {
        if (complete) {
            endNight();
            return;
        }
        sfx('hello');
        const left = bag();
        const list: TPage[] = [cip(left.length === 1 ? 'Te falta una carta: ' + left[0]!.l.name + '. ' + left[0]!.l.clue : 'Te faltan ' + left.length + ' cartas. Revisá los sobres con START si no te acordás.')];
        if (oil < 60) list.push(cip('Te llené la lámpara. Andá con cuidado.'));
        oil = 100;
        showPages(list, () => {
            state = 'play';
            stateTime = 0;
        }, 'talk');
    };

    // what's in reach of the carrier, for A
    const nearby = (): { kind: 'ghost'; i: number } | { kind: 'lamp'; i: number } | { kind: 'post' } | null => {
        let best: { kind: 'ghost'; i: number } | null = null;
        let bd = 24;
        ghosts.forEach((g, i) => {
            if (!ghostHere(i)) return;
            const d = Math.hypot(g.x - px, g.y - py);
            if (d < bd) {
                bd = d;
                best = { kind: 'ghost', i };
            }
        });
        if (best) return best;
        if (Math.hypot(px - POST_DOOR.x * T, py - POST_DOOR.y * T) < 18) return { kind: 'post' };
        const li = lamps.findIndex((l) => !l.lit && Math.hypot(l.x - px, l.y - py) < 24);
        if (li >= 0) return { kind: 'lamp', i: li };
        return null;
    };
    const act = () => {
        const n = nearby();
        if (!n) return;
        if (n.kind === 'ghost') talkTo(n.i);
        else if (n.kind === 'post') atPostOffice();
        else {
            lamps[n.i]!.lit = true;
            sfx('light');
        }
    };

    // ---------- the bot, for tests: walks the shortest way to the next errand ----------
    let botPath: { x: number; y: number }[] = [];
    let botGoal = '';
    let botWait = 0;
    const bfs = (goal: { x: number; y: number }) => {
        const sx = Math.floor(px / T);
        const sy = Math.floor((py - 2) / T);
        const gx = Math.floor(goal.x / T);
        const gy = Math.floor(goal.y / T);
        const prev = new Int32Array(MW * MH).fill(-1);
        const q = [sy * MW + sx];
        prev[sy * MW + sx] = sy * MW + sx;
        let found = -1;
        while (q.length) {
            const c = q.shift()!;
            const cx = c % MW;
            const cy = Math.floor(c / MW);
            if (Math.abs(cx - gx) + Math.abs(cy - gy) <= 1) {
                found = c;
                break;
            }
            for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
                const nx = cx + ox;
                const ny = cy + oy;
                const ni = ny * MW + nx;
                if (prev[ni] !== -1 || town.isSolid(nx, ny) || districtAt(nx, ny) > unlocked()) continue;
                prev[ni] = c;
                q.push(ni);
            }
        }
        const path: { x: number; y: number }[] = [];
        for (let c = found; c >= 0 && prev[c] !== c; c = prev[c]!) path.unshift({ x: (c % MW) * T + 8, y: Math.floor(c / MW) * T + 12 });
        path.push({ x: goal.x, y: goal.y });
        return path;
    };
    const bot = (): { mx: number; my: number; a: boolean; b: boolean } => {
        let goal: { x: number; y: number; id: string };
        const needOil = oil < 30;
        const lampNear = lamps.map((l, i) => ({ l, i, d: Math.hypot(l.x - px, l.y - py) })).filter(({ l }) => districtAt(Math.floor(l.x / T), Math.floor(l.y / T)) <= unlocked()).sort((a, b) => a.d - b.d)[0];
        if (botWait > 0) {
            botWait -= 1 / 60;
            return { mx: 0, my: 0, a: false, b: false };
        }
        if ((needOil || (oil < 90 && lampNear && lampNear.l.lit && lampNear.d < 40 && lit(px, py - 6))) && lampNear) goal = { x: lampNear.l.x, y: lampNear.l.y + 12, id: 'lamp' + lampNear.i };
        else if (complete) goal = { x: POST_DOOR.x * T, y: POST_DOOR.y * T, id: 'post' };
        else {
            const next = bag()[0]!;
            goal = { x: ghosts[next.i]!.x, y: ghosts[next.i]!.y + 6, id: 'ghost' + next.i };
        }
        if (goal.id !== botGoal || !botPath.length) {
            botGoal = goal.id;
            botPath = bfs(goal);
        }
        const threat = shadows.some((s) => s.mode !== 'gone' && Math.hypot(s.x - px, s.y - py) < 60);
        const n = nearby();
        if (goal.id.startsWith('lamp') && n && n.kind === 'lamp') return { mx: 0, my: 0, a: true, b: false };
        if (goal.id.startsWith('lamp') && lit(px, py - 6)) {
            if (oil >= 98) botGoal = '';
            return { mx: 0, my: 0, a: false, b: false };
        }
        if (goal.id === 'post' && n && n.kind === 'post') {
            botWait = 0.3;
            return { mx: 0, my: 0, a: true, b: false };
        }
        if (goal.id.startsWith('ghost') && n && n.kind === 'ghost' && n.i === Number(goal.id.slice(5))) {
            botWait = 0.3;
            return { mx: 0, my: 0, a: true, b: false };
        }
        let wp = botPath[0];
        while (wp && Math.hypot(wp.x - px, wp.y - py) < 3) {
            botPath.shift();
            wp = botPath[0];
        }
        if (!wp) return { mx: 0, my: 0, a: false, b: threat && oil > 10 };
        const dx = wp.x - px;
        const dy = wp.y - py;
        const d = Math.hypot(dx, dy) || 1;
        return { mx: dx / d, my: dy / d, a: false, b: threat && oil > 10 };
    };

    // ---------- moving ----------
    const tryMove = (nx: number, ny: number) => {
        const free = (x: number, y: number) => !blocked(x - 4, y - 1) && !blocked(x + 4, y - 1) && !blocked(x - 4, y - 5) && !blocked(x + 4, y - 5);
        if (free(nx, py)) px = nx;
        if (free(px, ny)) py = ny;
    };

    const updatePlay = (dt: number, fire: boolean) => {
        nightTime += dt;
        hurtT -= dt;
        let mx = 0;
        let my = 0;
        let wantA = fire;
        if (AUTO) {
            const b = bot();
            mx = b.mx;
            my = b.my;
            wantA = b.a;
            raised = b.b;
        } else {
            if (actions.isDown('left')) mx -= 1;
            if (actions.isDown('right')) mx += 1;
            if (actions.isDown('up')) my -= 1;
            if (actions.isDown('down')) my += 1;
            if (joystick.active && Math.hypot(joystick.x, joystick.y) > 0.25) {
                mx = joystick.x;
                my = joystick.y;
            }
            raised = actions.isDown('dash');
        }
        const m = Math.hypot(mx, my);
        if (m > 1) {
            mx /= m;
            my /= m;
        }
        const speed = raised ? 52 : 66;
        if (m > 0.1) {
            tryMove(px + mx * speed * dt, py + my * speed * dt);
            dir = Math.abs(mx) > Math.abs(my) ? (mx < 0 ? 'left' : 'right') : my < 0 ? 'up' : 'down';
            walkT += dt * 8 * Math.min(1, m);
        } else walkT = 0;
        // the oil
        if (DIOS) oil = 100;
        else if (lit(px, py - 6) || Math.hypot(px - POST_DOOR.x * T, py - POST_DOOR.y * T) < 30) oil = Math.min(100, oil + dt * 32);
        else oil = Math.max(0, oil - dt * (1.05 + (raised ? 5 : 0)));
        if (oil < 20 && !lowWarned) {
            lowWarned = true;
            sfx('low');
            showBanner('¡Se acaba el aceite!', 'Encendé un farol y quedate en su luz.', 2.5);
        }
        if (oil > 40) lowWarned = false;
        if (wantA) act();
    };

    // ---------- drawing ----------
    const render = (dt: number) => {
        shake = Math.max(0, shake - dt);
        const sx = shake > 0 ? (Math.random() - 0.5) * 4 : 0;
        const sy = shake > 0 ? (Math.random() - 0.5) * 4 : 0;
        const cx = state === 'title' || state === 'diary' ? 28 * T + Math.sin(t * 0.1) * 160 : px;
        const cy = state === 'title' || state === 'diary' ? 22 * T : py - 8;
        camX = Math.round(clamp(cx - W / 2, 0, WORLD_W - W) + sx);
        camY = Math.round(clamp(cy - H / 2, 0, WORLD_H - H) + sy);
        ground.transform.x = -camX;
        ground.transform.y = -camY;
        const onScreen = (x: number, y: number, m = 48) => x > camX - m && x < camX + W + m && y > camY - m && y < camY + H + m * 1.5;
        for (const pr of props) {
            pr.s.visible = onScreen(pr.x, pr.y);
            pr.s.transform.x = pr.x - camX;
            pr.s.transform.y = pr.y - camY;
        }
        for (const p of posts) {
            p.s.visible = onScreen(p.x, p.y);
            p.s.transform.x = p.x - camX;
            p.s.transform.y = p.y - camY;
        }
        // the carrier
        const playing = state === 'play' || state === 'talk' || state === 'faint' || state === 'dawn' || (state === 'ending');
        playerS.visible = playing && !(hurtT > 0 && Math.floor(t * 12) % 2 === 0 && state === 'play');
        const frame = walkT > 0 ? Math.floor(walkT) % 4 : 0;
        playerS.texture = tex.carrier[dir][frame]!;
        playerS.transform.x = Math.round(px - camX);
        playerS.transform.y = Math.round(py - camY);
        playerS.zIndex = py;
        // his lantern: where the light comes from
        const R = lanternR();
        const flick = 1 + Math.sin(t * 17) * 0.02 + Math.sin(t * 7.3) * 0.03;
        const lx = px + (dir === 'left' ? -6 : dir === 'right' ? 6 : dir === 'up' ? -6 : 6);
        const ly = py - 7;
        lantern.transform.x = lx - camX;
        lantern.transform.y = ly - camY;
        lantern.radius = playing ? R * flick : 0;
        lantern.intensity = raised && oil > 0 ? 1.35 : 1.15;
        glowParts.lanternGlow.visible = playing;
        glowParts.lanternGlow.transform.x = lx - camX;
        glowParts.lanternGlow.transform.y = ly - camY;
        const gk = (oil > 0 ? 0.22 : 0.12) * flick * (raised ? 1.4 : 1);
        glowParts.lanternGlow.transform.scaleX = glowParts.lanternGlow.transform.scaleY = gk;
        tint(glowParts.lanternGlow, '#ffcf7a', 0.9);
        // lamps
        for (const l of lamps) {
            l.k += ((l.lit ? 1 : 0) - l.k) * Math.min(1, dt * 4);
            const on = l.k > 0.02;
            const vis = onScreen(l.x, l.y, 100);
            l.light.transform.x = l.x - camX;
            l.light.transform.y = l.y - 26 - camY;
            l.light.radius = on && vis ? LAMP_R * l.k * (1 + Math.sin(t * 9 + l.x) * 0.015) : 0;
            l.flame.visible = l.halo.visible = on && vis;
            l.flame.transform.x = l.halo.transform.x = l.x - camX;
            l.flame.transform.y = l.halo.transform.y = l.y - 29 - camY;
            tint(l.halo, '#ffd890', 0.55 * l.k);
            tint(l.flame, '#ffffff', l.k);
        }
        // ghosts: only the lantern and the lamps show them, the ones at peace glow a little
        ghosts.forEach((g, i) => {
            const here = playing && ghostHere(i) && onScreen(g.x, g.y);
            g.s.visible = g.glow.visible = here;
            if (!here) return;
            const d = Math.hypot(g.x - lx, g.y - 10 - ly);
            let a = clamp(1.3 - d / (R * 0.95), 0, 1);
            for (const l of lamps) if (l.k > 0.05) a = Math.max(a, clamp(1.2 - Math.hypot(l.x - g.x, l.y - 20 - g.y) / (LAMP_R * l.k), 0, 1));
            a = Math.max(a, delivered[i] ? 0.45 : 0.1);
            if (state === 'dawn') a = Math.max(a, clamp(stateTime / 2, 0, 1));
            g.a += (a - g.a) * Math.min(1, dt * 6);
            const bob = Math.sin(t * 2 + g.phase) * 2;
            const rise = state === 'dawn' || state === 'ending' ? Math.max(0, stateTime - 3) * 0 : 0;
            g.s.texture = tex.ghosts[i]![Math.floor(t * 5 + g.phase) % 4]!;
            g.s.transform.x = Math.round(g.x - camX);
            g.s.transform.y = Math.round(g.y - camY + bob - 2 - rise);
            g.s.transform.scaleX = px < g.x - 4 ? -1 : 1;
            g.s.zIndex = g.y;
            tint(g.s, '#ffffff', g.a * 0.92);
            g.glow.transform.x = g.s.transform.x;
            g.glow.transform.y = g.s.transform.y - 11;
            tint(g.glow, delivered[i] ? '#ffe8a0' : C.glow, g.a * 0.35);
        });
        // fog along the closed parts
        glowParts.fogs.forEach((s) => (s.visible = false));
        if (playing || state === 'intro')
            fogs.forEach((f) => {
                if (!onScreen(f.x, f.y, 40)) return;
                f.s.visible = true;
                f.s.transform.x = Math.round(f.x - camX + Math.sin(t * 0.6 + f.phase) * 6);
                f.s.transform.y = Math.round(f.y - camY + Math.cos(t * 0.4 + f.phase) * 3);
                tint(f.s, C.mist, 0.8 + Math.sin(t + f.phase) * 0.15);
            });
        // the moon on the lake
        for (const s of sparkles) {
            const k = Math.sin(t * 1.7 + s.phase);
            s.s.visible = k > 0.6 && onScreen(s.x, s.y, 4);
            s.s.transform.x = Math.round(s.x - camX);
            s.s.transform.y = Math.round(s.y - camY);
            s.s.transform.scaleX = k > 0.85 ? 1.5 : 1;
            s.s.transform.scaleY = 0.5;
            tint(s.s, '#c8e0ff', (k - 0.6) * 2);
        }
    };

    const hideOverlay = () => {
        for (const l of ui.lines) l.text = '';
        ui.title.text = ui.titleShadow.text = ui.titleSub.text = '';
        ui.titleGhost.visible = false;
        ui.small.text = '';
        ui.prompt.text = '';
        ui.talkBox.visible = ui.talkEdge.visible = ui.face.visible = false;
        ui.talkName.text = ui.talkText.text = '';
    };

    const renderHud = (dt: number) => {
        const showHud = !paused && (state === 'play' || state === 'talk' || (state === 'faint' && stateTime < 1));
        ui.hudBack.visible = showHud;
        ui.candles.forEach((c, i) => {
            c.visible = showHud;
            c.texture = tex.candle[i < velas ? 1 : 0]!;
        });
        ui.oilLabel.visible = ui.oilBack.visible = ui.oilBar.visible = showHud;
        ui.oilBar.transform.scaleX = (oil / 100) * 25;
        tint(ui.oilBar, oil < 20 ? (Math.floor(t * 4) % 2 ? '#ff5a4a' : '#ffcf7a') : '#ffcf7a');
        // the envelopes still in the bag; they beat faster as their ghost gets nearer
        const list = tonight();
        ui.envelopes.forEach((e, k) => {
            const item = list[k];
            e.visible = showHud && !!item;
            if (!item) return;
            e.texture = item.i === 9 ? tex.telegram : tex.envelope;
            const done = delivered[item.i];
            const g = ghosts[item.i]!;
            const d = Math.hypot(g.x - px, g.y - py);
            const beat = done ? 0 : Math.max(0, Math.sin(t * (2 + 10 * clamp(1 - d / 400, 0, 1)))) * clamp(1 - d / 500, 0, 1);
            e.transform.scaleX = e.transform.scaleY = 1 + beat * 0.25;
            tint(e, '#ffffff', done ? 0.25 : 1);
        });
        ui.where.visible = showHud;
        ui.where.text = 'Noche ' + (night + 1);
        // what A does here
        const n = state === 'play' ? nearby() : null;
        const a = MOBILE ? 'A' : 'Espacio';
        ui.hint.text =
            !showHud || state !== 'play' ? ''
            : n?.kind === 'ghost' ? a + ': hablar con ' + LETTERS[n.i]!.name
            : n?.kind === 'post' ? a + (complete ? ': entrar a correos' : ': hablar con Don Cipriano')
            : n?.kind === 'lamp' ? a + ': encender el farol'
            : stateTime < 6 && night === 0 && deliveredTonight === 0 ? (MOBILE ? 'B: alzar la lámpara (espanta sombras)' : 'Shift: alzar la lámpara (espanta sombras)')
            : '';
        const hw = ui.hint.text ? measureText(ui.hint.text, { font: 'nacatamalon:thin' }).width + 10 : 0;
        ui.hintBack.visible = !!ui.hint.text;
        ui.hintBack.transform.x = W / 2 - hw / 2;
        ui.hintBack.transform.y = H - 14;
        ui.hintBack.transform.scaleX = hw / 2;
        ui.hintBack.transform.scaleY = 6;
        // an arrow at the edge pointing home once every letter is out
        const home = complete && state === 'play';
        const hx = POST_DOOR.x * T - camX;
        const hy = POST_DOOR.y * T - 10 - camY;
        const off = hx < 8 || hx > W - 8 || hy < 16 || hy > H - 16;
        ui.arrow.visible = home && off && Math.floor(t * 3) % 3 !== 0;
        if (ui.arrow.visible) {
            const ang = Math.atan2(hy - H / 2, hx - W / 2);
            const k = Math.min((W / 2 - 12) / Math.abs(Math.cos(ang) || 1e-6), (H / 2 - 20) / Math.abs(Math.sin(ang) || 1e-6));
            ui.arrow.transform.x = W / 2 + Math.cos(ang) * k;
            ui.arrow.transform.y = H / 2 + Math.sin(ang) * k;
            ui.arrow.transform.rotation = ang;
        }
        // banner
        bannerT -= dt;
        const showB = bannerT > 0 && (state === 'play');
        ui.banner.visible = ui.bannerShadow.visible = ui.sub.visible = showB;
        const ba = clamp(bannerT, 0, 1);
        tint(ui.banner, C.lamp, ba);
        tint(ui.bannerShadow, C.ink, ba);
        tint(ui.sub, '#e8e8ff', ba);
    };

    const renderTalk = () => {
        const p = pages[page]!;
        const boxH = 66;
        const boxY = H - boxH - 6;
        ui.talkBox.visible = ui.talkEdge.visible = true;
        ui.talkBox.transform.x = ui.talkEdge.transform.x = 8;
        ui.talkBox.transform.y = boxY;
        ui.talkBox.transform.scaleY = boxH / 2;
        ui.talkEdge.transform.y = boxY;
        const who = p.who;
        const hasFace = who !== null;
        ui.face.visible = hasFace;
        let name = '';
        if (typeof who === 'number') {
            ui.face.texture = tex.ghosts[who]![Math.floor(t * 5) % 4]!;
            name = LETTERS[who]!.name;
        } else if (who === 'cip') {
            ui.face.texture = tex.cip[Math.floor(t * 5) % 4]!;
            name = 'Don Cipriano';
        } else if (who === 'alcalde') {
            ui.face.texture = tex.ghosts[9]![Math.floor(t * 5) % 4]!;
            name = 'El señor Alcalde';
        } else if (who === 'rosa') {
            ui.face.texture = tex.ghosts[6]![Math.floor(t * 5) % 4]!;
            name = 'Rosa';
        }
        ui.face.transform.x = 34;
        ui.face.transform.y = boxY + boxH - 4 + Math.sin(t * 2) * 1.5;
        const left = hasFace ? 64 : 18;
        ui.talkName.text = name;
        ui.talkName.transform.x = left;
        ui.talkName.transform.y = boxY + 6;
        const maxW = W - left - 18;
        const shown = measureText(p.text, { maxWidth: maxW }).lines.join('\n');
        ui.talkText.text = shown.slice(0, Math.floor(typed));
        ui.talkText.transform.x = left;
        ui.talkText.transform.y = boxY + (name ? 20 : 10);
        const blink = Math.floor(t * 2) % 2 === 0;
        ui.prompt.transform.y = boxY - 12;
        ui.prompt.text = typed >= p.text.length && blink ? (MOBILE ? 'A: seguir' + (state === 'story' ? '   ·   START: saltar' : '') : 'Espacio: seguir' + (state === 'story' ? '   ·   P: saltar' : '')) : '';
    };

    const renderOverlay = () => {
        hideOverlay();
        const blink = Math.floor(t * 2) % 2 === 0;
        let cover = 0;
        if (state === 'title' || state === 'diary') cover = 0.45;
        else if (state === 'story') cover = 0.7;
        else if (state === 'intro') cover = 0.6;
        else if (state === 'faint') cover = clamp(stateTime / 1.2, 0, 1);
        else if (state === 'dawn') cover = 0;
        else if (state === 'ending') cover = clamp((stateTime - 0) / 2, 0, 0.35);
        if (paused) cover = 0.7;
        ui.cover.visible = cover > 0;
        tint(ui.cover, state === 'faint' ? '#000000' : '#06040e', cover);
        ui.prompt.transform.y = H - 12;

        if (paused) {
            const L = ui.lines;
            if (pausePage === 'cartas') {
                L[0]!.text = 'Las cartas de esta noche';
                L[0]!.transform.y = 10;
                tint(L[0]!, C.lamp);
                tonight().forEach(({ l, i }, k) => {
                    const a = L[1 + k * 2]!;
                    const b = L[2 + k * 2]!;
                    a.text = (delivered[i] ? '· ' : '▶ ') + l.name + (delivered[i] ? '   (entregada)' : '');
                    a.transform.y = 36 + k * 40;
                    tint(a, delivered[i] ? '#8a88a8' : '#ffffff');
                    b.text = l.clue;
                    b.transform.y = 50 + k * 40;
                    tint(b, delivered[i] ? '#6a6888' : '#c8c0ff');
                });
                ui.prompt.text = MOBILE ? 'A o B: volver' : 'Espacio o Shift: volver';
                return;
            }
            if (pausePage === 'diario') {
                renderDiary(true);
                return;
            }
            const opts = ['Seguir', 'Ver las cartas', 'Diario de pistas', 'Empezar la noche de nuevo', 'Salir al menú del juego'];
            ui.title.text = ui.titleShadow.text = 'PAUSA';
            ui.title.transform.y = H / 2 - 82;
            ui.titleShadow.transform.y = ui.title.transform.y + 2;
            opts.forEach((o, i) => {
                const l = L[7 + i]!;
                l.text = (i === pauseSel ? '▶ ' : '   ') + o;
                l.transform.y = H / 2 - 40 + i * 16;
                tint(l, i === pauseSel ? C.lamp : '#d8d0f0');
            });
            ui.prompt.text = MOBILE ? 'START: seguir' : 'P: seguir';
            return;
        }
        if (state === 'title') {
            const y0 = H / 2 - 100;
            ui.titleGhost.visible = true;
            ui.titleGhost.texture = tex.cip[Math.floor(t * 5) % 4]!;
            ui.titleGhost.transform.x = 52 + Math.sin(t * 0.7) * 14;
            ui.titleGhost.transform.y = y0 + 48 + Math.sin(t * 2) * 4;
            tint(ui.titleGhost, '#ffffff', 0.5 + Math.sin(t * 1.3) * 0.2);
            ui.title.text = ui.titleShadow.text = 'CORREO';
            ui.title.transform.y = y0 + 34 + Math.sin(t * 1.5) * 1.5;
            ui.titleShadow.transform.y = ui.title.transform.y + 2;
            ui.titleSub.text = 'fantasma';
            ui.titleSub.transform.y = y0 + 60;
            ui.small.text = 'Medianoche en San Telmo del Lago. Reparte las cartas a los fantasmas y descubre qué pasó con el pueblo.';
            ui.small.transform.y = y0 + 84;
            const opts = [st.noches === 0 ? 'Historia' : 'Historia  ◀ Noche ' + (titleNight + 1) + ' ▶', 'Diario de pistas'];
            opts.forEach((o, i) => {
                const l = ui.lines[i]!;
                l.text = (i === titleSel ? '▶ ' : '   ') + o;
                l.transform.y = y0 + 118 + i * 16;
                tint(l, i === titleSel ? C.lamp : '#d8d0f0');
            });
            const l2 = ui.lines[2]!;
            l2.text = 'Cartas: ' + st.cartas + '/9   ·   Noches: ' + st.noches + '/4' + (st.noches >= 4 ? '   ·   ¡Resuelto!' : '');
            l2.transform.y = y0 + 156;
            tint(l2, '#a8b8e8');
            ui.prompt.text = MOBILE ? 'A: elegir   ·   B: volver al menú' : 'Espacio: elegir   ·   Shift: volver al menú';
            return;
        }
        if (state === 'diary') {
            renderDiary(false);
            return;
        }
        if (state === 'story' || state === 'talk' || state === 'ending') {
            renderTalk();
            return;
        }
        if (state === 'intro') {
            ui.title.text = ui.titleShadow.text = 'Noche ' + (night + 1);
            ui.title.transform.y = 16;
            ui.titleShadow.transform.y = 18;
            ui.titleSub.text = night === 3 ? 'El telegrama' : DISTRICT_NAMES[unlocked()]!;
            ui.titleSub.transform.y = 44;
            const L = ui.lines;
            L[0]!.text = night === 3 ? 'Una sola carta en la bolsa:' : 'En la bolsa esta noche:';
            L[0]!.transform.y = 70;
            tint(L[0]!, '#c8c0ff');
            tonight().forEach(({ l }, k) => {
                const a = L[1 + k * 2]!;
                const b = L[2 + k * 2]!;
                a.text = l.name;
                a.transform.y = 90 + k * 34;
                tint(a, night === 3 ? '#ff8a7a' : '#ffffff');
                b.text = l.clue;
                b.transform.y = 103 + k * 34;
                tint(b, '#b8b0e8');
            });
            ui.prompt.text = blink ? (MOBILE ? 'A: ¡a repartir!' : 'Espacio: ¡a repartir!') : '';
            return;
        }
        if (state === 'faint') {
            if (stateTime > 1) {
                ui.titleSub.text = 'Te desmayaste...';
                ui.titleSub.transform.y = H / 2 - 24;
                ui.small.text = 'Don Cipriano te llevó de vuelta a correos. Las cartas que ya entregaste siguen entregadas.';
                ui.small.transform.y = H / 2 + 6;
                ui.prompt.text = stateTime > 2 && blink ? (MOBILE ? 'A: seguir' : 'Espacio: seguir') : '';
            }
        }
    };
    const renderDiary = (inPause: boolean) => {
        const L = ui.lines;
        L[0]!.text = 'Diario de pistas';
        L[0]!.transform.y = 8;
        tint(L[0]!, C.lamp);
        const known = LETTERS.map((l, i) => ({ l, i })).filter(({ l, i }) => l.diary && (inPause ? delivered[i] : l.night < st.noches));
        if (!known.length) {
            L[1]!.text = 'Todavía no hay pistas.';
            L[1]!.transform.y = 40;
            tint(L[1]!, '#a8a0c8');
        }
        // one line each, short, in the thin font
        const text = known.map(({ l }) => '· ' + l.diary).join('\n') + (!inPause && st.noches >= 4 ? '\n\n¡Misterio resuelto! El telegrama llegó.' : '');
        ui.small.text = text;
        ui.small.transform.y = 28;
        ui.prompt.text = MOBILE ? 'A o B: volver' : 'Espacio o Shift: volver';
    };

    // for tests: what the game is doing
    (window as unknown as { __correo?: object }).__correo = {
        estado: () => state,
        tiempo: () => stateTime,
        noche: () => night,
        entregadas: () => delivered.filter(Boolean).length,
        aceite: () => oil,
        velas: () => velas,
        pos: () => ({ x: px, y: py }),
        completa: () => complete,
        desmayar: () => {
            velas = 0;
            faint();
        },
    };

    if (START_NIGHT >= 0) beginStory(START_NIGHT);

    // ---------- the update ----------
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
            if (pausePage !== 'menu') {
                if (fire || back || pause || tap) {
                    pausePage = 'menu';
                    sfx('blip');
                }
            } else {
                if (pressed('up')) {
                    pauseSel = (pauseSel + 4) % 5;
                    sfx('blip');
                }
                if (pressed('down')) {
                    pauseSel = (pauseSel + 1) % 5;
                    sfx('blip');
                }
                if (pause || back || (fire && pauseSel === 0)) {
                    paused = false;
                    music.fade(1, 0.3);
                } else if (fire && pauseSel === 1) {
                    pausePage = 'cartas';
                    sfx('blip');
                } else if (fire && pauseSel === 2) {
                    pausePage = 'diario';
                    sfx('blip');
                } else if (fire && pauseSel === 3) startNight();
                else if (fire && pauseSel === 4) toTitle();
            }
            updateShadows(0, false);
            render(0);
            renderHud(0);
            renderOverlay();
            return;
        }

        if (state === 'title') {
            if (pressed('up') || pressed('down')) {
                titleSel = 1 - titleSel;
                sfx('blip');
            }
            if (titleSel === 0 && st.noches > 0) {
                const max = Math.min(3, st.noches);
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
            if (fire || pause || (tap && stateTime > 0.3)) {
                sfx('go');
                if (titleSel === 0) beginStory(st.noches === 0 ? 0 : titleNight);
                else {
                    state = 'diary';
                    stateTime = 0;
                }
            }
        } else if (state === 'diary') {
            if (fire || back || pause || tap) {
                state = 'title';
                stateTime = 0;
                sfx('blip');
            }
        } else if (state === 'story' || state === 'talk' || state === 'ending') {
            if (state === 'ending') {
                // the sun keeps coming up behind the last words
                dawnT += dt;
                const k = clamp(dawnT / 7, 0, 1);
                ambient.color = { r: NIGHT_SKY.r + (DAWN_SKY.r - NIGHT_SKY.r) * k, g: NIGHT_SKY.g + (DAWN_SKY.g - NIGHT_SKY.g) * k, b: NIGHT_SKY.b + (DAWN_SKY.b - NIGHT_SKY.b) * k, a: 1 };
                ambient.intensity = 0.22 + k * 0.78;
            }
            const p = pages[page]!;
            typed = Math.min(p.text.length, typed + dt * 45);
            const go = fire || tap || (back && state !== 'talk') || (AUTO && typed >= p.text.length && stateTime > 0.4);
            if (pause && state === 'story') afterPages();
            else if (go) {
                if (typed < p.text.length) typed = p.text.length;
                else if (page < pages.length - 1) {
                    page++;
                    typed = 0;
                    stateTime = 0;
                    sfx('blip');
                } else afterPages();
            }
            if (state === 'talk') {
                // the world keeps still while they talk
                updateShadows(0, false);
            }
        } else if (state === 'intro') {
            if ((fire || pause || tap || (AUTO && stateTime > 0.5)) && stateTime > 0.3) startNight();
            else if (back) toTitle();
        } else if (state === 'play') {
            if (pause) {
                paused = true;
                pauseSel = 0;
                pausePage = 'menu';
                music.fade(0.3, 0.3);
            } else updatePlay(dt, fire);
            if (state === 'play') updateShadows(dt, true);
        } else if (state === 'faint') {
            updateShadows(0, false);
            if (stateTime > 2 && (fire || tap || pause || AUTO)) {
                px = POST_DOOR.x * T;
                py = POST_DOOR.y * T;
                velas = 3;
                oil = 100;
                hurtT = 2;
                resetShadows();
                state = 'play';
                stateTime = 0;
                music.fade(1, 0.5);
            }
        } else if (state === 'dawn') {
            // the telegram is delivered: the shadows go, the sky turns, the bells ring
            oil = 100;
            dawnT = stateTime;
            const k = clamp(dawnT / 7, 0, 1);
            ambient.color = { r: NIGHT_SKY.r + (DAWN_SKY.r - NIGHT_SKY.r) * k, g: NIGHT_SKY.g + (DAWN_SKY.g - NIGHT_SKY.g) * k, b: NIGHT_SKY.b + (DAWN_SKY.b - NIGHT_SKY.b) * k, a: 1 };
            ambient.intensity = 0.22 + k * 0.78;
            if (stateTime > 0.8 && stateTime - dt <= 0.8) sfx('bell');
            if (stateTime > 3.5 && stateTime - dt <= 3.5) sfx('bell');
            if (stateTime > 2) {
                correoStore.set((s) => {
                    s.noches = 4;
                    s.cartas = 9;
                });
                showPages(ENDING, toTitle, 'ending');
            }
        }

        if (state === 'dawn' || state === 'ending') {
            // the shadows melt away in the morning
            for (const s of shadows) s.a = Math.max(0, s.a - dt * 0.7);
            updateShadows(0, false);
        }
        render(dt);
        renderHud(dt);
        renderOverlay();
    });
    return createScene();
};
