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
