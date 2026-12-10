# Kiro에 전달할 배포 요청

아래 블록을 EC2에서 이 프로젝트를 연 Kiro에 그대로 전달하세요. 상세 절차는 기존 `KIRO_DEPLOY.md`가 기준입니다. 이 파일에는 인증정보나 확인되지 않은 운영 경로를 넣지 않습니다.

```text
이 프로젝트를 실제 서버 환경과 대조하여 배포해 주세요.

먼저 AGENTS.md, .kiro/steering/deployment.md, README.md, checklist.md,
docs/DEVELOPMENT_LOG.md, KIRO_DEPLOY.md 전체(2026-12-10 junyoung 및 채팅 후속 절 포함),
DEPLOY_AWS.md를 읽고 현재 브랜치/커밋과 Git 상태를 확인하세요.
main에 병합된 경우 최신 main을 사용하고, 아직 병합 전이면 승인된 junyoung을 사용하세요.
미커밋 변경이 있으면 보존하고 강제 reset/clean이나 다른 팀원 브랜치 변경을 하지 마세요.

이미 구현된 호담 도움말/전자음, 인앱 알림, 로그인 후 마당 입장,
계절·시간 풍경, 활동 쪽지, 수락 시 자동 2인 채팅방을 다시 구현하지 마세요.
기존 Mona12·픽셀 그림·도서관 디자인을 유지하세요.

1. EC2의 실제 OS, Node/npm 버전, 실행 경로, 기존 프로세스 관리자,
   프록시/TLS, 영속 디스크/DB_PATH, S3 대상과 AWS 권한을 확인하세요.
   저장소에서 기존 EC2 서비스 구성은 확인되지 않았으므로 있다고 가정하지 마세요.
   새 인프라, 네트워크 공개, 운영 데이터 삭제/덮어쓰기 또는 중단 가능 작업이
   필요하면 구체적인 대상과 영향을 설명하고 먼저 승인을 받으세요.
2. Node 24 이상을 사용하세요. 의존성이 없다면 저장소 루트에서
   node scripts/release-check.mjs --install 을 실행하세요.
   이미 설치되어 있으면 node scripts/release-check.mjs 로 전체 검증하세요.
   이 스크립트는 테스트/린트/빌드만 하며 배포/운영 DB 변경을 하지 않습니다.
3. backend/.env.example 및 frontend/.env.example을 기준으로 환경 파일을 설정하세요.
   실제 값/비밀번호/키는 채팅·Git·문서·S3에 공개하지 마세요.
   backend의 HOST, PORT, 영속 DB_PATH, 정확한 ALLOWED_ORIGINS,
   선택 AI_URL을 확인하세요. frontend/.env.production의 VITE_API_URL은
   실제 HTTPS API 주소로 설정하고 다시 빌드하세요. 빈 값이면 기존 브라우저
   단독 모드이므로 기기 간 알림/채팅이 활성화되지 않습니다.
4. 기존 DB가 있으면 KIRO_DEPLOY.md의 npm run backup 절차로 새 파일에 먼저 백업하세요.
   새 빈 서버에 과거 DB가 없으면 그 사실을 확인하세요. 브라우저 localStorage 자료를
   임의로 서버에 가져오거나 지우지 마세요. 이전 정책은 별도 확인 사항입니다.
   backend/에서 npm run migrate 를 실행하여 001과 002를 순서대로 적용하세요.
   기존 계정·일기·알림·대화 보존 여부를 확인하고 초기화 명령은 사용하지 마세요.
5. backend/에서 npm start 로 health/API를 확인하세요. 기존 process manager가 있으면
   그 방식을 유지하고, 안전한 재시작 승인 후 기존 서비스를 갱신하세요.
   기존 관리 구성이 없을 때만 backend/deploy/library-api.service.example을
   참고하세요. 모든 __...__ 값을 실제 경로/계정으로 치환하고 검토해야 하며,
   템플릿을 그대로 설치하면 안 됩니다. Node 서버는 단일 프로세스로 실행하세요.
6. frontend/에서 npm run build -- --configLoader runner 로 빌드하세요.
   현재 10개 HTML(chat.html 포함)과 API 주소를 확인하세요. 기존 KIRO_DEPLOY.md의
   S3 대상 확인/백업 후 frontend/의 npm run deploy 로 정적 산출물만 갱신하세요.
   backend, .env, DB, 백업은 S3에 올리지 마세요. 실제 CDN이 있으면 기존 갱신 절차를
   확인하세요. 저장소에 없는 리소스명/IP/서비스명을 추측하지 마세요.
7. 운영 테스트 계정 2개로 로그인/재로그인 후 마당 이동 및 문을 통한 로비 입장, 일기/포트폴리오,
   대출증 설명과 전자음·음소거, 신청/알림 읽음 유지, 수락→자동 채팅방 이동,
   양방향 메시지와 재접속 보존, 제3자 방/알림 접근 거부를 확인하세요.
   PC/모바일, 구름 클리핑/모션 감소/현지 시간 변화도 검증하세요.
   채팅은 4초 HTTP 폴링이며 별도 WebSocket 포트는 필요 없습니다.
8. 오류가 있으면 로그·환경·API/CORS·실행 경로·DB_PATH부터 확인하세요.
   운영 데이터 복원/중단이 필요하면 먼저 승인을 받고 기존 백업·이전 빌드로
   복구하세요. 배포 절차와 롤백은 KIRO_DEPLOY.md를 따르세요.
9. 완료 후 실제 브랜치/커밋, 적용 migration, 실행 방식, 배포 결과와 테스트,
   미완료/미검증 항목을 checklist.md와 docs/DEVELOPMENT_LOG.md에 추가하세요.
   운영 비밀 값은 기록하지 말고, 검증하지 않은 항목은 완료로 체크하지 마세요.
```

## 실행 파일 안내

- `scripts/release-check.mjs`: 로컬/EC2 공통 사전 검증. DB 마이그레이션, AWS 변경, push를 수행하지 않음.
- `backend/deploy/library-api.service.example`: 기존 프로세스 관리가 없을 때만 검토할 systemd 템플릿. 실제 Linux/systemd 설치·기동은 이 환경에서 미검증.
- `KIRO_DEPLOY.md`: 환경변수, 백업, migration, 서버 실행/재시작, S3 갱신, 로그, 검증 및 롤백의 상세 절차.
