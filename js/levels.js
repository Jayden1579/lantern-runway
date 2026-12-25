// 목적지(레벨) 목록. 이름과 설명은 i18n.js의 levels에 있다.
// 숫자만 바꾸면 난이도를 조절할 수 있다.
//  dist   : 활주로 끝까지의 칸 수
//  window : 활주로 길이(칸). 5라운드가 끝날 때 이 구간 안에 있어야 한다.
//  clouds : [칸, 두께]
//  wind   : 라운드별 바람. 음수 = 왼쪽으로, 양수 = 오른쪽으로 기운다.
//  peaks  : [칸, 높이] 그 칸에서는 고도가 높이보다 커야 한다.
export const ROUNDS = 6;

export const LEVELS = [
  {
    id: 'solseom', rank: 1,
    dist: 9, window: 2, clouds: [[3, 6], [6, 7]], wind: [0, 0, 0, 0, 0, 0],
    peaks: [], coffee: 1, feathers: 2, art: 'pine',
  },
  {
    id: 'angaegot', rank: 2,
    dist: 10, window: 2, clouds: [[2, 6], [4, 8], [6, 9], [8, 8]], wind: [0, 0, 0, 0, 0, 0],
    peaks: [], coffee: 1, feathers: 2, art: 'fog',
  },
  {
    id: 'baramgol', rank: 3,
    dist: 10, window: 2, clouds: [[3, 9], [5, 10], [8, 9]], wind: [2, -2, 3, -1, -3, 2],
    peaks: [], coffee: 0, feathers: 2, art: 'wind',
  },
  {
    id: 'seoritjae', rank: 3,
    dist: 10, window: 2, clouds: [[2, 9], [5, 8], [8, 10]], wind: [0, 2, -1, -2, 1, 0],
    peaks: [[4, 3], [5, 3], [6, 3]], coffee: 0, feathers: 2, art: 'peak',
  },
  {
    id: 'yuriman', rank: 4,
    dist: 9, window: 1, clouds: [[2, 7], [4, 9], [6, 9], [8, 9]], wind: [1, 2, -2, 2, -1, -2],
    peaks: [], coffee: 1, feathers: 1, art: 'bay',
  },
  {
    id: 'byeolttong', rank: 5,
    dist: 11, window: 1, clouds: [[2, 8], [4, 10], [8, 10], [10, 9]], wind: [-2, 3, -2, 1, 2, -3],
    peaks: [[5, 3], [6, 2]], coffee: 0, feathers: 1, art: 'star',
  },
];

export const levelById = (id) => LEVELS.find((l) => l.id === id) || LEVELS[0];
