/* A TEAM KEEPS ITS SHAPE — 17/12/2026. Every synchro formation in src/lib/synchro.js, on
   every frame, the way the page draws it. Five claims:

     1  THE TEAM IS ALL THERE. Every frame has `team` skaters, between 8 and 16 (ISU
        Communication 2779 and the BIS criteria: teams of 12 to 16, 8 to 16 below junior),
        or exactly 2 for an ice dance couple, which also carries its own body and reach.
     2  EVERYONE IS ON THE ICE. Each skater stays inside the 60 x 30 m rink, corners
        rounded, with half a metre to the boards.
     3  NOBODY SKATES THROUGH ANYBODY. No two skaters' centres come closer than BODY.
        An intersection is the element where this nearly happens, on purpose.
     4  A HOLD IS WITHIN REACH. Two skaters joined by a hold are between REACH[0] and
        REACH[1] apart, centre to centre.
     5  NOTHING JUMPS. No skater moves more than 12 m/s between frames, faster than any
        skater travels in an element; a jump in the drawing is a fault in at(u).

   Broken on purpose before it was wired in (17/12/2026), on twoLineIntersection:
     the two lines not offset, so skaters meet head-on      claim 3   caught
     a hold joining a skater to one in the other line        claim 4   caught, 18 m
     the lines started 25 m out                              claim 2   caught

       node tools/synchro.mjs
       node tools/synchro.mjs --break=offset|hold|out
*/
import { FORMATIONS, RINK, BODY as TEAM_BODY, REACH as TEAM_REACH } from '../src/lib/synchro.js';

const BREAK = (/--break=(\w+)/.exec(process.argv.join(' ')) || [])[1];
const N = 600, MAXV = 12;

if (BREAK) {
  const F = FORMATIONS.twoLineIntersection, at = F.at;
  if (BREAK === 'offset') F.at = u => { const r = at(u); r.skaters = r.skaters.map((s, i) => ({ ...s, x: s.x + (i < 8 ? 0.4 : -0.4) })); return r; };
  if (BREAK === 'hold') F.at = u => { const r = at(u); return { ...r, holds: [...r.holds, [0, 8]] }; };
  if (BREAK === 'out') F.at = u => { const r = at(u); r.skaters = r.skaters.map(s => ({ ...s, y: s.y * 2.8 })); return r; };
}

const inRink = (x, y, m = 0.5) => {
  const hx = RINK.L / 2 - m, hy = RINK.W / 2 - m, r = RINK.R - m;
  if (Math.abs(x) > hx || Math.abs(y) > hy) return false;
  const cx = Math.abs(x) - (hx - r), cy = Math.abs(y) - (hy - r);
  return cx <= 0 || cy <= 0 || Math.hypot(cx, cy) <= r;
};

let bad = 0, frames = 0;
for (const [id, F] of Object.entries(FORMATIONS)) {
  const faults = new Map();
  const fault = (k, msg) => { if (!faults.has(k)) faults.set(k, msg); };
  let prev = null, closest = Infinity, far = 0;
  /* An ice dance couple (17/12/2026) is two skaters in a dance hold, closer than a synchro
     team's arm-length holds: its formation carries its own limits. */
  const BODY = F.body ?? TEAM_BODY, REACH = F.reach ?? TEAM_REACH;
  const teamOk = F.couple ? F.team === 2 : F.team >= 8 && F.team <= 16;
  for (let i = 0; i <= N; i++) {
    const u = i / N, { skaters, holds } = F.at(u);
    frames++;
    if (skaters.length !== F.team || !teamOk) fault('team', `${skaters.length} skaters, team says ${F.team}`);
    skaters.forEach((s, k) => { if (!inRink(s.x, s.y)) fault('rink', `skater ${k} off the ice at u=${u.toFixed(3)} (${s.x.toFixed(1)}, ${s.y.toFixed(1)})`); });
    for (let a = 0; a < skaters.length; a++) for (let b = a + 1; b < skaters.length; b++) {
      const d = Math.hypot(skaters[a].x - skaters[b].x, skaters[a].y - skaters[b].y);
      closest = Math.min(closest, d);
      if (d < BODY) fault('body', `skaters ${a} and ${b} ${d.toFixed(2)} m apart at u=${u.toFixed(3)}`);
    }
    for (const [a, b] of holds) {
      const d = Math.hypot(skaters[a].x - skaters[b].x, skaters[a].y - skaters[b].y);
      far = Math.max(far, d);
      if (d < REACH[0] || d > REACH[1]) fault('reach', `hold ${a}-${b} ${d.toFixed(2)} m at u=${u.toFixed(3)}`);
    }
    if (prev) skaters.forEach((s, k) => {
      const v = Math.hypot(s.x - prev[k].x, s.y - prev[k].y) / (F.dur / N);
      if (v > MAXV) fault('jump', `skater ${k} moves ${v.toFixed(1)} m/s at u=${u.toFixed(3)}`);
    });
    prev = skaters;
  }
  if (faults.size) { bad++; console.log(`  FAIL  ${id}`); for (const m of faults.values()) console.log(`        ${m}`); }
  else console.log(`  ${id.padEnd(24)} ${F.team} skaters, closest ${closest.toFixed(2)} m, longest hold ${far.toFixed(2)} m`);
}
console.log(`\n${Object.keys(FORMATIONS).length} formations, ${frames} frames: ${bad ? `${bad} failing` : 'everyone on the ice, nobody through anybody, every hold within reach'}`);
process.exit(bad ? 1 : 0);
