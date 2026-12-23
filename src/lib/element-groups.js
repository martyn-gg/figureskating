/* HOW THE ELEMENTS PAGE GROUPS ITSELF, lifted out of the page on 19/09/2026 so
   that the hub and the per-kind pages can share one derivation.

   Martyn: the elements page is a long wall of links. It was 149 KB and 306 of them
   across nine sections, which is the wrong thing to hand someone on a phone, in
   gloves, at a rink — exactly the reader docs/style.md describes. So the page
   became an index and each section became its own page, and this is the part both
   of them need.

   Nothing here is new: it is the frontmatter that was already in the page, taking
   the collection as an argument instead of fetching it. Two pages computing their
   own groups would be two answers to "what is a twizzle family", and the second
   one would go stale. */
import { label, exitState, describeEdge, chainStates, clusterOf, TURNS, STEPS, TRANSITIONS, TWIZZLES, ALL_TURNS, ALL_COMBOS } from './skating.js';

/* LISTS ARE IN THE ORDER A SKATER LEARNS THEM — 02/10/2026, Martyn: review the list
   orders and present in learning order anything that should be.

   WHERE THE SYLLABUS CAN SAY, IT SAYS. An element's place is the first British Ice
   Skating exercise that asks for it: the Skills level, then the exercise's number
   within the level. A family (a turn, a transition, a cluster) takes its earliest
   member's place. Nothing here is written by hand, so an exercise added tomorrow
   reorders the lists by itself. Ties keep the model's own order; anything no exercise
   asks for goes after everything that one does.

   WHERE IT IS SILENT, THE ORDER IS A PEDAGOGICAL CLAIM AND IS WRITTEN DOWN, in LEARN,
   with the same rule as SECTION_RANK below: an element of these kinds that LEARN does
   not name throws, so a new basic is a build failure and not a quietly misplaced line.
   - Basics, jumps and spins were set again on 23/12/2026 (Martyn: the order grading or a
     coach would recommend), from the level at which each programme in src/data/grades first
     names the element, and the published Learn to Skate USA Free Skate levels above Basic 6:
       Basic 6      bunny hop, one-foot spin, spiral
       Pre-Free     mazurka, waltz jump
       Free Skate 1 half flip, toe loop; side toe hop and ballet jump as bonus
       Free Skate 2 half Lutz, Salchow, first back spin
       Free Skate 3 loop, back spin
       Free Skate 4 half loop (Euler), flip, sit spin, forward to back upright spin; split,
                    stag and falling leaf as bonus
       Free Skate 5 Lutz, camel
       Free Skate 6 Axel, camel-sit combination, layback, attitude or cross-foot spin
     https://ice-blog.riedellskates.com/figure-skating-levels-free-skate-1-6/
     KiwiSkate agrees on the toe loop before the Salchow. Skate Canada's STAR and British
     Ice Skating's National levels put the flying entries after the combination spin.
     No programme here places the walley, the tango stop, the back outside edge stop, the
     butterfly, the illusion or the Biellmann; those are the guide's own judgement, by
     what each is built on. Verified against a coach: NO.
   - The small jumps are kind `basic` and carry `section: jump`, so they are listed with
     the jumps they lead to.
   - Positions: the teapot (a Learn to Skate glide), the extended edge (Skills 1), the
     spiral, then the spread eagle and Ina Bauer (Skills 3), then what no test asks for. */
export const LEARN = {
  basic: ['falling-and-getting-up', 'marching', 'two-foot-glide', 'dip', 'swizzle', 'backward-wiggles', 'snowplough-stop',
    'scooter-pushes', 'one-foot-glide', 'backward-two-foot-glide', 'backward-swizzle', 'two-foot-turn', 'two-foot-hop',
    'forward-stroking', 'half-swizzle-pumps', 'slalom', 'two-foot-change-of-edge', 'backward-one-foot-glide', 'backward-snowplough-stop',
    'backward-half-swizzle-pumps', 'backward-stroking', 'backward-slalom', 'backward-two-foot-turn',
    't-stop', 'hockey-stop', 'pivot', 'drag', 'tango-stop', 'back-outside-edge-stop',
    'power-change-of-edge-pulls', 'cross-strokes', 'power-pulls'],
  jump: ['bunny-hop', 'tap-toe-jump', 'mazurka', 'waltz-jump', 'ballet-jump', 'side-toe-hop', 'half-flip', 'toe-loop', 'half-lutz',
    'salchow', 'loop', 'toe-walley', 'euler', 'flip', 'falling-leaf', 'stag-jump', 'split-jump', 'lutz', 'walley', 'axel',
    'double-salchow', 'double-toe-loop', 'double-loop', 'double-flip', 'double-lutz', 'double-axel'],
  spin: ['two-foot-spin', 'upright-spin', 'back-spin', 'sit-spin', 'camel-spin', 'change-of-foot-spin', 'combination-spin',
    'cross-foot-spin', 'attitude-spin', 'layback-spin', 'flying-spin', 'flying-camel-spin', 'flying-sit-spin',
    'butterfly', 'illusion', 'biellmann-spin', 'choreographic-spin'],
  position: ['teapot', 'extended-edge', 'spiral', 'backward-spiral', 'spread-eagle', 'ina-bauer', 'outside-ina-bauer', 'catch-foot-spiral', 'charlotte', 'hydroblade', 'knee-slide', 'hip-slide'],
  step: ['slip-step', 'progressive', 'swing-roll', 'crossed-step-in-front'],
  sequence: ['step-sequence', 'choreographic-sequence'],
  /* The holds in the order U.S. Figure Skating's rule 8107 builds them: the Kilian
     first because the first dances are skated in it, then its mirror, then the
     closed hold and the two holds made from it, then hand in hand. */
  /* The pairs families in the order the roadmap set them (docs/roadmap.md, 04/10/2026):
     lifts, the twist, throws, death spirals, pair spins. A watcher's order, not a
     learner's: nobody is taught these from this guide. */
  pair: ['pair-lift', 'twist-lift', 'throw-jump', 'death-spiral', 'pair-spin'],
  /* The synchro families, the shapes first and the intersection first of them, the
     element a television viewer knows synchro by (17/12/2026). */
  /* The competition ice dance elements, in the order the free dance lists them
     (2795, 17/12/2026), the rhythm dance's own elements after. */
  icedance: ['dance-lift', 'dance-spin', 'dance-step-sequence', 'one-foot-turns-sequence',
    'dance-twizzles', 'dance-choreographic-elements', 'pattern-dance-element'],
  synchro: ['synchro-intersection', 'synchro-block-line', 'synchro-circle-wheel', 'synchro-pivoting', 'synchro-travelling', 'synchro-no-hold', 'synchro-twizzles-spins', 'synchro-lifts-pairs'],
  hold: ['kilian-hold', 'reversed-kilian-hold', 'closed-hold', 'open-hold', 'outside-hold', 'hand-in-hand-hold'],
  /* In British Ice Skating's pattern dance order, National 1 to Gold Star, then the
     U.S. Figure Skating dances British Ice Skating does not test. */
  dance: [
    'novice-foxtrot', 'rhythm-blues', 'dutch-waltz', 'canasta-tango', 'baby-blues', 'festival-cha-cha', 'fiesta-tango',
    'golden-skaters-waltz', 'cha-cha', 'riverside-rhumba', 'hickory-hoedown', 'festival-quickstep',
    'willow-waltz', 'swing-dance', 'foxtrot', 'fourteenstep', 'british-waltz', 'twenty-two-step', 'rocker-foxtrot',
    'european-waltz', 'blues', 'silver-samba', 'american-waltz', 'tango', 'kilian',
    'quickstep', 'argentine-tango', 'starlight-waltz', 'paso-doble', 'rhumba',
    'cha-cha-congelado', 'westminster-waltz', 'viennese-waltz', 'yankee-polka', 'tango-romantica', 'tea-time-foxtrot',
    'ravensburger-waltz', 'finnstep', 'midnight-blues', 'golden-waltz', 'austrian-waltz', 'ten-fox'
  ],
};
const handRank = e => {
  const k = sectionOf(e.data);
  /* A jump combination sits where comboAt's ALL_COMBOS puts it: singles, then doubles,
     each first jump in learning order. Keyed on what the page is, not its name. */
  if (k === 'combo') {
    const c = e.data.combo;
    const i = ALL_COMBOS.findIndex(x => x.first.key === c?.first && x.second.key === c?.second
      && (x.third?.key ?? null) === (c?.third ?? null) && x.count === c?.count);
    if (i < 0) throw new Error(`element-groups: the combination "${e.data.name}" is not in ALL_COMBOS`);
    return i;
  }
  const list = LEARN[k];
  if (!list) return null;
  const i = list.indexOf(e.id);
  if (i < 0) throw new Error(`element-groups: "${e.id}" has no place in LEARN.${k}. ` +
    'Give it one in src/lib/element-groups.js so it is ordered deliberately.');
  return i;
};

/* The first exercise asking for each element, as level * 100 + exercise number. */
export function syllabusRank(exercises = []) {
  const first = new Map();
  for (const x of exercises) {
    const m = /skills-(\d+)/.exec(x.data.test.id);
    if (!m) continue;
    const at = Number(m[1]) * 100 + x.data.order;
    for (const r of x.data.elements) if (!first.has(r.id) || first.get(r.id) > at) first.set(r.id, at);
  }
  const NONE = 1e6;
  const ofElement = id => first.get(id) ?? NONE;
  const ofFamily = (els, pred) => Math.min(NONE, ...els.filter(pred).map(e => ofElement(e.id)));
  return { ofElement, ofFamily, NONE };
}

export function elementGroups(elements, exercises = []) {
  const R = syllabusRank(exercises);
  const byLearn = (rank, keys) => keys.map((k, i) => [k, rank(k), i])
    .sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0]);


  /* The eight entry edges in the order the notation reads: foot, then direction,
     then edge. Generated rather than listed, like everything else here. */
  const STATES = ['L', 'R'].flatMap(foot =>
    ['F', 'B'].flatMap(dir => ['O', 'I'].map(edge => ({ foot, edge, dir }))));

  const famRank = k => R.ofFamily(elements, e => e.data.kind === 'turn' && e.data.turn === k);
  const TURN_KEYS = byLearn(famRank, Object.keys(TURNS));
  const STEP_KEYS = byLearn(famRank, Object.keys(STEPS));

  /* Look an element up by what it *is*, not by a constructed slug — so a file
     renamed by hand does not silently drop out of the table. */
  /* A plain edge is kind `edge`, not anything with an entry and no turn: until
     04/10/2026 the Edges grid's LBI linked to the camel spin and its RBO to the extended
     edge, as did the entry column of both turn tables, and tools/crumbs.mjs found it
     on its first run. */
  const find = (s, turn) => elements.find(e =>
    e.data.entry && label(e.data.entry) === label(s) && (e.data.turn ?? null) === turn
    && (turn !== null || e.data.kind === 'edge'));

  const EDGE_ROWS = [['F', 'O'], ['F', 'I'], ['B', 'O'], ['B', 'I']];
  const ROW_WORD = { FO: 'forward outside', FI: 'forward inside',
                     BO: 'backward outside', BI: 'backward inside' };

  /* Transitions get the same treatment as clusters: grouped by what they are, with
     a chip for each edge they can begin on. Not all of them begin on all eight. */
  const transitions = elements.filter(e => e.data.kind === 'transition');
  const transitionGroups = byLearn(k => R.ofFamily(transitions, e => e.data.turn === k), Object.keys(TRANSITIONS))
    .map(k => ({
      key: k,
      def: TRANSITIONS[k],
      entries: STATES.map(s => ({ s, el: transitions.find(e =>
        label(e.data.entry) === label(s) && e.data.turn === k) })),
    }))
    .filter(g => g.entries.some(e => e.el));

  /* Twizzles get chip rows too, grouped by rotation count. Every one of the eight
     edges can be twizzled from, so unlike the transitions none of these rows is
     short. */
  const twizzles = elements.filter(e => e.data.kind === 'twizzle');
  const twizzleGroups = Object.keys(TWIZZLES)
    .map(k => ({
      key: k,
      def: TWIZZLES[k],
      entries: STATES.map(s => ({ s, el: twizzles.find(e =>
        label(e.data.entry) === label(s) && e.data.turn === k) })),
    }))
    .filter(g => g.entries.some(e => e.el));

  /* Clusters, grouped by which cluster they are rather than which edge they start
     from — eight rows of eight links reads on a phone, an 8 x 8 matrix does not. */
  const combos = elements.filter(e => e.data.kind === 'combination');
  const comboGroups = [...new Map(combos.map(e => [e.data.turns.join('-'), e.data.turns])).values()]
    .sort((a, b) => a.length - b.length || a.join().localeCompare(b.join()))
    .map((t, i) => [t, R.ofFamily(combos, e => e.data.turns.join('-') === t.join('-')), i])
    .sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0])
    .map(turns => ({
      turns,
      key: clusterOf(turns)?.name ?? turns.join('-'),
      entries: STATES.map(s => ({
        s, el: combos.find(e => label(e.data.entry) === label(s) && e.data.turns.join('-') === turns.join('-')),
      })),
    }));

  const rest = elements
    .filter(e => !['edge', 'turn', 'twizzle', 'transition', 'combination'].includes(e.data.kind))
    .map(e => [e, handRank(e), R.ofElement(e.id)])
    .sort((a, b) => (a[1] ?? 1e6) - (b[1] ?? 1e6) || a[2] - b[2] || a[0].data.name.localeCompare(b[0].data.name))
    .map(x => x[0]);
  /* ORDER THE REMAINING KINDS RATHER THAN LETTING THEM FALL OUT OF `rest`, which is
     sorted by element NAME and so orders its kinds by whichever happens to sort first.
     That was harmless while the remainder was jumps and positions. It stopped being
     harmless on 19/09/2026, when the basics arrived and landed BELOW the jumps: the
     floor of the guide, printed last. `basic` is named first here and everything else
     keeps the order it had.

     This is not the page's ordering question, which is still open and still belongs to
     docs/gaps-competition.md — whether a section's place should be decided by whether
     its elements appear in a test the guide holds. Under that rule the basics would
     move again, and further up. This is only the floor not being the footer. */
  /* Was `KIND_ORDER = ['basic']` with everything else keeping the order an
     alphabetical sort of element names happened to give it. SECTION_RANK below
     now orders every section, including these, so ordering them again here
     would be a second answer to the same question. Left unsorted on purpose:
     SECTIONS sorts them. */
  const KIND_ORDER = [];
  const restKinds = [...new Set(rest.map(e => sectionOf(e.data)))];

  const nEdges = elements.filter(e => e.data.kind === 'edge').length;
  const nTurns = elements.filter(e => e.data.kind === 'turn').length;

  /* ONE LIST DRIVES BOTH THE CONTENTS STRIP AND THE HEADINGS BELOW — 30/08/2026,
     Martyn: the page is very long and the jumps are at the bottom of it.

     A hand-written strip would be a second statement of what this page contains, and
     the last thing in this repository that stated its own contents by hand was the
     featured filter that silently absorbed twenty-four twizzles. So the strip is
     derived from the same counts the sections are, an empty section cannot appear in
     it, and a kind added tomorrow appears in both without anyone remembering to.

     Order is deliberately NOT changed here. What should decide it is whether an
     element appears in a test the guide holds — docs/gaps-competition.md sets that
     out, and it is a bigger change than a contents strip. Until then the strip is
     what makes the bottom of the page one tap away instead of a scroll. */
  const oneFoot = elements.filter(e => e.data.kind === 'turn' && TURN_KEYS.includes(e.data.turn));
  const twoFoot = elements.filter(e => e.data.kind === 'turn' && STEP_KEYS.includes(e.data.turn));
  const KIND_LABEL = sectionLabel;

  /* THE ORDER OF THE SECTIONS IS THE ORDER A SKATER MEETS THEM — 19/09/2026,
     Martyn: these should be ordered properly, with basics at the top and then
     moving through the others in a logical order according to a skater's
     learning. Until now the first six were in the order they happened to be
     written and the rest fell out of an alphabetical sort of element NAMES, so
     the floor of the guide printed below the jumps.

     Why this order. You cannot hold an edge before you can push and glide, so
     the basics come first. The eight edges are next because everything after
     them is a way of leaving one. Transitions join edges together and are the
     first thing a skater does with two of them. Turns come after that, one foot
     before two, because a three turn is taught before a mohawk and both before
     brackets, rockers and counters. Twizzles are turns that travel and want the
     turns first. Clusters are runs of what has come before, so they cannot come
     before it. Then held positions, which need a secure edge and nothing else,
     and last the free skating half: jumps, then spins.

     THIS IS A PEDAGOGICAL CLAIM AND CANNOT BE DERIVED. What the guide already
     derives is which sections EXIST; what no data here knows is which is taught
     first. So it is written down — and written as a rank per id rather than as
     a list of what to show, because a list of what to show is how twenty-four
     twizzles once fell through the home page's featured filter and landed
     amongst the jumps. A section with no rank is not quietly sorted last: it
     throws, so that the kind added tomorrow is a build failure and not a
     silently misplaced heading.

     docs/gaps-competition.md proposes a different key for a different job —
     whether an element appears in a test the guide holds — which decides which
     TAB a section belongs on. That is orthogonal to this and still open. */
  const SECTION_RANK = {
    /* A STEP SITS BETWEEN THE TRANSITIONS AND THE TURNS — 20/09/2026, with the slip
       step, the first element of a kind the enum has carried from the beginning with
       nothing in it. A transition is how you get from one edge to the next; a step is
       a way of moving that changes neither. Both come before a skater turns. */
    basic: 1, edges: 2, transitions: 3, step: 4, 'one-foot': 5, 'two-foot': 6,
    position: 7, jump: 8,
    /* JUMP COMBINATIONS FOLLOW THE JUMPS — 04/10/2026. A combination is two of them. */
    combo: 9, spin: 10,
    /* CLUSTERS AND TWIZZLES MOVED BELOW THE SPINS — 23/12/2026. Every programme in the guide
       names a spiral, a waltz jump and a one-foot spin before it names a twizzle: Learn to
       Skate USA has the spiral, a first jump and a first spin by Basic 6, and U.S. Figure
       Skating's first twizzle is at Pre-Silver. British Ice Skating's Skills tests ask for
       a held position at 1, a cluster at 2 and a twizzle at 3. */
    clusters: 11, twizzles: 11.5,
    /* SEQUENCES COME LAST — 03/10/2026. A step or choreographic sequence is a run of
       everything above it, so it cannot be met before what it is made of. */
    sequence: 12,
    /* DANCE IS ITS OWN DISCIPLINE and its own tab, so its place here only decides
       where it sits on the all-elements page: after everything a singles skater
       meets. The holds come first, because every dance names one. */
    hold: 13,
    dance: 14,
    /* PAIRS — 17/12/2026. Its own tab, like dance, and after it on the all-elements page:
       a watcher's guide to a discipline, read after everything a single skater meets. */
    icedance: 14.5,
    pair: 15,
    synchro: 16,
  };
  const rankOf = id => {
    const r = SECTION_RANK[id];
    if (r === undefined) throw new Error(
      `elementGroups: the section "${id}" has no place in SECTION_RANK. ` +
      'Give it one in src/lib/element-groups.js — a new kind must be ordered ' +
      'deliberately rather than landing at the bottom of the page unnoticed.');
    return r;
  };

  /* WHICH SECTION A PAGE IS IN IS ONE RULE, sectionOf below, and the counts come
     from it — 04/10/2026, with the breadcrumbs, which ask the same question from
     the element's side. Two answers would let a crumb point at a section that does
     not list the page; tools/crumbs.mjs checks the built pages both ways. */
  const counted = new Map();
  for (const e of elements) { const id = sectionOf(e.data); counted.set(id, (counted.get(id) ?? 0) + 1); }
  const SECTIONS = [...counted].map(([id, n]) => ({ id, label: sectionLabel(id), n }))
    .filter(s => s.n > 0).sort((a, b) => rankOf(a.id) - rankOf(b.id));
  return { STATES, TURN_KEYS, STEP_KEYS, find, EDGE_ROWS, ROW_WORD, transitions, transitionGroups, twizzles, twizzleGroups, combos, comboGroups, rest, KIND_ORDER, restKinds, nEdges, nTurns, oneFoot, twoFoot, KIND_LABEL, SECTIONS };
}

/* WHICH SECTION AN ELEMENT BELONGS TO, AND WHAT THAT SECTION IS CALLED — 04/10/2026,
   for the breadcrumb on every element page (Martyn: give every page the holds' crumb).
   The six bespoke sections are named here; every other kind is its own section, which
   is how restKinds has always worked. A turn whose key is in neither TURNS nor STEPS
   throws: it would otherwise be listed nowhere and crumbed somewhere. */
const BESPOKE = { edge: 'edges', twizzle: 'twizzles', transition: 'transitions', combination: 'clusters' };
export function sectionOf(d) {
  if (d.section) return d.section;
  if (d.kind === 'turn') {
    if (TURNS[d.turn]) return 'one-foot';
    if (STEPS[d.turn]) return 'two-foot';
    throw new Error(`sectionOf: the turn "${d.turn}" is in neither TURNS nor STEPS`);
  }
  return BESPOKE[d.kind] ?? d.kind;
}
const SECTION_LABEL = {
  edges: 'Edges', 'one-foot': 'One-foot turns', 'two-foot': 'Two-foot turns', twizzles: 'Twizzles',
  transitions: 'Transitions', clusters: 'Clusters', position: 'Positions', dance: 'Pattern dances',
  combo: 'Jump combinations', synchro: 'Synchro elements', icedance: 'Ice dance elements',
};
export const sectionLabel = id => SECTION_LABEL[id] ?? `${id.charAt(0).toUpperCase()}${id.slice(1)}s`;

/* WHAT EACH SECTION IS, IN ONE LINE. The hub prints these as the card subtitles
   and each section page prints its own as the page subtitle, so a reader meets the
   same sentence whichever way they arrive. Keyed on the section id that SECTIONS
   above already generates, so a kind added tomorrow gets a card with no line
   rather than no card — visible, and not silently missing. */
export const SECTION_NOTE = {
  edges:       'The eight plain edges. Three letters each: foot, direction, edge.',
  'one-foot':  'Threes, brackets, rockers and counters: half a turn on one blade.',
  'two-foot':  'Mohawks and choctaws, which change foot as well as direction.',
  twizzles:    'Turns that travel, by rotation count.',
  transitions: 'Getting from one edge to the next: crossovers, chassés, cross rolls, changes of edge, and the step wide and push back the Skills tests ask for.',
  clusters:    'Turns run together, where each one\'s exit is the next one\'s entry.',
  step:        'The slip step, the progressive and swing roll, and the crossed step in front.',
  basic:       'The first things on the ice: the push, the glide, the swizzle, the stop, the two-foot turn, in the order they are usually learned.',
  jump:        'From the bunny hop to the double Axel, in the order they are usually learned.',
  combo:       'Jumps joined edge to edge: a toe loop or a loop after any jump, or a Salchow or flip through an Euler.',
  position:    'Held shapes: the spiral, the teapot, the extended edge.',
  spin:        'From the two-foot spin to the flying spins, in the order they are usually learned.',
  sequence:    'Step sequences and choreographic sequences: runs of turns, steps and movements judged as one element.',
  hold:        'How the two partners hold each other: where each stands, which way each faces, and where every hand goes.',
  dance:       'Pattern dances: set steps to set music, each step an edge held for a count of beats.',
  icedance:    'Competition ice dance as a watcher sees it: the lifts, the dance spin, step sequences, twizzles and the choreographic elements a couple skates in the rhythm dance and free dance.',
  synchro:     'Synchronized skating as a watcher sees it: a team of up to sixteen making shapes on the ice, and how to tell each element from the stands.',
  pair:        'Pair skating as a watcher sees it: the lifts, the twist, throws, death spirals and pair spins, and how to tell each from the stands.',
};

/* THE ONE TAUGHT FIRST — 19/09/2026, Martyn: a link to "a three turn" should land
   on one, not on a chart.

   Derived rather than listed, the way the front page already picks "the first edge
   a skater is taught, found by what it is rather than by a slug". Forwards before
   backwards, outside before inside, and the left foot first because the guide
   already assumes an anticlockwise rotator on every jump page. A clockwise rotator
   is one entry away, which is what the selector on the element page is for, and the
   page says so rather than leaving it silent. */
const TEACH = { dir: 'FB', edge: 'OI', foot: 'LR' };
export const teachRank = e => e && e.entry
  ? TEACH.dir.indexOf(e.entry.dir) * 4 + TEACH.edge.indexOf(e.entry.edge) * 2 + TEACH.foot.indexOf(e.entry.foot)
  : 99;
export const canonicalOf = els =>
  els.filter(Boolean).slice().sort((a, b) => teachRank(a.data) - teachRank(b.data))[0];

/* WHICH FAMILY AN ELEMENT BELONGS TO — the same movement from a different entry
   edge. A cluster is its chain of turns, a turn or transition or twizzle is its
   turn key, a plain edge is just an edge. Everything else is alone: there is one
   Axel and one spiral, and a selector offering to move between variations of them
   would be offering nothing. */
export const familyOf = d =>
  d.turns ? `turns:${d.turns.join('-')}`
  : d.turn ? `turn:${d.turn}`
  : d.kind === 'edge' ? 'edge'
  : null;
