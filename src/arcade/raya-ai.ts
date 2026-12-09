// The board and the computer player for Jocotes en Raya: seven columns, six rows, pieces fall to
// the lowest free hole, and four in a line (across, up or slanted) wins.
//
// The computer searches the moves ahead (negamax with alpha-beta pruning, a transposition table
// and iterative deepening). The search runs a slice at a time, a few milliseconds each frame, so
// the game never freezes while the computer thinks.

export const COLS = 7;
export const ROWS = 6;
/** Who is in a hole: 0 empty, 1 the first player (jocotes), 2 the second (nancites). */
export type TPlayer = 1 | 2;

/** Every line of four holes on the board (69 of them), as hole indexes (col * ROWS + row, row 0 at the bottom). */
const WINDOWS: number[][] = [];
for (let c = 0; c < COLS; c++)
    for (let r = 0; r < ROWS; r++)
        for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]] as const) {
            const ec = c + dc * 3;
            const er = r + dr * 3;
            if (ec < 0 || ec >= COLS || er < 0 || er >= ROWS) continue;
            WINDOWS.push([0, 1, 2, 3].map((k) => (c + dc * k) * ROWS + (r + dr * k)));
        }
/** The windows each hole is part of. */
const WINDOWS_OF: number[][] = Array.from({ length: COLS * ROWS }, () => []);
WINDOWS.forEach((w, i) => w.forEach((h) => WINDOWS_OF[h]!.push(i)));
/** How many lines of four go through each hole: the middle ones are worth more. */
const HOLE_WORTH = WINDOWS_OF.map((w) => w.length);

const ORDER = [3, 2, 4, 1, 5, 0, 6];

// zobrist keys in two 26-bit halves, so a key fits a plain number exactly
const rand26 = (() => {
    let s = 0x2f6b1d;
    return () => {
        s = (s * 1103515245 + 12345) & 0x7fffffff;
        return s & 0x3ffffff;
    };
})();
const ZA = [0, 1, 2].map(() => Array.from({ length: COLS * ROWS }, rand26));
const ZB = [0, 1, 2].map(() => Array.from({ length: COLS * ROWS }, rand26));

export class Board {
    cells = new Int8Array(COLS * ROWS);
    heights = new Int8Array(COLS);
    moves = 0;
    za = 0;
    zb = 0;

    clone() {
        const b = new Board();
        b.cells.set(this.cells);
        b.heights.set(this.heights);
        b.moves = this.moves;
        b.za = this.za;
        b.zb = this.zb;
        return b;
    }
    at(c: number, r: number) {
        return this.cells[c * ROWS + r]!;
    }
    canPlay(c: number) {
        return c >= 0 && c < COLS && this.heights[c]! < ROWS;
    }
    full() {
        return this.moves >= COLS * ROWS;
    }
    /** Drops a piece; returns the row it lands in. */
    play(c: number, p: TPlayer) {
        const r = this.heights[c]!;
        const h = c * ROWS + r;
        this.cells[h] = p;
        this.heights[c] = r + 1;
        this.moves++;
        this.za ^= ZA[p]![h]!;
        this.zb ^= ZB[p]![h]!;
        return r;
    }
    undo(c: number) {
        const r = this.heights[c]! - 1;
        const h = c * ROWS + r;
        const p = this.cells[h]!;
        this.za ^= ZA[p]![h]!;
        this.zb ^= ZB[p]![h]!;
        this.cells[h] = 0;
        this.heights[c] = r;
        this.moves--;
    }
    key() {
        return this.za * 67108864 + this.zb;
    }
    /** The four (or more) holes in a line through (c, r), if that piece makes one. */
    lineAt(c: number, r: number): [number, number][] | null {
        const p = this.at(c, r);
        if (!p) return null;
        for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]] as const) {
            const line: [number, number][] = [[c, r]];
            for (const s of [1, -1]) {
                let cc = c + dc * s;
                let rr = r + dr * s;
                while (cc >= 0 && cc < COLS && rr >= 0 && rr < ROWS && this.at(cc, rr) === p) {
                    line.push([cc, rr]);
                    cc += dc * s;
                    rr += dr * s;
                }
            }
            if (line.length >= 4) return line.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
        }
        return null;
    }
    /** Would dropping in column c win for p? */
    wins(c: number, p: TPlayer) {
        if (!this.canPlay(c)) return false;
        const r = this.heights[c]!;
        for (const [dc, dr] of [[1, 0], [0, 1], [1, 1], [1, -1]] as const) {
            let n = 1;
            for (const s of [1, -1]) {
                let cc = c + dc * s;
                let rr = r + dr * s;
                while (cc >= 0 && cc < COLS && rr >= 0 && rr < ROWS && this.cells[cc * ROWS + rr] === p) {
                    n++;
                    cc += dc * s;
                    rr += dr * s;
                }
            }
            if (n >= 4) return true;
        }
        return false;
    }
}

const WIN = 1_000_000;

/** How good the board looks for p, without looking ahead. */
const evaluate = (b: Board, p: TPlayer) => {
    const o = 3 - p;
    let score = 0;
    const cells = b.cells;
    for (let i = 0; i < WINDOWS.length; i++) {
        const w = WINDOWS[i]!;
        let mine = 0;
        let theirs = 0;
        for (let k = 0; k < 4; k++) {
            const v = cells[w[k]!]!;
            if (v === p) mine++;
            else if (v === o) theirs++;
        }
        if (mine && theirs) continue;
        if (mine === 3) score += 120;
        else if (mine === 2) score += 12;
        else if (mine === 1) score += 1;
        else if (theirs === 3) score -= 140;
        else if (theirs === 2) score -= 13;
        else if (theirs === 1) score -= 1;
    }
    for (let h = 0; h < cells.length; h++) {
        const v = cells[h]!;
        if (v === p) score += HOLE_WORTH[h]!;
        else if (v === o) score -= HOLE_WORTH[h]!;
    }
    return score;
};

type TEntry = { depth: number; score: number; flag: 0 | 1 | 2; move: number };
class Abort extends Error {}

export type TDifficulty = {
    /** The deepest it looks, in moves. */
    depth: number;
    /** Chance of playing a random move instead (that isn't a blunder into an immediate loss... unless it's 'fácil'). */
    slip: number;
    /** Whether a slip may even miss a win or a block. */
    wild: boolean;
    /** Total thinking budget, in milliseconds of search (spread over frames). */
    budget: number;
};

export const DIFFICULTIES: TDifficulty[] = [
    { depth: 1, slip: 0.35, wild: true, budget: 20 },
    { depth: 3, slip: 0.1, wild: false, budget: 40 },
    { depth: 7, slip: 0, wild: false, budget: 300 },
    { depth: 20, slip: 0, wild: false, budget: 900 },
];

/**
 * One move's thinking, run in slices: call step() each frame until done, then read move.
 */
export class Thinker {
    done = false;
    move = 3;
    /** The deepest search finished. */
    reached = 0;
    private board: Board;
    private origin: Board;
    private tt = new Map<number, TEntry>();
    private deadline = 0;
    private nodes = 0;
    private depth = 1;
    private spent = 0;
    private me: TPlayer;
    private level: TDifficulty;
    private rnd: () => number;

    constructor(board: Board, me: TPlayer, level: TDifficulty, rnd: () => number = Math.random) {
        this.me = me;
        this.level = level;
        this.rnd = rnd;
        this.board = board.clone();
        this.origin = board.clone();
        const legal = ORDER.filter((c) => this.board.canPlay(c));
        this.move = legal[0] ?? 0;
        if (legal.length <= 1) {
            this.done = true;
            return;
        }
        // the moves that don't need thinking: a win, or the only block
        const win = legal.find((c) => this.board.wins(c, me));
        const block = legal.filter((c) => this.board.wins(c, (3 - me) as TPlayer));
        if (level.wild && this.rnd() < level.slip) {
            this.move = legal[Math.floor(this.rnd() * legal.length)]!;
            this.done = true;
        } else if (win !== undefined) {
            this.move = win;
            this.done = true;
        } else if (block.length === 1) {
            this.move = block[0]!;
            this.done = true;
        } else if (this.rnd() < level.slip) {
            // a harmless-looking random move: not one that hands over a win straight away
            const safe = legal.filter((c) => {
                this.board.play(c, me);
                const bad = ORDER.some((d) => this.board.wins(d, (3 - me) as TPlayer));
                this.board.undo(c);
                return !bad;
            });
            const from = safe.length ? safe : legal;
            this.move = from[Math.floor(this.rnd() * from.length)]!;
            this.done = true;
        }
    }

    /** Thinks for up to `ms` milliseconds. */
    step(ms: number) {
        if (this.done) return;
        const start = performance.now();
        const slice = Math.min(ms, this.level.budget - this.spent);
        this.deadline = start + Math.max(1, slice);
        try {
            while (this.depth <= this.level.depth && this.depth <= COLS * ROWS - this.board.moves) {
                const { move, score } = this.root(this.depth);
                this.move = move;
                this.reached = this.depth;
                this.depth++;
                // a sure win or loss found: looking deeper changes nothing
                if (Math.abs(score) > WIN / 2) break;
            }
            this.done = true;
        } catch (e) {
            if (!(e instanceof Abort)) throw e;
            // stopped halfway down a line: the board still holds the moves being tried
            this.board = this.origin.clone();
        }
        this.spent += performance.now() - start;
        // out of time: keep the deepest answer finished
        if (this.spent >= this.level.budget && this.reached > 0) this.done = true;
    }

    private root(depth: number) {
        const b = this.board;
        const order = this.ordered(this.tt.get(b.key())?.move ?? -1);
        let best = -Infinity;
        let bestMoves: number[] = [];
        let alpha = -Infinity;
        const scores: number[] = [];
        for (const c of order) {
            b.play(c, this.me);
            const s = -this.negamax(depth - 1, -Infinity, -alpha + 1, (3 - this.me) as TPlayer, 1, c);
            b.undo(c);
            scores[c] = s;
            if (s > best) {
                best = s;
                bestMoves = [c];
            } else if (s === best) bestMoves.push(c);
            alpha = Math.max(alpha, s);
        }
        // equal moves: pick one at random so games differ (the middle-first order is the tiebreak at depth 1)
        const move = bestMoves[Math.floor(this.rnd() * bestMoves.length)]!;
        this.tt.set(b.key(), { depth, score: best, flag: 0, move });
        return { move, score: best };
    }

    private ordered(first: number) {
        const b = this.board;
        const list = ORDER.filter((c) => b.canPlay(c));
        if (first >= 0 && list.includes(first)) return [first, ...list.filter((c) => c !== first)];
        return list;
    }

    private negamax(depth: number, alpha: number, beta: number, p: TPlayer, ply: number, last: number): number {
        const b = this.board;
        if ((++this.nodes & 1023) === 0 && performance.now() > this.deadline) throw new Abort();
        // the move just made by the other player won?
        const r = b.heights[last]! - 1;
        if (b.lineAt(last, r)) return -(WIN - ply);
        if (b.full()) return 0;
        if (depth <= 0) return evaluate(b, p);
        // a win right now beats searching
        for (let c = 0; c < COLS; c++) if (b.wins(c, p)) return WIN - ply - 1;

        const a0 = alpha;
        const key = b.key();
        const e = this.tt.get(key);
        if (e && e.depth >= depth) {
            if (e.flag === 0) return e.score;
            if (e.flag === 1) alpha = Math.max(alpha, e.score);
            else beta = Math.min(beta, e.score);
            if (alpha >= beta) return e.score;
        }
        // if the other player threatens a win, only blocking matters
        const o = (3 - p) as TPlayer;
        let moves = this.ordered(e?.move ?? -1);
        const forced = moves.filter((c) => b.wins(c, o));
        if (forced.length) moves = [forced[0]!];

        let best = -Infinity;
        let bestMove = moves[0]!;
        for (const c of moves) {
            b.play(c, p);
            const s = -this.negamax(depth - 1, -beta, -alpha, o, ply + 1, c);
            b.undo(c);
            if (s > best) {
                best = s;
                bestMove = c;
            }
            if (s > alpha) alpha = s;
            if (alpha >= beta) break;
        }
        this.tt.set(key, { depth, score: best, flag: best <= a0 ? 2 : best >= beta ? 1 : 0, move: bestMove });
        return best;
    }
}

/** Plays a whole move at once (for tests and the bot): thinks until done. */
export const thinkNow = (board: Board, me: TPlayer, level: TDifficulty, rnd?: () => number) => {
    const t = new Thinker(board, me, level, rnd);
    while (!t.done) t.step(1000);
    return t.move;
};
