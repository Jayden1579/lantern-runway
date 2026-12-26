import test from 'node:test';
import assert from 'node:assert/strict';
import { whyNot, preview, slotsFor } from '../js/engine.js';
import { LEVELS, ABILITIES } from '../js/levels.js';
import { fresh, roll, put } from './helpers.mjs';

test('무작위 비행 1200판: 막히는 상황 없이 항상 끝난다', () => {
  for (let g = 0; g < 1200; g++) {
    let s = fresh(LEVELS[g % LEVELS.length].id, ABILITIES[g % ABILITIES.length]);
    let guard = 0;
    while (s.phase !== 'result') {
      assert.ok(++guard < 200);
      if (s.phase === 'brief') { s = roll(s); continue; }
      const moves = [];
      for (const slot of slotsFor(s.turn, s)) for (let v = 1; v <= 6; v++) if (!whyNot(s, s.turn, slot, v)) moves.push([slot, v]);
      // 어떤 눈이 남아 있어도 둘 곳이 있어야 한다
      for (let v = 1; v <= 6; v++) assert.ok(moves.some((m) => m[1] === v), `둘 곳이 없음 (v=${v})`);
      const [slot, v] = moves[Math.floor(Math.random() * moves.length)];
      assert.ok(preview(s, s.turn, slot, v).k);
      s = put(s, slot, v);
    }
  }
});
