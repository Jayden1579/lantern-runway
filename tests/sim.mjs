// 봇 두 명으로 공항별 성공률을 재서 난이도를 가늠한다.  node tests/sim.mjs [판수] [공항 id]
import { newRoom, apply } from '../js/engine.js';
import { LEVELS } from '../js/levels.js';
import { botMove, rollDice } from '../js/bot.js';

const N = Number(process.argv[2] || 100);
const only = process.argv[3];
for (const lv of LEVELS.filter((l) => !only || l.id === only)) {
  let win = 0; const why = {};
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
      const m = botMove(s, seat, hand[seat].map((v, die) => ({ v, die })).filter((d) => !s.used[seat].includes(d.die)));
      s = apply(s, m);
    }
    if (s.result.win) win++; else why[s.result.why] = (why[s.result.why] || 0) + 1;
  }
  console.log(`${lv.code} (${lv.id.padEnd(3)}) 성공 ${(win / N * 100).toFixed(0)}%  실패:`, why);
}
