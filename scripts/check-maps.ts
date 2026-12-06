// Grows many Linfocito tissues and checks that a T cell at its biggest size can reach everywhere
// the viruses spawn (run with: pnpm check:maps).
import { createRng, generateMap, TILE } from '../src/world/map.ts';
const R = Number(process.argv[2] ?? 12.8);
let bad = 0, total = 0, ratioSum = 0, minRatio = 1;
for (let level = 1; level <= 30; level++) {
  const cols = Math.min(46 + level * 5, 110), rows = Math.min(30 + level * 3, 76);
  for (let s = 0; s < 40; s++) {
    const map = generateMap(createRng(level * 1000 + s * 7919), cols, rows);
    // flood fill with a circle of radius R over a 2px lattice from the most central open spot
    const st = 2, W = Math.floor(map.width / st), H = Math.floor(map.height / st);
    const seen = new Uint8Array(W * H);
    const free = (i: number) => !map.hits((i % W) * st, Math.floor(i / W) * st, R);
    const start = map.open.reduce((b, p) => { const d = Math.hypot(p.x - map.width / 2, p.y - map.height / 2); return d < b.d ? { p, d } : b; }, { p: map.open[0]!, d: 1e9 }).p;
    const si = Math.floor(start.y / st) * W + Math.floor(start.x / st);
    const q = [si]; seen[si] = 1;
    for (let h = 0; h < q.length; h++) {
      const i = q[h]!, x = i % W, y = (i / W) | 0;
      for (const [nx, ny] of [[x+1,y],[x-1,y],[x,y+1],[x,y-1]] as const) {
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const k = ny * W + nx;
        if (!seen[k] && free(k)) { seen[k] = 1; q.push(k); }
      }
    }
    // every roomy open spot (where things spawn) and every fitting place must be reachable
    let miss = 0, fit = 0;
    for (let i = 0; i < W * H; i++) if (free(i)) { fit++; if (!seen[i]) miss++; }
    let open = 0; for (const c of map.grid) open += c ? 0 : 1;
    const ratio = open / map.grid.length; ratioSum += ratio; minRatio = Math.min(minRatio, ratio);
    let lost = 0; for (const o of map.open) if (!seen[Math.floor(o.y / st) * W + Math.floor(o.x / st)]) lost++;
    total++; if (lost > 0 || miss / fit > 0.01 || map.open.length < 8) { bad++; if (bad < 6) console.log('BAD level', level, 'seed', s, 'unreachable fitting points', miss, 'of', fit, 'unreachable spawn spots', lost, 'open spots', map.open.length); }
  }
}
console.log(`R=${R}: ${bad}/${total} maps with unreachable space; mean open ${(ratioSum/total).toFixed(3)} min ${minRatio.toFixed(3)}`);
