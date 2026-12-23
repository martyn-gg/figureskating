/* LEGS CROSS ONLY WHERE THEY ARE MEANT TO — 23/12/2026.
 *
 * Twice in two days a page was drawn with the legs on the wrong side of each other and every
 * checker passed it. The backward snowplough stood with its legs crossed from the first frame
 * to the last, its feet written the forward stop's way round. The back spin said "the free leg
 * crossed over the skating leg" over a drawing of two legs side by side. Nothing here had ever
 * asked which side of the body a foot is on.
 *
 * The expectation is the body's: the left foot is on the left. Measured across the hips, so it
 * holds whichever way the skater faces and travels. Two assertions, one for each fault:
 *
 *   1. With both feet on the ice, neither foot is more than ACROSS cm past the other, unless
 *      the move is declared below with the reason. A few centimetres is what a line of feet
 *      under turning hips reads: a half jump vaulting reads 13.
 *   2. A key whose caption says the legs are crossed has them crossed.
 *
 * Only two feet on the ice for the first: a free foot swings through the middle all the time.
 * A declaration nothing uses is a fault as well, so a fixed move leaves the list.
 *
 *     node tools/crossing.mjs
 *     node tools/crossing.mjs --break=swap     the backward plough's feet put back as they were
 *     node tools/crossing.mjs --break=uncross  the back spin's free foot put back beside the other
 *     node tools/crossing.mjs --break=stale    a declaration for a move that does not cross
 */
import { MOVES } from '../src/lib/moves.js';
import { poseAt, onIceOf, lateral } from '../src/lib/rig-math.js';

const BREAK = (/--break=(\w+)/.exec(process.argv.join(' ')) || [])[1];
const ACROSS = 14;

/* What crosses, by name, and why. The crossovers are read off their own captions instead,
   because they open other moves as well. */
const CROSSES = [
  [/^crossStroke/, 'the stroke is a cross stroke: the feet pass and the new one goes down across'],
  [/^crossFootSpin$/, 'both feet down and crossed is the element'],
  [/^tangoStop$/, 'the stopping foot is set down across in front of the gliding one'],
  [/^deathSpiral.*Lead$/, 'a back outside pivot: the pick is set behind, across the skating foot, at the centre'],
  [/^toePick$/, 'the probe for a pinned pick (Session 29), unpublished: its pick is set well across'],
];
const UNDER_PUSH = /under-push|crossed in front|down inside|Crossing in front|weight onto the (left|right)/i;
const SAYS = /\b(legs|feet|foot|leg|blade) crossed\b|, crossed (low )?(in front|behind)|crossed at the shins|^Crossed\b/i;
if (BREAK === 'stale') CROSSES.push([/^twoFootGlide/, 'broken on purpose']);

/* Centimetres the left foot is past the right, to the skater's right. */
const past = p => { const R = lateral(p.hipYaw), s = q => q.t * R[0] + q.n * R[1]; return s(p.L) - s(p.R); };
const swapped = p => ({ ...p, L: { ...p.L, n: -p.L.n }, R: { ...p.R, n: -p.R.n } });
let bad = 0, both = 0, said = 0;
const used = new Set();
const fail = m => { bad++; console.log('  x ' + m); };

for (const [id, m] of Object.entries(MOVES)) {
  const why = CROSSES.findIndex(([re]) => re.test(id)), N = 240;
  let run = null;
  const flush = () => { if (run) fail(`${id}: the feet are ${run.d.toFixed(0)} cm past each other at f=${run.at.toFixed(3)}` +
    ` (${run.n} frame${run.n === 1 ? '' : 's'}) — "${run.ph}"`); run = null; };
  for (let i = 0; i <= N; i++) {
    const f = i / N; let p = poseAt(m, f);
    if (!p.L || !p.R || !onIceOf(p, 'L') || !onIceOf(p, 'R')) { flush(); continue; }
    if (BREAK === 'swap' && id === 'ploughBack') p = swapped(p);
    both++;
    const d = past(p);
    if (d <= ACROSS) { flush(); continue; }
    if (why >= 0) { used.add(why); continue; }
    const at = m.keys.findIndex((k, j) => k.t <= f + 1e-9 && (m.keys[j + 1]?.t ?? 2) > f);
    const k = m.keys[Math.max(0, at)], next = m.keys[at + 1];
    if ([k, next].some(q => q && UNDER_PUSH.test(q.ph || ''))) continue;
    if (!run || d > run.d) run = { d, at: f, n: run?.n ?? 0, ph: k.ph };
    run.n++;
  }
  flush();
  for (const k of m.keys) {
    if (!SAYS.test(k.ph || '') || !k.L || !k.R) continue;
    said++;
    const p = poseAt(m, k.t);
    if (BREAK === 'uncross' && id === 'backSpin') p.L = { ...p.L, n: 17 };
    if (past(p) < 2) fail(`${id} t=${k.t.toFixed(2)}: the caption says crossed and the feet are ${(-past(p)).toFixed(0)} cm apart — "${k.ph}"`);
  }
}
CROSSES.forEach(([re, why], i) => { if (!used.has(i)) fail(`${re} is declared to cross (${why}) and never does`); });

console.log(`${both} frames with both feet on the ice, none more than ${ACROSS} cm past the other but where it is declared; ` +
  `${said} captions that say crossed`);
console.log(bad ? `${bad} faults` : 'the left foot is on the left, and legs that are said to cross do');
process.exit(bad ? 1 : 0);
