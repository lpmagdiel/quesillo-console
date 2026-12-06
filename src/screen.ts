// The game's screen. On a phone (touch screen) it is taller, 3:2, to use the upright screen;
// ?movil / ?escritorio in the address force one or the other.
const query = new URLSearchParams(location.search);
export const MOBILE = query.has('movil') || (!query.has('escritorio') && matchMedia('(pointer: coarse)').matches);

export const SCREEN_W = 384;
export const SCREEN_H = MOBILE ? 256 : 216;
/** Menus are laid out for 216 rows; on the taller screen they sit in the middle. */
export const MENU_PAD = (SCREEN_H - 216) / 2;
