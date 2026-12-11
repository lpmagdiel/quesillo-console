// The road of NOCHE DE CADEJOS: an endless trail laid on a grid of 4 m squares. The path is a
// chain of straight stretches joined by right-angle turns, and it only ever heads north, east or
// west (never back south), so it zigzags away from where it started and never crosses itself.
//
// Every square near the path is a "cell": the path itself, the verge beside it, the terraces of
// the coffee farm, the forest floor, the mine's rock or the town's houses. Cells are counted by
// how many path squares see them, so when the stretches behind are dropped their cells go too.
// Nothing here touches the engine: the scene turns cells into models.

export const CELL = 4;
/** The three lanes' offsets from the middle of the path. */
export const LANE = 1.25;
/** How many cells each side of the path are kept (the land you can see). */
export const SIDE = 6;
/** Metres of road in each place before the next one. */
export const ZONE_LEN = 700;

/** North (-z), east (+x), south (+z), west (-x). */
export const DX = [0, 1, 0, -1] as const;
export const DZ = [-1, 0, 1, 0] as const;
export type TDir = 0 | 1 | 2 | 3;

/** The four places of the night, in order: they come round again every night. */
export const BIOMES = ['cafetal', 'bosque', 'mina', 'pueblo'] as const;
export type TBiome = 0 | 1 | 2 | 3;
export const BIOME_NAMES = ['Los cafetales', 'El bosque nublado', 'La mina vieja', 'San Ramón'];

export type TObsType = 'low' | 'high' | 'block' | 'gap';
export type TObstacle = {
    /** Along its stretch, from the stretch's first corner. */
    s: number;
    /** Lanes it covers (left, middle, right). */
    lanes: [boolean, boolean, boolean];
    type: TObsType;
    /** Which model draws it (each place has its own). */
    model: number;
    /** Metres it covers along the path. */
    len: number;
    hit: boolean;
};
export type TFly = { s: number; lane: number; y: number; taken: boolean; t: number };
export type TPower = { s: number; lane: number; kind: 'blanco' | 'candil'; taken: boolean };
export type TSegKind = 'tierra' | 'puente' | 'tunel' | 'calle';

export type TSeg = {
    id: number;
    /** The cell it starts from (the previous stretch's corner). */
    i0: number;
    j0: number;
    dir: TDir;
    /** Cells after the start; cell n is the corner at its end. */
    n: number;
    /** Which way the corner turns: -1 left, 1 right. */
    turn: -1 | 1;
    biome: TBiome;
    kind: TSegKind;
    /** Distance run when its start is reached (metres, along the road). */
    start: number;
    obs: TObstacle[];
    flies: TFly[];
    powers: TPower[];
    /** The night it belongs to, from 0. */
    night: number;
};

export type TCellKind = 'path' | 'side';
export type TCell = {
    i: number;
    j: number;
    refs: number;
    /** Fewest cells to a path square (0 on the path). */
    dist: number;
    biome: TBiome;
    kind: TCellKind;
    /** The stretch kind of the path square nearest (bridges leave the sides empty). */
    road: TSegKind;
    /** A path square: which stretch, which way it runs, whether it is a corner. */
    seg: number;
    dir: TDir;
    corner: boolean;
    /** Where the turn goes on a corner (the side that is open). */
    turnTo: TDir;
    /** The square straight past a corner: a wall, so missing the turn is a crash. */
    wall: boolean;
    /** First / last path square of a place: the arch or the tunnel's mouth. */
    gate: boolean;
};

export const cellKey = (i: number, j: number) => i * 1048576 + j;

/** A repeatable random number for a cell, 0 to 1. */
export const cellHash = (i: number, j: number, s = 0) => {
    let h = (i * 374761393 + j * 668265263 + s * 2246822519) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967295;
};

export const biomeAt = (dist: number): TBiome => (Math.floor(dist / ZONE_LEN) % 4) as TBiome;
export const nightAt = (dist: number) => Math.floor(dist / (ZONE_LEN * 4));

export const createWorld = (seed = 1) => {
    let rs = seed >>> 0 || 1;
    const rnd = () => {
        rs = (rs * 1664525 + 1013904223) >>> 0;
        return rs / 4294967296;
    };
    const pick = <T>(a: readonly T[]) => a[Math.floor(rnd() * a.length)]!;

    const segs: TSeg[] = [];
    const cells = new Map<number, TCell>();
    let nextId = 0;
    /** Bumped whenever cells come or go, so the scene knows to rebuild its models. */
    let version = 0;
    /** Metres since the last power-up was laid. */
    let sincePower = 0;
    /** How hard the obstacles are, 0 to 1: set by the scene from the speed. */
    let hardness = 0;

    const touch = (i: number, j: number, dist: number, seg: TSeg, add: boolean) => {
        const key = cellKey(i, j);
        let c = cells.get(key);
        if (add) {
            if (!c) {
                c = { i, j, refs: 0, dist, biome: seg.biome, kind: 'side', road: seg.kind, seg: -1, dir: 0, corner: false, turnTo: 0, wall: false, gate: false };
                cells.set(key, c);
            }
            c.refs++;
            if (dist < c.dist || (dist === c.dist && seg.id > c.seg && c.kind !== 'path')) {
                c.dist = dist;
                c.biome = seg.biome;
                c.road = seg.kind;
            }
            return c;
        }
        if (c && --c.refs <= 0) cells.delete(key);
        return c;
    };

    /** Lays (or lifts) the cells of a stretch: its path squares and the land each side. */
    const layCells = (seg: TSeg, add: boolean) => {
        const first = seg.id === 0 ? 0 : 1;
        const rx = -DZ[seg.dir];
        const rz = DX[seg.dir];
        for (let k = first; k <= seg.n; k++) {
            const i = seg.i0 + DX[seg.dir] * k;
            const j = seg.j0 + DZ[seg.dir] * k;
            const corner = k === seg.n;
            const c = touch(i, j, 0, seg, add);
            if (add && c) {
                c.kind = 'path';
                c.dist = 0;
                c.biome = seg.biome;
                c.road = seg.kind;
                c.seg = seg.id;
                c.dir = seg.dir;
                c.corner = corner;
                c.turnTo = ((seg.dir + (seg.turn === 1 ? 1 : 3)) % 4) as TDir;
                c.gate = k === first && seg.id > 0 && segs.find((s) => s.id === seg.id - 1)?.biome !== seg.biome;
            }
            for (let d = 1; d <= SIDE; d++) {
                for (const side of [-1, 1]) {
                    touch(i + rx * d * side, j + rz * d * side, d, seg, add);
                }
            }
            if (corner) {
                // the far side of the corner: walls straight ahead, and land round it
                for (let d = 1; d <= SIDE; d++) {
                    for (let w = -SIDE; w <= SIDE; w++) {
                        const ci = i + DX[seg.dir] * d + rx * w;
                        const cj = j + DZ[seg.dir] * d + rz * w;
                        const cc = touch(ci, cj, Math.max(d, Math.abs(w)), seg, add);
                        if (add && cc && d === 1 && w === 0) cc.wall = true;
                    }
                }
            }
        }
        version++;
    };

    const lanes = (a: boolean, b: boolean, c: boolean): [boolean, boolean, boolean] => [a, b, c];

    /** Fills a stretch with obstacles and the fireflies between them. */
    const furnish = (seg: TSeg) => {
        const len = seg.n * CELL;
        // clear road after the corner it starts from and before the one it ends at
        let s = seg.id === 0 ? 40 : 14 + rnd() * 6;
        const end = len - 12;
        const bridge = seg.kind === 'puente';
        while (s < end) {
            const r = rnd();
            let ob: TObstacle;
            const model = Math.floor(rnd() * 4);
            if (bridge) {
                // bridges: missing planks to jump, or a rope to duck under
                ob = r < 0.6 ? { s, lanes: lanes(true, true, true), type: 'gap', model, len: 2.4, hit: false } : { s, lanes: lanes(true, true, true), type: 'high', model, len: 0.6, hit: false };
            } else if (r < 0.34) {
                // one or two lanes blocked
                const two = rnd() < 0.25 + hardness * 0.35;
                const free = Math.floor(rnd() * 3);
                const l = lanes(free !== 0, free !== 1, free !== 2);
                if (!two) {
                    const only = Math.floor(rnd() * 3);
                    l[0] = only === 0;
                    l[1] = only === 1;
                    l[2] = only === 2;
                }
                ob = { s, lanes: l, type: 'block', model, len: 1.6, hit: false };
            } else if (r < 0.6) {
                const all = rnd() < 0.55;
                const one = Math.floor(rnd() * 3);
                ob = { s, lanes: all ? lanes(true, true, true) : lanes(one === 0 || rnd() < 0.5, one === 1, one === 2 || rnd() < 0.5), type: 'low', model, len: 0.8, hit: false };
            } else if (r < 0.84) {
                ob = { s, lanes: lanes(true, true, true), type: 'high', model, len: 0.8, hit: false };
            } else {
                ob = { s, lanes: lanes(true, true, true), type: 'gap', model, len: 2.6, hit: false };
            }
            seg.obs.push(ob);
            // fireflies: a line in a free lane, or an arc over what has to be jumped
            if (rnd() < 0.75) {
                const lane = ob.type === 'block' ? ob.lanes.findIndex((x) => !x) : Math.floor(rnd() * 3);
                const arc = ob.type === 'low' || ob.type === 'gap';
                const count = 5 + Math.floor(rnd() * 4);
                for (let k = 0; k < count; k++) {
                    const fs = ob.s - (count / 2) * 1.6 + k * 1.6;
                    const u = (fs - ob.s) / 5.5;
                    const y = arc ? 0.7 + Math.max(0, 1 - u * u) * 1.0 : ob.type === 'high' ? 0.45 : 0.8;
                    if (fs > 6 && fs < len - 4) seg.flies.push({ s: fs, lane: lane < 0 ? 1 : lane, y, taken: false, t: rnd() * 10 });
                }
            }
            const gap = (ob.type === 'gap' ? 14 : 10) + rnd() * (13 - hardness * 6);
            s += gap;
        }
        // a power-up now and then, on a lane with nothing in the way
        sincePower += len;
        if (sincePower > 520 && seg.n >= 10 && !bridge) {
            const ps = len * 0.5;
            const near = seg.obs.some((o) => Math.abs(o.s - ps) < 5);
            if (!near) {
                seg.powers.push({ s: ps, lane: Math.floor(rnd() * 3), kind: rnd() < 0.55 ? 'blanco' : 'candil', taken: false });
                sincePower = 0;
            }
        }
    };

    const addSeg = () => {
        const prev = segs[segs.length - 1];
        const i0 = prev ? prev.i0 + DX[prev.dir] * prev.n : 0;
        const j0 = prev ? prev.j0 + DZ[prev.dir] * prev.n : 0;
        const dir: TDir = prev ? (((prev.dir + (prev.turn === 1 ? 1 : 3)) % 4) as TDir) : 0;
        const start = prev ? prev.start + prev.n * CELL : 0;
        const biome = biomeAt(start + CELL);
        const prevSame = prev && prev.biome === biome;
        let kind: TSegKind = biome === 2 ? 'tunel' : biome === 3 ? 'calle' : 'tierra';
        // in the cloud forest some stretches are hanging bridges over the river's gorge
        if (biome === 1 && prevSame && prev.kind !== 'puente' && rnd() < 0.45) kind = 'puente';
        let n = kind === 'puente' ? 7 + Math.floor(rnd() * 5) : 8 + Math.floor(rnd() * 12);
        if (!prev) n = 22;
        // the turn at its end: never back towards the south
        const turn: -1 | 1 = dir === 1 ? -1 : dir === 3 ? 1 : rnd() < 0.5 ? -1 : 1;
        const seg: TSeg = { id: nextId++, i0, j0, dir, n, turn, biome, kind, start, obs: [], flies: [], powers: [], night: nightAt(start) };
        furnish(seg);
        segs.push(seg);
        layCells(seg, true);
        return seg;
    };

    return {
        segs,
        cells,
        get version() {
            return version;
        },
        set hardness(h: number) {
            hardness = Math.max(0, Math.min(1, h));
        },
        /** Keeps `ahead` metres of road laid past the given point. */
        extend(dist: number, ahead: number) {
            while (!segs.length || segs[segs.length - 1]!.start + segs[segs.length - 1]!.n * CELL < dist + ahead) addSeg();
        },
        /** Lifts the stretches more than one behind the one being run. */
        prune(currentId: number) {
            while (segs.length && segs[0]!.id < currentId - 1) {
                const s = segs.shift()!;
                layCells(s, false);
            }
        },
        seg(id: number) {
            const first = segs[0];
            return first ? segs[id - first.id] : undefined;
        },
        cellAt(i: number, j: number) {
            return cells.get(cellKey(i, j));
        },
    };
};

export type TWorld = ReturnType<typeof createWorld>;

/** Where a point of a stretch is in the world: `s` along it, `x` to its right. */
export const segPoint = (seg: TSeg, s: number, x: number, out: { x: number; z: number }) => {
    const fx = DX[seg.dir];
    const fz = DZ[seg.dir];
    out.x = seg.i0 * CELL + fx * s - fz * x;
    out.z = seg.j0 * CELL + fz * s + fx * x;
    return out;
};

/** The engine's turn about y that faces a direction (its models look along -z). */
export const yawOf = (dir: TDir) => (-dir * Math.PI) / 2;
