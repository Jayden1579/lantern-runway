// 그림: 주사위, 목적지 우표, 활공 지도, 자세계. 모두 코드로 그린 SVG.
import { levelById, ROUNDS } from './levels.js';
import { altitude, runway, nextCloud } from './engine.js';
import { t, levelName } from './i18n.js';

const PIPS = {
  1: [[2, 2]], 2: [[1, 1], [3, 3]], 3: [[1, 1], [2, 2], [3, 3]], 4: [[1, 1], [3, 1], [1, 3], [3, 3]],
  5: [[1, 1], [3, 1], [2, 2], [1, 3], [3, 3]], 6: [[1, 1], [3, 1], [1, 2], [3, 2], [1, 3], [3, 3]],
};
export const die = (v, seat, cls = '') => `<span class="die ${seat} ${cls}" role="img" aria-label="${v}">
  <svg viewBox="0 0 40 40" aria-hidden="true">${PIPS[v].map(([x, y]) => `<circle cx="${x * 10}" cy="${y * 10}" r="3.9"/>`).join('')}</svg></span>`;

const SEA = '#2f5d73'; const DUSK = '#e7b98a'; const INK = '#22364f'; const LAMP = '#e08a2e';
const SCENE = {
  pine: `<rect width="80" height="60" fill="#bcd5d3"/><circle cx="60" cy="15" r="7" fill="#fbf3df"/><rect y="42" width="80" height="18" fill="${SEA}"/>
    <path d="M14 44q24-16 50 0z" fill="#6d7f56"/><path d="M26 38l7-19 7 19zM40 38l5-13 5 13z" fill="#2f5546"/>`,
  fog: `<rect width="80" height="60" fill="#cfd0cb"/><path d="M0 52L28 22l16 14 10-7 26 24v7H0z" fill="#66788a"/><path d="M0 34h52M22 41h58M0 48h60" stroke="#f4f1e8" stroke-width="5" stroke-linecap="round"/>
    <rect x="52" y="12" width="5" height="17" fill="#f4f1e8"/><circle cx="54.5" cy="11" r="4" fill="${LAMP}"/>`,
  wind: `<rect width="80" height="60" fill="${DUSK}"/><path d="M0 60V26l26 34zM80 60V20L44 60z" fill="#7c5548"/><path d="M8 20h34a6 6 0 1 0-6-6M16 29h44a6 6 0 1 1-6 6M6 38h26" fill="none" stroke="#fbf3df" stroke-width="3" stroke-linecap="round"/>`,
  peak: `<rect width="80" height="60" fill="#a9bdd3"/><path d="M-4 60L28 12l32 48z" fill="#4d6480"/><path d="M34 60l22-34 28 34z" fill="#38506c"/><path d="M28 12l10 15-6-2-5 5-4-5-5 2z" fill="#fff"/><path d="M56 26l8 10-5-1-4 4-3-5-3 1z" fill="#fff"/>`,
  bay: `<rect width="80" height="60" fill="#d9a7a0"/><circle cx="40" cy="30" r="11" fill="#f8e3bd"/><rect y="30" width="80" height="30" fill="#4b7f8c"/><path d="M29 36h22M32 42h16M35 48h10" stroke="#f8e3bd" stroke-width="2.6" stroke-linecap="round"/><path d="M0 30q10-9 20 0zM60 30q10-12 20-4v4z" fill="${INK}"/>`,
  star: `<rect width="80" height="60" fill="${INK}"/><path d="M58 6L38 22M30 5L16 16M74 20L62 30" stroke="#f8e3bd" stroke-width="1.6" stroke-linecap="round"/><g fill="#f8e3bd"><circle cx="38" cy="22" r="2.6"/><circle cx="16" cy="16" r="2.2"/><circle cx="62" cy="30" r="2"/></g><path d="M0 60v-8h80v8z" fill="${SEA}"/><path d="M6 52q9-10 18 0zM30 52q7-14 16 0zM54 52q10-8 20 0z" fill="#0f1d2e"/>`,
};

export function stamp(lv, stars = 0, cls = '') {
  return `<span class="stamp ${cls}"><span class="stamp-in">
    <svg viewBox="0 0 80 60" aria-hidden="true">${SCENE[lv.art]}</svg>
    <span class="cap-line"><b>${levelName(lv.id)}</b><i aria-label="${t('rank', { n: lv.rank })}">${lv.rank}</i></span>
    </span>${stars ? postmark(stars) : ''}</span>`;
}

const postmark = (n) => `<svg class="mark" viewBox="0 0 60 60" role="img" aria-label="${t('deliveredLabel', { n })}">
  <circle cx="30" cy="30" r="26"/><circle cx="30" cy="30" r="19"/><text x="30" y="27">${t('delivered')}</text><text x="30" y="40">${'★'.repeat(n)}</text></svg>`;

// ── 활공 지도 (옆에서 본 모습) ───────────────────────────────
export const MAP = { w: 360, h: 128, left: 26, right: 20, ground: 110 };
export const mapX = (s, c) => MAP.left + (c * (MAP.w - MAP.left - MAP.right)) / levelById(s.level).dist;
export const mapY = (alt) => 14 + (ROUNDS - alt) * 16;

export function mapBackground(s) {
  const lv = levelById(s.level);
  const x = (c) => mapX(s, c);
  const step = x(1) - x(0);
  const rw = runway(s);
  const alt = altitude(s);
  const next = nextCloud(s);
  let o = `<rect x="-300" y="${MAP.ground}" width="960" height="40" class="ground"/>`;
  for (let a = ROUNDS; a >= 1; a--) {
    o += `<line x1="18" x2="352" y1="${mapY(a)}" y2="${mapY(a)}" class="alt ${a === alt ? 'now' : ''}"/>
      <text x="7" y="${mapY(a) + 3.5}" class="altn ${a === alt ? 'now' : ''}">${a}</text>`;
  }
  for (const [c, h] of lv.peaks) {
    const top = mapY(h) - 7;
    o += `<path class="peak" d="M${x(c) - step * 0.75} ${MAP.ground}L${x(c)} ${top}L${x(c) + step * 0.75} ${MAP.ground}z"/>
      <path class="snow" d="M${x(c)} ${top}l${step * 0.14} 9h${-step * 0.28}z"/>`;
  }
  for (let c = 0; c <= lv.dist; c++) {
    const lamp = c >= rw.from;
    if (lamp) {
      o += `<circle cx="${x(c)}" cy="${MAP.ground - 5}" r="16" class="glow"/><path d="M${x(c)} ${MAP.ground}v-4" class="post"/><circle cx="${x(c)}" cy="${MAP.ground - 6}" r="3.4" class="lamp"/>`;
    }
    o += `<text x="${x(c)}" y="${MAP.ground + 12}" class="col ${lamp ? 'lamp-t' : ''}">${lamp ? t('land') : c === s.pos ? '' : lv.dist - c}</text>`;
  }
  if (rw.to !== rw.from) o += `<rect x="${x(rw.from) - 6}" y="${MAP.ground - 1}" width="${x(rw.to) - x(rw.from) + 12}" height="3" class="strip"/>`;
  else o += `<rect x="${x(rw.to) - 9}" y="${MAP.ground - 1}" width="18" height="3" class="strip"/>`;
  for (const k of s.clouds) {
    if (!k.hp) continue;
    const w = Math.min(13, step * 0.46);
    const puff = (cy) => `<ellipse cx="${x(k.c)}" cy="${cy}" rx="${w}" ry="9"/><circle cx="${x(k.c) - w * 0.45}" cy="${cy - 6}" r="${w * 0.5}"/><circle cx="${x(k.c) + w * 0.35}" cy="${cy - 7}" r="${w * 0.58}"/>`;
    const ys = [24, 46, 68, 90].slice(0, 4);
    o += `<g class="cloud ${k === next ? 'next' : ''}" style="opacity:${Math.min(1, 0.5 + k.hp * 0.07)}">${ys.map(puff).join('')}</g>
      <text x="${x(k.c)}" y="62" class="hp">${k.hp}</text>`;
  }
  return o;
}

// 옆모습 우편기
export const planeSide = `<g class="plane-side"><path d="M-15-1c0-4 5-5 11-5h9c5 0 8 3 9 6-1 3-4 4-9 4H-6c-5 0-9-2-9-5z" class="body"/>
  <path d="M-15-2l-4-8h5l5 5z" class="tail"/><path d="M-5 1h11l-4 3h-9z" class="wing"/><path d="M3-5h4c2 0 4 1 5 3H3z" class="glass"/><path d="M15-6v12" class="prop"/></g>`;

// 앞모습 자세계
export function dial() {
  const tick = (t) => {
    const a = (t * 14 * Math.PI) / 180;
    const p = (r) => `${60 + Math.sin(a) * r} ${62 - Math.cos(a) * r}`;
    return `<path d="M${p(50)}L${p(Math.abs(t) === 3 ? 42 : 45)}" class="tick ${Math.abs(t) <= 1 ? 'ok' : Math.abs(t) === 3 ? 'edge' : ''}"/>`;
  };
  return `<svg viewBox="0 0 120 74" class="dial" aria-hidden="true">
    <path d="M10 62a50 50 0 0 1 100 0" class="arc"/>${[-3, -2, -1, 0, 1, 2, 3].map(tick).join('')}
    <g id="tilt"><path d="M60 57V20" class="needle"/><path d="M14 59q46-7 92 0v3q-46 4-92 0z" class="wing"/><ellipse cx="60" cy="60" rx="9" ry="10" class="body"/><path d="M53 55h14l-2-4h-10z" class="glass"/><circle cx="60" cy="62" r="2.4" class="hub"/></g></svg>`;
}

export const icon = {
  cup: '<svg viewBox="0 0 24 24"><path d="M4 8h13v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zM17 10h2a2.5 2.5 0 0 1 0 5h-2"/><path d="M8 5V3M12 5V3"/></svg>',
  feather: '<svg viewBox="0 0 24 24"><path d="M5 20C5 11 10 4 20 4c0 9-5 13-12 13M5 20l8-9"/></svg>',
  hull: '<svg viewBox="0 0 24 24"><path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z"/></svg>',
};
