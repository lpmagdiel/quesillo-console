import { createGameStore, localStorageAdapter } from 'nacatamalon';

/**
 * Sopla el Barrilete's records, in a store of its own (not arcadeStore) so it can be added or
 * changed without touching the other games' saves.
 */
export const soploStore = createGameStore({
    key: 'nacatamalon-soplo',
    state: {
        /** Best score of a whole story. */
        record: 0,
        /** Afternoons of the story done, 0 to 4. */
        tardes: 0,
        /** Farthest flight in the free flight, in metres. */
        libre: 0,
        /** Stars won in each afternoon (best of each). */
        estrellas: [0, 0, 0, 0],
        /** Whether to blow into the microphone (or only hold A). */
        usarMic: true,
        /** The microphone's sensitivity, 0 low to 2 high. */
        sens: 1,
    },
    persist: { adapter: localStorageAdapter() },
});
