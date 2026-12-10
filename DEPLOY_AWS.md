# AWS 배포 가이드 (S3 + Lambda)

수업 실습(4.lambda)과 같은 방식으로 배포합니다. SAM CLI는 필요 없습니다.

```
브라우저 ──▶ S3 정적 웹사이트 (frontend/dist)
   │          └ 로그인·일기·포트폴리오·매칭은 브라우저 안에서 동작 (데이터는 localStorage)
   └──(선택)──▶ Lambda 함수 URL (lambda/hodam) ──▶ Amazon Bedrock (Nova Lite)
                 └ 호담이의 하루 요약·포트폴리오 문장만 만든다. 데이터는 저장하지 않는다.
```

- Lambda를 연결하지 않아도 모든 화면이 **규칙 기반 기본 요약**으로 동작합니다.
- AI 키는 어디에도 넣지 않습니다. Lambda 실행 역할의 Bedrock 권한으로 호출합니다.
- 팀 운영 사이트: 버킷 `kusj-dl-37-s3`, 리전 `us-east-1`
  (http://kusj-dl-37-s3.s3-website-us-east-1.amazonaws.com/). 실제 업로드 절차·백업·검증은 [KIRO_DEPLOY.md](KIRO_DEPLOY.md)를 따릅니다.

## 1. (선택) 호담 AI Lambda 만들기 — AWS 콘솔

리전은 **미국 동부(버지니아 북부) `us-east-1`** 을 씁니다. 코드도 이 리전의 Bedrock을 부릅니다.

### 1-1. Bedrock 모델 액세스

Bedrock 콘솔 → **Model access** 에서 `Amazon Nova Lite`(`amazon.nova-lite-v1:0`)가 사용 가능인지 확인합니다.
꺼져 있으면 액세스를 요청합니다. 안 되어 있으면 호출 시 `AccessDeniedException` 이 납니다.

### 1-2. 함수 만들기

1. Lambda → **함수 생성** → 새로 작성
   - 함수 이름 예: `hodam-ai`
   - 런타임: **Node.js 22.x** (20.x도 가능)
2. **코드** 탭에서 기존 파일을 모두 지우고 `index.mjs` 파일 하나에 저장소의 [`lambda/hodam/index.mjs`](lambda/hodam/index.mjs) 내용을 넣은 뒤 **Deploy** 를 누릅니다.
   - **런타임 설정** 의 핸들러가 `index.handler` 인지 확인합니다.
   - 같은 이름의 `index.js` 가 남아 있으면 그 파일이 먼저 실행될 수 있으니 꼭 지웁니다.
   - Bedrock SDK(`@aws-sdk/client-bedrock-runtime`)는 Node.js 런타임에 기본으로 있어서 `npm install` 이나 계층(Layer)이 필요 없습니다.
3. **구성 → 일반 구성 → 편집**
   - 제한 시간: **1분** (기본 3초로는 AI 응답 전에 끊깁니다)
   - 메모리: 256MB면 충분합니다.
4. **구성 → 권한** → 실행 역할 이름을 눌러 IAM으로 이동 → **권한 추가 → 인라인 정책** 에 아래를 넣습니다.

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": "bedrock:InvokeModel",
    "Resource": "arn:aws:bedrock:us-east-1::foundation-model/amazon.nova-lite-v1:0"
  }]
}
```

5. (선택) **구성 → 환경 변수** 에 `MODEL_ID` 를 넣으면 다른 Bedrock 모델을 쓸 수 있습니다. 없으면 `amazon.nova-lite-v1:0`.

### 1-3. 함수 URL 만들기

**구성 → 함수 URL → 함수 URL 생성**

- 인증 유형: **NONE** (브라우저에서 바로 부르기 때문)
- **CORS 구성** 체크
  - 허용 오리진: `http://kusj-dl-37-s3.s3-website-us-east-1.amazonaws.com` (로컬 확인용으로 `http://localhost:5173` 추가 가능)
  - 허용 헤더: `content-type`
  - 허용 메서드: `POST`

만들어진 `https://….lambda-url.us-east-1.on.aws/` 주소를 메모합니다.

> 인증 없는 URL이라 주소를 아는 사람은 누구나 호출할 수 있습니다. 행사·수업 기간에만 켜 두고,
> 필요하면 **구성 → 동시성** 에서 예약 동시성을 작게(예: 5) 두어 요금 폭주를 막으세요.
> 끝나면 함수 URL을 삭제하거나 예약 동시성을 0으로 두면 됩니다.

### 1-4. 콘솔에서 테스트

**테스트** 탭에서 아래 이벤트로 실행해 `statusCode: 200` 과 요약 JSON이 나오는지 확인합니다.

```json
{"mode": "analysis", "profile": {"interest": "개발·IT"}, "content": "백준 문제 3개를 풀었다. DFS 문제를 처음으로 혼자 해결했다."}
```

## 2. S3 버킷 (처음 한 번)

팀 버킷 `kusj-dl-37-s3` 은 이미 설정되어 있습니다. 새 버킷이 필요할 때만 진행합니다.

1. **S3 → 버킷 만들기** → **"모든 퍼블릭 액세스 차단" 체크 해제** → 경고 확인란 체크 → 만들기
2. 버킷 → **속성** → **정적 웹 사이트 호스팅** → 활성화, 인덱스 문서·오류 문서 모두 `index.html`
3. 버킷 → **권한** → **버킷 정책** 에 아래를 넣습니다. `<버킷이름>` 은 바꿔 주세요.

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "PublicRead",
    "Effect": "Allow",
    "Principal": "*",
    "Action": "s3:GetObject",
    "Resource": "arn:aws:s3:::<버킷이름>/*"
  }]
}
```

## 3. 빌드

Lambda를 만들었다면 `frontend/.env.production` 에 함수 URL을 넣습니다. (없으면 기본 요약 모드)

```
VITE_AI_URL=https://xxxxxxxx.lambda-url.us-east-1.on.aws/
```

```powershell
cd frontend
npm ci
npm run build
```

- `dist/` 안에 HTML 9개(index, setup, entrance, library, shelf, write, portfolio, book, match)와 `bundle/`, `assets/` 가 생깁니다.
- 주소는 **빌드할 때** JS에 들어갑니다. 함수 URL이 바뀌면 다시 빌드·업로드해야 합니다.

## 4. 업로드

팀 운영 버킷에 올릴 때는 [KIRO_DEPLOY.md](KIRO_DEPLOY.md)의 순서(배포 전 확인 → 기존 파일 백업 → 업로드 → 운영 검증 → `checklist.md` 기록)를 따릅니다.
업로드 명령은 `frontend` 폴더에서 실행합니다.

```powershell
$env:S3_BUCKET="kusj-dl-37-s3"
$env:AWS_DEFAULT_REGION="us-east-1"
npm run deploy
```

- 비HTML 파일을 먼저(1주 캐시), HTML을 나중에(`no-cache`) 올립니다.
- 빌드에 API 키나 `localhost` 주소가 들어 있으면 올리지 않고 멈춥니다.
- `--delete` 는 쓰지 않습니다. 이전 번들은 롤백과 이미 열려 있는 탭을 위해 남겨 둡니다.
- `aws s3 cp dist s3://<버킷이름> --recursive` 한 줄로 올리면 `Cache-Control`이 붙지 않아, 재배포 후에도 브라우저가 예전 HTML을 보여 줄 수 있습니다. 직접 올릴 때도 비HTML과 HTML을 나눠 캐시 옵션을 붙이세요.

```powershell
aws s3 cp dist s3://<버킷이름> --recursive --exclude "*.html" --cache-control "public, max-age=604800" --region us-east-1
aws s3 cp dist s3://<버킷이름> --recursive --exclude "*" --include "*.html" --cache-control "no-cache" --content-type "text/html; charset=utf-8" --region us-east-1
```

- AWS CLI가 없으면 S3 콘솔 → 업로드에 `dist` **안의 내용물**을 끌어다 놓거나, 콘솔 위쪽 CloudShell을 씁니다. 콘솔에서 올릴 때는 HTML 파일의 메타데이터에 `Cache-Control: no-cache`를 설정합니다.

## 5. 확인

- 사이트 주소로 접속해 `demo` / `demo1234` 로 로그인합니다. (브라우저에서 처음 열 때 자동으로 만들어짐)
- 일기를 저장했을 때 요약이 자연스러운 문장이고, 개발자 도구 콘솔에 `호담 AI(Lambda)` 경고가 없으면 Lambda가 연결된 것입니다. (**기본 요약 모드** 배지는 개발 서버에서만 보입니다)
- 요약이 일기 문장을 잘라 붙인 수준이면 브라우저 개발자 도구 콘솔에서 `호담 AI(Lambda)` 경고를 확인합니다.
  - CORS 오류 → 함수 URL의 허용 오리진에 사이트 주소가 정확히 들어 있는지(끝에 `/` 없이) 확인
  - 502 → Lambda **모니터링 → CloudWatch 로그** 에서 Bedrock 권한·모델 액세스 오류 확인
  - 시간 초과 → Lambda 제한 시간이 1분인지 확인

## 알아 둘 점

| 항목 | 내용 |
| --- | --- |
| 데이터 저장 | 각 사용자의 **브라우저(localStorage)** 에 저장됩니다. 다른 기기·브라우저와 공유되지 않습니다. Lambda는 일기를 저장하지 않습니다. |
| 관심사 매칭 | 같은 브라우저에 있는 계정끼리만 후보로 보입니다 (시연용 `friend` 포함). |
| 보안 | 로그인은 화면 흐름을 위한 것이며, 실제 사용자 인증 수준의 보안은 아닙니다. |
| HTTPS | S3 웹사이트 주소는 HTTP만 됩니다. HTTPS·사용자 도메인이 필요하면 앞에 CloudFront를 두세요. |

## 로컬에서 확인

```powershell
cd frontend
npm install
npm run dev        # http://localhost:5173
```

`frontend/.env.development` 의 `VITE_AI_URL` 에 함수 URL을 넣으면 로컬에서도 Lambda 요약을 확인할 수 있습니다.
빌드 결과물로 보려면 `npm run build` 다음에 `npm run preview` 를 실행합니다.
