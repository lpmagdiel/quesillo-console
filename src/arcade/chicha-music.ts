// The music of Agitá la Chicha, composed in code: sones in 3/4 for marimba, the way a marimba trio
// plays them at a verbena. The tune in parallel thirds (the marimba's own sound), the low keys on the
// first beat of each bar and a guitar strumming on the second and third, long notes rolled (tremolo).
// Played by the engine's SNES synth, with its marimba sample.
//
// The chart, the shakes the player has to make, is written together with the tune: every shake falls
// on a marimba note, so the player shakes to what they hear. Each tanda (song) has its key, tempo and
// seed; the higher the level, the more kinds of shake it asks for.
import type { TSongDoc } from 'nacatamalon';
import { createRng } from '../world/map';

export type TGolpe = 'suave' | 'media' | 'fuerte';
export type TCueKind = TGolpe | 'tremolo' | 'quieto';
/** One thing the player has to do: on `beat`, for `len` beats (tremolo and quieto). */
export type TCue = { beat: number; kind: TCueKind; len: number };

export type TTanda = {
    doc: TSongDoc;
    cues: TCue[];
    /** Beats of the whole song, the closing bar included. */
    beats: number;
    /** Beats before the first shake (the band's count-in). */
    intro: number;
    tempo: number;
};

type TChord = [offset: number, quality: 'M' | 'm'];

/** One tanda: what it sounds like and how hard it is (`nivel` 0..4 unlocks the kinds of shake). */
export type TReceta = {
    root: number;
    minor: boolean;
    tempo: number;
    nivel: number;
    seed: number;
};

const NAMES = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
/** MIDI to the song notation: 60 is middle C (`c`), 72 is `c'`, 48 is `c,`. */
const note = (midi: number) => {
    const octave = Math.floor(midi / 12) - 5;
    return NAMES[((midi % 12) + 12) % 12] + (octave > 0 ? "'".repeat(octave) : ','.repeat(-octave));
};
/** A note `len` eighths long, tied where no single length fits. */
const LEN: Record<number, string> = { 1: '8', 2: '4', 3: '4.', 4: '2', 6: '2.' };
const held = (n: string, len: number, fx = '') => (LEN[len] ? n + LEN[len] + fx : n + '2~ ' + n + LEN[len - 4]);
const rest = (len: number) => (LEN[len] ? 'r' + LEN[len] : 'r2 r' + LEN[len - 4]);
/** A rolled note: sixteenths, every other one softer, like two mallets. */
const roll = (n: string, len: number) =>
    Array.from({ length: len * 2 }, (_, i) => n + '16' + (i % 2 ? '[vol:10]' : '[vol:14]')).join(' ');

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];

const I: TChord = [0, 'M'];
const IV: TChord = [5, 'M'];
const V: TChord = [7, 'M'];
const vi: TChord = [9, 'm'];
const ii: TChord = [2, 'm'];
const i_: TChord = [0, 'm'];
const iv: TChord = [5, 'm'];
const VI: TChord = [8, 'M'];
const III: TChord = [3, 'M'];

const PROGS_MAJOR_A = [
    [I, I, V, V, V, V, I, I],
    [I, I, IV, IV, V, V, I, I],
    [I, IV, I, V, I, IV, V, I],
];
const PROGS_MAJOR_B = [
    [IV, IV, I, I, V, V, I, I],
    [vi, vi, ii, ii, V, V, I, I],
    [IV, IV, I, vi, ii, V, I, I],
];
const PROGS_MINOR_A = [
    [i_, i_, V, V, V, V, i_, i_],
    [i_, iv, i_, V, i_, iv, V, i_],
];
const PROGS_MINOR_B = [
    [III, III, VI, VI, iv, V, i_, i_],
    [iv, iv, i_, i_, VI, V, i_, i_],
];

/**
 * The shape of one bar of the chart, in beats of the bar (0, 1, 2; 1.5 is the "and" of beat 2).
 * `T` is a rolled bar (tremolo), `Q` a bar to hold still, `-` a bar with nothing to do.
 */
type TBar = number[] | 'T' | 'TT' | 'T2' | 'Q' | '-';

/** Which bar shapes each level can ask for, with weights. */
const POOL: [TBar, number][][] = [
    // 0: one shake a bar, now and then two
    [[[0], 6], [[0, 2], 2], ['-', 1]],
    // 1: two a bar, soft ones on the third beat
    [[[0], 4], [[0, 2], 4], [[0, 1.5], 1], ['-', 1]],
    // 2: rolls
    [[[0], 3], [[0, 2], 4], [[0, 1.5], 2], ['T', 2], ['-', 0.5]],
    // 3: hold still
    [[[0], 3], [[0, 2], 4], [[0, 1.5], 2], ['T', 1.5], ['Q', 1.5], [[0, 1, 2], 1]],
    // 4: everything, faster
    [[[0], 2], [[0, 2], 4], [[0, 1.5], 3], [[0, 1, 2], 2], ['T', 1.5], ['TT', 1], ['Q', 1.5]],
];

export const componerTanda = (r: TReceta): TTanda => {
    const rng = createRng(r.seed * 7919 + 31);
    const scale = r.minor ? MINOR : MAJOR;
    const pickW = <T,>(list: [T, number][]) => {
        const total = list.reduce((s, [, w]) => s + w, 0);
        let x = rng.next() * total;
        for (const [v, w] of list) if ((x -= w) <= 0) return v;
        return list[list.length - 1]![0];
    };

    // every note of the scale from a fifth under the key to past the octave
    const pitches: number[] = [];
    for (let m = r.root - 9; m <= r.root + 17; m++) if (scale.includes((((m - r.root) % 12) + 12) % 12)) pitches.push(m);
    const tonicIdx = pitches.indexOf(r.root);
    const tones = (c: TChord) => [0, c[1] === 'm' ? 3 : 4, 7].map((t) => (((r.root + c[0] + t) % 12) + 12) % 12);

    const progA = rng.pick(r.minor ? PROGS_MINOR_A : PROGS_MAJOR_A);
    const progB = rng.pick(r.minor ? PROGS_MINOR_B : PROGS_MAJOR_B);
    const intro: TChord[] = [progA[0]!, r.minor ? V : V];
    // A B A, then the closing bar
    const body: TChord[] = [...progA, ...progB, ...progA];
    const INTRO = intro.length;

    // the chart's bar shapes: the A sections share theirs, so the tune and the shakes come back
    const pool = POOL[Math.max(0, Math.min(4, r.nivel))]!;
    const shapesA: TBar[] = [];
    const shapesB: TBar[] = [];
    const fill = (out: TBar[]) => {
        for (let b = 0; b < 8; b++) {
            // the phrase starts and ends on a plain shake
            if (b === 0 || b === 7) {
                out.push([0]);
                continue;
            }
            let s = pickW(pool);
            // a two-bar roll needs room before the phrase ends
            if (s === 'TT' && b >= 5) s = 'T';
            // never two still bars or two rolls in a row
            const prev = out[b - 1];
            if ((s === 'Q' || s === 'T' || s === 'TT') && (prev === 'Q' || prev === 'T' || prev === 'TT' || prev === 'T2')) s = [0, 2];
            out.push(s);
            if (s === 'TT') {
                out.push('T2');
                b++;
            }
        }
    };
    fill(shapesA);
    fill(shapesB);
    // the last A plays the first one's shapes, a little busier at the end
    const shapes: TBar[] = [...shapesA, ...shapesB, ...shapesA];

    const cues: TCue[] = [];
    const mel: string[] = [];
    const har: string[] = [];
    let last = tonicIdx + 2;

    const strength = (barInPhrase: number, beatInBar: number): TGolpe => {
        if (r.nivel === 0) return 'media';
        if (beatInBar > 0) return 'suave';
        if (barInPhrase % 4 === 0) return 'fuerte';
        return rng.next() < 0.2 ? 'fuerte' : 'media';
    };

    // the melody for one bar: onsets in eighths (0..5), chord tones on the shakes
    const melodyBar = (chord: TChord, onsets: number[], mustOn: Set<number>) => {
        const ct = tones(chord);
        const m: string[] = [];
        const h: string[] = [];
        if (onsets[0] !== 0) {
            m.push(rest(onsets[0]!));
            h.push(rest(onsets[0]!));
        }
        onsets.forEach((on, k) => {
            const len = (onsets[k + 1] ?? 6) - on;
            if (on === 0 || mustOn.has(on)) {
                let best = last;
                let bestD = 99;
                pitches.forEach((p, idx) => {
                    if (idx < 2) return;
                    const d = Math.abs(idx - last) + rng.next() * 1.6;
                    if (ct.includes(p % 12) && d < bestD) {
                        best = idx;
                        bestD = d;
                    }
                });
                last = best;
            } else last = Math.max(2, Math.min(pitches.length - 1, last + rng.pick([-2, -1, -1, 1, 1, 2])));
            m.push(held(note(pitches[last]! + 12), len));
            h.push(held(note(pitches[last - 2]! + 12), len, '[vol:11]'));
        });
        return [m.join(' '), h.join(' ')];
    };

    const rollBar = (chord: TChord) => {
        const ct = tones(chord);
        let best = last;
        let bestD = 99;
        pitches.forEach((p, idx) => {
            if (idx < 2) return;
            const d = Math.abs(idx - last) + rng.next();
            if (ct.includes(p % 12) && d < bestD) {
                best = idx;
                bestD = d;
            }
        });
        last = best;
        return [roll(note(pitches[last]! + 12), 6), roll(note(pitches[last - 2]! + 12), 6)];
    };

    for (let b = 0; b < INTRO; b++) {
        mel.push(rest(6));
        har.push(rest(6));
    }
    body.forEach((chord, b) => {
        const shape = shapes[b]!;
        const at = (INTRO + b) * 3;
        const inPhrase = b % 8;
        if (shape === 'T' || shape === 'TT' || shape === 'T2') {
            if (shape !== 'T2') cues.push({ beat: at, kind: 'tremolo', len: shape === 'TT' ? 5.5 : 2.5 });
            const [m, h] = rollBar(chord);
            mel.push(m!);
            har.push(h!);
        } else if (shape === 'Q') {
            cues.push({ beat: at, kind: 'quieto', len: 3 });
            // a long note, let ring, while the player holds still
            const [m, h] = melodyBar(chord, [0], new Set());
            mel.push(m!);
            har.push(h!);
        } else if (shape === '-') {
            const extra = rng.next() < 0.5 ? [0, 2, 4] : [0, 3, 4];
            const [m, h] = melodyBar(chord, extra, new Set());
            mel.push(m!);
            har.push(h!);
        } else {
            const beats = shape as number[];
            const must = new Set(beats.map((x) => Math.round(x * 2)));
            for (const x of beats) cues.push({ beat: at + x, kind: strength(inPhrase, x), len: 0 });
            // fill in a few eighths between the shakes, for a tune that moves
            const on = new Set<number>([0, ...must]);
            for (let e = 1; e < 6; e++) if (!on.has(e) && rng.next() < (r.nivel >= 3 ? 0.3 : 0.22)) on.add(e);
            const [m, h] = melodyBar(chord, [...on].sort((a, c) => a - c), must);
            mel.push(m!);
            har.push(h!);
        }
    });
    // the closing bar: the key's note, struck hard and rolled
    const closeAt = (INTRO + body.length) * 3;
    cues.push({ beat: closeAt, kind: 'fuerte', len: 0 });
    last = tonicIdx;
    mel.push(note(pitches[tonicIdx]! + 12) + '4 ' + roll(note(pitches[tonicIdx]! + 12), 4));
    har.push(note(pitches[tonicIdx - 2]! + 12) + '4[vol:11] ' + roll(note(pitches[tonicIdx - 2]! + 12), 4));
    // and a bar of silence, so the song ends before it would go round again
    mel.push(rest(6));
    har.push(rest(6));

    const allChords = [...intro, ...body, r.minor ? i_ : I];
    const bass = allChords.map((c, k) => {
        const lo = r.root - 24 + c[0];
        const fifth = lo + 7 > r.root - 10 ? lo - 5 : lo + 7;
        return `${note(lo)}4 r4 ${note(k % 2 ? fifth : lo)}8[vol:9] r8`;
    });
    bass.push(rest(6));
    const chordVoice = (which: 1 | 2) =>
        [
            ...allChords.map((c) => {
                const t = c[1] === 'm' ? 3 : 4;
                const pc = r.root - 12 + c[0] + (which === 1 ? t : 7);
                const n = note(pc > r.root - 2 ? pc - 12 : pc);
                return `r4 ${n}4 ${n}4[vol:10]`;
            }),
            rest(6),
        ].join(' | ');
    // a soft kick on each bar's first beat (and on the "and" of the third, from the third level)
    const kick = [
        ...allChords.map((_, k) => (r.nivel >= 2 && k >= INTRO && k % 2 === 1 ? 'c4 r4 r8 c8[vol:8]' : 'c4 r2')),
        rest(6),
    ].join(' | ');

    const beats = (allChords.length + 1) * 3;
    return {
        tempo: r.tempo,
        intro: INTRO * 3,
        beats,
        cues,
        doc: {
            format: 1,
            chip: 'snes',
            tempo: r.tempo,
            meter: [3, 4],
            echo: { delay: 0.11, feedback: 0.3, volume: 0.18 },
            instruments: {
                mar: { sample: 'nacatamalon:marimba', echo: true, adsr: { release: 0.12 } },
            },
            voices: {
                s1: { notes: mel.join(' | '), instrument: 'mar', volume: 0.95, pan: -0.15 },
                s2: { notes: har.join(' | '), instrument: 'mar', volume: 0.7, pan: 0.2 },
                s3: { notes: bass.join(' | '), instrument: 'marimba', volume: 0.55 },
                s4: { notes: chordVoice(1), instrument: 'guitar', volume: 0.42, pan: 0.45 },
                s5: { notes: chordVoice(2), instrument: 'guitar', volume: 0.38, pan: 0.5 },
                s6: { notes: kick, instrument: 'drum-kick', volume: 0.5 },
            },
        },
    };
};

/** The title's tune: the first tanda's key, no chart. */
export const TITLE_RECETA: TReceta = { root: 65, minor: false, tempo: 138, nivel: 1, seed: 77 };
