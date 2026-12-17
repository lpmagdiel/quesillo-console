import { createGameStore, localStorageAdapter } from 'nacatamalon';

/**
 * Agitá la Chicha's records and the player's shake, in a store of its own (not arcadeStore) so it
 * can be added or changed without touching the other games' saves.
 */
export const chichaStore = createGameStore({
    key: 'nacatamalon-chicha',
    state: {
        /** Best score of a whole tanda (song). */
        record: 0,
        /** Tandas of the story played through, 0 to 5. */
        tandas: 0,
        /** Stars (0..3) of each of the five tandas. */
        estrellas: [0, 0, 0, 0, 0] as number[],
        /** Most tandas lasted in the endless verbena. */
        sinFin: 0,
        /** Where a soft shake ends and a medium one begins, and a medium and a hard one (m/s²). */
        suave: 15,
        fuerte: 27,
        /** Whether the player has measured their own shake. */
        calibrado: false,
    },
    persist: { adapter: localStorageAdapter() },
});

// read the saved records as soon as the file loads (the menu shows them)
void chichaStore.load();
