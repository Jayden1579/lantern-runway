import test from 'node:test';
import assert from 'node:assert/strict';
import { LEVELS, ABILITIES } from '../js/levels.js';
import { botMove, botShouldReroll, botRerollIndices, botForesightDie, rollDice } from '../js/bot.js';
import { go, fresh, roll } from './helpers.mjs';

function makeRng(seed) {
  let x = (seed | 0) ^ 0x9e3779b9;
  return () => {
    x = (x + 0x6d2b79f5) | 0;
    let t = Math.imul(x ^ (x >>> 15), 1 | x);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test('연습 짝(봇)은 모든 공항·능력에서 재굴림·예측 포함 항상 규칙에 맞는 수를 둔다', () => {
  const rng = makeRng(20261227);
  for (let g = 0; g < 30; g++) {
    const lv = LEVELS[g % LEVELS.length];
    const ab = ABILITIES[g % ABILITIES.length];
    let s = fresh(lv.id, ab);
    let hand = null;
    while (s.phase !== 'result') {
      if (s.phase === 'brief') { s = roll(s); hand = { cap: rollDice(4, rng), cop: rollDice(4, rng) }; continue; }
      if (s.phase === 'reroll') {
        for (const seat of ['cap', 'cop']) {
          if (!s.rerollDone[seat]) {
            const dice = hand[seat].map((v, die) => ({ v, die })).filter((d) => !s.used[seat].includes(d.die));
            const idx = botRerollIndices(s, seat, dice);
            const freshDice = rollDice(idx.length, rng);
            idx.forEach((di, k) => { hand[seat][di] = freshDice[k]; });
            s = go(s, { t: 'rerollDone', seat, count: idx.length });
          }
        }
        continue;
      }
      const seat = s.turn;
      const dice = hand[seat].map((v, die) => ({ v, die })).filter((d) => !s.used[seat].includes(d.die));
      if (s.foresightReady && s.used.cap.length + s.used.cop.length === 0) {
        const fi = botForesightDie(s, seat, dice);
        if (fi >= 0) {
          hand[seat][fi] = rollDice(1, rng)[0];
          s = go(s, { t: 'foresight', seat });
          continue;
        }
      }
      if (s.rerolls >= 1 && botShouldReroll(s, seat, dice)) {
        s = go(s, { t: 'rerollStart', seat });
        continue;
      }
      const m = botMove(s, seat, dice);
      assert.ok(m, `봇이 둘 수를 못 찾음 (${lv.id}, ${ab})`);
      s = go(s, m);
    }
  }
});

test('봇 전술 검증: 앞 칸 비행기가 있으면 엔진보다 무전으로 먼저 제거한다', () => {
  let s = roll(fresh('hnd')); // pos=0, approach[1]=1
  // 기장이 [2, 3, 5, 6]을 들고 있고 상대가 엔진에 4를 미리 놓은 상황 -> 2로 무전 먼저 쳐야 충돌 방지
  s.slots.eng.cop = 4;
  s.used.cop = [0];
  const dice = [2, 3, 5, 6].map((v, die) => ({ v, die }));
  const m = botMove(s, 'cap', dice);
  assert.equal(m.slot, 'radCap');
  assert.equal(m.v, 2);
});

test('봇 전술 검증: 7라운드 위기에서는 재굴림 토큰을 발동하고, 안전 승리 패에서는 아낀다', () => {
  let s = roll(fresh('yul'));
  s.round = 7;
  s.pos = 6;
  s.approach = [0, 0, 0, 0, 0, 0, 0];
  s.gearOn = [true, true, true];
  s.flapsOn = [true, true, true, true];
  s.brakesOn = [true, true, false]; // brakeLimit = 4
  s.rerolls = 1;
  s.coffee = 0;
  s.tilt = 0;

  // 위기 패: [6, 6, 6, 6] -> 브레이크 한계 4를 절대 맞출 수 없음 -> 재굴림 발동해야 함
  const badDice = [6, 6, 6, 6].map((v, die) => ({ v, die }));
  assert.equal(botShouldReroll(s, 'cap', badDice), true);

  // 안전 패: 파트너가 axis=3, eng=2를 놓았고 기장 패 [3, 1, 4, 2] -> 바로 착륙 성공 -> 재굴림 불필요
  s.slots.axis.cop = 3;
  s.slots.eng.cop = 2;
  s.used.cop = [0, 1];
  const goodDice = [3, 1, 4, 2].map((v, die) => ({ v, die }));
  assert.equal(botShouldReroll(s, 'cap', goodDice), false);
});

test('RL 학습 봇 성능 회귀 검증: 기본 시나리오(YUL) 20판 승률 60% 이상', () => {
  const rng = makeRng(424242);
  let wins = 0;
  const N = 20;
  for (let g = 0; g < N; g++) {
    let s = fresh('yul');
    let hand = null;
    while (s.phase !== 'result') {
      if (s.phase === 'brief') { s = roll(s); hand = { cap: rollDice(4, rng), cop: rollDice(4, rng) }; continue; }
      if (s.phase === 'reroll') {
        for (const seat of ['cap', 'cop']) {
          if (!s.rerollDone[seat]) {
            const dice = hand[seat].map((v, die) => ({ v, die })).filter((d) => !s.used[seat].includes(d.die));
            const idx = botRerollIndices(s, seat, dice);
            const freshDice = rollDice(idx.length, rng);
            idx.forEach((di, k) => { hand[seat][di] = freshDice[k]; });
            s = go(s, { t: 'rerollDone', seat, count: idx.length });
          }
        }
        continue;
      }
      const seat = s.turn;
      const dice = hand[seat].map((v, die) => ({ v, die })).filter((d) => !s.used[seat].includes(d.die));
      if (s.rerolls >= 1 && botShouldReroll(s, seat, dice)) {
        s = go(s, { t: 'rerollStart', seat });
        continue;
      }
      const m = botMove(s, seat, dice);
      s = go(s, m);
    }
    if (s.result.win) wins++;
  }
  assert.ok(wins >= 12, `YUL 20판 승률이 너무 낮음: ${wins}/${N}`);
});
