// 세 언어 문구. 세 사전의 키와 구조는 항상 같아야 한다 (tests/i18n.test.mjs가 검사).
export const LANGS = [['ko', '한국어'], ['ja', '日本語'], ['en', 'English']];
const abs = Math.abs;
const star = (ok) => (ok ? '★' : '☆');

// ── 한국어 ───────────────────────────────────────────────────
const ko = {
  title: '등불 활주로',
  desc: '기장과 부기장이 말없이 주사위를 배치해 비행기를 착륙시키는 2인 협력 게임',
  tagline: '기장(파랑)과 부기장(주황), 주사위 네 개씩.<br>7라운드 안에 공항에 안전하게 착륙하세요.',
  language: '언어',
  seat: { cap: '기장', cop: '부기장' },
  slot: {
    axis: '축', eng: '엔진',
    radCap: '무전', radCop0: '무전', radCop1: '무전',
    cup0: '집중', cup1: '집중', cup2: '집중', fuel: '연료',
    gear0: '랜딩기어 1/2', gear1: '랜딩기어 3/4', gear2: '랜딩기어 5/6',
    flap0: '플랩 1/2', flap1: '플랩 2/3', flap2: '플랩 4/5', flap3: '플랩 5/6',
    brk0: '브레이크 2', brk1: '브레이크 4', brk2: '브레이크 6',
  },
  levels: {
    yul: ['몬트리올 트뤼도', '기본 시나리오 · 맑은 하늘의 표준 진입'],
    hnd: ['도쿄 하네다', '초반부터 교통량이 고르게 분포한 해안 공항'],
    prg: ['프라하 바츨라프 하벨', '긴 진입 경로와 간헐적인 측풍'],
    kul: ['쿠알라룸푸르', '연료 게이지 관리가 필요한 열대 공항'],
    lhr: ['런던 히스로', '혼잡한 항공 교통과 반복되는 측풍'],
    pbh: ['파로 국제공항', '측풍과 연료 관리가 겹친 고난도 산악 공항'],
  },
  abilities: {
    none: ['없음 (기본)', '추가 특수 능력 없이 표준 규칙으로 비행합니다.'],
    steering: ['조종', '축에 같은 눈의 주사위 2개를 놓으면 즉시 커피 토큰 1개를 얻습니다.'],
    mastery: ['숙달', '엔진에 같은 눈의 주사위 2개를 놓으면 즉시 재굴림 토큰 1개를 얻습니다.'],
    adaptation: ['적응', '게임 중 1번, 각 플레이어는 아직 놓지 않은 주사위 1개를 뒤집을 수 있습니다 (1↔6, 2↔5, 3↔4).'],
    foresight: ['예측', '라운드마다 시작 플레이어는 1번째 주사위를 놓기 전에 주사위 1개를 다시 굴릴 수 있습니다.'],
  },
  // 홈
  rejoin: ({ code }) => `방 ${code}로 돌아가기`, create: '새 방 만들기 (온라인)', createLan: '같은 Wi-Fi 방 만들기 (내 폰이 서버)', codePh: '방 코드', codeLabel: '방 코드 네 자리', join: '합류',
  lanBadge: '같은 Wi-Fi 서버', lanAddr: ({ addr }) => `같은 Wi-Fi·핫스팟에서 QR 스캔 또는 ${addr}`, lanNoWifi: 'Wi-Fi 또는 모바일 핫스팟을 먼저 켜 주세요', lanFail: '로컬 서버를 시작하지 못했어요',
  noUrl: '아직 온라인 주소가 없어요. <b>js/config.js</b>에 Firebase 주소를 넣으면 두 폰으로 함께할 수 있어요.',
  solo: '혼자 연습', soloResume: '혼자 연습 이어서', howto: '게임 방법',
  album: ({ n, of }) => `착륙 완료 공항 ${n}/${of}`, albumEmpty: '안전하게 착륙하면 공항 스탬프를 모아요',
  // 연결
  badCode: '방 코드는 글자와 숫자 네 자리예요', connecting: ({ code }) => `방 ${code}에 연결하는 중…`, cancel: '취소',
  noRoom: '그 코드의 방이 없어요', denied: '방을 열 수 없어요. 보안 규칙을 확인해 주세요', noServer: '서버에 연결하지 못했어요',
  creating: '방을 만드는 중…', createFail: '방을 만들지 못했어요. Firebase 주소와 규칙을 확인해 주세요',
  raced: '상대가 먼저 움직였어요. 화면을 확인해 주세요', sendFail: '전송하지 못했어요. 연결을 확인해 주세요',
  full: '두 자리가 모두 차 있어요.<br>폰을 바꿨다면 내 자리를 이어받으세요.',
  take: ({ seat }) => `${ko.seat[seat]} 자리 이어받기`, takeBusy: ({ seat }) => `${ko.seat[seat]} 자리 이어받기 (접속 중)`,
  // 대기실
  leave: '나가기', soloDesc: '연습 짝이 옆자리에 앉아요. 짝도 여러분의 주사위는 보지 못해요.', roomCode: '방 코드', invite: '초대 링크 보내기',
  waiting: '기다리는 중', me: '나', botMate: '연습 짝', lostMate: '연결 끊김', mate: '짝', swap: '자리 바꾸기', dest: '공항 시나리오', abilityTitle: '특수 능력 (선택)',
  lvInfo: ({ lv }) => {
    const planes = lv.planes.reduce((a, b) => a + b, 0);
    return `난이도 ★${lv.rank} · 거리 ${lv.planes.length - 1}칸 · 비행기 ${planes}대${lv.wind.some(Boolean) ? ' · 측풍' : ''}${lv.fuel ? ` · 연료 ${lv.fuel}` : ''}${lv.coffee ? ` · 시작 커피 ${lv.coffee}` : ''}`;
  },
  rank: ({ n }) => `난이도 ${n}`, delivered: '착륙', deliveredLabel: ({ n }) => `착륙 완료, 별 ${n}개`, start: '비행 시작', startWait: '짝이 들어오면 시작해요',
  shareText: ({ code }) => `같이 비행해요. 방 코드 ${code}`, copied: '초대 링크를 복사했어요', tellCode: ({ code }) => `짝에게 방 코드 ${code}를 알려 주세요`,
  // 조종석 상단 / 상태
  menu: '메뉴', roundOf: ({ r, of, alt }) => `R${r}/${of} · ${alt ? `${alt}ft` : '착륙'}`,
  offline: '연결이 끊겼어요. 다시 잇는 중…', mateOffline: '짝의 연결을 기다리는 중…',
  talk: '전략 회의', quiet: '침묵 배치', rerollPhase: '재굴림 선택',
  myTurnPill: '내 차례', mateTurnPill: ({ seat }) => `${ko.seat[seat]} 차례`,
  tilt: ({ tilt }) => (tilt ? `${tilt < 0 ? '좌' : '우'} ${abs(tilt)}` : '수평'),
  windBadge: ({ w }) => (w ? `측풍 ${w < 0 ? '←' : '→'}${abs(w)}` : ''),
  fuelLabel: '연료', fuelBurnHint: ({ v }) => (v ? `이번 소모 -${v}` : '미배치 시 -6'),
  empty: '비어 있음', done: '완료', locked: '순서 대기',
  // 전략 회의 & 트레이
  briefLast: ({ b }) => `마지막 라운드(고도 0)! 엔진 합이 <b>${b} 이하</b>(브레이크 왼쪽)이고 수평·기어·플랩을 완료해야 합니다.`,
  briefGo: ({ rem, dist, planes }) => `공항까지 <b>${dist}칸</b> 남음 (하강 ${rem}회, 비행기 ${planes}대). 주사위 눈금 언급 없이 작전을 논의하세요.`,
  briefWind: ({ w }) => ` 이번 라운드 측풍 <b>${w < 0 ? '←' : '→'}${abs(w)}</b>.`,
  briefReroll: ' 굴리면 재굴림 토큰 +1을 얻습니다.',
  readyWait: '짝이 주사위를 굴릴 때까지 기다리는 중…', readyMate: '주사위 굴리기', ready: '주사위 굴리기',
  rerollPrompt: '다시 굴릴 주사위를 고르세요 (0개도 가능)', rerollWait: '짝의 재굴림 선택을 기다리는 중…',
  rerollConfirm: ({ n }) => (n ? `${n}개 다시 굴리기` : '바꾸지 않고 유지'),
  pickForesight: '예측 능력: 다시 굴릴 주사위 1개를 고르세요',
  costHint: ({ n, flip }) => `${flip ? '적응 뒤집기' : ''}${flip && n ? ' + ' : ''}${n ? `커피 ${n}개` : ''} · 칸으로 드래그하세요`,
  pickSlot: '주사위를 원하는 칸으로 드래그해서 올리세요',
  myTurn: '내 차례 · 주사위를 드래그해서 올리세요', mateTurn: ({ seat }) => `${ko.seat[seat]} 차례입니다`,
  place: '배치 확정', adaptBtn: '뒤집기', foresightBtn: '예측', rerollBtn: '재굴림',
  aDown: '커피 1개로 눈 1 내리기', aUp: '커피 1개로 눈 1 올리기', aAdapt: '적응 능력으로 주사위 뒤집기', aForesight: '예측 능력으로 1개 다시 굴리기', aReroll: '재굴림 토큰 사용',
  // 도움말 토스트
  help: {
    axis: '축 (필수): 두 주사위 차이만큼 높은 쪽으로 회전. X칸(±3)에 닿으면 스핀 패배!',
    eng: '엔진 (필수): 합이 파랑 왼쪽=0칸, 사이=1칸, 주황 오른쪽=2칸 전진. 마지막 라운드는 제동 판정!',
    radCap: '무전 (기장): 현재 위치를 1로 세어 주사위 숫자 칸의 비행기 1대 제거',
    radCop0: '무전 (부기장): 현재 위치를 1로 세어 주사위 숫자 칸의 비행기 1대 제거',
    radCop1: '무전 (부기장): 현재 위치를 1로 세어 주사위 숫자 칸의 비행기 1대 제거',
    cup0: '집중 (공용): 커피 +1 (최대 3). 커피 1개로 눈 ±1 조절 (1↔6 불가)',
    cup1: '집중 (공용): 커피 +1 (최대 3). 커피 1개로 눈 ±1 조절 (1↔6 불가)',
    cup2: '집중 (공용): 커피 +1 (최대 3). 커피 1개로 눈 ±1 조절 (1↔6 불가)',
    fuel: '연료 (공용): 배치한 주사위 눈만큼만 연료 소모 (미배치 시 -6)',
    gear0: '랜딩기어 1/2 (기장): 1 또는 2. 초록빛 ON, 파랑 마커 +1',
    gear1: '랜딩기어 3/4 (기장): 3 또는 4. 초록빛 ON, 파랑 마커 +1',
    gear2: '랜딩기어 5/6 (기장): 5 또는 6. 초록빛 ON, 파랑 마커 +1',
    flap0: '플랩 1/2 (부기장, 순서대로): 1 또는 2. 초록빛 ON, 주황 마커 +1',
    flap1: '플랩 2/3 (부기장, 순서대로): 2 또는 3. 초록빛 ON, 주황 마커 +1',
    flap2: '플랩 4/5 (부기장, 순서대로): 4 또는 5. 초록빛 ON, 주황 마커 +1',
    flap3: '플랩 5/6 (부기장, 순서대로): 5 또는 6. 초록빛 ON, 주황 마커 +1',
    brk0: '브레이크 2 (기장, 순서대로): 2. 빨강 마커 이동 (제동력 2)',
    brk1: '브레이크 4 (기장, 순서대로): 4. 빨강 마커 이동 (제동력 4)',
    brk2: '브레이크 6 (기장, 순서대로): 6. 빨강 마커 이동 (제동력 6)',
    reroll: '재굴림 토큰: 언제든 사용해 두 플레이어 모두 남은 주사위를 원하는 만큼 다시 굴립니다',
  },
  // 불가 사유
  whyPhase: '지금은 주사위를 놓을 수 없어요',
  whyMust: ({ slots }) => `남은 주사위는 필수 칸(${slots.map((k) => ko.slot[k]).join('·')})에 놓아야 해요`,
  whyUsed: '이번 라운드에 이미 사용된 칸이에요',
  whyCapOnly: '기장(파랑)만 놓을 수 있어요', whyCopOnly: '부기장(주황)만 놓을 수 있어요',
  whyGearSeat: '랜딩 기어는 기장만 조작해요', whyGearDone: '이미 초록빛이 켜졌어요',
  whyFlapSeat: '플랩은 부기장만 조작해요', whyFlapDone: '이미 초록빛이 켜졌어요', whyFlapOrder: '플랩은 위에서부터 순서대로 켜야 해요',
  whyBrakeSeat: '브레이크는 기장만 조작해요', whyBrakeDone: '이미 초록빛이 켜졌어요', whyBrakeOrder: '브레이크는 왼쪽(2→4→6)부터 순서대로 켜야 해요',
  whyNeed: ({ need }) => `이 칸에는 ${need} 눈만 놓을 수 있어요`,
  // 배치 전 미리보기
  pvAxisWait: ({ seat }) => `${ko.seat[seat]}도 놓으면 차이만큼 회전해요`,
  pvAxis: ({ tilt, crash }) => `축 → ${ko.tilt({ tilt })}${crash ? ' — 스핀 패배!' : ''}`,
  pvEngWait: ({ seat }) => `${ko.seat[seat]}의 눈과 더해 속도/제동이 계산돼요`,
  pvLand: ({ speed, brake, ok }) => `착륙 속도 ${speed} vs 브레이크 ${brake} — ${ok ? '제동 성공!' : '속도 초과!'}`,
  pvEng: ({ speed, steps, over, hit }) => `속도 ${speed} → ${steps}칸 전진${over ? ' — 공항 초과!' : hit ? ' — 비행기 충돌!' : ''}`,
  pvRadioHit: ({ step, left }) => `${step}번 칸 비행기 1대 제거 (남음 ${left})`,
  pvRadioMiss: ({ step }) => `${step}번 칸에 제거할 비행기가 없어요`,
  pvCupFull: '커피가 이미 3개로 가득해요 (배치만 진행)',
  pvCup: ({ n }) => `커피 ${n}개가 돼요`,
  pvFuel: ({ v, left }) => `이번 라운드 연료 -${v} (예상 잔량 ${left})`,
  pvGear: ({ label, blue }) => `랜딩기어 ${label} ON · 파랑 마커 → ${blue}~${blue + 1}`,
  pvFlap: ({ label, orange }) => `플랩 ${label} ON · 주황 마커 → ${orange}~${orange + 1}`,
  pvBrake: ({ label, brake }) => `브레이크 ${label} ON · 제동력 → ${brake}`,
  // 이벤트 로그
  evGainReroll: ({ n }) => `재굴림 토큰 획득 (보유 ${n})`,
  evRerollStart: ({ seat }) => `${ko.seat[seat]}이 재굴림 토큰을 사용했어요`,
  evRerollPick: ({ seat, n }) => `${ko.seat[seat]} ${n ? `${n}개 재굴림` : '유지'}`,
  evForesight: ({ seat }) => `${ko.seat[seat]}이 예측 능력으로 1개 재굴림`,
  evAxis: ({ tilt }) => `축 → ${ko.tilt({ tilt })}`,
  evAbilityCoffee: ({ n }) => `조종 능력 발동! 커피 ${n}개`,
  evAbilityReroll: ({ n }) => `숙달 능력 발동! 재굴림 ${n}개`,
  evLandSpeed: ({ speed, brake }) => `최종 속도 ${speed} (브레이크 ${brake})`,
  evAdvance: ({ speed, steps }) => `속도 ${speed} → ${steps}칸 전진`,
  evRadioHit: ({ step, left }) => `무전 ${step}번 칸 비행기 제거 (남음 ${left})`,
  evRadioMiss: ({ step }) => `무전 ${step}번 칸 비행기 없음`,
  evCoffee: ({ n }) => `커피 ${n}개`, evCoffeeFull: '커피 가득(3/3)',
  evFuelSlot: ({ v }) => `연료 소모 -${v}로 절감`,
  evFuelBurn: ({ burn, left }) => `연료 -${burn} (잔량 ${left})`,
  evGear: ({ label, blue }) => `기어 ${label} ON · 파랑 ${blue}~${blue + 1}`,
  evFlap: ({ label, orange }) => `플랩 ${label} ON · 주황 ${orange}~${orange + 1}`,
  evBrake: ({ label, brake }) => `브레이크 ${label} ON · 제동 ${brake}`,
  // 종료 / 승리 체크리스트
  endSpin: '축 디스크가 X칸에 닿아 스핀으로 추락했어요',
  endOver: '공항을 지나쳐 버렸어요',
  endCollide: '진입 트랙의 다른 비행기와 충돌했어요',
  endShort: '고도가 0이 되었는데 공항에 도착하지 못해 불시착했어요',
  endTraffic: '진입 트랙에 다른 비행기가 남아 있어요',
  endGear: '모든 랜딩 기어의 초록빛이 켜지지 않았어요',
  endFlaps: '모든 플랩의 초록빛이 켜지지 않았어요',
  endTilt: '축 디스크가 수평이 아닌 상태로 착륙했어요',
  endFast: '최종 속도가 브레이크 마커보다 높아 멈추지 못했어요',
  endFuel: '연료가 모두 떨어졌어요',
  won: ({ name }) => `${name} 안전 착륙 성공!`, lost: '착륙에 실패했어요',
  starsLine: ({ brakes, spare }) => `★ 착륙 성공 · ${star(brakes)} 여유 제동/커피 · ${star(spare)} 완벽한 운항`,
  check: {
    planes: '진입 트랙 비행기 없음',
    gear: '랜딩 기어 3개 ON',
    flaps: '플랩 4개 ON',
    axis: '축 디스크 수평',
    speed: '최종 속도 ≤ 브레이크',
    fuel: '연료 잔량 > 0',
  },
  result: '결과 보기', again: '다시 비행하기', otherDest: '다른 공항 고르기', view: '계기판 보기',
  roomTitle: ({ code }) => `방 ${code}`, endFlight: '비행 끝내고 대기실로', resume: '계속하기', close: '닫기',
  settings: '설정', appUpdate: '앱 업데이트', updateCheck: '업데이트 확인', updateInstall: ({ v }) => `v${v} 설치`,
  updateBusy: '확인 중…', updateReady: ({ v }) => `새 버전 v${v} 설치 준비 완료`, updateHint: '새 버전을 확인하고 바로 설치할 수 있어요.',
  rules: `<p>두 플레이어가 <b>기장(파랑)</b>과 <b>부기장(주황)</b>이 되어 7라운드 안에 비행기를 공항에 안전하게 착륙시키는 협력 게임입니다.</p>
    <h3>라운드 진행 (3단계)</h3>
    <ol>
      <li><b>전략 회의 및 주사위 굴리기:</b> 전진 거리나 비행기 제거 전략을 논의합니다(주사위 눈금 언급 금지). 준비되면 각자 4개를 굴리고, 이후 라운드 끝까지 대화는 금지됩니다.</li>
      <li><b>주사위 배치:</b> 현재 고도 테두리 색(파랑=기장, 주황=부기장)부터 번갈아 1개씩 배치합니다. 느낌표(<b>!</b>) 표시된 필수 칸(축·엔진)은 반드시 채워야 합니다.</li>
      <li><b>라운드 종료:</b> 8개를 모두 놓으면 고도가 1칸 내려갑니다. 고도가 0이 될 때 공항에 도착하지 못하면 불시착 패배합니다.</li>
    </ol>
    <h3>계기판 행동 칸</h3>
    <dl>
      <dt>축 (필수!)</dt><dd>두 눈이 같으면 유지, 다르면 차이만큼 높은 쪽으로 회전합니다. X칸(±3)에 닿으면 스핀으로 즉시 패배합니다.</dd>
      <dt>엔진 (필수!)</dt><dd>두 눈의 합이 파랑 마커 왼쪽이면 0칸, 두 마커 사이면 1칸, 주황 마커 오른쪽이면 2칸 전진합니다. 비행기와 충돌하거나 공항을 지나치면 즉시 패배합니다.</dd>
      <dt>무전</dt><dd>현재 위치를 1로 세어 주사위 숫자 칸의 비행기 1대를 제거합니다 (기장 1칸, 부기장 2칸).</dd>
      <dt>랜딩 기어</dt><dd>기장 전용(1/2, 3/4, 5/6 순서 무관). 초록빛을 켜고 파랑 공기역학 마커를 오른쪽으로 1칸 옮깁니다.</dd>
      <dt>플랩</dt><dd>부기장 전용(1/2→2/3→4/5→5/6 위에서 순서대로). 초록빛을 켜고 주황 마커를 오른쪽으로 1칸 옮깁니다.</dd>
      <dt>브레이크</dt><dd>기장 전용(2→4→6 왼쪽부터 순서대로). 초록빛을 켜고 빨강 브레이크 마커를 오른쪽으로 옮깁니다.</dd>
      <dt>집중 (커피)</dt><dd>공용 3칸. 커피 +1(최대 3). 커피 1개로 누구나 주사위 눈을 ±1 조절합니다(1↔6 변경 불가, 다음 라운드 유지).</dd>
      <dt>재굴림 토큰</dt><dd>6000/2000ft에서 획득. 라운드 중 언제든 사용해 두 사람 모두 남은 주사위를 원하는 만큼 다시 굴립니다.</dd>
    </dl>
    <h3>마지막 라운드 &amp; 최종 승리 조건</h3>
    <p>고도 0 · 공항 위치에서 마지막 라운드를 진행하며, 이때 엔진은 전진 대신 <b>제동</b>으로 계산됩니다. 아래 4가지를 모두 충족하면 승리!</p>
    <ul>
      <li>진입 트랙에 다른 비행기가 남아 있지 않을 것</li>
      <li>모든 랜딩 기어(3)와 플랩(4)의 초록빛이 켜져 있을 것 (브레이크는 필수 아님)</li>
      <li>축 디스크가 수평(0)일 것</li>
      <li>최종 엔진 속도가 빨간색 브레이크 마커 왼쪽(이하)일 것</li>
    </ul>`,
};

// ── 日本語 ───────────────────────────────────────────────────
const ja = {
  title: '灯火の滑走路',
  desc: '機長と副操縦士が無言でサイコロを配置し、旅客機を着陸させる2人協力ゲーム',
  tagline: '機長(青)と副操縦士(橙)、サイコロ4個ずつ。<br>7ラウンド以内に空港へ安全に着陸しましょう。',
  language: '言語',
  seat: { cap: '機長', cop: '副操縦士' },
  slot: {
    axis: '傾き', eng: 'エンジン',
    radCap: '無線', radCop0: '無線', radCop1: '無線',
    cup0: '集中', cup1: '集中', cup2: '集中', fuel: '燃料',
    gear0: '車輪 1/2', gear1: '車輪 3/4', gear2: '車輪 5/6',
    flap0: 'フラップ 1/2', flap1: 'フラップ 2/3', flap2: 'フラップ 4/5', flap3: 'フラップ 5/6',
    brk0: 'ブレーキ 2', brk1: 'ブレーキ 4', brk2: 'ブレーキ 6',
  },
  levels: {
    yul: ['モントリオール・トルドー', '基本シナリオ・標準アプローチ'],
    hnd: ['東京・羽田', '交通量が均等に並ぶ海辺の空港'],
    prg: ['プラハ・ヴァーツラフ・ハヴェル', '長いアプローチと時折の横風'],
    kul: ['クアラルンプール', '燃料管理が求められる熱帯の空港'],
    lhr: ['ロンドン・ヒースロー', '過密な交通量と連続する横風'],
    pbh: ['パロ国際空港', '横風と燃料管理が重なる高難度空港'],
  },
  abilities: {
    none: ['なし（基本）', '特殊能力なしの標準ルールで飛行します。'],
    steering: ['操縦', '傾きに同じ目のサイコロ2個を置くと、即座にコーヒー1個を得ます。'],
    mastery: ['熟達', 'エンジンに同じ目のサイコロ2個を置くと、即座に振り直しトークン1個を得ます。'],
    adaptation: ['適応', 'ゲーム中1回、各プレイヤーは未配置のサイコロ1個を裏返せます（1↔6、2↔5、3↔4）。'],
    foresight: ['予測', '毎ラウンド、先手プレイヤーは1個目を置く前にサイコロ1個を振り直せます。'],
  },
  rejoin: ({ code }) => `部屋 ${code} に戻る`, create: '部屋を作る（オンライン）', createLan: '同じWi-Fiで部屋を作る（端末サーバー）', codePh: '部屋コード', codeLabel: '4文字の部屋コード', join: '参加',
  lanBadge: 'ローカルWi-Fiサーバー', lanAddr: ({ addr }) => `同じWi-Fi/テザリングでQR読み取り、または ${addr}`, lanNoWifi: 'Wi-Fiまたはテザリングをオンにしてください', lanFail: 'ローカルサーバーを起動できませんでした',
  noUrl: 'オンライン用のアドレスがありません。<b>js/config.js</b> に Firebase のアドレスを設定してください。',
  solo: 'ひとりで練習', soloResume: '練習の続き', howto: '遊び方',
  album: ({ n, of }) => `着陸済み空港 ${n}/${of}`, albumEmpty: '安全に着陸すると空港スタンプが集まります',
  badCode: '部屋コードは英数字4文字です', connecting: ({ code }) => `部屋 ${code} に接続中…`, cancel: 'キャンセル',
  noRoom: 'そのコードの部屋はありません', denied: '部屋を開けません。セキュリティルールを確認してください', noServer: 'サーバーに接続できませんでした',
  creating: '部屋を作成中…', createFail: '部屋を作れませんでした。Firebase の設定を確認してください',
  raced: '相手が先に動きました。画面を確認してください', sendFail: '送信できませんでした。接続を確認してください',
  full: '席がふたつとも埋まっています。<br>スマホを替えた場合は席を引き継いでください。',
  take: ({ seat }) => `${ja.seat[seat]}の席を引き継ぐ`, takeBusy: ({ seat }) => `${ja.seat[seat]}の席を引き継ぐ（接続中）`,
  leave: '退出', soloDesc: '練習相手が隣に座ります。相手からもあなたのサイコロは見えません。', roomCode: '部屋コード', invite: '招待リンクを送る',
  waiting: '待機中', me: '自分', botMate: '練習相手', lostMate: '接続切れ', mate: '相手', swap: '席を入れ替える', dest: '空港シナリオ', abilityTitle: '特殊能力（任意）',
  lvInfo: ({ lv }) => {
    const planes = lv.planes.reduce((a, b) => a + b, 0);
    return `難易度★${lv.rank}・距離${lv.planes.length - 1}マス・他機${planes}機${lv.wind.some(Boolean) ? '・横風' : ''}${lv.fuel ? `・燃料${lv.fuel}` : ''}${lv.coffee ? `・初期珈琲${lv.coffee}` : ''}`;
  },
  rank: ({ n }) => `難易度${n}`, delivered: '着陸', deliveredLabel: ({ n }) => `着陸完了、星${n}つ`, start: 'フライト開始', startWait: '相手が来たら開始できます',
  shareText: ({ code }) => `一緒に飛びましょう。部屋コード ${code}`, copied: '招待リンクをコピーしました', tellCode: ({ code }) => `相手に部屋コード ${code} を伝えてください`,
  menu: 'メニュー', roundOf: ({ r, of, alt }) => `R${r}/${of}・${alt ? `${alt}ft` : '着陸'}`,
  offline: '接続が切れました。再接続中…', mateOffline: '相手の接続を待っています…',
  talk: '作戦会議', quiet: '無言配置', rerollPhase: '振り直し選択',
  myTurnPill: 'あなたの番', mateTurnPill: ({ seat }) => `${ja.seat[seat]}の番`,
  tilt: ({ tilt }) => (tilt ? `${tilt < 0 ? '左' : '右'} ${abs(tilt)}` : '水平'),
  windBadge: ({ w }) => (w ? `横風 ${w < 0 ? '←' : '→'}${abs(w)}` : ''),
  fuelLabel: '燃料', fuelBurnHint: ({ v }) => (v ? `消費 -${v}` : '未配置 -6'),
  empty: '空き', done: '完了', locked: '順番待ち',
  briefLast: ({ b }) => `最終ラウンド(高度0)！エンジン合計が<b>${b}以下</b>で水平・車輪・フラップ完了なら勝利です。`,
  briefGo: ({ rem, dist, planes }) => `空港まで<b>${dist}マス</b>（残り降下${rem}回、他機${planes}機）。出目に触れず作戦を相談してください。`,
  briefWind: ({ w }) => ` 今ラウンドの横風<b>${w < 0 ? '←' : '→'}${abs(w)}</b>。`,
  briefReroll: ' 振ると振り直しトークン+1を獲得します。',
  readyWait: '相手が振るのを待っています…', readyMate: 'サイコロを振る', ready: 'サイコロを振る',
  rerollPrompt: '振り直すサイコロを選んでください（0個も可）', rerollWait: '相手の選択を待っています…',
  rerollConfirm: ({ n }) => (n ? `${n}個を振り直す` : 'そのまま維持'),
  pickForesight: '予測能力：振り直すサイコロを1個選んでください',
  costHint: ({ n, flip }) => `${flip ? '適応で裏返し' : ''}${flip && n ? '＋' : ''}${n ? `コーヒー${n}個` : ''}・マスへドラッグ`,
  pickSlot: 'サイコロをマスへドラッグして配置',
  myTurn: 'あなたの番・サイコロをドラッグして配置', mateTurn: ({ seat }) => `${ja.seat[seat]}の番です`,
  place: '配置を確定', adaptBtn: '裏返す', foresightBtn: '予測', rerollBtn: '振り直し',
  aDown: 'コーヒー1個で目を1下げる', aUp: 'コーヒー1個で目を1上げる', aAdapt: '適応能力で裏返す', aForesight: '予測能力で1個振り直す', aReroll: '振り直しトークンを使う',
  help: {
    axis: '傾き（必須）：2個の差だけ大きい側へ回転。X(±3)に達するとスピン敗北！',
    eng: 'エンジン（必須）：青マーカー左=0マス、間=1マス、橙右=2マス前進。最終Rは制動判定！',
    radCap: '無線（機長）：現在地を1として出目のマスの他機を1機除去',
    radCop0: '無線（副操縦士）：現在地を1として出目のマスの他機を1機除去',
    radCop1: '無線（副操縦士）：現在地を1として出目のマスの他機を1機除去',
    cup0: '集中（共用）：コーヒー+1（最大3）。1個で出目を±1変更（1↔6不可）',
    cup1: '集中（共用）：コーヒー+1（最大3）。1個で出目を±1変更（1↔6不可）',
    cup2: '集中（共用）：コーヒー+1（最大3）。1個で出目を±1変更（1↔6不可）',
    fuel: '燃料（共用）：置いた目の分だけ燃料消費（未配置なら-6）',
    gear0: 'ランディングギア 1/2（機長）：1か2。緑ランプ点灯、青マーカー+1',
    gear1: 'ランディングギア 3/4（機長）：3か4。緑ランプ点灯、青マーカー+1',
    gear2: 'ランディングギア 5/6（機長）：5か6。緑ランプ点灯、青マーカー+1',
    flap0: 'フラップ 1/2（副操縦士・上から順）：1か2。緑ランプ点灯、橙マーカー+1',
    flap1: 'フラップ 2/3（副操縦士・上から順）：2か3。緑ランプ点灯、橙マーカー+1',
    flap2: 'フラップ 4/5（副操縦士・上から順）：4か5。緑ランプ点灯、橙マーカー+1',
    flap3: 'フラップ 5/6（副操縦士・上から順）：5か6。緑ランプ点灯、橙マーカー+1',
    brk0: 'ブレーキ 2（機長・左から順）：2。赤マーカー移動（制動力2）',
    brk1: 'ブレーキ 4（機長・左から順）：4。赤マーカー移動（制動力4）',
    brk2: 'ブレーキ 6（機長・左から順）：6。赤マーカー移動（制動力6）',
    reroll: '振り直しトークン：いつでも使用でき、両者が残りのサイコロを好きなだけ振り直します',
  },
  whyPhase: '今はサイコロを置けません',
  whyMust: ({ slots }) => `残りのサイコロは必須マス（${slots.map((k) => ja.slot[k]).join('・')}）に置く必要があります`,
  whyUsed: 'このラウンドではすでに使われています',
  whyCapOnly: '機長（青）のみ配置できます', whyCopOnly: '副操縦士（橙）のみ配置できます',
  whyGearSeat: '車輪は機長のみ操作できます', whyGearDone: 'すでに緑ランプが点灯しています',
  whyFlapSeat: 'フラップは副操縦士のみ操作できます', whyFlapDone: 'すでに緑ランプが点灯しています', whyFlapOrder: 'フラップは上から順に点灯させます',
  whyBrakeSeat: 'ブレーキは機長のみ操作できます', whyBrakeDone: 'すでに緑ランプが点灯しています', whyBrakeOrder: 'ブレーキは左（2→4→6）から順に点灯させます',
  whyNeed: ({ need }) => `このマスは ${need} の目のみ配置できます`,
  pvAxisWait: ({ seat }) => `${ja.seat[seat]}も置くと差のぶんだけ傾きます`,
  pvAxis: ({ tilt, crash }) => `傾き → ${ja.tilt({ tilt })}${crash ? ' — スピン墜落！' : ''}`,
  pvEngWait: ({ seat }) => `${ja.seat[seat]}の目と合計して速度/制動を計算します`,
  pvLand: ({ speed, brake, ok }) => `着陸速度 ${speed} vs ブレーキ ${brake} — ${ok ? '停止成功！' : '速度超過！'}`,
  pvEng: ({ speed, steps, over, hit }) => `速度 ${speed} → ${steps}マス前進${over ? ' — 空港通過！' : hit ? ' — 他機と衝突！' : ''}`,
  pvRadioHit: ({ step, left }) => `${step}番目のマスの他機を1機除去（残り${left}）`,
  pvRadioMiss: ({ step }) => `${step}番目のマスに他機はありません`,
  pvCupFull: 'コーヒーは満タン(3)です（配置のみ）',
  pvCup: ({ n }) => `コーヒーが${n}個になります`,
  pvFuel: ({ v, left }) => `今ラウンド燃料 -${v}（残り予想 ${left}）`,
  pvGear: ({ label, blue }) => `車輪 ${label} 点灯・青マーカー → ${blue}~${blue + 1}`,
  pvFlap: ({ label, orange }) => `フラップ ${label} 点灯・橙マーカー → ${orange}~${orange + 1}`,
  pvBrake: ({ label, brake }) => `ブレーキ ${label} 点灯・制動力 → ${brake}`,
  evGainReroll: ({ n }) => `振り直しトークン獲得（所持 ${n}）`,
  evRerollStart: ({ seat }) => `${ja.seat[seat]}が振り直しトークンを使用`,
  evRerollPick: ({ seat, n }) => `${ja.seat[seat]} ${n ? `${n}個振り直し` : '維持'}`,
  evForesight: ({ seat }) => `${ja.seat[seat]}が予測能力で1個振り直し`,
  evAxis: ({ tilt }) => `傾き → ${ja.tilt({ tilt })}`,
  evAbilityCoffee: ({ n }) => `操縦能力発動！コーヒー ${n}個`,
  evAbilityReroll: ({ n }) => `熟達能力発動！振り直し ${n}個`,
  evLandSpeed: ({ speed, brake }) => `最終速度 ${speed}（ブレーキ ${brake}）`,
  evAdvance: ({ speed, steps }) => `速度 ${speed} → ${steps}マス前進`,
  evRadioHit: ({ step, left }) => `無線 ${step}番マス他機除去（残り${left}）`,
  evRadioMiss: ({ step }) => `無線 ${step}番マス他機なし`,
  evCoffee: ({ n }) => `コーヒー ${n}個`, evCoffeeFull: 'コーヒー満タン(3/3)',
  evFuelSlot: ({ v }) => `燃料消費を -${v} に節約`,
  evFuelBurn: ({ burn, left }) => `燃料 -${burn}（残り ${left}）`,
  evGear: ({ label, blue }) => `車輪 ${label} ON・青 ${blue}~${blue + 1}`,
  evFlap: ({ label, orange }) => `フラップ ${label} ON・橙 ${orange}~${orange + 1}`,
  evBrake: ({ label, brake }) => `ブレーキ ${label} ON・制動 ${brake}`,
  endSpin: '傾きがXに達しスピンして墜落しました',
  endOver: '空港を通り過ぎてしまいました',
  endCollide: 'アプローチ上の他機と衝突しました',
  endShort: '高度0で空港に届かず不時着しました',
  endTraffic: 'アプローチ上に他機が残っています',
  endGear: 'すべてのランディングギアが点灯していません',
  endFlaps: 'すべてのフラップが点灯していません',
  endTilt: '機体が水平でないまま着陸しました',
  endFast: '最終速度がブレーキを超えて止まれませんでした',
  endFuel: '燃料が尽きました',
  won: ({ name }) => `${name} 無事着陸成功！`, lost: '着陸に失敗しました',
  starsLine: ({ brakes, spare }) => `★ 着陸成功 ・ ${star(brakes)} 余裕の制動/珈琲 ・ ${star(spare)} 完璧な運航`,
  check: {
    planes: 'アプローチ上の他機なし',
    gear: 'ランディングギア3個 ON',
    flaps: 'フラップ4個 ON',
    axis: '傾きディスクが水平',
    speed: '最終速度 ≤ ブレーキ',
    fuel: '燃料残量 > 0',
  },
  result: '結果を見る', again: 'もう一度飛ぶ', otherDest: '別の空港を選ぶ', view: '計器パネルを見る',
  roomTitle: ({ code }) => `部屋 ${code}`, endFlight: '飛行を終えて待合室へ', resume: '続ける', close: '閉じる',
  settings: '設定', appUpdate: 'アプリ更新', updateCheck: 'アップデート確認', updateInstall: ({ v }) => `v${v} をインストール`,
  updateBusy: '確認中…', updateReady: ({ v }) => `新バージョン v${v} の準備完了`, updateHint: '最新バージョンを確認してすぐ更新できます。',
  rules: `<p><b>機長（青）</b>と<b>副操縦士（橙）</b>の2人で協力し、7ラウンド以内に旅客機を安全に着陸させるゲームです。</p>
    <h3>ラウンドの流れ（3ステップ）</h3>
    <ol>
      <li><b>作戦会議＆ロール：</b>前進距離や他機除去の作戦を話し合います（具体的な出目の話題は禁止）。準備ができたら4個ずつ振り、以降はラウンド終了まで無言です。</li>
      <li><b>配置：</b>現在高度の枠の色（青=機長、橙=副操縦士）から交互に1個ずつ配置します。<b>!</b>付きの必須マス（傾き・エンジン）は必ず埋めます。</li>
      <li><b>ラウンド終了：</b>8個置き終えると高度が1段下がります。高度0になっても空港に到達していなければ敗北です。</li>
    </ol>
    <h3>アクションマス</h3>
    <dl>
      <dt>傾き（必須!）</dt><dd>2個の差だけ大きい側へ回転。X(±3)に達するとスピン敗北。</dd>
      <dt>エンジン（必須!）</dt><dd>合計が青左=0マス、間=1マス、橙右=2マス前進。他機衝突や空港通過で即敗北。</dd>
      <dt>無線</dt><dd>現在地を1として出目のマスの他機を1機除去（機長1マス・副操縦士2マス）。</dd>
      <dt>車輪（機長）</dt><dd>1/2・3/4・5/6（順不同）。緑ランプ点灯、青マーカーを右へ1マス。</dd>
      <dt>フラップ（副）</dt><dd>1/2→2/3→4/5→5/6（上から順）。緑ランプ点灯、橙マーカーを右へ1マス。</dd>
      <dt>ブレーキ（機長）</dt><dd>2→4→6（左から順）。緑ランプ点灯、赤マーカーを右へ移動。</dd>
      <dt>集中（珈琲）</dt><dd>共用3マス。コーヒー+1（最大3）。1個消費で出目を±1変更（1↔6不可、次R持越）。</dd>
      <dt>振り直し</dt><dd>6000/2000ftで獲得。両者とも残りのサイコロを好きなだけ振り直せます。</dd>
    </dl>
    <h3>最終ラウンド＆勝利条件</h3>
    <p>高度0・空港上で最終ラウンドを行い、エンジンは<b>制動</b>として計算します。以下4つをすべて満たせば勝利！</p>
    <ul>
      <li>アプローチ上に他機が残っていないこと</li>
      <li>すべての車輪(3)とフラップ(4)が緑点灯していること（ブレーキ全点灯は不要）</li>
      <li>傾きディスクが水平(0)であること</li>
      <li>最終速度が赤ブレーキマーカー以下であること</li>
    </ul>`,
};

// ── English ──────────────────────────────────────────────────
const pl = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const en = {
  title: 'Lantern Runway',
  desc: 'A 2-player co-op cockpit game: place dice in silence to land the airliner safely',
  tagline: 'Pilot (Blue) and Co-Pilot (Orange), four dice each.<br>Bring the plane down safely in 7 rounds.',
  language: 'Language',
  seat: { cap: 'Pilot', cop: 'Co-Pilot' },
  slot: {
    axis: 'Axis', eng: 'Engines',
    radCap: 'Radio', radCop0: 'Radio', radCop1: 'Radio',
    cup0: 'Coffee', cup1: 'Coffee', cup2: 'Coffee', fuel: 'Fuel',
    gear0: 'Gear 1/2', gear1: 'Gear 3/4', gear2: 'Gear 5/6',
    flap0: 'Flap 1/2', flap1: 'Flap 2/3', flap2: 'Flap 4/5', flap3: 'Flap 5/6',
    brk0: 'Brake 2', brk1: 'Brake 4', brk2: 'Brake 6',
  },
  levels: {
    yul: ['Montréal-Trudeau', 'Base scenario · classic standard approach'],
    hnd: ['Tokyo Haneda', 'Coastal approach with steady traffic'],
    prg: ['Prague Václav Havel', 'Longer approach with light crosswinds'],
    kul: ['Kuala Lumpur', 'Tropical hub with Kerosene fuel management'],
    lhr: ['London Heathrow', 'Dense traffic and shifting crosswinds'],
    pbh: ['Paro International', 'High-difficulty mountain wind and fuel run'],
  },
  abilities: {
    none: ['None (Base)', 'Standard rules with no special ability.'],
    steering: ['Steering', 'Matching dice on Axis immediately grant +1 Coffee token.'],
    mastery: ['Mastery', 'Matching dice on Engines immediately grant +1 Reroll token.'],
    adaptation: ['Adaptation', 'Once per game, each player may flip one unplaced die (1↔6, 2↔5, 3↔4).'],
    foresight: ['Foresight', 'Each round, the starting player may reroll 1 die before placing their first die.'],
  },
  rejoin: ({ code }) => `Return to room ${code}`, create: 'Create online room', createLan: 'Host on same Wi-Fi (this phone)', codePh: 'Room code', codeLabel: 'Four-character room code', join: 'Join',
  lanBadge: 'Local Wi-Fi Server', lanAddr: ({ addr }) => `Scan QR on same Wi-Fi/hotspot or open ${addr}`, lanNoWifi: 'Please turn on Wi-Fi or Mobile Hotspot first', lanFail: 'Could not start local server',
  noUrl: 'No online URL set yet. Add your Firebase URL in <b>js/config.js</b> to play on two phones.',
  solo: 'Practice alone', soloResume: 'Resume practice', howto: 'How to play',
  album: ({ n, of }) => `Airports landed: ${n}/${of}`, albumEmpty: 'Land safely to collect each airport stamp',
  badCode: 'Room codes are four letters or numbers', connecting: ({ code }) => `Connecting to room ${code}…`, cancel: 'Cancel',
  noRoom: 'No room found with that code', denied: 'Can’t open room. Check security rules', noServer: 'Couldn’t reach server',
  creating: 'Creating room…', createFail: 'Couldn’t create room. Check Firebase config',
  raced: 'Your partner moved first. Check the panel', sendFail: 'Couldn’t send move. Check connection',
  full: 'Both seats are taken.<br>If you switched phones, reclaim your seat.',
  take: ({ seat }) => `Take ${en.seat[seat]} seat`, takeBusy: ({ seat }) => `Take ${en.seat[seat]} seat (online)`,
  leave: 'Leave', soloDesc: 'A practice bot sits across from you and cannot see your dice either.', roomCode: 'Room code', invite: 'Share invite link',
  waiting: 'Waiting', me: 'You', botMate: 'Practice bot', lostMate: 'Offline', mate: 'Partner', swap: 'Swap seats', dest: 'Airport Scenario', abilityTitle: 'Special Ability (Optional)',
  lvInfo: ({ lv }) => {
    const planes = lv.planes.reduce((a, b) => a + b, 0);
    return `Level ★${lv.rank} · ${lv.planes.length - 1} spaces · ${pl(planes, 'plane')}${lv.wind.some(Boolean) ? ' · wind' : ''}${lv.fuel ? ` · fuel ${lv.fuel}` : ''}${lv.coffee ? ` · ${lv.coffee} coffee` : ''}`;
  },
  rank: ({ n }) => `Level ${n}`, delivered: 'LANDED', deliveredLabel: ({ n }) => `Landed, ${pl(n, 'star')}`, start: 'Start flight', startWait: 'Waiting for partner to join',
  shareText: ({ code }) => `Land with me! Room code ${code}`, copied: 'Invite link copied', tellCode: ({ code }) => `Share room code: ${code}`,
  menu: 'Menu', roundOf: ({ r, of, alt }) => `R${r}/${of} · ${alt ? `${alt}ft` : 'LAND'}`,
  offline: 'Connection lost. Reconnecting…', mateOffline: 'Waiting for partner to reconnect…',
  talk: 'Briefing', quiet: 'Silent Phase', rerollPhase: 'Reroll Select',
  myTurnPill: 'Your turn', mateTurnPill: ({ seat }) => `${en.seat[seat]}’s turn`,
  tilt: ({ tilt }) => (tilt ? `${tilt < 0 ? 'L' : 'R'} ${abs(tilt)}` : 'Level'),
  windBadge: ({ w }) => (w ? `Wind ${w < 0 ? '←' : '→'}${abs(w)}` : ''),
  fuelLabel: 'Fuel', fuelBurnHint: ({ v }) => (v ? `Burn -${v}` : 'Empty -6'),
  empty: 'empty', done: 'on', locked: 'locked',
  briefLast: ({ b }) => `Final Round (0 ft)! Keep Engine total <b>${b} or less</b> with level axis, gear & flaps ON.`,
  briefGo: ({ rem, dist, planes }) => `<b>${pl(dist, 'space')}</b> to airport (${pl(rem, 'descent')} left, ${pl(planes, 'plane')}). Discuss strategy without mentioning numbers.`,
  briefWind: ({ w }) => ` Crosswind <b>${w < 0 ? '←' : '→'}${abs(w)}</b>.`,
  briefReroll: ' Rolling grants +1 Reroll token.',
  readyWait: 'Waiting for partner to roll…', readyMate: 'Roll dice', ready: 'Roll dice',
  rerollPrompt: 'Select dice to reroll (0 or more)', rerollWait: 'Waiting for partner’s reroll…',
  rerollConfirm: ({ n }) => (n ? `Reroll ${n}` : 'Keep all dice'),
  pickForesight: 'Foresight: pick 1 die to reroll',
  costHint: ({ n, flip }) => `${flip ? 'Adapt flip' : ''}${flip && n ? ' + ' : ''}${n ? `${n} coffee` : ''} · drag onto a slot`,
  pickSlot: 'Drag a die onto any glowing slot',
  myTurn: 'Your turn · drag a die onto a slot', mateTurn: ({ seat }) => `${en.seat[seat]}’s turn`,
  place: 'Confirm', adaptBtn: 'Flip', foresightBtn: 'Foresight', rerollBtn: 'Reroll',
  aDown: 'Spend 1 coffee for -1', aUp: 'Spend 1 coffee for +1', aAdapt: 'Flip die with Adaptation', aForesight: 'Reroll 1 die with Foresight', aReroll: 'Use Reroll token',
  help: {
    axis: 'Axis (Mandatory): tilts toward higher die by difference. Reaching X (±3) spins out!',
    eng: 'Engines (Mandatory): left of blue=0, between=1, right of orange=2 spaces. Braking on final round!',
    radCap: 'Radio (Pilot): counts current space as 1 and clears 1 plane at that space',
    radCop0: 'Radio (Co-Pilot): counts current space as 1 and clears 1 plane at that space',
    radCop1: 'Radio (Co-Pilot): counts current space as 1 and clears 1 plane at that space',
    cup0: 'Concentration (Shared): +1 Coffee (max 3). Spend 1 to shift any die ±1 (no 1↔6 wrap)',
    cup1: 'Concentration (Shared): +1 Coffee (max 3). Spend 1 to shift any die ±1 (no 1↔6 wrap)',
    cup2: 'Concentration (Shared): +1 Coffee (max 3). Spend 1 to shift any die ±1 (no 1↔6 wrap)',
    fuel: 'Fuel (Shared): burn die value instead of 6 fuel at end of round',
    gear0: 'Landing Gear 1/2 (Pilot): 1 or 2. Green LED ON, moves blue marker +1',
    gear1: 'Landing Gear 3/4 (Pilot): 3 or 4. Green LED ON, moves blue marker +1',
    gear2: 'Landing Gear 5/6 (Pilot): 5 or 6. Green LED ON, moves blue marker +1',
    flap0: 'Flap 1/2 (Co-Pilot, in order): 1 or 2. Green LED ON, moves orange marker +1',
    flap1: 'Flap 2/3 (Co-Pilot, in order): 2 or 3. Green LED ON, moves orange marker +1',
    flap2: 'Flap 4/5 (Co-Pilot, in order): 4 or 5. Green LED ON, moves orange marker +1',
    flap3: 'Flap 5/6 (Co-Pilot, in order): 5 or 6. Green LED ON, moves orange marker +1',
    brk0: 'Brake 2 (Pilot, in order): 2. Moves red brake marker to 2',
    brk1: 'Brake 4 (Pilot, in order): 4. Moves red brake marker to 4',
    brk2: 'Brake 6 (Pilot, in order): 6. Moves red brake marker to 6',
    reroll: 'Reroll Token: both players may reroll any number of their remaining dice',
  },
  whyPhase: 'Cannot place a die right now',
  whyMust: ({ slots }) => `Remaining dice must fill mandatory slots (${slots.map((k) => en.slot[k]).join(', ')})`,
  whyUsed: 'Already used this round',
  whyCapOnly: 'Pilot (Blue) only', whyCopOnly: 'Co-Pilot (Orange) only',
  whyGearSeat: 'Only the Pilot operates Landing Gear', whyGearDone: 'Already deployed',
  whyFlapSeat: 'Only the Co-Pilot operates Flaps', whyFlapDone: 'Already deployed', whyFlapOrder: 'Deploy Flaps in order from top to bottom',
  whyBrakeSeat: 'Only the Pilot operates Brakes', whyBrakeDone: 'Already engaged', whyBrakeOrder: 'Engage Brakes in order from left to right (2→4→6)',
  whyNeed: ({ need }) => `Requires ${need}`,
  pvAxisWait: ({ seat }) => `Tilts by difference once ${en.seat[seat]} places`,
  pvAxis: ({ tilt, crash }) => `Axis → ${en.tilt({ tilt })}${crash ? ' — SPIN OUT!' : ''}`,
  pvEngWait: ({ seat }) => `Combines with ${en.seat[seat]}’s die for speed/braking`,
  pvLand: ({ speed, brake, ok }) => `Landing speed ${speed} vs Brakes ${brake} — ${ok ? 'Stops!' : 'Too fast!'}`,
  pvEng: ({ speed, steps, over, hit }) => `Speed ${speed} → move ${steps}${over ? ' — OVERSHOOT!' : hit ? ' — COLLISION!' : ''}`,
  pvRadioHit: ({ step, left }) => `Clears 1 plane at space #${step} (${left} left)`,
  pvRadioMiss: ({ step }) => `No plane at space #${step}`,
  pvCupFull: 'Coffee already full (3/3)',
  pvCup: ({ n }) => `Coffee becomes ${n}/3`,
  pvFuel: ({ v, left }) => `Round fuel burn -${v} (${left} left)`,
  pvGear: ({ label, blue }) => `Gear ${label} ON · blue marker → ${blue}–${blue + 1}`,
  pvFlap: ({ label, orange }) => `Flap ${label} ON · orange marker → ${orange}–${orange + 1}`,
  pvBrake: ({ label, brake }) => `Brake ${label} ON · braking → ${brake}`,
  evGainReroll: ({ n }) => `Gained Reroll token (${n} ready)`,
  evRerollStart: ({ seat }) => `${en.seat[seat]} activated a Reroll token`,
  evRerollPick: ({ seat, n }) => `${en.seat[seat]} ${n ? `rerolled ${n}` : 'kept dice'}`,
  evForesight: ({ seat }) => `${en.seat[seat]} rerolled 1 die with Foresight`,
  evAxis: ({ tilt }) => `Axis → ${en.tilt({ tilt })}`,
  evAbilityCoffee: ({ n }) => `Steering triggered! Coffee ${n}`,
  evAbilityReroll: ({ n }) => `Mastery triggered! Rerolls ${n}`,
  evLandSpeed: ({ speed, brake }) => `Final speed ${speed} (Brakes ${brake})`,
  evAdvance: ({ speed, steps }) => `Speed ${speed} → moved ${steps}`,
  evRadioHit: ({ step, left }) => `Radio cleared space #${step} (${left} left)`,
  evRadioMiss: ({ step }) => `Radio space #${step} clear`,
  evCoffee: ({ n }) => `Coffee ${n}/3`, evCoffeeFull: 'Coffee full (3/3)',
  evFuelSlot: ({ v }) => `Fuel burn reduced to -${v}`,
  evFuelBurn: ({ burn, left }) => `Fuel -${burn} (${left} left)`,
  evGear: ({ label, blue }) => `Gear ${label} ON · blue ${blue}–${blue + 1}`,
  evFlap: ({ label, orange }) => `Flap ${label} ON · orange ${orange}–${orange + 1}`,
  evBrake: ({ label, brake }) => `Brake ${label} ON · brake ${brake}`,
  endSpin: 'Axis hit the X mark — spin out!',
  endOver: 'Overshot the airport!',
  endCollide: 'Collided with another aircraft on approach!',
  endShort: 'Hit 0 altitude before reaching the airport!',
  endTraffic: 'Other aircraft remained on the approach track',
  endGear: 'Not all Landing Gear lights were green',
  endFlaps: 'Not all Flaps lights were green',
  endTilt: 'Touched down while not perfectly level',
  endFast: 'Landing speed exceeded the red Brake marker',
  endFuel: 'Ran out of fuel!',
  won: ({ name }) => `Safe landing at ${name}!`, lost: 'Landing failed',
  starsLine: ({ brakes, spare }) => `★ Landed · ${star(brakes)} Extra brakes/coffee · ${star(spare)} Ace crew`,
  check: {
    planes: 'Approach clear of planes',
    gear: 'All 3 Landing Gear ON',
    flaps: 'All 4 Flaps ON',
    axis: 'Axis disc level (0)',
    speed: 'Final speed ≤ Brakes',
    fuel: 'Fuel remaining > 0',
  },
  result: 'View result', again: 'Fly again', otherDest: 'Choose airport', view: 'Inspect panel',
  roomTitle: ({ code }) => `Room ${code}`, endFlight: 'End flight & lobby', resume: 'Resume', close: 'Close',
  settings: 'Settings', appUpdate: 'App Update', updateCheck: 'Check for updates', updateInstall: ({ v }) => `Install v${v}`,
  updateBusy: 'Checking…', updateReady: ({ v }) => `Version v${v} ready to install`, updateHint: 'Check GitHub Releases and install updates in-app.',
  rules: `<p><b>Pilot (Blue)</b> and <b>Co-Pilot (Orange)</b> work together in silence to land an airliner safely within 7 rounds.</p>
    <h3>Each Round (3 Steps)</h3>
    <ol>
      <li><b>Briefing &amp; Roll:</b> Discuss strategy (never mention die numbers). Roll 4 hidden dice each; silence begins until the round ends.</li>
      <li><b>Placement:</b> Starting with the current altitude border color, alternate placing 1 die at a time. Mandatory (<b>!</b>) slots (Axis &amp; Engines) must be filled every round.</li>
      <li><b>Round End:</b> Descend 1 altitude step. Reaching 0 ft before arriving at the airport is an immediate crash.</li>
    </ol>
    <h3>Cockpit Controls</h3>
    <dl>
      <dt>Axis (!)</dt><dd>Tilts toward the higher die by the difference. Hitting X (±3) causes an immediate spin-out.</dd>
      <dt>Engines (!)</dt><dd>Total left of blue marker = 0 spaces, between markers = 1, right of orange = 2. Colliding with a plane or overshooting loses immediately.</dd>
      <dt>Radio</dt><dd>Count your current space as 1 and remove 1 plane at that space (Pilot: 1 slot, Co-Pilot: 2 slots).</dd>
      <dt>Landing Gear</dt><dd>Pilot only (1/2, 3/4, 5/6 in any order). Lights green LED and moves blue marker right +1.</dd>
      <dt>Flaps</dt><dd>Co-Pilot only (1/2→2/3→4/5→5/6 in order). Lights green LED and moves orange marker right +1.</dd>
      <dt>Brakes</dt><dd>Pilot only (2→4→6 in order). Lights green LED and moves red brake marker right.</dd>
      <dt>Concentration</dt><dd>3 shared slots. Adds +1 Coffee (max 3). Spend 1 Coffee to adjust any die ±1 (no 1↔6 wrap; carries over).</dd>
      <dt>Reroll Token</dt><dd>Earned at 6000 &amp; 2000 ft. Both players may reroll any of their remaining dice.</dd>
    </dl>
    <h3>Final Round &amp; Victory</h3>
    <p>At 0 ft over the airport, Engines determine braking speed instead of movement. Meet all 4 conditions to win:</p>
    <ul>
      <li>No planes remaining on the approach track</li>
      <li>All 3 Landing Gear &amp; all 4 Flaps green lights ON (Brakes optional)</li>
      <li>Axis disc completely level (0)</li>
      <li>Final speed at or below the red Brake marker</li>
    </ul>`,
};

// ── 사용 ─────────────────────────────────────────────────────
export const DICT = { ko, ja, en };
let lang = 'ko';
export const getLang = () => lang;
export const setLang = (l) => { lang = DICT[l] ? l : 'en'; };
export const guessLang = (list) => (list || []).map((l) => String(l).slice(0, 2).toLowerCase()).find((l) => DICT[l]) || 'en';

function say(dict, m) {
  const v = dict[m.k];
  return typeof v === 'function' ? v(m.p || {}) : v;
}
export const t = (k, p) => say(DICT[lang], { k, p });
export const msg = (m) => say(DICT[lang], m);
export const seatName = (seat) => DICT[lang].seat[seat];
export const slotName = (slot) => DICT[lang].slot[slot];
export const levelName = (id) => DICT[lang].levels[id][0];
export const levelSub = (id) => DICT[lang].levels[id][1];
export const abilityName = (id) => DICT[lang].abilities[id][0];
export const abilitySub = (id) => DICT[lang].abilities[id][1];
