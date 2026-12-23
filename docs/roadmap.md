# Roadmap

Agreed with Martyn on 04/10/2026. The order is his; the reasoning is recorded so a later
session can tell when it no longer holds. `docs/gaps-competition.md` (30/08/2026) is the
older backlog this grows out of; where they disagree, this file is newer.

## Where the guide stands

Singles from the first lesson to the Axel, skating skills to BIS Skills 8, all 30 pattern
dances drawn on the rink, the six dance holds from above and behind, and the twizzles. The
site has search, a sitemap, Search Console and Bing, visitor counts (Cloudflare Web
Analytics) and Instagram and Facebook, all as `figureskatingguide`.

**The aim now is feedback.** There is enough content to show people. Building continues, but
the first measure of the next few weeks is whether skaters, coaches and judges find the
guide and tell us what is wrong with it.

## The order

1. **Doubles and jump combinations.** Done. *Doubles done 04/10/2026*: six double pages
   (2S, 2T, 2Lo, 2F, 2Lz, 2A) from `jumpAt(key, 2)` in `skating.js`, the double Salchow,
   loop and Axel drawn by `doubleOf` in `moves.js` (the single with one more turn in the
   air), held to the model by `tools/jumps.mjs`. The flip and Lutz have no rig
   as singles either (the toe loop has had one since 04/10/2026, Session 29); their doubles
   draw the two edges like the singles do.
   *Combinations done 04/10/2026*: `comboAt` and `ALL_COMBOS` in `skating.js`. Every jump
   lands RBO, so the second jump is whichever takes off there (`SECONDS`: the toe loop and
   the loop), derived rather than listed. 26 pages, every jump into each second at the
   same count, the waltz jump with the singles; their own kind, `combo`, and section,
   *Jump combinations*, a grid of first jump against second. Seven drawn by `comboOf` in
   `moves.js` (the four rigged firsts into a loop, the three rigged doubles into a double
   loop), the two rigs joined on the landing edge. `tools/jumps.mjs` holds pages and rigs
   to the model. Not held: mixed counts (2A+1T) and jump sequences. *Three-jump combinations
   through an Euler done 04/10/2026* (26 more, 52 in all).
2. **The National tests.** British Ice Skating's free-skating ladder, the second of its two.
   Only the Skills tests are written out. The championship entry table in
   `gaps-competition.md` already names National 4, 6, 7 and 8; they need the syllabus
   documents in `sources/` first.
3. **The watcher's guide: pairs.** One page per element family, saying how to recognise it
   from the stands and what makes it good, drawn from the holds model with nobody leaving
   the ice:
   - lifts, by the ISU's five groups (armpit, waist, hand-to-hip, hand-to-hand press,
     hand-to-hand lasso) and their take-offs;
   - the twist lift;
   - throw jumps;
   - the four death spirals, named by the follow's edge (back inside, back outside, forward
     inside, forward outside), each an edge on a circle round the lead's pick;
   - pair spins round a shared axis.
   Side-by-side jumps and spins are singles content skated in unison and link to the
   existing pages.
   *Done 17/12/2026*: the Pairs tab with five element-family pages (lead and follow, never
   man and woman), the two-skater scene (`PAIRS`, `mountPair`, `tools/hold.mjs`), all four
   death spirals and the pair camel spin drawn, and two watching pages, `watching/pairs/`
   and `watching/singles/`: the short programme and free skate requirements (ISU Rules
   611/612/620/621), levels and GOE (Communication 2788), base values and component factors
   (2786), and competing in Britain (BIS Singles Generic Criteria 2026/27).
4. **The watcher's guide: synchro.** *Done 17/12/2026*: the Synchro tab, eight pages, the
   team on the rink (`src/lib/synchro.js`, `SynchroFrame`, `tools/synchro.mjs`), all five
   intersections (the box and angled checked against footage Martyn found), and
   `watching/synchro/`. The National tests (item 2) were done the same day: eight pages held
   to the criteria by `tools/national.mjs`.
   Sources asked for the same day: ISU Communications 2779 (WBP Synchro12-16), 2787
   (difficulty groups), 2792 (GOE), 2776 (scale of values), 2784 (Synchro9) and the SYS
   Technical Panel Handbook; BIS Synchro Criteria 2026/27 already held. The same shape. The formation elements (lines, blocks,
   circles, wheels, intersections, pivoting shapes) are holds and paths on the 60 × 30 m
   rink, which the pattern dances already draw; twizzle, spin and moves elements link to
   singles pages. Group lifts are the one new family. **Write from the current ISU
   guidelines, not from memory**: the ISU renames and merges synchro element types every
   few seasons. Starting points: ISU Communication 38, Technical Guidelines SYS 2026/27, and
   NZIFSA's 2026/27 well-balanced programme summary.
5. **Fully drawn lifts and throws.** Done 23/12/2026 (docs/spec-pairs.md, part E); what follows is why it waited. The rig assumes both blades are
   on the ice; a body in the air is new capability.

## Next session

The October plan here (the pinned pick, the knee that tracks its foot, the pivot) is done.
Done 18/12/2026: Skate UK Fundamentals 1 to 8; correct against error (the Lutz and flip beside
their wrong-edge takeoffs, one clock); the hockey stop drawn after a re-sweep, the tango stop
and the backward outside edge stop; Skate Canada's STAR freeskate, ice dance, pairs, synchro,
artistic and element events from its public rules page; the Baby Blues.

Done the same afternoon, from the build list: every stop now slows to a halt; the toe loop
has the three rotation calls (q, <, <<) beside it on one clock, with buttons to switch; and
the re-sweep drew the Euler, the half Lutz, the swing roll and the progressive. A double no
longer inherits its single's error pair.

Later the same day: forward crossovers (the backward ones faced the other way), and the
rocker and counter on the body rig, which gives all sixteen rocker and counter pages an
animation. lean.mjs excuses only the turn segment of a turn that reverses its lobe, where the
lean has to cross over.

Checked against coaches' public material the same afternoon (Martyn: "check these online
with coaches"): power pulls drawn from US Figure Skating's checklist sequence (BI-BO-BI pulls,
a change of edge, a quick BO rocker and a quick FO rocker); the back camel built, which the
flying camel lands in. Cross strokes: coaches settle the edges (outside to outside, the
crossed foot touching down on its inside edge) but not which way the legs cross as the lobe
changes, so still undrawn. The flying camel: the join from a straight flight into the spin's
curve lurches, unsolved. Spread eagle and Ina Bauer: coaches put it at about 90° a foot,
helped by knees and ankles; a declared exception is the likely route, not yet built.

The evening of 18/12/2026, from Martyn's screenshots of coaches' videos and his
descriptions:

- Spread eagle (inside), Ina Bauer (the narrow inside one, weight on the front leg), outside
  Ina Bauer (LFO and RBI biting towards each other on a straight line) and the layback Ina
  Bauer. Each declares a trained skater's turnout (`turnout` on the move, turnout.mjs: must
  give a reason, at most 100°, and be used). The Ina Bauers' hips and shoulders are turned a
  little towards the travel, which steers them (Martyn).
- Crossed step in front: drawn as the forward crossover. The dances land it on all four
  edges, so it is placement, not a family of its own.
- Cross strokes: each foot crosses in front onto its outside edge; the one behind pushes on
  its outside edge only until it is under the hip, then comes round from the back (Martyn).
- Two rig capabilities: a pose may name `spine`, the middle of the back, so the torso can
  arch (the layback); a free foot may name `turnout`, which turns its knee and boot out at
  the hip. The second was the real cause of every steep free boot behind the body.
- Layback spin, the flying camel (the take-off edge a forward camel, the left leg up and
  turned out through the flight; the lurch had been speed) and, with them, the camel spin's
  entrances and the flying spin page.

Later that evening: the back spin's entrance (a right forward inside three turn, coaches).

## Next session, in Martyn's order (18/12/2026)

1. *Done 18/12/2026, on the branch:* the two-foot spin's entrance from backward crossovers.
   The crossover's own under-push follows the last cross, and the right foot comes round to
   the inside and stays down, which is the spin's arrangement (moves.js).
2. *Done 18/12/2026, on the branch:* the Biellmann spin (a layback, the catch and the pull,
   two revolutions held, opened out, wound up) and the Charlotte (the spiral folded, both
   hands on the skating leg). Authored hands now hold a blade; spin.mjs takes the Biellmann
   as the handbook's own exception to the camel, by its definition. The Besti squat is in no
   governing body's document; leave it unless Martyn says. The 'Tano and Rippon are arm
   variations, likely a variant on the Lutz page.
3. *Done 18/12/2026, on the branch:* falling and getting up. Two new contacts (rig-math.js,
   *a body on the ice*): `seat: true` on a pose and `onIce: 'knee'` on a foot, both grounding a
   pose with no reference blade. twofoot.mjs holds the hip to sitting height and the knee to
   the ice; freefoot.mjs excuses a boot going to or from a kneel; underice.mjs declares the
   kneeling toe. A hand on the ice (`ice: true` on an authored hand) followed the same
   evening, so the roll onto the knees is held by the hands; twofoot.mjs keeps a planted
   hand still and fails a low body with nothing on the ice (UNHELD).

## Drawn 19/12/2026, live

The eight edges, the four forward mohawks (the inside ones are the Salchow entrance's turn;
the outside ones are derived from it, not coach-checked), the eight changes of edge, and the
steps onto the other foot: chassés, slip chassés, steps wide, cross rolls, crossed steps
behind and the two push backs (`stepOf` in moves.js, built from the edges' own keys).

Later the same day, without Martyn (he asked for the rig changes to be made unattended):

- **Loops** (8). spin.mjs counts a full turn as a spin only on a circle of 40 cm or less;
  `--break=wideloop` and the new UNSPUN check hold it from both sides.
- **Back outside mohawks** (2): the coach-checked step forward from the spin entrances.
- **Euler combinations** (26). comboOf joins off a left landing and takes a combination as
  its first part; jumps.mjs and gen-derived.mjs name the rigs.
- **Single and double twizzles** (16). cuspAt turns a twizzle its whole count, into the lobe
  (coaches' examples: LFO and LBI anticlockwise, LFI and RFO clockwise), and draws the curl:
  the blade runs forwards along itself at A(1.5 + cos psi) + B sin psi, A and B solved so the
  curl closes on the path, integrated in the path's turning frame (turnout.mjs ICE, 0.29°).
- **Choctaws** (6 of 8), retargeted from the forward inside mohawk and the step forward.

Then, the same afternoon:

- **Turn combinations** (58): each cluster's turns joined end to start with withEntry (the
  turns' paths converted to seconds first, which was the first attempt's bug).
- **1½ and 2½ twizzles** (16): the whole turns as a twizzle and the last half as a three,
  leaning into and out of its cusp.
- **Forward power threes**: the three and the spin entrance's crossover and step forward,
  twice round.

Then, from 13:00:

- **Back inside mohawks and choctaws** (4). The step key is written in the stepped line's
  frame; the departing foot is now mirrored in its own line's frame (moves.js, retarget).
- **The held-back clusters** (48) and the bracket-cross rolls (4). lean.mjs now skips a
  three's apex frame and turnout.mjs widens its apex skip to two frames, where a turn joined
  into a longer run was sampled at points its own page never reaches; the check on the ice
  still holds every turn's grip.
- **Drills**: five-step mohawk (Learn to Skate USA's chart; the cross behind is the back
  crossover's own LBI-RBO-LBI), three turns at the top (unhopped), jump into back spin (an
  Axel into the spin's tightening edge, with a quarter-second edge between to carry the rate
  of turn), and jump repeat patterns (once round, with the toe loop).

Then, at Martyn's go-ahead after checking coaches' material:

- **The Lutz entrance's mohawk corrected.** October read Kori Ade's "right forward mohawk" as
  an outside one; every coach's Lutz entrance found uses a forward inside mohawk (Ade's
  traditional pattern; Sheila Thelen's mohawk and push back to the back outside take-off edge).
  Now: crossovers, step forward onto LFO, change of edge onto LFI, the LFI mohawk onto RBI and
  the push back onto LBO, swept on one wide curve into the Lutz's long edge. Changes the Lutz
  and double Lutz from crossovers.
- **The hop around** in three turns at the top (Chris Conte: hop at the cusp, heel to toe, the
  free leg to the side; lands on the three's own edge). The drill's "hopped three turn" was
  not a coaches' name; it is "hop around" now.

Still left, none of it drawing work that needs a rig change:

- **Undrawn by design**: edge warm-up (its parts do not join without a made-up transition),
  Russian stroking (no fixed chart), perimeter stroking (a lap is too long to play). Cross-stroke circles
  are drawn forwards and backwards (19/12/2026). Power pull lengths and the change-of-edge pull diagonals drawn 19/12/2026.
- *Done 19/12/2026:* the body in the overhead view, and the crown of the head measured into the
  profile views' height (it was cut off the rear view of the inside three turns and 2,690 other
  frames). framing.mjs now measures the body, not the stick figure.
- **Coach review** of the 19/12 moves; the derived ones first (outside mohawks, choctaws, the
  steps onto the other foot, twizzles, the hop around).
- *Done 19/12/2026, evening:* the 'Tano and Rippon as an Arms row on the Lutz and double Lutz
  drawings (moves.js ARMS, `<id>~tano`), the arch drawn as one curve through the waist
  (body-frame.js), and drawn.mjs holding the 38 tracing-only pages to a declared reason.

English Style waits: it is no longer practised (Martyn, 18/12/2026). Still undrawn by design:
the choreographic spin and sequences (no one pose). 

## Also on the list, unordered

- **Competition dance elements** *Done 17/12/2026, with the ice dance watcher's guide.*
- **Scoring for watchers** *Done 17/12/2026, on the two watching pages.*
- **English Style skating**, once the guides are complete (Martyn, 17/12/2026). Build it from
  what the National Skating Association and the English Style clubs publish.
- **A watching page for ice dance** *Done 17/12/2026*: seven element pages in an Ice dance
  section on the Dance tab, couple formations on the synchro rink, the Golden Waltz, and
  `watching/ice-dance/`, from ISU 2795, 2797, 2798 and 2803. BIS allows
  same-sex couples in every ice dance event from 2026/27.
- **Pairs and dance tests** *Done 23/12/2026:* ten BIS dance levels (National 1 to 8, Gold Bar, Gold
  Star), eight US pattern dance levels, and one page each for the US free dance and pair tests, held to
  the documents by `tools/dance-tests.mjs`. Still open: the US season charts for pairs and free dance (their
  site refuses automated reading), BIS pairs criteria (none found published), and pages for two BIS
  dances, the 22 Step and the Novice Waltz. *Done 23/12/2026* but for the Novice Waltz, whose steps have not been found, and the 22 Step's beats and lead's steps.
  No published steps were found for these two: British Ice Skating's ice dance officials would have the sheets.
- **Equipment** *Done 04/10/2026: `/kit/` (blade, boot, care), the rocker and the hollow drawn by `BladeRocker` and `BladeHollow`.* (04/10/2026, from reading adultsskatetoo.com's guides for gaps). The
  guide has nothing on kit. First the blade's rocker, drawn from the geometry the rig
  already stands on (`blade.mjs`): the curve along the blade, the sweet spot, where a
  spin and a back edge sit on it, where the pick begins. Then prose: boots (fit, and why
  too stiff stops the knee bending), and care (guards on and off the ice, soakers, drying,
  sharpening and the hollow). The questions of a skater's first month.
- **Off-ice training** *Done 04/10/2026: nine entries at `/off-ice/`, each element page lists the entries that name it, `tools/office.mjs` holds both directions.* In the empty `conditioning` collection. What makes it ours is the
  link to the ice: each exercise names the elements it prepares (a floor waltz jump for
  the takeoff, a held landing position, spin-position balance and spotting), the way the
  basics name what they lead to. Generic strength, stretching and cardio are better
  covered elsewhere and are at most a line. Read US Figure Skating's off-ice training
  page first. Warm-up and landing safety stated plainly, with no injury advice.
- **Coach review.** The "not checked by a coach yet" notice is on every page. Closing it is
  people, not pages; a fuller guide makes it easier to ask.

## Standing rule: brand-agnostic

No product, model or maker is named or recommended anywhere in the guide (Martyn,
04/10/2026). Equipment pages say what a rocker, a pick or a hollow does, never which blade
has one. If a brand ever sponsors the site, it gets a badge spot for its logo and nothing
in the content changes.

## Standing rule: coaches' pages are a check, not a source

Coaches' public pages and videos may be read to check a pose or a piece of technique, the way
a coach would correct it at the rink (Martyn, 04/10/2026). Take the base guidance only: no
wording, no quotes, no names, nothing that would need attribution. What changes in the guide
is written in its own words, and the rig carries the number.

## Small and ready

- **Share images** *Done 18/12/2026: `tools/share.mjs`, committed cards, redrawn when a page's heading, description or first figure changes.*
- **IndexNow on deploy**, once content changes weekly. The key file is already published.
- **The Facebook username**: swap the numeric Page address in `SOCIAL` (`src/lib/site.js`)
  for `facebook.com/figureskatingguide` once Facebook grants it.
- **A manual accessibility pass**: keyboard order and VoiceOver on a phone, which
  `tools/a11y.mjs` cannot do.
