/* A skater on an edge leans into the circle, and the blade is therefore on the
   OUTSIDE of the lobe — out from under the body, not under it. That single fact
   is what the lateral offset in the pose data mostly is: at hipZ 86 and n 18 the
   skater is leaning 11.8°, which is a decent forward outside edge and nothing to
   do with which side of the body the foot is on.

   It is worth asserting because the alternative is reading a lateral offset off a
   keyframe and calling the feet crossed, which is exactly what happened at frame
   60 of the waltz jump. n is not "which foot"; n is mostly lean.

   Two independent routes to the same claim, because either alone can be talked
   out of:

     TRACK   the lobe curves toward its centre, and lobeSense says which side that
             is. The blade must sit on the far side of the hip from the centre.
     BODY    the edge letter says which side of the boot bites — outside of the
             left foot is its left side — and a skater leans over the biting edge.
             Measured against hipYaw, so it survives the skater facing backwards,
             which is precisely where the track route stops being intuitive.

   They use different inputs (lobeSense and the path; the edge letter and hipYaw)
   and must agree on every frame. A pose that satisfies one and not the other is a
   pose where the body and the tracing disagree about which way it is falling.

   BOTH ROUTES RUN ON EVERY BLADE ON THE ICE, not only the reference one. This is
   the assertion that was expected to have to be scoped out when a pose learned to
   hold two blades, and it does not: a skater cannot lean two ways at once, and
   they do not have to. British Ice Skating's own two-foot pairs are RFI & LFO and
   RFO & LFI — one foot outside, the other inside — and the outside of the left
   foot and the inside of the right foot are BOTH the skater's left side. So the
   two blades bite on one side, the body leans over that side, and both routes are
   satisfied by one lean. The same holds for a spread eagle, where the feet oppose
   in direction rather than in edge. The generalisation makes this file stronger
   rather than weaker: it now says every blade on the ice leans the same way.

   EXCEPT ON TWO CIRCLES — 04/10/2026, Session 33. A swizzle's blades run two halves
   of a lemon, LFI and RFI, and the inside of the left foot is the skater's right while
   the inside of the right foot is the skater's left: they bite toward each other, the
   knees come in, and the hip is between them. Both routes still hold per blade, and
   they hold without being told: BODY puts the hip on the biting side of each blade,
   which for two blades biting inward is between them; TRACK is measured across each
   blade's own line (below). What is no longer true is the sentence above, for those
   poses only.

       node tools/lean.mjs
       node tools/lean.mjs --break    # put the outward-leaning waltz landing back
*/

import { MOVES } from '../src/lib/moves.js';
import { lobeSense } from '../src/lib/skating.js';
import { lateral, poseAt, edgeOf, dirOf, edgesDown, onIceOf, BOOT_HALF_W, cuspAt } from '../src/lib/rig-math.js';

/* TWO MUTATIONS NOW, SO THE FLAG TAKES A NAME — 20/09/2026. It was a bare
   `--break` while there was one thing to break, and the flat's counter-assertion
   needed a second. `--break` on its own still means the waltz landing, so the
   line in this file's own header keeps working. */
const BREAK = process.argv.includes('--break') ? 'waltz'
            : (/--break=(\w+)/.exec(process.argv.join(' ')) || [])[1];
const FRAMES = 320;

/* Which side of the boot bites: the outside of the left foot is the left side of
   it, the outside of the right foot the right side. +1 = the skater's right. */
const bitingSide = (foot, edge) => ((foot === 'L') === (edge === 'O')) ? -1 : +1;

let bad = 0, checked = 0, routes = 0, skids = 0, reversing = 0, apex = 0;
const fail = m => { bad++; console.error(`  x ${m}`); };

console.log(`lean, ${BREAK === 'waltz' ? 'with the old waltz landing put back'
  : BREAK === 'lean' ? 'with every flat leaning like an edge' : 'as authored'}\n`);

let flatTotal = 0;
for (const [id, move] of Object.entries(MOVES)) {
  let worstTrack = null, worstBody = null, worstFlat = null, n = 0, flatSeen = 0;

  for (let i = 0; i < FRAMES; i++) {
    const pose = poseAt(move, i / (FRAMES - 1));
    if (!pose.skate) continue;                      // airborne: no edge to lean on

    /* EDGES, and deliberately not every runner. Both routes below are claims
       about a BITING EDGE — which side of the blade is down and which way the
       skater has fallen over it — and a skidding blade has neither: it is flat,
       because a blade on a real edge grips and stops skidding. An exemption can
       only excuse a pose, so the counter-assertion is below: a skid must BE flat. */
    /* A FLAT IS AN EDGE THAT IS NEITHER, and it is HELD rather than excused —
       20/09/2026. Both routes below are sign tests and a flat has no sign to test:
       lobeSense is nought, so there is no centre and no far side of the hip; and no
       edge is biting, so there is no side for the body to have fallen over. The
       instinct is to skip it, and that would be the hole this file's own comments
       keep warning about.

       What is true instead is the opposite claim, and it is stronger than either
       route: a skater on a flat IS NOT LEANING. So the blades on the ice must sit
       UNDER the skater rather than out from under them, which is measured as the
       centroid of the flat blades against the hip, in the skater's own lateral
       direction — one rule that covers a single flat blade and a pair straddling the
       hip without a special case for either.

       BOOT_HALF_W IS THE BOUND AND IT IS NOT A TOLERANCE. It is read off the boot
       glyph's own footprint, and it is the edge of the sole: past it the hip is
       outside the foot it is standing on, which is not a lean, it is a fall. */
    /* A TURN THAT REVERSES ITS LOBE — 18/12/2026, the rockers and counters. A three or a
       bracket keeps its curve, so the lean never changes sides. A rocker or a counter goes
       from one circle to the other through its cusp, and the lean has to cross over: inside
       the turn segment it is on neither side, and both sign tests below would ask it to be.
       Only that segment is excused, and only for a turn that keeps its edge (which is what
       reverses the lobe); every frame either side of it is still judged. */
    const cusp = cuspAt(move, i / (FRAMES - 1));
    /* A twizzle's blade turns its whole count under the body, so through it the lean has no
       side either (19/12/2026); the frames either side are judged. */
    if (cusp && (cusp.exit.edge === cusp.entry.edge || cusp.twizzle) && BREAK !== 'cusp') { reversing = (reversing || 0) + 1; continue; }
    /* THE APEX ITSELF — 19/12/2026. Where a three changes edge the blade is square across the
       circle and both edges are equally its own: a frame whose neighbours lie either side of
       the apex has no edge to lean over (turnout.mjs skips the same frame for the same reason).
       A turn on its own page never put a frame there; joined into a combination, sampled
       across a longer clock, one did, and read 0.1 cm off. Counted, not judged. */
    if (cusp && BREAK !== 'apex') {
      const a = cuspAt(move, (i - 1) / (FRAMES - 1)), b = cuspAt(move, (i + 1) / (FRAMES - 1));
      if (a && b && (a.u < 0.5) !== (b.u < 0.5)) { apex++; continue; }
    }
    const flats = [];
    for (const w of edgesDown(pose)) {
      const q = { ...pose[w] };
      if (BREAK === 'waltz' && id === 'waltz' && pose.dir === 'B') q.n = -q.n;
      const edge = edgeOf(pose, w), dir = dirOf(pose, w);
      if (edge !== 'O' && edge !== 'I') { flats.push(q); continue; }
      n++; checked++;

      /* TRACK. k = -lobeSense/radius, and an arc of curvature k turns toward
         sign(k) x n — so the centre is on the sign(-lobeSense) side and the blade
         must be on the other one. Which lands on: sign(blade n) === lobeSense. */
      /* ACROSS ITS OWN LINE — 04/10/2026, Session 33. n is across the PATH, which is the
         reference blade's line and, for a blade sharing its circle, that blade's line too.
         A blade on its own circle (a swizzle's) has its own centre, across its OWN
         direction of travel, so its offset is measured in its own frame: the path frame
         turned by the blade's yaw, which trackedAt reads off its track. For every other
         blade the yaw is nought here or the blade is the reference, and this is q.n. */
      const own = pose[w].track ? lateral(pose[w].yaw || 0) : [0, 1];
      const across = q.t * own[0] + q.n * own[1];
      const want = lobeSense(w, edge, dir);
      if (Math.sign(across) !== want)
        worstTrack = worstTrack && Math.abs(worstTrack.n) > Math.abs(q.n) ? worstTrack
          : { t: i / (FRAMES - 1), n: q.n, want, w, ph: pose.ph };

      /* BODY. The vector from blade to hip, projected onto the blade's right (it was the
         skater's, read off hipYaw, until Session 35: see below). Leaning right is positive, and the
         skater leans over whichever edge is biting. */
      /* ACROSS THE BLADE, NOT THE HIPS — 05/10/2026, Session 35, agreed with Martyn. A
         lean is the line from the blade to the body, and its side is the blade's: which
         way the hips face does not move the edge. Measured across hipYaw, a step forward
         from a back edge (the spins' crossover entrance), where the hips are 105-120°
         round from the blade they stand on, read as leaning off it. Measured across the
         blade's own direction (forward or backward, plus its yaw) every move in the guide
         passed as before and the mutations bit the same (waltz 2, lean 20). */
      const R = lateral((dir === 'F' ? 0 : 180) + (q.yaw || 0));
      const toHip = [-q.t, -q.n];
      const rightward = toHip[0] * R[0] + toHip[1] * R[1];
      const side = bitingSide(w, edge);
      if (Math.sign(rightward) !== side)
        worstBody = worstBody && Math.abs(worstBody.lean) > Math.abs(rightward) ? worstBody
          : { t: i / (FRAMES - 1), lean: rightward, side, w, ph: pose.ph };
    }

    if (flats.length) {
      flatSeen++;
      const ct = flats.reduce((a, q) => a + q.t, 0) / flats.length;
      const cn = flats.reduce((a, q) => a + q.n, 0) / flats.length
               + (BREAK === 'lean' ? 20 : 0);          // a flat leaning like an edge
      const R = lateral(pose.hipYaw);
      const off = Math.abs(-ct * R[0] + -cn * R[1]);
      if (off > BOOT_HALF_W)
        worstFlat = worstFlat && worstFlat.off > off ? worstFlat
          : { t: i / (FRAMES - 1), off, w: flats.length, ph: pose.ph };
    }

    /* SKIDS ARE COUNTED AND NOT JUDGED HERE, and where the judging went is the
       point. A skid rides an edge — a T-stop is unanimously on the trailing
       blade's outside edge — so the obvious exemption, "it has no edge", is wrong.
       What it has no part of is either claim this file makes: the TRACK route puts
       the blade on the far side of the hip from a lobe centre, and a skidding blade
       is across the lobe rather than on it; the BODY route says the skater has
       fallen over the biting edge, and in a T-stop the weight stays on the GLIDING
       foot while the trailing ankle turns out under almost none of it.

       An exemption can only excuse a pose, so the assertion that holds a skid to
       something lives in turnout.mjs, where the yaw does: a skid must be turned off
       its own line past SKID_MIN_YAW, and must name the edge it rides. Written up
       in rig-math.js, including the flat-blade version of this that was reasoned
       out first and is wrong. */
    for (const w of ['L', 'R']) if (onIceOf(pose, w) === 'skid') skids++;
  }

  flatTotal += flatSeen;
  routes += flatSeen ? 3 : 2;
  const tag = `${id.padEnd(13)} ${String(n).padStart(4)} blade-frames on an edge` +
    (flatSeen ? `, ${flatSeen} flat` : '');
  if (!worstTrack && !worstBody && !worstFlat) { console.log(`  ok   ${tag}`); continue; }
  console.log(`  BAD  ${tag}`);
  if (worstTrack)
    fail(`${id} leans out of its own lobe: at t=${worstTrack.t.toFixed(2)} the ${worstTrack.w} blade is at ` +
      `n=${worstTrack.n.toFixed(1)}, and a lobe of sense ${worstTrack.want > 0 ? '+1' : '-1'} ` +
      `puts its centre on the other side — "${worstTrack.ph}"`);
  if (worstBody)
    fail(`${id} leans off its own edge: at t=${worstBody.t.toFixed(2)} the body is ` +
      `${worstBody.lean > 0 ? 'right' : 'left'} of the ${worstBody.w} blade by ${Math.abs(worstBody.lean).toFixed(1)} cm, ` +
      `but the biting edge is on the skater's ${worstBody.side > 0 ? 'right' : 'left'} — "${worstBody.ph}"`);
  if (worstFlat)
    fail(`${id} leans on a flat: at t=${worstFlat.t.toFixed(2)} the hip is ${worstFlat.off.toFixed(1)} cm ` +
      `to one side of ${worstFlat.w === 1 ? 'the flat blade' : 'the flat blades'}, past the ${BOOT_HALF_W} cm ` +
      `to the edge of the sole — a skater on a flat is not leaning — "${worstFlat.ph}"`);
}

console.log(bad
  ? `\n${bad} of ${routes} claims failed over ${checked} blade-frames on an edge, ${flatTotal} flat and ${skids} skidding`
  : `\n${checked} blade-frames on an edge, every blade leaning into its circle and over its edge` +
    (flatTotal ? `,\nand ${flatTotal} frames on a flat, every one of them with the hip over the foot` : '') +
    (skids ? `,\nand ${skids} skidding frames left to turnout.mjs, which is where their claim is` : '') +
    (apex ? `,\nand ${apex} frames at a three's apex, where the blade is square across the circle` : ''));
process.exit(bad ? 1 : 0);
