# Kiro 작업 지침: 기존 AWS S3 사이트 배포

> 최신 진입 동선(2026-12-10 재확인): 로그인·세션 복원·최초 설정 → 앞마당 → 문을 통한 로비 입장. 과거 기록의 내부 직행 동선보다 이 내용을 우선한다.

Kiro 또는 배포 담당자는 실제 업로드 전에 이 문서, `AGENTS.md`, `checklist.md`, `frontend/scripts/deploy.mjs`를 읽으세요. 이 문서는 배포 절차이며, 문서를 읽는 것만으로 배포 실행을 요청받았다고 판단하지 마세요. 담당자가 요청한 배포 범위에서 진행합니다.

## 대상과 변경 내용

- 저장소: https://github.com/nxtcloud-edu/2026-kusj-proj-team04
- 소스 기준: 기본은 PR이 병합된 최신 `main`. 담당자가 병합 전 검증 배포를 요청하면 그 작업 브랜치(`dev/<이름>`, 예: `dev/starrym2010`)를 사용하고, 사용한 브랜치와 커밋을 기록.
- 브랜치 규칙: `main`에 직접 커밋·푸시하지 않음. 작업은 `dev/<이름>` 브랜치 → PR → 팀원·팀장 병합 ([AGENTS.md](AGENTS.md)).
- 병합된 PR: [#1](https://github.com/nxtcloud-edu/2026-kusj-proj-team04/pull/1) (`dev/junyeong`, 2026-12-08 병합)
- 명령 실행 위치: 저장소 루트가 아닌 **`2026-kusj-proj-team04/frontend`** (`fronted`가 아님)
- 빌드 산출물: `frontend/dist/`의 내용물
- 기존 버킷: `kusj-dl-37-s3`, 기존 웹사이트 주소 기준 리전 `us-east-1` (CLI로 실제 대상 확인)
- 사이트: http://kusj-dl-37-s3.s3-website-us-east-1.amazonaws.com/
- 포함 기능: 관심 분야 복수 선택, 로그인·최초 설정 후 야외 앞마당, 문 앞 Enter/Space 입장, 재로그인 시 계정 소실 방지, 팀 체크리스트.
- 호담 AI(선택): `lambda/hodam` Lambda 함수 URL(Node.js, us-east-1) + Gemini API. 키는 Lambda 환경 변수 `GEMINI_API_KEY`에만. 콘솔 설정은 [DEPLOY_AWS.md](DEPLOY_AWS.md) 1장.

## 1. 배포 전 확인

- [ ] `git status --short --branch`로 다른 작업자의 미커밋 변경이 없는지 확인. 변경이 있으면 강제 초기화하지 않고 보존.
- [ ] `git fetch origin` 후 요청한 브랜치의 최신 커밋 확인. 병합 전 `main`에는 작업 브랜치의 수정이 없을 수 있으므로 실제 코드를 확인.
- [ ] `frontend/entrance.html`과 `src/pages/entrance.js` 존재, `vite.config.js`의 entrance 입력 등록 확인.
- [ ] `src/local/server.js`에서 요청 시작 시 최신 저장소 재조회, GET/로그인 시 DB 저장 생략, 저장 실패·손상 데이터 오류 처리 확인.
- [ ] `node --version`, `npm --version`, `aws --version` 확인. 프로젝트의 Vite가 지원하는 Node 사용.
- [ ] `aws sts get-caller-identity`로 현재 AWS 계정 확인. 출력의 계정 ID는 담당자 환경에서만 확인하고 공개 파일에 복사하지 않기.
- [ ] 아래 읽기 명령이 성공하는지 확인. 다른 버킷으로 임의 변경하거나 버킷/권한 정책을 새로 만들지 않기.

```sh
aws s3api head-bucket --bucket kusj-dl-37-s3 --region us-east-1
aws s3api get-bucket-location --bucket kusj-dl-37-s3 --region us-east-1
aws s3api get-bucket-website --bucket kusj-dl-37-s3 --region us-east-1
```

`get-bucket-location`의 null은 us-east-1을 뜻합니다. 인증이 만료되면 팀에서 쓰는 AWS 프로필/SSO로 로그인하세요. 접근 키·비밀번호를 문서나 Git에 넣지 마세요. AWS 프로필이 필요하면 명령 실행 전에 `AWS_PROFILE`을 설정하세요.

### 데이터 및 환경 설정

현재 S3 배포는 **브라우저 localStorage 모드**입니다. 백엔드·DynamoDB 배포는 이번 작업 범위가 아닙니다.

- [ ] `.env.production`, `.env.local`, 상위 셸의 `VITE_AI_URL` 등 실제 빌드에 영향을 주는 설정을 확인. 값을 커밋하지 않기.
- [ ] `VITE_AI_URL`은 비우거나(기본 요약 모드) 담당자가 확인한 호담 AI Lambda 함수 URL만 넣기. `localhost`, `127.0.0.1` 주소를 배포에 포함하지 않기 (`npm run deploy`가 감지하면 중단).
- [ ] AI Lambda 없이 기본 요약 모드로 배포 가능. 브라우저 빌드에 API 키를 넣지 않기 (Gemini 키는 Lambda 환경 변수에만).
- [ ] Lambda를 연결할 때는 함수 URL CORS 허용 오리진에 운영 사이트 주소가 있는지, 제한 시간이 1분인지 확인.
- [ ] 브라우저 데이터 삭제, localStorage 초기화, 계정 재생성으로 로그인 문제를 해결하려고 하지 않기.

계정·일기는 같은 브라우저와 같은 origin에 저장됩니다. HTTP/HTTPS, 도메인, 포트가 다르면 저장소가 다릅니다. 이번 수정은 브라우저 간 계정 공유나 이미 소실된 데이터 복구를 제공하지 않습니다.

## 2. 빌드 및 배포 전 백업

저장소 루트에서 대상 브랜치로 이동하고 최신 코드를 받습니다. `main` 병합 후 예:

```sh
git switch main
git pull --ff-only origin main
cd frontend
npm ci
npm run build
```

각 명령의 종료 코드를 확인하고 실패하면 다음 단계로 넘어가지 마세요. `dist`에 index/setup/entrance/library/shelf/write/portfolio/book/match 총 9개 HTML과 `assets/`, `bundle/`이 있는지 확인하세요. 이전에 만든 빌드나 ZIP을 그대로 배포하지 말고 매번 새로 빌드하세요.

업로드 전 기존 버킷 내용을 **Git에 포함되지 않는 별도의 로컬 백업 경로**에 내려받습니다. 아래 경로는 예시이며, 담당자 작업 폴더에서 실제 절대 경로로 정하세요.

```sh
aws s3 cp s3://kusj-dl-37-s3 /absolute/path/to/private-backup-before-deploy --recursive --region us-east-1
```

백업 다운로드가 성공하고 기존 index.html, bundle/, assets/가 있는지 확인하세요. 롤백에는 이전 HTML뿐 아니라 해당 HTML이 참조하는 번들·이미지도 필요합니다. 버전 관리가 켜져 있으면 버킷 버전 복구도 사용할 수 있지만, 이 가이드는 활성화를 가정하지 않습니다.

## 3. 실제 업로드

`frontend` 안에서 실행합니다. 저장소의 deploy 스크립트는 비HTML 파일을 먼저, HTML을 나중에 업로드하며 HTML은 no-cache로 설정합니다. 현재 배포에서 `--delete` 또는 버킷 전체 삭제는 사용하지 마세요. 이전 해시 번들은 롤백과 기존 탭을 위해 보존합니다.

PowerShell:

```powershell
$env:S3_BUCKET="kusj-dl-37-s3"
$env:AWS_DEFAULT_REGION="us-east-1"
npm run deploy
```

Bash / AWS CloudShell (Node/npm과 저장소가 준비된 경우):

```sh
S3_BUCKET=kusj-dl-37-s3 AWS_DEFAULT_REGION=us-east-1 npm run deploy
```

`aws s3 cp dist s3://kusj-dl-37-s3 --recursive`만으로 올리면 `Cache-Control`이 설정되지 않아 브라우저가 예전 HTML을 보여 줄 수 있습니다. (2026-12-10 확인: 현재 운영 파일에 `Cache-Control` 없음) CLI로 직접 올릴 때도 아래 5장 복원 명령처럼 비HTML·HTML을 나눠 캐시 옵션을 붙이세요.

종료 코드와 업로드 결과를 확인하세요. 스크립트 마지막 URL은 리전 자리표시자가 있으므로 위의 실제 사이트 주소로 접속합니다.

### 콘솔로 업로드할 경우

AWS CLI를 쓸 수 없으면 S3 콘솔에서 `dist` **안의 내용물**을 버킷 루트에 올립니다. 루트에 dist/ 폴더가 하나 더 생기면 안 됩니다. HTML은 메타데이터에서 `Cache-Control: no-cache`로 설정합니다. (이전 `releases/` ZIP 스냅샷은 소스와 어긋나 저장소에서 제거했습니다.)

## 4. 배포 후 확인

먼저 예전 사이트 탭을 모두 닫고 다시 열거나 강력 새로고침합니다. 구버전 탭은 구버전 코드를 계속 실행할 수 있습니다. 브라우저 데이터는 지우지 마세요.

- [ ] 기존 사이트 주소의 index.html과 entrance.html이 정상 응답하고 JS·CSS·이미지 404가 없는지 확인.
- [ ] 배포된 HTML의 bundle 파일명이 이번 빌드와 일치하는지 확인.
- [ ] 기존 계정으로 로그인 가능하고 기존 일기·선택 정보가 유지되는지 확인. 담당자 본인 계정만 사용하며 자격 증명 기록 금지.
- [ ] 테스트 계정 신규 가입 → 최초 정보 저장 → 앞마당 표시 → 로그아웃 → 같은 주소에서 재로그인 성공.
- [ ] 탭 A를 미리 열어 두고 탭 B에서 테스트 가입 → 탭 A에서도 새 계정 로그인 성공 → 다시 새로고침해 재로그인 성공.
- [ ] 관심 분야 2개와 직접 입력 저장 후 재진입·새로고침해 선택 유지. 없음 선택 시 다른 항목 해제.
- [ ] 앞마당 방향키/WASD 이동, 문 앞 Enter/Space 입장, 문 클릭 이동·입장, 모바일 터치 조작 확인.
- [ ] 도서관에서 기존 책장·일기·포트폴리오 화면 정상 접근 확인.
- [ ] AI Lambda를 연결했다면 일기 저장 후 요약이 자연스러운 문장이고, 개발자 도구에 CORS·`호담 AI(Lambda)` 경고가 없는지 확인. ('기본 요약 모드' 배지는 개발 서버에서만 보임)
- [ ] HTML CacheControl 확인 (권한이 있을 때):

```sh
aws s3api head-object --bucket kusj-dl-37-s3 --key index.html --query CacheControl --output text --region us-east-1
```

CloudFront를 실제 사용하는 경우에만 기존 배포 ID와 캐시 정책을 확인하고 필요한 무효화를 수행하세요. 현재 S3 웹사이트 주소에는 CloudFront가 있다고 가정하지 않습니다.

## 5. 실패 시 복구 및 기록

- 업로드가 중간 실패하면 에러를 먼저 해결하고 같은 빌드의 파일 업로드를 완료하세요. 다른 소스의 HTML/번들을 섞지 마세요.
- 배포 후 주요 기능이 실패하면 위 백업으로 복원합니다. 백업 경로를 확인한 뒤 비HTML 파일을 먼저, HTML을 나중에 업로드합니다. 복원 후에도 재검증하세요.

```sh
aws s3 cp /absolute/path/to/private-backup-before-deploy s3://kusj-dl-37-s3 --recursive --exclude "*.html" --cache-control "public, max-age=604800" --region us-east-1
aws s3 cp /absolute/path/to/private-backup-before-deploy s3://kusj-dl-37-s3 --recursive --exclude "*" --include "*.html" --cache-control "no-cache" --content-type "text/html; charset=utf-8" --region us-east-1
```

Git의 Revert만으로 S3 사이트가 되돌아가지는 않습니다. 이전 코드를 빌드·재배포하거나 위 백업을 복원해야 합니다. 브라우저 데이터까지 되돌리는 절차는 아닙니다.

`checklist.md`에 담당자, 한국 시간 배포 일시, 소스 커밋, 대상 버킷/리전, 빌드 결과, 운영 검증 결과, 백업 위치의 비민감한 식별자, 실패/복구 여부를 기록하세요. 실제 배포하지 않았다면 완료 체크를 하지 마세요.

## Kiro에게 전달할 요청 예시

> KIRO_DEPLOY.md와 AGENTS.md, checklist.md를 먼저 읽고 최신 main(또는 내가 지정한 dev/<이름> 브랜치)의 코드를 확인해 줘. frontend에서 빌드하고 기존 kusj-dl-37-s3 버킷(us-east-1)을 대상으로 계정·설정 확인, 백업, 업로드, 운영 검증을 진행해 줘. 로그인 데이터는 지우지 말고 다른 작업자의 변경도 보존해 줘. 진행 결과와 배포 커밋을 checklist.md에 기록해 줘.

## 참고

- [AWS CLI S3 명령 안내](https://docs.aws.amazon.com/cli/latest/userguide/cli-services-s3-commands.html)
- [s3 cp 옵션](https://docs.aws.amazon.com/cli/latest/reference/s3/cp.html)
- [head-bucket](https://docs.aws.amazon.com/cli/latest/reference/s3api/head-bucket.html)

## 2026-12-10 junyoung: 서버 알림 및 도서관 UX 인수인계 (현재 코드 우선)

이 절은 이전 브라우저 전용 구조 설명을 확장한다. 기존 기록은 보존한다. 이번 상세 변경 기록은 `docs/DEVELOPMENT_LOG.md`, 진행 상태는 `checklist.md`, 자동 프로젝트 지침은 `.kiro/steering/deployment.md`다. 같은 역할의 KIRO_HANDOFF.md를 중복 생성하지 않았다. 작업 브랜치는 사용자 요청 `junyoung`, 아직 push/merge/운영 배포하지 않았다.

### 구조와 확정된 배포 정보

```text
AGENTS.md / README.md / checklist.md / KIRO_DEPLOY.md / DEPLOY_AWS.md
.kiro/steering/deployment.md        Kiro always 작업 원칙
docs/DEVELOPMENT_LOG.md           이번 기능·파일·결정·검증 상세
frontend/
  *.html                         기존 9개 Vite 진입점
  src/common.js                  API·서버/로컬 토큰·소식함 연결
  src/dialogue.js                 호담 대출증 대화
  src/notifications.js            소식함
  src/world.js                    기기 현지 계절·시간·구름
  src/activity.js                 실제 활동 조건·대사·확률·쿨타임
  src/pages/                     기존 화면 및 새 기능 연결
  src/local/server.js             기존 일기·매칭 엔진(서버에서도 공유)
  src/local/ai.js                 기존 Lambda/규칙 분석
  public/assets/                 원래 픽셀 PNG·Mona12·UI 프레임
  scripts/check.mjs               JavaScript 구문 검사
  scripts/deploy.mjs              기존 S3 업로드·HTML no-cache
  .env.example                   프론트 설정(비밀정보 금지)
  dist/                          빌드 후 생성, Git 제외
backend/
  package.json / package-lock.json Node >=24, 외부 의존성 없음
  server.mjs                     HTTP API·scrypt·난수 세션·CORS
  database.mjs                   SQLite 연결·migration
  migrations/001_library.sql     상태 문서·세션·버전 테이블
  backup.mjs                     WAL을 포함한 안전한 DB 스냅샷
  test/library.test.mjs           실제 HTTP/SQLite 및 활동·시간 테스트
  .env.example                   서버 설정, 실제 .env는 제외
  data/                          기본 영속 DB 위치, Git 제외
lambda/hodam/index.mjs            기존 Gemini AI Lambda, 수정 없음
```

기존 S3 버킷/리전은 이 문서 앞부분과 배포 스크립트에 기록된 `kusj-dl-37-s3` / `us-east-1`이다. 실제 소유 계정·웹사이트·CloudFront 유무는 배포 직전 확인한다. 기존 EC2 앱 서비스·Nginx·systemd·컨테이너 구성은 저장소에 없었다. 확인하지 않은 EC2 IP/도메인/설치 경로/서비스명을 임의로 사용하지 않는다.

새 연결 구조: 브라우저(Vite/S3 정적 HTML) → VITE_API_URL(HTTPS API) → EC2 Node HTTP 서버 → 로컬 영속 디스크 SQLite. 선택적으로 Node → 기존 AI_URL Lambda. 기존 브라우저 단독 모드는 API URL을 비우면 유지되며 기기 간 매칭/알림·서버 권한 보장은 제공하지 않는다. 서버 모드 전환은 팀원이 운영 정책을 확인한 후 진행한다.

### 시작 전에 실행할 순서

1. AGENTS, 이 문서 전체와 새 절, checklist, DEVELOPMENT_LOG를 읽고 실제 `git status --short --branch` 및 코드를 대조한다. 이미 구현한 기능은 재구현하지 않는다. 운영 데이터 삭제·인프라 변경·중단 가능 작업은 먼저 승인을 받는다.
2. EC2에서 실제 checkout 위치로 이동한다. `pwd`, `git branch --show-current`, `node --version`, `npm --version`, `aws --version`을 확인한다. 서버는 **Node 24 LTS 이상**이 필요하다(내장 node:sqlite). 로컬 검증 버전은 24.20.0/npm 11.19.0. 설치 방식은 EC2 OS/팀 정책에 맞춰 확인하며 OS 패키지 관리자를 추측하지 않는다.
3. 기존 프로세스/프록시/스토리지 확인: `ps -eo pid,args`, `systemctl list-units --type=service`, `ss -lntp`, `df -h`. 기존 앱이 있으면 소유자·실행 경로·환경 파일·로그 위치를 확인한다. 프로세스 목록의 비밀 값은 문서에 복사하지 않는다.
4. 기존 브라우저 사용자의 데이터 이전 정책을 사용자와 결정한다. 기존 계정·일기는 각 브라우저에만 있고 서버 계정과 자동 연결되지 않는다. 기존 토큰은 서버가 신뢰하지 않는다. 자료를 삭제/초기화하거나 임의 계정에 업로드하지 않는다. 검증된 이전 정책 또는 새 서버 계정 사용을 합의해야 운영 전환할 수 있다.

### 환경변수 준비

실행 위치 `backend/`에서 `cp .env.example .env` 후 실제 값 설정, `chmod 600 .env`. `.env`와 DB는 Git에 넣지 않는다. 새 비밀 키 의존성 없음.

| 위치 | 이름 | 역할 |
|---|---|---|
| backend/.env | HOST | 기본 127.0.0.1. 같은 EC2 reverse proxy 뒤에서 사용. 외부 직접 bind는 보안 구성 확인 후 결정 |
| backend/.env | PORT | 기본 3001, 프록시 upstream 포트와 일치 |
| backend/.env | DB_PATH | 기본 ./data/library.db (backend cwd 기준), 재시작·재배포 후 남는 영속 디스크 경로 |
| backend/.env | ALLOWED_ORIGINS | 실제 프론트 origin 정확한 목록, 쉼표 구분. 스킴·호스트·포트 일치. * 사용하지 않음 |
| backend/.env | AI_URL | 선택적 기존 호담 Lambda 함수 URL. 미설정은 규칙 기반 |
| frontend/.env.production | VITE_API_URL | 실제 API HTTPS origin 또는 프록시 경로 prefix. /api 자체를 붙이지 않음. 빌드 시 고정 |
| frontend/.env.production | VITE_AI_URL | 기존 브라우저 단독 모드 AI URL. 서버 모드 AI는 backend AI_URL 사용 |
| deploy shell | S3_BUCKET | 확인된 기존 버킷, 기존 deploy.mjs에서 필수 |
| deploy shell | AWS_DEFAULT_REGION 또는 AWS_REGION | 기존 리전, 기본 us-east-1 |

인증은 Bearer 토큰이며 쿠키를 사용하지 않는다. CORS credentials나 SameSite 변경은 필요 없다. 서버 모드 토큰은 API origin별 별도 브라우저 키로 기존 로컬 토큰을 보존한다. HTTPS와 기존 XSS 방어를 유지한다. HTTP S3 website 주소와 HTTPS API 혼용 여부, HTTPS 프론트 제공 방식은 실제 환경에서 검증할 항목이며 CloudFront/버킷 정책을 임의 변경하지 않는다.

### 설치, DB 백업 및 마이그레이션 (저장소 루트에서)

아래 명령은 현재 저장소 스크립트와 맞으며 **EC2 실기 실행은 미검증**이다. DB가 이미 있으면 백업을 먼저 한다. 없는 새 DB에 backup을 먼저 실행하지 않는다.

```sh
cd backend
npm ci
# 기존 DB가 있을 때만. 새 파일명을 쓰고 DB_PATH가 기존 파일을 가리키는지 확인:
npm run backup -- ./backups/library-before-001.db
npm run migrate
npm test
npm start
```

`npm start`는 .env를 읽어 전경으로 실행한다. health: 서버 EC2 내부에서 설정된 포트로 확인한다. 기본 포트일 때만 `curl --fail http://127.0.0.1:3001/api/health`를 사용한다. 이 127.0.0.1은 같은 머신의 진단 주소이며 프론트 코드에 배포 주소로 넣는 값이 아니다. 외부 readiness는 실제 HTTPS API 주소에서 별도로 확인한다.

migration 001은 CREATE IF NOT EXISTS, INSERT OR IGNORE로 기존 문서/세션을 보존한다. 운영 DB 초기화/삭제 명령은 없다. 최초 실행에도 migration을 멱등 적용한다. 매칭·일기·알림은 library_state의 기존 JSON 모델로 저장하고 sessions는 별도 테이블이다. SQLite WAL/SHM 파일을 단순 복사해 백업하지 말고 backup 스크립트 사용. 백업은 사용자 데이터이므로 접근 통제한다. DB 무결성·디스크 여유·DB_PATH 소유권과 프로세스 사용자 쓰기 권한을 확인한다.

Node 서버는 공유 엔진 캐시 충돌을 방지하기 위해 단일 프로세스·순차 요청이다. 같은 DB로 cluster/여러 서버를 띄우지 않는다. 포트폴리오 AI 분석 동안 다른 요청이 지연될 수 있으므로 운영 부하/timeout을 검증한다. 확장할 때는 요청별 상태/트랜잭션 구조를 별도로 설계한다.

### 서버 상시 실행 및 안전한 재시작

기존 process manager가 확인되면 그 방식 유지. 서비스 단위가 확인되지 않은 상태에서 임의 systemd 이름으로 restart하지 않는다. `npm start` 전경 검증 후 팀이 선택한 기존 process manager에 cwd=실제 checkout/backend, command=`npm start`, Node >=24 PATH, .env 읽기 권한, DB_PATH 영속 위치를 설정한다. 새 systemd/프록시 도입은 운영 구조 변경이므로 승인과 실제 환경 대조가 필요하다.

이미 systemd가 있다면 아래 변수는 실제 확인한 서비스명으로 담당자가 설정한 뒤 실행한다(미설정 시 실행 불가). 서비스 중단 승인·DB 백업·현재 커밋/환경 백업 후 새 코드 테스트를 통과시킨다.

```sh
: "${LIBRARY_UNIT:?실제 확인한 기존 systemd 서비스명을 먼저 지정}"
sudo systemctl status "$LIBRARY_UNIT" --no-pager
# 중단 가능 작업 승인 후:
sudo systemctl restart "$LIBRARY_UNIT"
sudo systemctl status "$LIBRARY_UNIT" --no-pager
sudo journalctl -u "$LIBRARY_UNIT" -n 100 --no-pager
```

전경 서버 로그는 stdout/stderr로 나온다. 기존 manager를 쓴다면 해당 로그 위치 확인. 요청 body/비밀번호/Bearer token을 로깅하도록 변경하지 않는다. 재시작 후 health, 재로그인, 이전 알림을 확인한다. 데이터가 비면 초기화하지 말고 cwd/DB_PATH/볼륨이 기존과 같은지 먼저 확인한다.

### 프론트 빌드 및 기존 S3 산출물 갱신

저장소 루트 기준:

```sh
cd frontend
npm ci
# .env.production에 실제 VITE_API_URL을 설정한 뒤:
npm run check
npm run lint
npm run build
# 제한된 Windows Codex 환경에서 config bundle 접근 오류가 나면:
# npm run build -- --configLoader runner
npm run preview -- --host 127.0.0.1
```

빌드 9개 HTML과 dist/bundle을 확인. 로컬/EC2 preview에서 서버 연결을 검증한 뒤 기존 문서의 S3 대상·백업 절차를 따른다. 기존 deploy.mjs는 새 청크를 자동 포함하고 HTML no-cache를 적용하므로 스크립트 변경 불필요. 개발 localhost가 번들에 들어가면 기존 배포 가드가 차단한다. API 환경변수를 바꾸면 반드시 다시 빌드한다. 브라우저 AI URL만 설정해도 서버 인증/알림이 켜지는 것은 아니다.

아래 업로드는 실제 AWS 변경이므로 **명시적인 배포 요청과 기존 대상 확인·백업 후에만** 실행한다. 이번 Codex 작업에서는 실행하지 않았다.

```sh
: "${S3_BUCKET:?기존 버킷 확인 후 지정}"
aws s3api head-bucket --bucket "$S3_BUCKET" --region us-east-1
# 기존 문서의 백업을 먼저 완료한 뒤 frontend/에서:
npm run deploy
```

S3 정적 호스팅에 backend/를 업로드하지 않는다. DB·.env·소스 사용자 자료를 public 버킷에 올리지 않는다. deploy.mjs는 frontend/dist만 업로드한다. 현재 원본 문서의 버킷이 담당 계정의 대상인지 AWS CLI로 재확인한다. CDN이 실제 있으면 해당 팀의 캐시 갱신 절차를 확인하고, 없는 배포 ID를 만들거나 추측하지 않는다.

### 포트·네트워크·API 검증

실제 reverse proxy가 있다면 /api/* 또는 API 도메인을 Node HOST:PORT로 전달하고 Authorization 헤더, PUT/POST/OPTIONS, JSON body, 최대 90초 AI 요청을 허용하는지 확인. 기본 Node bind는 loopback이므로 3001을 public 보안 그룹에 열 필요가 없다. 실제 TLS/보안 그룹/프록시가 없다면 사용자 승인 후 구성하며 이 문서는 미확인 인프라를 구축했다고 주장하지 않는다. 외부 Lambda 호출을 쓰면 EC2 HTTPS egress와 Lambda 권한/CORS·인증 정책을 기존 DEPLOY_AWS.md와 비교한다.

서버 추가 API: GET /api/notifications, PUT /api/notifications/:uuid {read:boolean}, POST /api/logout. 기존 로그인/프로필/일기/매칭 API는 경로를 유지한다. 서버 미인증 401, 타인 알림 404, 재응답 409, CORS 비허용 origin 403, 과도한 로그인 429. 서버에서 /api/demo/reset는 404. 가입한 테스트 계정에만 테스트하고 운영 사용자 기록을 수정하지 않는다.

### 배포 후 인수 테스트 및 롤백

1. 비로그인 정문 유지 → 새 서버 계정 기본 설정 → 로비 직행. 기존 서버 세션으로 index 재방문 시 로비, 로그아웃·만료 세션은 인증 필요.
2. 서로 다른 브라우저/기기의 테스트 A/B로 관심 분야 설정 → A가 B에게 신청 → B 알림 수 증가 → 읽음/읽지 않음 → 새로고침·재로그인 후 보존 → B 수락/거절 → A 응답 알림. 20초 이내 또는 소식함 재열기 갱신.
3. A 토큰으로 B 알림 UUID 읽음 변경을 시도해 404 확인. local.username 토큰을 HTTP에 보내 401 확인. 프로필·매칭 JSON에 contact 없음.
4. 책 생성·대출증 도움말 클릭 시에만 호담 대화·타이핑·다음·닫기/Escape·PDF 레이아웃 확인. 기존 일기/추가 질문/중간 포트폴리오 흐름 유지 확인.
5. 현지 계절/5시간대·실내외 동기화, 구름 창문 클리핑·밤 달/별·모션 감소, 1분 경계/탭 복귀를 검증. PC와 모바일, 특히 390px에서 상단 스크롤 메뉴·소식함·대화창 확인.
6. 실제 사용자 일기 날짜를 조작하지 말고 테스트 fixture로 활동 그룹/35% 확률/6시간 쿨타임/연속 대사 제외를 검증.
7. 운영 검증 완료 후 체크리스트와 DEVELOPMENT_LOG에 실제 배포 브랜치·커밋·환경·검증 결과·남은 작업 추가.

실패 시 로그와 health/CORS/API URL/cwd/DB_PATH부터 확인한다. 프론트 문제는 기존 S3 백업의 HTML/번들을 이전 절의 절차로 복구한다. 서버 문제는 이전 checkout/환경을 보존하여 해당 버전의 실제 process manager로 복구하고 재시작 승인을 받는다. migration 001은 additive라 일반 코드 롤백 때 DB를 삭제하지 않는다. DB 복원은 서비스 중단·새 데이터 손실 가능성이 있으므로 사용자 승인 후 현재 DB도 백업하고 알려진 정상 SQLite snapshot으로 복구한다. 실행 중 DB 파일을 임의 덮어쓰지 않는다.

### 이번 환경에서 남은 확인

- 실제 EC2 OS, 설치 경로, 관리자 권한, 서비스명, 도메인/TLS/프록시, 보안 그룹, 영속 디스크는 미확인.
- 실제 S3 업로드, AWS 계정, Lambda 호출, CDN 캐시, 운영 HTTPS 인증/CORS 및 서버 재시작은 미검증.
- 브라우저 기존 자료의 안전한 서버 이전 정책/도구는 미구현(자료는 그대로 보존).
- 천문 기반 계절별 실제 일출/일몰은 추가하지 않았고 요청한 기본 시간대를 사용한다.
- 모든 계절의 브라우저 시각 비교, 실제 장시간 타이머 경계, 물리 모바일/모션 감소 기기 검증 필요.
- 서버 단일 프로세스의 AI 요청 지연·부하 및 백업 복구 운영 리허설 필요.

최종 보완: frontend 개발 의존성에 ESLint 10.16.0 추가(잠금 파일 반영). frontend `npm ci`로 함께 설치되며 backend 런타임 외부 패키지는 없다. `npm run lint`는 루트 eslint.config.mjs로 frontend/backend를 검사한다. 기존 prompt 기반 신청은 카드 내 편지 form으로 교체했으며 실제 브라우저 전송 검증을 마쳤다.

## 후속 인수인계: 호담 전자음과 자동 채팅 (2026-12-10 junyoung)
- 현재 10개 HTML 진입점(chat.html 추가). `frontend/src/pages/chat.js`, `hodam-sound.js`, `dialogue.js`, `local/server.js`, `pages/match.js`, `common.js`, style.css, vite.config.js 및 backend/database.mjs가 연결된다. 상세는 DEVELOPMENT_LOG 후속 절.
- 새 환경변수/런타임 패키지 없음. Node 24 조건 동일. 서버 배포 전 기존 DB 백업 후 backend `npm run migrate`로 001/002 순서 적용. 002는 누락 chat_rooms만 추가하며 기존 데이터 삭제 없음. 기존 수락 매칭은 대화방 목록 최초 조회 때 방을 만들어 보존하므로 기존 사용자도 사용할 수 있다.
- 백엔드 `npm test`로 채팅 권한/영속성/중복/페이지 테스트와 오디오 mock 테스트, 프론트 `npm run lint`, `npm run check`, `npm run build` 실행. 제한 Windows에서는 기존 configLoader runner 옵션 사용.
- 서버 재시작과 프론트 재빌드·기존 S3 배포를 모두 해야 자동 방 이동 및 채팅 UI가 반영된다. deploy.mjs는 새 HTML/번들을 자동 포함. 별도 WebSocket 포트/프록시 설정은 필요 없다. 메시지는 기존 HTTPS Bearer API로 4초마다 폴링한다.
- 운영 두 계정 A/B로 신청→수락→자동 방 이동→양방향 전송→새로고침/재로그인 보존, 제3자 거부를 확인. 과거 수락 계정의 방도 확인. 실제 스피커에서 도움말의 전자음/음소거/닫기 확인. 브라우저 자동재생 정책으로 사용자 클릭 전에는 소리가 나지 않으며 음소거 기억을 확인한다.
- 브라우저 단독 모드 호환은 유지하지만 기기 간 채팅에는 서버 모드(VITE_API_URL)가 필요하다. 방/메시지는 library_state JSON에 보관되므로 기존 SQLite 백업 방식에 포함된다. 운영 부하/대규모 메시지에서 단일 프로세스·전체 문서 저장의 한계는 기존과 같아 별도 검증 필요.
- 초기 코드 롤백 시 DB를 삭제하지 않는다. 과거 버전은 새 chat_rooms 필드를 읽지 않을 수 있다. 사용자 메시지 복원은 데이터 손실 가능 작업이므로 승인/백업 절차 준수. 이번에는 AWS 배포를 실행하지 않았다.

## 배포 시작 파일 (추가)
루트 `KIRO_DEPLOY_PROMPT.md`의 요청 블록을 Kiro에 전달하면 이 문서/체크리스트/기록부터 읽고 이어서 진행하도록 안내한다. `node scripts/release-check.mjs [--install]`은 실제 프로젝트 명령으로 테스트·린트·구문 검사·10 HTML 빌드를 실행하며 배포나 운영 DB 변경은 하지 않는다.
기존 프로세스 관리가 없는 EC2에서만 `backend/deploy/library-api.service.example`을 참고할 수 있다. __RUN_AS_USER__, __REPO_ROOT__, __NODE_BIN__은 실제 서버에서 확인 후 치환해야 한다. 직접 복사/설치하지 않는다. 이 템플릿의 실기 systemd 검증은 미완료다. 기존 서비스를 바꾸거나 새 서비스를 설치하는 작업은 승인 범위와 실제 환경을 대조한 후 수행한다.
