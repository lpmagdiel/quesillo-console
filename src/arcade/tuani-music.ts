// The music of COPA TUANI, written as notes for the engine's SNES voices: a fiesta tune led by
// two marimbas in thirds, as the marimbas of Masaya play, over a bass that walks like a cumbia's,
// strummed guitar, strings and drums. One song for every track: the race sets its key and tempo
// (each track its own) and brings layers in and out (the strings on the starting grid, the second
// marimba once the race is on, the tempo up on the last lap).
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
const G: TChord = { root: 43, minor: false };
const C: TChord = { root: 48, minor: false };
const D: TChord = { root: 50, minor: false };
const Em: TChord = { root: 40, minor: true };
/** Sixteen bars in G major. */
const CHORDS: TChord[] = [G, C, D, G, G, C, D, D, Em, C, D, G, C, D, G, G];

/** The tune, bar by bar, in [note, sixteenths]. */
const MELODY: [number, number][][] = [
    [[74, 4], [71, 2], [74, 2], [79, 4], [78, 2], [76, 2]],
    [[76, 6], [74, 2], [72, 4], [76, 4]],
    [[74, 2], [72, 2], [71, 2], [69, 2], [66, 4], [69, 4]],
    [[67, 8], [71, 4], [74, 4]],
    [[74, 4], [71, 2], [74, 2], [79, 4], [81, 2], [83, 2]],
    [[84, 6], [83, 2], [81, 4], [79, 4]],
    [[78, 2], [79, 2], [81, 2], [78, 2], [74, 4], [72, 4]],
    [[74, 12], [69, 4]],
    [[79, 4], [76, 2], [79, 2], [83, 4], [79, 4]],
    [[81, 4], [79, 2], [76, 2], [72, 8]],
    [[74, 2], [76, 2], [78, 2], [79, 2], [81, 4], [78, 4]],
    [[79, 8], [74, 4], [71, 4]],
    [[76, 4], [79, 4], [84, 4], [83, 2], [81, 2]],
    [[81, 4], [78, 4], [74, 4], [76, 2], [78, 2]],
    [[79, 6], [74, 2], [71, 4], [74, 4]],
    [[79, 12], [67, 4]],
];

/** G major's notes: a third under a note is two of them down. */
const SCALE = [7, 9, 11, 0, 2, 4, 6];
const thirdBelow = (m: number) => {
    const k = SCALE.indexOf(m % 12);
    if (k < 0) return m - 3;
    const to = SCALE[(k - 2 + 7) % 7]!;
    let d = (m % 12) - to;
    if (d <= 0) d += 12;
    return m - d;
};
const bars = (f: (c: TChord, i: number) => string) => CHORDS.map(f).join(' | ');

/** Which voice each layer is. */
export const LAYER = { lead: 's1', second: 's2', bass: 's3', guitar: 's4', strings: 's5', kick: 's6', snare: 's7', shaker: 's8' } as const;
export const TUANI_TEMPO = 138;
/** Each track's key (semitones from G) and tempo. */
export const TRACK_MUSIC: Record<string, { key: number; tempo: number }> = {
    playa: { key: 0, tempo: 138 },
    granada: { key: -2, tempo: 132 },
    cafetal: { key: 2, tempo: 142 },
    volcan: { key: -3, tempo: 150 },
};

export const tuaniSong = (): TSongDoc => {
    const lead = MELODY.map((bar) => bar.map(([m, l]) => n(m) + L[l]).join(' ')).join(' | ');
    const second = MELODY.map((bar) => bar.map(([m, l]) => n(thirdBelow(m)) + L[l]).join(' ')).join(' | ');
    // the bass: root held, the fifth, root, fifth: a cumbia's walk
    const bass = bars((c) => `${n(c.root)}4. ${n(c.root + 7)}8 ${n(c.root)}4 ${n(c.root + 7)}4`);
    // the guitar strums on the off-beats
    const guitar = bars((c) => {
        const r = n(c.root + 12);
        const a = c.minor ? '[arp:0,3,7]' : '[arp:0,4,7]';
        return `r8 ${r}8${a} r8 ${r}8${a} r8 ${r}8${a} r8 ${r}16${a} ${r}16${a}`;
    });
    // the strings hold the chord's third, high, a bar each
    const strings = bars((c) => n(c.root + 24 + (c.minor ? 3 : 4)) + '1');
    const kick = bars(() => '@drum-kick c4 c4 c4 c4');
    const snare = bars((_, i) => (i % 4 === 3 ? '@drum-snare r4 c4 r4 c8 c16 c16' : '@drum-snare r4 c4 r4 c4'));
    // the shaker (a güiro's scrape): sixteenths, the off ones louder
    const shaker = bars(() => '@drum-clap ' + Array.from({ length: 8 }, () => "c''16 r16").join(' '));
    return {
        format: 1,
        chip: 'snes',
        tempo: TUANI_TEMPO,
        meter: [4, 4],
        voices: {
            s1: { notes: '@marimba ' + lead, volume: 0.75, pan: 0.1 },
            s2: { notes: '@marimba ' + second, volume: 0.5, pan: -0.25 },
            s3: { notes: '@synth-bass ' + bass, volume: 0.8, pan: 0 },
            s4: { notes: '@guitar ' + guitar, volume: 0.4, pan: -0.4 },
            s5: { notes: '@strings ' + strings, volume: 0.35, pan: 0.35 },
            s6: { notes: kick, volume: 0.6 },
            s7: { notes: snare, volume: 0.45, pan: 0.1 },
            s8: { notes: shaker, volume: 0.16, pan: 0.45 },
        },
    } as TSongDoc;
};
