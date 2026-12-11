import { createGameStore, localStorageAdapter } from 'nacatamalon';

/** Best scores of the console's other games, kept in the browser. */
export const arcadeStore = createGameStore({
    key: 'nacatamalon-arcade',
    state: { mitosis: 0, tanquetas: 0, tanquetasLevel: 0, robanavidad: 0, robanavidadStage: 0, volcanazo: 0, obsidianas: 0, volcanStory: 0, tabla: 0, carreta: 0, carretaStage: 0, comando: 0, comandoStage: 0, alvuelo: 0, alvueloRonda: 0, vueloSens: 1, vueloInv: 0, vueloAuto: 0, salceniza: 0, salcenizaCal: 3, salcenizaPerf: 0, chocoyos: 0, chocoyosEtapa: 0, chocoyosLibre: 0, raya: 0, rayaNivel: 0, toro: 0, toroVel: 0, toroSens: 1 },
    persist: { adapter: localStorageAdapter() },
});

/** Which game the menu had picked last, so coming back lands on it. */
export const menuChoice = { index: 0 };
