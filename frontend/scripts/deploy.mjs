// npm run deploy — dist/ 를 S3 버킷에 올린다. (직접 aws s3 cp dist s3://<버킷> --recursive 해도 됩니다)
// 사용법: S3_BUCKET=<버킷 이름> npm run deploy   (PowerShell: $env:S3_BUCKET="<버킷>"; npm run deploy)
// 미리 AWS CLI 설치와 로그인(aws configure 또는 팀 프로필/SSO)이 되어 있어야 합니다.
// 기존 파일은 지우지 않습니다 (--delete 미사용). 이전 번들은 롤백과 열려 있는 탭을 위해 남깁니다.
import { execSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';

const bucket = process.env.S3_BUCKET;
const region = process.env.AWS_DEFAULT_REGION || process.env.AWS_REGION || 'us-east-1';
if (!bucket) {
  console.error('S3_BUCKET 환경 변수에 버킷 이름을 넣어 주세요. (예: kusj-dl-37-s3)');
  process.exit(1);
}
if (!existsSync('dist/index.html')) {
  console.error('dist/ 가 없어요. 먼저 npm run build 를 실행하세요.');
  process.exit(1);
}
// 비밀 키나 개발용 주소가 번들에 들어갔으면 올리지 않는다.
const bundles = readdirSync('dist/bundle').filter(f => f.endsWith('.js'))
  .map(f => readFileSync(`dist/bundle/${f}`, 'utf8')).join('\n');
const problems = [
  [/AIza[0-9A-Za-z_-]{30,}/, 'Google API 키처럼 보이는 값'],
  [/AKIA[0-9A-Z]{16}/, 'AWS 액세스 키처럼 보이는 값'],
  [/https?:\/\/(localhost|127\.0\.0\.1)[:/]/, '개발용 localhost 주소'],
].filter(([re]) => re.test(bundles));
if (problems.length) {
  console.error(`빌드 결과에 올리면 안 되는 값이 있어요: ${problems.map(p => p[1]).join(', ')}. .env.production 을 확인하고 다시 npm run build 하세요.`);
  process.exit(1);
}
const run = cmd => { console.log('>', cmd); execSync(cmd, { stdio: 'inherit' }); };
// 해시가 붙은 JS/CSS·이미지를 먼저 오래 캐시로 올리고, HTML은 항상 새로 받도록 나중에 올린다.
run(`aws s3 cp dist s3://${bucket} --recursive --exclude "*.html" --cache-control "public, max-age=604800" --region ${region}`);
run(`aws s3 cp dist s3://${bucket} --recursive --exclude "*" --include "*.html" --cache-control "no-cache" --content-type "text/html; charset=utf-8" --region ${region}`);
// 오래된 리전은 s3-website-<리전>, 나머지는 s3-website.<리전> 형식의 주소를 쓴다.
const dash = ['us-east-1', 'us-west-1', 'us-west-2', 'eu-west-1', 'ap-southeast-1', 'ap-southeast-2', 'ap-northeast-1', 'sa-east-1'];
console.log(`\n배포 완료: http://${bucket}.s3-website${dash.includes(region) ? '-' : '.'}${region}.amazonaws.com/`);
