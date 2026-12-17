import { createGameStore, localStorageAdapter } from 'nacatamalon';

/** Bloques del Mercado's records, in a store of its own so it never touches the other games' saves. */
export const bloquesStore = createGameStore({
    key: 'nacatamalon-bloques',
    state: {
        /** Most córdobas made in one game. */
        record: 0,
        /** Furthest day of the week reached (1 = lunes). */
        dia: 0,
        /** Most orders delivered in one game. */
        pedidos: 0,
        /** Tilt sensitivity: 0 low, 1 medium, 2 high. */
        sens: 1,
    },
    persist: { adapter: localStorageAdapter() },
});
