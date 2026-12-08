import { resolve } from 'node:path';
import { defineConfig, loadEnv } from 'vite';

const pages = ['index', 'setup', 'library', 'shelf', 'write', 'portfolio', 'book', 'match'];

export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  if (command === 'build' && !env.VITE_API_URL) {
    throw new Error('VITE_API_URL이 없습니다. frontend/.env.production 에 VITE_API_URL=<sam deploy 출력의 ApiUrl> 을 넣어 주세요.');
  }
  return {
    base: '/',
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
