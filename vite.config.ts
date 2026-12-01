import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths so the same build works at tenflake.cn root
  // and as the /personal/ sub-page under baxterl.github.io.
  base: './',
  server: {
    host: '127.0.0.1',
    port: 5178,
  },
  build: {
    target: 'es2022',
    minify: 'esbuild',
  },
});
