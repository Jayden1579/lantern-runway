// 등불 활주로 AI 짝(봇).
// 공개된 계기판 상태와 자기 주사위만 보고(상대 주사위는 절대 보지 않음),
// 라운드 내 순차 시뮬레이션 + 정확한 정보순서 베이지안 기대값(Expectimax) +
// 자가 대국 강화학습(Self-Play RL)으로 학습된 가치 함수 가중치로 최적의 수를 고른다.
import {
  ROUNDS, DICE, SPIN_LIMIT, MAX_COFFEE, MAX_REROLLS, COFFEE_SLOTS,
  GEAR, FLAPS, BRAKES,
  other, slotsFor, whyNot, windOf,
  isFinalRound, hasFuel, missing, nextFlapIdx, nextBrakeIdx, leftCount,
} from './engine.js';

const BRAKE_LIMITS = [0, 2, 4, 6];
const INSTANT_DEATH = 10000;

// 자가 대국 강화학습(tests/train-bot.mjs, 8세대 CEM + 사람-유사 파트너 혼합 학습)으로 최적화된 가치 함수 가중치
export const WEIGHTS = {
  riskDeath: 788.65,
  unreach: 888.21,
  trafficUnf: 324.78,
  r7TiltDeath: 1600,
  r7BrakeDeath: 1600,
  r7SwitchDeath: 1500,

  tiltAbs: 9.36,
  tiltSq: 8.6,
  tiltEndScale: 2.42,
  nextWindTilt: 3.22,
  axisCenterBias: 0.5,

  paceProgress: 40.14,
  paceBehind: 68.82,
  arriveBonus: 18.4,
  flap3EarlyPen: 27.85,
  flap2EarlyPen: 11.5,
  gearEarlyPen: 14.41,
  gearAirportBonus: 16.53,

  // 교통량: 이동(pos 증가)을 방해하지 않도록 총량/밀집도 중심 + 소폭 근접 우선순위
  planeBase: 44.89,
  planeCluster: 15.27,
  planeNear1: 6.1,
  planeNear2: 2.1,
  planeBlock2: 12.92,
  planeTightScale: 1.65,

  // 스위치: 순차 플랩/기어/브레이크 진행도 및 마감 시급성
  gearBase: 54.58,
  gearUrgency: 48.92,
  flapBase: 49.78,
  flapUrgency: 42.53,
  flapSeqBonus: 7.7,
  brk1: 66.42,
  brk2: 40.45,
  brk3: 20.9,
  brkUrgency: 33.92,

  // 전체/개인 행동 예산 부족 시 낭비(커피 등) 강제 억제
  budgetDeficit: 92.08,
  slackScarcity: 14.42,
  budgetTightCofScale: 0.31,

  cof1: 15.53,
  cof2: 8.95,
  cof3: 4.24,
  cofLateBoost: 1.31,
  partnerCoffee: 9.11,

  fuelSave: 19.43,
  fuelDeficit: 48.51,

  steeringBonus: 9,
  masteryBonus: 10,
  adaptSave: 4,

  r7BrakeMargin: 5,
  starBonus: 6,

  partnerDiceDiscount: 0.35,
  partnerRadioTrust: 0.9,
  rerollCost: 45.73,
  rerollCostR7: 3,
  rerollCrisisGain: 30.9,
};

// ── 수학 도우미: k개의 미공개 주사위 중 최선의 눈을 고를 때의 정확한 기대값 ──
const _tmp6 = new Float64Array(6);
function expectedMaxOfDice(vals, k) {
  if (k <= 0) return vals[0];
  _tmp6[0] = vals[0]; _tmp6[1] = vals[1]; _tmp6[2] = vals[2];
  _tmp6[3] = vals[3]; _tmp6[4] = vals[4]; _tmp6[5] = vals[5];
  for (let i = 1; i < 6; i++) {
    const x = _tmp6[i];
    let j = i - 1;
    while (j >= 0 && _tmp6[j] > x) { _tmp6[j + 1] = _tmp6[j]; j--; }
    _tmp6[j + 1] = x;
  }
  let ev = 0;
  let prevP = 0;
  for (let i = 0; i < 6; i++) {
    const p = Math.pow((i + 1) / 6, k);
    ev += _tmp6[i] * (p - prevP);
    prevP = p;
  }
  return ev;
}

function probReachFace(target, k, c) {
  if (k <= 0 || target < 1 || target > 6) return 0;
  const lo = Math.max(1, target - c);
  const hi = Math.min(6, target + c);
  const cnt = hi - lo + 1;
  return 1 - Math.pow(1 - cnt / 6, k);
}

const GEAR_KEYS = GEAR.map((g) => g.key);
const FLAP_KEYS = FLAPS.map((f) => f.key);
const BRAKE_KEYS = BRAKES.map((b) => b.key);

// ── 라운드 종료 상태 정밀 평가 ────────────────────────────────
function evalPostRound(
  s, seat, W,
  pos, app, tilt, gearCnt, flapCnt, brkCnt,
  coffee, rerolls, fuelVal, fuelPlaced,
  r7Speed, r7SpeedDone, usedAdapt,
  partnerRadOpen, partnerSpareDice,
) {
  const ap = app.length - 1;
  const round = s.round;
  const finalR = round === ROUNDS;
  const roundsLeftAfter = ROUNDS - round;                  // 0..6
  const moveRoundsAfter = Math.max(0, ROUNDS - 1 - round); // 0..5
  const rem = ap - pos;
  const blue = 4 + gearCnt;
  const orange = 8 + flapCnt;
  const brkLim = BRAKE_LIMITS[brkCnt];

  let sc = 0;

  // 1. 기울기(축)
  if (Math.abs(tilt) >= SPIN_LIMIT) return -INSTANT_DEATH;
  if (finalR) {
    if (tilt !== 0) sc -= W.r7TiltDeath;
  } else {
    const endMult = round >= ROUNDS - 2 ? W.tiltEndScale : round >= ROUNDS - 3 ? 1.5 : 1.0;
    sc -= (W.tiltAbs * Math.abs(tilt) + W.tiltSq * tilt * tilt) * endMult;
    const nw = windOf(s, round + 1);
    if (nw !== 0) sc -= W.nextWindTilt * Math.abs(tilt + nw);
  }

  // 2. 위치·전진 페이스·공기역학 시너지
  const gearLeft = 3 - gearCnt;
  const flapLeft = 4 - flapCnt;

  if (!finalR) {
    if (pos > ap) return -INSTANT_DEATH;
    if (rem > moveRoundsAfter * 2) {
      sc -= W.unreach + (rem - moveRoundsAfter * 2) * 160;
    } else if (orange >= 12 && rem > moveRoundsAfter) {
      sc -= W.unreach + (rem - moveRoundsAfter) * 140;
    }

    sc += pos * W.paceProgress;
    if (rem === 0) {
      sc += W.arriveBonus + (blue - 4) * W.gearAirportBonus;
    } else if (moveRoundsAfter > 0) {
      const needTwos = Math.max(0, rem - moveRoundsAfter);
      if (needTwos > 0) {
        sc -= needTwos * W.paceBehind;
        if (flapLeft < roundsLeftAfter) {
          if (orange >= 12) sc -= W.flap3EarlyPen * needTwos * 2;
          else if (orange === 11) sc -= W.flap3EarlyPen * needTwos;
          else if (orange === 10) sc -= W.flap2EarlyPen * needTwos;
        }
      }
      const pace = rem / moveRoundsAfter;
      if (blue >= 7 && pace >= 0.9 && moveRoundsAfter >= 2 && gearLeft < roundsLeftAfter) {
        sc -= W.gearEarlyPen * pace;
      }
    }
  } else {
    if (pos < ap) return -INSTANT_DEATH;
    if (r7SpeedDone) {
      if (r7Speed > brkLim) sc -= W.r7BrakeDeath + (r7Speed - brkLim) * 40;
      else sc += Math.min(4, brkLim - r7Speed) * W.r7BrakeMargin;
    }
  }

  // 3. 진입 트랙 비행기(교통량) — 6라운드 엔진 전까지 모두 제거되어야 함
  let totalPlanes = 0;
  for (let i = pos; i <= ap; i++) totalPlanes += app[i];

  if (finalR) {
    if (totalPlanes > 0) sc -= W.r7SwitchDeath * totalPlanes;
  } else {
    const maxCap = 3 * moveRoundsAfter + Math.min(partnerRadOpen, partnerSpareDice);
    if (totalPlanes > maxCap) {
      sc -= W.trafficUnf * (totalPlanes - maxCap);
    }
    const tightRatio = maxCap > 0 ? totalPlanes / maxCap : (totalPlanes > 0 ? 2 : 0);
    const tightMult = tightRatio >= 0.78 ? W.planeTightScale : tightRatio >= 0.58 ? 1.35 : 1.0;

    for (let i = pos; i <= ap; i++) {
      const cnt = app[i];
      if (cnt <= 0) continue;
      sc -= (W.planeBase * cnt + W.planeCluster * Math.max(0, cnt - 1)) * tightMult;
      const dist = i - pos;
      if (dist === 1) {
        sc -= W.planeNear1 * cnt;
        if (cnt >= 2) sc -= W.planeBlock2 * (cnt - 1);
      } else if (dist === 2) {
        sc -= W.planeNear2 * cnt;
      }
    }
  }

  // 4. 스위치 (기어 / 플랩 / 브레이크) 진행도 및 마감 시급성
  if (finalR) {
    if (seat === 'cap' && gearLeft > 0) sc -= W.r7SwitchDeath * gearLeft;
    if (seat === 'cop' && flapLeft > 0) sc -= W.r7SwitchDeath * flapLeft;
    if (seat === 'cap' && brkCnt === 0) sc -= W.r7BrakeDeath;
  } else {
    sc += gearCnt * W.gearBase;
    if (gearLeft > 0 && roundsLeftAfter <= gearLeft + 1) {
      const gap = gearLeft + 1 - roundsLeftAfter;
      sc -= W.gearUrgency * gap * (roundsLeftAfter <= gearLeft ? 1.4 : 0.6);
    }
    sc += flapCnt * W.flapBase + (flapCnt >= 1 ? W.flapSeqBonus : 0) + (flapCnt >= 2 ? W.flapSeqBonus * 0.7 : 0);
    if (flapLeft > 0 && roundsLeftAfter <= flapLeft + 1) {
      const gap = flapLeft + 1 - roundsLeftAfter;
      sc -= W.flapUrgency * gap * (roundsLeftAfter <= flapLeft ? 1.5 : 0.65);
    }
    const brkScores = [0, W.brk1, W.brk1 + W.brk2, W.brk1 + W.brk2 + W.brk3];
    sc += brkScores[brkCnt];
    if (brkCnt === 0 && round >= 3) {
      sc -= W.brkUrgency * (round - 2);
    } else if (brkCnt < 2 && round >= 4) {
      sc -= W.brkUrgency * (2 - brkCnt) * (round - 3) * 0.75;
    }
  }

  // 5. 연료 모듈 (KUL, PBH)
  let afterFuel = 99;
  if (hasFuel(s)) {
    let expectedBurn;
    if (fuelPlaced) {
      expectedBurn = fuelVal;
    } else if (partnerSpareDice >= 1 && !finalR) {
      expectedBurn = s.fuel <= (roundsLeftAfter + 1) * 3.4 ? 5.2 : 5.7;
    } else {
      expectedBurn = 6;
    }
    afterFuel = s.fuel - expectedBurn;
    if (afterFuel <= 0) {
      return -INSTANT_DEATH;
    } else if (!finalR) {
      const targetFuel = roundsLeftAfter * 2.75 + 1.5;
      if (afterFuel < targetFuel) {
        sc -= (targetFuel - afterFuel) * W.fuelDeficit;
      } else {
        sc += Math.min(afterFuel - targetFuel, 6) * (W.fuelSave * 0.3);
      }
      sc += (6 - expectedBurn) * (W.fuelSave * 0.65);
    }
  }

  // 6. 전체·개인 행동 예산(Action Budget Slack) 계산 — KUL/LHR/PBH에서 무의미한 커피 낭비 방지!
  let tightBudget = false;
  if (!finalR) {
    const optDiceLeft = 4 * roundsLeftAfter + partnerSpareDice;
    const brakesReq = Math.max(0, 2 - brkCnt);
    const fuelReq = hasFuel(s)
      ? Math.max(0, Math.ceil((6 * roundsLeftAfter + 1 - afterFuel) / 4))
      : 0;
    const reqActions = totalPlanes + gearLeft + flapLeft + brakesReq + fuelReq;
    const slack = optDiceLeft - reqActions;
    if (slack < 0) {
      sc -= W.budgetDeficit * (-slack);
      tightBudget = true;
    } else if (slack <= 3) {
      sc -= W.slackScarcity * (4 - slack);
      tightBudget = true;
    }
    // 부기장 개인 예산: 기장은 이동 라운드당 무전 최대 1회 -> 남은 비행기 중 나머지는 부기장이 처리해야 함
    const capMaxRad = moveRoundsAfter + (seat === 'cop' && !s.slots.radCap && partnerSpareDice >= 1 ? 1 : 0);
    const copMinRad = Math.max(0, totalPlanes - capMaxRad);
    const copOptLeft = 2 * roundsLeftAfter + (seat === 'cap' ? partnerSpareDice : 0);
    const copSlack = copOptLeft - (copMinRad + flapLeft);
    if (copSlack < 0) {
      sc -= W.budgetDeficit * 0.85 * (-copSlack);
      tightBudget = true;
    } else if (copSlack <= 2) {
      sc -= W.slackScarcity * 0.7 * (3 - copSlack);
      tightBudget = true;
    }
  }

  // 7. 커피 / 재굴림 / 적응 능력 보존 / 별점 보너스
  const cofTable = [0, W.cof1, W.cof1 + W.cof2, W.cof1 + W.cof2 + W.cof3];
  let cofMult = finalR ? 0.15 : round >= 5 ? W.cofLateBoost : 1.0;
  if (tightBudget && !finalR) cofMult *= W.budgetTightCofScale;
  sc += cofTable[Math.min(MAX_COFFEE, Math.max(0, coffee))] * cofMult;

  if (rerolls > s.rerolls) {
    sc += (rerolls - s.rerolls) * (finalR ? 4 : W.masteryBonus);
  }
  if (usedAdapt && !finalR) {
    sc -= W.adaptSave * roundsLeftAfter;
  }
  if (finalR) {
    if (brkCnt === 3 || coffee >= 1) sc += W.starBonus;
    if (rerolls >= 1 || (brkCnt === 3 && coffee >= 1)) sc += W.starBonus * 0.8;
  }

  return Math.max(sc, -INSTANT_DEATH + 500);
}

// ── 엔진 미결(상대가 아직 엔진 안 놓음) — 정확한 정보순서 기대값 ──
const _faceEng = new Float64Array(6);
function evalEngUnderClearance(myEng, blue, orange, coffee, rerolls, ability, finalR, s0, s1, s2, mEng, W) {
  for (let d = 1; d <= 6; d++) {
    let bestD = -1e9;
    const lo = Math.max(1, d - coffee);
    const hi = Math.min(6, d + coffee);
    for (let ov = lo; ov <= hi; ov++) {
      const cost = Math.abs(ov - d);
      const sum = myEng + ov;
      const steps = sum <= blue ? 0 : sum <= orange ? 1 : 2;
      let val = steps === 0 ? s0 : steps === 1 ? s1 : s2;
      if (ability === 'mastery' && ov === myEng && rerolls < MAX_REROLLS) {
        val += finalR ? 2 : W.masteryBonus;
      }
      val -= cost * W.partnerCoffee;
      if (val > bestD) bestD = val;
    }
    _faceEng[d - 1] = bestD;
  }
  return expectedMaxOfDice(_faceEng, mEng);
}

function evalExpectedEngine(
  s, seat, W, myEng,
  pos, app, tilt, gearCnt, flapCnt, brkCnt,
  coffee, partnerCof, rerolls, fuelVal, fuelPlaced, usedAdapt,
  partnerRadOpen, partnerSpareDice, partnerDiceLeft, partnerNeedAxis,
) {
  const ap = app.length - 1;
  const finalR = s.round === ROUNDS;
  const blue = 4 + gearCnt;
  const orange = 8 + flapCnt;
  const brkLim = BRAKE_LIMITS[brkCnt];
  const mEng = Math.max(1, partnerDiceLeft - (partnerNeedAxis ? W.partnerDiceDiscount : 0));

  if (finalR) {
    const baseR7 = evalPostRound(
      s, seat, W, pos, app, tilt, gearCnt, flapCnt, brkCnt,
      coffee, rerolls, fuelVal, fuelPlaced, 0, false, usedAdapt,
      partnerRadOpen, partnerSpareDice,
    );
    const partnerCanAddBrake = seat === 'cop' && brkCnt < 3 && partnerSpareDice >= 1;
    let pExtraBrake = 0;
    if (partnerCanAddBrake) {
      const needVal = BRAKES[brkCnt].vals[0];
      pExtraBrake = probReachFace(needVal, partnerSpareDice, Math.min(partnerCof, 1)) * 0.78;
    }
    for (let d = 1; d <= 6; d++) {
      let bestD = -1e9;
      const lo = Math.max(1, d - partnerCof);
      const hi = Math.min(6, d + partnerCof);
      for (let ov = lo; ov <= hi; ov++) {
        const cost = Math.abs(ov - d);
        const sum = myEng + ov;
        let val;
        if (sum <= brkLim) {
          val = baseR7 + Math.min(4, brkLim - sum) * W.r7BrakeMargin;
        } else if (partnerCanAddBrake && sum <= brkLim + 2) {
          val = pExtraBrake * (baseR7 + 2) + (1 - pExtraBrake) * (baseR7 - W.r7BrakeDeath);
        } else {
          val = baseR7 - W.r7BrakeDeath - (sum - brkLim) * 30;
        }
        if (s.ability === 'mastery' && ov === myEng && rerolls < MAX_REROLLS) val += 2;
        val -= cost * W.partnerCoffee;
        if (val > bestD) bestD = val;
      }
      _faceEng[d - 1] = bestD;
    }
    return expectedMaxOfDice(_faceEng, mEng);
  }

  const c1 = pos + 1 <= ap ? app[pos + 1] : 0;
  const c2 = pos + 2 <= ap ? app[pos + 2] : 0;
  const radCapable = Math.min(partnerRadOpen, partnerSpareDice);
  // 새로 양조한 커피를 상대 무전·축·엔진에 중복 계상하지 않도록 기존 보드 커피 기준으로 무전 확률 산정
  const radCof = Math.min(s.coffee, 1);

  let pClear1 = 1;
  let pClear2 = 1;
  if (c1 > 0) {
    if (radCapable < c1) {
      pClear1 = 0;
    } else if (c1 === 1) {
      pClear1 = probReachFace(2, partnerSpareDice, radCof) * W.partnerRadioTrust;
    } else {
      const pOne = probReachFace(2, Math.max(1, partnerSpareDice - 1), radCof);
      pClear1 = pOne * pOne * 0.4 * W.partnerRadioTrust;
    }
  }
  if (pos + 2 > ap) {
    pClear2 = 0;
  } else if (c1 + c2 > 0) {
    if (radCapable < c1 + c2) {
      pClear2 = 0;
    } else if (c1 === 0 && c2 === 1) {
      pClear2 = probReachFace(3, partnerSpareDice, radCof) * W.partnerRadioTrust;
    } else if (c1 === 1 && c2 === 0) {
      pClear2 = pClear1;
    } else {
      pClear2 = pClear1 * 0.22;
    }
  }
  if (pClear2 > pClear1) pClear2 = pClear1;

  const safe0 = evalPostRound(
    s, seat, W, pos, app, tilt, gearCnt, flapCnt, brkCnt,
    coffee, rerolls, fuelVal, fuelPlaced, 0, false, usedAdapt,
    partnerRadOpen, partnerSpareDice,
  );

  let safe1 = -W.riskDeath;
  if (pos + 1 <= ap && pClear1 > 0) {
    const saved1 = app[pos + 1];
    app[pos + 1] = 0;
    safe1 = evalPostRound(
      s, seat, W, pos + 1, app, tilt, gearCnt, flapCnt, brkCnt,
      coffee, rerolls, fuelVal, fuelPlaced, 0, false, usedAdapt,
      Math.max(0, partnerRadOpen - saved1), Math.max(0, partnerSpareDice - saved1),
    );
    app[pos + 1] = saved1;
  }

  let safe2 = -W.riskDeath;
  if (pos + 2 <= ap && pClear2 > 0) {
    const saved1 = app[pos + 1];
    const saved2 = app[pos + 2];
    app[pos + 1] = 0;
    app[pos + 2] = 0;
    safe2 = evalPostRound(
      s, seat, W, pos + 2, app, tilt, gearCnt, flapCnt, brkCnt,
      coffee, rerolls, fuelVal, fuelPlaced, 0, false, usedAdapt,
      Math.max(0, partnerRadOpen - saved1 - saved2), Math.max(0, partnerSpareDice - saved1 - saved2),
    );
    app[pos + 1] = saved1;
    app[pos + 2] = saved2;
  }

  let totalEv = 0;
  const pA = pClear2;
  const pB = pClear1 - pClear2;
  const pC = 1 - pClear1;
  const ab = s.ability;
  const riskFloor = safe0 - W.riskDeath;

  if (pA > 1e-6) {
    const mA = Math.max(1, mEng - (c1 + c2) * 0.5);
    totalEv += pA * evalEngUnderClearance(myEng, blue, orange, partnerCof, rerolls, ab, false, safe0, safe1, safe2, mA, W);
  }
  if (pB > 1e-6) {
    const mB = Math.max(1, mEng - c1 * 0.5);
    totalEv += pB * evalEngUnderClearance(myEng, blue, orange, partnerCof, rerolls, ab, false, safe0, safe1, riskFloor, mB, W);
  }
  if (pC > 1e-6) {
    totalEv += pC * evalEngUnderClearance(myEng, blue, orange, partnerCof, rerolls, ab, false, safe0, riskFloor, riskFloor, mEng, W);
  }
  return totalEv;
}

// ── 축 미결(상대가 아직 축 안 놓음) 기대값 계산 + 라운드 캐시 ──
const _faceAxis = new Float64Array(6);
const _axisCache = new Float64Array(24); // key = (myAxis-1)*4 + coffee (0..23)
let _axisCacheGen = 0;
const _axisCacheTag = new Int32Array(24);

function evalExpectedAxis(
  s, seat, W, myAxis,
  tiltBefore, coffee, partnerDiceLeft, partnerNeedEng,
) {
  const cClamped = coffee < 0 ? 0 : coffee > 3 ? 3 : coffee;
  const idx = (myAxis - 1) * 4 + cClamped;
  if (_axisCacheTag[idx] === _axisCacheGen) return _axisCache[idx];

  const wind = windOf(s);
  const finalR = s.round === ROUNDS;
  const endMult = s.round >= ROUNDS - 2 ? W.tiltEndScale : s.round >= ROUNDS - 3 ? 1.5 : 1.0;
  const nw = finalR ? 0 : windOf(s, s.round + 1);
  const mAxis = Math.max(1, partnerDiceLeft - (partnerNeedEng ? W.partnerDiceDiscount : 0));

  for (let d = 1; d <= 6; d++) {
    let bestD = -1e9;
    const lo = Math.max(1, d - cClamped);
    const hi = Math.min(6, d + cClamped);
    for (let ov = lo; ov <= hi; ov++) {
      const cost = Math.abs(ov - d);
      const t = tiltBefore + wind + (seat === 'cap' ? ov - myAxis : myAxis - ov);
      let val = 0;
      if (Math.abs(t) >= SPIN_LIMIT) {
        val = -W.riskDeath;
      } else if (finalR) {
        val = t === 0 ? 0 : -W.r7TiltDeath - Math.abs(t) * 30;
      } else {
        val = -(W.tiltAbs * Math.abs(t) + W.tiltSq * t * t) * endMult;
        if (nw !== 0) val -= W.nextWindTilt * Math.abs(t + nw);
      }
      if (s.ability === 'steering' && ov === myAxis && cClamped < MAX_COFFEE) {
        val += W.steeringBonus;
      }
      val -= cost * W.partnerCoffee;
      if (val > bestD) bestD = val;
    }
    _faceAxis[d - 1] = bestD;
  }

  const idealCenter = seat === 'cap' ? 3.5 + (tiltBefore + wind) * 0.5 : 3.5 - (tiltBefore + wind) * 0.5;
  const centerTie = -Math.abs(myAxis - Math.max(1, Math.min(6, idealCenter))) * W.axisCenterBias;
  const res = expectedMaxOfDice(_faceAxis, mAxis) + centerTie;
  _axisCacheTag[idx] = _axisCacheGen;
  _axisCache[idx] = res;
  return res;
}

// ── 리프(한 라운드 남은 주사위 전체 배정) 정밀 시뮬레이션 ────
const _appBuf = new Int8Array(12);
function simulatePlan(s, seat, W, pick, len, engineBeforeSwitches) {
  const o = other(seat);
  const ap = s.approach.length - 1;
  for (let i = 0; i <= ap; i++) _appBuf[i] = s.approach[i];
  const app = _appBuf.subarray(0, ap + 1);
  const finalR = s.round === ROUNDS;

  let pos = s.pos;
  let tilt = s.tilt;
  let gearCnt = (s.gearOn[0] ? 1 : 0) + (s.gearOn[1] ? 1 : 0) + (s.gearOn[2] ? 1 : 0);
  let flapCnt = (s.flapsOn[0] ? 1 : 0) + (s.flapsOn[1] ? 1 : 0) + (s.flapsOn[2] ? 1 : 0) + (s.flapsOn[3] ? 1 : 0);
  let brkCnt = (s.brakesOn[0] ? 1 : 0) + (s.brakesOn[1] ? 1 : 0) + (s.brakesOn[2] ? 1 : 0);
  let coffee = s.coffee;
  let rerolls = s.rerolls;
  let fuelPlaced = !!s.slots.fuel.v;
  let fuelVal = s.slots.fuel.v || 0;
  let usedAdapt = false;

  let myAxis = s.slots.axis[seat];
  let myEng = s.slots.eng[seat];
  let axisPlacedNow = false;
  let engPlacedNow = false;

  let totalCost = 0;
  let brewCount = 0;
  let newGears = 0;
  let newFlaps = 0;
  let newBrks = 0;

  let rad0 = 0;
  let rad1 = 0;
  let radCnt = 0;

  for (let i = 0; i < len; i++) {
    const p = pick[i];
    totalCost += p.cost;
    if (p.flip) usedAdapt = true;
    const sl = p.slot;
    if (sl === 'axis') { myAxis = p.v; axisPlacedNow = true; }
    else if (sl === 'eng') { myEng = p.v; engPlacedNow = true; }
    else if (sl === 'radCap' || sl === 'radCop0' || sl === 'radCop1') {
      if (radCnt === 0) rad0 = p.v; else rad1 = p.v;
      radCnt++;
    }
    else if (sl === 'cup0' || sl === 'cup1' || sl === 'cup2') brewCount++;
    else if (sl === 'fuel') { fuelPlaced = true; fuelVal = p.v; }
    else if (sl.charCodeAt(0) === 103) newGears++;
    else if (sl.charCodeAt(0) === 102) newFlaps++;
    else if (sl.charCodeAt(0) === 98) newBrks++;
  }

  if (totalCost > coffee + brewCount) return -1e9;
  if (coffee === MAX_COFFEE && brewCount > 0 && totalCost > 0) {
    coffee = Math.min(MAX_COFFEE, coffee - totalCost + brewCount);
  } else {
    coffee = Math.min(MAX_COFFEE, coffee + brewCount) - totalCost;
    if (coffee < 0) return -1e9;
  }

  if (radCnt >= 1) {
    const idx = pos + (rad0 - 1);
    if (idx >= 0 && idx <= ap && app[idx] > 0) app[idx]--;
  }
  if (radCnt >= 2) {
    const idx = pos + (rad1 - 1);
    if (idx >= 0 && idx <= ap && app[idx] > 0) app[idx]--;
  }

  if (!engineBeforeSwitches) {
    gearCnt += newGears;
    flapCnt += newFlaps;
  }
  brkCnt += newBrks;

  const partnerAxis = s.slots.axis[o];
  let axisResolved = false;
  let axisDeltaEv = 0;
  if (axisPlacedNow) {
    if (partnerAxis) {
      const wind = windOf(s);
      tilt += (seat === 'cop' ? myAxis - partnerAxis : partnerAxis - myAxis) + wind;
      if (Math.abs(tilt) >= SPIN_LIMIT) return -INSTANT_DEATH;
      if (s.ability === 'steering' && myAxis === partnerAxis && coffee < MAX_COFFEE) coffee++;
      axisResolved = true;
    }
  } else if (myAxis && partnerAxis) {
    axisResolved = true;
  }

  const partnerDiceLeft = leftCount(s, o);
  const partnerNeedAxis = !partnerAxis;
  const partnerNeedEng = !s.slots.eng[o];
  const partnerMandatory = (partnerNeedAxis ? 1 : 0) + (partnerNeedEng ? 1 : 0);
  const partnerSpareDice = Math.max(0, partnerDiceLeft - partnerMandatory);
  const partnerRadOpen = o === 'cap'
    ? (s.slots.radCap ? 0 : 1)
    : (s.slots.radCop0 ? 0 : 1) + (s.slots.radCop1 ? 0 : 1);

  // 미결 축·엔진이 둘 다 있을 때 같은 커피 1잔을 이중 소비하는 착시 방지
  const partnerBothOpen = !axisResolved && !!myAxis && engPlacedNow && !s.slots.eng[o];
  const axisPartnerCof = partnerBothOpen ? Math.min(coffee, Math.max(s.coffee, coffee - 1)) : coffee;
  const engPartnerCof = partnerBothOpen ? Math.min(coffee, s.coffee) : coffee;

  let evalTilt = tilt;
  if (!axisResolved && myAxis) {
    axisDeltaEv = evalExpectedAxis(s, seat, W, myAxis, tilt, axisPartnerCof, partnerDiceLeft, partnerNeedEng);
    evalTilt = 0;
  }

  const partnerEng = s.slots.eng[o];
  let r7Speed = s.lastSpeed;
  let r7SpeedDone = finalR && !!partnerEng && !!myEng;

  if (engPlacedNow && partnerEng) {
    const sum = myEng + partnerEng;
    if (s.ability === 'mastery' && myEng === partnerEng && rerolls < MAX_REROLLS) rerolls++;
    if (finalR) {
      r7Speed = sum;
      r7SpeedDone = true;
    } else {
      const blue = 4 + gearCnt;
      const orange = 8 + flapCnt;
      const steps = sum <= blue ? 0 : sum <= orange ? 1 : 2;
      for (let st = 1; st <= steps; st++) {
        pos++;
        if (pos > ap) return -INSTANT_DEATH;
        if (app[pos] > 0) {
          const radCap = Math.min(partnerRadOpen, partnerSpareDice);
          if (len > 1 && radCap >= app[pos]) {
            const pClr = app[pos] === 1
              ? probReachFace(st + 1, partnerSpareDice, Math.min(coffee, 1)) * W.partnerRadioTrust * 0.75
              : 0.08;
            if (pClr < 0.05) return -INSTANT_DEATH;
            app[pos] = 0;
            axisDeltaEv -= (1 - pClr) * W.riskDeath;
          } else {
            return -INSTANT_DEATH;
          }
        }
      }
    }
    if (engineBeforeSwitches) {
      gearCnt += newGears;
      flapCnt += newFlaps;
    }
    return axisDeltaEv + evalPostRound(
      s, seat, W, pos, app, evalTilt, gearCnt, flapCnt, brkCnt,
      coffee, rerolls, fuelVal, fuelPlaced, r7Speed, r7SpeedDone, usedAdapt,
      partnerRadOpen, partnerSpareDice,
    );
  }

  if (engPlacedNow && !partnerEng) {
    const engScore = evalExpectedEngine(
      s, seat, W, myEng,
      pos, app, evalTilt, gearCnt, flapCnt, brkCnt,
      coffee, engPartnerCof, rerolls, fuelVal, fuelPlaced, usedAdapt,
      partnerRadOpen, partnerSpareDice, partnerDiceLeft, partnerNeedAxis,
    );
    if (engineBeforeSwitches && (newGears > 0 || newFlaps > 0)) {
      const postBonus = newGears * W.gearBase + newFlaps * W.flapBase;
      return axisDeltaEv + engScore + postBonus * 0.85;
    }
    return axisDeltaEv + engScore;
  }

  if (engineBeforeSwitches) {
    gearCnt += newGears;
    flapCnt += newFlaps;
  }
  return axisDeltaEv + evalPostRound(
    s, seat, W, pos, app, evalTilt, gearCnt, flapCnt, brkCnt,
    coffee, rerolls, fuelVal, fuelPlaced, r7Speed, r7SpeedDone, usedAdapt,
    partnerRadOpen, partnerSpareDice,
  );
}

// 재사용 슬롯 버퍼 (할당 0 백트래킹)
const _pickBuf = [
  { slot: '', v: 0, from: 0, die: 0, flip: false, cost: 0 },
  { slot: '', v: 0, from: 0, die: 0, flip: false, cost: 0 },
  { slot: '', v: 0, from: 0, die: 0, flip: false, cost: 0 },
  { slot: '', v: 0, from: 0, die: 0, flip: false, cost: 0 },
];

// ── 라운드 전체 최적 배정 탐색기 ──────────────────────────────
function planRound(s, seat, dice, W, fast = false) {
  const n = dice.length;
  if (n === 0) return { total: 0, pick: [], engineBeforeSwitches: false };

  // 축 캐시 세대 갱신 (같은 s, seat, W에 대해 재사용)
  _axisCacheGen = (_axisCacheGen + 1) | 0;
  if (_axisCacheGen === 0) { _axisCacheTag.fill(0); _axisCacheGen = 1; }

  const need = missing(s, seat);
  const needAxis = need.includes('axis');
  const needEng = need.includes('eng');

  const openCups = [];
  for (let i = 0; i < COFFEE_SLOTS.length; i++) {
    if (!s.slots[COFFEE_SLOTS[i]].v) openCups.push(COFFEE_SLOTS[i]);
  }
  const openCupLen = openCups.length;
  const fuelOpen = hasFuel(s) && !s.slots.fuel.v;
  const radCapOpen = seat === 'cap' && !s.slots.radCap;
  const radCop0Open = seat === 'cop' && !s.slots.radCop0;
  const radCop1Open = seat === 'cop' && !s.slots.radCop1;
  const canAdapt = s.ability === 'adaptation' && !s.adaptUsed[seat];

  const baseGearOn = s.gearOn;
  const baseNextFlap = nextFlapIdx(s);
  const baseNextBrk = nextBrakeIdx(s);

  const app = s.approach;
  const ap = app.length - 1;
  const pos = s.pos;
  const finalR = s.round === ROUNDS;
  const shiftCap = fast ? 1 : (finalR || Math.abs(s.tilt) >= 2 ? MAX_COFFEE : 2);

  let bestScore = -1e12;
  let bestPick = null;
  let bestEngBeforeSw = false;

  const setPick = (i, slot, v, from, die, flip, cost) => {
    const p = _pickBuf[i];
    p.slot = slot; p.v = v; p.from = from; p.die = die; p.flip = flip; p.cost = cost;
  };
  const clonePick = () => {
    const out = new Array(n);
    for (let k = 0; k < n; k++) {
      const p = _pickBuf[k];
      out[k] = { slot: p.slot, v: p.v, from: p.from, die: p.die, flip: p.flip, cost: p.cost };
    }
    return out;
  };

  const rec = (
    i, spent, usedAdapt,
    hasAxis, hasEng,
    usedRadCap, usedRadCop0, usedRadCop1,
    cupUsed, usedFuel,
    gearMask, flapAdded, brkAdded,
  ) => {
    const remDice = n - i;
    const remNeed = (needAxis && !hasAxis ? 1 : 0) + (needEng && !hasEng ? 1 : 0);
    if (remDice < remNeed) return;

    const maxFutureBrews = Math.min(openCupLen - cupUsed, remDice - remNeed);
    if (spent > s.coffee + cupUsed + maxFutureBrews) return;

    if (i === n) {
      const sc1 = simulatePlan(s, seat, W, _pickBuf, n, false);
      if (sc1 > bestScore) {
        bestScore = sc1;
        bestEngBeforeSw = false;
        if (!fast) bestPick = clonePick();
      }
      if (!fast && !finalR && hasEng && (gearMask !== 0 || flapAdded > 0)) {
        const sc2 = simulatePlan(s, seat, W, _pickBuf, n, true);
        if (sc2 > bestScore) {
          bestScore = sc2;
          bestEngBeforeSw = true;
          bestPick = clonePick();
        }
      }
      return;
    }

    const d = dice[i];
    const mustOnlyMandatory = remDice === remNeed;
    const maxFutureBrewsIfNonCup = Math.min(openCupLen - cupUsed, Math.max(0, remDice - 1 - remNeed));
    const maxShift = Math.min(shiftCap, s.coffee + cupUsed + maxFutureBrewsIfNonCup - spent);
    const maxFutureBrewsIfMand = Math.min(openCupLen - cupUsed, Math.max(0, remDice - remNeed));
    const maxShiftMand = Math.min(shiftCap, s.coffee + cupUsed + maxFutureBrewsIfMand - spent);

    // 1) 필수 칸: axis
    if (needAxis && !hasAxis && maxShiftMand >= 0) {
      const lo = Math.max(1, d.v - maxShiftMand);
      const hi = Math.min(6, d.v + maxShiftMand);
      for (let v = lo; v <= hi; v++) {
        const cost = Math.abs(v - d.v);
        setPick(i, 'axis', v, d.v, d.die, false, cost);
        rec(i + 1, spent + cost, usedAdapt, true, hasEng, usedRadCap, usedRadCop0, usedRadCop1, cupUsed, usedFuel, gearMask, flapAdded, brkAdded);
      }
      if (canAdapt && !usedAdapt) {
        const fv = 7 - d.v;
        const flo = Math.max(1, fv - maxShiftMand);
        const fhi = Math.min(6, fv + maxShiftMand);
        for (let v = flo; v <= fhi; v++) {
          const cost = Math.abs(v - fv);
          if (v >= lo && v <= hi && cost >= Math.abs(v - d.v)) continue;
          setPick(i, 'axis', v, d.v, d.die, true, cost);
          rec(i + 1, spent + cost, true, true, hasEng, usedRadCap, usedRadCop0, usedRadCop1, cupUsed, usedFuel, gearMask, flapAdded, brkAdded);
        }
      }
    }

    // 2) 필수 칸: eng
    if (needEng && !hasEng && maxShiftMand >= 0) {
      const lo = Math.max(1, d.v - maxShiftMand);
      const hi = Math.min(6, d.v + maxShiftMand);
      for (let v = lo; v <= hi; v++) {
        const cost = Math.abs(v - d.v);
        setPick(i, 'eng', v, d.v, d.die, false, cost);
        rec(i + 1, spent + cost, usedAdapt, hasAxis, true, usedRadCap, usedRadCop0, usedRadCop1, cupUsed, usedFuel, gearMask, flapAdded, brkAdded);
      }
      if (canAdapt && !usedAdapt) {
        const fv = 7 - d.v;
        const flo = Math.max(1, fv - maxShiftMand);
        const fhi = Math.min(6, fv + maxShiftMand);
        for (let v = flo; v <= fhi; v++) {
          const cost = Math.abs(v - fv);
          if (v >= lo && v <= hi && cost >= Math.abs(v - d.v)) continue;
          setPick(i, 'eng', v, d.v, d.die, true, cost);
          rec(i + 1, spent + cost, true, hasAxis, true, usedRadCap, usedRadCop0, usedRadCop1, cupUsed, usedFuel, gearMask, flapAdded, brkAdded);
        }
      }
    }

    if (mustOnlyMandatory) return;

    // 3) 무전
    const radSlot = seat === 'cap'
      ? (radCapOpen && !usedRadCap ? 'radCap' : null)
      : (radCop0Open && !usedRadCop0 ? 'radCop0' : (radCop1Open && !usedRadCop1 ? 'radCop1' : null));
    if (radSlot && maxShift >= 0) {
      const lo = Math.max(1, d.v - maxShift);
      const hi = Math.min(6, d.v + maxShift);
      let triedHit = false;
      for (let v = lo; v <= hi; v++) {
        const idx = pos + (v - 1);
        if (idx <= ap && app[idx] > 0) {
          triedHit = true;
          const cost = Math.abs(v - d.v);
          setPick(i, radSlot, v, d.v, d.die, false, cost);
          rec(
            i + 1, spent + cost, usedAdapt, hasAxis, hasEng,
            usedRadCap || radSlot === 'radCap',
            usedRadCop0 || radSlot === 'radCop0',
            usedRadCop1 || radSlot === 'radCop1',
            cupUsed, usedFuel, gearMask, flapAdded, brkAdded,
          );
        }
      }
      if (canAdapt && !usedAdapt) {
        const fv = 7 - d.v;
        const flo = Math.max(1, fv - maxShift);
        const fhi = Math.min(6, fv + maxShift);
        for (let v = flo; v <= fhi; v++) {
          const idx = pos + (v - 1);
          if (idx <= ap && app[idx] > 0) {
            const cost = Math.abs(v - fv);
            if (v >= lo && v <= hi && cost >= Math.abs(v - d.v)) continue;
            triedHit = true;
            setPick(i, radSlot, v, d.v, d.die, true, cost);
            rec(
              i + 1, spent + cost, true, hasAxis, hasEng,
              usedRadCap || radSlot === 'radCap',
              usedRadCop0 || radSlot === 'radCop0',
              usedRadCop1 || radSlot === 'radCop1',
              cupUsed, usedFuel, gearMask, flapAdded, brkAdded,
            );
          }
        }
      }
      if (!triedHit && cupUsed >= openCupLen) {
        setPick(i, radSlot, d.v, d.v, d.die, false, 0);
        rec(
          i + 1, spent, usedAdapt, hasAxis, hasEng,
          usedRadCap || radSlot === 'radCap',
          usedRadCop0 || radSlot === 'radCop0',
          usedRadCop1 || radSlot === 'radCop1',
          cupUsed, usedFuel, gearMask, flapAdded, brkAdded,
        );
      }
    }

    // 4) 기어 / 5) 브레이크 (기장)
    if (seat === 'cap' && maxShift >= 0) {
      for (let gi = 0; gi < 3; gi++) {
        if (baseGearOn[gi] || (gearMask & (1 << gi))) continue;
        const vals = GEAR[gi].vals;
        let bestV = 0;
        let bestC = 99;
        for (let k = 0; k < vals.length; k++) {
          const c = Math.abs(vals[k] - d.v);
          if (c <= maxShift && c < bestC) { bestC = c; bestV = vals[k]; }
        }
        if (bestV) {
          setPick(i, GEAR_KEYS[gi], bestV, d.v, d.die, false, bestC);
          rec(i + 1, spent + bestC, usedAdapt, hasAxis, hasEng, usedRadCap, usedRadCop0, usedRadCop1, cupUsed, usedFuel, gearMask | (1 << gi), flapAdded, brkAdded);
        }
        if (canAdapt && !usedAdapt) {
          const fv = 7 - d.v;
          let fbV = 0;
          let fbC = 99;
          for (let k = 0; k < vals.length; k++) {
            const c = Math.abs(vals[k] - fv);
            if (c <= maxShift && c < fbC) { fbC = c; fbV = vals[k]; }
          }
          if (fbV && fbC < bestC) {
            setPick(i, GEAR_KEYS[gi], fbV, d.v, d.die, true, fbC);
            rec(i + 1, spent + fbC, true, hasAxis, hasEng, usedRadCap, usedRadCop0, usedRadCop1, cupUsed, usedFuel, gearMask | (1 << gi), flapAdded, brkAdded);
          }
        }
      }

      const bi = baseNextBrk >= 0 ? baseNextBrk + brkAdded : -1;
      if (bi >= 0 && bi < 3) {
        const target = BRAKES[bi].vals[0];
        const c = Math.abs(target - d.v);
        if (c <= maxShift) {
          setPick(i, BRAKE_KEYS[bi], target, d.v, d.die, false, c);
          rec(i + 1, spent + c, usedAdapt, hasAxis, hasEng, usedRadCap, usedRadCop0, usedRadCop1, cupUsed, usedFuel, gearMask, flapAdded, brkAdded + 1);
        }
        if (canAdapt && !usedAdapt) {
          const fc = Math.abs(target - (7 - d.v));
          if (fc <= maxShift && fc < c) {
            setPick(i, BRAKE_KEYS[bi], target, d.v, d.die, true, fc);
            rec(i + 1, spent + fc, true, hasAxis, hasEng, usedRadCap, usedRadCop0, usedRadCop1, cupUsed, usedFuel, gearMask, flapAdded, brkAdded + 1);
          }
        }
      }
    } else if (seat === 'cop' && maxShift >= 0) {
      // 6) 플랩 (부기장, 순차)
      const fi = baseNextFlap >= 0 ? baseNextFlap + flapAdded : -1;
      if (fi >= 0 && fi < 4) {
        const vals = FLAPS[fi].vals;
        let bestV = 0;
        let bestC = 99;
        for (let k = 0; k < vals.length; k++) {
          const c = Math.abs(vals[k] - d.v);
          if (c <= maxShift && c < bestC) { bestC = c; bestV = vals[k]; }
        }
        if (bestV) {
          setPick(i, FLAP_KEYS[fi], bestV, d.v, d.die, false, bestC);
          rec(i + 1, spent + bestC, usedAdapt, hasAxis, hasEng, usedRadCap, usedRadCop0, usedRadCop1, cupUsed, usedFuel, gearMask, flapAdded + 1, brkAdded);
        }
        if (canAdapt && !usedAdapt) {
          const fv = 7 - d.v;
          let fbV = 0;
          let fbC = 99;
          for (let k = 0; k < vals.length; k++) {
            const c = Math.abs(vals[k] - fv);
            if (c <= maxShift && c < fbC) { fbC = c; fbV = vals[k]; }
          }
          if (fbV && fbC < bestC) {
            setPick(i, FLAP_KEYS[fi], fbV, d.v, d.die, true, fbC);
            rec(i + 1, spent + fbC, true, hasAxis, hasEng, usedRadCap, usedRadCop0, usedRadCop1, cupUsed, usedFuel, gearMask, flapAdded + 1, brkAdded);
          }
        }
      }
    }

    // 7) 연료 (낮출수록 유리)
    if (fuelOpen && !usedFuel && maxShift >= 0) {
      const lo = Math.max(1, d.v - Math.min(maxShift, 1));
      for (let v = lo; v <= d.v; v++) {
        const cost = d.v - v;
        setPick(i, 'fuel', v, d.v, d.die, false, cost);
        rec(i + 1, spent + cost, usedAdapt, hasAxis, hasEng, usedRadCap, usedRadCop0, usedRadCop1, cupUsed, true, gearMask, flapAdded, brkAdded);
      }
      if (canAdapt && !usedAdapt) {
        const fv = 7 - d.v;
        if (fv < d.v) {
          setPick(i, 'fuel', fv, d.v, d.die, true, 0);
          rec(i + 1, spent, true, hasAxis, hasEng, usedRadCap, usedRadCop0, usedRadCop1, cupUsed, true, gearMask, flapAdded, brkAdded);
        }
      }
    }

    // 8) 커피 양조 (비용 0만 탐색)
    if (cupUsed < openCupLen) {
      setPick(i, openCups[cupUsed], d.v, d.v, d.die, false, 0);
      rec(i + 1, spent, usedAdapt, hasAxis, hasEng, usedRadCap, usedRadCop0, usedRadCop1, cupUsed + 1, usedFuel, gearMask, flapAdded, brkAdded);
    }
  };

  rec(0, 0, false, false, false, false, false, false, 0, false, 0, 0, 0);

  return { total: bestScore, pick: bestPick || [], engineBeforeSwitches: bestEngBeforeSw };
}

// ── 최적 계획에서 지금 당장 놓을 1수 선택 (협력 순서 최적화) ──
export function botMove(s, seat, dice, W = WEIGHTS) {
  if (!dice.length) return null;
  const plan = planRound(s, seat, dice, W, false);
  const o = other(seat);

  const legalNow = plan.pick.filter((p) => p.cost <= s.coffee && !whyNot(s, seat, p.slot, p.v));

  if (!legalNow.length) {
    const allSlots = slotsFor(seat, s);
    for (const d of dice) {
      for (const slot of allSlots) {
        if (!whyNot(s, seat, slot, d.v)) {
          return { t: 'place', seat, slot, v: d.v, from: d.v, die: d.die, flip: false };
        }
      }
    }
    return null;
  }

  const totalPlanCost = plan.pick.reduce((acc, p) => acc + p.cost, 0);
  const needBrewFirst = totalPlanCost > s.coffee;
  const partnerEngPlaced = !!s.slots.eng[o];
  const partnerAxisPlaced = !!s.slots.axis[o];
  const partnerRadOpen = o === 'cap'
    ? (s.slots.radCap ? 0 : 1)
    : (s.slots.radCop0 ? 0 : 1) + (s.slots.radCop1 ? 0 : 1);

  const engWouldCrashNow = (p) => {
    if (p.slot !== 'eng' || isFinalRound(s) || !partnerEngPlaced) return false;
    const sum = p.v + s.slots.eng[o];
    const blue = 4 + s.gearOn.filter(Boolean).length;
    const orange = 8 + s.flapsOn.filter(Boolean).length;
    const steps = sum <= blue ? 0 : sum <= orange ? 1 : 2;
    for (let st = 1; st <= steps; st++) {
      if (s.pos + st >= s.approach.length || s.approach[s.pos + st] > 0) return true;
    }
    return false;
  };

  const hasPlanRadio = plan.pick.some((p) => (p.slot === 'radCap' || p.slot === 'radCop0' || p.slot === 'radCop1'));
  const hasBlockingAhead = !isFinalRound(s) && (
    (s.pos + 1 < s.approach.length && s.approach[s.pos + 1] > 0) ||
    (s.pos + 2 < s.approach.length && s.approach[s.pos + 2] > 0)
  );

  const priority = (p) => {
    const sl = p.slot;
    if (engWouldCrashNow(p)) return 99;
    if (needBrewFirst && COFFEE_SLOTS.includes(sl)) return 0;
    if (sl === 'radCap' || sl === 'radCop0' || sl === 'radCop1') {
      const idx = s.pos + (p.v - 1);
      if (idx < s.approach.length && s.approach[idx] > 0) {
        return p.v <= 3 ? 1 : 4;
      }
      return 8;
    }
    if (sl.startsWith('brk')) return 2;
    if (sl.startsWith('gear') || sl.startsWith('flap')) {
      return plan.engineBeforeSwitches ? 7.5 : 2.5;
    }
    if (sl === 'axis') return partnerAxisPlaced ? 3.5 : 2.2;
    if (sl === 'fuel') return 2.8;
    if (COFFEE_SLOTS.includes(sl)) return s.coffee === 0 ? 3.0 : 6.5;
    if (sl === 'eng') {
      if (plan.engineBeforeSwitches && !hasPlanRadio && !hasBlockingAhead) return 2.0;
      if (hasBlockingAhead && partnerRadOpen > 0) return 9.0;
      return partnerEngPlaced ? 5.5 : 6.0;
    }
    return 5;
  };

  legalNow.sort((a, b) => priority(a) - priority(b));
  const m = legalNow[0];
  return { t: 'place', seat, slot: m.slot, v: m.v, from: m.from, die: m.die, flip: !!m.flip };
}

// ── 결정론적 경량 PRNG (재굴림 평가 시 노이즈 최소화) ────────
function makeRng(seed) {
  let x = (seed | 0) ^ 0x9e3779b9;
  return () => {
    x = (x + 0x6d2b79f5) | 0;
    let t = Math.imul(x ^ (x >>> 15), 1 | x);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function evalRerollMask(s, seat, dice, mask, W, samples = 4) {
  const n = dice.length;
  if (mask === 0) return planRound(s, seat, dice, W, true).total;

  if ((mask & (mask - 1)) === 0) {
    const bit = Math.clz32(mask) ^ 31;
    let sum = 0;
    const copy = dice.map((d) => ({ ...d }));
    for (let f = 1; f <= 6; f++) {
      copy[bit].v = f;
      sum += planRound(s, seat, copy, W, true).total;
    }
    return sum / 6;
  }

  const rng = makeRng(s.rev * 131 + s.round * 37 + mask * 17 + (seat === 'cap' ? 1 : 2));
  const copy = dice.map((d) => ({ ...d }));
  const bits = [];
  for (let i = 0; i < n; i++) if (mask & (1 << i)) bits.push(i);

  let sum = 0;
  for (let k = 0; k < samples; k++) {
    for (let b = 0; b < bits.length; b++) {
      copy[bits[b]].v = b === 0 ? ((k * 2) % 6) + 1 : 1 + Math.floor(rng() * 6);
    }
    sum += planRound(s, seat, copy, W, true).total;
  }
  return sum / samples;
}

// ── 재굴림 토큰 발동 시 봇이 다시 굴릴 주사위 인덱스 선택 ────
export function botRerollIndices(s, seat, dice, W = WEIGHTS) {
  const n = dice.length;
  if (!n) return [];

  let bestMask = 0;
  let bestVal = evalRerollMask(s, seat, dice, 0, W, 6);

  const totalMasks = 1 << n;
  for (let mask = 1; mask < totalMasks; mask++) {
    const ev = evalRerollMask(s, seat, dice, mask, W, 6);
    if (ev > bestVal + 2.0) {
      bestVal = ev;
      bestMask = mask;
    }
  }

  const out = [];
  for (let i = 0; i < n; i++) {
    if (bestMask & (1 << i)) out.push(dice[i].die);
  }
  return out;
}

// ── 봇이 스스로 재굴림 토큰을 발동할지 결정 ───────────────────
export function botShouldReroll(s, seat, dice, W = WEIGHTS) {
  if (s.phase !== 'play' || s.rerolls < 1 || !dice.length) return false;
  const cur = planRound(s, seat, dice, W, true).total;
  const finalR = isFinalRound(s);

  // 7라운드에 이미 승리 궤도(위기 없음)라면 굳이 재굴림하지 않음
  if (finalR && cur > -200) return false;

  const crisis = cur <= -2500 || (finalR && cur <= -500);

  // 위기가 아니면 1~4라운드 토큰 1개는 아끼고, 5~6라운드도 라운드 첫 턴(4개)에만 검토
  if (!crisis && !finalR) {
    if (s.rerolls === 1 && s.round <= 4) return false;
    if (dice.length < 4) return false;
  }

  const n = dice.length;
  let bestEv = cur;
  const totalMasks = 1 << n;
  for (let mask = 1; mask < totalMasks; mask++) {
    if (!crisis && !finalR && (mask & (mask - 1)) !== 0 && mask !== totalMasks - 1) continue;
    const ev = evalRerollMask(s, seat, dice, mask, W, 4);
    if (ev > bestEv) bestEv = ev;
  }

  const gain = bestEv - cur;
  if (crisis && gain >= W.rerollCrisisGain) return true;
  const tokenCost = finalR
    ? W.rerollCostR7
    : W.rerollCost * (s.rerolls >= 2 ? 0.65 : 1.0);
  return gain > tokenCost;
}

// ── 예측(foresight) 능력: 라운드 첫 수 전에 무료 재굴림할 주사위 1개 선택 ──
export function botForesightDie(s, seat, dice, W = WEIGHTS) {
  if (
    s.phase !== 'play' ||
    !s.foresightReady ||
    s.turn !== seat ||
    s.used.cap.length + s.used.cop.length > 0 ||
    !dice.length
  ) {
    return -1;
  }
  const base = planRound(s, seat, dice, W, true).total;
  let bestDie = -1;
  let bestEv = base + 0.5;
  for (let i = 0; i < dice.length; i++) {
    const ev = evalRerollMask(s, seat, dice, 1 << i, W, 6);
    if (ev > bestEv) {
      bestEv = ev;
      bestDie = dice[i].die;
    }
  }
  return bestDie;
}

export const rollDice = (n = DICE, rnd = Math.random) => Array.from({ length: n }, () => 1 + Math.floor(rnd() * 6));
