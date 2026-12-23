# Spec: two skaters in one scene

Written 17/12/2026 for the pairs watcher's guide (docs/roadmap.md, item 3). Martyn: build out
the pairs guide, death spirals and pair spins drawn, lifts and throws as pages only. Not built
yet; this is the design to build from.

## What the handbook asks the drawing to show

From the ISU Technical Panel Handbook, Pair Skating 2026/27 (sources/isu):

- **Death spiral.** The lead in a pivot: one toe pick anchored, both knees clearly bent, the
  other blade circling it on a back outside edge, the holding arm fully extended. The follow
  circles the lead on one edge, head down to the skating knee (and on the inside ones the
  lowest hip too), held up by the edge and the hand together.
  Revolutions count from the moment the lead's toe is stationary.
- **Pair spin.** Both partners turning about one shared axis, holding, in camel, sit or
  upright positions; a combination changes foot and position, three turns either side of a
  change of foot.

Both are a rotation about a point with a hand hold, which is why they are first: nobody
leaves the ice, and the rig already has both halves of it, the pinned pick (docs/spec-anchor.md,
`pivot`) and spins as an arc onto a point (figure-skating spins notes in moves.js).

## Words

Lead and follow, as on the dance hold pages, never man and woman (Martyn, 17/12/2026: do not
assume mixed-sex couples). The ISU handbook's own words appear only where it is quoted.

## Design

### A. A pair is two moves and a hold, on one clock

```
PAIRS['deathSpiralBO'] = {
  duration, frames,
  lead:   { move: <keys and path, as any move>, at: { x, y, heading } },
  follow: { move: <keys and path>,               at: { x, y, heading } },
  hold:   [{ lead: 'RH', follow: 'RH', from: t0, to: t1, extended: true }],
}
```

Each partner is an ordinary move, authored hip-relative in its own track frame and checked by
every existing checker as it stands. `at` places that move's path start in the ice frame. The
clock is shared: both are sampled at the same t. Nothing in moves.js changes shape.

### B. The cameras stand still

A single skater's side and rear views travel with the skater, which is right for one body and
wrong for two: in a death spiral the follow orbits the lead, and a camera riding on either
of them hides the orbit. A pair scene uses fixed cameras, one beside the rink and one at its end,
looking at the centre of the pair's ground, which is what a spectator sees. Both bodies go
into ONE depth-sorted draw list per view, so an arm behind the other skater is drawn behind
them by the same rule that orders one skater's limbs today.

The top-down view draws both tracings, both figures and the joined hands.

### C. The hold is a constraint, checked

A hold names two hands that are one point. The renderer draws them joined; a checker,
`tools/hold.mjs`, asserts on every frame of every hold that the two hands are within 3 cm of
each other, and that where the hold says `extended` the holding arms are straight (elbow
angle within the arms checker's straight tolerance). If the authored arms do not meet, the
scene is wrong, not the drawing.

### D. A held lean is allowed only where the hold carries it

The follow's lean in a death spiral is far past what the edge alone could hold at that speed:
lean.mjs and balance.mjs would fail the follow, correctly, as a lone skater. The hand pulls
the follow towards the pivot, and that force is what holds them up. So balance and lean read the hold:
over the frames where a hold is extended, the required lean is computed with the arm's pull
along the line between the two hands, and outside a hold the follow is held to the edge
alone, as now. This is an accounted exception: it applies only where `hold.mjs` has passed the hold.

### E. A follow held up or thrown (built 23/12/2026)

Parked until 23/12/2026, when Martyn asked for the gaps in the drawings to be filled. The lift,
the twist, the throw and the dance lift are drawn; docs/model.md, *One partner held or thrown*,
says how. The follow's poses are in `CARRIED` and placed off the lead; `tools/hold.mjs` asks what
holds the follow up. Drawn: a lift from each of the five groups, a double twist, a throw Salchow
and a throw loop, and a straight line and a rotational dance lift.

## Order of work

1. The scene: `PAIRS`, placement, fixed cameras, one draw list for two bodies, joined hands
   drawn. Test with two copies of an existing move side by side in a hand-in-hand hold.
2. `tools/hold.mjs`, broken on purpose before it is wired in.
3. The back outside death spiral: the lead on `pivot`, the follow on a circle about the lead's pick.
4. The held lean in balance and lean (part D).
5. The forward inside death spiral (the 2026/27 short programme's), then the other two.
6. The pair spin: two spin arcs onto one shared point.

Every step gets frames for Martyn before anything is pushed.
