// Frame-time monitor and adaptive quality, for games that push the device: it measures every
// frame, finds the screen's refresh rate, and moves a quality level down as soon as frames start
// to be dropped, and back up (carefully) when there is room again. A level that caused drops
// when it was tried is banned for a while, longer each time, so the quality never seesaws.

/** How many frames the monitor keeps, for the numbers it shows. */
const KEEP = 240;

export type TResumen = {
    /** Frames measured. */
    frames: number;
    /** Average frame time, in ms. */
    media: number;
    p50: number;
    p95: number;
    p99: number;
    max: number;
    /** Frames that took more than 1.5 refresh periods (a frame shown twice: a stutter), in %. */
    tirones: number;
    /** Frames per second, from the average. */
    fps: number;
};

export const createMonitor = () => {
    const times = new Float32Array(KEEP);
    let n = 0;
    let head = 0;
    let last = 0;
    /** Every frame since reset, for the long summary (a test run). */
    let all: number[] = [];
    let recording = false;
    /** The screen's refresh period, measured: the median of the first frames. */
    let refresh = 1000 / 60;
    const firsts: number[] = [];
    const sorted = new Float32Array(KEEP);

    const summary = (src: ArrayLike<number>, count: number): TResumen => {
        if (!count) return { frames: 0, media: 0, p50: 0, p95: 0, p99: 0, max: 0, tirones: 0, fps: 0 };
        const s = Array.prototype.slice.call(src, 0, count) as number[];
        s.sort((a, b) => a - b);
        let sum = 0;
        let late = 0;
        for (const t of s) {
            sum += t;
            if (t > Math.max(refresh, 1000 / 60) * 1.5) late++;
        }
        const at = (q: number) => s[Math.min(count - 1, Math.floor(q * count))]!;
        const media = sum / count;
        return { frames: count, media, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: s[count - 1]!, tirones: (late / count) * 100, fps: 1000 / media };
    };

    return {
        /** Call once a frame, at the same point of the frame. Returns the frame's time in ms. */
        tick: () => {
            const now = performance.now();
            const dt = last ? now - last : 0;
            last = now;
            if (dt <= 0 || dt > 1000) return 0; // the tab was away: not a frame
            times[head] = dt;
            head = (head + 1) % KEEP;
            n = Math.min(KEEP, n + 1);
            if (recording) all.push(dt);
            if (firsts.length < 90) {
                firsts.push(dt);
                if (firsts.length === 90) {
                    const s = [...firsts].sort((a, b) => a - b);
                    // the median of quiet frames is the refresh period (60 Hz, 120 Hz...)
                    refresh = Math.max(1000 / 165, Math.min(1000 / 30, s[Math.floor(s.length * 0.3)]!));
                    // snap to a common rate when close
                    for (const hz of [30, 60, 75, 90, 120, 144]) if (Math.abs(1000 / hz - refresh) < 1000 / hz * 0.08) refresh = 1000 / hz;
                }
            }
            return dt;
        },
        /** The last `frames` frames. */
        recent: (frames = KEEP): TResumen => {
            const c = Math.min(n, frames);
            for (let i = 0; i < c; i++) sorted[i] = times[(head - 1 - i + KEEP * 2) % KEEP]!;
            return summary(sorted, c);
        },
        /** Starts keeping every frame (for a test run's report). */
        record: () => {
            all = [];
            recording = true;
        },
        report: () => summary(all, all.length),
        get refresh() {
            return refresh;
        },
        /**
         * The time a frame may take: a 60 Hz frame. A faster screen (120 Hz) is not chased: 60
         * steady frames on it are smooth, and chasing 120 would cost the detail for little.
         */
        get budget() {
            return Math.max(refresh, 1000 / 60);
        },
        /** Forget the frame in progress (after a pause, a load), so it is not counted. */
        skip: () => {
            last = 0;
        },
    };
};

export type TMonitor = ReturnType<typeof createMonitor>;

/**
 * Moves a quality level between 0 and `top` to keep frames on time. `apply` is called with the
 * new level whenever it changes.
 */
export const createAdaptive = (opts: { top: number; start: number; apply: (level: number) => void; fixed?: boolean; max?: number }) => {
    let level = Math.max(0, Math.min(opts.fixed ? (opts.max ?? opts.top) : opts.top, opts.start));
    /** Seconds since the last change: the frames right after one are not judged. */
    let since = 0;
    /** Seconds with no dropped frame. */
    let calm = 0;
    /** Until when each level is banned (game seconds), and for how long the next ban lasts. */
    const bannedUntil = new Array<number>(opts.top + 1).fill(0);
    const banLength = new Array<number>(opts.top + 1).fill(20);
    let clock = 0;
    /** Frames in the current window, and how many of them were late. */
    let windowFrames = 0;
    let windowLate = 0;
    let windowTime = 0;
    /** A step up being tried: it is undone if frames drop soon after. */
    let probing = false;
    let changes = 0;

    const set = (to: number) => {
        if (to === level) return;
        level = to;
        since = 0;
        calm = 0;
        windowFrames = windowLate = 0;
        windowTime = 0;
        changes++;
        opts.apply(level);
    };

    return {
        get level() {
            return level;
        },
        get changes() {
            return changes;
        },
        /**
         * Force a level (a player's choice, a test): the automatic changes stop while `fixed`. It
         * can go past `top` up to `max` (an experimental level the automatic ladder never picks).
         */
        force: (to: number) => {
            set(Math.max(0, Math.min(opts.max ?? opts.top, to)));
        },
        fixed: !!opts.fixed,
        /**
         * Once a frame, with the frame's time in ms and the screen's refresh period. `busy` frames
         * (a scene loading, a pause menu) are not judged.
         */
        update(dt: number, refresh: number, busy = false) {
            if (dt <= 0) return;
            const s = dt / 1000;
            clock += s;
            since += s;
            if (this.fixed || busy || since < 0.75) return;
            windowFrames++;
            windowTime += s;
            const late = dt > refresh * 1.5;
            if (late) windowLate++;
            // a heavy stall (four frames lost at once) is acted on straight away
            const stall = dt > refresh * 4 && dt < 400;
            if (windowTime >= 0.5 || stall) {
                const ratio = windowLate / Math.max(1, windowFrames);
                if ((ratio > 0.06 || stall) && level > 0) {
                    // dropping frames: down now. A step up that did this is banned for a while.
                    if (probing) {
                        bannedUntil[level] = clock + banLength[level]!;
                        banLength[level] = Math.min(240, banLength[level]! * 2);
                    }
                    probing = false;
                    set(level - 1 - (ratio > 0.3 && level > 1 ? 1 : 0));
                    return;
                }
                if (ratio === 0) calm += windowTime;
                else calm = 0;
                windowFrames = windowLate = 0;
                windowTime = 0;
                if (probing && since > 3) probing = false; // the step up held
                // a long calm stretch: try one level up, unless that level is banned
                if (calm >= 4 && level < opts.top && clock >= bannedUntil[level + 1]!) {
                    probing = true;
                    set(level + 1);
                }
            }
        },
    };
};
