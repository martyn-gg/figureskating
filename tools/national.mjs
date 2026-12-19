/* THE NATIONAL TESTS SAY WHAT THE CRITERIA SAY — 17/12/2026.

   Each British Ice Skating National test page (src/data/tests/bis-national-N.md) is our
   prose, but two things in it are numbers a skater will act on, so they are put back
   next to the paper they came from: British Ice Skating's Singles Generic Criteria
   2026/27 in sources/bis, read with pdftotext. Two claims:

     1  THE PASS MARK IS THE DOCUMENT'S. The numbers in the page's "To pass:" line are
        exactly the numbers on that level's Test Score line (the free programme's from
        National 6 up, where the short programme's says N/A).
     2  THE ENTRY IS THE DOCUMENT'S. A page that says "Entry needs Skills N and National
        N-1" names the Skills test and the National level that the document's Entry
        Requirements give for that level.

   Broken on purpose before it was wired in (17/12/2026):
     National 5's boys' PCS changed from 13.50 to 13.00       claim 1   caught
     National 3's entry changed to Skills 2                    claim 2   caught

       node tools/national.mjs
       node tools/national.mjs --break=score|entry
*/
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const BREAK = (/--break=(\w+)/.exec(process.argv.join(' ')) || [])[1];
const PDF = 'sources/bis/Singles Generic Criteria 2026-2027 Jun 26.pdf';
const DIR = 'src/data/tests';
/* THE DOCUMENT IS NOT IN A CLEAN CLONE — 19/12/2026. sources/ is gitignored (governing-body
   documents are read, never redistributed), so the deploy's own `npm run check` has neither
   this PDF nor pdftotext. This file threw there from the day it was wired in, and every
   deploy from 17/12/2026 22:00 to 19/12/2026 04:33 failed on it while every local run
   passed. syllabus.mjs and twofoot.mjs already skip with a notice for the same reason;
   this one now does too, and still fails on a document that is here and disagrees. */
const read = () => { try { return execFileSync('pdftotext', ['-layout', PDF, '-'], { encoding: 'utf8' }); } catch { return null; } };
const text = existsSync(PDF) ? read() : null;
if (text === null) {
  console.log(`National tests: ${PDF} or pdftotext not present — skipped, as syllabus.mjs does`);
  process.exit(0);
}
const lines = text.split('\n');

/* The document's Test Score lines in order: Beginner, National 1 to 5, then a short and
   a free programme each for 6, 7 and 8. The ones with numbers are National 1 to 8. */
const scores = lines.filter(l => /Test Scores?\s/.test(l)).filter(l => /\d/.test(l))
  .map(l => (l.match(/\d+(?:\.\d+)?/g) || []).map(Number).sort((a, b) => a - b));
/* Each level's Entry Requirements, as the text between its heading and "Program". */
const entryOf = n => {
  /* The level's own heading: one followed within a few lines by its Entry row, not a
     mention of the level in the clarifications. */
  const i = lines.findIndex((l, k) => new RegExp(`^\\s*National ${n}\\b`).test(l)
    && lines.slice(k + 1, k + 5).some(x => /^\s*Entry/.test(x)));
  const block = lines.slice(i, i + 12).join(' ');
  const sk = /Skills (\d)/.exec(block)?.[1];
  const nat = /National (\d) Technical Elements/.exec(block)?.[1];
  return { skills: sk && Number(sk), national: nat ? Number(nat) : null };
};

let bad = 0, checked = 0;
const files = readdirSync(DIR).filter(f => /^bis-national-\d\.md$/.test(f)).sort();
for (const f of files) {
  const n = Number(/(\d)/.exec(f)[1]);
  let body = readFileSync(join(DIR, f), 'utf8');
  if (BREAK === 'score' && n === 5) body = body.replace('13.50 for boys', '13.00 for boys');
  if (BREAK === 'entry' && n === 3) body = body.replace('Entry needs Skills 3', 'Entry needs Skills 2');
  const pass = /To pass:([^\n]*)/.exec(body)?.[1] || '';
  const mine = (pass.match(/\d+\.\d+/g) || []).map(Number);
  const want = scores[n - 1] || [];
  /* The document repeats a number shared by both sexes once per sex; the page says it once. */
  const uniq = a => [...new Set(a)].sort((x, y) => x - y);
  if (JSON.stringify(uniq(mine)) !== JSON.stringify(uniq(want))) {
    bad++; console.log(`  FAIL  National ${n}: the page's pass mark is ${mine.join(', ') || 'missing'}, the criteria say ${want.join(', ')}`);
  }
  const e = entryOf(n), m = /Entry needs Skills (\d)(?: and National (\d))?/.exec(body);
  if (m && (Number(m[1]) !== e.skills || (m[2] ? Number(m[2]) : null) !== e.national)) {
    bad++; console.log(`  FAIL  National ${n}: the page's entry is Skills ${m[1]}${m[2] ? ` and National ${m[2]}` : ''}, the criteria say Skills ${e.skills}${e.national ? ` and National ${e.national}` : ''}`);
  }
  checked++;
}
if (files.length !== 8) { bad++; console.log(`  FAIL  ${files.length} National test pages, expected 8`); }
console.log(`\n${checked} National test pages against the Singles Generic Criteria 2026/27: ${bad ? `${bad} faults` : 'every pass mark and every entry requirement as the criteria give them'}`);
process.exit(bad ? 1 : 0);
