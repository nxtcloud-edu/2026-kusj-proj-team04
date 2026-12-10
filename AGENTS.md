# 협업 규칙

사람과 에이전트(Claude Code, Kiro 등) 모두 이 규칙을 따릅니다.

## 작업 전
- 루트 `checklist.md`와 관련 코드를 먼저 읽습니다.
- 최신 `main`에서 시작합니다: `git checkout main` → `git pull origin main`.
- 본인 전용 브랜치에서 작업합니다. 이름은 `dev/<이름>` (예: `dev/junyeong`, `dev/starrym2010`).
- 다른 사람이 커밋하지 않은 변경은 강제로 초기화하지 않고 보존합니다.

## 작업 중
- 프로젝트 구조
  - `frontend/`: Vite 정적 사이트. 계정·일기는 브라우저 localStorage(`src/local/server.js`)에 저장합니다.
  - `lambda/hodam/`: 호담 AI Lambda(Node.js, 함수 URL + Gemini API, 키는 Lambda 환경 변수). 선택 사항이며 없으면 규칙 기반 요약으로 동작합니다.
- 새 HTML 페이지는 `frontend/vite.config.js`의 입력 목록에 등록합니다.
- 비밀번호·API 키·AWS 계정 ID 같은 비밀 정보는 코드, 문서, `checklist.md`에 넣지 않습니다. `frontend/.env.production`은 커밋하지 않습니다.
- 커밋 메시지는 `타입: 무엇을 했는지 한 줄` 형식입니다. 타입은 feat, fix, docs, style, refactor, test, chore 중 하나입니다.

## 작업 후
- `checklist.md`의 **기록 양식**대로 본인 기록을 추가합니다. 변경 파일, 검증 결과, 배포 영향 및 후속 작업을 적습니다. 다른 담당자의 기록은 고치지 않습니다.
- 변경이 README의 "한계 및 버그"에 영향을 주면 함께 고칩니다.
- `main`에 직접 커밋·푸시하지 않습니다. 본인 브랜치를 `git push -u origin <브랜치>`로 올리고 `main`으로 PR을 엽니다.
  - PR 제목: `[Feature] …`, `[Fix] …`, `[Docs] …`
  - PR 본문: 작업 내용 / 스크린샷 / 테스트 방법 / 참고 사항
- PR 병합은 팀원 또는 팀장(Admin)이 합니다.

## 배포
- 배포는 `frontend/dist`의 내용물을 기존 S3 버킷 `kusj-dl-37-s3`(us-east-1)에 올립니다.
- 배포 작업을 맡은 에이전트(Kiro 포함)는 실행 전에 루트 `KIRO_DEPLOY.md`를 읽고, frontend 기준 빌드, 대상 확인, 백업, 운영 검증, 작업 기록 절차를 따릅니다.
- Lambda 설정과 처음 배포하는 방법은 `DEPLOY_AWS.md`에 있습니다.

## 2026-12-10 junyoung 확장 구조 및 인수인계
- 이번 사용자 지정 작업 브랜치는 `junyoung`이다. 원격 push/merge/실제 AWS 변경은 별도 요청 없이 하지 않는다.
- `frontend/`는 기존 Vite/순수 JS와 픽셀 디자인을 유지한다. `VITE_API_URL` 미설정이면 기존 브라우저 localStorage 모드, 설정하면 `backend/`의 실제 HTTP API/SQLite/서버 세션 모드다. 로컬 토큰을 서버 인증에 사용하지 않는다.
- `backend/`는 Node >=24, 외부 패키지 없이 기존 `frontend/src/local/server.js` 비즈니스 엔진을 저장소·비밀번호 훅으로 재사용한다. 단일 프로세스로 실행하며 DB_PATH/기존 데이터를 보존한다.
- 작업 시작 시 `checklist.md`와 `docs/DEVELOPMENT_LOG.md`를 읽는다. 배포 상세 인수인계는 기존 `KIRO_DEPLOY.md`의 **2026-12-10 junyoung** 절, Kiro 자동 지침은 `.kiro/steering/deployment.md`에 있다. 같은 역할의 새 TASK_CHECKLIST.md/KIRO_HANDOFF.md를 중복 생성하지 않는다.
- 프론트 환경변수는 `frontend/.env.example`, 서버 환경변수는 `backend/.env.example` 참조. 실제 비밀 값·사용자 기록·DB를 Git 또는 S3에 넣지 않는다.
- 이미 구현된 호담 대화·알림·활동·풍경을 다시 구현하지 말고 체크리스트와 코드를 대조한다. 기존 세계관·폰트·프레임·자산·팀 기록을 보존한다.
- 운영 데이터 삭제, 인프라 변경, 서비스 중단 가능 작업은 사용자 승인 후 진행한다. 브라우저 계정을 검증 없이 서버로 import하지 않는다.

배포 실행 프롬프트: `KIRO_DEPLOY_PROMPT.md`. 공통 사전 검증은 루트 `node scripts/release-check.mjs`(선택 --install), 상세 배포·백업·롤백은 기존 KIRO_DEPLOY.md를 따른다. systemd 참고 템플릿은 backend/deploy/library-api.service.example이며 기존 관리가 없을 때만 실제 값 치환·검토 후 사용한다.
