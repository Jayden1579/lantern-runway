// 공항 시나리오(목적지) 및 특수 능력 목록. 이름과 설명은 i18n.js에 있다.
//  code    : IATA 공항 코드
//  tier    : 난이도 색상 (green / yellow / orange / red)
//  rank    : 난이도 별 수 (1~4)
//  planes  : 진입 트랙 각 칸의 비행기 수 (0 = 시작 구름 칸, 마지막 = 공항)
//  rerolls : 재굴림 토큰이 놓인 라운드 번호 (1 = 6000ft, 5 = 2000ft 등)
//  wind    : 라운드별 측풍 (0 = 없음, 음수 = 왼쪽, 양수 = 오른쪽)
//  fuel    : 연료 모듈 시작량 (0이면 연료 규칙 미사용)
//  coffee  : 시작 시 계기판에 놓인 커피 수
export const ROUNDS = 7;
export const ALTITUDES = [6000, 5000, 4000, 3000, 2000, 1000, 0];

export const ABILITIES = ['none', 'steering', 'mastery', 'adaptation', 'foresight'];

export const LEVELS = [
  {
    id: 'yul', code: 'YUL', engName: 'Montréal-Trudeau', tier: 'green', rank: 1,
    planes: [0, 0, 1, 2, 1, 3, 2],
    rerolls: [1, 5],
    wind: [0, 0, 0, 0, 0, 0, 0],
    fuel: 0, coffee: 0, art: 'yul',
  },
  {
    id: 'hnd', code: 'HND', engName: 'Tokyo Haneda', tier: 'green', rank: 1,
    planes: [0, 1, 1, 2, 2, 2, 2],
    rerolls: [1, 5],
    wind: [0, 0, 0, 0, 0, 0, 0],
    fuel: 0, coffee: 1, art: 'hnd',
  },
  {
    id: 'prg', code: 'PRG', engName: 'Prague Václav Havel', tier: 'yellow', rank: 2,
    planes: [0, 0, 1, 2, 2, 1, 3, 2],
    rerolls: [1, 5],
    wind: [0, 0, 1, 0, -1, 0, 0],
    fuel: 0, coffee: 1, art: 'prg',
  },
  {
    id: 'kul', code: 'KUL', engName: 'Kuala Lumpur', tier: 'yellow', rank: 2,
    planes: [0, 1, 2, 1, 2, 3, 2],
    rerolls: [1, 5],
    wind: [0, 0, 0, 0, 0, 0, 0],
    fuel: 20, coffee: 0, art: 'kul',
  },
  {
    id: 'lhr', code: 'LHR', engName: 'London Heathrow', tier: 'orange', rank: 3,
    planes: [0, 1, 2, 2, 2, 3, 3, 2],
    rerolls: [1, 5],
    wind: [0, 1, -1, 1, -1, 0, 0],
    fuel: 0, coffee: 1, art: 'lhr',
  },
  {
    id: 'pbh', code: 'PBH', engName: 'Paro International', tier: 'red', rank: 4,
    planes: [0, 1, 1, 2, 2, 2, 3, 3],
    rerolls: [1, 5],
    wind: [0, -1, 1, -1, 1, -1, 0],
    fuel: 20, coffee: 0, art: 'pbh',
  },
];

export const levelById = (id) => LEVELS.find((l) => l.id === id) || LEVELS[0];
export const abilityValid = (id) => (ABILITIES.includes(id) ? id : 'none');
