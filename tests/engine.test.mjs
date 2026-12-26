import test from 'node:test';
import assert from 'node:assert/strict';
import {
  newRoom, apply, coffeeCost, whyNot, checklist, brakeLimit,
  blueThreshold, orangeThreshold, advanceFor, leftCount, altitude, planesLeft,
} from '../js/engine.js';
import { go, fresh, roll, put } from './helpers.mjs';

test('방: 자리 앉기·교대·이어받기·능력 선택', () => {
  let s = newRoom('A');
  assert.equal(apply(s, { t: 'start' }), null, '혼자서는 시작 불가');
  assert.equal(apply(s, { t: 'sit', seat: 'cap', pid: 'B' }), null, '남의 자리 불가');
  assert.equal(apply(s, { t: 'sit', seat: 'cop', pid: 'A' }), null, '두 자리 차지 불가');
  s = go(s, { t: 'sit', seat: 'cop', pid: 'B' });
  s = go(s, { t: 'swap' });
  assert.deepEqual(s.seats, { cap: 'B', cop: 'A' });
  s = go(s, { t: 'ability', id: 'steering' });
  assert.equal(s.ability, 'steering');
  s = go(s, { t: 'sit', seat: 'cap', pid: 'C', force: true });
  assert.equal(s.seats.cap, 'C');
});

test('원본 상태를 바꾸지 않는다', () => {
  const s = roll(fresh());
  const before = JSON.stringify(s);
  put(s, 'axis', 3);
  assert.equal(JSON.stringify(s), before);
});

test('차례 교대, 재굴림 토큰 획득(6000ft/2000ft) 및 양측 재굴림', () => {
  let s = roll(fresh('yul'));
  assert.equal(s.turn, 'cap');
  assert.equal(altitude(s), 6000);
  assert.equal(s.rerolls, 1, '6000ft 라운드 진입 시 재굴림 토큰 1개 획득');
  assert.equal(apply(s, { t: 'place', seat: 'cop', slot: 'axis', v: 3, from: 3, die: 0 }), null);
  s = go(s, { t: 'rerollStart', seat: 'cap' });
  assert.equal(s.phase, 'reroll');
  assert.equal(s.rerolls, 0);
  s = go(s, { t: 'rerollDone', seat: 'cap', count: 2 });
  assert.equal(s.phase, 'reroll', '부기장 확인 대기');
  s = go(s, { t: 'rerollDone', seat: 'cop', count: 1 });
  assert.equal(s.phase, 'play', '양쪽 완료 후 배치 재개');
});

test('축(필수): 차이만큼 회전, ±3(X칸)에 닿으면 스핀 패배', () => {
  let s = put(put(roll(fresh()), 'axis', 3), 'axis', 5);
  assert.equal(s.tilt, 2);
  s = put(put(roll(fresh()), 'axis', 2), 'axis', 5);
  assert.equal(s.phase, 'result');
  assert.equal(s.result.win, false);
  assert.equal(s.result.why, 'endSpin');
});

test('엔진·공기역학 마커(기어/플랩) 및 충돌/초과 패배', () => {
  let s = roll(fresh('yul'));
  assert.equal(blueThreshold(s), 4);
  assert.equal(orangeThreshold(s), 8);
  assert.equal(advanceFor(s, 4), 0);
  assert.equal(advanceFor(s, 5), 1);
  assert.equal(advanceFor(s, 8), 1);
  assert.equal(advanceFor(s, 9), 2);
  // 기어 1/2 켜면 파랑 마커 5~6 사이로 이동 (<=5 정지)
  s = put(s, 'gear0', 2);
  assert.equal(blueThreshold(s), 5);
  assert.equal(advanceFor(s, 5), 0);
  // 플랩 1/2 켜면 주황 마커 9~10 사이로 이동 (<=9 1칸, >=10 2칸)
  s = put(s, 'flap0', 1);
  assert.equal(orangeThreshold(s), 9);
  assert.equal(advanceFor(s, 9), 1);
  assert.equal(advanceFor(s, 10), 2);
  // YUL: pos=0, index 2에 비행기 1대 -> 2칸 전진(5+5=10)하면 비행기 충돌 패배!
  s = put(s, 'eng', 5);
  s = put(s, 'eng', 5);
  assert.equal(s.phase, 'result');
  assert.equal(s.result.why, 'endCollide');
});

test('무전: 현재 위치=1 기준으로 주사위 숫자 칸 비행기 제거', () => {
  let s = roll(fresh('yul')); // planes: [0, 0, 1, 2, 1, 3, 2]
  assert.equal(s.approach[2], 1);
  s = put(s, 'radCap', 3); // pos=0 -> index 0+(3-1)=2
  assert.equal(s.approach[2], 0);
  // 부기장 무전 2칸 연속 사용 가능
  s = put(s, 'radCop0', 4); // index 3: 2 -> 1
  assert.equal(s.approach[3], 1);
  s = put(s, 'cup0', 1);
  s = put(s, 'radCop1', 4); // index 3: 1 -> 0
  assert.equal(s.approach[3], 0);
});

test('기어(순서 무관), 플랩(위부터 순서대로), 브레이크(좌부터 순서대로)', () => {
  let s = roll(fresh('yul'));
  assert.equal(whyNot(s, 'cap', 'gear2', 6), null, '기어는 순서 무관');
  assert.ok(whyNot(s, 'cap', 'gear0', 3), '기어 1/2에 3 불가');
  assert.ok(whyNot(s, 'cop', 'flap1', 2), '플랩 2/3은 1/2 전에 불가');
  assert.ok(whyNot(s, 'cap', 'brk1', 4), '브레이크 4는 2 전에 불가');
  assert.equal(whyNot(s, 'cap', 'brk0', 2), null);
  s = put(s, 'brk0', 2);
  assert.equal(brakeLimit(s), 2);
  s = put(s, 'flap0', 2);
  assert.equal(whyNot(s, 'cop', 'flap1', 2), null);
  s = put(s, 'brk1', 4);
  assert.equal(brakeLimit(s), 4);
});

test('필수 칸(축·엔진)을 비워 둘 수 없다', () => {
  let s = roll(fresh('yul'));
  s = put(s, 'radCap', 3); s = put(s, 'radCop0', 4);
  s = put(s, 'cup0', 1); s = put(s, 'cup1', 1);
  assert.equal(leftCount(s, 'cap'), 2);
  assert.ok(whyNot(s, 'cap', 'gear0', 1));
  assert.equal(whyNot(s, 'cap', 'axis', 1), null);
});

test('커피: ±1당 1개(1↔6 순환 불가), 집중 공용 3칸, 다음 라운드 유지', () => {
  assert.equal(coffeeCost(3, 3), 0);
  assert.equal(coffeeCost(3, 4), 1);
  assert.equal(coffeeCost(1, 6), 5, '1에서 6으로 바로 변경 불가');
  assert.equal(coffeeCost(1, 6, true), 0, '적응 뒤집기 시 0');
  let s = roll(fresh('yul'));
  s = put(s, 'cup0', 2);
  assert.equal(s.coffee, 1);
  assert.equal(apply(s, { t: 'place', seat: 'cop', slot: 'axis', v: 6, from: 1, die: 0 }), null);
  s = put(s, 'axis', 4, 3); // 커피 1개 써서 3->4
  assert.equal(s.coffee, 0);
});

test('연료 모듈(KUL): 라운드당 미배치 시 -6, 배치 시 눈만큼만 소모, 0 이하 패배', () => {
  let s = roll(fresh('kul'));
  assert.equal(s.fuel, 20);
  s = put(s, 'fuel', 2); // -2만 소모 예정
  s = put(s, 'axis', 3);
  s = put(s, 'axis', 3);
  s = put(s, 'eng', 2);
  s = put(s, 'eng', 2);
  s = put(s, 'radCop0', 2);
  s = put(s, 'cup0', 1);
  s = put(s, 'cup1', 1);
  assert.equal(s.round, 2);
  assert.equal(s.fuel, 18);
});

test('전체 7라운드 비행(YUL 몬트리올): 모든 승리 조건 충족 시 안전 착륙 성공', () => {
  let s = fresh('yul');
  // YUL planes: [0, 0, 1, 2, 1, 3, 2] (거리 6, 총 9대)
  // 각 라운드별: 기장(cap) 4수, 부기장(cop) 4수
  const plan = [
    // R1 (6000ft, cap 선공, pos 0 -> +1 -> pos 1): idx2(1), idx3(1) 제거, 기어 1/2, 플랩 1/2
    // blue: 4->5, orange: 8->9. 엔진 3+3=6 (1칸 -> pos 1, 안전)
    { cap: [['radCap', 3], ['gear0', 1], ['axis', 3], ['eng', 3]], cop: [['radCop0', 4], ['flap0', 1], ['axis', 3], ['eng', 3]] },
    // R2 (5000ft, cop 선공, pos 1 -> +1 -> pos 2): blue=6. idx3(1), idx4(1), idx5(1) 제거, 기어 3/4. 엔진 4+3=7 -> pos 2 (비어있음!)
    { cap: [['radCap', 3], ['gear1', 3], ['axis', 4], ['eng', 4]], cop: [['radCop0', 4], ['radCop1', 5], ['axis', 4], ['eng', 3]] },
    // R3 (4000ft, cap 선공, pos 2 -> +1 -> pos 3): blue=6. idx5(2남음->0), 기어 5/6(blue=7), 플랩 2/3(orange=10). 엔진 4+4=8 -> pos 3 (비어있음)
    { cap: [['radCap', 4], ['gear2', 5], ['axis', 2], ['eng', 4]], cop: [['radCop0', 4], ['flap1', 2], ['axis', 2], ['eng', 4]] },
    // R4 (3000ft, cop 선공, pos 3 -> +1 -> pos 4): blue=7, orange=10. idx6(2->0) 제거, 브레이크 2, 플랩 4/5(orange=11). 엔진 4+4=8 -> pos 4 (비어있음)
    { cap: [['radCap', 4], ['brk0', 2], ['axis', 5], ['eng', 4]], cop: [['radCop0', 4], ['flap2', 4], ['axis', 5], ['eng', 4]] },
    // R5 (2000ft, cap 선공, pos 4 -> +1 -> pos 5): blue=7, orange=11. 브레이크 4, 플랩 5/6(orange=12). 엔진 4+4=8 -> pos 5 (비어있음)
    { cap: [['brk1', 4], ['cup0', 1], ['axis', 3], ['eng', 4]], cop: [['flap3', 5], ['cup1', 1], ['axis', 3], ['eng', 4]] },
    // R6 (1000ft, cop 선공, pos 5 -> +1 -> pos 6 공항!): blue=7, orange=12. 브레이크 6(제동력 6). 엔진 4+4=8 -> pos 6 (공항 도착!)
    { cap: [['brk2', 6], ['cup0', 2], ['axis', 2], ['eng', 4]], cop: [['cup1', 2], ['cup2', 3], ['axis', 2], ['eng', 4]] },
    // R7 (0ft 최종 착륙, cap 선공, pos 6 공항): 엔진 2+2=4 <= 브레이크 6, 축 수평 0, 기어 3/3, 플랩 4/4, 비행기 0대!
    { cap: [['radCap', 1], ['cup0', 1], ['axis', 3], ['eng', 2]], cop: [['radCop0', 1], ['cup1', 1], ['axis', 3], ['eng', 2]] },
  ];

  for (const p of plan) {
    s = roll(s);
    const q = { cap: [...p.cap], cop: [...p.cop] };
    for (let i = 0; i < 8; i++) {
      const [slot, v] = q[s.turn].shift();
      s = put(s, slot, v);
    }
  }
  assert.equal(planesLeft(s), 0);
  assert.equal(s.phase, 'result', JSON.stringify(checklist(s)));
  assert.equal(s.result.win, true, `${s.result.why}: ${JSON.stringify(checklist(s))}`);
  assert.equal(s.result.stars, 3);
  assert.equal(apply(s, { t: 'start' }).game, 2);
});
