import { createGameStore, localStorageAdapter } from 'nacatamalon';

/** Brújula del Corsario's saves, in a store of its own so the other games' saves are untouched. */
export const brujulaStore = createGameStore({
    key: 'nacatamalon-brujula',
    state: {
        /** Best score in the story. */
        record: 0,
        /** Islands of the story done, 0 to 5. */
        etapas: 0,
        /** Most rounds in one go of the open sea ("Mar libre"). */
        libre: 0,
        /** How the boat is steered on a phone: turning round with the compass, or the d-pad. */
        modo: 'brujula' as 'brujula' | 'cruceta',
        /** Up on the map: where the player faced when the game began, or the real north. */
        norte: 'mirada' as 'mirada' | 'real',
    },
    persist: { adapter: localStorageAdapter() },
});
