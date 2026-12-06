import { createGameStore, localStorageAdapter } from 'nacatamalon';

/** Immunological memory: kept between games, like a vaccine. */
export const memoryStore = createGameStore({
    key: 'linfocito-memoria',
    state: { memory: {} as Record<string, number>, bestLevel: 0, crt: false, music: true },
    persist: { adapter: localStorageAdapter() },
});

/** The run being played now. */
export const runStore = createGameStore({
    key: 'linfocito-partida',
    state: { level: 1, hp: 100, size: 1, score: 0 },
});

export const newRun = () =>
    runStore.set((s) => {
        s.level = 1;
        s.hp = 100;
        s.size = 1;
        s.score = 0;
    });

export const remembered = (id: string) => memoryStore.state.memory[id] ?? 0;

/** Damage multiplier against a type: the more the cell remembers it, the faster it falls. */
export const memoryBonus = (id: string) => {
    const n = remembered(id);
    return n === 0 ? 1 : 2 + Math.min(n - 1, 4) * 0.25;
};
