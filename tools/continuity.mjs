/* Nothing drawn may jump. The thirteenth checker, 30/08/2026.

   WHY IT EXISTS. Martyn, watching the waltz jump: "the top-down view sees the free
   boot rotate a couple of times towards the end of the animation without visible
   reason." That was true, it was a real fault, and NOTHING IN THE REPOSITORY COULD
   HAVE FOUND IT. Every checker here asserts a property of one frame — is the blade
   on the ice, is the shin inside the boot, does the lobe curve the right way — and
   a glyph that is correct in every frame and wrong between them passes all of them.

   The rig interpolates smoothly. `poseAt` smoothsteps between keyframes, so every
   quantity the renderer draws is a continuous function of the clock, and anything
   that jumps between adjacent frames is one of three things:

     - a degenerate projection: a direction taken from a 3D vector that is pointing
       at the camera, so its projected heading is noise. This is the repository's
       most-repeated bug — the end-on boot roll collapse, the side-on 2x2 going
       singular, and now the top-down heading.
     - a branch change: the renderer switching between the side-on and end-on boot
       glyph, or a foot landing and its direction changing rule. Legitimate, and
       reported rather than failed, because it is a design question how visible a
       switch should be.
     - a pose fault: the authored keyframes asking for a motion nothing physical
       could make.

   The first and third are bugs. This file finds all three and says which.

   WHAT IT ASSERTS, on every frame of every move in all three views:

   1  A DRAWN GLYPH'S ORIENTATION MOVES SMOOTHLY, within a view and within a branch.
   2  A DRAWN GLYPH'S POSITION MOVES SMOOTHLY.
   3  THE BOOT'S OWN 3D DIRECTION MOVES SMOOTHLY, except across a landing or a
      takeoff, where bootDir changes rule by construction — along the tracing for a
      PLANTED foot, off the shin for a free one — and a step in the drawn direction
      is expected. That one is bounded separately and more loosely. The rule changes
      at a pick going in and coming out for exactly the same reason it changes at a
      landing, so the test is "is this foot on the ice", not "is it on a blade": ask
      the narrow question and a pick reads as a landing that never happened, and the
      real change of rule beside it goes unbounded.

   WHAT IT REPORTS RATHER THAN FAILING:

   - branch flips per move and view, because a boot that genuinely turns end-on has
     to switch glyph somewhere and the question is how often, not whether.
   - a NEAR-TIE is now between two of THREE glyphs. Since 30/08/2026 the choice is
     made by which of the boot's three orthonormal axes points most at the camera,
     so a tie means the boot is at an oblique angle where no single flat glyph is
     wholly honest. That is a property of drawing a solid with three orthogonal
     views, not a fault, and it is why this reports rather than fails.
   - frames spent in a DEGENERATE ZONE: the top-down heading taken from a boot
     direction with almost no horizontal part, and the profile branch chosen on a
     near-tie between what is in the view plane and what points at the camera. Those
     are the frames where the picture is least trustworthy, and until 30/08/2026
     nobody knew how many there were.

   The bounds are set from the data with room, not tuned to pass. Before the waltz
   jump's free leg was fixed the top-down heading moved 155 degrees between two
   adjacent frames; the loosest bound here is 30.

   Mutation counts: corner 15 (Session 36: every turning step moved onto the new blade's
   own line, one per move with a step: the four spins, the waltz jump, Axel and double Axel
   from crossovers, the Salchow and flip from a mohawk and their doubles, and the Lutz and
   its double with two each, the step forward and the mohawk); uncentre 6. It fires in spin.mjs too, which reads the segment's own
   radius and holds the blade's lateral offset within CENTRED_CM of it — 98 cm adrift
   on the mutated segment — so the same mis-author is caught from two directions.

       node tools/continuity.mjs
       node tools/continuity.mjs --verbose
       node tools/continuity.mjs --break=uncentre
*/
import { MOVES } from '../src/lib/moves.js';
import { THIGH, SHIN, anterior, twoBone, kneeFace, bootDir, ankleOf, buildPath, poseAt, onIceOf,
         pinRuns, pinnedAt, PIN_AGREE, stepAt, profilePoseAt } from '../src/lib/rig-math.js';

const unit = v => { const l = Math.hypot(...v) || 1; return v.map(c => c / l); };
const cross = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
import { rigFor, findAll } from './_dom.mjs';

const VERBOSE = process.argv.includes('--verbose');
const BREAK = (/--break=(\w+)/.exec(process.argv.join(' ')) || [])[1];

/* A broken copy rather than an edit in place, twofoot.mjs's shape and for its reason:
   the assertions must run against the same objects the renderer would get. `uncentre`
   moves the radius of one segment that claims a position — the one kind of step the
   ramp does not smooth, because a held segment holds its radius. */
const brkMove = m => {
  /* `corner`: every turning step moved one segment later, onto the new blade's own line
     where nothing changes hands (out of the step forward that is the LFO edge into the
     three turn): the corner of a skid, or of a blade turning on the spot. One segment
     EARLIER bites on nothing, and rightly: in crossovers every segment starts with a
     change of blade. */
  if (BREAK === 'corner') return { ...m, path: m.path.map((g, i, P) => {
    const { step, ...h } = g;
    return i > 0 && P[i - 1].step ? { ...h, step: P[i - 1].step } : h; }) };
  if (BREAK !== 'uncentre') return m;
  /* ONE held segment, not all of them. Moving every held radius together leaves them
     agreeing with each other and the free neighbours ramping to the new value, so
     nothing steps and the break is a no-op — which is what the first draft of it did.
     A mutation has to make two ADJACENT held segments disagree. */
  let done = false;
  return { ...m, path: m.path.map(g => {
    if (done || !(g.position || g.windup)) return g;
    done = true;
    /* The move's own widest radius, which is the realistic mis-author: the entrance's
       number typed onto a position segment. Tripling the held radius was the second
       draft and it only reached 2.97 cm against a bound of 5 — a mutation has to be
       the size of the fault, and the fault was a spin's exit. */
    return { ...g, radius: Math.max(...m.path.map(h => h.radius ?? m.radius)) };
  }) };
};

/* Degrees of orientation change allowed between adjacent frames. The body turns
   half a revolution in about a tenth of the waltz jump's clock, which is 6 degrees
   a frame, so a glyph carried through that turn moves fast legitimately. */
const SPIN = 30;
/* Same, across a landing or takeoff, where bootDir changes rule. */
const SPIN_LANDING = 95;
/* Fraction of the view a glyph may travel between adjacent frames. */
const SLIDE = 0.06;
/* The body's own motion, between adjacent frames. Set from the data with room, the way
   every bound in this file is: the worst the guide now holds is 3.29 cm and 1.01°, and
   the staircase these replaced reached 10.46 cm and 8.51°. */
const LURCH = 5;              // cm, change in the skater's speed across the ice
const WRENCH = 2;             // degrees, change in the turn taken per frame
let bodyChecked = 0, worstLurch = 0, worstWrench = 0, steps = 0;
/* Below these, a projection is not carrying a direction — it is carrying noise. */
const FLAT_HORIZ = 0.15;      // top view: horizontal part of the boot direction
const TIE = 0.08;             // profile: |in-plane − toward-camera|

const dAng = (a, b) => Math.abs(((a - b + 540) % 360) - 180);
const num = (s, re) => { const m = re.exec(s || ''); return m ? m.slice(1).map(Number) : null; };

let bad = 0, checked = 0;
const fail = m => { bad++; console.error(`  x ${m}`); };
const flips = [], zones = [], seams = [];

for (const [key, m] of Object.entries(MOVES)) {
  const path = buildPath(BREAK ? brkMove(m) : m);

  /* ── the three views, read off the markup the renderer actually produced ── */
  for (const view of MOVES[key].views ?? ['top', 'side', 'rear']) {
    const { rig, byView } = rigFor(key, [view]);
    const svg = byView[view];
    const prev = {};
    let flipCount = 0, tieFrames = 0, flatFrames = 0, prevSkate;

    for (let i = 0; i < rig.frames; i++) {
      rig.seek(i);
      const pose = view === 'top' ? poseAt(m, i / (rig.frames - 1)) : profilePoseAt(m, i / (rig.frames - 1));
      for (const g of findAll(svg, n => n.attrs['data-boot'])) {
        const foot = g.attrs['data-foot'];
        const t = g.attrs.transform || '';
        let orient = null, branch = 'top', pos = null;

        if (view === 'top') {
          const r = num(t, /rotate\(([-\d.]+)\)/);
          const p = num(t, /translate\(([-\d.]+) ([-\d.]+)\)/);
          orient = r ? r[0] : null; pos = p;
          const h = Number(g.attrs['data-horiz']);
          if (h < FLAT_HORIZ) flatFrames++;
        } else {
          const p = num(t, /translate\(([-\d.]+) ([-\d.]+)\)/);
          pos = p;
          /* End-on carries data-roll; side-on carries a 2x2. Which one is drawn is
             the branch, and reading it off the markup means this cannot disagree
             with the renderer about which was chosen. */
          /* Three glyphs, three markers. End-on carries data-roll, the plan view
             carries data-plan, and the profile carries neither — all three put a
             2x2 or a rotate on the child, so orientation is comparable across
             them, but WHICH was drawn has to be read rather than inferred, or a
             switch between two of them looks like a glyph spinning. */
          const kid = g.children[0];
          const end = g.children.find(c => c.attrs['data-roll'] !== undefined);
          if (end) { branch = 'end'; orient = Number(end.attrs['data-roll']); }
          else if (kid && kid.attrs['data-plan'] !== undefined) {
            branch = `plan-${kid.attrs['data-plan']}`;
            const mx = num(kid.attrs.transform, /matrix\(([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+)/);
            if (mx) orient = Math.atan2(mx[1], mx[0]) * 180 / Math.PI;
          } else {
            const mx = num(kid?.attrs?.transform, /matrix\(([-\d.]+) ([-\d.]+) ([-\d.]+) ([-\d.]+)/);
            if (mx) { branch = 'side'; orient = Math.atan2(mx[1], mx[0]) * 180 / Math.PI; }
          }
          /* How close the glyph choice was to a tie, recomputed from the model so it
             is not read back out of the thing being judged. Since 30/08/2026 the
             choice is three-way — the boot's three axes are orthonormal, so their
             camera components square to one and the glyph is the view down
             whichever is largest. A tie is two of them within TIE of each other. */
          const q = pose[foot], down = onIceOf(pose, foot) != null;
          const kn = twoBone({ t: 0, n: 0, z: pose.hipZ }, q, THIGH, SHIN, kneeFace(pose, foot));
          const bd = bootDir(pose, foot, kn, q);
          const ank = ankleOf(pose, foot, bd, [kn.t - q.t, kn.n - q.n, kn.z - q.z]);
          const toA = [ank.t - q.t, ank.n - q.n, ank.z - q.z];
          const f3 = unit(bd);
          const dp = toA[0]*f3[0] + toA[1]*f3[1] + toA[2]*f3[2];
          const u3 = unit([toA[0]-dp*f3[0], toA[1]-dp*f3[1], toA[2]-dp*f3[2]]);
          const lat = unit(cross(f3, u3));
          const cam = v => view === 'side' ? v[1] : -v[0];
          const a = [Math.abs(cam(f3)), Math.abs(cam(u3)), Math.abs(cam(lat))].sort((x, y) => y - x);
          if (a[0] - a[1] < TIE) tieFrames++;
        }

        const k = `${view}:${foot}`, p = prev[k];
        /* A PICK IS NOT A LANDING HERE ANY MORE — 04/10/2026, Session 29. The foot reaching
           for it blends onto the picked rule over PICK_REACH (rig-math.js), so the rule
           change at a pick is held to the ordinary bound. A blade still gets 95. */
        const pickSeam = p && (p.on === 'pick' || onIceOf(pose, foot) === 'pick');
        const landing = p && p.down !== (onIceOf(pose, foot) != null) && !pickSeam;
        if (p && orient !== null && p.orient !== null) {
          checked++;
          const d = dAng(orient, p.orient);
          if (p.branch !== branch) flipCount++;
          else if (d > (landing ? SPIN_LANDING : SPIN))
            fail(`${key} ${view} ${foot}: the glyph turns ${d.toFixed(0)}° between frames ` +
              `${i - 1} and ${i}${landing ? ' (across a landing)' : ''} — nothing drawn may jump`);
        }
        if (p && pos && p.pos) {
          const box = num(svg.attrs.viewBox, /0 0 ([\d.]+) ([\d.]+)/) || [400, 400];
          /* Of 430 units side-on and from behind, which every card was until 23/12/2026. A card
             is now as wide as its move, and a share of that would call the same slide at the
             same scale bigger in a narrow card. */
          const travel = Math.hypot(pos[0] - p.pos[0], pos[1] - p.pos[1]) / (view === 'top' ? Math.max(...box) : 430);
          /* THE HANDOVER SEAM, REPORTED RATHER THAN FAILED — 20/09/2026. It was the
             rig's root moving: every drawn point was `p + (q - sk)` and changing which
             foot `sk` is moved the whole skater by the distance between the two blades,
             3.0% of the top view against a local rate of 0.3%. buildPath holds and
             displaces the offset now, and what is left is smaller and is a different
             thing: at a handover the two boots EXCHANGE ROLES, the one pinned to the
             tracing becoming free and the free one pinned, so their drawn positions step
             by the little the pose moves them. Around 1% of the view, and it cannot be
             removed by any amount of rooting.

             Reported and not failed, and keyed on the ANCHOR rather than on `skate`,
             which since this morning places nothing. Both ends of a handover are anchor
             changes and both are reported; only the arrival displaces the path, because
             the offset a departing blade leaves behind is the one that is held. */
          const anchor = pose.skate && onIceOf(pose, pose.skate) ? pose.skate : null;
          if (anchor !== prevSkate) {
            const was = seams.find(x => x.key === key && x.view === view && x.i === i);
            if (was) was.travel = Math.max(was.travel, travel);
            else seams.push({ key, view, i, travel, from: prevSkate || 'none', to: anchor || 'none' });
          }
          if (travel > SLIDE)
            fail(`${key} ${view} ${foot}: the glyph slides ${(travel * 100).toFixed(0)}% of the ` +
              `view between frames ${i - 1} and ${i}`);
        }
        prev[k] = { orient, pos, branch, down: onIceOf(pose, foot) != null, on: onIceOf(pose, foot) };
      }
      prevSkate = pose.skate && onIceOf(pose, pose.skate) ? pose.skate : null;
    }
    if (flipCount) flips.push(`${key} ${view}: ${flipCount}`);
    if (tieFrames || flatFrames)
      zones.push(`${key} ${view}: ${tieFrames || flatFrames} frames ${view === 'top' ? 'with almost no horizontal heading' : 'on a near-tie between two of the three glyphs'}`);
  }

  /* ── 3: the boot's own direction, in 3D, before any view touches it ── */
  for (const w of ['L', 'R']) {
    let p = null;
    for (let i = 0; i < path.length; i++) {
      const pose = poseAt(m, i / (path.length - 1));
      const q = pose[w], down = onIceOf(pose, w) != null;
      const kn = twoBone({ t: 0, n: 0, z: pose.hipZ }, q, THIGH, SHIN, kneeFace(pose, w));
      const bd = bootDir(pose, w, kn, q);
      if (p) {
        const a = Math.acos(Math.max(-1, Math.min(1, bd[0] * p.bd[0] + bd[1] * p.bd[1] + bd[2] * p.bd[2]))) * 180 / Math.PI;
        const rule = p.down !== down && p.on !== 'pick' && onIceOf(pose, w) !== 'pick';
        if (a > (rule ? SPIN_LANDING : SPIN))
          fail(`${key} ${w}: the boot's 3D direction turns ${a.toFixed(0)}° between frames ` +
            `${i - 1} and ${i}${rule ? ' (bootDir changes rule at a landing)' : ''}`);
      }
      p = { bd, down, on: onIceOf(pose, w) };
    }
  }

  /* ── 4: THE BODY'S OWN MOTION, which nothing here had ever looked at ────
     Sections 1 to 3 assert that what is DRAWN does not jump. This asserts that the
     thing it is drawn from does not: the skater's speed across the ice and their rate
     of turn, frame to frame. Both are derived from the path and neither is a glyph.

     WHY IT EXISTS. buildPath gave every segment one constant radius and at(rate, seg)
     one constant revolutions-per-second, and chained segments tangent-continuously —
     so position and heading were continuous and nothing else was. The body hangs off
     the curve and reads the derivatives the curve has not got. Fifteen moves have a
     single path segment and were perfectly smooth; all six with more than one had
     their worst step AT A BOUNDARY.

     PRE-FIX COUNTS, boot.mjs's pattern, because reproducing the staircase means taking
     the ramp out of buildPath and that is a second copy of the model. Worst change in
     the hip's speed between two frames: changeFootSpin 10.46 cm, combinationSpin 9.43,
     camelSpin 6.84, uprightSpin 6.14, sitSpin 1.79, waltz 0.59, and 0.00 for each of
     the other fifteen. Worst change in turn per frame: 5.39° to 8.91° against medians
     of 5.95° to 10.89° — at every spin's exit the rotation rate roughly HALVED between
     two adjacent frames.

     WHAT A BREAK CAN AND CANNOT REACH, said plainly. A rate staircase is smoothed by
     the ramp whatever the numbers, so the rate half of this can only catch the ramp
     being removed or broken — worth having, and not a mutation. A RADIUS staircase
     between two HELD segments is not smoothed, deliberately: a segment claiming a
     position holds its radius because that is what centred means. So --break=uncentre
     moves the radius of one, which is a fault someone could really author, and it
     fires here and in spin.mjs both. */
  const hip = path.map(p => {
    const T = { x: Math.cos(p.th), y: Math.sin(p.th) }, N = { x: -Math.sin(p.th), y: Math.cos(p.th) };
    return { x: p.x - T.x * (p.ot || 0) - N.x * (p.on || 0), y: p.y - T.y * (p.ot || 0) - N.y * (p.on || 0) };
  });
  const speed = [], turn = [];
  /* A TURNING STEP — 06/10/2026, Session 36, rig-math.js. Where a path segment sets off at
     an angle the frame the body is written in turns under it at one instant and the body
     does not, so the turn the body takes is the path's less the step. That is an
     exemption, so it is held from the other side as well: the frame may turn only in the
     frame pair where the tracing changes blade (the anchor changes from one blade on the
     ice to the other), because a step is one line ending and the next starting, and a
     corner in one blade's own line is a blade turning on the spot. */
  const mv = BREAK ? brkMove(m) : m;
  const anchorOf = i => { const po = poseAt(mv, i / (path.length - 1));
    return po.skate && onIceOf(po, po.skate) ? po.skate : null; };
  for (let i = 1; i < path.length; i++) {
    speed.push(Math.hypot(hip[i].x - hip[i-1].x, hip[i].y - hip[i-1].y));
    const df = stepAt(mv, i / (path.length - 1)) - stepAt(mv, (i - 1) / (path.length - 1));
    if (df) {
      steps++;
      const a = anchorOf(i - 1), b = anchorOf(i);
      if (!a || !b || a === b)
        fail(`${key}: the path steps ${df}° between frames ${i - 1} and ${i} and the tracing does not ` +
          `change blade there (${a || 'none'} to ${b || 'none'}) — only a new blade can start a new line`);
    }
    turn.push(Math.abs(path[i].th - path[i-1].th + df * Math.PI / 180) * 180 / Math.PI);
  }
  for (let i = 1; i < speed.length; i++) {
    bodyChecked += 2;
    const ds = Math.abs(speed[i] - speed[i-1]), dt = Math.abs(turn[i] - turn[i-1]);
    if (ds > LURCH)
      fail(`${key}: the skater's speed changes by ${ds.toFixed(2)} cm between frames ${i} and ${i+1} ` +
        `— the body reads the path's derivatives, and a step in them is a lurch nothing could skate`);
    if (dt > WRENCH)
      fail(`${key}: the rate of turn changes by ${dt.toFixed(2)}° between frames ${i} and ${i+1}`);
    worstLurch = Math.max(worstLurch, ds);
    worstWrench = Math.max(worstWrench, dt);
  }
}

/* ── 5: A PICK DOES NOT MOVE ON THE ICE ─────────────────────────────────
   04/10/2026, Session 29, docs/spec-anchor.md part C. The strictest assertion in the
   file, and its expectation does not come from the pin: it is that a toe pick in the
   ice stays where it went in, which is true of a pick whether or not anything in the
   model says so. So it runs on EVERY pair of adjacent frames where a foot is on its
   pick in both, pinned or not, and measures the foot's position in the world (the
   path's hip plus the foot's track-frame offset) and in the top view as drawn.

   Before the pin a pick could only be a held position, and held hip-relative through
   real travel it swept backwards 168 cm over toePick's arc: this assertion is the one
   that would have said so. Also held here: the authored t, n of a run's later keys
   agree with the pin within PIN_AGREE.

   Mutation counts, 04/10/2026:
       --break=unpin   the pin taken off every key; the pick slides with the hip ..... 125
       --break=late    the pin's world point taken a frame late; it jumps ............ 2 */
const STILL = 0.01;          // cm, world; and the same in the top view's own units
let pinFrames = 0, pinKeys = 0;
const brkPin = m => {
  if (BREAK === 'unpin')
    return { ...m, keys: m.keys.map(k => Object.fromEntries(Object.entries(k).map(([f, v]) =>
      [f, v && typeof v === 'object' && v.pin ? (({ pin, ...rest }) => rest)(v) : v]))) };
  if (BREAK === 'late') {
    const i = m.keys.findIndex(k => ['L', 'R'].some(w => k[w] && k[w].pin));
    if (i < 0) return m;
    const k = m.keys[i], w = ['L', 'R'].find(x => k[x] && k[x].pin);
    const { pin, ...held } = k[w];
    const later = { ...k, t: k.t + 1 / ((m.frames ?? 320) - 1) };
    return { ...m, keys: [...m.keys.slice(0, i), { ...k, [w]: held }, later, ...m.keys.slice(i + 1)] };
  }
  return m;
};
for (const key of Object.keys(MOVES)) {
  const orig = MOVES[key];
  if (!orig.keys.some(k => ['L', 'R'].some(w => k[w] && k[w].onIce === 'pick'))) continue;
  const m = brkPin(orig);
  MOVES[key] = m;                                     // the renderer reads MOVES by name
  try {
    const path = buildPath(m);
    const world = (pose, w, i) => {
      const p = path[i], q = pose[w];
      const T = [Math.cos(p.th), Math.sin(p.th)], N = [-Math.sin(p.th), Math.cos(p.th)];
      const hx = p.x - T[0] * (p.ot || 0) - N[0] * (p.on || 0), hy = p.y - T[1] * (p.ot || 0) - N[1] * (p.on || 0);
      return [hx + T[0] * q.t + N[0] * q.n, hy + T[1] * q.t + N[1] * q.n];
    };
    const { rig, byView } = rigFor(key, ['top']);
    if (!byView.top) { MOVES[key] = orig; continue; }   // a move drawn without a top view (viewsOf)
    const prevW = {}, prevD = {};
    for (let i = 0; i < path.length; i++) {
      const pose = poseAt(m, i / (path.length - 1));
      rig.seek(i);
      const drawn = Object.fromEntries(findAll(byView.top, n => n.attrs['data-boot'])
        .map(g => [g.attrs['data-foot'], num(g.attrs.transform, /translate\(([-\d.]+) ([-\d.]+)\)/)]));
      for (const w of ['L', 'R']) {
        /* A DRAGGING TOE (20/12/2026, rig-math.js lpP, `drag`) slides with the skater by
           definition; only a pick that bears into the ice has to stay put. */
        if (onIceOf(pose, w) !== 'pick' || pose[w].drag) { delete prevW[w]; delete prevD[w]; continue; }
        const at = world(pose, w, i), d = drawn[w];
        if (prevW[w]) {
          pinFrames++;
          const moved = Math.hypot(at[0] - prevW[w][0], at[1] - prevW[w][1]);
          if (moved > STILL)
            fail(`${key} ${w}: the pick moves ${moved.toFixed(2)} cm on the ice between frames ${i - 1} and ${i} ` +
              `— a toe pick stays where it went in${pose[w].pin ? '' : ' (this foot is not pinned)'}`);
          if (d && prevD[w] && Math.hypot(d[0] - prevD[w][0], d[1] - prevD[w][1]) > STILL)
            fail(`${key} ${w}: the pick is drawn moving in the top view between frames ${i - 1} and ${i}`);
        }
        prevW[w] = at; prevD[w] = d;
      }
    }
    for (const r of pinRuns(m)) {
      const k = m.keys[r.keys[1]], at = pinnedAt(r, r.to), q = k[r.foot];
      pinKeys++;
      const off = Math.hypot(at.t - q.t, at.n - q.n);
      if (off > PIN_AGREE)
        fail(`${key} ${r.foot} t=${k.t}: authored at (${q.t}, ${q.n}) but pinned at ` +
          `(${at.t.toFixed(1)}, ${at.n.toFixed(1)}), ${off.toFixed(1)} cm apart against ${PIN_AGREE}`);
    }
  } finally { MOVES[key] = orig; }
}

console.log(`\n${checked} adjacent-frame comparisons across ${Object.keys(MOVES).length} moves, three views`);
console.log(`  ${bodyChecked} on the body's own motion: worst speed change ${worstLurch.toFixed(2)} cm ` +
  `(bound ${LURCH}), worst change of turn ${worstWrench.toFixed(2)}° (bound ${WRENCH}), ` +
  `${steps} turning step${steps === 1 ? '' : 's'}, each where the tracing changes blade`);
if (flips.length) console.log(`  glyph switched between two of the three views: ${flips.join(', ')}`);
if (seams.length) {
  /* Every seam, not the worst per move: the waltz has two and they are different
     handovers — a takeoff and a landing — and reporting one of them would hide the
     other behind a max. */
  const shown = seams.filter(s => s.travel > 0.005).sort((a, b) => b.travel - a.travel);
  if (shown.length)
    console.log(`  the two boots exchange roles at a handover, and their drawn positions ` +
      `step: ${shown.map(s => `${s.key} ${s.view} ${s.from}->${s.to} ${(s.travel * 100).toFixed(1)}%`).join(', ')}`);
}
if (zones.length && VERBOSE) for (const z of zones) console.log(`  ${z}`);
else if (zones.length) console.log(`  ${zones.length} view-move pairs spend frames in a degenerate zone (--verbose to list)`);
console.log(`  ${pinFrames} adjacent frames with a foot on its pick, every one still on the ice; ${pinKeys} pinned run${pinKeys === 1 ? '' : 's'} agreeing with its authored end`);
console.log(bad
  ? `\n${bad} discontinuit${bad === 1 ? 'y' : 'ies'} — a glyph that jumps is a projection that has degenerated, or a pose nothing could skate`
  : 'nothing drawn jumps: every glyph turns and travels smoothly between frames,\nand the body they are drawn from neither lurches nor is wrenched round');
process.exit(bad ? 1 : 0);
