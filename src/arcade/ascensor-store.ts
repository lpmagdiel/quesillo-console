import { createGameStore, localStorageAdapter } from 'nacatamalon';

/**
 * El Último Ascensor's records, in a store of its own (not arcadeStore) so it can be added or
 * changed without touching the other games' saves.
 */
export const ascensorStore = createGameStore({
    key: 'nacatamalon-ascensor',
    state: {
        /** Highest floor cleared, 0 to 50. */
        record: 0,
        /** Last checkpoint floor cleared (10, 20, 30, 40), where "Continuar" starts from. */
        checkpoint: 0,
        /** Times the clock on the roof was wound (the story finished). */
        final: 0,
    },
    persist: { adapter: localStorageAdapter() },
});

// read the saved records as soon as the file loads (the menu shows them)
void ascensorStore.load();
