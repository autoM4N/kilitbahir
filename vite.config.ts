import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build:single` her şeyi tek bir index.html içine gömer (artifact / itch.io için).
// Geliştirmede online düello: ayrı bir uçbirimde `npm run dev:worker` (wrangler, 8787) açık olmalı; /api oraya yönlendirilir.
export default defineConfig(({ mode }) => ({
  plugins: mode === 'single' ? [viteSingleFile()] : [],
  build: { outDir: mode === 'single' ? 'dist-single' : 'dist', target: 'es2022' },
  server: { proxy: { '/api': { target: 'http://127.0.0.1:8787', ws: true } } },
  test: { environment: 'node', testTimeout: 120000 },
}));
