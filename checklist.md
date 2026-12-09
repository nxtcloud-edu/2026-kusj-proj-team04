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

## 2026-12-09 / starrym2010 (Claude Code) / dev/starrym2010
- [x] 수업 실습(4.lambda) 방식으로 호담 AI를 Lambda 함수 URL + Bedrock(Nova Lite, us-east-1)으로 전환
  - 변경 파일: lambda/hodam/lambda_function.py(신규), frontend/src/local/ai.js, frontend/.env.example, frontend/.env.development
  - 브라우저의 Gemini 직접 호출과 VITE_GEMINI_API_KEY 제거. 새 설정은 VITE_AI_URL(함수 URL, 비밀 아님). 없거나 실패하면 기존 규칙 기반 요약.
- [x] 쓰지 않는 원격 API 모드(VITE_API_URL) 제거: frontend/src/common.js, pages/index.js. 데이터는 그대로 localStorage(kyunghum-local-db), 기존 계정 영향 없음.
- [x] 불필요한 파일 제거: 예전 Flask 버전(app.py, ai.py, db.py, seed_demo.py, requirements.txt, Dockerfile, .dockerignore, .env.example, templates/, static/), SAM·DynamoDB 백엔드(backend/, template.yaml, samconfig.toml), 소스와 어긋난 releases/ ZIP, 사용하지 않는 @google/genai 의존성
- [x] deploy.mjs: API 키·localhost 주소가 든 빌드 업로드 차단, --region 지정, 리전별 사이트 주소 출력. --delete 미사용 유지.
- [x] 문서: DEPLOY_AWS.md(Lambda 콘솔 설정 + S3 업로드), KIRO_DEPLOY.md(VITE_AI_URL 점검, ZIP 절차 → 콘솔 업로드, AI 확인 항목), README 한계·버그 중 제거된 파일을 가리키던 항목

### 검증 결과
- [x] Lambda 핸들러 단위 테스트(가짜 Bedrock): 코드 블록·앞뒤 문장 섞인 응답 파싱, 형식 오류 1회 재시도 후 502, 잘못된 JSON·mode·짧은 일기·빈 entries 400, 포트폴리오 200
- [x] npm ci 대신 npm install로 lock 갱신 후 npm run build 성공, HTML 9개, 번들에 Gemini 코드 없음
- [x] 로컬 브라우저: 실제 핸들러 코드를 가짜 Bedrock으로 띄운 함수 URL(CORS 포함)로 일기 요약·추가 질문·최종 포트폴리오·책 화면 확인. Lambda 중단 시 즉시 규칙 기반 요약으로 전환 확인
- [x] deploy.mjs가 localhost 주소가 든 빌드를 업로드 전에 중단하는지 임시 복사본으로 확인
- [ ] 실제 AWS Lambda·Bedrock 호출은 미검증 (이 환경에 AWS 자격 증명 없음)

### 배포 영향 및 후속 작업
- AWS 업로드·GitHub push 미수행. 커밋 전 팀 검토 필요.
- AI를 켜려면 DEPLOY_AWS.md 1장대로 us-east-1에 Lambda를 만들고 Nova Lite 모델 액세스·함수 URL CORS·제한 시간 1분을 설정한 뒤 VITE_AI_URL을 넣어 다시 빌드.
- VITE_AI_URL 없이 배포하면 지금과 같은 기본 요약 모드로 동작.
