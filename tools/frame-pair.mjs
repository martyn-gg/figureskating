/* One frame of a pair scene as standalone SVGs, like frame-svg.mjs (17/12/2026).
       node tools/frame-pair.mjs pivotFigure 0.25 shots [--body] [--scheme dark] */
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pairFor, standalone } from './_dom.mjs';
const [id = 'pivotFigure', atRaw = '0', outRaw = '.'] = process.argv.slice(2).filter(a => !a.startsWith('--'));
const si = process.argv.indexOf('--scheme');
const scheme = si === -1 ? 'light' : process.argv[si + 1];
const body = process.argv.includes('--body');
const out = resolve(outRaw); mkdirSync(out, { recursive: true });
const views = ['top', 'side', 'rear'];
const { rig, svgs } = pairFor(id, views, { body });
rig.seek(Math.round((rig.frames - 1) * Number(atRaw)));
const tag = `${id}-${String(Math.round(Number(atRaw) * 100)).padStart(3, '0')}${body ? '-body' : ''}`;
views.forEach((v, i) => { const f = join(out, `${tag}-${v}.svg`); writeFileSync(f, standalone(svgs[i], scheme)); console.log(f); });
