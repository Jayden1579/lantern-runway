import assert from 'node:assert/strict';
import { newRoom, apply } from '../js/engine.js';

export const go = (s, a) => { const n = apply(s, a); assert.ok(n, `거부됨: ${JSON.stringify(a)}`); return n; };
export const fresh = (level = 'yul', ability = 'none') => {
  let s = go(newRoom('A'), { t: 'sit', seat: 'cop', pid: 'B' });
  s = go(s, { t: 'level', id: level });
  s = go(s, { t: 'ability', id: ability });
  return go(s, { t: 'start' });
};
export const roll = (s) => go(go(s, { t: 'ready', seat: 'cap', round: s.round }), { t: 'ready', seat: 'cop', round: s.round });
export const put = (s, slot, v, from = v, flip = false) => {
  const seat = s.turn;
  const die = [0, 1, 2, 3].find((d) => !s.used[seat].includes(d));
  return go(s, { t: 'place', seat, slot, v, from, die, flip });
};
