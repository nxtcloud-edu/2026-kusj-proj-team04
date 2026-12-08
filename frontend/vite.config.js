import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const pages = ['index', 'entrance', 'setup', 'library', 'shelf', 'write', 'portfolio', 'book', 'match'];

export default defineConfig(() => {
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
