// 등불 활주로 계기판 SVG 그래픽: 3D 주사위, 동심원 자세계+속도 아크, 브레이크 아크, 커피컵 홈, 진입/고도 트랙, 공항 카드.
import { levelById, ALTITUDES } from './levels.js';
import {
  starter, blueThreshold, orangeThreshold, brakeCount, windOf,
  airportPos, isFinalRound,
} from './engine.js';
import { t, levelName } from './i18n.js';

// ── 3D 숫자 주사위 (기장=파랑, 부기장=주황, 6에는 밑줄) ──────
export function die(v, seat, cls = '') {
  return `<span class="die ${seat} ${cls}" role="img" aria-label="${v}">
    <svg viewBox="0 0 40 40" aria-hidden="true">
      <rect x="2" y="2" width="36" height="36" rx="8" class="d-body"/>
      <rect x="4" y="4" width="32" height="14" rx="5" class="d-gloss"/>
      <text x="20" y="27.5" class="d-num">${v}</text>
      ${v === 6 ? '<rect x="13" y="30.5" width="14" height="2.4" rx="1.2" class="d-bar"/>' : ''}
    </svg>
  </span>`;
}

// ── 3D 회전 큐브 주사위 (굴리기 애니메이션용) ─────────────────
function faceHtml(n, cls) {
  return `<div class="cube-face ${cls}"><span>${n}${n === 6 ? '<i></i>' : ''}</span></div>`;
}
export function rollingDie3D(finalVal, seat, idx) {
  return `<span class="cube-scene" style="--d:${idx}">
    <span class="cube ${seat} roll-to-${finalVal}">
      ${faceHtml(1, 'f1')}
      ${faceHtml(6, 'f6')}
      ${faceHtml(2, 'f2')}
      ${faceHtml(5, 'f5')}
      ${faceHtml(3, 'f3')}
      ${faceHtml(4, 'f4')}
    </span>
  </span>`;
}

// ── 토글 스위치 + 입체 리지드 노브 + 에메랄드 LED ─────────────
export const toggleSwitch = (on) => `<span class="sw ${on ? 'on' : ''}" aria-hidden="true">
  <span class="sw-led"></span>
  <span class="sw-knob"><i></i><i></i><i></i></span>
</span>`;

// ── 커피 컵 모양 홈 + 딱 맞는 흰색 커피 토큰 ─────────────────
export function coffeeCupWell(filled) {
  // 컵 본체 + 손잡이 실루엣이 홈과 토큰에 동일하게 적용되어 딱 맞게 들어감
  const cupOuter = 'M5 4 H24 V8 H28.5 C32.5 8 34.5 10.6 34.5 14 C34.5 17.4 32.5 20 28.5 20 H24 C23.2 24.4 19.6 27 14.5 27 C9.2 27 5 23.2 5 18 Z';
  const handleHole = 'M24 11 H27.8 C29.8 11 31 12.2 31 14 C31 15.8 29.8 17 27.8 17 H24 Z';
  return `<span class="cup-well-svg ${filled ? 'filled' : ''}" aria-hidden="true">
    <svg viewBox="0 0 38 30">
      <path d="${cupOuter}" class="cw-recess"/>
      <path d="${handleHole}" class="cw-hole"/>
      ${filled
        ? `<g class="cw-token">
            <path d="${cupOuter}" class="cw-tok-body"/>
            <path d="${handleHole}" class="cw-tok-hole"/>
            <path d="M8.5 8.5 H20.5" stroke="#fff" stroke-width="1.5" stroke-linecap="round" opacity=".8"/>
          </g>`
        : `<text x="14.5" y="18.2" class="cw-pm">±1</text>`}
    </svg>
  </span>`;
}

// ── 브러시드 티타늄 단차 커피 패널 배경 SVG ──────────────────
export const coffeePlateBg = `<svg class="coffee-plate-bg" viewBox="0 0 360 80" preserveAspectRatio="none" aria-hidden="true">
  <defs>
    <linearGradient id="cpMetal" x1="0" y1="0" x2="1" y2="0.18">
      <stop offset="0%" stop-color="#b7c0ca"/>
      <stop offset="22%" stop-color="#d7dfe8"/>
      <stop offset="48%" stop-color="#aeb8c3"/>
      <stop offset="74%" stop-color="#dce4ed"/>
      <stop offset="100%" stop-color="#a1acb7"/>
    </linearGradient>
    <linearGradient id="cpSheen" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#fff" stop-opacity=".42"/>
      <stop offset="45%" stop-color="#fff" stop-opacity="0"/>
      <stop offset="100%" stop-color="#1b222c" stop-opacity=".22"/>
    </linearGradient>
  </defs>
  <path d="M9 2 H66 Q73 2 77 9 L89 25 Q93 31 100 31 H351 Q358 31 358 38 V71 Q358 78 351 78 H9 Q2 78 2 71 V9 Q2 2 9 2 Z"
    fill="url(#cpMetal)" stroke="#e6ecf2" stroke-width="1.8" vector-effect="non-scaling-stroke"/>
  <path d="M9 2 H66 Q73 2 77 9 L89 25 Q93 31 100 31 H351 Q358 31 358 38 V71 Q358 78 351 78 H9 Q2 78 2 71 V9 Q2 2 9 2 Z"
    fill="url(#cpSheen)"/>
  <path d="M10 4 H65 Q71 4 75 10 L87 26 Q91 33 99 33 H350"
    fill="none" stroke="#fff" stroke-width="1.2" opacity=".72" vector-effect="non-scaling-stroke"/>
  <g stroke="#4b545f" stroke-width=".9">
    <circle cx="9.5" cy="10" r="3" fill="#8f99a4"/><path d="M7.8 8.3l3.4 3.4M11.2 8.3l-3.4 3.4" stroke-width=".75"/>
    <circle cx="9.5" cy="70" r="3" fill="#8f99a4"/><path d="M7.8 68.3l3.4 3.4M11.2 68.3l-3.4 3.4" stroke-width=".75"/>
    <circle cx="350" cy="39" r="3" fill="#8f99a4"/><path d="M348.3 37.3l3.4 3.4M351.7 37.3l-3.4 3.4" stroke-width=".75"/>
    <circle cx="350" cy="70" r="3" fill="#8f99a4"/><path d="M348.3 68.3l3.4 3.4M351.7 68.3l-3.4 3.4" stroke-width=".75"/>
  </g>
</svg>`;

// ── 아이콘 모음 ──────────────────────────────────────────────
export const icon = {
  reroll: `<svg viewBox="0 0 36 36" class="ic-reroll" aria-hidden="true">
    <circle cx="18" cy="18" r="16" fill="#222a34" stroke="#d5dce5" stroke-width="1.8"/>
    <path d="M18 5a13 13 0 0 1 11.5 7M30 18a12 12 0 0 1-11 12M6 18a12 12 0 0 1 7-11" fill="none" stroke="#f0b63a" stroke-width="2" stroke-linecap="round"/>
    <rect x="9" y="13" width="9" height="9" rx="2" fill="#2f70e4" stroke="#fff" stroke-width="1"/>
    <rect x="18" y="10" width="9" height="9" rx="2" fill="#f07522" stroke="#fff" stroke-width="1"/>
    <rect x="14" y="19" width="9" height="9" rx="2" fill="#e8eef5" stroke="#222a34" stroke-width="1"/>
    <circle cx="13.5" cy="17.5" r="1.2" fill="#fff"/><circle cx="22.5" cy="14.5" r="1.2" fill="#fff"/><circle cx="18.5" cy="23.5" r="1.2" fill="#222a34"/>
  </svg>`,
  radio: `<svg viewBox="0 0 28 28" class="ic-slot" aria-hidden="true">
    <path d="M6 15a8 8 0 0 1 16 0" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
    <rect x="4" y="14" width="4" height="7" rx="2" fill="currentColor"/>
    <rect x="20" y="14" width="4" height="7" rx="2" fill="currentColor"/>
    <path d="M22 20c0 2.5-2 4-5 4h-2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    <path d="M12 19l1-7h2l1 7M10.5 12h7" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>
  </svg>`,
  axis: `<svg viewBox="0 0 28 28" class="ic-slot" aria-hidden="true">
    <path d="M5 18L23 10" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="14" cy="14" r="2.6" fill="currentColor"/>
    <path d="M14 14l-1.5-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`,
  engine: `<svg viewBox="0 0 28 28" class="ic-slot" aria-hidden="true">
    <circle cx="14" cy="14" r="9.5" fill="none" stroke="currentColor" stroke-width="1.8"/>
    <circle cx="14" cy="14" r="2.6" fill="currentColor"/>
    <path d="M14 4.5v6.5M14 17v6.5M4.5 14h6.5M17 14h6.5M7.3 7.3l4.6 4.6M16.1 16.1l4.6 4.6M20.7 7.3l-4.6 4.6M11.9 16.1l-4.6 4.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
  </svg>`,
  coffeeSlot: `<svg viewBox="0 0 28 28" class="ic-slot" aria-hidden="true">
    <path d="M6 11h12v7a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
    <path d="M18 12.5h2.5a2.5 2.5 0 0 1 0 5H18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    <path d="M9.5 8c0-1.5 1-1.5 1-3M14 8c0-1.5 1-1.5 1-3" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
  </svg>`,
  fuel: `<svg viewBox="0 0 28 28" class="ic-slot" aria-hidden="true">
    <path d="M14 4c-3.5 5-7 8.5-7 13a7 7 0 0 0 14 0c0-4.5-3.5-8-7-13z" fill="currentColor" opacity=".85"/>
    <path d="M11.5 17a2.5 2.5 0 0 0 2.5 2.5" fill="none" stroke="#1e242c" stroke-width="1.8" stroke-linecap="round"/>
  </svg>`,
  planeGear: `<svg viewBox="0 0 46 38" class="ic-plane-hdr" aria-hidden="true">
    <path d="M23 2l2.4 9 14.6 7.5v3.2l-14.6-3.7v8.2l4.8 3.2v2.6L23 30l-7.2 2v-2.6l4.8-3.2V18L6 21.7v-3.2L20.6 11z" fill="none" stroke="#dde4ec" stroke-width="1.3" stroke-linejoin="round"/>
    <rect x="21.5" y="7.5" width="3" height="4.5" rx="1" fill="#4687f2"/>
    <rect x="16.8" y="17" width="3" height="5" rx="1" fill="#4687f2"/>
    <rect x="26.2" y="17" width="3" height="5" rx="1" fill="#4687f2"/>
  </svg>`,
  planeFlap: `<svg viewBox="0 0 46 38" class="ic-plane-hdr" aria-hidden="true">
    <path d="M23 2l2.4 9 14.6 7.5v3.2l-14.6-3.7v8.2l4.8 3.2v2.6L23 30l-7.2 2v-2.6l4.8-3.2V18L6 21.7v-3.2L20.6 11z" fill="none" stroke="#dde4ec" stroke-width="1.3" stroke-linejoin="round"/>
    <path d="M8 20.6l11-2.6v2.5L8 22.8zM38 20.6l-11-2.6v2.5l11 2.3z" fill="#f27a24"/>
  </svg>`,
  planeMini: `<svg viewBox="0 0 24 24" class="mini-plane" aria-hidden="true">
    <path d="M12 2l1.8 6.8 8.2 4.4v2.3l-8.2-2.2v5.4l2.8 2.1v1.8L12 21.4l-4.6 1.2v-1.8l2.8-2.1v-5.4L2 15.5v-2.3l8.2-4.4z"/>
  </svg>`,
  planeLand: `<svg viewBox="0 0 58 22" class="ic-land-plane" aria-hidden="true">
    <path d="M4 13l7-2 11-1 14-6 4 1-7 6h14c4 0 7 1.5 7 3.5S50 17 45 17H13l-9-2z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>
    <circle cx="24" cy="19.5" r="1.7" fill="currentColor"/><circle cx="29" cy="19.5" r="1.7" fill="currentColor"/><circle cx="44" cy="19.5" r="1.5" fill="currentColor"/>
  </svg>`,
  tower: `<svg viewBox="0 0 48 22" class="ic-tower" aria-hidden="true">
    <path d="M4 20h40M7 20V9h10v11M9 9L8 4h8l-1 5M12 4V1M19 20v-7h22v7M22 15h3v3h-3zM28 15h3v3h-3zM34 15h3v3h-3z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  windSmall: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h12a3 3 0 1 0-3-3M3 15h15a3 3 0 1 1-3 3M3 12h9"/></svg>`,
};

// ── 홈 커버용 단독 원형 자세계 ───────────────────────────────
export function horizonDial(tilt = 0) {
  const deg = Math.max(-3, Math.min(3, tilt)) * 24;
  const cx = 64; const cy = 64; const rOuter = 54;
  const notch = (step) => {
    const a = (step * 24 * Math.PI) / 180;
    const x = cx + Math.sin(a) * rOuter;
    const y = cy - Math.cos(a) * rOuter;
    if (Math.abs(step) === 3) {
      return `<text x="${x.toFixed(1)}" y="${(y + 3.5).toFixed(1)}" class="hz-x">✕</text>`;
    }
    // 안쪽 중심을 향해 가리키는 삼각형 (▼)
    return `<polygon points="0,3.8 3.4,-3 -3.4,-3" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${step * 24})" class="hz-tick ${step === 0 ? 'zero' : ''}"/>`;
  };
  return `<svg viewBox="0 0 128 128" class="horizon-svg" aria-hidden="true">
    <defs>
      <linearGradient id="hzSkyH" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#1e64b8"/><stop offset="65%" stop-color="#539ae0"/><stop offset="100%" stop-color="#b4d9f4"/></linearGradient>
      <linearGradient id="hzGndH" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#d2a460"/><stop offset="35%" stop-color="#a8793e"/><stop offset="100%" stop-color="#6e4a1f"/></linearGradient>
      <linearGradient id="hzGlsH" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#fff" stop-opacity=".35"/><stop offset="45%" stop-color="#fff" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity=".2"/></linearGradient>
      <clipPath id="hzClipH"><circle cx="64" cy="64" r="44"/></clipPath>
    </defs>
    <circle cx="64" cy="64" r="60" fill="#232830" stroke="#454e58" stroke-width="2"/>
    <circle cx="64" cy="64" r="47.5" fill="#15191f" stroke="#7d8690" stroke-width="1.5"/>
    ${[-3, -2, -1, 0, 1, 2, 3].map(notch).join('')}
    <g clip-path="url(#hzClipH)">
      <g style="transform-origin:64px 64px;transform:rotate(${deg}deg)">
        <rect x="10" y="10" width="108" height="54" fill="url(#hzSkyH)"/>
        <rect x="10" y="64" width="108" height="54" fill="url(#hzGndH)"/>
        <line x1="12" y1="64" x2="116" y2="64" stroke="#f4f8fc" stroke-width="1.2" opacity=".75"/>
        <polygon points="64,22 59,32 69,32" fill="#f3f7fc"/>
        <path d="M23 64l36-2.4v-9.5h2v9.5L105 64l-44 2.4-2 0z" fill="#f7f9fc" stroke="#2a3440" stroke-width=".7"/>
        <circle cx="64" cy="64" r="4.5" fill="#f7f9fc" stroke="#2a3440" stroke-width=".8"/>
      </g>
    </g>
    <circle cx="64" cy="64" r="44" fill="url(#hzGlsH)" stroke="#a3adb8" stroke-width="1.2"/>
  </svg>`;
}

// ── 항공기 자세지시계(짐벌 인클로저+피치 래더) + 완전 동심원 균등 슬롯 속도 아크 ──
export function horizonSpeedDial(s) {
  const deg = Math.max(-3, Math.min(3, s.tilt)) * 24;
  const blueT = blueThreshold(s); // 4..7
  const orangeT = orangeThreshold(s); // 8..12
  const sum = s.slots.eng.cap && s.slots.eng.cop ? s.slots.eng.cap + s.slots.eng.cop : 0;

  // 수평계와 속도 아크가 완벽한 동심원 중심 공유 (cx=132, cy=78)
  const cx = 132;
  const cy = 78;
  const hzOuter = 44;
  const hzNotchR = 39.5;
  const hzGlassR = 33.5;

  // 균등 간격 속도 아크: 반지름 95, 숫자 7이 정확히 6시 정중앙(90도), 14.6도 등간격
  const arcR = 95;
  const stepDeg = 14.6;
  const angForNum = (n) => 90 + (7 - n) * stepDeg; // 2=163도, 7=90도, 12=17도 (완전 좌우 대칭)
  const ptArc = (degVal, rad = arcR) => {
    const a = (degVal * Math.PI) / 180;
    return [cx + Math.cos(a) * rad, cy + Math.sin(a) * rad];
  };

  // 아크 본체 경로 (좌우 완전 대칭: 176도 ~ 4도 — 외곽 베젤 안에 깔끔하게 수납)
  const [sx, sy] = ptArc(176);
  const [ex, ey] = ptArc(4);

  // 2~12 전 구간에 균일한 깊이와 간격의 방사형 슬롯 트랙 배치 (1.5 ~ 12.5 총 12개)
  // 트랙 내폭(26px, ±13px) 안에 여유 있게 수납되도록 슬롯 길이 18.4px(±9.2px)로 정밀 제한
  const slotKeys = [1.5, 2.5, 3.5, 4.5, 5.5, 6.5, 7.5, 8.5, 9.5, 10.5, 11.5, 12.5];
  const recesses = slotKeys.map((nv) => {
    const degVal = angForNum(nv);
    const [x, y] = ptArc(degVal);
    const rot = degVal - 90;
    const isBlueDot = nv === 4.5;
    const isOrangeDot = nv === 8.5;
    const dot = isBlueDot
      ? '<circle cx="0" cy="0" r="2.6" class="arc-dot-blue"/>'
      : isOrangeDot
        ? '<circle cx="0" cy="0" r="2.6" class="arc-dot-orange"/>'
        : '';
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(1)})">
      <rect x="-3.1" y="-9.2" width="6.2" height="18.4" rx="1.6" class="arc-slot"/>
      ${dot}
    </g>`;
  }).join('');

  // 숫자 2..12 방사형 균등 배치 (트랙 정중앙)
  const nums = [];
  for (let n = 2; n <= 12; n++) {
    const [x, y] = ptArc(angForNum(n));
    const active = sum === n && !isFinalRound(s);
    const twoDigit = n >= 10 ? 'two' : '';
    nums.push(`${active ? `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="8.2" class="arc-hit"/>` : ''}
      <text x="${x.toFixed(1)}" y="${y.toFixed(1)}" dominant-baseline="central" class="arc-num ${twoDigit} ${active ? 'on' : ''}">${n}</text>`);
  }

  // 홈 내부에 흔들림 없이 정착된 입체적 직사각형 마커 (파랑/주황, 슬롯 18.4px 안에 17.6px로 깔끔 수납)
  const rectMarker = (slotKey, cls) => {
    const degVal = angForNum(slotKey);
    const [x, y] = ptArc(degVal);
    const rot = degVal - 90;
    return `<g class="arc-mk ${cls}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${rot.toFixed(1)})">
      <rect x="-3.0" y="-8.8" width="6.0" height="17.6" rx="1.4" class="mk-body"/>
      <rect x="-1.4" y="-7.0" width="1.8" height="14.0" rx=".9" class="mk-hi"/>
    </g>`;
  };

  // 자세계 롤 눈금 (안쪽으로 향하는 5개 삼각형 ▼ + 보조 눈금 + 빨간 X)
  const hzNotch = (step) => {
    const a = (step * 24 * Math.PI) / 180;
    const x = cx + Math.sin(a) * hzNotchR;
    const y = cy - Math.cos(a) * hzNotchR;
    if (Math.abs(step) === 3) {
      return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" dominant-baseline="central" class="hz-x">✕</text>`;
    }
    return `<polygon points="0,3.6 3.1,-2.6 -3.1,-2.6" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${step * 24})" class="hz-tick ${step === 0 ? 'zero' : ''}"/>`;
  };
  const minorTicks = [-36, -12, 12, 36].map((d) => {
    const a = (d * Math.PI) / 180;
    const x1 = cx + Math.sin(a) * (hzNotchR - 2);
    const y1 = cy - Math.cos(a) * (hzNotchR - 2);
    const x2 = cx + Math.sin(a) * (hzNotchR + 2.2);
    const y2 = cy - Math.cos(a) * (hzNotchR + 2.2);
    return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#aeb8c4" stroke-width="1" opacity=".7"/>`;
  }).join('');

  // 사각 모따기 짐벌 인클로저 + 4개 모서리 나사
  const enc = { x: cx - 50, y: cy - 49, w: 100, h: 98 };
  const screw = (sx0, sy0) => `<g transform="translate(${sx0} ${sy0})">
    <circle r="3.4" fill="#323942" stroke="#181d24" stroke-width="1"/>
    <circle r="2.3" fill="#5b6572"/>
    <path d="M-1.5-1.5l3 3M1.5-1.5l-3 3" stroke="#22272f" stroke-width=".85"/>
  </g>`;

  return `<svg viewBox="0 0 264 196" class="horizon-speed-svg" aria-hidden="true">
    <defs>
      <linearGradient id="hzSky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#195296"/><stop offset="58%" stop-color="#488cd2"/><stop offset="100%" stop-color="#a2d2f2"/>
      </linearGradient>
      <linearGradient id="hzGround" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#c49451"/><stop offset="40%" stop-color="#8f612d"/><stop offset="100%" stop-color="#533514"/>
      </linearGradient>
      <linearGradient id="hzGlass" x1="0.1" y1="0" x2="0.9" y2="1">
        <stop offset="0%" stop-color="#fff" stop-opacity=".38"/><stop offset="38%" stop-color="#fff" stop-opacity=".04"/><stop offset="100%" stop-color="#000" stop-opacity=".28"/>
      </linearGradient>
      <linearGradient id="encMetal" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#4c5561"/><stop offset="50%" stop-color="#353c46"/><stop offset="100%" stop-color="#252b33"/>
      </linearGradient>
      <linearGradient id="mkBlue" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#69a8ff"/><stop offset="50%" stop-color="#2f72eb"/><stop offset="100%" stop-color="#1846a8"/>
      </linearGradient>
      <linearGradient id="mkOrange" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ffb15c"/><stop offset="50%" stop-color="#f2741c"/><stop offset="100%" stop-color="#b44505"/>
      </linearGradient>
      <clipPath id="hzClip"><circle cx="${cx}" cy="${cy}" r="${hzGlassR}"/></clipPath>
    </defs>

    <path d="M${sx.toFixed(1)} ${sy.toFixed(1)} A${arcR} ${arcR} 0 0 0 ${ex.toFixed(1)} ${ey.toFixed(1)}" fill="none" stroke="#9aa5b2" stroke-width="34.5" stroke-linecap="round" opacity=".32"/>
    <path d="M${sx.toFixed(1)} ${sy.toFixed(1)} A${arcR} ${arcR} 0 0 0 ${ex.toFixed(1)} ${ey.toFixed(1)}" fill="none" stroke="#13171d" stroke-width="32" stroke-linecap="round"/>
    <path d="M${sx.toFixed(1)} ${sy.toFixed(1)} A${arcR} ${arcR} 0 0 0 ${ex.toFixed(1)} ${ey.toFixed(1)}" fill="none" stroke="#2a323e" stroke-width="26" stroke-linecap="round"/>
    <path d="M${sx.toFixed(1)} ${sy.toFixed(1)} A${arcR} ${arcR} 0 0 0 ${ex.toFixed(1)} ${ey.toFixed(1)}" fill="none" stroke="#4d5765" stroke-width="24.5" stroke-linecap="round" opacity=".16"/>
    ${recesses}
    ${nums.join('')}
    ${rectMarker(blueT + 0.5, 'blue')}
    ${rectMarker(orangeT + 0.5, 'orange')}

    <g class="gimbal-box">
      <path d="M${enc.x + 12} ${enc.y} H${enc.x + enc.w - 12} L${enc.x + enc.w} ${enc.y + 12} V${enc.y + enc.h - 12} L${enc.x + enc.w - 12} ${enc.y + enc.h} H${enc.x + 12} L${enc.x} ${enc.y + enc.h - 12} V${enc.y + 12} Z"
        fill="url(#encMetal)" stroke="#161a20" stroke-width="1.8"/>
      <path d="M${enc.x + 13} ${enc.y + 1.5} H${enc.x + enc.w - 13}" stroke="#8793a3" stroke-width="1" opacity=".55"/>
      ${screw(enc.x + 10, enc.y + 10)}
      ${screw(enc.x + enc.w - 10, enc.y + 10)}
      ${screw(enc.x + 10, enc.y + enc.h - 10)}
      ${screw(enc.x + enc.w - 10, enc.y + enc.h - 10)}
      <circle cx="${cx}" cy="${enc.y + enc.h - 8}" r="4.2" fill="#232830" stroke="#586372" stroke-width="1"/>
    </g>

    <circle cx="${cx}" cy="${cy}" r="${hzOuter}" fill="#171b22" stroke="#586372" stroke-width="1.6"/>
    <circle cx="${cx}" cy="${cy}" r="${hzGlassR + 2.4}" fill="#0f1318" stroke="#8591a0" stroke-width="1"/>
    ${minorTicks}
    ${[-3, -2, -1, 0, 1, 2, 3].map(hzNotch).join('')}

    <g clip-path="url(#hzClip)">
      <g id="horizon-rotor" style="transform-origin:${cx}px ${cy}px;transform:rotate(${deg}deg)">
        <rect x="${cx - 42}" y="${cy - 42}" width="84" height="42" fill="url(#hzSky)"/>
        <rect x="${cx - 42}" y="${cy}" width="84" height="42" fill="url(#hzGround)"/>
        <line x1="${cx - 38}" y1="${cy}" x2="${cx + 38}" y2="${cy}" stroke="#f5f9ff" stroke-width="1.3" opacity=".88"/>
        <g stroke="#fff" stroke-width=".95" opacity=".78">
          <line x1="${cx - 9}" y1="${cy - 15}" x2="${cx + 9}" y2="${cy - 15}"/>
          <line x1="${cx - 5}" y1="${cy - 7.5}" x2="${cx + 5}" y2="${cy - 7.5}"/>
          <line x1="${cx - 5}" y1="${cy + 7.5}" x2="${cx + 5}" y2="${cy + 7.5}"/>
          <line x1="${cx - 9}" y1="${cy + 15}" x2="${cx + 9}" y2="${cy + 15}"/>
          <line x1="${cx}" y1="${cy - 22}" x2="${cx}" y2="${cy + 22}" stroke-dasharray="1.5 2.5" opacity=".5"/>
        </g>
        <text x="${cx - 14}" y="${cy - 15}" dominant-baseline="central" class="hz-pl">10</text>
        <text x="${cx + 14}" y="${cy - 15}" dominant-baseline="central" class="hz-pl">10</text>
        <text x="${cx - 14}" y="${cy + 15}" dominant-baseline="central" class="hz-pl">10</text>
        <text x="${cx + 14}" y="${cy + 15}" dominant-baseline="central" class="hz-pl">10</text>
        <polygon points="${cx},${cy - 32} ${cx - 4},${cy - 24} ${cx + 4},${cy - 24}" fill="#f5f9ff"/>
        <path d="M${cx - 26} ${cy}h17l3 3.5l3-3.5h17" fill="none" stroke="#f7f9fc" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="${cx}" cy="${cy}" r="2.6" fill="#ffae3d" stroke="#222a34" stroke-width=".8"/>
      </g>
    </g>
    <circle cx="${cx}" cy="${cy}" r="${hzGlassR}" fill="url(#hzGlass)" stroke="#a3adb8" stroke-width="1.1"/>
    <path d="M${cx - 22} ${cy - 16}a26 26 0 0 1 32-11" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" opacity=".36"/>
  </svg>`;
}

// ── 수평 직선 브레이크 바 (입체 금속 프레임 + 4개 수직 홈 + 입체 빨강 마커) ──
export function brakeArc(s) {
  const bCnt = brakeCount(s); // 0, 1, 2, 3
  const sum = s.slots.eng.cap && s.slots.eng.cop ? s.slots.eng.cap + s.slots.eng.cop : 0;
  const numX = { 2: 44, 3: 79, 4: 110, 5: 145, 6: 176 };
  const notchX = [23, 61, 128, 197];
  const recesses = notchX.map((x, i) => `<g transform="translate(${x} 17)">
    <rect x="-3.6" y="-10.5" width="7.2" height="21" rx="1.8" class="arc-slot"/>
    ${i === 0 ? '<circle cx="0" cy="0" r="2.3" fill="#e54545" opacity=".9"/>' : ''}
  </g>`).join('');

  const nums = [2, 3, 4, 5, 6].map((n) => {
    const x = numX[n];
    const active = isFinalRound(s) && sum === n;
    return `${active ? `<circle cx="${x}" cy="17" r="8.4" class="arc-hit"/>` : ''}
      <text x="${x}" y="17" dominant-baseline="central" class="arc-num ${active ? 'on' : ''}">${n}</text>`;
  }).join('');

  const mx = notchX[bCnt];
  return `<svg viewBox="0 0 220 34" class="brake-bar-svg" aria-hidden="true">
    <defs>
      <linearGradient id="mkRed" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#ff6b6b"/><stop offset="50%" stop-color="#dc3232"/><stop offset="100%" stop-color="#961818"/>
      </linearGradient>
    </defs>
    <rect x="2" y="1" width="216" height="32" rx="16" fill="#46505c" opacity=".6"/>
    <rect x="4" y="2.5" width="212" height="29" rx="14.5" fill="#13171d" stroke="#5c6776" stroke-width="1.2"/>
    <rect x="7" y="5" width="206" height="24" rx="12" fill="#272f3a"/>
    ${recesses}
    ${nums}
    <g class="arc-mk red" transform="translate(${mx} 17)">
      <rect x="-3.3" y="-10" width="6.6" height="20" rx="1.5" class="mk-body"/>
      <rect x="-1.5" y="-8" width="2" height="16" rx="1" class="mk-hi"/>
    </g>
  </svg>`;
}

// ── 진입/고도 트랙 셀 렌더러 (상단 돌출부 + 계기판 상단 홈 창구 분리) ──
function approachCellHtml(s, i, highlightStep) {
  const ap = airportPos(s);
  const rel = i - s.pos + 1;
  const isNow = i === s.pos;
  const isAirport = i === ap;
  const cnt = s.approach[i];
  const hit = highlightStep > 0 && rel === highlightStep;
  const planesHtml = cnt > 0 ? `<span class="trk-planes">${icon.planeMini.repeat(cnt)}</span>` : '';
  return `<div class="trk-cell ${isNow ? 'now' : ''} ${isAirport ? 'airport' : ''} ${hit ? 'target' : ''}">
    <span class="trk-idx">${rel <= 6 ? rel : ''}</span>
    ${isAirport ? `<span class="trk-tower">${icon.tower}</span>` : ''}
    ${planesHtml}
    ${isNow && !isAirport && cnt === 0 ? '<span class="trk-cloud">☁</span>' : ''}
  </div>`;
}

function altitudeCellHtml(s, r) {
  const lv = levelById(s.level);
  const alt = ALTITUDES[r - 1];
  const who = starter(r);
  const isNow = r === s.round;
  const hasReroll = lv.rerolls.includes(r) && (r > s.round || s.phase === 'brief');
  const w = windOf(s, r);
  return `<div class="alt-cell ${who} ${isNow ? 'now' : ''}">
    <span class="alt-dir">${who === 'cap' ? '←' : '→'}</span>
    <span class="alt-val">${alt === 0 ? icon.planeLand : alt}</span>
    ${w ? `<span class="alt-wind">${w < 0 ? '←' : '→'}${Math.abs(w)}</span>` : ''}
    ${hasReroll ? `<span class="alt-rr">${icon.reroll}</span>` : ''}
  </div>`;
}

// ── 연속된 진입/고도 스트립 (상단 U자형 홈 안으로 끊김 없이 내려옴) ──
export function approachStripFull(s, highlightStep = 0) {
  const lv = levelById(s.level);
  const ap = airportPos(s);
  const cells = [];
  for (let i = ap; i >= s.pos; i--) cells.push(approachCellHtml(s, i, highlightStep));
  return `<div class="u-slot"><div class="strip approach tier-${lv.tier}">
    <div class="strip-cap"></div>
    <div class="strip-body">${cells.join('')}</div>
  </div></div>`;
}

export function altitudeStripFull(s) {
  const cells = [];
  for (let r = ALTITUDES.length; r >= s.round; r--) cells.push(altitudeCellHtml(s, r));
  return `<div class="u-slot"><div class="strip altitude">
    <div class="strip-cap alt-cap"><span class="bar-g"></span><span class="bar-y"></span></div>
    <div class="strip-body">${cells.join('')}</div>
  </div></div>`;
}

// ── 공항 카드 일러스트 (로비용) ──────────────────────────────
const AIRPORT_SCENE = {
  yul: `<rect width="120" height="72" fill="#82bce8"/><path d="M0 54h120v18H0z" fill="#3a526b"/>
    <path d="M12 54V32h14v22M30 54V24h18v30M54 54V38h12v16M86 54V22h8v32M82 22h16l-2-7H84z" fill="#21354a"/>
    <path d="M22 18l16-6 3 2-8 5 11-1 2 2-12 3-9 2-3-2 4-3z" fill="#fff"/>
    <circle cx="96" cy="14" r="6" fill="#fff8dc" opacity=".85"/>`,
  hnd: `<rect width="120" height="72" fill="#f0b68c"/><circle cx="60" cy="40" r="14" fill="#ffe6b5"/>
    <path d="M0 48h120v24H0z" fill="#2b5575"/><path d="M78 48L98 20l22 28z" fill="#3c5472"/><path d="M98 20l5 7-4-1-2 2-2-2-3 1z" fill="#fff"/>
    <path d="M16 24l18-5 2 2-10 4 12-1 2 2-15 3-7 1z" fill="#1e2d40"/>`,
  prg: `<rect width="120" height="72" fill="#68aee2"/><path d="M0 52q30-8 60 0t60 0v20H0z" fill="#46607a"/>
    <path d="M64 52V28h16v24M84 52V18h14v34M70 28l2-10 2 10M88 18l3-11 3 11" fill="#253b52"/>
    <path d="M18 18l17 7-1 3-9-2 6 8-3 1-7-7-5-1 1-3 5 1z" fill="#1c3552"/>`,
  kul: `<rect width="120" height="72" fill="#4f8bc2"/><path d="M0 56h120v16H0z" fill="#2c445c"/>
    <path d="M44 56V16l4-10 4 10v40M64 56V16l4-10 4 10v40M52 34h12v4H52z" fill="#dbe6f2"/>
    <path d="M16 56V40h20v16M82 56V36h22v20" fill="#23374d"/>`,
  lhr: `<rect width="120" height="72" fill="#92a7bc"/><path d="M0 52h120v20H0z" fill="#3b4957"/>
    <circle cx="30" cy="40" r="14" fill="none" stroke="#dde5ee" stroke-width="2"/><path d="M70 52V20h6v32M67 20h12l-2-8h-8zM86 52V32h18v20" fill="#263340"/>
    <path d="M8 22h32M48 16h26" stroke="#e8eef5" stroke-width="3" stroke-linecap="round" opacity=".6"/>`,
  pbh: `<rect width="120" height="72" fill="#89a8c9"/><path d="M-4 72L34 14l38 58z" fill="#3b536e"/>
    <path d="M44 72L86 10l40 62z" fill="#2c425a"/><path d="M34 14l9 14-6-2-4 4-3-4-4 2zM86 10l10 15-6-2-4 5-4-5-5 2z" fill="#f4f8fc"/>
    <path d="M18 36l16-4 2 2-9 3 10 0 1 2-12 2-6 1z" fill="#ffd97a"/>`,
};

export function airportCard(lv, stars = 0, cls = '') {
  const totalPlanes = lv.planes.reduce((a, b) => a + b, 0);
  const hasWind = lv.wind.some(Boolean);
  return `<span class="acard tier-${lv.tier} ${cls}">
    <span class="acard-top">
      <span class="acard-dot"></span>
      <b>${lv.code}</b>
      <span class="acard-name">${levelName(lv.id)}</span>
    </span>
    <span class="acard-mid">
      <svg viewBox="0 0 120 72" aria-hidden="true">${AIRPORT_SCENE[lv.art]}</svg>
      <span class="acard-meta">
        <span class="acard-badges">
          <span class="acard-chip">✈${totalPlanes}</span>
          ${hasWind ? `<span class="acard-chip">${icon.windSmall}</span>` : ''}
          ${lv.fuel ? `<span class="acard-chip">⛽${lv.fuel}</span>` : ''}
        </span>
        <span class="acard-rank" aria-label="${t('rank', { n: lv.rank })}">★${lv.rank}</span>
      </span>
    </span>
    ${stars ? `<span class="acard-stamp" role="img" aria-label="${t('deliveredLabel', { n: stars })}"><b>${t('delivered')}</b><i>${'★'.repeat(stars)}</i></span>` : ''}
  </span>`;
}
