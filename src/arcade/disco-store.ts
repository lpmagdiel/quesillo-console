import { createGameStore, localStorageAdapter } from 'nacatamalon';

/** Disco de Tortilla's records and last choices, in a store of its own so no other game's save is touched. */
export const discoStore = createGameStore({
    key: 'nacatamalon-disco',
    state: {
        /** Rivals beaten at least once, by index (Chepito, Doña Tere, Don Chema). */
        vencidos: [0, 0, 0] as number[],
        /** Matches won against the computer, all together. */
        victorias: 0,
        /** Matches played, against anyone. */
        partidas: 0,
        /** Goals scored by the first player, all together. */
        goles: 0,
        /** Last choices on the setup screen. */
        mesa: 0,
        meta: 1,
        ingredientes: 1,
        voz: 1,
    },
    persist: { adapter: localStorageAdapter() },
});
