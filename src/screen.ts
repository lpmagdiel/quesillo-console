// The game's screen. On a phone (touch screen) it is taller, 3:2, to use the upright screen;
// ?movil / ?escritorio in the address force one or the other.
const query = new URLSearchParams(location.search);
export const MOBILE = query.has('movil') || (!query.has('escritorio') && matchMedia('(pointer: coarse)').matches);

/** Games that only play with the phone on its side, like a PSP: two thumbs, one each side. */
export const JUEGOS_HORIZONTALES = ['salceniza'];
/**
 * How the player wants the console held, chosen with its "girar" button: 'vertical', 'horizontal',
 * or 'auto' (upright, except the sideways-only games on a phone held sideways).
 */
export type TOrientacion = 'auto' | 'vertical' | 'horizontal';
export const ORIENTACION_KEY = 'quesillo-orientacion';
const leerOrientacion = (): TOrientacion => {
    try {
        const v = localStorage.getItem(ORIENTACION_KEY);
        return v === 'vertical' || v === 'horizontal' ? v : 'auto';
    } catch {
        return 'auto';
    }
};
export const ORIENTACION: TOrientacion = MOBILE ? leerOrientacion() : 'auto';
/** Sideways because a sideways-only game was opened on a phone held sideways (not by the player's choice). */
export const LANDSCAPE_AUTO = MOBILE && ORIENTACION === 'auto' && JUEGOS_HORIZONTALES.includes(query.get('juego') ?? '') && innerWidth > innerHeight;
/**
 * The console laid out on its side (PSP style). The whole page is built for one shape, so
 * changing it loads the page again (see orientacion.ts).
 */
export const LANDSCAPE = (MOBILE && ORIENTACION === 'horizontal') || LANDSCAPE_AUTO;

export const SCREEN_W = 384;
export const SCREEN_H = MOBILE && !LANDSCAPE ? 256 : 216;
/** Menus are laid out for 216 rows; on the taller screen they sit in the middle. */
export const MENU_PAD = (SCREEN_H - 216) / 2;
