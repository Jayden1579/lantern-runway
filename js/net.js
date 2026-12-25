// 두 폰 사이의 상태 동기화. 방 하나 = rooms/<코드>/state 문자열(JSON) 하나.
// 주사위 눈은 여기로 보내지 않는다. 놓은 주사위만 규칙 엔진을 거쳐 기록된다.
import { DATABASE_URL } from './config.js';
import { apply, newRoom } from './engine.js';

const SDK = 'https://www.gstatic.com/firebasejs/12.7.0';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const DAY = 24 * 60 * 60 * 1000;
export const CODE_RE = /^[A-HJ-NP-Z2-9]{4}$/;

const params = new URLSearchParams(location.search);
const isLocalHost = ['localhost', '127.0.0.1'].includes(location.hostname);
// 개발용: ?net=local 은 같은 브라우저의 두 탭끼리, ?db=<주소> 는 다른 DB로 연결 (localhost에서만)
const localMode = isLocalHost && params.get('net') === 'local';
const dbUrl = (isLocalHost && params.get('db')) || DATABASE_URL;

export const online = localMode || !!dbUrl;

const randomCode = () => {
  const n = crypto.getRandomValues(new Uint32Array(4));
  return [...n].map((x) => LETTERS[x % LETTERS.length]).join('');
};
const parse = (txt) => { try { return txt ? JSON.parse(txt) : null; } catch { return null; } };
const expired = (s) => !s || Date.now() - (s.at || 0) > DAY;

// ── Firebase ────────────────────────────────────────────────
let fb;
function firebase() {
  fb ??= (async () => {
    const [{ initializeApp }, d] = await Promise.all([
      import(`${SDK}/firebase-app.js`), import(`${SDK}/firebase-database.js`),
    ]);
    return { d, db: d.getDatabase(initializeApp({ databaseURL: dbUrl })) };
  })().catch((e) => { fb = null; throw e; });
  return fb;
}

const cloud = {
  async create(pid) {
    const { d, db } = await firebase();
    for (let i = 0; i < 8; i++) {
      const code = randomCode();
      const r = await d.runTransaction(d.ref(db, `rooms/${code}/state`), (cur) => (
        expired(parse(cur)) ? JSON.stringify(newRoom(pid, Date.now())) : undefined
      ));
      if (r.committed) return code;
    }
    throw new Error('no free room code');
  },
  async open(code, pid, on) {
    const { d, db } = await firebase();
    const stateRef = d.ref(db, `rooms/${code}/state`);
    const meRef = d.ref(db, `rooms/${code}/on/${pid}`);
    const offs = [
      d.onValue(stateRef, (snap) => on.state(parse(snap.val())), (e) => on.error(e)),
      d.onValue(d.ref(db, `rooms/${code}/on`), (snap) => on.presence(snap.val() || {})),
      d.onValue(d.ref(db, '.info/connected'), async (snap) => {
        const up = snap.val() === true;
        on.connected(up);
        if (up) { await d.onDisconnect(meRef).remove(); await d.set(meRef, true); }
      }),
    ];
    return {
      async send(action) {
        const r = await d.runTransaction(stateRef, (cur) => {
          if (cur === null) return null; // 아직 못 받은 상태: 서버 값으로 다시 불린다
          const next = apply(parse(cur), { ...action, now: Date.now() });
          return next ? JSON.stringify(next) : undefined;
        });
        return r.committed && r.snapshot.exists();
      },
      close() {
        offs.forEach((f) => f());
        d.onDisconnect(meRef).cancel(); d.remove(meRef);
      },
    };
  },
};

// ── 같은 브라우저 두 탭 (개발용) ─────────────────────────────
const local = {
  async create(pid) {
    const code = randomCode();
    localStorage.setItem(`lr-room-${code}`, JSON.stringify(newRoom(pid, Date.now())));
    return code;
  },
  async open(code, pid, on) {
    const key = `lr-room-${code}`;
    const read = () => parse(localStorage.getItem(key));
    const h = (e) => { if (e.key === key) on.state(read()); };
    addEventListener('storage', h);
    on.connected(true); on.presence(null); on.state(read());
    return {
      async send(action) {
        const next = apply(read(), { ...action, now: Date.now() });
        if (!next) return false;
        localStorage.setItem(key, JSON.stringify(next));
        on.state(next);
        return true;
      },
      close() { removeEventListener('storage', h); },
    };
  },
};

export const net = localMode ? local : cloud;
