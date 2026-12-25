// 화면 점검용(배포 화면에서는 쓰지 않음): 콘솔에서 불러와 실제 버튼을 눌러 한 판을 진행한다.
//   (await import('/tests/autopilot.js')).fly({ state: () => ..., hand: () => ..., seat: 'cap' })
import { botMove } from '../js/bot.js';

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const click = (q) => { const b = document.querySelector(q); if (!b || b.disabled) return false; b.click(); return true; };

export async function fly({ state, hand, seat, until = () => false, max = 600 }) {
  const problems = [];
  for (let i = 0; i < max; i++) {
    const s = state();
    if (!s || s.phase === 'result' || until(s)) break;
    if (s.phase === 'brief') { if (!s.ready[seat]) click('[data-act=ready]'); await wait(40); continue; }
    // 저장소가 아니라 화면이 내 차례로 바뀐 뒤에 움직인다
    if (s.phase !== 'play' || s.turn !== seat || !document.querySelector('.hint.mine')) { await wait(40); continue; }
    const dice = hand().map((v, die) => ({ v, die })).filter((d) => !s.used[seat].includes(d.die));
    const m = botMove(s, seat, dice);
    click(`[data-act=die][data-i="${m.die}"]`);
    if (m.v !== m.from) for (let k = 0; k < Math.abs(m.v - m.from); k++) click(`[data-act=adj][data-d="${Math.sign(m.v - m.from)}"]`);
    const slot = m.slot === 'flap' ? `flap${s.flaps.length}` : m.slot;
    click(`[data-slot=${slot}][data-seat=${seat}]`);
    if (!click('[data-act=place]')) problems.push(`놓기 실패 ${JSON.stringify(m)}`);
    let n = state();
    for (let k = 0; k < 50 && n.rev === s.rev; k++) { await wait(40); n = state(); }
    if (n.rev === s.rev) problems.push(`반영 안 됨 ${JSON.stringify(m)}`);
  }
  return problems;
}
