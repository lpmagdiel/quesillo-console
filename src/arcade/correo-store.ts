import { createGameStore, localStorageAdapter } from 'nacatamalon';

/**
 * Correo Fantasma's progress, in a store of its own (not arcadeStore) so it can be added or
 * changed without touching the other games' saves.
 */
export const correoStore = createGameStore({
    key: 'nacatamalon-correo',
    state: {
        /** Nights of the story done, 0 to 4 (4: the mystery is solved). */
        noches: 0,
        /** Most letters delivered, 0 to 10. */
        cartas: 0,
    },
    persist: { adapter: localStorageAdapter() },
});
