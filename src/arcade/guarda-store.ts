import { createGameStore, localStorageAdapter } from 'nacatamalon';

/** Vuelo del Guardabarranco's records, in a store of its own so no other game's save is touched. */
export const guardaStore = createGameStore({
    key: 'nacatamalon-guardabarranco',
    state: {
        /** Best score in Clásico. */
        record: 0,
        /** Best medal of each stretch of the Ruta al Nido: 0 none, 1 bronce, 2 plata, 3 oro. */
        medallas: [0, 0, 0, 0, 0, 0, 0, 0] as number[],
        /** Stretches open (the first is always open). */
        abiertos: 1,
        /** Chepito reached the nest at least once. */
        nido: 0,
        /** Duels played. */
        duelos: 0,
        /** Tries, every mode together. */
        intentos: 0,
        /** The story was seen once: later it can be skipped. */
        historia: 0,
    },
    persist: { adapter: localStorageAdapter() },
});
