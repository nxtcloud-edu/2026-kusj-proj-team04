// 프로젝트에 없던 외부 린터 의존성을 추가하지 않고 모든 JS 모듈의 구문을 검사한다.
import {readdirSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
function check(dir) {
  for (const e of readdirSync(dir, {withFileTypes: true})) {
    const path = join(dir, e.name);
    if (e.isDirectory()) check(path);
    else if (/\.(m?js)$/.test(e.name)) execFileSync(process.execPath, ['--check', path], {stdio: 'inherit'});
  }
}
check('src'); check('scripts');
execFileSync(process.execPath, ['--check', 'vite.config.js'], {stdio: 'inherit'});
console.log('Frontend JavaScript syntax checks passed (not a style lint).');
