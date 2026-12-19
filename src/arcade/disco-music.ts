// The music of Disco de Tortilla: a son for marimba in 3/4, the way the marimba trios play at a
// market's fiesta. Two marimbas in thirds, the low keys walking root and fifth, a guitar strummed
// on the off-beats and a soft güiro. Played by the engine's SNES voices.
import type { TSongDoc } from 'nacatamalon';

const NAMES = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
/** A MIDI note in the song's writing: `c` is middle C (60), `'` an octave up, `,` one down. */
const n = (m: number) => {
    const o = Math.floor(m / 12) - 5;
    return NAMES[m % 12] + (o > 0 ? "'".repeat(o) : ','.repeat(-o));
};
/** Lengths in eighths. */
const L: Record<number, string> = { 1: '8', 2: '4', 3: '4.', 4: '2', 6: '2.' };

type TChord = { root: number; minor: boolean };
const D: TChord = { root: 50, minor: false };
const A: TChord = { root: 45, minor: false };
const G: TChord = { root: 43, minor: false };
const Bm: TChord = { root: 47, minor: true };
const CHORDS: TChord[] = [D, D, A, A, A, A, D, D, G, G, D, Bm, A, A, D, D];

/** The tune, bar by bar, in [note, eighths]. */
const MELODY: [number, number][][] = [
    [[74, 1], [78, 1], [81, 2], [78, 1], [74, 1]],
    [[76, 1], [78, 1], [79, 2], [78, 2]],
    [[76, 1], [73, 1], [76, 2], [81, 2]],
    [[79, 2], [78, 1], [76, 1], [73, 2]],
    [[73, 1], [76, 1], [79, 2], [76, 1], [73, 1]],
    [[69, 1], [73, 1], [76, 2], [79, 2]],
    [[78, 2], [76, 1], [74, 1], [78, 2]],
    [[74, 4], [81, 2]],
    [[83, 1], [81, 1], [79, 2], [83, 2]],
    [[86, 2], [83, 1], [79, 1], [83, 2]],
    [[81, 1], [78, 1], [74, 2], [78, 2]],
    [[83, 4], [78, 2]],
    [[79, 1], [78, 1], [76, 2], [73, 2]],
    [[76, 1], [79, 1], [81, 2], [79, 1], [76, 1]],
    [[78, 1], [76, 1], [74, 2], [73, 2]],
    [[74, 6]],
];

/** D major's notes: a third under a note is two of them down. */
const SCALE = [2, 4, 6, 7, 9, 11, 1];
const thirdBelow = (m: number) => {
    const k = SCALE.indexOf(m % 12);
    if (k < 0) return m - 3;
    const to = SCALE[(k - 2 + 7) % 7]!;
    let d = (m % 12) - to;
    if (d <= 0) d += 12;
    return m - d;
};
const bars = (f: (c: TChord, i: number) => string) => CHORDS.map(f).join(' | ');

/** The son. `calm` leaves the drums and the second marimba out, for under a match. */
export const discoSong = (calm = false): TSongDoc => {
    const lead = MELODY.map((bar) => bar.map(([m, l]) => n(m) + L[l]).join(' ')).join(' | ');
    const second = MELODY.map((bar) => bar.map(([m, l]) => n(thirdBelow(m)) + L[l]).join(' ')).join(' | ');
    const bass = bars((c) => `${n(c.root)}4 ${n(c.root + 7)}4 ${n(c.root + 12)}4`);
    const guitar = bars((c) => {
        const r = n(c.root + 12);
        const a = c.minor ? '[arp:0,3,7]' : '[arp:0,4,7]';
        return `r8 ${r}8${a} r8 ${r}8${a} r8 ${r}8${a}`;
    });
    const kick = bars(() => '@drum-kick c4 r4 c8 c8');
    const guiro = bars(() => "@drum-clap r8 c''8 r8 c''8 r8 c''8");
    return {
        format: 1,
        chip: 'snes',
        tempo: calm ? 132 : 148,
        meter: [3, 4],
        voices: {
            s1: { notes: '@marimba ' + lead, volume: calm ? 0.5 : 0.75, pan: 0.1 },
            s2: { notes: '@marimba ' + second, volume: calm ? 0 : 0.5, pan: -0.25 },
            s3: { notes: '@marimba ' + bass, volume: calm ? 0.45 : 0.6, pan: 0 },
            s4: { notes: '@guitar ' + guitar, volume: calm ? 0.25 : 0.38, pan: -0.4 },
            s5: { notes: kick, volume: calm ? 0 : 0.5 },
            s6: { notes: guiro, volume: calm ? 0.08 : 0.15, pan: 0.45 },
        },
    } as TSongDoc;
};
