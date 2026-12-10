# 개발 변경 기록

기존 팀 기록은 루트 `checklist.md`에 보존되어 있다. 배포 절차와 상세 인수인계는 중복 파일을 만들지 않고 기존 `KIRO_DEPLOY.md`를 갱신한다.

## 2026-12-10 / junyoung / 브랜치 junyoung

### 목적과 분석
일기 CRUD를 재설계하지 않고 경험을 책으로 쌓는 도서관의 몰입감을 개선한다. 최신 origin/main을 복제한 직후 Git 변경사항이 없음을 확인하고 사용자 지정 `junyoung`을 생성했다. 기존 AGENTS의 dev/ 접두사 권고보다 사용자의 브랜치명을 우선했다. 원격 push, merge, AWS 접근·변경은 수행하지 않았다.

기존 기술은 Vite 6(잠금 파일 실제 설치 6.4.6), 순수 JS/CSS, 9개 HTML의 정적 다중 페이지, Mona12 한글 픽셀 폰트, PNG 픽셀 에셋 및 9-slice 프레임이다. 크림·버건디·세이지 색상과 호담 캐릭터, 책장·걷기 좌표를 유지했다. 기존 `lambda/hodam/index.mjs`는 Gemini AI만 담당하며 계정 백엔드가 아니다. 기존 DB는 `kyunghum-local-db` localStorage 문서, 토큰은 local.username이어서 실제 타인 접근 방지와 기기 간 알림에 사용할 수 없다. 기존 배포는 S3 정적 웹사이트이며 EC2 앱 서버 설정은 없다.

### 기능과 파일
- `frontend/src/dialogue.js` 신규: 기존 호담 그림·dialog 프레임, 한 글자 타이핑, 클릭/키보드 다음 대사, Escape/닫기, 포커스 복귀, 대화 외부 클릭 차단. `pages/book.js`의 대출증 옆 버튼에서만 호출한다. 대출증이 대표 경험 최대 10개를 표시하며 포트폴리오와 함께 PDF/인쇄하는 기록표라는 실제 코드 동작을 설명한다.
- `frontend/src/notifications.js` 신규: 기존 종 버튼을 사서의 소식함으로 확장. 받은 신청/수락/거절 알림, 읽지 않은 수, 읽음/읽지 않음, 게시판 이동, 20초 폴링·탭 복귀 갱신. 알림을 단순히 열었다고 모두 읽음으로 처리하지 않는다. 작성 알림은 호담 메모와 로비 배너로 보존한다. 종 클릭 시 브라우저 OS 알림 권한 요청은 제거되어 인앱 중심으로 바뀐다.
- `frontend/src/common.js`: 원격 API 모드/기존 로컬 모드 분기, 서버 로그아웃, API origin별 별도 토큰 키로 기존 로컬 토큰 보존, 소식함 초기화, 로비 도착 애니메이션. 서버 오류 때 로컬 모드로 자동 전환하지 않는다.
- `frontend/src/local/server.js`: 비즈니스 엔진에 저장소·비밀번호 훅을 추가하여 서버에서 재사용. 프로필 contact 입력/응답·매칭 연락처 노출 제거. 기존 저장된 contact 필드 자체는 데이터 보존을 위해 삭제하지 않는다. 매칭과 알림은 같은 상태 문서 SQL 저장으로 원자적 반영. 같은 신청 재전송은 새 알림을 만들지 않고 이미 응답한 신청 변경은 409. 알림 조회/읽음은 인증 사용자 수신자 검사.
- `frontend/src/local/ai.js`: 브라우저 VITE_AI_URL 또는 서버 AI_URL로 기존 Lambda 연결. 규칙 기반 fallback 보존. Lambda 자체 변경 없음.
- `pages/match.js`, `pages/setup.js`: 연락처 입력·안내·노출을 인앱 소식으로 교체. 채팅 기능은 추가하지 않았다.
- `pages/index.js`, `pages/setup.js`: 로그인/세션 복원/최초 설정 후 로비 직행. 설정 전 setup 보호 유지. 비로그인 정문 로그인 화면과 선택적 앞마당 방문 유지.
- `frontend/src/world.js` 신규: 기기 현지 월/시간으로 4계절·5시간대 계산. 1분 갱신과 탭 복귀 갱신. 외부 기존 PNG의 잎/꽃 픽셀만 명암을 보존하며 계절별 recolor, 실내는 실제 창문 좌표에만 하늘/나무/창틀·구름·밤 달/별 표시. 계절마다 이미지를 한 번 생성·캐시하며 매 프레임 canvas를 돌리지 않는다. 모션은 CSS transform, 창문 overflow clipping. 위치 API·날씨 API·실제 천문 일출 계산은 사용하지 않는다. 기본 시간표 사용.
- `pages/entrance.js`, `pages/library.js`: 풍경 초기화. 기존 걷기·책장·게시판·포트폴리오 영역 보존.
- `frontend/src/activity.js` 신규, `pages/shelf.js`: 실제 일기 날짜에서 오늘/어제 기준 연속일, 최근 7일 기록 수, 마지막 기록 간격 계산. 3일 연속 또는 최근 7일 4회는 steady, 마지막 작성 4일 이상 경과는 returning, 나머지는 growing. 그룹 내 랜덤, 직전 대사 제외, 사용자별 6시간 쿨타임·35% 확률. 책 사이 기존 쪽지 위치 재사용. 기존 중간 포트폴리오 쪽지는 항상 보존하며 활동 인사가 있으면 대화 후 다시 눌러 생성한다. 기록이 없는 사용자는 빈 책 사이에 억지로 쪽지를 넣지 않는다. 쿨타임은 기기 localStorage로 관리하므로 기기 간 공유되지 않는다.
- `frontend/src/style.css`: 기존 색상·폰트·에셋 프레임 재사용. PC/모바일 대화/소식함, 겨울 눈빛·여름 녹음·가을 단풍, 창문 구름 transform, 모션 감소 지원. 브라우저에서 발견한 도움말 버튼 세로 늘어남과 모바일 메뉴 과도한 높이를 보완했다.
- `backend/server.mjs`, `database.mjs`, `migrations/001_library.sql` 신규: Node 24 내장 HTTP·SQLite 기반 서버. 외부 의존성 없음. 기존 JSON 모델을 SQL `library_state.document`에 보존하여 기존 로직 재사용, 세션은 별도 sessions 테이블. 256비트 난수 토큰은 DB에 SHA-256 해시로만 저장, 7일 만료, 비밀번호 scrypt+랜덤 salt, 로그아웃 토큰 폐기. 로컬 토큰은 HTTP 인증에서 거부. 요청 순차 처리로 기존 엔진 공유 캐시 충돌 방지. CORS 정확한 allowlist, 요청 크기 제한, 인증 20회/분/IP 제한, 응답 no-store. 단일 프로세스 전제이며 다중 인스턴스·대규모 부하는 별도 설계가 필요하다.
- `backend/backup.mjs`: WAL 상태를 포함하는 SQLite VACUUM INTO 백업. 새 대상 파일만 허용한다.
- `backend/package.json`, `package-lock.json`, `.env.example`: 실행/마이그레이션/백업/테스트 명령, Node >=24, 환경변수 템플릿. `frontend/.env.example`에 VITE_API_URL 추가. 실제 비밀정보는 기록하지 않음.
- `backend/test/library.test.mjs`: 실제 HTTP와 임시 SQLite로 인증·보안·영속성·회귀 및 순수 활동/시간 함수 검증.
- `frontend/scripts/check.mjs`, `frontend/scripts/lint.mjs`, `eslint.config.mjs`, `frontend/package.json` 및 잠금 파일: npm run check(구문)와 npm run lint 추가. ESLint 10.16.0을 개발 의존성으로 설치해 프론트·백엔드의 미정의 변수/도달 불가 코드 등 런타임 오류 규칙 검사. 기존 스타일을 일괄 재포맷하지 않는다.
- `.gitignore`: backend node_modules, SQLite WAL/SHM 제외. 기존 data/·*.db 제외 유지.
- 문서: `AGENTS.md`, `README.md`, 기존 `KIRO_DEPLOY.md`, `checklist.md`에 이번 구조·절차 추가. 신규 `.kiro/steering/deployment.md`는 always 지침으로 인수인계 경로 연결. 기존 문서와 중복되는 TASK_CHECKLIST.md, KIRO_HANDOFF.md, 루트 .env.example은 생성하지 않았다.
- 삭제한 기존 파일 없음. 팀 기록·디자인 자산·Lambda·S3 배포 스크립트 변경 없음.

### API 및 DB 계약
- 기존 `/api/signup`, `/api/login`, `/api/me`, 일기/포트폴리오/매칭 API는 같은 경로/본문 재사용.
- 서버의 가입·로그인은 local.username 대신 불투명 token 반환. 이후 Authorization: Bearer 사용. 쿠키를 쓰지 않으므로 cross-site 쿠키/SameSite 설정은 필요 없다. HTTPS 전송과 XSS 방어는 필수이며 클라이언트 토큰 localStorage의 한계가 있다.
- `POST /api/logout`: 세션 폐기.
- `GET /api/notifications`: 인증 수신자의 items 최신순 및 unread.
- `PUT /api/notifications/:uuid`: `{read: boolean}`. 타인 소유/없는 UUID는 404, 미인증 401.
- 서버에서는 공개 시연 초기화 API를 제공하지 않는다(404). 기본 demo 계정도 seed하지 않는다.
- migration 001은 CREATE IF NOT EXISTS 및 버전 INSERT OR IGNORE만 수행. 기존 데이터 삭제·초기화 없음. 적용은 backend/에서 `npm run migrate`. 실행 시에도 동일 migration을 멱등 적용한다.

### 검증 기록 및 제한
- Node v24.20.0, npm 11.19.0. `frontend/npm ci` 성공, 취약점 0. Vite 잠금 파일 그대로 사용.
- `backend/npm test`: 실제 HTTP/SQLite 인증·알림 권한·동시 중복 신청·재응답 거부·읽음/읽지 않음·서버 재시작·재로그인·일기 소유권 및 보존·로그아웃, 계절/시간 경계, 활동/쿨타임/확률/대사 중복 방지 3개 테스트 통과(내부 다수 assert).
- Windows 제한 환경에서 기본 Vite config 번들러가 상위 디렉터리 접근 오류를 냈다. 소스 설정을 변경하지 않고 지원 옵션 `npm run build -- --configLoader runner`로 빌드 성공. dev도 동일 옵션 사용.
- 실제 인앱 브라우저 PC 및 390×844: 기존 local demo 로그인→로비, 포트폴리오 생성→대출증 설명 타이핑/다음/닫기, 유지 세션 index→로비, 겨울 저녁 창문·구름 확인.
- 실제 서버 모드 브라우저: 별도 로컬 테스트 계정으로 로그인→알림 1개→모바일 소식함→읽음 0개→새로고침 후 유지→게시판→수락 확인. 콘솔 error/warn 없음.
- 전체 계절/모든 시간대 시각 스냅샷, 장시간 실제 대기, 실제 기기 모션 감소 및 물리 모바일, 운영 HTTPS/CORS/EC2/S3/Lambda 호출은 미검증. 함수 경계 테스트와 CSS/타이머 구조 확인을 실제 운영 검증으로 대체하지 않았다.

### 후속 작업자 주의
서버 모드는 VITE_API_URL을 지정하고 재빌드해야 한다. 기본값은 기존 브라우저 단독 모드다. 기존 브라우저 계정은 서버 DB와 별개이며 **자동 이전은 구현하지 않았다**. 기존 브라우저 JSON/약한 해시/예측 가능 토큰은 신원 증명이 될 수 없어 임의 import API를 추가하지 않았다. 기존 자료는 보존되지만 서버 모드 사용을 위한 재가입 또는 검증된 이전 정책이 필요하다. 운영 전 사용자와 결정한다.

EC2의 서비스명·도메인·TLS·프록시·DB 디스크·보안 그룹은 실제 접근 없이 확인할 수 없다. S3만 갱신하면 서버 알림이 활성화되지 않는다. `KIRO_DEPLOY.md`의 새 서버 준비 및 frontend VITE_API_URL 빌드를 함께 진행하고, 운영에서 실제 두 사용자 테스트 후 체크리스트를 갱신한다. SQLite는 한 프로세스로 실행한다. 백업에는 개인정보가 있으므로 접근 권한을 제한한다.

### 최종 추가 검증 및 수정
- ESLint 설치 시 9 계열의 지원 종료 경고를 확인하여 10.16.0으로 갱신. npm audit 취약점 0, 프론트/백엔드 npm run lint 통과. 백엔드 외부 의존성은 여전히 없음.
- 최종 대조 중 index.js의 setToken import 누락을 복구하고 실제 서버 로그아웃→재로그인→로비를 다시 검증.
- 인앱 브라우저가 기존 prompt()를 지원하지 않는 오류를 확인하여 match.js의 신청을 기존 카드 안의 편지 form(취소/최대 200자/전송)으로 교체. 실제 UI에서 접어 두기→재열기→전송→신청 보냄을 확인. 이전 콘솔 오류는 이 변경의 원인이며 초기 테스트의 콘솔 무오류 관측과 구분한다.
- backend 마이그레이션 두 번 실행 성공, 기존 로컬 테스트 사용자·알림 유지. VACUUM INTO 백업 생성 후 별도 SQLite 읽기로 사용자와 알림 보존 확인. 실제 운영 복구는 미검증.
- PC 및 390px에서 수정된 도움말 버튼 크기, 대출증·호담 대화창, 모바일 가로 메뉴를 재확인.

## 2026-12-10 / junyoung / 후속: 쉬운 대출증·전자음·매칭 채팅

요청: 대출증 설명 이해 개선, NPC의 짧은 전자음, 관심사 매칭 수락 시 자동 대화방.
- `frontend/src/dialogue.js`: CARD_HELP를 “나의 활동 요약표”→팀 발표 예시→날짜/대표 경험/완독의 의미→PDF 보관→실제 대출권과의 구분 순으로 변경. 소리 토글, 키보드 포커스 순환 추가.
- 신규 `frontend/src/hodam-sound.js`: 외부 음원/의존성 없이 AudioContext triangle oscillator의 짧은 음높이 변화를 글자와 함께 재생. 약 85ms 간격 제한/짧은 envelope로 소음 억제. 소리 끄기는 localStorage에 기억, 닫기 시 AudioContext 해제. 오디오 미지원 시 텍스트 유지. 모션 감소 시 타이핑이 즉시 끝나므로 전자음도 생략. 실제 스피커 음량/음색 청취는 미검증.
- `frontend/src/local/server.js`: 수락과 같은 저장 안에서 chat_rooms에 방 생성. 동일 참가자 쌍은 방향과 무관하게 한 방. 기존 수락은 GET /api/chats에서 누락 방만 보완 저장(이 migration 목적의 GET은 상태를 쓰는 예외). 방/메시지는 기존 JSON 상태 문서와 함께 SQLite에 영속 저장. 두 참가자만 조회/전송, sender는 서버 인증값. 메시지 1~2000자, UUID client_id로 재전송 중복 방지, 분당 30개/발신자/방 제한.
- 신규 API: GET /api/chats, GET /api/chats/:uuid/messages(최근 50개), GET /api/chats/:uuid/messages/before/:seq(이전 50개), POST /api/chats/:uuid/messages {content,client_id}. 수락 응답에 room_id 추가, 거절은 null. 타인/없는 방 404, 미인증 401.
- `backend/migrations/002_chat_rooms.sql`, `backend/database.mjs`: 기존 JSON 속성/계정/일기/알림 유지하며 누락 chat_rooms 배열과 버전 2 추가. 기존 migrate 명령으로 001→002 멱등 적용. 방 생성은 사용자 조회 또는 수락 때 진행.
- 신규 `frontend/chat.html`, `frontend/src/pages/chat.js`: 방 목록/편지 말풍선/발신 시각/작성/과거 편지 UI, 4초 폴링과 탭 복귀 갱신. 2인 채팅이며 WebSocket·입력 중 표시·채팅 읽음 확인은 제공하지 않음. 실패 시 초안을 유지하고 동일 client_id로 재시도. 방 전환 중 오래된 응답 무시, 페이지 이탈 시 타이머 정리. 사용자 텍스트는 esc 처리.
- `pages/match.js`: 수락하면 자동 방 이동, 대화하기 링크. `common.js` 상단 대화방 메뉴, `vite.config.js` chat 입력 등록. `style.css`: 기존 프레임·크림/버건디·폰트와 어울리는 편지 UI, 모바일 세로 배치. 새 runtime 의존성·환경변수 없음.
- `backend/test/library.test.mjs`: 수락 전 방 없음/수락 후 생성, 역방향 중복 방 방지, 제3자 조회·전송 404, 중복 전송 1건, 빈/초과 길이 거부, 52개 메시지 페이지, 재시작 보존 검증 추가. 신규 `backend/test/voice.test.mjs`: 오디오 mock으로 음 생성/간격/음소거 기억/해제 검증. 실제 음원 청취 테스트와 구분.
- 실제 브라우저: 기존 수락 방 연결, 전송→새로고침 보존, PC/390×844 채팅, 새 테스트 신청 수락→새 방 자동 이동 확인. 쉬운 설명 표시와 소리 켜기/끄기/재열기 기억 확인. 콘솔 error/warn 없음. 전체 운영 환경/실제 스피커 청취 미검증.
- 이전 “채팅 미추가”, 9개 HTML 등의 기록은 당시 이력이며 이번 후속이 우선한다. 현재 빌드 진입점은 10개다. 원격 push/merge/AWS 배포 없음.
최종 검증: backend `npm test` 4개 통과, frontend lint/check/build(configLoader runner) 성공(10 HTML), migration 001/002 두 번 연속 적용 성공, git diff --check 통과. 오디오 실청취/운영 AWS 검증은 미완료로 유지.

## 2026-12-10 / junyoung / 배포 시작 파일 및 GitHub 공유 준비
사용자가 배포에 쓸 파일/프롬프트를 저장하고 커밋·push, 검증에 문제가 없으면 main 병합까지 요청했다. 이는 이전 push/merge 금지 범위를 이번 요청에 한해 변경하며, 실제 AWS 배포 요청은 아니다.
- 신규 KIRO_DEPLOY_PROMPT.md: 기존 상세 지침부터 읽는 배포 요청 블록, Node 24/환경/DB 백업/001·002 migration/서버/프론트·S3/보안·채팅/복구·기록 순서. 기존 자료 자동 이전 및 운영 삭제·인프라 변경에 대한 승인 원칙 유지.
- 신규 scripts/release-check.mjs: 고정 프로젝트 명령을 순서대로 실행하여 실패 시 중단. 선택 --install은 npm ci 두 서비스에 실행. 기본 실행은 운영 DB 및 AWS/Git 원격을 변경하지 않는다. Node 24 검사, backend 테스트 4개, frontend lint/check/build(configLoader runner), diff check 통과.
- 신규 backend/deploy/library-api.service.example: 기존 관리가 없을 때만 검토할 systemd 템플릿. 실제 계정/경로/Node 경로 placeholder, 비밀값 없음. 실제 Linux 설치/기동은 미검증이며 자동 설치하지 않았다.
- README.md, AGENTS.md, .kiro/steering/deployment.md, KIRO_DEPLOY.md에 진입 파일 안내 추가. 운영 경로/IP/서비스 이름을 추측하지 않았다.
- 최신 origin/main을 fetch하여 기존 작업 기반과 같은 커밋임을 확인. 다른 팀원의 dev/Jeongbin 업데이트는 가져오기만 했고 수정/병합하지 않았다.
- 원격 push와 병합 결과는 실제 확인 후 추가 기록한다. 기존 운영 환경/스피커 청취/자료 이전 미검증 사항은 계속 유효하다.
- 원격 공유 결과: junyoung push 성공, GitHub PR #6 생성(https://github.com/nxtcloud-edu/2026-kusj-proj-team04/pull/6). GitHub에 등록된 CI/check run은 없어 로컬 사전 검증과 GitHub mergeability/보호 규칙을 기준으로 조건부 병합한다. 최종 병합 여부와 커밋은 해당 PR 및 main의 Git 이력에 남기며 확인 전 성공으로 기록하지 않는다. 실제 AWS 변경은 하지 않았다.

## 2026-12-10 / junyoung / 마당을 거쳐 도서관에 들어가는 동선
사용자의 의도를 재확인하여 로그인 시 내부 직행을 마당 시작으로 교정했다. 이전 내부 직행 기록은 당시 구현 이력이며 현재 동선은 “로그인/유지 세션/최초 설정 → entrance 마당 → 문으로 걸어 이동 → library 로비”다.
- frontend/src/pages/index.js: 신규 로그인과 유지 세션 처리 두 곳의 목적지를 entrance로 변경. 미설정 사용자는 기존 setup 보호 유지.
- frontend/src/pages/setup.js: 최초 설정만 entrance로 보내고 기존 프로필 수정은 library 복귀 유지.
- README.md, KIRO_DEPLOY_PROMPT.md, KIRO_DEPLOY.md에 현재 동선 반영. 계절/걷기/인증/채팅/API/DB는 변경하지 않음.
- 최신 origin/main에 팀원이 추가한 public/about.html 및 intro-assets가 있어 최신 main을 fast-forward로 받아 그대로 보존했다. 해당 파일은 수정하지 않았다.
- 검증: frontend lint와 10 HTML build(configLoader runner) 통과. 실제 브라우저 유지 세션 index→마당, 로그아웃/로그인→마당, 문 클릭 후 걷기→로비 도착 확인. 최초 설정 분기는 코드 대조했으며 신규 가입 전체 경로 실기 재검증은 하지 않았다.
- 백엔드나 migration 변경 없음. 반영 시 프론트 빌드/기존 S3 재배포만 필요. 실제 AWS 변경은 하지 않았다.
