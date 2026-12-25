// 게임 규칙 엔진. 화면·네트워크와 무관한 순수 함수만 둔다.
// 주사위 눈은 각자 폰에만 있고, 여기에는 "놓은" 주사위만 들어온다.
// 문장은 만들지 않는다. { k: 문구 키, p: 값 } 만 돌려주고, 각 폰이 자기 언어로 바꾼다 (i18n.js).
import { ROUNDS, levelById } from './levels.js';

export { ROUNDS };
export const DICE = 4;
export const MAX_COFFEE = 3;
export const MAX_HITS = 3;
export const TILT_LIMIT = 3;
export const LAND_TILT = 1;
export const SEATS = ['cap', 'cop'];
export const other = (seat) => (seat === 'cap' ? 'cop' : 'cap');

// 라운드마다 비워지는 칸 / 한 번 놓으면 착륙까지 남는 칸
export const ROUND_SLOTS = ['yoke', 'thr', 'beam', 'cup', 'pedal'];
export const MANDATORY = ['yoke', 'thr'];
export const GEAR = [
  { key: 'gear0', need: { k: 'needOdd' }, ok: (v) => v % 2 === 1 },
  { key: 'gear1', need: { k: 'needMin', p: { n: 4 } }, ok: (v) => v >= 4 },
  { key: 'gear2', need: { k: 'needEven' }, ok: (v) => v % 2 === 0 },
];

const clone = (o) => JSON.parse(JSON.stringify(o));
const emptySlots = () => Object.fromEntries(ROUND_SLOTS.map((k) => [k, { cap: 0, cop: 0 }]));

export function newRoom(pid, now = 0) {
  return {
    v: 1, at: now, rev: 0, phase: 'lobby', level: 'solseom', game: 0,
    seats: { cap: pid, cop: '' },
  };
}

export function startGame(state) {
  const lv = levelById(state.level);
  return {
    v: 1, at: state.at, rev: state.rev, level: state.level, seats: state.seats,
    game: state.game + 1,
    phase: 'brief', round: 1, turn: 'cap',
    ready: { cap: false, cop: false },
    used: { cap: [], cop: [] },
    slots: emptySlots(),
    gear: [0, 0, 0], flaps: [], pedal: { cap: 0, cop: 0 },
    tilt: 0, pos: 0, hits: 0, trail: [0],
    clouds: lv.clouds.map(([c, hp]) => ({ c, hp })),
    coffee: lv.coffee, feathers: lv.feathers,
    speed: 0, ev: [], evn: 0, result: null,
  };
}

// ── 조회용 도우미 ─────────────────────────────────────────────
export const altitude = (s) => ROUNDS + 1 - s.round;
export const altitudeAt = (round) => ROUNDS + 1 - round;
export const starter = (round) => (round % 2 === 1 ? 'cap' : 'cop');
export const deployed = (s) => s.gear.filter(Boolean).length + s.flaps.length;
export const drag = (s) => Math.floor(deployed(s) / 2);
export const brake = (s) => Math.min(s.pedal.cap, s.pedal.cop);
export const windOf = (s, round = s.round) => levelById(s.level).wind[round - 1] || 0;
export const nextCloud = (s) => s.clouds.find((c) => c.hp > 0 && c.c > s.pos) || null;
export const leftCount = (s, seat) => DICE - s.used[seat].length;
export const cellsFor = (speed) => (speed <= 4 ? 1 : speed <= 7 ? 2 : 3);
export const runway = (s) => {
  const lv = levelById(s.level);
  return { from: lv.dist - lv.window + 1, to: lv.dist };
};

// 커피 비용: ±1마다 1잔, 뒤집기(7에서 뺀 눈)는 2잔. 더 싼 쪽으로 계산한다.
export function coffeeCost(from, v) {
  return Math.min(Math.abs(v - from), 2 + Math.abs(v - (7 - from)));
}

export function missing(s, seat) {
  return MANDATORY.filter((k) => !s.slots[k][seat]);
}

// 놓을 수 없으면 이유({ k, p }), 놓을 수 있으면 null
export function whyNot(s, seat, slot, v) {
  if (s.phase !== 'play') return { k: 'whyPhase' };
  const need = missing(s, seat);
  const after = leftCount(s, seat) - 1;
  if (!MANDATORY.includes(slot) && after < need.length) {
    return { k: 'whyMust', p: { slots: need } };
  }
  if (ROUND_SLOTS.includes(slot)) {
    return s.slots[slot][seat] ? { k: 'whyUsed' } : null;
  }
  if (slot === 'flap') {
    if (seat !== 'cop') return { k: 'whyFlapSeat' };
    if (s.flaps.length >= 3) return { k: 'whyFlapDone' };
    const prev = s.flaps.length ? s.flaps[s.flaps.length - 1] : 1;
    return v >= prev ? null : { k: 'whyNeed', p: { need: { k: 'needMin', p: { n: prev } } } };
  }
  const gi = GEAR.findIndex((g) => g.key === slot);
  if (gi >= 0) {
    if (seat !== 'cap') return { k: 'whyGearSeat' };
    if (s.gear[gi]) return { k: 'whyGearDone' };
    return GEAR[gi].ok(v) ? null : { k: 'whyNeed', p: { need: GEAR[gi].need } };
  }
  return { k: 'whyPhase' };
}

export function slotsFor(seat) {
  return [...ROUND_SLOTS, ...(seat === 'cap' ? GEAR.map((g) => g.key) : ['flap'])];
}

// ── 착륙 판정 ────────────────────────────────────────────────
export function checklist(s) {
  const rw = runway(s);
  return [
    { key: 'pos', ok: s.pos >= rw.from && s.pos <= rw.to },
    { key: 'gear', ok: s.gear.every(Boolean), now: `${s.gear.filter(Boolean).length}/3` },
    { key: 'flap', ok: s.flaps.length === 3, now: `${s.flaps.length}/3` },
    { key: 'tilt', ok: Math.abs(s.tilt) <= LAND_TILT, tilt: s.tilt },
    { key: 'speed', ok: s.round === ROUNDS && s.speed <= brake(s), now: `${s.speed} / ${brake(s)}` },
  ];
}

function stars(s) {
  let n = 1;
  if (s.hits === 0) n++;
  if (s.tilt === 0) n++;
  return n;
}

// ── 상태 변경 (내부) ─────────────────────────────────────────
function say(s, k, p = {}, tone = '') { s.ev.push({ k, p, tone }); }
function lose(s, why) {
  s.phase = 'result';
  s.result = { win: false, why, stars: 0 };
  say(s, why, {}, 'bad');
}

function peakHit(s, col, alt) {
  return levelById(s.level).peaks.some(([c, h]) => c === col && alt <= h);
}

function fly(s, cells) {
  const lv = levelById(s.level);
  const alt = altitude(s);
  for (let i = 0; i < cells; i++) {
    s.pos += 1;
    s.trail.push(s.pos);
    if (s.pos > lv.dist) return lose(s, 'endOver');
    if (peakHit(s, s.pos, alt)) return lose(s, 'endPeakFly');
    const cloud = s.clouds.find((c) => c.c === s.pos && c.hp > 0);
    if (cloud) {
      cloud.hp = 0;
      s.hits += 1;
      say(s, 'evHit', { n: s.hits, of: MAX_HITS }, 'bad');
      if (s.hits >= MAX_HITS) return lose(s, 'endHits');
    }
  }
}

function resolve(s, seat, slot, v) {
  if (slot === 'yoke') {
    const { cap, cop } = s.slots.yoke;
    if (!cap || !cop) return;
    const wind = windOf(s);
    s.tilt += cop - cap + wind;
    say(s, 'evTilt', { tilt: s.tilt }, Math.abs(s.tilt) >= TILT_LIMIT ? 'warn' : '');
    if (Math.abs(s.tilt) > TILT_LIMIT) lose(s, 'endTilt');
  } else if (slot === 'thr') {
    const { cap, cop } = s.slots.thr;
    if (!cap || !cop) return;
    s.speed = cap + cop - drag(s);
    if (s.round === ROUNDS) {
      say(s, 'evLandSpeed', { speed: s.speed });
    } else {
      const cells = cellsFor(s.speed);
      say(s, 'evFly', { speed: s.speed, cells });
      fly(s, cells);
    }
  } else if (slot === 'beam') {
    const c = nextCloud(s);
    if (!c) { say(s, 'evNoCloud'); return; }
    c.hp = Math.max(0, c.hp - v);
    say(s, c.hp ? 'evCloud' : 'evCleared', { hp: c.hp }, c.hp ? '' : 'good');
  } else if (slot === 'cup') {
    s.coffee = Math.min(MAX_COFFEE, s.coffee + 1);
    say(s, 'evCoffee', { n: s.coffee });
  } else if (slot === 'pedal') {
    s.pedal[seat] = Math.max(s.pedal[seat], v);
    say(s, 'evBrake', { n: brake(s) });
  } else if (slot === 'flap') {
    s.flaps.push(v);
    say(s, 'evFlap', { n: s.flaps.length, drag: drag(s) });
  } else {
    const gi = GEAR.findIndex((g) => g.key === slot);
    s.gear[gi] = v;
    say(s, 'evGear', { slot, drag: drag(s) });
  }
}

function endRound(s) {
  if (s.round === ROUNDS) {
    const bad = checklist(s).filter((c) => !c.ok);
    if (!bad.length) {
      s.phase = 'result';
      s.result = { win: true, stars: stars(s) };
      return;
    }
    const why = { pos: 'endShort', gear: 'endGear', flap: 'endFlap', tilt: 'endLean', speed: 'endFast' };
    return lose(s, why[bad[0].key]);
  }
  if (s.round === ROUNDS - 1 && s.pos < runway(s).from) {
    return lose(s, 'endShort');
  }
  s.round += 1;
  if (peakHit(s, s.pos, altitude(s))) return lose(s, 'endPeakSink');
  s.phase = 'brief';
  s.ready = { cap: false, cop: false };
  s.turn = starter(s.round);
}

// ── 액션 적용. 규칙에 어긋나면 null ──────────────────────────
export function apply(state, a) {
  if (!state) return null;
  let s = clone(state);
  const done = () => { s.rev += 1; if (a.now) s.at = a.now; return s; };

  switch (a.t) {
    case 'sit': { // 빈자리에 앉기 (force: 자리를 비운 기기 대신 이어받기)
      if (!SEATS.includes(a.seat)) return null;
      if (s.seats[a.seat] === a.pid) return null;
      if (s.seats[a.seat] && !a.force) return null;
      if (s.seats[other(a.seat)] === a.pid) return null;
      s.seats[a.seat] = a.pid;
      return done();
    }
    case 'swap':
      if (s.phase !== 'lobby') return null;
      s.seats = { cap: s.seats.cop, cop: s.seats.cap };
      return done();
    case 'level':
      if (s.phase !== 'lobby') return null;
      s.level = levelById(a.id).id;
      return done();
    case 'start':
      if (s.phase !== 'lobby' && s.phase !== 'result') return null;
      if (!s.seats.cap || !s.seats.cop) return null;
      s = startGame(s);
      return done();
    case 'lobby':
      if (s.phase === 'lobby') return null;
      s = { v: 1, at: s.at, rev: s.rev, phase: 'lobby', level: s.level, game: s.game, seats: s.seats };
      return done();
    case 'ready': {
      if (s.phase !== 'brief' || s.ready[a.seat] !== false) return null;
      if (a.round !== s.round) return null;
      s.ready[a.seat] = true;
      if (s.ready.cap && s.ready.cop) {
        s.phase = 'play';
        s.slots = emptySlots();
        s.used = { cap: [], cop: [] };
        s.ev = [];
      }
      return done();
    }
    case 'feather': {
      if (s.phase !== 'play' || s.turn !== a.seat || s.feathers < 1) return null;
      if (leftCount(s, a.seat) < 1) return null;
      s.feathers -= 1;
      s.ev = []; s.evn += 1;
      say(s, 'evFeather', { seat: a.seat });
      return done();
    }
    case 'place': {
      const { seat, slot, v, from, die } = a;
      if (s.phase !== 'play' || s.turn !== seat) return null;
      if (![v, from].every((n) => Number.isInteger(n) && n >= 1 && n <= 6)) return null;
      if (!Number.isInteger(die) || die < 0 || die >= DICE || s.used[seat].includes(die)) return null;
      if (!slotsFor(seat).includes(slot) || whyNot(s, seat, slot, v)) return null;
      const cost = coffeeCost(from, v);
      if (cost > s.coffee) return null;
      s.coffee -= cost;
      s.used[seat].push(die);
      s.ev = []; s.evn += 1;
      if (ROUND_SLOTS.includes(slot)) s.slots[slot][seat] = v;
      s.last = { seat, slot, v };
      resolve(s, seat, slot, v);
      if (s.phase === 'play') {
        if (leftCount(s, 'cap') + leftCount(s, 'cop') === 0) endRound(s);
        else s.turn = other(seat);
      }
      return done();
    }
    default:
      return null;
  }
}

// 확정 전에 보여 줄 한 줄 설명 ({ k, p })
export function preview(s, seat, slot, v) {
  const mate = other(seat);
  if (slot === 'yoke') {
    const o = s.slots.yoke[mate];
    if (!o) return { k: 'pvYokeWait', p: { seat: mate } };
    const tilt = s.tilt + (seat === 'cop' ? v - o : o - v) + windOf(s);
    return { k: 'pvYoke', p: { tilt, crash: Math.abs(tilt) > TILT_LIMIT } };
  }
  if (slot === 'thr') {
    const o = s.slots.thr[mate];
    if (!o) return { k: 'pvThrWait', p: { seat: mate } };
    const speed = o + v - drag(s);
    if (s.round === ROUNDS) return { k: 'pvLand', p: { speed, brake: brake(s) } };
    const cells = cellsFor(speed);
    return { k: 'pvThr', p: { speed, cells, over: s.pos + cells > runway(s).to } };
  }
  if (slot === 'beam') {
    const c = nextCloud(s);
    if (!c) return { k: 'pvNoCloud' };
    return c.hp > v ? { k: 'pvBeam', p: { from: c.hp, to: c.hp - v } } : { k: 'pvBeamClear' };
  }
  if (slot === 'cup') return s.coffee >= MAX_COFFEE ? { k: 'pvCupFull' } : { k: 'pvCup', p: { n: s.coffee + 1 } };
  if (slot === 'pedal') {
    return { k: 'pvPedal', p: { from: brake(s), to: Math.min(Math.max(s.pedal[seat], v), s.pedal[mate]) } };
  }
  const next = Math.floor((deployed(s) + 1) / 2);
  if (slot === 'flap') return s.flaps.length < 2 ? { k: 'pvFlap', p: { v, drag: next } } : { k: 'pvFlapLast', p: { drag: next } };
  return { k: 'pvGear', p: { slot, drag: next } };
}
