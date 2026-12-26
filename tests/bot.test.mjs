import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, ABILITIES } from '../js/levels.js';
import { botMove, rollDice } from '../js/bot.js';
import { go, fresh, roll } from './helpers.mjs';

test('연습 짝(봇)은 모든 공항·능력에서 항상 규칙에 맞는 수를 둔다', () => {
  for (let g = 0; g < 30; g++) {
    const lv = LEVELS[g % LEVELS.length];
    const ab = ABILITIES[g % ABILITIES.length];
    let s = fresh(lv.id, ab);
    let hand = null;
    while (s.phase !== 'result') {
      if (s.phase === 'brief') { s = roll(s); hand = { cap: rollDice(), cop: rollDice() }; continue; }
      const seat = s.turn;
      const dice = hand[seat].map((v, die) => ({ v, die })).filter((d) => !s.used[seat].includes(d.die));
      const m = botMove(s, seat, dice);
      assert.ok(m, `봇이 둘 수를 못 찾음 (${lv.id}, ${ab})`);
      s = go(s, m);
    }
  }
});
