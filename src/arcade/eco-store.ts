import { createGameStore, localStorageAdapter } from 'nacatamalon';

/**
 * Eco's records, in a store of its own (not arcadeStore) so it can be added or changed without
 * touching the other games' saves.
 */
export const ecoStore = createGameStore({
    key: 'nacatamalon-eco',
    state: {
        /** Best score in the story. */
        record: 0,
        /** Caves of the story done, 0 to 5. */
        cuevas: 0,
        /** Most caves cleared in one go of the endless cave. */
        sinFin: 0,
    },
    persist: { adapter: localStorageAdapter() },
});
