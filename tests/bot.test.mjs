import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS } from '../js/levels.js';
import { botMove, rollDice } from '../js/bot.js';
import { go, fresh, roll } from './helpers.mjs';

test('연습 짝(봇)은 항상 규칙에 맞는 수를 둔다', () => {
  for (let g = 0; g < 36; g++) {
    let s = fresh(LEVELS[g % LEVELS.length].id);
    let hand = null;
    while (s.phase !== 'result') {
      if (s.phase === 'brief') { s = roll(s); hand = { cap: rollDice(), cop: rollDice() }; continue; }
      const seat = s.turn;
      const dice = hand[seat].map((v, die) => ({ v, die })).filter((d) => !s.used[seat].includes(d.die));
      const m = botMove(s, seat, dice);
      assert.ok(m, '봇이 둘 수를 못 찾음');
      s = go(s, m);
    }
  }
});
