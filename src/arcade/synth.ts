// Sound effects worked out sample by sample, for the sounds no preset makes: laser zaps, a machine
// gun, deep explosions with a thump, a power-up arpeggio, a boss siren.
const RATE = 22050;

type TVoice = {
    /** Seconds. */
    len: number;
    /** Frequency over time (0 to 1 through the sound). */
    freq?: (t: number) => number;
    wave?: 'square' | 'saw' | 'tri' | 'sine';
    duty?: number;
    /** How much noise is mixed in, over time. */
    noise?: (t: number) => number;
    /** Low-pass on the noise, 0 to 1 (1 lets everything through), over time. */
    noiseTone?: (t: number) => number;
    /** Volume over time. */
    env?: (t: number) => number;
    vol?: number;
};

export const sound = (...voices: TVoice[]) => {
    const len = Math.max(...voices.map((v) => v.len));
    const samples = new Float32Array(Math.ceil(len * RATE));
    let seed = 12345;
    const rnd = () => {
        seed = (seed * 1103515245 + 12345) & 0x7fffffff;
        return (seed / 0x7fffffff) * 2 - 1;
    };
    for (const v of voices) {
        let phase = 0;
        let lp = 0;
        const n = Math.ceil(v.len * RATE);
        for (let i = 0; i < n; i++) {
            const t = i / n;
            let s = 0;
            if (v.freq) {
                phase += v.freq(t) / RATE;
                const ph = phase % 1;
                const w = v.wave ?? 'square';
                s =
                    w === 'square' ? (ph < (v.duty ?? 0.5) ? 1 : -1)
                    : w === 'saw' ? ph * 2 - 1
                    : w === 'tri' ? 1 - 4 * Math.abs(ph - 0.5)
                    : Math.sin(ph * Math.PI * 2);
            }
            if (v.noise) {
                const k = v.noiseTone ? v.noiseTone(t) : 1;
                lp += (rnd() - lp) * k;
                s = s * (1 - v.noise(t)) + lp * v.noise(t) * (1 + (1 - k) * 2);
            }
            const env = v.env ? v.env(t) : 1 - t;
            samples[i]! += s * env * (v.vol ?? 0.3);
        }
    }
    // a tiny fade at both ends so nothing clicks
    const f = Math.min(64, samples.length >> 2);
    for (let i = 0; i < f; i++) {
        samples[i]! *= i / f;
        samples[samples.length - 1 - i]! *= i / f;
    }
    for (let i = 0; i < samples.length; i++) samples[i] = Math.max(-1, Math.min(1, samples[i]!));
    return { samples, sampleRate: RATE };
};

export const decay = (k: number) => (t: number) => Math.pow(1 - t, k);
export const sweep = (a: number, b: number, k = 1) => (t: number) => a + (b - a) * Math.pow(t, k);

export const SFX = {
    rifle: () =>
        sound(
            { len: 0.09, freq: sweep(1400, 380, 0.6), duty: 0.25, env: decay(1.5), vol: 0.16 },
            { len: 0.05, noise: () => 1, noiseTone: () => 0.6, env: decay(2), vol: 0.22 },
        ),
    abanico: () =>
        sound(
            { len: 0.14, freq: sweep(900, 180, 0.5), duty: 0.5, env: decay(1.3), vol: 0.14 },
            { len: 0.12, noise: () => 1, noiseTone: () => 0.35, env: decay(1.5), vol: 0.3 },
        ),
    laser: () =>
        sound(
            { len: 0.22, freq: (t) => 2200 - 1700 * Math.pow(t, 0.4) + Math.sin(t * 90) * 60, wave: 'saw', env: decay(1.2), vol: 0.12 },
            { len: 0.22, freq: (t) => 1100 - 850 * Math.pow(t, 0.4), wave: 'sine', env: decay(1), vol: 0.18 },
        ),
    metralla: () =>
        sound(
            { len: 0.05, freq: sweep(700, 220), duty: 0.125, env: decay(2), vol: 0.13 },
            { len: 0.045, noise: () => 1, noiseTone: () => 0.8, env: decay(2.5), vol: 0.22 },
        ),
    enemyShot: () => sound({ len: 0.16, freq: sweep(620, 160, 0.7), wave: 'tri', env: decay(1.4), vol: 0.35 }),
    hit: () =>
        sound(
            { len: 0.05, noise: () => 1, noiseTone: () => 0.9, env: decay(2), vol: 0.25 },
            { len: 0.05, freq: sweep(300, 120), wave: 'square', duty: 0.25, env: decay(2), vol: 0.1 },
        ),
    clank: () =>
        sound(
            { len: 0.08, freq: sweep(2400, 1900), wave: 'square', duty: 0.125, env: decay(2.5), vol: 0.1 },
            { len: 0.04, noise: () => 1, noiseTone: () => 0.95, env: decay(3), vol: 0.15 },
        ),
    boomSmall: () =>
        sound(
            { len: 0.45, noise: () => 1, noiseTone: (t) => 0.5 - t * 0.45, env: decay(1.6), vol: 0.42 },
            { len: 0.25, freq: sweep(140, 40), wave: 'sine', env: decay(1.2), vol: 0.5 },
        ),
    boomBig: () =>
        sound(
            { len: 1.3, noise: () => 1, noiseTone: (t) => 0.35 - t * 0.32, env: (t) => (t < 0.03 ? t / 0.03 : Math.pow(1 - t, 1.8)), vol: 0.5 },
            { len: 0.7, freq: sweep(110, 28), wave: 'sine', env: decay(1), vol: 0.6 },
            { len: 0.12, noise: () => 1, noiseTone: () => 1, env: decay(2), vol: 0.3 },
        ),
    jump: () => sound({ len: 0.14, freq: sweep(220, 520, 0.6), duty: 0.25, env: decay(1.2), vol: 0.22 }),
    land: () => sound({ len: 0.06, noise: () => 1, noiseTone: () => 0.15, env: decay(2), vol: 0.3 }),
    powerup: () =>
        sound(
            ...[0, 4, 7, 12, 16].map((k, i) => ({
                len: 0.07 * (i + 1) + 0.12,
                freq: (t: number) => (t * (0.07 * (i + 1) + 0.12) < 0.07 * i ? 0 : 523 * Math.pow(2, k / 12)),
                duty: 0.25,
                env: (t: number) => (t * (0.07 * (i + 1) + 0.12) < 0.07 * i ? 0 : Math.pow(1 - t, 0.6)),
                vol: 0.16,
            })),
        ),
    capsule: () => sound({ len: 0.3, freq: (t) => 700 + Math.sin(t * 60) * 200, duty: 0.25, env: decay(1), vol: 0.2 }),
    death: () =>
        sound(
            { len: 0.8, freq: (t) => 640 * Math.pow(0.1, t) * (1 + 0.08 * Math.sin(t * 80)), duty: 0.5, env: decay(0.8), vol: 0.16 },
            { len: 0.4, noise: () => 1, noiseTone: () => 0.3, env: decay(1.5), vol: 0.35 },
        ),
    siren: () =>
        sound({ len: 1.6, freq: (t) => (Math.floor(t * 8) % 2 ? 660 : 440), duty: 0.5, wave: 'square', env: (t) => Math.min(1, t * 20) * (1 - t * 0.4), vol: 0.2 }),
    roar: () =>
        sound(
            { len: 0.9, freq: (t) => 70 + Math.sin(t * 40) * 18 + t * 20, wave: 'saw', env: (t) => Math.sin(t * Math.PI), vol: 0.35 },
            { len: 0.9, noise: () => 1, noiseTone: () => 0.08, env: (t) => Math.sin(t * Math.PI), vol: 0.35 },
        ),
    clear: () =>
        sound(
            ...[0, 4, 7, 12, 7, 12, 16, 19].map((k, i) => ({
                len: 0.11 * (i + 1) + (i === 7 ? 0.5 : 0.1),
                freq: (t: number) => (t * (0.11 * (i + 1) + (i === 7 ? 0.5 : 0.1)) < 0.11 * i ? 0 : 392 * Math.pow(2, k / 12)),
                duty: 0.25,
                env: (t: number) => (t * (0.11 * (i + 1) + (i === 7 ? 0.5 : 0.1)) < 0.11 * i ? 0 : Math.pow(1 - t, 0.5)),
                vol: 0.16,
            })),
        ),
};
