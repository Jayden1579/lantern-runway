import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DICT, setLang, msg, guessLang, slotName } from '../js/i18n.js';
import { newRoom, apply, whyNot, preview, slotsFor, checklist } from '../js/engine.js';
import { LEVELS, ABILITIES } from '../js/levels.js';

const langs = Object.keys(DICT);
const shape = (o, path = '') => Object.entries(o).flatMap(([k, v]) => (
  v && typeof v === 'object' && !Array.isArray(v) ? shape(v, `${path}${k}.`) : [`${path}${k}:${Array.isArray(v) ? `list${v.length}` : typeof v}`]
)).sort();
const HANGUL = /[가-힣ㄱ-ㅎ]/; const KANA = /[ぁ-んァ-ヶ]/;
const bad = (s) => typeof s !== 'string' || !s.trim() || /undefined|NaN|\[object|null/.test(s);
const check = (m, where) => {
  for (const l of langs) {
    setLang(l);
    const s = msg(m);
    assert.ok(!bad(s), `${where} ${l} ${JSON.stringify(m)} → ${s}`);
    if (l !== 'ko') assert.ok(!HANGUL.test(s), `${l}에 한글이 섞임: ${s}`);
    if (l !== 'ja') assert.ok(!KANA.test(s), `${l}에 일본어가 섞임: ${s}`);
  }
};

test('세 언어의 키와 종류가 똑같다', () => {
  for (const l of langs) assert.deepEqual(shape(DICT[l]), shape(DICT.ko), l);
});

test('고정 문구에 다른 언어가 섞이지 않았다', () => {
  for (const l of ['ja', 'en']) assert.ok(!HANGUL.test(JSON.stringify(DICT[l])), l);
  for (const l of ['ko', 'en']) assert.ok(!KANA.test(JSON.stringify(DICT[l])), l);
});

test('화면 코드가 쓰는 키가 모두 있고, 화면 코드에 한글 문구가 남아 있지 않다', () => {
  for (const f of ['ui.js', 'art.js']) {
    const src = readFileSync(new URL(`../js/${f}`, import.meta.url), 'utf8');
    for (const [, k] of src.matchAll(/\bt\('(\w+)'/g)) assert.ok(k in DICT.ko, `${f}: ${k}`);
    for (const [, args] of src.matchAll(/\bt\(([^()]*\?[^()]*)\)/g)) {
      for (const [, k] of args.matchAll(/[?:]\s*'(\w+)'/g)) assert.ok(k in DICT.ko, `${f}: ${k}`);
    }
    for (const line of src.split('\n')) assert.ok(!HANGUL.test(line.replace(/\/\/.*|\/\*.*?\*\//g, '')), `${f}: ${line.trim()}`);
  }
});

test('기기 언어 추정', () => {
  assert.equal(guessLang(['ja-JP', 'en']), 'ja');
  assert.equal(guessLang(['fr-FR', 'ko-KR']), 'ko');
  assert.equal(guessLang(['fr-FR']), 'en');
  assert.equal(guessLang(undefined), 'en');
});

test('무작위 비행에서 나오는 모든 메시지가 세 언어로 바뀐다', () => {
  const seen = new Set();
  const once = (m, where) => { const id = JSON.stringify(m); if (!seen.has(id)) { seen.add(id); check(m, where); } };
  for (const lv of LEVELS) { once({ k: 'lvInfo', p: { lv } }, 'lv'); for (const l of langs) assert.ok(DICT[l].levels[lv.id], lv.id); }
  for (const ab of ABILITIES) { for (const l of langs) assert.ok(DICT[l].abilities[ab], ab); }
  for (let g = 0; g < 240; g++) {
    let s = apply(newRoom('A'), { t: 'sit', seat: 'cop', pid: 'B' });
    s = apply(s, { t: 'level', id: LEVELS[g % LEVELS.length].id }) || s;
    s = apply(s, { t: 'ability', id: ABILITIES[g % ABILITIES.length] }) || s;
    s = apply(s, { t: 'start' });
    while (s.phase !== 'result') {
      if (s.phase === 'brief') {
        for (const seat of ['cap', 'cop']) { s = apply(s, { t: 'ready', seat, round: s.round }); s.ev.forEach((e) => once(e, 'ev')); }
        continue;
      }
      if (s.phase === 'reroll') {
        for (const seat of ['cap', 'cop']) {
          if (!s.rerollDone[seat]) { s = apply(s, { t: 'rerollDone', seat, count: 1 }); s.ev.forEach((e) => once(e, 'ev')); }
        }
        continue;
      }
      if (s.rerolls > 0 && Math.random() < 0.08) {
        s = apply(s, { t: 'rerollStart', seat: s.turn });
        s.ev.forEach((e) => once(e, 'ev'));
        continue;
      }
      const moves = [];
      for (const slot of slotsFor(s.turn, s)) {
        assert.ok(slotName(slot));
        for (let v = 1; v <= 6; v++) {
          const why = whyNot(s, s.turn, slot, v);
          if (why) once(why, 'why'); else { moves.push([slot, v]); once(preview(s, s.turn, slot, v), 'preview'); }
        }
      }
      const seat = s.turn;
      const [slot, v] = moves[Math.floor(Math.random() * moves.length)];
      s = apply(s, { t: 'place', seat, slot, v, from: v, die: [0, 1, 2, 3].find((d) => !s.used[seat].includes(d)) });
      s.ev.forEach((e) => once(e, 'ev'));
    }
    if (!s.result.win) once({ k: s.result.why }, 'end');
    for (const c of checklist(s)) for (const l of langs) assert.ok(DICT[l].check[c.key], c.key);
  }
  assert.ok(seen.size > 120, `메시지 종류 ${seen.size}`);
});
