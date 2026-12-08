# AWS S3 배포 가이드

백엔드 서버 없이 **`npm run build` → `aws s3 cp`** 만으로 배포합니다.
SAM CLI, Lambda, DB 설정은 필요 없습니다.

```
브라우저 ──▶ S3 정적 웹사이트 (frontend/dist)
   │          └ 로그인·일기·포트폴리오·매칭이 모두 브라우저 안에서 동작 (데이터는 localStorage)
   └──(선택)──▶ Gemini API  (VITE_GEMINI_API_KEY 를 넣은 경우에만)
```

## 1. S3 버킷 만들기 (AWS 콘솔, 처음 한 번)

1. **S3 → 버킷 만들기**
   - 이름 예: `kyunghum-library-team04`
   - 리전: 아시아 태평양(서울) `ap-northeast-2`
   - **"모든 퍼블릭 액세스 차단" 체크 해제** → 경고 확인란 체크 → 버킷 만들기
2. 버킷 → **속성** → 맨 아래 **정적 웹 사이트 호스팅** → 편집
   - 활성화
   - 인덱스 문서: `index.html`
   - 오류 문서: `index.html`
3. 버킷 → **권한** → **버킷 정책** → 편집. 아래 내용을 붙여 넣으세요. `<버킷이름>` 은 바꿔 주세요.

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

> 정책 저장이 막히면 계정 단위 퍼블릭 액세스 차단이 켜져 있는 것입니다.
> 콘솔 왼쪽 메뉴 **"이 계정에 대한 퍼블릭 액세스 차단 설정"** 에서 해제하세요.

## 2. 빌드

```powershell
cd frontend
npm install
npm run build
```

`frontend/dist/` 폴더가 만들어집니다. 그 안의 HTML 9개, `bundle/`, `assets/` 를 그대로 올리면 됩니다.

### (선택) 호담 AI 요약에 Gemini 쓰기

`frontend/.env.production` 파일을 만들고 키를 넣은 다음 다시 `npm run build` 하세요.

```
VITE_GEMINI_API_KEY=발급받은_키
```

- 키가 없으면 **규칙 기반 기본 요약**으로 모든 기능이 그대로 동작합니다.
- ⚠️ 이 키는 빌드된 JS 안에 들어가서 사이트 방문자 누구나 볼 수 있습니다. 넣는다면 꼭 아래처럼 제한하세요.
  - [Google Cloud 콘솔 → API 및 서비스 → 사용자 인증 정보](https://console.cloud.google.com/apis/credentials)에서 그 키를 고릅니다.
  - **애플리케이션 제한사항 = HTTP 리퍼러**로 바꾸고 `http://<버킷이름>.s3-website.ap-northeast-2.amazonaws.com/*` 만 허용합니다.
  - **API 제한사항**은 Generative Language API 만 허용합니다.

## 3. 업로드

```powershell
aws s3 cp dist s3://<버킷이름> --recursive
```

- 다시 배포할 때도 같은 명령을 쓰면 됩니다. 빌드할 때마다 JS 파일 이름이 바뀌어서 예전 파일이 버킷에 남습니다.
  - 정리하려면 `aws s3 sync dist s3://<버킷이름> --delete` 를 쓰세요.
- 캐시 설정까지 하려면 `$env:S3_BUCKET="<버킷이름>"; npm run deploy` 를 쓰세요. 같은 `aws s3 cp` 를 HTML과 나머지로 나눠 실행합니다.
- **AWS CLI가 없다면:**
  - **S3 콘솔:** 버킷 → 업로드 → `dist` 폴더 **안의 내용물**을 끌어다 놓습니다.
  - **CloudShell:** AWS 콘솔 위쪽의 CloudShell에서 `aws s3 cp` 를 실행합니다.

## 4. 접속

버킷 → 속성 → 정적 웹 사이트 호스팅에 나오는 주소로 접속합니다.

```
http://<버킷이름>.s3-website.ap-northeast-2.amazonaws.com
```

시연 계정은 브라우저에서 처음 열 때 자동으로 만들어집니다.

- `demo` / `demo1234`
  - 29/30일 작성
  - 오늘 1편을 쓰면 최종 포트폴리오를 엮을 수 있음
  - 쪽지 이스터에그, 매칭 신청 1건
- `friend` / `demo1234`

## 알아 둘 점 (서버 없는 방식의 한계)

| 항목 | 내용 |
| --- | --- |
| 데이터 저장 | 각 사용자의 **브라우저(localStorage)** 에 저장됩니다. 다른 기기·브라우저와 공유되지 않고, 브라우저 데이터를 지우면 사라집니다. |
| 관심사 매칭 | 같은 브라우저에 있는 계정끼리만 후보로 보입니다 (시연용 `friend` 포함). |
| 보안 | 로그인은 화면 흐름을 위한 것이며, 실제 사용자 인증 수준의 보안은 아닙니다. |
| HTTPS | S3 웹사이트 주소는 HTTP만 됩니다. HTTPS·사용자 도메인이 필요하면 앞에 CloudFront를 두세요. |

## (선택) 여러 사람이 데이터를 공유해야 할 때: Lambda 백엔드

`backend/` 와 `template.yaml` 에는 같은 API를 AWS Lambda + API Gateway + DynamoDB로 돌리는 버전이 있습니다.
여기에는 AWS SAM CLI가 필요합니다.

1. 저장소 루트에서 `sam build` 다음에 `sam deploy --guided` 를 실행합니다.
   - `GeminiApiKey`, `SecretKey`(16자 이상)를 입력합니다.
   - 출력에 나오는 `ApiUrl` 을 메모합니다.
2. `frontend/.env.production` 에 `VITE_API_URL=<ApiUrl>` 을 넣고 `npm run build` 를 실행합니다.
   - Gemini 키는 서버에만 있으므로 `VITE_GEMINI_API_KEY` 는 넣지 않습니다.
3. 위와 같이 `aws s3 cp dist s3://<버킷이름> --recursive` 로 올립니다.
4. (선택) 시연 데이터를 넣습니다.
   - `cd backend; $env:TABLE_NAME="<TableName>"; python seed_demo.py`
5. 삭제는 `sam delete --stack-name kyunghum-library` 입니다.
   - 스택이 만든 웹사이트 버킷은 먼저 비워야 합니다.
   - DynamoDB 테이블은 `Retain` 이라 남습니다.

`VITE_API_URL` 이 있으면 프론트엔드는 그 서버를 쓰고, 비어 있으면 위의 브라우저 단독 모드로 동작합니다.

## 로컬에서 확인

```powershell
cd frontend
npm install
npm run dev        # http://localhost:5173  (서버 없이 바로 동작)
```

빌드 결과물로 보려면 `npm run build` 다음에 `npm run preview` 를 실행합니다.
