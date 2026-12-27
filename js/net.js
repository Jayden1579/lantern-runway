// 두 폰 사이의 상태 동기화.
// 1) 온라인(Firebase Realtime Database) — 인터넷 어디서나 2인 플레이
// 2) 같은 Wi-Fi / 핫스팟 직접 호스트(lanHost / lanClient) — 갤럭시 APK가 직접 서버, 아이폰 Safari가 접속
// 주사위 눈은 어느 모드에서도 서버로 보내지 않는다.
import { DATABASE_URL } from './config.js';
import { apply, newRoom } from './engine.js';

const SDK = 'https://www.gstatic.com/firebasejs/12.7.0';
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const DAY = 24 * 60 * 60 * 1000;
export const CODE_RE = /^[A-HJ-NP-Z2-9]{4}$/;

const params = new URLSearchParams(location.search);
const isLocalHost = ['localhost', '127.0.0.1'].includes(location.hostname);
const localMode = isLocalHost && params.get('net') === 'local';
const dbUrl = (isLocalHost && params.get('db')) || DATABASE_URL;

export const isLanClient = params.get('net') === 'lan';
export const canHostLan = typeof window !== 'undefined' && !!window.LanternApp?.startLanServer;
export const online = !isLanClient && (localMode || !!dbUrl);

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
          if (cur === null) return null;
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

// ── 갤럭시 APK 로컬 Wi-Fi/핫스팟 호스트 ─────────────────────
export const lanHost = {
  async create(pid) {
    const bridge = window.LanternApp;
    const info = parse(bridge.startLanServer());
    if (!info?.ok) throw new Error(info?.error || 'no_wifi');
    const code = randomCode();
    bridge.lanCreateRoom(code, JSON.stringify(newRoom(pid, Date.now())), pid);
    return { code, url: info.url, ip: info.ip, port: info.port };
  },
  async open(code, pid, on) {
    const bridge = window.LanternApp;
    let active = true;
    const read = () => {
      const snap = parse(bridge.lanGetSnapshot(code, pid));
      return snap ? { state: parse(snap.state), presence: snap.presence || {} } : null;
    };
    window.__onLanState = (c, stateJson, presenceJson) => {
      if (!active || c !== code) return;
      on.presence(parse(presenceJson) || {});
      on.state(parse(stateJson));
    };
    const init = read();
    on.connected(true);
    on.presence(init ? init.presence : {});
    on.state(init ? init.state : null);
    return {
      async send(action) {
        for (let tries = 0; tries < 3; tries++) {
          const snap = read();
          if (!snap?.state) return false;
          const next = apply(snap.state, { ...action, now: Date.now() });
          if (!next) return false;
          if (bridge.lanCommit(code, snap.state.rev, JSON.stringify(next), pid)) return true;
        }
        return false;
      },
      close() {
        active = false;
        window.__onLanState = null;
        bridge.stopLanServer();
      },
    };
  },
};

// ── 같은 Wi-Fi/핫스팟 클라이언트 (아이폰 Safari 등) ─────────
export const lanClient = {
  async open(code, pid, on) {
    let stopped = false;
    let latest = null;
    let lastRev = -1;
    let lastPeers = -1;
    let ctrl = null;

    const deliver = (snap) => {
      const st = parse(snap.state);
      const pr = snap.presence || {};
      const pCount = Object.keys(pr).length;
      latest = st;
      if (pCount !== lastPeers) { lastPeers = pCount; on.presence(pr); }
      if (st && st.rev !== lastRev) { lastRev = st.rev; on.state(st); }
    };

    const loop = async () => {
      while (!stopped) {
        ctrl = new AbortController();
        try {
          const r = await fetch(
            `/api/poll?room=${encodeURIComponent(code)}&pid=${encodeURIComponent(pid)}&since=${lastRev}&peers=${lastPeers}`,
            { cache: 'no-store', signal: ctrl.signal },
          );
          if (stopped) return;
          if (r.status === 404) { on.state(null); return; }
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          on.connected(true);
          deliver(await r.json());
        } catch (e) {
          if (stopped || e.name === 'AbortError') return;
          on.connected(false);
          await new Promise((res) => setTimeout(res, 1500));
        }
      }
    };
    loop();

    return {
      async send(action) {
        for (let tries = 0; tries < 3; tries++) {
          if (!latest) return false;
          const next = apply(latest, { ...action, now: Date.now() });
          if (!next) return false;
          const r = await fetch(
            `/api/commit?room=${encodeURIComponent(code)}&pid=${encodeURIComponent(pid)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ expectedRev: latest.rev, state: JSON.stringify(next) }),
            },
          );
          if (r.status === 404) { on.state(null); return false; }
          const data = await r.json();
          deliver(data);
          if (r.ok && data.ok) return true;
          if (r.status !== 409) return false;
        }
        return false;
      },
      close() {
        stopped = true;
        ctrl?.abort();
      },
    };
  },
};

export const net = localMode ? local : cloud;
