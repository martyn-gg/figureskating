/* WHAT A JUMP IS, IN WORDS — 23/12/2026, Martyn: the Jumps list read "LBI takeoff, off the
   edge, 1 rotation to RBO", which is the chips on the page again and nothing to a skater
   who does not read edge codes yet. The one-line summary of a jump, a double and a
   combination, for gen-derived.mjs. The edges stay in the chips and under The edges. */
export const JUMP_SAYS = {
  waltz: 'The first jump, and the only one with a forward takeoff apart from the Axel it grows into.',
  toeLoop: 'One turn off a back outside edge, helped up by the toe pick of the other foot.',
  salchow: 'One turn off a back inside edge with no toe pick, started by the free leg swinging through.',
  loop: 'One turn off a back outside edge with no toe pick, landing on the same edge it left.',
  euler: 'One turn off a back outside edge that lands on the other foot, used to join two jumps.',
  axel: 'A forward takeoff and one and a half turns: the waltz jump with a whole turn added.',
};
export const doubleSays = j => {
  const name = j.eponym ? j.name.replace(/^Double /, '') : j.name.replace(/^Double /, '').toLowerCase();
  if (j.takeoff.dir === 'F') return `The ${name} with another turn: a forward takeoff and two and a half turns.`;
  return `The ${name} with a second turn: off a back ${j.takeoff.edge === 'O' ? 'outside' : 'inside'} edge, ` +
    `${j.assisted ? 'with the toe pick' : 'no toe pick'}.`;
};
const N = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
const turns = n => `${N[Math.floor(n)]}${n % 1 ? ' and a half' : ''} turns`;
const lower = j => (j.count === 1 && j.eponym ? j.name : j.name.charAt(0).toLowerCase() + j.name.slice(1));
const a = (s, cap) => `${cap ? 'A' : 'a'}${/^[AE]/.test(s) ? 'n' : ''} ${s}`;
export const comboSays = c => c.third
  ? `${a(lower(c.first), true)}, an Euler, then ${a(lower(c.third))}: ${turns(c.rotations)} in all.`
  : `${a(lower(c.first), true)}, then ${a(lower(c.second))} straight from its landing: ${turns(c.rotations)} in all.`;
