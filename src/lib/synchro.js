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

/* THE SHAPES. Rule 9130 J and L: a linear element (block or line) "must attempt to
   progress across the ice"; a rotating element (circle or wheel) "must attempt to
   rotate"; a pivoting element pivots with all skaters attached; a travelling element
   rotates and travels at once. Each is drawn at its base: the shape, held, doing what
   defines it. The features that earn levels (2787: change of hold, place or
   configuration, interlocking, weaving and the rest) are named on the pages, not drawn.
   Speeds are kept to what a skater holds in a formation, about 2 to 3 m/s. */
const GAP = 1.6;
const rot = (x, y, a) => ({ x: x * Math.cos(a) - y * Math.sin(a), y: x * Math.sin(a) + y * Math.cos(a) });

/* A block of `rows` lines of `cols`, centred on (cx, cy), turned through `ang`, each
   line holding hands across. Skaters face `ang`, the block's front. */
function blockAt(rows, cols, cx, cy, ang, held = true, from = 0) {
  const skaters = [], holds = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const p = rot((r - (rows - 1) / 2) * -GAP, (c - (cols - 1) / 2) * GAP, ang);
    skaters.push({ x: cx + p.x, y: cy + p.y, face: ang, group: r % 2 });
    if (held && c) holds.push([from + r * cols + c - 1, from + r * cols + c]);
  }
  return { skaters, holds };
}
/* A ring of n, radius from the spacing, turned through `ang`, facing in or out. */
function ringAt(n, cx, cy, ang, faceIn, group, from = 0) {
  const R = n * GAP / TAU, skaters = [], holds = [];
  for (let k = 0; k < n; k++) {
    const a = ang + k * TAU / n;
    skaters.push({ x: cx + R * Math.cos(a), y: cy + R * Math.sin(a), face: faceIn ? a + Math.PI : a, group });
    holds.push([from + k, from + (k + 1) % n]);
  }
  return { skaters, holds };
}
/* A wheel of `spokes` spokes of `per`, the hub skaters HUB from the centre, turning
   through `ang`; everyone faces the way the wheel turns (dir +1 anticlockwise). */
function wheelAt(spokes, per, cx, cy, ang, dir = 1) {
  const HUB = 0.95, skaters = [], holds = [];
  for (let s = 0; s < spokes; s++) for (let k = 0; k < per; k++) {
    const a = ang + s * TAU / spokes, r = HUB + k * GAP;
    skaters.push({ x: cx + r * Math.cos(a), y: cy + r * Math.sin(a), face: a + dir * Math.PI / 2, group: s % 2 });
    if (k) holds.push([s * per + k - 1, s * per + k]);
  }
  for (let s = 0; s < spokes; s++) holds.push([s * per, ((s + 1) % spokes) * per]);
  return { skaters, holds };
}
const join = (...parts) => {
  const skaters = [], holds = [];
  for (const p of parts) { const o = skaters.length; skaters.push(...p.skaters); holds.push(...p.holds.map(([a, b]) => [a + o, b + o])); }
  return { skaters, holds };
};
const same = phase => r => ({ ...r, phase });

/* Block: four lines of four, progressing straight down the ice. */
const block = u => same('A closed block, progressing')(blockAt(4, 4, lerp(-12, 12, u), 0, 0));
/* Line: two lines of eight side by side, progressing down the ice. Each line is
   offset half a gap from the other, as lines usually are, so neither hides the other. */
const line = u => {
  const x = lerp(-12, 12, u);
  const a = blockAt(1, 8, x + 1.5, -GAP / 4, 0), b = blockAt(1, 8, x - 1.5, GAP / 4, 0);
  b.skaters.forEach(s => { s.group = 1; });
  return same('Two lines, progressing')(join(a, b));
};
/* Circle: one ring of sixteen, facing in, turning anticlockwise about once. */
const circle = u => same('One circle, rotating')(ringAt(16, 0, 0, u * TAU * 0.9, true, 0));
/* Two circles, one inside the other, turning opposite ways, back to back: six inside
   facing in, ten outside facing out. */
const twoCircles = u => same('Two circles, rotating opposite ways')(join(
  ringAt(6, 0, 0, -u * TAU * 0.9, true, 1), ringAt(10, 0, 0, u * TAU * 0.6 + 0.3, false, 0)));
/* Wheel: four spokes of four turning about the hub, a quarter-turn and more. */
const wheel = u => same('Four spokes, rotating about the hub')(wheelAt(4, 4, 0, 0, u * TAU * 0.6));
/* Pivoting block: the block turning about its own centre as it moves on, half a
   turn over the element, every skater on the same steps. */
const pivotBlock = u => same('A block, pivoting')(blockAt(4, 4, lerp(-4, 4, u), 0, u * Math.PI));
/* Pivoting line: two lines of eight turning together about the middle point between
   them, like a propeller with two blades side by side. */
const pivotLine = u => {
  const ang = u * Math.PI * 0.75 - 0.4;
  const a = blockAt(1, 8, 0, 0, ang), b = blockAt(1, 8, 0, 0, ang);
  const off = rot(1.4, GAP / 4, ang), off2 = rot(-1.4, -GAP / 4, ang);
  a.skaters.forEach(s => { s.x += off.x; s.y += off.y; });
  b.skaters.forEach(s => { s.x += off2.x; s.y += off2.y; s.group = 1; });
  return same('Two lines, pivoting about one point')(join(a, b));
};
/* Travelling: a circle and a wheel that turn and travel at once (9130 L 4), across
   more than half the rink's length: 2792 holds a travelling element that covers less
   than half the ice to a GOE no higher than -2. */
const travelCircle = u => same('A circle, rotating and travelling')(ringAt(16, lerp(-16, 16, u), lerp(-2, 2, u), u * TAU * 1.0, true, 0));
const travelWheel = u => same('A wheel, rotating and travelling')(wheelAt(4, 4, lerp(-15.5, 15.5, u), lerp(1.5, -1.5, u), u * TAU * 1.0));
/* No hold: a closed block of four by four with nobody holding, crossing the ice on a
   diagonal (2787's diagonal axis feature). */
const noHold = u => {
  const ang = Math.atan2(-12, 30);
  return same('A block, no holds, on a diagonal')(blockAt(4, 4, lerp(-12, 12, u), lerp(5, -5, u), ang, false));
};

export const FORMATIONS = {
  twoLineIntersection: {
    name: 'Two-line intersection',
    note: 'two lines of eight pass through each other on the long axis, each skater turning a backward 360 as they cross',
    dur: 9, team: 16, at: twoLine,
  },
  block: { name: 'Block', note: 'four lines of four, holding hands across, progressing down the ice', dur: 10, team: 16, at: block },
  line: { name: 'Line', note: 'two lines of eight, progressing down the ice', dur: 10, team: 16, at: line },
  circle: { name: 'Circle', note: 'one circle of sixteen, facing in and turning anticlockwise', dur: 10, team: 16, at: circle },
  twoCircles: { name: 'Two circles', note: 'one circle inside another, back to back, turning opposite ways', dur: 10, team: 16, at: twoCircles },
  wheel: { name: 'Wheel', note: 'four spokes of four turning about the hub, the outside skaters covering the most ice', dur: 10, team: 16, at: wheel },
  pivotingBlock: { name: 'Pivoting block', note: 'the block turns about its own centre as it moves, every skater on the same steps', dur: 10, team: 16, at: pivotBlock },
  pivotingLine: { name: 'Pivoting line', note: 'two lines of eight turn together about one point', dur: 10, team: 16, at: pivotLine },
  travellingCircle: { name: 'Travelling circle', note: 'a circle that keeps turning as it crosses more than half the rink', dur: 12, team: 16, at: travelCircle },
  travellingWheel: { name: 'Travelling wheel', note: 'a wheel that keeps turning as it crosses more than half the rink', dur: 12, team: 16, at: travelWheel },
  noHold: { name: 'No hold block', note: 'a closed block with nobody holding, crossing the ice on a diagonal', dur: 10, team: 16, at: noHold },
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
  /* At least 30 x 20 m, so every element is drawn at one scale and a small circle
     is not blown up to look like a crowd. */
  const M = 4, { L, W } = RINK, MINW = 30, MINH = 20;
  const grow = (lo, hi, min) => { const c = (lo + hi) / 2, h = Math.max(hi - lo, min) / 2; return [c - h, c + h]; };
  let [x0, x1] = grow(box[0] - M, box[2] + M, MINW), [y0, y1] = grow(box[1] - M, box[3] + M, MINH);
  x0 = Math.max(x0, -L / 2 - 1); x1 = Math.min(x1, L / 2 + 1);
  y0 = Math.max(y0, -W / 2 - 1); y1 = Math.min(y1, W / 2 + 1);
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
