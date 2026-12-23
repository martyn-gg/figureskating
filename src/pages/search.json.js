/* The search index, built once at build time and small enough to hold in a pocket.

   No server and no search service: this is a static site read on rink wi-fi, so
   search has to be a file the browser already has. Roughly three hundred records
   of five short fields comes out under 60 KB and the service worker caches it with
   everything else, which means search keeps working with the signal gone — the one
   thing a reference guide in a cold rink actually has to do.

   The fields are chosen for how a skater types, not for completeness:

     t  the name
     a  the OTHER names it goes by, which is the whole reason this exists — a page
        filed under a word the reader has never heard is a page they cannot find
     e  the edge code, LFO and the rest, because that is what gets typed
     s  the summary, so a description matches when a name does not
     k  the kind, so "jump" or "twizzle" narrows
     n  an element's name in each country whose programme names it differently,
        so a country copy of the search page can show it under that name
     c  the country a programme, test or exercise belongs to, so a country copy
        can sort the others after its own

   Nothing here is authored. It is read out of the collections, so a page cannot
   exist and be unsearchable, and tools/links.mjs asserts the count against the
   number of pages built. */
import { getCollection } from 'astro:content';
import { label } from '../lib/skating.js';
import { elementGroups, SECTION_NOTE } from '../lib/element-groups.js';
import { KIT } from '../lib/kit.js';
import { GLOSSARY } from '../lib/glossary.js';

export async function GET() {
  const [elements, exercises, tests, grades, conditioning, drills] = await Promise.all(
    ['elements', 'exercises', 'tests', 'grades', 'conditioning', 'drills'].map(c => getCollection(c)));

  const testName = id => tests.find(t => t.id === id)?.data.name ?? id;

  const docs = [
    /* THE SECTION PAGES — 19/09/2026. The elements page became a hub and its nine
       sections became pages, and the moment they existed the search checker said
       they could not be found, which is the assertion doing precisely its job.
       They are worth a record on their own terms: "twizzles" and "basics" are what
       a skater types, and landing on the list of them is a better answer than
       landing on one of them. Derived from SECTIONS like everything else, so a kind
       added tomorrow is searchable without anyone remembering. */
    ...elementGroups(elements).SECTIONS.map(sec => ({
      u: `elements/in/${sec.id}/`, t: sec.label, s: SECTION_NOTE[sec.id] ?? '',
      k: 'section', a: [], e: '',
    })),
    ...elements.map(e => ({
      u: `elements/${e.id}/`, t: e.data.name, s: e.data.summary, k: e.data.section ?? e.data.kind,
      a: e.data.aliases ?? [], e: e.data.entry ? label(e.data.entry) : '',
      ...(Object.keys(e.data.names ?? {}).length ? { n: e.data.names } : {}),
    })),
    ...exercises.map(x => ({
      u: `exercises/${x.id}/`,
      /* The unit word comes from the entry, exactly as the exercise page's own
         title does — Skills 8 is three sections and calling them exercises here
         would make search disagree with the page it links to. */
      t: `${testName(x.data.test.id)} · ${x.data.unit === 'section' ? 'Section ' : 'exercise '}${x.data.order}` +
         `${/^section/i.test(x.data.name) ? '' : ` — ${x.data.name}`}`,
      s: x.data.summary, k: 'exercise', a: [], e: '', c: 'UK',
    })),
    /* GRADES BY COUNTRY — 03/10/2026. The level names are the aliases, because a
       skater looking for their grade types "Basic 3" or "Pre-Bronze", not the name
       of the programme. Each is prefixed with the body, because Basic 1 and Novice 2
       are levels in more than one country and an alias has to land on one page. */
    { u: 'grades/', t: 'Grades by country', s: 'Each country\'s levels, linked to the elements they ask for',
      k: 'grades', a: ['levels', 'badges', 'learn to skate'], e: '' },
    ...grades.map(g => ({
      u: `grades/${g.id}/`, t: g.data.name, s: g.data.summary, k: 'grades',
      a: [...new Set(g.data.levels.flatMap(l => [l.name, ...l.aka].map(n => `${g.data.body} ${n}${g.data.levelSuffix ? ' ' + g.data.levelSuffix : ''}`)))], e: '', c: g.data.country,
    })),
    /* THE GLOSSARY AND THE FIRST SESSION — 04/10/2026, Session 28. The glossary is one
       page, so its terms go in the summary, where a search for a word finds it, rather
       than as aliases, which must each land on a page of their own. */
    { u: 'glossary/', t: 'Glossary', s: GLOSSARY.map(g => g.term).join(', '), k: 'glossary',
      a: ['terms', 'jargon', 'what does it mean'], e: '' },
    { u: 'first-session/', t: 'Your first session', s: 'Getting on and off the ice, which way to skate, where to stop, and never standing on metal',
      k: 'first session', a: ['rink etiquette', 'public session', 'first time'], e: '' },
    /* KIT AND OFF THE ICE — 04/10/2026, Session 28. */
    { u: 'kit/', t: 'Kit', s: 'The blade, the boot and how to look after them', k: 'kit',
      a: ['equipment', 'skates', 'gear'], e: '' },
    ...KIT.map(k => ({ u: `kit/${k.slug}/`, t: k.name, s: k.summary, k: 'kit', a: [], e: '' })),
    /* The watcher's pages on the two programmes (17/12/2026). */
    { u: 'watching/pairs/', t: 'Watching pairs: the two programmes', k: 'pair',
      s: 'What the short programme and the free skate ask of a pair, and how a pair skating score is made',
      a: ['pairs short programme', 'pairs free skate', 'pairs scoring', 'pair skating scoring'], e: '' },
    { u: 'watching/ice-dance/', t: 'Watching ice dance: the programmes', k: 'icedance',
      s: 'What a couple has to skate in the rhythm dance and the free dance, and how an ice dance score is made',
      a: ['rhythm dance', 'free dance', 'ice dance scoring'], e: '' },
    { u: 'watching/synchro/', t: 'Watching synchro: the programmes', k: 'synchro',
      s: 'What a synchro team has to skate in the short programme and the free skate, how it is scored, and synchro in Britain',
      a: ['synchro short programme', 'synchro free skate', 'synchro scoring', 'Synchro9', 'synchronized skating'], e: '' },
    { u: 'watching/singles/', t: 'Watching singles: the two programmes', k: 'jump',
      s: 'What the short programme and the free skate ask of a single skater, and how the score is made',
      a: ['short programme', 'short program', 'free skate', 'free skating', 'long programme', 'scoring', 'grade of execution', 'GOE'], e: '' },
    { u: 'off-ice/', t: 'Off the ice', s: 'What the body needs for the elements, and which elements need it',
      k: 'off-ice', a: ['off-ice training', 'conditioning', 'fitness'], e: '' },
    ...conditioning.map(c => ({ u: `off-ice/${c.id}/`, t: c.data.name, s: c.data.summary, k: 'off-ice', a: [], e: '' })),
    { u: 'drills/', t: 'Practice drills', s: 'The patterns coaches set to train an element, and what each one is for',
      k: 'drill', a: ['drills', 'practice', 'exercises to practise'], e: '' },
    ...drills.map(c => ({ u: `drills/${c.id}/`, t: c.data.name, s: c.data.summary, k: 'drill', a: c.data.aliases, e: '' })),
    ...tests.map(t => ({
      u: `tests/${t.id}/`, t: t.data.name,
      s: `${t.data.governingBody} · ${t.data.discipline}, level ${t.data.level}`,
      k: 'test', a: [], e: '', c: { BIS: 'UK', USFS: 'USA' }[t.data.governingBody],
    })),
  ];

  return new Response(JSON.stringify(docs), {
    headers: { 'content-type': 'application/json; charset=utf-8' },
  });
}
