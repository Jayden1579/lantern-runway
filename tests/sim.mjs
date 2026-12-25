// 봇 두 명으로 목적지별 성공률을 재서 난이도를 가늠한다.  node tests/sim.mjs [판수] [목적지 id]
import { newRoom, apply } from '../js/engine.js';
import { LEVELS } from '../js/levels.js';
import { botMove, rollDice } from '../js/bot.js';

const N = Number(process.argv[2] || 200);
const only = process.argv[3];
for (const lv of LEVELS.filter((l) => !only || l.id === only)) {
  let win = 0; const why = {}; let hits = 0;
  for (let g = 0; g < N; g++) {
    let s = apply(newRoom('A'), { t: 'sit', seat: 'cop', pid: 'B' });
    s = apply(s, { t: 'level', id: lv.id }) || s;
    s = apply(s, { t: 'start' });
    let hand;
    while (s.phase !== 'result') {
      if (s.phase === 'brief') {
        for (const seat of ['cap', 'cop']) s = apply(s, { t: 'ready', seat, round: s.round });
        hand = { cap: rollDice(), cop: rollDice() };
        continue;
      }
      const seat = s.turn;
      s = apply(s, botMove(s, seat, hand[seat].map((v, die) => ({ v, die })).filter((d) => !s.used[seat].includes(d.die))));
    }
    hits += s.hits;
    if (s.result.win) win++; else why[s.result.why] = (why[s.result.why] || 0) + 1;
  }
  console.log(`${lv.id.padEnd(10)} 성공 ${(win / N * 100).toFixed(0)}%  평균충격 ${(hits / N).toFixed(1)}  실패:`, why);
}
