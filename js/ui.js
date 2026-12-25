import {
  apply, newRoom, whyNot, preview, coffeeCost, missing, leftCount, altitude, drag, brake, windOf,
  nextCloud, runway, checklist, cellsFor, other,
  GEAR, ROUND_SLOTS, ROUNDS, DICE, MAX_COFFEE, MAX_HITS,
} from './engine.js';
import { LEVELS, levelById } from './levels.js';
import { botMove, rollDice } from './bot.js';
import { net, online, CODE_RE } from './net.js';
import { DICT, t, msg, seatName, slotName, levelName, levelSub, LANGS, getLang, setLang, guessLang } from './i18n.js';
import { die, stamp, mapBackground, mapX, mapY, MAP, planeSide, dial, icon } from './art.js';

const $ = (q, el = document) => el.querySelector(q);
const app = $('#app');
const sheet = $('#sheet');
const params = new URLSearchParams(location.search);

// ── 이 폰에만 저장하는 것들 ──────────────────────────────────
const NS = `lr${params.get('dev') || ''}-`; // ?dev=2 : 한 PC에서 두 사람 흉내 (개발용)
const store = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem(NS + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(NS + k, JSON.stringify(v)); } catch { /* 저장 불가 모드 */ } },
  del(k) { try { localStorage.removeItem(NS + k); } catch { /* 무시 */ } },
};
const me = store.get('pid') || Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
store.set('pid', me);

// ── 언어 (폰마다 따로) ───────────────────────────────────────
const JA_FONT = 'https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=IBM+Plex+Sans+JP:wght@400;600&display=swap';
function useLang(l) {
  setLang(l);
  const now = getLang();
  document.documentElement.lang = now;
  document.title = t('title');
  $('meta[name=description]').content = t('desc');
  $('meta[name=apple-mobile-web-app-title]').content = t('title');
  $('link[rel=manifest]').href = now === 'ko' ? 'manifest.webmanifest' : `manifest.${now}.webmanifest`;
  if (now === 'ja' && !$('#jafont')) {
    const link = Object.assign(document.createElement('link'), { id: 'jafont', rel: 'stylesheet', href: JA_FONT });
    document.head.append(link);
  }
}
useLang(store.get('lang') || guessLang(navigator.languages));
const langBar = () => `<div class="langs" role="group" aria-label="${t('language')}">${LANGS.map(([id, name]) => `<button data-act="lang" data-id="${id}" lang="${id}" aria-pressed="${id === getLang()}">${name}</button>`).join('')}</div>`;

let room = null; // { code, solo, conn }
let S = null; // 공유 상태
let seat = null;
let presence = null;
let connected = true;
let sel = null; // { i: 주사위 번호, v: 조절한 눈 }
let target = null; // 놓으려고 고른 칸
let picking = null; // 깃털로 다시 굴릴 주사위 번호 집합
let busy = false;
let resultShown = '';
let botTimer = 0;

// ── 내 주사위 (서버로 보내지 않는다) ─────────────────────────
const handId = () => `${room.code}-${S.game}-${S.round}`;
function hand(who = seat) {
  const h = store.get(`hand-${who}`);
  if (h && h.id === handId()) return h.dice;
  const dice = rollDice(DICE, () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32);
  store.set(`hand-${who}`, { id: handId(), dice });
  return dice;
}
function reroll(who, idx) {
  const dice = [...hand(who)];
  const fresh = rollDice(idx.length, () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32);
  idx.forEach((i, k) => { dice[i] = fresh[k]; });
  store.set(`hand-${who}`, { id: handId(), dice });
}

// ── 공용 ─────────────────────────────────────────────────────
let toastTimer;
function toast(text) {
  const el = $('#toast');
  el.textContent = text; el.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 2600);
}
function openSheet(html, cls = '') { sheet.className = cls; sheet.innerHTML = `<div class="sheet-in">${html}</div>`; sheet.hidden = false; sheet.scrollTop = 0; }
function closeSheet() { sheet.hidden = true; sheet.innerHTML = ''; }

let lock = null;
async function keepAwake() {
  if (!('wakeLock' in navigator) || document.visibilityState !== 'visible' || !room) return;
  try { lock = lock && !lock.released ? lock : await navigator.wakeLock.request('screen'); } catch { /* 저전력 모드 등 */ }
}
document.addEventListener('visibilitychange', keepAwake);

async function send(action) {
  if (!room || busy) return false;
  busy = true;
  try {
    if (room.solo) {
      const next = apply(S, { ...action, now: Date.now() });
      if (!next) return false;
      busy = false;
      store.set('solo', next);
      onState(next);
      return true;
    }
    const ok = await room.conn.send(action);
    if (!ok) toast(t('raced'));
    return ok;
  } catch (e) {
    console.error(e); toast(t('sendFail'));
    return false;
  } finally { busy = false; paint(); }
}

// ── 홈 ───────────────────────────────────────────────────────
function home() {
  delete app.dataset.full;
  const best = store.get('stars', {});
  const last = store.get('room');
  const solo = store.get('solo');
  const count = Object.keys(best).length;
  app.className = 'home';
  app.innerHTML = `${langBar()}
    <header class="cover">
      <svg viewBox="0 0 360 170" aria-hidden="true">
        <g class="stars">${[[30, 26], [78, 60], [120, 20], [196, 44], [258, 18], [318, 52], [300, 92], [48, 100]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i % 3 ? 1.2 : 1.9}"/>`).join('')}</g>
        <path d="M0 150h360v20H0z" class="ground"/>
        ${[70, 143, 216, 289].map((x, i) => `<g class="lampset" style="--i:${i}"><circle cx="${x}" cy="138" r="30" class="glow"/><path d="M${x} 150v-9" class="post"/><circle cx="${x}" cy="138" r="5" class="lamp"/></g>`).join('')}
        <g transform="translate(150 78) rotate(9) scale(2.4)">${planeSide}</g>
      </svg>
      <h1>${t('title')}</h1>
      <p>${t('tagline')}</p>
    </header>
    <div class="actions">
      ${online ? `
        ${last ? `<button class="btn main" data-act="rejoin">${t('rejoin', { code: last })}</button>` : ''}
        <button class="btn ${last ? '' : 'main'}" data-act="create">${t('create')}</button>
        <form class="join" data-form="join">
          <input name="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${t('codePh')}" aria-label="${t('codeLabel')}">
          <button class="btn">${t('join')}</button>
        </form>` : `
        <p class="note">${t('noUrl')}</p>`}
      <button class="btn ${online ? 'ghost' : 'main'}" data-act="solo">${solo && solo.phase !== 'lobby' ? t('soloResume') : t('solo')}</button>
      <button class="btn ghost" data-act="rules">${t('howto')}</button>
    </div>
    <p class="album">${count ? t('album', { n: count, of: LEVELS.length }) : t('albumEmpty')}</p>`;
}

// ── 방 들어가기 / 나가기 ─────────────────────────────────────
async function enter(code, forceSeat) {
  if (!CODE_RE.test(code)) { toast(t('badCode')); return; }
  app.className = 'wait'; app.innerHTML = `<p>${t('connecting', { code })}</p><button class="btn ghost" data-act="leave">${t('cancel')}</button>`;
  let first = true;
  const token = { code, solo: false, conn: null };
  room = token;
  const alive = () => room === token;
  try {
    const conn = await net.open(code, me, {
      state: (s) => {
        if (!alive()) return;
        if (!s) { if (first) { toast(t('noRoom')); leave(); } return; }
        if (first) { first = false; S = s; setTimeout(() => alive() && takeSeat(forceSeat)); return; }
        onState(s);
      },
      presence: (p) => { if (alive()) { presence = p; if (app.dataset.full) fullRoom(); else if (S && seat) paint(); } },
      connected: (c) => { if (alive()) { connected = c; if (S && seat) paint(); } },
      error: (e) => { console.error(e); if (alive()) { toast(t('denied')); leave(); } },
    });
    if (!alive()) { conn.close(); return; }
    token.conn = conn;
  } catch (e) {
    console.error(e);
    if (alive()) { toast(t('noServer')); leave(); }
  }
}

async function takeSeat() {
  while (room && !room.conn) await new Promise((r) => setTimeout(r, 30));
  if (!room) return;
  const mine = ['cap', 'cop'].find((k) => S.seats[k] === me);
  if (!mine) {
    const free = ['cap', 'cop'].find((k) => !S.seats[k]);
    if (!free) { fullRoom(); return; }
    if (!await send({ t: 'sit', seat: free, pid: me })) { if (room) fullRoom(); return; }
  }
  store.set('room', room.code);
  const u = new URL(location.href); u.searchParams.set('room', room.code); history.replaceState(null, '', u);
  keepAwake();
  onState(S);
}

function fullRoom() {
  app.className = 'wait'; app.dataset.full = '1';
  app.innerHTML = `<p>${t('full')}</p>
    ${['cap', 'cop'].map((k) => `<button class="btn" data-act="take" data-seat="${k}" ${presence && presence[S.seats[k]] ? 'disabled' : ''}>${t(presence && presence[S.seats[k]] ? 'takeBusy' : 'take', { seat: k })}</button>`).join('')}
    <button class="btn ghost" data-act="leave">${t('leave')}</button>`;
}

function leave() {
  clearTimeout(botTimer);
  room?.conn?.close();
  room = null; S = null; seat = null; presence = null; sel = null; target = null; picking = null; connected = true; busy = false;
  resultShown = '';
  lock?.release?.(); lock = null;
  const u = new URL(location.href); u.searchParams.delete('room'); history.replaceState(null, '', u);
  closeSheet(); home();
}

function startSolo() {
  room = { code: 'SOLO', solo: true };
  const saved = store.get('solo');
  let s = saved || newRoom(me, Date.now());
  if (!saved) s = apply(s, { t: 'sit', seat: 'cop', pid: 'bot' });
  presence = null; connected = true;
  keepAwake();
  onState(s);
}

function botStep() {
  clearTimeout(botTimer);
  if (!room?.solo || !S) return;
  const b = other(seat);
  if (S.phase === 'brief' && !S.ready[b]) {
    botTimer = setTimeout(() => send({ t: 'ready', seat: b, round: S.round }), 350);
  } else if (S.phase === 'play' && S.turn === b) {
    botTimer = setTimeout(() => {
      const dice = hand(b).map((v, i) => ({ v, die: i })).filter((d) => !S.used[b].includes(d.die));
      const m = botMove(S, b, dice);
      if (m) send(m);
    }, 1100);
  }
}

// ── 상태 수신 ────────────────────────────────────────────────
function onState(s) {
  const prev = S;
  S = s;
  seat = ['cap', 'cop'].find((k) => s.seats[k] === me) || null;
  if (!seat) { if (room.conn || room.solo) fullRoom(); return; }
  if (!prev || prev.turn !== s.turn || prev.phase !== s.phase || prev.round !== s.round) {
    if (s.phase === 'play' && s.turn === seat && navigator.vibrate) navigator.vibrate(35);
    target = null; picking = null;
    if (s.phase !== 'play' || (prev && prev.round !== s.round)) sel = null;
  }
  if (sel && s.phase === 'play' && s.used[seat].includes(sel.i)) sel = null;
  if (s.phase !== 'result' && resultShown) { resultShown = ''; closeSheet(); }
  paint();
  if (s.phase === 'result' && resultShown !== `${s.game}`) {
    resultShown = `${s.game}`;
    if (s.result.win) {
      const best = store.get('stars', {});
      best[s.level] = Math.max(best[s.level] || 0, s.result.stars);
      store.set('stars', best);
    }
    const g = s.game;
    setTimeout(() => { if (S?.phase === 'result' && S.game === g) showResult(); }, 1300);
  }
  botStep();
}

function paint() {
  if (seat) delete app.dataset.full;
  if (!S || !seat || !room) return;
  if (S.phase === 'lobby') lobby(); else game();
}

// ── 대기실 ───────────────────────────────────────────────────
const inviteUrl = () => { const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('room', room.code); return u.href; };
function lobby() {
  const mate = S.seats[other(seat)];
  const best = store.get('stars', {});
  const lv = levelById(S.level);
  app.className = 'lobby';
  let qr = '';
  if (!room.solo && !mate) {
    const q = window.qrcode(0, 'M'); q.addData(inviteUrl()); q.make();
    qr = `<div class="qr">${q.createSvgTag({ cellSize: 4, margin: 8, scalable: true })}</div>`;
  }
  app.innerHTML = `
    <header class="bar"><button class="link" data-act="leave">← ${t('leave')}</button><select id="langsel" aria-label="${t('language')}">${LANGS.map(([id, name]) => `<option value="${id}" ${id === getLang() ? 'selected' : ''}>${name}</option>`).join('')}</select><button class="link" data-act="rules">${t('howto')}</button></header>
    ${room.solo ? `<h2>${t('solo')}</h2><p class="dim">${t('soloDesc')}</p>` : `
    <section class="invite ${mate ? 'small' : ''}">
      <div><span class="dim">${t('roomCode')}</span><strong class="code">${room.code}</strong>
      ${mate ? '' : `<button class="btn" data-act="share">${t('invite')}</button>`}</div>${qr}
    </section>`}
    <section class="seats">
      ${['cap', 'cop'].map((k) => {
        const on = S.seats[k];
        const who = t(!on ? 'waiting' : on === me ? 'me' : room.solo ? 'botMate' : presence && !presence[on] ? 'lostMate' : 'mate');
        return `<div class="seat ${k} ${on ? '' : 'empty'}"><b>${seatName(k)}</b><span>${who}</span></div>`;
      }).join(`<button class="swap" data-act="swap" aria-label="${t('swap')}" ${mate ? '' : 'disabled'}>⇄</button>`)}
    </section>
    <h3>${t('dest')}</h3>
    <div class="stamps">${LEVELS.map((l) => `<button data-act="level" data-id="${l.id}" aria-pressed="${l.id === S.level}">${stamp(l, best[l.id])}</button>`).join('')}</div>
    <p class="lvsub"><b>${levelName(lv.id)}</b> ${levelSub(lv.id)}<br><span class="dim">${t('lvInfo', { lv })}</span></p>
    <button class="btn main wide" data-act="start" ${mate ? '' : 'disabled'}>${t(mate ? 'start' : 'startWait')}</button>`;
}

// ── 게임 화면 ────────────────────────────────────────────────
const pips = (n, max, cls) => `<span class="count ${cls}">${'<i class="on"></i>'.repeat(n)}${'<i></i>'.repeat(Math.max(0, max - n))}</span>`;

function skeleton() {
  app.className = 'game';
  app.innerHTML = `
    <header class="top">
      <button class="link" data-act="menu" aria-label="${t('menu')}">☰</button>
      <span id="round"></span><span id="res"></span>
    </header>
    <section class="sky">
      <svg viewBox="0 0 ${MAP.w} ${MAP.h}" id="map" role="img" aria-label="${t('map')}"><g id="mapbg"></g><g id="plane">${planeSide}</g></svg>
      <p id="ticker" aria-live="polite"></p>
    </section>
    <section class="deck" id="deck">
      <div class="row head"><b class="cap" id="hcap"></b><span id="phase"></span><b class="cop" id="hcop"></b></div>
      <div class="row tall">${slotBtn('yoke', 'cap')}<div class="mid">${dial()}<small id="m-yoke"></small></div>${slotBtn('yoke', 'cop')}</div>
      ${['thr', 'pedal', 'beam', 'cup'].map((k) => `<div class="row">${slotBtn(k, 'cap')}<div class="mid" id="m-${k}"></div>${slotBtn(k, 'cop')}</div>`).join('')}
      <div class="row gears"><div class="set cap">${GEAR.map((g) => slotBtn(g.key, 'cap')).join('')}</div><div class="set cop">${[0, 1, 2].map((i) => slotBtn(`flap${i}`, 'cop')).join('')}</div></div>
    </section>
    <section class="tray" id="tray"></section>`;
}
const slotBtn = (k, who) => `<button class="slot ${who}" data-act="slot" data-slot="${k}" data-seat="${who}"></button>`;

function slotView(k, who) {
  if (k.startsWith('flap')) {
    const i = Number(k[4]);
    const v = S.flaps[i];
    const need = i === S.flaps.length ? (i ? t('needMin', { n: S.flaps[i - 1] }) : t('needAny')) : t('locked');
    return { v, key: 'flap', cap: t('flapN', { n: i + 1 }), need, open: i === S.flaps.length };
  }
  const gi = GEAR.findIndex((g) => g.key === k);
  if (gi >= 0) return { v: S.gear[gi], key: k, cap: slotName(k), need: msg(GEAR[gi].need), open: !S.gear[gi] };
  return { v: S.slots[k][who], key: k, cap: slotName(k), need: '', open: !S.slots[k][who] };
}

function game() {
  if (!app.classList.contains('game')) skeleton();
  const play = S.phase === 'play';
  const mine = play && S.turn === seat;
  const mate = other(seat);
  const over = S.phase === 'result';

  // 위 막대
  $('#round').innerHTML = `<b>${levelName(S.level)}</b> ${t('roundOf', { r: S.round, of: ROUNDS })}`;
  $('#res').innerHTML = `<span title="${t('hull')}">${icon.hull}${MAX_HITS - S.hits}</span><span title="${t('coffee')}">${icon.cup}${S.coffee}</span><span title="${t('feather')}">${icon.feather}${S.feathers}</span>`;

  // 지도
  $('#mapbg').innerHTML = mapBackground(S);
  const landed = over && S.result.win;
  const y = landed ? MAP.ground - 6 : mapY(altitude(S));
  const lost = over && !S.result.win;
  $('#plane').style.transform = `translate(${mapX(S, Math.min(S.pos, levelById(S.level).dist + 0.4))}px, ${y}px) rotate(${lost ? 24 : landed ? 0 : 5}deg)`;
  $('#plane').classList.toggle('lost', lost);
  const lastBy = S.last && S.ev.length ? `<b class="${S.last.seat}">${seatName(S.last.seat)} ${slotName(S.last.slot)} ${S.last.v}</b> ` : '';
  const isFeather = S.ev[0]?.k === 'evFeather';
  $('#ticker').innerHTML = !connected ? `<span class="bad">${t('offline')}</span>`
    : !room.solo && presence && !presence[S.seats[mate]] ? `<span class="warn">${t('mateOffline')}</span>`
      : S.ev.length ? `${isFeather ? '' : lastBy}${S.ev.map((e) => `<span class="${e.tone}">${msg(e)}</span>`).join(' · ')}` : '';

  // 조종석
  for (const k of ['cap', 'cop']) {
    $(`#h${k}`).innerHTML = `${k === seat ? t('mine', { seat: k }) : seatName(k)}${play ? pips(leftCount(S, k), DICE, k) : ''}`;
    $(`#h${k}`).classList.toggle('turn', play && S.turn === k);
  }
  $('#phase').textContent = play ? t('quiet') : over ? '' : t('talk');
  app.classList.toggle('talk', S.phase === 'brief');
  $('#tilt').style.transform = `rotate(${Math.max(-5, Math.min(5, S.tilt)) * 14}deg)`;
  $('#tilt').classList.toggle('edge', Math.abs(S.tilt) >= 3);

  const w = windOf(S);
  $('#m-yoke').innerHTML = `${t('tilt', { tilt: S.tilt })} · ${t('wind', { w })}`;
  const d = drag(S);
  if (S.round === ROUNDS) {
    $('#m-thr').innerHTML = `<b>${t('sumMax', { n: brake(S) + d })}</b><small>${t('brakeDrag', { b: brake(S), d })}</small>`;
  } else {
    const sum = S.slots.thr.cap && S.slots.thr.cop ? S.slots.thr.cap + S.slots.thr.cop - d : 0;
    const now = play && sum ? cellsFor(sum) : 0;
    $('#m-thr').innerHTML = `<span class="bands">${[[1, `~${4 + d}`], [2, `${5 + d}–${7 + d}`], [3, `${8 + d}~`]].map(([n, range]) => `<span class="${now === n ? 'on' : ''}"><b>${t('band', { n })}</b>${range}</span>`).join('')}</span>`;
  }
  $('#m-pedal').innerHTML = `<b>${t('brake', { n: brake(S) })}</b><small>${seatName('cap')} ${S.pedal.cap || '–'} · ${seatName('cop')} ${S.pedal.cop || '–'}</small>`;
  const c = nextCloud(S);
  $('#m-beam').innerHTML = c ? `<b>${t('thick', { n: c.hp })}</b><small>${t('ahead', { n: c.c - S.pos })}</small>` : `<b>${t('clear')}</b>`;
  $('#m-cup').innerHTML = `<span class="cups">${Array.from({ length: MAX_COFFEE }, (_, i) => `<i class="${i < S.coffee ? 'on' : ''}">${icon.cup}</i>`).join('')}</span>`;

  document.querySelectorAll('#deck .slot').forEach((el) => {
    const who = el.dataset.seat;
    const { v, key, cap, need, open } = slotView(el.dataset.slot, who);
    const stay = !ROUND_SLOTS.includes(key);
    const can = play && who === seat && open && sel && !whyNot(S, seat, key, sel.v);
    const must = play && who === seat && missing(S, seat).includes(key);
    const ghost = can && target === key;
    const hot = S.last && S.last.seat === who && S.last.slot === key && S.ev.length && !(key === 'flap' && !v)
      && (key !== 'flap' || Number(el.dataset.slot[4]) === S.flaps.length - 1);
    el.className = `slot ${who} ${v ? 'full' : ''} ${can ? 'can' : ''} ${ghost ? 'ghost' : ''} ${must ? 'must' : ''} ${hot ? 'hot' : ''} ${S.phase === 'brief' && !stay ? 'old' : ''}`;
    el.innerHTML = `<small>${cap}</small>${v ? die(v, who) : ghost ? die(sel.v, who, 'g') : `<em>${need}</em>`}`;
    el.setAttribute('aria-label', `${seatName(who)} ${cap} ${v || need || t('empty')}`);
  });

  tray(mine, play, over);
}

function tray(mine, play, over) {
  const box = $('#tray');
  const outcome = S.result && (S.result.win ? t('won', { name: levelName(S.level) }) : t(S.result.why));
  if (over) { box.innerHTML = `<p class="hint">${outcome}</p><button class="btn main wide" data-act="result">${t('result')}</button>`; return; }
  if (!play) {
    const rw = runway(S);
    const c = nextCloud(S);
    const w = windOf(S);
    const roundsLeft = ROUNDS - S.round;
    const go = S.round === ROUNDS
      ? t('briefLast', { n: brake(S) + drag(S) })
      : t('briefGo', { turns: roundsLeft, cells: rw.from === rw.to ? rw.to - S.pos : `${Math.max(0, rw.from - S.pos)}~${rw.to - S.pos}` });
    box.innerHTML = `<div class="brief"><p>${go} ${w ? t('briefWind', { w }) : ''} ${c ? t('briefCloud', { n: c.c - S.pos, hp: c.hp }) : ''}</p>
      <button class="btn main wide" data-act="ready" ${S.ready[seat] || busy ? 'disabled' : ''}>${t(S.ready[seat] ? 'readyWait' : S.ready[other(seat)] ? 'readyMate' : 'ready')}</button></div>`;
    return;
  }
  const dice = hand();
  const cost = sel ? coffeeCost(dice[sel.i], sel.v) : 0;
  const canV = (v) => sel && v >= 1 && v <= 6 && coffeeCost(dice[sel.i], v) <= S.coffee;
  let hint;
  if (picking) hint = t('pickReroll');
  else if (sel && target) hint = `<b>${slotName(target)}</b> ${msg(preview(S, seat, target, sel.v))}`;
  else if (sel) hint = cost ? t('costHint', { n: cost }) : t('pickSlot');
  else hint = mine ? t('myTurn') : t('mateTurn', { seat: other(seat) });

  box.innerHTML = `<p class="hint ${mine ? 'mine' : ''}"><span>${hint}</span></p>
    <div class="hand">${dice.map((v, i) => {
      const used = S.used[seat].includes(i);
      const on = picking ? picking.has(i) : sel?.i === i;
      return `<button class="pick ${on ? 'on' : ''}" data-act="${picking ? 'pick' : 'die'}" data-i="${i}" ${used ? 'disabled' : ''} aria-pressed="${on}">${used ? '' : die(on && !picking ? sel.v : v, seat)}</button>`;
    }).join('')}</div>
    <div class="tools">${picking ? `
      <button class="btn" data-act="nofeather">${t('cancel')}</button>
      <button class="btn main" data-act="dofeather" ${picking.size && mine && !busy ? '' : 'disabled'}>${t('reroll', { n: picking.size })}</button>` : `
      <button class="btn sq" data-act="adj" data-d="-1" aria-label="${t('aDown')}" ${sel && canV(sel.v - 1) ? '' : 'disabled'}>−</button>
      <button class="btn sq" data-act="adj" data-d="1" aria-label="${t('aUp')}" ${sel && canV(sel.v + 1) ? '' : 'disabled'}>＋</button>
      <button class="btn sq" data-act="flip" aria-label="${t('aFlip')}" ${sel && canV(7 - sel.v) ? '' : 'disabled'}>${t('flip')}</button>
      <button class="btn sq" data-act="feather" aria-label="${t('aFeather')}" ${mine && S.feathers ? '' : 'disabled'}>${icon.feather}${S.feathers}</button>
      <button class="btn main" data-act="place" ${mine && sel && target && !busy ? '' : 'disabled'}>${t('place')}</button>`}
    </div>`;
}

// ── 결과 / 도움말 / 메뉴 ─────────────────────────────────────
function showResult() {
  const r = S.result;
  const lv = levelById(S.level);
  openSheet(`
    ${r.win ? `<div class="won">${stamp(lv, r.stars, 'big')}</div>` : ''}
    <h2>${r.win ? t('won', { name: levelName(lv.id) }) : t('lost')}</h2>
    <p class="${r.win ? 'dim' : 'bad'}">${r.win ? t('starsLine', { clean: S.hits === 0, level: S.tilt === 0 }) : t(r.why)}</p>
    <ul class="check">${checklist(S).map((c) => `<li class="${c.ok ? 'ok' : 'no'}"><span>${c.ok ? '✓' : '✕'} ${DICT[getLang()].check[c.key]}</span><b>${c.key === 'tilt' ? t('tilt', { tilt: c.tilt }) : c.now || ''}</b></li>`).join('')}</ul>
    <button class="btn main wide" data-act="start">${t('again')}</button>
    <button class="btn wide" data-act="lobby">${t('otherDest')}</button>
    <button class="btn ghost wide" data-act="close">${t('view')}</button>`, 'mid');
}

function rules() {
  openSheet(`<h2>${t('howto')}</h2>${t('rules')}
    <button class="btn main wide" data-act="close">${t('close')}</button>`, 'full');
}

function menu() {
  openSheet(`<h2>${room.solo ? t('solo') : t('roomTitle', { code: room.code })}</h2>${langBar()}
    <button class="btn wide" data-act="rules">${t('howto')}</button>
    <button class="btn wide" data-act="lobby">${t('endFlight')}</button>
    <button class="btn wide" data-act="leave">${t('leave')}</button>
    <button class="btn ghost wide" data-act="close">${t('resume')}</button>`, 'mid');
}

// ── 입력 ─────────────────────────────────────────────────────
const acts = {
  async create() {
    if (busy) return;
    busy = true;
    app.className = 'wait'; app.innerHTML = `<p>${t('creating')}</p>`;
    try { const code = await net.create(me); busy = false; await enter(code); } catch (e) {
      console.error(e); busy = false; toast(t('createFail')); home();
    }
  },
  rejoin: () => enter(store.get('room')),
  solo: startSolo,
  rules,
  leave,
  menu,
  close: closeSheet,
  result: showResult,
  lang(b) { changeLang(b.dataset.id); },
  async take(b) {
    if (presence?.[S.seats[b.dataset.seat]]) { fullRoom(); return; }
    if (await send({ t: 'sit', seat: b.dataset.seat, pid: me, force: true })) takeSeat();
  },
  swap: () => send({ t: 'swap' }),
  level: (b) => { if (b.dataset.id !== S.level) send({ t: 'level', id: b.dataset.id }); },
  start: () => send({ t: 'start' }),
  lobby: () => { closeSheet(); send({ t: 'lobby' }); },
  async share() {
    const url = inviteUrl();
    const data = { title: t('title'), text: t('shareText', { code: room.code }), url };
    try {
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(url); toast(t('copied')); }
    } catch (e) { if (e.name !== 'AbortError') toast(t('tellCode', { code: room.code })); }
  },
  ready: () => send({ t: 'ready', seat, round: S.round }),
  die(b) {
    const i = Number(b.dataset.i);
    sel = sel?.i === i ? null : { i, v: hand()[i] };
    target = null; paint();
  },
  adj(b) { sel.v += Number(b.dataset.d); if (target && whyNot(S, seat, target, sel.v)) target = null; paint(); },
  flip() { sel.v = 7 - sel.v; if (target && whyNot(S, seat, target, sel.v)) target = null; paint(); },
  slot(b) {
    const { key, open } = slotView(b.dataset.slot, b.dataset.seat);
    if (S.phase !== 'play' || !sel || b.dataset.seat !== seat) { toast(DICT[getLang()].help[key]); return; }
    const why = open ? whyNot(S, seat, key, sel.v) : { k: key !== 'flap' ? (ROUND_SLOTS.includes(key) ? 'whyUsed' : 'whyGearDone') : S.flaps.length >= 3 ? 'whyFlapDone' : 'whyFlapOrder' };
    if (why) { toast(msg(why)); return; }
    target = target === key ? null : key; paint();
  },
  async place() {
    if (!sel || !target) return;
    const a = { t: 'place', seat, slot: target, v: sel.v, from: hand()[sel.i], die: sel.i };
    sel = null; target = null;
    await send(a);
  },
  feather() { picking = new Set(); sel = null; target = null; paint(); },
  nofeather() { picking = null; paint(); },
  pick(b) { const i = Number(b.dataset.i); if (picking.has(i)) picking.delete(i); else picking.add(i); paint(); },
  async dofeather() {
    const idx = [...picking];
    if (await send({ t: 'feather', seat })) { reroll(seat, idx); picking = null; paint(); }
  },
};
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]');
  if (b && !b.disabled && slotGuard(b)) acts[b.dataset.act]?.(b);
});
const slotGuard = (b) => b.dataset.act !== 'slot' || !!S;
function changeLang(id) {
  store.set('lang', id); useLang(id);
  const menuOpen = !sheet.hidden;
  if (!room) home(); else { app.className = ''; paint(); if (menuOpen) menu(); }
}
document.addEventListener('change', (e) => { if (e.target.id === 'langsel') changeLang(e.target.value); });
document.addEventListener('submit', (e) => {
  e.preventDefault();
  if (e.target.dataset.form === 'join') enter(new FormData(e.target).get('code').trim().toUpperCase());
});

// ── 시작 ─────────────────────────────────────────────────────
home();
const invited = (params.get('room') || '').toUpperCase();
if (invited && online) enter(invited);
