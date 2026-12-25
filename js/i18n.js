// 세 언어 문구. 세 사전의 키는 항상 같아야 한다 (tests/i18n.test.mjs가 검사).
// 값은 문자열이거나, 값을 받아 문자열을 만드는 함수다.
export const LANGS = [['ko', '한국어'], ['ja', '日本語'], ['en', 'English']];
const abs = Math.abs;
const star = (ok) => (ok ? '★' : '☆');

// ── 한국어 ───────────────────────────────────────────────────
const ko = {
  title: '등불 활주로',
  desc: '두 사람이 말없이 주사위를 놓아 우편기를 착륙시키는 협력 게임',
  tagline: '기장과 부기장, 주사위 네 개씩.<br>말없이 우편기를 내려 주세요.',
  language: '언어',
  seat: { cap: '기장', cop: '부기장' },
  slot: { yoke: '조종간', thr: '출력', beam: '탐조등', cup: '커피', pedal: '페달', flap: '플랩', gear0: '왼 바퀴', gear1: '앞 바퀴', gear2: '오른 바퀴' },
  levels: {
    solseom: ['솔섬', '맑은 밤의 첫 배달'], angaegot: ['안개곶', '구름이 겹겹이 낀 곶'], baramgol: ['바람골', '옆바람이 부는 골짜기'],
    seoritjae: ['서릿재', '높을 때 넘어야 하는 고개'], yuriman: ['유리만', '활주로가 딱 한 칸'], byeolttong: ['별똥 군도', '마지막 우편 행낭'],
  },
  // 홈
  rejoin: ({ code }) => `방 ${code}로 돌아가기`, create: '새 방 만들기', codePh: '방 코드', codeLabel: '방 코드 네 자리', join: '합류',
  noUrl: '아직 온라인 주소가 없어요. <b>js/config.js</b>에 Firebase 주소를 넣으면 두 폰으로 함께할 수 있어요.',
  solo: '혼자 연습', soloResume: '혼자 연습 이어서', howto: '게임 방법',
  album: ({ n, of }) => `모은 우표 ${n}/${of}`, albumEmpty: '착륙에 성공하면 목적지 우표를 모아요',
  // 연결
  badCode: '방 코드는 글자와 숫자 네 자리예요', connecting: ({ code }) => `방 ${code}에 연결하는 중…`, cancel: '취소',
  noRoom: '그 코드의 방이 없어요', denied: '방을 열 수 없어요. 보안 규칙을 확인해 주세요', noServer: '서버에 연결하지 못했어요',
  creating: '방을 만드는 중…', createFail: '방을 만들지 못했어요. Firebase 주소와 규칙을 확인해 주세요',
  raced: '상대가 먼저 움직였어요. 화면을 확인해 주세요', sendFail: '전송하지 못했어요. 연결을 확인해 주세요',
  full: '두 자리가 모두 차 있어요.<br>폰을 바꿨다면 내 자리를 이어받으세요.',
  take: ({ seat }) => `${ko.seat[seat]} 자리 이어받기`, takeBusy: ({ seat }) => `${ko.seat[seat]} 자리 이어받기 (접속 중)`,
  // 대기실
  leave: '나가기', soloDesc: '연습 짝이 옆자리에 앉아요. 짝도 여러분의 주사위는 보지 못해요.', roomCode: '방 코드', invite: '초대 링크 보내기',
  waiting: '기다리는 중', me: '나', botMate: '연습 짝', lostMate: '연결 끊김', mate: '짝', swap: '자리 바꾸기', dest: '목적지',
  lvInfo: ({ lv }) => `난이도 ${lv.rank} · 활주로까지 ${lv.dist}칸 · 구름 ${lv.clouds.length}개${lv.wind.some(Boolean) ? ' · 바람' : ''}${lv.peaks.length ? ' · 산' : ''} · 커피 ${lv.coffee} · 깃털 ${lv.feathers}`,
  rank: ({ n }) => `난이도 ${n}`, delivered: '배달', deliveredLabel: ({ n }) => `배달 완료, 별 ${n}개`, start: '이륙하기', startWait: '짝이 들어오면 출발해요',
  shareText: ({ code }) => `같이 비행해요. 방 코드 ${code}`, copied: '초대 링크를 복사했어요', tellCode: ({ code }) => `짝에게 방 코드 ${code}를 알려 주세요`,
  // 조종석
  menu: '메뉴', roundOf: ({ r, of }) => `${r}/${of} 라운드`, hull: '남은 충격', coffee: '커피', feather: '깃털', map: '활공 지도', land: '착륙',
  offline: '연결이 끊겼어요. 다시 잇는 중…', mateOffline: '짝의 연결을 기다리는 중…', quiet: '쉿, 말없이', talk: '이야기 시간',
  mine: ({ seat }) => `${ko.seat[seat]} (나)`,
  tilt: ({ tilt }) => (tilt ? `${tilt < 0 ? '왼쪽' : '오른쪽'} ${abs(tilt)}` : '수평'), wind: ({ w }) => (w ? `바람 ${w < 0 ? '←' : '→'}${abs(w)}` : '바람 없음'),
  sumMax: ({ n }) => `합 ${n} 이하`, brakeDrag: ({ b, d }) => `제동력 ${b} + 항력 ${d}`, band: ({ n }) => `${n}칸`,
  brake: ({ n }) => `제동력 ${n}`, thick: ({ n }) => `구름 두께 ${n}`, ahead: ({ n }) => `${n}칸 앞`, clear: '앞이 맑아요',
  flapN: ({ n }) => `플랩 ${n}`, needOdd: '홀수', needEven: '짝수', needMin: ({ n }) => `${n} 이상`, needAny: '아무 눈', locked: '잠김', empty: '비어 있음',
  // 손과 버튼
  briefLast: ({ n }) => `마지막 라운드예요. 출력 합이 <b>${n} 이하</b>여야 멈춰요.`, briefGo: ({ turns, cells }) => `남은 비행 ${turns}번에 <b>${cells}칸</b> 가야 해요.`,
  briefWind: ({ w }) => `이번 바람은 <b>${w < 0 ? '왼쪽' : '오른쪽'} ${abs(w)}</b>.`, briefCloud: ({ n, hp }) => `앞 구름은 ${n}칸 앞, 두께 ${hp}.`,
  readyWait: '짝이 굴릴 때까지 기다려요', readyMate: '굴리기 (짝은 준비됐어요)', ready: '작전을 정했으면 굴리기',
  pickReroll: '다시 굴릴 주사위를 고르세요', reroll: ({ n }) => `${n}개 다시 굴리기`, costHint: ({ n }) => `커피 ${n}잔을 써요. 놓을 칸을 고르세요`, pickSlot: '빛나는 칸을 고르세요',
  myTurn: '내 차례예요. 주사위를 고르세요', mateTurn: ({ seat }) => `${ko.seat[seat]} 차례예요`,
  flip: '뒤집기', place: '놓기', aDown: '커피로 눈 1 내리기', aUp: '커피로 눈 1 올리기', aFlip: '커피 두 잔으로 주사위 뒤집기', aFeather: '깃털로 다시 굴리기',
  help: {
    yoke: '조종간: 두 눈의 차이만큼 기울어요', thr: '출력: 두 눈의 합으로 나아가요', beam: '탐조등: 앞 구름의 두께를 깎아요', cup: '커피: 눈을 바꿀 때 쓰는 커피를 얻어요',
    pedal: '페달: 두 사람 중 낮은 눈이 제동력이에요', flap: '플랩: 앞 단과 같거나 큰 눈', gear0: '왼 바퀴: 홀수', gear1: '앞 바퀴: 4 이상', gear2: '오른 바퀴: 짝수',
  },
  // 놓을 수 없는 이유
  whyPhase: '지금은 주사위를 놓을 수 없어요', whyMust: ({ slots }) => `남은 주사위는 ${slots.map((k) => ko.slot[k]).join('·')}에 놓아야 해요`, whyUsed: '이번 라운드에 이미 놓았어요',
  whyFlapSeat: '플랩은 부기장만 내릴 수 있어요', whyFlapDone: '플랩을 모두 내렸어요', whyFlapOrder: '플랩은 1단부터 차례로 내려요',
  whyGearSeat: '바퀴는 기장만 내릴 수 있어요', whyGearDone: '이미 내렸어요', whyNeed: ({ need }) => `${say(ko, need)}만 놓을 수 있어요`,
  // 놓기 전 미리보기
  pvYokeWait: ({ seat }) => `${ko.seat[seat]}도 놓으면 두 눈의 차이만큼 기울어요`, pvYoke: ({ tilt, crash }) => `기울기 → ${ko.tilt({ tilt })}${crash ? ' — 추락!' : ''}`,
  pvThrWait: ({ seat }) => `${ko.seat[seat]}의 눈과 더해 속도가 정해져요`, pvLand: ({ speed, brake }) => `착륙 속도 ${speed} · 지금 제동력 ${brake}`,
  pvThr: ({ speed, cells, over }) => `속도 ${speed} → ${cells}칸 전진${over ? ' — 활주로를 지나쳐요!' : ''}`, pvNoCloud: '앞에 구름이 없어 효과가 없어요',
  pvBeam: ({ from, to }) => `앞 구름 두께 ${from} → ${to}`, pvBeamClear: '앞 구름이 완전히 걷혀요', pvCupFull: '커피가 이미 가득해요', pvCup: ({ n }) => `커피 ${n}잔이 돼요`,
  pvPedal: ({ from, to }) => `제동력 ${from} → ${to} (두 페달 중 낮은 쪽)`, pvFlap: ({ v, drag }) => `다음 플랩은 ${v} 이상이어야 해요 · 항력 ${drag}`, pvFlapLast: ({ drag }) => `플랩 완료 · 항력 ${drag}`,
  pvGear: ({ slot, drag }) => `${ko.slot[slot]}를 내려요 · 항력 ${drag}`,
  // 방금 일어난 일
  evHit: ({ n, of }) => `구름에 부딪혀 충격 ${n}/${of}`, evTilt: ({ tilt }) => `기울기 → ${ko.tilt({ tilt })}`, evLandSpeed: ({ speed }) => `착륙 속도 ${speed}`,
  evFly: ({ speed, cells }) => `속도 ${speed} → ${cells}칸 전진`, evNoCloud: '비출 구름이 없어요', evCloud: ({ hp }) => `구름 두께 ${hp} 남음`, evCleared: '구름이 걷혔어요',
  evCoffee: ({ n }) => `커피 ${n}잔`, evBrake: ({ n }) => `제동력 ${n}`, evFlap: ({ n, drag }) => `플랩 ${n}단 · 항력 ${drag}`, evGear: ({ slot, drag }) => `${ko.slot[slot]} 내림 · 항력 ${drag}`,
  evFeather: ({ seat }) => `${ko.seat[seat]}이 깃털로 다시 굴렸어요`,
  // 끝
  endOver: '활주로를 지나쳐 버렸어요', endPeakFly: '너무 낮게 날아 산봉우리에 부딪혔어요', endPeakSink: '산봉우리를 넘기 전에 고도가 떨어졌어요', endHits: '구름에 세 번 부딪혀 더 날 수 없어요',
  endTilt: '너무 기울어 중심을 잃었어요', endShort: '활주로에 닿기 전에 고도가 다했어요', endGear: '바퀴를 다 내리지 못했어요', endFlap: '플랩을 다 내리지 못했어요',
  endLean: '기운 채로 땅에 닿았어요', endFast: '속도가 빨라 멈추지 못했어요',
  won: ({ name }) => `${name}에 무사히 닿았어요`, lost: '배달에 실패했어요', starsLine: ({ clean, level }) => `★ 착륙 · ${star(clean)} 충격 없음 · ${star(level)} 완전한 수평`,
  check: { pos: '활주로 위', gear: '바퀴 3개', flap: '플랩 3단', tilt: '기울기 1 이하', speed: '속도 ≤ 제동력' },
  result: '결과 보기', again: '다시 비행하기', otherDest: '다른 목적지 고르기', view: '조종석 보기', roomTitle: ({ code }) => `방 ${code}`, endFlight: '이 비행을 끝내고 대기실로', resume: '계속하기', close: '닫기',
  rules: `<p>두 사람이 한 비행기를 몰아요. 여섯 라운드 안에 활주로까지 날아가 멈추면 둘 다 이기고, 아니면 둘 다 집니다.</p>
    <h3>한 라운드</h3>
    <ol><li><b>이야기 시간.</b> 이번 라운드 작전을 정해요.</li><li><b>굴리기.</b> 각자 주사위 네 개를 굴려요. 내 눈은 내 폰에만 보여요. 이제부터는 말하지 않아요.</li><li><b>놓기.</b> 번갈아 하나씩, 여덟 개를 모두 놓아요. 놓으면 바로 효과가 나요.</li></ol>
    <h3>매 라운드 꼭 채우는 칸</h3>
    <dl><dt>조종간</dt><dd>두 눈의 차이만큼, 큰 쪽으로 기울어요. 바람도 더해져요. 4칸 기울면 추락해요.</dd><dt>출력</dt><dd>두 눈의 합에서 항력을 뺀 값이 속도예요. 4 이하 1칸, 5~7은 2칸, 8 이상 3칸 나아가요.</dd></dl>
    <h3>나머지 칸</h3>
    <dl><dt>탐조등</dt><dd>가장 가까운 앞 구름의 두께를 눈만큼 깎아요. 남은 구름에 들어가면 충격 1, 세 번이면 실패예요.</dd><dt>페달</dt><dd>두 사람 페달 중 낮은 눈이 제동력이에요. 더 높은 눈을 놓으면 올라가요.</dd><dt>커피</dt><dd>아무 눈이나 놓으면 한 잔. 최대 세 잔까지 함께 모아요.</dd><dt>바퀴 (기장)</dt><dd>왼쪽은 홀수, 앞은 4 이상, 오른쪽은 짝수.</dd><dt>플랩 (부기장)</dt><dd>세 단. 앞 단과 같거나 큰 눈이어야 해요.</dd><dt>항력</dt><dd>바퀴와 플랩을 두 개 펼칠 때마다 속도가 1씩 줄어요.</dd></dl>
    <h3>도움 되는 것</h3>
    <dl><dt>커피</dt><dd>한 잔에 눈을 1 바꿔요. 두 잔이면 주사위를 뒤집어요(1↔6, 2↔5, 3↔4).</dd><dt>깃털</dt><dd>내 차례에 내 주사위를 원하는 만큼 다시 굴려요.</dd></dl>
    <h3>착륙</h3>
    <p>라운드마다 고도가 1씩 내려가요. <b>5라운드가 끝날 때 활주로 위</b>에 있어야 하고, 6라운드가 끝날 때 아래를 모두 채우면 성공이에요.</p>
    <ul><li>바퀴 3개, 플랩 3단</li><li>기울기 1 이하</li><li>6라운드 속도가 제동력 이하</li></ul>
    <p>산이 있는 칸은 산보다 높을 때 지나가야 해요.</p>`,
};

// ── 日本語 ───────────────────────────────────────────────────
const ja = {
  title: '灯火の滑走路',
  desc: 'ふたりが無言でサイコロを置き、郵便機を着陸させる協力ゲーム',
  tagline: '機長と副操縦士、サイコロは4個ずつ。<br>無言で郵便機を降ろしましょう。',
  language: '言語',
  seat: { cap: '機長', cop: '副操縦士' },
  slot: { yoke: '操縦桿', thr: '出力', beam: '探照灯', cup: '珈琲', pedal: 'ペダル', flap: 'フラップ', gear0: '左車輪', gear1: '前車輪', gear2: '右車輪' },
  levels: {
    solseom: ['松の小島', '晴れた夜の初配達'], angaegot: ['霧の岬', '雲が幾重にもかかる岬'], baramgol: ['横風谷', '横風が吹き抜ける谷'],
    seoritjae: ['霜の峠', '高いうちに越える峠'], yuriman: ['硝子湾', '滑走路はたった1マス'], byeolttong: ['流星群島', '最後の郵便袋'],
  },
  rejoin: ({ code }) => `部屋 ${code} に戻る`, create: '部屋を作る', codePh: '部屋コード', codeLabel: '4文字の部屋コード', join: '参加',
  noUrl: 'オンライン用のアドレスがまだありません。<b>js/config.js</b> に Firebase のアドレスを入れると、2台のスマホで遊べます。',
  solo: 'ひとりで練習', soloResume: '練習の続き', howto: '遊び方',
  album: ({ n, of }) => `集めた切手 ${n}/${of}`, albumEmpty: '着陸に成功すると、行き先の切手がもらえます',
  badCode: '部屋コードは英数字4文字です', connecting: ({ code }) => `部屋 ${code} に接続中…`, cancel: 'キャンセル',
  noRoom: 'そのコードの部屋はありません', denied: '部屋を開けません。セキュリティルールを確認してください', noServer: 'サーバーに接続できませんでした',
  creating: '部屋を作成中…', createFail: '部屋を作れませんでした。Firebase のアドレスとルールを確認してください',
  raced: '相手が先に動きました。画面を確認してください', sendFail: '送信できませんでした。接続を確認してください',
  full: '席がふたつとも埋まっています。<br>スマホを替えた場合は、自分の席を引き継いでください。',
  take: ({ seat }) => `${ja.seat[seat]}の席を引き継ぐ`, takeBusy: ({ seat }) => `${ja.seat[seat]}の席を引き継ぐ（接続中）`,
  leave: '退出', soloDesc: '練習相手が隣に座ります。相手からもあなたのサイコロは見えません。', roomCode: '部屋コード', invite: '招待リンクを送る',
  waiting: '待機中', me: '自分', botMate: '練習相手', lostMate: '接続切れ', mate: '相手', swap: '席を入れ替える', dest: '行き先',
  lvInfo: ({ lv }) => `難易度${lv.rank}・滑走路まで${lv.dist}マス・雲${lv.clouds.length}つ${lv.wind.some(Boolean) ? '・風' : ''}${lv.peaks.length ? '・山' : ''}・珈琲${lv.coffee}・羽根${lv.feathers}`,
  rank: ({ n }) => `難易度${n}`, delivered: '配達', deliveredLabel: ({ n }) => `配達完了、星${n}つ`, start: '離陸する', startWait: '相手が来たら出発できます',
  shareText: ({ code }) => `一緒に飛びましょう。部屋コード ${code}`, copied: '招待リンクをコピーしました', tellCode: ({ code }) => `相手に部屋コード ${code} を伝えてください`,
  menu: 'メニュー', roundOf: ({ r, of }) => `${r}/${of} ラウンド`, hull: '残り耐久', coffee: '珈琲', feather: '羽根', map: '滑空マップ', land: '着陸',
  offline: '接続が切れました。再接続中…', mateOffline: '相手の接続を待っています…', quiet: 'しーっ、無言で', talk: '相談タイム',
  mine: ({ seat }) => `${ja.seat[seat]}（自分）`,
  tilt: ({ tilt }) => (tilt ? `${tilt < 0 ? '左' : '右'}に${abs(tilt)}` : '水平'), wind: ({ w }) => (w ? `風 ${w < 0 ? '←' : '→'}${abs(w)}` : '風なし'),
  sumMax: ({ n }) => `合計${n}以下`, brakeDrag: ({ b, d }) => `制動力${b} + 抗力${d}`, band: ({ n }) => `${n}マス`,
  brake: ({ n }) => `制動力 ${n}`, thick: ({ n }) => `雲の厚さ ${n}`, ahead: ({ n }) => `${n}マス先`, clear: '前方に雲なし',
  flapN: ({ n }) => `フラップ${n}`, needOdd: '奇数', needEven: '偶数', needMin: ({ n }) => `${n}以上`, needAny: '何でも', locked: '未解放', empty: '空き',
  briefLast: ({ n }) => `最終ラウンドです。出力の合計が<b>${n}以下</b>なら止まれます。`, briefGo: ({ turns, cells }) => `残り${turns}回の飛行で<b>${cells}マス</b>進みます。`,
  briefWind: ({ w }) => `今回の風は<b>${w < 0 ? '左' : '右'}に${abs(w)}</b>。`, briefCloud: ({ n, hp }) => `次の雲は${n}マス先、厚さ${hp}。`,
  readyWait: '相手が振るのを待っています', readyMate: '振る（相手は準備完了）', ready: '作戦が決まったら振る',
  pickReroll: '振り直すサイコロを選んでください', reroll: ({ n }) => `${n}個を振り直す`, costHint: ({ n }) => `珈琲を${n}杯使います。置くマスを選んでください`, pickSlot: '光っているマスを選んでください',
  myTurn: 'あなたの番です。サイコロを選んでください', mateTurn: ({ seat }) => `${ja.seat[seat]}の番です`,
  flip: '裏返す', place: '置く', aDown: '珈琲で目を1下げる', aUp: '珈琲で目を1上げる', aFlip: '珈琲2杯でサイコロを裏返す', aFeather: '羽根で振り直す',
  help: {
    yoke: '操縦桿：ふたりの目の差だけ傾きます', thr: '出力：ふたりの目の合計で進みます', beam: '探照灯：次の雲の厚さを削ります', cup: '珈琲：目を変えるための珈琲をもらえます',
    pedal: 'ペダル：ふたりのうち低い目が制動力です', flap: 'フラップ：前の段と同じか大きい目', gear0: '左車輪：奇数', gear1: '前車輪：4以上', gear2: '右車輪：偶数',
  },
  whyPhase: '今はサイコロを置けません', whyMust: ({ slots }) => `残りのサイコロは${slots.map((k) => ja.slot[k]).join('・')}に置いてください`, whyUsed: 'このラウンドはもう置きました',
  whyFlapSeat: 'フラップを下ろせるのは副操縦士だけです', whyFlapDone: 'フラップはすべて下りています', whyFlapOrder: 'フラップは1段目から順に下ろします',
  whyGearSeat: '車輪を下ろせるのは機長だけです', whyGearDone: 'もう下りています', whyNeed: ({ need }) => `${say(ja, need)}の目だけ置けます`,
  pvYokeWait: ({ seat }) => `${ja.seat[seat]}も置くと、目の差だけ傾きます`, pvYoke: ({ tilt, crash }) => `傾き → ${ja.tilt({ tilt })}${crash ? ' — 墜落！' : ''}`,
  pvThrWait: ({ seat }) => `${ja.seat[seat]}の目と合わせて速度が決まります`, pvLand: ({ speed, brake }) => `着陸速度${speed}・今の制動力${brake}`,
  pvThr: ({ speed, cells, over }) => `速度${speed} → ${cells}マス前進${over ? ' — 滑走路を越えます！' : ''}`, pvNoCloud: '前方に雲がなく、効果はありません',
  pvBeam: ({ from, to }) => `次の雲の厚さ ${from} → ${to}`, pvBeamClear: '次の雲がすっかり晴れます', pvCupFull: '珈琲はもういっぱいです', pvCup: ({ n }) => `珈琲が${n}杯になります`,
  pvPedal: ({ from, to }) => `制動力 ${from} → ${to}（低いほうのペダル）`, pvFlap: ({ v, drag }) => `次のフラップは${v}以上・抗力${drag}`, pvFlapLast: ({ drag }) => `フラップ完了・抗力${drag}`,
  pvGear: ({ slot, drag }) => `${ja.slot[slot]}を下ろします・抗力${drag}`,
  evHit: ({ n, of }) => `雲に突入、衝撃 ${n}/${of}`, evTilt: ({ tilt }) => `傾き → ${ja.tilt({ tilt })}`, evLandSpeed: ({ speed }) => `着陸速度 ${speed}`,
  evFly: ({ speed, cells }) => `速度${speed} → ${cells}マス前進`, evNoCloud: '照らす雲がありません', evCloud: ({ hp }) => `雲の厚さ 残り${hp}`, evCleared: '雲が晴れました',
  evCoffee: ({ n }) => `珈琲 ${n}杯`, evBrake: ({ n }) => `制動力 ${n}`, evFlap: ({ n, drag }) => `フラップ${n}段・抗力${drag}`, evGear: ({ slot, drag }) => `${ja.slot[slot]}を下ろした・抗力${drag}`,
  evFeather: ({ seat }) => `${ja.seat[seat]}が羽根で振り直しました`,
  endOver: '滑走路を通り過ぎてしまいました', endPeakFly: '低く飛びすぎて山にぶつかりました', endPeakSink: '山を越える前に高度が下がりました', endHits: '雲に3回突入し、もう飛べません',
  endTilt: '傾きすぎてバランスを失いました', endShort: '滑走路に届く前に高度が尽きました', endGear: '車輪を下ろしきれませんでした', endFlap: 'フラップを下ろしきれませんでした',
  endLean: '傾いたまま着地してしまいました', endFast: '速度が高すぎて止まれませんでした',
  won: ({ name }) => `${name}に無事着陸しました`, lost: '配達に失敗しました', starsLine: ({ clean, level }) => `★ 着陸 ・ ${star(clean)} 衝撃なし ・ ${star(level)} 完全な水平`,
  check: { pos: '滑走路の上', gear: '車輪3つ', flap: 'フラップ3段', tilt: '傾き1以下', speed: '速度 ≤ 制動力' },
  result: '結果を見る', again: 'もう一度飛ぶ', otherDest: '別の行き先を選ぶ', view: '操縦席を見る', roomTitle: ({ code }) => `部屋 ${code}`, endFlight: 'この飛行をやめて待合室へ', resume: '続ける', close: '閉じる',
  rules: `<p>ふたりで1機の飛行機を操縦します。6ラウンド以内に滑走路まで飛んで止まればふたりの勝ち、できなければふたりの負けです。</p>
    <h3>1ラウンドの流れ</h3>
    <ol><li><b>相談タイム。</b>このラウンドの作戦を決めます。</li><li><b>振る。</b>それぞれサイコロを4個振ります。自分の目は自分のスマホにだけ表示されます。ここからは無言です。</li><li><b>置く。</b>交互に1個ずつ、8個すべてを置きます。効果はすぐに出ます。</li></ol>
    <h3>毎ラウンド必ず置くマス</h3>
    <dl><dt>操縦桿</dt><dd>ふたりの目の差だけ、大きいほうへ傾きます。風も加わります。4まで傾くと墜落です。</dd><dt>出力</dt><dd>目の合計から抗力を引いた値が速度です。4以下は1マス、5〜7は2マス、8以上は3マス進みます。</dd></dl>
    <h3>そのほかのマス</h3>
    <dl><dt>探照灯</dt><dd>いちばん近い前方の雲の厚さを、目の数だけ削ります。残った雲に入ると衝撃1、3回で失敗です。</dd><dt>ペダル</dt><dd>ふたりのペダルのうち低い目が制動力です。もっと高い目を置くと上がります。</dd><dt>珈琲</dt><dd>どの目でも1杯。ふたりで3杯までためられます。</dd><dt>車輪（機長）</dt><dd>左は奇数、前は4以上、右は偶数。</dd><dt>フラップ（副操縦士）</dt><dd>3段。前の段と同じか大きい目を置きます。</dd><dt>抗力</dt><dd>車輪とフラップを2つ出すごとに、速度が1下がります。</dd></dl>
    <h3>助けになるもの</h3>
    <dl><dt>珈琲</dt><dd>1杯で目を1変えます。2杯ならサイコロを裏返せます（1↔6、2↔5、3↔4）。</dd><dt>羽根</dt><dd>自分の番に、自分のサイコロを好きなだけ振り直せます。</dd></dl>
    <h3>着陸</h3>
    <p>高度はラウンドごとに1下がります。<b>5ラウンド終了時に滑走路の上</b>にいて、6ラウンド終了時に次の条件をすべて満たせば成功です。</p>
    <ul><li>車輪3つ、フラップ3段</li><li>傾き1以下</li><li>6ラウンドの速度が制動力以下</li></ul>
    <p>山のあるマスは、山より高いうちに通り過ぎてください。</p>`,
};

// ── English ──────────────────────────────────────────────────
const pl = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const en = {
  title: 'Lantern Runway',
  desc: 'A co-op game for two: place dice in silence and bring the mail plane down',
  tagline: 'A captain, a copilot, four dice each.<br>Land the mail plane without a word.',
  language: 'Language',
  seat: { cap: 'Captain', cop: 'Copilot' },
  slot: { yoke: 'Yoke', thr: 'Power', beam: 'Light', cup: 'Coffee', pedal: 'Pedal', flap: 'Flap', gear0: 'L wheel', gear1: 'Nose', gear2: 'R wheel' },
  levels: {
    solseom: ['Pine Isle', 'First delivery on a clear night'], angaegot: ['Mist Cape', 'A cape wrapped in cloud'], baramgol: ['Gale Gap', 'A valley with strong crosswinds'],
    seoritjae: ['Frost Pass', 'Cross the ridge while you are high'], yuriman: ['Glass Bay', 'A runway one space long'], byeolttong: ['Star Isles', 'The last mailbag'],
  },
  rejoin: ({ code }) => `Return to room ${code}`, create: 'Create a room', codePh: 'Room code', codeLabel: 'Four-character room code', join: 'Join',
  noUrl: 'There is no online address yet. Add your Firebase address to <b>js/config.js</b> to play on two phones.',
  solo: 'Practice alone', soloResume: 'Resume practice', howto: 'How to play',
  album: ({ n, of }) => `Stamps collected: ${n}/${of}`, albumEmpty: 'Land safely to collect each destination’s stamp',
  badCode: 'Room codes are four letters or numbers', connecting: ({ code }) => `Connecting to room ${code}…`, cancel: 'Cancel',
  noRoom: 'There is no room with that code', denied: 'Can’t open the room. Check the security rules', noServer: 'Couldn’t reach the server',
  creating: 'Creating a room…', createFail: 'Couldn’t create a room. Check the Firebase address and rules',
  raced: 'Your partner moved first. Check the board', sendFail: 'Couldn’t send that. Check your connection',
  full: 'Both seats are taken.<br>If you changed phones, take your seat back.',
  take: ({ seat }) => `Take the ${en.seat[seat].toLowerCase()} seat`, takeBusy: ({ seat }) => `Take the ${en.seat[seat].toLowerCase()} seat (connected)`,
  leave: 'Leave', soloDesc: 'A practice partner sits next to you. It can’t see your dice either.', roomCode: 'Room code', invite: 'Send invite link',
  waiting: 'Waiting', me: 'You', botMate: 'Practice partner', lostMate: 'Disconnected', mate: 'Partner', swap: 'Swap seats', dest: 'Destination',
  lvInfo: ({ lv }) => `Level ${lv.rank} · ${lv.dist} spaces to runway · ${pl(lv.clouds.length, 'cloud')}${lv.wind.some(Boolean) ? ' · wind' : ''}${lv.peaks.length ? ' · peaks' : ''} · ${lv.coffee} coffee · ${pl(lv.feathers, 'feather')}`,
  rank: ({ n }) => `Level ${n}`, delivered: 'MAIL', deliveredLabel: ({ n }) => `Delivered, ${pl(n, 'star')}`, start: 'Take off', startWait: 'You can leave once your partner joins',
  shareText: ({ code }) => `Fly with me. Room code ${code}`, copied: 'Invite link copied', tellCode: ({ code }) => `Tell your partner the room code: ${code}`,
  menu: 'Menu', roundOf: ({ r, of }) => `Round ${r}/${of}`, hull: 'Hits left', coffee: 'Coffee', feather: 'Feathers', map: 'Glide map', land: 'land',
  offline: 'Connection lost. Reconnecting…', mateOffline: 'Waiting for your partner to reconnect…', quiet: 'Shh, no talking', talk: 'Talk it over',
  mine: ({ seat }) => `${en.seat[seat]} (you)`,
  tilt: ({ tilt }) => (tilt ? `${tilt < 0 ? 'left' : 'right'} ${abs(tilt)}` : 'level'), wind: ({ w }) => (w ? `wind ${w < 0 ? '←' : '→'}${abs(w)}` : 'no wind'),
  sumMax: ({ n }) => `Total ${n} or less`, brakeDrag: ({ b, d }) => `braking ${b} + drag ${d}`, band: ({ n }) => `Move ${n}`,
  brake: ({ n }) => `Braking ${n}`, thick: ({ n }) => `Cloud ${n} thick`, ahead: ({ n }) => `${pl(n, 'space')} ahead`, clear: 'Clear ahead',
  flapN: ({ n }) => `Flap ${n}`, needOdd: 'odd', needEven: 'even', needMin: ({ n }) => `${n} or up`, needAny: 'any', locked: 'locked', empty: 'empty',
  briefLast: ({ n }) => `Last round. You stop if the power total is <b>${n} or less</b>.`, briefGo: ({ turns, cells }) => `Fly <b>${cells} more spaces</b> in ${pl(turns, 'round')}.`,
  briefWind: ({ w }) => `Wind this round: <b>${w < 0 ? 'left' : 'right'} ${abs(w)}</b>.`, briefCloud: ({ n, hp }) => `Next cloud: ${pl(n, 'space')} ahead, ${hp} thick.`,
  readyWait: 'Waiting for your partner to roll', readyMate: 'Roll (partner is ready)', ready: 'Roll when you have a plan',
  pickReroll: 'Choose dice to reroll', reroll: ({ n }) => `Reroll ${n}`, costHint: ({ n }) => `Uses ${n} coffee. Choose a slot`, pickSlot: 'Choose a lit slot',
  myTurn: 'Your turn. Choose a die', mateTurn: ({ seat }) => `${en.seat[seat]}’s turn`,
  flip: 'Flip', place: 'Place', aDown: 'Use coffee to lower by 1', aUp: 'Use coffee to raise by 1', aFlip: 'Use two coffees to flip the die', aFeather: 'Use a feather to reroll',
  help: {
    yoke: 'Yoke: the plane tilts by the difference of your dice', thr: 'Power: the total of your dice moves the plane', beam: 'Light: thins the next cloud', cup: 'Coffee: earns a cup for changing dice',
    pedal: 'Pedal: the lower of your two dice is the braking', flap: 'Flap: same as the last one or higher', gear0: 'Left wheel: odd', gear1: 'Nose wheel: 4 or up', gear2: 'Right wheel: even',
  },
  whyPhase: 'You can’t place a die right now', whyMust: ({ slots }) => `Your remaining dice must go on ${slots.map((k) => en.slot[k]).join(' and ')}`, whyUsed: 'You already used this slot this round',
  whyFlapSeat: 'Only the copilot can lower flaps', whyFlapDone: 'All flaps are down', whyFlapOrder: 'Lower the flaps in order, starting with 1',
  whyGearSeat: 'Only the captain can lower wheels', whyGearDone: 'Already down', whyNeed: ({ need }) => `This slot needs: ${say(en, need)}`,
  pvYokeWait: ({ seat }) => `Tilts by the difference once the ${en.seat[seat].toLowerCase()} places`, pvYoke: ({ tilt, crash }) => `Tilt → ${en.tilt({ tilt })}${crash ? ' — crash!' : ''}`,
  pvThrWait: ({ seat }) => `Adds to the ${en.seat[seat].toLowerCase()}’s die to set the speed`, pvLand: ({ speed, brake }) => `Landing speed ${speed} · braking is ${brake}`,
  pvThr: ({ speed, cells, over }) => `Speed ${speed} → ${pl(cells, 'space')}${over ? ' — past the runway!' : ''}`, pvNoCloud: 'No cloud ahead, so no effect',
  pvBeam: ({ from, to }) => `Next cloud thins ${from} → ${to}`, pvBeamClear: 'Clears the next cloud', pvCupFull: 'Your coffee is already full', pvCup: ({ n }) => `Brings you to ${n} coffee`,
  pvPedal: ({ from, to }) => `Braking ${from} → ${to} (the lower pedal counts)`, pvFlap: ({ v, drag }) => `The next flap needs ${v} or up · drag ${drag}`, pvFlapLast: ({ drag }) => `Flaps complete · drag ${drag}`,
  pvGear: ({ slot, drag }) => `Lowers the ${{ gear0: 'left', gear1: 'nose', gear2: 'right' }[slot]} wheel · drag ${drag}`,
  evHit: ({ n, of }) => `hit a cloud, ${n}/${of}`, evTilt: ({ tilt }) => `tilt → ${en.tilt({ tilt })}`, evLandSpeed: ({ speed }) => `landing speed ${speed}`,
  evFly: ({ speed, cells }) => `speed ${speed} → ${pl(cells, 'space')}`, evNoCloud: 'no cloud to light', evCloud: ({ hp }) => `cloud now ${hp} thick`, evCleared: 'cloud cleared',
  evCoffee: ({ n }) => `${n} coffee`, evBrake: ({ n }) => `braking ${n}`, evFlap: ({ n, drag }) => `${pl(n, 'flap')} down · drag ${drag}`, evGear: ({ drag }) => `wheel down · drag ${drag}`,
  evFeather: ({ seat }) => `${en.seat[seat]} rerolled with a feather`,
  endOver: 'You flew past the runway', endPeakFly: 'You flew too low and hit a peak', endPeakSink: 'You lost height before clearing the peak', endHits: 'Three cloud hits. The plane can’t go on',
  endTilt: 'The plane tilted too far and lost balance', endShort: 'You ran out of height before the runway', endGear: 'Not all wheels were down', endFlap: 'Not all flaps were down',
  endLean: 'You touched down while tilted', endFast: 'You were too fast to stop',
  won: ({ name }) => `Safe landing at ${name}`, lost: 'The delivery failed', starsLine: ({ clean, level }) => `★ Landed · ${star(clean)} No hits · ${star(level)} Perfectly level`,
  check: { pos: 'Over the runway', gear: '3 wheels', flap: '3 flaps', tilt: 'Tilt 1 or less', speed: 'Speed ≤ braking' },
  result: 'See result', again: 'Fly again', otherDest: 'Choose another destination', view: 'View cockpit', roomTitle: ({ code }) => `Room ${code}`, endFlight: 'End this flight and go to the lobby', resume: 'Keep flying', close: 'Close',
  rules: `<p>You fly one plane together. Reach the runway and stop within six rounds and you both win. Otherwise you both lose.</p>
    <h3>Each round</h3>
    <ol><li><b>Talk it over.</b> Agree on a plan for the round.</li><li><b>Roll.</b> Each of you rolls four dice. Yours show only on your phone. From here on, no talking.</li><li><b>Place.</b> Take turns placing one die until all eight are down. Effects happen right away.</li></ol>
    <h3>Slots you must fill every round</h3>
    <dl><dt>Yoke</dt><dd>The plane tilts toward the higher die by the difference. Wind is added. A tilt of 4 is a crash.</dd><dt>Power</dt><dd>Speed is your total minus drag. 4 or less moves 1 space, 5 to 7 moves 2, 8 or more moves 3.</dd></dl>
    <h3>Other slots</h3>
    <dl><dt>Light</dt><dd>Thins the nearest cloud ahead by your number. Flying into what is left is 1 hit, and 3 hits end the flight.</dd><dt>Pedal</dt><dd>The lower of your two pedals is the braking. A higher die raises it.</dd><dt>Coffee</dt><dd>Any number earns one cup. You share up to three.</dd><dt>Wheels (captain)</dt><dd>Left takes odd, nose takes 4 or up, right takes even.</dd><dt>Flaps (copilot)</dt><dd>Three steps. Each must match or beat the one before.</dd><dt>Drag</dt><dd>Every two wheels or flaps you lower cut speed by 1.</dd></dl>
    <h3>Things that help</h3>
    <dl><dt>Coffee</dt><dd>One cup changes a die by 1. Two cups flip it (1↔6, 2↔5, 3↔4).</dd><dt>Feather</dt><dd>On your turn, reroll as many of your own dice as you like.</dd></dl>
    <h3>Landing</h3>
    <p>You lose 1 height each round. Be <b>over the runway when round 5 ends</b>, then meet all of these when round 6 ends.</p>
    <ul><li>3 wheels and 3 flaps down</li><li>Tilt of 1 or less</li><li>Round 6 speed no higher than your braking</li></ul>
    <p>Where there is a peak, pass it while you are higher than the peak.</p>`,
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
export const msg = (m) => say(DICT[lang], m); // 엔진이 준 { k, p }
export const seatName = (seat) => DICT[lang].seat[seat];
export const slotName = (slot) => DICT[lang].slot[slot];
export const levelName = (id) => DICT[lang].levels[id][0];
export const levelSub = (id) => DICT[lang].levels[id][1];
