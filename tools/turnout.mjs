/* HOW FAR A BLADE ON THE ICE POINTS OFF THE WAY THE PELVIS FACES, and whether a
   hip can do it.

   `bootDir` gained a per-foot `yaw` on 19/09/2026 so that a planted blade could
   point somewhere other than along its own line — which is what a PUSH is, and
   what the guide could not draw. A free number in a pose file is the shape this
   repository keeps getting caught by: `pitch` had MAX_BLADE_PITCH, `point` had
   ANKLE_MAX, and until each of those was asserted the number was a description
   waiting to be believed. This is the third of them.

   WHAT IS MEASURED. The boot's heading minus the pelvis's, in plan — both are
   already angles in this model, so no vectors are needed and there is nothing to
   get backwards about a cross product. Which way round counts as OUTWARD comes
   from the foot: turning the left toe anticlockwise takes it away from the
   midline, and the right toe clockwise. So it mirrors for free, which is the
   property the whole guide is built on.

   THE ALLOWANCE IS ASYMMETRIC AND THE SCARCE DIRECTION IS INWARD — HIP_OUT 40,
   HIP_IN 20, both weight-bearing figures. See rig-math.js for where they come
   from and why the free-leg numbers would be the wrong ones.

   AND IT IS NOT A CONSTANT, BECAUSE THE KNEE ADDS TO IT WHEN BENT. A straight
   knee is locked by its own condyles; a bent one gives up to another 18 degrees
   out and 25 in. So the limit is read per foot from how bent that leg is, which is
   why a skater pliés to find turnout — and why, before this term was in, the model
   forbade a right-angled T-stop outright: two feet at forty each is eighty, and a
   T is ninety.

   BLADES ONLY, AND THIS IS A REAL LIMIT rather than tidiness. Reading the boot's
   heading against the pelvis is only hip rotation while the leg is somewhere near
   under the skater. Extend the leg behind and a toe pointing away from the body
   is hip EXTENSION with a pointed ankle, and the plan angle reads as a hundred and
   fifty degrees of rotation that nobody is doing — `toePick`'s pick did exactly
   that while its toe pointed away from the hip. The same failure shape as shin.mjs
   measuring lean against world up at eighty degrees of pitch. Since 04/10/2026 a
   pick's toe points back towards the skater and reads `yaw`, and picks are held per
   frame in their own section below; a free foot is not on the ice at all.

   AND YAW ON THE REFERENCE BLADE IS REFUSED. The reference blade is pinned to the
   path, and the path IS its tracing — so a reference blade turned off its own line
   is claiming to skid, and a skid leaves a scrape rather than a line. The guide has
   no mark for a scrape and lean.mjs would still be asserting that the blade leans
   over a biting edge it no longer has. That is a separate piece of work
   (docs/model.md, "A blade that is not travelling along itself"), and until it
   exists, saying so out loud beats drawing a tracing that is a lie.

   Broken on purpose, and the counts are from 19/09/2026 evening, with the two
   two-foot turns in. They moved: the file had ONE second blade that was not a pick
   and three skidding feet when these were first written, and it now has eleven and
   thirty-five, so a mutation aimed at either lands on an order of magnitude more.
   The asymmetry between the second-blade and reference-blade mutations is the pose
   data's shape and not a fault in either — every move has a reference blade.

     --break=in     30° of toe-in on every second blade ......... 12 (6 out, 6 in)
     --break=ref    12° of yaw on every reference blade ......... 67 (43 tracing,
                                                                  16 true, 8 in)
     --break=true   every skid straightened to 4° of yaw ........ 49 (35 true)
     --break=back   every skid turned to 176° — true, backwards . 64 (35 true)

   The last two are the same assertion read from its two ends, and 35 is every
   skidding foot in the file both times, which is the point: a blade 4° off its line
   and a blade 176° off it are the same blade running true.

       node tools/turnout.mjs
       node tools/turnout.mjs --break=in|ref|true|back
*/
import { MOVES } from '../src/lib/moves.js';
import { HIP_OUT, HIP_IN, SKID_MIN_YAW, KNEE_TWIST_OUT, THIGH, SHIN, anterior,
         twoBone, kneeFace, bootDir, ankleOf, turnoutAllowed, kneeFlex,
         runnersDown, dirOf, onIceOf, edgeOf, cuspAt, buildPath, poseAt } from '../src/lib/rig-math.js';
import { lobeSense } from '../src/lib/skating.js';

const BREAK = (/--break=(\w+)/.exec(process.argv.join(' ')) || [])[1];
const wrap = a => { while (a > 180) a -= 360; while (a <= -180) a += 360; return a; };

let bad = 0, feet = 0, turned = 0, worst = { out: 0 }, worstIn = { in: 0 };
const used = new Map();
console.log(`blade heading against the pelvis — a weight-bearing hip gives ${HIP_OUT}° out and ${HIP_IN}° in,\n` +
  `and a bent knee up to ${KNEE_TWIST_OUT}° more\n`);

for (const [key, m] of Object.entries(MOVES))
  for (const k of m.keys)
    /* Runners: a stop turns the foot further than a push does, and the hip is
       what has to do it either way. */
    for (const w of runnersDown(k)) {
      const q = k[w];
      let yaw = q.yaw || 0;
      if (BREAK === 'in' && w !== k.skate) yaw = w === 'L' ? -30 : 30;   // toes IN, past the 20
      if (BREAK === 'ref' && w === k.skate) yaw = 12;
      if (BREAK === 'true' && onIceOf(k, w) === 'skid') yaw = Math.sign(yaw) * 4;
      if (BREAK === 'back' && onIceOf(k, w) === 'skid') yaw = 176;      // true, backwards
      feet++;
      if (yaw) turned++;

      /* A SKID MUST BE TURNED, AND MUST SAY WHICH EDGE — the pick's assertion read
         back. blade.mjs holds a blade inside the rocker's pitch and a pick outside
         it, from both sides, because an exemption can only ever excuse a pose. A
         skid is exempt from lean.mjs, so this is what holds it to something: below
         SKID_MIN_YAW the blade is running along its own line like any other edge,
         and calling that a stop is a claim the geometry does not make.

         It does not separate a skid from a push, and is not trying to: a push is
         turned further than this and grips throughout. Whether a contact slips or
         holds is friction, which a rig of markers cannot see, which is exactly why
         the contact is declared. */
      if (onIceOf(k, w) === 'skid') {
        /* FROM BOTH ENDS, AND IT USED TO BE ONE — 19/09/2026 evening. The test was
           `|yaw| < SKID_MIN_YAW`, which reads the floor off nought only: a blade at
           176° passed it by a mile while running as true along its own line as one
           at 4°, backwards. No pose could reach that while the only skids in the
           file were three held stops at 40, 45 and 90 degrees, so the branch had
           never met the case. The two-foot turns are the first poses whose yaw
           SWEEPS, and they sweep toward 180.

           This repository's own rule, for the fourth time: an exemption can only
           excuse a pose, so assert from both sides. A skid is exempt from lean.mjs;
           what holds it is that it is turned across its line, and 180 is along the
           line as surely as nought is. */
        /* A move whose path is one blade's own slide out from the body (`camera`, the
           snowplough): the other blade slides out the other way, so it is read against the
           body's line, not against its partner's. */
        const w180 = Math.abs(wrap(yaw + (w === k.skate ? 0 : m.camera ?? 0))), off = Math.min(w180, 180 - w180);
        if (off < SKID_MIN_YAW) {
          bad++;
          console.log(`  TRUE    ${key.padEnd(13)} ${w} t=${k.t.toFixed(2)}  declared a skid and yawed ` +
            `${w180.toFixed(0)}°, which is ${off.toFixed(0)}° off running along its own line — ` +
            `below ${SKID_MIN_YAW}° from either nought or 180 it is an edge, not a stop`);
        }
        if (!edgeOf(k, w)) {
          bad++;
          console.log(`  EDGE    ${key.padEnd(13)} ${w} t=${k.t.toFixed(2)}  a skid rides an edge and this one ` +
            `names none — a T-stop is outside, and inside is the error coaches name`);
        }
      }

      /* A YAW ON THE REFERENCE BLADE IS A CLAIM THAT IT SKIDS, so it has to say so.
         The reference blade is pinned to the path and the path is its tracing:
         turned off its own line it is sliding, and the mark it leaves is a scrape
         rather than a clean curve. Since 19/09/2026 the tracing can draw one — but
         only when the pose declares the skid, because that is what tells the
         renderer to smear the mark instead of drawing a line that would be a lie. */
      /* Wrapped (20/12/2026): a blade turned a whole circle, as the turning knee slide's
         get-up is, runs along its line exactly as one turned nought does. */
      if (Math.abs(wrap(yaw)) > 1e-9 && w === k.skate && onIceOf(k, w) !== 'skid') {
        bad++;
        console.log(`  TRACING ${key.padEnd(13)} ${w} t=${k.t.toFixed(2)}  the reference blade is yawed ${yaw}° ` +
          `and not declared a skid —\n          so its tracing draws as a clean line along a path it is sliding across`);
        continue;
      }

      /* A KEY INSIDE A TWIZZLE (19/12/2026). A three's window has no keys in it; a twizzle
         is keyed through its turn, so the hips can follow the blade round, and the blade's
         heading there is cuspAt's, read off the pose, not the key's nought. */
      let kd = k;
      if (w === k.skate && cuspAt(m, k.t)?.twizzle) { kd = poseAt(m, k.t); yaw = kd[w].yaw || 0; }
      const heading = (dirOf(kd, w) === 'F' ? 0 : 180) + yaw;
      const turn = wrap(heading - k.hipYaw);
      const out = (w === 'L' ? 1 : -1) * turn;          // + = away from the midline
      if (out > worst.out) worst = { out, key, w, t: k.t };
      if (-out > worstIn.in) worstIn = { in: -out, key, w, t: k.t };

      /* How bent this knee is, and therefore how much the leg may turn. Read off
         the pose the way every other limit in this repository now is. */
      const fq = { ...q, yaw };
      const kk = { ...k, [w]: fq }, hip = { t: 0, n: 0, z: k.hipZ };
      const k0 = twoBone(hip, fq, THIGH, SHIN, kneeFace(kk, w));
      const bd = bootDir(kk, w, k0, fq);
      const an = ankleOf(kk, w, bd, [k0.t - fq.t, k0.n - fq.n, k0.z - fq.z]);
      const d = Math.hypot(an.t, an.n, an.z - k.hipZ);
      const allow = turnoutAllowed(d), flex = kneeFlex(d);

      /* A DECLARED TURNOUT — 18/12/2026, the spread eagle. See the section after this loop. */
      const decl = BREAK === 'decl' ? null : m.turnout;
      if (decl && out > allow.out) used.set(key, Math.max(used.get(key) || 0, out));
      if (out > (decl ? Math.max(allow.out, decl.out) : allow.out) + 1e-9) {
        bad++;
        console.log(`  OUT     ${key.padEnd(13)} ${w} t=${k.t.toFixed(2)}  ${out.toFixed(0)}° of turnout, and a leg ` +
          `bent ${flex.toFixed(0)}° gives ${allow.out.toFixed(0)}° —\n          bend the knee for more of it, or turn the pelvis`);
      } else if (-out > allow.in + 1e-9) {
        bad++;
        console.log(`  IN      ${key.padEnd(13)} ${w} t=${k.t.toFixed(2)}  ${(-out).toFixed(0)}° of toe-in, and a leg ` +
          `bent ${flex.toFixed(0)}° gives only ${allow.in.toFixed(0)}° —\n          turn the pelvis and widen the stance rather than twisting the foot off it`);
      }
    }

/* A FREE LEG'S TURNOUT — 18/12/2026. A free foot may name `turnout` (rig-math.js,
   freeTurnFace), which turns its knee and boot out at the hip. Nothing rests on the leg, so
   the bent-knee twist above does not apply; it is held to HIP_OUT, or to the move's declared
   trained turnout below, and a declaration it needs counts as used. Toe-in is not offered.

     --break=freeto  every free turnout doubled ......................... the layback's frames
*/
let freeFeet = 0;
for (const [key, m] of Object.entries(MOVES))
  for (const k of m.keys)
    for (const w of ['L', 'R']) {
      const q = k[w];
      if (!q || onIceOf(k, w) || !q.turnout) continue;
      freeFeet++;
      const to = BREAK === 'freeto' ? q.turnout * 2 : q.turnout;
      const decl = BREAK === 'decl' ? null : m.turnout;
      if (to < 0) { bad++; console.log(`  FREEIN  ${key.padEnd(13)} ${w} t=${k.t.toFixed(2)}  a free foot turned in ${-to}° — turnout is outward only`); continue; }
      if (decl && to > HIP_OUT) used.set(key, Math.max(used.get(key) || 0, to));
      const lim = decl ? Math.max(HIP_OUT, decl.out) : HIP_OUT;
      if (to > lim + 1e-9) {
        bad++;
        console.log(`  FREEOUT ${key.padEnd(13)} ${w} t=${k.t.toFixed(2)}  a free leg turned out ${to.toFixed(0)}°, and the hip gives ${lim}°` +
          (decl ? '' : ' without a declared trained turnout'));
      }
    }
console.log(`${freeFeet} free feet turned out at the hip\n`);

/* A TRAINED SKATER'S TURNOUT, DECLARED PER MOVE — 18/12/2026.

   HIP_OUT is an ordinary adult skater's hip, and it is right for nearly everything in the
   guide. The spread eagle is the exception that proves it: each foot turned out about
   ninety degrees, which coaches describe as needing open hips trained for it, and which no
   bent knee can reach from forty. Raising HIP_OUT for it would hand ninety degrees to every
   push and stop in the file, which is the fault the mohawk prototype made in October.

   So a move may declare `turnout: { out, why }`, and only that move gets the larger figure,
   OUTWARD only (toe-in is never excused). And it is held from both sides, as every exemption
   here is: the declaration must say why, must stay at or under TRAINED_OUT, and must be
   USED, a frame of the move past the ordinary allowance. A declaration nothing needs is a
   licence waiting for a pose to misuse it.

     --break=decl   the declarations ignored ...................... 6 (all spreadEagle)

       node tools/turnout.mjs --break=decl
*/
const TRAINED_OUT = 100;   // 95 until the outside Ina Bauer, whose turned hips put the back foot at 99
for (const [key, m] of Object.entries(MOVES)) {
  const d = m.turnout;
  if (!d) continue;
  if (!d.why || typeof d.out !== 'number' || d.out > TRAINED_OUT) {
    bad++;
    console.log(`  DECL    ${key.padEnd(13)} declares turnout ${d.out}° — it needs a reason and at most ${TRAINED_OUT}°`);
  }
  if (BREAK !== 'decl' && !used.has(key)) {
    bad++;
    console.log(`  UNUSED  ${key.padEnd(13)} declares a trained skater's turnout and no frame needs it — take it off`);
  }
}
if (used.size) console.log(`declared: ${[...used].map(([k, o]) => `${k} ${o.toFixed(0)}°`).join(', ')}\n`);

/* THE CUSP OF A ONE-FOOT TURN — 03/10/2026, Session 26.

   Everything above reads keyframes, and inside a one-foot turn nothing is keyed:
   cuspAt turns the reference blade through half a circle between two keys that both
   say yaw 0. So the turn is held here frame by frame, and from both sides, because
   it is an exemption from the TRACING rule above. A reference blade turned off the
   circle is allowed exactly where it is gripping, which means:

   ON THE LINE. The blade points along the tracing it is cutting, read off the drawn
   path by finite difference and not off cuspAt, to within ALONG degrees. Take the
   cusp out of the tracing and every frame of the turn fails this; that is the
   mutation. ALONG was 3 until the brackets and the mirrors put seventeen turns through it;
   at 4 it is a statement about the polyline the page draws, and the claim that the
   blade grips is held at 0.5° by the check on the ice further down. A cusp has no tangent at its point, so a frame whose two neighbours lie
   either side of the apex is skipped and counted: the chord between them crosses
   the point of the "3" and reads 3.7° off on the threeTurn, which is the chord and
   not the blade.

   THE HIP CAN MAKE IT, the same allowance as every keyed blade above.

   AND THE WINDOW IS WHERE THE TURN IS. Outside every window the reference blade's
   yaw is nought on every frame, so a yaw that leaks out of a turn, or a key placed
   inside one, fails too.

     --break=cusp   the tracing drawn without the cusp ......... 264 (all ALONG)

       node tools/turnout.mjs --break=cusp
*/
const ALONG = 4, SKID_ONSET = 0.15;
let cuspFrames = 0, still = 0, unresolved = 0, worstAlong = 0, onset = 0;
for (const [key, m] of Object.entries(MOVES)) {
  /* EVERY MOVE, NOT ONLY THOSE WITH A TURN — 05/10/2026, Session 35. The leak half of this
     holds anywhere a reference blade grips, and reading it only where a turn was found 70
     frames a side of the backward crossovers' outgoing blade turned up to 20° across its
     own line while it still carried the weight, until the spins' crossover entrance brought
     a three turn into the same move. The ALONG half still needs a cusp. */
  const turns = m.path.some(g => g.turn);
  if (!turns && !m.keys.some(k => k.L?.yaw || k.R?.yaw)) continue;
  const path = buildPath(m), n = path.length;
  if (BREAK === 'cusp') {
    /* The same move with every turn segment stripped of its turn: the tracing is the
       plain circle, and the poses are read from the real move as before. */
    const flat = buildPath({ ...m, path: m.path.map(({ turn, ...g }) => g) });
    flat.forEach((p, i) => { path[i].x = p.x; path[i].y = p.y; });
  }
  for (let i = 1; i < n - 1; i++) {
    const t = i / (n - 1), pose = poseAt(m, t), w = pose.skate;
    if (!w || onIceOf(pose, w) !== 'blade') continue;
    /* Wrapped (20/12/2026): a whole circle, the turning knee slide's get-up, is along the line. */
    const yaw = wrap(pose[w].yaw || 0), cu = cuspAt(m, t);
    if (!cu) {
      /* A BLADE BEGINNING TO SKID — 18/10/2026, the mohawk's gliding foot. A skid is
         declared on a key, and the state is held from that key on, so the frames before it
         have the blade still gripping while its yaw already rises toward the skid's: that is
         the skid starting, not a leak. Allowed only where the next key declares this foot a
         skid and is at most SKID_ONSET seconds away; any other yaw on a gripping reference
         blade still fails. */
      const nk = m.keys.find(k => k.t > t + 1e-9);
      if (yaw && nk && onIceOf(nk, w) === 'skid' && (nk.t - t) * m.duration <= SKID_ONSET + 1e-9) { onset++; continue; }
      if (yaw) {
        bad++;
        console.log(`  LEAK    ${key.padEnd(13)} ${w} frame ${i}  the reference blade is yawed ` +
          `${yaw.toFixed(1)}° outside any turn — only a cusp may turn a gripping blade`);
      }
      continue;
    }
    cuspFrames++;
    const p = path[i], a = path[i - 1], b = path[i + 1];
    const dx = b.x - a.x, dy = b.y - a.y;
    const side = j => (cuspAt(m, j / (n - 1))?.u ?? (j < i ? 0 : 1)) < 0.5;
    /* Two frames either side, since 19/12/2026: the chord from the frame next to the point
       still spans the point's bend, and a turn joined into a longer run is sampled where its
       own page never was (a counter read 4-5° there). The check on the ice below holds the
       grip at every step regardless. */
    if (side(i - 2) !== side(i + 2)) { still++; continue; }
    /* WHERE THE POLYLINE CANNOT RESOLVE A TANGENT — added with the brackets. Near the
       apex the tracing bends tens of degrees between one frame and the next, and the
       chord across two frames is then not the tangent at the middle one. Where the
       chord in and the chord out disagree by more than three times the bound, the frame is
       counted as unresolved and left to the check on the ice below, which does not
       sample at frames. Without the cusp the chords agree, so --break=cusp still
       fails every frame. */
    const ang = (u, v) => Math.atan2(v.y - u.y, v.x - u.x) / (Math.PI / 180);
    const bend = Math.abs(wrap(ang(p, b) - ang(a, p)));
    if (bend > 3 * ALONG) { unresolved++; continue; }
    const heading = (dirOf(pose, w) === 'F' ? 0 : 180) + yaw;
    const boot = p.th / (Math.PI / 180) - heading;           // + yaw = clockwise on the page
    const line = Math.atan2(dy, dx) / (Math.PI / 180);
    const off = Math.abs(wrap(boot - line)), along = Math.min(off, 180 - off);
    worstAlong = Math.max(worstAlong, along);
    if (along > ALONG) {
      bad++;
      console.log(`  ALONG   ${key.padEnd(13)} ${w} frame ${i}  the blade is ${along.toFixed(1)}° off the ` +
        `line it is cutting, inside a ${cu.u.toFixed(2)} of the way through a turn — a gripping blade runs along its tracing`);
    }
    const turn = wrap(heading - pose.hipYaw), out = (w === 'L' ? 1 : -1) * turn;
    const kn = twoBone({ t: 0, n: 0, z: pose.hipZ }, pose[w], THIGH, SHIN, kneeFace(pose, w));
    const bd = bootDir(pose, w, kn, pose[w]);
    const an = ankleOf(pose, w, bd, [kn.t - pose[w].t, kn.n - pose[w].n, kn.z - pose[w].z]);
    const allow = turnoutAllowed(Math.hypot(an.t, an.n, an.z - pose.hipZ));
    if (out > allow.out + 1e-9 || -out > allow.in + 1e-9) {
      bad++;
      console.log(`  CUSP    ${key.padEnd(13)} ${w} frame ${i}  ${out.toFixed(0)}° off the pelvis inside the turn, ` +
        `allowed ${allow.out.toFixed(0)}° out and ${allow.in.toFixed(0)}° in — the hips have to come round with the blade`);
    }
  }
}

console.log(`\n${feet} blades on the ice across ${Object.keys(MOVES).length} moves, ${turned} of them turned off the tracing`);
/* ON THE ICE, NOT AT FRAMES. The same claim read straight off the construction: every
   turn segment re-integrated at 4000 steps in ground coordinates, the circle turning
   under it, and the contact's motion held to the blade's line within ICE degrees
   wherever it is moving. This is what found the rotating frame missing from the
   first table: the frames could not tell 5° of construction error from 5° of
   sampling, and this can. */
const ICE = 0.5;
let iceChecked = 0, worstIce = 0;
for (const [key, m] of Object.entries(MOVES)) {
  const spans = m.path.map(g => g.span ?? 1 / m.path.length), sum = spans.reduce((x, y) => x + y, 0);
  let c = 0;
  m.path.forEach((g, gi) => {
    const t0 = c / sum; c += spans[gi]; const t1 = c / sum;
    if (!g.turn) return;
    const R = g.radius ?? m.radius, kap = lobeSense(g.foot, g.edge, g.dir) / R;
    const at = u => {
      const cu = cuspAt(m, t0 + (t1 - t0) * u), sArc = cu.L * u, th = kap * sArc;
      const C = [Math.sin(th) / kap, (1 - Math.cos(th)) / kap];
      const T = [Math.cos(th), Math.sin(th)], Lf = [-Math.sin(th), Math.cos(th)];
      return { x: C[0] + cu.dt * T[0] - cu.dn * Lf[0], y: C[1] + cu.dt * T[1] - cu.dn * Lf[1],
               head: th / (Math.PI / 180) + cu.psi };
    };
    const N = 4000;
    for (let i = 1; i < N; i++) {
      const u0 = at((i - 1) / N), u1 = at((i + 1) / N), q = at(i / N);
      const dx = u1.x - u0.x, dy = u1.y - u0.y;
      if (Math.hypot(dx, dy) < 1e-4) continue;
      const off = Math.abs(wrap(Math.atan2(dy, dx) / (Math.PI / 180) - q.head)), along = Math.min(off, 180 - off);
      iceChecked++; worstIce = Math.max(worstIce, along);
      if (along > ICE) {
        bad++;
        console.log(`  ICE     ${key.padEnd(13)} ${(i / N).toFixed(3)} of the way through the turn, the contact moves ` +
          `${along.toFixed(2)}° off the blade's line on the ice — the construction does not grip`);
        break;
      }
    }
  });
}

/* A PICK IS TURNED BY THE HIP TOO — 04/10/2026, Session 29. This file left picks out
   because the picked toe pointed away from the hip, so its plan heading against the
   pelvis read as a hundred and fifty degrees of rotation nobody was doing. The toe now
   points back towards the skater, roughly the way the pelvis faces, and a picking foot
   goes in slightly turned out and pivots on the pick as the body comes round. So the
   same allowance applies, read per frame (a pinned pick's position is not interpolated)
   off the boot direction bootDir actually builds, and from the outward side as well:
   a pick that comes in turned IN is the fault, and one turned out past the hip is too.

     --break=pickin  every pick turned 70° in ...................... 16 runs, one per move

   Seventy and not less: a bent knee gives a picking leg up to 45° of toe-in, so the
   mutation has to be the size of a real fault, and 45 or 60 passed. */
let pickFrames = 0, pickWorstOut = -Infinity, pickWorstIn = -Infinity;
for (const [key, m] of Object.entries(MOVES)) {
  if (!m.keys.some(k => onIceOf(k, 'L') === 'pick' || onIceOf(k, 'R') === 'pick')) continue;
  const N = buildPath(m).length;
  let run = null;
  const flush = () => { if (run) { bad++; console.log(`  PICK    ${key.padEnd(13)} ${run.w} ${run.n} frames from f=${run.from.toFixed(3)}: ` +
    `${run.worst.toFixed(0)}° ${run.dir}, and the hip gives ${run.allow.toFixed(0)}°`); run = null; } };
  for (let i = 0; i < N; i++) {
    const k = poseAt(m, i / (N - 1));
    for (const w of ['L', 'R']) {
      if (onIceOf(k, w) !== 'pick') continue;
      pickFrames++;
      const q = BREAK === 'pickin' ? { ...k[w], yaw: (k[w].yaw || 0) + (w === 'L' ? -70 : 70) } : k[w];
      const kk = { ...k, [w]: q }, hip = { t: 0, n: 0, z: k.hipZ };
      const k0 = twoBone(hip, q, THIGH, SHIN, kneeFace(kk, w));
      const bd = bootDir(kk, w, k0, q);
      const an = ankleOf(kk, w, bd, [k0.t - q.t, k0.n - q.n, k0.z - q.z]);
      const allow = turnoutAllowed(Math.hypot(an.t, an.n, an.z - k.hipZ));
      const out = (w === 'L' ? 1 : -1) * wrap(Math.atan2(-bd[1], bd[0]) / (Math.PI / 180) - k.hipYaw);
      pickWorstOut = Math.max(pickWorstOut, out); pickWorstIn = Math.max(pickWorstIn, -out);
      const over = out > allow.out ? { dir: 'out', v: out, a: allow.out } : -out > allow.in ? { dir: 'in', v: -out, a: allow.in } : null;
      if (over) { run ??= { w, from: i / (N - 1), n: 0, worst: 0, dir: over.dir, allow: over.a }; run.n++; run.worst = Math.max(run.worst, over.v); }
      else flush();
    }
  }
  flush();
}
console.log(`${pickFrames} frames on a pick, turned between ${(-pickWorstIn).toFixed(0)}° and ${pickWorstOut.toFixed(0)}° out against the pelvis`);

console.log(`${cuspFrames} frames inside one-foot turns: ${still} either side of the apex, where a cusp has no tangent, and ` +
  `${unresolved} where the drawn tracing bends too fast to read one; worst blade off its own tracing ${worstAlong.toFixed(1)}° (bound ${ALONG})`);
console.log(`${iceChecked} steps of the same turns on the ice, worst ${worstIce.toFixed(3)}° (bound ${ICE})`);
console.log(`furthest out ${worst.out.toFixed(0)}°${worst.key ? ` (${worst.key} ${worst.w})` : ''}, ` +
  `furthest in ${worstIn.in.toFixed(0)}°${worstIn.key ? ` (${worstIn.key} ${worstIn.w})` : ''}`);
console.log(bad
  ? `\n${bad} foot${bad === 1 ? '' : ' positions'} the hip cannot make, or a turned blade off its line`
  : 'every blade on the ice points somewhere its hip can put it, every skid is turned across its own line,\nand every foot turned off the tracing says which contact it is making');
process.exit(bad ? 1 : 0);
