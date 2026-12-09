// Desktop: just the screen. Phone: the screen inside a handheld console drawn by the engine,
// with a d-pad and buttons under it. ?movil / ?escritorio in the address force one or the other.
import type { TActionMap } from 'nacatamalon';
import { LANDSCAPE, MOBILE, SCREEN_H, SCREEN_W } from './screen';

export { LANDSCAPE, MOBILE };

/**
 * On its side (PSP style) the canvas is a fixed shape chosen from the phone's when the page
 * loads: 288 rows, and as wide as the phone allows, so the wings each side of the screen hold the
 * controls.
 */
const WIDE_W = Math.round(Math.min(740, Math.max(620, (288 * Math.max(innerWidth, innerHeight)) / Math.max(1, Math.min(innerWidth, innerHeight)))) / 2) * 2;

/** Where the game's screen sits on the canvas. */
export const SX = LANDSCAPE ? (WIDE_W - SCREEN_W) / 2 : MOBILE ? 18 : 0;
export const SY = LANDSCAPE ? 36 : MOBILE ? 30 : 0;
export const CANVAS_W = LANDSCAPE ? WIDE_W : MOBILE ? 420 : SCREEN_W;
/** On an upright phone the height follows the phone's own shape (keep: 'width'), so the console fills it. */
export const CANVAS_H = LANDSCAPE ? 288 : MOBILE ? 760 : SCREEN_H;
export const CANVAS_MIN_H = 640;
export const CANVAS_MAX_H = 1100;

const keys = (...names: string[]) => names.map((key) => ({ type: 'key' as const, key }));

export const ACTIONS: TActionMap = [
    { name: 'left', bindings: [...keys('ArrowLeft', 'a', 'A'), { type: 'button', button: 'left' }, { type: 'axis', axis: 'leftX', dir: -1 }] },
    { name: 'right', bindings: [...keys('ArrowRight', 'd', 'D'), { type: 'button', button: 'right' }, { type: 'axis', axis: 'leftX', dir: 1 }] },
    { name: 'up', bindings: [...keys('ArrowUp', 'w', 'W'), { type: 'button', button: 'up' }, { type: 'axis', axis: 'leftY', dir: -1 }] },
    { name: 'down', bindings: [...keys('ArrowDown', 's', 'S'), { type: 'button', button: 'down' }, { type: 'axis', axis: 'leftY', dir: 1 }] },
    { name: 'fire', bindings: [...keys('Space', ' ', 'j', 'k'), { type: 'button', button: 'a' }] },
    { name: 'dash', bindings: [...keys('Shift', 'l'), { type: 'button', button: 'b' }] },
    { name: 'pause', bindings: [...keys('p', 'Escape', 'Enter'), { type: 'button', button: 'start' }] },
    { name: 'music', bindings: [...keys('m', 'M'), { type: 'button', button: 'back' }] },
    /** The console's "girar" button: upright or on its side. Touch only. */
    { name: 'girar', bindings: [] },
];

/** The phone's virtual stick, written by the console and read by the level: -1 to 1 each way. */
export const joystick = { x: 0, y: 0, active: false };

/** The round controls the console draws (x, y, radius), so a game can tell a finger on them from one aiming. */
export const controles: Array<{ x: number; y: number; r: number }> = [];
export const sobreControl = (x: number, y: number) => controles.some((c) => Math.hypot(x - c.x, y - c.y) < c.r);
