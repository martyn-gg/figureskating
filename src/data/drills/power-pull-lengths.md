---
name: Power pulls down the rink
aliases: [Power pull lengths]
summary: A run of power pulls on one foot, a crossover onto the other, and the same again down the length of the ice.
stage: stroking
pattern: axis
sequence: Power pulls on one foot · crossover · power pulls on the other foot
trains: [power-pulls]
uses: [lfo-crossover]
trace:
  radius: 160
  path:
  - {kind: arc, foot: L, edge: O, dir: F, sweep: 40}
  - {kind: arc, foot: L, edge: I, dir: F, sweep: 80}
  - {kind: arc, foot: L, edge: O, dir: F, sweep: 80}
  - {kind: arc, foot: L, edge: I, dir: F, sweep: 80}
  - {kind: arc, foot: L, edge: O, dir: F, sweep: 40}
  - {kind: arc, foot: R, edge: O, dir: F, sweep: 40, newLobe: true}
  - {kind: arc, foot: R, edge: I, dir: F, sweep: 80}
  - {kind: arc, foot: R, edge: O, dir: F, sweep: 80}
  - {kind: arc, foot: R, edge: I, dir: F, sweep: 80}
  - {kind: arc, foot: R, edge: O, dir: F, sweep: 40}
rig: powerPullLengths
sources: 5
verified:
  checked: false
  soft:
    on: 2026-12-19
    sources:
      - https://www.fscrrnm.org/wp-content/uploads/2021/08/MITF-Standard-21-22.pdf
      - https://en.wikipedia.org/wiki/Edge_pull
    note: "power pulls down the length on each foot: agrees"
---

Three or four pulls on one foot, a crossover to change foot, then the same on the other, all
the way down the ice. Some coaches add the arms held above the head, which takes them away
as a source of speed and leaves the knee and ankle to do it all.

Each pull is a change of edge on one foot: the knee bends into the curve and rises as the
edge changes, and the drive comes from that rise and fall pressing into the ice. A pull that
does not gain speed is a wiggle.

It is done forwards and backwards, and it builds the leg strength and edge pressure that
spins and jump entries draw on.
