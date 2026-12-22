/* THE ANKLE OF EVERY BOOT THAT IS NOT BEARING WEIGHT, AS DRAWN, IN EVERY FRAME.
 *
 * A skating boot holds the ankle close to square. Its toe can point away from the shin by
 * about ANKLE_MAX, and the shin can come forward over the toe by ANKLE_FORWARD, and that is
 * all. So for a free foot, a foot on its way to or from the ice and a foot on its pick, the
 * angle between the shin and the boot is measured and held between the two.
 *
 * MEASURED AS THE RENDERER DRAWS IT: the shin from the drawn knee to the drawn ankle, up
 * inside the boot (ankleOf), against the boot's own direction (bootDir). Until 22/12/2026
 * this file did two other things, and between them they missed a leg coming out of the back
 * of its boot on most of the guide's free legs, until Martyn saw it:
 *
 *   - it held a free boot within 60 degrees of level. That was a stand-in for a pointe, and
 *     it is false both ways: a boot may hang steeply on a leg that hangs, and a boot near
 *     level may have the leg coming out of its heel.
 *   - it measured the picked foot's ankle against a shin solved to the blade's contact, which
 *     is 15 to 20 cm from the one drawn. It read 20 to 30 degrees of point on toe jumps whose
 *     drawn ankles are bent the other way.
 *
 * PER FRAME, not per keyframe: the rig interpolates, and the worst frame of a movement is
 * almost never one it was authored at. Feet going to or from a kneel are measured like any
 * other; a dragging toe's point travels along the boot (rig-math.js poseFree) and is skipped
 * while it is off the ice.
 *
 * ANKLE_MAX is Martyn's, who skates. ANKLE_FORWARD is shin.mjs's. Checked against a coach: the
 * pictures in public lessons agree (a teapot, camel, sit and back spin, toe loop, spiral,
 * landing and back outside death spiral, 22/12/2026); nobody has been asked for the numbers.
 *
 * Broken on purpose: point, an ankle angle written onto a picked foot; loose, the drawn shin
 * swapped for the one solved to the contact, which is the fault this file missed; standing,
 * the hips of every picked pose raised 30 cm.
 *
 *     node tools/freefoot.mjs [--break=point|loose|standing]
 */
import { MOVES } from '../src/lib/moves.js';
import { THIGH, SHIN, D2R, ANKLE_MAX, ANKLE_FORWARD, twoBone, kneeFace, bootDir, ankleOf, buildPath, poseAt,
         onIceOf } from '../src/lib/rig-math.js';

const BREAK = (/--break=(\w+)/.exec(process.argv.join(' ')) || [])[1];
const JITTER = 1;                                    // degree: bootDir settles by halves, and lands on a chord
const HIP = z => ({ t: 0, n: 0, z });

/* Degrees the toe points away from square to the shin; negative is the shin over the toe. */
const ankleAt = (pose, w) => {
  const q = pose[w], hip = HIP(pose.hipZ), face = kneeFace(pose, w);
  const k0 = twoBone(hip, q, THIGH, SHIN, face), bd = bootDir(pose, w, k0, q);
  const an = BREAK === 'loose' ? q : ankleOf(pose, w, bd, [k0.t - q.t, k0.n - q.n, k0.z - q.z]);
  const k = twoBone(hip, an, THIGH, SHIN, face);
  const s = [an.t - k.t, an.n - k.n, an.z - k.z], sl = Math.hypot(...s) || 1;
  return Math.asin(Math.max(-1, Math.min(1, (bd[0]*s[0] + bd[1]*s[1] + bd[2]*s[2]) / sl))) / D2R;
};

console.log(`the ankle as drawn, every boot off the ice or on its pick, every frame: ` +
            `${ANKLE_FORWARD}° of shin over the toe to ${ANKLE_MAX}° of point\n`);
let bad = 0, frames = 0, picks = 0, lo = 0, hi = 0;
for (const [key, m] of Object.entries(MOVES)) {
  const N = buildPath(m).length;
  for (const w of ['L', 'R']) {
    /* A run of bad frames is reported once, at its worst. */
    let run = null;
    const flush = () => {
      if (run) { bad++; console.log(`  ANKLE ${key.padEnd(16)} ${w}  ${run.a.toFixed(1).padStart(6)}° at f=${run.at.toFixed(3)}` +
        `   (${run.n} frame${run.n === 1 ? '' : 's'} from f=${run.from.toFixed(3)} to f=${run.to.toFixed(3)})` +
        (run.a > 0 ? '  the leg comes out of the back of the boot' : '  the shin is folded over the toe')); }
      run = null;
    };
    for (let i = 0; i < N; i++) {
      const f = i / (N - 1), p = poseAt(m, f), on = onIceOf(p, w);
      if (!p[w] || (on && on !== 'pick') || (on === 'pick' && p[w].drag)) { flush(); continue; }
      const a = ankleAt(BREAK === 'standing' && on === 'pick' ? { ...p, hipZ: p.hipZ + 30 } : p, w);
      frames++; if (on) picks++;
      lo = Math.min(lo, a); hi = Math.max(hi, a);
      if (a > ANKLE_MAX + JITTER || a < -ANKLE_FORWARD - JITTER) {
        if (!run) run = { a, at: f, from: f, to: f, n: 0 };
        if (Math.abs(a) > Math.abs(run.a)) { run.a = a; run.at = f; }
        run.to = f; run.n++;
      } else flush();
    }
    flush();
  }
}

/* 2. Every authored point is inside what the boot allows. Read off the KEYFRAMES,
      not the interpolated poses: an out-of-range number is an authoring mistake and
      interpolation between two legal keys can never make one. */
let outOfRange = 0, authored = 0;
for (const [key, m] of Object.entries(MOVES))
  for (const k of m.keys)
    for (const w of ['L', 'R']) {
      /* --break=point writes an ankle angle onto a picked foot, which is the
         mistake the assertion exists to catch: a number that is carried,
         interpolated and never read. */
      const q = BREAK === 'point' && onIceOf(k, w) === 'pick' ? { ...k[w], point: 12 } : k[w];
      if (!q || q.point === undefined) continue;
      /* And nobody writes one on a picked foot. A planted boot takes its
            direction from the travel direction, so an ankle angle authored here is
            carried, interpolated and then ignored — a number in the file that
            changes nothing, which is the shape of every silent failure in this
            repository. Cheaper to forbid than to explain. */
      if (onIceOf(k, w) === 'pick') {
        outOfRange++;
        console.log(`  IGNORED ${key.padEnd(12)} ${w} t=${k.t.toFixed(2)}  point ${q.point}° on a picked foot — a planted boot takes its direction from the tracing, so this is never read`);
        continue;
      }
      authored++;
      if (q.point < 0 || q.point > ANKLE_MAX) {
        outOfRange++;
        console.log(`  BEYOND ${key.padEnd(13)} ${w} t=${k.t.toFixed(2)}  point ${q.point}° — the boot allows ${ANKLE_MAX}°, and bootDir would clamp it silently`);
      }
    }

console.log(`\n${frames} boots measured, ${picks} of them on a pick, from ${lo.toFixed(1)}° to ${hi.toFixed(1)}°; ${authored} authored ankle angles`);
console.log(bad ? `${bad} stretch${bad === 1 ? '' : 'es'} of frames ask the boot for an ankle it has not got`
                : 'every shin goes into the top of its boot, in every frame');
if (outOfRange) console.log(`${outOfRange} authored ankle angle${outOfRange === 1 ? '' : 's'} the model would not read as written`);
process.exit(bad || outOfRange ? 1 : 0);
