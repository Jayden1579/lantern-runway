// 등불 활주로 AI 자가 대국 강화학습(Cross-Entropy Method + Coordinate Refinement) 학습기
// 실행: node tests/train-bot.mjs [세대수=10] [개체수=16] [공항당판수=18]
import os from 'node:os';
import { Worker } from 'node:worker_threads';
import { LEVELS } from '../js/levels.js';
import { WEIGHTS } from '../js/bot.js';

const GENS = Number(process.argv[2] || 10);
const POP = Number(process.argv[3] || 16);
const GAMES_PER_LV = Number(process.argv[4] || 18);
const NUM_WORKERS = Math.max(1, Math.min(os.cpus().length, 4));

// 학습 대상 핵심 전략 가중치 (양수, 로그-정규 공간에서 탐색)
const TUNABLE_KEYS = [
  'riskDeath', 'unreach', 'trafficUnf',
  'tiltAbs', 'tiltSq', 'tiltEndScale', 'nextWindTilt',
  'paceProgress', 'paceBehind', 'arriveBonus', 'flap3EarlyPen', 'flap2EarlyPen', 'gearEarlyPen', 'gearAirportBonus',
  'planeBase', 'planeCluster', 'planeNear1', 'planeNear2', 'planeBlock2', 'planeTightScale',
  'gearBase', 'gearUrgency', 'flapBase', 'flapUrgency', 'flapSeqBonus',
  'brk1', 'brk2', 'brk3', 'brkUrgency',
  'budgetDeficit', 'slackScarcity', 'budgetTightCofScale',
  'cof1', 'cof2', 'cof3', 'cofLateBoost', 'partnerCoffee',
  'fuelSave', 'fuelDeficit',
  'partnerDiceDiscount', 'partnerRadioTrust',
  'rerollCost', 'rerollCrisisGain',
];

const BOUNDS = {
  partnerDiceDiscount: [0.05, 1.0],
  partnerRadioTrust: [0.35, 1.0],
  budgetTightCofScale: [0.05, 1.0],
  planeTightScale: [1.0, 3.5],
  tiltEndScale: [1.0, 5.0],
  cofLateBoost: [0.8, 2.8],
};

// 공항별 중요도 가중치 (모든 공항이 고르게 강해지도록 균형 배분)
const LEVEL_WEIGHTS = [1.0, 1.0, 1.15, 1.35, 1.35, 1.25];

function makeRng(seed) {
  let x = (seed | 0) ^ 0x9e3779b9;
  return () => {
    x = (x + 0x6d2b79f5) | 0;
    let t = Math.imul(x ^ (x >>> 15), 1 | x);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randn(rng) {
  const u = Math.max(1e-7, rng());
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function createWorkers() {
  const url = new URL('./train-worker.mjs', import.meta.url);
  return Array.from({ length: NUM_WORKERS }, () => new Worker(url));
}

function buildTasks(gamesPerLv, seedBase, humanRatio = 0.25) {
  const tasks = [];
  for (let lvIdx = 0; lvIdx < LEVELS.length; lvIdx++) {
    const w = LEVEL_WEIGHTS[lvIdx];
    for (let g = 0; g < gamesPerLv; g++) {
      const seed = (seedBase + lvIdx * 10007 + g * 2654435761) | 0;
      const humanPartner = (g % Math.round(1 / humanRatio)) === 0;
      // 대부분 기본 규칙(none), 일부 특수 능력 혼합
      const abIdx = g % 7 === 0 ? (1 + (g % 4)) : 0;
      tasks.push({ lvIdx, abIdx, seed, weight: w, humanPartner });
    }
  }
  return tasks;
}

async function evalCandidate(workers, tasks, W) {
  const chunks = Array.from({ length: workers.length }, () => []);
  for (let i = 0; i < tasks.length; i++) chunks[i % workers.length].push(tasks[i]);

  const results = await Promise.all(workers.map((wk, idx) => new Promise((resolve, reject) => {
    const onMsg = (msg) => { wk.off('error', onErr); resolve(msg); };
    const onErr = (err) => { wk.off('message', onMsg); reject(err); };
    wk.once('message', onMsg);
    wk.once('error', onErr);
    wk.postMessage({ id: idx, tasks: chunks[idx], W });
  })));

  let totalScore = 0;
  let totalWeight = 0;
  const stats = {};
  for (const r of results) {
    totalScore += r.totalScore;
    totalWeight += r.totalWeight;
    for (const [k, v] of Object.entries(r.stats)) {
      if (!stats[k]) stats[k] = { games: 0, wins: 0, shaping: 0, why: {} };
      stats[k].games += v.games;
      stats[k].wins += v.wins;
      stats[k].shaping += v.shaping;
      for (const [wk, wv] of Object.entries(v.why)) {
        stats[k].why[wk] = (stats[k].why[wk] || 0) + wv;
      }
    }
  }
  return { fitness: totalScore / totalWeight, stats };
}

function fmtStats(stats) {
  return LEVELS.map((lv) => {
    const st = stats[lv.id];
    if (!st) return `${lv.code}:-`;
    return `${lv.code}:${(st.wins / st.games * 100).toFixed(0)}%`;
  }).join(' ');
}

function clampParam(k, val) {
  const b = BOUNDS[k];
  if (b) return Math.min(b[1], Math.max(b[0], val));
  return Math.max(0.2, val);
}

async function main() {
  const t0 = Date.now();
  const workers = createWorkers();
  const rng = makeRng(20261227);

  try {
    // 1. 초기 가중치 기준선 평가 (독립 검증 시드 40판/공항 = 240판)
    const valTasks = buildTasks(40, 9999991, 0.0);
    const baseEval = await evalCandidate(workers, valTasks, WEIGHTS);
    console.log(`[BASE] fitness=${baseEval.fitness.toFixed(4)}  ${fmtStats(baseEval.stats)}  (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
    for (const lv of LEVELS) {
      const st = baseEval.stats[lv.id];
      console.log(`   ${lv.code}: ${(st.wins / st.games * 100).toFixed(1)}%  fail=${JSON.stringify(st.why)}`);
    }

    if (GENS <= 0) return;

    // 2. 로그 공간 CEM 분포 초기화
    const mu = {};
    const sigma = {};
    for (const k of TUNABLE_KEYS) {
      mu[k] = Math.log(WEIGHTS[k]);
      sigma[k] = 0.28;
    }

    let bestW = { ...WEIGHTS };
    let bestValFitness = baseEval.fitness;

    for (let gen = 1; gen <= GENS; gen++) {
      const gStart = Date.now();
      // 세대마다 새로운 공통 난수(Paired CRN) 배치 생성
      const genTasks = buildTasks(GAMES_PER_LV, gen * 7919 + 31337, 0.25);

      const candidates = [bestW];
      // 현재 평균점도 1개 포함
      const meanW = { ...WEIGHTS };
      for (const k of TUNABLE_KEYS) meanW[k] = clampParam(k, Math.exp(mu[k]));
      candidates.push(meanW);

      while (candidates.length < POP) {
        const w = { ...WEIGHTS };
        for (const k of TUNABLE_KEYS) {
          w[k] = clampParam(k, Math.exp(mu[k] + sigma[k] * randn(rng)));
        }
        candidates.push(w);
      }

      const scored = [];
      for (let c = 0; c < candidates.length; c++) {
        const res = await evalCandidate(workers, genTasks, candidates[c]);
        scored.push({ w: candidates[c], ...res });
      }
      scored.sort((a, b) => b.fitness - a.fitness);

      // 상위 엘리트(25%)로 CEM 평균·표준편차 갱신 (EMA 안정화)
      const eliteN = Math.max(3, Math.floor(POP * 0.28));
      const elites = scored.slice(0, eliteN);
      const alpha = 0.65;
      for (const k of TUNABLE_KEYS) {
        let m = 0;
        for (const e of elites) m += Math.log(e.w[k]);
        m /= eliteN;
        let v = 0;
        for (const e of elites) {
          const d = Math.log(e.w[k]) - m;
          v += d * d;
        }
        const sd = Math.sqrt(v / eliteN + 0.002);
        mu[k] = alpha * m + (1 - alpha) * mu[k];
        sigma[k] = Math.max(0.06, Math.min(0.32, alpha * sd + (1 - alpha) * sigma[k] * 0.94));
      }

      const top = elites[0];
      // 최고 후보를 독립 검증 셋으로 확인해 진짜 개선 시에만 bestW 갱신
      let promoted = '';
      if (top.w !== bestW) {
        const val = await evalCandidate(workers, valTasks, top.w);
        if (val.fitness > bestValFitness) {
          bestValFitness = val.fitness;
          bestW = { ...top.w };
          promoted = ` ★ NEW BEST val=${val.fitness.toFixed(4)} (${fmtStats(val.stats)})`;
        }
      }
      console.log(
        `[GEN ${String(gen).padStart(2)}/${GENS}] top=${top.fitness.toFixed(4)} (${fmtStats(top.stats)}) `
        + `dt=${((Date.now() - gStart) / 1000).toFixed(1)}s${promoted}`,
      );
    }

    // 3. 최종 독립 테스트 셋(150판/공항 = 900판) 검증
    console.log('\n=== FINAL HELD-OUT EVALUATION (150 games/airport = 900 games) ===');
    const finalTasks = buildTasks(150, 7777777, 0.0);
    const finalRes = await evalCandidate(workers, finalTasks, bestW);
    console.log(`FINAL fitness=${finalRes.fitness.toFixed(4)}  ${fmtStats(finalRes.stats)}`);
    for (const lv of LEVELS) {
      const st = finalRes.stats[lv.id];
      console.log(`  ${lv.code} (${lv.id.padEnd(3)}): ${(st.wins / st.games * 100).toFixed(1)}%  fail=${JSON.stringify(st.why)}`);
    }

    // 사람-유사 노이즈 파트너와 함께 플레이할 때도 검증
    const humanTasks = buildTasks(60, 5555555, 1.0);
    const humanRes = await evalCandidate(workers, humanTasks, bestW);
    console.log(`WITH-HUMAN-PARTNER fitness=${humanRes.fitness.toFixed(4)}  ${fmtStats(humanRes.stats)}`);

    // 소수점 2자리로 반올림해 깔끔한 JSON 출력
    const rounded = {};
    for (const [k, v] of Object.entries(bestW)) {
      rounded[k] = Number(v.toFixed(2));
    }
    console.log('\n=== LEARNED WEIGHTS ===');
    console.log(JSON.stringify(rounded, null, 2));
    console.log(`Total elapsed: ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  } finally {
    await Promise.all(workers.map((w) => w.terminate()));
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
