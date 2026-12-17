/* A HOLD IS TWO HANDS IN ONE PLACE — 17/12/2026, docs/spec-pairs.md.

   A pair is two moves on one clock with a hold between two named hands. moves.js puts the
   two hands at the midpoint of the two holding shoulders at each partner's own keys; this
   checks the result on every frame, in the world, the way the scene draws it, because the
   keys of one partner are not the keys of the other and between them each hand is
   interpolated in its own skater's frame. Three claims:

     1  THE PAIR IS REAL. Both partners name moves in MOVES, and the hold names hands.
        tools/spin.mjs exempts a pair's members from being judged as solo spins, so a
        pair naming a move that is gone must fail here, not pass there.
     2  THE HANDS MEET. On every frame the two holding hands are within GAP cm in the
        world. A hold that comes apart between keys is a picture of two people not
        holding hands.
     3  NEITHER ARM IS PULLED LONGER THAN IT IS. On every frame each holding hand is
        within reach of its own shoulder (UPPER + FORE). twoBone would quietly draw an arm
        reaching for a point it cannot get to, so the drawing alone would never say.

   Broken on purpose before it was wired in (17/12/2026), on PAIRS.pivotFigure:
     the follow named as a move that does not exist        claim 1          caught
     the follow's hand moved 12 cm off the lead's at a key  claims 2 and 3   caught, 62 cm reach
     the follow's circle 40 cm wider                        claim 2          caught, 80 cm apart
   The last is not claim 3: the hands are computed at the keys, so a wider circle parts
   them rather than stretching an arm. Claim 3 is what catches a hand authored by hand.

       node tools/hold.mjs
       node tools/hold.mjs --break=name|hand|reach
*/
import { MOVES, PAIRS, placedAt, toWorld } from '../src/lib/moves.js';
import { poseAt, shoulderJoint, UPPER, FORE } from '../src/lib/rig-math.js';

const BREAK = (/--break=(\w+)/.exec(process.argv.join(' ')) || [])[1];
const GAP = 3, REACH = UPPER + FORE + 0.5, N = 320;

if (BREAK === 'name') PAIRS.pivotFigure = { ...PAIRS.pivotFigure, follow: 'noSuchMove' };
if (BREAK === 'hand') { const k = MOVES.pivotFigureFollow.keys[1]; k.RH = { ...k.RH, t: k.RH.t + 12 }; }
if (BREAK === 'reach') { const f = MOVES.pivotFigureFollow; MOVES.pivotFigureFollow = { ...f, path: f.path.map(s => ({ ...s, radius: s.radius + 40 })) }; }

const faults = [];
let frames = 0;
for (const [id, P] of Object.entries(PAIRS)) {
  const lead = MOVES[P.lead], follow = MOVES[P.follow];
  if (!lead || !follow) { faults.push(`${id}: names ${!lead ? P.lead : P.follow}, which is not in MOVES`); continue; }
  if (!P.hold || !/^[LR]H$/.test(P.hold.lead) || !/^[LR]H$/.test(P.hold.follow)) {
    faults.push(`${id}: the hold does not name two hands`); continue; }
  let worstGap = 0, worstReach = 0, at = 0, atR = 0;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1); frames++;
    const wl = placedAt(lead, P.place.lead, t), wf = placedAt(follow, P.place.follow, t);
    const pl = poseAt(lead, t), pf = poseAt(follow, t);
    const hl = toWorld(wl, pl[P.hold.lead]), hf = toWorld(wf, pf[P.hold.follow]);
    const gap = Math.hypot(hl.x - hf.x, hl.y - hf.y, hl.z - hf.z);
    if (gap > worstGap) { worstGap = gap; at = t; }
    for (const [pose, hand] of [[pl, P.hold.lead], [pf, P.hold.follow]]) {
      const s = shoulderJoint(pose, hand === 'RH' ? 1 : -1), h = pose[hand];
      const r = Math.hypot(h.t - s.t, h.n - s.n, h.z - s.z);
      if (r > worstReach) { worstReach = r; atR = t; }
    }
  }
  if (worstGap > GAP) faults.push(`${id}: the hands are ${worstGap.toFixed(1)} cm apart at t=${at.toFixed(3)}, against ${GAP}`);
  if (worstReach > REACH) faults.push(`${id}: a holding hand is ${worstReach.toFixed(1)} cm from its shoulder at t=${atR.toFixed(3)}, an arm reaches ${REACH - 0.5}`);
  console.log(`  ${id.padEnd(16)} hands at most ${worstGap.toFixed(1)} cm apart, arms at most ${worstReach.toFixed(1)} of ${REACH - 0.5} cm`);
}

console.log('');
for (const f of faults) console.log('  FAULT  ' + f);
if (faults.length) { console.log(`\n${faults.length} holds that do not hold`); process.exit(1); }
console.log(`${Object.keys(PAIRS).length} pairs, ${frames} frames: every hold is two hands in one place, within reach`);
