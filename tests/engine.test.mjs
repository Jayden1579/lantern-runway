import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newRoom, apply, coffeeCost, whyNot, checklist, brake, drag, cellsFor, leftCount, altitude,
} from '../js/engine.js';
import { LEVELS } from '../js/levels.js';
import { go, fresh, roll, put } from './helpers.mjs';

test('방: 자리 앉기·교대·이어받기', () => {
  let s = newRoom('A');
  assert.equal(apply(s, { t: 'start' }), null, '혼자서는 시작 불가');
  assert.equal(apply(s, { t: 'sit', seat: 'cap', pid: 'B' }), null, '남의 자리 불가');
  assert.equal(apply(s, { t: 'sit', seat: 'cop', pid: 'A' }), null, '두 자리 차지 불가');
  s = go(s, { t: 'sit', seat: 'cop', pid: 'B' });
  s = go(s, { t: 'swap' });
  assert.deepEqual(s.seats, { cap: 'B', cop: 'A' });
  s = go(s, { t: 'sit', seat: 'cap', pid: 'C', force: true });
  assert.equal(s.seats.cap, 'C');
});

test('원본 상태를 바꾸지 않는다', () => {
  const s = roll(fresh());
  const before = JSON.stringify(s);
  put(s, 'yoke', 3);
  assert.equal(JSON.stringify(s), before);
});

test('차례가 번갈아 오고, 남의 차례·같은 주사위는 거부', () => {
  let s = roll(fresh());
  assert.equal(s.turn, 'cap');
  assert.equal(apply(s, { t: 'place', seat: 'cop', slot: 'yoke', v: 3, from: 3, die: 0 }), null);
  s = go(s, { t: 'place', seat: 'cap', slot: 'yoke', v: 3, from: 3, die: 0 });
  assert.equal(s.turn, 'cop');
  s = put(s, 'yoke', 3);
  assert.equal(apply(s, { t: 'place', seat: 'cap', slot: 'thr', v: 3, from: 3, die: 0 }), null);
});

test('조종간: 차이만큼 기울고 바람이 더해진다', () => {
  let s = put(put(roll(fresh()), 'yoke', 5), 'yoke', 3);
  assert.equal(s.tilt, -2);
  s = put(put(roll(fresh('baramgol')), 'yoke', 3), 'yoke', 3);
  assert.equal(s.tilt, LEVELS.find((l) => l.id === 'baramgol').wind[0]);
  s = put(put(roll(fresh()), 'yoke', 1), 'yoke', 5);
  assert.equal(s.phase, 'result');
  assert.equal(s.result.win, false);
});

test('출력: 속도 구간과 항력', () => {
  assert.deepEqual([2, 4, 5, 7, 8, 12].map(cellsFor), [1, 1, 2, 2, 3, 3]);
  let s = roll(fresh());
  s = put(s, 'gear0', 1); s = put(s, 'flap', 1);
  assert.equal(drag(s), 1);
  s = put(s, 'thr', 4); s = put(s, 'thr', 4);
  assert.equal(s.speed, 7);
  assert.equal(s.pos, 2);
});

test('구름: 탐조등으로 두께를 깎고, 남은 구름은 충격', () => {
  let s = roll(fresh());
  s.clouds = [{ c: 3, hp: 4 }];
  s = put(s, 'beam', 3);
  assert.equal(s.clouds[0].hp, 1);
  s = put(s, 'thr', 6); s = put(s, 'thr', 6);
  assert.equal(s.pos, 3); assert.equal(s.hits, 1);
});

test('플랩은 같거나 큰 눈, 바퀴는 조건에 맞는 눈', () => {
  let s = roll(fresh());
  assert.ok(whyNot(s, 'cap', 'gear0', 2)); assert.ok(whyNot(s, 'cap', 'gear1', 3)); assert.ok(whyNot(s, 'cap', 'gear2', 5));
  assert.ok(whyNot(s, 'cap', 'flap', 5)); assert.ok(whyNot(s, 'cop', 'gear0', 1));
  s = put(s, 'cup', 1); s = put(s, 'flap', 4);
  assert.ok(whyNot(s, 'cop', 'flap', 3)); assert.equal(whyNot(s, 'cop', 'flap', 4), null);
});

test('필수 칸(조종간·출력)을 비워 둘 수 없다', () => {
  let s = roll(fresh());
  s = put(s, 'beam', 1); s = put(s, 'beam', 1); s = put(s, 'cup', 1); s = put(s, 'cup', 1);
  assert.equal(leftCount(s, 'cap'), 2);
  assert.ok(whyNot(s, 'cap', 'pedal', 6));
  assert.equal(whyNot(s, 'cap', 'yoke', 6), null);
});

test('커피: 비용 계산과 부족할 때 거부', () => {
  assert.equal(coffeeCost(3, 3), 0); assert.equal(coffeeCost(3, 4), 1);
  assert.equal(coffeeCost(1, 6), 2); assert.equal(coffeeCost(1, 5), 3); assert.equal(coffeeCost(2, 5), 2);
  const s = roll(fresh());
  assert.equal(apply(s, { t: 'place', seat: 'cap', slot: 'yoke', v: 6, from: 1, die: 0 }), null);
  assert.equal(put(s, 'yoke', 4, 3).coffee, 0);
});

test('페달: 낮은 쪽이 제동력, 더 낮은 눈으로 떨어지지 않는다', () => {
  let s = roll(fresh());
  s = put(s, 'pedal', 5); assert.equal(brake(s), 0);
  s = put(s, 'pedal', 3); assert.equal(brake(s), 3);
});

test('산: 낮은 고도로 지나가면 추락', () => {
  let s = roll(fresh('seoritjae'));
  s.round = 4; s.pos = 3; s.turn = 'cop';
  s = put(s, 'thr', 1); s = put(s, 'thr', 1);
  assert.equal(altitude({ round: 4 }), 3);
  assert.equal(s.result.why, 'endPeakFly');
});

test('전체 비행: 정해진 수순으로 착륙 성공, 별 3개', () => {
  let s = fresh();
  s.clouds = [{ c: 3, hp: 4 }, { c: 6, hp: 5 }]; // 난이도 조정과 무관하게 고정
  // 라운드별 [선공 기준이 아니라 자리별] 계획
  const plan = [
    { cap: [['yoke', 3], ['beam', 4], ['thr', 3], ['gear0', 1]], cop: [['yoke', 3], ['beam', 5], ['thr', 3], ['flap', 1]] },
    { cap: [['yoke', 4], ['gear1', 4], ['thr', 3], ['pedal', 5]], cop: [['yoke', 4], ['flap', 2], ['thr', 4], ['pedal', 5]] },
    { cap: [['yoke', 2], ['gear2', 2], ['thr', 4], ['cup', 1]], cop: [['yoke', 2], ['flap', 3], ['thr', 4], ['cup', 1]] },
    { cap: [['yoke', 2], ['beam', 2], ['thr', 4], ['cup', 1]], cop: [['yoke', 2], ['beam', 3], ['thr', 4], ['cup', 1]] },
    { cap: [['yoke', 2], ['beam', 2], ['thr', 1], ['cup', 1]], cop: [['yoke', 2], ['beam', 3], ['thr', 2], ['cup', 1]] },
    { cap: [['yoke', 2], ['beam', 2], ['thr', 3], ['cup', 1]], cop: [['yoke', 2], ['beam', 3], ['thr', 3], ['cup', 1]] },
  ];
  for (const p of plan) {
    s = roll(s);
    const q = { cap: [...p.cap], cop: [...p.cop] };
    for (let i = 0; i < 8; i++) { const [slot, v] = q[s.turn].shift(); s = put(s, slot, v); }
  }
  assert.equal(s.phase, 'result', JSON.stringify(checklist(s)));
  assert.equal(s.result.win, true, s.result.why);
  assert.equal(s.result.stars, 3);
  assert.ok(apply(s, { t: 'start' }).game === 2);
});
