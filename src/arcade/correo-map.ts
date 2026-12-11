// Correo Fantasma: the town of San Telmo del Lago, laid out in tiles. Three parts that the fog
// opens one night at a time: the Barrio del Muelle (with the post office), the plaza (church,
// kiosk, market, town hall) and the loma (cemetery, telegraph office, the cracked dam).
// Everything here is plain data, so the scene, the art and the test bot read the same town.

export const T = 16;
export const MW = 60;
export const MH = 40;

export const enum Ter {
    Grass,
    Street,
    Dirt,
    Plaza,
    Water,
    Sand,
    Pier,
    Yard,
}

export type TBuilding = {
    kind: 'casa' | 'correos' | 'iglesia' | 'alcaldia' | 'telegrafo' | 'kiosko';
    x: number;
    y: number;
    w: number;
    h: number;
    /** The door's tile, on the bottom row. */
    door: number;
    roof: string;
    wall: string;
    sign?: string;
};

export type TProp = { kind: 'arbol' | 'malinche' | 'palmera' | 'tumba' | 'cruz' | 'puesto' | 'bote' | 'pozo' | 'tendedero' | 'banca'; x: number; y: number; v: number };

/** A district: 1 the barrio del muelle, 2 the plaza, 3 the loma. */
export const districtAt = (tx: number, ty: number): 1 | 2 | 3 => (ty < 12 ? 3 : tx < 24 ? 1 : 2);
export const DISTRICT_NAMES = ['', 'El Barrio del Muelle', 'La Plaza', 'La Loma'];

export const BUILDINGS: TBuilding[] = [
    { kind: 'correos', x: 12, y: 19, w: 6, h: 5, door: 14, roof: '#b8453a', wall: '#e8d8b0', sign: 'CORREOS' },
    { kind: 'casa', x: 2, y: 20, w: 5, h: 4, door: 4, roof: '#3d6fa8', wall: '#9fc4d8' },
    { kind: 'casa', x: 13, y: 28, w: 5, h: 4, door: 15, roof: '#a8603a', wall: '#e8c87a' },
    { kind: 'casa', x: 2, y: 14, w: 5, h: 4, door: 4, roof: '#4a8a4a', wall: '#d8a0a0' },
    { kind: 'casa', x: 14, y: 13, w: 5, h: 4, door: 16, roof: '#8a4a6a', wall: '#c8d8a0' },
    { kind: 'iglesia', x: 32, y: 12, w: 8, h: 5, door: 35, roof: '#9a8a7a', wall: '#f0ece0' },
    { kind: 'kiosko', x: 34, y: 21, w: 5, h: 4, door: 36, roof: '#c84a3a', wall: '#f0e0c0' },
    { kind: 'alcaldia', x: 47, y: 20, w: 7, h: 5, door: 50, roof: '#6a5a8a', wall: '#e0b890', sign: 'ALCALDIA' },
    { kind: 'casa', x: 47, y: 28, w: 5, h: 4, door: 49, roof: '#3d8a8a', wall: '#f0c8a0' },
    { kind: 'casa', x: 54, y: 28, w: 5, h: 4, door: 56, roof: '#a84a4a', wall: '#a0c0e8' },
    { kind: 'casa', x: 55, y: 20, w: 4, h: 4, door: 56, roof: '#7a8a3a', wall: '#e8a8c8' },
    { kind: 'telegrafo', x: 24, y: 5, w: 6, h: 5, door: 26, roof: '#4a5a7a', wall: '#d8d0c0', sign: 'TELEGRAFO' },
    { kind: 'casa', x: 32, y: 6, w: 5, h: 4, door: 34, roof: '#8a6a3a', wall: '#c8b8e8' },
];

/** The lamp posts, by the foot of their post. The first stands at the post office and is always lit. */
export const FAROLAS: [number, number][] = [
    [11, 24], [6, 25], [1, 28], [11, 31], [19, 24], [23, 20], [20, 33],
    [26, 25], [28, 16], [40, 19], [31, 33], [46, 24], [53, 25], [46, 33],
    [20, 11], [23, 3], [16, 9], [36, 3], [45, 6], [49, 15], [56, 6],
];

export type TGhostSpot = { x: number; y: number };

const grid = <V>(v: V) => Array.from({ length: MW * MH }, () => v);

export const buildTown = () => {
    const ter = grid<Ter>(Ter.Grass);
    const solid = grid(false);
    const props: TProp[] = [];
    const set = (x: number, y: number, t: Ter) => {
        if (x >= 0 && y >= 0 && x < MW && y < MH) ter[y * MW + x] = t;
    };
    const fill = (x0: number, y0: number, w: number, h: number, t: Ter) => {
        for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) set(x, y, t);
    };
    const block = (x: number, y: number) => {
        if (x >= 0 && y >= 0 && x < MW && y < MH) solid[y * MW + x] = true;
    };

    // the lake along the bottom, a cove on the left, and its sandy shore
    fill(0, 33, MW, 1, Ter.Sand);
    fill(0, 34, MW, MH - 34, Ter.Water);
    fill(0, 31, 6, 3, Ter.Water);
    fill(0, 30, 7, 1, Ter.Sand);
    fill(6, 31, 1, 2, Ter.Sand);
    // the reservoir behind the dam, top right
    fill(40, 0, 20, 2, Ter.Water);
    // streets
    fill(0, 26, 58, 2, Ter.Street); // calle real
    fill(9, 28, 2, 5, Ter.Street); // down to the pier
    fill(21, 4, 2, 22, Ter.Street); // up the loma
    fill(21, 4, 31, 2, Ter.Dirt); // the road along the loma to the dam
    fill(46, 6, 2, 12, Ter.Dirt); // down from the loma to the plaza
    // the plaza: a ring of street around a cobbled square
    fill(27, 17, 21, 2, Ter.Street);
    fill(27, 31, 19, 2, Ter.Street);
    fill(27, 17, 2, 16, Ter.Street);
    fill(44, 17, 2, 16, Ter.Street);
    fill(29, 19, 15, 12, Ter.Plaza);
    fill(23, 26, 4, 2, Ter.Street);
    // little dirt paths to doors
    fill(4, 18, 1, 2, Ter.Dirt);
    fill(16, 17, 1, 2, Ter.Dirt);
    fill(15, 24, 1, 2, Ter.Dirt);
    fill(14, 24, 1, 2, Ter.Dirt);
    fill(26, 10, 1, 2, Ter.Dirt);
    fill(23, 10, 3, 1, Ter.Dirt);
    fill(34, 10, 1, 7, Ter.Dirt);
    fill(56, 24, 1, 2, Ter.Dirt);
    fill(49, 32, 1, 1, Ter.Sand);
    fill(56, 32, 1, 1, Ter.Sand);
    // the cemetery's yard
    fill(2, 1, 13, 9, Ter.Yard);
    fill(8, 10, 2, 1, Ter.Dirt);
    fill(8, 11, 13, 1, Ter.Dirt);
    // the pier, out over the water
    fill(9, 33, 2, 6, Ter.Pier);

    // water is solid, the pier and the sand are not
    for (let i = 0; i < MW * MH; i++) if (ter[i] === Ter.Water) solid[i] = true;
    // the map's edges
    for (let x = 0; x < MW; x++) {
        block(x, 0);
        block(x, MH - 1);
    }
    for (let y = 0; y < MH; y++) {
        block(0, y);
        block(MW - 1, y);
    }
    // the dam's wall
    for (let x = 40; x < MW; x++) block(x, 2);

    for (const b of BUILDINGS) for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) block(x, y);

    // the cemetery: a low wall with a gate at the bottom, tombs in rows
    for (let x = 1; x <= 15; x++) {
        block(x, 0);
        if (x !== 8 && x !== 9) block(x, 10);
    }
    for (let y = 0; y <= 10; y++) {
        block(1, y);
        block(15, y);
    }
    let v = 0;
    for (let y = 2; y <= 8; y += 2)
        for (let x = 3; x <= 13; x += 2) {
            if (x === 9 && y === 8) continue;
            props.push({ kind: (x + y) % 3 === 0 ? 'cruz' : 'tumba', x, y, v: v++ });
            block(x, y);
        }

    // the market stalls along the bottom of the plaza, benches, the well, boats, the clothesline
    for (const x of [31, 35, 39]) {
        props.push({ kind: 'puesto', x, y: 28, v: x });
        block(x, 28);
        block(x + 1, 28);
    }
    for (const [x, y] of [[30, 20], [42, 20], [30, 25], [42, 25]] as const) {
        props.push({ kind: 'banca', x, y, v: x + y });
        block(x, y);
    }
    props.push({ kind: 'pozo', x: 3, y: 28, v: 0 });
    block(3, 28);
    props.push({ kind: 'tendedero', x: 2, y: 24, v: 0 });
    for (const [x, y] of [[14, 36], [5, 35], [30, 36], [44, 35]] as const) props.push({ kind: 'bote', x, y, v: x });

    // lamp posts are solid
    for (const [x, y] of FAROLAS) block(x, y);

    // the malinche on the loma where Rosa waits
    props.push({ kind: 'malinche', x: 18, y: 8, v: 0 });
    block(18, 8);

    // trees, wherever there's grass and nothing important nearby
    let s = 1234567;
    const rnd = () => {
        s ^= s << 13;
        s ^= s >>> 17;
        s ^= s << 5;
        return (s >>> 0) / 4294967296;
    };
    const keep = [...GHOST_SPOTS, ...FAROLAS.map(([x, y]) => ({ x, y }))];
    const near = (x: number, y: number, list: { x: number; y: number }[], r: number) => list.some((p) => Math.abs(p.x - x) <= r && Math.abs(p.y - y) <= r);
    const nearTer = (x: number, y: number, r: number) => {
        for (let j = -r; j <= r; j++)
            for (let i = -r; i <= r; i++) {
                const xx = x + i;
                const yy = y + j;
                if (xx < 0 || yy < 0 || xx >= MW || yy >= MH) continue;
                const t = ter[yy * MW + xx]!;
                if (t !== Ter.Grass && t !== Ter.Water) return true;
            }
        return false;
    };
    const nearSolid = (x: number, y: number) => {
        for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (solid[(y + j) * MW + x + i]) return true;
        return false;
    };
    for (let y = 2; y < MH - 2; y++)
        for (let x = 2; x < MW - 2; x++) {
            if (ter[y * MW + x] !== Ter.Grass || nearTer(x, y, 1) || nearSolid(x, y) || near(x, y, keep, 2)) continue;
            // the fog line between districts stays clear of trees, so it reads as fog
            if (districtAt(x, y) !== districtAt(x, y - 1) || districtAt(x, y) !== districtAt(x - 1, y) || districtAt(x, y) !== districtAt(x + 1, y) || districtAt(x, y) !== districtAt(x, y + 1)) continue;
            if (rnd() < 0.32) {
                props.push({ kind: y > 28 && rnd() < 0.5 ? 'palmera' : 'arbol', x, y, v: Math.floor(rnd() * 1000) });
                block(x, y);
            }
        }

    const isSolid = (tx: number, ty: number) => tx < 0 || ty < 0 || tx >= MW || ty >= MH || solid[ty * MW + tx]!;
    const terAt = (tx: number, ty: number) => (tx < 0 || ty < 0 || tx >= MW || ty >= MH ? Ter.Water : ter[ty * MW + tx]!);
    return { ter, solid, props, isSolid, terAt };
};

/** Where each ghost waits, by the order of the letters (see the scene's LETTERS). */
export const GHOST_SPOTS: TGhostSpot[] = [
    { x: 5.5, y: 25.2 }, // Doña Amparo, by her clothesline
    { x: 10, y: 38.1 }, // Chepe, at the end of the pier
    { x: 4.5, y: 29.6 }, // Lucía, by the well
    { x: 36.5, y: 26 }, // Don Lencho, at the kiosk
    { x: 33.5, y: 29.9 }, // Doña Chayo, at her stall
    { x: 35.5, y: 17.9 }, // Padre Anselmo, on the church steps
    { x: 18.5, y: 9.7 }, // Rosa, under the malinche
    { x: 26.5, y: 10.6 }, // Don Isidro, at the telegraph office
    { x: 52.5, y: 3.7 }, // Ingeniero Molina, by the dam
    { x: 50.5, y: 25.6 }, // the alcalde, at the town hall's door
];
/** Where the carrier starts and comes back to: the post office's door. */
export const POST_DOOR = { x: 14.5, y: 24.7 };
