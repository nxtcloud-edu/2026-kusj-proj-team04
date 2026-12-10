// 기존 스타일을 재포맷하지 않고 런타임 오류를 유발하는 규칙만 검사한다.
const globals = Object.fromEntries([
  'window', 'document', 'location', 'localStorage', 'sessionStorage', 'navigator',
  'Notification', 'URL', 'URLSearchParams', 'FormData', 'Blob', 'Image', 'FileReader',
  'AbortController', 'AbortSignal', 'fetch', 'console', 'alert', 'confirm', 'prompt',
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame',
  'cancelAnimationFrame', 'getComputedStyle', 'matchMedia', 'crypto', 'performance',
  'process', 'Buffer', '__ASSET_VERSION__',
].map(name => [name, 'readonly']));
export default [{
  files: ['**/*.js', '**/*.mjs'],
  ignores: ['**/node_modules/**', '**/dist/**'],
  languageOptions: {ecmaVersion: 2022, sourceType: 'module', globals},
  rules: {
    'no-undef': 'error', 'no-unreachable': 'error', 'no-dupe-args': 'error',
    'no-dupe-keys': 'error', 'no-duplicate-case': 'error', 'valid-typeof': 'error',
    'constructor-super': 'error', 'no-unsafe-finally': 'error',
  },
}];
