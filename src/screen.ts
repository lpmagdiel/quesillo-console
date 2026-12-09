// The game's screen. On a phone (touch screen) it is taller, 3:2, to use the upright screen;
// ?movil / ?escritorio in the address force one or the other.
const query = new URLSearchParams(location.search);
export const MOBILE = query.has('movil') || (!query.has('escritorio') && matchMedia('(pointer: coarse)').matches);

/** Games that only play with the phone on its side, like a PSP: two thumbs, one each side. */
export const JUEGOS_HORIZONTALES = ['salceniza'];
/**
 * The console laid out on its side: a phone held sideways that opened one of those games. The
 * whole page is built for one shape, so turning the phone loads it again (see orientacion.ts).
 */
export const LANDSCAPE = MOBILE && JUEGOS_HORIZONTALES.includes(query.get('juego') ?? '') && innerWidth > innerHeight;

export const SCREEN_W = 384;
export const SCREEN_H = MOBILE && !LANDSCAPE ? 256 : 216;
/** Menus are laid out for 216 rows; on the taller screen they sit in the middle. */
export const MENU_PAD = (SCREEN_H - 216) / 2;
