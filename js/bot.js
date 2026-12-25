// 혼자 연습할 때의 짝. 공개된 상태와 "자기 주사위"만 본다 (사람의 주사위는 모른다).
import {
  ROUNDS, DICE, TILT_LIMIT, other, slotsFor, whyNot, coffeeCost, nextCloud, runway, windOf,
  drag, brake, cellsFor, altitude, missing, MANDATORY,
} from './engine.js';
import { levelById } from './levels.js';

function flightValue(s, cells) {
  const rw = runway(s);
  const lv = levelById(s.level);
  const alt = altitude(s);
  let v = 0;
  for (let i = 1; i <= cells; i++) {
    const c = s.pos + i;
    if (c > rw.to) return -60;
    if (lv.peaks.some(([p, h]) => p === c && alt <= h)) return -60;
    if (s.clouds.some((k) => k.c === c && k.hp > 0)) v -= 6 + s.hits * 8;
  }
  const pos = s.pos + cells;
  const roundsLeft = ROUNDS - 1 - s.round;
  if (lv.peaks.some(([p, h]) => p === pos && alt - 1 <= h)) return -60;
  for (const [p, h] of lv.peaks) { // 고도가 남았을 때 산을 넘을 수 있는가
    if (p > pos && p - pos > (ROUNDS - h - s.round) * 3) v -= 40;
    if (p > pos) v -= Math.max(0, (p - pos) - (ROUNDS - h - s.round) * 2) * 4;
  }
  const min = rw.from - pos; const max = rw.to - pos;
  if (min > roundsLeft * 3 || max < roundsLeft) return v - 50;
  const ideal = roundsLeft * 1.8;
  const miss = min > ideal ? min - ideal : max < ideal ? ideal - max : 0;
  return v - miss * 3;
}

function score(s, seat, slot, v) {
  const o = other(seat);
  if (slot === 'yoke') {
    const ov = s.slots.yoke[o];
    const t = s.tilt + windOf(s) + (seat === 'cop' ? 1 : -1) * (v - (ov || 3.5));
    if (ov && Math.abs(t) > TILT_LIMIT) return -100;
    const w = s.round >= ROUNDS - 1 ? 5 : 2.2;
    return -Math.abs(t) * w - (ov ? 0 : Math.abs(v - 3.5) * 0.4);
  }
  if (slot === 'thr') {
    const ov = s.slots.thr[o];
    if (s.round === ROUNDS) return -(v + (ov || 3) - drag(s)) * 2;
    if (ov) return flightValue(s, cellsFor(v + ov - drag(s)));
    return [2, 3, 4, 5].reduce((a, g) => a + flightValue(s, cellsFor(v + g - drag(s))), 0) / 4;
  }
  if (slot === 'beam') {
    const c = nextCloud(s);
    if (!c) return -0.5;
    const near = c.c - s.pos <= 3 ? 1.6 : 0.9;
    return Math.min(v, c.hp) * near + (v >= c.hp ? 2 : 0);
  }
  if (slot === 'cup') return s.coffee < 3 ? 2 : 0;
  if (slot === 'pedal') {
    const gain = Math.min(5, v) - s.pedal[seat];
    if (gain <= 0) return -0.3;
    return s.pedal[seat] >= 4 ? gain : gain * (s.round >= 4 ? 2.4 : 0.9);
  }
  if (slot === 'flap') {
    const prev = s.flaps[s.flaps.length - 1] || 1;
    const late = s.round - 1 - s.flaps.length;
    return 5 + late * 2.5 - (v - prev) * (s.flaps.length === 2 ? 0 : 1.3);
  }
  const late = s.round - 1 - s.gear.filter(Boolean).length;
  return 5 + late * 2.5 - (slot === 'gear1' ? 0 : v >= 4 ? 0.5 : 0);
}

// dice: [{ v, die }] 아직 안 놓은 주사위
export function botMove(s, seat, dice) {
  const slots = slotsFor(seat).filter((k) => [1, 2, 3, 4, 5, 6].some((v) => !whyNot(s, seat, k, v)));
  const need = missing(s, seat);
  const legal = (slot, v) => MANDATORY.includes(slot) || !whyNot({ ...s, used: { cap: [], cop: [] } }, seat, slot, v);
  let best = null;
  const pick = [];
  const rec = (i, usedSlots, total) => {
    if (i === dice.length) {
      if (need.some((k) => !usedSlots.includes(k))) return;
      if (!best || total > best.total) best = { total, pick: pick.map((p) => ({ ...p })) };
      return;
    }
    for (const slot of slotsFor(seat)) {
      if (usedSlots.includes(slot) || !(slots.includes(slot) || need.includes(slot))) continue;
      if (MANDATORY.includes(slot) && !need.includes(slot)) continue;
      for (const v of new Set([dice[i].v, dice[i].v - 1, dice[i].v + 1])) {
        if (v < 1 || v > 6) continue;
        const cost = coffeeCost(dice[i].v, v);
        const spent = pick.slice(0, i).reduce((a, p) => a + p.cost, 0);
        if (cost + spent > s.coffee || !legal(slot, v)) continue;
        pick[i] = { slot, v, from: dice[i].v, die: dice[i].die, cost, sc: score(s, seat, slot, v) };
        rec(i + 1, [...usedSlots, slot], total + pick[i].sc - cost * 2.2);
      }
    }
    pick.length = i;
  };
  rec(0, [], 0);
  if (!best) return null;
  // 놓는 순서: 짝이 기다리는 칸 → 탐조등(구름이 가까우면) → 조종간 → 장치 → 출력
  const o = other(seat);
  const cloudNear = nextCloud(s) && nextCloud(s).c - s.pos <= 3;
  const order = (p) => {
    if (p.slot === 'yoke') return s.slots.yoke[o] ? 0 : 3;
    if (p.slot === 'beam') return cloudNear ? 1 : 5;
    if (p.slot === 'thr') return s.slots.thr[o] ? 4 : 6;
    if (p.slot === 'cup') return s.coffee === 0 ? 2 : 7;
    return 4.5;
  };
  const ok = best.pick.filter((p) => !whyNot(s, seat, p.slot, p.v));
  ok.sort((a, b) => order(a) - order(b));
  const m = ok[0];
  return m && { t: 'place', seat, slot: m.slot, v: m.v, from: m.from, die: m.die };
}

export const rollDice = (n = DICE, rnd = Math.random) => Array.from({ length: n }, () => 1 + Math.floor(rnd() * 6));
