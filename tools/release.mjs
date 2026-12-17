/* A RELEASE IS A BLADE LEAVING THE ICE — 17/12/2026.

   `release` marks a skid as a blade turning where it stands while its weight goes onto
   the other foot: the gliding foot of a mohawk as the new foot lands. It is drawn with no
   swept band and no bar (body-frame.js), so it is the one turning contact the drawing
   does not show as a scrape. That is only true of a blade on its way off the ice, and
   this holds it to that. What the sources say it is, three claims:

     1  IT IS A SKID. A gripping blade does not turn off its own line, and a foot in the
        air has nothing to release. `release` on anything else is a flag exempting
        nothing, which is the shape docs/model.md took `pick: true` out for.
     2  THE WEIGHT HAS SOMEWHERE TO GO. By the last key that releases, the other foot is
        the reference blade (`skate`): the new foot has taken the ice, as Colledge has it,
        "as the left foot takes the ice at the point of turn".
     3  IT LEAVES THE ICE STRAIGHT AFTER. The first key after the release has the foot off
        the ice, within RELEASE_MAX seconds of the first releasing key. Colledge: the old
        foot "should leave the ice simultaneously"; a release that lingered on the ice
        would be a scrape drawn as though it were not.

   Broken on purpose before it was wired in (17/12/2026), each on the forward inside
   mohawk into the Salchow:
     release on the T key's gripping blade                     claim 1   caught
     the left foot's landing key not taking the reference      claim 2   caught
     the lift key put back on the ice as a skid                claim 3   caught
   and the four mohawk moves and backward power threes (six releases) pass as written.

       node tools/release.mjs
*/
import { MOVES } from '../src/lib/moves.js';

const RELEASE_MAX = 0.4;                 // seconds, first releasing key to the foot in the air
const other = w => (w === 'L' ? 'R' : 'L');
const onIce = (k, w) => (k[w] && k[w].onIce) || (k.skate === w ? 'blade' : null);

let checked = 0;
const faults = [];
for (const [id, m] of Object.entries(MOVES)) {
  const keys = m.keys, dur = m.duration || 1;
  for (const w of ['L', 'R']) {
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (!(k[w] && k[w].release)) continue;
      if (i > 0 && keys[i - 1][w] && keys[i - 1][w].release) continue;   // a run is judged from its start
      checked++;
      let j = i;
      while (j + 1 < keys.length && keys[j + 1][w] && keys[j + 1][w].release) j++;
      for (let r = i; r <= j; r++)
        if (onIce(keys[r], w) !== 'skid')
          faults.push(`${id} t=${keys[r].t.toFixed(3)} ${w}: release on a ${onIce(keys[r], w) || 'foot in the air'}, not a skid`);
      if (keys[j].skate !== other(w))
        faults.push(`${id} t=${keys[j].t.toFixed(3)} ${w}: still the reference blade at its last release; the weight has nowhere to go`);
      const next = keys[j + 1];
      if (!next) { faults.push(`${id} ${w}: the move ends on a release`); continue; }
      if (onIce(next, w))
        faults.push(`${id} t=${next.t.toFixed(3)} ${w}: still on the ice (${onIce(next, w)}) after its release`);
      const secs = (next.t - k.t) * dur;
      if (secs > RELEASE_MAX + 1e-9)
        faults.push(`${id} t=${k.t.toFixed(3)} ${w}: on the ice ${secs.toFixed(2)} s releasing, against ${RELEASE_MAX}`);
    }
  }
}

console.log('a release is a skid, hands the weight to the other foot, and leaves the ice\n');
for (const f of faults) console.log('  FAULT  ' + f);
if (faults.length) { console.log(`\n${faults.length} releases that are not`); process.exit(1); }
console.log(`${checked} releases, every one a blade leaving the ice`);
