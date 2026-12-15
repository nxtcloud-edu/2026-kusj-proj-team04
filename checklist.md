# 팀 에이전트 작업 체크리스트

작업 전 이 파일과 관련 코드를 읽고 자신의 브랜치에서 작업하세요. 다른 사람 기록은 보존하고 작업별 변경 사항, 검증 결과, 배포 영향을 추가하세요. 비밀번호와 API 키는 기록하지 마세요.

## 기록 양식
- [ ] 날짜 / 담당자 / 브랜치 / 작업 내용
  - 변경 파일:
  - 검증 결과:
  - 배포 영향 및 후속 작업:

## 2026-12-08 / junyeong / dev/junyeong
- [x] 협업 체크리스트 및 AGENTS.md 작성
- [x] 관심 분야 복수 선택: setup.js, local/server.js, backend/handler.py
  - 없음은 배타적. 기존 interest 문자열에 ' / '로 구분, 최대 500자. 기존 단일 선택 호환.
- [x] 로그인 및 최초 설정 후 야외 입장: entrance.html, entrance.js, index.js, setup.js, library.js, walk.js, style.css, vite.config.js
  - 기존 픽셀 자산·이동·길찾기 재사용. 방향키/WASD, Enter/Space, 클릭/터치 지원.
- [ ] 프로덕션 빌드 및 로컬 검증
- [ ] 팀 검토 후 GitHub push / AWS 배포 (아직 수행하지 않음)

### 검증 결과
- [x] npm ci / npm run build 성공 (9개 HTML 생성), git diff --check 통과
- [x] 로컬 demo 로그인 → 앞마당 → 문 클릭 자동 이동 → 로비 도착 확인
- [x] 개발·IT + 데이터·AI 선택 저장 및 내 정보 재진입 시 두 선택 유지 확인
- [x] 요약 관심 키워드 및 매칭은 복수 분야 교집합을 반영
- 참고: 배포 사이트는 브라우저에서 ERR_BLOCKED_BY_CLIENT로 접속 불가. 제공 계정은 사용하지 않았고 로컬 demo로 검증. AWS 배포와 push는 미수행.

## 2026-12-08 / junyeong / 재로그인 오류 보완
- [x] 요청마다 최신 localStorage를 읽어 다른 탭의 신규 계정 누락 및 오래된 데이터 덮어쓰기 방지
- [x] 조회·로그인 시 불필요한 DB 저장 제거
- [x] 저장 실패 시 회원가입 성공으로 처리하지 않고 오류 반환
- [x] 미등록 계정·비밀번호 불일치 안내 분리, 브라우저/주소별 저장 안내 추가
- 로컬 UI에서 신규 계정 생성 → 로그아웃 → 재로그인 성공 확인. 사용자 계정의 직접 원인은 아직 특정하지 못함.
- [x] 회귀 검증 통과: 다른 탭 가입 후 로그인, 새 페이지 재로그인, 잘못된 비밀번호 거절, 로그인 시 저장 생략, 저장 실패 시 가입 거절. 최종 프로덕션 빌드 성공.

## 2026-12-08 / junyeong / AWS 배포본 재로그인 진단
- [x] 실제 S3 번들 확인: 브라우저 localStorage 모드, 수정 전 코드 사용 중
- [x] 실제 배포 번들로 재현: 기존 탭 A에서 조회 → 탭 B 가입 → A 로그인 401, A 조회 후 새 페이지에서도 계정 소실
- [x] 요청마다 최신 DB 읽기 및 조회 시 저장 제거로 해당 경로 수정
- [x] 저장소 접근 불가·JSON 손상 시 데이터 초기화/덮어쓰기 방지
- [ ] AWS 반영: 이 환경에 AWS CLI/배포 자격 증명이 없어 배포 패키지 전달. 반영 후 운영 사이트 검증 필요.
- [x] 최종 빌드 번들 회귀 검증 통과: 탭 간 가입·재로그인, 조회 후 새 페이지 재로그인, 저장 실패, 손상 데이터 보존. S3 업로드용 zip 생성.

## GitHub 공유 준비
- [x] 수정 소스 및 releases/junyeong-s3-login-fix.zip을 함께 커밋 대상으로 준비
- [x] releases/README.md에 S3 업로드 및 frontend 빌드·배포 방법 기록
- AWS 운영 배포는 팀원이 별도로 수행. 이번 작업은 dev/junyeong 브랜치 공유.

## 2026-12-08 / junyeong / Kiro 배포 인계 문서
- [x] KIRO_DEPLOY.md 추가: frontend 실행 위치, 대상 브랜치·버킷·리전, AWS 인증·환경 점검, 기존 파일 백업, PowerShell/Bash 배포, 재로그인·복수 선택·앞마당 운영 검증, 롤백 절차
- [x] AGENTS.md와 releases/README.md에 가이드 연결
- [x] 기존 deploy.mjs 및 빌드 설정과 명령 비교, 문서 경로와 git diff --check 확인
- 문서 작업이며 AWS 업로드는 수행하지 않음. 운영 배포·검증은 배포 담당자가 기록할 것.

## 2026-12-09 / starrym2010 / dev/starrym2010
- [x] 2026-12-09 / starrym2010 / dev/starrym2010 / 호담 AI를 Lambda 함수 URL + Bedrock(Nova Lite, us-east-1)으로 전환하고 불필요한 파일 정리
  - 변경 파일: lambda/hodam/lambda_function.py(신규), frontend/src/local/ai.js, frontend/src/common.js, frontend/src/pages/index.js·book.js·library.js, frontend/src/local/server.js·seed.js, frontend/.env.example, frontend/.env.development, frontend/package.json·package-lock.json, frontend/scripts/deploy.mjs, .gitignore, DEPLOY_AWS.md, KIRO_DEPLOY.md, README.md. 삭제: app.py, ai.py, db.py, seed_demo.py, requirements.txt, Dockerfile, .dockerignore, .env.example, templates/, static/, backend/, template.yaml, samconfig.toml, releases/
  - 검증 결과: Lambda 핸들러 단위 테스트(가짜 Bedrock) 통과. npm run build 성공(HTML 9개, 번들에 Gemini 코드 없음). 로컬 브라우저에서 가짜 Bedrock 함수 URL로 요약·추가 질문·최종 포트폴리오 확인, Lambda 중단 시 규칙 기반 요약 전환 확인. deploy.mjs의 localhost 차단 확인. 실제 AWS Lambda·Bedrock 호출은 미검증(자격 증명 없음).
  - 배포 영향 및 후속 작업: 브라우저의 Gemini 직접 호출과 VITE_GEMINI_API_KEY, VITE_API_URL 원격 모드 제거. 데이터 저장 방식(localStorage)은 그대로라 기존 계정 영향 없음. AI를 켜려면 DEPLOY_AWS.md 1장대로 Lambda를 만들고 VITE_AI_URL을 넣어 다시 빌드. VITE_AI_URL 없이 배포하면 기본 요약 모드.

## 2026-12-10 / starrym2010 / dev/starrym2010
- [x] 2026-12-10 / starrym2010 / dev/starrym2010 / 웹페이지 사용 점검 후 README 한계·버그와 협업 문서 정리
  - 변경 파일: README.md(한계 및 버그), AGENTS.md, checklist.md, DEPLOY_AWS.md, KIRO_DEPLOY.md
  - 검증 결과: 로컬 빌드(npm run build → vite preview)에서 신규 가입 → 내 정보 → 앞마당 → 로비 → 책장 → 일기 → 포트폴리오 → 매칭, demo 계정 쪽지 → 중간 포트폴리오 → 30일째 일기 → 최종 포트폴리오 → 대출증까지 직접 사용. 운영 사이트(kusj-dl-37-s3) 응답 확인: index·entrance 200, 번들은 dev/starrym2010 빌드와 같음, VITE_AI_URL 미설정, HTML·번들에 Cache-Control 없음. 코드 변경 없음, 문서만 수정.
  - 배포 영향 및 후속 작업: 배포 영향 없음. 부스(12-15) 전에 고칠 후보: demo 계정 초기화 방법, 개발자용 안내 문구 숨기기, 키워드 오탐·조사 오류, 한글 아이디 안내, 재배포 시 npm run deploy로 HTML no-cache 설정. 자세한 내용은 README "한계 및 버그".
- [x] 2026-12-10 / starrym2010 / dev/starrym2010 / 사이트 폰트를 픽셀 폰트 Mona 12(한국어 텍스트판)로 변경
  - 변경 파일: frontend/public/assets/fonts/Mona12TextKR.woff2·Mona12TextKR-Bold.woff2·OFL-Mona.txt(신규), frontend/src/style.css(@font-face, --serif·--sans), HTML 9개(Google Fonts 링크 제거, 폰트 preload)
  - 검증 결과: npm run build 성공, dist/assets/fonts에 폰트 포함. 로컬 미리보기에서 Mona12 400·700 로드와 한글 글리프 확인, 로비·일기·포트폴리오 화면 레이아웃 이상 없음.
  - 배포 영향 및 후속 작업: 외부 Google Fonts 요청이 없어짐. 폰트 파일이 약 1.6MB 늘어나 첫 접속이 조금 느려질 수 있음(이후 캐시). 라이선스는 SIL OFL 1.1이며 OFL-Mona.txt를 함께 배포.
- [x] 2026-12-10 / starrym2010 / dev/starrym2010 / README 알려진 버그 수정
  - 변경 파일: frontend/src/local/server.js(AI 응답 후 저장소 다시 읽기, POST /api/demo/reset), frontend/src/local/ai.js(키워드 단어 단위 매칭·제외어, 조사, 성과 표현 추가, 대표 경험 고르게 선택), frontend/src/pages/index.js(시연 계정 안내·초기화 버튼, 아이디 안내 문구), frontend/src/pages/library.js(책 꺼내기·오늘 일기 쓰기 → 오늘 일기, 배지는 개발 서버에서만), frontend/src/pages/book.js·summary.js(개발자 안내는 개발 서버에서만), frontend/src/common.js(설정 전 이동 시 오류 대신 멈춤), frontend/src/style.css(text-btn, #card 여백), README.md
  - 검증 결과: npm run build 성공, 빌드 번들에 개발자용 문구 없음. 로컬 미리보기에서 시연 계정 초기화(demo 30편·포트폴리오 2권 → 29편·0권, visitor 계정 유지), 한글 아이디 안내 문구, 아이디 고친 뒤 가입 성공, 설정 전 책장 접근 시 새 콘솔 오류 없음, 로비 버튼 → write.html?date=오늘, "시연했다" 성과 인식, 최종 포트폴리오에서 공공·사회 오탐 없음·조사 정상·대표 경험 11-11~12-10 고르게, 대출증 보기 위치 확인. 기존 demo 일기의 요약은 초기화해야 새 규칙으로 다시 만들어짐.
  - 배포 영향 및 후속 작업: 저장 형식 변경 없음, 기존 계정 영향 없음. 운영 반영은 KIRO_DEPLOY.md 절차로 npm run deploy 사용(HTML no-cache). 남은 문제: 로그인마다 앞마당 거치기(의도된 연출), AI 대기 시간, 운영 Cache-Control 없음.
- [x] 2026-12-10 / starrym2010 / dev/starrym2010 / 뒤로가기 캐릭터 모습·로비 카펫 겹침 수정
  - 변경 파일: frontend/src/walk.js(뒤로가기로 페이지가 복원될 때 pageshow에서 캐릭터를 기본 모습으로, 이동 키·목적지 초기화), frontend/public/assets/backgrounds/bg_library_hall.png(카펫이 덮은 가운데 책장 두 개의 아래 모서리를 같은 모양 책장 픽셀로 다시 그림), README.md
  - 검증 결과: npm run build 성공. 로컬 미리보기에서 앞마당 → 도서관 입장 → 뒤로가기 후 hodam_idle.png 확인, 복원(persisted) pageshow 재현 시 hodam_wave → hodam_idle 확인. 로비 화면에서 카펫이 책장 뒤에 보임.
  - 배포 영향 및 후속 작업: 저장 데이터 영향 없음. 배경 PNG는 1주 캐시라 재배포 직후 예전 그림이 보이면 새로고침.
- [x] 2026-12-10 / starrym2010 / dev/starrym2010 / 호담 캐릭터 이미지를 원본 캐릭터 시트에 맞게 다시 그림
  - 변경 파일: frontend/public/assets/character/hodam_{idle,wave,cheer,surprise,think,read,sleep,avatar}.png
  - 검증 결과: 팀 원본 캐릭터 시트 2장(카카오톡 공유 이미지)의 특징(王자 이마 무늬, 볼 줄무늬, 세로로 긴 눈, 넓은 흰 입가, 네모 귀와 흰 귀털, 버건디 조끼·흰 깃·분홍 넥타이, 흰 손발, 주황 꼬리, 볼터치 없음)을 반영해 같은 기본형에서 포즈 8개를 그림(1칸 = 6px). npm run build 성공, 로컬 미리보기에서 앞마당·로비 플레이어, 로그인 화면(wave), 일기 요약(read) 표시 확인.
  - 배포 영향 및 후속 작업: 파일 이름이 같아 코드 변경 없음. 이미지는 1주 캐시라 재배포 직후 예전 그림이 보이면 새로고침. 포즈를 더 다듬으려면 원본 시트와 비교해 픽셀 단위로 조정.
- [x] 2026-12-10 / starrym2010 / dev/starrym2010 / 예전 호담 그림이 캐시로 남는 문제, 로비 캐릭터가 상단 메뉴 위로 올라오는 문제 수정
  - 변경 파일: frontend/vite.config.js(public/assets 내용 해시로 버전값을 만들어 CSS url·HTML href에 ?v= 추가, __ASSET_VERSION__ 정의), frontend/src/common.js(asset()에 ?v= 추가), frontend/src/style.css(.map isolation: isolate), README.md
  - 검증 결과: npm run build 성공, dist의 CSS·HTML·JS 이미지와 폰트 주소에 ?v=058ad79f 확인(폰트 preload와 CSS 주소 일치). 로컬 미리보기 로비에서 캐릭터가 상단 메뉴 아래로 지나감(elementFromPoint = topbar), 책상 클릭 시 hodam_idle → hodam_wave(?v= 포함) 새 그림 확인.
  - 배포 영향 및 후속 작업: 이번 배포에서 이미지·폰트를 한 번 새로 받음. 이후에는 public/assets가 바뀐 빌드에서만 주소가 바뀜. HTML은 계속 no-cache로 올려야 함(npm run deploy).
- [x] 2026-12-10 / starrym2010 / dev/starrym2010 / 손 흔드는 호담(wave)의 팔 길이 줄임
  - 변경 파일: frontend/public/assets/character/hodam_wave.png
  - 검증 결과: 팔을 어깨~손끝 12칸에서 9칸으로 줄여 손이 볼 높이에 오게 함(이미지 크기 168×150 그대로). 다른 포즈 7개는 픽셀 비교로 변화 없음 확인. npm run build 성공, 이미지 버전값이 c585b1fe로 바뀌어 캐시 없이 새 그림 표시. 로컬 미리보기 매칭 화면에서 확인.
  - 배포 영향 및 후속 작업: 없음.
- [x] 2026-12-10 / starrym2010 / dev/starrym2010 / 손 흔드는 호담(wave)을 원본 포즈에 맞게 다시 다듬음
  - 변경 파일: frontend/public/assets/character/hodam_wave.png
  - 검증 결과: 원본 시트의 손 흔드는 포즈처럼 둥근 흰 손을 턱 높이 얼굴 바로 옆에 두고, 팔은 턱 아래로 짧게 이어지게 함. 효과선 3개를 손 둘레에 부채꼴로 배치. 이미지 174×150. 다른 포즈는 파일 비교로 변화 없음. npm run build 성공(이미지 버전 f6468578), 로컬 미리보기 매칭 화면에서 확인.
  - 배포 영향 및 후속 작업: 없음.
- [x] 2026-12-10 / starrym2010 / dev/starrym2010 / 손 흔드는 호담(wave)을 사용자가 보낸 원본 그림에 맞춤
  - 변경 파일: frontend/public/assets/character/hodam_wave.png
  - 검증 결과: 원본처럼 큰 흰 손(4칸)이 얼굴 왼쪽 아래(볼 앞)에 겹치고, 팔은 어깨로 비스듬히 짧게 이어지며, 효과선 3개가 손 왼쪽 위로만 퍼지게 함. 이미지 168×150. 다른 포즈는 파일 비교로 변화 없음. npm run build 성공(이미지 버전 235c7552), 로컬 미리보기 매칭 화면에서 확인.
  - 배포 영향 및 후속 작업: 없음.
- [x] 2026-12-10 / starrym2010 / dev/starrym2010 / 호담 캐릭터 이미지 7종을 직접 그린 새 그림으로 교체
  - 변경 파일: frontend/public/assets/character/hodam_{idle,wave,cheer,surprise,think,read,sleep}.png (avatar는 그대로)
  - 검증 결과: 파일 이름이 코드와 같아 코드 변경 없음. npm run build 성공, 이미지 버전값 24c3d046으로 바뀌어 캐시 없이 새 그림 표시.
  - 배포 영향 및 후속 작업: 이미지가 각 1024×1024·약 1.2~1.4MB(캐릭터 폴더 합계 약 8.9MB)라 첫 접속 시 로딩이 길어질 수 있음. 그림마다 캐릭터 크기와 아래 여백(0~104px)이 달라 로비에서 idle↔wave 전환 시 크기·위치가 바뀌어 보일 수 있음. 배경에 거의 투명한 얼룩 픽셀이 있음. hodam_avatar.png는 예전 그림. 필요하면 같은 크기로 잘라 줄이는 작업 필요.
- [x] 2026-12-10 / starrym2010 / dev/starrym2010 / 새 호담 그림 7종을 같은 기준으로 정렬하고 용량 줄임, avatar를 새 그림으로
  - 변경 파일: frontend/public/assets/character/hodam_*.png (8종), frontend/src/style.css(.hodam .char 140→200px·모바일 90→130px, .reminder img 72→96px, .thinking img 110→160px, .map .player 8.3%→14.4%)
  - 검증 결과: 반투명 얼룩(알파 64 이하) 제거, 이마~눈 높이 머리 너비를 220px로 맞춰 7장을 같은 424×328 캔버스에 발끝 아래·머리 가운데로 정렬, 256색으로 저장. 캐릭터 폴더 8.9MB → 124KB(장당 8~17KB). avatar는 새 idle 얼굴로 128×108. npm run build 성공(이미지 버전 f10e71eb). 로컬 미리보기 로비에서 idle과 wave의 화면 위치·크기가 같음(128×99), 말풍선 호담 200×155 표시 확인.
  - 배포 영향 및 후속 작업: 그림 원본(1024px)은 커밋 f9d0ef4에 남아 있음. 그림을 다시 바꿀 때는 같은 캔버스 기준으로 맞춰야 화면 크기가 일정함.
- [x] 2026-12-10 / starrym2010 / dev/starrym2010 / 로비에서 호담이 책상 뒤에 있어도 앞에 그려지는 문제 수정
  - 변경 파일: frontend/public/assets/backgrounds/fg_library_desk.png·fg_library_stools.png(배경에서 오려 낸 책상·의자, 가장자리에서 이어진 바닥·카펫만 투명 처리), frontend/src/pages/library.js(앞 레이어 img 추가), frontend/src/walk.js(.fg 위치·z-index = 아래 가장자리 y), frontend/src/style.css(.map .fg), README.md
  - 검증 결과: npm run build 성공. 로컬 미리보기 로비에서 호담 발 y=620(책상 뒤)일 때 몸이 책상·책·램프에 가려지고 얼굴만 보임, y=720(책상 앞)일 때 책상 위로 보임. 콘솔 오류 없음.
  - 배포 영향 및 후속 작업: 앞마당(나무·가로등·벤치)은 아직 같은 처리가 없음.
- [x] 2026-12-10 / starrym2010 / dev/starrym2010 / 호담 AI Lambda를 Python에서 Node.js로 옮김
  - 변경 파일: lambda/hodam/index.mjs(신규, 핸들러 index.handler), lambda/hodam/lambda_function.py(삭제), DEPLOY_AWS.md(1-2 함수 만들기를 Node.js 기준으로, 5장 확인 방법), KIRO_DEPLOY.md(연결 확인 문구), frontend/src/local/ai.js(주석)
  - 검증 결과: 프롬프트·응답 키 검증·형식 오류 1회 재시도·오류 코드(400/502)를 Python 버전과 같게 옮김. 가짜 Bedrock 클라이언트로 node 테스트 8가지 통과(함수 URL·콘솔 이벤트·base64 본문, 재시도, 권한 오류 502, 잘못된 입력 400, 포트폴리오 최근 100편). 실제 AWS에서는 아직 실행하지 않음. 팀이 받은 기존 함수 URL은 다른 코드(noteId)가 올라가 있어 400을 돌려주고 CORS 허용이 없음을 확인.
  - 배포 영향 및 후속 작업: 기존 Node.js 함수의 코드를 index.mjs로 교체하고 제한 시간 1분, Bedrock 권한, 함수 URL CORS, 예약 동시성을 설정해야 함(DEPLOY_AWS.md 1장). 교체 후 함수 URL로 실제 호출 테스트, frontend/.env.production에 VITE_AI_URL 넣고 npm run deploy로 재배포.
- [x] 2026-12-10 / starrym2010 / dev/starrym2010 / 호담 AI Lambda를 Bedrock 대신 Gemini API로 호출
  - 변경 파일: lambda/hodam/index.mjs(Bedrock SDK → Gemini generateContent REST, 키는 GEMINI_API_KEY 또는 GOOGLE_API_KEY 환경 변수, 기본 모델 gemini-3.6-flash, 호출 55초 제한, 출력 토큰 4000/8000), DEPLOY_AWS.md(1장 Gemini 키·환경 변수 기준, 502 원인 표), README.md, AGENTS.md, KIRO_DEPLOY.md, frontend/src/local/ai.js(주석)
  - 검증 결과: 팀 함수 URL에서 새 Node.js 코드 실행·CORS(운영 주소, content-type, POST) 정상 확인. Bedrock 호출은 수업 실행 역할에 권한이 없어 502였음. Gemini 버전은 가짜 fetch로 node 테스트 9가지 통과(정상, 형식 오류·빈 응답 재시도, 403·429 → 502, 키 없음 → 호출 없이 502, GOOGLE_API_KEY 인식, 잘못된 입력 400, 포트폴리오). 실제 Gemini 호출은 콘솔에 코드 교체 후 확인 필요.
  - 배포 영향 및 후속 작업: Lambda 콘솔에서 index.mjs를 이 버전으로 다시 교체하고, 환경 변수에 키가 GEMINI_API_KEY(또는 GOOGLE_API_KEY) 이름으로 있는지 확인. 실제 응답 시간을 보고 frontend 대기 시간(25초/50초) 조정, VITE_AI_URL 넣어 npm run deploy.
- [x] 2026-12-10 / starrym2010 / dev/starrym2010 / 호담 AI Lambda를 사이트 빌드에 연결, 포트폴리오 대기 시간 70초
  - 변경 파일: frontend/src/local/ai.js(포트폴리오 대기 50초 → 70초), frontend/.env.example(주석의 람다 파일 이름), README.md(대기 시간). frontend/.env.production(VITE_AI_URL)은 로컬에만 만들고 커밋하지 않음
  - 검증 결과: 교체한 Lambda(Node.js + Gemini)를 운영 주소 Origin으로 실제 호출 — 하루 요약 200(첫 호출 11.6초, 이후 5.1초), 일기 30편 포트폴리오 200(30.0초), CORS 허용 확인, 응답이 일기 내용 기반의 자연스러운 문장. npm run build 성공, 함수 URL이 번들에 들어가고 API 키는 dist에 없음, 배포 스크립트의 localhost 차단 검사 통과. 운영 사이트 화면에서의 확인은 배포 후 필요.
  - 배포 영향 및 후속 작업: 배포하는 곳(EC2 등)에도 frontend/.env.production에 VITE_AI_URL을 넣고 빌드해야 AI가 켜짐(파일이 git에 없음). npm run deploy로 올린 뒤 demo 계정으로 일기 저장·포트폴리오 생성, 개발자 도구에 CORS·호담 AI 경고 없는지 확인. 로컬 미리보기에서 AI를 보려면 함수 URL CORS에 http://localhost:4173 추가 필요.
- [x] 2026-12-10 / starrym2010 / dev/starrym2010 / 하루 요약에서 역량과 겹치는 키워드를 한 번만 표시
  - 변경 파일: frontend/src/summary.js(역량·키워드 칩을 대소문자·띄어쓰기 무시하고 중복 제거, 역량 쪽을 우선)
  - 검증 결과: 운영 사이트에서 Gemini 요약에 '디버깅'이 역량·키워드에 두 번 보이는 것을 사용자가 확인. npm run build 성공. 로컬 미리보기에서 역량 [디버깅, 문제 해결, 웹 개발] + 키워드 [로그인 오류, 디버깅, Web 개발, 문제해결, …]일 때 키워드에서 디버깅·문제해결이 빠짐, 콘솔 오류 없음. 테스트로 바꾼 demo 데이터는 되돌림.
  - 배포 영향 및 후속 작업: 화면 표시만 바뀌고 저장 데이터·매칭 계산은 그대로. 다음 배포에 포함.
- [x] 2026-12-10 / starrym2010 / dev/starrym2010 / 책 화면과 README에 도서 대출증 설명 추가
  - 변경 파일: frontend/src/pages/book.js(대출증 위에 설명 문단, 인쇄 제외), frontend/src/style.css(.card-intro, #card 이동 여백 72→116px), README.md(6. 포트폴리오 생성)
  - 검증 결과: npm run build 성공. 로컬 미리보기에서 demo 초기화 → 오늘 일기 저장 → 최종 포트폴리오 생성 → 책 화면에서 설명과 대출증 표시 확인. 창 폭 746px(상단 메뉴 두 줄)에서 '대출증 보기'를 눌러도 제목이 메뉴에 가려지지 않음(제목 116px, 메뉴 아래 96px).
  - 배포 영향 및 후속 작업: 점검 중 찾은 문제(매칭 키워드가 소문자로 표시, 기본 요약 대출증 기록이 「」 해냄! 형태로 잘림, 기본 요약이 '찾았다·고쳤다'를 성과로 못 봄)는 별도로 정리.
- [x] 2026-12-10 / starrym2010 / dev/starrym2010 / 매칭 키워드 표기, 기본 요약 대출증 제목·성과 단어 수정
  - 변경 파일: frontend/src/local/server.js(매칭 키워드를 비교용 키 → 원래 표기 Map으로), frontend/src/local/ai.js(plainHeadline으로 「」 안 내용만 대표 경험 제목에 사용, 성과 표현 6개 추가), README.md(고친 버그)
  - 검증 결과: npm run build 성공. 로컬 미리보기(AI가 CORS에 막혀 기본 요약)에서 demo 초기화 → "로그인 오류 원인을 드디어 찾았다…고치고" 일기가 성과 있음으로 처리, 최종 포트폴리오 대출증 기록이 「」·해냄! 없이 표시되고 12-10 기록 포함, 매칭 공통 키워드가 개발·IT로 표시·점수 55% 그대로. 콘솔 오류 없음.
  - 배포 영향 및 후속 작업: 저장 형식 변경 없음. 매칭 비교에서 띄어쓰기만 다른 키워드도 같은 단어로 셈. 이미 만들어진 기본 요약 포트폴리오의 제목은 그대로이고 새로 엮을 때 반영(demo는 처음 상태로 되돌리기로 새로 만들어짐).
- [x] 2026-12-10 / starrym2010 / dev/starrym2010 / 브라우저 기본 창(prompt·confirm)을 사이트 테마 창으로 교체
  - 변경 파일: frontend/src/common.js(ask: <dialog> 기반 확인·입력 창), frontend/src/pages/match.js(열람 신청 한마디 입력), frontend/src/pages/index.js(처음 상태로 되돌리기 확인), frontend/src/style.css(dialog.ask), README.md(고친 버그)
  - 검증 결과: npm run build 성공, src에 confirm·prompt·alert 호출 없음. 로컬 미리보기에서 열람 신청 창이 기본 문구 선택 상태로 열리고, 글을 바꿔 Enter → 신청 저장('백엔드 스터디 같이 해요!')·토스트 표시. 되돌리기 창에서 Esc → 아무것도 바뀌지 않음, 되돌리기 → demo 일기 29편·보낸 신청 삭제·안내 문구 표시. 콘솔 오류 없음.
  - 배포 영향 및 후속 작업: 저장 형식 변경 없음. 다음 배포에 포함.

## 2026-12-10 / junyoung / junyoung / 살아 있는 경험 도서관 UX 및 서버 알림
- 사용자 요청에 따라 main 기준 새 로컬 브랜치 `junyoung` 사용. 시작 시 변경 없음. push/merge/AWS 변경 금지.
- [x] 기존 프로젝트 구조 및 소스코드 분석
- [x] 기존 프론트엔드 디자인 및 UI/UX 분석 (Mona12, 크림/버건디, 픽셀 자산, 9-slice 프레임)
- [x] 기존 백엔드, 인증 및 데이터베이스 구조 분석 (localStorage 모의 서버 + AI Lambda, 기존 EC2 앱 서버 없음)
- [x] 요구사항별 구현 계획 및 수정 대상 파일 정리
  - common: 원격 API와 소식함 연결, 기존 브라우저 모드 유지
  - local/server: 기존 비즈니스 로직 공유, 연락처 응답 제거, 매칭 알림과 소유권
  - backend: Node 24 내장 SQLite·scrypt·HTTP 서버, 세션, SQL 마이그레이션
  - dialogue/book: 기존 호담과 프레임을 재사용한 대출증 설명
  - world/library/entrance/index/style: 기기 현지 계절·시간과 창문, 차분한 애니메이션
  - activity/shelf: 실제 작성 날짜 기반 대사, 기존 쪽지 위치와 중간 포트폴리오 유지
- [x] 호담이 대출증 도움말 버튼 및 NPC 대화창·타이핑 검증
- [x] 실제 대출증 기능에 맞는 설명 검증
- [x] 기존 개인 연락처 공유 기능 제거 검증
- [x] 매칭 기반 인앱 알림 시스템 및 UI·읽지 않은 개수 검증
- [x] 알림 읽음 상태·영속성·접근 권한 및 보안 검증
- [x] 로그인 이후 내부 자동 진입·세션 유지·접근 권한 검증
- [ ] 계절별·시간대별 외부 및 내부 창문 동기화 검증
- [ ] 실시간 시간대·계절 변경 및 구름·야간 애니메이션 검증
- [ ] 모션 감소 및 애니메이션 성능 검증
- [ ] 실제 활동 분석·대사 그룹·등장 확률·쿨타임·중복 방지 검증
- [x] 기존 디자인 일관성·PC 및 모바일 UI 검증
- [x] 데이터베이스 마이그레이션 작성 및 검증
- [ ] 기존 기능 회귀·빌드·린트·실행 테스트
- [x] 실제 브라우저 UI 및 애니메이션 검증
- [x] 개발 기록 및 Kiro 배포 인수인계 문서 작성
- [x] 최종 코드·문서·체크리스트 대조 및 결과 정리
- [ ] 실제 AWS 배포 후 검증 (이번 작업 범위 밖, Kiro 후속 작업)
- [ ] 기존 브라우저 계정의 서버 데이터 이전 (자동 이전 금지: 브라우저 토큰으로 신원 확인 불가, 운영 담당자가 별도 이전 정책 결정)

### 최종 검증 범위와 남은 항목
- [x] 프론트 npm ci, npm run check, npm run lint(ESLint 10.16.0), npm run build -- --configLoader runner 통과
- [x] 백엔드 npm test 3개 통과: 실제 HTTP/SQLite 인증·타인 알림 차단·중복 신청·읽음·재시작·재로그인·로그아웃·일기 소유권 및 활동/시간 함수
- [x] SQLite migration 001 두 번 적용·기존 데이터 보존, VACUUM INTO 백업 생성·읽기 검증
- [x] 계절/5시간대 함수 경계 및 실제 일기 기반 활동 그룹·확률·6시간 쿨타임·연속 대사 제외 자동 검증
- [x] 실제 브라우저 PC·390×844에서 호담 타이핑/다음/닫기, 대출증 도움말 배치, 로비 진입, 소식함 읽음/새로고침 유지, 매칭 수락 및 편지 신청 취소/전송 검증
- [x] 기존 로컬 모드 포트폴리오 생성 및 서버 모드 실제 API 일기 저장 회귀 검증
- [x] prompt 미지원 오류 해결(매칭 카드 안 편지 form), 누락 import 복구·재로그인 회귀 확인
- [ ] 모든 계절·모든 시간대의 시각 스냅샷: 겨울 저녁은 실제 확인, 나머지는 함수/CSS 구현만 검증
- [ ] 실제 장시간 접속·계절 경계 및 모션 감소 기기 검증: 1분/탭 복귀 갱신 및 CSS 분기 구현, 실제 대기/물리 기기 테스트 미수행
- [ ] 이스터에그의 기존 중간 포트폴리오까지 실제 브라우저 전체 회귀: 조건/중복/쿨타임 자동 검증, 기존 쪽지 위치와 동작 코드 보존; 확률과 계정 진행 상태로 전체 UI 경로는 미검증
- [ ] 실제 Lambda 호출·운영 HTTPS/CORS·EC2·S3·실기 모바일·부하/운영 DB 복구: AWS 접근/배포는 요청 범위 밖, 후속 Kiro 검증
- 변경 파일/목적/환경/API/DB/명령 및 잔여 작업은 docs/DEVELOPMENT_LOG.md와 KIRO_DEPLOY.md 새 절 참조. 기존 팀 기록 보존, 삭제한 기존 파일 없음.

- 최종 확인: 모든 인수인계/환경 템플릿 실제 파일 존재 확인. 신규/수정 파일을 Git 전달 대상으로 포함하며 DB·백업·실제 .env·node_modules·dist는 제외. 상세 미검증 항목은 위 목록대로 유지한다.

## 2026-12-10 / junyoung / 대출증 쉬운 설명·호담 전자음·자동 채팅 후속
- [x] 기존 junyoung 상태 확인: 시작 시 변경 없음, 기존 커밋 보존
- [x] 대출증 안내를 요약표/실제 예시/완독 의미/PDF 보관 순으로 쉽게 개정
- [x] Web Audio 전자음, 음소거 토글·설정 기억, 닫기 시 자원 해제 구현
- [x] 수락 시 두 사람 전용 채팅방 생성, 역방향 요청 중복 방지 및 기존 수락 매칭 연결
- [x] 실제 DB 메시지 저장·권한·중복 전송 방지·페이지 단위 과거 편지·재시작 보존 HTTP 테스트
- [x] 실제 브라우저 수락→자동 방 이동, 편지 전송·새로고침 보존, 390px 모바일 및 콘솔 확인
- [x] 실제 브라우저 쉬운 설명/소리 켜기·끄기/재열기 시 설정 유지 확인
- [ ] 실제 스피커 청취로 음량·음색 평가: 오디오 노드/음소거/해제 자동 검증과 브라우저 컨트롤 확인, 실제 청취는 미검증
- [ ] EC2 migration 002·서버 재시작·S3 재배포·서로 다른 기기 운영 채팅 확인: 이번 작업은 로컬, AWS 변경 없음
- 변경 파일 및 새 API·migration·동작 한계: docs/DEVELOPMENT_LOG.md 후속 절 및 KIRO_DEPLOY.md 후속 절 참조.
- [x] 최종 backend 테스트 4개(채팅·음성 포함), frontend lint/check 및 10개 HTML 빌드 성공, migration 001/002 연속 두 번 적용 및 diff --check 통과. 기존 문서/데이터 보존.

## 2026-12-10 / junyoung / 배포 파일·프롬프트 및 원격 공유 준비
- [x] 기존 Git 상태 확인(시작 시 clean), 원격 fetch 및 main 기준 변경 검토
- [x] KIRO_DEPLOY_PROMPT.md: EC2 Kiro에 전달할 구체적 실행 프롬프트 저장
- [x] scripts/release-check.mjs: 실제 테스트·린트·구문·10 HTML 빌드 사전 검사 실행 성공
- [x] backend/deploy/library-api.service.example: 실제 서버값 치환이 필요한 참고 템플릿 작성, 자동 설치하지 않음
- [x] README/AGENTS/steering/KIRO_DEPLOY에 위 파일 경로 연결
- [ ] 실제 Linux/systemd 서비스 설치·실행: EC2 접근/배포는 이번 요청 범위 밖
- [x] junyoung 원격 push 및 main 병합 요청을 PR #6으로 등록: https://github.com/nxtcloud-edu/2026-kusj-proj-team04/pull/6 (실제 최종 병합 결과는 GitHub PR/merge commit 이력 참조)

## 2026-12-10 / junyoung / 로그인 진입 동선 재확인
- [x] 사용자 의도를 마당 도착→도서관 문 입장으로 재확인하고 index.js의 로그인/세션 복원 목적지를 entrance로 변경
- [x] setup.js 최초 설정 완료는 마당, 기존 내 정보 수정은 로비 복귀 유지
- [x] 실제 브라우저: 유지 세션 index→마당, 로그아웃→로그인→마당, 문 클릭→걸어서 로비 입장 확인
- [x] 프론트 lint/build 통과. 백엔드/API/DB 변경 없음
- [x] KIRO_DEPLOY_PROMPT.md, KIRO_DEPLOY.md, README.md의 현재 진입 안내 갱신
- 실제 운영 반영은 프론트 재빌드/S3 갱신 필요. AWS 변경은 수행하지 않음.
- [x] 2026-12-10 / starrym2010 / dev/starrym2010 / main(서버 모드·알림·채팅) 병합과 충돌 정리, 기기 간 로그인 로컬 확인
  - 변경 파일: README.md·checklist.md(양쪽 기록 보존, 되돌리기 창 설명 수정), frontend/src/pages/match.js(팀원의 카드 안 편지 신청 사용, 테마 창 제거), frontend/src/pages/book.js(팀원의 호담 대출증 안내 사용, 대출증 설명 문단 제거), frontend/src/pages/index.js(world.js와 ask import 함께 사용), frontend/src/style.css(.card-intro 삭제)
  - 검증 결과: node scripts/release-check.mjs --install 통과(backend 테스트, lint, 구문 검사, 10개 HTML 빌드, diff --check). 로컬 서버 모드(backend/server.mjs + VITE_API_URL)에서 127.0.0.1:5174(모바일 375px)로 가입·기본 정보·일기 저장 → 저장소가 비어 있는 localhost:5174 탭에서 같은 계정으로 로그인 → 책장 1/30과 같은 일기 제목 확인. 콘솔 오류 없음. 테스트 DB는 저장소 밖 임시 폴더에 두었다.
  - 배포 영향 및 후속 작업: 기기 간 로그인은 EC2에 backend를 띄우고 frontend를 VITE_API_URL로 다시 빌드해 S3에 올려야 적용된다(KIRO_DEPLOY.md junyoung 절). 서버 모드는 demo·friend 계정과 처음 상태로 되돌리기를 제공하지 않으므로 부스 시연 계정 준비 방법을 정해야 한다.
- [x] 2026-12-11 / starrym2010 / dev/starrym2010 / 브라우저 탭 제목의 예전 이름과 포트폴리오 대기 문구 수정
  - 변경 파일: frontend/*.html 10개(<title>), frontend/src/pages/book.js·write.js(document.title)의 "· 일기가 경력으로"를 "· 경험 도서관"으로, frontend/src/common.js(최종 포트폴리오 버튼 "(최대 30초)" → "(보통 30초쯤 걸려요)", 실제 대기 한도는 70초)
  - 검증 결과: npm run build 성공, 빌드 결과의 HTML·JS에 예전 이름 없음(about.html 제외). 로컬 미리보기에서 앞마당·일기 쓰기(날짜 제목)·포트폴리오 서가 탭 제목이 "… · 경험 도서관"으로 표시됨. 같은 날 서버 모드(로컬 서버+Gemini)·브라우저 저장 모드·운영 사이트(claudetest1 계정) 기능 점검에서 가입·기본 정보·일기·Gemini 요약·추가 질문·쪽지 중간 포트폴리오·최종 포트폴리오·대출증 안내·매칭 수락/거절·알림·대화방·로그아웃·권한 차단·되돌리기 정상.
  - 배포 영향 및 후속 작업: 프론트 재빌드·S3 배포 시 반영. frontend/public/about.html 바닥글의 "경험 도서관 · 일기가 경력으로???"는 소개 페이지 담당자 확인 필요. 운영 DB에 점검용 claudetest1 계정(일기 1편)이 남아 있음.
- [x] 2026-12-15 / starrym2010 / dev/starrym2010 / 다시 로그인하면 처음 자리에서 시작, 로비에 들어오면 지도에 맞춰 스크롤
  - 변경 파일: frontend/src/common.js(setToken이 로그인·로그아웃·세션 만료 때 sessionStorage의 hodam-pos·hodam-courtyard-pos를 지움), frontend/src/pages/library.js(로비 진입 시 지도 프레임을 상단 메뉴 바로 아래로 스크롤하고 지도에 포커스, 메뉴 높이가 늦게 바뀌면 처음 2초 안에 다시 맞춤, 새로고침 스크롤 복원 끔)
  - 검증 결과: npm run build 성공. 로컬 미리보기(브라우저 저장 모드, demo)에서 앞마당 위치를 옮긴 뒤 나가기→다시 로그인하면 시작 자리(720,880)로 돌아옴. 로비 진입 시 데스크톱(1024px)은 지도 윗변이 메뉴 아래 8px, 모바일(375px)은 메뉴 바로 아래에 맞춰짐. 콘솔 오류 없음.
  - 배포 영향 및 후속 작업: 프론트 재빌드·S3 배포 시 반영. 같은 탭 안에서 책장 등에 다녀올 때의 위치 기억은 그대로 유지된다.
- [x] 2026-12-15 / starrym2010 / dev/starrym2010 / 서버 모드에서 대출증을 확인할 계정을 만드는 스크립트 추가
  - 변경 파일: backend/scripts/create-loan-sample.mjs(새 파일, 작성 기간 30일을 모두 채운 계정을 서버 DB에 추가. 이미 있는 아이디는 건드리지 않고, 서버가 켜져 있으면 멈춤), backend/package.json(npm run sample:loan)
  - 검증 결과: 빈 임시 DB와 로컬 서버 모드 테스트 DB에서 실행 → 30/30일, 같은 아이디로 다시 실행하면 "이미 있는 아이디"로 중단, 서버 실행 중에는 실행 거부. 로컬 서버(Gemini)로 그 계정 로그인 → 로비 "포트폴리오 엮기" → 책 화면과 도서 대출증(완독 행) 표시 확인.
  - 배포 영향 및 후속 작업: 운영 서버에서 쓰려면 EC2에서 서버를 잠시 멈추고 DB를 백업한 뒤 실행해야 한다. 만든 계정은 매칭 후보에 보일 수 있다. 비밀번호는 문서에 적지 않는다.
- [x] 2026-12-15 / starrym2010 / dev/starrym2010 / 아이폰에서 방향 패드를 길게 누르면 글자 선택·복사 메뉴가 뜨는 문제 수정
  - 변경 파일: frontend/src/style.css(.map-wrap과 그 안 이미지에 user-select·-webkit-touch-callout 끔, 이미지 끌기 끔), frontend/src/walk.js(방향 버튼의 touchstart 기본 동작과 contextmenu 막음. 입장(●) 버튼은 click을 써야 해서 touchstart는 막지 않음), frontend/src/pages/library.js(lint 오류: history·ResizeObserver를 window.으로 참조, 동작 같음)
  - 검증 결과: npm run lint 통과(직전 커밋의 library.js 오류 3건 포함 해결), npm run build 성공. 미리보기(375px)에서 방향 버튼 user-select none, touchstart·contextmenu 기본 동작이 막히는 것 확인. 실제 아이폰 길게 누르기와 이동은 기기에서 확인 필요(미리보기 창이 숨겨져 화면 갱신이 멈춰 이동은 시험하지 못함).
  - 배포 영향 및 후속 작업: 프론트 재빌드·S3 배포 시 반영. 부스 전에 아이폰으로 방향 패드 길게 누르기·입장 버튼을 확인한다.
- [x] 2026-12-15 / starrym2010 / dev/starrym2010 / 부스 체험용 29/30일 계정을 만들 수 있게 스크립트에 --days 옵션 추가
  - 변경 파일: backend/scripts/create-loan-sample.mjs(--days 1~30, 기본 30. 29면 오늘만 비워 두어 체험자가 오늘 일기를 쓰면 30/30이 됨)
  - 검증 결과: 빈 임시 DB에서 반복 명령으로 체험 계정 20개 생성(약 23초) → 모두 29/30·오늘 비어 있음. 그중 한 계정이 정한 비밀번호로만 로그인되고, 오늘 일기를 쓰면 30/30·포트폴리오 엮기 가능이 됨.
  - 배포 영향 및 후속 작업: 운영 DB에 만들려면 EC2에서 서버를 멈추고 백업 후 실행. 작성 기간이 만든 날 끝나므로 부스 당일에 만들어야 한다. 비밀번호 규칙은 문서에 적지 않는다.
- [x] 2026-12-15 / starrym2010 / dev/starrym2010 / 운영 사이트(HTTP)에서 대화방 메시지가 전송되지 않는 문제 수정
  - 원인: 대화방 보내기가 crypto.randomUUID()를 쓰는데, 이 함수는 HTTPS·localhost에서만 있어 HTTP로 여는 S3 사이트에서는 보내기 버튼을 누르면 오류가 났다. 로컬 점검은 localhost라 재현되지 않았다.
  - 변경 파일: frontend/src/uuid.js(새 파일, randomUUID가 없으면 getRandomValues로 UUID v4 생성), frontend/src/pages/chat.js(메시지 client_id), frontend/src/local/server.js(브라우저 저장 모드의 알림·대화방 id)
  - 검증 결과: npm run lint 통과, npm run build 성공, backend 테스트 4개 통과. 운영 사이트에서 randomUUID가 없는 것(isSecureContext false) 확인. 같은 조건의 LAN 주소 HTTP 미리보기에서 demo로 열람 신청 수락 → 대화방 자동 생성 → 편지 보내기 → "편지를 전했어요." 표시, 콘솔 오류 없음.
  - 배포 영향 및 후속 작업: 프론트 재빌드·S3 배포 시 반영(서버 재시작 불필요). 장기적으로는 HTTPS(CloudFront 등) 적용 권장.
