/* SOFT CHECKS — where the comparison against coaches' published material stands, 19/12/2026.

   A soft check (content.config.ts, `verified.soft`) is a page compared against coaches'
   public teaching material and corrected where it differed. It is not a coach's check and
   the site does not show it yet. This lists what has one and what has not, in the order the
   overnight pass works through them (docs/soft-check-brief.md), and fails only on a tag that
   is malformed: a soft check with no source, or a page claiming `checked` with no `by`.

       node tools/softcheck.mjs            # the summary and the next twenty
       node tools/softcheck.mjs --all      # every page still to do
*/
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './_rig.mjs';

const ORDER = ['jump', 'spin', 'turn', 'edge', 'step', 'position', 'basic', 'twizzle', 'transition', 'sequence', 'dance', 'icedance', 'hold', 'pair', 'synchro', 'combo', 'combination'];
const rows = [];
for (const [dir, coll] of [['src/data/elements', 'elements'], ['src/data/drills', 'drills']]) {
  for (const f of readdirSync(join(ROOT, dir)).filter(n => n.endsWith('.md'))) {
    const src = readFileSync(join(ROOT, dir, f), 'utf8'), fm = src.split('---')[1] ?? '';
    const kind = coll === 'drills' ? 'drill' : (fm.match(/^kind:\s*(\S+)/m)?.[1] ?? '?');
    const soft = /^\s+soft:/m.test(fm), checked = /checked:\s*true/.test(fm);
    const sources = (fm.match(/^\s+-\s+https?:\/\/\S+/gm) ?? []).length;
    const by = /^\s+by:/m.test(fm) || /by:\s*['"]?\w/.test(fm.match(/verified:.*$/m)?.[0] ?? '');
    const rig = fm.match(/^rig:\s*(\S+)/m)?.[1] ?? null;
    rows.push({ id: `${coll}/${f.replace(/\.md$/, '')}`, kind, soft, checked, sources, by, rig });
  }
}
let bad = 0;
for (const r of rows) {
  if (r.soft && !r.sources) { console.log(`  BAD  ${r.id}: soft check with no source`); bad++; }
  if (r.checked && !r.by) { console.log(`  BAD  ${r.id}: checked with no one named as checking it`); bad++; }
}
const rank = r => { const i = ORDER.indexOf(r.kind); return (i < 0 ? ORDER.length : i) + (r.kind === 'drill' ? 1 : 0); };
const todo = rows.filter(r => !r.soft && !r.checked).sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id));
const done = rows.filter(r => r.soft);
const one = done.filter(r => r.sources < 2);
console.log(`${rows.length} pages: ${done.length} soft-checked (${one.length} with one source, wanting a second), ${rows.filter(r => r.checked).length} checked by a coach, ${todo.length} to do`);
const byKind = {};
for (const r of todo) byKind[r.kind] = (byKind[r.kind] ?? 0) + 1;
console.log('to do by kind: ' + Object.entries(byKind).map(([k, n]) => `${k} ${n}`).join(', '));
const show = process.argv.includes('--all') ? todo : todo.slice(0, 20);
console.log(`\nnext ${show.length}:`);
for (const r of show) console.log(`  ${r.id.padEnd(48)} ${r.kind.padEnd(9)} ${r.rig ?? '(no rig)'}`);
if (one.length) console.log(`\none source so far: ${one.map(r => r.id).join(', ')}`);
process.exit(bad ? 1 : 0);
