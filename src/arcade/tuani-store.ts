import { createGameStore, localStorageAdapter } from 'nacatamalon';

/** Copa Tuani's records, in a store of its own so the other games' saves are never touched. */
export const tuaniStore = createGameStore({
    key: 'nacatamalon-tuani',
    state: {
        /** Cups won, by speed: 0 Tranquilo, 1 Rápido, 2 Tuani. */
        copas: [0, 0, 0] as number[],
        /** Races won, all together. */
        victorias: 0,
        /** Best lap of each track, in seconds (0: none yet), by track id. */
        vueltas: {} as Record<string, number>,
        /** The driver and speed last chosen. */
        piloto: 0,
        cc: 0,
        /** Has the cup's story been seen (it is skipped after). */
        historia: 0,
        /** The last quality level the device settled on (capped at 4, like the other 3D games). */
        cal: 3,
        /** 1 to show the frame times. */
        perf: 0,
    },
    persist: { adapter: localStorageAdapter() },
});
