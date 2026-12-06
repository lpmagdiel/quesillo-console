import { POST_EFFECTS, crt, usePostProcess } from 'nacatamalon/effects';
import { useCamera2d } from 'nacatamalon';
import { memoryStore } from '../store';
import { MOBILE, SX, SY } from '../layout';

/** A soft CRT look, as the consoles were seen. Toggled with C on the title screen. */
export const useScreenLook = () => {
    if (memoryStore.state.crt) {
        usePostProcess(crt({ ...POST_EFFECTS.CRT_PRESETS.consumer, noise: 0, curvature: 0.02 }));
    }
};

/** For a scene drawn in screen pixels: on a phone, moves it into the console's screen. */
export const useScreenOffset = (pad = 0) => {
    if (MOBILE) useCamera2d({ transform: { x: -SX, y: -SY - pad } });
};
