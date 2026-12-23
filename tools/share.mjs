/* SHARE CARDS — 17/12/2026, Martyn: a 1200 x 630 picture for every page, so a link posted
   on Instagram or Facebook shows the page and not the app icon (docs/roadmap.md, "Small
   and ready").

   Each card is made from the built page itself, so it can never show a drawing the page
   does not have: the page is opened from dist/, given a moment for its rig or formation
   to mount, and then covered with a card made of its own parts, its title, its one-line
   description and its first drawing, in its own fonts and colours. The card is cut out
   and saved as public/share/<path>.png, and Base.astro points og:image at it when the
   file exists, the icon when it does not.

   A page is redrawn only when what the card is made from has changed: a hash of the built
   page's title, description, first figure and the frame it draws, made without a browser, is kept in
   public/share/manifest.json. `--stamp` records the hashes without drawing anything.

   The deployment builds on GitHub without a browser, so the cards are made here and
   committed, like the icons (tools/icons.mjs).

       npm run build && node tools/share.mjs            only what changed
       node tools/share.mjs --all                       everything
       node tools/share.mjs elements/lfo/ watching/     just these
*/
import { mkdirSync, readFileSync, writeFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { browser, serveDist, ROOT } from './_rig.mjs';
import { rigFor, pairFor, standalone } from './_dom.mjs';
import { FORMATIONS } from '../src/lib/synchro.js';

const DIST = join(ROOT, 'dist'), OUT = join(ROOT, 'public', 'share');
const COUNTRY = /^(au|nz|uk|us)\//;
const argv = process.argv.slice(2), ALL = argv.includes('--all'), STAMP = argv.includes('--stamp');
const only = argv.filter(a => !a.startsWith('--')).map(p => p.replace(/^\/|\/$/g, ''));

/* Every page that has its own address: the country copies share their original's card. */
const pages = [];
const walk = dir => {
  for (const e of readdirSync(dir)) {
    const f = join(dir, e);
    if (statSync(f).isDirectory()) walk(f);
    else if (e === 'index.html') {
      const rel = dirname(f).slice(DIST.length + 1);
      if (!COUNTRY.test(rel + '/') && !/^404/.test(rel)) pages.push(rel);
    }
  }
};
walk(DIST);
const todo = only.length ? pages.filter(p => only.includes(p)) : pages;

mkdirSync(OUT, { recursive: true });
const MANIFEST = join(OUT, 'manifest.json');
const manifest = existsSync(MANIFEST) ? JSON.parse(readFileSync(MANIFEST, 'utf8')) : {};
const nameOf = p => (p || 'home').replace(/\//g, '--');

const srv = await serveDist();
const b = await browser();
const page = await b.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1, colorScheme: 'light' });
await page.addInitScript(() => { try { localStorage.setItem('scheme', 'light'); } catch (e) {} });

/* THE DRAWING ITSELF IS IN THE HASH — 23/12/2026. A rig is drawn by its script, so the built
   page only names the move, and a move redrawn under the same name left its card showing the
   old picture: two days of redraws went by with every hash unchanged. So the frame the card
   parks on is drawn here too, off the renderer the page uses, and hashed with the rest. */
const drawnNow = fig => {
  const of = k => new RegExp(`data-${k}="([^"]*)"`).exec(fig)?.[1];
  const move = of('move'), pair = of('pair'), form = of('synchro');
  try {
    if (move || pair) { const { rig, byView } = move ? rigFor(move, ['side'], { body: true }) : pairFor(pair, ['side'], { body: true });
      rig.seek(Math.round((rig.frames - 1) * 0.45)); return standalone(byView.side, 'light'); }
    if (form) return JSON.stringify(FORMATIONS[form] ?? form);
  } catch (e) { console.log(`  ${move || pair}: not hashed, ${e.message}`); }
  return '';
};
/* What the card is made from: the title, the description, the first figure's opening tag
   (which names its move, formation or pair) and markup, and what that figure draws. */
const sourceHash = p => {
  const html = readFileSync(join(DIST, p, 'index.html'), 'utf8');
  const title = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1] || '';
  const desc = /<meta name="description" content="([^"]*)"/.exec(html)?.[1] || '';
  const fig = /<figure[\s\S]*?<\/figure>/.exec(html)?.[0] || '';
  return createHash('sha1').update(title + '\n' + desc + '\n' + fig + '\n' + drawnNow(fig)).digest('hex').slice(0, 12);
};

let made = 0, kept = 0;
for (const p of todo) {
  const hash = sourceHash(p);
  const file = join(OUT, `${nameOf(p)}.png`);
  if (STAMP) { manifest[p] = hash; kept++; continue; }
  if (!ALL && !only.length && manifest[p] === hash && existsSync(file)) { kept++; continue; }
  await page.goto(`${srv.origin}/${p}${p ? '/' : ''}`, { waitUntil: 'load' });
  await page.waitForTimeout(350);
  /* What the card will show, read before anything is changed. */
  const parts = await page.evaluate(() => {
    const h1 = document.querySelector('h1');
    const desc = document.querySelector('meta[name="description"]')?.content || '';
    /* The first real drawing: an SVG at least 140 px wide, outside the header and the
       tabs. The rig's three views and a formation are SVGs once their script runs, and
       of the rig's views the side one comes first, because it shows the body. */
    const svg = [...(v => v.length > 1 ? [v[1], v[0]] : v)([...document.querySelectorAll('.bf-views svg')]), ...document.querySelectorAll('main svg, article svg, .bf svg, figure svg')]
      .find(s => { const r = s.getBoundingClientRect(); return r.width >= 140 && r.height >= 60 && !s.closest('header, nav, .tabs'); });
    if (svg) {
      /* Park an animation where the page's own still would be. */
      const scrub = svg.closest('figure')?.querySelector('[data-scrub]');
      if (scrub) { scrub.value = String(Math.round(Number(scrub.max || 1000) * 0.45)); scrub.dispatchEvent(new Event('input', { bubbles: true })); }
    }
    return { title: h1 ? h1.textContent.trim() : document.title, desc, svg: svg ? svg.outerHTML.length + ':' + svg.getAttribute('viewBox') + ':' + (svg.closest('figure')?.dataset.move || svg.closest('figure')?.dataset.synchro || svg.closest('figure')?.dataset.pair || '') : '' };
  });
  await page.waitForTimeout(150);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => {
    const cs = getComputedStyle(document.body);
    const h1 = document.querySelector('h1');
    const desc = document.querySelector('meta[name="description"]')?.content || '';
    const svg = [...(v => v.length > 1 ? [v[1], v[0]] : v)([...document.querySelectorAll('.bf-views svg')]), ...document.querySelectorAll('main svg, article svg, .bf svg, figure svg')]
      .find(s => { const r = s.getBoundingClientRect(); return r.width >= 140 && r.height >= 60 && !s.closest('header, nav, .tabs'); });
    const card = document.createElement('div');
    card.id = 'share-card';
    card.style.cssText = `position:fixed;inset:0;width:1200px;height:630px;z-index:2147483647;
      background:${cs.backgroundColor};color:${cs.color};display:flex;box-sizing:border-box;
      padding:56px 56px 48px 72px;gap:40px;`;
    const left = document.createElement('div');
    left.style.cssText = 'flex:1 1 0;display:flex;flex-direction:column;min-width:0';
    const site = document.createElement('div');
    site.textContent = 'Field Guide to Figure Skating';
    site.style.cssText = `font:600 26px ${h1 ? getComputedStyle(h1).fontFamily : 'serif'};opacity:.7;margin-bottom:18px`;
    const t = document.createElement('div');
    t.textContent = h1 ? h1.textContent.trim() : document.title;
    const long = t.textContent.length > 28;
    t.style.cssText = `font:700 ${long ? 56 : 72}px/1.08 ${h1 ? getComputedStyle(h1).fontFamily : 'serif'};margin-bottom:22px`;
    const d = document.createElement('div');
    const title = h1 ? h1.textContent.trim() : '';
    d.textContent = desc.replace(/ From the Field Guide to Figure Skating\.$/, '').replace(title + ': ', '');
    d.style.cssText = `font:400 27px/1.4 ${cs.fontFamily};display:-webkit-box;-webkit-line-clamp:5;-webkit-box-orient:vertical;overflow:hidden`;
    const foot = document.createElement('div');
    foot.textContent = 'figureskating.guide';
    foot.style.cssText = `margin-top:auto;font:600 24px ${cs.fontFamily};opacity:.6`;
    /* The front page's title is the guide's name; it is not said twice. */
    if (t.textContent === site.textContent) left.append(t, d, foot); else left.append(site, t, d, foot);
    card.append(left);
    if (svg) {
      const right = document.createElement('div');
      right.style.cssText = 'flex:0 0 480px;display:flex;align-items:center;justify-content:center';
      /* Moved, not copied, so the page's own styles and the live frame come with it. */
      svg.style.cssText = 'width:480px;height:520px;max-width:none';
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      right.append(svg);
      card.append(right);
    } else {
      /* A page with no drawing shows the guide's own mark. */
      const right = document.createElement('div');
      right.style.cssText = 'flex:0 0 300px;display:flex;align-items:center;justify-content:center';
      const img = document.createElement('img');
      img.src = '/icon.svg'; img.style.cssText = 'width:260px;height:260px;opacity:.9';
      right.append(img); card.append(right);
    }
    document.body.append(card);
  });
  await page.waitForTimeout(200);
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: 1200, height: 630 } });
  await sharp(png).png({ palette: true, quality: 90, compressionLevel: 9 }).toFile(file);
  manifest[p] = hash; made++;
  if (made % 50 === 0) console.log(`  ${made} made`);
}
/* A page that is gone takes its card with it from the manifest; the file is left for
   git to show as deleted by whoever runs this. */
for (const k of Object.keys(manifest)) if (!pages.includes(k)) delete manifest[k];
writeFileSync(MANIFEST, JSON.stringify(manifest, null, 1));
await b.close(); srv.close?.();
console.log(`${made} cards made, ${kept} unchanged, ${pages.length} pages`);
process.exit(0);
