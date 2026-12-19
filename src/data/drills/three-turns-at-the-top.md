---
name: Three turns at the top of the lobe
aliases: [Slow three turns, Hop around]
summary: Slow three turns placed half way round each lobe, the feet together either side, then the same with a hop at the cusp (the hop around).
stage: turns
pattern: axis
sequence: LFO, feet together · three LBI · feet together · finish the lobe · step forward to the other foot
trains: [lfo-three, rfo-three, waltz-jump]
uses: [lfo, lbi]
trace:
  radius: 240
  path:
  - {kind: arc, foot: L, edge: O, dir: F, sweep: 85}
  - {kind: arc, foot: L, edge: O, dir: F, sweep: 10, turn: three}
  - {kind: arc, foot: L, edge: I, dir: B, sweep: 85}
  - {kind: arc, foot: R, edge: O, dir: F, sweep: 85, newLobe: true}
  - {kind: arc, foot: R, edge: O, dir: F, sweep: 10, turn: three}
  - {kind: arc, foot: R, edge: I, dir: B, sweep: 85}
rig: threesAtTheTop
sources: 2
verified:
  checked: false
  soft:
    on: 2026-12-19
    sources:
      - https://icoachskating.com/jump-development-exercises-pt-5-hop-arounds-chris-conte/
      - https://icoachskating.com/?p=6564
    note: "the hop around: the hop at the cusp of the three, rocking heel to toe, the free leg to the side: agrees (the drill was built from it)"
---

The three turn done very slowly, exactly half way round each lobe, with the free foot drawn in
beside the skating foot before the turn and again after it. Nothing is hurried: the turn is
placed, then the lobe is finished on the back edge.

Taking the speed away shows whether the turn comes from the body or from momentum. Done
slowly, the shoulders, hips and knee have to do it in the right order, and a turn that slides
or scrapes shows which one was early.

The hopped version adds a small hop through the turn, landing on the same foot. It is how some
coaches first teach the half turn in the air of a waltz jump.
