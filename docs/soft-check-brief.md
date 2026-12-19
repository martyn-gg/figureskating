# Soft-check pass: the brief

Started 19/12/2026, at Martyn's request. Run it in batches, overnight is fine. Each batch ends
with the full check green, a build, `node tools/share.mjs`, a commit and a push.

## What a soft check is

A page compared against coaches' published teaching material (and governing bodies' own
documents where they describe technique), and corrected where it differed. It is **not** a
coach's check: `verified.checked` stays `false`. It is recorded in the page's frontmatter and
shown nowhere on the site yet; the wording comes later.

```yaml
verified:
  checked: false
  soft:
    on: 2026-12-20
    sources:
      - https://…            # every source actually read for this page, at least one
    note: "what was compared, and what changed (rig or text), in a line"
```

`node tools/softcheck.mjs` lists the pages still to do, in order, and fails on a malformed tag.

## The rules for each page

1. **Read the page and its rig first.** Render frames (tools/frame-svg.mjs with `--body`) at the
   moments the sources talk about: the takeoff, the turn, the push.
2. **Find two independent sources that confirm the page**: a coach's teaching video page, a
   club's technique handout, a governing body's description. Two that agree with the page is
   the aim (Martyn, 19/12/2026): it narrows what a coach has to check when the page is
   verified for real. One is the minimum for a tag; a page with one is listed by softcheck.mjs
   as wanting a second. Forums count only as a pointer to something better.
3. **Compare the mechanics**: edges, which foot, where the free leg goes, the timing, the
   body's rotation, the faults coaches name. Write down what agrees and what does not.
4. **Fix what differs**, in the rig or the text, and run the checkers on it. A fix that a
   checker refuses is a question for Martyn, not a reason to loosen the checker.
5. **No coach's name, wording or quotation goes on the site.** The sources live in the tag.
6. **Tag only what was actually compared.** A page whose sources say nothing about the part
   the page draws is not soft-checked; leave it and note it in the batch's report.
7. **Disagreement between sources**: describe it on the page if it matters to a skater (the
   way the Lutz page handles the flutz), and note both sources in the tag.

## Order

`tools/softcheck.mjs` sorts by it: the jumps and spins, then the turns, edges, steps,
positions and basics, then the twizzles and transitions, the dance and pair pages, and the
combinations last. A combination page's own facts (the rules for combinations, the order of
its parts) need their own source; its parts are checked on their own pages.

## Done before the pass (19/12/2026)

- Toe loop and Lutz: the pick went in at full reach. Coaches teach the reach as far as it goes
  and the feet scissoring together before the pick enters, so the pick now goes in 8 and 6 cm
  closer. The flip already did this.
- Backward cross strokes and the cross-stroke circle drill, from coaches' public material.
- Spread eagle and snowplough stop: compared, no change.
- The open coach questions: the pick foot is not pointed to the boot's limit (coaches teach
  it turned out, not straight down), so `pitch` stays authored. The snowplough's inward shin
  lean is the blades on their inside edges, as taught; shin.mjs measures against a level boot,
  which is a model question left as it is.
- T-stop: Martyn, the braking blade's hip slightly behind, neither in line nor flat, which is
  the rig's 35°. The shoulders had turned with the hips; the sources keep them square to the
  line of travel, and now they are. How far behind the gliding blade the hip sits is still
  open.

## Found in the pass, not yet fixed

- **Flying camel takeoff** (flying-camel-spin, flying-spin; 19/12/2026). Three coaches' public
  pages agree the entrance edge is ridden onto the toe pick and the skater pivots on the pick
  before flying; jumping straight off the edge, or a three turn at its end, are the errors they
  name. The rig jumps off the blade. A pinned pick on the skating foot at the end of the edge was
  tried: the blade-to-pick change and the kick fall within a frame or two of each other and the
  continuity checker refuses every timing tried. It needs the skating foot to roll from blade to
  pick over several frames, which is rig work. Both pages are left untagged until then.

## Watching, not a source

- **RinkScience Lab** (rinksciencelab.org, looked at 19/12/2026): 3D reconstructions of
  broadcast programmes, five junior women's short programmes so far, with per-jump CoM rise,
  flight time and air rotation rate, and per-spin rates and centring. Data, not coaching, and
  graded by its own evidence tiers, so not a soft-check source. Worth re-reading as it grows for
  the rig's numbers (jump height, spin rates, the 40 cm spin-centring allowance). Martyn: no
  changes from it for now.
