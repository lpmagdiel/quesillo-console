import { useActions } from 'nacatamalon';
import { joystick } from '../layout';

export type TDir = 'left' | 'right' | 'up' | 'down';
const DIRS: TDir[] = ['left', 'right', 'up', 'down'];

/**
 * Directions for the grid games: the d-pad, the keys and the virtual stick read as four buttons.
 * The stick only ever gives one axis (the stronger one), so a slightly crooked thumb never
 * presses two directions. Call `poll` at the top of every update.
 */
export const useArcadeInput = () => {
    const actions = useActions();
    const held: Record<TDir, boolean> = { left: false, right: false, up: false, down: false };
    const prev: Record<TDir, boolean> = { ...held };
    const wait: Record<TDir, number> = { left: 0, right: 0, up: 0, down: 0 };
    let last: TDir | null = null;

    const input = {
        poll() {
            for (const d of DIRS) prev[d] = held[d];
            let jx = 0;
            let jy = 0;
            if (joystick.active && Math.hypot(joystick.x, joystick.y) > 0.4) {
                if (Math.abs(joystick.x) > Math.abs(joystick.y)) jx = Math.sign(joystick.x);
                else jy = Math.sign(joystick.y);
            }
            held.left = actions.isDown('left') || jx < 0;
            held.right = actions.isDown('right') || jx > 0;
            held.up = actions.isDown('up') || jy < 0;
            held.down = actions.isDown('down') || jy > 0;
            for (const d of DIRS) if (held[d] && !prev[d]) last = d;
        },
        held: (d: TDir) => held[d],
        pressed: (d: TDir) => held[d] && !prev[d],
        /** True when first pressed, then again and again while it is held. */
        repeat(d: TDir, delta: number, first = 0.17, every = 0.05) {
            if (!held[d]) return false;
            if (!prev[d]) {
                wait[d] = first;
                return true;
            }
            wait[d] -= delta;
            if (wait[d] <= 0) {
                wait[d] += every;
                return true;
            }
            return false;
        },
        /** The one direction to move in: the last one pressed that is still held. */
        dir(): TDir | null {
            if (last && held[last]) return last;
            return DIRS.find((d) => held[d]) ?? null;
        },
    };
    return input;
};
