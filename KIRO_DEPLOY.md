# Kiro 작업 지침: 기존 AWS S3 사이트 배포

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
