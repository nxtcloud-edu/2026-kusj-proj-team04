// 운영 환경/DB/AWS를 변경하지 않는 교차 플랫폼 사전 검증.
// 명령은 고정 문자열이며 사용자 입력을 셸 명령에 삽입하지 않는다.
import {execSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

if (Number(process.versions.node.split('.')[0]) < 24) throw new Error('Node 24 이상이 필요합니다.');
const args = process.argv.slice(2);
if (args.some(arg => arg !== '--install')) throw new Error('Usage: node scripts/release-check.mjs [--install]');
const cwd = fileURLToPath(new URL('../', import.meta.url));
const commands = [
  ...(args.includes('--install') ? ['npm --prefix backend ci', 'npm --prefix frontend ci'] : []),
  'npm --prefix backend test',
  'npm --prefix frontend run lint',
  'npm --prefix frontend run check',
  'npm --prefix frontend run build -- --configLoader runner',
  'git diff --check',
];
for (const command of commands) {
  console.log(`\n> ${command}`);
  execSync(command, {cwd, stdio: 'inherit'});
}
console.log('\n사전 검증 통과. 운영 환경 설정·백업·마이그레이션·배포·운영 검증은 KIRO_DEPLOY.md를 따르세요.');
