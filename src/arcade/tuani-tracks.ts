// COPA TUANI, the tracks: four closed circuits drawn as a few points each (metres, seen from
// above), turned into a smooth curve and laid out again one metre at a time. Everything the race
// asks about a track (where the middle of the road is, which way it runs, how high, how much it
// bends) is read from those samples. Pure maths, no engine: scripts/check-tuani.ts checks that no
// track crosses itself or bends tighter than a kart can drift.

export type TTrackDef = {
    id: string;
    name: string;
    place: string;
    /** The points the road passes through, [x, z, height], in order round the lap. */
    points: [number, number, number][];
    /** Half the road's width, in metres. */
    half: number;
    /** Where the piñatas hang across the road, as fractions of the lap. */
    boxes: number[];
    /** Turbo arrows on the road: [fraction of the lap, side -1..1]. */
    pads: [number, number][];
    /** How the place looks: the art and the light (see the scene). */
    look: 'playa' | 'granada' | 'cafetal' | 'volcan';
};

export const TRACKS: TTrackDef[] = [
    {
        id: 'playa',
        name: 'Bahía de San Juan',
        place: 'San Juan del Sur, Rivas',
        points: [
            [0, 0, 0], [110, -4, 0], [190, 8, 0], [236, 52, 0], [228, 112, 0], [176, 140, 0], [124, 118, 0], [76, 120, 0], [38, 168, 0],
            [-34, 192, 0], [-112, 164, 0], [-148, 98, 0], [-122, 36, 0], [-64, 4, 0],
        ],
        half: 8,
        boxes: [0.2, 0.52, 0.8],
        pads: [[0.06, 0], [0.43, -0.5], [0.7, 0.5]],
        look: 'playa',
    },
    {
        id: 'granada',
        name: 'Calles de Granada',
        place: 'Granada, junto al Gran Lago',
        points: [
            [0, 0, 0], [120, 0, 0], [158, 14, 0], [170, 54, 0], [166, 104, 0], [140, 122, 0], [96, 118, 0], [72, 138, 0], [70, 186, 0],
            [46, 214, 0], [-20, 220, 0], [-78, 208, 0], [-98, 172, 0], [-86, 136, 0], [-56, 104, 0], [-50, 66, 0], [-60, 34, 0], [-34, 6, 0],
        ],
        half: 7.5,
        boxes: [0.16, 0.47, 0.76],
        pads: [[0.04, 0], [0.56, 0]],
        look: 'granada',
    },
    {
        id: 'cafetal',
        name: 'Cafetal de Matagalpa',
        place: 'las montañas de Matagalpa',
        points: [
            [0, 0, 0], [92, -18, 3], [168, 6, 8], [204, 70, 13], [182, 140, 16], [118, 160, 12], [74, 130, 8], [28, 150, 8], [6, 208, 12],
            [-66, 224, 15], [-136, 186, 11], [-150, 112, 6], [-104, 66, 2], [-72, 14, 0],
        ],
        half: 7.5,
        boxes: [0.18, 0.5, 0.78],
        pads: [[0.36, 0.4], [0.62, -0.4], [0.92, 0]],
        look: 'cafetal',
    },
    {
        id: 'volcan',
        name: 'Cráter del Masaya',
        place: 'el volcán Masaya, de noche',
        points: [
            [0, 0, 0], [104, -26, 1], [184, -2, 3], [204, 70, 5], [152, 118, 6], [100, 96, 4], [52, 118, 3], [40, 184, 5], [-30, 214, 7],
            [-100, 176, 5], [-86, 118, 3], [-140, 76, 2], [-140, 10, 1], [-74, -22, 0],
        ],
        half: 7.5,
        boxes: [0.15, 0.45, 0.74],
        pads: [[0.08, -0.4], [0.33, 0.4], [0.6, 0], [0.88, 0]],
        look: 'volcan',
    },
];

export type TTrack = {
    def: TTrackDef;
    /** Number of samples, one per metre: the lap's length in metres. */
    n: number;
    x: Float32Array;
    z: Float32Array;
    y: Float32Array;
    /** Unit direction the road runs. */
    tx: Float32Array;
    tz: Float32Array;
    /** How much it bends there (radians per metre, signed: + turns left). */
    bend: Float32Array;
    half: number;
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
};

/** A centripetal Catmull-Rom point between p1 and p2. */
const cr = (p0: number[], p1: number[], p2: number[], p3: number[], t: number) => {
    const d = (a: number[], b: number[]) => Math.max(1e-4, Math.pow(Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!), 0.5));
    const t0 = 0;
    const t1 = t0 + d(p0, p1);
    const t2 = t1 + d(p1, p2);
    const t3 = t2 + d(p2, p3);
    const u = t1 + (t2 - t1) * t;
    const out: number[] = [];
    for (let k = 0; k < 3; k++) {
        const a1 = ((t1 - u) / (t1 - t0)) * p0[k]! + ((u - t0) / (t1 - t0)) * p1[k]!;
        const a2 = ((t2 - u) / (t2 - t1)) * p1[k]! + ((u - t1) / (t2 - t1)) * p2[k]!;
        const a3 = ((t3 - u) / (t3 - t2)) * p2[k]! + ((u - t2) / (t3 - t2)) * p3[k]!;
        const b1 = ((t2 - u) / (t2 - t0)) * a1 + ((u - t0) / (t2 - t0)) * a2;
        const b2 = ((t3 - u) / (t3 - t1)) * a2 + ((u - t1) / (t3 - t1)) * a3;
        out.push(((t2 - u) / (t2 - t1)) * b1 + ((u - t1) / (t2 - t1)) * b2);
    }
    return out;
};

export const buildTrack = (def: TTrackDef): TTrack => {
    const P = def.points;
    const m = P.length;
    // a dense line through the points first
    const dense: number[][] = [];
    for (let i = 0; i < m; i++) {
        const p0 = P[(i - 1 + m) % m]!;
        const p1 = P[i]!;
        const p2 = P[(i + 1) % m]!;
        const p3 = P[(i + 2) % m]!;
        for (let s = 0; s < 60; s++) dense.push(cr(p0, p1, p2, p3, s / 60));
    }
    // then walked again at one metre a step
    const len: number[] = [0];
    for (let i = 1; i <= dense.length; i++) {
        const a = dense[i - 1]!;
        const b = dense[i % dense.length]!;
        len.push(len[i - 1]! + Math.hypot(b[0]! - a[0]!, b[1]! - a[1]!));
    }
    const total = len[dense.length]!;
    const n = Math.round(total);
    const step = total / n;
    const x = new Float32Array(n);
    const z = new Float32Array(n);
    const y = new Float32Array(n);
    let j = 0;
    for (let i = 0; i < n; i++) {
        const at = i * step;
        while (len[j + 1]! < at) j++;
        const a = dense[j]!;
        const b = dense[(j + 1) % dense.length]!;
        const t = (at - len[j]!) / Math.max(1e-6, len[j + 1]! - len[j]!);
        x[i] = a[0]! + (b[0]! - a[0]!) * t;
        z[i] = a[1]! + (b[1]! - a[1]!) * t;
        y[i] = a[2]! + (b[2]! - a[2]!) * t;
    }
    // heights smoothed, so the road rolls rather than kinks
    for (let pass = 0; pass < 3; pass++) {
        const c = Float32Array.from(y);
        for (let i = 0; i < n; i++) {
            let s = 0;
            for (let k = -12; k <= 12; k++) s += c[(i + k + n) % n]!;
            y[i] = s / 25;
        }
    }
    const tx = new Float32Array(n);
    const tz = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        const dx = x[(i + 1) % n]! - x[(i - 1 + n) % n]!;
        const dz = z[(i + 1) % n]! - z[(i - 1 + n) % n]!;
        const l = Math.hypot(dx, dz) || 1;
        tx[i] = dx / l;
        tz[i] = dz / l;
    }
    const bend = new Float32Array(n);
    for (let i = 0; i < n; i++) {
        const a = (i - 4 + n) % n;
        const b = (i + 4) % n;
        const ha = Math.atan2(tx[a]!, tz[a]!);
        const hb = Math.atan2(tx[b]!, tz[b]!);
        bend[i] = Math.atan2(Math.sin(hb - ha), Math.cos(hb - ha)) / 8;
    }
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < n; i++) {
        minX = Math.min(minX, x[i]!);
        maxX = Math.max(maxX, x[i]!);
        minZ = Math.min(minZ, z[i]!);
        maxZ = Math.max(maxZ, z[i]!);
    }
    return { def, n, x, z, y, tx, tz, bend, half: def.half, minX, maxX, minZ, maxZ };
};

/**
 * The sample nearest to (px, pz), looked for round `hint` (a kart's last one), and how far to
 * the side of the middle it is (+ is to the right of the way the road runs).
 */
export const nearest = (t: TTrack, px: number, pz: number, hint: number, span = 40) => {
    let best = hint;
    let bd = Infinity;
    for (let k = -span; k <= span; k++) {
        const i = (hint + k + t.n) % t.n;
        const dx = px - t.x[i]!;
        const dz = pz - t.z[i]!;
        const d = dx * dx + dz * dz;
        if (d < bd) {
            bd = d;
            best = i;
        }
    }
    // right of the direction (tx, tz) is (-tz, tx) in x/z seen from above with y up
    const side = (px - t.x[best]!) * -t.tz[best]! + (pz - t.z[best]!) * t.tx[best]!;
    return { i: best, side };
};

/** The sample nearest to a point, searched over the whole lap (for starting a search). */
export const nearestAll = (t: TTrack, px: number, pz: number) => nearest(t, px, pz, 0, Math.ceil(t.n / 2));

/**
 * The smallest distance between two stretches of road more than `apart` metres away along the
 * lap: where the track comes close to itself. Should stay well above twice the road's width.
 */
export const closestApproach = (t: TTrack, apart = 60) => {
    let best = Infinity;
    let at: [number, number] = [0, 0];
    for (let i = 0; i < t.n; i += 2)
        for (let j = i + apart; j < t.n; j += 2) {
            if (t.n - (j - i) < apart) continue;
            const d = Math.hypot(t.x[i]! - t.x[j]!, t.z[i]! - t.z[j]!);
            if (d < best) {
                best = d;
                at = [i, j];
            }
        }
    return { dist: best, at };
};

/** The tightest bend's radius, in metres. */
export const tightest = (t: TTrack) => {
    let k = 0;
    let at = 0;
    for (let i = 0; i < t.n; i++)
        if (Math.abs(t.bend[i]!) > k) {
            k = Math.abs(t.bend[i]!);
            at = i;
        }
    return { radius: 1 / Math.max(k, 1e-6), at };
};
