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

   A FOLLOW HELD OR THROWN (23/12/2026: the lift, the twist, the throw, the dance lift) has
   its holds solved on every frame by moves.js's pairAt, so the hands meet by construction
   and claim 2 is empty. What can go wrong is asked instead:

     4  EVERY HOLDING ARM REACHES, on every frame its hold runs, as claim 3.
     5  SOMETHING HOLDS THE FOLLOW UP. On every frame the follow has a blade on the ice, or
        a hold on the lead, or is inside the `free` time the scene declares.
     6  A BLADE CALLED DOWN IS DOWN, and no foot goes through the ice.
     7  THE FOLLOW DOES NOT JUMP: no more than STEP cm of the hip between two frames.

   Broken on purpose before those were wired in: the follow 25 cm higher (4), the catch's
   holds removed (5), the landing foot 3 cm up (6), one `off` moved 90 cm (7).

   Broken on purpose before it was wired in (17/12/2026), on PAIRS.pivotFigure:
     the follow named as a move that does not exist        claim 1          caught
     the follow's hand moved 12 cm off the lead's at a key  claims 2 and 3   caught, 62 cm reach
     the follow's circle 40 cm wider                        claim 2          caught, 80 cm apart
   The last is not claim 3: the hands are computed at the keys, so a wider circle parts
   them rather than stretching an arm. Claim 3 is what catches a hand authored by hand.

       node tools/hold.mjs
       node tools/hold.mjs --break=name|hand|reach|high|drop|float|jump
*/
import { MOVES, PAIRS, CARRIED, pairAt, placedAt, toWorld } from '../src/lib/moves.js';
import { poseAt, shoulderJoint, onIceOf, UPPER, FORE } from '../src/lib/rig-math.js';

const BREAK = (/--break=(\w+)/.exec(process.argv.join(' ')) || [])[1];
const GAP = 3, REACH = UPPER + FORE + 0.5, N = 320;

if (BREAK === 'name') PAIRS.pivotFigure = { ...PAIRS.pivotFigure, follow: 'noSuchMove' };
if (BREAK === 'hand') { const k = MOVES.pivotFigureFollow.keys[1]; k.RH = { ...k.RH, t: k.RH.t + 12 }; }
if (BREAK === 'reach') { const f = MOVES.pivotFigureFollow; MOVES.pivotFigureFollow = { ...f, path: f.path.map(s => ({ ...s, radius: s.radius + 40 })) }; }

const lifted = CARRIED.pairLiftFollow.keys, thrown = CARRIED.throwJumpFollow.keys;
if (BREAK === 'high') for (const k of lifted) if (!k.skate) { k.hipZ += 25; k.sh.z += 25; }
if (BREAK === 'drop') PAIRS.twistLift.holds = PAIRS.twistLift.holds.filter(h => h.from === 0);
if (BREAK === 'float') for (const k of thrown) if (k.skate === 'R') k.R.z += 3;
if (BREAK === 'jump') lifted[7].off.t += 90;

const STEP = 14, faults = [];
let frames = 0;
for (const [id, P] of Object.entries(PAIRS)) {
  if (P.apart) {                                       // two solo moves, judged on their own pages
    if (!MOVES[P.lead] || !MOVES[P.follow]) faults.push(`${id}: names a move that is not in MOVES`);
    continue;
  }
  if (P.rides) {
    if (!MOVES[P.lead] || !CARRIED[P.follow]) { faults.push(`${id}: names a partner that does not exist`); continue; }
    const say = {}, worst = (what, by, t, words) => { if (!(say[what]?.by >= by)) say[what] = { by, t, words }; };
    let top = 0, most = 0, was = null; const n = 420;
    for (let i = 0; i <= n; i++) {
      const t = i / n, both = pairAt(P, t), { lead: L, follow: F } = both; frames++;
      const now = P.holds.filter(h => t >= h.from && t <= h.to);
      for (const h of now) for (const r of ['lead', 'follow']) if (h[r]) {
        const s = shoulderJoint(both[r].pose, h[r] === 'RH' ? 1 : -1), q = both[r].pose[h[r]];
        const d = Math.hypot(q.t - s.t, q.n - s.n, q.z - s.z);
        most = Math.max(most, d);
        if (d > REACH) worst('reach', d, t, `the ${r}'s ${h[r]} holds ${d.toFixed(1)} cm from its shoulder, an arm reaches ${REACH - 0.5}`);
      }
      const down = ['L', 'R'].filter(w => onIceOf(F.pose, w));
      if (!down.length && !now.length && !(P.free && t >= P.free[0] - 0.01 && t <= P.free[1] + 0.01))
        worst('support', 1, t, 'nothing holds the follow up');
      for (const [r, X] of [['lead', L], ['follow', F]]) for (const w of ['L', 'R']) {
        const z = X.pose[w].z, on = onIceOf(X.pose, w);
        if (z < -1.5) worst('through', -z, t, `the ${r}'s ${w} foot is ${(-z).toFixed(1)} cm through the ice`);
        if (on === 'blade' && z > 2.5) worst('float', z, t, `the ${r}'s ${w} blade is called down ${z.toFixed(1)} cm up`);
      }
      const h = F.w.hip; top = Math.max(top, F.pose.hipZ);
      if (was) { const d = Math.hypot(h.x - was.x, h.y - was.y, F.pose.hipZ - was.z);
        if (d > STEP) worst('jump', d, t, `the follow moves ${d.toFixed(1)} cm between two frames`); }
      was = { x: h.x, y: h.y, z: F.pose.hipZ };
    }
    for (const f of Object.values(say)) faults.push(`${id}: ${f.words}, at t=${f.t.toFixed(3)}`);
    console.log(`  ${id.padEnd(16)} follow's hip to ${top.toFixed(0)} cm, holding arms at most ${most.toFixed(1)} of ${REACH - 0.5} cm`);
    continue;
  }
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
console.log(`${Object.keys(PAIRS).length} pairs, ${frames} frames: every hold within reach, every lifted follow held up`);
