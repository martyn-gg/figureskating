/* SYNCHRO: A TEAM ON THE RINK — 17/12/2026, Martyn: the watcher's guide to synchro,
   one page per element family, drawn from above with each skater a mark.

   WHY MARKS AND NOT BODIES. A synchro element is a shape moving on the ice: a line
   pivoting, two lines passing through each other, a wheel's spokes turning. At rink
   scale sixteen inked figures are a few pixels each and the shape is lost, so each
   skater is a dot with a tick for the way they face, and a hold is a line between two
   dots. The body rig still draws the moves, twizzles and spins, one skater at a time,
   on the pages those link to.

   THE FRAME. The pattern dances' frame: x along the long axis, -30 to 30; y across,
   -15 to 15; metres. Drawn sideways, as a television camera on the judges' side sees
   it, with +y towards the camera at the bottom of the picture.

   A FORMATION is { name, note, dur (seconds), team (number of skaters), at(u) } where
   u runs 0 to 1 over the element and at(u) returns
     { skaters: [{ x, y, face, group }], holds: [[i, j], ...], phase }
   `face` is the way the skater's chest points, in radians, 0 = +x. `group` is which
   line, spoke or side the skater belongs to, drawn as filled or hollow. tools/synchro.mjs
   holds every formation to the rink, to a body's width between skaters and to an arm's
   reach across a hold.

   Sources: ISU Communication 2779 (Well Balanced Program Content 2026/27), 2787
   (Difficulty Groups of Elements 2026/27) and the element definitions in the U.S.
   Figure Skating 2026-27 Rulebook, rule 9130, which follow the ISU's. */

export const RINK = { L: 60, W: 30, R: 8.5 };
export const BODY = 0.6;          /* closest two skaters' centres may come, metres */
export const REACH = [1.0, 1.9];  /* centre to centre across a hand hold */

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, s) => a + (b - a) * s;
const ease = s => { s = clamp(s, 0, 1); return s * s * (3 - 2 * s); };

/* A LINE of n skaters along a direction, centred on (cx, cy), `gap` apart. */
const lineOf = (n, gap, cx, cy, ang, off = 0) => Array.from({ length: n }, (_, k) => {
  const d = (k - (n - 1) / 2) * gap + off;
  return { x: cx + d * Math.cos(ang), y: cy + d * Math.sin(ang) };
});
const chain = (from, n) => Array.from({ length: n - 1 }, (_, k) => [from + k, from + k + 1]);

/* TWO-LINE INTERSECTION. "Two lines are skating toward each other and the axis of
   intersection from different/opposite sides of the ice surface in a mirror image
   pattern" (rule 9130 E 4). Two lines of eight, parallel to the long axis, come from
   the two long sides, backwards, and pass through each other on the long axis, each
   skater through the gap between two of the other line's. Three phases (9130 E):
   the approach, holding hands; the point of intersection, where the holds let go and
   every skater turns a backward 360 that begins before the lines meet, carries on as
   they pass and ends after (2787: a pi rotation "must begin to rotate before Skaters
   begin to intersect", "continue to rotate as the Skaters intersect"); and the exit,
   the lines joined again and moving apart. The 360 is pi level 1 for a two-line
   intersection (2787). */
function twoLine(u) {
  const N = 8, GAP = 1.6, Y0 = 9;
  const y = Y0 * (1 - 2 * u);              /* line A: +Y0 to -Y0; B mirrors it */
  const PI_R = 2.6;                         /* the turn runs while |y| < PI_R */
  const turn = s => ease((PI_R - s) / (2 * PI_R)) * TAU;
  const skaters = [];
  /* Line A starts on the +y side and travels towards -y backwards, so it faces +y, the
     way it came; B is its mirror image. */
  for (const p of lineOf(N, GAP, 0, y, 0, -GAP / 4))
    skaters.push({ ...p, face: Math.PI / 2 - turn(y), group: 0 });
  for (const p of lineOf(N, GAP, 0, -y, 0, GAP / 4))
    skaters.push({ ...p, face: -Math.PI / 2 + turn(y), group: 1 });
  const held = Math.abs(y) > PI_R;
  const holds = held ? [...chain(0, N), ...chain(N, N)] : [];
  const phase = y > PI_R ? 'Approach' : y > -PI_R ? 'Point of intersection' : 'Exit';
  return { skaters, holds, phase };
}

export const FORMATIONS = {
  twoLineIntersection: {
    name: 'Two-line intersection',
    note: 'two lines of eight pass through each other on the long axis, each skater turning a backward 360 as they cross',
    dur: 9, team: 16, at: twoLine,
  },
};

/* THE PICTURE at one moment, as an SVG string, so the page and the frame tool draw
   the same thing. Each skater's whole path is drawn faint underneath, so a still
   frame still shows where the element goes. */
/* THE VIEW IS THE ELEMENT, NOT THE RINK. Drawn on the whole rink a sixteen-skater
   line is a fifth of a phone's width, so the picture is cropped to where the team
   goes, with 4 m round it, and never past the boards. */
const pathsOf = (F, steps = 90) => {
  const ps = Array.from({ length: F.team }, () => []);
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i <= steps; i++) {
    const { skaters } = F.at(i / steps);
    skaters.forEach((s, k) => {
      ps[k].push(`${s.x.toFixed(2)},${s.y.toFixed(2)}`);
      box[0] = Math.min(box[0], s.x); box[1] = Math.min(box[1], s.y);
      box[2] = Math.max(box[2], s.x); box[3] = Math.max(box[3], s.y);
    });
  }
  const M = 4, { L, W } = RINK;
  const x0 = Math.max(box[0] - M, -L / 2 - 1), y0 = Math.max(box[1] - M, -W / 2 - 1);
  const x1 = Math.min(box[2] + M, L / 2 + 1), y1 = Math.min(box[3] + M, W / 2 + 1);
  return { d: ps.map(p => `M${p.join('L')}`), view: [x0, y0, x1 - x0, y1 - y0] };
};
const cache = new Map();
export function synchroSVG(id, u, { label = true } = {}) {
  const F = FORMATIONS[id];
  if (!cache.has(id)) cache.set(id, pathsOf(F));
  const { skaters, holds, phase } = F.at(clamp(u, 0, 1));
  const { L, W, R } = RINK;
  const f = v => v.toFixed(2);
  const out = [];
  const { d, view } = cache.get(id);
  out.push(`<svg viewBox="${view.map(f).join(' ')}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${F.name} on a 60 by 30 metre rink, seen from above">`);
  out.push(`<rect x="${-L / 2}" y="${-W / 2}" width="${L}" height="${W}" rx="${R}" class="sy-rink"/>`);
  out.push(`<line x1="${-L / 2}" y1="0" x2="${L / 2}" y2="0" class="sy-axis"/><line x1="0" y1="${-W / 2}" x2="0" y2="${W / 2}" class="sy-axis"/>`);
  out.push(`<g class="sy-trail">${d.map(p => `<path d="${p}"/>`).join('')}</g>`);
  out.push(`<g class="sy-hold">${holds.map(([i, j]) => `<line x1="${f(skaters[i].x)}" y1="${f(skaters[i].y)}" x2="${f(skaters[j].x)}" y2="${f(skaters[j].y)}"/>`).join('')}</g>`);
  out.push('<g class="sy-team">');
  for (const s of skaters) {
    const tx = s.x + 0.75 * Math.cos(s.face), ty = s.y + 0.75 * Math.sin(s.face);
    out.push(`<g class="sy-g${s.group}"><line x1="${f(s.x)}" y1="${f(s.y)}" x2="${f(tx)}" y2="${f(ty)}"/><circle cx="${f(s.x)}" cy="${f(s.y)}" r="0.42"/></g>`);
  }
  out.push('</g>');
  if (label) out.push(`<text x="${f(view[0] + 0.8)}" y="${f(view[1] + 1.6)}" class="sy-phase">${phase}</text>`);
  out.push('</svg>');
  return out.join('');
}

/* The page's animation: one clock, play, scrub and speed, as the body frame has. */
export function mountSynchro(host, { id, onFrame } = {}) {
  const F = FORMATIONS[id];
  const FPS = 30, frames = Math.round(F.dur * FPS);
  let i = 0, playing = true, speed = 1, last = 0, raf = 0, dead = false;
  const draw = () => { host.innerHTML = synchroSVG(id, i / (frames - 1)); onFrame?.(i); };
  const tick = now => {
    if (dead) return;
    if (playing && last) i = (i + ((now - last) / 1000) * FPS * speed) % frames;
    last = now; draw(); raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return {
    frames,
    get playing() { return playing; }, set playing(v) { playing = v; },
    get speed() { return speed; }, set speed(v) { speed = v; },
    seek(n) { i = clamp(n, 0, frames - 1); draw(); },
    destroy() { dead = true; cancelAnimationFrame(raf); host.innerHTML = ''; },
  };
}
