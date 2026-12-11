import { createGameStore, localStorageAdapter } from 'nacatamalon';

/** Noche de Cadejos' records, in a store of its own so the other games' saves are never touched. */
export const cadejoStore = createGameStore({
    key: 'nacatamalon-cadejo',
    state: {
        /** Best score of one run. */
        record: 0,
        /** Furthest run, in metres. */
        metros: 0,
        /** Fireflies caught in all the runs together. */
        luciernagas: 0,
        /** Most nights survived in one run (a night is 2800 m). */
        noches: 0,
        /** The last quality level the device settled on (capped at 4, like Sal y Ceniza). */
        cal: 3,
        /** 1 to show the frame times. */
        perf: 0,
    },
    persist: { adapter: localStorageAdapter() },
});
