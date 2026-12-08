# AWS 배포 가이드 (S3 + Lambda)

```
브라우저 ──▶ S3 정적 웹사이트 (frontend/dist, npm run build 결과)
   │
   └──fetch──▶ API Gateway (HTTP API) ──▶ Lambda (backend/, Python 3.12) ──▶ DynamoDB
                                              └──▶ Gemini API (선택)
```

| 폴더/파일 | 내용 |
| --- | --- |
| `frontend/` | Vite 정적 사이트. `npm run build` → `dist/` → S3 |
| `backend/` | Lambda 함수 (`handler.lambda_handler`), DynamoDB 저장소, 호담(Gemini) |
| `template.yaml` | AWS SAM 템플릿: API Gateway, Lambda, DynamoDB 테이블, S3 웹사이트 버킷 |
| `samconfig.toml` | 스택 이름 `kyunghum-library`, 리전 `ap-northeast-2`(서울) |

> 루트의 `app.py`, `templates/`, `static/` 은 예전 Flask 서버 버전입니다. S3 배포에는 쓰이지 않습니다.

## 0. 준비물

- AWS 계정과 [AWS CLI](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html), 그리고 `aws configure` 로 로그인
- [AWS SAM CLI](https://docs.aws.amazon.com/serverless-application-model/latest/developerguide/install-sam-cli.html)
- Python 3.12, Node.js 20 이상
- (선택) Gemini API 키: [Google AI Studio](https://aistudio.google.com/apikey). 없으면 호담이가 기본 요약 모드로 동작합니다.

## 1. 백엔드 배포 (Lambda + API Gateway + DynamoDB)

저장소 루트에서 실행합니다.

```powershell
sam build
sam deploy --guided
```

`--guided` 질문에서 입력할 값:

| 파라미터 | 값 |
| --- | --- |
| `GeminiApiKey` | Gemini API 키 (비워 두면 기본 요약 모드) |
| `GeminiModel` | 기본값 `gemini-3.6-flash` |
| `SecretKey` | 로그인 토큰 서명 키. 16자 이상 무작위 문자열 |
| `AllowedOrigin` | 처음에는 `*`. 3단계 뒤에 사이트 주소로 좁히기를 권장 |
| `NoteEvery` | 이스터에그 쪽지 간격 (기본 7) |

배포가 끝나면 **Outputs** 에 다음 값이 나옵니다. 메모해 두세요.

- `ApiUrl`: 프론트엔드가 호출할 API 주소
- `WebsiteBucketName`: 정적 파일을 올릴 S3 버킷
- `WebsiteUrl`: 서비스 접속 주소
- `TableName`: DynamoDB 테이블 이름

다시 볼 때는 `aws cloudformation describe-stacks --stack-name kyunghum-library --query "Stacks[0].Outputs"` 를 실행합니다.

## 2. 프론트엔드 빌드

`frontend/.env.production` 파일을 만들고 `ApiUrl` 을 넣습니다. 이 파일은 git에 올라가지 않습니다.

```
VITE_API_URL=https://xxxxxxxxxx.execute-api.ap-northeast-2.amazonaws.com
```

```powershell
cd frontend
npm install
npm run build
```

`VITE_API_URL` 이 없으면 빌드가 멈추고 안내 메시지를 띄웁니다.

## 3. S3에 업로드

```powershell
$env:S3_BUCKET="<WebsiteBucketName>"
npm run deploy
```

`npm run deploy` 가 하는 일:

- `aws s3 sync` 로 `dist/` 를 올립니다.
- JS·CSS·이미지는 1주일 동안 캐시하고, HTML은 매번 새로 받게 합니다.
- 빌드가 `localhost` API를 가리키고 있으면 업로드하지 않고 멈춥니다.

이제 `WebsiteUrl` 로 접속하면 됩니다.

## 4. (권장) CORS 좁히기

사이트 주소를 정한 뒤 `AllowedOrigin` 을 `WebsiteUrl` 값(예: `http://<버킷>.s3-website.ap-northeast-2.amazonaws.com`)으로 바꿔 다시 배포합니다.

```powershell
sam deploy --parameter-overrides AllowedOrigin=http://<버킷>.s3-website.ap-northeast-2.amazonaws.com
```

## 5. (선택) 시연 데이터 넣기

`demo` / `demo1234` 계정과 `friend` / `demo1234` 계정을 만듭니다.

- `demo`: 30일 중 29일 작성, 쪽지 이스터에그 있음, 매칭 신청 1건 받음
- `friend`: `demo` 에게 매칭을 신청한 계정

```powershell
cd backend
pip install -r requirements.txt boto3
$env:TABLE_NAME="<TableName>"; $env:AWS_REGION="ap-northeast-2"
python seed_demo.py
```

## 로컬에서 먼저 확인하기

AWS 없이 moto가 흉내 낸 DynamoDB로 백엔드를 띄웁니다. 시연 데이터는 자동으로 들어갑니다.

```powershell
python -m venv .venv
.venv\Scripts\pip install -r backend\requirements-dev.txt
cd backend; ..\.venv\Scripts\python local_server.py     # http://localhost:3001
```

다른 터미널에서 실행합니다.

```powershell
cd frontend
npm install
npm run dev          # http://localhost:5173
```

빌드 결과물로 확인하려면 `npm run build:local` 다음에 `npm run preview` 를 실행합니다.

백엔드 전체 흐름 테스트는 `cd backend; ..\.venv\Scripts\python test_api.py` 입니다.

## 문제 해결

| 증상 | 확인할 것 |
| --- | --- |
| S3 버킷 정책 적용 실패 (`AccessDenied` / Block Public Access) | 계정 단위 **S3 퍼블릭 액세스 차단**이 켜져 있으면 공개 웹사이트 버킷을 만들 수 없습니다. 콘솔 → S3 → 이 계정의 퍼블릭 액세스 차단 설정에서 해제하거나, CloudFront + OAC 구성으로 바꾸세요. |
| 화면은 뜨는데 로그인이 안 됨 | 브라우저 개발자 도구 Network 탭에서 API 주소 확인 → `.env.production` 수정 후 다시 build·deploy |
| CORS 오류 | `AllowedOrigin` 이 실제 접속 주소와 정확히 같은지 확인 (끝의 `/` 없이) |
| 호담 요약이 "기본 요약"으로만 나옴 | `GeminiApiKey` 파라미터를 확인하세요. Lambda 로그는 `sam logs -n ApiFunction --stack-name kyunghum-library --tail` |
| HTTPS가 필요함 | S3 웹사이트 엔드포인트는 HTTP만 지원합니다. CloudFront 배포를 앞에 두면 HTTPS와 사용자 도메인을 쓸 수 있습니다. |

## 비용 메모

- Lambda, API Gateway HTTP API, DynamoDB 온디맨드, S3는 모두 사용량 과금입니다. 시연 규모라면 대부분 프리 티어 안에서 거의 0원입니다.
- 삭제할 때는 `sam delete --stack-name kyunghum-library` 를 실행합니다.
- 삭제 전에 `aws s3 rm s3://<버킷> --recursive` 로 버킷을 비우세요. 비어 있지 않으면 스택 삭제가 실패합니다.
- DynamoDB 테이블은 데이터 보호를 위해 `Retain` 이라 스택을 지워도 남습니다. 필요 없으면 콘솔에서 직접 삭제하세요.
