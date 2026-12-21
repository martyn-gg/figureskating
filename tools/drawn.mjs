/* EVERY ELEMENT PAGE DRAWS SOMETHING, OR SAYS WHY IT CANNOT — 19/09/2026.

   Twice now the guide has shipped a block of element pages containing no picture at
   all. Six jump pages on 30/08/2026, found by counting the built HTML; twenty-two
   basics on 06/09/2026, found the same way a week later. Neither was a broken link,
   a bad colour or a wrong angle, so none of the other checkers could see it, and the
   site's own argument is that you can see the shape.

   AGAINST dist/, NOT THE SOURCE. What matters is whether a reader gets a picture,
   and that is a property of the HTML that shipped — a component that silently
   renders nothing, a field the page forgot to read, a `trace` that parses and is
   never passed on, all build clean and all fail here.

   THE EXEMPTION IS A DECLARATION, NOT A SKIP, which is this repository's rule about
   exemptions: a pose may be excused only by something that also holds it to
   account. `cannotDraw` below names each page that legitimately draws nothing AND
   why, and the checker fails if a named page starts drawing — because then the
   reason has gone stale and the list is lying about the model. Fourteen of these
   were one fact (docs/gaps-basics.md): a blade on the ice took its heading from the
   tracing, so a stop, a push and a two-foot turn — every movement where the blade
   points somewhere other than where it is going — could not be drawn at all. The
   yaw and the skid closed most of it, and each entry left names what the MODEL lacks
   rather than what a skater cannot do.

   HOW MANY REMAIN IS NOT WRITTEN HERE. It said ten while the list held nine, which is
   the fifth time in this repository a count stated by hand has drifted from the thing
   it counts — a description of something that changed. The run prints the number from
   the list itself; read it there.

   Broken on purpose, both ways, because an exemption asserted from one side only is
   the shape this repository keeps finding in its own checkers:

       --break=blank  strip every tracing from the slalom .............. 1 page
       --break=stale  declare the slalom undrawable while it draws ..... 1 page
       --break=rig    strip the mounted rig from forward-stroking ...... 1 page
       --break=traceonly  strip the rig from lfo-three, tracing left ..... 1 page

       node tools/drawn.mjs
       node tools/drawn.mjs --break=blank|stale|rig|traceonly
*/
import { readFile, readdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';

const DIST = resolve('dist/elements');
const BREAK = (/--break=(\w+)/.exec(process.argv.join(' ')) || [])[1];

/* slug → why it draws nothing. Remove an entry when the page gains a picture. */
const cannotDraw = {
  'other-names':                 'a listing of aliases, not an element',
  /* NOT A CLAIM ABOUT SKATERS — 19/09/2026, Martyn's challenge, and he is right that
     the first version of this line overreached. What the sweep found is that THIS RIG
     has no legal pose for it, and the rig holds one hip height, a knee that faced
     wherever hipYaw pointed, and no spine. (The knee has followed its own foot since
     Session 31, 04/10/2026; the hockey stop has not been re-swept against it.)
     A hockey stop is made of the things it does not have: the shoulders and hips
     counter-rotating against each other and the upper body leaning away from the travel while the feet go across it. The boot is
     the right boot — Learn to Skate USA teaches this in Basic 5, in figure skates, and
     a hockey boot's extra 5 to 9 degrees of ankle is not the missing 30. */
  /* 'hockey-stop' drew nothing until 18/12/2026: the re-sweep this note asked for found a
     legal pose once the knee followed its own foot (MOVES.hockeyStop). */
  'step-sequence':               'a run of elements, each drawn on its own page',
  'choreographic-sequence':      'a run of movements chosen by the skater, not one pose',
  /* Both feet turned out about ninety degrees each, against the weight-bearing hip's
     forty plus the bent knee's eighteen that turnout.mjs allows. Whether a trained
     skater's hips are outside that study is a coach's question, asked in Session 26. */
  /* Pattern dances show their steps as a table. The rink pattern is a drawing of where
     each lobe goes, and the diagrams that hold it are US Figure Skating's to draw. */
  /* THE PAGES SESSION 32 ADDED FROM docs/gaps-grades.md, each with what the rig lacks.
     None of them has a rig that fits, which was the brief's condition for drawing one. */
  'choreographic-spin':          'any position by the skater\'s choice: there is no one pose to draw',
  /* 'falling-and-getting-up' waited for a seat and a knee on the ice as contacts, and has
     them since 18/12/2026 (rig-math.js, *a body on the ice*). */
};

/* THE PAIRS PAGES — 17/12/2026, the watcher's guide. Each draws nothing until the
   two-skater scene exists (docs/spec-pairs.md); the lifts, twist and throws until a body
   in the air held up by another does, which the roadmap leaves until readers ask. */
Object.assign(cannotDraw, {
  'pair-lift':     'a body in the air held up by another: roadmap item 5, if readers ask',
  'twist-lift':    'a body in the air thrown and caught by another: roadmap item 5, if readers ask',
  'throw-jump':    'a jump launched by a partner: roadmap item 5, if readers ask',
});

/* THE ICE DANCE PAGES — 17/12/2026. A lift is a body in the air (roadmap item 5); the one
   foot turns and the choreographic elements are a couple's choice of turns and movements
   that a rink view cannot show; the pattern dance element is drawn on the pattern dance
   pages it names. */
Object.assign(cannotDraw, {
  'dance-lift':                   'a body in the air held up by another: roadmap item 5, if readers ask',
  'one-foot-turns-sequence':      'difficult turns by each partner, which the rink view shows only as a line',
  'dance-choreographic-elements': 'a couple\'s choice of movement, which no one drawing stands for',
  'pattern-dance-element':        'drawn on the Westminster Waltz and Golden Waltz pages it names',
});

/* A TRACING AND NO BODY — 19/12/2026, the roadmap's "tracing-only pages must declare
   themselves". A page can draw a tracing and still show no skater, and until today nothing
   told that apart from a page that draws both: the check above is satisfied by any <svg>.
   So a page that draws a picture but mounts no body frame (no data-move, data-pair or
   data-synchro) is named here with why, and held both ways like cannotDraw: undeclared it
   fails as TRACE, and declared while it mounts a body it fails as STALE.

       --break=traceonly  strip the rig from lfo-three, leaving its tracing ... 1 page */
const tracingOnly = {};
for (const s of ['american-waltz', 'argentine-tango', 'baby-blues', 'blues', 'canasta-tango', 'cha-cha-congelado', 'cha-cha', 'dutch-waltz', 'european-waltz', 'fiesta-tango', 'fourteenstep', 'foxtrot', 'golden-waltz', 'hickory-hoedown', 'kilian', 'paso-doble', 'quickstep', 'ravensburger-waltz', 'rhumba', 'rhythm-blues', 'rocker-foxtrot', 'silver-samba', 'starlight-waltz', 'swing-dance', 'tango-romantica', 'tango', 'tea-time-foxtrot', 'ten-fox', 'viennese-waltz', 'westminster-waltz', 'willow-waltz', 'yankee-polka'])
  tracingOnly[s] = 'a pattern dance: the couple\'s steps drawn on the rink, where a body frame shows one skater';
for (const s of ['closed-hold', 'hand-in-hand-hold', 'kilian-hold', 'open-hold', 'outside-hold', 'reversed-kilian-hold'])
  tracingOnly[s] = 'a dance hold, drawn from above and behind as the two skaters\' positions';

if (BREAK === 'stale') cannotDraw.slalom = 'a deliberately stale exemption';

/* Directories that are not element pages are not element pages. /elements/in/ holds
   the section pages and has no index.html of its own, and counting it made the total
   one more than the number of pages the sum of the two columns accounts for. */
const dirs = [];
for (const e of (await readdir(DIST, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
  if (!e.isDirectory()) continue;
  /* A page that only sends the visitor on (astro.config.mjs, redirects) is not an element. */
  try { const h = await readFile(join(DIST, e.name, 'index.html'), 'utf8');
        if (!/<meta http-equiv="refresh"/.test(h.slice(0, 400))) dirs.push(e.name); } catch { /* not a page */ }
}

let bad = 0, drew = 0;
for (const slug of dirs) {
  let html;
  try { html = await readFile(join(DIST, slug, 'index.html'), 'utf8'); } catch { continue; }
  const body = html.includes('<main') ? html.slice(html.indexOf('<main')) : html;
  /* --break removes every tracing from one page, which is the fault this exists for. */
  let stripped = body;
  if (BREAK === 'blank' && slug === 'slalom') stripped = stripped.replace(/<svg[\s\S]*?<\/svg>/g, '');
  /* The rig mutation needs a page whose ONLY picture is a rig, or stripping it
     proves nothing — which is precisely how the missing pattern stayed hidden. */
  if (BREAK === 'rig' && slug === 'forward-stroking') stripped = stripped.replace(/data-move=/g, 'x=');
  if (BREAK === 'traceonly' && slug === 'lfo-three') stripped = stripped.replace(/data-move=/g, 'x=');
  /* A RIG IS NOT AN <svg> IN THE HTML. BodyFrame ships `<figure class="bf"
     data-move=...>` and mounts the three views from script, so the built page
     carries no SVG at all until a browser runs. The first version of this checker
     looked for `body-frame` and `data-rig`, NEITHER OF WHICH THIS REPOSITORY HAS
     EVER EMITTED — and it passed anyway, because every rigged page until today
     also had an entry edge and therefore an EdgeDiagram to find. A pattern that
     has never matched anything cannot fail, which is this file's own subject
     turning up inside the file. `data-move` is what the renderer actually reads. */
  /* A PAIR is mounted the same way, by PairFrame, off `data-pair` (17/12/2026), and a
     synchro formation by SynchroFrame, off `data-synchro`. */
  const draws = /<svg/.test(stripped) || /data-move=/.test(stripped) || /data-pair=/.test(stripped) || /data-synchro=/.test(stripped);
  const excused = Object.prototype.hasOwnProperty.call(cannotDraw, slug);
  const body_ = /data-move=/.test(stripped) || /data-pair=/.test(stripped) || /data-synchro=/.test(stripped);
  const traced = Object.prototype.hasOwnProperty.call(tracingOnly, slug);
  if (draws && !body_ && !traced && !excused) {
    console.log(`  TRACE   ${slug} draws a tracing and no skater, and tracingOnly does not say why`);
    bad++;
  } else if (traced && body_) {
    console.log(`  STALE   ${slug} mounts a body frame, and tracingOnly still says it draws only a tracing`);
    bad++;
  } else if (traced && !draws) {
    console.log(`  BLANK   ${slug} is declared tracing-only and draws nothing`);
    bad++;
  }

  if (draws) { drew++; if (excused) {
    console.log(`  STALE   ${slug} draws, and cannotDraw still says it cannot`);
    console.log(`          ("${cannotDraw[slug]}") — delete the entry`);
    bad++;
  } } else if (!excused) {
    console.log(`  BLANK   ${slug} draws nothing and is not named in cannotDraw`);
    bad++;
  }
}

console.log(`\n${dirs.length} element pages, ${drew} drawing, ` +
  `${Object.keys(cannotDraw).length} declared undrawable, ${Object.keys(tracingOnly).length} declared tracing-only`);
console.log(bad
  ? `\n${bad} problem${bad === 1 ? '' : 's'}`
  : 'every element page draws something, or names itself and its reason as one that cannot');
process.exit(bad ? 1 : 0);
