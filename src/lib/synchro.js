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

/* "V" INTERSECTION. "Two or more straight lines are pivoting and skating toward each
   other and the axis of intersection from two opposite sides/ends. Skaters pass each
   other at the same or different times" (9130 E 5). Drawn as two mirror-image lines of
   eight, each slanting and pivoting as it comes, so together they make a V whose point
   reaches the axis first; the crossing then runs along the axis from the point to the
   open ends, every skater passing between two of the other line's. Each skater's 360
   runs while that skater is within PI_R of the axis, and holds next to the crossing let
   go, so the pi rotation travels along the lines with the crossing. */
function vee(u) {
  const N = 8, Y0 = 11, PI_R = 2.2;
  const y = Y0 * (1 - 2 * u), th = lerp(0.2, 0.4, ease(u * 1.4));
  const turn = s => ease((PI_R - s) / (2 * PI_R)) * TAU;
  const skaters = [];
  const along = off => Array.from({ length: N }, (_, k) => (k - (N - 1) / 2) * GAP + off);
  for (const d of along(-GAP / 4)) {
    const sy = y + d * Math.sin(th);
    skaters.push({ x: d * Math.cos(th), y: sy, face: Math.PI / 2 - turn(sy), group: 0 });
  }
  for (const d of along(GAP / 4)) {
    const sy = -(y + d * Math.sin(th));
    skaters.push({ x: d * Math.cos(th), y: sy, face: -Math.PI / 2 + turn(-sy), group: 1 });
  }
  const near = i => Math.abs(skaters[i].y) < PI_R;
  const holds = [...chain(0, N), ...chain(N, N)].filter(([a, b]) => !near(a) && !near(b));
  const crossing = skaters.some((_, i) => near(i));
  const phase = crossing ? 'Point of intersection' : y > 0 ? 'Approach' : 'Exit';
  return { skaters, holds, phase };
}

/* SKATERS TURNING IN PLACE IN THE SHAPE. A mark cannot show a spiral or a spin
   position, but its tick can show a rotation, so the twizzle and spin elements are
   drawn as what a watcher sees from above: the shape held while every skater turns at
   the same moment. */
const grid = (rows, cols, gap, cx, cy) => {
  const out = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++)
    out.push({ x: cx + (c - (cols - 1) / 2) * gap, y: cy + (r - (rows - 1) / 2) * gap, group: (r + c) % 2 });
  return out;
};
/* Twizzle element: a block with no holds travelling forward, every skater twizzling
   twice, the second set the other way round. 2787: each twizzle in a different
   rotational direction from the one before, at least two rotations each for level 2,
   at most four foot placements in between. */
const twizzles = u => {
  const spin = (a, b, turns) => ease((u - a) / (b - a)) * turns * TAU;
  const t = spin(0.18, 0.36, 2) - spin(0.58, 0.76, 2);
  const tw = (u > 0.18 && u < 0.36) || (u > 0.58 && u < 0.76);
  const skaters = grid(4, 4, 2.2, lerp(-10, 10, u), 0).map(p => ({ ...p, face: t }));
  return { skaters, holds: [], phase: tw ? 'Twizzling' : 'Steps between' };
};
/* Synchronized spin: the team glides into a block, spins on the spot together, at
   least three revolutions (9130 K 3), and glides out. Drawn with four. */
const syncSpin = u => {
  const glide = u < 0.25 ? lerp(-6, 0, ease(u / 0.25)) : u > 0.75 ? lerp(0, 6, ease((u - 0.75) / 0.25)) : 0;
  const t = ease((u - 0.25) / 0.5) * 4 * TAU;
  const skaters = grid(4, 4, 2.4, glide, 0).map(p => ({ ...p, face: t }));
  return { skaters, holds: [], phase: u < 0.25 ? 'Entry' : u > 0.75 ? 'Exit' : 'Spinning together' };
};
/* Pair element: eight pairs doing the same thing at the same time. For seniors in
   2026/27 the supported skater holds a death spiral position for at least 360 (2787),
   so it is drawn as eight death spirals: each lead turning on the spot, each follow
   circling at arm's length, the pairs in two lines of four gliding down the ice. */
const pairEl = u => {
  const skaters = [], holds = [], a = u * TAU * 1.5;
  grid(2, 4, 4, lerp(-8, 8, u), 0).forEach((c, k) => {
    skaters.push({ x: c.x, y: c.y, face: a, group: 0 });
    skaters.push({ x: c.x + 1.4 * Math.cos(a), y: c.y + 1.4 * Math.sin(a), face: a + Math.PI / 2, group: 1 });
    holds.push([2 * k, 2 * k + 1]);
  });
  return { skaters, holds, phase: 'Eight pairs, death spirals together' };
};
/* Group lift: four groups of three lifting a fourth, gliding. The lifted skater is
   drawn in colour in the middle of the three; from above that is all a lift shows. */
const groupLift = u => {
  const skaters = [];
  grid(2, 2, 6, lerp(-7, 7, u), 0).forEach(c => {
    for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + Math.PI / 2; skaters.push({ x: c.x + 0.8 * Math.cos(a), y: c.y + 0.8 * Math.sin(a), face: 0, group: 0 }); }
    skaters.push({ x: c.x, y: c.y, face: 0, group: 2 });
  });
  return { skaters, holds: [], phase: u < 0.15 ? 'Lifting' : u > 0.85 ? 'Setting down' : 'Four lifts, gliding' };
};

/* WHIP INTERSECTION. Rule 841 (ISU Sports Rules, Synchronized Skating 2026): "the two
   lines approach each other starting from a curve until the lead Skaters of each line
   become back to back with the Axis of intersection and then start to straighten before
   intersecting". 2787 adds that each curved line pivots no more than 180 degrees before
   the lead skaters are back to back, and that the curves must not straighten before
   then; earlier ISU communications (2091, 2317, 2482) describe the curve as a half
   circle, pivoting backwards at least 90 degrees, the two lines turning opposite ways,
   then unrolling "with a whipping action just before the two lines pass".
   So each line is drawn as an arc from its lead skater: a half circle that pivots 135
   degrees about the lead, then unrolls into a straight line along the axis, and the two
   straight lines pass through each other as in the two-line intersection. Line B is
   line A mirrored across the axis, which turns it the opposite way, and shifted half a
   gap so its skaters meet the gaps. */
function whip(u) {
  const N = 8, PI_R = 2.6;
  const K0 = Math.PI / ((N - 1) * GAP);                    /* a half circle */
  const p1 = ease(u / 0.4), p2 = ease((u - 0.4) / 0.2);
  const th = lerp(Math.PI * 0.75, 0, p1);                  /* 135 degree pivot */
  const k = K0 * (1 - p2);                                 /* then unroll */
  const yP = u < 0.6 ? lerp(8, 3.2, ease(u / 0.6)) : lerp(3.2, -8.8, (u - 0.6) / 0.4);
  const xP = -(N - 1) * GAP / 2 - GAP / 4;
  const arc = sk => {
    if (k < 1e-6) return { x: xP + sk * Math.cos(th), y: yP + sk * Math.sin(th), d: th };
    const d = th + k * sk;
    return { x: xP + (Math.sin(d) - Math.sin(th)) / k, y: yP + (Math.cos(th) - Math.cos(d)) / k, d };
  };
  const turn = s => ease((PI_R - s) / (2 * PI_R)) * TAU;
  const skaters = [];
  for (let i = 0; i < N; i++) {
    const q = arc(i * GAP), crossing = u > 0.6;
    const f = q.d + Math.PI / 2;
    skaters.push({ x: q.x, y: q.y, face: crossing ? f - turn(q.y) : f, group: 0 });
  }
  for (let i = 0; i < N; i++) {
    const a = skaters[i];
    skaters.push({ x: a.x + GAP / 2, y: -a.y, face: -a.face, group: 1 });
  }
  const near = i => u > 0.6 && Math.abs(skaters[i].y) < PI_R;
  const holds = [...chain(0, N), ...chain(N, N)].filter(([a, b]) => !near(a) && !near(b));
  const phase = u < 0.4 ? 'Approach: the curves pivot' : u < 0.6 ? 'Approach: the curves unroll'
    : skaters.some((_, i) => near(i)) ? 'Point of intersection' : yP > 0 ? 'Approach' : 'Exit';
  return { skaters, holds, phase };
}

/* BOX INTERSECTION — 17/12/2026. The rules say only that a collapsing intersection passes
   "at different times using at least two different axis", with all corners intersecting
   "at approximately the same time" (Sports Rules 841, 2787). The geometry is checked
   against a coach's bird's-eye demonstration that Martyn found, used the way the guide
   uses coaches' material, as a check and not a source to quote: four lines of four, each
   side of the square skating straight across to the opposite side, backwards; the
   corners cross first, all four lines then meet as a cross in the middle, and the square
   comes out again with every line on the far side. Each line sits a little to one side
   of the centre, all the same way round (a pinwheel), so every skater meets a gap. The
   offsets were searched for: with 1.8 m between skaters the closest any two come is
   0.64 m, among the middle four, who come closest of all. Two separate backward 360s,
   the first starting before the corners cross, as 2787 asks of a collapsing
   intersection's point of intersection. */
function box(u) {
  const G = 1.8, H = 7, IN = 3.8;
  const k = (G / 1.6);
  const off = { top: -0.5 * k, left: 0.3 * k, right: -0.3 * k, bottom: 0.5 * k };
  const h = H * (1 - 2 * u);
  const along = o => [-1.5, -0.5, 0.5, 1.5].map(v => v * G + o);
  const r1 = ease((IN - h) / (IN - 1));      /* h from IN to 1 */
  const r2 = ease((0.4 - h) / 2.4);                                      /* h from 0.4 to -2 */
  const t = (r1 + r2) * TAU;
  const skaters = [];
  along(off.top).forEach(x => skaters.push({ x, y: -h, face: -Math.PI / 2 + t, group: 0 }));
  along(off.left).forEach(y => skaters.push({ x: -h, y, face: Math.PI + t, group: 1 }));
  along(off.bottom).forEach(x => skaters.push({ x, y: h, face: Math.PI / 2 + t, group: 2 }));
  along(off.right).forEach(y => skaters.push({ x: h, y, face: t, group: 3 }));
  const inside = Math.abs(h) < IN;
  const holds = inside ? [] : [0, 4, 8, 12].flatMap(o => chain(o, 4));
  const phase = !inside ? (h > 0 ? 'Approach: a box of four lines' : 'Exit: the box again, each line on the far side')
    : Math.abs(h) > 1.2 ? 'Point of intersection: the corners cross' : 'Point of intersection: the cross';
  return { skaters, holds, phase };
}

/* AN ICE DANCE COUPLE ON THE SAME RINK — 17/12/2026. Two marks instead of sixteen, with
   their own limits: partners in a dance hold stand closer than synchro's arm-length
   holds, so a couple formation sets `couple: true` and its own body and reach, which
   tools/synchro.mjs reads in place of the team's. From the ISU's Ice Dance Technical
   Panel Handbook 2026/27. */
const COUPLE = { team: 2, couple: true, body: 0.35, reach: [0.35, 1.9] };
/* The couple side by side on a path, in hold, the lead on the left of the travel. */
const onPath = (P, u, sep = 0.5) => {
  const a = P(u), b = P(Math.min(1, u + 0.002)), c = P(Math.max(0, u - 0.002));
  const th = Math.atan2(b.y - c.y, b.x - c.x), nx = -Math.sin(th), ny = Math.cos(th);
  return {
    skaters: [
      { x: a.x + nx * sep / 2, y: a.y + ny * sep / 2, face: th, group: 0 },
      { x: a.x - nx * sep / 2, y: a.y - ny * sep / 2, face: th, group: 1 },
    ],
    holds: [[0, 1]],
  };
};
/* The four step sequence patterns the Handbook names ("Circular or Serpentine, Midline or
   Diagonal"): midline (along the long axis), diagonal
   (corner to corner), circular (a circle using the width of the rink) and serpentine
   (two lobes or more from one end to the other across the long axis). */
const PATTERNS = {
  midline: u => ({ x: lerp(-24, 24, u), y: 0 }),
  diagonal: u => ({ x: lerp(-23, 23, u), y: lerp(-10, 10, u) }),
  /* On the page y runs down, so an angle that grows turns clockwise as drawn. */
  circular: u => { const a = Math.PI / 2 + u * TAU * 0.97; return { x: 11 * Math.cos(a), y: 11 * Math.sin(a) }; },
  serpentine: u => ({ x: lerp(-24, 24, u), y: 9 * Math.sin(u * Math.PI * 2) }),
};
const stepSeq = name => u => ({ ...onPath(PATTERNS[name], u), phase: `Step sequence, ${name}` });
/* Dance spin: "a spin skated by the Couple together in any hold ... on the spot around a
   common axis" (Handbook, novice free dance table). Drawn in a hold, half a metre apart,
   turning together. */
const danceSpin = u => {
  const glide = u < 0.2 ? lerp(-5, 0, ease(u / 0.2)) : u > 0.8 ? lerp(0, 5, ease((u - 0.8) / 0.2)) : 0;
  const a = ease((u - 0.2) / 0.6) * 5 * TAU;
  const sk = [0, 1].map(k => ({ x: glide + 0.27 * Math.cos(a + k * Math.PI), y: 0.27 * Math.sin(a + k * Math.PI), face: a + k * Math.PI + Math.PI / 2, group: k }));
  return { skaters: sk, holds: [[0, 1]], phase: u < 0.2 ? 'Entry' : u > 0.8 ? 'Exit' : 'Spinning together' };
};
/* Synchronized twizzles: both partners twizzle side by side, apart, at the same time.
   For seniors in the free dance, 2795: at least three twizzles each of at least four
   rotations, two to four steps between the first and second, up to one between the
   second and third, and two of them turning different ways. */
const twizzleCouple = u => {
  const sets = [[0.1, 0.3], [0.5, 0.68], [0.73, 0.91]];
  const t = sets.reduce((acc, [a, b], i) => acc + (i === 1 ? -1 : 1) * ease((u - a) / (b - a)) * 4 * TAU, 0);
  const x = lerp(-12, 12, u), tw = sets.some(([a, b]) => u > a && u < b);
  return { skaters: [{ x, y: -0.8, face: t, group: 0 }, { x, y: 0.8, face: t, group: 1 }], holds: [], phase: tw ? 'Twizzling together' : 'Steps between' };
};

/* ANGLED INTERSECTION — 17/12/2026, from frames of a world championship team that Martyn
   captured, read against the rules. Sports Rules 841: "two lines are skating towards each
   other and the Axis of Intersection, from opposite sides/ends of the ice surface while
   remaining parallel to each other". 2787: a connected hold "before the lead Skaters
   have started to overlap and/or the additional rotations begin", a corridor between
   the lines of no more than about 2.5 m "from the moment the lead Skaters of each Line
   begin to overlap", and additional backward rotations before the pi rotation. The
   frames show the rest: the two lines come from opposite ends almost end-on, slide
   alongside each other as the corridor closes, become one interleaved line, and pass
   through, the lines swapping sides. Drawn that way: each line's travel along the axis
   slows to nothing just as the lines meet (a cubic), while the gap across closes
   steadily, so the skaters are lined up with the gaps by the time they cross. The
   corridor is 2.5 m when the lead skaters draw level. Each skater turns a backward 360
   of additional rotation, then the 360 of the point of intersection as the lines pass. */
function angled(u) {
  const N = 8, L = (N - 1) * GAP, D = 14;
  const sgn = 1 - 2 * u, w = sgn ** 3;
  /* the corridor is 2.5 m when the leads draw level: |2Dw + GAP/2| = L there */
  const sLead = Math.cbrt((L - GAP / 2) / (2 * D)), Y = 1.25 / sLead;
  const yA = Y * sgn, xA = -GAP / 4 - D * w, xB = GAP / 4 + D * w;
  const a = Math.abs(sgn);
  const abr = sgn > 0 ? ease((0.6 - a) / 0.3) : 1;                 /* s from 0.6 to 0.3 */
  const pi = ease((0.25 - sgn) / 0.5);                              /* s from 0.25 to -0.25 */
  const t = (abr + pi) * TAU;
  const skaters = [];
  for (const p of lineOf(N, GAP, xA, yA, 0)) skaters.push({ ...p, face: Math.PI / 2 - t, group: 0 });
  for (const p of lineOf(N, GAP, xB, -yA, 0)) skaters.push({ ...p, face: -Math.PI / 2 + t, group: 1 });
  const held = sgn > 0.6 || sgn < -0.6;
  const holds = held ? [...chain(0, N), ...chain(N, N)] : [];
  const phase = sgn > 0.6 ? 'Approach: the lines slide alongside, closing'
    : sgn > 0.3 ? 'Additional rotations' : sgn > -0.3 ? 'Point of intersection' : 'Exit';
  return { skaters, holds, phase };
}

export const FORMATIONS = {
  twoLineIntersection: {
    name: 'Two-line intersection',
    note: 'two lines of eight pass through each other on the long axis, each skater turning a backward 360 as they cross',
    dur: 9, team: 16, at: twoLine,
  },
  whipIntersection: {
    name: 'Whip intersection',
    note: 'two half circles pivot about their lead skaters, unroll into straight lines with a whipping action, and pass through each other',
    dur: 11, team: 16, at: whip,
  },
  angledIntersection: {
    name: 'Angled intersection',
    note: 'two lines come from opposite ends, slide alongside each other as the gap closes, and pass through, turning backwards as they go',
    dur: 13, team: 16, at: angled,
  },
  boxIntersection: {
    name: 'Box intersection',
    note: 'four lines of four cross the square to its far sides, the corners passing first, then all four lines together as a cross in the middle',
    dur: 10, team: 16, at: box,
  },
  veeIntersection: {
    name: 'V intersection',
    note: 'two slanting lines pivot as they come, meet point first, and the crossing runs along the axis to the open ends',
    dur: 10, team: 16, at: vee,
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
  twizzleElement: { name: 'Twizzles', note: 'a block with no holds, every skater twizzling twice, the second set the other way round', dur: 9, team: 16, at: twizzles },
  syncSpin: { name: 'Synchronized spin', note: 'the team glides into a block, spins together on the spot and glides out', dur: 9, team: 16, at: syncSpin },
  pairElement: { name: 'Pair element', note: 'eight pairs skating death spirals together, the senior pair element for 2026/27, the follows drawn hollow', dur: 9, team: 16, at: pairEl },
  groupLift: { name: 'Group lift', note: 'four groups of three each lifting a fourth skater, drawn in colour, as they glide', dur: 9, team: 16, at: groupLift },
  danceSpin: { ...COUPLE, name: 'Dance spin', note: 'the couple turns together on the spot about one axis, in a hold', dur: 8, at: danceSpin },
  synchronizedTwizzles: { ...COUPLE, name: 'Synchronized twizzles', note: 'both partners twizzle at once, apart and side by side: three twizzles of four rotations, as seniors skate them in the free dance', dur: 10, at: twizzleCouple },
  stepMidline: { ...COUPLE, name: 'Midline', note: 'a step sequence along the long axis, from one end of the rink to the other', dur: 14, at: stepSeq('midline') },
  stepDiagonal: { ...COUPLE, name: 'Diagonal', note: 'a step sequence from corner to corner', dur: 14, at: stepSeq('diagonal') },
  stepCircular: { ...COUPLE, name: 'Circular', note: 'a step sequence round a circle using the width of the rink, here clockwise as the senior rhythm dance asks in 2026/27', dur: 16, at: stepSeq('circular') },
  stepSerpentine: { ...COUPLE, name: 'Serpentine', note: 'a step sequence in lobes across the long axis, from one end to the other', dur: 14, at: stepSeq('serpentine') },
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
