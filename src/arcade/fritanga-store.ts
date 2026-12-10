import { createGameStore, localStorageAdapter } from 'nacatamalon';

/**
 * Fritanga Express's records, in a store of its own (not arcadeStore) so it can be added or
 * changed without touching the other games' saves.
 */
export const fritangaStore = createGameStore({
    key: 'nacatamalon-fritanga',
    state: {
        /** Most córdobas made in one night of the story. */
        record: 0,
        /** Nights of the story done, 0 to 5. */
        noches: 0,
        /** Most córdobas made in the endless night. */
        libre: 0,
    },
    persist: { adapter: localStorageAdapter() },
});
