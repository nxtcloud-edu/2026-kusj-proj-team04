// npm run deploy — dist/ 를 S3 버킷에 올린다. (직접 aws s3 cp dist s3://<버킷> --recursive 해도 됩니다)
// 사용법: S3_BUCKET=<버킷 이름> npm run deploy   (PowerShell: $env:S3_BUCKET="<버킷>"; npm run deploy)
// 미리 AWS CLI 설치와 `aws configure` 로그인이 되어 있어야 합니다.
import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const bucket = process.env.S3_BUCKET;
if (!bucket) {
  console.error('S3_BUCKET 환경 변수에 버킷 이름을 넣어 주세요. (sam deploy 출력의 WebsiteBucketName)');
  process.exit(1);
}
if (!existsSync('dist/index.html')) {
  console.error('dist/ 가 없어요. 먼저 npm run build 를 실행하세요.');
  process.exit(1);
}
const pointsLocal = readdirSync('dist/bundle').filter(f => f.endsWith('.js'))
  .some(f => readFileSync(`dist/bundle/${f}`, 'utf8').includes('localhost:3001'));
if (pointsLocal && !process.env.ALLOW_LOCAL_API) {
  console.error('빌드가 localhost API를 가리키고 있어요. .env.production 의 VITE_API_URL 을 확인하고 다시 npm run build 하세요.');
  process.exit(1);
}
const run = cmd => { console.log('>', cmd); execSync(cmd, { stdio: 'inherit' }); };
// 해시가 붙은 JS/CSS·이미지는 오래 캐시, HTML은 항상 새로 받도록
run(`aws s3 cp dist s3://${bucket} --recursive --exclude "*.html" --cache-control "public, max-age=604800"`);
run(`aws s3 cp dist s3://${bucket} --recursive --exclude "*" --include "*.html" --cache-control "no-cache" --content-type "text/html; charset=utf-8"`);
console.log(`\n배포 완료: http://${bucket}.s3-website.<리전>.amazonaws.com`);
