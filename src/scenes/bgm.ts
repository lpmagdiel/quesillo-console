import { useActions, useSong, useUpdate } from 'nacatamalon';
import type { TSongDoc } from 'nacatamalon';
import { memoryStore } from '../store';

const VOLUME = 0.6;

/** Plays a scene's music and lets M switch it off or on anywhere (remembered between games). */
export const useBackgroundMusic = (doc: TSongDoc) => {
    const actions = useActions();
    const song = useSong(doc, { autoplay: true, fadeIn: 0.6, fadeOut: 0.8, volume: memoryStore.state.music ? VOLUME : 0 });
    useUpdate(() => {
        if (actions.justPressed('music')) {
            memoryStore.set((s) => {
                s.music = !s.music;
            });
            song.setVolume(memoryStore.state.music ? VOLUME : 0, 0.2);
        }
    });
    return {
        song,
        /** Fades it down, for a death or the end of a level. */
        fade: (to: number, seconds: number) => song.setVolume(memoryStore.state.music ? VOLUME * to : 0, seconds),
    };
};
