// The games are "cartuchos": each one's code is a separate file that is only downloaded when the
// player picks it in the menu, so the console opens with just the menu and the casing.
//
// To add a game:
//   1. Make src/cartuchos/<id>.ts that exports the game's scenes (see src/cartuchos/mitosis.ts).
//   2. Add it to CARTUCHOS below with the names of those scenes and the import() of that file.
//   3. In the menu, open it with abrirJuego(scene, '<FirstScene>', { nombre, color }).
// Don't import the game's scenes anywhere else that is loaded at start (main.ts, the menu), or
// they end up in the first download again. Art the menu needs for its icon is fine to import.
import type { TSceneFn, TSceneHandle } from 'nacatamalon';
import { descargar } from './descarga';
import { marcarJuego } from './orientacion';
import { contarJuego } from './estadisticas';

type TCartucho = {
    /** The scenes the file exports, by the names scene.change() uses. */
    escenas: readonly string[];
    cargar: () => Promise<Record<string, unknown>>;
};

export const CARTUCHOS = {
    linfocito: { escenas: ['Title', 'Level', 'GameOver', 'Hud'], cargar: () => import('./cartuchos/linfocito') },
    mitosis: { escenas: ['Mitosis'], cargar: () => import('./cartuchos/mitosis') },
    tanquetas: { escenas: ['Tanquetas'], cargar: () => import('./cartuchos/tanquetas') },
    robanavidad: { escenas: ['Robanavidad'], cargar: () => import('./cartuchos/robanavidad') },
    volcanazo: { escenas: ['Volcanazo'], cargar: () => import('./cartuchos/volcanazo') },
    carreta: { escenas: ['Carreta'], cargar: () => import('./cartuchos/carreta') },
    comando: { escenas: ['Comando'], cargar: () => import('./cartuchos/comando') },
    alvuelo: { escenas: ['AlVuelo'], cargar: () => import('./cartuchos/alvuelo') },
    salceniza: { escenas: ['SalCeniza'], cargar: () => import('./cartuchos/salceniza') },
    chocoyos: { escenas: ['Chocoyos'], cargar: () => import('./cartuchos/chocoyos') },
    raya: { escenas: ['Raya'], cargar: () => import('./cartuchos/raya') },
    toro: { escenas: ['Toro'], cargar: () => import('./cartuchos/toro') },
    fritanga: { escenas: ['Fritanga'], cargar: () => import('./cartuchos/fritanga') },
    ascensor: { escenas: ['Ascensor'], cargar: () => import('./cartuchos/ascensor') },
    correo: { escenas: ['Correo'], cargar: () => import('./cartuchos/correo') },
    eco: { escenas: ['Eco'], cargar: () => import('./cartuchos/eco') },
    cadejo: { escenas: ['Cadejo'], cargar: () => import('./cartuchos/cadejo') },
    bloques: { escenas: ['Bloques'], cargar: () => import('./cartuchos/bloques') },
    soplo: { escenas: ['Soplo'], cargar: () => import('./cartuchos/soplo') },
    lava: { escenas: ['Lava'], cargar: () => import('./cartuchos/lava') },
    chicha: { escenas: ['Chicha'], cargar: () => import('./cartuchos/chicha') },
    brujula: { escenas: ['Brujula'], cargar: () => import('./cartuchos/brujula') },
    tuani: { escenas: ['Tuani'], cargar: () => import('./cartuchos/tuani') },
    disco: { escenas: ['Disco'], cargar: () => import('./cartuchos/disco') },
    guardabarranco: { escenas: ['Guardabarranco'], cargar: () => import('./cartuchos/guardabarranco') },
} satisfies Record<string, TCartucho>;

export type TCartuchoId = keyof typeof CARTUCHOS;

const ids = Object.keys(CARTUCHOS) as TCartuchoId[];

/** Which cartucho has this scene. */
export const cartuchoDe = (escena: string) => ids.find((id) => (CARTUCHOS[id].escenas as readonly string[]).includes(escena));

/** The scenes that have arrived, by name. */
const llegadas: Record<string, TSceneFn> = {};

/**
 * Every game's scenes, for createGame, before any of them has been downloaded. Each one only
 * runs the real scene, which by then has arrived: nothing changes to it before that.
 */
export const escenasDeCartuchos = (): Record<string, TSceneFn> =>
    Object.fromEntries(
        ids.flatMap((id) =>
            CARTUCHOS[id].escenas.map((nombre) => {
                const escena: TSceneFn = (props) => {
                    const real = llegadas[nombre];
                    if (!real) throw new Error(`La escena ${nombre} se abrió antes de descargar su cartucho (${id})`);
                    return real(props);
                };
                return [nombre, escena];
            }),
        ),
    );

/** How far each cartucho's download has got, from 0 to 1. */
export const avance: Partial<Record<TCartuchoId, number>> = {};
const cargas: Partial<Record<TCartuchoId, Promise<void>>> = {};

/** Downloads a cartucho (once: asking again gives the same download). */
export const cargarCartucho = (id: TCartuchoId): Promise<void> =>
    (cargas[id] ??= (async () => {
        await descargar(['cartuchos/' + id], (p) => (avance[id] = Math.min(p, 0.99)));
        const mod = await CARTUCHOS[id].cargar();
        for (const nombre of CARTUCHOS[id].escenas) llegadas[nombre] = (mod as Record<string, unknown>)[nombre] as TSceneFn;
        avance[id] = 1;
    })().catch((error: unknown) => {
        // let a retry start over
        delete cargas[id];
        avance[id] = 0;
        throw error;
    }));

export const estaListo = (id: TCartuchoId) => avance[id] === 1 && !!llegadas[CARTUCHOS[id].escenas[0]!];

/** What the loading screen shows: the game's name and colour, from the menu. */
export type TPortada = { nombre?: string; color?: string };

/**
 * Starts a game's scene: straight away when its cartucho is here, or through the loading screen
 * (with its progress bar) while it downloads.
 */
export const abrirJuego = (scene: TSceneHandle, escena: string, portada: TPortada = {}, props?: Record<string, unknown>) => {
    const id = cartuchoDe(escena);
    marcarJuego(id ?? null);
    if (id) contarJuego(id);
    if (!id || estaListo(id)) scene.change(escena, props ? { props } : undefined);
    else scene.change('Cargando', { props: { id, escena, props, ...portada } });
};
