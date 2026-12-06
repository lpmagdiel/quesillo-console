import { createPixelTexture } from 'nacatamalon/pixels';
import type { TTexture } from 'nacatamalon';
import { VIRUSES } from '../data';
import { drawBolt, drawRbc, drawRing, drawTCell } from './sprites';

/** Call from a scene body: textures are kept by key, so a scene that starts again reuses them. */
export const makeTextures = () => {
    const virus: Record<string, TTexture> = {};
    for (const v of VIRUSES) virus[v.id] = createPixelTexture(v.draw(), { key: 'virus-' + v.id });
    return {
        virus,
        tcell: createPixelTexture(drawTCell(false), { key: 'tcell' }),
        tcellBlink: createPixelTexture(drawTCell(true), { key: 'tcell-blink' }),
        bolt: createPixelTexture(drawBolt(), { key: 'bolt' }),
        rbc: createPixelTexture(drawRbc(), { key: 'rbc' }),
        ring: createPixelTexture(drawRing(), { key: 'ring' }),
    };
};
export type TTextures = ReturnType<typeof makeTextures>;
