/* THE DANCE TESTS SAY WHAT THE DOCUMENTS SAY — 23/12/2026.

   The ice dance test pages (src/data/tests/bis-dance-*.md and usfs-dance-*.md) carry lists
   and numbers a skater will act on. They are put back next to the documents they came from:
   British Ice Skating's Ice Dance Test Manual (May 2026) and the 2026-27 U.S. Figure Skating
   Rulebook, both in sources/ and read with pdftotext. Three claims:

     1  THE DANCES ARE THE DOCUMENT'S, name for name, and for British Ice Skating with the
        number of sequences and whether two are chosen or all are skated.
     2  THE PASS MARKS ARE THE MANUAL'S: grades added up, any one grade, each component.
     3  THE DANCE PAGES AGREE, and so does the grades page (src/data/grades/bis-ice-dance.md).
        An element page that says a level tests it, or how many dances
        that level offers, matches the test page. This one needs no document, so it runs in a
        clean clone too. It is here because the first run found five dances whose pages said
        British Ice Skating did not list them (it does, at Gold Bar) and three that counted
        National 6's four dances as three.

     4  THE LONGEST PROGRAMMES ARE THE CHART'S, level by level, on the U.S. pair and free dance
        pages (the season's charts, added the same day).

   sources/ is gitignored, so claims 1, 2 and 4 skip with a notice where it is missing.

       node tools/dance-tests.mjs
       node tools/dance-tests.mjs --break=dance|mark|page|length
*/
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const BREAK = (/--break=(\w+)/.exec(process.argv.join(' ')) || [])[1];
const DIR = 'src/data/tests', EL = 'src/data/elements';
let bad = 0;
const fail = s => { bad++; console.log('  FAIL  ' + s); };
const textOf = pdf => { try { return existsSync(pdf) ? execFileSync('pdftotext', ['-layout', pdf, '-'], { encoding: 'utf8', maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }) : null; } catch { return null; } };

const pages = readdirSync(DIR).filter(f => /^(bis|usfs)-dance-/.test(f)).map(f => {
  const s = readFileSync(join(DIR, f), 'utf8');
  return { f, body: f.startsWith('bis') ? 'BIS' : 'USFS', level: /^level: (.*)$/m.exec(s)[1],
    choose: /choose: (\w+)/.exec(s)[1],
    dances: [...s.matchAll(/name: "([^"]+)", sequences: (\d)(?:, element: ([\w-]+))?/g)].map(m => ({ name: m[1], seq: +m[2], id: m[3] })),
    marks: [...s.matchAll(/part: "([^"]+)"(?:, combined: "([^"]+)")?, each: "([^"]+)", components: "([^"]+)"/g)]
      .map(m => ({ part: m[1], combined: m[2], each: m[3], components: m[4] })) };
});
if (BREAK === 'dance') pages.find(p => p.f === 'bis-dance-6.md').dances.pop();
if (BREAK === 'mark') pages.find(p => p.f === 'bis-dance-7.md').marks[0].components = '4.00';
if (pages.length !== 18) fail(`${pages.length} dance test pages, expected 18`);

const key = a => a.map(d => `${d.name} ×${d.seq}`).sort().join(', ');
const manual = textOf('sources/bis/Ice Dance Manual May 2026.pdf');
if (manual) for (const p of pages.filter(p => p.body === 'BIS')) {
  /* One level's block: from its own heading to the next page's. The Gold levels share a page. */
  const head = /^\d$/.test(p.level) ? `NATIONAL ${p.level}` : p.level.toUpperCase();
  const at = manual.search(new RegExp(`${head}\\s*\\n`));
  const rest = manual.slice(at), end = rest.slice(20).search(/\bPage \d+|GOLD STAR/);
  const block = rest.slice(0, 20 + end);
  const free = block.search(/FREE DANCE/), comp = block.search(/COMPETITIVE PATTERN DANCE -/);
  const pattern = block.slice(0, comp > 0 ? comp : free > 0 ? free : undefined);
  const want = [...pattern.matchAll(/([A-Z0-9][A-Za-z0-9]*(?: [A-Z][A-Za-z]*){0,3}) \((\d) seq\)/g)].map(m => ({ name: m[1], seq: +m[2] }));
  if (key(want) !== key(p.dances)) fail(`${p.f}: the page has ${key(p.dances)}; the manual has ${key(want)}`);
  const all = /Both of the following/.test(pattern);
  if (all !== (p.choose === 'all')) fail(`${p.f}: the manual says ${all ? 'both are skated' : 'two are chosen'}`);
  const marks = s => ({ combined: /combined GOE must (?:be|by) no lower than\s*([-+]?\d)/i.exec(s)?.[1],
    each: /GOE of lower than\s*([-+]?\d)/.exec(s)?.[1], components: /minimum\s*(?:\n.*?)?\s*score of (\d\.\d\d)|score of (\d\.\d\d)/.exec(s)?.slice(1).find(Boolean) });
  const check = (part, s) => {
    const m = p.marks.find(x => x.part === part), w = marks(s);
    if (!m) return fail(`${p.f}: no pass mark for the ${part.toLowerCase()}`);
    for (const k of ['combined', 'each', 'components']) if ((m[k] ?? '') !== (w[k] ?? '')) fail(`${p.f}: ${part}, ${k}: the page says ${m[k]}, the manual ${w[k]}`);
  };
  check('Pattern dance', pattern);
  if (free > 0) check('Free dance', block.slice(free));
}
const book = textOf('sources/usfs/2026-27_Rulebook.pdf');
if (book) for (const p of pages.filter(p => p.body === 'USFS')) {
  const m = new RegExp(`82\\d\\d ${p.level} Pattern Dance Test: Partnered and Solo\\s+DANCES: ([\\s\\S]*?)Test expectations`).exec(book);
  const want = m?.[1].replace(/\s+/g, ' ').trim().split(/, /).sort().join(', ');
  const mine = p.dances.map(d => d.name).sort().join(', ');
  if (want !== mine) fail(`${p.f}: the page has ${mine}; the rulebook has ${want}`);
}

/* Claim 4. A chart prints one time for each level, in order, and no other m:ss. */
let lengths = 0;
for (const [f, pdf] of [['usfs-pairs', 'Pair'], ['usfs-free-dance', 'Partnered_Free_Dance'], ['usfs-solo-free-dance', 'Solo_Free_Dance']]) {
  const chart = textOf(`sources/usfs/${pdf}_Test_Requirements_2026-27.pdf`);
  const mine = [...readFileSync(join(DIR, `${f}.md`), 'utf8').matchAll(/level: "[^"]+", max: "(\d:\d\d)"/g)].map(m => m[1]);
  if (BREAK === 'length') mine[0] = '9:59';
  if (!mine.length) fail(`${f}.md: no programme lengths`);
  if (!chart) continue;
  const theirs = [...chart.matchAll(/(?<![\d:])([1-5]:\d\d)(?!\d)/g)].map(m => m[1]);
  lengths += mine.length;
  if (theirs.slice(0, mine.length).join() !== mine.join()) fail(`${f}.md: longest programmes ${mine.join(', ')}; the chart has ${theirs.join(', ')}`);
}

/* Claim 3. */
const NUM = { two: 2, three: 3, four: 4, five: 5 };
let said = 0;
for (const f of readdirSync(EL)) {
  const s = readFileSync(join(EL, f), 'utf8');
  if (!/^kind: dance$/m.test(s)) continue;
  const id = f.replace('.md', ''), bis = pages.find(p => p.body === 'BIS' && p.dances.some(d => d.id === id));
  let prose = s.split(/^---$/m).slice(2).join('').replace(/\s+/g, ' ');
  if (BREAK === 'page' && id === 'blues') prose = prose.replace('one of four', 'one of three');
  const at = /British Ice Skating (?:lists|sets|offers)[^.]*? at (National \d|Gold Bar|Gold Star)|(Gold Star) dances to choose from/.exec(prose);
  const lvl = (at?.[1] || at?.[2])?.replace('National ', '');
  const not = /not on the British Ice Skating/.test(prose);
  if (bis && (not || (lvl && lvl !== bis.level))) fail(`${f}: says ${not ? 'British Ice Skating does not list it' : lvl}; the test page has it at ${bis.level}`);
  if (!bis && lvl) fail(`${f}: says British Ice Skating has it at ${lvl}, and no test page does`);
  const n = /one of (two|three|four|five) (?:dances )?to choose/.exec(prose);
  if (n && bis && NUM[n[1]] !== bis.dances.length) fail(`${f}: "${n[0]}", and ${bis.f} has ${bis.dances.length}`);
  const us = pages.find(p => p.body === 'USFS' && p.dances.some(d => d.id === id));
  const ul = /US Figure Skating tests it(?:, as the Fourteenstep,)? at ([A-Z][a-z]+(?:-[a-z]+)?)/.exec(prose)?.[1];
  if (ul && us?.level.toLowerCase() !== ul.toLowerCase()) fail(`${f}: says US Figure Skating tests it at ${ul}; the test page has it at ${us?.level}`);
  said++;
}
const N = { one: 1, two: 2, three: 3, four: 4 };
const grades = JSON.parse(/^levels: (.*)$/m.exec(readFileSync('src/data/grades/bis-ice-dance.md', 'utf8'))[1]);
for (const p of pages.filter(p => p.body === 'BIS')) {
  const g = grades.find(x => x.name.replace('National ', '') === p.level);
  const row = (n, s, id) => `${n} ×${s} ${id || 'no page'}`;
  const a = (g?.items ?? []).map(i => { const m = /^(.*), (\w+) sequences$/.exec(i.label); return row(m[1], N[m[2]], i.elements?.[0]); }).sort().join(', ');
  const b = p.dances.map(d => row(d.name, d.seq, d.id)).sort().join(', ');
  if (a !== b) fail(`grades/bis-ice-dance.md, ${p.level}: ${a || 'missing'}; the test page has ${b}`);
}
console.log(`\n${pages.length} dance test pages${manual ? ' against the British Ice Skating manual' : ' (no manual here: skipped)'}${book ? ' and the U.S. rulebook' : ' (no rulebook here: skipped)'}, ${lengths} programme lengths, ${said} dance pages: ${bad ? `${bad} faults` : 'every dance, sequence, pass mark and level agrees'}`);
process.exit(bad ? 1 : 0);
