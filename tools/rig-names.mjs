/* A `rig:` NAMES A REAL MOVE, AND EVERY MOVE IS PUBLISHED OR DECLARED — 20/09/2026.

   `rig:` has been `z.string().optional()` since it was added, with nothing anywhere
   checking that the string names anything at all. Eighteen pages carry one and all
   eighteen are right today, so this begins life as a tripwire — and Session 19 found
   two tripwires in this repository that had already fired unread, which is why the bar
   for wiring one into the build rather than into a page is now very low.

   IT IS NOT ONLY A TRIPWIRE. `BodyFrame.astro` wraps its whole figure in `{m && (...)}`,
   so a `rig:` that names nothing renders NOTHING: no figure, no warning, no build
   failure. `drawn.mjs` catches that only on a page whose sole picture is the rig. On any
   page that also has an `entry` or a `trace`, the EdgeDiagram keeps drawing and the rig
   goes missing in silence — which is drawn.mjs's own confession, one field along:
   "every rigged page until today also had an entry edge and therefore an EdgeDiagram
   to find". A pattern that has never met a case has never been tested in it.

   THE EXPECTATION COMES FROM THE MODEL, NOT FROM THE CONTENT. What moves exist is
   `Object.keys(MOVES)`, imported from moves.js; what the pages claim is read off the
   frontmatter without a build. Neither side knows about the other today, and that is
   precisely the fault.

   ASSERTED FROM BOTH SIDES, because an exemption that only excuses is the hole this
   repository keeps finding in its own checkers. A page may not name a move that does
   not exist; and a move that exists must be named by a page, or be declared in
   `unpublished` below WITH its reason — and a declared move that gains a page FAILS,
   because then the reason has gone stale and the list is lying about the model. That
   second assertion is the one with teeth. It is what would have said out loud that the
   teapot had been rigged since Session 01 with no element page pointing at it, and that
   `spiralCheck` has been in the same state since Session 06.

   DUPLICATES ARE REPORTED, NOT FAILED. Two pages mounting one move is a judgement call,
   the same one docs/style.md already makes about a crossover and a chassé drawing one
   tracing — so it prints with numbers and a person decides.

   Frontmatter by regex, deliberately, so this runs in the bridge VM where `astro build`
   cannot: it imports moves.js and nothing that reaches astro.config.mjs.

   Broken on purpose:

       --break=ghost   slip-step's rig repointed at a move that does not exist ... 2
       --break=orphan  toePick dropped from the declaration ..................... 1
       --break=stale   waltz declared unpublished while its page names it ....... 1

   The ghost counts two because the two assertions interlock: a page pointed at a name
   that does not exist ALSO leaves the move it used to name with nothing pointing at it.
   Worth knowing, because it means a typo is caught twice over and from both directions.

       node tools/rig-names.mjs
       node tools/rig-names.mjs --break=ghost|orphan|stale
*/
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MOVES, PAIRS, CARRIED } from '../src/lib/moves.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ELEMENTS = join(ROOT, 'src/data/elements');
const BREAK = (/--break=([\w-]+)/.exec(process.argv.join(' ')) || [])[1];

/* move key → why no element page names it. Remove an entry when a page gains the rig.
   Each reason says what the GUIDE lacks, not what a skater cannot do — drawn.mjs's rule
   for its own list, and the same reason: the entry has to go stale visibly. */
const unpublished = {
  twoFoot:     'a two-foot EDGE on a lobe, and the guide has no element page for one. '
             + 'skills-1-exercise-4 names that gap in notCovered; two-foot-glide is a '
             + 'straight line and draws its own trace. Reachable on /rig.',
  toePick:     'the probe for a pick pinned to the ice (Session 29): glide, sink, pick, '
             + 'ride past, release. Not an element: the toe loop is what will mount a pick, '
             + 'and it needs its own keys from the loop. The pivot needs the reference '
             + 'blade circling a pinned pick, which pinRuns does not allow yet.',
  spiralCheck: 'the spiral with its arms checked, cloned from MOVES.spiral rather than '
             + 'authored — a variation of one element, not a second one. The spiral '
             + 'page mounts `spiral`.',
  /* The two halves of a pair are mounted together by a pair scene (docs/spec-pairs.md),
     never alone, and no page mounts the pivot figure yet. 17/12/2026. */
  pivotFigureLead:   'half of PAIRS.pivotFigure, the novice pivot figure; drawn as a pair, '
                   + 'not alone, and no element page mounts a pair yet.',
  pivotFigureFollow: 'half of PAIRS.pivotFigure, the novice pivot figure; drawn as a pair, '
                   + 'not alone, and no element page mounts a pair yet.',
  /* The wrong-edge takeoffs, 18/12/2026: drawn beside the correct jump by ErrorFrame,
     which reads `errorOf` off the page's own rig, so no page names them directly. */
  backCamelSpin:  'the back camel, built 18/12/2026 as the flying camel\'s landing; no page is a back camel spin on its own, and the flying camel is not drawn yet.',
  toeLoopQuarter: 'the toe loop a quarter short, an error ("q"); ErrorFrame on the toe loop page draws it.',
  toeLoopUnder:   'the toe loop under-rotated, an error ("<"); ErrorFrame on the toe loop page draws it.',
  toeLoopDown:    'the toe loop downgraded, an error ("<<"); ErrorFrame on the toe loop page draws it.',
  lutzWrongEdge: 'the Lutz taken off LBI, an error ("e"), not an element; ErrorFrame on the '
               + 'Lutz page draws it beside the correct jump.',
  flipWrongEdge: 'the flip taken off LBO, an error ("e"), not an element; ErrorFrame on the '
               + 'flip page draws it beside the correct jump.',
};
if (BREAK === 'orphan') delete unpublished.toePick;
if (BREAK === 'stale')  unpublished.waltz = 'a deliberately stale declaration';

/* ── what the pages claim, off the frontmatter without a build ───────── */
const front = p => {
  const m = /^---\n([\s\S]*?)\n---/.exec(readFileSync(p, 'utf8'));
  return m ? m[1] : '';
};
const claims = [];
/* PRACTICE DRILLS MOUNT MOVES TOO — 10/10/2026, Session 37. A drill page's `rig:` is a
   claim exactly as an element's is, and the drills' moves (alternatingThrees, first) are
   named by nothing else. Read both, and say which a claim came from. */
const DRILLS = join(ROOT, 'src/data/drills');
const pages = [...readdirSync(ELEMENTS).filter(n => n.endsWith('.md')).sort().map(f => [ELEMENTS, f, '']),
               ...readdirSync(DRILLS).filter(n => n.endsWith('.md')).sort().map(f => [DRILLS, f, 'drills/'])];
for (const [DIR, f, pre] of pages) {
  const slug = pre + f.replace(/\.md$/, '');
  /* `alsoRig` is a second figure on the same page (Session 30, forward stroking's T),
     and it is a claim exactly as `rig` is. */
  for (const [, field, val] of front(join(DIR, f)).matchAll(/^(rig|alsoRig):\s*(.+)$/gm)) {
    const rig = val.trim().replace(/^["']|["']$/g, '');
    claims.push({ slug, rig: BREAK === 'ghost' && slug === 'slip-step' && field === 'rig' ? 'slipStepp' : rig });
  }
  /* A PAIR IS A CLAIM ON BOTH ITS MOVES — 17/12/2026, docs/spec-pairs.md. A page's `pair:`
     names an entry in PAIRS, and the page mounts the lead's move and the follow's. A pair
     that does not exist is a ghost like any other. */
  for (const [, val] of front(join(DIR, f)).matchAll(/^pair:\s*(.+)$/gm)) {
    for (const one of val.split(',')) {
      const id = one.trim().replace(/^["']|["']$/g, ''), P = PAIRS[id];
      if (!P) { claims.push({ slug, rig: `PAIRS.${id}` }); continue; }
      claims.push({ slug, rig: P.lead });
      /* A lifted or thrown follow is in CARRIED, not MOVES (23/12/2026). */
      if (P.follow !== P.lead && !(P.rides && CARRIED[P.follow])) claims.push({ slug, rig: P.follow });
    }
  }
}

const real = new Set(Object.keys(MOVES));
let bad = 0;
const fail = (...a) => { bad++; console.log('  ' + a.join(' ')); };

/* 1 ── every claim names a real move. */
for (const { slug, rig } of claims) {
  if (real.has(rig)) continue;
  const near = [...real].filter(k => k.toLowerCase().startsWith(rig.slice(0, 4).toLowerCase()));
  fail(`GHOST   ${slug}  rig: ${rig} names no move in MOVES`,
    near.length ? `— did you mean ${near.join(', ')}?` : '',
    '\n          BodyFrame renders nothing for it, silently, and the build stays green.');
}

/* 2 ── every move is named by a page, or declared with a reason. */
const named = new Map();
for (const { slug, rig } of claims) named.set(rig, [...(named.get(rig) ?? []), slug]);
for (const key of Object.keys(MOVES)) {
  /* An entrance variant, `<id>@<entrance>` (moves.js ENTRIES), is offered on the page that
     names its element, so the element's page names it. */
  /* So is an arm variation, `<id>~<arms>` or `<id>@<entrance>~<arms>` (VARIANTS, 19/12/2026). */
  const pages = named.get(key) ?? named.get(key.split(/[@~]/)[0]) ?? [];
  const excused = Object.prototype.hasOwnProperty.call(unpublished, key);
  if (pages.length && excused)
    fail(`STALE   ${key}  is named by ${pages.join(', ')}, and unpublished still says it is not`,
      `\n          ("${unpublished[key]}") — delete the entry`);
  else if (!pages.length && !excused)
    fail(`ORPHAN  ${key}  is a rig no element page names, and it is not declared in unpublished`,
      '\n          Either point a page at it, or say here why the guide has none.');
}

/* 3 ── two pages on one move: a judgement, so a number rather than a failure. */
const shared = [...named].filter(([, p]) => p.length > 1);
for (const [key, pages] of shared)
  console.log(`  shared  ${key} is mounted by ${pages.length} pages: ${pages.join(', ')}`);

console.log(`\n${claims.length} pages name a rig, ${real.size} moves in MOVES, ` +
  `${Object.keys(unpublished).length} declared unpublished, ${shared.length} shared.`);
console.log(bad
  ? `\n${bad} problem${bad === 1 ? '' : 's'}`
  : 'every rig: names a real move, and every move is published or declared');
process.exit(bad ? 1 : 0);
