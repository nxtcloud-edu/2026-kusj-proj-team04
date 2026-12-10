import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defineConfig } from 'vite';

const pages = ['index', 'entrance', 'setup', 'library', 'shelf', 'write', 'portfolio', 'book', 'match', 'chat'];

/* public/assets 파일 내용으로 만든 짧은 버전값.
 * 이미지는 파일 이름이 그대로라 브라우저가 예전 그림을 캐시에서 계속 쓴다.
 * 주소 뒤에 ?v=버전을 붙여, 그림이 바뀐 빌드에서만 새로 받게 한다. */
function assetVersion(dir) {
  const hash = createHash('sha256');
  const walk = d => {
    for (const e of readdirSync(d, {withFileTypes: true}).sort((a, b) => a.name.localeCompare(b.name))) {
      const p = join(d, e.name);
      if (e.isDirectory()) walk(p);
      else hash.update(e.name).update(readFileSync(p));
    }
  };
  walk(dir);
  return hash.digest('hex').slice(0, 8);
}

const ASSET_VERSION = assetVersion(resolve(import.meta.dirname, 'public/assets'));
const versioned = text => text.replace(/(\/assets\/[\w./-]+\.(?:png|jpe?g|webp|svg|woff2?))(?![\w?])/g, `$1?v=${ASSET_VERSION}`);

// CSS의 url(/assets/…)와 HTML의 href="/assets/…"에도 같은 버전을 붙인다.
const assetVersionPlugin = {
  name: 'asset-version',
  enforce: 'pre',
  transform(code, id) {
    if (id.split('?')[0].endsWith('.css')) return {code: versioned(code), map: null};
  },
  transformIndexHtml: html => versioned(html),
};

export default defineConfig(() => {
  return {
    base: '/',
    define: { __ASSET_VERSION__: JSON.stringify(ASSET_VERSION) },
    plugins: [assetVersionPlugin],
    build: {
      target: 'es2022', // 화면 스크립트에서 top-level await 사용
      outDir: 'dist',
      assetsDir: 'bundle', // public/assets(이미지)와 섞이지 않게
      rollupOptions: {
        input: Object.fromEntries(pages.map(p => [p, resolve(import.meta.dirname, `${p}.html`)])),
      },
    },
    server: { port: 5173 },
  };
});
