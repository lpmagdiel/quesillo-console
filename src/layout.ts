// Desktop: just the screen. Phone: the screen inside a handheld console drawn by the engine,
// with a d-pad and buttons under it. ?movil / ?escritorio in the address force one or the other.
import type { TActionMap } from 'nacatamalon';
import { MOBILE, SCREEN_H, SCREEN_W } from './screen';

export { MOBILE };

/** Where the game's screen sits on the canvas. */
export const SX = MOBILE ? 18 : 0;
export const SY = MOBILE ? 30 : 0;
export const CANVAS_W = MOBILE ? 420 : SCREEN_W;
/** On a phone the height follows the phone's own shape (keep: 'width'), so the console fills it. */
export const CANVAS_H = MOBILE ? 760 : SCREEN_H;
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
];

/** The phone's virtual stick, written by the console and read by the level: -1 to 1 each way. */
export const joystick = { x: 0, y: 0, active: false };
