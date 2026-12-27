// 멀티스레드 자가 대국 강화학습(Self-Play RL) 워커
import { parentPort } from 'node:worker_threads';
import { newRoom, apply, airportPos } from '../js/engine.js';
import { LEVELS, ABILITIES } from '../js/levels.js';
import { botMove, botShouldReroll, botRerollIndices, botForesightDie, rollDice, WEIGHTS } from '../js/bot.js';

function makeRng(seed) {
  let x = (seed | 0) ^ 0x9e3779b9;
  return () => {
    x = (x + 0x6d2b79f5) | 0;
    let t = Math.imul(x ^ (x >>> 15), 1 | x);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 사람 짝을 흉내 내는 노이즈 파트너 가중치 생성 (봇 전용 암묵 규칙 과적합 방지)
function makeHumanLikeWeights(baseW, rng) {
  const w = { ...baseW };
  const keys = Object.keys(w);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (k.includes('Death') || k === 'unreach') continue;
    w[k] = Math.max(0.1, w[k] * (0.65 + rng() * 0.7));
  }
  return w;
}

function playOneGame(lv, ability, seed, W, humanPartner = false) {
  const rng = makeRng(seed);
  const partnerW = humanPartner ? makeHumanLikeWeights(WEIGHTS, rng) : W;
  const humanSeat = humanPartner ? (seed & 1 ? 'cap' : 'cop') : null;

  let s = apply(newRoom('A'), { t: 'sit', seat: 'cop', pid: 'B' });
  s = apply(s, { t: 'level', id: lv.id }) || s;
  if (ability !== 'none') s = apply(s, { t: 'ability', id: ability }) || s;
  s = apply(s, { t: 'start' });

  const initPlanes = lv.planes.reduce((a, b) => a + b, 0);
  let hand;

  while (s.phase !== 'result') {
    if (s.phase === 'brief') {
      for (const seat of ['cap', 'cop']) s = apply(s, { t: 'ready', seat, round: s.round });
      hand = { cap: rollDice(4, rng), cop: rollDice(4, rng) };
      continue;
    }
    if (s.phase === 'reroll') {
      for (const seat of ['cap', 'cop']) {
        if (!s.rerollDone[seat]) {
          const seatW = seat === humanSeat ? partnerW : W;
          const dice = hand[seat].map((v, die) => ({ v, die })).filter((d) => !s.used[seat].includes(d.die));
          const idx = botRerollIndices(s, seat, dice, seatW);
          if (idx.length) {
            const fresh = rollDice(idx.length, rng);
            idx.forEach((di, k) => { hand[seat][di] = fresh[k]; });
          }
          s = apply(s, { t: 'rerollDone', seat, count: idx.length });
        }
      }
      continue;
    }

    const seat = s.turn;
    const seatW = seat === humanSeat ? partnerW : W;
    const dice = hand[seat].map((v, die) => ({ v, die })).filter((d) => !s.used[seat].includes(d.die));

    if (s.foresightReady && s.used.cap.length + s.used.cop.length === 0) {
      const fi = botForesightDie(s, seat, dice, seatW);
      if (fi >= 0) {
        hand[seat][fi] = rollDice(1, rng)[0];
        s = apply(s, { t: 'foresight', seat });
        continue;
      }
    }

    if (s.rerolls >= 1 && botShouldReroll(s, seat, dice, seatW)) {
      s = apply(s, { t: 'rerollStart', seat });
      continue;
    }

    const m = botMove(s, seat, dice, seatW);
    if (!m) break;
    s = apply(s, m);
  }

  const win = !!(s.result && s.result.win);
  const stars = win ? (s.result.stars || 1) : 0;
  const ap = airportPos(s);
  const planesLeft = s.approach.reduce((a, b) => a + b, 0);
  const switches = s.gearOn.filter(Boolean).length + s.flapsOn.filter(Boolean).length + Math.min(2, s.brakesOn.filter(Boolean).length);
  const shaping = win
    ? 1.0 + 0.025 * stars
    : 0.14 * (s.round / 7)
      + 0.10 * (s.pos / ap)
      + 0.09 * (switches / 9)
      + 0.09 * (initPlanes > 0 ? (initPlanes - planesLeft) / initPlanes : 1);

  return { win, stars, shaping, why: win ? 'win' : (s.result?.why || 'unknown') };
}

parentPort.on('message', ({ id, tasks, W }) => {
  const stats = {};
  let totalScore = 0;
  let totalWeight = 0;

  for (let i = 0; i < tasks.length; i++) {
    const task = tasks[i];
    const lv = LEVELS[task.lvIdx];
    const ab = ABILITIES[task.abIdx];
    const res = playOneGame(lv, ab, task.seed, W, task.humanPartner);
    const key = lv.id;
    if (!stats[key]) stats[key] = { games: 0, wins: 0, shaping: 0, why: {} };
    const st = stats[key];
    st.games++;
    if (res.win) st.wins++;
    else st.why[res.why] = (st.why[res.why] || 0) + 1;
    st.shaping += res.shaping;
    totalScore += res.shaping * task.weight;
    totalWeight += task.weight;
  }

  parentPort.postMessage({ id, totalScore, totalWeight, stats });
});
