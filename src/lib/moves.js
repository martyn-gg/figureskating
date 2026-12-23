/* Keyframed pose data for the body-frame rig.

   Positions are relative to the hip: t along the track (+ forward), n across
   (+ the skater's right), z absolute height above the ice, all in centimetres.
   Yaw is degrees from the direction of travel, + anticlockwise seen from above.

   Note that t is the direction of TRAVEL, not the direction the skater faces.
   After a half rotation those are opposite, so a free leg "extended behind the
   skater" sits at positive t. Getting that backwards is invisible frame by frame
   and obvious on a contact sheet — see tools/contact-sheet.mjs.

   The fourth argument to P() is boot pitch in degrees, + toe down. Keep it inside
   ±3.5°: a rockered blade runs out of length past that and the skater would be on
   the picks. Pitch is not decoration — it decides which part of the blade is
   touching, which is most of what distinguishes one edge from another. A foot that
   really is on the picks says so with PICK() below, not with a pitch nobody flagged. */

import { anterior, lateral, ANKLE_POINT, buildPath, pinRuns, pinnedAt, reframe, HIP_OUT, KNEE_TWIST_OUT, poseAt, shoulderJoint, UPPER, FORE, trackRuns, trackedAt, onIceOf,
  inBody, outOf, intoBody, tipTowards, tipped } from './rig-math.js';
import { lobeSense, CLUSTERS, exitState } from './skating.js';

/* `point` is how hard the free foot is pointed, in degrees from the right angle
   you stand at, and it is clamped to the boot's allowance in bootDir. It is
   ignored on a skating foot, whose direction comes from the tracing. Leave it out
   and the foot takes ANKLE_POINT, which is what every pose written before
   30/08/2026 does — so those poses draw exactly as they always have. */
const P = (t,n,z,pitch=0,point=ANKLE_POINT,roll=0) => ({t,n,z,pitch,point,roll});

/* AN EXTENDED FREE LEG IS POINTED — 20/09/2026, and tools/underice.mjs is what
   said so. A boot is built square to the shin, so a free leg sloping down and
   forward carries a foot at a right angle to it: toe cocked up, HEEL DOWN. On a
   sit spin that put 5.4 cm of heel through the ice for seventy-five consecutive
   frames, and nothing in the repository could see it — freefoot.mjs judges the
   boot's ANGLE, at 58.6 degrees comfortably inside its 60, and the angle is only
   half of where a boot ends up. The other half is the height, and the two only
   meet at the ends of the glyph.

   Twenty-five degrees rather than a value that just clears: it is what a pointed
   foot is, inside the boot's ANKLE_MAX of 30, and the clearance it happens to buy
   is 2.7 cm rather than nothing. Authored on the keys where the leg is EXTENDED
   and not on the entrance, wind-up and exit, where it is gathered and a pointed
   foot would be a claim about a position the skater is not in. */
/* TEN, since 22/12/2026 (was 25). Martyn, who skates: a laced boot does not point further. The
   extra had been hiding a boot built square to the wrong shin (rig-math.js bootDir), and the
   free legs below were drawn out nearly straight the same day, which is what lifts the heel. */
const POINTED = 10;


/* A FREE FOOT IS NOT POINTED UNLESS THE POSITION SAYS SO — Martyn, 20/09/2026,
   and it is the first time a coach has ruled on either of these numbers.

   `ANKLE_POINT` is 10°, applied to every unauthored free foot, and rig-math.js
   records against it in as many words: *Verified against a coach: NO.* Both it and
   `ANKLE_MAX` are read off a study of ankle injury, which is not a study of what a
   position looks like. Ten degrees is not neutral; it is a tenth of the way to a
   pointed foot, applied to every pose nobody had an opinion about.

   ON THE WALTZ JUMP HE HAS AN OPINION. Landing it, the free foot is not pointed:
   it is pushed back, and it is NEUTRAL — which is what lets the skater step
   forward onto it and keep moving, or spike the toe in for the next element. Both
   continuations exist and a learner should be shown neither; the neutral foot is
   the one that leaves them available. And through the move itself it is neutral
   too, where it is providing the momentum.

   So `NEUTRAL` is authored on this move's free feet rather than `ANKLE_POINT`
   being changed underneath every pose in the guide. rig-math.js's own finding is
   that the constant was never the lever — plantarflexion drives the blade wherever
   the shin already points, so one number lifts the toe on a spiral and drives it
   at the ice on a landing. It is a quantity a skater chooses, per pose, which is
   why `point` is on the keyframe. */
const NEUTRAL = 0;


/* An AUTHORED hand. The flag is the whole of the LH/RH fix below: it is what the
   default-carriage loop refuses to overwrite, and it is what the renderer reads
   to decide whether the guide names which hand is which. One field, in place of
   both a silent overwrite and a measured threshold standing in for intent. */
const PH = (t,n,z,pitch=0,point=ANKLE_POINT) => ({t,n,z,pitch,point,authored:true});

/* A SECOND BLADE ON THE ICE. `skate` names the reference blade — the one the path
   is built from and the one the hip hangs off — and stays single-valued; this
   marks the other foot as also down. Its EDGE is deliberately not an argument:
   both blades are on one circle, so secondFoot derives it from the reference
   blade and this foot's direction of travel. Pass a direction only where the two
   feet oppose, which is what a spread eagle's turnout is; leave it out and the
   foot travels the way the skater does. */
const ON = (t,n,z,pitch=0,dir=null) => ({t,n,z,pitch,point:ANKLE_POINT,onIce:'blade',...(dir?{dir}:{})});

/* A TOE PICK IN THE ICE. The third kind of contact: on the ice, carrying weight,
   with no edge and no lean claim, and a boot pitched far past what a rockered
   runner has length for. Pitch is required rather than defaulted, because past
   MAX_BLADE_PITCH is the whole of what makes this a pick — blade.mjs asserts it
   from both sides, so a PICK() at a blade's pitch fails as loudly as a blade at a
   pick's.

   No `dir`, because a pick is not travelling: bootDir points it along the reach
   from the hip instead of along a tracing. And no `point`, because a planted boot's
   direction does not come from the shin, so an ankle angle written here would be
   carried, interpolated and then ignored — a description waiting to be believed,
   which is exactly what the `pick: true` keyframe flag this replaces had become.
   freefoot.mjs asserts that nobody writes one. */
const PICK = (t,n,z,pitch) => ({t,n,z,pitch,onIce:'pick'});
/* A PICK PINNED TO THE ICE — 04/10/2026, Session 29 (docs/spec-anchor.md). Over a run
   of keys that all say PIN, the foot stays where the run's first key put it while the
   body goes past; rig-math.js, *a contact pinned to the ice*. The t, n of the run's
   later keys are where it ends up, held to the pin within PIN_AGREE. */
const PIN = (t,n,z,pitch) => ({...PICK(t,n,z,pitch), pin:true});

/* A BOOT LYING ON ITS SIDE — 20/09/2026. The fifth kind of contact, and the one the
   lunge has been waiting for since Session 14 and the drag since this morning. The
   runner is out of the ice and pointing sideways out of it; what is down is the edge of
   the sole. So: on the ice, bearing weight, no edge, no lean claim, and rolled far past
   anything a blade could be at.

   THE POSITION IS STILL THE BLADE'S, as it is for every other contact in this file. A
   boot on its side does not touch there — it touches BOOT_HALF_W across and BLADE_PROUD
   below — and making the authored point the touching point for this one contact alone
   would put an offset perpendicular to the boot into `ank − contact`, which is the very
   vector the renderer recovers the up-axis from. One meaning for the authored point is
   worth more than that. `soleEdgeZ` is what carries the difference, and it is asserted
   rather than assumed: the sole's edge on the ice, and the runner clear of it.

   ROLL IS REQUIRED rather than defaulted, for the reason PICK() requires its pitch: a
   boot at no roll is a boot on its blade, and calling that a side contact is a claim the
   geometry does not make. And it is NOT AN ANKLE ANGLE — a legal lunge needs 56 to 80
   degrees of it and no ankle everts 56. A skater gets almost all of it by turning the
   leg, which this rig does not model separately, so `roll` carries both and no cuff
   limit applies to it. docs/model.md. */
const SIDE = (t,n,z,roll,point=0) => ({t,n,z,pitch:0,point,roll,onIce:'boot'});

/* A BLADE ON THE ICE, TURNED OFF THE LINE OF TRAVEL — 19/09/2026. Its own helper
   rather than a sixth argument to ON(), for the reason PICK() has one: the yaw is
   not a trim on a normal second blade, it is the whole of what makes this a push.
   Degrees, + anticlockwise from above, the convention hipYaw already uses; what a
   hip will allow is HIP_OUT and HIP_IN and tools/turnout.mjs asserts it.

   NOT FOR THE REFERENCE BLADE. That one is pinned to the path and the path is its
   tracing, so turning it off its own line is a claim that it skids — and a skid
   leaves a scrape, which this guide has no mark for. turnout.mjs refuses it. */
const PUSH = (t,n,z,yaw,pitch=0) => ({t,n,z,pitch,point:ANKLE_POINT,onIce:'blade',yaw});

/* A BLADE SLIDING ACROSS ITSELF — 19/09/2026. The fourth kind of contact, and the
   yaw's other half: PUSH says where the boot points and the ice holds it there,
   this says the ice does not. A stop.

   Steel down and weight on it, so it draws solid. IT HAS AN EDGE AND SAYS WHICH:
   a T-stop rides the trailing blade's outside edge and doing it on the inside is
   the error coaches name, so the edge is the element rather than a detail. It
   cannot be derived the way a second blade's is, because that derivation assumes
   both blades are on one circle and a skid is across the circle, not on it.

   Yaw and edge are both required rather than defaulted, for the reason PICK()
   requires its pitch: a skid with no yaw is a blade running true, and calling
   that a stop would be a pose claiming a contact its geometry does not make.
   SKID_MIN_YAW asserts the floor. What a skid is NOT held to is lean.mjs, whose
   two routes are both claims about an edge that is carrying the skater's weight
   into a circle — a T-stop's trailing blade carries neither. */
const SKID = (t,n,z,yaw,edge,pitch=0) => ({t,n,z,pitch,onIce:'skid',yaw,edge});

/* -- SPINS: WHAT THE PATH SAYS THAT THE POSE CANNOT -------------------------
   A spin is the one move in this file whose PATH does the talking. Everywhere
   else a pose is held along a curve of one radius at one rate. A spin arrives
   travelling, tightens onto a point, holds a position, gathers everything to
   the axis and speeds up, then opens out again - and all four of those are
   facts about the path, not about the pose.

   Two things the path already carried made that nearly free:

   RADIUS IS PER SEGMENT (rig-math.js, buildPath, 19/09/2026), so the entrance
   genuinely spirals in rather than being captioned as doing so.

   ROTATION RATE IS SWEEP DIVIDED BY SPAN, which buildPath has always used to
   allocate samples. So a wind-up that turns faster is a real change of rate
   that the animation plays, not a note under the picture.

   WHAT IT MEANS FOR A SPIN TO BE CENTRED, exactly: the blade's lateral offset
   from the hip EQUALS the path radius. Everywhere else in this file those are
   two free numbers - the offset is lean, the radius is the lobe. In a spin they
   are one number, and the hip stands still because it is sitting at the centre
   of curvature. The entrance is therefore not a separate idea bolted on: it is
   the radius coming down to meet the lean, and the spin begins where they meet.
   tools/spin.mjs asserts it, and asserts the other side too - that the hip is
   still travelling before then, because an exemption can only excuse a pose.

   ONLY THE LATERAL HALF IS ASSERTED. The along-track offset is not zero on a
   sit spin: the fold carries the hip a third of a metre behind the blade and
   the free leg reaching forward is what balances it. That is a question about
   mass, and this rig has markers and no mass, so spin.mjs reports it and
   declines to judge it - as it already did before any of this.

   THE FINAL WIND-UP IS NOT A POSITION. The ISU is explicit: the concluding
   upright position at the end of the spin (final wind-up) is not considered to
   be another position independent of the number of revolutions. So a wind-up
   segment carries `windup: true` and no `position`, and a sit spin that rises
   to upright to finish is still a sit spin rather than a combination.

   A POSITION IS REACHED IN A SEGMENT THAT DOES NOT CLAIM IT. The pose
   interpolates between keyframes, so the frames where a skater is folding into
   a sit are neither upright nor sit. Those get their own short segment with no
   `position`, which is also what the handbook does: revolutions in a non-basic
   position count towards the total and not towards the two a position needs. */
const R_WIDE  = 110;  // the entrance edge, hip still travelling
const R_TIGHT =  42;  // half way in, the hip orbiting what is left of the gap
const R_SPIN  =  12;  // centred - equal to the blade's lateral offset from the hip
const R_OUT   =  80;  // the exit edge, opening out again

/* A SEGMENT AT A NAMED ROTATION RATE, in revolutions per second - the number a
   coach says out loud. buildPath wants a span, which is how long the segment
   lasts, so the span is DERIVED from the rate rather than authored beside it:
   revolutions divided by revolutions per second is seconds. Spans are
   normalised downstream, so writing them in real seconds costs nothing and
   earns something - the move's duration becomes the sum of them instead of a
   second opinion about how long it takes. */
const at = (rate, seg) => ({ ...seg, rate, span: seg.sweep / 360 / rate });

/* Duration is the sum of the spans, because those are seconds. Stating it again
   in the move would be the two-copies-of-a-fact fault this file keeps a list of.
   `radius` is the fallback for a segment that omits one, and `speed` is the
   playback rate the page opens at - Martyn: a spin is worth running slower, so
   a skater sees the movement rather than the result. They can still take it to
   full speed; it just is not where the control starts. */
const spinMove = m => {
  const spans = m.path.map(g => g.span);
  const total = spans.reduce((a, b) => a + b, 0);
  let c = 0;
  const bounds = spans.map(g => (c += g) / total);

  /* A KEY THAT MEANS TO SIT ON A SEGMENT BOUNDARY TAKES THE BOUNDARY EXACTLY.
     Where the path changes foot, or starts claiming a position, is a fraction of
     the clock derived from every span in the move. Authoring that fraction by
     hand is copying a number the code already knows - and being one part in a
     million short of it put the blade the pose rides and the blade the tracing
     is drawn from on different frames for exactly one frame, which spin.mjs
     duly reported. So any key within half a frame of a boundary is snapped to
     it, and the boundary stays the only statement of where it is. Keys authored
     deliberately short of one - to hold a value across the whole of a window -
     are further off than that and are left alone. */
  const SNAP = 0.5 / 320;                        // half a frame of buildPath's 320
  const keys = m.keys.map(k => {
    const b = bounds.find(g => Math.abs(g - k.t) < SNAP);
    return b === undefined ? k : { ...k, t: b };
  });

  return { ...m, keys, radius: R_SPIN, speed: 0.5, duration: +total.toFixed(2) };
};


/* A KEY AT A ONE-FOOT TURN'S WINDOW TAKES THE WINDOW'S BOUNDARY EXACTLY — 03/10/2026.
   poseAt reads the blade's yaw, offset, edge and direction out of cuspAt inside the
   window and out of the keys outside it, so a key a frame inside the window would
   hand the skater back to a key's state with the blade half way round. spinMove's
   snap for spinMove's reason: the boundary is a fraction of the clock derived from
   every span, and authoring it by hand is copying a number the code already knows. */
/* BALANCE IN A ONE-FOOT TURN — 04/10/2026, Session 33, targets set by Martyn and held by
   tools/balance.mjs. On the glides either side of the turn the mass is over the blade's
   contact (±2 cm); through the cusp the contact is on the front of the rocker, 4 to 8 cm
   ahead of the blade's middle; on the exit edge, once the check is held, it is back at the
   middle or a little behind it (−3 to 0). TURN_PITCH is the pitch that puts it there:
   ROCKER·sin(1.6°) is 5.9 cm. The skating blade's place under the hip at each key was then
   solved so the mass sits over it: the glides had been 5 to 10 cm behind the contact.
   Three turns and brackets only; the Salchow's three is a jump's entry and keeps its own. */
const TURN_PITCH = 1.6;
const turnMove = m => {
  const spans = m.path.map(g => g.span);
  const total = spans.reduce((a, b) => a + b, 0);
  let c = 0;
  const bounds = spans.map(g => (c += g) / total);
  const SNAP = 0.5 / 320;
  return { ...m, keys: m.keys.map(k => {
    const b = [0, ...bounds].find(g => Math.abs(g - k.t) < SNAP);
    return b === undefined ? k : { ...k, t: b };
  }) };
};


/* THE OTHER THREE LEFT-FOOT THREE TURNS, WRITTEN ONCE — 03/10/2026, Session 26.
   threeTurn is authored by hand and stays that way; these three are the same move
   read off a different entry, so they are derived from one table rather than copied
   three times with the signs changed by hand.

   Three numbers decide everything. `f` is +1 for a forward entry and -1 for a backward
   one: it flips which way along the track is behind the skater, so every t on the
   free foot and the forward lean flips with it, and so does which side of the track
   is the skater's right. `n` is the lobe's sense and puts the skating blade on the
   outside of the circle (15·n). `s` is which way the blade and the hips turn: into
   the lobe for a three, so equal to `n`, and against it for a bracket (added the same
   day, when the function became turnFrom). The hips start at `base` (0 forwards,
   180 backwards) and end at base + 174·s or so, the pair at the window adding to
   2·base + 180·s, which squares the hip across the circle at the apex as threeTurn's
   comment explains. The skating blade runs from 2 cm ahead of the hip to 2.4 cm behind
   it across the window in the direction of travel at each end (6 and 6 until Session
   33, when balance.mjs's targets moved every key: TURN_PITCH, above turnMove). */
const turnFrom = (turn, foot, edge, dir, name, note) => {
  const f = dir === 'F' ? 1 : -1;
  const lobe = (foot === 'L' ? 1 : -1) * (edge === 'O' ? 1 : -1) * f;
  /* `n` puts the blade on the outside of the lobe; `s` is which way it turns, into the
     lobe for a three and against it for a bracket (TURNS.rotatesInto). For a three
     the two are the same number, so every three drawn before brackets is unchanged. */
  /* ROCKERS AND COUNTERS — 18/12/2026, Martyn: "update the rig to draw ... other missing
     elements". The two one-foot turns that keep their edge (TURNS in skating.js): a rocker
     rotates into its lobe as a three does, a counter against it as a bracket does, and
     both exit onto the other lobe, so after the cusp the blade sits on the outside of the
     NEW lobe (`nx`). For a three or a bracket nx equals n and nothing they draw moves. The
     shoulders wind as the turn's rotating partner does: a rocker as a three, a counter as
     a bracket. Verified against a coach: NO. */
  const rotatesInto = turn === 'three' || turn === 'rocker';
  const edgeChanges = turn === 'three' || turn === 'bracket';
  const n = lobe, s = rotatesInto ? lobe : -lobe, base = dir === 'F' ? 0 : 180;
  /* THE BRACKETS' SHOULDERS — 10/10/2026, Session 37. Until today every shoulder yaw
     here was written against `s`, the way the hips turn. For a bracket that wound the
     shoulders 40° out of the circle before a forward bracket, under a key captioned
     "the shoulders turning into the circle", and held them out of it in the check.
     Coaches' public bracket lessons keep the upper body facing into the circle on the
     way into the turn and through it, forward and backward (one shows it on the backward
     bracket, nose toward the centre; another has the shoulders hug the circle on the back
     inside bracket), and name pulling it out as a fault (coach check, 10/10/2026).

     `w` is which way the shoulders wind against the hips before the cusp. A three winds
     them the way it turns (`s`): into the circle going forwards, outside it going
     backwards, which is how a back three is taught. A bracket winds them into the circle
     whichever way it faces, `n·f`. That is against the turn on a forward bracket and with
     it on a backward one, and the back brackets already had it; only their first key moved.

     After the cusp nothing changed: the shoulders check the rotation (hip − k·s), as on a
     three. The one lesson that describes a bracket's exit calls for a strong check straight
     after the edge change, and nothing read says otherwise. For a three w = s, so every
     three turn draws exactly as before; frame-hash confirms it. The hips still turn with
     `s`, against the lobe on a bracket, which is what makes it one. */
  /* THE FORWARD BRACKETS AND COUNTERS FACE OUT AGAIN — 23/12/2026. The lessons behind the change
     above were on the backward ones, where facing in and leading the turn are the same thing. Going
     forwards they are opposites, and three coaches' videos of the forward brackets agree: the
     back to the circle, in on the skating shoulder with the free one held back, and "facing
     outside my circle"; two say the same of the forward counters. (A third winds the
     counter's shoulders in first and reverses them, which is drawn nowhere.) So on all sixteen
     turns the shoulders lead the way the skater is about to turn. */
  const w = s;
  /* THE FREE FOOT STAYS WHERE IT IS WHILE THE BODY TURNS — 23/12/2026, off the same videos. In a
     bracket or a counter it is kept on one side of the turn along the travel: behind the skating
     foot on an outside entry, ahead of it on an inside one. So a foot at the heel going in is in
     front of the toe coming out, and the other way about. The forward inside rocker's does the
     same from the heel. `c` is that side, 0 for the turns whose free foot goes round with the
     body. A foot that has to change sides passes the skating foot with room to spare. */
  const c = !rotatesInto ? (edge === 'O' ? -1 : 1) : turn === 'rocker' && edge === 'I' && dir === 'F' ? -1 : 0;
  const into = w === n * f;
  const exit = { edge: edgeChanges ? (edge === 'O' ? 'I' : 'O') : edge, dir: dir === 'F' ? 'B' : 'F' };
  const g = exit.dir === 'F' ? 1 : -1;
  const nx = (foot === 'L' ? 1 : -1) * (exit.edge === 'O' ? 1 : -1) * g;
  const R = (t, n, z) => P(t, n, z, 0, NEUTRAL);
  /* Across the hip, on the free leg's side of the skating foot: `q` the skating blade's side, `d` the way faced. */
  const beside = (q, d) => q * d > 0 ? 15*q + 13*d : 2*d;
  const on = (x) => ({ skate: foot, edge: x.edge, dir: x.dir });
  const inn = { edge, dir };
  return turnMove({
    name, note,
    path:[ {kind:'arc', foot, edge, dir, sweep:70, span:195},
           {kind:'arc', foot, edge, dir, sweep:10, span:28, turn},
           {kind:'arc', foot, edge:exit.edge, dir:exit.dir, sweep:70, span:195} ],
    radius:160, duration:4.4,
    keys:[
      {arm:[60,4,18], t:0.00, ph:`Gliding on the ${dir === 'F' ? 'forward' : 'back'} ${edge === 'O' ? 'outside' : 'inside'} edge`,
       hipZ:94, hipYaw:base - 4*s, shYaw:base + (turn === 'three' ? -10*s : 10*w),
       sh:P(-2*f,0,147), L:P(-1*f,15*n,0,-0.5), R:R(-30*f,8*f,14), ...on(inn)},
      {arm:[56,6,18], t:0.30, ph:`Knee bends, the shoulders turning ${into ? 'into' : 'out of'} the circle`, hipZ:89, hipYaw:base - 3*s, shYaw:base + 32*w,
       sh:P(2*f,0,140), L:P(5*f,15*n,0,-1), R:c && c === f ? R(0, beside(n, f), 13) : R(-14*f,8*f,12), ...on(inn)},
      /* THE HIPS ARE HELD AGAINST THE TURN TO THE CUSP — 18/10/2026. Until today they had
         drifted 2° with it by this key, under a caption saying the free hip was held back.
         Coaches put it the same way facing either way: forwards the free hip is "held
         behind, where it stays throughout the turn" (Hubbell); backwards "the free hip is
         forward (following)" (Olson), the trailing side for a skater going backwards. Both
         are the hips held against the rotation; the shoulders' wind does the turning. */
      {arm:[50,8,18], t:0.467, ph:`Rising onto the turn, the free hip held ${dir === 'F' ? 'back' : 'forward, following'}`, hipZ:94, hipYaw:base - 2*s, shYaw:base + 40*w,
       sh:P(0,0,146), L:P(2*f,15*n,0,TURN_PITCH), R:c ? R(13*c,8*f,15) : R(-6*f,8*f,16), ...on(inn)},
      {arm:[52,8,18], t:0.533, ph:'Out of the cusp, the check holding' + (!c ? '' : c === g ? ', the free foot now in front' : ', the free foot now at the heel'), hipZ:92, hipYaw:base + 178*s, shYaw:base + 150*s,
       sh:P(0,0,144), L:P(2.4*g,15*nx,0,TURN_PITCH), R:c ? R(13*c,8*f,15) : R(-6*g,8*f,16), ...on(exit)},
      ...(c !== g ? [] : [{arm:[56,6,18], t:0.68, ph:'The check holding, the free foot kept in front', hipZ:91, hipYaw:base + 176*s, shYaw:base + 155*s,
       sh:P(2*g,0,143), L:P(4.7*g,15*nx,0,-0.5), R:R(18*c,8*g,15), ...on(exit)}]),
      {arm:[60,6,18], t:c === g ? 0.84 : 0.75, ph:c === g ? 'The free foot going back past the skating foot' : 'The check holding, the free leg extending back', hipZ:91, hipYaw:base + 176*s, shYaw:base + 160*s,
       sh:P(2*g,0,143), L:P((c === g ? 3.6 : 1.2)*g,15*nx,0,-0.5), R:c === g ? R(-4*g, beside(nx, g), 16) : R(-52*g,14*g,24), ...on(exit)},
      {arm:[62,6,18], t:1.00, ph:`Running out on the ${exit.dir === 'F' ? 'forward' : 'back'} ${exit.edge === 'O' ? 'outside' : 'inside'} edge`,
       hipZ:94, hipYaw:base + 178*s, shYaw:base + 164*s,
       sh:P(2*g,0,146), L:P(-1*g,15*nx,0,-0.5), R:R(-58*g,16*g,26), ...on(exit)},
    ]});
};

const threeFrom = (...a) => turnFrom('three', ...a);

/* A MOVE SEEN IN A MIRROR — 03/10/2026, Session 26, so the right-foot elements cost one
   line each. Reflecting across the line of travel swaps the feet and the hands, negates
   every n and every angle (hipYaw, shYaw, a foot's yaw and roll), and leaves t, z, pitch,
   the edges and the directions alone. The path's foot swaps too, which flips lobeSense
   and with it the curvature, the cusp's side and the turn's sense, so nothing in the
   rig needs telling. Hands computed from the default carriage are recomputed afterwards
   by the loop at the foot of this file, from the mirrored shoulders. */
const mirrorFoot = q => q && ({ ...q, n: -q.n,
  ...(q.yaw !== undefined ? { yaw: -q.yaw } : {}), ...(q.roll ? { roll: -q.roll } : {}) });
const swapLR = w => w === 'L' ? 'R' : w === 'R' ? 'L' : w;
/* A key's caption read in the mirror: left for right, clockwise for anticlockwise. Until
   04/10/2026 (Session 35) the mirrored moves kept their source's captions, so the right three
   turns and the anticlockwise crossovers told the reader about the left foot. */
const mirrorText = s => s && s.replace(/\b(anti-?clockwise|clockwise|left|right|Left|Right)\b/g, w =>
  ({ left: 'right', right: 'left', Left: 'Right', Right: 'Left', clockwise: 'anticlockwise' })[w] ?? 'clockwise');
const mirrorMove = (m, name, note) => ({ ...m, name, note,
  path: m.path.map(g => g.foot ? { ...g, foot: swapLR(g.foot) } : { ...g }),
  keys: m.keys.map(k => ({ ...k, hipYaw: -k.hipYaw, shYaw: -k.shYaw, sh: mirrorFoot(k.sh),
    ...(k.spine ? { spine: mirrorFoot(k.spine) } : {}),
    L: mirrorFoot(k.R), R: mirrorFoot(k.L),
    ...(k.LH ? { RH: mirrorFoot(k.LH) } : {}), ...(k.RH ? { LH: mirrorFoot(k.RH) } : {}),
    armL: k.armR, armR: k.armL,
    skate: swapLR(k.skate), ...(k.ph ? { ph: mirrorText(k.ph) } : {}) })) });

/* A second row of buttons under the entrances (BodyFrame.astro): `{ label, list }`, the first
   item the move itself (id ''), each other `<move>~<id>`. The arms on the Lutz were the first;
   the cross strokes' direction the second (19/12/2026). */
export const VARIANTS = {};
/* How far each blade of a snowplough slides out from the body's line, degrees. */
const PLOUGH_OUT = 8.35;
export const MOVES = {
  waltz: {
    name:'Waltz jump',
    note:'LFO takeoff · half rotation · RBO landing',
    /* span = this segment's share of the clock. Length ÷ span is the implied
       ground speed, so the run-out is split in two to shed speed the way a
       real one does rather than running out at entry pace. */
    path:[ {kind:'arc',  foot:'L', edge:'O', dir:'F', sweep:99,  span:0.32},
           {kind:'line', len:90,                                 span:0.12},
           {kind:'arc',  foot:'R', edge:'O', dir:'B', sweep:56,  span:0.20},
           {kind:'arc',  foot:'R', edge:'O', dir:'B', sweep:66,  span:0.36} ],
    radius:130, duration:5.6,
    keys:[
      /* THE FREE LEG FOLDED AND UNFOLDED TWICE, AND THAT WAS THE BUG — 30/08/2026.

         Martyn, watching this move: the free boot rotates a couple of times in the
         top-down view towards the end with no visible reason, and the rear view
         draws it in profile pointing at the ice, which the leg position makes
         impossible.

         Both reports are one fault and it is here, not in the renderer. The free
         leg's extension was authored inconsistently — 45%, 82%, 56%, 54%, 82%, 82%
         of reach across the landing and run-out — so between keyframes the leg
         folded and unfolded, the shin swept through HORIZONTAL, and bootDir builds
         a free boot square to the shin. A boot square to a horizontal shin points
         straight at the ice. That is the same failure that made the lunge
         undrawable, written up in docs/model.md, and freefoot.mjs had been red on
         exactly these frames since Session 05.

         The spin was the second symptom of the first. The top-down glyph takes its
         heading from the boot direction's horizontal part, and that part fell to
         0.071 of unit length — so the heading was noise, and the toe appeared to
         whip 170 degrees in eight frames. It is worth being precise about this: the
         rotation is REAL, not a numerical artefact. The boot genuinely pitched from
         toe-forward, through pointing at the ice, to toe-backward. Deriving the
         heading from the boot's lateral axis instead would have held steady at -9
         degrees throughout — and would have been a LIE, hiding a real 180-degree
         flip. The renderer was drawing an impossible pose faithfully.

         Fixed by holding the extension roughly constant, near 90% of reach to the
         ankle, with the free foot's height following the hip. The solver was used
         to find the range and then the numbers were authored by hand, because
         model.md's rule stands: an optimiser minimising a scalar has no idea what a
         landing is, and one of the three failures on record moved a landing foot
         half a metre to minimise exactly this angle.

         The free leg also passes LOW through the takeoff swing now, close to the
         ice, which is both what fixes the swing's own stretch and what a swing
         actually does. Two keys, z 20 to 16 and 26 to 10.

         Result: 85 frames over the 60-degree limit in four stretches, worst 85.9,
         became ZERO, worst 59.1 — and the last six of those were in the AIR, between
         the peak and the touchdown, closed by one number: the descending key's free
         foot from z 52 to 46, which is where a foot reaching for the ice should be
         anyway. That stretch predated this session's edits and had been reported by
         freefoot.mjs all along. The minimum horizontal component of the boot
         direction went from 0.071 to 0.571, so the top-down glyph has a heading to
         draw in every frame. See the freefoot section in docs/state-of-play.md:
         that checker said the fix was the pose or the limit, and it was the pose.

         The landing keys leaned OUT of the landing circle until 29/08/2026: the
         skating foot sat on the inside of the lobe, so the body fell away from the
         edge it was supposedly on. Invisible frame by frame — a lateral offset on
         a leaning skater looks like a lateral offset whichever way it points — and
         it survived a session being read as evidence that the feet were crossed.
         tools/lean.mjs asserts it now, from the lobe and from the edge letter.

         Free-leg side is body-relative, not track-relative. Before the rotation the
         skater faces the way they are going, so the trailing leg is at negative t;
         after it they face backwards, so a leg extended behind them points along the
         direction of travel, at positive t. Getting that backwards is invisible frame
         by frame and obvious on a contact sheet.

         THE FREE LEG IS COLLECTED BEFORE IT COMES THROUGH — 19/12/2026, coaches' public
         material: the free leg is not held stretched back while the skating knee bends (a
         straight free leg swung round makes the jump spinny and low); after the push it
         drops in behind, then moves through before the skater rises off the knee. It was
         55 cm back at the bend; it is 26. */
      {arm:[64,10,18], t:0.00, ph:'Set-up on the forward outside edge', hipZ:96, hipYaw:-8, shYaw:-24,
       sh:P(-4,0,148), L:P(-3.7,14,0,-0.5), R:P(-49,-6,27,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      {arm:[60,-2,24], t:0.14, ph:'Knee bends, edge deepens, the free leg drawn in behind', hipZ:86, hipYaw:-6, shYaw:-20,
       sh:P(2,0,132), L:P(19,18,0,-1), R:P(-26,-5,16,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      {arm:[54,16,18], t:0.25, ph:'Free leg swings through', hipZ:92, hipYaw:-2, shYaw:-10,
       sh:P(0,0,138), L:P(15,16,0,0.5), R:P(0,-4,10,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      {arm:[50,26,6], t:0.30, ph:'Takeoff: leg and knee drive up', hipZ:100, hipYaw:8, shYaw:2,
       sh:P(-4,0,154), L:P(2,8,2,1.6), R:P(46,0,62,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      {arm:[36,22,6], t:0.32, ph:'Blade leaves the ice', hipZ:118, hipYaw:26, shYaw:18,
       sh:P(-4,0,170), L:P(-12,6,30,0,NEUTRAL), R:P(40,-2,70,0,NEUTRAL), skate:null},
      {arm:[26,16,10], t:0.36, ph:'Rising, rotation begins', hipZ:126, hipYaw:70, shYaw:56,
       sh:P(-2,0,178), L:P(-26,4,36,0,NEUTRAL), R:P(30,-4,62,0,NEUTRAL), skate:null},
      {arm:[22,14,12], t:0.39, ph:'Peak: legs pass', hipZ:132, hipYaw:110, shYaw:98,
       sh:P(0,0,184), L:P(-10,8,42,0,NEUTRAL), R:P(12,-8,44,0,NEUTRAL), skate:null},
      {arm:[26,14,12], t:0.42, ph:'Descending, reaching for the ice', hipZ:114, hipYaw:158, shYaw:142,
       sh:P(-2,0,166), L:P(-28,-2,42,0,NEUTRAL), R:P(-2,0,26,0,NEUTRAL), skate:null},
      {arm:[34,14,14], t:0.44, ph:'Front of the blade touches down', hipZ:98, hipYaw:180, shYaw:162,
       sh:P(-4,0,148), L:P(-36,18,28,0,NEUTRAL), R:P(-4,11,1,3,NEUTRAL), skate:'R', edge:'O', dir:'B'},
      {arm:[46,12,16], t:0.48, ph:'Rolling back along the blade, the free leg passing the skating foot', hipZ:96, hipYaw:178, shYaw:158,
       sh:P(-6,0,146), L:P(-4,27,16,0,NEUTRAL), R:P(-4,15,0,1), skate:'R', edge:'O', dir:'B'},
      {arm:[58,10,18], t:0.55, ph:'Knee absorbs: deepest landing position', hipZ:84, hipYaw:176, shYaw:152,
       sh:P(-8,0,136), L:P(68,18,34,0,NEUTRAL), R:P(-20,17,0,-1), skate:'R', edge:'O', dir:'B'},
      {arm:[62,8,18], t:0.70, ph:'Check holds, edge running', hipZ:91, hipYaw:174, shYaw:150,
       sh:P(-10,0,143), L:P(87,16,46,0,NEUTRAL), R:P(-0.8,18,0,-0.5), skate:'R', edge:'O', dir:'B'},
      {arm:[63,9,18], t:0.86, ph:'Rising out of the landing knee', hipZ:96, hipYaw:174, shYaw:154,
       sh:P(-6,0,148), L:P(86,16,48,0,NEUTRAL), R:P(2.6,17,0), skate:'R', edge:'O', dir:'B'},
      {arm:[64,10,18], t:1.00, ph:'Run-out: still on the back outside edge', hipZ:98, hipYaw:172, shYaw:158,
       sh:P(-5,0,150), L:P(84,15,48,0,NEUTRAL), R:P(3.4,15,0), skate:'R', edge:'O', dir:'B'},
    ]},

  /* THE FORWARD OUTSIDE THREE TURN — 03/10/2026, Session 26, the rig for lfo-three
     and the entry to the Salchow. Step 2 of the plan Martyn set in Session 24.

     THE TURN IS A PATH SEGMENT AND NOT A POSE. The middle arc carries `turn:'three'`
     and the entry edge, and inside it cuspAt drives the blade: its yaw comes round
     from 0 to 180 on the smoothstep the hips are interpolated on, it grips the whole
     time, and the point where it touches the ice is carried in to the cusp and back
     out. The edge and direction change at the apex. Nothing between the two keys at
     the window's ends is authored, so the tracing, the blade and the edge letter
     cannot disagree. rig-math.js has the construction.

     THE HIPS TURN WITH THE BLADE, and their two ends add to 180 on purpose: 6 going
     in and 174 coming out. That puts the hip square across the circle at the same
     instant as the blade, which is where the edge changes, so the skater is over the
     outside edge until the apex and over the inside edge after it. Turning the hips
     ahead of a gripping blade was the toe-in Session 24's attempt failed on.

     THE BLADE RUNS FROM 6 cm AHEAD OF THE HIP TO 6 cm BEHIND IT across the window,
     and the cusp's own along-track offset is zero at the apex, so the blade is under
     the hip exactly where the edge changes. Either side of the apex the body is then
     over the edge it is on. The forward bend sits the blade 12 cm ahead and the
     backward one 10 cm behind, which is where the shin stays inside the boot.

     THE SHOULDERS LEAD GOING IN AND CHECK COMING OUT: 30 degrees ahead of the hips
     on the bent knee before the turn, 24 behind them on the exit. The rise onto the
     turn and the bend after it are hipZ 88 to 94 and back down to 90.

     The cusp is 0.34 of the window's 28 cm on the circle, about 9.5 cm. Smaller is a
     shorter window, which is a faster turn.

     CHECKED AGAINST COACHES' TEACHING, 04/10/2026 (the guidance, not their words): bend
     on the entry edge, rise to release the turn, bend again after it; the shoulders turn
     into the circle beforehand and check afterwards without over-twisting; and the free
     hip is held back on the entry and through the turn, not allowed to come round early.
     The knee and the shoulders already did that. The hips led by 6 degrees at the rise and
     now lead by 2, the Salchow's numbers (0, 2, 178), so the pelvis comes round through
     the cusp and not before it. Same change in turnFrom, so every three turn and bracket.

     Verified against a coach: NO. How fast the blade comes round is the open part. */
  threeTurn: turnMove({
    name:'Forward outside three turn',
    note:'LFO · the blade turning half a circle on its edge, the cusp in the tracing · LBI',
    path:[ {kind:'arc', foot:'L', edge:'O', dir:'F', sweep:70, span:195},
           {kind:'arc', foot:'L', edge:'O', dir:'F', sweep:10, span:28, turn:'three'},
           {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:70, span:195} ],
    radius:160, duration:4.4,
    keys:[
      {arm:[60,4,18], t:0.00, ph:'Gliding on the forward outside edge', hipZ:94, hipYaw:-4, shYaw:-10,
       sh:P(-2,0,147), L:P(-1,15,0,-0.5), R:P(-30,8,14,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      {arm:[56,6,18], t:0.30, ph:'Knee bends, the shoulders turning into the circle', hipZ:89, hipYaw:-3, shYaw:32,
       sh:P(2,0,140), L:P(5,15,0,-1), R:P(-14,8,12,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      /* Held against the turn to the cusp, as turnFrom's threes are (18/10/2026). */
      {arm:[50,8,18], t:0.467, ph:'Rising onto the turn, the free hip held back', hipZ:94, hipYaw:-2, shYaw:40,
       sh:P(0,0,146), L:P(2,15,0,TURN_PITCH), R:P(-6,8,16,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      {arm:[52,8,18], t:0.533, ph:'Out of the cusp, checked on the back inside edge', hipZ:92, hipYaw:178, shYaw:150,
       sh:P(0,0,144), L:P(-2.4,15,0,TURN_PITCH), R:P(6,8,16,0,NEUTRAL), skate:'L', edge:'I', dir:'B'},
      {arm:[60,6,18], t:0.75, ph:'The check holding, the free leg extending back', hipZ:91, hipYaw:176, shYaw:160,
       sh:P(-5,0,143), L:P(-1.5,15,0,-0.5), R:P(52,-14,24,0,NEUTRAL), skate:'L', edge:'I', dir:'B'},
      {arm:[62,6,18], t:1.00, ph:'Running out on the back inside edge', hipZ:94, hipYaw:178, shYaw:164,
       sh:P(-5,0,146), L:P(1,15,0,-0.5), R:P(58,-16,26,0,NEUTRAL), skate:'L', edge:'I', dir:'B'},
    ]}),

  lfiThree: threeFrom('L','I','F', 'Forward inside three turn',
    'LFI · the blade turning half a circle on its edge, the cusp in the tracing · LBO'),
  lboThree: threeFrom('L','O','B', 'Back outside three turn',
    'LBO · the blade turning half a circle on its edge, the cusp in the tracing · LFI'),
  lbiThree: threeFrom('L','I','B', 'Back inside three turn',
    'LBI · the blade turning half a circle on its edge, the cusp in the tracing · LFO'),

  /* THE BRACKETS — 03/10/2026, Session 26, Martyn: try them. The three turn's
     construction with the rotation reversed: a bracket turns AGAINST its lobe, so
     cuspAt's sense is the lobe's negative and the cusp points out of the circle
     (TURNS.bracket.rotatesInto is false). The first time that branch of cuspAt has met
     a real move, so it was looked at as well as checked.

     The lean holds through the apex for a reason worth writing down, because it is
     not the three turn's. With the cusp pointing outwards the blade moves AWAY from the
     hip, out to about 25 cm, so one frame either side of the apex the body is already
     several centimetres over the edge it is on, more than the cusp's along-track
     offset can undo. Verified against a coach: NO. */
  lfoBracket: turnFrom('bracket','L','O','F', 'Forward outside bracket',
    'LFO · the blade turning half a circle against the curve, the cusp pointing out · LBI'),
  lfiBracket: turnFrom('bracket','L','I','F', 'Forward inside bracket',
    'LFI · the blade turning half a circle against the curve, the cusp pointing out · LBO'),
  lboBracket: turnFrom('bracket','L','O','B', 'Back outside bracket',
    'LBO · the blade turning half a circle against the curve, the cusp pointing out · LFI'),
  lbiBracket: turnFrom('bracket','L','I','B', 'Back inside bracket',
    'LBI · the blade turning half a circle against the curve, the cusp pointing out · LFO'),
  /* Rockers and counters: the edge kept, the lobe reversed (turnFrom, above). */
  lfoRocker: turnFrom('rocker','L','O','F', 'Forward outside rocker',
    'LFO · the blade turning half a circle with the curve, onto the other lobe · LBO'),
  lfiRocker: turnFrom('rocker','L','I','F', 'Forward inside rocker',
    'LFI · the blade turning half a circle with the curve, onto the other lobe · LBI'),
  lboRocker: turnFrom('rocker','L','O','B', 'Back outside rocker',
    'LBO · the blade turning half a circle with the curve, onto the other lobe · LFO'),
  lbiRocker: turnFrom('rocker','L','I','B', 'Back inside rocker',
    'LBI · the blade turning half a circle with the curve, onto the other lobe · LFI'),
  lfoCounter: turnFrom('counter','L','O','F', 'Forward outside counter',
    'LFO · the blade turning half a circle against the curve, onto the other lobe · LBO'),
  lfiCounter: turnFrom('counter','L','I','F', 'Forward inside counter',
    'LFI · the blade turning half a circle against the curve, onto the other lobe · LBI'),
  lboCounter: turnFrom('counter','L','O','B', 'Back outside counter',
    'LBO · the blade turning half a circle against the curve, onto the other lobe · LFO'),
  lbiCounter: turnFrom('counter','L','I','B', 'Back inside counter',
    'LBI · the blade turning half a circle against the curve, onto the other lobe · LFI'),

  /* THE SALCHOW — 03/10/2026, Martyn: he is working towards it, so it is the first
     single jump to get a rig after the waltz.

     WHAT IT IS, in the model's own terms: takeoff LBI, no pick, one rotation, landing
     RBO (skating.js JUMPS). Both edges have the same lobe sense, so the tracing is one
     long curve broken only by the flight.

     IT STARTS ON THE FORWARD OUTSIDE EDGE AND GOES IN THROUGH THE THREE TURN, which
     is the usual way in. The first build, on 03/10/2026, drew it this way and failed
     four checkers, because the rig could not turn a gripping blade; it began checked
     on the back inside edge instead. Session 26 gave the rig the cusp (cuspAt in
     rig-math.js, and threeTurn above), and the entry went back in as it was first
     written: an LFO arc, a turn segment and three keys. The keys either side of the
     window are threeTurn's, with the hips at 2 and 178 so that they add to 180 and
     square up across the circle with the blade. Prepending them moved every later
     key from t to (0.288 + t) / 1.288, which is the same instant of the jump on a
     clock 1.6 seconds longer.

     THE ROTATION IS COUNTED IN hipYaw AND NEVER WRAPPED. Backwards is 180. The swing
     of the free leg turns the hips about 25 degrees on the ice before the blade
     leaves (the shoulders lead further), which is as far as the skating hip can turn
     against a blade still gripping its line; the air does the remaining 335 to 540,
     which faces backwards again on the landing. 540 and not 180, because poseAt
     interpolates the number: a key at 180 after one at 400 would unwind the skater
     through the air the wrong way.

     THE FREE LEG IS AUTHORED IN THE TRACK FRAME, like every foot in this file, so the
     side it is on depends on which way the skater faces. On the back inside edge the
     right leg extended behind is at +t, swung out to the skater's right it is at -n,
     and through the front it is at -t. The air keys were placed body-relative
     (forwards, to the right), turned into t and n through anterior() and lateral() at
     each key's hipYaw, and written here as numbers, so the file stays authored.

     THE LANDING IS THE WALTZ JUMP'S, 360 degrees further round: the same RBO edge, the
     same toe-first touchdown, the same free leg held back and neutral (Martyn,
     20/09/2026: a landing free foot is pushed back and neutral, not pointed).

     CHECKED AGAINST COACHES' TEACHING, 04/10/2026 (the guidance, not their words): the
     free leg swings wide and well inside the circle, low and close to the ice, while the
     body drops into the circle on a bent knee; then the skater comes up to be straight
     at the moment of takeoff. The keys already did that: the leg swings 42 cm out to the
     inside at a hip of 84, comes through in front as the hip rises to 92, and the takeoff
     is at 102. Nothing changed.

     Verified against a coach: NO. */
  salchow: turnMove({
    name:'Salchow',
    note:'LBI takeoff out of a three turn, no pick · one rotation · RBO landing',
    path:[ {kind:'arc',  foot:'L', edge:'O', dir:'F', sweep:60,  span:0.24},
           {kind:'arc',  foot:'L', edge:'O', dir:'F', sweep:12,  span:0.048, turn:'three'},
           {kind:'arc',  foot:'L', edge:'I', dir:'B', sweep:120, span:0.48},
           {kind:'line', len:70,                                 span:0.10},
           {kind:'arc',  foot:'R', edge:'O', dir:'B', sweep:56,  span:0.18},
           {kind:'arc',  foot:'R', edge:'O', dir:'B', sweep:66,  span:0.24} ],
    radius:130, duration:7.0,
    keys:[
      {arm:[60,4,18], t:0, ph:'Gliding on the forward outside edge', hipZ:94, hipYaw:-4, shYaw:-10,
       sh:P(-2,0,147), L:P(4,15,0,-0.5), R:P(-30,8,14,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      {arm:[56,6,18], t:0.0932, ph:'Knee bends, the shoulders turning into the circle', hipZ:88, hipYaw:0, shYaw:30,
       sh:P(2,0,139), L:P(12,15,0,-1), R:P(-14,8,12,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      {arm:[50,8,18], t:0.1863, ph:'The three turn: rising, the hips coming round with the blade', hipZ:94, hipYaw:2, shYaw:36,
       sh:P(0,0,146), L:P(6,15,0,0.5), R:P(-6,8,16,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      {arm:[60,6,18], t:0.2236, ph:'Out of the three turn, checked on the back inside edge', hipZ:92, hipYaw:178, shYaw:162,
       sh:P(-2,0,144), L:P(-6,15,0,-0.5), R:P(6,8,16,0,NEUTRAL), skate:'L', edge:'I', dir:'B'},
      {arm:[64,8,18], t:0.3634, ph:'Free leg held back, the edge running', hipZ:92, hipYaw:176, shYaw:160,
       sh:P(-4,0,142), L:P(-0.1,15,0,-0.5), R:P(50,-8,22,0,NEUTRAL), skate:'L', edge:'I', dir:'B'},
      {arm:[60,10,20], t:0.472, ph:'Skating knee bends, the free leg reaching back', hipZ:82, hipYaw:174, shYaw:158,
       sh:P(-6,0,132), L:P(-20,16,0,-1), R:P(54,-10,14,0,NEUTRAL), skate:'L', edge:'I', dir:'B'},
      {arm:[52,14,20], t:0.5342, ph:'The free leg swings out wide', hipZ:84, hipYaw:186, shYaw:200,
       sh:P(-6,0,134), L:P(-18,16,0,-1), R:P(10,-42,16,0,NEUTRAL), skate:'L', edge:'I', dir:'B'},
      {arm:[46,18,16], t:0.573, ph:'Free leg through in front, the shoulders leading', hipZ:92, hipYaw:196, shYaw:236,
       sh:P(-2,0,142), L:P(-10,14,0,1), R:P(-36,-14,34,0,NEUTRAL), skate:'L', edge:'I', dir:'B'},
      {arm:[40,20,8], t:0.5924, ph:'Takeoff: the skating knee drives up', hipZ:102, hipYaw:202, shYaw:256,
       sh:P(-2,0,154), L:P(-4,8,2,1.6), R:P(-34,-4,52,0,NEUTRAL), skate:'L', edge:'I', dir:'B'},
      {arm:[30,16,10], t:0.604, ph:'Blade leaves the ice', hipZ:118, hipYaw:243, shYaw:290,
       sh:P(-2,0,170), L:P(-6,-12,32,0,NEUTRAL), R:P(-10,26,56,0,NEUTRAL), skate:null},
      {arm:[22,14,12], t:0.6312, ph:'Peak: arms in, legs together', hipZ:130, hipYaw:390, shYaw:396,
       sh:P(0,0,182), L:P(3,-5,34,0,NEUTRAL), R:P(7,5,33,0,NEUTRAL), skate:null},
      {arm:[26,14,12], t:0.6545, ph:'Descending, the landing leg reaching for the ice', hipZ:112, hipYaw:500, shYaw:492,
       sh:P(-2,0,164), L:P(-20,-14,38,0,NEUTRAL), R:P(3,-5,23,0,NEUTRAL), skate:null},
      {arm:[34,14,14], t:0.6739, ph:'Toe of the blade touches down', hipZ:98, hipYaw:540, shYaw:522,
       sh:P(-4,0,148), L:P(-36,18,26,0,NEUTRAL), R:P(-4,11,1,3,NEUTRAL), skate:'R', edge:'O', dir:'B'},
      {arm:[46,12,16], t:0.7127, ph:'Rolling back along the blade, the free leg passing the skating foot', hipZ:96, hipYaw:538, shYaw:518,
       sh:P(-6,0,146), L:P(-4,27,16,0,NEUTRAL), R:P(-4,15,0,1), skate:'R', edge:'O', dir:'B'},
      {arm:[58,10,18], t:0.7671, ph:'Knee absorbs: deepest landing position', hipZ:84, hipYaw:536, shYaw:512,
       sh:P(-10,0,136), L:P(68,18,34,0,NEUTRAL), R:P(-15,17,0,-1), skate:'R', edge:'O', dir:'B'},
      {arm:[62,8,18], t:0.8758, ph:'Check holds, edge running', hipZ:91, hipYaw:534, shYaw:510,
       sh:P(-10,0,143), L:P(87,16,46,0,NEUTRAL), R:P(-0.8,18,0,-0.5), skate:'R', edge:'O', dir:'B'},
      {arm:[64,10,18], t:1.0, ph:'Run-out: still on the back outside edge', hipZ:98, hipYaw:532, shYaw:518,
       sh:P(-5,0,150), L:P(84,15,48,0,NEUTRAL), R:P(3.4,15,0), skate:'R', edge:'O', dir:'B'},
    ]}),

  spiral: {
    name:'Spiral',
    note:'held position · free leg at or above hip height',
    path:[{kind:'arc', foot:'L', edge:'O', dir:'F', sweep:150}],
    radius:150, duration:5,
    keys:[
      /* THE FREE LEG WAS BENT, ON A POSITION WHOSE WHOLE LINE IS THE EXTENSION —
         corrected 30/08/2026. Martyn, looking at the live page: "the free leg is
         supposed to be extended not bent sharply at the knee." He is right, and it
         had been like that since Session 01.

         Held at 69% of reach with the drawn knee 24 cm BELOW the hip. Nothing
         caught it: reach.mjs asserts a leg is not too LONG and nothing asserted a
         leg claiming an extended line is not too short. It is the same fault the
         extended edge had in Session 04, found the same way — by measuring a
         different position and noticing this one on the way past.

         It could not be fixed before today. Straightening the leg pushes the free
         boot down: at the old fixed ankle of 10 degrees the same straight leg reads
         61 degrees against freefoot.mjs's limit of 60, so the pose was bent because
         the alternative was illegal. With the ankle authored per foot it reads 49.
         That is what the ANKLE_MAX work was for.

         Now 94% of reach with the knee 6 cm below the hip — a long line with a soft
         knee rather than a locked one, which is as straight as the pose gets without
         failing reach.mjs. The free foot stays at the height it always had, about
         24 cm above the hip: the leg was lengthened, not lifted.

         All three keys were solved together against every interpolated frame, not
         authored one at a time. Two hand-written attempts each produced a stretch
         over the limit — one at f=0.24 and one at f=0.00 — which is the fault
         Session 12 recorded on the waltz jump: a free leg whose extension changes
         between keys sweeps its shin through horizontal, and a boot square to a
         horizontal shin points at the ice. Worst frame now 50 degrees against a
         limit of 60.

         The foot is authored near the boot's limit throughout, which is a CLAIM and
         not a measurement: that a skater in a spiral points the free foot as hard as
         the boot allows, from the entry onwards. It is what a coach says out loud,
         and it is the first thing to put to one. */
      {t:0.00, ph:'Entering the position', hipZ:95, hipYaw:-4, shYaw:-12,
       sh:P(16,0,139), L:P(0,10,0), R:P(-95,-2,80,0,POINTED), skate:'L', edge:'O', dir:'F'},
      {t:0.34, ph:'Free leg rising, chest lifts', hipZ:94, hipYaw:-6, shYaw:-14,
       sh:P(28,0,130), L:P(0,13,0), R:P(-98,-2,112,0,POINTED), skate:'L', edge:'O', dir:'F'},
      {t:1.00, ph:'Held: hips square, leg above the hip', hipZ:94, hipYaw:-6, shYaw:-14,
       sh:P(34,0,124), L:P(0,14,0), R:P(-98,-2,119,0,POINTED), skate:'L', edge:'O', dir:'F'},
    ]},

  /* BIS Skills 1, exercise 2: a backward outside "extended position", held for a
     minimum of a third of a circle or three seconds. The sweep is 180 degrees and
     the position is complete a third of the way through, so the held part is the
     120 degrees the syllabus asks for and the duration leaves 3.5 seconds of it.

     It is the same shape as the waltz jump's run-out, which is not a coincidence:
     both are a checked back outside edge with the free leg extended behind the
     body. Note again that "behind the body" is POSITIVE t here — the skater is
     travelling backwards, so behind them is the way they are going.

     Authored on the right foot deliberately. Every other held position in this
     file skates on the left, so lean.mjs had no right-footed forward-or-backward
     pair to check the body route against; RBO gives it one.

     The held key sits on the STRAIGHT branch of twoBone on purpose. A free leg
     reaching back and down with a bent knee puts the shin near horizontal, and
     bootDir builds a free boot square to the shin — so the boot comes out
     pointing at the ice and freefoot.mjs calls it a pointe. Straighten the leg
     and the shin lies along the leg instead and the boot behaves. The two
     branches are only a few centimetres apart: at hipZ 90 the free foot at
     (60,12,28) reads -54 degrees and at (60,12,32) it reads -68. That
     sensitivity is real and lives at full extension, which is exactly where a
     held position wants to sit.

     There are two knees here and they are not the same knee. bootDir solves from
     the blade; the renderer draws from the ankle, which is 15 cm nearer the hip.
     So a leg past full reach to the blade still DRAWS bent, and the first version
     of this pose passed every checker while showing a visibly folded free leg on
     a position whose whole name is "extended". Held at 98% of reach to the ankle
     the knee is 9 cm off the line, which is a soft knee rather than a locked one,
     and that is as straight as the pose gets without failing reach.mjs. */
  extendedEdge: {
    name:'Extended edge',
    note:'held position · sustained back outside edge, free leg extended and turned out',
    path:[{kind:'arc', foot:'R', edge:'O', dir:'B', sweep:180}],
    radius:165, duration:5.2,
    keys:[
      {t:0.00, ph:'Stepping onto the back outside edge', hipZ:96, hipYaw:178, shYaw:166,
       sh:P(-6,0,148), L:P(36,10,20), R:P(-14,12,0,-0.5), skate:'R', edge:'O', dir:'B'},
      {t:0.33, ph:'Free leg extends, check holds', hipZ:92, hipYaw:176, shYaw:159,
       sh:P(-9,0,142), L:P(56,12,19), R:P(-18,16,0,-0.5), skate:'R', edge:'O', dir:'B'},
      {t:1.00, ph:'Held: extended, free foot turned out', hipZ:90, hipYaw:175, shYaw:157,
       sh:P(-11,0,140), L:P(68,12,18), R:P(-18,16,0,-0.5), skate:'R', edge:'O', dir:'B'},
    ]},

  /* THE FIRST POSE IN THIS FILE WITH TWO BLADES ON THE ICE — 30/08/2026.

     British Ice Skating's Skills 1 slalom is written as pairs: (1)RFI & LFO
     two-foot power change of edge, (2)RFO & LFI. This is the state either side
     of one of those changes, held rather than changed, and it is what closes the
     exercise's oldest gap.

     WHY THE POSITION AND NOT THE CHANGE. A power change of edge passes through a
     flat, where the lobe has no centre and lean.mjs's TRACK route has nothing to
     assert against — sign(n) has to pass through zero and there is no right
     answer at the crossing. Authoring the change would have meant giving that
     checker an exemption on its first day of holding two blades, which is the one
     cost this session set out not to pay. Changes of edge are the edge diagram's
     job in this repository and always have been; the rig draws bodies. What the
     flat needs is written up in docs/model.md, next to the slip step, because
     they are the same missing thing seen twice.

     R IS THE REFERENCE BLADE and L is declared with onIce alone. L's edge is
     never written down: both blades are on one circle, so they share a lobeSense,
     and secondFoot derives LFO from RFI and a forward direction. Writing "O" here
     would be the second source of truth style.md bans, and it would let somebody
     author RFI & LFI — a pair that cannot exist.

     Both pitches are a real half-degree rather than zero. An authored zero makes
     the boot's up-axis subtraction a no-op and hid the end-on roll collapse for
     four sessions; the spiral and the teapot are the poses that could not show
     it. A new pose should never be the one that hides the next one. */
  twoFoot: {
    name:'Two-foot edge',
    note:'both blades on the ice · RFI and LFO, one outside and one inside, on one lobe',
    path:[{kind:'arc', foot:'R', edge:'I', dir:'F', sweep:120}],
    radius:200, duration:4.4,
    keys:[
      /* Both feet sit to the same side of the hip, which is the whole of the
         lean: at hipZ 96 a mean offset of 15 cm is about 9 degrees, which is a
         shallow lobe and what a slalom actually is. The left foot is the nearer
         one to the hip because n is measured to the skater's RIGHT.

         HIP HEIGHT WAS CHOSEN BY MEASUREMENT, not by eye. The first draft sat at
         hipZ 92 and shin.mjs failed the LEFT leg at 31 and 32 degrees against the
         boot's 28 — caught on the second blade, on the first run after that
         checker was generalised, which is the whole argument for generalising it
         rather than leaving it reading the reference foot. Sweeping hip height
         against shin lean shows the angle is almost entirely a function of leg
         extension and barely of the lateral offset: 28-29 degrees at hipZ 92,
         25 at 94, 21 at 96. Raising the hip fixes it; moving the feet does not. */
      {t:0.00, ph:'Stepping onto two feet', hipZ:97, hipYaw:0, shYaw:-4,
       sh:P(-2,0,149), L:ON(-3,5,0,-0.5), R:P(3,17,0,-0.5),
       skate:'R', edge:'I', dir:'F'},
      {t:0.35, ph:'Both blades settle onto the lobe', hipZ:96, hipYaw:0, shYaw:-5,
       sh:P(0,0,148), L:ON(-3,8,0,-0.5), R:P(3,20,0,-0.5),
       skate:'R', edge:'I', dir:'F'},
      {t:1.00, ph:'Held: the right blade inside, the left outside', hipZ:96, hipYaw:0, shYaw:-5,
       sh:P(1,0,148), L:ON(-3,9,0,-0.5), R:P(3,21,0,-0.5),
       skate:'R', edge:'I', dir:'F'},
    ]},

  teapot: {
    name:'Teapot',
    note:'held position · low glide, free leg forward',
    path:[{kind:'arc', foot:'L', edge:'I', dir:'F', sweep:120}],
    radius:170, duration:4.4,
    keys:[
      {t:0.00, ph:'Standing glide', hipZ:96, hipYaw:0, shYaw:-6,
       sh:P(-2,0,146), L:P(0,-8,0), R:P(-27,5,19), skate:'L', edge:'I', dir:'F'},
      {t:0.42, ph:'Sinking, free leg reaches forward', hipZ:62, hipYaw:0, shYaw:-4,
       sh:P(22,0,106), LH:PH(68,-16,84), RH:PH(68,16,84), L:P(30,-6,0), R:P(66,8,22,0,NEUTRAL), skate:'L', edge:'I', dir:'F'},
      {t:1.00, ph:'Held low, free leg extended', hipZ:40, hipYaw:0, shYaw:-2,
       sh:P(31,0,79), LH:PH(80,-14,62), RH:PH(80,16,62), L:P(29,-5,0), R:P(100.4,8,32,0,NEUTRAL), skate:'L', edge:'I', dir:'F'},
    ]},

  /* AN UPRIGHT SPIN, LBI, anticlockwise.

     lobeSense(L,I,B) = +1, anticlockwise, which is the direction an
     anticlockwise skater actually spins - so the model picks the foot and the
     edge without being told, here and in every spin below.

     REBUILT 19/09/2026 WITH AN ENTRANCE AND AN EXIT. Martyn: a spin needs an
     entrance and an exit, and bringing the arms in increases the speed. Both
     were missing. The move began at "Rotation established" and ended "Held",
     turning at one rate throughout, which drew the RESULT of a spin and never
     the doing of it - and the arms were wide and motionless while the thing
     they most obviously control is how fast it goes.

     The rate is now authored per phase and the wind-up is a real acceleration
     the animation plays: 1.8 revolutions per second when the position is first
     held, 2.9 by the end of the wind-up. The ISU lists "clear increase of speed"
     as a Level feature, and one of the six that can earn Level 4, so this is the
     element's own vocabulary rather than a flourish. tools/gather.mjs asserts
     that the rate and the gather agree. */
  uprightSpin: spinMove({
    name:'Upright spin',
    note:'back inside edge: entered, centred, wound up and stepped out',
    path:[
      at(0.70, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:180, radius:R_WIDE}),
      at(1.30, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:250, radius:R_TIGHT}),
      /* TWO TURNS CENTRED BEFORE ANYTHING COMES IN — 18/10/2026, after the coach check of
         10/10: ISI waits "for at least two revolutions before starting to bring the arms
         and legs in". This arc was 400°, with the free foot already drawing in at its end;
         it is now 720° at the centred rate with the arms and free leg held where centring
         left them, and the draw-in moved into the arc after it. Key times below are the
         arcs' boundaries on the new clock. */
      at(1.80, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:720, radius:R_SPIN, position:'upright'}),
      at(2.10, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:400, radius:R_SPIN, position:'upright'}),
      at(2.90, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:560, radius:R_SPIN, windup:true}),
      at(1.40, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:150, radius:R_OUT}),
    ],
    keys:[
      /* The blade's lateral offset comes down 16 -> 12 while the path radius
         comes down 110 -> 12. They meet at the third key, and that meeting IS
         the spin starting: from there the hip is on the axis and stops
         travelling. Before it the hip orbits, which is what an entrance is. */
      {arm:[70,10,16], t:0.0000, ph:'Back inside edge, still travelling', hipZ:96, hipYaw:180, shYaw:166,
       sh:P(0,0,146), L:P(0,16,0,1.6), R:P(-30,24,20), skate:'L', edge:'I', dir:'B'},
      {arm:[64,9,17], t:0.1918, ph:'The circle tightening, rotation gathering', hipZ:96, hipYaw:180, shYaw:170,
       sh:P(0,0,146), L:P(-4.3,15,0,1.9), R:P(-26,22,20), skate:'L', edge:'I', dir:'B'},
      {arm:[54,8,18], t:0.3353, ph:'Centred - the hip stops travelling', hipZ:96, hipYaw:180, shYaw:174,
       sh:P(0,0,146), L:P(-3.9,12,0,2.2), R:P(-22,18,18), skate:'L', edge:'I', dir:'B'},
      {arm:[54,8,18], t:0.6338, ph:'Two turns centred, the arms and free leg still out', hipZ:96, hipYaw:180, shYaw:176,
       sh:P(0,0,146), L:P(-3.9,12,0,2.2), R:P(-22,18,18), skate:'L', edge:'I', dir:'B'},
      {arm:[44,6,18], t:0.7050, ph:'Upright, free foot drawing in', hipZ:97, hipYaw:180, shYaw:178,
       sh:P(0,0,147), L:P(-3.0,12,0,2.2), R:P(-16,14,16), skate:'L', edge:'I', dir:'B'},
      {arm:[34,4,18], t:0.7759, ph:'Held - spinning upright', hipZ:98, hipYaw:180, shYaw:180,
       sh:P(0,0,148), L:P(-2.3,12,0,2.2), R:P(-22,20,10,0,NEUTRAL), skate:'L', edge:'I', dir:'B'},
      {arm:[18,2,12], t:0.9200, ph:'Wind-up - everything to the axis, and it quickens', hipZ:99, hipYaw:180, shYaw:180,
       sh:P(0,0,149), L:P(-1.5,12,0,2.2), R:P(-20,22,8,0,NEUTRAL), skate:'L', edge:'I', dir:'B'},
      {arm:[52,8,18], t:1.0000, ph:'Exit - opening out and stepping off', hipZ:96, hipYaw:180, shYaw:176,
       sh:P(0,0,146), L:P(-3.9,15,0,1.6), R:P(-18,20,20), skate:'L', edge:'I', dir:'B'},
    ]}),

  /* THE BACK SPIN — 04/10/2026, Session 33. The upright spin's machinery on the other
     foot: a right back outside edge, which turns the same way round as the upright spin's
     left back inside (both lobeSense +1, anticlockwise), so the same arcs and the same
     rates carry it. The free leg is crossed over the skating leg, in front of its shin,
     and the exit is the back outside edge it spun on, the free leg extending behind.

     WHICH FOOT IS THIS GUIDE'S CHOICE. None of the documents behind the page names the
     foot or the edge it turns on (the page says so); what they agree on is the exit, a
     back outside edge. For a skater who turns anticlockwise that is the right foot, the
     foot every jump here lands on, and the spin is drawn on it throughout.

     CHECKED 04/10/2026, Session 34, against three coaches' public teaching pages (base
     guidance only): all three put an anticlockwise skater's back spin on the right foot,
     on a back outside edge, leaving on that edge with the free leg extended behind. The
     choice stands as drawn.

     The blade is pitched 2.2° through the centred phases, 8 cm forward of its middle,
     inside Martyn's spin target (+6 to +10), and the shoulders sit 5 cm back toward the
     heels so the mass is over that contact (the upright spin's numbers read 3 to 4 cm
     toward the toe of it); balance.mjs holds both.

     Verified against a coach: the foot, the edge and the exit, from public teaching pages
     (above). Not the pose. */
  backSpin: spinMove({
    name:'Back spin',
    note:'right back outside edge: entered, centred with the free leg crossed, wound up and stepped out',
    path:[
      at(0.70, {kind:'arc', foot:'R', edge:'O', dir:'B', sweep:180, radius:R_WIDE}),
      at(1.30, {kind:'arc', foot:'R', edge:'O', dir:'B', sweep:250, radius:R_TIGHT}),
      at(1.80, {kind:'arc', foot:'R', edge:'O', dir:'B', sweep:400, radius:R_SPIN, position:'upright'}),
      at(2.10, {kind:'arc', foot:'R', edge:'O', dir:'B', sweep:400, radius:R_SPIN, position:'upright'}),
      at(2.90, {kind:'arc', foot:'R', edge:'O', dir:'B', sweep:560, radius:R_SPIN, windup:true}),
      at(1.40, {kind:'arc', foot:'R', edge:'O', dir:'B', sweep:150, radius:R_OUT}),
    ],
    keys:[
      {arm:[70,10,16], t:0.0000, ph:'Back outside edge, still travelling, the free leg out', hipZ:96, hipYaw:180, shYaw:166,
       sh:P(7,0,146), R:P(0,16,0,1.6), L:P(-28,-10,22), skate:'R', edge:'O', dir:'B'},
      {arm:[64,9,17], t:0.2200, ph:'The circle tightening, the free leg coming round', hipZ:96, hipYaw:180, shYaw:170,
       sh:P(7,0,146), R:P(0,15,0,1.9), L:P(-24,0,24), skate:'R', edge:'O', dir:'B'},
      {arm:[54,8,18], t:0.3800, ph:'Centred - the hip stops travelling', hipZ:96, hipYaw:180, shYaw:174,
       sh:P(5,0,146), R:P(0,12,0,2.2), L:P(-14,10,30), skate:'R', edge:'O', dir:'B'},
      {arm:[44,6,18], t:0.5800, ph:'The free leg crossed over the skating leg', hipZ:97, hipYaw:180, shYaw:178,
       sh:P(5,0,147), R:P(0,12,0,2.2), L:P(-20,6,20,0,NEUTRAL), skate:'R', edge:'O', dir:'B'},
      {arm:[34,4,18], t:0.7400, ph:'Held - spinning, the legs crossed', hipZ:98, hipYaw:180, shYaw:180,
       sh:P(5,0,148), R:P(0,12,0,2.2), L:P(-22,2,10,0,NEUTRAL), skate:'R', edge:'O', dir:'B'},
      {arm:[18,2,12], t:0.9100, ph:'Wind-up - everything to the axis, and it quickens', hipZ:99, hipYaw:180, shYaw:180,
       sh:P(5,0,149), R:P(0,12,0,2.2), L:P(-20,2,8,0,NEUTRAL), skate:'R', edge:'O', dir:'B'},
      {arm:[60,8,18], t:1.0000, ph:'Exit - the free leg extending behind on the back outside edge', hipZ:96, hipYaw:180, shYaw:176,
       sh:P(3,0,146), R:P(0,15,0,1.6), L:P(28,-4,22), skate:'R', edge:'O', dir:'B'},
    ]}),

  /* A TWO-FOOT SPIN — 04/10/2026, Session 32. Both blades on the ice, turning on the
     spot, the feet a hip's width apart (Ice Skating Australia: one revolution, then
     two, then three; Learn to Skate USA up to four at its fourth level). Three here.

     The upright spin's path and its centring with a second blade: the right is held
     diametrically across the axis from the left, so while the left's lateral offset
     comes down to R_SPIN the right's goes to -R_SPIN and the hip, between them, is on
     the axis. drawn.mjs had it as not yet authored; nothing new was needed.

     CLAIMED AS UPRIGHT, and that is a reading rather than a quotation: the ISU defines
     its basic positions for one-foot spins, by the skating leg, and both legs here are
     extended. spin.mjs holds it to that definition.

     WHERE IT DIFFERS FROM AUSTRALIA'S: their spin finishes on a back outside edge on
     the right foot. That hands the reference over inside the spin, and spin.mjs reads
     any change of foot as a change-foot spin needing three revolutions either side, so
     this one opens out on two feet and lifts the right. Verified against a coach: NO. */
  twoFootSpin: spinMove({
    name:'Two-foot spin',
    note:'both blades on the ice, a hip\'s width apart: entered, centred, three turns with a wind-up, opened out',
    path:[
      at(0.70, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:180, radius:R_WIDE}),
      at(1.30, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:250, radius:R_TIGHT}),
      at(1.40, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:720, radius:R_SPIN, position:'upright'}),
      at(2.00, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:360, radius:R_SPIN, windup:true}),
      at(1.40, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:150, radius:R_OUT}),
    ],
    keys:[
      {arm:[70,10,16], t:0.0000, ph:'Gliding backwards on two feet, the circle curving in', hipZ:95, hipYaw:180, shYaw:166,
       sh:P(0,0,146), L:P(0,16,0,1.6), R:ON(0,-8,0,0.5), skate:'L', edge:null, dir:'B'},
      {arm:[60,9,17], t:0.2400, ph:'The circle tightening, the arms gathering the rotation', hipZ:95, hipYaw:180, shYaw:172,
       sh:P(0,0,146), L:P(0,14,0,1.9), R:ON(0,-10,0,0.5), skate:'L', edge:null, dir:'B'},
      {arm:[44,6,18], t:0.3400, ph:'Centred: both blades turning on the spot', hipZ:96, hipYaw:180, shYaw:178,
       sh:P(0,0,147), L:P(0,12,0,2.2), R:ON(0,-12,0,0.5), skate:'L', edge:null, dir:'B'},
      {arm:[40,6,18], t:0.7703, ph:'Held: spinning on two feet', hipZ:97, hipYaw:180, shYaw:180,
       sh:P(0,0,148), L:P(0,12,0,2.2), R:ON(0,-12,0,0.5), skate:'L', edge:null, dir:'B'},
      {arm:[16,2,12], t:0.8600, ph:'Wind-up: the arms drawn in, and it quickens', hipZ:98, hipYaw:180, shYaw:180,
       sh:P(0,0,149), L:P(0,12,0,2.2), R:ON(0,-12,0,0.5), skate:'L', edge:null, dir:'B'},
      {arm:[18,2,12], t:0.9142, ph:'The last turn, still centred', hipZ:98, hipYaw:180, shYaw:180,
       sh:P(0,0,149), L:P(0,12,0,2.2), R:ON(0,-12,0,0.5), skate:'L', edge:null, dir:'B'},
      {arm:[56,8,18], t:0.9600, ph:'Opening out, the hip travelling again', hipZ:95, hipYaw:180, shYaw:176,
       sh:P(0,0,146), L:P(0,15,0,1.6), R:ON(0,-7,0,0.5), skate:'L', edge:'I', dir:'B'},
      {arm:[60,8,18], t:1.0000, ph:'The right foot lifting, gliding out', hipZ:95, hipYaw:180, shYaw:176,
       sh:P(0,0,146), L:P(0,16,0,1.6), R:P(-22,-14,14), skate:'L', edge:'I', dir:'B'},
    ]}),

  /* A SIT SPIN. The teapot, spun: same fold, same free leg forward, on a
     rotating path instead of a glide. hipYaw is 180 so the front of the body is
     at NEGATIVE t, which is why the free leg's t is the teapot's negated.

     THE FOLD GETS ITS OWN SEGMENT, claiming no position. A skater on the way
     down is neither upright nor sitting, and the pose interpolates, so a sit
     asserted from the first frame of the fold would be asserting a position the
     skater is still arriving at. The handbook does the same thing: revolutions
     in a non-basic position count towards the total and not towards the two a
     position needs.

     AND THE RISE AT THE END IS NOT A SECOND POSITION. It is the final wind-up,
     which the ISU exempts by name - otherwise every sit spin that stood up to
     finish would be a combination. That is what `windup` marks. */
  sitSpin: spinMove({
    name:'Sit spin',
    note:'back inside edge: entered, folded to parallel, wound up and stepped out',
    path:[
      at(0.70, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:180, radius:R_WIDE}),
      at(1.20, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:250, radius:R_TIGHT}),
      at(1.55, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:250, radius:R_SPIN}),
      at(1.90, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:400, radius:R_SPIN, position:'sit'}),
      at(2.40, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:400, radius:R_SPIN, position:'sit'}),
      at(3.10, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:380, radius:R_SPIN, windup:true}),
      at(1.30, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:150, radius:R_OUT}),
    ],
    keys:[
      {arm:[68,10,16], t:0.0000, ph:'Back inside edge, still travelling', hipZ:96, hipYaw:180, shYaw:168,
       sh:P(-4,0,146), L:P(-6,16,0,1.6), R:P(-34,22,20), skate:'L', edge:'I', dir:'B'},
      {arm:[62,10,18], t:0.2071, ph:'The circle tightening, beginning to sink', hipZ:88, hipYaw:180, shYaw:172,
       sh:P(-10,0,138), L:P(-24,14,0,1.9), R:P(-52,12,20), skate:'L', edge:'I', dir:'B'},
      {arm:[56,12,16], t:0.3748, ph:'Centred, and folding down', hipZ:66, hipYaw:180, shYaw:176,
       sh:P(-24,0,109), L:P(-38,12,0,2.2), R:P(-84,0,24,0,POINTED), skate:'L', edge:'I', dir:'B'},
      {arm:[48,12,14], t:0.5040, ph:'Thigh reaches parallel - the sit', hipZ:44, hipYaw:180, shYaw:178,
       sh:P(-29,0,84), L:P(-38,12,0,2.2), R:P(-97,-6,25,0,POINTED), skate:'L', edge:'I', dir:'B'},
      {arm:[42,12,13], t:0.6742, ph:'Held - thigh parallel, free leg forward', hipZ:41, hipYaw:180, shYaw:180,
       sh:P(-31,0,80), L:P(-40,12,0,2.2), R:P(-99,-6,26,0,POINTED), skate:'L', edge:'I', dir:'B'},
      {arm:[34,10,12], t:0.8084, ph:'Still sitting, and gathering in', hipZ:40, hipYaw:180, shYaw:180,
       sh:P(-31,0,79), L:P(-40,12,0,2.2), R:P(-98,-6,25,0,POINTED), skate:'L', edge:'I', dir:'B'},
      {arm:[18,2,12], t:0.9071, ph:'Wind-up - rising to the axis, and it quickens', hipZ:82, hipYaw:180, shYaw:180,
       sh:P(-10,0,132), L:P(-28,12,0,2.2), R:P(-46,10,16), skate:'L', edge:'I', dir:'B'},
      {arm:[52,8,18], t:1.0000, ph:'Exit - standing up and out', hipZ:96, hipYaw:180, shYaw:176,
       sh:P(-2,0,146), L:P(-6,15,0,1.6), R:P(-24,18,26), skate:'L', edge:'I', dir:'B'},
    ]}),

  /* A CAMEL SPIN. The spiral, spun. Same claim as the sit: the position already
     exists in this file and the only thing a spin adds is the path.

     THE SLOWEST OF THE THREE, AND THAT IS THE POINT. A camel holds the free leg
     and the shoulders a long way off the axis, so it turns at 1.6 revolutions
     per second where an upright holds 2.1, settles SLOWER still as the chest
     drops and the leg reaches further back, and the rise out of it into the
     wind-up is the largest speed change in the file, 1.55 to 2.6, because
     nowhere else does so much mass come in at once. If one move in the guide
     shows a skater why the arms matter, it is this one. */
  /* A CAMEL SPIN. The spiral, spun.

     THE SLOWEST OF THE THREE, AND THAT IS THE POINT. A camel holds the free leg
     and the shoulders a long way off the axis, so it turns at 1.6 revolutions
     per second where an upright holds 2.1, settles slower still as the chest
     drops, and the wind-up is where the arms come in and it picks up again.

     THE FREE LEG DOES NOT MOVE, AND THAT IS A MODEL LIMIT, NOT A CHOICE.
     Measured 20/09/2026 across the whole plausible range - see docs/model.md,
     *What the rig cannot hold*. bootDir builds a free boot square to the shin,
     and for a leg reaching BACKWARDS at mid height that boot points at the ice:
     -67 to -85 degrees everywhere in z 30-70, t 0-60, at every reach, so it is
     not a fold that a longer leg would fix. The way round it - lifting the leg
     near the body and sweeping it back high - crosses the free foot over the hip
     at height, where the top view is looking straight into the boot's opening
     and the glyph swings 100 degrees between neighbouring poses. Blocked going
     up, blocked coming down.

     So this rig starts and ends with the leg already at camel height, and what
     the entrance and the wind-up draw is the path tightening and the arms
     gathering, which is the rest of what they are. Same licence as `twoFoot`
     not drawing the step-on and `toePick` not drawing its entry, and the same
     honesty rule: a pose that cannot be drawn honestly is not drawn. The page
     says so. */
  camelSpin: spinMove({
    name:'Camel spin',
    note:'back inside edge: the free leg back at hip height, the arms gathering in',
    path:[
      at(0.70, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:180, radius:R_WIDE}),
      at(1.10, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:230, radius:R_TIGHT}),
      at(1.45, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:250, radius:R_SPIN}),
      at(1.60, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:400, radius:R_SPIN, position:'camel'}),
      at(1.55, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:400, radius:R_SPIN, position:'camel'}),
      at(2.60, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:480, radius:R_SPIN, windup:true}),
      at(1.30, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:150, radius:R_OUT}),
    ],
    keys:[
      {arm:[68,10,16], t:0.0000, ph:'Back inside edge, travelling, the free leg already up', hipZ:96, hipYaw:180, shYaw:170,
       sh:P(-14,0,146), L:P(0,16,0,1.6), R:{...P(93,-19,118,0,POINTED), turnout:35}, skate:'L', edge:'I', dir:'B'},
      {arm:[64,11,14], t:0.1814, ph:'The circle tightening', hipZ:96, hipYaw:180, shYaw:172,
       sh:P(-18,0,144), L:P(0,15,0,1.9), R:{...P(95,-20,122,0,POINTED), turnout:35}, skate:'L', edge:'I', dir:'B'},
      {arm:[60,12,12], t:0.3290, ph:'Centred - the hip stops travelling', hipZ:95, hipYaw:180, shYaw:174,
       sh:P(-22,0,142), L:P(0,12,0,2.2), R:P(95,-20,124,0,POINTED), skate:'L', edge:'I', dir:'B'},
      /* The free leg is complete here and does not move again - only the torso
         settles and the arms come in. Same shape as the extended edge, whose
         position is complete a third of the way in so that the held part is the
         part the syllabus asks for. */
      {arm:[58,14,10], t:0.4506, ph:'Camel - free knee above hip level', hipZ:95, hipYaw:180, shYaw:174,
       sh:P(-30,0,136), L:P(0,12,0,2.2), R:P(95,-20,125,0,POINTED), skate:'L', edge:'I', dir:'B'},
      {arm:[54,16,8], t:0.6270, ph:'Held - stretched along the line, turning slowly', hipZ:95, hipYaw:180, shYaw:171,
       sh:P(-42,0,120), L:P(0,12,0,2.2), R:P(95,-20,125,0,POINTED), skate:'L', edge:'I', dir:'B'},
      {arm:[50,16,8], t:0.7883, ph:'Still a camel, beginning to draw the arms in', hipZ:95, hipYaw:180, shYaw:168,
       sh:P(-48,0,112), L:P(0,12,0,2.2), R:P(95,-20,125,0,POINTED), skate:'L', edge:'I', dir:'B'},
      {arm:[18,2,12], t:0.9186, ph:'Wind-up - the arms to the axis, and it quickens', hipZ:95, hipYaw:180, shYaw:168,
       sh:P(-48,0,112), L:P(0,12,0,2.2), R:P(95,-20,125,0,POINTED), skate:'L', edge:'I', dir:'B'},
      {arm:[24,4,14], t:1.0000, ph:'Exit - the circle opening out again', hipZ:95, hipYaw:180, shYaw:170,
       sh:P(-44,0,116), L:P(0,15,0,1.6), R:P(95,-20,125,0,POINTED), skate:'L', edge:'I', dir:'B'},
    ]}),

  /* A SPIN WITH A CHANGE OF FOOT - 19/09/2026, and it needed no new capability.

     lobeSense(L,I,B) and lobeSense(R,O,B) are BOTH +1. So an arc on the left
     back inside edge and an arc on the right back outside edge curve the same
     way, and laid end to end at the same radius they continue THE SAME CIRCLE
     about THE SAME CENTRE. The model picks the second foot and its edge for the
     same reason it picked the first.

     That is not a convenience, it is the element's own rule satisfied by
     construction. The ISU: "if the spinning centers (before and after the change
     of foot) are too far apart ... only the part before the change of foot will
     be called". Here they cannot be far apart, because there is one centre.

     HOW LONG EACH FOOT HOLDS IS THE DOCUMENT'S NUMBER, NOT A CHOICE: "the change
     of foot in any spin must be preceded and followed by a spin position with at
     least three (3) revolutions". 1100 degrees each side is 3.06, and
     tools/spin.mjs asserts it rather than trusting this comment.

     THE STEP-OVER COSTS SPEED, and the rate says so: 1.9 revolutions per second
     on the left, 1.5 across the change, 1.7 recovered on the right. A skater
     putting a foot down and taking the other up has briefly widened everything,
     and gather.mjs reads that as consistent rather than as a fault. */
  changeFootSpin: spinMove({
    name:'Change of foot spin',
    note:'left back inside to right back outside: one centre, three revolutions on each foot',
    path:[
      at(0.70, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:180,  radius:R_WIDE}),
      at(1.30, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:250,  radius:R_TIGHT}),
      at(1.90, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:1100, radius:R_SPIN, position:'upright'}),
      at(1.50, {kind:'arc', foot:'R', edge:'O', dir:'B', sweep:100,  radius:R_SPIN}),
      at(1.70, {kind:'arc', foot:'R', edge:'O', dir:'B', sweep:1100, radius:R_SPIN, position:'upright'}),
      at(2.70, {kind:'arc', foot:'R', edge:'O', dir:'B', sweep:520,  radius:R_SPIN, windup:true}),
      at(1.40, {kind:'arc', foot:'R', edge:'O', dir:'B', sweep:150,  radius:R_OUT}),
    ],
    keys:[
      {arm:[70,10,16], t:0.0000, ph:'Back inside edge, still travelling', hipZ:96, hipYaw:180, shYaw:166,
       sh:P(0,0,146), L:P(0,16,0,1.6), R:P(-30,24,20), skate:'L', edge:'I', dir:'B'},
      {arm:[64,9,17], t:0.1259, ph:'The circle tightening', hipZ:96, hipYaw:180, shYaw:170,
       sh:P(0,0,146), L:P(-4.3,15,0,1.9), R:P(-26,22,20), skate:'L', edge:'I', dir:'B'},
      {arm:[54,8,18], t:0.2201, ph:'Centred on the left - the hip stops travelling', hipZ:96, hipYaw:180, shYaw:174,
       sh:P(0,0,146), L:P(-3.9,12,0,2.2), R:P(-22,18,18), skate:'L', edge:'I', dir:'B'},
      {arm:[44,6,18], t:0.3600, ph:'Three revolutions upright on the left', hipZ:97, hipYaw:180, shYaw:178,
       sh:P(0,0,147), L:P(-2.9,12,0,2.2), R:P(-20,12,11,0,NEUTRAL), skate:'L', edge:'I', dir:'B'},
      /* The weight goes across here and `skate` names the right foot from this
         key on. It is authored at the path's own segment boundary to five places
         so that the blade the pose rides and the blade the tracing is built from
         change on the same frame; spin.mjs asserts they agree, per frame. */
      {arm:[52,10,16], t:0.50366, ph:'Change of foot - stepping over onto the right', hipZ:95, hipYaw:180, shYaw:176,
       sh:P(0,0,145), R:P(-3.6,12,0,2.2,NEUTRAL), L:P(-14,12,16), skate:'R', edge:'O', dir:'B'},
      {arm:[50,8,18], t:0.5363, ph:'Centred on the right, back outside edge', hipZ:96, hipYaw:180, shYaw:176,
       sh:P(0,0,146), R:P(-3.8,12,0,2.2), L:P(-20,-6,18), skate:'R', edge:'O', dir:'B'},
      {arm:[40,6,18], t:0.7000, ph:'Three revolutions upright on the right', hipZ:97, hipYaw:180, shYaw:178,
       sh:P(0,0,147), R:P(-2.9,12,0,2.2), L:P(-20,-2,12,0,NEUTRAL), skate:'R', edge:'O', dir:'B'},
      {arm:[32,4,18], t:0.8532, ph:'Still upright, drawing in', hipZ:98, hipYaw:180, shYaw:180,
       sh:P(0,0,148), R:P(-2.1,12,0,2.2), L:P(-22,0,9,0,NEUTRAL), skate:'R', edge:'O', dir:'B'},
      {arm:[18,2,12], t:0.9475, ph:'Wind-up - everything to the axis, and it quickens', hipZ:99, hipYaw:180, shYaw:180,
       sh:P(0,0,149), R:P(-1.5,12,0,2.2), L:P(-24,2,6,0,NEUTRAL), skate:'R', edge:'O', dir:'B'},
      {arm:[52,8,18], t:1.0000, ph:'Exit - opening out and stepping off', hipZ:96, hipYaw:180, shYaw:176,
       sh:P(0,0,146), R:P(-4.0,15,0,1.6), L:P(-18,-6,20), skate:'R', edge:'O', dir:'B'},
    ]}),

  /* A COMBINATION SPIN - camel, sit, upright, on one foot.

     A JOINING RULE, NOT A NEW CAPABILITY. The three positions already existed
     and already had checkers; what a combination adds is the requirement that
     each be HELD. The ISU: "must include a minimum of two different basic
     positions with 2 revolutions in each of these positions anywhere within the
     spin". All three are here, which the handbook scores above two.

     British Ice Skating's National Test Structure puts its floor on the whole
     thing rather than on each position: a spin combination without a change of
     foot needs a minimum of four revolutions, six with one. This is 9.2.

     THE CHANGES BETWEEN POSITIONS GET THEIR OWN SEGMENTS, claiming nothing. A
     skater half way out of a camel is not in a basic position, and saying so in
     the path is what lets the checker assert each position over frames where it
     is genuinely held. It also matches the rule: revolutions in a non-basic
     position count towards the total and not towards the two.

     THE RATE RISES THROUGH THE WHOLE THING, 1.55 to 1.9 to 2.3 to 3.0, and not
     one of those numbers is decoration. A camel is stretched along a line at
     right angles to the axis; a sit is folded low and near it; an upright is
     stacked over it. Each change brings mass in, so each change speeds the spin
     up, and a combination skated in that order accelerates all the way to the
     wind-up. */
  /* A COMBINATION SPIN - sit into upright, on one foot.

     A JOINING RULE, NOT A NEW CAPABILITY. Both positions already existed and
     already had a checker; what a combination adds is the requirement that each
     be HELD. The ISU: "must include a minimum of two different basic positions
     with 2 revolutions in each of these positions anywhere within the spin".

     British Ice Skating's National Test Structure puts its floor on the whole
     thing rather than on each position: a spin combination without a change of
     foot needs a minimum of four revolutions, six with one. This is 8.3.

     WHY NO CAMEL, WHICH IS THE USUAL THIRD. The ISU scores three basic positions
     above two, and this rig can hold a camel - camelSpin does. What it cannot do
     is CHANGE into or out of one: a free leg reaching backwards at mid height
     draws a boot pointing at the ice at every reach, and the way round it puts
     the free foot over the hip at height, where the top view looks straight into
     the boot. Measured both ways; see camelSpin's note and docs/model.md. A
     two-position combination is a real element rather than a consolation, and
     drawing a three-position one would mean drawing a change nothing could
     skate. SUPERSEDED 23/12/2026: the leg goes round the side, long and turned
     out, and combinationSpin~camel, below, draws all three.

     THE CHANGE BETWEEN POSITIONS GETS ITS OWN SEGMENT, claiming nothing. A
     skater half way out of a sit is not in a basic position, and saying so in
     the path is what lets the checker assert each position over frames where it
     is genuinely held. It also matches the rule: revolutions in a non-basic
     position count towards the total and not towards the two.

     AND THE RATE RISES THROUGH IT, 1.75 to 2.3 to 3.0. A sit holds the free leg
     stretched forward, well off the axis; an upright stacks everything over the
     blade. So the change itself speeds the spin up, which is why a combination
     is skated in this order and not the other. */
  combinationSpin: spinMove({
    name:'Combination spin',
    note:'back inside edge: sit into upright, one foot, one centre, quickening throughout',
    path:[
      at(0.70, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:180, radius:R_WIDE}),
      at(1.10, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:230, radius:R_TIGHT}),
      at(1.45, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:250, radius:R_SPIN}),
      at(1.75, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:760, radius:R_SPIN, position:'sit'}),
      at(2.00, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:220, radius:R_SPIN}),
      at(2.30, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:760, radius:R_SPIN, position:'upright'}),
      at(3.00, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:420, radius:R_SPIN, windup:true}),
      at(1.40, {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:150, radius:R_OUT}),
    ],
    keys:[
      {arm:[68,10,16], t:0.0000, ph:'Back inside edge, still travelling', hipZ:96, hipYaw:180, shYaw:168,
       sh:P(-4,0,146), L:P(-6,16,0,1.6), R:P(-34,22,20), skate:'L', edge:'I', dir:'B'},
      {arm:[62,10,18], t:0.1461, ph:'The circle tightening, beginning to sink', hipZ:88, hipYaw:180, shYaw:172,
       sh:P(-10,0,138), L:P(-24,14,0,1.9), R:P(-52,12,20), skate:'L', edge:'I', dir:'B'},
      {arm:[56,12,16], t:0.2648, ph:'Centred, and folding down', hipZ:66, hipYaw:180, shYaw:176,
       sh:P(-24,0,109), L:P(-38,12,0,2.2), R:P(-84,0,24,0,POINTED), skate:'L', edge:'I', dir:'B'},
      {arm:[48,12,14], t:0.3628, ph:'Thigh reaches parallel - the sit', hipZ:44, hipYaw:180, shYaw:178,
       sh:P(-29,0,84), L:P(-38,12,0,2.2), R:P(-97,-6,25,0,POINTED), skate:'L', edge:'I', dir:'B'},
      {arm:[42,12,13], t:0.6094, ph:'Sit held - free leg forward, well off the axis', hipZ:41, hipYaw:180, shYaw:180,
       sh:P(-31,0,80), L:P(-40,12,0,2.2), R:P(-99,-6,26,0,POINTED), skate:'L', edge:'I', dir:'B'},
      {arm:[38,8,16], t:0.6719, ph:'Rising, the free leg drawing in', hipZ:92, hipYaw:180, shYaw:180,
       sh:P(-6,0,142), L:P(-18,12,0,2.2), R:P(-34,10,16), skate:'L', edge:'I', dir:'B'},
      {arm:[32,4,18], t:0.8596, ph:'Upright held - stacked over the blade, and quicker for it', hipZ:98, hipYaw:180, shYaw:180,
       sh:P(0,0,148), L:P(-2.4,12,0,2.2), R:P(-22,12,9,0,NEUTRAL), skate:'L', edge:'I', dir:'B'},
      {arm:[18,2,12], t:0.9391, ph:'Wind-up - everything to the axis, and it quickens again', hipZ:99, hipYaw:180, shYaw:180,
       sh:P(0,0,149), L:P(0,12,0,2.2), R:P(-24,6,6,0,NEUTRAL), skate:'L', edge:'I', dir:'B'},
      {arm:[52,8,18], t:1.0000, ph:'Exit - opening out and stepping off', hipZ:96, hipYaw:180, shYaw:176,
       sh:P(-2,0,146), L:P(-6,15,0,1.6), R:P(-18,20,20), skate:'L', edge:'I', dir:'B'},
    ]}),

  /* A SNOWPLOUGH STOP — the rig for snowplough-stop, and the first pose in which
     the REFERENCE blade skids. Both blades are sliding, so there is no gliding
     foot to hang the path off; `skate` still names the blade the path is built
     from, and that blade declares `onIce: 'skid'` like the other one.

     Which is why the tracing had to learn a third state. A blade sliding across
     itself leaves a band the width of its own length foreshortened by its yaw, not
     a curve — so the top-down view smears the mark here instead of drawing the
     confident thin line it draws everywhere else.

     FORTY DEGREES OF TOE-IN EACH (the history is below), and it took bent knees to
     buy them. Toes-in is the expensive direction — a weight-bearing hip gives
     twenty — and a bent knee adds up to twenty-five more. So the pose comes out sunk, which is how a
     snowplough is taught and is not what anybody authored here: the sweep was for
     the most toe-in the constants would allow, against the shin's 28 degrees of lean
     on both legs at once.

     IT WAS FORTY UNTIL SESSION 31, when the knees started following the feet
     (kneeFace in rig-math.js). Knees turned in over toes turned in lean the shins
     inward across the boots, 32° at the old hip of 90, and no hip height satisfied
     both shin.mjs and turnout.mjs at forty: high enough for the shin straightens the
     knee out of the twist the toe-in needs. Thirty-five, a hip of 93 and the feet
     four centimetres narrower each is the nearest pose that holds both. Some of that
     inward lean is really the boot tipping onto its inside edge, which shin.mjs
     cannot see (it measures against a level boot); a question for a coach before it
     is a question for the model.

     FORTY AGAIN SINCE SESSION 32, and over the middle of the blade. Martyn's two
     corrections: a little more knee to allow the rotation, and the body has to line
     up over the middle of the blade. Measured with Winter's segment fractions
     (src/lib/mass.js, written for it; npm run balance), the pose above had its
     mass 6 cm behind the blades' midpoints, and moving the feet forward to buy the
     bend put it 19 cm behind. Over the middle, a lower hip leans the shin forward
     over the toe and nowhere else, which the single 28° cone in shin.mjs refused;
     the split (32° forward, 28° across) lets it bend. So: hip 92, feet 2 cm
     narrower each, the knees bent 33° (were 25°), which lets the hip and knee turn
     each toe in 43°, and the shoulders 14 cm forward of the hip, about fifteen
     degrees of trunk lean, to bring the mass back over the blades. A starter move,
     so deliberately not sunk further. Verified against a coach: NO.

     Held rather than animated. A stop is a loss of speed and the path runs at one,
     so this is the pose mid-scrape and not the stopping of it. */
  /* SITTING BACK AGAINST THE STOP since Session 34 (Martyn's stop target, balance.mjs): the
     feet 15 cm ahead of the hip rather than 8, so the mass is 5 cm behind them. */
/* SLOWING TO A STOP — 18/12/2026. The rig travels at one rate along each path segment, so a
     stop is drawn as three: most of the ground in the first half of the clock, a little in the
     next quarter, and a few centimetres in the last, where the move's own key says it is held.
     The tango stop was the first to do this; the others now match it. */
  /* 23/12/2026, off a coach's video: the feet start under the hips and are pushed out wide, the
     knees bending as they go. It opened only from 30 cm to 56. The body goes straight and each
     blade slides out from under it, so the left blade's line, which the path is, runs PLOUGH_OUT
     degrees left of the body's: the keys are written in the body's frame and turned into the
     path's, and `camera` turns the side and rear views back (rig-math.js, cameraLag). */
  snowplough: {
    name:'Snowplough stop',
    note:'both blades skidding · pushed out wide, toes turned in, inside edges, scraping straight',
    path:[{kind:'line', len:110, span:0.45}, {kind:'line', len:36, span:0.3}, {kind:'line', len:4, span:0.25}],
    radius:200, duration:3.0, heading:PLOUGH_OUT, camera:PLOUGH_OUT,
    keys:[
      {t:0.00, ph:'Gliding, the feet under the hips, the toes starting to turn in', hipZ:97, hipYaw:0, shYaw:0,
       sh:P(10,0,149), L:SKID(12,-12,0,-16,'I'), R:SKID(12,12,0,16,'I'), skate:'L', edge:'I', dir:'F'},
      {t:0.22, ph:'The knees bending, the feet pushing out and a little forward', hipZ:94, hipYaw:0, shYaw:0,
       sh:P(12,0,145), L:SKID(13,-19.9,0,-27,'I'), R:SKID(13,19.9,0,27,'I'), skate:'L', edge:'I', dir:'F'},
      {t:0.45, ph:'Pushed wider, the heels further out than the toes, scraping', hipZ:92, hipYaw:0, shYaw:0,
       sh:P(14,0,143), L:SKID(15,-28.1,0,-33,'I'), R:SKID(15,28.1,0,33,'I'), skate:'L', edge:'I', dir:'F'},
      {t:0.75, ph:'Both blades wide, the knees driving them down', hipZ:91, hipYaw:0, shYaw:0,
       sh:P(14,0,142), L:SKID(16,-33.4,0,-36,'I'), R:SKID(16,33.4,0,36,'I'), skate:'L', edge:'I', dir:'F'},
      {t:1.00, ph:'Held: the scrape taking the speed off, the weight over the arches', hipZ:91, hipYaw:0, shYaw:0,
       sh:P(14,0,142), L:SKID(16,-34,0,-36,'I'), R:SKID(16,34,0,36,'I'), skate:'L', edge:'I', dir:'F'},
    ]},

  /* A BACKWARD SNOWPLOUGH STOP — the forward one's mirror in everything except
     which way the toes go. Travelling backwards the heels lead, so the feet press
     out and the TOES turn out rather than in — and out is the cheap direction at
     the hip, forty degrees against twenty. The forward plough has to buy its
     toes-in with a bent knee; this one does not, which is a fact about hips and
     not about difficulty. Everything else a skater finds hard about it is that the
     weight has to move forward while the stop pushes them back.

     FORTY DEGREES OUT, and a hip of 93, since Session 31: it was forty-five at 90.
     With the knees following the feet (kneeFace), forty-five at 90 leaned the shins
     36°, and raising the hip enough to fix that straightened the knees past the bend
     the extra five degrees needed. Forty is what the hip gives with no bend at all.
     SITTING BACK AGAINST THE STOP since Session 34 (Martyn's stop target, balance.mjs): the
     mass had been 7 to 8 cm toward the travel, which falls over backwards. The feet went 6 cm
     further along the travel (any further is out of reach.mjs at a hip of 93) and the
     shoulders 16 cm forward, the weight held forward the way this comment always said: 4 to
     5 cm against the travel.
     THE LEGS WERE CROSSED until 22/12/2026: facing backwards the skater's left is at positive
     n, and the feet were written the forward stop's way round. Found by setting it beside a
     coach's video, which is also where the feet pressing out from together comes from; it had
     been held in the scrape from the first frame. */
  ploughBack: {
    name:'Backward snowplough stop',
    note:'both blades skidding, travelling backwards · toes turned out, inside edges',
    path:[{kind:'line', len:102, span:0.45}, {kind:'line', len:34, span:0.3}, {kind:'line', len:4, span:0.25}],
    radius:200, duration:2.6,
    keys:[
      {t:0.00, ph:'Gliding back, the feet starting to press out', hipZ:97, hipYaw:180, shYaw:180,
       sh:P(-14,0,150), L:SKID(0,13,0,16,'I'), R:SKID(0,-13,0,-16,'I'), skate:'L', edge:'I', dir:'B'},
      {t:0.36, ph:'Both feet pushing out, the toes turning out', hipZ:94, hipYaw:180, shYaw:180,
       sh:P(-16,0,147), L:SKID(-2,30,0,36,'I'), R:SKID(-2,-30,0,-36,'I'), skate:'L', edge:'I', dir:'B'},
      {t:0.60, ph:'Scraping on the inside edges, the weight held forward against the stop', hipZ:93, hipYaw:180, shYaw:180,
       sh:P(-15,0,146), L:SKID(-2,34,0,36,'I'), R:SKID(-2,-34,0,-36,'I'), skate:'L', edge:'I', dir:'B'},
      {t:1.00, ph:'Stopped, the weight even between the feet', hipZ:93, hipYaw:180, shYaw:180,
       sh:P(-14,0,146), L:SKID(-2,34,0,36,'I'), R:SKID(-2,-34,0,-36,'I'), skate:'L', edge:'I', dir:'B'},
    ]},

  /* A T-STOP — the rig for t-stop, and the first thing in this file that SKIDS.

     The gliding blade runs true on a forward outside edge and is the reference;
     the trailing blade is laid across it at a right angle, on its OUTSIDE edge,
     and slides. Coaches are unanimous about that edge and name the inside as the
     classic error, which is why a skid states its edge rather than having one
     derived — the derivation assumes both blades share a circle, and this one is
     across the circle.

     THE POSE WAS FOUND BY SWEEPING AND IT NEEDED THE KNEE. A right angle between
     the feet is ninety degrees of turnout to find, and two weight-bearing hips give
     forty each: eighty, and not enough. A knee bent thirty-five degrees adds
     eighteen more a side, which is why a skater bends to find turnout and why this
     pose comes out with BOTH knees bent and the pelvis opened thirty-five degrees
     toward the trailing foot. None of that was authored; the constants chose it,
     and it is what a T-stop actually looks like.

     DEEPER SINCE SESSION 31: hip 94 to 88, the gliding blade 12 cm ahead of the hip
     and the trailing one 6 cm further out along its own heading. While every knee
     faced the pelvis the trailing shin leaned 28° ACROSS its boot at a hip of 94 and
     no placement of the feet could take it out, because moving a foot along its
     blade moves it along the wrong axis. With the knee following the foot
     (kneeFace) the lean is over the toe, and a foot moved forward under the hip
     takes it back out: tools/knee.mjs has the tables. The hip sits behind the
     gliding blade, which is where a braking skater's weight goes (a stop pushes the
     feet ahead of the body), but how far is a coach's question; Verified: NO.

     THE HIPS AND THE SHOULDERS — 19/12/2026. Martyn: the hip of the braking blade is
     slightly behind, neither in line nor flat, and only inches behind: a slight turn, the
     weight shifted a little back for the extra braking. The sweep's thirty-five degrees came
     from an ordinary hip's turnout, which cannot make a right angle between the feet from a
     slight turn; a skater's trained hip can, so the move declares it (turnout.mjs) and the
     hips turn eighteen degrees, the braking hip about five centimetres behind. The braking
     foot is drawn in, 14 cm behind the hip rather than 22, and the shoulders sit 8 cm back:
     the weight shifted back that balance.mjs asks of a brake. Learn to Skate
     USA's description keeps the shoulders square to the line of travel, and they were turned
     with the hips, forty degrees: they are now square, a few degrees round.

     Held rather than animated, like the other probes: a stop is a loss of speed and
     the path runs at one. This is the braking instant. */
  tStop: {
    name:'T-stop',
    note:'forward outside edge · the trailing blade across it, on its outside edge, sliding',
    path:[{kind:'arc', foot:'R', edge:'O', dir:'F', sweep:32, span:0.42}, {kind:'arc', foot:'R', edge:'O', dir:'F', sweep:11, span:0.3},
          {kind:'arc', foot:'R', edge:'O', dir:'F', sweep:1, span:0.28}],
    radius:400, duration:4.0,
    turnout: { out: 75, why: 'a T-stop puts the braking foot at a right angle with the hips only slightly turned, so that foot is turned out about seventy degrees at the hip, as a trained skater holds it' },
    keys:[
      /* IT WAS A HELD POSE until 23/12/2026. The order is a coach's video's: glide with the free
         leg behind and turned out, bend, set the back blade down across the glide on its outside
         edge, then draw it in to the heel while the body leans back over it. */
      {t:0.00, ph:'Gliding, the hips a little open, the free leg behind and turned out', hipZ:92, hipYaw:18, shYaw:4,
       sh:P(-2,0,145), R:P(4,-19,0,-0.5), L:{...P(-44,-17,14,0,NEUTRAL), dir:'F', yaw:72}, skate:'R', edge:'O', dir:'F'},
      {t:0.20, ph:'The knees bending, the free foot coming in behind the heel', hipZ:90, hipYaw:18, shYaw:4,
       sh:P(-6,0,142), R:P(8,-20,0,-0.5), L:{...P(-32,-20,6,0,NEUTRAL), dir:'F', yaw:84}, skate:'R', edge:'O', dir:'F'},
      {t:0.34, ph:'The back blade set down across the glide, on its outside edge', hipZ:90, hipYaw:18, shYaw:4,
       sh:P(-11,0,143), R:P(12,-20,0,-0.5), L:SKID(-18,-20,0,90,'O'), skate:'R', edge:'O', dir:'F'},
      {t:0.62, ph:'Drawn in to the heel, the body leaning back over it, scraping', hipZ:88, hipYaw:18, shYaw:5,
       sh:P(-8,0,141), R:P(12,-20,0,-0.5), L:SKID(-14,-20,0,90,'O'), skate:'R', edge:'O', dir:'F'},
      {t:1.00, ph:'Held: stopped in the T, the weight a little back', hipZ:88, hipYaw:18, shYaw:6,
       sh:P(-8,0,141), R:P(12,-20,0,-0.5), L:SKID(-14,-20,0,90,'O'), skate:'R', edge:'O', dir:'F'},
    ]},

  /* A TWO-FOOT TURN — the rig for two-foot-turn, and the first element in this
     file whose whole content is a ROTATION ON THE ICE. The skid and the per-foot
     yaw both landed on 19/09/2026 and neither had an element using it; this is
     the first, and it needed nothing new.

     WHAT A TURN IS HERE: the boot's heading is the direction of travel plus the
     yaw, so a body turning through a half circle is a yaw sweeping through a half
     circle, and `dir` NEVER CHANGES. That reads backwards — the skater ends up
     gliding backwards, and there is a field that says so. It cannot be used. `dir`
     is a carried state and `yaw` is an interpolated quantity, so flipping `dir` to
     'B' partway would take 180° off the base and send the yaw back through zero to
     compensate: every frame between those two keys would draw the blades swinging
     the wrong way and then back. So the whole 180° lives in the yaw, and a blade
     at 163° off its line of travel IS a blade running very nearly backwards. On a
     skid that is exact rather than a convention — a skidding blade has no line of
     its own to travel along, which is the whole of what `onIce: 'skid'` says.

     IT STARTS AND ENDS MID-SKID, at 25° and 155°, and that is the honest span
     rather than a trimmed one. A skid must be turned past SKID_MIN_YAW; a blade
     running true is not a skid; and `yaw` interpolates continuously, so there is no
     arrangement of keyframes that goes from a true-running blade to a skidding one
     without frames in between that are a yawed blade claiming to grip. Those frames
     would be the lie turnout.mjs refuses on a keyframe. So the rig draws the turn
     itself and not the glide into it — which is `two-foot-glide`, and has its own
     page. twoFoot does not draw stepping onto two feet either.

     THE PIVOT IS ON THE LEFT BLADE, and that is the rig's shape showing through.
     The reference blade is pinned to the path, so the hip hangs off it: give the
     reference foot a hip-relative position that rotates and the HIP orbits the
     tracing instead, by the stance width, four times life in the plan view. A
     skater swerving half a metre sideways is a worse picture than a pivot placed
     a stance-width off centre. It is also where an anticlockwise turn would put it
     — you turn around your inside, and the left is the inside of this one — so the
     licence and the movement agree rather than merely not colliding.

     BOTH BLADES ARE NEAR FLAT AND THE LETTERS SAY WHICH SIDE OF FLAT. Every
     two-blade pose in this guide is one outside edge and one inside, and here the
     turn decides which: rotating anticlockwise puts the skater fractionally over
     the left of both boots, which is the left's outside and the right's inside.
     lean.mjs does not hold a skid to it — its two routes are both claims about an
     edge carrying weight into a circle, and a pivoting blade carries neither — so
     the letters are a record of the tilt and not a load-bearing number. It belongs
     on the list of things to put to a coach.

     THE RISE IS THE TECHNIQUE. hipZ goes 94-97-94: a skater rises through the
     middle of the turn to take weight off the blades so they will pivot, and sinks
     again to hold the exit. And the SHOULDERS LEAD — shYaw is 25° ahead of hipYaw
     at the first key and level with it at the last, which is the element's own
     sentence about winding the upper body and letting the feet follow, written as
     numbers rather than asserted in prose.

     The arms are gathered to 46 cm rather than the default 67. A wide carriage
     swung through 180° is the fore-and-aft sweep the waltz jump's note warns
     about, and this turns through the same angle at a quarter of the speed. */
  twoFootTurn: {
    name:'Two-foot turn',
    note:'both blades skidding · the body turning through a half circle, forwards to backwards',
    path:[{kind:'line', len:200}],
    radius:200, duration:3.4,
    keys:[
      {t:0.00, ph:'Shoulders wound, the blades letting go', hipZ:94, hipYaw:25, shYaw:50, arm:[46,6,20],
       sh:P(0,0,146), L:SKID(0,0,0,33,'O'), R:SKID(6,14,0,17,'I'), skate:'L', edge:'O', dir:'F'},
      {t:0.25, ph:'Rising: the rise taking the weight off the blades', hipZ:96, hipYaw:60, shYaw:78, arm:[46,6,20],
       sh:P(0,0,148), L:SKID(0,0,0,68,'O'), R:SKID(13,8,0,52,'I'), skate:'L', edge:'O', dir:'F'},
      {t:0.50, ph:'Square across the travel: the scrape at its widest', hipZ:97, hipYaw:90, shYaw:105, arm:[46,6,20],
       sh:P(0,0,149), L:SKID(0,0,0,98,'O'), R:SKID(15,0,0,82,'I'), skate:'L', edge:'O', dir:'F'},
      {t:0.75, ph:'The hips catching the shoulders up', hipZ:96, hipYaw:120, shYaw:132, arm:[46,6,20],
       sh:P(0,0,148), L:SKID(0,0,0,128,'O'), R:SKID(13,-8,0,112,'I'), skate:'L', edge:'O', dir:'F'},
      {t:1.00, ph:'Facing back down the ice, the blades settling', hipZ:94, hipYaw:155, shYaw:155, arm:[46,6,20],
       sh:P(0,0,146), L:SKID(0,0,0,163,'O'), R:SKID(6,-14,0,147,'I'), skate:'L', edge:'O', dir:'F'},
    ]},

  /* THE SAME HALF TURN, BACKWARDS TO FORWARDS — the rig for backward-two-foot-turn.

     Every number in the forward turn read off a base of nought; this one reads off
     180, because the skater starts facing back down the ice. hipYaw runs 205 to 335
     and the yaws are identical to the forward turn's, which is not a coincidence
     and is worth stating: yaw is measured from the DIRECTION OF TRAVEL and the
     skater is travelling the same way in both. Turning anticlockwise out of a
     backward glide and turning anticlockwise out of a forward one put the blades
     through exactly the same headings; all that differs is which end of the sweep
     the skater could see where they were going.

     Which is the element. Learn to Skate USA teaches this after the forward one and
     what makes it harder is not the feet: the rotation finishes facing a stretch of
     ice the skater has not been looking at. So the SHOULDER LEAD IS LARGER HERE —
     25° at the first key as before, but held further into the turn, because the
     correction coaches give is to turn the head and shoulders first and let the
     feet follow rather than snapping them round. A rushed turn is the feet arriving
     before the body, and that is a shape this rig can draw: it is the shoulder line
     BEHIND the hip line, and it is what these numbers deliberately are not. */
  twoFootTurnBack: {
    name:'Backward two-foot turn',
    note:'both blades skidding, travelling backwards · the body turning through a half circle to face forwards',
    path:[{kind:'line', len:200}],
    radius:200, duration:3.6,
    keys:[
      {t:0.00, ph:'Gliding backwards, the shoulders already wound', hipZ:94, hipYaw:205, shYaw:230, arm:[46,6,20],
       sh:P(0,0,146), L:SKID(0,0,0,33,'O'), R:SKID(-6,-14,0,17,'I'), skate:'L', edge:'O', dir:'B'},
      {t:0.25, ph:'The head turning first, the blades following', hipZ:96, hipYaw:240, shYaw:268, arm:[46,6,20],
       sh:P(0,0,148), L:SKID(0,0,0,68,'O'), R:SKID(-13,-8,0,52,'I'), skate:'L', edge:'O', dir:'B'},
      {t:0.50, ph:'Square across the travel: the scrape at its widest', hipZ:97, hipYaw:270, shYaw:295, arm:[46,6,20],
       sh:P(0,0,149), L:SKID(0,0,0,98,'O'), R:SKID(-15,0,0,82,'I'), skate:'L', edge:'O', dir:'B'},
      {t:0.75, ph:'Coming round onto ice the skater can now see', hipZ:96, hipYaw:300, shYaw:318, arm:[46,6,20],
       sh:P(0,0,148), L:SKID(0,0,0,128,'O'), R:SKID(-13,8,0,112,'I'), skate:'L', edge:'O', dir:'B'},
      {t:1.00, ph:'Facing the way the skater is going, the blades settling', hipZ:94, hipYaw:335, shYaw:335, arm:[46,6,20],
       sh:P(0,0,146), L:SKID(0,0,0,163,'O'), R:SKID(-6,14,0,147,'I'), skate:'L', edge:'O', dir:'B'},
    ]},

  /* A PUSH — the rig for forward-stroking, and the fourth thing the rig learned to hold, after a second blade,
     a pick and a corrected ankle, and the first that needed a blade on the ice to
     point somewhere other than where it is going.

     The gliding foot is the reference blade and runs true along its lobe. The other
     is planted, flat, and turned thirty-five degrees off the line of travel onto its
     inside edge — which is a push, and the thing every syllabus in the sport starts
     with.

     THIRTY-FIVE IS NOT A ROUND NUMBER, it is most of what a weight-bearing hip has.
     HIP_OUT is forty. Turning the foot further is not available at the hip, so a
     skater who wants a wider push turns the pelvis instead — which is why a strong
     push looks like the whole body opening rather than a foot twisting.

     THE SIDE PUSH, WHAT A BEGINNER LEARNS — 04/10/2026, Session 30, Martyn's correction
     to Session 29, which had drawn the T here as THE way to stroke. Beginners push out to
     the side with the feet opening like a book: heels together, the pushing foot turned
     out, driving out sideways to full extension. The foot leaves the ice, the skater
     rises into the glide with the free foot low and close, then bends again and brings
     it back beside the gliding heel. The T is the progression and has its own rig,
     `pushOffT`, below. The pelvis stays square here; that is the difference a reader
     should see between the two.

     Arms forward in a low V, the hands at about rib height, between one and three
     o'clock, further forward for a beginner (Martyn, Session 29). Verified against a
     coach: NO. */
  pushOff: {
    name:'Push',
    note:'the side push · heels together, the right foot turned out and driving out sideways · rising into the glide',
    path:[{kind:'arc', foot:'L', edge:'O', dir:'F', sweep:60}],
    radius:300, duration:3.6,
    keys:[
      {t:0.00, ph:'Knees bent, heels together, the pushing foot turned out', hipZ:92, hipYaw:0, shYaw:-4, arm:[50,36,26],
       sh:P(-2,0,145), L:P(12,8,0,-0.5), R:PUSH(6,20,0,-35), skate:'L', edge:'O', dir:'F'},
      {t:0.24, ph:'Pushing out to the side against the inside edge', hipZ:93, hipYaw:0, shYaw:-4, arm:[50,36,26],
       sh:P(-2,0,146), L:P(6,7,0,-0.5), R:PUSH(-2,27,0,-35), skate:'L', edge:'O', dir:'F'},
      {t:0.42, ph:'The push at full extension, the pushing leg straight', hipZ:94, hipYaw:0, shYaw:-4, arm:[50,36,26],
       sh:P(-2,0,147), L:P(0,6,0,-0.5), R:PUSH(-14,34,0,-35), skate:'L', edge:'O', dir:'F'},
      {t:0.52, ph:'The pushing foot leaving the ice', hipZ:95, hipYaw:0, shYaw:-3, arm:[50,36,26],
       sh:P(-2,0,148), L:P(0,6,0,-0.5), R:P(-18,32,8,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      {t:0.72, ph:'Rising into the glide, the free foot low and close behind', hipZ:97, hipYaw:0, shYaw:-2, arm:[50,36,26],
       sh:P(-2,0,150), L:P(0,6,0,-0.5), R:P(-20,22,10,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      {t:1.00, ph:'Bending again, the free foot coming back beside the gliding heel', hipZ:92, hipYaw:0, shYaw:-4, arm:[50,36,26],
       sh:P(-2,0,145), L:P(12,8,0,-0.5), R:P(4,18,6,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
    ]},

  /* T STROKING, THE PROGRESSION — 04/10/2026, Session 30 (Martyn, who skates, against
     video, in two passes). Session 29 drew this as forward stroking itself; it is the
     second level. An improving skater moves from the side push to the T: the pushing
     blade set behind the gliding heel and square across it, which puts the push on an
     inside edge from the start and the glide on an outside edge. More elegant, more
     power, and edges rather than a straight line.

     TWO STROKES, BECAUSE ONE CANNOT SHOW WHAT MAKES IT T STROKING. Each stroke puts a
     slight curve on its edge and the next, on the other foot, curves the other way, so
     the tracing is a run of shallow arcs alternating side to side, one per foot. The
     path is an LFO arc then an RFO arc of the same size; their opposite curvature comes
     out of lobeSense, not out of anything written here.

     THE SECOND STROKE IS THE FIRST ONE MIRRORED, through mirrorMove's own key map, so the
     two cannot disagree. Between them the new foot is set down beside the gliding one,
     the reference blade hands over on the ice (buildPath displaces the path so the hip
     does not move), and the old gliding foot turns out under the body into the next T.

     HOW BENT THE T CAN BE WAS LIMITED BY THE KNEE, NOT THE BOOT. The rig pointed every
     knee where the pelvis faces, so a bent knee over a blade turned ninety degrees leaned
     the shin sideways in its boot and shin.mjs stopped it at a hip of 92 (Session 29).
     Since Session 31 the knee follows its own foot as far as the hip can turn it
     (kneeFace in rig-math.js), the lean is over the toe instead, and the T sits at a
     hip of 86 with the pushing blade 3 cm further out along its own line. The pelvis
     opens 35 degrees to let the blade turn the full ninety, the way a T-stop does.
     Verified against a coach: NO. */
  pushOffT: (() => {
    const at = (o, s) => k => ({ ...k, t: +(o + k.t * s).toFixed(4) });
    const stroke = [
      {t:0.00, ph:'The T, knees bent: the pushing blade behind the gliding heel, square across it', hipZ:86, hipYaw:-35, shYaw:-12, arm:[50,32,26],
       sh:P(-2,0,139), L:P(14,12,0,-0.5), R:PUSH(-2,17,0,-90), skate:'L', edge:'O', dir:'F'},
      {t:0.22, ph:'Pushing out against the inside edge', hipZ:92, hipYaw:-20, shYaw:-8, arm:[50,32,26],
       sh:P(-2,0,145), L:P(8,9,0,-0.5), R:PUSH(-8,25,0,-60), skate:'L', edge:'O', dir:'F'},
      {t:0.40, ph:'The push at full extension, the pushing leg straight', hipZ:94, hipYaw:0, shYaw:-4, arm:[50,32,26],
       sh:P(-2,0,147), L:P(0,6,0,-0.5), R:PUSH(-14,34,0,-35), skate:'L', edge:'O', dir:'F'},
      {t:0.52, ph:'The pushing foot leaving the ice', hipZ:95, hipYaw:0, shYaw:-2, arm:[50,32,26],
       sh:P(-2,0,148), L:P(0,6,0,-0.5), R:P(-28,28,8,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      {t:0.72, ph:'Rising into the glide on the outside edge, the free leg extended behind', hipZ:97, hipYaw:0, shYaw:-2, arm:[50,32,26],
       sh:P(-2,0,150), L:P(0,6,0,-0.5), R:P(-50,14,16,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      {t:0.90, ph:'Bending again, the free foot coming forward beside the gliding foot', hipZ:92, hipYaw:-6, shYaw:-6, arm:[50,32,26],
       sh:P(-2,0,145), L:P(12,8,0,-0.5), R:P(6,18,6,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
    ];
    const down = {t:0.44, ph:'The free blade set down beside the gliding one', hipZ:92, hipYaw:-3, shYaw:-4, arm:[50,32,26],
       sh:P(-2,0,145), L:P(12,2,0,-0.5), R:ON(14,10,0,-0.5), skate:'L', edge:'O', dir:'F'};
    /* THE WEIGHT CROSSES OVER UPRIGHT. Each glide leans into its own curve, the left
       blade right of the hip and the right blade left of it, and the right foot is
       always right of the left one, so at the instant the reference changes both blades
       are under the hip and neither is on an edge: one key on the flat, which lean.mjs
       holds to its centroid under the hip, then onto the new outside edge. */
    const over = [
      {t:0.50, ph:'The weight moving across onto the new foot', hipZ:92, hipYaw:0, shYaw:-2, arm:[50,32,26],
       sh:P(-2,0,145), L:PUSH(10,1,0,0), R:P(14,5,0,-0.5), skate:'R', edge:null, dir:'F'},
      {t:0.51, ph:'Onto the new outside edge, the old gliding foot turning out', hipZ:92, hipYaw:2, shYaw:0, arm:[50,32,26],
       sh:P(-2,0,145), L:PUSH(10,-7,0,10), R:P(14,-1,0,-0.5), skate:'R', edge:'O', dir:'F'},
    ];
    const mirror = ks => mirrorMove({ path: [], keys: ks }).keys;
    const first = [...stroke.map(at(0, 0.42)), down];
    const second = mirror(stroke.map(at(0.56, 0.44 / 0.9)));
    return {
      name:'T stroking',
      note:'from a T behind the gliding heel · two strokes, one on each foot, each curving the other way',
      path:[ {kind:'arc', foot:'L', edge:'O', dir:'F', sweep:35, span:1},
             {kind:'arc', foot:'R', edge:'O', dir:'F', sweep:35, span:1} ],
      radius:500, duration:7.2,
      keys:[ ...first, ...over, ...second ],
    };
  })(),


  /* BACKWARD STROKING — the rig for `backward-stroking`, and it is pushOff read
     off a base of 180 rather than a new idea, the same way twoFootTurnBack is
     twoFootTurn read off one.

     THE YAW IS THE SAME NUMBER IN BOTH, AND THAT IS WORTH STATING because it looks
     like it should not be. bootDir takes a planted blade's heading from the
     direction of travel — 0 forwards, 180 backwards — plus the authored yaw. Going
     backwards flips the base; facing backwards flips which side of the track is the
     skater's right, because lateral(180) is -n. The two flips cancel, so a right
     toe turned thirty-five degrees out is -35 either way. Exactly the property
     twoFootTurnBack found in the yaws of a turn, arriving by the same route.

     WHAT IS NOT MIRRORED IS THE BODY. Every syllabus teaches this long after the
     forward version and the page says why: the difficulty is not the feet. So the
     two things a coach actually says are authored rather than left to the mirror —
     the SHOULDERS LEAD, and the WEIGHT STAYS FORWARD, which with the skater facing
     back down the ice is the shoulder centre at negative t, over the toes and not
     over the heels. A skater who sits back on a backward push has the blade run
     away in front of them, and that is a shape this rig can draw: it is sh.t on
     the wrong side of nought, and it is what this deliberately is not.

     A HELD POSITION, for pushOff's reason and not a new one: a push is a change of
     weight, the rig carries one reference blade per frame, and drawing the
     changeover means handing that blade over mid-move. This holds the instant the
     push is at its widest. */
  backStroke: (() => {
    /* TWO STROKES, AND THE TOE TURNED IN — 23/12/2026, off two coaches' videos. This was one held
       instant with the pushing toe turned OUT, read off the forward push. Backwards it is the other
       way: the toes start together and the heel presses out against the inside edge, the leg
       straightens to the side and a little in front, lifts, and stretches in front over the tracing
       before it comes back. The second stroke is the first one mirrored, as in pushOffT. */
    const at = (o, s) => k => ({ ...k, t: +(o + k.t * s).toFixed(4) });
    const F = (t, n, z, point = NEUTRAL) => P(t, n, z, 0, point), arm = [64, 10, 14];
    const base = { arm, hipYaw: 180, shYaw: 180, skate: 'L', edge: 'O', dir: 'B' };
    const stroke = [
      { ...base, t: 0.00, ph: 'Knees bent, the toes turned in together', hipZ: 91, sh: P(-3, 0, 143), L: P(-11, -8, 0, -0.5), R: PUSH(-9, -20, 0, 18) },
      { ...base, t: 0.22, ph: 'The heel pressing out against the inside edge', hipZ: 91, sh: P(-4, 0, 143), L: P(-10, -7, 0, -0.5), R: PUSH(-11, -31, 0, 16) },
      { ...base, t: 0.40, ph: 'The push at its widest, the leg straight', hipZ: 92, sh: P(-4, 0, 144), L: P(-8, -7, 0, -0.5), R: PUSH(-16, -38, 0, 8) },
      { ...base, t: 0.52, ph: 'The pushing foot leaving the ice in front', hipZ: 93, sh: P(-4, 0, 145), L: P(-5, -7, 0, -0.5), R: F(-34, -36, 13) },
      { ...base, t: 0.72, ph: 'Gliding, the free leg stretched in front over the tracing', hipZ: 96, sh: P(-2, 0, 148), L: P(0, -7, 0, -0.5), R: F(-64, -14, 22) },
      { ...base, t: 0.90, ph: 'Bending again, the free foot coming back beside the gliding foot', hipZ: 90, sh: P(-3, 0, 142), L: P(-12, -8, 0, -0.5), R: F(-12, -20, 7) },
    ];
    const down = { ...base, t: 0.44, ph: 'The free blade set down beside the gliding one', hipZ: 90, sh: P(-3, 0, 142), L: P(-13, -2, 0, -0.5), R: ON(-14, -11, 0, -0.5) };
    const over = [
      { ...base, t: 0.50, ph: 'The weight moving across onto the new foot', hipZ: 90, sh: P(-3, 0, 142), L: PUSH(-13, -1, 0, 0), R: P(-14, -6.5, 0, -0.5), skate: 'R', edge: null },
      { ...base, t: 0.51, ph: 'Onto the new back edge, the old foot turning its toe in', hipZ: 89, sh: P(-3, 0, 141), L: PUSH(-12, 8, 0, -8), R: P(-13, 1, 0, -0.5), skate: 'R', edge: 'O' },
    ];
    const second = mirrorMove({ path: [], keys: stroke.map(at(0.56, 0.44 / 0.9)) }).keys.map(k => ({ ...k, hipYaw: k.hipYaw + 360, shYaw: k.shYaw + 360 }));
    return {
      name: 'Backward stroking',
      note: 'the toes in, the heel pressed out against the inside edge, the free leg stretched in front · two strokes, one on each foot',
      path: [ { kind: 'arc', foot: 'L', edge: 'O', dir: 'B', sweep: 35, span: 1 }, { kind: 'arc', foot: 'R', edge: 'O', dir: 'B', sweep: 35, span: 1 } ],
      radius: 500, duration: 7.2,
      keys: [ ...stroke.map(at(0, 0.42)), down, ...over, ...second ],
    };
  })(),

  /* A SLIP STEP — the rig for `slip-step`, the first pose in this file on a FLAT,
     and the first two-foot MOVEMENT it has drawn.

     BRITISH ICE SKATING'S OWN DEFINITION, and it is geometry four times over, which
     is the cheapest kind of expectation there is: "A step skated in a straight line
     with the blades of both skates being held flat on the ice. The weight is over the
     skating leg that may be well bent or straight while the free foot slides forward
     on the ice to full extension." A straight line, both blades flat, the weight on
     the skating leg, the free foot sliding forward. Every one of those is a claim the
     model can hold, and none of them is ours.

     A FLAT IS THE ABSENCE OF AN EDGE, not a third letter. `edge: null`, and
     `lobeSense` returns nought, so `buildPath` draws it straight from the same
     expression that curves everything else. BIS name this step with no edge letter at
     all, and `label` is foot-then-direction-then-edge, so a letter would have spelled
     a left forward flat LFF.

     IT IS A MOVEMENT AND THAT IS NOT A LAPSE. twoFoot, pushOff and toePick are all
     held positions for one reason: the rig carries one reference blade, and drawing
     what they do means handing it over mid-move. Nothing here hands over. The weight
     stays on the skating leg by BIS's own sentence, the free foot is on the ice from
     the first frame to the last, both blades stay flat, the path stays straight and no
     contact changes kind. The difficulty that stopped the others does not reach this.

     THE HIP GOES BACK AS IT GOES DOWN, and neither number was chosen. The skating
     foot's authored t rises 12 to 25 because the hip hangs off the reference blade at
     minus that — so a rising t is the hip travelling BACK over the skating foot, which
     is what sinking does. And it has to: shin.mjs will not have a deep knee with the
     blade under the hip, the same fact that shapes the teapot, the sit spin and the
     pick. Swept before authoring, at a self-imposed ceiling of 22 degrees rather than
     the 28 the cuff allows: the slide reaches 42 cm at a hip of 92 and 55 at 80, and
     this takes the second with both shins at 21 and 22. The extended edge is why the
     margin is deliberate.

     THE SHOULDERS COME FORWARD, 02/10/2026, because the pose above read as sitting
     back (Martyn, and Session 23's review). BIS put the weight OVER the skating leg,
     and with the hip behind the blade, which the boot forces for any real knee bend,
     the only thing that can put the mass over the foot is the torso. Swept first: a
     straight skating leg (BIS's other option) was tried at hips of 92 and 94 and lets
     the free foot slide only 31 to 36 cm, because two nearly straight legs cannot
     separate far along the ice; it read as standing with the feet apart. So the knee
     stays bent, a little less (hip 86, skating ankle 13 cm ahead of it, shin 24
     degrees), the slide is 48 cm at 97 per cent of reach, and the shoulders lean 18 cm
     ahead of the hip. Verified against a coach: NO, pending video on 03/10/2026.

     THE FEET STRADDLE THE TRACK, seven centimetres each side, and that is what keeps
     lean.mjs happy: a flat is held to the opposite claim from an edge — the skater is
     NOT leaning — so it is the centroid of the flat blades that must sit under the
     hip, and two feet either side of it average to nought.

     THE FEET FINISH ABOUT THIRTY CENTIMETRES APART AND THAT LOOKS SHORT, so it is
     worth saying why it is not. BIS ask for the free leg at full extension, and it is:
     the sliding leg is at ninety-three per cent of its reach. What makes the gap modest
     is that the skating foot has come forward too, because the hip goes back as the
     knee bends. Swept over every hip height and both feet, the widest gap the model
     allows is 39 cm and that sits on the cuff's 28-degree limit; with margin it is 30
     to 33. So this is the picture, not a shortfall in the authoring. */
  slipStep: {
    name:'Slip step',
    note:'both blades flat and straight · the free foot sliding forward to full extension',
    path:[{kind:'line', len:300}],
    radius:300, duration:3.6,
    keys:[
      {t:0.00, ph:'Both blades flat, the feet level', hipZ:92, hipYaw:0, shYaw:-4,
       sh:P(-2,0,144), L:P(12,-7,0), R:ON(12,7,0), skate:'L', edge:null, dir:'F'},
      {t:0.50, ph:'Sinking onto the skating leg, the free foot starting out', hipZ:89, hipYaw:0, shYaw:-3,
       sh:P(8,0,140), L:P(15,-7,0), R:ON(30,7,0), skate:'L', edge:null, dir:'F'},
      {t:1.00, ph:'Held: the shoulders over the skating foot, the free foot at full stretch', hipZ:86, hipYaw:0, shYaw:-2,
       sh:P(18,0,135), L:P(18,-7,0), R:ON(48,7,0), skate:'L', edge:null, dir:'F'},
    ]},

  /* A DRAG, WHICH IS A LUNGE — the rig for `drag`, and the first pose in this file to
     use the fifth contact. Three barriers stood in front of it on 29/08/2026. Two blades took one,
     the authorable ankle took the second when the sweep found 8,064 legal poses at a
     `point` of 8 degrees or less, and the roll takes the third.

     THE TRAILING BOOT LIES ON ITS INSIDE, BECAUSE THE LEG IS TURNED OUT — corrected
     03/10/2026: Martyn, "the inside of the boot is on the ice, so the foot is turned out,
     not in", which is also Ice Skating Australia's lunge ("extended and turned out").
     The rig has no separate free-foot yaw: turning an extended leg out rotates the boot
     about its own length, which is this roll, so nothing in the pose changes. Martyn, on the drag, and a lunge is the same
     position — he has said so before: coaches call the lunge a drag, recorded in
     docs/model.md on 30/08/2026 before either could be drawn. The right foot's inside
     is the skater's left, and a positive roll tips the up-axis that way, so the roll is
     positive and the left edge of the sole is what comes down.

     THE HEIGHT IS SOLVED, NOT AUTHORED. `z` is whatever puts the sole's edge on the
     ice at this roll — 2.16 cm — with the runner sitting clear above it, which is the
     other half of what makes this a side contact rather than a deep lean. Author the
     roll, solve the height; writing both by hand would be two numbers that have to
     agree, and `blade.mjs` now checks that they do.

     AND IT IS SOLVED BY BISECTION, NOT BY ONE SUBTRACTION, which is worth the sentence
     because the first attempt did the latter and was 0.8 cm out. The sole's edge does
     not move one-for-one with the foot: raising the foot re-aims the shin, which
     re-aims the boot, which moves the edge — the slope is about 1.23, not 1. A fixed
     point wearing the clothes of a linear solve.

     SEVENTY-FOUR DEGREES IS NOT A ROUND NUMBER either. The legal set runs 56 to 80 and
     this is near its middle. What decides the ends is reach: 62 cm behind at a hip of
     50 comes to 80.5 of the 86 the leg has, five and a half centimetres in hand rather
     than posing at the wall, which is the lesson the first extended edge taught.

     ONE POSITION, TWO NAMES, and the repository has had the note for three weeks:
     *coaches call the lunge a drag* — Martyn, 30/08/2026, written into docs/model.md
     before either could be drawn, with the instruction that the element carry the other
     name in its aliases when it could. It can. The page is `drag`, because that is what
     Learn to Skate USA calls it and the guide names elements their way; `lunge` is an
     alias and reaches it through /elements/other-names/.

     TURNED OUT BY A YAW NOW, NOT BY THE ROLL ALONE — 21/12/2026. Martyn: the drag's
     trailing foot "should be turned out, not pointing forwards". The roll above lay the boot
     on its inside but left the toe pointing along the travel, because when this was written
     a foot off a blade had no yaw. A boot contact reads `yaw` as a planted foot does
     (rig-math.js bootDir), so the toe now points out to the side (-90, the right foot's
     outside), and turning it does most of the lying over by itself, because the shin now
     enters the boot from the side: a roll of 15 more puts the inside down, about seventy-eight
     degrees over in all. The foot went back to -85 so the leg stays long (82 of 86 cm of
     reach) rather than folding at the knee, and the height is solved as before, 6.34, which
     is the runner a sole's half-width clear (twofoot.mjs now bands a side boot by that).

     DOWN AND UP AGAIN — 23/12/2026, off two coaches' videos. It had been held from the first
     frame to the last, because the frames between a free foot and a boot on its side were a
     state the model had not got; the boot's arrival has been drawn since the knee slides. The
     free foot was also across behind the skating foot, 16 cm the wrong side of it
     (crossing.mjs); it trails on its own side now. */
  drag: {
    name:'Lunge',
    note:'forward outside edge, down from a glide and up again · the free leg turned out, the boot on its inside, the blade clear',
    path:[{kind:'arc', foot:'L', edge:'O', dir:'F', sweep:60}],
    radius:400, duration:5.4,
    turnout:{ out:60, why:'the free leg of a lunge is turned out at the hip, so that the boot lies on its side' },
    keys:[
      {t:0.00, ph:'Gliding on one foot, the free leg stretched behind', hipZ:94, hipYaw:0, shYaw:-4,
       sh:P(4,0,145), L:P(4,13,0,-0.5), R:{...P(-69,10,28,0,NEUTRAL), turnout:30}, skate:'L', edge:'O', dir:'F'},
      {t:0.16, ph:'Sinking into the skating knee, the back straight', hipZ:72, hipYaw:0, shYaw:-4,
       sh:P(6,0,124), L:P(24,9,0,-0.5), R:{...P(-82,10,18,0,NEUTRAL), turnout:40}, skate:'L', edge:'O', dir:'F'},
      {t:0.27, ph:'Down, the free boot turned out and about to touch', hipZ:52, hipYaw:0, shYaw:-4,
       sh:P(4,0,104), L:P(33,6,0,-0.5), R:{...P(-91,9,14,0,NEUTRAL), turnout:58, yaw:-90}, skate:'L', edge:'O', dir:'F'},
      {t:0.33, ph:'The boot settling onto its side, the blade out of the ice', hipZ:50, hipYaw:0, shYaw:-4,
       sh:P(4,0,102), L:P(33,6,0,-0.5), R:{...SIDE(-88.5,9,6.45,15), yaw:-90, turnout:40}, skate:'L', edge:'O', dir:'F'},
      {t:0.70, ph:'Held: the glide running, the trailing boot dragging on its inside', hipZ:50, hipYaw:0, shYaw:-3,
       sh:P(5,0,102), L:P(33,6,0,-0.5), R:{...SIDE(-88.5,9,6.45,15), yaw:-90, turnout:40}, skate:'L', edge:'O', dir:'F'},
      {t:0.76, ph:'The weight coming forward over the skating foot, the boot lifting', hipZ:53, hipYaw:0, shYaw:-3,
       sh:P(12,0,103), L:P(33,6,0,-0.5), R:{...P(-91,9,14,0,NEUTRAL), turnout:58, yaw:-90}, skate:'L', edge:'O', dir:'F'},
      {t:0.88, ph:'Pushing up from the skating knee', hipZ:76, hipYaw:0, shYaw:-4,
       sh:P(10,0,127), L:P(22,9,0,-0.5), R:{...P(-81,10,20,0,NEUTRAL), turnout:40}, skate:'L', edge:'O', dir:'F'},
      {t:1.00, ph:'Up, gliding on one foot again', hipZ:94, hipYaw:0, shYaw:-4,
       sh:P(4,0,145), L:P(4,13,0,-0.5), R:{...P(-69,10,28,0,NEUTRAL), turnout:30}, skate:'L', edge:'O', dir:'F'},
    ]},

  /* PROBE — a toe pick in the ice. Not an element page: it exists to hold the
     third kind of contact against every checker in the repository, the way
     twoFoot holds the second. The position is a toe-assisted jump's loaded
     instant — backwards on a right outside edge, sunk into the skating knee, the
     left toe pick set behind. Whether this happens is what separates a toe loop
     from a loop and a flip from a Salchow, and until today nothing in the guide
     could draw it.

     THE ANKLE DECIDES WHERE A PICK CAN GO. A picked boot's direction is authored rather
     than taken off the shin, so the ANKLE ANGLE is a consequence of where the pose puts
     the foot, and the boot allows ANKLE_MAX of it; freefoot.mjs asserts it on every frame
     on a pick. Until 04/10/2026 this pose was sunk to a hip of 54 because `npm run ankle`
     printed three bands, nothing legal between 64 and 76. That was the toe pointing the
     wrong way (rig-math.js bootDir, the pick branch): turned to point back towards the
     skater, the steepest legal boot falls smoothly as the hip rises, and the probe sits
     at 82, a working knee bend.

     A MOVEMENT SINCE 04/10/2026, Session 29 (docs/spec-anchor.md). Until then it was a
     held position, because every foot is authored relative to the hip and a pick is
     the first contact FIXED TO THE ICE: held hip-relative through real travel it swept
     backwards 168 cm over this arc. The pick is now pinned (PIN, rig-math.js *a contact
     pinned to the ice*): from 0.42 to 0.62 the toe stays where it went in and the body
     rides past it, the pick going from 56 cm behind the hip to 29, its pitch easing from
     55 to 40 as the leg comes upright. The end key's t, n are what the pin computes, and
     continuity.mjs holds them to it. The skating foot sits 19 cm ahead of the hip, where
     shin.mjs allows a knee this deep.

     THE ENTRY AND THE RELEASE ARE DRAWN, which failed twice as a held pose. The free
     boot reaching for the pick blends onto the picked rule over PICK_REACH seconds and
     its authored point moves from the blade's middle to the teeth over the span
     (rig-math.js), so nothing turns more than continuity's ordinary 30 degrees a frame
     and the teeth never go under the ice.

     Verified against a coach: NO. */
  toePick: {
    name:'Toe pick',
    note:'RBO edge · the left toe pick set behind and ridden past',
    path:[{kind:'arc', foot:'R', edge:'O', dir:'B', sweep:64}],
    radius:150, duration:3.4,
    keys:[
      {t:0.00, ph:'Gliding back on the right outside edge, the free leg extended', hipZ:88, hipYaw:176, shYaw:166,
       sh:P(0,0,138), L:P(46,-16,24,0,NEUTRAL), R:P(-12,12,0,-0.5), skate:'R', edge:'O', dir:'B'},
      {t:0.25, ph:'Bending the skating knee, reaching back', hipZ:82, hipYaw:176, shYaw:162,
       sh:P(2,0,132), L:P(56,-23,16,0,NEUTRAL), R:P(-19,12,0,-0.5), skate:'R', edge:'O', dir:'B'},
      {t:0.42, ph:'The toe pick going in behind', hipZ:82, hipYaw:176, shYaw:160,
       sh:P(2,0,132), L:PIN(56,-24,0,55), R:P(-19,12,0,-0.5), skate:'R', edge:'O', dir:'B'},
      {t:0.62, ph:'Riding past the pick, loaded against the toe', hipZ:82, hipYaw:176, shYaw:156,
       sh:P(3,0,131), L:PIN(28.9,-10.2,0,52), R:P(-19,12,0,-0.5), skate:'R', edge:'O', dir:'B'},
      {t:0.72, ph:'The pick out, the toe lifting', hipZ:83, hipYaw:176, shYaw:158,
       sh:P(3,0,132), L:P(24,-12,14,0,NEUTRAL), R:P(-19,12,0,-0.5), skate:'R', edge:'O', dir:'B'},
      {t:1.00, ph:'Rising onto the edge', hipZ:88, hipYaw:176, shYaw:164,
       sh:P(1,0,138), L:P(30,-14,22,0,NEUTRAL), R:P(-12,12,0,-0.5), skate:'R', edge:'O', dir:'B'},
    ]},

  /* THE GLIDES, THE DIP, THE SLALOMS AND THE TWO-FOOT CHANGE OF EDGE — 03/10/2026,
     Session 26. The basics that drew a tracing and no body. Every contact they use
     already existed: a flat (edge null), a second blade (ON), a foot leaving the ice.

     A FLAT IS WHERE THE LEAN IS LESS THAN HALF THE STANCE. On two feet the blades sit
     12 cm apart, so while the lean carries the hip less than 6 cm off their middle the
     hip is between them, and neither blade can be on an edge that leans into a circle.
     That is what lean.mjs's flat route says, so the changes of edge in the slaloms and
     the two-foot change of edge are keyed that way: the edge letter goes to null when
     the lean comes down to 6 and picks up the new edge at 6.3 the other way. The tracing
     draws the flat in neutral ink between the two coloured curves. The lean peaks at 10
     on a 150 cm slalom and 9 on the 240 cm change of edge, at the clock times where the
     path's own curvature peaks.

     THE DIP SITS THE HIP BEHIND THE FEET, for the teapot's reason: a knee bent to about
     ninety degrees with the shin inside the boot leaves the hip well behind the blades,
     and the arms go forward to balance it, as Ice Skating Australia asks.

     Verified against a coach: NO. */
  oneFootGlide: {
    name:'One-foot glide',
    note:'both blades flat, then the weight onto the left and the right foot lifted to the inside of the knee',
    path:[{kind:'line', len:300}],
    radius:300, duration:4.0,
    keys:[
      {t:0.00, ph:'Gliding on two feet', hipZ:96, hipYaw:0, shYaw:-2,
       sh:P(-2,0,148), L:P(0,-7,0,-0.5), R:ON(0,7,0,-0.5), skate:'L', edge:null, dir:'F'},
      {t:0.25, ph:'The weight moving over the left foot', hipZ:95, hipYaw:0, shYaw:-2,
       sh:P(-2,0,147), L:P(0,-3,0,-0.5), R:ON(0,10,0,-0.5), skate:'L', edge:null, dir:'F'},
      {t:0.45, ph:'The right foot lifting', hipZ:95, hipYaw:0, shYaw:-2,
       sh:P(-2,0,147), L:P(0,-1,0,-0.5), R:P(2,10,12,0,NEUTRAL), skate:'L', edge:null, dir:'F'},
      {t:0.70, ph:'The free foot at the inside of the skating knee, toe down', hipZ:95, hipYaw:0, shYaw:-2,
       sh:P(-2,0,147), L:P(0,-1,0,-0.5), R:P(6,6,34), skate:'L', edge:null, dir:'F'},
      {t:1.00, ph:'Held: gliding on one foot in a straight line', hipZ:95, hipYaw:0, shYaw:-2,
       sh:P(-2,0,147), L:P(0,-1,0,-0.5), R:P(6,6,34), skate:'L', edge:null, dir:'F'},
    ]},

  oneFootGlideBack: {
    name:'Backward one-foot glide',
    note:'both blades flat, travelling backwards, then the right foot lifted to the inside of the knee',
    path:[{kind:'line', len:300}],
    radius:300, duration:4.0,
    keys:[
      {t:0.00, ph:'Gliding backwards on two feet', hipZ:96, hipYaw:180, shYaw:182,
       sh:P(-4,0,148), L:P(0,7,0,-0.5), R:ON(0,-7,0,-0.5), skate:'L', edge:null, dir:'B'},
      {t:0.25, ph:'The weight moving over the left foot', hipZ:95, hipYaw:180, shYaw:182,
       sh:P(-4,0,147), L:P(0,3,0,-0.5), R:ON(0,-10,0,-0.5), skate:'L', edge:null, dir:'B'},
      {t:0.45, ph:'The right foot lifting', hipZ:95, hipYaw:180, shYaw:182,
       sh:P(-4,0,147), L:P(0,1,0,-0.5), R:P(-2,-10,12,0,NEUTRAL), skate:'L', edge:null, dir:'B'},
      {t:0.70, ph:'The free foot at the inside of the skating knee, toe down', hipZ:95, hipYaw:180, shYaw:182,
       sh:P(-4,0,147), L:P(0,1,0,-0.5), R:P(-6,-6,34), skate:'L', edge:null, dir:'B'},
      {t:1.00, ph:'Held: gliding backwards on one foot', hipZ:95, hipYaw:180, shYaw:182,
       sh:P(-4,0,147), L:P(0,1,0,-0.5), R:P(-6,-6,34), skate:'L', edge:null, dir:'B'},
    ]},

  twoFootGlide: {
    name:'Two-foot glide',
    note:'both blades flat and parallel, about hip width apart, running straight',
    path:[{kind:'line', len:300}],
    radius:300, duration:3.6,
    keys:[
      {t:0.00, ph:'The feet coming together under the hips', hipZ:95, hipYaw:0, shYaw:-3,
       sh:P(-2,0,147), L:P(-4,-8,0,-0.5), R:ON(4,8,0,-0.5), skate:'L', edge:null, dir:'F'},
      {t:0.40, ph:'Both blades running, the weight between them', hipZ:96, hipYaw:0, shYaw:-1,
       sh:P(-1,0,148), L:P(0,-7,0,-0.5), R:ON(0,7,0,-0.5), skate:'L', edge:null, dir:'F'},
      {t:1.00, ph:'Held: gliding straight on two feet', hipZ:96, hipYaw:0, shYaw:0,
       sh:P(-1,0,148), L:P(0,-7,0,-0.5), R:ON(0,7,0,-0.5), skate:'L', edge:null, dir:'F'},
    ]},

  twoFootGlideBack: {
    name:'Backward two-foot glide',
    note:'both blades flat and parallel, about hip width apart, running backwards',
    path:[{kind:'line', len:300}],
    radius:300, duration:3.6,
    keys:[
      {t:0.00, ph:'The feet coming together under the hips', hipZ:95, hipYaw:180, shYaw:183,
       sh:P(-4,0,147), L:P(4,8,0,-0.5), R:ON(-4,-8,0,-0.5), skate:'L', edge:null, dir:'B'},
      {t:0.40, ph:'Both blades running backwards, the weight over the toes', hipZ:96, hipYaw:180, shYaw:181,
       sh:P(-4,0,148), L:P(0,7,0,-0.5), R:ON(0,-7,0,-0.5), skate:'L', edge:null, dir:'B'},
      {t:1.00, ph:'Held: gliding backwards on two feet', hipZ:96, hipYaw:180, shYaw:180,
       sh:P(-4,0,148), L:P(0,7,0,-0.5), R:ON(0,-7,0,-0.5), skate:'L', edge:null, dir:'B'},
    ]},

  dip: {
    name:'Dip',
    note:'a two-foot glide, sinking until the knees are bent to about ninety degrees, arms out in front',
    path:[{kind:'line', len:340}],
    radius:340, duration:4.6,
    keys:[
      {t:0.00, ph:'Gliding on two feet', hipZ:96, hipYaw:0, shYaw:0,
       sh:P(-1,0,148), L:P(0,-7,0,-0.5), R:ON(0,7,0,-0.5), skate:'L', edge:null, dir:'F'},
      {arm:[30,36,10], t:0.28, ph:'Bending both knees, the arms coming forward', hipZ:84, hipYaw:0, shYaw:0,
       sh:P(8,0,134), L:P(18,-7,0,-0.5), R:ON(18,7,0,-0.5), skate:'L', edge:null, dir:'F'},
      {arm:[22,50,6], t:0.50, ph:'Down in the dip, the arms stretched out in front', hipZ:64, hipYaw:0, shYaw:0,
       sh:P(14,0,112), L:P(30,-7,0,-0.5), R:ON(30,7,0,-0.5), skate:'L', edge:null, dir:'F'},
      {arm:[22,50,6], t:0.72, ph:'Held low, the glide carrying on', hipZ:64, hipYaw:0, shYaw:0,
       sh:P(14,0,112), L:P(30,-7,0,-0.5), R:ON(30,7,0,-0.5), skate:'L', edge:null, dir:'F'},
      {t:1.00, ph:'Rising again on two feet', hipZ:96, hipYaw:0, shYaw:0,
       sh:P(-1,0,148), L:P(0,-7,0,-0.5), R:ON(0,7,0,-0.5), skate:'L', edge:null, dir:'F'},
    ]},

  slalom: {
    name:'Slalom',
    note:'both blades on the ice and close together, curving side to side and changing edge together',
    path:[ {kind:'arc', foot:'L', edge:'O', dir:'F', sweep:55,  span:1},
           {kind:'arc', foot:'L', edge:'I', dir:'F', sweep:110, span:2},
           {kind:'arc', foot:'L', edge:'O', dir:'F', sweep:110, span:2},
           {kind:'arc', foot:'L', edge:'I', dir:'F', sweep:55,  span:1} ],
    radius:150, duration:5.0,
    keys:[
      {t:0, ph:'Leaning into the first curve, both blades on their edges', hipZ:96, hipYaw:0, shYaw:-5,
       sh:P(-2,0,148), L:P(-3,4,0,-0.5), R:ON(3,16,0,-0.5), skate:'L', edge:'O', dir:'F'},
      {t:0.0833, ph:'The curve running', hipZ:96, hipYaw:0, shYaw:-5,
       sh:P(-2,0,148), L:P(-3,4,0,-0.5), R:ON(3,16,0,-0.5), skate:'L', edge:'O', dir:'F'},
      {t:0.1167, ph:'Coming upright: both blades flat as the curve straightens', hipZ:96, hipYaw:0, shYaw:-5,
       sh:P(-2,0,148), L:P(-3,0,0,-0.5), R:ON(3,12,0,-0.5), skate:'L', edge:null, dir:'F'},
      {t:0.2667, ph:'Leaning the other way, both blades onto the other edges', hipZ:96, hipYaw:0, shYaw:-5,
       sh:P(-2,0,148), L:P(-3,-12.3,0,-0.5), R:ON(3,-0.3,0,-0.5), skate:'L', edge:'I', dir:'F'},
      {t:0.3333, ph:'The second curve at its deepest', hipZ:96, hipYaw:0, shYaw:-5,
       sh:P(-2,0,148), L:P(-3,-16,0,-0.5), R:ON(3,-4,0,-0.5), skate:'L', edge:'I', dir:'F'},
      {t:0.4, ph:'Upright again through the change', hipZ:96, hipYaw:0, shYaw:-5,
       sh:P(-2,0,148), L:P(-3,-12,0,-0.5), R:ON(3,0,0,-0.5), skate:'L', edge:null, dir:'F'},
      {t:0.6, ph:'Onto the first edges again', hipZ:96, hipYaw:0, shYaw:-5,
       sh:P(-2,0,148), L:P(-3,0.3,0,-0.5), R:ON(3,12.3,0,-0.5), skate:'L', edge:'O', dir:'F'},
      {t:0.6667, ph:'The third curve at its deepest', hipZ:96, hipYaw:0, shYaw:-5,
       sh:P(-2,0,148), L:P(-3,4,0,-0.5), R:ON(3,16,0,-0.5), skate:'L', edge:'O', dir:'F'},
      {t:0.7333, ph:'Upright through the last change', hipZ:96, hipYaw:0, shYaw:-5,
       sh:P(-2,0,148), L:P(-3,0,0,-0.5), R:ON(3,12,0,-0.5), skate:'L', edge:null, dir:'F'},
      {t:0.8833, ph:'Onto the other edges for the last curve', hipZ:96, hipYaw:0, shYaw:-5,
       sh:P(-2,0,148), L:P(-3,-12.3,0,-0.5), R:ON(3,-0.3,0,-0.5), skate:'L', edge:'I', dir:'F'},
      {t:0.9167, ph:'The last curve', hipZ:96, hipYaw:0, shYaw:-5,
       sh:P(-2,0,148), L:P(-3,-16,0,-0.5), R:ON(3,-4,0,-0.5), skate:'L', edge:'I', dir:'F'},
      {t:1.0, ph:'Running out on the curve', hipZ:96, hipYaw:0, shYaw:-5,
       sh:P(-2,0,148), L:P(-3,-16,0,-0.5), R:ON(3,-4,0,-0.5), skate:'L', edge:'I', dir:'F'},
    ]},

  slalomBack: {
    name:'Backward slalom',
    note:'both blades on the ice, travelling backwards, curving side to side and changing edge together',
    path:[ {kind:'arc', foot:'L', edge:'O', dir:'B', sweep:55,  span:1},
           {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:110, span:2},
           {kind:'arc', foot:'L', edge:'O', dir:'B', sweep:110, span:2},
           {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:55,  span:1} ],
    radius:150, duration:5.4,
    keys:[
      {t:0, ph:'Leaning into the first curve, both blades on their edges', hipZ:96, hipYaw:180, shYaw:175,
       sh:P(-4,0,148), L:P(3,-4,0,-0.5), R:ON(-3,-16,0,-0.5), skate:'L', edge:'O', dir:'B'},
      {t:0.0833, ph:'The curve running', hipZ:96, hipYaw:180, shYaw:175,
       sh:P(-4,0,148), L:P(3,-4,0,-0.5), R:ON(-3,-16,0,-0.5), skate:'L', edge:'O', dir:'B'},
      {t:0.1167, ph:'Coming upright: both blades flat as the curve straightens', hipZ:96, hipYaw:180, shYaw:175,
       sh:P(-4,0,148), L:P(3,0,0,-0.5), R:ON(-3,-12,0,-0.5), skate:'L', edge:null, dir:'B'},
      {t:0.2667, ph:'Leaning the other way, both blades onto the other edges', hipZ:96, hipYaw:180, shYaw:175,
       sh:P(-4,0,148), L:P(3,12.3,0,-0.5), R:ON(-3,0.3,0,-0.5), skate:'L', edge:'I', dir:'B'},
      {t:0.3333, ph:'The second curve at its deepest', hipZ:96, hipYaw:180, shYaw:175,
       sh:P(-4,0,148), L:P(3,16,0,-0.5), R:ON(-3,4,0,-0.5), skate:'L', edge:'I', dir:'B'},
      {t:0.4, ph:'Upright again through the change', hipZ:96, hipYaw:180, shYaw:175,
       sh:P(-4,0,148), L:P(3,12,0,-0.5), R:ON(-3,0,0,-0.5), skate:'L', edge:null, dir:'B'},
      {t:0.6, ph:'Onto the first edges again', hipZ:96, hipYaw:180, shYaw:175,
       sh:P(-4,0,148), L:P(3,-0.3,0,-0.5), R:ON(-3,-12.3,0,-0.5), skate:'L', edge:'O', dir:'B'},
      {t:0.6667, ph:'The third curve at its deepest', hipZ:96, hipYaw:180, shYaw:175,
       sh:P(-4,0,148), L:P(3,-4,0,-0.5), R:ON(-3,-16,0,-0.5), skate:'L', edge:'O', dir:'B'},
      {t:0.7333, ph:'Upright through the last change', hipZ:96, hipYaw:180, shYaw:175,
       sh:P(-4,0,148), L:P(3,0,0,-0.5), R:ON(-3,-12,0,-0.5), skate:'L', edge:null, dir:'B'},
      {t:0.8833, ph:'Onto the other edges for the last curve', hipZ:96, hipYaw:180, shYaw:175,
       sh:P(-4,0,148), L:P(3,12.3,0,-0.5), R:ON(-3,0.3,0,-0.5), skate:'L', edge:'I', dir:'B'},
      {t:0.9167, ph:'The last curve', hipZ:96, hipYaw:180, shYaw:175,
       sh:P(-4,0,148), L:P(3,16,0,-0.5), R:ON(-3,4,0,-0.5), skate:'L', edge:'I', dir:'B'},
      {t:1.0, ph:'Running out on the curve', hipZ:96, hipYaw:180, shYaw:175,
       sh:P(-4,0,148), L:P(3,16,0,-0.5), R:ON(-3,4,0,-0.5), skate:'L', edge:'I', dir:'B'},
    ]},

  twoFootCoe: {
    name:'Two-foot change of edge',
    note:'both blades rolling from one pair of edges through a flat onto the other, the curve reversing',
    path:[ {kind:'arc', foot:'L', edge:'O', dir:'F', sweep:75, span:1},
           {kind:'arc', foot:'L', edge:'I', dir:'F', sweep:75, span:1} ],
    radius:240, duration:4.4,
    keys:[
      {t:0, ph:'Both blades on the first pair of edges', hipZ:96, hipYaw:0, shYaw:-5,
       sh:P(-2,0,148), L:P(-3,3,0,-0.5), R:ON(3,15,0,-0.5), skate:'L', edge:'O', dir:'F'},
      {t:0.25, ph:'The curve running', hipZ:96, hipYaw:0, shYaw:-5,
       sh:P(-2,0,148), L:P(-3,3,0,-0.5), R:ON(3,15,0,-0.5), skate:'L', edge:'O', dir:'F'},
      {t:0.333, ph:'Rolling upright: both blades flat', hipZ:96, hipYaw:0, shYaw:-5,
       sh:P(-2,0,148), L:P(-3,0,0,-0.5), R:ON(3,12,0,-0.5), skate:'L', edge:null, dir:'F'},
      {t:0.675, ph:'Rolled over onto the other pair of edges', hipZ:96, hipYaw:0, shYaw:-5,
       sh:P(-2,0,148), L:P(-3,-12.3,0,-0.5), R:ON(3,-0.3,0,-0.5), skate:'L', edge:'I', dir:'F'},
      {t:0.75, ph:'The new curve, the other way', hipZ:96, hipYaw:0, shYaw:-5,
       sh:P(-2,0,148), L:P(-3,-15,0,-0.5), R:ON(3,-3,0,-0.5), skate:'L', edge:'I', dir:'F'},
      {t:1.0, ph:'Running on the new curve', hipZ:96, hipYaw:0, shYaw:-5,
       sh:P(-2,0,148), L:P(-3,-15,0,-0.5), R:ON(3,-3,0,-0.5), skate:'L', edge:'I', dir:'F'},
    ]},


  /* THE LOOP — 03/10/2026, Session 26. Takeoff RBO, no pick, one rotation, landing
     RBO (skating.js JUMPS). Both edges are the same edge, so like the Salchow the
     tracing is one curve broken only by the flight, and the landing is the Salchow's
     and the waltz jump's, 360 degrees round.

     The Salchow's clock and air keys with the takeoff on the other foot: the right
     blade carries the skater into the jump and out of it, and the left leg is the one
     crossed in front before the takeoff and held back after the landing. In the track
     frame, facing backwards, in front is -t.

     CHECKED AGAINST COACHES' TEACHING, 04/10/2026 (the guidance, not their words): the
     free leg is crossed in front with the feet a little apart, and it stays across
     through the takeoff rather than being thrown out sideways for rotation. The keys
     already did that: crossed 14 cm past the skating foot at the bend and 20 at the rise,
     lifting rather than swinging wide. Nothing changed.

     Verified against a coach: NO. */
  loop: {
    name:'Loop',
    note:'RBO takeoff, no pick · one rotation · RBO landing',
    path:[ {kind:'arc',  foot:'R', edge:'O', dir:'B', sweep:120, span:0.48},
           {kind:'line', len:70,                                 span:0.10},
           {kind:'arc',  foot:'R', edge:'O', dir:'B', sweep:56,  span:0.18},
           {kind:'arc',  foot:'R', edge:'O', dir:'B', sweep:66,  span:0.24} ],
    radius:130, duration:5.4,
    keys:[
      {arm:[60,6,18], t:0.00, ph:'Gliding on the back outside edge, the free leg in front', hipZ:92, hipYaw:178, shYaw:166,
       sh:P(-2,0,144), R:P(-6.7,15,0,-0.5), L:P(-30,8,20,0,NEUTRAL), skate:'R', edge:'O', dir:'B'},
      {arm:[62,8,18], t:0.18, ph:'The edge running, the shoulders checked', hipZ:90, hipYaw:178, shYaw:170,
       sh:P(-4,0,140), R:P(-7.9,15,0,-0.5), L:P(-28,4,18,0,NEUTRAL), skate:'R', edge:'O', dir:'B'},
      {arm:[58,10,20], t:0.32, ph:'Skating knee bends, the free leg crossed in front', hipZ:82, hipYaw:176, shYaw:168,
       sh:P(-6,0,132), R:P(-20,16,0,-1), L:P(-30,2,16,0,NEUTRAL), skate:'R', edge:'O', dir:'B'},
      {arm:[50,14,18], t:0.45, ph:'Rising, the shoulders starting to turn', hipZ:92, hipYaw:192, shYaw:222,
       sh:P(-2,0,142), R:P(-10,14,0,1), L:P(-30,-4,30,0,NEUTRAL), skate:'R', edge:'O', dir:'B'},
      {arm:[40,20,8], t:0.475, ph:'Takeoff: the skating knee drives up', hipZ:102, hipYaw:202, shYaw:256,
       sh:P(-2,0,154), R:P(-4,8,2,1.6), L:P(-24,-2,46,0,NEUTRAL), skate:'R', edge:'O', dir:'B'},
      {arm:[30,16,10], t:0.49, ph:'Blade leaves the ice', hipZ:118, hipYaw:243, shYaw:290,
       sh:P(-2,0,170), R:P(-4,6,32,0,NEUTRAL), L:P(-10,-6,56,0,NEUTRAL), skate:null},
      {arm:[22,14,12], t:0.525, ph:'Peak: arms in, legs together', hipZ:130, hipYaw:390, shYaw:396,
       sh:P(0,0,182), L:P(3,-5,34,0,NEUTRAL), R:P(7,5,33,0,NEUTRAL), skate:null},
      {arm:[26,14,12], t:0.555, ph:'Descending, the landing leg reaching for the ice', hipZ:112, hipYaw:500, shYaw:492,
       sh:P(-2,0,164), L:P(-20,-14,38,0,NEUTRAL), R:P(3,-5,23,0,NEUTRAL), skate:null},
      {arm:[34,14,14], t:0.58, ph:'Toe of the blade touches down', hipZ:98, hipYaw:540, shYaw:522,
       sh:P(-4,0,148), L:P(-36,18,26,0,NEUTRAL), R:P(-4,11,1,3,NEUTRAL), skate:'R', edge:'O', dir:'B'},
      {arm:[46,12,16], t:0.63, ph:'Rolling back along the blade, the free leg passing the skating foot', hipZ:96, hipYaw:538, shYaw:518,
       sh:P(-6,0,146), L:P(-4,27,16,0,NEUTRAL), R:P(-4,15,0,1), skate:'R', edge:'O', dir:'B'},
      {arm:[58,10,18], t:0.70, ph:'Knee absorbs: deepest landing position', hipZ:84, hipYaw:536, shYaw:512,
       sh:P(-10,0,136), L:P(68,18,34,0,NEUTRAL), R:P(-15,17,0,-1), skate:'R', edge:'O', dir:'B'},
      {arm:[62,8,18], t:0.84, ph:'Check holds, edge running', hipZ:91, hipYaw:534, shYaw:510,
       sh:P(-10,0,143), L:P(87,16,46,0,NEUTRAL), R:P(-0.8,18,0,-0.5), skate:'R', edge:'O', dir:'B'},
      {arm:[64,10,18], t:1.00, ph:'Run-out: still on the back outside edge', hipZ:98, hipYaw:532, shYaw:518,
       sh:P(-5,0,150), L:P(84,15,48,0,NEUTRAL), R:P(3.4,15,0), skate:'R', edge:'O', dir:'B'},
    ]},

  /* THE AXEL — 03/10/2026, Session 26. The waltz jump with a full turn more in the air:
     takeoff LFO, one and a half rotations, landing RBO. The set-up, the swing and the
     whole landing are the waltz jump's keys, the landing 360 degrees further round,
     which leaves the track-frame feet where they were because the skater faces the same
     way. The air is new: between leaving the ice and opening out, the legs are held
     together under the hip, where their track-frame position does not depend on which
     way the skater faces, and the arms are pulled in, which is what lets the rotation
     run at about twice the waltz jump's rate.

     Verified against a coach: NO. */
  axel: {
    name:'Axel',
    note:'LFO takeoff · one and a half rotations · RBO landing',
    path:[ {kind:'arc',  foot:'L', edge:'O', dir:'F', sweep:99,  span:0.32},
           {kind:'line', len:90,                                 span:0.12},
           {kind:'arc',  foot:'R', edge:'O', dir:'B', sweep:56,  span:0.20},
           {kind:'arc',  foot:'R', edge:'O', dir:'B', sweep:66,  span:0.36} ],
    radius:130, duration:5.6,
    keys:[
      {arm:[64,10,18], t:0.00, ph:'Set-up on the forward outside edge', hipZ:96, hipYaw:-8, shYaw:-24,
       sh:P(-4,0,148), L:P(-3.7,14,0,-0.5), R:P(-49,-6,27,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      {arm:[60,-2,24], t:0.14, ph:'Knee bends, edge deepens, the free leg drawn in behind', hipZ:86, hipYaw:-6, shYaw:-20,
       sh:P(2,0,132), L:P(19,18,0,-1), R:P(-26,-5,16,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      {arm:[54,16,18], t:0.25, ph:'Free leg swings through', hipZ:92, hipYaw:-2, shYaw:-10,
       sh:P(0,0,138), L:P(15,16,0,0.5), R:P(0,-4,10,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      {arm:[50,26,6], t:0.30, ph:'Takeoff: leg and knee drive up', hipZ:100, hipYaw:8, shYaw:2,
       sh:P(-4,0,154), L:P(2,8,2,1.6), R:P(46,0,62,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      {arm:[36,22,6], t:0.32, ph:'Blade leaves the ice', hipZ:118, hipYaw:26, shYaw:18,
       sh:P(-4,0,170), L:P(-12,6,30,0,NEUTRAL), R:P(40,-2,70,0,NEUTRAL), skate:null},
      {arm:[20,12,12], t:0.35, ph:'Pulling in: the legs coming together', hipZ:128, hipYaw:150, shYaw:150,
       sh:P(-2,0,180), L:P(-2,-5,36,0,NEUTRAL), R:P(4,5,44,0,NEUTRAL), skate:null},
      {arm:[18,12,12], t:0.38, ph:'Peak: arms in tight, legs together', hipZ:134, hipYaw:330, shYaw:330,
       sh:P(0,0,186), L:P(3,-5,42,0,NEUTRAL), R:P(-3,5,42,0,NEUTRAL), skate:null},
      {arm:[20,12,12], t:0.41, ph:'Still turning, starting down', hipZ:122, hipYaw:470, shYaw:466,
       sh:P(-2,0,174), L:P(-16,-12,38,0,NEUTRAL), R:P(-2,-4,29,0,NEUTRAL), skate:null},
      {arm:[26,14,12], t:0.425, ph:'Opening out, reaching for the ice', hipZ:112, hipYaw:518, shYaw:502,
       sh:P(-2,0,164), L:P(-28,-4,42,0,NEUTRAL), R:P(-2,0,24,0,NEUTRAL), skate:null},
      {arm:[34,14,14], t:0.44, ph:'Front of the blade touches down', hipZ:98, hipYaw:540, shYaw:522,
       sh:P(-4,0,148), L:P(-36,18,28,0,NEUTRAL), R:P(-4,11,1,3,NEUTRAL), skate:'R', edge:'O', dir:'B'},
      {arm:[46,12,16], t:0.48, ph:'Rolling back along the blade, the free leg passing the skating foot', hipZ:96, hipYaw:538, shYaw:518,
       sh:P(-6,0,146), L:P(-4,27,16,0,NEUTRAL), R:P(-4,15,0,1), skate:'R', edge:'O', dir:'B'},
      {arm:[58,10,18], t:0.55, ph:'Knee absorbs: deepest landing position', hipZ:84, hipYaw:536, shYaw:512,
       sh:P(-8,0,136), L:P(68,18,34,0,NEUTRAL), R:P(-20,17,0,-1), skate:'R', edge:'O', dir:'B'},
      {arm:[62,8,18], t:0.70, ph:'Check holds, edge running', hipZ:91, hipYaw:534, shYaw:510,
       sh:P(-10,0,143), L:P(87,16,46,0,NEUTRAL), R:P(-0.8,18,0,-0.5), skate:'R', edge:'O', dir:'B'},
      {arm:[63,9,18], t:0.86, ph:'Rising out of the landing knee', hipZ:96, hipYaw:534, shYaw:514,
       sh:P(-6,0,148), L:P(86,16,48,0,NEUTRAL), R:P(2.6,17,0), skate:'R', edge:'O', dir:'B'},
      {arm:[64,10,18], t:1.00, ph:'Run-out: still on the back outside edge', hipZ:98, hipYaw:532, shYaw:518,
       sh:P(-5,0,150), L:P(84,15,48,0,NEUTRAL), R:P(3.4,15,0), skate:'R', edge:'O', dir:'B'},
    ]},


  /* THE TWO-FOOT HOP — 03/10/2026, Session 26. Standing still, both knees bend, both
     blades leave the ice together and come down together where they left it, which is
     Ice Skating Australia's description. The path is a line four centimetres long,
     because the skater is not travelling and a path of no length has no direction.
     Every piece already existed: two flat blades, flight (`skate: null`), and both
     blades arriving, the waltz jump's landing on two feet at once.

     The bend puts the feet ahead of the hip, for the dip's reason: the shin stays
     inside the boot. Verified against a coach: NO. */
  twoFootHop: {
    name:'Two-foot hop',
    note:'standing still · both knees bend · both blades leave the ice and land together',
    path:[{kind:'line', len:4}],
    radius:300, duration:2.8,
    keys:[
      {t:0.00, ph:'Standing on two feet', hipZ:96, hipYaw:0, shYaw:0,
       sh:P(-1,0,148), L:P(0,-7,0,-0.5), R:ON(0,7,0,-0.5), skate:'L', edge:null, dir:'F'},
      {arm:[52,12,24], t:0.24, ph:'Bending both knees', hipZ:84, hipYaw:0, shYaw:0,
       sh:P(6,0,134), L:P(16,-7,0,-0.5), R:ON(16,7,0,-0.5), skate:'L', edge:null, dir:'F'},
      {arm:[48,18,4], t:0.36, ph:'Springing up off both feet', hipZ:98, hipYaw:0, shYaw:0,
       sh:P(0,0,150), L:P(2,-7,1,3), R:ON(2,7,1,3), skate:'L', edge:null, dir:'F'},
      {arm:[48,18,2], t:0.44, ph:'In the air, both feet together', hipZ:112, hipYaw:0, shYaw:0,
       sh:P(0,0,164), L:P(0,-7,14,0,NEUTRAL), R:P(0,7,14,0,NEUTRAL), skate:null},
      {arm:[52,14,10], t:0.52, ph:'Coming down', hipZ:104, hipYaw:0, shYaw:0,
       sh:P(0,0,156), L:P(2,-7,6,0,NEUTRAL), R:P(2,7,6,0,NEUTRAL), skate:null},
      {arm:[60,10,18], t:0.58, ph:'Landing on both feet together', hipZ:92, hipYaw:0, shYaw:0,
       sh:P(4,0,144), L:P(10,-7,0,1), R:ON(10,7,0,1), skate:'L', edge:null, dir:'F'},
      {arm:[64,8,20], t:0.74, ph:'The knees taking the landing, the arms placed', hipZ:84, hipYaw:0, shYaw:0,
       sh:P(6,0,134), L:P(16,-7,0,-0.5), R:ON(16,7,0,-0.5), skate:'L', edge:null, dir:'F'},
      {t:1.00, ph:'Standing again', hipZ:96, hipYaw:0, shYaw:0,
       sh:P(-1,0,148), L:P(0,-7,0,-0.5), R:ON(0,7,0,-0.5), skate:'L', edge:null, dir:'F'},
    ]},

  /* THE BUNNY HOP — 04/10/2026, Session 32. Gliding forward on the left, spring off it,
     land on the right toe pick and step straight through onto the left again (Ice
     Skating Australia's description; Learn to Skate USA level 6). Nothing turns.

     THE TAKE-OFF IS FROM THE LEFT TOE PICK — 10/10/2026, Session 37, Martyn: the gliding
     foot's heel lifts and the skater rises onto its toe pick before the hop. Until then
     the left blade left the ice from the front of its runner (pitch 3), with no moment on
     the pick. The pick goes in at 0.37, pinned and pointing forward like the landing's,
     and the spring leaves from it at 0.40; 0.03 of clock is 9.9 cm of travel, so its
     hip-relative t falls from 10 to 0.1.

     ITS PICK LANDS FORWARD, which no pick did before: the toe points the way the
     skater is going, heel up, and the hip passes over it while it is in. A pick that
     names a `dir` takes its direction from the tracing (alongDir in rig-math.js);
     every toe jump's pick still points back along its reach. The pick is pinned, so
     its hip-relative t falls by the path's speed (330 cm a unit of clock) between
     its keys: 6, then -7.2, then -20.4.

     THE MASS OVER THE CONTACT ON THE GLIDES, the first move written against
     tools/balance.mjs: a glide's target is the middle of the blade, so the glide keys
     hold the mass within 3 cm of the contact. The take-off and landing are dynamic and
     not held to it.

     Verified against a coach: NO. */
  bunnyHop: {
    name:'Bunny hop',
    note:'LF glide · up onto the left toe pick · spring off it · land on the right toe pick · step through onto the left',
    path:[{kind:'line', len:330}],
    radius:300, duration:4.4,
    keys:[
      {t:0.00, ph:'Gliding forward on the left foot, the right extended behind', hipZ:94, hipYaw:0, shYaw:0,
       sh:P(2,0,146), L:P(0,-2,0,-0.5), R:P(-34,9,18,0,NEUTRAL), skate:'L', edge:null, dir:'F'},
      {arm:[56,10,20], t:0.26, ph:'The skating knee bends', hipZ:86, hipYaw:0, shYaw:0,
       sh:P(14,0,135), L:P(8,-2,0,-1), R:P(-38,9,14,0,NEUTRAL), skate:'L', edge:null, dir:'F'},
      {arm:[52,14,16], t:0.35, ph:'The right leg swings through low', hipZ:87, hipYaw:0, shYaw:0,
       sh:P(6,0,138), L:P(12,-2,0,-1), R:P(8,9,10,0,NEUTRAL), skate:'L', edge:null, dir:'F'},
      {arm:[48,18,10], t:0.37, ph:'The left heel lifting, the blade rolling up onto its toe pick', hipZ:89, hipYaw:0, shYaw:0,
       sh:P(4,0,141), L:{...PIN(10,-2,0,22), dir:'F'}, R:P(22,9,22,0,NEUTRAL), skate:null},
      {arm:[44,22,4], t:0.40, ph:'Springing forward off the left toe pick', hipZ:96, hipYaw:0, shYaw:0,
       sh:P(2,0,149), L:{...PIN(0.1,-2,0,24), dir:'F'}, R:P(36,8,36,0,NEUTRAL), skate:null},
      {arm:[40,22,6], t:0.44, ph:'In the air, the right leg reaching forward', hipZ:108, hipYaw:0, shYaw:0,
       sh:P(2,0,160), L:P(-28,-4,26,0,NEUTRAL), R:P(30,8,28,0,NEUTRAL), skate:null},
      {arm:[46,18,10], t:0.48, ph:'Coming down onto the right toe', hipZ:100, hipYaw:0, shYaw:0,
       sh:P(4,0,152), L:P(-30,-4,22,0,NEUTRAL), R:P(20,8,8,0,NEUTRAL), skate:null},
      {arm:[52,14,16], t:0.51, ph:'The right toe pick lands', hipZ:86, hipYaw:0, shYaw:0,
       sh:P(6,0,142), L:P(-28,-4,18,0,NEUTRAL), R:{...PIN(6,8,0,30), dir:'F'}, skate:null},
      {arm:[54,12,18], t:0.55, ph:'Over the pick, the left foot coming through', hipZ:83, hipYaw:0, shYaw:0,
       sh:P(6,0,140), L:P(12,-3,14,0,NEUTRAL), R:{...PIN(-7.2,8,0,42), dir:'F'}, skate:null},
      {arm:[56,10,20], t:0.59, ph:'Stepping onto the left, gliding again', hipZ:85, hipYaw:0, shYaw:0,
       sh:P(6,0,140), L:P(16,-2,0,-1), R:{...PIN(-20.4,8,0,43), dir:'F'}, skate:'L', edge:null, dir:'F'},
      {arm:[58,8,20], t:0.65, ph:'The pick out, the right foot lifting behind', hipZ:90, hipYaw:0, shYaw:0,
       sh:P(4,0,142), L:P(6,-2,0,-0.5), R:P(-24,9,12,0,NEUTRAL), skate:'L', edge:null, dir:'F'},
      {t:0.82, ph:'Gliding forward on the left', hipZ:94, hipYaw:0, shYaw:0,
       sh:P(2,0,146), L:P(0,-2,0,-0.5), R:P(-34,9,18,0,NEUTRAL), skate:'L', edge:null, dir:'F'},
      {t:1.00, ph:'Held: the glide on the take-off foot', hipZ:94, hipYaw:0, shYaw:0,
       sh:P(2,0,146), L:P(0,-2,0,-0.5), R:P(-34,9,18,0,NEUTRAL), skate:'L', edge:null, dir:'F'},
    ]},

  /* SCOOTER PUSHES — 03/10/2026, Session 26. One foot glides while the other pushes,
     three times, which is Learn to Skate USA's count. pushOff held one push at its
     widest; this is that push made, released and made again: the right blade comes down
     beside the gliding foot already turned out, drives out and back, lifts, and returns.
     Arriving on a turned blade and leaving one are both things the rig already does,
     because a foot's yaw interpolates toward the key it is arriving at.

     The glide is a gentle forward outside edge rather than a straight flat, for
     pushOff's reason: on two flat blades the pushing foot would count toward the flat's
     centroid and carry it far from under the hip, which lean.mjs rightly refuses. On an
     edge the pushing blade's edge is derived, inside, as a push is.

     WHAT IT DOES NOT DRAW is the change of feet the element ends with. That hands the
     reference blade from one foot to the other on the ice, which the rig cannot do yet.
     Verified against a coach: NO. */
  scooterPushes: {
    name:'Scooter pushes',
    note:'LFO glide · the right blade pushing three times, lifting and coming back between pushes',
    path:[{kind:'arc', foot:'L', edge:'O', dir:'F', sweep:50}],
    radius:500, duration:4.8,
    keys:[
      {t:0.0, ph:'Gliding on the left foot, the right foot beside it', hipZ:94, hipYaw:0, shYaw:-4,
       sh:P(-2,0,146), L:P(2,6,0,-0.5), R:P(0,16,8,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      {t:0.08, ph:'The right blade down beside it, turned out', hipZ:94, hipYaw:0, shYaw:-4,
       sh:P(-2,0,146), L:P(2,6,0,-0.5), R:PUSH(-2,20,0,-35), skate:'L', edge:'O', dir:'F'},
      {t:0.2, ph:'Pushing: the blade driving out and back', hipZ:94, hipYaw:0, shYaw:-4,
       sh:P(-2,0,146), L:P(2,6,0,-0.5), R:PUSH(-14,34,0,-35), skate:'L', edge:'O', dir:'F'},
      {t:0.27, ph:'The foot lifting off the ice', hipZ:94, hipYaw:0, shYaw:-4,
       sh:P(-2,0,146), L:P(2,6,0,-0.5), R:P(-16,32,8,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      {t:0.3333, ph:'Gliding on the left foot, the right foot beside it', hipZ:94, hipYaw:0, shYaw:-4,
       sh:P(-2,0,146), L:P(2,6,0,-0.5), R:P(0,16,8,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      {t:0.4133, ph:'The right blade down beside it, turned out', hipZ:94, hipYaw:0, shYaw:-4,
       sh:P(-2,0,146), L:P(2,6,0,-0.5), R:PUSH(-2,20,0,-35), skate:'L', edge:'O', dir:'F'},
      {t:0.5333, ph:'Pushing: the blade driving out and back', hipZ:94, hipYaw:0, shYaw:-4,
       sh:P(-2,0,146), L:P(2,6,0,-0.5), R:PUSH(-14,34,0,-35), skate:'L', edge:'O', dir:'F'},
      {t:0.6033, ph:'The foot lifting off the ice', hipZ:94, hipYaw:0, shYaw:-4,
       sh:P(-2,0,146), L:P(2,6,0,-0.5), R:P(-16,32,8,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      {t:0.6667, ph:'Gliding on the left foot, the right foot beside it', hipZ:94, hipYaw:0, shYaw:-4,
       sh:P(-2,0,146), L:P(2,6,0,-0.5), R:P(0,16,8,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      {t:0.7467, ph:'The right blade down beside it, turned out', hipZ:94, hipYaw:0, shYaw:-4,
       sh:P(-2,0,146), L:P(2,6,0,-0.5), R:PUSH(-2,20,0,-35), skate:'L', edge:'O', dir:'F'},
      {t:0.8667, ph:'Pushing: the blade driving out and back', hipZ:94, hipYaw:0, shYaw:-4,
       sh:P(-2,0,146), L:P(2,6,0,-0.5), R:PUSH(-14,34,0,-35), skate:'L', edge:'O', dir:'F'},
      {t:0.9367, ph:'The foot lifting off the ice', hipZ:94, hipYaw:0, shYaw:-4,
       sh:P(-2,0,146), L:P(2,6,0,-0.5), R:P(-16,32,8,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
      {t:1, ph:'Back beside the gliding foot', hipZ:94, hipYaw:0, shYaw:-4,
       sh:P(-2,0,146), L:P(2,6,0,-0.5), R:P(0,16,8,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
    ]},

};

/* ONE ASYMMETRIC POSE, authored deliberately — 29/08/2026, Martyn's call.

   A spiral is held against a checked shoulder line, and the arms are what hold
   it: the left comes across the body and the right reaches back. From behind,
   the left forearm crosses the chest while the right upper arm passes behind it
   — two segments of two different arms, on two sides of the torso, in one frame.
   That is the case a fixed L,R draw order cannot state, and the spiral is where
   it shows: its rear view already has limbs overlapping in 73 frames of 81.

   It shares the spiral's legs rather than restating them — same path, same keys,
   different hands — so the two cannot drift apart. verified: false, like every
   pose in this file. What it demonstrates is that the renderer can be honest
   about such a pose, not that these particular numbers are right. */
const sameLegs = m => ({ ...m, keys: m.keys.map(k => {
  const o = { ...k };
  for (const f of ['sh','L','R','LH','RH']) if (o[f]) o[f] = { ...o[f] };
  return o;
}) });

/* HALF-SWIZZLE PUMPS — 04/10/2026, Session 32. On a circle the inside foot glides and
   holds the curve while the outside foot makes half a swizzle, out and back, over and
   over (Ice Skating Australia six to eight; Learn to Skate USA four to six). The
   pushing blade never leaves the ice: it is set down beside the gliding foot turned
   out, presses out and back on its inside edge, turns its toe in at the widest point
   and draws back in. Four pumps here.

   WHAT drawn.mjs SAID AGAINST IT WAS STALE: "the pushing blade is angled across the
   circle" is a yaw, and the yaw went in on 19/09/2026 (PUSH). What it does not draw yet
   is the pushing blade's own line on the ice, the lemon-shaped scallops outside the
   circle; the tracing is the gliding blade's. That is the second tracing, specified in
   docs/model.md and built after this.

   The gliding blade is the reference, as scooterPushes's is, and for its reason: on
   an edge, the pushing blade's edge is derived (inside), which is what a push is.

   Verified against a coach: NO. */
const HZ = 93;
const pumpKeys = (dir) => {
  const B = dir === 'B', N = 4, out = [];
  /* Facing backwards the skater's right is -n, and a heel-first push turns the blade
     the other way about the vertical. The push still drives the blade away from the
     circle and against the travel, which is behind the body going forwards and in
     front of it going backwards, so the foot positions are not a mirror of each other
     in the body's frame: knees bend toward where the skater faces. */
  const side = B ? -1 : 1, yawOut = B ? 20 : -30, yawIn = B ? -18 : 18;
  const T = B ? [-6, -14, -12, -8] : [0, -8, -2, 6];
  const base = { hipZ: HZ, hipYaw: B ? 180 : 0, shYaw: B ? 184 : -4, sh: P(B ? -6 : 6, 0, HZ + 51),
                 skate: 'L', edge: 'O', dir };
  const L = P(B ? -2 : 2, side * 6, 0, -0.5);
  const beside = R => ({ ...base, L, R });
  const at = (c, i) => (i + c) / N;
  for (let i = 0; i < N; i++) {
    out.push({ ...beside(PUSH(T[0], side * 18, 0, yawOut)), t: at(0, i), arm: [56, 10, 20],
      ph: B ? (i ? 'Back beside the gliding foot, the toe turned in again' : 'The right blade beside the gliding foot, the toe turned in')
        : i ? 'Back beside the gliding foot, turned out again' : 'The right blade beside the gliding foot, turned out' });
    out.push({ ...beside(PUSH(T[1], side * 34, 0, yawOut)), t: at(0.45, i), arm: [56, 10, 20],
      ph: 'Pressing out on the inside edge, against the travel' });
    out.push({ ...beside(PUSH(T[2], side * 34, 0, B ? -4 : 4)), t: at(0.6, i), arm: [56, 10, 20],
      ph: B ? 'At the widest, the heel turning in' : 'At the widest, the toe turning in' });
    out.push({ ...beside(PUSH(T[3], side * 20, 0, yawIn)), t: at(0.85, i), arm: [56, 10, 20],
      ph: 'Drawing back in toward the gliding foot' });
  }
  out.push({ ...beside(PUSH(T[0], side * 18, 0, yawOut)), t: 1, arm: [56, 10, 20], ph: 'Held: beside the gliding foot' });
  return out;
};
MOVES.halfSwizzlePumps = {
  name:'Half-swizzle pumps',
  note:'LFO glide on the circle · the right blade pressing out and drawing in, four times, never leaving the ice',
  path:[{kind:'arc', foot:'L', edge:'O', dir:'F', sweep:110}],
  radius:300, duration:6.0, keys: pumpKeys('F'),
};
MOVES.halfSwizzlePumpsBack = {
  name:'Backward half-swizzle pumps',
  note:'LBO glide on the circle · the right blade pressing out and drawing in, four times, travelling backwards',
  path:[{kind:'arc', foot:'L', edge:'O', dir:'B', sweep:100}],
  radius:300, duration:6.4, keys: pumpKeys('B'),
};

/* THE SWIZZLES — 04/10/2026, Session 33. Both blades stay on the ice and draw a lemon:
   heels together and toes out, the feet pressed apart on their inside edges, the toes
   turned in at the widest and the feet drawn back until they meet (Ice Skating
   Australia; Learn to Skate USA Basic 1 forwards and Basic 2 backwards, six to eight in
   a row). Backwards it is toes together and heels apart, the same lemon the other way
   along. Four here.

   EACH BLADE RUNS ITS OWN HALF OF THE LEMON, curving the other way from its partner:
   LFI and RFI together, which secondFoot was written to refuse because two blades on
   one circle cannot be on two inside edges. So the right blade has its own path
   (`tracks`, rig-math.js, *a second blade on its own circle*), the mirror of the
   left's, and its edge comes out of its own segment.

   THE POINTED ENDS ARE PIVOTS. Where the feet meet, the toes come round from in to out
   (backwards, the heels do) with the feet together, and a blade that turns without
   travelling is flat and turning where it stands: a `pivot` segment, which draws the
   lemon's point. The skater does not stop there: the body carries on over the feet,
   so for that ninth of each swizzle the feet run back under the hip, as marching's
   standing blade does.

   Every key is computed from one construction below, so the keys, the reference path
   and the right blade's track are three readings of one lemon. The body faces down the
   line throughout, so hipYaw is the left blade's heading read back: the feet turn out
   and in under a pelvis that does not.

   Verified against a coach: partly, 04/10/2026, Session 34. Public teaching pages agree
   on the shape: heels together to start, the feet pressed out on inside edges, the toes
   brought in until they meet, and a warning against opening so wide the feet run away.
   None gives a number. About a metre long per lemon sits inside a coach's practice square
   of about a metre and inside Australia's "a metre or more" for three to five at the first
   level; 37 cm between the blades at the widest is under shoulder width. The size and how
   fast the toes come round stay choices, and nothing found contradicts them. */
const swizzleMove = (dir) => {
  const s = dir === 'F' ? 1 : -1, B = dir === 'B';
  const A = 30, Rr = 100, G = 5, NSW = 4, ARC = 8, PIV = 1;
  const a = A * Math.PI / 180, c = 2 * Rr * Math.sin(a);
  const units = NSW * ARC + (NSW - 1) * PIV, HZ = B ? 93 : 92;
  const sweep = 2 * A;
  const path = [], track = [];
  for (let j = 0; j < NSW; j++) {
    path.push({kind:'arc', foot:'L', edge:'I', dir, sweep, span:ARC});
    track.push({kind:'arc', foot:'R', edge:'I', dir, sweep, span:ARC});
    if (j < NSW - 1) {
      path.push({kind:'pivot', foot:'L', dir, sweep: s * sweep, span:PIV});
      track.push({kind:'pivot', foot:'R', dir, sweep: -s * sweep, span:PIV});
    }
  }
  /* The left blade in the world at clock unit u: x along the line of travel, y to the
     right of it, th its heading (clockwise +, as buildPath has it). */
  const footAt = u => {
    const j = Math.min(NSW - 1, Math.floor(u / (ARC + PIV)));
    const r = u - j * (ARC + PIV), x0 = j * c;
    if (r >= ARC) { const v = (r - ARC) / PIV;
      return { x: x0 + c, y: -s * G, th: s * a - s * 2 * a * v * v * (3 - 2 * v), piv: true }; }
    const th = -s * a + s * 2 * a * (r / ARC);
    return { x: x0 + Rr * (Math.sin(s * th) - Math.sin(-a)),
             y: -s * G - s * Rr * (Math.cos(th) - Math.cos(a)), th, piv: false };
  };
  /* One lemon per swizzle; the hip 4 cm back toward the heels from centred over the feet,
     which puts the mass over the middle of the blades (npm run balance). */
  const speed = c / (ARC + PIV), lead = c / 2 - speed * ARC / 2 - s * 4;
  const keys = [];
  for (let u = 0; u <= units + 1e-9; u++) {
    const f = footAt(u), hx = speed * u + lead;
    const dx = f.x - hx, T = [Math.cos(f.th), Math.sin(f.th)], N = [-Math.sin(f.th), Math.cos(f.th)];
    const at = (x, y) => ({ t: +(x * T[0] + y * T[1]).toFixed(2), n: +(x * N[0] + y * N[1]).toFixed(2) });
    const l = at(dx, f.y), r = at(dx, -f.y), deg = f.th * 180 / Math.PI;
    const last = u >= units;
    const ph = u === 0 ? (B ? 'Toes together, heels apart, both blades on the ice' : 'Heels together, toes out, both blades on the ice')
      : last ? 'Held: the feet together at the end of the swizzle'
      : f.piv ? (B ? 'The feet together, the heels coming round to open again' : 'The feet together, the toes coming round to open again')
      : (u % (ARC + PIV)) < ARC / 2 ? (B ? 'Pressing the heels apart on the inside edges' : 'Pressing the feet apart on the inside edges')
      : (B ? 'Past the widest, drawing the heels back together' : 'Past the widest, the toes turning in and the feet drawing together');
    keys.push({ t: +(u / units).toFixed(6), ph, arm: [56, 10, 20],
      hipZ: HZ, hipYaw: +((B ? 180 : 0) + deg).toFixed(2), shYaw: +((B ? 180 : 0) + deg).toFixed(2),
      sh: P(s * 4, 0, HZ + 52),
      L: P(l.t, l.n, 0, -0.5), R: PUSH(r.t, r.n, 0, +(2 * deg).toFixed(2), -0.5),
      skate: 'L', edge: f.piv && !last ? null : 'I', dir });
  }
  return { path, radius: Rr, frames: units * 15, keys, heading: s * A,
           tracks: [{ foot: 'R', from: 0, to: 1, path: track, radius: Rr }] };
};
MOVES.swizzle = {
  name: 'Swizzle',
  note: 'both blades on the ice, pressed apart on their inside edges and drawn back together, four times',
  duration: 4.8, ...swizzleMove('F'),
};
MOVES.swizzleBack = {
  name: 'Backward swizzle',
  note: 'both blades on the ice travelling backwards, the heels pressed apart and drawn back together, four times',
  duration: 5.2, ...swizzleMove('B'),
};

/* BACKWARD WIGGLES — 04/10/2026, Session 33. Both blades on the ice, travelling backwards
   in a zigzag, the feet swinging from side to side under the skater while the upper body
   twists against them and the head and arms stay where they are (Ice Skating Australia:
   about a metre in six; New Zealand's KiwiSkate: the skater's height in four zigzags).

   drawn.mjs EXCUSED IT AS A SWIZZLE, "both blades zigzag on their own lines, curving
   opposite ways". The guide's own page says otherwise, and so do all three programmes'
   words: the feet swing to the same side together, which is the backward slalom's two
   blades on one curve, made small and quick, with the twist added. So it needs no track:
   the second blade shares the reference's circle and secondFoot derives its edge, as on
   the slalom. The edges change through a flat where the lean comes back under half the
   stance, keyed as the slaloms are.

   THE TWIST is the shoulders held square to the line of travel while the path, and the
   hips and feet with it, swing about 20° either way. hipYaw follows the path; shYaw is
   the path's own heading read back (buildPath, at each key's time), so the shoulders do
   not turn in the world.

   Verified against a coach: the feet, 04/10/2026, Session 34. A coach's public lesson
   spells it out: the feet parallel and hip-width apart, the skater turning side to side
   from the hips with the arms working against them, the backward version of forward
   wiggles. So the feet do curve together, as drawn. The coach has the arms moving against
   the hips where Australia keeps the head and arms in place; the shoulders held still in
   the world while the hips swing is both at once, and is kept. */
const wigglesMove = () => {
  const R = 35, path = [{kind:'arc', foot:'L', edge:'O', dir:'B', sweep:20, span:1}];
  for (let i = 0; i < 5; i++)
    path.push({kind:'arc', foot:'L', edge: i % 2 ? 'O' : 'I', dir:'B', sweep:40, span:2});
  path.push({kind:'arc', foot:'L', edge:'I', dir:'B', sweep:20, span:1});
  const units = 12, shape = buildPath({ path, radius: R });
  const mean = shape.reduce((a, p) => a + p.th, 0) / shape.length;
  const dev = t => (shape[Math.round(t * (shape.length - 1))].th - mean) * 180 / Math.PI;
  const HZ = 94;
  /* The slalom's stance, from slalomBack, set 3 cm further toward the heels so that the
     mass is over the middle of the blades (npm run balance read 4 cm toward the toes): on the O lobes both feet to the skater's right
     of the track's centre, on the I lobes to the left, 12 cm apart. */
  const feet = { O: [P(0,-4,0,-0.5), ON(-6,-16,0,-0.5)], I: [P(0,16,0,-0.5), ON(-6,4,0,-0.5)],
                 toI: [P(0,0,0,-0.5), ON(-6,-12,0,-0.5)], inI: [P(0,12.3,0,-0.5), ON(-6,0.3,0,-0.5)],
                 toO: [P(0,12,0,-0.5), ON(-6,0,0,-0.5)], inO: [P(0,-0.3,0,-0.5), ON(-6,-12.3,0,-0.5)] };
  const key = (u, f, edge, ph) => { const t = +(u / units).toFixed(5);
    return { t, ph, hipZ: HZ, hipYaw: 180, shYaw: +(180 + dev(t)).toFixed(2), arm: [70, 10, 10],
             sh: P(-3, 0, HZ + 52), L: f[0], R: f[1], skate: 'L', edge, dir: 'B' }; };
  const keys = [key(0, feet.O, 'O', 'Feet together, swinging to one side, travelling backwards')];
  let u = 0.5, edge = 'O';
  keys.push(key(u, feet.O, 'O', 'The heels swung out, the shoulders still'));
  for (let b = 1; b <= 11; b += 2) {
    const next = edge === 'O' ? 'I' : 'O';
    keys.push(key(b - 0.3, edge === 'O' ? feet.toI : feet.toO, null, 'Coming upright, both blades flat, the feet swinging across'));
    keys.push(key(b + 0.6, edge === 'O' ? feet.inI : feet.inO, next, 'The feet swung to the other side, the hips twisting under the shoulders'));
    if (b < 11) keys.push(key(b + 1, next === 'I' ? feet.I : feet.O, next, 'The wiggle at its widest'));
    edge = next;
  }
  keys.push(key(12, feet[edge], edge, 'Running out, feet together'));
  return { path, radius: R, keys };
};
MOVES.backwardWiggles = {
  name: 'Backward wiggles',
  note: 'both blades on the ice, travelling backwards, the feet swinging side to side together under still shoulders',
  duration: 4.4, ...wigglesMove(),
};

/* POWER CHANGE OF EDGE PULLS — 04/10/2026, Session 33. One foot down the rink, inside
   edge to outside and back, each change of edge a pull: the knee bends into the curve and
   drives through the change (U.S. Figure Skating Pre-Bronze, focus power). Forwards on the
   left foot, six lobes; the second length (backwards, after a change of feet) is the same
   movement the other way round and is not drawn.

   It is the two-foot change of edge on one foot, and keyed as the slaloms are: the edge
   letter goes to null where the lean brings the blade back under the hip, and the next
   edge picks up on the other side. On one foot there is no stance to straddle, so the
   flat is the hip over the blade (lean.mjs's flat route, within BOOT_HALF_W), and on an
   edge the blade is out from under the hip on the outside of the lobe, 7 cm here.

   Verified against a coach: NO. */
/* `lobes` full lobes between the two half lobes (4 on the page: six lobes in all). Power
   pulls (18/12/2026) take 2: BI, BO, BI and the change onto BO, ending on a key.

   `swing` is for the backward ones (22/12/2026, off a coach's video of backward power pulls,
   The SKATE Club): the free leg works with the edge, out to the side on the inside edge and
   drawn across behind the skating leg on the outside, with the shoulders turning against it.
   The free leg had been held still through every pull. One video, one skater. */
const pullsMove = (lobes = 4, swing = false) => {
  const path = [{kind:'arc', foot:'L', edge:'I', dir:'F', sweep:30, span:1}];
  for (let i = 0; i < lobes; i++) path.push({kind:'arc', foot:'L', edge: i % 2 ? 'I' : 'O', dir:'F', sweep:60, span:2});
  path.push({kind:'arc', foot:'L', edge: lobes % 2 ? 'I' : 'O', dir:'F', sweep:30, span:1});
  const units = 2 * lobes + 2, side = { I: -7, O: 7 };
  const FREE = { I: P(-6, 42, 24, 0, NEUTRAL), O: P(-26, -4, 24, 0, NEUTRAL), flat: P(-20, 20, 20, 0, NEUTRAL) };
  const free = edge => swing ? FREE[edge ?? 'flat'] : P(-6, 9, 20, 0, NEUTRAL);
  const wind = swing ? 16 : 6;
  const key = (u, edge, n, hipZ, ph) => ({ t: +(u / units).toFixed(5), ph, hipZ, hipYaw: 0, shYaw: edge === 'O' ? wind : edge === 'I' ? -wind : 0,
    arm: [62, 8, 16], sh: P(2, 0, hipZ + 53), L: P(4.5, n, 0, -0.5), R: free(edge), skate: 'L', edge, dir: 'F' });
  const keys = [key(0, 'I', side.I, 90, 'Pressing into the inside edge, the knee bent')];
  let edge = 'I';
  keys.push(key(0.5, 'I', side.I, 89, 'The inside edge at its deepest'));
  for (let b = 1; b <= units - 1; b += 2) {
    const next = edge === 'I' ? 'O' : 'I';
    keys.push(key(b - 0.3, null, 0, 94, 'Rising through the change, the blade flat under the hip'));
    keys.push(key(b + 0.4, next, side[next], 92, next === 'O' ? 'Driving onto the outside edge' : 'Driving onto the inside edge'));
    if (b < units - 1) keys.push(key(b + 1, next, side[next], 89, 'Knee bent into the curve, the pull'));
    edge = next;
  }
  keys.push(key(units, edge, side[edge], 91, 'Running out on the edge'));
  return { path, radius: 260, keys };
};
MOVES.powerCoePulls = {
  name: 'Power change of edge pulls',
  note: 'LFI and LFO alternating down a straight, each change a pull from the knee · forwards, one foot',
  duration: 6.0, ...pullsMove(),
};

/* THE HALF JUMPS — 04/10/2026, Session 33: the half flip and the tap toe jump. Both, in
   Ice Skating Australia's words, take off from a back edge with the other foot's toe pick,
   turn half way in the air, land on the toe of the foot that did NOT pick and then put the
   picking foot down going forwards. One construction draws both; they differ in the edge
   they leave from and in which way the turn goes relative to the pick, and for a skater
   who turns anticlockwise both of those come out of which foot picks:

     half flip      from LBI, right pick, turning away from it   (lands left toe, steps RFI)
     tap toe jump   from RBO, left pick, turning toward it       (lands right toe, pushes LFO)

   Both turns are anticlockwise, so the same hip numbers serve both. The tap toe jump's edge
   is left to the skater in Australia's text; the back outside edge is this guide's choice,
   the one the toe loop leaves from. The half flip's three turn after the step is its own
   page and is not drawn here, nor is the tap toe jump's run of steps after the push.

   THE TAKE-OFF PICK is the toe loop's: pinned, reaching back as far as the leg goes, toe
   back toward the skater. THE LANDING PICK is the bunny hop's: pinned, pointing along the
   travel (dir F, the skater now facing forwards), the hip passing over it. Each pinned
   run's later keys are read back off the pin (pinnedAt) rather than written by hand, so
   they say where the foot is and continuity.mjs holds them to it.

   Verified against a coach: NO. */
/* `air` (22/12/2026) replaces the two keys in the air: given F it returns [t, ph, hipZ, hipYaw,
   shYaw, sh, skating foot, other foot, arm] rows. `lands: 'pick'` lands on the foot that
   picked and steps onto the one that glided (the ballet jump, the falling leaf). `edgeOff`
   takes off from the edge with no pick set (the falling leaf). */
const halfJump = ({ name, note, skate, edge, stepEdge, air: airKeys, lands = 'skate', edgeOff, land = {} }) => {
  const pick = skate === 'L' ? 'R' : 'L', same = lands === 'pick';
  const lander = same ? pick : skate, stepper = same ? skate : pick;
  const word = w => w === 'L' ? 'left' : 'right';
  const path = [{kind:'arc', foot:skate, edge, dir:'B', sweep:50, span:0.40},
                {kind:'line', len:70, span:0.22},
                {kind:'arc', foot:stepper, edge:stepEdge, dir:'F', sweep:40, span:0.38}];
  const F = (t, n, z) => P(t, n, z, 0, NEUTRAL);
  const k = (t, ph, hipZ, hipYaw, shYaw, sh, feet, ref, arm) =>
    ({ t, ph, hipZ, hipYaw, shYaw, sh, arm, [skate]: feet[0], [pick]: feet[1], ...ref });
  const onT = { skate, edge, dir:'B' }, air = { skate:null }, onS = { skate:stepper, edge:stepEdge, dir:'F' };
  /* The landing rows are written lander first. */
  const down = (x, y) => same ? [y, x] : [x, y];
  const draft = { name, note, path, radius:150, duration:3.6, keys:[
    k(0.00, `Gliding on the back ${edge === 'I' ? 'inside' : 'outside'} edge`, 94, 180, 176, P(-2,0,146),
      [P(-1,14,0,-0.5), F(30,6,18)], onT, [60,6,18]),
    k(0.18, 'Skating knee bends, the free leg reaching back', 88, 180, 180, P(-16,0,134),
      [P(-5,15,0,-1), F(48,6,12)], onT, [58,10,20]),
    ...(edgeOff ? edgeOff(k, onT, F) : [
    k(0.27, 'The toe pick goes in behind', 89, 180, 186, P(-16,0,136),
      [P(-5,15,0,-0.5), {...PIN(48,6,0,48), yaw:20}], onT, [54,12,19]),
    k(0.36, 'Vaulting off the pick, the turn starting', 96, 214, 240, P(-2,0,150),
      [P(-4,10,2,3), {...PIN(0,0,0,33), yaw:30}], onT, [40,20,8])]),
    ...(airKeys ? airKeys(F).map(([t, ph, hz, hy, sy, sh, x, y, arm]) => k(t, ph, hz, hy, sy, sh, [x, y], air, arm)) : [
    k(0.40, 'In the air, turning half way', 112, 260, 290, P(0,0,166),
      [F(0,6,26), F(4,4,28)], air, [32,16,10]),
    k(0.48, 'Coming down, facing forwards', 104, 340, 352, P(0,0,156),
      [F(6,8,10), F(-2,0,24)], air, [44,16,14])]),
    k(0.53, `The ${word(lander)} toe pick lands${same ? '' : ' first'}`, 88, 360, 360, P(4,0,142),
      down({...PIN(6,8,0,29), dir:'F'}, land.behind ? F(...land.behind) : F(-6,0,18)), air, [52,14,16]),
    k(0.58, `Over the pick, the ${word(stepper)} foot coming down`, 85, 360, 360, P(4,0,140),
      down({...PIN(0,0,0,42), dir:'F'}, F(6,10,8)), air, [54,12,18]),
    k(0.62, `Onto the ${word(stepper)} blade going forwards`, 91, 360, 360, P(4,0,142),
      down({...PIN(0,0,0,42), dir:'F'}, P(2,14,0,-1)), onS, [56,10,20]),
    k(0.70, 'The pick out, the free foot lifting behind', 90, 360, 360, P(2,0,142),
      down(F(-30,8,14), P(2,14,0,-0.5)), onS, [58,8,20]),
    k(1.00, `Gliding on the forward ${stepEdge === 'I' ? 'inside' : 'outside'} edge, the free leg stretched behind`, 93, 360, 360, P(6,0,145),
      down(F(-66,12,28), P(0,14,0,-0.5)), onS, [60,8,20]),
  ]};
  /* The pinned runs' later keys read back off their pins. */
  const keys = draft.keys.map(x => ({ ...x }));
  /* The hands are filled in by the loop at the foot of this file, after this runs, and
     poseFree interpolates them; stand-ins here, since only the feet place the path. */
  const probe = { ...draft, keys: draft.keys.map(x => ({ ...x, LH: x.sh, RH: x.sh })) };
  for (const r of pinRuns(probe)) for (let i = r.keys[0] + 1; i <= r.keys[1]; i++) {
    const at = pinnedAt(r, keys[i].t);
    keys[i] = { ...keys[i], [r.foot]: { ...keys[i][r.foot], t: +at.t.toFixed(2), n: +at.n.toFixed(2) } };
  }
  return { ...draft, keys };
};
MOVES.halfFlip = halfJump({ name:'Half flip',
  note:'LBI · right toe pick · half turn away from it · left toe lands · step forwards onto RFI',
  skate:'L', edge:'I', stepEdge:'I' });
MOVES.tapToeJump = halfJump({ name:'Tap toe jump',
  note:'RBO · left toe pick · half turn toward it · right toe lands · push off onto LFO',
  skate:'R', edge:'O', stepEdge:'O' });

/* THE SIDE TOE HOP — 23/12/2026, off two coaches' videos: toe, toe, blade. From a standstill,
   facing across the way the skater will go: the right toe pick goes in out to the side, the
   skater springs sideways off it, the left toe comes in beside where it was and lands, and the
   right blade goes down gliding forwards, the body turned to face the travel. Drawn to the
   right; it goes either way. The travel is along +t throughout, so the skater stands at 90 to
   it to begin with. Verified against a coach: NO. */
{
  const F = (t, n, z, to) => ({ ...P(t, n, z, 0, NEUTRAL), ...(to ? { turnout: to } : {}) });
  const draft = { name: 'Side toe hop', radius: 200, duration: 3.4,
    note: 'standing · right toe pick out to the side · a hop sideways · left toe lands · right blade down, gliding',
    path: [{ kind: 'line', len: 3, span: 0.22 }, { kind: 'line', len: 74, span: 0.30 }, { kind: 'arc', foot: 'R', edge: 'I', dir: 'F', sweep: 34, span: 0.48 }],
    keys: [
      { t: 0, ph: 'Standing on both feet, facing across the way to go', hipZ: 95, hipYaw: 90, shYaw: 90, sh: P(0, 2, 147), arm: [60, 8, 14],
        L: { ...SKID(-7, 0, 0, 90, 'I') }, R: { ...SKID(7, 0, 0, 90, 'O') }, skate: 'L', edge: 'I', dir: 'F' },
      { t: 0.13, ph: 'The left knee bending, the right foot reaching out to the side', hipZ: 89, hipYaw: 90, shYaw: 88, sh: P(0, -3, 138), arm: [62, 8, 12],
        L: { ...SKID(-6, -7, 0, 90, 'I') }, R: F(33, -4, 9), skate: 'L', edge: 'I', dir: 'F' },
      { t: 0.22, ph: 'The right toe pick going in out to the side', hipZ: 89.5, hipYaw: 88, shYaw: 86, sh: P(4, -2, 140), arm: [62, 8, 10],
        L: { ...SKID(-10, -6, 0, 90, 'I') }, R: { ...PIN(31, 0, 0, 45), dir: 'F', yaw: 80 }, skate: 'L', edge: 'I', dir: 'F' },
      { t: 0.32, ph: 'The weight over the right toe, springing up off it', hipZ: 98, hipYaw: 82, shYaw: 78, sh: P(2, 0, 151), arm: [60, 8, 4],
        L: F(-24, -2, 12), R: { ...PIN(9, 0, 0, 30), dir: 'F', yaw: 70 }, skate: null },
      { t: 0.385, ph: 'In the air, the feet drawing together', hipZ: 110, hipYaw: 70, shYaw: 64, sh: P(0, 0, 163), arm: [58, 8, 0],
        L: F(-5, -2, 18), R: F(6, 4, 20), skate: null },
      { t: 0.44, ph: 'The left toe pick landing beside where the right one was', hipZ: 95, hipYaw: 50, shYaw: 44, sh: P(2, 0, 148), arm: [60, 8, 6],
        L: { ...PIN(0, -4, 0, 30), dir: 'F', yaw: 25 }, R: F(14, 6, 14), skate: null },
      { t: 0.52, ph: 'The right blade going down, gliding forwards', hipZ: 88, hipYaw: 20, shYaw: 16, sh: P(4, 0, 140), arm: [62, 8, 12],
        L: { ...PIN(-18, -4, 0, 42), dir: 'F', yaw: 10 }, R: P(6, 11, 0, -0.5), skate: 'R', edge: 'I', dir: 'F' },
      { t: 0.62, ph: 'The pick out, the left leg stretching behind', hipZ: 88, hipYaw: 4, shYaw: 6, sh: P(4, 0, 140), arm: [62, 8, 16],
        L: F(-44, -6, 16, 20), R: P(6, 13, 0, -0.5), skate: 'R', edge: 'I', dir: 'F' },
      { t: 1, ph: 'Gliding out on the right foot, the free leg behind', hipZ: 93, hipYaw: 0, shYaw: 4, sh: P(5, 0, 145), arm: [62, 6, 18],
        L: F(-66, -8, 28, 30), R: P(2, 13, 0, -0.5), skate: 'R', edge: 'I', dir: 'F' },
    ] };
  const keys = draft.keys.map(x => ({ ...x }));
  const probe = { ...draft, keys: draft.keys.map(x => ({ ...x, LH: x.sh, RH: x.sh })) };
  for (const q of pinRuns(probe)) for (let i = q.keys[0] + 1; i <= q.keys[1]; i++) {
    const at = pinnedAt(q, keys[i].t);
    keys[i] = { ...keys[i], [q.foot]: { ...keys[i][q.foot], t: +at.t.toFixed(2), n: +at.n.toFixed(2) } };
  }
  MOVES.sideToeHop = { ...draft, keys };
}
/* END SIDE TOE HOP */
/* THE LEAPS — 22/12/2026, Martyn: the small jumps missing from the guide. All five are half
   turns off a back edge and are the half jumps with a shape in the air, each off a coach's
   video (sources on the pages), turning anticlockwise:

     split jump      the half flip, the front leg kicked forward and the back leg kicked back
     stag jump       the same, the front knee pulled up with the foot tucked under
     ballet jump     RBO, left pick, up and down on the SAME toe, the right leg out to the side
     mazurka         RBO, left pick crossed behind, the legs crossed in the air, lands right toe
     falling leaf    RBO, no pick set (the loop's take-off), lands left toe

   Drawn for a learner, not a champion: the split opens to about 110 degrees and the falling
   leaf to about 80, both short of level; `fallingLeaf~split` is the larger one. The hips are
   square to the side at the top of the leap, so the legs lie along the travel. */
const LIFTED = [64, 4, -14];
const split = (front, back, top, zf, zb) => F => [
  [0.395, 'The front leg kicking through, the back leg following', top - 13, 244, 262, P(0, 0, top + 42), F(26, 6, 30), F(3, 3, 29), [54, 8, 4]],
  [0.44, 'Split in the air, both legs stretched', top, 316, 320, P(-2, 0, top + 54), F(front, 4, zf), F(-back, 0, zb), LIFTED],
  [0.49, 'The front leg coming down to land', top - 16, 346, 350, P(1, 0, top + 37), F(34, 8, 24), F(-50, -2, 38), [58, 10, 6]],
];
MOVES.splitJump = halfJump({ name: 'Split jump',
  note: 'LBI · right toe pick · half turn, the legs split · left toe lands · step forwards onto RFI',
  skate: 'L', edge: 'I', stepEdge: 'I', land: { behind: [-34, -2, 26] }, air: split(87, 85, 120, 71, 70) });
MOVES.stagJump = halfJump({ name: 'Stag jump',
  note: 'LBI · right toe pick · half turn, the front knee up and the back leg stretched · left toe lands · step onto RFI',
  skate: 'L', edge: 'I', stepEdge: 'I', land: { behind: [-34, -2, 26] }, air: F => [
    [0.395, 'The front knee pulling up, the back leg following', 107, 244, 262, P(0, 0, 162), F(16, 6, 40), F(3, 3, 29), [54, 8, 4]],
    [0.44, 'The front foot tucked under, the back leg stretched', 120, 326, 328, P(-2, 0, 174), F(20, 4, 84), F(-85, 0, 70), LIFTED],
    [0.49, 'The front foot coming down to land', 104, 348, 352, P(1, 0, 157), F(20, 8, 26), F(-50, -2, 38), [58, 10, 6]],
  ] });
MOVES.balletJump = halfJump({ name: 'Ballet jump',
  note: 'RBO · left toe pick · up and down on the same toe, the right leg out to the side · step forwards onto RFI',
  skate: 'R', edge: 'O', stepEdge: 'I', lands: 'pick', land: { behind: [-48, 0, 34] }, air: F => [
    [0.395, 'Springing up off the left toe, the right leg lifting to the side', 108, 236, 252, P(0, 0, 163), F(-34, 4, 34), F(6, 4, 16), [54, 8, 4]],
    [0.44, 'In the air, the right leg stretched out to the side', 116, 268, 276, P(4, 0, 170), F(-81, 2, 60), F(2, 4, 17), LIFTED],
    [0.49, 'Coming down on the same toe', 103, 318, 326, P(3, 0, 157), F(-68, 0, 50), F(6, 8, 10), [58, 10, 4]],
  ] });
MOVES.mazurka = halfJump({ name: 'Mazurka',
  note: 'RBO · left toe pick crossed behind · half turn, the legs crossed in the air · right toe lands · step forwards onto LFO',
  skate: 'R', edge: 'O', stepEdge: 'O', air: F => [
    [0.395, 'The right leg sliding through in front of the left', 106, 240, 256, P(0, 0, 161), F(8, 10, 22), F(0, 0, 24), [54, 8, 4]],
    [0.44, 'In the air, the legs crossed at the shins', 114, 276, 286, P(0, 0, 168), F(24, 12, 19), F(-25, -4, 20), LIFTED],
    [0.49, 'Coming down onto the right toe', 102, 330, 340, P(1, 0, 156), F(10, 9, 11), F(-14, -2, 24), [58, 10, 6]],
  ] });
{
  /* The loop's own way off the ice: the knee bends, the skater rises through the ball of the
     foot and the free leg swings open. */
  const off = (k, onT, F) => [
    k(0.29, 'Rising off the ball of the foot, the shoulders opening', 93, 198, 222, P(-4, 0, 146), [P(-6, 13, 0, 0.5), F(40, 8, 22)], onT, [56, 10, 14]),
    k(0.355, 'Leaving the edge, the free leg kicking open', 101, 216, 240, P(-2, 0, 155), [P(-3, 8, 2, 1.6), F(46, 6, 34)], onT, [54, 10, 6]),
  ];
  const leaf = (front, back, top, zf, zb) => F => split(front, back, top, zf, zb)(F).map(([t, ph, hz, hy, sy, sh, x, y, arm], i) =>
    [t, i === 1 ? 'In the air, both knees straight' : ph, hz, hy, sy, sh, y, i === 0 ? F(48, 6, 44) : x, arm]);
  const at = { skate: 'R', edge: 'O', stepEdge: 'I', lands: 'pick', land: { behind: [-34, -2, 26] }, edgeOff: off };
  MOVES.fallingLeaf = halfJump({ ...at, name: 'Falling leaf',
    note: 'RBO, no pick · half turn, the legs opening · left toe lands · step forwards onto RFI', air: leaf(68, 66, 113, 39, 39) });
  MOVES['fallingLeaf~split'] = halfJump({ ...at, name: 'Split falling leaf',
    note: 'RBO, no pick · half turn, the legs split · left toe lands · step forwards onto RFI', air: leaf(87, 85, 119, 70, 69) });
}
VARIANTS.fallingLeaf = { label: 'Size', list: [{ id: '', name: 'Small' }, { id: 'split', name: 'Split' }] };
/* END LEAPS */

/* MARCHING — 04/10/2026, Session 32. Walking on the ice, each foot lifted clear in turn
   (Ice Skating Australia: eight to ten steps, every foot lifted). Four steps here,
   left first.

   drawn.mjs SAID THE RIG DRAWS NO STEPPING, and since Session 30 that was stale: a free
   blade can be set down beside the gliding one and the reference handed over on the ice
   (pushOffT). What makes it a walk rather than a glide is that the standing blade runs
   BACKWARDS under the hip, from 10 cm ahead to 10 behind, while it glides only 6 cm
   along the ice. The path is that blade's tracing and the hip is hung off it by the
   blade's own offset (buildPath), so the hip covers 26 cm a step and the blade 6:
   which is what a beginner's march looks like, a short slide under each step.

   Flat blades and straight feet. A reference blade cannot be turned off its own line
   without skidding (turnout.mjs), so the march's small V of the toes is not drawn; the
   standing foot sits close under the hip, because a flat is a blade with the hip over
   it (lean.mjs). The knees lift high, as KiwiSkate teaches it.

   Verified against a coach: NO. */
const marchKeys = () => {
  const N = 4, out = [], G = 6;                    // G: cm the standing blade glides a step
  const nOf = { L: -4, R: 4 }, nFree = { L: -9, R: 9 };
  const pose = (S, extra) => ({ hipZ: 94, hipYaw: 0, shYaw: 0, sh: P(3, 0, 146),
                                skate: S, edge: null, dir: 'F', arm: [62, 8, 20], ...extra });
  for (let i = 0; i < N; i++) {
    const S = i % 2 ? 'R' : 'L', O = S === 'L' ? 'R' : 'L', b = i / N, p = 1 / N;
    const st = t => (S === 'L' ? { L: P(t, nOf.L, 0, -0.5) } : { R: P(t, nOf.R, 0, -0.5) });
    const f = q => ({ [O]: q });
    out.push({ ...pose(S, { ...st(10), ...f(ON(-10, nOf[O], 0, -0.5)) }), t: +b.toFixed(4),
      ph: i ? `The weight onto the ${S === 'L' ? 'left' : 'right'} foot` : 'Standing on both feet, the weight going onto the left' });
    out.push({ ...pose(S, { ...st(7), ...f(P(-12, nFree[O], 7, 0, NEUTRAL)) }), t: +(b + 0.14 * p).toFixed(4),
      ph: `The ${O === 'L' ? 'left' : 'right'} foot lifting clear` });
    out.push({ ...pose(S, { ...st(0), ...f(P(2, nFree[O], 24, 0, NEUTRAL)), hipZ: 95 }), t: +(b + 0.5 * p).toFixed(4),
      ph: 'The knee up, the foot passing under it' });
    out.push({ ...pose(S, { ...st(-7), ...f(P(10, nFree[O], 7, 0, NEUTRAL)) }), t: +(b + 0.84 * p).toFixed(4),
      ph: 'Reaching forward to step' });
    out.push({ ...pose(S, { ...st(-9.5), ...f(ON(10.5, nOf[O], 0, -0.5)) }), t: +(b + 0.96 * p).toFixed(4),
      ph: `The ${O === 'L' ? 'left' : 'right'} blade down ahead` });
  }
  out.push({ hipZ: 95, hipYaw: 0, shYaw: 0, sh: P(2, 0, 147), arm: [62, 8, 20], t: 1,
    L: ON(0, -7, 0, -0.5), R: P(0, 7, 0, -0.5), skate: 'R', edge: null, dir: 'F',
    ph: 'Both feet together, ready to glide' });
  return { keys: out, len: N * G };
};
{
  const m = marchKeys();
  MOVES.marching = {
    name:'Marching',
    note:'four steps on flat blades, each foot lifted clear, the standing blade sliding a little under each',
    path:[{kind:'line', len:m.len}],
    radius:300, duration:4.8, keys:m.keys,
  };
}

/* BACKWARD CROSSOVERS — 04/10/2026, Session 34. The commonest entrance in the sport (the
   Lutz, the loop, the Axel and waltz jump's step forward, the forward spins) and Learn to
   Skate USA's Basic 4, four to six in a row each way. Drawn clockwise, on the left back
   outside edge, for `lbo-crossover`; the right, anticlockwise, is its mirror.

   WHAT A CROSSOVER IS, from coaches' public teaching pages (base guidance only): the inside
   foot glides on its back outside edge and the outside foot on its back inside edge; the
   outside foot pushes out on its inside edge, then crosses IN FRONT of the inside foot and
   takes the weight on its inside edge; the inside foot, now behind and outside it, pushes
   out under the body on its outside edge (the under-push) and is lifted back round behind to
   the inside, where it takes the weight again. Knees bent throughout, the shoulders square to
   the circle and still, the head looking where the skater is going.

   ONE CIRCLE, BOTH BLADES. Every blade that is down is on the one circle, so the second
   blade's edge is derived (secondFoot) and comes out right without being written: the right
   foot down beside the left on a clockwise backward circle is RBI, the left beside the right
   is LBO. The reference hands over twice a crossover, onto the right as it crosses and back
   onto the left as it comes round (rig-math.js, the reference handover), and the path's
   segments carry the reference foot.

   THE HIP IS ALWAYS INSIDE BOTH BLADES THAT ARE DOWN (lean.mjs: a blade on an edge has the
   body leaning over that edge, into the circle), so a foot that comes down "inside" the other
   comes down between it and the hip, and the hip moves further in as it does.

   HIP-RELATIVE, the hip slides across between the feet at each handover: a blade on the ice
   cannot move along the ice sideways unless it is pushing, so the right foot's run from the
   inside back out to the outside after the left comes down is its push, and the left's run
   out after the right comes down is the under-push. Positions are the track's: +t is the
   direction of travel (behind a skater going backwards), +n the travel's right, which on a
   clockwise backward circle is toward its centre.

   Verified against a coach: NO. */
const crossoverMove = () => {
  const N = 3, CYC = 1.2, END = 0.8, HZ = 94, R = 400, SPEED = 260;      // cm/s round the circle
  const keys = [], path = [];
  /* THE UPPER BODY FACES THE CIRCLE, 23/12/2026, off coaches' videos of both crossovers: the outside
     hand in front and the inside hand behind, along the circle, held still. It was 8 degrees. */
  const base = { hipZ: HZ, hipYaw: 180, shYaw: 214, sh: P(-6, 0, HZ + 51), arm: [62, 8, 18], dir: 'B' };
  const total = N * CYC + END, T = u => +(u / total).toFixed(5);
  const deg = s => SPEED * s / R * 180 / Math.PI;
  const HAND = 0.64;                                                      // fraction of a crossover on the left
  for (let i = 0; i < N; i++) {
    const c = i * CYC, at = f => T(c + f * CYC);
    path.push({ kind: 'arc', foot: 'L', edge: 'O', dir: 'B', sweep: deg(HAND * CYC), span: HAND * CYC });
    path.push({ kind: 'arc', foot: 'R', edge: 'I', dir: 'B', sweep: deg((1 - HAND) * CYC), span: (1 - HAND) * CYC });
    const onL = { skate: 'L', edge: 'O' }, onR = { skate: 'R', edge: 'I' };
    /* A BLADE THAT HAS JUST GIVEN UP THE WEIGHT IS STILL ON ITS LINE (Session 35). The
       pushing foot was keyed turned out at the handover itself, so through the span before
       it, while it was still the reference, its yaw ran up to the push's: the gliding blade
       turning across its own tracing with the weight on it, 70 frames each way, up to 20°.
       turnout.mjs only read reference yaw on moves with a turn in them until the spins'
       crossover entrance put one there. The foot comes off the weight flat and turns out
       as it pushes, at the next key. */
    keys.push({ ...base, ...onL, t: at(0), ph: i ? 'The weight onto the left foot, the right outside it' : 'Gliding on the left back outside edge, the right foot beside it',
      L: P(0, -6, 0, -0.5), R: i ? ON(-6, -18, 0, -0.5) : PUSH(-6, -18, 0, 20) });
    keys.push({ ...base, ...onL, t: at(0.2), ph: 'The right foot pushing out on its inside edge',
      L: P(-1, -6, 0, -0.5), R: PUSH(-14, -34, 0, 20) });
    keys.push({ ...base, ...onL, t: at(0.3), ph: 'The right foot lifting at the end of the push',
      L: P(-2, -7, 0, -0.5), R: P(-16, -30, 10, 0, NEUTRAL) });
    keys.push({ ...base, ...onL, t: at(0.4), ph: 'Crossing in front of the left foot',
      L: P(-2, -8, 0, -0.5), R: P(-16, -6, 13, 0, NEUTRAL) });
    keys.push({ ...base, ...onL, t: at(0.5), ph: 'The right blade down inside, crossed in front',
      L: P(-2, -10, 0, -0.5), R: ON(-11, -2, 0, -0.5) });
    keys.push({ ...base, ...onR, t: at(HAND), ph: 'The weight onto the right back inside edge',
      L: ON(-1, -14, 0, -0.5), R: P(-9, -6, 0, -0.5) });
    keys.push({ ...base, ...onR, t: at(0.72), ph: 'The under-push: the left blade pressing out under the body',
      L: PUSH(5, -28, 0, 8), R: P(-7, -5, 0, -0.5) });
    keys.push({ ...base, ...onR, t: at(0.77), ph: 'The left foot lifting from the under-push',
      L: P(9, -24, 9, 0, NEUTRAL), R: P(-6, -6, 0, -0.5) });
    keys.push({ ...base, ...onR, t: at(0.82), ph: 'The left foot coming round behind to the inside',
      L: P(10, -4, 11, 0, NEUTRAL), R: P(-5, -9, 0, -0.5) });
    keys.push({ ...base, ...onR, t: at(0.87), ph: 'The left blade down inside the right',
      L: ON(4, -2, 0, -0.5), R: P(-4, -14, 0, -0.5) });
  }
  path.push({ kind: 'arc', foot: 'L', edge: 'O', dir: 'B', sweep: deg(END), span: END });
  keys.push({ ...base, skate: 'L', edge: 'O', t: T(N * CYC), ph: 'The weight onto the left foot, the right outside it',
    L: P(0, -6, 0, -0.5), R: ON(-6, -18, 0, -0.5) });
  keys.push({ ...base, skate: 'L', edge: 'O', t: 1, ph: 'Held: gliding on the left back outside edge',
    L: P(0, -6, 0, -0.5), R: ON(-6, -16, 0, -0.5) });
  return { path, radius: R, duration: total, keys };
};
MOVES.lboCrossover = { name: 'Backward crossovers, clockwise',
  note: 'left back outside edge inside, the right foot crossing in front onto its back inside edge, three times',
  ...crossoverMove() };
MOVES.rboCrossover = mirrorMove(MOVES.lboCrossover, 'Backward crossovers, anticlockwise',
  'right back outside edge inside, the left foot crossing in front onto its back inside edge, three times');

/* FORWARD CROSSOVERS — 18/12/2026, Martyn: "update the rig to draw the forward crossovers".
   The backward crossover above, faced the other way: every hip-relative position turned
   half a turn within the track (t and n both negated), the skater facing the travel, and
   the feet kept. That keeps what matters true by construction: the inside foot stays
   inside (the backward circle's centre is on the travel's right, LFO's on its left, and n
   flips with it), the crossing foot still crosses on the skater's front, and every push,
   under-push and handover lands where it did. So LFO inside, the right foot crossing in
   front onto RFI, the left pushing out from under it; the anticlockwise one mirrored. The
   shoulders keep their turn into the circle. Verified against a coach: NO. */
{
  const turn = f => f && typeof f === 'object' && 't' in f ? { ...f, t: -f.t, n: -f.n } : f;
  const B = MOVES.lboCrossover;
  MOVES.lfoCrossover = {
    ...B, name: 'Forward crossovers, anticlockwise',
    note: 'left forward outside edge inside, the right foot crossing in front onto its forward inside edge, three times',
    path: B.path.map(g => ({ ...g, dir: 'F' })),
    keys: B.keys.map(k => ({ ...k, dir: 'F', hipYaw: k.hipYaw - 180, shYaw: k.shYaw - 180,
      sh: turn(k.sh), L: turn(k.L), R: turn(k.R),
      ph: k.ph.replace(/back outside/g, 'forward outside').replace(/back inside/g, 'forward inside') })),
  };
  MOVES.rfoCrossover = mirrorMove(MOVES.lfoCrossover, 'Forward crossovers, clockwise',
    'right forward outside edge inside, the left foot crossing in front onto its forward inside edge, three times');
}

/* A STRAIGHT SKATING LEG IN THE CAMEL AND THE SPIRALS — 23/12/2026, off a coach's video of the
   camel, which asks for one, and the rulebook's words for the charlotte. The hip stood at 95, which
   bends that knee about 43 degrees. With the free leg up, the hip and everything above it go up
   to STRAIGHT_HIP: about 26 degrees, a soft knee. Everything built from these inherits it. */
const STRAIGHT_HIP = 98.5;
const straighten = M => {
  M.keys = M.keys.map(k => {
    const f = k.skate === 'L' ? 'R' : 'L', d = STRAIGHT_HIP - k.hipZ;
    if (!k.skate || !(k[f].z > 85) || d <= 0) return k;
    const up = q => q && { ...q, z: +(q.z + d).toFixed(2) };
    return { ...k, hipZ: STRAIGHT_HIP, sh: up(k.sh), ...(k.spine ? { spine: up(k.spine) } : {}),
      ...(k.LH ? { LH: up(k.LH) } : {}), ...(k.RH ? { RH: up(k.RH) } : {}), [f]: up(k[f]) };
  });
  return M;
};
for (const id of ['camelSpin', 'spiral']) straighten(MOVES[id]);
/* AND IN THE UPRIGHT SPINS, off videos of the combination, the layback and the Biellmann: once the
   spin is centred the skating leg is long. The hip was at 95 to 98, a knee bent up to 43 degrees. The
   first key is the entrance edge and keeps its bend, as does everything on the way to a sit. */
for (const id of ['uprightSpin', 'backSpin', 'changeFootSpin', 'combinationSpin'])
  MOVES[id].keys = MOVES[id].keys.map(k => {
    const d = STRAIGHT_HIP - k.hipZ;
    if (k.t < 1e-6 || k.hipZ < 95 || d <= 0) return k;
    const f = k.skate === 'L' ? 'R' : 'L', up = q => q && { ...q, z: +(q.z + d).toFixed(2) };
    return { ...k, hipZ: STRAIGHT_HIP, sh: up(k.sh), ...(k.LH ? { LH: up(k.LH) } : {}), ...(k.RH ? { RH: up(k.RH) } : {}),
      [f]: k[f].onIce ? k[f] : up(k[f]) };
  });
/* THE BACK INSIDE THREE'S FREE FOOT IN FRONT — 23/12/2026, off a coach's video of all four backward
   three turns: on the outside edge the free foot waits at the skating heel, on the inside edge it is
   held in front with the legs squeezed together, because a foot kept behind there gets put down.
   It was behind on both. */
{
  const M = MOVES.lbiThree;                              // the right one is its mirror, below
  const put = (k, t, n, z, ph) => ({ ...k, ...(ph ? { ph } : {}), R: { ...k.R, t, n, z } });
  M.keys = M.keys.flatMap((k, i) => i === 1 ? [put(k, -10, -2, 12, `${k.ph}, the free foot coming in front`)]
    : i === 2 ? [put(k, -9, -2, 15, 'Rising onto the turn, the free foot held in front, the legs together')]
    : i === 3 ? [put(k, 9, 24, 15), { ...put(k, -10, 27, 14, 'The free foot going back past the skating foot'), t: 0.63, hipZ: 92.5, L: P(1.2, 15, 0, -0.5),
        hipYaw: (k.hipYaw + M.keys[4].hipYaw) / 2, shYaw: (k.shYaw + M.keys[4].shYaw) / 2 }] : [k]);
}
/* THE SNOWPLOUGH'S FEET SLIDE OUT EVENLY WITH THE GROUND COVERED — 23/12/2026. Five keys eased
   between would push the blades out in five shoves and draw the scrape as ripples, so the
   authored keys are filled in every twentieth of the clock, the width read off the distance. */
{
  const M = MOVES.snowplough, K = M.keys, W0 = Math.abs(K[0].L.n), tan = Math.tan(PLOUGH_OUT * Math.PI / 180);
  const gone = t => { let c = 0, d = 0;
    for (const g of M.path) { const u = Math.min(1, Math.max(0, (t - c) / g.span)); d += u * g.len; c += g.span; } return d; };
  const at = t => {
    const i = Math.max(0, K.findLastIndex(k => k.t <= t + 1e-9)), a = K[i], b = K[Math.min(K.length - 1, i + 1)];
    const u = b.t > a.t ? (t - a.t) / (b.t - a.t) : 0, mix = (x, y) => +(x + (y - x) * u).toFixed(3);
    const o = { ...a, t, hipZ: mix(a.hipZ, b.hipZ), sh: { ...a.sh, t: mix(a.sh.t, b.sh.t), z: mix(a.sh.z, b.sh.z) } };
    for (const h of ['LH', 'RH']) if (a[h]) o[h] = { ...a[h], t: mix(a[h].t, b[h].t), n: mix(a[h].n, b[h].n), z: mix(a[h].z, b[h].z) };
    const w = +(W0 + gone(t) * tan).toFixed(2);
    for (const [f, s] of [['L', -1], ['R', 1]]) o[f] = { ...a[f], t: mix(a[f].t, b[f].t), n: s * w, yaw: mix(a[f].yaw, b[f].yaw) };
    return reframe(o, -PLOUGH_OUT);
  };
  const ts = [...new Set([...K.map(k => k.t), ...Array.from({ length: 16 }, (_, i) => +(i * 0.05).toFixed(2))])].sort((x, y) => x - y)
    .filter((t, i, l) => K.some(k => k.t === t) || !K.some(k => Math.abs(k.t - t) < 0.03));
  M.keys = ts.map(at);
  M.tracks = [{ foot: 'R', from: 0, to: 1, path: M.path, off: 2 * PLOUGH_OUT }];
}

/* THE PIVOT — 04/10/2026, Session 32. One toe pick set in the ice at the centre while the
   other foot goes round it on a forward inside edge, one and a quarter turns (Ice Skating
   Australia: one to two, no pumping, the anchored foot's heel pointing at the foot going
   round). The right pick is pinned at the centre of the left blade's circle, so its
   hip-relative position holds while the hip orbits it.

   A COMPASS, AND THE BOOT DECIDED WHICH WAY ROUND. The first draft put the hip between
   the feet with the anchor leg reaching out to the pick; freefoot.mjs read 62 degrees
   between shin and boot, because a boot square to a shin tilted outward points its toe
   outward and UP, and the heel-toward-the-circling-foot Australia asks for then needs
   a pointed foot no skating boot allows. With the hip over the pick (the anchor leg
   bent under the body, the skating leg out to the circle) the anchor shin is near
   upright, and a toe pitched 24 degrees into the ice with its heel toward the circling
   foot is inside the boot's 30. The pick names a `dir` and a yaw a quarter turn off the
   tracing (alongDir, since the bunny hop).

   The circle is small, 38 cm, and the skating foot 18 cm ahead of the hip, because the
   skating leg out to the side leans its shin across its boot (shin.mjs) and a wider
   circle needs a wider stance. The pelvis opens 45 degrees toward the centre, splitting
   the turnout between the feet. Entered and left along short straights, so it is not
   read as a spin; one and a quarter turns because continuity.mjs caps how fast the rate
   of turn may change entering a 38 cm circle. Verified against a coach: NO. */
{
  const R = 38, X = 30, LT = 18, SWEEP = 450;               // blade circle, blade's offset from the hip
  const arc = R * Math.PI * SWEEP / 180, total = 60 + arc + 60;
  const t0 = +(60 / total).toFixed(5), t1 = +((60 + arc) / total).toFixed(5);
  const base = { hipZ: 86, hipYaw: -45, shYaw: -40, sh: P(4, 0, 137), skate: 'L', edge: 'I', dir: 'F',
                 L: P(LT, -X, 0, -0.5) };
  const pin = { ...PIN(LT, R - X, 0, 24), dir: 'F', yaw: -90 };
  const k = (t, ph, R_, extra = {}) => ({ ...base, t, ph, R: R_, ...extra });
  MOVES.pivot = {
    name:'Pivot',
    note:'the right toe pick fixed at the centre · the left foot round it on a forward inside edge, one and a quarter turns',
    path:[ {kind:'line', len:60, span:60},
           {kind:'arc', foot:'L', edge:'I', dir:'F', sweep:SWEEP, radius:R, span:arc},
           {kind:'line', len:60, span:60} ],
    radius:R, duration:5.6,
    keys:[
      k(0, 'Gliding in on the left inside edge, the right foot coming under the hip', P(-6, 12, 12, 0, NEUTRAL), { arm: [60, 10, 18] }),
      k(t0, 'The right toe pick goes in at the centre', pin, { arm: [56, 10, 18] }),
      k(0.35, 'Round the pick on the forward inside edge', pin, { arm: [54, 10, 18] }),
      k(0.65, 'The heel of the anchored foot pointing at the circling foot', pin, { arm: [54, 10, 18] }),
      k(t1, 'The last half turn', pin, { arm: [56, 10, 18] }),
      k(0.96, 'The pick out, the right foot lifting', P(-4, 10, 12, 0, NEUTRAL), { arm: [60, 10, 18] }),
      k(1, 'Gliding out on the left', P(-14, 14, 12, 0, NEUTRAL), { arm: [62, 10, 18] }),
    ],
  };
}

MOVES.spiralCheck = sameLegs(MOVES.spiral);
MOVES.spiralCheck.name = 'Spiral, arms checked';
MOVES.spiralCheck.note = 'held position · free leg at or above hip height · left arm across, right arm back';
/* Hands authored absolutely, hip-relative, exactly as sh / L / R are. The held
   key is the one that matters; the two before it lead into it so the crossing is
   not a jump cut. z sits a little below the shoulder in both, because a checked
   arm is carried down and across rather than lifted. */
const CHECKED_HANDS = [
  /* t (along track, + forward), n (+ the skater's right), z */
  { LH: PH( 28,  14, 118), RH: PH(-46, -20, 126) },
  { LH: PH( 34,  16, 112), RH: PH(-58, -22, 120) },
  { LH: PH( 38,  17, 108), RH: PH(-64, -22, 116) },
];
MOVES.spiralCheck.keys.forEach((k, i) => { k.LH = CHECKED_HANDS[i].LH; k.RH = CHECKED_HANDS[i].RH; });

/* Arms default to a natural carriage derived from the shoulder line, so every
   move has plausible arms without authoring four more numbers per keyframe.
   Any key may override with LH / RH. Least-verified part of the rig.

   IT DID NOT, until 29/08/2026. This loop assigned k[w+'H'] unconditionally for
   every key of every move, so an authored hand was computed, stored, and then
   overwritten before anything read it. Nothing failed and no checker looked —
   the same shape as the featured filter that absorbed the twizzles: a comment
   describing an intention the code contradicts, and it would have shipped. The
   fix is the one guard below; tools/arms.mjs asserts it. */
/* THE RIGHT-FOOT TURNS, by reflection. Before the carriage loop below, so their default
   hands are computed from their own mirrored shoulders. */
Object.assign(MOVES, {
  rfoThree:   mirrorMove(MOVES.threeTurn, 'Right forward outside three turn',
    'RFO · the blade turning half a circle on its edge, the cusp in the tracing · RBI'),
  rfiThree:   mirrorMove(MOVES.lfiThree, 'Right forward inside three turn',
    'RFI · the blade turning half a circle on its edge, the cusp in the tracing · RBO'),
  rboThree:   mirrorMove(MOVES.lboThree, 'Right back outside three turn',
    'RBO · the blade turning half a circle on its edge, the cusp in the tracing · RFI'),
  rbiThree:   mirrorMove(MOVES.lbiThree, 'Right back inside three turn',
    'RBI · the blade turning half a circle on its edge, the cusp in the tracing · RFO'),
  rfoBracket: mirrorMove(MOVES.lfoBracket, 'Right forward outside bracket',
    'RFO · the blade turning half a circle against the curve, the cusp pointing out · RBI'),
  rfiBracket: mirrorMove(MOVES.lfiBracket, 'Right forward inside bracket',
    'RFI · the blade turning half a circle against the curve, the cusp pointing out · RBO'),
  rboBracket: mirrorMove(MOVES.lboBracket, 'Right back outside bracket',
    'RBO · the blade turning half a circle against the curve, the cusp pointing out · RFI'),
  rbiBracket: mirrorMove(MOVES.lbiBracket, 'Right back inside bracket',
    'RBI · the blade turning half a circle against the curve, the cusp pointing out · RFO'),
  rfoRocker: mirrorMove(MOVES.lfoRocker, 'Right forward outside rocker',
    'RFO · the blade turning half a circle with the curve, onto the other lobe · RBO'),
  rfiRocker: mirrorMove(MOVES.lfiRocker, 'Right forward inside rocker',
    'RFI · the blade turning half a circle with the curve, onto the other lobe · RBI'),
  rboRocker: mirrorMove(MOVES.lboRocker, 'Right back outside rocker',
    'RBO · the blade turning half a circle with the curve, onto the other lobe · RFO'),
  rbiRocker: mirrorMove(MOVES.lbiRocker, 'Right back inside rocker',
    'RBI · the blade turning half a circle with the curve, onto the other lobe · RFI'),
  rfoCounter: mirrorMove(MOVES.lfoCounter, 'Right forward outside counter',
    'RFO · the blade turning half a circle against the curve, onto the other lobe · RBO'),
  rfiCounter: mirrorMove(MOVES.lfiCounter, 'Right forward inside counter',
    'RFI · the blade turning half a circle against the curve, onto the other lobe · RBI'),
  rboCounter: mirrorMove(MOVES.lboCounter, 'Right back outside counter',
    'RBO · the blade turning half a circle against the curve, onto the other lobe · RFO'),
  rbiCounter: mirrorMove(MOVES.lbiCounter, 'Right back inside counter',
    'RBI · the blade turning half a circle against the curve, onto the other lobe · RFI'),
});

/* THE DOUBLES, by adding a turn in the air — 04/10/2026, Martyn: doubles next, the
   first item on docs/roadmap.md. A double is its single with one more rotation and
   nothing else: the same entry, the same takeoff, the same landing on the same back
   outside edge. So it is derived, the way the right-foot turns are, and cannot drift
   from the single it is built on.

   The extra 360 degrees go where a skater finds them, in the part of the flight
   between leaving the ice and opening out. Three rules, and they are the whole
   derivation:
   - every key up to the one where the blade leaves the ice is untouched;
   - every key from touchdown on is the single's key a turn further round, which
     leaves its track-frame feet where they were because the skater faces the same way;
   - an air key within OPEN degrees of touchdown keeps its distance from the landing,
     so the opening out and the reach for the ice are the single's; every air key
     before that takes a share of the extra turn (see `spread`). The legs are together
     and under the hip there, where their track-frame position does not depend on
     which way the skater faces.
   THE FLIGHT IS AIR TIMES AS LONG, in time and in distance, so the skater's speed across
   the ice does not change at the takeoff or the landing and the body turns about as
   far in each frame as the single's does. A real double spends only a little longer
   in the air than a single and turns much faster; drawn at the single's time it turned
   up to 65 degrees between two frames, and continuity.mjs's bound of 30 is what a
   reader's eye can follow. At 3 the doubles turn at most 22 to 28 degrees a frame,
   the singles' own range (18 to 28). Every clip here already runs slower than life, so this is
   the same slow motion applied a little more to the part that needs it. Everything on
   the ice keeps its own time, and the move gets longer by the extra flight.

   Verified against a coach: NO. */
const OPEN = 90, AIR = 3;
const doubleOf = (m, name, note) => {
  const air = m.keys.map(k => k.skate === null);
  const first = air.indexOf(true), down = air.indexOf(false, first);
  if (first < 1 || down < 0) throw new Error(`doubleOf: ${m.name} has no flight to add a turn to`);
  const g = m.keys[first], d = m.keys[down];
  /* The extra turn is added in time, slowly at first and fastest just before the
     opening: (fraction of the way from leaving to opening out) squared. Spread evenly,
     the hips took most of a turn while the free leg was still forward from the
     takeoff, and the free boot went past freefoot.mjs's 60 degrees on the Axel. */
  const o = m.keys.findIndex((k, i) => i > first && i < down && k.hipYaw > d.hipYaw - OPEN);
  const tOpen = m.keys[o < 0 ? down : o].t;
  const spread = (k, f) => k[f] > d[f] - OPEN ? k[f] + 360
    : k[f] + 360 * ((k.t - g.t) / (tOpen - g.t)) ** 2;
  /* Stretch the flight: the one line segment of a jump's path. */
  const li = m.path.findIndex(g => g.kind === 'line');
  /* Spans are relative (buildPath divides by their total), keys' t are fractions of
     the whole move, so the flight's place on the clock is its span over the total. */
  const spans = m.path.map(g => g.span), total = spans.reduce((x, y) => x + y, 0);
  const f = spans[li] / total, a = spans.slice(0, li).reduce((x, y) => x + y, 0) / total;
  const b = a + f, grow = 1 + (AIR - 1) * f;
  const at = t => (t <= a ? t : t < b ? a + AIR * (t - a) : t + (AIR - 1) * f) / grow;
  const path = m.path.map((g, i) => (i === li ? { ...g, span: AIR * g.span, len: AIR * g.len } : { ...g }));
  /* An entrance's end is a time on the ice before the flight, so it moves with the clock. */
  /* errorOf names a single's own error pair; a double drawn from it has none of its own. */
  return { ...m, name, note, path, duration: m.duration * grow, errorOf: undefined,
    ...(m.entrance ? { entrance: { ...m.entrance, at: at(m.entrance.at) } } : {}),
    keys: m.keys.map((k, i) => {
    const o = { ...k, t: at(k.t) };
    for (const f of ['sh','L','R','LH','RH']) if (o[f]) o[f] = { ...o[f] };
    if (i >= down) { o.hipYaw += 360; o.shYaw += 360; }
    else if (i > first) { o.hipYaw = spread(k, 'hipYaw'); o.shYaw = spread(k, 'shYaw'); }
    return o;
  }) };
};
Object.assign(MOVES, {
  doubleSalchow: doubleOf(MOVES.salchow, 'Double Salchow',
    'LBI takeoff out of a three turn, no pick · two rotations · RBO landing'),
  doubleLoop: doubleOf(MOVES.loop, 'Double loop',
    'RBO takeoff, no pick · two rotations · RBO landing'),
  doubleAxel: doubleOf(MOVES.axel, 'Double Axel',
    'LFO takeoff · two and a half rotations · RBO landing'),
});

/* THE COMBINATIONS, BY JOINING TWO JUMPS — 04/10/2026, Session 28. Martyn: draw the
   loop combinations. A combination is two jumps where the landing of the first is the
   takeoff of the second (skating.js, comboAt), so its rig is the two jumps' rigs
   joined at that edge and is derived, the way the doubles are, rather than authored.

   Three parts, and the rules are the whole derivation:
   - the first jump, key for key, up to its deepest landing key (the knee absorbing),
     where its path is cut;
   - LINK seconds on the landing edge (a tenth of a second since Session 29, see RUSH
     below), in which the free leg comes in from behind,
     passes the skating foot and crosses in front, with two keys of its own;
   - the second jump, key for key, from its own deepest key before the takeoff (the
     skating knee bent, the free leg crossed in front), where its path is cut too.
   Both jumps are on the right back outside edge at the join, so the tracing is one
   curve from the first landing to the second takeoff. The second jump's hips and
   shoulders are a whole number of turns further round, so the skater faces the way the
   first landing left them. The link's arc turns at the mean of the two rates either
   side of it, so the skater's speed does not step.

   EVERY TWO-JUMP COMBINATION IS DRAWN since Session 29, when the toe loop, the flip and
   the Lutz got their rigs: all seven singles into a loop and into a toe loop, and all six
   doubles into a double loop and a double toe loop. Twenty-six. The three-jump ones wait
   for an Euler rig.

   THE CLIP IS LONGER THAN EITHER JUMP, so it gets more frames. buildPath samples a move
   at 320 points however long it lasts, and a combination drawn at 320 would turn twice
   as far between frames as its jumps do on their own pages (continuity.mjs bounds that
   at 30 degrees). `frames` keeps the finer of the two jumps' frame rates.

   Verified against a coach: NO. */
const LINK_ONE = 0.1;
/* Into a loop the free leg has to come from behind to crossed in front, eighty
   centimetres, and in a tenth of a second the glyph jumped 7% of the view a frame
   (continuity.mjs). A loop second gets three tenths. */
const LINK_THROUGH = 0.3;
/* HOW MUCH FASTER THE SECOND JUMP'S ENTRY RUNS IN A COMBINATION — 04/10/2026, Session 29.
   Until today the second jump was its single's keys from the deepest bend on, at the
   single's own speed, after 0.9 s on the landing edge: about two and a half seconds from
   the first touchdown to the second takeoff. Checked against coaches' teaching (the
   guidance, not their words): there is no pause; the landing's knee bend IS the second
   jump's, the free leg is already going round (into a toe loop) or already in front
   (into a loop), and the pick goes in as the skating leg is already straightening. So
   the link is a quarter of a second and the second jump's run from its bend to the pick
   or the flight, whichever comes first, takes RUSH of its own time. Then quicker again
   (Martyn, the same day, against video): the landing's compression is the spring for the
   second jump, with no time to release it. LINK 0.25 to 0.1 s and RUSH 0.45 to 0.3. The path is cut and
   scaled with it, sweep and span together, so the skater's speed does not change; the
   pick and everything after it run at the single's own speed, so a pinned pick travels
   exactly as far as it does on the single's page. */
const RUSH = 0.3;
const secsPath = m => {
  const total = m.path.reduce((x, g) => x + g.span, 0);
  return m.path.map(g => ({ ...g, radius: g.radius ?? m.radius, span: g.span / total * m.duration }));
};
/* Split a move's path at a fraction t of its clock. Only a plain arc may be split. */
const cutPath = (m, t) => {
  const segs = secsPath(m), at = t * m.duration, before = [], after = [];
  let s0 = 0;
  for (const g of segs) {
    const s1 = s0 + g.span;
    if (s1 <= at + 1e-9) before.push(g);
    else if (s0 >= at - 1e-9) after.push(g);
    else {
      if (g.kind !== 'arc' || g.turn) throw new Error(`comboOf: ${m.name} cannot be cut inside a ${g.turn || g.kind}`);
      const f = (at - s0) / g.span;
      before.push({ ...g, sweep: g.sweep * f, span: g.span * f });
      after.push({ ...g, sweep: g.sweep * (1 - f), span: g.span * (1 - f) });
    }
    s0 = s1;
  }
  return [before, after];
};
const copyKey = k => {
  const o = { ...k };
  for (const f of ['sh', 'spine', 'L', 'R', 'LH', 'RH']) if (o[f]) o[f] = { ...o[f] };
  if (o.arm) o.arm = [...o.arm];
  return o;
};
const lerp = (a, b, f) => a + (b - a) * f;
const freeBehind = (a, b, f) => ({ t: lerp(a.t, b.t, f), n: lerp(a.n, b.n, f), z: lerp(a.z, b.z, f) + 2 });
const comboOf = (A, B, name, note) => {
  const deepest = (keys, from, to) => {
    let best = from;
    for (let i = from; i < to; i++) if (keys[i].hipZ < keys[best].hipZ) best = i;
    return best;
  };
  /* The LAST landing: A may itself be a combination (an Euler's three-jump runs). */
  const down = A.keys.findLastIndex((k, i) => i > 0 && k.skate !== null && A.keys[i - 1].skate === null);
  const land = deepest(A.keys, down, A.keys.length);
  const air = B.keys.findIndex(k => k.skate === null);
  const bend = deepest(B.keys, 0, air);
  const a = A.keys[land], b = B.keys[bend];
  if (a.skate !== b.skate || a.edge !== b.edge || a.dir !== b.dir)
    throw new Error(`comboOf: ${A.name} lands ${a.skate}${a.dir}${a.edge}, ${B.name} bends on ${b.skate}${b.dir}${b.edge}`);
  /* EITHER FOOT — 19/12/2026. Every jump here lands RBO except the Euler, which lands LBI
     and is followed by a Salchow or a flip off that edge. The link was written for a right
     landing; S is the landing foot and F the free one. Off a left landing the free leg eases
     from where the landing left it to where the next bend wants it, as into a toe loop. */
  const S = a.skate, F = S === 'R' ? 'L' : 'R';
  const turn = 360 * Math.round((a.hipYaw - b.hipYaw) / 360);

  const tA = a.t * A.duration, tB = b.t * B.duration;
  const LINK = b[F].t > 0 || S === 'L' ? LINK_ONE : LINK_THROUGH;
  /* Where the rush ends: the first pinned key after the bend, or the start of the
     flight, whichever is sooner. */
  const flightAt = (() => { let x = 0; for (const g of secsPath(B)) { if (g.kind === 'line') return x; x += g.span; } return B.duration; })();
  const pinKey = B.keys.find((k, i) => i > bend && ['L', 'R'].some(w => k[w]?.pin));
  const tC = Math.min(flightAt, pinKey ? pinKey.t * B.duration : Infinity);
  const [pa] = cutPath(A, a.t), [, pbc] = cutPath(B, b.t), [, pc] = cutPath(B, tC / B.duration);
  /* Bend to tC, cut out of bend-to-end (cutPath splits a segment that tC falls inside). */
  const [toC] = cutPath({ ...B, path: pbc.map(g => ({ ...g })), duration: B.duration - tB }, (tC - tB) / (B.duration - tB));
  const pb = [...toC.map(g => ({ ...g, span: g.span * RUSH, ...(g.sweep != null ? { sweep: g.sweep * RUSH } : {}),
                                ...(g.len != null ? { len: g.len * RUSH } : {}) })), ...pc];
  const rate = g => g.sweep / g.span;
  const linkRate = (rate(pa[pa.length - 1]) + rate(pb[0])) / 2;
  const path = [...pa,
    { kind: 'arc', foot: a.skate, edge: a.edge, dir: a.dir, sweep: linkRate * LINK, span: LINK, radius: A.radius },
    ...pb];
  const rushT = kt => kt <= tC ? (kt - tB) * RUSH : (tC - tB) * RUSH + (kt - tC);
  const duration = tA + LINK + rushT(B.duration);

  /* The link. Hips, shoulders, the skating foot and the arms move straight from the
     first landing to the second bend; the free foot comes in low from behind and passes
     the skating foot with daylight between them before it crosses in front. */
  const mid = (f, ph, L) => {
    const o = copyKey(a);
    o.t = (tA + f * LINK) / duration;
    o.ph = ph;
    for (const q of ['hipZ']) o[q] = lerp(a[q], b[q], f);
    o.hipYaw = lerp(a.hipYaw, b.hipYaw + turn, f);
    o.shYaw = lerp(a.shYaw, b.shYaw + turn, f);
    o.sh = { ...a.sh, t: lerp(a.sh.t, b.sh.t, f), n: lerp(a.sh.n, b.sh.n, f), z: lerp(a.sh.z, b.sh.z, f) };
    o[S] = { ...a[S], t: lerp(a[S].t, b[S].t, f), n: lerp(a[S].n, b[S].n, f), z: lerp(a[S].z, b[S].z, f) };
    o[F] = { ...a[F], ...L };
    if (a.arm && b.arm) o.arm = a.arm.map((v, i) => lerp(v, b.arm[i], f));
    delete o.LH; delete o.RH;
    return o;
  };
  const keys = [
    ...A.keys.slice(0, land + 1).map(k => ({ ...copyKey(k), t: k.t * A.duration / duration })),
    /* INTO A TOE LOOP THE FREE LEG STAYS BEHIND — 04/10/2026, Session 29. Into a loop it
       comes through and crosses in front, because that is where the loop's bend has it.
       The toe loop's bend has it extended behind, reaching for the pick, so it never
       comes through: it eases from where the landing left it to where the bend wants it,
       held clear of the ice. Every combination drawn before today goes into a loop and
       takes the first branch unchanged. */
    ...(S === 'L' ? [
      mid(1 / 3, 'The landing edge running, the free leg easing round', freeBehind(a[F], b[F], 1 / 3)),
      mid(2 / 3, 'The free leg coming into the next take-off', freeBehind(a[F], b[F], 2 / 3)),
    ] : b.L.t > 0 ? [
      mid(1 / 3, 'The landing edge running, the free leg held behind', freeBehind(a.L, b.L, 1 / 3)),
      mid(2 / 3, 'The free leg reaching back for the pick', freeBehind(a.L, b.L, 2 / 3)),
    ] : [
    mid(1 / 3, 'The landing edge running, the free leg coming in', { t: 26, n: 11, z: 18 }),
    mid(2 / 3, 'The free leg passing the skating foot', { t: -8, n: 7, z: 22 }),
    ]),
    ...B.keys.slice(bend).map(k => {
      const o = copyKey(k);
      o.t = (tA + LINK + rushT(k.t * B.duration)) / duration;
      o.hipYaw += turn; o.shYaw += turn;
      return o;
    }),
  ];
  /* A key that sat on a segment boundary in its own jump sits on it exactly here,
     spinMove's and turnMove's rule: the boundary is the only statement of where it is. */
  /* At the faster of the two parts' own frame rates: a part that is itself a combination
     (the Euler runs) carries its rate in .frames, where 320 a whole clock would halve it. */
  const rate_ = m => (m.combo ? m.frames : 320) / m.duration;
  const frames = Math.round(Math.max(rate_(A), rate_(B)) * duration);
  const total = path.reduce((x, g) => x + g.span, 0);
  let c = 0;
  const bounds = [0, ...path.map(g => (c += g.span) / total)];
  const SNAP = 0.5 / frames;
  for (const k of keys) {
    const at = bounds.find(g => Math.abs(g - k.t) < SNAP);
    if (at !== undefined) k.t = at;
  }
  return { name, note, path, radius: A.radius, duration, frames, keys, combo: { first: A.name, second: B.name, land, bend, turn } };
};
/* THE TOE LOOP — 04/10/2026, Session 29, docs/spec-anchor.md step 3. Takeoff RBO off the
   left toe pick, one rotation, landing RBO.

   THE ENTRY IS A RIGHT FORWARD INSIDE THREE TURN, HELD (Martyn, 04/10/2026, who skates it):
   out of the three turn hold the back outside edge for a moment with the free leg extended,
   as after any three turn, and only then lower the pick to the ice. Without the hold the jump
   is spun off the turn and gets lost. So the three turn's keys are rfiThree's, on the
   Salchow's clock and path shape (an RFI arc, the turn, a long RBO arc, the flight, the
   landing), and from the top of the flight on the keys are the Salchow's, which land RBO
   like every jump here.

   THE PICK GOES IN AS FAR BACK AS THE LEG WILL REACH (Martyn): the leg nearly straight, the
   weight still on the skating leg, ready to launch. It is pinned, so the toe stays where it
   went in while the body comes back over it, and it comes out as the hip rises into the
   takeoff. The boot is tipped about 50 degrees (Martyn: about right), its toe back towards
   the skater (rig-math.js bootDir), turned out about 20 degrees against the pelvis and turning
   on the pick with the body (coaches' teaching, guidance only).

   Verified against a coach: NO. Checked by Martyn against video, 04/10/2026. */
{
  const T = MOVES.rfiThree.keys, S = MOVES.salchow;
  const at = (k, t) => ({ ...copyKey(k), t });
  MOVES.toeLoop = turnMove({
    name:'Toe loop',
    note:'RFI three turn · RBO held · RBO takeoff, off the left toe pick · one rotation · RBO landing',
    path:[ {kind:'arc',  foot:'R', edge:'I', dir:'F', sweep:60,  span:0.24},
           {kind:'arc',  foot:'R', edge:'I', dir:'F', sweep:12,  span:0.048, turn:'three'},
           {kind:'arc',  foot:'R', edge:'O', dir:'B', sweep:120, span:0.48},
           {kind:'line', len:70,                                 span:0.10},
           {kind:'arc',  foot:'R', edge:'O', dir:'B', sweep:56,  span:0.18},
           {kind:'arc',  foot:'R', edge:'O', dir:'B', sweep:66,  span:0.24} ],
    radius:130, duration:7.0,
    keys:[
      at(T[0], 0), at(T[1], 0.0932), at(T[2], 0.1863), at(T[3], 0.2236),
      {arm:[60,6,18], t:0.33, ph:'Held: the back outside edge, the free leg extended', hipZ:92, hipYaw:176, shYaw:160,
       sh:P(2,0,144), R:P(1.1,15,0,-0.5), L:P(38,6,22,0,NEUTRAL), skate:'R', edge:'O', dir:'B'},
      {arm:[60,8,18], t:0.43, ph:'Still holding the edge', hipZ:92, hipYaw:176, shYaw:162,
       sh:P(0,0,144), R:P(0.6,15,0,-0.5), L:P(42,7,22,0,NEUTRAL), skate:'R', edge:'O', dir:'B'},
      {arm:[58,10,20], t:0.50, ph:'Skating knee bends, the free leg reaching far back', hipZ:84, hipYaw:176, shYaw:168,
       sh:P(-6,0,132), R:P(-20,16,0,-1), L:P(54,9,16,0,NEUTRAL), skate:'R', edge:'O', dir:'B'},
      {arm:[56,11,19], t:0.535, ph:'Lowering the pick to the ice', hipZ:85, hipYaw:178, shYaw:184,
       sh:P(-5,0,133), R:P(-17,15,0,-0.5), L:P(49,10,14,0,NEUTRAL), skate:'R', edge:'O', dir:'B'},
      {arm:[54,12,19], t:0.555, ph:'The feet drawing together, the toe pick goes in', hipZ:86, hipYaw:180, shYaw:196,
       sh:P(-4,0,136), R:P(-14,15,0,0), L:{...PIN(46,10,0,48), yaw:35}, skate:'R', edge:'O', dir:'B'},
      {arm:[40,20,8], t:0.585, ph:'Takeoff: vaulting off the pick', hipZ:98, hipYaw:198, shYaw:250,
       sh:P(-2,0,152), R:P(-4,8,2,3), L:{...PIN(33.9,11.4,0,43), yaw:52}, skate:'R', edge:'O', dir:'B'},
      {arm:[30,16,10], t:0.604, ph:'Pick and blade leave the ice', hipZ:118, hipYaw:250, shYaw:290,
       sh:P(-2,0,170), R:P(-4,6,32,0,NEUTRAL), L:P(12,6,32,0,NEUTRAL), skate:null},
      ...S.keys.filter(k => k.t > 0.62).map(copyKey),
    ]});
}
/* THE FLIP — 04/10/2026, Session 29. Takeoff LBI off the RIGHT toe pick, one rotation,
   landing RBO (skating.js JUMPS). The Salchow's entry and its landing: the forward outside
   three turn onto the back inside edge, the knee bending with the free leg reaching back,
   and from the top of the flight the Salchow's own keys, copied. In between, where the
   Salchow swings its free leg round, the flip puts the right pick in.

   CHECKED AGAINST COACHES' TEACHING (the guidance, not their words): out of the three turn
   the free leg reaches straight back behind its own hip, or a little inside the circle,
   and never across behind the skating foot (that is the Lutz's position, and the edge
   call a flip gets for it). The picking toe lands near behind the skating heel and the
   hips stay level. So the pick goes in 40 cm behind and 10 to the skater's right, turned
   out like the toe loop's, and pivots with the body as it comes round.

   Verified against a coach: NO. */
{
  const S = MOVES.salchow, K = S.keys;
  const upTo = K.filter(k => k.t <= 0.48).map(copyKey);
  MOVES.flip = {
    name:'Flip',
    note:'LBI takeoff out of a three turn, off the right toe pick · one rotation · RBO landing',
    path: S.path.map(g => ({ ...g })), radius: S.radius, duration: S.duration,
    keys:[
      ...upTo,
      {arm:[56,12,19], t:0.555, ph:'The right toe pick goes in behind', hipZ:84, hipYaw:178, shYaw:196,
       sh:P(-5,0,136), L:P(-16,16,0,-0.5), R:{...PIN(40,-10,0,50), yaw:-35}, skate:'L', edge:'I', dir:'B'},
      {arm:[40,20,8], t:0.58, ph:'Takeoff: vaulting off the pick', hipZ:97, hipYaw:198, shYaw:250,
       sh:P(-2,0,152), L:P(-4,8,2,3), R:{...PIN(36.7,-11.1,0,43), yaw:-16}, skate:'L', edge:'I', dir:'B'},
      {arm:[30,16,10], t:0.604, ph:'Pick and blade leave the ice', hipZ:118, hipYaw:250, shYaw:290,
       sh:P(-2,0,170), L:P(-6,-12,32,0,NEUTRAL), R:P(12,-4,32,0,NEUTRAL), skate:null},
      ...K.filter(k => k.t > 0.62).map(copyKey),
    ]};
}
/* THE LUTZ — 04/10/2026, Session 29. Takeoff LBO off the RIGHT toe pick, one rotation,
   landing RBO. The one counter-rotated jump: a long back outside edge curving one way and
   a jump turning the other, so the tracing changes the side it curves at the takeoff.
   From the top of the flight it is the loop's keys, copied, like every RBO landing here.

   CHECKED AGAINST COACHES' TEACHING (the guidance, not their words): the back outside
   edge is held long and on the outside all the way into the pick; the feet stay close;
   the picking foot reaches behind and across the skating foot, so the pick goes in close
   to the skating foot on its own tracing. That is the difference from the flip, whose
   pick goes in behind its own hip. The entry edge is the toe loop's mirrored onto the
   left foot, on a wider circle.

   THE PICK GOES IN AS THE FEET DRAW TOGETHER — 19/12/2026, coaches' public material: the
   reach is as far back as it goes, but the feet start to scissor together before the pick
   enters, so the pick is not placed at full reach. 50 cm of reach, the pick in at 44 (the
   toe loop the same, 54 and 46; the flip already drew in, 54 and 40).

   Verified against a coach: NO. */
{
  const L = MOVES.loop;
  MOVES.lutz = {
    name:'Lutz',
    note:'LBO takeoff off a long edge, off the right toe pick · one rotation · RBO landing',
    path:[ {kind:'arc',  foot:'L', edge:'O', dir:'B', sweep:56, span:0.48, radius:280},
           ...L.path.slice(1).map(g => ({ ...g })) ],
    radius: L.radius, duration: L.duration,
    keys:[
      {arm:[60,6,18], t:0.00, ph:'Gliding on the long back outside edge, the free leg extended behind', hipZ:92, hipYaw:182, shYaw:194,
       sh:P(-2,0,144), L:P(-1.5,-15,0,-0.5), R:P(34,-8,24,0,NEUTRAL), skate:'L', edge:'O', dir:'B'},
      {arm:[62,8,18], t:0.18, ph:'The edge held on the outside, the shoulders checked', hipZ:91, hipYaw:182, shYaw:190,
       sh:P(-4,0,141), L:P(-2.4,-15,0,-0.5), R:P(36,-10,22,0,NEUTRAL), skate:'L', edge:'O', dir:'B'},
      {arm:[58,10,20], t:0.32, ph:'Skating knee bends, the free leg reaching far back and across', hipZ:84, hipYaw:184, shYaw:192,
       sh:P(-6,0,132), L:P(-20,-16,0,-1), R:P(50,-12,16,0,NEUTRAL), skate:'L', edge:'O', dir:'B'},
      {arm:[56,11,19], t:0.385, ph:'Lowering the pick to the ice', hipZ:85, hipYaw:182, shYaw:186,
       sh:P(-5,0,133), L:P(-17,-15,0,-0.5), R:P(47,-12,14,0,NEUTRAL), skate:'L', edge:'O', dir:'B'},
      {arm:[54,12,19], t:0.425, ph:'The feet drawing together, the right toe pick goes in', hipZ:86, hipYaw:180, shYaw:196,
       sh:P(-4,0,136), L:P(-14,-15,0,0), R:{...PIN(44,-12,0,48), yaw:-36}, skate:'L', edge:'O', dir:'B'},
      {arm:[40,20,8], t:0.465, ph:'Takeoff: vaulting off the pick against the curve', hipZ:98, hipYaw:198, shYaw:250,
       sh:P(-2,0,152), L:P(-4,-8,2,3), R:{...PIN(31.2,-9.3,0,43), yaw:-13}, skate:'L', edge:'O', dir:'B'},
      {arm:[30,16,10], t:0.49, ph:'Pick and blade leave the ice', hipZ:118, hipYaw:250, shYaw:290,
       sh:P(-2,0,170), L:P(-4,-6,32,0,NEUTRAL), R:P(12,-4,32,0,NEUTRAL), skate:null},
      ...L.keys.filter(k => k.t >= 0.5).map(copyKey),
    ]};
}
/* WRONG-EDGE TAKEOFFS — 18/12/2026, the correct-against-error view (docs/roadmap.md).
   ISU Technical Panel Handbook, Singles 2026/27, "Taking off from wrong edge (Flip/Lutz)":
   a flip takes off from a back inside edge and a Lutz from a back outside edge, and the
   panel calls "e" when the takeoff edge is definitely the other one. These are the same
   jumps with only that changed: the entry edge rolls over in the last stretch before the
   pick, so the tracing changes the side it curves on, and every other key is the correct
   jump's own. Nothing else about the error is modelled, because nothing else about it is
   in the handbook. `errorOf` on the correct move names its pair for ErrorFrame.

   Verified against a coach: NO. */
{
  const roll = (m, name, note, path, from, edge, ph, feet = {}) => ({
    name, note, path, radius: m.radius, duration: m.duration, speed: m.speed,
    /* The lean goes with the edge. The skating foot's sideways offset is the lean: the
       correct flip holds it at +16 on LBI, the correct Lutz at −15 on LBO. A rolled edge
       is a shallow one, so after the roll the foot passes upright and goes only a third
       of the way across. Fully mirrored, the hip outran the pinned pick (tools/reach.mjs,
       108%) and the takeoff jumped sideways into the correct jump's flight keys. */
    keys: m.keys.map(k => { const c = copyKey(k);
      /* Only the takeoff edge: up to the first key in the air. The landing is the
         correct jump's, on the other foot, and must not be touched. */
      const air = m.keys.find(q => q.t > from && !q.skate)?.t ?? 1;
      if (k.t >= from && k.t < air && k.skate) { c.edge = edge;
        c[k.skate] = { ...c[k.skate], n: k.t < from + 0.06 ? 0 : -c[k.skate].n / 3 }; }
      if (ph[k.t]) c.ph = ph[k.t];
      /* Where the pick goes in, re-authored for the new curve (`feet`, by key time). */
      for (const [foot, q] of Object.entries(feet[k.t] ?? {})) c[foot] = { ...c[foot], ...q };
      return c; }),
  });
  const Lz = MOVES.lutz, F = MOVES.flip;
  MOVES.lutzWrongEdge = roll(Lz, 'Lutz, taken off the wrong edge',
    'The edge rolls to LBI before the pick · called "e"',
    [ {kind:'arc', foot:'L', edge:'O', dir:'B', sweep:40, span:0.34, radius:280},
      {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:14, span:0.14, radius:160},
      ...Lz.path.slice(1).map(g => ({ ...g })) ],
    0.34, 'I',
    { 0.385: 'The edge rolls over to the inside as the pick comes down',
      0.465: 'Takeoff from the inside edge, turning with the curve' },
    { 0.425: { R: { t: 40 } }, 0.465: { R: { t: 40, n: -9.9 } } });
  MOVES.flipWrongEdge = roll(F, 'Flip, taken off the wrong edge',
    'The edge rolls to LBO before the pick · called "e"',
    [ ...F.path.slice(0, 2).map(g => ({ ...g })),
      {kind:'arc', foot:'L', edge:'I', dir:'B', sweep:90, span:0.36},
      {kind:'arc', foot:'L', edge:'O', dir:'B', sweep:12, span:0.12},
      ...F.path.slice(3).map(g => ({ ...g })) ],
    0.50, 'O',
    { 0.555: 'The edge has rolled to the outside as the pick goes in',
      0.58: 'Takeoff from the outside edge, against the curve' },
    { 0.555: { R: { t: 36 } }, 0.58: { R: { t: 39.8, n: -16.1 } } });
  Lz.errorOf = [{ move: 'lutzWrongEdge', label: 'Wrong edge', call: 'e' }];
  F.errorOf = [{ move: 'flipWrongEdge', label: 'Wrong edge', call: 'e' }];
}
/* MISSING ROTATION — 18/12/2026. ISU Technical Panel Handbook, Singles 2026/27, its
   clarifications on jumps: a jump missing a quarter of a revolution is "q"; missing more
   than a quarter but less than a half is under-rotated, "<"; missing half a revolution or
   more is downgraded, "<<". Drawn as the same jump with that much less turned in the air:
   the blade touches down short by it, skidding, and turns the rest of the way on the ice
   before it runs true on the landing edge. The amounts are a quarter, three eighths and
   five ninths, one inside each band: exactly half would land the blade running forwards,
   which is an edge and not a skid (tools/turnout.mjs). Verified against a coach: NO. */
function shortOf(m, short, name, note) {
  const K = m.keys;
  const air0 = K.findIndex(k => !k.skate);
  const take = K[air0 - 1], land = K.findIndex((k, i) => i > air0 && k.skate);
  const span = K[land].hipYaw - take.hipYaw;
  const keep = (span - short) / span;
  /* How much of the shortfall is still to turn at each key from touchdown on. The third
     key leaves a sixth of it, never less than SKID_MIN_YAW, so every skidding key is a
     real skid; the fourth runs true. */
  const left = [1, 0.5, 1 / 6, 0];
  return {
    ...m, name, note, errorOf: undefined,
    keys: K.map((k, i) => {
      const c = copyKey(k);
      if (i >= air0 && i < land) {
        c.hipYaw = take.hipYaw + (k.hipYaw - take.hipYaw) * keep;
        c.shYaw = take.shYaw + (k.shYaw - take.shYaw) * keep;
      } else if (i >= land && i - land < left.length && left[i - land] > 0) {
        const f = left[i - land], off = Math.max(short * f, 16);
        c.hipYaw = k.hipYaw - off; c.shYaw = k.shYaw - off;
        /* A skidding ankle has less to give than a running one: the deepest landing knee is
           eased so the shin stays inside the boot (tools/shin.mjs). */
        c.hipZ = Math.max(k.hipZ, 92);
        const foot = c[k.skate];
        c[k.skate] = SKID(foot.t, foot.n, 0, -off, k.edge);
        if (i === land) c.ph = 'Touching down short, the blade skidding';
        else c.ph = 'The rotation finishing on the ice';
      }
      return c;
    }),
  };
}

{
  const T = MOVES.toeLoop;
  MOVES.toeLoopQuarter = shortOf(T, 90, 'Toe loop, a quarter short', 'Touches down a quarter of a turn short · called "q"');
  MOVES.toeLoopUnder = shortOf(T, 135, 'Toe loop, under-rotated', 'Touches down three eighths of a turn short · called "<"');
  MOVES.toeLoopDown = shortOf(T, 200, 'Toe loop, downgraded', 'Touches down more than half a turn short · called "<<", and marked as the jump with one turn less');
  T.errorOf = [{ move: 'toeLoopQuarter', label: 'A quarter short', call: 'q' },
               { move: 'toeLoopUnder', label: 'Under-rotated', call: '<' },
               { move: 'toeLoopDown', label: 'Downgraded', call: '<<' }];
}
/* THE EULER AND THE HALF LUTZ — 18/12/2026, the re-sweep of pages that drew nothing
   (tools/drawn.mjs called both "not yet drawn"; neither lacked anything in the rig).

   The Euler: the loop's take-off and flight, landing on the OTHER foot's back inside edge
   (skating.js JUMPS). RBO and LBI curve the same way round, so the lean carries over from
   the loop unchanged and only the feet swap, from the key where the landing leg reaches
   for the ice. Verified against a coach: NO. */
{
  const L = MOVES.loop, K = L.keys;
  const reach = K.findIndex(k => /landing leg reaching/.test(k.ph));
  const swap = k => { const c = copyKey(k); [c.L, c.R] = [c.R, c.L];
    if (c.skate) { c.skate = 'L'; c.edge = 'I'; } return c; };
  MOVES.euler = {
    name:'Euler', note:'RBO takeoff, off the edge · one rotation · LBI landing, on the other foot',
    path:[ ...L.path.slice(0, 2).map(g => ({ ...g })),
           ...L.path.slice(2).map(g => ({ ...g, foot:'L', edge:'I' })) ],
    radius: L.radius, duration: L.duration, speed: L.speed,
    keys: K.map((k, i) => i >= reach ? { ...swap(k), ph: k.ph.replace('back outside', 'back inside') } : copyKey(k)),
  };
}
/* The half Lutz: the half flip from a back OUTSIDE edge, the Lutz's take-off. The flip and
   the Lutz differ by the entry edge and by where the pick goes in: the flip's behind its
   own hip, the Lutz's across behind the skating foot (the Lutz's own notes). So the entry
   edge, the lean that goes with it and the free foot's line change, and the flight and
   the landing on the other toe are the half flip's. Verified against a coach: NO. */
{
  const H = MOVES.halfFlip, K = H.keys;
  const air = K.findIndex(k => !k.skate);
  MOVES.halfLutz = {
    ...H, name:'Half Lutz', errorOf: undefined,
    note:'LBO, off the right toe pick across behind · half a turn · landing on the left toe, stepping forwards',
    path: H.path.map((g, i) => i === 0 ? { ...g, edge:'O' } : { ...g }),
    keys: K.map((k, i) => {
      const c = copyKey(k);
      if (i < air) {
        c.edge = 'O';
        c.L = { ...c.L, n: -c.L.n };
        /* The Lutz's own keys hold the free foot 7 cm inside the skating foot's line and the
           pick 3 cm inside it; the same offsets here. */
        c.R = { ...c.R, n: c.L.n + (c.R.onIce === 'pick' ? 3 : 7) };
        /* The pick turned the other way across, as the Lutz's is against the flip's. */
        if (c.R.onIce === 'pick' && typeof c.R.yaw === 'number') c.R.yaw = -c.R.yaw;
        /* Where the pick was pinned, read back from tools/continuity.mjs. */
        if (k.t === 0.36) c.R = { ...c.R, t: 19.3, n: -14.5 };
        c.ph = c.ph.replace('back inside', 'back outside').replace('goes in behind', 'goes in across behind the skating foot');
      }
      return c;
    }),
  };
}
/* THE SWING ROLL AND THE PROGRESSIVE — 18/12/2026, the re-sweep. Both were "not yet drawn"
   in tools/drawn.mjs with nothing missing from the rig. Forward, on a left outside lobe, the
   sense the flip's LBI shares, so the skating foot sits at the same offset (+14).

   The swing roll, as its page has it: going forwards the free leg is behind at the start
   of the roll, swings forward past the skating foot, then comes back beside it for the next
   step. Verified against a coach: NO. */
MOVES.swingRoll = {
  name:'Swing roll', note:'left forward outside edge held · the free leg behind, swinging forward past the skating foot, then back beside it',
  path:[{kind:'arc', foot:'L', edge:'O', dir:'F', sweep:80}],
  radius:500, duration:4.0,
  keys:[
    {t:0.00, ph:'The new edge taken, the free leg stretched out behind from the push', hipZ:91, hipYaw:0, shYaw:-4, arm:[60,6,18],
     sh:P(4,0,143), L:P(4,14,0,-0.5), R:P(-76,18,32,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
    {t:0.22, ph:'Held low on the edge, the free leg still behind', hipZ:90, hipYaw:0, shYaw:-3, arm:[60,6,18],
     sh:P(4,0,142), L:P(4,14,0,-0.5), R:P(-74,18,30,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
    {t:0.44, ph:'Rising, the free foot passing close by the skating foot', hipZ:95, hipYaw:0, shYaw:0, arm:[60,6,18],
     sh:P(1,0,147), L:P(1,14,0,-0.5), R:P(-2,9,7,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
    {t:0.66, ph:'The free leg swung through and stretched out in front', hipZ:97, hipYaw:0, shYaw:4, arm:[60,6,18],
     sh:P(-6,0,149), L:P(0,14,0,-0.5), R:P(77,10,36,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
    {t:0.80, ph:'Held in front at the height of the roll', hipZ:97, hipYaw:0, shYaw:4, arm:[60,6,18],
     sh:P(-6,0,149), L:P(0,14,0,-0.5), R:P(77,10,37,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
    {t:1.00, ph:'The free foot back beside the skating foot, the knee bending to push again', hipZ:91, hipYaw:0, shYaw:0, arm:[56,6,20],
     sh:P(2,0,143), L:P(2,14,0,-0.5), R:P(2,10,6,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
  ]};
/* The progressive, forward: on the left outside edge, the right foot passes the skating
   foot and goes down ahead of it on its inside edge, on the same lobe (lobe sense: LFO and
   RFI turn the same way), and the left is left trailing, then lifts. The reference hands
   over at the path's second segment, as the crossovers' does. Verified against a coach: NO. */
MOVES.progressive = {
  name:'Progressive', note:'LFO, the right foot passing it and stepping down ahead on RFI, the same lobe · the left foot left trailing',
  path:[{kind:'arc', foot:'L', edge:'O', dir:'F', sweep:40, span:0.5}, {kind:'arc', foot:'R', edge:'I', dir:'F', sweep:40, span:0.5}],
  radius:500, duration:3.0,
  keys:[
    {t:0.00, ph:'On the left outside edge, the right leg stretched behind from the push', hipZ:90, hipYaw:0, shYaw:0, arm:[56,6,20],
     sh:P(4,0,142), L:P(3,14,0,-0.5), R:P(-62,16,24,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
    {t:0.17, ph:'The right foot coming in beside the left, close to the ice', hipZ:91, hipYaw:0, shYaw:0, arm:[52,6,20],
     sh:P(1,0,143), L:P(1,14,0,-0.5), R:P(-10,9,7,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
    {t:0.30, ph:'The right foot passing the left, lifted a little', hipZ:93, hipYaw:0, shYaw:0, arm:[46,6,20],
     sh:P(0,0,145), L:P(0,14,0,-0.5), R:P(10,10,8,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
    {t:0.45, ph:'The right blade down ahead of the left, on its inside edge', hipZ:94, hipYaw:0, shYaw:0, arm:[46,6,20],
     sh:P(0,0,146), L:P(-2,14,0,-0.5), R:ON(14,12,0,-0.5), skate:'L', edge:'O', dir:'F'},
    {t:0.50, ph:'The weight onto the right inside edge', hipZ:94, hipYaw:0, shYaw:0, arm:[46,6,20],
     sh:P(0,0,146), L:ON(-4,14,0,-0.5), R:P(4,12,0,-0.5), skate:'R', edge:'I', dir:'F'},
    {t:0.70, ph:'The left foot trailing, then lifting', hipZ:91, hipYaw:0, shYaw:0, arm:[46,6,20],
     sh:P(0,0,143), L:P(-44,10,12,0,NEUTRAL), R:P(3,12,0,-0.5), skate:'R', edge:'I', dir:'F'},
    {t:1.00, ph:'Gliding on the right inside edge, the left leg stretched behind', hipZ:91, hipYaw:0, shYaw:0, arm:[56,6,20],
     sh:P(4,0,143), L:P(-64,8,24,0,NEUTRAL), R:P(3,12,0,-0.5), skate:'R', edge:'I', dir:'F'},
  ]};
/* THE SPREAD EAGLE — 18/12/2026, checked against coaches' public material (the guidance
   only). The inside spread eagle the tests ask for: LFI and RBI on one curve, heels towards
   each other, the pelvis square across the travel and facing into the circle; the hips
   pressed forward and the shoulders held back, both knees straight. The back skate is
   still on its inside edge, with the ankle not dropped. One circle, so the right blade's
   edge is derived (secondFoot) and needs no track.

   Each foot is turned out about ninety degrees, past what the rig allows a hip
   (turnout.mjs), so the move declares `turnout`: the one place the guide draws a trained
   skater's turnout rather than an ordinary adult's.

   The Ina Bauer follows, with the same declaration. Verified against a coach: NO. */
{
  const TURNOUT = { out: 92, why: 'a spread eagle turns each foot out about ninety degrees, which coaches describe as needing open hips trained for it' };
  const SE = (t, ph, z, lean, arch, arm) => ({ t, ph, hipZ: z, hipYaw: -90, shYaw: -78, arm,
    sh: P(0, -arch, z + 52), L: ON(24, -lean, 0, -0.5), R: ON(-24, -lean, 0, -0.5, 'B'),
    skate: 'L', edge: 'I', dir: 'F' });
  MOVES.spreadEagle = {
    name: 'Spread eagle',
    note: 'inside spread eagle: LFI and RBI on one curve, heels towards each other, the hips pressed into the circle',
    path: [{ kind: 'arc', foot: 'L', edge: 'I', dir: 'F', sweep: 70, span: 1 }],
    radius: 500, duration: 3.2, turnout: TURNOUT,
    keys: [
      SE(0.00, 'Both feet turned out on their inside edges, heels towards each other', 97, 10, 4, [70, 10, 16]),
      SE(0.50, 'The hips pressed forward into the circle, the shoulders held back', 96, 12, 8, [72, 10, 16]),
      SE(1.00, 'Holding the curve, the back skate still on its inside edge', 97, 11, 6, [70, 10, 16]),
    ]};
}
/* The back leg of an Ina Bauer leans away behind its boot with the blade flat, further than the
   cuff's 28 degrees: 30 to 35 in the videos. Declared, as a hydroblade's edge is (shin.mjs). */
const REAR = { across: 28, back: 34, why: 'the back leg reaches straight behind a boot whose blade is flat on the ice' };
/* THE INA BAUER — 18/12/2026, from Martyn's screenshots of a coach's video (the guidance
   only), with all the weight pushed onto the front leg. The inside Ina Bauer: LFI in front with the knee bent, RBI behind on a
   parallel curve further out, the back leg straight. Both blades lean the same way, into a
   circle on the side the skater faces, so the two tracings share a centre; the feet are
   level across the curve, because a foot further back puts its circle's centre elsewhere
   and the tracings drift apart (twofoot.mjs).

   THE NARROW ONE. The frames from behind and from in front show the back leg about twenty
   degrees off vertical and the back boot fairly upright, the tracings a little over a foot
   apart: 33 cm here, the back knee within 10° of straight and the front bent 43°. A deeper
   Ina Bauer, the front knee further bent and the back leg reaching further, needs the
   tracings about 55 cm apart, and there the back boot rolls 34°, past what boot.mjs allows. Turned out like the spread eagle, so it declares the same turnout.
   Verified against a coach: NO. */
{
  const TURNOUT = { out: 96, why: 'an Ina Bauer turns each foot out about ninety degrees, the back one a little more with the hips turned towards the travel, which needs open hips trained for it' };
  const RAD = 450, GAP = 14, LEAN = 2, Z = 86, FRONT = 18, BACK = -42, HIPS = -84, SHOULDERS = -70;
  /* The hips and shoulders turned a little towards the travel, the shoulders further: they
     drive the direction (Martyn, 18/12/2026).

     THE FEET WELL APART ALONG THE LINE OF TRAVEL, 23/12/2026. They had been level, one straight
     behind the other across the curve, and the front knee was as good as straight. Three coaches'
     videos have a stride of a good two feet between them, the front knee bent over its foot and
     the back leg straight. The back foot is on the same centre's circle, further round it: so it
     is turned by the angle between them, and the two tracings keep their distance. */
  const R2 = RAD + GAP, back = Math.asin((FRONT - BACK) / R2);
  const rear = { ...ON(+(FRONT - R2 * Math.sin(back)).toFixed(2), +(RAD - LEAN - R2 * Math.cos(back)).toFixed(2), 0, -0.5, 'B'), yaw: +(back * 180 / Math.PI).toFixed(2) };
  const IB = (t, ph, dz, arch, arm) => ({ t, ph, hipZ: Z + dz, hipYaw: HIPS, shYaw: SHOULDERS, arm,
    sh: P(4, -arch, Z + dz + 52), L: ON(FRONT, -LEAN, 0, -0.5), R: { ...rear },
    skate: 'L', edge: 'I', dir: 'F' });
  MOVES.inaBauer = {
    name: 'Ina Bauer',
    note: 'inside Ina Bauer: LFI in front on a bent knee with the weight on it, RBI behind on a parallel curve, the back leg straight',
    path: [{ kind: 'arc', foot: 'L', edge: 'I', dir: 'F', sweep: 60, span: 1 }],
    radius: RAD, duration: 3.2, turnout: TURNOUT, deepEdge: REAR,
    tracks: [{ foot: 'R', from: 0, to: 1, radius: R2,
               path: [{ kind: 'arc', foot: 'R', edge: 'I', dir: 'B', sweep: 60, span: 1 }] }],
    keys: [
      IB(0.00, 'The weight on the front foot, its knee bent over the left skate; the right foot behind on its own tracing', 0, 4, [70, 10, 16]),
      IB(0.50, 'The back leg straight and turned out, the blade on its inside edge', 0, 7, [72, 10, 16]),
      IB(1.00, 'Holding the curve, the weight over the front foot', 0, 5, [70, 10, 16]),
    ]};
}
/* THE LAYBACK INA BAUER — 18/12/2026, Martyn: the Ina Bauer "can also be enhanced with the
   layback position for more advanced performances". The inside Ina Bauer's feet and track,
   with the back arched from its middle so the shoulders and head drop behind (the skater
   faces into the circle, so behind is -n) and the arms raised. Verified against a coach: NO. */
{
  const B = MOVES.inaBauer;
  const lay = (k, f) => { const z = k.hipZ;
    return { ...copyKey(k), spine: P(0, -4 * f, z + 26), sh: P(0, -24 * f, z + 52 - 12 * f),
      arm: [40 - 14 * f, -6 * f, 16 - 46 * f] }; };
  /* ONE ELEMENT, TWO STAGES (21/12/2026). Martyn: the laid-back position is simply what an
     Ina Bauer is; "layback" was his word for where a learner is heading, not a second
     element. So it is the Ina Bauer's own version, and the old page redirects to the
     Ina Bauer's (astro.config.mjs). */
  MOVES['inaBauer~layback'] = { ...B, name: 'Ina Bauer, laid back',
    note: 'the inside Ina Bauer with the back arched and the head and shoulders laid back',
    keys: [
      { ...lay(B.keys[0], 0.3), ph: 'Into the Ina Bauer, the back beginning to arch' },
      { ...lay(B.keys[1], 1), ph: 'Laid back: the head and shoulders behind, the arms raised' },
      { ...lay(B.keys[2], 1), ph: 'Holding the curve, laid back over the front foot' },
    ] };
}
VARIANTS.inaBauer = { label: 'Version', list: [{ id: '', name: 'Upright' }, { id: 'layback', name: 'Laid back' }] };
/* END LAYBACK INA BAUER */
/* THE OUTSIDE INA BAUER — 18/12/2026, from Martyn's description of a coach's video (the
   guidance only): the front leg turns the hips slightly and the front boot shifts onto its
   outside edge, so the skater travels a straight line. The two blades bite towards each
   other, LFO in front and RBI behind, the hip between them and the shoulders held back,
   the swizzle's arrangement turned out. Each blade still runs an arc, because a blade on
   an edge curves: two very shallow ones, curving towards each other, so the line between
   them is straight to the eye. Verified against a coach: NO. */
{
  const RAD = 6000, SW = 3, Z = 86, HY = -84;
  const OB = (t, ph, dz, arch, arm, ry, rt, dn) => ({ t, ph, hipZ: Z + dz, hipYaw: HY, shYaw: HY + 8, arm,
    sh: P(4, -arch, Z + dz + 52), L: ON(18, 8, 0, -0.5), R: { ...ON(rt - 43, -5 + dn, 0, -0.5, 'B'), yaw: ry },
    skate: 'L', edge: 'O', dir: 'F' });
  MOVES.outsideInaBauer = {
    name: 'Outside Ina Bauer',
    note: 'outside Ina Bauer: LFO in front and RBI behind, the blades biting towards each other along a straight line',
    path: [{ kind: 'arc', foot: 'L', edge: 'O', dir: 'F', sweep: SW, span: 1 }],
    radius: RAD, duration: 3.2, turnout: { out: 99, why: 'an Ina Bauer turns each foot out about ninety degrees, and the outside one turns the hips a little further' },
    deepEdge: REAR,
    tracks: [{ foot: 'R', from: 0, to: 1, radius: RAD,
               path: [{ kind: 'arc', foot: 'R', edge: 'I', dir: 'B', sweep: SW, span: 1 }] }],
    keys: [
      OB(0.00, 'The front blade on its outside edge, the back on its inside edge, biting towards each other', 0, 8, [70, 10, 16], 3, 2, 0),
      OB(0.50, 'The hips turned a little, the shoulders held back over the line', -1, 11, [72, 10, 16], 0, 2.9, -4.1),
      OB(1.00, 'Travelling straight, the hip between the feet', 0, 9, [70, 10, 16], -3, 3.8, 0),
    ]};
  /* the back foot is where its track has it */
  const m = MOVES.outsideInaBauer, probe = { ...m, keys: m.keys.map(x => ({ ...x, LH: x.sh, RH: x.sh })) };
  for (const run of trackRuns(probe)) for (const k of m.keys) if (k.t > 0) { const q = trackedAt(run, k.t);
    k.R = { ...k.R, t: +q.t.toFixed(2), n: +q.n.toFixed(2), yaw: +q.yaw.toFixed(2) }; }
}
/* THE BACK CAMEL AND THE FLYING CAMEL — 18/12/2026, checked against coaches' public
   material (the guidance only): a flying camel takes off from a forward outside edge, with
   no three turn first and the free leg behind on the entry edge, and lands in a back camel.

   The back camel is the camel spin carried onto the right back outside edge. LBI and RBO
   turn the same way round, so the camel's path and every position on it serve unchanged;
   the skating foot becomes the right and the free foot the left, kept on its own side of
   the body (n mirrored). The flying camel is drawn below (THE FLYING CAMEL, from a coach's video).

   WHAT THE FLYING CAMEL HAS TAUGHT, 18/12/2026, two sessions. (1) The lurch was speed: the
   waltz jump is drawn at about 1.1 m/s and the camel's entrance arc at about 4.8. Laying
   the waltz jump's take-off and flight positions on a path of the entrance's speed (an LFO
   arc, a straight flight, a short 220 cm RBO arc easing into the 110 cm one) passes
   continuity's path checks. (2) What is left is the free leg rising from the landing into
   the camel. A straight leg behind with the foot flexed goes past freefoot's 60° below about
   43° from vertical; the camel's own bent-knee shape, lowered, goes past it above about 64°;
   pointing the straight leg's toe to the boot's 30° did not close the gap. SOLVED the same
   evening: the free leg could not turn out at the hip (rig-math.js, freeTurnFace), and the
   flight was the waltz jump's, upright, where the coach's is the forward camel's.
   Verified against a coach: NO. */
{
  const C = MOVES.camelSpin, side = f => f && { ...f, n: -f.n };
  MOVES.backCamelSpin = {
    ...C, name: 'Back camel spin',
    note: 'right back outside edge: the free leg back at hip height, the arms gathering in',
    path: C.path.map(g => ({ ...g, foot: 'R', edge: 'O' })),
    keys: C.keys.map(k => ({ ...copyKey(k), R: k.L, L: side(k.R), skate: 'R', edge: 'O',
      ph: k.ph.replace('Back inside edge', 'Back outside edge') })),
  };
}
/* THE LAYBACK SPIN — 18/12/2026, from Martyn's screenshots of a coach's video (the guidance
   only). The upright spin's entrance, centring and wind-up; in between, held for its
   centred arcs (three revolutions), the layback: the skating leg straight, the free leg
   bent with the knee turned out and the foot raised behind at about the height of the
   skating knee, the back arched from its middle so the shoulders and head drop behind, the
   arms up over the head. The hips come forward over the blade as the shoulders go back
   (balance.mjs). The ISU counts it an upright position. Verified against a coach: NO. */
{
  const U = MOVES.uprightSpin, k0 = U.keys;
  const at = t => k0.find(k => Math.abs(k.t - t) < 0.002);
  const centred = at(0.3353), held = at(0.7759);
  /* hipYaw 180 here: the skater faces -t, so behind is +t. */
  const lay = (t, ph, frac) => {
    const k = copyKey(centred), z = k.hipZ;
    const spine = P(4 * frac, 0, z + 26);
    return { ...k, t, ph, arm: [26 + 20 * (1 - frac), -8 * frac, 20 - 52 * frac],
      spine, sh: P(26 * frac, 0, z + 52 - (13) * frac),
      L: { ...k.L, t: k.L.t - (-6) * frac },
      R: { ...P(k.R.t + (26 - k.R.t) * frac, k.R.n + (-42 - k.R.n) * frac, k.R.z + (48.5 - k.R.z) * frac, 0, 10), turnout: 60 * frac } };
  };
  const keys = [
    ...k0.filter(k => k.t <= 0.3354).map(copyKey),
    lay(0.45, 'Arching back from the middle of the spine, the free leg rising behind', 0.6),
    lay(0.55, 'Layback - the head and shoulders behind, the arms over the head', 1),
    lay(0.7759, 'Held - laid back, spinning', 1),
    ...k0.filter(k => k.t >= 0.9199).map(copyKey),
  ];
  /* No faster while laid back: the body is opened out, so the second centred arc holds the
     first's rate (gather.mjs), and every key is re-timed onto the new arc boundaries. */
  const bnd = path => { let c = 0; const tot = path.reduce((x, g) => x + g.span, 0); return [0, ...path.map(g => (c += g.span) / tot)]; };
  const path = U.path.map((g, i) => i === 3 ? { ...g, rate: 1.8, span: g.sweep / 360 / 1.8 } : g);
  const ob = bnd(U.path), nb = bnd(path);
  const re = t => { const i = Math.min(ob.length - 2, ob.findIndex((b, j) => t <= ob[j + 1] + 1e-9));
    return +(nb[i] + (t - ob[i]) / (ob[i + 1] - ob[i]) * (nb[i + 1] - nb[i])).toFixed(5); };
  for (const k of keys) k.t = re(k.t);
  MOVES.laybackSpin = { ...U, name: 'Layback spin', path, duration: +path.reduce((x, g) => x + g.span, 0).toFixed(2),
    turnout: { out: 70, why: 'in a layback the free leg is turned out at the hip, the knee to the side, as a trained skater holds it' },
    note: 'back inside edge: entered, centred, laid back with the free leg raised behind, wound up and stepped out',
    keys };
}
/* END LAYBACK */
/* THE ATTITUDE SPIN — 23/12/2026, off a coach's video. The layback's entrance, centring, rates
   and way out, with the body upright: the free thigh lifted behind and turned out, the knee
   bent, the knee and the foot at one height with the shin across behind. The right arm is over
   the head and the left out to the side. Drawn with the knee below the hip, where a learner's
   is. Above it the position would be a camel by the ISU's definition.
   Verified against a coach: NO. */
{
  const B = MOVES.laybackSpin, held = k => /laid back|^Layback|^Arching/.test(k.ph);
  const att = (k, frac, ph) => {
    const c = B.keys.find(q => /^Centred/.test(q.ph)), mix = (a, b) => +(a + (b - a) * frac).toFixed(2);
    return { ...copyKey(c), t: k.t, ph, hipZ: mix(c.hipZ, 98.5), arm: [mix(54, 62), mix(8, 0), mix(18, 2)], armR: [mix(54, 14), mix(8, 6), mix(18, -52)],
      sh: P(-7 * frac, 0, c.hipZ + 51), L: { ...c.L, t: mix(c.L.t, 2) },
      R: { ...P(mix(c.R.t, 80), mix(c.R.n, 18), mix(c.R.z, 82.5), 0, 10), turnout: 70 * frac } };
  };
  const keys = B.keys.map(k => !held(k) ? copyKey(k)
    : /^Arching/.test(k.ph) ? att(k, 0.55, 'The free leg lifting behind, the knee bending, one arm rising')
    : att(k, 1, /^Layback/.test(k.ph) ? 'Attitude: the knee and foot level behind, one arm over the head' : 'Held: upright, turning in the attitude'));
  /* The free leg stays behind through the entrance (the coach's own point), and comes round the
     right side to the front for the wind-up: straight through under the hip, the boot points
     straight down and has no direction (continuity.mjs). */
  const put = (re, R) => { const k = keys.find(q => re.test(q.ph)); k.R = R; return k; };
  put(/^The circle tightening/, { ...P(38, 2, 26, 0, 10), turnout: 30 });
  { const c = put(/^Centred/, { ...P(56, 6, 44, 0, 10), turnout: 50 }); c.sh = P(-7, 0, 148.5); c.L = { ...c.L, t: 0 }; }
  { const c = put(/^The free leg lifting/, { ...P(70, 13, 64, 0, 10), turnout: 62 }); c.sh = P(-7, 0, 149.5); c.L = { ...c.L, t: 1 }; }
  const h = keys.findIndex(k => /^Held/.test(k.ph)), a0 = keys[h], a1 = keys[h + 1];
  const between = (u, ph, R) => ({ ...copyKey(a0), t: +(a0.t + (a1.t - a0.t) * u).toFixed(5), ph, R,
    arm: [40, 2, 6], armR: [30, 6, -16], sh: P(-2.5, 0, 151.5) });
  keys.splice(h + 1, 0, between(0.34, 'The free leg coming down round the side', { ...P(34, -34, 52, 0, 10), turnout: 60 }),
    { ...between(0.66, 'The free foot coming in to the front', { ...P(-6, -28, 34, 0, 10), turnout: 40 }), sh: P(6, 0, 151.5), L: { ...a0.L, t: -1 }, arm: [32, 2, 10], armR: [30, 4, 8] });
  MOVES.attitudeSpin = { ...B, name: 'Attitude spin',
    turnout: { out: 70, why: 'in an attitude the free leg is turned out at the hip, the knee to the side, as a trained skater holds it' },
    note: 'back inside edge: entered, centred, held upright with the free leg bent behind, wound up and stepped out', keys };
}
/* END ATTITUDE */
/* THE BIELLMANN SPIN — 18/12/2026. The ISU's singles and pairs handbooks take the Biellmann
   position after a layback (a level feature once the layback's revolutions are done) and
   count it as an upright spin, category UB; U.S. Figure Skating's rulebook says what it is:
   the free foot pulled by one or both hands from behind to above the head, towards the top of
   the head and close to the axis. So the layback spin, held for a revolution less, then:
   - THE CATCH AND THE PULL, one revolution claiming no position: the right hand reaches back
     for the free blade as the leg rises behind, both hands take it, and the torso comes up out
     of the layback, leaning a little forward with the back still arched, while the blade is
     drawn up behind the head.
   - THE BIELLMANN, two revolutions: the free leg straight up behind the body, the blade above
     the top of the head and over the axis, both hands holding it.
   - The layback's wind-up and exit, after the leg is let go.
   THE HANDS ON THE BLADE ARE NEW FOR THE RIG: authored hands (PH) put where the free blade
   is, and arms.mjs reads them for reach like any other. Nothing ties a hand to a foot; the
   keys put them in the same place, and BLADE_GRIP is how far from the blade's marker the
   hands close round it. Verified against a coach: NO. */
{
  const bnd = m => { let c = 0; const tot = m.path.reduce((x, g) => x + g.span, 0); return [0, ...m.path.map(g => (c += g.span) / tot)]; };
  const B = MOVES.laybackSpin, ob = bnd(B);
  const seg = (b, t) => { const i = Math.min(b.length - 2, b.findIndex((x, j) => t <= b[j + 1] + 1e-9)); return [i, (t - b[i]) / (b[i + 1] - b[i])]; };
  /* Layback arcs 0..3 kept (3 shortened to one revolution); then the catch, the Biellmann,
     and the layback's wind-up and exit. Rates rise as the body closes towards the axis. */
  const path = [
    ...B.path.slice(0, 3).map(g => ({ ...g })),
    { ...B.path[3], sweep: 360, span: 360 / 360 / 1.8 },
    { kind: 'arc', foot: 'L', edge: 'I', dir: 'B', sweep: 360, radius: B.path[3].radius ?? 12, rate: 1.9, span: 1 / 1.9 },
    { kind: 'arc', foot: 'L', edge: 'I', dir: 'B', sweep: 720, radius: B.path[3].radius ?? 12, rate: 2.4, span: 2 / 2.4, position: 'upright' },
    /* Letting go (no position), then two revolutions upright and opened out: the body opens,
       so it turns slower (gather.mjs), and the wind-up after it has something to gather
       from. A Biellmann is more compact than any wind-up, so the wind-up cannot follow it
       directly and still be one. */
    { kind: 'arc', foot: 'L', edge: 'I', dir: 'B', sweep: 270, radius: B.path[3].radius ?? 12, rate: 2.1, span: 0.75 / 2.1 },
    { kind: 'arc', foot: 'L', edge: 'I', dir: 'B', sweep: 720, radius: B.path[3].radius ?? 12, rate: 1.9, span: 2 / 1.9, position: 'upright' },
    { ...B.path[4] },
    { ...B.path[5] },
  ];
  const nb = bnd({ path });
  const OLD = [0, 1, 2, 3, 8, 9];                                   // old segment -> new
  const keys = B.keys.map(k => { const [i, f] = seg(ob, k.t), j = OLD[i];
    return { ...copyKey(k), t: +(nb[j] + f * (nb[j + 1] - nb[j])).toFixed(5) }; });
  const held = keys.find(k => /^Held - laid back/.test(k.ph));
  const iHeld = keys.indexOf(held);
  const T = (i, f) => +(nb[i] + f * (nb[i + 1] - nb[i])).toFixed(5);
  const BLADE_GRIP = 4;
  const z0 = held.hipZ;
  /* hipYaw 180: the skater faces -t, behind is +t; the right side is -n. */
  const up = (t, ph, o) => ({ ...copyKey(held), t, ph, ...o });
  const hands = (f, dn = 0) => ({ LH: PH(f.t - 2, f.n + BLADE_GRIP + dn, f.z - 2), RH: PH(f.t + 2, f.n - BLADE_GRIP, f.z - 2) });
  /* THE KNEE STAYS BENT AND TURNED OUT. A leg straight up behind the body has its knee
     anywhere round the line from hip to foot, and the rig swung it from the side to the
     back in two frames, turning the boot over with it. Kept short of full reach and turned
     out, the knee points to the side all the way up, the way a Biellmann is held, and the
     foot stays behind the axis (+t) so the shin never passes through vertical. */
  const reach = { ...P(46, -22, 110.5, 0, POINTED), turnout: 90 };
  const pull = { ...P(54, -8, 136.5, 0, POINTED), turnout: 100 };
  const top = { ...P(18, 4, 176.5, 0, POINTED), turnout: 100 };
  const extra = [
    up(T(4, 0.35), 'Reaching back: the free leg rising behind, the right hand taking the blade', {
      spine: P(4, 0, z0 + 26), sh: P(14, 0, z0 + 46), R: reach,
      LH: PH(-6, 26, 180.5), RH: PH(reach.t, reach.n - BLADE_GRIP, reach.z + 2) }),
    up(T(4, 0.7), 'Both hands on the blade, drawing it up behind the head as the torso comes up', {
      spine: P(2, 0, z0 + 26), sh: P(6, 0, z0 + 48), R: pull, ...hands(pull) }),
    up(T(5, 0), 'The Biellmann: the free foot above the head, close to the axis', {
      spine: P(-1, 0, z0 + 25), sh: P(-16, 0, z0 + 47), R: top, ...hands(top) }),
    up(T(5, 1), 'Held: spinning in the Biellmann', {
      spine: P(-1, 0, z0 + 25), sh: P(-16, 0, z0 + 47), R: top, ...hands(top) }),
    up(T(6, 0.22), 'Letting go: the free leg coming down behind the way it went up', {
      spine: P(0, 0, z0 + 26), sh: P(-10, 0, z0 + 49), R: pull, ...hands(pull) }),
    up(T(6, 0.6), 'Letting go: the free leg coming down behind, the arms opening', {
      spine: P(0, 0, z0 + 26), sh: P(-2, 0, z0 + 50), R: { ...P(26, -32, 82.5, 0, POINTED), turnout: 50 }, arm: [50, 6, 18] }),
    up(T(7, 0), 'Upright, opened out, the free leg turned out behind', {
      spine: undefined, sh: P(0, 0, z0 + 50), R: { ...P(14, -28, 42.5, 0, 0), turnout: 30 }, arm: [54, 8, 18] }),
    up(T(7, 1), 'Held upright, opened out, before the wind-up', {
      spine: undefined, sh: P(0, 0, z0 + 50), R: { ...P(14, -28, 42.5, 0, 0), turnout: 30 }, arm: [54, 8, 18] }),
  ].map(k => { if (!k.LH) { delete k.LH; delete k.RH; } if (!k.spine) delete k.spine; return k; });
  keys.splice(iHeld + 1, 0, ...extra);
  const duration = +path.reduce((x, g) => x + g.span, 0).toFixed(2);
  MOVES.biellmannSpin = { ...B, name: 'Biellmann spin', path, keys, duration,
    frames: Math.round((B.frames ?? 320) / B.duration * duration),
    turnout: { out: 100, why: 'a Biellmann is held with the hip fully open, the knee of the raised leg pointing out to the side and a little behind' },
    note: 'back inside edge: entered, laid back, the free blade caught and pulled above the head, wound up and stepped out' };
}
/* END BIELLMANN */
/* THE CHARLOTTE — 18/12/2026. A spiral folded forward. The ISU's synchronized difficulty
   groups list it among the moves a choreographic series may use; U.S. Figure Skating's
   rulebook gives the geometry: a glide forward or backward on an edge or a flat, the body
   bent forward at least 135 degrees from upright so the head and chest are close to the
   supporting leg, both legs straight, the free leg extended behind and held at least 135
   degrees from it, supported or not.

   Drawn on the spiral's left forward outside edge, from the spiral: the spiral's entry and
   its held line, then the fold, the torso going down towards the skating leg while the
   free leg rises behind on its arc about the hip, straight, to about 140 degrees from the
   skating leg (157 until 23/12/2026: a near split, which is what a flexible skater reaches and
   not what a general skater is working towards; the rulebook's line is 135). The torso folds to about 145 degrees from upright, rounded through the
   middle of the back (`spine`). Supported: both hands take the skating leg at the shin,
   which is the commonest form; an unsupported one has the arms free.

   The free foot rises behind the hip (-t, forward is +t) and never through vertical, for
   the same reason as the Biellmann's: a shin pointing straight up gives the boot no side to
   fall to. Verified against a coach: NO. */
{
  const S = MOVES.spiral, sk = S.keys, held = sk[sk.length - 1];
  const fold = { hipZ: 98.5, hipYaw: -6, shYaw: -10, spine: P(14, 0, 83.5), sh: P(29, 0, 58.5),
    L: P(0, 14, 0), skate: 'L', edge: 'O', dir: 'F' };
  const hands = { LH: PH(4, 20, 34), RH: PH(4, 8, 34) };
  MOVES.charlotte = {
    name: 'Charlotte',
    note: 'held position · the body folded forward to the skating leg, the free leg high behind',
    path: [{ kind: 'arc', foot: 'L', edge: 'O', dir: 'F', sweep: 190 }],
    radius: 170, duration: 6.4,
    keys: [
      { ...copyKey(sk[0]), t: 0 },
      { ...copyKey(held), t: 0.24, ph: 'The spiral: the free leg above the hip' },
      { ...fold, t: 0.46, ph: 'Folding forward, the free leg rising behind', spine: P(18, 0, 95.5), sh: P(40, 0, 91.5),
        R: P(-83, -3, 156.5, 0, POINTED), arm: [40, 30, 20] },
      { ...fold, t: 0.64, ph: 'The Charlotte: the chest to the skating leg, the free leg high behind',
        R: P(-64, -4, 176.5, 0, POINTED), ...hands },
      { ...fold, t: 1, ph: 'Held, the hands on the skating leg', R: P(-64, -4, 176.5, 0, POINTED), ...hands },
    ] };
}
/* END CHARLOTTE */
/* THE BACKWARD SPIRAL — 23/12/2026, off a coach's video of spirals on all four edges. The
   spiral's held shape facing the other way, on a right back outside edge, risen into from a
   backward glide; `~inside` is the left back inside edge. The hip and shoulder of the lifted
   leg open a little, which is what puts the skater on the edge. Verified against a coach: NO. */
{
  const rise = (sk, edge, open) => {
    const fr = sk === 'R' ? 'L' : 'R', d = sk === 'R' ? 1 : -1;
    const k = (t, ph, hipZ, o, sh, foot, arm) => ({ t, ph, hipZ, hipYaw: 180 + d * o, shYaw: 180 + d * (o + 8) * 1, sh, arm,
      [sk]: P(0, foot[0], 0, 0), [fr]: { ...P(foot[1], foot[2] * d, foot[3], 0, foot[4]), turnout: foot[5] }, skate: sk, edge, dir: 'B' });
    return [
      k(0, 'Gliding back on the edge, the free leg stretched behind', 94, 2, P(-6, 0, 146), [13, 70, 0, 30, 0, 35], [62, 6, 16]),
      k(0.16, 'The free leg lifting from the hip, the chest coming forward', 94, 4, P(-14, 0, 143), [13, 88, -1, 58, 0, 45], [64, 8, 16]),
      k(0.30, 'The free leg rising through the height of the hip', 94, 6, P(-22, 0, 137), [13, 96, -2, 90, 0, 45], [66, 10, 18]),
      k(0.46, 'The spiral: the free leg above the hip, the back strong', 94, 8, P(-32, 0, 126), [14, 98, -2, 116, 10, 35], [66, 12, 20]),
      k(1, 'Held on the edge, travelling backwards', 94, 8, P(-34, 0, 124), [14, 98, -2, 119, 10, 35], [66, 12, 20]),
    ];
  };
  const make = (sk, edge, name, note) => ({ name, note, path: [{ kind: 'arc', foot: sk, edge, dir: 'B', sweep: 170 }], radius: 165, duration: 5.4,
    turnout: { out: 60, why: 'the free leg of a spiral is turned out at the hip' }, keys: rise(sk, edge) });
  const make2 = (...a) => straighten(make(...a));
  MOVES.backwardSpiral = make2('R', 'O', 'Backward spiral', 'held position · right back outside edge, the free leg above the hip');
  MOVES['backwardSpiral~inside'] = make2('L', 'I', 'Backward inside spiral', 'held position · left back inside edge, the free leg above the hip');
  VARIANTS.backwardSpiral = { label: 'Edge', list: [{ id: '', name: 'Outside' }, { id: 'inside', name: 'Inside' }] };
}
/* END BACKWARD SPIRAL */
/* FALLING AND GETTING UP — 18/12/2026. Ice Skating Australia and KiwiSkate: sink into a dip
   with the arms in, sit down to one side of the bottom, roll forwards onto hands and knees,
   bring the feet up, stand. Martyn's coach, the same order with the detail of the getting up
   (the guidance only): fall to the side onto the hip, never backwards; then one knee and a
   hand on the ice and one foot flat, and push up from that knee with a hand on it.

   It needed two contacts the rig did not have (rig-math.js, *a body on the ice*): the seat,
   and a knee on the ice. Drawn falling to the left from a slow two-foot glide; every pose is
   facing the way the skater was going, which is the "roll forwards" of both documents.
   - the glide and the dip, the hands coming in to the chest
   - sitting down to the left: the hip goes down and a little to the side of the feet,
     which stay on the ice and so travel inwards hip-relative (+n); no further than the
     sole's edge while the skater is still on the blades (lean.mjs)
   - seated, the knees up and the blades on the ice in front (seat, no reference blade)
   - rolling forwards over the feet, then on hands and knees (both knees on the ice)
   - the right foot up flat between the hands; the right hand onto the right knee
   - pushing up from it, the right blade the reference again, the left knee leaving the ice
   - standing on two feet.
   THE HANDS GO DOWN BEFORE THE SEAT COMES UP and stay where they went until the left hand
   leaves for the push: a hand on the ice (rig-math.js) is what holds the roll, between the
   seat and the knees. They are written at one place, hip-relative, because the hip barely
   travels once the skater is down, and twofoot.mjs holds them still on the ice.
   Verified against a coach: guidance from one video, not the pose. */
{
  const HZ = 96, chest = (t, n, z) => ({ LH: PH(t, n - 9, z), RH: PH(t, n + 9, z) });
  const base = { hipYaw: 0, shYaw: 0, dir: 'F', edge: null };
  const KN = (t, n, z) => ({ ...P(t, n, z, 0, 0), onIce: 'knee' });
  const DOWN = { LH: { ...PH(46, -16, 2), ice: true }, RH: { ...PH(46, 16, 2), ice: true } };
  MOVES.fallingAndGettingUp = {
    name: 'Falling and getting up',
    note: 'a dip, sitting down to the left, onto hands and knees, one foot up, pushing up from the knee, standing',
    path: [{ kind: 'line', len: 150, span: 1.6 }, { kind: 'line', len: 40, span: 1.0 }, { kind: 'line', len: 3, span: 7.4 }],
    radius: 200, duration: 10,
    /* 160 frames a second, five times the default: a boot going down onto a kneel and
       coming off it turns through near vertical in a fraction of a second, and the top
       view's heading is only smooth there if the frames are close together. */
    frames: 1600,
    keys: [
      { ...base, t: 0, ph: 'Gliding on two feet', hipZ: HZ, sh: P(-1, 0, 148),
        L: P(0, -7, 0, -0.5), R: ON(0, 7, 0, -0.5), skate: 'L' },
      { ...base, t: 0.08, ph: 'Bending the knees, the hands coming in to the chest', hipZ: 80, sh: P(8, 0, 128),
        L: P(20, -7, 0, -0.5), R: ON(20, 7, 0, -0.5), skate: 'L', ...chest(22, 0, 120) },
      { ...base, t: 0.16, ph: 'Down in the dip, the arms in', hipZ: 64, sh: P(14, 0, 112),
        L: P(30, -7, 0, -0.5), R: ON(30, 7, 0, -0.5), skate: 'L', ...chest(28, 0, 104) },
      { ...base, t: 0.26, ph: 'Sitting down to the left side, not backwards', hipZ: 34, shYaw: -6, sh: P(6, -6, 82),
        L: P(36, 0, 0, -0.5), R: ON(36, 14, 0, -0.5), skate: 'L', ...chest(18, -4, 74) },
      { ...base, t: 0.34, ph: 'Sitting on the ice, on the left hip', hipZ: 12, shYaw: -8, sh: P(-6, -6, 60),
        L: ON(17, -7, 0, -0.5), R: ON(17, 13, 0, -0.5), skate: null, seat: true, ...chest(6, -6, 52) },
      { ...base, t: 0.42, ph: 'Sitting, the knees up and the arms in', hipZ: 12, shYaw: -8, sh: P(-6, -6, 60),
        L: ON(17, -7, 0, -0.5), R: ON(17, 13, 0, -0.5), skate: null, seat: true, ...chest(6, -6, 52) },
      { ...base, t: 0.44, ph: 'Leaning forward, both hands down on the ice beyond the feet', hipZ: 12, shYaw: -4, sh: P(24, -2, 50),
        L: ON(17, -7, 0, -0.5), R: ON(17, 13, 0, -0.5), skate: null, seat: true, ...DOWN },
      /* THE ROLL (19/12/2026): the knees come down under the hips as the feet fold back behind
         them, held up by the hands. The key here had the legs folded up in front with the knees
         above the shoulders, which drew as a tangle in the back view. */
      { ...base, t: 0.455, ph: 'Leaning onto the hands, the feet lifting off the ice', hipZ: 18, sh: P(32, 0, 46),
        L: P(26, -14, 14, 0, 0), R: P(26, 20, 14, 0, 0), skate: null, ...DOWN },
      { ...base, t: 0.47, ph: 'Rolling forwards onto the hands, the feet coming back under', hipZ: 30, sh: P(38, 0, 46),
        L: P(-14, -28, 24, 0, 0), R: P(-14, 28, 24, 0, 0), skate: null, ...DOWN },
      { ...base, t: 0.50, ph: 'Rolling forwards onto the hands, the knees coming down under the hips', hipZ: 46, sh: P(44, 0, 52),
        L: P(-50, -9, 26, 0, 0), R: P(-50, 9, 26, 0, 0), skate: null, ...DOWN },
      { ...base, t: 0.58, ph: 'On hands and knees', hipZ: 48, sh: P(46, 0, 52),
        L: KN(-54, -9, 20), R: KN(-54, 9, 20), skate: null, ...DOWN },
      /* The knee leaves the ice before the blade takes it: two different contacts are not
         one, and a contact carried across a span stays where the span leaves it. */
      { ...base, t: 0.62, ph: 'The right knee lifting, the foot coming forward', hipZ: 50, sh: P(46, 0, 54),
        L: KN(-54, -9, 20), R: { ...P(30, 9, 12, 0, 0), turnout: 40 }, skate: null, ...DOWN },
      { ...base, t: 0.66, ph: 'The right foot up, flat on the ice between the hands', hipZ: 50, sh: P(44, 0, 56),
        L: KN(-54, -9, 20), R: ON(34, 8, 0, -0.5), skate: null, ...DOWN },
      { ...base, t: 0.74, ph: 'The left knee and left hand on the ice, the right hand on the right knee', hipZ: 50, sh: P(38, 0, 66),
        L: KN(-54, -9, 20), R: ON(34, 8, 0, -0.5), skate: null, LH: DOWN.LH, RH: PH(42, 8, 54) },
      { ...base, t: 0.79, ph: 'Pressing down on the right knee, the left hand leaving the ice', hipZ: 50, sh: P(32, 0, 78),
        L: KN(-54, -9, 20), R: ON(34, 8, 0, -0.5), skate: 'R', LH: PH(44, -20, 30), RH: PH(40, 8, 54) },
      { ...base, t: 0.815, ph: 'Rising on the right foot, the left foot swinging through', hipZ: 67, sh: P(25, 0, 104),
        L: { ...P(8, -9, 28, 0, 0), turnout: 40 }, R: ON(30, 7, 0, -0.5), skate: 'R', LH: PH(34, -22, 76), RH: PH(36, 8, 53) },
      { ...base, t: 0.84, ph: 'Pushing up from the right knee, the left foot coming forward', hipZ: 74, sh: P(20, 0, 116),
        L: P(26, -9, 10, 0, 0), R: P(24, 6, 0, -0.5), skate: 'R', LH: PH(28, -22, 92), RH: PH(34, 8, 53) },
      { ...base, t: 0.92, ph: 'Standing up, the left blade down beside the right', hipZ: 90, sh: P(4, 0, 140),
        L: ON(2, -7, 0, -0.5), R: P(2, 7, 0, -0.5), skate: 'R' },
      { ...base, t: 1, ph: 'Standing on two feet', hipZ: HZ, sh: P(-1, 0, 148),
        L: ON(0, -7, 0, -0.5), R: P(0, 7, 0, -0.5), skate: 'R' },
    ] };
}
/* NO TOP VIEW (19/12/2026, Martyn): a skater sitting, rolling and kneeling is not
   travelling, and seen from above a boot stood on its toe has no heading to draw. A move
   may name the views it is drawn in (`views`); the page and every checker that walks the
   views read it through viewsOf. */
MOVES.fallingAndGettingUp.views = ['side', 'rear'];
/* END FALLING */
/* KNEE SLIDE — 20/12/2026, Martyn: slides across the ice, on the knee contact the fall added
   (rig-math.js, *a body on the ice*). From a glide on two feet the skater sinks low, rolls one
   foot up onto its toe and draws it back along the ice under the body until the knee is down
   (the TOE DRAG, `drag` on a pick, rig-math.js lpP: a toe on the ice that slides with the
   skater, added the same night for this), then the other; the weight moves back onto the knees
   and the slide runs on the knees and shins, the body tall and then leaning back with the arms
   open. Up the way the fall comes up: one foot forward flat, a hand on that knee, a push.
   `kneeSlide~one` is the same slide on one knee, the other blade running in front.
   The first version (the same evening) lifted the foot and put the knee down through the air:
   a free boot behind a low hip is square to a shin that points down, and its toe passed up to
   13 cm through the ice. Skaters draw the foot back on its toe, and now the rig can.
   Verified against a coach: NO. */
{
  const base = { hipYaw: 0, shYaw: 0, dir: 'F', edge: null };
  /* A kneeling boot takes its direction from the shin, not its pitch, so the pitch on a knee
     key is never read for the kneel; written as the toe drag's own (85), it is what the span
     from the drag to the kneel interpolates through, and the toe stays pointed down at the
     ice the whole way instead of flattening to a level boot on its way to the knee. */
  const KN = (t, n, z) => ({ ...P(t, n, z, 85, 0), onIce: 'knee' });
  const TOE = (t, n, pitch) => ({ ...PICK(t, n, 0, pitch), dir: 'F', drag: true });
  const LROLL = -74;
  const open = u => ({ arm: [62, 6 - 6 * u, 18 - 46 * u] });
  const glide = [
    { ...base, t: 0, ph: 'Gliding on two feet, knees soft', hipZ: 94, sh: P(-1, 0, 146),
      L: P(0, -7, 0, -0.5), R: ON(0, 7, 0, -0.5), skate: 'L' },
    { ...base, t: 0.08, ph: 'Sinking: the knees bending, the arms forward', hipZ: 76, sh: P(10, 0, 124),
      L: P(18, -7, 0, -0.5), R: ON(18, 7, 0, -0.5), skate: 'L', arm: [58, 22, 24] },
    { ...base, t: 0.15, ph: 'Low over the feet, the weight on the left blade', hipZ: 60, sh: P(14, 0, 108),
      L: P(28, -6, 0, -0.5), R: ON(26, 7, 0, -0.5), skate: 'L', arm: [58, 22, 24] },
    { ...base, t: 0.17, ph: 'The right heel lifting, the toe on the ice', hipZ: 59, sh: P(13, 0, 107),
      L: P(29, -6, 0, -0.5), R: TOE(16, 7, 50), skate: 'L', arm: [58, 20, 22] },
    { ...base, t: 0.20, ph: 'The right toe drawn back along the ice, the knee going down', hipZ: 53, sh: P(11, 0, 101),
      L: P(31, -6, 0, -0.5), R: TOE(-28, 8, 85), skate: 'L', arm: [60, 18, 22] },
    { ...base, t: 0.23, ph: 'The right knee down on the ice under the hip', hipZ: 50, sh: P(8, 0, 99),
      L: P(33, -5, 0, -0.5), R: KN(-54, 9, 20), skate: 'L', arm: [60, 14, 20] },
  ];
  const up = (t0, L, R, extra = {}) => [
    { ...base, t: t0, ph: 'Upright again as the slide stops', hipZ: 50, sh: P(10, 0, 99), L, R, ...extra, arm: [60, 16, 24] },
  ];
  /* both knees */
  const KK = { hipZ: 50, L: KN(-54, -9, 20), R: KN(-54, 9, 20), skate: null };
  const both = [
    ...glide,
    { ...base, t: 0.26, ph: 'The weight onto the knee, the left heel lifting', hipZ: 50, sh: P(6, 0, 99),
      L: TOE(16, -7, 50), R: KN(-54, 9, 20), skate: null, arm: [62, 12, 18] },
    { ...base, t: 0.29, ph: 'The left toe drawn back along the ice', hipZ: 50, sh: P(4, 0, 99),
      L: TOE(-28, -8, 85), R: KN(-54, 9, 20), skate: null, arm: [62, 8, 14] },
    { ...base, ...KK, t: 0.32, ph: 'Both knees on the ice: sliding', sh: P(2, 0, 100), ...open(0) },
    { ...base, ...KK, t: 0.42, ph: 'Sliding on the knees and shins, the body tall', sh: P(-2, 0, 101), ...open(0.5) },
    { ...base, ...KK, t: 0.52, ph: 'Leaning back, the arms opening up and out', sh: P(-14, 0, 97), ...open(1) },
    { ...base, ...KK, t: 0.60, ph: 'Held back as the slide runs out', sh: P(-15, 0, 97), ...open(1) },
    { ...base, ...KK, t: 0.66, ph: 'Upright again as the slide stops', sh: P(4, 0, 100), ...open(0.3) },
    /* The foot comes round low and wide of the other knee, well ahead of the shin (22/12/2026,
       Martyn): brought straight through under the hip it folded the leg so far that the boot was
       drawn tipped forward off the shin, the leg coming out of its back. */
    { ...base, t: 0.683, ph: 'The right knee lifting, the foot coming round beside the other knee', hipZ: 50, sh: P(11, 0, 99),
      L: KN(-54, -9, 20), R: { ...P(-14, 34, 20, 0, 0), turnout: 20 }, skate: null, arm: [60, 11, 14] },
    { ...base, t: 0.712, ph: 'The right foot swinging forward', hipZ: 50, sh: P(18, 0, 96),
      L: KN(-54, -9, 20), R: { ...P(40, 16, 10, 0, 0), turnout: 10 }, skate: null, arm: [60, 16, 24] },
    { ...base, t: 0.74, ph: 'The right foot flat on the ice in front, the right hand on the knee', hipZ: 50, sh: P(24, 0, 90),
      L: KN(-54, -9, 20), R: ON(34, 8, 0, -0.5), skate: null, LH: PH(30, -22, 60), RH: PH(42, 8, 54) },
    { ...base, t: 0.79, ph: 'Pressing down on the right knee', hipZ: 50, sh: P(30, 0, 80),
      L: KN(-54, -9, 20), R: ON(34, 8, 0, -0.5), skate: 'R', LH: PH(44, -20, 30), RH: PH(40, 8, 54) },
    { ...base, t: 0.815, ph: 'Rising on the right foot, the left foot swinging through', hipZ: 67, sh: P(25, 0, 104),
      L: { ...P(8, -9, 28, 0, 0), turnout: 40 }, R: ON(30, 7, 0, -0.5), skate: 'R', LH: PH(34, -22, 76), RH: PH(36, 8, 53) },
    { ...base, t: 0.84, ph: 'Pushing up, the left foot coming forward', hipZ: 74, sh: P(20, 0, 116),
      L: P(26, -9, 10, 0, 0), R: P(24, 6, 0, -0.5), skate: 'R', LH: PH(28, -22, 92), RH: PH(34, 8, 53) },
    { ...base, t: 0.92, ph: 'Standing up, the left blade down beside the right', hipZ: 90, sh: P(4, 0, 140),
      L: ON(2, -7, 0, -0.5), R: P(2, 7, 0, -0.5), skate: 'R' },
    { ...base, t: 1, ph: 'Standing on two feet', hipZ: 94, sh: P(-1, 0, 146),
      L: ON(0, -7, 0, -0.5), R: P(0, 7, 0, -0.5), skate: 'R' },
  ];
  /* one knee */
  const SL = { hipZ: 50, L: P(33, -5, 0, -0.5), R: KN(-54, 9, 20), skate: 'L' };
  const one = [
    ...glide,
    { ...base, ...SL, t: 0.28, ph: 'The weight moving back onto the knee', sh: P(-2, 0, 100), arm: [62, 6, 10] },
    { ...base, ...SL, t: 0.38, ph: 'Sliding on the knee and shin, the left blade running', sh: P(-6, 0, 99), arm: [62, 2, -6] },
    { ...base, ...SL, t: 0.50, ph: 'Leaning back, the arms opening up and out', sh: P(-14, 0, 97), arm: [60, 0, -26] },
    { ...base, ...SL, t: 0.62, ph: 'Held back as the slide runs out', sh: P(-15, 0, 97), arm: [60, 0, -26] },
    { ...base, ...SL, t: 0.68, ph: 'Upright again over the front foot', sh: P(14, 0, 98), arm: [60, 16, 24] },
    { ...base, ...SL, t: 0.74, ph: 'The left hand on the front knee', sh: P(24, 0, 90), LH: PH(42, -4, 54), RH: PH(30, 22, 60) },
    { ...base, ...SL, t: 0.79, ph: 'Pressing down on the front knee', sh: P(30, 0, 80), LH: PH(40, -4, 54), RH: PH(44, 20, 30) },
    { ...base, t: 0.815, ph: 'Rising on the left foot, the right foot swinging through', hipZ: 67, sh: P(25, 0, 104),
      L: P(30, -5, 0, -0.5), R: { ...P(12, 9, 30, 0, 0), turnout: 40 }, skate: 'L', LH: PH(36, -4, 53), RH: PH(34, 22, 76) },
    { ...base, t: 0.84, ph: 'Pushing up, the right foot coming forward', hipZ: 74, sh: P(20, 0, 116),
      L: P(24, -6, 0, -0.5), R: P(26, 8, 10, 0, 0), skate: 'L', LH: PH(34, -4, 53), RH: PH(28, 22, 92) },
    { ...base, t: 0.92, ph: 'Standing up, the right blade down beside the left', hipZ: 90, sh: P(4, 0, 140),
      L: P(2, -7, 0, -0.5), R: ON(2, 7, 0, -0.5), skate: 'L' },
    { ...base, t: 1, ph: 'Standing on two feet', hipZ: 94, sh: P(-1, 0, 146),
      L: P(0, -7, 0, -0.5), R: ON(0, 7, 0, -0.5), skate: 'L' },
  ];
  const path = [{ kind: 'line', len: 150, span: 1.6 }, { kind: 'line', len: 150, span: 2.4 },
                { kind: 'line', len: 60, span: 2.0 }, { kind: 'line', len: 4, span: 3.0 }];
  MOVES.kneeSlide = { name: 'Knee slide', views: ['side', 'rear'],
    note: 'a two-foot glide, sinking, each toe drawn back until both knees are down, sliding on the knees leaning back, then up',
    path, radius: 200, duration: 9, frames: 1440, keys: both };
  MOVES['kneeSlide~one'] = { name: 'Knee slide on one knee', views: ['side', 'rear'],
    note: 'a two-foot glide, sinking, the right toe drawn back until the knee is down, sliding on it with the left blade running, then up',
    path, radius: 200, duration: 9, frames: 1440, keys: one };
  /* FROM A LUNGE (20/12/2026, Martyn): how skaters say they learnt it, and how a programme
     usually comes into it, out of a drag. The back boot is on its side; the knee bends, the
     boot rolls up onto its toe and draws back on it (the toe drag), and the knee goes down
     where the boot was. Then the one-knee slide, the front blade running. */
  const LG = { hipZ: 50, L: P(33, -5, 0, -0.5), skate: 'L' };
  const lunge = [
    { ...base, ...LG, t: 0, ph: 'In the lunge: the front knee bent deep, the back boot on its side',
      sh: P(4, 0, 102), R: { ...SIDE(-85, 9, 6.34, 15), yaw: -90, turnout: 40 } },
    { ...base, ...LG, t: 0.10, ph: 'Held, the back boot dragging on its side', sh: P(4, 0, 102), R: { ...SIDE(-85, 9, 6.34, 15), yaw: -90, turnout: 40 } },
    { ...base, ...LG, t: 0.17, ph: 'The back knee bending, the boot rolling up onto its toe', sh: P(4, 0, 101), R: TOE(-58, 9, 84) },
    { ...base, ...SL, t: 0.23, ph: 'The back knee down on the ice where the boot was', sh: P(2, 0, 100), arm: [60, 14, 20] },
    ...one.filter(k => k.t > 0.23),
  ];
  MOVES['kneeSlide~lunge'] = { name: 'Knee slide from a lunge', views: ['side', 'rear'],
    note: 'a lunge, the back boot rolling onto its toe and the knee going down, sliding on it with the front blade running, then up',
    path: [{ kind: 'line', len: 170, span: 1.8 }, { kind: 'line', len: 150, span: 2.4 },
           { kind: 'line', len: 60, span: 2.0 }, { kind: 'line', len: 4, span: 3.0 }],
    radius: 200, duration: 9.2, frames: 1472, keys: lunge };
  /* TURNING ON THE KNEES (20/12/2026, Martyn; rebuilt 22/12/2026 against a coach's video).
     The first version put both knees down from a two-foot glide and only then began to turn,
     with nothing to turn it, and leaned back as it went. What skaters do: out of the lunge the
     back knee goes down, and the front leg swings round and drops beside it. That swing is what
     turns the slide, so the turn starts with one knee down and is fastest as the second lands,
     then dies away. The body stays tall over the knees, hips forward: leaning back is how it
     falls over. Anticlockwise, so the left knee is the first down and the right leg swings (the
     lunge above, mirrored): the turn is towards the inside of the gliding foot. Skaters push
     that foot round on the ice, half a swizzle, before it comes in; here it lifts as it goes
     round, because a blade tracking a circle of its own under a turning kneel is not modelled.

     The body is written in its own frame (`swing`, u the share of the turn's time) and turned
     about the hips (reframe, rig-math.js), a key every ten degrees or so, so nothing is
     interpolated across a chord of the circle. It goes once round and gets up facing forward.
     A half turn would get up travelling backwards, which needs the path's direction to change
     under kneeling feet; the rig has no such handover yet, so it waits. */
  const T0 = 0.24, T1 = 0.66, PEAK = 0.25;
  const turned = u => u <= PEAK ? u * u / PEAK : 1 - (1 - u) * (1 - u) / (1 - PEAK);
  const swing = [
    { u: 0,    ph: 'The left knee down, the right leg starting to swing round', sh: P(2, 0, 101), R: ON(33, 5, 0, -0.5), arm: [60, 14, 20] },
    { u: 0.05, ph: 'The right leg swinging out and round, turning the slide', sh: P(1, 0, 101), R: P(40, 14, 9, 0, 0), arm: [62, 10, 14] },
    { u: 0.12, ph: 'The right leg swinging out and round, turning the slide', sh: P(1, 0, 101), R: P(26, 34, 14, 0, 0), arm: [62, 9, 10] },
    { u: 0.18, ph: 'The right leg swinging out and round, turning the slide', sh: P(1, 0, 101), R: P(-4, 38, 20, 0, 0), arm: [62, 8, 7] },
    { u: 0.25, ph: 'The right leg swinging out and round, turning the slide', sh: P(1, 0, 101), R: P(-40, 24, 25, 0, 0), arm: [62, 7, 4] },
    { u: 0.30, ph: 'The right knee down beside the left, still turning', sh: P(1, 0, 101), R: KN(-54, 9, 20), arm: [62, 6, 2] },
    { u: 0.55, ph: 'Turning on both knees, the body tall over them', sh: P(1, 0, 101), R: KN(-54, 9, 20), arm: [62, 2, -14] },
    { u: 0.85, ph: 'The turn dying away as the slide runs out', sh: P(2, 0, 101), R: KN(-54, 9, 20), arm: [62, 4, 0] },
    { u: 1,    ph: 'Round, facing forward again', sh: P(4, 0, 100), R: KN(-54, 9, 20), arm: [62, 4, 4] },
  ];
  const kneeTurn = (deg, swing, rise) => {
    const mix = (x, y, f) => x + (y - x) * f;
    const at = u => {
      let i = 0; while (i < swing.length - 2 && swing[i + 1].u <= u + 1e-9) i++;
      const a = swing[i], b = swing[i + 1], f = Math.min(1, Math.max(0, (u - a.u) / (b.u - a.u)));
      const last = f > 1 - 1e-9, src = last ? b : a;
      const pt = (p, q) => ({ ...(last ? q : p), t: mix(p.t, q.t, f), n: mix(p.n, q.n, f), z: mix(p.z, q.z, f), pitch: mix(p.pitch, q.pitch, f) });
      return { ...base, hipZ: 50, ph: src.ph, sh: pt(a.sh, b.sh), L: KN(-54, -9, 20), R: pt(a.R, b.R), skate: null,
        arm: a.arm.map((v, j) => mix(v, b.arm[j], f)) };
    };
    /* the times: every authored one, and enough between that no step turns more than ten degrees */
    const us = [];
    for (let i = 0; i < swing.length - 1; i++) {
      const u0 = swing[i].u, u1 = swing[i + 1].u, n = i ? Math.max(1, Math.ceil(deg * (turned(u1) - turned(u0)) / 10)) : 1;   // the lift is one span, so the blade leaves the ice as a handover
      for (let j = 0; j < n; j++) us.push(u0 + (u1 - u0) * j / n);
    }
    us.push(1);
    const out = us.map(u => ({ ...reframe(at(u), deg * turned(u)), t: +(T0 + (T1 - T0) * u).toFixed(5) }));
    const into = mirrorMove({ path: [], keys: lunge.filter(k => k.t <= 0.23) }).keys;
    const after = rise.filter(k => k.t > T1).map(k => ({ ...reframe(copyKey(k), deg), t: k.t }));
    return [...into, ...out, ...after];
  };
  MOVES['kneeSlide~spin'] = { name: 'Knee slide turning once round', views: ['side', 'rear'],
    note: 'out of a lunge, the left knee down and the right leg swinging round to turn the slide, once round on both knees with the body tall, then up',
    path: MOVES['kneeSlide~lunge'].path, radius: 200, duration: 9.2, frames: 1472, keys: kneeTurn(360, swing, both) };
  /* ON ONE KNEE, THE OTHER LEG STRETCHED OUT TO THE SIDE — 22/12/2026, from video of a coach
     teaching it and three more skaters doing it in programmes. The same way in and the same
     push, but the right leg goes on out to the side and stays there while the slide turns, then
     comes round in front to land flat, and the skater is back in the lunge to push up from. The
     foot is drawn just clear of the ice; skaters let it skim. */
  const OUT = [14, 74, 13, 0, NEUTRAL];
  const stretch = [
    { u: 0,    ph: 'The left knee down, the right leg starting to swing out', sh: P(2, 0, 101), R: ON(33, 5, 0, -0.5), arm: [60, 14, 20] },
    { u: 0.06, ph: 'The right leg swinging out to the side, turning the slide', sh: P(1, 0, 101), R: P(42, 16, 11, 0, NEUTRAL), arm: [62, 10, 14] },
    { u: 0.14, ph: 'The right leg swinging out to the side, turning the slide', sh: P(1, 0, 101), R: P(36, 48, 13, 0, NEUTRAL), arm: [62, 8, 8] },
    { u: 0.24, ph: 'Turning on the left knee, the right leg stretched out to the side', sh: P(1, -2, 101), R: P(...OUT), arm: [62, 4, -4] },
    { u: 0.70, ph: 'Turning on the left knee, the hips forward over it', sh: P(1, -2, 101), R: P(...OUT), arm: [62, 4, -4] },
    { u: 0.84, ph: 'The turn dying away, the right leg coming round in front', sh: P(2, 0, 101), R: P(38, 44, 14, 0, NEUTRAL), arm: [62, 8, 6] },
    { u: 0.94, ph: 'The right foot coming down in front', sh: P(4, 0, 100), R: P(42, 14, 11, 0, NEUTRAL), arm: [60, 12, 16] },
    { u: 1,    ph: 'Round, facing forward, the right foot flat in front', sh: P(8, 0, 99), R: ON(33, 5, 0, -0.5), arm: [60, 15, 22] },
  ];
  MOVES['kneeSlide~stretch'] = { name: 'Knee slide turning, one leg out to the side', views: ['side', 'rear'],
    note: 'out of a lunge, the left knee down and the right leg stretched out to the side, once round on the one knee, then back into the lunge and up',
    path: MOVES['kneeSlide~lunge'].path, radius: 200, duration: 9.2, frames: 1472,
    keys: kneeTurn(360, stretch, mirrorMove({ path: [], keys: one }).keys) };
  VARIANTS.kneeSlide = { label: 'Version', list: [{ id: '', name: 'Both knees' }, { id: 'one', name: 'One knee' }, { id: 'lunge', name: 'From a lunge' },
    { id: 'spin', name: 'Turning' },
    { id: 'stretch', name: 'Turning, leg out' }] };
}
/* END KNEE SLIDE */
/* HIP SLIDE — 20/12/2026, Martyn: the other slide programmes use, down on one hip, often to
   end a programme or as an ice dance choreographic sliding movement (which may be on any part
   of the body). It is the fall's sitting down, made on purpose and at speed: sink, sit down to
   the left side, and slide on the left hip with the knees up and the blades on the ice, the
   right arm lifting; then up the fall's way, onto hands and knees and up from one knee. The
   keys are the fall's, retimed, with the slide put in where the fall sits still.
   Verified against a coach: NO. */
{
  const F = MOVES.fallingAndGettingUp.keys;
  const before = F.filter(k => k.t <= 0.34), after = F.filter(k => k.t >= 0.42);
  const map = t => t <= 0.34 ? t * (0.24 / 0.34) : 0.56 + (t - 0.42) * (0.44 / 0.58);
  const seated = F.find(k => k.t === 0.34);
  /* THE SLIDE ITSELF, off video of ice dancers' sliding movements (22/12/2026): down on the
     one hip, the body leaning back and over that side with the hand on the ice behind, the
     lower leg stretched out along the ice and the other knee up, the free arm open. It had
     been the fall's seat held still, hugging the knees. The hand trails at one place beside
     the skater, as the hydroblade's does. */
  const tuck = (k, yes) => (yes ? { ...k, L: { ...k.L, t: k.L.t - 5 } } : k);
  const HAND = { ...PH(-40, -34, 2), ice: true, drag: true };
  const lie = (t, ph, o = {}) => ({ ...copyKey(seated), t, ph, shYaw: -14, sh: P(-26, -16, 53), arm: [62, 0, -30], armR: [62, 0, -30],
    L: P(92, -8, 18, 0, NEUTRAL), R: ON(32, 12, 0, -0.5), LH: HAND, RH: PH(8, 40, 92), ...o });
  /* The foot lifts straight up a little first, so that the boot has let go of level before the leg moves. */
  const unweighted = (t, ph) => ({ ...copyKey(seated), t, ph, L: P(12, -7, 5.3, 0, NEUTRAL) });
  const slide = [
    unweighted(0.262, 'The lower foot just leaving the ice'),
    { ...lie(0.272, 'Down on the hip, the lower foot lifting to stretch out'), sh: P(-8, -8, 62), L: P(26, -6, 13, 0, NEUTRAL),
      LH: PH(-22, -34, 14), RH: PH(20, 34, 64) },
    lie(0.315, 'Leaning back onto the left hand, the lower leg stretching out along the ice'),
    lie(0.40, 'Sliding on the left hip, the right knee up and the arm open', { RH: PH(2, 42, 100) }),
    lie(0.48, 'Sliding on, the body long and low'),
    { ...lie(0.518, 'The slide running out, the leg drawing in'), sh: P(-8, -8, 62), L: P(26, -6, 13, 0, NEUTRAL),
      LH: PH(-22, -34, 14), RH: PH(20, 34, 64) },
    unweighted(0.525, 'The lower foot coming back to the ice'),
    tuck({ ...copyKey(seated), t: 0.545, ph: 'The slide running out, sitting up and drawing the leg in' }, true),
  ];
  MOVES.hipSlide = {
    name: 'Hip slide', views: ['side', 'rear'],
    note: 'a dip, sitting down to the left at speed, sliding on the left hip, then up from hands and knees',
    path: [{ kind: 'line', len: 140, span: 1.4 }, { kind: 'line', len: 220, span: 2.8 },
           { kind: 'line', len: 50, span: 1.8 }, { kind: 'line', len: 3, span: 5.0 }],
    radius: 200, duration: 11, frames: 1760,
    keys: [
      /* The left foot a little further in than the fall's, so that lifting it to stretch the
         leg does not take the shin out over the heel (freefoot.mjs). */
      ...before.map(k => tuck({ ...copyKey(k), t: +map(k.t).toFixed(4) }, k === seated)),
      ...slide,
      ...after.map(k => tuck({ ...copyKey(k), t: +map(k.t).toFixed(4) }, k.t === 0.42)),
    ],
  };
}
/* END HIP SLIDE */
/* HYDROBLADE — 20/12/2026, Martyn: the low edge programmes use, in singles and as an ice dance
   choreographic element. Skate Canada's definition: a low, counter-balanced, sit-like position,
   the skating knee bent to at least ninety degrees, the torso and shoulders leaning far in
   towards the centre of the circle, the free leg out beyond the circle, on one foot and an
   edge, with neither the free leg nor the hands resting on the ice. The common singles version
   is on a back inside edge with a hand skimming the ice: `hydroblade~hand`, the left hand on
   the ice and trailing (`drag` on a hand, twofoot.mjs). Right back inside edge, as most
   right-handed skaters do it. A held position, drawn from inside it: the way down is the
   skater's own and not drawn. Verified against a coach: NO. */
{
  /* REDRAWN 22/12/2026 against video of two skaters. The back had humped up off the hips and the
     free knee sagged; skaters lie nearly level, the back flat, the chest over the ice and the
     free leg straight out behind the edge. And both of them had BOTH hands down, spread wide
     along the line of travel: `hydroblade~hands`. */
  const RAD = 260, Z = 46;
  const HB = (t, ph, dz, lean, hands) => ({ t, ph, hipZ: Z + dz, hipYaw: -160, shYaw: -112,
    spine: P(0, 25 + lean / 2, Z + dz + 5), sh: P(2, 49 + lean, Z + dz + 1),
    R: P(-38, -44 - lean / 2, 0, -0.5), L: P(12, -94, 22, 0, NEUTRAL),
    skate: 'R', edge: 'I', dir: 'B', ...hands });
  const down = (t, n) => ({ ...PH(t, n, 0), ice: true, drag: true });
  const noHands = { LH: PH(48, 72, 24), RH: PH(-34, 78, 22) };
  const hand = { LH: down(46, 70), RH: PH(-34, 78, 22) };
  const hands = { LH: down(46, 70), RH: down(-38, 74) };
  const path = [{ kind: 'arc', foot: 'R', edge: 'I', dir: 'B', sweep: 140 }];
  MOVES.hydroblade = { name: 'Hydroblade', path, radius: RAD, duration: 4.4,
    note: 'right back inside edge, sitting low over the skating knee, the body laid in towards the centre, the free leg out beyond the circle',
    keys: [
      HB(0, 'Low over the right back inside edge, the knee bent past ninety degrees', 0, 0, noHands),
      HB(0.5, 'The body laid in towards the centre of the circle, the free leg stretched out beyond it', -2, 4, noHands),
      HB(1, 'Held low on the edge, the hands just clear of the ice', 0, 2, noHands),
    ] };
  MOVES['hydroblade~hand'] = { name: 'Hydroblade with a hand on the ice', path, radius: RAD, duration: 4.4,
    note: 'the hydroblade with the left hand skimming the ice inside the circle',
    keys: [
      HB(0, 'Low over the right back inside edge, the left hand on the ice', 0, 0, hand),
      HB(0.5, 'The hand trailing on the ice inside the circle, the body laid in', -2, 4, hand),
      HB(1, 'Held low on the edge, the hand skimming', 0, 2, hand),
    ] };
  MOVES['hydroblade~hands'] = { name: 'Hydroblade with both hands on the ice', path, radius: RAD, duration: 4.4,
    note: 'the hydroblade with both hands skimming the ice inside the circle, spread wide',
    keys: [
      HB(0, 'Low over the right back inside edge, both hands on the ice', 0, 0, hands),
      HB(0.5, 'The hands spread wide and trailing on the ice, the body laid in', -2, 4, hands),
      HB(1, 'Held low on the edge, both hands skimming', 0, 2, hands),
    ] };
  /* THE EDGE A HYDROBLADE IS ON is past what an upright boot allows the shin (shin.mjs, 28°
     across): the boot and blade lie over with the leg. Declared, as a trained turnout is. */
  const deepEdge = { across: 50, why: 'a hydroblade lays the boot, blade and leg over together on a deep edge taken at speed; the ankle does not bend across, the whole boot tilts' };
  for (const id of ['hydroblade', 'hydroblade~hand', 'hydroblade~hands']) MOVES[id].deepEdge = deepEdge;
  VARIANTS.hydroblade = { label: 'Hands', list: [{ id: '', name: 'Clear of the ice' }, { id: 'hand', name: 'One on the ice' }, { id: 'hands', name: 'Both on the ice' }] };
}
/* END HYDROBLADE */


/* THE EIGHT EDGES — 19/12/2026. The most basic pages in the guide drew only their tracing.
   Each is the held glide its three turn opens with (the same foot, edge, direction, lean and
   carriage), on half a lobe: gliding with the free foot behind, drawing it in close over the
   tracing, and extending it again. The three turns' first keys have been checked by every checker
   since they were written; the free leg alone is stretched further than theirs. The right-foot edges are mirrors.
   Verified against a coach: NO. */
{
  const edgeOf = (T, name, note) => {
    /* The free leg stretched out behind and a little to its own side (22/12/2026, as coaches'
       videos hold it on every edge they show); it had hung bent under the skater. */
    const w = T.keys[0].skate === 'L' ? 'R' : 'L', q = T.keys[0][w];
    const k0 = { ...T.keys[0], [w]: { ...q, t: +(q.t * 2).toFixed(1), n: +(q.n * 1.8).toFixed(1), z: 26 } }, g = T.path[0];
    const inClose = { ...copyKey(k0), ph: 'The free foot drawn in close behind, over the tracing',
      [k0.skate === 'L' ? 'R' : 'L']: { ...k0[k0.skate === 'L' ? 'R' : 'L'],
        t: q.t / 2, n: q.n, z: 10 } };
    return { name, note, radius: T.radius, duration: 4.4,
      path: [{ kind: 'arc', foot: g.foot, edge: g.edge, dir: g.dir, sweep: 180 }],
      keys: [{ ...copyKey(k0), t: 0 }, { ...inClose, t: 0.5 },
             { ...copyKey(k0), t: 1, ph: k0.ph.replace('Gliding', 'Still gliding') + ', the free foot extended again' }] };
  };
  Object.assign(MOVES, {
    lfoEdge: edgeOf(MOVES.threeTurn, 'Left forward outside edge', 'LFO held on half a lobe'),
    lfiEdge: edgeOf(MOVES.lfiThree, 'Left forward inside edge', 'LFI held on half a lobe'),
    lboEdge: edgeOf(MOVES.lboThree, 'Left backward outside edge', 'LBO held on half a lobe'),
    lbiEdge: edgeOf(MOVES.lbiThree, 'Left backward inside edge', 'LBI held on half a lobe'),
  });
  Object.assign(MOVES, {
    rfoEdge: mirrorMove(MOVES.lfoEdge, 'Right forward outside edge', 'RFO held on half a lobe'),
    rfiEdge: mirrorMove(MOVES.lfiEdge, 'Right forward inside edge', 'RFI held on half a lobe'),
    rboEdge: mirrorMove(MOVES.lboEdge, 'Right backward outside edge', 'RBO held on half a lobe'),
    rbiEdge: mirrorMove(MOVES.lbiEdge, 'Right backward inside edge', 'RBI held on half a lobe'),
  });
}
/* END EDGES */
/* THE TOE WALLEY — 23/12/2026, off a coach's video. A toe loop taken off from the back INSIDE
   edge: a left forward outside three turn, a wide step onto the right back inside edge with the
   shoulders held round towards the right hip, the left toe pick straight back, and from the
   blade leaving the ice the toe loop's own flight and landing. The inside edge curves the other
   way from the landing, so it takes off against the curve, as a Lutz does. It is one take-off and
   no double: nobody counts it apart from the toe loop, so it is not in skating.js's jumps.
   Verified against a coach: NO. */
{
  const T = MOVES.toeLoop, S = MOVES.salchow, total = 0.24 + 0.048 + 0.16 + 0.42 + 0.1 + 0.18 + 0.24, was = 1.288;
  const path = [...S.path.slice(0, 2).map(g => ({ ...g })), { ...S.path[2], sweep: 40, span: 0.16 },
    { kind: 'arc', foot: 'R', edge: 'I', dir: 'B', sweep: 86, span: 0.42 }, ...T.path.slice(3).map(g => ({ ...g }))];
  const head = t => +(t * was / total).toFixed(5), tail = t => +(1 - (1 - t) * was / total).toFixed(5);
  const step = +(0.448 / total).toFixed(5), up = +(0.868 / total).toFixed(5);
  const near = (m, re) => m.keys.find(k => re.test(k.ph));
  const flat = near(T, /^Held: the back outside/), F = (t, n, z) => P(t, n, z, 0, NEUTRAL);
  const onR = { skate: 'R', edge: 'I', dir: 'B' };
  const k = (t, ph, hipZ, hipYaw, shYaw, sh, L, R, arm) => ({ t: +t.toFixed(5), ph, hipZ, hipYaw, shYaw, sh, L, R, arm, ...onR });
  const g = u => step + (up - step) * u;
  const keys = [
    ...S.keys.slice(0, 4).map(x => ({ ...copyKey(x), t: head(x.t) })),
    k(step, 'Stepping wide onto the right back inside edge', 92, 177, 160, P(-2, 0, 144), ON(0, 17, 0, -0.5), P(0, -7, 0, -0.5), [58, 8, 18]),
    k(g(0.20), 'The left foot lifting, the shoulders turning towards the right hip', 90, 176, 146, P(-4, 0, 142), F(24, 12, 12), P(-3, -13, 0, -0.5), [60, 10, 18]),
    k(g(0.48), 'On the inside edge, the free leg stretched straight back', 88, 176, 138, P(-6, 0, 139), F(56, 8, 20), P(-7, -14, 0, -0.5), [60, 10, 18]),
    k(g(0.78), 'The skating knee bent, reaching back for the pick', 84, 176, 144, P(-8, 0, 132), F(54, 7, 14), P(-20, -14, 0, -1), [58, 10, 18]),
    k(g(0.89), 'The toe pick going in straight behind, still on the inside edge', 87, 180, 172, P(-6, 0, 137), { ...PIN(46, 6, 0, 48), yaw: 25 }, P(-15, -13, 0, 0), [54, 12, 18]),
    k(g(0.975), 'Takeoff: the right leg kicking through, off the pick', 98, 198, 232, P(-2, 0, 152), { ...PIN(30, 6, 0, 43), yaw: 45 }, P(-4, -7, 2, 3), [40, 20, 8]),
    ...T.keys.filter(x => x.t > 0.6).map(x => ({ ...copyKey(x), t: tail(x.t) })),
  ];
  const draft = { ...T, name: 'Toe walley', path, duration: +(T.duration * total / was).toFixed(3), frames: Math.round(320 * total / was * 1.15), keys,
    note: 'LFO three turn · wide step onto RBI · off the left toe pick · one rotation · RBO landing' };
  delete draft.entrance;
  const probe = { ...draft, keys: keys.map(x => ({ ...x, LH: x.sh, RH: x.sh })) };
  for (const q of pinRuns(probe)) for (let i = q.keys[0] + 1; i <= q.keys[1]; i++) {
    const at = pinnedAt(q, keys[i].t);
    keys[i] = { ...keys[i], [q.foot]: { ...keys[i][q.foot], t: +at.t.toFixed(2), n: +at.n.toFixed(2) } };
  }
  MOVES.toeWalley = draft;
}
/* END TOE WALLEY */
/* THE WALLEY — 23/12/2026, off two coaches' videos. The loop's flight and landing taken off from the
   back INSIDE edge of the same foot: a pull from back outside to back inside, the shoulders held
   round towards the right hip, the free leg stretched out behind and a little to the side, and up
   through the toe with no pick set. Against the curve, as the toe walley is. A basic here for the
   toe walley's reason: one in skating.js's jumps would grow doubles. Verified against a coach: NO. */
{
  const T = MOVES.loop, r = 160, V = 130 * 120 / 0.48;                    // the loop's own speed, degrees times cm
  const a = r * 62 / V, b = r * 64 / V, total = a + b + 0.52;
  const path = [{ kind: 'arc', foot: 'R', edge: 'O', dir: 'B', sweep: 62, radius: r, span: a },
    { kind: 'arc', foot: 'R', edge: 'I', dir: 'B', sweep: 64, radius: r, span: b }, ...T.path.slice(1).map(g => ({ radius: T.radius, ...g }))];
  const F = (t, n, z) => P(t, n, z, 0, NEUTRAL), tail = t => +(1 - (1 - t) / total).toFixed(5);
  const k = (t, edge, ph, hipZ, hipYaw, shYaw, sh, L, R, arm) => ({ t: +t.toFixed(5), ph, hipZ, hipYaw, shYaw, sh, L, R, arm, skate: 'R', edge, dir: 'B' });
  const A = a / total, U = (a + b) / total, g = u => A + (U - A) * u;
  const air = T.keys.filter(x => x.t > 0.48).map(x => ({ ...copyKey(x), t: tail(x.t) }));
  air[0].L = F(8, 4, 36);
  const keys = [
    k(0, 'O', 'Gliding back on the outside edge, the free leg behind', 93, 180, 176, P(-2, 0, 145), F(40, -4, 22), P(-3, 12, 0, -0.5), [60, 8, 18]),
    k(A * 0.55, 'O', 'The knee bent into the outside curve, the pull', 88, 180, 180, P(-5, 0, 139), F(34, -2, 20), P(-9, 12, 0, -0.5), [60, 8, 18]),
    k(A, null, 'Rising through the change, the blade flat under the hip', 93, 180, 172, P(-3, 0, 145), F(30, 8, 20), P(-4, 0, 0, -0.5), [60, 8, 18]),
    k(g(0.07), 'I', 'Over onto the inside edge', 92, 180, 168, P(-3, 0, 144), F(33, 11, 20), P(-5, -4, 0, -0.5), [60, 9, 18]),
    k(g(0.40), 'I', 'Onto the back inside edge, the shoulders held round towards the right hip', 89, 178, 146, P(-6, 0, 140), F(54, 18, 22), P(-7, -13, 0, -0.5), [60, 10, 16]),
    k(g(0.74), 'I', 'Pressing into the inside edge, the free leg stretched behind', 83, 176, 142, P(-8, 0, 131), F(60, 18, 22), P(-18, -14, 0, -1), [60, 10, 16]),
    k(g(0.92), 'I', 'Rising, the arms going first', 92, 186, 186, P(-4, 0, 144), F(38, 14, 24), P(-10, -12, 0, 1), [48, 16, 10]),
    k(g(0.985), 'I', 'Takeoff: up through the toe, the knee snapping straight', 101, 200, 226, P(-2, 0, 154), F(22, 9, 30), P(-4, -8, 2, 3), [36, 20, 6]),
    ...air,
  ];
  const draft = { ...T, name: 'Walley', path, duration: +(T.duration * total).toFixed(3), frames: Math.round(320 * total * 1.15), keys,
    note: 'RBO pulled over onto RBI · off the inside edge, no pick · one rotation · RBO landing' };
  delete draft.entrance;
  MOVES.walley = draft;
}
/* END WALLEY */
/* THE CHANGES OF EDGE — 19/12/2026. One foot, no turn: a quarter circle on the first edge,
   the blade rolling flat under the hip, a quarter circle on the other edge with the lobe
   reversed. Built from the two edges' own keys, so the lean on each side is the edge's. */
{
  const coeOf = (A, B, name) => {
    const a = A.path[0], b = B.path[0], S = a.foot, k0 = A.keys[0];
    const flat = { ...copyKey(k0), t: 0.5, edge: null, hipYaw: (k0.hipYaw + B.keys[0].hipYaw) / 2,
      ph: 'The blade rolling across, flat for an instant with the hip straight over it',
      [S]: { ...k0[S], n: 0 } };
    return { name, note: `${name} · the lobe reverses without a turn`, radius: A.radius, duration: 4.4,
      path: [{ ...a, sweep: 90, span: 2.2 }, { ...b, sweep: 90, span: 2.2 }],
      keys: [{ ...copyKey(k0), t: 0 }, { ...copyKey(A.keys[1]), t: 0.3 }, flat,
             /* Flat for an instant only: the next key is already on the new edge. */
             { ...copyKey(flat), t: 0.52, edge: B.keys[0].edge, ph: 'Onto the new edge',
               [S]: { ...flat[S], n: +(B.keys[0][S].n * 0.2).toFixed(1) } },
             { ...copyKey(B.keys[1]), t: 0.7 }, { ...copyKey(B.keys[2]), t: 1, ph: 'On the new edge, the curve reversed' }] };
  };
  Object.assign(MOVES, {
    lfoCoe: coeOf(MOVES.lfoEdge, MOVES.lfiEdge, 'Left forward outside change of edge'),
    lfiCoe: coeOf(MOVES.lfiEdge, MOVES.lfoEdge, 'Left forward inside change of edge'),
    lboCoe: coeOf(MOVES.lboEdge, MOVES.lbiEdge, 'Left backward outside change of edge'),
    lbiCoe: coeOf(MOVES.lbiEdge, MOVES.lboEdge, 'Left backward inside change of edge'),
    rfoCoe: coeOf(MOVES.rfoEdge, MOVES.rfiEdge, 'Right forward outside change of edge'),
    rfiCoe: coeOf(MOVES.rfiEdge, MOVES.rfoEdge, 'Right forward inside change of edge'),
    rboCoe: coeOf(MOVES.rboEdge, MOVES.rbiEdge, 'Right backward outside change of edge'),
    rbiCoe: coeOf(MOVES.rbiEdge, MOVES.rboEdge, 'Right backward inside change of edge') });
}
/* END CHANGES OF EDGE */
/* THE LOOPS — 19/12/2026. One foot, one edge, a small circle traced and the edge carried on
   out of it: the lobe continues. Wider than a spin's own circle (LOOP_R against R_SPIN). */
{
  /* REDRAWN 23/12/2026 off three coaches' videos. It was 110 cm across with the body held still and the
     free foot at the heel throughout. The loop is about a blade across and a blade and a half long.
     The free foot trails along the edge going in (behind a skater going forwards, in front of one
     going backwards), waits there until the tightest part, and only then passes the skating foot, so it
     is ahead of the skater coming out. The shoulders are wound the way the loop turns going in and
     unwind to the other side; the knee is deepest at the bottom of the loop. */
  const LOOP_R = 20;
  const loopOf = (E, name, note) => {
    const g = E.path[0], k0 = E.keys[0], S = g.foot, F = S === 'L' ? 'R' : 'L';
    const q = lobeSense(g.foot, g.edge, g.dir), side = (F === 'R' ? 1 : -1) * (g.dir === 'F' ? 1 : -1);
    const pass = q * side > 0 ? 15 * q + 13 * side : 2 * side;
    const k = (t, ph, hipZ, wind, free, arm) => ({ ...copyKey(k0), t, ph, hipZ, shYaw: k0.hipYaw + wind * q, arm,
      sh: { ...k0.sh, z: +(k0.sh.z + hipZ - k0.hipZ).toFixed(1) }, [F]: P(free[0], free[1], free[2], 0, NEUTRAL) });
    return { name, note, radius: E.radius, duration: 4.92,
      /* Tightened into and out of through a middle radius: straight onto the small circle, the
         rate of turn stepped by more than a skater's can (continuity.mjs), and it is not the shape. */
      path: [[50, 1.4, E.radius], [45, 0.36, 55], [310, 1.4, LOOP_R], [45, 0.36, 55], [50, 1.4, E.radius]]
        .map(([sweep, span, radius]) => ({ ...g, sweep, span, radius })),
      keys: [
        k(0, 'On the edge, the free foot trailing along it, the shoulders starting to wind', 94, 14, [-52, 12 * q, 22], [60, 6, 18]),
        k(0.34, 'Into the loop: the knee pressing, the shoulders wound, the free foot still trailing', 93, 32, [-34, 12 * q, 17], [58, 6, 18]),
        k(0.50, 'The bottom of the loop, the knee at its deepest, the free foot coming in', 91.5, 32, [-15, pass, 12], [54, 8, 18]),
        k(0.60, 'The free foot passing the skating foot, the shoulders unwinding', 93, 8, [2, pass, 12], [54, 8, 18]),
        k(0.72, 'Out of the loop onto the edge it left, the free foot leading', 93.5, -14, [28, 10 * q, 17], [58, 6, 18]),
        k(1, 'On the same edge, the lobe carried on, the free foot ahead', 94, -20, [44, 12 * q, 21], [60, 6, 18]) ] };
  };
  Object.assign(MOVES, {
    lfoLoop: loopOf(MOVES.lfoEdge, 'Left forward outside loop', 'Loop · LFO, a small circle on the same edge'),
    lfiLoop: loopOf(MOVES.lfiEdge, 'Left forward inside loop', 'Loop · LFI, a small circle on the same edge'),
    lboLoop: loopOf(MOVES.lboEdge, 'Left backward outside loop', 'Loop · LBO, a small circle on the same edge'),
    lbiLoop: loopOf(MOVES.lbiEdge, 'Left backward inside loop', 'Loop · LBI, a small circle on the same edge'),
    rfoLoop: loopOf(MOVES.rfoEdge, 'Right forward outside loop', 'Loop · RFO, a small circle on the same edge'),
    rfiLoop: loopOf(MOVES.rfiEdge, 'Right forward inside loop', 'Loop · RFI, a small circle on the same edge'),
    rboLoop: loopOf(MOVES.rboEdge, 'Right backward outside loop', 'Loop · RBO, a small circle on the same edge'),
    rbiLoop: loopOf(MOVES.rbiEdge, 'Right backward inside loop', 'Loop · RBI, a small circle on the same edge') });
}
/* END LOOPS */
/* THE TWIZZLES — 19/12/2026. One foot, turned its whole count while travelling (cuspAt's
   twizzle branch drives the blade). The body turns with the blade the way the edge curves,
   the free foot held close at the skating ankle, the skating foot under the hip with no
   lean through the turn, and out onto the exit edge: the same edge on a whole count, the
   other edge backwards (or forwards) on a half. Hips and shoulders are keyed every sixth of
   a turn on the blade's own easing, so they never fall behind it. Verified against a coach:
   NO. */
{
  const S3_ = x => x * x * (3 - 2 * x);
  const EDGE = (f, d, e) => MOVES[`${f.toLowerCase()}${d.toLowerCase()}${e.toLowerCase()}Edge`];
  const twzOf = (E, key, rot, name) => {
    const g = E.path[0], k0 = E.keys[0], S = g.foot, F = S === 'L' ? 'R' : 'L';
    const sense = lobeSense(g.foot, g.edge, g.dir), turnDeg = sense * 360 * rot;
    const half = rot % 1 !== 0;
    const xe = half ? (g.edge === 'O' ? 'I' : 'O') : g.edge, xd = half ? (g.dir === 'F' ? 'B' : 'F') : g.dir;
    const X = EDGE(S, xd, xe), kx = X.keys[0];
    /* A HALF COUNT ENDS IN A THREE (19/12/2026). Its last half turn brings the blade round
       to face back and travel the other way along itself, which a curl cannot do. It is the
       half turn a three makes, into the lobe and changing edge, and it leaves on exactly the
       edge a three leaves on (LFI 1½ to LBO, as LFI three to LBO). So the whole turns are a
       twizzle and the half is a three turn straight after it, with its cusp. */
    const whole = Math.floor(rot), HALF = half ? 0.3 : 0;
    const TW = 0.5 * whole + HALF, IN = 1.6, OUT = 1.6, D = IN + TW + OUT;
    const a = IN / D, b = (IN + TW) / D, bw = (IN + 0.5 * whole) / D;
    const h0 = k0.hipYaw, side = F === 'R' ? 1 : -1;
    /* The free foot at the skating ankle, a little in front, turning with the hips. */
    const close = (h, ph, t) => {
      const A = anterior(h), Lt = lateral(h);
      return { ...copyKey(k0), t, ph, hipYaw: h, shYaw: h, sh: P(0, 0, 146), hipZ: 95, edge: g.edge, dir: g.dir,
        [S]: { ...k0[S], t: 0, n: 0 },
        [F]: P(+(A[0] * 4 + Lt[0] * side * 9).toFixed(1), +(A[1] * 4 + Lt[1] * side * 9).toFixed(1), 12, 0, 0) };
    };
    const STEPS = Math.max(6, Math.ceil(whole * 6)), wDeg = sense * 360 * whole;
    const inside = [];
    for (let i = 0; i <= STEPS; i++) {
      const u = i / STEPS;
      inside.push(close(h0 + wDeg * S3_(u), i === 0 ? 'The free foot drawn in to the skating ankle, the arms in'
        : i === STEPS && !half ? 'Out of the twizzle, the rotation checked' : 'Turning on one foot, travelling, the free foot held close', a + (bw - a) * u));
    }
    /* The three's window has no keys in it: the key at its end carries the exit. Either
       side of it the skating foot leans as a three's does, on the entry edge into it and on
       the exit edge out of it, so the cusp's offset does not take the blade across the hip. */
    if (half) {
      inside[inside.length - 1][S] = { ...k0[S] };
      inside.push({ ...close(h0 + turnDeg, 'The last half turn, round onto the other edge, checked', b), [S]: { ...kx[S] } });
    }
    /* The shoulders lead the way it turns, all the way round (a coach's video, 23/12/2026). */
    for (const x of inside.slice(0, -1)) x.shYaw += 12 * sense;
    const end = inside[inside.length - 1];
    Object.assign(end, { edge: xe, dir: xd });
    const wrap = 360 * Math.round((end.hipYaw - kx.hipYaw) / 360);
    const out = k => ({ ...copyKey(k), hipYaw: k.hipYaw + wrap, shYaw: k.shYaw + wrap });
    return { name, note: `${name} · ${halves_(rot)} rotation${rot === 1 ? '' : 's'}, travelling, no cusp`,
      radius: E.radius, duration: D, frames: Math.round(120 * D),
      /* About a metre a second throughout; the twizzle covers 45 cm a rotation, so its
         curls are some 15 cm across. */
      path: [{ ...g, sweep: 30, span: IN, radius: E.radius },
             { kind: 'arc', foot: g.foot, edge: g.edge, dir: g.dir, sweep: 9 * whole, span: 0.5 * whole, radius: E.radius,
               turn: whole === 2 ? 'twizzle2' : 'twizzle' },
             ...(half ? [{ kind: 'arc', foot: g.foot, edge: g.edge, dir: g.dir, sweep: 8, span: HALF, radius: E.radius, turn: 'three' }] : []),
             { ...X.path[0], sweep: 30, span: OUT, radius: E.radius }],
      keys: [{ ...copyKey(k0), t: 0 }, { ...copyKey(E.keys[1]), t: a * 0.6 }, ...inside,
        out({ ...kx, t: b + (1 - b) * 0.35, ph: 'On the exit edge, the free foot extending' }), out({ ...kx, t: 1, ph: 'Gliding out on the exit edge' })] };
  };
  const halves_ = n => (n % 1 ? `${Math.floor(n)}\u00bd` : String(n));
  /* Every count: a half count is drawn as its whole twizzle and a three (above). */
  const KEYS = { twizzle: [1, 'twizzle', 'twizzle'], twizzle15: [1.5, 'OneAndAHalfTwizzle', '1½ twizzle'],
    twizzle2: [2, 'DoubleTwizzle', 'double twizzle'], twizzle25: [2.5, 'TwoAndAHalfTwizzle', '2½ twizzle'] };
  const W = { L: 'Left', R: 'Right' }, DW = { F: 'forward', B: 'backward' }, EW = { O: 'outside', I: 'inside' };
  for (const f of ['L', 'R']) for (const d of ['F', 'B']) for (const e of ['O', 'I'])
    for (const [key, [rot, idPart, noun]] of Object.entries(KEYS)) {
      const id = `${f.toLowerCase()}${d.toLowerCase()}${e.toLowerCase()}${idPart[0].toUpperCase()}${idPart.slice(1)}`;
      MOVES[id] = twzOf(EDGE(f, d, e), key, rot, `${W[f]} ${DW[d]} ${EW[e]} ${noun}`);
    }
}
/* END TWIZZLES */
/* THE CHASSÉ AND THE STEP WIDE — 19/12/2026. A step onto the other foot with nothing
   crossing, on the pattern of the Lutz entrance's change of circle (the new blade down
   beside the old, the weight crossing on one key with both blades flat under the hip, the
   old foot lifting). In a chassé the free foot comes down close beside and the old foot
   lifts straight up beside it, the lobe continuing; in a step wide it goes down out to the
   side and the lobe reverses. The edges either side are the edges' own keys. */
{
  const stepOf = (A, B, name, note, gap, lift, cross = 0, after = null, hold = null) => {
    const k0 = A.keys[0], S = A.path[0].foot, N = S === 'L' ? 'R' : 'L';
    /* The side of the skating foot the other foot is on when the legs are not crossed:
       the right foot to the skater's right. n is to the right of the travel, so facing
       backwards it is to the skater's left. (Not the held free foot's side: on an edge the
       free foot trails over the tracing, a little across.) */
    const bk = B.keys[0], dir = A.path[0].dir;
    const side = (S === 'L' ? 1 : -1) * (dir === 'F' ? 1 : -1);
    const fwd = dir === 'F' ? 1 : -1, wide = gap > 15 || cross;
    /* cross: +1 the free foot passes in front of the skating foot and lands on its far side
       (a cross roll), -1 behind it (a crossed step behind). The old foot is then on the
       new foot's far side, the way the feet were before but swapped. */
    const far = cross ? -1 : 1;
    /* B's hips written in its own turn of the circle (184 and -176 are one direction):
       brought round to A's so the step does not spin the body through 360. */
    const wrap = 360 * Math.round((k0.hipYaw - bk.hipYaw) / 360);
    const un = k => ({ ...k, hipYaw: k.hipYaw + wrap, shYaw: k.shYaw + wrap });
    const midYaw = (k0.hipYaw + bk.hipYaw + wrap) / 2, nN = +(bk[N].n * 0.4).toFixed(1);
    /* In a chassé the weight crosses on one key with both blades flat under the hip. In a
       step wide the feet are too far apart for that: the new blade goes down on its own
       edge at the instant the lobe changes, and the old one leaves straight after. The
       lobe changes on the key where the weight arrives. */
    const T = wide ? 0.5 : 0.476;
    const down = wide
      ? un({ ...copyKey(bk), t: 0.5, ph: 'The new blade down wide on its own edge, the weight going straight across',
          [N]: ON(0, +(nN * 0.5).toFixed(1), 0, -0.5), [S]: ON(0, +(nN * 0.5 - far * side * gap).toFixed(1), 0, -0.5) })
      : { ...copyKey(k0), t: 0.476, edge: null, skate: N, hipYaw: midYaw,
          ph: 'The new blade down beside the old, the weight crossing, both blades flat under the hip',
          [S]: ON(0, 0, 0, -0.5), [N]: ON(0, side * gap, 0, -0.5) };
    return { name, note, radius: A.radius, duration: 4.2,
      path: [{ ...A.path[0], sweep: 180 * T, span: 4.2 * T }, { ...B.path[0], sweep: 180 * (1 - T), span: 4.2 * (1 - T) }],
      keys: [{ ...copyKey(k0), t: 0 },
        { ...copyKey(A.keys[1]), t: 0.3 },
        { ...copyKey(k0), t: 0.44, ph: 'The free foot drawn in beside the skating foot, just off the ice',
          [S]: { ...k0[S], n: +(k0[S].n * 0.5).toFixed(1) },
          [N]: cross ? P(cross * fwd * 14, +(k0[S].n * 0.5 - side * 3).toFixed(1), 9, 0, 0)
                     : P(0, +(k0[S].n * 0.5 + side * gap).toFixed(1), 9, 0, 0) },
        down,
        /* `after` replaces the old foot's leaving: [t, n out, z, onIce] keys of its own. */
        ...(after ? after.map(([t, ft, dn, z, on]) => un({ ...copyKey(bk), t, ph: lift,
            [N]: { ...bk[N], n: nN }, [S]: on === 'push' ? PUSH(ft, +(nN - side * dn).toFixed(1), 0, S === 'R' ? 14 : -14)
              : on ? ON(ft, +(nN - side * dn).toFixed(1), 0, -0.5) : P(ft, +(nN - side * dn).toFixed(1), z, 0, 0) }))
          : [un({ ...copyKey(bk), t: 0.54, ph: lift,
          [N]: { ...bk[N], n: nN }, [S]: P(-fwd * 4, +(nN - far * side * (gap / 2 + 6)).toFixed(1), 6, 0, 0) })]),
        /* `hold` keeps the old foot where the step sent it, stretched out in front (the slip
           chassé, off a coach's video, 22/12/2026), in place of the edge's own trailing leg. */
        ...(hold ? [0.78, 1].map((t, i) => un({ ...copyKey(bk), t, ph: i ? 'Gliding on the new edge, the leg held in front' : 'The old foot lifted off the ice, the leg stretched out in front',
            [N]: { ...bk[N], n: bk[N].n }, [S]: P(hold[0], +(bk[N].n * 0.5).toFixed(1), hold[2], 0, NEUTRAL) }))
          : [un({ ...copyKey(B.keys[1]), t: 0.76 }),
             un({ ...copyKey(B.keys[2]), t: 1, ph: 'Gliding on the new edge, the free foot extended' })])] };
  };
  const CH = 'The old foot lifting straight up beside the new one', SW = 'The old foot lifting off the ice, the weight across';
  Object.assign(MOVES, {
    lfoChasse: stepOf(MOVES.lfoEdge, MOVES.rfiEdge, 'Left forward outside chassé', 'Chassé · LFO to RFI, the lobe continuing', 8, CH),
    lboChasse: stepOf(MOVES.lboEdge, MOVES.rbiEdge, 'Left backward outside chassé', 'Chassé · LBO to RBI, the lobe continuing', 8, CH),
    lfiStepwide: stepOf(MOVES.lfiEdge, MOVES.rfiEdge, 'Left forward inside step wide', 'Step wide · LFI to RFI, the lobe reversing', 24, SW),
    lbiStepwide: stepOf(MOVES.lbiEdge, MOVES.rbiEdge, 'Left backward inside step wide', 'Step wide · LBI to RBI, the lobe reversing', 24, SW) });
  Object.assign(MOVES, {
    rfoChasse: mirrorMove(MOVES.lfoChasse, 'Right forward outside chassé', 'Chassé · RFO to LFI, the lobe continuing'),
    rboChasse: mirrorMove(MOVES.lboChasse, 'Right backward outside chassé', 'Chassé · RBO to LBI, the lobe continuing'),
    rfiStepwide: mirrorMove(MOVES.lfiStepwide, 'Right forward inside step wide', 'Step wide · RFI to LFI, the lobe reversing'),
    rbiStepwide: mirrorMove(MOVES.lbiStepwide, 'Right backward inside step wide', 'Step wide · RBI to LBI, the lobe reversing') });
  /* THE PUSH BACK: the chassé's change of foot, with the old foot pressed out in front as
     it leaves, the way a back stroke pushes (backStroke: a back push goes out IN FRONT,
     t negative). THE SLIP CHASSÉ: the old foot stays on the ice after the weight has gone
     and slides away ahead of the skater along its own line, then lifts. */
  Object.assign(MOVES, {
    lbiPushback: stepOf(MOVES.lbiEdge, MOVES.rboEdge, 'Left backward inside push back', 'Push back · LBI to RBO, the lobe continuing', 8,
      'The left heel pressing out against the inside edge as it leaves', 0, [[0.5, -2, 4, 0, true], [0.54, -10, 14, 0, 'push'], [0.6, -18, 22, 6]]),
    lfoSlipchasse: stepOf(MOVES.lfoEdge, MOVES.rfiEdge, 'Left forward outside slip chassé', 'Slip chassé · LFO to RFI, the lobe continuing', 8,
      'The left foot sliding away ahead along the ice', 0, [[0.56, 18, 2, 0, true], [0.62, 32, 2, 0, true], [0.68, 48, 6, 12]], [75, 4, 33]),
    lboSlipchasse: stepOf(MOVES.lboEdge, MOVES.rbiEdge, 'Left backward outside slip chassé', 'Slip chassé · LBO to RBI, the lobe continuing', 8,
      'The left foot sliding away in front along the ice', 0, [[0.56, -18, 2, 0, true], [0.62, -32, 2, 0, true], [0.68, -48, 6, 12]], [-75, 4, 33]) });
  MOVES.rbiPushback = mirrorMove(MOVES.lbiPushback, 'Right backward inside push back', 'Push back · RBI to LBO, the lobe continuing');
  MOVES.rfoSlipchasse = mirrorMove(MOVES.lfoSlipchasse, 'Right forward outside slip chassé', 'Slip chassé · RFO to LFI, the lobe continuing');
  MOVES.rboSlipchasse = mirrorMove(MOVES.lboSlipchasse, 'Right backward outside slip chassé', 'Slip chassé · RBO to LBI, the lobe continuing');
  const XR = 'Crossed, the old foot lifting from under the new one', XB = 'Crossed behind, the old foot lifting in front';
  Object.assign(MOVES, {
    lfoCrossroll: stepOf(MOVES.lfoEdge, MOVES.rfoEdge, 'Left forward outside cross roll', 'Cross roll · LFO to RFO, the lobe reversing', 12, XR, 1),
    lboCrossroll: stepOf(MOVES.lboEdge, MOVES.rboEdge, 'Left backward outside cross roll', 'Cross roll · LBO to RBO, the lobe reversing', 12, XR, 1),
    lfoCrossbehind: stepOf(MOVES.lfoEdge, MOVES.rfoEdge, 'Left forward outside crossed step behind', 'Crossed step behind · LFO to RFO, the lobe reversing', 12, XB, -1),
    lboCrossbehind: stepOf(MOVES.lboEdge, MOVES.rboEdge, 'Left backward outside crossed step behind', 'Crossed step behind · LBO to RBO, the lobe reversing', 12, XB, -1) });
  for (const [a, b, n] of [['lfoCrossroll', 'rfoCrossroll', 'Right forward outside cross roll'], ['lboCrossroll', 'rboCrossroll', 'Right backward outside cross roll'],
    ['lfoCrossbehind', 'rfoCrossbehind', 'Right forward outside crossed step behind'], ['lboCrossbehind', 'rboCrossbehind', 'Right backward outside crossed step behind']])
    MOVES[b] = mirrorMove(MOVES[a], n, MOVES[a].note.replace(/L(.)O to R(.)O/, 'R$1O to L$2O'));
}
/* END CHASSÉ AND STEP WIDE */
/* THE HOCKEY STOP — 18/12/2026, re-swept at Martyn's request. Ruled out on 19/09/2026
   (tools/drawn.mjs) when the knee faced wherever the hip yaw pointed; since Session 31 it
   follows its own foot, and the two-foot turn showed both blades can skid at ninety
   degrees to the travel. Both blades turned across the line, parallel; the hips turned
   with them and the shoulders left facing the travel, which is the counter-rotation; the
   weight behind the feet, away from the travel, so the edges dig in. Like the two-foot
   turn it starts already turned past SKID_MIN_YAW, because no keyframes can go from a
   true-running blade to a skidding one without frames that lie.

   Verified against a coach: NO. */
MOVES.hockeyStop = {
  name:'Hockey stop',
  note:'both blades skidding across the travel, parallel · hips turned with them, shoulders facing the travel',
  path:[{kind:'line', len:110, span:0.45}, {kind:'line', len:36, span:0.3}, {kind:'line', len:4, span:0.25}],
  radius:200, duration:2.6,
  keys:[
    {t:0.00, ph:'The feet swinging across together', hipZ:94, hipYaw:30, shYaw:10, arm:[46,6,20],
     sh:P(-2,0,146), L:SKID(-8,-10,0,30,'O'), R:SKID(8,10,0,30,'I'), skate:'L', edge:'O', dir:'F'},
    {t:0.25, ph:'Square across the travel, knees bending, the edges biting', hipZ:92, hipYaw:85, shYaw:25, arm:[46,6,20],
     sh:P(-10,0,140), L:SKID(-14,0,0,90,'O'), R:SKID(14,0,0,90,'I'), skate:'L', edge:'O', dir:'F'},
    {t:0.65, ph:'Scraping: the weight back against the travel, shoulders still facing it', hipZ:92, hipYaw:85, shYaw:25, arm:[46,6,20],
     sh:P(-14,0,138), L:SKID(-14,0,0,90,'O'), R:SKID(14,0,0,90,'I'), skate:'L', edge:'O', dir:'F'},
    {t:1.00, ph:'Stopped, the knees taking the last of it', hipZ:92, hipYaw:85, shYaw:30, arm:[46,6,20],
     sh:P(-10,0,140), L:SKID(-14,0,0,90,'O'), R:SKID(14,0,0,90,'I'), skate:'L', edge:'O', dir:'F'},
  ]};
/* THE TANGO STOP AND THE BACKWARD OUTSIDE EDGE STOP — 18/12/2026. Neither is in any
   programme's published syllabus; Martyn: "stops that skaters use in programs and
   competitions", so they are drawn from how skaters do them, as he described them, and
   checked against coaches' public material (a front T-stop: the stopping foot in front
   of the skating foot). Verified against a coach: NO.

   Tango stop: gliding forward on one foot, the free foot set down in front of the
   skating blade, turned sideways with its toe pointing outwards, skidding on its OUTSIDE
   edge; the weight moves onto it, and the old skating foot finishes behind on its toe
   pick. */
MOVES.tangoStop = {
  name:'Tango stop',
  note:'gliding forward · the free blade set down in front, toe outwards, skidding on its outside edge · finishing on the back toe pick',
  /* The rig travels at one rate along its path, so a stop is drawn by giving the last
     quarter of the clock a path half a centimetre long: the skater all but stands still
     before the back pick goes in, and a pinned pick then stays inside the leg's reach. */
  path:[{kind:'arc', foot:'R', edge:'O', dir:'F', sweep:30, span:0.75},
        {kind:'line', len:0.5, span:0.25}],
  radius:400, duration:3.0,
  keys:[
    {t:0.00, ph:'Gliding forward, the free foot brought through in front', hipZ:92, hipYaw:0, shYaw:0, arm:[46,6,20],
     sh:P(0,0,146), R:P(0,-8,0,-0.5), L:P(16,4,8,0,NEUTRAL), skate:'R', edge:'O', dir:'F'},
    {t:0.25, ph:'The front blade set down across the travel, toe outwards', hipZ:93, hipYaw:40, shYaw:10, arm:[46,6,20],
     sh:P(-2,0,143), R:P(0,-8,0,-0.5), L:SKID(18,4,0,90,'O'), skate:'R', edge:'O', dir:'F'},
    {t:0.50, ph:'The weight moving onto the front blade, its outside edge scraping', hipZ:94, hipYaw:50, shYaw:15, arm:[46,6,20],
     sh:P(-6,0,141), L:SKID(12,3,0,90,'O'), R:P(-14,-8,14,0,NEUTRAL), skate:'L', edge:'O', dir:'F'},
    {t:0.80, ph:'Stopped on the front foot, the back toe pick set down behind', hipZ:94, hipYaw:55, shYaw:20, arm:[46,6,20],
     sh:P(-6,0,142), L:SKID(10,3,0,90,'O'), R:{...PIN(-36,-10,0,48), yaw:35}, skate:'L', edge:'O', dir:'F'},
    {t:1.00, ph:'Held: the finishing position', hipZ:94, hipYaw:55, shYaw:20, arm:[46,6,20],
     sh:P(-6,0,142), L:SKID(10,3,0,90,'O'), R:{...PIN(-36,-10,0,48), yaw:35}, skate:'L', edge:'O', dir:'F'},
  ]};
/* Backward outside edge stop: travelling backwards on one foot, the heel swings out so the
   blade turns across the travel and skids on its outside edge; the free foot stays off the
   ice. Like the hockey stop it starts already turned past SKID_MIN_YAW. */
MOVES.backOutsideStop = {
  name:'Backward outside edge stop',
  note:'travelling backwards on one foot · the heel swinging out, the blade skidding across on its outside edge',
  path:[{kind:'line', len:140}],
  radius:200, duration:2.6,
  keys:[
    {t:0.00, ph:'Backwards on one foot, the heel starting to swing out', hipZ:94, hipYaw:195, shYaw:182, arm:[46,6,20],
     sh:P(-12,0,146), R:SKID(0,0,0,25,'O'), L:P(8,10,12,0,NEUTRAL), skate:'R', edge:'O', dir:'B'},
    {t:0.30, ph:'The blade across the travel, the outside edge biting', hipZ:93, hipYaw:235, shYaw:190, arm:[46,6,20],
     sh:P(-14,0,143), R:SKID(0,0,0,85,'O'), L:P(8,10,12,0,NEUTRAL), skate:'R', edge:'O', dir:'B'},
    {t:0.70, ph:'Scraping: the weight held against the stop', hipZ:93, hipYaw:235, shYaw:190, arm:[46,6,20],
     sh:P(-15,0,142), R:SKID(0,0,0,90,'O'), L:P(8,10,12,0,NEUTRAL), skate:'R', edge:'O', dir:'B'},
    {t:1.00, ph:'Stopped on one foot', hipZ:93, hipYaw:235, shYaw:190, arm:[46,6,20],
     sh:P(-13,0,143), R:SKID(0,0,0,90,'O'), L:P(8,10,12,0,NEUTRAL), skate:'R', edge:'O', dir:'B'},
  ]};
MOVES.doubleToeLoop = doubleOf(MOVES.toeLoop, 'Double toe loop',
  'RBO takeoff, off the left toe pick · two rotations · RBO landing');
MOVES.doubleFlip = doubleOf(MOVES.flip, 'Double flip',
  'LBI takeoff out of a three turn, off the right toe pick · two rotations · RBO landing');
MOVES.doubleLutz = doubleOf(MOVES.lutz, 'Double Lutz',
  'LBO takeoff off a long edge, off the right toe pick · two rotations · RBO landing');

Object.assign(MOVES, {
  waltzLoop: comboOf(MOVES.waltz, MOVES.loop, 'Waltz jump + loop',
    'LFO takeoff · half rotation · RBO landing, held · loop: one rotation · RBO landing'),
  salchowLoop: comboOf(MOVES.salchow, MOVES.loop, 'Salchow + loop',
    'LBI takeoff · one rotation · RBO landing, held · loop: one rotation · RBO landing'),
  loopLoop: comboOf(MOVES.loop, MOVES.loop, 'Loop + loop',
    'RBO takeoff · one rotation · RBO landing, held · loop: one rotation · RBO landing'),
  axelLoop: comboOf(MOVES.axel, MOVES.loop, 'Axel + loop',
    'LFO takeoff · one and a half rotations · RBO landing, held · loop: one rotation · RBO landing'),
  doubleSalchowDoubleLoop: comboOf(MOVES.doubleSalchow, MOVES.doubleLoop, 'Double Salchow + double loop',
    'LBI takeoff · two rotations · RBO landing, held · double loop: two rotations · RBO landing'),
  doubleLoopDoubleLoop: comboOf(MOVES.doubleLoop, MOVES.doubleLoop, 'Double loop + double loop',
    'RBO takeoff · two rotations · RBO landing, held · double loop: two rotations · RBO landing'),
  doubleAxelDoubleLoop: comboOf(MOVES.doubleAxel, MOVES.doubleLoop, 'Double Axel + double loop',
    'LFO takeoff · two and a half rotations · RBO landing, held · double loop: two rotations · RBO landing'),
  /* Session 29: the toe loop as first and second. */
  waltzToeLoop: comboOf(MOVES.waltz, MOVES.toeLoop, 'Waltz jump + toe loop',
    'LFO takeoff · half rotation · RBO landing, held · toe loop: off the pick, one rotation · RBO landing'),
  salchowToeLoop: comboOf(MOVES.salchow, MOVES.toeLoop, 'Salchow + toe loop',
    'LBI takeoff · one rotation · RBO landing, held · toe loop: off the pick, one rotation · RBO landing'),
  toeLoopToeLoop: comboOf(MOVES.toeLoop, MOVES.toeLoop, 'Toe loop + toe loop',
    'RBO takeoff off the pick · one rotation · RBO landing, held · toe loop: off the pick, one rotation · RBO landing'),
  loopToeLoop: comboOf(MOVES.loop, MOVES.toeLoop, 'Loop + toe loop',
    'RBO takeoff · one rotation · RBO landing, held · toe loop: off the pick, one rotation · RBO landing'),
  axelToeLoop: comboOf(MOVES.axel, MOVES.toeLoop, 'Axel + toe loop',
    'LFO takeoff · one and a half rotations · RBO landing, held · toe loop: off the pick, one rotation · RBO landing'),
  toeLoopLoop: comboOf(MOVES.toeLoop, MOVES.loop, 'Toe loop + loop',
    'RBO takeoff off the pick · one rotation · RBO landing, held · loop: one rotation · RBO landing'),
  doubleSalchowDoubleToeLoop: comboOf(MOVES.doubleSalchow, MOVES.doubleToeLoop, 'Double Salchow + double toe loop',
    'LBI takeoff · two rotations · RBO landing, held · double toe loop: off the pick, two rotations · RBO landing'),
  doubleToeLoopDoubleToeLoop: comboOf(MOVES.doubleToeLoop, MOVES.doubleToeLoop, 'Double toe loop + double toe loop',
    'RBO takeoff off the pick · two rotations · RBO landing, held · double toe loop: off the pick, two rotations · RBO landing'),
  doubleLoopDoubleToeLoop: comboOf(MOVES.doubleLoop, MOVES.doubleToeLoop, 'Double loop + double toe loop',
    'RBO takeoff · two rotations · RBO landing, held · double toe loop: off the pick, two rotations · RBO landing'),
  doubleAxelDoubleToeLoop: comboOf(MOVES.doubleAxel, MOVES.doubleToeLoop, 'Double Axel + double toe loop',
    'LFO takeoff · two and a half rotations · RBO landing, held · double toe loop: off the pick, two rotations · RBO landing'),
  doubleToeLoopDoubleLoop: comboOf(MOVES.doubleToeLoop, MOVES.doubleLoop, 'Double toe loop + double loop',
    'RBO takeoff off the pick · two rotations · RBO landing, held · double loop: two rotations · RBO landing'),
/* Session 29: the flip and the Lutz as firsts. */
  flipLoop: comboOf(MOVES.flip, MOVES.loop, 'Flip + loop',
    'LBI takeoff off the right pick · one rotation · RBO landing, held · loop: one rotation · RBO landing'),
  flipToeLoop: comboOf(MOVES.flip, MOVES.toeLoop, 'Flip + toe loop',
    'LBI takeoff off the right pick · one rotation · RBO landing, held · toe loop: off the pick, one rotation · RBO landing'),
  doubleFlipDoubleLoop: comboOf(MOVES.doubleFlip, MOVES.doubleLoop, 'Double flip + double loop',
    'LBI takeoff off the right pick · two rotations · RBO landing, held · double loop: two rotations · RBO landing'),
  doubleFlipDoubleToeLoop: comboOf(MOVES.doubleFlip, MOVES.doubleToeLoop, 'Double flip + double toe loop',
    'LBI takeoff off the right pick · two rotations · RBO landing, held · double toe loop: off the pick, two rotations · RBO landing'),
  lutzLoop: comboOf(MOVES.lutz, MOVES.loop, 'Lutz + loop',
    'LBO takeoff off the right pick · one rotation · RBO landing, held · loop: one rotation · RBO landing'),
  lutzToeLoop: comboOf(MOVES.lutz, MOVES.toeLoop, 'Lutz + toe loop',
    'LBO takeoff off the right pick · one rotation · RBO landing, held · toe loop: off the pick, one rotation · RBO landing'),
  doubleLutzDoubleLoop: comboOf(MOVES.doubleLutz, MOVES.doubleLoop, 'Double Lutz + double loop',
    'LBO takeoff off the right pick · two rotations · RBO landing, held · double loop: two rotations · RBO landing'),
  doubleLutzDoubleToeLoop: comboOf(MOVES.doubleLutz, MOVES.doubleToeLoop, 'Double Lutz + double toe loop',
    'LBO takeoff off the right pick · two rotations · RBO landing, held · double toe loop: off the pick, two rotations · RBO landing'),
});

/* THE EULER COMBINATIONS — 19/12/2026. A jump, an Euler (the loop's take-off, landing on the
   other foot's back inside edge), and a Salchow or a flip off that edge: two joins, the
   second off a left landing, which comboOf now takes. With doubles the Euler stays single,
   as the ISU has it. Ids and names follow the pages. */
{
  const FIRST = { waltz: ['waltz', 'Waltz jump'], salchow: ['salchow', 'Salchow'], toeLoop: ['toeLoop', 'Toe loop'],
    loop: ['loop', 'Loop'], flip: ['flip', 'Flip'], lutz: ['lutz', 'Lutz'], axel: ['axel', 'Axel'] };
  const DOUBLE = ['axel', 'flip', 'loop', 'lutz', 'salchow', 'toeLoop'];
  const cap = s => s[0].toUpperCase() + s.slice(1);
  const lower = s => s === 'Salchow' || s === 'Axel' || s === 'Lutz' ? s : s.toLowerCase();
  const add = (aId, aName, bId, bName) => {
    const A = MOVES[aId], B = MOVES[bId], id = `${aId}Euler${cap(bId)}`;
    const AE = comboOf(A, MOVES.euler, `${aName} + Euler`, '');
    MOVES[id] = comboOf(AE, B, `${aName} + Euler + ${lower(bName)}`,
      `${A.note} · Euler: one rotation · LBI landing · ${lower(bName)}: ${B.note}`);
  };
  for (const [k, [id, nm]] of Object.entries(FIRST)) for (const [b, bn] of [['salchow', 'Salchow'], ['flip', 'Flip']]) add(id, nm, b, bn);
  for (const k of DOUBLE) for (const [b, bn] of [['doubleSalchow', 'Double Salchow'], ['doubleFlip', 'Double flip']])
    add(`double${cap(k)}`, MOVES[`double${cap(k)}`].name, b, bn);
}
/* END EULER COMBINATIONS */
/* ENTRANCES — 04/10/2026, Session 34, docs/model.md "Entrances and exits", agreed with
   Martyn the same day. An entrance is the run of path and keys before an element's
   take-off (a jump) or its centring (a spin), and an element may have more than one.

   THE DEFAULT ENTRANCE IS THE AUTHORED ONE, AND THE ELEMENT'S OWN ID KEEPS IT. Where a move
   was written with its entrance (the Salchow, flip and toe loop and their three turns), the
   move is unchanged and ENTRIES records where the entrance ends: `join`, the index of the
   first path segment that belongs to the element. Every page, double, combination and hash
   that reads MOVES.salchow reads what it read before. A second entrance is a new move,
   `<id>@<entrance>`, built by withEntry from another move's entrance and this move's core
   (everything from `join` on), so every checker that walks MOVES walks it unasked.

   withEntry joins at the core's first key. The entrance's own last key sits on the same
   instant (the boundary) and is dropped: it says where the entrance was written to arrive,
   and entries.mjs asserts it agrees with the core's first key on foot, edge, direction and
   facing, which is what makes the two halves one movement. The core's facing is turned by
   whole turns to meet the entrance's, as comboOf does.

   AN EXIT IS AN ELEMENT'S LAST PATH SEGMENT: every jump's RBO run-out after the check, every
   spin's opening arc. `phasesOf` reads both boundaries off the move for the page. */
export const boundsOf = m => {
  const total = m.path.reduce((x, g) => x + g.span, 0);
  let c = 0;
  return [0, ...m.path.map(g => (c += g.span) / total)];
};
/* Segments [from, to) of a move as a move of their own, spans in seconds, keys re-timed. */
export const sliceMove = (m, from, to = m.path.length) => {
  const b = boundsOf(m), t0 = b[from], t1 = b[to];
  /* Keys are authored to five places (crossoverMove's T), so a key on a boundary may sit
     within 1e-5 of it; it is snapped onto it below. */
  const keys = m.keys.filter(k => k.t >= t0 - 1e-5 && k.t <= t1 + 1e-5)
    .map(k => ({ ...copyKey(k), t: (k.t - t0) / (t1 - t0) }));
  if (Math.abs(keys[0].t) > 1e-4 || Math.abs(keys[keys.length - 1].t - 1) > 1e-4)
    throw new Error(`sliceMove: ${m.name} has no key on the boundaries of segments ${from} to ${to}`);
  keys[0].t = 0; keys[keys.length - 1].t = 1;
  return { name: m.name, path: secsPath(m).slice(from, to), radius: m.radius,
           duration: m.duration * (t1 - t0), keys };
};
export const withEntry = (entry, core, name, note, extra = {}, keep = 'core') => {
  const e = entry.keys[entry.keys.length - 1], c = core.keys[0];
  const turn = 360 * Math.round((e.hipYaw - c.hipYaw) / 360);
  const D = entry.duration + core.duration;
  const path = [...entry.path.map(g => ({ ...g })), ...secsPath(core)];
  /* keep 'core' joins at the core's first key; keep 'entry' at the entrance's last, and the
     core's first key is dropped instead, for a core whose first key is a pose the entrance
     cannot turn into within its last segment (the spins, below). */
  const keys = [
    ...entry.keys.slice(0, keep === 'core' ? -1 : undefined).map(k => ({ ...copyKey(k), t: k.t * entry.duration / D })),
    /* keep a number: the entrance's last key, and the core's first key moved that far into
       the core (a fraction of its clock) rather than dropped. */
    ...(typeof keep === 'number' ? [{ ...core.keys[0], t: keep }, ...core.keys.slice(1)]
        : core.keys.slice(keep === 'core' ? 0 : 1)).map(k => { const o = copyKey(k);
      o.t = (entry.duration + k.t * core.duration) / D; o.hipYaw += turn; o.shYaw += turn; return o; }),
  ];
  /* A key on a segment boundary in either half sits on it exactly in the whole. */
  /* The core's own frame rate, carried over the entrance: the element plays exactly as
     finely as on its own page. */
  const frames = Math.round((core.frames ?? 320) / core.duration * D);
  const bounds = boundsOf({ path });
  for (const k of keys) { const at = bounds.find(g => Math.abs(g - k.t) < 0.5 / frames); if (at !== undefined) k.t = at; }
  return { ...core, name, note, path, radius: core.radius, duration: +D.toFixed(4), frames, keys,
           entrance: { at: entry.duration / D, arrives: { skate: e.skate, edge: e.edge, dir: e.dir, hipYaw: e.hipYaw - turn },
                       ...extra } };
};

/* FORWARD CROSS STROKES — 18/12/2026, from Martyn's description of a coach's video and
   coaches' public material (the guidance only). Each stroke starts with the legs crossed: the
   new foot has just taken the weight on its OUTSIDE edge, crossed in front of the old one, and
   the lobe reverses. The old foot, now behind, pushes on its own outside edge (it runs on
   along its old lobe while the hip leaves it: a track), releases, comes round from the back,
   sweeps low in front of the skating boot and takes the weight on its outside edge in turn.
   So the curves alternate down the ice, and every blade that pushes or glides is on an
   outside edge, the hip between the two at each handover (lean.mjs, the swizzle's case).
   Four strokes, LFO first. Verified against a coach: NO. */
/* BACKWARD CROSS STROKES — 19/12/2026, Martyn: "check online coaches as they are slightly
   different". From coaches' public material (guidance only): each backward stroke is on an
   outside edge and pushes WHILE the feet cross, not a step and then a cross; the new foot
   steps behind the skating foot (behind the body, so ahead along the line of travel) and
   lands on the rocker, not the toe pick; the free leg does NOT come round as it does
   forwards, it returns straight under the body; the shoulders stay still, the hips twisting
   under them, with a slight lean back. So the backward strokes are this generator with
   DIR 'B': the travel frame is the same (a crossed foot lands ahead along the line, the old
   foot pushes behind along it), the lean side flips with the direction, and the free leg's
   path round the back is replaced by a straight return. The drill's form adds a one-foot
   circle after three strokes (CIRCLE, a radius in cm), which a coach's public drill does
   in both directions. Verified against a coach: NO. */
const crossStrokesOf = (DIR = 'F', N = 4, CIRCLE = 0) => {
  const CYC = 1.3, END = 0.8, HZ = 92, R = 400, SPEED = 190, PUSH_U = 0.34;
  const CIRC_S = CIRCLE ? 2 * Math.PI * CIRCLE / SPEED : 0;
  const total = N * CYC + END + CIRC_S, T = u => +(u / total).toFixed(5);
  const B = DIR === 'B', flip = B ? -1 : 1;
  const deg = sec => SPEED * sec / R * 180 / Math.PI;
  const base = { hipZ: B ? HZ + 1.5 : HZ, hipYaw: B ? 180 : 0, sh: P(4, 0, HZ + 52), arm: [58, 10, 20], dir: DIR, edge: 'O' };
  const side = (o, s) => o && typeof o === 'object' && 'n' in o ? { ...o, n: s * o.n } : o;
  const path = [], keys = [], tracks = [];
  for (let k = 0; k < N; k++) {
    const S = k % 2 ? 'R' : 'L', F = S === 'L' ? 'R' : 'L', sg = (S === 'L' ? 1 : -1) * flip;
    const c = k * CYC, at = u => T(c + u * CYC);
    const key = (u, ph, sf, ff, extra = {}) => ({ ...base, ...extra, skate: S, t: at(u), ph,
      shYaw: (B ? 180 : 0) - 6 * sg, [S]: side(sf, sg), [F]: side(ff, sg) });
    path.push({ kind: 'arc', foot: S, edge: 'O', dir: DIR, sweep: deg(CYC), span: CYC });
    const pushed = k > 0;
    if (pushed) tracks.push({ foot: F, from: at(0), to: at(PUSH_U),
      path: [{ kind: 'arc', foot: F, edge: 'O', dir: DIR, sweep: deg(PUSH_U * CYC), span: 1 }] });
    const sideName = S === 'L' ? 'left' : 'right', freeName = F === 'L' ? 'left' : 'right';
    keys.push(key(0, pushed ? B ? `The weight onto the ${sideName} back outside edge, crossed behind; the ${freeName} foot in front` : `The weight onto the ${sideName} outside edge, crossed in front; the ${freeName} foot behind`
                            : B ? `Gliding on the ${sideName} back outside edge, the ${freeName} foot in front` : `Gliding on the ${sideName} forward outside edge, the ${freeName} foot behind`,
      ON(0, 10, 0, -0.5), pushed ? ON(2, -13, 0, -0.5) : P(-16, -14, 8, 0, NEUTRAL)));
    keys.push(key(0.15, pushed ? `The ${freeName} foot pushing on its outside edge` : `The ${freeName} foot coming round`,
      P(0, 10, 0, -0.5), pushed ? ON(-6, -12, 0, -0.5) : P(-22, -6, 10, 0, NEUTRAL)));
    if (pushed) keys.push(key(PUSH_U, `The end of the push`, P(1, 10, 0, -0.5), ON(-14, -16, 0, -0.5)));
    keys.push({ ...key(0.47, `The ${freeName} foot released`, P(1, 10, 0, -0.5), P(-6, -2, 6, 0, NEUTRAL)), _rel: F });
    if (!B) {
      keys.push(key(0.6, `Coming round from the back`, P(1, 10, 0, -0.5), P(-34, 6, 14, 0, NEUTRAL)));
      keys.push(key(0.72, `Round to the far side of the ${sideName} foot`, P(1, 9, 0, -0.5), P(-8, 28, 10, 0, NEUTRAL)));
      keys.push(key(0.83, `Sweeping in front of the ${sideName} boot`, P(2, 9, 0, -0.5), P(22, 12, 6, 0, NEUTRAL)));
      keys.push(key(0.93, `Sliding across, low, to cross in front`, P(2, 8, 0, -0.5), P(8, -9, 5, 0, NEUTRAL)));
    } else {
      keys.push(key(0.6, `Drawn back under the body, not round`, P(1, 10, 0, -0.5), P(-8, -10, 9, 0, NEUTRAL)));
      keys.push(key(0.72, `Under the hip, the knee bending`, P(1, 9, 0, -0.5), P(0, -9, 8, 0, NEUTRAL)));
      keys.push(key(0.83, `Reaching behind the ${sideName} boot`, P(2, 9, 0, -0.5), P(6, -9, 6, 0, NEUTRAL)));
      keys.push(key(0.93, `Crossing behind, low, onto the rocker`, P(2, 8, 0, -0.5), P(8, -9, 5, 0, NEUTRAL)));
    }
  }
  const Sx = N % 2 ? 'R' : 'L', Fx = Sx === 'L' ? 'R' : 'L', sx = (Sx === 'L' ? 1 : -1) * flip;
  path.push({ kind: 'arc', foot: Sx, edge: 'O', dir: DIR, sweep: deg(END), span: END });
  if (CIRCLE) path.push({ kind: 'arc', foot: Sx, edge: 'O', dir: DIR, sweep: 360, radius: CIRCLE, span: CIRC_S });
  const fin = (t, ph, ff) => ({ ...base, skate: Sx, t, ph, shYaw: (B ? 180 : 0) - 6 * sx, [Sx]: side(ON(0, 10, 0, -0.5), sx), [Fx]: side(ff, sx) });
  keys.push(fin(T(N * CYC), B ? 'The weight onto the last back outside edge, crossed behind' : 'The weight onto the last outside edge, crossed in front', ON(2, -13, 0, -0.5)));
  keys.push(fin(T(N * CYC + 0.25), B ? 'The other foot lifting in front' : 'The other foot lifting from behind', P(-10, -10, 8, 0, NEUTRAL)));
  if (CIRCLE) {
    keys.push(fin(T(N * CYC + END), 'Held round a full circle on the one foot', P(-24, -12, 10, 0, NEUTRAL)));
    keys.push(fin(T(N * CYC + END + CIRC_S / 2), 'Halfway round, the shoulders still', P(-24, -12, 10, 0, NEUTRAL)));
  }
  keys.push(fin(1, CIRCLE ? 'Round the circle, ready for the next three' : B ? 'Gliding out, the free foot in front' : 'Gliding out, the free foot behind', P(-24, -12, 10, 0, NEUTRAL)));
  const m = { name: B ? 'Backward cross strokes' : 'Forward cross strokes',
    note: B ? 'LBO, RBO, LBO, RBO: each foot crossed behind onto its back outside edge, the one in front pushing from its outside edge as they cross and drawn straight back'
            : 'LFO, RFO, LFO, RFO: each foot crossed in front onto its outside edge, the one behind pushing from its outside edge and coming round',
    path, radius: R, duration: total, keys, tracks };
  /* Inside a track the foot is where its track has it: the keys are written from it. */
  const probe = { ...m, keys: m.keys.map(x => ({ ...x, LH: x.sh, RH: x.sh })) };   // hands are added later; the track needs only the feet
  for (const run of trackRuns(probe))
    for (const k of m.keys) if (k.t > run.from + 1e-9 && k.t <= run.to + 1e-9) {
      const q = trackedAt(run, k.t);
      k[run.foot] = { ...k[run.foot], t: +q.t.toFixed(2), n: +q.n.toFixed(2), yaw: +q.yaw.toFixed(2) };
    }
  /* The released foot lifts from wherever its push ended. */
  m.keys.forEach((k, i) => { if (!k._rel) return; const w = k._rel, e = m.keys[i - 1][w];
    k[w] = { ...k[w], t: +(e.t - 6).toFixed(2), n: e.n, z: 7 }; delete k._rel; });
  return m;
};
MOVES.crossStrokes = crossStrokesOf('F');
MOVES['crossStrokes~back'] = crossStrokesOf('B');
VARIANTS.crossStrokes = { label: 'Direction', list: [{ id: '', name: 'Forward' }, { id: 'back', name: 'Backward' }] };
/* CROSS STROKES ON A CIRCLE, the drill (src/data/drills/cross-stroke-circles.md): three cross
   strokes and a one-foot circle, forwards and backwards (the outside forms only). */
MOVES.crossStrokeCircles = { ...crossStrokesOf('F', 3, 250), name: 'Cross strokes and a circle' };
MOVES['crossStrokeCircles~back'] = { ...crossStrokesOf('B', 3, 250), name: 'Backward cross strokes and a circle' };
VARIANTS.crossStrokeCircles = { label: 'Direction', list: [{ id: '', name: 'Forward' }, { id: 'back', name: 'Backward' }] };
/* END CROSS STROKES */
/* THE FLYING CAMEL — 18/12/2026, from a coach's video Martyn transcribed and screenshotted
   (the guidance only). The preparation on the forward outside edge is the forward camel
   itself: knee bent, body forward, the free leg held back and turned out, the hips back.
   Then the kick and the jump, the body staying forward ("too upright ... flying like an
   Axel or waltz jump" is the first mistake she names), the left leg coming up behind,
   turned out, and staying at that height through the landing on the right back outside
   edge, into the back camel. No dropping the body or the leg on landing (her second).
   Speed: the whole entrance runs at the back camel's entrance speed, the lurch the first
   attempts had (moves.js, THE BACK CAMEL). Positions are written in the body's own frame
   (forward, to the side, height) and turned into the track's by the hips' yaw, so the
   half turn in the air carries them round. Verified against a coach: NO. */
{
  const C = MOVES.backCamelSpin, c0 = C.keys[0];
  const V = 110 * Math.PI / C.path[0].span;
  const segs = [
    { kind: 'arc', foot: 'L', edge: 'O', dir: 'F', sweep: 50, radius: 300 },
    { kind: 'line', len: 190 },
    { kind: 'arc', foot: 'R', edge: 'O', dir: 'B', sweep: 30, radius: 220 },
  ].map(g => ({ ...g, span: (g.kind === 'line' ? g.len : g.radius * g.sweep * Math.PI / 180) / V }));
  const D = segs.reduce((a, g) => a + g.span, 0);
  const b0 = segs[0].span / D, b1 = (segs[0].span + segs[1].span) / D;
  /* body frame to track frame: fwd along the hips' facing, side to the skater's right */
  const B = (h, fwd, side, z, extra = {}) => { const A = anterior(h), R = lateral(h);
    return { ...P(+(A[0] * fwd + R[0] * side).toFixed(1), +(A[1] * fwd + R[1] * side).toFixed(1), z), ...extra }; };
  const SH = (h, z) => B(h, 30, 0, z + 42);
  const Lside = Math.sign(c0.L.n * lateral(180)[1]) * Math.abs(c0.L.n);   // the camel's free foot's side, in the body frame
  const base = { arm: [62, 4, 12] };
  const PICK_A = 17, PICK_B = -9.2;
  const keys = [
    { ...base, t: 0, ph: 'Forward outside edge in a forward camel: the knee bent, the body forward, the right leg held back',
      hipZ: 92, hipYaw: 0, shYaw: 0, sh: SH(0, 92), L: P(8, 12, 0, -0.5), R: B(0, -97, 19, 100, { point: POINTED, turnout: 50 }),
      skate: 'L', edge: 'O', dir: 'F' },
    { ...base, t: +(0.6 * b0).toFixed(5), ph: 'The knee bending deeper, the hips held back',
      hipZ: 90, hipYaw: 0, shYaw: 0, sh: SH(0, 90), L: P(9, 12, 0, -0.5), R: B(0, -97, 20, 92, { point: POINTED, turnout: 50 }),
      skate: 'L', edge: 'O', dir: 'F' },
    { ...base, t: +(0.75 * b0).toFixed(5), ph: 'The kick beginning: the right leg sweeping down, long and turned out',
      hipZ: 89, hipYaw: 3, shYaw: 3, sh: SH(3, 89), L: P(8, 11, 0, -0.5), R: B(3, -72, 18, 34, { point: 10, turnout: 52 }),
      skate: 'L', edge: 'O', dir: 'F' },
    /* ONTO THE PICK — 19/12/2026. Coaches' public pages agree the edge is ridden up onto
       the toe pick and the skater pivots there before flying; jumping straight off the
       blade is the error they name. The heel rises within the blade's own pitch, then the
       pick goes in, pinned where it went in, and the kick swings through over it. */
    { ...base, t: +(0.785 * b0).toFixed(5), ph: 'Rising onto the front of the blade, the right leg sweeping down',
      hipZ: 93, hipYaw: 5, shYaw: 5, sh: SH(5, 93), L: P(9, 11, 0.5, 3), R: B(5, -46, 15.5, 30, { point: 0, turnout: 50 }),
      skate: 'L', edge: 'O', dir: 'F' },
    { ...base, t: +(0.82 * b0).toFixed(5), ph: 'On the toe pick: pivoting on it, the right leg swinging through',
      hipZ: 90, hipYaw: 10, shYaw: 10, sh: SH(10, 90), L: { ...PIN(PICK_A, 11, 0, 22), dir: 'F', yaw: 0 }, R: B(10, -28, 16, 25, { point: 0, turnout: 48 }),
      skate: null, edge: null, dir: 'F' },
    { ...base, t: +(0.92 * b0).toFixed(5), ph: 'A quarter turn on the pick, the right leg kicking through, the body still forward',
      hipZ: 93, hipYaw: 50, shYaw: 50, sh: SH(50, 93), L: { ...PIN(PICK_B, 9.9, 0, 30), dir: 'F', yaw: 45 }, R: B(50, -16, 16, 22, { point: 0, turnout: 45 }),
      skate: null, edge: null, dir: 'F' },
    /* The flight, sampled every sixth of it: a key every 26 degrees of rotation, so nothing
       written in the body's frame is cut short by a straight blend across the turn. */
    ...[0, 1, 2, 3, 4, 5].map(i => { const u = i / 6, h = 62 + 118 * u, e = u * u * (3 - 2 * u);
      const z = 100 + 48 * u * (1 - u) - 4 * u;
      return { ...base, t: +(b0 + u * (b1 - b0)).toFixed(5),
        ph: i === 0 ? 'Off the ice, the left leg beginning to rise behind' : 'Turning in the air, the left leg up behind and turned out, the body level',
        hipZ: +z.toFixed(1), hipYaw: +h.toFixed(1), shYaw: +h.toFixed(1), sh: SH(h, z),
        /* the left leg swept on an arc about the hip at a steady length, from under the body
           to the camel's height behind; the right hanging long under the body for the landing */
        L: (() => { const ang = (12 + 92 * e) * Math.PI / 180, r = 84 + 14 * e;
          return B(h, -r * Math.sin(ang), -10 + (Lside + 10) * e, +(z - r * Math.cos(ang)).toFixed(1),
            { point: +(POINTED * Math.max(0, (e - 0.5) / 0.5)).toFixed(1), turnout: +(18 + 42 * e).toFixed(1) }); })(),
        R: B(h, 6, 14, +(z - 80 - 10 * Math.sin(Math.PI * u)).toFixed(1), { turnout: +(40 * (1 - e)).toFixed(1) }),
        skate: null, edge: null, dir: 'F' }; }),
    { ...copyKey(c0), t: +b1.toFixed(5), ph: 'Landing on the right back outside edge, the left leg still up',
      hipZ: 96, sh: SH(180, 96), L: { ...c0.L, z: c0.L.z - 6, turnout: 40 } },
    { ...copyKey(c0), t: 1 },
  ];
  const entry = { name: 'Flying camel entrance', path: segs, radius: 300, duration: +D.toFixed(4), keys };
  MOVES.flyingCamelSpin = withEntry(entry, C, 'Flying camel spin',
    'forward outside edge in a forward camel, the kick and the jump, landing on the right back outside edge in the back camel',
    {}, 'core');
  /* No straightening up on landing: the back camel's own opening positions are upright, which
     on its own page is the entrance, and here would be the jerk the coach warns about. Until
     the camel position itself, the body stays forward at the camel's lean. */
  {
    const F = MOVES.flyingCamelSpin, land = F.entrance.at, camelK = F.keys.find(k => k.t > land && /^Camel/.test(k.ph));
    for (const k of F.keys) if (k.t >= land - 1e-9 && k.t < camelK.t) k.sh = { ...camelK.sh, z: k.hipZ + (camelK.sh.z - camelK.hipZ) };
  }
  MOVES.flyingCamelSpin.turnout = { out: 60, why: 'the flying camel holds the free leg up and turned out through the kick and the flight, as the coach asks' };
}
/* END FLYING CAMEL */
/* THE BUTTERFLY — 22/12/2026, from two skaters' videos Martyn sent (one a tutorial, one in slow
   motion from the side) and Skate Canada's definition: the body already near horizontal at
   the take-off and still horizontal through the flight and on the landing, the free leg
   swung up higher than the upper body and head.

   In on two feet, the left toe set and the right blade round it on a forward inside edge (the
   tutorial calls it the compass, and it is the pivot above, mirrored). The chest folds and
   sweeps low round the turn. The weight goes across onto the left; the right leg is thrown up
   behind; the left follows it off the ice, the two pass each other in the air, and the right
   comes down to land on its back outside edge with the left leg high behind. Three quarters of
   the turning is done on the ice and little of it in the air, as in both videos.

   One circle after another, each step in the rate of turn inside continuity.mjs's: a wide edge
   in, the pivot, a wider arc as the hips leave the pick, a straight flight, the landing edge.
   Positions are in the body's own frame, as the flying camel's are. Verified against a coach: NO. */
{
  const c0 = MOVES.backCamelSpin.keys[0], V = 115, RB = 38, X = 30, LT = 18;
  const segs = [
    { kind: 'arc', foot: 'R', edge: 'I', dir: 'F', sweep: 30, radius: 110 },
    { kind: 'arc', foot: 'R', edge: 'I', dir: 'F', sweep: 60, radius: RB },     // tightening onto it (rig-math.js, radius per segment)
    { kind: 'arc', foot: 'R', edge: 'I', dir: 'F', sweep: 215, radius: RB },
    { kind: 'arc', foot: 'R', edge: 'I', dir: 'F', sweep: 26, radius: 80 },
    { kind: 'line', len: 66 },
    { kind: 'arc', foot: 'R', edge: 'O', dir: 'B', sweep: 85, radius: 130 },
  ].map(g => ({ ...g, span: (g.kind === 'line' ? g.len : g.radius * g.sweep * Math.PI / 180) / V }));
  const D = segs.reduce((x, g) => x + g.span, 0), b = [0];
  for (const g of segs) b.push(b[b.length - 1] + g.span / D);
  const T = (i, f = 0) => +(b[i] + f * (b[i + 1] - b[i] || 0)).toFixed(5);
  const B = (h, fwd, side, z, extra = {}) => { const A = anterior(h), R = lateral(h);
    return { ...P(+(A[0] * fwd + R[0] * side).toFixed(1), +(A[1] * fwd + R[1] * side).toFixed(1), +z.toFixed(1), 0, NEUTRAL), ...extra }; };
  /* a leg at an angle from hanging straight down, swung up behind */
  const leg = (h, z, deg, side, r = 98, turnout = 45) => { const q = deg * Math.PI / 180;
    return B(h, -r * Math.sin(q), side, z - r * Math.cos(q), { turnout, point: deg > 70 ? POINTED : 0 }); };
  const SH = (h, z, lean) => { const q = lean * Math.PI / 180; return B(h, 52 * Math.sin(q), 0, z + 52 * Math.cos(q)); };
  /* the hands swept low past the feet, then out to the sides like wings, a little above the back */
  const hands = (h, fwd, side, z) => { const l = B(h, fwd, -side, z), r = B(h, fwd, side, z); return { LH: PH(l.t, l.n, l.z), RH: PH(r.t, r.n, r.z) }; };
  const low = (h, z) => hands(h, 72, 22, z - 34), wings = (h, z) => hands(h, 34, 62, z + 32);
  const pin = { ...PIN(LT, X - RB, 0, 26), dir: 'F', yaw: 90 }, arm = [62, 4, 12];
  const on = { skate: 'R', edge: 'I', dir: 'F' }, off = { skate: null, edge: null, dir: 'F' };
  const blade = P(LT, X, 0, -0.5);
  const k = (t, ph, z, h, lean, L, R, st, extra = {}) => ({ t, ph, hipZ: +z.toFixed(1), hipYaw: h, shYaw: h, arm, sh: SH(h, z, lean), L, R, ...st, ...extra });
  const air = u => { const h = 118 + 62 * u, z = 99 + 52 * u * (1 - u) - 3 * u, e = u * u * (3 - 2 * u);
    return k(T(4, u), u === 0 ? 'Off the ice, the left leg following the right up behind' : u < 0.7 ? 'The body level, the legs passing each other behind' : 'The right leg coming down to land, the left still rising',
      z, +h.toFixed(1), 78, leg(h, z, -4 + 100 * e, 2 - 16 * e, 84 + 13 * e, 45 * e),
      leg(h, z, u < 0.3 ? 88 + 20 * u : 94 - 88 * ((u - 0.3) / 0.7) ** 1.5, 12, 97 - 13 * e, 45 * (1 - e)), off, wings(+h.toFixed(1), +z.toFixed(1))); };
  const land = (t, ph, z, lean, deg, extra = {}) => ({ ...copyKey(c0), t, ph, hipZ: z, arm, sh: SH(180, z, lean), L: leg(180, z, deg, -14), ...extra });
  const keys = [
    k(0, 'In on the right forward inside edge, the left foot reaching out to the side', 92, 25, 6, B(25, -24, -30, 16, { turnout: 30 }), P(4, 14, 0, -0.5), on, { arm: [70, 0, 14] }),
    k(T(1), 'The feet spreading, the edge tightening', 90, 32, 8, B(32, -6, -34, 14, { turnout: 20 }), P(11, 22, 0, -0.5), on, { arm: [70, 0, 14] }),
    k(T(2), 'The left toe goes in, the feet wide, the arms out', 87, 45, 14, pin, blade, on, { arm: [70, 0, 14] }),
    k(T(2, 0.38), 'Round the left toe, the chest folding down', 85, 45, 52, pin, blade, on),
    k(T(2, 0.7), 'The chest sweeping low round the turn, both knees bent', 86, 45, 84, pin, blade, on, low(45, 86)),
    k(T(3), 'The weight going across onto the left foot', 87, 46, 82, pin, blade, on, hands(46, 62, 40, 70)),
    k(T(3, 0.4), 'The right leg thrown up behind', 92, 74, 80, pin, leg(74, 92, 44, 14, 90), off, hands(74, 50, 58, 104)),
    k(T(3, 0.85), 'Up on the left toe, the right leg level behind', 97, 106, 78, pin, leg(106, 97, 80, 12, 97), off, wings(106, 97)),
    ...[0, 0.17, 0.33, 0.5, 0.67, 0.83].map(air),
    land(T(5), 'Landing on the right back outside edge, the body still level, the left leg up', 96, 76, 100, wings(180, 96)),
    land(T(5, 0.4), 'The left leg carried on up behind, higher than the head', 94, 74, 116, wings(180, 94)),
    land(T(5, 0.72), 'The chest coming up, the leg lowering', 94, 42, 84),
    land(1, 'Gliding out on the back outside edge', 96, 14, 58),
  ];
  const draft = { name: 'Butterfly', note: 'left toe set, round it on RFI with the chest low · weight onto the left · right leg then left up behind, passing in the air · landing RBO, the left leg high',
    path: segs, radius: 110, duration: +D.toFixed(3), speed: 0.5, keys,
    turnout: { out: 60, why: 'both legs are turned out at the hip as they swing up behind, as in the flying camel' } };
  const probe = { ...draft, keys: keys.map(x => ({ ...x, LH: x.sh, RH: x.sh })) };
  for (const r of pinRuns(probe)) for (let i = r.keys[0] + 1; i <= r.keys[1]; i++) {
    const at = pinnedAt(r, keys[i].t);
    keys[i] = { ...keys[i], [r.foot]: { ...keys[i][r.foot], t: +at.t.toFixed(2), n: +at.n.toFixed(2) } };
  }
  MOVES.butterfly = { ...draft, keys };
}
/* END BUTTERFLY */
/* POWER PULLS — 18/12/2026. US Figure Skating's skater checklist for the move: three power
   pulls BI-BO-BI, a change of edge, then a quick back outside rocker and a quick forward
   outside rocker, the set repeated down the diagonal. Built from pieces already drawn: the
   forward change of edge pulls faced the other way (as the forward crossovers were made
   from the backward ones: every position turned half a turn in the track, the feet kept),
   cut after the change of edge onto LBO, then lboRocker (LBO to LFO) and lfoRocker (LFO
   back to LBO), joined by withEntry. One set is drawn. Verified against a coach: NO. */
{
  const turn = f => f && typeof f === 'object' && 't' in f ? { ...f, t: -f.t, n: -f.n } : f;
  const F = { ...MOVES.powerCoePulls, duration: 3.6, ...pullsMove(2, true) };
  const back = { ...F, name: 'Backward power change of edge pulls',
    path: F.path.map(g => ({ ...g, dir: 'B' })),
    keys: F.keys.map(k => ({ ...k, dir: 'B', hipYaw: k.hipYaw + 180, shYaw: k.shYaw + 180,
      sh: turn(k.sh), L: turn(k.L), R: turn(k.R) })) };
  /* "Quick" rockers: the rocker pages' own shapes on a shorter clock. */
  const quick = m => ({ ...m, duration: 2.0 });
  const one = withEntry(sliceMove(back, 0), quick(MOVES.lboRocker), 'Power pulls', '');
  MOVES.powerPulls = withEntry(one, quick(MOVES.lfoRocker), 'Power pulls',
    'LBI, LBO, LBI pulls, a change of edge to LBO · a back outside rocker to LFO · a forward outside rocker back to LBO');
  delete MOVES.powerPulls.entrance;
}

/* The entrances drawn so far. `join` is where the element starts in the authored move;
   `from: [move, join]` takes another move's entrance. Commonest first, from coaches' public
   teaching pages and the programmes held in sources/ (docs/model.md). */
const FO_THREE = 'Forward outside three turn', FI_THREE = 'Forward inside three turn';
/* BACKWARD CROSSOVERS INTO THE LOOP — 04/10/2026, Session 35, agreed with Martyn. "The jump
   is usually approached directly from back crossovers" (Wikipedia, Loop jump). The whole of
   rboCrossover but its held two-foot key: through its last 0.8 s on the right back outside
   edge the left foot comes off its inside-edge push and round to the loop's first key,
   crossed in front. Same foot, edge and circle sense; the circle tightens from 4 m to 1.3.
   IN SLOW MOTION, as Martyn asked on 05/10/2026: the crossovers' 4.4 s are played over 7, so
   they run at 1.6 m/s into the loop's 1.05 instead of braking from 2.6 in their last 0.8 s.
   Not stretched to the loop's own pace (11 s): the page's speed control slows it further.
   A choice, not the default: MOVES.loop is the second jump of every combination. */
const BACK_X = 'Backward crossovers', FI_MOHAWK = 'Forward inside mohawk';
const MOHAWK_ANGLE = -72;
/* HOW FAR THE GLIDING FOOT TURNS AS IT HANDS OVER, in the mohawk (18/10/2026, below). At the
   instant both blades touch, the new one points straight back and the old one forward
   turned by this much, and the hips between them take half the difference each: so it is
   180 less twice the turnout a bent, weight-bearing leg allows (HIP_OUT + KNEE_TWIST_OUT,
   rig-math.js), with 4° to spare. */
const MOHAWK_PIVOT = 180 - 2 * (HIP_OUT + KNEE_TWIST_OUT) + 4;
/* ENTRANCES THAT ARE NOT MOVES OF THEIR OWN: a run written only to be joined to an element,
   with no page and no place on /rig. `from: [name, j]` reads MOVES first, then here. */
/** The views a move is drawn in: all three unless it names fewer (`views`). */
export const viewsOf = id => MOVES[id]?.views ?? ['top', 'side', 'rear'];
export const ENTRANCES = {};
/* THE CAMEL'S FREE LEG RISING FROM THE ENTRANCE — 18/12/2026. Out of the three turn the free
   foot is low behind the skating foot and the camel wants it above the hip, out to its own
   side. Blended straight, the leg folds and the boot points at the ice (freefoot.mjs); this
   was why the camel's entrance waited. Two keys on an arc about the hip at a steady length,
   turned out, the toe flexed until the leg is up: the flying camel's answer to the same rise. */
const riseCamelLeg = M => {
  const a = M.entrance.at, next = M.keys.find(k => k.t > a + 1e-6), prev = [...M.keys].reverse().find(k => k.t <= a + 1e-6);
  if (!next || !prev) return M;
  const w = 'R', p = prev[w], q = next[w];
  const adds = [1 / 4, 2 / 4, 3 / 4].map(u => {
    const ang = (20 + 84 * u) * Math.PI / 180, r = 90 + 8 * u, z = prev.hipZ + (next.hipZ - prev.hipZ) * u;
    return { ...copyKey(next), t: +(prev.t + (next.t - prev.t) * u).toFixed(5), ph: 'The free leg rising behind, long and turned out',
      hipZ: z, sh: { ...next.sh }, L: { ...next.L },
      [w]: { ...P(+(r * Math.sin(ang)).toFixed(1), +(p.n + (q.n - p.n) * u).toFixed(1), +(z - r * Math.cos(ang)).toFixed(1), 0, 0), turnout: 50 } };
  });
  M.keys = [...M.keys.filter(k => k.t <= prev.t + 1e-9), ...adds, ...M.keys.filter(k => k.t >= next.t - 1e-9)];
  M.turnout = { out: 50, why: 'the camel\u2019s free leg rises turned out at the hip, the open hip coaches teach for it' };
  return M;
};

/* A FORWARD INSIDE MOHAWK INTO THE SALCHOW AND THE FLIP — 06/10/2026, Session 36, on the
   turning step (rig-math.js), Martyn's decision of 05/10 that a step between opposed blades
   is skated on a curve. Coaches' public teaching pages give it as the second entrance to
   both jumps after the three turn: a right forward inside edge, the hips opening, and the
   left foot put down backwards at the right's instep onto the take-off edge, the back
   inside edge both jumps leave from.

   ONE CIRCLE. RFI and LBI curve the same way as the three turn's LFO and LBI, so the
   mohawk changes the foot and the direction of the blade, not the lobe.

   THE ANGLE IS FORCED, AND IT IS THE STEP FORWARD'S. With the right blade forward and the
   left backward and both turned out, the hips sit half way between them: 90° less half the
   step. At 58 a side the step must be at least 64 clockwise; the other way round both feet
   would be turned in. 72, so the hips' 54 a side match the step forward's. The new line
   is turned toward the outside of the circle, the side the open hips face away from.

   The glide on the right forward inside edge is the toe loop's first key (the same edge,
   the same pace, 1.05 m/s on the 1.3 m circle); the last key is the jump's own, out of its
   three turn. Verified against a coach: NO. */
{
  const G = 1.4, SET = 0.6, D = G + SET, v = 105, r = 130;
  const deg = s => v * s / r * 180 / Math.PI, at = s => +(s / D).toFixed(5);
  const base = { hipZ: 93, sh: P(-3, 0, 145), arm: [58, 8, 20] };
  for (const id of ['salchow', 'flip']) {
    /* The jump's key where its three-turn entrance ends (ENTRIES' join, segment 2). */
    const tj = boundsOf(MOVES[id])[2], end = copyKey(MOVES[id].keys.find(k => Math.abs(k.t - tj) < 1e-6));
    /* THE MOHAWK AS MARTYN DESCRIBED IT, 18/10/2026, from coaches' videos — replacing the
       turning step (the new blade on a line 72° off the old, a corner in the tracing):

       "The gliding foot faces forward, the body turns into the circle, and the free foot is
       90 degrees from the gliding foot in a T position", heel at the instep, "pointed towards
       the centre of the circle, not behind". "The rotation happens at the transition point,
       so the free foot steps onto the ice backwards" and lands "lined up" with the circle;
       "the gliding foot does a slight rotation" as it hands over; "the skater can turn the
       foot slightly more than 90".

       So the tracing has no corner: the left blade lands running back along the circle. At
       that instant both blades touch, so the hips sit between a left toe pointing straight
       back and a right toe still near forward; what closes the gap is the gliding foot
       turning with the hips as the weight leaves it, a brief pivot declared as a skid (its
       mark is a scrape, not a line). How far it must turn is 180 less both hips' turnout:
       MOHAWK_PIVOT.

       CHECKED AGAINST THE SOURCES, 17/12/2026. BIS (Skills, Definition of Steps, Turns &
       Movements): a mohawk's entry and exit curves are "continuous and of equal depth"; in an
       open mohawk "the heel of the free foot is placed on the ice at the inner side of the
       skating foot, the angle between the two feet being optional", and after the weight
       transfer "the immediate position of the new free foot is behind the heel of the new
       skating foot". Aussie Skate (Instructors Manual, FI open mohawk): "places the free leg
       inside the circle at instep of skating foot (right angle) and transfers weight to free
       foot on BI edge. Shoulders should remain on circle at all times." All of it is what
       Martyn described. With HIP_OUT back at 40 the pivot is 68°: the step is lined up, and
       the gliding foot turns further than "slight" as the weight leaves it. Coach question.

       A RELEASE, NOT A SCRAPE, 17/12/2026, Martyn agreeing. Cecilia Colledge (Skating, January
       1965, "Ice Tips: Mohawks"): the free foot is "drawn up to the instep ... and, at this
       point, placed on the ice on the backward inside edge"; on the outside mohawk the old
       foot "should leave the ice simultaneously"; and "It is most important that the rotation
       be checked with the right hip and shoulder as the left foot takes the ice", after which
       "the right shoulder and leg should be back with the right hip back, down and open".
       IceBeat (09/12/2026) draws the ideal with the feet about 175° apart, which needs nearly
       full turnout, and tells a skater with tight hips to keep the angle "modest". The ISU
       (ice dance Q&A, NZIFSA handbook): a correct turn "must not be jumped or scraped". So the
       gliding foot's turn is declared `release`: on the ice, turning as its weight goes, drawn
       with no swept band and no bar (bootSide), and held by tools/release.mjs to leaving the
       ice straight after. The hips stop where the left foot lands, the shoulders checking. */
    const P_T = 1.12, P_S = G - 0.16;
    ENTRANCES[`rfiMohawk_${id}`] = {
      name: 'A right forward inside edge and a mohawk onto the left back inside edge',
      path: [{ kind: 'arc', foot: 'R', edge: 'I', dir: 'F', sweep: deg(G), span: G, radius: r },
             { kind: 'arc', foot: 'L', edge: 'I', dir: 'B', sweep: deg(SET), span: SET, radius: r }],
      radius: r, duration: D,
      keys: [
        { ...copyKey(MOVES.toeLoop.keys[0]), t: 0 },
        { ...base, t: at(0.8), hipYaw: 15, shYaw: 26, skate: 'R', edge: 'I', dir: 'F',
          ph: 'The hips turning into the circle, the free foot coming forward to the right heel',
          R: P(-1, 14, 0, -0.5), L: P(-16, 2, 10, 0, NEUTRAL) },
        { ...base, t: at(P_T), hipZ: 92, hipYaw: 44, shYaw: 54, skate: 'R', edge: 'I', dir: 'F',
          ph: 'The T: the left heel at the right instep, the toe pointing to the centre of the circle',
          R: P(0, 9, 0, -0.5), L: { ...P(-7, 1, 6, 0, NEUTRAL), yaw: -80 } },
        { ...base, t: at(P_S), hipZ: 94, hipYaw: 80, shYaw: 88, skate: 'R', edge: 'I', dir: 'F',
          ph: 'The transition: the gliding foot starting to turn with the hips, the left foot coming down',
          R: { ...SKID(4, 9, 0, MOHAWK_PIVOT / 2, 'I'), dir: 'F', release: true }, L: { ...P(-6, 1, 5, 0, NEUTRAL), yaw: -100 } },
        /* The hips half way between the left toe (straight back, 180) and the right
           (forward, turned MOHAWK_PIVOT): each foot then asks the same turnout of its hip. */
        { ...base, t: at(G), hipZ: 94, hipYaw: 90 + MOHAWK_PIVOT / 2, shYaw: 90 + MOHAWK_PIVOT / 2,
          skate: 'L', edge: 'I', dir: 'B',
          ph: 'The mohawk: the left blade down backwards at the right instep, lined up with the circle',
          L: ON(-5, 0, 0, -0.5, 'B'), R: { ...SKID(9, 5, 0, MOHAWK_PIVOT, 'I'), dir: 'F', release: true } },
        { ...base, t: at(G + 0.12), hipZ: 93, hipYaw: 128, shYaw: 122, skate: 'L', edge: 'I', dir: 'B',
          ph: 'The right foot lifting behind the left heel, the hips coming round',
          /* The departing right foot turns on round with the hips as it leaves (its yaw the
             direction it is lifting toward, so the boot does not swing as it clears). */
          L: P(-2, 9, 0, -0.5), R: { ...P(9, 6, 6, 0, NEUTRAL), dir: 'F', yaw: 135 } },
        { ...base, t: at(G + 0.35), hipYaw: 142, shYaw: 132, skate: 'L', edge: 'I', dir: 'B',
          ph: 'Checked on the back inside edge, the right hip back and open',
          L: P(-4, 12, 0, -0.5), R: P(7, 8, 13, 0, NEUTRAL) },
        { ...end, t: 1 },
      ] };
  }
}

/* THE FORWARD INSIDE MOHAWK ON ITS OWN PAGE — 19/12/2026. The Salchow's entrance already is
   the turn: RFI, the T, the left blade down backwards at the instep lined up with the circle,
   checked on LBI. Here it runs out on the back inside edge for a second instead of turning
   into the jump, and the left-foot version is its mirror. */
{
  const E = ENTRANCES.rfiMohawk_salchow, OUT = 1.0, D = E.duration + OUT - E.path[1].span;
  const keep = E.keys.slice(0, -1), last = keep[keep.length - 1];
  const sc = E.duration / D;
  MOVES.rfiMohawk = {
    name: 'Right forward inside mohawk', note: FI_MOHAWK + ' · RFI to LBI on one circle',
    radius: E.radius, duration: D,
    path: [E.path[0], { ...E.path[1], sweep: E.path[1].sweep * (D - E.path[0].span) / E.path[1].span, span: D - E.path[0].span }],
    keys: [...keep.map(k => ({ ...copyKey(k), t: +(k.t * sc).toFixed(5) })),
      /* THE EXIT MIRRORS THE ENTRANCE, 23/12/2026, off a coach's video: the free leg goes back
         out behind, long and turned out. It stayed tucked at the heel. */
      { ...copyKey(last), t: 0.86, hipYaw: 152, shYaw: 140, ph: 'The free leg stretching back over the tracing, the check holding',
        R: P(38, 9, 19, 0, NEUTRAL) },
      { ...copyKey(last), t: 1, hipYaw: 158, shYaw: 144, ph: 'Gliding out on the back inside edge, the right leg stretched behind over the tracing',
        R: P(58, 8, 26, 0, NEUTRAL) }] };
  MOVES.lfiMohawk = mirrorMove(MOVES.rfiMohawk, 'Left forward inside mohawk', FI_MOHAWK + ' · LFI to RBI on one circle');
  /* THE FORWARD OUTSIDE MOHAWK, from the inside one. The open mohawk is the same at the feet
     on either edge (BIS: the free heel at the inner side of the skating foot; coaches' FO
     teaching: heel to instep), and the body turns the same way, toward the free side. What
     changes is the circle: on LFO it curves the other way, so the free foot goes down on its
     outside and the body turns against the curve, which is why the outside one is harder.
     So the LFI mohawk's feet and hips, on the other edge, with the lean moved to the other
     side: each key's feet shifted across so the weighted blade sits where it sat, mirrored
     about the hip. */
  const toOutside = (M, name, note) => {
    const sw = o => o && o.edge === 'I' ? { ...o, edge: 'O' } : o;
    const keys = M.keys.map(k => {
      const n0 = k[k.skate]?.n ?? 0, s = -2 * n0;
      const f = o => o ? { ...sw(o), n: +(o.n + s).toFixed(1) } : o;
      return { ...copyKey(k), edge: k.edge === 'I' ? 'O' : k.edge, L: f(k.L), R: f(k.R) };
    });
    return { ...M, name, note, path: M.path.map(sw), keys };
  };
  MOVES.lfoMohawk = toOutside(MOVES.lfiMohawk, 'Left forward outside mohawk', 'Forward outside mohawk · LFO to RBO on one circle');
  MOVES.rfoMohawk = mirrorMove(MOVES.lfoMohawk, 'Right forward outside mohawk', 'Forward outside mohawk · RFO to LBO on one circle');
}
/* END FI MOHAWK PAGES */

/* The Lutz from backward crossovers by a direct backward step onto LBO was built and drawn
   on 04/10/2026 (Session 35) and taken down on 05/10: no source has that step, and Martyn
   asked for Kori Ade's entrance (icoachskating: back crossovers, a step forward, a right
   forward mohawk, then diagonally into the corner), which waits on the turning step. It is
   in git at 9452c05 if its T-stroking step is wanted for anything else. */

export const ENTRIES = {
  salchow:  { join: 2, list: [{ id: 'three', name: FO_THREE },
                              { id: 'mohawk', name: FI_MOHAWK, from: ['rfiMohawk_salchow', 2] }] },
  flip:     { join: 2, list: [{ id: 'three', name: FO_THREE },
                              { id: 'mohawk', name: FI_MOHAWK, from: ['rfiMohawk_flip', 2] }] },
  toeLoop:  { join: 2, list: [{ id: 'three', name: FI_THREE }] },
  loop:     { join: 0, list: [{ id: 'edge',  name: 'Back outside edge' },
                              { id: 'three', name: FI_THREE, from: ['toeLoop', 2] },
                              { id: 'crossovers', name: BACK_X, from: ['rboCrossover', MOVES.rboCrossover.path.length], secs: 7 }] },
  /* The Euler is skated between two jumps, so its back outside edge is the landing edge of
     the jump before it (18/12/2026). */
  euler:    { join: 0, list: [{ id: 'edge',  name: 'Back outside edge, the landing of the jump before' }] },
  /* The flying camel's take-off edge is skated as a forward camel (a coach's video, 18/12/2026). */
  flyingCamelSpin: { join: 0, list: [{ id: 'camel', name: 'Forward outside edge in a forward camel' }] },
};
/* Variants: built, named and added to MOVES. */
for (const [id, E] of Object.entries(ENTRIES)) {
  const core = sliceMove(MOVES[id], E.join);
  for (const v of E.list.slice(1)) {
    const [src, j] = v.from, cut = sliceMove(MOVES[src] ?? ENTRANCES[src], 0, j);
    /* `secs`: the entrance played over that many seconds instead of its own, the keys where
       they were on its clock and every segment's span scaled with it. */
    const k = v.secs ? v.secs / cut.duration : 1;
    const entry = k === 1 ? cut : { ...cut, duration: v.secs, path: cut.path.map(g => ({ ...g, span: g.span * k })) };
    MOVES[`${id}@${v.id}`] = withEntry(entry, E.join ? core : MOVES[id],
      `${MOVES[id].name}, from a ${v.name.toLowerCase()}`, `${v.name} · ${MOVES[id].note}`);
  }
}

/* A double has its single's entrances: doubleOf reads the single's keys, whichever entrance
   they start with. */
for (const [id, E] of Object.entries(ENTRIES)) {
  const dbl = 'double' + id[0].toUpperCase() + id.slice(1);
  if (!MOVES[dbl]) continue;
  ENTRIES[dbl] = { join: E.join, list: E.list.map(v => ({ ...v })) };
  for (const v of E.list.slice(1))
    MOVES[`${dbl}@${v.id}`] = doubleOf(MOVES[`${id}@${v.id}`], `${MOVES[dbl].name}, from a ${v.name.toLowerCase()}`,
      `${v.name} · ${MOVES[dbl].note}`);
}

/* EVERY SPIN THAT CENTRES ON A BACK INSIDE EDGE IS ENTERED FROM A FORWARD OUTSIDE EDGE AND A
   THREE TURN: the skater steps onto a deep forward outside edge, the knee bent, and turns the
   three into the spin (coaches' public teaching pages, base guidance only; one centres the spin
   on that three turn). The entrance is the Salchow's, the same edge and the same turn, and it
   becomes the spin's default: the spin's own wide and tightening arcs on the back inside edge
   follow it as before.

   AT THE SALCHOW'S PACE, IN SLOW MOTION. A spin is entered fast: its own first arc runs at
   nearly five metres a second, and the Salchow's three is drawn at about one. Redrawn at the
   spin's speed the three turn took a twelfth of a second, the free boot turned 31° a frame,
   and its cusp, whose depth is a fraction of its length on the ice (rig-math.js, cuspAt),
   pushed the blade out from under the body (lean.mjs). So the entrance keeps the Salchow's
   path and clock, and the skater picks up the spin's speed out of the turn: the doubles'
   rule (doubleOf) of slowing the part a reader needs to see. At 56 frames a second that
   pick-up was a lurch (continuity.mjs: 6.7 cm a frame against 5); the move runs at no
   fewer than ENTRY_FPS, at which it is 3.2. */
const ENTRY_FPS = 120;
/* THE JOIN IS THE SALCHOW'S, THE KEY OUT OF THE THREE TURN CHECKED ON THE BACK INSIDE EDGE,
   and the spin's own first key is dropped. Joined at the spin's first key, the three turned
   the skater into a pose the Salchow's three was never written to reach: the camel's free
   leg went from low in front to above the hip behind inside the turn (freefoot.mjs: 67.8°
   against 60), and the shoulders the spin carries forward pushed the body off the blade's
   edge at the apex (lean.mjs, 2.7 cm). Out of the three, the spin's second key, where the
   circle is tightening, is reached across the whole wide arc. The spins as they stood, which
   entries.mjs checks the join against, are kept in CORES. */
export const CORES = {};
/* THE CAMEL WAITED until 18/12/2026. Out of the Salchow's three its free leg has to go from
   low behind to above the hip, and every route tried passed through a bent knee with the
   shin level and the boot pointing at the ice (freefoot.mjs, 83 to 89° against 60). What was
   missing was the hip: a free leg could not turn out (rig-math.js, freeTurnFace). Turned out
   and swept on an arc about the hip, it rises cleanly (riseCamelLeg). */
{
  /* THE ENTRY EDGE IS HALF A CIRCLE, TIGHTENING — 18/10/2026, after the coach check of
     10/10. The Salchow's 60° of forward outside edge was about a fifth of what coaches
     skate into a spin: ISI's skater goes "a half circle back to the line", Brusch comes
     "around 3/4 of a circle before spinning", and the edge should "progressively diminish
     in diameter as it approaches the three". Two wider arcs now come before the Salchow's
     own, 2.4 m then 1.7 m then its 1.3, 180° in all, slowing from 1.9 m/s to its 1.04. */
  const three = sliceMove(MOVES.salchow, 0, 2), k0 = three.keys[0];
  const s1 = 240 * 70 * Math.PI / 180 / 190, s2 = 170 * 50 * Math.PI / 180 / 145;
  const wide = {
    name: 'The spin entry edge, tightening',
    path: [{ kind: 'arc', foot: 'L', edge: 'O', dir: 'F', sweep: 70, span: s1, radius: 240 },
           { kind: 'arc', foot: 'L', edge: 'O', dir: 'F', sweep: 50, span: s2, radius: 170 }],
    radius: 240, duration: s1 + s2,
    keys: [{ ...copyKey(k0), t: 0, hipZ: 95, ph: 'Onto the entry edge, the circle wide' },
           { ...copyKey(k0), t: +(s1 / (s1 + s2)).toFixed(5), ph: 'The entry edge tightening towards the three' },
           { ...copyKey(k0), t: 1 }] };
  const entry = withEntry(wide, three, 'Forward outside edge and three turn', '');
  delete entry.entrance;
  ENTRANCES.spinEntry = entry;
  for (const id of ['uprightSpin', 'sitSpin', 'changeFootSpin', 'combinationSpin', 'laybackSpin', 'attitudeSpin', 'biellmannSpin', 'camelSpin']) {
    const m = CORES[id] = MOVES[id];
    MOVES[id] = withEntry(entry, m, m.name, `forward outside edge and three turn · ${m.note}`, {}, 'entry');
    if (id === 'camelSpin') riseCamelLeg(MOVES[id]);
    MOVES[id].frames = Math.max(MOVES[id].frames, Math.round(ENTRY_FPS * MOVES[id].duration));
    /* The skating-side arm in front on the entry edge, as on the crossover entrance below. */
    for (const k of MOVES[id].keys)
      if (k.skate === 'L' && k.edge === 'O' && k.dir === 'F') { k.armL = [34, 40, 22]; k.armR = [64, 2, 18]; }
    ENTRIES[id] = { join: entry.path.length, list: [{ id: 'three', name: FO_THREE, from: ['spinEntry', entry.path.length] }] };
  }
}
/* THE BACK SPIN'S ENTRANCE — 18/12/2026, checked against coaches' public material (the
   guidance only): a right forward inside three turn, the blade rocking over from the forward
   inside edge onto the back outside edge the spin is on. The forward spins' half circle of
   tightening entry edge, on RFI, then the three (MOVES.rfiThree, its entry edge and turn). */
{
  const three = sliceMove(MOVES.rfiThree, 0, 2), k0 = three.keys[0];
  const s1 = 240 * 70 * Math.PI / 180 / 190, s2 = 170 * 50 * Math.PI / 180 / 145;
  const wide = {
    name: 'The back spin entry edge, tightening',
    path: [{ kind: 'arc', foot: 'R', edge: 'I', dir: 'F', sweep: 70, span: s1, radius: 240 },
           { kind: 'arc', foot: 'R', edge: 'I', dir: 'F', sweep: 50, span: s2, radius: 170 }],
    radius: 240, duration: s1 + s2,
    keys: [{ ...copyKey(k0), t: 0, ph: 'Onto the right forward inside edge, the circle wide' },
           { ...copyKey(k0), t: +(s1 / (s1 + s2)).toFixed(5), ph: 'The inside edge tightening towards the three' },
           { ...copyKey(k0), t: 1 }] };
  const entry = withEntry(wide, three, 'Right forward inside edge and three turn', '');
  delete entry.entrance;
  ENTRANCES.backSpinEntry = entry;
  const m = CORES.backSpin = MOVES.backSpin;
  MOVES.backSpin = withEntry(entry, m, m.name, `right forward inside three turn · ${m.note}`, {}, 'entry');
  MOVES.backSpin.frames = Math.max(MOVES.backSpin.frames, Math.round(ENTRY_FPS * MOVES.backSpin.duration));
  ENTRIES.backSpin = { join: entry.path.length, list: [{ id: 'three', name: 'Right forward inside three turn', from: ['backSpinEntry', entry.path.length] }] };
}
/* END BACK SPIN ENTRANCE */
/* THE CATCH-FOOT SPIRAL — 23/12/2026, off two skaters' videos. The forward spiral, then the free
   knee bends, the hand on the same side takes the boot, thumb up, and the foot is lifted by
   it. Drawn for an ordinary back: the thigh about level behind, the boot at the height of the
   head, the body between the spiral's lean and upright. The skating-side arm stays forward,
   which is what balances the leg. Verified against a coach: NO. */
{
  const S = MOVES.spiral, base = { skate: 'L', edge: 'O', dir: 'F', L: P(0, 13, 0, 0), arm: [66, 8, 20], hipYaw: -4 };
  const F = (t, n, z, turnout) => ({ ...P(t, n, z, 0, NEUTRAL), turnout }), H = (t, n, z) => PH(t, n, z);
  const held = { hipZ: 94, hipYaw: 0, shYaw: -48, sh: P(17, 0, 143), spine: P(13, 0, 116), LH: H(76, -16, 146) };
  MOVES.catchFootSpiral = { ...S, name: 'Catch-foot spiral', duration: 6,
    note: 'left forward outside edge · the spiral, the right hand to the right boot, the foot lifted',
    keys: [
      { ...base, t: 0, ph: 'Gliding on the edge, the free leg stretched behind', hipZ: 95, shYaw: -10, sh: P(8, 0, 145), R: F(-64, 4, 34, 25) },
      { ...base, t: 0.20, ph: 'Into the spiral, the free leg rising', hipZ: 94, shYaw: -14, sh: P(26, 0, 136), R: F(-93, 4, 88, 30), LH: H(78, -20, 126), RH: H(4, 62, 118) },
      { ...base, t: 0.36, ph: 'The free knee bending, the right hand reaching back, thumb up', hipZ: 94, shYaw: -34, sh: P(22, 0, 138), R: { ...F(-76, 10, 116, 35), held: true }, LH: H(78, -18, 136), RH: H(-32, 34, 126) },
      { ...base, ...held, t: 0.48, ph: 'The boot in the hand', sh: P(17, 0, 141), R: { ...F(-70, 10, 126, 6), held: true }, RH: H(-57, 12, 131) },
      { ...base, ...held, t: 0.64, ph: 'Lifting the foot with the hand, the arm in front', R: { ...F(-68, 10, 136, 0), held: true }, RH: H(-56, 12, 140) },
      { ...base, ...held, t: 1, ph: 'Held: the foot at the height of the head, the edge running', R: { ...F(-68, 10, 139, 0), held: true }, RH: H(-56, 12, 143) },
    ] };
  straighten(MOVES.catchFootSpiral);
}
/* END CATCH-FOOT SPIRAL */
/* THE FLYING SIT SPIN — 23/12/2026, off a coach's lesson and the ISU's own video. In on the forward
   spins' edge, deep, the free leg level behind and the arms back; the leg swings round the side to the
   front as the skater comes up onto the toe; then the jump, the skating thigh pulled up and the
   free leg open in front, half a turn in the air and no more; down on the toe of the SAME foot with
   the free leg still open, and only then into the sit. The flight's speed and the pinned pick are the
   flying camel's (above), and so is the body frame. Verified against a coach: NO. */
{
  const C = CORES.sitSpin, V = 110 * Math.PI / MOVES.backCamelSpin.path[0].span;
  const segs = [
    { kind: 'arc', foot: 'L', edge: 'O', dir: 'F', sweep: 50, radius: 380 },
    { kind: 'arc', foot: 'L', edge: 'O', dir: 'F', sweep: 60, radius: 300 },
    { kind: 'line', len: 185 },
    { kind: 'arc', foot: 'L', edge: 'I', dir: 'B', sweep: 30, radius: 220 },
  ].map(g => ({ ...g, span: (g.kind === 'line' ? g.len : g.radius * g.sweep * Math.PI / 180) / V }));
  const D = segs.reduce((a, g) => a + g.span, 0), b0 = (segs[0].span + segs[1].span) / D, b1 = b0 + segs[2].span / D;
  const B = (h, fwd, side, z, extra = {}) => { const A = anterior(h), R = lateral(h);
    return { ...P(+(A[0] * fwd + R[0] * side).toFixed(1), +(A[1] * fwd + R[1] * side).toFixed(1), +z.toFixed(1), 0, NEUTRAL), ...extra }; };
  const SH = (h, z, lean) => { const q = lean * Math.PI / 180; return B(h, 52 * Math.sin(q), 0, z + 52 * Math.cos(q)); };
  const on = { skate: 'L', edge: 'O', dir: 'F' }, off = { skate: null, edge: null, dir: 'F' };
  const k = (t, ph, z, h, lean, L, R, st, arm) => ({ t: +t.toFixed(5), ph, hipZ: +z.toFixed(1), hipYaw: +h.toFixed(1), shYaw: +h.toFixed(1), sh: SH(h, z, lean), L, R, arm, ...st });
  const blade = (t, p = -0.5) => P(t, 13, 0, p);
  const keys = [
    k(0, 'Onto the left forward outside edge, the arms back', 90, 0, 14, blade(8), B(0, -60, 12, 34, { turnout: 30 }), on, [58, -20, 14]),
    k(0.42 * b0, 'Deep into the skating knee, the free leg level behind', 76.5, 0, 32, blade(18.5), B(0, -90, 14, 60, { turnout: 45 }), on, [58, -26, 6]),
    k(0.66 * b0, 'The free leg starting round, the edge held', 74, 2, 26, blade(20), B(2, -64, 58, 48, { turnout: 45 }), on, [64, -10, 8]),
    k(0.80 * b0, 'The free leg swinging out past the side', 80, 4, 16, blade(16), B(4, 2, 84, 46, { turnout: 35 }), on, [66, 6, 6]),
    k(0.89 * b0, 'Rising onto the front of the blade, the free leg coming to the front', 92, 8, 8, P(8, 12, 0.5, 3), B(8, 50, 62, 52, { turnout: 25 }), on, [62, 20, 2]),
    k(0.925 * b0, 'On the toe pick, the free leg in front', 91, 14, 6, { ...PIN(17, 12, 0, 22), dir: 'F', yaw: 0 }, B(14, 66, 40, 56, { turnout: 15 }), off, [58, 28, 0]),
    k(0.968 * b0, 'Springing up off the toe, the arms in front', 97, 46, 6, { ...PIN(-9, 11, 0, 30), dir: 'F', yaw: 40 }, B(46, 74, 28, 66), off, [50, 36, 0]),
    ...[0, 1, 2, 3, 4, 5].map(i => { const u = i / 6, h = 58 + 122 * u, up = Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.02));
      const z = 100 + 40 * u * (1 - u) - 5 * u;
      return k(b0 + u * (b1 - b0), i === 0 ? 'Off the ice, the skating thigh pulling up' : i < 4 ? 'The sit in the air: the thigh up, the free leg open in front' : 'The skating leg reaching down for the ice',
        z, h, 6 + 26 * up, B(h, 4 + 22 * up, -8, z - 82 + 37 * up), B(h, 76 + 4 * up, 24, z - 36 + 8 * up), off, [46, 38, 4]); }),
    { ...k(b1, 'Down on the front of the same foot, the free leg still open', 93, 180, 14, P(-4, 16, 0, 1.6), B(180, 74, 22, 46), { skate: 'L', edge: 'I', dir: 'B' }, [46, 38, 6]) },
    { ...k(1, 'The knee giving, the free leg closing in front', 86, 180, 24, P(-18, 16, 0, 1.6), B(180, 80, 12, 36), { skate: 'L', edge: 'I', dir: 'B' }, [48, 34, 8]) },
  ];
  const entry = { name: 'Flying sit entrance', path: segs, radius: 300, duration: +D.toFixed(4), keys };
  const probe = { ...entry, keys: keys.map(x => ({ ...x, LH: x.sh, RH: x.sh })) };
  for (const r of pinRuns(probe)) for (let i = r.keys[0] + 1; i <= r.keys[1]; i++) {
    const at = pinnedAt(r, keys[i].t);
    keys[i] = { ...keys[i], [r.foot]: { ...keys[i][r.foot], t: +at.t.toFixed(2), n: +at.n.toFixed(2) } };
  }
  const core = { ...C, keys: C.keys.map(copyKey) };
  Object.assign(core.keys[1], { ph: 'The circle tightening, sinking towards the sit', hipZ: 74, sh: P(-22, 0, 118), L: P(-32, 14, 0, 1.9), R: P(-86, -4, 28, 0, POINTED) });
  MOVES.flyingSitSpin = withEntry(entry, core, 'Flying sit spin',
    'left forward outside edge · up off the toe, the thigh pulled up and the free leg in front · landing on the same foot, down into the sit', {}, 'entry');
  MOVES.flyingSitSpin.turnout = { out: 60, why: 'the free leg is held turned out behind on the edge and through the swing round the side' };
}
ENTRIES.flyingSitSpin = { join: 0, list: [{ id: 'edge', name: 'Left forward outside edge' }] };
/* END FLYING SIT */
/* THE COMBINATION SPIN WITH ITS CAMEL — 23/12/2026, off a coach's drills and a skater's camel, sit
   and back scratch. Camel, sit, upright on one foot. The page used to say this rig could not draw a
   free leg going out of a camel; the flying sit found the way: long and turned out, round the side
   and down, never folded under the hip. The coach asks for exactly that, the leg kept stretched as it
   comes round into the sit, because a bent one loses the speed. The skating knee gives as the leg
   passes the side. The camel is the camel spin's own and the rest is the combination's. */
{
  const A = CORES.camelSpin, C = CORES.combinationSpin;
  const swing = { kind: 'arc', foot: 'L', edge: 'I', dir: 'B', sweep: 360, radius: R_SPIN, rate: 0.95 };
  const segs = [...A.path.slice(0, 5), { ...swing, span: swing.sweep / 360 / swing.rate }, ...C.path.slice(3)];
  const total = segs.reduce((x, g) => x + g.span, 0);
  const secsA = A.path.reduce((x, g) => x + g.span, 0), secsC = C.path.reduce((x, g) => x + g.span, 0);
  const a1 = A.path.slice(0, 5).reduce((x, g) => x + g.span, 0), c0 = C.path.slice(0, 3).reduce((x, g) => x + g.span, 0);
  const b1 = a1 + swing.sweep / 360 / swing.rate, T = x => +(x / total).toFixed(5);
  const cam = A.keys.filter(k => k.t * secsA <= a1 + 1e-6).map(k => ({ ...copyKey(k), t: T(k.t * secsA) }));
  const last = copyKey(cam[cam.length - 1]), sit = C.keys.filter(k => k.t * secsC >= c0 - 0.02);
  if (last.t < T(a1) - 1e-6) cam.push({ ...last, t: T(a1), ph: 'The camel held to the end' });
  const mid = (u, ph, hipZ, lt, sh, R, turnout, arm) => ({ t: T(a1 + (b1 - a1) * u), ph, hipZ, hipYaw: 180, shYaw: 174, sh: P(...sh), arm,
    L: P(lt, 12, 0, 2.2), R: { ...P(...R, 0, NEUTRAL), turnout }, skate: 'L', edge: 'I', dir: 'B' });
  const keys = [...cam,
    mid(0.32, 'The free leg coming down and round the side, kept long', 97, -2, [-34, 0, 137], [58, -64, 66], 45, [60, 14, 10]),
    mid(0.56, 'The free leg out to the side, the skating knee giving', 90, -10, [-20, 0, 135], [-4, -92, 50], 40, [60, 16, 8]),
    mid(0.79, 'The free leg coming round to the front, sinking into the sit', 70, -34, [-26, 0, 113], [-66, -56, 32], 25, [54, 16, 10]),
    ...sit.map((k, i) => ({ ...copyKey(k), t: i ? T(b1 + k.t * secsC - c0) : T(b1) }))];
  const core = { ...C, name: 'Combination spin, camel first', path: segs, keys, duration: +total.toFixed(4),
    note: 'back inside edge: camel, sit, upright, one foot and one centre' };
  CORES['combinationSpin~camel'] = core;
  MOVES['combinationSpin~camel'] = withEntry(ENTRANCES.spinEntry, core, core.name, `forward outside edge and three turn · ${core.note}`, {}, 'entry');
  riseCamelLeg(MOVES['combinationSpin~camel']);
  { const v = MOVES['combinationSpin~camel'], o = MOVES.combinationSpin;       // as many frames a second as the shorter one
    v.frames = Math.max(v.frames ?? 320, Math.round(1.1 * (o.frames ?? 320) / o.duration * v.duration)); }
  for (const k of MOVES['combinationSpin~camel'].keys)
    if (k.skate === 'L' && k.edge === 'O' && k.dir === 'F') { k.armL = [34, 40, 22]; k.armR = [64, 2, 18]; }
  MOVES['combinationSpin~camel'].turnout = { out: 60, why: 'the camel\u2019s free leg is turned out at the hip and stays so as it comes round the side' };
  VARIANTS.combinationSpin = { label: 'Positions', list: [{ id: '', name: 'Sit, upright' }, { id: 'camel', name: 'Camel, sit, upright' }] };
}
/* END CAMEL COMBINATION */
/* THE ILLUSION — 23/12/2026, off a coach's lesson. The upright spin's entrance; in the first turn
   after the three the body drops forward and the free leg goes up behind, the two one line
   swinging about the hip, the free-side hand down to the ice close by the skating foot; then
   straight back up into the upright spin. The free leg is kept behind from the three turn on, for the
   attitude spin's reason. Coaches who name things strictly call this the bounce and keep "illusion"
   for the back spin's; the page says so. Verified against a coach: NO. */
{
  const C = CORES.uprightSpin, z0 = 98.5, D2 = Math.PI / 180;   // z0 was 95 until 23/12/2026 (straighten)
  const ill = { kind: 'arc', foot: 'L', edge: 'I', dir: 'B', sweep: 400, radius: 12, rate: 1.0 };
  ill.span = ill.sweep / 360 / ill.rate;
  const src = C.path.map(g => ({ ...g, span: g.rate ? g.sweep / 360 / g.rate : g.span }));
  const path = [...src.slice(0, 2), ill, { ...src[2], sweep: 400, span: 400 / 360 / src[2].rate }, ...src.slice(3)];
  const total = path.reduce((x, g) => x + g.span, 0), bd = [0]; for (const g of path) bd.push(bd[bd.length - 1] + g.span / total);
  const at = (i, u) => +(bd[i] + (bd[i + 1] - bd[i]) * u).toFixed(5);
  const k0 = C.keys, near = re => copyKey(k0.find(x => re.test(x.ph)));
  const mk = (t, ph, lean, deg, r, side, extra = {}) => ({ t, ph, hipZ: extra.z ?? z0, hipYaw: 180, shYaw: extra.sy ?? 180, arm: [62, 6, 14],
    sh: P(+(-52 * Math.sin(lean * D2)).toFixed(1), 0, +((extra.z ?? z0) + 52 * Math.cos(lean * D2)).toFixed(1)), L: P(-3.9, 12, 0, 2.2),
    R: { ...P(+(r * Math.sin(deg * D2)).toFixed(1), side, +((extra.z ?? z0) - r * Math.cos(deg * D2)).toFixed(1), 0, deg > 70 ? POINTED : NEUTRAL), turnout: extra.to ?? 40 },
    skate: 'L', edge: 'I', dir: 'B', ...(extra.h ?? {}) });
  const h = (l, r) => ({ h: { LH: PH(...l), RH: PH(...r) } });
  const first = copyKey(k0[0]), tight = near(/^The circle tightening/), cen = near(/^Centred/);
  Object.assign(first, { R: { ...P(26, -14, 24, 0, NEUTRAL), turnout: 30 } });
  Object.assign(tight, { t: at(1, 0), ph: 'The circle tightening, the free leg kept behind', R: { ...P(32, -14, 28, 0, NEUTRAL), turnout: 35 } });
  const keys = [
    { ...first, t: 0 }, tight,
    mk(at(2, 0), 'Centred, the body still upright', 6, 32, 78, -12, { to: 40 }),
    mk(at(2, 0.24), 'The body dropping forward, the free leg swinging up behind', 62, 74, 93, -8, h([-36, 62, 128], [-62, -40, 70])),
    mk(at(2, 0.46), 'The illusion: the head below the hips, the hand to the ice, the leg high', 122, 130, 96, -6, h([-4, 64, 95], [-38, -14, 9])),
    mk(at(2, 0.58), 'At the bottom of the swing', 126, 133, 97, -6, h([-2, 62, 93], [-36, -13, 8])),
    mk(at(2, 0.80), 'Swinging back up, the leg coming down as the body rises', 62, 76, 93, -8, h([-40, 60, 124], [-50, -58, 104])),
    mk(at(3, 0), 'Upright again, the free leg behind', 6, 26, 72, -24, { to: 30 }),
    { ...mk(at(3, 0.8), 'Spinning upright, the arms gathering', 3, 12, 62, -28, { to: 30 }), arm: [44, 6, 16] },
    { ...near(/^Wind-up/), t: at(5, 0.45) }, { ...near(/^Wind-up/), t: at(6, 0), ph: 'The last of the wind-up, still centred' },
    { ...copyKey(k0[k0.length - 1]), t: 1 },
  ];
  const core = { ...C, name: 'Illusion', path, duration: +total.toFixed(4), keys, note: 'back inside edge: centred, the body down and the leg up in one swing, then upright' };
  CORES.illusion = core;
  MOVES.illusion = withEntry(ENTRANCES.spinEntry, core, 'Illusion', `forward outside edge and three turn · ${core.note}`, {}, 'entry');
  MOVES.illusion.frames = Math.max(MOVES.illusion.frames, MOVES.uprightSpin.frames);
  for (const k of MOVES.illusion.keys)
    if (k.skate === 'L' && k.edge === 'O' && k.dir === 'F') { k.armL = [34, 40, 22]; k.armR = [64, 2, 18]; }
}
ENTRIES.illusion = { join: ENTRANCES.spinEntry.path.length, list: [{ id: 'three', name: FO_THREE, from: ['spinEntry', ENTRANCES.spinEntry.path.length] }] };
/* END ILLUSION */
/* THE CROSS-FOOT SPIN — 23/12/2026. Skate Canada: an upright spin with both feet on the ice,
   the feet crossed in front or behind. Entered here from the back spin, which a skater known
   for it gives as one of the easier ways in: the crossed free foot is put down, the weight goes
   even between the two, and lifting it again leaves the back spin's exit. The two blades are
   across the axis from each other as the two-foot spin's are, on the other sides: the right
   foot is on the skater's left. Verified against a coach: NO. */
{
  const B = CORES.backSpin, n = B.path.length, arc = (sweep, rate, o = {}) =>
    ({ kind: 'arc', foot: 'R', edge: 'O', dir: 'B', sweep, radius: 12, rate, span: sweep / 360 / rate, ...o });
  const pre = B.path.slice(0, n - 4).map(g => ({ ...g }));
  const path = [...pre, arc(400, 1.8), arc(180, 1.7), arc(900, 1.8, { position: 'upright' }),
    arc(540, 2.5, { windup: true }), arc(120, 1.7), { ...B.path[n - 1] }];
  const dur = path.reduce((x, g) => x + g.span, 0); let c = 0; const b = [0, ...path.map(g => (c += g.span) / dur)];
  const p = pre.length, find = re => B.keys.find(k => re.test(k.ph));
  const K = (t, k, o = {}) => ({ ...copyKey(k), t: +t.toFixed(5), ...o });
  const early = B.keys.filter(k => k.t * B.duration <= pre.reduce((x, g) => x + g.span, 0) + 1e-3).map(k => K(k.t * B.duration / dur, k));
  early[early.length - 1].t = +b[p].toFixed(5);
  const held = find(/^Held/), exit = B.keys[B.keys.length - 1];
  const both = (t, ph, o = {}) => K(t, held, { ph, edge: null, sh: P(0, 0, 148), arm: [40, 6, 18], R: P(3, 12, 0, 1.4), L: ON(-3, -12, 0, 0.5), ...o });
  const keys = [...early,
    K(b[p] + (b[p + 1] - b[p]) * 0.55, find(/^The free leg crossed/)),
    K(b[p + 1], held, { ph: 'Spinning on the right foot, the left crossed low in front', L: P(-14, -4, 7, 0, NEUTRAL) }),
    both(b[p + 2], 'The left blade put down, the feet crossed, the weight going even'),
    both(b[p + 3], 'Held: spinning on both feet, the legs crossed'),
    both(b[p + 3] + (b[p + 4] - b[p + 3]) * 0.55, 'Wind-up: the arms drawn in, and it quickens', { hipZ: 99, sh: P(0, 0, 149), arm: [17, 2, 12] }),
    both(b[p + 4], 'The last turn, still centred', { edge: 'O', hipZ: 99, sh: P(0, 0, 149), arm: [18, 2, 12] }),
    K(b[p + 5], held, { ph: 'The left foot lifting, the weight back on the right', arm: [44, 6, 18], L: P(-14, 0, 10, 0, NEUTRAL) }),
    K(1, exit)];
  const m = CORES.crossFootSpin = { ...B, name: 'Cross-foot spin', path, duration: +dur.toFixed(4), keys,
    note: 'the back spin, then the left foot put down crossed in front: both feet, wound up, and out on the right back outside edge' };
  const into = ENTRANCES.backSpinEntry, from = ENTRIES.backSpin;
  MOVES.crossFootSpin = withEntry(into, m, m.name, `right forward inside three turn · ${m.note}`, {}, 'entry');
  MOVES.crossFootSpin.frames = Math.max(MOVES.crossFootSpin.frames, Math.round(ENTRY_FPS * MOVES.crossFootSpin.duration));
  ENTRIES.crossFootSpin = { join: from.join, list: from.list.map(v => ({ ...v })) };
}
/* END CROSS-FOOT SPIN */
/* THE TWO-FOOT SPIN FROM BACKWARD CROSSOVERS — 18/12/2026 (Ice Skating Australia). Tried
   first by joining the crossovers to the spin where they stood: at the instant the left foot
   takes the weight crossed in front, the left blade is INSIDE the right, and the spin opens
   with the right inside the left, so the join slid both blades across each other.

   So the spin's opening is written from the crossover instead. The crossovers run to the
   last left foot crossing in front (the weight onto LBI, the right outside it); then the
   crossover's own under-push follows, and the right foot comes round behind to the inside,
   exactly as it would for another crossover. There it is put down and KEPT down: that is
   the two-foot spin's arrangement, the right inside, the left outside, the left the blade the
   tracing is built from. The glide on both feet tightens the circle into the spin's own
   first arc, and the hip settles between the feet as it does.

   SPEED. The crossovers run at 2.6 m/s and the spin's own opening arc at about 4.8, so the
   three arcs between climb: the under-push at 2.9, the glide on two feet at 3.2 and the pull
   into the spin at 4.2 (continuity.mjs holds the steps under its lurch bound). Whether 4.8
   m/s is right for a beginner's spin is a question about the spin, not this entrance.
   Verified against a coach: NO. */
{
  const X = MOVES.rboCrossover, nX = X.path.length - 2;            // up to the last LBI segment
  const head = sliceMove(X, 0, nX), lbi = secsPath(X)[nX];
  const PUSHS = lbi.span, GLIDE = 0.55, PULL = 0.45;
  const deg = (v, s, r) => v * s / r * 180 / Math.PI;
  const D = head.duration + PUSHS + GLIDE + PULL, at = s => +(s / D).toFixed(5);
  const s0 = head.duration, s1 = s0 + PUSHS, s2 = s1 + GLIDE;
  const base = { hipZ: 94, hipYaw: -180, shYaw: -188, sh: P(-6, 0, 145), arm: [58, 10, 20], dir: 'B', skate: 'L', edge: 'I' };
  const entry = {
    name: 'Backward crossovers, then both feet down for the spin',
    path: [...head.path,
      { kind: 'arc', foot: 'L', edge: 'I', dir: 'B', sweep: deg(290, PUSHS, 380), span: PUSHS, radius: 380 },
      { kind: 'arc', foot: 'L', edge: 'I', dir: 'B', sweep: deg(320, GLIDE, 260), span: GLIDE, radius: 260 },
      { kind: 'arc', foot: 'L', edge: 'I', dir: 'B', sweep: deg(420, PULL, 170), span: PULL, radius: 170 }],
    radius: X.radius, duration: D,
    borrows: { move: 'rboCrossover', upto: boundsOf(X)[nX], to: s0 / D },
    keys: [
      ...head.keys.map(k => ({ ...copyKey(k), t: +(k.t * s0 / D).toFixed(5) })),
      /* The crossover's own keys, at the same fractions of its left back inside segment. */
      { ...base, t: at(s0 + 0.22 * PUSHS), ph: 'The under-push: the right blade pressing out under the body',
        L: P(-7, 5, 0, -0.5), R: PUSH(5, 28, 0, -8) },
      { ...base, t: at(s0 + 0.36 * PUSHS), ph: 'The right foot lifting from the under-push',
        L: P(-6, 6, 0, -0.5), R: P(9, 24, 9, 0, NEUTRAL) },
      { ...base, t: at(s0 + 0.5 * PUSHS), ph: 'The right foot coming round behind to the inside',
        L: P(-5, 9, 0, -0.5), R: P(10, 4, 11, 0, NEUTRAL) },
      { ...base, t: at(s0 + 0.64 * PUSHS), ph: 'The right blade down inside the left',
        L: P(-4, 14, 0, -0.5), R: ON(4, 2, 0, -0.5) },
      { ...base, t: at(s1), edge: null, ph: 'Kept down: the right blade stays on the ice beside the left, both flat',
        L: P(-3, 14, 0, -0.5), R: ON(3, 0, 0, -0.5) },
      { ...base, t: at(s2), hipZ: 95, shYaw: -192, edge: null, arm: [64, 10, 18], sh: P(3, 0, 146),
        ph: 'Gliding backwards on two feet, the hip moving between them',
        L: P(-2, 15, 0, 0.6), R: ON(2, -3, 0, 0.5) },
      { ...base, t: 1, hipZ: 95, shYaw: -194, edge: null, arm: [70, 10, 16], sh: P(0, 0, 146),
        ph: 'Gliding backwards on two feet, the circle curving in',
        L: P(0, 16, 0, 1.6), R: ON(0, -8, 0, 0.5) },
    ] };
  ENTRANCES.twoFootSpinEntry = entry;
  const m = CORES.twoFootSpin = MOVES.twoFootSpin;
  MOVES.twoFootSpin = withEntry(entry, m, m.name, `${BACK_X}, both feet down · ${m.note}`, {}, 'entry');
  MOVES.twoFootSpin.borrows = { ...entry.borrows, to: entry.borrows.to * entry.duration / MOVES.twoFootSpin.duration };
  MOVES.twoFootSpin.frames = Math.max(MOVES.twoFootSpin.frames, Math.round(ENTRY_FPS * MOVES.twoFootSpin.duration));
  ENTRIES.twoFootSpin = { join: entry.path.length, list: [{ id: 'crossovers', name: BACK_X, from: ['twoFootSpinEntry', entry.path.length] }] };
}
/* END TWO-FOOT SPIN ENTRANCE */
const STEP_FORWARD_DRAWN = true;
/* A STEP FORWARD FROM BACKWARD CROSSOVERS — 04/10/2026, Session 35, agreed with Martyn: the
   forward spins entered from back crossovers. After the last crossover the skater steps
   forward onto the left forward outside edge and turns the spin's three from it; the step
   is the piece the waltz jump and Axel are also waiting for.

   ON A CURVE, AT AN ANGLE — rebuilt 06/10/2026, Session 36, as Martyn decided on 05/10:
   the left blade goes down on a line of its own, turned STEP_ANGLE off the right blade's,
   so the two are never opposed under load (rig-math.js, *a turning step*). Drawn first in
   Session 35 with the blades opposed, 180° apart, which needs 90° of turnout a side
   against the rig's 58. Turned by 72 they are 108° apart, 54 a side with the knees bent.
   The least that meets the hips is 64; 72 leaves a margin for the hips not being exactly
   between the feet.

   WHICH WAY IT TURNS, chosen 06/10/2026 with Martyn away (docs/model.md): CLOCKWISE, toward
   the outside of the anticlockwise circle. In backward crossovers the skater faces out of
   the circle, looking in over the left shoulder; the hips open anticlockwise into the
   step, and the left foot goes down where the body faces. Turned the other way, into the
   circle, the hips would have to sit between a toe pointing in and a heel pointing in, and
   both feet would be turned in past the 45° a bent knee gives (turnout.mjs, IN). The
   forward outside edge curves back round anticlockwise from there.

   THE WEIGHT CHANGES FEET AT THE INSTANT THE NEW BLADE TOUCHES: the left blade comes down
   at the key where it becomes the reference and the right leaves the ice from it. A new
   blade put down at an angle and carried along the old line before it takes the weight
   would be skidding, and the rig has no track that ends by becoming the path.
   Verified against a coach: NO. */
const STEP_ANGLE = -72;
{
  const X = sliceMove(MOVES.rboCrossover, 0, MOVES.rboCrossover.path.length - 1);
  /* HOLD: the held right back outside edge the step is taken from, the left foot close
     behind the right — added 18/10/2026 after the coach check of 10/10, which found every
     source stepping from a held back edge rather than straight out of the last crossover
     (Tickner, "the back outside edge preparation"; Conte, "the free toe is close and
     directly behind the skating foot"; Tebby). The shoulders begin to open on it while the
     hips stay closed (Tickner). */
  const HOLD = 0.6, STEP = 0.5, SETTLE = 0.6, X0 = X.duration, D = X0 + HOLD + STEP + SETTLE, s0 = X0 + HOLD;
  const deg = (v, s, r) => v * s / r * 180 / Math.PI;
  const base = { hipZ: 94, sh: P(-5, 0, 145), arm: [58, 10, 20] };
  const at = s => +(s / D).toFixed(5);
  const sk = copyKey(MOVES.salchow.keys[0]);
  /* The step key written in the old line's frame, where it is easiest to read (the left
     blade turned STEP_ANGLE, the right running true), and turned into the new line's,
     where it sits: the left blade then runs true and the right is turned the other way. */
  const stepKey = reframe({ ...base, t: at(s0 + STEP), hipZ: 92, hipYaw: -126, shYaw: -118,
    skate: 'L', edge: 'O', dir: 'F',
    ph: 'Stepping forward: the left blade down on its own line, the weight onto it',
    L: { ...ON(0, 14, 0, -0.5, 'F'), yaw: STEP_ANGLE }, R: { ...ON(-1, 6, 0, -0.5, 'B'), yaw: 0 } }, -STEP_ANGLE);
  const step = {
    name: 'Backward crossovers, then a step forward onto the left forward outside edge',
    path: [...X.path,
      { kind: 'arc', foot: 'R', edge: 'O', dir: 'B', sweep: deg(240, HOLD, 400), span: HOLD, radius: 400 },
      { kind: 'arc', foot: 'R', edge: 'O', dir: 'B', sweep: deg(240, STEP, 400), span: STEP, radius: 400 },
      { kind: 'arc', foot: 'L', edge: 'O', dir: 'F', sweep: deg(150, SETTLE, 130), span: SETTLE, radius: 130,
        step: STEP_ANGLE }],
    radius: X.radius, duration: D,
    borrows: { move: 'rboCrossover', upto: boundsOf(MOVES.rboCrossover)[MOVES.rboCrossover.path.length - 1], to: X0 / D },
    keys: [
      ...X.keys.map(k => ({ ...copyKey(k), t: +(k.t * X0 / D).toFixed(5) })),
      { ...base, t: at(X0 + 0.18), hipYaw: -180, shYaw: -184, skate: 'R', edge: 'O', dir: 'B',
        ph: 'The left foot lifting from its push',
        R: P(0, 6, 0, -0.5), L: P(4, 14, 7, 0, NEUTRAL) },
      { ...base, t: at(X0 + 0.45), hipZ: 92, hipYaw: -180, shYaw: -172, skate: 'R', edge: 'O', dir: 'B',
        ph: 'Held on the right back outside edge, the knee bent, the left foot close behind',
        R: P(0, 6, 0, -0.5), L: P(10, 9, 8, 0, NEUTRAL) },
      { ...base, t: at(s0), hipZ: 92, hipYaw: -178, shYaw: -164, skate: 'R', edge: 'O', dir: 'B',
        ph: 'The shoulders opening, the hips still closed',
        R: P(0, 6, 0, -0.5), L: P(8, 10, 8, 0, NEUTRAL) },
      { ...base, t: at(s0 + 0.2), hipYaw: -160, shYaw: -150, skate: 'R', edge: 'O', dir: 'B',
        ph: 'The hips starting to open, the left foot coming forward',
        R: P(0, 6, 0, -0.5), L: P(2, 12, 8, 0, NEUTRAL) },
      { ...base, t: at(s0 + 0.4), hipZ: 93, hipYaw: -140, shYaw: -132, skate: 'R', edge: 'O', dir: 'B',
        ph: 'The hips opening, the left foot turned out and coming down beside the right',
        R: P(-1, 6, 0, -0.5), L: { ...P(0, 14, 6, 0, NEUTRAL), yaw: STEP_ANGLE } },
      stepKey,
      { ...base, t: at(s0 + STEP + 0.12), hipZ: 93, hipYaw: -40, shYaw: -34, skate: 'L', edge: 'O', dir: 'F',
        ph: 'The right foot lifting, the hips coming round',
        L: P(10, 9, 0, -0.5), R: { ...P(-2, 8, 5, 0, NEUTRAL), yaw: 60 } },
      { ...base, t: at(s0 + STEP + 0.35), hipYaw: -15, shYaw: -14, skate: 'L', edge: 'O', dir: 'F',
        ph: 'Square to the edge, the right foot behind',
        L: P(6, 14, 0, -0.5), R: P(-20, 8, 10, 0, NEUTRAL) },
      { ...sk, t: 1 },
    ] };
  ENTRANCES.rboCrossoverLfo = step;
  /* And the Salchow's three after it: the whole run a spin is joined to. */
  /* Onto the spins' half-circle entry edge (ENTRANCES.spinEntry, 18/10/2026). */
  const run = withEntry(step, ENTRANCES.spinEntry, step.name + ' and a three turn', '');
  run.borrows = { ...step.borrows, to: step.borrows.to * step.duration / run.duration };
  ENTRANCES.rboCrossoverThree = run;
  /* Registered since 06/10/2026 (Session 36): drawn in Session 35 with the blades opposed,
     which turnout.mjs refused, and now on the turning step. */
  if (STEP_FORWARD_DRAWN) for (const id of ['uprightSpin', 'sitSpin', 'changeFootSpin', 'combinationSpin', 'laybackSpin', 'attitudeSpin', 'biellmannSpin', 'camelSpin']) {
    const m = CORES[id];
    MOVES[`${id}@crossovers`] = withEntry(sliceMove(run, 0, run.path.length), m,
      `${m.name}, from backward crossovers`, `${BACK_X} and a step forward, forward outside three turn · ${m.note}`, {}, 'entry');
    if (id === 'camelSpin') riseCamelLeg(MOVES[`${id}@crossovers`]);
    MOVES[`${id}@crossovers`].frames = Math.max(MOVES[`${id}@crossovers`].frames, Math.round(ENTRY_FPS * MOVES[`${id}@crossovers`].duration));
    /* THE ARMS ON THE ENTRY EDGE — 18/10/2026, coach check of 10/10: the skating-side arm
       in front and the other out to the side, "left arm forward for counterclockwise
       spinners" (ISI), "The skating side arm should stay in front throughout the entrance"
       (Brusch). Set on every key of the left forward outside edge, step to cusp. */
    for (const k of MOVES[`${id}@crossovers`].keys)
      if (k.skate === 'L' && k.edge === 'O' && k.dir === 'F') { k.armL = [34, 40, 22]; k.armR = [64, 2, 18]; }
    ENTRIES[id].list.push({ id: 'crossovers', name: BACK_X, from: ['rboCrossoverThree', run.path.length] });
    if (id === 'combinationSpin') {                       // and its camel version, the same way in
      const c = CORES['combinationSpin~camel'], v = MOVES['combinationSpin@crossovers~camel'] = withEntry(sliceMove(run, 0, run.path.length), c,
        `${c.name}, from backward crossovers`, `${BACK_X} and a step forward, forward outside three turn · ${c.note}`, {}, 'entry');
      riseCamelLeg(v); v.turnout = MOVES['combinationSpin~camel'].turnout;
      v.frames = Math.max(v.frames, Math.round(ENTRY_FPS * v.duration));
      for (const k of v.keys) if (k.skate === 'L' && k.edge === 'O' && k.dir === 'F') { k.armL = [34, 40, 22]; k.armR = [64, 2, 18]; }
    }
  }
}
/* THE BACK OUTSIDE MOHAWKS — 19/12/2026. The back outside mohawk is the step forward
   coaches teach on its own (toe of the free foot to the heel of the skating foot, facing out
   of the circle, the free knee opening, then the step), and it is already drawn and coach
   checked: the spins' crossover entrance holds RBO and steps forward onto LFO. Here it is that
   hold and step, with the new forward outside edge carried on for a second. */
{
  const S = ENTRANCES.rboCrossoverLfo, nS = S.path.length, H = sliceMove(S, nS - 3, nS);
  /* Joined with withEntry, as every run built on this step is: the step's turned line is
     carried across a join, and the slice standing alone reads its stepped key in the
     wrong frame (lean.mjs, turnout.mjs both fail the bare slice). */
  /* The glide after it is the spin entry's own first edge, which the spins join the same
     step to. */
  const glide = sliceMove(ENTRANCES.spinEntry, 0, 1);
  MOVES.rboMohawk = withEntry(H, glide, 'Right backward outside mohawk', 'Back outside mohawk, the step forward · RBO to LFO');
  delete MOVES.rboMohawk.entrance;
  /* The free leg stretches out behind on the new edge, off a coach's videos of the back
     outside mohawk and choctaw (22/12/2026). In the spin entry it stays short for the turn
     that follows; here nothing follows. */
  { const K = MOVES.rboMohawk.keys = MOVES.rboMohawk.keys.map(copyKey), n = K.length;
    K[n - 2].R = P(-46, 13, 19, 0, NEUTRAL); K[n - 1].R = P(-72, 16, 29, 0, NEUTRAL);
    K.splice(n - 1, 0, { ...copyKey(K[n - 1]), t: 0.7, ph: 'Held on the new edge, the free leg stretched out behind' });
    K[n].ph = 'Still gliding forward on the outside edge, the free leg behind'; }
  const m = mirrorMove(MOVES.rboMohawk, 'Left backward outside mohawk', 'Back outside mohawk, the step forward · LBO to RFO');
  m.path = m.path.map(s => s.step ? { ...s, step: -s.step } : s);
  MOVES.lboMohawk = m;
}
/* END BO MOHAWK PAGES */
/* THE CHOCTAWS AND THE BACK INSIDE MOHAWKS — 19/12/2026. A choctaw is a mohawk that changes
   edge, so the lobe reverses at the step (BIS; ice dance definitions). The open forms put the
   free foot where the open mohawk does, at the instep, and the step is the same step: what
   changes is the edge each foot is on, and with it which side of the hip the blade sits. So
   each is retargeted from the mohawk on the same entry: every key's feet moved across so the
   weighted blade is mirrored about the hip wherever its edge changes, the turning-step and
   release feet relabelled to their foot's new edge. Forward ones from the forward inside
   mohawk, backward ones from the back outside mohawk (the step forward). The back inside
   mohawk is the step forward with both edges inside. Verified against a coach: NO. */
{
  const flipE = e => (e === 'O' ? 'I' : 'O');
  const retarget = (M, eIn, eOut, name, note) => {
    const S0 = M.path[0].foot, want = f => (f === S0 ? eIn : eOut);
    const src = { [S0]: M.path[0].edge, [S0 === 'L' ? 'R' : 'L']: M.path[M.path.length - 1].edge };
    const bnd = boundsOf(M);
    const stepAt = t => { const i = M.path.findIndex((g, j) => g.step && Math.abs(bnd[j] - t) < 1e-4); return i < 0 ? 0 : M.path[i].step; };
    const path = M.path.map(g => g.foot ? { ...g, edge: want(g.foot) } : g);
    const keys = M.keys.map(k => {
      const o = copyKey(k);
      if (k.skate && k.edge && k.edge !== want(k.skate)) {
        /* At the step itself, both blades down, the new one goes under the hip rather than
           all the way across: mirrored, the shin tipped past what the boot allows (shin.mjs). */
        const both = ['L', 'R'].every(f => onIceOf(k, f));
        const s = (both ? -1 : -2) * (k[k.skate]?.n ?? 0);
        for (const f of ['L', 'R']) if (o[f]) o[f] = { ...o[f], n: +(o[f].n + s).toFixed(1) };
        o.edge = want(k.skate);
      }
      /* A blade still down that is not the reference (the old foot at the step, leaving):
         onto its other edge it is mirrored about the hip on its own, as the reference is
         above, or it slides across the hip in the frames before the step (lean.mjs). */
      /* At a step key the coordinates are the stepped line's, turned from the old line by
         the step; the old foot is mirrored in its own line's frame, not this one. */
      if (k.skate !== S0 && k[S0] && onIceOf(k, S0) && src[S0] !== want(S0)) {
        const st = stepAt(k.t), th = -st * Math.PI / 180, c = Math.cos(th), sn = Math.sin(th), q = k[S0];
        const ot = q.t * c - q.n * sn, on = -(q.t * sn + q.n * c);
        o[S0] = { ...o[S0], t: +(ot * c + on * sn).toFixed(2), n: +(-ot * sn + on * c).toFixed(2) };
      }
      for (const f of ['L', 'R']) if (o[f] && o[f].edge) o[f] = { ...o[f], edge: want(f) };
      return o;
    });
    /* The step forward opens on the crossover's last two-foot key, the old blade still down
       beside the new one on the crossover's edge. Onto another entry edge that second blade
       would be on the wrong side of the hip, so the run opens on the next key instead, the
       old foot already lifting. */
    if (eIn !== M.keys[0].edge && ['L', 'R'].every(f => onIceOf(keys[0], f)))
      keys[0] = { ...copyKey(keys[1]), t: 0 }, keys.splice(1, 1);
    const out = { ...M, name, note, path, keys };
    delete out.entrance;
    return out;
  };
  const W = { L: 'Left', R: 'Right' };
  /* Forward: from lfiMohawk (LFI to RBI) and rfiMohawk; backward: from rboMohawk (RBO to LFO)
     and lboMohawk. */
  const src = { lf: MOVES.lfiMohawk, rf: MOVES.rfiMohawk, lb: MOVES.lboMohawk, rb: MOVES.rboMohawk };
  for (const fd of ['lf', 'rf', 'lb', 'rb']) {
    const M = src[fd], f = fd[0].toUpperCase(), back = fd[1] === 'b';
    const dw = back ? 'backward' : 'forward';
    for (const e of ['O', 'I']) {
      const ew = e === 'O' ? 'outside' : 'inside';
      const id = `${fd}${e.toLowerCase()}Choctaw`;
      MOVES[id] = retarget(M, e, flipE(e), `${W[f]} ${dw} ${ew} choctaw`,
        `Choctaw · ${f}${back ? 'B' : 'F'}${e} to the other foot ${back ? 'F' : 'B'}${flipE(e)}, the lobe reversing`);
    }
    if (back) MOVES[`${fd}iMohawk`] = retarget(M, 'I', 'I', `${W[f]} backward inside mohawk`,
      `Back inside mohawk · ${f}BI to the other foot FI, on one lobe`);
  }
  /* The back inside ones (19/12/2026, afternoon): retargeted like the rest once the old foot
     at the step is mirrored in its own line's frame (above). */
}
/* END CHOCTAWS */
/* KORI ADE'S LUTZ ENTRANCE — 06/10/2026, Session 36, as Martyn chose on 05/10: back
   crossovers, a step forward, a right forward mohawk, then diagonally into the corner on the
   long back outside edge (icoachskating, the traditional Lutz entry). Built unattended; the
   pieces in between are this session's reading of that sentence (docs/model.md):

   1. The crossovers and the step forward onto LFO, as the spins have them, the whole of
      ENTRANCES.rboCrossoverLfo.
   2. A forward stroke onto the right forward outside edge. LFO and RFO curve opposite ways,
      so this is T stroking's change of circle, forwards: the right blade down beside the
      left on the left's circle (its edge derived), the weight crossing on one key with both
      blades flat under the hip, then the right on its outside edge with the left pushing away.
   3. The mohawk, RFO to LBO, on the turning step. RFO and LBO curve the same way. The angle
      is the inside mohawk's, forced the same way: right blade forward, left backward, both
      turned out, the hips half way between at 54. The left blade goes down ahead of the
      right's toe, where its heel clears the right blade; anywhere beside it the two blades
      cross on the ice.
   4. The long back outside edge, into the Lutz's own first key.

   The crossovers run at their own 2.6 m/s, the stroke at 1.5 and the edge into the corner at
   the Lutz's 1.05; not stretched into slow motion. Verified against a coach: NO. */
{
  const S = ENTRANCES.rboCrossoverLfo, s0 = S.duration;
  const A = 0.4, B = 0.3, C = 1.0, E = 0.6, D = s0 + A + B + C + E;
  const deg = (v, s, r) => v * s / r * 180 / Math.PI, at = s => +(s / D).toFixed(5);
  const base = { hipZ: 93, sh: P(-3, 0, 145), arm: [58, 8, 20] };
  const lz = copyKey(MOVES.lutz.keys[0]);
  const t1 = s0 + A, t2 = t1 + B, t3 = t2 + C;
  const mohawk = reframe({ ...base, t: at(t3), hipZ: 92, hipYaw: 54, shYaw: 62, skate: 'L', edge: 'O', dir: 'B',
    ph: 'The mohawk: the left blade down backwards ahead of the right toe, on its own line',
    R: { ...ON(0, -10, 0, -0.5, 'F'), yaw: 0 }, L: { ...ON(18, -16, 0, -0.5, 'B'), yaw: MOHAWK_ANGLE } }, -MOHAWK_ANGLE);
  ENTRANCES.rboCrossoverLutz = {
    name: 'Backward crossovers, a step forward, a right forward outside mohawk and the long back outside edge',
    path: [...S.path,
      { kind: 'arc', foot: 'L', edge: 'O', dir: 'F', sweep: deg(150, A, 130), span: A, radius: 130 },
      { kind: 'arc', foot: 'L', edge: 'O', dir: 'F', sweep: deg(150, B, 130), span: B, radius: 130 },
      { kind: 'arc', foot: 'R', edge: 'O', dir: 'F', sweep: deg(140, C, 220), span: C, radius: 220 },
      { kind: 'arc', foot: 'L', edge: 'O', dir: 'B', sweep: deg(105, E, 280), span: E, radius: 280, step: MOHAWK_ANGLE }],
    radius: S.radius, duration: D,
    borrows: { ...S.borrows, to: S.borrows.to * s0 / D },
    keys: [
      ...S.keys.map(k => ({ ...copyKey(k), t: +(k.t * s0 / D).toFixed(5) })),
      { ...base, t: at(t1), hipYaw: -2, shYaw: -6, skate: 'L', edge: 'O', dir: 'F',
        ph: 'The right foot coming through beside the left',
        L: P(3, 12, 0, -0.5), R: P(-2, 20, 6, 0, NEUTRAL) },
      { ...base, t: at(t1 + 0.15), hipYaw: 0, shYaw: -2, skate: 'L', edge: 'O', dir: 'F',
        ph: 'The right blade down beside the left',
        L: P(2, 8, 0, -0.5), R: ON(0, 14, 0, -0.5) },
      { ...base, t: at(t2), hipZ: 92, hipYaw: 0, shYaw: 0, skate: 'R', edge: null, dir: 'F',
        ph: 'The weight crossing onto the right foot, both blades flat under the hip',
        R: ON(0, 7, 0, -0.5), L: ON(-2, 0.5, 0, -0.5) },
      { ...base, t: at(t2 + 0.07), hipZ: 92, hipYaw: 0, shYaw: 2, skate: 'R', edge: 'O', dir: 'F',
        ph: 'Onto the right forward outside edge, the left foot turning out',
        R: P(0.5, -1, 0, -0.5), L: PUSH(-3, -9, 0, 20) },
      { ...base, t: at(t2 + 0.22), hipZ: 92, hipYaw: 4, shYaw: 10, skate: 'R', edge: 'O', dir: 'F',
        ph: 'The left foot pushing away',
        R: P(1, -7, 0, -0.5), L: PUSH(-9, -24, 0, 35) },
      { ...base, t: at(t2 + 0.4), hipYaw: 10, shYaw: 18, skate: 'R', edge: 'O', dir: 'F',
        ph: 'The left foot lifting from the push',
        R: P(1, -10, 0, -0.5), L: P(-16, -16, 10, 0, NEUTRAL) },
      { ...base, t: at(t3 - 0.25), hipYaw: 40, shYaw: 50, skate: 'R', edge: 'O', dir: 'F',
        ph: 'The hips opening, the left foot reaching forward turned out',
        R: P(1, -10, 0, -0.5), L: { ...P(14, -16, 7, 0, NEUTRAL), yaw: MOHAWK_ANGLE } },
      mohawk,
      { ...base, t: at(t3 + 0.12), hipZ: 92, hipYaw: 145, shYaw: 150, skate: 'L', edge: 'O', dir: 'B',
        ph: 'The right foot lifting, the hips coming round',
        L: P(-6, -18, 0, -0.5), R: { ...P(-6, -6, 6, 0, NEUTRAL), yaw: 40 } },
      { ...base, t: at(t3 + 0.35), hipYaw: 172, shYaw: 186, skate: 'L', edge: 'O', dir: 'B',
        ph: 'Diagonally into the corner on the back outside edge, the free leg reaching back',
        L: P(-3, -16, 0, -0.5), R: P(20, -8, 18, 0, NEUTRAL) },
      { ...lz, t: 1 },
    ] };
  /* THE MOHAWK CORRECTED — 19/12/2026, Martyn agreeing. The October reading made Kori Ade's
     "right forward mohawk" an outside one, straight onto the take-off edge, and no source has
     that. Every coach's Lutz entrance found uses a forward INSIDE mohawk: Ade's traditional
     pattern is a forward inside edge and a forward inside mohawk, with no switch to a back
     inside edge on the preparation; Sheila Thelen gives the forward inside mohawk followed by
     a push back to the back outside take-off edge. So, after the crossovers and the step
     forward onto LFO (unchanged): a change of edge onto LFI, the LFI mohawk onto RBI, and the
     RBI push back onto LBO, into the Lutz's long edge. Every piece is drawn on its own page.
     The October run above is kept in the file and no longer used. */
  {
    /* The three pieces are drawn on their pages on practice circles of a metre or so; here they
       sweep into the corner on one wide curve (their lengths, and so their timing, unchanged),
       as the waltz eight puts its pieces on one circle. */
    const RW = 400, S = ENTRANCES.rboCrossoverLfo;
    const wide = M => ({ ...M, path: secsPath(M).map(g => g.kind === 'arc'
      ? { ...g, sweep: g.sweep * (g.radius ?? M.radius) / RW, radius: RW } : g) });
    const parts = [S, wide(MOVES.lfoCoe), wide(MOVES.lfiMohawk), wide(MOVES.rbiPushback)];
    const r = parts.slice(0, -1).reduceRight((core, entry) => withEntry(entry, core, '', ''), parts[parts.length - 1]);
    delete r.entrance;
    r.name = 'Backward crossovers, a step forward, a forward inside mohawk and a push back onto the back outside edge';
    r.borrows = { ...S.borrows, to: S.borrows.to * S.duration / r.duration };
    ENTRANCES.rboCrossoverLutz = r;
  }
  const run = ENTRANCES.rboCrossoverLutz, name = 'Backward crossovers and a mohawk';
  ENTRIES.lutz = { join: 0, list: [{ id: 'edge', name: 'Long back outside edge' },
    { id: 'crossovers', name, from: ['rboCrossoverLutz', run.path.length] }] };
  MOVES['lutz@crossovers'] = withEntry(run, MOVES.lutz, `${MOVES.lutz.name}, from backward crossovers and a mohawk`,
    `${name} · ${MOVES.lutz.note}`);
  ENTRIES.doubleLutz = { join: 0, list: ENTRIES.lutz.list.map(v => ({ ...v })) };
  MOVES['doubleLutz@crossovers'] = doubleOf(MOVES['lutz@crossovers'],
    `${MOVES.doubleLutz.name}, from backward crossovers and a mohawk`, `${name} · ${MOVES.doubleLutz.note}`);
}

/* ARM VARIATIONS — 19/12/2026, the roadmap's "'Tano and Rippon as an arm variant on the Lutz
   page". A 'Tano holds one arm over the head through the air, a Rippon both. Only the arms
   change, so each is the jump's own keys with the arms raised from the takeoff to the
   touchdown: `<id>~tano`, `<id>~rippon`, and with an entrance `<id>@<entrance>~tano`. The
   page offers them as a second row of buttons under the entrances (VARIANTS, BodyFrame.astro).
   The 'Tano's raised arm is the left, for a skater who turns anticlockwise. Verified against
   a coach: NO. */
{
  const UP_L = [12, 4, -52], UP_R = UP_L;          // the hand above the head, the arm softly bent
  const raise = (M, which, name, note) => {
    const b = boundsOf(M), j = M.path.findIndex(g => g.kind === 'line');
    const off = b[j], land = b[j + 1];             // the air, on this move's clock
    const span = land - off;
    const keys = M.keys.map(k0 => {
      const k = copyKey(k0);
      /* up from just before the pick leaves the ice, down again as the blade touches */
      const up = k.t >= off - 0.15 * span && k.t <= land + 0.02;
      if (!up) return k;
      if (which === 'tano') k.armL = UP_L;
      else { k.armL = UP_L; k.armR = UP_R; }
      return k;
    });
    return { ...M, keys, name, note };
  };
  const LABEL = { tano: "'Tano, one arm over the head", rippon: 'Rippon, both arms over the head' };
  for (const id of ['lutz', 'doubleLutz']) {
    VARIANTS[id] = { label: 'Arms', list: [{ id: '', name: 'Arms in' }, { id: 'tano', name: "'Tano" }, { id: 'rippon', name: 'Rippon' }] };
    for (const e of entrancesOf(id)) for (const v of ['tano', 'rippon']) {
      const M = MOVES[e.move];
      MOVES[`${e.move}~${v}`] = raise(M, v, `${M.name}, ${LABEL[v].split(',')[0]}`,
        `${M.note} · ${LABEL[v].split(', ')[1]} in the air`);
    }
  }
}
/* THE WALTZ JUMP AND THE AXEL FROM BACKWARD CROSSOVERS — 06/10/2026, Session 36: "back
   crossovers, step forward onto LFO" is the commonest entrance to both (docs/model.md,
   *Entrances and exits*). The step forward the spins use, held on the forward outside edge for
   half a second longer while the free leg goes back to the set-up's, into each jump's first
   key; the two jumps share that key, so they share the run. Verified against a coach: NO. */
{
  const S = ENTRANCES.rboCrossoverLfo, s0 = S.duration, H = 0.5, D = s0 + H;
  const at = s => +(s / D).toFixed(5);
  const set = copyKey(MOVES.waltz.keys[0]);
  ENTRANCES.rboCrossoverSetup = {
    name: 'Backward crossovers, a step forward and the set-up on the left forward outside edge',
    path: [...S.path, { kind: 'arc', foot: 'L', edge: 'O', dir: 'F', sweep: 125 * H / 130 * 180 / Math.PI, span: H, radius: 130 }],
    radius: S.radius, duration: D,
    borrows: { ...S.borrows, to: S.borrows.to * s0 / D },
    keys: [
      ...S.keys.slice(0, -1).map(k => ({ ...copyKey(k), t: +(k.t * s0 / D).toFixed(5) })),
      { ...copyKey(S.keys[S.keys.length - 1]), t: at(s0) },
      { ...copyKey(S.keys[S.keys.length - 1]), t: at(s0 + 0.25), hipZ: 95, hipYaw: -6, shYaw: -18,
        ph: 'The free leg reaching back for the set-up', R: P(-40, -2, 21, 0, NEUTRAL) },
      { ...set, t: 1 },
    ] };
  const run = ENTRANCES.rboCrossoverSetup;
  for (const id of ['waltz', 'axel']) {
    ENTRIES[id] = { join: 0, list: [{ id: 'edge', name: 'Forward outside edge' },
      { id: 'crossovers', name: BACK_X, from: ['rboCrossoverSetup', run.path.length] }] };
    MOVES[`${id}@crossovers`] = withEntry(run, MOVES[id], `${MOVES[id].name}, from backward crossovers`,
      `${BACK_X} and a step forward · ${MOVES[id].note}`);
  }
  ENTRIES.doubleAxel = { join: 0, list: ENTRIES.axel.list.map(v => ({ ...v })) };
  MOVES['doubleAxel@crossovers'] = doubleOf(MOVES['axel@crossovers'],
    `${MOVES.doubleAxel.name}, from backward crossovers`, `${BACK_X} and a step forward · ${MOVES.doubleAxel.note}`);
}
/* ALTERNATING THREE TURNS — 10/10/2026, Session 37, Martyn: practice drills, and the
   change-of-foot step they need. The first drill drawn: a left forward outside three, a
   step forward onto the right forward outside edge, the right three, a step forward onto
   the left, and the left three again (src/data/drills/alternating-three-turns.md).

   THE STEP is the step forward out of backward crossovers (STEP_ANGLE, above) seen in a
   mirror, and the reasoning carries over piece by piece:
   - Out of the three the skater is on the left back inside edge, facing backwards with
     the circle's centre on their right, exactly as on the right back outside edge of the
     crossovers. But the free foot is the RIGHT, on the centre side, so the body turns
     CLOCKWISE toward it, where the crossovers' step turns anticlockwise toward the left.
   - The right blade goes down on a line of its own turned THREE_STEP = +72 off the old
     one, the crossovers' angle mirrored, so the hips sit half way between the feet, 54 a
     side, inside the rig's 58. Turned the other way the right foot would point in.
   - THE LOBE REVERSES, which the crossovers' step does not: the right forward outside
     edge curves the other way. The new segment is `newLobe` (buildPath), so it is not
     ramped into; a new blade goes down on its own curve.
   - The weight changes feet on the key where the new blade touches, as there.
   The second half is the first in a mirror. mirrorMove does not know about `step`, so
   the mirrored step's angle is negated here. Verified against a coach: NO. */
const THREE_STEP = 72;
{
  const X = MOVES.threeTurn, s0 = X.duration;
  /* THE GATHER — 18/10/2026, after the coach check of 10/10: Charbonneau has the skater
     "gather the feet, bend the knees and ankles, and push with power" between the lobes,
     and Hubbell re-bends after the turn. The first version rose out of the check and placed
     the new foot with the knee straight. Now the free foot is drawn in beside the skating
     foot as both knees bend, and the step is pushed from that bend; 0.2 s longer. */
  const STEP = 0.7, SETTLE = 0.6, D = s0 + STEP + SETTLE, r = X.radius, v = 95;
  const deg = (v, s, r) => v * s / r * 180 / Math.PI, at = s => +(s / D).toFixed(5);
  const base = { hipZ: 94, sh: P(-2, 0, 146), arm: [60, 6, 18] };
  const core0 = copyKey(MOVES.rfoThree.keys[0]);
  /* Written in the old line's frame (the right blade turned THREE_STEP, the left running
     true backwards) and turned into the new line's, where it sits. */
  const stepKey = reframe({ ...base, t: at(s0 + STEP), hipZ: 90, hipYaw: 126, shYaw: 118,
    skate: 'R', edge: 'O', dir: 'F',
    ph: 'Pushing forward: the right blade down on its own line, the weight onto it',
    R: { ...ON(0, -4, 0, -0.5, 'F'), yaw: THREE_STEP }, L: { ...ON(-5, 8, 0, -0.5, 'B'), yaw: 0 } }, -THREE_STEP);
  const E = {
    name: 'Left forward outside three turn, then a step forward onto the right forward outside edge',
    path: [...secsPath(X),
      { kind: 'arc', foot: 'L', edge: 'I', dir: 'B', sweep: deg(v, STEP, r), span: STEP, radius: r },
      { kind: 'arc', foot: 'R', edge: 'O', dir: 'F', sweep: deg(v, SETTLE, r), span: SETTLE, radius: r,
        step: THREE_STEP, newLobe: true }],
    radius: r, duration: D,
    keys: [
      ...X.keys.map(k => ({ ...copyKey(k), t: +(k.t * s0 / D).toFixed(5) })),
      /* The skating blade a little in front of the hip as the knee bends (t negative,
         facing backwards), so the shin stays inside the boot (shin.mjs). */
      { ...base, t: at(s0 + 0.25), hipZ: 90, hipYaw: 172, shYaw: 166, skate: 'L', edge: 'I', dir: 'B',
        ph: 'Gathering: the right foot drawn in beside the left, both knees bending',
        L: P(-3, 13, 0, -0.5), R: P(2, -3, 6, 0, NEUTRAL) },
      { ...base, t: at(s0 + 0.45), hipZ: 90, hipYaw: 158, shYaw: 152, skate: 'L', edge: 'I', dir: 'B',
        ph: 'The hips starting to open, the knees still bent',
        L: P(-2, 12, 0, -0.5), R: P(1, -4, 6, 0, NEUTRAL) },
      { ...base, t: at(s0 + 0.6), hipZ: 91, hipYaw: 140, shYaw: 132, skate: 'L', edge: 'I', dir: 'B',
        ph: 'The hips opening, the right foot turned out and coming down beside the left',
        L: P(-1, 11, 0, -0.5), R: { ...P(2, -4, 6, 0, NEUTRAL), yaw: THREE_STEP } },
      stepKey,
      { ...base, t: at(s0 + STEP + 0.12), hipZ: 92, hipYaw: 40, shYaw: 34, skate: 'R', edge: 'O', dir: 'F',
        ph: 'The left foot lifting, the hips coming round',
        R: P(10, -9, 0, -0.5), L: { ...P(-2, -8, 5, 0, NEUTRAL), yaw: -60 } },
      { ...base, t: at(s0 + STEP + 0.35), hipYaw: 15, shYaw: 14, skate: 'R', edge: 'O', dir: 'F',
        ph: 'Square to the new edge, the left foot behind',
        R: P(6, -14, 0, -0.5), L: P(-20, -8, 10, 0, NEUTRAL) },
      { ...core0, t: 1 },
    ] };
  ENTRANCES.lfoThreeStep = E;
  const Em = mirrorMove(E, 'Right forward outside three turn, then a step forward onto the left forward outside edge', '');
  Em.path = Em.path.map(g => g.step ? { ...g, step: -g.step } : g);
  ENTRANCES.rfoThreeStep = Em;
  const second = withEntry(Em, MOVES.threeTurn, 'Right three, step, left three', '');
  MOVES.alternatingThrees = withEntry(E, second, 'Alternating three turns',
    'LFO three LBI · step forward · RFO three RBI · step forward · LFO three LBI');
  delete MOVES.alternatingThrees.entrance;
}
/* CONSECUTIVE EDGES — 10/10/2026, Session 37. Forward outside lobes on alternate feet
   (src/data/drills/consecutive-edges.md). The stroke between lobes is the forward
   stroke the Lutz entrance already draws (ENTRANCES.rboCrossoverLutz, its pieces 2):
   the right blade down beside the left, the weight crossing with both blades flat under
   the hip, then onto the right forward outside edge with the left pushing away. Its keys
   are copied here at the same offsets, not re-derived. What is new is only that the new
   lobe is `newLobe` and that the stroke repeats, mirrored, so the lean crosses from one
   side of the body to the other at every stroke. The lobe is a half circle, 2.2 m in
   radius at 1.5 m/s, so it leaves and meets the axis square: "the lobes start perpendicular
   to the axis … finishing perpendicular to the axis". Measured on 18/10/2026, the first
   version's 2 s glide made lobes of 127°, each leaving the axis 26° off square; the glide is
   now 3.35 s. Verified against a coach: NO. */
{
  const G = 3.35, B = 0.3, C = 1.0, D = G + B + C, r = 220, v = 150;
  const deg = (v, s, r) => v * s / r * 180 / Math.PI, at = s => +(s / D).toFixed(5);
  const base = { hipZ: 93, sh: P(-3, 0, 145), arm: [58, 8, 20] };
  const glideL = { ...base, hipZ: 94, hipYaw: 0, shYaw: 6, skate: 'L', edge: 'O', dir: 'F',
    L: P(0, 14, 0, -0.5), R: P(-28, 8, 12, 0, NEUTRAL) };
  const t1 = G, t2 = G + B;
  const LtoR = {
    name: 'A left forward outside lobe and a stroke onto the right',
    path: [{ kind: 'arc', foot: 'L', edge: 'O', dir: 'F', sweep: deg(v, G, r), span: G, radius: r },
           { kind: 'arc', foot: 'L', edge: 'O', dir: 'F', sweep: deg(v, B, r), span: B, radius: r },
           { kind: 'arc', foot: 'R', edge: 'O', dir: 'F', sweep: deg(v, C, r), span: C, radius: r, newLobe: true }],
    radius: r, duration: D,
    keys: [
      { ...glideL, t: 0, ph: 'Gliding on the left forward outside edge, the right foot behind' },
      { ...glideL, t: at(G * 0.6), hipZ: 95, ph: 'The lobe carried round, the knee easing up' },
      { ...base, t: at(t1), hipYaw: -2, shYaw: -6, skate: 'L', edge: 'O', dir: 'F',
        ph: 'The right foot coming through beside the left',
        L: P(3, 12, 0, -0.5), R: P(-2, 20, 6, 0, NEUTRAL) },
      { ...base, t: at(t1 + 0.15), hipYaw: 0, shYaw: -2, skate: 'L', edge: 'O', dir: 'F',
        ph: 'The right blade down beside the left',
        L: P(2, 8, 0, -0.5), R: ON(0, 14, 0, -0.5) },
      { ...base, t: at(t2), hipZ: 92, hipYaw: 0, shYaw: 0, skate: 'R', edge: null, dir: 'F',
        ph: 'The weight crossing onto the right foot, both blades flat under the hip',
        R: ON(0, 7, 0, -0.5), L: ON(-2, 0.5, 0, -0.5) },
      { ...base, t: at(t2 + 0.07), hipZ: 92, hipYaw: 0, shYaw: 2, skate: 'R', edge: 'O', dir: 'F',
        ph: 'Onto the right forward outside edge, the left foot turning out',
        R: P(0.5, -1, 0, -0.5), L: PUSH(-3, -9, 0, 20) },
      { ...base, t: at(t2 + 0.22), hipZ: 92, hipYaw: 2, shYaw: 0, skate: 'R', edge: 'O', dir: 'F',
        ph: 'The left foot pushing away',
        R: P(1, -7, 0, -0.5), L: PUSH(-9, -24, 0, 35) },
      { ...base, t: at(t2 + 0.4), hipYaw: 2, shYaw: -2, skate: 'R', edge: 'O', dir: 'F',
        ph: 'The left foot lifting from the push',
        R: P(1, -10, 0, -0.5), L: P(-16, -16, 10, 0, NEUTRAL) },
      /* The other side's glide: glideL in a mirror. */
      { ...base, hipZ: 94, t: 1, hipYaw: 0, shYaw: -6, skate: 'R', edge: 'O', dir: 'F',
        ph: 'Gliding on the right forward outside edge, the left foot behind',
        R: P(0, -14, 0, -0.5), L: P(-28, -8, 12, 0, NEUTRAL) },
    ] };
  const RtoL = mirrorMove(LtoR, 'A right forward outside lobe and a stroke onto the left', '');
  MOVES.consecutiveEdges = withEntry(LtoR, withEntry(RtoL, LtoR, '', ''), 'Consecutive edges',
    'LFO · stroke · RFO · stroke · LFO · stroke · RFO, on alternate lobes');
  delete MOVES.consecutiveEdges.entrance;
}
/* BACK OUTSIDE TO FORWARD OUTSIDE — 10/10/2026, Session 37. The drill is exactly the
   step forward out of backward crossovers that the spins, the waltz jump and the Axel are
   entered from (ENTRANCES.rboCrossoverLfo, Session 36), so it is that run registered as a
   move of its own, not written again (src/data/drills/back-outside-to-forward-outside.md). */
{
  /* Built the way the moves entered from it are: withEntry onto the forward outside edge
     that follows (the Salchow's first segment, the edge the spins' three is turned from),
     which snaps keys onto segment boundaries as the joined moves have them. Registered
     bare, the step key sat a hair before the path turned (turnout.mjs, lean.mjs). Its
     `borrows` is kept, rescaled to the longer clock, so underice.mjs hands it the
     crossovers' declared lifts. */
  const E = ENTRANCES.rboCrossoverLfo;
  const m = withEntry(E, sliceMove(MOVES.salchow, 0, 1), 'Back outside to forward outside',
    'Backward crossovers · RBO · step forward to LFO, on one circle');
  delete m.entrance;
  m.borrows = { ...E.borrows, to: E.borrows.to * E.duration / m.duration };
  m.frames = Math.max(m.frames, Math.round(ENTRY_FPS * m.duration));
  MOVES.boToFo = m;
}
/* A BACK STROKE ONTO A NEW LOBE — 10/10/2026, Session 37. Back to back on the other foot,
   the lobe reversing: the change in the middle of "back crossovers to back outside edges"
   and of the backward crossover figure eight. Nothing in the rig did it: backStroke holds
   one push at its widest and never hands the weight over.

   IT IS THE FORWARD STROKE (consecutiveEdges, from the Lutz entrance) READ BACKWARDS, with
   one thing changed on purpose. The lean pattern carries over number for number: RBO and
   LFO are both lobes of sense +1 with the blade outside the hip, LBO and RFO both -1. So do
   the sides of the body, because facing backwards swaps which side of the track is the
   skater's left and the feet swap too. What does not carry over is where the push goes: a
   back push is pressed out IN FRONT of the skater (backStroke, t negative), not behind, so
   the pushing foot's t keeps its sign rather than flipping. The pushing toe is turned IN, the heel
   pressing out (23/12/2026, two coaches' videos; it had been turned out, as a forward push is).

   It begins on rboCrossover's last key and ends on lboCrossover's first, so it joins both
   exactly.

   THE HELD EDGE IS THE LANDING POSITION, free leg extended behind (t positive, the side the
   skater travels towards), as the jumps' run-outs hold it. It was first written with the free
   foot in front, trailing; the coach check of 10/10/2026 found every source against that
   (Learn to Skate USA: "Backward crossovers to a backward outside edge glide (landing
   position)"; Weisiger, Thelen). Fixed 18/10/2026. */
{
  const L0 = 0.25, G = 1.6, B = 0.3, C = 0.9, D = G + B + C, r = 400, v = 260;
  const deg = (v, s, r) => v * s / r * 180 / Math.PI, at = s => +(s / D).toFixed(5);
  const base = { hipZ: 93, sh: P(-4, 0, 146), arm: [58, 8, 20] };
  const X = MOVES.rboCrossover, Y = MOVES.lboCrossover;
  const k0 = copyKey(X.keys[X.keys.length - 1]), kN = copyKey(Y.keys[0]);
  /* lboCrossover is written at +180; this run is at -180, the same heading. */
  kN.hipYaw -= 360; kN.shYaw -= 360;
  const t2 = G + B;
  const P_ = {
    name: 'A held right back outside edge and a back stroke onto the left',
    path: [{ kind: 'arc', foot: 'R', edge: 'O', dir: 'B', sweep: deg(v, G, r), span: G, radius: r },
           { kind: 'arc', foot: 'R', edge: 'O', dir: 'B', sweep: deg(v, B, r), span: B, radius: r },
           { kind: 'arc', foot: 'L', edge: 'O', dir: 'B', sweep: deg(v, C, r), span: C, radius: r, newLobe: true }],
    radius: r, duration: D,
    keys: [
      { ...k0, t: 0 },
      { ...base, t: at(L0), hipYaw: -180, shYaw: -188, skate: 'R', edge: 'O', dir: 'B',
        ph: 'The left foot lifting and reaching back', R: P(0, 6, 0, -0.5), L: P(14, 14, 8, 0, NEUTRAL) },
      { ...base, t: at(G * 0.75), hipZ: 95, hipYaw: -180, shYaw: -186, skate: 'R', edge: 'O', dir: 'B', arm: [62, 8, 18],
        ph: 'Holding the right back outside edge in the landing position, the left leg extended behind', R: P(0, 8, 0, -0.5), L: P(48, 12, 22, 0, NEUTRAL) },
      { ...base, t: at(G), hipYaw: -182, shYaw: -184, skate: 'R', edge: 'O', dir: 'B',
        ph: 'The left foot drawing in beside the right', R: P(-3, 12, 0, -0.5), L: P(8, 18, 8, 0, NEUTRAL) },
      { ...base, t: at(G + 0.15), hipYaw: -180, shYaw: -182, skate: 'R', edge: 'O', dir: 'B',
        ph: 'The left blade down beside the right', R: P(-2, 8, 0, -0.5), L: ON(0, 14, 0, -0.5) },
      { ...base, t: at(t2), hipZ: 92, hipYaw: -180, shYaw: -180, skate: 'L', edge: null, dir: 'B',
        ph: 'The weight crossing onto the left foot, both blades flat under the hip', L: ON(0, 7, 0, -0.5), R: ON(0, 0.5, 0, -0.5) },
      { ...base, t: at(t2 + 0.07), hipZ: 92, hipYaw: -180, shYaw: -178, skate: 'L', edge: 'O', dir: 'B',
        ph: 'Onto the left back outside edge, the right toe turning in', L: P(-0.5, -1, 0, -0.5), R: PUSH(-3, -9, 0, 10) },
      { ...base, t: at(t2 + 0.22), hipZ: 92, hipYaw: -178, shYaw: -176, skate: 'L', edge: 'O', dir: 'B',
        ph: 'The right heel pressing out against the inside edge', L: P(-1, -7, 0, -0.5), R: PUSH(-9, -24, 0, 18) },
      { ...base, t: at(t2 + 0.45), hipYaw: -178, shYaw: -174, skate: 'L', edge: 'O', dir: 'B',
        ph: 'The right foot lifting from the push', L: P(-1, -10, 0, -0.5), R: P(-16, -16, 10, 0, NEUTRAL) },
      { ...base, t: at(t2 + 0.72), hipYaw: -180, shYaw: -173, skate: 'L', edge: 'O', dir: 'B',
        ph: 'The right foot coming down beside the left for the crossovers', L: P(0, -7, 0, -0.5), R: P(-7, -17, 6, 0, NEUTRAL) },
      /* The foot is down a beat before the end, so the run closes on a held two-foot pose:
         a blade landing on the last key reads as still arriving (twofoot.mjs). */
      { ...copyKey(kN), t: at(D - 0.1), ph: 'The right blade down beside the left' },
      { ...kN, t: 1 },
    ] };
  ENTRANCES.rboBackStrokeLbo = P_;
  const Pm = mirrorMove(P_, 'A held left back outside edge and a back stroke onto the right', '');
  MOVES.backCrossoversToBackEdges = withEntry(X, withEntry(P_, withEntry(Y, Pm, '', ''), '', ''),
    'Back crossovers to back outside edges',
    'Back crossovers anticlockwise · RBO held · back stroke · back crossovers clockwise · LBO held · back stroke');
  const m = MOVES.backCrossoversToBackEdges;
  delete m.entrance;
  /* Both sets of crossovers bring their declared lifts (underice.mjs), each on its own
     stretch of this clock. */
  const yAt = (X.duration + P_.duration) / m.duration;
  m.borrows = [{ move: 'rboCrossover', upto: 1, to: X.duration / m.duration },
               { move: 'lboCrossover', upto: 1, from: yAt, to: yAt + Y.duration / m.duration }];
  m.frames = Math.max(m.frames, Math.round(ENTRY_FPS * m.duration));
}
/* THE CROSSOVER FIGURE EIGHT, BACKWARDS — 18/10/2026 (src/data/drills/crossover-figure-eight.md).
   The rig has no forward crossovers, so the drill's backward half is drawn: back crossovers
   anticlockwise, the change of foot at the centre, back crossovers clockwise, and the change
   back. The change is the back stroke onto a new lobe without its held edge: from the key
   where the free foot comes in beside the skating foot (rboBackStrokeLbo's second boundary).
   At both changes the crossovers' own last key is kept (keep 'entry'), the free blade
   already down beside, so the foot slides in on the ice rather than lifting to come down
   again. Verified against a coach: NO. */
{
  /* SIX CROSSOVERS A CIRCLE: one set of three covers 165°, so each circle is a set without
     its closing glide and then a whole set, about 300°, before the change. */
  const X = MOVES.rboCrossover, Y = MOVES.lboCrossover, S = ENTRANCES.rboBackStrokeLbo;
  const nX = X.path.length - 1, nY = Y.path.length - 1;
  const Xs = sliceMove(X, 0, nX), Ys = sliceMove(Y, 0, nY);
  const cs = sliceMove(S, 1, S.path.length);
  const csm = mirrorMove(cs, 'A back stroke onto the right, onto the other circle', '');
  /* Between the two sets the first set's last key is kept too: the next set's first key
     has the free blade beside and turned, which would turn the still-skating blade into
     it on the frames before the join (turnout.mjs, LEAK). */
  const second = withEntry(Ys, withEntry(Y, csm, '', '', {}, 'entry'), '', '', {}, 'entry');
  const m = withEntry(Xs, withEntry(X, withEntry(cs, second, '', ''), '', '', {}, 'entry'), 'Crossover figure eight, backwards',
    'Back crossovers anticlockwise · back stroke onto the other circle · back crossovers clockwise · back stroke', {}, 'entry');
  delete m.entrance;
  const T = m.duration, a1 = Xs.duration / T, a2 = a1 + X.duration / T;
  const y0 = a2 + cs.duration / T, y1 = y0 + Ys.duration / T, y2 = y1 + Y.duration / T;
  m.borrows = [{ move: 'rboCrossover', upto: boundsOf(X)[nX], to: a1 },
               { move: 'rboCrossover', upto: 1, from: a1, to: a2 },
               { move: 'lboCrossover', upto: boundsOf(Y)[nY], from: y0, to: y1 },
               { move: 'lboCrossover', upto: 1, from: y1, to: y2 }];
  m.frames = Math.max(m.frames, Math.round(ENTRY_FPS * m.duration));
  MOVES.crossoverEightBack = m;
}
/* THE WALTZ EIGHT — 18/10/2026 (src/data/drills/waltz-eight.md). Round one circle, clockwise:
   a right forward outside three to the right back inside edge, a step back onto the left
   back outside edge, held, and a step forward onto the right forward outside edge; a forward
   stroke onto the other circle and the same on the other foot, anticlockwise. Karen Olson's
   preview names the pieces: "the back outside edge after the three turn and step", then "the
   back outside mohawk (or the step forward to outside edge)".

   Three of the four pieces are drawn already. The three is rfoThree. The held back outside
   edge and the step forward are the crossover entrance's (rboCrossoverLfo from its held edge
   on, the coach-checked hold, step and settle) in a mirror. The stroke onto the other circle
   is consecutive edges' forward stroke. New here is only the step back: out of the three's
   check the free left foot comes in behind, goes down inside the right, and takes the weight
   on its back outside edge, ending exactly on lboCrossover's key where the weight goes onto
   the left foot — the crossover's own uncrossing step, without the under-push before it.
   RBI, LBO and RFO all curve the same way, so the circle carries on through both steps.
   One set per circle; tests ask for the pattern once round each. Verified against a coach: NO. */
{
  const T3 = MOVES.rfoThree, s0 = T3.duration, SB = 0.5, D = s0 + SB, v = 100, r = T3.radius;
  const at = s => +(s / D).toFixed(5), deg = (v, s, r) => v * s / r * 180 / Math.PI;
  const Y = MOVES.lboCrossover, yb = boundsOf(Y)[Y.path.length - 1];
  const onto = copyKey(Y.keys.find(k => Math.abs(k.t - yb) < 1e-4));
  onto.hipYaw -= 360; onto.shYaw -= 360;
  const base = { hipZ: 93, sh: P(-2, 0, 146), arm: [60, 6, 18] };
  const stepBack = {
    name: 'Right forward outside three turn, then a step back onto the left back outside edge',
    path: [...secsPath(T3), { kind: 'arc', foot: 'R', edge: 'I', dir: 'B', sweep: deg(v, SB, r), span: SB, radius: r }],
    radius: r, duration: D,
    keys: [
      ...T3.keys.map(k => ({ ...copyKey(k), t: +(k.t * s0 / D).toFixed(5) })),
      { ...base, t: at(s0 + 0.22), hipYaw: -179, shYaw: -168, skate: 'R', edge: 'I', dir: 'B',
        ph: 'The left foot drawing in behind the right, the knee bending',
        R: P(0, -14, 0, -0.5), L: P(14, -4, 10, 0, NEUTRAL) },
      { ...base, t: at(s0 + 0.38), hipYaw: -180, shYaw: -172, skate: 'R', edge: 'I', dir: 'B',
        ph: 'The left blade down inside the right',
        R: P(-4, -14, 0, -0.5), L: ON(4, -2, 0, -0.5) },
      { ...onto, t: 1, ph: 'Stepping back: the weight onto the left back outside edge, the right outside it' },
    ] };
  const S = ENTRANCES.rboCrossoverLfo, nS = S.path.length;
  const hold = mirrorMove(sliceMove(S, nS - 3, nS), 'A held left back outside edge and a step forward onto the right', '');
  hold.path = hold.path.map(g => g.step ? { ...g, step: -g.step } : g);
  /* The waltz eight holds its back outside edge for a count with the free leg extended
     behind (the drill page; Olson isolates this edge "including the arm, leg, and head
     switch"), so the held key reaches the leg back before the step draws it in. */
  hold.keys = hold.keys.map(k => /^Held on/.test(k.ph || '')
    ? { ...k, ph: 'Held on the left back outside edge, the right leg extended behind', R: P(36, -12, 18, 0, NEUTRAL) } : k);
  const C = MOVES.consecutiveEdges;
  const toL = sliceMove(C, 4, 6), toR = sliceMove(C, 1, 3);
  const stepBackL = mirrorMove(stepBack, 'Left forward outside three turn, then a step back onto the right back outside edge', '');
  const holdR = mirrorMove(hold, 'A held right back outside edge and a step forward onto the left', '');
  holdR.path = holdR.path.map(g => g.step ? { ...g, step: -g.step } : g);
  const m = [stepBack, hold, toL, stepBackL, holdR].reduceRight((core, entry) => withEntry(entry, core, '', ''), toR);
  /* ONE RADIUS FOR THE WHOLE CIRCLE. The pieces come from moves skated on circles of 1.3 to
     4 m, and joined as they are the tracing curled tight and ran wide by turns and read as
     no circle at all. Each arc is put on a 2 m circle with its length, and so its speed and
     timing, unchanged: only how sharply it bends. */
  const RW = 200;
  m.path = m.path.map(g => g.kind === 'arc' && g.radius ? { ...g, sweep: g.sweep * g.radius / RW, radius: RW } : g);
  m.radius = RW;
  m.name = 'Waltz eight';
  m.note = 'RFO three RBI · step back to LBO · step forward to RFO · stroke · LFO three LBI · step back to RBO · step forward to LFO · stroke';
  delete m.entrance;
  m.frames = Math.max(m.frames, Math.round(ENTRY_FPS * m.duration));
  MOVES.waltzEight = m;
}
/* BACKWARD POWER THREES — 10/10/2026, Session 37 (src/data/drills/backward-power-threes.md).
   LBO three to LFI, a forward inside mohawk to RBI, and the left foot's under-push and step
   back onto LBO for the next three, all on one circle. Every piece is drawn already:
   lboThree to its cusp, the flip's mohawk entrance mirrored (LFI to RBI; its step turned with
   it, as rfoThreeStep's is), and the last crossover of lboCrossover from the weight going onto
   the right back inside edge.

   The mohawk's opening glide is replaced by the three's check: the cusp key and the free leg
   extending, so the mohawk is turned out of the edge the three left rather than out of a
   fresh stroke. The crossover is joined at the mohawk's last key, the free left foot coming
   down from in front into the under-push (keep 'entry'), not at the crossover's own first
   key, where the left blade is still down from the push before it. Played twice round.
   Verified against a coach: NO. */
{
  const A = sliceMove(MOVES.lboThree, 0, 2);
  const three = MOVES.lboThree, cusp = three.keys.find(k => Math.abs(k.t - boundsOf(three)[2]) < 1e-4);
  const check = three.keys.find(k => k.t > boundsOf(three)[2] + 1e-4 && k.t < 1);
  const Mm = mirrorMove(ENTRANCES.rfiMohawk_flip, 'A forward inside mohawk, left to right', '');
  Mm.path = Mm.path.map(g => g.step ? { ...g, step: -g.step } : g);
  const M2 = { ...Mm, keys: [{ ...copyKey(cusp), t: 0 }, { ...copyKey(check), t: 0.22 }, ...Mm.keys.slice(1)] };
  /* The flip's entrance ends on the flip's own first pose, captioned for its three. */
  M2.keys[M2.keys.length - 1] = { ...M2.keys[M2.keys.length - 1], ph: 'Checked on the right back inside edge, the left foot in front' };
  const C = sliceMove(MOVES.lboCrossover, 5, 7);
  const once = withEntry(A, withEntry(M2, C, '', '', {}, 'entry'), '', '');
  /* The figure eight's second circle is the first mirrored, reached by the back stroke onto
     a new lobe (ENTRANCES.rboBackStrokeLbo, mirrored: LBO held, stroke onto RBO). That run
     ends on the right foot with the left blade beside it; the three's first key has the left
     foot already lifted in front, so the stroke's last key is kept and the foot lifts over
     the three's approach (keep 'entry'). Going twice round one circle would read as a spin
     (spin.mjs), and it is not the drill. */
  const onceM = mirrorMove(once, 'The same, the other way', '');
  onceM.path = onceM.path.map(g => g.step ? { ...g, step: -g.step } : g);
  const strokeM = mirrorMove(ENTRANCES.rboBackStrokeLbo, 'A held left back outside edge and a back stroke onto the right', '');
  const m = withEntry(once, withEntry(strokeM, onceM, '', '', {}, 'entry'), 'Backward power three turns',
    'LBO three LFI · mohawk to RBI · under-push · stroke onto the other circle · RBO three RFI · mohawk to LBI · under-push');
  delete m.entrance;
  m.frames = Math.max(m.frames, Math.round(ENTRY_FPS * m.duration));
  MOVES.backwardPowerThrees = m;
}
/* TURN COMBINATIONS — 19/12/2026. A cluster (skating.js CLUSTERS: a three-mohawk, a
   rocker-counter, a double three and so on) is its turns skated one after the other, each
   leaving on the edge the next begins on. Each turn is drawn on its own page; here they are
   joined end to start with withEntry, the first turn's run-out carrying straight into the
   next turn's approach on the same edge and lobe. Built for every entry edge whose turns
   are all drawn; the rest wait on their missing turn. Verified against a coach: NO. */
{
  const T = { three: 'Three', bracket: 'Bracket', rocker: 'Rocker', counter: 'Counter', mohawk: 'Mohawk',
    choctaw: 'Choctaw', twizzle: 'Twizzle', twizzle2: 'DoubleTwizzle', twizzle15: 'OneAndAHalfTwizzle',
    twizzle25: 'TwoAndAHalfTwizzle', coe: 'Coe', crossroll: 'Crossroll', crossbehind: 'Crossbehind',
    chasse: 'Chasse', slipchasse: 'Slipchasse', stepwide: 'Stepwide', pushback: 'Pushback', loop: 'Loop' };
  const idOf = (st, turn) => {
    const id = `${st.foot}${st.dir}${st.edge}`.toLowerCase() + T[turn];
    return id === 'lfoThree' ? 'threeTurn' : id;
  };
  const camel = k => k.replace(/-(\w)/g, (_, c) => c.toUpperCase());
  for (const f of ['L', 'R']) for (const d of ['F', 'B']) for (const e of ['O', 'I'])
    for (const [ck, cl] of Object.entries(CLUSTERS)) {
      let st = { foot: f, edge: e, dir: d };
      const ids = [];
      for (const t of cl.turns) { ids.push(idOf(st, t)); st = exitState(st, t); }
      if (!ids.every(i => MOVES[i])) continue;
      const id = `${f}${d}${e}`.toLowerCase() + camel(ck)[0].toUpperCase() + camel(ck).slice(1);
      if (MOVES[id]) continue;
      /* withEntry takes the entrance's path in seconds; a turn's own path is in shares. */
      const parts = ids.map(i => ({ ...MOVES[i], path: secsPath(MOVES[i]) }));
      const m = parts.slice(0, -1).reduceRight((core, entry) => withEntry(entry, core, '', ''), parts[parts.length - 1]);
      delete m.entrance;
      m.name = `${{ L: 'Left', R: 'Right' }[f]} ${{ F: 'forward', B: 'backward' }[d]} ${{ O: 'outside', I: 'inside' }[e]} ${cl.name}`;
      m.note = parts.map(p => p.name).join(' · ');
      /* At the turns' own frame rate (withEntry carries the last one's), as each plays on its
         own page. */
      MOVES[id] = m;
    }
}
/* END TURN COMBINATIONS */
/* FORWARD POWER THREES — 19/12/2026 (src/data/drills/forward-power-threes.md). LFO three
   to LBI, a back crossover onto RBO and a step forward onto LFO, twice round one circle, as
   the drill's chart has it. Every piece is drawn already: the three is threeTurn, and the
   last under-push, the held RBO and the step forward are the spin entrance's
   (rboCrossoverLfo), the coach-checked step. Verified against a coach: NO. */
{
  const T = { ...MOVES.threeTurn, path: secsPath(MOVES.threeTurn) };
  const S = ENTRANCES.rboCrossoverLfo, nS = S.path.length, XS = sliceMove(S, nS - 4, nS);
  const m = [T, XS, T].reduceRight((core, entry) => withEntry(entry, core, '', ''), XS);
  delete m.entrance;
  m.name = 'Forward power three turns';
  m.note = 'LFO three LBI · back crossover to RBO · step forward to LFO · three · crossover · step forward';
  MOVES.forwardPowerThrees = m;
}
/* THE FIVE-STEP MOHAWK — 19/12/2026 (src/data/drills/five-step-mohawk.md). Learn to Skate
   USA's chart: a forward inside mohawk, step down and cross behind, one backward crossover,
   and step to a forward inside edge. Here from the mohawk on: rfiMohawk to LBI; the back
   crossover's own LBI-to-RBO-to-LBI (rboCrossover, segments 3 to 5), which is the step down
   and the cross; and the back inside mohawk forward onto RFI. All on one circle's sense.
   The forward strokes before it are left off. Verified against a coach: NO. */
{
  const secs = M => ({ ...M, path: secsPath(M) });
  const X = sliceMove(MOVES.rboCrossover, 3, 5);
  const parts = [secs(MOVES.rfiMohawk), X, secs(MOVES.lbiMohawk)];
  const m = parts.slice(0, -1).reduceRight((core, entry) => withEntry(entry, core, '', ''), parts[2]);
  delete m.entrance;
  m.name = 'Five-step mohawk';
  m.note = 'RFI mohawk to LBI · step down to RBO · cross behind to LBI · step forward to RFI';
  MOVES.fiveStepMohawk = m;
}
/* THE HOP AROUND — 19/12/2026. A jump-development exercise (Chris Conte, icoachskating): the
   skater hops up at the cusp of the three turn, not after it, the hop started by rocking from
   the heel to the toe there, and the free leg moves to the side of the skating leg. So the
   three's own path with its cusp replaced by a short flight on the same line, taking off on
   the forward outside edge and landing on the three's back inside edge, same foot, the half
   turn done in the air. A few centimetres up, no toe pick. Verified against a coach: NO. */
const hopAroundOf = (T, name) => {
  const b = boundsOf(T), D2R_ = Math.PI / 180, g = T.path[1];
  const up = T.keys.find(k => Math.abs(k.t - b[1]) < 1e-4), down = T.keys.find(k => Math.abs(k.t - b[2]) < 1e-4);
  const F = up.skate === 'L' ? 'R' : 'L', S = up.skate;
  const air = u => ({ ...copyKey(up), t: +(b[1] + (b[2] - b[1]) * u).toFixed(5), skate: null, edge: null,
    ph: u < 0.5 ? 'Off the ice, the half turn in the air' : 'Coming down, the turn finished',
    hipZ: up.hipZ + 9, hipYaw: up.hipYaw + (down.hipYaw - up.hipYaw) * u,
    shYaw: up.shYaw + (down.shYaw - up.shYaw) * u,
    [S]: { ...up[S], t: up[S].t + (down[S].t - up[S].t) * u, z: 9, pitch: 0 },
    [F]: { ...up[F], t: up[F].t + (down[F].t - up[F].t) * u, z: 16 } });
  return { ...T, name, note: `${name} · a hop at the cusp, the half turn in the air, landing on the same foot`,
    path: [T.path[0], { kind: 'line', len: +((T.radius ?? 300) * g.sweep * D2R_).toFixed(1), span: g.span }, T.path[2]],
    keys: [...T.keys.filter(k => k.t < b[1] - 1e-4),
      { ...copyKey(up), ph: 'Rocking from the heel to the toe at the top of the lobe, the free leg to the side' },
      air(1 / 3), air(2 / 3),
      { ...copyKey(down), ph: 'Landed on the back inside edge, same foot, the knee absorbing' },
      ...T.keys.filter(k => k.t > b[2] + 1e-4)] };
};
/* THREE TURNS AT THE TOP OF THE LOBE — 19/12/2026 (src/data/drills/three-turns-at-the-top.md).
   LFO three to LBI, the step forward onto the other foot's forward outside edge on a new
   lobe (the back inside choctaw), and the RFO three; then the same with the hop around
   (above) in place of each three. Verified against a coach: NO. */
{
  const secs = M => ({ ...M, path: secsPath(M) });
  /* Slow on each foot, then the same with the hop around on each foot (the drill's summary:
     "then the same with a hop through the turn"). */
  const hopL = hopAroundOf(MOVES.threeTurn, 'LFO hop around'), hopR = hopAroundOf(MOVES.rfoThree, 'RFO hop around');
  const parts = [MOVES.threeTurn, MOVES.lbiChoctaw, MOVES.rfoThree, MOVES.rbiChoctaw, hopL, MOVES.lbiChoctaw, hopR].map(secs);
  const m = parts.slice(0, -1).reduceRight((core, entry) => withEntry(entry, core, '', ''), parts[parts.length - 1]);
  delete m.entrance;
  m.name = 'Three turns at the top of the lobe';
  m.note = 'LFO three · step forward · RFO three · step forward · LFO hop around · step forward · RFO hop around';
  MOVES.threesAtTheTop = m;
}
/* JUMP INTO BACK SPIN — 19/12/2026 (src/data/drills/jump-into-back-spin.md). An Axel landed on
   RBO and straight into the back spin, no run-out between: the Axel up to the end of its
   landing edge (its deepest landing key held to that boundary), then the back spin from
   where its back outside edge starts to tighten onto the axis. Verified against a coach: NO. */
{
  const A0 = MOVES.axel, b = boundsOf(A0)[3];
  /* The landing's deepest key held to the boundary: the knee absorbs and stays down into the
     spin's entry edge. */
  const deep = [...A0.keys].reverse().find(k => k.t < b - 1e-6);
  const land = { ...copyKey(deep), t: b, ph: 'Landed on the back outside edge, the knee down, into the spin' };
  const A1 = sliceMove({ ...A0, keys: [...A0.keys.filter(k => k.t < b - 1e-6), land, ...A0.keys.filter(k => k.t > b + 1e-6)] }, 0, 3);
  /* The landing edge turns at about 50° a second and the spin's entry edge at about 250, so
     a quarter of a second between them at 150 (continuity.mjs, the rate of turn), the knee
     still down. */
  const BR = 0.25, D1 = A1.duration + BR;
  const A = { ...A1, duration: D1,
    path: [...A1.path, { kind: 'arc', foot: 'R', edge: 'O', dir: 'B', sweep: 150 * BR, span: BR, radius: 120 }],
    keys: [...A1.keys.map(k => ({ ...copyKey(k), t: +(k.t * A1.duration / D1).toFixed(5) })),
           { ...copyKey(land), t: 1, ph: 'The edge tightening into the spin' }] };
  /* The spin's first key a little way into its edge (withEntry's numeric keep), so the turn of
     the body picks up over the edge rather than at the join (continuity.mjs, the rate of turn). */
  const m = withEntry(A, sliceMove(MOVES.backSpin, 4), 'Jump into back spin', 'Axel · RBO landing · straight into the back spin', {}, 0.08);
  delete m.entrance;
  MOVES.jumpIntoBackSpin = m;
}
/* JUMP REPEAT PATTERNS — 19/12/2026 (src/data/drills/jump-repeat-patterns.md). Once round the
   chart with the toe loop: LFO three to LBI, the back crossover's under-push onto RBO
   (rboCrossover, segment 3), the toe loop from its back outside edge, the landing, the step
   forward onto LFO (the back outside mohawk) and the cross roll onto RFO. Verified against a
   coach: NO. */
{
  const secs = M => ({ ...M, path: secsPath(M) });
  const parts = [secs(MOVES.threeTurn), sliceMove(MOVES.rboCrossover, 3, 4), sliceMove(MOVES.toeLoop, 2),
    secs(MOVES.rboMohawk), secs(MOVES.lfoCrossroll)];
  const m = parts.slice(0, -1).reduceRight((core, entry) => withEntry(entry, core, '', ''), parts[parts.length - 1]);
  delete m.entrance;
  m.name = 'Jump repeat patterns';
  m.note = 'LFO three LBI · back crossover to RBO · toe loop · RBO landing · step forward to LFO · cross roll to RFO';
  MOVES.jumpRepeatPatterns = m;
}
/* POWER PULLS DOWN THE RINK — 19/12/2026 (src/data/drills/power-pull-lengths.md). The forward
   change-of-edge pulls on the left foot, one forward crossover onto the right forward inside
   edge (lfoCrossover, segment 0), and the same pulls mirrored on the right. Verified against
   a coach: NO. */
{
  const secs = M => ({ ...M, path: secsPath(M) });
  const R = mirrorMove(MOVES.powerCoePulls, '', '');
  /* The crossover is skated across the line of the pulls rather than round a circle, so its one
     arc keeps its length and loses its turn: otherwise the second run sets off 29° to the left. */
  const X = sliceMove(MOVES.lfoCrossover, 0, 1), RX = X.radius;
  const straight = { ...X, path: X.path.map(g => g.kind === 'arc'
    ? { ...g, radius: (g.radius ?? RX) * g.sweep / 4, sweep: 4 } : g) };
  const parts = [secs(MOVES.powerCoePulls), straight, secs(R)];
  const m = parts.slice(0, -1).reduceRight((core, entry) => withEntry(entry, core, '', ''), parts[parts.length - 1]);
  delete m.entrance;
  m.name = 'Power pulls down the rink';
  m.note = 'LFI and LFO pulls · crossover onto RFI · RFI and RFO pulls';
  MOVES.powerPullLengths = m;
}
/* CHANGE-OF-EDGE PULLS ON THE DIAGONALS — 19/12/2026 (src/data/drills/change-of-edge-pull-
   diagonals.md). Forward change-of-edge pulls on the left foot (powerCoePulls), a forward
   outside three turn to go backwards (threeTurn), and the back pulls (powerPulls, segments 0
   to 3: LBI, LBO, LBI, LBO). On the rink the two runs are on the two diagonals with the end of
   the rink between them; the drawing joins them with the three turn, which is this guide's
   choice of how to turn backwards there and not part of any source. Verified against a coach: NO. */
{
  const secs = M => ({ ...M, path: secsPath(M) });
  const parts = [secs(MOVES.powerCoePulls), secs(MOVES.threeTurn), sliceMove(MOVES.powerPulls, 0, 4)];
  const m = parts.slice(0, -1).reduceRight((core, entry) => withEntry(entry, core, '', ''), parts[parts.length - 1]);
  delete m.entrance;
  m.name = 'Change-of-edge pulls on the diagonals';
  m.note = 'LFI and LFO pulls · LFO three to LBI · LBI and LBO pulls';
  MOVES.coePullDiagonals = m;
}
/* Where a move's entrance ends and its exit begins, as fractions of its clock. */
export const phasesOf = (id) => {
  const m = MOVES[id]; if (!m) return null;
  const base = id.split(/[@~]/)[0], E = ENTRIES[base], b = boundsOf(m);
  const entry = m.entrance ? m.entrance.at : E ? b[E.join] : 0;
  return { entry, exit: b[m.path.length - 1] };
};
/* The entrances a page offers for a move: the default (the move itself) first. */
export function entrancesOf(id) {
  const E = ENTRIES[id];
  if (!E) return [];
  return E.list.map((v, i) => ({ id: v.id, name: v.name, move: i ? `${id}@${v.id}` : id }));
}

for(const m of Object.values(MOVES)) for(const k of m.keys){
  const R = lateral(k.shYaw), F = anterior(k.shYaw);
  // [out from the shoulder centre, forward, drop] in cm. Default is arms held
  // out and only softly bent — 48 cm past the joint against a 60 cm reach.
  // Wide arms carried through a 180° body rotation sweep a 67 cm arc, which a
  // fixed side camera shows as a violent fore-and-aft swing, so a jump has to
  // gather them in before it turns. That is choreography, not geometry.
  const both = k.arm || [67, 8, 20];
  for(const [side, w] of [[-1,'L'],[1,'R']]){
    if(k[w+'H'] && k[w+'H'].authored) continue;              // <- the fix
    /* One arm carried differently from the other (`armL` / `armR`, the same three
       numbers): the spin entry's skating-side arm in front, 18/10/2026. */
    const [out, fwd, drop] = k['arm'+w] || both;
    k[w+'H'] = P(k.sh.t + R[0]*out*side + F[0]*fwd, k.sh.n + R[1]*out*side + F[1]*fwd, k.sh.z - drop);
  }
}
/* ═══ PAIRS — TWO SKATERS ON ONE CLOCK ═══════════════════════════════════════
   17/12/2026, docs/spec-pairs.md. A pair is two ordinary moves sampled at the same t and
   placed in one ice frame, with a hold between two named hands. Both moves are entries in
   MOVES, so every checker that reads MOVES checks each partner exactly as it checks anyone
   skating alone. Only the placement and the hold are new, and the hold is computed here,
   not authored: the two hands are put at the midpoint between the two holding shoulders,
   in world terms, at each partner's own keys. tools/hold.mjs holds it to that.

   Words: lead and follow, as on the dance hold pages (Martyn, 17/12/2026). */
export const PAIRS = {};

/* A move's frame in the world: `place` turns and moves it, {x, y, deg}, the way an SVG
   `translate(x y) rotate(deg)` does, y down the page. */
const rotXY = (x, y, deg) => { const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return { x: x * c - y * s, y: x * s + y * c }; };
const pathCache = new Map();
const pathOf = m => { if (!pathCache.has(m)) pathCache.set(m, buildPath(m)); return pathCache.get(m); };
/** Where a partner's hip is and which way its track runs, in the world, at time t. */
export function placedAt(move, place, t) {
  const path = pathOf(move), p = path[Math.round(t * (path.length - 1))];
  const T = { x: Math.cos(p.th), y: Math.sin(p.th) }, N = { x: -Math.sin(p.th), y: Math.cos(p.th) };
  const hx = p.x - (p.ot || 0) * T.x - (p.on || 0) * N.x, hy = p.y - (p.ot || 0) * T.y - (p.on || 0) * N.y;
  const h = rotXY(hx, hy, place.deg), th = p.th + place.deg * Math.PI / 180;
  return { hip: { x: h.x + place.x, y: h.y + place.y }, th,
           T: { x: Math.cos(th), y: Math.sin(th) }, N: { x: -Math.sin(th), y: Math.cos(th) } };
}
/** A hip-relative point of a partner's pose, in the world. */
export const toWorld = (w, q) => ({ x: w.hip.x + w.T.x * q.t + w.N.x * q.n, y: w.hip.y + w.T.y * q.t + w.N.y * q.n, z: q.z });
const fromWorld = (w, X) => { const dx = X.x - w.hip.x, dy = X.y - w.hip.y;
  return { t: dx * w.T.x + dy * w.T.y, n: dx * w.N.x + dy * w.N.y, z: X.z }; };
/* The centre of a move's arc: the mean of a whole turn of its path. */
const arcCentre = m => { const path = pathOf(m); let n = 0, x = 0, y = 0, turned = 0;
  for (let i = 1; i < path.length && turned < 2 * Math.PI; i++) {
    turned += Math.abs(path[i].th - path[i - 1].th); x += path[i].x; y += path[i].y; n++; }
  return { x: x / n, y: y / n }; };

/* THE HOLD, COMPUTED. Both hands at the midpoint of the two holding shoulders, at every key
   of each partner. Written as authored hands, so the carriage loop leaves them be. */
function joinHands(pair) {
  const L = MOVES[pair.lead], F = MOVES[pair.follow];
  const side = h => (h === 'RH' ? 1 : -1);
  for (const [me, other, myPlace, theirPlace, myHand, theirHand] of [
      [L, F, pair.place.lead, pair.place.follow, pair.hold.lead, pair.hold.follow],
      [F, L, pair.place.follow, pair.place.lead, pair.hold.follow, pair.hold.lead]]) {
    for (const k of me.keys) {
      const wMe = placedAt(me, myPlace, k.t), wOther = placedAt(other, theirPlace, k.t);
      const a = toWorld(wMe, shoulderJoint(poseAt(me, k.t), side(myHand)));
      const b = toWorld(wOther, shoulderJoint(poseAt(other, k.t), side(theirHand)));
      const M = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
      const q = fromWorld(wMe, M);
      k[myHand] = PH(q.t, q.n, q.z);
    }
  }
}

/* THE PIVOT FIGURE (Novice). ISU Technical Panel Handbook, Pair Skating 2026/27: the lead
   pivots holding the follow, who follows hand to hand in a spiral, spread eagle or an
   extended leg position. The lead is MOVES.pivot's circle and nothing else, slowed to the
   pair's pace; the follow holds an extended forward inside edge on a circle about the same
   pick, the same way round, at the lead's angular rate, so the two stay a hold apart.
   Verified against a coach: NO. */
{
  const DUR = 8;
  const lead = sliceMove(MOVES.pivot, 1, 2);
  MOVES.pivotFigureLead = { ...lead, name: 'Pivot figure, the lead', duration: DUR,
    note: 'the right toe pick fixed at the centre · the left foot round it on a forward inside edge' };
  const RF = 175, sweep = lead.path[0].sweep;
  const base = { hipZ: 92, hipYaw: -18, shYaw: -30, sh: P(-4, 0, 142), skate: 'L', edge: 'I', dir: 'F',
                 L: P(0, -14, 0, -0.5), R: P(-52, 6, 26, 0, NEUTRAL), arm: [62, 6, 18] };
  MOVES.pivotFigureFollow = { name: 'Pivot figure, the follow', duration: DUR, radius: RF,
    note: 'a forward inside edge round the lead, the free leg extended behind',
    path: [{ kind: 'arc', foot: 'L', edge: 'I', dir: 'F', sweep, radius: RF, span: DUR }],
    keys: [0, 0.5, 1].map(t => ({ ...copyKey(base), t, ph: 'Held on the forward inside edge, round the lead' })) };
  for (const k of MOVES.pivotFigureFollow.keys) {
    const R_ = lateral(k.shYaw), F_ = anterior(k.shYaw);
    for (const [s, w] of [[-1, 'L'], [1, 'R']]) {
      const [out, fwd, drop] = k.arm;
      k[w + 'H'] = P(k.sh.t + R_[0] * out * s + F_[0] * fwd, k.sh.n + R_[1] * out * s + F_[1] * fwd, k.sh.z - drop);
    }
  }
  /* Placed so the follow's circle shares the lead's centre and, half way through, the
     follow stands off the lead's right shoulder. */
  const cL = arcCentre(MOVES.pivotFigureLead), cF = arcCentre(MOVES.pivotFigureFollow);
  const at = 0.5, wL = placedAt(MOVES.pivotFigureLead, { x: 0, y: 0, deg: 0 }, at);
  const sR = toWorld(wL, shoulderJoint(poseAt(MOVES.pivotFigureLead, at), 1));
  const want = Math.atan2(sR.y - cL.y, sR.x - cL.x);
  const wF0 = placedAt(MOVES.pivotFigureFollow, { x: 0, y: 0, deg: 0 }, at);
  const have = Math.atan2(wF0.hip.y - cF.y, wF0.hip.x - cF.x);
  const deg = (want - have) * 180 / Math.PI, r = rotXY(cF.x, cF.y, deg);
  PAIRS.pivotFigure = {
    name: 'Pivot figure', lead: 'pivotFigureLead', follow: 'pivotFigureFollow', duration: DUR,
    centre: cL,
    place: { lead: { x: 0, y: 0, deg: 0 }, follow: { x: cL.x - r.x, y: cL.y - r.y, deg } },
    hold: { lead: 'RH', follow: 'RH' },
    note: 'the lead pivoting on one toe pick · the follow round the lead on a forward inside edge, hand in hand',
  };
  joinHands(PAIRS.pivotFigure);
}

/* PLACING A PAIR. The follow's circle shares the lead's centre, and is turned about it until
   the two holding shoulders are `apart` cm from each other at time `at`, 3D, so that each
   arm reaches half of it. Searched a degree at a time; the nearest wins. */
function placePair(lead, follow, leadHand, followHand, apart, at = 0.5) {
  const cL = arcCentre(lead), cF = arcCentre(follow), side = h => (h === 'RH' ? 1 : -1);
  const sL = toWorld(placedAt(lead, { x: 0, y: 0, deg: 0 }, at), shoulderJoint(poseAt(lead, at), side(leadHand)));
  let best = null;
  for (let deg = -180; deg < 180; deg += 1) {
    const r = rotXY(cF.x, cF.y, deg), place = { x: cL.x - r.x, y: cL.y - r.y, deg };
    const sF = toWorld(placedAt(follow, place, at), shoulderJoint(poseAt(follow, at), side(followHand)));
    const d = Math.abs(Math.hypot(sL.x - sF.x, sL.y - sF.y, sL.z - sF.z) - apart);
    if (!best || d < best.d) best = { d, place };
  }
  return { centre: cL, place: { lead: { x: 0, y: 0, deg: 0 }, follow: best.place } };
}

/* THE BACK OUTSIDE DEATH SPIRAL. ISU Technical Panel Handbook, Pair Skating 2026/27: both
   partners on a back outside edge; the lead in a pivot, holding the follow's hand with the
   arm on the side of the skating foot fully extended, both knees clearly bent; the follow
   leaning back to the ice, arm fully extended, circling the lead, head down to the skating
   knee, "supported by the force of the spiralling edge and the hold". The pivot itself from
   coaches' descriptions of a back outside pivot: a back outside circle, the free leg reaching
   back to set the toe pick, most of the weight on the moving blade. So the lead is a lunge
   with the pick leg stretched behind toward the centre, the pelvis opened toward it so the
   skating foot keeps inside its turnout. Anticlockwise, so both on the right back outside
   edge, the lead's left pick at the centre. Verified against a coach: NO. */
{
  const DUR = 4.5, SWEEP = 540, RL = 60;
  const lead = {
    hipZ: 70, hipYaw: 225, shYaw: 215, sh: P(-14, 6, 120), skate: 'R', edge: 'O', dir: 'B',
    R: P(-22, 14, 0, -0.5), L: { ...PIN(-22, 14 - RL, 0, 52), dir: 'B', yaw: 45 }, arm: [60, 8, 16],
  };
  MOVES.deathSpiralBOLead = { name: 'Back outside death spiral, the lead', duration: DUR, radius: RL,
    note: 'a back outside pivot: the left toe pick at the centre, the right blade round it on a back outside edge',
    path: [{ kind: 'arc', foot: 'R', edge: 'O', dir: 'B', sweep: SWEEP, radius: RL, span: DUR }],
    keys: [0, 0.5, 1].map(t => ({ ...copyKey(lead), t, ph: 'The pivot: the toe pick anchored, both knees bent, the holding arm straight' })) };
  const RF = 192;
  const follow = {
    hipZ: 52, hipYaw: 190, shYaw: 200, sh: P(36, -46, 50), skate: 'R', edge: 'O', dir: 'B',
    R: P(-30, 12, 0, -0.5), L: P(-93, 24, 23, 0, POINTED), arm: [60, 0, 0],
  };
  MOVES.deathSpiralBOFollow = { name: 'Back outside death spiral, the follow', duration: DUR, radius: RF,
    note: 'a back outside edge round the lead, leaning back to the ice, head down to the skating knee',
    path: [{ kind: 'arc', foot: 'R', edge: 'O', dir: 'B', sweep: SWEEP, radius: RF, span: DUR }],
    keys: [0, 0.5, 1].map(t => ({ ...copyKey(follow), t, ph: 'Leaning back to the ice on the back outside edge, the arm straight' })) };
  for (const m of [MOVES.deathSpiralBOLead, MOVES.deathSpiralBOFollow]) for (const k of m.keys) {
    const R_ = lateral(k.shYaw), F_ = anterior(k.shYaw);
    for (const [s, w] of [[-1, 'L'], [1, 'R']]) {
      const [out, fwd, drop] = k.arm;
      k[w + 'H'] = P(k.sh.t + R_[0] * out * s + F_[0] * fwd, k.sh.n + R_[1] * out * s + F_[1] * fwd, k.sh.z - drop);
    }
  }
  const at = placePair(MOVES.deathSpiralBOLead, MOVES.deathSpiralBOFollow, 'RH', 'RH', 2 * (UPPER + FORE) - 3);
  PAIRS.deathSpiralBO = {
    name: 'Back outside death spiral', lead: 'deathSpiralBOLead', follow: 'deathSpiralBOFollow', duration: DUR,
    ...at, hold: { lead: 'RH', follow: 'RH' },
    note: 'the lead in a back outside pivot · the follow round the lead on a back outside edge, leaning back to the ice',
  };
  joinHands(PAIRS.deathSpiralBO);
}

/* THE FORWARD INSIDE DEATH SPIRAL — the 2026/27 short programme's. ISU Technical Panel
   Handbook, Pair Skating 2026/27: the lead on a backward outside edge in a pivot, holding the
   follow's hand with the arm on the side of the skating foot fully extended; the follow on
   a forward inside edge, "leaning sideways to the ice", arm fully extended, circling the
   lead. The lead's pivot is the back outside death spiral's, as its own move because the
   hold writes its hand. Anticlockwise, so the follow is on the right forward inside edge,
   the centre on the follow's left, and the hold is the lead's right hand in the follow's
   left. Verified against a coach: NO. */
{
  const BO = MOVES.deathSpiralBOLead, DUR = BO.duration, SWEEP = BO.path[0].sweep;
  MOVES.deathSpiralFILead = { ...BO, name: 'Forward inside death spiral, the lead',
    keys: BO.keys.map(k => copyKey(k)) };
  const RF = 190;
  const follow = {
    hipZ: 56, hipYaw: 12, shYaw: 22, sh: P(8, -46, 56), skate: 'R', edge: 'I', dir: 'F',
    R: P(30, 16, 0, -0.5), L: P(-96, -5, 88, 0, POINTED), arm: [60, 0, 0],
  };
  MOVES.deathSpiralFIFollow = { name: 'Forward inside death spiral, the follow', duration: DUR, radius: RF,
    note: 'a forward inside edge round the lead, leaning sideways to the ice, head down to the skating knee',
    path: [{ kind: 'arc', foot: 'R', edge: 'I', dir: 'F', sweep: SWEEP, radius: RF, span: DUR }],
    keys: [0, 0.5, 1].map(t => ({ ...copyKey(follow), t, ph: 'Leaning sideways to the ice on the forward inside edge, the arm straight' })) };
  for (const k of MOVES.deathSpiralFIFollow.keys) {
    const R_ = lateral(k.shYaw), F_ = anterior(k.shYaw);
    for (const [s, w] of [[-1, 'L'], [1, 'R']]) {
      const [out, fwd, drop] = k.arm;
      k[w + 'H'] = P(k.sh.t + R_[0] * out * s + F_[0] * fwd, k.sh.n + R_[1] * out * s + F_[1] * fwd, k.sh.z - drop);
    }
  }
  const at = placePair(MOVES.deathSpiralFILead, MOVES.deathSpiralFIFollow, 'RH', 'LH', 2 * (UPPER + FORE) - 3);
  PAIRS.deathSpiralFI = {
    name: 'Forward inside death spiral', lead: 'deathSpiralFILead', follow: 'deathSpiralFIFollow', duration: DUR,
    ...at, hold: { lead: 'RH', follow: 'LH' },
    note: 'the lead in a back outside pivot · the follow round the lead on a forward inside edge, leaning sideways to the ice',
  };
  joinHands(PAIRS.deathSpiralFI);
}

/* THE OTHER TWO DEATH SPIRALS. The handbook writes each as a variation of the first two:
   the back inside "the same as for death spiral backward outside", the follow "on a firm
   backward inside edge"; the forward outside "the same as for the death spiral forward
   inside, except that the Woman circles around the Man on a firm forward outside edge"
   (the handbook's words). Anticlockwise, like the others, the follow is on the LEFT foot in
   both: the left back inside and the left forward outside are the two edges of the four
   that curve anticlockwise on that foot. So each is its partner's pose with the feet
   exchanged, and the lead's pivot is the same. Verified against a coach: NO. */
{
  const BO = MOVES.deathSpiralBOLead, DUR = BO.duration, SWEEP = BO.path[0].sweep;
  const build = (id, name, edge, dir, follow, followHand, ph, note) => {
    MOVES[`${id}Lead`] = { ...BO, name: `${name}, the lead`, keys: BO.keys.map(k => copyKey(k)) };
    MOVES[`${id}Follow`] = { name: `${name}, the follow`, duration: DUR, radius: follow.RF, note,
      path: [{ kind: 'arc', foot: 'L', edge, dir, sweep: SWEEP, radius: follow.RF, span: DUR }],
      keys: [0, 0.5, 1].map(t => ({ ...copyKey(follow.pose), t, ph })) };
    for (const k of MOVES[`${id}Follow`].keys) {
      const R_ = lateral(k.shYaw), F_ = anterior(k.shYaw);
      for (const [s, w] of [[-1, 'L'], [1, 'R']]) {
        const [out, fwd, drop] = k.arm;
        k[w + 'H'] = P(k.sh.t + R_[0] * out * s + F_[0] * fwd, k.sh.n + R_[1] * out * s + F_[1] * fwd, k.sh.z - drop);
      }
    }
    const at = placePair(MOVES[`${id}Lead`], MOVES[`${id}Follow`], 'RH', followHand, 2 * (UPPER + FORE) - 3);
    PAIRS[id] = { name, lead: `${id}Lead`, follow: `${id}Follow`, duration: DUR, ...at,
      hold: { lead: 'RH', follow: followHand }, note: `the lead in a back outside pivot · ${note}` };
    joinHands(PAIRS[id]);
  };
  build('deathSpiralBI', 'Back inside death spiral', 'I', 'B',
    { RF: 192, pose: { hipZ: 52, hipYaw: 190, shYaw: 200, sh: P(36, -46, 50), skate: 'L', edge: 'I', dir: 'B',
      L: P(-30, 12, 0, -0.5), R: P(-93, 24, 23, 0, POINTED), arm: [60, 0, 0] } },
    'RH', 'Leaning back to the ice on the back inside edge, the arm straight',
    'the follow round the lead on a back inside edge, leaning back to the ice');
  build('deathSpiralFO', 'Forward outside death spiral', 'O', 'F',
    { RF: 190, pose: { hipZ: 56, hipYaw: 12, shYaw: 22, sh: P(8, -46, 56), skate: 'L', edge: 'O', dir: 'F',
      L: P(30, 16, 0, -0.5), R: P(-96, -5, 88, 0, POINTED), arm: [60, 0, 0] } },
    'LH', 'Leaning sideways to the ice on the forward outside edge, the arm straight',
    'the follow round the lead on a forward outside edge, leaning sideways to the ice');
}

/* THE PAIR CAMEL SPIN. ISU Technical Panel Handbook, Pair Skating 2026/27: a pair spin is
   both partners turning together about one axis, in camel, sit or upright positions; three
   turns make it a spin. The camel is MOVES.camelSpin's held key, verified on its own page:
   the body along the line of travel, the free knee above the hip. Each partner holds it on
   a small circle about the shared axis, on opposite sides of it, so the two lie side by side
   facing opposite ways, the hands nearer the axis joined across it. Anticlockwise on the
   left back inside edge, as the single camel is. The lean each would need on a 30 cm circle
   at this rate is carried by the hold, as in the death spirals; tools/hold.mjs holds the
   hold. A pair spin with no change of foot or position is what the handbook calls a pair
   spin (a combination needs both). Three turns in 3 s. Verified against a coach: NO. */
{
  const DUR = 3, SWEEP = 1080, RS = 50;
  const held = MOVES.camelSpin.keys.find(k => /^Held/.test(k.ph));
  const base = { ...copyKey(held), arm: [52, 10, 14] };
  delete base.LH; delete base.RH;
  const one = role => ({ name: `Pair camel spin, the ${role}`, duration: DUR, radius: RS,
    note: 'a camel on the left back inside edge, on a small circle about the shared axis',
    path: [{ kind: 'arc', foot: 'L', edge: 'I', dir: 'B', sweep: SWEEP, radius: RS, span: DUR }],
    keys: [0, 0.5, 1].map(t => ({ ...copyKey(base), t, ph: 'Both in a camel, turning about the axis between them, hands joined across it' })) });
  MOVES.pairCamelSpinLead = one('lead');
  MOVES.pairCamelSpinFollow = one('follow');
  for (const m of [MOVES.pairCamelSpinLead, MOVES.pairCamelSpinFollow]) for (const k of m.keys) {
    const R_ = lateral(k.shYaw), F_ = anterior(k.shYaw);
    for (const [s, w] of [[-1, 'L'], [1, 'R']]) {
      const [out, fwd, drop] = k.arm;
      k[w + 'H'] = P(k.sh.t + R_[0] * out * s + F_[0] * fwd, k.sh.n + R_[1] * out * s + F_[1] * fwd, k.sh.z - drop);
    }
  }
  /* Opposite sides of the axis: the follow's hip where the lead's is, turned half a turn. */
  const L = MOVES.pairCamelSpinLead, F = MOVES.pairCamelSpinFollow;
  const cL = arcCentre(L), cF = arcCentre(F), at = 0.5;
  const hL = placedAt(L, { x: 0, y: 0, deg: 0 }, at).hip, hF = placedAt(F, { x: 0, y: 0, deg: 0 }, at).hip;
  const deg = (Math.atan2(hL.y - cL.y, hL.x - cL.x) + Math.PI - Math.atan2(hF.y - cF.y, hF.x - cF.x)) * 180 / Math.PI;
  const r = rotXY(cF.x, cF.y, deg);
  PAIRS.pairCamelSpin = {
    name: 'Pair camel spin', lead: 'pairCamelSpinLead', follow: 'pairCamelSpinFollow', duration: DUR,
    centre: cL, place: { lead: { x: 0, y: 0, deg: 0 }, follow: { x: cL.x - r.x, y: cL.y - r.y, deg } },
    hold: { lead: 'RH', follow: 'RH' },
    note: 'both partners in a camel on opposite sides of one axis, facing opposite ways, hands joined across it',
  };
  joinHands(PAIRS.pairCamelSpin);
}
/* ═══ ONE PARTNER HELD OR THROWN BY THE OTHER — 23/12/2026 ═══════════════════
   docs/spec-pairs.md, part E. The pair lift, the twist, the throw and the dance lift, each
   set beside video before it was drawn (docs/model.md names the films).

   THE FOLLOW RIDES. A death spiral's two skaters each have a tracing, and the hold is what
   joins them. A lifted follow has none: where the body is depends on the lead and on nothing
   else. So a carried follow is placed off the lead, `rides: 'lead'` in the frame of the way
   the lead faces (a lift, which turns when the lead turns) or `rides: 'track'` in the frame
   of the lead's travel (a twist or a throw, where the lead turns underneath), at each key's
   `off`, {t, n} from the lead's hip. The poses live in CARRIED and not in MOVES, because
   every checker of a solo move asks what is holding the skater up, and here the answer is
   the lead: tools/hold.mjs asks that instead.

   THE HOLDS ARE SOLVED ON EVERY FRAME, not at the keys, since the two bodies turn between
   them. A hold is two hands in one place, at the midpoint of the two shoulders, or one hand
   on the partner's body: `on: {u, side, fwd, up}` is `u` of the way from hip to shoulders,
   `side` cm to the skater's right, `fwd` cm out from the front and `up` cm up the body. It runs `from` to `to` and eases in and out over
   EASE either side, where the hand is on its way from the pose's own place.

   A CARRIED BODY MAY LIE DOWN. A key's `tip: [degrees, way]` leans the whole body, `way` round
   from the frame's forward axis to its right, and the pose is authored standing up: a yaw is
   then a spin about the body's own length (rig-math.js, *a body tipped off upright*). */
export const CARRIED = {};
const smooth = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); };
const EASE = 0.035;
/* `off` between keys: monotone cubic, so a follow set down does not swing past the spot. */
const channel = (keys, t, get) => {
  let i = 0; while (i < keys.length - 2 && t > keys[i + 1].t) i++;
  const v = j => get(keys[j]), h = j => keys[j + 1].t - keys[j].t, d = j => (v(j + 1) - v(j)) / h(j);
  const m = j => { if (j === 0 || j === keys.length - 1) return 0; const p = d(j - 1), q = d(j);
    return p * q <= 0 ? 0 : 3 * (h(j - 1) + h(j)) / ((2 * h(j) + h(j - 1)) / p + (h(j) + 2 * h(j - 1)) / q); };
  const H = h(i), u = Math.max(0, Math.min(1, (t - keys[i].t) / H)), u2 = u * u, u3 = u2 * u;
  return v(i) * (2*u3 - 3*u2 + 1) + m(i) * H * (u3 - 2*u2 + u) + v(i + 1) * (3*u2 - 2*u3) + m(i + 1) * H * (u3 - u2);
};
/* Which way a riding follow's frame points: the lead's own hips and shoulders, evened out
   over a third of a second, because the lead's three turn is quicker than a body held at
   arm's length can be turned. */
const facing = (lead, place, t, secs = 0.35) => { let s = 0, w = 0; const W = secs / lead.duration;
  for (let j = -8; j <= 8; j++) { const u = Math.max(0, Math.min(1, t + j / 8 * W)), g = 1 - Math.abs(j) / 9, p = poseAt(lead, u);
    s += g * (placedAt(lead, place, u).th - (p.hipYaw + p.shYaw) / 2 * Math.PI / 180); w += g; }
  return s / w; };
/** Both partners of a pair at time t: pose and place, with every hold made. */
export function pairAt(P, t) {
  const lead = MOVES[P.lead], follow = P.rides ? CARRIED[P.follow] : MOVES[P.follow];
  const place = P.place ?? { lead: { x: 0, y: 0, deg: 0 } };
  const L = { pose: poseAt(lead, t), w: placedAt(lead, place.lead, t) }, F = { pose: poseAt(follow, t) };
  if (P.rides) {
    const th = P.rides === 'lead' ? facing(lead, place.lead, t, P.even) : L.w.th;
    const T = { x: Math.cos(th), y: Math.sin(th) }, N = { x: -T.y, y: T.x };
    const o = { t: channel(follow.keys, t, k => k.off.t), n: channel(follow.keys, t, k => k.off.n) };
    const deg = channel(follow.keys, t, k => k.tip?.[0] ?? 0);
    if (deg > 0.05) F.pose = tipped(F.pose, tipTowards(deg, channel(follow.keys, t, k => k.tip?.[1] ?? 0)));
    F.w = { hip: { x: L.w.hip.x + T.x * o.t + N.x * o.n, y: L.w.hip.y + T.y * o.t + N.y * o.n }, th, T, N };
  } else F.w = placedAt(follow, place.follow, t);
  const who = { lead: L, follow: F }, free = { lead: L.pose, follow: F.pose };
  for (const r of ['lead', 'follow']) who[r].pose = { ...who[r].pose };
  for (const h of P.holds ?? []) {
    const ease = h.ease ?? EASE;
    const g = smooth((t - h.from) / ease + 1) * smooth((h.to - t) / ease + 1);
    if (g <= 0) continue;
    const shoulder = r => toWorld(who[r].w, shoulderJoint(free[r], h[r] === 'RH' ? 1 : -1));
    let X;
    if (h.on) {
      const o = h.lead ? 'follow' : 'lead', p = free[o], B = inBody(p), R = lateral(B.hipYaw), A = anterior(B.hipYaw);
      const { u, side = 0, fwd = 0, up = 0 } = h.on;
      X = toWorld(who[o].w, outOf(p, { t: B.sh.t * u + R[0] * side + A[0] * fwd, n: B.sh.n * u + R[1] * side + A[1] * fwd,
                                       z: p.hipZ + (B.sh.z - p.hipZ) * u + up }));
    } else { const a = shoulder('lead'), b = shoulder('follow'); X = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 + (h.up ?? 0) }; }
    for (const r of ['lead', 'follow']) if (h[r]) {
      const q = fromWorld(who[r].w, X), c = who[r].pose[h[r]];
      const P1 = who[r].pose, hand = { ...c, t: c.t + (q.t - c.t) * g, n: c.n + (q.n - c.n) * g, z: c.z + (q.z - c.z) * g };
      P1[h[r]] = hand;
      if (P1.turn) P1.upright = { ...P1.upright, [h[r]]: intoBody(P1, hand) };
    }
  }
  return who;
}
/* Arms off the shoulders: [out, forward, up] in cm for the left and the right. */
const reach = (k, l, r = l) => { const A = anterior(k.shYaw), R = lateral(k.shYaw);
  for (const [w, s, a] of [['L', -1, l], ['R', 1, r]]) {
    const [out, fwd, up] = a, o = (19 + out) * s;
    k[w + 'H'] = PH(k.sh.t + R[0] * o + A[0] * fwd, k.sh.n + R[1] * o + A[1] * fwd, k.sh.z + up); }
  return k; };
const FLAT = -0.5, still = { x: 0, y: 0, deg: 0 };
/* How far in front of the hip the feet go for a hip at `z`: a boot lets the shin about 30
   degrees over the toe, so past that a deeper knee sends the hips back. */
const sit = z => { const v = Math.min(44, z - 45.4); return z > 92 ? 0 : 12 + Math.max(0, Math.sqrt(44 * 44 - v * v) - 21); };
/* Keys timed in seconds, onto the move's own clock. */
const clocked = (keys, DUR) => keys.map(({ s, ...k }) => ({ t: s / DUR, ...k }));
/* The lead's hands at its own keys, so the move alone holds its arms where the pair does. */
const leadHands = P => { const m = MOVES[P.lead];
  for (const k of m.keys) { const q = pairAt(P, k.t).lead.pose; for (const h of ['LH', 'RH']) k[h] = PH(q[h].t, q[h].n, q[h].z); } };

/* A carried body's key. Feet and arms are given in the body's own terms: a foot is [forward,
   right, down] from the hip in cm, or an ON contact as it is; an arm [out, forward, up]. */
const held = (s, hipZ, off, yaw, ph, x = {}) => { const A = anterior(yaw), R = lateral(yaw), torso = x.torso ?? 52, lean = x.lean ?? 0;
  const foot = f => Array.isArray(f) ? P(A[0] * f[0] + R[0] * f[1], A[1] * f[0] + R[1] * f[1], hipZ - f[2], 0, POINTED) : f;
  const k = { s, hipZ, hipYaw: yaw, shYaw: yaw + (x.sh ?? 0), sh: P(A[0] * lean, A[1] * lean, hipZ + torso), skate: x.skate ?? null, edge: x.edge ?? null, dir: x.dir ?? 'B',
    L: foot(x.L), R: foot(x.R), off: { t: off[0], n: off[1] ?? 0 }, tip: x.tip ?? [0, x.way ?? 0], ph };
  return reach(k, x.arms ?? [0, 20, -30], x.armR ?? x.arms); };

/* THE PAIR LIFTS, one from each of the five groups. The groups are named by the hold, so the
   lead's footwork is one footwork: the waltz eight's second circle, already set beside video, a
   forward outside three, a step back, a step forward. What differs is where the hands are and
   what the follow does above them. */
{
  const core = sliceMove(MOVES.waltzEight, 9, 16), IN = 1.9, OUT = 2.9, D = core.duration, DUR = IN + D + OUT, T = s => s / DUR;
  const two = z => ({ L: ON(sit(z), 3, 0, FLAT), R: ON(sit(z), 17, 0, FLAT) });
  const leadOf = (up, words) => {
    const g = (s, hipZ, sh, ph, feet = two(hipZ), arms = [0, 34, -14]) => reach({ s, hipZ, hipYaw: 0, shYaw: 0, sh: P(sh, 0, hipZ + 52),
      skate: 'L', edge: 'O', dir: 'F', ...feet, ph }, arms);
    const first = copyKey(core.keys[0]);
    const keys = [
      g(0, 93, 0, 'Gliding forwards face to face, the follow going backwards'),
      g(0.6, 80, 6, 'Both knees bending together'),
      g(1.0, 80, 6, 'Deepest, ready to lift'),
      g(1.35, 90, 2, 'Rising: the lead lifts as the follow springs', two(90), [0, 26, 14]),
      g(1.62, 94, -2, words.going, { L: ON(-1, 4, 0, FLAT), R: P(-12, 10, 8) }, up),
      ...core.keys.map((k, i) => { const c = reach(copyKey(k), up); delete c.arm; delete c.t;
        for (const y of ['hipYaw', 'shYaw']) c[y] += 360;
        /* The back foot leaving the ice after the step has a little longer here. */
        return { ...c, s: IN + k.t * D + (c.R.yaw === 60 ? 0.07 : 0), ph: i < 2 ? words.up : i < 6 ? `Turning underneath, ${words.arms}` : i < 10 ? 'Stepping back and round, the follow turning with the lead' : `Stepping forwards, ${words.arms}` }; }),
      ...[
        g(IN + D + 0.35, 92, -2, 'Forwards again, both feet down to take the weight', two(92), up),
        g(IN + D + 0.8, 86, 4, 'Lowering: the arms and the knees bending together', two(86), [0, 28, 20]),
        g(IN + D + 1.15, 80, 7, 'Setting the follow down', two(80)),
        g(IN + D + 1.45, 85, 6, 'Letting the follow run back to arm\'s length', two(85), [0, 48, -14]),
        g(IN + D + 1.85, 91, 5, 'Rising', two(91), [0, 50, -13]),
        g(IN + D + 2.25, 92, 5, 'The right foot lifting behind', { L: ON(2, 3, 0, FLAT), R: P(-14, 14, 7, 0, POINTED) }, [0, 50, -13]),
        g(DUR, 91, 5, 'Out, hand to hand', { L: ON(1, 4, 0, FLAT), R: P(-40, 6, 18) }, [0, 52, -12]),
      ].map(k => ({ ...k, hipYaw: 360, shYaw: 360 })),
    ];
    keys[5].s = IN; keys[5].sh = first.sh;
    const line = (sweep, span) => ({ kind: 'arc', foot: 'L', edge: 'O', dir: 'F', sweep, span, radius: 200 });
    return { duration: DUR, radius: 200, frames: 420, path: [line(48, IN), ...core.path, line(52, OUT)], keys: clocked(keys, DUR) };
  };
  const down = z => ({ L: ON(-sit(z), 8, 0, FLAT), R: ON(-sit(z), -8, 0, FLAT) });
  const split = { L: [-6, -80, 48], R: [-6, 80, 48] };
  /* Up face to face off both feet, and down in front onto the right back outside edge. */
  const enter = (near, arms, way = 0) => [
    held(0, 91, [80], 180, 'Gliding backwards, face to face with the lead', { skate: 'R', ...down(91), arms: [0, 34, -14], way }),
    held(0.6, 78, [near + 4], 180, 'Both knees bending together', { skate: 'R', ...down(78), lean: 4, arms, way }),
    held(1.0, 77, [near], 180, 'Deepest', { skate: 'R', ...down(77), lean: 4, arms, way }),
    held(1.22, 96, [near - 12], 180, 'Springing off both feet', { skate: 'R', L: ON(0, 8, 0, 3), R: ON(0, -8, 0, 3), arms, way }),
  ];
  const leave = (way = 0) => [
    held(IN + D + 0.62, 165, [26], 180, 'Coming down in front, the legs closing', { L: [-20, -34, 74], R: [-8, 16, 90], arms: [0, 20, -46], way }),
    held(IN + D + 0.95, 104, [50], 180, 'The right foot reaching for the ice', { L: [-28, -14, 70], R: P(0, -5, 8), arms: [0, 30, -30], way }),
    held(IN + D + 1.1, 92, [56], 180, 'Down on the right back outside edge', { skate: 'R', edge: 'O', L: P(36, 12, 30, 0, POINTED), R: P(-1, -4, 0, 1), arms: [0, 34, -16], way }),
    held(IN + D + 1.4, 82, [72], 180, 'The knee taking the landing', { skate: 'R', edge: 'O', L: P(62, 10, 32, 0, POINTED), R: ON(-10, -4, 0, FLAT), lean: 9, torso: 51, arms: [2, 44, -10], way }),
    held(DUR, 91, [98], 180, 'Running out backwards, the free leg behind', { skate: 'R', edge: 'O', L: P(80, 10, 48, 0, POINTED), R: ON(-3, -4, 0, FLAT), lean: 9, torso: 51, arms: [2, 48, -10], way }),
  ];
  const out = IN + D, HANDS = [{ lead: 'RH', follow: 'LH' }, { lead: 'LH', follow: 'RH' }];
  const lift = (id, name, short, note, words, up, keys, holds) => {
    MOVES[`${id}Lead`] = { name: `${name}, the lead`, note: `a forward outside three, a step back and a step forwards, ${words.arms}`, ...leadOf(up, words) };
    CARRIED[`${id}Follow`] = { name: `${name}, the follow`, duration: DUR, keys: clocked(keys, DUR) };
    PAIRS[id] = { name, short, lead: `${id}Lead`, follow: `${id}Follow`, rides: 'lead', duration: DUR, tall: true, holds, note };
    leadHands(PAIRS[id]);
  };
  const greet = HANDS.map(h => ({ ...h, from: 0, to: T(0.2) })), part = HANDS.map(h => ({ ...h, from: T(out + 1.35), to: 1 }));

  lift('armpitLift', 'Armpit lift, group 1', 'Group 1: armpit', 'the lead\'s hands under the follow\'s arms, the follow\'s hands on the lead\'s shoulders, carried close with the hips no higher than the lead\'s shoulders',
    { going: 'The hands under the follow\'s arms, lifting', up: 'The follow carried close, a head higher', arms: 'the follow held close' }, [0, 22, 30],
    [...enter(56, [4, 34, -8]),
      held(1.5, 124, [34], 180, 'Going up, pressing on the lead\'s shoulders', { L: [-10, -18, 86], R: [-10, 18, 86], arms: [0, 22, -40] }),
      held(1.85, 142, [25], 180, 'Up, the legs opening', { L: [-14, -62, 68], R: [-14, 62, 68], arms: [0, 24, -46] }),
      held(IN + D * 0.5, 144, [24], 180, 'Turning with the lead', { L: [-12, -72, 58], R: [-12, 72, 58], arms: [0, 24, -46] }),
      held(out + 0.35, 142, [26], 180, 'Held until the lead faces forwards', { L: [-14, -58, 70], R: [-14, 58, 70], arms: [0, 24, -46] }),
      ...leave().map((k, i) => i ? k : { ...k, hipZ: 128, sh: { ...k.sh, z: 180 }, L: { ...k.L, z: 54 }, R: { ...k.R, z: 38 }, LH: { ...k.LH, z: 140 }, RH: { ...k.RH, z: 140 }, off: { t: 34, n: 0 } })],
    [...greet, { lead: 'RH', on: { u: 0.84, side: -17 }, from: T(0.8), to: T(out + 1.1), ease: 0.04 }, { lead: 'LH', on: { u: 0.84, side: 17 }, from: T(0.8), to: T(out + 1.1), ease: 0.04 },
      { follow: 'LH', on: { u: 1, side: 17, up: 5 }, from: T(0.8), to: T(out + 1.1), ease: 0.04 }, { follow: 'RH', on: { u: 1, side: -17, up: 5 }, from: T(0.8), to: T(out + 1.1), ease: 0.04 }, ...part]);

  lift('waistLift', 'Waist lift, group 2', 'Group 2: waist', 'both the lead\'s hands at the follow\'s waist, the follow upright above, the arms opening once the lift is steady',
    { going: 'The hands at the waist going up', up: 'The follow upright above the lead', arms: 'both hands at the waist' }, [-6, 12, 48],
    [...enter(50, [2, 40, -12]),
      held(1.48, 144, [34], 180, 'Going up, the lead\'s hands at the waist', { L: [-12, -22, 84], R: [-12, 22, 84], arms: [6, 26, -34] }),
      held(1.85, 186, [14], 180, 'Up, the legs opening', { ...split, arms: [30, 14, -10] }),
      held(IN + 1.0, 190, [10], 180, 'The arms opening, nothing holding but the lead', { ...split, arms: [40, 4, 6] }),
      held(IN + D * 0.6, 190, [10], 180, 'Turning with the lead', { ...split, arms: [38, 4, 22] }),
      held(out + 0.3, 186, [13], 180, 'Held until the lead faces forwards', { ...split, arms: [28, 16, -6] }),
      ...leave()],
    [...greet, { lead: 'RH', on: { u: 0.12, side: -14 }, from: T(1.18), to: T(out + 1.13), ease: 0.04 }, { lead: 'LH', on: { u: 0.12, side: 14 }, from: T(1.18), to: T(out + 1.13), ease: 0.04 }, ...part]);

  const FLY = { L: [0, -13, 103], R: [0, 13, 103], arms: [46, 6, 10] };
  lift('hipLift', 'Platter lift, group 3', 'Group 3: hip', 'both the lead\'s hands at the follow\'s hips and the arms straight, the follow laid out flat over the lead\'s head',
    { going: 'The arms straightening at the follow\'s hips', up: 'Arms straight, the follow flat overhead', arms: 'the arms straight' }, [-6, 6, 54],
    [...enter(50, [2, 40, -12], 180),
      held(1.42, 134, [38], 180, 'Going up over the lead, the hips leading', { L: [-14, -10, 88], R: [-14, 10, 88], arms: [8, 28, -20], tip: [14, 180] }),
      held(1.75, 190, [16], 180, 'Tipping forward over the lead\'s head', { L: [-8, -10, 92], R: [-8, 10, 92], arms: [30, 14, 0], tip: [54, 180] }),
      held(2.2, 208, [3], 180, 'Flat overhead, the arms out', { ...FLY, tip: [84, 180] }),
      held(IN + D * 0.5, 208, [2], 180, 'Turning with the lead, long from the head to the toes', { ...FLY, tip: [86, 180] }),
      held(out + 0.2, 206, [4], 180, 'Held until the lead faces forwards', { ...FLY, tip: [82, 180] }),
      held(out + 0.45, 188, [18], 180, 'The legs coming down first', { L: [-10, -16, 90], R: [-6, 12, 92], arms: [24, 18, -8], tip: [48, 180] }),
      ...leave(180).map((k, i) => i ? k : { ...k, s: out + 0.7, hipZ: 146, sh: { ...k.sh, z: 198 }, L: { ...k.L, z: 72 }, R: { ...k.R, z: 56 }, LH: { ...k.LH, z: 160 }, RH: { ...k.RH, z: 160 }, off: { t: 34, n: 0 }, tip: [12, 180] })],
    [...greet, { lead: 'RH', on: { u: 0, side: -14, fwd: 9 }, from: T(1.18), to: T(out + 1.13), ease: 0.04 }, { lead: 'LH', on: { u: 0, side: 14, fwd: 9 }, from: T(1.18), to: T(out + 1.13), ease: 0.04 }, ...part]);

  lift('pairLift', 'Press lift, group 4', 'Group 4: press', 'hand to hand with the arms straight, the follow turning only with the lead',
    { going: 'The arms going overhead', up: 'Arms straight, the follow overhead', arms: 'the arms straight' }, [-3, 2, 56],
    [...enter(72, [0, 34, -14]),
      held(1.45, 140, [32], 180, 'Going up, the arms pressing down', { L: [-12, -24, 88], R: [-12, 24, 88], arms: [0, 14, -46] }),
      held(1.78, 194, [8], 180, 'Overhead, the arms straight, the legs opening', { ...split, arms: [-3, 2, -56] }),
      held(2.3, 205, [3], 180, 'Held in a straddle over the lead', { ...split, arms: [-3, 2, -56] }),
      held(IN + D * 0.5, 207, [2], 180, 'Turning with the lead', { ...split, arms: [-3, 2, -56] }),
      held(out + 0.35, 203, [5], 180, 'Held until the lead faces forwards', { ...split, arms: [-3, 2, -56] }),
      ...leave()],
    HANDS.map(h => ({ ...h, from: 0, to: 1 })));

  /* The lasso: right hand to right hand and left to left, so the arms start crossed, and the
     follow travels round the lead's side to behind on the way up, which uncrosses them. */
  lift('lassoLift', 'Lasso lift, group 5', 'Group 5: lasso', 'right hand to right and left to left, the follow travelling round the lead on the way up to finish facing the same way',
    { going: 'The arms swinging the follow round and overhead', up: 'Arms straight, the follow overhead', arms: 'the arms straight' }, [-3, 0, 56],
    [...enter(66, [-8, 34, -10]),
      held(1.42, 128, [34, -26], 218, 'Off the ice and starting round the lead\'s left side', { L: [-6, -26, 88], R: [-22, 20, 84], arms: [0, 20, -36] }),
      held(1.7, 170, [4, -36], 280, 'Beside the lead and still rising', { L: [0, -52, 72], R: [-10, 44, 78], arms: [0, 14, -46] }),
      held(2.0, 196, [-14, -16], 336, 'Behind the lead\'s head, the arms straightening', { ...split, arms: [-3, 6, -54] }),
      held(2.4, 203, [-4, 0], 360, 'Overhead, facing the way the lead faces', { ...split, lean: 14, torso: 50, arms: [-3, 2, -56] }),
      held(IN + D * 0.5, 204, [-6, 0], 360, 'Turning with the lead, the chest forward and the legs wide', { ...split, lean: 20, torso: 48, arms: [-3, -10, -55] }),
      held(out + 0.05, 202, [-4, 0], 360, 'Held until the lead faces forwards', { ...split, lean: 12, torso: 50, arms: [-3, 2, -56] }),
      held(out + 0.38, 176, [14, -20], 430, 'Coming down turning, round to the front', { L: [-10, -40, 80], R: [-6, 20, 90], arms: [0, 14, -46] }),
      ...leave().map((k, i) => ({ ...k, s: i ? k.s : out + 0.7, hipYaw: k.hipYaw + 360, shYaw: k.shYaw + 360, ...(i ? {} : { hipZ: 142, sh: { ...k.sh, z: 194 }, L: { ...k.L, z: 68 }, R: { ...k.R, z: 52 }, LH: { ...k.LH, z: 150 }, RH: { ...k.RH, z: 150 }, off: { t: 34, n: -8 } }) }))],
    [{ lead: 'RH', follow: 'RH', from: 0, to: T(out + 0.56), ease: 0.03 }, { lead: 'LH', follow: 'LH', from: 0, to: T(out + 0.56), ease: 0.03 },
      ...HANDS.map(h => ({ ...h, from: T(out + 0.56), to: 1, ease: 0.03 }))]);
}

/* THE LEAD OF A TWIST AND OF A THROW. Both travel backwards, the follow in front of the lead
   with the lead's hands at the waist, both deep in the knees; the lead stands up into it,
   lets go, and turns on two feet to face the way they are going, where the follow lands. */
const senderKeys = (at, ph) => {
  const back = MOVES.twoFootTurnBack.keys, foot = (k, w) => ({ ...copyKey(k)[w] });
  const g = (s, hipZ, sh, o = {}) => { const yaw = o.yaw ?? 180, A = anterior(yaw), F = o.fwd;
    return { s, hipZ, hipYaw: yaw, shYaw: yaw, sh: P(A[0] * sh, A[1] * sh, hipZ + (o.torso ?? 52)), skate: 'L', edge: null, dir: F ? 'F' : 'B',
      L: ON(sit(hipZ) * (F ? 1 : -1), F ? -7 : 7, 0, FLAT), R: ON(sit(hipZ) * (F ? 1 : -1), F ? 7 : -7, 0, FLAT), ph: ph[s] ?? '' }; };
  const turn = (s, i, hipZ) => { const k = back[i], y = k.hipYaw;
    return { s, hipZ, hipYaw: y, shYaw: y + 6, sh: P(0, 0, hipZ + 52), skate: 'L', edge: 'O', dir: 'B', L: foot(k, 'L'), R: foot(k, 'R'), ph: 'Turning on two feet to face the way they are travelling' }; };
  /* The scrape begins and ends 15 degrees off the line, the least that is a scrape. Turned
     right round going backwards IS running forwards, so the last of it and the first
     forward key sit a moment apart. */
  const slip = (s, hipZ, end, words) => { const y = end ? 345 : 195; return { s, hipZ, hipYaw: y, shYaw: y + (end ? 6 : 0), sh: P(0, 0, hipZ + 52), skate: 'L', edge: 'O', dir: 'B',
    L: SKID(end ? 1 : 0, end ? -7 : 7, 0, y - 180, 'O'), R: SKID(end ? -1 : 0, end ? 7 : -7, 0, y - 180, 'I'), ph: words }; };
  return at({ g, turn, slip });
};
{
  /* THE TWIST LIFT. A double, the follow turning on a line well off upright. */
  const DUR = 7.4, HOLD = [2, 30, -34];
  const lead = senderKeys(({ g, turn, slip }) => [
    reach({ ...g(0, 88, 12), ph: 'Both gliding backwards, the lead behind with both hands at the follow\'s waist' }, HOLD),
    reach({ ...g(0.8, 70, 26, { torso: 44 }), ph: 'Down together, deep in both knees' }, HOLD),
    reach({ ...g(1.25, 68, 27, { torso: 43 }), ph: 'Deepest' }, HOLD),
    reach({ ...g(1.6, 88, 10, {}), ph: 'The lead\'s legs driving up under the follow' }, [0, 34, 6]),
    reach({ ...g(1.95, 96, 0), ph: 'The arms straightening overhead' }, [-6, 10, 54]),
    reach({ ...g(2.15, 97, -2), ph: 'The throw: the hands let go' }, [0, 6, 56]),
    reach(slip(2.27, 96, false, 'The hands open, the blades starting to turn'), [16, 6, 44]),
    reach(turn(2.55, 0, 95), [36, 6, 2]),
    reach(turn(2.75, 1, 95), [38, 4, 0]),
    reach(turn(2.95, 2, 96), [36, 6, 10]),
    reach(turn(3.15, 3, 96), [14, 14, 44]),
    reach(slip(3.4, 95, true, 'Facing forwards, the hands up for the catch'), [-4, 14, 53]),
    reach({ ...g(3.4004, 95, 0, { yaw: 360, fwd: true }), ph: 'Facing forwards, the hands up for the catch' }, [-4, 14, 53]),
    reach({ ...g(3.7, 92, 2, { yaw: 360, fwd: true,  }), ph: 'The catch, at the waist' }, [0, 24, 40]),
    reach({ ...g(4.25, 82, 10, { yaw: 360, fwd: true, torso: 51 }), ph: 'Setting the follow down' }, [0, 38, -20]),
    reach({ ...g(4.9, 84, 14, { yaw: 360, fwd: true, torso: 50 }), ph: 'The lead\'s knees giving as the follow lands' }, [0, 44, -26]),
    reach({ ...g(5.25, 91, 12, { yaw: 360, fwd: true, torso: 50 }), ph: 'Rising' }, [0, 46, -20]),
    reach({ ...g(5.7, 92, 12, { yaw: 360, fwd: true, torso: 50 }), R: P(-14, 9, 7, 0, POINTED), L: ON(1, -4, 0, FLAT), ph: 'The right foot lifting behind' }, [0, 46, -20]),
    reach({ ...g(DUR, 92, 12, { yaw: 360, fwd: true }), R: P(-52, 10, 26), L: ON(2, 0, 0, FLAT), torso: 50, ph: 'Out hand to hand' }, [10, 46, -14], [40, -10, 0]),
  ], {});
  MOVES.twistLiftLead = { name: 'Twist lift, the lead', duration: DUR, radius: 200, frames: 420, note: 'two feet backwards, a throw overhead, a turn on two feet and a catch',
    path: [{ kind: 'line', len: 560, span: DUR }], keys: clocked(lead, DUR) };
  const ice = z => ({ L: ON(-sit(z), 9, 0, FLAT), R: ON(-sit(z), -9, 0, FLAT) }), wrists = [2, 12, -44], IN_ = { L: [2, -5, 100], R: [-2, 5, 100], arms: [-13, 19, -12] };
  /* Two turns about the body's own length, the body close to flat: tipped back off the lead's
     hands with the head over the lead, swinging round to come down feet first ahead. */
  const turns = [];
  for (let i = 0; i <= 8; i++) { const u = i / 8, s = 2.3 + u * 1.15;
    turns.push(held(s, 202 + 34 * (1 - (2 * u - 1) ** 2), [-14 + 20 * u], 180 + 720 * u, i < 8 ? 'Turning free above the lead, the arms in, the body close to flat' : 'Two turns done, opening for the catch',
      { ...IN_, tip: [58 + 20 * Math.sin(Math.PI * u), 180 * u] })); }
  const land = { L: P(80, 10, 48, 0, POINTED), R: ON(-3, -4, 0, FLAT) };
  CARRIED.twistLiftFollow = { name: 'Twist lift, the follow', duration: DUR, keys: clocked([
    held(0, 90, [-46], 180, 'Gliding backwards in front of the lead', { skate: 'L', ...ice(90), arms: wrists }),
    held(0.8, 76, [-46], 180, 'Down together, deep in both knees', { skate: 'L', ...ice(76), lean: 8, arms: wrists }),
    held(1.25, 75, [-45], 180, 'The right toe reaching back for the tap', { skate: 'L', L: ON(-13, 7, 0, FLAT), R: P(34, -9, 7, 0, POINTED), lean: 9, arms: wrists }),
    held(1.55, 97, [-42], 180, 'The tap, and up', { L: P(-2, 7, 6, 0, POINTED), R: P(14, -8, 6, 0, POINTED), arms: wrists }),
    held(1.8, 142, [-34], 180, 'Driven up by the lead\'s hands, the legs swinging up in front', { L: [22, -8, 88], R: [46, 8, 80], arms: [0, 20, -36], tip: [8, 0] }),
    held(2.1, 188, [-20], 180, 'Leaving the lead\'s hands, tipping back', { L: [8, -6, 93], R: [14, 6, 92], arms: [-8, 20, -24], tip: [38, 0] }),
    ...turns,
    held(3.72, 180, [14], 900, 'Caught at the waist, face to face', { L: [-4, -7, 93], R: [2, 7, 93], arms: [22, 18, 6], tip: [38, 180] }),
    held(4.05, 126, [38], 900, 'Coming down in front of the lead', { L: [-26, -12, 76], R: P(4, -5, 34, 0, POINTED), arms: [16, 28, 2], tip: [4, 180] }),
    held(4.3, 95, [48], 900, 'Down on the right back outside edge', { skate: 'R', edge: 'O', L: P(34, 12, 28, 0, POINTED), R: P(-1, -4, 0, 1), arms: [14, 34, -2], way: 180 }),
    held(4.7, 80, [58], 900, 'The knee taking the landing', { skate: 'R', edge: 'O', L: P(62, 10, 32, 0, POINTED), R: ON(-11, -4, 0, FLAT), lean: 10, torso: 51, arms: [14, 40, -6], way: 180 }),
    held(DUR, 91, [104], 896, 'Running out, the free leg behind', { skate: 'R', edge: 'O', ...land, lean: 10, torso: 51, arms: [46, 6, 0], way: 180 }),
  ], DUR) };
  const T = s => s / DUR, waist = side => ({ u: 0.12, side, up: 0 });
  PAIRS.twistLift = { name: 'Double twist lift', lead: 'twistLiftLead', follow: 'twistLiftFollow', rides: 'track', duration: DUR, tall: true, free: [T(2.12), T(3.68)],
    holds: [{ lead: 'LH', on: waist(-13), from: 0, to: T(2.12), ease: 0.03 }, { lead: 'RH', on: waist(13), from: 0, to: T(2.12), ease: 0.03 },
      { lead: 'LH', on: waist(13), from: T(3.68), to: T(4.35), ease: 0.06 }, { lead: 'RH', on: waist(-13), from: T(3.68), to: T(4.35), ease: 0.06 },
      { lead: 'LH', follow: 'RH', from: T(5.4), to: 1, ease: 0.07 }],
    note: 'thrown from the waist, two turns free above the lead, caught at the waist and set down on the right back outside edge' };
  leadHands(PAIRS.twistLift);
}
/* THE THROWS. The follow is the guide's own double jump from the edge before its take-off,
   sent higher and much further; the lead holds the waist to the last, then turns to face the
   landing with the arms wide. The Salchow goes off the left back inside edge, the loop off the
   right back outside. */
const throwOf = (id, jump, t0From, name, takeoff) => {
  const src = MOVES[jump], from = src.keys.findIndex(k => k.t > t0From), t0 = src.keys[from].t, up = src.keys.findIndex(k => !k.skate);
  const landAt = src.keys.findIndex((k, i) => i > up && k.skate), tl = src.keys[landAt].t;
  const S = k => (k.t <= tl ? k.t - t0 : tl - t0 + (k.t - tl) * 0.8) * src.duration;
  const DUR = S(src.keys[src.keys.length - 1]), take = S(src.keys[up - 1]), land = S(src.keys[landAt]), HOLD = [2, 30, -34], WIDE = [40, 8, 4];
  const lead = senderKeys(({ g, turn, slip }) => [
    reach({ ...g(0, 90, 10), ph: 'Both gliding backwards, the lead\'s hands at the follow\'s waist' }, HOLD),
    reach({ ...g(take * 0.55, 72, 24, { torso: 45 }), ph: 'Down together, deep in the knees' }, HOLD),
    reach({ ...g(take * 0.8, 74, 22, { torso: 46 }), ph: 'The follow\'s free leg swinging through' }, HOLD),
    reach({ ...g(take - 0.1, 86, 10), ph: 'Standing up into it' }, HOLD),
    reach(slip(take + 0.02, 93, false, 'Sending the follow up and past'), [2, 40, -4]),
    reach({ ...turn(take + 0.14, 0, 94), ph: 'Sending the follow up and past' }, [6, 48, 10]),
    reach(turn(take + 0.34, 1, 94), [16, 44, 12]),
    reach(turn(take + 0.56, 2, 96), [28, 32, 8]),
    reach(turn(take + 0.8, 3, 95), [38, 16, 6]),
    reach(slip(take + 1.1, 95, true, 'Left behind, facing the landing'), WIDE),
    reach({ ...g(take + 1.1004, 95, 0, { yaw: 360, fwd: true }), ph: 'Left behind, facing the landing' }, WIDE),
    reach({ ...g(land + 0.5, 92, 4, { yaw: 360, fwd: true }), ph: 'Following on, the arms wide' }, WIDE),
    { ...reach({ ...g(DUR, 92, 8, { yaw: 360, fwd: true, torso: 51 }), L: ON(2, 0, 0, FLAT), ph: 'Following on one foot, the free leg behind' }, [42, 10, 6]), R: P(-46, 10, 22) },
  ], {});
  MOVES[`${id}Lead`] = { name: `${name}, the lead`, duration: DUR, radius: 200, note: 'backwards on two feet, a throw from the waist, a turn to face the landing',
    path: [{ kind: 'line', len: 190, span: take }, { kind: 'line', len: 170, span: DUR - take }], keys: clocked(lead, DUR) };
  const rise = [0, 12, 44, 26];
  const gone = s => s <= take ? -46 + 26 * smooth((s - take * 0.6) / (take * 0.4)) : s <= land ? -20 + 260 * (s - take) / (land - take) : 240 + 130 * (1 - (1 - (s - land) / (DUR - land)) ** 2);
  const deep = Math.min(...src.keys.slice(landAt).map(k => k.hipZ));
  CARRIED[`${id}Follow`] = { name: `${name}, the follow`, duration: DUR, keys: clocked(src.keys.slice(from).map((k, i) => {
    const c = copyKey(k), s = S(k), n = from + i, dz = rise[n - (up - 1)] ?? 0;
    delete c.t; delete c.arm; c.hipZ += dz; for (const j of ['sh', 'L', 'R', 'LH', 'RH']) if (c[j]) c[j].z += dz;
    /* From that high the landing knee goes deeper than a jump's own. */
    if (n >= landAt && k.hipZ === deep) { c.hipZ -= 7; c.sh.z -= 8; c.LH.z -= 6; c.RH.z -= 6; c.sh.t -= 4; c.R.t -= 5; }
    for (const h of ['LH', 'RH']) c[h] = PH(c[h].t, c[h].n, c[h].z);
    return { ...c, s, off: { t: gone(s), n: 34 * smooth((s - take * 0.7) / (take * 0.3)) } };
  }), DUR) };
  const T = s => s / DUR;
  PAIRS[id] = { name, short: name.replace('Throw double ', ''), lead: `${id}Lead`, follow: `${id}Follow`, rides: 'track', duration: DUR, wide: true, free: [T(take), T(land)],
    holds: [{ lead: 'LH', on: { u: 0.12, side: -13 }, from: 0, to: T(take * 0.86), ease: 0.05 }, { lead: 'RH', on: { u: 0.12, side: 13 }, from: 0, to: T(take + 0.02), ease: 0.03 }],
    note: `thrown off the ${takeoff}, two turns, and the follow lands alone on the right back outside edge` };
  leadHands(PAIRS[id]);
};
throwOf('throwJump', 'doubleSalchow', 0.3, 'Throw double Salchow', 'left back inside edge');
throwOf('throwLoop', 'doubleLoop', 0.1, 'Throw double loop', 'right back outside edge');

/* THE STRAIGHT LINE LIFT, ice dance: the lead low and wide, side on to the travel, the
   follow laid across the thighs, held at the back and the hip. Nothing goes overhead. */
{
  const DUR = 8;
  const g = (s, hipZ, wide, ph, arms) => reach({ s, hipZ, hipYaw: -90, shYaw: -90, sh: P(0, wide > 30 ? -6 : 0, hipZ + 52), skate: 'L', edge: null, dir: 'F',
    L: ON(wide, 0, 0, FLAT), R: ON(-wide, 0, 0, FLAT, 'B'), ph }, arms);
  const HOLD = [8, 34, -28];
  MOVES.danceLiftLead = { name: 'Straight line lift, the lead', duration: DUR, radius: 200, turnout: { out: 92, why: 'the lead rides with each foot turned out along the travel, as in a spread eagle' }, frames: 360,
    note: 'both feet turned out in line, deep in the knees, the follow across the thighs',
    path: [{ kind: 'line', len: 520, span: DUR }], keys: clocked([
      g(0, 90, 22, 'Side on to the travel, the feet turned out in one line', HOLD),
      g(1.0, 80, 29, 'Sinking, the feet sliding apart', HOLD),
      g(1.9, 68, 35, 'Low and wide, the thighs a shelf', HOLD),
      g(4.2, 68, 35, 'Holding the line, the follow off the ice', HOLD),
      g(5.8, 68, 35, 'Still low as the follow comes up', HOLD),
      g(6.8, 80, 29, 'Rising together', HOLD),
      g(DUR, 90, 24, 'Up, the follow back on the ice', HOLD)], DUR) };
  const down = z => ({ L: ON(sit(z), -7, 0, FLAT), R: ON(sit(z), 7, 0, FLAT), skate: 'L', dir: 'F', way: 180 }), LONG = { L: [2, -6, 103], R: [5, 6, 103] };
  const lie = (s, z, n, deg, ph, x) => held(s, z, [0, n], 0, ph, { dir: 'F', tip: [deg, 180], arms: [4, 18, -20], ...x });
  CARRIED.danceLiftFollow = { name: 'Straight line lift, the follow', duration: DUR, keys: clocked([
    held(0, 91, [0, 44], 0, 'Gliding forwards in front of the lead', { ...down(91), arms: [6, 20, -30], armR: [30, 0, -8] }),
    held(1.0, 84, [0, 40], 0, 'The knees bending, the weight going back to the lead', { ...down(84), arms: [6, 20, -30], armR: [30, 0, -8] }),
    lie(1.6, 87, 33, 26, 'Off the ice, the legs swinging up', { L: [34, -7, 74], R: [38, 7, 72], armR: [26, 8, 10] }),
    lie(2.4, 89, 27, 80, 'Laid across the lead\'s thighs, held at the back and the hip', { ...LONG, armR: [6, 6, 57] }),
    lie(3.7, 88, 27, 86, 'Long from the hand to the toes', { ...LONG, armR: [6, 2, 59] }),
    lie(4.4, 88, 27, 86, 'The change of pose: one knee drawn up', { L: [2, -6, 103], R: [16, 5, 52], armR: [14, 26, 48] }),
    lie(5.2, 89, 27, 82, 'Held', { L: [2, -6, 103], R: [18, 5, 50], armR: [16, 30, 44] }),
    lie(6.1, 89, 33, 24, 'Coming up, the feet reaching for the ice', { L: [30, -7, 78], R: [38, 7, 70], armR: [26, 8, 10] }),
    held(6.6, 88, [0, 39], 0, 'The left foot down', { ...down(88), R: P(14, 7, 6, 0, NEUTRAL), arms: [6, 20, -30], armR: [30, 0, -8] }),
    held(DUR, 92, [0, 44], 0, 'Gliding out together', { ...down(92), arms: [6, 20, -30], armR: [30, 0, -8] }),
  ], DUR) };
  PAIRS.danceLift = { name: 'Straight line lift', short: 'Straight line', lead: 'danceLiftLead', follow: 'danceLiftFollow', rides: 'track', duration: DUR,
    holds: [{ lead: 'RH', on: { u: 0.7, fwd: -8 }, from: 0, to: 1 }, { lead: 'LH', on: { u: 0.4, side: -12 }, from: 0, to: 1 }, { lead: 'LH', on: { u: -0.15, side: -4, fwd: -7 }, from: 2.4 / DUR, to: 5.2 / DUR, ease: 0.1 },
      { follow: 'LH', on: { u: 0.98, side: 14, up: 4 }, from: 2.1 / DUR, to: 5.6 / DUR, ease: 0.06 }],
    note: 'the lead low and wide in a straight line, the follow laid across the thighs, with one change of pose' };
  leadHands(PAIRS.danceLift);
}

/* THE ROTATIONAL LIFT, ice dance: the follow carried across the lead's chest, one arm round the
   neck, while the lead turns three times and more over the waltz eight's footwork, skated twice
   and quicker. Set beside youtube Ve7VUs0SQdk. */
{
  const core = sliceMove(MOVES.waltzEight, 9, 16), IN = 1.4, OUT = 1.8, D = 3.3, DUR = IN + 2 * D + OUT, T = s => s / DUR, CRADLE = [4, 34, -22];
  const two = z => ({ L: ON(sit(z), 3, 0, FLAT), R: ON(sit(z), 17, 0, FLAT) });
  const g = (s, hipZ, sh, yaw, ph, feet = two(hipZ)) => reach({ s, hipZ, hipYaw: yaw, shYaw: yaw, sh: P(sh, 0, hipZ + 52), skate: 'L', edge: 'O', dir: 'F', ...feet, ph }, CRADLE);
  const lap = n => core.keys.slice(n ? 1 : 0).map((k, i, all) => { const c = reach(copyKey(k), CRADLE); delete c.arm; delete c.t;
    for (const y of ['hipYaw', 'shYaw']) c[y] += 360 * (n + 1);
    /* Skated at twice the waltz eight's pace, the step's turned-out foot gets a little longer to come in. */
      return { ...c, s: IN + n * D + k.t * D - (c.L.yaw === -72 ? 0.05 : 0), ph: i < 5 ? 'Turning with the follow held across the chest' : 'Stepping back and round, still turning' }; });
  const keys = [
    g(0, 92, 0, 0, 'Gliding forwards side by side'), g(0.6, 84, 6, 0, 'The knees bending, an arm under the follow\'s back and one under the knees'),
    g(1.05, 90, 0, 0, 'Rising with the weight', { L: ON(sit(90), 3, 0, FLAT), R: ON(sit(90), 17, 0, FLAT) }),
    ...lap(0), ...lap(1),
    g(IN + 2 * D + 0.35, 92, 0, 720, 'Forwards again, both feet down'), g(IN + 2 * D + 0.85, 84, 6, 720, 'Setting the follow down alongside'), g(DUR, 92, 0, 720, 'Out side by side')];
  const line = (sweep, span) => ({ kind: 'arc', foot: 'L', edge: 'O', dir: 'F', sweep, span, radius: 120 });
  const lapPath = core.path.map(x => ({ ...x, radius: 120, span: x.span * D / core.duration }));
  MOVES.rotationalLiftLead = { name: 'Rotational lift, the lead', duration: DUR, radius: 200, frames: 900, note: 'a forward outside three, a step back and a step forwards, twice round',
    path: [line(34, IN), ...lapPath, ...lapPath.map(x => ({ ...x })), line(40, OUT)], keys: clocked(keys, DUR) };
  /* Carried on the back across the lead's front, the head at the lead's right shoulder. */
  const side = z => ({ L: ON(sit(z), -4, 0, FLAT), R: ON(sit(z), 12, 0, FLAT), skate: 'L', dir: 'F', way: 90 });
  const lap2 = (s, z, off, yaw, deg, ph, x) => held(s, z, off, yaw, ph, { dir: 'F', tip: [deg, 90], arms: [2, 24, -14], ...x });
  const CURL = { L: [30, -7, 72], R: [52, 7, 40] };
  CARRIED.rotationalLiftFollow = { name: 'Rotational lift, the follow', duration: DUR, keys: clocked([
    held(0, 91, [6, 46], 0, 'Gliding forwards at the lead\'s side', { ...side(91), arms: [8, 14, -34] }),
    held(0.6, 82, [12, 40], 0, 'The knees bending, an arm round the lead\'s neck', { ...side(82), arms: [8, 14, -34] }),
    lap2(1.0, 104, [24, 26], 46, 34, 'Swept off the feet, the legs swinging across', { L: [24, -8, 78], R: [34, 8, 72] }),
    lap2(1.4, 116, [30, 6], 90, 66, 'Carried across the lead\'s chest', CURL),
    lap2(IN + D, 117, [30, 4], 90, 74, 'Turning with the lead', { L: [8, -7, 93], R: [50, 7, 44] }),
    lap2(IN + 2 * D, 116, [30, 6], 90, 66, 'Still turning', CURL),
    lap2(IN + 2 * D + 0.45, 106, [24, 24], 48, 34, 'The legs coming down to the lead\'s side', { L: [22, -8, 80], R: [30, 8, 76] }),
    held(IN + 2 * D + 0.9, 84, [14, 40], 0, 'Down on both feet', { ...side(84), arms: [8, 14, -34] }),
    held(DUR, 91, [6, 48], 0, 'Out side by side', { ...side(91), arms: [8, 14, -34] }),
  ], DUR) };
  PAIRS.rotationalLift = { name: 'Rotational lift', short: 'Rotational', lead: 'rotationalLiftLead', follow: 'rotationalLiftFollow', rides: 'lead', even: 0.6, duration: DUR,
    holds: [{ lead: 'RH', on: { u: 0.66, fwd: -9 }, from: 0, to: 1 }, { lead: 'LH', on: { u: 0.1, side: -14 }, from: T(0.8), to: T(DUR - 1.2), ease: 0.05 },
      { lead: 'LH', on: { u: -0.55, fwd: 6 }, from: T(1.3), to: T(IN + 2 * D + 0.1), ease: 0.05 }, { follow: 'LH', on: { u: 1.0, side: 6, up: 5 }, from: T(0.8), to: T(DUR - 1.2), ease: 0.05 }],
    note: 'the follow carried across the chest while the lead turns three times' };
  leadHands(PAIRS.rotationalLift);
}

/* SIDE BY SIDE, NOT TOUCHING. Two copies of a drawn move, `apart` cm between them. */
const together = (id, name, move, apart, note, along = 0) => { const m = MOVES[move];
  PAIRS[id] = { name, lead: move, follow: move, apart: true, duration: m.duration,
    place: { lead: still, follow: { x: along, y: apart, deg: 0 } }, note }; };
together('oneFootTurns', 'One foot turns', 'lfoBracketCounter', 130, 'a bracket and a counter on the left foot, both partners starting the first turn together', 70);
together('danceHydroblade', 'Hydroblading', 'hydroblade', 170, 'both partners low on a deep back inside edge', 70);
together('danceSlide', 'Sliding', 'kneeSlide', 150, 'both partners sliding on the ice on their knees', 70);
together('danceTwizzle', 'Twizzling', 'lfoDoubleTwizzle', 130, 'both partners in a double twizzle at the same time', 70);
/* A CAPTION NAMES THE EDGE ITS KEY IS ON — 23/12/2026. Moves built by putting another edge under a
   drawn step (the outside mohawks and the choctaws from the inside mohawk, and the sequences from
   them) kept the first one's words, so 80 captions named the wrong edge and the choctaws were called
   mohawks. The key knows its edge, so the words are read off it. */
{
  const EDGE = { O: 'outside', I: 'inside' }, FOOT = { L: 'left', R: 'right' };
  for (const M of Object.values(MOVES)) {
    let was = null;
    M.keys = M.keys.map(k => {
      if (!k.skate || !k.edge || !k.ph) return k;
      const way = k.dir === 'F' ? 'forward' : 'back';
      const right = (foot, way2, edge) => (!foot || foot === FOOT[k.skate]) && way2.slice(0, 4) === way.slice(0, 4) && edge === EDGE[k.edge];
      const all = [...k.ph.matchAll(/(?:(left|right) )?(forward|back)(?:ward)? (outside|inside) edge/g)];
      let ph = k.ph;
      if (all.length && !all.some(m => right(m[1], m[2], m[3])))
        ph = ph.replace(/(?:(left|right) )?(forward|back)(ward)? (outside|inside) edge/, (x, foot) => `${foot ? FOOT[k.skate] + ' ' : ''}${way} ${EDGE[k.edge]} edge`);
      ph = ph.replace(/(forward|back|backwards) on the (outside|inside) edge/, (x, d) => `${d} on the ${EDGE[k.edge]} edge`);
      if (was && was !== k.edge) ph = ph.replace(/^The mohawk:/, 'The choctaw:');
      was = k.edge;
      return ph === k.ph ? k : { ...k, ph };
    });
  }
}
