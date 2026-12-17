/* Write standalone SVG frames of a synchro formation, for looking at.
   node tools/frame-synchro.mjs <formation> <outdir> u1 u2 ...   (u from 0 to 1) */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { FORMATIONS, synchroSVG } from '../src/lib/synchro.js';

export const SY_CSS = `.sy-rink{fill:#eef4f8;stroke:#7a8794;stroke-width:.18}
.sy-axis{stroke:#7a8794;stroke-width:.08;stroke-dasharray:1.2 .5 .2 .5;opacity:.6}
.sy-trail path{fill:none;stroke:#7a8794;stroke-width:.07;opacity:.45}
.sy-hold line{stroke:#23303d;stroke-width:.16;stroke-linecap:round}
.sy-team line{stroke:#23303d;stroke-width:.16;stroke-linecap:round}
.sy-team circle{stroke:#23303d;stroke-width:.14}
.sy-g0 circle{fill:#23303d}.sy-g1 circle{fill:#fff}.sy-g2 circle{fill:#b7c9f0}.sy-g3 circle{fill:#e9b6c8}
.sy-phase{font:1.1px sans-serif;fill:#23303d}`;

const [id, dir, ...us] = process.argv.slice(2);
if (!FORMATIONS[id]) { console.error(`no formation ${id}: ${Object.keys(FORMATIONS).join(', ')}`); process.exit(1); }
mkdirSync(dir, { recursive: true });
for (const u of us) {
  const svg = synchroSVG(id, Number(u)).replace('>', `><style>${SY_CSS}</style>`);
  const f = join(dir, `${id}-${String(u).replace('.', '_')}.svg`);
  writeFileSync(f, svg); console.log(f);
}
