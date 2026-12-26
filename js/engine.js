// 등불 활주로 규칙 엔진. 화면·네트워크와 무관한 순수 함수만 둔다.
// 주사위 눈은 각자 폰에만 있고, 여기에는 "놓은" 주사위만 들어온다.
// 문장은 만들지 않는다. { k: 문구 키, p: 값 } 만 돌려주고, 각 폰이 자기 언어로 바꾼다 (i18n.js).
import { ROUNDS, ALTITUDES, ABILITIES, levelById, abilityValid } from './levels.js';

export { ROUNDS, ALTITUDES, ABILITIES };
export const DICE = 4;
export const MAX_COFFEE = 3;
export const MAX_REROLLS = 3;
export const SPIN_LIMIT = 3; // |tilt| >= 3 이면 X칸에 닿아 스핀(즉시 패배)
export const SEATS = ['cap', 'cop'];
export const other = (seat) => (seat === 'cap' ? 'cop' : 'cap');

export const MANDATORY = ['axis', 'eng'];
export const COFFEE_SLOTS = ['cup0', 'cup1', 'cup2'];
export const RADIO_CAP = ['radCap'];
export const RADIO_COP = ['radCop0', 'radCop1'];

export const GEAR = [
  { key: 'gear0', label: '1/2', vals: [1, 2] },
  { key: 'gear1', label: '3/4', vals: [3, 4] },
  { key: 'gear2', label: '5/6', vals: [5, 6] },
];

export const FLAPS = [
  { key: 'flap0', label: '1/2', vals: [1, 2] },
  { key: 'flap1', label: '2/3', vals: [2, 3] },
  { key: 'flap2', label: '4/5', vals: [4, 5] },
  { key: 'flap3', label: '5/6', vals: [5, 6] },
];

export const BRAKES = [
  { key: 'brk0', label: '2', vals: [2] },
  { key: 'brk1', label: '4', vals: [4] },
  { key: 'brk2', label: '6', vals: [6] },
];

const BRAKE_LIMITS = [0, 2, 4, 6];

const clone = (o) => JSON.parse(JSON.stringify(o));

function emptySlots() {
  return {
    axis: { cap: 0, cop: 0 },
    eng: { cap: 0, cop: 0 },
    radCap: 0,
    radCop0: 0,
    radCop1: 0,
    cup0: { seat: '', v: 0 },
    cup1: { seat: '', v: 0 },
    cup2: { seat: '', v: 0 },
    fuel: { seat: '', v: 0 },
    gear: [0, 0, 0],
    flaps: [0, 0, 0, 0],
    brakes: [0, 0, 0],
  };
}

export function newRoom(pid, now = 0) {
  return {
    v: 2, at: now, rev: 0, phase: 'lobby', level: 'yul', ability: 'none', game: 0,
    seats: { cap: pid, cop: '' },
  };
}

export function startGame(state) {
  const lv = levelById(state.level);
  const ab = abilityValid(state.ability);
  return {
    v: 2, at: state.at, rev: state.rev, level: lv.id, ability: ab, seats: state.seats,
    game: state.game + 1,
    phase: 'brief', round: 1, turn: 'cap',
    ready: { cap: false, cop: false },
    rerollDone: { cap: false, cop: false },
    used: { cap: [], cop: [] },
    slots: emptySlots(),
    gearOn: [false, false, false],
    flapsOn: [false, false, false, false],
    brakesOn: [false, false, false],
    tilt: 0, pos: 0,
    approach: [...lv.planes],
    coffee: lv.coffee,
    rerolls: 0,
    fuel: lv.fuel,
    adaptUsed: { cap: false, cop: false },
    foresightReady: false,
    lastSpeed: 0,
    ev: [], evn: 0, result: null,
  };
}

// ── 조회용 도우미 ─────────────────────────────────────────────
export const altitude = (s) => ALTITUDES[Math.min(ROUNDS - 1, Math.max(0, s.round - 1))];
export const altitudeAt = (round) => ALTITUDES[Math.min(ROUNDS - 1, Math.max(0, round - 1))];
export const starter = (round) => (round % 2 === 1 ? 'cap' : 'cop');
export const airportPos = (s) => s.approach.length - 1;
export const planesLeft = (s) => s.approach.reduce((a, b) => a + b, 0);
export const isFinalRound = (s) => s.round === ROUNDS;
export const hasFuel = (s) => levelById(s.level).fuel > 0;

// 공기역학 마커: 파란 마커(기본 4~5 사이 -> <=4 정지), 주황 마커(기본 8~9 사이 -> <=8 1칸, >=9 2칸)
export const gearCount = (s) => s.gearOn.filter(Boolean).length;
export const flapCount = (s) => s.flapsOn.filter(Boolean).length;
export const brakeCount = (s) => s.brakesOn.filter(Boolean).length;
export const blueThreshold = (s) => 4 + gearCount(s);
export const orangeThreshold = (s) => 8 + flapCount(s);
export const brakeLimit = (s) => BRAKE_LIMITS[brakeCount(s)];
export const advanceFor = (s, sum) => (sum <= blueThreshold(s) ? 0 : sum <= orangeThreshold(s) ? 1 : 2);

export const windOf = (s, round = s.round) => levelById(s.level).wind[round - 1] || 0;
export const leftCount = (s, seat) => DICE - s.used[seat].length;
export const nextFlapIdx = (s) => s.flapsOn.indexOf(false);
export const nextBrakeIdx = (s) => s.brakesOn.indexOf(false);

// 커피 비용: 1개당 ±1 (1↔6 순환 불가). 적응 능력으로 뒤집기 사용 시 effectiveFrom = 7 - from.
export function coffeeCost(from, v, flip = false) {
  const base = flip ? 7 - from : from;
  return Math.abs(v - base);
}

export function missing(s, seat) {
  return MANDATORY.filter((k) => !s.slots[k][seat]);
}

export function slotsFor(seat, s = null) {
  const list = ['axis', 'eng'];
  if (seat === 'cap') {
    list.push(...RADIO_CAP, ...GEAR.map((g) => g.key), ...BRAKES.map((b) => b.key));
  } else {
    list.push(...RADIO_COP, ...FLAPS.map((f) => f.key));
  }
  list.push(...COFFEE_SLOTS);
  if (!s || hasFuel(s)) list.push('fuel');
  return list;
}

// 놓을 수 없으면 이유({ k, p }), 놓을 수 있으면 null
export function whyNot(s, seat, slot, v) {
  if (s.phase !== 'play') return { k: 'whyPhase' };
  const need = missing(s, seat);
  const after = leftCount(s, seat) - 1;
  if (!MANDATORY.includes(slot) && after < need.length) {
    return { k: 'whyMust', p: { slots: need } };
  }
  if (slot === 'axis' || slot === 'eng') {
    return s.slots[slot][seat] ? { k: 'whyUsed' } : null;
  }
  if (slot === 'radCap') {
    if (seat !== 'cap') return { k: 'whyCapOnly' };
    return s.slots.radCap ? { k: 'whyUsed' } : null;
  }
  if (slot === 'radCop0' || slot === 'radCop1') {
    if (seat !== 'cop') return { k: 'whyCopOnly' };
    return s.slots[slot] ? { k: 'whyUsed' } : null;
  }
  if (COFFEE_SLOTS.includes(slot)) {
    return s.slots[slot].v ? { k: 'whyUsed' } : null;
  }
  if (slot === 'fuel') {
    if (!hasFuel(s)) return { k: 'whyPhase' };
    return s.slots.fuel.v ? { k: 'whyUsed' } : null;
  }
  const gi = GEAR.findIndex((g) => g.key === slot);
  if (gi >= 0) {
    if (seat !== 'cap') return { k: 'whyGearSeat' };
    if (s.gearOn[gi]) return { k: 'whyGearDone' };
    return GEAR[gi].vals.includes(v) ? null : { k: 'whyNeed', p: { need: GEAR[gi].label } };
  }
  const fi = FLAPS.findIndex((f) => f.key === slot);
  if (fi >= 0) {
    if (seat !== 'cop') return { k: 'whyFlapSeat' };
    if (s.flapsOn[fi]) return { k: 'whyFlapDone' };
    if (fi !== nextFlapIdx(s)) return { k: 'whyFlapOrder' };
    return FLAPS[fi].vals.includes(v) ? null : { k: 'whyNeed', p: { need: FLAPS[fi].label } };
  }
  const bi = BRAKES.findIndex((b) => b.key === slot);
  if (bi >= 0) {
    if (seat !== 'cap') return { k: 'whyBrakeSeat' };
    if (s.brakesOn[bi]) return { k: 'whyBrakeDone' };
    if (bi !== nextBrakeIdx(s)) return { k: 'whyBrakeOrder' };
    return BRAKES[bi].vals.includes(v) ? null : { k: 'whyNeed', p: { need: BRAKES[bi].label } };
  }
  return { k: 'whyPhase' };
}

// ── 최종 승리 조건 4가지 (연료 시나리오는 연료도 표시) ─────────
export function checklist(s) {
  const list = [
    { key: 'planes', ok: planesLeft(s) === 0, now: `${planesLeft(s)}` },
    { key: 'gear', ok: s.gearOn.every(Boolean), now: `${gearCount(s)}/3` },
    { key: 'flaps', ok: s.flapsOn.every(Boolean), now: `${flapCount(s)}/4` },
    { key: 'axis', ok: s.tilt === 0, tilt: s.tilt },
    { key: 'speed', ok: isFinalRound(s) && s.lastSpeed > 0 && s.lastSpeed <= brakeLimit(s), now: `${s.lastSpeed || '–'} / ${brakeLimit(s)}` },
  ];
  if (hasFuel(s)) {
    list.push({ key: 'fuel', ok: s.fuel > 0, now: `${Math.max(0, s.fuel)}` });
  }
  return list;
}

function stars(s) {
  let n = 1;
  if (brakeCount(s) === 3 || s.coffee >= 1) n++;
  if (s.rerolls >= 1 || (brakeCount(s) === 3 && s.coffee >= 1)) n++;
  return Math.min(3, n);
}

// ── 상태 변경 (내부) ─────────────────────────────────────────
function say(s, k, p = {}, tone = '') { s.ev.push({ k, p, tone }); }
function lose(s, why) {
  s.phase = 'result';
  s.result = { win: false, why, stars: 0 };
  say(s, why, {}, 'bad');
}

function advance(s, steps) {
  const ap = airportPos(s);
  for (let i = 0; i < steps; i++) {
    s.pos += 1;
    if (s.pos > ap) return lose(s, 'endOver');
    if (s.approach[s.pos] > 0) return lose(s, 'endCollide');
  }
}

function resolve(s, seat, slot, v) {
  if (slot === 'axis') {
    const { cap, cop } = s.slots.axis;
    if (!cap || !cop) return;
    const wind = windOf(s);
    s.tilt += cop - cap + wind;
    say(s, 'evAxis', { tilt: s.tilt }, Math.abs(s.tilt) >= SPIN_LIMIT - 1 ? 'warn' : '');
    if (cap === cop && s.ability === 'steering' && s.coffee < MAX_COFFEE) {
      s.coffee += 1;
      say(s, 'evAbilityCoffee', { n: s.coffee }, 'good');
    }
    if (Math.abs(s.tilt) >= SPIN_LIMIT) lose(s, 'endSpin');
    return;
  }
  if (slot === 'eng') {
    const { cap, cop } = s.slots.eng;
    if (!cap || !cop) return;
    const sum = cap + cop;
    s.lastSpeed = sum;
    if (cap === cop && s.ability === 'mastery' && s.rerolls < MAX_REROLLS) {
      s.rerolls += 1;
      say(s, 'evAbilityReroll', { n: s.rerolls }, 'good');
    }
    if (isFinalRound(s)) {
      const ok = sum <= brakeLimit(s);
      say(s, 'evLandSpeed', { speed: sum, brake: brakeLimit(s) }, ok ? 'good' : 'warn');
    } else {
      const steps = advanceFor(s, sum);
      say(s, 'evAdvance', { speed: sum, steps });
      if (steps > 0) advance(s, steps);
    }
    return;
  }
  if (slot === 'radCap' || slot === 'radCop0' || slot === 'radCop1') {
    const idx = s.pos + (v - 1);
    if (idx >= 0 && idx < s.approach.length && s.approach[idx] > 0) {
      s.approach[idx] -= 1;
      say(s, 'evRadioHit', { step: v, left: s.approach[idx] }, 'good');
    } else {
      say(s, 'evRadioMiss', { step: v });
    }
    return;
  }
  if (COFFEE_SLOTS.includes(slot)) {
    if (s.coffee < MAX_COFFEE) {
      s.coffee += 1;
      say(s, 'evCoffee', { n: s.coffee }, 'good');
    } else {
      say(s, 'evCoffeeFull');
    }
    return;
  }
  if (slot === 'fuel') {
    say(s, 'evFuelSlot', { v }, 'good');
    return;
  }
  const gi = GEAR.findIndex((g) => g.key === slot);
  if (gi >= 0) {
    s.gearOn[gi] = true;
    s.slots.gear[gi] = v;
    say(s, 'evGear', { label: GEAR[gi].label, blue: blueThreshold(s) }, 'good');
    return;
  }
  const fi = FLAPS.findIndex((f) => f.key === slot);
  if (fi >= 0) {
    s.flapsOn[fi] = true;
    s.slots.flaps[fi] = v;
    say(s, 'evFlap', { label: FLAPS[fi].label, orange: orangeThreshold(s) }, 'good');
    return;
  }
  const bi = BRAKES.findIndex((b) => b.key === slot);
  if (bi >= 0) {
    s.brakesOn[bi] = true;
    s.slots.brakes[bi] = v;
    say(s, 'evBrake', { label: BRAKES[bi].label, brake: brakeLimit(s) }, 'good');
  }
}

function endRound(s) {
  // 연료 모듈 처리
  if (hasFuel(s)) {
    const burn = s.slots.fuel.v || 6;
    s.fuel = Math.max(0, s.fuel - burn);
    say(s, 'evFuelBurn', { burn, left: s.fuel }, s.fuel <= 6 ? 'warn' : '');
    if (s.fuel <= 0) return lose(s, 'endFuel');
  }

  // 마지막 라운드(7라운드, 고도 0) 종료 시 최종 승리 조건 4가지 검사
  if (isFinalRound(s)) {
    if (s.pos < airportPos(s)) return lose(s, 'endShort');
    const bad = checklist(s).filter((c) => !c.ok);
    if (!bad.length) {
      s.phase = 'result';
      s.result = { win: true, stars: stars(s) };
      return;
    }
    const why = {
      planes: 'endTraffic',
      gear: 'endGear',
      flaps: 'endFlaps',
      axis: 'endTilt',
      speed: 'endFast',
      fuel: 'endFuel',
    };
    return lose(s, why[bad[0].key]);
  }

  // 고도 1000(6라운드) → 0(7라운드) 하강 시 공항에 도착하지 못했으면 불시착
  if (s.round === ROUNDS - 1 && s.pos < airportPos(s)) {
    return lose(s, 'endShort');
  }

  s.round += 1;
  s.phase = 'brief';
  s.ready = { cap: false, cop: false };
  s.turn = starter(s.round);
  s.foresightReady = false;
  s.lastSpeed = 0;
}

// ── 액션 적용. 규칙에 어긋나면 null ──────────────────────────
export function apply(state, a) {
  if (!state) return null;
  let s = clone(state);
  const done = () => { s.rev += 1; if (a.now) s.at = a.now; return s; };

  switch (a.t) {
    case 'sit': {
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
    case 'ability':
      if (s.phase !== 'lobby') return null;
      s.ability = abilityValid(a.id);
      return done();
    case 'start':
      if (s.phase !== 'lobby' && s.phase !== 'result') return null;
      if (!s.seats.cap || !s.seats.cop) return null;
      s = startGame(s);
      return done();
    case 'lobby':
      if (s.phase === 'lobby') return null;
      s = {
        v: 2, at: s.at, rev: s.rev, phase: 'lobby',
        level: s.level, ability: abilityValid(s.ability), game: s.game, seats: s.seats,
      };
      return done();
    case 'ready': {
      if (s.phase !== 'brief' || s.ready[a.seat] !== false) return null;
      if (a.round !== s.round) return null;
      s.ready[a.seat] = true;
      if (s.ready.cap && s.ready.cop) {
        const lv = levelById(s.level);
        s.phase = 'play';
        s.slots = emptySlots();
        s.used = { cap: [], cop: [] };
        s.ev = [];
        s.evn += 1;
        if (lv.rerolls.includes(s.round)) {
          s.rerolls = Math.min(MAX_REROLLS, s.rerolls + 1);
          say(s, 'evGainReroll', { n: s.rerolls }, 'good');
        }
        s.foresightReady = s.ability === 'foresight';
      }
      return done();
    }
    case 'rerollStart': {
      if (s.phase !== 'play' || s.rerolls < 1) return null;
      if (!SEATS.includes(a.seat)) return null;
      if (leftCount(s, 'cap') + leftCount(s, 'cop') === 0) return null;
      s.rerolls -= 1;
      s.phase = 'reroll';
      s.rerollDone = {
        cap: leftCount(s, 'cap') === 0,
        cop: leftCount(s, 'cop') === 0,
      };
      s.ev = []; s.evn += 1;
      say(s, 'evRerollStart', { seat: a.seat });
      return done();
    }
    case 'rerollDone': {
      if (s.phase !== 'reroll' || !SEATS.includes(a.seat) || s.rerollDone[a.seat]) return null;
      const count = Number.isInteger(a.count) && a.count >= 0 && a.count <= leftCount(s, a.seat) ? a.count : 0;
      s.rerollDone[a.seat] = true;
      s.ev = []; s.evn += 1;
      say(s, 'evRerollPick', { seat: a.seat, n: count });
      if (s.rerollDone.cap && s.rerollDone.cop) {
        s.phase = 'play';
      }
      return done();
    }
    case 'foresight': {
      if (s.phase !== 'play' || !s.foresightReady || s.turn !== a.seat) return null;
      if (s.used.cap.length + s.used.cop.length > 0) return null;
      s.foresightReady = false;
      s.ev = []; s.evn += 1;
      say(s, 'evForesight', { seat: a.seat });
      return done();
    }
    case 'place': {
      const { seat, slot, v, from, die, flip = false } = a;
      if (s.phase !== 'play' || s.turn !== seat) return null;
      if (![v, from].every((n) => Number.isInteger(n) && n >= 1 && n <= 6)) return null;
      if (!Number.isInteger(die) || die < 0 || die >= DICE || s.used[seat].includes(die)) return null;
      if (!slotsFor(seat, s).includes(slot) || whyNot(s, seat, slot, v)) return null;
      if (flip && (s.ability !== 'adaptation' || s.adaptUsed[seat])) return null;
      const cost = coffeeCost(from, v, flip);
      if (cost > s.coffee) return null;
      s.coffee -= cost;
      if (flip) s.adaptUsed[seat] = true;
      s.foresightReady = false;
      s.used[seat].push(die);
      s.ev = []; s.evn += 1;
      if (slot === 'axis' || slot === 'eng') s.slots[slot][seat] = v;
      else if (slot === 'radCap' || slot === 'radCop0' || slot === 'radCop1') s.slots[slot] = v;
      else if (COFFEE_SLOTS.includes(slot) || slot === 'fuel') s.slots[slot] = { seat, v };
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
  if (slot === 'axis') {
    const o = s.slots.axis[mate];
    if (!o) return { k: 'pvAxisWait', p: { seat: mate } };
    const tilt = s.tilt + (seat === 'cop' ? v - o : o - v) + windOf(s);
    return { k: 'pvAxis', p: { tilt, crash: Math.abs(tilt) >= SPIN_LIMIT } };
  }
  if (slot === 'eng') {
    const o = s.slots.eng[mate];
    if (!o) return { k: 'pvEngWait', p: { seat: mate } };
    const speed = o + v;
    if (isFinalRound(s)) return { k: 'pvLand', p: { speed, brake: brakeLimit(s), ok: speed <= brakeLimit(s) } };
    const steps = advanceFor(s, speed);
    const ap = airportPos(s);
    let hit = false;
    let over = false;
    for (let i = 1; i <= steps; i++) {
      if (s.pos + i > ap) { over = true; break; }
      if (s.approach[s.pos + i] > 0) { hit = true; break; }
    }
    return { k: 'pvEng', p: { speed, steps, over, hit } };
  }
  if (slot === 'radCap' || slot === 'radCop0' || slot === 'radCop1') {
    const idx = s.pos + (v - 1);
    if (idx < s.approach.length && s.approach[idx] > 0) {
      return { k: 'pvRadioHit', p: { step: v, left: s.approach[idx] - 1 } };
    }
    return { k: 'pvRadioMiss', p: { step: v } };
  }
  if (COFFEE_SLOTS.includes(slot)) {
    return s.coffee >= MAX_COFFEE ? { k: 'pvCupFull' } : { k: 'pvCup', p: { n: s.coffee + 1 } };
  }
  if (slot === 'fuel') {
    return { k: 'pvFuel', p: { v, left: Math.max(0, s.fuel - v) } };
  }
  const gi = GEAR.findIndex((g) => g.key === slot);
  if (gi >= 0) return { k: 'pvGear', p: { label: GEAR[gi].label, blue: blueThreshold(s) + 1 } };
  const fi = FLAPS.findIndex((f) => f.key === slot);
  if (fi >= 0) return { k: 'pvFlap', p: { label: FLAPS[fi].label, orange: orangeThreshold(s) + 1 } };
  const bi = BRAKES.findIndex((b) => b.key === slot);
  if (bi >= 0) return { k: 'pvBrake', p: { label: BRAKES[bi].label, brake: BRAKE_LIMITS[brakeCount(s) + 1] } };
  return { k: 'whyPhase' };
}
