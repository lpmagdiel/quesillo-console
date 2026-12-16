// Background music, composed in code: every zone has its key, chords, tempo and drums, and the
// melody on top is made up from a seed, so each level plays a tune of its own (procedural, like
// the levels). Played by the engine's NES-style synthesizer.
import type { TSongDoc } from 'nacatamalon';
import { createRng } from './world/map';

type TChord = [offset: number, quality: 'M' | 'm'];

export type TTheme = {
    /** MIDI note of the key's root, around the bass register. */
    root: number;
    minor: boolean;
    tempo: number;
    chords: [TChord, TChord, TChord, TChord];
    drums: 'drive' | 'groove' | 'march' | 'sparse' | 'none';
    duty: 0.125 | 0.25 | 0.5;
};

const NAMES = ['c', 'c#', 'd', 'd#', 'e', 'f', 'f#', 'g', 'g#', 'a', 'a#', 'b'];
/** MIDI to the song notation: 60 is middle C (`c`), 72 is `c'`, 48 is `c,`. */
const note = (midi: number) => {
    const octave = Math.floor(midi / 12) - 5;
    return NAMES[((midi % 12) + 12) % 12] + (octave > 0 ? "'".repeat(octave) : ','.repeat(-octave));
};
/** Length in eighths to the notation. */
const LEN: Record<number, string> = { 1: '8', 2: '4', 3: '4.', 4: '2', 6: '2.', 8: '1' };

const MAJOR = [0, 2, 4, 5, 7, 9, 11];
const MINOR = [0, 2, 3, 5, 7, 8, 10];

const RHYTHMS = [
    [2, 2, 2, 2],
    [1, 1, 2, 1, 1, 2],
    [3, 1, 2, 2],
    [1, 1, 1, 1, 2, 2],
    [2, 1, 1, 4],
    [4, 2, 2],
    [1, 1, 2, 4],
    [2, 2, 1, 1, 2],
];
const ENDINGS = [[2, 2, 4], [4, 4], [3, 1, 4], [8]];

const DRUMS: Record<TTheme['drums'], string> = {
    // kick low, snare in the middle, hats high
    drive: "c,8 c''8 a8 c''8 c,8 c,8 a8 c''8",
    groove: "c,8 r8 a8 c''16 c''16 r8 c,8 a8 c''8",
    march: "c,4 a8 a8 c,4 a8 c''8",
    sparse: "c,2 a4 r4",
    none: 'r1',
};

/** One theme's song; `seed` decides the melody. */
export const composeSong = (theme: TTheme, seed: number, tempoScale = 1): TSongDoc => {
    const rng = createRng(seed * 7919 + 17);
    const scale = theme.minor ? MINOR : MAJOR;
    const top = theme.root + 36;
    // every note of the scale in the melody's range
    const pitches: number[] = [];
    for (let m = top - 3; m <= top + 15; m++) if (scale.includes((((m - theme.root) % 12) + 12) % 12)) pitches.push(m);
    const chordTones = (c: TChord) => {
        const third = c[1] === 'm' ? 3 : 4;
        return [0, third, 7].map((t) => (((theme.root + c[0] + t) % 12) + 12) % 12);
    };

    let last = pitches.indexOf(pitches.find((p) => p >= top) ?? pitches[0]!);
    const bar = (chord: TChord, rhythm: number[]) => {
        const tones = chordTones(chord);
        return rhythm
            .map((len, i) => {
                if (i > 0 && len === 1 && rng.next() < 0.12) return 'r' + LEN[len];
                if (i === 0 || len >= 4) {
                    // strong beats land on a chord tone near the last note
                    let best = last;
                    let bestD = 99;
                    pitches.forEach((p, k) => {
                        const d = Math.abs(k - last) + rng.next() * 1.5;
                        if (tones.includes(p % 12) && d < bestD) {
                            best = k;
                            bestD = d;
                        }
                    });
                    last = best;
                } else {
                    last = Math.max(0, Math.min(pitches.length - 1, last + rng.pick([-2, -1, -1, 1, 1, 2, 0])));
                }
                const vib = len >= 4 ? '[vib:6,0.25,0.15]' : '';
                return note(pitches[last]!) + LEN[len] + vib;
            })
            .join(' ');
    };

    const r1 = rng.pick(RHYTHMS);
    const r2 = rng.pick(RHYTHMS);
    const r3 = rng.pick(RHYTHMS);
    const c = theme.chords;
    // a phrase and its answer: bars 5-6 repeat 1-2, 7-8 close on the key
    const start = last;
    const b1 = bar(c[0], r1);
    const b2 = bar(c[1], r2);
    const b3 = bar(c[2], r3);
    const b4 = bar(c[3], rng.pick(ENDINGS));
    last = start;
    const b7 = bar(c[2], rng.pick(RHYTHMS));
    const b8 = bar(c[3], rng.pick(ENDINGS));
    const melody = [b1, b2, b3, b4, b1, b2, b7, b8].join(' | ');

    const bassBar = (ch: TChord) => {
        const r = theme.root + ch[0];
        const lo = note(r);
        const fifth = note(r + 7);
        const oct = note(r + 12);
        return `${lo}8 ${lo}8 r8 ${lo}8 ${fifth}8 ${lo}8 ${oct}8 ${fifth}8`;
    };
    const bass = [...c, ...c].map(bassBar).join(' | ');

    const chordBar = (ch: TChord) => {
        const r = note(theme.root + 24 + ch[0]);
        const arp = ch[1] === 'm' ? '[arp:0,3,7]' : '[arp:0,4,7]';
        return `${r}2${arp}[vol:6] ${r}4${arp}[vol:5] ${r}4${arp}[vol:4]`;
    };
    const harmony = [...c, ...c].map(chordBar).join(' | ');
    const drums = Array(8).fill(DRUMS[theme.drums]).join(' | ');

    return {
        format: 1,
        tempo: Math.round(theme.tempo * tempoScale),
        meter: [4, 4],
        voices: {
            pulse1: { notes: melody, duty: theme.duty, volume: 0.55 },
            pulse2: { notes: harmony, duty: 0.125, volume: 0.35 },
            triangle: { notes: bass, volume: 0.8 },
            noise: { notes: drums, volume: theme.drums === 'none' ? 0 : 0.35 },
        },
    };
};

/** Each body zone, in the order of ZONES. */
export const ZONE_THEMES: TTheme[] = [
    // bloodstream: A minor, urgent, a pulse
    { root: 45, minor: true, tempo: 144, chords: [[0, 'm'], [8, 'M'], [10, 'M'], [7, 'm']], drums: 'drive', duty: 0.25 },
    // lungs: D minor, airy, slower
    { root: 50, minor: true, tempo: 118, chords: [[0, 'm'], [5, 'M'], [0, 'm'], [10, 'M']], drums: 'sparse', duty: 0.5 },
    // gut: E minor, funky
    { root: 40, minor: true, tempo: 128, chords: [[0, 'm'], [8, 'M'], [10, 'M'], [7, 'M']], drums: 'groove', duty: 0.25 },
    // lymph node: C minor, a march to battle
    { root: 48, minor: true, tempo: 150, chords: [[0, 'm'], [8, 'M'], [10, 'M'], [7, 'M']], drums: 'march', duty: 0.125 },
    // brain: F# minor, eerie
    { root: 42, minor: true, tempo: 104, chords: [[0, 'm'], [8, 'M'], [5, 'm'], [7, 'M']], drums: 'sparse', duty: 0.5 },
];

export const TITLE_THEME: TTheme = { root: 48, minor: false, tempo: 126, chords: [[0, 'M'], [7, 'M'], [9, 'm'], [5, 'M']], drums: 'groove', duty: 0.25 };
export const GAMEOVER_THEME: TTheme = { root: 45, minor: true, tempo: 84, chords: [[0, 'm'], [8, 'M'], [3, 'M'], [7, 'M']], drums: 'none', duty: 0.5 };

/** The console's game-select menu. */
export const MENU_THEME: TTheme = { root: 43, minor: false, tempo: 112, chords: [[0, 'M'], [5, 'M'], [9, 'm'], [7, 'M']], drums: 'sparse', duty: 0.25 };
/** Mitosis: bright and busy, a puzzle that keeps moving. */
export const MITOSIS_THEME: TTheme = { root: 50, minor: false, tempo: 138, chords: [[0, 'M'], [9, 'm'], [5, 'M'], [7, 'M']], drums: 'groove', duty: 0.125 };
/** Tanquetas: a minor march. */
export const TANQUETAS_THEME: TTheme = { root: 41, minor: true, tempo: 132, chords: [[0, 'm'], [10, 'M'], [8, 'M'], [7, 'M']], drums: 'march', duty: 0.25 };
/** Robanavidad: a bright chase in a major key, with sleigh-bell hats. */
export const ROBANAVIDAD_THEME: TTheme = { root: 46, minor: false, tempo: 152, chords: [[0, 'M'], [5, 'M'], [7, 'M'], [0, 'M']], drums: 'drive', duty: 0.25 };
/** Volcanazo: a driving minor groove, like a run down loose ash. */
export const VOLCANAZO_THEME: TTheme = { root: 40, minor: true, tempo: 146, chords: [[0, 'm'], [5, 'm'], [10, 'M'], [7, 'M']], drums: 'groove', duty: 0.125 };
/** Carreta Nahualt: slow, minor and creepy, with a limping march. */
export const CARRETA_THEME: TTheme = { root: 38, minor: true, tempo: 96, chords: [[0, 'm'], [8, 'M'], [1, 'M'], [7, 'M']], drums: 'march', duty: 0.5 };
/** Comando Pitahaya: a fast minor drive for a run-and-gun. */
// Nacatamales al Vuelo: a bright feria tune.
export const ALVUELO_THEME: TTheme = { root: 48, minor: false, tempo: 144, chords: [[0, 'M'], [5, 'M'], [7, 'M'], [9, 'm']], drums: 'groove', duty: 0.25 };
export const COMANDO_THEME: TTheme = { root: 45, minor: true, tempo: 164, chords: [[0, 'm'], [10, 'M'], [8, 'M'], [7, 'M']], drums: 'drive', duty: 0.25 };
/** Chocoyos en Fila: bright and quick, like a flock chattering over the lagoon. */
export const CHOCOYOS_THEME: TTheme = { root: 50, minor: false, tempo: 140, chords: [[0, 'M'], [9, 'm'], [2, 'm'], [7, 'M']], drums: 'groove', duty: 0.25 };
/** Sal y Ceniza: slow, minor, a march like a funeral band's, for the night in the cemetery. */
export const SALCENIZA_THEME: TTheme = { root: 38, minor: true, tempo: 88, chords: [[0, 'm'], [1, 'M'], [8, 'M'], [7, 'M']], drums: 'sparse', duty: 0.5 };
/** Jocotes en Raya: an easy-going market evening, warm and unhurried, so the players can think. */
/** Toros Mecánicos: a brassy fiesta tune, quick and bright, for the bull ride. */
export const TORO_THEME: TTheme = { root: 46, minor: false, tempo: 156, chords: [[0, 'M'], [5, 'M'], [7, 'M'], [0, 'M']], drums: 'drive', duty: 0.25 };
// Bloques del Mercado: bright and bouncy, a market morning
export const BLOQUES_THEME: TTheme = { root: 52, minor: false, tempo: 132, chords: [[0, 'M'], [5, 'M'], [2, 'm'], [7, 'M']], drums: 'groove', duty: 0.25 };
export const RAYA_THEME: TTheme = { root: 53, minor: false, tempo: 108, chords: [[0, 'M'], [9, 'm'], [5, 'M'], [7, 'M']], drums: 'groove', duty: 0.5 };
