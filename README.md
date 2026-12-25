# 등불 활주로

두 사람이 각자 휴대폰으로 즐기는 협력 주사위 게임입니다. 기장과 부기장이 자기 주사위 네 개를 숨긴 채 번갈아 놓아, 우편기를 여섯 라운드 안에 활주로에 세웁니다.

- 갤럭시·아이폰 모두 브라우저로 접속합니다. 설치가 필요 없습니다.
- 화면은 GitHub Pages, 실시간 동기화는 Firebase Realtime Database(무료 Spark 요금제)를 씁니다.
- 같은 Wi-Fi가 아니어도 됩니다. 인터넷만 되면 방 코드로 만납니다.
- 한국어·일본어·영어를 고를 수 있습니다. 폰마다 따로 저장되어 두 사람이 서로 다른 언어로 함께 할 수 있습니다.
- 손에 든 주사위는 서버로 보내지 않고 각자 폰에만 저장합니다.

## 1. Firebase 준비 (처음 한 번, 약 5분)

1. https://console.firebase.google.com 에서 **프로젝트 만들기**. Google 애널리틱스는 꺼도 됩니다.
2. 왼쪽 메뉴에서 **Realtime Database**를 찾아 **데이터베이스 만들기**. (Firestore가 아닙니다)
   - 위치: **싱가포르(asia-southeast1)**
   - 보안 규칙: **잠금 모드**
3. **규칙** 탭의 내용을 모두 지우고 [database.rules.json](database.rules.json) 내용을 붙여 넣은 뒤 **게시**.
4. **데이터** 탭 위쪽의 주소를 복사해 [js/config.js](js/config.js)의 따옴표 안에 넣습니다.
   `https://…-default-rtdb.asia-southeast1.firebasedatabase.app`

이 주소는 비밀번호가 아니므로 공개 저장소에 있어도 됩니다. 규칙이 "네 자리 방 코드를 아는 사람만 그 방을 읽고 쓸 수 있다"로 제한하고, 방 목록은 아무도 볼 수 없습니다. 게임 상태 말고 개인정보는 저장하지 않습니다.

## 2. GitHub Pages 배포

공개 저장소에 올린 뒤 **Settings → Pages → Deploy from a branch → main / (root)** 를 고릅니다. 1~2분 뒤 `https://<계정>.github.io/<저장소>/` 로 열립니다.

## 3. 같이 하기

1. 한 사람이 **새 방 만들기**를 누르고, QR을 보여 주거나 **초대 링크 보내기**를 누릅니다.
2. 다른 사람은 카메라로 QR을 찍거나 방 코드를 입력합니다.
3. 목적지를 고르고 **이륙하기**.

홈 화면에 추가하면 주소창이 사라져 더 넓게 보입니다. (아이폰: 공유 → 홈 화면에 추가 / 갤럭시: 메뉴 → 홈 화면에 추가)

## PC에서 실행하고 고치기

```
python -m http.server 5178
```

- `http://localhost:5178/?net=local` 과 `http://localhost:5178/?net=local&dev=2` 를 두 탭에 열면 Firebase 없이 2인 플레이를 시험할 수 있습니다.
- `npm test` 규칙 테스트, `node tests/sim.mjs 100 solseom` 목적지별 난이도 측정.

| 파일 | 역할 |
| --- | --- |
| `js/levels.js` | 목적지. 거리·구름·바람·산·커피 수를 바꿔 난이도 조절 |
| `js/engine.js` | 게임 규칙 |
| `js/i18n.js` | 한국어·일본어·영어 문구 |
| `js/net.js` | Firebase 동기화 |
| `js/ui.js`, `js/art.js`, `css/style.css` | 화면과 그림 |
| `js/bot.js` | 혼자 연습할 때의 짝 |

QR 코드 생성: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT, Kazuhiko Arase)
