import { defineConfig } from 'vitest/config';

// `--mode single` はフォント等もすべてJSへ埋め込み、scripts/inline-html.mjs が1枚のHTMLにまとめる
export default defineConfig(({ mode }) => ({
  base: './',
  server: { port: 5173, hmr: process.env.NO_HMR ? false : undefined, watch: { ignored: ['**/.shots/**', '**/test-results/**', '**/release/**'] } },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 3000,
    assetsInlineLimit: mode === 'single' ? 100_000_000 : 4096,
    cssCodeSplit: false,
  },
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node' },
}));
