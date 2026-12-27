import {
  apply, newRoom, whyNot, preview, coffeeCost, missing, leftCount, altitude,
  brakeCount, windOf, checklist, other, hasFuel, nextFlapIdx, nextBrakeIdx,
  GEAR, FLAPS, BRAKES, COFFEE_SLOTS, ROUNDS, DICE, MAX_COFFEE, ABILITIES,
} from './engine.js';
import { LEVELS, levelById } from './levels.js';
import { botMove, botRerollIndices, botShouldReroll, botForesightDie, rollDice } from './bot.js';
import { net, lanHost, lanClient, online, isLanClient, canHostLan, CODE_RE } from './net.js';
import {
  DICT, t, msg, seatName, slotName, levelName, levelSub, abilityName, abilitySub,
  LANGS, getLang, setLang, guessLang,
} from './i18n.js';
import {
  die, rollingDie3D, toggleSwitch, coffeeCupWell, coffeePlateBg, icon, horizonDial,
  horizonSpeedDial, brakeArc, approachStripFull, altitudeStripFull, airportCard,
} from './art.js';

const $ = (q, el = document) => el.querySelector(q);
const app = $('#app');
const sheet = $('#sheet');
const params = new URLSearchParams(location.search);
const nativeApp = typeof window !== 'undefined' && window.LanternApp ? window.LanternApp : null;
const PUBLIC_URL = 'https://jayden1579.github.io/lantern-runway/';

let updateState = { version: nativeApp ? String(nativeApp.getVersionName?.() || '') : '', busy: false, ready: '', message: '' };
function syncUpdateState(raw) {
  try {
    const data = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (data && typeof data === 'object') updateState = { ...updateState, ...data };
  } catch { /* ignore */ }
  const box = $('#upd-box');
  if (box) box.innerHTML = updateCardInner();
}
if (typeof window !== 'undefined') window.__onUpdateState = syncUpdateState;
if (nativeApp?.getUpdateState) syncUpdateState(nativeApp.getUpdateState());

// ── 로컬 저장소 (내 주사위는 서버로 보내지 않는다) ───────────
const NS = `sr${params.get('dev') || ''}-`;
const store = {
  get(k, d = null) { try { return JSON.parse(localStorage.getItem(NS + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(NS + k, JSON.stringify(v)); } catch { /* ignore */ } },
  del(k) { try { localStorage.removeItem(NS + k); } catch { /* ignore */ } },
};
const me = store.get('pid') || Array.from(crypto.getRandomValues(new Uint8Array(10)), (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
store.set('pid', me);

// ── 언어 설정 ────────────────────────────────────────────────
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

let room = null;
let S = null;
let seat = null;
let presence = null;
let connected = true;
let sel = null; // { i, v, flip }
let picking = null; // Set<number> for reroll
let pickingForesight = false;
let rollingMask = null; // Set<number> indices currently playing 3D roll animation
let rollTimer = 0;
let drag = null; // active pointer drag state
let busy = false;
let resultShown = '';
let botTimer = 0;

// ── 비공개 주사위 관리 ───────────────────────────────────────
const handId = () => `${room.code}-${S.game}-${S.round}`;
const rand = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
function hand(who = seat) {
  const h = store.get(`hand-${who}`);
  if (h && h.id === handId()) return h.dice;
  const dice = rollDice(DICE, rand);
  store.set(`hand-${who}`, { id: handId(), dice });
  return dice;
}
function reroll(who, idx) {
  if (!idx.length) return;
  const dice = [...hand(who)];
  const fresh = rollDice(idx.length, rand);
  idx.forEach((i, k) => { dice[i] = fresh[k]; });
  store.set(`hand-${who}`, { id: handId(), dice });
}
function triggerRollAnim(indices) {
  clearTimeout(rollTimer);
  rollingMask = new Set(indices);
  rollTimer = setTimeout(() => {
    rollingMask = null;
    paint();
  }, 1150);
}

// ── 공용 UI 도우미 ───────────────────────────────────────────
let toastTimer;
function toast(text) {
  const el = $('#toast');
  el.textContent = text; el.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('on'), 2500);
}
function openSheet(html, cls = '') { sheet.className = cls; sheet.innerHTML = `<div class="sheet-in">${html}</div>`; sheet.hidden = false; sheet.scrollTop = 0; }
function closeSheet() { sheet.hidden = true; sheet.innerHTML = ''; }

let lock = null;
async function keepAwake() {
  if (!('wakeLock' in navigator) || document.visibilityState !== 'visible' || !room) return;
  try { lock = lock && !lock.released ? lock : await navigator.wakeLock.request('screen'); } catch { /* ignore */ }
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

// ── 홈 화면 ──────────────────────────────────────────────────
function home() {
  delete app.dataset.full;
  const best = store.get('stars', {});
  const last = store.get('room');
  const solo = store.get('solo');
  const count = Object.keys(best).length;
  app.className = 'home';
  app.innerHTML = `${langBar()}
    <header class="cover">
      <div class="cover-art">
        <div class="cover-side">${die(3, 'cap')}<span class="cover-tag">${seatName('cap')}</span></div>
        ${horizonDial(0)}
        <div class="cover-side">${die(4, 'cop')}<span class="cover-tag">${seatName('cop')}</span></div>
      </div>
      <h1>${t('title')}</h1>
      <p>${t('tagline')}</p>
    </header>
    <div class="actions">
      ${online ? `
        ${last ? `<button class="btn main" data-act="rejoin">${t('rejoin', { code: last })}</button>` : ''}
        <button class="btn ${last ? '' : 'main'}" data-act="create">${t('create')}</button>
        ${canHostLan ? `<button class="btn" data-act="createLan">${t('createLan')}</button>` : ''}
        <form class="join" data-form="join">
          <input name="code" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${t('codePh')}" aria-label="${t('codeLabel')}">
          <button class="btn">${t('join')}</button>
        </form>` : `
        ${canHostLan ? `<button class="btn main" data-act="createLan">${t('createLan')}</button>` : `<p class="note">${t('noUrl')}</p>`}`}
      <button class="btn ${online ? 'ghost' : 'main'}" data-act="solo">${solo && solo.phase !== 'lobby' ? t('soloResume') : t('solo')}</button>
      <button class="btn ghost" data-act="rules">${t('howto')}</button>
      ${nativeApp ? `<button class="btn ghost" data-act="settings">${t('settings')}${updateState.version ? ` · v${updateState.version}` : ''}</button>` : ''}
    </div>
    <p class="album">${count ? t('album', { n: count, of: LEVELS.length }) : t('albumEmpty')}</p>`;
}

// ── 방 입장 / 퇴장 / 솔로 ────────────────────────────────────
async function enter(code, forceSeat, lanOpts = null) {
  if (!CODE_RE.test(code)) { toast(t('badCode')); return; }
  app.className = 'wait'; app.innerHTML = `<p>${t('connecting', { code })}</p><button class="btn ghost" data-act="leave">${t('cancel')}</button>`;
  let first = true;
  const transport = lanOpts?.host ? lanHost : lanOpts?.client ? lanClient : net;
  const token = { code, solo: false, conn: null, lanUrl: lanOpts?.url || '', lan: !!lanOpts };
  room = token;
  const alive = () => room === token;
  try {
    const conn = await transport.open(code, me, {
      state: (s) => {
        if (!alive()) return;
        if (!s || s.v !== 2) { if (first) { toast(t('noRoom')); leave(); } return; }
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
  if (!room.lan) {
    store.set('room', room.code);
    const u = new URL(location.href); u.searchParams.set('room', room.code); history.replaceState(null, '', u);
  }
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
  clearTimeout(botTimer); clearTimeout(rollTimer); clearDrag();
  room?.conn?.close();
  room = null; S = null; seat = null; presence = null; sel = null; picking = null; pickingForesight = false; rollingMask = null;
  connected = true; busy = false; resultShown = '';
  lock?.release?.(); lock = null;
  const u = new URL(location.href); u.searchParams.delete('room'); history.replaceState(null, '', u);
  closeSheet(); home();
}

function startSolo() {
  room = { code: 'SOLO', solo: true };
  const saved = store.get('solo');
  let s = saved && saved.v === 2 ? saved : newRoom(me, Date.now());
  if (!s.seats.cop) s = apply(s, { t: 'sit', seat: 'cop', pid: 'bot' });
  presence = null; connected = true;
  keepAwake();
  onState(s);
}

function botStep() {
  clearTimeout(botTimer);
  if (!room?.solo || !S) return;
  const b = other(seat);
  if (S.phase === 'brief' && !S.ready[b]) {
    botTimer = setTimeout(() => send({ t: 'ready', seat: b, round: S.round }), 300);
  } else if (S.phase === 'reroll' && !S.rerollDone[b]) {
    botTimer = setTimeout(() => {
      const dice = hand(b).map((v, i) => ({ v, die: i })).filter((d) => !S.used[b].includes(d.die));
      const idx = botRerollIndices(S, b, dice);
      reroll(b, idx);
      send({ t: 'rerollDone', seat: b, count: idx.length });
    }, 500);
  } else if (S.phase === 'play' && S.turn === b) {
    const delay = rollingMask ? 1300 : 850;
    botTimer = setTimeout(() => {
      const dice = hand(b).map((v, i) => ({ v, die: i })).filter((d) => !S.used[b].includes(d.die));
      if (S.foresightReady && S.used.cap.length + S.used.cop.length === 0) {
        const fi = botForesightDie(S, b, dice);
        if (fi >= 0) {
          reroll(b, [fi]);
          send({ t: 'foresight', seat: b });
          return;
        }
      }
      if (S.rerolls >= 1 && botShouldReroll(S, b, dice)) {
        send({ t: 'rerollStart', seat: b });
        return;
      }
      const m = botMove(S, b, dice);
      if (m) send(m);
    }, delay);
  }
}

// ── 상태 수신 ────────────────────────────────────────────────
function onState(s) {
  const prev = S;
  S = s;
  seat = ['cap', 'cop'].find((k) => s.seats[k] === me) || null;
  if (!seat) { if (room.conn || room.solo) fullRoom(); return; }
  clearDrag();
  // 전략 회의 -> 주사위 굴리기 완료 진입 시 3D 주사위 굴림 효과 발동
  if (prev && prev.phase === 'brief' && s.phase === 'play') {
    hand(); // 새 주사위 생성
    triggerRollAnim([0, 1, 2, 3]);
  }
  if (!prev || prev.turn !== s.turn || prev.phase !== s.phase || prev.round !== s.round) {
    if (s.phase === 'play' && s.turn === seat && navigator.vibrate) navigator.vibrate(25);
    pickingForesight = false;
    if (s.phase === 'reroll') {
      picking = s.rerollDone[seat] ? null : new Set();
      sel = null;
    } else {
      picking = null;
      if (s.phase !== 'play' || (prev && prev.round !== s.round)) sel = null;
    }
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
    setTimeout(() => { if (S?.phase === 'result' && S.game === g) showResult(); }, 1050);
  }
  botStep();
}

function paint() {
  if (seat) delete app.dataset.full;
  if (!S || !seat || !room) return;
  if (S.phase === 'lobby') lobby(); else game();
}

// ── 대기실 ───────────────────────────────────────────────────
const inviteUrl = () => {
  if (room?.lanUrl) return `${room.lanUrl}/?net=lan&room=${room.code}`;
  if (room?.lan) {
    const u = new URL(location.href);
    u.search = ''; u.hash = '';
    u.searchParams.set('net', 'lan');
    u.searchParams.set('room', room.code);
    return u.href;
  }
  const base = nativeApp ? PUBLIC_URL : location.href;
  const u = new URL(base);
  u.search = ''; u.hash = '';
  u.searchParams.set('room', room.code);
  return u.href;
};
function lobby() {
  const mate = S.seats[other(seat)];
  const best = store.get('stars', {});
  const lv = levelById(S.level);
  const ab = S.ability || 'none';
  app.className = 'lobby';
  let qr = '';
  if (!room.solo && !mate) {
    const q = window.qrcode(0, 'M'); q.addData(inviteUrl()); q.make();
    qr = `<div class="qr">${q.createSvgTag({ cellSize: 4, margin: 8, scalable: true })}</div>`;
  }
  app.innerHTML = `
    <header class="bar"><button class="link" data-act="leave">← ${t('leave')}</button><select id="langsel" aria-label="${t('language')}">${LANGS.map(([id, name]) => `<option value="${id}" ${id === getLang() ? 'selected' : ''}>${name}</option>`).join('')}</select>${nativeApp ? `<button class="link" data-act="settings">${t('settings')}</button>` : `<button class="link" data-act="rules">${t('howto')}</button>`}</header>
    ${room.solo ? `<h2>${t('solo')}</h2><p class="dim">${t('soloDesc')}</p>` : `
    <section class="invite ${mate ? 'small' : ''}">
      <div>
        ${room.lan ? `<span class="lan-pill">${t('lanBadge')}</span>` : `<span class="dim">${t('roomCode')}</span>`}
        <strong class="code">${room.code}</strong>
        ${room.lanUrl && !mate ? `<span class="lan-addr">${t('lanAddr', { addr: room.lanUrl.replace('http://', '') })}</span>` : ''}
        ${mate ? '' : `<button class="btn" data-act="share">${t('invite')}</button>`}
      </div>${qr}
    </section>`}
    <section class="seats">
      ${['cap', 'cop'].map((k) => {
        const on = S.seats[k];
        const who = t(!on ? 'waiting' : on === me ? 'me' : room.solo ? 'botMate' : presence && !presence[on] ? 'lostMate' : 'mate');
        return `<div class="seat ${k} ${on ? '' : 'empty'}"><b>${seatName(k)}</b><span>${who}</span></div>`;
      }).join(`<button class="swap" data-act="swap" aria-label="${t('swap')}" ${mate ? '' : 'disabled'}>⇄</button>`)}
    </section>
    <h3>${t('dest')}</h3>
    <div class="acards">${LEVELS.map((l) => `<button data-act="level" data-id="${l.id}" aria-pressed="${l.id === S.level}">${airportCard(l, best[l.id])}</button>`).join('')}</div>
    <p class="lvsub"><b>${lv.code} ${levelName(lv.id)}</b> · ${levelSub(lv.id)}<br><span class="dim">${t('lvInfo', { lv })}</span></p>
    <div class="ab-row">
      <h3>${t('abilityTitle')}</h3>
      <div class="ab-chips">${ABILITIES.map((id) => `<button data-act="ability" data-id="${id}" aria-pressed="${id === ab}">${abilityName(id)}</button>`).join('')}</div>
      <p class="ab-desc">${abilitySub(ab)}</p>
    </div>
    <button class="btn main wide" data-act="start" ${mate ? '' : 'disabled'}>${t(mate ? 'start' : 'startWait')}</button>`;
}

// ── 계기판 슬롯 렌더링 ───────────────────────────────────────
function renderSlot({ key, owner, val, dieSeat, content, done = false, locked = false, must = false }) {
  const play = S.phase === 'play';
  const myTurn = play && S.turn === seat;
  const activeV = drag ? drag.v : sel?.v;
  const can = myTurn && activeV && !whyNot(S, seat, key, activeV);
  const isLast = !!(val && S.last && S.last.slot === key && (owner === 'both' || S.last.seat === owner));
  const lastSeat = isLast ? S.last.seat : '';
  const cls = [
    'slot', owner,
    done ? 'done' : '',
    locked ? 'locked' : '',
    can ? 'can' : '',
    must ? 'must' : '',
    isLast ? `last-placed neon-${lastSeat}` : '',
  ].filter(Boolean).join(' ');
  const inner = val ? die(val, dieSeat || owner) : content;
  return `<button class="${cls}" data-act="slot" data-slot="${key}" data-owner="${owner}" aria-label="${slotName(key)} ${val || (done ? t('done') : locked ? t('locked') : t('empty'))}">${inner}</button>`;
}

// ── 게임 화면 ────────────────────────────────────────────────
function game() {
  const lv = levelById(S.level);
  const play = S.phase === 'play';
  const mine = play && S.turn === seat;
  const mate = other(seat);
  const over = S.phase === 'result';
  const isReroll = S.phase === 'reroll';

  const radioHighlight = play && mine && sel ? sel.v : 0;

  let pillCls = 'turn-pill';
  let pillTxt = '';
  if (S.phase === 'brief') { pillCls += ' talk'; pillTxt = t('talk'); }
  else if (isReroll) { pillCls += ' reroll'; pillTxt = t('rerollPhase'); }
  else if (play) { pillCls += ` ${S.turn}`; pillTxt = S.turn === seat ? t('myTurnPill') : t('mateTurnPill', { seat: S.turn }); }

  const lastBy = S.last && S.ev.length && !['evRerollStart', 'evRerollPick', 'evGainReroll', 'evForesight'].includes(S.ev[0]?.k)
    ? `<b class="${S.last.seat}">${seatName(S.last.seat)} ${slotName(S.last.slot)} ${S.last.v}</b> · ` : '';
  const tickerHtml = !connected ? `<span class="bad">${t('offline')}</span>`
    : !room.solo && presence && !presence[S.seats[mate]] ? `<span class="warn">${t('mateOffline')}</span>`
      : S.ev.length ? `${lastBy}${S.ev.map((e) => `<span class="${e.tone}">${msg(e)}</span>`).join(' · ')}`
        : `${lv.code} ${levelName(lv.id)} · ${t('tilt', { tilt: S.tilt })}${windOf(S) ? ` · ${t('windBadge', { w: windOf(S) })}` : ''}`;

  const fuelHtml = hasFuel(S) ? `<div class="fuel-strip">
    <span class="fuel-lbl"><b>⛽ ${t('fuelLabel')}</b></span>
    <div class="fuel-meter">
      <div class="fuel-lbl"><span>${S.fuel}/${lv.fuel}</span><span>${t('fuelBurnHint', { v: S.slots.fuel.v })}</span></div>
      <div class="fuel-bar"><div class="fuel-fill" style="width:${Math.max(0, Math.min(100, (S.fuel / lv.fuel) * 100))}%"></div></div>
    </div>
    ${renderSlot({ key: 'fuel', owner: 'both', val: S.slots.fuel.v, dieSeat: S.slots.fuel.seat, content: `${icon.fuel}<span class="slot-lbl">-6</span>` })}
  </div>` : '';

  const nFlap = nextFlapIdx(S);
  const nBrk = nextBrakeIdx(S);
  const mustAxisCap = play && seat === 'cap' && missing(S, 'cap').includes('axis');
  const mustAxisCop = play && seat === 'cop' && missing(S, 'cop').includes('axis');
  const mustEngCap = play && seat === 'cap' && missing(S, 'cap').includes('eng');
  const mustEngCop = play && seat === 'cop' && missing(S, 'cop').includes('eng');
  const canRerollNow = play && S.rerolls > 0 && leftCount(S, 'cap') + leftCount(S, 'cop') > 0;

  app.className = 'game';
  app.innerHTML = `
    <header class="top-strip-bar">
      <button class="link" data-act="menu" aria-label="${t('menu')}">☰</button>
      <span class="hdr-title"><b>${lv.code}</b> <span class="hdr-eng">${lv.engName}</span> · ${t('roundOf', { r: S.round, of: ROUNDS, alt: altitude(S) })}</span>
      ${pillTxt ? `<span class="${pillCls}">${pillTxt}</span>` : ''}
    </header>
    <div id="ticker" aria-live="polite">${tickerHtml}</div>
    <section class="board-stage">
      <div class="cockpit-head">
        <div class="cockpit-ear left">
          <button class="reroll-well ${S.rerolls ? '' : 'empty'} ${canRerollNow ? 'can' : ''}" data-act="rerollStart" aria-label="${t('aReroll')}">
            ${icon.reroll}${S.rerolls ? `<span class="rr-badge">${S.rerolls}</span>` : ''}
          </button>
        </div>
        ${approachStripFull(S, radioHighlight)}
        <div class="cockpit-bridge"></div>
        ${altitudeStripFull(S)}
        <div class="cockpit-ear right">
          ${renderSlot({ key: 'radCop0', owner: 'cop', val: S.slots.radCop0, content: icon.radio })}
        </div>
      </div>
      <div class="cockpit">
        ${fuelHtml}
        <div class="cockpit-body">
          <div class="side-rail-col">
            ${renderSlot({ key: 'radCap', owner: 'cap', val: S.slots.radCap, content: icon.radio })}
            <div class="rail">
              ${icon.planeGear}
              ${GEAR.map((g, i) => `<div class="rail-item">
                ${renderSlot({ key: g.key, owner: 'cap', val: S.slots.gear[i], done: S.gearOn[i], content: `<span class="slot-lbl">${g.label}</span>` })}
                ${toggleSwitch(S.gearOn[i])}
              </div>`).join('')}
            </div>
          </div>

          <div class="center-col">
            <div class="dial-arc-stage">
              <div class="axis-float left">${renderSlot({ key: 'axis', owner: 'cap', val: S.slots.axis.cap, content: icon.axis, must: mustAxisCap })}</div>
              <div class="axis-float right">${renderSlot({ key: 'axis', owner: 'cop', val: S.slots.axis.cop, content: icon.axis, must: mustAxisCop })}</div>
              ${horizonSpeedDial(S)}
              <span class="axis-readout">${t('tilt', { tilt: S.tilt })}${windOf(S) ? ` · ${t('windBadge', { w: windOf(S) })}` : ''}</span>
            </div>
            <div class="eng-row">
              ${renderSlot({ key: 'eng', owner: 'cap', val: S.slots.eng.cap, content: icon.engine, must: mustEngCap })}
              <div class="eng-plus"><span>+</span>${icon.planeLand}</div>
              ${renderSlot({ key: 'eng', owner: 'cop', val: S.slots.eng.cop, content: icon.engine, must: mustEngCop })}
            </div>
            ${brakeArc(S)}
            <div class="brakes-row">
              ${BRAKES.map((b, i) => `<div class="brk-item">
                ${renderSlot({
                  key: b.key, owner: 'cap', val: S.slots.brakes[i],
                  done: S.brakesOn[i], locked: !S.brakesOn[i] && i !== nBrk,
                  content: `<span class="slot-lbl">${b.label}</span>`,
                })}
                ${toggleSwitch(S.brakesOn[i])}
              </div>`).join('<span class="brk-arrow">▶</span>')}
            </div>
          </div>

          <div class="side-rail-col">
            ${renderSlot({ key: 'radCop1', owner: 'cop', val: S.slots.radCop1, content: icon.radio })}
            <div class="rail">
              ${icon.planeFlap}
              ${FLAPS.map((f, i) => `<div class="rail-item">
                ${renderSlot({
                  key: f.key, owner: 'cop', val: S.slots.flaps[i],
                  done: S.flapsOn[i], locked: !S.flapsOn[i] && i !== nFlap,
                  content: `<span class="slot-lbl">${f.label}</span>`,
                })}
                ${toggleSwitch(S.flapsOn[i])}
              </div>`).join('<span class="rail-arrow">▼</span>')}
            </div>
          </div>
        </div>

        <div class="coffee-panel">
          ${coffeePlateBg}
          <div class="cup-bank" aria-label="${slotName('cup0')} ${S.coffee}/${MAX_COFFEE}">
            ${Array.from({ length: MAX_COFFEE }, (_, i) => coffeeCupWell(i < S.coffee)).join('')}
          </div>
          <div class="cup-slots">
            ${COFFEE_SLOTS.map((k) => renderSlot({
              key: k, owner: 'both', val: S.slots[k].v, dieSeat: S.slots[k].seat, content: icon.coffeeSlot,
            })).join('')}
          </div>
        </div>
      </div>
    </section>
    <section class="tray ${seat}" id="tray">${trayHtml(mine, play, over, isReroll)}</section>`;
}

function trayHtml(mine, play, over, isReroll) {
  const outcome = S.result && (S.result.win ? t('won', { name: levelName(S.level) }) : t(S.result.why));
  if (over) {
    return `<p class="hint">${outcome}</p><button class="btn main wide" data-act="result">${t('result')}</button>`;
  }
  if (S.phase === 'brief') {
    return `<button class="btn ${seat === 'cop' ? 'cop-main' : 'main'} wide" data-act="ready" ${S.ready[seat] || busy ? 'disabled' : ''}>${t(S.ready[seat] ? 'readyWait' : S.ready[other(seat)] ? 'readyMate' : 'ready')}</button>`;
  }

  const dice = hand();
  if (isReroll) {
    const done = S.rerollDone[seat];
    return `<p class="hint mine" id="tray-hint"><span>${done ? t('rerollWait') : t('rerollPrompt')}</span></p>
      <div class="hand-row"><div class="hand">${dice.map((v, i) => {
        const used = S.used[seat].includes(i);
        const on = !done && picking?.has(i);
        return `<button class="pick ${on ? 'on' : ''}" data-act="pickReroll" data-i="${i}" ${used || done ? 'disabled' : ''} aria-pressed="${!!on}">${used ? '' : die(v, seat)}</button>`;
      }).join('')}</div></div>
      <div class="tools">
        <button class="btn ${seat === 'cop' ? 'cop-main' : 'main'} wide" data-act="confirmReroll" ${done || busy ? 'disabled' : ''}>${t('rerollConfirm', { n: picking?.size || 0 })}</button>
      </div>`;
  }

  const canV = (v) => sel && v >= 1 && v <= 6 && coffeeCost(dice[sel.i], v, sel.flip) <= S.coffee;
  const canAdapt = sel && S.ability === 'adaptation' && !S.adaptUsed[seat];
  const canForesight = mine && S.foresightReady && S.used.cap.length + S.used.cop.length === 0;
  const canReroll = S.rerolls > 0 && leftCount(S, 'cap') + leftCount(S, 'cop') > 0;

  if (pickingForesight) {
    return `<div class="tray-single">
      <div class="hand">${dice.map((v, i) => {
        const used = S.used[seat].includes(i);
        return `<button class="pick" data-act="doForesight" data-i="${i}" ${used ? 'disabled' : ''}>${used ? '' : die(v, seat)}</button>`;
      }).join('')}</div>
      <button class="btn sq-side" data-act="cancelForesight">${t('cancel')}</button>
    </div>`;
  }

  return `<div class="tray-single">
    <div class="tray-left">
      <button class="btn sq-pm" data-act="adj" data-d="-1" aria-label="${t('aDown')}" ${sel && canV(sel.v - 1) ? '' : 'disabled'}>−1</button>
      <button class="btn sq-pm" data-act="adj" data-d="1" aria-label="${t('aUp')}" ${sel && canV(sel.v + 1) ? '' : 'disabled'}>+1</button>
    </div>
    <div class="hand">${dice.map((v, i) => {
      const used = S.used[seat].includes(i);
      const on = sel?.i === i;
      const showVal = on ? sel.v : v;
      const isRolling = !used && rollingMask?.has(i);
      const inner = used ? '' : isRolling ? rollingDie3D(showVal, seat, i) : die(showVal, seat);
      return `<button class="pick ${on ? 'on' : ''}" data-act="die" data-i="${i}" ${used ? 'disabled' : ''} aria-pressed="${on}">${inner}</button>`;
    }).join('')}</div>
    <div class="tray-right">
      ${canAdapt ? `<button class="btn sq-side ${sel.flip ? 'active' : ''}" data-act="adaptFlip" aria-label="${t('aAdapt')}">${t('adaptBtn')}</button>` : ''}
      ${canForesight ? `<button class="btn sq-side" data-act="startForesight" aria-label="${t('aForesight')}">${t('foresightBtn')}</button>` : ''}
      <button class="btn sq-side" data-act="rerollStart" aria-label="${t('aReroll')}" ${canReroll ? '' : 'disabled'}>🎲${S.rerolls}</button>
    </div>
  </div>`;
}

// ── 드래그 앤 드롭 (손으로 주사위 끌어다 놓으면 즉시 배치) ──
function clearDrag() {
  if (!drag) return;
  drag.ghost?.remove();
  drag.hoverEl?.classList.remove('drop-hover');
  drag.srcEl?.classList.remove('dragging');
  drag = null;
}

function slotAt(x, y) {
  const els = document.elementsFromPoint(x, y);
  for (const el of els) {
    const slot = el.closest?.('.slot[data-slot]');
    if (slot) return slot;
  }
  return null;
}

function updateDragHover(x, y) {
  if (!drag) return;
  const el = slotAt(x, y);
  if (el !== drag.hoverEl) {
    drag.hoverEl?.classList.remove('drop-hover');
    drag.hoverEl = null;
    const tickerEl = $('#ticker');
    if (el) {
      const key = el.dataset.slot;
      const owner = el.dataset.owner;
      const ok = (owner === 'both' || owner === seat) && !whyNot(S, seat, key, drag.v);
      if (ok) {
        drag.hoverEl = el;
        el.classList.add('drop-hover');
        if (tickerEl) tickerEl.innerHTML = `<b>${slotName(key)}</b> · ${msg(preview(S, seat, key, drag.v))}`;
      }
    }
  }
}

document.addEventListener('pointerdown', (e) => {
  if (e.button && e.button !== 0) return;
  const btn = e.target.closest('.pick[data-act="die"]');
  if (!btn || btn.disabled || !S || S.phase !== 'play' || S.turn !== seat || busy || rollingMask) return;
  const i = Number(btn.dataset.i);
  const base = hand()[i];
  const v = sel?.i === i ? sel.v : base;
  const flip = sel?.i === i ? !!sel.flip : false;
  drag = {
    pid: e.pointerId, i, v, from: base, flip,
    startX: e.clientX, startY: e.clientY,
    moved: false, isTouch: e.pointerType === 'touch',
    srcEl: btn, ghost: null, hoverEl: null,
  };
});

document.addEventListener('pointermove', (e) => {
  if (!drag || e.pointerId !== drag.pid) return;
  const dx = e.clientX - drag.startX;
  const dy = e.clientY - drag.startY;
  if (!drag.moved) {
    if (Math.hypot(dx, dy) < 6) return;
    drag.moved = true;
    // 선택 상태 동기화 및 배치 가능한 칸 즉시 하이라이트
    sel = { i: drag.i, v: drag.v, flip: drag.flip };
    document.querySelectorAll('.slot[data-slot]').forEach((el) => {
      const ok = (el.dataset.owner === 'both' || el.dataset.owner === seat) && !whyNot(S, seat, el.dataset.slot, drag.v);
      el.classList.toggle('can', ok);
    });
    drag.srcEl.classList.add('dragging');
    const g = document.createElement('div');
    g.className = 'drag-ghost';
    g.innerHTML = die(drag.v, seat);
    document.body.append(g);
    drag.ghost = g;
  }
  e.preventDefault();
  const yOff = drag.isTouch ? -26 : 0;
  const gx = e.clientX;
  const gy = e.clientY + yOff;
  drag.ghost.style.left = `${gx}px`;
  drag.ghost.style.top = `${gy}px`;
  updateDragHover(gx, gy);
}, { passive: false });

document.addEventListener('pointerup', async (e) => {
  if (!drag || e.pointerId !== drag.pid) return;
  const d = drag;
  if (!d.moved) {
    clearDrag();
    return; // 일반 클릭 이벤트로 선택 토글 처리
  }
  const yOff = d.isTouch ? -26 : 0;
  const dropEl = slotAt(e.clientX, e.clientY + yOff);
  clearDrag();
  // 클릭 중복 발동 억제용 플래그
  suppressNextClick = true;
  setTimeout(() => { suppressNextClick = false; }, 120);

  if (!dropEl) { paint(); return; }
  const key = dropEl.dataset.slot;
  const owner = dropEl.dataset.owner;
  if (owner !== 'both' && owner !== seat) {
    toast(DICT[getLang()].help[key]); paint(); return;
  }
  const why = whyNot(S, seat, key, d.v);
  if (why) { toast(msg(why)); paint(); return; }
  sel = null;
  await send({ t: 'place', seat, slot: key, v: d.v, from: d.from, die: d.i, flip: d.flip });
});

document.addEventListener('pointercancel', (e) => {
  if (drag && e.pointerId === drag.pid) { clearDrag(); paint(); }
});

let suppressNextClick = false;

// ── 결과 / 도움말 / 메뉴 ─────────────────────────────────────
function showResult() {
  const r = S.result;
  const lv = levelById(S.level);
  openSheet(`
    ${r.win ? `<div class="won">${airportCard(lv, r.stars, 'big')}</div>` : ''}
    <h2>${r.win ? t('won', { name: levelName(lv.id) }) : t('lost')}</h2>
    <p class="${r.win ? 'dim' : 'bad'}">${r.win ? t('starsLine', { brakes: brakeCount(S) === 3 || S.coffee >= 1, spare: S.rerolls >= 1 || (brakeCount(S) === 3 && S.coffee >= 1) }) : t(r.why)}</p>
    <ul class="check">${checklist(S).map((c) => `<li class="${c.ok ? 'ok' : 'no'}"><span>${c.ok ? '✓' : '✕'} ${DICT[getLang()].check[c.key]}</span><b>${c.key === 'axis' ? t('tilt', { tilt: c.tilt }) : c.now || ''}</b></li>`).join('')}</ul>
    <button class="btn main wide" data-act="start">${t('again')}</button>
    <button class="btn wide" data-act="lobby">${t('otherDest')}</button>
    <button class="btn ghost wide" data-act="close">${t('view')}</button>`, 'mid');
}

function rules() {
  openSheet(`<h2>${t('howto')}</h2>${t('rules')}
    <button class="btn main wide" data-act="close">${t('close')}</button>`, 'full');
}

function updateCardInner() {
  if (!nativeApp) return '';
  const st = updateState;
  const statusTxt = st.message || (st.ready ? t('updateReady', { v: st.ready }) : t('updateHint'));
  const btnTxt = st.busy ? t('updateBusy') : st.ready ? t('updateInstall', { v: st.ready }) : t('updateCheck');
  const act = st.ready ? 'installUpdate' : 'checkUpdate';
  return `<div class="upd-hdr"><b>${t('appUpdate')}</b><span>v${st.version}</span></div>
    <p class="upd-msg">${statusTxt}</p>
    <button class="btn ${st.ready ? 'main' : ''} wide" data-act="${act}" ${st.busy ? 'disabled' : ''}>${btnTxt}</button>`;
}

function settingsSheet() {
  if (nativeApp?.getUpdateState) syncUpdateState(nativeApp.getUpdateState());
  openSheet(`<h2>${t('settings')}</h2>${langBar()}
    ${nativeApp ? `<div class="upd-box" id="upd-box">${updateCardInner()}</div>` : ''}
    <button class="btn wide" data-act="rules">${t('howto')}</button>
    <button class="btn ghost wide" data-act="close">${t('close')}</button>`, 'mid');
}

function menu() {
  if (nativeApp?.getUpdateState) syncUpdateState(nativeApp.getUpdateState());
  openSheet(`<h2>${room.solo ? t('solo') : t('roomTitle', { code: room.code })}</h2>${langBar()}
    ${nativeApp ? `<div class="upd-box" id="upd-box">${updateCardInner()}</div>` : ''}
    <button class="btn wide" data-act="rules">${t('howto')}</button>
    <button class="btn wide" data-act="lobby">${t('endFlight')}</button>
    <button class="btn wide" data-act="leave">${t('leave')}</button>
    <button class="btn ghost wide" data-act="close">${t('resume')}</button>`, 'mid');
}

// ── 입력 처리 ────────────────────────────────────────────────
const acts = {
  async create() {
    if (busy) return;
    busy = true;
    app.className = 'wait'; app.innerHTML = `<p>${t('creating')}</p>`;
    try { const code = await net.create(me); busy = false; await enter(code); } catch (e) {
      console.error(e); busy = false; toast(t('createFail')); home();
    }
  },
  async createLan() {
    if (busy || !canHostLan) return;
    busy = true;
    app.className = 'wait'; app.innerHTML = `<p>${t('creating')}</p>`;
    try {
      const info = await lanHost.create(me);
      busy = false;
      await enter(info.code, false, { host: true, url: info.url });
    } catch (e) {
      console.error(e); busy = false;
      toast(e?.message === 'no_wifi' ? t('lanNoWifi') : t('lanFail'));
      home();
    }
  },
  rejoin: () => enter(store.get('room')),
  solo: startSolo,
  rules,
  settings: settingsSheet,
  checkUpdate() { nativeApp?.checkUpdate?.(); },
  installUpdate() { nativeApp?.installUpdate?.(); },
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
  ability: (b) => { if (b.dataset.id !== S.ability) send({ t: 'ability', id: b.dataset.id }); },
  start: () => send({ t: 'start' }),
  lobby: () => { closeSheet(); send({ t: 'lobby' }); },
  async share() {
    const url = inviteUrl();
    const data = { title: t('title'), text: t('shareText', { code: room.code }), url };
    try {
      if (nativeApp?.shareInvite) { nativeApp.shareInvite(data.title, data.text, data.url); return; }
      if (navigator.share) await navigator.share(data);
      else { await navigator.clipboard.writeText(url); toast(t('copied')); }
    } catch (e) { if (e.name !== 'AbortError') toast(t('tellCode', { code: room.code })); }
  },
  ready: () => send({ t: 'ready', seat, round: S.round }),
  die(b) {
    const i = Number(b.dataset.i);
    sel = sel?.i === i ? null : { i, v: hand()[i], flip: false };
    paint();
  },
  adj(b) {
    sel.v += Number(b.dataset.d);
    paint();
  },
  adaptFlip() {
    if (!sel) return;
    sel.flip = !sel.flip;
    sel.v = sel.flip ? 7 - hand()[sel.i] : hand()[sel.i];
    paint();
  },
  async slot(b) {
    const key = b.dataset.slot;
    const owner = b.dataset.owner;
    if (S.phase !== 'play' || !sel || S.turn !== seat || (owner !== 'both' && owner !== seat)) {
      toast(DICT[getLang()].help[key]); return;
    }
    const why = whyNot(S, seat, key, sel.v);
    if (why) { toast(msg(why)); return; }
    // 선택 상태에서 칸을 눌러도 묻지 않고 즉시 배치
    const a = { t: 'place', seat, slot: key, v: sel.v, from: hand()[sel.i], die: sel.i, flip: !!sel.flip };
    sel = null;
    await send(a);
  },
  rerollStart() {
    if (S.phase !== 'play' || S.rerolls < 1) { toast(DICT[getLang()].help.reroll); return; }
    send({ t: 'rerollStart', seat });
  },
  pickReroll(b) {
    if (!picking) return;
    const i = Number(b.dataset.i);
    if (picking.has(i)) picking.delete(i); else picking.add(i);
    paint();
  },
  async confirmReroll() {
    const idx = [...(picking || [])];
    reroll(seat, idx);
    if (idx.length) triggerRollAnim(idx);
    picking = null;
    await send({ t: 'rerollDone', seat, count: idx.length });
  },
  startForesight() { pickingForesight = true; sel = null; paint(); },
  cancelForesight() { pickingForesight = false; paint(); },
  async doForesight(b) {
    const i = Number(b.dataset.i);
    pickingForesight = false;
    if (await send({ t: 'foresight', seat })) {
      reroll(seat, [i]);
      triggerRollAnim([i]);
      paint();
    }
  },
};

document.addEventListener('click', (e) => {
  if (suppressNextClick) return;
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
if (invited && isLanClient) enter(invited, false, { client: true });
else if (invited && online) enter(invited);
