import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

execFileSync(process.execPath, [fileURLToPath(new URL('../node_modules/eslint/bin/eslint.js', import.meta.url)),
  'frontend/src', 'frontend/scripts', 'frontend/vite.config.js', 'backend'],
{cwd: fileURLToPath(new URL('../../', import.meta.url)), stdio: 'inherit'});
