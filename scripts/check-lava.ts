// Checks Laberinto de Lava's boards: the size, one start and one way out, and that the way out and
// every crystal can be reached without crossing a wall, a hole or lava (run with: pnpm check:lava).
import { COLS, LEVELS, PASSABLE, ROWS } from '../src/arcade/lava-levels.ts';

let bad = 0;
LEVELS.forEach((lv, n) => {
    const fail = (why: string) => {
        bad++;
        console.log(`board ${n + 1} (${lv.name}): ${why}`);
    };
    if (lv.rows.length !== ROWS) fail(`${lv.rows.length} rows`);
    lv.rows.forEach((r, y) => r.length !== COLS && fail(`row ${y} has ${r.length} columns`));
    lv.rows.forEach((r, y) => [...r].forEach((c, x) => {
        const edge = x === 0 || y === 0 || x === COLS - 1 || y === ROWS - 1;
        if (edge && c !== '#') fail(`no wall at the edge ${x},${y}`);
        if (!PASSABLE.has(c) && !'#O~'.includes(c)) fail(`unknown tile "${c}" at ${x},${y}`);
    }));
    const find = (ch: string) => lv.rows.flatMap((r, y) => [...r].flatMap((c, x) => (c === ch ? [[x, y] as const] : [])));
    const s = find('S');
    const e = find('E');
    if (s.length !== 1 || e.length !== 1) return fail(`${s.length} starts and ${e.length} ways out`);
    const seen = new Set<string>([s[0]!.join()]);
    const q: (readonly [number, number])[] = [s[0]!];
    for (let h = 0; h < q.length; h++) {
        const [x, y] = q[h]!;
        for (const [nx, ny] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]] as const) {
            const c = lv.rows[ny]?.[nx];
            if (!c || !PASSABLE.has(c) || seen.has(nx + ',' + ny)) continue;
            seen.add(nx + ',' + ny);
            q.push([nx, ny]);
        }
    }
    if (!seen.has(e[0]!.join())) fail('the way out cannot be reached');
    for (const g of find('*')) if (!seen.has(g.join())) fail(`crystal at ${g.join()} cannot be reached`);
    console.log(`board ${n + 1}: ${find('*').length} crystals, ${seen.size} tiles reachable`);
});
if (bad) {
    console.log(`${bad} problems`);
    process.exit(1);
}
console.log('all boards ok');
