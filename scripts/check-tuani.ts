// Checks Copa Tuani's tracks: none crosses or runs too close to itself, and no bend is tighter
// than a kart can take. Run with: npm run check:tuani
import { TRACKS, buildTrack, closestApproach, tightest } from '../src/arcade/tuani-tracks.ts';

let bad = 0;
for (const def of TRACKS) {
    const t = buildTrack(def);
    const c = closestApproach(t);
    const b = tightest(t);
    // the walls stand 6 m outside the road, so two stretches need room for both and some scenery
    const okC = c.dist > (t.half + 6) * 2 + 8;
    const okB = b.radius > 14;
    if (!okC || !okB) bad++;
    console.log(
        `${def.id.padEnd(8)} ${String(t.n).padStart(4)} m  closest ${c.dist.toFixed(1)} m at ${c.at.join('/')}${okC ? '' : '  TOO CLOSE'}` +
            `  tightest r ${b.radius.toFixed(1)} m at ${b.at}${okB ? '' : '  TOO TIGHT'}  box ${Math.round(t.maxX - t.minX)}x${Math.round(t.maxZ - t.minZ)}`,
    );
}
if (bad) process.exit(1);
