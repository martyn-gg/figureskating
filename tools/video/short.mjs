/* A vertical short (1080 x 1920, 30 fps) from the rig, with captions.

   Each scene is one move: the body seen from the side, its tracing from above, the
   move's name and one line, and the phase caption the rig already carries (`ph` on
   its keys), changing as the move plays. Frames are drawn in a browser page laid out
   once and repainted per frame, and piped as JPEG into ffmpeg: one encoded file per
   scene, joined with the concat demuxer.

       node tools/video/short.mjs tools/video/six-jumps.json out/six-jumps
       node tools/video/short.mjs spec.json out --still lutz 0.42   # one frame, to look at
*/
import { readFileSync, mkdirSync, renameSync, writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { join, resolve } from 'node:path';
import { browser } from '../_rig.mjs';
import { rigFor, standalone } from '../_dom.mjs';
import { MOVES } from '../../src/lib/moves.js';
import { LIGHT } from '../../src/lib/tokens.js';

const [specPath, outRaw] = process.argv.slice(2);
const spec = JSON.parse(readFileSync(specPath, 'utf8'));
const out = resolve(outRaw); mkdirSync(out, { recursive: true });
const si = process.argv.indexOf('--still');
const FPS = 30, W = 1080, H = 1920;
const C = LIGHT;

const css = `
*{box-sizing:border-box;margin:0}
body{width:${W}px;height:${H}px;background:${C.ice};font-family:'Helvetica Neue',Helvetica,Arial,sans-serif;color:${C.ink};overflow:hidden;position:relative}
.steps{position:absolute;top:110px;left:0;right:0;display:flex;justify-content:center;gap:18px}
.steps i{width:56px;height:56px;border-radius:50%;border:3px solid ${C['ice-line']};display:flex;align-items:center;justify-content:center;font:700 26px 'Helvetica Neue';color:${C['ink-soft']};font-style:normal;background:${C.paper}}
.steps i.done{background:${C['ice-line']};color:#fff;border-color:${C['ice-line']}}
.steps i.on{background:${C.accent};border-color:${C.accent};color:#fff;transform:scale(1.25)}
h1{position:absolute;top:196px;left:40px;right:40px;text-align:center;font:700 96px 'Literata',Georgia,serif;letter-spacing:-1px}
h2{position:absolute;top:322px;left:40px;right:40px;text-align:center;font:500 44px 'Helvetica Neue';color:${C['edge-out']}}
.main{position:absolute;top:400px;left:40px;width:1000px;height:930px}
.main svg{width:1000px;height:930px;background:transparent!important}
.cap{position:absolute;top:1342px;left:60px;right:60px;height:130px;display:flex;justify-content:center;align-items:center}
.cap span{background:${C.ink};color:#fff;font:500 38px/1.25 'Helvetica Neue';padding:16px 30px;border-radius:40px;text-align:center}
.top{position:absolute;top:1490px;left:60px;width:960px;height:280px;border-radius:28px;background:${C.paper};border:2px solid ${C.rule};overflow:hidden}
.top svg{width:960px;height:280px;background:transparent!important}
.legend{position:absolute;top:1505px;left:90px;display:flex;flex-direction:column;gap:6px;font:500 26px 'Helvetica Neue';color:${C['ink-soft']}}
.legend b{display:inline-block;width:40px;height:9px;border-radius:5px;vertical-align:middle;margin-right:10px}
.rearlab{position:absolute;top:14px;left:28px;font:500 26px 'Helvetica Neue';color:${C['ink-soft']}}
.brand{position:absolute;bottom:40px;left:0;right:0;text-align:center;font:700 36px 'Literata',Georgia,serif;color:${C.accent}}
.card{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 80px;gap:40px;background:${C.ice}}
.card .big{font:700 118px/1.05 'Literata',Georgia,serif;letter-spacing:-2px}
.card .big em{font-style:normal;color:${C.accent}}
.card .sub{font:400 48px/1.35 'Helvetica Neue';color:${C['ink-soft']}}
.card .url{font:700 64px 'Literata',Georgia,serif;color:${C.accent}}
`;
const fontFace = `@font-face{font-family:Literata;src:url(file://${resolve('public/fonts/literata-latin-400-normal.woff2')})}`;

const b = await browser();
const page = await b.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
await page.setContent(`<html><head><style>${fontFace}${css}</style></head><body></body></html>`);
const paint = html => page.evaluate(h => { document.body.innerHTML = h; }, html);
const shot = () => page.screenshot({ type: 'jpeg', quality: 92 });

/* The lower panel: the tracing from above, or for a move drawn without a top view (a
   skater kneeling or sitting has no heading to draw), the view from behind. */
const lower = bv => bv.top ? standalone(bv.top) : `<div class="rearlab">From behind</div>${standalone(bv.rear)}`;
const crop = svg => svg.replace(/viewBox="[^"]+"/, 'viewBox="95 10 240 290" preserveAspectRatio="xMidYMax meet"');
function sceneHtml(sc, idx, n, mainSvg, topSvg, cap) {
  const dots = Array.from({ length: n }, (_, i) => `<i class="${i < idx ? 'done' : i === idx ? 'on' : ''}">${i + 1}</i>`).join('');
  return `<div class="steps">${dots}</div><h1>${sc.name}</h1><h2>${sc.line}</h2>
  <div class="main">${crop(mainSvg)}</div><div class="cap">${cap ? `<span>${cap}</span>` : ""}</div><div class="top">${topSvg}</div>
  ${topSvg.startsWith('<div class="rearlab"') ? '' : `<div class="legend"><span><b style="background:${C['edge-out']}"></b>outside edge</span><span><b style="background:${C['edge-in']}"></b>inside edge</span></div>`}
  <div class="brand">figureskating.guide</div>`;
}
const cardHtml = c => `<div class="card">${c.big ? `<div class="big">${c.big}</div>` : ''}${c.sub ? `<div class="sub">${c.sub}</div>` : ''}${c.url ? `<div class="url">${c.url}</div>` : ''}</div>`;

function encoder(file) {
  const tmp = file.replace(/\.mp4$/, '.part.mp4');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', '-r', String(FPS), tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
  return {
    write: buf => new Promise(r => ff.stdin.write(buf) ? r() : ff.stdin.once('drain', r)),
    end: () => new Promise((res, rej) => { ff.on('close', code => code === 0 ? (renameSync(tmp, file), res()) : rej(new Error('ffmpeg ' + code))); ff.stdin.end(); }),
  };
}

function capAt(m, t) {
  let ph = '';
  for (const k of m.keys) if (k.ph && k.t <= t + 1e-6) ph = k.ph;
  return ph;
}

const scenes = spec.scenes;
const files = [];

/* CAPTIONS THAT CAN BE READ — 19/12/2026, Martyn: the phase captions changed too fast to
   read. Two fixes. Fewer captions: a phase closer than GAP seconds (move time) to the one
   before is dropped, unless it names the take-off, the pick or the landing, which then
   displaces the earlier one. And slower where it matters: every caption kept is on screen
   for at least MIN seconds, the move slowed under it as far as that needs (slow motion
   through the jump, real speed through the long glides). */
const GAP = 0.35, MIN = 1.5;
const KEY = /take-?off|pick|touches down|peak|three turn|leave/i;
function schedule(m, speed) {
  const D = m.duration, kept = [];
  for (const k of m.keys) {
    if (!k.ph) continue;
    const prev = kept[kept.length - 1];
    if (prev && (k.t - prev.t) * D < GAP) {
      if (KEY.test(k.ph) && !KEY.test(prev.ph)) kept[kept.length - 1] = { t: prev.t, ph: k.ph };
      continue;
    }
    kept.push({ t: k.t, ph: k.ph });
  }
  /* segments in move time, each given max(natural/speed, MIN) seconds of video */
  return kept.map((c, i) => { const end = i + 1 < kept.length ? kept[i + 1].t : 1;
    return { ...c, end, secs: Math.max((end - c.t) * D / speed, i + 1 < kept.length ? MIN : (end - c.t) * D / speed) }; });
}

async function renderScene(sc, idx) {
  const m = MOVES[sc.move];
  const view = sc.view || 'side';
  const { rig, byView } = rigFor(sc.move, [...new Set(['top', view, 'rear'])], { body: true });
  const segs = schedule(m, sc.speed || 0.9);
  const hold = sc.hold ?? 1.2;
  const file = join(out, `scene-${String(idx + 1).padStart(2, '0')}.mp4`);
  const enc = encoder(file);
  let n = 0;
  const frame = async (t, cap) => {
    rig.seek(Math.round((rig.frames - 1) * Math.min(1, t)));
    await paint(sceneHtml(sc, idx, scenes.length, standalone(byView[view]), lower(byView), cap));
    await enc.write(await shot()); n++;
  };
  for (const g of segs) {
    const f = Math.max(1, Math.round(g.secs * FPS));
    for (let k = 0; k < f; k++) await frame(g.t + (g.end - g.t) * k / f, g.ph);
  }
  const last = segs[segs.length - 1];
  for (let k = 0; k < Math.round(hold * FPS); k++) await frame(1, last.ph);
  await enc.end(); files.push(file); console.log('scene', idx + 1, sc.move, n, 'frames', (n / FPS).toFixed(1), 's');
}
async function renderCard(c, name) {
  const file = join(out, `${name}.mp4`); const enc = encoder(file);
  await paint(cardHtml(c)); const img = await shot();
  for (let k = 0; k < Math.round(c.secs * FPS); k++) await enc.write(img);
  await enc.end(); files.push(file);
}

if (si !== -1) {
  const id = process.argv[si + 1], t = Number(process.argv[si + 2]);
  const idx = Math.max(0, scenes.findIndex(s => s.move === id));
  const sc = scenes[idx] || { move: id, name: id, line: '' };
  const view = sc.view || 'side';
  const { rig, byView } = rigFor(id, [...new Set(['top', view, 'rear'])], { body: true });
  rig.seek(Math.round((rig.frames - 1) * t));
  await paint(sceneHtml(sc, idx, scenes.length, standalone(byView[view]), lower(byView), capAt(MOVES[id], t)));
  await page.screenshot({ path: join(out, `still-${id}-${t}.png`) });
  if (spec.intro) { await paint(cardHtml(spec.intro)); await page.screenshot({ path: join(out, 'still-intro.png') }); }
  if (spec.outro) { await paint(cardHtml(spec.outro)); await page.screenshot({ path: join(out, 'still-outro.png') }); }
  await b.close(); process.exit(0);
}

if (spec.intro) await renderCard(spec.intro, 'scene-00');
for (let i = 0; i < scenes.length; i++) await renderScene(scenes[i], i);
if (spec.outro) await renderCard(spec.outro, 'scene-99');
await b.close();
writeFileSync(join(out, 'list.txt'), files.map(f => `file '${f}'`).join('\n'));
const silent = join(out, 'silent.mp4');
await new Promise((res, rej) => spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', join(out, 'list.txt'), '-c', 'copy', silent], { stdio: 'inherit' }).on('close', c => c ? rej(new Error('concat')) : res()));
console.log('wrote', silent);
