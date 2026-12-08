# junyeong 배포 패키지

`junyeong-s3-login-fix.zip`은 이 브랜치의 수정 소스로 빌드한 S3 정적 배포 파일입니다.
관심 분야 복수 선택, 로그인 후 앞마당, 계정 저장 및 재로그인 오류 보완을 포함합니다.

## S3 콘솔 업로드

압축을 풀고 안의 HTML 파일과 `assets/`, `bundle/` 폴더 전체를 기존 `kusj-dl-37-s3` 버킷 루트에 업로드하세요. ZIP 자체를 업로드하는 방식이 아닙니다.
기존 HTML은 덮어쓰고 HTML 캐시는 `no-cache`로 설정하세요.
이 패키지는 브라우저 저장 모드입니다. Lambda API는 연결하지 않았습니다.

## 소스에서 빌드 및 배포

저장소의 `frontend` 폴더에서 실행합니다.

```powershell
npm ci
npm run build
$env:S3_BUCKET="kusj-dl-37-s3"
npm run deploy
```

소스를 추가 수정했다면 ZIP 대신 새로 빌드한 결과물을 배포하세요.
배포 후 기존 사이트 탭을 모두 닫고 다시 열어 가입 → 로그아웃 → 재로그인을 확인하세요.
이미 소실된 브라우저 계정 데이터는 이번 배포로 복구되지 않습니다.

Kiro로 AWS CLI 배포를 진행할 때는 루트 [KIRO_DEPLOY.md](../KIRO_DEPLOY.md)를 먼저 읽으세요. 대상 확인, 백업, PowerShell/Bash 명령, 운영 검증과 복구 절차가 정리되어 있습니다.
