// 혼자 연습할 때의 짝(봇). 공개된 상태와 자기 주사위만 본다 (사람의 주사위는 모른다).
import {
  ROUNDS, DICE, SPIN_LIMIT, MAX_COFFEE, MANDATORY, COFFEE_SLOTS,
  GEAR, FLAPS, BRAKES,
  other, slotsFor, whyNot, coffeeCost, windOf,
  airportPos, advanceFor, brakeLimit, blueThreshold, orangeThreshold,
  isFinalRound, hasFuel, missing, nextFlapIdx, nextBrakeIdx,
} from './engine.js';

function advanceValue(s, steps, immediate = true) {
  const ap = airportPos(s);
  const targetPos = s.pos + steps;
  if (targetPos > ap) return -160;
  let hits = 0;
  for (let i = 1; i <= steps; i++) {
    if (s.approach[s.pos + i] > 0) hits += s.approach[s.pos + i];
  }
  if (hits > 0) return immediate ? -180 : -45 * hits;
  const roundsLeftAfter = ROUNDS - 1 - s.round;
  const remain = ap - targetPos;
  if (remain > roundsLeftAfter * 2) return -120;
  let v = 0;
  if (roundsLeftAfter === 0) {
    v += remain === 0 ? 35 : -110;
  } else {
    // 공항까지 남은 칸과 남은 이동 라운드 비율에 맞춰 1~2칸 전진을 적극 유도
    const pace = remain / roundsLeftAfter;
    if (remain === 0) {
      v += steps === 0 ? 12 : 4;
    } else if (pace > 1.25) {
      v += steps === 2 ? 22 : steps === 1 ? 8 : -20;
    } else if (pace >= 0.85) {
      v += steps === 1 ? 18 : steps === 2 ? 12 : -14;
    } else {
      v += steps === 1 ? 15 : steps === 0 ? 5 : 4;
    }
  }
  return v;
}

function score(s, seat, slot, v) {
  const o = other(seat);

  if (slot === 'axis') {
    const ov = s.slots.axis[o];
    const wind = windOf(s);
    if (ov) {
      const t = s.tilt + wind + (seat === 'cop' ? v - ov : ov - v);
      if (Math.abs(t) >= SPIN_LIMIT) return -220;
      const w = isFinalRound(s) ? 35 : s.round >= ROUNDS - 2 ? 14 : 9;
      let sc = 12 - Math.abs(t) * w;
      if (isFinalRound(s) && t !== 0) sc -= 120;
      if (s.ability === 'steering' && ov === v && s.coffee < MAX_COFFEE) sc += 4;
      return sc;
    }
    // 선배치 시: 1이나 6은 스핀 위험이 크므로 중앙값(tilt·바람 보정)을 강하게 선호
    const idealDiff = -(s.tilt + wind);
    const est = seat === 'cop' ? 3.5 + idealDiff * 0.7 : 3.5 - idealDiff * 0.7;
    const clamped = Math.max(2, Math.min(5, est));
    const extremePen = (v === 1 || v === 6) ? 14 : 0;
    return 6 - Math.abs(v - clamped) * 5 - extremePen;
  }

  if (slot === 'eng') {
    const ov = s.slots.eng[o];
    if (isFinalRound(s)) {
      const lim = brakeLimit(s);
      if (ov) {
        const sum = ov + v;
        if (sum > lim) return -220;
        let sc = 35 - sum * 1.5;
        if (s.ability === 'mastery' && ov === v) sc += 3;
        return sc;
      }
      const target = Math.max(1, Math.min(3, lim / 2));
      return (v <= target ? 14 : -10 * (v - target)) - v * 2.5;
    }
    if (ov) {
      let sc = advanceValue(s, advanceFor(s, ov + v));
      if (s.ability === 'mastery' && ov === v) sc += 3;
      return sc;
    }
    // 상대 눈 1~6 기대값 + 파랑/주황 마커 고려 (아직 확정 이동 전이므로 무전 제거 여지 반영)
    let sumVal = 0;
    for (let g = 1; g <= 6; g++) sumVal += advanceValue(s, advanceFor(s, v + g), false);
    return sumVal / 6;
  }

  if (slot === 'radCap' || slot === 'radCop0' || slot === 'radCop1') {
    const idx = s.pos + (v - 1);
    if (idx >= s.approach.length || s.approach[idx] <= 0) return -3;
    const dist = v - 1;
    let sc = dist === 1 ? 34 : dist === 2 ? 22 : dist === 3 ? 13 : 8;
    if (s.approach[idx] >= 2) sc += 3;
    return sc;
  }

  if (COFFEE_SLOTS.includes(slot)) {
    if (s.coffee >= MAX_COFFEE) return -2;
    return s.coffee === 0 ? 7.5 : s.coffee === 1 ? 5 : 2.5;
  }

  if (slot === 'fuel') {
    const roundsLeft = ROUNDS - s.round + 1;
    const urgent = s.fuel <= roundsLeft * 3.5;
    const save = 6 - v;
    if (s.fuel <= 6) return save * 18 + 30;
    return urgent ? save * 6.5 : save * 3 - 1;
  }

  if (GEAR.some((g) => g.key === slot)) {
    const leftGear = s.gearOn.filter((x) => !x).length;
    const urgency = s.round >= ROUNDS - leftGear ? 24 : 13;
    return urgency + (s.round >= 4 ? 4 : 0);
  }

  if (FLAPS.some((f) => f.key === slot)) {
    const fi = nextFlapIdx(s);
    const leftFlaps = s.flapsOn.filter((x) => !x).length;
    const urgency = s.round >= ROUNDS - leftFlaps ? 26 : 14;
    return urgency + (fi === 0 && s.round <= 2 ? 3 : 0) + (s.round >= 4 ? 4 : 0);
  }

  if (BRAKES.some((b) => b.key === slot)) {
    const bi = nextBrakeIdx(s);
    return bi === 0 ? 20 : bi === 1 ? 16 : 10 + (s.round >= 5 ? 5 : 0);
  }

  return 0;
}

// dice: [{ v, die }] 아직 안 놓은 주사위
export function botMove(s, seat, dice) {
  const allSlots = slotsFor(seat, s);
  const need = missing(s, seat);
  const openSlots = allSlots.filter((k) => [1, 2, 3, 4, 5, 6].some((v) => !whyNot(s, seat, k, v)));
  // 재귀 시뮬레이션에서는 남은 주사위 전체를 배정하므로, 개별 칸 합법성만 체크(필수칸은 leaf에서 체크)
  const fakeFree = { ...s, used: { cap: [], cop: [] } };
  const canSlot = (slot, v, usedSlots) => {
    // 같은 라운드에 플랩/브레이크를 2단 연속 여는 경우도 반영
    if (slot.startsWith('flap')) {
      const fi = FLAPS.findIndex((f) => f.key === slot);
      const next = nextFlapIdx(s) + usedSlots.filter((u) => u.startsWith('flap')).length;
      if (fi !== next) return false;
      return FLAPS[fi].vals.includes(v);
    }
    if (slot.startsWith('brk')) {
      const bi = BRAKES.findIndex((b) => b.key === slot);
      const next = nextBrakeIdx(s) + usedSlots.filter((u) => u.startsWith('brk')).length;
      if (bi !== next) return false;
      return BRAKES[bi].vals.includes(v);
    }
    return !whyNot(fakeFree, seat, slot, v);
  };

  let best = null;
  const pick = [];

  // 후보 칸을 줄여서 분기 폭발 방지 (커피 빈칸은 첫 번째 빈칸 하나만 대표로 확장)
  const firstOpenCup = COFFEE_SLOTS.find((k) => !s.slots[k].v);

  const rec = (i, usedSlots, total, spent) => {
    if (i === dice.length) {
      if (need.some((k) => !usedSlots.includes(k))) return;
      if (!best || total > best.total) best = { total, pick: pick.map((p) => ({ ...p })) };
      return;
    }
    const candidates = allSlots.filter((slot) => {
      if (usedSlots.includes(slot)) return false;
      if (MANDATORY.includes(slot) && !need.includes(slot)) return false;
      if (COFFEE_SLOTS.includes(slot)) {
        // 열린 커피 칸 중 아직 안 쓴 첫 칸만 탐색 (동일 효과 중복 제거)
        const nextCup = COFFEE_SLOTS.find((c) => !s.slots[c].v && !usedSlots.includes(c));
        return slot === nextCup;
      }
      if (slot === 'radCop1' && !s.slots.radCop0 && !usedSlots.includes('radCop0')) return false;
      if (slot.startsWith('flap')) {
        const fi = FLAPS.findIndex((f) => f.key === slot);
        return fi === nextFlapIdx(s) + usedSlots.filter((u) => u.startsWith('flap')).length;
      }
      if (slot.startsWith('brk')) {
        const bi = BRAKES.findIndex((b) => b.key === slot);
        return bi === nextBrakeIdx(s) + usedSlots.filter((u) => u.startsWith('brk')).length;
      }
      return openSlots.includes(slot) || need.includes(slot) || slot === firstOpenCup;
    });

    const d = dice[i];
    const maxShift = s.coffee - spent;
    const vals = [];
    for (let v = Math.max(1, d.v - maxShift); v <= Math.min(6, d.v + maxShift); v++) {
      vals.push({ v, flip: false, cost: Math.abs(v - d.v) });
    }
    if (s.ability === 'adaptation' && !s.adaptUsed[seat] && !pick.some((p) => p.flip)) {
      const fv = 7 - d.v;
      if (fv !== d.v) vals.push({ v: fv, flip: true, cost: 0 });
    }

    for (const slot of candidates) {
      for (const opt of vals) {
        if (!canSlot(slot, opt.v, usedSlots)) continue;
        const sc = score(s, seat, slot, opt.v);
        const pen = opt.cost * 3.2 + (opt.flip ? 2.5 : 0);
        pick[i] = { slot, v: opt.v, from: d.v, die: d.die, flip: opt.flip, cost: opt.cost, sc };
        rec(i + 1, [...usedSlots, slot], total + sc - pen, spent + opt.cost);
      }
    }
    pick.length = i;
  };

  rec(0, [], 0, 0);
  if (!best) return null;

  // 놓는 순서: 바로 앞 비행기 무전 제거 → 짝이 기다리는 축 → 랜딩기어/플랩/브레이크 → 연료/커피 → 엔진
  const o = other(seat);
  const order = (p) => {
    if (p.slot === 'radCap' || p.slot === 'radCop0' || p.slot === 'radCop1') {
      const idx = s.pos + (p.v - 1);
      if (idx < s.approach.length && s.approach[idx] > 0 && p.v <= 3) return 0;
      return 5;
    }
    if (p.slot === 'axis') return s.slots.axis[o] ? 1 : 3.5;
    if (p.slot.startsWith('gear') || p.slot.startsWith('flap') || p.slot.startsWith('brk')) return 2;
    if (p.slot === 'fuel') return 2.5;
    if (p.slot === 'eng') return s.slots.eng[o] ? 4.5 : 6;
    if (COFFEE_SLOTS.includes(p.slot)) return s.coffee === 0 ? 1.5 : 7;
    return 5;
  };

  const legalNow = best.pick.filter((p) => !whyNot(s, seat, p.slot, p.v));
  legalNow.sort((a, b) => order(a) - order(b));
  const m = legalNow[0];
  return m && { t: 'place', seat, slot: m.slot, v: m.v, from: m.from, die: m.die, flip: !!m.flip };
}

// 재굴림 토큰 발동 시 봇이 다시 굴릴 주사위 인덱스 선택
export function botRerollIndices(s, seat, dice) {
  if (!dice.length) return [];
  // 마지막 라운드에서 엔진에 높은 눈만 남았거나, 앞 비행기 제거가 급한데 맞지 않으면 일부 재굴림
  const out = [];
  for (const d of dice) {
    if (isFinalRound(s) && !s.slots.eng[seat] && d.v >= 5) out.push(d.die);
    else if (s.pos + 1 < s.approach.length && s.approach[s.pos + 1] > 0 && d.v !== 2 && out.length < 1) out.push(d.die);
  }
  return out;
}

export const rollDice = (n = DICE, rnd = Math.random) => Array.from({ length: n }, () => 1 + Math.floor(rnd() * 6));
