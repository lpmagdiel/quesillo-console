// The music of NOCHE DE CADEJOS, written as notes for the engine's Genesis (FM) synthesizer: a
// running song in D minor in layers, one voice each, that the run brings in and out while it
// plays (src/scenes/cadejo.ts): the bass and drums always, the strings when it is calm, the
// guitar as the speed builds, the melody once she is running, the bells at full speed, the
// brass when the black cadejo is close. The tempo follows the speed and each place has its key.
import type { TSongDoc } from 'nacatamalon';

const NAMES = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
/** A MIDI note in the song's writing: `c` is middle C (60), `'` an octave up, `,` one down. */
const n = (m: number) => {
    const o = Math.floor(m / 12) - 5;
    return NAMES[m % 12] + (o > 0 ? "'".repeat(o) : ','.repeat(-o));
};
/** Lengths in sixteenths, as the song writes them. */
const L: Record<number, string> = { 1: '16', 2: '8', 3: '8.', 4: '4', 6: '4.', 8: '2', 12: '2.', 16: '1' };

type TChord = { root: number; minor: boolean };
const D: TChord = { root: 38, minor: true };
const Bb: TChord = { root: 34, minor: false };
const C: TChord = { root: 36, minor: false };
const A: TChord = { root: 33, minor: false };
const Gm: TChord = { root: 31, minor: true };
const F: TChord = { root: 41, minor: false };
/** Sixteen bars: the chase (A) and the climb (B). */
const CHORDS: TChord[] = [D, D, Bb, C, D, D, Bb, A, Gm, Bb, F, C, Gm, Bb, A, A];

/** The tune, bar by bar, in [note, sixteenths]. */
const MELODY: [number, number][][] = [
    [[69, 4], [74, 4], [72, 2], [74, 2], [77, 4]],
    [[76, 6], [74, 2], [72, 4], [69, 4]],
    [[70, 4], [74, 4], [77, 4], [74, 2], [72, 2]],
    [[72, 8], [67, 4], [72, 4]],
    [[69, 4], [74, 4], [72, 2], [74, 2], [77, 2], [79, 2]],
    [[81, 6], [79, 2], [77, 4], [76, 4]],
    [[77, 4], [74, 4], [70, 4], [74, 4]],
    [[73, 8], [76, 4], [73, 4]],
    [[79, 8], [77, 4], [74, 4]],
    [[77, 6], [74, 2], [70, 8]],
    [[72, 4], [77, 4], [81, 4], [79, 2], [77, 2]],
    [[79, 12], [76, 4]],
    [[79, 4], [82, 4], [81, 2], [79, 2], [77, 4]],
    [[77, 4], [74, 4], [77, 4], [82, 4]],
    [[81, 8], [79, 2], [77, 2], [76, 4]],
    [[73, 12], [69, 4]],
];

const third = (c: TChord) => (c.minor ? 3 : 4);
const bars = (f: (c: TChord, i: number) => string) => CHORDS.map(f).join(' | ');

export const CADEJO_VOICES = ['fm1', 'fm2', 'fm3', 'fm4', 'fm5', 'fm6', 'psg1', 'psgNoise'] as const;
/** Which layer each voice is. */
export const LAYER = { bass: 'fm1', guitar: 'fm2', lead: 'fm3', strings: 'fm4', brass: 'fm5', bells: 'fm6', echo: 'psg1', drums: 'psgNoise' } as const;
export const CADEJO_TEMPO = 124;

export const cadejoSong = (): TSongDoc => {
    // the bass runs in eighths: root, root, octave, root, root, octave, root, fifth
    const bass = bars((c) => {
        const r = n(c.root);
        return `${r}8 ${r}8 ${n(c.root + 12)}8 ${r}8 ${r}8 ${n(c.root + 12)}8 ${r}8 ${n(c.root + 7)}8`;
    });
    // power chords chugging, the root an octave up with its fifth
    const guitar = bars((c) => {
        const r = n(c.root + 12);
        const a = '[arp:0,7,12]';
        return `${r}8${a} ${r}16${a} ${r}16${a} r8 ${r}8${a} ${r}8${a} r8 ${r}8${a} ${r}8${a}`;
    });
    const lead = MELODY.map((bar) => bar.map(([m, l]) => n(m) + L[l] + (l >= 6 ? '[vib:6,0.3,0.18]' : '')).join(' ')).join(' | ');
    // the echo: the tune an octave down, an eighth late, soft
    const echoNotes: string[] = [];
    MELODY.forEach((bar, bi) => {
        const flat: [number, number][] = [];
        if (bi === 0) flat.push([-1, 2]);
        else {
            const prev = MELODY[bi - 1]!;
            const last = prev[prev.length - 1]!;
            flat.push([last[0] - 12, 2]);
        }
        let used = 2;
        for (const [m, l] of bar) {
            const len = Math.min(l, 16 - used);
            if (len <= 0) break;
            flat.push([m - 12, len]);
            used += len;
        }
        echoNotes.push(flat.map(([m, l]) => (m < 0 ? 'r' : n(m)) + (L[l] ?? '16')).join(' '));
    });
    // the strings hold the chord's third, high, one bar each
    const strings = bars((c) => n(c.root + 24 + third(c) + (c.root < 34 ? 12 : 0)) + '1[vib:5,0.2,0.3]');
    // brass stabs on the off-beats: the danger
    const brass = bars((c) => {
        const s = n(c.root + 24);
        const a = c.minor ? '[arp:0,3,7]' : '[arp:0,4,7]';
        return `r8 ${s}8${a} r4 r8 ${s}8${a} r8 ${s}8${a}`;
    });
    // bells in sixteenths up and down the chord: full speed
    const bells = bars((c) => {
        const t = third(c);
        const steps = [0, t, 7, 12, 7, t, 0, t, 7, 12, 12 + t, 12, 7, t, 7, 12];
        return steps.map((s, i) => n(c.root + 36 + s) + (i === 0 ? '16' : '')).join(' ');
    });
    const beat = '@kick x8 @hat x @snare x @hat x @kick x @kick x @snare x @hat x';
    const fill = '@snare x16 x x x @kick x8 @snare x @snare x16 x x x @crash x4';
    const drums = CHORDS.map((_, i) => (i % 8 === 7 ? fill : beat)).join(' | ');

    return {
        format: 1,
        chip: 'genesis',
        tempo: CADEJO_TEMPO,
        meter: [4, 4],
        voices: {
            fm1: { notes: '@fm-bass ' + bass, volume: 0.85, pan: 0 },
            fm2: { notes: '@dist-guitar ' + guitar, volume: 0.42, pan: -0.35 },
            fm3: { notes: '@fm-lead ' + lead, volume: 0.55, pan: 0.1 },
            fm4: { notes: '@fm-strings ' + strings, volume: 0.45, pan: 0.3 },
            fm5: { notes: '@fm-brass ' + brass, volume: 0.5, pan: 0.25 },
            fm6: { notes: '@fm-bell ' + bells, volume: 0.32, pan: -0.25 },
            psg1: { notes: '@soft ' + echoNotes.join(' | '), volume: 0.22, pan: 0.45 },
            psgNoise: { notes: drums, volume: 0.5 },
        },
    } as TSongDoc;
};

/** Each place's key, in semitones from D minor. */
export const BIOME_KEY = [0, 2, -2, 3];
