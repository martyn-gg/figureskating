/* PATTERN DANCES — 03/10/2026, Session 26, Martyn: we need a section for Dance, and it
   was going to hold the pattern dances.

   A pattern dance is a fixed list of steps skated to music: each step an edge, held for a
   number of beats, sometimes reached in a particular way (a progressive, a chassé, a swing
   roll). The step lists here are read off the dance diagrams in US Figure Skating's
   2026-27 rulebook, which carries every pattern dance with its step numbers, edges and
   beats, and the words for the abbreviations come from the key printed before them. The
   step list is recorded as facts; the rink patterns, measured off the diagrams,
   are withheld for now (components/DancePattern.astro says why).

   `how` is the abbreviation the diagram writes after or before the edge. Where the guide
   has an element for that kind of step, `turn` names it, and a step is linked to that
   element only when the guide's own model, run from the step before, lands on the edge
   the dance writes. Where it does not, the step is not linked and tools/dance.mjs says so,
   because that is the model and a governing body disagreeing, and worth knowing. */
import { exitState } from './skating.js';

export const DANCE_KEY = {
  Pr:    { word: 'progressive' },
  Ch:    { word: 'chassé', turn: 'chasse' },
  SlCh:  { word: 'slide chassé' },
  SwR:   { word: 'swing roll' },
  sw:    { word: 'swing', note: 'the free leg swung through' },
  CR:    { word: 'cross roll', turn: 'crossroll' },
  XB:    { word: 'cross step behind', turn: 'crossbehind' },
  XF:    { word: 'cross step in front' },
  CSt:   { word: 'C step', turn: 'mohawk' },
  opCSt: { word: 'open C step', turn: 'mohawk' },
};

/** "RFOI" → the first edge as a state; a change of edge is written as both letters. */
export const edgeOfStep = s => ({ foot: s.edge[0], dir: s.edge[1], edge: s.edge[2] });

/** The one edge a step is skated on, from any spelling of it ("XB-LFI", "RFI-Pr",
    "LFO-SwR"): 'O' or 'I', or null where the step holds two (a change of edge, or a
    turn inside the step), which no single colour can name. */
export function edgeOfCode(code) {
  const m = /([LR])([FB])(OI|IO|O|I)/.exec(code || '');
  if (!m || m[3].length > 1) return null;
  if (/(^|[^A-Z])3|-?(Rk|Ctr|Br)\b|Tw/.test(code.slice(m.index + m[0].length))) return null;
  return m[3];
}

/** The step a dance step follows, wrapping round: a pattern repeats. The step before
    a change of edge ends on its second letter. */
export const before = (steps, i) => {
  const p = steps[(i - 1 + steps.length) % steps.length];
  return { foot: p.edge[0], dir: p.edge[1], edge: p.edge[p.edge.length - 1] };
};

/** The element a step's `how` names, if the guide's model agrees with the dance about
    where it lands. Returns { slug } or { disagrees: exitState } or null. */
export function stepLink(steps, i) {
  const s = steps[i], k = s.how && DANCE_KEY[s.how];
  if (!k || !k.turn) return null;
  const from = before(steps, i), to = edgeOfStep(s);
  const ex = exitState(from, k.turn);
  const lab = e => `${e.foot}${e.dir}${e.edge}`;
  if (lab(ex) === lab(to)) return { slug: `${lab(from).toLowerCase()}-${k.turn}` };
  return { disagrees: lab(ex), from: lab(from) };
}

export const totalBeats = steps =>
  steps.reduce((a, s) => a + (Array.isArray(s.beats) ? s.beats.reduce((x, y) => x + y, 0) : s.beats), 0);

/** A chart row's beats as written, "2+1" or "0.5+0.5", summed. */
export const rowBeats = r => r.beats.split('+').reduce((a, b) => a + Number(b), 0);

/** Beats in one pattern, whichever form the dance is written in; null where its source gives none. */
export const patternBeats = D => D.chart && !D.chart[0].beats ? null : D.chart ? D.chart.reduce((a, r) => a + rowBeats(r), 0) : totalBeats(D.steps);

/** Beats the timing chart says one pattern should take, and how far off a step list
    may be: the seconds are rounded to whole seconds, which at these tempi is up to
    about a beat and a half. */
export const expectedBeats = D => D.patternSeconds && {
  beats: D.bpm * D.patternSeconds / 60,
  slack: D.bpm / 120 + 0.5,
};
